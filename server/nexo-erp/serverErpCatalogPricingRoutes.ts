import crypto from 'crypto';
import type express from 'express';
import type {
  ErpActivityLog,
  ErpChannelPriceConfig,
  ErpCostAllocationMethod,
  ErpCostAllocationPool,
  ErpJournalEntry,
  ErpMarginTargetRule,
  ErpOrderDeposit,
  ErpOrderTemplate,
  ErpPricingChannelKey,
  ErpProductMaster,
  ErpProductType,
  ErpRfqRecord,
  ErpSalesOrder,
  ErpSalesPricelist,
  ErpScheduledActivity,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes';
import type { ErpRouterDeps } from './serverErpRoutes.js';
import {
  computeActualPurchaseValuation,
  computeActualSalesValuation,
  hydrateSupplyChainState,
  reconcileOrderDebtAndDeposits,
} from './serverErpSupplyChainRoutes.js';
import { hydrateProcSalesProState } from './serverErpProcSalesProRoutes.js';
import { hydrateWmsAcctProState } from './serverErpWmsAcctProRoutes.js';
import { recordCashMovementFromExternal } from './serverErpCashRoutes.js';
import { isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.js';
import {
  buildRoarCoffeeProductCatalog,
  mergeRoarCoffeeCatalogIntoProducts,
  mergeRoarCoffeeLotsIntoStock,
} from './serverRoarCoffeeCatalog.js';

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

function daysOffset(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
}

function appendLog(
  state: ErpSuiteState,
  module: ErpActivityLog['module'],
  recordCode: string,
  actorName: string,
  summary: string
) {
  state.activityLogs = [
    {
      id: uid('act'),
      module,
      recordCode,
      actorName: actorName || 'Hệ thống NEXO',
      summary,
      createdAt: new Date().toISOString(),
    },
    ...(state.activityLogs || []),
  ].slice(0, 150);
}

export function computeChannelSellingPrice(
  costVnd: number,
  baseListPriceVnd: number,
  cfg: Pick<ErpChannelPriceConfig, 'pricingMode' | 'ratePct'>
): number {
  const cost = Math.max(0, costVnd);
  const list = Math.max(0, baseListPriceVnd);
  const rate = Math.max(0, Math.min(95, cfg.ratePct || 0));
  if (cfg.pricingMode === 'markup_on_cost') {
    return Math.round((cost * (1 + rate / 100)) / 500) * 500;
  }
  if (cfg.pricingMode === 'target_margin') {
    const denom = Math.max(0.05, 1 - rate / 100);
    return Math.round((cost / denom) / 500) * 500;
  }
  // discount_from_list
  return Math.round((list * (1 - rate / 100)) / 500) * 500;
}

export function getDefaultCatalogPricingSlice(): Pick<
  ErpSuiteState,
  'productCatalog' | 'channelPriceConfigs' | 'orderTemplates' | 'orderDeposits' | 'costAllocationPools' | 'marginTargetRules'
> {
  const now = new Date().toISOString();
  const currentPeriod = now.slice(0, 7);
  return {
    productCatalog: [
      ...buildRoarCoffeeProductCatalog(now),
      {
        id: 'prod_tra_dao_24',
        sku: 'FMCG-TRA-DAO-24',
        barcode: '8938501200014',
        name: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
        productType: 'storable_lot',
        category: 'fmcg_beverage',
        unit: 'thùng',
        standardCostVnd: 185000,
        baseListPriceVnd: 280000,
        defaultVatPct: 8,
        minStockQty: 40,
        shelfLifeDays: 270,
        trackLots: true,
        defaultVendor: 'Công ty CP Đồ uống Nam Việt',
        description: 'Sản phẩm chủ lực kênh Đại lý GT & Siêu thị MT, quản lý chặt theo Lô/HSD FEFO.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_cf_ara_500',
        sku: 'NEXO-ARA-500',
        barcode: '8938501200021',
        name: 'Cà phê Arabica Đặc sản 500g',
        productType: 'storable_lot',
        category: 'fmcg_dry',
        unit: 'gói',
        standardCostVnd: 138000,
        baseListPriceVnd: 235000,
        defaultVatPct: 8,
        minStockQty: 50,
        shelfLifeDays: 365,
        trackLots: true,
        defaultVendor: 'Nông sản Cầu Đất Đà Lạt',
        description: 'Rang mộc nguyên chất Cầu Đất, phân phối chuỗi cửa hàng & B2B F&B.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_sua_barista',
        sku: 'FNB-SUA-BARISTA-1L',
        barcode: '8938501200038',
        name: 'Sữa tươi Tiệt trùng Barista 1L (Thùng 12 hộp)',
        productType: 'storable_lot',
        category: 'fnb_fresh',
        unit: 'thùng',
        standardCostVnd: 345000,
        baseListPriceVnd: 460000,
        defaultVatPct: 8,
        minStockQty: 25,
        shelfLifeDays: 120,
        trackLots: true,
        defaultVendor: 'Nhà phân phối Sữa Đại Phát',
        description: 'Nguyên liệu pha chế F&B — cảnh báo cận date 30 ngày.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_hat_ara_nvl',
        sku: 'NVL-HAT-ARA',
        barcode: '8938501200045',
        name: 'Hạt nhân Arabica Cầu Đất loại 1',
        productType: 'storable_lot',
        category: 'fmcg_dry',
        unit: 'kg',
        standardCostVnd: 145000,
        baseListPriceVnd: 210000,
        defaultVatPct: 5,
        minStockQty: 120,
        shelfLifeDays: 365,
        trackLots: true,
        defaultVendor: 'Nông sản Cầu Đất Đà Lạt',
        description: 'Nguyên liệu đầu vào xưởng rang xay & bán sỉ đại lý.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_ly_pp_500',
        sku: 'NVL-LY-FNB-500',
        barcode: '8938501200052',
        name: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo (Lốc 50 cái)',
        productType: 'consumable',
        category: 'packaging',
        unit: 'lốc',
        standardCostVnd: 32000,
        baseListPriceVnd: 52000,
        defaultVatPct: 8,
        minStockQty: 60,
        shelfLifeDays: 0,
        trackLots: false,
        defaultVendor: 'Bao bì Nhựa Sài Gòn',
        description: 'Sản phẩm tiêu dùng / bao bì dùng 1 lần cho chuỗi F&B và đại lý nhượng quyền.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_tui_kraft',
        sku: 'CONS-TUI-KRAFT-100',
        barcode: '8938501200069',
        name: 'Túi giấy Kraft mang đi in thương hiệu (Bó 100 túi)',
        productType: 'consumable',
        category: 'packaging',
        unit: 'bó',
        standardCostVnd: 68000,
        baseListPriceVnd: 105000,
        defaultVatPct: 8,
        minStockQty: 30,
        shelfLifeDays: 0,
        trackLots: false,
        defaultVendor: 'Bao bì Nhựa Sài Gòn',
        description: 'Vật tư tiêu hao đóng gói chuỗi bán lẻ & F&B.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_svc_ship_cold',
        sku: 'SVC-VANCHUYEN-LANH',
        barcode: 'SVC000000001',
        name: 'Dịch vụ Vận chuyển Xe lạnh nội thành & liên tỉnh',
        productType: 'service',
        category: 'service_fee',
        unit: 'chuyến',
        standardCostVnd: 220000,
        baseListPriceVnd: 450000,
        defaultVatPct: 8,
        minStockQty: 0,
        shelfLifeDays: 0,
        trackLots: false,
        defaultVendor: 'Nội bộ Đội xe NEXO',
        description: 'Dịch vụ giao hàng tính phí trên Đơn Bán hàng (không tạo phiếu xuất kho).',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod_svc_setup_fnb',
        sku: 'SVC-SETUP-DAOTAO',
        barcode: 'SVC000000002',
        name: 'Gói Dịch vụ Setup Quầy Bar & Đào tạo Pha chế Nhượng quyền',
        productType: 'service',
        category: 'service_fee',
        unit: 'gói',
        standardCostVnd: 4500000,
        baseListPriceVnd: 12000000,
        defaultVatPct: 10,
        minStockQty: 0,
        shelfLifeDays: 0,
        trackLots: false,
        defaultVendor: 'Đội ngũ Vận hành Chuỗi',
        description: 'Dịch vụ trọn gói chuyển giao công thức, quy trình SOP và đào tạo nhân sự cửa hàng.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    channelPriceConfigs: [
      {
        id: 'ch_gt',
        channel: 'distributor_gt',
        label: 'Đại lý Phân phối (Kênh GT)',
        customerSegment: 'Nhà phân phối / Đại lý cấp 1-2',
        pricingMode: 'target_margin',
        ratePct: 28,
        minMarginFloorPct: 18,
        maxDiscountPct: 10,
        defaultPaymentTerms: 'net_15',
        active: true,
        updatedAt: now,
      },
      {
        id: 'ch_mt',
        channel: 'supermarket_mt',
        label: 'Siêu thị & Chuỗi Hiện đại (Kênh MT)',
        customerSegment: 'Hệ thống siêu thị, minimart',
        pricingMode: 'markup_on_cost',
        ratePct: 45,
        minMarginFloorPct: 22,
        maxDiscountPct: 8,
        defaultPaymentTerms: 'net_30',
        active: true,
        updatedAt: now,
      },
      {
        id: 'ch_retail',
        channel: 'retail_store',
        label: 'Chuỗi Cửa hàng Bán lẻ (POS)',
        customerSegment: 'Khách tiêu dùng trực tiếp tại điểm bán',
        pricingMode: 'discount_from_list',
        ratePct: 0,
        minMarginFloorPct: 30,
        maxDiscountPct: 15,
        defaultPaymentTerms: 'immediate',
        active: true,
        updatedAt: now,
      },
      {
        id: 'ch_fnb',
        channel: 'fnb_b2b',
        label: 'Khách sỉ F&B / Horeca',
        customerSegment: 'Quán cà phê, nhà hàng, khách sạn',
        pricingMode: 'target_margin',
        ratePct: 30,
        minMarginFloorPct: 20,
        maxDiscountPct: 10,
        defaultPaymentTerms: 'net_7',
        active: true,
        updatedAt: now,
      },
      {
        id: 'ch_vip',
        channel: 'vip_wholesale',
        label: 'Khách VIP & Đối tác Nhượng quyền',
        customerSegment: 'Đại lý độc quyền / Franchise',
        pricingMode: 'discount_from_list',
        ratePct: 14,
        minMarginFloorPct: 16,
        maxDiscountPct: 18,
        defaultPaymentTerms: 'net_15',
        active: true,
        updatedAt: now,
      },
      {
        id: 'ch_online',
        channel: 'online_omnichannel',
        label: 'Sàn TMĐT & App Giao hàng',
        customerSegment: 'Shopee / TikTok / GrabFood (bù phí sàn)',
        pricingMode: 'markup_on_cost',
        ratePct: 58,
        minMarginFloorPct: 24,
        maxDiscountPct: 12,
        defaultPaymentTerms: 'immediate',
        active: true,
        updatedAt: now,
      },
    ],
    orderTemplates: [
      {
        id: 'tpl_gt_weekly',
        code: 'MAU-SO-001',
        name: 'Đơn định kỳ Đại lý GT — Combo Trà & Cà phê',
        docType: 'sales_order',
        partnerName: 'NPP Đại lý Miền Đông',
        channel: 'distributor_gt',
        warehouseId: 'wh_dc_hcm',
        paymentTerms: 'net_15',
        vatRatePct: 8,
        lines: [
          {
            sku: 'FMCG-TRA-DAO-24',
            productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
            unit: 'thùng',
            qty: 30,
            bonusQty: 2,
            unitPriceVnd: 257000,
            discountPct: 5,
          },
          {
            sku: 'NEXO-ARA-500',
            productName: 'Cà phê Arabica Đặc sản 500g',
            unit: 'gói',
            qty: 40,
            bonusQty: 0,
            unitPriceVnd: 192000,
            discountPct: 3,
          },
        ],
        note: 'Đơn chuẩn giao thứ 2 hàng tuần cho hệ thống đại lý GT.',
        createdBy: 'Quản lý Kinh doanh',
        createdAt: now,
      },
      {
        id: 'tpl_po_nvl',
        code: 'MAU-PO-001',
        name: 'Nhập NVL Pha chế & Bao bì đầu tuần',
        docType: 'purchase_order',
        partnerName: 'Nông sản Cầu Đất Đà Lạt',
        warehouseId: 'wh_dc_hcm',
        paymentTerms: 'net_15',
        vatRatePct: 8,
        lines: [
          {
            sku: 'NVL-HAT-ARA',
            productName: 'Hạt nhân Arabica Cầu Đất loại 1',
            unit: 'kg',
            qty: 150,
            unitPriceVnd: 145000,
          },
          {
            sku: 'NVL-LY-FNB-500',
            productName: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo (Lốc 50 cái)',
            unit: 'lốc',
            qty: 80,
            unitPriceVnd: 32000,
          },
        ],
        note: 'Kiểm tra độ ẩm & chứng từ QC khi nhập kho DC.',
        createdBy: 'Phòng Mua hàng',
        createdAt: now,
      },
    ],
    orderDeposits: [],
    costAllocationPools: [
      {
        id: 'cap_rent',
        code: 'CP-MB-01',
        name: 'Chi phí Mặt bằng Kho, Cửa hàng & Điện nước',
        costGroup: 'rent_utilities',
        period: currentPeriod,
        amountVnd: 18500000,
        allocationMethod: 'by_revenue',
        dimension: 'channel',
        sourceRef: 'TK 641 / 642',
        note: 'Phân bổ theo tỷ trọng doanh thu thuần từng kênh bán.',
        active: true,
        updatedAt: now,
      },
      {
        id: 'cap_payroll',
        code: 'CP-NS-02',
        name: 'Lương, Phụ cấp & Hoa hồng đội ngũ Sales / Vận hành',
        costGroup: 'payroll_ops',
        period: currentPeriod,
        amountVnd: 26000000,
        allocationMethod: 'by_revenue',
        dimension: 'channel',
        sourceRef: 'TK 6411 / 6421',
        note: 'Phân bổ theo đóng góp doanh thu thực tế của kênh/loại sản phẩm.',
        active: true,
        updatedAt: now,
      },
      {
        id: 'cap_logistics',
        code: 'CP-VC-03',
        name: 'Vận chuyển Xe lạnh, Giao nhận & Bốc xếp',
        costGroup: 'logistics_shipping',
        period: currentPeriod,
        amountVnd: 9500000,
        allocationMethod: 'by_qty',
        dimension: 'channel',
        sourceRef: 'TK 6417',
        note: 'Phân bổ theo sản lượng hàng hóa giao thực tế.',
        active: true,
        updatedAt: now,
      },
      {
        id: 'cap_marketing',
        code: 'CP-MKT-04',
        name: 'Marketing, Trade Promo & Phí Sàn TMĐT',
        costGroup: 'marketing_platform',
        period: currentPeriod,
        amountVnd: 11000000,
        allocationMethod: 'by_orders',
        dimension: 'channel',
        sourceRef: 'TK 6418',
        note: 'Phân bổ theo số lượng đơn hàng phát sinh.',
        active: true,
        updatedAt: now,
      },
      {
        id: 'cap_admin',
        code: 'CP-QL-05',
        name: 'Khấu hao TSCĐ, Phần mềm & Quản lý doanh nghiệp',
        costGroup: 'admin_overhead',
        period: currentPeriod,
        amountVnd: 7500000,
        allocationMethod: 'by_cogs',
        dimension: 'channel',
        sourceRef: 'TK 6424 / 214',
        note: 'Phân bổ theo tỷ trọng giá vốn hàng bán.',
        active: true,
        updatedAt: now,
      },
    ],
    marginTargetRules: [
      { id: 'mt_gt', dimension: 'channel', targetKey: 'distributor_gt', label: 'Đại lý / Kênh GT', targetGrossMarginPct: 28, floorGrossMarginPct: 18, targetNetMarginPct: 12, floorNetMarginPct: 6, maxOpexRatioPct: 16, updatedAt: now },
      { id: 'mt_mt', dimension: 'channel', targetKey: 'supermarket_mt', label: 'Siêu thị / Kênh MT', targetGrossMarginPct: 31, floorGrossMarginPct: 22, targetNetMarginPct: 14, floorNetMarginPct: 8, maxOpexRatioPct: 17, updatedAt: now },
      { id: 'mt_retail', dimension: 'channel', targetKey: 'retail_store', label: 'Chuỗi Cửa hàng Bán lẻ', targetGrossMarginPct: 38, floorGrossMarginPct: 30, targetNetMarginPct: 18, floorNetMarginPct: 10, maxOpexRatioPct: 20, updatedAt: now },
      { id: 'mt_fnb', dimension: 'channel', targetKey: 'fnb_b2b', label: 'Khách sỉ F&B / Horeca', targetGrossMarginPct: 30, floorGrossMarginPct: 20, targetNetMarginPct: 14, floorNetMarginPct: 7, maxOpexRatioPct: 16, updatedAt: now },
      { id: 'mt_lot', dimension: 'product_type', targetKey: 'storable_lot', label: 'Hàng tồn kho theo Lô / HSD', targetGrossMarginPct: 30, floorGrossMarginPct: 20, targetNetMarginPct: 14, floorNetMarginPct: 7, maxOpexRatioPct: 16, updatedAt: now },
      { id: 'mt_cons', dimension: 'product_type', targetKey: 'consumable', label: 'Sản phẩm tiêu dùng / Bao bì', targetGrossMarginPct: 36, floorGrossMarginPct: 25, targetNetMarginPct: 18, floorNetMarginPct: 10, maxOpexRatioPct: 18, updatedAt: now },
      { id: 'mt_svc', dimension: 'product_type', targetKey: 'service', label: 'Dịch vụ & Setup / Vận chuyển', targetGrossMarginPct: 55, floorGrossMarginPct: 40, targetNetMarginPct: 32, floorNetMarginPct: 20, maxOpexRatioPct: 23, updatedAt: now },
    ],
  };
}

export function hydrateCatalogPricingState(state: ErpSuiteState): ErpSuiteState {
  if (state.zeroInitialized) {
    return {
      ...state,
      productCatalog: Array.isArray(state.productCatalog) ? state.productCatalog : [],
      channelPriceConfigs: Array.isArray(state.channelPriceConfigs) ? state.channelPriceConfigs : [],
      orderTemplates: Array.isArray(state.orderTemplates) ? state.orderTemplates : [],
      orderDeposits: Array.isArray(state.orderDeposits) ? state.orderDeposits : [],
      costAllocationPools: Array.isArray(state.costAllocationPools) ? state.costAllocationPools : [],
      marginTargetRules: Array.isArray(state.marginTargetRules) ? state.marginTargetRules : [],
    };
  }
  const defaults = getDefaultCatalogPricingSlice();
  const baseCatalog =
    Array.isArray(state.productCatalog) && state.productCatalog.length > 0
      ? state.productCatalog
      : defaults.productCatalog;
  const mergedCatalog = mergeRoarCoffeeCatalogIntoProducts(baseCatalog, false).catalog;
  return {
    ...state,
    productCatalog: mergedCatalog,
    channelPriceConfigs:
      Array.isArray(state.channelPriceConfigs) && state.channelPriceConfigs.length > 0
        ? state.channelPriceConfigs
        : defaults.channelPriceConfigs,
    orderTemplates:
      Array.isArray(state.orderTemplates) && state.orderTemplates.length > 0
        ? state.orderTemplates
        : defaults.orderTemplates,
    orderDeposits: Array.isArray(state.orderDeposits) ? state.orderDeposits : defaults.orderDeposits,
    costAllocationPools:
      Array.isArray(state.costAllocationPools) && state.costAllocationPools.length > 0
        ? state.costAllocationPools
        : defaults.costAllocationPools,
    marginTargetRules:
      Array.isArray(state.marginTargetRules) && state.marginTargetRules.length > 0
        ? state.marginTargetRules
        : defaults.marginTargetRules,
  };
}

export function registerErpCatalogPricingRoutes(app: express.Express, deps: ErpRouterDeps) {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, {} as ErpSuiteState);
    return hydrateCatalogPricingState(
      hydrateWmsAcctProState(hydrateProcSalesProState(hydrateSupplyChainState(raw as ErpSuiteState)))
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // 1. MASTER PRODUCT CATALOG (STORABLE LOT / CONSUMABLE / SERVICE)
  // =========================================================================
  app.post('/api/erp/catalog/products', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const sku = clampStr(body.sku, 40).toUpperCase();
    const name = clampStr(body.name, 160);
    if (!sku || !name) {
      res.status(400).json({ error: 'Vui lòng nhập Mã SKU và Tên sản phẩm / dịch vụ.' });
      return;
    }

    const state = readFullState();
    const catalog = state.productCatalog || [];
    if (catalog.some((p) => p.sku.toUpperCase() === sku)) {
      res.status(409).json({ error: `Mã SKU "${sku}" đã tồn tại trong danh mục sản phẩm.` });
      return;
    }

    const validTypes: ErpProductType[] = ['storable_lot', 'consumable', 'service'];
    const productType: ErpProductType = validTypes.includes(body.productType)
      ? body.productType
      : 'storable_lot';

    const validCats: ErpProductMaster['category'][] = [
      'fmcg_dry',
      'fmcg_beverage',
      'fnb_fresh',
      'packaging',
      'retail_goods',
      'service_fee',
    ];
    const category: ErpProductMaster['category'] = validCats.includes(body.category)
      ? body.category
      : productType === 'service'
        ? 'service_fee'
        : productType === 'consumable'
          ? 'packaging'
          : 'fmcg_dry';

    const validVats: Array<0 | 5 | 8 | 10> = [0, 5, 8, 10];
    const vatNum = Number(body.defaultVatPct);
    const defaultVatPct: 0 | 5 | 8 | 10 = validVats.includes(vatNum as 0 | 5 | 8 | 10)
      ? (vatNum as 0 | 5 | 8 | 10)
      : 8;

    const standardCostVnd = Math.round(clampNum(body.standardCostVnd, 0));
    const baseListPriceVnd = Math.round(clampNum(body.baseListPriceVnd, 0));
    const minStockQty = productType === 'service' ? 0 : Math.round(clampNum(body.minStockQty, 0, 1_000_000));
    const shelfLifeDays = productType === 'storable_lot' ? Math.round(clampNum(body.shelfLifeDays, 0, 3650)) : 0;
    const nowIso = new Date().toISOString();

    const product: ErpProductMaster = {
      id: uid('prod'),
      sku,
      barcode: clampStr(body.barcode, 40) || `893850${String(Date.now()).slice(-7)}`,
      name,
      productType,
      category,
      unit: clampStr(body.unit, 20) || (productType === 'service' ? 'gói' : 'cái'),
      standardCostVnd,
      baseListPriceVnd: baseListPriceVnd || Math.round(standardCostVnd * 1.4),
      defaultVatPct,
      minStockQty,
      shelfLifeDays,
      trackLots: productType === 'storable_lot' ? body.trackLots !== false : false,
      defaultVendor: clampStr(body.defaultVendor, 120) || 'Nhà cung cấp tiêu chuẩn',
      description: clampStr(body.description, 300) || undefined,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.productCatalog = [product, ...catalog].slice(0, 800);

    // Optional: create initial stock lot when adding a storable/consumable product
    const initialQty = Math.round(clampNum(body.initialQty, 0, 1_000_000));
    if (productType !== 'service' && initialQty > 0) {
      const wh =
        (state.warehouses || []).find((w) => w.id === String(body.warehouseId || '')) ||
        (state.warehouses || [])[0] || {
          id: 'wh_dc_hcm',
          name: 'Kho Tổng Trung tâm (DC TP.HCM)',
        };
      const today = todayStr();
      const lotNumber =
        clampStr(body.initialLotNumber, 40).toUpperCase() ||
        `LOT-${sku.slice(0, 6)}-${today.slice(5, 10).replace('-', '')}`;
      const mfgDate = clampStr(body.initialMfgDate, 20) || today;
      const expiryDate =
        clampStr(body.initialExpiryDate, 20) ||
        (shelfLifeDays > 0 ? daysOffset(shelfLifeDays) : daysOffset(365));

      state.stockLots = [
        {
          id: uid('lot'),
          sku: product.sku,
          productName: product.name,
          category: product.category === 'service_fee' ? 'retail_goods' : product.category,
          unit: product.unit,
          warehouseId: wh.id,
          warehouseName: wh.name,
          lotNumber,
          mfgDate,
          expiryDate,
          nearExpiryDays: 30,
          openingQty: initialQty,
          qtyOnHand: initialQty,
          unitCostVnd: standardCostVnd,
          minStockQty,
          sourceRef: 'NHAP-MOI-SP',
          updatedAt: nowIso,
        },
        ...(state.stockLots || []),
      ].slice(0, 800);
    }

    appendLog(
      state,
      'warehouse_wms',
      product.sku,
      session.payload.fullName || 'Quản trị Sản phẩm',
      `Thêm sản phẩm mới ${product.sku} (${product.name}) — Loại: ${productType}${initialQty > 0 ? `, nhập lô đầu ${initialQty} ${product.unit}` : ''}.`
    );

    saveFullState(state);
    res.status(201).json({ ok: true, product, state });
  });

  app.patch('/api/erp/catalog/products/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const catalog = state.productCatalog || [];
    const prod = catalog.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Không tìm thấy sản phẩm trong danh mục.' });
      return;
    }
    const body = req.body ?? {};
    if (body.name !== undefined) prod.name = clampStr(body.name, 160) || prod.name;
    if (body.barcode !== undefined) prod.barcode = clampStr(body.barcode, 40) || prod.barcode;
    if (body.unit !== undefined) prod.unit = clampStr(body.unit, 20) || prod.unit;
    if (body.standardCostVnd !== undefined) prod.standardCostVnd = Math.round(clampNum(body.standardCostVnd, 0));
    if (body.baseListPriceVnd !== undefined) prod.baseListPriceVnd = Math.round(clampNum(body.baseListPriceVnd, 0));
    if (body.minStockQty !== undefined) prod.minStockQty = Math.round(clampNum(body.minStockQty, 0, 1_000_000));
    if (body.shelfLifeDays !== undefined) prod.shelfLifeDays = Math.round(clampNum(body.shelfLifeDays, 0, 3650));
    if (body.defaultVendor !== undefined) prod.defaultVendor = clampStr(body.defaultVendor, 120);
    if (body.description !== undefined) prod.description = clampStr(body.description, 300);
    if (typeof body.active === 'boolean') prod.active = body.active;
    prod.updatedAt = new Date().toISOString();

    saveFullState(state);
    res.json({ ok: true, product: prod, state });
  });

  app.post('/api/erp/catalog/sync-roar-coffee', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const forceRefresh = req.body?.forceRefresh !== false;
    const merged = mergeRoarCoffeeCatalogIntoProducts(state.productCatalog, forceRefresh);
    state.productCatalog = merged.catalog.slice(0, 800);

    const primaryWh = (state.warehouses || [])[0] || {
      id: 'wh_dc_hcm',
      name: 'Kho Tổng Trung tâm (DC TP.HCM)',
    };
    const mergedLots = mergeRoarCoffeeLotsIntoStock(state.stockLots, primaryWh.id, primaryWh.name);
    state.stockLots = mergedLots.stockLots.slice(0, 800);

    appendLog(
      state,
      'warehouse_wms',
      'ROAR-CATALOG',
      session.payload.fullName || 'Quản trị Sản phẩm',
      `Đồng bộ Danh mục ROAR Coffee Vietnam (${merged.totalRoarSkus} SKU / 96 sản phẩm): thêm mới ${merged.addedCount} SKU, cập nhật ${merged.updatedCount} SKU, khởi tạo ${mergedLots.addedCount} lô tồn kho.`
    );

    saveFullState(state);
    res.json({
      ok: true,
      totalRoarSkus: merged.totalRoarSkus,
      addedCount: merged.addedCount,
      updatedCount: merged.updatedCount,
      lotsAddedCount: mergedLots.addedCount,
      state,
    });
  });

  // =========================================================================
  // 2. CHANNEL PRICING & MARGIN RULES + SYNC TO SALES PRICELISTS
  // =========================================================================
  app.post('/api/erp/pricing/channels', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const validChannels: ErpPricingChannelKey[] = [
      'distributor_gt',
      'supermarket_mt',
      'retail_store',
      'fnb_b2b',
      'vip_wholesale',
      'online_omnichannel',
    ];
    const channel: ErpPricingChannelKey = validChannels.includes(body.channel)
      ? body.channel
      : 'distributor_gt';

    const validModes: ErpChannelPriceConfig['pricingMode'][] = [
      'markup_on_cost',
      'target_margin',
      'discount_from_list',
    ];
    const pricingMode: ErpChannelPriceConfig['pricingMode'] = validModes.includes(body.pricingMode)
      ? body.pricingMode
      : 'target_margin';

    const state = readFullState();
    const list = state.channelPriceConfigs || [];
    const existing = list.find((c) => c.channel === channel);
    const nowIso = new Date().toISOString();

    const ratePct = clampNum(body.ratePct, 0, 90);
    const minMarginFloorPct = clampNum(body.minMarginFloorPct, 0, 80);
    const maxDiscountPct = clampNum(body.maxDiscountPct, 0, 60);
    const validTerms: ErpChannelPriceConfig['defaultPaymentTerms'][] = [
      'immediate',
      'net_7',
      'net_15',
      'net_30',
    ];
    const defaultPaymentTerms = validTerms.includes(body.defaultPaymentTerms)
      ? body.defaultPaymentTerms
      : existing?.defaultPaymentTerms || 'net_15';

    if (existing) {
      existing.label = clampStr(body.label, 120) || existing.label;
      existing.customerSegment = clampStr(body.customerSegment, 140) || existing.customerSegment;
      existing.pricingMode = pricingMode;
      existing.ratePct = ratePct;
      existing.minMarginFloorPct = minMarginFloorPct;
      existing.maxDiscountPct = maxDiscountPct;
      existing.defaultPaymentTerms = defaultPaymentTerms;
      existing.updatedAt = nowIso;
    } else {
      list.push({
        id: uid('ch'),
        channel,
        label: clampStr(body.label, 120) || channel,
        customerSegment: clampStr(body.customerSegment, 140) || 'Khách hàng kênh ' + channel,
        pricingMode,
        ratePct,
        minMarginFloorPct,
        maxDiscountPct,
        defaultPaymentTerms,
        active: true,
        updatedAt: nowIso,
      });
    }

    state.channelPriceConfigs = list;
    appendLog(
      state,
      'sales_fmcg',
      channel.toUpperCase(),
      session.payload.fullName || 'Quản lý Giá',
      `Cập nhật cấu hình giá kênh ${existing?.label || channel}: ${pricingMode} (${ratePct}%), biên sàn ${minMarginFloorPct}%.`
    );

    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/pricing/sync-pricelists', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const targetChannel = clampStr(body.channel, 40) as ErpPricingChannelKey;
    const state = readFullState();
    const cfg = (state.channelPriceConfigs || []).find((c) => c.channel === targetChannel);
    if (!cfg) {
      res.status(404).json({ error: 'Không tìm thấy cấu hình giá cho kênh đã chọn.' });
      return;
    }

    const mappedChannel: ErpSalesOrder['channel'] =
      targetChannel === 'supermarket_mt'
        ? 'supermarket_mt'
        : targetChannel === 'retail_store' || targetChannel === 'online_omnichannel'
          ? 'retail_store'
          : targetChannel === 'fnb_b2b'
            ? 'fnb_b2b'
            : 'distributor_gt';

    const catalog = (state.productCatalog || []).filter((p) => p.active);
    const existingPricelists = state.salesPricelists || [];
    const today = todayStr();
    const validTo = daysOffset(180);
    let syncedCount = 0;

    for (const prod of catalog) {
      const sellingPrice = computeChannelSellingPrice(prod.standardCostVnd, prod.baseListPriceVnd, cfg);
      const code = `BG-${targetChannel.slice(0, 3).toUpperCase()}-${prod.sku.slice(0, 8)}`;
      const idx = existingPricelists.findIndex((pl) => pl.code === code);
      const record: ErpSalesPricelist = {
        id: idx >= 0 ? existingPricelists[idx].id : uid('spl'),
        code,
        name: `${cfg.label} — ${prod.name}`.slice(0, 120),
        channel: mappedChannel,
        sku: prod.sku,
        productName: prod.name,
        minQty: targetChannel === 'distributor_gt' || targetChannel === 'supermarket_mt' ? 10 : 1,
        tierUnitPriceVnd: sellingPrice,
        discountPct: cfg.pricingMode === 'discount_from_list' ? cfg.ratePct : 0,
        buyQtyForBonus: targetChannel === 'distributor_gt' ? 20 : 0,
        bonusQty: targetChannel === 'distributor_gt' ? 1 : 0,
        validFrom: today,
        validTo,
        active: true,
      };
      if (idx >= 0) existingPricelists[idx] = record;
      else existingPricelists.unshift(record);
      syncedCount += 1;
    }

    state.salesPricelists = existingPricelists.slice(0, 300);
    appendLog(
      state,
      'sales_fmcg',
      targetChannel.toUpperCase(),
      session.payload.fullName || 'Quản lý Giá',
      `Đồng bộ tự động ${syncedCount} mức giá sản phẩm theo tỷ lệ kênh "${cfg.label}" lên Bảng giá Bán hàng.`
    );
    saveFullState(state);
    res.json({ ok: true, syncedCount, state });
  });

  // =========================================================================
  // 3. ORDER TEMPLATES & 1-CLICK DUPLICATE PO / SO
  // =========================================================================
  app.post('/api/erp/order-templates', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    const rawLines = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
    const lines = rawLines
      .slice(0, 30)
      .map((l) => ({
        sku: clampStr(l.sku, 40).toUpperCase() || 'SKU',
        productName: clampStr(l.productName, 140),
        unit: clampStr(l.unit, 20) || 'cái',
        qty: Math.round(clampNum(l.qty, 1, 100_000)),
        bonusQty: Math.round(clampNum(l.bonusQty, 0, 50_000)),
        unitPriceVnd: Math.round(clampNum(l.unitPriceVnd, 0)),
        discountPct: clampNum(l.discountPct, 0, 60),
      }))
      .filter((l) => Boolean(l.productName));

    if (!name || lines.length === 0) {
      res.status(400).json({ error: 'Vui lòng nhập tên Mẫu đơn và ít nhất 1 dòng hàng.' });
      return;
    }

    const state = readFullState();
    const list = state.orderTemplates || [];
    const docType: ErpOrderTemplate['docType'] =
      body.docType === 'purchase_order' ? 'purchase_order' : 'sales_order';
    const tpl: ErpOrderTemplate = {
      id: uid('tpl'),
      code: `MAU-${docType === 'sales_order' ? 'SO' : 'PO'}-${String(list.length + 1).padStart(3, '0')}`,
      name,
      docType,
      partnerName: clampStr(body.partnerName, 120),
      channel: body.channel || 'distributor_gt',
      warehouseId: clampStr(body.warehouseId, 40) || 'wh_dc_hcm',
      paymentTerms: body.paymentTerms || 'net_15',
      vatRatePct: clampNum(body.vatRatePct, 0, 20),
      lines,
      note: clampStr(body.note, 260) || undefined,
      createdBy: session.payload.fullName || 'Thành viên NEXO',
      createdAt: new Date().toISOString(),
    };
    state.orderTemplates = [tpl, ...list].slice(0, 100);
    saveFullState(state);
    res.status(201).json({ ok: true, template: tpl, state });
  });

  app.delete('/api/erp/order-templates/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    state.orderTemplates = (state.orderTemplates || []).filter((t) => t.id !== req.params.id);
    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/sales-orders/:id/duplicate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const src = (state.salesOrders || []).find((s) => s.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Không tìm thấy Đơn Bán hàng cần nhân bản.' });
      return;
    }
    const existing = state.salesOrders || [];
    const copy: ErpSalesOrder = {
      ...src,
      id: uid('so'),
      code: `SO-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`,
      lines: src.lines.map((l) => ({ ...l, id: uid('sol') })),
      status: 'draft',
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      warehouseTransferCode: undefined,
      arCode: undefined,
      revenueJournalCode: undefined,
      cogsJournalCode: undefined,
      expectedDeliveryDate: daysOffset(1),
      dueDate: daysOffset(src.paymentTerms === 'immediate' ? 0 : src.paymentTerms === 'net_7' ? 7 : src.paymentTerms === 'net_30' ? 30 : 15),
      note: `[Nhân bản từ ${src.code}] ${src.note || ''}`.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };
    state.salesOrders = [copy, ...existing].slice(0, 400);
    appendLog(
      state,
      'sales_fmcg',
      copy.code,
      session.payload.fullName || 'Kinh doanh',
      `Nhân bản nhanh Đơn Bán hàng ${copy.code} từ ${src.code} (${copy.customerName}).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, salesOrder: copy, state });
  });

  app.post('/api/erp/rfqs/:id/duplicate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const src = (state.rfqs || []).find((r) => r.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Không tìm thấy Đơn Mua hàng / RFQ cần nhân bản.' });
      return;
    }
    const existing = state.rfqs || [];
    const copy: ErpRfqRecord = {
      ...src,
      id: uid('rfq'),
      code: `RFQ-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`,
      status: 'comparing',
      quotes: src.quotes.map((q) => ({ ...q, id: uid('q'), selected: false })),
      lines: src.lines ? src.lines.map((l) => ({ ...l, id: uid('pol') })) : undefined,
      receivedQty: 0,
      vendorBillQty: 0,
      vendorBillAmountVnd: 0,
      threeWayStatus: 'pending',
      approvalCode: undefined,
      journalCode: undefined,
      warehouseTransferCode: undefined,
      apCode: undefined,
      expectedDate: daysOffset(3),
      createdAt: new Date().toISOString(),
    };
    state.rfqs = [copy, ...existing].slice(0, 200);
    appendLog(
      state,
      'procurement_rfq',
      copy.code,
      session.payload.fullName || 'Mua hàng',
      `Nhân bản nhanh Đơn Mua hàng ${copy.code} từ ${src.code}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, rfq: copy, state });
  });

  // =========================================================================
  // 4. AUTO-REPLENISHMENT SCHEDULER (MIN-STOCK -> GROUPED DRAFT POs)
  // =========================================================================
  app.post('/api/erp/purchasing/auto-replenish', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const today = todayStr();
    const catalog = (state.productCatalog || []).filter(
      (p) => p.active && p.productType !== 'service' && p.minStockQty > 0
    );
    const lots = state.stockLots || [];
    const vendorPricelists = state.vendorPricelists || [];

    // Compute valid on-hand per SKU
    const onHandBySku = new Map<string, number>();
    for (const lot of lots) {
      if (lot.qtyOnHand > 0 && (!lot.expiryDate || lot.expiryDate >= today)) {
        onHandBySku.set(lot.sku, (onHandBySku.get(lot.sku) || 0) + lot.qtyOnHand);
      }
    }

    // Group shortages by preferred vendor
    const vendorGroups = new Map<
      string,
      Array<{ sku: string; productName: string; unit: string; qty: number; unitPriceVnd: number }>
    >();

    for (const prod of catalog) {
      const curStock = onHandBySku.get(prod.sku) || 0;
      if (curStock >= prod.minStockQty) continue;
      const targetOrderQty = Math.max(prod.minStockQty * 2 - curStock, prod.minStockQty);
      const vp = vendorPricelists.find((v) => v.sku === prod.sku && v.active);
      const vendor = vp?.vendorName || prod.defaultVendor || 'Nhà cung cấp ưu tiên';
      const unitPriceVnd = vp?.contractPriceVnd || prod.standardCostVnd || 50000;
      const arr = vendorGroups.get(vendor) || [];
      arr.push({
        sku: prod.sku,
        productName: prod.name,
        unit: prod.unit,
        qty: Math.ceil(targetOrderQty),
        unitPriceVnd,
      });
      vendorGroups.set(vendor, arr);
    }

    if (vendorGroups.size === 0) {
      res.status(400).json({ error: 'Tất cả sản phẩm hiện đều đang đạt trên định mức tồn kho tối thiểu.' });
      return;
    }

    const wh = (state.warehouses || [])[0] || {
      id: 'wh_dc_hcm',
      name: 'Kho Tổng Trung tâm (DC TP.HCM)',
    };
    const createdRfqs: ErpRfqRecord[] = [];
    const rfqs = state.rfqs || [];

    for (const [vendor, items] of vendorGroups.entries()) {
      const totalQty = items.reduce((s, i) => s + i.qty, 0);
      const subtotalVnd = items.reduce((s, i) => s + i.qty * i.unitPriceVnd, 0);
      const taxVnd = Math.round(subtotalVnd * 0.08);
      const totalVnd = subtotalVnd + taxVnd;
      const avgPrice = totalQty > 0 ? Math.round(subtotalVnd / totalQty) : 0;
      const code = `RFQ-${new Date().getFullYear()}-${String(rfqs.length + createdRfqs.length + 1).padStart(3, '0')}`;
      const rfq: ErpRfqRecord = {
        id: uid('rfq'),
        code,
        itemName:
          items.length > 1
            ? `${items[0].productName} (+${items.length - 1} mặt hàng bổ sung tồn)`
            : items[0].productName,
        sku: items[0].sku,
        requestedQty: totalQty,
        unit: items[0].unit,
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
        buyerName: session.payload.fullName || 'Hệ thống Bổ sung Tự động',
        note: `Tự động gom đặt bổ sung tồn kho tối thiểu (${items.length} SKU thiếu tồn).`,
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
        lines: items.map((it, idx) => ({
          id: uid(`pol${idx}`),
          sku: it.sku,
          productName: it.productName,
          unit: it.unit,
          qty: it.qty,
          unitPriceVnd: it.unitPriceVnd,
          lineTotalVnd: it.qty * it.unitPriceVnd,
        })),
        poQty: totalQty,
        poUnitPriceVnd: avgPrice,
        receivedQty: 0,
        vendorBillQty: 0,
        vendorBillAmountVnd: 0,
        threeWayStatus: 'pending',
        createdAt: new Date().toISOString(),
      };
      createdRfqs.push(rfq);
    }

    state.rfqs = [...createdRfqs, ...rfqs].slice(0, 200);
    appendLog(
      state,
      'procurement_rfq',
      createdRfqs.map((r) => r.code).join(', '),
      session.payload.fullName || 'Hệ thống Mua hàng',
      `Auto-Replenishment: Tự động sinh ${createdRfqs.length} phiếu đặt mua bổ sung tồn kho tối thiểu.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, createdCount: createdRfqs.length, state });
  });

  // =========================================================================
  // 5. PARTIAL DEPOSIT / PREPAYMENT ON SO OR PO (GL + AR/AP + CASH VAULT)
  // =========================================================================
  app.post('/api/erp/orders/deposit', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const docType: 'so' | 'po' = body.docType === 'po' ? 'po' : 'so';
    const docId = clampStr(body.docId, 80);
    const amountVnd = Math.round(clampNum(body.amountVnd, 0));
    const method: 'cash' | 'bank' = body.method === 'cash' ? 'cash' : 'bank';
    const note = clampStr(body.note, 220);

    if (!docId || amountVnd <= 0) {
      res.status(400).json({ error: 'Vui lòng chọn chứng từ và số tiền đặt cọc / thanh toán hợp lệ (> 0).' });
      return;
    }

    const state = readFullState();
    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({
        error: `Kỳ kế toán ${today.slice(0, 7)} đã khóa sổ. Không thể ghi nhận thu/chi cọc mới.`,
      });
      return;
    }

    const actor = session.payload.fullName || 'Kế toán';
    let docCode = '';
    let partnerName = '';
    let debtCode = '';

    if (docType === 'so') {
      const so = (state.salesOrders || []).find((s) => s.id === docId);
      if (!so) {
        res.status(404).json({ error: 'Không tìm thấy Đơn Bán hàng (SO).' });
        return;
      }
      if (so.status === 'cancelled') {
        res.status(400).json({ error: 'Không thể thu cọc cho đơn hàng đã hủy.' });
        return;
      }
      docCode = so.code;
      partnerName = so.customerName;
      debtCode = so.arCode || '';
      const existingDebt = (state.debtEntries || []).find(
        (d) => d.type === 'receivable' && (d.code === so.arCode || d.sourceDocCode === so.code)
      );

      // Compute total already collected (deposits + direct debt payments deduped by journalCode)
      const existingDeps = (state.orderDeposits || []).filter(
        (d) => d.docType === 'so' && (d.docId === so.id || d.docCode === so.code)
      );
      const depJournalSet = new Set(existingDeps.map((d) => d.journalCode).filter(Boolean));
      const existingDepTotal = existingDeps.reduce((s, d) => s + Math.max(0, Number(d.amountVnd) || 0), 0);
      const existingDirectPay = (existingDebt?.payments || [])
        .filter((p) => !p.journalCode || !depJournalSet.has(p.journalCode))
        .reduce((s, p) => s + Math.max(0, Number(p.amountVnd) || 0), 0);
      const totalAlreadyPaid = existingDepTotal + existingDirectPay;

      const salesVal = computeActualSalesValuation(state, so);
      const isDeliveryClosed =
        so.deliveryStatus === 'delivered' ||
        (salesVal.hasPhysicalLines && salesVal.deliveredPhysicalQty >= salesVal.orderedPhysicalQty && salesVal.orderedPhysicalQty > 0);
      const maxAllowedTotal = isDeliveryClosed
        ? salesVal.actualTotalVnd
        : Math.max(so.totalVnd, salesVal.actualTotalVnd);
      const remainingCap = Math.max(0, maxAllowedTotal - totalAlreadyPaid);
      if (amountVnd > remainingCap) {
        res.status(400).json({
          error:
            remainingCap <= 0
              ? `Đơn hàng ${so.code} đã thu đủ (${totalAlreadyPaid.toLocaleString('vi-VN')} đ / ${maxAllowedTotal.toLocaleString('vi-VN')} đ).`
              : `Số tiền thu cọc (${amountVnd.toLocaleString('vi-VN')} đ) vượt quá phần còn lại của đơn (${remainingCap.toLocaleString('vi-VN')} đ).`,
        });
        return;
      }

      const jeCode = `BT-COC-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      const je: ErpJournalEntry = {
        id: uid('je'),
        code: jeCode,
        date: today,
        reference: so.code,
        source: 'sales',
        description: `Thu tiền cọc / ứng trước cho ${so.code} — ${so.customerName}`,
        lines: [
          {
            accountCode: method === 'cash' ? '111' : '112',
            accountName: method === 'cash' ? 'Tiền mặt tại quỹ' : 'Tiền gửi ngân hàng',
            debitVnd: amountVnd,
            creditVnd: 0,
            memo: so.customerName,
          },
          {
            accountCode: '131',
            accountName: 'Phải thu của khách hàng (Cọc / Ứng trước)',
            debitVnd: 0,
            creditVnd: amountVnd,
            memo: so.code,
          },
        ],
        totalVnd: amountVnd,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      };
      state.journalEntries = [je, ...state.journalEntries].slice(0, 800);

      recordCashMovementFromExternal(state, {
        direction: 'in',
        category: 'receipt_ar',
        amountVnd,
        paymentMethod: method,
        counterpartyName: partnerName,
        linkedDebtCode: debtCode || undefined,
        linkedDocCode: docCode,
        journalCode: jeCode,
        description: note || `Thu tiền cọc / ứng trước đơn ${docCode}`,
        actorName: actor,
      });

      const dep: ErpOrderDeposit = {
        id: uid('dep'),
        code: `COC-SO-${String((state.orderDeposits || []).length + 1).padStart(3, '0')}`,
        date: today,
        docType: 'so',
        docId: so.id,
        docCode,
        partnerName,
        amountVnd,
        method,
        journalCode: jeCode,
        debtCode: debtCode || undefined,
        actorName: actor,
        note: note || undefined,
        createdAt: new Date().toISOString(),
      };
      state.orderDeposits = [dep, ...(state.orderDeposits || [])].slice(0, 300);

      if (existingDebt || salesVal.actualTotalVnd > 0) {
        const reconciled = reconcileOrderDebtAndDeposits(state, {
          docType: 'so',
          so,
          actualTotalVnd: salesVal.actualTotalVnd,
          orderedTotalVnd: so.totalVnd,
          partnerName: so.customerName,
          partnerChannel: so.channel,
          dueDate: existingDebt?.dueDate || daysOffset(15),
          today,
        });
        if (reconciled) {
          dep.debtCode = reconciled.code;
        }
      } else {
        const newDepTotal = existingDepTotal + amountVnd;
        so.depositPaidVnd = newDepTotal;
        so.paymentStatus = newDepTotal >= so.totalVnd ? 'paid' : 'partial';
      }

      appendLog(
        state,
        'sales_fmcg',
        docCode,
        actor,
        existingDebt
          ? `Thu cọc / thanh toán đợt ${amountVnd.toLocaleString('vi-VN')} đ (${method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}) cho ${docCode} và tự động cấn trừ vào AR 131.`
          : `Thu cọc trước khi xuất kho ${amountVnd.toLocaleString('vi-VN')} đ (${method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}) cho ${docCode} — sẽ tự động cấn trừ khi kho xác nhận thực xuất.`
      );
      saveFullState(state);
      res.status(201).json({ ok: true, deposit: dep, state });
      return;
    }

    // PO Vendor Deposit / Prepayment
    const po = (state.rfqs || []).find((r) => r.id === docId);
    if (!po) {
      res.status(404).json({ error: 'Không tìm thấy Đơn Mua hàng (PO).' });
      return;
    }
    docCode = po.code;
    partnerName = po.vendorName || po.quotes.find((q) => q.selected)?.vendorName || 'Nhà cung cấp';
    debtCode = po.apCode || '';
    const existingDebt = (state.debtEntries || []).find(
      (d) => d.type === 'payable' && (d.code === po.apCode || d.sourceDocCode === po.code)
    );

    const existingDeps = (state.orderDeposits || []).filter(
      (d) => d.docType === 'po' && (d.docId === po.id || d.docCode === po.code)
    );
    const depJournalSet = new Set(existingDeps.map((d) => d.journalCode).filter(Boolean));
    const existingDepTotal = existingDeps.reduce((s, d) => s + Math.max(0, Number(d.amountVnd) || 0), 0);
    const existingDirectPay = (existingDebt?.payments || [])
      .filter((p) => !p.journalCode || !depJournalSet.has(p.journalCode))
      .reduce((s, p) => s + Math.max(0, Number(p.amountVnd) || 0), 0);
    const totalAlreadyPaid = existingDepTotal + existingDirectPay;

    const poVal = computeActualPurchaseValuation(state, po);
    const orderedPoTotalVnd =
      po.totalVnd ||
      Math.round(
        (po.poQty || po.requestedQty || 0) *
          (po.poUnitPriceVnd || 0) *
          (1 + Number(po.vatRatePct || 0) / 100)
      );
    const isReceiptClosed =
      po.status === 'matched_paid' ||
      (poVal.orderedQty > 0 && poVal.receivedQty >= poVal.orderedQty);
    const maxAllowedTotal = isReceiptClosed
      ? poVal.actualTotalVnd
      : Math.max(orderedPoTotalVnd, poVal.actualTotalVnd);
    const remainingCap = Math.max(0, maxAllowedTotal - totalAlreadyPaid);
    if (maxAllowedTotal > 0 && amountVnd > remainingCap) {
      res.status(400).json({
        error:
          remainingCap <= 0
            ? `Đơn mua ${po.code} đã thanh toán đủ (${totalAlreadyPaid.toLocaleString('vi-VN')} đ / ${maxAllowedTotal.toLocaleString('vi-VN')} đ).`
            : `Số tiền trả trước (${amountVnd.toLocaleString('vi-VN')} đ) vượt quá phần còn lại của đơn mua (${remainingCap.toLocaleString('vi-VN')} đ).`,
      });
      return;
    }

    const jeCode = `BT-UNC-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
    const je: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: today,
      reference: po.code,
      source: 'purchase',
      description: `Ứng trước / Thanh toán đợt cho NCC ${partnerName} (${po.code})`,
      lines: [
        {
          accountCode: '331',
          accountName: 'Phải trả cho người bán (Ứng trước / Thanh toán)',
          debitVnd: amountVnd,
          creditVnd: 0,
          memo: partnerName,
        },
        {
          accountCode: method === 'cash' ? '111' : '112',
          accountName: method === 'cash' ? 'Tiền mặt tại quỹ' : 'Tiền gửi ngân hàng',
          debitVnd: 0,
          creditVnd: amountVnd,
          memo: po.code,
        },
      ],
      totalVnd: amountVnd,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...state.journalEntries].slice(0, 800);

    recordCashMovementFromExternal(state, {
      direction: 'out',
      category: 'payment_ap',
      amountVnd,
      paymentMethod: method,
      counterpartyName: partnerName,
      linkedDebtCode: debtCode || undefined,
      linkedDocCode: docCode,
      journalCode: jeCode,
      description: note || `Chi ứng trước / thanh toán đợt PO ${docCode}`,
      actorName: actor,
    });

    const dep: ErpOrderDeposit = {
      id: uid('dep'),
      code: `COC-PO-${String((state.orderDeposits || []).length + 1).padStart(3, '0')}`,
      date: today,
      docType: 'po',
      docId: po.id,
      docCode,
      partnerName,
      amountVnd,
      method,
      journalCode: jeCode,
      debtCode: debtCode || undefined,
      actorName: actor,
      note: note || undefined,
      createdAt: new Date().toISOString(),
    };
    state.orderDeposits = [dep, ...(state.orderDeposits || [])].slice(0, 300);

    if (existingDebt || poVal.actualTotalVnd > 0) {
      const reconciled = reconcileOrderDebtAndDeposits(state, {
        docType: 'po',
        rfq: po,
        actualTotalVnd: poVal.actualTotalVnd,
        orderedTotalVnd: orderedPoTotalVnd,
        partnerName,
        partnerChannel: 'Nhà cung cấp',
        dueDate: existingDebt?.dueDate || daysOffset(15),
        today,
      });
      if (reconciled) {
        dep.debtCode = reconciled.code;
      }
    } else {
      po.depositPaidVnd = existingDepTotal + amountVnd;
    }

    appendLog(
      state,
      'procurement_rfq',
      docCode,
      actor,
      existingDebt
        ? `Chi ứng trước / thanh toán đợt ${amountVnd.toLocaleString('vi-VN')} đ cho NCC ${partnerName} (${docCode}) và tự động cấn trừ vào AP 331.`
        : `Chi đặt cọc / trả trước khi nhập kho ${amountVnd.toLocaleString('vi-VN')} đ cho NCC ${partnerName} (${docCode}) — sẽ tự động cấn trừ vào AP 331 theo SL thực nhập.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, deposit: dep, state });
  });

  // =========================================================================
  // 6. AUTOMATED ALERTS -> SCHEDULED ACTIVITIES GENERATOR
  // =========================================================================
  app.post('/api/erp/alerts/auto-schedule', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const today = todayStr();
    const in3Days = daysOffset(3);
    const in30Days = daysOffset(30);
    const actor = session.payload.fullName || 'Hệ thống Cảnh báo';
    const existingActs = state.scheduledActivities || [];
    const created: ErpScheduledActivity[] = [];

    const hasOpenActivity = (recordCode: string, keyword: string) =>
      existingActs.some(
        (a) => a.status === 'open' && a.recordCode === recordCode && a.summary.includes(keyword)
      ) || created.some((a) => a.recordCode === recordCode && a.summary.includes(keyword));

    // 1. Overdue or due-soon AR receivables
    for (const d of state.debtEntries || []) {
      if (d.type === 'receivable' && d.remainingAmountVnd > 0 && d.dueDate <= in3Days) {
        if (!hasOpenActivity(d.code, 'Thu hồi công nợ')) {
          created.push({
            id: uid('sact'),
            module: 'accounting_gl',
            recordId: d.id,
            recordCode: d.code,
            activityType: 'call',
            summary: `Thu hồi công nợ ${d.partnerName} — Còn ${d.remainingAmountVnd.toLocaleString('vi-VN')} đ (Hạn ${d.dueDate})`,
            dueDate: d.dueDate < today ? today : d.dueDate,
            assigneeName: actor,
            status: 'open',
            createdBy: 'Cảnh báo Tự động',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // 2. Expiring stock lots <= 30 days
    for (const lot of state.stockLots || []) {
      if (lot.qtyOnHand > 0 && lot.expiryDate && lot.expiryDate <= in30Days) {
        if (!hasOpenActivity(lot.lotNumber, 'Xử lý lô')) {
          created.push({
            id: uid('sact'),
            module: 'warehouse_wms',
            recordId: lot.id,
            recordCode: lot.lotNumber,
            activityType: 'todo',
            summary: `Xử lý lô ${lot.sku} (${lot.lotNumber}) — HSD ${lot.expiryDate} còn ${lot.qtyOnHand} ${lot.unit}`,
            dueDate: today,
            assigneeName: actor,
            status: 'open',
            createdBy: 'Cảnh báo Tự động',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // 3. Overdue PO delivery
    for (const po of state.rfqs || []) {
      if (po.status === 'po_issued' && po.expectedDate && po.expectedDate < today) {
        if (!hasOpenActivity(po.code, 'Đôn đốc giao hàng PO')) {
          created.push({
            id: uid('sact'),
            module: 'procurement_rfq',
            recordId: po.id,
            recordCode: po.code,
            activityType: 'call',
            summary: `Đôn đốc giao hàng PO ${po.code} (${po.vendorName || 'NCC'}) — trễ hẹn ${po.expectedDate}`,
            dueDate: today,
            assigneeName: po.buyerName || actor,
            status: 'open',
            createdBy: 'Cảnh báo Tự động',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    if (created.length === 0) {
      res.json({ ok: true, createdCount: 0, state });
      return;
    }

    state.scheduledActivities = [...created, ...existingActs].slice(0, 250);
    appendLog(
      state,
      'power_governance',
      'ALERTS',
      actor,
      `Tự động tạo ${created.length} lịch nhắc việc từ Trung tâm Cảnh báo (Công nợ / Cận date / PO trễ giao).`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, createdCount: created.length, state });
  });

  // =========================================================================
  // 7. COST ALLOCATION POOLS & MARGIN TARGETS (P&L + ĐỊNH BIÊN LỢI NHUẬN)
  // =========================================================================
  app.post('/api/erp/cost-allocations', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 160);
    const amountVnd = Math.round(clampNum(body.amountVnd, 0));
    if (!name || amountVnd <= 0) {
      res.status(400).json({ error: 'Vui lòng nhập Tên khoản chi phí và Số tiền phân bổ (> 0).' });
      return;
    }

    const validGroups: ErpCostAllocationPool['costGroup'][] = [
      'rent_utilities',
      'payroll_ops',
      'logistics_shipping',
      'marketing_platform',
      'admin_overhead',
    ];
    const costGroup: ErpCostAllocationPool['costGroup'] = validGroups.includes(body.costGroup)
      ? body.costGroup
      : 'admin_overhead';

    const validMethods: ErpCostAllocationMethod[] = [
      'by_revenue',
      'by_cogs',
      'by_qty',
      'by_orders',
      'fixed_pct',
    ];
    const allocationMethod: ErpCostAllocationMethod = validMethods.includes(body.allocationMethod)
      ? body.allocationMethod
      : 'by_revenue';

    const dimension: 'channel' | 'product_type' =
      body.dimension === 'product_type' ? 'product_type' : 'channel';

    const state = readFullState();
    const list = state.costAllocationPools || [];
    const nowIso = new Date().toISOString();
    const period = clampStr(body.period, 10) || nowIso.slice(0, 7);
    const existingId = clampStr(body.id, 60);

    let fixedWeights: Record<string, number> | undefined;
    if (body.fixedWeights && typeof body.fixedWeights === 'object') {
      fixedWeights = {};
      for (const [k, v] of Object.entries(body.fixedWeights as Record<string, unknown>)) {
        fixedWeights[clampStr(k, 40)] = clampNum(v, 0, 100);
      }
    }

    const existing = existingId ? list.find((c) => c.id === existingId) : undefined;
    if (existing) {
      existing.name = name;
      existing.costGroup = costGroup;
      existing.period = period;
      existing.amountVnd = amountVnd;
      existing.allocationMethod = allocationMethod;
      existing.dimension = dimension;
      existing.fixedWeights = fixedWeights;
      existing.sourceRef = clampStr(body.sourceRef, 80) || existing.sourceRef;
      existing.note = clampStr(body.note, 240) || undefined;
      existing.active = body.active !== false;
      existing.updatedAt = nowIso;
    } else {
      const pool: ErpCostAllocationPool = {
        id: uid('cap'),
        code: `CP-${String(list.length + 1).padStart(2, '0')}`,
        name,
        costGroup,
        period,
        amountVnd,
        allocationMethod,
        dimension,
        fixedWeights,
        sourceRef: clampStr(body.sourceRef, 80) || 'Phân bổ OPEX',
        note: clampStr(body.note, 240) || undefined,
        active: true,
        updatedAt: nowIso,
      };
      list.unshift(pool);
    }

    state.costAllocationPools = list.slice(0, 100);
    appendLog(
      state,
      'accounting_gl',
      existing?.code || list[0].code,
      session.payload.fullName || 'Kế toán Quản trị',
      `Cập nhật quỹ phân bổ chi phí "${name}" (${amountVnd.toLocaleString('vi-VN')} đ — tiêu thức ${allocationMethod}).`
    );
    saveFullState(state);
    res.status(existing ? 200 : 201).json({ ok: true, state });
  });

  app.delete('/api/erp/cost-allocations/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    state.costAllocationPools = (state.costAllocationPools || []).filter((c) => c.id !== req.params.id);
    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/margin-targets', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const dimension: 'channel' | 'product_type' =
      body.dimension === 'product_type' ? 'product_type' : 'channel';
    const targetKey = clampStr(body.targetKey, 50);
    if (!targetKey) {
      res.status(400).json({ error: 'Thiếu mã phân khúc định biên (targetKey).' });
      return;
    }

    const state = readFullState();
    const list = state.marginTargetRules || [];
    const nowIso = new Date().toISOString();
    const targetGrossMarginPct = clampNum(body.targetGrossMarginPct, 0, 95);
    const floorGrossMarginPct = clampNum(body.floorGrossMarginPct, 0, targetGrossMarginPct);
    const targetNetMarginPct = clampNum(body.targetNetMarginPct, -50, 90);
    const floorNetMarginPct = clampNum(body.floorNetMarginPct, -50, targetNetMarginPct);
    const maxOpexRatioPct = clampNum(body.maxOpexRatioPct, 0, 90);

    const existing = list.find((r) => r.dimension === dimension && r.targetKey === targetKey);
    if (existing) {
      existing.label = clampStr(body.label, 120) || existing.label;
      existing.targetGrossMarginPct = targetGrossMarginPct;
      existing.floorGrossMarginPct = floorGrossMarginPct;
      existing.targetNetMarginPct = targetNetMarginPct;
      existing.floorNetMarginPct = floorNetMarginPct;
      existing.maxOpexRatioPct = maxOpexRatioPct;
      existing.updatedAt = nowIso;
    } else {
      list.push({
        id: uid('mt'),
        dimension,
        targetKey,
        label: clampStr(body.label, 120) || targetKey,
        targetGrossMarginPct,
        floorGrossMarginPct,
        targetNetMarginPct,
        floorNetMarginPct,
        maxOpexRatioPct,
        updatedAt: nowIso,
      });
    }

    state.marginTargetRules = list;
    appendLog(
      state,
      'accounting_gl',
      targetKey.toUpperCase(),
      session.payload.fullName || 'Kế toán Quản trị',
      `Cập nhật định biên lợi nhuận "${existing?.label || targetKey}": Gộp ${floorGrossMarginPct}%–${targetGrossMarginPct}%, Thuần ${floorNetMarginPct}%–${targetNetMarginPct}%.`
    );
    saveFullState(state);
    res.json({ ok: true, state });
  });
}
