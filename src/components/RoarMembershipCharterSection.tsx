import React from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Coffee,
  CreditCard,
  Home,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ROAR_MEMBERSHIP_TIERS, ROAR_UNIFIED_CHARTER } from '../lib/membershipTiers';

interface RoarMembershipCharterSectionProps {
  compact?: boolean;
  showCtaLinks?: boolean;
}

export const RoarMembershipCharterSection: React.FC<RoarMembershipCharterSectionProps> = ({
  compact = false,
  showCtaLinks = false,
}) => {
  const { lang, t, localePath } = useI18n();

  const getPillarIcon = (id: string) => {
    switch (id) {
      case 'roar_club':
        return <Award className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />;
      case 'member_card':
        return <CreditCard className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />;
      case 'neighbor_pass':
        return <Home className="w-4 h-4 text-[#9A3412] dark:text-[#E3B873]" />;
      default:
        return <Coffee className="w-4 h-4 text-[#0F766E] dark:text-[#7DD3B0]" />;
    }
  };

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#202020]/10 dark:border-white/10">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            <Scale className="w-3.5 h-3.5" />
            <span>
              {t(
                `QUY CHẾ THỐNG NHẤT HỆ SINH THÁI · PHIÊN BẢN ${ROAR_UNIFIED_CHARTER.version}`,
                `UNIFIED ECOSYSTEM CHARTER · REV ${ROAR_UNIFIED_CHARTER.version}`
              )}
            </span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
            {t(
              'Thống Nhất Quy Chế: ROAR Club · Thẻ Thành Viên · Thẻ Hàng Xóm',
              'Unified Rules: ROAR Club · Member Card · Neighbor Pass'
            )}
          </h2>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Tất cả đặc quyền đều hội tụ về một hồ sơ ROAR Club duy nhất. Thẻ Thành Viên (RC26) là thẻ định danh hạng gốc, còn Thẻ Hàng Xóm (RN26) là gói đặc quyền cộng thêm nội khu nằm ngay trong ROAR Club — không tách rời, không mất quyền tích điểm hay nâng hạng.',
              'All benefits live under one unified ROAR Club profile. Your Member Card (RC26) carries your core tier identity, while ROAR Neighbor Pass (RN26) is an additive local perk layer inside ROAR Club — never separate, always earning tier points.'
            )}
          </p>
        </div>

        <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 px-4 py-3 text-xs space-y-1 shrink-0">
          <p className="font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
            {lang === 'vi' ? ROAR_UNIFIED_CHARTER.pointEarnRateVi : ROAR_UNIFIED_CHARTER.pointEarnRateEn}
          </p>
          <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 tabular-nums">
            {lang === 'vi' ? ROAR_UNIFIED_CHARTER.pointRedeemRateVi : ROAR_UNIFIED_CHARTER.pointRedeemRateEn}
          </p>
        </div>
      </div>

      {/* 4-Pillar Unified Architecture Matrix */}
      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-4'} gap-4`}>
        {ROAR_UNIFIED_CHARTER.pillars.map((pillar) => (
          <div
            key={pillar.id}
            className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
              pillar.id === 'neighbor_pass'
                ? 'border-[#B45309]/25 dark:border-[#E3B873]/30 bg-[#FFFBF5] dark:bg-[#1C1612]'
                : 'border-[#202020]/10 dark:border-white/10 bg-[#FAF8F3] dark:bg-[#101914]'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {getPillarIcon(pillar.id)}
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                    {lang === 'vi' ? pillar.roleVi : pillar.roleEn}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">
                  {pillar.codePrefix}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {lang === 'vi' ? pillar.titleVi : pillar.titleEn}
                </h3>
                <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                  {lang === 'vi' ? pillar.scopeVi : pillar.scopeEn}
                </p>
              </div>

              <ul className="space-y-1.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80">
                {(lang === 'vi' ? pillar.keyBenefitsVi : pillar.keyBenefitsEn).map((line, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 leading-snug">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10 text-[11px] font-medium text-[#00552B] dark:text-[#DFC182] leading-snug">
              {lang === 'vi' ? pillar.syncRuleVi : pillar.syncRuleEn}
            </div>
          </div>
        ))}
      </div>

      {/* Unified 4-Tier Progression Table */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>
              {t(
                'Bảng Quy Chuẩn 4 Hạng ROAR Club (Áp dụng đồng bộ cho cả Thẻ RC26 & Thẻ Hàng Xóm RN26)',
                'Official 4-Tier ROAR Club Table (Synced Across Both RC26 & RN26 Cards)'
              )}
            </span>
          </h3>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F3] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                <th className="py-2.5 px-3.5 font-bold">{t('Hạng ROAR Club', 'ROAR Club Tier')}</th>
                <th className="py-2.5 px-3.5 font-bold">{t('Điều kiện xét hạng', 'Qualification')}</th>
                <th className="py-2.5 px-3.5 font-bold">{t('Hệ số điểm', 'Multiplier')}</th>
                <th className="py-2.5 px-3.5 font-bold">{t('Quyền lợi chuẩn', 'Core Privileges')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {ROAR_MEMBERSHIP_TIERS.map((tier) => (
                <tr key={tier.key} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
                  <td className="py-2.5 px-3.5 font-bold text-[#202020] dark:text-[#F1EFEA] whitespace-nowrap">
                    {lang === 'vi' ? tier.labelVi : tier.labelEn}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-[#202020]/75 dark:text-[#F1EFEA]/75 whitespace-nowrap">
                    {tier.minSpendVnd === 0
                      ? t('Mở tài khoản miễn phí', 'Free signup')
                      : t(
                          `≥ ${(tier.minSpendVnd / 1000000).toFixed(0)} triệu₫ hoặc ${tier.minPoints.toLocaleString()}đ`,
                          `≥ ${(tier.minSpendVnd / 1000000).toFixed(0)}M VND or ${tier.minPoints.toLocaleString()} pts`
                        )}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums whitespace-nowrap">
                    {tier.multiplierLabel}
                  </td>
                  <td className="py-2.5 px-3.5 text-[#202020]/80 dark:text-[#F1EFEA]/80">
                    {(lang === 'vi' ? tier.benefitsVi : tier.benefitsEn).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stacking & Governance Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {ROAR_UNIFIED_CHARTER.stackingRules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF8F3] dark:bg-[#0E1512] p-3.5 space-y-1.5"
          >
            <div className="flex items-center gap-2">
              {rule.type === 'allowed' ? (
                <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#E3B873] shrink-0" />
              )}
              <h4 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                {lang === 'vi' ? rule.titleVi : rule.titleEn}
              </h4>
            </div>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {lang === 'vi' ? rule.detailVi : rule.detailEn}
            </p>
          </div>
        ))}
      </div>

      {showCtaLinks && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t(
              'Bạn chưa có thẻ định danh QR? Phát hành miễn phí trong 30 giây và nhận +25 điểm thưởng mỗi loại thẻ.',
              'Need your QR digital pass? Issue free in 30 seconds and receive +25 bonus points per card type.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={localePath('/the-thanh-vien')}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold transition-colors"
            >
              {t('Mở Thẻ Thành Viên (RC26)', 'Issue Member Card (RC26)')}
            </Link>
            <Link
              to={localePath('/the-hang-xom')}
              className="px-3.5 py-2 rounded-lg border border-[#B45309]/40 bg-[#B45309]/10 hover:bg-[#B45309]/20 text-[#9A3412] dark:text-[#E3B873] text-xs font-bold transition-colors"
            >
              {t('Kích Hoạt Thẻ Hàng Xóm (RN26)', 'Activate Neighbor Pass (RN26)')}
            </Link>
          </div>
        </div>
      )}
    </section>
  );
};
