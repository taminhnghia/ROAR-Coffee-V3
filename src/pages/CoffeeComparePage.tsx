import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award,
  Coffee,
  Scale,
  Share2,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type Product } from '../context/StoreContext';
import { useCompareProducts } from '../lib/compareStore';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';
import { MarketComparisonMatrix } from '../components/MarketComparisonMatrix';

const SERIES_COLORS = [
  { stroke: '#00552B', fill: 'rgba(0, 85, 43, 0.22)', dot: '#00552B', badge: 'bg-[#00552B]' },
  { stroke: '#C6A667', fill: 'rgba(198, 166, 103, 0.28)', dot: '#C6A667', badge: 'bg-[#C6A667]' },
  { stroke: '#D97706', fill: 'rgba(217, 119, 6, 0.22)', dot: '#D97706', badge: 'bg-[#D97706]' },
];

type BrewMethodPreset = {
  id: 'phin' | 'espresso' | 'pourover' | 'coldbrew';
  labelVi: string;
  labelEn: string;
  gramsPerCup: number;
  cafeMenuPriceVnd: number;
};

const BREW_METHOD_PRESETS: BrewMethodPreset[] = [
  { id: 'phin', labelVi: 'Phin Việt (25g)', labelEn: 'Vietnamese Phin (25g)', gramsPerCup: 25, cafeMenuPriceVnd: 32000 },
  { id: 'espresso', labelVi: 'Espresso Máy (18g)', labelEn: 'Espresso Double (18g)', gramsPerCup: 18, cafeMenuPriceVnd: 39000 },
  { id: 'pourover', labelVi: 'Pour-Over V60 (15g)', labelEn: 'Pour-Over V60 (15g)', gramsPerCup: 15, cafeMenuPriceVnd: 55000 },
  { id: 'coldbrew', labelVi: 'Cold Brew (22g)', labelEn: 'Cold Brew (22g)', gramsPerCup: 22, cafeMenuPriceVnd: 49000 },
];

function deriveSensory(p: Product) {
  const text = `${p.name_vi} ${p.coffee_type} ${p.roast_profile_vi} ${p.tasting_notes_vi} ${p.processing_method}`.toLowerCase();
  const isRobusta = text.includes('robusta') || text.includes('culi') || text.includes('phin') || text.includes('đậm');
  const isCuli = text.includes('culi');
  const isArabica = text.includes('arabica') || text.includes('cầu đất') || text.includes('sơn la') || text.includes('hoa');
  const isHoney = text.includes('honey') || text.includes('mật ong') || text.includes('natural');
  const isDark = text.includes('dark') || text.includes('đậm');

  return {
    body: isRobusta ? (isDark ? 94 : 88) : isArabica ? 64 : 78,
    aroma: isArabica ? 92 : isHoney ? 86 : 80,
    acidity: isArabica ? 82 : isRobusta ? 32 : 54,
    sweetness: isHoney ? 90 : isArabica ? 84 : 74,
    caffeine: isCuli ? 96 : isRobusta ? 90 : isArabica ? 56 : 74,
  };
}

function estimatePricePerKg(p: Product): number {
  if (p.category === 'roasted_beans' || (p.pricing_tiers && p.pricing_tiers.length > 0)) {
    return Number(p.pricing_tiers?.[0]?.priceVnd || p.price_vnd || 260000);
  }
  const firstVar = p.variants?.[0];
  const label = (firstVar?.label || '').toLowerCase();
  const basePrice = Number(firstVar?.priceVnd || p.price_vnd || 160000);
  if (label.includes('1kg') || label.includes('1000g')) return basePrice;
  if (label.includes('500g')) return basePrice * 2;
  if (label.includes('250g')) return basePrice * 4;
  if (label.includes('200g')) return basePrice * 5;
  return basePrice * 4;
}

