import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Copy, Gamepad2, Gift, MapPin, Minus, Plus, RotateCcw, Share2, ShoppingBag, Sparkles, Tag, Trash2, Truck, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from './MediaImage';
import { localizeVariantLabel } from '../lib/i18nHelpers';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { buildShareCartUrl } from '../lib/memberPreferences';
import { DAILY_QUEST_REWARD_CODE, getDailyQuestState } from '../lib/dailyQuestEngine';
import { calculateShippingFee } from '../lib/pricing';
import { loadLocalPassport } from '../lib/growthCloudService';

const TIER2_PHIN_VND = 650000;
const TIER3_MUG_VND = 1200000;

export const CartDrawer: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const {
    cart,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    cartCount,
    cartSubtotalVnd,
    formatPrice,
    currency,
    setCurrency,
    activeGameClaims,
    pendingVoucherCode,
    setPendingVoucherCode,
    user,
    settings,
    apiFetch,
    showToast,
  } = useStore();

  const [upsellCatalog, setUpsellCatalog] = useState<Product[]>([]);
  const [previewDiscountVnd, setPreviewDiscountVnd] = useState(0);
  const [previewVoucherMsg, setPreviewVoucherMsg] = useState('');
  const [usePointsDiscount, setUsePointsDiscount] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('roar_use_points_discount') === '1';
    } catch {
      return false;
    }
  });
  const [giftCardNote, setGiftCardNote] = useState('');
  const [giftNoteEditorOpen, setGiftNoteEditorOpen] = useState(false);
  const [manualVoucherInput, setManualVoucherInput] = useState('');
  const [neighborPassArea, setNeighborPassArea] = useState<string>('');
  const [lastOrder, setLastOrder] = useState<{
    order_number: string;
    created_at: string;
    total_vnd: number;
    items: Array<{
      productId?: number;
      sku?: string;
      slug?: string;
      nameVi?: string;
      nameEn?: string;
      variantLabel?: string;
      quantity?: number;
      unitPriceVnd?: number;
      unitPriceUsd?: number;
      imageKey?: string;
    }>;
  } | null>(null);
  const [reorderingLast, setReorderingLast] = useState(false);
  const lastOrderFetchedRef = useRef<string | null>(null);
  const upsellStripRef = useRef<HTMLDivElement | null>(null);

  const scrollUpsell = (dir: -1 | 1) => {
    const el = upsellStripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 210, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!cartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen, setCartOpen]);

  useEffect(() => {
    if (!cartOpen) return;
    try {
      setUsePointsDiscount(window.sessionStorage.getItem('roar_use_points_discount') === '1');
      setGiftCardNote(window.sessionStorage.getItem('roar_gift_card_note') || '');
      const localRaw =
        window.localStorage.getItem('roar_issued_cards_cache_v1') ||
        window.localStorage.getItem('roar_issued_cards_local_v1') ||
        '[]';
      const parsed = JSON.parse(localRaw);
      const localNeighbor = Array.isArray(parsed)
        ? parsed.find((c: any) => c?.card_type === 'roar_neighbor' && c?.status !== 'suspended')
        : null;
      if (localNeighbor) {
        setNeighborPassArea(localNeighbor.neighborhood_area || 'Hàng Xóm ROAR');
      }
    } catch {
      // ignore storage access issues
    }
    if (user) {
      apiFetch('/api/farm-membership/hub')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const srvNeighbor = Array.isArray(d?.myCards)
            ? d.myCards.find((c: any) => c?.card_type === 'roar_neighbor' && c?.status !== 'suspended')
            : null;
          if (srvNeighbor) {
            setNeighborPassArea(srvNeighbor.neighborhood_area || 'Hàng Xóm ROAR');
          }
        })
        .catch(() => {});
    }
  }, [cartOpen, user, apiFetch]);

  useEffect(() => {
    if (!cartOpen || upsellCatalog.length > 0) return;
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        setUpsellCatalog((list || []).filter((p) => p.category !== 'green_bean' && p.status === 'active'));
      })
      .catch(() => {});
  }, [cartOpen, upsellCatalog.length]);

  useEffect(() => {
    if (!cartOpen || !user || cart.length > 0) return;
    const userKey = String(user.id || user.email || 'me');
    if (lastOrderFetchedRef.current === userKey) return;
    lastOrderFetchedRef.current = userKey;
    let alive = true;
    apiFetch('/api/orders/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        const orders = Array.isArray(d?.orders) ? d.orders : Array.isArray(d) ? d : [];
        const latest = orders.find((o: any) => Array.isArray(o?.items) && o.items.length > 0);
        if (latest) {
          setLastOrder({
            order_number: String(latest.order_number || latest.id || ''),
            created_at: String(latest.created_at || ''),
            total_vnd: Number(latest.total_vnd || 0),
            items: latest.items,
          });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cartOpen, user, cart.length, apiFetch]);

  const restockAlert = useMemo(() => {
    if (!cartOpen) return null;
    try {
      const passport = loadLocalPassport();
      if (!passport?.restockStartDate || !passport.restockBagGrams) return null;
      const gramsPerCup =
        passport.restockMethod === 'phin' ? 22 : passport.restockMethod === 'coldbrew' ? 25 : 18;
      const dailyGrams = Math.max(10, gramsPerCup * Math.max(1, passport.restockCupsPerDay || 2));
      const startMs = new Date(passport.restockStartDate).getTime();
      if (Number.isNaN(startMs)) return null;
      const elapsedDays = Math.max(0, Math.floor((Date.now() - startMs) / 86400000));
      const remainingGrams = Math.max(0, passport.restockBagGrams - elapsedDays * dailyGrams);
      const remainingDays = Math.ceil(remainingGrams / dailyGrams);
      if (remainingDays > 6) return null;
      const matchedProduct =
        upsellCatalog.find((p) => p.slug === passport.restockProductSlug) || upsellCatalog[0] || null;
      if (!matchedProduct) return null;
      const alreadyInCart = cart.some((c) => c.slug === matchedProduct.slug);
      if (alreadyInCart) return null;
      return {
        remainingDays,
        remainingGrams,
        bagGrams: passport.restockBagGrams,
        product: matchedProduct,
      };
    } catch {
      return null;
    }
  }, [cartOpen, upsellCatalog, cart]);

  const handleOneTapRestock = () => {
    if (!restockAlert) return;
    const p = restockAlert.product;
    const matchedVar =
      p.variants?.find((v) => v.label.includes(String(restockAlert.bagGrams))) || p.variants?.[0];
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: matchedVar?.sku || p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      imageKey: matchedVar?.imageKey || p.image_key,
      variantLabel: matchedVar?.label || `${restockAlert.bagGrams}g`,
      unitPriceVnd: Number(matchedVar?.priceVnd || p.price_vnd || 0),
      unitPriceUsd: Number(matchedVar?.priceUsd || p.price_usd || 0),
      quantity: 1,
      category: p.category,
    });
    setPendingVoucherCode('ROARREFILL5');
    showToast(
      t(
        `Đã thêm ${p.name_vi} & áp mã khách quen ROARREFILL5 (-5%)!`,
        `Added ${p.name_en} & applied refill code ROARREFILL5 (-5%)!`
      )
    );
  };

  const handleOneClickReorderLast = async () => {
    if (!lastOrder || !lastOrder.items.length || reorderingLast) return;
    setReorderingLast(true);
    try {
      const catalog = upsellCatalog.length > 0 ? upsellCatalog : await fetchProductsWithFallback();
      let addedCount = 0;
      for (const rawItem of lastOrder.items) {
        const matched = catalog.find(
          (p) =>
            (rawItem.productId && p.id === rawItem.productId) ||
            (rawItem.slug && p.slug === rawItem.slug) ||
            (rawItem.sku && p.sku === rawItem.sku)
        );
        const qty = Math.max(1, Number(rawItem.quantity || 1));
        if (matched) {
          const matchedVar =
            matched.variants?.find((v) => v.label === rawItem.variantLabel) || matched.variants?.[0];
          const unitVnd = matchedVar?.priceVnd || matched.price_vnd || Number(rawItem.unitPriceVnd || 0);
          const unitUsd = matchedVar?.priceUsd || matched.price_usd || Number(rawItem.unitPriceUsd || 0);
          addToCart({
            productId: matched.id,
            slug: matched.slug,
            sku: matchedVar?.sku || matched.sku,
            nameVi: matched.name_vi,
            nameEn: matched.name_en,
            variantLabel: matchedVar?.label || rawItem.variantLabel || 'Standard',
            unitPriceVnd: unitVnd,
            unitPriceUsd: unitUsd,
            baseUnitPriceVnd: unitVnd,
            baseUnitPriceUsd: unitUsd,
            category: matched.category,
            quantity: qty,
            imageKey: matchedVar?.imageKey || matched.image_key,
          });
          addedCount += qty;
        }
      }
      if (addedCount > 0) {
        showToast(
          t(
            `Đã nạp lại ${addedCount} sản phẩm từ đơn ${lastOrder.order_number} vào giỏ!`,
            `Added ${addedCount} items from order ${lastOrder.order_number} back to your cart!`
          )
        );
      } else {
        showToast(t('Các sản phẩm trong đơn cũ hiện không còn mở bán.', 'Items from that previous order are no longer available.'));
      }
    } finally {
      setReorderingLast(false);
    }
  };

  useEffect(() => {
    if (!cartOpen || !pendingVoucherCode || cartSubtotalVnd <= 0) {
      setPreviewDiscountVnd(0);
      setPreviewVoucherMsg('');
      return;
    }
    let cancelled = false;
    apiFetch('/api/promotions/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: pendingVoucherCode, subtotal: cartSubtotalVnd }),
    })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .then(({ ok, d }) => {
        if (cancelled) return;
        if (ok && d?.valid) {
          setPreviewDiscountVnd(Number(d.discountAmount || 0));
          const dtype = d.promo?.discount_type;
          if (dtype === 'free_shipping') {
            setPreviewVoucherMsg(t('Miễn phí vận chuyển', 'Free Shipping'));
          } else if (dtype === 'product_gift') {
            setPreviewVoucherMsg(t('Tặng quà kèm đơn', 'Free Gift Included'));
          } else {
            setPreviewVoucherMsg(`-${formatPrice(Number(d.discountAmount || 0))}`);
          }
        } else {
          setPreviewDiscountVnd(0);
          setPreviewVoucherMsg(d?.error || t('Chưa đủ điều kiện mã', 'Min order not met'));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cartOpen, pendingVoucherCode, cartSubtotalVnd, apiFetch, formatPrice, t]);

  const hasNeighborPass = Boolean(neighborPassArea);
  const shippingPreview = calculateShippingFee(cartSubtotalVnd, settings);
  const tier1FreeshipVnd = shippingPreview.freeThresholdVnd && shippingPreview.freeThresholdVnd > 0 ? shippingPreview.freeThresholdVnd : 350000;
  const freeShipRemaining = hasNeighborPass ? 0 : Math.max(0, tier1FreeshipVnd - cartSubtotalVnd);
  const phinTierRemaining = Math.max(0, TIER2_PHIN_VND - cartSubtotalVnd);
  const mugTierRemaining = Math.max(0, TIER3_MUG_VND - cartSubtotalVnd);
  const progressPct = Math.min(100, Math.round((cartSubtotalVnd / TIER3_MUG_VND) * 100));

  const { hasCoffeeInCart, hasNutsInCart } = useMemo(() => {
    const coffeeCats = new Set(['roasted', 'roasted_beans', 'drip_bag', 'instant']);
    let coffee = false;
    let nuts = false;
    for (const item of cart) {
      if (item.category && coffeeCats.has(item.category)) coffee = true;
      if (item.category === 'nuts_snacks_cacao') nuts = true;
    }
    return { hasCoffeeInCart: coffee, hasNutsInCart: nuts };
  }, [cart]);

  const needsNutsPairing = hasCoffeeInCart && !hasNutsInCart;
  const needsCoffeePairing = hasNutsInCart && !hasCoffeeInCart;

  const upsellPicks = useMemo(() => {
    if (upsellCatalog.length === 0) return [];
    const cartIds = new Set(cart.map((c) => c.productId));
    const candidates = upsellCatalog.filter((p) => !cartIds.has(p.id) && (p.inventory > 0 || p.category === 'gift_voucher'));
    const coffeeCats = new Set(['roasted', 'roasted_beans', 'drip_bag']);
    const sorted = [...candidates].sort((a, b) => {
      const pa = a.variants?.[0]?.priceVnd || a.price_vnd;
      const pb = b.variants?.[0]?.priceVnd || b.price_vnd;
      const aPairingBoost =
        needsNutsPairing && a.category === 'nuts_snacks_cacao'
          ? -95000
          : needsCoffeePairing && coffeeCats.has(a.category)
            ? -95000
            : a.category === 'nuts_snacks_cacao'
              ? -35000
              : 0;
      const bPairingBoost =
        needsNutsPairing && b.category === 'nuts_snacks_cacao'
          ? -95000
          : needsCoffeePairing && coffeeCats.has(b.category)
            ? -95000
            : b.category === 'nuts_snacks_cacao'
              ? -35000
              : 0;
      if (freeShipRemaining > 0) {
        return (Math.abs(pa - freeShipRemaining) + aPairingBoost) - (Math.abs(pb - freeShipRemaining) + bPairingBoost);
      }
      return (pa + aPairingBoost) - (pb + bPairingBoost);
    });
    return sorted.slice(0, 6);
  }, [upsellCatalog, cart, freeShipRemaining, needsNutsPairing, needsCoffeePairing]);

  const quickVoucherOptions = useMemo(() => {
    const items: Array<{ code: string; label: string; badge: string; minOrderVnd: number; isGame: boolean }> = [];
    const seen = new Set<string>();
    const pushUnique = (item: { code: string; label: string; badge: string; minOrderVnd: number; isGame: boolean }) => {
      if (seen.has(item.code)) return;
      seen.add(item.code);
      items.push(item);
    };
    if (hasNeighborPass && cartSubtotalVnd >= 150000) {
      pushUnique({
        code: 'ROARNEIGHBOR12',
        label: t('Thẻ Hàng Xóm', 'Neighbor Pass'),
        badge: '-12%',
        minOrderVnd: 150000,
        isGame: false,
      });
    }
    const quest = getDailyQuestState();
    if (quest.claimed) {
      pushUnique({
        code: DAILY_QUEST_REWARD_CODE,
        label: t('Quà Nhiệm vụ', 'Daily Quest'),
        badge: '-10%',
        minOrderVnd: 0,
        isGame: true,
      });
    }
    for (const c of activeGameClaims) {
      if (!c.promo_code) continue;
      pushUnique({
        code: c.promo_code,
        label: lang === 'en' ? c.reward_label_en : c.reward_label_vi,
        badge: t('Quà Game', 'Game'),
        minOrderVnd: 0,
        isGame: true,
      });
    }
    if (hasCoffeeInCart && hasNutsInCart) {
      pushUnique({
        code: 'ROARCOMBO10',
        label: t('Cà Phê × Hạt', 'Coffee × Nuts'),
        badge: '-10%',
        minOrderVnd: 200000,
        isGame: false,
      });
    }
    // Always-visible 1-Tap ROAR Voucher Wallet chips
    pushUnique({
      code: 'ROARWELCOME10',
      label: t('Khách mới', 'Welcome'),
      badge: '-10%',
      minOrderVnd: 200000,
      isGame: false,
    });
    pushUnique({
      code: 'ROARCOMBO15',
      label: t('Combo tiết kiệm', 'Combo Deal'),
      badge: '-15%',
      minOrderVnd: 450000,
      isGame: false,
    });
    pushUnique({
      code: 'ROARCOMBO12',
      label: t('Đơn từ 400K', '400K+ Order'),
      badge: '-12%',
      minOrderVnd: 400000,
      isGame: false,
    });
    pushUnique({
      code: 'ROARSAVE30',
      label: t('Tự pha tại nhà', 'Home Brew'),
      badge: '-30K',
      minOrderVnd: 250000,
      isGame: false,
    });
    pushUnique({
      code: 'ROARGU15',
      label: t('Chuẩn Gu MBTI', 'Quiz Match'),
      badge: '-15%',
      minOrderVnd: 250000,
      isGame: false,
    });
    pushUnique({
      code: 'ROARREFILL5',
      label: t('Mua lại 3s', '3s Refill'),
      badge: '-5%',
      minOrderVnd: 0,
      isGame: false,
    });
    pushUnique({
      code: 'ROARNHOM50',
      label: t('Mở khóa nhóm', 'Group Unlock'),
      badge: '-50K',
      minOrderVnd: 350000,
      isGame: false,
    });
    return items.slice(0, 8);
  }, [activeGameClaims, cartSubtotalVnd, hasCoffeeInCart, hasNutsInCart, hasNeighborPass, lang, t]);

  const availablePoints = user?.points?.available || 0;
  const maxRedeemPts = user && availablePoints > 0 && cartSubtotalVnd > 0
    ? Math.min(availablePoints, Math.floor((cartSubtotalVnd * 0.3) / 100))
    : 0;
  const pointsDiscountPreview = usePointsDiscount && maxRedeemPts > 0 ? maxRedeemPts * 100 : 0;

  if (!cartOpen) return null;

  const estimatedPayable = Math.max(0, cartSubtotalVnd - previewDiscountVnd - pointsDiscountPreview);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/55" onClick={() => setCartOpen(false)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('Giỏ hàng', 'Shopping Cart')}
        className="relative w-full max-w-md bg-[#F8F5EF] dark:bg-[#0E1512] h-full flex flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-white dark:bg-[#16221C] border-b border-[#202020]/10 dark:border-white/10">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="text-lg font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {t('Giỏ hàng của bạn', 'Your Cart')}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCurrency(currency === 'VND' ? 'USD' : 'VND')}
              className="px-2 py-1 text-xs font-mono border border-[#202020]/15 dark:border-white/15 rounded text-[#202020] dark:text-[#F1EFEA] cursor-pointer"
            >
              {currency}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(false)}
              aria-label="Close cart"
              className="p-1.5 text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-[#202020] dark:hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3-Tier Gamified Freeship + Branded ROAR Merchandise Unlock Ladder */}
        <div className="px-5 py-3 bg-[#00552B]/6 dark:bg-[#00552B]/25 border-b border-[#00552B]/12 dark:border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#003D25] dark:text-[#C6A667] font-semibold">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              {freeShipRemaining > 0 ? (
                <Truck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Gift className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {freeShipRemaining > 0
                  ? t(
                      `Thêm ${formatPrice(freeShipRemaining)} mở khóa Freeship 350k`,
                      `Add ${formatPrice(freeShipRemaining)} for Free Shipping`
                    )
                  : phinTierRemaining > 0
                  ? t(
                      `Đã Freeship! Thêm ${formatPrice(phinTierRemaining)} tặng Phin Nhôm ROAR (149k)`,
                      `Free Shipping unlocked! Add ${formatPrice(phinTierRemaining)} for a Free ROAR Phin`
                    )
                  : mugTierRemaining > 0
                  ? t(
                      `Đã tặng Phin ROAR! Thêm ${formatPrice(mugTierRemaining)} tặng thêm Ly Sứ ROAR (185k)`,
                      `ROAR Phin unlocked! Add ${formatPrice(mugTierRemaining)} for Free ROAR Heritage Mug`
                    )
                  : t(
                      'Mở khóa FULL quà: Freeship + Phin Nhôm ROAR + Ly Sứ ROAR!',
                      'MAX REWARD: Free Shipping + ROAR Phin + ROAR Ceramic Mug!'
                    )}
              </span>
            </span>
            <span className="font-mono text-[11px] font-bold tabular-nums shrink-0">{progressPct}%</span>
          </div>
          <div className="relative h-2 rounded-full bg-[#202020]/10 dark:bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00552B] via-[#0D8A4E] to-[#C6A667] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
            <span className="absolute top-0 bottom-0 left-[29%] w-0.5 bg-white/75" />
            <span className="absolute top-0 bottom-0 left-[54%] w-0.5 bg-white/75" />
          </div>
          <div className="grid grid-cols-3 text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
            <span className={freeShipRemaining === 0 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}>
              {freeShipRemaining === 0 ? '✓ ' : ''}
              {hasNeighborPass ? t('0đ Ship Hàng Xóm', '0đ Neighbor Ship') : `${Math.round(tier1FreeshipVnd / 1000)}k Freeship`}
            </span>
            <span className={`text-center ${phinTierRemaining === 0 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}`}>
              {phinTierRemaining === 0 ? '✓ ' : ''}650k Phin ROAR
            </span>
            <span className={`text-right ${mugTierRemaining === 0 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}`}>
              {mugTierRemaining === 0 ? '✓ ' : ''}1.2M Ly Sứ ROAR
            </span>
          </div>
          {hasNeighborPass && (
            <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#2A1D15] text-[#F8F5EF] border border-[#E3B873]/45 flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#E3B873] shrink-0" />
                <span className="truncate">
                  {t(`Thẻ Hàng Xóm (${neighborPassArea}): 0₫ ship`, `Neighbor Pass (${neighborPassArea}): 0đ ship`)}
                </span>
              </span>
              {pendingVoucherCode === 'ROARNEIGHBOR12' ? (
                <span className="font-mono text-[10px] font-bold text-[#E3B873] shrink-0">✓ -12%</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPendingVoucherCode('ROARNEIGHBOR12')}
                  className="px-2 py-0.5 rounded bg-[#E3B873] text-[#1C140E] font-mono text-[10px] font-bold hover:bg-[#F0CB8B] cursor-pointer shrink-0"
                >
                  {t('Áp -12%', 'Apply -12%')}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {restockAlert && (
            <div className="rounded-xl bg-[#FAF7EF] dark:bg-[#16221C] border border-[#C6A667]/45 p-3.5 space-y-2 shadow-sm">
              <div className="flex items-start justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#00552B] dark:text-[#E6C987]">
                    {t('DỰ BÁO HẾT HẠT THÔNG MINH', 'SMART RESTOCK PREDICTOR')}
                  </p>
                  <p className="font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                    {restockAlert.remainingDays === 0
                      ? t(`Túi ${restockAlert.product.name_vi} dự kiến đã hết hạt`, `${restockAlert.product.name_en} is due for refill`)
                      : t(
                          `Túi ${restockAlert.product.name_vi} còn ~${restockAlert.remainingDays} ngày (${restockAlert.remainingGrams}g)`,
                          `${restockAlert.product.name_en} has ~${restockAlert.remainingDays}d (${restockAlert.remainingGrams}g) left`
                        )}
                  </p>
                </div>
                <Link
                  to={localePath('/nhac-het-hat')}
                  onClick={() => setCartOpen(false)}
                  className="text-[10.5px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline shrink-0"
                >
                  {t('Chỉnh lịch', 'Adjust')}
                </Link>
              </div>
              <button
                type="button"
                onClick={handleOneTapRestock}
                className="w-full py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" />
                <span>{t('Đặt tiếp hạt rang mới (-5% ROARREFILL5)', '1-Tap Fresh Refill (-5% ROARREFILL5)')}</span>
              </button>
            </div>
          )}

          {cart.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#202020]/25 dark:text-[#F1EFEA]/25" />
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
                {t('Giỏ hàng của bạn đang trống.', 'Your shopping bag is currently empty.')}
              </p>

              {/* Returning Customer 1-Click Reorder Card */}
              {user && lastOrder && lastOrder.items.length > 0 && (
                <div className="text-left rounded-xl bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/35 p-3.5 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('Đặt lại đơn gần nhất', 'Reorder Last Order')}</span>
                    </span>
                    <span className="font-mono text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      #{lastOrder.order_number}
                    </span>
                  </div>
                  <p className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 line-clamp-2">
                    {lastOrder.items
                      .slice(0, 3)
                      .map((it) => `${lang === 'en' ? it.nameEn || it.nameVi : it.nameVi || it.nameEn} ×${it.quantity || 1}`)
                      .join(' · ')}
                    {lastOrder.items.length > 3 ? ` +${lastOrder.items.length - 3}` : ''}
                  </p>
                  <button
                    type="button"
                    disabled={reorderingLast}
                    onClick={handleOneClickReorderLast}
                    className="w-full py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {reorderingLast
                        ? t('Đang nạp giỏ hàng...', 'Restoring items...')
                        : t('Đặt lại 1 chạm vào giỏ', '1-Click Reorder to Bag')}
                    </span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  to={localePath('/shop')}
                  onClick={() => setCartOpen(false)}
                  className="inline-block px-5 py-2.5 bg-[#00552B] text-white text-sm font-medium rounded-lg hover:bg-[#003D25] transition-colors"
                >
                  {t('Khám phá Cà phê ROAR', 'Explore ROAR Coffee')}
                </Link>
                <Link
                  to={localePath('/tra-cuu-don-hang')}
                  onClick={() => setCartOpen(false)}
                  className="inline-block px-4 py-2.5 border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] text-sm font-medium rounded-lg hover:border-[#00552B] transition-colors"
                >
                  {t('Tra cứu đơn hàng', 'Track Order')}
                </Link>
              </div>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.sku}-${item.variantLabel}`}
                className="flex gap-3.5 bg-white dark:bg-[#16221C] p-3.5 rounded-xl border border-[#202020]/8 dark:border-white/10"
              >
                <div className="w-16 aspect-[4/5] rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <MediaImage
                    imageKey={item.imageKey}
                    alt={lang === 'vi' ? item.nameVi : item.nameEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={localePath(`/product/${item.slug}`)}
                      onClick={() => setCartOpen(false)}
                      className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] truncate"
                    >
                      {lang === 'vi' ? item.nameVi : item.nameEn}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId, item.variantLabel)}
                      aria-label={t('Xóa sản phẩm', 'Remove item')}
                      className="text-[#202020]/40 dark:text-[#F1EFEA]/40 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                    {item.sku} · {localizeVariantLabel(item.variantLabel, lang)}
                  </p>
                  {item.unit === 'kg' || (item.pricingTiers?.length || 0) > 0 ? (
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] mt-0.5 tabular-nums">
                      {formatPrice(item.unitPriceVnd, item.unitPriceUsd)}/kg × {item.quantity} kg
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <p className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                        {t('Đơn giá:', 'Unit:')} {formatPrice(item.unitPriceVnd, item.unitPriceUsd)}
                      </p>
                      {(item.volumeDiscountPct || 0) > 0 && (
                        <span className="text-[10px] font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          · -{item.volumeDiscountPct}% {t('mua nhiều', 'volume')}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#202020]/15 dark:border-white/15 rounded">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.variantLabel, item.quantity - 1)}
                        className="w-7 h-7 flex items-center justify-center hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      {item.unit === 'kg' || (item.pricingTiers?.length || 0) > 0 ? (
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          value={item.quantity}
                          onChange={(e) => {
                            const val = Math.floor(Number(e.target.value) || 0);
                            if (val >= 1) updateCartQty(item.productId, item.variantLabel, val);
                          }}
                          className="w-12 text-center text-xs font-medium bg-transparent focus:outline-none tabular-nums"
                        />
                      ) : (
                        <span className="px-2.5 text-xs font-medium tabular-nums">{item.quantity}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.variantLabel, item.quantity + 1)}
                        className="w-7 h-7 flex items-center justify-center hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(item.unitPriceVnd * item.quantity, item.unitPriceUsd * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Mix & Match Combo Nudge */}
          {cart.length > 0 && cartCount < 5 && (
            <Link
              to={localePath('/combo-tiet-kiem')}
              onClick={() => setCartOpen(false)}
              className="block rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/30 px-3.5 py-2.5 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#003D25] dark:text-[#F3D79B]">
                  {cartCount < 3
                    ? t(`Thêm ${3 - cartCount} món mở khóa Combo -10% (ROARCOMBO10)`, `Add ${3 - cartCount} more for Combo -10% (ROARCOMBO10)`)
                    : t(`Thêm ${5 - cartCount} món mở khóa Combo -15% (ROARCOMBO15)`, `Add ${5 - cartCount} more for Combo -15% (ROARCOMBO15)`)}
                </span>
                <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0">
                  {t('Phối Combo →', 'Build →')}
                </span>
              </div>
            </Link>
          )}

          {/* Smart Bù Đơn Freeship / Mua Kèm Upsell Strip */}
          {upsellPicks.length > 0 && (
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                  <span>
                    {needsNutsPairing
                      ? t('Ghép Hạt & Cacao (-10% ROARCOMBO10)', 'Pair with Nuts & Cacao (-10% ROARCOMBO10)')
                      : needsCoffeePairing
                        ? t('Ghép thêm Cà Phê chuẩn gu (-10%)', 'Pair with ROAR Coffee (-10%)')
                        : freeShipRemaining > 0
                          ? t('Bù đơn nhanh để đạt Freeship', 'Add-ons to unlock Free Shipping')
                          : t('Thường được mua kèm', 'Frequently Paired With')}
                  </span>
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  {upsellPicks.length > 1 && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => scrollUpsell(-1)}
                        aria-label={t('Xem sản phẩm trước', 'Previous add-ons')}
                        className="w-6 h-6 rounded-md border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#16221C] flex items-center justify-center text-[#202020]/70 dark:text-[#F1EFEA]/75 hover:border-[#00552B] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollUpsell(1)}
                        aria-label={t('Xem sản phẩm tiếp', 'Next add-ons')}
                        className="w-6 h-6 rounded-md border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#16221C] flex items-center justify-center text-[#202020]/70 dark:text-[#F1EFEA]/75 hover:border-[#00552B] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <Link
                    to={localePath(needsNutsPairing || needsCoffeePairing ? '/ghep-cap-ca-phe-hat' : '/shop')}
                    onClick={() => setCartOpen(false)}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                  >
                    {needsNutsPairing || needsCoffeePairing ? t('Ghép cặp →', 'Pair Lab →') : t('Xem thêm', 'More')}
                  </Link>
                </div>
              </div>
              {phinTierRemaining === 0 && cart.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-2.5 py-2 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/25 dark:border-[#C6A667]/35 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-[#003D25] dark:text-[#F3D79B] min-w-0">
                      <span className="w-8 h-8 rounded-md overflow-hidden shrink-0 border border-[#C6A667]/40">
                        <MediaImage imageKey="merch_roar_phin" alt="Phin ROAR" className="w-full h-full object-cover" />
                      </span>
                      <span className="truncate">
                        {t('Quà mở khóa: Phin Nhôm Khắc Logo ROAR', 'Unlocked Gift: ROAR Engraved Aluminum Phin')}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">0₫</span>
                  </div>
                  {mugTierRemaining === 0 && (
                    <div className="px-2.5 py-2 rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/45 flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#003D25] dark:text-[#F3D79B] min-w-0">
                        <span className="w-8 h-8 rounded-md overflow-hidden shrink-0 border border-[#C6A667]/40">
                          <MediaImage imageKey="merch_roar_mug" alt="Ly Sứ ROAR" className="w-full h-full object-cover" />
                        </span>
                        <span className="truncate">
                          {t('Quà VIP: Ly Sứ ROAR Heritage In Logo', 'VIP Gift: ROAR Heritage Ceramic Mug')}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">0₫</span>
                    </div>
                  )}
                </div>
              )}

              <div
                ref={upsellStripRef}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && upsellStripRef.current) {
                    upsellStripRef.current.scrollLeft += e.deltaY;
                  }
                }}
                className="flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth"
              >
                {upsellPicks.map((p) => {
                  const firstVar = p.variants?.[0];
                  const priceVnd = firstVar?.priceVnd || p.price_vnd;
                  const priceUsd = firstVar?.priceUsd || p.price_usd;
                  const unlocksFreeShip = freeShipRemaining > 0 && priceVnd >= freeShipRemaining;
                  return (
                    <div
                      key={p.id}
                      className={`w-[196px] shrink-0 bg-white dark:bg-[#16221C] rounded-xl border p-2.5 flex items-center gap-2.5 ${
                        unlocksFreeShip
                          ? 'border-[#00552B]/45 dark:border-[#C6A667]/50'
                          : 'border-[#202020]/10 dark:border-white/10'
                      }`}
                    >
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        onClick={() => setCartOpen(false)}
                        className="w-11 h-14 rounded-md overflow-hidden shrink-0 bg-[#F8F5EF]"
                      >
                        <MediaImage
                          imageKey={p.image_key}
                          alt={lang === 'vi' ? p.name_vi : p.name_en}
                          className="w-full h-full object-cover"
                        />
                      </Link>
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-[11px] font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                          {lang === 'vi' ? p.name_vi : p.name_en}
                        </p>
                        <p className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                          {formatPrice(priceVnd, priceUsd)}
                        </p>
                        {unlocksFreeShip && (
                          <p className="text-[10px] font-medium text-[#00552B] dark:text-[#C6A667] truncate">
                            {t('Đủ mốc Freeship ngay', 'Unlocks Freeship')}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            addToCart({
                              productId: p.id,
                              slug: p.slug,
                              sku: firstVar?.sku || p.sku,
                              nameVi: p.name_vi,
                              nameEn: p.name_en,
                              variantLabel: firstVar?.label || 'Standard',
                              unitPriceVnd: priceVnd,
                              unitPriceUsd: priceUsd,
                              baseUnitPriceVnd: priceVnd,
                              baseUnitPriceUsd: priceUsd,
                              category: p.category,
                              quantity: 1,
                              imageKey: firstVar?.imageKey || p.image_key,
                            });
                            showToast(t(`Đã thêm ${p.name_vi}`, `Added ${p.name_en}`));
                          }}
                          className="px-2 py-1 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{t('Thêm nhanh', 'Quick Add')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 sm:p-6 bg-white dark:bg-[#16221C] border-t border-[#202020]/10 dark:border-white/10 space-y-3.5">
            {/* 1-Tap ROAR Voucher Wallet Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#202020]/85 dark:text-[#F1EFEA]/85 inline-flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Ví Voucher 1 Chạm (Không cần nhập)', '1-Tap Voucher Wallet')}</span>
                </span>
                <Link
                  to={localePath('/mo-khoa-qua-nhom')}
                  onClick={() => setCartOpen(false)}
                  className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Gamepad2 className="w-3 h-3" />
                  <span>{t('Mở mã -50K →', 'Unlock 50K →')}</span>
                </Link>
              </div>

              {quickVoucherOptions.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
                  {quickVoucherOptions.map((opt) => {
                    const active = pendingVoucherCode === opt.code;
                    const needsMore = opt.minOrderVnd > 0 && cartSubtotalVnd < opt.minOrderVnd;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setPendingVoucherCode('');
                            return;
                          }
                          setPendingVoucherCode(opt.code);
                          if (needsMore) {
                            showToast(
                              t(
                                `Đã chọn ${opt.code} — thêm ${formatPrice(opt.minOrderVnd - cartSubtotalVnd)} để đủ mức áp dụng!`,
                                `Selected ${opt.code} — add ${formatPrice(opt.minOrderVnd - cartSubtotalVnd)} more to unlock!`
                              )
                            );
                          }
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#00552B] border-[#00552B] text-white shadow-sm'
                            : needsMore
                            ? 'bg-[#F8F5EF]/60 dark:bg-[#0E1512]/60 border-dashed border-[#202020]/20 dark:border-white/20 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:border-[#00552B]'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#00552B]/25 dark:border-[#C6A667]/30 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 text-[#C6A667]" />}
                        <span className="font-mono font-bold">{opt.code}</span>
                        <span
                          className={`px-1 py-0.5 rounded text-[10px] font-bold ${
                            active
                              ? 'bg-[#C6A667] text-[#111111]'
                              : 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667]'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Manual Voucher Code Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleaned = manualVoucherInput.trim().toUpperCase();
                  if (!cleaned) return;
                  setPendingVoucherCode(cleaned);
                  setManualVoucherInput('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={manualVoucherInput}
                  onChange={(e) => setManualVoucherInput(e.target.value)}
                  placeholder={t('Hoặc nhập mã riêng (VD: ROARWELCOME10)...', 'Or enter custom code...')}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/70 dark:bg-[#0E1512] text-[11px] font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#202020] dark:bg-[#C6A667] text-white dark:text-[#111111] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                >
                  {t('Áp mã', 'Apply')}
                </button>
              </form>

              {pendingVoucherCode && previewVoucherMsg && (
                <p className="text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] flex items-center justify-between gap-2">
                  <span>
                    {t(`Mã ${pendingVoucherCode}: `, `Code ${pendingVoucherCode}: `)}
                    <span className="font-bold">{previewVoucherMsg}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingVoucherCode('')}
                    className="text-[10px] underline opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    {t('Bỏ chọn', 'Remove')}
                  </button>
                </p>
              )}
            </div>

            {giftCardNote ? (
              <div className="px-3 py-2 rounded-lg bg-[#C6A667]/12 border border-[#C6A667]/40 text-[11px] flex items-center justify-between gap-2 text-[#202020] dark:text-[#F1EFEA]">
                <span className="truncate inline-flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  <span className="truncate">
                    {t('Thiệp / Ghi chú:', 'Note:')} &ldquo;{giftCardNote}&rdquo;
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGiftCardNote('');
                    try {
                      window.sessionStorage.removeItem('roar_gift_card_note');
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-[10px] font-semibold opacity-65 hover:opacity-100 shrink-0 cursor-pointer"
                >
                  {t('Xóa', 'Clear')}
                </button>
              </div>
            ) : (
              <div>
                {!giftNoteEditorOpen ? (
                  <button
                    type="button"
                    onClick={() => setGiftNoteEditorOpen(true)}
                    className="text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{t('+ Thêm thiệp quà tặng hoặc yêu cầu mức xay miễn phí', '+ Add free gift note or grind preference')}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={giftCardNote}
                      onChange={(e) => {
                        const v = e.target.value.slice(0, 140);
                        setGiftCardNote(v);
                        try {
                          window.sessionStorage.setItem('roar_gift_card_note', v);
                        } catch {
                          // ignore
                        }
                      }}
                      placeholder={t('VD: Xay mịn pha Espresso / Chúc mừng sinh nhật...', 'e.g. Fine grind for Espresso / Happy Birthday...')}
                      className="flex-1 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#00552B]"
                    />
                    <button
                      type="button"
                      onClick={() => setGiftNoteEditorOpen(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#00552B] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {t('Lưu', 'Save')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {user && maxRedeemPts > 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = !usePointsDiscount;
                  setUsePointsDiscount(next);
                  try {
                    window.sessionStorage.setItem('roar_use_points_discount', next ? '1' : '0');
                  } catch {
                    // ignore
                  }
                }}
                className={`w-full px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  usePointsDiscount
                    ? 'bg-[#00552B]/10 dark:bg-[#00552B]/30 border-[#00552B] dark:border-[#C6A667] text-[#003D25] dark:text-[#C6A667]'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA]'
                }`}
              >
                <span className="text-left font-medium">
                  {t(
                    `Dùng ${maxRedeemPts.toLocaleString('vi-VN')} điểm ROAR (-100₫/điểm)`,
                    `Apply ${maxRedeemPts.toLocaleString('en-US')} ROAR Points`
                  )}
                </span>
                <span className="font-mono font-bold tabular-nums shrink-0">
                  {usePointsDiscount ? `-${formatPrice(maxRedeemPts * 100)}` : t('Bấm để dùng', 'Tap to apply')}
                </span>
              </button>
            )}

            <div className="space-y-1 pt-1 border-t border-[#202020]/8 dark:border-white/10">
              <div className="flex items-center justify-between text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                <span>{t('Tạm tính', 'Subtotal')}</span>
                <span className="tabular-nums">{formatPrice(cartSubtotalVnd)}</span>
              </div>
              {previewDiscountVnd > 0 && (
                <div className="flex items-center justify-between text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  <span>{t('Ưu đãi áp dụng', 'Voucher Savings')}</span>
                  <span className="tabular-nums">-{formatPrice(previewDiscountVnd)}</span>
                </div>
              )}
              {pointsDiscountPreview > 0 && (
                <div className="flex items-center justify-between text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  <span>{t('Quy đổi điểm thưởng', 'ROAR Points')}</span>
                  <span className="tabular-nums">-{formatPrice(pointsDiscountPreview)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm pt-0.5">
                <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Ước tính thanh toán', 'Estimated Total')}
                </span>
                <span className="text-lg font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {formatPrice(estimatedPayable)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to={localePath('/cart')}
                onClick={() => setCartOpen(false)}
                className="text-center py-2.5 border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] rounded-lg text-sm font-medium hover:bg-[#00552B]/5 transition-colors whitespace-nowrap"
              >
                {t('Xem giỏ hàng', 'View Cart')}
              </Link>
              <Link
                to={localePath('/checkout')}
                onClick={() => setCartOpen(false)}
                className="text-center py-2.5 bg-[#00552B] text-white rounded-lg text-sm font-semibold hover:bg-[#003D25] transition-colors whitespace-nowrap"
              >
                {t('Thanh toán', 'Checkout')}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const url = buildShareCartUrl(cart, localePath('/cart'));
                  const shareTitle = t('Giỏ hàng ROAR COFFEE®', 'ROAR COFFEE® Shared Cart');
                  const shareText = t(
                    `Xem giỏ hàng ${cartCount} sản phẩm ROAR Coffee (${formatPrice(estimatedPayable)}):`,
                    `Check out my ${cartCount}-item ROAR Coffee cart (${formatPrice(estimatedPayable)}):`
                  );
                  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                    try {
                      await navigator.share({ title: shareTitle, text: shareText, url });
                      return;
                    } catch {
                      // Fall back to clipboard copy if user dismisses or share fails
                    }
                  }
                  navigator.clipboard?.writeText(url).catch(() => {});
                  showToast(
                    t(
                      'Đã sao chép link Giỏ Hàng! Gửi qua Zalo/Messenger để người nhận nạp nguyên giỏ này.',
                      'Copied shareable Cart link! Send via Zalo or Messenger to restore this exact bag.'
                    )
                  );
                }}
                className="py-1.5 px-2 rounded-lg border border-[#00552B]/15 dark:border-[#C6A667]/25 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/8 dark:hover:bg-[#C6A667]/12 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t('Link giỏ hàng', 'Cart Link')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const shareUrl = buildShareCartUrl(cart, localePath('/cart'));
                  const lines = [
                    '☕ ĐƠN HÀNG NHANH — ROAR COFFEE®',
                    ...cart.map(
                      (it, idx) =>
                        `${idx + 1}. ${lang === 'en' ? it.nameEn : it.nameVi} (${localizeVariantLabel(it.variantLabel, lang)}) × ${it.quantity} = ${formatPrice(it.unitPriceVnd * it.quantity, it.unitPriceUsd * it.quantity)}`
                    ),
                    `---`,
                    `Tạm tính: ${formatPrice(cartSubtotalVnd)}`,
                    ...(previewDiscountVnd > 0 ? [`Ưu đãi (${pendingVoucherCode}): -${formatPrice(previewDiscountVnd)}`] : []),
                    ...(pointsDiscountPreview > 0 ? [`Điểm ROAR: -${formatPrice(pointsDiscountPreview)}`] : []),
                    `Ước tính thanh toán: ${formatPrice(estimatedPayable)}`,
                    `Vận chuyển: ${freeShipRemaining === 0 ? 'Freeship ✓' : `Thêm ${formatPrice(freeShipRemaining)} để Freeship`}`,
                    ...(giftCardNote ? [`Ghi chú: ${giftCardNote}`] : []),
                    `Link giỏ hàng: ${shareUrl}`,
                    `Hotline/Zalo ROAR: 0904.313.192`,
                  ];
                  navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
                  showToast(
                    t(
                      'Đã chép bảng đơn chuẩn! Dán thẳng vào Zalo 0904.313.192 hoặc gửi đồng nghiệp duyệt.',
                      'Copied formatted order ticket! Paste directly into Zalo or send to colleagues.'
                    )
                  );
                }}
                className="py-1.5 px-2 rounded-lg border border-[#00552B]/15 dark:border-[#C6A667]/25 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/8 dark:hover:bg-[#C6A667]/12 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t('Chép đơn gửi Zalo', 'Copy Zalo Order')}</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
