import crypto from 'crypto';
import type express from 'express';
import type {
  ErpActivityLog,
  ErpDebtEntry,
  ErpLandedCost,
  ErpLandedCostAllocation,
  ErpPurchaseRequisition,
  ErpPurchaseReturn,
  ErpRfqRecord,
  ErpSalesCommissionRule,
  ErpSalesOrder,
  ErpSalesPricelist,
  ErpSalesQuotation,
  ErpSalesQuotationLine,
  ErpSalesReturn,
  ErpStockLot,
  ErpStockMove,
  ErpStockReservation,
  ErpSubModuleId,
  ErpSuiteState,
  ErpVendorPricelist,
  ErpWarehouseTransfer,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.js';
import {
  computeActualSalesValuation,
  deductStockFefo,
  getAvailableValidStockBySku,
  hydrateSupplyChainState,
  reconcileOrderDebtAndDeposits,
} from './serverErpSupplyChainRoutes.js';
import { hydrateCashTreasuryState } from './serverErpCashRoutes.js';
import { hydrateChainRetailState } from './serverErpChainRetailRoutes.js';
import { hydrateChainFinanceState } from './serverErpChainFinanceRoutes.js';
import { hydrateStoreOmniState, isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.js';
import { hydrateDmsGovState } from './serverErpDmsGovRoutes.js';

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

function plusDays(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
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

export function getDefaultProcSalesProSlice(): Required<
  Pick<
    ErpSuiteState,
    | 'purchaseRequisitions'
    | 'vendorPricelists'
    | 'purchaseReturns'
    | 'landedCosts'
    | 'salesQuotations'
    | 'salesPricelists'
    | 'salesReturns'
    | 'salesCommissionRules'
  >
> {
  const today = todayStr();
  const nowIso = new Date().toISOString();

  const purchaseRequisitions: ErpPurchaseRequisition[] = [
    {
      id: 'pr_001',
      code: 'PR-2026-001',
      date: today,
      branchId: 'wh_store_q1',
      branchName: 'Cửa hàng Bán lẻ Quận 1',
      requesterName: 'Lê Hoàng Nam',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      qty: 40,
      estimatedUnitPriceVnd: 185000,
      neededByDate: plusDays(3),
      urgency: 'urgent',
      status: 'approved',
      approvedBy: 'Ban Giám đốc',
      note: 'Tồn kệ Quận 1 giảm nhanh cuối tuần, cần gom đơn mua sỉ.',
      createdAt: nowIso,
    },
    {
      id: 'pr_002',
      code: 'PR-2026-002',
      date: today,
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thủ Đức',
      requesterName: 'Nguyễn Thảo Vy',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      qty: 30,
      estimatedUnitPriceVnd: 185000,
      neededByDate: plusDays(4),
      urgency: 'normal',
      status: 'approved',
      approvedBy: 'Ban Giám đốc',
      note: 'Bổ sung bán mang đi & combo giao hàng.',
      createdAt: nowIso,
    },
    {
      id: 'pr_003',
      code: 'PR-2026-003',
      date: today,
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thủ Đức',
      requesterName: 'Nguyễn Thảo Vy',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      unit: 'gói',
      qty: 60,
      estimatedUnitPriceVnd: 138000,
      neededByDate: plusDays(5),
      urgency: 'normal',
      status: 'pending',
      note: 'Đặt bổ sung nguyên liệu pha chế tuần sau.',
      createdAt: nowIso,
    },
  ];

  const vendorPricelists: ErpVendorPricelist[] = [
    {
      id: 'vpl_001',
      code: 'HDK-NCC-001',
      vendorName: 'Công ty TNHH Nông sản Cầu Đất',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      unit: 'gói',
      minQty: 50,
      contractPriceVnd: 135000,
      leadTimeDays: 3,
      validFrom: `${today.slice(0, 4)}-01-01`,
      validTo: `${today.slice(0, 4)}-12-31`,
      active: true,
      note: 'Hợp đồng khung năm — cố định giá khi đặt tối thiểu 50 gói/đợt.',
    },
    {
      id: 'vpl_002',
      code: 'HDK-NCC-002',
      vendorName: 'Nhà máy Đồ uống Tân Hiệp Xanh',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      minQty: 50,
      contractPriceVnd: 182000,
      leadTimeDays: 2,
      validFrom: `${today.slice(0, 4)}-01-01`,
      validTo: `${today.slice(0, 4)}-12-31`,
      active: true,
      note: 'Giá chiết khấu gom đơn đa chi nhánh >= 50 thùng.',
    },
  ];

  const purchaseReturns: ErpPurchaseReturn[] = [
    {
      id: 'pret_001',
      code: 'THN-2026-001',
      date: today,
      poCode: 'RFQ-2026-001',
      vendorName: 'Công ty TNHH Nông sản Cầu Đất',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      unit: 'gói',
      returnQty: 5,
      unitCostVnd: 135000,
      vatRatePct: 8,
      totalDebitNoteVnd: 729000,
      reason: 'damaged_transit',
      journalCode: 'BT-THN-0001',
      actorName: 'Trần Quốc Bảo',
      createdAt: nowIso,
    },
  ];

  const landedCosts: ErpLandedCost[] = [
    {
      id: 'lc_001',
      code: 'CPMH-2026-001',
      date: today,
      poCode: 'RFQ-2026-001',
      costType: 'freight',
      vendorName: 'Vận tải Bắc Nam Logistics',
      splitMethod: 'by_value',
      totalCostVnd: 2_400_000,
      allocations: [
        {
          lotId: 'lot_ara_01',
          sku: 'NEXO-ARA-500',
          lotNumber: 'LOT-ARA-2601',
          productName: 'Cà phê Arabica Đặc sản 500g',
          qtyOnHand: 120,
          allocatedCostVnd: 2_400_000,
          newUnitCostVnd: 155000,
        },
      ],
      journalCode: 'BT-LC-0001',
      actorName: 'Kế toán kho',
      createdAt: nowIso,
    },
  ];

  const salesPricelists: ErpSalesPricelist[] = [
    {
      id: 'spl_001',
      code: 'BG-GT-2026',
      name: 'Chính sách Đại lý GT — Mua 10 thùng CK 5% & Mua 20 tặng 1',
      channel: 'distributor_gt',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      minQty: 10,
      tierUnitPriceVnd: 260000,
      discountPct: 5,
      buyQtyForBonus: 20,
      bonusQty: 1,
      validFrom: `${today.slice(0, 4)}-01-01`,
      validTo: `${today.slice(0, 4)}-12-31`,
      active: true,
    },
    {
      id: 'spl_002',
      code: 'BG-HORECA-2026',
      name: 'Bảng giá sỉ F&B / HORECA — Arabica Đặc sản từ 30 gói',
      channel: 'fnb_b2b',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      minQty: 30,
      tierUnitPriceVnd: 215000,
      discountPct: 4,
      buyQtyForBonus: 50,
      bonusQty: 2,
      validFrom: `${today.slice(0, 4)}-01-01`,
      validTo: `${today.slice(0, 4)}-12-31`,
      active: true,
    },
  ];

  const salesQuotations: ErpSalesQuotation[] = [
    {
      id: 'sq_001',
      code: 'BG-2026-001',
      date: today,
      validUntil: plusDays(14),
      customerName: 'Siêu thị Thực phẩm Sạch An Phú Mart',
      customerPhone: '0932 770 118',
      channel: 'supermarket_mt',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      paymentTerms: 'net_15',
      lines: [
        {
          id: 'sql_001',
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
          unit: 'thùng',
          qty: 40,
          bonusQty: 2,
          unitPriceVnd: 260000,
          discountPct: 5,
          lineTotalVnd: 9_880_000,
        },
      ],
      subtotalVnd: 10_400_000,
      discountVnd: 520_000,
      totalVnd: 9_880_000,
      status: 'sent',
      salesRep: 'Nguyễn Minh Anh',
      note: 'Giao hàng miễn phí nội thành TP.HCM, hạn sử dụng còn trên 80%.',
      createdAt: nowIso,
    },
  ];

  const salesReturns: ErpSalesReturn[] = [
    {
      id: 'sret_001',
      code: 'THB-2026-001',
      date: today,
      soCode: 'SO-2026-001',
      customerName: 'Chuỗi Café Sài Gòn',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      returnQty: 2,
      unitPriceVnd: 260000,
      unitCostVnd: 182000,
      creditNoteVnd: 520000,
      disposition: 'restock',
      reason: 'damaged',
      journalCode: 'BT-THB-0001',
      actorName: 'Nguyễn Minh Anh',
      createdAt: nowIso,
    },
  ];

  const salesCommissionRules: ErpSalesCommissionRule[] = [
    {
      id: 'com_001',
      salesRep: 'Nguyễn Minh Anh',
      channel: 'all',
      commissionPct: 2.5,
      monthlyTargetVnd: 120_000_000,
      bonusOverTargetPct: 1.0,
      active: true,
    },
    {
      id: 'com_002',
      salesRep: 'Phạm Quang Huy',
      channel: 'distributor_gt',
      commissionPct: 2.0,
      monthlyTargetVnd: 80_000_000,
      bonusOverTargetPct: 1.0,
      active: true,
    },
  ];

  return {
    purchaseRequisitions,
    vendorPricelists,
    purchaseReturns,
    landedCosts,
    salesQuotations,
    salesPricelists,
    salesReturns,
    salesCommissionRules,
  };
}

export function hydrateProcSalesProState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      purchaseRequisitions: Array.isArray(raw.purchaseRequisitions) ? raw.purchaseRequisitions : [],
      vendorPricelists: Array.isArray(raw.vendorPricelists) ? raw.vendorPricelists : [],
      purchaseReturns: Array.isArray(raw.purchaseReturns) ? raw.purchaseReturns : [],
      landedCosts: Array.isArray(raw.landedCosts) ? raw.landedCosts : [],
      salesQuotations: Array.isArray(raw.salesQuotations) ? raw.salesQuotations : [],
      salesPricelists: Array.isArray(raw.salesPricelists) ? raw.salesPricelists : [],
      salesReturns: Array.isArray(raw.salesReturns) ? raw.salesReturns : [],
      salesCommissionRules: Array.isArray(raw.salesCommissionRules) ? raw.salesCommissionRules : [],
    };
  }
  const d = getDefaultProcSalesProSlice();
  return {
    ...raw,
    purchaseRequisitions:
      Array.isArray(raw.purchaseRequisitions) && raw.purchaseRequisitions.length > 0
        ? raw.purchaseRequisitions
        : d.purchaseRequisitions,
    vendorPricelists:
      Array.isArray(raw.vendorPricelists) && raw.vendorPricelists.length > 0
        ? raw.vendorPricelists
        : d.vendorPricelists,
    purchaseReturns:
      Array.isArray(raw.purchaseReturns) && raw.purchaseReturns.length > 0
        ? raw.purchaseReturns
        : d.purchaseReturns,
    landedCosts:
      Array.isArray(raw.landedCosts) && raw.landedCosts.length > 0
        ? raw.landedCosts
        : d.landedCosts,
    salesQuotations:
      Array.isArray(raw.salesQuotations) && raw.salesQuotations.length > 0
        ? raw.salesQuotations
        : d.salesQuotations,
    salesPricelists:
      Array.isArray(raw.salesPricelists) && raw.salesPricelists.length > 0
        ? raw.salesPricelists
        : d.salesPricelists,
    salesReturns:
      Array.isArray(raw.salesReturns) && raw.salesReturns.length > 0
        ? raw.salesReturns
        : d.salesReturns,
    salesCommissionRules:
      Array.isArray(raw.salesCommissionRules) && raw.salesCommissionRules.length > 0
        ? raw.salesCommissionRules
        : d.salesCommissionRules,
  };
}

