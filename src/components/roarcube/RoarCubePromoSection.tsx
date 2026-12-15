import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Crown, Gamepad2, Gift, Sparkles, Ticket, Trophy } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { getCountdownToSundayReset, WEEKLY_TOURNAMENT_PRIZES } from '../../lib/roarCubeEngine';
import { useWeeklyLeaderboard } from '../../lib/roarCubeStore';
import { TOTAL_GAMES_COUNT } from '../../lib/gamesCatalog';

export const RoarCubePromoSection: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, t, localePath } = useI18n();
  const { weekKey, entries } = useWeeklyLeaderboard(3);
  const [countdown, setCountdown] = useState(() => getCountdownToSundayReset());

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getCountdownToSundayReset()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const top3 = entries.slice(0, 3);

  if (compact) {
    return (
      <section className="rounded-xl bg-gradient-to-r from-[#072617] via-[#0B3521] to-[#1A261E] border border-[#C6A667]/35 px-3.5 sm:px-5 py-2.5 sm:py-3 text-[#F8F5EF] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#C6A667]/15 border border-[#C6A667]/40 flex items-center justify-center shrink-0">
            <Gamepad2 className="w-4 h-4 text-[#C6A667]" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C6A667]">
                ROAR Play & Win · {TOTAL_GAMES_COUNT}+ Games · {weekKey}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300 tabular-nums">
                <Clock className="w-3 h-3" />
                {countdown.formatted}
              </span>
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white leading-snug">
              {t(
                'Sảnh Game ROAR Play & Win – Chơi Miễn Phí Săn Voucher & Cà Phê Mỗi Ngày (-10%, -25K, Freeship)',
                'ROAR Play & Win Arcade – Play Free Mini-Games & Win Coffee Vouchers Daily (-10%, -25K, Freeship)'
              )}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="hidden xl:flex items-center gap-2 text-xs text-[#F8F5EF]/80 bg-black/25 px-2.5 py-1 rounded-lg border border-white/10">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span>
              Top 1: <strong className="text-[#C6A667]">{top3[0]?.displayName || 'Minh Khôi'}</strong> ({(top3[0]?.score || 4820).toLocaleString('vi-VN')} pts)
            </span>
          </div>
          <Link
            to={localePath('/play')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#D4B77C] text-[#0E1512] text-xs font-extrabold transition-colors whitespace-nowrap"
          >
            <span>{t('Vào sảnh Game ngay', 'Enter Games Arena')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5">
      <div className="rounded-2xl bg-gradient-to-br from-[#062214] via-[#0B2F1D] to-[#1A1F17] border border-[#C6A667]/35 overflow-hidden shadow-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 p-4 sm:p-5 items-center">
          {/* Left: General ROAR Play Games Hub Headline & Primary CTA */}
          <div className="lg:col-span-7 space-y-3 text-[#F8F5EF]">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#C6A667]">
                <Sparkles className="w-3 h-3" />
                <span>{t(`KHO ${TOTAL_GAMES_COUNT}+ MINI-GAME CHÍNH THỨC ROAR COFFEE`, `OFFICIAL ROAR COFFEE ${TOTAL_GAMES_COUNT}+ GAMES ARENA`)}</span>
              </div>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold leading-snug text-balance">
                {t(
                  'ROAR Play & Win – Chơi Game Săn Voucher & Quà Cà Phê Miễn Phí Mỗi Ngày',
                  'ROAR Play & Win – Play Mini-Games & Unlock Free Coffee Vouchers Daily'
                )}
              </h2>
              <p className="text-xs text-[#F8F5EF]/75 max-w-xl leading-relaxed">
                {t(
                  'Khám phá Vòng Quay May Mắn, Xin Xăm Cà Phê, ROAR Cube 3D, Cờ Tướng, Tiến Lên, 2048 & 50+ trò chơi giải trí tích điểm đổi mã giảm giá trực tiếp vào đơn hàng.',
                  'Explore Lucky Wheel, ROAR Cube 3D, Strategy, Puzzle, Arcade & 50+ coffee mini-games to earn points and redeem instant vouchers at checkout.'
                )}
              </p>
            </div>

            {/* Compact Inline Value Highlights */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#F8F5EF]/85">
              <span className="inline-flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                <span>{t('Đổi mã -10%, -25K, -60K VIP', 'Redeem -10%, -25K, -60K VIP')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{t('Quay & Điểm danh free mỗi ngày', 'Free Daily Wheel & Check-In')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{t(`${TOTAL_GAMES_COUNT}+ Game · BXH Tuần · Đấu 1v1`, `${TOTAL_GAMES_COUNT}+ Games · Weekly League · 1v1`)}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <Link
                to={localePath('/play')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#D5B87B] text-[#0E1512] text-xs sm:text-sm font-extrabold transition-colors shadow whitespace-nowrap"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>{t('Vào sảnh Game ROAR Play', 'Play ROAR Games Now')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-black/30 border border-white/12 text-[11px]">
                <Clock className="w-3.5 h-3.5 text-[#C6A667]" />
                <span className="font-mono font-bold text-[#86EFAC] tabular-nums">{countdown.formatted}</span>
              </div>
            </div>
          </div>

          {/* Right: Compact Top 3 Weekly Tournament Card */}
          <div className="lg:col-span-5 bg-[#091811]/90 border border-[#C6A667]/25 rounded-xl p-3.5 space-y-2 text-[#F8F5EF]">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#FACC15]" />
                <h3 className="text-xs font-bold">{t('Top 3 Giải Đấu Game Tuần', 'Weekly Game League Top 3')}</h3>
              </div>
              <span className="text-[10px] font-mono text-[#C6A667]">{weekKey}</span>
            </div>

            <div className="space-y-1.5">
              {top3.map((entry, idx) => {
                const prize = WEEKLY_TOURNAMENT_PRIZES[idx];
                return (
                  <div
                    key={`${entry.uid}-${idx}`}
                    className={`flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg border ${
                      idx === 0
                        ? 'bg-[#00552B]/35 border-[#C6A667]/45'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center font-mono text-[11px] font-extrabold shrink-0 bg-black/35"
                        style={{ color: prize?.accent || '#C6A667' }}
                      >
                        {idx === 0 ? <Crown className="w-3.5 h-3.5" /> : `#${idx + 1}`}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate leading-tight">{entry.displayName}</p>
                        <p className="text-[10px] text-[#C6A667] truncate leading-tight">
                          {lang === 'vi' ? prize?.titleVi : prize?.titleEn}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-bold text-[#86EFAC] tabular-nums leading-tight">
                        {entry.score.toLocaleString('vi-VN')} pts
                      </p>
                      <p className="text-[10px] text-white/55 tabular-nums leading-tight">
                        {entry.levelsCleared} {t('màn', 'clears')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
