import fs from 'fs';
import path from 'path';
import type { ErpProductMaster, ErpProductType, ErpStockLot } from '../../src/nexo-erp/types/erpTypes';

interface RawRoarVariant {
  sku: string;
  barcode: string;
  label: string;
  labelEn?: string;
  priceVnd: number;
  priceUsd?: number;
  stock: number;
}

interface RawRoarProduct {
  id: number;
  slug: string;
  sku: string;
  barcode: string;
  category: string;
  categoryVi: string;
  subCategory?: string;
  nameVi: string;
  nameEn?: string;
  priceVnd: number;
  priceUsd?: number;
  inventory?: number;
  status?: 'active' | 'configurable_on_request' | string;
  originRegion?: string;
  imageUrl?: string;
  variants: RawRoarVariant[];
}

interface RawRoarCatalogFile {
  schemaVersion: string;
  brand: string;
  gs1CompanyPrefix: string;
  exportedAt: string;
  summary?: {
    totalProducts: number;
    totalSkus: number;
    categoriesCount: number;
  };
  products: RawRoarProduct[];
}

const ROAR_CATALOG_JSON_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/ROAR-COFFEE-Catalog-AIStudio-893531280-20261214_814685dd.json'
);

let cachedRawCatalog: RawRoarCatalogFile | null = null;

