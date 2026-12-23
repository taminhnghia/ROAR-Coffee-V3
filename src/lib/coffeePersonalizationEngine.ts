/**
 * ROAR DOS 4.0 RC1 — Rule-Based Coffee Personalization Engine (C03)
 *
 * Produces a deterministic ROAR Taste Profile from 10 survey axes:
 *   tasteStyle, intensity (1-5), sweetness (1-5), acidity (1-5), flavorNote,
 *   brewMethod, milkPreference, budgetVnd, frequency, purpose.
 *
 * Works 100% deterministically WITHOUT requiring GEMINI_API_KEY.
 * Gemini may optionally provide an explanatory narrative layer when configured.
 */

export type BrewMethodPref = 'phin' | 'espresso' | 'pour_over' | 'cold_brew' | 'instant' | 'drip_bag';
export type FlavorNotePref = 'chocolate_nutty' | 'caramel_smooth' | 'floral_fruity' | 'roasted_spicy';
export type PurposePref = 'daily_focus' | 'cafe_business' | 'gift' | 'home_explore';

export interface TasteSurveyInput {
  tasteStyle: 'bold_classic' | 'balanced' | 'bright_specialty' | 'creamy_milk';
  intensity: 1 | 2 | 3 | 4 | 5;
  sweetness: 1 | 2 | 3 | 4 | 5;
  acidity: 1 | 2 | 3 | 4 | 5;
  flavorNote: FlavorNotePref;
  brewMethod: BrewMethodPref;
  milkPreference: 'black' | 'condensed_milk' | 'fresh_milk' | 'oat_milk';
  budgetVnd: number;
  frequency: 'daily' | 'few_times_week' | 'weekend' | 'bulk_monthly';
  purpose: PurposePref;
}

export interface BrewRecipeSpec {
  doseGrams: number;
  waterMl: number;
  ratio: string;
  waterTempC: string;
  extractionTime: string;
  grindSize: string;
  equipmentVi: string;
}

export interface TasteProfileRecommendation {
  archetypeKey: string;
  archetypeLabelVi: string;
  summaryVi: string;
  reasoningVi: string;
  primarySlugs: string[];
  alternativeSlugs: string[];
  recipe: BrewRecipeSpec;
  requiresAiKey: false;
  engineMode: 'deterministic_rule_based';
}

function getRecipeForMethod(method: BrewMethodPref, intensity: number): BrewRecipeSpec {
  switch (method) {
    case 'phin':
      return {
        doseGrams: intensity >= 4 ? 25 : 22,
        waterMl: intensity >= 4 ? 85 : 95,
        ratio: intensity >= 4 ? '1:3.4' : '1:4.3',
        waterTempC: '92°C – 94°C',
        extractionTime: '4 – 5 phút',
        grindSize: 'Trung bình – hơi thô (Medium-Coarse)',
        equipmentVi: 'Phin nhôm truyền thống, cân điện tử, ấm rót cổ ngỗng',
      };
    case 'espresso':
      return {
        doseGrams: 18,
        waterMl: intensity >= 4 ? 36 : 42,
        ratio: intensity >= 4 ? '1:2' : '1:2.3',
        waterTempC: '91°C – 93°C',
        extractionTime: '26 – 30 giây',
        grindSize: 'Mịn (Espresso Fine)',
        equipmentVi: 'Máy pha Espresso 9 bar, máy xay burr mịn, tamper phẳng',
      };
    case 'pour_over':
      return {
        doseGrams: 15,
        waterMl: 240,
        ratio: '1:16',
        waterTempC: '91°C – 93°C',
        extractionTime: '2 phút 45 – 3 phút 15',
        grindSize: 'Trung bình (Medium)',
        equipmentVi: 'Phễu V60 / Kalita, giấy lọc, ấm cổ ngỗng & đồng hồ bấm giờ',
      };
    case 'cold_brew':
      return {
        doseGrams: 50,
        waterMl: 450,
        ratio: '1:9',
        waterTempC: 'Nước mát 4°C – 18°C',
        extractionTime: '12 – 16 giờ (ủ lạnh)',
        grindSize: 'Thô (Coarse)',
        equipmentVi: 'Bình ủ Cold Brew có lõi lọc inox/giấy',
      };
    case 'drip_bag':
      return {
        doseGrams: 12,
        waterMl: 160,
        ratio: '1:13',
        waterTempC: '90°C – 92°C',
        extractionTime: '2 phút 30 – 3 phút',
        grindSize: 'Định lượng sẵn trong túi lọc',
        equipmentVi: 'Ly sứ & ấm nước nóng',
      };
    case 'instant':
    default:
      return {
        doseGrams: 3,
        waterMl: 120,
        ratio: '1:40',
        waterTempC: '80°C – 85°C',
        extractionTime: '15 – 20 giây khuấy đều',
        grindSize: 'Hòa tan sấy lạnh / tiêu chuẩn',
        equipmentVi: 'Ly & muỗng khuấy',
      };
  }
}

