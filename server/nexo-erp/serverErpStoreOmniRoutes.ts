import crypto from 'crypto';
import type express from 'express';
import type {
  ErpAccountingPeriod,
  ErpActivityLog,
  ErpBankReconLine,
  ErpDeliveryOrder,
  ErpDeliveryOrderLine,
  ErpKdsTicket,
  ErpSopCheckItem,
  ErpSopChecklist,
  ErpStockMove,
  ErpStocktake,
  ErpStocktakeLine,
  ErpSubModuleId,
  ErpSuiteState,
  ErpVatInvoice,
  ErpPurchaseVatInvoice,
  ErpVatInvoiceLine,
  ErpVatSettlementRecord,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.ts';
import { deductStockFefo, hydrateSupplyChainState } from './serverErpSupplyChainRoutes.ts';
import { hydrateCashTreasuryState } from './serverErpCashRoutes.ts';
import { hydrateChainRetailState } from './serverErpChainRetailRoutes.ts';
import { hydrateChainFinanceState } from './serverErpChainFinanceRoutes.ts';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min = 0, max = 50_000_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function ymOffset(monthsBack: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - monthsBack);
  return d.toISOString().slice(0, 7);
}

function appendLog(
  state: ErpSuiteState,
  module: ErpSubModuleId,
  recordCode: string,
  actorName: string,
  summary: string
): void {
  const logs = Array.isArray(state.activityLogs) ? state.activityLogs : [];
  const entry: ErpActivityLog = {
    id: uid('act'),
    module,
    recordCode,
    actorName: actorName || 'Hệ thống NEXO',
    summary,
    createdAt: new Date().toISOString(),
  };
  state.activityLogs = [entry, ...logs].slice(0, 200);
}

function ensureGlAccount(
  state: ErpSuiteState,
  code: string,
  name: string,
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
): void {
  if (!state.glAccounts.some((a) => a.code === code)) {
    state.glAccounts.push({
      code,
      name,
      type,
      openingDebitVnd: 0,
      openingCreditVnd: 0,
    });
  }
}

export function isAccountingPeriodLocked(state: ErpSuiteState, dateOrPeriod: string): boolean {
  const ym = String(dateOrPeriod || todayStr()).slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(ym)) return false;
  const periods = Array.isArray(state.accountingPeriods) ? state.accountingPeriods : [];
  if (periods.some((p) => p.period === ym && p.status === 'locked')) return true;
  const closings = Array.isArray(state.periodClosings) ? state.periodClosings : [];
  return closings.some((c) => c.period === ym && c.lockedPeriod === true);
}

function buildSopTemplateItems(shiftType: ErpSopChecklist['shiftType']): ErpSopCheckItem[] {
  if (shiftType === 'food_safety') {
    return [
      { id: uid('sop'), label: 'Kiểm tra nhiệt độ tủ mát nguyên liệu (chuẩn 2°C – 5°C)', category: 'cold_chain', checked: false, readingValue: '3.8°C' },
      { id: uid('sop'), label: 'Kiểm tra nhiệt độ tủ đông kem/đá (chuẩn ≤ -18°C)', category: 'cold_chain', checked: false, readingValue: '-19.2°C' },
      { id: uid('sop'), label: 'Rà soát tem HSD nguyên liệu mở bao trong ngày (FEFO)', category: 'hygiene', checked: false },
      { id: uid('sop'), label: 'Vệ sinh vòi đánh sữa, họng máy pha Espresso & dụng cụ bar', category: 'hygiene', checked: false },
      { id: uid('sop'), label: 'Nhân viên mặc đồng phục, tạp dề, găng tay đúng chuẩn ATTP', category: 'hygiene', checked: false },
    ];
  }
  if (shiftType === 'close_shift') {
    return [
      { id: uid('sop'), label: 'Kiểm đếm tiền mặt chốt két cuối ca & lập phiếu nộp tiền', category: 'cash_pos', checked: false },
      { id: uid('sop'), label: 'Đối soát biên lai chuyển khoản VietQR / POS thẻ / Sàn giao hàng', category: 'cash_pos', checked: false },
      { id: uid('sop'), label: 'Ghi nhận phiếu hủy hàng/hao hụt nguyên liệu cuối ngày', category: 'closing', checked: false },
      { id: uid('sop'), label: 'Tắt máy pha, khóa van gas/nước, vệ sinh sàn & khóa kho lạnh', category: 'closing', checked: false },
    ];
  }
  return [
    { id: uid('sop'), label: 'Nhận bàn giao tiền lẻ đầu ca (Float) khớp sổ quỹ két', category: 'cash_pos', checked: false },
    { id: uid('sop'), label: 'Khởi động máy POS, máy in hóa đơn, máy in tem ly & KDS bếp', category: 'opening', checked: false },
    { id: uid('sop'), label: 'Kiểm tra nhiệt độ tủ mát trưng bày bánh & sữa tươi (2°C – 5°C)', category: 'cold_chain', checked: false, readingValue: '4.0°C' },
    { id: uid('sop'), label: 'Sắp xếp quầy trưng bày POSM, hàng cận date lên trước (FEFO)', category: 'opening', checked: false },
    { id: uid('sop'), label: 'Vệ sinh khu vực bàn khách, nhà vệ sinh & mùi hương cửa hàng', category: 'hygiene', checked: false },
  ];
}

export function getDefaultStoreOmniSlice(): Required<
  Pick<
    ErpSuiteState,
    'stocktakes' | 'sopChecklists' | 'deliveryOrders' | 'vatInvoices' | 'accountingPeriods'
  >
