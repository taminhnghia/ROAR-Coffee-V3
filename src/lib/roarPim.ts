/**
 * ROAR DOS 4.0 RC2 — Unified Product Information Management (ROAR PIM — B01, B02, B03)
 *
 * Integrity upgrades over RC1:
 * - Uses `roarBrandMaster.ts` as single source of truth for mascots & brand colors.
 * - Fixes the 4 flagship roasted-ground mascot mappings (Đậm=TIGER, Phin=LION,
 *   Espresso=FOX, Espresso Gold=EAGLE) and stops auto-assigning unapproved mascots.
 * - Removes ALL dishonest commercial fallbacks (no default 250g / 1 kg / origin /
 *   "100% cà phê nguyên chất" / 12-month shelf life / auto-generated SKU /
 *   unclassified->dam / missing status->active / snapshot->master_catalog_live).
 * - Separates all 5 lifecycle & data-quality states explicitly.
 * - Provides `buildPimDataConflictReport()` for Master Data reconciliation.
 */

import type { Product, ProductVariant } from '../context/StoreContext';
import { resolveProductCategories, type ProductCategoryKey } from './productCategories';
import {
  getFlagshipBrandMapping,
  ROAR_BRAND_MASTER,
  type RoarMascotCode,
} from './roarBrandMaster';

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
  | 'gift'
  | 'unclassified';

export interface PimFamilyMeta {
  key: Exclude<PimProductFamilyKey, 'unclassified'>;
  labelVi: string;
  labelEn: string;
  route: string;
  mascotCode: RoarMascotCode | null;
  mascotStatus: 'verified' | 'pending_approval';
  packagingColorDirectionVi: string | null;
  brandColorHex: string | null;
  hexStatus: 'verified_ui_token' | 'needs_confirmation';
}

