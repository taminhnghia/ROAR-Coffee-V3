import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Scale, ScanBarcode, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { useCompareProducts } from '../lib/compareStore';
import { MediaImage } from './MediaImage';
import { isGiftOrVoucherOrMerchProduct } from '../lib/dossiers/merchandiseDossiers';
import { completeQuestStep } from '../lib/dailyQuestEngine';

const COMPARE_SERIES_COLORS = [
  { stroke: '#00552B', fill: 'rgba(0, 85, 43, 0.24)', dot: '#00552B', badge: 'bg-[#00552B]' },
  { stroke: '#C6A667', fill: 'rgba(198, 166, 103, 0.26)', dot: '#C6A667', badge: 'bg-[#C6A667]' },
  { stroke: '#D97706', fill: 'rgba(217, 119, 6, 0.22)', dot: '#D97706', badge: 'bg-[#D97706]' },
];

function deriveSensoryScores(p: Product) {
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

function estimateCostPerCupVnd(p: Product): number | null {
  if (p.category === 'pepper' || isGiftOrVoucherOrMerchProduct(p)) return null;
  if (p.category === 'roasted_beans' || (p.pricing_tiers && p.pricing_tiers.length > 0)) {
    return Math.round((p.price_vnd / 1000) * 20);
  }
  const firstVar = p.variants?.[0];
  const label = (firstVar?.label || '').toLowerCase();
  const basePrice = firstVar?.priceVnd || p.price_vnd;
  if (label.includes('1kg') || label.includes('1000g')) return Math.round((basePrice / 1000) * 20);
  if (label.includes('500g')) return Math.round((basePrice / 500) * 20);
  if (label.includes('250g')) return Math.round((basePrice / 250) * 20);
  if (p.category === 'instant') return Math.round(basePrice / 16);
  return Math.round((basePrice / 250) * 20);
}

const CompareRadarChart: React.FC<{
  items: Product[];
  hoveredSlug: string | null;
  onHover: (slug: string | null) => void;
}> = ({ items, hoveredSlug, onHover }) => {
  const { lang, t } = useI18n();
  const axes = [
    { key: 'body' as const, label: t('Độ đậm', 'Body') },
    { key: 'aroma' as const, label: t('Hương thơm', 'Aroma') },
    { key: 'sweetness' as const, label: t('Hậu ngọt', 'Sweet') },
    { key: 'acidity' as const, label: t('Chua thanh', 'Acidity') },
    { key: 'caffeine' as const, label: 'Caffeine' },
  ];

  const cx = 140;
  const cy = 114;
  const maxR = 76;

  const pointFor = (axisIdx: number, pct: number) => {
    const angle = -Math.PI / 2 + (axisIdx * 2 * Math.PI) / axes.length;
    const r = (pct / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const rings = [25, 50, 75, 100];

  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        viewBox="0 0 280 228"
        className="w-full max-w-[270px] h-auto select-none"
        role="img"
        aria-label={t('Biểu đồ Radar đối chiếu 5 chỉ số hương vị', '5-axis Flavor Comparison Radar Chart')}
      >
        {rings.map((ring) => {
          const pts = axes.map((_, i) => {
            const pt = pointFor(i, ring);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          });
          return (
            <polygon
              key={ring}
              points={pts.join(' ')}
              fill="none"
              stroke="currentColor"
              className="text-[#202020]/12 dark:text-white/15"
              strokeWidth={ring === 100 ? 1.2 : 0.8}
              strokeDasharray={ring === 100 ? undefined : '2 2'}
            />
          );
        })}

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
                className="text-[#202020]/12 dark:text-white/15"
                strokeWidth="0.9"
              />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[#202020]/75 dark:fill-[#F1EFEA]/80 text-[10px] font-semibold"
              >
                {ax.label}
              </text>
            </g>
          );
        })}

        {items.map((p, idx) => {
          const scores = deriveSensoryScores(p);
          const color = COMPARE_SERIES_COLORS[idx % COMPARE_SERIES_COLORS.length];
          const isDimmed = hoveredSlug !== null && hoveredSlug !== p.slug;
          const pts = axes.map((ax, i) => pointFor(i, scores[ax.key]));
          const polyStr = pts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
          return (
            <g
              key={p.slug}
              className="transition-opacity duration-200 cursor-pointer"
              style={{ opacity: isDimmed ? 0.22 : 1 }}
              onMouseEnter={() => onHover(p.slug)}
              onMouseLeave={() => onHover(null)}
            >
              <polygon
                points={polyStr}
                fill={color.fill}
                stroke={color.stroke}
                strokeWidth={hoveredSlug === p.slug ? 2.6 : 1.9}
                strokeLinejoin="round"
              />
              {pts.map((pt, ptIdx) => (
                <circle
                  key={`${p.slug}-${ptIdx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredSlug === p.slug ? 3.5 : 2.6}
                  fill={color.dot}
                  stroke="#FFFFFF"
                  strokeWidth="1"
                />
              ))}
            </g>
          );
        })}
      </svg>

      {/* Interactive Hover Legend */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {items.map((p, idx) => {
          const color = COMPARE_SERIES_COLORS[idx % COMPARE_SERIES_COLORS.length];
          const active = hoveredSlug === p.slug;
          return (
            <button
              key={p.slug}
              type="button"
              onMouseEnter={() => onHover(p.slug)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onHover(active ? null : p.slug)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                active
                  ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#202020] dark:text-white'
                  : 'border-[#202020]/10 dark:border-white/12 bg-white dark:bg-[#16221C] text-[#202020]/75 dark:text-[#F1EFEA]/80'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color.badge}`} />
              <span className="max-w-[140px] truncate">{lang === 'vi' ? p.name_vi : p.name_en}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const CoffeeCompareButton: React.FC<{ product: Product; compact?: boolean }> = ({ product, compact = false }) => {
  const { t } = useI18n();
  const { showToast } = useStore();
  const { isCompared, toggle } = useCompareProducts();
  const active = isCompared(product.slug);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = toggle(product);
    if (res.full) {
      showToast(t('Bạn chỉ có thể so sánh tối đa 3 sản phẩm cùng lúc.', 'You can compare up to 3 products at once.'));
    } else if (res.added) {
      showToast(t('Đã thêm vào bảng so sánh cà phê.', 'Added to coffee comparison.'));
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      title={t('So sánh sản phẩm', 'Compare product')}
      className={`inline-flex items-center justify-center gap-1 rounded border text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5'
      } ${
        active
          ? 'bg-[#00552B] text-white border-[#00552B]'
          : 'bg-white/90 dark:bg-[#0E1512]/90 text-[#202020]/75 dark:text-[#F1EFEA]/80 border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667]'
      }`}
    >
      <Scale className="w-3.5 h-3.5 shrink-0" />
      <span>{active ? t('Đang so sánh', 'Comparing') : t('So sánh', 'Compare')}</span>
    </button>
  );
};

export const CoffeeCompareDock: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, showToast } = useStore();
  const { items, maxItems, remove, clear } = useCompareProducts();
  const [modalOpen, setModalOpen] = useState(false);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const verdict = useMemo(() => {
    if (items.length < 2) return null;
    const scored = items.map((p) => ({
      p,
      s: deriveSensoryScores(p),
      cost: estimateCostPerCupVnd(p),
    }));
    const boldest = [...scored].sort((a, b) => b.s.body + b.s.caffeine - (a.s.body + a.s.caffeine))[0];
    const sweetestAroma = [...scored].sort((a, b) => b.s.aroma + b.s.sweetness - (a.s.aroma + a.s.sweetness))[0];
    const withCost = scored.filter((x) => x.cost !== null);
    const bestValue = withCost.length >= 2 ? [...withCost].sort((a, b) => (a.cost || 0) - (b.cost || 0))[0] : null;
    return { boldest, sweetestAroma, bestValue };
  }, [items]);

  if (items.length === 0) return null;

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

  return (
    <>
      {/* Floating Compare Dock */}
      <div className="fixed bottom-16 lg:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl bg-[#101A15] text-[#F8F5EF] border border-[#C6A667]/45 rounded-xl shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-x-auto">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#C6A667] shrink-0">
            <Scale className="w-4 h-4" />
            <span className="font-mono tabular-nums">
              {items.length}/{maxItems}
            </span>
          </div>
          {items.map((p) => (
            <div
              key={p.slug}
              className="flex items-center gap-1.5 bg-white/10 rounded-lg pl-1 pr-2 py-1 shrink-0 max-w-[165px]"
            >
              <div className="w-6 h-6 rounded overflow-hidden shrink-0 bg-black/30">
                <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
              </div>
              <span className="text-[11px] font-medium truncate">
                {lang === 'vi' ? p.name_vi : p.name_en}
              </span>
              <button
                type="button"
                onClick={() => remove(p.slug)}
                aria-label={t('Bỏ khỏi so sánh', 'Remove from compare')}
                className="text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={clear}
            className="text-[11px] text-white/65 hover:text-white px-2 py-1.5 cursor-pointer"
          >
            {t('Xóa hết', 'Clear')}
          </button>
          <Link
            to={localePath(`/so-sanh-ca-phe?slugs=${encodeURIComponent(items.map((x) => x.slug).join(','))}`)}
            className="px-3 py-1.5 rounded-lg border border-white/20 hover:border-[#C6A667] text-white/90 hover:text-[#C6A667] text-xs font-semibold whitespace-nowrap transition-colors"
          >
            {t('Mở trang so sánh', 'Full Matrix')}
          </Link>
          <button
            type="button"
            onClick={() => {
              setModalOpen(true);
              completeQuestStep('compare_or_community');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d7b97b] text-[#111111] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            {t('So sánh Radar', 'Compare Radar')}
          </button>
        </div>
      </div>

      {/* Side-by-Side Comparison Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#141E19] text-[#202020] dark:text-[#F1EFEA] w-full max-w-5xl max-h-[90vh] rounded-2xl border border-[#202020]/15 dark:border-[#C6A667]/30 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#202020]/10 dark:border-white/10">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-semibold">
                  ROAR COFFEE® · {t('SO SÁNH TRỰC QUAN', 'SIDE-BY-SIDE COMPARE')}
                </p>
                <h2 className="text-lg font-bold">
                  {t('Đối Chiếu Hương Vị, Mức Rang & Chi Phí / Ly', 'Compare Flavor Profile, Roast & Cost per Cup')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-[#202020]/15 dark:border-white/15 flex items-center justify-center hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-auto p-5 space-y-5">
              {/* Interactive 5-Axis Overlay Radar + Auto Taste Verdict */}
              {items.length >= 2 && (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-5">
                    <CompareRadarChart items={items} hoveredSlug={hoveredSlug} onHover={setHoveredSlug} />
                  </div>
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                      <Sparkles className="w-4 h-4" />
                      <span>{t('Gợi ý chọn nhanh theo gu từ biểu đồ Radar', 'Smart Radar Recommendation')}</span>
                    </div>
                    {verdict && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/8 dark:border-white/10 p-3 space-y-1">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold inline-flex items-center gap-1">
                            <Award className="w-3 h-3" />
                            {t('Đậm đà & Tỉnh táo nhất', 'Boldest & Highest Caffeine')}
                          </span>
                          <p className="font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                            {lang === 'vi' ? verdict.boldest.p.name_vi : verdict.boldest.p.name_en}
                          </p>
                          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                            {t(
                              `Body ${verdict.boldest.s.body}/100 · Caffeine ${verdict.boldest.s.caffeine}/100`,
                              `Body ${verdict.boldest.s.body}/100 · Caffeine ${verdict.boldest.s.caffeine}/100`
                            )}
                          </p>
                        </div>

                        <div className="rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/8 dark:border-white/10 p-3 space-y-1">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C6A667] font-bold inline-flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            {t('Thơm thanh & Hậu ngọt nhất', 'Most Aromatic & Sweet')}
                          </span>
                          <p className="font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                            {lang === 'vi' ? verdict.sweetestAroma.p.name_vi : verdict.sweetestAroma.p.name_en}
                          </p>
                          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                            {t(
                              `Hương ${verdict.sweetestAroma.s.aroma}/100 · Ngọt ${verdict.sweetestAroma.s.sweetness}/100`,
                              `Aroma ${verdict.sweetestAroma.s.aroma}/100 · Sweet ${verdict.sweetestAroma.s.sweetness}/100`
                            )}
                          </p>
                        </div>

                        {verdict.bestValue && verdict.bestValue.cost !== null && (
                          <div className="sm:col-span-2 rounded-lg bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/20 dark:border-[#C6A667]/30 px-3 py-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#003D25] dark:text-[#F3D79B]">
                              {t('Tối ưu chi phí mỗi ly (20g):', 'Best Value per Cup (20g):')}{' '}
                              <strong className="font-bold">
                                {lang === 'vi' ? verdict.bestValue.p.name_vi : verdict.bestValue.p.name_en}
                              </strong>
                            </span>
                            <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                              ≈ {formatPrice(verdict.bestValue.cost)}/{t('ly', 'cup')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      {t(
                        'Rê chuột hoặc chạm vào tên sản phẩm bên biểu đồ để làm nổi bật từng lớp hương vị.',
                        'Hover or tap a product badge below the radar to isolate its flavor polygon.'
                      )}
                    </p>
                  </div>
                </div>
              )}

              <div
                className="grid gap-4"
                style={{ gridTemplateColumns: `repeat(${items.length}, minmax(230px, 1fr))` }}
              >
                {items.map((p, idx) => {
                  const sensory = deriveSensoryScores(p);
                  const costCup = estimateCostPerCupVnd(p);
                  const seriesColor = COMPARE_SERIES_COLORS[idx % COMPARE_SERIES_COLORS.length];
                  const isHighlighted = hoveredSlug === p.slug;
                  return (
                    <div
                      key={p.slug}
                      onMouseEnter={() => setHoveredSlug(p.slug)}
                      onMouseLeave={() => setHoveredSlug(null)}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                        isHighlighted
                          ? 'border-[#00552B] dark:border-[#C6A667] ring-1 ring-[#00552B]/25 dark:ring-[#C6A667]/30 bg-white dark:bg-[#16221C]'
                          : 'border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#00552B] dark:text-[#C6A667]">
                            <span className={`w-2 h-2 rounded-full ${seriesColor.badge}`} />
                            {p.sku}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              remove(p.slug);
                              if (items.length <= 1) setModalOpen(false);
                            }}
                            className="text-[#202020]/45 dark:text-white/45 hover:text-red-600 cursor-pointer"
                            title={t('Bỏ sản phẩm', 'Remove')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <Link
                          to={localePath(`/product/${p.slug}`)}
                          onClick={() => setModalOpen(false)}
                          className="block aspect-[4/3] rounded-lg overflow-hidden bg-white dark:bg-[#16221C]"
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
                            onClick={() => setModalOpen(false)}
                            className="font-bold text-sm hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-2"
                          >
                            {lang === 'vi' ? p.name_vi : p.name_en}
                          </Link>
                          <p className="font-mono font-bold text-base text-[#00552B] dark:text-[#C6A667] mt-1 tabular-nums">
                            {formatPrice(p.price_vnd, p.price_usd)}
                            {p.category === 'roasted_beans' && <span className="text-xs font-normal">/kg</span>}
                          </p>
                          {costCup !== null && (
                            <p className="text-[11px] font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
                              ≈ {formatPrice(costCup)} / {t('ly (20g)', 'cup (20g)')}
                            </p>
                          )}
                        </div>

                        {/* Sensory Bars */}
                        <div className="space-y-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                          {[
                            { label: t('Độ đậm (Body)', 'Body'), val: sensory.body },
                            { label: t('Hương thơm', 'Aroma'), val: sensory.aroma },
                            { label: t('Hậu vị ngọt', 'Sweetness'), val: sensory.sweetness },
                            { label: t('Độ chua thanh', 'Acidity'), val: sensory.acidity },
                            { label: 'Caffeine', val: sensory.caffeine },
                          ].map((m) => (
                            <div key={m.label} className="space-y-0.5">
                              <div className="flex justify-between text-[11px]">
                                <span className="opacity-70">{m.label}</span>
                                <span className="font-mono font-bold tabular-nums">{m.val}/100</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{ width: `${m.val}%`, backgroundColor: seriesColor.stroke }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Key Specs */}
                        <dl className="space-y-1.5 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
                          <div className="flex justify-between gap-2">
                            <dt className="opacity-60">{t('Dòng hạt', 'Type')}</dt>
                            <dd className="font-medium text-right">{p.coffee_type || 'Specialty Blend'}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="opacity-60">{t('Vùng trồng', 'Origin')}</dt>
                            <dd className="font-medium text-right">{p.origin_region || 'Tây Nguyên'}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="opacity-60">{t('Mức rang', 'Roast')}</dt>
                            <dd className="font-medium text-right line-clamp-1">
                              {lang === 'vi' ? p.roast_profile_vi || 'Rang vừa-đậm' : p.roast_profile_en || 'Medium-Dark'}
                            </dd>
                          </div>
                          <div>
                            <dt className="opacity-60 mb-0.5">{t('Nốt hương', 'Tasting Notes')}</dt>
                            <dd className="font-medium text-[#00552B] dark:text-[#C6A667]">
                              {lang === 'vi' ? p.tasting_notes_vi || 'Socola đen, caramel' : p.tasting_notes_en || 'Dark chocolate, caramel'}
                            </dd>
                          </div>
                          {(p.variants?.[0]?.barcode || p.barcode) && (
                            <div className="flex justify-between gap-2 items-center">
                              <dt className="opacity-60 inline-flex items-center gap-1">
                                <ScanBarcode className="w-3 h-3" />
                                <span>GS1 EAN-13</span>
                              </dt>
                              <dd className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                                {p.variants?.[0]?.barcode || p.barcode}
                              </dd>
                            </div>
                          )}
                          {p.pricing_tiers && p.pricing_tiers.length > 0 && (() => {
                            const lowest = p.pricing_tiers[p.pricing_tiers.length - 1];
                            return (
                              <div className="flex justify-between gap-2 items-center">
                                <dt className="opacity-60">{t('Giá sỉ 5 bậc', '5-Tier Wholesale')}</dt>
                                <dd className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                                  {t('Từ', 'From')} {formatPrice(lowest.priceVnd, lowest.priceUsd)}
                                </dd>
                              </div>
                            );
                          })()}
                          {p.brewing_methods && p.brewing_methods.length > 0 && (
                            <div>
                              <dt className="opacity-60 mb-0.5">{t('Cách pha hợp nhất', 'Best Brewing')}</dt>
                              <dd className="font-medium">{p.brewing_methods.slice(0, 3).join(' · ')}</dd>
                            </div>
                          )}
                        </dl>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(p)}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{t('Thêm vào giỏ', 'Add to Cart')}</span>
                          </button>
                          <Link
                            to={localePath(`/product/${p.slug}`)}
                            onClick={() => setModalOpen(false)}
                            className="py-2 px-3 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:bg-white dark:hover:bg-white/10 whitespace-nowrap"
                          >
                            {t('Chi tiết', 'Details')}
                          </Link>
                        </div>
                        <Link
                          to={localePath('/ghep-cap-ca-phe-hat')}
                          onClick={() => setModalOpen(false)}
                          className="block text-center text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                        >
                          {t('Ghép cặp Hạt & Cacao (-10% ROARCOMBO10) →', 'Pair with Nuts & Cacao (-10% ROARCOMBO10) →')}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
