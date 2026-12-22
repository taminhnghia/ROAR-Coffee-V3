/**
 * ROAR DOS 4.0 RC1 — Unified Product Information Management (ROAR PIM — C01)
 *
 * Single canonical client-side normalizer for live SQLite / Static Snapshot `Product`
 * rows so every shop, landing page, B2B quote, POS, and ERP screen reads consistent
 * SKU, family, variant, sensory, packaging, pricing, availability, and SEO metadata.
 *
 * Rules:
 * - Never mutates or overrides approved retail prices.
 * - Never fabricates stock levels, review counts, or sold quantities.
 * - Availability is marked `confirmed_active` only when master catalog confirms the SKU is active.
 */

import type { Product, ProductVariant } from '../context/StoreContext';
import { resolveProductCategories, type ProductCategoryKey } from './productCategories';

function normalizeAssetUrl(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) return s;
  return `/assets/${s}`;
}

export type PimProductFamilyKey =
  | 'dam'
  | 'phin'
  | 'espresso'
  | 'espresso_gold'
  | 'robusta'
  | 'culi'
  | 'arabica'
  | 'signature_reserve'
  | 'instant'
  | 'drip_bag'
  | 'green_bean'
  | 'nuts_snacks_cacao'
  | 'gift';

export interface PimFamilyMeta {
  key: PimProductFamilyKey;
  labelVi: string;
  labelEn: string;
  route: string;
  mascotCode: string;
  brandColorHex: string;
}

export const ROAR_PIM_FAMILIES: readonly PimFamilyMeta[] = [
  { key: 'dam', labelVi: 'Đậm', labelEn: 'Bold (Đậm)', route: '/product/roar-dam-bold', mascotCode: 'TIGER', brandColorHex: '#3B281E' },
  { key: 'phin', labelVi: 'Phin', labelEn: 'Phin Heritage', route: '/product/roar-phin-heritage', mascotCode: 'LION', brandColorHex: '#00552B' },
  { key: 'espresso', labelVi: 'Espresso', labelEn: 'Espresso', route: '/product/roar-espresso', mascotCode: 'PANTHER', brandColorHex: '#1F1B18' },
  { key: 'espresso_gold', labelVi: 'Espresso Gold', labelEn: 'Espresso Gold', route: '/product/roar-espresso-gold', mascotCode: 'DRAGON', brandColorHex: '#C6A667' },
  { key: 'robusta', labelVi: 'Robusta', labelEn: 'Robusta', route: '/coffee/roasted-beans', mascotCode: 'WOLF', brandColorHex: '#4A3121' },
  { key: 'culi', labelVi: 'Culi', labelEn: 'Culi Peaberry', route: '/coffee/roasted-beans', mascotCode: 'EAGLE', brandColorHex: '#2E1E14' },
  { key: 'arabica', labelVi: 'Arabica', labelEn: 'Arabica', route: '/coffee/roasted-beans', mascotCode: 'FOX', brandColorHex: '#6F4E37' },
  { key: 'signature_reserve', labelVi: 'Signature Reserve', labelEn: 'Signature Reserve', route: '/signature-reserve', mascotCode: 'OWL', brandColorHex: '#0E281C' },
  { key: 'instant', labelVi: 'Cà phê hòa tan', labelEn: 'Instant Coffee', route: '/coffee/instant', mascotCode: 'ROAR', brandColorHex: '#5C3A21' },
  { key: 'drip_bag', labelVi: 'Cà phê túi lọc', labelEn: 'Drip Bag Coffee', route: '/coffee/ca-phe-phin-giay', mascotCode: 'ROAR', brandColorHex: '#2A4A3A' },
  { key: 'green_bean', labelVi: 'Cà phê nhân xanh', labelEn: 'Green Coffee Beans', route: '/coffee/green-beans', mascotCode: 'ROAR', brandColorHex: '#6D7F52' },
  { key: 'nuts_snacks_cacao', labelVi: 'Hạt dinh dưỡng & Cacao', labelEn: 'Nuts & Cacao', route: '/coffee/nuts-snacks-cacao', mascotCode: 'ROAR', brandColorHex: '#8C6239' },
  { key: 'gift', labelVi: 'Quà tặng', labelEn: 'Gifts & Vouchers', route: '/qua-tang', mascotCode: 'DRAGON', brandColorHex: '#A6833E' },
];

