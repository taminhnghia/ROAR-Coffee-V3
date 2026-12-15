import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Gift, Share2, Sparkles, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { REFERRAL_MILESTONE_TIERS, type ReferralMilestoneSpec } from '../lib/viralEngagementCatalog';

interface MilestoneClaim {
  target: number;
  voucherCode: string;
  pointsAwarded: number;
}

export const ReferralMilestoneBar: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, user, showToast, refreshUser, setPendingVoucherCode } = useStore();

  const [f1Count, setF1Count] = useState(0);
  const [tiers, setTiers] = useState<ReferralMilestoneSpec[]>(REFERRAL_MILESTONE_TIERS);
  const [claims, setClaims] = useState<MilestoneClaim[]>([]);
  const [claimingTarget, setClaimingTarget] = useState<number | null>(null);

  const loadMilestones = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch('/api/viral/referral-milestones');
      if (res.ok) {
        const d = await res.json();
        setF1Count(Number(d.f1Count || 0));
        if (Array.isArray(d.tiers) && d.tiers.length > 0) setTiers(d.tiers);
        setClaims(Array.isArray(d.claims) ? d.claims : []);
      }
    } catch {
      // non-fatal
    }
  }, [apiFetch, user]);

  useEffect(() => {
    void loadMilestones();
  }, [loadMilestones]);

  const handleClaim = async (target: number) => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để nhận quà cột mốc giới thiệu!', 'Sign in to claim referral milestones!'));
      return;
    }
    setClaimingTarget(target);
    try {
      const res = await apiFetch('/api/viral/referral-milestones/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Chưa đạt đủ số bạn F1 cho cột mốc này.', 'Invite more F1 friends to unlock.'));
        return;
      }
      if (d.voucherCode) setPendingVoucherCode(d.voucherCode);
      showToast(
        t(
          `Mở khóa cột mốc ${target} bạn F1! Mã ${d.voucherCode} + ${d.pointsAwarded} điểm ROAR đã lưu vào tài khoản.`,
          `Unlocked ${target} F1 Milestone! Code ${d.voucherCode} + ${d.pointsAwarded} pts credited.`
        )
      );
      await Promise.all([loadMilestones(), refreshUser()]);
    } finally {
      setClaimingTarget(null);
    }
  };

  const handleShareInvite = async () => {
    const code = user?.referralCode || user?.memberCode || 'ROAR';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const url = `${origin}${localePath('/account')}?ref=${encodeURIComponent(code)}`;
    await copyShareText(url);
    showToast(t('Đã sao chép link mời bạn bè F1! Gửi ngay để chạm mốc quà thưởng.', 'Referral invite link copied! Share now to unlock milestone rewards.'));
  };

  const maxTarget = tiers[tiers.length - 1]?.target || 10;
  const barPct = Math.min(100, Math.round((f1Count / maxTarget) * 100));

  return (
    <div
      className={`rounded-2xl border border-[#C6A667]/35 bg-gradient-to-r from-[#0A251A] via-[#0E2E21] to-[#081F16] text-white ${
        compact ? 'p-3.5 sm:p-4 space-y-3' : 'p-4 sm:p-5 space-y-4'
      } shadow-lg`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[#E6C987] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>{t('THANH TIẾN TRÌNH CỘT MỐC GIỚI THIỆU F1', 'F1 REFERRAL MILESTONE PROGRESS')}</span>
          </p>
          <p className="text-xs sm:text-sm font-black mt-0.5">
            {t(
              `Bạn đã mời ${f1Count} thành viên F1 · Mời thêm để mở quà Freeship → 50K → Gói 250g → VIP 350K`,
              `Invited ${f1Count} F1 friends · Unlock Freeship → 50K → 250g Bag → VIP 350K`
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleShareInvite}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black cursor-pointer shrink-0 transition"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{t('Chép link mời bạn', 'Copy Invite Link')}</span>
        </button>
      </div>

      {/* Progress Track */}
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 via-[#E6C987] to-[#FDE047] transition-all duration-500"
          style={{ width: `${Math.max(4, barPct)}%` }}
        />
      </div>

      {/* 4 Milestone Nodes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {tiers.map((tier) => {
          const claimRecord = claims.find((c) => c.target === tier.target);
          const unlocked = f1Count >= tier.target;
          return (
            <div
              key={tier.target}
              className={`rounded-xl p-2.5 border flex flex-col justify-between gap-2 ${
                claimRecord
                  ? 'bg-emerald-500/15 border-emerald-400/40'
                  : unlocked
                    ? 'bg-[#C6A667]/20 border-[#FDE047]/60'
                    : 'bg-black/25 border-white/10'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black text-[#FDE047] tabular-nums">
                    {t(`Mốc ${tier.target} bạn`, `${tier.target} Friends`)}
                  </span>
                  <span className="text-[10px] font-mono text-white/65 tabular-nums">
                    {Math.min(f1Count, tier.target)}/{tier.target}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-white mt-0.5">
                  {lang === 'vi' ? tier.labelVi : tier.labelEn}
                </p>
              </div>

              {claimRecord ? (
                <button
                  type="button"
                  onClick={async () => {
                    setPendingVoucherCode(claimRecord.voucherCode);
                    await copyShareText(claimRecord.voucherCode);
                    showToast(t(`Đã sao chép mã ${claimRecord.voucherCode}!`, `Copied ${claimRecord.voucherCode}!`));
                  }}
                  className="w-full py-1 rounded-lg bg-emerald-500/25 text-emerald-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  <span className="font-mono truncate">{claimRecord.voucherCode}</span>
                  <Copy className="w-2.5 h-2.5 shrink-0" />
                </button>
              ) : unlocked ? (
                <button
                  type="button"
                  disabled={claimingTarget === tier.target}
                  onClick={() => handleClaim(tier.target)}
                  className="w-full py-1.5 rounded-lg bg-[#FDE047] hover:bg-yellow-300 text-[#071A12] text-[11px] font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{claimingTarget === tier.target ? t('Đang nhận...', 'Claiming...') : t('Nhận quà ngay', 'Claim Reward')}</span>
                </button>
              ) : (
                <div className="w-full py-1 rounded-lg bg-white/5 text-white/55 text-[10px] font-semibold inline-flex items-center justify-center gap-1">
                  <Gift className="w-3 h-3" />
                  <span>{t(`Thiếu ${tier.target - f1Count} bạn F1`, `${tier.target - f1Count} more F1`)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ReferralMilestoneBar;
