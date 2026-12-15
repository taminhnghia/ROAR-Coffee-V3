import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, Check, Copy, Gift, HeartHandshake, Share2, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';

interface BoostState {
  supporters: string[];
  unlockedCode: string | null;
}

const BOOST_STORAGE_KEY = 'roar_coop_boost_chest_v1';

const MILESTONES = [
  {
    target: 1,
    rewardVi: '+100 điểm ROAR',
    rewardEn: '+100 ROAR Points',
    code: 'ROARREF100',
    descVi: 'Bạn đầu tiên đăng ký & mua đơn',
    descEn: 'First friend signs up & orders',
  },
  {
    target: 3,
    rewardVi: 'Voucher 50.000₫',
    rewardEn: '50.000₫ Voucher',
    code: 'ROARREF50K',
    descVi: 'Áp dụng đơn từ 200.000₫',
    descEn: 'Orders from 200.000₫',
  },
  {
    target: 5,
    rewardVi: 'Freeship 30 ngày + 300đ',
    rewardEn: '30-Day Freeship + 300 pts',
    code: 'ROARFREESHIP30',
    descVi: 'Miễn phí vận chuyển mọi đơn',
    descEn: 'Free shipping all month',
  },
  {
    target: 10,
    rewardVi: 'Tặng 1 gói 250g Specialty',
    rewardEn: 'Free 250g Specialty Bag',
    code: 'ROARFREE250',
    descVi: 'Chọn Arabica Cầu Đất hoặc Robusta Honey',
    descEn: 'Cau Dat Arabica or Robusta Honey',
  },
];