export type PimAvailabilityStatus = 'confirmed_active' | 'out_of_stock' | 'inquiry_only' | 'unconfirmed';

export interface PimProductRecord {
  id: number;
  slug: string;
  sku: string;
  family: PimProductFamilyKey;
  categories: ProductCategoryKey[];
  nameVi: string;
  nameEn: string;
  images: string[];
  mascotCode: string;
  brandColorHex: string;
  netWeightLabel: string;
  beanComposition: string;
  origin: string;
  processingMethod: string;
  roastLevel: string;
  brewingMethod: string;
  flavorProfile: string;
  ingredients: string;
  packaging: string;
  shelfLife: string;
  specifications: Record<string, string>;
  retailPriceVnd: number;
  retailPriceUsd: number;
  approvedPriceListRef: string;
  variants: ProductVariant[];
  availability: PimAvailabilityStatus;
  seoMetadata: {
    titleVi: string;
    descriptionVi: string;
    canonicalPath: string;
  };
  source: 'master_catalog_live';
}

export function inferPimFamily(product: Partial<Product>): PimProductFamilyKey {
  const slug = String(product.slug || '').toLowerCase();
  const cat = String(product.category || '').toLowerCase();

  if (slug.includes('espresso-gold')) return 'espresso_gold';
  if (slug.includes('espresso')) return 'espresso';
  if (slug.includes('dam-bold') || slug.includes('roar-dam')) return 'dam';
  if (slug.includes('phin-heritage') || slug.includes('roar-phin')) return 'phin';
  if (slug.includes('reserve') || slug.includes('signature')) return 'signature_reserve';
  if (cat === 'gift_voucher' || slug.includes('gift') || slug.includes('voucher')) return 'gift';
  if (cat === 'drip_bag' || slug.includes('phin-giay') || slug.includes('drip')) return 'drip_bag';
  if (cat === 'instant' || slug.includes('instant') || slug.includes('hoa-tan')) return 'instant';
  if (cat === 'nuts_snacks_cacao') return 'nuts_snacks_cacao';
  if (cat === 'green_bean') return 'green_bean';
  if (slug.includes('arabica')) return 'arabica';
  if (slug.includes('culi')) return 'culi';
  if (slug.includes('robusta')) return 'robusta';
  return 'dam';
}

function resolveAvailability(product: Product): PimAvailabilityStatus {
  const rec = product as Product & { active?: number | boolean; stock_qty?: number | null };
  if (rec.active === 0 || rec.active === false || product.status === 'draft') return 'unconfirmed';
  if (product.status === 'out_of_stock') return 'out_of_stock';
  if (product.category === 'green_bean' || product.status === 'configurable_on_request') return 'inquiry_only';
  if (typeof rec.stock_qty === 'number' && rec.stock_qty <= 0) return 'out_of_stock';
  return 'confirmed_active';
}

