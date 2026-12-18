import { resolveMediaUrl } from '../../lib/media';

export interface ErpProductImageHint {
  imageUrl?: string;
  sku?: string;
  name?: string;
  productName?: string;
  catalogGroup?: string;
  catalogGroupKey?: string;
  subCategory?: string;
  category?: string;
}

/**
 * Resolves any ERP product / stock lot / POS item to a genuine ROAR COFFEE studio photograph.
 * - Accepts media keys synced from SQLite `products.image_key` (e.g. `drip_dam_vi_box10`,
 *   `nuts_cashew_salted_roar`, `green_arabica_cbu`, etc.), `/assets/...` local paths, or `https://...` URLs.
 * - When `imageUrl` is absent (e.g. manually created ERP SKU or legacy lot), smartly maps to the
 *   closest real ROAR COFFEE studio product photo by SKU, category, and product name.
 */
export function resolveErpProductImage(item?: ErpProductImageHint | null): string {
  if (!item) return resolveMediaUrl('product_robusta_house');

  const raw = String(item.imageUrl || '').trim();
  if (raw) {
    return resolveMediaUrl(raw, inferFallbackMediaKey(item));
  }

  return resolveMediaUrl(inferFallbackMediaKey(item));
}

function inferFallbackMediaKey(item: ErpProductImageHint): string {
  const sku = String(item.sku || '').toUpperCase();
  const name = String(item.name || item.productName || '').toLowerCase();
  const group = String(item.catalogGroupKey || item.catalogGroup || item.category || '').toLowerCase();
  const sub = String(item.subCategory || '').toLowerCase();
  const hay = `${sku} ${name} ${group} ${sub}`;

  // Drip bag (Phin giấy)
  if (hay.includes('drip') || hay.includes('phin giấy') || hay.includes('phin giay')) {
    if (hay.includes('vị thanh') || hay.includes('vi thanh') || hay.includes('thanh')) {
      return hay.includes('30') ? 'drip_vi_thanh_pouch30' : 'drip_vi_thanh_box10';
    }
    if (hay.includes('gu việt') || hay.includes('gu viet')) {
      return hay.includes('30') ? 'drip_gu_viet_pouch30' : 'drip_gu_viet_box10';
    }
    return hay.includes('30') ? 'drip_dam_vi_pouch30' : 'drip_dam_vi_box10';
  }

  // Green coffee beans (Cà phê nhân xanh)
  if (hay.includes('green') || hay.includes('nhân xanh') || hay.includes('nhan xanh') || sku.startsWith('RC-GRN')) {
    if (hay.includes('arabica')) {
      if (hay.includes('honey')) return 'green_arabica_honey';
      if (hay.includes('natural')) return 'green_arabica_natural';
      return 'green_arabica_cbu';
    }
    if (hay.includes('culi') || hay.includes('peaberry')) {
      if (hay.includes('honey')) return 'green_culi_honey';
      if (hay.includes('natural')) return 'green_culi_natural';
      return 'green_culi_cbu';
    }
    if (hay.includes('honey')) return 'green_robusta_honey';
    if (hay.includes('natural')) return 'green_robusta_natural';
    return 'green_robusta_cbu';
  }

  // Instant coffee (Cà phê hòa tan)
  if (hay.includes('instant') || hay.includes('hòa tan') || hay.includes('hoa tan') || hay.includes('3in1') || hay.includes('3-in-1')) {
    if (hay.includes('muối') || hay.includes('muoi') || hay.includes('salted')) return 'instant_salted_coffee_chill';
    if (hay.includes('gold')) return 'instant_gold_chill';
    if (hay.includes('silver') || hay.includes('bạc')) return 'instant_silver_chill';
    if (hay.includes('45') || hay.includes('túi') || hay.includes('pouch')) return 'instant_3in1_pouch45_chill';
    return 'instant_3in1_box_chill';
  }

  // Pepper (Tiêu Tây Nguyên)
  if (hay.includes('pepper') || hay.includes('tiêu') || hay.includes('tieu')) {
    if (hay.includes('trắng') || hay.includes('trang') || hay.includes('white') || hay.includes('sọ')) {
      return hay.includes('cối') || hay.includes('xay') || hay.includes('grinder')
        ? 'pepper_white_grinder_jar'
        : 'pepper_hulled_white_jar';
    }
    return hay.includes('cối') || hay.includes('grinder') ? 'pepper_black_grinder_jar' : 'pepper_ground_black_jar';
  }

  // Nuts, Snacks & Cacao
  if (hay.includes('cacao') || hay.includes('ca cao') || hay.includes('choco')) return 'cacao_pure_powder';
  if (hay.includes('điều') || hay.includes('dieu') || hay.includes('cashew')) return 'nuts_cashew_salted_roar';
  if (hay.includes('mắc ca') || hay.includes('macca') || hay.includes('macadamia')) return 'nuts_macadamia_roar';
  if (hay.includes('óc chó') || hay.includes('oc cho') || hay.includes('walnut')) return 'nuts_walnuts_real';
  if (hay.includes('hạnh nhân') || hay.includes('hanh nhan') || hay.includes('almond')) return 'nuts_almonds_real';
  if (hay.includes('dẻ cười') || hay.includes('pistachio') || hay.includes('bí xanh') || hay.includes('pumpkin')) {
    return 'nuts_pistachio_pumpkin_mix_roar';
  }
  if (hay.includes('xoài') || hay.includes('xoai') || hay.includes('mango')) return 'snacks_dried_mango';
  if (hay.includes('nho khô') || hay.includes('raisin')) return 'snacks_golden_raisins';
  if (hay.includes('granola') || hay.includes('thanh hạt') || hay.includes('snack')) return 'snacks_granola_bars';
  if (hay.includes('nuts') || hay.includes('hạt') || hay.includes('mix')) return 'nuts_almond_walnut_roar';

  // Gifts & Merchandise
  if (hay.includes('bình giữ nhiệt') || hay.includes('thermos')) return 'merch_roar_thermos';
  if (hay.includes('phin inox') || hay.includes('phin nhôm') || hay.includes('phin pha')) return 'merch_roar_phin';
  if (hay.includes('ly sứ') || hay.includes('cốc') || hay.includes('mug')) return 'merch_roar_mug';
  if (hay.includes('nón') || hay.includes('mũ') || hay.includes('cap')) return 'merch_roar_cap';
  if (hay.includes('dù') || hay.includes('ô ') || hay.includes('umbrella')) return 'merch_roar_umbrella';
  if (hay.includes('túi vải') || hay.includes('tote')) return 'merch_roar_tote';
  if (hay.includes('gift') || hay.includes('quà') || hay.includes('voucher')) return 'hero_corporate_gifting_banner';

  // Roasted & Roasted Beans by Signature / Mascot
  if (hay.includes('reserve') || hay.includes('panther') || hay.includes('báo đen')) return 'product_signature_reserve';
  if (hay.includes('dragon') || hay.includes('rồng')) return 'product_dragon_roast';
  if (hay.includes('wolf') || hay.includes('sói')) return 'product_wolf_roast';
  if (hay.includes('owl') || hay.includes('cú')) return 'product_owl_roast';
  if (hay.includes('espresso gold')) return 'roasted_espresso_gold';
  if (hay.includes('espresso')) return 'roasted_espresso';
  if (hay.includes('đậm') || hay.includes('dam bold')) return 'roasted_dam_bold';
  if (hay.includes('phin heritage') || hay.includes('phin truyền thống') || hay.includes('di sản')) return 'roasted_phin_heritage';
  if (hay.includes('arabica') || hay.includes('cầu đất') || hay.includes('cau dat')) return 'product_arabica_selection';
  if (hay.includes('culi')) return 'roar_bean_culi_s18';
  if (hay.includes('honey')) return 'roar_bean_robusta_honey';
  if (hay.includes('chế biến ướt') || hay.includes('cbu') || hay.includes('washed')) return 'roar_bean_robusta_cbu';

  return 'product_robusta_house';
}
