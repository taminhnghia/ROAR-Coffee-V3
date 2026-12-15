/**
 * Canonical coffee product naming standardization:
 * Format: "<Tên loại cà phê> + <Tên sản phẩm>"
 * e.g. "Cà phê rang xay ROAR Đậm", "Cà phê hòa tan ROAR 3 in 1 hộp 10 gói x 17g"
 */

export interface StandardizedCoffeeName {
  vi: string;
  en: string;
}

export const STANDARD_COFFEE_NAMES: Record<string, StandardizedCoffeeName> = {
  // ─── Cà phê rang xay (roasted) ─────────────────────────────────────────────
  'robusta-house-blend': {
    vi: 'Cà phê rang xay ROAR Robusta House Blend',
    en: 'Roasted Coffee ROAR Robusta House Blend',
  },
  'arabica-selection': {
    vi: 'Cà phê rang xay ROAR Arabica Selection',
    en: 'Roasted Coffee ROAR Arabica Selection',
  },
  'signature-reserve': {
    vi: 'Cà phê rang xay ROAR Signature Reserve',
    en: 'Roasted Coffee ROAR Signature Reserve',
  },
  'roar-dam-bold': {
    vi: 'Cà phê rang xay ROAR Đậm',
    en: 'Roasted Coffee ROAR Bold (Đậm)',
  },
  'roar-phin-heritage': {
    vi: 'Cà phê rang xay ROAR Phin',
    en: 'Roasted Coffee ROAR Phin',
  },
  'roar-espresso': {
    vi: 'Cà phê rang xay ROAR Espresso',
    en: 'Roasted Coffee ROAR Espresso',
  },
  'roar-espresso-gold': {
    vi: 'Cà phê rang xay ROAR Espresso Gold',
    en: 'Roasted Coffee ROAR Espresso Gold',
  },
  'ca-phe-rang-xay-dam-500g': {
    vi: 'Cà phê rang xay ROAR Đậm gói 500g',
    en: 'Roasted Coffee ROAR Bold 500g Pack',
  },
  'ca-phe-rang-xay-hai-hoa-500g': {
    vi: 'Cà phê rang xay ROAR Hài Hòa gói 500g',
    en: 'Roasted Coffee ROAR Balanced 500g Pack',
  },
  'ca-phe-rang-xay-thom-500g': {
    vi: 'Cà phê rang xay ROAR Thơm gói 500g',
    en: 'Roasted Coffee ROAR Aromatic 500g Pack',
  },
  'ca-phe-rang-xay-espresso-500g': {
    vi: 'Cà phê rang xay ROAR Espresso gói 500g',
    en: 'Roasted Coffee ROAR Espresso 500g Pack',
  },
  'roar-soi-ben-bi': {
    vi: 'Cà phê rang xay ROAR Sói Bền Bỉ gói 500g',
    en: 'Roasted Coffee ROAR Steadfast Wolf 500g',
  },
  'roar-cu-meo-thanh-tao': {
    vi: 'Cà phê rang xay ROAR Cú Mèo Thanh Tao gói 500g',
    en: 'Roasted Coffee ROAR Scholar Owl 500g',
  },
  'roar-rong-thang-long': {
    vi: 'Cà phê rang xay ROAR Rồng Thăng Long gói 500g',
    en: 'Roasted Coffee ROAR Imperial Dragon 500g',
  },

  // ─── Cà phê hạt rang (roasted_beans) ──────────────────────────────────────
  'roasted-beans-robusta-s18': {
    vi: 'Cà phê hạt rang ROAR Robusta S18',
    en: 'Roasted Coffee Beans ROAR Robusta S18',
  },
  'roasted-beans-culi-s18': {
    vi: 'Cà phê hạt rang ROAR Culi S18',
    en: 'Roasted Coffee Beans ROAR Culi S18',
  },
  'roasted-beans-arabica-s18': {
    vi: 'Cà phê hạt rang ROAR Arabica S18',
    en: 'Roasted Coffee Beans ROAR Arabica S18',
  },
  'roasted-beans-arabica-s18-cbu': {
    vi: 'Cà phê hạt rang ROAR Arabica S18 CBU',
    en: 'Roasted Coffee Beans ROAR Arabica S18 CBU',
  },
  'roasted-beans-robusta-s18-cbu': {
    vi: 'Cà phê hạt rang ROAR Robusta S18 CBU',
    en: 'Roasted Coffee Beans ROAR Robusta S18 CBU',
  },
  'roasted-beans-robusta-s18-honey': {
    vi: 'Cà phê hạt rang ROAR Robusta S18 Honey',
    en: 'Roasted Coffee Beans ROAR Robusta S18 Honey',
  },
  'ca-phe-hat-arabica-200g': {
    vi: 'Cà phê hạt rang ROAR Arabica túi 200g',
    en: 'Roasted Coffee Beans ROAR Arabica 200g Pouch',
  },
  'ca-phe-hat-robusta-200g': {
    vi: 'Cà phê hạt rang ROAR Robusta túi 200g',
    en: 'Roasted Coffee Beans ROAR Robusta 200g Pouch',
  },
  'ca-phe-hat-culi-200g': {
    vi: 'Cà phê hạt rang ROAR Culi gói 200g',
    en: 'Roasted Coffee Beans ROAR Culi 200g Pack',
  },

  // ─── Cà phê hòa tan (instant) ─────────────────────────────────────────────
  'instant-silver-collection': {
    vi: 'Cà phê hòa tan ROAR Silver',
    en: 'Instant Coffee ROAR Silver Collection',
  },
  'instant-gold-collection': {
    vi: 'Cà phê hòa tan ROAR Gold',
    en: 'Instant Coffee ROAR Gold Collection',
  },
  'ca-phe-hoa-tan-3in1-hop-10-goi': {
    vi: 'Cà phê hòa tan ROAR 3 in 1 hộp 10 gói x 17g',
    en: 'Instant Coffee ROAR 3 in 1 Box 10 Sticks x 17g',
  },
  'ca-phe-hoa-tan-3in1-tui-45-goi': {
    vi: 'Cà phê hòa tan ROAR 3 in 1 túi 45 gói x 17g',
    en: 'Instant Coffee ROAR 3 in 1 Pouch 45 Sticks x 17g',
  },
  'ca-phe-muoi-hop-10-goi': {
    vi: 'Cà phê hòa tan ROAR Muối hộp 10 gói x 18g',
    en: 'Instant Coffee ROAR Salted Box 10 Sticks x 18g',
  },

  // ─── Cà phê phin giấy (drip_bag) ──────────────────────────────────────────
  'phin-giay-dam-vi': {
    vi: 'Cà phê phin giấy ROAR Đậm Vị',
    en: 'Drip Bag Coffee ROAR Đậm Vị',
  },
  'phin-giay-gu-viet': {
    vi: 'Cà phê phin giấy ROAR Gu Việt',
    en: 'Drip Bag Coffee ROAR Gu Việt',
  },
  'phin-giay-vi-thanh': {
    vi: 'Cà phê phin giấy ROAR Vị Thanh',
    en: 'Drip Bag Coffee ROAR Vị Thanh',
  },
};

