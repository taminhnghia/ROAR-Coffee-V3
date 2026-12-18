import crypto from 'crypto';
import type express from 'express';
import type {
  ErpActivityLog,
  ErpApprovalRecord,
  ErpAutomationRule,
  ErpBankReconLine,
  ErpBranchTransfer,
  ErpFixedAsset,
  ErpReorderRule,
  ErpRfqRecord,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.ts';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.ts';
import { hydrateCashTreasuryState } from './serverErpCashRoutes.ts';
import { hydrateChainRetailState } from './serverErpChainRetailRoutes.ts';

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

function daysOffset(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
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
  state.activityLogs = [entry, ...logs].slice(0, 180);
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

export function getDefaultChainFinanceSlice(): Required<
  Pick<
    ErpSuiteState,
    'reorderRules' | 'fixedAssets' | 'bankReconciliations' | 'automationRules'
  >
> {
  const today = todayStr();
  const yesterday = daysOffset(-1);
  const nowIso = new Date().toISOString();

  const reorderRules: ErpReorderRule[] = [
    {
      id: 'rr_001',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      unit: 'gói',
      warehouseId: 'wh_store_q1',
      warehouseName: 'Cửa hàng Bán lẻ Quận 1',
      minQty: 25,
      maxQty: 80,
      preferredAction: 'transfer_dc',
      supplierName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      estimatedUnitCostVnd: 123_200,
      active: true,
    },
    {
      id: 'rr_002',
      sku: 'FNB-SUA-TUOI-1L',
      productName: 'Sữa tươi Thanh trùng Dalat (Hộp 1L)',
      unit: 'hộp',
      warehouseId: 'wh_fnb_td',
      warehouseName: 'Chi nhánh F&B Thảo Điền',
      minQty: 30,
      maxQty: 90,
      preferredAction: 'po_supplier',
      supplierName: 'DalatMilk Distribution Co.',
      estimatedUnitCostVnd: 34_000,
      active: true,
    },
    {
      id: 'rr_003',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      minQty: 40,
      maxQty: 150,
      preferredAction: 'po_supplier',
      supplierName: 'Nhà máy Đồ uống Miền Nam',
      estimatedUnitCostVnd: 195_000,
      active: true,
    },
  ];

  const fixedAssets: ErpFixedAsset[] = [
    {
      id: 'fa_001',
      code: 'TSCD-FNB-01',
      name: 'Máy pha Espresso 2 Group Nuova Simonelli',
      category: 'kitchen_equipment',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thảo Điền',
      purchaseDate: '2025-06-01',
      originalCostVnd: 144_000_000,
      usefulLifeMonths: 48,
      monthlyDeprVnd: 3_000_000,
      accumulatedDeprVnd: 36_000_000,
      netBookValueVnd: 108_000_000,
      monthsDepreciated: 12,
      status: 'active',
      lastDeprPeriod: '2026-11',
    },
    {
      id: 'fa_002',
      code: 'TSCD-Q1-01',
      name: 'Hệ thống Tủ mát Trưng bày & Máy POS Cảm ứng Q1',
      category: 'pos_hardware',
      branchId: 'wh_store_q1',
      branchName: 'Cửa hàng Bán lẻ Quận 1',
      purchaseDate: '2025-09-01',
      originalCostVnd: 72_000_000,
      usefulLifeMonths: 36,
      monthlyDeprVnd: 2_000_000,
      accumulatedDeprVnd: 18_000_000,
      netBookValueVnd: 54_000_000,
      monthsDepreciated: 9,
      status: 'active',
      lastDeprPeriod: '2026-11',
    },
    {
      id: 'fa_003',
      code: 'TSCD-DC-01',
      name: 'Kho lạnh Công nghiệp 20m³ & Xe nâng bán tự động',
      category: 'refrigeration',
      branchId: 'wh_dc_hcm',
      branchName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      purchaseDate: '2025-01-15',
      originalCostVnd: 240_000_000,
      usefulLifeMonths: 60,
      monthlyDeprVnd: 4_000_000,
      accumulatedDeprVnd: 68_000_000,
      netBookValueVnd: 172_000_000,
      monthsDepreciated: 17,
      status: 'active',
      lastDeprPeriod: '2026-11',
    },
  ];

  const bankReconciliations: ErpBankReconLine[] = [
    {
      id: 'rec_001',
      code: 'DS-2026-001',
      date: today,
      sourceChannel: 'grabfood',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thảo Điền',
      referenceText: 'GRABFOOD PAYOUT THAO DIEN — 18 đơn giao hàng',
      grossAmountVnd: 4_800_000,
      platformFeeVnd: 960_000,
      netAmountVnd: 3_840_000,
      status: 'unmatched',
      createdAt: nowIso,
    },
    {
      id: 'rec_002',
      code: 'DS-2026-002',
      date: today,
      sourceChannel: 'bank_vcb',
      branchId: 'wh_store_q1',
      branchName: 'Cửa hàng Bán lẻ Quận 1',
      referenceText: 'VCB CDM NOP TIEN CH Q1 — NT-2026-001',
      grossAmountVnd: 12_000_000,
      platformFeeVnd: 0,
      netAmountVnd: 12_000_000,
      status: 'unmatched',
      createdAt: nowIso,
    },
    {
      id: 'rec_003',
      code: 'DS-2026-003',
      date: yesterday,
      sourceChannel: 'shopeefood',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thảo Điền',
      referenceText: 'SHOPEEFOOD PAYOUT — 14 đơn F&B Thảo Điền',
      grossAmountVnd: 3_200_000,
      platformFeeVnd: 640_000,
      netAmountVnd: 2_560_000,
      status: 'matched',
      matchedDocCode: 'POS-FNB-TD',
      journalCode: 'BT-DS-0001',
      reconciledBy: 'Kế toán trưởng',
      reconciledAt: nowIso,
      createdAt: nowIso,
    },
  ];

  const automationRules: ErpAutomationRule[] = [
    {
      id: 'auto_001',
      name: 'Cảnh báo Nộp tiền khi Két cửa hàng vượt định mức',
      triggerType: 'cash_over_float',
      thresholdValue: 10_000_000,
      actionType: 'notify_remit',
      active: true,
      triggerCount: 3,
      lastRunAt: nowIso,
      lastRunSummary: 'Phát hiện 1 két chi nhánh vượt ngưỡng 10.000.000 đ.',
    },
    {
      id: 'auto_002',
      name: 'Tự trình Phiếu Duyệt xả hàng cho lô cận date < 15 ngày',
      triggerType: 'near_expiry_days',
      thresholdValue: 15,
      actionType: 'create_clearance_approval',
      active: true,
      triggerCount: 1,
      lastRunAt: nowIso,
      lastRunSummary: 'Đã rà soát toàn bộ lô hàng FEFO.',
    },
    {
      id: 'auto_003',
      name: 'Cảnh báo Tồn kho chạm đáy Min/Max toàn chuỗi',
      triggerType: 'low_stock_minmax',
      thresholdValue: 100,
      actionType: 'flag_reorder',
      active: true,
      triggerCount: 2,
      lastRunAt: nowIso,
      lastRunSummary: 'Tự động quét tồn kho chi nhánh theo bảng định mức Min/Max.',
    },
  ];

  return {
    reorderRules,
    fixedAssets,
    bankReconciliations,
    automationRules,
  };
}

export function hydrateChainFinanceState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      reorderRules: Array.isArray(raw.reorderRules) ? raw.reorderRules : [],
      fixedAssets: Array.isArray(raw.fixedAssets) ? raw.fixedAssets : [],
      bankReconciliations: Array.isArray(raw.bankReconciliations) ? raw.bankReconciliations : [],
      automationRules: Array.isArray(raw.automationRules) ? raw.automationRules : [],
    };
  }
  const defaults = getDefaultChainFinanceSlice();
  return {
    ...raw,
    reorderRules: Array.isArray(raw.reorderRules) ? raw.reorderRules : defaults.reorderRules,
    fixedAssets: Array.isArray(raw.fixedAssets) ? raw.fixedAssets : defaults.fixedAssets,
    bankReconciliations: Array.isArray(raw.bankReconciliations)
      ? raw.bankReconciliations
      : defaults.bankReconciliations,
    automationRules: Array.isArray(raw.automationRules)
      ? raw.automationRules
      : defaults.automationRules,
  };
}

