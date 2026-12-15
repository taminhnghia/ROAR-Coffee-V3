import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Clock, Crown, Gamepad2, Home, MapPin, Trophy, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface LeaguePlayer {
  rank: number;
  name: string;
  tier: string;
  area: string;
  plays: number;
  score: number;
}

interface LeagueArea {
  rank: number;
  area: string;
  members: number;
  plays: number;
  totalScore: number;
}

interface LeaguePayload {
  weekStart: string;
  weekEnd: string;
  resetsAt: string;
  prizes: Array<{ rank: number; rewardVi: string; rewardEn: string }>;
  topPlayers: LeaguePlayer[];
  topAreas: LeagueArea[];
}

function formatRemaining(iso: string, vi: boolean): string {
  const diffMs = Math.max(0, new Date(iso).getTime() - Date.now());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  if (days > 0) return vi ? `Chốt sổ sau ${days} ngày ${hours} giờ` : `Resets in ${days}d ${hours}h`;
  return vi ? `Chốt sổ sau ${Math.max(1, hours)} giờ` : `Resets in ${Math.max(1, hours)}h`;
}

export const WeeklyNeighborLeagueCard: React.FC<{ variant?: 'play' | 'membership' }> = ({
  variant = 'play',
}) => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch } = useStore();
  const vi = lang === 'vi';

  const [tab, setTab] = useState<'areas' | 'players'>('areas');
  const [data, setData] = useState<LeaguePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    apiFetch('/api/games/weekly-league')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d) setData(d);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [apiFetch]);

  const prizes =
    data?.prizes && data.prizes.length > 0
      ? data.prizes
      : [
          { rank: 1, rewardVi: '+300 điểm ROAR + Hộp Phin Giấy 10 gói', rewardEn: '+300 ROAR pts + Drip Bag Box 10' },
          { rank: 2, rewardVi: '+150 điểm ROAR + Voucher -15%', rewardEn: '+150 ROAR pts + 15% OFF Voucher' },
          { rank: 3, rewardVi: '+80 điểm ROAR + Freeship 0₫', rewardEn: '+80 ROAR pts + Free Shipping' },
        ];

  return (
    <section className="rounded-2xl border border-[#C6A667]/35 bg-white dark:bg-[#131E18] p-5 sm:p-6 space-y-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#202020]/10 dark:border-white/10">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" />
            <span>{t('GIẢI ĐẤU HÀNG XÓM ROAR · MÙA TUẦN', 'WEEKLY ROAR NEIGHBOR LEAGUE')}</span>
          </p>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Đua Top Điểm Mini-Game Theo Khu Vực & Tòa Nhà', 'Weekly Mini-Game Standings by Neighborhood & Building')}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {data?.resetsAt && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 font-mono text-[#202020]/80 dark:text-[#F1EFEA]/80 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{formatRemaining(data.resetsAt, vi)}</span>
            </span>
          )}
          <div className="inline-flex rounded-lg border border-[#202020]/12 dark:border-white/12 p-0.5 bg-[#FAF8F3] dark:bg-[#0E1512]">
            <button
              type="button"
              onClick={() => setTab('areas')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                tab === 'areas'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B]'
              }`}
            >
              {t('BXH Khu Vực', 'By Area')}
            </button>
            <button
              type="button"
              onClick={() => setTab('players')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                tab === 'players'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B]'
              }`}
            >
              {t('Top Cá Nhân', 'Top Players')}
            </button>
          </div>
        </div>
      </div>

      {/* Weekly Prize Pool Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {prizes.map((p) => (
          <div
            key={p.rank}
            className="rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 px-3.5 py-2.5 flex items-center gap-2.5"
          >
            <span
              className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                p.rank === 1
                  ? 'bg-[#C6A667] text-[#111]'
                  : p.rank === 2
                    ? 'bg-[#D6DFDB] text-[#16201C]'
                    : 'bg-[#B45309]/20 text-[#9A3412] dark:text-[#E3B873]'
              }`}
            >
              #{p.rank}
            </span>
            <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] leading-snug">
              {vi ? p.rewardVi : p.rewardEn}
            </span>
          </div>
        ))}
      </div>

      {/* Standings Table */}
      {loading ? (
        <div className="py-6 text-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
          {t('Đang đồng bộ bảng xếp hạng tuần...', 'Syncing weekly league standings...')}
        </div>
      ) : tab === 'areas' ? (
        data && data.topAreas.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF8F3] dark:bg-[#0E1512] text-[#202020]/65 dark:text-[#F1EFEA]/65 border-b border-[#202020]/10 dark:border-white/10">
                  <th className="py-2.5 px-3.5 font-bold w-14">{t('Hạng', 'Rank')}</th>
                  <th className="py-2.5 px-3.5 font-bold">{t('Khu Vực / Tòa Nhà Hàng Xóm', 'Neighborhood / Building')}</th>
                  <th className="py-2.5 px-3.5 font-bold text-right">{t('Thành viên', 'Players')}</th>
                  <th className="py-2.5 px-3.5 font-bold text-right">{t('Tổng điểm tuần', 'Weekly Pts')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                {data.topAreas.map((row) => (
                  <tr key={row.area} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      #{row.rank}
                    </td>
                    <td className="py-2.5 px-3.5 font-bold text-[#202020] dark:text-[#F1EFEA]">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#E3B873] shrink-0" />
                        <span>{row.area}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[#202020]/75 dark:text-[#F1EFEA]/75">
                      {row.members}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {row.totalScore.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#202020]/15 dark:border-white/15 p-5 text-center space-y-1.5">
            <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tuần thi đấu mới vừa khởi tranh!', 'New weekly season just started!')}
            </p>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t(
                'Kích hoạt Thẻ Hàng Xóm (RN26) và chơi bất kỳ Mini-Game nào để ghi điểm đầu tiên cho khu vực của bạn.',
                'Activate your ROAR Neighbor Pass (RN26) and play any Mini-Game to put your building on the board.'
              )}
            </p>
          </div>
        )
      ) : data && data.topPlayers.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F3] dark:bg-[#0E1512] text-[#202020]/65 dark:text-[#F1EFEA]/65 border-b border-[#202020]/10 dark:border-white/10">
                <th className="py-2.5 px-3.5 font-bold w-14">{t('Hạng', 'Rank')}</th>
                <th className="py-2.5 px-3.5 font-bold">{t('Cao thủ ROAR', 'Player')}</th>
                <th className="py-2.5 px-3.5 font-bold">{t('Khu vực', 'Area')}</th>
                <th className="py-2.5 px-3.5 font-bold text-right">{t('Lượt chơi', 'Plays')}</th>
                <th className="py-2.5 px-3.5 font-bold text-right">{t('Điểm tuần', 'Score')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {data.topPlayers.map((p) => (
                <tr key={`${p.rank}-${p.name}`} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
                  <td className="py-2.5 px-3.5 font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {p.rank === 1 ? <Crown className="w-4 h-4 text-[#C6A667] inline" /> : `#${p.rank}`}
                  </td>
                  <td className="py-2.5 px-3.5 font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {p.name}{' '}
                    <span className="text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      ({p.tier})
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 text-[#202020]/75 dark:text-[#F1EFEA]/75">{p.area}</td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    {p.plays}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {p.score.toLocaleString('vi-VN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#202020]/15 dark:border-white/15 p-5 text-center text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
          {t(
            'Chưa có lượt chơi nào trong tuần này — hãy là người mở bảng xếp hạng đầu tiên!',
            'No weekly scores logged yet — play one round to claim Rank #1!'
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
        <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <span>
            {t(
              'Mọi lượt chơi Săn Quà trên ROAR Play tự động cộng điểm cho khu vực Thẻ Hàng Xóm của bạn.',
              'Every real play in ROAR Play automatically adds points to your ROAR Neighbor Pass area.'
            )}
          </span>
        </p>
        {variant === 'play' ? (
          <Link
            to={localePath('/the-hang-xom')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#241811] text-[#E3B873] hover:bg-[#352319] text-xs font-bold transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{t('Gắn Khu Vực Thẻ Hàng Xóm', 'Register Neighbor Area')}</span>
          </Link>
        ) : (
          <Link
            to={localePath('/play')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] text-white hover:bg-[#003D25] text-xs font-bold transition-colors"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{t('Vào Đấu Trường Ghi Điểm Ngay →', 'Play & Score Points Now →')}</span>
          </Link>
        )}
      </div>
    </section>
  );
};
