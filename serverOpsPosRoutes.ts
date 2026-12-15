import crypto from 'crypto';
import type express from 'express';
import type Database from 'better-sqlite3';

interface OpsPosDeps {
  requirePermission: (permission: any) => express.RequestHandler;
  getPointsSummary: (userId: number) => {
    available: number;
    pending: number;
    redeemed: number;
    expired: number;
    expiringSoon: number;
  };
  syncUserTierInDb: (userId: number) => void;
  createUserNotification: (
    userId: number,
    payload: {
      titleVi: string;
      titleEn: string;
      messageVi: string;
      messageEn: string;
      category: 'order' | 'promo' | 'loyalty' | 'event' | 'system';
      linkUrl?: string;
    }
  ) => void;
  scheduleSnapshotSync: (db: Database.Database) => void;
}

function getSetting(db: Database.Database, key: string): string {
  const row = db.prepare('SELECT value FROM site_settings WHERE key = ?').get(key) as any;
  return String(row?.value || '').trim();
}

function setSetting(db: Database.Database, key: string, value: string): void {
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, value);
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function validatePublicWebhookUrl(rawUrl: string): { ok: boolean; error?: string; normalized?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: true, normalized: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'URL Webhook không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Webhook nhận cảnh báo bắt buộc dùng giao thức HTTPS bảo mật.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^fc|^fd|^fe80:/i.test(host)
  ) {
    return { ok: false, error: 'Không cho phép gửi webhook đến địa chỉ mạng nội bộ hoặc localhost.' };
  }
  return { ok: true, normalized: parsed.toString() };
}