export const CoffeeComparePage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, showToast } = useStore();
  const { items: storedCompareItems } = useCompareProducts();
  const [searchParams, setSearchParams] = useSearchParams();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [brewMethodId, setBrewMethodId] = useState<BrewMethodPreset['id']>('espresso');
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchProductsWithFallback()
      .then((list) => {
        if (!alive) return;
        const coffees = (list || []).filter(
          (p) =>
            p.status === 'active' &&
            (p.category === 'roasted' || p.category === 'roasted_beans' || p.category === 'drip_bag')
        );
        setCatalog(coffees);

        const paramSlugs = (searchParams.get('slugs') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const validFromParam = paramSlugs.filter((s) => coffees.some((c) => c.slug === s));
        if (validFromParam.length >= 2) {
          setSelectedSlugs(validFromParam.slice(0, 3));
        } else if (storedCompareItems.length >= 2) {
          setSelectedSlugs(storedCompareItems.slice(0, 3).map((p) => p.slug));
        } else {
          setSelectedSlugs(coffees.slice(0, 3).map((p) => p.slug));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const activeProducts = useMemo(
    () =>
      selectedSlugs
        .map((slug) => catalog.find((p) => p.slug === slug))
        .filter((p): p is Product => Boolean(p)),
    [selectedSlugs, catalog]
  );

  const brewPreset = useMemo(
    () => BREW_METHOD_PRESETS.find((b) => b.id === brewMethodId) || BREW_METHOD_PRESETS[1],
    [brewMethodId]
  );

  const handleSlotChange = (slotIdx: number, nextSlug: string) => {
    setSelectedSlugs((prev) => {
      const copy = [...prev];
      copy[slotIdx] = nextSlug;
      const deduped = copy.filter(Boolean);
      setSearchParams({ slugs: deduped.join(',') }, { replace: true });
      return deduped;
    });
  };

  const handleShareCompare = () => {
    const url = `${window.location.origin}${localePath('/so-sanh-ca-phe')}?slugs=${encodeURIComponent(
      activeProducts.map((p) => p.slug).join(',')
    )}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(t('Đã sao chép link bảng so sánh cà phê!', 'Copied coffee comparison link!'));
  };

  const handleQuickAdd = (p: Product) => {
    const firstVar = p.variants?.[0];
    const tiers = p.pricing_tiers || [];
    const isKg = tiers.length > 0 || p.category === 'roasted_beans';
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      variantLabel: isKg ? '1 kg' : firstVar?.label || 'Standard',
      unitPriceVnd: isKg ? tiers[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd,
      unitPriceUsd: isKg ? tiers[0]?.priceUsd || p.price_usd : firstVar?.priceUsd || p.price_usd,
      quantity: 1,
      imageKey: p.image_key,
      unit: isKg ? 'kg' : 'unit',
      pricingTiers: isKg ? tiers : undefined,
    });
    showToast(t(`Đã thêm ${p.name_vi} vào giỏ hàng`, `Added ${p.name_en} to cart`));
  };

  // SVG Radar geometry
  const axes = [
    { key: 'body' as const, label: t('Độ đậm', 'Body') },
    { key: 'aroma' as const, label: t('Hương thơm', 'Aroma') },
    { key: 'sweetness' as const, label: t('Hậu ngọt', 'Sweetness') },
    { key: 'acidity' as const, label: t('Chua thanh', 'Acidity') },
    { key: 'caffeine' as const, label: 'Caffeine' },
  ];
  const cx = 160;
  const cy = 135;
  const maxR = 92;
  const pointFor = (idx: number, pct: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    const r = (pct / 100) * maxR;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0B120F] text-[#1A1A1A] dark:text-[#F2EFE9] pb-16">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-7">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#1A1A1A]/10 dark:border-white/10">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#00552B] dark:text-[#C6A667] font-semibold">
              ROAR SENSORY COMPARISON MATRIX
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-[#141A17] dark:text-white">
              {t('So Sánh Cảm Quan, Hương Vị & Giá Vốn Mỗi Ly', 'Side-by-Side Coffee Sensory & Cup-Cost Matrix')}
            </h1>
            <p className="text-xs sm:text-sm text-[#1A1A1A]/70 dark:text-[#F2EFE9]/70 leading-relaxed">
              {t(
                'Chọn 2–3 dòng cà phê ROAR bất kỳ để đặt cạnh nhau biểu đồ 5 chỉ số cảm quan (Body, Hương, Ngọt, Chua, Caffeine) và tính ngay giá vốn / biên lợi nhuận theo từng kiểu pha.',
                'Compare up to 3 ROAR coffees side-by-side across 5 sensory dimensions and live cost-per-cup economics by brew method.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleShareCompare}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-white dark:bg-[#15201B] text-xs font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer self-start lg:self-auto"
          >
            <Share2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Chia sẻ bảng so sánh', 'Share Comparison')}</span>
          </button>
        </div>

        {/* Slot Pickers + Brew Method Selector */}
        <div className="rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[0, 1, 2].map((slotIdx) => {
              const color = SERIES_COLORS[slotIdx];
              return (
                <div key={slotIdx} className="space-y-1">
                  <label className="text-[11px] font-semibold inline-flex items-center gap-1.5 text-[#1A1A1A]/70 dark:text-[#F2EFE9]/75">
                    <span className={`w-2.5 h-2.5 rounded-full ${color.badge}`} />
                    <span>{t(`Dòng cà phê #${slotIdx + 1}`, `Coffee Slot #${slotIdx + 1}`)}</span>
                  </label>
                  <select
                    value={selectedSlugs[slotIdx] || ''}
                    onChange={(e) => handleSlotChange(slotIdx, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612] text-xs font-medium"
                  >
                    {catalog.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {lang === 'vi' ? p.name_vi : p.name_en} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1A1A1A]/10 dark:border-white/10">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5 text-[#00552B] dark:text-[#C6A667]">
              <Coffee className="w-4 h-4" />
              <span>{t('Kiểu pha tính chi phí / ly:', 'Brew Method for Cost-per-Cup:')}</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {BREW_METHOD_PRESETS.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => setBrewMethodId(bm.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    brewMethodId === bm.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#FAF8F4] dark:bg-[#0E1612] border border-[#1A1A1A]/12 dark:border-white/12 hover:border-[#00552B]'
                  }`}
                >
                  {lang === 'vi' ? bm.labelVi : bm.labelEn}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Overlay Radar + Side-by-Side Comparison Matrix */}
        {activeProducts.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Interactive 5-Axis Radar Card */}
            <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                <Scale className="w-4 h-4" />
                <span>{t('Biểu đồ Radar Cảm Quan 5 Trục', '5-Axis Sensory Radar Overlay')}</span>
              </div>
              <svg viewBox="0 0 320 270" className="w-full max-w-[300px] mx-auto h-auto select-none">
                {[25, 50, 75, 100].map((ring) => (
                  <polygon
                    key={ring}
                    points={axes.map((_, i) => {
                      const pt = pointFor(i, ring);
                      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                    }).join(' ')}
                    fill="none"
                    stroke="currentColor"
                    className="text-[#1A1A1A]/12 dark:text-white/15"
                    strokeWidth={ring === 100 ? 1.2 : 0.8}
                    strokeDasharray={ring === 100 ? undefined : '2 2'}
                  />
                ))}
                {axes.map((ax, i) => {
                  const edge = pointFor(i, 100);
                  const lbl = pointFor(i, 122);
                  return (
                    <g key={ax.key}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={edge.x}
                        y2={edge.y}
                        stroke="currentColor"
                        className="text-[#1A1A1A]/12 dark:text-white/15"
                        strokeWidth="0.9"
                      />
                      <text
                        x={lbl.x}
                        y={lbl.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-[#1A1A1A]/80 dark:fill-[#F2EFE9]/85 text-[10.5px] font-semibold"
                      >
                        {ax.label}
                      </text>
                    </g>
                  );
                })}
                {activeProducts.map((p, idx) => {
                  const s = deriveSensory(p);
                  const c = SERIES_COLORS[idx % SERIES_COLORS.length];
                  const dimmed = hoveredSlug !== null && hoveredSlug !== p.slug;
                  const pts = axes.map((ax, i) => pointFor(i, s[ax.key]));
                  return (
                    <g
                      key={p.slug}
                      style={{ opacity: dimmed ? 0.2 : 1 }}
                      className="transition-opacity duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredSlug(p.slug)}
                      onMouseLeave={() => setHoveredSlug(null)}
                    >
                      <polygon
                        points={pts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ')}
                        fill={c.fill}
                        stroke={c.stroke}
                        strokeWidth={hoveredSlug === p.slug ? 2.6 : 1.9}
                      />
                      {pts.map((pt, pi) => (
                        <circle
                          key={`${p.slug}-${pi}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={3}
                          fill={c.dot}
                          stroke="#fff"
                          strokeWidth="1"
                        />
                      ))}
                    </g>
                  );
                })}
              </svg>

              <div className="space-y-2 pt-2 border-t border-[#1A1A1A]/10 dark:border-white/10 text-xs">
                {activeProducts.map((p, idx) => {
                  const c = SERIES_COLORS[idx % SERIES_COLORS.length];
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      onMouseEnter={() => setHoveredSlug(p.slug)}
                      onMouseLeave={() => setHoveredSlug(null)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0E1612] hover:bg-[#00552B]/10 transition-colors cursor-pointer text-left"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${c.badge}`} />
                        <span className="font-semibold truncate">{lang === 'vi' ? p.name_vi : p.name_en}</span>
                      </span>
                      <span className="font-mono text-[10.5px] opacity-65 shrink-0">{p.sku}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Column Comparison Cards */}
            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeProducts.map((p, idx) => {
                const s = deriveSensory(p);
                const c = SERIES_COLORS[idx % SERIES_COLORS.length];
                const pricePerKg = estimatePricePerKg(p);
                const costPerCup = Math.round((pricePerKg / 1000) * brewPreset.gramsPerCup);
                const grossMarginPct = Math.max(
                  0,
                  Math.round(((brewPreset.cafeMenuPriceVnd - costPerCup) / brewPreset.cafeMenuPriceVnd) * 100)
                );

                return (
                  <div
                    key={p.slug}
                    onMouseEnter={() => setHoveredSlug(p.slug)}
                    onMouseLeave={() => setHoveredSlug(null)}
                    className={`rounded-2xl bg-white dark:bg-[#15201B] border p-4 flex flex-col justify-between gap-4 transition-all ${
                      hoveredSlug === p.slug
                        ? 'border-[#00552B] dark:border-[#C6A667] shadow-md'
                        : 'border-[#1A1A1A]/10 dark:border-white/10'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#00552B] dark:text-[#C6A667]">
                          <span className={`w-2 h-2 rounded-full ${c.badge}`} />
                          {p.sku}
                        </span>
                        <span className="opacity-60">{p.origin_region || 'Tây Nguyên'}</span>
                      </div>

                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className="block aspect-[4/3] rounded-xl overflow-hidden bg-[#FAF8F4] dark:bg-[#0E1612]"
                      >
                        <MediaImage
                          imageKey={p.image_key}
                          alt={lang === 'vi' ? p.name_vi : p.name_en}
                          className="w-full h-full object-cover"
                        />
                      </Link>

                      <div>
                        <Link
                          to={localePath(`/product/${p.slug}`)}
                          className="font-serif font-bold text-base hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-2"
                        >
                          {lang === 'vi' ? p.name_vi : p.name_en}
                        </Link>
                        <p className="text-xs opacity-70 mt-0.5 line-clamp-1">
                          {lang === 'vi' ? p.roast_profile_vi || '100% Rang Mộc' : p.roast_profile_en || '100% Pure Roast'}
                        </p>
                      </div>

                      {/* Cost per Cup Economics Box */}
                      <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/18 dark:border-[#C6A667]/25 p-3 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="opacity-75">{t('Giá vốn hạt / ly', 'Bean Cost / Cup')}</span>
                          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            ≈ {formatPrice(costPerCup)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="opacity-75">
                            {t(`Biên gộp (bán ${(brewPreset.cafeMenuPriceVnd / 1000).toFixed(0)}k)`, `Gross Margin`)}
                          </span>
                          <span className="font-mono font-bold tabular-nums">{grossMarginPct}%</span>
                        </div>
                      </div>

                      {/* Sensory Bars */}
                      <div className="space-y-1.5 text-[11px]">
                        {[
                          { label: t('Độ đậm (Body)', 'Body'), val: s.body },
                          { label: t('Hương thơm', 'Aroma'), val: s.aroma },
                          { label: t('Hậu ngọt', 'Sweetness'), val: s.sweetness },
                          { label: t('Chua thanh', 'Acidity'), val: s.acidity },
                          { label: 'Caffeine', val: s.caffeine },
                        ].map((bar) => (
                          <div key={bar.label} className="space-y-0.5">
                            <div className="flex justify-between">
                              <span className="opacity-70">{bar.label}</span>
                              <span className="font-mono font-bold tabular-nums">{bar.val}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#1A1A1A]/10 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${bar.val}%`, backgroundColor: c.stroke }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[#1A1A1A]/10 dark:border-white/10 text-xs space-y-1">
                        <p className="text-[11px] opacity-60 inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-[#C6A667]" />
                          {t('Nốt hương nổi bật', 'Tasting Notes')}
                        </p>
                        <p className="font-medium text-[#00552B] dark:text-[#C6A667]">
                          {lang === 'vi'
                            ? p.tasting_notes_vi || 'Socola đen, caramel, hậu ngọt sạch'
                            : p.tasting_notes_en || 'Dark chocolate, caramel, clean finish'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#1A1A1A]/10 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(p)}
                        className="w-full py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{t('Thêm vào giỏ', 'Add to Cart')}</span>
                      </button>
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className="block text-center py-1.5 rounded-lg border border-[#1A1A1A]/12 dark:border-white/12 text-xs font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
                      >
                        {t('Xem hồ sơ sản phẩm', 'View Product Dossier')}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Market Benchmark: ROAR Pure Roast vs 45K Cafe Chains vs Adulterated Coffee */}
        <MarketComparisonMatrix />

        {/* Quick B2B Callout */}
        <div className="rounded-2xl bg-[#10241C] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#C6A667] inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>{t('Dành cho chủ quán & chuỗi Café', 'For Café Owners & Multi-Branch Chains')}</span>
            </p>
            <p className="font-serif text-lg sm:text-xl font-bold">
              {t('Muốn thử trực tiếp 3 dòng hạt vừa so sánh tại quầy bar quán bạn?', 'Want to test these 3 roasts on your café bar?')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={localePath('/mau-thu-quan-cafe')}
              className="px-4 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d6b779] text-[#111] text-xs font-bold transition-colors"
            >
              {t('Đặt bộ 3 mẫu thử 200g', 'Order 3×200g Sample Kit')}
            </Link>
            <Link
              to={localePath('/chuoi-quan-chi-nhanh')}
              className="px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold transition-colors"
            >
              {t('Mở Cổng Chuỗi Nhiều Chi Nhánh', 'Open Multi-Branch Portal')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
