import crypto from 'crypto';
import type express from 'express';
import type {
  ErpAccountingPeriod,
  ErpActivityLog,
  ErpBranchScopeRule,
  ErpDebtEntry,
  ErpDmsOutletVisit,
  ErpDmsRoute,
  ErpFranchiseContract,
  ErpLoyaltyMember,
  ErpProductMaster,
  ErpReorderRule,
  ErpSalesOrder,
  ErpStockLot,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWarehouseTransfer,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.js';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.js';
import { hydrateCashTreasuryState } from './serverErpCashRoutes.js';
import { hydrateChainRetailState } from './serverErpChainRetailRoutes.js';
import { hydrateChainFinanceState } from './serverErpChainFinanceRoutes.js';
import { hydrateStoreOmniState, isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.js';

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

export function computePartnerOutstandingAr(state: ErpSuiteState, partnerName: string): number {
  const needle = partnerName.trim().toLowerCase();
  return (state.debtEntries || [])
    .filter(
      (d) =>
        d.type === 'receivable' &&
        d.status !== 'paid' &&
        d.partnerName.trim().toLowerCase().includes(needle.slice(0, 18))
    )
    .reduce((s, d) => s + Math.max(0, d.remainingAmountVnd), 0);
}

export function getDefaultDmsGovSlice(): Required<
  Pick<ErpSuiteState, 'dmsRoutes' | 'franchiseContracts' | 'branchScopes'>
> {
  const today = todayStr();
  const nowIso = new Date().toISOString();

  const dmsRoutes: ErpDmsRoute[] = [
    {
      id: 'route_001',
      code: 'TUYEN-T3-Q1Q3',
      routeName: 'Tuyến GT & HORECA Trung tâm Q1 – Q3',
      dayOfWeek: 'T3',
      salesRepName: 'Nguyễn Minh Anh (Sales Thị trường)',
      warehouseId: 'wh_dc_hcm',
      date: today,
      visits: [
        {
          id: 'vis_001',
          outletCode: 'DL-Q1-01',
          outletName: 'Chuỗi Café Sài Gòn (Chi nhánh Nguyễn Huệ)',
          channel: 'HORECA',
          address: '88 Nguyễn Huệ, Quận 1, TP.HCM',
          phone: '0903 118 224',
          status: 'ordered',
          shelfStockQty: 14,
          orderCode: 'SO-2026-001',
          orderTotalVnd: 12_850_000,
          checkedInAt: nowIso,
          note: 'Quầy bar còn 14 gói Arabica, đã chốt bổ sung 50 gói.',
        },
        {
          id: 'vis_002',
          outletCode: 'DL-Q3-04',
          outletName: 'Tạp hóa & MiniMart Minh Khôi',
          channel: 'GT',
          address: '215 Cách Mạng Tháng 8, Quận 3, TP.HCM',
          phone: '0918 554 902',
          status: 'checked_in',
          shelfStockQty: 6,
          checkedInAt: nowIso,
          note: 'Kệ trưng bày gần hết Syrup đường đen, khách hẹn chốt chiều nay.',
        },
        {
          id: 'vis_003',
          outletCode: 'DL-Q1-09',
          outletName: 'Siêu thị Thực phẩm Sạch An Phú Mart',
          channel: 'MT',
          address: '42 Hai Bà Trưng, Quận 1, TP.HCM',
          phone: '0932 770 118',
          status: 'planned',
          note: 'Kiểm tra hạn sử dụng lô Matcha trên kệ và chào combo cuối tháng.',
        },
      ],
      createdAt: nowIso,
    },
  ];

  const franchiseContracts: ErpFranchiseContract[] = [
    {
      id: 'fran_001',
      code: 'NQ-2026-001',
      partnerName: 'Chuỗi Café Sài Gòn',
      partnerType: 'franchise',
      taxCode: '0315224891',
      contactName: 'Trần Hữu Nghĩa',
      phone: '0903 118 224',
      branchOrRegion: 'TP.HCM — Trung tâm Q1',
      creditLimitVnd: 80_000_000,
      creditDays: 30,
      creditLocked: false,
      royaltyPct: 5,
      monthlyReportedRevenueVnd: 245_000_000,
      rebateTargetVnd: 200_000_000,
      rebatePct: 2,
      status: 'active',
      createdAt: nowIso,
    },
    {
      id: 'fran_002',
      code: 'NPP-2026-002',
      partnerName: 'Nhà Phân Phối Minh Phát Miền Đông',
      partnerType: 'distributor_gt',
      taxCode: '3702884120',
      contactName: 'Đặng Văn Hùng',
      phone: '0919 663 410',
      branchOrRegion: 'Bình Dương – Đồng Nai',
      creditLimitVnd: 45_000_000,
      creditDays: 15,
      creditLocked: false,
      royaltyPct: 0,
      monthlyReportedRevenueVnd: 138_000_000,
      rebateTargetVnd: 150_000_000,
      rebatePct: 3,
      status: 'warning',
      createdAt: nowIso,
    },
  ];

  const branchScopes: ErpBranchScopeRule[] = [
    {
      id: 'scope_001',
      memberLabel: 'Ban Giám đốc & Quản trị Chuỗi',
      roleScope: 'chain_admin',
      allowedWarehouseIds: ['wh_dc_hcm', 'wh_store_q1', 'wh_fnb_td', 'wh_cold_01'],
      allowedVaultIds: ['vault_hq', 'vault_retail_q1', 'vault_fnb_td', 'vault_bank_hq'],
      canApproveStocktake: true,
      canIssueVat: true,
      canOverrideCreditLimit: true,
      active: true,
      updatedBy: 'Quản trị hệ thống',
      updatedAt: nowIso,
    },
    {
      id: 'scope_002',
      memberLabel: 'Thu ngân & CHT Bán lẻ Quận 1',
      roleScope: 'store_manager',
      allowedWarehouseIds: ['wh_store_q1'],
      allowedVaultIds: ['vault_retail_q1'],
      canApproveStocktake: false,
      canIssueVat: true,
      canOverrideCreditLimit: false,
      active: true,
      updatedBy: 'Quản trị hệ thống',
      updatedAt: nowIso,
    },
    {
      id: 'scope_003',
      memberLabel: 'Quản lý ca & Bếp KDS Thủ Đức',
      roleScope: 'cashier_pos',
      allowedWarehouseIds: ['wh_fnb_td'],
      allowedVaultIds: ['vault_fnb_td'],
      canApproveStocktake: false,
      canIssueVat: false,
      canOverrideCreditLimit: false,
      active: true,
      updatedBy: 'Quản trị hệ thống',
      updatedAt: nowIso,
    },
  ];

  return { dmsRoutes, franchiseContracts, branchScopes };
}

export function hydrateDmsGovState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      dmsRoutes: Array.isArray(raw.dmsRoutes) ? raw.dmsRoutes : [],
      franchiseContracts: Array.isArray(raw.franchiseContracts) ? raw.franchiseContracts : [],
      branchScopes: Array.isArray(raw.branchScopes) ? raw.branchScopes : [],
    };
  }
  const defaults = getDefaultDmsGovSlice();
  return {
    ...raw,
    dmsRoutes: Array.isArray(raw.dmsRoutes) && raw.dmsRoutes.length > 0 ? raw.dmsRoutes : defaults.dmsRoutes,
    franchiseContracts:
      Array.isArray(raw.franchiseContracts) && raw.franchiseContracts.length > 0
        ? raw.franchiseContracts
        : defaults.franchiseContracts,
    branchScopes:
      Array.isArray(raw.branchScopes) && raw.branchScopes.length > 0
        ? raw.branchScopes
        : defaults.branchScopes,
  };
}

