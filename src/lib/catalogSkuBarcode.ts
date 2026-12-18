import {
  buildGs1Ean13,
  GS1_COMPANY_PREFIX,
  isRoarGs1Ean13,
  isValidEan13,
} from './pricing.ts';

export type CatalogCategoryKey =
  | 'roasted'
  | 'roasted_beans'
  | 'drip_bag'
  | 'instant'
  | 'nuts_snacks_cacao'
  | 'pepper'
  | 'gift_voucher'
  | 'green_bean';

export interface Gs1CategoryRangeSpec {
  category: CatalogCategoryKey;
  order: number;
  start: number;
  end: number;
  labelVi: string;
  labelEn: string;
}

export const GS1_CATEGORY_RANGES: Gs1CategoryRangeSpec[] = [
  {
    category: 'roasted',
    order: 1,
    start: 1,
    end: 99,
    labelVi: 'Cà Phê Rang Xay',
    labelEn: 'Roasted Coffee',
  },
  {
    category: 'roasted_beans',
    order: 2,
    start: 101,
    end: 199,
    labelVi: 'Cà Phê Hạt Rang',
    labelEn: 'Roasted Coffee Beans',
  },
  {
    category: 'drip_bag',
    order: 3,
    start: 201,
    end: 249,
    labelVi: 'Cà Phê Phin Giấy',
    labelEn: 'Drip Bag Coffee',
  },
  {
    category: 'instant',
    order: 4,
    start: 251,
    end: 299,
    labelVi: 'Cà Phê Hòa Tan',
    labelEn: 'Instant Coffee',
  },
  {
    category: 'nuts_snacks_cacao',
    order: 5,
    start: 301,
    end: 499,
    labelVi: 'Hạt Dinh Dưỡng, Đồ Ăn Nhẹ & Cacao',
    labelEn: 'Nuts, Snacks & Cacao',
  },
  {
    category: 'pepper',
    order: 6,
    start: 501,
    end: 549,
    labelVi: 'Hồ Tiêu Tây Nguyên',
    labelEn: 'Highland Pepper',
  },
  {
    category: 'gift_voucher',
    order: 7,
    start: 551,
    end: 599,
    labelVi: 'Quà Tặng, E-Voucher & Phụ Kiện',
    labelEn: 'Gifts, E-Vouchers & Merch',
  },
  {
    category: 'green_bean',
    order: 8,
    start: 601,
    end: 799,
    labelVi: 'Cà Phê Nhân Xanh B2B',
    labelEn: 'B2B Green Coffee Beans',
  },
];

export const GS1_RESERVE_RANGE = {
  start: 801,
  end: 999,
  labelVi: 'Dự phòng sản phẩm mới (Tự sinh EAN-13)',
  labelEn: 'Reserve for Future Products',
};

export const GS1_CATEGORY_MAP: Record<string, Gs1CategoryRangeSpec> = Object.fromEntries(
  GS1_CATEGORY_RANGES.map((r) => [r.category, r])
);

export interface CatalogVariantLike {
  label?: string;
  labelEn?: string;
  sku?: string;
  barcode?: string;
  priceVnd?: number;
  priceUsd?: number;
  stock?: number;
  weightG?: number;
  weightGrams?: number;
  packCount?: number;
  status?: string;
  [key: string]: unknown;
}

export interface CatalogProductLike {
  id: number;
  slug: string;
  sku: string;
  barcode?: string;
  category: string;
  sub_category?: string;
  name_vi: string;
  name_en?: string;
  price_vnd?: number;
  price_usd?: number;
  inventory?: number;
  status?: string;
  origin_region?: string;
  variants?: CatalogVariantLike[];
  variants_json?: string;
  [key: string]: unknown;
}

export interface NormalizedVariantOutput extends CatalogVariantLike {
  label: string;
  sku: string;
  barcode: string;
  priceVnd: number;
  priceUsd: number;
}

export interface NormalizedProductOutput<T extends CatalogProductLike = CatalogProductLike> {
  original: T;
  id: number;
  slug: string;
  sku: string;
  barcode: string;
  category: string;
  sub_category: string;
  name_vi: string;
  name_en: string;
  price_vnd: number;
  price_usd: number;
  inventory: number;
  status: string;
  origin_region: string;
  variants: NormalizedVariantOutput[];
}

export interface CatalogExportSkuRow {
  stt: number;
  productId: number;
  category: string;
  categoryVi: string;
  subCategory: string;
  parentSku: string;
  variantSku: string;
  productNameVi: string;
  productNameEn: string;
  variantLabel: string;
  barcode: string;
  ean13Valid: string;
  priceVnd: number;
  priceUsd: number;
  inventory: number;
  originRegion: string;
  status: string;
  slug: string;
}

export interface CatalogExportParentRow {
  stt: number;
  productId: number;
  category: string;
  categoryVi: string;
  subCategory: string;
  parentSku: string;
  primaryBarcode: string;
  ean13Valid: string;
  productNameVi: string;
  productNameEn: string;
  variantCount: number;
  minPriceVnd: number;
  maxPriceVnd: number;
  priceRangeVnd: string;
  inventory: number;
  originRegion: string;
  status: string;
  slug: string;
}