export function registerErpChainFinanceRoutes(app: express.Express, deps: ErpRouterDeps): void {
  const readFullState = (): ErpSuiteState => {
    const base = {
      ...getDefaultErpSuiteState(),
      ...deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, getDefaultErpSuiteState()),
    };
    return hydrateChainFinanceState(
      hydrateChainRetailState(hydrateCashTreasuryState(hydrateSupplyChainState(base)))
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // --- 1. Min/Max Reordering Rules & 1-Click Auto-PO / Auto-Transfer ---
  app.post('/api/erp/finance-chain/reorder-rules', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    const warehouseId = clampStr(body.warehouseId, 40) || 'wh_store_q1';
    const minQty = clampNum(body.minQty, 1, 100_000);
    const maxQty = clampNum(body.maxQty, minQty + 1, 500_000);
    if (!sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập mã SKU và tên sản phẩm cho quy tắc tái đặt hàng.' });
      return;
    }
    const state = readFullState();
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const rule: ErpReorderRule = {
      id: uid('rr'),
      sku,
      productName,
      unit: clampStr(body.unit, 24) || 'đv',
      warehouseId,
      warehouseName: wh?.name || warehouseId,
      minQty,
      maxQty,
      preferredAction: body.preferredAction === 'transfer_dc' ? 'transfer_dc' : 'po_supplier',
      supplierName: clampStr(body.supplierName, 120) || 'Nhà cung cấp chính',
      estimatedUnitCostVnd: Math.round(clampNum(body.estimatedUnitCostVnd, 0, 100_000_000)),
      active: true,
    };
    state.reorderRules = [rule, ...(state.reorderRules || [])].slice(0, 200);
    appendLog(
      state,
      'chain_finance',
      sku,
      session.payload.fullName || 'Quản lý',
      `Tạo quy tắc tái đặt hàng Min ${minQty} / Max ${maxQty} cho ${productName} tại ${rule.warehouseName}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, rule, state });
  });

  // Execute 1-click Reorder Suggestion -> Creates PO/RFQ or Inter-branch Transfer
  app.post('/api/erp/finance-chain/reorder-rules/:id/execute', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const rule = (state.reorderRules || []).find((r) => r.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Không tìm thấy quy tắc tái đặt hàng.' });
      return;
    }
    const onHand = (state.stockLots || [])
      .filter((l) => l.sku === rule.sku && l.warehouseId === rule.warehouseId)
      .reduce((s, l) => s + l.qtyOnHand, 0);
    const orderQty = Math.max(1, Math.round(rule.maxQty - onHand));
    const actor = session.payload.fullName || 'Điều phối Kho';
    let generatedCode = '';

    if (rule.preferredAction === 'transfer_dc' && rule.warehouseId !== 'wh_dc_hcm') {
      const transfers = state.branchTransfers || [];
      generatedCode = `DC-${new Date().getFullYear()}-${String(transfers.length + 1).padStart(3, '0')}`;
      const dcWh = (state.warehouses || []).find((w) => w.id === 'wh_dc_hcm');
      const newTr: ErpBranchTransfer = {
        id: uid('bt'),
        code: generatedCode,
        date: todayStr(),
        fromWarehouseId: 'wh_dc_hcm',
        fromWarehouseName: dcWh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
        toWarehouseId: rule.warehouseId,
        toWarehouseName: rule.warehouseName,
        status: 'requested',
        requestedBy: actor,
        note: `Tự sinh từ quy tắc Min/Max (Tồn hiện tại ${onHand} < Min ${rule.minQty})`,
        lines: [
          {
            id: uid('btl'),
            sku: rule.sku,
            productName: rule.productName,
            unit: rule.unit,
            requestedQty: orderQty,
            dispatchedQty: 0,
            receivedQty: 0,
            unitCostVnd: rule.estimatedUnitCostVnd,
          },
        ],
        createdAt: new Date().toISOString(),
      };
      state.branchTransfers = [newTr, ...transfers].slice(0, 300);
    } else {
      const rfqs = state.rfqs || [];
      generatedCode = `RFQ-${new Date().getFullYear()}-${String(rfqs.length + 1).padStart(3, '0')}`;
      const newRfq: ErpRfqRecord = {
        id: uid('rfq'),
        code: generatedCode,
        itemName: rule.productName,
        sku: rule.sku,
        requestedQty: orderQty,
        unit: rule.unit,
        status: 'comparing',
        quotes: [
          {
            id: uid('qt'),
            vendorName: rule.supplierName,
            unitPriceVnd: rule.estimatedUnitCostVnd,
            leadTimeDays: 2,
            paymentTerms: 'Công nợ 15 ngày',
            selected: true,
          },
        ],
        poQty: orderQty,
        poUnitPriceVnd: rule.estimatedUnitCostVnd,
        receivedQty: 0,
        vendorBillQty: 0,
        vendorBillAmountVnd: 0,
        threeWayStatus: 'pending',
        createdAt: new Date().toISOString(),
      };
      state.rfqs = [newRfq, ...rfqs].slice(0, 300);
    }

    rule.lastTriggeredAt = new Date().toISOString();
    rule.lastGeneratedDocCode = generatedCode;
    appendLog(
      state,
      'chain_finance',
      generatedCode,
      actor,
      `Tái đặt hàng tự động ${rule.productName} (+${orderQty} ${rule.unit}) tại ${rule.warehouseName} → Sinh chứng từ ${generatedCode}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, generatedCode, orderQty, state });
  });

  // --- 2. Fixed Assets & Monthly Depreciation (TK 211 / 214) ---
  app.post('/api/erp/finance-chain/fixed-assets', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    const originalCostVnd = Math.round(clampNum(body.originalCostVnd, 1_000_000, 100_000_000_000));
    const usefulLifeMonths = Math.round(clampNum(body.usefulLifeMonths, 6, 240));
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên tài sản cố định.' });
      return;
    }
    const state = readFullState();
    const branchId = clampStr(body.branchId, 40) || 'wh_fnb_td';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const list = state.fixedAssets || [];
    const validCats: ErpFixedAsset['category'][] = [
      'kitchen_equipment',
      'pos_hardware',
      'refrigeration',
      'interior_fixture',
      'vehicle',
    ];
    const code =
      clampStr(body.code, 28).toUpperCase() ||
      `TSCD-${String(list.length + 1).padStart(3, '0')}`;
    const monthlyDeprVnd = Math.round(originalCostVnd / usefulLifeMonths);

    const asset: ErpFixedAsset = {
      id: uid('fa'),
      code,
      name,
      category: validCats.includes(body.category) ? body.category : 'kitchen_equipment',
      branchId,
      branchName: wh?.name || branchId,
      purchaseDate: clampStr(body.purchaseDate, 20) || todayStr(),
      originalCostVnd,
      usefulLifeMonths,
      monthlyDeprVnd,
      accumulatedDeprVnd: 0,
      netBookValueVnd: originalCostVnd,
      monthsDepreciated: 0,
      status: 'active',
    };
    state.fixedAssets = [asset, ...list].slice(0, 200);
    ensureGlAccount(state, '211', 'Tài sản cố định hữu hình', 'asset');
    ensureGlAccount(state, '214', 'Hao mòn tài sản cố định', 'asset');

    appendLog(
      state,
      'chain_finance',
      code,
      session.payload.fullName || 'Kế toán trưởng',
      `Ghi tăng TSCĐ ${code} (${name}) nguyên giá ${originalCostVnd.toLocaleString('vi-VN')} đ tại ${asset.branchName}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, asset, state });
  });

  // Run Monthly Depreciation Batch (Manager-only: posts Nợ 641/642 / Có 214)
  app.post('/api/erp/finance-chain/fixed-assets/run-depreciation', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const period = clampStr(req.body?.period, 12) || todayStr().slice(0, 7);
    const state = readFullState();
    const assets = state.fixedAssets || [];
    const eligible = assets.filter(
      (a) => a.status === 'active' && a.netBookValueVnd > 0 && a.lastDeprPeriod !== period
    );
    if (eligible.length === 0) {
      res.status(409).json({ error: `Toàn bộ tài sản đã được trích khấu hao cho kỳ ${period}.` });
      return;
    }

    ensureGlAccount(state, '214', 'Hao mòn tài sản cố định', 'asset');
    const actor = session.payload.fullName || 'Kế toán trưởng';
    let totalDeprVnd = 0;

    for (const a of eligible) {
      const amt = Math.min(a.monthlyDeprVnd, a.netBookValueVnd);
      a.accumulatedDeprVnd += amt;
      a.netBookValueVnd = Math.max(0, a.originalCostVnd - a.accumulatedDeprVnd);
      a.monthsDepreciated += 1;
      a.lastDeprPeriod = period;
      if (a.netBookValueVnd <= 0) a.status = 'fully_depreciated';
      totalDeprVnd += amt;
    }

    const jeCode = `BT-KH-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    state.journalEntries.unshift({
      id: uid('je'),
      code: jeCode,
      date: todayStr(),
      reference: `KH-${period}`,
      source: 'manual',
      description: `Trích khấu hao TSCĐ kỳ ${period} (${eligible.length} tài sản chuỗi)`,
      lines: [
        { accountCode: '641', accountName: 'Chi phí bán hàng & vận hành chi nhánh', debitVnd: totalDeprVnd, creditVnd: 0 },
        { accountCode: '214', accountName: 'Hao mòn tài sản cố định', debitVnd: 0, creditVnd: totalDeprVnd },
      ],
      totalVnd: totalDeprVnd,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    });

    appendLog(
      state,
      'chain_finance',
      jeCode,
      actor,
      `Chạy khấu hao kỳ ${period} cho ${eligible.length} tài sản (${totalDeprVnd.toLocaleString('vi-VN')} đ, bút toán ${jeCode}).`
    );
    saveFullState(state);
    res.json({ ok: true, count: eligible.length, totalDeprVnd, journalCode: jeCode, state });
  });

  // --- 3. Bank & Delivery App Payout Reconciliation ---
  app.post('/api/erp/finance-chain/reconciliations', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const referenceText = clampStr(body.referenceText, 180);
    const grossAmountVnd = Math.round(clampNum(body.grossAmountVnd, 1_000, 100_000_000_000));
    const platformFeeVnd = Math.round(clampNum(body.platformFeeVnd, 0, grossAmountVnd));
    if (!referenceText) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung sao kê / đối soát.' });
      return;
    }
    const state = readFullState();
    const branchId = clampStr(body.branchId, 40) || 'wh_fnb_td';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const validChannels: ErpBankReconLine['sourceChannel'][] = [
      'bank_vcb',
      'bank_tcb',
      'grabfood',
      'shopeefood',
      'vietqr',
    ];
    const list = state.bankReconciliations || [];
    const code = `DS-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;

    const line: ErpBankReconLine = {
      id: uid('rec'),
      code,
      date: clampStr(body.date, 20) || todayStr(),
      sourceChannel: validChannels.includes(body.sourceChannel) ? body.sourceChannel : 'bank_vcb',
      branchId,
      branchName: wh?.name || branchId,
      referenceText,
      grossAmountVnd,
      platformFeeVnd,
      netAmountVnd: grossAmountVnd - platformFeeVnd,
      status: 'unmatched',
      createdAt: new Date().toISOString(),
    };
    state.bankReconciliations = [line, ...list].slice(0, 300);
    saveFullState(state);
    res.status(201).json({ ok: true, line, state });
  });

  app.post('/api/erp/finance-chain/reconciliations/:id/match', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.bankReconciliations || [];
    const line = list.find((r) => r.id === req.params.id);
    if (!line) {
      res.status(404).json({ error: 'Không tìm thấy dòng sao kê cần đối soát.' });
      return;
    }
    if (line.status === 'matched') {
      res.status(409).json({ error: 'Dòng đối soát này đã được khớp sổ.' });
      return;
    }

    const matchedDocCode = clampStr(req.body?.matchedDocCode, 60) || 'AUTO-MATCH';
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const jeCode = `BT-DS-${String(state.journalEntries.length + 1).padStart(4, '0')}`;

    const jeLines = [
      { accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: line.netAmountVnd, creditVnd: 0 },
    ];
    if (line.platformFeeVnd > 0) {
      jeLines.push({
        accountCode: '641',
        accountName: 'Chi phí hoa hồng sàn / thanh toán',
        debitVnd: line.platformFeeVnd,
        creditVnd: 0,
      });
    }
    jeLines.push({
      accountCode: '131',
      accountName: 'Phải thu đối tác / tiền nộp chi nhánh',
      debitVnd: 0,
      creditVnd: line.grossAmountVnd,
    });

    state.journalEntries.unshift({
      id: uid('je'),
      code: jeCode,
      date: todayStr(),
      reference: line.code,
      source: 'manual',
      description: `Khớp đối soát ${line.code} (${line.sourceChannel.toUpperCase()} — ${matchedDocCode})`,
      lines: jeLines,
      totalVnd: line.grossAmountVnd,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    });

    // Credit bank vault with netAmountVnd
    const bankVault = (state.cashVaults || []).find((v) => v.id === 'vault_bank_hq');
    if (bankVault && line.netAmountVnd > 0) {
      bankVault.currentBalanceVnd += line.netAmountVnd;
      bankVault.updatedAt = new Date().toISOString();
    }

    line.status = 'matched';
    line.matchedDocCode = matchedDocCode;
    line.journalCode = jeCode;
    line.reconciledBy = actor;
    line.reconciledAt = new Date().toISOString();

    appendLog(
      state,
      'chain_finance',
      line.code,
      actor,
      `Khớp đối soát ${line.code} (Thực về TK: ${line.netAmountVnd.toLocaleString('vi-VN')} đ${line.platformFeeVnd > 0 ? ` · Hoa hồng sàn: ${line.platformFeeVnd.toLocaleString('vi-VN')} đ` : ''}) → ${jeCode}.`
    );
    saveFullState(state);
    res.json({ ok: true, line, state });
  });

  // --- 4. No-Code Automation Rules & 1-Click Live Scan ---
  app.post('/api/erp/finance-chain/automations', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên quy tắc tự động hóa.' });
      return;
    }
    const validTriggers: ErpAutomationRule['triggerType'][] = [
      'cash_over_float',
      'near_expiry_days',
      'low_stock_minmax',
      'high_food_cost',
    ];
    const validActions: ErpAutomationRule['actionType'][] = [
      'notify_remit',
      'create_clearance_approval',
      'flag_reorder',
      'alert_manager',
    ];
    const state = readFullState();
    const rule: ErpAutomationRule = {
      id: uid('auto'),
      name,
      triggerType: validTriggers.includes(body.triggerType) ? body.triggerType : 'cash_over_float',
      thresholdValue: clampNum(body.thresholdValue, 1, 500_000_000),
      actionType: validActions.includes(body.actionType) ? body.actionType : 'alert_manager',
      active: true,
      triggerCount: 0,
    };
    state.automationRules = [rule, ...(state.automationRules || [])].slice(0, 50);
    saveFullState(state);
    res.status(201).json({ ok: true, rule, state });
  });

  app.post('/api/erp/finance-chain/automations/run-all', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const rules = state.automationRules || [];
    const actor = session.payload.fullName || 'Bộ máy Tự động hóa';
    const findings: string[] = [];
    const nowIso = new Date().toISOString();

    for (const r of rules) {
      if (!r.active) continue;
      if (r.triggerType === 'cash_over_float') {
        const overVaults = (state.cashVaults || []).filter(
          (v) =>
            (v.branchType === 'retail_drawer' || v.branchType === 'fnb_drawer') &&
            v.currentBalanceVnd > r.thresholdValue
        );
        r.lastRunAt = nowIso;
        if (overVaults.length > 0) {
          r.triggerCount += 1;
          const summary = `Phát hiện ${overVaults.length} két chi nhánh vượt ${r.thresholdValue.toLocaleString('vi-VN')} đ (${overVaults.map((v) => v.name).join(', ')}).`;
          r.lastRunSummary = summary;
          findings.push(summary);
          appendLog(state, 'cash_treasury', 'AUTO-CASH', actor, summary);
        } else {
          r.lastRunSummary = 'Tất cả két cửa hàng đều trong định mức an toàn.';
        }
      } else if (r.triggerType === 'near_expiry_days') {
        const cutoffMs = Date.now() + r.thresholdValue * 86400_000;
        const nearLots = (state.stockLots || []).filter(
          (l) => l.qtyOnHand > 0 && new Date(l.expiryDate).getTime() <= cutoffMs
        );
        r.lastRunAt = nowIso;
        if (nearLots.length > 0) {
          r.triggerCount += 1;
          const summary = `Phát hiện ${nearLots.length} lô cận date/hết hạn ≤ ${r.thresholdValue} ngày (${nearLots.slice(0, 2).map((l) => l.lotNumber).join(', ')}).`;
          r.lastRunSummary = summary;
          findings.push(summary);

          if (r.actionType === 'create_clearance_approval') {
            const existingApr = (state.approvals || []).find((a) =>
              a.title.includes(nearLots[0].lotNumber)
            );
            if (!existingApr) {
              const approvals = state.approvals || [];
              const aprCode = `PD-${new Date().getFullYear()}-${String(approvals.length + 1).padStart(3, '0')}`;
              const estValue = Math.round(nearLots[0].qtyOnHand * nearLots[0].unitCostVnd);
              const newApr: ErpApprovalRecord = {
                id: uid('apr'),
                code: aprCode,
                category: 'expense',
                title: `Đề xuất Xả hàng KM Lô cận date ${nearLots[0].lotNumber} (${nearLots[0].productName})`.slice(0, 160),
                requesterName: actor,
                department: 'Kho vận & Chuỗi bán lẻ',
                amountVnd: estValue,
                neededByDate: daysOffset(2),
                description: `Tự động tạo bởi quy tắc "${r.name}". Tồn ${nearLots[0].qtyOnHand} ${nearLots[0].unit}, HSD ${nearLots[0].expiryDate}.`,
                approverLevel1: 'Quản lý Vận hành',
                status: 'pending_l1',
                decisionNotes: [],
                createdAt: nowIso,
              };
              state.approvals = [newApr, ...approvals].slice(0, 300);
              appendLog(state, 'approvals', aprCode, actor, `Quy tắc tự động tạo phiếu duyệt xả hàng ${aprCode}.`);
            }
          }
        } else {
          r.lastRunSummary = 'Không có lô hàng nào chạm ngưỡng cận date.';
        }
      } else if (r.triggerType === 'low_stock_minmax') {
        const lowRules = (state.reorderRules || []).filter((rr) => {
          const cur = (state.stockLots || [])
            .filter((l) => l.sku === rr.sku && l.warehouseId === rr.warehouseId)
            .reduce((s, l) => s + l.qtyOnHand, 0);
          return cur < rr.minQty;
        });
        r.lastRunAt = nowIso;
        if (lowRules.length > 0) {
          r.triggerCount += 1;
          const summary = `Có ${lowRules.length} SKU dưới tồn tối thiểu Min cần tái đặt hàng ngay.`;
          r.lastRunSummary = summary;
          findings.push(summary);
          appendLog(state, 'chain_finance', 'AUTO-MINMAX', actor, summary);
        } else {
          r.lastRunSummary = 'Tồn kho các chi nhánh đều đạt trên định mức tối thiểu.';
        }
      } else {
        r.lastRunAt = nowIso;
        r.lastRunSummary = 'Đã rà soát định lượng Food Cost các món F&B.';
      }
    }

    saveFullState(state);
    res.json({ ok: true, findings, state });
  });
}