export const ROAR_PIM_FAMILIES: readonly PimFamilyMeta[] = [
  {
    key: 'dam',
    labelVi: 'Đậm',
    labelEn: 'Bold (Đậm)',
    route: '/product/roar-dam-bold',
    mascotCode: 'TIGER',
    mascotStatus: 'verified',
    packagingColorDirectionVi: 'Định hướng bao bì trắng',
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'phin',
    labelVi: 'Phin',
    labelEn: 'Phin Heritage',
    route: '/product/roar-phin-heritage',
    mascotCode: 'LION',
    mascotStatus: 'verified',
    packagingColorDirectionVi: 'Xanh lá',
    brandColorHex: '#00552B',
    hexStatus: 'verified_ui_token',
  },
  {
    key: 'espresso',
    labelVi: 'Espresso',
    labelEn: 'Espresso',
    route: '/product/roar-espresso',
    mascotCode: 'FOX',
    mascotStatus: 'verified',
    packagingColorDirectionVi: 'Nâu đỏ',
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'espresso_gold',
    labelVi: 'Espresso Gold',
    labelEn: 'Espresso Gold',
    route: '/product/roar-espresso-gold',
    mascotCode: 'EAGLE',
    mascotStatus: 'verified',
    packagingColorDirectionVi: 'Xanh navy',
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'robusta',
    labelVi: 'Robusta',
    labelEn: 'Robusta',
    route: '/coffee/roasted-beans',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'culi',
    labelVi: 'Culi',
    labelEn: 'Culi Peaberry',
    route: '/coffee/roasted-beans',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'arabica',
    labelVi: 'Arabica',
    labelEn: 'Arabica',
    route: '/coffee/roasted-beans',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'signature_reserve',
    labelVi: 'Signature Reserve',
    labelEn: 'Signature Reserve',
    route: '/signature-reserve',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'instant',
    labelVi: 'Cà phê hòa tan',
    labelEn: 'Instant Coffee',
    route: '/coffee/instant',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'drip_bag',
    labelVi: 'Cà phê túi lọc',
    labelEn: 'Drip Bag Coffee',
    route: '/coffee/ca-phe-phin-giay',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'green_bean',
    labelVi: 'Cà phê nhân xanh',
    labelEn: 'Green Coffee Beans',
    route: '/coffee/green-beans',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'nuts_snacks_cacao',
    labelVi: 'Hạt dinh dưỡng & Cacao',
    labelEn: 'Nuts & Cacao',
    route: '/coffee/nuts-snacks-cacao',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
  {
    key: 'gift',
    labelVi: 'Quà tặng',
    labelEn: 'Gifts & Vouchers',
    route: '/qua-tang',
    mascotCode: null,
    mascotStatus: 'pending_approval',
    packagingColorDirectionVi: null,
    brandColorHex: null,
    hexStatus: 'needs_confirmation',
  },
];

export type PimProductType =
  | 'roasted_pure'
  | 'roasted_butter_seasoned'
  | 'instant_pure'
  | 'instant_3in1'
  | 'drip_bag'
  | 'green_bean'
  | 'nuts_snacks_cacao'
  | 'gift'
  | 'other_unclassified';

export type PimAvailabilityStatus = 'confirmed_active' | 'out_of_stock' | 'inquiry_only' | 'unconfirmed';
export type PimActiveStatus = 'active' | 'draft' | 'inactive' | 'missing_status';
export type PimInventoryStatus = 'in_stock' | 'out_of_stock' | 'unknown_untracked';
export type PimCommercialStatus = 'sellable' | 'inquiry_only' | 'not_for_sale' | 'pending_approval';
export type PimDisplayStatus = 'visible' | 'hidden';
export type PimDataVerificationStatus = 'verified' | 'pending_approval' | 'missing_data' | 'unclassified';
export type PimDataSource = 'sqlite_master_live' | 'snapshot_unverified';

export interface PimProductRecord {
  id: number;
  slug: string;
  /** Real SKU from Master Data; null when missing (never fabricated). */
  sku: string | null;
  family: PimProductFamilyKey;
  productType: PimProductType;
  categories: ProductCategoryKey[];
  nameVi: string;
  nameEn: string | null;
  images: string[];
  mascotCode: RoarMascotCode | null;
  mascotStatus: 'verified' | 'pending_approval';
  packagingColorDirectionVi: string | null;
  brandColorHex: string | null;
  hexStatus: 'verified_ui_token' | 'needs_confirmation';
  netWeightLabel: string | null;
  beanComposition: string | null;
  origin: string | null;
  processingMethod: string | null;
  roastLevel: string | null;
  brewingMethod: string | null;
  flavorProfile: string | null;
  ingredients: string | null;
  packaging: string | null;
  shelfLife: string | null;
  specifications: Record<string, string>;
  retailPriceVnd: number | null;
  retailPriceUsd: number | null;
  approvedPriceListRef: string | null;
  variants: ProductVariant[];
  // 5 separated status dimensions (RC2 — B02)
  productActiveStatus: PimActiveStatus;
  inventoryAvailability: PimInventoryStatus;
  commercialAvailability: PimCommercialStatus;
  displayAvailability: PimDisplayStatus;
  dataVerificationStatus: PimDataVerificationStatus;
  /** Convenience summary preserved for backward compatibility */
  availability: PimAvailabilityStatus;
  missingFields: string[];
  seoMetadata: {
    titleVi: string;
    descriptionVi: string;
    canonicalPath: string;
  };
  source: PimDataSource;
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
  return 'unclassified';
}

export function inferProductType(product: Partial<Product>): PimProductType {
  const slug = String(product.slug || '').toLowerCase();
  const name = String(product.name_vi || '').toLowerCase();
  const cat = String(product.category || '').toLowerCase();

  if (cat === 'gift_voucher') return 'gift';
  if (cat === 'green_bean') return 'green_bean';
  if (cat === 'drip_bag' || slug.includes('drip') || slug.includes('phin-giay')) return 'drip_bag';
  if (cat === 'nuts_snacks_cacao') return 'nuts_snacks_cacao';
  if (cat === 'instant' || slug.includes('hoa-tan') || slug.includes('instant')) {
    return slug.includes('3in1') || name.includes('3in1') || name.includes('3 in 1') || name.includes('sữa')
      ? 'instant_3in1'
      : 'instant_pure';
  }
  if (cat === 'roasted' || cat === 'roasted_beans') {
    if (name.includes('tẩm bơ') || name.includes('bơ muối') || slug.includes('tam-bo')) {
      return 'roasted_butter_seasoned';
    }
    return 'roasted_pure';
  }
  return 'other_unclassified';
}

function cleanOptionalText(val: unknown): string | null {
  const s = String(val ?? '').trim();
  return s.length > 0 ? s : null;
}

function resolveProductStates(
  product: Product,
  family: PimProductFamilyKey,
  missingFields: string[]
): {
  productActiveStatus: PimActiveStatus;
  inventoryAvailability: PimInventoryStatus;
  commercialAvailability: PimCommercialStatus;
  displayAvailability: PimDisplayStatus;
  dataVerificationStatus: PimDataVerificationStatus;
  availability: PimAvailabilityStatus;
} {
  const rec = product as Product & { active?: number | boolean; stock_qty?: number | null };

  // 1. Product Active Status (never assume active when status is missing!)
  let productActiveStatus: PimActiveStatus = 'missing_status';
  if (rec.active === 0 || rec.active === false) {
    productActiveStatus = 'inactive';
  } else if (product.status === 'draft') {
    productActiveStatus = 'draft';
  } else if (product.status === 'active') {
    productActiveStatus = 'active';
  } else if (product.status === 'out_of_stock') {
    productActiveStatus = 'active';
  } else if (product.status === 'configurable_on_request') {
    productActiveStatus = 'active';
  }

  // 2. Inventory Availability
  let inventoryAvailability: PimInventoryStatus = 'unknown_untracked';
  if (product.status === 'out_of_stock' || (typeof rec.stock_qty === 'number' && rec.stock_qty <= 0)) {
    inventoryAvailability = 'out_of_stock';
  } else if (typeof rec.stock_qty === 'number' && rec.stock_qty > 0) {
    inventoryAvailability = 'in_stock';
  }

  // 3. Commercial Availability
  let commercialAvailability: PimCommercialStatus = 'pending_approval';
  if (productActiveStatus === 'inactive' || productActiveStatus === 'draft') {
    commercialAvailability = 'not_for_sale';
  } else if (product.category === 'green_bean' || product.status === 'configurable_on_request') {
    commercialAvailability = 'inquiry_only';
  } else if (productActiveStatus === 'active' && inventoryAvailability !== 'out_of_stock') {
    const hasPrice = Number(product.price_vnd || 0) > 0;
    commercialAvailability = hasPrice ? 'sellable' : 'pending_approval';
  } else if (inventoryAvailability === 'out_of_stock') {
    commercialAvailability = 'not_for_sale';
  }

  // 4. Display Availability
  const displayAvailability: PimDisplayStatus =
    productActiveStatus === 'inactive' || productActiveStatus === 'draft' ? 'hidden' : 'visible';

  // 5. Data Verification Status
  let dataVerificationStatus: PimDataVerificationStatus = 'verified';
  if (family === 'unclassified') {
    dataVerificationStatus = 'unclassified';
  } else if (productActiveStatus === 'missing_status' || missingFields.length > 0) {
    dataVerificationStatus = 'missing_data';
  } else if (commercialAvailability === 'pending_approval') {
    dataVerificationStatus = 'pending_approval';
  }

  // Convenience legacy field (never returns confirmed_active when missing status!)
  let availability: PimAvailabilityStatus = 'unconfirmed';
  if (inventoryAvailability === 'out_of_stock') availability = 'out_of_stock';
  else if (commercialAvailability === 'inquiry_only') availability = 'inquiry_only';
  else if (commercialAvailability === 'sellable') availability = 'confirmed_active';

  return {
    productActiveStatus,
    inventoryAvailability,
    commercialAvailability,
    displayAvailability,
    dataVerificationStatus,
    availability,
  };
}

export function normalizeProductToPim(
  product: Product,
  options?: { source?: PimDataSource }
): PimProductRecord {
  const family = inferPimFamily(product);
  const flagship = getFlagshipBrandMapping(family);
  const familyMeta = family !== 'unclassified' ? ROAR_PIM_FAMILIES.find((f) => f.key === family) || null : null;
  const raw = product as unknown as Record<string, unknown>;
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const defaultVariant = variants[0];
  const primaryImg = normalizeAssetUrl(product.image_key || '');

  const sku = cleanOptionalText(product.sku);
  const nameEn = cleanOptionalText(product.name_en);
  const netWeightLabel = cleanOptionalText(defaultVariant?.label || raw.net_weight_label);
  const beanComposition = cleanOptionalText(raw.blend_ratio_vi);
  const origin = cleanOptionalText(product.origin_region || raw.origin);
  const processingMethod = cleanOptionalText(raw.process_method || raw.processing_method);
  const roastLevel = cleanOptionalText(product.roast_profile_vi);
  const brewingMethod = cleanOptionalText(raw.brew_method_vi);
  const flavorProfile = cleanOptionalText(raw.tasting_notes_vi || raw.flavor_notes_vi);
  const ingredients = cleanOptionalText(raw.ingredients_vi);
  const packaging = cleanOptionalText(raw.packaging_vi);
  const shelfLife = cleanOptionalText(raw.shelf_life_vi);
  const screenSize = cleanOptionalText(product.screen_size);
  const priceVndNum = Number(product.price_vnd);
  const retailPriceVnd = Number.isFinite(priceVndNum) && priceVndNum > 0 ? priceVndNum : null;
  const priceUsdNum = Number(product.price_usd);
  const retailPriceUsd = Number.isFinite(priceUsdNum) && priceUsdNum > 0 ? priceUsdNum : null;

  const missingFields: string[] = [];
  if (!sku) missingFields.push('sku');
  if (!origin) missingFields.push('origin');
  if (!netWeightLabel) missingFields.push('netWeightLabel');
  if (!ingredients) missingFields.push('ingredients');
  if (!packaging) missingFields.push('packaging');
  if (!shelfLife) missingFields.push('shelfLife');
  if (retailPriceVnd === null) missingFields.push('retailPriceVnd');
  if (!primaryImg) missingFields.push('images');
  if (family === 'unclassified') missingFields.push('family');

  const states = resolveProductStates(product, family, missingFields);

  const specs: Record<string, string> = {};
  if (screenSize) specs['Cỡ sàng'] = screenSize;
  if (raw.moisture) specs['Độ ẩm'] = String(raw.moisture);
  if (raw.defects) specs['Tỷ lệ lỗi'] = String(raw.defects);
  if (origin) specs['Xuất xứ'] = origin;
  if (processingMethod) specs['Chế biến'] = processingMethod;

  const approvedPriceListRef = cleanOptionalText(raw.approved_price_list_ref);

  return {
    id: product.id,
    slug: product.slug,
    sku,
    family,
    productType: inferProductType(product),
    categories: resolveProductCategories(product),
    nameVi: product.name_vi,
    nameEn,
    images: primaryImg ? [primaryImg] : [],
    mascotCode: flagship ? flagship.mascotCode : null,
    mascotStatus: flagship ? flagship.approvalStatus : 'pending_approval',
    packagingColorDirectionVi: flagship ? flagship.packagingColorDirectionVi : null,
    brandColorHex: familyMeta?.brandColorHex ?? null,
    hexStatus: familyMeta?.hexStatus ?? 'needs_confirmation',
    netWeightLabel,
    beanComposition,
    origin,
    processingMethod,
    roastLevel,
    brewingMethod,
    flavorProfile,
    ingredients,
    packaging,
    shelfLife,
    specifications: specs,
    retailPriceVnd,
    retailPriceUsd,
    approvedPriceListRef,
    variants,
    ...states,
    missingFields,
    seoMetadata: {
      titleVi: `${product.name_vi} | ${ROAR_BRAND_MASTER.brandName}`,
      descriptionVi:
        cleanOptionalText(raw.short_description_vi || product.description_vi)?.slice(0, 155) ||
        `${product.name_vi} — ${ROAR_BRAND_MASTER.brandName}. ${ROAR_BRAND_MASTER.taglineVi}`,
      canonicalPath: `/product/${product.slug}`,
    },
    source: options?.source || 'snapshot_unverified',
  };
}

export function buildPimCatalog(
  products: Product[],
  options?: { source?: PimDataSource }
): PimProductRecord[] {
  if (!Array.isArray(products)) return [];
  return products.map((p) => normalizeProductToPim(p, options));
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
  let unclassifiedCount = 0;
  let missingDataCount = 0;
  let pendingMascotCount = 0;

  for (const item of catalog) {
    familyCounts[item.family] = (familyCounts[item.family] || 0) + 1;
    if (item.availability === 'confirmed_active') confirmedActive += 1;
    if (item.availability === 'inquiry_only') inquiryOnly += 1;
    if (item.family === 'unclassified') unclassifiedCount += 1;
    if (item.missingFields.length > 0) missingDataCount += 1;
    if (item.mascotStatus === 'pending_approval') pendingMascotCount += 1;
  }

  return {
    totalProducts: catalog.length,
    confirmedActive,
    inquiryOnly,
    unclassifiedCount,
    missingDataCount,
    pendingMascotCount,
    familiesCovered: Object.keys(familyCounts).filter((k) => k !== 'unclassified').length,
    totalStandardFamilies: ROAR_PIM_FAMILIES.length,
    familyCounts,
  };
}

export interface PimDataConflictItem {
  slug: string;
  sku: string | null;
  field: string;
  severity: 'high' | 'medium' | 'info';
  reasonVi: string;
}

export function buildPimDataConflictReport(catalog: PimProductRecord[]) {
  const conflicts: PimDataConflictItem[] = [];
  const skuSeen = new Map<string, string>();

  for (const p of catalog) {
    if (!p.sku) {
      conflicts.push({
        slug: p.slug,
        sku: null,
        field: 'sku',
        severity: 'high',
        reasonVi: 'Thiếu SKU chính thức trong Master Data (không tự sinh SKU giả).',
      });
    } else if (skuSeen.has(p.sku)) {
      conflicts.push({
        slug: p.slug,
        sku: p.sku,
        field: 'sku',
        severity: 'high',
        reasonVi: `Trùng SKU với sản phẩm ${skuSeen.get(p.sku)}.`,
      });
    } else {
      skuSeen.set(p.sku, p.slug);
    }

    if (p.family === 'unclassified') {
      conflicts.push({
        slug: p.slug,
        sku: p.sku,
        field: 'family',
        severity: 'medium',
        reasonVi: 'Nhóm sản phẩm chưa thuộc 13 nhóm PIM chuẩn (giữ nguyên Unclassified, không tự gán vào Đậm).',
      });
    }
    if (p.productActiveStatus === 'missing_status') {
      conflicts.push({
        slug: p.slug,
        sku: p.sku,
        field: 'status',
        severity: 'high',
        reasonVi: 'Thiếu trạng thái bán chính thức (không tự động đánh dấu đang bán).',
      });
    }
    if (p.retailPriceVnd === null) {
      conflicts.push({
        slug: p.slug,
        sku: p.sku,
        field: 'retailPriceVnd',
        severity: 'high',
        reasonVi: 'Thiếu đơn giá bán lẻ > 0 trong Master Data.',
      });
    }
    if (!p.origin) {
      conflicts.push({
        slug: p.slug,
        sku: p.sku,
        field: 'origin',
        severity: 'medium',
        reasonVi: 'Thiếu xuất xứ chính thức (không tự điền Tây Nguyên mặc định).',
      });
    }
    if (!p.ingredients || !p.shelfLife || !p.packaging) {
      conflicts.push({
        slug: p.slug,
        sku: p.sku,
        field: 'label_specs',
        severity: 'info',
        reasonVi: 'Thiếu thông tin nhãn bắt buộc (ingredients / shelfLife / packaging) — cần bổ sung từ bộ phận QA/Master Data.',
      });
    }
  }

  return {
    totalChecked: catalog.length,
    highCount: conflicts.filter((c) => c.severity === 'high').length,
    mediumCount: conflicts.filter((c) => c.severity === 'medium').length,
    infoCount: conflicts.filter((c) => c.severity === 'info').length,
    conflicts,
  };
}