export function computeRoarTasteProfile(input: TasteSurveyInput): TasteProfileRecommendation {
  const recipe = getRecipeForMethod(input.brewMethod, input.intensity);

  // Wholesale / Cafe business path
  if (input.purpose === 'cafe_business' || input.frequency === 'bulk_monthly') {
    const wantsWashed = input.acidity >= 3 || input.flavorNote === 'caramel_smooth';
    return {
      archetypeKey: 'barista_house_blend',
      archetypeLabelVi: 'Chủ Quán / Nhà Pha Chế Chuyên Nghiệp',
      summaryVi:
        'Ưu tiên độ ổn định crema, chi phí/ly tối ưu và độ đậm cân bằng cho cả menu cà phê đen lẫn sữa đá.',
      reasoningVi: `Chọn theo mục đích kinh doanh quán/nhập định kỳ${wantsWashed ? ' kết hợp gu chua dịu & caramel (ưu tiên chế biến ướt)' : ' kết hợp gu đậm cổ điển (ưu tiên Robusta S18 Natural & Espresso)'}.`,
      primarySlugs: wantsWashed
        ? ['roasted-beans-robusta-s18-cbu', 'roar-espresso-gold']
        : ['roasted-beans-robusta-s18', 'roar-espresso'],
      alternativeSlugs: ['roasted-beans-culi-s18', 'roasted-beans-arabica-s18'],
      recipe,
      requiresAiKey: false,
      engineMode: 'deterministic_rule_based',
    };
  }

  // Bright specialty / floral fruity path
  if (
    input.tasteStyle === 'bright_specialty' ||
    input.acidity >= 4 ||
    input.flavorNote === 'floral_fruity'
  ) {
    return {
      archetypeKey: 'highland_aromatic',
      archetypeLabelVi: 'Người Mê Hương Hoa Trái Cao Nguyên',
      summaryVi:
        'Bạn hợp với vị chua thanh sáng, hương thơm phức hợp và hậu ngọt sạch khi pha Pour-over hoặc Espresso nhẹ.',
      reasoningVi: `Độ chua ${input.acidity}/5 và sở thích hương ${input.flavorNote === 'floral_fruity' ? 'hoa trái' : input.tasteStyle} phù hợp nhóm Arabica Cầu Đất & Espresso Gold.`,
      primarySlugs: ['roasted-beans-arabica-s18', 'roar-espresso-gold'],
      alternativeSlugs: ['roasted-beans-robusta-s18-cbu', 'roar-phin-heritage'],
      recipe,
      requiresAiKey: false,
      engineMode: 'deterministic_rule_based',
    };
  }

  // Bold classic / high intensity path
  if (input.tasteStyle === 'bold_classic' || (input.intensity >= 4 && input.milkPreference === 'condensed_milk')) {
    return {
      archetypeKey: 'bold_courage',
      archetypeLabelVi: 'Bản Lĩnh Đậm Sâu',
      summaryVi:
        'Hậu vị sô-cô-la đắng dày, thể chất sánh đậm và hàm lượng caffeine mạnh giúp tỉnh táo trọn ngày.',
      reasoningVi: `Độ đậm ${input.intensity}/5 với phương pháp ${input.brewMethod} và gu ${input.milkPreference === 'condensed_milk' ? 'sữa đặc' : 'đậm cổ điển'} phù hợp ROAR Đậm / Culi S18.`,
      primarySlugs:
        input.brewMethod === 'phin'
          ? ['roar-dam-bold', 'roasted-beans-culi-s18']
          : ['roar-espresso', 'roasted-beans-robusta-s18'],
      alternativeSlugs: ['roar-phin-heritage', 'roasted-beans-robusta-s18-cbu'],
      recipe,
      requiresAiKey: false,
      engineMode: 'deterministic_rule_based',
    };
  }

  // Creamy / balanced milk coffee path
  if (input.tasteStyle === 'creamy_milk' || input.milkPreference === 'fresh_milk' || input.milkPreference === 'oat_milk') {
    return {
      archetypeKey: 'velvet_crema',
      archetypeLabelVi: 'Gu Mịn Màng & Hậu Ngọt Cân Bằng',
      summaryVi:
        'Lớp crema vàng nâu mượt, vị caramel dịu hòa quyện xuất sắc với sữa tươi hoặc sữa hạt.',
      reasoningVi: `Gu kết hợp sữa (${input.milkPreference}) cần lớp crema dày dịu, ít gắt đắng nên ưu tiên Espresso Gold & Robusta chế biến ướt.`,
      primarySlugs: ['roar-espresso-gold', 'roasted-beans-robusta-s18-cbu'],
      alternativeSlugs: ['roar-espresso', 'roasted-beans-arabica-s18'],
      recipe,
      requiresAiKey: false,
      engineMode: 'deterministic_rule_based',
    };
  }

  // Balanced everyday heritage
  return {
    archetypeKey: 'heritage_balanced',
    archetypeLabelVi: 'Hài Hòa & Nguyên Bản Việt',
    summaryVi:
      'Cân bằng giữa hương thơm rang vừa, độ đậm dễ uống và hậu ngọt kéo dài — lý tưởng dùng hằng ngày.',
    reasoningVi: `Mức đậm ${input.intensity}/5, ngọt ${input.sweetness}/5, chua ${input.acidity}/5 hợp với dòng cân bằng ROAR Phin & Espresso Gold.`,
    primarySlugs: ['roar-phin-heritage', 'roar-espresso-gold'],
    alternativeSlugs: ['roar-dam-bold', 'roasted-beans-robusta-s18'],
    recipe,
    requiresAiKey: false,
    engineMode: 'deterministic_rule_based',
  };
}

