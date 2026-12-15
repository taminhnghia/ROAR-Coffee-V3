import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Coffee, Moon, ShoppingBag, Sun, Sunrise, Sunset, Timer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

type EnergyGoal = 'boost' | 'focus' | 'gentle';

interface TimeSlotProfile {
  id: 'morning' | 'midday' | 'afternoon' | 'evening';
  titleVi: string;
  titleEn: string;
  tipVi: string;
  tipEn: string;
  defaultGoal: EnergyGoal;
  icon: React.ComponentType<{ className?: string }>;
}

function getCurrentTimeProfile(hour: number): TimeSlotProfile {
  if (hour >= 5 && hour < 11) {
    return {
      id: 'morning',
      titleVi: 'Khung Giờ Sáng Bứt Phá (05:00 – 11:00)',
      titleEn: 'Morning Ignition Window (05:00 – 11:00)',
      tipVi: 'Cortisol vừa ổn định — lý tưởng cho Phin Robusta đậm đà hoặc Espresso 9-bar đánh thức tập trung.',
      tipEn: 'Ideal window for bold Robusta Phin or 9-bar Espresso to kick off deep focus.',
      defaultGoal: 'boost',
      icon: Sunrise,
    };
  }
  if (hour >= 11 && hour < 15) {
    return {
      id: 'midday',
      titleVi: 'Khung Giờ Trưa Giữ Nhịp (11:00 – 15:00)',
      titleEn: 'Midday Steady Focus (11:00 – 15:00)',
      tipVi: 'Chọn Arabica Cầu Đất hoặc Phin Giấy Pour-Over để tỉnh táo êm dịu, không bị bồn chồn sau bữa trưa.',
      tipEn: 'Go for Cau Dat Arabica or Drip Bag pour-over for smooth post-lunch clarity without jitters.',
      defaultGoal: 'focus',
      icon: Sun,
    };
  }
  if (hour >= 15 && hour < 18) {
    return {
      id: 'afternoon',
      titleVi: 'Khung Giờ Chiều Chống Buồn Ngủ (15:00 – 18:00)',
      titleEn: 'Afternoon Recharge (15:00 – 18:00)',
      tipVi: 'Gần ngưỡng cắt caffeine — ưu tiên ly nhẹ 70–95mg (Drip Bag / Hòa tan nhẹ) kết hợp hạt dinh dưỡng.',
      tipEn: 'Approaching caffeine curfew — pick a lighter 70–95mg cup paired with roasted nuts.',
      defaultGoal: 'focus',
      icon: Sunset,
    };
  }
  return {
    id: 'evening',
    titleVi: 'Khung Giờ Tối Nhẹ Nhàng (18:00 – 05:00)',
    titleEn: 'Evening Sleep-Safe Window (18:00 – 05:00)',
    tipVi: 'Bảo vệ giấc ngủ sâu — ưu tiên Cacao nguyên chất, Hạt dinh dưỡng hoặc đặt sẵn hạt cho sáng mai.',
    tipEn: 'Protect deep sleep — choose pure Cacao, healthy nuts, or prep your morning bean order.',
    defaultGoal: 'gentle',
    icon: Moon,
  };
}