const COFFEE_CATEGORY_PREFIXES: Record<string, { vi: string; en: string }> = {
  roasted: { vi: 'Cà phê rang xay', en: 'Roasted Coffee' },
  roasted_beans: { vi: 'Cà phê hạt rang', en: 'Roasted Coffee Beans' },
  instant: { vi: 'Cà phê hòa tan', en: 'Instant Coffee' },
  drip_bag: { vi: 'Cà phê phin giấy', en: 'Drip Bag Coffee' },
  green_bean: { vi: 'Cà phê nhân xanh', en: 'Green Coffee Beans' },
};

function stripLeadingPrefix(raw: string, patterns: RegExp[]): string {
  let out = raw.trim();
  for (const rx of patterns) {
    out = out.replace(rx, '').trim();
  }
  return out;
}

export function standardizeCoffeeProductName<
  T extends {
    slug?: string;
    category?: string;
    name_vi?: string;
    name_en?: string;
  }
>(product: T): T {
  if (!product || typeof product !== 'object') return product;
  const slug = String(product.slug || '').trim();
  const category = String(product.category || '').trim();

  if (slug && STANDARD_COFFEE_NAMES[slug]) {
    const mapped = STANDARD_COFFEE_NAMES[slug];
    return {
      ...product,
      name_vi: mapped.vi,
      name_en: mapped.en,
    };
  }

  const prefix = COFFEE_CATEGORY_PREFIXES[category];
  if (!prefix) return product;

  let nextVi = String(product.name_vi || '').trim();
  let nextEn = String(product.name_en || '').trim();

  if (category === 'green_bean') {
    if (nextVi) {
      const restVi = stripLeadingPrefix(nextVi, [
        /^cà\s+phê\s+nhân\s+xanh\s*/i,
        /^roar\s+(coffee\s+)?/i,
      ]);
      nextVi = `${prefix.vi} ROAR ${restVi}`.replace(/\s+/g, ' ').trim();
    }
    if (nextEn) {
      const restEn = stripLeadingPrefix(nextEn, [
        /^green\s+coffee\s+beans?\s*/i,
        /^green\s+coffee\s*/i,
        /^roar\s+(coffee\s+)?/i,
      ]);
      nextEn = `${prefix.en} ROAR ${restEn}`.replace(/\s+/g, ' ').trim();
    }
  } else {
    if (nextVi && !nextVi.toLowerCase().startsWith(prefix.vi.toLowerCase())) {
      const restVi = stripLeadingPrefix(nextVi, [
        /^cà\s+phê\s+(rang\s+xay|hạt\s+rang|hạt|hòa\s+tan|phin\s+giấy)\s*/i,
        /^roar\s+coffee\s*/i,
        /^roar\s*/i,
      ]);
      nextVi = `${prefix.vi} ROAR ${restVi}`.replace(/\s+/g, ' ').trim();
    }
    if (nextEn && !nextEn.toLowerCase().startsWith(prefix.en.toLowerCase())) {
      const restEn = stripLeadingPrefix(nextEn, [
        /^(roasted\s+coffee\s+beans|roasted\s+coffee|instant\s+coffee|drip\s+bag\s+coffee)\s*/i,
        /^roar\s+coffee\s*/i,
        /^roar\s*/i,
      ]);
      nextEn = `${prefix.en} ROAR ${restEn}`.replace(/\s+/g, ' ').trim();
    }
  }

  return {
    ...product,
    name_vi: nextVi || product.name_vi,
    name_en: nextEn || product.name_en,
  };
}