export interface TasteCatalogMatch {
  slug: string;
  sku: string | null;
  nameVi: string;
  priceVnd: number | null;
  overBudget: boolean;
  budgetDiffVnd: number;
}

/**
 * Resolves recommended slugs strictly against live catalog entries (active & sellable).
 * Never returns discontinued slugs or fabricated prices.
 */
export function resolveTasteRecommendationsAgainstCatalog<
  T extends { slug: string; sku?: string | null; name_vi: string; price_vnd?: number | null; status?: string },
>(
  slugs: readonly string[],
  catalog: readonly T[],
  budgetVnd: number
): TasteCatalogMatch[] {
  const safeBudget = Math.max(0, Number(budgetVnd || 0));
  const out: TasteCatalogMatch[] = [];
  for (const slug of slugs) {
    const hit = catalog.find((p) => p.slug === slug && p.status === 'active');
    if (!hit) continue;
    const price = Number(hit.price_vnd);
    const validPrice = Number.isFinite(price) && price > 0 ? price : null;
    const overBudget = validPrice !== null && safeBudget > 0 && validPrice > safeBudget;
    out.push({
      slug: hit.slug,
      sku: hit.sku || null,
      nameVi: hit.name_vi,
      priceVnd: validPrice,
      overBudget,
      budgetDiffVnd: validPrice !== null ? validPrice - safeBudget : 0,
    });
  }
  return out;
}