> {
  const today = todayStr();
  const nowIso = new Date().toISOString();
  const curYm = ymOffset(0);
  const prevYm = ymOffset(1);
  const prev2Ym = ymOffset(2);

  const stocktakes: ErpStocktake[] = [
    {
      id: 'st_001',
      code: 'KK-2026-001',
      date: today,
      warehouseId: 'wh_store_q1',
      warehouseName: 'Cửa hàng Bán lẻ Quận 1',
      status: 'counting',
      lines: [
        {
          lotId: 'lot_ara_q1',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g',
          lotCode: 'LOT-ARA-2603',
          expiryDate: '2027-02-15',
          unit: 'gói',
          systemQty: 38,
          countedQty: 37,
          diffQty: -1,
          unitCostVnd: 123_200,
          varianceVnd: -123_200,
        },
        {
          lotId: 'lot_matcha_q1',
          sku: 'NEXO-MAT-200',
          productName: 'Bột Matcha Uji Nhật Bản 200g',
          lotCode: 'LOT-MAT-2602',
          expiryDate: '2026-12-28',
          unit: 'hộp',
          systemQty: 14,
          countedQty: 14,
          diffQty: 0,
          unitCostVnd: 168_000,
          varianceVnd: 0,
        },
      ],
      totalShortageVnd: 123_200,
      totalSurplusVnd: 0,
      netVarianceVnd: -123_200,
      countedBy: 'Lê Hoàng Nam (CHT Quận 1)',
      note: 'Kiểm kê định kỳ tuần — thiếu 1 gói Arabica 500g trên kệ trưng bày.',
      createdAt: nowIso,
    },
  ];

  const sopChecklists: ErpSopChecklist[] = [
    {
      id: 'sop_cl_001',
      code: 'SOP-2026-001',
      date: today,
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thủ Đức',
      shiftType: 'food_safety',
      items: [
        { id: 'sopi_1', label: 'Kiểm tra nhiệt độ tủ mát nguyên liệu (chuẩn 2°C – 5°C)', category: 'cold_chain', checked: true, readingValue: '3.6°C' },
        { id: 'sopi_2', label: 'Kiểm tra nhiệt độ tủ đông kem/đá (chuẩn ≤ -18°C)', category: 'cold_chain', checked: true, readingValue: '-19.5°C' },
        { id: 'sopi_3', label: 'Rà soát tem HSD nguyên liệu mở bao trong ngày (FEFO)', category: 'hygiene', checked: true },
        { id: 'sopi_4', label: 'Vệ sinh vòi đánh sữa, họng máy pha Espresso & dụng cụ bar', category: 'hygiene', checked: true },
        { id: 'sopi_5', label: 'Nhân viên mặc đồng phục, tạp dề, găng tay đúng chuẩn ATTP', category: 'hygiene', checked: false, note: 'Đang bổ sung găng tay size M' },
      ],
      scorePct: 80,
      status: 'submitted',
      staffName: 'Phạm Thảo Vy (Quản lý ca F&B)',
      note: 'Tủ lạnh đạt chuẩn, đã tách lô sữa cận date lên kệ ưu tiên.',
      createdAt: nowIso,
    },
  ];

  const deliveryOrders: ErpDeliveryOrder[] = [
    {
      id: 'del_001',
      code: 'DLV-2026-001',
      channel: 'grabfood',
      externalOrderCode: 'GF-88241',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thủ Đức',
      customerName: 'Nguyễn Minh Quân',
      customerPhone: '0909 412 889',
      deliveryAddress: 'Vinhome Grand Park, Tòa S5.02, TP. Thủ Đức',
      driverName: 'Trần Văn Tài',
      driverPlate: '59X3-482.19',
      lines: [
        { sku: 'FNB-LATTE-M', itemName: 'Cà phê Latte Hạnh Nhân', qty: 2, unitPriceVnd: 59_000, modifiers: 'Ít đường 50% · Đá vừa' },
        { sku: 'FNB-CROIS', itemName: 'Bánh Croissant Bơ Pháp', qty: 2, unitPriceVnd: 42_000, modifiers: 'Hâm nóng' },
      ],
      grossTotalVnd: 202_000,
      commissionPct: 20,
      commissionFeeVnd: 40_400,
      netPayoutVnd: 161_600,
      status: 'new',
      createdAt: nowIso,
    },
    {
      id: 'del_002',
      code: 'DLV-2026-002',
      channel: 'shopeefood',
      externalOrderCode: 'SPF-51902',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thủ Đức',
      customerName: 'Võ Thị Hồng Nhung',
      customerPhone: '0938 221 704',
      deliveryAddress: '124 Võ Văn Ngân, P. Bình Thọ, TP. Thủ Đức',
      driverName: 'Lê Minh Khang',
      driverPlate: '59P2-910.44',
      lines: [
        { sku: 'FNB-MATCHA-L', itemName: 'Matcha Latte Kem Cheese', qty: 3, unitPriceVnd: 65_000, modifiers: 'Đường 70% · Kem cheese riêng' },
      ],
      grossTotalVnd: 195_000,
      commissionPct: 18,
      commissionFeeVnd: 35_100,
      netPayoutVnd: 159_900,
      status: 'preparing',
      kdsTicketCode: 'KDS-001',
      createdAt: nowIso,
    },
  ];

  const vatInvoices: ErpVatInvoice[] = [
    {
      id: 'vat_001',
      serialNo: '1C26TKO',
      invoiceNumber: '0000001',
      cqtCode: 'M1-26-NEXO-884129A0',
      issueDate: today,
      period: curYm,
      sourceDocCode: 'SO-2026-001',
      sourceType: 'sales_order',
      branchId: 'wh_dc_hcm',
      branchName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      buyerName: 'Công ty TNHH Chuỗi Café Sài Gòn',
      buyerTaxCode: '0315224891',
      buyerAddress: '88 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM',
      buyerEmail: 'ketoan@saigoncafe.vn',
      lines: [
        { sku: 'NEXO-ARA-500', description: 'Cà phê Arabica Đặc sản 500g', unit: 'gói', qty: 50, unitPriceVnd: 185_000, subtotalVnd: 9_250_000 },
        { sku: 'NEXO-SYR-750', description: 'Syrup Đường Đen Pha chế 750ml', unit: 'chai', qty: 30, unitPriceVnd: 120_000, subtotalVnd: 3_600_000 },
      ],
      subtotalVnd: 12_850_000,
      vatRatePct: 8,
      vatAmountVnd: 1_028_000,
      totalVnd: 13_878_000,
      status: 'issued',
      journalCode: 'BT-VAT-0001',
      issuedBy: 'Kế toán trưởng NEXO',
      createdAt: nowIso,
    },
  ];

  const accountingPeriods: ErpAccountingPeriod[] = [
    {
      id: 'per_prev2',
      period: prev2Ym,
      label: `Kỳ kế toán ${prev2Ym}`,
      status: 'locked',
      lockedBy: 'Kế toán trưởng NEXO',
      lockedAt: nowIso,
      note: 'Đã khóa sổ sau khi nộp tờ khai GTGT & đối chiếu tồn kho.',
    },
    {
      id: 'per_prev1',
      period: prevYm,
      label: `Kỳ kế toán ${prevYm}`,
      status: 'open',
      note: 'Đang rà soát đối soát sàn giao đồ ăn trước khi khóa sổ.',
    },
    {
      id: 'per_cur',
      period: curYm,
      label: `Kỳ kế toán ${curYm} (Hiện tại)`,
      status: 'open',
      note: 'Kỳ hoạt động hiện hành.',
    },
  ];

  return { stocktakes, sopChecklists, deliveryOrders, vatInvoices, accountingPeriods };
}

export function hydrateStoreOmniState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      stocktakes: Array.isArray(raw.stocktakes) ? raw.stocktakes : [],
      sopChecklists: Array.isArray(raw.sopChecklists) ? raw.sopChecklists : [],
      deliveryOrders: Array.isArray(raw.deliveryOrders) ? raw.deliveryOrders : [],
      vatInvoices: Array.isArray(raw.vatInvoices) ? raw.vatInvoices : [],
      accountingPeriods: Array.isArray(raw.accountingPeriods) ? raw.accountingPeriods : [],
    };
  }
  const defaults = getDefaultStoreOmniSlice();
  return {
    ...raw,
    stocktakes: Array.isArray(raw.stocktakes) && raw.stocktakes.length > 0 ? raw.stocktakes : defaults.stocktakes,
    sopChecklists: Array.isArray(raw.sopChecklists) && raw.sopChecklists.length > 0 ? raw.sopChecklists : defaults.sopChecklists,
    deliveryOrders: Array.isArray(raw.deliveryOrders) && raw.deliveryOrders.length > 0 ? raw.deliveryOrders : defaults.deliveryOrders,
    vatInvoices: Array.isArray(raw.vatInvoices) && raw.vatInvoices.length > 0 ? raw.vatInvoices : defaults.vatInvoices,
    accountingPeriods:
      Array.isArray(raw.accountingPeriods) && raw.accountingPeriods.length > 0
        ? raw.accountingPeriods
        : defaults.accountingPeriods,
  };
}

