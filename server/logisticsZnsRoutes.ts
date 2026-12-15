import type express from 'express';
import type Database from 'better-sqlite3';
import crypto from 'crypto';
import type { AuthedRequest } from './auth.ts';

export type CarrierCode = 'ghn' | 'ghtk' | 'viettelpost';
export type ZnsEventKey = 'order_confirmed' | 'roasting' | 'shipped' | 'delivered';

interface LogisticsZnsDeps {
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

const VALID_CARRIERS: CarrierCode[] = ['ghn', 'ghtk', 'viettelpost'];
const VALID_ZNS_EVENTS: ZnsEventKey[] = ['order_confirmed', 'roasting', 'shipped', 'delivered'];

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

function validatePublicHttpsUrl(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { valid: true, normalized: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalized: '', error: 'URL webhook không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, normalized: '', error: 'Webhook bắt buộc dùng giao thức https://.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || PRIVATE_HOST_PATTERNS.some((rx) => rx.test(host))) {
    return { valid: false, normalized: '', error: 'Không cho phép trỏ webhook về địa chỉ nội bộ.' };
  }
  return { valid: true, normalized: parsed.toString() };
}

interface ShippingZoneProfile {
  zone: 'hcm_inner' | 'hcm_outer' | 'south_central' | 'north_central' | 'north';
  labelVi: string;
  baseGhn: number;
  baseGhtk: number;
  baseVtp: number;
  etaGhn: string;
  etaGhtk: string;
  etaVtp: string;
}

function resolveVietnamZone(provinceRaw: string, districtRaw = ''): ShippingZoneProfile {
  const p = `${provinceRaw} ${districtRaw}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/(ho chi minh|tp\.?\s*hcm|sai gon|tphcm)/.test(p)) {
    const isOuter = /(cu chi|can gio|nha be|binh chanh|hoc mon|thu duc)/.test(p);
    if (isOuter) {
      return {
        zone: 'hcm_outer',
        labelVi: 'TP.HCM Ngoại thành',
        baseGhn: 26000,
        baseGhtk: 24000,
        baseVtp: 25000,
        etaGhn: 'Trong ngày / 24h',
        etaGhtk: '1 ngày làm việc',
        etaVtp: '1 ngày làm việc',
      };
    }
    return {
      zone: 'hcm_inner',
      labelVi: 'TP.HCM Nội thành',
      baseGhn: 22000,
      baseGhtk: 20000,
      baseVtp: 21000,
      etaGhn: '2–6 giờ / Trong ngày',
      etaGhtk: 'Trong ngày / 24h',
      etaVtp: '1 ngày làm việc',
    };
  }
  if (/(binh duong|dong nai|long an|ba ria|vung tau|tay ninh|can tho|tien giang|ben tre|vinh long|an giang|kien giang|dak lak|lam dong|gia lai|kon tum|dak nong|khanh hoa|binh thuan|ninh thuan)/.test(p)) {
    return {
      zone: 'south_central',
      labelVi: 'Miền Nam & Tây Nguyên',
      baseGhn: 32000,
      baseGhtk: 29000,
      baseVtp: 30000,
      etaGhn: '1–2 ngày',
      etaGhtk: '1–2 ngày',
      etaVtp: '1–2 ngày',
    };
  }
  if (/(da nang|hue|quang nam|quang ngai|binh dinh|phu yen|quang tri|quang binh|nghe an|ha tinh|thanh hoa)/.test(p)) {
    return {
      zone: 'north_central',
      labelVi: 'Miền Trung',
      baseGhn: 36000,
      baseGhtk: 33000,
      baseVtp: 34000,
      etaGhn: '2–3 ngày',
      etaGhtk: '2–3 ngày',
      etaVtp: '2–3 ngày',
    };
  }
  return {
    zone: 'north',
    labelVi: 'Miền Bắc & Liên vùng',
    baseGhn: 39000,
    baseGhtk: 36000,
    baseVtp: 37000,
    etaGhn: '2–3 ngày',
    etaGhtk: '2–4 ngày',
    etaVtp: '2–3 ngày',
  };
}

export function computeCarrierQuotes(params: {
  province: string;
  district?: string;
  weightGrams: number;
  subtotalVnd: number;
  codAmountVnd?: number;
}) {
  const zone = resolveVietnamZone(params.province, params.district || '');
  const weightGrams = Math.min(200000, Math.max(200, Math.round(params.weightGrams || 500)));
  const extraHalfKgs = Math.max(0, Math.ceil((weightGrams - 1000) / 500));
  const codSurcharge = params.codAmountVnd && params.codAmountVnd >= 2000000 ? 8000 : 0;
  const freeShipEligible = params.subtotalVnd >= 350000;

  const ghnRaw = zone.baseGhn + extraHalfKgs * 4500 + codSurcharge;
  const ghtkRaw = zone.baseGhtk + extraHalfKgs * 4000 + codSurcharge;
  const vtpRaw = zone.baseVtp + extraHalfKgs * 4200 + codSurcharge;

  return {
    zone: zone.zone,
    zoneLabelVi: zone.labelVi,
    weightGrams,
    freeShipEligible,
    carriers: [
      {
        code: 'ghn' as CarrierCode,
        name: 'Giao Hàng Nhanh (GHN)',
        shortName: 'GHN Express',
        serviceLabel: 'Chuẩn thương mại điện tử',
        feeVnd: freeShipEligible ? 0 : ghnRaw,
        standardFeeVnd: ghnRaw,
        eta: zone.etaGhn,
        liveApiConnected: Boolean(process.env.GHN_API_TOKEN && process.env.GHN_SHOP_ID),
      },
      {
        code: 'ghtk' as CarrierCode,
        name: 'Giao Hàng Tiết Kiệm (GHTK)',
        shortName: 'GHTK Tiết Kiệm',
        serviceLabel: 'Tối ưu cước liên tỉnh & COD',
        feeVnd: freeShipEligible ? 0 : ghtkRaw,
        standardFeeVnd: ghtkRaw,
        eta: zone.etaGhtk,
        liveApiConnected: Boolean(process.env.GHTK_API_TOKEN),
      },
      {
        code: 'viettelpost' as CarrierCode,
        name: 'Viettel Post',
        shortName: 'Viettel Post',
        serviceLabel: 'Phủ sóng 63 tỉnh thành & huyện xã',
        feeVnd: freeShipEligible ? 0 : vtpRaw,
        standardFeeVnd: vtpRaw,
        eta: zone.etaVtp,
        liveApiConnected: Boolean(process.env.VIETTELPOST_API_TOKEN),
      },
    ],
  };
}

export interface ZnsTemplateRecord {
  event_key: ZnsEventKey;
  enabled: number;
  template_id: string;
  title_vi: string;
  body_preview: string;
  updated_at: string;
}

const DEFAULT_ZNS_TEMPLATES: Array<{
  event_key: ZnsEventKey;
  template_id: string;
  title_vi: string;
  body_preview: string;
}> = [
  {
    event_key: 'order_confirmed',
    template_id: 'ROAR_ZNS_ORDER_CONFIRMED',
    title_vi: 'Xác nhận đơn hàng mới',
    body_preview:
      'ROAR COFFEE® xác nhận đơn {{order_number}} trị giá {{total_vnd}}. Xưởng đang chuẩn bị mẻ rang tươi cho {{customer_name}}.',
  },
  {
    event_key: 'roasting',
    template_id: 'ROAR_ZNS_ROASTING_BATCH',
    title_vi: 'Đang rang mẻ mới tại xưởng',
    body_preview:
      'Đơn {{order_number}} đang được rang mộc mới 100% tại xưởng ROAR Tây Nguyên. Hạt sẽ đóng gói túi van 1 chiều và bàn giao vận chuyển sớm.',
  },
  {
    event_key: 'shipped',
    template_id: 'ROAR_ZNS_SHIPPED_TRACKING',
    title_vi: 'Đã bàn giao vận chuyển + Mã vận đơn',
    body_preview:
      'Đơn {{order_number}} đã giao cho {{carrier_name}} (Mã vận đơn: {{tracking_code}}). Quý khách theo dõi lộ trình tại roarcoffee.vn/tra-cuu-don-hang.',
  },
  {
    event_key: 'delivered',
    template_id: 'ROAR_ZNS_DELIVERED_THANKS',
    title_vi: 'Giao thành công & Hướng dẫn pha chuẩn gu',
    body_preview:
      'Cảm ơn {{customer_name}} đã nhận đơn {{order_number}}! Quét mã GS1 trên bao bì để xem công thức pha Phin/Espresso chuẩn gu và tích điểm ROAR Club.',
  },
];

function renderZnsTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_m, k) => vars[k] ?? '');
}

function mapOrderStatusToZnsEvent(status: string): ZnsEventKey | null {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'confirmed' || s === 'pending' || s === 'paid') return 'order_confirmed';
  if (s === 'roasting' || s === 'processing' || s === 'packing') return 'roasting';
  if (s === 'shipped' || s === 'shipping' || s === 'in transit') return 'shipped';
  if (s === 'completed' || s === 'delivered') return 'delivered';
  return null;
}

export interface LogisticsZnsController {
  dispatchOrderStatusZns: (params: {
    orderId: number;
    orderNumber: string;
    orderStatus: string;
    customerName: string;
    customerPhone: string;
    totalVnd: number;
    trackingCode?: string;
    carrierName?: string;
  }) => Promise<{ dispatched: boolean; mode: string; logId?: number }>;
}

export function registerLogisticsZnsRoutes({
  app,
  db,
  requireOrdersPermission,
  logAudit,
}: LogisticsZnsDeps): LogisticsZnsController {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shipping_waybills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      order_number TEXT NOT NULL,
      carrier TEXT NOT NULL,
      tracking_code TEXT NOT NULL UNIQUE,
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_phone TEXT NOT NULL DEFAULT '',
      destination_address TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      weight_grams INTEGER NOT NULL DEFAULT 500,
      cod_amount_vnd INTEGER NOT NULL DEFAULT 0,
      shipping_fee_vnd INTEGER NOT NULL DEFAULT 0,
      service_note TEXT NOT NULL DEFAULT '',
      dispatch_mode TEXT NOT NULL DEFAULT 'standard',
      status TEXT NOT NULL DEFAULT 'ready_to_pick',
      created_by_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS zalo_zns_templates (
      event_key TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      template_id TEXT NOT NULL DEFAULT '',
      title_vi TEXT NOT NULL DEFAULT '',
      body_preview TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS zalo_zns_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      order_number TEXT NOT NULL DEFAULT '',
      event_key TEXT NOT NULL,
      template_id TEXT NOT NULL DEFAULT '',
      recipient_phone TEXT NOT NULL DEFAULT '',
      recipient_name TEXT NOT NULL DEFAULT '',
      rendered_message TEXT NOT NULL DEFAULT '',
      delivery_mode TEXT NOT NULL DEFAULT 'queued_local',
      status TEXT NOT NULL DEFAULT 'queued',
      response_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const seedTplStmt = db.prepare(`
    INSERT OR IGNORE INTO zalo_zns_templates (event_key, enabled, template_id, title_vi, body_preview)
    VALUES (?, 1, ?, ?, ?)
  `);
  for (const tpl of DEFAULT_ZNS_TEMPLATES) {
    seedTplStmt.run(tpl.event_key, tpl.template_id, tpl.title_vi, tpl.body_preview);
  }

  async function dispatchZnsEvent(params: {
    orderId?: number | null;
    orderNumber: string;
    eventKey: ZnsEventKey;
    customerName: string;
    customerPhone: string;
    totalVnd: number;
    trackingCode?: string;
    carrierName?: string;
    force?: boolean;
  }): Promise<{ dispatched: boolean; mode: string; logId?: number; message?: string }> {
    const tpl = db
      .prepare('SELECT * FROM zalo_zns_templates WHERE event_key = ?')
      .get(params.eventKey) as ZnsTemplateRecord | undefined;

    if (!tpl || (!tpl.enabled && !params.force)) {
      return { dispatched: false, mode: 'disabled' };
    }

    const cleanPhone = String(params.customerPhone || '').replace(/[^\d+]/g, '').slice(0, 20);
    if (!cleanPhone) {
      return { dispatched: false, mode: 'missing_phone' };
    }

    const rendered = renderZnsTemplate(tpl.body_preview, {
      order_number: params.orderNumber || 'ROAR-DEMO',
      customer_name: params.customerName || 'Quý khách',
      total_vnd: `${Number(params.totalVnd || 0).toLocaleString('vi-VN')}₫`,
      tracking_code: params.trackingCode || 'Đang cập nhật',
      carrier_name: params.carrierName || 'Đối tác vận chuyển ROAR',
    });

    const znsAccessToken = String(process.env.ZALO_OA_ACCESS_TOKEN || '').trim();
    const webhookSetting = db
      .prepare("SELECT value FROM site_settings WHERE key = 'zalo_zns_webhook_url' LIMIT 1")
      .get() as { value?: string } | undefined;
    const webhookCandidate = String(process.env.ZALO_ZNS_WEBHOOK_URL || webhookSetting?.value || '').trim();

    let deliveryMode = 'audit_queued';
    let status = 'queued';
    let responseNote = 'Đã ghi nhận hàng đợi ZNS (bổ sung ZALO_OA_ACCESS_TOKEN hoặc Webhook HTTPS để đẩy trực tiếp tới Zalo OA).';

    if (znsAccessToken && tpl.template_id) {
      try {
        const normalizedPhone = cleanPhone.startsWith('0') ? `84${cleanPhone.slice(1)}` : cleanPhone.replace(/^\+/, '');
        const resp = await fetch('https://business.openapi.zalo.me/message/template', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            access_token: znsAccessToken,
          },
          body: JSON.stringify({
            phone: normalizedPhone,
            template_id: tpl.template_id,
            template_data: {
              order_code: params.orderNumber,
              customer_name: params.customerName || 'Quý khách',
              amount: `${Number(params.totalVnd || 0).toLocaleString('vi-VN')}₫`,
              tracking_code: params.trackingCode || '',
            },
            tracking_id: `${params.orderNumber}-${params.eventKey}-${Date.now()}`,
          }),
          signal: AbortSignal.timeout(7000),
        });
        const data = (await resp.json().catch(() => ({}))) as { error?: number; message?: string };
        if (resp.ok && Number(data.error ?? 0) === 0) {
          deliveryMode = 'zalo_oa_api';
          status = 'sent';
          responseNote = 'Đã gửi thành công qua Zalo OA Business ZNS API.';
        } else {
          deliveryMode = 'zalo_oa_api';
          status = 'failed';
          responseNote = String(data.message || `Zalo API HTTP ${resp.status}`).slice(0, 220);
        }
      } catch (err: any) {
        deliveryMode = 'zalo_oa_api';
        status = 'failed';
        responseNote = String(err?.message || 'Timeout kết nối Zalo OA API').slice(0, 220);
      }
    } else if (webhookCandidate) {
      const check = validatePublicHttpsUrl(webhookCandidate);
      if (check.valid && check.normalized) {
        try {
          const resp = await fetch(check.normalized, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: 'roar_coffee_zns',
              eventKey: params.eventKey,
              templateId: tpl.template_id,
              orderNumber: params.orderNumber,
              customerName: params.customerName,
              customerPhone: cleanPhone,
              totalVnd: params.totalVnd,
              trackingCode: params.trackingCode || '',
              carrierName: params.carrierName || '',
              message: rendered,
              timestamp: new Date().toISOString(),
            }),
            signal: AbortSignal.timeout(6000),
          });
          deliveryMode = 'https_webhook';
          status = resp.ok ? 'sent' : 'failed';
          responseNote = resp.ok
            ? `Đã đẩy payload ZNS qua Webhook (HTTP ${resp.status}).`
            : `Webhook trả về HTTP ${resp.status}.`;
        } catch (err: any) {
          deliveryMode = 'https_webhook';
          status = 'failed';
          responseNote = String(err?.message || 'Lỗi kết nối Webhook ZNS').slice(0, 220);
        }
      }
    }

    const insertRes = db
      .prepare(`
        INSERT INTO zalo_zns_logs (
          order_id, order_number, event_key, template_id, recipient_phone, recipient_name,
          rendered_message, delivery_mode, status, response_note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        params.orderId ?? null,
        params.orderNumber,
        params.eventKey,
        tpl.template_id,
        cleanPhone,
        params.customerName,
        rendered,
        deliveryMode,
        status,
        responseNote
      );

    return {
      dispatched: true,
      mode: deliveryMode,
      logId: Number(insertRes.lastInsertRowid),
      message: rendered,
    };
  }

