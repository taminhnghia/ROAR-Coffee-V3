import type { CartItem, Product } from '../context/StoreContext';

/* ============================================================================
 * 1. TASTE DNA (Shared between Account, ShopPage & ProductDetailPage)
 * ============================================================================ */
export interface TasteDnaProfile {
  brewMethod: 'phin' | 'espresso' | 'pourover' | 'coldbrew' | 'dripbag';
  grindDefault: 'whole_bean' | 'phin' | 'espresso' | 'pourover';
  roastProfile: 'bold_robusta' | 'balanced_blend' | 'bright_arabica';
  updatedAt?: string;
}

export const DEFAULT_TASTE_DNA: TasteDnaProfile = {
  brewMethod: 'phin',
  grindDefault: 'phin',
  roastProfile: 'bold_robusta',
};

function tasteStorageKey(userId?: number | null): string {
  return userId ? `roar_taste_dna_u_${userId}` : 'roar_taste_dna_guest';
}

export function readTasteDna(userId?: number | null): TasteDnaProfile | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw =
      window.localStorage.getItem(tasteStorageKey(userId)) ||
      window.localStorage.getItem('roar_taste_dna_latest');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return { ...DEFAULT_TASTE_DNA, ...parsed };
  } catch {
    return null;
  }
}

export function saveTasteDna(userId: number | null | undefined, dna: TasteDnaProfile): TasteDnaProfile {
  const stamped: TasteDnaProfile = { ...dna, updatedAt: new Date().toISOString() };
  try {
    if (typeof window !== 'undefined') {
      const json = JSON.stringify(stamped);
      window.localStorage.setItem(tasteStorageKey(userId), json);
      window.localStorage.setItem('roar_taste_dna_latest', json);
      window.dispatchEvent(new CustomEvent('roar:taste-dna-updated', { detail: stamped }));
    }
  } catch {
    // ignore storage errors
  }
  return stamped;
}

/** Find the best matching variant index on a product based on the user's saved grindDefault */
export function matchVariantIndexByTasteDna(
  variants: Array<{ label: string }> | undefined,
  dna: TasteDnaProfile | null
): number {
  if (!dna || !Array.isArray(variants) || variants.length <= 1) return -1;
  const keywordsByGrind: Record<TasteDnaProfile['grindDefault'], string[]> = {
    whole_bean: ['nguyên hạt', 'hạt nguyên chất', 'whole bean', 'nguyên chất'],
    phin: ['phin', 'pha phin'],
    espresso: ['espresso', 'pha máy', 'mịn'],
    pourover: ['pour', 'v60', 'filter', 'giấy lọc'],
  };
  const keys = keywordsByGrind[dna.grindDefault] || [];
  return variants.findIndex((v) => {
    const lbl = String(v.label || '').toLowerCase();
    return keys.some((kw) => lbl.includes(kw));
  });
}

/** Check whether a product matches the user's saved Taste DNA profile */
export function isProductTasteMatch(product: Product, dna: TasteDnaProfile | null): boolean {
  if (!dna) return false;
  if (
    product.category === 'pepper' ||
    product.category === 'green_bean' ||
    product.sub_category === 'Gift Voucher' ||
    product.slug.startsWith('gift-voucher-')
  ) {
    return false;
  }
  if (dna.brewMethod === 'dripbag' && product.category === 'drip_bag') return true;
  const text = `${product.name_vi} ${product.name_en} ${product.coffee_type || ''} ${product.tasting_notes_vi || ''} ${product.roast_profile_vi || ''}`.toLowerCase();
  if (dna.roastProfile === 'bright_arabica') {
    return text.includes('arabica') || text.includes('cầu đất') || text.includes('cau dat') || text.includes('hoa');
  }
  if (dna.roastProfile === 'balanced_blend') {
    return text.includes('blend') || text.includes('reserve') || text.includes('culi') || text.includes('espresso') || text.includes('cân bằng');
  }
  // bold_robusta
  return text.includes('robusta') || text.includes('đậm') || text.includes('sư tử') || text.includes('phin') || text.includes('house');
}

/* ============================================================================
 * 2. SAVED COMPANY VAT INVOICE PROFILE (Account <-> Checkout Auto-fill)
 * ============================================================================ */
export interface SavedVatProfile {
  companyName: string;
  taxId: string;
  companyAddress: string;
  invoiceEmail: string;
  updatedAt?: string;
}

function vatStorageKey(userId?: number | null): string {
  return userId ? `roar_vat_profile_u_${userId}` : 'roar_vat_profile_guest';
}

export function readSavedVatProfile(userId?: number | null): SavedVatProfile | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw =
      window.localStorage.getItem(vatStorageKey(userId)) ||
      window.localStorage.getItem('roar_vat_profile_guest');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.companyName && !parsed.taxId && !parsed.companyAddress) return null;
    return {
      companyName: String(parsed.companyName || ''),
      taxId: String(parsed.taxId || ''),
      companyAddress: String(parsed.companyAddress || ''),
      invoiceEmail: String(parsed.invoiceEmail || ''),
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function saveVatProfile(userId: number | null | undefined, profile: SavedVatProfile): SavedVatProfile {
  const clean: SavedVatProfile = {
    companyName: profile.companyName.trim(),
    taxId: profile.taxId.trim(),
    companyAddress: profile.companyAddress.trim(),
    invoiceEmail: profile.invoiceEmail.trim(),
    updatedAt: new Date().toISOString(),
  };
  try {
    if (typeof window !== 'undefined') {
      const json = JSON.stringify(clean);
      window.localStorage.setItem(vatStorageKey(userId), json);
      if (userId) {
        window.localStorage.setItem('roar_vat_profile_guest', json);
      }
    }
  } catch {
    // ignore
  }
  return clean;
}

export function clearVatProfile(userId?: number | null) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(vatStorageKey(userId));
    }
  } catch {
    // ignore
  }
}

/* ============================================================================
 * 3. SHAREABLE CART LINK (Compact URL Encode/Decode)
 * ============================================================================ */
export interface SharedCartEntry {
  s: string; // slug
  v?: string; // variantLabel
  q: number; // quantity
}

export function encodeSharedCart(cart: CartItem[]): string {
  const compact: SharedCartEntry[] = cart
    .filter((item) => item.slug && item.quantity > 0)
    .slice(0, 25)
    .map((item) => ({
      s: item.slug,
      v: item.variantLabel || '',
      q: Math.max(1, Math.min(999, Math.round(item.quantity))),
    }));
  try {
    const json = JSON.stringify(compact);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeSharedCart(token: string): SharedCartEntry[] {
  if (!token) return [];
  try {
    const pad = token.length % 4 === 0 ? '' : '='.repeat(4 - (token.length % 4));
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.s === 'string' && Number(x.q) > 0)
      .slice(0, 25)
      .map((x) => ({
        s: String(x.s),
        v: typeof x.v === 'string' ? x.v : '',
        q: Math.max(1, Math.min(999, Math.round(Number(x.q)))),
      }));
  } catch {
    return [];
  }
}

export function buildShareCartUrl(cart: CartItem[], localePrefixPath = '/cart'): string {
  const token = encodeSharedCart(cart);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
  if (!token) return `${origin}${localePrefixPath}`;
  return `${origin}${localePrefixPath}?share_cart=${encodeURIComponent(token)}`;
}
