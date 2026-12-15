import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Coffee,
  Flame,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { localizeCoffeeType } from '../lib/i18nHelpers';
import { MediaImage } from './MediaImage';

type BrewPref = 'phin' | 'espresso' | 'instant' | 'beans';
type TastePref = 'bold' | 'balanced' | 'fruity' | 'reserve';
type OccasionPref = 'daily' | 'chill' | 'gift';
type RoastPref = 'light' | 'medium_dark' | 'dark';

const PREF_STORAGE_KEY = 'roar_guest_taste_pref_v1';

interface TasteFinderSectionProps {
  products: Product[];
}

const BREW_OPTIONS: Array<{ id: BrewPref; vi: string; en: string; shortVi: string; shortEn: string }> = [
  { id: 'phin', vi: 'Phin truyền thống đậm đà', en: 'Traditional Vietnamese Phin', shortVi: 'Pha Phin', shortEn: 'Phin' },
  { id: 'espresso', vi: 'Pha máy Espresso / Moka', en: 'Espresso Machine / Moka', shortVi: 'Espresso', shortEn: 'Espresso' },
  { id: 'instant', vi: 'Hòa tan tiện lợi mang đi', en: 'Convenient Instant Stick', shortVi: 'Hòa tan', shortEn: 'Instant' },
  { id: 'beans', vi: 'Hạt rang nguyên chất tự xay', en: 'Whole Roasted Beans (kg)', shortVi: 'Hạt rang', shortEn: 'Whole Bean' },
];

const TASTE_OPTIONS: Array<{ id: TastePref; vi: string; en: string; shortVi: string; shortEn: string }> = [
  { id: 'bold', vi: 'Đậm mạnh, hậu socola đắng', en: 'Bold body, dark cocoa finish', shortVi: 'Đậm mạnh', shortEn: 'Bold' },
  { id: 'balanced', vi: 'Cân bằng, êm dịu dễ uống', en: 'Balanced, smooth daily cup', shortVi: 'Cân bằng', shortEn: 'Balanced' },
  { id: 'fruity', vi: 'Thơm thanh, chua dịu trái cây', en: 'Floral aroma, bright citrus', shortVi: 'Thơm thanh', shortEn: 'Fruity' },
  { id: 'reserve', vi: 'Đặc sản thượng hạng sâu lắng', en: 'Signature Reserve complexity', shortVi: 'Reserve', shortEn: 'Reserve' },
];

const OCCASION_OPTIONS: Array<{ id: OccasionPref; vi: string; en: string; shortVi: string; shortEn: string }> = [
  { id: 'daily', vi: 'Tỉnh táo mỗi sáng', en: 'Daily morning fuel', shortVi: 'Mỗi sáng', shortEn: 'Daily' },
  { id: 'chill', vi: 'Thư giãn cuối tuần', en: 'Weekend slow brew', shortVi: 'Thư giãn', shortEn: 'Slow Brew' },
  { id: 'gift', vi: 'Biếu tặng sang trọng', en: 'Premium gifting', shortVi: 'Biếu tặng', shortEn: 'Gifting' },
];

const ROAST_CHOICES: Array<{ id: RoastPref; vi: string; en: string }> = [
  { id: 'light', vi: 'Rang Sáng', en: 'Light' },
  { id: 'medium_dark', vi: 'Vừa-Đậm', en: 'Medium-Dark' },
  { id: 'dark', vi: 'Rang Đậm', en: 'Dark' },
];