export const TimeOfDayCoffeeAdvisor: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast } = useStore();

  const currentHour = new Date().getHours();
  const profile = useMemo(() => getCurrentTimeProfile(currentHour), [currentHour]);

  const [goal, setGoal] = useState<EnergyGoal>(profile.defaultGoal);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback().then((list) => {
      setProducts((list || []).filter((p) => p.status === 'active' && p.category !== 'green_bean' && p.category !== 'gift_voucher'));
    });
  }, []);

  const recommendations = useMemo(() => {
    if (products.length === 0) return [];
    const scored = products.map((p) => {
      const hay = `${p.name_vi} ${p.slug} ${p.category} ${p.sub_category || ''}`.toLowerCase();
      let score = 1;
      let mgLabel = '~110mg caffeine';
      let brewMethod = 'phin';

      if (goal === 'boost') {
        if (hay.includes('robusta') || hay.includes('su-tu') || hay.includes('sư tử') || hay.includes('culi') || hay.includes('espresso')) {
          score += 6;
          mgLabel = '~135–160mg caffeine';
          brewMethod = hay.includes('espresso') ? 'espresso' : 'phin';
        }
        if (p.category === 'roasted' || p.category === 'roasted_beans') score += 2;
      } else if (goal === 'focus') {
        if (p.category === 'drip_bag' || hay.includes('arabica') || hay.includes('cau-dat') || hay.includes('phin giay') || hay.includes('bao-den')) {
          score += 6;
          mgLabel = '~85–105mg caffeine';
          brewMethod = 'v60';
        }
      } else {
        if (p.category === 'nuts_snacks_cacao' || hay.includes('cacao') || hay.includes('hat') || hay.includes('macca') || hay.includes('dieu')) {
          score += 8;
          mgLabel = '0–25mg (Ngủ ngon ✓)';
          brewMethod = 'phin';
        } else if (p.category === 'instant') {
          score += 3;
          mgLabel = '~60mg nhẹ nhàng';
          brewMethod = 'phin';
        }
      }

      return { product: p, score, mgLabel, brewMethod };
    });

    return scored.sort((a, b) => b.score - a.score).slice(0, 3);
  }, [products, goal]);

  const Icon = profile.icon;

  return (
    <section className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Icon className="w-4 h-4" />
            <span>{t(profile.titleVi, profile.titleEn)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{String(currentHour).padStart(2, '0')}:00</span>
          </p>
          <p className="text-xs text-[#202020]/70 dark:text-white/70 max-w-2xl">
            {t(profile.tipVi, profile.tipEn)}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F0E8] dark:bg-white/8 self-start md:self-auto shrink-0">
          {(
            [
              { id: 'boost', vi: 'Tỉnh táo tối đa', en: 'Max Energy' },
              { id: 'focus', vi: 'Êm dịu tập trung', en: 'Smooth Focus' },
              { id: 'gentle', vi: 'Nhẹ / Không mất ngủ', en: 'Sleep-Safe' },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGoal(g.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                goal === g.id
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/70 dark:text-white/70 hover:text-[#00552B]'
              }`}
            >
              {lang === 'en' ? g.en : g.vi}
            </button>
          ))}
        </div>
      </div>

      {recommendations.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {recommendations.map(({ product, mgLabel, brewMethod }) => (
            <div
              key={product.id}
              className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/70 dark:bg-[#0D1511] p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#202020]/60 dark:text-white/60">
                  <span className="inline-flex items-center gap-1 font-medium text-[#00552B] dark:text-[#C6A667]">
                    <Coffee className="w-3 h-3" />
                    <span>{mgLabel}</span>
                  </span>
                  <span className="font-mono font-bold text-[#111111] dark:text-white tabular-nums">
                    {formatPrice(product.price_vnd)}
                  </span>
                </div>
                <Link
                  to={localePath(`/product/${product.slug}`)}
                  className="block text-sm font-bold text-[#111111] dark:text-white hover:text-[#00552B] dark:hover:text-[#C6A667] truncate"
                >
                  {lang === 'en' ? product.name_en || product.name_vi : product.name_vi}
                </Link>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    addToCart({
                      productId: product.id,
                      slug: product.slug,
                      sku: product.sku,
                      nameVi: product.name_vi,
                      nameEn: product.name_en,
                      variantLabel: product.variants?.[0]?.label || '250g',
                      unitPriceVnd: product.variants?.[0]?.priceVnd || product.price_vnd,
                      unitPriceUsd: product.variants?.[0]?.priceUsd || product.price_usd,
                      quantity: 1,
                      imageKey: product.image_key,
                      unit: product.category === 'roasted_beans' ? 'kg' : 'unit',
                      pricingTiers: product.pricing_tiers,
                    });
                    setCartOpen(true);
                    showToast(t(`Đã thêm ${product.name_vi} vào giỏ hàng!`, `Added ${product.name_en || product.name_vi} to cart!`));
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t('Thêm vào giỏ', 'Add to Cart')}</span>
                </button>
                <Link
                  to={localePath(`/dong-ho-pha-che?method=${brewMethod}&recipeTitle=${encodeURIComponent(product.name_vi)}`)}
                  title={t('Mở Đồng Hồ Pha Chế', 'Open Guided Brew Timer')}
                  className="p-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-[#00552B] dark:text-[#C6A667] shrink-0"
                >
                  <Timer className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] text-[#202020]/55 dark:text-white/55 pt-1">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>{t('Tự động điều chỉnh theo giờ thực tế trong ngày của bạn.', 'Automatically adapts to your current local time of day.')}</span>
        </span>
        <Link to={localePath('/lich-caffeine')} className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap">
          {t('Xem Nhật Ký Caffeine & Giấc Ngủ →', 'Open Caffeine & Sleep Planner →')}
        </Link>
      </div>
    </section>
  );
};
