import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ROAR_PIM_FAMILIES } from '../../lib/roarPim';
import { useI18n } from '../../i18n/I18nContext';

/**
 * C02 reusable CollectionHero header shell (preserves sunlit luxury editorial language).
 */
export interface CollectionHeroProps {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel?: string;
  secondaryCtaTo?: string;
}

export const CollectionHero: React.FC<CollectionHeroProps> = ({
  eyebrow,
  title,
  subtitle,
  primaryCtaLabel,
  primaryCtaHref,
  secondaryCtaLabel,
  secondaryCtaTo,
}) => {
  const { localePath } = useI18n();
  return (
    <div className="space-y-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00552B] dark:text-[#D9BF84]">
        {eyebrow}
      </p>
      <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-[#10261C] dark:text-[#FAF7F0]">
        {title}
      </h1>
      <p className="text-base sm:text-lg leading-relaxed text-[#4F493E] dark:text-[#CFC8B9] max-w-xl">
        {subtitle}
      </p>
      <div className="flex flex-wrap gap-3 pt-1">
        <a
          href={primaryCtaHref}
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#003D25] hover:bg-[#005232] text-white text-sm font-semibold transition-colors"
        >
          {primaryCtaLabel}
          <ArrowRight className="w-4 h-4" />
        </a>
        {secondaryCtaLabel && secondaryCtaTo && (
          <Link
            to={localePath(secondaryCtaTo)}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#C6A667] text-[#003D25] dark:text-[#F0D493] hover:bg-[#F5EFE3] dark:hover:bg-[#192820] text-sm font-semibold transition-colors"
          >
            {secondaryCtaLabel}
          </Link>
        )}
      </div>
    </div>
  );
};

/**
 * C02 reusable ProductFamilyCard for navigating the 13 ROAR PIM families.
 */
export const ProductFamilyCard: React.FC<{
  labelVi: string;
  brandColorHex: string | null;
  route: string;
  count?: number;
}> = ({ labelVi, brandColorHex, route, count }) => {
  const { localePath } = useI18n();
  return (
    <Link
      to={localePath(route)}
      className="group flex items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] dark:border-[#C6A667]/25 bg-white dark:bg-[#14201A] px-3.5 py-2.5 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        {brandColorHex ? (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: brandColorHex }}
            aria-hidden="true"
          />
        ) : (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#9E9382] bg-transparent"
            aria-hidden="true"
          />
        )}
        <span className="text-xs font-semibold text-[#10261C] dark:text-[#FAF7F0] truncate">
          {labelVi}
        </span>
      </span>
      <span className="text-[11px] font-medium tabular-nums text-[#7A7161] dark:text-[#B3AB9B] group-hover:text-[#00552B] dark:group-hover:text-[#D9BF84]">
        {typeof count === 'number' ? `${count} SKU` : '→'}
      </span>
    </Link>
  );
};

/**
 * C02 reusable CoffeeProfileCard displaying sensory bar dimensions cleanly.
 */
