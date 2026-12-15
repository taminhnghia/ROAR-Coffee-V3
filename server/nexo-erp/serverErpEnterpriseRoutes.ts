import crypto from 'crypto';
import type express from 'express';
import { requireErpSetupPermission } from './serverErpRbacHelper.ts';
import type {
  ErpActivityLog,
  ErpApprovalRecord,
  ErpAuditDiffEntry,
  ErpAutomationActionType,
  ErpAutomationRule,
  ErpAutomationTriggerType,
  ErpBankReconLine,
  ErpBudgetControlPlan,
  ErpGuardrailMetric,
  ErpGuardrailRule,
  ErpJournalEntry,
  ErpLotRecallAffected,
  ErpLotRecallRecord,
  ErpPeriodClosing,
  ErpRebateProgram,
  ErpRfqRecord,
  ErpRolePermissionMatrix,
  ErpScheduledActivity,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWavePick,
  ErpWavePickItem,
} from '../../src/nexo-erp/types/erpTypes';
import type { ErpRouterDeps } from './serverErpRoutes.js';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.js';
import { hydrateProcSalesProState } from './serverErpProcSalesProRoutes.js';
import { hydrateWmsAcctProState } from './serverErpWmsAcctProRoutes.js';
import { hydrateCatalogPricingState } from './serverErpCatalogPricingRoutes.js';
import { enforceErpRoleFlag } from './serverErpRbacDemoRoutes.js';
import { recordCashMovementFromExternal } from './serverErpCashRoutes.js';
import { isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.js';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min = 0, max = 1_000_000_000_000): number {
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
) {
  const entry: ErpActivityLog = {
    id: uid('act'),
    module,
    recordCode,
    actorName: actorName || 'Hệ thống NEXO',
    summary,
    createdAt: new Date().toISOString(),
  };
  state.activityLogs = [entry, ...(state.activityLogs || [])].slice(0, 180);
}