export const TasteFinderSection: React.FC<TasteFinderSectionProps> = ({ products }) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, addToCart, formatPrice, setPendingVoucherCode, showToast } = useStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [brew, setBrew] = useState<BrewPref>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_STORAGE_KEY) || 'null');
      const first = saved?.brewMethods?.[0];
      if (first === 'phin' || first === 'espresso' || first === 'instant' || first === 'beans') return first;
    } catch {}
    return 'phin';
  });
  const [taste, setTaste] = useState<TastePref>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_STORAGE_KEY) || 'null');
      const notes: string[] = Array.isArray(saved?.flavorNotes) ? saved.flavorNotes : [];
      if (notes.includes('fruity')) return 'fruity';
      if (notes.includes('creamy')) return 'balanced';
      if (notes.includes('bold')) return 'bold';
    } catch {}
    return 'bold';
  });
  const [roast, setRoast] = useState<RoastPref>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_STORAGE_KEY) || 'null');
      if (saved?.roastLevel === 'light' || saved?.roastLevel === 'medium_dark' || saved?.roastLevel === 'dark') {
        return saved.roastLevel;
      }
    } catch {}
    return 'medium_dark';
  });
  const [occasion, setOccasion] = useState<OccasionPref>('daily');
  const [showTuner, setShowTuner] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Sync saved preferences when logged in
  useEffect(() => {
    if (!user) return;
    apiFetch('/api/account/preferences')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.preferences) return;
        const firstBrew = d.preferences.brewMethods?.[0];
        if (firstBrew === 'phin' || firstBrew === 'espresso' || firstBrew === 'instant' || firstBrew === 'beans') {
          setBrew(firstBrew);
        }
        if (
          d.preferences.roastLevel === 'light' ||
          d.preferences.roastLevel === 'medium_dark' ||
          d.preferences.roastLevel === 'dark'
        ) {
          setRoast(d.preferences.roastLevel);
        }
        const notes: string[] = Array.isArray(d.preferences.flavorNotes) ? d.preferences.flavorNotes : [];
        if (notes.includes('fruity')) setTaste('fruity');
        else if (notes.includes('creamy')) setTaste('balanced');
        else if (notes.includes('bold')) setTaste('bold');
      })
      .catch(() => {});
  }, [user, apiFetch]);

  const retailPool = useMemo(
    () => products.filter((p) => p.category !== 'green_bean' && p.status === 'active'),
    [products]
  );

  const matchedProducts = useMemo(() => {
    if (retailPool.length === 0) return [];
    const scored = retailPool.map((p) => {
      let score = 0;
      const text = `${p.slug} ${p.name_vi} ${p.name_en} ${p.tasting_notes_vi} ${p.coffee_type} ${p.roast_profile_vi}`.toLowerCase();
      const methods = (p.brewing_methods || []).join(' ').toLowerCase();

      if (brew === 'phin' && (methods.includes('phin') || p.category === 'roasted')) score += 4;
      if (brew === 'espresso' && (methods.includes('espresso') || text.includes('espresso') || p.category === 'roasted_beans')) score += 4;
      if (brew === 'instant' && p.category === 'instant') score += 6;
      if (brew === 'beans' && p.category === 'roasted_beans') score += 6;

      if (taste === 'bold' && (text.includes('robusta') || text.includes('tiger') || text.includes('lion') || text.includes('đậm'))) score += 3;
      if (taste === 'balanced' && (text.includes('blend') || text.includes('fox') || text.includes('culi') || text.includes('gold'))) score += 3;
      if (taste === 'fruity' && (text.includes('arabica') || text.includes('cầu đất') || text.includes('honey') || text.includes('washed'))) score += 4;
      if (taste === 'reserve' && (text.includes('reserve') || text.includes('panther') || text.includes('eagle') || p.price_vnd >= 240000)) score += 4;

      if (roast === 'light' && (text.includes('sáng') || text.includes('light') || text.includes('arabica') || text.includes('washed'))) score += 2;
      if (roast === 'medium_dark' && (text.includes('vừa') || text.includes('medium') || text.includes('cân bằng') || text.includes('blend'))) score += 2;
      if (roast === 'dark' && (text.includes('đậm') || text.includes('dark') || text.includes('robusta') || text.includes('espresso'))) score += 2;

      if (occasion === 'gift' && (text.includes('reserve') || text.includes('panther') || text.includes('gold') || p.price_vnd >= 200000)) score += 2;
      if (occasion === 'chill' && (text.includes('arabica') || text.includes('cold') || text.includes('fox') || text.includes('gold'))) score += 2;
      if (occasion === 'daily' && (p.category === 'roasted' || p.category === 'instant')) score += 2;

      const matchPct = Math.min(99, Math.max(84, 82 + score * 2));
      return { product: p, score, matchPct };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 2);
  }, [retailPool, brew, taste, roast, occasion]);

  if (retailPool.length === 0) return null;

  const persistPrefs = async (nextBrew: BrewPref, nextTaste: TastePref, nextRoast: RoastPref, notify = false) => {
    const payload = {
      brewMethods: [nextBrew],
      roastLevel: nextRoast,
      flavorNotes: [nextTaste === 'balanced' ? 'creamy' : nextTaste === 'reserve' ? 'chocolate' : nextTaste],
    };
    try {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(payload));
    } catch {}

    if (notify) {
      if (user) {
        setSavingPrefs(true);
        try {
          await apiFetch('/api/account/preferences', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } finally {
          setSavingPrefs(false);
        }
      }
      showToast(t('Đã lưu Gu thưởng thức & cập nhật gợi ý!', 'Saved your taste profile & refreshed picks!'));
      setShowTuner(false);
    }
  };

  const handleQuickAdd = (p: Product) => {
    const isKg = p.category === 'roasted_beans' && (p.pricing_tiers?.length || 0) > 0;
    const firstVar = p.variants?.[0];
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      variantLabel: isKg ? '1 kg' : firstVar?.label || 'Standard',
      unitPriceVnd: isKg ? p.pricing_tiers?.[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd,
      unitPriceUsd: isKg ? p.pricing_tiers?.[0]?.priceUsd || p.price_usd : firstVar?.priceUsd || p.price_usd,
      quantity: 1,
      imageKey: p.image_key,
      unit: isKg ? 'kg' : 'unit',
      pricingTiers: isKg ? p.pricing_tiers : undefined,
    });
    setPendingVoucherCode('ROARWELCOME10');
    showToast(t(`Đã thêm ${p.name_vi} & gắn sẵn mã ROARWELCOME10 (-10%)`, `Added ${p.name_en} with ROARWELCOME10 (-10%)`));
  };

  const firstName = user?.fullName?.trim().split(' ').slice(-1)[0];
  const activeBrewLabel = BREW_OPTIONS.find((b) => b.id === brew);
  const activeTasteLabel = TASTE_OPTIONS.find((x) => x.id === taste);

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 sm:py-4">
      <div className="rounded-2xl overflow-hidden border border-[#00552B]/18 dark:border-[#C6A667]/25 bg-white dark:bg-[#131F19] shadow-[0_14px_38px_-22px_rgba(0,61,37,0.38)]">
        {/* Compact Flagship Emerald-Gold Header Strip */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#003D25] via-[#004D2B] to-[#0E1914] border-b border-[#C6A667]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#E6C77A] shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
              {firstName
                ? t(`Gu Riêng Cho ${firstName}`, `Tailored For ${firstName}`)
                : t('Trắc Nghiệm Gu 15 Giây', '15s Taste Match')}
            </span>
            <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
            <h2 className="text-base sm:text-lg font-bold text-[#F8F5EF] tracking-tight leading-snug">
              {t('Chọn Đúng Dòng Cà Phê Hợp Khẩu Vị Bạn', 'Find Your Exact ROAR Roast in 3 Taps')}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTuner((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                showTuner
                  ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                  : 'bg-white/10 hover:bg-white/18 text-[#F8F5EF] border-white/18'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showTuner ? t('Đóng lọc nhanh', 'Close Tuner') : t('Tùy chỉnh Gu', 'Tune Profile')}</span>
            </button>
            <Link
              to={localePath('/personalities')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold text-[#E6C77A] hover:text-white transition-colors whitespace-nowrap"
            >
              <span>{t('8 Linh Vật', '8 Mascots')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Optional Collapsible Inline Taste Profile Tuner */}
        {showTuner && (
          <div className="px-4 sm:px-6 py-3.5 bg-[#F8F5EF] dark:bg-[#0D1712] border-b border-[#202020]/10 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60 mr-1">
                  {t('Cách pha:', 'Brew:')}
                </span>
                {BREW_OPTIONS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setBrew(b.id);
                      persistPrefs(b.id, taste, roast);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      brew === b.id
                        ? 'bg-[#00552B] text-white'
                        : 'bg-white dark:bg-[#16221C] text-[#202020]/75 dark:text-[#F1EFEA]/75 border border-[#202020]/12 dark:border-white/12'
                    }`}
                  >
                    {lang === 'en' ? b.shortEn : b.shortVi}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60 mr-1">
                  {t('Mức rang:', 'Roast:')}
                </span>
                {ROAST_CHOICES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRoast(r.id);
                      persistPrefs(brew, taste, r.id);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      roast === r.id
                        ? 'bg-[#00552B] text-white'
                        : 'bg-white dark:bg-[#16221C] text-[#202020]/75 dark:text-[#F1EFEA]/75 border border-[#202020]/12 dark:border-white/12'
                    }`}
                  >
                    {lang === 'en' ? r.en : r.vi}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={savingPrefs}
              onClick={() => persistPrefs(brew, taste, roast, true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11.5px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingPrefs ? t('Đang lưu...', 'Saving...') : t('Lưu Gu của tôi', 'Save Profile')}</span>
            </button>
          </div>
        )}

        {/* Main Compact 2-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Interactive 3-Step Selector */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4">
            {/* Clickable Compact Stepper Bar */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#202020]/8 dark:border-white/10">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { n: 1 as const, vi: '01 Cách pha', en: '01 Brew' },
                  { n: 2 as const, vi: '02 Gu vị', en: '02 Palate' },
                  { n: 3 as const, vi: '03 Dịp uống', en: '03 Occasion' },
                ].map((tab) => {
                  const isCurrent = step === tab.n;
                  const isDone = step > tab.n;
                  return (
                    <button
                      key={tab.n}
                      type="button"
                      onClick={() => setStep(tab.n)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1 ${
                        isCurrent
                          ? 'bg-[#00552B] text-white shadow-xs'
                          : isDone
                            ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E6C77A]'
                            : 'text-[#202020]/55 dark:text-[#F1EFEA]/55 hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3" />}
                      <span>{lang === 'en' ? tab.en : tab.vi}</span>
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50 tabular-nums shrink-0">
                {step <= 3 ? `${step}/3` : t('Hoàn tất', 'Done')}
              </span>
            </div>

            {/* Active Question & Compact Option Grid */}
            {step === 1 && (
              <div className="space-y-2.5">
                <p className="text-[13px] font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bạn thường pha cà phê theo cách nào?', 'How do you usually brew your coffee?')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BREW_OPTIONS.map((opt) => {
                    const active = brew === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setBrew(opt.id);
                          persistPrefs(opt.id, taste, roast);
                          setStep(2);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-[13px] font-semibold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/7 dark:bg-[#C6A667]/12 text-[#00552B] dark:text-[#E6C77A] shadow-[inset_0_0_0_1px_rgba(0,85,43,0.12)]'
                            : 'border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 hover:bg-[#F8F5EF]/70 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate">{t(opt.vi, opt.en)}</span>
                        <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${active ? 'opacity-100' : 'opacity-45'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Gu vị yêu thích của bạn là gì?', 'Which flavor profile matches your palate?')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {t('← Bước trước', '← Back')}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TASTE_OPTIONS.map((opt) => {
                    const active = taste === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTaste(opt.id);
                          persistPrefs(brew, opt.id, roast);
                          setStep(3);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-[13px] font-semibold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/7 dark:bg-[#C6A667]/12 text-[#00552B] dark:text-[#E6C77A]'
                            : 'border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 hover:bg-[#F8F5EF]/70 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate">{t(opt.vi, opt.en)}</span>
                        <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${active ? 'opacity-100' : 'opacity-45'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Bạn chọn cà phê cho dịp nào?', 'What is the occasion?')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {t('← Bước trước', '← Back')}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {OCCASION_OPTIONS.map((opt) => {
                    const active = occasion === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setOccasion(opt.id);
                          setStep(4);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-[13px] font-semibold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/7 dark:bg-[#C6A667]/12 text-[#00552B] dark:text-[#E6C77A]'
                            : 'border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 hover:bg-[#F8F5EF]/70 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate">{t(opt.vi, opt.en)}</span>
                        <Check className={`w-3.5 h-3.5 shrink-0 ${active ? 'opacity-100' : 'opacity-45'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#003D25]/6 via-[#C6A667]/12 to-transparent dark:from-[#C6A667]/12 dark:via-white/5 border border-[#C6A667]/35 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#00552B] dark:text-[#E6C77A] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Mở khóa mã làm quen ROARWELCOME10 (-10%)', 'Unlocked ROARWELCOME10 (-10% Off)')}</span>
                  </p>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {t('Tự động áp dụng khi bấm "Chọn" sản phẩm gợi ý bên cạnh.', 'Auto-applied when you add a matched roast on the right.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[11.5px] font-semibold inline-flex items-center gap-1.5 hover:border-[#00552B] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('Chọn lại', 'Retake')}</span>
                </button>
              </div>
            )}

            {/* Subtle Bottom Hint Strip */}
            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
              <span>
                {t('Tự động gắn mã', 'Auto-applies')}{' '}
                <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">ROARWELCOME10 (-10%)</strong>{' '}
                {t('khi chọn sản phẩm bên cạnh', 'when you add a match')}
              </span>
              <Link
                to={localePath('/personalities')}
                className="md:hidden font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
              >
                {t('8 Linh Vật →', '8 Mascots →')}
              </Link>
            </div>
          </div>

          {/* Right Live Matched Roasts Panel */}
          <div className="lg:col-span-5 bg-[#F4F0E6] dark:bg-[#0D1612] p-4 sm:p-5 border-t lg:border-t-0 lg:border-l border-[#202020]/10 dark:border-white/10 flex flex-col justify-center gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#E6C77A] inline-flex items-center gap-1.5">
                {step === 4 ? <Flame className="w-3.5 h-3.5" /> : <Coffee className="w-3.5 h-3.5" />}
                <span>{step === 4 ? t('2 Mẻ Rang Chuẩn Gu Nhất', 'Top 2 Matched Roasts') : t('Gợi Ý Trực Tiếp', 'Live Taste Match')}</span>
              </span>
              <span className="text-[10.5px] font-mono font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {lang === 'en'
                  ? `${activeBrewLabel?.shortEn} · ${activeTasteLabel?.shortEn}`
                  : `${activeBrewLabel?.shortVi} · ${activeTasteLabel?.shortVi}`}
              </span>
            </div>

            <div className="space-y-2.5">
              {matchedProducts.map(({ product: p, matchPct }) => (
                <div
                  key={p.id}
                  className="group bg-white dark:bg-[#16231C] rounded-xl border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/45 p-2.5 flex items-center gap-3 transition-all shadow-[0_2px_10px_-6px_rgba(0,0,0,0.16)]"
                >
                  <Link
                    to={localePath(`/product/${p.slug}`)}
                    className="relative w-14 h-16 rounded-lg overflow-hidden shrink-0 bg-[#EFECE4] dark:bg-[#0B120E] ring-1 ring-black/5 dark:ring-white/10"
                  >
                    <MediaImage
                      imageKey={p.image_key}
                      alt={lang === 'vi' ? p.name_vi : p.name_en}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono">
                      <span className="font-bold text-[#00552B] dark:text-[#E6C77A] tabular-nums">
                        {matchPct}% {t('hợp gu', 'match')}
                      </span>
                      <span className="text-[#202020]/30 dark:text-white/25">·</span>
                      <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55 truncate">
                        {localizeCoffeeType(p.coffee_type, lang)}
                      </span>
                    </div>
                    <Link
                      to={localePath(`/product/${p.slug}`)}
                      className="block text-[13px] font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#E6C77A] leading-snug line-clamp-2"
                    >
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </Link>
                    <p className="text-xs font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums pt-0.5">
                      {formatPrice(p.price_vnd, p.price_usd)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickAdd(p)}
                    className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors shadow-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t('Chọn', 'Add')}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
