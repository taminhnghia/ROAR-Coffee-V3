import crypto from 'crypto';
import path from 'path';
import type express from 'express';
import type { Request, Response } from 'express';
import type Database from 'better-sqlite3';
import type {
  ErpSalesOrder,
  ErpScheduledActivity,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes';
import { broadcastErpRealtimeEvent } from './erpRealtimeHub.ts';

export interface CustomerNotificationRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhoneMasked: string;
  customerEmail?: string;
  channel: 'zalo' | 'email' | 'both';
  eventLabel: string;
  messageText: string;
  trackingUrl: string;
  status: 'sent' | 'queued_manual' | 'failed';
  providerNote: string;
  actorName: string;
  createdAt: string;
}

export interface VietQrReconcileRecord {
  id: string;
  referenceCode: string;
  orderCode: string;
  orderSource: 'erp' | 'web' | 'both' | 'unmatched';
  amountVnd: number;
  gateway: string;
  transferContent: string;
  matchedCustomerName?: string;
  status: 'reconciled' | 'already_paid' | 'amount_insufficient' | 'unmatched';
  mode: 'webhook' | 'manual';
  actorName: string;
  createdAt: string;
}

export interface WebLeadCaptureRecord {
  id: string;
  source: 'abandoned_cart' | 'b2b_quote' | 'website_callback';
  customerName: string;
  phone: string;
  email?: string;
  companyName?: string;
  itemsSummary: string;
  estimatedTotalVnd: number;
  note?: string;
  erpActivityId?: string;
  erpLeadCode?: string;
  createdAt: string;
}

interface CustomerFlowState {
  notifications: CustomerNotificationRecord[];
  reconciledPayments: VietQrReconcileRecord[];
  webLeads: WebLeadCaptureRecord[];
  updatedAt: string;
}

export interface CustomerFlowRouteDeps {
  dataDir: string;
  erpSuiteStateFile: string;
  roarDb: Database.Database;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  loadHydratedErpState: () => ErpSuiteState;
  requireMemberSession: (
    req: Request,
    res: Response
  ) => { sub: string; role: string; fullName?: string; email?: string } | null;
  requireManagerSession: (
    req: Request,
    res: Response
  ) => { sub: string; role: string; fullName?: string; email?: string } | null;
}

const DEFAULT_FLOW_STATE: CustomerFlowState = {
  notifications: [],
  reconciledPayments: [],
  webLeads: [],
  updatedAt: new Date(0).toISOString(),
};

const ipHitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request, bucket: string, maxHits = 25, windowMs = 60_000): boolean {
  const ip =
    (String(req.headers['x-forwarded-for'] || '').split(',')[0] || '').trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const prev = ipHitMap.get(key);
  if (!prev || prev.resetAt <= now) {
    ipHitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (prev.count >= maxHits) return false;
  prev.count += 1;
  return true;
}

function cleanStr(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('84') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function phoneMatches(stored: string, provided: string): boolean {
  const a = normalizePhone(stored);
  const b = normalizePhone(provided);
  if (!a || !b || b.length < 4) return false;
  if (a === b) return true;
  return b.length >= 4 && a.endsWith(b);
}

function maskPhone(raw: string): string {
  const d = normalizePhone(raw);
  if (d.length <= 5) return d ? '***' : '';
  return `${d.slice(0, 3)}****${d.slice(-3)}`;
}

function maskAddress(raw: string): string {
  const s = cleanStr(raw, 200);
  if (!s) return '';
  const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return `***, ${parts.slice(-2).join(', ')}`;
  }
  return s.length > 10 ? `***${s.slice(-8)}` : '***';
}

function safeTimingEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function extractOrderCodeFromText(text: string): string | null {
  const match = String(text || '').toUpperCase().match(/\b((?:SO|ROAR|DH|ORD)[-_A-Z0-9]{3,28})\b/);
  return match ? match[1] : null;
}

function buildPublicOrigin(req: Request): string {
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) return appUrl;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'roarcoffee.vn').split(',')[0].trim();
  return `${proto}://${host}`;
}

function buildErpOrderTimeline(order: ErpSalesOrder) {
  const isCancelled = order.status === 'cancelled';
  const confirmed = !isCancelled && order.status !== 'draft';
  const dispatched =
    !isCancelled &&
    (order.deliveryStatus === 'dispatched' ||
      order.deliveryStatus === 'partial' ||
      order.deliveryStatus === 'delivered' ||
      order.status === 'delivered' ||
      order.status === 'paid');
  const completed =
    !isCancelled && (order.deliveryStatus === 'delivered' || order.status === 'delivered' || order.status === 'paid');
  return [
    { key: 'received', label: 'Đã nhận đơn', done: true, detail: `Mã ${order.code}` },
    {
      key: 'roasting',
      label: 'Đang rang & đóng gói',
      done: confirmed,
      detail: confirmed ? `Kho xuất: ${order.warehouseName}` : 'Chờ xác nhận từ bộ phận kinh doanh',
    },
    {
      key: 'shipping',
      label: 'Đang giao hàng',
      done: dispatched,
      detail: dispatched ? `Phương thức: ${order.shippingMethod || 'Giao nhanh tiêu chuẩn'}` : 'Đang chờ điều phối vận chuyển',
    },
    {
      key: 'completed',
      label: isCancelled ? 'Đã hủy' : 'Hoàn thành',
      done: completed,
      detail: isCancelled
        ? 'Đơn hàng đã hủy'
        : completed
          ? 'Đã giao thành công'
          : order.expectedDeliveryDate
            ? `Dự kiến giao: ${order.expectedDeliveryDate}`
            : 'Chờ xác nhận hoàn tất',
    },
  ];
}