export const ReferralMilestonePanel: React.FC<{ invitedCount?: number }> = ({ invitedCount = 0 }) => {
  const { lang, t, localePath } = useI18n();
  const [searchParams] = useSearchParams();
  const { user, setPendingVoucherCode, showToast } = useStore();

  const [boostState, setBoostState] = useState<BoostState>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BOOST_STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.supporters)) return saved;
    } catch {
      // ignore
    }
    return { supporters: [], unlockedCode: null };
  });

  const [friendBoostBanner, setFriendBoostBanner] = useState<{ code: string; name: string } | null>(null);
  const [supporterName, setSupporterName] = useState(user?.fullName || '');
  const [copiedBoost, setCopiedBoost] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const referralCode = useMemo(() => {
    if (user?.memberCode) return user.memberCode;
    return 'ROAR-MEMBER';
  }, [user?.memberCode]);

  const ownerName = user?.fullName || t('Bạn bè ROAR', 'ROAR Member');

  useEffect(() => {
    const boostParam = searchParams.get('boost');
    const hostParam = searchParams.get('host');
    if (boostParam && boostParam !== referralCode) {
      setFriendBoostBanner({
        code: boostParam,
        name: hostParam || boostParam,
      });
    }
  }, [searchParams, referralCode]);

  const saveBoost = (next: BoostState) => {
    setBoostState(next);
    try {
      localStorage.setItem(BOOST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleConfirmFriendBoost = () => {
    if (!friendBoostBanner) return;
    setPendingVoucherCode('ROARFRIEND30K');
    showToast(
      t(
        `Bạn đã tiếp sức thành công cho ${friendBoostBanner.name}! Mã quà 30.000₫ (ROARFRIEND30K) đã gắn vào giỏ hàng của bạn.`,
        `Boosted ${friendBoostBanner.name}! Your 30.000₫ gift code (ROARFRIEND30K) is ready in cart.`
      )
    );
    setFriendBoostBanner(null);
  };

  const handleAddSupporterCheckin = (e: React.FormEvent) => {
    e.preventDefault();
    const who = supporterName.trim() || t(`Bạn #${boostState.supporters.length + 1}`, `Friend #${boostState.supporters.length + 1}`);
    if (boostState.supporters.length >= 3) return;
    const nextList = [...boostState.supporters, who];
    const unlocked = nextList.length >= 3 ? 'ROARBOOST100' : null;
    saveBoost({ supporters: nextList, unlockedCode: unlocked });
    setSupporterName('');
    if (unlocked) {
      setPendingVoucherCode(unlocked);
      showToast(t('Chúc mừng! Rương Quà 100.000₫ (ROARBOOST100) đã mở khóa & gắn sẵn vào giỏ hàng!', 'Unlocked 100.000₫ Chest (ROARBOOST100) & queued for checkout!'));
    } else {
      showToast(t(`Đã ghi nhận tiếp sức từ ${who} (${nextList.length}/3)!`, `Recorded boost from ${who} (${nextList.length}/3)!`));
    }
  };

  const boostLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    return `${origin}${localePath('/community')}?tab=referral&boost=${encodeURIComponent(referralCode)}&host=${encodeURIComponent(ownerName)}`;
  }, [referralCode, ownerName, localePath]);

  const inviteLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    return `${origin}${localePath('/account')}?ref=${encodeURIComponent(referralCode)}`;
  }, [referralCode, localePath]);

  const effectiveInvited = Math.max(invitedCount, boostState.supporters.length);
  const boostCount = boostState.supporters.length;
  const boostPct = Math.min(100, Math.round((boostCount / 3) * 100));

  return (
    <div className="space-y-6">
      {/* Incoming Friend Boost Banner */}
      {friendBoostBanner && (
        <div className="bg-[#003D25] text-[#F8F5EF] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 border border-[#C6A667]/40">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#C6A667]">
              {t('Lời nhờ tiếp sức mở Rương Quà ROAR', 'Co-op Gift Chest Boost Request')}
            </p>
            <h4 className="text-lg font-bold">
              {t(
                `${friendBoostBanner.name} đang nhờ bạn bấm tiếp sức mở Voucher 100.000₫!`,
                `${friendBoostBanner.name} invited you to boost their 100.000₫ Gift Chest!`
              )}
            </h4>
            <p className="text-xs text-[#F8F5EF]/75">
              {t('Bấm 1 chạm giúp bạn ấy hoàn thành mốc — bạn cũng nhận ngay Voucher 30.000₫ (ROARFRIEND30K).', 'Tap once to help unlock their chest — you also receive an instant 30.000₫ voucher.')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleConfirmFriendBoost}
            className="px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d4b679] text-[#111111] text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <HeartHandshake className="w-4 h-4" />
            <span>{t('Bấm Tiếp Sức & Nhận 30.000₫', 'Boost & Claim 30.000₫')}</span>
          </button>
        </div>
      )}

      {/* Part A: 4-Stage Referral Milestone Ladder */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
              {t('Đấu trường mời bạn · Quà cộng dồn theo mốc', 'Referral Milestone Ladder · Cumulative Rewards')}
            </p>
            <h3 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Thanh Mốc Mời Bạn Nhận Quà ROAR', 'Invite Friends & Unlock Milestone Rewards')}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 tabular-nums">
              {t('Tiến độ:', 'Progress:')} <strong>{effectiveInvited} / 10</strong> {t('bạn bè', 'friends')}
            </span>
            <button
              type="button"
              onClick={async () => {
                await copyShareText(inviteLink);
                setCopiedInvite(true);
                showToast(t('Đã sao chép link mời bạn bè!', 'Copied personal referral link!'));
                window.setTimeout(() => setCopiedInvite(false), 2200);
              }}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedInvite ? t('Đã chép link', 'Copied') : t(`Chép link mời (${referralCode})`, `Copy Invite (${referralCode})`)}</span>
            </button>
          </div>
        </div>

        {/* Progress Track */}
        <div className="h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-500"
            style={{ width: `${Math.min(100, Math.round((effectiveInvited / 10) * 100))}%` }}
          />
        </div>

        {/* 4 Milestone Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {MILESTONES.map((m) => {
            const reached = effectiveInvited >= m.target;
            return (
              <div
                key={m.target}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                  reached
                    ? 'bg-[#00552B]/8 dark:bg-[#C6A667]/12 border-[#00552B]/40 dark:border-[#C6A667]/50'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {t(`Mốc ${m.target} bạn`, `${m.target} Friends`)} · {reached ? t('Đạt mốc', 'Unlocked') : t(`Còn ${m.target - effectiveInvited}`, `${m.target - effectiveInvited} left`)}
                  </p>
                  <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {lang === 'en' ? m.rewardEn : m.rewardVi}
                  </p>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {lang === 'en' ? m.descEn : m.descVi}
                  </p>
                </div>
                {reached ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingVoucherCode(m.code);
                      showToast(t(`Đã gắn mã ${m.code} vào giỏ hàng!`, `Applied ${m.code} to cart!`));
                    }}
                    className="w-full py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                  >
                    {t(`Dùng mã ${m.code}`, `Apply ${m.code}`)}
                  </button>
                ) : (
                  <span className="text-[11px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50">
                    {t('Mã thưởng:', 'Code:')} {m.code}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Part B: Co-op 3-Friend Boost Chest (100.000đ Voucher) */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#C6A667]/35 p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-semibold text-[#8C6D32] dark:text-[#C6A667] flex items-center gap-1.5">
            <Gift className="w-4 h-4" />
            <span>{t('Sự kiện mở Rương Quà chung · Chỉ cần 3 lượt tiếp sức', 'Co-op Gift Chest · Only 3 Friend Boosts Needed')}</span>
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Nhờ 3 Người Bạn Bấm Tiếp Sức → Mở Voucher 100.000₫', 'Get 3 Friend Boosts → Unlock 100.000₫ Voucher')}
          </h3>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Gửi đường link bên cạnh cho 3 đồng nghiệp hoặc bạn bè trên Zalo/Facebook. Mỗi người bấm tiếp sức đều nhận ngay mã 30.000₫, còn bạn mở khóa rương Voucher 100.000₫ (ROARBOOST100) ngay khi đủ 3/3 lượt.',
              'Share your personal boost link with 3 friends. Each friend receives a 30.000₫ perk and you unlock the 100.000₫ ROARBOOST100 voucher at 3/3 boosts.'
            )}
          </p>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Lượt bạn bè đã tiếp sức', 'Friend Boosts Collected')}</span>
              </span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {boostCount} / 3 ({boostPct}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-[#C6A667] transition-all duration-300" style={{ width: `${boostPct}%` }} />
            </div>
            {boostState.supporters.length > 0 && (
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Đã tiếp sức:', 'Boosted by:')} {boostState.supporters.join(' · ')}
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-3 bg-[#F8F5EF] dark:bg-[#0E1512] rounded-xl p-4 sm:p-5 border border-[#202020]/10 dark:border-white/10">
          {boostState.unlockedCode ? (
            <div className="space-y-3 text-center">
              <Award className="w-8 h-8 text-[#00552B] dark:text-[#C6A667] mx-auto" />
              <p className="text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('Rương 100.000₫ Đã Mở Khóa!', '100.000₫ Chest Unlocked!')}
              </p>
              <div className="py-2 px-3 rounded-lg bg-white dark:bg-[#16221C] border border-[#00552B]/30 font-mono text-base font-bold tracking-wider">
                {boostState.unlockedCode}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingVoucherCode(boostState.unlockedCode!);
                  showToast(t('Đã áp dụng mã ROARBOOST100 vào giỏ hàng!', 'Queued ROARBOOST100 for checkout!'));
                }}
                className="w-full py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
              >
                {t('Gắn mã 100.000₫ vào giỏ hàng', 'Apply 100.000₫ Voucher to Cart')}
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={async () => {
                  await copyShareText(
                    t(
                      `Bấm tiếp sức giúp mình mở Rương Quà 100.000₫ của ROAR COFFEE nhé, bạn cũng nhận ngay 30.000₫: ${boostLink}`,
                      `Tap to boost my 100.000₫ ROAR COFFEE gift chest and get 30.000₫ for yourself: ${boostLink}`
                    )
                  );
                  setCopiedBoost(true);
                  showToast(t('Đã sao chép link nhờ bạn tiếp sức! Gửi qua Zalo/Messenger ngay.', 'Copied boost link! Share on Zalo/Messenger.'));
                  window.setTimeout(() => setCopiedBoost(false), 2500);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedBoost ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedBoost ? t('Đã chép link tiếp sức!', 'Copied Boost Link!') : t('Gửi link nhờ bạn tiếp sức (Zalo/FB)', 'Share Boost Link (Zalo/FB)')}</span>
              </button>

              <form onSubmit={handleAddSupporterCheckin} className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-2">
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t('Hoặc ghi nhận bạn bè đi cùng ngay tại đây:', 'Or check in a friend sitting with you:')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={supporterName}
                    onChange={(e) => setSupporterName(e.target.value)}
                    placeholder={t('Tên người bạn tiếp sức...', 'Friend name...')}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {t('+ Tiếp sức', '+ Boost')}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