export interface CatalogExportRangeSummaryRow {
  stt: number;
  categoryKey: string;
  categoryVi: string;
  gs1Prefix: string;
  seqRange: string;
  firstBarcode: string;
  lastBarcode: string;
  capacity: number;
  parentProductCount: number;
  skuVariantCount: number;
  usedFirstBarcode: string;
  usedLastBarcode: string;
  remainingCapacity: number;
}

export interface CatalogExportDataset {
  normalizedProducts: NormalizedProductOutput[];
  skuRows: CatalogExportSkuRow[];
  parentRows: CatalogExportParentRow[];
  rangeSummaryRows: CatalogExportRangeSummaryRow[];
  totalProducts: number;
  totalSkus: number;
}

export function parseVariantsFromProduct(product: CatalogProductLike): CatalogVariantLike[] {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    return product.variants.map((v) => ({ ...v }));
  }
  if (typeof product.variants_json === 'string' && product.variants_json.trim()) {
    try {
      const parsed = JSON.parse(product.variants_json);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((v: any) => ({ ...v }));
      }
    } catch {
      // fall through
    }
  }
  return [
    {
      label: 'Tiêu chuẩn',
      labelEn: 'Standard',
      priceVnd: Number(product.price_vnd || 0),
      priceUsd: Number(product.price_usd || 0),
      stock: Number(product.inventory || 0),
    },
  ];
}