function buildWebOrderTimeline(row: Record<string, unknown>) {
  const status = String(row.order_status || 'Pending').toLowerCase();
  const cancelled = status.includes('cancel');
  const processing = !cancelled && (status.includes('process') || status.includes('roast') || status.includes('pack') || status.includes('confirm') || status.includes('ship') || status.includes('deliver') || status.includes('complet'));
  const shipping = !cancelled && (status.includes('ship') || status.includes('deliver') || status.includes('complet'));
  const done = !cancelled && (status.includes('deliver') || status.includes('complet'));
  return [
    { key: 'received', label: 'Đã nhận đơn', done: true, detail: `Mã ${String(row.order_number || '')}` },
    { key: 'roasting', label: 'Đang rang & đóng gói', done: processing, detail: processing ? 'Đang chuẩn bị mẻ rang mới' : 'Chờ xác nhận đơn' },
    { key: 'shipping', label: 'Đang giao hàng', done: shipping, detail: shipping ? 'Đơn vị vận chuyển đang giao' : 'Chờ bàn giao vận chuyển' },
    { key: 'completed', label: cancelled ? 'Đã hủy' : 'Hoàn thành', done, detail: cancelled ? 'Đơn hàng đã hủy' : done ? 'Cảm ơn quý khách!' : 'Dự kiến 1–3 ngày làm việc' },
  ];
}

async function dispatchExternalNotification(opts: {
  channel: 'zalo' | 'email' | 'both';
  phone: string;
  email?: string;
  orderCode: string;
  customerName: string;
  eventLabel: string;
  messageText: string;
  trackingUrl: string;
}): Promise<{ status: 'sent' | 'queued_manual' | 'failed'; providerNote: string }> {
  const zaloUrl = (process.env.ZALO_ZNS_WEBHOOK_URL || '').trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const emailFrom = (process.env.EMAIL_FROM || 'ROAR COFFEE <orders@roarcoffee.vn>').trim();

  const notes: string[] = [];
  let sentCount = 0;
  let failedCount = 0;

  const tryZalo = opts.channel === 'zalo' || opts.channel === 'both';
  const tryEmail = opts.channel === 'email' || opts.channel === 'both';

  if (tryZalo) {
    if (zaloUrl && /^https:\/\//i.test(zaloUrl)) {
      try {
        const res = await fetch(zaloUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.ZALO_OA_ACCESS_TOKEN
              ? { Authorization: `Bearer ${process.env.ZALO_OA_ACCESS_TOKEN}` }
              : {}),
          },
          body: JSON.stringify({
            phone: normalizePhone(opts.phone),
            orderCode: opts.orderCode,
            customerName: opts.customerName,
            eventLabel: opts.eventLabel,
            message: opts.messageText,
            trackingUrl: opts.trackingUrl,
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) {
          sentCount += 1;
          notes.push('Zalo ZNS: Đã gửi');
        } else {
          failedCount += 1;
          notes.push(`Zalo ZNS lỗi HTTP ${res.status}`);
        }
      } catch {
        failedCount += 1;
        notes.push('Zalo ZNS: Không kết nối được webhook');
      }
    } else {
      notes.push('Zalo ZNS chưa cấu hình (sẵn sàng sao chép gửi thủ công)');
    }
  }

  if (tryEmail) {
    if (resendKey && opts.email) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: emailFrom,
            to: [opts.email],
            subject: `[ROAR COFFEE] Cập nhật đơn hàng ${opts.orderCode} — ${opts.eventLabel}`,
            text: opts.messageText,
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) {
          sentCount += 1;
          notes.push('Email Resend: Đã gửi');
        } else {
          failedCount += 1;
          notes.push(`Email lỗi HTTP ${res.status}`);
        }
      } catch {
        failedCount += 1;
        notes.push('Email: Không kết nối được Resend');
      }
    } else if (!opts.email) {
      notes.push('Email: Đơn chưa có địa chỉ email');
    } else {
      notes.push('Email chưa cấu hình RESEND_API_KEY (sẵn sàng sao chép gửi thủ công)');
    }
  }

  if (sentCount > 0) {
    return { status: 'sent', providerNote: notes.join(' · ') };
  }
  if (failedCount > 0 && !notes.some((n) => n.includes('chưa cấu hình'))) {
    return { status: 'failed', providerNote: notes.join(' · ') };
  }
  return { status: 'queued_manual', providerNote: notes.join(' · ') };
}

