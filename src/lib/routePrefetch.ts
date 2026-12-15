// Route chunk prefetcher for near-instant navigation across ROAR COFFEE®

const prefetchedChunks = new Set<string>();

function runOnce(key: string, loader: () => Promise<unknown>) {
  if (prefetchedChunks.has(key)) return;
  prefetchedChunks.add(key);
  loader().catch(() => {
    prefetchedChunks.delete(key);
  });
}

function normalizePath(rawPath: string): string {
  const clean = String(rawPath || '/').split('?')[0].split('#')[0];
  return clean.replace(/^\/(vi|en)(?=\/|$)/, '') || '/';
}

export function prefetchRoute(rawPath: string): void {
  if (typeof window === 'undefined') return;
  const p = normalizePath(rawPath);

  if (p === '/shop' || p.startsWith('/coffee/') || p.startsWith('/category/')) {
    runOnce('shop', () => import('../pages/ShopPage'));
    return;
  }
  if (p.startsWith('/product/')) {
    runOnce('product', () => import('../pages/ProductDetailPage'));
    return;
  }
  if (p.startsWith('/play') || p.startsWith('/games') || p.startsWith('/roar-play')) {
    runOnce('play', () => import('../pages/PlayGamesPage'));
    return;
  }
  if (
    p.startsWith('/coffee-lab') ||
    p.startsWith('/lich-nhac-giong-noi') ||
    p.startsWith('/voice-reminders') ||
    p.startsWith('/phong-rang-ao') ||
    p.startsWith('/roast-lab') ||
    p.startsWith('/hom-nay-uong-gi') ||
    p.startsWith('/mood-picker') ||
    p.startsWith('/tim-gu-ca-phe') ||
    p.startsWith('/tu-phoi-tron') ||
    p.startsWith('/bac-si-pha-che') ||
    p.startsWith('/lich-caffeine') ||
    p.startsWith('/banh-xe-huong-vi') ||
    p.startsWith('/hop-qua-tang') ||
    p.startsWith('/dong-ho-pha-che')
  ) {
    runOnce('lab', () => import('../pages/CoffeeLabPage'));
    return;
  }
  if (
    p.startsWith('/community') ||
    p.startsWith('/cong-dong') ||
    p.startsWith('/dau-gia') ||
    p.startsWith('/chem-gia') ||
    p.startsWith('/giai-dau') ||
    p.startsWith('/bo-suu-tap')
  ) {
    runOnce('community', () => import('../pages/CommunityViralPage'));
    return;
  }
  if (p.startsWith('/journal') || p.startsWith('/promotions') || p.startsWith('/voucher') || p.startsWith('/san-voucher')) {
    runOnce('journal', () => import('../pages/JournalPromotionsPages'));
    return;
  }
  if (p.startsWith('/brewing-handbook') || p.startsWith('/cam-nang-pha-che')) {
    runOnce('handbook', () => import('../pages/BrewingHandbookPage'));
    return;
  }
  if (p.startsWith('/cart') || p.startsWith('/checkout') || p.startsWith('/tra-cuu-don-hang') || p.startsWith('/track-order')) {
    runOnce('checkout', () => import('../pages/CartCheckoutPage'));
    return;
  }
  if (p.startsWith('/about') || p.startsWith('/origins') || p.startsWith('/farm-to-cup') || p.startsWith('/brewing')) {
    runOnce('story', () => import('../pages/StoryPages'));
    return;
  }
  if (p.startsWith('/partners') || p.startsWith('/b2b') || p.startsWith('/oem-export') || p.startsWith('/contact')) {
    runOnce('b2b', () => import('../pages/B2BPages'));
    return;
  }
  if (p.startsWith('/account')) {
    runOnce('account', () => import('../pages/AccountPage'));
    return;
  }
  if (p.startsWith('/gia-thi-truong') || p.startsWith('/market-prices')) {
    runOnce('market', () => import('../pages/MarketPricesPage'));
    return;
  }
  if (p.startsWith('/du-toan-quan-cafe') || p.startsWith('/cafe-calculator')) {
    runOnce('calc', () => import('../pages/CafeCalculatorPage'));
    return;
  }
  if (p.startsWith('/dat-nhanh') || p.startsWith('/quick-order')) {
    runOnce('quick', () => import('../pages/QuickOrderPage'));
    return;
  }
  if (p.startsWith('/personalities')) {
    runOnce('personalities', () => import('../pages/PersonalitiesPage'));
  }
}

export function prefetchPrimaryRoutesIdle(): void {
  if (typeof window === 'undefined') return;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;

  const schedule = (fn: () => void) => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
      .requestIdleCallback;
    if (ric) {
      ric(fn, { timeout: 2500 });
    } else {
      window.setTimeout(fn, 1400);
    }
  };

  schedule(() => {
    prefetchRoute('/shop');
    prefetchRoute('/product/sample');
    prefetchRoute('/play');
  });
}