function stripVietnameseAccents(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function sanitizeSkuToken(raw: string): string {
  return stripVietnameseAccents(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Generates a deterministic, meaningful uppercase ASCII SKU suffix for a variant label.
 */
export function deriveVariantSkuSuffix(label: string, variantIndex: number, category = ''): string {
  const raw = String(label || '').trim();
  const norm = stripVietnameseAccents(raw).toLowerCase();

  // 1. B2B Green Bean packaging formats
  if (/1[,.]?000\s*kg|big\s*bag/.test(norm)) return '-BIGBAG-1000KG';
  if (/sample\s*1\s*kg|mau\s*1\s*kg/.test(norm)) return '-SMP-1KG';
  const bagKgMatch = norm.match(/\b(30|60|69)\s*kg\b/);
  if (bagKgMatch && (category === 'green_bean' || /bag|jute|export/.test(norm))) {
    return `-BAG-${bagKgMatch[1]}KG`;
  }

  // 2. Roasted Beans 5-tier kg pricing ranges
  if (/100\s*kg|>=?\s*100|≥\s*100/.test(norm) && !/1[,.]?000/.test(norm)) return '-100KG';
  if (/50\s*[–-]\s*99\s*kg/.test(norm)) return '-50-99KG';
  if (/20\s*[–-]\s*49\s*kg/.test(norm)) return '-20-49KG';
  if (/5\s*[–-]\s*19\s*kg/.test(norm)) return '-5-19KG';
  if (/^1\s*kg$/.test(norm)) return '-1KG';

  // 3. Gift Vouchers & Merchandise
  if (/e-?voucher/.test(norm)) return '-EV';
  if (/the\s*cung/.test(norm)) return '-CARD';
  if (/khac\s*ten|engrav/.test(norm)) return '-ENGRAVED';
  if (/combo\s*qua\s*tang/.test(norm)) return '-COMBO';
  if (/bo\s*2\s*ly|hop\s*qua\s*doi/.test(norm)) return '-DUO';
  if (/ly\s*su\s*don|ban\s*le/.test(norm)) return '-SINGLE';
  if (/bo\s*phin/.test(norm)) return '-SET';
  if (/phin\s*tieu\s*chuan|binh\s*giu\s*nhiet/.test(norm)) return '-STD';

  // 4. Instant coffee sachets: e.g. "Hộp 10 gói × 18g (180g)"
  const sachetMatch = norm.match(/(\d+)\s*goi\s*[x×]\s*(\d+)\s*g/);
  if (sachetMatch) {
    return `-${sachetMatch[1]}X${sachetMatch[2]}G`;
  }

  // 5. Roasted coffee packs & grinds
  if (/corporate\s*gift\s*set.*2\s*[x×]\s*250g/.test(norm)) return '-GIFT-2X250G';
  if (/250\s*g/.test(norm)) {
    if (/signature\s*tin/.test(norm)) return '-250G-TIN';
    if (/phin/.test(norm)) return '-250G-PHIN';
    if (/espresso/.test(norm)) return '-250G-ESP';
    if (/filter|pour/.test(norm)) return '-250G-FLT';
    if (/whole\s*bean|hat/.test(norm)) return '-250G-WB';
    return '-250G';
  }
  if (/500\s*g/.test(norm)) {
    if (/obsidian|gift\s*box/.test(norm)) return '-500G-BOX';
    if (/phin/.test(norm)) return '-500G-PHIN';
    if (/espresso/.test(norm)) return '-500G-ESP';
    if (/pour|cold\s*brew|filter/.test(norm)) return '-500G-FLT';
    if (/whole\s*bean|hat/.test(norm)) return '-500G-WB';
    return '-500G';
  }
  if (/1\s*kg/.test(norm)) {
    if (/horeca/.test(norm)) return '-1KG-HRC';
    if (/barista/.test(norm)) return '-1KG-BRS';
    return '-1KG';
  }

  // 6. Generic gram / ml / pack fallback
  const weightMatch = norm.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/);
  if (weightMatch) {
    const unit = weightMatch[2].toUpperCase();
    const num = weightMatch[1].replace(/\./g, 'P');
    return `-${num}${unit}`;
  }

  const slugToken = sanitizeSkuToken(raw).slice(0, 14);
  if (slugToken) return `-${slugToken}`;
  return `-V${variantIndex + 1}`;
}

function getCategorySortOrder(category: string): number {
  return GS1_CATEGORY_MAP[category]?.order ?? 99;
}

/**
 * Deterministically normalizes all variant SKUs & GS1 Vietnam EAN-13 barcodes (`893531280xxxx`)
 * across the entire catalog sorted by (8-category order, id ASC), guaranteeing 0 duplicate SKUs and 0 duplicate Barcodes.
 */
export function normalizeCatalogSkuAndBarcodes<T extends CatalogProductLike>(
  products: T[]
): {
  normalizedProducts: NormalizedProductOutput<T>[];
  skuRows: CatalogExportSkuRow[];
  parentRows: CatalogExportParentRow[];
  rangeSummaryRows: CatalogExportRangeSummaryRow[];
} {
  const sorted = [...products].sort((a, b) => {
    const catDiff = getCategorySortOrder(a.category) - getCategorySortOrder(b.category);
    if (catDiff !== 0) return catDiff;
    return Number(a.id || 0) - Number(b.id || 0);
  });

  const categoryCursors = new Map<string, number>();
  for (const spec of GS1_CATEGORY_RANGES) {
    categoryCursors.set(spec.category, spec.start);
  }
  let reserveCursor = GS1_RESERVE_RANGE.start;

  const usedBarcodes = new Set<string>();
  const usedVariantSkus = new Set<string>();

  const allocateNextBarcode = (category: string): string => {
    const spec = GS1_CATEGORY_MAP[category];
    if (spec) {
      let cur = categoryCursors.get(spec.category) ?? spec.start;
      while (cur <= spec.end) {
        const candidate = buildGs1Ean13(cur);
        cur += 1;
        if (!usedBarcodes.has(candidate)) {
          categoryCursors.set(spec.category, cur);
          usedBarcodes.add(candidate);
          return candidate;
        }
      }
      categoryCursors.set(spec.category, cur);
    }

    // Spillover / unknown category uses reserve range 801–999
    while (reserveCursor <= GS1_RESERVE_RANGE.end) {
      const candidate = buildGs1Ean13(reserveCursor);
      reserveCursor += 1;
      if (!usedBarcodes.has(candidate)) {
        usedBarcodes.add(candidate);
        return candidate;
      }
    }

    // Emergency scan across any unused sequence 001..999 (should never happen with <999 SKUs)
    for (let seq = 1; seq <= 999; seq += 1) {
      const candidate = buildGs1Ean13(seq);
      if (!usedBarcodes.has(candidate)) {
        usedBarcodes.add(candidate);
        return candidate;
      }
    }
    throw new Error('GS1 barcode capacity (999) exhausted for prefix 893531280');
  };

  const reserveUniqueVariantSku = (desiredSku: string): string => {
    const base = sanitizeSkuToken(desiredSku) || 'ROAR-SKU';
    if (!usedVariantSkus.has(base)) {
      usedVariantSkus.add(base);
      return base;
    }
    let idx = 2;
    while (usedVariantSkus.has(`${base}-V${idx}`)) {
      idx += 1;
    }
    const unique = `${base}-V${idx}`;
    usedVariantSkus.add(unique);
    return unique;
  };

  const normalizedProducts: NormalizedProductOutput<T>[] = [];
  const skuRows: CatalogExportSkuRow[] = [];
  const parentRows: CatalogExportParentRow[] = [];

  for (const prod of sorted) {
    const rawVariants = parseVariantsFromProduct(prod);
    const parentSku = sanitizeSkuToken(prod.sku || `ROAR-P${prod.id}`);
    const catSpec = GS1_CATEGORY_MAP[prod.category];
    const catLabelVi = catSpec?.labelVi || prod.category;

    const normalizedVariants: NormalizedVariantOutput[] = rawVariants.map((rawVar, vIdx) => {
      const label = String(rawVar.label || 'Tiêu chuẩn').trim();
      const existingSku = String(rawVar.sku || '').trim();
      let desiredSku: string;
      if (existingSku) {
        desiredSku = existingSku;
      } else if (rawVariants.length === 1) {
        desiredSku = parentSku;
      } else {
        desiredSku = `${parentSku}${deriveVariantSkuSuffix(label, vIdx, prod.category)}`;
      }
      const finalSku = reserveUniqueVariantSku(desiredSku);
      const barcode = allocateNextBarcode(prod.category);
      const priceVnd = Number(rawVar.priceVnd ?? prod.price_vnd ?? 0);
      const priceUsd = Number(rawVar.priceUsd ?? prod.price_usd ?? 0);

      return {
        ...rawVar,
        label,
        sku: finalSku,
        barcode,
        priceVnd,
        priceUsd,
      };
    });

    const primaryBarcode = normalizedVariants[0]?.barcode || allocateNextBarcode(prod.category);

    const normalizedProd: NormalizedProductOutput<T> = {
      original: prod,
      id: Number(prod.id),
      slug: String(prod.slug || ''),
      sku: parentSku,
      barcode: primaryBarcode,
      category: String(prod.category || ''),
      sub_category: String(prod.sub_category || ''),
      name_vi: String(prod.name_vi || ''),
      name_en: String(prod.name_en || prod.name_vi || ''),
      price_vnd: Number(prod.price_vnd || normalizedVariants[0]?.priceVnd || 0),
      price_usd: Number(prod.price_usd || normalizedVariants[0]?.priceUsd || 0),
      inventory: Number(prod.inventory ?? 0),
      status: String(prod.status || 'active'),
      origin_region: String(prod.origin_region || ''),
      variants: normalizedVariants,
    };
    normalizedProducts.push(normalizedProd);

    const varPrices = normalizedVariants
      .map((v) => Number(v.priceVnd || 0))
      .filter((n) => Number.isFinite(n) && n >= 0);
    const minPriceVnd = varPrices.length ? Math.min(...varPrices) : normalizedProd.price_vnd;
    const maxPriceVnd = varPrices.length ? Math.max(...varPrices) : normalizedProd.price_vnd;
    const priceRangeVnd =
      minPriceVnd === maxPriceVnd
        ? `${minPriceVnd.toLocaleString('vi-VN')} ₫`
        : `${minPriceVnd.toLocaleString('vi-VN')} – ${maxPriceVnd.toLocaleString('vi-VN')} ₫`;

    parentRows.push({
      stt: parentRows.length + 1,
      productId: normalizedProd.id,
      category: normalizedProd.category,
      categoryVi: catLabelVi,
      subCategory: normalizedProd.sub_category,
      parentSku: normalizedProd.sku,
      primaryBarcode,
      ean13Valid: isRoarGs1Ean13(primaryBarcode) ? 'Hợp lệ (GS1 VN)' : 'Không hợp lệ',
      productNameVi: normalizedProd.name_vi,
      productNameEn: normalizedProd.name_en,
      variantCount: normalizedVariants.length,
      minPriceVnd,
      maxPriceVnd,
      priceRangeVnd,
      inventory: normalizedProd.inventory,
      originRegion: normalizedProd.origin_region,
      status: normalizedProd.status,
      slug: normalizedProd.slug,
    });

    for (const v of normalizedVariants) {
      const varStock =
        typeof v.stock === 'number' && Number.isFinite(v.stock) ? v.stock : normalizedProd.inventory;
      skuRows.push({
        stt: skuRows.length + 1,
        productId: normalizedProd.id,
        category: normalizedProd.category,
        categoryVi: catLabelVi,
        subCategory: normalizedProd.sub_category,
        parentSku: normalizedProd.sku,
        variantSku: v.sku,
        productNameVi: normalizedProd.name_vi,
        productNameEn: normalizedProd.name_en,
        variantLabel: v.label,
        barcode: v.barcode,
        ean13Valid: isRoarGs1Ean13(v.barcode) ? 'Hợp lệ (GS1 VN)' : 'Không hợp lệ',
        priceVnd: v.priceVnd,
        priceUsd: v.priceUsd,
        inventory: varStock,
        originRegion: normalizedProd.origin_region,
        status: String(v.status || normalizedProd.status || 'active'),
        slug: normalizedProd.slug,
      });
    }
  }

  const rangeSummaryRows = buildRangeSummaryRows(normalizedProducts, skuRows);
  return { normalizedProducts, skuRows, parentRows, rangeSummaryRows };
}

function buildRangeSummaryRows(
  products: NormalizedProductOutput[],
  skuRows: CatalogExportSkuRow[]
): CatalogExportRangeSummaryRow[] {
  const rows: CatalogExportRangeSummaryRow[] = GS1_CATEGORY_RANGES.map((spec, idx) => {
    const catProds = products.filter((p) => p.category === spec.category);
    const catSkus = skuRows.filter((r) => r.category === spec.category);
    const capacity = spec.end - spec.start + 1;
    return {
      stt: idx + 1,
      categoryKey: spec.category,
      categoryVi: spec.labelVi,
      gs1Prefix: GS1_COMPANY_PREFIX,
      seqRange: `${String(spec.start).padStart(3, '0')}–${String(spec.end).padStart(3, '0')}`,
      firstBarcode: buildGs1Ean13(spec.start),
      lastBarcode: buildGs1Ean13(spec.end),
      capacity,
      parentProductCount: catProds.length,
      skuVariantCount: catSkus.length,
      usedFirstBarcode: catSkus[0]?.barcode || '—',
      usedLastBarcode: catSkus[catSkus.length - 1]?.barcode || '—',
      remainingCapacity: Math.max(0, capacity - catSkus.length),
    };
  });

  // Reserve range row
  const reserveCapacity = GS1_RESERVE_RANGE.end - GS1_RESERVE_RANGE.start + 1;
  const reserveSkus = skuRows.filter((r) => {
    const seq = Number(r.barcode.slice(9, 12));
    return seq >= GS1_RESERVE_RANGE.start && seq <= GS1_RESERVE_RANGE.end;
  });
  rows.push({
    stt: rows.length + 1,
    categoryKey: 'reserve',
    categoryVi: GS1_RESERVE_RANGE.labelVi,
    gs1Prefix: GS1_COMPANY_PREFIX,
    seqRange: `${GS1_RESERVE_RANGE.start}–${GS1_RESERVE_RANGE.end}`,
    firstBarcode: buildGs1Ean13(GS1_RESERVE_RANGE.start),
    lastBarcode: buildGs1Ean13(GS1_RESERVE_RANGE.end),
    capacity: reserveCapacity,
    parentProductCount: 0,
    skuVariantCount: reserveSkus.length,
    usedFirstBarcode: reserveSkus[0]?.barcode || '—',
    usedLastBarcode: reserveSkus[reserveSkus.length - 1]?.barcode || '—',
    remainingCapacity: Math.max(0, reserveCapacity - reserveSkus.length),
  });

  return rows;
}

/**
 * Builds an export dataset from the full catalog, optionally filtering by selected product IDs.
 * IMPORTANT: Always normalizes on the full catalog FIRST so every exported SKU preserves its exact original
 * GS1 barcode `893531280xxxx` without renumbering!
 */
export function buildCatalogExportDataset<T extends CatalogProductLike>(
  allProducts: T[],
  selectedProductIds?: Set<number> | number[] | null
): CatalogExportDataset {
  const full = normalizeCatalogSkuAndBarcodes(allProducts);
  const idSet =
    selectedProductIds instanceof Set
      ? selectedProductIds
      : Array.isArray(selectedProductIds)
        ? new Set(selectedProductIds)
        : null;

  if (!idSet || idSet.size === 0) {
    return {
      normalizedProducts: full.normalizedProducts,
      skuRows: full.skuRows,
      parentRows: full.parentRows,
      rangeSummaryRows: full.rangeSummaryRows,
      totalProducts: full.normalizedProducts.length,
      totalSkus: full.skuRows.length,
    };
  }

  const filteredNormalized = full.normalizedProducts.filter((p) => idSet.has(p.id));
  const filteredSkuRows = full.skuRows
    .filter((r) => idSet.has(r.productId))
    .map((r, idx) => ({ ...r, stt: idx + 1 }));
  const filteredParentRows = full.parentRows
    .filter((r) => idSet.has(r.productId))
    .map((r, idx) => ({ ...r, stt: idx + 1 }));
  const filteredRangeRows = buildRangeSummaryRows(filteredNormalized, filteredSkuRows);

  return {
    normalizedProducts: filteredNormalized,
    skuRows: filteredSkuRows,
    parentRows: filteredParentRows,
    rangeSummaryRows: filteredRangeRows,
    totalProducts: filteredNormalized.length,
    totalSkus: filteredSkuRows.length,
  };
}

/**
 * Enforces Excel text format (`t: 's'`, `z: '@'`) on specific 0-based columns so 13-digit EAN-13 barcodes
 * and SKU codes NEVER get converted to scientific notation (e.g. `8.93531E+12`).
 */
function enforceTextColumns(ws: any, xlsx: any, textColIndices: number[], totalRowCount: number): void {
  for (let r = 1; r <= totalRowCount; r += 1) {
    for (const c of textColIndices) {
      const addr = xlsx.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (!cell) continue;
      cell.t = 's';
      cell.v = String(cell.v ?? '');
      cell.z = '@';
    }
  }
}

/**
 * Builds the official 3-sheet ROAR COFFEE GS1 SKU & Barcode Excel Workbook:
 * 1. ToanBo_SKU_Barcode
 * 2. SanPham_Cha
 * 3. QuyUoc_DaiMa_GS1
 */
export function buildCatalogExcelWorkbook(dataset: CatalogExportDataset, xlsx: any): any {
  const wb = xlsx.utils.book_new();

  // Sheet 1: ToanBo_SKU_Barcode
  const sheet1Header = [
    'STT',
    'Danh mục',
    'Phân loại phụ',
    'Mã SKU Cha',
    'Mã SKU Biến Thể',
    'Tên Sản Phẩm (VI)',
    'Tên Sản Phẩm (EN)',
    'Quy Cách / Biến Thể',
    'Barcode EAN-13 (GS1 VN)',
    'Trạng Thái EAN-13',
    'Giá Bán (VND)',
    'Giá Bán (USD)',
    'Tồn Kho',
    'Vùng Nguyên Liệu',
    'Trạng Thái SP',
    'Slug URL',
  ];
  const sheet1Data = [
    sheet1Header,
    ...dataset.skuRows.map((r) => [
      r.stt,
      r.categoryVi,
      r.subCategory,
      r.parentSku,
      r.variantSku,
      r.productNameVi,
      r.productNameEn,
      r.variantLabel,
      r.barcode,
      r.ean13Valid,
      r.priceVnd,
      r.priceUsd,
      r.inventory,
      r.originRegion,
      r.status,
      r.slug,
    ]),
  ];
  const ws1 = xlsx.utils.aoa_to_sheet(sheet1Data);
  enforceTextColumns(ws1, xlsx, [3, 4, 8], dataset.skuRows.length);
  ws1['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 20 },
    { wch: 20 },
    { wch: 28 },
    { wch: 36 },
    { wch: 34 },
    { wch: 32 },
    { wch: 20 },
    { wch: 18 },
    { wch: 15 },
    { wch: 13 },
    { wch: 10 },
    { wch: 26 },
    { wch: 16 },
    { wch: 32 },
  ];
  xlsx.utils.book_append_sheet(wb, ws1, 'ToanBo_SKU_Barcode');

  // Sheet 2: SanPham_Cha
  const sheet2Header = [
    'STT',
    'ID SP',
    'Danh mục',
    'Phân loại phụ',
    'Mã SKU Cha',
    'Barcode Chính (EAN-13)',
    'Trạng Thái EAN-13',
    'Tên Sản Phẩm (VI)',
    'Tên Sản Phẩm (EN)',
    'Số SKU Biến Thể',
    'Giá Thấp Nhất (VND)',
    'Giá Cao Nhất (VND)',
    'Khoảng Giá (VND)',
    'Tồn Kho',
    'Vùng Nguyên Liệu',
    'Trạng Thái SP',
    'Slug URL',
  ];
  const sheet2Data = [
    sheet2Header,
    ...dataset.parentRows.map((r) => [
      r.stt,
      r.productId,
      r.categoryVi,
      r.subCategory,
      r.parentSku,
      r.primaryBarcode,
      r.ean13Valid,
      r.productNameVi,
      r.productNameEn,
      r.variantCount,
      r.minPriceVnd,
      r.maxPriceVnd,
      r.priceRangeVnd,
      r.inventory,
      r.originRegion,
      r.status,
      r.slug,
    ]),
  ];
  const ws2 = xlsx.utils.aoa_to_sheet(sheet2Data);
  enforceTextColumns(ws2, xlsx, [4, 5], dataset.parentRows.length);
  ws2['!cols'] = [
    { wch: 6 },
    { wch: 8 },
    { wch: 28 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
    { wch: 36 },
    { wch: 34 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 24 },
    { wch: 10 },
    { wch: 26 },
    { wch: 16 },
    { wch: 32 },
  ];
  xlsx.utils.book_append_sheet(wb, ws2, 'SanPham_Cha');

  // Sheet 3: QuyUoc_DaiMa_GS1
  const sheet3Header = [
    'STT',
    'Mã Danh Mục',
    'Tên Danh Mục',
    'Tiền Tố GS1 VN',
    'Dải Số Thứ Tự',
    'Barcode Bắt Đầu',
    'Barcode Kết Thúc',
    'Sức Chứa Dải',
    'Số SP Cha',
    'Số SKU Biến Thể',
    'Barcode Thực Tế Đầu',
    'Barcode Thực Tế Cuối',
    'Còn Trống',
  ];
  const totalCap = dataset.rangeSummaryRows.reduce((s, r) => s + r.capacity, 0);
  const totalParents = dataset.rangeSummaryRows.reduce((s, r) => s + r.parentProductCount, 0);
  const totalSkus = dataset.rangeSummaryRows.reduce((s, r) => s + r.skuVariantCount, 0);
  const totalRem = dataset.rangeSummaryRows.reduce((s, r) => s + r.remainingCapacity, 0);

  const sheet3Data = [
    sheet3Header,
    ...dataset.rangeSummaryRows.map((r) => [
      r.stt,
      r.categoryKey,
      r.categoryVi,
      r.gs1Prefix,
      r.seqRange,
      r.firstBarcode,
      r.lastBarcode,
      r.capacity,
      r.parentProductCount,
      r.skuVariantCount,
      r.usedFirstBarcode,
      r.usedLastBarcode,
      r.remainingCapacity,
    ]),
    [
      '',
      'TONG_CONG',
      'TỔNG CỘNG TOÀN HỆ THỐNG',
      GS1_COMPANY_PREFIX,
      '001–999',
      buildGs1Ean13(1),
      buildGs1Ean13(999),
      totalCap,
      totalParents,
      totalSkus,
      dataset.skuRows[0]?.barcode || '—',
      dataset.skuRows[dataset.skuRows.length - 1]?.barcode || '—',
      totalRem,
    ],
  ];
  const ws3 = xlsx.utils.aoa_to_sheet(sheet3Data);
  enforceTextColumns(ws3, xlsx, [3, 4, 5, 6, 10, 11], dataset.rangeSummaryRows.length + 1);
  ws3['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 36 },
    { wch: 15 },
    { wch: 14 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
    { wch: 12 },
  ];
  xlsx.utils.book_append_sheet(wb, ws3, 'QuyUoc_DaiMa_GS1');

  return wb;
}

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Builds a UTF-8 with BOM CSV string for `ToanBo_SKU_Barcode`.
 */
export function buildCatalogCsvString(dataset: CatalogExportDataset): string {
  const headers = [
    'STT',
    'Danh mục',
    'Phân loại phụ',
    'Mã SKU Cha',
    'Mã SKU Biến Thể',
    'Tên Sản Phẩm (VI)',
    'Tên Sản Phẩm (EN)',
    'Quy Cách / Biến Thể',
    'Barcode EAN-13 (GS1 VN)',
    'Trạng Thái EAN-13',
    'Giá Bán (VND)',
    'Giá Bán (USD)',
    'Tồn Kho',
    'Vùng Nguyên Liệu',
    'Trạng Thái SP',
    'Slug URL',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...dataset.skuRows.map((r) =>
      [
        r.stt,
        r.categoryVi,
        r.subCategory,
        r.parentSku,
        r.variantSku,
        r.productNameVi,
        r.productNameEn,
        r.variantLabel,
        r.barcode,
        r.ean13Valid,
        r.priceVnd,
        r.priceUsd,
        r.inventory,
        r.originRegion,
        r.status,
        r.slug,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function validateNormalizedCatalog(dataset: CatalogExportDataset): {
  ok: boolean;
  totalProducts: number;
  totalSkus: number;
  invalidBarcodes: string[];
  duplicateSkus: string[];
  duplicateBarcodes: string[];
} {
  const invalidBarcodes: string[] = [];
  const seenSkus = new Set<string>();
  const duplicateSkus: string[] = [];
  const seenBarcodes = new Set<string>();
  const duplicateBarcodes: string[] = [];

  for (const row of dataset.skuRows) {
    if (!isRoarGs1Ean13(row.barcode) || !isValidEan13(row.barcode)) {
      invalidBarcodes.push(`${row.variantSku}:${row.barcode}`);
    }
    if (seenSkus.has(row.variantSku)) {
      duplicateSkus.push(row.variantSku);
    }
    seenSkus.add(row.variantSku);
    if (seenBarcodes.has(row.barcode)) {
      duplicateBarcodes.push(row.barcode);
    }
    seenBarcodes.add(row.barcode);
  }

  return {
    ok:
      invalidBarcodes.length === 0 &&
      duplicateSkus.length === 0 &&
      duplicateBarcodes.length === 0,
    totalProducts: dataset.totalProducts,
    totalSkus: dataset.totalSkus,
    invalidBarcodes,
    duplicateSkus,
    duplicateBarcodes,
  };
}

export interface AiStudioCatalogExportOptions {
  detailLevel?: 'compact' | 'full';
  baseOrigin?: string;
  targetAppNote?: string;
  embedData?: boolean;
  attachedFilename?: string;
}

function resolveAbsoluteImageUrl(rawKey: unknown, baseOrigin?: string): string {
  const raw = String(rawKey || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  const normalizedPath = raw.startsWith('/') ? raw : `/${raw}`;
  const origin = (baseOrigin || '').replace(/\/+$/, '');
  return origin ? `${origin}${normalizedPath}` : normalizedPath;
}

/**
 * Builds a clean, deterministic JSON catalog payload specifically structured for importing
 * ROAR Coffee products into another Google AI Studio app (POS, ERP, Inventory, Storefront, CRM).
 */
export function buildCatalogAiStudioJsonObject(
  dataset: CatalogExportDataset,
  options: AiStudioCatalogExportOptions = {}
) {
  const detailLevel = options.detailLevel || 'compact';
  const baseOrigin =
    options.baseOrigin ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');

  const categoriesUsed = Array.from(new Set(dataset.normalizedProducts.map((p) => p.category))).map(
    (catKey) => {
      const spec = GS1_CATEGORY_MAP[catKey];
      return {
        key: catKey,
        labelVi: spec?.labelVi || catKey,
        labelEn: spec?.labelEn || catKey,
      };
    }
  );

  const products = dataset.normalizedProducts.map((p) => {
    const orig = (p.original || {}) as Record<string, unknown>;
    const catSpec = GS1_CATEGORY_MAP[p.category];
    const imageUrl = resolveAbsoluteImageUrl(orig.image_key || orig.imageUrl || orig.image, baseOrigin);

    const baseItem: Record<string, unknown> = {
      id: p.id,
      slug: p.slug,
      sku: p.sku,
      barcode: p.barcode,
      category: p.category,
      categoryVi: catSpec?.labelVi || p.category,
      subCategory: p.sub_category || '',
      nameVi: p.name_vi,
      nameEn: p.name_en,
      priceVnd: p.price_vnd,
      priceUsd: p.price_usd,
      inventory: p.inventory,
      status: p.status,
      originRegion: p.origin_region || '',
      imageUrl,
      variants: p.variants.map((v) => ({
        sku: v.sku,
        barcode: v.barcode,
        label: v.label,
        labelEn: String(v.labelEn || v.label || ''),
        priceVnd: Number(v.priceVnd || 0),
        priceUsd: Number(v.priceUsd || 0),
        stock:
          typeof v.stock === 'number' && Number.isFinite(v.stock) ? v.stock : p.inventory,
      })),
    };

    if (detailLevel === 'full') {
      baseItem.roastLevel = String(orig.roast_level || '');
      baseItem.tastingNotesVi = String(orig.tasting_notes_vi || '');
      baseItem.tastingNotesEn = String(orig.tasting_notes_en || '');
      baseItem.descriptionVi = String(orig.description_vi || '').slice(0, 600);
      baseItem.descriptionEn = String(orig.description_en || '').slice(0, 600);
      baseItem.featured = Boolean(orig.featured || orig.is_featured);
    }

    return baseItem;
  });

  return {
    schemaVersion: 'roar-coffee-catalog-v2',
    brand: 'ROAR Coffee Vietnam',
    gs1CompanyPrefix: GS1_COMPANY_PREFIX,
    exportedAt: new Date().toISOString(),
    summary: {
      totalProducts: dataset.totalProducts,
      totalSkus: dataset.totalSkus,
      categoriesCount: categoriesUsed.length,
    },
    categories: categoriesUsed,
    products,
  };
}

export function buildCatalogAiStudioJsonString(
  dataset: CatalogExportDataset,
  options: AiStudioCatalogExportOptions = {}
): string {
  return JSON.stringify(buildCatalogAiStudioJsonObject(dataset, options), null, 2);
}

/**
 * Generates a copy-pasteable Vietnamese instruction prompt engineered specifically for Google AI Studio
 * so another AI Studio app can ingest 100% of ROAR Coffee's products, variant SKUs, prices & GS1 barcodes
 * without truncation, hallucination, or renumbering.
 */
export function buildCatalogAiStudioPrompt(
  dataset: CatalogExportDataset,
  options: AiStudioCatalogExportOptions = {}
): string {
  const embedData = options.embedData !== false;
  const attachedFilename = options.attachedFilename || 'ROAR-COFFEE-Catalog-AIStudio.json';
  const targetNote = options.targetAppNote?.trim();

  const headerLines = [
    `# YÊU CẦU NHẬP TOÀN BỘ DANH MỤC SẢN PHẨM ROAR COFFEE (${dataset.totalProducts} SP · ${dataset.totalSkus} SKU CHUẨN GS1)`,
    '',
    'Hãy đọc kỹ dữ liệu danh mục sản phẩm chính thức của **ROAR Coffee Vietnam** và nhập (seed / upsert) **ĐẦY ĐỦ 100%** vào cơ sở dữ liệu / danh sách sản phẩm của phần mềm hiện tại.',
    targetNote ? `\n**Ngữ cảnh phần mềm đích:** ${targetNote}` : '',
    '',
    '## Quy tắc bắt buộc (KHÔNG ĐƯỢC VI PHẠM):',
    `1. **Không cắt bớt hoặc rút gọn dữ liệu**: Phải nhập đủ tất cả **${dataset.totalProducts} sản phẩm cha** và toàn bộ **${dataset.totalSkus} biến thể SKU** (tuyệt đối không dùng \`// ... các sản phẩm khác\`).`,
    `2. **Giữ nguyên 100% mã SKU & Barcode GS1 EAN-13** (\`${GS1_COMPANY_PREFIX}xxxx\`): Không tự đổi số thứ tự, không chuyển barcode sang dạng số khoa học, luôn lưu barcode kiểu \`string\` (13 ký tự).`,
    '3. **Ánh xạ thông minh theo schema sẵn có của app đích**:',
    '   - Nếu app đích quản lý theo **Sản phẩm cha + Biến thể (`variants[]`)**: map trực tiếp mảng `products` kèm `variants`.',
    '   - Nếu app đích quản lý dạng **Bảng phẳng mỗi dòng 1 SKU** (như POS / Kho / Nhập xuất tồn): tách mỗi phần tử trong `variants[]` thành 1 bản ghi SKU riêng với tên `${nameVi} - ${variant.label}`, mã `variant.sku`, mã vạch `variant.barcode`, giá `variant.priceVnd`, tồn kho `variant.stock`.',
    '4. **Upsert chống trùng lặp**: Dùng `sku` (hoặc `barcode`) làm khóa duy nhất — nếu SKU đã tồn tại thì cập nhật giá/tồn kho/tên thay vì tạo bản ghi trùng.',
    '5. **Đơn vị tiền tệ**: `priceVnd` là số nguyên VNĐ (ví dụ `185000` = 185.000₫), `priceUsd` là USD.',
    '6. **Sau khi nhập xong**: Nếu phần mềm dùng Firestore/SQL/localStorage, hãy tạo sẵn một nút hoặc hàm `seedRoarCatalog()` (hoặc import trực tiếp file dữ liệu nguồn vào mã nguồn) để đảm bảo mở app lên là thấy đủ ngay toàn bộ sản phẩm ROAR Coffee, rồi kiểm tra build không lỗi.',
    '',
  ].filter(Boolean);

  if (!embedData) {
    headerLines.push(
      `## Nguồn dữ liệu đính kèm:`,
      `Tôi đã đính kèm file **\`${attachedFilename}\`** ngay trong tin nhắn này. Hãy đọc toàn bộ file đó và thực hiện nhập đủ **${dataset.totalProducts} sản phẩm (${dataset.totalSkus} SKU)** theo đúng 6 quy tắc trên.`
    );
    return headerLines.join('\n');
  }

  const jsonPayload = buildCatalogAiStudioJsonString(dataset, options);
  headerLines.push('## Dữ liệu sản phẩm ROAR Coffee (JSON chuẩn):', '```json', jsonPayload, '```');
  return headerLines.join('\n');
}

