import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Coffee, Flame, Info, ShieldCheck, Snowflake, ThermometerSun } from 'lucide-react';
import type { Product } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { getProductRichDossier } from '../lib/productRichDetails';

type DossierTabKey = 'overview' | 'nutrition' | 'brewing' | 'specs';

interface Props {
  product: Product;
}

export const ProductRichDetailSection: React.FC<Props> = ({ product }) => {
  const { lang, t } = useI18n();
  const [activeTab, setActiveTab] = useState<DossierTabKey>('overview');
  const tabBtnRefs = useRef<Partial<Record<DossierTabKey, HTMLButtonElement | null>>>({});
  const dossier = getProductRichDossier(product);

  useEffect(() => {
    setActiveTab('overview');
  }, [product.slug]);

  if (!dossier) return null;

  const lbl = dossier.labels || {};
  const pick = (viCustom: string | undefined, enCustom: string | undefined, viDef: string, enDef: string) =>
    lang === 'vi' ? viCustom || viDef : enCustom || enDef;

  const tabs: Array<{ key: DossierTabKey; label: string }> = [
    { key: 'overview', label: pick(lbl.tabOverviewVi, lbl.tabOverviewEn, 'Tổng quan & Hương vị', 'Overview & Taste') },
    { key: 'nutrition', label: pick(lbl.tabNutritionVi, lbl.tabNutritionEn, 'Thành phần & Dinh dưỡng', 'Ingredients & Nutrition') },
    { key: 'brewing', label: pick(lbl.tabBrewingVi, lbl.tabBrewingEn, 'Cách pha chuẩn ngon', 'Brewing Guide') },
    { key: 'specs', label: pick(lbl.tabSpecsVi, lbl.tabSpecsEn, 'Thông số & Bảo quản', 'Specs & Storage') },
  ];

  const activeIdx = Math.max(0, tabs.findIndex((tb) => tb.key === activeTab));

  const selectTab = (key: DossierTabKey) => {
    setActiveTab(key);
    const btn = tabBtnRefs.current[key];
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const stepTab = (delta: -1 | 1) => {
    const nextIdx = (activeIdx + delta + tabs.length) % tabs.length;
    selectTab(tabs[nextIdx].key);
  };

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 sm:p-6 space-y-3 sm:space-y-4">
      {/* Compact Header + Single-Row Horizontal Carousel Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2 sm:gap-3 pb-2.5 sm:pb-3 border-b border-[#202020]/10 dark:border-white/10">
        <div className="flex items-baseline justify-between gap-2 lg:block lg:space-y-0.5 min-w-0">
          <div className="min-w-0">
            <p className="text-[10.5px] sm:text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] truncate">
              {lang === 'vi' ? dossier.categoryLabelVi : dossier.categoryLabelEn}
            </p>
            <h2 className="text-base sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug text-balance">
              {t('Thông tin chi tiết sản phẩm', 'Detailed Product Dossier')}
            </h2>
          </div>
          <span className="lg:hidden font-mono text-[10.5px] font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
            {activeIdx + 1}/{tabs.length}
          </span>
        </div>

        <div className="flex items-center gap-1 min-w-0 lg:shrink-0">
          <button
            type="button"
            onClick={() => stepTab(-1)}
            aria-label={t('Mục trước', 'Previous tab')}
            className="lg:hidden inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-[#00552B] dark:text-[#C6A667] shrink-0 cursor-pointer hover:border-[#00552B]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            role="tablist"
            aria-label={t('Mục thông tin chi tiết sản phẩm', 'Product detail sections')}
            className="flex flex-nowrap items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth min-w-0 flex-1 lg:flex-initial"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabBtnRefs.current[tab.key] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectTab(tab.key)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-md text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 snap-center cursor-pointer ${
                    isActive
                      ? 'bg-[#00552B] text-white shadow-xs'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => stepTab(1)}
            aria-label={t('Mục tiếp theo', 'Next tab')}
            className="lg:hidden inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-[#00552B] dark:text-[#C6A667] shrink-0 cursor-pointer hover:border-[#00552B]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tab 1: Overview & Sensory Profile */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Brand Story + 4 Highlights */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug text-balance">
                {lang === 'vi' ? dossier.storyTitleVi : dossier.storyTitleEn}
              </h3>
              {(lang === 'vi' ? dossier.storyParagraphsVi : dossier.storyParagraphsEn).map((para, idx) => (
                <p key={idx} className="text-xs sm:text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                  {para}
                </p>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {dossier.highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 space-y-1"
                >
                  <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    {String(idx + 1).padStart(2, '0')}. {lang === 'vi' ? item.titleVi : item.titleEn}
                  </p>
                  <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                    {lang === 'vi' ? item.descVi : item.descEn}
                  </p>
                </div>
              ))}
            </div>

            {/* Quiet unboxed metadata for Ideal Occasions */}
            <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {t('Phù hợp cho:', 'Ideal for:')}{' '}
              </span>
              {(lang === 'vi' ? dossier.idealForVi : dossier.idealForEn).join(' · ')}
            </div>
          </div>

          {/* Right: 5-Axis Sensory Profile + Key Extraction Snapshot */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>
                    {pick(
                      lbl.sensoryHeadingVi,
                      lbl.sensoryHeadingEn,
                      'Biểu đồ cảm quan hương vị (Thang 5)',
                      'Sensory Taste Profile (5-Point Scale)',
                    )}
                  </span>
                </h4>
                <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {dossier.nutrition.caffeineMg}
                </span>
              </div>

              <div className="space-y-2.5">
                {dossier.sensoryAxes.map((axis, idx) => {
                  const pct = Math.min(100, Math.max(10, Math.round((axis.score / 5) * 100)));
                  return (
                    <div key={`${axis.labelEn}-${idx}`} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                          {lang === 'vi' ? axis.labelVi : axis.labelEn}
                        </span>
                        <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                          {lang === 'vi' ? axis.noteVi : axis.noteEn}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                          {axis.score.toFixed(1)}/5
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10 space-y-1.5 text-[11px] text-[#202020]/75 dark:text-[#F1EFEA]/75">
                <div className="flex justify-between gap-3">
                  <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55 shrink-0">
                    {pick(lbl.processLabelVi, lbl.processLabelEn, 'Công nghệ:', 'Process:')}
                  </span>
                  <span className="font-medium text-right">
                    {lang === 'vi' ? dossier.extractionTechVi : dossier.extractionTechEn}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55 shrink-0">
                    {pick(lbl.contentLabelVi, lbl.contentLabelEn, 'Hàm lượng:', 'Coffee:')}
                  </span>
                  <span className="font-medium text-right">
                    {lang === 'vi' ? dossier.coffeeContentVi : dossier.coffeeContentEn}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Ingredients, Allergens & Nutrition / Metrics Facts */}
      {activeTab === 'nutrition' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Ingredients + Allergen + Commitments */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                {pick(lbl.ingredientsHeadingVi, lbl.ingredientsHeadingEn, 'Thành phần cấu tạo chi tiết', 'Full Ingredient Breakdown')}
              </h3>
              <p className="text-xs sm:text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                {lang === 'vi' ? dossier.ingredientsVi : dossier.ingredientsEn}
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 flex items-start gap-2.5 text-xs">
              <Info className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {pick(lbl.allergenHeadingVi, lbl.allergenHeadingEn, 'Thông tin dị ứng & Lưu ý sử dụng', 'Allergen & Dietary Notice')}
                </p>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                  {lang === 'vi' ? dossier.allergenVi : dossier.allergenEn}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Cam kết chất lượng ROAR COFFEE®', 'ROAR COFFEE® Quality Commitments')}</span>
              </h4>
              <ul className="space-y-1.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80">
                {(lang === 'vi' ? dossier.qualityCommitmentsVi : dossier.qualityCommitmentsEn).map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#00552B] dark:text-[#C6A667] font-mono text-[11px] mt-0.5">✓</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Structured Nutrition & Specs Table */}
          <div className="lg:col-span-6">
            <div className="rounded-lg border border-[#202020]/12 dark:border-white/15 overflow-hidden">
              <div className="px-4 py-3 bg-[#F8F5EF] dark:bg-[#0E1512] border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {pick(lbl.nutritionHeadingVi, lbl.nutritionHeadingEn, 'Bảng giá trị dinh dưỡng tham khảo', 'Nutrition Facts (Reference)')}
                  </h3>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {pick(lbl.servingLabelVi, lbl.servingLabelEn, 'Khẩu phần tiêu chuẩn:', 'Serving size:')}{' '}
                    <span className="font-mono font-semibold">
                      {lang === 'vi' ? dossier.nutrition.servingSizeVi : dossier.nutrition.servingSizeEn}
                    </span>
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums text-xs">
                  <span className="font-bold text-[#00552B] dark:text-[#C6A667]">{dossier.nutrition.energyKcal}</span>
                  <span className="text-[#202020]/50 dark:text-[#F1EFEA]/50"> · {dossier.nutrition.caffeineMg}</span>
                </div>
              </div>

              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#202020]/8 dark:divide-white/10">
                  {dossier.nutrition.rows.map((row, idx) => (
                    <tr
                      key={`${row.labelEn}-${idx}`}
                      className="hover:bg-[#FAF7F0]/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td
                        className={`py-2 px-4 ${
                          row.subItem
                            ? 'pl-7 text-[#202020]/65 dark:text-[#F1EFEA]/65'
                            : 'font-medium text-[#202020] dark:text-[#F1EFEA]'
                        }`}
                      >
                        {lang === 'vi' ? row.labelVi : row.labelEn}
                      </td>
                      <td className="py-2 px-4 text-right font-mono font-semibold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="px-4 py-2.5 bg-[#FAF7F0]/70 dark:bg-[#0E1512]/70 border-t border-[#202020]/8 dark:border-white/10 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {lang === 'vi' ? dossier.nutrition.disclaimerVi : dossier.nutrition.disclaimerEn}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Brewing / Culinary / Roasting / Redemption Guide */}
      {activeTab === 'brewing' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
            <span>
              {pick(lbl.tempLabelVi, lbl.tempLabelEn, 'Nhiệt độ nước khuyến nghị:', 'Recommended water temperature:')}{' '}
              <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">
                {lang === 'vi' ? dossier.brewingGuide.waterTempVi : dossier.brewingGuide.waterTempEn}
              </strong>
            </span>
            <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {pick(lbl.prepTimeVi, lbl.prepTimeEn, 'Thời gian pha: ~10 – 15 giây', 'Prep time: ~10 – 15 seconds')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Method 1 */}
            <div className="p-4 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#C6A667] shrink-0" />
                  <span>{pick(lbl.method1TitleVi, lbl.method1TitleEn, 'Cách 1 · Uống Nóng (Chuẩn thơm)', 'Method 1 · Hot Brew')}</span>
                </h3>
                <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                  {lang === 'vi' ? dossier.brewingGuide.hotRatioVi : dossier.brewingGuide.hotRatioEn}
                </span>
              </div>
              <ol className="space-y-1.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                {(lang === 'vi' ? dossier.brewingGuide.hotStepsVi : dossier.brewingGuide.hotStepsEn).map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">0{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Method 2 */}
            <div className="p-4 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                  <Snowflake className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  <span>{pick(lbl.method2TitleVi, lbl.method2TitleEn, 'Cách 2 · Uống Đá (Đậm vị quán Việt)', 'Method 2 · Vietnamese Iced')}</span>
                </h3>
                <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                  {lang === 'vi' ? dossier.brewingGuide.icedRatioVi : dossier.brewingGuide.icedRatioEn}
                </span>
              </div>
              <ol className="space-y-1.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                {(lang === 'vi' ? dossier.brewingGuide.icedStepsVi : dossier.brewingGuide.icedStepsEn).map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">0{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Expert Tip */}
          <div className="p-3.5 rounded-lg bg-[#00552B]/6 dark:bg-[#00552B]/25 border border-[#00552B]/20 dark:border-[#C6A667]/25 flex items-start gap-2.5 text-xs">
            <ThermometerSun className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
            <p className="text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
              <strong className="text-[#00552B] dark:text-[#C6A667]">
                {pick(lbl.tipLabelVi, lbl.tipLabelEn, 'Mẹo nâng tầm từ Barista ROAR:', 'ROAR Barista Tip:')}{' '}
              </strong>
              {lang === 'vi' ? dossier.brewingGuide.baristaTipVi : dossier.brewingGuide.baristaTipEn}
            </p>
          </div>
        </div>
      )}

      {/* Tab 4: Packaging Specs & Storage */}
      {activeTab === 'specs' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs">
            {dossier.specs.map((row, idx) => (
              <div
                key={`${row.labelEn}-${idx}`}
                className="flex items-baseline justify-between gap-4 py-2 border-b border-[#202020]/8 dark:border-white/10"
              >
                <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60 shrink-0">
                  {lang === 'vi' ? row.labelVi : row.labelEn}
                </span>
                <span className="font-medium text-right text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                  {lang === 'vi' ? row.valueVi : row.valueEn}
                </span>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-1 text-xs">
            <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">
              {pick(lbl.storageHeadingVi, lbl.storageHeadingEn, 'Hướng dẫn bảo quản & An toàn thực phẩm', 'Storage Instructions & Handling')}
            </p>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {lang === 'vi' ? dossier.storageVi : dossier.storageEn}
            </p>
          </div>
        </div>
      )}

      {/* Compact Mobile Bottom Tab Carousel Pager */}
      <div className="lg:hidden pt-2 border-t border-[#202020]/8 dark:border-white/8 flex items-center justify-between gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => stepTab(-1)}
          className="inline-flex items-center gap-1 font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer truncate"
        >
          <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{tabs[(activeIdx - 1 + tabs.length) % tabs.length].label}</span>
        </button>
        <button
          type="button"
          onClick={() => stepTab(1)}
          className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#C6A667] cursor-pointer truncate"
        >
          <span className="truncate">{tabs[(activeIdx + 1) % tabs.length].label}</span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </section>
  );
};