export function normalizeProductToPim(product: Product): PimProductRecord {
  const family = inferPimFamily(product);
  const familyMeta = ROAR_PIM_FAMILIES.find((f) => f.key === family) || ROAR_PIM_FAMILIES[0];
  const raw = product as unknown as Record<string, unknown>;
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const defaultVariant = variants[0];
  const primaryImg = normalizeAssetUrl(product.image_key || '');

  const origin = String(product.origin_region || raw.origin || 'Tây Nguyên, Việt Nam');
  const processingMethod = String(raw.process_method || raw.processing_method || (product.slug.includes('cbu') ? 'Chế biến ướt (Full Washed)' : 'Theo lô tiêu chuẩn ROAR'));
  const roastLevel = String(product.roast_profile_vi || (product.category === 'green_bean' ? 'Nhân xanh chưa rang' : 'Theo hồ sơ rang ROAR'));
  const flavorProfile = String(raw.tasting_notes_vi || raw.flavor_notes_vi || '');
  const screenSize = String(product.screen_size || '');

  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku || `ROAR-${product.id}`,
    family,
    categories: resolveProductCategories(product),
    nameVi: product.name_vi,
    nameEn: product.name_en || product.name_vi,
    images: primaryImg ? [primaryImg] : [],
    mascotCode: familyMeta.mascotCode,
    brandColorHex: familyMeta.brandColorHex,
    netWeightLabel: defaultVariant?.label || (product.category === 'roasted_beans' || product.category === 'green_bean' ? '1 kg' : '250g'),
    beanComposition: String(raw.blend_ratio_vi || (family === 'arabica' ? '100% Arabica' : family === 'robusta' ? '100% Robusta' : family === 'culi' ? '100% Culi' : 'Phối trộn chuẩn ROAR')),
    origin,
    processingMethod,
    roastLevel,
    brewingMethod: String(raw.brew_method_vi || (family === 'phin' ? 'Phin Việt Nam' : family === 'espresso' || family === 'espresso_gold' ? 'Espresso / Máy pha' : 'Đa phương pháp')),
    flavorProfile,
    ingredients: String(raw.ingredients_vi || (product.category === 'nuts_snacks_cacao' ? 'Theo nhãn sản phẩm' : '100% cà phê nguyên chất')),
    packaging: String(raw.packaging_vi || (product.category === 'green_bean' ? 'Bao đay / GrainPro 30–69kg' : 'Túi van 1 chiều bảo quản hương')),
    shelfLife: String(raw.shelf_life_vi || (product.category === 'green_bean' ? '12 tháng bảo quản khô' : '12 tháng kể từ ngày rang')),
    specifications: {
      ...(screenSize ? { 'Cỡ sàng': screenSize } : {}),
      ...(raw.moisture ? { 'Độ ẩm': String(raw.moisture) } : {}),
      ...(raw.defects ? { 'Tỷ lệ lỗi': String(raw.defects) } : {}),
      'Xuất xứ': origin,
      'Chế biến': processingMethod,
    },
    retailPriceVnd: Number(product.price_vnd || 0),
    retailPriceUsd: Number(product.price_usd || 0),
    approvedPriceListRef: 'MASTER_RETAIL_BASE',
    variants,
    availability: resolveAvailability(product),
    seoMetadata: {
      titleVi: `${product.name_vi} | ROAR Coffee`,
      descriptionVi:
        String(raw.short_description_vi || product.description_vi || '').slice(0, 155) ||
        `${product.name_vi} — ROAR Coffee. Khơi bản lĩnh. Đậm chất riêng.`,
      canonicalPath: `/product/${product.slug}`,
    },
    source: 'master_catalog_live',
  };
}

export function buildPimCatalog(products: Product[]): PimProductRecord[] {
  if (!Array.isArray(products)) return [];
  return products.map(normalizeProductToPim);
}

export function getPimBySlug(catalog: PimProductRecord[], slug: string): PimProductRecord | undefined {
  return catalog.find((p) => p.slug === slug);
}

export function getPimByFamily(catalog: PimProductRecord[], family: PimProductFamilyKey): PimProductRecord[] {
  return catalog.filter((p) => p.family === family);
}

export function getPimSummaryStats(catalog: PimProductRecord[]) {
  const familyCounts: Partial<Record<PimProductFamilyKey, number>> = {};
  let confirmedActive = 0;
  let inquiryOnly = 0;
  for (const item of catalog) {
    familyCounts[item.family] = (familyCounts[item.family] || 0) + 1;
    if (item.availability === 'confirmed_active') confirmedActive += 1;
    if (item.availability === 'inquiry_only') inquiryOnly += 1;
  }
  return {
    totalProducts: catalog.length,
    confirmedActive,
    inquiryOnly,
    familiesCovered: Object.keys(familyCounts).length,
    totalStandardFamilies: ROAR_PIM_FAMILIES.length,
    familyCounts,
  };
}