export const CoffeeProfileCard: React.FC<{
  title: string;
  roast: string;
  origin: string;
  notes: string;
  metrics: Array<{ label: string; value: number }>;
}> = ({ title, roast, origin, notes, metrics }) => (
  <div className="rounded-2xl border border-[#E2D8C4] dark:border-[#C6A667]/25 bg-white dark:bg-[#14201A] p-5 space-y-4">
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#D9BF84]">
        {roast} · {origin}
      </p>
      <h4 className="mt-1 text-lg font-bold text-[#10261C] dark:text-[#FAF7F0]">{title}</h4>
      <p className="mt-1 text-xs text-[#665E4F] dark:text-[#B8B0A0]">{notes}</p>
    </div>
    <div className="space-y-2.5">
      {metrics.map((m) => (
        <div key={m.label} className="space-y-1">
          <div className="flex justify-between text-xs tabular-nums">
            <span className="text-[#4F493E] dark:text-[#CFC8B9]">{m.label}</span>
            <span className="font-semibold text-[#10261C] dark:text-[#FAF7F0]">{m.value}/100</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#EFE8DA] dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667]"
              style={{ width: `${Math.min(100, Math.max(0, m.value))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/**
 * C02 reusable ProductComparison table primitive.
 */
export const ProductComparison: React.FC<{
  rows: Array<{ name: string; origin: string; roast: string; brew: string; priceLabel: string }>;
}> = ({ rows }) => (
  <div className="overflow-x-auto rounded-2xl border border-[#E2D8C4] dark:border-[#C6A667]/25 bg-white dark:bg-[#14201A]">
    <table className="w-full text-left text-xs sm:text-sm">
      <thead className="border-b border-[#E8E0D2] dark:border-[#C6A667]/20 text-[11px] uppercase tracking-[0.12em] text-[#665E4F] dark:text-[#B8B0A0]">
        <tr>
          <th className="py-3 px-4">Dòng sản phẩm</th>
          <th className="py-3 px-4">Xuất xứ</th>
          <th className="py-3 px-4">Mức rang</th>
          <th className="py-3 px-4">Pha chế</th>
          <th className="py-3 px-4 text-right">Giá niêm yết</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#F0E9DC] dark:divide-white/10">
        {rows.map((r) => (
          <tr key={r.name} className="hover:bg-[#FAF7F2] dark:hover:bg-white/5">
            <td className="py-3 px-4 font-semibold text-[#10261C] dark:text-[#FAF7F0]">{r.name}</td>
            <td className="py-3 px-4 text-[#4F493E] dark:text-[#CFC8B9]">{r.origin}</td>
            <td className="py-3 px-4 text-[#4F493E] dark:text-[#CFC8B9]">{r.roast}</td>
            <td className="py-3 px-4 text-[#4F493E] dark:text-[#CFC8B9]">{r.brew}</td>
            <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#00552B] dark:text-[#D9BF84]">
              {r.priceLabel}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/**
 * C02 reusable BrewingRecommendation card.
 */
export const BrewingRecommendation: React.FC<{
  methodLabel: string;
  doseGrams: number;
  waterMl: number;
  waterTempC: string;
  extractionTime: string;
  tip: string;
}> = ({ methodLabel, doseGrams, waterMl, waterTempC, extractionTime, tip }) => (
  <div className="rounded-2xl border border-[#E2D8C4] dark:border-[#C6A667]/25 bg-[#FAF7F2] dark:bg-[#16231C] p-5 space-y-3">
    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#D9BF84]">
      Gợi ý chiết xuất chuẩn
    </p>
    <h4 className="text-base font-bold text-[#10261C] dark:text-[#FAF7F0]">{methodLabel}</h4>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
      <div>
        <span className="block text-[#7A7161] dark:text-[#9D9688]">Lượng bột</span>
        <strong className="text-[#10261C] dark:text-[#FAF7F0]">{doseGrams} g</strong>
      </div>
      <div>
        <span className="block text-[#7A7161] dark:text-[#9D9688]">Nước</span>
        <strong className="text-[#10261C] dark:text-[#FAF7F0]">{waterMl} ml</strong>
      </div>
      <div>
        <span className="block text-[#7A7161] dark:text-[#9D9688]">Nhiệt độ</span>
        <strong className="text-[#10261C] dark:text-[#FAF7F0]">{waterTempC}</strong>
      </div>
      <div>
        <span className="block text-[#7A7161] dark:text-[#9D9688]">Thời gian</span>
        <strong className="text-[#10261C] dark:text-[#FAF7F0]">{extractionTime}</strong>
      </div>
    </div>
    <p className="text-xs leading-relaxed text-[#575044] dark:text-[#C4BCB0]">{tip}</p>
  </div>
);

/**
 * C02 reusable ProductStory narrative block.
 */
export const ProductStory: React.FC<{
  eyebrow: string;
  heading: string;
  body: string;
}> = ({ eyebrow, heading, body }) => (
  <div className="space-y-3 max-w-2xl">
    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#D9BF84]">
      {eyebrow}
    </p>
    <h3 className="text-2xl sm:text-3xl font-bold text-[#10261C] dark:text-[#FAF7F0]">{heading}</h3>
    <p className="text-sm sm:text-base leading-relaxed text-[#4F493E] dark:text-[#CFC8B9]">{body}</p>
  </div>
);

/**
 * C02 reusable CollectionCTA strip.
 */
export const CollectionCTA: React.FC<{
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel: string;
  secondaryTo: string;
}> = ({ title, subtitle, primaryLabel, primaryTo, secondaryLabel, secondaryTo }) => {
  const { localePath } = useI18n();
  return (
    <div className="rounded-3xl bg-gradient-to-br from-[#0E281C] to-[#003D25] text-[#FAF7F0] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="max-w-xl space-y-2">
        <h3 className="text-2xl sm:text-3xl font-bold">{title}</h3>
        <p className="text-sm text-white/80 leading-relaxed">{subtitle}</p>
      </div>
      <div className="flex flex-wrap gap-3 shrink-0">
        <Link
          to={localePath(primaryTo)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#C6A667] hover:bg-[#D8BB78] text-[#0E1E16] text-xs font-bold transition-colors"
        >
          {primaryLabel}
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          to={localePath(secondaryTo)}
          className="inline-flex items-center justify-center px-5 py-3 rounded-full border border-[#C6A667]/50 text-[#F4E3B8] hover:bg-white/10 text-xs font-semibold transition-colors"
        >
          {secondaryLabel}
        </Link>
      </div>
    </div>
  );
};

/**
 * C02 RelatedProducts syncing all 13 real ROAR PIM families cleanly without hardcoded prices.
 */
export const RelatedProducts: React.FC<{
  title?: string;
  familyCounts?: Partial<Record<string, number>>;
}> = ({ title = 'Khám phá trọn vẹn 13 nhóm sản phẩm ROAR (Đồng bộ PIM)', familyCounts }) => (
  <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 border-t border-[#E8E0D2] dark:border-[#C6A667]/20">
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#D9BF84]">
          Hệ sinh thái sản phẩm thống nhất
        </p>
        <h3 className="mt-1 text-xl sm:text-2xl font-bold text-[#10261C] dark:text-[#FAF7F0]">
          {title}
        </h3>
      </div>
      <span className="text-xs text-[#6E6555] dark:text-[#B3AB9B]">
        Dữ liệu đồng bộ trực tiếp từ ROAR Master Data
      </span>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
      {ROAR_PIM_FAMILIES.map((family) => (
        <ProductFamilyCard
          key={family.key}
          labelVi={family.labelVi}
          brandColorHex={family.brandColorHex}
          route={family.route}
          count={familyCounts?.[family.key]}
        />
      ))}
    </div>
  </section>
);