export function registerErpProcSalesProRoutes(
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
    return hydrateProcSalesProState(
      hydrateDmsGovState(
        hydrateStoreOmniState(
          hydrateChainFinanceState(
            hydrateChainRetailState(hydrateCashTreasuryState(hydrateSupplyChainState(base)))
          )
        )
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // 1. PURCHASE REQUISITIONS (PR) & MULTI-BRANCH CONSOLIDATION TO PO
  // =========================================================================
  app.post('/api/erp/purchasing/prs', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    if (!sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập mã SKU và tên hàng cần đề nghị mua.' });
      return;
    }
    const branchId = clampStr(body.branchId, 48) || 'wh_store_q1';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const list = state.purchaseRequisitions || [];
    const code = `PR-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Nhân viên chi nhánh';

    const created: ErpPurchaseRequisition = {
      id: uid('pr'),
      code,
      date: todayStr(),
      branchId,
      branchName: wh?.name || 'Cửa hàng Bán lẻ Quận 1',
      requesterName: actor,
      sku,
      productName,
      unit: clampStr(body.unit, 20) || 'thùng',
      qty: clampNum(body.qty, 1, 1_000_000),
      estimatedUnitPriceVnd: clampNum(body.estimatedUnitPriceVnd, 1000, 500_000_000),
      neededByDate: clampStr(body.neededByDate, 10) || plusDays(3),
      urgency: body.urgency === 'urgent' ? 'urgent' : 'normal',
      status: 'pending',
      note: clampStr(body.note, 240),
      createdAt: new Date().toISOString(),
    };
    state.purchaseRequisitions = [created, ...list].slice(0, 200);
    appendLog(state, 'procurement_rfq', code, actor, `Tạo đề nghị mua hàng ${sku} (SL ${created.qty}) tại ${created.branchName}.`);
    saveFullState(state);
    res.json({ ok: true, pr: created, state });
  });

  app.patch('/api/erp/purchasing/prs/:id/approve', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.purchaseRequisitions || [];
    const idx = list.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy đề nghị mua hàng.' });
      return;
    }
    const cur = list[idx];
    if (cur.status !== 'pending') {
      res.status(400).json({ error: 'Đề nghị mua hàng không còn ở trạng thái chờ duyệt.' });
      return;
    }
    const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
    const actor = session.payload.fullName || 'Quản lý Mua hàng';
    const updated: ErpPurchaseRequisition = {
      ...cur,
      status: decision,
      approvedBy: actor,
    };
    state.purchaseRequisitions = list.map((p, i) => (i === idx ? updated : p));
    appendLog(
      state,
      'procurement_rfq',
      cur.code,
      actor,
      `${decision === 'approved' ? 'Duyệt' : 'Từ chối'} đề nghị mua hàng ${cur.code} (${cur.sku}).`
    );
    saveFullState(state);
    res.json({ ok: true, pr: updated, state });
  });

  app.post('/api/erp/purchasing/prs/consolidate', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const prIds: string[] = Array.isArray(body.prIds) ? body.prIds.map((x: unknown) => clampStr(x, 64)) : [];
    const vendorName = clampStr(body.vendorName, 140);
    const unitPriceVnd = clampNum(body.unitPriceVnd, 1000, 500_000_000);
    if (prIds.length === 0 || !vendorName) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 PR đã duyệt và nhập tên nhà cung cấp.' });
      return;
    }
    const state = readFullState();
    const prs = state.purchaseRequisitions || [];
    const selected = prs.filter((p) => prIds.includes(p.id) && p.status === 'approved');
    if (selected.length === 0) {
      res.status(400).json({ error: 'Không có PR nào ở trạng thái đã duyệt trong danh sách chọn.' });
      return;
    }
    const firstSku = selected[0].sku;
    if (selected.some((p) => p.sku !== firstSku)) {
      res.status(400).json({ error: 'Chỉ gom chung các PR cùng mã SKU để chốt 1 đơn PO tổng.' });
      return;
    }

    const totalQty = selected.reduce((s, p) => s + p.qty, 0);
    // Check Blanket Contract / Vendor Pricelist breach warning
    const activeContract = (state.vendorPricelists || []).find(
      (vp) =>
        vp.active &&
        vp.sku === firstSku &&
        vp.vendorName.toLowerCase().includes(vendorName.toLowerCase().slice(0, 10)) &&
        totalQty >= vp.minQty
    );
    let priceWarning: string | undefined;
    if (activeContract && unitPriceVnd > activeContract.contractPriceVnd) {
      priceWarning = `Cảnh báo: Đơn giá PO (${unitPriceVnd.toLocaleString('vi-VN')}đ) vượt giá Hợp đồng khung ${activeContract.code} (${activeContract.contractPriceVnd.toLocaleString('vi-VN')}đ).`;
    }

    const nowIso = new Date().toISOString();
    const actor = session.payload.fullName || 'Quản lý Mua hàng';
    const poCode = `PO-GOM-${String((state.rfqs || []).length + 1).padStart(3, '0')}`;
    const wtCode = `PN-GOM-${String((state.warehouseTransfers || []).length + 1).padStart(3, '0')}`;
    const apCode = `CN331-${String((state.debtEntries || []).length + 1).padStart(4, '0')}`;
    const totalAmountVnd = Math.round(totalQty * unitPriceVnd);

    const newRfq: ErpRfqRecord = {
      id: uid('rfq'),
      code: poCode,
      itemName: selected[0].productName,
      sku: firstSku,
      requestedQty: totalQty,
      unit: selected[0].unit,
      status: 'po_issued',
      quotes: [
        {
          id: uid('vq'),
          vendorName,
          unitPriceVnd,
          leadTimeDays: activeContract?.leadTimeDays || 3,
          paymentTerms: 'Net 15',
          selected: true,
        },
      ],
      poQty: totalQty,
      poUnitPriceVnd: unitPriceVnd,
      receivedQty: 0,
      vendorBillQty: 0,
      vendorBillAmountVnd: totalAmountVnd,
      threeWayStatus: 'pending',
      warehouseTransferCode: wtCode,
      apCode,
      createdAt: nowIso,
    };

    const newWt: ErpWarehouseTransfer = {
      id: uid('wt'),
      code: wtCode,
      direction: 'inbound_po',
      sourceDocType: 'po',
      sourceDocId: newRfq.id,
      sourceDocCode: poCode,
      partnerName: vendorName,
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      status: 'pending',
      scheduledDate: plusDays(activeContract?.leadTimeDays || 3),
      lines: [
        {
          id: uid('wtl'),
          sku: firstSku,
          productName: selected[0].productName,
          unit: selected[0].unit,
          demandQty: totalQty,
          doneQty: 0,
          unitCostVnd: unitPriceVnd,
        },
      ],
      note: `Gom từ ${selected.length} PR: ${selected.map((p) => p.code).join(', ')}`,
      createdAt: nowIso,
    };

    const newAp: ErpDebtEntry = {
      id: uid('debt'),
      code: apCode,
      type: 'payable',
      accountCode: '331',
      partnerName: vendorName,
      sourceDocCode: poCode,
      sourceModule: 'procurement_rfq',
      issueDate: todayStr(),
      dueDate: plusDays(15),
      totalAmountVnd,
      paidAmountVnd: 0,
      remainingAmountVnd: totalAmountVnd,
      status: 'open',
      payments: [],
      createdAt: nowIso,
    };

    state.rfqs = [newRfq, ...(state.rfqs || [])].slice(0, 200);
    state.warehouseTransfers = [newWt, ...(state.warehouseTransfers || [])].slice(0, 250);
    state.debtEntries = [newAp, ...(state.debtEntries || [])].slice(0, 300);
    state.purchaseRequisitions = prs.map((p) =>
      selected.some((s) => s.id === p.id)
        ? { ...p, status: 'consolidated', consolidatedPoCode: poCode }
        : p
    );

    appendLog(
      state,
      'procurement_rfq',
      poCode,
      actor,
      `Gom ${selected.length} PR thành PO tổng ${poCode} (${totalQty} ${selected[0].unit} · ${totalAmountVnd.toLocaleString('vi-VN')}đ) → đẩy Kho & AP 331.`
    );
    saveFullState(state);
    res.json({ ok: true, po: newRfq, priceWarning, state });
  });

  // =========================================================================
  // 2. VENDOR PRICELIST / BLANKET CONTRACT
  // =========================================================================
  app.post('/api/erp/purchasing/vendor-pricelists', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const vendorName = clampStr(body.vendorName, 140);
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    if (!vendorName || !sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ Nhà cung cấp, SKU và tên hàng.' });
      return;
    }
    const state = readFullState();
    const list = state.vendorPricelists || [];
    const code = `HDK-NCC-${String(list.length + 1).padStart(3, '0')}`;
    const created: ErpVendorPricelist = {
      id: uid('vpl'),
      code,
      vendorName,
      sku,
      productName,
      unit: clampStr(body.unit, 20) || 'thùng',
      minQty: clampNum(body.minQty ?? 10, 1, 1_000_000),
      contractPriceVnd: clampNum(body.contractPriceVnd, 1000, 500_000_000),
      leadTimeDays: clampNum(body.leadTimeDays ?? 3, 1, 90),
      validFrom: clampStr(body.validFrom, 10) || todayStr(),
      validTo: clampStr(body.validTo, 10) || plusDays(365),
      active: true,
      note: clampStr(body.note, 200),
    };
    state.vendorPricelists = [created, ...list].slice(0, 150);
    appendLog(
      state,
      'procurement_rfq',
      code,
      session.payload.fullName || 'Quản lý Mua hàng',
      `Tạo bảng giá Hợp đồng khung ${code}: ${vendorName} — ${sku} (${created.contractPriceVnd.toLocaleString('vi-VN')}đ).`
    );
    saveFullState(state);
    res.json({ ok: true, pricelist: created, state });
  });

  // =========================================================================
  // 3. PURCHASE RETURN (DEBIT NOTE -> DEDUCT FEFO + REDUCE AP 331 + GL 331/156/1331)
  // =========================================================================
  app.post('/api/erp/purchasing/returns', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ. Không thể hạch toán trả hàng NCC.` });
      return;
    }

    const poCode = clampStr(body.poCode, 40) || 'PO-MANUAL';
    const vendorName = clampStr(body.vendorName, 140);
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_dc_hcm';
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    const returnQty = clampNum(body.returnQty, 1, 100_000);
    const unitCostVnd = clampNum(body.unitCostVnd, 1000, 500_000_000);
    const vatRatePct: 0 | 5 | 8 | 10 =
      body.vatRatePct === 0 || body.vatRatePct === 5 || body.vatRatePct === 10
        ? body.vatRatePct
        : 8;

    if (!vendorName || !sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập đủ thông tin NCC, mã SKU và sản phẩm trả lại.' });
      return;
    }

    const actor = session.payload.fullName || 'Quản lý Mua hàng';
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const list = state.purchaseReturns || [];
    const code = `THN-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const subtotalVnd = Math.round(returnQty * unitCostVnd);
    const vatVnd = Math.round((subtotalVnd * vatRatePct) / 100);
    const totalDebitNoteVnd = subtotalVnd + vatVnd;

    // Deduct stock via FEFO
    deductStockFefo(state, {
      warehouseId,
      sku,
      qtyToDeduct: returnQty,
      moveType: 'adjustment',
      referenceCode: code,
      partnerName: vendorName,
      actorName: actor,
      note: `Xuất trả hàng NCC theo Debit Note ${code} (PO ${poCode})`,
    });

    // Reduce matching AP 331 debt if found
    let remainingToOffset = totalDebitNoteVnd;
    state.debtEntries = (state.debtEntries || []).map((d) => {
      if (
        remainingToOffset <= 0 ||
        d.type !== 'payable' ||
        d.status === 'paid' ||
        !d.partnerName.toLowerCase().includes(vendorName.toLowerCase().slice(0, 12))
      ) {
        return d;
      }
      const cut = Math.min(d.remainingAmountVnd, remainingToOffset);
      remainingToOffset -= cut;
      const nextRem = d.remainingAmountVnd - cut;
      const nextPaid = d.paidAmountVnd + cut;
      return {
        ...d,
        paidAmountVnd: nextPaid,
        remainingAmountVnd: nextRem,
        status: nextRem <= 0 ? 'paid' : 'partial',
        payments: [
          ...d.payments,
          {
            id: uid('dp'),
            date: today,
            amountVnd: cut,
            method: 'bank',
            journalCode: code,
            actor,
            note: `Giảm trừ công nợ do trả hàng NCC (${code})`,
          },
        ],
      };
    });

    // Post GL: Nợ 331 / Có 156 + Có 1331
    ensureGlAccount(state, '331', 'Phải trả nhà cung cấp', 'liability');
    ensureGlAccount(state, '156', 'Hàng hóa tồn kho', 'asset');
    ensureGlAccount(state, '1331', 'Thuế GTGT được khấu trừ', 'asset');
    const journalCode = `BT-THN-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const jeLines = [
      { accountCode: '331', accountName: 'Phải trả nhà cung cấp', debitVnd: totalDebitNoteVnd, creditVnd: 0 },
      { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: subtotalVnd },
    ];
    if (vatVnd > 0) {
      jeLines.push({
        accountCode: '1331',
        accountName: 'Thuế GTGT được khấu trừ',
        debitVnd: 0,
        creditVnd: vatVnd,
      });
    }
    state.journalEntries = [
      {
        id: uid('je'),
        code: journalCode,
        date: today,
        reference: code,
        source: 'purchase' as const,
        description: `Xuất trả hàng NCC ${vendorName} (${code} · ${sku} x${returnQty})`,
        lines: jeLines,
        totalVnd: totalDebitNoteVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const reasonRaw = clampStr(body.reason, 32);
    const reason: ErpPurchaseReturn['reason'] =
      reasonRaw === 'short_expiry' || reasonRaw === 'wrong_item' || reasonRaw === 'damaged_transit'
        ? reasonRaw
        : 'quality_defect';

    const created: ErpPurchaseReturn = {
      id: uid('pret'),
      code,
      date: today,
      poCode,
      vendorName,
      warehouseId,
      warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku,
      productName,
      unit: clampStr(body.unit, 20) || 'thùng',
      returnQty,
      unitCostVnd,
      vatRatePct,
      totalDebitNoteVnd,
      reason,
      journalCode,
      actorName: actor,
      createdAt: new Date().toISOString(),
    };
    state.purchaseReturns = [created, ...list].slice(0, 150);
    appendLog(
      state,
      'procurement_rfq',
      code,
      actor,
      `Trả hàng NCC ${vendorName} (${sku} x${returnQty}), giảm AP 331 ${totalDebitNoteVnd.toLocaleString('vi-VN')}đ.`
    );
    saveFullState(state);
    res.json({ ok: true, purchaseReturn: created, state });
  });

  // =========================================================================
  // 4. LANDED COSTS ALLOCATION (1562 -> 1561 INTO LOT UNIT COST)
  // =========================================================================
  app.post('/api/erp/purchasing/landed-costs', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ.` });
      return;
    }
    const lotIds: string[] = Array.isArray(body.lotIds)
      ? body.lotIds.map((x: unknown) => clampStr(x, 64))
      : [];
    const totalCostVnd = clampNum(body.totalCostVnd, 10_000, 50_000_000_000);
    const splitMethod: 'by_value' | 'by_qty' = body.splitMethod === 'by_qty' ? 'by_qty' : 'by_value';
    const vendorName = clampStr(body.vendorName, 140) || 'Đơn vị Vận chuyển / Logistics';

    const targetLots = (state.stockLots || []).filter((l) => lotIds.includes(l.id) && l.qtyOnHand > 0);
    if (targetLots.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 lô tồn kho có số lượng > 0 để phân bổ chi phí mua hàng.' });
      return;
    }

    const totalBase = targetLots.reduce(
      (s, l) => s + (splitMethod === 'by_qty' ? l.qtyOnHand : l.qtyOnHand * l.unitCostVnd),
      0
    );
    if (totalBase <= 0) {
      res.status(400).json({ error: 'Giá trị nền phân bổ không hợp lệ.' });
      return;
    }

    const allocations: ErpLandedCostAllocation[] = [];
    let allocatedSoFar = 0;
    const lotUpdateMap = new Map<string, number>();

    targetLots.forEach((l, idx) => {
      const weight = splitMethod === 'by_qty' ? l.qtyOnHand : l.qtyOnHand * l.unitCostVnd;
      const share =
        idx === targetLots.length - 1
          ? totalCostVnd - allocatedSoFar
          : Math.round((totalCostVnd * weight) / totalBase);
      allocatedSoFar += share;
      const addedPerUnit = Math.round(share / Math.max(1, l.qtyOnHand));
      const newUnitCostVnd = l.unitCostVnd + addedPerUnit;
      lotUpdateMap.set(l.id, newUnitCostVnd);
      allocations.push({
        lotId: l.id,
        sku: l.sku,
        lotNumber: l.lotNumber,
        productName: l.productName,
        qtyOnHand: l.qtyOnHand,
        allocatedCostVnd: share,
        newUnitCostVnd,
      });
    });

    const nowIso = new Date().toISOString();
    state.stockLots = (state.stockLots || []).map((l) =>
      lotUpdateMap.has(l.id) ? { ...l, unitCostVnd: lotUpdateMap.get(l.id)!, updatedAt: nowIso } : l
    );

    const actor = session.payload.fullName || 'Kế toán kho';
    const list = state.landedCosts || [];
    const code = `CPMH-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    ensureGlAccount(state, '1561', 'Giá mua hàng hóa', 'asset');
    ensureGlAccount(state, '1562', 'Chi phí thu mua hàng hóa', 'asset');
    ensureGlAccount(state, '331', 'Phải trả nhà cung cấp', 'liability');
    const journalCode = `BT-LC-${String(state.journalEntries.length + 1).padStart(4, '0')}`;

    state.journalEntries = [
      {
        id: uid('je'),
        code: journalCode,
        date: today,
        reference: code,
        source: 'purchase' as const,
        description: `Phân bổ chi phí mua hàng ${code} (${vendorName}) vào ${allocations.length} lô tồn kho`,
        lines: [
          { accountCode: '1561', accountName: 'Giá mua hàng hóa', debitVnd: totalCostVnd, creditVnd: 0 },
          { accountCode: '1562', accountName: 'Chi phí thu mua hàng hóa', debitVnd: 0, creditVnd: totalCostVnd },
          { accountCode: '1562', accountName: 'Chi phí thu mua hàng hóa', debitVnd: totalCostVnd, creditVnd: 0 },
          { accountCode: '331', accountName: 'Phải trả nhà cung cấp', debitVnd: 0, creditVnd: totalCostVnd },
        ],
        totalVnd: totalCostVnd * 2,
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const costTypeRaw = clampStr(body.costType, 24);
    const costType: ErpLandedCost['costType'] =
      costTypeRaw === 'handling' || costTypeRaw === 'inspection' || costTypeRaw === 'import_duty'
        ? costTypeRaw
        : 'freight';

    const created: ErpLandedCost = {
      id: uid('lc'),
      code,
      date: today,
      poCode: clampStr(body.poCode, 40) || 'PO-MULTI',
      costType,
      vendorName,
      splitMethod,
      totalCostVnd,
      allocations,
      journalCode,
      actorName: actor,
      createdAt: nowIso,
    };
    state.landedCosts = [created, ...list].slice(0, 120);
    appendLog(
      state,
      'procurement_rfq',
      code,
      actor,
      `Phân bổ Landed Cost ${totalCostVnd.toLocaleString('vi-VN')}đ vào ${allocations.length} lô kho (1562 → 1561).`
    );
    saveFullState(state);
    res.json({ ok: true, landedCost: created, state });
  });

  // =========================================================================
  // 5. SALES QUOTATIONS -> 1-CLICK CONVERT TO SO + AR 131 + OUTBOUND + RESERVATION
  // =========================================================================
  app.post('/api/erp/sales/quotations', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const customerName = clampStr(body.customerName, 140);
    if (!customerName) {
      res.status(400).json({ error: 'Vui lòng nhập tên khách hàng cần báo giá.' });
      return;
    }
    const state = readFullState();
    const channel: ErpSalesOrder['channel'] =
      body.channel === 'supermarket_mt' || body.channel === 'retail_store' || body.channel === 'fnb_b2b'
        ? body.channel
        : 'distributor_gt';
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_dc_hcm';
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const rawLines = Array.isArray(body.lines) ? body.lines : [];

    // Auto-apply active Sales Pricelist tier discount & buy X get Y bonus!
    const pricelists = (state.salesPricelists || []).filter((p) => p.active);
    const lines: ErpSalesQuotationLine[] = rawLines
      .map((l: Record<string, unknown>) => {
        const sku = clampStr(l.sku, 40).toUpperCase();
        const productName = clampStr(l.productName, 140);
        const qty = clampNum(l.qty, 1, 100_000);
        let unitPriceVnd = clampNum(l.unitPriceVnd, 1000, 500_000_000);
        let discountPct = clampNum(l.discountPct ?? 0, 0, 70);
        let bonusQty = clampNum(l.bonusQty ?? 0, 0, 10_000);

        const matchedRule = pricelists.find(
          (pl) =>
            pl.sku === sku &&
            (pl.channel === 'all' || pl.channel === channel) &&
            qty >= pl.minQty
        );
        if (matchedRule && body.autoApplyPricelist !== false) {
          unitPriceVnd = Math.min(unitPriceVnd, matchedRule.tierUnitPriceVnd);
          discountPct = Math.max(discountPct, matchedRule.discountPct);
          if (matchedRule.buyQtyForBonus > 0 && matchedRule.bonusQty > 0) {
            bonusQty = Math.max(
              bonusQty,
              Math.floor(qty / matchedRule.buyQtyForBonus) * matchedRule.bonusQty
            );
          }
        }
        const lineTotalVnd = Math.round(qty * unitPriceVnd * (1 - discountPct / 100));
        return {
          id: uid('sql'),
          sku,
          productName,
          unit: clampStr(l.unit, 20) || 'thùng',
          qty,
          bonusQty,
          unitPriceVnd,
          discountPct,
          lineTotalVnd,
        };
      })
      .filter((l: ErpSalesQuotationLine) => l.sku && l.productName);

    if (lines.length === 0) {
      res.status(400).json({ error: 'Báo giá cần có ít nhất 1 dòng sản phẩm.' });
      return;
    }

    const subtotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
    const totalVnd = lines.reduce((s, l) => s + l.lineTotalVnd, 0);
    const discountVnd = Math.max(0, subtotalVnd - totalVnd);
    const list = state.salesQuotations || [];
    const code = `BG-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Nhân viên Kinh doanh';
    const paymentTerms: ErpSalesOrder['paymentTerms'] =
      body.paymentTerms === 'immediate' || body.paymentTerms === 'net_7' || body.paymentTerms === 'net_30'
        ? body.paymentTerms
        : 'net_15';

    const created: ErpSalesQuotation = {
      id: uid('sq'),
      code,
      date: todayStr(),
      validUntil: clampStr(body.validUntil, 10) || plusDays(14),
      customerName,
      customerPhone: clampStr(body.customerPhone, 32) || '0900 000 000',
      channel,
      warehouseId,
      warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
      paymentTerms,
      lines,
      subtotalVnd,
      discountVnd,
      totalVnd,
      status: 'sent',
      salesRep: actor,
      note: clampStr(body.note, 240),
      createdAt: new Date().toISOString(),
    };
    state.salesQuotations = [created, ...list].slice(0, 200);
    appendLog(state, 'sales_fmcg', code, actor, `Lập Báo giá ${code} cho ${customerName} (${totalVnd.toLocaleString('vi-VN')}đ).`);
    saveFullState(state);
    res.json({ ok: true, quotation: created, state });
  });

  app.post('/api/erp/sales/quotations/:id/convert', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.salesQuotations || [];
    const idx = list.findIndex((q) => q.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy báo giá.' });
      return;
    }
    const q = list[idx];
    if (q.status === 'converted') {
      res.status(400).json({ error: `Báo giá đã chuyển thành đơn hàng ${q.convertedSoCode}.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const today = todayStr();
    const actor = session.payload.fullName || q.salesRep;
    const termDays =
      q.paymentTerms === 'immediate' ? 0 : q.paymentTerms === 'net_7' ? 7 : q.paymentTerms === 'net_30' ? 30 : 15;
    const soCode = `SO-${new Date().getFullYear()}-${String((state.salesOrders || []).length + 1).padStart(3, '0')}`;
    const wtCode = `PX-${new Date().getFullYear()}-${String((state.warehouseTransfers || []).length + 1).padStart(3, '0')}`;
    const arCode = `CN131-${String((state.debtEntries || []).length + 1).padStart(4, '0')}`;

    const newSo: ErpSalesOrder = {
      id: uid('so'),
      code: soCode,
      customerName: q.customerName,
      customerPhone: q.customerPhone,
      channel: q.channel,
      warehouseId: q.warehouseId,
      warehouseName: q.warehouseName,
      paymentTerms: q.paymentTerms,
      dueDate: plusDays(termDays),
      lines: q.lines.map((l) => ({ ...l, id: uid('sol') })),
      subtotalVnd: q.subtotalVnd,
      discountVnd: q.discountVnd,
      totalVnd: q.totalVnd,
      status: 'confirmed',
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      warehouseTransferCode: wtCode,
      arCode,
      salesRep: q.salesRep,
      note: `Chuyển đổi từ Báo giá ${q.code}${q.note ? ` · ${q.note}` : ''}`,
      createdAt: nowIso,
    };

    const newWt: ErpWarehouseTransfer = {
      id: uid('wt'),
      code: wtCode,
      direction: 'outbound_so',
      sourceDocType: 'so',
      sourceDocId: newSo.id,
      sourceDocCode: soCode,
      partnerName: q.customerName,
      warehouseId: q.warehouseId,
      warehouseName: q.warehouseName,
      status: 'pending',
      scheduledDate: today,
      lines: q.lines.map((l) => ({
        id: uid('wtl'),
        sku: l.sku,
        productName: l.productName,
        unit: l.unit,
        demandQty: l.qty + l.bonusQty,
        doneQty: 0,
        unitCostVnd: Math.round(l.unitPriceVnd * 0.68),
      })),
      note: `Xuất kho theo SO ${soCode} (chuyển từ ${q.code})`,
      createdAt: nowIso,
    };

    const newAr: ErpDebtEntry = {
      id: uid('debt'),
      code: arCode,
      type: 'receivable',
      accountCode: '131',
      partnerName: q.customerName,
      partnerChannel: q.channel,
      sourceDocCode: soCode,
      sourceModule: 'sales_fmcg',
      issueDate: today,
      dueDate: plusDays(termDays),
      totalAmountVnd: q.totalVnd,
      paidAmountVnd: 0,
      remainingAmountVnd: q.totalVnd,
      status: 'open',
      payments: [],
      createdAt: nowIso,
    };

    // Auto-create Stock Reservations so stock isn't double-sold!
    const existingRes = state.stockReservations || [];
    const newReservations: ErpStockReservation[] = q.lines.map((l, rIdx) => ({
      id: uid('res'),
      code: `GIU-${String(existingRes.length + rIdx + 1).padStart(3, '0')}`,
      date: today,
      soCode,
      customerName: q.customerName,
      warehouseId: q.warehouseId,
      warehouseName: q.warehouseName,
      sku: l.sku,
      productName: l.productName,
      unit: l.unit,
      reservedQty: l.qty + l.bonusQty,
      status: 'active',
      createdBy: actor,
      createdAt: nowIso,
    }));

    state.salesOrders = [newSo, ...(state.salesOrders || [])].slice(0, 250);
    state.warehouseTransfers = [newWt, ...(state.warehouseTransfers || [])].slice(0, 250);
    state.debtEntries = [newAr, ...(state.debtEntries || [])].slice(0, 300);
    state.stockReservations = [...newReservations, ...existingRes].slice(0, 250);
    state.salesQuotations = list.map((item, i) =>
      i === idx ? { ...item, status: 'converted', convertedSoCode: soCode } : item
    );

    appendLog(
      state,
      'sales_fmcg',
      soCode,
      actor,
      `Chuyển Báo giá ${q.code} → Đơn hàng ${soCode}, giữ chỗ kho & đẩy AR 131 (${q.totalVnd.toLocaleString('vi-VN')}đ).`
    );
    saveFullState(state);
    res.json({ ok: true, salesOrder: newSo, state });
  });

  // =========================================================================
  // 6. MULTI-TIER SALES PRICELISTS & TRADE PROMOS
  // =========================================================================
  app.post('/api/erp/sales/pricelists', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    if (!name || !sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập tên chính sách giá, mã SKU và sản phẩm.' });
      return;
    }
    const state = readFullState();
    const list = state.salesPricelists || [];
    const code = `BG-KM-${String(list.length + 1).padStart(3, '0')}`;
    const channelRaw = clampStr(body.channel, 24);
    const channel: ErpSalesPricelist['channel'] =
      channelRaw === 'distributor_gt' ||
      channelRaw === 'supermarket_mt' ||
      channelRaw === 'retail_store' ||
      channelRaw === 'fnb_b2b'
        ? channelRaw
        : 'all';

    const created: ErpSalesPricelist = {
      id: uid('spl'),
      code,
      name,
      channel,
      sku,
      productName,
      minQty: clampNum(body.minQty ?? 10, 1, 100_000),
      tierUnitPriceVnd: clampNum(body.tierUnitPriceVnd, 1000, 500_000_000),
      discountPct: clampNum(body.discountPct ?? 0, 0, 60),
      buyQtyForBonus: clampNum(body.buyQtyForBonus ?? 0, 0, 10_000),
      bonusQty: clampNum(body.bonusQty ?? 0, 0, 1000),
      validFrom: clampStr(body.validFrom, 10) || todayStr(),
      validTo: clampStr(body.validTo, 10) || plusDays(180),
      active: true,
    };
    state.salesPricelists = [created, ...list].slice(0, 150);
    appendLog(state, 'sales_fmcg', code, session.payload.fullName || 'Quản lý Kinh doanh', `Tạo bảng giá đa tầng ${code}: ${name}.`);
    saveFullState(state);
    res.json({ ok: true, pricelist: created, state });
  });

  // =========================================================================
  // 7. PARTIAL DELIVERY & AUTOMATIC BACKORDER SPLITTING
  // =========================================================================
  app.post('/api/erp/sales/orders/:id/partial-deliver', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({
        error: `Kỳ kế toán ${today.slice(0, 7)} đã khóa sổ. Không thể xuất kho giao đợt mới.`,
      });
      return;
    }

    const orders = state.salesOrders || [];
    const idx = orders.findIndex((o) => o.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng SO.' });
      return;
    }
    const so = orders[idx];
    if (so.deliveryStatus === 'delivered') {
      res.status(400).json({ error: 'Đơn hàng này đã giao hoàn tất.' });
      return;
    }
    if (so.status === 'draft' || so.status === 'cancelled') {
      res.status(400).json({ error: 'Chỉ được giao đợt cho đơn hàng đã xác nhận.' });
      return;
    }

    const deliverPct = clampNum(req.body?.deliverPct ?? 70, 10, 100);
    const actor = session.payload.fullName || 'Thủ kho Xuất hàng';
    const nowIso = new Date().toISOString();
    const catalog = state.productCatalog || [];

    // Compute already-delivered qty per SKU from prior done outbound transfers
    const prevDoneBySku = new Map<string, number>();
    for (const tr of state.warehouseTransfers || []) {
      if (
        tr.direction === 'outbound_so' &&
        tr.status === 'done' &&
        (tr.sourceDocId === so.id || tr.sourceDocCode === so.code)
      ) {
        for (const tl of tr.lines || []) {
          const k = tl.sku.toUpperCase();
          prevDoneBySku.set(k, (prevDoneBySku.get(k) || 0) + Math.max(0, Number(tl.doneQty) || 0));
        }
      }
    }

    // Valuation before this shipment (for incremental Revenue GL)
    const prevVal = computeActualSalesValuation(state, so);

    // Plan shipment lines from remaining undelivered physical qty
    const plannedLines: Array<{
      line: (typeof so.lines)[number];
      shipNow: number;
      remain: number;
    }> = [];
    const reqBySku = new Map<string, { sku: string; productName: string; unit: string; reqQty: number }>();

    for (const line of so.lines || []) {
      const prod = catalog.find((p) => p.sku.toUpperCase() === line.sku.toUpperCase());
      if (prod?.productType === 'service') continue;
      const totalNeed = (line.qty || 0) + (line.bonusQty || 0);
      const k = line.sku.toUpperCase();
      const prevUsed = Math.min(totalNeed, prevDoneBySku.get(k) || 0);
      prevDoneBySku.set(k, Math.max(0, (prevDoneBySku.get(k) || 0) - prevUsed));
      const remainingNeed = Math.max(0, totalNeed - prevUsed);
      if (remainingNeed <= 0) continue;

      const shipNow =
        deliverPct >= 100
          ? remainingNeed
          : Math.max(1, Math.min(remainingNeed, Math.floor((remainingNeed * deliverPct) / 100)));
      const remain = Math.max(0, remainingNeed - shipNow);
      plannedLines.push({ line, shipNow, remain });

      const curReq = reqBySku.get(k);
      if (curReq) {
        curReq.reqQty += shipNow;
      } else {
        reqBySku.set(k, {
          sku: line.sku,
          productName: line.productName,
          unit: line.unit,
          reqQty: shipNow,
        });
      }
    }

    if (plannedLines.length === 0) {
      res.status(400).json({ error: 'Đơn hàng không còn số lượng vật tư cần giao thêm.' });
      return;
    }

    // Atomic Pre-Shipment Stock Check BEFORE touching any lot
    const shortages: string[] = [];
    for (const item of reqBySku.values()) {
      const avail = getAvailableValidStockBySku(state, item.sku, so.warehouseId);
      if (item.reqQty > avail.totalAllQty + 0.0001) {
        shortages.push(
          `${item.sku} (${item.productName}): cần giao ${item.reqQty} ${item.unit}, tồn khả dụng còn hạn chỉ còn ${avail.totalAllQty} ${item.unit}`
        );
      }
    }
    if (shortages.length > 0) {
      res.status(400).json({
        error: `Không đủ tồn kho hợp lệ để xuất giao đợt: ${shortages.join(' • ')}. Vui lòng giảm tỷ lệ giao hoặc nhập thêm hàng trước.`,
      });
      return;
    }

    const wts = [...(state.warehouseTransfers || [])];
    const shipCode = `PX-DOT-${String(wts.length + 1).padStart(3, '0')}`;

    // Cancel any existing pending outbound transfer(s) for this SO so there are ZERO duplicate pending transfers
    for (const tr of wts) {
      if (
        tr.direction === 'outbound_so' &&
        tr.status === 'pending' &&
        (tr.sourceDocId === so.id || tr.sourceDocCode === so.code)
      ) {
        tr.status = 'cancelled';
        tr.note = `${tr.note ? `${tr.note} • ` : ''}Đã thay thế bởi phiếu giao đợt ${shipCode}`;
      }
    }

    const deliveredLines: ErpWarehouseTransfer['lines'] = [];
    const backorderLines: ErpWarehouseTransfer['lines'] = [];
    let totalCogsVnd = 0;

    for (const { line, shipNow, remain } of plannedLines) {
      const resFefo = deductStockFefo(state, {
        warehouseId: so.warehouseId,
        sku: line.sku,
        qtyToDeduct: shipNow,
        moveType: 'out_so',
        referenceCode: shipCode,
        partnerName: so.customerName,
        actorName: actor,
        note: `Giao đợt (${deliverPct}%) theo đơn ${so.code}`,
      });
      totalCogsVnd += resFefo.totalCogsVnd;
      const effectiveUnitCost =
        resFefo.totalDeducted > 0
          ? Math.round(resFefo.totalCogsVnd / resFefo.totalDeducted)
          : Math.round(line.unitPriceVnd * 0.68);

      deliveredLines.push({
        id: uid('wtl'),
        sku: line.sku,
        productName: line.productName,
        unit: line.unit,
        demandQty: shipNow,
        doneQty: shipNow,
        unitCostVnd: effectiveUnitCost,
      });

      if (remain > 0) {
        backorderLines.push({
          id: uid('wtl'),
          sku: line.sku,
          productName: line.productName,
          unit: line.unit,
          demandQty: remain,
          doneQty: 0,
          unitCostVnd: effectiveUnitCost,
        });
      }
    }

    // Post COGS GL (Nợ 632 / Có 156) for exact FEFO cost
    let cogsJeCode: string | undefined;
    if (totalCogsVnd > 0) {
      cogsJeCode = `BT-GV-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      state.journalEntries = [
        {
          id: uid('je'),
          code: cogsJeCode,
          date: today,
          reference: shipCode,
          source: 'sales' as const,
          description: `Xuất kho giao đợt ${shipCode} (SO ${so.code}) — Giá vốn hàng bán`,
          lines: [
            {
              accountCode: '632',
              accountName: 'Giá vốn hàng bán',
              debitVnd: totalCogsVnd,
              creditVnd: 0,
              memo: `${so.code} (${so.customerName})`,
            },
            {
              accountCode: '156',
              accountName: 'Hàng hóa',
              debitVnd: 0,
              creditVnd: totalCogsVnd,
              memo: so.warehouseName,
            },
          ],
          totalVnd: totalCogsVnd,
          createdBy: actor,
          createdAt: nowIso,
        },
        ...state.journalEntries,
      ].slice(0, 800);
    }

    wts.unshift({
      id: uid('wt'),
      code: shipCode,
      direction: 'outbound_so',
      sourceDocType: 'so',
      sourceDocId: so.id,
      sourceDocCode: so.code,
      partnerName: so.customerName,
      warehouseId: so.warehouseId,
      warehouseName: so.warehouseName,
      status: 'done',
      scheduledDate: today,
      validatedAt: nowIso,
      validatedBy: actor,
      journalCode: cogsJeCode,
      lines: deliveredLines,
      note: `Giao hàng từng phần (${deliverPct}%) cho ${so.code}`,
      createdAt: nowIso,
    });

    let backorderCode: string | undefined;
    if (backorderLines.length > 0) {
      backorderCode = `BO-${so.code}-${String(wts.length + 1).padStart(2, '0')}`;
      wts.unshift({
        id: uid('wt'),
        code: backorderCode,
        direction: 'outbound_so',
        sourceDocType: 'so',
        sourceDocId: so.id,
        sourceDocCode: so.code,
        partnerName: so.customerName,
        warehouseId: so.warehouseId,
        warehouseName: so.warehouseName,
        status: 'pending',
        scheduledDate: plusDays(3),
        lines: backorderLines,
        note: `Phiếu chờ giao bổ sung (Backorder) phần còn lại của ${so.code}`,
        createdAt: nowIso,
      });
    }

    state.warehouseTransfers = wts.slice(0, 250);

    // Compute new cumulative actual valuation & post incremental Revenue GL (Nợ 131 / Có 511 + Có 3331)
    const afterVal = computeActualSalesValuation(state, so);
    const deltaSubtotal = Math.max(0, afterVal.actualSubtotalVnd - prevVal.actualSubtotalVnd);
    const deltaTax = Math.max(0, afterVal.actualTaxVnd - prevVal.actualTaxVnd);
    const deltaTotal = deltaSubtotal + deltaTax;

    if (deltaTotal > 0) {
      const revJeCode = `BT-DT-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      const revLines: Array<{
        accountCode: string;
        accountName: string;
        debitVnd: number;
        creditVnd: number;
        memo: string;
      }> = [
        {
          accountCode: '131',
          accountName: 'Phải thu của khách hàng',
          debitVnd: deltaTotal,
          creditVnd: 0,
          memo: `${so.customerName} (${shipCode})`,
        },
        {
          accountCode: '511',
          accountName: 'Doanh thu bán hàng và cung cấp dịch vụ',
          debitVnd: 0,
          creditVnd: deltaSubtotal,
          memo: `${so.code} — Thực xuất ${shipCode}`,
        },
      ];
      if (deltaTax > 0) {
        revLines.push({
          accountCode: '3331',
          accountName: 'Thuế GTGT phải nộp',
          debitVnd: 0,
          creditVnd: deltaTax,
          memo: `VAT ${so.vatRatePct}% ${shipCode}`,
        });
      }
      state.journalEntries = [
        {
          id: uid('je'),
          code: revJeCode,
          date: today,
          reference: so.code,
          source: 'sales' as const,
          description: `Ghi nhận Doanh thu theo thực xuất ${shipCode} (${so.code} — ${so.customerName})`,
          lines: revLines,
          totalVnd: deltaTotal,
          createdBy: actor,
          createdAt: nowIso,
        },
        ...state.journalEntries,
      ].slice(0, 800);
      so.revenueJournalCode = revJeCode;
    }
    if (cogsJeCode) {
      so.cogsJournalCode = cogsJeCode;
    }

    so.deliveredQtyTotal = afterVal.deliveredPhysicalQty;
    so.orderedQtyTotal = afterVal.orderedPhysicalQty;
    so.actualDeliveredTotalVnd = afterVal.actualTotalVnd;
    so.deliveryStatus =
      afterVal.deliveredPhysicalQty >= afterVal.orderedPhysicalQty && backorderLines.length === 0
        ? 'delivered'
        : 'partial';
    so.warehouseTransferCode = backorderCode || shipCode;

    // Reconcile AR 131 strictly on actual delivered value & auto-net prior deposits
    const dueDays = so.paymentTerms === 'net_30' ? 30 : so.paymentTerms === 'net_15' ? 15 : 7;
    const arDebt = reconcileOrderDebtAndDeposits(state, {
      docType: 'so',
      so,
      actualTotalVnd: afterVal.actualTotalVnd,
      orderedTotalVnd: so.totalVnd,
      partnerName: so.customerName,
      partnerChannel: so.channel,
      dueDate: plusDays(dueDays),
      today,
    });

    if (so.deliveryStatus === 'delivered') {
      so.status = so.paymentStatus === 'paid' ? 'paid' : 'delivered';
    } else {
      so.status = 'confirmed';
    }

    appendLog(
      state,
      'sales_fmcg',
      so.code,
      actor,
      backorderCode
        ? `Giao trước ${deliverPct}% đơn ${so.code} (${shipCode}) → Ghi Doanh thu & AR 131 theo thực xuất (${afterVal.actualTotalVnd.toLocaleString('vi-VN')} đ${arDebt ? `, còn phải thu ${arDebt.remainingAmountVnd.toLocaleString('vi-VN')} đ` : ''}) & tách Backorder ${backorderCode}.`
        : `Giao đủ 100% đơn ${so.code} (${shipCode}) → Ghi Doanh thu & AR 131 theo thực xuất (${afterVal.actualTotalVnd.toLocaleString('vi-VN')} đ).`
    );
    saveFullState(state);
    res.json({ ok: true, shipCode, backorderCode, state });
  });

  // =========================================================================
  // 8. SALES RETURN & CREDIT NOTE (5212/131 + COGS REVERSAL 156/632 + RESTOCK/SCRAP)
  // =========================================================================
  app.post('/api/erp/sales/returns', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({ error: `Kỳ kế toán ${today.slice(0, 7)} đã bị khóa sổ.` });
      return;
    }

    const soCode = clampStr(body.soCode, 40) || 'SO-MANUAL';
    const customerName = clampStr(body.customerName, 140);
    const warehouseId = clampStr(body.warehouseId, 48) || 'wh_dc_hcm';
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    const returnQty = clampNum(body.returnQty, 1, 100_000);
    const unitPriceVnd = clampNum(body.unitPriceVnd, 1000, 500_000_000);
    const unitCostVnd = clampNum(body.unitCostVnd ?? Math.round(unitPriceVnd * 0.68), 500, 500_000_000);
    const disposition: 'restock' | 'scrap' = body.disposition === 'scrap' ? 'scrap' : 'restock';

    if (!customerName || !sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ khách hàng, mã SKU và sản phẩm trả lại.' });
      return;
    }

    const actor = session.payload.fullName || 'Quản lý Bán hàng';
    const nowIso = new Date().toISOString();
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const list = state.salesReturns || [];
    const code = `THB-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const creditNoteVnd = Math.round(returnQty * unitPriceVnd);
    const cogsVnd = Math.round(returnQty * unitCostVnd);

    // Restock into lot if sellable
    if (disposition === 'restock') {
      const lotNumber = `RET-${today.replace(/-/g, '')}-${list.length + 1}`;
      const newLot: ErpStockLot = {
        id: uid('lot'),
        sku,
        productName,
        category: 'retail_goods',
        unit: clampStr(body.unit, 20) || 'thùng',
        warehouseId,
        warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
        lotNumber,
        mfgDate: today,
        expiryDate: plusDays(120),
        nearExpiryDays: 30,
        openingQty: returnQty,
        qtyOnHand: returnQty,
        unitCostVnd,
        minStockQty: 5,
        sourceRef: code,
        updatedAt: nowIso,
      };
      state.stockLots = [newLot, ...(state.stockLots || [])].slice(0, 500);
      const mv: ErpStockMove = {
        id: uid('mv'),
        code: `NTB-${String((state.stockMoves || []).length + 1).padStart(4, '0')}`,
        date: today,
        type: 'adjustment',
        warehouseId,
        warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
        sku,
        productName,
        unit: newLot.unit,
        lotNumber,
        expiryDate: newLot.expiryDate,
        qtyIn: returnQty,
        qtyOut: 0,
        unitCostVnd,
        totalCostVnd: cogsVnd,
        referenceCode: code,
        partnerName: customerName,
        actorName: actor,
        note: `Nhập lại kho từ khách trả hàng (${code})`,
        createdAt: nowIso,
      };
      state.stockMoves = [mv, ...(state.stockMoves || [])].slice(0, 500);
    }

    // Reduce AR 131
    let rem = creditNoteVnd;
    state.debtEntries = (state.debtEntries || []).map((d) => {
      if (
        rem <= 0 ||
        d.type !== 'receivable' ||
        d.status === 'paid' ||
        !d.partnerName.toLowerCase().includes(customerName.toLowerCase().slice(0, 12))
      ) {
        return d;
      }
      const cut = Math.min(d.remainingAmountVnd, rem);
      rem -= cut;
      const nextRem = d.remainingAmountVnd - cut;
      return {
        ...d,
        paidAmountVnd: d.paidAmountVnd + cut,
        remainingAmountVnd: nextRem,
        status: nextRem <= 0 ? 'paid' : 'partial',
        payments: [
          ...d.payments,
          {
            id: uid('dp'),
            date: today,
            amountVnd: cut,
            method: 'bank',
            journalCode: code,
            actor,
            note: `Giảm công nợ AR 131 theo Credit Note trả hàng ${code}`,
          },
        ],
      };
    });

    // Post GL: Nợ 5212 / Có 131; if restock: Nợ 156 / Có 632
    ensureGlAccount(state, '5212', 'Hàng bán bị trả lại', 'expense');
    ensureGlAccount(state, '131', 'Phải thu khách hàng', 'asset');
    ensureGlAccount(state, '156', 'Hàng hóa tồn kho', 'asset');
    ensureGlAccount(state, '632', 'Giá vốn hàng bán', 'expense');
    const journalCode = `BT-THB-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const jeLines = [
      { accountCode: '5212', accountName: 'Hàng bán bị trả lại', debitVnd: creditNoteVnd, creditVnd: 0 },
      { accountCode: '131', accountName: 'Phải thu khách hàng', debitVnd: 0, creditVnd: creditNoteVnd },
    ];
    if (disposition === 'restock' && cogsVnd > 0) {
      jeLines.push(
        { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: cogsVnd, creditVnd: 0 },
        { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: 0, creditVnd: cogsVnd }
      );
    }
    state.journalEntries = [
      {
        id: uid('je'),
        code: journalCode,
        date: today,
        reference: code,
        source: 'sales' as const,
        description: `Khách trả hàng & Credit Note ${code} — ${customerName} (${disposition === 'restock' ? 'Nhập lại kho' : 'Chuyển hủy'})`,
        lines: jeLines,
        totalVnd: creditNoteVnd + (disposition === 'restock' ? cogsVnd : 0),
        createdBy: actor,
        createdAt: nowIso,
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const reasonRaw = clampStr(body.reason, 32);
    const reason: ErpSalesReturn['reason'] =
      reasonRaw === 'damaged' || reasonRaw === 'near_expiry' || reasonRaw === 'wrong_delivery'
        ? reasonRaw
        : 'customer_change';

    const created: ErpSalesReturn = {
      id: uid('sret'),
      code,
      date: today,
      soCode,
      customerName,
      warehouseId,
      warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku,
      productName,
      unit: clampStr(body.unit, 20) || 'thùng',
      returnQty,
      unitPriceVnd,
      unitCostVnd,
      creditNoteVnd,
      disposition,
      reason,
      journalCode,
      actorName: actor,
      createdAt: nowIso,
    };
    state.salesReturns = [created, ...list].slice(0, 150);
    appendLog(
      state,
      'sales_fmcg',
      code,
      actor,
      `Ghi nhận khách trả hàng ${code} (${customerName} · ${creditNoteVnd.toLocaleString('vi-VN')}đ), định khoản 5212/131.`
    );
    saveFullState(state);
    res.json({ ok: true, salesReturn: created, state });
  });

  // =========================================================================
  // 9. SALES COMMISSION RULES (CALCULATED ON COLLECTED AR 131)
  // =========================================================================
  app.post('/api/erp/sales/commission-rules', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const salesRep = clampStr(body.salesRep, 100);
    if (!salesRep) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhân viên kinh doanh.' });
      return;
    }
    const state = readFullState();
    const list = state.salesCommissionRules || [];
    const channelRaw = clampStr(body.channel, 24);
    const channel: ErpSalesCommissionRule['channel'] =
      channelRaw === 'distributor_gt' ||
      channelRaw === 'supermarket_mt' ||
      channelRaw === 'retail_store' ||
      channelRaw === 'fnb_b2b'
        ? channelRaw
        : 'all';

    const created: ErpSalesCommissionRule = {
      id: uid('com'),
      salesRep,
      channel,
      commissionPct: clampNum(body.commissionPct ?? 2, 0.1, 30),
      monthlyTargetVnd: clampNum(body.monthlyTargetVnd ?? 100_000_000, 1_000_000, 50_000_000_000),
      bonusOverTargetPct: clampNum(body.bonusOverTargetPct ?? 1, 0, 20),
      active: true,
    };
    state.salesCommissionRules = [created, ...list.filter((r) => r.salesRep !== salesRep)].slice(0, 100);
    appendLog(
      state,
      'sales_fmcg',
      'COM-RULE',
      session.payload.fullName || 'Giám đốc Kinh doanh',
      `Cập nhật mức hoa hồng thực thu cho ${salesRep}: ${created.commissionPct}% (vượt KPI +${created.bonusOverTargetPct}%).`
    );
    saveFullState(state);
    res.json({ ok: true, rule: created, state });
  });
}