function appendAuditDiff(
  state: ErpSuiteState,
  entry: Omit<ErpAuditDiffEntry, 'id' | 'timestamp'>
) {
  const item: ErpAuditDiffEntry = {
    id: uid('aud'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  state.auditDiffLogs = [item, ...(state.auditDiffLogs || [])].slice(0, 300);
}

export function getDefaultEnterpriseSlice(): Required<
  Pick<
    ErpSuiteState,
    | 'rebatePrograms'
    | 'guardrailRules'
    | 'lotRecalls'
    | 'budgetControlPlans'
    | 'auditDiffLogs'
    | 'rolePermissions'
  >
> {
  const now = new Date().toISOString();
  const ym = todayStr().slice(0, 7);

  return {
    rebatePrograms: [
      {
        id: 'reb_gt_q4',
        code: 'REB-GT-2026',
        name: 'Thưởng Sản lượng Đại lý Kênh GT (Bậc thang Tháng)',
        channel: 'distributor_gt',
        period: ym,
        promoBudgetVnd: 18_000_000,
        tiers: [
          { minRevenueVnd: 10_000_000, rebatePct: 2.5 },
          { minRevenueVnd: 30_000_000, rebatePct: 4.5 },
          { minRevenueVnd: 80_000_000, rebatePct: 6.5 },
        ],
        accruedAmountVnd: 0,
        status: 'active',
        updatedAt: now,
      },
      {
        id: 'reb_mt_key',
        code: 'REB-MT-2026',
        name: 'Chiết khấu Thương mại & Phí Trưng bày Chuỗi Siêu thị MT',
        channel: 'supermarket_mt',
        period: ym,
        promoBudgetVnd: 25_000_000,
        tiers: [
          { minRevenueVnd: 15_000_000, rebatePct: 3.0 },
          { minRevenueVnd: 50_000_000, rebatePct: 5.0 },
        ],
        accruedAmountVnd: 0,
        status: 'active',
        updatedAt: now,
      },
      {
        id: 'reb_fnb_b2b',
        code: 'REB-FNB-2026',
        name: 'Trả thưởng Doanh số Chuỗi Quán F&B / Horeca',
        channel: 'fnb_b2b',
        period: ym,
        promoBudgetVnd: 10_000_000,
        tiers: [
          { minRevenueVnd: 8_000_000, rebatePct: 2.0 },
          { minRevenueVnd: 25_000_000, rebatePct: 4.0 },
        ],
        accruedAmountVnd: 0,
        status: 'active',
        updatedAt: now,
      },
    ],
    guardrailRules: [
      {
        id: 'gr_margin',
        code: 'GR-LN-01',
        name: 'Chặn đơn bán có Biên lợi nhuận gộp dưới sàn (%)',
        metric: 'min_margin_floor',
        thresholdValue: 18,
        action: 'require_approval',
        approverRole: 'Giám đốc Kinh doanh',
        active: true,
        updatedAt: now,
      },
      {
        id: 'gr_discount',
        code: 'GR-CK-02',
        name: 'Cảnh báo & duyệt khi Chiết khấu dòng hàng vượt trần (%)',
        metric: 'max_discount_cap',
        thresholdValue: 12,
        action: 'require_approval',
        approverRole: 'Trưởng phòng Bán hàng',
        active: true,
        updatedAt: now,
      },
      {
        id: 'gr_credit',
        code: 'GR-CN-03',
        name: 'Chặn xuất hàng khi Khách hàng dùng vượt hạn mức tín dụng (%)',
        metric: 'credit_limit_breach',
        thresholdValue: 90,
        action: 'block',
        approverRole: 'Kế toán trưởng / Giám đốc Tài chính',
        active: true,
        updatedAt: now,
      },
      {
        id: 'gr_overdue',
        code: 'GR-QH-04',
        name: 'Khóa đặt hàng mới khi Khách có công nợ quá hạn (ngày)',
        metric: 'overdue_ar_days',
        thresholdValue: 30,
        action: 'require_approval',
        approverRole: 'Kế toán Công nợ',
        active: true,
        updatedAt: now,
      },
      {
        id: 'gr_budget',
        code: 'GR-NS-05',
        name: 'Cảnh báo vượt ngưỡng Ngân sách Phòng ban / Chi nhánh (%)',
        metric: 'budget_utilization_pct',
        thresholdValue: 85,
        action: 'warn',
        approverRole: 'Ban Giám đốc',
        active: true,
        updatedAt: now,
      },
    ],
    lotRecalls: [],
    budgetControlPlans: [
      {
        id: 'bcp_mkt',
        code: 'NS-MKT-01',
        period: ym,
        branchName: 'Toàn hệ thống',
        department: 'Marketing & Trade Promo',
        costGroup: 'marketing_platform',
        budgetLimitVnd: 15_000_000,
        warnPct: 80,
        hardCapPct: 100,
        ownerName: 'Trưởng phòng Marketing',
        note: 'Ngân sách Trade Promo, Sàn TMĐT & Quảng cáo tháng hiện tại.',
        updatedAt: now,
      },
      {
        id: 'bcp_log',
        code: 'NS-VC-02',
        period: ym,
        branchName: 'Kho Tổng DC TP.HCM',
        department: 'Kho vận & Logistics',
        costGroup: 'logistics_shipping',
        budgetLimitVnd: 12_000_000,
        warnPct: 80,
        hardCapPct: 100,
        ownerName: 'Trưởng bộ phận Vận hành',
        note: 'Chi phí xe lạnh, giao chặng cuối & bốc xếp.',
        updatedAt: now,
      },
      {
        id: 'bcp_rent',
        code: 'NS-MB-03',
        period: ym,
        branchName: 'Chuỗi Cửa hàng Bán lẻ',
        department: 'Vận hành Cửa hàng',
        costGroup: 'rent_utilities',
        budgetLimitVnd: 22_000_000,
        warnPct: 85,
        hardCapPct: 100,
        ownerName: 'Quản lý Chuỗi',
        note: 'Mặt bằng cửa hàng, điện nước & bảo trì định kỳ.',
        updatedAt: now,
      },
      {
        id: 'bcp_proc',
        code: 'NS-MH-04',
        period: ym,
        branchName: 'Kho Tổng DC TP.HCM',
        department: 'Thu mua & Cung ứng',
        costGroup: 'procurement',
        budgetLimitVnd: 85_000_000,
        warnPct: 80,
        hardCapPct: 100,
        ownerName: 'Trưởng phòng Mua hàng',
        note: 'Hạn mức nhập nguyên vật liệu & hàng FMCG trong kỳ.',
        updatedAt: now,
      },
    ],
    auditDiffLogs: [
      {
        id: 'aud_init_1',
        timestamp: now,
        actorName: 'Hệ thống Quản trị NEXO',
        module: 'enterprise_suite',
        recordCode: 'GR-LN-01',
        action: 'Khởi tạo quy tắc kiểm soát',
        field: 'min_margin_floor',
        oldValue: 'Chưa thiết lập',
        newValue: '18% (Yêu cầu duyệt Giám đốc KD)',
        severity: 'info',
      },
      {
        id: 'aud_init_2',
        timestamp: now,
        actorName: 'Kế toán trưởng',
        module: 'enterprise_suite',
        recordCode: 'NS-MKT-01',
        action: 'Phê duyệt định mức ngân sách',
        field: 'budgetLimitVnd',
        oldValue: '12.000.000 đ',
        newValue: '15.000.000 đ (Cảnh báo 80% / Chặn 100%)',
        severity: 'warning',
      },
    ],
    rolePermissions: [
      {
        roleId: 'role_ceo',
        roleName: 'Ban Giám đốc / CEO',
        description: 'Toàn quyền điều hành, xem giá vốn/lãi ròng, khóa sổ kỳ & phê duyệt vượt ngưỡng.',
        canViewCostAndMargin: true,
        canApproveOrders: true,
        canClosePeriod: true,
        canExportExcel: true,
        canManagePricing: true,
        canRecallLots: true,
        canOverrideGuardrail: true,
        allowedBranchScope: 'ALL',
        updatedAt: now,
      },
      {
        roleId: 'role_chief_acct',
        roleName: 'Kế toán trưởng / CFO',
        description: 'Quản trị Sổ cái TT200, khóa kỳ kế toán, duyệt công nợ, ngân sách & đối soát sao kê.',
        canViewCostAndMargin: true,
        canApproveOrders: true,
        canClosePeriod: true,
        canExportExcel: true,
        canManagePricing: false,
        canRecallLots: false,
        canOverrideGuardrail: true,
        allowedBranchScope: 'ALL',
        updatedAt: now,
      },
      {
        roleId: 'role_sales_mgr',
        roleName: 'Trưởng phòng Kinh doanh',
        description: 'Quản lý bảng giá kênh, phê duyệt đơn hàng, theo dõi biên lợi nhuận & rebate đại lý.',
        canViewCostAndMargin: true,
        canApproveOrders: true,
        canClosePeriod: false,
        canExportExcel: true,
        canManagePricing: true,
        canRecallLots: false,
        canOverrideGuardrail: false,
        allowedBranchScope: 'ALL',
        updatedAt: now,
      },
      {
        roleId: 'role_sales_rep',
        roleName: 'Nhân viên Kinh doanh (Sales)',
        description: 'Lập báo giá/SO theo bảng giá chuẩn. Ẩn giá vốn & biên lợi nhuận thực tế.',
        canViewCostAndMargin: false,
        canApproveOrders: false,
        canClosePeriod: false,
        canExportExcel: false,
        canManagePricing: false,
        canRecallLots: false,
        canOverrideGuardrail: false,
        allowedBranchScope: 'HCM-GT, HCM-MT',
        updatedAt: now,
      },
      {
        roleId: 'role_wms_lead',
        roleName: 'Thủ kho Trung tâm / QC',
        description: 'Quản lý xuất nhập FEFO, gom đơn Wave Picking, kiểm kê & khóa lô thu hồi RMA.',
        canViewCostAndMargin: false,
        canApproveOrders: false,
        canClosePeriod: false,
        canExportExcel: true,
        canManagePricing: false,
        canRecallLots: true,
        canOverrideGuardrail: false,
        allowedBranchScope: 'WH-DC-HCM',
        updatedAt: now,
      },
    ],
  };
}

export function hydrateEnterpriseState(state: ErpSuiteState): ErpSuiteState {
  if (state.zeroInitialized) {
    return {
      ...state,
      rebatePrograms: Array.isArray(state.rebatePrograms) ? state.rebatePrograms : [],
      guardrailRules: Array.isArray(state.guardrailRules) ? state.guardrailRules : [],
      lotRecalls: Array.isArray(state.lotRecalls) ? state.lotRecalls : [],
      budgetControlPlans: Array.isArray(state.budgetControlPlans) ? state.budgetControlPlans : [],
      auditDiffLogs: Array.isArray(state.auditDiffLogs) ? state.auditDiffLogs : [],
      rolePermissions: Array.isArray(state.rolePermissions) ? state.rolePermissions : [],
    };
  }
  const defaults = getDefaultEnterpriseSlice();
  return {
    ...state,
    rebatePrograms:
      Array.isArray(state.rebatePrograms) && state.rebatePrograms.length > 0
        ? state.rebatePrograms
        : defaults.rebatePrograms,
    guardrailRules:
      Array.isArray(state.guardrailRules) && state.guardrailRules.length > 0
        ? state.guardrailRules
        : defaults.guardrailRules,
    lotRecalls: Array.isArray(state.lotRecalls) ? state.lotRecalls : defaults.lotRecalls,
    budgetControlPlans:
      Array.isArray(state.budgetControlPlans) && state.budgetControlPlans.length > 0
        ? state.budgetControlPlans
        : defaults.budgetControlPlans,
    auditDiffLogs:
      Array.isArray(state.auditDiffLogs) && state.auditDiffLogs.length > 0
        ? state.auditDiffLogs
        : defaults.auditDiffLogs,
    rolePermissions:
      Array.isArray(state.rolePermissions) && state.rolePermissions.length > 0
        ? state.rolePermissions
        : defaults.rolePermissions,
  };
}

export function registerErpEnterpriseRoutes(app: express.Express, deps: ErpRouterDeps) {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, {} as ErpSuiteState);
    return hydrateEnterpriseState(
      hydrateCatalogPricingState(
        hydrateWmsAcctProState(hydrateProcSalesProState(hydrateSupplyChainState(raw as ErpSuiteState)))
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    next.stateVersion = (next.stateVersion || 1) + 1;
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // PILLAR 1: DYNAMIC DEMAND PLANNING -> 1-CLICK REPLENISH PO
  // =========================================================================
  app.post('/api/erp/enterprise/demand/create-replenish-po', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const items = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
    const cleaned = items
      .slice(0, 30)
      .map((i) => ({
        sku: clampStr(i.sku, 40).toUpperCase(),
        productName: clampStr(i.productName, 140),
        unit: clampStr(i.unit, 20) || 'cái',
        qty: Math.max(1, Math.round(clampNum(i.qty, 1, 100_000))),
        unitPriceVnd: Math.max(0, Math.round(clampNum(i.unitPriceVnd, 0))),
        vendorName: clampStr(i.vendorName, 120) || 'Nhà cung cấp ưu tiên',
      }))
      .filter((i) => Boolean(i.sku && i.productName));

    if (cleaned.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 SKU cần đặt hàng bổ sung.' });
      return;
    }

    const state = readFullState();
    const actor = session.payload.fullName || 'Hoạch định Cung ứng';
    const wh = (state.warehouses || [])[0] || {
      id: 'wh_dc_hcm',
      name: 'Kho Tổng Trung tâm (DC TP.HCM)',
    };

    const byVendor = new Map<string, typeof cleaned>();
    for (const row of cleaned) {
      const arr = byVendor.get(row.vendorName) || [];
      arr.push(row);
      byVendor.set(row.vendorName, arr);
    }

    const existingRfqs = state.rfqs || [];
    const created: ErpRfqRecord[] = [];
    for (const [vendor, lines] of byVendor.entries()) {
      const totalQty = lines.reduce((s, l) => s + l.qty, 0);
      const subtotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
      const taxVnd = Math.round(subtotalVnd * 0.08);
      const totalVnd = subtotalVnd + taxVnd;
      const avgPrice = totalQty > 0 ? Math.round(subtotalVnd / totalQty) : 0;
      const code = `RFQ-${new Date().getFullYear()}-${String(existingRfqs.length + created.length + 1).padStart(3, '0')}`;
      created.push({
        id: uid('rfq'),
        code,
        itemName:
          lines.length > 1
            ? `${lines[0].productName} (+${lines.length - 1} SKU dự báo nhu cầu)`
            : lines[0].productName,
        sku: lines[0].sku,
        requestedQty: totalQty,
        unit: lines[0].unit,
        status: 'comparing',
        vendorName: vendor,
        warehouseId: wh.id,
        warehouseName: wh.name,
        paymentTerms: 'net_15',
        expectedDate: daysOffset(3),
        vatRatePct: 8,
        subtotalVnd,
        taxVnd,
        totalVnd,
        buyerName: actor,
        note: `Tạo tự động từ Hoạch định Nhu cầu & Tồn kho an toàn (${lines.length} SKU).`,
        quotes: [
          {
            id: uid('q'),
            vendorName: vendor,
            unitPriceVnd: avgPrice || 1,
            leadTimeDays: 3,
            paymentTerms: 'Công nợ 15 ngày',
            selected: false,
          },
        ],
        lines: lines.map((l, idx) => ({
          id: uid(`dpol${idx}`),
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qty: l.qty,
          unitPriceVnd: l.unitPriceVnd,
          lineTotalVnd: l.qty * l.unitPriceVnd,
        })),
        poQty: totalQty,
        poUnitPriceVnd: avgPrice,
        receivedQty: 0,
        vendorBillQty: 0,
        vendorBillAmountVnd: 0,
        threeWayStatus: 'pending',
        createdAt: new Date().toISOString(),
      });
    }

    state.rfqs = [...created, ...existingRfqs].slice(0, 200);
    appendLog(
      state,
      'enterprise_suite',
      created.map((r) => r.code).join(', '),
      actor,
      `Hoạch định nhu cầu: Phát hành ${created.length} phiếu đặt mua bổ sung theo điểm ROP động.`
    );
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: created.map((r) => r.code).join(', '),
      action: 'Tạo PO bổ sung theo ROP động',
      field: 'rfqs',
      oldValue: `${existingRfqs.length} phiếu`,
      newValue: `${state.rfqs.length} phiếu (+${created.length})`,
      severity: 'info',
    });

    saveFullState(state);
    res.status(201).json({ ok: true, createdCount: created.length, state });
  });

  // =========================================================================
  // PILLAR 2: MONTH-END CLOSE CHECKLIST & ACCOUNTING PERIOD LOCK
  // =========================================================================
  app.post('/api/erp/enterprise/period-close/execute', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const period = clampStr(body.period, 10) || todayStr().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(period)) {
      res.status(400).json({ error: 'Định dạng kỳ kế toán không hợp lệ (cần YYYY-MM).' });
      return;
    }

    const state = readFullState();
    if (!enforceErpRoleFlag(req, res, session, state, 'canClosePeriod', 'Khóa sổ kỳ kế toán')) return;
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const existingClose = (state.periodClosings || []).find((p) => p.period === period);
    if (existingClose && existingClose.lockedPeriod) {
      res.status(409).json({ error: `Kỳ kế toán ${period} đã được khóa sổ trước đó.` });
      return;
    }

    // Compute period P&L from salesOrders, costAllocationPools & journalEntries
    const periodSos = (state.salesOrders || []).filter(
      (s) => s.status !== 'draft' && s.status !== 'cancelled' && s.createdAt.startsWith(period)
    );
    const totalRevenueVnd =
      periodSos.reduce((s, o) => s + Math.max(0, o.subtotalVnd - o.discountVnd), 0) ||
      (state.salesOrders || [])
        .filter((s) => s.status !== 'draft' && s.status !== 'cancelled')
        .reduce((s, o) => s + Math.max(0, o.subtotalVnd - o.discountVnd), 0);
    const revenueDeductionsVnd = periodSos.reduce((s, o) => s + (o.discountVnd || 0), 0);
    const costBySku = new Map<string, number>();
    for (const p of state.productCatalog || []) costBySku.set(p.sku, p.standardCostVnd);
    for (const l of state.stockLots || []) {
      if (!costBySku.has(l.sku) && l.unitCostVnd > 0) costBySku.set(l.sku, l.unitCostVnd);
    }
    const targetSos = periodSos.length > 0 ? periodSos : (state.salesOrders || []).filter((s) => s.status !== 'draft' && s.status !== 'cancelled');
    const totalCogsVnd = targetSos.reduce(
      (s, o) =>
        s +
        o.lines.reduce((ls, ln) => ls + Math.round((ln.qty + (ln.bonusQty || 0)) * (costBySku.get(ln.sku) || 0)), 0),
      0
    );
    const totalOpexVnd = (state.costAllocationPools || [])
      .filter((c) => c.active)
      .reduce((s, c) => s + c.amountVnd, 0);
    const netProfitVnd = totalRevenueVnd - totalCogsVnd - totalOpexVnd;

    const jeCode = `BT-KC-${period.replace('-', '')}`;
    const closingJe: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: todayStr(),
      reference: `KH-KY-${period}`,
      source: 'manual',
      description: `Bút toán kết chuyển xác định KQKD kỳ ${period} (511/632/641/642 → 911 → 421)`,
      lines: [
        { accountCode: '511', accountName: 'Doanh thu bán hàng', debitVnd: totalRevenueVnd, creditVnd: 0 },
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: 0, creditVnd: totalRevenueVnd },
        { accountCode: '911', accountName: 'Xác định kết quả kinh doanh', debitVnd: totalCogsVnd + totalOpexVnd, creditVnd: 0 },
        { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: 0, creditVnd: totalCogsVnd },
        { accountCode: '642', accountName: 'Chi phí bán hàng & QLDN', debitVnd: 0, creditVnd: totalOpexVnd },
        netProfitVnd >= 0
          ? { accountCode: '911', accountName: 'Kết chuyển lãi kỳ ' + period, debitVnd: netProfitVnd, creditVnd: 0 }
          : { accountCode: '421', accountName: 'Kết chuyển lỗ kỳ ' + period, debitVnd: Math.abs(netProfitVnd), creditVnd: 0 },
        netProfitVnd >= 0
          ? { accountCode: '421', accountName: 'Lợi nhuận sau thuế chưa phân phối', debitVnd: 0, creditVnd: netProfitVnd }
          : { accountCode: '911', accountName: 'Xác định KQKD', debitVnd: 0, creditVnd: Math.abs(netProfitVnd) },
      ],
      totalVnd: totalRevenueVnd + totalCogsVnd + totalOpexVnd + Math.abs(netProfitVnd),
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [closingJe, ...(state.journalEntries || [])].slice(0, 500);

    const closingRecord: ErpPeriodClosing = {
      id: uid('pclose'),
      period,
      closedAt: new Date().toISOString(),
      closedBy: actor,
      totalRevenueVnd,
      revenueDeductionsVnd,
      totalCogsVnd,
      totalOpexVnd,
      netProfitVnd,
      closingJournalCode: jeCode,
      lockedPeriod: true,
    };
    state.periodClosings = [
      closingRecord,
      ...(state.periodClosings || []).filter((p) => p.period !== period),
    ].slice(0, 60);

    // Sync lock into accountingPeriods too
    const periods = state.accountingPeriods || [];
    const existingAccPeriod = periods.find((p) => p.period === period);
    if (existingAccPeriod) {
      existingAccPeriod.status = 'locked';
      existingAccPeriod.lockedAt = new Date().toISOString();
      existingAccPeriod.lockedBy = actor;
    } else {
      state.accountingPeriods = [
        {
          id: uid('ap'),
          period,
          label: `Kỳ kế toán Tháng ${period.slice(5, 7)}/${period.slice(0, 4)}`,
          status: 'locked' as const,
          lockedAt: new Date().toISOString(),
          lockedBy: actor,
          note: `Đã chốt kết chuyển ${jeCode} & khóa sổ kỳ ${period}.`,
        },
        ...periods,
      ].slice(0, 60);
    }

    appendLog(
      state,
      'accounting_gl',
      jeCode,
      actor,
      `Đóng sổ & Khóa kỳ kế toán ${period}: Lãi ròng ${netProfitVnd.toLocaleString('vi-VN')} đ (Bút toán ${jeCode}).`
    );
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: `KY-${period}`,
      action: 'Khóa sổ Kỳ Kế toán',
      field: 'accountingPeriod.status',
      oldValue: 'open',
      newValue: `locked (${jeCode})`,
      severity: 'critical',
    });

    saveFullState(state);
    res.status(201).json({ ok: true, closing: closingRecord, state });
  });

  // =========================================================================
  // PILLAR 3: TRADE REBATE PROGRAMS & DYNAMIC RISK GUARDRAILS
  // =========================================================================
  app.post('/api/erp/enterprise/rebates', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 160);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên chương trình chiết khấu sản lượng (Rebate).' });
      return;
    }
    const validChannels = ['distributor_gt', 'supermarket_mt', 'retail_store', 'fnb_b2b', 'all'] as const;
    const channel = validChannels.includes(body.channel) ? body.channel : 'distributor_gt';
    const rawTiers = Array.isArray(body.tiers) ? (body.tiers as Record<string, unknown>[]) : [];
    const tiers = rawTiers
      .slice(0, 6)
      .map((t) => ({
        minRevenueVnd: Math.round(clampNum(t.minRevenueVnd, 0)),
        rebatePct: clampNum(t.rebatePct, 0, 50),
      }))
      .filter((t) => t.rebatePct > 0)
      .sort((a, b) => a.minRevenueVnd - b.minRevenueVnd);

    if (tiers.length === 0) {
      res.status(400).json({ error: 'Cần ít nhất 1 bậc thưởng doanh số hợp lệ (> 0%).' });
      return;
    }

    const state = readFullState();
    const list = state.rebatePrograms || [];
    const actor = session.payload.fullName || 'Quản lý Thương mại';
    const rec: ErpRebateProgram = {
      id: uid('reb'),
      code: `REB-${String(list.length + 1).padStart(3, '0')}`,
      name,
      channel,
      partnerName: clampStr(body.partnerName, 120) || undefined,
      period: clampStr(body.period, 12) || todayStr().slice(0, 7),
      promoBudgetVnd: Math.round(clampNum(body.promoBudgetVnd, 0)),
      tiers,
      accruedAmountVnd: 0,
      status: 'active',
      updatedAt: new Date().toISOString(),
    };
    state.rebatePrograms = [rec, ...list].slice(0, 100);
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: rec.code,
      action: 'Tạo chương trình Rebate mới',
      field: 'tiers',
      oldValue: '—',
      newValue: `${tiers.length} bậc (max ${tiers[tiers.length - 1].rebatePct}%)`,
      severity: 'info',
    });
    saveFullState(state);
    res.status(201).json({ ok: true, program: rec, state });
  });

  app.post('/api/erp/enterprise/rebates/:id/accrue', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const prog = (state.rebatePrograms || []).find((p) => p.id === req.params.id);
    if (!prog) {
      res.status(404).json({ error: 'Không tìm thấy chương trình Rebate.' });
      return;
    }
    const mode: 'accrue' | 'settle' = req.body?.mode === 'settle' ? 'settle' : 'accrue';
    const amountVnd = Math.round(clampNum(req.body?.amountVnd, 0));
    if (amountVnd <= 0) {
      res.status(400).json({ error: 'Số tiền trích trước / quyết toán thưởng phải lớn hơn 0.' });
      return;
    }
    const actor = session.payload.fullName || 'Kế toán Thương mại';
    const jeCode = `BT-REB-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const je: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: todayStr(),
      reference: prog.code,
      source: 'sales',
      description:
        mode === 'accrue'
          ? `Trích trước chi phí thưởng sản lượng (Rebate) ${prog.code} — ${prog.name}`
          : `Quyết toán cấn trừ công nợ thưởng sản lượng ${prog.code} — ${prog.name}`,
      lines:
        mode === 'accrue'
          ? [
              { accountCode: '641', accountName: 'Chi phí bán hàng (Trade Promo / Rebate)', debitVnd: amountVnd, creditVnd: 0 },
              { accountCode: '335', accountName: 'Chi phí phải trả (Trích trước Rebate)', debitVnd: 0, creditVnd: amountVnd },
            ]
          : [
              { accountCode: '335', accountName: 'Chi phí phải trả (Quyết toán Rebate)', debitVnd: amountVnd, creditVnd: 0 },
              { accountCode: '131', accountName: 'Phải thu khách hàng (Cấn trừ thưởng)', debitVnd: 0, creditVnd: amountVnd },
            ],
      totalVnd: amountVnd,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...(state.journalEntries || [])].slice(0, 500);
    const oldStatus = prog.status;
    prog.accruedAmountVnd = amountVnd;
    prog.status = mode === 'settle' ? 'settled' : 'accrued';
    if (mode === 'accrue') prog.accrualJournalCode = jeCode;
    else prog.settledJournalCode = jeCode;
    prog.updatedAt = new Date().toISOString();

    appendLog(
      state,
      'accounting_gl',
      jeCode,
      actor,
      `${mode === 'accrue' ? 'Trích trước TK 335' : 'Quyết toán cấn trừ TK 131'} Rebate ${prog.code}: ${amountVnd.toLocaleString('vi-VN')} đ.`
    );
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: prog.code,
      action: mode === 'accrue' ? 'Trích trước Rebate TK 335' : 'Quyết toán Rebate TK 131',
      field: 'status',
      oldValue: oldStatus,
      newValue: `${prog.status} (${amountVnd.toLocaleString('vi-VN')} đ · ${jeCode})`,
      severity: 'warning',
    });

    saveFullState(state);
    res.json({ ok: true, program: prog, state });
  });

  app.post('/api/erp/enterprise/guardrails', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const list = state.guardrailRules || [];
    const actor = session.payload.fullName || 'Quản trị Rủi ro';

    const validMetrics: ErpGuardrailMetric[] = [
      'min_margin_floor',
      'max_discount_cap',
      'credit_limit_breach',
      'overdue_ar_days',
      'budget_utilization_pct',
    ];
    const validActions: ErpGuardrailRule['action'][] = ['warn', 'require_approval', 'block'];

    if (body.id) {
      const existing = list.find((g) => g.id === String(body.id));
      if (!existing) {
        res.status(404).json({ error: 'Không tìm thấy quy tắc chặn rủi ro.' });
        return;
      }
      const prevDesc = `${existing.thresholdValue} / ${existing.action} / ${existing.active ? 'Bật' : 'Tắt'}`;
      if (body.thresholdValue !== undefined) existing.thresholdValue = clampNum(body.thresholdValue, 0, 1000);
      if (validActions.includes(body.action)) existing.action = body.action;
      if (body.approverRole !== undefined) existing.approverRole = clampStr(body.approverRole, 80) || existing.approverRole;
      if (typeof body.active === 'boolean') existing.active = body.active;
      existing.updatedAt = new Date().toISOString();
      const nextDesc = `${existing.thresholdValue} / ${existing.action} / ${existing.active ? 'Bật' : 'Tắt'}`;
      appendAuditDiff(state, {
        actorName: actor,
        module: 'enterprise_suite',
        recordCode: existing.code,
        action: 'Cập nhật ngưỡng Chặn rủi ro',
        field: existing.metric,
        oldValue: prevDesc,
        newValue: nextDesc,
        severity: 'warning',
      });
      saveFullState(state);
      res.json({ ok: true, rule: existing, state });
      return;
    }

    const name = clampStr(body.name, 140);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên quy tắc kiểm soát.' });
      return;
    }
    const metric: ErpGuardrailMetric = validMetrics.includes(body.metric) ? body.metric : 'min_margin_floor';
    const action: ErpGuardrailRule['action'] = validActions.includes(body.action) ? body.action : 'require_approval';
    const rec: ErpGuardrailRule = {
      id: uid('gr'),
      code: `GR-${String(list.length + 1).padStart(2, '0')}`,
      name,
      metric,
      thresholdValue: clampNum(body.thresholdValue, 0, 1000),
      action,
      approverRole: clampStr(body.approverRole, 80) || 'Ban Giám đốc',
      active: true,
      updatedAt: new Date().toISOString(),
    };
    state.guardrailRules = [rec, ...list].slice(0, 60);
    saveFullState(state);
    res.status(201).json({ ok: true, rule: rec, state });
  });

  app.post('/api/erp/enterprise/guardrails/escalate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const title = clampStr(body.title, 180);
    const description = clampStr(body.description, 400);
    const amountVnd = Math.round(clampNum(body.amountVnd, 0));
    const approverRole = clampStr(body.approverRole, 80) || 'Ban Giám đốc';
    if (!title) {
      res.status(400).json({ error: 'Thiếu tiêu đề vi phạm cần trình duyệt.' });
      return;
    }
    const state = readFullState();
    const actor = session.payload.fullName || 'Kiểm soát Nội bộ';
    const approvals = state.approvals || [];
    const apr: ErpApprovalRecord = {
      id: uid('apr'),
      code: `PD-GR-${String(approvals.length + 1).padStart(3, '0')}`,
      category: 'contract',
      title,
      requesterName: actor,
      department: 'Kiểm soát Rủi ro ERP',
      amountVnd,
      neededByDate: daysOffset(1),
      description: description || 'Tự động trình duyệt từ Ma trận Chặn rủi ro (Guardrails).',
      approverLevel1: approverRole,
      approverLevel2: amountVnd >= 15_000_000 ? 'Ban Giám đốc' : undefined,
      status: 'pending_l1',
      decisionNotes: [],
      createdAt: new Date().toISOString(),
    };
    state.approvals = [apr, ...approvals].slice(0, 200);
    appendLog(state, 'approvals', apr.code, actor, `Trình duyệt vượt ngưỡng rủi ro: ${apr.title}`);
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: apr.code,
      action: 'Kích hoạt trình duyệt Guardrail',
      field: 'approvals',
      oldValue: 'Vi phạm chưa duyệt',
      newValue: `${apr.code} → ${approverRole}`,
      severity: 'warning',
    });
    saveFullState(state);
    res.status(201).json({ ok: true, approval: apr, state });
  });

  // =========================================================================
  // PILLAR 4: WAVE PICKING LOAD PLANNER & LOT TRACEABILITY / RMA RECALL
  // =========================================================================
  app.post('/api/erp/enterprise/wave-pick/create', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const transferIds = Array.isArray(body.transferIds) ? body.transferIds.map((x: unknown) => String(x)) : [];
    const pickerName = clampStr(body.pickerName, 80) || session.payload.fullName || 'Tổ Kho xuất';
    const routeLabel = clampStr(body.routeLabel, 80) || 'Tuyến giao nội thành';

    const state = readFullState();
    const matched = (state.warehouseTransfers || []).filter(
      (t) =>
        t.status === 'pending' &&
        t.direction === 'outbound_so' &&
        (transferIds.length === 0 || transferIds.includes(t.id))
    );
    if (matched.length === 0) {
      res.status(400).json({ error: 'Không có phiếu xuất kho SO đang chờ để gom đợt nhặt hàng.' });
      return;
    }

    const bySku = new Map<string, ErpWavePickItem>();
    for (const tr of matched) {
      for (const ln of tr.lines) {
        const prev = bySku.get(ln.sku);
        const bin = (state.warehouseBins || []).find((b) => b.assignedSkus.includes(ln.sku))?.code || ln.binCode || 'Kệ A1';
        if (prev) {
          prev.totalDemandQty += ln.demandQty;
        } else {
          bySku.set(ln.sku, {
            sku: ln.sku,
            productName: ln.productName,
            unit: ln.unit,
            binCode: bin,
            totalDemandQty: ln.demandQty,
            pickedQty: 0,
          });
        }
      }
    }

    const wavePicks = state.wavePicks || [];
    const wp: ErpWavePick = {
      id: uid('wp'),
      code: `WAVE-${new Date().getFullYear()}-${String(wavePicks.length + 1).padStart(3, '0')}`,
      date: todayStr(),
      warehouseId: matched[0].warehouseId,
      warehouseName: `${matched[0].warehouseName} · ${routeLabel}`,
      pickerName,
      transferCodes: matched.map((m) => m.code),
      items: Array.from(bySku.values()),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    state.wavePicks = [wp, ...wavePicks].slice(0, 100);
    appendLog(
      state,
      'warehouse_wms',
      wp.code,
      pickerName,
      `Gom ${matched.length} phiếu xuất (${wp.transferCodes.join(', ')}) thành đợt nhặt hàng ${wp.code} (${routeLabel}).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, wavePick: wp, state });
  });

  app.post('/api/erp/enterprise/lot-recall', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const lotNumber = clampStr(body.lotNumber, 60).toUpperCase();
    const reason = clampStr(body.reason, 260) || 'Phát hiện lỗi chất lượng / cảnh báo ATTP — khóa lô thu hồi khẩn cấp';
    const severity: 'high' | 'critical' = body.severity === 'high' ? 'high' : 'critical';

    if (!lotNumber) {
      res.status(400).json({ error: 'Vui lòng nhập hoặc chọn Số Lô cần khóa & thu hồi.' });
      return;
    }

    const state = readFullState();
    if (!enforceErpRoleFlag(req, res, session, state, 'canRecallLots', 'Khóa & Thu hồi lô hàng')) return;
    const actor = session.payload.fullName || 'Trưởng bộ phận QC';
    const matchingLots = (state.stockLots || []).filter((l) => l.lotNumber.toUpperCase() === lotNumber);
    const matchingMoves = (state.stockMoves || []).filter((m) => m.lotNumber.toUpperCase() === lotNumber);

    if (matchingLots.length === 0 && matchingMoves.length === 0) {
      res.status(404).json({ error: `Không tìm thấy dữ liệu tồn kho hay thẻ kho của Số Lô "${lotNumber}".` });
      return;
    }

    const refSku = matchingLots[0]?.sku || matchingMoves[0]?.sku || 'SKU';
    const refName = matchingLots[0]?.productName || matchingMoves[0]?.productName || lotNumber;
    const refUnit = matchingLots[0]?.unit || matchingMoves[0]?.unit || 'đv';

    // Quarantine all remaining on-hand stock of this lot across warehouses
    let quarantinedQty = 0;
    let quarantinedValueVnd = 0;
    for (const lot of matchingLots) {
      if (lot.qtyOnHand > 0) {
        quarantinedQty += lot.qtyOnHand;
        quarantinedValueVnd += Math.round(lot.qtyOnHand * lot.unitCostVnd);
        lot.qtyOnHand = 0;
        lot.updatedAt = new Date().toISOString();
      }
    }

    // Trace all outbound customers/branches who received this lot
    const affectedMap = new Map<string, ErpLotRecallAffected>();
    for (const mv of matchingMoves) {
      if (mv.qtyOut > 0) {
        const ref = mv.referenceCode || mv.code;
        const key = `${ref}__${mv.partnerName || mv.warehouseName}`;
        const prev = affectedMap.get(key);
        if (prev) {
          prev.qtyDelivered += mv.qtyOut;
        } else {
          affectedMap.set(key, {
            partnerName: mv.partnerName || mv.warehouseName || 'Khách hàng / Chi nhánh',
            docCode: ref,
            qtyDelivered: mv.qtyOut,
            unit: mv.unit,
            contacted: false,
          });
        }
      }
    }

    // Also link matching outbound warehouse transfers by lotNumber
    for (const tr of state.warehouseTransfers || []) {
      if (tr.direction === 'outbound_so' && tr.status === 'done') {
        for (const ln of tr.lines) {
          if (ln.lotNumber && ln.lotNumber.toUpperCase() === lotNumber) {
            const key = `${tr.sourceDocCode}__${tr.partnerName}`;
            if (!affectedMap.has(key)) {
              affectedMap.set(key, {
                partnerName: tr.partnerName,
                docCode: tr.sourceDocCode,
                qtyDelivered: ln.doneQty || ln.demandQty,
                unit: ln.unit,
                contacted: false,
              });
            }
          }
        }
      }
    }

    let jeCode: string | undefined;
    if (quarantinedValueVnd > 0) {
      jeCode = `BT-THL-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      state.journalEntries = [
        {
          id: uid('je'),
          code: jeCode,
          date: todayStr(),
          reference: lotNumber,
          source: 'manual' as const,
          description: `Cách ly kho chờ xử lý thu hồi Lô ${lotNumber} (${quarantinedQty} ${refUnit})`,
          lines: [
            { accountCode: '1381', accountName: 'Tài sản thiếu / Hàng lỗi chờ xử lý QC', debitVnd: quarantinedValueVnd, creditVnd: 0 },
            { accountCode: '156', accountName: 'Hàng hóa tồn kho (Khóa lô thu hồi)', debitVnd: 0, creditVnd: quarantinedValueVnd },
          ],
          totalVnd: quarantinedValueVnd,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...(state.journalEntries || []),
      ].slice(0, 500);
    }

    const recalls = state.lotRecalls || [];
    const rec: ErpLotRecallRecord = {
      id: uid('rcl'),
      code: `RMA-LOT-${String(recalls.length + 1).padStart(3, '0')}`,
      date: todayStr(),
      lotNumber,
      sku: refSku,
      productName: refName,
      unit: refUnit,
      severity,
      reason,
      quarantinedQty,
      recoveredQty: 0,
      affectedCustomers: Array.from(affectedMap.values()),
      status: 'quarantined',
      actorName: actor,
      journalCode: jeCode,
      updatedAt: new Date().toISOString(),
    };
    state.lotRecalls = [rec, ...recalls].slice(0, 100);

    appendLog(
      state,
      'warehouse_wms',
      rec.code,
      actor,
      `KHÓA LÔ & PHÁT LỆNH THU HỒI ${lotNumber}: Cách ly ${quarantinedQty} ${refUnit} tại kho, truy vết ${rec.affectedCustomers.length} điểm nhận.`
    );
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: rec.code,
      action: 'Khóa lô & Phát lệnh Thu hồi RMA',
      field: `lot:${lotNumber}`,
      oldValue: `Tồn khả dụng ${quarantinedQty} ${refUnit}`,
      newValue: `Cách ly QC (0 khả dụng · ${rec.affectedCustomers.length} khách bị ảnh hưởng)`,
      severity: 'critical',
    });

    saveFullState(state);
    res.status(201).json({ ok: true, recall: rec, state });
  });

  app.patch('/api/erp/enterprise/lot-recall/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const rec = (state.lotRecalls || []).find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Không tìm thấy lệnh thu hồi lô.' });
      return;
    }
    const validStatuses: ErpLotRecallRecord['status'][] = ['investigating', 'quarantined', 'recalled', 'closed'];
    const prev = rec.status;
    if (validStatuses.includes(req.body?.status)) rec.status = req.body.status;
    if (req.body?.recoveredQty !== undefined) rec.recoveredQty = Math.round(clampNum(req.body.recoveredQty, 0, 1_000_000));
    if (typeof req.body?.markAllContacted === 'boolean' && req.body.markAllContacted) {
      rec.affectedCustomers = rec.affectedCustomers.map((c) => ({ ...c, contacted: true }));
    }
    rec.updatedAt = new Date().toISOString();
    appendAuditDiff(state, {
      actorName: session.payload.fullName || 'QC',
      module: 'enterprise_suite',
      recordCode: rec.code,
      action: 'Cập nhật tiến độ Thu hồi Lô',
      field: 'status',
      oldValue: prev,
      newValue: `${rec.status} (Thu hồi ${rec.recoveredQty} ${rec.unit})`,
      severity: 'warning',
    });
    saveFullState(state);
    res.json({ ok: true, recall: rec, state });
  });

  // =========================================================================
  // PILLAR 5: DEPARTMENT BUDGET CONTROL & BANK STATEMENT AUTO-MATCHING
  // =========================================================================
  app.post('/api/erp/enterprise/budgets', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const list = state.budgetControlPlans || [];
    const actor = session.payload.fullName || 'Kế toán trưởng';

    const validGroups: ErpBudgetControlPlan['costGroup'][] = [
      'rent_utilities',
      'payroll_ops',
      'logistics_shipping',
      'marketing_platform',
      'procurement',
      'admin_overhead',
    ];

    if (body.id) {
      const existing = list.find((b) => b.id === String(body.id));
      if (!existing) {
        res.status(404).json({ error: 'Không tìm thấy hạn mức ngân sách.' });
        return;
      }
      const oldLimit = existing.budgetLimitVnd;
      if (body.budgetLimitVnd !== undefined) existing.budgetLimitVnd = Math.round(clampNum(body.budgetLimitVnd, 0));
      if (body.warnPct !== undefined) existing.warnPct = clampNum(body.warnPct, 10, 100);
      if (body.hardCapPct !== undefined) existing.hardCapPct = clampNum(body.hardCapPct, 50, 150);
      if (body.note !== undefined) existing.note = clampStr(body.note, 200);
      existing.updatedAt = new Date().toISOString();
      appendAuditDiff(state, {
        actorName: actor,
        module: 'enterprise_suite',
        recordCode: existing.code,
        action: 'Điều chỉnh hạn mức Ngân sách',
        field: 'budgetLimitVnd',
        oldValue: `${oldLimit.toLocaleString('vi-VN')} đ`,
        newValue: `${existing.budgetLimitVnd.toLocaleString('vi-VN')} đ`,
        severity: 'warning',
      });
      saveFullState(state);
      res.json({ ok: true, budget: existing, state });
      return;
    }

    const department = clampStr(body.department, 120);
    const branchName = clampStr(body.branchName, 120) || 'Toàn hệ thống';
    if (!department) {
      res.status(400).json({ error: 'Vui lòng nhập tên Phòng ban / Bộ phận.' });
      return;
    }
    const costGroup: ErpBudgetControlPlan['costGroup'] = validGroups.includes(body.costGroup)
      ? body.costGroup
      : 'admin_overhead';
    const rec: ErpBudgetControlPlan = {
      id: uid('bcp'),
      code: `NS-${String(list.length + 1).padStart(3, '0')}`,
      period: clampStr(body.period, 10) || todayStr().slice(0, 7),
      branchName,
      department,
      costGroup,
      budgetLimitVnd: Math.round(clampNum(body.budgetLimitVnd, 0)),
      warnPct: clampNum(body.warnPct, 10, 100) || 80,
      hardCapPct: clampNum(body.hardCapPct, 50, 150) || 100,
      ownerName: clampStr(body.ownerName, 80) || actor,
      note: clampStr(body.note, 200) || undefined,
      updatedAt: new Date().toISOString(),
    };
    state.budgetControlPlans = [rec, ...list].slice(0, 100);
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: rec.code,
      action: 'Tạo hạn mức Ngân sách mới',
      field: `${rec.department} (${rec.branchName})`,
      oldValue: '—',
      newValue: `${rec.budgetLimitVnd.toLocaleString('vi-VN')} đ`,
      severity: 'info',
    });
    saveFullState(state);
    res.status(201).json({ ok: true, budget: rec, state });
  });

  app.post('/api/erp/enterprise/period-close/reopen', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const period = clampStr(req.body?.period, 7);
    const reason = clampStr(req.body?.reason, 220);
    if (!/^\d{4}-\d{2}$/.test(period)) {
      res.status(400).json({ error: 'Định dạng kỳ kế toán không hợp lệ (YYYY-MM).' });
      return;
    }
    if (reason.length < 5) {
      res.status(400).json({ error: 'Bắt buộc nhập lý do mở khóa kỳ kế toán (tối thiểu 5 ký tự) để lưu vết Kiểm toán.' });
      return;
    }
    const state = readFullState();
    if (!enforceErpRoleFlag(req, res, session, state, 'canClosePeriod', 'Mở khóa kỳ kế toán')) return;
    const actor = session.payload.fullName || 'Giám đốc Tài chính';
    let changed = false;
    for (const p of state.periodClosings || []) {
      if (p.period === period && p.lockedPeriod) {
        p.lockedPeriod = false;
        changed = true;
      }
    }
    for (const ap of state.accountingPeriods || []) {
      if (ap.period === period && ap.status === 'locked') {
        ap.status = 'open';
        ap.note = `Mở khóa lại bởi ${actor}: ${reason}`;
        changed = true;
      }
    }
    if (!changed) {
      res.status(400).json({ error: `Kỳ ${period} hiện đang ở trạng thái mở.` });
      return;
    }
    appendLog(
      state,
      'accounting_gl',
      `UNLOCK-${period}`,
      actor,
      `Mở khóa lại kỳ kế toán ${period} — Lý do: ${reason}`
    );
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: `KY-${period}`,
      action: 'Mở khóa Kỳ Kế toán (Manager Override)',
      field: 'accountingPeriod.status',
      oldValue: 'locked',
      newValue: `open · Lý do: ${reason}`,
      severity: 'critical',
    });
    saveFullState(state);
    res.json({ ok: true, period, state });
  });

  app.post('/api/erp/enterprise/bank/import-match', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const rawLines = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
    if (rawLines.length === 0) {
      res.status(400).json({ error: 'Không có dòng sao kê ngân hàng nào để đối soát.' });
      return;
    }

    const state = readFullState();
    const actor = session.payload.fullName || 'Kế toán Ngân hàng';
    const today = todayStr();
    const openDebts = (state.debtEntries || []).filter((d) => d.status !== 'paid' && d.remainingAmountVnd > 0);
    const recons = state.bankReconciliations || [];
    const existingRefs = new Set(recons.map((r) => r.code.trim().toUpperCase()));
    let matchedCount = 0;
    let skippedDuplicateCount = 0;
    let skippedLockedCount = 0;
    let totalMatchedVnd = 0;

    for (const raw of rawLines.slice(0, 80)) {
      const date = clampStr(raw.date, 20) || today;
      const bankRef = clampStr(raw.bankRef, 60) || `FT${Date.now().toString().slice(-6)}`;
      const normRef = bankRef.trim().toUpperCase();
      if (existingRefs.has(normRef)) {
        skippedDuplicateCount += 1;
        continue;
      }
      if (isAccountingPeriodLocked(state, date)) {
        skippedLockedCount += 1;
        continue;
      }
      existingRefs.add(normRef);

      const description = clampStr(raw.description, 220);
      const direction: 'in' | 'out' = raw.direction === 'out' ? 'out' : 'in';
      const amountVnd = Math.round(clampNum(raw.amountVnd, 0));
      if (amountVnd <= 0) continue;

      const explicitDebtId = clampStr(raw.matchedDebtId, 60);
      const upperDesc = description.toUpperCase();
      // Honor explicit manual override from preview first; otherwise auto-match VietQR/code/name/amount
      let debtMatch = explicitDebtId
        ? openDebts.find(
            (d) =>
              d.id === explicitDebtId &&
              d.status !== 'paid' &&
              d.remainingAmountVnd > 0 &&
              ((direction === 'in' && d.type === 'receivable') ||
                (direction === 'out' && d.type === 'payable'))
          )
        : undefined;

      if (!debtMatch && explicitDebtId !== '__NONE__') {
        debtMatch = openDebts.find((d) => {
          if (d.status === 'paid' || d.remainingAmountVnd <= 0) return false;
          if (direction === 'in' && d.type !== 'receivable') return false;
          if (direction === 'out' && d.type !== 'payable') return false;
          const codeHit =
            upperDesc.includes(d.code.toUpperCase()) ||
            (d.sourceDocCode && upperDesc.includes(d.sourceDocCode.toUpperCase()));
          const nameHit =
            d.partnerName.length >= 4 && upperDesc.includes(d.partnerName.toUpperCase().slice(0, 12));
          const amountClose = Math.abs(d.remainingAmountVnd - amountVnd) <= 5000;
          return codeHit || (nameHit && amountClose) || amountClose;
        });
      }

      let jeCode: string | undefined;
      if (debtMatch) {
        const applied = Math.min(amountVnd, debtMatch.remainingAmountVnd);
        jeCode = `BT-SK-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
        const jeSource: 'sales' | 'purchase' = direction === 'in' ? 'sales' : 'purchase';
        state.journalEntries = [
          {
            id: uid('je'),
            code: jeCode,
            date,
            reference: bankRef,
            source: jeSource,
            description: `Khớp sao kê tự động ${bankRef}: ${debtMatch.partnerName} (${debtMatch.code})`,
            lines:
              direction === 'in'
                ? [
                    { accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: applied, creditVnd: 0 },
                    { accountCode: '131', accountName: 'Phải thu khách hàng', debitVnd: 0, creditVnd: applied },
                  ]
                : [
                    { accountCode: '331', accountName: 'Phải trả người bán', debitVnd: applied, creditVnd: 0 },
                    { accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: 0, creditVnd: applied },
                  ],
            totalVnd: applied,
            createdBy: actor,
            createdAt: new Date().toISOString(),
          },
          ...(state.journalEntries || []),
        ].slice(0, 500);

        debtMatch.paidAmountVnd += applied;
        debtMatch.remainingAmountVnd = Math.max(0, debtMatch.totalAmountVnd - debtMatch.paidAmountVnd);
        debtMatch.status = debtMatch.remainingAmountVnd <= 0 ? 'paid' : 'partial';
        debtMatch.payments.push({
          id: uid('pay'),
          date,
          amountVnd: applied,
          method: 'bank',
          journalCode: jeCode,
          actor,
          note: `Auto-Match Sao kê ${bankRef}`,
        });

        // Update linked SO paymentStatus if receivable fully paid
        if (debtMatch.type === 'receivable') {
          const so = (state.salesOrders || []).find(
            (s) => s.arCode === debtMatch.code || s.code === debtMatch.sourceDocCode
          );
          if (so) {
            so.paymentStatus = debtMatch.remainingAmountVnd <= 0 ? 'paid' : 'partial';
            if (so.paymentStatus === 'paid' && so.deliveryStatus === 'delivered') so.status = 'paid';
          }
        }

        recordCashMovementFromExternal(state, {
          direction,
          category: direction === 'in' ? 'receipt_ar' : 'payment_ap',
          amountVnd: applied,
          paymentMethod: 'bank',
          counterpartyName: debtMatch.partnerName,
          linkedDebtCode: debtMatch.code,
          linkedDocCode: debtMatch.sourceDocCode,
          journalCode: jeCode,
          description: `Khớp sao kê ${bankRef} — ${debtMatch.code}`,
          actorName: actor,
        });

        matchedCount += 1;
        totalMatchedVnd += applied;
      }

      const defaultWh = (state.warehouses || [])[0];
      const reconLine: ErpBankReconLine = {
        id: uid('brk'),
        code: bankRef,
        date,
        sourceChannel: 'bank_vcb',
        branchId: defaultWh?.id || 'wh_hcm_main',
        branchName: defaultWh?.name || 'Chi nhánh Trung tâm',
        referenceText: description || `Giao dịch ngân hàng ${bankRef}`,
        grossAmountVnd: amountVnd,
        platformFeeVnd: 0,
        netAmountVnd: amountVnd,
        status: debtMatch ? 'matched' : 'unmatched',
        matchedDocCode: debtMatch?.code,
        journalCode: jeCode,
        reconciledBy: debtMatch ? actor : undefined,
        reconciledAt: debtMatch ? new Date().toISOString() : undefined,
        createdAt: new Date().toISOString(),
      };
      recons.unshift(reconLine);
    }

    state.bankReconciliations = recons.slice(0, 200);
    appendLog(
      state,
      'accounting_gl',
      `SK-${today.slice(5)}`,
      actor,
      `Import & Auto-Match sao kê ngân hàng: Khớp ${matchedCount}/${rawLines.length} dòng (${totalMatchedVnd.toLocaleString('vi-VN')} đ)${skippedDuplicateCount > 0 ? ` · Bỏ qua ${skippedDuplicateCount} mã trùng` : ''}${skippedLockedCount > 0 ? ` · Chặn ${skippedLockedCount} dòng kỳ đã khóa` : ''}.`
    );
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: `SK-${today}`,
      action: 'Đối soát sao kê Ngân hàng tự động',
      field: 'bankReconciliations',
      oldValue: `${rawLines.length} dòng import`,
      newValue: `Khớp ${matchedCount} dòng (${totalMatchedVnd.toLocaleString('vi-VN')} đ) · Trùng: ${skippedDuplicateCount}`,
      severity: 'info',
    });

    saveFullState(state);
    res.status(201).json({
      ok: true,
      matchedCount,
      skippedDuplicateCount,
      skippedLockedCount,
      totalMatchedVnd,
      state,
    });
  });

  // =========================================================================
  // PILLAR 7: NO-CODE WORKFLOW AUTOMATION STUDIO (WHEN -> IF -> THEN ENGINE)
  // =========================================================================
  app.post('/api/erp/enterprise/workflows/rules', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên quy tắc tự động hóa.' });
      return;
    }
    const validTriggers: ErpAutomationTriggerType[] = [
      'so_amount_over',
      'so_discount_over',
      'overdue_ar_days',
      'near_expiry_days',
      'low_stock_minmax',
      'cash_over_float',
      'high_food_cost',
    ];
    const validActions: ErpAutomationActionType[] = [
      'create_l2_approval',
      'create_followup_task',
      'create_clearance_approval',
      'create_draft_rfq',
      'notify_remit',
      'flag_reorder',
      'alert_manager',
    ];
    const triggerType: ErpAutomationTriggerType = validTriggers.includes(body.triggerType)
      ? body.triggerType
      : 'so_amount_over';
    const actionType: ErpAutomationActionType = validActions.includes(body.actionType)
      ? body.actionType
      : 'create_l2_approval';

    const state = readFullState();
    const actor = session.payload.fullName || 'Quản trị Hệ thống';
    const newRule: ErpAutomationRule = {
      id: uid('wf'),
      name,
      triggerType,
      thresholdValue: clampNum(body.thresholdValue, 1, 5_000_000_000),
      actionType,
      description: clampStr(body.description, 220) || undefined,
      active: true,
      triggerCount: 0,
    };
    state.automationRules = [newRule, ...(state.automationRules || [])].slice(0, 60);
    appendAuditDiff(state, {
      actorName: actor,
      module: 'enterprise_suite',
      recordCode: newRule.id.toUpperCase(),
      action: 'Tạo quy tắc Tự động hóa No-Code',
      field: 'automationRules',
      oldValue: '—',
      newValue: `${newRule.name} (${triggerType} ≥ ${newRule.thresholdValue} → ${actionType})`,
      severity: 'info',
    });
    saveFullState(state);
    res.status(201).json({ ok: true, rule: newRule, state });
  });

  app.patch('/api/erp/enterprise/workflows/rules/:id/toggle', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const rule = (state.automationRules || []).find((r) => r.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Không tìm thấy quy tắc tự động hóa.' });
      return;
    }
    const prev = rule.active;
    rule.active = typeof req.body?.active === 'boolean' ? req.body.active : !rule.active;
    appendAuditDiff(state, {
      actorName: session.payload.fullName || 'Quản trị',
      module: 'enterprise_suite',
      recordCode: rule.id.toUpperCase(),
      action: `Chuyển trạng thái Luật "${rule.name}"`,
      field: 'active',
      oldValue: prev ? 'Bật' : 'Tắt',
      newValue: rule.active ? 'Bật' : 'Tắt',
      severity: 'info',
    });
    saveFullState(state);
    res.json({ ok: true, rule, state });
  });

  app.delete('/api/erp/enterprise/workflows/rules/:id', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const existing = (state.automationRules || []).find((r) => r.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy quy tắc cần xóa.' });
      return;
    }
    state.automationRules = (state.automationRules || []).filter((r) => r.id !== req.params.id);
    appendAuditDiff(state, {
      actorName: session.payload.fullName || 'Quản trị',
      module: 'enterprise_suite',
      recordCode: existing.id.toUpperCase(),
      action: 'Xóa quy tắc Tự động hóa',
      field: 'automationRules',
      oldValue: existing.name,
      newValue: 'Đã xóa',
      severity: 'warning',
    });
    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/enterprise/workflows/evaluate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const dryRun = Boolean(req.body?.dryRun);
    const ruleIdFilter = clampStr(req.body?.ruleId, 60);
    const state = readFullState();
    const actor = session.payload.fullName || 'Workflow Engine';
    const nowIso = new Date().toISOString();
    const today = todayStr();
    const todayMs = new Date(`${today}T00:00:00`).getTime();

    const activeRules = (state.automationRules || []).filter(
      (r) => r.active && (!ruleIdFilter || r.id === ruleIdFilter)
    );

    const evaluations: Array<{
      ruleId: string;
      ruleName: string;
      triggerType: ErpAutomationTriggerType;
      actionType: ErpAutomationActionType;
      matchedCount: number;
      createdActions: string[];
      samples: Array<{ refCode: string; label: string; metricText: string }>;
    }> = [];

    let totalActionsCreated = 0;

    for (const rule of activeRules) {
      const samples: Array<{ refCode: string; label: string; metricText: string }> = [];
      const createdActions: string[] = [];

      if (rule.triggerType === 'so_amount_over') {
        const hits = (state.salesOrders || []).filter(
          (so) => so.status !== 'cancelled' && so.totalVnd >= rule.thresholdValue
        );
        for (const so of hits.slice(0, 8)) {
          samples.push({
            refCode: so.code,
            label: `${so.code} · ${so.customerName}`,
            metricText: `${so.totalVnd.toLocaleString('vi-VN')} đ`,
          });
          if (!dryRun) {
            if (rule.actionType === 'create_l2_approval' || rule.actionType === 'create_clearance_approval') {
              const dup = (state.approvals || []).some(
                (a) => a.title.includes(so.code) && a.status.startsWith('pending')
              );
              if (!dup) {
                const code = `PD-WF-${String((state.approvals || []).length + 1).padStart(3, '0')}`;
                const apr: ErpApprovalRecord = {
                  id: uid('apr'),
                  code,
                  category: 'contract',
                  title: `[Workflow] Phê duyệt cấp 2 đơn ${so.code} (${so.customerName})`,
                  requesterName: actor,
                  department: 'Kinh doanh & Kiểm soát Rủi ro',
                  amountVnd: so.totalVnd,
                  neededByDate: today,
                  description: `Kích hoạt bởi luật "${rule.name}": Giá trị đơn ${so.totalVnd.toLocaleString('vi-VN')} đ ≥ ngưỡng ${rule.thresholdValue.toLocaleString('vi-VN')} đ.`,
                  approverLevel1: 'Trưởng phòng Kinh doanh',
                  approverLevel2: 'Giám đốc Tài chính / CEO',
                  status: 'pending_l1',
                  decisionNotes: [],
                  createdAt: nowIso,
                };
                state.approvals = [apr, ...(state.approvals || [])].slice(0, 300);
                createdActions.push(`Tạo phiếu duyệt ${code} cho ${so.code}`);
                totalActionsCreated += 1;
              }
            } else if (rule.actionType === 'create_followup_task' || rule.actionType === 'alert_manager') {
              const dup = (state.scheduledActivities || []).some(
                (t) => t.recordCode === so.code && t.status === 'open' && t.summary.includes('[Workflow]')
              );
              if (!dup) {
                const act: ErpScheduledActivity = {
                  id: uid('act'),
                  module: 'sales_fmcg',
                  recordId: so.id,
                  recordCode: so.code,
                  activityType: 'todo',
                  summary: `[Workflow] Kiểm tra & xác nhận đơn giá trị cao ${so.code} (${so.totalVnd.toLocaleString('vi-VN')} đ)`,
                  dueDate: today,
                  assigneeName: actor,
                  status: 'open',
                  createdBy: actor,
                  createdAt: nowIso,
                };
                state.scheduledActivities = [act, ...(state.scheduledActivities || [])].slice(0, 300);
                createdActions.push(`Tạo việc theo dõi cho ${so.code}`);
                totalActionsCreated += 1;
              }
            }
          }
        }
      } else if (rule.triggerType === 'so_discount_over') {
        const hits = (state.salesOrders || []).filter(
          (so) =>
            so.status !== 'cancelled' &&
            so.lines.some((ln) => (ln.discountPct || 0) > rule.thresholdValue)
        );
        for (const so of hits.slice(0, 8)) {
          const maxDisc = Math.max(...so.lines.map((l) => l.discountPct || 0));
          samples.push({
            refCode: so.code,
            label: `${so.code} · ${so.customerName}`,
            metricText: `Chiết khấu ${maxDisc}% > ${rule.thresholdValue}%`,
          });
          if (!dryRun) {
            const dup = (state.approvals || []).some(
              (a) => a.title.includes(so.code) && a.title.includes('chiết khấu')
            );
            if (!dup) {
              const code = `PD-CK-${String((state.approvals || []).length + 1).padStart(3, '0')}`;
              const apr: ErpApprovalRecord = {
                id: uid('apr'),
                code,
                category: 'expense',
                title: `[Workflow] Trình duyệt ngoại lệ chiết khấu ${maxDisc}% — ${so.code}`,
                requesterName: actor,
                department: 'Kinh doanh',
                amountVnd: so.discountVnd || so.totalVnd,
                neededByDate: today,
                description: `Đơn ${so.code} (${so.customerName}) có dòng chiết khấu ${maxDisc}% vượt trần ${rule.thresholdValue}%.`,
                approverLevel1: 'Giám đốc Kinh doanh',
                status: 'pending_l1',
                decisionNotes: [],
                createdAt: nowIso,
              };
              state.approvals = [apr, ...(state.approvals || [])].slice(0, 300);
              createdActions.push(`Tạo phiếu duyệt CK ${code} (${so.code})`);
              totalActionsCreated += 1;
            }
          }
        }
      } else if (rule.triggerType === 'overdue_ar_days') {
        const hits = (state.debtEntries || []).filter((d) => {
          if (d.type !== 'receivable' || d.status === 'paid' || d.remainingAmountVnd <= 0) return false;
          const od = Math.floor((todayMs - new Date(`${d.dueDate}T00:00:00`).getTime()) / 86400_000);
          return od >= rule.thresholdValue;
        });
        for (const d of hits.slice(0, 8)) {
          const od = Math.floor((todayMs - new Date(`${d.dueDate}T00:00:00`).getTime()) / 86400_000);
          samples.push({
            refCode: d.code,
            label: `${d.code} · ${d.partnerName}`,
            metricText: `Quá hạn ${od} ngày · ${d.remainingAmountVnd.toLocaleString('vi-VN')} đ`,
          });
          if (!dryRun) {
            const dup = (state.scheduledActivities || []).some(
              (t) => t.recordCode === d.code && t.status === 'open' && t.summary.includes('Đòi nợ')
            );
            if (!dup) {
              const act: ErpScheduledActivity = {
                id: uid('act'),
                module: 'accounting_gl',
                recordId: d.id,
                recordCode: d.code,
                activityType: 'call',
                summary: `[Workflow] Đòi nợ quá hạn ${od}d — ${d.partnerName} (${d.remainingAmountVnd.toLocaleString('vi-VN')} đ)`,
                dueDate: today,
                assigneeName: actor,
                status: 'open',
                createdBy: actor,
                createdAt: nowIso,
              };
              state.scheduledActivities = [act, ...(state.scheduledActivities || [])].slice(0, 300);
              createdActions.push(`Tạo lịch gọi đòi nợ ${d.code}`);
              totalActionsCreated += 1;
            }
          }
        }
      } else if (rule.triggerType === 'near_expiry_days') {
        const cutoffMs = todayMs + rule.thresholdValue * 86400_000;
        const hits = (state.stockLots || []).filter(
          (l) => l.qtyOnHand > 0 && l.expiryDate && new Date(`${l.expiryDate}T00:00:00`).getTime() <= cutoffMs
        );
        for (const l of hits.slice(0, 8)) {
          samples.push({
            refCode: l.lotNumber,
            label: `${l.lotNumber} · ${l.productName}`,
            metricText: `HSD ${l.expiryDate} · Tồn ${l.qtyOnHand} ${l.unit}`,
          });
          if (!dryRun && (rule.actionType === 'create_clearance_approval' || rule.actionType === 'create_l2_approval')) {
            const dup = (state.approvals || []).some((a) => a.title.includes(l.lotNumber));
            if (!dup) {
              const code = `PD-HSD-${String((state.approvals || []).length + 1).padStart(3, '0')}`;
              const apr: ErpApprovalRecord = {
                id: uid('apr'),
                code,
                category: 'expense',
                title: `[Workflow] Xả hàng KM Lô cận date ${l.lotNumber} (${l.productName})`.slice(0, 160),
                requesterName: actor,
                department: 'Kho vận WMS',
                amountVnd: Math.round(l.qtyOnHand * l.unitCostVnd),
                neededByDate: today,
                description: `Tự động tạo từ luật "${rule.name}": Tồn ${l.qtyOnHand} ${l.unit}, HSD ${l.expiryDate}.`,
                approverLevel1: 'Quản lý Vận hành',
                status: 'pending_l1',
                decisionNotes: [],
                createdAt: nowIso,
              };
              state.approvals = [apr, ...(state.approvals || [])].slice(0, 300);
              createdActions.push(`Tạo phiếu duyệt xả lô ${code}`);
              totalActionsCreated += 1;
            }
          }
        }
      } else if (rule.triggerType === 'low_stock_minmax') {
        const bySku = new Map<string, number>();
        for (const l of state.stockLots || []) {
          if (l.qtyOnHand <= 0) continue;
          if (l.expiryDate && l.expiryDate < today) continue;
          bySku.set(l.sku, (bySku.get(l.sku) || 0) + l.qtyOnHand);
        }
        const hits = (state.productCatalog || []).filter(
          (p) => p.productType !== 'service' && (bySku.get(p.sku) || 0) < Math.max(p.minStockQty, rule.thresholdValue)
        );
        for (const p of hits.slice(0, 6)) {
          const curQty = bySku.get(p.sku) || 0;
          samples.push({
            refCode: p.sku,
            label: `${p.sku} · ${p.name}`,
            metricText: `Tồn ${curQty} < ngưỡng ${Math.max(p.minStockQty, rule.thresholdValue)} ${p.unit}`,
          });
          if (!dryRun && (rule.actionType === 'create_draft_rfq' || rule.actionType === 'flag_reorder')) {
            const dup = (state.rfqs || []).some(
              (r) => r.sku === p.sku && (r.status === 'comparing' || r.status === 'po_issued')
            );
            if (!dup) {
              const orderQty = Math.max(p.minStockQty * 2 - curQty, 20);
              const poCode = `RFQ-WF-${String((state.rfqs || []).length + 1).padStart(3, '0')}`;
              const rfq: ErpRfqRecord = {
                id: uid('rfq'),
                code: poCode,
                itemName: p.name,
                sku: p.sku,
                requestedQty: orderQty,
                unit: p.unit,
                quotes: [
                  {
                    id: uid('q'),
                    vendorName: p.defaultVendor || 'Nhà cung cấp tiêu chuẩn',
                    unitPriceVnd: p.standardCostVnd || 50_000,
                    leadTimeDays: 4,
                    paymentTerms: 'Công nợ 15 ngày',
                    selected: true,
                  },
                ],
                vendorName: p.defaultVendor || 'Nhà cung cấp tiêu chuẩn',
                poQty: orderQty,
                poUnitPriceVnd: p.standardCostVnd || 50_000,
                receivedQty: 0,
                vendorBillQty: 0,
                vendorBillAmountVnd: 0,
                threeWayStatus: 'pending',
                status: 'comparing',
                totalVnd: Math.round(orderQty * (p.standardCostVnd || 50_000)),
                warehouseId: (state.warehouses || [])[0]?.id,
                createdAt: nowIso,
              };
              state.rfqs = [rfq, ...(state.rfqs || [])].slice(0, 200);
              createdActions.push(`Tạo RFQ nháp ${poCode} (${p.sku} × ${orderQty})`);
              totalActionsCreated += 1;
            }
          }
        }
      } else if (rule.triggerType === 'cash_over_float') {
        const hits = (state.cashVaults || []).filter((v) => v.currentBalanceVnd > rule.thresholdValue);
        for (const v of hits) {
          samples.push({
            refCode: v.code,
            label: `${v.code} · ${v.name}`,
            metricText: `Tồn két ${v.currentBalanceVnd.toLocaleString('vi-VN')} đ`,
          });
        }
      }

      if (!dryRun) {
        rule.lastRunAt = nowIso;
        if (samples.length > 0) {
          rule.triggerCount += 1;
          rule.lastRunSummary = `Khớp ${samples.length} bản ghi${createdActions.length > 0 ? ` · Đã thực thi ${createdActions.length} hành động` : ' (đã có phiếu theo dõi)'}.`;
        } else {
          rule.lastRunSummary = 'Không có bản ghi vi phạm ngưỡng ở lần quét gần nhất.';
        }
      }

      evaluations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        triggerType: rule.triggerType,
        actionType: rule.actionType,
        matchedCount: samples.length,
        createdActions,
        samples,
      });
    }

    if (!dryRun) {
      const totalMatched = evaluations.reduce((s, e) => s + e.matchedCount, 0);
      appendLog(
        state,
        'enterprise_suite',
        `WF-RUN`,
        actor,
        `Chạy bộ máy Tự động hóa (${activeRules.length} luật): phát hiện ${totalMatched} bản ghi, thực thi ${totalActionsCreated} hành động mới.`
      );
      appendAuditDiff(state, {
        actorName: actor,
        module: 'enterprise_suite',
        recordCode: `WF-${today}`,
        action: 'Chạy Bộ máy Workflow No-Code',
        field: 'automationRules.evaluate',
        oldValue: `${activeRules.length} luật kích hoạt`,
        newValue: `Khớp ${totalMatched} bản ghi · Tạo ${totalActionsCreated} hành động`,
        severity: totalActionsCreated > 0 ? 'info' : 'info',
      });
      saveFullState(state);
    }

    res.json({
      ok: true,
      dryRun,
      totalMatched: evaluations.reduce((s, e) => s + e.matchedCount, 0),
      totalActionsCreated,
      evaluations,
      state: dryRun ? undefined : state,
    });
  });

  // =========================================================================
  // PILLAR 6: GRANULAR RBAC MATRIX UPDATE + DIFF AUDIT TRAIL
  // =========================================================================
  app.patch('/api/erp/enterprise/rbac/:roleId', (req, res) => {
    const state = readFullState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const { session } = authz;
    const list = state.rolePermissions || [];
    const role = list.find((r) => r.roleId === req.params.roleId);
    if (!role) {
      res.status(404).json({ error: 'Không tìm thấy vai trò phân quyền.' });
      return;
    }

    const actor = session.payload.fullName || 'Quản trị Hệ thống';
    const body = req.body ?? {};
    const boolFields: Array<keyof Pick<
      ErpRolePermissionMatrix,
      | 'canViewCostAndMargin'
      | 'canApproveOrders'
      | 'canClosePeriod'
      | 'canExportExcel'
      | 'canManagePricing'
      | 'canRecallLots'
      | 'canOverrideGuardrail'
      | 'canEditProducts'
      | 'canDeleteProducts'
      | 'canEditSystemConfig'
      | 'canDeleteSystemConfig'
    >> = [
      'canViewCostAndMargin',
      'canApproveOrders',
      'canClosePeriod',
      'canExportExcel',
      'canManagePricing',
      'canRecallLots',
      'canOverrideGuardrail',
      'canEditProducts',
      'canDeleteProducts',
      'canEditSystemConfig',
      'canDeleteSystemConfig',
    ];

    for (const f of boolFields) {
      if (typeof body[f] === 'boolean' && body[f] !== role[f]) {
        const oldVal = role[f] ? 'Cho phép' : 'Chặn';
        const newVal = body[f] ? 'Cho phép' : 'Chặn';
        role[f] = body[f];
        appendAuditDiff(state, {
          actorName: actor,
          module: 'enterprise_suite',
          recordCode: role.roleId.toUpperCase(),
          action: `Thay đổi phân quyền (${role.roleName})`,
          field: f,
          oldValue: oldVal,
          newValue: newVal,
          severity:
            f === 'canClosePeriod' ||
            f === 'canOverrideGuardrail' ||
            f === 'canDeleteSystemConfig' ||
            f === 'canDeleteProducts'
              ? 'critical'
              : 'warning',
        });
      }
    }

    if (typeof body.allowedBranchScope === 'string') {
      const nextScope = clampStr(body.allowedBranchScope, 120) || 'ALL';
      if (nextScope !== role.allowedBranchScope) {
        appendAuditDiff(state, {
          actorName: actor,
          module: 'enterprise_suite',
          recordCode: role.roleId.toUpperCase(),
          action: `Đổi phạm vi chi nhánh (${role.roleName})`,
          field: 'allowedBranchScope',
          oldValue: role.allowedBranchScope,
          newValue: nextScope,
          severity: 'warning',
        });
        role.allowedBranchScope = nextScope;
      }
    }
    role.updatedAt = new Date().toISOString();

    saveFullState(state);
    res.json({ ok: true, role, state });
  });
}
