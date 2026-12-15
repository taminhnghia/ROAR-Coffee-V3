import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  HelpCircle,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';
import {
  findSeoLandingHub,
  SEO_LANDING_HUBS,
  type SeoLandingHubItem,
} from '../lib/seoLandingCatalog';
import { updateCustomSeoHead, upsertJsonLd } from '../lib/routeSeo';

interface ProgrammaticSeoLandingPageProps {
  forcedSlug?: string;
}

export const ProgrammaticSeoLandingPage: React.FC<ProgrammaticSeoLandingPageProps> = ({
  forcedSlug,
}) => {
  const { slug: paramSlug } = useParams<{ slug?: string }>();
  const location = useLocation();
  const { t, lang, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast, setPendingVoucherCode } = useStore();
  const [catalog, setCatalog] = useState<Product[]>([]);

  const resolvedHub: SeoLandingHubItem | undefined = useMemo(() => {
    if (forcedSlug) return findSeoLandingHub(forcedSlug);
    if (paramSlug) return findSeoLandingHub(paramSlug);
    const pathSlug = location.pathname.replace(/^\/en(?=\/|$)/, '').replace(/^\/+/, '');
    return findSeoLandingHub(pathSlug);
  }, [forcedSlug, paramSlug, location.pathname]);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog((list || []).filter((p) => p.status === 'active')))
      .catch(() => {});
  }, []);

  // Inject tailored SEO Head + CollectionPage + FAQPage JSON-LD
  useEffect(() => {
    if (!resolvedHub) return;
    const isEn = lang === 'en';
    const title = isEn ? resolvedHub.titleEn : resolvedHub.titleVi;
    const description = isEn ? resolvedHub.metaDescEn : resolvedHub.metaDescVi;
    const canonicalPath = resolvedHub.directPath;
    const origin =
      typeof window !== 'undefined' &&
      !['roarcoffee.vn', 'www.roarcoffee.vn'].includes(window.location.hostname.toLowerCase())
        ? window.location.origin
        : 'https://roarcoffee.vn';
    const canonicalUrl = isEn ? `${origin}/en${canonicalPath}` : `${origin}${canonicalPath}`;

    updateCustomSeoHead({
      title,
      description,
      pathname: isEn ? `/en${canonicalPath}` : canonicalPath,
      type: 'website',
    });

    upsertJsonLd('roar-seo-hub-jsonld', {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl,
          inLanguage: isEn ? 'en-US' : 'vi-VN',
          publisher: { '@type': 'Organization', name: 'ROAR COFFEE®', url: origin },
        },
        {
          '@type': 'FAQPage',
          mainEntity: resolvedHub.faqs.map((f) => ({
            '@type': 'Question',
            name: isEn ? f.qEn : f.qVi,
            acceptedAnswer: {
              '@type': 'Answer',
              text: isEn ? f.aEn : f.aVi,
            },
          })),
        },
      ],
    });

    return () => {
      upsertJsonLd('roar-seo-hub-jsonld', null);
    };
  }, [resolvedHub, lang]);

  const matchedProducts = useMemo(() => {
    if (!resolvedHub || catalog.length === 0) return [];
    const rx = new RegExp(resolvedHub.keywordRegex, 'i');
    const byCat = catalog.filter((p) => resolvedHub.categoryFilter.includes(p.category));
    const strong = byCat.filter((p) =>
      rx.test(`${p.name_vi} ${p.name_en} ${p.coffee_type || ''} ${p.slug}`)
    );
    const merged = [...strong, ...byCat.filter((p) => !strong.some((s) => s.id === p.id))];
    return (merged.length > 0 ? merged : catalog).slice(0, 6);
  }, [catalog, resolvedHub]);

  // Directory index view at /giai-phap
  if (!resolvedHub) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-10 border border-[#C6A667]/30 space-y-3">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            ROAR COFFEE® · CHUYÊN TRANG GIẢI PHÁP & CHỌN CÀ PHÊ CHUẨN GU
          </p>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold">
            {t('Chọn Đúng Dòng Cà Phê Rang Mộc Theo Nhu Cầu Thực Tế', 'Curated Pure-Roasted Coffee Hubs by Brew & Need')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
            {t(
              `Tổng hợp ${SEO_LANDING_HUBS.length} chuyên trang phân tích chuyên sâu theo cách pha, chế độ dinh dưỡng Eat-Clean, mô hình văn phòng/quán và khu vực giao nhanh của ROAR COFFEE®.`,
              `Explore ${SEO_LANDING_HUBS.length} specialized coffee buying guides covering Phin, commercial Espresso, Honey Robusta, Cau Dat Arabica, Eat-Clean, offices, drip bags, and regional delivery.`
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SEO_LANDING_HUBS.map((hub) => (
            <Link
              key={hub.slug}
              to={localePath(hub.directPath)}
              className="group rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] p-5 space-y-2.5 transition-all"
            >
              <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#00552B] dark:text-[#C6A667]">
                {lang === 'en' ? hub.keywordTagEn : hub.keywordTagVi}
              </p>
              <h2 className="text-base sm:text-lg font-serif font-bold text-[#202020] dark:text-white group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]">
                {lang === 'en' ? hub.heroHeadingEn : hub.heroHeadingVi}
              </h2>
              <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2 leading-relaxed">
                {lang === 'en' ? hub.heroSubEn : hub.heroSubVi}
              </p>
              <div className="pt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                <span>{t('Xem hướng dẫn & bảng sản phẩm', 'View Guide & Products')}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const handleApplyHubVoucher = () => {
    setPendingVoucherCode(resolvedHub.promoCode);
    showToast(
      t(
        `Đã lưu mã ${resolvedHub.promoCode} — tự động trừ khi thanh toán!`,
        `Saved voucher ${resolvedHub.promoCode} for checkout!`
      )
    );
  };

  const handleShareHub = async () => {
    const shareUrl = `https://roarcoffee.vn${resolvedHub.directPath}?utm_source=user_share&utm_medium=seo_hub&ref=${resolvedHub.promoCode}`;
    const shareText = `${lang === 'en' ? resolvedHub.heroHeadingEn : resolvedHub.heroHeadingVi} — ROAR COFFEE®:`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: resolvedHub.titleVi, text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast(t('Đã sao chép link chuyên trang — chia sẻ cho bạn bè ngay!', 'Page link copied to share!'));
    } catch {
      // dismissed
    }
  };

  const siblingHubs = SEO_LANDING_HUBS.filter((h) => h.slug !== resolvedHub.slug).slice(0, 4);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* 1. Editorial Hero */}
      <section className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-10 border border-[#C6A667]/30 space-y-6">
        <div className="space-y-3 max-w-3xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667] font-bold">
            ROAR COFFEE® · {lang === 'en' ? resolvedHub.keywordTagEn : resolvedHub.keywordTagVi}
          </p>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold leading-tight">
            {lang === 'en' ? resolvedHub.heroHeadingEn : resolvedHub.heroHeadingVi}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {lang === 'en' ? resolvedHub.heroSubEn : resolvedHub.heroSubVi}
          </p>
        </div>

        {/* Quantitative Spec Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/15">
          {resolvedHub.brewSpecHighlight.map((spec, idx) => (
            <div key={idx} className="rounded-2xl bg-white/8 border border-white/12 px-4 py-3">
              <p className="text-[10.5px] font-mono uppercase tracking-wider text-emerald-100/70">
                {lang === 'en' ? spec.labelEn : spec.labelVi}
              </p>
              <p className="text-base sm:text-lg font-mono font-bold text-[#E5C98B] mt-0.5 tabular-nums">
                {spec.value}
              </p>
            </div>
          ))}
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleApplyHubVoucher}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            <Ticket className="w-4 h-4" />
            <span>
              {t('Lưu mã', 'Save')} {resolvedHub.promoCode} ·{' '}
              {lang === 'en' ? resolvedHub.promoLabelEn : resolvedHub.promoLabelVi}
            </span>
          </button>
          <Link
            to={localePath('/mua-ngay')}
            className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            <span>{t('Xem Trang Combo -22%', 'Shop -22% Bundles')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={handleShareHub}
            className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-emerald-100 text-xs font-semibold cursor-pointer transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('Chia sẻ', 'Share')}</span>
          </button>
        </div>
      </section>

      {/* 2. Curated Live Products Matched to This Keyword */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
              {t('TUYỂN CHỌN TỪ XƯỞNG RANG ROAR', 'CURATED FROM ROAR ROASTERY')}
            </p>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#202020] dark:text-white">
              {t('Sản phẩm phù hợp nhất cho nhu cầu này', 'Best-Matched ROAR Products')}
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
              {t('Gợi ý chuẩn bị:', 'Recommended prep:')} {resolvedHub.defaultGrindVi}
            </p>
          </div>
          <Link
            to={localePath('/shop')}
            className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
          >
            {t('Xem toàn bộ cửa hàng', 'Browse Full Catalog')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {matchedProducts.map((product) => {
            const v0 = product.variants?.[0];
            const priceVnd = v0?.priceVnd || product.price_vnd;
            const priceUsd = v0?.priceUsd || product.price_usd;
            return (
              <div
                key={product.id}
                className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <Link
                    to={localePath(`/product/${product.slug}`)}
                    className="block aspect-[4/3] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden"
                  >
                    <MediaImage
                      imageKey={product.image_key}
                      alt={lang === 'en' ? product.name_en : product.name_vi}
                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                    />
                  </Link>
                  <div className="p-4 space-y-1.5">
                    <Link
                      to={localePath(`/product/${product.slug}`)}
                      className="text-sm font-bold text-[#202020] dark:text-white hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-2"
                    >
                      {lang === 'en' ? product.name_en : product.name_vi}
                    </Link>
                    {product.subtitle_vi && (
                      <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-2">
                        {lang === 'en' ? product.subtitle_en || product.subtitle_vi : product.subtitle_vi}
                      </p>
                    )}
                  </div>
                </div>
                <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-[#202020]/8 dark:border-white/8">
                  <span className="text-sm font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {formatPrice(priceVnd, priceUsd)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart({
                        productId: product.id,
                        slug: product.slug,
                        sku: v0?.sku || product.sku,
                        nameVi: product.name_vi,
                        nameEn: product.name_en,
                        variantLabel: v0?.label || 'Standard',
                        unitPriceVnd: priceVnd,
                        unitPriceUsd: priceUsd,
                        baseUnitPriceVnd: priceVnd,
                        baseUnitPriceUsd: priceUsd,
                        category: product.category,
                        quantity: 1,
                        imageKey: v0?.imageKey || product.image_key,
                      });
                      setPendingVoucherCode(resolvedHub.promoCode);
                      setCartOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t('Thêm vào giỏ', 'Add to Cart')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. E-E-A-T Expert Guide + ROAR vs Market Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-serif font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            <span>{t('Kiến thức chọn & pha chuẩn từ Head Roaster ROAR', 'Head Roaster Selection & Brew Guide')}</span>
          </h2>
          <div className="space-y-4">
            {resolvedHub.guidePoints.map((pt, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
                <h3 className="text-sm font-bold text-[#202020] dark:text-white flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                  <span>{lang === 'en' ? pt.headingEn : pt.headingVi}</span>
                </h3>
                <p className="text-xs sm:text-[13px] text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed pl-6">
                  {lang === 'en' ? pt.bodyEn : pt.bodyVi}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Comparison Table */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-base font-serif font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              <span>{t('So sánh ROAR Rang Mộc vs Thị trường', 'ROAR Pure Roast vs Mass Market')}</span>
            </h2>
            <div className="divide-y divide-[#202020]/10 dark:divide-white/10 text-xs">
              {resolvedHub.comparisonRows.map((row, idx) => (
                <div key={idx} className="py-3 space-y-1.5">
                  <p className="font-bold text-[#202020] dark:text-white">{row.criteriaVi}</p>
                  <p className="text-emerald-800 dark:text-emerald-300 font-medium">✓ ROAR: {row.roarVi}</p>
                  <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">✕ Phổ thông: {row.marketVi}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Embedded Interactive Tools */}
          <div className="rounded-2xl bg-[#003D25] text-white p-5 border border-[#C6A667]/30 space-y-3">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#C6A667] font-bold flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" />
              {t('CÔNG CỤ TƯƠNG TÁC MIỄN PHÍ LIÊN QUAN', 'RELATED FREE INTERACTIVE TOOLS')}
            </p>
            <div className="space-y-2">
              {resolvedHub.relatedTools.map((tool) => (
                <Link
                  key={tool.path}
                  to={localePath(tool.path)}
                  className="block rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 p-3 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      {lang === 'en' ? tool.labelEn : tool.labelVi}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                  </div>
                  <p className="text-[11px] text-emerald-100/75 mt-0.5">{tool.descVi}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. SEO FAQ Section matching FAQPage Schema */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-serif font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-2">
          <HelpCircle className="w-4 h-4" />
          <span>{t('Câu hỏi thường gặp', 'Frequently Asked Questions')}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs leading-relaxed">
          {resolvedHub.faqs.map((faq, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
              <h3 className="font-bold text-[#202020] dark:text-white">
                {lang === 'en' ? faq.qEn : faq.qVi}
              </h3>
              <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
                {lang === 'en' ? faq.aEn : faq.aVi}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Internal SEO Topic Cluster Cross-Links */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Khám phá thêm các chuyên trang chọn cà phê ROAR', 'Explore More ROAR Coffee Buying Hubs')}</span>
          </h2>
          <Link
            to={localePath('/giai-phap')}
            className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline"
          >
            {t(`Xem tất cả ${SEO_LANDING_HUBS.length} chuyên trang`, `View all ${SEO_LANDING_HUBS.length} hubs`)}
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {siblingHubs.map((sib) => (
            <Link
              key={sib.slug}
              to={localePath(sib.directPath)}
              className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] p-3.5 space-y-1 transition-colors"
            >
              <p className="text-[10.5px] font-mono text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> {sib.promoCode}
              </p>
              <p className="text-xs font-bold text-[#202020] dark:text-white line-clamp-2">
                {lang === 'en' ? sib.keywordTagEn : sib.keywordTagVi}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