function loadRawRoarCatalog(): RawRoarCatalogFile | null {
  if (cachedRawCatalog) return cachedRawCatalog;
  try {
    if (!fs.existsSync(ROAR_CATALOG_JSON_PATH)) return null;
    const raw = fs.readFileSync(ROAR_CATALOG_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as RawRoarCatalogFile;
    if (parsed && Array.isArray(parsed.products)) {
      cachedRawCatalog = parsed;
      return cachedRawCatalog;
    }
  } catch (err) {
    console.warn('Unable to load ROAR Coffee catalog JSON:', err);
  }
  return null;
}

function daysOffset(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
}

function sanitizeSlugId(sku: string): string {
  return sku
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

function inferUnitFromVariant(category: string, variantLabel: string, sku: string): string {
  const lbl = (variantLabel || '').toLowerCase();
  const code = (sku || '').toUpperCase();

  if (category === 'green_bean') {
    return 'kg';
  }
  if (code.endsWith('-EV') || lbl.includes('e-voucher')) {
    return 'mã';
  }
  if (code.endsWith('-CARD') || lbl.includes('thẻ cứng')) {
    return 'thẻ';
  }
  if (lbl.includes('combo') || lbl.startsWith('bộ ')) {
    return 'bộ';
  }
  if (lbl.includes('hộp')) return 'hộp';
  if (lbl.includes('túi') || lbl.includes('pouch') || lbl.includes('1kg')) return 'túi';
  if (lbl.includes('gói')) return 'gói';
  if (lbl.includes('hũ')) return 'hũ';
  if (lbl.includes('cối')) return 'cối';
  if (lbl.includes('lọ')) return 'lọ';
  if (lbl.includes('lon')) return 'lon';
  if (lbl.includes('chai')) return 'chai';
  if (lbl.includes('thùng')) return 'thùng';
  if (category === 'gift_voucher') return 'chiếc';
  if (lbl.includes('250g') || lbl.includes('500g') || lbl.includes('200g') || lbl.includes('100g')) {
    return 'gói';
  }
  return 'gói';
}

function resolveProductMeta(product: RawRoarProduct, variant: RawRoarVariant): {
  productType: ErpProductType;
  category: ErpProductMaster['category'];
  defaultVatPct: 0 | 5 | 8 | 10;
  shelfLifeDays: number;
  costRatio: number;
  vendor: string;
} {
  const cat = product.category;
  const skuUpper = (variant.sku || '').toUpperCase();

  if (cat === 'gift_voucher') {
    if (skuUpper.endsWith('-EV')) {
      return {
        productType: 'service',
        category: 'service_fee',
        defaultVatPct: 0,
        shelfLifeDays: 0,
        costRatio: 0.9,
        vendor: 'ROAR Coffee Vietnam — Gift & E-Voucher',
      };
    }
    if (skuUpper.endsWith('-CARD')) {
      return {
        productType: 'consumable',
        category: 'retail_goods',
        defaultVatPct: 8,
        shelfLifeDays: 0,
        costRatio: 0.88,
        vendor: 'ROAR Coffee Vietnam — Gift & E-Voucher',
      };
    }
    return {
      productType: 'consumable',
      category: 'retail_goods',
      defaultVatPct: 8,
      shelfLifeDays: 0,
      costRatio: 0.52,
      vendor: 'ROAR Coffee Vietnam — Merchandise',
    };
  }

  if (cat === 'green_bean') {
    return {
      productType: 'storable_lot',
      category: 'fmcg_dry',
      defaultVatPct: 5,
      shelfLifeDays: 730,
      costRatio: 0.8,
      vendor: 'ROAR Coffee Vietnam — Nông sản Nhân Xanh B2B',
    };
  }

  if (cat === 'pepper') {
    return {
      productType: 'storable_lot',
      category: 'fmcg_dry',
      defaultVatPct: 5,
      shelfLifeDays: 540,
      costRatio: 0.58,
      vendor: 'ROAR Coffee Vietnam — Nông sản Tây Nguyên',
    };
  }

  if (cat === 'nuts_snacks_cacao') {
    return {
      productType: 'storable_lot',
      category: 'fmcg_dry',
      defaultVatPct: 8,
      shelfLifeDays: 270,
      costRatio: 0.6,
      vendor: 'ROAR Coffee Vietnam — Thực phẩm & Cacao',
    };
  }

  if (cat === 'instant') {
    return {
      productType: 'storable_lot',
      category: 'fmcg_dry',
      defaultVatPct: 8,
      shelfLifeDays: 540,
      costRatio: 0.55,
      vendor: 'Xưởng Sản xuất ROAR Coffee Vietnam',
    };
  }

  if (cat === 'drip_bag') {
    return {
      productType: 'storable_lot',
      category: 'fmcg_dry',
      defaultVatPct: 8,
      shelfLifeDays: 365,
      costRatio: 0.56,
      vendor: 'Xưởng Rang Xay ROAR Coffee Vietnam',
    };
  }

  // roasted & roasted_beans
  return {
    productType: 'storable_lot',
    category: 'fmcg_dry',
    defaultVatPct: 8,
    shelfLifeDays: 365,
    costRatio: 0.58,
    vendor: 'Xưởng Rang Xay ROAR Coffee Vietnam',
  };
}

function buildDisplayName(product: RawRoarProduct, variant: RawRoarVariant): string {
  const baseName = (product.nameVi || '').trim();
  const varLabel = (variant.label || '').trim();
  if (!varLabel) return baseName;
  if (product.variants.length <= 1) {
    // Avoid duplicating size if already clearly present in product name
    const normalizedBase = baseName.toLowerCase().replace(/\s+/g, '');
    const normalizedVar = varLabel.toLowerCase().replace(/\s+/g, '');
    if (normalizedBase.includes(normalizedVar)) {
      return baseName;
    }
  }
  return `${baseName} — ${varLabel}`.slice(0, 160);
}

function roundTo500(vnd: number): number {
  if (vnd <= 0) return 0;
  return Math.max(1000, Math.round(vnd / 500) * 500);
}

export function buildRoarCoffeeProductCatalog(nowIso = new Date().toISOString()): ErpProductMaster[] {
  const raw = loadRawRoarCatalog();
  if (!raw) return [];

  const brand = raw.brand || 'ROAR Coffee Vietnam';
  const result: ErpProductMaster[] = [];
  const seenSkus = new Set<string>();

  for (const prod of raw.products) {
    const variants = Array.isArray(prod.variants) ? prod.variants : [];
    for (const variant of variants) {
      const sku = String(variant.sku || prod.sku || '').trim().toUpperCase();
      if (!sku || seenSkus.has(sku)) continue;
      seenSkus.add(sku);

      const meta = resolveProductMeta(prod, variant);
      const listPriceVnd = Math.max(0, Math.round(Number(variant.priceVnd ?? prod.priceVnd ?? 0)));
      const standardCostVnd = roundTo500(listPriceVnd * meta.costRatio);
      const unit = inferUnitFromVariant(prod.category, variant.label, sku);
      const stock = Math.max(0, Math.round(Number(variant.stock ?? 0)));
      const catalogStatus: 'active' | 'configurable_on_request' =
        prod.status === 'configurable_on_request' ? 'configurable_on_request' : 'active';

      // Keep minStockQty sensible so configurable_on_request green beans do not flood low-stock alerts
      let minStockQty = 0;
      if (meta.productType !== 'service' && catalogStatus === 'active' && stock > 0) {
        if (prod.category === 'green_bean') {
          minStockQty = Math.min(200, Math.max(50, Math.round(stock * 0.1)));
        } else {
          minStockQty = Math.min(30, Math.max(5, Math.round(stock * 0.15)));
        }
      }

      const descParts: string[] = [];
      if (prod.subCategory) descParts.push(prod.subCategory);
      if (prod.originRegion) descParts.push(`Xuất xứ: ${prod.originRegion}`);
      if (variant.priceUsd) descParts.push(`Giá xuất khẩu: $${variant.priceUsd}`);
      if (catalogStatus === 'configurable_on_request') descParts.push('Báo giá & đóng bao theo đơn B2B');

      result.push({
        id: `prod_roar_${sanitizeSlugId(sku)}`,
        sku,
        barcode: String(variant.barcode || prod.barcode || '').trim(),
        name: buildDisplayName(prod, variant),
        nameEn: prod.nameEn ? `${prod.nameEn}${variant.labelEn ? ` — ${variant.labelEn}` : ''}`.slice(0, 160) : undefined,
        brand,
        catalogGroup: prod.categoryVi || prod.category,
        catalogGroupKey: prod.category,
        subCategory: prod.subCategory || undefined,
        variantLabel: variant.label || undefined,
        originRegion: prod.originRegion || undefined,
        priceUsd: typeof variant.priceUsd === 'number' ? variant.priceUsd : prod.priceUsd,
        imageUrl: prod.imageUrl || undefined,
        catalogStatus,
        productType: meta.productType,
        category: meta.category,
        unit,
        standardCostVnd,
        baseListPriceVnd: listPriceVnd,
        defaultVatPct: meta.defaultVatPct,
        minStockQty,
        shelfLifeDays: meta.shelfLifeDays,
        trackLots: meta.productType === 'storable_lot',
        defaultVendor: meta.vendor,
        description: descParts.join(' · ').slice(0, 280) || undefined,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return result;
}

export function buildRoarCoffeeInitialLots(
  warehouseId = 'wh_dc_hcm',
  warehouseName = 'Kho Tổng Trung tâm (DC TP.HCM)',
  nowIso = new Date().toISOString()
): ErpStockLot[] {
  const raw = loadRawRoarCatalog();
  if (!raw) return [];

  const catalog = buildRoarCoffeeProductCatalog(nowIso);
  const prodBySku = new Map<string, ErpProductMaster>();
  for (const p of catalog) {
    prodBySku.set(p.sku.toUpperCase(), p);
  }

  const lots: ErpStockLot[] = [];
  const seenSkus = new Set<string>();
  const mfgDate = daysOffset(-15);

  for (const prod of raw.products) {
    for (const variant of prod.variants || []) {
      const sku = String(variant.sku || prod.sku || '').trim().toUpperCase();
      if (!sku || seenSkus.has(sku)) continue;
      const stock = Math.max(0, Math.round(Number(variant.stock ?? 0)));
      if (stock <= 0) continue;

      const master = prodBySku.get(sku);
      if (!master || master.productType === 'service') continue;
      seenSkus.add(sku);

      const lotCat: ErpStockLot['category'] =
        master.category === 'service_fee' ? 'retail_goods' : master.category;
      const shelfDays = master.shelfLifeDays > 0 ? master.shelfLifeDays : 730;
      const shortCode = sku.replace(/^RC-|^ROAR-/, '').replace(/[^A-Z0-9]/g, '').slice(0, 12);

      lots.push({
        id: `lot_roar_${sanitizeSlugId(sku)}`,
        sku: master.sku,
        productName: master.name,
        category: lotCat,
        unit: master.unit,
        warehouseId,
        warehouseName,
        lotNumber: `LOT-RC-${shortCode}`,
        mfgDate,
        expiryDate: daysOffset(shelfDays),
        nearExpiryDays: 30,
        openingQty: stock,
        qtyOnHand: stock,
        unitCostVnd: master.standardCostVnd,
        minStockQty: master.minStockQty,
        sourceRef: 'ROAR-CATALOG-2026',
        updatedAt: nowIso,
      });
    }
  }

  return lots;
}

/**
 * Ensures all 279 ROAR Coffee SKUs exist in productCatalog (idempotent merge).
 * Preserves existing user-added custom products and any manual price edits on existing ROAR SKUs unless forceRefresh=true.
 */
export function mergeRoarCoffeeCatalogIntoProducts(
  existingCatalog: ErpProductMaster[] | undefined,
  forceRefresh = false
): { catalog: ErpProductMaster[]; addedCount: number; updatedCount: number; totalRoarSkus: number } {
  const roarList = buildRoarCoffeeProductCatalog();
  if (roarList.length === 0) {
    return {
      catalog: existingCatalog || [],
      addedCount: 0,
      updatedCount: 0,
      totalRoarSkus: 0,
    };
  }

  const existing = Array.isArray(existingCatalog) ? existingCatalog : [];
  const existingBySku = new Map<string, ErpProductMaster>();
  for (const item of existing) {
    existingBySku.set(item.sku.toUpperCase(), item);
  }

  const roarSkuSet = new Set(roarList.map((p) => p.sku.toUpperCase()));
  let addedCount = 0;
  let updatedCount = 0;

  const mergedRoar: ErpProductMaster[] = roarList.map((roarProd) => {
    const prev = existingBySku.get(roarProd.sku.toUpperCase());
    if (!prev) {
      addedCount += 1;
      return roarProd;
    }
    if (forceRefresh) {
      updatedCount += 1;
      return {
        ...prev,
        ...roarProd,
        id: prev.id,
        createdAt: prev.createdAt || roarProd.createdAt,
        updatedAt: new Date().toISOString(),
      };
    }
    // Backfill newly introduced ROAR metadata fields without overriding user edits
    if (!prev.catalogGroup || !prev.brand) {
      updatedCount += 1;
      return {
        ...prev,
        brand: prev.brand || roarProd.brand,
        catalogGroup: prev.catalogGroup || roarProd.catalogGroup,
        catalogGroupKey: prev.catalogGroupKey || roarProd.catalogGroupKey,
        subCategory: prev.subCategory || roarProd.subCategory,
        variantLabel: prev.variantLabel || roarProd.variantLabel,
        originRegion: prev.originRegion || roarProd.originRegion,
        nameEn: prev.nameEn || roarProd.nameEn,
        priceUsd: prev.priceUsd ?? roarProd.priceUsd,
        imageUrl: prev.imageUrl || roarProd.imageUrl,
        catalogStatus: prev.catalogStatus || roarProd.catalogStatus,
      };
    }
    return prev;
  });

  // Preserve any custom/legacy non-ROAR SKUs after the ROAR Coffee catalog
  const customOthers = existing.filter((p) => !roarSkuSet.has(p.sku.toUpperCase()));

  return {
    catalog: [...mergedRoar, ...customOthers],
    addedCount,
    updatedCount,
    totalRoarSkus: roarList.length,
  };
}

/**
 * Ensures initial stock lots exist for ROAR Coffee SKUs that have stock > 0 and no existing lot yet.
 */
export function mergeRoarCoffeeLotsIntoStock(
  existingLots: ErpStockLot[] | undefined,
  warehouseId = 'wh_dc_hcm',
  warehouseName = 'Kho Tổng Trung tâm (DC TP.HCM)'
): { stockLots: ErpStockLot[]; addedCount: number } {
  const existing = Array.isArray(existingLots) ? existingLots : [];
  const existingSkus = new Set(existing.map((l) => l.sku.toUpperCase()));
  const roarLots = buildRoarCoffeeInitialLots(warehouseId, warehouseName);
  const missingLots = roarLots.filter((l) => !existingSkus.has(l.sku.toUpperCase()));
  if (missingLots.length === 0) {
    return { stockLots: existing, addedCount: 0 };
  }
  return {
    stockLots: [...existing, ...missingLots],
    addedCount: missingLots.length,
  };
}
