import crypto from 'crypto';
import type express from 'express';
import type {
  ErpActivityLog,
  ErpBranchTransfer,
  ErpBranchTransferLine,
  ErpFnbRecipe,
  ErpGiftVoucher,
  ErpJournalEntry,
  ErpKdsTicket,
  ErpKdsTicketItem,
  ErpLoyaltyMember,
  ErpPromoRule,
  ErpRetailReceipt,
  ErpRetailReceiptLine,
  ErpStockLot,
  ErpStockMove,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWastageRecord,
} from '../../src/nexo-erp/types/erpTypes';
import { getDefaultErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.ts';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.ts';
import { hydrateCashTreasuryState, recordCashMovementFromExternal } from './serverErpCashRoutes.ts';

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

/**
 * Deducts inventory from matching warehouse (or fallback warehouse) using FEFO (earliest expiry first).
 * Returns total COGS deducted and records stock moves.
 */
function deductFefoStock(
  state: ErpSuiteState,
  opts: {
    warehouseId: string;
    warehouseName: string;
    sku: string;
    productName: string;
    unit: string;
    qty: number;
    moveType: ErpStockMove['type'];
    referenceCode: string;
    partnerName: string;
    actorName: string;
    note?: string;
    fallbackUnitCostVnd?: number;
  }
): { totalCostVnd: number; deductedQty: number; lotUsed: string } {
  const lots = state.stockLots || [];
  const moves = state.stockMoves || [];
  let remaining = Math.max(0, opts.qty);
  let totalCostVnd = 0;
  let deductedQty = 0;
  let lotUsed = 'LOT-AUTO';

  // Prefer lots in target warehouse with earliest expiry date first (FEFO)
  const candidates = lots
    .filter((l) => l.sku === opts.sku && l.qtyOnHand > 0 && l.warehouseId === opts.warehouseId)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

  const secondary = lots
    .filter((l) => l.sku === opts.sku && l.qtyOnHand > 0 && l.warehouseId !== opts.warehouseId)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

  const ordered = [...candidates, ...secondary];

  for (const lot of ordered) {
    if (remaining <= 0) break;
    const take = Math.min(lot.qtyOnHand, remaining);
    lot.qtyOnHand = Math.max(0, Number((lot.qtyOnHand - take).toFixed(3)));
    lot.updatedAt = new Date().toISOString();
    const cost = Math.round(take * lot.unitCostVnd);
    totalCostVnd += cost;
    deductedQty += take;
    remaining = Number((remaining - take).toFixed(3));
    lotUsed = lot.lotNumber;

    moves.unshift({
      id: uid('mv'),
      code: `XK-${String(moves.length + 1).padStart(4, '0')}`,
      date: todayStr(),
      type: opts.moveType,
      warehouseId: lot.warehouseId,
      warehouseName: lot.warehouseName,
      sku: lot.sku,
      productName: lot.productName,
      unit: lot.unit,
      lotNumber: lot.lotNumber,
      expiryDate: lot.expiryDate,
      qtyIn: 0,
      qtyOut: take,
      unitCostVnd: lot.unitCostVnd,
      totalCostVnd: cost,
      referenceCode: opts.referenceCode,
      partnerName: opts.partnerName,
      actorName: opts.actorName,
      note: opts.note,
      createdAt: new Date().toISOString(),
    });
  }

  if (remaining > 0 && opts.fallbackUnitCostVnd) {
    totalCostVnd += Math.round(remaining * opts.fallbackUnitCostVnd);
  }

  state.stockMoves = moves.slice(0, 500);
  return { totalCostVnd, deductedQty, lotUsed };
}

function vaultForWarehouse(warehouseId: string): string {
  if (warehouseId === 'wh_store_q1') return 'vault_retail_q1';
  if (warehouseId === 'wh_fnb_td') return 'vault_fnb_td';
  return 'vault_hq';
}

function computeLoyaltyTier(lifetimeSpendVnd: number): 'silver' | 'gold' | 'diamond' {
  if (lifetimeSpendVnd >= 15_000_000) return 'diamond';
  if (lifetimeSpendVnd >= 5_000_000) return 'gold';
  return 'silver';
}

export function getDefaultChainRetailSlice(): Required<
  Pick<
    ErpSuiteState,
    | 'kdsTickets'
    | 'branchTransfers'
    | 'wastageRecords'
    | 'loyaltyMembers'
    | 'giftVouchers'
    | 'promoRules'
    | 'retailReceipts'
  >
> {
  const today = todayStr();
  const yesterday = daysOffset(-1);
  const nowIso = new Date().toISOString();
  const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

  const kdsTickets: ErpKdsTicket[] = [
    {
      id: 'kds_001',
      code: 'KDS-001',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thảo Điền',
      tableLabel: 'Bàn 02 — Tầng 1',
      channel: 'dine_in',
      status: 'preparing',
      items: [
        { id: 'ki_1', name: 'Cà phê Sữa Đá NEXO', qty: 2, unitPriceVnd: 45_000, station: 'bar', done: false, note: 'Ít ngọt 1 ly' },
        { id: 'ki_2', name: 'Bánh Croissant Bơ Pháp', qty: 2, unitPriceVnd: 55_000, station: 'bakery', done: true, note: 'Hâm nóng' },
      ],
      totalVnd: 200_000,
      paymentStatus: 'unpaid',
      createdBy: 'Phạm Thu Hà',
      createdAt: minsAgo(18),
    },
    {
      id: 'kds_002',
      code: 'KDS-002',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thảo Điền',
      tableLabel: 'Mang đi #14',
      channel: 'takeaway',
      status: 'queued',
      items: [
        { id: 'ki_3', name: 'Trà Đào Cam Sả', qty: 3, unitPriceVnd: 52_000, station: 'bar', done: false },
        { id: 'ki_4', name: 'Cold Brew Cam Quế', qty: 1, unitPriceVnd: 65_000, station: 'bar', done: false },
      ],
      totalVnd: 221_000,
      paymentStatus: 'unpaid',
      createdBy: 'Nguyễn Minh Quân',
      createdAt: minsAgo(6),
    },
    {
      id: 'kds_003',
      code: 'KDS-003',
      branchId: 'wh_fnb_td',
      branchName: 'Chi nhánh F&B Thảo Điền',
      tableLabel: 'Giao hàng #GF-882',
      channel: 'delivery',
      status: 'ready',
      items: [
        { id: 'ki_5', name: 'Mì Ý Sốt Bò Bằm', qty: 2, unitPriceVnd: 115_000, station: 'hot_kitchen', done: true },
        { id: 'ki_6', name: 'Cà phê Muối Kem Béo', qty: 2, unitPriceVnd: 55_000, station: 'bar', done: true },
      ],
      totalVnd: 340_000,
      paidSplitBankVnd: 340_000,
      paymentStatus: 'paid',
      createdBy: 'Phạm Thu Hà',
      createdAt: minsAgo(24),
      readyAt: minsAgo(3),
    },
  ];

  const branchTransfers: ErpBranchTransfer[] = [
    {
      id: 'bt_001',
      code: 'DC-2026-001',
      date: today,
      fromWarehouseId: 'wh_dc_hcm',
      fromWarehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      toWarehouseId: 'wh_fnb_td',
      toWarehouseName: 'Chi nhánh F&B Thảo Điền',
      status: 'in_transit',
      requestedBy: 'Lê Hoàng Nam',
      dispatchedBy: 'Trần Quang Huy',
      dispatchedAt: minsAgo(90),
      note: 'Bổ sung cà phê hạt & sữa thanh trùng cho cuối tuần',
      lines: [
        {
          id: 'btl_1',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g',
          unit: 'gói',
          requestedQty: 20,
          dispatchedQty: 20,
          receivedQty: 0,
          unitCostVnd: 123_200,
        },
      ],
      createdAt: minsAgo(150),
    },
    {
      id: 'bt_002',
      code: 'DC-2026-002',
      date: today,
      fromWarehouseId: 'wh_dc_hcm',
      fromWarehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      toWarehouseId: 'wh_store_q1',
      toWarehouseName: 'Cửa hàng Bán lẻ Quận 1',
      status: 'requested',
      requestedBy: 'Nguyễn Thảo My',
      note: 'Châm thêm hàng bán chạy tại quầy Quận 1',
      lines: [
        {
          id: 'btl_2',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g',
          unit: 'gói',
          requestedQty: 15,
          dispatchedQty: 0,
          receivedQty: 0,
          unitCostVnd: 123_200,
        },
      ],
      createdAt: minsAgo(45),
    },
  ];

  const wastageRecords: ErpWastageRecord[] = [
    {
      id: 'wst_001',
      code: 'HUY-2026-001',
      date: yesterday,
      warehouseId: 'wh_fnb_td',
      warehouseName: 'Chi nhánh F&B Thảo Điền',
      sku: 'FNB-SUA-TUOI-1L',
      productName: 'Sữa tươi Thanh trùng Dalat (Hộp 1L)',
      unit: 'hộp',
      lotNumber: 'LOT-SUA-01',
      qty: 3,
      unitCostVnd: 34_000,
      totalLossVnd: 102_000,
      reason: 'expired',
      note: 'Hủy sữa quá hạn 1 ngày cuối ca tối theo quy trình VSATTP',
      journalCode: 'BT-HUY-0001',
      actorName: 'Lê Hoàng Nam',
      createdAt: nowIso,
    },
    {
      id: 'wst_002',
      code: 'HUY-2026-002',
      date: today,
      warehouseId: 'wh_store_q1',
      warehouseName: 'Cửa hàng Bán lẻ Quận 1',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      lotNumber: 'LOT-TD-2508',
      qty: 1,
      unitCostVnd: 195_000,
      totalLossVnd: 195_000,
      reason: 'damaged',
      note: 'Móp thùng trong quá trình bốc xếp tại cửa hàng Q1',
      journalCode: 'BT-HUY-0002',
      actorName: 'Nguyễn Thảo My',
      createdAt: nowIso,
    },
  ];

  const loyaltyMembers: ErpLoyaltyMember[] = [
    {
      id: 'mem_001',
      code: 'TV-0001',
      fullName: 'Trần Ngọc Hân',
      phone: '0909 221 450',
      tier: 'diamond',
      pointsBalance: 860,
      lifetimeSpendVnd: 18_450_000,
      visitCount: 42,
      lastVisitAt: today,
      createdAt: nowIso,
    },
    {
      id: 'mem_002',
      code: 'TV-0002',
      fullName: 'Lê Quốc Khánh',
      phone: '0918 552 310',
      tier: 'gold',
      pointsBalance: 340,
      lifetimeSpendVnd: 7_900_000,
      visitCount: 19,
      lastVisitAt: yesterday,
      createdAt: nowIso,
    },
    {
      id: 'mem_003',
      code: 'TV-0003',
      fullName: 'Võ Thị Minh Châu',
      phone: '0938 114 908',
      tier: 'silver',
      pointsBalance: 120,
      lifetimeSpendVnd: 2_350_000,
      visitCount: 7,
      lastVisitAt: yesterday,
      createdAt: nowIso,
    },
  ];

  const giftVouchers: ErpGiftVoucher[] = [
    {
      id: 'vch_001',
      code: 'NEXO-VIP-200',
      title: 'Thẻ Quà Tặng Trả Trước 200.000đ',
      type: 'gift_card',
      faceValueVnd: 200_000,
      remainingValueVnd: 200_000,
      minOrderVnd: 0,
      expiryDate: daysOffset(90),
      status: 'active',
      issuedTo: 'Trần Ngọc Hân',
      journalCode: 'BT-VC-0001',
      createdAt: nowIso,
    },
    {
      id: 'vch_002',
      code: 'WELCOME50K',
      title: 'Voucher Chào Bạn Mới Giảm 50.000đ',
      type: 'promo_voucher',
      faceValueVnd: 50_000,
      remainingValueVnd: 50_000,
      minOrderVnd: 200_000,
      expiryDate: daysOffset(45),
      status: 'active',
      createdAt: nowIso,
    },
  ];

  const promoRules: ErpPromoRule[] = [
    {
      id: 'prm_001',
      code: 'HAPPY-14-17',
      name: 'Happy Hour Chiều 14h–17h (Giảm 15% F&B & Bán lẻ)',
      branchId: 'all',
      branchName: 'Toàn chuỗi',
      channel: 'all',
      ruleType: 'happy_hour_pct',
      discountPct: 15,
      fixedDiscountVnd: 0,
      minOrderVnd: 100_000,
      timeWindow: '14:00-17:00',
      active: true,
      usageCount: 38,
      createdAt: nowIso,
    },
    {
      id: 'prm_002',
      code: 'COMBO-Q1-50K',
      name: 'Giảm 50.000đ Hóa đơn từ 500.000đ tại Cửa hàng Q1',
      branchId: 'wh_store_q1',
      branchName: 'Cửa hàng Bán lẻ Quận 1',
      channel: 'retail_pos',
      ruleType: 'combo_fixed',
      discountPct: 0,
      fixedDiscountVnd: 50_000,
      minOrderVnd: 500_000,
      active: true,
      usageCount: 14,
      createdAt: nowIso,
    },
    {
      id: 'prm_003',
      code: 'VIP-DAY-10',
      name: 'Ưu đãi 10% Thành viên Vàng / Kim cương',
      branchId: 'all',
      branchName: 'Toàn chuỗi',
      channel: 'all',
      ruleType: 'order_discount_pct',
      discountPct: 10,
      fixedDiscountVnd: 0,
      minOrderVnd: 200_000,
      active: true,
      usageCount: 27,
      createdAt: nowIso,
    },
  ];

  const retailReceipts: ErpRetailReceipt[] = [
    {
      id: 'rcpt_001',
      code: 'HD-BL-0001',
      date: today,
      warehouseId: 'wh_store_q1',
      warehouseName: 'Cửa hàng Bán lẻ Quận 1',
      customerName: 'Trần Ngọc Hân',
      memberId: 'mem_001',
      promoCode: 'COMBO-Q1-50K',
      pointsRedeemed: 0,
      pointsEarned: 72,
      subtotalVnd: 770_000,
      discountVnd: 50_000,
      totalVnd: 720_000,
      totalCogsVnd: 441_400,
      paidCashVnd: 500_000,
      paidBankVnd: 220_000,
      paidVoucherVnd: 0,
      status: 'completed',
      journalCode: 'BT-BL-0001',
      cashierName: 'Nguyễn Thảo My',
      lines: [
        {
          id: 'rl_1',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g',
          unit: 'gói',
          qty: 2,
          unitPriceVnd: 245_000,
          unitCostVnd: 123_200,
          lineTotalVnd: 490_000,
        },
        {
          id: 'rl_2',
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
          unit: 'thùng',
          qty: 1,
          unitPriceVnd: 280_000,
          unitCostVnd: 195_000,
          lineTotalVnd: 280_000,
        },
      ],
      createdAt: minsAgo(65),
    },
  ];

  return {
    kdsTickets,
    branchTransfers,
    wastageRecords,
    loyaltyMembers,
    giftVouchers,
    promoRules,
    retailReceipts,
  };
}

export function hydrateChainRetailState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    return {
      ...raw,
      kdsTickets: Array.isArray(raw.kdsTickets) ? raw.kdsTickets : [],
      branchTransfers: Array.isArray(raw.branchTransfers) ? raw.branchTransfers : [],
      wastageRecords: Array.isArray(raw.wastageRecords) ? raw.wastageRecords : [],
      loyaltyMembers: Array.isArray(raw.loyaltyMembers) ? raw.loyaltyMembers : [],
      giftVouchers: Array.isArray(raw.giftVouchers) ? raw.giftVouchers : [],
      promoRules: Array.isArray(raw.promoRules) ? raw.promoRules : [],
      retailReceipts: Array.isArray(raw.retailReceipts) ? raw.retailReceipts : [],
    };
  }
  const defaults = getDefaultChainRetailSlice();
  return {
    ...raw,
    kdsTickets: Array.isArray(raw.kdsTickets) ? raw.kdsTickets : defaults.kdsTickets,
    branchTransfers: Array.isArray(raw.branchTransfers) ? raw.branchTransfers : defaults.branchTransfers,
    wastageRecords: Array.isArray(raw.wastageRecords) ? raw.wastageRecords : defaults.wastageRecords,
    loyaltyMembers: Array.isArray(raw.loyaltyMembers) ? raw.loyaltyMembers : defaults.loyaltyMembers,
    giftVouchers: Array.isArray(raw.giftVouchers) ? raw.giftVouchers : defaults.giftVouchers,
    promoRules: Array.isArray(raw.promoRules) ? raw.promoRules : defaults.promoRules,
    retailReceipts: Array.isArray(raw.retailReceipts) ? raw.retailReceipts : defaults.retailReceipts,
  };
}

