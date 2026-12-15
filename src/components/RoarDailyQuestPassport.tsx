import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Coffee,
  Copy,
  Gift,
  Lock,
  Sparkles,
  Stamp,
  Ticket,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface QuestItem {
  key: string;
  points: number;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  ctaPath: string;
  completed: boolean;
}

interface PassportState {
  stamps: number;
  maxStamps: number;
  cycleCount: number;
  canClaimMid: boolean;
  midClaimedThisCycle: boolean;
  canClaimFull: boolean;
  lastVoucherCode: string;
}

const DEFAULT_DAILY_QUESTS: QuestItem[] = [
  {
    key: 'play_game',
    points: 10,
    titleVi: 'Chơi 1 ván game tại ROAR Play & Win',
    titleEn: 'Play 1 round at ROAR Play & Win',
    descVi: 'Trải nghiệm bất kỳ trò chơi nào trong hệ sinh thái game ROAR để nhận điểm & dấu hộ chiếu.',
    descEn: 'Enjoy any of our ROAR games to earn points & a passport stamp.',
    ctaPath: '/play',
    completed: false,
  },
  {
    key: 'explore_nuts',
    points: 10,
    titleVi: 'Khám phá Hạt, Đồ ăn nhẹ & Cacao',
    titleEn: 'Explore Nuts, Snacks & Cacao',
    descVi: 'Ghé gian hàng Hạt điều, Mắc ca, Granola & Cacao nguyên chất Tây Nguyên.',
    descEn: 'Browse roasted cashews, macadamias, granola & pure highland cacao.',
    ctaPath: '/coffee/hat-do-an-nhe-cacao',
    completed: false,
  },
  {
    key: 'build_combo',
    points: 10,
    titleVi: 'Phối 1 Combo Quà Tặng Tiết Kiệm',
    titleEn: 'Explore Combo & Gift Box Builder',
    descVi: 'Thử ghép cặp Cà phê × Hạt & tạo Thiệp điện tử miễn phí.',
    descEn: 'Pair Coffee × Nuts & preview a custom Digital Greeting Card.',
    ctaPath: '/combo-tiet-kiem',
    completed: false,
  },
  {
    key: 'share_roar',
    points: 10,
    titleVi: 'Chia sẻ ROAR COFFEE® hoặc Phòng Đấu QR',
    titleEn: 'Share ROAR COFFEE® or Live Cafe Arena',
    descVi: 'Sao chép link mời bạn bè thưởng thức cà phê & thi đấu bảng xếp hạng.',
    descEn: 'Copy a share link to invite friends to ROAR Coffee & Live Arena.',
    ctaPath: '/cafe-arena',
    completed: false,
  },
];