export function registerCustomerFlowRoutes(
  app: express.Express,
  deps: CustomerFlowRouteDeps
): void {
  const flowFile = path.join(deps.dataDir, 'customer-flows-state.json');

  const readFlowState = (): CustomerFlowState => {
    const raw = deps.readJsonFile<Partial<CustomerFlowState>>(flowFile, DEFAULT_FLOW_STATE);
    return {
      notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
      reconciledPayments: Array.isArray(raw.reconciledPayments) ? raw.reconciledPayments : [],
      webLeads: Array.isArray(raw.webLeads) ? raw.webLeads : [],
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    };
  };

  const writeFlowState = (next: CustomerFlowState) => {
    next.updatedAt = new Date().toISOString();
    next.notifications = next.notifications.slice(0, 300);
    next.reconciledPayments = next.reconciledPayments.slice(0, 400);
    next.webLeads = next.webLeads.slice(0, 300);
    deps.writeJsonFile(flowFile, next);
  };

  const composeStatusMessage = (opts: {
    customerName: string;
    orderCode: string;
    eventLabel: string;
    trackingUrl: string;
    extraNote?: string;
  }) => {
    const lines = [
      `Chào ${opts.customerName || 'Quý khách'},`,
      `Đơn hàng ${opts.orderCode} tại ROAR COFFEE đã cập nhật trạng thái: ${opts.eventLabel}.`,
    ];
    if (opts.extraNote) lines.push(opts.extraNote);
    lines.push(`Xem hành trình rang xay & giao hàng tại: ${opts.trackingUrl}`);
    lines.push('Cảm ơn Quý khách đã đồng hành cùng ROAR COFFEE®!');
    return lines.join('\n');
  };

  const queueNotification = async (opts: {
    orderCode: string;
    customerName: string;
    phone: string;
    email?: string;
    channel: 'zalo' | 'email' | 'both';
    eventLabel: string;
    trackingUrl: string;
    extraNote?: string;
    actorName: string;
  }): Promise<CustomerNotificationRecord> => {
    const messageText = composeStatusMessage(opts);
    const result = await dispatchExternalNotification({
      channel: opts.channel,
      phone: opts.phone,
      email: opts.email,
      orderCode: opts.orderCode,
      customerName: opts.customerName,
      eventLabel: opts.eventLabel,
      messageText,
      trackingUrl: opts.trackingUrl,
    });
    const record: CustomerNotificationRecord = {
      id: `ntf_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      orderCode: opts.orderCode,
      customerName: opts.customerName,
      customerPhoneMasked: maskPhone(opts.phone),
      customerEmail: opts.email || undefined,
      channel: opts.channel,
      eventLabel: opts.eventLabel,
      messageText,
      trackingUrl: opts.trackingUrl,
      status: result.status,
      providerNote: result.providerNote,
      actorName: opts.actorName,
      createdAt: new Date().toISOString(),
    };
    const fsState = readFlowState();
    fsState.notifications.unshift(record);
    writeFlowState(fsState);
    return record;
  };

  const processVietQrReconciliation = async (opts: {
    referenceCode: string;
    transferContent: string;
    amountVnd: number;
    gateway: string;
    mode: 'webhook' | 'manual';
    actorName: string;
    originUrl: string;
  }): Promise<{ duplicate: boolean; record: VietQrReconcileRecord }> => {
    const refCode = cleanStr(opts.referenceCode, 80);
    const content = cleanStr(opts.transferContent, 300);
    const amountVnd = Math.round(Number(opts.amountVnd || 0));
    const gateway = cleanStr(opts.gateway || 'VietQR', 40) || 'VietQR';

    const fsState = readFlowState();
    if (refCode && fsState.reconciledPayments.some((r) => r.referenceCode === refCode)) {
      const existing = fsState.reconciledPayments.find((r) => r.referenceCode === refCode)!;
      return { duplicate: true, record: existing };
    }

    const orderCode = extractOrderCodeFromText(content) || '';
    const nowIso = new Date().toISOString();
    let matchedErp = false;
    let matchedWeb = false;
    let alreadyPaid = false;
    let insufficient = false;
    let matchedCustomerName = '';
    let matchedPhone = '';
    let matchedEmail = '';

    if (orderCode) {
      // 1) Try ERP salesOrders
      const erpState = deps.loadHydratedErpState();
      const so = (erpState.salesOrders || []).find(
        (o) => o.code.toUpperCase() === orderCode.toUpperCase()
      );
      if (so) {
        matchedErp = true;
        matchedCustomerName = so.customerName;
        matchedPhone = so.customerPhone;
        const expected = Math.round(Number(so.totalVnd || 0));
        if (so.paymentStatus === 'paid' && so.status === 'paid') {
          alreadyPaid = true;
        } else if (amountVnd > 0 && expected > 0 && amountVnd + 1000 < expected) {
          insufficient = true;
        } else {
          so.paymentStatus = 'paid';
          if (so.status === 'draft' || so.status === 'confirmed' || so.status === 'delivered') {
            so.status = 'paid';
          }
          // Settle matching AR debtEntry if present
          const ar = (erpState.debtEntries || []).find(
            (d) =>
              d.type === 'receivable' &&
              d.status !== 'paid' &&
              d.sourceDocCode.toUpperCase() === so.code.toUpperCase()
          );
          if (ar) {
            const settleAmt = Math.min(Number(ar.remainingAmountVnd || amountVnd), amountVnd);
            ar.paidAmountVnd = Number(ar.paidAmountVnd || 0) + settleAmt;
            ar.remainingAmountVnd = Math.max(0, Number(ar.totalAmountVnd || 0) - ar.paidAmountVnd);
            ar.status = ar.remainingAmountVnd <= 1000 ? 'paid' : 'partial';
            ar.payments = [
              ...(Array.isArray(ar.payments) ? ar.payments : []),
              {
                id: `pay_vqr_${Date.now().toString(36)}`,
                date: nowIso.slice(0, 10),
                amountVnd: settleAmt,
                method: 'bank',
                journalCode: `VQR-${refCode || Date.now().toString(36).slice(-5)}`,
                actor: opts.actorName,
                note: `Đối soát VietQR tự động (${gateway})`,
              },
            ];
          }
          // Add bank vault cash transaction if a bank vault exists
          const bankVault =
            (erpState.cashVaults || []).find((v) => v.branchType === 'bank_account') ||
            (erpState.cashVaults || [])[0];
          if (bankVault && Array.isArray(erpState.cashTransactions)) {
            const txAmount = amountVnd > 0 ? amountVnd : expected;
            const prevBal = Number(bankVault.currentBalanceVnd || 0);
            bankVault.currentBalanceVnd = prevBal + txAmount;
            erpState.cashTransactions.unshift({
              id: `ct_vqr_${Date.now().toString(36)}`,
              code: `PT-VQR-${Date.now().toString(36).slice(-5).toUpperCase()}`,
              date: nowIso.slice(0, 10),
              vaultId: bankVault.id,
              vaultName: bankVault.name,
              direction: 'in',
              category: 'receipt_ar',
              amountVnd: txAmount,
              balanceAfterVnd: bankVault.currentBalanceVnd,
              counterpartyName: so.customerName,
              linkedDocCode: so.code,
              journalCode: `VQR-${refCode || 'AUTO'}`,
              paymentMethod: 'bank',
              description: `Thu tiền VietQR tự động đơn ${so.code} (${gateway} · Ref ${refCode || 'N/A'})`,
              actorName: opts.actorName,
              createdAt: nowIso,
            });
          }
          erpState.activityLogs = [
            {
              id: `log_vqr_${Date.now().toString(36)}`,
              module: 'cash_treasury' as const,
              recordCode: so.code,
              actorName: opts.actorName,
              summary: `Đối soát VietQR ${amountVnd.toLocaleString('vi-VN')}đ cho đơn ${so.code} (Ref: ${refCode || 'N/A'})`,
              createdAt: nowIso,
            },
            ...(Array.isArray(erpState.activityLogs) ? erpState.activityLogs : []),
          ].slice(0, 400);
          deps.writeJsonFile(deps.erpSuiteStateFile, erpState);
        }
      }

      // 2) Try Storefront SQLite orders
      try {
        const webOrder = deps.roarDb
          .prepare('SELECT id, order_number, customer_name, customer_phone, customer_email, total_vnd, payment_status, order_status FROM orders WHERE UPPER(TRIM(order_number)) = ?')
          .get(orderCode.toUpperCase()) as
          | {
              id: number;
              order_number: string;
              customer_name: string;
              customer_phone: string;
              customer_email: string;
              total_vnd: number;
              payment_status: string;
              order_status: string;
            }
          | undefined;
        if (webOrder) {
          matchedWeb = true;
          if (!matchedCustomerName) matchedCustomerName = webOrder.customer_name || '';
          if (!matchedPhone) matchedPhone = webOrder.customer_phone || '';
          if (!matchedEmail) matchedEmail = webOrder.customer_email || '';
          const expectedWeb = Math.round(Number(webOrder.total_vnd || 0));
          if (String(webOrder.payment_status || '').toLowerCase() === 'paid') {
            alreadyPaid = true;
          } else if (amountVnd > 0 && expectedWeb > 0 && amountVnd + 1000 < expectedWeb) {
            insufficient = true;
          } else {
            const noteSuffix = ` [VietQR ${gateway} ${opts.mode} Ref:${refCode || 'N/A'} ${amountVnd}đ]`;
            deps.roarDb
              .prepare(
                "UPDATE orders SET payment_status = 'paid', order_status = CASE WHEN LOWER(order_status) = 'pending' THEN 'Processing' ELSE order_status END, notes = COALESCE(notes, '') || ?, updated_at = datetime('now') WHERE id = ?"
              )
              .run(noteSuffix, webOrder.id);
          }
        }
      } catch {
        // Ignore if storefront schema differs
      }
    }

    const orderSource: VietQrReconcileRecord['orderSource'] =
      matchedErp && matchedWeb ? 'both' : matchedErp ? 'erp' : matchedWeb ? 'web' : 'unmatched';
    const status: VietQrReconcileRecord['status'] =
      orderSource === 'unmatched'
        ? 'unmatched'
        : alreadyPaid
          ? 'already_paid'
          : insufficient
            ? 'amount_insufficient'
            : 'reconciled';

    const record: VietQrReconcileRecord = {
      id: `vqr_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      referenceCode: refCode || `MANUAL-${Date.now().toString(36).toUpperCase()}`,
      orderCode: orderCode || 'KHONG-RO',
      orderSource,
      amountVnd,
      gateway,
      transferContent: content,
      matchedCustomerName: matchedCustomerName || undefined,
      status,
      mode: opts.mode,
      actorName: opts.actorName,
      createdAt: nowIso,
    };

    fsState.reconciledPayments.unshift(record);
    writeFlowState(fsState);

    if (status === 'reconciled') {
      const trackingUrl = `${opts.originUrl}/orders/track?order=${encodeURIComponent(record.orderCode)}`;
      void queueNotification({
        orderCode: record.orderCode,
        customerName: matchedCustomerName || 'Quý khách',
        phone: matchedPhone,
        email: matchedEmail || undefined,
        channel: matchedEmail ? 'both' : 'zalo',
        eventLabel: `Đã xác nhận thanh toán VietQR ${amountVnd.toLocaleString('vi-VN')}đ`,
        trackingUrl,
        extraNote: `Mã giao dịch ngân hàng: ${record.referenceCode}. Xưởng rang đang ưu tiên chuẩn bị đơn của Quý khách.`,
        actorName: opts.actorName,
      });
      broadcastErpRealtimeEvent({
        type: 'erp:state_updated',
        source: 'erp',
        orderCode: record.orderCode,
        paymentStatus: 'paid',
        actor: opts.actorName,
        summary: `Đối soát VietQR thành công đơn ${record.orderCode} (${amountVnd.toLocaleString('vi-VN')}đ)`,
      });
    }

    return { duplicate: false, record };
  };

  // 1) PUBLIC: Unified Order Tracking (Storefront SQLite + ERP Sales Orders) with phone verification
  app.post('/api/public/orders/track', (req, res) => {
    if (!checkRateLimit(req, 'track', 30, 60_000)) {
      res.status(429).json({ error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau 1 phút.' });
      return;
    }
    const orderCode = cleanStr(req.body?.orderCode || req.body?.orderNumber, 40).toUpperCase();
    const phone = cleanStr(req.body?.phone, 24);
    if (!orderCode || phone.replace(/\D/g, '').length < 4) {
      res.status(400).json({
        error: 'Vui lòng nhập Mã đơn hàng và ít nhất 4 số cuối SĐT đặt hàng để bảo mật thông tin.',
      });
      return;
    }

    // Check ERP salesOrders first
    const erpState = deps.loadHydratedErpState();
    const so = (erpState.salesOrders || []).find((o) => o.code.toUpperCase() === orderCode);
    if (so && phoneMatches(so.customerPhone, phone)) {
      res.json({
        ok: true,
        source: 'erp',
        order: {
          code: so.code,
          customerName: so.customerName,
          phoneMasked: maskPhone(so.customerPhone),
          addressMasked: maskAddress(so.deliveryAddress || ''),
          channel: so.channel,
          status: so.status,
          deliveryStatus: so.deliveryStatus,
          paymentStatus: so.paymentStatus,
          totalVnd: Math.round(Number(so.totalVnd || 0)),
          expectedDeliveryDate: so.expectedDeliveryDate || '',
          createdAt: so.createdAt,
          timeline: buildErpOrderTimeline(so),
          items: (so.lines || []).map((l) => ({
            sku: l.sku,
            name: l.productName,
            qty: Number(l.qty || 0),
            unit: l.unit || 'sp',
            unitPriceVnd: Math.round(Number(l.unitPriceVnd || 0)),
            lineTotalVnd: Math.round(Number(l.lineTotalVnd || 0)),
          })),
        },
      });
      return;
    }

    // Fallback to Storefront SQLite orders
    try {
      const row = deps.roarDb
        .prepare('SELECT * FROM orders WHERE UPPER(TRIM(order_number)) = ?')
        .get(orderCode) as Record<string, unknown> | undefined;
      if (row && phoneMatches(String(row.customer_phone || ''), phone)) {
        const items = deps.roarDb
          .prepare('SELECT product_name, variant_label, quantity, unit_price_vnd, line_total_vnd FROM order_items WHERE order_id = ?')
          .all(row.id) as Array<Record<string, unknown>>;
        res.json({
          ok: true,
          source: 'web',
          order: {
            code: String(row.order_number || orderCode),
            customerName: String(row.customer_name || ''),
            phoneMasked: maskPhone(String(row.customer_phone || '')),
            addressMasked: maskAddress(String(row.shipping_address || '')),
            channel: 'website',
            status: String(row.order_status || 'pending'),
            deliveryStatus: String(row.order_status || 'pending'),
            paymentStatus: String(row.payment_status || 'unpaid'),
            totalVnd: Math.round(Number(row.total_vnd || 0)),
            expectedDeliveryDate: '',
            createdAt: String(row.created_at || ''),
            timeline: buildWebOrderTimeline(row),
            items: items.map((it) => ({
              sku: '',
              name: `${String(it.product_name || '')}${it.variant_label ? ` (${String(it.variant_label)})` : ''}`,
              qty: Number(it.quantity || 0),
              unit: 'sp',
              unitPriceVnd: Math.round(Number(it.unit_price_vnd || 0)),
              lineTotalVnd: Math.round(Number(it.line_total_vnd || 0)),
            })),
          },
        });
        return;
      }
    } catch {
      // Ignore schema differences
    }

    res.status(404).json({
      error: 'Không tìm thấy đơn hàng khớp với mã đơn và số điện thoại đã nhập.',
    });
  });

  // 2) PUBLIC: Capture Abandoned Cart / B2B Quote Lead -> Auto-create ERP scheduledActivities reminder
  app.post('/api/public/leads/capture', (req, res) => {
    if (!checkRateLimit(req, 'lead_capture', 12, 60_000)) {
      res.status(429).json({ error: 'Bạn đã gửi yêu cầu liên tiếp. Vui lòng thử lại sau ít phút.' });
      return;
    }
    const rawSource = String(req.body?.source || 'abandoned_cart');
    const source: WebLeadCaptureRecord['source'] =
      rawSource === 'b2b_quote' || rawSource === 'website_callback' ? rawSource : 'abandoned_cart';
    const customerName = cleanStr(req.body?.customerName, 100);
    const phone = normalizePhone(cleanStr(req.body?.phone, 24));
    const email = cleanStr(req.body?.email, 120);
    const companyName = cleanStr(req.body?.companyName, 120);
    const itemsSummary = cleanStr(req.body?.itemsSummary, 400);
    const note = cleanStr(req.body?.note, 400);
    const estimatedTotalVnd = Math.max(0, Math.min(2_000_000_000, Math.round(Number(req.body?.estimatedTotalVnd || 0))));

    if (!customerName || phone.length < 8 || phone.length > 15) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại hợp lệ (8–15 chữ số).' });
      return;
    }

    const fsState = readFlowState();
    const tenMinAgo = Date.now() - 10 * 60_000;
    const recentDup = fsState.webLeads.find(
      (l) => normalizePhone(l.phone) === phone && l.source === source && new Date(l.createdAt).getTime() > tenMinAgo
    );
    if (recentDup) {
      res.json({ ok: true, deduped: true, leadId: recentDup.id, message: 'ROAR COFFEE đã ghi nhận yêu cầu trước đó và sẽ liên hệ ngay.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const dueDate = nowIso.slice(0, 10);
    const leadCode = `LEAD-WEB-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const activityId = `act_web_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
    const sourceLabel =
      source === 'b2b_quote'
        ? 'Yêu cầu báo giá B2B'
        : source === 'website_callback'
          ? 'Yêu cầu gọi lại từ Web'
          : 'Giỏ hàng bỏ quên trên Web';

    const erpState = deps.loadHydratedErpState();
    const newActivity: ErpScheduledActivity = {
      id: activityId,
      module: 'marketing_crm_leads',
      recordId: leadCode,
      recordCode: leadCode,
      activityType: 'call',
      summary: `[${sourceLabel}] Gọi lại ${customerName} (${phone})${estimatedTotalVnd > 0 ? ` · ~${estimatedTotalVnd.toLocaleString('vi-VN')}đ` : ''}${itemsSummary ? ` · ${itemsSummary.slice(0, 80)}` : ''}`,
      dueDate,
      assigneeName: 'Phòng Kinh doanh B2B',
      status: 'open',
      createdBy: 'Website ROAR Coffee',
      createdAt: nowIso,
    };
    erpState.scheduledActivities = [newActivity, ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : [])].slice(0, 500);

    if (Array.isArray(erpState.marketingLeads)) {
      erpState.marketingLeads.unshift({
        id: `ml_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        code: leadCode,
        fullName: customerName,
        phone,
        email: email || undefined,
        companyName: companyName || undefined,
        leadType: source === 'b2b_quote' ? 'horeca_cafe' : 'retail_vip',
        sourceChannel: sourceLabel,
        stage: 'new',
        expectedValueVnd: estimatedTotalVnd,
        ownerName: 'Phòng Kinh doanh B2B',
        notes: [itemsSummary, note].filter(Boolean).join(' | '),
        createdAt: nowIso,
      });
      erpState.marketingLeads = erpState.marketingLeads.slice(0, 400);
    }

    erpState.activityLogs = [
      {
        id: `log_lead_${Date.now().toString(36)}`,
        module: 'marketing_crm_leads' as const,
        recordCode: leadCode,
        actorName: 'Website ROAR Coffee',
        summary: `${sourceLabel} từ ${customerName} (${maskPhone(phone)}) — đã tự động tạo lịch nhắc gọi lại ERP`,
        createdAt: nowIso,
      },
      ...(Array.isArray(erpState.activityLogs) ? erpState.activityLogs : []),
    ].slice(0, 400);

    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    const leadRec: WebLeadCaptureRecord = {
      id: `wlead_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      source,
      customerName,
      phone: maskPhone(phone),
      email: email || undefined,
      companyName: companyName || undefined,
      itemsSummary,
      estimatedTotalVnd,
      note: note || undefined,
      erpActivityId: activityId,
      erpLeadCode: leadCode,
      createdAt: nowIso,
    };
    fsState.webLeads.unshift(leadRec);
    writeFlowState(fsState);

    broadcastErpRealtimeEvent({
      type: 'erp:state_updated',
      source: 'web',
      orderCode: leadCode,
      actor: 'Website',
      summary: `${sourceLabel}: ${customerName} (${maskPhone(phone)})`,
    });

    res.status(201).json({
      ok: true,
      leadCode,
      message: 'Đã lưu yêu cầu! Đội ngũ ROAR COFFEE sẽ liên hệ hỗ trợ bạn trong giờ làm việc.',
    });
  });

  // 3) PUBLIC: B2B Self-Service Partner Order History Lookup (verified by phone + known order code)
  app.post('/api/public/b2b/lookup', (req, res) => {
    if (!checkRateLimit(req, 'b2b_lookup', 20, 60_000)) {
      res.status(429).json({ error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau 1 phút.' });
      return;
    }
    const phone = normalizePhone(cleanStr(req.body?.phone, 24));
    const orderCode = cleanStr(req.body?.orderCode, 40).toUpperCase();
    if (phone.length < 8 || !orderCode) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ SĐT đối tác và 1 mã đơn sỉ gần nhất (VD: SO-...).' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const anchor = (erpState.salesOrders || []).find(
      (o) => o.code.toUpperCase() === orderCode && phoneMatches(o.customerPhone, phone)
    );
    if (!anchor) {
      res.status(404).json({ error: 'Không xác thực được tài khoản đối tác với SĐT và mã đơn đã nhập.' });
      return;
    }

    const history = (erpState.salesOrders || [])
      .filter((o) => normalizePhone(o.customerPhone) === normalizePhone(anchor.customerPhone))
      .slice(0, 12)
      .map((o) => ({
        id: o.id,
        code: o.code,
        customerName: o.customerName,
        channel: o.channel,
        warehouseName: o.warehouseName,
        status: o.status,
        paymentStatus: o.paymentStatus,
        deliveryStatus: o.deliveryStatus,
        totalVnd: Math.round(Number(o.totalVnd || 0)),
        createdAt: o.createdAt,
        lines: (o.lines || []).map((l) => ({
          id: l.id,
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qty: Number(l.qty || 0),
          unitPriceVnd: Math.round(Number(l.unitPriceVnd || 0)),
        })),
      }));

    res.json({
      ok: true,
      partnerName: anchor.customerName,
      phoneMasked: maskPhone(anchor.customerPhone),
      orders: history,
    });
  });

  // 4) PUBLIC: B2B 1-Click Reorder -> creates draft ErpSalesOrder using SERVER prices
  app.post('/api/public/b2b/reorder', async (req, res) => {
    if (!checkRateLimit(req, 'b2b_reorder', 10, 60_000)) {
      res.status(429).json({ error: 'Bạn đã gửi quá nhiều đơn đặt lại, vui lòng thử lại sau 1 phút.' });
      return;
    }
    const phone = normalizePhone(cleanStr(req.body?.phone, 24));
    const sourceOrderId = cleanStr(req.body?.sourceOrderId, 80);
    const note = cleanStr(req.body?.note, 300);

    if (phone.length < 8 || !sourceOrderId) {
      res.status(400).json({ error: 'Thiếu thông tin xác thực đơn đặt lại.' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const source = (erpState.salesOrders || []).find(
      (o) => o.id === sourceOrderId && phoneMatches(o.customerPhone, phone)
    );
    if (!source || !Array.isArray(source.lines) || source.lines.length === 0) {
      res.status(404).json({ error: 'Không tìm thấy đơn gốc phù hợp để đặt lại.' });
      return;
    }

    // Never trust client prices — recompute strictly from catalog or verified source order
    const catalog = erpState.productCatalog || [];
    const requestedQtys =
      req.body?.qtyOverrides && typeof req.body.qtyOverrides === 'object'
        ? (req.body.qtyOverrides as Record<string, unknown>)
        : {};

    const lines = source.lines.map((l) => {
      const overrideRaw = Number(requestedQtys[l.sku]);
      const qty =
        Number.isFinite(overrideRaw) && overrideRaw > 0
          ? Math.min(5000, Math.round(overrideRaw))
          : Math.max(1, Math.min(5000, Math.round(Number(l.qty || 1))));
      const liveProd = catalog.find((p) => p.sku === l.sku);
      const unitPriceVnd =
        liveProd && Number(liveProd.baseListPriceVnd || 0) > 0
          ? Number(liveProd.baseListPriceVnd)
          : Math.max(0, Number(l.unitPriceVnd || 0));
      return {
        ...l,
        qty,
        unitPriceVnd,
        lineTotalVnd: qty * unitPriceVnd,
      };
    });

    const subtotalVnd = lines.reduce((sum, l) => sum + l.lineTotalVnd, 0);
    const vatRatePct = Number(source.vatRatePct || 0);
    const taxVnd = Math.round((subtotalVnd * vatRatePct) / 100);
    const totalVnd = subtotalVnd + taxVnd;
    const nowIso = new Date().toISOString();
    const newCode = `SO-WEB-${Date.now().toString(36).slice(-5).toUpperCase()}`;

    const newOrder: ErpSalesOrder = {
      id: `so_b2b_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      code: newCode,
      customerName: source.customerName,
      customerPhone: source.customerPhone,
      customerCode: source.customerCode,
      deliveryAddress: source.deliveryAddress,
      pricelistCode: source.pricelistCode,
      shippingMethod: source.shippingMethod,
      channel: source.channel,
      warehouseId: source.warehouseId,
      warehouseName: source.warehouseName,
      paymentTerms: source.paymentTerms,
      dueDate: nowIso.slice(0, 10),
      lines,
      subtotalVnd,
      discountVnd: 0,
      vatRatePct,
      taxVnd,
      totalVnd,
      status: 'draft',
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      salesRep: 'B2B Self-Service Portal',
      note: `[Đặt lại từ ${source.code}] ${note}`.trim(),
      createdAt: nowIso,
    };

    erpState.salesOrders = [newOrder, ...(erpState.salesOrders || [])].slice(0, 500);
    const followUpActivity: ErpScheduledActivity = {
      id: `act_b2b_${Date.now().toString(36)}`,
      module: 'sales_fmcg',
      recordId: newOrder.id,
      recordCode: newCode,
      activityType: 'call',
      summary: `Xác nhận đơn B2B đặt lại ${newCode} từ ${source.customerName} (${totalVnd.toLocaleString('vi-VN')}đ)`,
      dueDate: nowIso.slice(0, 10),
      assigneeName: 'Phòng Kinh doanh B2B',
      status: 'open',
      createdBy: 'B2B Portal',
      createdAt: nowIso,
    };
    erpState.scheduledActivities = [
      followUpActivity,
      ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : []),
    ].slice(0, 500);
    erpState.activityLogs = [
      {
        id: `log_b2b_${Date.now().toString(36)}`,
        module: 'sales_fmcg' as const,
        recordCode: newCode,
        actorName: source.customerName,
        summary: `Khách sỉ tự đặt lại đơn ${newCode} (từ ${source.code}) — tổng ${totalVnd.toLocaleString('vi-VN')}đ`,
        createdAt: nowIso,
      },
      ...(Array.isArray(erpState.activityLogs) ? erpState.activityLogs : []),
    ].slice(0, 400);

    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    const originUrl = buildPublicOrigin(req);
    void queueNotification({
      orderCode: newCode,
      customerName: source.customerName,
      phone: source.customerPhone,
      channel: 'zalo',
      eventLabel: 'Đã tiếp nhận đơn đặt lại B2B',
      trackingUrl: `${originUrl}/orders/track?order=${encodeURIComponent(newCode)}`,
      extraNote: `Tổng tạm tính: ${totalVnd.toLocaleString('vi-VN')}đ. Bộ phận kinh doanh sẽ xác nhận lịch giao ngay.`,
      actorName: 'B2B Portal',
    });

    broadcastErpRealtimeEvent({
      type: 'order:web_to_erp',
      source: 'web',
      orderCode: newCode,
      salesOrderId: newOrder.id,
      status: 'draft',
      paymentStatus: 'unpaid',
      actor: source.customerName,
      summary: `Đơn sỉ đặt lại ${newCode} (${totalVnd.toLocaleString('vi-VN')}đ)`,
    });

    res.status(201).json({
      ok: true,
      order: {
        code: newCode,
        totalVnd,
        status: 'draft',
        itemCount: lines.length,
      },
      message: `Đã tạo đơn đặt lại ${newCode} thành công! Kinh doanh ROAR COFFEE sẽ liên hệ xác nhận sớm nhất.`,
    });
  });

  // 5) SECURE WEBHOOK: VietQR Auto-Reconciliation (SePay / Casso / PayOS compatible)
  app.post('/api/webhooks/vietqr', async (req, res) => {
    const expectedSecret = (process.env.ROAR_VIETQR_WEBHOOK_SECRET || '').trim();
    if (!expectedSecret) {
      res.status(503).json({
        error: 'ROAR_VIETQR_WEBHOOK_SECRET chưa được cấu hình trên máy chủ.',
      });
      return;
    }

    const authHeader = String(req.headers.authorization || '').trim();
    const bearerToken = authHeader.replace(/^(Bearer|Apikey)\s+/i, '').trim();
    const customToken = String(req.headers['x-webhook-secret'] || req.headers['secure-token'] || '').trim();
    const provided = customToken || bearerToken;

    if (!provided || !safeTimingEqual(provided, expectedSecret)) {
      res.status(401).json({ error: 'Chữ ký/token webhook VietQR không hợp lệ.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const transferContent = cleanStr(
      body.content || body.description || body.memo || body.transferContent || '',
      300
    );
    const amountVnd = Number(body.transferAmount || body.amount || body.value || 0);
    const referenceCode = cleanStr(
      body.referenceCode || body.transactionId || body.id || body.tid || '',
      80
    );
    const gateway = cleanStr(body.gateway || body.bank || body.provider || 'VietQR', 40);

    if (!transferContent || !Number.isFinite(amountVnd) || amountVnd <= 0) {
      res.status(400).json({ error: 'Payload giao dịch VietQR thiếu nội dung hoặc số tiền hợp lệ.' });
      return;
    }

    const result = await processVietQrReconciliation({
      referenceCode,
      transferContent,
      amountVnd,
      gateway,
      mode: 'webhook',
      actorName: `VietQR Webhook (${gateway})`,
      originUrl: buildPublicOrigin(req),
    });

    res.json({ ok: true, duplicate: result.duplicate, record: result.record });
  });

  // 6) AUTHENTICATED ERP: Customer Flows Overview
  app.get('/api/erp/customer-flows/overview', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const fsState = readFlowState();
    const erpState = deps.loadHydratedErpState();
    const openWebTasks = (erpState.scheduledActivities || []).filter(
      (a) => a.status === 'open' && (a.recordCode.startsWith('LEAD-WEB-') || a.recordCode.startsWith('SO-WEB-'))
    ).length;

    res.json({
      ok: true,
      notifications: fsState.notifications.slice(0, 60),
      reconciledPayments: fsState.reconciledPayments.slice(0, 60),
      webLeads: fsState.webLeads.slice(0, 60),
      config: {
        vietqrWebhookConfigured: Boolean((process.env.ROAR_VIETQR_WEBHOOK_SECRET || '').trim()),
        zaloConfigured: Boolean((process.env.ZALO_ZNS_WEBHOOK_URL || '').trim()),
        emailConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
      },
      stats: {
        totalNotifications: fsState.notifications.length,
        totalReconciled: fsState.reconciledPayments.filter((r) => r.status === 'reconciled').length,
        totalReconciledVnd: fsState.reconciledPayments
          .filter((r) => r.status === 'reconciled')
          .reduce((s, r) => s + Number(r.amountVnd || 0), 0),
        totalWebLeads: fsState.webLeads.length,
        openWebTasks,
      },
      recentSalesOrders: (erpState.salesOrders || []).slice(0, 25).map((o) => ({
        id: o.id,
        code: o.code,
        customerName: o.customerName,
        customerPhone: maskPhone(o.customerPhone),
        totalVnd: Math.round(Number(o.totalVnd || 0)),
        status: o.status,
        deliveryStatus: o.deliveryStatus,
        paymentStatus: o.paymentStatus,
      })),
    });
  });

  // 7) AUTHENTICATED ERP: Send Zalo / Email Customer Notification
  app.post('/api/erp/customer-flows/notifications/send', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const orderCode = cleanStr(req.body?.orderCode, 40).toUpperCase();
    const channelRaw = String(req.body?.channel || 'zalo');
    const channel: 'zalo' | 'email' | 'both' =
      channelRaw === 'email' || channelRaw === 'both' ? channelRaw : 'zalo';
    const eventLabel = cleanStr(req.body?.eventLabel, 140) || 'Đang xử lý đơn hàng';
    const extraNote = cleanStr(req.body?.extraNote, 300);

    if (!orderCode) {
      res.status(400).json({ error: 'Vui lòng chọn hoặc nhập mã đơn hàng.' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const so = (erpState.salesOrders || []).find((o) => o.code.toUpperCase() === orderCode);
    let customerName = so?.customerName || cleanStr(req.body?.customerName, 100) || 'Quý khách';
    let phone = so?.customerPhone || cleanStr(req.body?.phone, 24) || '';
    let email = cleanStr(req.body?.email, 120) || '';

    if (!so) {
      try {
        const webRow = deps.roarDb
          .prepare('SELECT customer_name, customer_phone, customer_email FROM orders WHERE UPPER(TRIM(order_number)) = ?')
          .get(orderCode) as
          | { customer_name?: string; customer_phone?: string; customer_email?: string }
          | undefined;
        if (webRow) {
          customerName = webRow.customer_name || customerName;
          phone = webRow.customer_phone || phone;
          email = webRow.customer_email || email;
        }
      } catch {
        // Ignore
      }
    }

    const originUrl = buildPublicOrigin(req);
    const trackingUrl = `${originUrl}/orders/track?order=${encodeURIComponent(orderCode)}`;
    const record = await queueNotification({
      orderCode,
      customerName,
      phone,
      email: email || undefined,
      channel,
      eventLabel,
      trackingUrl,
      extraNote: extraNote || undefined,
      actorName: session.fullName || session.email || 'ERP User',
    });

    res.status(201).json({ ok: true, notification: record });
  });

  // 8) MANAGER ONLY: Manual VietQR SMS / Bank Statement Reconciliation
  app.post('/api/erp/customer-flows/reconcile/manual', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const transferContent = cleanStr(req.body?.transferContent, 300);
    const amountVnd = Number(req.body?.amountVnd || 0);
    const referenceCode = cleanStr(req.body?.referenceCode, 80);
    const gateway = cleanStr(req.body?.gateway || 'VietQR/Bank', 40);

    if (!transferContent || !Number.isFinite(amountVnd) || amountVnd <= 0) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung chuyển khoản (có mã đơn) và số tiền > 0.' });
      return;
    }

    const result = await processVietQrReconciliation({
      referenceCode,
      transferContent,
      amountVnd,
      gateway,
      mode: 'manual',
      actorName: session.fullName || session.email || 'Finance Manager',
      originUrl: buildPublicOrigin(req),
    });

    res.json({ ok: true, duplicate: result.duplicate, record: result.record });
  });

  // 9) MANAGER ONLY: Update ERP Sales Order Status + auto-notify customer
  app.post('/api/erp/customer-flows/order-status', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const orderCode = cleanStr(req.body?.orderCode, 40).toUpperCase();
    const deliveryStatus = String(req.body?.deliveryStatus || 'dispatched');
    const notify = req.body?.notify !== false;
    const extraNote = cleanStr(req.body?.note, 240);

    if (!orderCode) {
      res.status(400).json({ error: 'Thiếu mã đơn hàng ERP.' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const so = (erpState.salesOrders || []).find((o) => o.code.toUpperCase() === orderCode);
    if (!so) {
      res.status(404).json({ error: `Không tìm thấy đơn ${orderCode} trong ERP.` });
      return;
    }

    let label = 'Đang chuẩn bị mẻ rang';
    if (deliveryStatus === 'dispatched') {
      so.deliveryStatus = 'dispatched';
      if (so.status === 'draft') so.status = 'confirmed';
      label = 'Đang giao hàng';
    } else if (deliveryStatus === 'delivered') {
      so.deliveryStatus = 'delivered';
      if (so.status !== 'paid') so.status = 'delivered';
      label = 'Đã giao hàng thành công';
    } else {
      so.deliveryStatus = 'pending';
      so.status = 'confirmed';
      label = 'Đã xác nhận — đang rang & đóng gói';
    }

    erpState.activityLogs = [
      {
        id: `log_so_st_${Date.now().toString(36)}`,
        module: 'sales_fmcg' as const,
        recordCode: so.code,
        actorName: session.fullName || 'Manager',
        summary: `Cập nhật trạng thái đơn ${so.code} → ${label}`,
        createdAt: new Date().toISOString(),
      },
      ...(Array.isArray(erpState.activityLogs) ? erpState.activityLogs : []),
    ].slice(0, 400);
    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    let notification: CustomerNotificationRecord | null = null;
    if (notify) {
      notification = await queueNotification({
        orderCode: so.code,
        customerName: so.customerName,
        phone: so.customerPhone,
        channel: 'zalo',
        eventLabel: label,
        trackingUrl: `${buildPublicOrigin(req)}/orders/track?order=${encodeURIComponent(so.code)}`,
        extraNote: extraNote || undefined,
        actorName: session.fullName || session.email || 'ERP Manager',
      });
    }

    broadcastErpRealtimeEvent({
      type: 'order:erp_to_web',
      source: 'erp',
      orderCode: so.code,
      salesOrderId: so.id,
      status: so.status,
      paymentStatus: so.paymentStatus,
      actor: session.fullName || 'Manager',
      summary: `Đơn ${so.code}: ${label}`,
    });

    res.json({ ok: true, order: so, notification });
  });
}
