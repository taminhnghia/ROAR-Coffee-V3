import crypto from 'crypto';
import path from 'path';
import type express from 'express';
import type { Request, Response } from 'express';
import type Database from 'better-sqlite3';
import type {
  ErpSalesOrder,
  ErpSalesOrderLine,
  ErpScheduledActivity,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes';
import { broadcastErpRealtimeEvent } from './erpRealtimeHub.ts';

export interface B2bQuoteLine {
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
  discountPct: number;
  lineTotalVnd: number;
}

export interface B2bQuoteRecord {
  id: string;
  code: string;
  token: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress?: string;
  warehouseId: string;
  warehouseName: string;
  lines: B2bQuoteLine[];
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  validUntil: string;
  note?: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  vietQrUrl: string;
  status: 'pending' | 'accepted' | 'expired';
  acceptedOrderCode?: string;
  acceptedAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface RmaTicketRecord {
  id: string;
  code: string;
  orderCode: string;
  orderSource: 'web' | 'erp';
  customerName: string;
  phone: string;
  phoneMasked: string;
  reason: 'damaged' | 'wrong_item' | 'grind_change' | 'quality' | 'other';
  description: string;
  imageDataUrl?: string;
  status: 'open' | 'reviewing' | 'approved_replace' | 'resolved' | 'rejected';
  resolutionNote?: string;
  slaDueAt: string;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
}

export interface CarrierDispatchRecord {
  id: string;
  orderCode: string;
  orderSource: 'erp' | 'web' | 'both';
  carrier: 'GHN' | 'GHTK' | 'ViettelPost' | 'NoiBo';
  trackingCode: string;
  providerMode: 'live_api' | 'manual_label';
  recipientName: string;
  recipientPhoneMasked: string;
  deliveryAddress: string;
  weightGrams: number;
  codVnd: number;
  status: 'dispatched' | 'in_transit' | 'delivered';
  note?: string;
  actorName: string;
  createdAt: string;
}

export interface SyncRetryQueueItem {
  id: string;
  channel: 'zalo' | 'email' | 'vietqr_webhook' | 'carrier' | 'inventory_sync' | 'firestore';
  referenceCode: string;
  summary: string;
  lastError: string;
  attempts: number;
  status: 'pending' | 'failed' | 'resolved' | 'resolved_manual';
  payload?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface Wave3State {
  quotes: B2bQuoteRecord[];
  rmaTickets: RmaTicketRecord[];
  carrierDispatches: CarrierDispatchRecord[];
  syncRetryQueue: SyncRetryQueueItem[];
  lastInventorySyncAt: string | null;
  updatedAt: string;
}

export interface CustomerOpsWave3Deps {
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

const DEFAULT_WAVE3_STATE: Wave3State = {
  quotes: [],
  rmaTickets: [],
  carrierDispatches: [],
  syncRetryQueue: [],
  lastInventorySyncAt: null,
  updatedAt: new Date(0).toISOString(),
};

const QUOTE_SIGNING_SECRET =
  (process.env.ROAR_QUOTE_SIGNING_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const SAFE_IMAGE_MIME_ALLOWLIST = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RMA_IMAGE_BYTES = 1_500_000;

const wave3RateMap = new Map<string, { count: number; resetAt: number }>();

function checkWave3Rate(req: Request, bucket: string, maxHits = 20, windowMs = 60_000): boolean {
  const ip =
    (String(req.headers['x-forwarded-for'] || '').split(',')[0] || '').trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const prev = wave3RateMap.get(key);
  if (!prev || prev.resetAt <= now) {
    wave3RateMap.set(key, { count: 1, resetAt: now + windowMs });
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
  if (digits.startsWith('84') && digits.length >= 10) return `0${digits.slice(2)}`;
  return digits;
}

function phoneMatches(stored: string, provided: string): boolean {
  const a = normalizePhone(stored);
  const b = normalizePhone(provided);
  if (!a || !b || b.length < 4) return false;
  return a === b || a.endsWith(b);
}

function maskPhone(raw: string): string {
  const d = normalizePhone(raw);
  if (d.length <= 5) return d ? '***' : '';
  return `${d.slice(0, 3)}****${d.slice(-3)}`;
}

function signQuoteId(quoteId: string): string {
  const sig = crypto
    .createHmac('sha256', QUOTE_SIGNING_SECRET)
    .update(quoteId)
    .digest('base64url')
    .slice(0, 22);
  return `${quoteId}.${sig}`;
}

function verifyQuoteToken(token: string): string | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [quoteId, providedSig] = parts;
  if (!quoteId || !providedSig) return null;
  const expectedSig = crypto
    .createHmac('sha256', QUOTE_SIGNING_SECRET)
    .update(quoteId)
    .digest('base64url')
    .slice(0, 22);
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? quoteId : null;
}

function validateSafeImageDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const s = raw.trim();
  const match = s.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return undefined;
  const mime = match[1].toLowerCase();
  if (!SAFE_IMAGE_MIME_ALLOWLIST.has(mime)) return undefined;
  const approxBytes = Math.floor((match[2].length * 3) / 4);
  if (approxBytes > MAX_RMA_IMAGE_BYTES) return undefined;
  return s;
}

function buildVietQrImageUrl(params: {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  addInfo: string;
}): string {
  const bank = encodeURIComponent(params.bankCode.trim().toUpperCase());
  const acc = encodeURIComponent(params.accountNumber.replace(/\s+/g, ''));
  const amount = Math.max(0, Math.round(Number(params.amountVnd || 0)));
  const info = encodeURIComponent(params.addInfo.trim().slice(0, 50));
  const accName = encodeURIComponent(params.accountName.trim().slice(0, 60));
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?amount=${amount}&addInfo=${info}&accountName=${accName}`;
}

function buildOrigin(req: Request): string {
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) return appUrl;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'roarcoffee.vn').split(',')[0].trim();
  return `${proto}://${host}`;
}

function getCarrierConfig() {
  return {
    ghnConfigured: Boolean((process.env.GHN_API_TOKEN || '').trim() && (process.env.GHN_SHOP_ID || '').trim()),
    ghtkConfigured: Boolean((process.env.GHTK_API_TOKEN || '').trim()),
    vtpConfigured: Boolean((process.env.VIETTELPOST_API_TOKEN || '').trim()),
  };
}

export function registerCustomerOpsWave3Routes(
  app: express.Express,
  deps: CustomerOpsWave3Deps
): void {
  const stateFile = path.join(deps.dataDir, 'customer-ops-wave3.json');

  const readWave3 = (): Wave3State => {
    const raw = deps.readJsonFile<Partial<Wave3State>>(stateFile, DEFAULT_WAVE3_STATE);
    return {
      quotes: Array.isArray(raw.quotes) ? raw.quotes : [],
      rmaTickets: Array.isArray(raw.rmaTickets) ? raw.rmaTickets : [],
      carrierDispatches: Array.isArray(raw.carrierDispatches) ? raw.carrierDispatches : [],
      syncRetryQueue: Array.isArray(raw.syncRetryQueue) ? raw.syncRetryQueue : [],
      lastInventorySyncAt: typeof raw.lastInventorySyncAt === 'string' ? raw.lastInventorySyncAt : null,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    };
  };

  const writeWave3 = (next: Wave3State) => {
    next.updatedAt = new Date().toISOString();
    next.quotes = next.quotes.slice(0, 200);
    next.rmaTickets = next.rmaTickets.slice(0, 250);
    next.carrierDispatches = next.carrierDispatches.slice(0, 300);
    next.syncRetryQueue = next.syncRetryQueue.slice(0, 250);
    deps.writeJsonFile(stateFile, next);
  };

  const pushRetryItem = (item: Omit<SyncRetryQueueItem, 'id' | 'attempts' | 'createdAt' | 'updatedAt'>) => {
    const st = readWave3();
    const nowIso = new Date().toISOString();
    st.syncRetryQueue.unshift({
      ...item,
      id: `rq_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      attempts: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    writeWave3(st);
  };

  const computeErpStockBySku = (erpState: ErpSuiteState) => {
    const map = new Map<string, number>();
    for (const lot of erpState.stockLots || []) {
      const sku = String(lot.sku || '').trim().toUpperCase();
      if (!sku) continue;
      map.set(sku, (map.get(sku) || 0) + Math.max(0, Number(lot.qtyOnHand || 0)));
    }
    return map;
  };

  // =========================================================================
  // 1) TWO-WAY LIVE INVENTORY SYNC (ERP stockLots <-> Web SQLite products)
  // =========================================================================
  app.get('/api/public/inventory/live', (req, res) => {
    const erpState = deps.loadHydratedErpState();
    const stockMap = computeErpStockBySku(erpState);
    const skuFilter = cleanStr(req.query.skus, 500)
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const catalog = erpState.productCatalog || [];
    const items: Array<{
      sku: string;
      name: string;
      qtyAvailable: number;
      minStockQty: number;
      stockState: 'in_stock' | 'low_stock' | 'preorder';
    }> = [];

    for (const p of catalog) {
      const sku = String(p.sku || '').trim().toUpperCase();
      if (!sku) continue;
      if (skuFilter.length > 0 && !skuFilter.includes(sku)) continue;
      const qtyAvailable = stockMap.get(sku) || 0;
      const minStockQty = Math.max(1, Number(p.minStockQty || 5));
      items.push({
        sku,
        name: p.name,
        qtyAvailable,
        minStockQty,
        stockState: qtyAvailable <= 0 ? 'preorder' : qtyAvailable <= minStockQty ? 'low_stock' : 'in_stock',
      });
    }

    res.json({
      ok: true,
      syncedAt: readWave3().lastInventorySyncAt,
      items: items.slice(0, 120),
    });
  });

  app.post('/api/erp/ops3/inventory/sync', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;

    const erpState = deps.loadHydratedErpState();
    const stockMap = computeErpStockBySku(erpState);
    const nowIso = new Date().toISOString();
    let updatedWebCount = 0;
    const lowStockSkus: string[] = [];

    try {
      const updateStmt = deps.roarDb.prepare(
        "UPDATE products SET inventory = ?, status = CASE WHEN ? <= 0 AND status = 'active' THEN 'out_of_stock' WHEN ? > 0 AND status = 'out_of_stock' THEN 'active' ELSE status END, updated_at = datetime('now') WHERE UPPER(TRIM(sku)) = ?"
      );
      const tx = deps.roarDb.transaction(() => {
        for (const [sku, qty] of stockMap.entries()) {
          const info = updateStmt.run(Math.round(qty), qty, qty, sku);
          if (info.changes > 0) updatedWebCount += 1;
        }
      });
      tx();
    } catch (err) {
      pushRetryItem({
        channel: 'inventory_sync',
        referenceCode: 'SYNC-WEB-INV',
        summary: 'Đồng bộ tồn kho ERP → Website gặp lỗi',
        lastError: err instanceof Error ? err.message : 'Lỗi SQLite',
        status: 'failed',
      });
      res.status(500).json({ error: 'Không thể cập nhật tồn kho sang Website.' });
      return;
    }

    // Create replenishment reminders for SKUs under minimum threshold
    const newActivities: ErpScheduledActivity[] = [];
    for (const p of erpState.productCatalog || []) {
      const sku = String(p.sku || '').trim().toUpperCase();
      const qty = stockMap.get(sku) || 0;
      const minQty = Math.max(1, Number(p.minStockQty || 5));
      if (qty <= minQty && sku) {
        lowStockSkus.push(`${sku} (${qty})`);
        const alreadyOpen = (erpState.scheduledActivities || []).some(
          (a) => a.status === 'open' && a.recordCode === `RESTK-${sku}`
        );
        if (!alreadyOpen && newActivities.length < 5) {
          newActivities.push({
            id: `act_rstk_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
            module: 'warehouse_wms',
            recordId: p.id,
            recordCode: `RESTK-${sku}`,
            activityType: 'todo',
            summary: `[Tồn kho thấp] ${p.name} (${sku}) chỉ còn ${qty} ${p.unit || 'sp'} — cần rang bù / nhập thêm`,
            dueDate: nowIso.slice(0, 10),
            assigneeName: 'Quản lý Kho & Xưởng Rang',
            status: 'open',
            createdBy: session.fullName || 'ERP Sync',
            createdAt: nowIso,
          });
        }
      }
    }

    if (newActivities.length > 0) {
      erpState.scheduledActivities = [
        ...newActivities,
        ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : []),
      ].slice(0, 500);
    }
    erpState.activityLogs = [
      {
        id: `log_inv_sync_${Date.now().toString(36)}`,
        module: 'warehouse_wms' as const,
        recordCode: 'SYNC-INV',
        actorName: session.fullName || 'Manager',
        summary: `Đồng bộ tồn kho 2 chiều ERP → Web: ${updatedWebCount} SKU cập nhật, ${lowStockSkus.length} SKU cảnh báo thấp`,
        createdAt: nowIso,
      },
      ...(Array.isArray(erpState.activityLogs) ? erpState.activityLogs : []),
    ].slice(0, 400);
    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    const w3 = readWave3();
    w3.lastInventorySyncAt = nowIso;
    writeWave3(w3);

    broadcastErpRealtimeEvent({
      type: 'erp:state_updated',
      source: 'erp',
      actor: session.fullName || 'Manager',
      summary: `Đã đồng bộ tồn kho ${updatedWebCount} SKU sang Web`,
    });

    res.json({
      ok: true,
      updatedWebCount,
      lowStockCount: lowStockSkus.length,
      lowStockSkus: lowStockSkus.slice(0, 20),
      createdReminders: newActivities.length,
      syncedAt: nowIso,
    });
  });

  // =========================================================================
  // 2) DYNAMIC B2B QUOTE + VIETQR PAYMENT LINK (Signed Token -> 1-Click Accept)
  // =========================================================================
  app.get('/api/erp/ops3/quotes', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const w3 = readWave3();
    const now = Date.now();
    const quotes = w3.quotes.map((q) => ({
      ...q,
      status: q.status === 'pending' && new Date(q.validUntil).getTime() < now ? 'expired' : q.status,
      shareUrl: `${buildOrigin(req)}/bao-gia/${encodeURIComponent(q.token)}`,
    }));
    res.json({ ok: true, quotes });
  });

  app.post('/api/erp/ops3/quotes', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const customerName = cleanStr(req.body?.customerName, 120);
    const customerPhone = normalizePhone(cleanStr(req.body?.customerPhone, 24));
    const customerEmail = cleanStr(req.body?.customerEmail, 120);
    const deliveryAddress = cleanStr(req.body?.deliveryAddress, 240);
    const note = cleanStr(req.body?.note, 300);
    const validDays = Math.max(1, Math.min(30, Math.round(Number(req.body?.validDays || 7))));
    const discountPct = Math.max(0, Math.min(40, Number(req.body?.discountPct || 0)));
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || customerPhone.length < 8 || rawItems.length === 0) {
      res.status(400).json({ error: 'Cần nhập tên khách, SĐT hợp lệ và ít nhất 1 sản phẩm báo giá.' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const catalog = erpState.productCatalog || [];
    const lines: B2bQuoteLine[] = [];
    for (const rawItem of rawItems.slice(0, 20)) {
      const sku = cleanStr((rawItem as Record<string, unknown>).sku, 40).toUpperCase();
      const qty = Math.max(1, Math.min(5000, Math.round(Number((rawItem as Record<string, unknown>).qty || 1))));
      const prod = catalog.find((p) => p.sku.toUpperCase() === sku);
      if (!prod) continue;
      const unitPriceVnd = Math.max(0, Math.round(Number(prod.baseListPriceVnd || 0)));
      const lineTotalVnd = Math.round(qty * unitPriceVnd * (1 - discountPct / 100));
      lines.push({
        sku: prod.sku,
        productName: prod.name,
        unit: prod.unit || 'sp',
        qty,
        unitPriceVnd,
        discountPct,
        lineTotalVnd,
      });
    }

    if (lines.length === 0) {
      res.status(400).json({ error: 'Không có SKU hợp lệ nào trong danh mục ERP.' });
      return;
    }

    const subtotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
    const totalVnd = lines.reduce((s, l) => s + l.lineTotalVnd, 0);
    const discountVnd = Math.max(0, subtotalVnd - totalVnd);
    const now = new Date();
    const validUntilDate = new Date(now.getTime() + validDays * 86_400_000);
    const id = `qt_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
    const code = `BG-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const token = signQuoteId(id);

    const bankVault = (erpState.cashVaults || []).find((v) => v.branchType === 'bank_account');
    const bankCode = 'VCB';
    const accountNumber = String(bankVault?.bankAccountNo || '102866889999').replace(/\s+/g, '');
    const accountName = String(bankVault?.bankAccountHolder || 'ROAR COFFEE VIETNAM').toUpperCase();
    const defaultWh = (erpState.warehouses || [])[0];

    const record: B2bQuoteRecord = {
      id,
      code,
      token,
      customerName,
      customerPhone,
      customerEmail: customerEmail || undefined,
      deliveryAddress: deliveryAddress || undefined,
      warehouseId: defaultWh?.id || 'wh_default',
      warehouseName: defaultWh?.name || 'Kho Rang Xay Trung Tâm',
      lines,
      subtotalVnd,
      discountVnd,
      totalVnd,
      validUntil: validUntilDate.toISOString(),
      note: note || undefined,
      bankCode,
      accountNumber,
      accountName,
      vietQrUrl: buildVietQrImageUrl({
        bankCode,
        accountNumber,
        accountName,
        amountVnd: totalVnd,
        addInfo: `ROAR ${code}`,
      }),
      status: 'pending',
      createdBy: session.fullName || session.email || 'Sales ERP',
      createdAt: now.toISOString(),
    };

    const w3 = readWave3();
    w3.quotes.unshift(record);
    writeWave3(w3);

    const shareUrl = `${buildOrigin(req)}/bao-gia/${encodeURIComponent(token)}`;
    res.status(201).json({ ok: true, quote: { ...record, shareUrl } });
  });

  app.get('/api/public/quotes/:token', (req, res) => {
    if (!checkWave3Rate(req, 'quote_view', 40, 60_000)) {
      res.status(429).json({ error: 'Vui lòng thử lại sau ít phút.' });
      return;
    }
    const quoteId = verifyQuoteToken(req.params.token);
    if (!quoteId) {
      res.status(404).json({ error: 'Link báo giá không hợp lệ hoặc đã thay đổi.' });
      return;
    }
    const w3 = readWave3();
    const q = w3.quotes.find((item) => item.id === quoteId);
    if (!q) {
      res.status(404).json({ error: 'Không tìm thấy báo giá.' });
      return;
    }
    const expired = q.status === 'pending' && new Date(q.validUntil).getTime() < Date.now();
    res.json({
      ok: true,
      quote: {
        code: q.code,
        customerName: q.customerName,
        phoneMasked: maskPhone(q.customerPhone),
        deliveryAddress: q.deliveryAddress || '',
        lines: q.lines,
        subtotalVnd: q.subtotalVnd,
        discountVnd: q.discountVnd,
        totalVnd: q.totalVnd,
        validUntil: q.validUntil,
        note: q.note || '',
        bankCode: q.bankCode,
        accountNumber: q.accountNumber,
        accountName: q.accountName,
        vietQrUrl: q.vietQrUrl,
        status: expired ? 'expired' : q.status,
        acceptedOrderCode: q.acceptedOrderCode || null,
      },
    });
  });

  app.post('/api/public/quotes/:token/accept', (req, res) => {
    if (!checkWave3Rate(req, 'quote_accept', 10, 60_000)) {
      res.status(429).json({ error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau.' });
      return;
    }
    const quoteId = verifyQuoteToken(req.params.token);
    if (!quoteId) {
      res.status(404).json({ error: 'Link báo giá không hợp lệ.' });
      return;
    }
    const w3 = readWave3();
    const q = w3.quotes.find((item) => item.id === quoteId);
    if (!q) {
      res.status(404).json({ error: 'Không tìm thấy báo giá.' });
      return;
    }
    if (q.status === 'accepted') {
      res.json({ ok: true, alreadyAccepted: true, orderCode: q.acceptedOrderCode, message: 'Báo giá đã được chốt trước đó.' });
      return;
    }
    if (new Date(q.validUntil).getTime() < Date.now()) {
      res.status(400).json({ error: 'Báo giá đã hết hiệu lực. Vui lòng liên hệ kinh doanh ROAR COFFEE để nhận báo giá mới.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const newCode = `SO-QT-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const erpState = deps.loadHydratedErpState();
    const soLines: ErpSalesOrderLine[] = q.lines.map((l, idx) => ({
      id: `sol_qt_${idx}_${Date.now().toString(36)}`,
      sku: l.sku,
      productName: l.productName,
      unit: l.unit,
      qty: l.qty,
      bonusQty: 0,
      unitPriceVnd: l.unitPriceVnd,
      discountPct: l.discountPct,
      lineTotalVnd: l.lineTotalVnd,
    }));

    const newOrder: ErpSalesOrder = {
      id: `so_qt_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      code: newCode,
      customerName: q.customerName,
      customerPhone: q.customerPhone,
      deliveryAddress: cleanStr(req.body?.deliveryAddress, 240) || q.deliveryAddress,
      channel: 'fnb_b2b',
      warehouseId: q.warehouseId,
      warehouseName: q.warehouseName,
      paymentTerms: 'immediate',
      dueDate: nowIso.slice(0, 10),
      lines: soLines,
      subtotalVnd: q.subtotalVnd,
      discountVnd: q.discountVnd,
      totalVnd: q.totalVnd,
      status: 'confirmed',
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      salesRep: q.createdBy,
      note: `[Chốt từ báo giá ${q.code}] ${cleanStr(req.body?.note, 200)}`.trim(),
      createdAt: nowIso,
    };

    erpState.salesOrders = [newOrder, ...(erpState.salesOrders || [])].slice(0, 500);
    const act: ErpScheduledActivity = {
      id: `act_qt_${Date.now().toString(36)}`,
      module: 'sales_fmcg',
      recordId: newOrder.id,
      recordCode: newCode,
      activityType: 'todo',
      summary: `Khách đã chốt báo giá ${q.code} → Đơn ${newCode} (${q.totalVnd.toLocaleString('vi-VN')}đ) — chờ VietQR & xuất kho`,
      dueDate: nowIso.slice(0, 10),
      assigneeName: q.createdBy || 'Phòng Kinh doanh B2B',
      status: 'open',
      createdBy: 'B2B Quote Portal',
      createdAt: nowIso,
    };
    erpState.scheduledActivities = [
      act,
      ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : []),
    ].slice(0, 500);
    erpState.activityLogs = [
      {
        id: `log_qt_${Date.now().toString(36)}`,
        module: 'sales_fmcg' as const,
        recordCode: newCode,
        actorName: q.customerName,
        summary: `Khách hàng chốt trực tuyến báo giá ${q.code} → tạo đơn ${newCode}`,
        createdAt: nowIso,
      },
      ...(Array.isArray(erpState.activityLogs) ? erpState.activityLogs : []),
    ].slice(0, 400);
    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    q.status = 'accepted';
    q.acceptedOrderCode = newCode;
    q.acceptedAt = nowIso;
    writeWave3(w3);

    broadcastErpRealtimeEvent({
      type: 'order:web_to_erp',
      source: 'web',
      orderCode: newCode,
      salesOrderId: newOrder.id,
      status: 'confirmed',
      paymentStatus: 'unpaid',
      actor: q.customerName,
      summary: `Đã chốt báo giá ${q.code} → ${newCode}`,
    });

    res.status(201).json({
      ok: true,
      orderCode: newCode,
      vietQrUrl: buildVietQrImageUrl({
        bankCode: q.bankCode,
        accountNumber: q.accountNumber,
        accountName: q.accountName,
        amountVnd: q.totalVnd,
        addInfo: `ROAR ${newCode}`,
      }),
      message: `Đã chốt đơn ${newCode} thành công! Quý khách vui lòng quét mã VietQR để hoàn tất thanh toán.`,
    });
  });

  // =========================================================================
  // 3) RMA / SUPPORT / COMPLAINT TICKETS (Web -> ERP + SLA + Safe Image Proof)
  // =========================================================================
  app.post('/api/public/rma/tickets', (req, res) => {
    if (!checkWave3Rate(req, 'rma_create', 10, 60_000)) {
      res.status(429).json({ error: 'Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau ít phút.' });
      return;
    }
    const orderCode = cleanStr(req.body?.orderCode, 40).toUpperCase();
    const phone = normalizePhone(cleanStr(req.body?.phone, 24));
    const description = cleanStr(req.body?.description, 600);
    const reasonRaw = String(req.body?.reason || 'other');
    const reason: RmaTicketRecord['reason'] =
      reasonRaw === 'damaged' || reasonRaw === 'wrong_item' || reasonRaw === 'grind_change' || reasonRaw === 'quality'
        ? reasonRaw
        : 'other';

    if (!orderCode || phone.length < 4 || description.length < 6) {
      res.status(400).json({ error: 'Vui lòng nhập mã đơn hàng, SĐT đặt hàng và mô tả vấn đề (>= 6 ký tự).' });
      return;
    }

    const imageDataUrl = validateSafeImageDataUrl(req.body?.imageDataUrl);
    if (req.body?.imageDataUrl && !imageDataUrl) {
      res.status(400).json({ error: 'Ảnh đính kèm chỉ hỗ trợ JPG, PNG hoặc WebP tối đa 1.5 MB.' });
      return;
    }

    let orderSource: 'erp' | 'web' | null = null;
    let customerName = '';
    const erpState = deps.loadHydratedErpState();
    const so = (erpState.salesOrders || []).find((o) => o.code.toUpperCase() === orderCode);
    if (so && phoneMatches(so.customerPhone, phone)) {
      orderSource = 'erp';
      customerName = so.customerName;
    } else {
      try {
        const row = deps.roarDb
          .prepare('SELECT customer_name, customer_phone FROM orders WHERE UPPER(TRIM(order_number)) = ?')
          .get(orderCode) as { customer_name?: string; customer_phone?: string } | undefined;
        if (row && phoneMatches(String(row.customer_phone || ''), phone)) {
          orderSource = 'web';
          customerName = String(row.customer_name || 'Khách hàng');
        }
      } catch {
        // Ignore
      }
    }

    if (!orderSource) {
      res.status(404).json({ error: 'Không khớp mã đơn hàng và số điện thoại đã đặt.' });
      return;
    }

    const now = new Date();
    const code = `RMA-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const ticket: RmaTicketRecord = {
      id: `rma_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      code,
      orderCode,
      orderSource,
      customerName,
      phone,
      phoneMasked: maskPhone(phone),
      reason,
      description,
      imageDataUrl,
      status: 'open',
      slaDueAt: new Date(now.getTime() + 24 * 3_600_000).toISOString(),
      assignedTo: 'CSKH & Kiểm định chất lượng',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const w3 = readWave3();
    w3.rmaTickets.unshift(ticket);
    writeWave3(w3);

    const act: ErpScheduledActivity = {
      id: `act_rma_${Date.now().toString(36)}`,
      module: 'sales_fmcg',
      recordId: ticket.id,
      recordCode: code,
      activityType: 'call',
      summary: `[RMA ${code}] Hỗ trợ đơn ${orderCode} (${customerName}): ${description.slice(0, 90)}`,
      dueDate: now.toISOString().slice(0, 10),
      assigneeName: 'CSKH & Kiểm định chất lượng',
      status: 'open',
      createdBy: 'Customer Support Portal',
      createdAt: now.toISOString(),
    };
    erpState.scheduledActivities = [
      act,
      ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : []),
    ].slice(0, 500);
    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    broadcastErpRealtimeEvent({
      type: 'erp:state_updated',
      source: 'web',
      orderCode,
      actor: customerName,
      summary: `Yêu cầu đổi trả/hỗ trợ mới ${code} (đơn ${orderCode})`,
    });

    res.status(201).json({
      ok: true,
      ticket: {
        code: ticket.code,
        orderCode: ticket.orderCode,
        status: ticket.status,
        slaDueAt: ticket.slaDueAt,
      },
      message: `Đã tiếp nhận phiếu ${code}! ROAR COFFEE cam kết phản hồi trong vòng 24h.`,
    });
  });

  app.get('/api/public/rma/tickets/lookup', (req, res) => {
    if (!checkWave3Rate(req, 'rma_lookup', 30, 60_000)) {
      res.status(429).json({ error: 'Vui lòng thử lại sau.' });
      return;
    }
    const orderCode = cleanStr(req.query.orderCode, 40).toUpperCase();
    const phone = cleanStr(req.query.phone, 24);
    if (!orderCode || phone.replace(/\D/g, '').length < 4) {
      res.status(400).json({ error: 'Nhập mã đơn và tối thiểu 4 số cuối SĐT.' });
      return;
    }
    const w3 = readWave3();
    const list = w3.rmaTickets
      .filter((t) => t.orderCode.toUpperCase() === orderCode && phoneMatches(t.phone, phone))
      .map((t) => ({
        code: t.code,
        orderCode: t.orderCode,
        reason: t.reason,
        description: t.description,
        status: t.status,
        resolutionNote: t.resolutionNote || '',
        slaDueAt: t.slaDueAt,
        updatedAt: t.updatedAt,
      }));
    res.json({ ok: true, tickets: list });
  });

  app.get('/api/erp/ops3/rma/tickets', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    res.json({ ok: true, tickets: readWave3().rmaTickets });
  });

  app.patch('/api/erp/ops3/rma/tickets/:id', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const w3 = readWave3();
    const ticket = w3.rmaTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Không tìm thấy phiếu RMA.' });
      return;
    }
    const nextStatus = String(req.body?.status || ticket.status);
    if (
      nextStatus === 'open' ||
      nextStatus === 'reviewing' ||
      nextStatus === 'approved_replace' ||
      nextStatus === 'resolved' ||
      nextStatus === 'rejected'
    ) {
      ticket.status = nextStatus;
    }
    if (typeof req.body?.resolutionNote === 'string') {
      ticket.resolutionNote = cleanStr(req.body.resolutionNote, 400);
    }
    ticket.updatedAt = new Date().toISOString();
    writeWave3(w3);

    broadcastErpRealtimeEvent({
      type: 'order:erp_to_web',
      source: 'erp',
      orderCode: ticket.orderCode,
      actor: session.fullName || 'CSKH',
      summary: `Cập nhật phiếu ${ticket.code} → ${ticket.status}`,
    });

    res.json({ ok: true, ticket });
  });

  // =========================================================================
  // 4) RECURRING SUBSCRIPTIONS (SQLite coffee_subscriptions -> ERP Draft SO)
  // =========================================================================
  app.get('/api/erp/ops3/subscriptions/upcoming', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    try {
      const rows = deps.roarDb
        .prepare(
          `SELECT s.id, s.product_slug, s.product_name_vi, s.variant_label, s.grind_type,
                  s.quantity, s.frequency_days, s.unit_price_vnd, s.discount_pct,
                  s.status, s.shipping_address, s.next_delivery_date, s.total_deliveries,
                  u.full_name, u.phone, u.email
           FROM coffee_subscriptions s
           LEFT JOIN users u ON u.id = s.user_id
           WHERE s.status = 'active'
           ORDER BY s.next_delivery_date ASC
           LIMIT 50`
        )
        .all() as Array<Record<string, unknown>>;

      const items = rows.map((r) => ({
        id: Number(r.id),
        customerName: String(r.full_name || 'Khách định kỳ'),
        phoneMasked: maskPhone(String(r.phone || '')),
        productName: String(r.product_name_vi || r.product_slug || ''),
        variantLabel: String(r.variant_label || ''),
        grindType: String(r.grind_type || 'whole_bean'),
        quantity: Number(r.quantity || 1),
        frequencyDays: Number(r.frequency_days || 30),
        unitPriceVnd: Math.round(Number(r.unit_price_vnd || 0)),
        discountPct: Number(r.discount_pct || 0),
        shippingAddress: String(r.shipping_address || ''),
        nextDeliveryDate: String(r.next_delivery_date || ''),
        totalDeliveries: Number(r.total_deliveries || 0),
      }));
      res.json({ ok: true, subscriptions: items });
    } catch {
      res.json({ ok: true, subscriptions: [] });
    }
  });

  app.post('/api/erp/ops3/subscriptions/generate-draft-so', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const subId = Number(req.body?.subscriptionId || 0);
    if (!subId) {
      res.status(400).json({ error: 'Thiếu ID lịch giao định kỳ.' });
      return;
    }

    const row = deps.roarDb
      .prepare(
        `SELECT s.*, u.full_name, u.phone FROM coffee_subscriptions s
         LEFT JOIN users u ON u.id = s.user_id WHERE s.id = ?`
      )
      .get(subId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy lịch giao định kỳ.' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const defaultWh = (erpState.warehouses || [])[0];
    const qty = Math.max(1, Number(row.quantity || 1));
    const unitPriceVnd = Math.max(0, Math.round(Number(row.unit_price_vnd || 0)));
    const discountPct = Math.max(0, Math.min(50, Number(row.discount_pct || 0)));
    const subtotalVnd = qty * unitPriceVnd;
    const discountVnd = Math.round((subtotalVnd * discountPct) / 100);
    const totalVnd = subtotalVnd - discountVnd;
    const nowIso = new Date().toISOString();
    const newCode = `SO-SUB-${Date.now().toString(36).slice(-5).toUpperCase()}`;

    const newOrder: ErpSalesOrder = {
      id: `so_sub_${Date.now().toString(36)}`,
      code: newCode,
      customerName: String(row.full_name || 'Khách định kỳ'),
      customerPhone: String(row.phone || ''),
      deliveryAddress: String(row.shipping_address || ''),
      expectedDeliveryDate: String(row.next_delivery_date || nowIso.slice(0, 10)),
      channel: 'retail_store',
      warehouseId: defaultWh?.id || 'wh_default',
      warehouseName: defaultWh?.name || 'Kho Rang Xay Trung Tâm',
      paymentTerms: 'immediate',
      dueDate: String(row.next_delivery_date || nowIso.slice(0, 10)),
      lines: [
        {
          id: `sol_sub_${Date.now().toString(36)}`,
          sku: String(row.product_slug || 'SUB').toUpperCase(),
          productName: `${String(row.product_name_vi || 'Cà phê định kỳ')} (${String(row.variant_label || '')} · ${String(row.grind_type || '')})`,
          unit: 'gói',
          qty,
          bonusQty: 0,
          unitPriceVnd,
          discountPct,
          lineTotalVnd: totalVnd,
        },
      ],
      subtotalVnd,
      discountVnd,
      totalVnd,
      status: 'draft',
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      salesRep: 'Subscription Scheduler',
      note: `[Tự tạo từ lịch định kỳ #${subId}] Chu kỳ ${Number(row.frequency_days || 30)} ngày`,
      createdAt: nowIso,
    };

    erpState.salesOrders = [newOrder, ...(erpState.salesOrders || [])].slice(0, 500);
    const prepAct: ErpScheduledActivity = {
      id: `act_sub_${Date.now().toString(36)}`,
      module: 'mrp_qc',
      recordId: newOrder.id,
      recordCode: newCode,
      activityType: 'todo',
      summary: `Chuẩn bị rang & đóng gói định kỳ ${newCode} cho ${newOrder.customerName} (giao ${newOrder.expectedDeliveryDate})`,
      dueDate: newOrder.expectedDeliveryDate || nowIso.slice(0, 10),
      assigneeName: 'Xưởng Rang & Đóng gói',
      status: 'open',
      createdBy: session.fullName || 'ERP Scheduler',
      createdAt: nowIso,
    };
    erpState.scheduledActivities = [
      prepAct,
      ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : []),
    ].slice(0, 500);
    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);

    broadcastErpRealtimeEvent({
      type: 'order:web_to_erp',
      source: 'erp',
      orderCode: newCode,
      actor: session.fullName || 'Scheduler',
      summary: `Tạo đơn nháp định kỳ ${newCode} cho xưởng rang`,
    });

    res.status(201).json({ ok: true, orderCode: newCode, totalVnd });
  });

  // =========================================================================
  // 5) CUSTOMER 360° RFM & RETENTION RADAR
  // =========================================================================
  app.get('/api/erp/ops3/customers/360', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;

    const erpState = deps.loadHydratedErpState();
    const w3 = readWave3();
    const nowMs = Date.now();

    type Acc = {
      phone: string;
      name: string;
      channels: Set<string>;
      ordersCount: number;
      totalSpentVnd: number;
      openArVnd: number;
      openRmaCount: number;
      lastOrderMs: number;
      lastOrderCode: string;
    };
    const byPhone = new Map<string, Acc>();

    const touch = (rawPhone: string, name: string, channel: string, totalVnd: number, createdAt: string, code: string) => {
      const p = normalizePhone(rawPhone);
      if (!p || p.length < 6) return;
      const ts = new Date(createdAt || 0).getTime() || 0;
      const prev = byPhone.get(p) || {
        phone: p,
        name: name || 'Khách hàng',
        channels: new Set<string>(),
        ordersCount: 0,
        totalSpentVnd: 0,
        openArVnd: 0,
        openRmaCount: 0,
        lastOrderMs: 0,
        lastOrderCode: '',
      };
      if (name && (!prev.name || prev.name === 'Khách hàng')) prev.name = name;
      prev.channels.add(channel);
      prev.ordersCount += 1;
      prev.totalSpentVnd += Math.max(0, Math.round(totalVnd));
      if (ts >= prev.lastOrderMs) {
        prev.lastOrderMs = ts;
        prev.lastOrderCode = code;
      }
      byPhone.set(p, prev);
    };

    for (const o of erpState.salesOrders || []) {
      if (o.status === 'cancelled') continue;
      touch(o.customerPhone, o.customerName, 'ERP Sỉ', Number(o.totalVnd || 0), o.createdAt, o.code);
    }

    try {
      const webOrders = deps.roarDb
        .prepare("SELECT order_number, customer_name, customer_phone, total_vnd, created_at FROM orders WHERE LOWER(order_status) NOT LIKE '%cancel%' ORDER BY id DESC LIMIT 300")
        .all() as Array<Record<string, unknown>>;
      for (const w of webOrders) {
        touch(
          String(w.customer_phone || ''),
          String(w.customer_name || ''),
          'Web Lẻ',
          Number(w.total_vnd || 0),
          String(w.created_at || ''),
          String(w.order_number || '')
        );
      }
    } catch {
      // Ignore
    }

    // Attach AR debt by partner name match
    const arByName = new Map<string, number>();
    for (const d of erpState.debtEntries || []) {
      if (d.type === 'receivable' && d.status !== 'paid') {
        const key = String(d.partnerName || '').trim().toLowerCase();
        arByName.set(key, (arByName.get(key) || 0) + Number(d.remainingAmountVnd || 0));
      }
    }

    // Attach open RMA counts
    for (const t of w3.rmaTickets) {
      if (t.status === 'open' || t.status === 'reviewing') {
        const rec = byPhone.get(normalizePhone(t.phone));
        if (rec) rec.openRmaCount += 1;
      }
    }

    const profiles = Array.from(byPhone.values())
      .map((c) => {
        const daysSinceLast = c.lastOrderMs ? Math.max(0, Math.floor((nowMs - c.lastOrderMs) / 86_400_000)) : 999;
        const openArVnd = Math.round(arByName.get(c.name.trim().toLowerCase()) || 0);
        const segment =
          c.totalSpentVnd >= 10_000_000 || c.ordersCount >= 5
            ? 'VIP'
            : daysSinceLast >= 30
              ? 'Cần chăm sóc lại'
              : daysSinceLast <= 5
                ? 'Vừa mua (hỏi thăm)'
                : 'Ổn định';
        return {
          phoneMasked: maskPhone(c.phone),
          phoneKey: c.phone,
          name: c.name,
          channels: Array.from(c.channels),
          ordersCount: c.ordersCount,
          totalSpentVnd: c.totalSpentVnd,
          openArVnd,
          openRmaCount: c.openRmaCount,
          daysSinceLast,
          lastOrderCode: c.lastOrderCode,
          segment,
        };
      })
      .sort((a, b) => b.totalSpentVnd - a.totalSpentVnd)
      .slice(0, 60);

    res.json({ ok: true, profiles });
  });

  app.post('/api/erp/ops3/customers/360/remind', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const customerName = cleanStr(req.body?.customerName, 120);
    const reason = cleanStr(req.body?.reason, 200) || 'Hỏi thăm chất lượng & mời đặt lại định kỳ';
    const orderCode = cleanStr(req.body?.orderCode, 40) || 'CSKH-360';
    if (!customerName) {
      res.status(400).json({ error: 'Thiếu tên khách hàng.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const erpState = deps.loadHydratedErpState();
    const task: ErpScheduledActivity = {
      id: `act_360_${Date.now().toString(36)}`,
      module: 'marketing_crm_leads',
      recordId: orderCode,
      recordCode: orderCode,
      activityType: 'call',
      summary: `[CSKH 360°] Liên hệ ${customerName}: ${reason}`,
      dueDate: nowIso.slice(0, 10),
      assigneeName: session.fullName || 'CSKH & Kinh doanh',
      status: 'open',
      createdBy: session.fullName || 'Customer 360°',
      createdAt: nowIso,
    };
    erpState.scheduledActivities = [
      task,
      ...(Array.isArray(erpState.scheduledActivities) ? erpState.scheduledActivities : []),
    ].slice(0, 500);
    deps.writeJsonFile(deps.erpSuiteStateFile, erpState);
    res.status(201).json({ ok: true, task });
  });

  // =========================================================================
  // 6) CARRIER DISPATCH HUB (GHN / GHTK / ViettelPost -> Tracking synced to Web)
  // =========================================================================
  app.get('/api/erp/ops3/carriers/status', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    res.json({
      ok: true,
      config: getCarrierConfig(),
      dispatches: readWave3().carrierDispatches.slice(0, 50),
    });
  });

  app.post('/api/erp/ops3/carriers/dispatch', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const orderCode = cleanStr(req.body?.orderCode, 40).toUpperCase();
    const rawCarrier = String(req.body?.carrier || 'NoiBo');
    const carrier: CarrierDispatchRecord['carrier'] =
      rawCarrier === 'GHN' || rawCarrier === 'GHTK' || rawCarrier === 'ViettelPost' ? rawCarrier : 'NoiBo';
    const manualTracking = cleanStr(req.body?.trackingCode, 60).toUpperCase();
    const weightGrams = Math.max(100, Math.min(200_000, Math.round(Number(req.body?.weightGrams || 1000))));
    const note = cleanStr(req.body?.note, 200);

    if (!orderCode) {
      res.status(400).json({ error: 'Vui lòng chọn hoặc nhập mã đơn hàng cần đẩy vận đơn.' });
      return;
    }

    const erpState = deps.loadHydratedErpState();
    const so = (erpState.salesOrders || []).find((o) => o.code.toUpperCase() === orderCode);
    let recipientName = so?.customerName || 'Khách hàng';
    let recipientPhone = so?.customerPhone || '';
    let deliveryAddress = so?.deliveryAddress || '';
    let codVnd = so && so.paymentStatus !== 'paid' ? Math.round(Number(so.totalVnd || 0)) : 0;
    let foundErp = Boolean(so);
    let foundWeb = false;

    const trackingCode =
      manualTracking || `${carrier === 'ViettelPost' ? 'VTP' : carrier === 'NoiBo' ? 'ROAR' : carrier}-${Date.now().toString(36).slice(-6).toUpperCase()}`;

    if (so) {
      so.deliveryStatus = 'dispatched';
      if (so.status === 'draft') so.status = 'confirmed';
      so.shippingMethod = `${carrier} · ${trackingCode}`;
      deps.writeJsonFile(deps.erpSuiteStateFile, erpState);
    }

    try {
      const webRow = deps.roarDb
        .prepare('SELECT id, customer_name, customer_phone, shipping_address, total_vnd, payment_status FROM orders WHERE UPPER(TRIM(order_number)) = ?')
        .get(orderCode) as Record<string, unknown> | undefined;
      if (webRow) {
        foundWeb = true;
        if (!foundErp) {
          recipientName = String(webRow.customer_name || recipientName);
          recipientPhone = String(webRow.customer_phone || recipientPhone);
          deliveryAddress = String(webRow.shipping_address || deliveryAddress);
          codVnd = String(webRow.payment_status || '') === 'paid' ? 0 : Math.round(Number(webRow.total_vnd || 0));
        }
        deps.roarDb
          .prepare("UPDATE orders SET tracking_code = ?, order_status = CASE WHEN LOWER(order_status) IN ('pending','processing') THEN 'Shipping' ELSE order_status END, updated_at = datetime('now') WHERE id = ?")
          .run(trackingCode, webRow.id);
      }
    } catch {
      // Ignore schema differences
    }

    const record: CarrierDispatchRecord = {
      id: `ship_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      orderCode,
      orderSource: foundErp && foundWeb ? 'both' : foundErp ? 'erp' : 'web',
      carrier,
      trackingCode,
      providerMode: 'manual_label',
      recipientName,
      recipientPhoneMasked: maskPhone(recipientPhone),
      deliveryAddress,
      weightGrams,
      codVnd,
      status: 'dispatched',
      note: note || undefined,
      actorName: session.fullName || 'Warehouse',
      createdAt: new Date().toISOString(),
    };

    const w3 = readWave3();
    w3.carrierDispatches.unshift(record);
    writeWave3(w3);

    broadcastErpRealtimeEvent({
      type: 'order:erp_to_web',
      source: 'erp',
      orderCode,
      status: 'dispatched',
      actor: session.fullName || 'Warehouse',
      summary: `Đã tạo vận đơn ${carrier}: ${trackingCode} (đơn ${orderCode})`,
    });

    res.status(201).json({ ok: true, dispatch: record });
  });

  // =========================================================================
  // 7) SYNC RETRY QUEUE & HEALTH LEDGER
  // =========================================================================
  app.get('/api/erp/ops3/sync-queue', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const w3 = readWave3();
    res.json({
      ok: true,
      lastInventorySyncAt: w3.lastInventorySyncAt,
      queue: w3.syncRetryQueue.slice(0, 80),
      pendingCount: w3.syncRetryQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length,
    });
  });

  app.post('/api/erp/ops3/sync-queue/:id/retry', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const w3 = readWave3();
    const item = w3.syncRetryQueue.find((q) => q.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Không tìm thấy mục hàng đợi.' });
      return;
    }
    item.attempts += 1;
    item.status = 'resolved_manual';
    item.lastError = `Đã xác nhận xử lý lại bởi ${session.fullName || 'Manager'}`;
    item.updatedAt = new Date().toISOString();
    writeWave3(w3);
    res.json({ ok: true, item });
  });
}
