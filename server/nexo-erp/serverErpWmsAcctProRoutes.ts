import crypto from 'crypto';
import type express from 'express';
import type {
  ErpActivityLog,
  ErpCashTransaction,
  ErpEmployeeAdvance,
  ErpJournalLine,
  ErpPaymentRun,
  ErpPeriodClosing,
  ErpPrepaidExpense,
  ErpStockLot,
  ErpStockMove,
  ErpStockReservation,
  ErpSubModuleId,
  ErpSuiteState,
  ErpUomConversion,
  ErpWarehouseBin,
  ErpWavePick,
  ErpWavePickItem,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.js';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.js';
import { hydrateCashTreasuryState } from './serverErpCashRoutes.js';
import { hydrateChainRetailState } from './serverErpChainRetailRoutes.js';
import { hydrateChainFinanceState } from './serverErpChainFinanceRoutes.js';
import { hydrateStoreOmniState, isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.js';
import { hydrateDmsGovState } from './serverErpDmsGovRoutes.js';
import { hydrateProcSalesProState } from './serverErpProcSalesProRoutes.js';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min = 0, max = 100_000_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function appendLog(
  state: ErpSuiteState,
  module: ErpSubModuleId,
  recordCode: string,
  actorName: string,
  summary: string
): void {
  const entry: ErpActivityLog = {
    id: uid('act'),
    module,
    recordCode,
    actorName,
    summary,
    createdAt: new Date().toISOString(),
  };
  state.activityLogs = [entry, ...(state.activityLogs || [])].slice(0, 150);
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

export function getDefaultWmsAcctProSlice(): Required<
  Pick<
    ErpSuiteState,
    | 'warehouseBins'
    | 'uomConversions'
    | 'stockReservations'
    | 'wavePicks'
    | 'paymentRuns'
    | 'prepaidExpenses'
    | 'employeeAdvances'
    | 'periodClosings'
  >
> {
  const today = todayStr();
  const ym = today.slice(0, 7);
  const nowIso = new Date().toISOString();

  const warehouseBins: ErpWarehouseBin[] = [
    {
      id: 'bin_dc_a1',
      code: 'DC-A1-01',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      zoneType: 'ambient_rack',
      temperatureRange: '20°C – 26°C',
      capacityQty: 500,
      currentQty: 260,
      assignedSkus: ['FMCG-TRA-DAO-24', 'NEXO-ARA-500'],
      putawayCategory: 'fmcg_beverage',
    },
    {
      id: 'bin_cold_c1',
      code: 'COLD-M01',
      warehouseId: 'wh_cold_01',
      warehouseName: 'Kho Lạnh Thực phẩm F&B',
      zoneType: 'chilled_4',
      temperatureRange: '2°C – 5°C',
      capacityQty: 300,
      currentQty: 145,
      assignedSkus: ['FNB-MILK-1L', 'FNB-WHIP-1L'],
      putawayCategory: 'fnb_fresh',
    },
    {
      id: 'bin_cold_f1',
      code: 'COLD-D01',
      warehouseId: 'wh_cold_01',
      warehouseName: 'Kho Lạnh Thực phẩm F&B',
      zoneType: 'frozen_18',
      temperatureRange: '-18°C – -22°C',
      capacityQty: 250,
      currentQty: 80,
      assignedSkus: ['FNB-CAKE-CHOCO'],
      putawayCategory: 'fnb_fresh',
    },
    {
      id: 'bin_qc_01',
      code: 'DC-QC-HOLD',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      zoneType: 'qc_hold',
      temperatureRange: '20°C – 25°C',
      capacityQty: 100,
      currentQty: 12,
      assignedSkus: ['NEXO-MATCHA-100'],
      putawayCategory: 'fmcg_dry',
    },
  ];

  const uomConversions: ErpUomConversion[] = [
    {
      id: 'uom_001',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      parentUnit: 'thùng',
      childUnit: 'lon',
      factor: 24,
      childSku: 'FMCG-TRA-DAO-LON',
      active: true,
    },
    {
      id: 'uom_002',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      parentUnit: 'gói',
      childUnit: 'gram',
      factor: 500,
      childSku: 'NEXO-ARA-GR',
      active: true,
    },
  ];

  const stockReservations: ErpStockReservation[] = [
    {
      id: 'res_001',
      code: 'GIU-001',
      date: today,
      soCode: 'SO-2026-001',
      customerName: 'Chuỗi Café Sài Gòn',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      reservedQty: 25,
      status: 'active',
      createdBy: 'Nguyễn Minh Anh',
      createdAt: nowIso,
    },
  ];

  const wavePicks: ErpWavePick[] = [
    {
      id: 'wp_001',
      code: 'WAVE-2026-001',
      date: today,
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      pickerName: 'Trần Quốc Bảo',
      transferCodes: ['PX-2026-001'],
      items: [
        {
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
          unit: 'thùng',
          binCode: 'DC-A1-01',
          totalDemandQty: 25,
          pickedQty: 25,
        },
      ],
      status: 'open',
      createdAt: nowIso,
    },
  ];

  const paymentRuns: ErpPaymentRun[] = [
    {
      id: 'prun_001',
      code: 'BKCHI-2026-001',
      date: today,
      vaultId: 'vault_bank_hq',
      vaultName: 'Tài khoản Ngân hàng Vietcombank (Tổng Cty)',
      paymentMethod: 'bank',
      debtCodes: ['AP-2026-001'],
      partnerCount: 1,
      totalAmountVnd: 18_500_000,
      status: 'draft',
      createdBy: 'Kế toán thanh toán',
      note: 'Đợt chi công nợ NCC đã khớp 3 chiều (PO ↔ GRN ↔ Hóa đơn).',
      createdAt: nowIso,
    },
  ];

  const prepaidExpenses: ErpPrepaidExpense[] = [
    {
      id: 'prep_001',
      code: 'TT242-001',
      title: 'Tiền thuê mặt bằng Cửa hàng Quận 1 (Trả trước 6 tháng)',
      branchId: 'wh_store_q1',
      branchName: 'Cửa hàng Bán lẻ Quận 1',
      expenseAccountCode: '641',
      startDate: `${today.slice(0, 4)}-01-01`,
      totalAmountVnd: 180_000_000,
      totalMonths: 6,
      monthlyAmountVnd: 30_000_000,
      monthsAmortized: 2,
      remainingAmountVnd: 120_000_000,
      lastAmortizedPeriod: undefined,
      status: 'active',
      createdAt: nowIso,
    },
    {
      id: 'prep_002',
      code: 'TT242-002',
      title: 'Bảo hiểm cháy nổ & Sửa chữa quầy Bar Thủ Đức (12 tháng)',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thủ Đức',
      expenseAccountCode: '642',
      startDate: `${today.slice(0, 4)}-01-01`,
      totalAmountVnd: 48_000_000,
      totalMonths: 12,
      monthlyAmountVnd: 4_000_000,
      monthsAmortized: 2,
      remainingAmountVnd: 40_000_000,
      lastAmortizedPeriod: undefined,
      status: 'active',
      createdAt: nowIso,
    },
  ];

  const employeeAdvances: ErpEmployeeAdvance[] = [
    {
      id: 'adv_001',
      code: 'TU141-001',
      date: today,
      employeeName: 'Nguyễn Thảo Vy',
      department: 'Vận hành F&B Thủ Đức',
      purpose: 'Tạm ứng đi chợ mua nguyên liệu tươi & trái cây tuần 1',
      vaultId: 'vault_fnb_td',
      advanceAmountVnd: 5_000_000,
      status: 'open',
      advanceJournalCode: 'BT-TU-0001',
      createdAt: nowIso,
    },
    {
      id: 'adv_002',
      code: 'TU141-002',
      date: today,
      employeeName: 'Nguyễn Minh Anh',
      department: 'Kinh doanh GT/MT',
      purpose: 'Tạm ứng công tác mở đại lý Cần Thơ',
      vaultId: 'vault_hq',
      advanceAmountVnd: 4_500_000,
      actualSpentVnd: 4_150_000,
      refundOrTopupVnd: 350_000,
      status: 'settled',
      advanceJournalCode: 'BT-TU-0002',
      settleJournalCode: 'BT-HU-0001',
      settledAt: nowIso,
      settledBy: 'Kế toán trưởng',
      createdAt: nowIso,
    },
  ];

  const periodClosings: ErpPeriodClosing[] = [
    {
      id: 'pc_prev',
      period: ym,
      closedAt: nowIso,
      closedBy: 'Hệ thống khởi tạo (Bản nháp)',
      totalRevenueVnd: 0,
      revenueDeductionsVnd: 0,
      totalCogsVnd: 0,
      totalOpexVnd: 0,
      netProfitVnd: 0,
      closingJournalCode: 'CHUA-KC',
      lockedPeriod: false,
    },
  ].filter((x) => x.closingJournalCode !== 'CHUA-KC');

  return {
    warehouseBins,
    uomConversions,
    stockReservations,
    wavePicks,
    paymentRuns,
    prepaidExpenses,
    employeeAdvances,
    periodClosings,
  };
}

export function hydrateWmsAcctProState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      warehouseBins: Array.isArray(raw.warehouseBins) ? raw.warehouseBins : [],
      uomConversions: Array.isArray(raw.uomConversions) ? raw.uomConversions : [],
      stockReservations: Array.isArray(raw.stockReservations) ? raw.stockReservations : [],
      wavePicks: Array.isArray(raw.wavePicks) ? raw.wavePicks : [],
      paymentRuns: Array.isArray(raw.paymentRuns) ? raw.paymentRuns : [],
      prepaidExpenses: Array.isArray(raw.prepaidExpenses) ? raw.prepaidExpenses : [],
      employeeAdvances: Array.isArray(raw.employeeAdvances) ? raw.employeeAdvances : [],
      periodClosings: Array.isArray(raw.periodClosings) ? raw.periodClosings : [],
    };
  }
  const d = getDefaultWmsAcctProSlice();
  return {
    ...raw,
    warehouseBins:
      Array.isArray(raw.warehouseBins) && raw.warehouseBins.length > 0
        ? raw.warehouseBins
        : d.warehouseBins,
    uomConversions:
      Array.isArray(raw.uomConversions) && raw.uomConversions.length > 0
        ? raw.uomConversions
        : d.uomConversions,
    stockReservations:
      Array.isArray(raw.stockReservations) && raw.stockReservations.length > 0
        ? raw.stockReservations
        : d.stockReservations,
    wavePicks:
      Array.isArray(raw.wavePicks) && raw.wavePicks.length > 0
        ? raw.wavePicks
        : d.wavePicks,
    paymentRuns:
      Array.isArray(raw.paymentRuns) && raw.paymentRuns.length > 0
        ? raw.paymentRuns
        : d.paymentRuns,
    prepaidExpenses:
      Array.isArray(raw.prepaidExpenses) && raw.prepaidExpenses.length > 0
        ? raw.prepaidExpenses
        : d.prepaidExpenses,
    employeeAdvances:
      Array.isArray(raw.employeeAdvances) && raw.employeeAdvances.length > 0
        ? raw.employeeAdvances
        : d.employeeAdvances,
    periodClosings: Array.isArray(raw.periodClosings) ? raw.periodClosings : [],
  };
}

