import type { Product } from '../context/StoreContext';
import { fetchProductsWithFallback } from './staticFallback';

const AMBASSADOR_CODE_KEY = 'roar_active_ambassador_code';
const AMBASSADOR_STORE_KEY = 'roar_static_affiliate_shop_v1';

export interface AmbassadorShopData {
  handle: string;
  displayName: string;
  motto: string;
  brewStyle: string;
  favoriteSlugs: string[];
  notesBySlug: Record<string, string>;
  clicks: number;
  ordersCount: number;
  pendingCommissionVnd?: number;
  withdrawnCommissionVnd?: number;
  commissionRatePct: number;
}

export function saveActiveAmbassadorCode(code: string) {
  const clean = String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  if (!clean) return;
  try {
    window.localStorage.setItem(AMBASSADOR_CODE_KEY, clean);
    window.sessionStorage.setItem(AMBASSADOR_CODE_KEY, clean);
  } catch {
    // ignore storage failures
  }
}

export function getActiveAmbassadorCode(): string {
  try {
    return (
      window.sessionStorage.getItem(AMBASSADOR_CODE_KEY) ||
      window.localStorage.getItem(AMBASSADOR_CODE_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export const MAX_AFFILIATE_PRODUCTS = 24;

async function hydrateStaticProducts(slugs: string[]): Promise<Product[]> {
  const allProducts = await fetchProductsWithFallback(new URLSearchParams()).catch(() => [] as Product[]);
  const clean = slugs.length > 0 ? slugs.slice(0, MAX_AFFILIATE_PRODUCTS) : ['roar-dam-bold', 'roar-espresso-gold', 'signature-reserve'];
  const picked = clean
    .map((s) => allProducts.find((p) => p.slug === s))
    .filter((p): p is Product => Boolean(p));

  if (picked.length === 0) {
    for (const fallback of allProducts) {
      if (picked.length >= 3) break;
      if (fallback.category === 'green_bean') continue;
      if (!picked.some((p) => p.slug === fallback.slug)) {
        picked.push(fallback);
      }
    }
  }
  return picked.slice(0, MAX_AFFILIATE_PRODUCTS);
}

function readLocalShop(): AmbassadorShopData {
  try {
    const raw = window.localStorage.getItem(AMBASSADOR_STORE_KEY);
    if (raw) return JSON.parse(raw) as AmbassadorShopData;
  } catch {
    // ignore
  }
  return {
    handle: 'ROAROFFICIAL',
    displayName: 'Đại Sứ ROAR COFFEE',
    motto: 'Tuyển chọn 3 gu cà phê nguyên bản rang mới mỗi ngày từ Cao Nguyên Việt Nam.',
    brewStyle: 'Phin Truyền Thống',
    favoriteSlugs: ['roar-dam-bold', 'roar-espresso-gold', 'signature-reserve'],
    notesBySlug: {
      'roar-dam-bold': 'Đậm vị socola đen, hậu ngọt dài, cực hợp đá sữa hoặc đen đá buổi sáng.',
      'roar-espresso-gold': 'Crema dày mịn vàng óng, cân bằng hoàn hảo cho máy pha tại nhà.',
      'signature-reserve': 'Lô nhỏ Cầu Đất 1.500m, thơm hoa trắng & trái cây chín thanh tao.',
    },
    clicks: 36,
    ordersCount: 4,
    pendingCommissionVnd: 68000,
    withdrawnCommissionVnd: 120000,
    commissionRatePct: 8,
  };
}

function saveLocalShop(shop: AmbassadorShopData) {
  try {
    window.localStorage.setItem(AMBASSADOR_STORE_KEY, JSON.stringify(shop));
  } catch {
    // ignore
  }
}

export interface StaticAffiliateWalletBridge {
  getBalanceVnd: () => number;
  creditWalletVnd: (amountVnd: number, note: string, refCode: string) => number;
}

export async function tryHandleStaticAffiliateApi(
  path: string,
  method: string,
  bodyRaw?: any,
  walletBridge?: StaticAffiliateWalletBridge
): Promise<Response | null> {
  if (!path.startsWith('/api/affiliate')) return null;

  const json = (payload: any, status = 200) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  if (path === '/api/affiliate/me' && method === 'GET') {
    const shop = readLocalShop();
    return json({
      shop,
      products: await hydrateStaticProducts(shop.favoriteSlugs),
      recentOrders: [
        {
          id: 1,
          order_number: 'RC-AMB-202601',
          buyer_label: 'Minh Anh',
          order_subtotal_vnd: 540000,
          commission_vnd: 43200,
          status: 'credited',
          created_at: new Date().toISOString().slice(0, 10),
        },
      ],
      walletBalanceVnd: walletBridge
        ? walletBridge.getBalanceVnd()
        : Number(shop.withdrawnCommissionVnd || 0),
    });
  }

  if (path === '/api/affiliate/me' && method === 'PUT') {
    const current = readLocalShop();
    const next: AmbassadorShopData = {
      ...current,
      handle: String(bodyRaw?.handle || current.handle)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 24) || current.handle,
      displayName: String(bodyRaw?.displayName || current.displayName).trim().slice(0, 64),
      motto: String(bodyRaw?.motto ?? current.motto).trim().slice(0, 220),
      brewStyle: String(bodyRaw?.brewStyle || current.brewStyle).trim().slice(0, 48),
      favoriteSlugs:
        Array.isArray(bodyRaw?.favoriteSlugs) && bodyRaw.favoriteSlugs.length > 0
          ? bodyRaw.favoriteSlugs.slice(0, MAX_AFFILIATE_PRODUCTS)
          : current.favoriteSlugs,
      notesBySlug:
        bodyRaw?.notesBySlug && typeof bodyRaw.notesBySlug === 'object'
          ? bodyRaw.notesBySlug
          : current.notesBySlug,
    };
    saveLocalShop(next);
    return json({
      ok: true,
      shop: next,
      products: await hydrateStaticProducts(next.favoriteSlugs),
    });
  }

  if (path === '/api/affiliate/convert-wallet' && method === 'POST') {
    const current = readLocalShop();
    const pending = Number(current.pendingCommissionVnd || 0);
    if (pending < 10000) {
      return json({ error: 'Hoa hồng khả dụng cần tối thiểu 10.000₫ để chuyển về Ví ROAR.' }, 400);
    }
    const next: AmbassadorShopData = {
      ...current,
      pendingCommissionVnd: 0,
      withdrawnCommissionVnd: Number(current.withdrawnCommissionVnd || 0) + pending,
    };
    saveLocalShop(next);
    const refCode = `AMB-WD-${Date.now().toString(36).toUpperCase()}`;
    const updatedBalance = walletBridge
      ? walletBridge.creditWalletVnd(
          pending,
          `Chuyển hoa hồng Đại Sứ ROAR (${next.handle}) về Ví ROAR`,
          refCode
        )
      : next.withdrawnCommissionVnd;
    return json({
      ok: true,
      transferredVnd: pending,
      walletBalanceVnd: updatedBalance,
      handle: next.handle,
    });
  }

  const shopMatch = path.match(/^\/api\/affiliate\/shop\/([^/?#]+)/);
  if (shopMatch && method === 'GET') {
    const code = decodeURIComponent(shopMatch[1]).toUpperCase();
    const local = readLocalShop();
    const shop =
      local.handle.toUpperCase() === code
        ? { ...local, clicks: local.clicks + 1 }
        : {
            ...local,
            handle: code,
            displayName: code === 'ROAROFFICIAL' ? 'ROAR Master Roaster' : `Đại Sứ ${code}`,
          };
    if (local.handle.toUpperCase() === code) saveLocalShop(shop);
    return json({
      shop,
      products: await hydrateStaticProducts(shop.favoriteSlugs),
      voucherCode: 'ROARWELCOME10',
    });
  }

  return null;
}
