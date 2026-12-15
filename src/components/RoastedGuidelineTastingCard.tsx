import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Clock, Flame, SlidersHorizontal, Thermometer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { Product } from '../context/StoreContext';
import {
  getRoastedGuidelineForProduct,
  ROASTED_GUIDELINE_PROFILES,
} from '../lib/dossiers/roastedGuidelineTasting';

interface RoastedGuidelineTastingCardProps {
  product: Product;
}

const ROAST_SEGMENTS = [
  { level: 1, color: '#C79A63' },
  { level: 2, color: '#A97442' },
  { level: 3, color: '#86512B' },
  { level: 4, color: '#5C3218' },
  { level: 5, color: '#361C0E' },
];

export const RoastedGuidelineTastingCard: React.FC<RoastedGuidelineTastingCardProps> = ({
  product,
}) => {
  const { lang, t, localePath } = useI18n();
  const profile = useMemo(() => getRoastedGuidelineForProduct(product), [product]);

  const defaultMethodIdx = useMemo(() => {
    if (!profile) return 0;
    const recIdx = profile.recipes.findIndex((r) => r.recommended);
    return recIdx >= 0 ? recIdx : 0;
  }, [profile]);

  const [activeMethodIdx, setActiveMethodIdx] = useState<number>(defaultMethodIdx);
  const [servings, setServings] = useState<1 | 2 | 4>(1);
  const [expanded, setExpanded] = useState<boolean>(false);

  useEffect(() => {
    setActiveMethodIdx(defaultMethodIdx);
    setServings(1);
    setExpanded(false);
  }, [product.slug, defaultMethodIdx]);

  if (!profile) return null;

  const recipe = profile.recipes[activeMethodIdx] || profile.recipes[0];
  const isVi = lang === 'vi';

  // Prefer live CMS tasting notes if edited and non-empty, otherwise use structured keyNotes
  const cmsNotesRaw = isVi ? product.tasting_notes_vi : product.tasting_notes_en;
  const cmsNotesList = cmsNotesRaw
    ? cmsNotesRaw
        .split(/[,·;•|]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const displayKeyNotes =
    cmsNotesList.length >= 2
      ? cmsNotesList.slice(0, 4)
      : isVi
      ? profile.keyNotesVi
      : profile.keyNotesEn;

  const scaledDoseG = Math.round(recipe.doseG * servings * 10) / 10;
  const scaledWaterMl = Math.round(recipe.waterMl * servings);

  const sensoryAxes = [
    { label: t('Độ đậm (Body)', 'Body'), value: profile.sensory.body },
    { label: t('Hương thơm (Aroma)', 'Aroma'), value: profile.sensory.aroma },
    { label: t('Hậu ngọt (Sweetness)', 'Sweetness'), value: profile.sensory.sweetness },
    { label: t('Vị chua thanh (Acidity)', 'Acidity'), value: profile.sensory.acidity },
    { label: t('Độ tỉnh táo (Intensity)', 'Intensity'), value: profile.sensory.intensity },
  ];

  const tastingLayers = [
    {
      num: '01.',
      title: t('Hương thơm (Fragrance & Aroma)', 'Fragrance & Aroma'),
      body: isVi ? profile.tastingLayers.aromaVi : profile.tastingLayers.aromaEn,
    },
    {
      num: '02.',
      title: t('Vị trung tâm (Center Palate)', 'Center Palate'),
      body: isVi ? profile.tastingLayers.palateVi : profile.tastingLayers.palateEn,
    },
    {
      num: '03.',
      title: t('Hậu vị (Aftertaste & Finish)', 'Aftertaste & Finish'),
      body: isVi ? profile.tastingLayers.aftertasteVi : profile.tastingLayers.aftertasteEn,
    },
  ];

  const roastPositionPct = Math.min(100, Math.max(8, ((profile.roastLevel - 0.5) / 4.5) * 100));

  return (
    <section
      id="guideline-tasting-notes"
      aria-labelledby="roasted-guideline-heading"
      className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden"
    >
      {/* Compact Click-to-Expand Summary Bar */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        aria-controls="roasted-guideline-panel"
        className="w-full px-5 py-4 sm:px-6 sm:py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/65">
            <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">
              {isVi ? profile.lineBadgeVi : profile.lineBadgeEn}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{profile.sku}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{profile.agtronRef}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {t('Rang', 'Roast')} {profile.roastLevel.toFixed(1)}/5.0
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2
              id="roasted-guideline-heading"
              className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight"
            >
              {t('Tasting Notes & Công Thức Pha Chuẩn Barista', 'Tasting Notes & Barista Brewing Guideline')}
            </h2>
          </div>
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667] truncate">
            {displayKeyNotes.join(' · ')}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0 self-start sm:self-center">
          <span>{expanded ? t('Thu gọn', 'Collapse') : t('Xem chi tiết', 'View Details')}</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {expanded && (
      <div
        id="roasted-guideline-panel"
        className="border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-y lg:divide-y-0 divide-[#202020]/10 dark:divide-white/10"
      >
        {/* LEFT COLUMN: Tasting Notes & Roast Architecture */}
        <div className="lg:col-span-5 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#202020]/60 dark:text-[#F1EFEA]/65 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{isVi ? profile.lineBadgeVi : profile.lineBadgeEn}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{profile.sku}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{profile.agtronRef}</span>
            </p>
            <h2
              id="roasted-guideline-heading"
              className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight text-balance"
            >
              {t('Tasting Notes & Cảm Quan Hương Vị', 'Tasting Notes & Sensory Profile')}
            </h2>
            <p className="text-sm font-semibold text-[#00552B] dark:text-[#C6A667] leading-relaxed">
              {displayKeyNotes.join(' · ')}
            </p>
          </div>

          {/* Roast Level Spectrum */}
          <div className="space-y-2 pt-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                {t('Mức độ rang (Roast Profile)', 'Roast Profile')}
              </span>
              <span className="text-xs font-mono tabular-nums text-[#202020]/70 dark:text-[#F1EFEA]/75">
                {profile.roastLevel.toFixed(1)} / 5.0
              </span>
            </div>
            <div className="relative pt-1 pb-2">
              <div className="grid grid-cols-5 gap-1 h-2 rounded-full overflow-hidden">
                {ROAST_SEGMENTS.map((seg) => (
                  <div
                    key={seg.level}
                    className="h-full"
                    style={{
                      backgroundColor: seg.color,
                      opacity: profile.roastLevel >= seg.level - 0.5 ? 1 : 0.25,
                    }}
                  />
                ))}
              </div>
              <div
                className="absolute top-0 w-3 h-4 -ml-1.5 rounded-sm bg-[#202020] dark:bg-[#F8F5EF] border-2 border-white dark:border-[#16221C]"
                style={{ left: `${roastPositionPct}%` }}
                aria-hidden="true"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/60">
              <span>{t('Sáng (Light)', 'Light')}</span>
              <span className="font-medium text-[#202020] dark:text-[#F1EFEA]">
                {isVi ? profile.roastLabelVi : profile.roastLabelEn}
              </span>
              <span>{t('Đậm (Dark)', 'Dark')}</span>
            </div>
          </div>

          {/* 3-Layer Tasting Notes */}
          <div className="divide-y divide-[#202020]/8 dark:divide-white/8 border-t border-[#202020]/10 dark:border-white/10">
            {tastingLayers.map((layer) => (
              <div key={layer.num} className="py-3.5 first:pt-4 last:pb-1 space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xs font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {layer.num}
                  </span>
                  <h3 className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {layer.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] text-[#202020]/75 dark:text-[#F1EFEA]/78 leading-relaxed pl-6">
                  {layer.body}
                </p>
              </div>
            ))}
          </div>

          {/* 5-Axis Sensory Profile */}
          <div className="space-y-2.5 pt-3 border-t border-[#202020]/10 dark:border-white/10">
            <h3 className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {t('Biểu đồ cảm quan 5 trục (Thang điểm SCA 5.0)', '5-Axis Sensory Profile (5.0 Scale)')}
            </h3>
            <div className="space-y-2">
              {sensoryAxes.map((axis) => (
                <div key={axis.label} className="grid grid-cols-12 items-center gap-2.5">
                  <span className="col-span-5 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/80 truncate">
                    {axis.label}
                  </span>
                  <div className="col-span-5 h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/12 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667]"
                      style={{ width: `${Math.min(100, (axis.value / 5) * 100)}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right text-xs font-mono font-semibold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {axis.value.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Serving Styles & Food Pairing (Quiet Unboxed Metadata) */}
          <div className="space-y-2 pt-4 border-t border-[#202020]/10 dark:border-white/10 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/78">
            <p className="leading-relaxed">
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {t('Thưởng thức ngon nhất:', 'Best served as:')}{' '}
              </span>
              {(isVi ? profile.servingStylesVi : profile.servingStylesEn).join(' · ')}
            </p>
            <p className="leading-relaxed">
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {t('Kết hợp món ăn:', 'Food pairing:')}{' '}
              </span>
              {isVi ? profile.foodPairingVi : profile.foodPairingEn}
            </p>
            <p className="leading-relaxed text-[#202020]/60 dark:text-[#F1EFEA]/65">
              <span>{isVi ? profile.originVi : profile.originEn}</span>
              <span aria-hidden="true"> · </span>
              <span>{isVi ? profile.compositionVi : profile.compositionEn}</span>
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Brewing Guideline */}
        <div className="lg:col-span-7 p-6 sm:p-8 bg-[#FAF7F0]/60 dark:bg-[#0E1512]/55 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            {/* Header + Technical Specs */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
                  {t('Brewing Guideline · Chuẩn Chiết Xuất Barista', 'Brewing Guideline · Barista Calibration')}
                </p>
                <h3 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
                  {t('Công thức pha chuẩn theo từng dụng cụ', 'Dialed-In Recipes by Brewing Method')}
                </h3>
              </div>
              <div className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/70 font-mono tabular-nums space-y-0.5 sm:text-right">
                <p>
                  {t('Caffeine:', 'Caffeine:')} {profile.caffeineMg}
                </p>
                <p>
                  {t('Ủ degas:', 'Degas:')} {isVi ? profile.degasWindowVi : profile.degasWindowEn}
                </p>
              </div>
            </div>

            {/* Interactive Method Switcher & Servings Scaler */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label={t('Chọn phương pháp pha chế', 'Select brewing method')}
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/8"
              >
                {profile.recipes.map((r, idx) => {
                  const active = idx === activeMethodIdx;
                  return (
                    <button
                      key={r.methodKey}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveMethodIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
                        active
                          ? 'bg-[#00552B] text-white'
                          : 'text-[#202020]/75 dark:text-[#F1EFEA]/80 hover:text-[#202020] dark:hover:text-white'
                      }`}
                    >
                      {isVi ? r.labelVi : r.labelEn}
                      {r.recommended ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/8">
                <span className="px-2 text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/65 whitespace-nowrap">
                  {t('Khẩu phần', 'Servings')}
                </span>
                {([1, 2, 4] as const).map((mult) => {
                  const active = servings === mult;
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setServings(mult)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
                        active
                          ? 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667]'
                          : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                      }`}
                    >
                      {mult}×
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4-Column Barista Parameter Readout */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#202020]/10 dark:border-white/10">
              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/60 block">
                  {t('Lượng cà phê', 'Coffee Dose')}
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                  {scaledDoseG}g
                </p>
                <span className="text-[11px] font-mono tabular-nums text-[#202020]/60 dark:text-[#F1EFEA]/65 block">
                  {t('Tỷ lệ', 'Ratio')} {recipe.ratioText}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/60 block">
                  {recipe.methodKey === 'espresso'
                    ? t('Chiết xuất (Yield)', 'Shot Yield')
                    : t('Lượng nước', 'Water Volume')}
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                  {scaledWaterMl}ml
                </p>
                <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/65 block truncate">
                  {isVi ? recipe.yieldNoteVi : recipe.yieldNoteEn}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/60 flex items-center gap-1">
                  <Thermometer className="w-3 h-3" />
                  {t('Nhiệt & Thời gian', 'Temp & Time')}
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                  {recipe.waterTempC}
                </p>
                <span className="text-[11px] font-mono tabular-nums text-[#202020]/60 dark:text-[#F1EFEA]/65 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {isVi ? recipe.totalTimeVi : recipe.totalTimeEn}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/60 block">
                  {t('Cỡ xay chuẩn', 'Grind Size')}
                </span>
                <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug pt-0.5">
                  {isVi ? recipe.grindSizeVi : recipe.grindSizeEn}
                </p>
                <span className="text-[11px] font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] block">
                  {recipe.grindMicron}
                </span>
              </div>
            </div>

            {/* Bloom / Pre-infusion Line */}
            <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/80">
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {t('Giai đoạn ủ nở (Bloom / Pre-infusion):', 'Bloom / Pre-infusion:')}{' '}
              </span>
              <span className="font-mono tabular-nums">
                {isVi ? recipe.bloomVi : recipe.bloomEn}
              </span>
              {servings > 1 && (
                <span className="text-[#202020]/55 dark:text-[#F1EFEA]/60">
                  {' '}
                  · {t(`Đang nhân định lượng ${servings}× (giữ nguyên nhiệt độ & thời gian)`, `Scaled ${servings}× (keep temp & target time steady)`)}
                </span>
              )}
            </p>

            {/* Step-by-Step Brewing Instructions */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {t('Quy trình chiết xuất từng bước', 'Step-by-Step Extraction')}
              </h4>
              <ol className="space-y-2.5">
                {(isVi ? recipe.stepsVi : recipe.stepsEn).map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                    <span className="font-mono text-xs font-bold tabular-nums text-[#00552B] dark:text-[#C6A667] pt-0.5 shrink-0">
                      {String(i + 1).padStart(2, '0')}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Dial-In Troubleshooting */}
            <div className="p-4 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 space-y-1">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {t('Chỉnh vị nhanh khi pha (Dial-in Fix)', 'Quick Dial-In Adjustment')}
              </p>
              <p className="text-xs text-[#202020]/78 dark:text-[#F1EFEA]/80 leading-relaxed">
                {isVi ? recipe.dialInFixVi : recipe.dialInFixEn}
              </p>
            </div>
          </div>

          {/* Bottom Cross-Links */}
          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <Link
              to={localePath('/brewing-handbook')}
              className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{t('Mở đồng hồ bấm giờ & 15 Cẩm nang pha chế', 'Open Brew Timer & 15 Craft Guides')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={localePath('/brewing')}
              className="font-medium text-[#202020]/65 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors whitespace-nowrap"
            >
              {t(
                `So sánh Guideline ${ROASTED_GUIDELINE_PROFILES.length} dòng rang xay →`,
                `Compare All ${ROASTED_GUIDELINE_PROFILES.length} Roasted Guidelines →`
              )}
            </Link>
          </div>
        </div>
      </div>
      )}
    </section>
  );
};