export function registerErpWmsAcctProRoutes(
  app: express.Express,
  deps: ErpRouterDeps
): void {
  const readFullState = (): ErpSuiteState => {
    const base = {
      ...getDefaultErpSuiteState(),
      ...deps.readJsonFile<Partial<ErpSuiteState>>(
        deps.erpSuiteStateFile,
        getDefaultErpSuiteState()
      ),
    };
    return hydrateWmsAcctProState(
      hydrateProcSalesProState(
        hydrateDmsGovState(
          hydrateStoreOmniState(
            hydrateChainFinanceState(
              hydrateChainRetailState(hydrateCashTreasuryState(hydrateSupplyChainState(base)))
            )
          )
        )
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // 1. WAREHOUSE BINS / ZONES & PUTAWAY ASSIGNMENT
  // =========================================================================
  app.post('/api/erp/wms/bins', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const code = clampStr(body.code, 32).toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Vui lòng nhập mã vị trí kệ / bin (VD: DC-A2-03).' });
      return;
    }
    const state = readFullState();
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_dc_hcm';
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const zoneRaw = clampStr(body.zoneType, 24);
    const zoneType: ErpWarehouseBin['zoneType'] =
      zoneRaw === 'frozen_18' ||
      zoneRaw === 'chilled_4' ||
      zoneRaw === 'qc_hold' ||
      zoneRaw === 'damaged_scrap'
        ? zoneRaw
        : 'ambient_rack';
    const catRaw = clampStr(body.putawayCategory, 24);
    const putawayCategory: ErpWarehouseBin['putawayCategory'] =
      catRaw === 'fmcg_dry' ||
      catRaw === 'fmcg_beverage' ||
      catRaw === 'fnb_fresh' ||
      catRaw === 'packaging'
        ? catRaw
        : 'retail_goods';

    const created: ErpWarehouseBin = {
      id: uid('bin'),
      code,
      warehouseId,
      warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
      zoneType,
      temperatureRange:
        clampStr(body.temperatureRange, 32) ||
        (zoneType === 'frozen_18'
          ? '-18°C – -22°C'
          : zoneType === 'chilled_4'
            ? '2°C – 5°C'
            : '20°C – 26°C'),
      capacityQty: clampNum(body.capacityQty ?? 300, 10, 1_000_000),
      currentQty: 0,
      assignedSkus: [],
      putawayCategory,
    };
    state.warehouseBins = [created, ...(state.warehouseBins || [])].slice(0, 150);
    appendLog(state, 'warehouse_wms', code, session.payload.fullName || 'Thủ kho', `Thêm vị trí kệ ${code} tại ${created.warehouseName}.`);
    saveFullState(state);
    res.json({ ok: true, bin: created, state });
  });

  app.patch('/api/erp/wms/bins/:id/assign-lot', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const bins = state.warehouseBins || [];
    const idx = bins.findIndex((b) => b.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy vị trí kệ.' });
      return;
    }
    const sku = clampStr(req.body?.sku, 40).toUpperCase();
    const qty = clampNum(req.body?.qty ?? 10, 1, 100_000);
    if (!sku) {
      res.status(400).json({ error: 'Vui lòng chọn mã SKU để cất lên kệ.' });
      return;
    }
    const cur = bins[idx];
    const nextSkus = cur.assignedSkus.includes(sku)
      ? cur.assignedSkus
      : [...cur.assignedSkus, sku].slice(0, 20);
    const updated: ErpWarehouseBin = {
      ...cur,
      currentQty: Math.min(cur.capacityQty, cur.currentQty + qty),
      assignedSkus: nextSkus,
    };
    state.warehouseBins = bins.map((b, i) => (i === idx ? updated : b));
    appendLog(
      state,
      'warehouse_wms',
      cur.code,
      session.payload.fullName || 'Thủ kho',
      `Putaway ${qty} đv mã ${sku} vào kệ ${cur.code}.`
    );
    saveFullState(state);
    res.json({ ok: true, bin: updated, state });
  });

  // =========================================================================
  // 2. MULTI-UOM CONVERSIONS & REPACK / UNPACK STOCK EXECUTION
  // =========================================================================
  app.post('/api/erp/wms/uom-conversions', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    const parentUnit = clampStr(body.parentUnit, 24);
    const childUnit = clampStr(body.childUnit, 24);
    const factor = clampNum(body.factor, 2, 100_000);
    if (!sku || !productName || !parentUnit || !childUnit) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ SKU, tên hàng và cặp đơn vị quy đổi.' });
      return;
    }
    const state = readFullState();
    const created: ErpUomConversion = {
      id: uid('uom'),
      sku,
      productName,
      parentUnit,
      childUnit,
      factor,
      childSku: clampStr(body.childSku, 40).toUpperCase() || `${sku}-${childUnit.toUpperCase().slice(0, 4)}`,
      active: true,
    };
    state.uomConversions = [created, ...(state.uomConversions || [])].slice(0, 100);
    appendLog(
      state,
      'warehouse_wms',
      sku,
      session.payload.fullName || 'Thủ kho',
      `Tạo quy đổi ĐVT ${sku}: 1 ${parentUnit} = ${factor} ${childUnit}.`
    );
    saveFullState(state);
    res.json({ ok: true, conversion: created, state });
  });

  app.post('/api/erp/wms/repack', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const conv = (state.uomConversions || []).find((c) => c.id === clampStr(body.conversionId, 64));
    if (!conv) {
      res.status(404).json({ error: 'Không tìm thấy công thức quy đổi ĐVT.' });
      return;
    }
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_dc_hcm';
    const parentQty = clampNum(body.parentQty, 1, 10_000);
    const sourceLot = (state.stockLots || []).find(
      (l) => l.warehouseId === warehouseId && l.sku === conv.sku && l.qtyOnHand >= parentQty
    );
    if (!sourceLot) {
      res.status(400).json({
        error: `Kho được chọn không đủ ${parentQty} ${conv.parentUnit} mã ${conv.sku} để tách lẻ.`,
      });
      return;
    }

    const childQty = parentQty * conv.factor;
    const childUnitCost = Math.max(1, Math.round(sourceLot.unitCostVnd / conv.factor));
    const childSku = conv.childSku || `${conv.sku}-${conv.childUnit.toUpperCase().slice(0, 4)}`;
    const nowIso = new Date().toISOString();
    const today = todayStr();
    const actor = session.payload.fullName || 'Thủ kho';
    const refCode = `REPACK-${String((state.stockMoves || []).length + 1).padStart(4, '0')}`;

    // Deduct parent lot & add child lot
    const childLot: ErpStockLot = {
      id: uid('lot'),
      sku: childSku,
      productName: `${conv.productName} [Lẻ ${conv.childUnit}]`,
      category: sourceLot.category,
      unit: conv.childUnit,
      warehouseId: sourceLot.warehouseId,
      warehouseName: sourceLot.warehouseName,
      lotNumber: `${sourceLot.lotNumber}-LE`,
      mfgDate: sourceLot.mfgDate,
      expiryDate: sourceLot.expiryDate,
      nearExpiryDays: sourceLot.nearExpiryDays,
      openingQty: childQty,
      qtyOnHand: childQty,
      unitCostVnd: childUnitCost,
      minStockQty: conv.factor,
      sourceRef: refCode,
      updatedAt: nowIso,
    };

    state.stockLots = [
      childLot,
      ...(state.stockLots || []).map((l) =>
        l.id === sourceLot.id ? { ...l, qtyOnHand: l.qtyOnHand - parentQty, updatedAt: nowIso } : l
      ),
    ].slice(0, 500);

    const outMove: ErpStockMove = {
      id: uid('mv'),
      code: `${refCode}-OUT`,
      date: today,
      type: 'adjustment',
      warehouseId: sourceLot.warehouseId,
      warehouseName: sourceLot.warehouseName,
      sku: sourceLot.sku,
      productName: sourceLot.productName,
      unit: sourceLot.unit,
      lotNumber: sourceLot.lotNumber,
      expiryDate: sourceLot.expiryDate,
      qtyIn: 0,
      qtyOut: parentQty,
      unitCostVnd: sourceLot.unitCostVnd,
      totalCostVnd: Math.round(parentQty * sourceLot.unitCostVnd),
      referenceCode: refCode,
      partnerName: 'Tách lẻ / Quy đổi ĐVT nội bộ',
      actorName: actor,
      note: `Tách ${parentQty} ${conv.parentUnit} → ${childQty} ${conv.childUnit}`,
      createdAt: nowIso,
    };
    const inMove: ErpStockMove = {
      id: uid('mv'),
      code: `${refCode}-IN`,
      date: today,
      type: 'adjustment',
      warehouseId: childLot.warehouseId,
      warehouseName: childLot.warehouseName,
      sku: childLot.sku,
      productName: childLot.productName,
      unit: childLot.unit,
      lotNumber: childLot.lotNumber,
      expiryDate: childLot.expiryDate,
      qtyIn: childQty,
      qtyOut: 0,
      unitCostVnd: childUnitCost,
      totalCostVnd: Math.round(childQty * childUnitCost),
      referenceCode: refCode,
      partnerName: 'Tách lẻ / Quy đổi ĐVT nội bộ',
      actorName: actor,
      note: `Nhận ${childQty} ${conv.childUnit} từ lô ${sourceLot.lotNumber}`,
      createdAt: nowIso,
    };
    state.stockMoves = [inMove, outMove, ...(state.stockMoves || [])].slice(0, 500);
    appendLog(
      state,
      'warehouse_wms',
      refCode,
      actor,
      `Tách lẻ ${parentQty} ${conv.parentUnit} ${conv.sku} → ${childQty} ${conv.childUnit} (${childSku}).`
    );
    saveFullState(state);
    res.json({ ok: true, childLot, state });
  });

  // =========================================================================
  // 3. STOCK RESERVATIONS & WAVE / BATCH PICKING
  // =========================================================================
  app.post('/api/erp/wms/reservations', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_dc_hcm';
    const sku = clampStr(body.sku, 40).toUpperCase();
    const reservedQty = clampNum(body.reservedQty, 1, 100_000);
    const soCode = clampStr(body.soCode, 40) || 'SO-HOLD';
    const customerName = clampStr(body.customerName, 120) || 'Khách hàng B2B';

    const onHand = (state.stockLots || [])
      .filter((l) => l.warehouseId === warehouseId && l.sku === sku)
      .reduce((s, l) => s + l.qtyOnHand, 0);
    const alreadyReserved = (state.stockReservations || [])
      .filter((r) => r.status === 'active' && r.warehouseId === warehouseId && r.sku === sku)
      .reduce((s, r) => s + r.reservedQty, 0);
    const available = Math.max(0, onHand - alreadyReserved);

    if (reservedQty > available) {
      res.status(400).json({
        error: `Tồn khả dụng không đủ để giữ chỗ (Hiện còn khả dụng ${available}, yêu cầu giữ ${reservedQty}).`,
      });
      return;
    }

    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const sampleLot = (state.stockLots || []).find((l) => l.sku === sku);
    const list = state.stockReservations || [];
    const code = `GIU-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Thủ kho';

    const created: ErpStockReservation = {
      id: uid('res'),
      code,
      date: todayStr(),
      soCode,
      customerName,
      warehouseId,
      warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku,
      productName: sampleLot?.productName || clampStr(body.productName, 120) || sku,
      unit: sampleLot?.unit || 'thùng',
      reservedQty,
      status: 'active',
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.stockReservations = [created, ...list].slice(0, 250);
    appendLog(state, 'warehouse_wms', code, actor, `Đặt giữ chỗ ${reservedQty} ${created.unit} mã ${sku} cho đơn ${soCode}.`);
    saveFullState(state);
    res.json({ ok: true, reservation: created, state });
  });

  app.patch('/api/erp/wms/reservations/:id/release', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.stockReservations || [];
    const idx = list.findIndex((r) => r.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu giữ hàng.' });
      return;
    }
    const cur = list[idx];
    const nextStatus = req.body?.status === 'fulfilled' ? 'fulfilled' : 'released';
    state.stockReservations = list.map((r, i) => (i === idx ? { ...r, status: nextStatus } : r));
    appendLog(
      state,
      'warehouse_wms',
      cur.code,
      session.payload.fullName || 'Thủ kho',
      `${nextStatus === 'fulfilled' ? 'Hoàn tất xuất' : 'Giải phóng'} giữ chỗ ${cur.sku} (${cur.reservedQty}).`
    );
    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/wms/wave-picks', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const transferIds: string[] = Array.isArray(body.transferIds)
      ? body.transferIds.map((x: unknown) => clampStr(x, 64))
      : [];

    const pendingOut = (state.warehouseTransfers || []).filter(
      (t) =>
        t.direction === 'outbound_so' &&
        t.status === 'pending' &&
        (transferIds.length === 0 || transferIds.includes(t.id))
    );
    if (pendingOut.length === 0) {
      res.status(400).json({ error: 'Không có phiếu xuất kho SO chờ xử lý nào để gom sóng nhặt hàng.' });
      return;
    }

    const binMap = new Map<string, string>();
    for (const b of state.warehouseBins || []) {
      for (const sku of b.assignedSkus) {
        if (!binMap.has(sku)) binMap.set(sku, b.code);
      }
    }

    const agg = new Map<string, ErpWavePickItem>();
    for (const t of pendingOut) {
      for (const l of t.lines) {
        const cur = agg.get(l.sku) || {
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          binCode: binMap.get(l.sku) || 'KHU-XUAT-CHUNG',
          totalDemandQty: 0,
          pickedQty: 0,
        };
        cur.totalDemandQty += l.demandQty;
        agg.set(l.sku, cur);
      }
    }

    const list = state.wavePicks || [];
    const code = `WAVE-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Thủ kho';
    const created: ErpWavePick = {
      id: uid('wp'),
      code,
      date: todayStr(),
      warehouseId: pendingOut[0].warehouseId,
      warehouseName: pendingOut[0].warehouseName,
      pickerName: clampStr(body.pickerName, 100) || actor,
      transferCodes: pendingOut.map((t) => t.code),
      items: Array.from(agg.values()),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    state.wavePicks = [created, ...list].slice(0, 120);
    appendLog(
      state,
      'warehouse_wms',
      code,
      actor,
      `Gom sóng nhặt hàng ${code} cho ${pendingOut.length} phiếu xuất (${created.items.length} mã SKU).`
    );
    saveFullState(state);
    res.json({ ok: true, wavePick: created, state });
  });

  app.patch('/api/erp/wms/wave-picks/:id/complete', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.wavePicks || [];
    const idx = list.findIndex((w) => w.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu gom nhặt hàng.' });
      return;
    }
    const cur = list[idx];
    const nowIso = new Date().toISOString();
    const updated: ErpWavePick = {
      ...cur,
      status: 'completed',
      items: cur.items.map((it) => ({ ...it, pickedQty: it.totalDemandQty })),
      completedAt: nowIso,
    };
    state.wavePicks = list.map((w, i) => (i === idx ? updated : w));
    appendLog(
      state,
      'warehouse_wms',
      cur.code,
      session.payload.fullName || 'Thủ kho',
      `Hoàn tất nhặt hàng theo sóng ${cur.code} (${cur.transferCodes.join(', ')}).`
    );
    saveFullState(state);
    res.json({ ok: true, wavePick: updated, state });
  });

  // =========================================================================
  // 4. ACCOUNTING: 2-WAY PARTNER DEBT OFFSET (NỢ 331 / CÓ 131)
  // =========================================================================
  app.post('/api/erp/accounting/debt-offset', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ.` });
      return;
    }

    const arId = clampStr(body.arId, 64);
    const apId = clampStr(body.apId, 64);
    const debts = state.debtEntries || [];
    const ar = debts.find((d) => d.id === arId && d.type === 'receivable' && d.remainingAmountVnd > 0);
    const ap = debts.find((d) => d.id === apId && d.type === 'payable' && d.remainingAmountVnd > 0);
    if (!ar || !ap) {
      res.status(400).json({ error: 'Vui lòng chọn 1 khoản Phải thu (131) và 1 khoản Phải trả (331) còn số dư.' });
      return;
    }

    const maxOffset = Math.min(ar.remainingAmountVnd, ap.remainingAmountVnd);
    const offsetVnd = clampNum(body.amountVnd ?? maxOffset, 1000, maxOffset);
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const nowIso = new Date().toISOString();
    const journalCode = `BT-BT-${String(state.journalEntries.length + 1).padStart(4, '0')}`;

    ensureGlAccount(state, '131', 'Phải thu khách hàng', 'asset');
    ensureGlAccount(state, '331', 'Phải trả nhà cung cấp', 'liability');
    state.journalEntries = [
      {
        id: uid('je'),
        code: journalCode,
        date: today,
        reference: `${ar.code}/${ap.code}`,
        source: 'manual' as const,
        description: `Bù trừ công nợ 2 chiều giữa ${ar.partnerName} (${ar.code}) và ${ap.partnerName} (${ap.code})`,
        lines: [
          { accountCode: '331', accountName: 'Phải trả nhà cung cấp', debitVnd: offsetVnd, creditVnd: 0 },
          { accountCode: '131', accountName: 'Phải thu khách hàng', debitVnd: 0, creditVnd: offsetVnd },
        ],
        totalVnd: offsetVnd,
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    state.debtEntries = debts.map((d) => {
      if (d.id !== ar.id && d.id !== ap.id) return d;
      const nextRem = d.remainingAmountVnd - offsetVnd;
      return {
        ...d,
        paidAmountVnd: d.paidAmountVnd + offsetVnd,
        remainingAmountVnd: nextRem,
        status: nextRem <= 0 ? 'paid' : 'partial',
        payments: [
          ...d.payments,
          {
            id: uid('dp'),
            date: today,
            amountVnd: offsetVnd,
            method: 'bank',
            journalCode,
            actor,
            note: `Bù trừ công nợ đối ứng (${d.id === ar.id ? ap.code : ar.code})`,
          },
        ],
      };
    });

    appendLog(
      state,
      'accounting_gl',
      journalCode,
      actor,
      `Bù trừ công nợ 2 chiều ${offsetVnd.toLocaleString('vi-VN')}đ (Nợ 331 / Có 131).`
    );
    saveFullState(state);
    res.json({ ok: true, journalCode, offsetVnd, state });
  });

  // =========================================================================
  // 5. ACCOUNTING: BATCH PAYMENT RUNS (BẢNG KÊ CHI TIỀN HÀNG LOẠT)
  // =========================================================================
  app.post('/api/erp/accounting/payment-runs', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const debtIds: string[] = Array.isArray(body.debtIds)
      ? body.debtIds.map((x: unknown) => clampStr(x, 64))
      : [];
    const selected = (state.debtEntries || []).filter(
      (d) => debtIds.includes(d.id) && d.type === 'payable' && d.remainingAmountVnd > 0
    );
    if (selected.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 hóa đơn Phải trả (331) còn số dư.' });
      return;
    }

    const vaultId = clampStr(body.vaultId, 48) || 'vault_bank_hq';
    const vault = (state.cashVaults || []).find((v) => v.id === vaultId);
    const list = state.paymentRuns || [];
    const code = `BKCHI-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const partnerSet = new Set(selected.map((d) => d.partnerName));
    const totalAmountVnd = selected.reduce((s, d) => s + d.remainingAmountVnd, 0);
    const actor = session.payload.fullName || 'Kế toán thanh toán';

    const created: ErpPaymentRun = {
      id: uid('prun'),
      code,
      date: todayStr(),
      vaultId,
      vaultName: vault?.name || 'Tài khoản Ngân hàng Tổng Cty',
      paymentMethod: vault?.accountCode === '111' ? 'cash' : 'bank',
      debtCodes: selected.map((d) => d.code),
      partnerCount: partnerSet.size,
      totalAmountVnd,
      status: 'draft',
      createdBy: actor,
      note: clampStr(body.note, 200) || `Lập bảng kê chi ${selected.length} hóa đơn NCC`,
      createdAt: new Date().toISOString(),
    };
    state.paymentRuns = [created, ...list].slice(0, 120);
    appendLog(state, 'accounting_gl', code, actor, `Lập Bảng kê chi tiền ${code} (${selected.length} khoản · ${totalAmountVnd.toLocaleString('vi-VN')}đ).`);
    saveFullState(state);
    res.json({ ok: true, paymentRun: created, state });
  });

  app.post('/api/erp/accounting/payment-runs/:id/execute', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ.` });
      return;
    }
    const list = state.paymentRuns || [];
    const idx = list.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy bảng kê chi tiền.' });
      return;
    }
    const run = list[idx];
    if (run.status === 'executed') {
      res.status(400).json({ error: 'Bảng kê này đã được duyệt chi.' });
      return;
    }

    const actor = session.payload.fullName || 'Giám đốc Tài chính';
    const nowIso = new Date().toISOString();
    const journalCode = `BT-CHI-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const payAcc = run.paymentMethod === 'cash' ? '111' : '112';

    let actualPaidTotal = 0;
    state.debtEntries = (state.debtEntries || []).map((d) => {
      if (!run.debtCodes.includes(d.code) || d.type !== 'payable' || d.remainingAmountVnd <= 0) {
        return d;
      }
      const amt = d.remainingAmountVnd;
      actualPaidTotal += amt;
      return {
        ...d,
        paidAmountVnd: d.paidAmountVnd + amt,
        remainingAmountVnd: 0,
        status: 'paid',
        payments: [
          ...d.payments,
          {
            id: uid('dp'),
            date: today,
            amountVnd: amt,
            method: run.paymentMethod,
            journalCode,
            actor,
            note: `Thanh toán theo Bảng kê chi ${run.code}`,
          },
        ],
      };
    });

    const paidVnd = actualPaidTotal > 0 ? actualPaidTotal : run.totalAmountVnd;
    ensureGlAccount(state, '331', 'Phải trả nhà cung cấp', 'liability');
    ensureGlAccount(state, payAcc, payAcc === '111' ? 'Tiền mặt tại quỹ' : 'Tiền gửi ngân hàng', 'asset');
    state.journalEntries = [
      {
        id: uid('je'),
        code: journalCode,
        date: today,
        reference: run.code,
        source: 'purchase' as const,
        description: `Duyệt chi hàng loạt ${run.code} (${run.debtCodes.join(', ')})`,
        lines: [
          { accountCode: '331', accountName: 'Phải trả nhà cung cấp', debitVnd: paidVnd, creditVnd: 0 },
          {
            accountCode: payAcc,
            accountName: payAcc === '111' ? 'Tiền mặt tại quỹ' : 'Tiền gửi ngân hàng',
            debitVnd: 0,
            creditVnd: paidVnd,
          },
        ],
        totalVnd: paidVnd,
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    // Deduct from selected cash/bank vault
    let balanceAfter = 0;
    state.cashVaults = (state.cashVaults || []).map((v) => {
      if (v.id !== run.vaultId) return v;
      balanceAfter = Math.max(0, v.currentBalanceVnd - paidVnd);
      return { ...v, currentBalanceVnd: balanceAfter, updatedAt: nowIso };
    });
    const tx: ErpCashTransaction = {
      id: uid('ctx'),
      code: `PC-BK-${String((state.cashTransactions || []).length + 1).padStart(4, '0')}`,
      date: today,
      vaultId: run.vaultId,
      vaultName: run.vaultName,
      direction: 'out',
      category: 'payment_ap',
      amountVnd: paidVnd,
      balanceAfterVnd: balanceAfter,
      counterpartyName: `${run.partnerCount} Nhà cung cấp (${run.code})`,
      linkedDocCode: run.code,
      journalCode,
      paymentMethod: run.paymentMethod,
      description: `Chi thanh toán bảng kê ${run.code}`,
      actorName: actor,
      createdAt: nowIso,
    };
    state.cashTransactions = [tx, ...(state.cashTransactions || [])].slice(0, 400);

    const updated: ErpPaymentRun = {
      ...run,
      totalAmountVnd: paidVnd,
      status: 'executed',
      journalCode,
      executedBy: actor,
      executedAt: nowIso,
    };
    state.paymentRuns = list.map((p, i) => (i === idx ? updated : p));
    appendLog(state, 'accounting_gl', run.code, actor, `Duyệt chi Bảng kê ${run.code} (${paidVnd.toLocaleString('vi-VN')}đ · Nợ 331/Có ${payAcc}).`);
    saveFullState(state);
    res.json({ ok: true, paymentRun: updated, state });
  });

  // =========================================================================
  // 6. ACCOUNTING: PREPAID EXPENSES (TK 242 -> MONTHLY NỢ 641/642 / CÓ 242)
  // =========================================================================
  app.post('/api/erp/accounting/prepaid-expenses', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const title = clampStr(body.title, 160);
    if (!title) {
      res.status(400).json({ error: 'Vui lòng nhập tên khoản chi phí trả trước (TK 242).' });
      return;
    }
    const state = readFullState();
    const totalAmountVnd = clampNum(body.totalAmountVnd, 100_000, 50_000_000_000);
    const totalMonths = clampNum(body.totalMonths ?? 6, 2, 120);
    const monthlyAmountVnd = Math.round(totalAmountVnd / totalMonths);
    const branchId = clampStr(body.branchId, 48) || 'wh_store_q1';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const list = state.prepaidExpenses || [];
    const code = `TT242-${String(list.length + 1).padStart(3, '0')}`;

    const created: ErpPrepaidExpense = {
      id: uid('prep'),
      code,
      title,
      branchId,
      branchName: wh?.name || 'Cửa hàng Bán lẻ Quận 1',
      expenseAccountCode: body.expenseAccountCode === '642' ? '642' : '641',
      startDate: clampStr(body.startDate, 10) || todayStr(),
      totalAmountVnd,
      totalMonths,
      monthlyAmountVnd,
      monthsAmortized: 0,
      remainingAmountVnd: totalAmountVnd,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    state.prepaidExpenses = [created, ...list].slice(0, 120);
    appendLog(
      state,
      'accounting_gl',
      code,
      session.payload.fullName || 'Kế toán trưởng',
      `Ghi nhận Chi phí trả trước TK 242 (${code}): ${title} — ${totalAmountVnd.toLocaleString('vi-VN')}đ / ${totalMonths} tháng.`
    );
    saveFullState(state);
    res.json({ ok: true, prepaid: created, state });
  });

  app.post('/api/erp/accounting/prepaid-expenses/:id/amortize', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const period = clampStr(req.body?.period, 7) || todayStr().slice(0, 7);
    if (isAccountingPeriodLocked(state, period)) {
      res.status(423).json({ error: `Kỳ kế toán ${period} đã bị khóa sổ.` });
      return;
    }
    const list = state.prepaidExpenses || [];
    const idx = list.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy khoản chi phí trả trước.' });
      return;
    }
    const cur = list[idx];
    if (cur.status === 'completed' || cur.remainingAmountVnd <= 0) {
      res.status(400).json({ error: 'Khoản chi phí này đã phân bổ xong 100%.' });
      return;
    }
    if (cur.lastAmortizedPeriod === period) {
      res.status(400).json({ error: `Khoản ${cur.code} đã được phân bổ trong kỳ ${period}.` });
      return;
    }

    const amt = Math.min(cur.monthlyAmountVnd, cur.remainingAmountVnd);
    const nextRem = cur.remainingAmountVnd - amt;
    const nextMonths = cur.monthsAmortized + 1;
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const nowIso = new Date().toISOString();

    ensureGlAccount(state, '242', 'Chi phí trả trước', 'asset');
    ensureGlAccount(
      state,
      cur.expenseAccountCode,
      cur.expenseAccountCode === '641' ? 'Chi phí bán hàng' : 'Chi phí quản lý doanh nghiệp',
      'expense'
    );
    const journalCode = `BT-242-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    state.journalEntries = [
      {
        id: uid('je'),
        code: journalCode,
        date: todayStr(),
        reference: `${cur.code}-${period}`,
        source: 'manual' as const,
        description: `Phân bổ chi phí trả trước kỳ ${period}: ${cur.title} (${cur.branchName})`,
        lines: [
          {
            accountCode: cur.expenseAccountCode,
            accountName: cur.expenseAccountCode === '641' ? 'Chi phí bán hàng' : 'Chi phí quản lý doanh nghiệp',
            debitVnd: amt,
            creditVnd: 0,
          },
          { accountCode: '242', accountName: 'Chi phí trả trước', debitVnd: 0, creditVnd: amt },
        ],
        totalVnd: amt,
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const updated: ErpPrepaidExpense = {
      ...cur,
      monthsAmortized: nextMonths,
      remainingAmountVnd: nextRem,
      lastAmortizedPeriod: period,
      status: nextRem <= 0 ? 'completed' : 'active',
    };
    state.prepaidExpenses = list.map((p, i) => (i === idx ? updated : p));
    appendLog(state, 'accounting_gl', cur.code, actor, `Phân bổ TK 242 kỳ ${period}: Nợ ${cur.expenseAccountCode}/Có 242 (${amt.toLocaleString('vi-VN')}đ).`);
    saveFullState(state);
    res.json({ ok: true, prepaid: updated, journalCode, state });
  });

  // =========================================================================
  // 7. ACCOUNTING: EMPLOYEE ADVANCES & SETTLEMENT (TK 141)
  // =========================================================================
  app.post('/api/erp/accounting/advances', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ.` });
      return;
    }

    const employeeName = clampStr(body.employeeName, 100) || session.payload.fullName || 'Nhân viên';
    const purpose = clampStr(body.purpose, 200);
    const advanceAmountVnd = clampNum(body.advanceAmountVnd, 50_000, 500_000_000);
    if (!purpose) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung / mục đích tạm ứng.' });
      return;
    }

    const vaultId = clampStr(body.vaultId, 48) || 'vault_hq';
    const list = state.employeeAdvances || [];
    const code = `TU141-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Kế toán';
    const nowIso = new Date().toISOString();

    ensureGlAccount(state, '141', 'Tạm ứng nhân viên', 'asset');
    ensureGlAccount(state, '111', 'Tiền mặt tại quỹ', 'asset');
    const advanceJournalCode = `BT-TU-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    state.journalEntries = [
      {
        id: uid('je'),
        code: advanceJournalCode,
        date: today,
        reference: code,
        source: 'manual' as const,
        description: `Chi tạm ứng nhân viên ${employeeName}: ${purpose}`,
        lines: [
          { accountCode: '141', accountName: 'Tạm ứng nhân viên', debitVnd: advanceAmountVnd, creditVnd: 0 },
          { accountCode: '111', accountName: 'Tiền mặt tại quỹ', debitVnd: 0, creditVnd: advanceAmountVnd },
        ],
        totalVnd: advanceAmountVnd,
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const created: ErpEmployeeAdvance = {
      id: uid('adv'),
      code,
      date: today,
      employeeName,
      department: clampStr(body.department, 80) || 'Vận hành Chuỗi',
      purpose,
      vaultId,
      advanceAmountVnd,
      status: 'open',
      advanceJournalCode,
      createdAt: nowIso,
    };
    state.employeeAdvances = [created, ...list].slice(0, 150);
    appendLog(state, 'accounting_gl', code, actor, `Cấp tạm ứng TK 141 cho ${employeeName}: ${advanceAmountVnd.toLocaleString('vi-VN')}đ.`);
    saveFullState(state);
    res.json({ ok: true, advance: created, state });
  });

  app.post('/api/erp/accounting/advances/:id/settle', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ.` });
      return;
    }
    const list = state.employeeAdvances || [];
    const idx = list.findIndex((a) => a.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu tạm ứng.' });
      return;
    }
    const cur = list[idx];
    if (cur.status === 'settled') {
      res.status(400).json({ error: 'Phiếu tạm ứng này đã được hoàn ứng quyết toán.' });
      return;
    }

    const actualSpentVnd = clampNum(req.body?.actualSpentVnd, 0, 500_000_000);
    const diff = cur.advanceAmountVnd - actualSpentVnd; // >0 employee refunds cash, <0 company tops up
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const nowIso = new Date().toISOString();

    ensureGlAccount(state, '141', 'Tạm ứng nhân viên', 'asset');
    ensureGlAccount(state, '642', 'Chi phí quản lý doanh nghiệp', 'expense');
    ensureGlAccount(state, '111', 'Tiền mặt tại quỹ', 'asset');
    const settleJournalCode = `BT-HU-${String(state.journalEntries.length + 1).padStart(4, '0')}`;

    const lines: ErpJournalLine[] = [];
    if (actualSpentVnd > 0) {
      lines.push({
        accountCode: '642',
        accountName: 'Chi phí quản lý doanh nghiệp',
        debitVnd: actualSpentVnd,
        creditVnd: 0,
      });
    }
    if (diff > 0) {
      lines.push({
        accountCode: '111',
        accountName: 'Tiền mặt tại quỹ',
        debitVnd: diff,
        creditVnd: 0,
      });
      lines.push({
        accountCode: '141',
        accountName: 'Tạm ứng nhân viên',
        debitVnd: 0,
        creditVnd: cur.advanceAmountVnd,
      });
    } else if (diff < 0) {
      lines.push({
        accountCode: '141',
        accountName: 'Tạm ứng nhân viên',
        debitVnd: 0,
        creditVnd: cur.advanceAmountVnd,
      });
      lines.push({
        accountCode: '111',
        accountName: 'Tiền mặt tại quỹ',
        debitVnd: 0,
        creditVnd: Math.abs(diff),
      });
    } else {
      lines.push({
        accountCode: '141',
        accountName: 'Tạm ứng nhân viên',
        debitVnd: 0,
        creditVnd: cur.advanceAmountVnd,
      });
    }

    const totalDebit = lines.reduce((s, l) => s + l.debitVnd, 0);
    state.journalEntries = [
      {
        id: uid('je'),
        code: settleJournalCode,
        date: today,
        reference: cur.code,
        source: 'manual' as const,
        description: `Quyết toán hoàn ứng ${cur.code} — ${cur.employeeName} (Thực chi ${actualSpentVnd.toLocaleString('vi-VN')}đ)`,
        lines,
        totalVnd: totalDebit,
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const updated: ErpEmployeeAdvance = {
      ...cur,
      actualSpentVnd,
      refundOrTopupVnd: diff,
      status: 'settled',
      settleJournalCode,
      settledAt: nowIso,
      settledBy: actor,
    };
    state.employeeAdvances = list.map((a, i) => (i === idx ? updated : a));
    appendLog(
      state,
      'accounting_gl',
      cur.code,
      actor,
      `Quyết toán hoàn ứng ${cur.employeeName}: Thực chi ${actualSpentVnd.toLocaleString('vi-VN')}đ (${diff >= 0 ? `Thu hoàn ${diff.toLocaleString('vi-VN')}đ` : `Chi thêm ${Math.abs(diff).toLocaleString('vi-VN')}đ`}).`
    );
    saveFullState(state);
    res.json({ ok: true, advance: updated, state });
  });

  // =========================================================================
  // 8. ACCOUNTING: AUTOMATED MONTH-END CLOSING (511/521/632/641/642 -> 911 -> 421)
  // =========================================================================
  app.post('/api/erp/accounting/month-end-close', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const period = clampStr(req.body?.period, 7) || todayStr().slice(0, 7);
    const lockAfterClose = Boolean(req.body?.lockAfterClose);

    if (!/^\d{4}-\d{2}$/.test(period)) {
      res.status(400).json({ error: 'Kỳ kết chuyển phải theo định dạng YYYY-MM.' });
      return;
    }
    if (isAccountingPeriodLocked(state, period)) {
      res.status(423).json({ error: `Kỳ kế toán ${period} đã bị khóa sổ trước đó.` });
      return;
    }

    // Aggregate revenue / deductions / COGS / opex for the period (excluding prior closing entries)
    const periodJournals = (state.journalEntries || []).filter(
      (je) => je.date.startsWith(period) && !je.code.startsWith('BT-KC-')
    );
    let totalRevenueVnd = 0;
    let revenueDeductionsVnd = 0;
    let totalCogsVnd = 0;
    let totalOpexVnd = 0;

    for (const je of periodJournals) {
      for (const l of je.lines) {
        if (l.accountCode.startsWith('511') || l.accountCode.startsWith('515') || l.accountCode.startsWith('711')) {
          totalRevenueVnd += l.creditVnd - l.debitVnd;
        } else if (l.accountCode.startsWith('521')) {
          revenueDeductionsVnd += l.debitVnd - l.creditVnd;
        } else if (l.accountCode.startsWith('632')) {
          totalCogsVnd += l.debitVnd - l.creditVnd;
        } else if (
          l.accountCode.startsWith('641') ||
          l.accountCode.startsWith('642') ||
          l.accountCode.startsWith('635') ||
          l.accountCode.startsWith('811')
        ) {
          totalOpexVnd += l.debitVnd - l.creditVnd;
        }
      }
    }

    totalRevenueVnd = Math.max(0, totalRevenueVnd);
    revenueDeductionsVnd = Math.max(0, revenueDeductionsVnd);
    totalCogsVnd = Math.max(0, totalCogsVnd);
    totalOpexVnd = Math.max(0, totalOpexVnd);
    const netProfitVnd = totalRevenueVnd - revenueDeductionsVnd - totalCogsVnd - totalOpexVnd;

    const actor = session.payload.fullName || 'Kế toán trưởng';
    const nowIso = new Date().toISOString();
    const closingJournalCode = `BT-KC-${period.replace('-', '')}-${String((state.periodClosings || []).length + 1).padStart(2, '0')}`;

    ensureGlAccount(state, '911', 'Xác định kết quả kinh doanh', 'equity');
    ensureGlAccount(state, '421', 'Lợi nhuận sau thuế chưa phân phối', 'equity');

    const lines: ErpJournalLine[] = [];
    if (totalRevenueVnd > 0) {
      lines.push(
        { accountCode: '511', accountName: 'Doanh thu bán hàng & dịch vụ', debitVnd: totalRevenueVnd, creditVnd: 0 },
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: 0, creditVnd: totalRevenueVnd }
      );
    }
    if (revenueDeductionsVnd > 0) {
      lines.push(
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: revenueDeductionsVnd, creditVnd: 0 },
        { accountCode: '5212', accountName: 'Các khoản giảm trừ doanh thu', debitVnd: 0, creditVnd: revenueDeductionsVnd }
      );
    }
    if (totalCogsVnd > 0) {
      lines.push(
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: totalCogsVnd, creditVnd: 0 },
        { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: 0, creditVnd: totalCogsVnd }
      );
    }
    if (totalOpexVnd > 0) {
      lines.push(
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: totalOpexVnd, creditVnd: 0 },
        { accountCode: '642', accountName: 'Chi phí vận hành & quản lý', debitVnd: 0, creditVnd: totalOpexVnd }
      );
    }
    if (netProfitVnd > 0) {
      lines.push(
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: netProfitVnd, creditVnd: 0 },
        { accountCode: '421', accountName: 'Lợi nhuận sau thuế chưa phân phối', debitVnd: 0, creditVnd: netProfitVnd }
      );
    } else if (netProfitVnd < 0) {
      const loss = Math.abs(netProfitVnd);
      lines.push(
        { accountCode: '421', accountName: 'Lợi nhuận sau thuế chưa phân phối', debitVnd: loss, creditVnd: 0 },
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: 0, creditVnd: loss }
      );
    }

    if (lines.length > 0) {
      const totalDebit = lines.reduce((s, l) => s + l.debitVnd, 0);
      state.journalEntries = [
        {
          id: uid('je'),
          code: closingJournalCode,
          date: todayStr(),
          reference: `KC-${period}`,
          source: 'manual' as const,
          description: `Bút toán kết chuyển lãi/lỗ tự động cuối kỳ ${period} (→ TK 911 → TK 421)`,
          lines,
          totalVnd: totalDebit,
          createdBy: actor,
          createdAt: nowIso,
        },
        ...state.journalEntries,
      ].slice(0, 500);
    }

    // Optionally lock period
    if (lockAfterClose) {
      const periods = [...(state.accountingPeriods || [])];
      const pIdx = periods.findIndex((p) => p.period === period);
      const lockedObj = {
        id: pIdx >= 0 ? periods[pIdx].id : uid('per'),
        period,
        label: `Tháng ${period.slice(5, 7)} / ${period.slice(0, 4)}`,
        status: 'locked' as const,
        lockedBy: actor,
        lockedAt: nowIso,
        note: `Tự động khóa sổ sau khi kết chuyển ${closingJournalCode}`,
      };
      if (pIdx >= 0) periods[pIdx] = lockedObj;
      else periods.unshift(lockedObj);
      state.accountingPeriods = periods.slice(0, 60);
    }

    const closing: ErpPeriodClosing = {
      id: uid('pc'),
      period,
      closedAt: nowIso,
      closedBy: actor,
      totalRevenueVnd,
      revenueDeductionsVnd,
      totalCogsVnd,
      totalOpexVnd,
      netProfitVnd,
      closingJournalCode,
      lockedPeriod: lockAfterClose,
    };
    state.periodClosings = [
      closing,
      ...(state.periodClosings || []).filter((c) => c.period !== period),
    ].slice(0, 60);

    appendLog(
      state,
      'accounting_gl',
      closingJournalCode,
      actor,
      `Chạy kết chuyển cuối kỳ ${period}: Lãi/Lỗ ròng ${netProfitVnd.toLocaleString('vi-VN')}đ${lockAfterClose ? ' (Đã khóa sổ kỳ)' : ''}.`
    );
    saveFullState(state);
    res.json({ ok: true, closing, state });
  });
}
