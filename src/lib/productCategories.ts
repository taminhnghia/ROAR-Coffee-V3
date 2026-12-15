export type ProductCategoryKey =
  | 'roasted'
  | 'roasted_beans'
  | 'drip_bag'
  | 'green_bean'
  | 'instant'
  | 'pepper'
  | 'nuts_snacks_cacao'
  | 'gift_voucher';

export interface ProductCategoryOption {
  key: ProductCategoryKey;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  route: string;
}

export const ALL_PRODUCT_CATEGORY_OPTIONS: ProductCategoryOption[] = [
  {
    key: 'roasted',
    labelVi: 'Cà phê Rang xay',
    labelEn: 'Roasted Ground Coffee',
    shortVi: 'Rang xay',
    shortEn: 'Roasted',
    route: '/coffee/roasted',
  },
  {
    key: 'roasted_beans',
    labelVi: 'Cà phê Hạt rang',
    labelEn: 'Whole Roasted Beans',
    shortVi: 'Hạt rang',
    shortEn: 'Whole Beans',
    route: '/coffee/roasted-beans',
  },
  {
    key: 'drip_bag',
    labelVi: 'Cà phê Phin giấy',
    labelEn: 'Drip Bag Coffee',
    shortVi: 'Phin giấy',
    shortEn: 'Drip Bag',
    route: '/coffee/ca-phe-phin-giay',
  },
  {
    key: 'instant',
    labelVi: 'Cà phê Hòa tan',
    labelEn: 'Instant Coffee',
    shortVi: 'Hòa tan',
    shortEn: 'Instant',
    route: '/coffee/instant',
  },
  {
    key: 'nuts_snacks_cacao',
    labelVi: 'Hạt, Đồ ăn nhẹ & Cacao',
    labelEn: 'Nuts, Snacks & Cacao',
    shortVi: 'Hạt & Cacao',
    shortEn: 'Nuts & Cacao',
    route: '/coffee/nuts-snacks-cacao',
  },
  {
    key: 'pepper',
    labelVi: 'Tiêu Tây Nguyên',
    labelEn: 'Highland Pepper',
    shortVi: 'Tiêu Tây Nguyên',
    shortEn: 'Pepper',
    route: '/coffee/pepper',
  },
  {
    key: 'green_bean',
    labelVi: 'Cà phê Nhân xanh B2B',
    labelEn: 'Green Coffee Beans B2B',
    shortVi: 'Nhân xanh',
    shortEn: 'Green Beans',
    route: '/coffee/green-beans',
  },
  {
    key: 'gift_voucher',
    labelVi: 'Gift Voucher & Quà tặng',
    labelEn: 'Gift Voucher & Merchandise',
    shortVi: 'Gift & Merch',
    shortEn: 'Gifts & Merch',
    route: '/shop?category=gift_voucher',
  },
];

export const VALID_PRODUCT_CATEGORIES = new Set<ProductCategoryKey>(
  ALL_PRODUCT_CATEGORY_OPTIONS.map((o) => o.key)
);

/**
 * Default dual/multi-category assignments for products sold across multiple lines
 * (e.g., ROAR Espresso & ROAR Espresso Gold sold as both Roasted Ground & Whole Roasted Beans).
 */
export const DEFAULT_MULTI_CATEGORY_SLUGS: Record<string, ProductCategoryKey[]> = {
  'roar-espresso': ['roasted', 'roasted_beans'],
  'roar-espresso-gold': ['roasted', 'roasted_beans'],
  'ca-phe-rang-xay-espresso-500g': ['roasted', 'roasted_beans'],
};

export function normalizeProductCategoryKey(raw: unknown): ProductCategoryKey | null {
  const s = String(raw || '').trim();
  if (s === 'ca-phe-phin-giay' || s === 'drip-bag') return 'drip_bag';
  if (s === 'hat-do-an-nhe-cacao' || s === 'nuts-snacks-cacao') return 'nuts_snacks_cacao';
  if (VALID_PRODUCT_CATEGORIES.has(s as ProductCategoryKey)) {
    return s as ProductCategoryKey;
  }
  return null;
}

export function parseRawCategories(raw: unknown): ProductCategoryKey[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = raw.split(',').map((s) => s.trim());
    }
  }
  const out: ProductCategoryKey[] = [];
  for (const item of list) {
    const key = normalizeProductCategoryKey(item);
    if (key && !out.includes(key)) {
      out.push(key);
    }
  }
  return out;
}

/**
 * Resolves the complete, deduplicated list of categories a product belongs to.
 * Always keeps primary `category` first; falls back to `DEFAULT_MULTI_CATEGORY_SLUGS`
 * only when no explicit `categories` / `categories_json` has been persisted yet.
 */
export function resolveProductCategories(input: {
  slug?: string;
  category?: string;
  categories?: unknown;
  categories_json?: unknown;
}): ProductCategoryKey[] {
  const primary = normalizeProductCategoryKey(input.category);
  const explicit =
    input.categories !== undefined && input.categories !== null
      ? parseRawCategories(input.categories)
      : parseRawCategories(input.categories_json);

  const out: ProductCategoryKey[] = [];
  if (primary) out.push(primary);

  if (explicit.length > 0) {
    for (const c of explicit) {
      if (!out.includes(c)) out.push(c);
    }
  } else if (input.slug && DEFAULT_MULTI_CATEGORY_SLUGS[input.slug]) {
    for (const c of DEFAULT_MULTI_CATEGORY_SLUGS[input.slug]) {
      if (!out.includes(c)) out.push(c);
    }
  }

  return out;
}

export function productHasCategory(
  product: {
    slug?: string;
    category?: string;
    categories?: unknown;
    categories_json?: unknown;
  } | null | undefined,
  target: string
): boolean {
  if (!product) return false;
  const normalizedTarget = normalizeProductCategoryKey(target);
  if (!normalizedTarget) return false;
  return resolveProductCategories(product).includes(normalizedTarget);
}

export function getProductCategoryMeta(key: string): ProductCategoryOption | undefined {
  const norm = normalizeProductCategoryKey(key);
  if (!norm) return undefined;
  return ALL_PRODUCT_CATEGORY_OPTIONS.find((o) => o.key === norm);
}

export function getProductCategoryLabel(
  key: string,
  lang: 'vi' | 'en' = 'vi',
  short = false
): string {
  const meta = getProductCategoryMeta(key);
  if (!meta) return key;
  if (short) return lang === 'en' ? meta.shortEn : meta.shortVi;
  return lang === 'en' ? meta.labelEn : meta.labelVi;
}
