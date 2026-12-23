import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Coffee, Flame, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  computeRoarTasteProfile,
  resolveTasteRecommendationsAgainstCatalog,
  type BrewMethodPref,
  type FlavorNotePref,
  type PurposePref,
  type TasteSurveyInput,
} from '../lib/coffeePersonalizationEngine';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type Product } from '../context/StoreContext';

const STORAGE_KEY = 'roar_saved_taste_profile_v1';

const DEFAULT_SURVEY: TasteSurveyInput = {
  tasteStyle: 'balanced',
  intensity: 3,
  sweetness: 3,
  acidity: 2,
  flavorNote: 'chocolate_nutty',
  brewMethod: 'phin',
  milkPreference: 'black',
  budgetVnd: 220000,
  frequency: 'daily',
  purpose: 'daily_focus',
};

const SLUG_LABELS: Record<string, string> = {
  'roar-dam-bold': 'ROAR Đậm',
  'roar-phin-heritage': 'ROAR Phin',
  'roar-espresso': 'ROAR Espresso',
  'roar-espresso-gold': 'ROAR Espresso Gold',
  'roasted-beans-robusta-s18': 'Robusta S18 Natural',
  'roasted-beans-robusta-s18-cbu': 'Robusta S18 Chế biến ướt',
  'roasted-beans-arabica-s18': 'Arabica S18 Cầu Đất',
  'roasted-beans-culi-s18': 'Culi S18 Tuyển chọn',
};

