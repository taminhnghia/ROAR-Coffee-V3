import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Flame, SlidersHorizontal, Thermometer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  ROASTED_GUIDELINE_PROFILES,
  type FlavorFamilyKey,
  type RoastedGuidelineProfile,
} from '../lib/dossiers/roastedGuidelineTasting';

interface RoastedCatalogGuideSectionProps {
  compact?: boolean;
}

const ROAST_SEGMENTS = [
  { level: 1, color: '#C79A63' },
  { level: 2, color: '#A97442' },
  { level: 3, color: '#86512B' },
  { level: 4, color: '#5C3218' },
  { level: 5, color: '#361C0E' },
];

const INITIAL_VISIBLE_COUNT = 6;

export const RoastedCatalogGuideSection: React.FC<RoastedCatalogGuideSectionProps> = ({
  compact = false,
}) => {
  const { lang, t, localePath } = useI18n();
  const isVi = lang === 'vi';
  const sectionRef = useRef<HTMLElement | null>(null);

  const [viewMode, setViewMode] = useState<'tasting' | 'guideline'>('tasting');
  const [familyFilter, setFamilyFilter] = useState<'all' | FlavorFamilyKey>('all');
  const [showAllCards, setShowAllCards] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>(ROASTED_GUIDELINE_PROFILES[0].slug);
  const [activeMethodIdx, setActiveMethodIdx] = useState<number>(0);
  const [servings, setServings] = useState<1 | 2 | 4>(1);

  const filteredProfiles = useMemo(() => {
    if (familyFilter === 'all') return ROASTED_GUIDELINE_PROFILES;
    return ROASTED_GUIDELINE_PROFILES.filter((p) => p.flavorFamily === familyFilter);
  }, [familyFilter]);

  const visibleProfiles = useMemo(() => {
    if (showAllCards || familyFilter !== 'all') return filteredProfiles;
    return filteredProfiles.slice(0, INITIAL_VISIBLE_COUNT);
  }, [filteredProfiles, showAllCards, familyFilter]);

  const activeProfile: RoastedGuidelineProfile = useMemo(() => {
    const inFiltered = filteredProfiles.find((p) => p.slug === selectedSlug);
    if (inFiltered) return inFiltered;
    return filteredProfiles[0] || ROASTED_GUIDELINE_PROFILES[0];
  }, [filteredProfiles, selectedSlug]);

  const activeRecipe = activeProfile.recipes[activeMethodIdx] || activeProfile.recipes[0];

  const handleSelectProfileForGuideline = (profile: RoastedGuidelineProfile) => {
    setSelectedSlug(profile.slug);
    const recIdx = profile.recipes.findIndex((r) => r.recommended);
    setActiveMethodIdx(recIdx >= 0 ? recIdx : 0);
    setServings(1);
    setViewMode('guideline');
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSwitchProfile = (profile: RoastedGuidelineProfile) => {
    setSelectedSlug(profile.slug);
    const recIdx = profile.recipes.findIndex((r) => r.recommended);
    setActiveMethodIdx(recIdx >= 0 ? recIdx : 0);
    setServings(1);
  };

  const familyTabs: { id: 'all' | FlavorFamilyKey; labelVi: string; labelEn: string }[] = [
    { id: 'all', labelVi: `Tất cả (${ROASTED_GUIDELINE_PROFILES.length})`, labelEn: `All (${ROASTED_GUIDELINE_PROFILES.length})` },
    { id: 'bold', labelVi: 'Đậm mạnh · Socola', labelEn: 'Bold · Cacao' },
    { id: 'balanced', labelVi: 'Hài hòa · Hạt dẻ', labelEn: 'Balanced · Nutty' },
    { id: 'aromatic', labelVi: 'Thơm thanh · Hoa quả', labelEn: 'Aromatic · Floral' },
    { id: 'espresso', labelVi: 'Espresso & Crema', labelEn: 'Espresso' },
  ];

  const scaledDoseG = Math.round(activeRecipe.doseG * servings * 10) / 10;
  const scaledWaterMl = Math.round(activeRecipe.waterMl * servings);
  const hiddenCount = filteredProfiles.length - visibleProfiles.length;

  return (
    <section
      ref={sectionRef}
      id="roasted-guideline-catalog"
      aria-labelledby="roasted-catalog-guide-heading"
      className={`bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      } space-y-3.5`}
    >
      {/* Compact Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#202020]/10 dark:border-white/10">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2
              id="roasted-catalog-guide-heading"
              className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight"
            >
              {t('Guideline Pha Chế & Tasting Notes', 'Brewing Guidelines & Tasting Notes')}
            </h2>
            <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
              · {ROASTED_GUIDELINE_PROFILES.length} {t('dòng rang xay ROAR', 'ROAR roasted lines')}
            </span>
          </div>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/70 mt-0.5">
            {t(
              'So sánh tầng hương, mức rang và mở công thức pha chuẩn (tỷ lệ, micron, nhiệt độ) theo từng dòng.',
              'Compare aroma notes, roast level & exact brew recipes (ratio, micron grind, water temp) per line.'
            )}
          </p>
        </div>

        {/* View Mode Segmented Control */}
        <div
          role="tablist"
          aria-label={t('Chế độ xem hướng dẫn', 'Guide view mode')}
          className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#202020]/6 dark:bg-white/8 self-start sm:self-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'tasting'}
            onClick={() => setViewMode('tasting')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
              viewMode === 'tasting'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/75 dark:text-[#F1EFEA]/80 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            {t('Tasting Notes', 'Tasting Notes')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'guideline'}
            onClick={() => setViewMode('guideline')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
              viewMode === 'guideline'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/75 dark:text-[#F1EFEA]/80 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            {t('Guideline pha chế', 'Brew Recipes')}
          </button>
        </div>
      </div>

      {/* Compact Flavor Family Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {familyTabs.map((tab) => {
          const active = familyFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFamilyFilter(tab.id);
                if (tab.id !== 'all') setShowAllCards(false);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
                active
                  ? 'bg-[#202020] dark:bg-[#C6A667] text-white dark:text-[#111111] border-[#202020] dark:border-[#C6A667]'
                  : 'bg-transparent text-[#202020]/75 dark:text-[#F1EFEA]/80 border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667]'
              }`}
            >
              {isVi ? tab.labelVi : tab.labelEn}
            </button>
          );
        })}
      </div>

      {/* VIEW 1: COMPACT TASTING NOTES MATRIX (3-COL GRID, 6 BY DEFAULT) */}
      {viewMode === 'tasting' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleProfiles.map((item) => {
              const bestRecipe = item.recipes.find((r) => r.recommended) || item.recipes[0];
              return (
                <article
                  key={item.slug}
                  className="bg-[#FAF7F0]/70 dark:bg-[#0E1512]/80 rounded-lg border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-col justify-between gap-2.5 hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/40 transition-colors"
                >
                  <div className="space-y-2">
                    {/* Top Line: Title + Roast Bar */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={localePath(`/product/${item.slug}`)}
                          className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors line-clamp-1"
                        >
                          {isVi ? item.nameVi : item.nameEn}
                        </Link>
                        <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] truncate mt-0.5">
                          {(isVi ? item.keyNotesVi : item.keyNotesEn).join(' · ')}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0 pt-0.5">
                        <div className="grid grid-cols-5 gap-0.5 w-14 h-1.5 rounded-full overflow-hidden">
                          {ROAST_SEGMENTS.map((seg) => (
                            <div
                              key={seg.level}
                              className="h-full"
                              style={{
                                backgroundColor: seg.color,
                                opacity: item.roastLevel >= seg.level - 0.5 ? 1 : 0.22,
                              }}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-[#202020]/55 dark:text-[#F1EFEA]/60">
                          {item.agtronRef}
                        </span>
                      </div>
                    </div>

                    {/* Single Concise Tasting Line (2-line clamp max) */}
                    <p className="text-[11px] text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed line-clamp-2">
                      {isVi ? item.tastingLayers.aromaVi : item.tastingLayers.aromaEn}
                    </p>

                    {/* Compact 4-Axis Sensory Strip */}
                    <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-[#202020]/8 dark:border-white/8 text-[11px]">
                      <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        {t('Đậm', 'Body')}{' '}
                        <strong className="font-mono text-[#202020] dark:text-[#F1EFEA]">{item.sensory.body.toFixed(1)}</strong>
                      </span>
                      <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        {t('Hương', 'Aroma')}{' '}
                        <strong className="font-mono text-[#202020] dark:text-[#F1EFEA]">{item.sensory.aroma.toFixed(1)}</strong>
                      </span>
                      <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        {t('Ngọt', 'Sweet')}{' '}
                        <strong className="font-mono text-[#202020] dark:text-[#F1EFEA]">{item.sensory.sweetness.toFixed(1)}</strong>
                      </span>
                      <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        {t('Chua', 'Acid')}{' '}
                        <strong className="font-mono text-[#202020] dark:text-[#F1EFEA]">{item.sensory.acidity.toFixed(1)}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Single-Row Brew Baseline + Action */}
                  <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/70 font-mono tabular-nums truncate">
                      <span className="font-sans font-semibold text-[#202020] dark:text-[#F1EFEA]">
                        {isVi ? bestRecipe.labelVi : bestRecipe.labelEn}
                      </span>
                      {' · '}
                      {bestRecipe.doseG}g/{bestRecipe.waterMl}ml
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectProfileForGuideline(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>{t('Guideline', 'Guideline')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {familyFilter === 'all' && filteredProfiles.length > INITIAL_VISIBLE_COUNT && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setShowAllCards((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/6 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                {showAllCards ? (
                  <>
                    <span>{t('Thu gọn danh sách', 'Show fewer lines')}</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>
                      {t(
                        `Xem thêm ${hiddenCount} dòng rang xay còn lại`,
                        `Show ${hiddenCount} more roasted lines`
                      )}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: COMPACT INTERACTIVE GUIDELINE INSPECTOR BY PRODUCT */}
      {viewMode === 'guideline' && (
        <div className="space-y-3.5">
          {/* Full-Visibility Wrapped Product Line Selector + Quick Prev/Next Controls */}
          <div className="pb-3 border-b border-[#202020]/10 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/65">
                {t(
                  `Chọn dòng sản phẩm (${filteredProfiles.findIndex((p) => p.slug === activeProfile.slug) + 1}/${filteredProfiles.length}):`,
                  `Select coffee line (${filteredProfiles.findIndex((p) => p.slug === activeProfile.slug) + 1}/${filteredProfiles.length}):`
                )}
              </span>
              {filteredProfiles.length > 1 && (
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={t('Sản phẩm trước', 'Previous line')}
                    onClick={() => {
                      const idx = filteredProfiles.findIndex((p) => p.slug === activeProfile.slug);
                      const prevIdx = (idx - 1 + filteredProfiles.length) % filteredProfiles.length;
                      handleSwitchProfile(filteredProfiles[prevIdx]);
                    }}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#202020]/15 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/85 hover:border-[#00552B] hover:text-[#00552B] dark:hover:border-[#C6A667] dark:hover:text-[#C6A667] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('Sản phẩm tiếp theo', 'Next line')}
                    onClick={() => {
                      const idx = filteredProfiles.findIndex((p) => p.slug === activeProfile.slug);
                      const nextIdx = (idx + 1) % filteredProfiles.length;
                      handleSwitchProfile(filteredProfiles[nextIdx]);
                    }}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#202020]/15 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/85 hover:border-[#00552B] hover:text-[#00552B] dark:hover:border-[#C6A667] dark:hover:text-[#C6A667] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {filteredProfiles.map((item) => {
                const active = item.slug === activeProfile.slug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => handleSwitchProfile(item)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B] shadow-xs'
                        : 'bg-[#FAF7F0] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                    }`}
                  >
                    {isVi ? item.nameVi : item.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Line Split Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
            {/* Left Summary: Tasting Profile */}
            <div className="lg:col-span-5 space-y-3">
              <div className="space-y-1">
                <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/65 font-mono tabular-nums">
                  {activeProfile.sku} · {activeProfile.agtronRef} · {t('Caffeine', 'Caffeine')} {activeProfile.caffeineMg}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {isVi ? activeProfile.nameVi : activeProfile.nameEn}
                </h3>
                <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  {(isVi ? activeProfile.keyNotesVi : activeProfile.keyNotesEn).join(' · ')}
                </p>
                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/70">
                  {isVi ? activeProfile.originVi : activeProfile.originEn} · {isVi ? activeProfile.roastLabelVi : activeProfile.roastLabelEn}
                </p>
              </div>

              <div className="divide-y divide-[#202020]/8 dark:divide-white/8 border-y border-[#202020]/10 dark:border-white/10 text-xs">
                <div className="py-2">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    01. {t('Hương:', 'Aroma:')}{' '}
                  </span>
                  <span className="text-[#202020]/75 dark:text-[#F1EFEA]/80">
                    {isVi ? activeProfile.tastingLayers.aromaVi : activeProfile.tastingLayers.aromaEn}
                  </span>
                </div>
                <div className="py-2">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    02. {t('Vị:', 'Palate:')}{' '}
                  </span>
                  <span className="text-[#202020]/75 dark:text-[#F1EFEA]/80">
                    {isVi ? activeProfile.tastingLayers.palateVi : activeProfile.tastingLayers.palateEn}
                  </span>
                </div>
                <div className="py-2">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    03. {t('Hậu vị:', 'Finish:')}{' '}
                  </span>
                  <span className="text-[#202020]/75 dark:text-[#F1EFEA]/80">
                    {isVi ? activeProfile.tastingLayers.aftertasteVi : activeProfile.tastingLayers.aftertasteEn}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-[11px] text-[#202020]/75 dark:text-[#F1EFEA]/80">
                <p>
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1">
                    <Flame className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" />
                    {t('Ủ degas:', 'Degas:')}{' '}
                  </span>
                  {isVi ? activeProfile.degasWindowVi : activeProfile.degasWindowEn}
                </p>
                <p>
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Kết hợp:', 'Pairing:')}{' '}
                  </span>
                  {isVi ? activeProfile.foodPairingVi : activeProfile.foodPairingEn}
                </p>
              </div>

              <Link
                to={localePath(`/product/${activeProfile.slug}`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>{t('Xem chi tiết & Đặt mua', 'View Product & Order')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Right Interactive Recipe */}
            <div className="lg:col-span-7 bg-[#FAF7F0] dark:bg-[#0E1512] rounded-lg p-4 space-y-3.5">
              {/* Method & Servings Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#202020]/6 dark:bg-white/8">
                  {activeProfile.recipes.map((r, idx) => {
                    const active = idx === activeMethodIdx;
                    return (
                      <button
                        key={r.methodKey}
                        type="button"
                        onClick={() => setActiveMethodIdx(idx)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#202020]/6 dark:bg-white/8">
                  {([1, 2, 4] as const).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setServings(mult)}
                      className={`px-2 py-1 rounded-md text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        servings === mult
                          ? 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667]'
                          : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                      }`}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>
              </div>

              {/* 4-Col KPI Parameters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-[#202020]/10 dark:border-white/10">
                <div>
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 block">
                    {t('Lượng cà phê', 'Dose')}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {scaledDoseG}g
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#202020]/60 dark:text-[#F1EFEA]/65 block">
                    {activeRecipe.ratioText}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 block">
                    {activeRecipe.methodKey === 'espresso' ? t('Chiết xuất', 'Yield') : t('Nước nóng', 'Water')}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {scaledWaterMl}ml
                  </span>
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/65 block truncate">
                    {isVi ? activeRecipe.yieldNoteVi : activeRecipe.yieldNoteEn}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 flex items-center gap-1">
                    <Thermometer className="w-3 h-3" />
                    {t('Nhiệt & Thời gian', 'Temp & Time')}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA] block">
                    {activeRecipe.waterTempC}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#202020]/60 dark:text-[#F1EFEA]/65 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {isVi ? activeRecipe.totalTimeVi : activeRecipe.totalTimeEn}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 block">
                    {t('Cỡ xay', 'Grind Size')}
                  </span>
                  <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] block pt-0.5">
                    {isVi ? activeRecipe.grindSizeVi : activeRecipe.grindSizeEn}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] block">
                    {activeRecipe.grindMicron}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/80">
                <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Ủ nở (Bloom):', 'Bloom:')}{' '}
                </span>
                <span className="font-mono tabular-nums">
                  {isVi ? activeRecipe.bloomVi : activeRecipe.bloomEn}
                </span>
              </p>

              <ol className="space-y-1.5">
                {(isVi ? activeRecipe.stepsVi : activeRecipe.stepsEn).map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                    <span className="font-mono text-[11px] font-bold tabular-nums text-[#00552B] dark:text-[#C6A667] pt-0.5 shrink-0">
                      {String(i + 1).padStart(2, '0')}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10">
                <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/80 leading-relaxed">
                  <span className="font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1 mr-1">
                    <SlidersHorizontal className="w-3 h-3" />
                    {t('Chỉnh vị nhanh:', 'Dial-in fix:')}
                  </span>
                  {isVi ? activeRecipe.dialInFixVi : activeRecipe.dialInFixEn}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