export const RoarDailyQuestPassport: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast, refreshUser } = useStore();

  const [quests, setQuests] = useState<QuestItem[]>(DEFAULT_DAILY_QUESTS);
  const [passport, setPassport] = useState<PassportState>({
    stamps: 0,
    maxStamps: 6,
    cycleCount: 0,
    canClaimMid: false,
    midClaimedThisCycle: false,
    canClaimFull: false,
    lastVoucherCode: '',
  });
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [claimingTier, setClaimingTier] = useState<'mid' | 'full' | null>(null);

  const loadStatus = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/quests/status');
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.quests) && d.quests.length > 0) {
          setQuests(d.quests);
        } else if (Array.isArray(d.completedKeys)) {
          const done = new Set<string>(d.completedKeys);
          setQuests(DEFAULT_DAILY_QUESTS.map((q) => ({ ...q, completed: done.has(q.key) })));
        }
        if (d.passport) setPassport(d.passport);
      }
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleCompleteQuest = async (q: QuestItem) => {
    if (!user) return;
    setBusyKey(q.key);
    try {
      if (q.key === 'share_roar') {
        const shareUrl = `${window.location.origin}/cafe-arena`;
        void navigator.clipboard?.writeText(shareUrl);
      }
      const res = await apiFetch('/api/quests/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questKey: q.key }),
      });
      const d = await res.json();
      if (res.ok) {
        if (!d.alreadyCompleted) {
          showToast(
            t(
              `Hoàn thành nhiệm vụ! +${d.pointsAwarded} điểm ROAR & +1 con dấu Hộ Chiếu.`,
              `Quest complete! +${d.pointsAwarded} ROAR pts & +1 Passport Stamp.`
            )
          );
          await refreshUser();
        }
        await loadStatus();
      } else {
        showToast(d.error || t('Không thể nhận thưởng nhiệm vụ.', 'Could not claim quest.'));
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimPassport = async (tier: 'mid' | 'full') => {
    setClaimingTier(tier);
    try {
      const res = await apiFetch('/api/quests/claim-passport', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || t('Chưa đủ điều kiện đổi thưởng Hộ chiếu.', 'Cannot claim passport reward yet.'));
        return;
      }
      if (d.rewardType === 'voucher' && d.voucherCode) {
        void navigator.clipboard?.writeText(d.voucherCode);
        showToast(
          t(
            `Mở khóa Voucher -15% độc quyền: ${d.voucherCode} (đã sao chép sẵn)!`,
            `Unlocked -15% Voucher: ${d.voucherCode} (copied to clipboard)!`
          )
        );
      } else {
        showToast(
          t(
            `Đã nhận +${d.pointsAwarded || 40} điểm thưởng mốc 3/6 Hộ chiếu ROAR!`,
            `Claimed +${d.pointsAwarded || 40} ROAR pts for 3/6 Passport milestone!`
          )
        );
      }
      await Promise.all([loadStatus(), refreshUser()]);
    } finally {
      setClaimingTier(null);
    }
  };

  if (!user) {
    return (
      <section className="rounded-2xl bg-gradient-to-br from-[#003D25] via-[#00552B] to-[#002818] text-white p-5 sm:p-6 border border-[#C6A667]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C6A667] flex items-center gap-1.5">
            <Stamp className="w-3.5 h-3.5" />
            <span>{t('HỘ CHIẾU CÀ PHÊ 6 Ô & NHIỆM VỤ NGÀY', '6-STAMP COFFEE PASSPORT & DAILY QUESTS')}</span>
          </p>
          <h3 className="text-lg font-bold">
            {t('Tích 6 Con Dấu — Mở Khóa Voucher -15% Độc Quyền', 'Collect 6 Stamps — Unlock an Exclusive -15% Voucher')}
          </h3>
          <p className="text-xs text-white/80 max-w-xl">
            {t(
              'Đăng nhập tài khoản Hội viên ROAR để làm 4 nhiệm vụ mỗi ngày (+10 điểm & +1 dấu/nhiệm vụ), nhận +40 điểm mốc 3/6 và Voucher giảm 15% mốc 6/6.',
              'Sign in to complete 4 daily quests (+10 pts & +1 stamp each), claim +40 pts at 3 stamps, and unlock a real -15% promo voucher at 6 stamps.'
            )}
          </p>
        </div>
        <Link
          to={localePath('/account')}
          className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111915] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>{t('Đăng nhập tích dấu ngay', 'Sign In to Collect Stamps')}</span>
        </Link>
      </section>
    );
  }

  const filledStamps = Math.min(6, passport.stamps);

  return (
    <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/30 overflow-hidden shadow-sm">
      {/* Emerald & Gold Header */}
      <div className="bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#003D25] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667] flex items-center gap-1.5">
            <Stamp className="w-3.5 h-3.5" />
            <span>{t('ROAR COFFEE PASSPORT · NHIỆM VỤ NGÀY', 'ROAR COFFEE PASSPORT · DAILY QUESTS')}</span>
          </p>
          <h3 className="text-base sm:text-lg font-bold">
            {t('Hộ Chiếu Tích Dấu 6 Ô & Săn Voucher -15%', '6-Slot Stamp Passport & -15% Voucher Hunt')}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-black/25 border border-[#C6A667]/40 font-mono font-bold text-[#F3DFB1] tabular-nums">
            {filledStamps}/6 {t('con dấu', 'stamps')}
          </span>
          {passport.cycleCount > 0 && (
            <span className="px-2.5 py-1.5 rounded-xl bg-white/10 text-[11px] font-semibold">
              {t(`Đã hoàn thành ${passport.cycleCount} sổ`, `${passport.cycleCount} completed`)}
            </span>
          )}
        </div>
      </div>

      <div className={`p-4 sm:p-5 grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'} gap-5 items-start`}>
        {/* Left 5 cols: 6-Slot Visual Coffee Passport */}
        <div className="lg:col-span-5 rounded-xl bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#C6A667]/35 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#003D25] dark:text-[#F3DFB1]">
              {t('Thẻ Dấu Hộ Chiếu ROAR', 'Your ROAR Stamp Card')}
            </span>
            <span className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-semibold">
              {t('Đủ 6 dấu → Mã -15%', '6 stamps → -15% Code')}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {[1, 2, 3, 4, 5, 6].map((slot) => {
              const stamped = slot <= filledStamps;
              const isMilestone = slot === 3 || slot === 6;
              return (
                <div
                  key={slot}
                  className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center p-2 transition-all ${
                    stamped
                      ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B] text-white shadow-sm'
                      : isMilestone
                        ? 'border-dashed border-[#C6A667] bg-[#C6A667]/10 text-[#8A6A28] dark:text-[#F3DFB1]'
                        : 'border-dashed border-[#202020]/20 dark:border-white/20 text-[#202020]/45 dark:text-white/45'
                  }`}
                >
                  {stamped ? (
                    <>
                      <Coffee className="w-6 h-6 text-[#C6A667]" />
                      <span className="text-[10px] font-mono font-bold mt-1">ROAR #{slot}</span>
                    </>
                  ) : slot === 3 ? (
                    <>
                      <Award className="w-5 h-5" />
                      <span className="text-[10px] font-bold mt-1 text-center">+40 pts</span>
                    </>
                  ) : slot === 6 ? (
                    <>
                      <Gift className="w-5 h-5" />
                      <span className="text-[10px] font-bold mt-1 text-center">-15% VIP</span>
                    </>
                  ) : (
                    <span className="text-sm font-mono font-bold opacity-50">0{slot}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Claim Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!passport.canClaimMid || claimingTier === 'mid'}
              onClick={() => void handleClaimPassport('mid')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                passport.canClaimMid
                  ? 'bg-[#C6A667] hover:bg-[#d8b878] text-[#111915] cursor-pointer'
                  : 'bg-[#202020]/8 dark:bg-white/10 text-[#202020]/45 dark:text-white/45 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {passport.midClaimedThisCycle
                  ? t('Đã nhận mốc 3/6', '3/6 Claimed')
                  : t('Nhận +40đ (3/6)', 'Claim +40pt (3/6)')}
              </span>
            </button>

            <button
              type="button"
              disabled={!passport.canClaimFull || claimingTier === 'full'}
              onClick={() => void handleClaimPassport('full')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                passport.canClaimFull
                  ? 'bg-[#00552B] hover:bg-[#003D25] text-white cursor-pointer'
                  : 'bg-[#202020]/8 dark:bg-white/10 text-[#202020]/45 dark:text-white/45 cursor-not-allowed'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>{t('Đổi Mã -15% (6/6)', 'Claim -15% (6/6)')}</span>
            </button>
          </div>

          {passport.lastVoucherCode && (
            <div className="p-2.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/25 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="text-[10px] opacity-70">{t('Voucher Hộ Chiếu gần nhất:', 'Latest Passport Voucher:')}</p>
                <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] truncate">
                  {passport.lastVoucherCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(passport.lastVoucherCode);
                  showToast(t(`Đã sao chép mã ${passport.lastVoucherCode}`, `Copied ${passport.lastVoucherCode}`));
                }}
                className="px-2.5 py-1 rounded-lg bg-[#00552B] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {t('Chép', 'Copy')}
              </button>
            </div>
          )}
        </div>

        {/* Right 7 cols: 4 Daily Quests */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {t('4 Nhiệm Vụ Hôm Nay (Mỗi nhiệm vụ +10 điểm & +1 dấu)', '4 Daily Quests (+10 pts & +1 Stamp Each)')}
            </h4>
            {loading && <span className="text-[11px] opacity-55">...</span>}
          </div>

          <div className="space-y-2">
            {quests.map((q) => (
              <div
                key={q.key}
                className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  q.completed
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300/60 dark:border-emerald-700/40'
                    : 'bg-[#FAF9F6] dark:bg-[#0F1713] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {lang === 'vi' ? q.titleVi : q.titleEn}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#C6A667]/20 text-[#8A6A28] dark:text-[#F3DFB1] text-[10px] font-mono font-bold shrink-0">
                      +{q.points}đ · +1 dấu
                    </span>
                  </div>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {lang === 'vi' ? q.descVi : q.descEn}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {q.completed ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t('Đã nhận dấu', 'Completed')}
                    </span>
                  ) : (
                    <>
                      <Link
                        to={localePath(q.ctaPath)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold hover:border-[#00552B]"
                      >
                        {t('Đi tới', 'Go')}
                      </Link>
                      <button
                        type="button"
                        disabled={busyKey === q.key}
                        onClick={() => void handleCompleteQuest(q)}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                      >
                        {busyKey === q.key ? '...' : t('Nhận dấu +10đ', 'Claim +10pt')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