export function registerErpChainRetailRoutes(app: express.Express, deps: ErpRouterDeps): void {
  const readFullState = (): ErpSuiteState => {
    const base = {
      ...getDefaultErpSuiteState(),
      ...deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, getDefaultErpSuiteState()),
    };
    return hydrateChainRetailState(hydrateCashTreasuryState(hydrateSupplyChainState(base)));
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // GÓI A (chain_ops): F&B Recipes & Food Cost, KDS, Inter-branch Transfers, Wastage
  // =========================================================================

  // Upsert F&B Recipe (BoM định lượng món ăn & giá bán tính Food Cost %)
  app.post('/api/erp/chain/recipes', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const menuItemName = clampStr(body.menuItemName, 120);
    const sellingPriceVnd = Math.round(clampNum(body.sellingPriceVnd, 1_000, 50_000_000));
    const station =
      body.station === 'hot_kitchen' || body.station === 'bakery' ? body.station : 'bar';
    const rawIngredients = Array.isArray(body.ingredients) ? body.ingredients : [];

    if (!menuItemName || rawIngredients.length === 0) {
      res.status(400).json({ error: 'Vui lòng nhập tên món và ít nhất 1 nguyên liệu định lượng.' });
      return;
    }

    const ingredients: ErpFnbRecipe['ingredients'] = rawIngredients
      .slice(0, 15)
      .map((ing: Record<string, unknown>) => ({
        sku: clampStr(ing.sku, 40).toUpperCase(),
        materialName: clampStr(ing.materialName, 120),
        qtyPerServing: clampNum(ing.qtyPerServing, 0.001, 1000),
        unit: clampStr(ing.unit, 24) || 'đv',
      }))
      .filter((i: ErpFnbRecipe['ingredients'][number]) => i.sku && i.qtyPerServing > 0);

    if (ingredients.length === 0) {
      res.status(400).json({ error: 'Danh sách nguyên liệu định lượng không hợp lệ.' });
      return;
    }

    const state = readFullState();
    const recipes = [...(state.fnbRecipes || [])];
    const idx = recipes.findIndex(
      (r) => r.menuItemName.toLowerCase() === menuItemName.toLowerCase()
    );
    const nextRecipe: ErpFnbRecipe = { menuItemName, sellingPriceVnd, station, ingredients };
    if (idx >= 0) {
      recipes[idx] = nextRecipe;
    } else {
      recipes.unshift(nextRecipe);
    }
    state.fnbRecipes = recipes.slice(0, 120);

    // Ensure menu item exists in restaurantMenu with updated price
    const menuIdx = state.restaurantMenu.findIndex(
      (m) => m.name.toLowerCase() === menuItemName.toLowerCase()
    );
    if (menuIdx >= 0) {
      state.restaurantMenu[menuIdx].priceVnd = sellingPriceVnd;
    } else {
      state.restaurantMenu.push({
        id: uid('menu'),
        name: menuItemName,
        category: station === 'hot_kitchen' ? 'Bếp nóng' : station === 'bakery' ? 'Bánh ngọt' : 'Đồ uống',
        priceVnd: sellingPriceVnd,
      });
    }

    appendLog(
      state,
      'chain_ops',
      'BOM-FNB',
      session.payload.fullName || 'Quản lý F&B',
      `Cập nhật định lượng món "${menuItemName}" (${ingredients.length} nguyên liệu, giá bán ${sellingPriceVnd.toLocaleString('vi-VN')} đ).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, recipe: nextRecipe, state });
  });

  // Create KDS Kitchen Ticket
  app.post('/api/erp/chain/kds', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const tableLabel = clampStr(body.tableLabel, 80);
    const channel: ErpKdsTicket['channel'] =
      body.channel === 'takeaway' || body.channel === 'delivery' ? body.channel : 'dine_in';
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (!tableLabel || rawItems.length === 0) {
      res.status(400).json({ error: 'Vui lòng nhập số bàn/mã đơn và ít nhất 1 món gửi bếp.' });
      return;
    }

    const state = readFullState();
    const branchId = clampStr(body.branchId, 40) || 'wh_fnb_td';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const items: ErpKdsTicketItem[] = rawItems
      .slice(0, 20)
      .map((it: Record<string, unknown>) => ({
        id: uid('ki'),
        name: clampStr(it.name, 100),
        qty: Math.round(clampNum(it.qty, 1, 200)),
        unitPriceVnd: Math.round(clampNum(it.unitPriceVnd, 0, 50_000_000)),
        note: clampStr(it.note, 120) || undefined,
        station:
          it.station === 'hot_kitchen' || it.station === 'bakery' ? it.station : 'bar',
        done: false,
      }))
      .filter((i: ErpKdsTicketItem) => i.name.length > 0);

    if (items.length === 0) {
      res.status(400).json({ error: 'Danh sách món gửi bếp không hợp lệ.' });
      return;
    }

    const totalVnd = items.reduce((s, i) => s + i.qty * i.unitPriceVnd, 0);
    const tickets = state.kdsTickets || [];
    const code = `KDS-${String(tickets.length + 1).padStart(3, '0')}`;
    const ticket: ErpKdsTicket = {
      id: uid('kds'),
      code,
      branchId,
      branchName: wh?.name || 'Chi nhánh F&B Thảo Điền',
      tableLabel,
      channel,
      status: 'queued',
      items,
      totalVnd,
      paymentStatus: 'unpaid',
      createdBy: session.payload.fullName || 'Thu ngân',
      createdAt: new Date().toISOString(),
    };
    state.kdsTickets = [ticket, ...tickets].slice(0, 200);
    appendLog(
      state,
      'chain_ops',
      code,
      ticket.createdBy,
      `Đẩy phiếu bếp ${code} (${tableLabel}, ${items.length} món — ${totalVnd.toLocaleString('vi-VN')} đ).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, ticket, state });
  });

  // Update KDS ticket status / toggle individual dish done / split payment checkout
  app.patch('/api/erp/chain/kds/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.kdsTickets || [];
    const idx = list.findIndex((t) => t.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu bếp KDS.' });
      return;
    }
    const ticket = list[idx];
    const action = clampStr(req.body?.action, 40);
    const actor = session.payload.fullName || 'Nhân viên Bếp/Thu ngân';

    if (action === 'toggle_item') {
      const itemId = clampStr(req.body?.itemId, 60);
      ticket.items = ticket.items.map((it) =>
        it.id === itemId ? { ...it, done: !it.done } : it
      );
      if (ticket.items.every((it) => it.done)) {
        ticket.status = 'ready';
        ticket.readyAt = new Date().toISOString();
      } else if (ticket.status === 'queued') {
        ticket.status = 'preparing';
      }
    } else if (action === 'advance_status') {
      const order: ErpKdsTicket['status'][] = ['queued', 'preparing', 'ready', 'served'];
      const curIdx = order.indexOf(ticket.status);
      const nextStatus = order[Math.min(order.length - 1, curIdx + 1)];
      ticket.status = nextStatus;
      if (nextStatus === 'ready') {
        ticket.readyAt = new Date().toISOString();
        ticket.items = ticket.items.map((i) => ({ ...i, done: true }));
      }
      if (nextStatus === 'served') {
        ticket.servedAt = new Date().toISOString();
      }
      appendLog(state, 'chain_ops', ticket.code, actor, `Cập nhật phiếu bếp ${ticket.code} → ${nextStatus}.`);
    } else if (action === 'split_checkout') {
      if (ticket.paymentStatus === 'paid') {
        res.status(409).json({ error: `Phiếu ${ticket.code} đã được thanh toán hoàn tất.` });
        return;
      }
      const cashVnd = Math.round(clampNum(req.body?.cashVnd, 0, 500_000_000));
      const bankVnd = Math.round(clampNum(req.body?.bankVnd, 0, 500_000_000));
      const voucherVnd = Math.round(clampNum(req.body?.voucherVnd, 0, 500_000_000));
      const paidSum = cashVnd + bankVnd + voucherVnd;
      if (paidSum < ticket.totalVnd) {
        res.status(400).json({
          error: `Tổng thanh toán hỗn hợp (${paidSum.toLocaleString('vi-VN')} đ) chưa đủ giá trị phiếu (${ticket.totalVnd.toLocaleString('vi-VN')} đ).`,
        });
        return;
      }

      // 1. Deduct F&B recipe ingredients via FEFO
      let totalCogs = 0;
      for (const dish of ticket.items) {
        const recipe = (state.fnbRecipes || []).find(
          (r) => r.menuItemName.toLowerCase() === dish.name.toLowerCase()
        );
        if (recipe) {
          for (const ing of recipe.ingredients) {
            const resDeduct = deductFefoStock(state, {
              warehouseId: ticket.branchId,
              warehouseName: ticket.branchName,
              sku: ing.sku,
              productName: ing.materialName,
              unit: ing.unit,
              qty: Number((ing.qtyPerServing * dish.qty).toFixed(3)),
              moveType: 'out_pos_fnb',
              referenceCode: ticket.code,
              partnerName: ticket.tableLabel,
              actorName: actor,
              note: `Trừ định lượng món ${dish.name} x${dish.qty}`,
            });
            totalCogs += resDeduct.totalCostVnd;
          }
        }
      }

      // 2. Post Split Payment to Cash Vault & Bank Account
      const jeCode = `BT-KDS-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      const jeLines: ErpJournalEntry['lines'] = [];
      if (cashVnd > 0) {
        recordCashMovementFromExternal(state, {
          preferredVaultId: vaultForWarehouse(ticket.branchId),
          paymentMethod: 'cash',
          direction: 'in',
          category: 'receipt_sales',
          amountVnd: cashVnd,
          counterpartyName: ticket.tableLabel,
          linkedDocCode: ticket.code,
          journalCode: jeCode,
          description: `Thu tiền mặt tách bill F&B ${ticket.code} (${ticket.tableLabel})`,
          actorName: actor,
        });
        jeLines.push({ accountCode: '111', accountName: 'Tiền mặt tại quỹ chi nhánh', debitVnd: cashVnd, creditVnd: 0 });
      }
      if (bankVnd > 0) {
        recordCashMovementFromExternal(state, {
          preferredVaultId: 'vault_bank_hq',
          paymentMethod: 'bank',
          direction: 'in',
          category: 'receipt_sales',
          amountVnd: bankVnd,
          counterpartyName: ticket.tableLabel,
          linkedDocCode: ticket.code,
          journalCode: jeCode,
          description: `Thu chuyển khoản QR tách bill F&B ${ticket.code} (${ticket.tableLabel})`,
          actorName: actor,
        });
        jeLines.push({ accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: bankVnd, creditVnd: 0 });
      }
      if (voucherVnd > 0) {
        ensureGlAccount(state, '3387', 'Doanh thu chưa thực hiện (Thẻ/Voucher)', 'liability');
        jeLines.push({ accountCode: '3387', accountName: 'Doanh thu chưa thực hiện (Thẻ/Voucher)', debitVnd: voucherVnd, creditVnd: 0 });
      }
      jeLines.push({
        accountCode: '511',
        accountName: 'Doanh thu bán hàng F&B',
        debitVnd: 0,
        creditVnd: paidSum,
      });

      state.journalEntries = [
        {
          id: uid('je'),
          code: jeCode,
          date: todayStr(),
          reference: ticket.code,
          source: 'restaurant' as const,
          description: `Thanh toán hỗn hợp F&B ${ticket.code} — ${ticket.tableLabel}`,
          lines: jeLines,
          totalVnd: paidSum,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...state.journalEntries,
      ].slice(0, 500);

      if (totalCogs > 0) {
        const cogsCode = `BT-GV-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
        state.journalEntries.unshift({
          id: uid('je'),
          code: cogsCode,
          date: todayStr(),
          reference: ticket.code,
          source: 'restaurant',
          description: `Giá vốn nguyên liệu định lượng F&B ${ticket.code}`,
          lines: [
            { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: totalCogs, creditVnd: 0 },
            { accountCode: '152', accountName: 'Nguyên liệu, vật liệu', debitVnd: 0, creditVnd: totalCogs },
          ],
          totalVnd: totalCogs,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        });
      }

      ticket.paidSplitCashVnd = cashVnd;
      ticket.paidSplitBankVnd = bankVnd;
      ticket.paidSplitVoucherVnd = voucherVnd;
      ticket.paymentStatus = 'paid';
      ticket.status = 'served';
      ticket.servedAt = new Date().toISOString();

      appendLog(
        state,
        'chain_ops',
        ticket.code,
        actor,
        `Thanh toán hỗn hợp ${ticket.code} (TM: ${cashVnd.toLocaleString('vi-VN')}đ · CK: ${bankVnd.toLocaleString('vi-VN')}đ · Voucher: ${voucherVnd.toLocaleString('vi-VN')}đ) & tự trừ định lượng kho.`
      );
    } else {
      res.status(400).json({ error: 'Hành động KDS không hợp lệ.' });
      return;
    }

    list[idx] = ticket;
    state.kdsTickets = list;
    saveFullState(state);
    res.json({ ok: true, ticket, state });
  });

  // Inter-Branch Transfer: Request from Store to DC
  app.post('/api/erp/chain/transfers', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const fromWarehouseId = clampStr(body.fromWarehouseId, 40) || 'wh_dc_hcm';
    const toWarehouseId = clampStr(body.toWarehouseId, 40) || 'wh_store_q1';
    if (fromWarehouseId === toWarehouseId) {
      res.status(400).json({ error: 'Kho xuất và kho chi nhánh nhận phải khác nhau.' });
      return;
    }
    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    const lines: ErpBranchTransferLine[] = rawLines
      .slice(0, 20)
      .map((l: Record<string, unknown>) => ({
        id: uid('btl'),
        sku: clampStr(l.sku, 40).toUpperCase(),
        productName: clampStr(l.productName, 140),
        unit: clampStr(l.unit, 24) || 'đv',
        requestedQty: clampNum(l.requestedQty, 0.1, 100_000),
        dispatchedQty: 0,
        receivedQty: 0,
        unitCostVnd: Math.round(clampNum(l.unitCostVnd, 0, 100_000_000)),
      }))
      .filter((l: ErpBranchTransferLine) => l.sku && l.requestedQty > 0);

    if (lines.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 mặt hàng cần điều chuyển.' });
      return;
    }

    const state = readFullState();
    const warehouses = state.warehouses || [];
    const fromWh = warehouses.find((w) => w.id === fromWarehouseId);
    const toWh = warehouses.find((w) => w.id === toWarehouseId);
    const list = state.branchTransfers || [];
    const code = `DC-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;
    const actor = session.payload.fullName || 'Quản lý cửa hàng';

    const transfer: ErpBranchTransfer = {
      id: uid('bt'),
      code,
      date: todayStr(),
      fromWarehouseId,
      fromWarehouseName: fromWh?.name || fromWarehouseId,
      toWarehouseId,
      toWarehouseName: toWh?.name || toWarehouseId,
      status: 'requested',
      requestedBy: actor,
      note: clampStr(body.note, 250) || undefined,
      lines,
      createdAt: new Date().toISOString(),
    };
    state.branchTransfers = [transfer, ...list].slice(0, 300);
    appendLog(
      state,
      'chain_ops',
      code,
      actor,
      `Tạo phiếu yêu cầu điều chuyển ${code} từ ${transfer.fromWarehouseName} → ${transfer.toWarehouseName} (${lines.length} SKU).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, transfer, state });
  });

  // Dispatch Transfer from DC (Manager-only; deducts source warehouse FEFO stock -> In Transit)
  app.post('/api/erp/chain/transfers/:id/dispatch', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.branchTransfers || [];
    const tr = list.find((t) => t.id === req.params.id);
    if (!tr) {
      res.status(404).json({ error: 'Không tìm thấy phiếu điều chuyển.' });
      return;
    }
    if (tr.status !== 'requested') {
      res.status(400).json({ error: 'Chỉ xuất điều chuyển các phiếu đang chờ duyệt.' });
      return;
    }
    const actor = session.payload.fullName || 'Thủ kho Tổng';
    for (const line of tr.lines) {
      line.dispatchedQty = line.requestedQty;
      deductFefoStock(state, {
        warehouseId: tr.fromWarehouseId,
        warehouseName: tr.fromWarehouseName,
        sku: line.sku,
        productName: line.productName,
        unit: line.unit,
        qty: line.dispatchedQty,
        moveType: 'transfer_out',
        referenceCode: tr.code,
        partnerName: tr.toWarehouseName,
        actorName: actor,
        note: `Xuất điều chuyển nội bộ đến ${tr.toWarehouseName}`,
        fallbackUnitCostVnd: line.unitCostVnd,
      });
    }
    tr.status = 'in_transit';
    tr.dispatchedBy = actor;
    tr.dispatchedAt = new Date().toISOString();

    appendLog(
      state,
      'chain_ops',
      tr.code,
      actor,
      `Kho tổng duyệt & xuất hàng điều chuyển ${tr.code} → Đang vận chuyển đến ${tr.toWarehouseName}.`
    );
    saveFullState(state);
    res.json({ ok: true, transfer: tr, state });
  });

  // Receive Transfer at Destination Branch (records receivedQty, adds to branch stockLots, detects transit loss!)
  app.post('/api/erp/chain/transfers/:id/receive', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.branchTransfers || [];
    const tr = list.find((t) => t.id === req.params.id);
    if (!tr) {
      res.status(404).json({ error: 'Không tìm thấy phiếu điều chuyển.' });
      return;
    }
    if (tr.status !== 'in_transit') {
      res.status(400).json({ error: 'Chỉ xác nhận nhận hàng cho phiếu đang vận chuyển.' });
      return;
    }
    const actor = session.payload.fullName || 'Cửa hàng trưởng';
    const receivedMap: Record<string, number> =
      req.body?.receivedByLineId && typeof req.body.receivedByLineId === 'object'
        ? req.body.receivedByLineId
        : {};

    let totalLossQty = 0;
    let totalLossVnd = 0;
    const lots = state.stockLots || [];
    const moves = state.stockMoves || [];

    for (const line of tr.lines) {
      const recQty =
        receivedMap[line.id] !== undefined
          ? clampNum(receivedMap[line.id], 0, line.dispatchedQty)
          : line.dispatchedQty;
      line.receivedQty = recQty;
      const lossQty = Math.max(0, Number((line.dispatchedQty - recQty).toFixed(3)));
      if (lossQty > 0) {
        totalLossQty += lossQty;
        totalLossVnd += Math.round(lossQty * line.unitCostVnd);
      }

      if (recQty > 0) {
        const existingLot = lots.find(
          (l) => l.warehouseId === tr.toWarehouseId && l.sku === line.sku
        );
        const lotNo = existingLot ? existingLot.lotNumber : `LOT-DC-${tr.code.slice(-3)}`;
        if (existingLot) {
          existingLot.qtyOnHand = Number((existingLot.qtyOnHand + recQty).toFixed(3));
          existingLot.updatedAt = new Date().toISOString();
        } else {
          lots.unshift({
            id: uid('lot'),
            sku: line.sku,
            productName: line.productName,
            category: 'retail_goods',
            unit: line.unit,
            warehouseId: tr.toWarehouseId,
            warehouseName: tr.toWarehouseName,
            lotNumber: lotNo,
            mfgDate: todayStr(),
            expiryDate: daysOffset(180),
            nearExpiryDays: 30,
            openingQty: recQty,
            qtyOnHand: recQty,
            unitCostVnd: line.unitCostVnd,
            minStockQty: 10,
            sourceRef: tr.code,
            updatedAt: new Date().toISOString(),
          });
        }

        moves.unshift({
          id: uid('mv'),
          code: `NK-${String(moves.length + 1).padStart(4, '0')}`,
          date: todayStr(),
          type: 'transfer_in',
          warehouseId: tr.toWarehouseId,
          warehouseName: tr.toWarehouseName,
          sku: line.sku,
          productName: line.productName,
          unit: line.unit,
          lotNumber: lotNo,
          qtyIn: recQty,
          qtyOut: 0,
          unitCostVnd: line.unitCostVnd,
          totalCostVnd: Math.round(recQty * line.unitCostVnd),
          referenceCode: tr.code,
          partnerName: tr.fromWarehouseName,
          actorName: actor,
          note: lossQty > 0 ? `Thực nhận ${recQty}/${line.dispatchedQty} (Hao hụt vận chuyển ${lossQty})` : 'Nhận đủ hàng điều chuyển',
          createdAt: new Date().toISOString(),
        });
      }
    }

    // If transit loss occurred, auto-post GL Nợ 1381 (Tài sản thiếu chờ xử lý) / Có 156
    if (totalLossVnd > 0) {
      ensureGlAccount(state, '1381', 'Tài sản thiếu chờ xử lý', 'asset');
      state.journalEntries.unshift({
        id: uid('je'),
        code: `BT-TT-${String(state.journalEntries.length + 1).padStart(4, '0')}`,
        date: todayStr(),
        reference: tr.code,
        source: 'manual',
        description: `Ghi nhận thiếu hụt vận chuyển điều chuyển ${tr.code} (${tr.fromWarehouseName} → ${tr.toWarehouseName})`,
        lines: [
          { accountCode: '1381', accountName: 'Tài sản thiếu chờ xử lý', debitVnd: totalLossVnd, creditVnd: 0 },
          { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: totalLossVnd },
        ],
        totalVnd: totalLossVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
    }

    tr.status = 'received';
    tr.receivedBy = actor;
    tr.receivedAt = new Date().toISOString();
    tr.transitLossQty = totalLossQty;
    tr.transitLossVnd = totalLossVnd;
    state.stockLots = lots.slice(0, 400);
    state.stockMoves = moves.slice(0, 500);

    appendLog(
      state,
      'chain_ops',
      tr.code,
      actor,
      `${tr.toWarehouseName} xác nhận nhận hàng điều chuyển ${tr.code}${totalLossQty > 0 ? ` (Phát hiện hao hụt dọc đường: ${totalLossQty} đv / ${totalLossVnd.toLocaleString('vi-VN')} đ)` : ' (Đủ 100%)'}.`
    );
    saveFullState(state);
    res.json({ ok: true, transfer: tr, state });
  });

  // Record Wastage / Scrap (Hủy hàng & Hao hụt Bếp/Cửa hàng)
  app.post('/api/erp/chain/wastage', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const warehouseId = clampStr(body.warehouseId, 40) || 'wh_fnb_td';
    const sku = clampStr(body.sku, 40).toUpperCase();
    const qty = clampNum(body.qty, 0.05, 50_000);
    const validReasons: ErpWastageRecord['reason'][] = [
      'expired',
      'damaged',
      'kitchen_error',
      'end_of_day_discard',
      'inventory_shortage',
    ];
    const reason: ErpWastageRecord['reason'] = validReasons.includes(body.reason)
      ? body.reason
      : 'expired';

    if (!sku || qty <= 0) {
      res.status(400).json({ error: 'Vui lòng chọn sản phẩm/nguyên liệu và số lượng hủy hợp lệ.' });
      return;
    }

    const state = readFullState();
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const lotMatch =
      (state.stockLots || []).find((l) => l.sku === sku && l.warehouseId === warehouseId) ||
      (state.stockLots || []).find((l) => l.sku === sku);
    const productName = clampStr(body.productName, 140) || lotMatch?.productName || sku;
    const unit = clampStr(body.unit, 24) || lotMatch?.unit || 'đv';
    const unitCostVnd = Math.round(clampNum(body.unitCostVnd, 0) || lotMatch?.unitCostVnd || 50_000);
    const actor = session.payload.fullName || 'Quản lý cửa hàng';

    const list = state.wastageRecords || [];
    const code = `HUY-${new Date().getFullYear()}-${String(list.length + 1).padStart(3, '0')}`;

    const deducted = deductFefoStock(state, {
      warehouseId,
      warehouseName: wh?.name || warehouseId,
      sku,
      productName,
      unit,
      qty,
      moveType: 'scrap_expiry',
      referenceCode: code,
      partnerName: 'Hủy hàng / Hao hụt nội bộ',
      actorName: actor,
      note: clampStr(body.note, 200) || `Lý do: ${reason}`,
      fallbackUnitCostVnd: unitCostVnd,
    });

    const totalLossVnd = deducted.totalCostVnd || Math.round(qty * unitCostVnd);
    const jeCode = `BT-HUY-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    ensureGlAccount(state, '811', 'Chi phí khác / Hủy hàng hao hụt', 'expense');
    state.journalEntries = [
      {
        id: uid('je'),
        code: jeCode,
        date: todayStr(),
        reference: code,
        source: 'manual' as const,
        description: `Hạch toán hủy hàng/hao hụt ${code} — ${productName} (${qty} ${unit}) tại ${wh?.name || warehouseId}`,
        lines: [
          { accountCode: '811', accountName: 'Chi phí khác / Hủy hàng hao hụt', debitVnd: totalLossVnd, creditVnd: 0 },
          { accountCode: '156', accountName: 'Hàng hóa / Nguyên liệu tồn kho', debitVnd: 0, creditVnd: totalLossVnd },
        ],
        totalVnd: totalLossVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      },
      ...state.journalEntries,
    ].slice(0, 500);

    const record: ErpWastageRecord = {
      id: uid('wst'),
      code,
      date: todayStr(),
      warehouseId,
      warehouseName: wh?.name || warehouseId,
      sku,
      productName,
      unit,
      lotNumber: deducted.lotUsed,
      qty,
      unitCostVnd,
      totalLossVnd,
      reason,
      note: clampStr(body.note, 250) || undefined,
      journalCode: jeCode,
      actorName: actor,
      createdAt: new Date().toISOString(),
    };
    state.wastageRecords = [record, ...list].slice(0, 300);
    appendLog(
      state,
      'chain_ops',
      code,
      actor,
      `Ghi nhận phiếu hủy hàng ${code}: ${qty} ${unit} ${productName} (Thiệt hại ${totalLossVnd.toLocaleString('vi-VN')} đ, bút toán ${jeCode}).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, record, state });
  });

  // =========================================================================
  // GÓI B (retail_loyalty): Retail Barcode POS, Returns, Loyalty, Vouchers, Promos
  // =========================================================================

  // Create Loyalty Member
  app.post('/api/erp/retail/loyalty/members', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const fullName = clampStr(body.fullName, 120);
    const phone = clampStr(body.phone, 24);
    if (!fullName || phone.length < 8) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại thành viên hợp lệ.' });
      return;
    }
    const state = readFullState();
    const list = state.loyaltyMembers || [];
    const normalizedPhone = phone.replace(/\D/g, '');
    if (list.some((m) => m.phone.replace(/\D/g, '') === normalizedPhone)) {
      res.status(409).json({ error: 'Số điện thoại này đã đăng ký thành viên Loyalty.' });
      return;
    }
    const initialPoints = Math.round(clampNum(body.pointsBalance, 0, 100_000));
    const member: ErpLoyaltyMember = {
      id: uid('mem'),
      code: `TV-${String(list.length + 1).padStart(4, '0')}`,
      fullName,
      phone,
      tier: 'silver',
      pointsBalance: initialPoints,
      lifetimeSpendVnd: 0,
      visitCount: 0,
      lastVisitAt: todayStr(),
      createdAt: new Date().toISOString(),
    };
    state.loyaltyMembers = [member, ...list].slice(0, 500);
    appendLog(
      state,
      'retail_loyalty',
      member.code,
      session.payload.fullName || 'Thu ngân',
      `Đăng ký thành viên mới ${member.fullName} (${member.code} — ${member.phone}).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, member, state });
  });

  // Issue Gift Card / Promo Voucher (Gift card posts Nợ 111/112 / Có 3387)
  app.post('/api/erp/retail/vouchers', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const code = clampStr(body.code, 32).toUpperCase().replace(/\s+/g, '-');
    const title = clampStr(body.title, 140);
    const faceValueVnd = Math.round(clampNum(body.faceValueVnd, 10_000, 50_000_000));
    const type: ErpGiftVoucher['type'] = body.type === 'gift_card' ? 'gift_card' : 'promo_voucher';
    if (!code || !title) {
      res.status(400).json({ error: 'Vui lòng nhập mã Voucher/Thẻ quà tặng và tên hiển thị.' });
      return;
    }
    const state = readFullState();
    const list = state.giftVouchers || [];
    if (list.some((v) => v.code === code)) {
      res.status(409).json({ error: `Mã ${code} đã tồn tại trên hệ thống.` });
      return;
    }
    const actor = session.payload.fullName || 'Quản lý';
    let journalCode: string | undefined;

    if (type === 'gift_card') {
      ensureGlAccount(state, '3387', 'Doanh thu chưa thực hiện (Thẻ/Voucher)', 'liability');
      journalCode = `BT-VC-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      const payMethod: 'cash' | 'bank' = body.paymentMethod === 'bank' ? 'bank' : 'cash';
      recordCashMovementFromExternal(state, {
        preferredVaultId: payMethod === 'bank' ? 'vault_bank_hq' : 'vault_retail_q1',
        paymentMethod: payMethod,
        direction: 'in',
        category: 'receipt_sales',
        amountVnd: faceValueVnd,
        counterpartyName: clampStr(body.issuedTo, 100) || 'Khách mua thẻ quà tặng',
        linkedDocCode: code,
        journalCode,
        description: `Phát hành Thẻ Quà Tặng trả trước ${code}`,
        actorName: actor,
      });
      state.journalEntries.unshift({
        id: uid('je'),
        code: journalCode,
        date: todayStr(),
        reference: code,
        source: 'sales',
        description: `Phát hành Thẻ Quà Tặng trả trước ${code} (${title})`,
        lines: [
          {
            accountCode: payMethod === 'bank' ? '112' : '111',
            accountName: payMethod === 'bank' ? 'Tiền gửi ngân hàng' : 'Tiền mặt tại quỹ',
            debitVnd: faceValueVnd,
            creditVnd: 0,
          },
          {
            accountCode: '3387',
            accountName: 'Doanh thu chưa thực hiện (Thẻ/Voucher)',
            debitVnd: 0,
            creditVnd: faceValueVnd,
          },
        ],
        totalVnd: faceValueVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
    }

    const voucher: ErpGiftVoucher = {
      id: uid('vch'),
      code,
      title,
      type,
      faceValueVnd,
      remainingValueVnd: faceValueVnd,
      minOrderVnd: Math.round(clampNum(body.minOrderVnd, 0, 50_000_000)),
      expiryDate: clampStr(body.expiryDate, 20) || daysOffset(90),
      status: 'active',
      issuedTo: clampStr(body.issuedTo, 100) || undefined,
      journalCode,
      createdAt: new Date().toISOString(),
    };
    state.giftVouchers = [voucher, ...list].slice(0, 300);
    appendLog(
      state,
      'retail_loyalty',
      code,
      actor,
      `Phát hành ${type === 'gift_card' ? 'Thẻ quà tặng trả trước (TK 3387)' : 'Mã khuyến mãi'} ${code} mệnh giá ${faceValueVnd.toLocaleString('vi-VN')} đ.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, voucher, state });
  });

  // Create or Toggle Branch Pricelist / Promotion Rule
  app.post('/api/erp/retail/promos', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên chương trình khuyến mãi / bảng giá.' });
      return;
    }
    const state = readFullState();
    const list = state.promoRules || [];
    const branchId = clampStr(body.branchId, 40) || 'all';
    const wh = (state.warehouses || []).find((w) => w.id === branchId);
    const validTypes: ErpPromoRule['ruleType'][] = [
      'happy_hour_pct',
      'order_discount_pct',
      'combo_fixed',
      'buy_x_get_y',
    ];
    const validChannels: ErpPromoRule['channel'][] = [
      'all',
      'dine_in',
      'takeaway',
      'delivery',
      'retail_pos',
    ];
    const code =
      clampStr(body.code, 28).toUpperCase().replace(/\s+/g, '-') ||
      `KM-${String(list.length + 1).padStart(3, '0')}`;

    const rule: ErpPromoRule = {
      id: uid('prm'),
      code,
      name,
      branchId,
      branchName: branchId === 'all' ? 'Toàn chuỗi' : wh?.name || branchId,
      channel: validChannels.includes(body.channel) ? body.channel : 'all',
      ruleType: validTypes.includes(body.ruleType) ? body.ruleType : 'order_discount_pct',
      discountPct: clampNum(body.discountPct, 0, 80),
      fixedDiscountVnd: Math.round(clampNum(body.fixedDiscountVnd, 0, 50_000_000)),
      minOrderVnd: Math.round(clampNum(body.minOrderVnd, 0, 100_000_000)),
      timeWindow: clampStr(body.timeWindow, 30) || undefined,
      active: true,
      usageCount: 0,
      createdAt: new Date().toISOString(),
    };
    state.promoRules = [rule, ...list].slice(0, 100);
    appendLog(
      state,
      'retail_loyalty',
      code,
      session.payload.fullName || 'Quản lý',
      `Tạo quy tắc khuyến mãi ${code}: "${name}" (${rule.branchName}).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, rule, state });
  });

  app.patch('/api/erp/retail/promos/:id/toggle', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.promoRules || [];
    const rule = list.find((p) => p.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Không tìm thấy quy tắc khuyến mãi.' });
      return;
    }
    rule.active = !rule.active;
    saveFullState(state);
    res.json({ ok: true, rule, state });
  });

  // Retail Barcode POS Checkout (Split Payment + Loyalty + Voucher + Promo + FEFO + Cash Vault + GL)
  app.post('/api/erp/retail/checkout', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const warehouseId = clampStr(body.warehouseId, 40) || 'wh_store_q1';
    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    if (rawLines.length === 0) {
      res.status(400).json({ error: 'Giỏ hàng POS bán lẻ đang trống.' });
      return;
    }

    const state = readFullState();
    const wh = (state.warehouses || []).find((w) => w.id === warehouseId);
    const lines: ErpRetailReceiptLine[] = rawLines
      .slice(0, 30)
      .map((l: Record<string, unknown>) => {
        const qty = Math.round(clampNum(l.qty, 1, 1000));
        const unitPriceVnd = Math.round(clampNum(l.unitPriceVnd, 0, 100_000_000));
        const unitCostVnd = Math.round(clampNum(l.unitCostVnd, 0, 100_000_000));
        return {
          id: uid('rl'),
          sku: clampStr(l.sku, 40).toUpperCase(),
          productName: clampStr(l.productName, 140),
          unit: clampStr(l.unit, 24) || 'đv',
          qty,
          unitPriceVnd,
          unitCostVnd,
          lineTotalVnd: qty * unitPriceVnd,
        };
      })
      .filter((l: ErpRetailReceiptLine) => l.sku && l.qty > 0);

    if (lines.length === 0) {
      res.status(400).json({ error: 'Dòng sản phẩm POS không hợp lệ.' });
      return;
    }

    const subtotalVnd = lines.reduce((s, l) => s + l.lineTotalVnd, 0);
    let discountVnd = 0;

    // Validate & apply Promo Rule
    let appliedPromoCode: string | undefined;
    if (body.promoId) {
      const promo = (state.promoRules || []).find((p) => p.id === String(body.promoId) && p.active);
      if (promo && subtotalVnd >= promo.minOrderVnd) {
        const promoDisc =
          promo.discountPct > 0
            ? Math.round((subtotalVnd * promo.discountPct) / 100)
            : promo.fixedDiscountVnd;
        discountVnd += Math.min(subtotalVnd, promoDisc);
        appliedPromoCode = promo.code;
        promo.usageCount += 1;
      }
    }

    // Validate & apply Loyalty Member Points Redemption (1 point = 1,000 VND)
    const member = body.memberId
      ? (state.loyaltyMembers || []).find((m) => m.id === String(body.memberId))
      : undefined;
    let pointsRedeemed = Math.round(clampNum(body.pointsRedeemed, 0, 100_000));
    if (member && pointsRedeemed > 0) {
      pointsRedeemed = Math.min(pointsRedeemed, member.pointsBalance);
      const ptsValue = pointsRedeemed * 1_000;
      const cap = Math.max(0, subtotalVnd - discountVnd);
      if (ptsValue > cap) {
        pointsRedeemed = Math.floor(cap / 1_000);
      }
      discountVnd += pointsRedeemed * 1_000;
    } else {
      pointsRedeemed = 0;
    }

    // Validate & apply Gift Voucher
    let appliedVoucherCode: string | undefined;
    let paidVoucherVnd = 0;
    const rawVoucherCode = clampStr(body.voucherCode, 32).toUpperCase();
    const voucherObj = rawVoucherCode
      ? (state.giftVouchers || []).find(
          (v) => v.code === rawVoucherCode && v.status === 'active' && v.remainingValueVnd > 0
        )
      : undefined;
    if (rawVoucherCode && !voucherObj) {
      res.status(400).json({ error: `Mã Voucher / Thẻ quà tặng "${rawVoucherCode}" không hợp lệ hoặc đã hết hạn.` });
      return;
    }
    if (voucherObj) {
      if (subtotalVnd < voucherObj.minOrderVnd) {
        res.status(400).json({
          error: `Voucher ${voucherObj.code} yêu cầu đơn tối thiểu ${voucherObj.minOrderVnd.toLocaleString('vi-VN')} đ.`,
        });
        return;
      }
      const afterDisc = Math.max(0, subtotalVnd - discountVnd);
      paidVoucherVnd = Math.min(afterDisc, voucherObj.remainingValueVnd);
      appliedVoucherCode = voucherObj.code;
      voucherObj.remainingValueVnd -= paidVoucherVnd;
      if (voucherObj.remainingValueVnd <= 0) voucherObj.status = 'redeemed';
    }

    const totalVnd = Math.max(0, subtotalVnd - discountVnd);
    const dueAfterVoucher = Math.max(0, totalVnd - paidVoucherVnd);
    const paidCashVnd = Math.round(clampNum(body.paidCashVnd, 0, 500_000_000));
    const paidBankVnd = Math.round(clampNum(body.paidBankVnd, 0, 500_000_000));
    if (paidCashVnd + paidBankVnd < dueAfterVoucher) {
      res.status(400).json({
        error: `Số tiền thanh toán (${(paidCashVnd + paidBankVnd).toLocaleString('vi-VN')} đ) chưa đủ số cần thu (${dueAfterVoucher.toLocaleString('vi-VN')} đ).`,
      });
      return;
    }

    // Cap recorded cash to net due (change returned to customer)
    const effectiveCashVnd = Math.max(0, Math.min(paidCashVnd, Math.max(0, dueAfterVoucher - paidBankVnd)));
    const effectiveBankVnd = Math.min(paidBankVnd, dueAfterVoucher);

    const actor = session.payload.fullName || 'Thu ngân POS';
    const receipts = state.retailReceipts || [];
    const code = `HD-BL-${String(receipts.length + 1).padStart(4, '0')}`;

    // 1. Deduct WMS FEFO Stock
    let totalCogsVnd = 0;
    for (const line of lines) {
      const deducted = deductFefoStock(state, {
        warehouseId,
        warehouseName: wh?.name || warehouseId,
        sku: line.sku,
        productName: line.productName,
        unit: line.unit,
        qty: line.qty,
        moveType: 'out_so',
        referenceCode: code,
        partnerName: member?.fullName || clampStr(body.customerName, 100) || 'Khách lẻ tại quầy',
        actorName: actor,
        note: `Xuất bán lẻ POS ${code}`,
        fallbackUnitCostVnd: line.unitCostVnd,
      });
      totalCogsVnd += deducted.totalCostVnd;
    }

    // 2. Credit Branch Cash Vault & Bank Account
    const jeCode = `BT-BL-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const jeLines: ErpJournalEntry['lines'] = [];

    if (effectiveCashVnd > 0) {
      recordCashMovementFromExternal(state, {
        preferredVaultId: vaultForWarehouse(warehouseId),
        paymentMethod: 'cash',
        direction: 'in',
        category: 'receipt_sales',
        amountVnd: effectiveCashVnd,
        counterpartyName: member?.fullName || clampStr(body.customerName, 100) || 'Khách lẻ POS',
        linkedDocCode: code,
        journalCode: jeCode,
        description: `Thu tiền mặt bán lẻ POS ${code} tại ${wh?.name || warehouseId}`,
        actorName: actor,
      });
      jeLines.push({ accountCode: '111', accountName: 'Tiền mặt tại két cửa hàng', debitVnd: effectiveCashVnd, creditVnd: 0 });
    }
    if (effectiveBankVnd > 0) {
      recordCashMovementFromExternal(state, {
        preferredVaultId: 'vault_bank_hq',
        paymentMethod: 'bank',
        direction: 'in',
        category: 'receipt_sales',
        amountVnd: effectiveBankVnd,
        counterpartyName: member?.fullName || clampStr(body.customerName, 100) || 'Khách lẻ POS',
        linkedDocCode: code,
        journalCode: jeCode,
        description: `Thu chuyển khoản VietQR bán lẻ POS ${code}`,
        actorName: actor,
      });
      jeLines.push({ accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: effectiveBankVnd, creditVnd: 0 });
    }
    if (paidVoucherVnd > 0) {
      ensureGlAccount(state, '3387', 'Doanh thu chưa thực hiện (Thẻ/Voucher)', 'liability');
      jeLines.push({ accountCode: '3387', accountName: 'Doanh thu chưa thực hiện (Thẻ/Voucher)', debitVnd: paidVoucherVnd, creditVnd: 0 });
    }
    if (totalVnd > 0) {
      jeLines.push({ accountCode: '511', accountName: 'Doanh thu bán hàng bán lẻ', debitVnd: 0, creditVnd: totalVnd });
      state.journalEntries.unshift({
        id: uid('je'),
        code: jeCode,
        date: todayStr(),
        reference: code,
        source: 'sales',
        description: `Bán lẻ POS ${code} tại ${wh?.name || warehouseId}`,
        lines: jeLines,
        totalVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
    }

    if (totalCogsVnd > 0) {
      state.journalEntries.unshift({
        id: uid('je'),
        code: `BT-GV-${String(state.journalEntries.length + 1).padStart(4, '0')}`,
        date: todayStr(),
        reference: code,
        source: 'sales',
        description: `Giá vốn hàng bán lẻ POS ${code}`,
        lines: [
          { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: totalCogsVnd, creditVnd: 0 },
          { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: totalCogsVnd },
        ],
        totalVnd: totalCogsVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
    }

    // 3. Award Loyalty Points (1 point per 10,000 VND net paid)
    const pointsEarned = member ? Math.floor(totalVnd / 10_000) : 0;
    if (member) {
      member.pointsBalance = Math.max(0, member.pointsBalance - pointsRedeemed + pointsEarned);
      member.lifetimeSpendVnd += totalVnd;
      member.visitCount += 1;
      member.lastVisitAt = todayStr();
      member.tier = computeLoyaltyTier(member.lifetimeSpendVnd);
    }

    const receipt: ErpRetailReceipt = {
      id: uid('rcpt'),
      code,
      date: todayStr(),
      warehouseId,
      warehouseName: wh?.name || warehouseId,
      customerName: member?.fullName || clampStr(body.customerName, 100) || 'Khách lẻ tại quầy',
      memberId: member?.id,
      promoCode: appliedPromoCode,
      voucherCode: appliedVoucherCode,
      pointsRedeemed,
      pointsEarned,
      subtotalVnd,
      discountVnd,
      totalVnd,
      totalCogsVnd,
      paidCashVnd: effectiveCashVnd,
      paidBankVnd: effectiveBankVnd,
      paidVoucherVnd,
      status: 'completed',
      journalCode: jeCode,
      cashierName: actor,
      lines,
      createdAt: new Date().toISOString(),
    };
    state.retailReceipts = [receipt, ...receipts].slice(0, 400);
    appendLog(
      state,
      'retail_loyalty',
      code,
      actor,
      `Thanh toán POS Bán lẻ ${code} (${totalVnd.toLocaleString('vi-VN')} đ) tại ${receipt.warehouseName}${member ? ` · +${pointsEarned} điểm Loyalty` : ''}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, receipt, state });
  });

  // Retail Return & Refund (Manager-only: refunds branch cash vault, returns stock to warehouse, posts TK 5212)
  app.post('/api/erp/retail/receipts/:id/return', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.retailReceipts || [];
    const rcpt = list.find((r) => r.id === req.params.id);
    if (!rcpt) {
      res.status(404).json({ error: 'Không tìm thấy hóa đơn bán lẻ.' });
      return;
    }
    if (rcpt.status === 'returned') {
      res.status(409).json({ error: `Hóa đơn ${rcpt.code} đã được hoàn trả trước đó.` });
      return;
    }

    const reason = clampStr(req.body?.reason, 200) || 'Khách đổi/trả hàng tại quầy theo chính sách 7 ngày';
    const actor = session.payload.fullName || 'Cửa hàng trưởng';
    const refundCashVnd = rcpt.paidCashVnd + rcpt.paidBankVnd;

    // 1. Return stock back to warehouse lots
    const lots = state.stockLots || [];
    const moves = state.stockMoves || [];
    for (const line of rcpt.lines) {
      const lot = lots.find((l) => l.warehouseId === rcpt.warehouseId && l.sku === line.sku);
      if (lot) {
        lot.qtyOnHand = Number((lot.qtyOnHand + line.qty).toFixed(3));
        lot.updatedAt = new Date().toISOString();
      }
      moves.unshift({
        id: uid('mv'),
        code: `NK-TH-${String(moves.length + 1).padStart(3, '0')}`,
        date: todayStr(),
        type: 'adjustment',
        warehouseId: rcpt.warehouseId,
        warehouseName: rcpt.warehouseName,
        sku: line.sku,
        productName: line.productName,
        unit: line.unit,
        lotNumber: lot?.lotNumber || 'LOT-RETURN',
        qtyIn: line.qty,
        qtyOut: 0,
        unitCostVnd: line.unitCostVnd,
        totalCostVnd: Math.round(line.qty * line.unitCostVnd),
        referenceCode: rcpt.code,
        partnerName: rcpt.customerName,
        actorName: actor,
        note: `Nhập lại kho do khách trả hàng ${rcpt.code}`,
        createdAt: new Date().toISOString(),
      });
    }
    state.stockMoves = moves.slice(0, 500);

    // 2. Refund money from branch cash drawer & post GL Nợ 5212 / Có 111
    const jeCode = `BT-TH-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    ensureGlAccount(state, '5212', 'Hàng bán bị trả lại', 'revenue');
    if (refundCashVnd > 0) {
      recordCashMovementFromExternal(state, {
        preferredVaultId: vaultForWarehouse(rcpt.warehouseId),
        paymentMethod: 'cash',
        direction: 'out',
        category: 'payment_expense',
        amountVnd: refundCashVnd,
        counterpartyName: rcpt.customerName,
        linkedDocCode: rcpt.code,
        journalCode: jeCode,
        description: `Chi hoàn tiền trả hàng POS ${rcpt.code}: ${reason}`,
        actorName: actor,
      });
      state.journalEntries.unshift({
        id: uid('je'),
        code: jeCode,
        date: todayStr(),
        reference: rcpt.code,
        source: 'sales',
        description: `Hoàn trả hàng bán lẻ ${rcpt.code} (${reason})`,
        lines: [
          { accountCode: '5212', accountName: 'Hàng bán bị trả lại', debitVnd: refundCashVnd, creditVnd: 0 },
          { accountCode: '111', accountName: 'Tiền mặt tại két cửa hàng', debitVnd: 0, creditVnd: refundCashVnd },
        ],
        totalVnd: refundCashVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
    }

    // 3. Reverse earned loyalty points if member
    if (rcpt.memberId) {
      const mem = (state.loyaltyMembers || []).find((m) => m.id === rcpt.memberId);
      if (mem) {
        mem.pointsBalance = Math.max(0, mem.pointsBalance - rcpt.pointsEarned + rcpt.pointsRedeemed);
        mem.lifetimeSpendVnd = Math.max(0, mem.lifetimeSpendVnd - rcpt.totalVnd);
        mem.tier = computeLoyaltyTier(mem.lifetimeSpendVnd);
      }
    }

    rcpt.status = 'returned';
    rcpt.returnReason = reason;
    rcpt.returnedAt = new Date().toISOString();
    appendLog(
      state,
      'retail_loyalty',
      rcpt.code,
      actor,
      `Hoàn trả hóa đơn ${rcpt.code} (${refundCashVnd.toLocaleString('vi-VN')} đ), tự nhập lại kho & chi hoàn tiền mặt (${jeCode}).`
    );
    saveFullState(state);
    res.json({ ok: true, receipt: rcpt, state });
  });
}
