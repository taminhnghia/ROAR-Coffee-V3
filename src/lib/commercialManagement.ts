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
  /** Additional variable cost per cup (e.g., platform fee, straw/ice/loss allowance). */
  variableOpexPerCupVnd?: number;
  sellingPricePerCupVnd: number;
  dailyCupsEstimate: number;
  monthlyFixedCostVnd: number;
}

export interface CoffeeShopCostOutput {
  coffeeCostPerCupVnd: number;
  totalDirectCostPerCupVnd: number;
  totalVariableCostPerCupVnd: number;
  /** Selling price minus direct material + packaging cost */
  grossProfitPerCupVnd: number;
  grossMarginPct: number;
  /** Selling price minus all variable costs (direct + variable opex) */
  contributionMarginPerCupVnd: number;
  contributionMarginPct: number;
  monthlyRevenueEstimateVnd: number;
  monthlyContributionVnd: number;
  /** Monthly contribution minus monthly fixed costs (never substitutes gross profit!) */
  estimatedNetOperatingProfitVnd: number;
  monthlyCoffeeKgDemand: number;
  breakEvenCupsPerMonth: number | null;
  breakEvenCupsPerDay: number | null;
  validationWarnings: string[];
  disclaimerVi: string;
}

function safeNonNegative(n: unknown): { value: number; invalid: boolean } {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0) return { value: 0, invalid: true };
  return { value: num, invalid: false };
}

/**
 * Pure transparent unit-economics calculator for cafe owners (C05).
 * Explicitly separates Gross Profit, Contribution Margin, and Estimated Operating Net Profit,
 * handles zero/negative/below-cost edge cases, and never guarantees revenue or profit.
 */
export function calculateCoffeeShopEconomics(input: CoffeeShopCostInput): CoffeeShopCostOutput {
  const validationWarnings: string[] = [];

  const priceKgCheck = safeNonNegative(input.coffeePricePerKgVnd);
  const doseCheck = safeNonNegative(input.doseGramsPerCup);
  const milkCheck = safeNonNegative(input.milkAndAddonsVnd);
  const packCheck = safeNonNegative(input.packagingCupVnd);
  const varOpexCheck = safeNonNegative(input.variableOpexPerCupVnd ?? 0);
  const sellCheck = safeNonNegative(input.sellingPricePerCupVnd);
  const dailyCheck = safeNonNegative(input.dailyCupsEstimate);
  const fixedCheck = safeNonNegative(input.monthlyFixedCostVnd);

  if (
    priceKgCheck.invalid ||
    doseCheck.invalid ||
    milkCheck.invalid ||
    packCheck.invalid ||
    varOpexCheck.invalid ||
    sellCheck.invalid ||
    dailyCheck.invalid ||
    fixedCheck.invalid
  ) {
    validationWarnings.push('Có giá trị âm hoặc không hợp lệ — đã tự quy đổi về 0 để tránh sai lệch tính toán.');
  }

  const doseG = doseCheck.value > 0 ? doseCheck.value : 0;
  if (doseG === 0) {
    validationWarnings.push('Định lượng cà phê / ly đang bằng 0g.');
  }

  const coffeeCostPerCupVnd = Math.round((priceKgCheck.value / 1000) * doseG);
  const totalDirectCostPerCupVnd = coffeeCostPerCupVnd + milkCheck.value + packCheck.value;
  const totalVariableCostPerCupVnd = totalDirectCostPerCupVnd + varOpexCheck.value;
  const sellPrice = sellCheck.value;

  const grossProfitPerCupVnd = sellPrice - totalDirectCostPerCupVnd;
  const grossMarginPct = sellPrice > 0 ? Math.round((grossProfitPerCupVnd / sellPrice) * 1000) / 10 : 0;

  const contributionMarginPerCupVnd = sellPrice - totalVariableCostPerCupVnd;
  const contributionMarginPct =
    sellPrice > 0 ? Math.round((contributionMarginPerCupVnd / sellPrice) * 1000) / 10 : 0;

  if (sellPrice > 0 && sellPrice < totalDirectCostPerCupVnd) {
    validationWarnings.push('Giá bán / ly đang thấp hơn giá vốn trực tiếp (lỗ gộp trên từng ly).');
  } else if (sellPrice > 0 && contributionMarginPerCupVnd <= 0) {
    validationWarnings.push('Lãi trên biến phí (Contribution Margin) ≤ 0 — không thể đạt điểm hòa vốn.');
  }

  const dailyCups = dailyCheck.value;
  if (dailyCups === 0) {
    validationWarnings.push('Sản lượng dự kiến đang bằng 0 ly/ngày.');
  }

  const monthlyCups = dailyCups * 30;
  const monthlyRevenueEstimateVnd = monthlyCups * sellPrice;
  const monthlyContributionVnd = monthlyCups * contributionMarginPerCupVnd;
  const estimatedNetOperatingProfitVnd = monthlyContributionVnd - fixedCheck.value;
  const monthlyCoffeeKgDemand = Math.round(((dailyCups * doseG * 30) / 1000) * 100) / 100;

  const breakEvenCupsPerMonth =
    contributionMarginPerCupVnd > 0 && fixedCheck.value > 0
      ? Math.ceil(fixedCheck.value / contributionMarginPerCupVnd)
      : null;
  const breakEvenCupsPerDay = breakEvenCupsPerMonth !== null ? Math.ceil(breakEvenCupsPerMonth / 30) : null;

  return {
    coffeeCostPerCupVnd,
    totalDirectCostPerCupVnd,
    totalVariableCostPerCupVnd,
    grossProfitPerCupVnd,
    grossMarginPct,
    contributionMarginPerCupVnd,
    contributionMarginPct,
    monthlyRevenueEstimateVnd,
    monthlyContributionVnd,
    estimatedNetOperatingProfitVnd,
    monthlyCoffeeKgDemand,
    breakEvenCupsPerMonth,
    breakEvenCupsPerDay,
    validationWarnings,
    disclaimerVi:
      input.coffeePriceSource === 'roar_master_data'
        ? 'Giá hạt tham chiếu từ ROAR Master Data; các chi phí sữa, ly, chi phí biến đổi, mặt bằng và sản lượng là giả định tự nhập. Lợi nhuận gộp ≠ Lãi trên biến phí ≠ Lợi nhuận ròng (không phải cam kết doanh thu/lợi nhuận).'
        : 'Toàn bộ số liệu là giả định tự nhập để lập kế hoạch nội bộ. Lợi nhuận gộp ≠ Lãi trên biến phí ≠ Lợi nhuận ròng (không phải cam kết doanh thu/lợi nhuận).',
  };
}