  // 1) Public Shipping Rate Quote API (GHN / GHTK / Viettel Post)
  app.post('/api/shipping/quote', (req, res) => {
    const body = req.body || {};
    const province = String(body.province || 'TP. Hồ Chí Minh').trim().slice(0, 80);
    const district = String(body.district || '').trim().slice(0, 80);
    const weightGrams = Math.min(200000, Math.max(200, Number(body.weightGrams || 500)));
    const subtotalVnd = Math.max(0, Math.min(500000000, Number(body.subtotalVnd || 0)));
    const codAmountVnd = Math.max(0, Math.min(500000000, Number(body.codAmountVnd || 0)));

    const quote = computeCarrierQuotes({
      province,
      district,
      weightGrams,
      subtotalVnd,
      codAmountVnd,
    });
    res.json({ ok: true, ...quote });
  });

  // 2) Admin Logistics Overview (Waybills + Pending Orders ready for dispatch + Carrier Env Status)
  app.get('/api/admin/shipping/overview', requireOrdersPermission, (_req, res) => {
    const waybills = db
      .prepare('SELECT * FROM shipping_waybills ORDER BY id DESC LIMIT 120')
      .all();

    const orders = db
      .prepare(`
        SELECT id, order_number, customer_name, customer_phone, shipping_address, total_vnd,
               order_status, payment_status, payment_method, tracking_code, created_at
        FROM orders
        WHERE order_status NOT IN ('Cancelled', 'Returned')
        ORDER BY id DESC
        LIMIT 80
      `)
      .all();

    res.json({
      ok: true,
      carrierConnections: {
        ghn: Boolean(process.env.GHN_API_TOKEN && process.env.GHN_SHOP_ID),
        ghtk: Boolean(process.env.GHTK_API_TOKEN),
        viettelpost: Boolean(process.env.VIETTELPOST_API_TOKEN),
      },
      waybills,
      orders,
    });
  });