export async function dispatchOperationalAlert(
  db: Database.Database,
  payload: {
    eventType: 'new_order' | 'wallet_topup' | 'wallet_withdraw' | 'low_stock' | 'cancel_return' | 'vietqr_reconciled' | 'test_alert';
    title: string;
    message: string;
    meta?: Record<string, unknown>;
  }
): Promise<{ sentChannels: string[]; logged: boolean }> {
  const eventToggleMap: Record<string, string> = {
    new_order: 'ops_alert_new_order',
    wallet_topup: 'ops_alert_wallet_topup',
    wallet_withdraw: 'ops_alert_wallet_topup',
    low_stock: 'ops_alert_low_stock',
    cancel_return: 'ops_alert_cancel_return',
  };
  const toggleKey = eventToggleMap[payload.eventType];
  if (toggleKey && getSetting(db, toggleKey) === '0') {
    return { sentChannels: [], logged: false };
  }

  const sentChannels: string[] = [];
  const logStmt = db.prepare(`
    INSERT INTO ops_alert_logs (event_type, channel, title, message, status, detail)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  // Always write internal operational audit trail
  try {
    logStmt.run(
      payload.eventType,
      'audit',
      payload.title.slice(0, 180),
      payload.message.slice(0, 600),
      'logged',
      payload.meta ? JSON.stringify(payload.meta).slice(0, 400) : ''
    );
  } catch {
    // non-fatal
  }

  const tgToken = process.env.TELEGRAM_BOT_TOKEN || getSetting(db, 'ops_telegram_bot_token');
  const tgChatId = process.env.TELEGRAM_CHAT_ID || getSetting(db, 'ops_telegram_chat_id');

  if (tgToken && tgChatId) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const tgText = `[ROAR OPS] ${payload.title}\n${payload.message}`;
      const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: tgText.slice(0, 3900),
          disable_web_page_preview: true,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        sentChannels.push('telegram');
        logStmt.run(payload.eventType, 'telegram', payload.title.slice(0, 180), payload.message.slice(0, 600), 'sent', 'HTTP 200');
      } else {
        logStmt.run(payload.eventType, 'telegram', payload.title.slice(0, 180), payload.message.slice(0, 600), 'failed', `HTTP ${resp.status}`);
      }
    } catch (err: any) {
      logStmt.run(
        payload.eventType,
        'telegram',
        payload.title.slice(0, 180),
        payload.message.slice(0, 600),
        'failed',
        String(err?.message || 'Timeout').slice(0, 200)
      );
    }
  }

  const customUrl = getSetting(db, 'ops_custom_webhook_url');
  const urlCheck = validatePublicWebhookUrl(customUrl);
  if (urlCheck.ok && urlCheck.normalized) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(urlCheck.normalized, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ROAR-COFFEE-OpsAlert/1.0' },
        body: JSON.stringify({
          brand: 'ROAR COFFEE',
          eventType: payload.eventType,
          title: payload.title,
          message: payload.message,
          meta: payload.meta || {},
          timestamp: new Date().toISOString(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        sentChannels.push('webhook');
        logStmt.run(payload.eventType, 'webhook', payload.title.slice(0, 180), payload.message.slice(0, 600), 'sent', `HTTP ${resp.status}`);
      } else {
        logStmt.run(payload.eventType, 'webhook', payload.title.slice(0, 180), payload.message.slice(0, 600), 'failed', `HTTP ${resp.status}`);
      }
    } catch (err: any) {
      logStmt.run(
        payload.eventType,
        'webhook',
        payload.title.slice(0, 180),
        payload.message.slice(0, 600),
        'failed',
        String(err?.message || 'Timeout').slice(0, 200)
      );
    }
  }

  return { sentChannels, logged: true };
}

function runVietQrReconciliation(
  db: Database.Database,
  deps: OpsPosDeps,
  input: {
    provider: string;
    externalTxId: string;
    content: string;
    amountVnd: number;
  }
) {
  const cleanProvider = String(input.provider || 'sepay').trim().slice(0, 40) || 'sepay';
  const cleanTxId = String(input.externalTxId || '').trim().slice(0, 120);
  const rawContent = String(input.content || '').trim().slice(0, 500);
  const amountVnd = Math.round(Number(input.amountVnd || 0));

  if (!cleanTxId || amountVnd <= 0) {
    return { status: 'invalid', matchType: 'invalid', matchedRef: '', note: 'Thiếu mã giao dịch hoặc số tiền không hợp lệ.' };
  }

  const autoWallet = getSetting(db, 'vietqr_auto_approve_wallet') !== '0';
  const autoOrders = getSetting(db, 'vietqr_auto_approve_orders') !== '0';

  const txResult = db.transaction(() => {
    const existingLog = db
      .prepare('SELECT id, status, match_type, matched_ref FROM webhook_reconcile_logs WHERE external_tx_id = ?')
      .get(cleanTxId) as any;
    if (existingLog) {
      return {
        status: 'duplicate',
        matchType: existingLog.match_type,
        matchedRef: existingLog.matched_ref,
        note: `Giao dịch ${cleanTxId} đã được xử lý trước đó (chống cộng trùng).`,
      };
    }

    const normalizedContent = rawContent.toUpperCase().replace(/\s+/g, '');

    // 1. Try matching pending wallet_topup_requests
    if (autoWallet) {
      const pendingTopups = db
        .prepare("SELECT * FROM wallet_topup_requests WHERE status = 'pending' ORDER BY id DESC LIMIT 100")
        .all() as any[];

      const matchedTopup = pendingTopups.find((reqRow) => {
        const refNorm = String(reqRow.reference_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const contentNorm = normalizedContent.replace(/[^A-Z0-9]/g, '');
        return refNorm.length >= 6 && contentNorm.includes(refNorm);
      });

      if (matchedTopup) {
        if (amountVnd < Number(matchedTopup.amount_vnd || 0)) {
          db.prepare(`
            INSERT INTO webhook_reconcile_logs (provider, external_tx_id, raw_content, matched_ref, match_type, amount_vnd, status, note)
            VALUES (?, ?, ?, ?, 'wallet_topup', ?, 'amount_mismatch', ?)
          `).run(
            cleanProvider,
            cleanTxId,
            rawContent,
            matchedTopup.reference_code,
            amountVnd,
            `Chuyển thiếu: nhận ${amountVnd.toLocaleString('vi-VN')}₫ / yêu cầu ${Number(matchedTopup.amount_vnd).toLocaleString('vi-VN')}₫`
          );
          return {
            status: 'amount_mismatch',
            matchType: 'wallet_topup',
            matchedRef: matchedTopup.reference_code,
            note: `Số tiền chuyển (${amountVnd.toLocaleString('vi-VN')}₫) nhỏ hơn yêu cầu nạp (${Number(matchedTopup.amount_vnd).toLocaleString('vi-VN')}₫).`,
          };
        }

        const updReq = db
          .prepare(
            "UPDATE wallet_topup_requests SET status = 'approved', reviewed_at = datetime('now'), admin_note = ? WHERE id = ? AND status = 'pending'"
          )
          .run(`Auto-reconciled via ${cleanProvider} (${cleanTxId})`, matchedTopup.id);

        if (updReq.changes === 1) {
          const totalCredit = Number(matchedTopup.total_credit_vnd || matchedTopup.amount_vnd || 0);
          const ptsDelta = Number(matchedTopup.points_delta || 0);
          db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(
            totalCredit,
            matchedTopup.user_id
          );
          db.prepare(`
            INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
            VALUES (?, 'topup', ?, ?, ?, ?, ?, ?)
          `).run(
            matchedTopup.user_id,
            Number(matchedTopup.amount_vnd || 0),
            Number(matchedTopup.bonus_vnd || 0),
            Number(matchedTopup.bonus_pct || 0),
            ptsDelta,
            `Tự động cộng Ví qua VietQR (${cleanProvider}) · ${matchedTopup.reference_code}`,
            matchedTopup.reference_code
          );

          if (ptsDelta > 0) {
            db.prepare(`
              INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en, expires_at)
              VALUES (?, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
            `).run(
              matchedTopup.user_id,
              ptsDelta,
              `Thưởng +${ptsDelta} điểm nạp Ví ROAR (${matchedTopup.reference_code})`,
              `+${ptsDelta} pts ROAR Wallet top-up bonus (${matchedTopup.reference_code})`
            );
            deps.syncUserTierInDb(matchedTopup.user_id);
          }

          deps.createUserNotification(matchedTopup.user_id, {
            category: 'loyalty',
            titleVi: `Nạp Ví ROAR thành công (+${totalCredit.toLocaleString('vi-VN')}₫)!`,
            titleEn: `ROAR Wallet Credited (+${totalCredit.toLocaleString('en-US')} VND)!`,
            messageVi: `Hệ thống đã tự động đối soát giao dịch ${matchedTopup.reference_code} và cộng ${totalCredit.toLocaleString('vi-VN')}₫${ptsDelta > 0 ? ` + ${ptsDelta} điểm thưởng` : ''} vào tài khoản của bạn.`,
            messageEn: `VietQR transfer ${matchedTopup.reference_code} was automatically verified and credited to your ROAR Wallet.`,
            linkUrl: '/account?tab=wallet',
          });

          db.prepare(`
            INSERT INTO webhook_reconcile_logs (provider, external_tx_id, raw_content, matched_ref, match_type, amount_vnd, status, note)
            VALUES (?, ?, ?, ?, 'wallet_topup', ?, 'matched', ?)
          `).run(
            cleanProvider,
            cleanTxId,
            rawContent,
            matchedTopup.reference_code,
            amountVnd,
            `Tự động cộng ${totalCredit.toLocaleString('vi-VN')}₫ + ${ptsDelta} điểm vào Ví thành viên #${matchedTopup.user_id}`
          );

          return {
            status: 'matched',
            matchType: 'wallet_topup',
            matchedRef: matchedTopup.reference_code,
            note: `Đã tự động duyệt nạp Ví ${matchedTopup.reference_code} (+${totalCredit.toLocaleString('vi-VN')}₫).`,
          };
        }
      }
    }

    // 2. Try matching unpaid orders
    if (autoOrders) {
      const unpaidOrders = db
        .prepare(
          "SELECT * FROM orders WHERE payment_status IN ('awaiting_payment', 'pending_verification') AND order_status NOT IN ('Cancelled', 'Returned') ORDER BY id DESC LIMIT 120"
        )
        .all() as any[];

      const matchedOrder = unpaidOrders.find((o) => {
        const ordNorm = String(o.order_number || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const contentNorm = normalizedContent.replace(/[^A-Z0-9]/g, '');
        return ordNorm.length >= 6 && contentNorm.includes(ordNorm);
      });

      if (matchedOrder) {
        if (amountVnd < Number(matchedOrder.total || 0)) {
          db.prepare(`
            INSERT INTO webhook_reconcile_logs (provider, external_tx_id, raw_content, matched_ref, match_type, amount_vnd, status, note)
            VALUES (?, ?, ?, ?, 'order', ?, 'amount_mismatch', ?)
          `).run(
            cleanProvider,
            cleanTxId,
            rawContent,
            matchedOrder.order_number,
            amountVnd,
            `Chuyển thiếu: nhận ${amountVnd.toLocaleString('vi-VN')}₫ / đơn hàng ${Number(matchedOrder.total).toLocaleString('vi-VN')}₫`
          );
          return {
            status: 'amount_mismatch',
            matchType: 'order',
            matchedRef: matchedOrder.order_number,
            note: `Số tiền chuyển (${amountVnd.toLocaleString('vi-VN')}₫) nhỏ hơn tổng đơn ${matchedOrder.order_number} (${Number(matchedOrder.total).toLocaleString('vi-VN')}₫).`,
          };
        }

        const nextOrderStatus = matchedOrder.order_status === 'Pending' ? 'Confirmed' : matchedOrder.order_status;
        db.prepare(
          "UPDATE orders SET payment_status = 'paid', order_status = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(nextOrderStatus, matchedOrder.id);

        // Activate any pending gift voucher dispatches linked to this order
        db.prepare(
          "UPDATE gift_voucher_dispatches SET status = 'active' WHERE order_id = ? AND status = 'pending_payment'"
        ).run(matchedOrder.id);

        if (matchedOrder.user_id) {
          deps.createUserNotification(matchedOrder.user_id, {
            category: 'order',
            titleVi: `Đã xác nhận thanh toán đơn ${matchedOrder.order_number}!`,
            titleEn: `Payment Confirmed for ${matchedOrder.order_number}!`,
            messageVi: `ROAR COFFEE đã tự động đối soát chuyển khoản ${amountVnd.toLocaleString('vi-VN')}₫ và chuyển đơn hàng sang bước chuẩn bị rang đóng gói.`,
            messageEn: `We automatically confirmed your ${amountVnd.toLocaleString('en-US')} VND transfer and moved your order to roasting & packing.`,
            linkUrl: '/account?tab=orders',
          });
        }

        db.prepare(`
          INSERT INTO webhook_reconcile_logs (provider, external_tx_id, raw_content, matched_ref, match_type, amount_vnd, status, note)
          VALUES (?, ?, ?, ?, 'order', ?, 'matched', ?)
        `).run(
          cleanProvider,
          cleanTxId,
          rawContent,
          matchedOrder.order_number,
          amountVnd,
          `Tự động đánh dấu Đã thanh toán & chuyển trạng thái ${nextOrderStatus}`
        );

        return {
          status: 'matched',
          matchType: 'order',
          matchedRef: matchedOrder.order_number,
          note: `Đã tự động xác nhận thanh toán đơn ${matchedOrder.order_number} (${amountVnd.toLocaleString('vi-VN')}₫).`,
        };
      }
    }

    // 3. Unmatched transaction
    db.prepare(`
      INSERT INTO webhook_reconcile_logs (provider, external_tx_id, raw_content, matched_ref, match_type, amount_vnd, status, note)
      VALUES (?, ?, ?, '', 'unmatched', ?, 'unmatched', 'Không khớp mã nạp Ví hoặc mã đơn hàng đang chờ thanh toán')
    `).run(cleanProvider, cleanTxId, rawContent, amountVnd);

    return {
      status: 'unmatched',
      matchType: 'unmatched',
      matchedRef: '',
      note: 'Không tìm thấy yêu cầu nạp Ví hoặc đơn hàng chờ thanh toán khớp với nội dung chuyển khoản.',
    };
  })();

  if (txResult.status === 'matched') {
    deps.scheduleSnapshotSync(db);
    void dispatchOperationalAlert(db, {
      eventType: 'vietqr_reconciled',
      title: `VietQR tự động khớp: ${txResult.matchedRef}`,
      message: txResult.note,
      meta: { provider: cleanProvider, externalTxId: cleanTxId, amountVnd },
    });
  }

  return txResult;
}

