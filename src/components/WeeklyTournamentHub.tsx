import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, Clock, Crown, Flame, Gamepad2, Gift, Sparkles, Trophy, Zap } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { GAME_URL_SLUGS, type GameKey } from '../lib/gamesCatalog';

interface LeaderboardRow {
  rank: number;
  displayName: string;
  totalScore: number;
  bestGameKey: string;
  gamesPlayed: number;
  isMe: boolean;
}

interface TournamentData {
  weekKey: string;
  endsAtIso: string;
  remainingMs: number;
  featuredGames: Array<{ gameKey: GameKey; titleVi: string; titleEn: string; bonusMultiplier: number }>;
  prizes: Array<{ rankLabelVi: string; rankLabelEn: string; rewardVi: string; rewardEn: string }>;
  milestones: Array<{
    pts: number;
    rewardType: string;
    rewardValue: number;
    labelVi: string;
    labelEn: string;
  }>;
  leaderboard: LeaderboardRow[];
  myScore: number;
  myGamesPlayed: number;
  myRank: number | null;
  claimedMilestones: number[];
  totalParticipants: number;
}

export const WeeklyTournamentHub: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, user, showToast, refreshUser, setPendingVoucherCode } = useStore();
  const [data, setData] = useState<TournamentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimingPts, setClaimingPts] = useState<number | null>(null);
  const [countdownText, setCountdownText] = useState('');

  const loadTournament = useCallback(async () => {
    try {
      const res = await apiFetch('/api/viral/tournament');
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadTournament();
  }, [loadTournament, user?.id]);

  useEffect(() => {
    if (!data?.endsAtIso) return;
    const updateClock = () => {
      const diff = Math.max(0, new Date(data.endsAtIso).getTime() - Date.now());
      const days = Math.floor(diff / 86400000);
      const hrs = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdownText(
        `${days}d ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [data?.endsAtIso]);

  const handleClaimMilestone = async (milestonePts: number) => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để nhận quà Giải Đấu Tuần!', 'Sign in to claim Weekly Tournament rewards!'));
      return;
    }
    setClaimingPts(milestonePts);
    try {
      const res = await apiFetch('/api/viral/tournament/milestone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestonePts }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Chưa đủ điểm nhận mốc này.', 'Score threshold not reached yet.'));
        return;
      }
      if (d.voucherCode) setPendingVoucherCode(d.voucherCode);
      showToast(
        d.voucherCode
          ? t(`Đã nhận mã ${d.voucherCode} & gắn sẵn vào giỏ hàng!`, `Claimed ${d.voucherCode} & queued for checkout!`)
          : t(`Nhận thưởng mốc ${milestonePts} điểm thành công!`, `Claimed ${milestonePts} pts milestone!`)
      );
      await Promise.all([loadTournament(), refreshUser()]);
    } finally {
      setClaimingPts(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] p-6 text-center text-xs text-[#202020]/60 dark:text-white/60">
        {t('Đang tải Bảng Xếp Hạng Giải Đấu Tuần...', 'Loading Weekly Tournament Leaderboard...')}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="rounded-2xl border border-[#C6A667]/35 bg-gradient-to-br from-[#0A251A] via-[#0D2E20] to-[#071A12] text-[#F8F5EF] p-4 sm:p-6 space-y-5 shadow-xl">
      {/* Header + Live Countdown */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#E6C987]">
            <Trophy className="w-3.5 h-3.5" />
            <span>{t(`GIẢI ĐẤU TUẦN · ${data.weekKey}`, `WEEKLY TOURNAMENT · ${data.weekKey}`)}</span>
          </div>
          <h3 className="text-lg sm:text-2xl font-black tracking-tight text-white">
            {t('Đua Top 10 Nhận Voucher Khủng & Quà ROAR', 'Top 10 Weekly Arena · Live Voucher Drops')}
          </h3>
          <p className="text-xs text-white/70 max-w-2xl">
            {t(
              'Mọi ván chơi trong 59 Mini-Game đều cộng điểm Bảng Xếp Hạng Tuần. Chơi 4 game tiêu điểm bên dưới được nhân ×1.5 điểm đua Top!',
              'Every round across all 59 games adds to your Weekly Arena score. Featured games below grant ×1.5 tournament points!'
            )}
          </p>
        </div>

        <div className="rounded-xl bg-black/30 border border-[#C6A667]/40 px-3.5 py-2.5 text-right shrink-0">
          <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#E6C987]">
            <Clock className="w-3 h-3" />
            <span>{t('Chốt thưởng 20h Chủ Nhật', 'Closes Sun 20:00 VN')}</span>
          </div>
          <div className="mt-0.5 font-mono text-base sm:text-lg font-black tabular-nums text-[#FDE047]">
            {countdownText || '—'}
          </div>
        </div>
      </div>

      {/* Player Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/65">{t('Điểm tuần của bạn', 'Your Weekly Score')}</p>
            <p className="text-xl font-black tabular-nums text-[#FDE047]">
              {data.myScore.toLocaleString('vi-VN')}
            </p>
          </div>
          <Flame className="w-6 h-6 text-[#F59E0B]" />
        </div>
        <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/65">{t('Hạng hiện tại', 'Current Rank')}</p>
            <p className="text-xl font-black tabular-nums text-emerald-300">
              {data.myRank ? `#${data.myRank}` : t('Chưa xếp hạng', 'Unranked')}
            </p>
          </div>
          <Crown className="w-6 h-6 text-[#E6C987]" />
        </div>
        <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/65">{t('Số ván tuần này', 'Games This Week')}</p>
            <p className="text-xl font-black tabular-nums text-white">{data.myGamesPlayed}</p>
          </div>
          <Link
            to={localePath(`/play/${GAME_URL_SLUGS[data.featuredGames[0]?.gameKey || 'roartienlen']}`)}
            className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black transition whitespace-nowrap"
          >
            {t('Đua Top ngay', 'Play Now')}
          </Link>
        </div>
      </div>

      {/* Featured x1.5 Games */}
      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#E6C987] flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5" />
          <span>{t('Game Tiêu Điểm Tuần Này (×1.5 Điểm Giải Đấu)', 'Featured Weekly Games (×1.5 Score Boost)')}</span>
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {data.featuredGames.map((fg) => (
            <Link
              key={fg.gameKey}
              to={localePath(`/play/${GAME_URL_SLUGS[fg.gameKey]}`)}
              className="group rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-[#C6A667]/50 p-2.5 flex items-center justify-between gap-2 transition"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {lang === 'vi' ? fg.titleVi : fg.titleEn}
                </p>
                <p className="text-[10px] font-semibold text-emerald-300">×{fg.bonusMultiplier} Arena Score</p>
              </div>
              <Gamepad2 className="w-4 h-4 text-[#E6C987] shrink-0 group-hover:scale-110 transition-transform" />
            </Link>
          ))}
        </div>
      </div>

      {/* Instant Weekly Score Milestones */}
      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <Gift className="w-3.5 h-3.5" />
          <span>{t('Quà Mốc Điểm Tuần (Nhận ngay không cần đợi Chủ Nhật)', 'Instant Weekly Milestones (Claim Anytime)')}</span>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {data.milestones.map((m) => {
            const claimed = data.claimedMilestones.includes(m.pts);
            const reached = data.myScore >= m.pts;
            const pct = Math.min(100, Math.round((data.myScore / m.pts) * 100));
            return (
              <div
                key={m.pts}
                className="rounded-xl bg-black/25 border border-white/10 p-3 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#FDE047] tabular-nums">
                    {m.pts.toLocaleString('vi-VN')} {t('điểm', 'pts')}
                  </span>
                  <span className="text-[11px] font-bold text-white/90">
                    {lang === 'vi' ? m.labelVi : m.labelEn}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-emerald-400 to-[#FDE047]" style={{ width: `${pct}%` }} />
                </div>
                <button
                  type="button"
                  disabled={claimed || !reached || claimingPts === m.pts}
                  onClick={() => handleClaimMilestone(m.pts)}
                  className={`w-full py-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 cursor-pointer ${
                    claimed
                      ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                      : reached
                        ? 'bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12]'
                        : 'bg-white/10 text-white/50 cursor-not-allowed'
                  }`}
                >
                  {claimed ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {t('Đã nhận', 'Claimed')}
                    </>
                  ) : claimingPts === m.pts ? (
                    t('Đang nhận...', 'Claiming...')
                  ) : reached ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {t('Nhận quà ngay', 'Claim Now')}
                    </>
                  ) : (
                    t(`Còn thiếu ${(m.pts - data.myScore).toLocaleString('vi-VN')}đ`, `${m.pts - data.myScore} pts left`)
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Top 10 Leaderboard + Prize Tiers */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          <div className="lg:col-span-8 rounded-xl bg-black/25 border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#FDE047]" />
                {t('Bảng Xếp Hạng Top 10 Tuần Này', 'Live Weekly Top 10')}
              </h4>
              <span className="text-[11px] text-white/60">
                {data.totalParticipants} {t('cao thủ tham gia', 'players ranked')}
              </span>
            </div>

            {data.leaderboard.length === 0 ? (
              <div className="py-8 text-center text-xs text-white/65 space-y-2">
                <p>{t('Tuần thi đấu mới vừa mở! Hãy là người đầu tiên ghi tên lên Top 1 Quán Quân.', 'New weekly season just kicked off! Play any game to claim #1.')}</p>
                <Link
                  to={localePath('/play')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] text-[#071A12] font-black text-xs"
                >
                  <Gamepad2 className="w-4 h-4" />
                  {t('Vào Kho 59 Game Ngay', 'Enter 59-Game Hub')}
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {data.leaderboard.map((row) => (
                  <div
                    key={`${row.rank}-${row.displayName}`}
                    className={`py-2 px-2 flex items-center justify-between gap-2 rounded-lg ${
                      row.isMe ? 'bg-[#C6A667]/20 border border-[#C6A667]/40' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md text-xs font-black flex items-center justify-center shrink-0 tabular-nums ${
                          row.rank === 1
                            ? 'bg-[#FDE047] text-[#071A12]'
                            : row.rank <= 3
                              ? 'bg-[#C6A667]/40 text-[#FDE047]'
                              : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {row.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {row.displayName} {row.isMe ? t('(Bạn)', '(You)') : ''}
                        </p>
                        <p className="text-[10px] text-white/55">
                          {row.gamesPlayed} {t('ván', 'plays')}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-black tabular-nums text-[#FDE047]">
                      {row.totalScore.toLocaleString('vi-VN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 rounded-xl bg-black/25 border border-white/10 p-3.5 space-y-2.5">
            <h4 className="text-sm font-black text-[#E6C987] flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              {t('Cơ Cấu Giải Thưởng Chủ Nhật', 'Sunday Podium Prizes')}
            </h4>
            <div className="space-y-2">
              {data.prizes.map((p, idx) => (
                <div key={idx} className="rounded-lg bg-white/[0.05] border border-white/10 p-2.5">
                  <p className="text-xs font-extrabold text-[#FDE047]">
                    {lang === 'vi' ? p.rankLabelVi : p.rankLabelEn}
                  </p>
                  <p className="text-[11px] text-white/85 mt-0.5">
                    {lang === 'vi' ? p.rewardVi : p.rewardEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeeklyTournamentHub;
