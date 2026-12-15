import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Check,
  Coffee,
  Copy,
  ExternalLink,
  Film,
  Gift,
  Pencil,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from '../components/MediaImage';
import { PromoReelExporterModal } from '../components/PromoReelExporterModal';
import { KocRecruitmentKit } from '../components/KocRecruitmentKit';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MAX_AFFILIATE_PRODUCTS, saveActiveAmbassadorCode, type AmbassadorShopData } from '../lib/staticAffiliateRuntime';

interface AffiliateOrderRow {
  id: number;
  order_number: string;
  buyer_label: string;
  order_subtotal_vnd: number;
  commission_vnd: number;
  status: string;
  created_at: string;
}

const BREW_STYLES = [
  'Phin Truyền Thống',
  'Espresso Máy',
  'Pour-Over / V60',
  'Cold Brew Ủ Lạnh',
  'Phin Giấy Nhanh 60s',
  'Chủ Quán / Barista',
];

export const AffiliateMiniShopPage: React.FC = () => {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { lang, t, localePath } = useI18n();
  const {
    user,
    apiFetch,
    addToCart,
    setCartOpen,
    setPendingVoucherCode,
    formatPrice,
    refreshUser,
    showToast,
  } = useStore();

  const [mode, setMode] = useState<'storefront' | 'studio'>(() => (code ? 'storefront' : 'studio'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Storefront state
  const [publicShop, setPublicShop] = useState<AmbassadorShopData | null>(null);
  const [publicProducts, setPublicProducts] = useState<Product[]>([]);
  const [voucherCode, setVoucherCode] = useState('ROARWELCOME10');

  // Studio state
  const [myShop, setMyShop] = useState<AmbassadorShopData | null>(null);
  const [myOrders, setMyOrders] = useState<AffiliateOrderRow[]>([]);
  const [walletBalanceVnd, setWalletBalanceVnd] = useState(0);
  const [catalog, setCatalog] = useState<Product[]>([]);

  // Studio form state
  const [handleInput, setHandleInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [mottoInput, setMottoInput] = useState('');
  const [brewStyleInput, setBrewStyleInput] = useState(BREW_STYLES[0]);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [notesBySlug, setNotesBySlug] = useState<Record<string, string>>({});
  const [studioSearch, setStudioSearch] = useState('');
  const [studioCatFilter, setStudioCatFilter] = useState<string>('all');
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reelOpen, setReelOpen] = useState(false);

  useEffect(() => {
    setMode(code ? 'storefront' : 'studio');
  }, [code]);

  const loadCatalog = useCallback(async () => {
    if (catalog.length > 0) return;
    try {
      const list = await fetchProductsWithFallback(new URLSearchParams());
      setCatalog(
        (list || []).filter(
          (p) => p.status === 'active' && p.category !== 'green_bean'
        )
      );
    } catch {
      // ignore
    }
  }, [catalog.length]);

  const loadPublicShop = useCallback(
    async (targetCode: string) => {
      setLoading(true);
      setError('');
      try {
        const res = await apiFetch(`/api/affiliate/shop/${encodeURIComponent(targetCode)}`);
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.shop) {
          setPublicShop(null);
          setError(d.error || t('Không tìm thấy gian hàng Đại Sứ này.', 'Ambassador Mini-Shop not found.'));
          return;
        }
        setPublicShop(d.shop);
        setPublicProducts(Array.isArray(d.products) ? d.products : []);
        setVoucherCode(d.voucherCode || 'ROARWELCOME10');
        saveActiveAmbassadorCode(d.shop.handle);
      } catch {
        setError(t('Không thể tải gian hàng lúc này.', 'Unable to load Mini-Shop right now.'));
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, t]
  );

  const loadMyStudio = useCallback(async () => {
    await loadCatalog();
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/affiliate/me');
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.shop) {
        setMyShop(d.shop);
        setMyOrders(Array.isArray(d.recentOrders) ? d.recentOrders : []);
        setWalletBalanceVnd(Number(d.walletBalanceVnd || 0));
        setHandleInput(d.shop.handle || '');
        setDisplayNameInput(d.shop.displayName || user.fullName || '');
        setMottoInput(d.shop.motto || '');
        setBrewStyleInput(d.shop.brewStyle || BREW_STYLES[0]);
        setSelectedSlugs(Array.isArray(d.shop.favoriteSlugs) ? d.shop.favoriteSlugs.slice(0, MAX_AFFILIATE_PRODUCTS) : []);
        setNotesBySlug(d.shop.notesBySlug || {});
      }
    } catch {
      setError(t('Không thể tải hồ sơ Đại Sứ.', 'Unable to load Ambassador studio.'));
    } finally {
      setLoading(false);
    }
  }, [apiFetch, loadCatalog, t, user]);

  useEffect(() => {
    if (mode === 'storefront') {
      loadPublicShop(code || myShop?.handle || 'ROAROFFICIAL');
    } else {
      loadMyStudio();
    }
  }, [mode, code, myShop?.handle, loadPublicShop, loadMyStudio]);

  const filteredStudioCatalog = useMemo(() => {
    const q = studioSearch.trim().toLowerCase();
    return catalog.filter((p) => {
      if (studioCatFilter !== 'all' && p.category !== studioCatFilter) return false;
      if (!q) return true;
      return `${p.name_vi} ${p.name_en} ${p.sku} ${p.sub_category || ''}`.toLowerCase().includes(q);
    });
  }, [catalog, studioSearch, studioCatFilter]);

  const shareUrl = useMemo(() => {
    const activeHandle = (mode === 'storefront' ? publicShop?.handle : myShop?.handle) || 'ROAROFFICIAL';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    return `${origin}${localePath(`/dai-su/${activeHandle}`)}`;
  }, [mode, publicShop?.handle, myShop?.handle, localePath]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast(t('Đã sao chép link Gian hàng Đại Sứ!', 'Copied Ambassador Mini-Shop link!'));
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast(shareUrl);
    }
  };

  const handleNativeShare = async () => {
    const title = t('Gian hàng tuyển chọn ROAR của tôi', 'My Curated ROAR Mini-Shop');
    const count = mode === 'storefront' ? publicProducts.length : selectedSlugs.length;
    const text = t(
      `Xem bộ sưu tập ${count} sản phẩm ROAR mình tuyển chọn & nhận mã giảm 10% đơn đầu nhé!`,
      `Check out my ${count} curated ROAR picks and grab 10% off your first order!`
    );
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch {
        // fallback copy
      }
    }
    handleCopyShareLink();
  };

  const toggleProductPick = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length <= 1) {
          showToast(t('Gian hàng cần tối thiểu 1 sản phẩm.', 'Mini-Shop requires at least 1 product.'));
          return prev;
        }
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= MAX_AFFILIATE_PRODUCTS) {
        showToast(
          t(
            `Tối đa ${MAX_AFFILIATE_PRODUCTS} sản phẩm trong gian hàng cá nhân.`,
            `Maximum ${MAX_AFFILIATE_PRODUCTS} products in your personal storefront.`
          )
        );
        return prev;
      }
      return [...prev, slug];
    });
  };

  const handleSaveStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    try {
      const res = await apiFetch('/api/affiliate/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: handleInput,
          displayName: displayNameInput,
          motto: mottoInput,
          brewStyle: brewStyleInput,
          favoriteSlugs: selectedSlugs,
          notesBySlug,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể lưu thiết lập.', 'Could not save changes.'));
        return;
      }
      setMyShop(d.shop);
      setHandleInput(d.shop.handle);
      showToast(t('Đã cập nhật Gian hàng Đại Sứ ROAR!', 'Ambassador Mini-Shop updated!'));
    } catch {
      showToast(t('Lỗi kết nối máy chủ.', 'Server connection error.'));
    } finally {
      setSaving(false);
    }
  };

  const handleConvertToWallet = async () => {
    if (!user || converting) return;
    setConverting(true);
    try {
      const res = await apiFetch('/api/affiliate/convert-wallet', {
        method: 'POST',
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Chưa đủ hoa hồng tối thiểu 10.000₫.', 'Minimum 10,000 VND required.'));
        return;
      }
      setWalletBalanceVnd(Number(d.walletBalanceVnd || 0));
      setMyShop((prev) =>
        prev
          ? {
              ...prev,
              pendingCommissionVnd: 0,
              withdrawnCommissionVnd: Number(prev.withdrawnCommissionVnd || 0) + Number(d.transferredVnd || 0),
            }
          : prev
      );
      refreshUser().catch(() => {});
      showToast(
        t(
          `Đã chuyển +${formatPrice(Number(d.transferredVnd || 0))} vào Ví ROAR!`,
          `Transferred +${formatPrice(Number(d.transferredVnd || 0))} into your ROAR Wallet!`
        )
      );
    } catch {
      showToast(t('Không thể chuyển hoa hồng lúc này.', 'Unable to transfer right now.'));
    } finally {
      setConverting(false);
    }
  };

  const addSingleProduct = (p: Product) => {
    if (publicShop?.handle) saveActiveAmbassadorCode(publicShop.handle);
    const firstVar = p.variants?.[0];
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: firstVar?.sku || p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      variantLabel: firstVar?.label || 'Standard',
      unitPriceVnd: firstVar?.priceVnd || p.price_vnd,
      unitPriceUsd: firstVar?.priceUsd || p.price_usd,
      quantity: 1,
      imageKey: firstVar?.imageKey || p.image_key,
    });
    if (voucherCode) setPendingVoucherCode(voucherCode);
    showToast(t(`Đã thêm ${p.name_vi} kèm mã ${voucherCode}`, `Added ${p.name_en} with ${voucherCode}`));
  };

  const addAllThreeBundle = () => {
    if (publicShop?.handle) saveActiveAmbassadorCode(publicShop.handle);
    publicProducts.forEach((p) => {
      const firstVar = p.variants?.[0];
      addToCart({
        productId: p.id,
        slug: p.slug,
        sku: firstVar?.sku || p.sku,
        nameVi: p.name_vi,
        nameEn: p.name_en,
        variantLabel: firstVar?.label || 'Standard',
        unitPriceVnd: firstVar?.priceVnd || p.price_vnd,
        unitPriceUsd: firstVar?.priceUsd || p.price_usd,
        quantity: 1,
        imageKey: firstVar?.imageKey || p.image_key,
      });
    });
    setPendingVoucherCode(voucherCode || 'ROARWELCOME10');
    setCartOpen(true);
    showToast(
      t(
        `Đã thêm trọn bộ ${publicProducts.length} sản phẩm Đại Sứ + tự áp mã ưu đãi!`,
        `Added all ${publicProducts.length} Ambassador picks + auto-applied discount code!`
      )
    );
  };

  const bundleSubtotalVnd = useMemo(
    () => publicProducts.reduce((sum, p) => sum + Number(p.variants?.[0]?.priceVnd || p.price_vnd || 0), 0),
    [publicProducts]
  );

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Top Mode Switcher Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#202020]/10 dark:border-white/10">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold tracking-wide text-[#00552B] dark:text-[#C6A667]">
            {t('Chương trình Đại Sứ & CTV ROAR COFFEE · Hoa hồng 8% Ví ROAR', 'ROAR Ambassador Mini-Shop · 8% Wallet Commission')}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {mode === 'storefront' && publicShop
              ? t(`Gian hàng gu cà phê của ${publicShop.displayName}`, `${publicShop.displayName}'s Curated Coffee Shop`)
              : t('Tạo Gian Hàng Đại Sứ Cá Nhân', 'Your ROAR Ambassador Studio')}
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 self-start">
          <button
            type="button"
            onClick={() => {
              setMode('storefront');
              if (!code) navigate(localePath(`/dai-su/${myShop?.handle || 'ROAROFFICIAL'}`));
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              mode === 'storefront'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{t('Xem Gian Hàng', 'View Storefront')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('studio')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              mode === 'studio'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t('Quản lý CTV của tôi', 'My Ambassador Studio')}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center space-y-3">
          <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#00552B]/25 border-t-[#00552B] animate-spin" />
          <p className="text-xs text-[#202020]/60 dark:text-white/60">
            {t('Đang tải dữ liệu Đại Sứ ROAR...', 'Loading Ambassador data...')}
          </p>
        </div>
      ) : mode === 'storefront' ? (
        /* ---------------- PUBLIC STOREFRONT VIEW ---------------- */
        error || !publicShop ? (
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-8 text-center space-y-4">
            <p className="text-sm font-medium text-[#202020] dark:text-[#F1EFEA]">{error}</p>
            <button
              type="button"
              onClick={() => navigate(localePath('/dai-su/ROAROFFICIAL'))}
              className="px-5 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
            >
              {t('Xem gian hàng mẫu ROAR Master', 'Visit Official ROAR Showcase')}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Editorial Ambassador Hero Banner */}
            <section className="rounded-xl bg-[#003D25] text-[#F8F5EF] p-4 sm:p-6 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#F3D79B]">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>{t('Đại Sứ ROAR Đã Xác Thực', 'Verified ROAR Ambassador')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{publicShop.brewStyle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">@{publicShop.handle}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">
                  {t(
                    `Bộ Sưu Tập ${publicProducts.length} Sản Phẩm Tuyển Chọn Của ${publicShop.displayName}`,
                    `${publicShop.displayName}'s ${publicProducts.length} Curated ROAR Picks`
                  )}
                </h2>
                <p className="text-sm text-[#F8F5EF]/85 leading-relaxed">
                  &ldquo;{publicShop.motto || t('Rang mới mỗi ngày — đậm vị nguyên bản Cao Nguyên.', 'Freshly roasted daily — pure Highland character.')}&rdquo;
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#F8F5EF]/75 font-mono tabular-nums">
                  <span>{publicShop.clicks.toLocaleString('vi-VN')} {t('lượt ghé thăm', 'visits')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{publicShop.ordersCount} {t('đơn đã giới thiệu', 'referred orders')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F3D79B]">
                    {t(`Ưu đãi kèm link: ${voucherCode} (-10%)`, `Link Perk: ${voucherCode} (-10%)`)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={addAllThreeBundle}
                  className="px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#111111] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {t(
                      `Mua trọn bộ ${publicProducts.length} món · ${formatPrice(bundleSubtotalVnd)}`,
                      `Bundle All ${publicProducts.length} · ${formatPrice(bundleSubtotalVnd)}`
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-5 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t('Chia sẻ gian hàng này', 'Share This Mini-Shop')}</span>
                </button>
              </div>
            </section>

            {/* Curated Ambassador Product Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publicProducts.map((p, idx) => {
                const firstVar = p.variants?.[0];
                const priceVnd = firstVar?.priceVnd || p.price_vnd;
                const priceUsd = firstVar?.priceUsd || p.price_usd;
                const personalNote = publicShop.notesBySlug?.[p.slug];

                return (
                  <article
                    key={p.id}
                    className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        onClick={() => saveActiveAmbassadorCode(publicShop.handle)}
                        className="block aspect-[4/3] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden relative"
                      >
                        <MediaImage
                          imageKey={p.image_key}
                          alt={lang === 'vi' ? p.name_vi : p.name_en}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </Link>
                      <div className="p-5 space-y-2.5">
                        <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667]">
                          {String(idx + 1).padStart(2, '0')}. {t('Lựa chọn Đại Sứ', 'Ambassador Pick')} · {p.sku}
                        </p>
                        <Link
                          to={localePath(`/product/${p.slug}`)}
                          onClick={() => saveActiveAmbassadorCode(publicShop.handle)}
                          className="block text-base font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667]"
                        >
                          {lang === 'vi' ? p.name_vi : p.name_en}
                        </Link>
                        <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                          {personalNote
                            ? `“${personalNote}”`
                            : lang === 'vi'
                              ? p.tasting_notes_vi || p.subtitle_vi
                              : p.tasting_notes_en || p.subtitle_en}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#202020]/55 dark:text-white/55">{firstVar?.label || '250g'}</p>
                        <p className="text-base font-bold text-[#00552B] dark:text-[#C6A667] font-mono tabular-nums">
                          {formatPrice(priceVnd, priceUsd)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addSingleProduct(p)}
                        className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{t('Thêm vào giỏ', 'Add to Cart')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Invite Visitor to Become Ambassador Too */}
            <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bạn cũng muốn có gian hàng cà phê riêng & nhận 8% hoa hồng?', 'Want your own ROAR Mini-Shop & earn 8% commission?')}
                </h3>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t(
                    'Đăng nhập thành viên ROAR, chọn 3 gu cà phê yêu thích của bạn và chia sẻ link — hoa hồng tự động cộng thẳng vào Ví ROAR.',
                    'Sign in as a ROAR member, curate your Top 3 coffees, and earn 8% directly into your ROAR Wallet on every referred order.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('studio')}
                className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <span>{t('Mở Gian Hàng Của Tôi', 'Create My Mini-Shop')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>
          </div>
        )
      ) : /* ---------------- AMBASSADOR CREATOR STUDIO VIEW ---------------- */
      !user ? (
        <div className="space-y-6">
          <KocRecruitmentKit />

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Đăng nhập để mở Gian Hàng Đại Sứ & theo dõi hoa hồng tự động', 'Sign In to Activate Live Commission Tracking')}
              </h2>
              <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                {t(
                  'Lưu gian hàng cá nhân roarcoffee.vn/dai-su/TEN-BAN, chọn Top 3 sản phẩm bạn yêu thích và tự động rút 8% hoa hồng về Ví ROAR mỗi ngày.',
                  'Save your personal Mini-Shop link, pick your Top 3 coffees, and withdraw 8% commission to your ROAR Wallet anytime.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to={localePath('/account')}
                className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                {t('Đăng ký KOC / CTV miễn phí', 'Join KOC / CTV Free')}
              </Link>
              <button
                type="button"
                onClick={() => navigate(localePath('/dai-su/ROAROFFICIAL'))}
                className="px-4 py-2.5 rounded-lg border border-[#202020]/20 dark:border-white/20 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                {t('Xem gian hàng mẫu', 'Preview Sample Shop')}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* 4-Column KPI & Payout Bar */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Lượt xem gian hàng', 'Storefront Visits')}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                {(myShop?.clicks || 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Đơn phát sinh (8%)', 'Referred Orders (8%)')}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                {(myShop?.ordersCount || 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/25 dark:border-[#C6A667]/30 p-4 space-y-1">
              <p className="text-xs text-[#00552B] dark:text-[#C6A667] font-medium">
                {t('Hoa hồng chờ rút về Ví', 'Available Commission')}
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                {formatPrice(myShop?.pendingCommissionVnd || 0)}
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Số dư Ví ROAR hiện tại', 'ROAR Wallet Balance')}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                {formatPrice(walletBalanceVnd)}
              </p>
            </div>
          </section>

          {/* Share Link & Instant Wallet Payout Strip */}
          <section className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-[#F3D79B]">
                {t('Đường link Gian Hàng Đại Sứ cá nhân của bạn', 'Your Personal Ambassador Link')}
              </p>
              <p className="text-sm sm:text-base font-mono font-bold text-white truncate">{shareUrl}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('Đã chép', 'Copied') : t('Sao chép link', 'Copy Link')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(localePath(`/dai-su/${myShop?.handle || 'ROAROFFICIAL'}`))}
                className="px-3.5 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t('Mở trang công khai', 'Open Public Page')}</span>
              </button>
              <button
                type="button"
                onClick={() => setReelOpen(true)}
                className="px-3.5 py-2 rounded-lg border border-[#C6A667]/60 bg-white/10 hover:bg-white/20 text-[#F3D79B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Film className="w-3.5 h-3.5" />
                <span>{t('Xuất Video 9:16', 'Export 9:16 Reel')}</span>
              </button>
              <button
                type="button"
                disabled={converting || (myShop?.pendingCommissionVnd || 0) < 10000}
                onClick={handleConvertToWallet}
                className="px-3.5 py-2 rounded-lg bg-white text-[#003D25] hover:bg-[#F8F5EF] disabled:opacity-45 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>
                  {converting
                    ? t('Đang chuyển...', 'Transferring...')
                    : t('Rút hoa hồng về Ví ROAR', 'Withdraw to Wallet')}
                </span>
              </button>
            </div>
          </section>

          {/* Studio Editor Form + Recent Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveStudio}
              className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Thiết lập Hồ sơ & Top 3 Gu Cà Phê Tủ', 'Configure Profile & Top 3 Coffee Picks')}
                </h2>
                <p className="text-xs text-[#202020]/65 dark:text-white/65">
                  {t(
                    'Chọn tối đa 3 sản phẩm ROAR tâm đắc nhất và viết vài dòng cảm nhận chân thật để bạn bè dễ chốt đơn.',
                    'Pick up to 3 favorite ROAR coffees and add short personal tasting notes.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1.5">
                  <span className="font-semibold text-[#202020]/80 dark:text-white/80 block">
                    {t('Mã link gian hàng (không dấu)', 'Custom Handle')}
                  </span>
                  <input
                    type="text"
                    required
                    value={handleInput}
                    onChange={(e) => setHandleInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                    placeholder="VD: MINHBARISTA"
                    className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono text-sm"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="font-semibold text-[#202020]/80 dark:text-white/80 block">
                    {t('Tên hiển thị Đại Sứ', 'Display Name')}
                  </span>
                  <input
                    type="text"
                    required
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1.5">
                  <span className="font-semibold text-[#202020]/80 dark:text-white/80 block">
                    {t('Phong cách pha sở trường', 'Signature Brew Style')}
                  </span>
                  <select
                    value={brewStyleInput}
                    onChange={(e) => setBrewStyleInput(e.target.value)}
                    className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 text-sm"
                  >
                    {BREW_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {style}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="font-semibold text-[#202020]/80 dark:text-white/80 block">
                    {t('Lời giới thiệu gian hàng', 'Storefront Bio / Motto')}
                  </span>
                  <input
                    type="text"
                    value={mottoInput}
                    onChange={(e) => setMottoInput(e.target.value)}
                    placeholder={t('VD: 3 gu mình uống mỗi sáng suốt 2 năm qua...', 'e.g. My 3 daily roasts...')}
                    className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              {/* Pick Custom Products (1 to 24 across full active catalog) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t(
                      `Chọn sản phẩm trưng bày gian hàng (${selectedSlugs.length}/${MAX_AFFILIATE_PRODUCTS})`,
                      `Select Storefront Products (${selectedSlugs.length}/${MAX_AFFILIATE_PRODUCTS})`
                    )}
                  </span>
                  <span className="text-[11px] text-[#202020]/55 dark:text-white/55">
                    {t('Chọn linh hoạt 1–24 sản phẩm từ toàn bộ danh mục', 'Pick 1–24 products from the full catalog')}
                  </span>
                </div>

                {/* Search & Category Filters */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studioSearch}
                      onChange={(e) => setStudioSearch(e.target.value)}
                      placeholder={t('Tìm cà phê, hạt điều, mắc ca, cacao, mã SKU...', 'Search coffee, nuts, snacks, cacao, SKU...')}
                      className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {[
                      { id: 'all', vi: 'Tất cả', en: 'All' },
                      { id: 'roasted', vi: 'Rang xay', en: 'Roasted' },
                      { id: 'roasted_beans', vi: 'Hạt rang', en: 'Beans' },
                      { id: 'drip_bag', vi: 'Phin giấy', en: 'Drip Bag' },
                      { id: 'instant', vi: 'Hòa tan', en: 'Instant' },
                      { id: 'nuts_snacks_cacao', vi: 'Hạt, Đồ ăn nhẹ & Cacao', en: 'Nuts & Cacao' },
                      { id: 'pepper', vi: 'Tiêu Tây Nguyên', en: 'Pepper' },
                      { id: 'gift_voucher', vi: 'Quà tặng', en: 'Gifts' },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setStudioCatFilter(cat.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          studioCatFilter === cat.id
                            ? 'bg-[#00552B] text-white'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-white/75 hover:bg-[#00552B]/10'
                        }`}
                      >
                        {t(cat.vi, cat.en)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
                  {filteredStudioCatalog.map((p) => {
                    const pickedIdx = selectedSlugs.indexOf(p.slug);
                    const isPicked = pickedIdx !== -1;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProductPick(p.slug)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          isPicked
                            ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/12'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF]">
                          <MediaImage
                            imageKey={p.image_key}
                            alt={p.name_vi}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                            {lang === 'vi' ? p.name_vi : p.name_en}
                          </p>
                          <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {formatPrice(p.variants?.[0]?.priceVnd || p.price_vnd)}
                          </p>
                        </div>
                        {isPicked && (
                          <span className="w-6 h-6 rounded-full bg-[#00552B] dark:bg-[#C6A667] text-white dark:text-[#111111] text-[11px] font-bold flex items-center justify-center shrink-0">
                            {pickedIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {filteredStudioCatalog.length === 0 && (
                    <p className="col-span-full text-center text-xs text-[#202020]/55 dark:text-white/55 py-6">
                      {t('Không tìm thấy sản phẩm khớp bộ lọc.', 'No products matched your filter.')}
                    </p>
                  )}
                </div>
              </div>

              {/* Personal tasting quotes for the selected products */}
              {selectedSlugs.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[#202020]/8 dark:border-white/10">
                  <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t(
                      `Cảm nhận riêng của bạn cho ${selectedSlugs.length} sản phẩm đã chọn`,
                      `Your Personal Note for ${selectedSlugs.length} Selected Picks`
                    )}
                  </p>
                  {selectedSlugs.map((slug) => {
                    const prod = catalog.find((p) => p.slug === slug);
                    return (
                      <div key={slug} className="space-y-1">
                        <label className="text-[11px] font-medium text-[#00552B] dark:text-[#C6A667]">
                          {prod ? (lang === 'vi' ? prod.name_vi : prod.name_en) : slug}
                        </label>
                        <input
                          type="text"
                          value={notesBySlug[slug] || ''}
                          onChange={(e) =>
                            setNotesBySlug((prev) => ({
                              ...prev,
                              [slug]: e.target.value,
                            }))
                          }
                          placeholder={t('VD: Pha phin sữa đá rất thơm, không bị chua gắt...', 'e.g. Rich chocolate finish with condensed milk...')}
                          className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-1.5 text-xs"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? t('Đang lưu...', 'Saving...') : t('Lưu Gian Hàng Đại Sứ', 'Save Ambassador Mini-Shop')}
                </button>
              </div>
            </form>

            {/* Right Sidebar: Recent Commission Ledger */}
            <aside className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Lịch sử Hoa hồng gần đây', 'Recent Commission Ledger')}</span>
                </h3>
                <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">8%</span>
              </div>

              {myOrders.length === 0 ? (
                <div className="py-6 text-center space-y-2 text-xs text-[#202020]/60 dark:text-white/60">
                  <Sparkles className="w-6 h-6 mx-auto opacity-40" />
                  <p>
                    {t(
                      'Chưa có đơn phát sinh. Chia sẻ link Gian hàng lên Zalo/Facebook để bắt đầu nhận 8% hoa hồng!',
                      'No referred orders yet. Share your Mini-Shop link to start earning 8% commission!'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {myOrders.map((row) => (
                    <div
                      key={row.id}
                      className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                          {row.order_number}
                        </p>
                        <p className="text-[11px] text-[#202020]/60 dark:text-white/60 truncate">
                          {row.buyer_label} · {String(row.created_at || '').slice(0, 10)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                        +{formatPrice(row.commission_vnd)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[#202020]/8 dark:border-white/10 text-[11px] text-[#202020]/65 dark:text-white/65 space-y-1">
                <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Cách tính hoa hồng Đại Sứ ROAR:', 'How ROAR Ambassador Commission Works:')}
                </p>
                <p>
                  {t(
                    '• 8% giá trị đơn hàng hợp lệ từ khách vào qua link gian hàng của bạn.',
                    '• 8% on every qualifying order placed through your Mini-Shop link.'
                  )}
                </p>
                <p>
                  {t(
                    '• Rút trực tiếp về Ví ROAR (từ 10.000₫) để mua cà phê hoặc cộng dồn không giới hạn.',
                    '• Withdraw directly to your ROAR Wallet (from 10,000 VND) anytime.'
                  )}
                </p>
              </div>
            </aside>
          </div>

          <KocRecruitmentKit initialHandle={myShop?.handle || handleInput} />
        </div>
      )}

      <PromoReelExporterModal
        open={reelOpen}
        onClose={() => setReelOpen(false)}
        products={catalog.length > 0 ? catalog : publicProducts}
        defaultPromoCode={myShop?.handle || voucherCode || 'ROARWELCOME10'}
        defaultBrandNote={`roarcoffee.vn/dai-su/${myShop?.handle || 'ROAROFFICIAL'}`}
        onExported={(msg) => showToast(msg)}
      />
    </div>
  );
};
