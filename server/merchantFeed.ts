import type Database from 'better-sqlite3';
import {
  getProductCategoryLabel,
  resolveProductCategories,
  type ProductCategoryKey,
} from '../src/lib/productCategories.ts';

interface ProductFeedRow {
  id: number;
  slug: string;
  sku: string | null;
  barcode: string | null;
  category: string;
  categories_json: string | null;
  name_vi: string;
  name_en: string | null;
  subtitle_vi: string | null;
  description_vi: string | null;
  price_vnd: number;
  price_usd: number;
  inventory: number;
  status: string;
  image_key: string | null;
  featured: number;
}

interface NormalizedFeedItem {
  id: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  availability: 'in_stock' | 'out_of_stock';
  condition: 'new';
  priceVnd: number;
  priceFormatted: string;
  brand: string;
  gtin: string;
  mpn: string;
  googleProductCategory: string;
  productType: string;
  customLabel0: string;
  customLabel1: string;
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsvCell(value: string): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function mapGoogleProductCategory(category: ProductCategoryKey | string): string {
  switch (category) {
    case 'pepper':
      return 'Food, Beverages & Tobacco > Food Items > Seasonings & Spices > Herbs & Spices';
    case 'nuts_snacks_cacao':
      return 'Food, Beverages & Tobacco > Food Items > Snack Foods > Nuts & Seeds';
    case 'gift_voucher':
      return 'Arts & Entertainment > Party & Celebration > Gift Giving > Gift Cards & Certificates';
    default:
      return 'Food, Beverages & Tobacco > Beverages > Coffee';
  }
}

function resolveFeedImageUrl(imageKey: string | null | undefined, cleanBase: string): string {
  const raw = String(imageKey || '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/assets/') || raw.startsWith('/uploads/')) {
    return `${cleanBase}${raw}`;
  }
  return `${cleanBase}/og-thumbnail.png`;
}

