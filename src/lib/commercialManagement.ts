/**
 * ROAR DOS 4.0 RC1 — Commercial Management Helpers (D01–D05)
 *
 * Unifies:
 * - All 14 commercial sales channels mapped cleanly to the single Unified Order Engine.
 * - Coffee Shop Solution costing calculations clearly separating user-entered assumptions
 *   from ROAR Master Data prices (zero fabricated profit guarantees).
 * - AOP planning mode separation (`plan` | `actual` | `forecast` | `scenario`).
 */

export type CommercialChannelKey =
  | 'retail'
  | 'website'
  | 'pos'
  | 'coffee_shop'
  | 'horeca'
  | 'distributor'
  | 'dealer'
  | 'gt'
  | 'mt'
  | 'b2b'
  | 'marketplace'
  | 'export'
  | 'affiliate'
  | 'corporate_gift';

export interface CommercialChannelSpec {
  key: CommercialChannelKey;
  labelVi: string;
  orderEngineChannel: string;
  requiresApprovedPriceList: boolean;
  allowsCreditInProduction: boolean;
}

export const COMMERCIAL_CHANNELS: readonly CommercialChannelSpec[] = [
  { key: 'retail', labelVi: 'Bán lẻ trực tiếp', orderEngineChannel: 'pos', requiresApprovedPriceList: false, allowsCreditInProduction: false },
  { key: 'website', labelVi: 'Website roarcoffee.vn', orderEngineChannel: 'web_shop', requiresApprovedPriceList: false, allowsCreditInProduction: false },
  { key: 'pos', labelVi: 'POS tại quầy', orderEngineChannel: 'pos', requiresApprovedPriceList: false, allowsCreditInProduction: false },
  { key: 'coffee_shop', labelVi: 'Quán cà phê', orderEngineChannel: 'b2b', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'horeca', labelVi: 'HORECA (Nhà hàng / Khách sạn)', orderEngineChannel: 'b2b', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'distributor', labelVi: 'Nhà phân phối', orderEngineChannel: 'distributor', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'dealer', labelVi: 'Đại lý', orderEngineChannel: 'distributor', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'gt', labelVi: 'Kênh GT (Truyền thống)', orderEngineChannel: 'distributor', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'mt', labelVi: 'Kênh MT (Siêu thị / Chuỗi)', orderEngineChannel: 'b2b', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'b2b', labelVi: 'Khách hàng Doanh nghiệp (B2B)', orderEngineChannel: 'b2b', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'marketplace', labelVi: 'Sàn TMĐT', orderEngineChannel: 'api', requiresApprovedPriceList: true, allowsCreditInProduction: false },
  { key: 'export', labelVi: 'Xuất khẩu (Export)', orderEngineChannel: 'b2b', requiresApprovedPriceList: true, allowsCreditInProduction: true },
  { key: 'affiliate', labelVi: 'Affiliate / KOC', orderEngineChannel: 'affiliate', requiresApprovedPriceList: false, allowsCreditInProduction: false },
  { key: 'corporate_gift', labelVi: 'Quà tặng Doanh nghiệp', orderEngineChannel: 'gift_studio', requiresApprovedPriceList: true, allowsCreditInProduction: true },
];

export type AopDataLayer = 'plan' | 'actual' | 'forecast' | 'scenario';

export interface CoffeeShopCostInput {
  coffeePricePerKgVnd: number;
  coffeePriceSource: 'roar_master_data' | 'user_assumption';
  doseGramsPerCup: number;
  milkAndAddonsVnd: number;
  packagingCupVnd: number;
  sellingPricePerCupVnd: number;
  dailyCupsEstimate: number;
  monthlyFixedCostVnd: number;
}

export interface CoffeeShopCostOutput {
  coffeeCostPerCupVnd: number;
  totalDirectCostPerCupVnd: number;
  grossProfitPerCupVnd: number;
  grossMarginPct: number;
  monthlyCoffeeKgDemand: number;
  breakEvenCupsPerMonth: number | null;
  breakEvenCupsPerDay: number | null;
  disclaimerVi: string;
}

/**
 * Pure transparent unit-economics calculator for cafe owners.
 * Explicitly flags user assumptions and never guarantees revenue or profit.
 */
export function calculateCoffeeShopEconomics(input: CoffeeShopCostInput): CoffeeShopCostOutput {
  const pricePerKg = Math.max(0, Number(input.coffeePricePerKgVnd || 0));
  const doseG = Math.max(1, Number(input.doseGramsPerCup || 18));
  const coffeeCostPerCupVnd = Math.round((pricePerKg / 1000) * doseG);
  const directExtras = Math.max(0, Number(input.milkAndAddonsVnd || 0)) + Math.max(0, Number(input.packagingCupVnd || 0));
  const totalDirectCostPerCupVnd = coffeeCostPerCupVnd + directExtras;
  const sellPrice = Math.max(0, Number(input.sellingPricePerCupVnd || 0));
  const grossProfitPerCupVnd = sellPrice - totalDirectCostPerCupVnd;
  const grossMarginPct = sellPrice > 0 ? Math.round((grossProfitPerCupVnd / sellPrice) * 1000) / 10 : 0;
  const dailyCups = Math.max(0, Number(input.dailyCupsEstimate || 0));
  const monthlyCoffeeKgDemand = Math.round(((dailyCups * doseG * 30) / 1000) * 100) / 100;
  const monthlyFixed = Math.max(0, Number(input.monthlyFixedCostVnd || 0));
  const breakEvenCupsPerMonth =
    grossProfitPerCupVnd > 0 && monthlyFixed > 0 ? Math.ceil(monthlyFixed / grossProfitPerCupVnd) : null;
  const breakEvenCupsPerDay = breakEvenCupsPerMonth !== null ? Math.ceil(breakEvenCupsPerMonth / 30) : null;

  return {
    coffeeCostPerCupVnd,
    totalDirectCostPerCupVnd,
    grossProfitPerCupVnd,
    grossMarginPct,
    monthlyCoffeeKgDemand,
    breakEvenCupsPerMonth,
    breakEvenCupsPerDay,
    disclaimerVi:
      input.coffeePriceSource === 'roar_master_data'
        ? 'Giá hạt tham chiếu từ ROAR Master Data; các chi phí mặt bằng, sữa, ly và sản lượng ngày là giả định do chủ quán tự nhập (không phải cam kết doanh thu/lợi nhuận).'
        : 'Toàn bộ số liệu là giả định tự nhập để lập kế hoạch nội bộ, không phải cam kết doanh thu hay lợi nhuận.',
  };
}
