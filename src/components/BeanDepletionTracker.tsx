import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  Coffee,
  Plus,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

interface DepletionConfig {
  productId: number;
  bagGrams: number;
  cupsPerDay: number;
  gramsPerCup: number;
  openedDate: string;
  grindLabel: string;
  extraCupsLogged?: number;
}

const STORAGE_KEY = 'roar_bean_depletion_tracker_v1';

function defaultOpenedDate(): string {
  return new Date(Date.now() - 9 * 86400000).toISOString().slice(0, 10);
}

interface BeanDepletionTrackerProps {
  recentOrders?: any[];
}

export const BeanDepletionTracker: React.FC<BeanDepletionTrackerProps> = ({ recentOrders = [] }) => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [config, setConfig] = useState<DepletionConfig>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as DepletionConfig;
    } catch {
      // ignore
    }
    return {
      productId: 0,
      bagGrams: 500,
      cupsPerDay: 2,
      gramsPerCup: 18,
      openedDate: defaultOpenedDate(),
      grindLabel: 'Xay Phin truyền thống',
    };
  });

  useEffect(() => {
    fetchProductsWithFallback().then((list) => {
      const coffeeOnly = list.filter((p) => p.status !== 'draft');
      setProducts(coffeeOnly);
      if (!config.productId && coffeeOnly.length > 0) {
        // Prefer latest ordered product if matched
        const firstOrderItem = recentOrders?.[0]?.items?.[0];
        const matched =
          (firstOrderItem?.product_id && coffeeOnly.find((p) => p.id === Number(firstOrderItem.product_id))) ||
          coffeeOnly[0];
        setConfig((prev) => ({
          ...prev,
          productId: matched.id,
          grindLabel: firstOrderItem?.variant_label || prev.grindLabel,
        }));
      }
    });
  }, [recentOrders?.length]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
  }, [config]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === config.productId) || products[0] || null,
    [products, config.productId]
  );

  const metrics = useMemo(() => {
    const openedMs = new Date(`${config.openedDate}T00:00:00`).getTime();
    const daysElapsed = Math.max(0, Math.floor((Date.now() - (Number.isFinite(openedMs) ? openedMs : Date.now())) / 86400000));
    const dailyGrams = Math.max(5, config.cupsPerDay * config.gramsPerCup);
    const extraGrams = Math.max(0, Number(config.extraCupsLogged || 0)) * config.gramsPerCup;
    const consumedGrams = Math.min(config.bagGrams, daysElapsed * dailyGrams + extraGrams);
    const remainingGrams = Math.max(0, config.bagGrams - consumedGrams);
    const pctRemaining = config.bagGrams > 0 ? Math.round((remainingGrams / config.bagGrams) * 100) : 0;
    const daysLeft = Math.floor(remainingGrams / dailyGrams);
    const cupsLeft = Math.floor(remainingGrams / Math.max(1, config.gramsPerCup));
    const isLow = daysLeft <= 4;

    const fullBagDays = Math.round(config.bagGrams / dailyGrams);
    const suggestedCycleDays = fullBagDays <= 16 ? 14 : fullBagDays <= 24 ? 21 : 30;
    const freshnessPhase: 'degas' | 'peak' | 'aging' =
      daysElapsed <= 3 ? 'degas' : daysElapsed <= 21 ? 'peak' : 'aging';

    return {
      daysElapsed,
      dailyGrams,
      remainingGrams,
      pctRemaining,
      daysLeft,
      cupsLeft,
      isLow,
      suggestedCycleDays,
      freshnessPhase,
    };
  }, [config]);

  const handleOneClickReorder = () => {
    if (!activeProduct) return;
    addToCart({
      productId: activeProduct.id,
      slug: activeProduct.slug,
      sku: activeProduct.sku,
      nameVi: activeProduct.name_vi,
      nameEn: activeProduct.name_en || activeProduct.name_vi,
      variantLabel: config.grindLabel || 'Nguyên hạt (Whole Bean)',
      unitPriceVnd: Number(activeProduct.price_vnd || 0),
      unitPriceUsd: Number(activeProduct.price_usd || Math.round((activeProduct.price_vnd || 0) / 25400)),
      quantity: 1,
      imageKey: activeProduct.image_key || '',
      unit: activeProduct.category === 'green_bean' ? 'kg' : 'unit',
      pricingTiers: activeProduct.pricing_tiers,
    });
    setCartOpen(true);
    showToast(
      t(
        `Đã thêm nhanh ${activeProduct.name_vi} (${config.grindLabel}) vào giỏ hàng.`,
        `Added ${activeProduct.name_en || activeProduct.name_vi} to cart for 1-click reorder.`
      )
    );
  };

  return (
    <section className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('Theo dõi lượng hạt tại nhà · Tái đặt thông minh', 'Smart Bean Depletion Tracker')}
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#111111] dark:text-white mt-0.5">
            {t('Bình Hạt Cà Phê Của Bạn Còn Khoảng', 'Your Coffee Jar Has About')}{' '}
            <span className={`font-mono tabular-nums ${metrics.isLow ? 'text-amber-600 dark:text-amber-400' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
              {metrics.daysLeft} {t('ngày', 'days')}
            </span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setConfig((prev) => ({
                ...prev,
                extraCupsLogged: Number(prev.extraCupsLogged || 0) + 1,
              }));
              showToast(
                t(
                  `Đã trừ thêm 1 ly (${config.gramsPerCup}g) khỏi bình hạt tại nhà.`,
                  `Logged +1 brewed cup (-${config.gramsPerCup}g) from your jar.`
                )
              );
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-xs font-semibold text-[#111111] dark:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Vừa pha +1 ly', 'Log +1 Cup')}</span>
          </button>

          <button
            type="button"
            onClick={handleOneClickReorder}
            disabled={!activeProduct}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {t('Đặt lại 1 chạm', '1-Click Reorder')}
              {activeProduct ? ` · ${formatPrice(activeProduct.price_vnd)}` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Visual Depletion Gauge + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Jar Gauge */}
        <div className="lg:col-span-5 flex items-center gap-4">
          <div className="w-16 h-24 rounded-b-xl rounded-t-md border-2 border-[#202020]/20 dark:border-white/25 bg-[#F8F5EF] dark:bg-[#0E1712] relative overflow-hidden shrink-0">
            <div className="absolute top-0 inset-x-0 h-2 bg-[#202020]/15 dark:bg-white/20" />
            <div
              className={`absolute bottom-0 inset-x-0 transition-all duration-300 ${
                metrics.isLow ? 'bg-amber-600/85' : 'bg-[#00552B]/85 dark:bg-[#C6A667]/85'
              }`}
              style={{ height: `${Math.max(4, metrics.pctRemaining)}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <Coffee className="w-5 h-5 text-white drop-shadow-xs" />
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            <p className="text-sm font-bold font-mono tabular-nums text-[#111111] dark:text-white">
              {metrics.remainingGrams}g / {config.bagGrams}g ({metrics.pctRemaining}%)
            </p>
            <p className="text-xs text-[#202020]/70 dark:text-white/70">
              {t('Còn khoảng', 'Approx.')} <strong className="font-mono">{metrics.cupsLeft}</strong> {t('ly', 'cups')} · {metrics.dailyGrams}g/{t('ngày', 'day')}
            </p>
            {metrics.isLow ? (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Sắp hết hạt — nên đặt ngay để kịp thời gian degas 24–48h.', 'Running low — reorder now for optimal degas time.')}</span>
              </p>
            ) : metrics.freshnessPhase === 'degas' ? (
              <p className="text-xs text-[#00552B] dark:text-[#C6A667]">
                {t(`Ngày ${metrics.daysElapsed} · Đang xả khí CO₂ (Degas), thơm bùng từ ngày thứ 4.`, `Day ${metrics.daysElapsed} · Degassing CO₂, peak bloom starts Day 4.`)}
              </p>
            ) : metrics.freshnessPhase === 'aging' ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {t(`Đã khui ${metrics.daysElapsed} ngày · Nên ưu tiên pha sớm để giữ trọn hương thơm.`, `Opened ${metrics.daysElapsed} days ago · Brew soon to preserve aromatics.`)}
              </p>
            ) : (
              <p className="text-xs text-[#00552B] dark:text-[#C6A667]">
                {t(`Đã khui ${metrics.daysElapsed} ngày · Đỉnh hương vị (Peak Aroma Window).`, `Opened ${metrics.daysElapsed} days ago · Peak Aroma Window.`)}
              </p>
            )}
          </div>
        </div>

        {/* Editable Consumption Settings */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="col-span-2">
            <label className="block text-[11px] font-medium text-[#202020]/65 dark:text-white/65 mb-1">
              {t('Dòng hạt đang dùng', 'Current Coffee')}
            </label>
            <select
              value={config.productId}
              onChange={(e) => setConfig({ ...config, productId: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs text-[#111111] dark:text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {lang === 'en' ? p.name_en || p.name_vi : p.name_vi}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#202020]/65 dark:text-white/65 mb-1">
              {t('Khối lượng túi', 'Bag Weight')}
            </label>
            <select
              value={config.bagGrams}
              onChange={(e) => setConfig({ ...config, bagGrams: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs font-mono"
            >
              <option value={250}>250g</option>
              <option value={500}>500g</option>
              <option value={1000}>1,000g</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#202020]/65 dark:text-white/65 mb-1">
              {t('Số ly / ngày', 'Cups / Day')}
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={config.cupsPerDay}
              onChange={(e) => setConfig({ ...config, cupsPerDay: Math.max(1, Number(e.target.value) || 1) })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#202020]/65 dark:text-white/65 mb-1">
              {t('Gram / ly', 'Grams / Cup')}
            </label>
            <input
              type="number"
              min={8}
              max={40}
              value={config.gramsPerCup}
              onChange={(e) => setConfig({ ...config, gramsPerCup: Math.max(8, Number(e.target.value) || 18) })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#202020]/65 dark:text-white/65 mb-1">
              {t('Ngày khui túi', 'Opened Date')}
            </label>
            <input
              type="date"
              value={config.openedDate}
              onChange={(e) => setConfig({ ...config, openedDate: e.target.value })}
              className="w-full px-2 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
          </div>

          <div className="col-span-2 flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-[11px] font-medium text-[#202020]/65 dark:text-white/65 mb-1">
                {t('Độ xay mặc định khi đặt lại', 'Preferred Grind')}
              </label>
              <select
                value={config.grindLabel}
                onChange={(e) => setConfig({ ...config, grindLabel: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs"
              >
                <option value="Nguyên hạt (Whole Bean)">{t('Nguyên hạt (Whole Bean)', 'Whole Bean')}</option>
                <option value="Xay Phin truyền thống">{t('Xay Phin truyền thống', 'Vietnamese Phin Grind')}</option>
                <option value="Xay Máy Espresso">{t('Xay Máy Espresso', 'Espresso Fine Grind')}</option>
                <option value="Xay Pour-over V60">{t('Xay Pour-over V60', 'Pour-over Medium Grind')}</option>
                <option value="Xay Cold Brew">{t('Xay Cold Brew', 'Cold Brew Coarse Grind')}</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({
                  ...prev,
                  openedDate: new Date().toISOString().slice(0, 10),
                  extraCupsLogged: 0,
                }))
              }
              className="p-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[#202020]/70 dark:text-white/70 hover:text-[#00552B] cursor-pointer"
              title={t('Vừa khui túi mới hôm nay', 'Reset to new bag today')}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Smart Subscription Recommendation Strip */}
      <div className="pt-3 border-t border-[#202020]/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
        <p className="text-[#202020]/75 dark:text-white/75 flex items-center gap-1.5">
          <CalendarClock className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <span>
            {t(
              `Với tốc độ uống ${metrics.dailyGrams}g/ngày, chu kỳ giao định kỳ lý tưởng của bạn là mỗi ${metrics.suggestedCycleDays} ngày (giảm thêm -12%, không lo đứt hạt).`,
              `At ${metrics.dailyGrams}g/day, your ideal delivery cadence is every ${metrics.suggestedCycleDays} days (save 12%, never run dry).`
            )}
          </span>
        </p>
        <Link
          to={localePath('/giao-dinh-ky')}
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/6 font-semibold whitespace-nowrap shrink-0"
        >
          {t(`Chuyển sang Gói ${metrics.suggestedCycleDays} ngày (-12%)`, `Switch to ${metrics.suggestedCycleDays}-Day Plan (-12%)`)}
        </Link>
      </div>
    </section>
  );
};