export function registerErpStoreOmniRoutes(app: express.Express, deps: ErpRouterDeps): void {
  const readFullState = (): ErpSuiteState => {
    const base = {
      ...getDefaultErpSuiteState(),
      ...deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, getDefaultErpSuiteState()),
    };
    return hydrateStoreOmniState(
      hydrateChainFinanceState(
        hydrateChainRetailState(hydrateCashTreasuryState(hydrateSupplyChainState(base)))
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // 1. STOCKTAKE / CYCLE COUNT (KIỂM KÊ KHO THỰC TẾ)
  // =========================================================================
  app.post('/api/erp/store-ops/stocktakes', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_store_q1';
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    if (!wh) {
      res.status(400).json({ error: 'Kho kiểm kê không hợp lệ.' });
      return;
    }

    const lots = (state.stockLots || []).filter((l) => l.warehouseId === warehouseId);
    const lines: ErpStocktakeLine[] = lots.map((l) => ({
      lotId: l.id,
      sku: l.sku,
      productName: l.productName,
      lotCode: l.lotNumber,
      expiryDate: l.expiryDate,
      unit: l.unit,
      systemQty: l.qtyOnHand,
      countedQty: l.qtyOnHand,
      diffQty: 0,
      unitCostVnd: l.unitCostVnd,
      varianceVnd: 0,
    }));

    const existing = state.stocktakes || [];
    const code = `KK-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Nhân viên kho';

    const created: ErpStocktake = {
      id: uid('st'),
      code,
      date: clampStr(body.date, 10) || todayStr(),
      warehouseId: wh.id,
      warehouseName: wh.name,
      status: 'counting',
      lines,
      totalShortageVnd: 0,
      totalSurplusVnd: 0,
      netVarianceVnd: 0,
      countedBy: actor,
      note: clampStr(body.note, 240) || `Kiểm kê thực tế toàn kho ${wh.name}`,
      createdAt: new Date().toISOString(),
    };

    state.stocktakes = [created, ...existing].slice(0, 120);
    appendLog(state, 'store_ops', code, actor, `Mở phiên kiểm kê kho ${wh.name} (${lines.length} lô hàng).`);
    saveFullState(state);
    res.json({ ok: true, stocktake: created, state });
  });

  app.patch('/api/erp/store-ops/stocktakes/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.stocktakes || [];
    const idx = list.findIndex((s) => s.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu kiểm kê.' });
      return;
    }
    const cur = list[idx];
    if (cur.status !== 'counting') {
      res.status(400).json({ error: 'Phiếu kiểm kê đã chốt hoặc đã hủy, không thể sửa số đếm.' });
      return;
    }

    const body = req.body ?? {};
    let nextLines = [...cur.lines];

    if (body.scanSku) {
      const q = clampStr(body.scanSku, 64).toLowerCase();
      const hitIdx = nextLines.findIndex(
        (l) => l.sku.toLowerCase() === q || l.lotCode.toLowerCase() === q
      );
      if (hitIdx < 0) {
        res.status(404).json({ error: `Không tìm thấy mã SKU/Lô "${q}" trong phiên kiểm kê này.` });
        return;
      }
      const line = nextLines[hitIdx];
      const nextCount = clampNum(line.countedQty + clampNum(body.delta ?? 1, -1000, 10000), 0, 1_000_000);
      const diffQty = nextCount - line.systemQty;
      nextLines[hitIdx] = {
        ...line,
        countedQty: nextCount,
        diffQty,
        varianceVnd: Math.round(diffQty * line.unitCostVnd),
      };
    } else if (body.lotId && body.countedQty !== undefined) {
      const lotId = clampStr(body.lotId, 64);
      const countedQty = clampNum(body.countedQty, 0, 1_000_000);
      nextLines = nextLines.map((line) => {
        if (line.lotId !== lotId) return line;
        const diffQty = countedQty - line.systemQty;
        return {
          ...line,
          countedQty,
          diffQty,
          varianceVnd: Math.round(diffQty * line.unitCostVnd),
        };
      });
    } else if (Array.isArray(body.updates)) {
      const map = new Map<string, number>();
      for (const u of body.updates) {
        if (u && typeof u.lotId === 'string') {
          map.set(u.lotId, clampNum(u.countedQty, 0, 1_000_000));
        }
      }
      nextLines = nextLines.map((line) => {
        if (!map.has(line.lotId)) return line;
        const countedQty = map.get(line.lotId)!;
        const diffQty = countedQty - line.systemQty;
        return {
          ...line,
          countedQty,
          diffQty,
          varianceVnd: Math.round(diffQty * line.unitCostVnd),
        };
      });
    }

    let totalShortageVnd = 0;
    let totalSurplusVnd = 0;
    for (const l of nextLines) {
      if (l.varianceVnd < 0) totalShortageVnd += Math.abs(l.varianceVnd);
      else if (l.varianceVnd > 0) totalSurplusVnd += l.varianceVnd;
    }

    const updated: ErpStocktake = {
      ...cur,
      lines: nextLines,
      totalShortageVnd,
      totalSurplusVnd,
      netVarianceVnd: totalSurplusVnd - totalShortageVnd,
      note: body.note !== undefined ? clampStr(body.note, 240) : cur.note,
    };

    state.stocktakes = list.map((s, i) => (i === idx ? updated : s));
    saveFullState(state);
    res.json({ ok: true, stocktake: updated, state });
  });

  app.post('/api/erp/store-ops/stocktakes/:id/approve', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.stocktakes || [];
    const idx = list.findIndex((s) => s.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu kiểm kê.' });
      return;
    }
    const cur = list[idx];
    if (cur.status !== 'counting') {
      res.status(400).json({ error: 'Phiếu kiểm kê không còn ở trạng thái đang đếm.' });
      return;
    }
    if (isAccountingPeriodLocked(state, cur.date)) {
      res.status(423).json({
        error: `Kỳ kế toán ${cur.date.slice(0, 7)} đã bị khóa sổ. Vui lòng mở khóa kỳ kế toán trước khi chốt kiểm kê.`,
      });
      return;
    }

    const actor = session.payload.fullName || 'Quản lý chuỗi';
    const nowIso = new Date().toISOString();
    const moves: ErpStockMove[] = [...(state.stockMoves || [])];

    // Apply stock lot adjustments
    state.stockLots = (state.stockLots || []).map((lot) => {
      const line = cur.lines.find((l) => l.lotId === lot.id);
      if (!line || line.diffQty === 0) return lot;
      const isSurplus = line.diffQty > 0;
      moves.unshift({
        id: uid('mv'),
        code: `${isSurplus ? 'DCN' : 'DCX'}-${String(moves.length + 1).padStart(4, '0')}`,
        date: cur.date,
        type: 'adjustment',
        warehouseId: cur.warehouseId,
        warehouseName: cur.warehouseName,
        sku: lot.sku,
        productName: lot.productName,
        unit: lot.unit,
        lotNumber: lot.lotNumber,
        expiryDate: lot.expiryDate,
        qtyIn: isSurplus ? line.diffQty : 0,
        qtyOut: isSurplus ? 0 : Math.abs(line.diffQty),
        unitCostVnd: lot.unitCostVnd,
        totalCostVnd: Math.abs(line.varianceVnd),
        referenceCode: cur.code,
        partnerName: 'Điều chỉnh cân bằng kiểm kê kho',
        actorName: actor,
        note: `Kiểm kê ${cur.code}: sổ sách ${line.systemQty} -> thực tế ${line.countedQty}`,
        createdAt: nowIso,
      });
      return { ...lot, qtyOnHand: line.countedQty, updatedAt: nowIso };
    });
    state.stockMoves = moves.slice(0, 500);

    // Post Double-Entry GL for variance (1381 shortage / 3381 surplus)
    let journalCode: string | undefined;
    if (cur.totalShortageVnd > 0 || cur.totalSurplusVnd > 0) {
      journalCode = `BT-KK-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      const jeLines = [];
      if (cur.totalShortageVnd > 0) {
        ensureGlAccount(state, '1381', 'Tài sản thiếu chờ xử lý (Kiểm kê)', 'asset');
        jeLines.push(
          { accountCode: '1381', accountName: 'Tài sản thiếu chờ xử lý (Kiểm kê)', debitVnd: cur.totalShortageVnd, creditVnd: 0 },
          { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: cur.totalShortageVnd }
        );
      }
      if (cur.totalSurplusVnd > 0) {
        ensureGlAccount(state, '3381', 'Tài sản thừa chờ giải quyết (Kiểm kê)', 'liability');
        jeLines.push(
          { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: cur.totalSurplusVnd, creditVnd: 0 },
          { accountCode: '3381', accountName: 'Tài sản thừa chờ giải quyết (Kiểm kê)', debitVnd: 0, creditVnd: cur.totalSurplusVnd }
        );
      }
      state.journalEntries = [
        {
          id: uid('je'),
          code: journalCode,
          date: cur.date,
          reference: cur.code,
          source: 'manual' as const,
          description: `Cân bằng chênh lệch kiểm kê ${cur.code} — ${cur.warehouseName}`,
          lines: jeLines,
          totalVnd: cur.totalShortageVnd + cur.totalSurplusVnd,
          createdBy: actor,
          createdAt: nowIso,
        },
        ...state.journalEntries,
      ].slice(0, 500);
    }

    const approved: ErpStocktake = {
      ...cur,
      status: 'approved',
      approvedBy: actor,
      approvedAt: nowIso,
      journalCode,
    };
    state.stocktakes = list.map((s, i) => (i === idx ? approved : s));
    appendLog(
      state,
      'store_ops',
      cur.code,
      actor,
      `Duyệt chốt kiểm kê ${cur.warehouseName} (Thiếu: ${cur.totalShortageVnd.toLocaleString('vi-VN')}đ, Thừa: ${cur.totalSurplusVnd.toLocaleString('vi-VN')}đ).`
    );
    saveFullState(state);
    res.json({ ok: true, stocktake: approved, state });
  });

  // =========================================================================
  // 2. STORE SOP SHIFT CHECKLISTS (MỞ CA / ĐÓNG CA / ATTP)
  // =========================================================================
  app.post('/api/erp/store-ops/sop-checklists', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const branchId = clampStr(body.branchId, 48) || 'wh_fnb_td';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const shiftType: ErpSopChecklist['shiftType'] =
      body.shiftType === 'food_safety' || body.shiftType === 'close_shift'
        ? body.shiftType
        : 'open_shift';
    const items = buildSopTemplateItems(shiftType);
    const list = state.sopChecklists || [];
    const code = `SOP-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Cửa hàng trưởng';

    const created: ErpSopChecklist = {
      id: uid('sop_cl'),
      code,
      date: todayStr(),
      branchId,
      branchName: wh?.name || 'Chi nhánh F&B Thủ Đức',
      shiftType,
      items,
      scorePct: 0,
      status: 'in_progress',
      staffName: actor,
      note: clampStr(body.note, 240),
      createdAt: new Date().toISOString(),
    };
    state.sopChecklists = [created, ...list].slice(0, 150);
    appendLog(state, 'store_ops', code, actor, `Tạo checklist SOP (${shiftType}) tại ${created.branchName}.`);
    saveFullState(state);
    res.json({ ok: true, checklist: created, state });
  });

  app.patch('/api/erp/store-ops/sop-checklists/:id', (req, res) => {
    const body = req.body ?? {};
    const isVerify = body.action === 'verify';
    const session = isVerify
      ? deps.requireManagerSession(req, res)
      : deps.requireMemberSession(req, res);
    if (!session) return;

    const state = readFullState();
    const list = state.sopChecklists || [];
    const idx = list.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy bảng checklist SOP.' });
      return;
    }
    const cur = list[idx];
    const actor = session.payload.fullName || 'Nhân viên';

    let nextItems = cur.items;
    if (body.action === 'toggle_item' && body.itemId) {
      nextItems = cur.items.map((it) =>
        it.id === body.itemId
          ? {
              ...it,
              checked: !it.checked,
              readingValue: body.readingValue !== undefined ? clampStr(body.readingValue, 40) : it.readingValue,
              note: body.itemNote !== undefined ? clampStr(body.itemNote, 160) : it.note,
            }
          : it
      );
    } else if (body.action === 'update_reading' && body.itemId) {
      nextItems = cur.items.map((it) =>
        it.id === body.itemId
          ? { ...it, readingValue: clampStr(body.readingValue, 40), note: clampStr(body.itemNote, 160) }
          : it
      );
    }

    const doneCount = nextItems.filter((it) => it.checked).length;
    const scorePct = nextItems.length > 0 ? Math.round((doneCount / nextItems.length) * 100) : 0;

    let nextStatus = cur.status;
    let verifiedBy = cur.verifiedBy;
    let verifiedAt = cur.verifiedAt;
    if (body.action === 'submit') nextStatus = 'submitted';
    if (isVerify) {
      nextStatus = 'verified';
      verifiedBy = actor;
      verifiedAt = new Date().toISOString();
    }

    const updated: ErpSopChecklist = {
      ...cur,
      items: nextItems,
      scorePct,
      status: nextStatus,
      verifiedBy,
      verifiedAt,
      note: body.note !== undefined ? clampStr(body.note, 240) : cur.note,
    };
    state.sopChecklists = list.map((c, i) => (i === idx ? updated : c));
    if (body.action === 'submit' || isVerify) {
      appendLog(
        state,
        'store_ops',
        cur.code,
        actor,
        `${isVerify ? 'Xác nhận nghiệm thu' : 'Nộp'} checklist SOP ${cur.branchName} — Đạt ${scorePct}%.`
      );
    }
    saveFullState(state);
    res.json({ ok: true, checklist: updated, state });
  });

  // =========================================================================
  // 3. TABLE QR SELF-ORDERING -> PUSH DIRECTLY TO KDS & RESTAURANT TABLE
  // =========================================================================
  app.post('/api/erp/omni/table-order', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const tableId = clampStr(body.tableId, 48);
    const branchId = clampStr(body.branchId, 48) || 'wh_fnb_td';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const table = state.restaurantTables.find((t) => t.id === tableId);
    const tableLabel = table ? `${table.name} (${table.zone})` : clampStr(body.tableLabel, 60) || 'Bàn QR-01';

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items = rawItems
      .map((it: Record<string, unknown>) => ({
        id: uid('kdi'),
        recipeId: clampStr(it.recipeId, 48) || undefined,
        dishName: clampStr(it.dishName, 120),
        qty: clampNum(it.qty, 1, 50),
        unitPriceVnd: clampNum(it.unitPriceVnd, 0, 50_000_000),
        modifiers: clampStr(it.modifiers, 120),
        done: false,
      }))
      .filter((it: { dishName: string }) => it.dishName.length > 0);

    if (items.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 món để gửi vào Bếp KDS.' });
      return;
    }

    const totalVnd = items.reduce(
      (s: number, it: { qty: number; unitPriceVnd: number }) => s + it.qty * it.unitPriceVnd,
      0
    );
    const kdsList = state.kdsTickets || [];
    const code = `QR-${String(kdsList.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Khách đặt QR tại bàn';

    const stationVal: 'hot_kitchen' | 'bar' | 'bakery' =
      body.station === 'hot_kitchen' || body.station === 'bakery' ? body.station : 'bar';
    const nowIso = new Date().toISOString();

    const ticket: ErpKdsTicket = {
      id: uid('kds'),
      code,
      branchId,
      branchName: wh?.name || 'Chi nhánh F&B Thủ Đức',
      tableLabel: `${tableLabel} [QR]`,
      channel: 'dine_in',
      status: 'queued',
      items: items.map((it: { id: string; recipeId?: string; dishName: string; qty: number; unitPriceVnd: number; modifiers: string; done: boolean }) => ({
        id: it.id,
        name: it.dishName,
        qty: it.qty,
        unitPriceVnd: it.unitPriceVnd,
        note: it.modifiers || undefined,
        station: stationVal,
        done: false,
      })),
      totalVnd,
      paymentStatus: 'unpaid',
      createdBy: actor,
      createdAt: nowIso,
    };

    state.kdsTickets = [ticket, ...kdsList].slice(0, 200);
    if (table) {
      state.restaurantTables = state.restaurantTables.map((t) =>
        t.id === table.id
          ? {
              ...t,
              status: 'occupied',
              openedAt: t.openedAt || nowIso,
              items: [
                ...(t.items || []),
                ...items.map((it: { dishName: string; qty: number; unitPriceVnd: number; modifiers: string }) => ({
                  id: uid('ti'),
                  name: it.dishName,
                  qty: it.qty,
                  unitPriceVnd: it.unitPriceVnd,
                  kitchenSent: true,
                  note: it.modifiers || undefined,
                })),
              ],
            }
          : t
      );
    }

    appendLog(
      state,
      'omnichannel_tax',
      code,
      actor,
      `Đặt món QR tại ${tableLabel} (${items.length} món, ${totalVnd.toLocaleString('vi-VN')}đ) → đẩy thẳng Bếp KDS.`
    );
    saveFullState(state);
    res.json({ ok: true, ticket, state });
  });

  // =========================================================================
  // 4. DELIVERY HUB (GRABFOOD / SHOPEEFOOD / BEFOOD / WEB)
  // =========================================================================
  app.post('/api/erp/omni/delivery-orders', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const channel: ErpDeliveryOrder['channel'] =
      body.channel === 'shopeefood' || body.channel === 'befood' || body.channel === 'web_app'
        ? body.channel
        : 'grabfood';
    const branchId = clampStr(body.branchId, 48) || 'wh_fnb_td';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const defaultComm = channel === 'grabfood' ? 20 : channel === 'shopeefood' ? 18 : channel === 'befood' ? 17 : 0;
    const commissionPct = clampNum(body.commissionPct ?? defaultComm, 0, 45);

    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    const lines: ErpDeliveryOrderLine[] = rawLines
      .map((l: Record<string, unknown>) => ({
        sku: clampStr(l.sku, 40) || 'FNB-LATTE-M',
        itemName: clampStr(l.itemName, 120),
        qty: clampNum(l.qty, 1, 100),
        unitPriceVnd: clampNum(l.unitPriceVnd, 0, 50_000_000),
        modifiers: clampStr(l.modifiers, 120),
      }))
      .filter((l: ErpDeliveryOrderLine) => l.itemName.length > 0);

    if (lines.length === 0) {
      res.status(400).json({ error: 'Đơn giao hàng cần có ít nhất 1 sản phẩm/món.' });
      return;
    }

    const grossTotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
    const commissionFeeVnd = Math.round((grossTotalVnd * commissionPct) / 100);
    const netPayoutVnd = grossTotalVnd - commissionFeeVnd;
    const list = state.deliveryOrders || [];
    const code = `DLV-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const extCode =
      clampStr(body.externalOrderCode, 32) ||
      `${channel.slice(0, 2).toUpperCase()}-${Math.floor(10000 + Math.random() * 89999)}`;
    const actor = session.payload.fullName || 'Thu ngân Đa kênh';

    let kdsTicketCode: string | undefined;
    const autoPushKds = body.autoPushKds !== false;
    if (autoPushKds) {
      const kdsList = state.kdsTickets || [];
      kdsTicketCode = `KDS-${String(kdsList.length + 1).padStart(3, '0')}`;
      state.kdsTickets = [
        {
          id: uid('kds'),
          code: kdsTicketCode,
          branchId,
          branchName: wh?.name || 'Chi nhánh F&B Thủ Đức',
          tableLabel: `${channel.toUpperCase()} #${extCode}`,
          channel: 'delivery' as const,
          status: 'queued' as const,
          items: lines.map((l) => ({
            id: uid('kdi'),
            name: l.itemName,
            qty: l.qty,
            unitPriceVnd: l.unitPriceVnd,
            note: l.modifiers || undefined,
            station: 'bar' as const,
            done: false,
          })),
          totalVnd: grossTotalVnd,
          paidSplitBankVnd: grossTotalVnd,
          paymentStatus: 'paid' as const,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...kdsList,
      ].slice(0, 200);
    }

    const created: ErpDeliveryOrder = {
      id: uid('del'),
      code,
      channel,
      externalOrderCode: extCode,
      branchId,
      branchName: wh?.name || 'Chi nhánh F&B Thủ Đức',
      customerName: clampStr(body.customerName, 100) || 'Khách đặt giao hàng',
      customerPhone: clampStr(body.customerPhone, 32) || '0900 000 000',
      deliveryAddress: clampStr(body.deliveryAddress, 200) || 'Giao tận nơi nội thành TP.HCM',
      driverName: clampStr(body.driverName, 80) || undefined,
      driverPlate: clampStr(body.driverPlate, 24) || undefined,
      lines,
      grossTotalVnd,
      commissionPct,
      commissionFeeVnd,
      netPayoutVnd,
      status: autoPushKds ? 'preparing' : 'new',
      kdsTicketCode,
      createdAt: new Date().toISOString(),
    };

    state.deliveryOrders = [created, ...list].slice(0, 250);
    appendLog(
      state,
      'omnichannel_tax',
      code,
      actor,
      `Tiếp nhận đơn ${channel.toUpperCase()} #${extCode} (${grossTotalVnd.toLocaleString('vi-VN')}đ, hoa hồng ${commissionPct}%).`
    );
    saveFullState(state);
    res.json({ ok: true, deliveryOrder: created, state });
  });

  app.patch('/api/erp/omni/delivery-orders/:id/status', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.deliveryOrders || [];
    const idx = list.findIndex((o) => o.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy đơn giao hàng.' });
      return;
    }
    const cur = list[idx];
    const nextStatus = clampStr(req.body?.status, 24) as ErpDeliveryOrder['status'];
    if (!['new', 'preparing', 'driver_pickup', 'completed', 'cancelled'].includes(nextStatus)) {
      res.status(400).json({ error: 'Trạng thái đơn giao hàng không hợp lệ.' });
      return;
    }
    const actor = session.payload.fullName || 'Nhân viên vận hành';
    let kdsTicketCode = cur.kdsTicketCode;
    let reconCode = cur.reconCode;

    // Push to KDS if moving to preparing without ticket
    if (nextStatus === 'preparing' && !kdsTicketCode) {
      const kdsList = state.kdsTickets || [];
      kdsTicketCode = `KDS-${String(kdsList.length + 1).padStart(3, '0')}`;
      state.kdsTickets = [
        {
          id: uid('kds'),
          code: kdsTicketCode,
          branchId: cur.branchId,
          branchName: cur.branchName,
          tableLabel: `${cur.channel.toUpperCase()} #${cur.externalOrderCode}`,
          channel: 'delivery' as const,
          status: 'preparing' as const,
          items: cur.lines.map((l) => ({
            id: uid('kdi'),
            name: l.itemName,
            qty: l.qty,
            unitPriceVnd: l.unitPriceVnd,
            note: l.modifiers || undefined,
            station: 'bar' as const,
            done: false,
          })),
          totalVnd: cur.grossTotalVnd,
          paidSplitBankVnd: cur.grossTotalVnd,
          paymentStatus: 'paid' as const,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...kdsList,
      ].slice(0, 200);
    }

    // On completion: deduct FEFO stock + auto-create Bank/Platform Payout Reconciliation line
    if (nextStatus === 'completed' && cur.status !== 'completed') {
      for (const l of cur.lines) {
        deductStockFefo(state, {
          warehouseId: cur.branchId,
          sku: l.sku,
          qtyToDeduct: l.qty,
          moveType: 'out_pos_fnb',
          referenceCode: cur.code,
          partnerName: `${cur.channel.toUpperCase()} - ${cur.customerName}`,
          actorName: actor,
          note: `Xuất bán giao hàng ${l.itemName}`,
        });
      }
      if (!reconCode) {
        const recons = state.bankReconciliations || [];
        reconCode = `DS-${new Date().getFullYear()}-${String(recons.length + 1).padStart(3, '0')}`;
        const reconLine: ErpBankReconLine = {
          id: uid('rc'),
          code: reconCode,
          date: todayStr(),
          sourceChannel:
            cur.channel === 'grabfood'
              ? 'grabfood'
              : cur.channel === 'shopeefood'
                ? 'shopeefood'
                : 'vietqr',
          branchId: cur.branchId,
          branchName: cur.branchName,
          referenceText: `Đối soát tự động đơn ${cur.channel.toUpperCase()} #${cur.externalOrderCode} (${cur.code})`,
          grossAmountVnd: cur.grossTotalVnd,
          platformFeeVnd: cur.commissionFeeVnd,
          netAmountVnd: cur.netPayoutVnd,
          status: 'unmatched',
          createdAt: new Date().toISOString(),
        };
        state.bankReconciliations = [reconLine, ...recons].slice(0, 250);
      }
    }

    const updated: ErpDeliveryOrder = {
      ...cur,
      status: nextStatus,
      kdsTicketCode,
      reconCode,
      driverName: req.body?.driverName ? clampStr(req.body.driverName, 80) : cur.driverName,
      driverPlate: req.body?.driverPlate ? clampStr(req.body.driverPlate, 24) : cur.driverPlate,
      completedAt: nextStatus === 'completed' ? new Date().toISOString() : cur.completedAt,
    };

    state.deliveryOrders = list.map((o, i) => (i === idx ? updated : o));
    appendLog(
      state,
      'omnichannel_tax',
      cur.code,
      actor,
      `Cập nhật đơn ${cur.channel.toUpperCase()} #${cur.externalOrderCode} → ${nextStatus}${reconCode ? ` (sinh đối soát ${reconCode})` : ''}.`
    );
    saveFullState(state);
    res.json({ ok: true, deliveryOrder: updated, state });
  });

  // =========================================================================
  // 5. ELECTRONIC VAT INVOICE (HÓA ĐƠN ĐIỆN TỬ VAT & THUẾ GTGT 1331/3331)
  // =========================================================================
  app.post('/api/erp/omni/vat-invoices', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const issueDate = clampStr(body.issueDate, 10) || todayStr();
    if (isAccountingPeriodLocked(state, issueDate)) {
      res.status(423).json({
        error: `Kỳ kế toán ${issueDate.slice(0, 7)} đã bị khóa sổ. Không thể phát hành hóa đơn VAT vào kỳ đã khóa.`,
      });
      return;
    }

    const vatRateRaw = Number(body.vatRatePct);
    const vatRatePct: 0 | 5 | 8 | 10 =
      vatRateRaw === 0 || vatRateRaw === 5 || vatRateRaw === 8 || vatRateRaw === 10 ? vatRateRaw : 8;

    const branchId = clampStr(body.branchId, 48) || 'wh_dc_hcm';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const buyerName = clampStr(body.buyerName, 140);
    const buyerTaxCode = clampStr(body.buyerTaxCode, 24);
    const buyerAddress = clampStr(body.buyerAddress, 220) || 'TP. Hồ Chí Minh';

    if (!buyerName || !buyerTaxCode) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ Tên đơn vị mua hàng và Mã số thuế (MST).' });
      return;
    }

    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    const lines: ErpVatInvoiceLine[] = rawLines
      .map((l: Record<string, unknown>) => {
        const qty = clampNum(l.qty, 1, 100_000);
        const unitPriceVnd = clampNum(l.unitPriceVnd, 0, 50_000_000_000);
        return {
          sku: clampStr(l.sku, 40) || 'DV-NEXO',
          description: clampStr(l.description, 160),
          unit: clampStr(l.unit, 24) || 'sp',
          qty,
          unitPriceVnd,
          subtotalVnd: Math.round(qty * unitPriceVnd),
        };
      })
      .filter((l: ErpVatInvoiceLine) => l.description.length > 0 && l.subtotalVnd > 0);

    if (lines.length === 0) {
      res.status(400).json({ error: 'Hóa đơn VAT cần ít nhất 1 dòng hàng hóa/dịch vụ có thành tiền > 0.' });
      return;
    }

    const subtotalVnd = lines.reduce((s, l) => s + l.subtotalVnd, 0);
    const vatAmountVnd = Math.round((subtotalVnd * vatRatePct) / 100);
    const totalVnd = subtotalVnd + vatAmountVnd;

    const existing = state.vatInvoices || [];
    const serialNo = '1C26TKO';
    const invoiceNumber = String(existing.length + 1).padStart(7, '0');
    const cqtCode = `M1-26-NEXO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const actor = session.payload.fullName || 'Kế toán Thuế';

    // Post VAT Output Tax Journal Entry (Nợ 131 / Có 3331)
    let journalCode: string | undefined;
    if (vatAmountVnd > 0) {
      journalCode = `BT-VAT-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      ensureGlAccount(state, '3331', 'Thuế GTGT đầu ra phải nộp', 'liability');
      ensureGlAccount(state, '131', 'Phải thu khách hàng', 'asset');
      state.journalEntries = [
        {
          id: uid('je'),
          code: journalCode,
          date: issueDate,
          reference: `${serialNo}-${invoiceNumber}`,
          source: 'sales' as const,
          description: `Ghi nhận thuế GTGT đầu ra ${vatRatePct}% — HĐĐT ${serialNo}/${invoiceNumber} (${buyerName})`,
          lines: [
            { accountCode: '131', accountName: 'Phải thu khách hàng', debitVnd: vatAmountVnd, creditVnd: 0 },
            { accountCode: '3331', accountName: 'Thuế GTGT đầu ra phải nộp', debitVnd: 0, creditVnd: vatAmountVnd },
          ],
          totalVnd: vatAmountVnd,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...state.journalEntries,
      ].slice(0, 500);
    }

    const inv: ErpVatInvoice = {
      id: uid('vat'),
      serialNo,
      invoiceNumber,
      cqtCode,
      issueDate,
      period: issueDate.slice(0, 7),
      sourceDocCode: clampStr(body.sourceDocCode, 40) || undefined,
      sourceType:
        body.sourceType === 'sales_order' || body.sourceType === 'retail_pos'
          ? body.sourceType
          : 'manual',
      branchId,
      branchName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
      buyerName,
      buyerTaxCode,
      buyerAddress,
      buyerEmail: clampStr(body.buyerEmail, 120) || undefined,
      lines,
      subtotalVnd,
      vatRatePct,
      vatAmountVnd,
      totalVnd,
      status: 'issued',
      journalCode,
      issuedBy: actor,
      createdAt: new Date().toISOString(),
    };

    state.vatInvoices = [inv, ...existing].slice(0, 300);
    appendLog(
      state,
      'omnichannel_tax',
      `${serialNo}-${invoiceNumber}`,
      actor,
      `Phát hành HĐĐT VAT ${vatRatePct}% cho ${buyerName} (MST ${buyerTaxCode}) — Tổng ${totalVnd.toLocaleString('vi-VN')}đ.`
    );
    saveFullState(state);
    res.json({ ok: true, vatInvoice: inv, state });
  });

  app.post('/api/erp/omni/vat-invoices/:id/cancel', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.vatInvoices || [];
    const idx = list.findIndex((v) => v.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy hóa đơn VAT.' });
      return;
    }
    const cur = list[idx];
    if (cur.status === 'cancelled') {
      res.status(400).json({ error: 'Hóa đơn này đã bị hủy trước đó.' });
      return;
    }
    if (isAccountingPeriodLocked(state, cur.issueDate)) {
      res.status(423).json({
        error: `Kỳ kế toán ${cur.period} đã bị khóa sổ. Không thể hủy hóa đơn thuộc kỳ đã khóa.`,
      });
      return;
    }
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const updated: ErpVatInvoice = { ...cur, status: 'cancelled' };
    state.vatInvoices = list.map((v, i) => (i === idx ? updated : v));
    appendLog(state, 'omnichannel_tax', `${cur.serialNo}-${cur.invoiceNumber}`, actor, `Hủy hóa đơn điện tử VAT cho ${cur.buyerName}.`);
    saveFullState(state);
    res.json({ ok: true, vatInvoice: updated, state });
  });

  // =========================================================================
  app.post('/api/erp/omni/purchase-vat-invoices', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();

    const invoiceDate = clampStr(body.invoiceDate, 10) || todayStr();
    if (isAccountingPeriodLocked(state, invoiceDate)) {
      res.status(423).json({
        error: `Kỳ kế toán ${invoiceDate.slice(0, 7)} đã khóa sổ. Không thể nhập hóa đơn đầu vào vào kỳ đã khóa.`,
      });
      return;
    }

    const serialNo = clampStr(body.serialNo, 24).toUpperCase() || '1C26TAA';
    const invoiceNumber = clampStr(body.invoiceNumber, 24);
    const vendorName = clampStr(body.vendorName, 140);
    const vendorTaxCode = clampStr(body.vendorTaxCode, 24);
    if (!invoiceNumber || !vendorName || !vendorTaxCode) {
      res.status(400).json({
        error: 'Vui lòng nhập đầy đủ Số hóa đơn, Tên Nhà cung cấp và Mã số thuế NCC.',
      });
      return;
    }

    const list = state.purchaseVatInvoices || [];
    if (
      list.some(
        (x) =>
          x.status !== 'cancelled' &&
          x.serialNo.toUpperCase() === serialNo &&
          x.invoiceNumber === invoiceNumber &&
          x.vendorTaxCode === vendorTaxCode
      )
    ) {
      res.status(400).json({
        error: `Hóa đơn mua vào ${serialNo}/${invoiceNumber} (MST ${vendorTaxCode}) đã tồn tại trong bảng kê 1331.`,
      });
      return;
    }

    const subtotalVnd = clampNum(body.subtotalVnd, 0, 50_000_000_000);
    const vatRateRaw = Number(body.vatRatePct);
    const vatRatePct: 0 | 5 | 8 | 10 =
      vatRateRaw === 0 || vatRateRaw === 5 || vatRateRaw === 8 || vatRateRaw === 10 ? vatRateRaw : 8;
    const vatAmountVnd =
      body.vatAmountVnd !== undefined && Number(body.vatAmountVnd) >= 0
        ? Math.round(clampNum(body.vatAmountVnd, 0, 50_000_000_000))
        : Math.round((subtotalVnd * vatRatePct) / 100);
    const totalVnd = subtotalVnd + vatAmountVnd;
    if (subtotalVnd <= 0) {
      res.status(400).json({ error: 'Giá trị hàng hóa/dịch vụ trước thuế phải lớn hơn 0.' });
      return;
    }

    const sourcePoCode = clampStr(body.sourcePoCode, 40) || undefined;
    const linkedPo = sourcePoCode
      ? (state.rfqs || []).find((r) => r.code === sourcePoCode || r.id === sourcePoCode)
      : undefined;
    const deductible = body.deductible !== false;
    const paymentMethod: 'bank' | 'cash' = body.paymentMethod === 'cash' ? 'cash' : 'bank';
    const actor = session.payload.fullName || 'Kế toán Thuế';

    // Guard against duplicate 1331 GL posting if PO already posted Input VAT on GRN receipt
    const poAlreadyPosted1331 = Boolean(
      linkedPo &&
        (state.journalEntries || []).some(
          (j) =>
            j.reference === linkedPo.code &&
            j.lines.some((l) => l.accountCode === '1331' && l.debitVnd > 0)
        )
    );

    let journalCode: string | undefined;
    if (deductible && vatAmountVnd > 0 && !poAlreadyPosted1331) {
      journalCode = `BT-1331-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      ensureGlAccount(state, '1331', 'Thuế GTGT được khấu trừ', 'asset');
      ensureGlAccount(state, '331', 'Phải trả cho người bán', 'liability');
      state.journalEntries = [
        {
          id: uid('je'),
          code: journalCode,
          date: invoiceDate,
          reference: `${serialNo}-${invoiceNumber}`,
          source: 'purchase' as const,
          description: `Ghi nhận thuế GTGT đầu vào được khấu trừ (${vatRatePct}%) — HĐ ${serialNo}/${invoiceNumber} (${vendorName})`,
          lines: [
            { accountCode: '1331', accountName: 'Thuế GTGT được khấu trừ', debitVnd: vatAmountVnd, creditVnd: 0 },
            { accountCode: '331', accountName: 'Phải trả cho người bán', debitVnd: 0, creditVnd: vatAmountVnd },
          ],
          totalVnd: vatAmountVnd,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...state.journalEntries,
      ].slice(0, 500);
    }

    const created: ErpPurchaseVatInvoice = {
      id: uid('pvat'),
      serialNo,
      invoiceNumber,
      cqtCode: clampStr(body.cqtCode, 48) || undefined,
      invoiceDate,
      period: invoiceDate.slice(0, 7),
      vendorName,
      vendorTaxCode,
      vendorAddress: clampStr(body.vendorAddress, 220) || undefined,
      sourcePoCode: linkedPo?.code || sourcePoCode,
      sourcePoId: linkedPo?.id,
      description: clampStr(body.description, 200) || (linkedPo ? `Mua hàng theo ${linkedPo.code}` : 'Hàng hóa, dịch vụ mua vào'),
      subtotalVnd,
      vatRatePct,
      vatAmountVnd,
      totalVnd,
      deductible,
      status: linkedPo ? 'verified' : body.status === 'verified' ? 'verified' : 'pending_match',
      paymentMethod,
      journalCode,
      importSource:
        body.importSource === 'xml_nd123' ||
        body.importSource === 'excel' ||
        body.importSource === 'po_sync'
          ? body.importSource
          : linkedPo
            ? 'po_sync'
            : 'manual',
      recordedBy: actor,
      note: clampStr(body.note, 240) || undefined,
      createdAt: new Date().toISOString(),
    };

    state.purchaseVatInvoices = [created, ...list].slice(0, 500);
    appendLog(
      state,
      'omnichannel_tax',
      `${serialNo}-${invoiceNumber}`,
      actor,
      `Nhập HĐ VAT đầu vào ${serialNo}/${invoiceNumber} (${vendorName}) — VAT 1331: ${vatAmountVnd.toLocaleString('vi-VN')}đ.`
    );
    saveFullState(state);
    res.json({ ok: true, purchaseVatInvoice: created, state });
  });

  app.post('/api/erp/omni/purchase-vat-invoices/bulk-import', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Không có dòng hóa đơn đầu vào hợp lệ để nhập.' });
      return;
    }
    const state = readFullState();
    const list = state.purchaseVatInvoices || [];
    const actor = session.payload.fullName || 'Kế toán Thuế';
    let importedCount = 0;
    let skippedCount = 0;

    for (const raw of rawItems.slice(0, 200)) {
      const serialNo = clampStr(raw.serialNo, 24).toUpperCase() || '1C26TAA';
      const invoiceNumber = clampStr(raw.invoiceNumber, 24);
      const vendorName = clampStr(raw.vendorName, 140);
      const vendorTaxCode = clampStr(raw.vendorTaxCode, 24) || '0000000000';
      const subtotalVnd = clampNum(raw.subtotalVnd, 0, 50_000_000_000);
      if (!invoiceNumber || !vendorName || subtotalVnd <= 0) {
        skippedCount += 1;
        continue;
      }
      if (
        list.some(
          (x) =>
            x.status !== 'cancelled' &&
            x.serialNo.toUpperCase() === serialNo &&
            x.invoiceNumber === invoiceNumber &&
            x.vendorTaxCode === vendorTaxCode
        )
      ) {
        skippedCount += 1;
        continue;
      }
      const invoiceDate = clampStr(raw.invoiceDate, 10) || todayStr();
      const vatRateRaw = Number(raw.vatRatePct);
      const vatRatePct: 0 | 5 | 8 | 10 =
        vatRateRaw === 0 || vatRateRaw === 5 || vatRateRaw === 8 || vatRateRaw === 10 ? vatRateRaw : 8;
      const vatAmountVnd =
        raw.vatAmountVnd !== undefined && Number(raw.vatAmountVnd) >= 0
          ? Math.round(clampNum(raw.vatAmountVnd, 0, 50_000_000_000))
          : Math.round((subtotalVnd * vatRatePct) / 100);
      const sourcePoCode = clampStr(raw.sourcePoCode, 40) || undefined;
      const linkedPo = sourcePoCode
        ? (state.rfqs || []).find((r) => r.code === sourcePoCode)
        : undefined;

      list.unshift({
        id: uid('pvat'),
        serialNo,
        invoiceNumber,
        cqtCode: clampStr(raw.cqtCode, 48) || undefined,
        invoiceDate,
        period: invoiceDate.slice(0, 7),
        vendorName,
        vendorTaxCode,
        vendorAddress: clampStr(raw.vendorAddress, 220) || undefined,
        sourcePoCode: linkedPo?.code || sourcePoCode,
        sourcePoId: linkedPo?.id,
        description: clampStr(raw.description, 200) || 'Hàng hóa dịch vụ mua vào',
        subtotalVnd,
        vatRatePct,
        vatAmountVnd,
        totalVnd: subtotalVnd + vatAmountVnd,
        deductible: raw.deductible !== false,
        status: linkedPo ? 'verified' : 'verified',
        paymentMethod: raw.paymentMethod === 'cash' ? 'cash' : 'bank',
        importSource: raw.importSource === 'xml_nd123' ? 'xml_nd123' : 'excel',
        recordedBy: actor,
        note: clampStr(raw.note, 200) || 'Nhập hàng loạt vào bảng kê 1331',
        createdAt: new Date().toISOString(),
      });
      importedCount += 1;
    }

    state.purchaseVatInvoices = list.slice(0, 500);
    appendLog(
      state,
      'omnichannel_tax',
      'IMPORT-1331',
      actor,
      `Nhập hàng loạt ${importedCount} hóa đơn mua hàng VAT đầu vào (bỏ qua ${skippedCount} dòng trùng/lỗi).`
    );
    saveFullState(state);
    res.json({ ok: true, importedCount, skippedCount, state });
  });

  app.patch('/api/erp/omni/purchase-vat-invoices/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const list = state.purchaseVatInvoices || [];
    const target = list.find((x) => x.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy hóa đơn VAT đầu vào.' });
      return;
    }
    if (body.deductible !== undefined) target.deductible = Boolean(body.deductible);
    if (
      body.status === 'verified' ||
      body.status === 'pending_match' ||
      body.status === 'rejected' ||
      body.status === 'cancelled'
    ) {
      target.status = body.status;
    }
    if (body.sourcePoCode !== undefined) {
      const code = clampStr(body.sourcePoCode, 40) || undefined;
      const po = code ? (state.rfqs || []).find((r) => r.code === code) : undefined;
      target.sourcePoCode = po?.code || code;
      target.sourcePoId = po?.id;
    }
    if (body.note !== undefined) target.note = clampStr(body.note, 240) || undefined;
    state.purchaseVatInvoices = list;
    saveFullState(state);
    res.json({ ok: true, purchaseVatInvoice: target, state });
  });

  app.delete('/api/erp/omni/purchase-vat-invoices/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    state.purchaseVatInvoices = (state.purchaseVatInvoices || []).filter(
      (x) => x.id !== req.params.id
    );
    saveFullState(state);
    res.json({ ok: true, state });
  });

  // =========================================================================
  // 7. VAT TAX SETTLEMENT (QUYẾT TOÁN THUẾ GTGT 01/GTGT & KẾT CHUYỂN 3331/1331)
  // =========================================================================
  app.post('/api/erp/omni/vat-settlements', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const period = clampStr(body.period, 7) || todayStr().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(period)) {
      res.status(400).json({ error: 'Kỳ quyết toán thuế không hợp lệ (định dạng YYYY-MM).' });
      return;
    }
    if (isAccountingPeriodLocked(state, `${period}-01`)) {
      res.status(423).json({
        error: `Kỳ kế toán ${period} đã khóa sổ. Không thể lập quyết toán mới cho kỳ đã khóa.`,
      });
      return;
    }
    const existingSettlements = state.vatSettlements || [];
    if (existingSettlements.some((s) => s.period === period && s.status === 'settled')) {
      res.status(400).json({
        error: `Kỳ thuế ${period} đã được chốt quyết toán và kết chuyển khấu trừ 3331/1331 trước đó.`,
      });
      return;
    }

    const periodOutput = (state.vatInvoices || []).filter(
      (v) => v.status === 'issued' && v.period === period
    );
    const outputBaseVnd = periodOutput.reduce((s, v) => s + (v.subtotalVnd || 0), 0);
    const outputVat3331Vnd = periodOutput.reduce((s, v) => s + (v.vatAmountVnd || 0), 0);

    const periodInput = (state.purchaseVatInvoices || []).filter(
      (p) => p.period === period && p.deductible && p.status !== 'cancelled' && p.status !== 'rejected'
    );
    const inputBaseVnd = periodInput.reduce((s, p) => s + (p.subtotalVnd || 0), 0);
    const inputVat1331Vnd = periodInput.reduce((s, p) => s + (p.vatAmountVnd || 0), 0);

    const priorCarryForwardVnd = clampNum(body.priorCarryForwardVnd, 0, 50_000_000_000);
    const totalDeductiblePool = inputVat1331Vnd + priorCarryForwardVnd;
    const deductibleOffsetVnd = Math.min(outputVat3331Vnd, totalDeductiblePool);
    const netPayableVatVnd = Math.max(0, outputVat3331Vnd - totalDeductiblePool);
    const nextCarryForwardVnd = Math.max(0, totalDeductiblePool - outputVat3331Vnd);

    const actor = session.payload.fullName || 'Kế toán trưởng';
    let journalCode: string | undefined;

    // Post official TT200 VAT Deduction Offset Journal (Nợ 3331 / Có 1331)
    if (deductibleOffsetVnd > 0) {
      journalCode = `BT-QTGTGT-${period.replace('-', '')}`;
      ensureGlAccount(state, '3331', 'Thuế GTGT đầu ra phải nộp', 'liability');
      ensureGlAccount(state, '1331', 'Thuế GTGT được khấu trừ', 'asset');
      state.journalEntries = [
        {
          id: uid('je'),
          code: journalCode,
          date: todayStr(),
          reference: `01/GTGT-${period}`,
          source: 'manual' as const,
          description: `Kết chuyển khấu trừ thuế GTGT đầu vào kỳ ${period} (Nợ 3331 / Có 1331) — Còn phải nộp: ${netPayableVatVnd.toLocaleString('vi-VN')}đ`,
          lines: [
            { accountCode: '3331', accountName: 'Thuế GTGT đầu ra phải nộp', debitVnd: deductibleOffsetVnd, creditVnd: 0 },
            { accountCode: '1331', accountName: 'Thuế GTGT được khấu trừ', debitVnd: 0, creditVnd: deductibleOffsetVnd },
          ],
          totalVnd: deductibleOffsetVnd,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...state.journalEntries,
      ].slice(0, 500);
    }

    const record: ErpVatSettlementRecord = {
      id: uid('vatset'),
      code: `QT-GTGT-${period}`,
      period,
      outputBaseVnd,
      outputVat3331Vnd,
      inputBaseVnd,
      inputVat1331Vnd,
      priorCarryForwardVnd,
      deductibleOffsetVnd,
      netPayableVatVnd,
      nextCarryForwardVnd,
      journalCode,
      status: 'settled',
      settledBy: actor,
      settledAt: new Date().toISOString(),
      note: clampStr(body.note, 240) || undefined,
    };

    state.vatSettlements = [record, ...existingSettlements].slice(0, 60);
    appendLog(
      state,
      'omnichannel_tax',
      record.code,
      actor,
      `Chốt quyết toán thuế GTGT kỳ ${period}: Đầu ra 3331 = ${outputVat3331Vnd.toLocaleString('vi-VN')}đ, Đầu vào 1331 = ${inputVat1331Vnd.toLocaleString('vi-VN')}đ, Khấu trừ = ${deductibleOffsetVnd.toLocaleString('vi-VN')}đ, Phải nộp [40] = ${netPayableVatVnd.toLocaleString('vi-VN')}đ.`
    );
    saveFullState(state);
    res.json({ ok: true, settlement: record, state });
  });
}