export function registerErpDmsGovRoutes(app: express.Express, deps: ErpRouterDeps): void {
  const readFullState = (): ErpSuiteState => {
    const base = {
      ...getDefaultErpSuiteState(),
      ...deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, getDefaultErpSuiteState()),
    };
    return hydrateDmsGovState(
      hydrateStoreOmniState(
        hydrateChainFinanceState(
          hydrateChainRetailState(hydrateCashTreasuryState(hydrateSupplyChainState(base)))
        )
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // 1. FMCG DMS ROUTES & OUTLET CHECK-IN / FIELD ORDER
  // =========================================================================
  app.post('/api/erp/dms/routes', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const routeName = clampStr(body.routeName, 120);
    if (!routeName) {
      res.status(400).json({ error: 'Vui lòng nhập tên tuyến bán hàng.' });
      return;
    }
    const dayRaw = clampStr(body.dayOfWeek, 4);
    const dayOfWeek: ErpDmsRoute['dayOfWeek'] =
      dayRaw === 'T2' || dayRaw === 'T3' || dayRaw === 'T4' || dayRaw === 'T5' || dayRaw === 'T6' || dayRaw === 'T7'
        ? dayRaw
        : 'T2';

    const rawVisits = Array.isArray(body.visits) ? body.visits : [];
    const visits: ErpDmsOutletVisit[] = rawVisits
      .map((v: Record<string, unknown>, idx: number) => ({
        id: uid('vis'),
        outletCode: clampStr(v.outletCode, 24) || `DL-${dayOfWeek}-${String(idx + 1).padStart(2, '0')}`,
        outletName: clampStr(v.outletName, 120),
        channel: (v.channel === 'MT' || v.channel === 'HORECA' ? v.channel : 'GT') as 'GT' | 'MT' | 'HORECA',
        address: clampStr(v.address, 180) || 'TP. Hồ Chí Minh',
        phone: clampStr(v.phone, 32) || '0900 000 000',
        status: 'planned' as const,
        note: clampStr(v.note, 200),
      }))
      .filter((v: ErpDmsOutletVisit) => v.outletName.length > 0);

    if (visits.length === 0) {
      res.status(400).json({ error: 'Vui lòng thêm ít nhất 1 điểm bán trong tuyến.' });
      return;
    }

    const list = state.dmsRoutes || [];
    const code = `TUYEN-${dayOfWeek}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Sales Giám sát';

    const created: ErpDmsRoute = {
      id: uid('route'),
      code,
      routeName,
      dayOfWeek,
      salesRepName: clampStr(body.salesRepName, 100) || actor,
      warehouseId: clampStr(body.warehouseId, 48) || 'wh_dc_hcm',
      date: todayStr(),
      visits,
      createdAt: new Date().toISOString(),
    };
    state.dmsRoutes = [created, ...list].slice(0, 100);
    appendLog(state, 'dms_franchise', code, actor, `Tạo tuyến bán hàng ${routeName} (${visits.length} điểm bán).`);
    saveFullState(state);
    res.json({ ok: true, route: created, state });
  });

  app.post('/api/erp/dms/routes/:routeId/visits/:visitId/checkin', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const routes = state.dmsRoutes || [];
    const rIdx = routes.findIndex((r) => r.id === req.params.routeId);
    if (rIdx < 0) {
      res.status(404).json({ error: 'Không tìm thấy tuyến bán hàng.' });
      return;
    }
    const route = routes[rIdx];
    const vIdx = route.visits.findIndex((v) => v.id === req.params.visitId);
    if (vIdx < 0) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán trong tuyến.' });
      return;
    }
    const visit = route.visits[vIdx];
    const actor = session.payload.fullName || route.salesRepName;
    const nowIso = new Date().toISOString();
    const shelfStockQty = clampNum(body.shelfStockQty ?? 0, 0, 100_000);
    const note = clampStr(body.note, 220) || visit.note;
    const createOrder = Boolean(body.createOrder);

    let orderCode = visit.orderCode;
    let orderTotalVnd = visit.orderTotalVnd;
    let nextStatus: ErpDmsOutletVisit['status'] = body.skipped ? 'skipped' : 'checked_in';

    if (createOrder) {
      const sku = clampStr(body.sku, 40) || 'NEXO-ARA-500';
      const productName = clampStr(body.productName, 120) || 'Cà phê Arabica Đặc sản 500g';
      const unit = clampStr(body.unit, 20) || 'gói';
      const qty = clampNum(body.qty, 1, 10_000);
      const unitPriceVnd = clampNum(body.unitPriceVnd, 1000, 100_000_000);
      const totalVnd = Math.round(qty * unitPriceVnd);

      // Server-enforced Franchise / Distributor Credit Limit Guard!
      const matchingContract = (state.franchiseContracts || []).find((fc) =>
        visit.outletName.toLowerCase().includes(fc.partnerName.toLowerCase().slice(0, 14)) ||
        fc.partnerName.toLowerCase().includes(visit.outletName.toLowerCase().slice(0, 14))
      );
      if (matchingContract) {
        const currentDebt = computePartnerOutstandingAr(state, matchingContract.partnerName);
        if (matchingContract.creditLocked || currentDebt + totalVnd > matchingContract.creditLimitVnd) {
          res.status(403).json({
            error: `Đã chặn lên đơn: Đối tác "${matchingContract.partnerName}" ${
              matchingContract.creditLocked
                ? 'đang bị KHÓA hạn mức công nợ'
                : `vượt trần công nợ (${(currentDebt + totalVnd).toLocaleString('vi-VN')}đ > ${matchingContract.creditLimitVnd.toLocaleString('vi-VN')}đ)`
            }. Vui lòng thu hồi công nợ 131 hoặc yêu cầu Quản lý mở khóa.`,
          });
          return;
        }
      }

      const existingSos = state.salesOrders || [];
      orderCode = `SO-DMS-${String(existingSos.length + 1).padStart(3, '0')}`;
      orderTotalVnd = totalVnd;
      const wh = (state.warehouses || []).find((w) => w.id === route.warehouseId);

      const newSo: ErpSalesOrder = {
        id: uid('so'),
        code: orderCode,
        customerName: visit.outletName,
        customerPhone: visit.phone || '0900 000 000',
        channel: visit.channel === 'HORECA' ? 'fnb_b2b' : visit.channel === 'MT' ? 'supermarket_mt' : 'distributor_gt',
        warehouseId: route.warehouseId,
        warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
        paymentTerms: 'net_15',
        dueDate: plusDays(15),
        lines: [
          {
            id: uid('sol'),
            sku,
            productName,
            unit,
            qty,
            bonusQty: 0,
            unitPriceVnd,
            discountPct: 0,
            lineTotalVnd: totalVnd,
          },
        ],
        subtotalVnd: totalVnd,
        discountVnd: 0,
        totalVnd,
        status: 'confirmed',
        deliveryStatus: 'pending',
        paymentStatus: 'unpaid',
        salesRep: actor,
        note: `Đơn chốt ngoài thị trường DMS tuyến ${route.code} (${visit.outletCode})`,
        createdAt: nowIso,
      };
      state.salesOrders = [newSo, ...existingSos].slice(0, 250);

      // Push AR 131 & Warehouse Outbound Notification
      const debts = state.debtEntries || [];
      const newDebt: ErpDebtEntry = {
        id: uid('debt'),
        code: `CN131-${String(debts.length + 1).padStart(4, '0')}`,
        type: 'receivable',
        accountCode: '131',
        partnerName: visit.outletName,
        partnerChannel: visit.channel,
        sourceModule: 'sales_fmcg',
        sourceDocCode: orderCode,
        issueDate: todayStr(),
        dueDate: plusDays(15),
        totalAmountVnd: totalVnd,
        paidAmountVnd: 0,
        remainingAmountVnd: totalVnd,
        status: 'open',
        payments: [],
        createdAt: nowIso,
      };
      state.debtEntries = [newDebt, ...debts].slice(0, 300);

      const wts = state.warehouseTransfers || [];
      const newWt: ErpWarehouseTransfer = {
        id: uid('wt'),
        code: `PX-DMS-${String(wts.length + 1).padStart(3, '0')}`,
        direction: 'outbound_so',
        sourceDocType: 'so',
        sourceDocId: newSo.id,
        sourceDocCode: orderCode,
        partnerName: visit.outletName,
        warehouseId: route.warehouseId,
        warehouseName: wh?.name || 'Kho Tổng Trung tâm (DC TP.HCM)',
        scheduledDate: todayStr(),
        status: 'pending',
        lines: [
          {
            id: uid('wtl'),
            sku,
            productName,
            unit,
            demandQty: qty,
            doneQty: 0,
            unitCostVnd: Math.round(unitPriceVnd * 0.68),
          },
        ],
        note: `Xuất kho theo đơn DMS ${orderCode}`,
        createdAt: nowIso,
      };
      state.warehouseTransfers = [newWt, ...wts].slice(0, 250);
      nextStatus = 'ordered';
    }

    const updatedVisit: ErpDmsOutletVisit = {
      ...visit,
      status: nextStatus,
      shelfStockQty,
      orderCode,
      orderTotalVnd,
      checkedInAt: nowIso,
      note,
    };

    const nextVisits = route.visits.map((v, i) => (i === vIdx ? updatedVisit : v));
    state.dmsRoutes = routes.map((r, i) => (i === rIdx ? { ...r, visits: nextVisits } : r));
    appendLog(
      state,
      'dms_franchise',
      orderCode || visit.outletCode,
      actor,
      createOrder
        ? `Check-in ${visit.outletName} & chốt đơn DMS ${orderCode} (${(orderTotalVnd || 0).toLocaleString('vi-VN')}đ) → đẩy Kho & Công nợ 131.`
        : `Check-in điểm bán ${visit.outletName} (tồn kệ: ${shelfStockQty}).`
    );
    saveFullState(state);
    res.json({ ok: true, visit: updatedVisit, state });
  });

  // =========================================================================
  // 2. FRANCHISE / DISTRIBUTOR CONTRACTS, CREDIT LIMIT LOCK & ROYALTY/REBATE
  // =========================================================================
  app.post('/api/erp/dms/franchises', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const partnerName = clampStr(body.partnerName, 140);
    if (!partnerName) {
      res.status(400).json({ error: 'Vui lòng nhập tên đối tác nhượng quyền / đại lý.' });
      return;
    }
    const list = state.franchiseContracts || [];
    const partnerType: ErpFranchiseContract['partnerType'] =
      body.partnerType === 'distributor_gt' || body.partnerType === 'key_account_mt'
        ? body.partnerType
        : 'franchise';
    const prefix = partnerType === 'franchise' ? 'NQ' : 'NPP';
    const code = `${prefix}-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Giám đốc Kinh doanh';

    const created: ErpFranchiseContract = {
      id: uid('fran'),
      code,
      partnerName,
      partnerType,
      taxCode: clampStr(body.taxCode, 24) || '0310000000',
      contactName: clampStr(body.contactName, 100) || 'Đại diện đối tác',
      phone: clampStr(body.phone, 32) || '0900 000 000',
      branchOrRegion: clampStr(body.branchOrRegion, 100) || 'TP. Hồ Chí Minh',
      creditLimitVnd: clampNum(body.creditLimitVnd ?? 50_000_000, 0, 50_000_000_000),
      creditDays: clampNum(body.creditDays ?? 30, 0, 180),
      creditLocked: false,
      royaltyPct: clampNum(body.royaltyPct ?? (partnerType === 'franchise' ? 5 : 0), 0, 30),
      monthlyReportedRevenueVnd: clampNum(body.monthlyReportedRevenueVnd ?? 0, 0, 50_000_000_000),
      rebateTargetVnd: clampNum(body.rebateTargetVnd ?? 150_000_000, 0, 50_000_000_000),
      rebatePct: clampNum(body.rebatePct ?? 2, 0, 20),
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    state.franchiseContracts = [created, ...list].slice(0, 150);
    appendLog(state, 'dms_franchise', code, actor, `Tạo hợp đồng ${partnerName} (Trần nợ ${created.creditLimitVnd.toLocaleString('vi-VN')}đ).`);
    saveFullState(state);
    res.json({ ok: true, contract: created, state });
  });

  app.patch('/api/erp/dms/franchises/:id/credit-lock', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.franchiseContracts || [];
    const idx = list.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy hợp đồng đại lý / nhượng quyền.' });
      return;
    }
    const cur = list[idx];
    const body = req.body ?? {};
    const nextLocked = body.creditLocked !== undefined ? Boolean(body.creditLocked) : !cur.creditLocked;
    const nextRev =
      body.monthlyReportedRevenueVnd !== undefined
        ? clampNum(body.monthlyReportedRevenueVnd, 0, 50_000_000_000)
        : cur.monthlyReportedRevenueVnd;
    const nextLimit =
      body.creditLimitVnd !== undefined
        ? clampNum(body.creditLimitVnd, 0, 50_000_000_000)
        : cur.creditLimitVnd;
    const actor = session.payload.fullName || 'Quản lý Công nợ';

    const updated: ErpFranchiseContract = {
      ...cur,
      creditLocked: nextLocked,
      monthlyReportedRevenueVnd: nextRev,
      creditLimitVnd: nextLimit,
      status: nextLocked ? 'suspended' : 'active',
    };
    state.franchiseContracts = list.map((c, i) => (i === idx ? updated : c));
    appendLog(
      state,
      'dms_franchise',
      cur.code,
      actor,
      `${nextLocked ? 'KHÓA' : 'Mở khóa'} hạn mức tín dụng cho ${cur.partnerName} (Trần nợ: ${nextLimit.toLocaleString('vi-VN')}đ).`
    );
    saveFullState(state);
    res.json({ ok: true, contract: updated, state });
  });

  app.post('/api/erp/dms/franchises/:id/settle', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.franchiseContracts || [];
    const idx = list.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy hợp đồng đại lý / nhượng quyền.' });
      return;
    }
    const cur = list[idx];
    const today = todayStr();
    const period = clampStr(req.body?.period, 7) || today.slice(0, 7);
    if (isAccountingPeriodLocked(state, period)) {
      res.status(423).json({
        error: `Kỳ kế toán ${period} đã bị khóa sổ. Không thể chốt phí bản quyền / rebate vào kỳ này.`,
      });
      return;
    }
    const reportedRev = clampNum(
      req.body?.monthlyReportedRevenueVnd ?? cur.monthlyReportedRevenueVnd,
      0,
      50_000_000_000
    );
    const royaltyVnd = Math.round((reportedRev * cur.royaltyPct) / 100);
    const rebateVnd =
      reportedRev >= cur.rebateTargetVnd && cur.rebatePct > 0
        ? Math.round((reportedRev * cur.rebatePct) / 100)
        : 0;

    if (royaltyVnd <= 0 && rebateVnd <= 0) {
      res.status(400).json({ error: 'Doanh thu kỳ chưa phát sinh phí bản quyền (Royalty) hoặc chưa đạt mốc thưởng Rebate.' });
      return;
    }

    const actor = session.payload.fullName || 'Kế toán Chuỗi';
    const nowIso = new Date().toISOString();
    const debts = [...(state.debtEntries || [])];

    if (royaltyVnd > 0) {
      ensureGlAccount(state, '5113', 'Doanh thu phí bản quyền nhượng quyền (Royalty)', 'revenue');
      ensureGlAccount(state, '131', 'Phải thu khách hàng', 'asset');
      const jeCode = `BT-ROY-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      state.journalEntries = [
        {
          id: uid('je'),
          code: jeCode,
          date: today,
          reference: `${cur.code}-${period}`,
          source: 'sales' as const,
          description: `Chốt phí bản quyền nhượng quyền ${cur.royaltyPct}% kỳ ${period} — ${cur.partnerName}`,
          lines: [
            { accountCode: '131', accountName: 'Phải thu khách hàng', debitVnd: royaltyVnd, creditVnd: 0 },
            { accountCode: '5113', accountName: 'Doanh thu phí bản quyền nhượng quyền (Royalty)', debitVnd: 0, creditVnd: royaltyVnd },
          ],
          totalVnd: royaltyVnd,
          createdBy: actor,
          createdAt: nowIso,
        },
        ...state.journalEntries,
      ].slice(0, 500);

      debts.unshift({
        id: uid('debt'),
        code: `ROY-${period.replace('-', '')}-${String(debts.length + 1).padStart(3, '0')}`,
        type: 'receivable',
        accountCode: '131',
        partnerName: cur.partnerName,
        partnerChannel: cur.partnerType,
        sourceModule: 'sales_fmcg',
        sourceDocCode: cur.code,
        issueDate: today,
        dueDate: plusDays(cur.creditDays || 15),
        totalAmountVnd: royaltyVnd,
        paidAmountVnd: 0,
        remainingAmountVnd: royaltyVnd,
        status: 'open',
        payments: [],
        createdAt: nowIso,
      });
    }

    if (rebateVnd > 0) {
      ensureGlAccount(state, '5211', 'Chiết khấu thương mại / Thưởng doanh số đại lý (Rebate)', 'expense');
      ensureGlAccount(state, '331', 'Phải trả nhà cung cấp / Đại lý', 'liability');
      const jeCode = `BT-REB-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      state.journalEntries = [
        {
          id: uid('je'),
          code: jeCode,
          date: today,
          reference: `${cur.code}-${period}`,
          source: 'sales' as const,
          description: `Trả thưởng doanh số (Rebate ${cur.rebatePct}%) kỳ ${period} — ${cur.partnerName}`,
          lines: [
            { accountCode: '5211', accountName: 'Chiết khấu thương mại / Thưởng doanh số đại lý (Rebate)', debitVnd: rebateVnd, creditVnd: 0 },
            { accountCode: '331', accountName: 'Phải trả nhà cung cấp / Đại lý', debitVnd: 0, creditVnd: rebateVnd },
          ],
          totalVnd: rebateVnd,
          createdBy: actor,
          createdAt: nowIso,
        },
        ...state.journalEntries,
      ].slice(0, 500);

      debts.unshift({
        id: uid('debt'),
        code: `REB-${period.replace('-', '')}-${String(debts.length + 1).padStart(3, '0')}`,
        type: 'payable',
        accountCode: '331',
        partnerName: cur.partnerName,
        partnerChannel: cur.partnerType,
        sourceModule: 'procurement_rfq',
        sourceDocCode: cur.code,
        issueDate: today,
        dueDate: plusDays(15),
        totalAmountVnd: rebateVnd,
        paidAmountVnd: 0,
        remainingAmountVnd: rebateVnd,
        status: 'open',
        payments: [],
        createdAt: nowIso,
      });
    }

    state.debtEntries = debts.slice(0, 300);
    const updated: ErpFranchiseContract = {
      ...cur,
      monthlyReportedRevenueVnd: reportedRev,
      lastSettledPeriod: period,
    };
    state.franchiseContracts = list.map((c, i) => (i === idx ? updated : c));
    appendLog(
      state,
      'dms_franchise',
      cur.code,
      actor,
      `Chốt kỳ ${period} cho ${cur.partnerName}: Royalty ${royaltyVnd.toLocaleString('vi-VN')}đ · Rebate ${rebateVnd.toLocaleString('vi-VN')}đ.`
    );
    saveFullState(state);
    res.json({ ok: true, royaltyVnd, rebateVnd, contract: updated, state });
  });

  // =========================================================================
  // 3. SMART BULK EXCEL / CSV IMPORT (NHẬP DỮ LIỆU HÀNG LOẠT)
  // =========================================================================
  app.post('/api/erp/governance/bulk-import', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const target = clampStr(body.target, 32);
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 150) : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'Không có dòng dữ liệu hợp lệ để nhập.' });
      return;
    }

    const state = readFullState();
    const actor = session.payload.fullName || 'Quản trị Dữ liệu';
    let importedCount = 0;
    let skippedCount = 0;

    if (target === 'stock_lots') {
      const lots = [...(state.stockLots || [])];
      const whMap = new Map((state.warehouses || []).map((w) => [w.id, w.name]));
      for (const r of rows as Array<Record<string, unknown>>) {
        const sku = clampStr(r.sku, 40).toUpperCase();
        const productName = clampStr(r.productName, 140);
        const warehouseId = clampStr(r.warehouseId, 48) || 'wh_dc_hcm';
        const qtyOnHand = clampNum(r.qtyOnHand, 0, 1_000_000);
        const unitCostVnd = clampNum(r.unitCostVnd, 0, 500_000_000);
        if (!sku || !productName || !whMap.has(warehouseId)) {
          skippedCount += 1;
          continue;
        }
        const lotCode = clampStr(r.lotCode, 40) || `IMP-${todayStr().replace(/-/g, '')}-${importedCount + 1}`;
        const rawCat = clampStr(r.category, 40);
        const category: ErpStockLot['category'] =
          rawCat === 'fmcg_dry' ||
          rawCat === 'fmcg_beverage' ||
          rawCat === 'fnb_fresh' ||
          rawCat === 'packaging'
            ? rawCat
            : 'retail_goods';
        const nowIso = new Date().toISOString();
        const newLot: ErpStockLot = {
          id: uid('lot'),
          warehouseId,
          warehouseName: whMap.get(warehouseId) || warehouseId,
          sku,
          productName,
          category,
          lotNumber: lotCode,
          mfgDate: clampStr(r.mfgDate, 10) || todayStr(),
          expiryDate: clampStr(r.expiryDate, 10) || plusDays(180),
          nearExpiryDays: 45,
          unit: clampStr(r.unit, 20) || 'sp',
          openingQty: qtyOnHand,
          qtyOnHand,
          unitCostVnd,
          minStockQty: 10,
          sourceRef: 'EXCEL-IMPORT',
          updatedAt: nowIso,
        };
        lots.unshift(newLot);
        importedCount += 1;
      }
      state.stockLots = lots.slice(0, 500);
    } else if (target === 'loyalty_members') {
      const members = [...(state.loyaltyMembers || [])];
      const phoneSet = new Set(members.map((m) => m.phone.replace(/\s+/g, '')));
      const nowIso = new Date().toISOString();
      for (const r of rows as Array<Record<string, unknown>>) {
        const fullName = clampStr(r.fullName, 120);
        const phone = clampStr(r.phone, 24);
        const normPhone = phone.replace(/\s+/g, '');
        if (!fullName || normPhone.length < 8 || phoneSet.has(normPhone)) {
          skippedCount += 1;
          continue;
        }
        phoneSet.add(normPhone);
        const points = clampNum(r.points ?? 0, 0, 10_000_000);
        const lifetimeSpentVnd = clampNum(r.lifetimeSpentVnd ?? points * 10_000, 0, 50_000_000_000);
        const tier: ErpLoyaltyMember['tier'] =
          lifetimeSpentVnd >= 20_000_000
            ? 'diamond'
            : lifetimeSpentVnd >= 8_000_000
              ? 'gold'
              : 'silver';
        members.unshift({
          id: uid('loy'),
          code: `VIP-${String(members.length + 1).padStart(4, '0')}`,
          fullName,
          phone,
          tier,
          pointsBalance: points,
          lifetimeSpendVnd: lifetimeSpentVnd,
          visitCount: clampNum(r.visitsCount ?? 1, 0, 100_000),
          lastVisitAt: nowIso,
          createdAt: nowIso,
        });
        importedCount += 1;
      }
      state.loyaltyMembers = members.slice(0, 500);
    } else if (target === 'reorder_rules') {
      const rules = [...(state.reorderRules || [])];
      const whMap = new Map((state.warehouses || []).map((w) => [w.id, w.name]));
      for (const r of rows as Array<Record<string, unknown>>) {
        const sku = clampStr(r.sku, 40).toUpperCase();
        const productName = clampStr(r.productName, 140);
        const warehouseId = clampStr(r.warehouseId, 48) || 'wh_store_q1';
        const minQty = clampNum(r.minQty, 1, 100_000);
        const maxQty = clampNum(r.maxQty, minQty + 1, 500_000);
        if (!sku || !productName || !whMap.has(warehouseId)) {
          skippedCount += 1;
          continue;
        }
        const newRule: ErpReorderRule = {
          id: uid('rr'),
          sku,
          productName,
          unit: clampStr(r.unit, 20) || 'sp',
          warehouseId,
          warehouseName: whMap.get(warehouseId) || warehouseId,
          minQty,
          maxQty,
          preferredAction:
            r.preferredAction === 'po_supplier' || r.preferredAction === 'create_po'
              ? 'po_supplier'
              : 'transfer_dc',
          supplierName: clampStr(r.supplierName, 120) || 'Kho Tổng Trung tâm (DC TP.HCM)',
          estimatedUnitCostVnd: clampNum(r.estimatedUnitCostVnd ?? 80_000, 1000, 500_000_000),
          active: true,
        };
        rules.unshift(newRule);
        importedCount += 1;
      }
      state.reorderRules = rules.slice(0, 300);
    } else if (target === 'product_catalog') {
      const catalog = [...(state.productCatalog || [])];
      const bySku = new Map<string, number>();
      catalog.forEach((p, idx) => bySku.set(p.sku.toUpperCase(), idx));
      const nowIso = new Date().toISOString();
      const validTypes: ErpProductMaster['productType'][] = ['storable_lot', 'consumable', 'service'];
      const validCats: ErpProductMaster['category'][] = [
        'fmcg_dry',
        'fmcg_beverage',
        'fnb_fresh',
        'packaging',
        'retail_goods',
        'service_fee',
      ];
      for (const r of rows as Array<Record<string, unknown>>) {
        const sku = clampStr(r.sku, 40).toUpperCase();
        const name = clampStr(r.name || r.productName, 140);
        if (!sku || !name) {
          skippedCount += 1;
          continue;
        }
        const rawType = clampStr(r.productType, 32) as ErpProductMaster['productType'];
        const productType: ErpProductMaster['productType'] = validTypes.includes(rawType)
          ? rawType
          : 'storable_lot';
        const rawCat = clampStr(r.category, 32) as ErpProductMaster['category'];
        const category: ErpProductMaster['category'] = validCats.includes(rawCat)
          ? rawCat
          : 'retail_goods';
        const standardCostVnd = Math.round(clampNum(r.standardCostVnd ?? r.unitCostVnd ?? 0, 0, 500_000_000));
        const baseListPriceVnd = Math.round(
          clampNum(r.baseListPriceVnd ?? r.salePriceVnd ?? Math.round(standardCostVnd * 1.25), 0, 500_000_000)
        );
        const rawVat = Math.round(clampNum(r.defaultVatPct ?? r.vatRatePct ?? 8, 0, 10));
        const defaultVatPct: 0 | 5 | 8 | 10 =
          rawVat === 0 ? 0 : rawVat === 5 ? 5 : rawVat === 10 ? 10 : 8;
        const minStockQty = Math.round(clampNum(r.minStockQty ?? 15, 0, 500_000));
        const existingIdx = bySku.get(sku);
        if (existingIdx !== undefined) {
          catalog[existingIdx] = {
            ...catalog[existingIdx],
            name,
            productType,
            category,
            unit: clampStr(r.unit, 20) || catalog[existingIdx].unit,
            standardCostVnd: standardCostVnd > 0 ? standardCostVnd : catalog[existingIdx].standardCostVnd,
            baseListPriceVnd: baseListPriceVnd > 0 ? baseListPriceVnd : catalog[existingIdx].baseListPriceVnd,
            defaultVatPct,
            minStockQty,
            defaultVendor: clampStr(r.defaultVendor || r.supplierName, 120) || catalog[existingIdx].defaultVendor,
            barcode: clampStr(r.barcode, 60) || catalog[existingIdx].barcode,
            updatedAt: nowIso,
          };
        } else {
          const item: ErpProductMaster = {
            id: uid('prd'),
            sku,
            name,
            category,
            productType,
            unit: clampStr(r.unit, 20) || 'thùng',
            barcode: clampStr(r.barcode, 60) || `893${Math.floor(1000000000 + Math.random() * 8999999999)}`.slice(0, 13),
            standardCostVnd,
            baseListPriceVnd,
            defaultVatPct,
            minStockQty,
            shelfLifeDays: Math.round(clampNum(r.shelfLifeDays ?? 365, 1, 3650)),
            trackLots: productType === 'storable_lot',
            defaultVendor: clampStr(r.defaultVendor || r.supplierName, 120) || 'Nhà cung cấp tiêu chuẩn',
            active: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          catalog.unshift(item);
          bySku.set(sku, 0);
        }
        importedCount += 1;
      }
      state.productCatalog = catalog.slice(0, 600);
    } else if (target === 'opening_debts') {
      const debts = [...(state.debtEntries || [])];
      const existingRefs = new Set(debts.map((d) => `${d.type}:${d.sourceDocCode.toUpperCase()}`));
      const nowIso = new Date().toISOString();
      const today = todayStr();
      for (const r of rows as Array<Record<string, unknown>>) {
        const partnerName = clampStr(r.partnerName, 140);
        const totalAmountVnd = Math.round(clampNum(r.totalAmountVnd ?? r.amountVnd, 0, 50_000_000_000));
        if (!partnerName || totalAmountVnd <= 0) {
          skippedCount += 1;
          continue;
        }
        const rawType = clampStr(r.type, 24).toLowerCase();
        const type: ErpDebtEntry['type'] =
          rawType === 'payable' || rawType === 'ap' || rawType === '331' || rawType === 'phai_tra'
            ? 'payable'
            : 'receivable';
        const sourceDocCode =
          clampStr(r.sourceDocCode, 60) || `DK-${type === 'receivable' ? 'AR' : 'AP'}-${importedCount + 1}`;
        const dedupKey = `${type}:${sourceDocCode.toUpperCase()}`;
        if (existingRefs.has(dedupKey)) {
          skippedCount += 1;
          continue;
        }
        existingRefs.add(dedupKey);
        const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(clampStr(r.dueDate, 10))
          ? clampStr(r.dueDate, 10)
          : plusDays(30);
        const prefix = type === 'receivable' ? 'AR' : 'AP';
        const code = `${prefix}-IMP-${String(debts.length + 1).padStart(4, '0')}`;
        const newDebt: ErpDebtEntry = {
          id: uid('debt'),
          code,
          type,
          accountCode: type === 'receivable' ? '131' : '331',
          partnerName,
          sourceDocCode,
          sourceModule: type === 'receivable' ? 'sales_fmcg' : 'procurement_rfq',
          issueDate: /^\d{4}-\d{2}-\d{2}$/.test(clampStr(r.issueDate, 10)) ? clampStr(r.issueDate, 10) : today,
          dueDate,
          totalAmountVnd,
          paidAmountVnd: 0,
          remainingAmountVnd: totalAmountVnd,
          status: dueDate < today ? 'overdue' : 'open',
          payments: [],
          createdAt: nowIso,
        };
        debts.unshift(newDebt);
        importedCount += 1;
      }
      state.debtEntries = debts.slice(0, 600);
    } else {
      res.status(400).json({ error: 'Loại dữ liệu nhập Excel không được hỗ trợ.' });
      return;
    }

    appendLog(
      state,
      'power_governance',
      `IMP-${target.toUpperCase()}`,
      actor,
      `Nhập hàng loạt từ Excel (${target}): thành công ${importedCount} dòng, bỏ qua ${skippedCount} dòng.`
    );
    state.auditDiffLogs = [
      {
        id: uid('aud'),
        timestamp: new Date().toISOString(),
        actorName: actor,
        module: 'power_governance' as ErpSubModuleId,
        recordCode: `IMP-${target.toUpperCase()}`,
        action: `Import Excel hàng loạt (${target})`,
        field: target,
        oldValue: `${rows.length} dòng tải lên`,
        newValue: `Thành công ${importedCount} · Bỏ qua ${skippedCount}`,
        severity: (importedCount > 0 ? 'info' : 'warning') as 'info' | 'warning' | 'critical',
      },
      ...(state.auditDiffLogs || []),
    ].slice(0, 300);
    saveFullState(state);
    res.json({ ok: true, importedCount, skippedCount, state });
  });

  // =========================================================================
  // 4. BRANCH-SCOPED RBAC & ACCOUNTING PERIOD LOCK
  // =========================================================================
  app.post('/api/erp/governance/branch-scopes', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const memberLabel = clampStr(body.memberLabel, 120);
    if (!memberLabel) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhân viên / nhóm chức danh.' });
      return;
    }
    const roleRaw = clampStr(body.roleScope, 32);
    const roleScope: ErpBranchScopeRule['roleScope'] =
      roleRaw === 'chain_admin' ||
      roleRaw === 'store_manager' ||
      roleRaw === 'cashier_pos' ||
      roleRaw === 'warehouse_keeper' ||
      roleRaw === 'accountant'
        ? roleRaw
        : 'store_manager';

    const allowedWarehouseIds = Array.isArray(body.allowedWarehouseIds)
      ? body.allowedWarehouseIds.map((x: unknown) => clampStr(x, 48)).filter(Boolean)
      : ['wh_store_q1'];
    const allowedVaultIds = Array.isArray(body.allowedVaultIds)
      ? body.allowedVaultIds.map((x: unknown) => clampStr(x, 48)).filter(Boolean)
      : ['vault_retail_q1'];

    const actor = session.payload.fullName || 'Quản trị hệ thống';
    const created: ErpBranchScopeRule = {
      id: uid('scope'),
      memberLabel,
      roleScope,
      allowedWarehouseIds,
      allowedVaultIds,
      canApproveStocktake: Boolean(body.canApproveStocktake),
      canIssueVat: Boolean(body.canIssueVat),
      canOverrideCreditLimit: Boolean(body.canOverrideCreditLimit),
      active: true,
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    };
    state.branchScopes = [created, ...(state.branchScopes || [])].slice(0, 100);
    appendLog(
      state,
      'power_governance',
      created.id,
      actor,
      `Cấu hình phân quyền chi nhánh cho "${memberLabel}" (${allowedWarehouseIds.length} kho, ${allowedVaultIds.length} két).`
    );
    saveFullState(state);
    res.json({ ok: true, scope: created, state });
  });

  app.delete('/api/erp/governance/branch-scopes/:id', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.branchScopes || [];
    const target = list.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy cấu hình phân quyền.' });
      return;
    }
    state.branchScopes = list.filter((s) => s.id !== req.params.id);
    appendLog(
      state,
      'power_governance',
      target.id,
      session.payload.fullName || 'Quản trị hệ thống',
      `Xóa cấu hình phân quyền chi nhánh "${target.memberLabel}".`
    );
    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/governance/periods', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const period = clampStr(body.period, 7);
    if (!/^\d{4}-\d{2}$/.test(period)) {
      res.status(400).json({ error: 'Định dạng kỳ kế toán phải là YYYY-MM (ví dụ 2026-12).' });
      return;
    }
    const state = readFullState();
    const list = state.accountingPeriods || [];
    if (list.some((p) => p.period === period)) {
      res.status(400).json({ error: `Kỳ kế toán ${period} đã tồn tại.` });
      return;
    }
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const locked = body.status === 'locked';
    const created: ErpAccountingPeriod = {
      id: uid('per'),
      period,
      label: `Kỳ kế toán ${period}`,
      status: locked ? 'locked' : 'open',
      lockedBy: locked ? actor : undefined,
      lockedAt: locked ? new Date().toISOString() : undefined,
      note: clampStr(body.note, 200) || (locked ? 'Khóa sổ ngay khi tạo kỳ.' : 'Mở kỳ kế toán mới.'),
    };
    state.accountingPeriods = [created, ...list].sort((a, b) => b.period.localeCompare(a.period));
    appendLog(state, 'power_governance', period, actor, `Tạo kỳ kế toán ${period} (${locked ? 'Khóa sổ' : 'Đang mở'}).`);
    saveFullState(state);
    res.json({ ok: true, accountingPeriod: created, state });
  });

  app.patch('/api/erp/governance/periods/:id/toggle', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.accountingPeriods || [];
    const idx = list.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy kỳ kế toán.' });
      return;
    }
    const cur = list[idx];
    const nextLocked = cur.status !== 'locked';
    const actor = session.payload.fullName || 'Kế toán trưởng';
    const updated: ErpAccountingPeriod = {
      ...cur,
      status: nextLocked ? 'locked' : 'open',
      lockedBy: nextLocked ? actor : undefined,
      lockedAt: nextLocked ? new Date().toISOString() : undefined,
      note: req.body?.note ? clampStr(req.body.note, 200) : cur.note,
    };
    state.accountingPeriods = list.map((p, i) => (i === idx ? updated : p));
    appendLog(
      state,
      'power_governance',
      cur.period,
      actor,
      `${nextLocked ? 'KHÓA SỔ' : 'Mở khóa lại'} kỳ kế toán ${cur.period}.`
    );
    saveFullState(state);
    res.json({ ok: true, accountingPeriod: updated, state });
  });
}