function cleanText(raw: string | null | undefined, maxLen: number): string {
  const normalized = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, Math.max(0, maxLen - 1)).trim()}…`;
}

function loadNormalizedFeedItems(db: Database.Database, baseUrl: string): NormalizedFeedItem[] {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const rows = db
    .prepare(
      `SELECT id, slug, sku, barcode, category, categories_json,
              name_vi, name_en, subtitle_vi, description_vi,
              price_vnd, price_usd, inventory, status, image_key, featured
       FROM products
       WHERE status != 'draft'
       ORDER BY featured DESC, id ASC`
    )
    .all() as ProductFeedRow[];

  const items: NormalizedFeedItem[] = [];
  for (const row of rows) {
    const rawVnd = Math.round(Number(row.price_vnd || 0));
    const fallbackVnd = row.price_usd > 0 ? Math.round(Number(row.price_usd) * 25500) : 0;
    const priceVnd = rawVnd > 0 ? rawVnd : fallbackVnd;
    if (priceVnd <= 0) continue;

    const categories = resolveProductCategories({
      slug: row.slug,
      category: row.category,
      categories_json: row.categories_json,
    });
    const primaryCat = categories[0] || row.category || 'roasted';
    const productType = categories
      .map((c) => getProductCategoryLabel(c, 'vi', false))
      .join(' | ');

    const barcodeClean = String(row.barcode || '').trim();
    const gtin = /^\d{8,14}$/.test(barcodeClean) ? barcodeClean : '';
    const descJoined = [row.subtitle_vi, row.description_vi]
      .filter((s) => Boolean(s && s.trim()))
      .join(' — ');
    const description = cleanText(
      descJoined || `${row.name_vi} — Cà phê rang mộc nguyên chất Tây Nguyên ROAR COFFEE®. Giao hàng toàn quốc.`,
      4500
    );

    items.push({
      id: String(row.sku || row.slug || row.id).trim(),
      title: cleanText(row.name_vi, 150),
      description,
      link: `${cleanBase}/product/${row.slug}`,
      imageLink: resolveFeedImageUrl(row.image_key, cleanBase),
      availability: row.status === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
      condition: 'new',
      priceVnd,
      priceFormatted: `${priceVnd} VND`,
      brand: 'ROAR COFFEE',
      gtin,
      mpn: String(row.sku || row.slug).trim(),
      googleProductCategory: mapGoogleProductCategory(primaryCat),
      productType: productType || 'Cà phê Rang xay',
      customLabel0: primaryCat,
      customLabel1: row.featured ? 'bestseller' : 'standard',
    });
  }

  return items;
}

/**
 * Generates Google Merchant Center / Google Shopping RSS 2.0 XML product feed.
 */
export function buildMerchantFeedXml(
  db: Database.Database,
  baseUrl: string
): { xml: string; count: number; updatedAt: string } {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const items = loadNormalizedFeedItems(db, cleanBase);
  const updatedAt = new Date().toISOString();

  const itemXmlBlocks = items.map((item) => {
    const lines = [
      '    <item>',
      `      <g:id>${escapeXml(item.id)}</g:id>`,
      `      <g:title>${escapeXml(item.title)}</g:title>`,
      `      <g:description>${escapeXml(item.description)}</g:description>`,
      `      <g:link>${escapeXml(item.link)}</g:link>`,
      `      <g:image_link>${escapeXml(item.imageLink)}</g:image_link>`,
      `      <g:availability>${item.availability}</g:availability>`,
      `      <g:condition>${item.condition}</g:condition>`,
      `      <g:price>${escapeXml(item.priceFormatted)}</g:price>`,
      `      <g:brand>${escapeXml(item.brand)}</g:brand>`,
      `      <g:mpn>${escapeXml(item.mpn)}</g:mpn>`,
      ...(item.gtin
        ? [`      <g:gtin>${escapeXml(item.gtin)}</g:gtin>`]
        : ['      <g:identifier_exists>no</g:identifier_exists>']),
      `      <g:google_product_category>${escapeXml(item.googleProductCategory)}</g:google_product_category>`,
      `      <g:product_type>${escapeXml(item.productType)}</g:product_type>`,
      `      <g:custom_label_0>${escapeXml(item.customLabel0)}</g:custom_label_0>`,
      `      <g:custom_label_1>${escapeXml(item.customLabel1)}</g:custom_label_1>`,
      '    </item>',
    ];
    return lines.join('\n');
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>ROAR COFFEE® Vietnam — Official Product Catalog Feed</title>',
    `    <link>${escapeXml(cleanBase)}</link>`,
    '    <description>Cà phê rang mộc Tây Nguyên, Cà phê Hạt rang S18, Phin giấy, Hòa tan, Hạt &amp; Cacao, Tiêu Đắk Lắk — ROAR COFFEE®</description>',
    ...itemXmlBlocks,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return { xml, count: items.length, updatedAt };
}

/**
 * Generates Meta (Facebook / Instagram) & TikTok Commerce Manager compatible CSV feed.
 */
export function buildMerchantFeedCsv(
  db: Database.Database,
  baseUrl: string
): { csv: string; count: number; updatedAt: string } {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const items = loadNormalizedFeedItems(db, cleanBase);
  const updatedAt = new Date().toISOString();

  const headers = [
    'id',
    'title',
    'description',
    'availability',
    'condition',
    'price',
    'link',
    'image_link',
    'brand',
    'google_product_category',
    'product_type',
    'gtin',
    'mpn',
    'custom_label_0',
    'custom_label_1',
  ];

  const rows = [
    headers.join(','),
    ...items.map((item) =>
      [
        item.id,
        item.title,
        item.description,
        item.availability === 'in_stock' ? 'in stock' : 'out of stock',
        item.condition,
        item.priceFormatted,
        item.link,
        item.imageLink,
        item.brand,
        item.googleProductCategory,
        item.productType,
        item.gtin,
        item.mpn,
        item.customLabel0,
        item.customLabel1,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return {
    csv: `\uFEFF${rows.join('\n')}\n`,
    count: items.length,
    updatedAt,
  };
}