export const TasteProfileAdvisor: React.FC = () => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();
  const [survey, setSurvey] = useState<TasteSurveyInput>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.brewMethod) {
          return { ...DEFAULT_SURVEY, ...parsed };
        }
      }
    } catch {
      // ignore storage failure
    }
    return DEFAULT_SURVEY;
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog(Array.isArray(list) ? list : []))
      .catch(() => setCatalog([]));
  }, []);

  const profile = useMemo(() => computeRoarTasteProfile(survey), [survey]);
  const primaryMatches = useMemo(
    () =>
      catalog.length > 0
        ? resolveTasteRecommendationsAgainstCatalog(profile.primarySlugs, catalog, survey.budgetVnd)
        : [],
    [catalog, profile.primarySlugs, survey.budgetVnd]
  );
  const alternativeMatches = useMemo(
    () =>
      catalog.length > 0
        ? resolveTasteRecommendationsAgainstCatalog(profile.alternativeSlugs, catalog, survey.budgetVnd)
        : [],
    [catalog, profile.alternativeSlugs, survey.budgetVnd]
  );

  const handleSaveProfile = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(survey));
      setSavedNotice(true);
      showToast(t('Đã lưu ROAR Taste Profile trên thiết bị này.', 'Saved ROAR Taste Profile on this device.'));
      window.setTimeout(() => setSavedNotice(false), 2000);
    } catch {
      showToast(t('Không thể lưu hồ sơ gu trên trình duyệt này.', 'Unable to save taste profile locally.'));
    }
  };

  const handleReset = () => {
    setSurvey(DEFAULT_SURVEY);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="roar-taste-advisor"
      className="rounded-2xl border border-[#00552B]/18 dark:border-[#C6A667]/25 bg-white dark:bg-[#131E18] p-5 sm:p-7 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t('Tư vấn gu cá nhân hóa · 10 tiêu chí · Hoạt động không cần AI key', 'Personalized Taste Engine · 10 Axes · Rule-Based')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
            {t('Thiết Lập Hồ Sơ Gu Cà Phê (ROAR Taste Profile)', 'Build Your ROAR Taste Profile')}
          </h2>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70 max-w-2xl">
            {t(
              'Điều chỉnh nhanh sở thích pha chế để nhận gợi ý dòng hạt ROAR phù hợp cùng công thức pha chuẩn (định lượng, nhiệt độ nước, thời gian chiết xuất).',
              'Adjust your brewing preferences to get deterministic ROAR coffee recommendations and exact brew parameters.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            <span>{savedNotice ? t('Đã lưu gu', 'Saved') : t('Lưu hồ sơ gu', 'Save Profile')}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020]/75 dark:text-[#F4F1EA]/75 cursor-pointer"
            title={t('Đặt lại mặc định', 'Reset')}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Phong cách gu', 'Taste Style')}</span>
            <select
              value={survey.tasteStyle}
              onChange={(e) => setSurvey((s) => ({ ...s, tasteStyle: e.target.value as TasteSurveyInput['tasteStyle'] }))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="bold_classic">{t('Đậm cổ điển / tỉnh táo mạnh', 'Bold Classic')}</option>
              <option value="balanced">{t('Cân bằng dễ uống hằng ngày', 'Balanced Everyday')}</option>
              <option value="bright_specialty">{t('Chua thanh sáng / hương hoa trái', 'Bright Specialty')}</option>
              <option value="creamy_milk">{t('Béo mịn hợp cà phê sữa', 'Creamy Milk-Friendly')}</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Phương pháp pha', 'Brew Method')}</span>
            <select
              value={survey.brewMethod}
              onChange={(e) => setSurvey((s) => ({ ...s, brewMethod: e.target.value as BrewMethodPref }))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="phin">{t('Pha Phin truyền thống', 'Traditional Phin')}</option>
              <option value="espresso">{t('Máy pha Espresso', 'Espresso Machine')}</option>
              <option value="pour_over">{t('Pour-over (V60 / Kalita)', 'Pour-over (V60)')}</option>
              <option value="cold_brew">{t('Ủ lạnh Cold Brew', 'Cold Brew')}</option>
              <option value="drip_bag">{t('Cà phê túi lọc', 'Drip Bag')}</option>
              <option value="instant">{t('Cà phê hòa tan', 'Instant Coffee')}</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Hương vị yêu thích', 'Flavor Note')}</span>
            <select
              value={survey.flavorNote}
              onChange={(e) => setSurvey((s) => ({ ...s, flavorNote: e.target.value as FlavorNotePref }))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="chocolate_nutty">{t('Sô-cô-la đen & hạt rang', 'Chocolate & Nutty')}</option>
              <option value="caramel_smooth">{t('Caramel dịu & ngọt hậu', 'Smooth Caramel')}</option>
              <option value="floral_fruity">{t('Hoa trắng & trái cây chín', 'Floral & Fruity')}</option>
              <option value="roasted_spicy">{t('Gia vị ấm & rang đậm', 'Roasted & Spicy')}</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Cách uống', 'Milk Preference')}</span>
            <select
              value={survey.milkPreference}
              onChange={(e) => setSurvey((s) => ({ ...s, milkPreference: e.target.value as TasteSurveyInput['milkPreference'] }))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="black">{t('Cà phê đen nguyên bản', 'Black')}</option>
              <option value="condensed_milk">{t('Cà phê sữa đặc đá', 'Condensed Milk')}</option>
              <option value="fresh_milk">{t('Latte / sữa tươi', 'Fresh Milk')}</option>
              <option value="oat_milk">{t('Sữa hạt / Oat milk', 'Oat Milk')}</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Mục đích sử dụng', 'Purpose')}</span>
            <select
              value={survey.purpose}
              onChange={(e) => setSurvey((s) => ({ ...s, purpose: e.target.value as PurposePref }))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="daily_focus">{t('Tỉnh táo làm việc mỗi ngày', 'Daily Focus')}</option>
              <option value="home_explore">{t('Trải nghiệm pha thủ công tại nhà', 'Home Brewing')}</option>
              <option value="cafe_business">{t('Mở quán / cung ứng HORECA', 'Café / HORECA')}</option>
              <option value="gift">{t('Quà tặng đối tác / người thân', 'Gifting')}</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Tần suất sử dụng', 'Frequency')}</span>
            <select
              value={survey.frequency}
              onChange={(e) => setSurvey((s) => ({ ...s, frequency: e.target.value as TasteSurveyInput['frequency'] }))}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="daily">{t('Mỗi ngày (1–2 ly)', 'Daily')}</option>
              <option value="few_times_week">{t('Vài lần mỗi tuần', 'Few times a week')}</option>
              <option value="weekend">{t('Thưởng thức cuối tuần', 'Weekend ritual')}</option>
              <option value="bulk_monthly">{t('Nhập định kỳ theo kg/tháng', 'Bulk monthly')}</option>
            </select>
          </label>

          {([
            ['intensity', t('Độ đậm', 'Intensity')],
            ['sweetness', t('Độ ngọt hậu', 'Sweetness')],
            ['acidity', t('Độ chua thanh', 'Acidity')],
          ] as const).map(([key, label]) => (
            <label key={key} className="space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{label}</span>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{survey[key]} / 5</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={survey[key]}
                onChange={(e) =>
                  setSurvey((s) => ({ ...s, [key]: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 }))
                }
                className="w-full accent-[#00552B]"
              />
            </label>
          ))}

          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="font-semibold text-[#202020]/80 dark:text-[#F4F1EA]/80">{t('Ngân sách dự kiến / gói', 'Budget / pack')}</span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                {survey.budgetVnd.toLocaleString('vi-VN')}₫
              </span>
            </div>
            <input
              type="range"
              min={99000}
              max={600000}
              step={25000}
              value={survey.budgetVnd}
              onChange={(e) => setSurvey((s) => ({ ...s, budgetVnd: Number(e.target.value) }))}
              className="w-full accent-[#00552B]"
            />
          </label>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 space-y-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Kết quả hồ sơ gu', 'Matched Taste Profile')}</span>
            </p>
            <h3 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">{profile.archetypeLabelVi}</h3>
            <p className="text-xs leading-relaxed text-[#202020]/75 dark:text-[#F4F1EA]/75">{profile.summaryVi}</p>
            <p className="text-[11px] leading-relaxed text-[#00552B] dark:text-[#C6A667] bg-[#00552B]/6 dark:bg-[#C6A667]/10 rounded-lg px-3 py-2">
              <strong>{t('Lý do đề xuất:', 'Why matched:')}</strong> {profile.reasoningVi}
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-white/60 flex items-center gap-1">
              <Coffee className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              {t('Sản phẩm đang bán khớp với gu (Master Data)', 'Active Catalog Matches')}
            </p>
            <div className="space-y-2">
              {(primaryMatches.length > 0 ? primaryMatches : profile.primarySlugs.map((slug) => ({ slug, sku: null, nameVi: SLUG_LABELS[slug] || slug, priceVnd: null, overBudget: false, budgetDiffVnd: 0 }))).map((item) => (
                <div
                  key={item.slug}
                  className="rounded-lg bg-white dark:bg-[#131E18] border border-[#202020]/10 dark:border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      to={localePath(`/product/${item.slug}`)}
                      className="font-bold text-[#00552B] dark:text-[#C6A667] hover:underline block truncate"
                    >
                      {item.nameVi}
                    </Link>
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60 font-mono">
                      {item.sku || t('Đang tải SKU...', 'Loading SKU...')}
                      {item.priceVnd !== null ? ` · ${item.priceVnd.toLocaleString('vi-VN')}₫` : ''}
                    </p>
                    {item.overBudget && (
                      <p className="text-[10.5px] text-amber-700 dark:text-amber-300 font-medium">
                        {t(
                          `Vượt ngân sách ${item.budgetDiffVnd.toLocaleString('vi-VN')}₫ — cân nhắc gói nhỏ hoặc dòng thay thế.`,
                          `Over budget by ${item.budgetDiffVnd.toLocaleString('vi-VN')} VND.`
                        )}
                      </p>
                    )}
                  </div>
                  <Link
                    to={localePath(`/product/${item.slug}`)}
                    className="px-2.5 py-1.5 rounded-md bg-[#00552B] text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                  >
                    {t('Xem SKU', 'View')}
                  </Link>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60 pt-1">
              {t('Gợi ý thay thế:', 'Alternatives:')}{' '}
              {(alternativeMatches.length > 0 ? alternativeMatches : profile.alternativeSlugs.map((slug) => ({ slug, nameVi: SLUG_LABELS[slug] || slug, priceVnd: null }))).map((item, idx) => (
                <React.Fragment key={item.slug}>
                  {idx > 0 && ' · '}
                  <Link
                    to={localePath(`/product/${item.slug}`)}
                    className="underline hover:text-[#00552B] dark:hover:text-[#C6A667]"
                  >
                    {item.nameVi}
                    {item.priceVnd !== null ? ` (${item.priceVnd.toLocaleString('vi-VN')}₫)` : ''}
                  </Link>
                </React.Fragment>
              ))}
            </p>
          </div>

          <div className="rounded-lg bg-white dark:bg-[#131E18] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-2 text-xs">
            <p className="font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              {t('Thông số pha chế chuẩn', 'Recommended Brew Spec')}
            </p>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 tabular-nums">
              <span className="text-[#202020]/60 dark:text-white/60">{t('Định lượng', 'Dose')}:</span>
              <span className="font-semibold text-right">{profile.recipe.doseGrams}g / {profile.recipe.waterMl}ml ({profile.recipe.ratio})</span>
              <span className="text-[#202020]/60 dark:text-white/60">{t('Nhiệt độ nước', 'Temp')}:</span>
              <span className="font-semibold text-right">{profile.recipe.waterTempC}</span>
              <span className="text-[#202020]/60 dark:text-white/60">{t('Chiết xuất', 'Time')}:</span>
              <span className="font-semibold text-right">{profile.recipe.extractionTime}</span>
              <span className="text-[#202020]/60 dark:text-white/60">{t('Cỡ xay', 'Grind')}:</span>
              <span className="font-semibold text-right">{profile.recipe.grindSize}</span>
            </div>
            <p className="text-[11px] text-[#202020]/65 dark:text-white/65 pt-1 border-t border-[#202020]/8 dark:border-white/8">
              {t('Dụng cụ:', 'Equipment:')} {profile.recipe.equipmentVi}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