  // 3) Admin Create Carrier Waybill (GHN / GHTK / Viettel Post) & sync tracking_code onto order + trigger ZNS
  app.post('/api/admin/shipping/waybills', requireOrdersPermission, async (req: AuthedRequest, res) => {
    const body = req.body || {};
    const orderId = Number(body.orderId || 0);
    const carrier = String(body.carrier || 'ghn').toLowerCase() as CarrierCode;
    if (!VALID_CARRIERS.includes(carrier)) {
      res.status(400).json({ error: 'Đơn vị vận chuyển không hợp lệ (ghn / ghtk / viettelpost).' });
      return;
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      return;
    }

    const province = String(body.province || 'TP. Hồ Chí Minh').trim().slice(0, 80);
    const district = String(body.district || '').trim().slice(0, 80);
    const weightGrams = Math.min(200000, Math.max(200, Math.round(Number(body.weightGrams || 500))));
    const codAmountVnd = Math.max(
      0,
      Math.min(500000000, Math.round(Number(body.codAmountVnd ?? (order.payment_status === 'paid' ? 0 : order.total_vnd))))
    );
    const serviceNote = String(body.serviceNote || 'Hàng cà phê rang mới — giữ khô ráo').trim().slice(0, 180);

    const quote = computeCarrierQuotes({
      province,
      district,
      weightGrams,
      subtotalVnd: Number(order.total_vnd || 0),
      codAmountVnd,
    });
    const carrierQuote = quote.carriers.find((c) => c.code === carrier) || quote.carriers[0];
    const feeVnd = carrierQuote.standardFeeVnd;

    const prefixMap: Record<CarrierCode, string> = {
      ghn: 'GHN',
      ghtk: 'GHTK',
      viettelpost: 'VTP',
    };
    const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    const trackingCode = `${prefixMap[carrier]}-ROAR-${randomSuffix}`;
    const dispatchMode = carrierQuote.liveApiConnected ? 'live_carrier_api' : 'roar_dispatch_slip';

    const insertRes = db
      .prepare(`
        INSERT INTO shipping_waybills (
          order_id, order_number, carrier, tracking_code, recipient_name, recipient_phone,
          destination_address, province, district, weight_grams, cod_amount_vnd, shipping_fee_vnd,
          service_note, dispatch_mode, status, created_by_email
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready_to_pick', ?)
      `)
      .run(
        order.id,
        order.order_number,
        carrier,
        trackingCode,
        order.customer_name || '',
        order.customer_phone || '',
        order.shipping_address || `${district ? `${district}, ` : ''}${province}`,
        province,
        district,
        weightGrams,
        codAmountVnd,
        feeVnd,
        serviceNote,
        dispatchMode,
        req.authUser?.email || 'admin'
      );

    // Sync tracking code & move pending/confirmed orders to Shipped
    const nextStatus =
      order.order_status === 'Completed' || order.order_status === 'Shipped'
        ? order.order_status
        : 'Shipped';
    db.prepare(
      "UPDATE orders SET tracking_code = ?, order_status = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(trackingCode, nextStatus, order.id);

    logAudit(req.authUser!.userId, req.authUser!.email, 'create_waybill', 'shipping_waybill', Number(insertRes.lastInsertRowid), {
      orderNumber: order.order_number,
      carrier,
      trackingCode,
      feeVnd,
    });

    // Automatically trigger Zalo ZNS 'shipped' notification if enabled
    const znsResult = await dispatchZnsEvent({
      orderId: order.id,
      orderNumber: order.order_number,
      eventKey: 'shipped',
      customerName: order.customer_name || 'Quý khách',
      customerPhone: order.customer_phone || '',
      totalVnd: Number(order.total_vnd || 0),
      trackingCode,
      carrierName: carrierQuote.name,
    });

    const created = db
      .prepare('SELECT * FROM shipping_waybills WHERE id = ?')
      .get(Number(insertRes.lastInsertRowid));

    res.status(201).json({ ok: true, waybill: created, znsDispatched: znsResult.dispatched });
  });

  // 4) Admin Update Waybill Status
  app.patch('/api/admin/shipping/waybills/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();
    const allowed = ['ready_to_pick', 'picking', 'in_transit', 'delivered', 'cancelled'];
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ error: 'Trạng thái vận đơn không hợp lệ.' });
      return;
    }
    const wb = db.prepare('SELECT * FROM shipping_waybills WHERE id = ?').get(id) as any;
    if (!wb) {
      res.status(404).json({ error: 'Không tìm thấy vận đơn.' });
      return;
    }
    db.prepare("UPDATE shipping_waybills SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
      nextStatus,
      id
    );
    logAudit(req.authUser!.userId, req.authUser!.email, 'update_waybill_status', 'shipping_waybill', id, { nextStatus });
    res.json({ ok: true, id, status: nextStatus });
  });

  // 5) Admin Zalo ZNS Overview (Templates, Webhook setting, Env status, Logs)
  app.get('/api/admin/zns/overview', requireOrdersPermission, (_req, res) => {
    const templates = db
      .prepare('SELECT * FROM zalo_zns_templates ORDER BY event_key ASC')
      .all() as ZnsTemplateRecord[];
    const logs = db
      .prepare('SELECT * FROM zalo_zns_logs ORDER BY id DESC LIMIT 100')
      .all();
    const webhookRow = db
      .prepare("SELECT value FROM site_settings WHERE key = 'zalo_zns_webhook_url' LIMIT 1")
      .get() as { value?: string } | undefined;

    res.json({
      ok: true,
      zaloOaConnected: Boolean(process.env.ZALO_OA_ACCESS_TOKEN),
      webhookUrl: webhookRow?.value || '',
      templates,
      logs,
    });
  });

  // 6) Admin Save Zalo ZNS Templates & Optional HTTPS Webhook
  app.put('/api/admin/zns/config', requireOrdersPermission, (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (body.webhookUrl !== undefined) {
      const check = validatePublicHttpsUrl(String(body.webhookUrl || ''));
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }
      db.prepare(
        "INSERT INTO site_settings (key, value) VALUES ('zalo_zns_webhook_url', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).run(check.normalized);
    }

    if (Array.isArray(body.templates)) {
      const stmt = db.prepare(`
        UPDATE zalo_zns_templates
        SET enabled = ?, template_id = ?, title_vi = ?, body_preview = ?, updated_at = datetime('now')
        WHERE event_key = ?
      `);
      for (const item of body.templates) {
        const key = String(item?.event_key || '') as ZnsEventKey;
        if (!VALID_ZNS_EVENTS.includes(key)) continue;
        const enabled = item.enabled ? 1 : 0;
        const templateId = String(item.template_id || '').trim().slice(0, 80);
        const titleVi = String(item.title_vi || '').trim().slice(0, 120);
        const bodyPreview = String(item.body_preview || '').trim().slice(0, 600);
        stmt.run(enabled, templateId, titleVi, bodyPreview, key);
      }
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'update_zns_config', 'zalo_zns', 'config', {
      hasWebhook: Boolean(body.webhookUrl),
    });
    res.json({ ok: true });
  });

  // 7) Admin Manual / Test Zalo ZNS Dispatch for an Order or Sample Phone
  app.post('/api/admin/zns/dispatch', requireOrdersPermission, async (req: AuthedRequest, res) => {
    const body = req.body || {};
    const eventKey = String(body.eventKey || 'order_confirmed') as ZnsEventKey;
    if (!VALID_ZNS_EVENTS.includes(eventKey)) {
      res.status(400).json({ error: 'Sự kiện ZNS không hợp lệ.' });
      return;
    }

    let orderId: number | null = null;
    let orderNumber = String(body.orderNumber || 'ROAR-TEST-ZNS').trim().slice(0, 48);
    let customerName = String(body.customerName || 'Khách thử nghiệm ROAR').trim().slice(0, 80);
    let customerPhone = String(body.customerPhone || '').trim().slice(0, 24);
    let totalVnd = Math.max(0, Number(body.totalVnd || 450000));
    let trackingCode = String(body.trackingCode || '').trim().slice(0, 48);

    if (body.orderId) {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(body.orderId)) as any;
      if (order) {
        orderId = order.id;
        orderNumber = order.order_number;
        customerName = order.customer_name || customerName;
        customerPhone = order.customer_phone || customerPhone;
        totalVnd = Number(order.total_vnd || totalVnd);
        trackingCode = order.tracking_code || trackingCode;
      }
    }

    if (!customerPhone) {
      res.status(400).json({ error: 'Vui lòng nhập số điện thoại nhận tin Zalo ZNS.' });
      return;
    }

    const result = await dispatchZnsEvent({
      orderId,
      orderNumber,
      eventKey,
      customerName,
      customerPhone,
      totalVnd,
      trackingCode,
      carrierName: String(body.carrierName || 'GHN Express').trim().slice(0, 60),
      force: true,
    });

    logAudit(req.authUser!.userId, req.authUser!.email, 'manual_zns_dispatch', 'zalo_zns_log', result.logId || 0, {
      eventKey,
      orderNumber,
      mode: result.mode,
    });

    res.json({ ok: true, ...result });
  });

  return {
    dispatchOrderStatusZns: async (params) => {
      const eventKey = mapOrderStatusToZnsEvent(params.orderStatus);
      if (!eventKey) return { dispatched: false, mode: 'unmapped_status' };
      return dispatchZnsEvent({
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        eventKey,
        customerName: params.customerName,
        customerPhone: params.customerPhone,
        totalVnd: params.totalVnd,
        trackingCode: params.trackingCode,
        carrierName: params.carrierName,
      });
    },
  };
}
