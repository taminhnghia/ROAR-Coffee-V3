import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import { StoryCardGenerator } from '../components/StoryCardGeneratorModal';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import { TasteProfileAdvisor } from '../components/TasteProfileAdvisor';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

export const PersonalitiesPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const { lang, t, localePath } = useI18n();
  const { personalities, setCustomBreadcrumb } = useStore();
  const [storyCardSlug, setStoryCardSlug] = useState<string | null>(null);

  const selected = slug ? personalities.find((p) => p.slug === slug) : null;

  useEffect(() => {
    if (!selected) {
      setCustomBreadcrumb(null);
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setCustomBreadcrumb([
      { labelVi: '8 Linh Vật Bản Sắc', labelEn: 'Eight Brand Archetypes', to: '/personalities' },
      { labelVi: selected.animal_vi, labelEn: selected.animal_en },
    ]);
    return () => setCustomBreadcrumb(null);
  }, [selected, setCustomBreadcrumb]);

  if (slug && selected) {
    const isPanther = selected.slug === 'black-panther';
    const isDragon = selected.slug === 'dragon';
    const isSovereign = isPanther || isDragon;
    const accentColor = isDragon
      ? 'text-[#E2C175]'
      : isPanther
        ? 'text-[#C6A667]'
        : 'text-[#00552B] dark:text-[#C6A667]';

    const currentIndex = personalities.findIndex((p) => p.slug === selected.slug);
    const prevPersonality =
      personalities.length > 1
        ? personalities[(currentIndex - 1 + personalities.length) % personalities.length]
        : null;
    const nextPersonality =
      personalities.length > 1
        ? personalities[(currentIndex + 1) % personalities.length]
        : null;
    const otherPersonalities = personalities.filter((p) => p.slug !== selected.slug);

    return (
      <div
        className={
          isPanther
            ? 'bg-[#0B0B0B] text-[#F8F5EF]'
            : isDragon
              ? 'bg-gradient-to-b from-[#061A11] via-[#0A2519] to-[#08130E] text-[#FBF7EE]'
              : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA]'
        }
      >
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
          <Link
            to={localePath('/personalities')}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline ${accentColor}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('Tất cả 8 Linh Vật Bản Sắc ROAR', 'All Eight ROAR Archetypes')}</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
              <div
                className={`aspect-square rounded-2xl overflow-hidden border p-4 sm:p-5 ${
                  isPanther
                    ? 'border-[#C6A667]/40 bg-[#111312]'
                    : isDragon
                      ? 'border-[#D8B66E]/45 bg-[#0A2217]'
                      : 'border-[#202020]/10 dark:border-[#C6A667]/20 bg-[#FAF8F3] dark:bg-[#141E19]'
                }`}
              >
                <div
                  className={`w-full h-full rounded-xl overflow-hidden border ${
                    isPanther
                      ? 'bg-[#090A09] border-[#C6A667]/25'
                      : isDragon
                        ? 'bg-[#061810] border-[#D8B66E]/30'
                        : 'bg-[#F3EFE5] border-[#202020]/8 dark:border-[#C6A667]/15'
                  }`}
                >
                  <MediaImage
                    imageKey={selected.custom_image_url || selected.image_key}
                    alt={`${selected.animal_en} — ${selected.animal_vi}`}
                    className="w-full h-full object-cover scale-[1.09]"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${accentColor}`}>
                  {isPanther
                    ? t('Song Đỉnh Linh Vật · 07 · Tuyệt Tác Độc Bản', 'Sovereign Crest · 07 · Quiet Luxury Reserve')
                    : isDragon
                      ? t('Song Đỉnh Linh Vật · 08 · Biểu Tượng Hào Khí Việt', 'Sovereign Crest · 08 · Imperial Heritage')
                      : t('8 Linh Vật – 8 Dấu Ấn Bản Sắc ROAR', 'Eight Archetypes. Eight Distinct Characters.')}
                </p>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
                  {lang === 'vi' ? selected.animal_vi : `${selected.animal_en} — ${selected.animal_vi}`}
                </h1>
                <p className={`text-sm font-semibold tracking-wide ${accentColor}`}>
                  {lang === 'vi' ? selected.traits_vi : selected.traits_en}
                </p>
              </div>

              {(() => {
                const rawStory = (lang === 'vi' ? selected.story_vi : selected.story_en).trim();
                const blocks = rawStory.split(/\n\n+/).filter(Boolean);
                const prelude = blocks[0] || '';
                const chapters = blocks.slice(1);
                return (
                  <div className="space-y-6">
                    {prelude && (
                      <blockquote
                        className={`rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 text-base sm:text-[17px] leading-[1.8] font-medium ${
                          isDragon
                            ? 'bg-[#081F15]/85 border-[#E2C175]/35 text-[#FBF7EE]/95'
                            : isPanther
                              ? 'bg-[#141615]/85 border-[#C6A667]/30 text-[#F8F5EF]/95'
                              : 'bg-white/85 dark:bg-[#131E18]/90 border-[#00552B]/18 dark:border-[#C6A667]/25 text-[#202020]/90 dark:text-[#F1EFEA]/90'
                        }`}
                      >
                        {prelude}
                      </blockquote>
                    )}

                    {chapters.length > 0 && (
                      <div className="space-y-5 pt-1">
                        {chapters.map((block, bIdx) => {
                          const lines = block.split('\n').filter(Boolean);
                          const hasHeading = lines.length > 1 && /^[IVX]+\.\s/.test(lines[0]);
                          const heading = hasHeading ? lines[0] : null;
                          const bodyText = hasHeading ? lines.slice(1).join('\n') : block;

                          return (
                            <article
                              key={bIdx}
                              className={`rounded-xl border p-4 sm:p-5 space-y-2 ${
                                isPanther
                                  ? 'bg-[#141615]/80 border-[#C6A667]/20'
                                  : isDragon
                                    ? 'bg-[#081F15]/75 border-[#D8B66E]/25'
                                    : 'bg-white/75 dark:bg-[#131E18]/85 border-[#202020]/8 dark:border-white/8'
                              }`}
                            >
                              {heading && (
                                <h2 className={`text-xs sm:text-sm font-bold uppercase tracking-[0.12em] ${accentColor}`}>
                                  {heading}
                                </h2>
                              )}
                              <p
                                className={`text-sm sm:text-[15px] leading-[1.85] whitespace-pre-line ${
                                  isSovereign ? 'text-[#F8F5EF]/84' : 'text-[#202020]/82 dark:text-[#F1EFEA]/82'
                                }`}
                              >
                                {bodyText}
                              </p>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div
                className={`p-5 rounded-xl border ${
                  isPanther
                    ? 'bg-[#141414] border-[#C6A667]/35'
                    : isDragon
                      ? 'bg-[#081E14]/90 border-[#D8B66E]/40'
                      : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <span className="text-xs opacity-65 block mb-1">{t('Dòng cà phê gắn kết bản sắc', 'Paired Coffee Expression')}</span>
                <p className="text-base font-bold">
                  {lang === 'vi' ? selected.product_association_vi : selected.product_association_en}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {selected.is_future_collection !== 1 && (
                    <Link
                      to={localePath(
                        selected.slug === 'black-panther'
                          ? '/signature-reserve'
                          : `/product/${selected.associated_product_slug}`
                      )}
                      className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 ${
                        isDragon
                          ? 'bg-[#D8B66E] text-[#081A11]'
                          : isPanther
                            ? 'bg-[#C6A667] text-[#111111]'
                            : 'bg-[#00552B] text-white'
                      }`}
                    >
                      <span>{t('Khám phá sản phẩm gắn kết', 'Explore Associated Coffee')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setStoryCardSlug(selected.slug)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                      isDragon
                        ? 'border-[#D8B66E]/60 text-[#E2C175] hover:bg-[#D8B66E]/15'
                        : isPanther
                          ? 'border-[#C6A667]/60 text-[#C6A667] hover:bg-[#C6A667]/15'
                          : 'border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 dark:hover:bg-[#C6A667]/10'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Tạo Thẻ Gu 9:16 đăng Story', 'Create 9:16 Story Card')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Prev / Next Story Bar */}
          {(prevPersonality || nextPersonality) && (
            <div
              className={`pt-6 border-t flex flex-wrap items-center justify-between gap-4 ${
                isSovereign ? 'border-[#C6A667]/25' : 'border-[#202020]/10 dark:border-white/10'
              }`}
            >
              {prevPersonality ? (
                <Link
                  to={localePath(`/personalities/${prevPersonality.slug}`)}
                  className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold transition-colors ${
                    isSovereign
                      ? 'text-[#F8F5EF]/80 hover:text-[#E2C175]'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>
                    {t('Trước:', 'Previous:')}{' '}
                    <strong>{lang === 'vi' ? prevPersonality.animal_vi : prevPersonality.animal_en}</strong>
                  </span>
                </Link>
              ) : (
                <span />
              )}

              {nextPersonality && (
                <Link
                  to={localePath(`/personalities/${nextPersonality.slug}`)}
                  className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold transition-colors ${
                    isSovereign
                      ? 'text-[#F8F5EF]/80 hover:text-[#E2C175]'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                  }`}
                >
                  <span>
                    {t('Tiếp theo:', 'Next:')}{' '}
                    <strong>{lang === 'vi' ? nextPersonality.animal_vi : nextPersonality.animal_en}</strong>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              )}
            </div>
          )}

          {/* Remaining 7 Brand Personalities Grid */}
          {otherPersonalities.length > 0 && (
            <section className="pt-4 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${accentColor}`}>
                    {t('KHÁM PHÁ THÊM', 'EXPLORE MORE')}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold mt-1">
                    {t('Các linh vật bản sắc còn lại', 'Discover the Other ROAR Archetypes')}
                  </h2>
                </div>
                <Link
                  to={localePath('/personalities')}
                  className={`text-xs font-semibold hover:underline ${accentColor}`}
                >
                  {t('Xem tổng quan 8 linh vật →', 'View all 8 archetypes →')}
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {otherPersonalities.map((other) => {
                  const otherIsPanther = other.slug === 'black-panther';
                  const otherIsDragon = other.slug === 'dragon';
                  const originalIdx = personalities.findIndex((x) => x.slug === other.slug);
                  const idxBadge = String(originalIdx + 1).padStart(2, '0');
                  return (
                    <Link
                      key={other.slug}
                      to={localePath(`/personalities/${other.slug}`)}
                      className={`group rounded-xl border overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 ${
                        otherIsPanther
                          ? 'bg-[#111312] border-[#C6A667]/45 hover:border-[#C6A667] text-[#F8F5EF]'
                          : otherIsDragon
                            ? 'bg-[#082217] border-[#D8B66E]/45 hover:border-[#E2C175] text-[#FBF7EE]'
                            : isSovereign
                              ? 'bg-[#141A16] border-[#C6A667]/25 hover:border-[#C6A667]/70 text-[#F8F5EF]'
                              : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/50 text-[#202020] dark:text-[#F1EFEA]'
                      }`}
                    >
                      <div className="aspect-square overflow-hidden bg-[#0E1310] relative">
                        <MediaImage
                          imageKey={other.custom_image_url || other.image_key}
                          alt={`${other.animal_en} — ${other.animal_vi}`}
                          className="w-full h-full object-cover scale-[1.08] group-hover:scale-[1.13] transition-transform duration-200"
                        />
                        <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/65 text-[#C6A667] font-mono text-[10px] font-bold tabular-nums">
                          {idxBadge}
                        </span>
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between space-y-1.5">
                        <div>
                          <p className="text-xs font-bold leading-snug">
                            {lang === 'vi' ? other.animal_vi : other.animal_en}
                          </p>
                          <p className="text-[10px] opacity-65 line-clamp-2 mt-0.5">
                            {lang === 'vi' ? other.traits_vi : other.traits_en}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold pt-0.5 ${
                            otherIsDragon
                              ? 'text-[#E2C175]'
                              : isSovereign || otherIsPanther
                                ? 'text-[#C6A667]'
                                : 'text-[#00552B] dark:text-[#C6A667]'
                          }`}
                        >
                          <span>{t('Đọc truyện', 'Read')}</span>
                          <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <EcosystemInterlinkHub context="explore" currentId="personalities" />
        </div>

        <StoryCardGenerator
          mode="modal"
          open={Boolean(storyCardSlug)}
          initialArchetypeSlug={storyCardSlug || selected.slug}
          onClose={() => setStoryCardSlug(null)}
        />
      </div>
    );
  }

  const standardPersonalities = personalities.filter(
    (p) => p.slug !== 'black-panther' && p.slug !== 'dragon'
  );
  const pantherPersonality = personalities.find((p) => p.slug === 'black-panther');
  const dragonPersonality = personalities.find((p) => p.slug === 'dragon');

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {t('8 LINH VẬT BẢN SẮC – 8 TUYÊN NGÔN KHÍ CHẤT', 'EIGHT ARCHETYPES. EIGHT DISTINCT CHARACTERS.')}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance tracking-tight">
            {t('Khám phá Linh Vật Bản Sắc ROAR COFFEE', 'The Eight Archetypes of ROAR COFFEE')}
          </h1>
          <p className="text-sm sm:text-base text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
            {t(
              'Mỗi mẻ rang mang một cốt cách kinh điển — từ 6 linh vật di sản giàu bản lĩnh đến song đỉnh Báo Đen độc bản và Rồng Thăng Long mang hào khí cà phê Việt vươn tầm thế giới.',
              'Each roast embodies an enduring archetype — uniting six heritage spirits beneath our dual sovereign crests: the exclusive Black Panther and the soaring Imperial Dragon.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStoryCardSlug('dragon')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <Sparkles className="w-4 h-4 text-[#C6A667]" />
          <span>{t('Tạo Thẻ Gu 9:16 đăng Story', 'Create 9:16 Story Card')}</span>
        </button>
      </div>

      {/* 6 Standard Mascots: Compact Horizontal Editorial Grid — 2 per row */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {t('01–06 · Lục Đại Linh Vật Di Sản', '01–06 · Six Heritage Archetypes')}
          </p>
          <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
            {t('Hổ · Sư Tử · Cáo · Đại Bàng · Sói · Cú Mèo', 'Tiger · Lion · Fox · Eagle · Wolf · Owl')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {standardPersonalities.map((m) => {
            const globalIdx = personalities.findIndex((p) => p.slug === m.slug);
            const indexLabel = String((globalIdx >= 0 ? globalIdx : 0) + 1).padStart(2, '0');
            const openingParagraph = (lang === 'vi' ? m.story_vi : m.story_en).split('\n\n')[0];

            return (
              <div
                key={m.slug}
                className="group rounded-2xl border bg-[#FAF8F3] dark:bg-[#121C17] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 overflow-hidden flex flex-col sm:flex-row transition-[transform,border-color] duration-200 hover:-translate-y-0.5"
              >
                <Link
                  to={localePath(`/personalities/${m.slug}`)}
                  className="sm:w-44 md:w-48 shrink-0 aspect-[4/3] sm:aspect-auto bg-[#F3EFE5] overflow-hidden border-b sm:border-b-0 sm:border-r border-[#202020]/8 dark:border-[#C6A667]/15"
                >
                  <MediaImage
                    imageKey={m.custom_image_url || m.image_key}
                    alt={`${m.animal_en} — ${m.animal_vi}`}
                    className="w-full h-full object-cover scale-[1.09] group-hover:scale-[1.13] transition-transform duration-200"
                  />
                </Link>

                <div className="p-4 sm:p-5 flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                        {indexLabel} / {String(personalities.length).padStart(2, '0')}
                      </span>
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-50">
                        {m.animal_en}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold tracking-tight">
                      <Link
                        to={localePath(`/personalities/${m.slug}`)}
                        className="hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors"
                      >
                        {lang === 'vi' ? m.animal_vi : `${m.animal_en} · ${m.animal_vi}`}
                      </Link>
                    </h2>

                    <p className="text-[11px] font-semibold tracking-wide text-[#00552B] dark:text-[#C6A667]">
                      {lang === 'vi' ? m.traits_vi : m.traits_en}
                    </p>

                    <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed line-clamp-3">
                      {openingParagraph}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={localePath(`/product/${m.associated_product_slug}`)}
                      className="text-[11px] font-semibold opacity-80 hover:opacity-100 hover:underline truncate max-w-[65%]"
                    >
                      {lang === 'vi' ? m.product_association_vi : m.product_association_en}
                    </Link>
                    <Link
                      to={localePath(`/personalities/${m.slug}`)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>{t('Đọc trường ca', 'Read Story')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dual Sovereign Flagship Crests — 1 per row, full width each */}
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-[#202020]/15 dark:bg-[#C6A667]/25" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00552B] dark:text-[#C6A667] text-center">
            {t('07–08 · Song Đỉnh Linh Vật Tuyệt Tác — Báo Đen & Rồng Thăng Long', '07–08 · Dual Sovereign Masterpieces — Black Panther & Imperial Dragon')}
          </p>
          <span className="h-px flex-1 bg-[#202020]/15 dark:bg-[#C6A667]/25" />
        </div>

        {/* Flagship 07 (1 per row): Black Panther — Obsidian & Champagne Gold */}
        {pantherPersonality && (
          <div className="group rounded-2xl border border-[#C6A667]/45 bg-[#101211] text-[#F8F5EF] overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors hover:border-[#C6A667]/80">
            <Link
              to={localePath(`/personalities/${pantherPersonality.slug}`)}
              className="lg:col-span-4 aspect-[4/3] lg:aspect-auto bg-[#090A09] overflow-hidden border-b lg:border-b-0 lg:border-r border-[#C6A667]/25"
            >
              <MediaImage
                imageKey={pantherPersonality.custom_image_url || pantherPersonality.image_key}
                alt={`${pantherPersonality.animal_en} — ${pantherPersonality.animal_vi}`}
                className="w-full h-full object-cover scale-[1.07] group-hover:scale-[1.11] transition-transform duration-300"
              />
            </Link>

            <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums tracking-[0.16em] text-[#C6A667] uppercase">
                    07 / {String(personalities.length).padStart(2, '0')} · {t('Tuyệt Tác Độc Bản Thượng Lưu', 'Quiet Luxury Flagship')}
                  </span>
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F8F5EF]/45">
                    {pantherPersonality.animal_en}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8F5EF]">
                  {lang === 'vi'
                    ? `${pantherPersonality.animal_vi} — Huyền Thoại Ẩn Mình`
                    : `${pantherPersonality.animal_en} — The Silent Sovereign`}
                </h2>

                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C6A667]">
                  {lang === 'vi' ? pantherPersonality.traits_vi : pantherPersonality.traits_en}
                </p>

                <p className="text-sm text-[#F8F5EF]/84 leading-relaxed line-clamp-4">
                  {(lang === 'vi' ? pantherPersonality.story_vi : pantherPersonality.story_en).split('\n\n')[0]}
                </p>
              </div>

              <div className="pt-4 border-t border-[#C6A667]/20 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-[#F8F5EF]/50 block">
                    {t('Phiên bản kết tinh độc quyền', 'Exclusive Paired Release')}
                  </span>
                  <span className="text-sm font-bold text-[#C6A667]">
                    {lang === 'vi' ? pantherPersonality.product_association_vi : pantherPersonality.product_association_en}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    to={localePath('/signature-reserve')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                  >
                    <span>{t('Khám phá Signature Reserve', 'Explore Signature Reserve')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to={localePath(`/personalities/${pantherPersonality.slug}`)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C6A667]/45 text-[#C6A667] hover:bg-[#C6A667]/12 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>{t('Đọc trọn trường ca', 'Full Story')}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Flagship 08 (1 per row): Imperial Dragon — Imperial Emerald & Burnished Gold */}
        {dragonPersonality && (
          <div className="group rounded-2xl border border-[#D8B66E]/55 bg-gradient-to-br from-[#072015] via-[#0B2C1D] to-[#0D1A13] text-[#FBF7EE] overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors hover:border-[#E2C175]">
            <Link
              to={localePath(`/personalities/${dragonPersonality.slug}`)}
              className="lg:col-span-4 aspect-[4/3] lg:aspect-auto bg-[#061810] overflow-hidden border-b lg:border-b-0 lg:border-r border-[#D8B66E]/30"
            >
              <MediaImage
                imageKey={dragonPersonality.custom_image_url || dragonPersonality.image_key}
                alt={`${dragonPersonality.animal_en} — ${dragonPersonality.animal_vi}`}
                className="w-full h-full object-cover scale-[1.07] group-hover:scale-[1.11] transition-transform duration-300"
              />
            </Link>

            <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums tracking-[0.16em] text-[#E2C175] uppercase">
                    08 / {String(personalities.length).padStart(2, '0')} · {t('Biểu Tượng Hào Khí Đại Ngàn Việt', 'Imperial Heritage Flagship')}
                  </span>
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#FBF7EE]/50">
                    {dragonPersonality.animal_en}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#FBF7EE]">
                  {lang === 'vi'
                    ? `${dragonPersonality.animal_vi} — Khí Phách Vươn Tầm Thế Giới`
                    : `${dragonPersonality.animal_en} — Sovereign Global Ascent`}
                </h2>

                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E2C175]">
                  {lang === 'vi' ? dragonPersonality.traits_vi : dragonPersonality.traits_en}
                </p>

                <p className="text-sm text-[#FBF7EE]/85 leading-relaxed line-clamp-4">
                  {(lang === 'vi' ? dragonPersonality.story_vi : dragonPersonality.story_en).split('\n\n')[0]}
                </p>
              </div>

              <div className="pt-4 border-t border-[#D8B66E]/25 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-[#FBF7EE]/55 block">
                    {t('Tam tinh hoa vùng nguyên liệu Việt', 'Vietnamese Highland Heritage Triad')}
                  </span>
                  <span className="text-sm font-bold text-[#E2C175]">
                    {lang === 'vi' ? dragonPersonality.product_association_vi : dragonPersonality.product_association_en}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    to={localePath(`/product/${dragonPersonality.associated_product_slug}`)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#D8B66E] text-[#081A11] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                  >
                    <span>{t('Khám phá ROAR Rồng Thăng Long', 'Explore Imperial Dragon')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to={localePath(`/personalities/${dragonPersonality.slug}`)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#D8B66E]/50 text-[#E2C175] hover:bg-[#D8B66E]/15 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>{t('Đọc trọn trường ca', 'Full Story')}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <TasteProfileAdvisor />

      <EcosystemInterlinkHub context="explore" currentId="personalities" />

      <StoryCardGenerator
        mode="modal"
        open={Boolean(storyCardSlug)}
        initialArchetypeSlug={storyCardSlug || 'dragon'}
        onClose={() => setStoryCardSlug(null)}
      />
    </div>
  );
};
