import type express from 'express';
import type Database from 'better-sqlite3';
import type { AuthedRequest } from './auth.ts';

interface RecoveryRouteDeps {
  app: express.Express;
  db: Database.Database;
  requireOrdersPermission: express.RequestHandler;
  logAudit: (
    userId: number,
    email: string,
    action: string,
    entityType: string,
    entityId: string | number,
    payload?: unknown
  ) => void;
}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^0\.0\.0\.0$/,
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/,
  /^\[?fe80:/i,
  /^\[?fc00:/i,
  /^\[?fd/i,
];

function validatePublicHttpsWebhookUrl(rawUrl: string): { valid: boolean; error?: string; normalized?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, normalized: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Định dạng Webhook URL không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Webhook URL bắt buộc dùng giao thức https:// bảo mật.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || PRIVATE_HOST_PATTERNS.some((rx) => rx.test(hostname))) {
    return {
      valid: false,
      error: 'Webhook URL không được trỏ tới địa chỉ nội bộ hoặc localhost.',
    };
  }
  return { valid: true, normalized: parsed.toString() };
}

function getSetting(db: Database.Database, key: string, fallback = ''): string {
  try {
    const row = db
      .prepare('SELECT value FROM site_settings WHERE key = ? LIMIT 1')
      .get(key) as { value?: string } | undefined;
    return row?.value ?? fallback;
  } catch {
    return fallback;
  }
}

function setSetting(db: Database.Database, key: string, value: string) {
  db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export function registerRecoveryEngineRoutes({
  app,
  db,
  requireOrdersPermission,
  logAudit,
}: RecoveryRouteDeps) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cart_recovery_sessions (
      session_key TEXT PRIMARY KEY,
      user_id INTEGER,
      customer_name TEXT DEFAULT '',
      customer_email TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      items_json TEXT NOT NULL DEFAULT '[]',
      item_count INTEGER NOT NULL DEFAULT 0,
      subtotal_vnd INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      reminder_count INTEGER NOT NULL DEFAULT 0,
      last_reminded_at TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recovery_dispatch_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_type TEXT NOT NULL,
      target_ref TEXT NOT NULL,
      customer_name TEXT DEFAULT '',
      customer_contact TEXT DEFAULT '',
      channel TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL DEFAULT 0,
      voucher_code TEXT DEFAULT '',
      delivery_status TEXT NOT NULL,
      http_status INTEGER DEFAULT 0,
      response_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Public cart heartbeat so abandoned carts with contact info can be recovered
  app.post('/api/recovery/heartbeat', (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawKey = String(body.sessionKey || '').trim().slice(0, 80);
    if (!rawKey || !/^[A-Za-z0-9_-]{6,80}$/.test(rawKey)) {
      res.status(400).json({ error: 'Invalid session key' });
      return;
    }

    const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
    const subtotalVnd = Math.max(0, Math.round(Number(body.subtotalVnd || 0)));
    const itemCount = Math.max(0, Math.round(Number(body.itemCount || items.length)));

    if (itemCount === 0 || subtotalVnd === 0) {
      db.prepare("UPDATE cart_recovery_sessions SET status = 'converted', updated_at = CURRENT_TIMESTAMP WHERE session_key = ?").run(rawKey);
      res.json({ ok: true, cleared: true });
      return;
    }

    const userId = req.authUser?.userId ?? null;
    const customerName = String(body.customerName || '').trim().slice(0, 120);
    const customerEmail = String(body.customerEmail || req.authUser?.email || '').trim().slice(0, 140);
    const customerPhone = String(body.customerPhone || '').trim().slice(0, 32);

    const safeItems = items.map((it: any) => ({
      name: String(it?.nameVi || it?.name || '').slice(0, 100),
      variant: String(it?.variantLabel || '').slice(0, 40),
      qty: Math.max(1, Math.min(999, Number(it?.quantity || 1))),
      priceVnd: Math.max(0, Math.round(Number(it?.unitPriceVnd || 0))),
    }));

    db.prepare(
      `INSERT INTO cart_recovery_sessions
         (session_key, user_id, customer_name, customer_email, customer_phone, items_json, item_count, subtotal_vnd, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', CURRENT_TIMESTAMP)
       ON CONFLICT(session_key) DO UPDATE SET
         user_id = COALESCE(excluded.user_id, cart_recovery_sessions.user_id),
         customer_name = CASE WHEN excluded.customer_name != '' THEN excluded.customer_name ELSE cart_recovery_sessions.customer_name END,
         customer_email = CASE WHEN excluded.customer_email != '' THEN excluded.customer_email ELSE cart_recovery_sessions.customer_email END,
         customer_phone = CASE WHEN excluded.customer_phone != '' THEN excluded.customer_phone ELSE cart_recovery_sessions.customer_phone END,
         items_json = excluded.items_json,
         item_count = excluded.item_count,
         subtotal_vnd = excluded.subtotal_vnd,
         status = 'active',
         updated_at = CURRENT_TIMESTAMP`
    ).run(
      rawKey,
      userId,
      customerName,
      customerEmail,
      customerPhone,
      JSON.stringify(safeItems),
      itemCount,
      subtotalVnd
    );

    res.json({ ok: true });
  });

  // Admin overview: unpaid VietQR / bank orders + abandoned carts + webhook config + logs
  app.get('/api/admin/recovery/overview', requireOrdersPermission, (_req, res) => {
    const unpaidOrders = db
      .prepare(
        `SELECT id, order_code, user_id, customer_name, customer_email, customer_phone,
                total_vnd, payment_method, payment_status, status, created_at
         FROM orders
         WHERE payment_status IN ('pending', 'unpaid')
           AND status NOT IN ('cancelled', 'completed')
         ORDER BY created_at DESC
         LIMIT 40`
      )
      .all() as Array<Record<string, unknown>>;

    const abandonedCarts = db
      .prepare(
        `SELECT session_key, user_id, customer_name, customer_email, customer_phone,
                items_json, item_count, subtotal_vnd, reminder_count, last_reminded_at, updated_at
         FROM cart_recovery_sessions
         WHERE status = 'active' AND subtotal_vnd > 0
         ORDER BY updated_at DESC
         LIMIT 40`
      )
      .all() as Array<Record<string, unknown>>;

    const logs = db
      .prepare(
        `SELECT id, target_type, target_ref, customer_name, customer_contact, channel,
                amount_vnd, voucher_code, delivery_status, http_status, response_note, created_at
         FROM recovery_dispatch_logs
         ORDER BY id DESC
         LIMIT 30`
      )
      .all();

    const config = {
      webhookUrl: getSetting(db, 'recovery_webhook_url', ''),
      hasWebhookSecret: Boolean(getSetting(db, 'recovery_webhook_secret', '')),
      zaloOaUrl: getSetting(db, 'zalo_url', ''),
      voucherCode: getSetting(db, 'recovery_voucher_code', 'ROAR10'),
      delayMinutes: Number(getSetting(db, 'recovery_delay_minutes', '30')) || 30,
      messageTemplate: getSetting(
        db,
        'recovery_message_template',
        'Chào {{name}}, ROAR COFFEE® vẫn đang giữ đơn/giỏ hàng {{ref}} trị giá {{amount}} cho bạn. Hoàn tất hôm nay kèm mã {{voucher}} để được ưu đãi rang mới 48h nhé!'
      ),
    };

    const stats = {
      unpaidOrderCount: unpaidOrders.length,
      unpaidTotalVnd: unpaidOrders.reduce((s, o) => s + Number(o.total_vnd || 0), 0),
      abandonedCartCount: abandonedCarts.length,
      abandonedTotalVnd: abandonedCarts.reduce((s, c) => s + Number(c.subtotal_vnd || 0), 0),
      totalDispatched: logs.length,
    };

    res.json({
      ok: true,
      config,
      stats,
      unpaidOrders,
      abandonedCarts: abandonedCarts.map((c) => {
        let items: unknown[] = [];
        try {
          items = JSON.parse(String(c.items_json || '[]'));
        } catch {
          items = [];
        }
        return { ...c, items };
      }),
      logs,
    });
  });

  // Save Webhook / Zalo OA / Email relay recovery settings (SSRF-safe)
  app.patch('/api/admin/recovery/config', requireOrdersPermission, (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const webhookCheck = validatePublicHttpsWebhookUrl(String(body.webhookUrl || ''));
    if (!webhookCheck.valid) {
      res.status(400).json({ error: webhookCheck.error });
      return;
    }

    const voucherCode = String(body.voucherCode || 'ROAR10')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);
    const delayMinutes = Math.max(5, Math.min(1440, Math.round(Number(body.delayMinutes || 30))));
    const messageTemplate = String(body.messageTemplate || '').trim().slice(0, 600);

    setSetting(db, 'recovery_webhook_url', webhookCheck.normalized || '');
    setSetting(db, 'recovery_voucher_code', voucherCode || 'ROAR10');
    setSetting(db, 'recovery_delay_minutes', String(delayMinutes));
    if (messageTemplate) {
      setSetting(db, 'recovery_message_template', messageTemplate);
    }

    if (typeof body.webhookSecret === 'string' && body.webhookSecret.trim()) {
      setSetting(db, 'recovery_webhook_secret', body.webhookSecret.trim().slice(0, 200));
    } else if (body.clearWebhookSecret === true) {
      setSetting(db, 'recovery_webhook_secret', '');
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_RECOVERY_CONFIG', 'site_settings', 'recovery', {
      webhookConfigured: Boolean(webhookCheck.normalized),
      voucherCode,
      delayMinutes,
    });

    res.json({ ok: true });
  });

  // Dispatch a recovery webhook (Zalo OA / n8n / Make / Email relay) + in-app notification
  app.post('/api/admin/recovery/dispatch', requireOrdersPermission, async (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const targetType = ['unpaid_order', 'abandoned_cart', 'test_ping'].includes(String(body.targetType || ''))
      ? String(body.targetType)
      : 'unpaid_order';
    const targetRef = String(body.targetRef || 'PING').trim().slice(0, 80);

    const webhookUrl = getSetting(db, 'recovery_webhook_url', '');
    const webhookSecret = getSetting(db, 'recovery_webhook_secret', '');
    const voucherCode = getSetting(db, 'recovery_voucher_code', 'ROAR10');
    const template = getSetting(
      db,
      'recovery_message_template',
      'Chào {{name}}, ROAR COFFEE® vẫn đang giữ {{ref}} trị giá {{amount}} cho bạn. Dùng mã {{voucher}} khi hoàn tất nhé!'
    );

    let customerName = 'Quý khách';
    let customerEmail = '';
    let customerPhone = '';
    let amountVnd = 0;
    let userId: number | null = null;

    if (targetType === 'unpaid_order') {
      const order = db
        .prepare(
          'SELECT id, order_code, user_id, customer_name, customer_email, customer_phone, total_vnd FROM orders WHERE order_code = ? LIMIT 1'
        )
        .get(targetRef) as any;
      if (!order) {
        res.status(404).json({ error: 'Không tìm thấy đơn hàng cần nhắc thanh toán.' });
        return;
      }
      customerName = order.customer_name || 'Quý khách';
      customerEmail = order.customer_email || '';
      customerPhone = order.customer_phone || '';
      amountVnd = Number(order.total_vnd || 0);
      userId = order.user_id || null;
    } else if (targetType === 'abandoned_cart') {
      const cart = db
        .prepare(
          'SELECT session_key, user_id, customer_name, customer_email, customer_phone, subtotal_vnd FROM cart_recovery_sessions WHERE session_key = ? LIMIT 1'
        )
        .get(targetRef) as any;
      if (!cart) {
        res.status(404).json({ error: 'Không tìm thấy phiên giỏ hàng.' });
        return;
      }
      customerName = cart.customer_name || 'Quý khách';
      customerEmail = cart.customer_email || '';
      customerPhone = cart.customer_phone || '';
      amountVnd = Number(cart.subtotal_vnd || 0);
      userId = cart.user_id || null;
      db.prepare(
        'UPDATE cart_recovery_sessions SET reminder_count = reminder_count + 1, last_reminded_at = CURRENT_TIMESTAMP WHERE session_key = ?'
      ).run(targetRef);
    }

    const renderedMessage = template
      .replace(/\{\{name\}\}/g, customerName)
      .replace(/\{\{ref\}\}/g, targetRef)
      .replace(/\{\{amount\}\}/g, `${amountVnd.toLocaleString('vi-VN')} ₫`)
      .replace(/\{\{voucher\}\}/g, voucherCode);

    // 1. Send in-app member notification if customer has an account
    if (userId && targetType !== 'test_ping') {
      try {
        db.prepare(
          `INSERT INTO user_notifications (user_id, title_vi, title_en, message_vi, message_en, category, link_url)
           VALUES (?, ?, ?, ?, ?, 'order', ?)`
        ).run(
          userId,
          targetType === 'unpaid_order'
            ? `Nhắc hoàn tất thanh toán VietQR #${targetRef}`
            : 'Giỏ cà phê ROAR của bạn đang chờ',
          targetType === 'unpaid_order'
            ? `Complete VietQR payment for #${targetRef}`
            : 'Your ROAR coffee cart is waiting',
          renderedMessage,
          renderedMessage,
          targetType === 'unpaid_order' ? `/tra-cuu-don-hang?code=${encodeURIComponent(targetRef)}` : '/cart'
        );
      } catch {
        // non-blocking
      }
    }

    // 2. Dispatch HTTPS webhook (Zalo OA / n8n / Make / Email API) if configured
    let deliveryStatus = 'in_app_only';
    let httpStatus = 0;
    let responseNote = 'Đã ghi nhận & gửi thông báo trong tài khoản (chưa cấu hình Webhook URL ngoài).';

    if (webhookUrl) {
      const urlCheck = validatePublicHttpsWebhookUrl(webhookUrl);
      if (!urlCheck.valid || !urlCheck.normalized) {
        res.status(400).json({ error: urlCheck.error || 'Webhook URL không hợp lệ.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'User-Agent': 'ROAR-Coffee-Recovery-Webhook/1.0',
        };
        if (webhookSecret) {
          headers.Authorization = `Bearer ${webhookSecret}`;
        }
        const upstream = await fetch(urlCheck.normalized, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            event: `roar.recovery.${targetType}`,
            timestamp: new Date().toISOString(),
            reference: targetRef,
            customer: {
              name: customerName,
              email: customerEmail,
              phone: customerPhone,
            },
            amountVnd,
            voucherCode,
            message: renderedMessage,
          }),
        });
        httpStatus = upstream.status;
        deliveryStatus = upstream.ok ? 'webhook_sent' : 'webhook_failed';
        responseNote = upstream.ok
          ? `Webhook phản hồi HTTP ${upstream.status} thành công.`
          : `Webhook trả về HTTP ${upstream.status}.`;
      } catch (err: any) {
        deliveryStatus = 'webhook_failed';
        responseNote = err?.name === 'AbortError' ? 'Webhook quá thời gian chờ (7s).' : 'Không thể kết nối máy chủ Webhook.';
      } finally {
        clearTimeout(timer);
      }
    }

    db.prepare(
      `INSERT INTO recovery_dispatch_logs
         (target_type, target_ref, customer_name, customer_contact, channel, amount_vnd, voucher_code, delivery_status, http_status, response_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      targetType,
      targetRef,
      customerName,
      customerPhone || customerEmail || 'Khách vãng lai',
      webhookUrl ? 'webhook+in_app' : 'in_app_zalo',
      amountVnd,
      voucherCode,
      deliveryStatus,
      httpStatus,
      responseNote
    );

    logAudit(req.authUser!.userId, req.authUser!.email, 'DISPATCH_RECOVERY', targetType, targetRef, {
      deliveryStatus,
      httpStatus,
    });

    res.json({
      ok: true,
      deliveryStatus,
      httpStatus,
      responseNote,
      renderedMessage,
    });
  });
}