export function registerOpsPosRoutes(app: express.Express, db: Database.Database, deps: OpsPosDeps): void {
  // 1. Public VietQR Auto-Reconciliation Webhook (SePay / Casso / PayOS)
  app.post('/api/webhooks/vietqr', (req, res) => {
    const configuredSecret = process.env.ROAR_VIETQR_WEBHOOK_SECRET || getSetting(db, 'vietqr_webhook_secret');
    if (!configuredSecret) {
      res.status(503).json({
        ok: false,
        error: 'VietQR webhook secret is not configured yet. Set it in Admin > Ops Automation or ROAR_VIETQR_WEBHOOK_SECRET.',
      });
      return;
    }

    const authHeader = String(req.headers.authorization || '').trim();
    const bearerToken = authHeader.replace(/^(Bearer|Apikey)\s+/i, '').trim();
    const headerSecret = String(req.headers['x-webhook-secret'] || req.headers['secure-token'] || bearerToken || '').trim();

    if (!safeTimingEqual(headerSecret, configuredSecret)) {
      res.status(401).json({ ok: false, error: 'Unauthorized webhook signature' });
      return;
    }

    const body = req.body || {};
    // Normalize payload across SePay, Casso, PayOS, and generic schemas
    const firstCassoTx = Array.isArray(body.data) && body.data.length > 0 ? body.data[0] : body.data || null;
    const provider = String(body.provider || getSetting(db, 'vietqr_webhook_provider') || 'sepay');
    const externalTxId = String(
      body.externalTxId ||
        body.id ||
        body.referenceCode ||
        firstCassoTx?.tid ||
        firstCassoTx?.id ||
        firstCassoTx?.reference ||
        `TX-${Date.now()}`
    );
    const content = String(
      body.content ||
        body.description ||
        body.transferContent ||
        firstCassoTx?.description ||
        firstCassoTx?.content ||
        ''
    );
    const amountVnd = Number(
      body.amountVnd ??
        body.transferAmount ??
        body.amount ??
        firstCassoTx?.amount ??
        0
    );

    const result = runVietQrReconciliation(db, deps, { provider, externalTxId, content, amountVnd });
    res.json({ ok: true, result });
  });

  // 2. Admin Ops Automation Settings & Logs
  app.get('/api/admin/ops/automation', deps.requirePermission('orders'), (req, res) => {
    const envSecret = String(process.env.ROAR_VIETQR_WEBHOOK_SECRET || '').trim();
    const dbSecret = getSetting(db, 'vietqr_webhook_secret');
    const activeSecret = envSecret || dbSecret;
    const secretSource = envSecret ? 'env' : dbSecret ? 'settings' : 'none';

    const envTg = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
    const dbTgToken = getSetting(db, 'ops_telegram_bot_token');
    const dbTgChatId = getSetting(db, 'ops_telegram_chat_id');
    const tgChatId = process.env.TELEGRAM_CHAT_ID || dbTgChatId;

    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'roarcoffee.vn').split(',')[0].trim();

    const reconcileLogs = db
      .prepare('SELECT * FROM webhook_reconcile_logs ORDER BY id DESC LIMIT 25')
      .all();
    const alertLogs = db
      .prepare('SELECT * FROM ops_alert_logs ORDER BY id DESC LIMIT 25')
      .all();
    const pendingTopups = db
      .prepare(`
        SELECT w.id, w.reference_code, w.amount_vnd, w.total_credit_vnd, w.created_at,
               u.full_name, u.email
        FROM wallet_topup_requests w
        JOIN users u ON u.id = w.user_id
        WHERE w.status = 'pending'
        ORDER BY w.id DESC
        LIMIT 12
      `)
      .all();
    const unpaidOrders = db
      .prepare(`
        SELECT id, order_number, customer_name, total, payment_method, payment_status, created_at
        FROM orders
        WHERE payment_status IN ('awaiting_payment', 'pending_verification')
          AND order_status NOT IN ('Cancelled', 'Returned')
        ORDER BY id DESC
        LIMIT 12
      `)
      .all();

    res.json({
      webhook: {
        endpointUrl: `${proto}://${host}/api/webhooks/vietqr`,
        provider: getSetting(db, 'vietqr_webhook_provider') || 'sepay',
        hasSecret: Boolean(activeSecret),
        secretSource,
        secretPreview: activeSecret ? `${activeSecret.slice(0, 4)}••••${activeSecret.slice(-4)}` : '',
        autoApproveWallet: getSetting(db, 'vietqr_auto_approve_wallet') !== '0',
        autoApproveOrders: getSetting(db, 'vietqr_auto_approve_orders') !== '0',
      },
      alerts: {
        telegramConfigured: envTg || Boolean(dbTgToken && dbTgChatId),
        telegramSource: envTg ? 'env' : dbTgToken && dbTgChatId ? 'settings' : 'none',
        telegramChatId: tgChatId,
        customWebhookUrl: getSetting(db, 'ops_custom_webhook_url'),
        events: {
          new_order: getSetting(db, 'ops_alert_new_order') !== '0',
          wallet_topup: getSetting(db, 'ops_alert_wallet_topup') !== '0',
          low_stock: getSetting(db, 'ops_alert_low_stock') !== '0',
          cancel_return: getSetting(db, 'ops_alert_cancel_return') !== '0',
        },
      },
      reconcileLogs,
      alertLogs,
      pendingTopups,
      unpaidOrders,
    });
  });

  app.put('/api/admin/ops/automation', deps.requirePermission('orders'), (req, res) => {
    const body = req.body || {};
    if (typeof body.customWebhookUrl === 'string') {
      const check = validatePublicWebhookUrl(body.customWebhookUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      setSetting(db, 'ops_custom_webhook_url', check.normalized || '');
    }
    if (typeof body.provider === 'string' && ['sepay', 'casso', 'payos', 'custom'].includes(body.provider)) {
      setSetting(db, 'vietqr_webhook_provider', body.provider);
    }
    if (typeof body.webhookSecret === 'string' && body.webhookSecret.trim().length >= 8) {
      setSetting(db, 'vietqr_webhook_secret', body.webhookSecret.trim().slice(0, 128));
    }
    if (typeof body.autoApproveWallet === 'boolean') {
      setSetting(db, 'vietqr_auto_approve_wallet', body.autoApproveWallet ? '1' : '0');
    }
    if (typeof body.autoApproveOrders === 'boolean') {
      setSetting(db, 'vietqr_auto_approve_orders', body.autoApproveOrders ? '1' : '0');
    }
    if (typeof body.telegramBotToken === 'string' && body.telegramBotToken.trim()) {
      setSetting(db, 'ops_telegram_bot_token', body.telegramBotToken.trim().slice(0, 160));
    }
    if (typeof body.telegramChatId === 'string') {
      setSetting(db, 'ops_telegram_chat_id', body.telegramChatId.trim().slice(0, 80));
    }
    if (body.events && typeof body.events === 'object') {
      for (const k of ['new_order', 'wallet_topup', 'low_stock', 'cancel_return'] as const) {
        if (typeof body.events[k] === 'boolean') {
          setSetting(db, `ops_alert_${k}`, body.events[k] ? '1' : '0');
        }
      }
    }
    deps.scheduleSnapshotSync(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/ops/webhook-simulate', deps.requirePermission('orders'), (req, res) => {
    const { provider = 'sepay', externalTxId, content = '', amountVnd = 0 } = req.body || {};
    const txId = String(externalTxId || `SIM-${Date.now()}`).trim();
    const result = runVietQrReconciliation(db, deps, {
      provider: String(provider),
      externalTxId: txId,
      content: String(content),
      amountVnd: Number(amountVnd),
    });
    res.json({ ok: true, result });
  });

  app.post('/api/admin/ops/alert-test', deps.requirePermission('orders'), async (req: any, res) => {
    const actor = String(req.authUser?.email || 'admin');
    const result = await dispatchOperationalAlert(db, {
      eventType: 'test_alert',
      title: 'Kiểm tra kết nối Cảnh báo Vận hành ROAR COFFEE',
      message: `Tin nhắn kiểm thử được gửi bởi ${actor} lúc ${new Date().toLocaleString('vi-VN')}.`,
      meta: { actor },
    });
    res.json({ ok: true, sentChannels: result.sentChannels });
  });

  // 3. Showroom Counter Mini POS Member Lookup
  app.get('/api/admin/pos/member-lookup', deps.requirePermission('orders'), (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ member: null });
      return;
    }
    const qLower = q.toLowerCase();
    const digitsOnly = q.replace(/\D/g, '');
    const row = db
      .prepare(`
        SELECT id, full_name, email, phone, member_code, tier, wallet_balance_vnd
        FROM users
        WHERE LOWER(member_code) = ?
           OR LOWER(email) = ?
           OR (? != '' AND REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '.', '') LIKE ?)
           OR LOWER(full_name) LIKE ?
        ORDER BY id ASC
        LIMIT 1
      `)
      .get(qLower, qLower, digitsOnly, `%${digitsOnly}%`, `%${qLower}%`) as any;

    if (!row) {
      res.json({ member: null });
      return;
    }

    const pts = deps.getPointsSummary(row.id);
    res.json({
      member: {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        memberCode: row.member_code,
        tier: row.tier,
        walletBalanceVnd: Number(row.wallet_balance_vnd || 0),
        availablePoints: pts.available,
      },
    });
  });

  // 4. Showroom Counter Mini POS Atomic Checkout (All Products + Exact Variant Stock + Manual Discount)
  app.post('/api/admin/pos/checkout', deps.requirePermission('orders'), (req: any, res) => {
    const {
      items = [],
      memberId = null,
      customerName = '',
      customerPhone = '',
      paymentMethod = 'cash',
      voucherCode = '',
      manualDiscountVnd = 0,
      cashReceivedVnd = 0,
      notes = '',
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Giỏ hàng POS đang trống.' });
      return;
    }
    if (!['cash', 'vietqr', 'wallet', 'points'].includes(String(paymentMethod))) {
      res.status(400).json({ error: 'Phương thức thanh toán POS không hợp lệ.' });
      return;
    }

    const lowStockTriggered: Array<{ sku: string; name: string; remaining: number }> = [];

    try {
      const txOut = db.transaction(() => {
        const resolvedItems: Array<{
          productId: number;
          sku: string;
          nameVi: string;
          nameEn: string;
          variantLabel: string;
          matchedVariantIndex: number;
          quantity: number;
          unitPriceVnd: number;
          lineTotalVnd: number;
        }> = [];

        let subtotal = 0;
        for (const raw of items) {
          const prodId = Number(raw?.productId || 0);
          const qty = Math.max(1, Math.min(500, Math.round(Number(raw?.quantity || 1))));
          const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId) as any;
          if (!prod) {
            throw new Error(`Không tìm thấy sản phẩm #${prodId} trong kho.`);
          }

          let unitPriceVnd = Number(prod.price_vnd || 0);
          let variantLabel = String(raw?.variantLabel || 'Tiêu chuẩn').trim().slice(0, 80);
          const requestedVariantSku = String(raw?.variantSku || '').trim().toUpperCase();
          let sku = String(prod.sku || '');
          let matchedVariantIndex = -1;
          let matchedVariantStock: number | null = null;

          try {
            const variants = JSON.parse(prod.variants_json || '[]');
            if (Array.isArray(variants) && variants.length > 0) {
              let idx = requestedVariantSku
                ? variants.findIndex((v: any) => String(v?.sku || '').trim().toUpperCase() === requestedVariantSku)
                : -1;
              if (idx < 0) {
                idx = variants.findIndex((v: any) => String(v?.label || '') === variantLabel);
              }
              if (idx < 0) idx = 0;
              const matchedVar = variants[idx];
              if (matchedVar) {
                matchedVariantIndex = idx;
                if (Number(matchedVar.priceVnd || 0) > 0) {
                  unitPriceVnd = Number(matchedVar.priceVnd);
                }
                variantLabel = String(matchedVar.label || variantLabel);
                if (matchedVar.sku) sku = String(matchedVar.sku);
                if (typeof matchedVar.stock === 'number' && Number.isFinite(matchedVar.stock)) {
                  matchedVariantStock = Number(matchedVar.stock);
                }
              }
            }
          } catch {
            // use base price
          }

          const availInv = matchedVariantStock !== null ? matchedVariantStock : Number(prod.inventory ?? 0);
          if (availInv < qty) {
            throw new Error(`Sản phẩm "${prod.name_vi} (${variantLabel})" chỉ còn ${availInv} trong kho.`);
          }

          const lineTotalVnd = Math.round(unitPriceVnd * qty);
          subtotal += lineTotalVnd;
          resolvedItems.push({
            productId: prod.id,
            sku,
            nameVi: prod.name_vi,
            nameEn: prod.name_en,
            variantLabel,
            matchedVariantIndex,
            quantity: qty,
            unitPriceVnd,
            lineTotalVnd,
          });
        }

        // Optional promotion code validation
        let discountAmount = 0;
        let appliedVoucher: string | null = null;
        const cleanVoucher = String(voucherCode || '').trim().toUpperCase();
        if (cleanVoucher) {
          const promo = db
            .prepare(
              "SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1 AND (end_date IS NULL OR end_date = '' OR end_date >= date('now'))"
            )
            .get(cleanVoucher) as any;
          if (!promo) {
            throw new Error(`Mã khuyến mãi "${cleanVoucher}" không hợp lệ hoặc đã hết hạn.`);
          }
          if (subtotal < Number(promo.min_order_value || 0)) {
            throw new Error(`Mã "${cleanVoucher}" yêu cầu đơn tối thiểu ${Number(promo.min_order_value).toLocaleString('vi-VN')}₫.`);
          }
          if (promo.usage_limit && Number(promo.used_count || 0) >= Number(promo.usage_limit)) {
            throw new Error(`Mã "${cleanVoucher}" đã hết lượt sử dụng.`);
          }
          if (promo.discount_type === 'percent') {
            let pctDisc = Math.round((subtotal * Number(promo.discount_value || 0)) / 100);
            if (Number(promo.max_discount || 0) > 0) {
              pctDisc = Math.min(pctDisc, Number(promo.max_discount));
            }
            discountAmount = Math.min(subtotal, pctDisc);
          } else if (promo.discount_type === 'fixed') {
            discountAmount = Math.min(subtotal, Number(promo.discount_value || 0));
          }
          appliedVoucher = promo.code;
          db.prepare('UPDATE promotions SET used_count = used_count + 1 WHERE id = ?').run(promo.id);
        }

        // Optional cashier manual counter discount (clamped safely to remaining subtotal)
        const cleanManualDiscount = Math.max(
          0,
          Math.min(subtotal - discountAmount, Math.round(Number(manualDiscountVnd || 0)))
        );
        discountAmount += cleanManualDiscount;

        const member = memberId
          ? (db.prepare('SELECT * FROM users WHERE id = ?').get(Number(memberId)) as any)
          : null;

        let pointsRedeemed = 0;
        let pointsDiscount = 0;
        const total = Math.max(0, subtotal - discountAmount);
        const orderNumber = `POS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

        if (paymentMethod === 'wallet') {
          if (!member) {
            throw new Error('Vui lòng chọn Hội viên ROAR để thanh toán bằng Ví.');
          }
          if (total > 0) {
            const debit = db
              .prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd - ? WHERE id = ? AND wallet_balance_vnd >= ?')
              .run(total, member.id, total);
            if (debit.changes !== 1) {
              throw new Error(
                `Số dư Ví ROAR (${Number(member.wallet_balance_vnd || 0).toLocaleString('vi-VN')}₫) không đủ thanh toán ${total.toLocaleString('vi-VN')}₫.`
              );
            }
            db.prepare(`
              INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
              VALUES (?, 'spend', ?, 0, 0, 0, ?, ?)
            `).run(member.id, -total, `Thanh toán tại quầy POS (${orderNumber})`, orderNumber);
          }
        } else if (paymentMethod === 'points') {
          if (!member) {
            throw new Error('Vui lòng chọn Hội viên ROAR để đổi điểm thanh toán.');
          }
          const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
          const vndPerPoint = Math.max(1, Number(loyalty?.vnd_per_point || 100));
          const ptsSummary = deps.getPointsSummary(member.id);
          const needed = Math.ceil(total / vndPerPoint);
          if (ptsSummary.available < needed) {
            throw new Error(`Hội viên cần ${needed.toLocaleString('vi-VN')} điểm (hiện có ${ptsSummary.available.toLocaleString('vi-VN')} điểm).`);
          }
          pointsRedeemed = needed;
          pointsDiscount = total;
          db.prepare(`
            INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
            VALUES (?, 'redeem', ?, ?, ?)
          `).run(member.id, -needed, `Thanh toán bằng điểm tại quầy POS (${orderNumber})`, `POS checkout point redemption (${orderNumber})`);
        }

        const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
        const ptsPer10k = Math.max(1, Number(loyalty?.points_per_10k_vnd || 1));
        const finalPayable = Math.max(0, total - pointsDiscount);
        const pointsAwarded = member && paymentMethod !== 'points' ? Math.floor((finalPayable / 10000) * ptsPer10k) : 0;

        const cleanCustName = String(member?.full_name || customerName || 'Khách mua tại Showroom').trim().slice(0, 120);
        const cleanCustPhone = String(member?.phone || customerPhone || '').trim().slice(0, 32);
        const cleanCustEmail = String(member?.email || '').trim().toLowerCase().slice(0, 120);
        const staffEmail = String(req.authUser?.email || 'pos');
        const noteParts = [
          String(notes || '').trim().slice(0, 240),
          cleanManualDiscount > 0 ? `Chiết khấu quầy: -${cleanManualDiscount.toLocaleString('vi-VN')}₫` : '',
          `POS Cashier: ${staffEmail}`,
        ].filter(Boolean);
        const noteText = noteParts.join(' · ');

        const insOrder = db
          .prepare(`
            INSERT INTO orders (
              order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
              currency, subtotal, discount_amount, points_redeemed, points_discount, points_awarded,
              shipping_fee, total, voucher_code, payment_method, payment_status, order_status, notes
            ) VALUES (?, ?, ?, ?, ?, 'Mua trực tiếp tại Showroom ROAR (Mini POS)', 'VND', ?, ?, ?, ?, ?, 0, ?, ?, ?, 'paid', 'Completed', ?)
          `)
          .run(
            orderNumber,
            member?.id || null,
            cleanCustName,
            cleanCustEmail,
            cleanCustPhone,
            subtotal,
            discountAmount,
            pointsRedeemed,
            pointsDiscount,
            pointsAwarded,
            finalPayable,
            appliedVoucher,
            paymentMethod,
            noteText
          );

        const orderId = Number(insOrder.lastInsertRowid);
        const insertItemStmt = db.prepare(`
          INSERT INTO order_items (
            order_id, product_id, sku, product_name_vi, product_name_en,
            variant_label, quantity, unit_price_vnd, line_total_vnd
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const insertInvLogStmt = db.prepare(`
          INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
          VALUES (?, ?, ?, ?, ?, ?, 'order_deduct', ?, ?)
        `);

        for (const it of resolvedItems) {
          insertItemStmt.run(
            orderId,
            it.productId,
            it.sku,
            it.nameVi,
            it.nameEn,
            it.variantLabel,
            it.quantity,
            it.unitPriceVnd,
            it.lineTotalVnd
          );

          const latestProd = db.prepare('SELECT inventory, variants_json, low_stock_threshold FROM products WHERE id = ?').get(it.productId) as any;
          const prevInv = Number(latestProd?.inventory ?? 0);
          let nextInv = Math.max(0, prevInv - it.quantity);
          let threshold = Number(latestProd?.low_stock_threshold ?? 10);
          let prevLogQty = prevInv;
          let newLogQty = nextInv;

          try {
            const variants = JSON.parse(latestProd?.variants_json || '[]');
            if (Array.isArray(variants) && it.matchedVariantIndex >= 0 && variants[it.matchedVariantIndex]) {
              const targetVar = variants[it.matchedVariantIndex];
              if (typeof targetVar.stock === 'number' && Number.isFinite(targetVar.stock)) {
                prevLogQty = Number(targetVar.stock);
                newLogQty = Math.max(0, prevLogQty - it.quantity);
                targetVar.stock = newLogQty;
                if (typeof targetVar.lowStockThreshold === 'number' && targetVar.lowStockThreshold > 0) {
                  threshold = targetVar.lowStockThreshold;
                }
                const allHaveStock = variants.every((v: any) => typeof v?.stock === 'number' && Number.isFinite(v.stock));
                if (allHaveStock) {
                  nextInv = variants.reduce((sum: number, v: any) => sum + Math.max(0, Number(v.stock || 0)), 0);
                }
                db.prepare('UPDATE products SET inventory = ?, variants_json = ? WHERE id = ?').run(
                  nextInv,
                  JSON.stringify(variants),
                  it.productId
                );
              } else {
                db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(nextInv, it.productId);
              }
            } else {
              db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(nextInv, it.productId);
            }
          } catch {
            db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(nextInv, it.productId);
          }

          insertInvLogStmt.run(
            it.productId,
            it.sku,
            `${it.nameVi} (${it.variantLabel})`,
            -it.quantity,
            prevLogQty,
            newLogQty,
            `Mini POS ${orderNumber}`,
            staffEmail
          );

          if (newLogQty <= Math.max(5, threshold)) {
            lowStockTriggered.push({
              sku: it.sku,
              name: `${it.nameVi} (${it.variantLabel})`,
              remaining: newLogQty,
            });
          }
        }

        if (member && pointsAwarded > 0) {
          db.prepare(`
            INSERT INTO points_ledger (user_id, entry_type, points, order_id, description_vi, description_en, expires_at)
            VALUES (?, 'earn_available', ?, ?, ?, ?, datetime('now', '+365 days'))
          `).run(
            member.id,
            pointsAwarded,
            orderId,
            `Tích +${pointsAwarded} điểm mua tại Showroom (${orderNumber})`,
            `Earned +${pointsAwarded} pts at Showroom POS (${orderNumber})`
          );
          deps.syncUserTierInDb(member.id);
        }

        if (member) {
          deps.createUserNotification(member.id, {
            category: 'order',
            titleVi: `Hóa đơn Showroom ${orderNumber} thành công!`,
            titleEn: `Showroom Receipt ${orderNumber} Completed!`,
            messageVi: `Cảm ơn bạn đã mua sắm tại ROAR COFFEE Showroom (${finalPayable.toLocaleString('vi-VN')}₫${pointsAwarded > 0 ? ` · +${pointsAwarded} điểm thưởng` : ''}).`,
            messageEn: `Thank you for visiting ROAR COFFEE Showroom (${finalPayable.toLocaleString('en-US')} VND).`,
            linkUrl: '/account?tab=orders',
          });
        }

        const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
        const createdItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
        const refreshedMember = member
          ? (db.prepare('SELECT id, full_name, email, phone, member_code, tier, wallet_balance_vnd FROM users WHERE id = ?').get(member.id) as any)
          : null;

        return {
          order: { ...createdOrder, items: createdItems },
          pointsEarned: pointsAwarded,
          changeVnd: paymentMethod === 'cash' ? Math.max(0, Math.round(Number(cashReceivedVnd || 0)) - finalPayable) : 0,
          member: refreshedMember
            ? {
                id: refreshedMember.id,
                fullName: refreshedMember.full_name,
                email: refreshedMember.email,
                phone: refreshedMember.phone,
                memberCode: refreshedMember.member_code,
                tier: refreshedMember.tier,
                walletBalanceVnd: Number(refreshedMember.wallet_balance_vnd || 0),
                availablePoints: deps.getPointsSummary(refreshedMember.id).available,
              }
            : null,
        };
      })();

      deps.scheduleSnapshotSync(db);

      if (lowStockTriggered.length > 0) {
        const listStr = lowStockTriggered.map((x) => `${x.name} (${x.sku}: còn ${x.remaining})`).join(', ');
        void dispatchOperationalAlert(db, {
          eventType: 'low_stock',
          title: `Cảnh báo sắp hết hàng tại kho (${lowStockTriggered.length} SKU)`,
          message: `Sau đơn POS ${txOut.order.order_number}, các mã sau sắp cạn tồn kho: ${listStr}`,
          meta: { lowStockTriggered },
        });
      }

      res.status(201).json({ ok: true, ...txOut });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Không thể hoàn tất đơn POS.' });
    }
  });

  // 5. Today's POS Shift Summary & Recent Bills for Reprint
  app.get('/api/admin/pos/recent', deps.requirePermission('orders'), (_req, res) => {
    const todayOrders = db
      .prepare(`
        SELECT id, order_number, customer_name, customer_phone, subtotal, discount_amount,
               points_discount, total, payment_method, voucher_code, notes, created_at
        FROM orders
        WHERE order_number LIKE 'POS-%' AND date(created_at, '+7 hours') = date('now', '+7 hours')
        ORDER BY id DESC
      `)
      .all() as any[];

    const recentOrders = db
      .prepare(`
        SELECT id, order_number, customer_name, customer_phone, subtotal, discount_amount,
               points_discount, total, payment_method, voucher_code, notes, created_at
        FROM orders
        WHERE order_number LIKE 'POS-%'
        ORDER BY id DESC
        LIMIT 20
      `)
      .all() as any[];

    const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    const ordersWithItems = recentOrders.map((ord) => ({
      ...ord,
      items: itemsStmt.all(ord.id),
    }));

    const shiftSummary = {
      billCount: todayOrders.length,
      totalRevenueVnd: todayOrders.reduce((s, o) => s + Number(o.total || 0), 0),
      cashVnd: todayOrders.filter((o) => o.payment_method === 'cash').reduce((s, o) => s + Number(o.total || 0), 0),
      vietqrVnd: todayOrders.filter((o) => o.payment_method === 'vietqr').reduce((s, o) => s + Number(o.total || 0), 0),
      walletVnd: todayOrders.filter((o) => o.payment_method === 'wallet').reduce((s, o) => s + Number(o.total || 0), 0),
      pointsDiscountVnd: todayOrders.reduce((s, o) => s + Number(o.points_discount || 0), 0),
    };

    res.json({ ok: true, shiftSummary, recentOrders: ordersWithItems });
  });

  // 6. Smart Reorder Forecasting (7-day sales velocity, Days of Supply & Active Subscriptions Queue)
  app.get('/api/admin/ops/smart-reorder', deps.requirePermission('overview'), (_req, res) => {
    const soldRows = db
      .prepare(`
        SELECT oi.sku, oi.product_id, SUM(oi.quantity) AS sold_7d
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.created_at >= datetime('now', '-7 days')
          AND LOWER(COALESCE(o.order_status, '')) NOT IN ('cancelled', 'canceled', 'returned', 'refunded')
        GROUP BY oi.sku, oi.product_id
      `)
      .all() as Array<{ sku: string; product_id: number; sold_7d: number }>;

    const soldBySku = new Map<string, number>();
    const soldByProd = new Map<number, number>();
    for (const r of soldRows) {
      if (r.sku) soldBySku.set(String(r.sku).toUpperCase(), Number(r.sold_7d || 0));
      soldByProd.set(Number(r.product_id), (soldByProd.get(Number(r.product_id)) || 0) + Number(r.sold_7d || 0));
    }

    const products = db
      .prepare("SELECT id, sku, slug, name_vi, name_en, category, price_vnd, inventory, low_stock_threshold, variants_json FROM products WHERE status != 'draft' ORDER BY id ASC")
      .all() as any[];

    const forecasts: Array<{
      productId: number;
      sku: string;
      nameVi: string;
      nameEn: string;
      variantLabel: string;
      category: string;
      currentStock: number;
      threshold: number;
      sold7d: number;
      dailyVelocity: number;
      daysOfSupply: number;
      suggestedReorderQty: number;
      unitPriceVnd: number;
      estCostVnd: number;
      urgency: 'critical' | 'warning' | 'watch' | 'healthy';
    }> = [];

    for (const p of products) {
      const baseThreshold = Math.max(5, Number(p.low_stock_threshold ?? 10));
      let pushedVariants = false;
      try {
        const variants = JSON.parse(p.variants_json || '[]');
        if (Array.isArray(variants) && variants.length > 0 && variants.some((v: any) => typeof v?.stock === 'number')) {
          for (const v of variants) {
            const vSku = String(v?.sku || p.sku || '').toUpperCase();
            const vStock = Math.max(0, Number(v?.stock ?? 0));
            const vThreshold = Math.max(4, Number(v?.lowStockThreshold ?? baseThreshold));
            const vPrice = Number(v?.priceVnd || p.price_vnd || 0);
            const sold7d = soldBySku.get(vSku) || 0;
            const dailyVelocity = Number((sold7d / 7).toFixed(2));
            const daysOfSupply = dailyVelocity > 0 ? Math.round(vStock / dailyVelocity) : 999;
            const targetStock = Math.max(vThreshold * 3, Math.ceil(dailyVelocity * 21));
            const suggestedReorderQty = Math.max(0, targetStock - vStock);
            const urgency: 'critical' | 'warning' | 'watch' | 'healthy' =
              vStock === 0 || daysOfSupply <= 3
                ? 'critical'
                : vStock <= vThreshold || daysOfSupply <= 7
                  ? 'warning'
                  : vStock <= Math.round(vThreshold * 1.6) || daysOfSupply <= 14
                    ? 'watch'
                    : 'healthy';

            forecasts.push({
              productId: p.id,
              sku: vSku,
              nameVi: p.name_vi,
              nameEn: p.name_en,
              variantLabel: String(v?.label || 'Tiêu chuẩn'),
              category: p.category,
              currentStock: vStock,
              threshold: vThreshold,
              sold7d,
              dailyVelocity,
              daysOfSupply,
              suggestedReorderQty: urgency === 'healthy' ? 0 : Math.max(10, suggestedReorderQty),
              unitPriceVnd: vPrice,
              estCostVnd: Math.round(vPrice * 0.55),
              urgency,
            });
          }
          pushedVariants = true;
        }
      } catch {
        // fallback to product level
      }

      if (!pushedVariants) {
        const stock = Math.max(0, Number(p.inventory ?? 0));
        const sold7d = soldByProd.get(Number(p.id)) || 0;
        const dailyVelocity = Number((sold7d / 7).toFixed(2));
        const daysOfSupply = dailyVelocity > 0 ? Math.round(stock / dailyVelocity) : 999;
        const targetStock = Math.max(baseThreshold * 3, Math.ceil(dailyVelocity * 21));
        const suggestedReorderQty = Math.max(0, targetStock - stock);
        const unitPriceVnd = Number(p.price_vnd || 0);
        const urgency: 'critical' | 'warning' | 'watch' | 'healthy' =
          stock === 0 || daysOfSupply <= 3
            ? 'critical'
            : stock <= baseThreshold || daysOfSupply <= 7
              ? 'warning'
              : stock <= Math.round(baseThreshold * 1.6) || daysOfSupply <= 14
                ? 'watch'
                : 'healthy';

        forecasts.push({
          productId: p.id,
          sku: String(p.sku || ''),
          nameVi: p.name_vi,
          nameEn: p.name_en,
          variantLabel: 'Tiêu chuẩn',
          category: p.category,
          currentStock: stock,
          threshold: baseThreshold,
          sold7d,
          dailyVelocity,
          daysOfSupply,
          suggestedReorderQty: urgency === 'healthy' ? 0 : Math.max(10, suggestedReorderQty),
          unitPriceVnd,
          estCostVnd: Math.round(unitPriceVnd * 0.55),
          urgency,
        });
      }
    }

    const urgencyRank = { critical: 0, warning: 1, watch: 2, healthy: 3 };
    forecasts.sort((a, b) => {
      if (urgencyRank[a.urgency] !== urgencyRank[b.urgency]) return urgencyRank[a.urgency] - urgencyRank[b.urgency];
      if (a.daysOfSupply !== b.daysOfSupply) return a.daysOfSupply - b.daysOfSupply;
      return a.currentStock - b.currentStock;
    });

    const urgentItems = forecasts.filter((f) => f.urgency !== 'healthy');
    const dueSubscriptions = db
      .prepare(`
        SELECT s.id, s.product_name_vi, s.product_name_en, s.variant_label, s.grind_type,
               s.quantity, s.frequency_days, s.next_delivery_date, s.shipping_address, s.notes,
               u.full_name, u.phone, u.email
        FROM coffee_subscriptions s
        LEFT JOIN users u ON u.id = s.user_id
        WHERE s.status = 'active' AND s.next_delivery_date <= date('now', '+14 days')
        ORDER BY s.next_delivery_date ASC
        LIMIT 30
      `)
      .all();

    res.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      summary: {
        criticalCount: forecasts.filter((f) => f.urgency === 'critical').length,
        warningCount: forecasts.filter((f) => f.urgency === 'warning').length,
        watchCount: forecasts.filter((f) => f.urgency === 'watch').length,
        totalSuggestedUnits: urgentItems.reduce((s, f) => s + f.suggestedReorderQty, 0),
        totalEstPoCostVnd: urgentItems.reduce((s, f) => s + f.suggestedReorderQty * f.estCostVnd, 0),
        upcomingSubscriptionsCount: dueSubscriptions.length,
      },
      items: urgentItems.slice(0, 60),
      dueSubscriptions,
    });
  });
}
