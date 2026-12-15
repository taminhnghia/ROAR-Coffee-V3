import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Crown,
  Flame,
  Heart,
  Lock,
  Mic,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  ACHIEVEMENTS_SYNC_EVENT,
  getAvatarFrameById,
  getMemberTitleById,
  loadEquippedCosmetics,
  ROAR_ACHIEVEMENTS,
  ROAR_AVATAR_FRAMES,
  ROAR_MEMBER_TITLES,
  saveEquippedCosmetics,
  type EquippedProfileCosmetics,
} from '../lib/achievementsEngine';

interface AchievementsFramesHubProps {
  ordersCount?: number;
  pointsAvailable?: number;
  walletBalanceVnd?: number;
  memberName?: string;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  shield: Shield,
  bag: ShoppingBag,
  crown: Crown,
  flame: Flame,
  mic: Mic,
  wallet: Wallet,
  users: Users,
  heart: Heart,
};

export const AchievementsFramesHub: React.FC<AchievementsFramesHubProps> = ({
  ordersCount = 0,
  pointsAvailable = 50,
  walletBalanceVnd = 0,
  memberName,
}) => {
  const { lang, t } = useI18n();
  const { user, showToast } = useStore();
  const isVi = lang === 'vi';

  const [cosmetics, setCosmetics] = useState<EquippedProfileCosmetics>(() => loadEquippedCosmetics());

  useEffect(() => {
    const onSync = () => setCosmetics(loadEquippedCosmetics());
    window.addEventListener(ACHIEVEMENTS_SYNC_EVENT, onSync);
    return () => window.removeEventListener(ACHIEVEMENTS_SYNC_EVENT, onSync);
  }, []);

  const displayName = memberName || user?.fullName || 'ROAR Member';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'RC';

  // Evaluate progress for each achievement
  const achievementStates = useMemo(() => {
    const hasReminders =
      typeof window !== 'undefined' && Boolean(window.localStorage.getItem('roar_smart_voice_reminders_v1'));
    const hasNps =
      typeof window !== 'undefined' && Boolean(window.localStorage.getItem('roar_nps_submitted_orders_v1'));

    return ROAR_ACHIEVEMENTS.map((ach) => {
      let current = 0;
      if (ach.id === 'first_signup') current = user ? 1 : 0;
      else if (ach.id === 'first_order') current = Math.min(1, ordersCount);
      else if (ach.id === 'loyal_collector') current = Math.min(3, ordersCount);
      else if (ach.id === 'roast_explorer') current = 1; // Available to claim once visiting lab/account
      else if (ach.id === 'voice_routine') current = hasReminders ? 1 : 0;
      else if (ach.id === 'wallet_vip') current = walletBalanceVnd > 0 ? 1 : 0;
      else if (ach.id === 'community_spirit') current = 1;
      else if (ach.id === 'nps_reviewer') current = hasNps ? 1 : 0;

      const claimed = cosmetics.claimedIds.includes(ach.id);
      const completed = current >= ach.target || claimed;
      return { ach, current, completed, claimed };
    });
  }, [user, ordersCount, walletBalanceVnd, cosmetics.claimedIds]);

  const unlockedCount = achievementStates.filter((a) => a.completed).length;
  const activeFrame = getAvatarFrameById(cosmetics.frameId);
  const activeTitle = getMemberTitleById(cosmetics.titleId);

  const equipFrame = (frameId: string) => {
    const next = { ...cosmetics, frameId };
    setCosmetics(next);
    saveEquippedCosmetics(next);
    const frame = getAvatarFrameById(frameId);
    showToast(t(`Đã trang bị ${frame.nameVi}!`, `Equipped ${frame.nameEn}!`));
  };

  const equipTitle = (titleId: string) => {
    const next = { ...cosmetics, titleId };
    setCosmetics(next);
    saveEquippedCosmetics(next);
    const titleObj = getMemberTitleById(titleId);
    showToast(t(`Đã gắn danh hiệu "${titleObj.titleVi}"!`, `Equipped title "${titleObj.titleEn}"!`));
  };

  const claimAchievement = (achId: string, name: string, pts: number) => {
    if (cosmetics.claimedIds.includes(achId)) return;
    const next = { ...cosmetics, claimedIds: [...cosmetics.claimedIds, achId] };
    setCosmetics(next);
    saveEquippedCosmetics(next);
    showToast(t(`Đã nhận thành tựu "${name}" (+${pts} XP)!`, `Claimed "${name}" (+${pts} XP)!`));
  };

  return (
    <div className="space-y-6">
      {/* Live Profile Frame & Title Preview Banner */}
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/40 p-6 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-md">
        <div className="flex items-center gap-4">
          <div
            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#0E1512] flex items-center justify-center text-xl sm:text-2xl font-bold font-mono text-[#E6C987] shrink-0 transition-all ${activeFrame.ringClass}`}
          >
            {initials}
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#E6C987]">
              {t('HỒ SƠ DANH HIỆU & KHUNG AVATAR', 'EQUIPPED FRAME & TITLE SHOWCASE')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg sm:text-xl font-bold text-white">{displayName}</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${activeTitle.pillClass}`}>
                ✦ {isVi ? activeTitle.titleVi : activeTitle.titleEn}
              </span>
            </div>
            <p className="text-xs text-white/75">
              {t('Khung đang dùng:', 'Active Frame:')}{' '}
              <strong className="text-[#E6C987]">{isVi ? activeFrame.nameVi : activeFrame.nameEn}</strong>
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-black/25 border border-white/15 px-4 py-3 text-center sm:text-right shrink-0">
          <p className="text-[10px] font-mono uppercase text-[#E6C987]">{t('Thành tựu đã mở', 'Achievements Unlocked')}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-white">
            {unlockedCount} / {ROAR_ACHIEVEMENTS.length}
          </p>
          <p className="text-[11px] text-white/70">
            {pointsAvailable.toLocaleString('vi-VN')} {t('Điểm ROAR', 'ROAR Points')}
          </p>
        </div>
      </div>

      {/* Section 1: Equipable Avatar Frames */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Khung Avatar Độc Quyền (6 Mẫu)', 'Exclusive Avatar Frames (6 Styles)')}</span>
          </h3>
          <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Hiển thị trực tiếp trên thẻ thành viên', 'Displayed on your member profile')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {ROAR_AVATAR_FRAMES.map((frame) => {
            const isEquipped = cosmetics.frameId === frame.id;
            const isUnlocked = pointsAvailable >= frame.requiredPoints || unlockedCount >= 2 || frame.requiredPoints === 0;
            return (
              <div
                key={frame.id}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-all ${
                  isEquipped
                    ? 'bg-[#00552B]/5 dark:bg-[#C6A667]/10 border-[#00552B] dark:border-[#C6A667]'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-full bg-[#003D25] flex items-center justify-center text-sm font-bold font-mono text-[#E6C987] shrink-0 ${frame.ringClass}`}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{isVi ? frame.nameVi : frame.nameEn}</p>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-snug mt-0.5">
                      {isVi ? frame.descVi : frame.descEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#202020]/8 dark:border-white/10">
                  <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {isVi ? frame.unlockHintVi : frame.unlockHintEn}
                  </span>
                  {isEquipped ? (
                    <span className="px-2.5 py-1 rounded-lg bg-[#00552B] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
                      <Check className="w-3 h-3" /> {t('Đang dùng', 'Equipped')}
                    </span>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => equipFrame(frame.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {t('Trang bị', 'Equip')}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#202020]/45 dark:text-[#F1EFEA]/45 shrink-0">
                      <Lock className="w-3 h-3" /> {frame.requiredPoints} pts
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Equipable Titles */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <h3 className="text-base font-bold flex items-center gap-2">
          <Crown className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <span>{t('Khung Danh Hiệu Thành Viên (6 Danh Hiệu)', 'Equipable Member Titles (6 Titles)')}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ROAR_MEMBER_TITLES.map((item) => {
            const isEquipped = cosmetics.titleId === item.id;
            const isUnlocked = ordersCount >= item.requiredOrders || unlockedCount >= 3 || item.requiredOrders === 0;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${item.pillClass}`}>
                    ✦ {isVi ? item.titleVi : item.titleEn}
                  </span>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-snug">
                    {isVi ? item.descVi : item.descEn}
                  </p>
                </div>
                <div className="flex justify-end">
                  {isEquipped ? (
                    <span className="text-[11px] font-bold text-[#00552B] dark:text-[#E6C987] inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> {t('Đang hiển thị', 'Active')}
                    </span>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => equipTitle(item.id)}
                      className="px-3 py-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold cursor-pointer"
                    >
                      {t('Gắn danh hiệu', 'Equip Title')}
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#202020]/45 dark:text-[#F1EFEA]/45 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> {t(`Cần ${item.requiredOrders} đơn`, `${item.requiredOrders} orders`)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: Achievements Checklist */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <h3 className="text-base font-bold flex items-center gap-2">
          <Award className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <span>{t('Hệ Thống Thành Tựu ROAR', 'ROAR Achievement Milestones')}</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {achievementStates.map(({ ach, current, completed, claimed }) => {
            const IconComp = ICON_MAP[ach.iconKey] || Award;
            const pct = Math.min(100, Math.round((Math.min(current, ach.target) / ach.target) * 100));
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-xl border flex items-start gap-3.5 ${
                  claimed
                    ? 'bg-emerald-500/8 border-emerald-500/30'
                    : completed
                      ? 'bg-[#C6A667]/12 border-[#C6A667]/50'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    completed
                      ? 'bg-[#00552B] text-[#E6C987]'
                      : 'bg-[#202020]/10 dark:bg-white/10 text-[#202020]/50 dark:text-white/50'
                  }`}
                >
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold">{isVi ? ach.nameVi : ach.nameEn}</p>
                    <span className="font-mono text-[10px] font-bold text-[#00552B] dark:text-[#E6C987] shrink-0">
                      +{ach.rewardPoints} XP
                    </span>
                  </div>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {isVi ? ach.descVi : ach.descEn}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex-1 h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#00552B] dark:bg-[#C6A667] rounded-full transition-all"
                        style={{ width: `${claimed ? 100 : pct}%` }}
                      />
                    </div>
                    {claimed ? (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                        ✓ {t('Đã nhận', 'Claimed')}
                      </span>
                    ) : completed ? (
                      <button
                        type="button"
                        onClick={() => claimAchievement(ach.id, isVi ? ach.nameVi : ach.nameEn, ach.rewardPoints)}
                        className="px-2.5 py-0.5 rounded bg-[#C6A667] text-[#111111] text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        {t('Nhận thưởng', 'Claim')}
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55 shrink-0">
                        {current}/{ach.target}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
