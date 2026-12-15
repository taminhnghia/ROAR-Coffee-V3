import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Copy, Crown, Flame, Share2, Shield, Trophy, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';

interface MascotClan {
  slug: string;
  nameVi: string;
  nameEn: string;
  mottoVi: string;
  mottoEn: string;
  signatureVi: string;
  signatureEn: string;
  productSlug: string;
  baseScore: number;
  members: number;
  voucherCode: string;
}

const CLANS: MascotClan[] = [
  {
    slug: 'tiger',
    nameVi: 'Bộ Lạc Hổ Bản Lĩnh',
    nameEn: 'Bold Tiger Clan',
    mottoVi: 'Đậm đặc nội lực · Dẫn đầu mọi thử thách',
    mottoEn: 'Full-bodied power · Lead every challenge',
    signatureVi: 'ROAR Đậm Bold · Robusta Honey S18',
    signatureEn: 'ROAR Bold · Robusta Honey S18',
    productSlug: 'roar-dam-bold',
    baseScore: 14820,
    members: 612,
    voucherCode: 'CLANTIGER12',
  },
  {
    slug: 'lion',
    nameVi: 'Bộ Lạc Sư Tử Thủ Lĩnh',
    nameEn: 'Sovereign Lion Clan',
    mottoVi: 'Cân bằng vững vàng · Khí chất người dẫn lối',
    mottoEn: 'Commanding balance · Born to lead',
    signatureVi: 'ROAR Espresso Gold · Crema Dày Mịn',
    signatureEn: 'ROAR Espresso Gold · Velvety Crema',
    productSlug: 'roar-espresso-gold',
    baseScore: 14290,
    members: 584,
    voucherCode: 'CLANLION12',
  },
  {
    slug: 'fox',
    nameVi: 'Bộ Lạc Cáo Sáng Tạo',
    nameEn: 'Agile Fox Clan',
    mottoVi: 'Hương hoa thanh thoát · Ý tưởng bứt phá',
    mottoEn: 'Floral clarity · Limitless creativity',
    signatureVi: 'Arabica Selection Cầu Đất 1.500m',
    signatureEn: 'Cau Dat 1,500m Arabica Selection',
    productSlug: 'arabica-selection',
    baseScore: 13740,
    members: 549,
    voucherCode: 'CLANFOX12',
  },
  {
    slug: 'wolf',
    nameVi: 'Bộ Lạc Sói Kiên Định',
    nameEn: 'Enduring Wolf Clan',
    mottoVi: 'Bền bỉ từng giọt phin · Chinh phục đường dài',
    mottoEn: 'Relentless Phin endurance · Built for the long haul',
    signatureVi: 'ROAR Sói Bền Bỉ · 70% Honey & 30% Culi',
    signatureEn: 'ROAR Enduring Wolf · Honey & Culi Roast',
    productSlug: 'roar-soi-ben-bi',
    baseScore: 13180,
    members: 511,
    voucherCode: 'CLANWOLF12',
  },
  {
    slug: 'eagle',
    nameVi: 'Bộ Lạc Đại Bàng Tầm Nhìn',
    nameEn: 'Visionary Eagle Clan',
    mottoVi: 'Sạch vị cao nguyên · Tâm trí sắc bén',
    mottoEn: 'High-altitude clarity · Sharp focus',
    signatureVi: 'ROAR Rang Xay Thơm · Culi Tuyển Chọn',
    signatureEn: 'ROAR Aromatic · Selected Culi',
    productSlug: 'ca-phe-rang-xay-thom-500g',
    baseScore: 12650,
    members: 468,
    voucherCode: 'CLANEAGLE12',
  },
  {
    slug: 'owl',
    nameVi: 'Bộ Lạc Cú Mèo Chiều Sâu',
    nameEn: 'Contemplative Owl Clan',
    mottoVi: 'Tĩnh lặng thưởng thức · Tư duy sâu sắc',
    mottoEn: 'Quiet craft · Deep uninterrupted focus',
    signatureVi: 'ROAR Cú Mèo Thanh Tao · 100% Arabica Cầu Đất',
    signatureEn: 'ROAR Scholar Owl · 100% Cau Dat Arabica',
    productSlug: 'roar-cu-meo-thanh-tao',
    baseScore: 11990,
    members: 423,
    voucherCode: 'CLANOWL12',
  },
  {
    slug: 'black-panther',
    nameVi: 'Bộ Lạc Báo Đen Reserve',
    nameEn: 'Black Panther Reserve Clan',
    mottoVi: 'Hiếm có tinh tuyển · Khác biệt không phô trương',
    mottoEn: 'Rare micro-lot character · Quiet excellence',
    signatureVi: 'ROAR Signature Reserve Micro-Lot',
    signatureEn: 'ROAR Signature Reserve Micro-Lot',
    productSlug: 'signature-reserve',
    baseScore: 12940,
    members: 389,
    voucherCode: 'CLANPANTHER12',
  },
  {
    slug: 'dragon',
    nameVi: 'Bộ Lạc Rồng Thăng Long',
    nameEn: 'Imperial Dragon Clan',
    mottoVi: 'Khí phách bứt phá · Vươn tầm cà phê Việt Nam',
    mottoEn: 'Imperial breakthrough · Elevating Vietnamese coffee',
    signatureVi: 'ROAR Rồng Thăng Long · Khí Phách Tuyển Chọn',
    signatureEn: 'ROAR Imperial Dragon · Heritage Flagship',
    productSlug: 'roar-rong-thang-long',
    baseScore: 14560,
    members: 598,
    voucherCode: 'CLANDRAGON12',
  },
];

const STORAGE_KEY = 'roar_clan_war_v1';

interface ClanWarState {
  joinedClan: string | null;
  lastRallyDate: string | null;
  completedMissions: string[];
  extraPoints: Record<string, number>;
}

function loadClanState(): ClanWarState {
  if (typeof window === 'undefined') {
    return { joinedClan: null, lastRallyDate: null, completedMissions: [], extraPoints: {} };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { joinedClan: null, lastRallyDate: null, completedMissions: [], extraPoints: {} };
    const parsed = JSON.parse(raw);
    return {
      joinedClan: typeof parsed.joinedClan === 'string' ? parsed.joinedClan : null,
      lastRallyDate: typeof parsed.lastRallyDate === 'string' ? parsed.lastRallyDate : null,
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      extraPoints: parsed.extraPoints && typeof parsed.extraPoints === 'object' ? parsed.extraPoints : {},
    };
  } catch {
    return { joinedClan: null, lastRallyDate: null, completedMissions: [], extraPoints: {} };
  }
}

const CLAN_MISSIONS = [
  { id: 'morning-brew', pts: 40, labelVi: 'Pha 1 tách cà phê sáng chuẩn gu Bộ Lạc', labelEn: 'Brew a morning cup for your Clan' },
  { id: 'share-recruit', pts: 60, labelVi: 'Chia sẻ Link Tuyển Quân gọi 1 đồng đội vào team', labelEn: 'Share your Clan Recruit Link with 1 friend' },
  { id: 'play-duel', pts: 50, labelVi: 'Ghé ROAR Play / Bình chọn Gu đóng góp điểm tuần', labelEn: 'Play ROAR Games or Vote Daily Poll for points' },
];

export const MascotClanWarHub: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();
  const [searchParams] = useSearchParams();
  const isVi = lang === 'vi';

  const [state, setState] = useState<ClanWarState>(() => loadClanState());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const invitedClanSlug = searchParams.get('clan');

  const todayKey = new Date().toISOString().slice(0, 10);

  const persist = (next: ClanWarState) => {
    setState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const creditBeans = (amount: number) => {
    try {
      const prev = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(prev + amount));
    } catch {
      // ignore
    }
  };

  // Auto-highlight or credit recruit invite
  useEffect(() => {
    if (invitedClanSlug && CLANS.some((c) => c.slug === invitedClanSlug) && !state.joinedClan) {
      const next: ClanWarState = {
        ...state,
        joinedClan: invitedClanSlug,
        extraPoints: {
          ...state.extraPoints,
          [invitedClanSlug]: (state.extraPoints[invitedClanSlug] || 0) + 50,
        },
      };
      persist(next);
      creditBeans(20);
      showToast(
        t(
          'Bạn đã gia nhập Bộ Lạc từ lời mời đồng đội! +50 điểm Bộ Lạc & +20 ROAR Bean.',
          'Joined Clan via teammate invite! +50 Clan pts & +20 ROAR Beans.'
        )
      );
    }
  }, [invitedClanSlug]);

  const rankedClans = useMemo(() => {
    return [...CLANS]
      .map((clan) => {
        const added = state.extraPoints[clan.slug] || 0;
        const isMine = state.joinedClan === clan.slug;
        return {
          ...clan,
          score: clan.baseScore + added,
          membersCount: clan.members + (isMine ? 1 : 0),
          isMine,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [state]);

  const topScore = rankedClans[0]?.score || 15000;
  const myClan = rankedClans.find((c) => c.slug === state.joinedClan) || null;
  const ralliedToday = state.lastRallyDate === todayKey;

  const handleJoinClan = (slug: string) => {
    const isFirstJoin = !state.joinedClan;
    const next: ClanWarState = {
      ...state,
      joinedClan: slug,
      extraPoints: {
        ...state.extraPoints,
        [slug]: (state.extraPoints[slug] || 0) + (isFirstJoin ? 35 : 0),
      },
    };
    persist(next);
    if (isFirstJoin) {
      creditBeans(20);
      showToast(t('Gia nhập Bộ Lạc thành công! +35 điểm sức mạnh & +20 ROAR Bean.', 'Clan joined! +35 Clan pts & +20 ROAR Beans.'));
    } else {
      showToast(t('Đã chuyển Bộ Lạc chiến đấu của bạn!', 'Switched your active Clan!'));
    }
  };

  const handleDailyRally = () => {
    if (!state.joinedClan || ralliedToday) return;
    const next: ClanWarState = {
      ...state,
      lastRallyDate: todayKey,
      extraPoints: {
        ...state.extraPoints,
        [state.joinedClan]: (state.extraPoints[state.joinedClan] || 0) + 30,
      },
    };
    persist(next);
    creditBeans(15);
    showToast(t('Tiếp sức thành công! +30 điểm cho Bộ Lạc & +15 ROAR Bean.', 'Daily rally complete! +30 Clan pts & +15 ROAR Beans.'));
  };

  const handleCompleteMission = (missionId: string, pts: number) => {
    if (!state.joinedClan) {
      showToast(t('Hãy chọn gia nhập 1 Bộ Lạc Linh Vật bên dưới trước nhé!', 'Pick a Mascot Clan below first!'));
      return;
    }
    if (state.completedMissions.includes(missionId)) return;
    const next: ClanWarState = {
      ...state,
      completedMissions: [...state.completedMissions, missionId],
      extraPoints: {
        ...state.extraPoints,
        [state.joinedClan]: (state.extraPoints[state.joinedClan] || 0) + pts,
      },
    };
    persist(next);
    creditBeans(15);
    showToast(
      t(`Hoàn thành nhiệm vụ! +${pts} điểm Bộ Lạc & +15 ROAR Bean.`, `Mission cleared! +${pts} Clan pts & +15 ROAR Beans.`)
    );
  };

  const sharePageUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath('/dai-chien-bo-lac')}`;
  }, [localePath]);

  const recruitUrl = myClan ? `${sharePageUrl}?clan=${myClan.slug}` : sharePageUrl;

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Trophy className="w-4 h-4" />
            <span>{t('ROAR Mascot Clan War · Đua Top 8 Bộ Lạc Linh Vật Hàng Tuần', 'ROAR Mascot Clan War · Weekly 8-Tribe Leaderboard')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {t('Đại Chiến 8 Bộ Lạc Linh Vật ROAR', 'Battle of the 8 ROAR Mascot Clans')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              'Chọn Bộ Lạc đại diện cho gu cà phê của bạn, tiếp sức mỗi ngày và gọi đồng đội vào team để giành ngôi #1 mở khóa mã ưu đãi 12% cho cả Bộ Lạc.',
              'Join your coffee personality tribe, rally daily points, and recruit friends to claim #1 and unlock a 12% champion voucher.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await copyShareText(sharePageUrl);
            setCopiedKey('page');
            showToast(t('Đã sao chép đường dẫn riêng /dai-chien-bo-lac', 'Copied dedicated link /dai-chien-bo-lac'));
            window.setTimeout(() => setCopiedKey(null), 2200);
          }}
          className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {copiedKey === 'page' ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{copiedKey === 'page' ? t('Đã chép link', 'Copied') : t('Chia sẻ trang này', 'Share Page Link')}</span>
        </button>
      </div>

      {/* Active Clan Command Bar */}
      {myClan && (
        <div className="rounded-xl bg-[#003D25] text-[#F8F5EF] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#C6A667]">
              {t('Bộ Lạc của bạn', 'Your Active Clan')} · #{rankedClans.findIndex((c) => c.slug === myClan.slug) + 1} / 8
            </p>
            <h3 className="text-lg sm:text-xl font-bold">{isVi ? myClan.nameVi : myClan.nameEn}</h3>
            <p className="text-xs text-white/75">
              {t('Tổng điểm tuần:', 'Weekly power:')} <span className="font-mono font-bold text-[#C6A667] tabular-nums">{myClan.score.toLocaleString('vi-VN')}</span> · {myClan.membersCount.toLocaleString('vi-VN')} {t('thành viên', 'members')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDailyRally}
              disabled={ralliedToday}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                ralliedToday
                  ? 'bg-white/15 text-white/60 cursor-not-allowed'
                  : 'bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] cursor-pointer'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>{ralliedToday ? t('Đã tiếp sức hôm nay', 'Rallied Today') : t('Tiếp sức ngay (+30đ · +15 Bean)', 'Daily Rally (+30pts · +15 Beans)')}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await copyShareText(
                  isVi
                    ? `Vào ${myClan.nameVi} tiếp sức đua Top 8 Bộ Lạc ROAR COFFEE với mình nhé (+50 điểm cho team): ${recruitUrl}`
                    : `Join ${myClan.nameEn} in the ROAR Coffee Clan War (+50 bonus points): ${recruitUrl}`
                );
                setCopiedKey('recruit');
                showToast(t('Đã chép Link Tuyển Quân Bộ Lạc!', 'Clan recruit link copied!'));
                window.setTimeout(() => setCopiedKey(null), 2200);
              }}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'recruit' ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Users className="w-3.5 h-3.5 text-[#C6A667]" />}
              <span>{copiedKey === 'recruit' ? t('Đã chép link tuyển quân!', 'Recruit Link Copied!') : t('Gọi Đồng Đội Tiếp Sức', 'Recruit Teammates')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard + Missions Grid */}
      <div className="grid lg:grid-cols-12 gap-4 items-start">
        {/* Top 8 Standings — Compact Tight Spacing */}
        <div className="lg:col-span-8 space-y-1.5">
          {rankedClans.map((clan, idx) => {
            const pct = Math.max(25, Math.round((clan.score / topScore) * 100));
            return (
              <div
                key={clan.slug}
                className={`px-3.5 py-2.5 rounded-xl border transition-colors ${
                  clan.isMine
                    ? 'bg-[#00552B]/6 dark:bg-[#00552B]/25 border-[#00552B] dark:border-[#C6A667]'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${
                        idx === 0
                          ? 'bg-[#C6A667] text-[#111111]'
                          : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/10 dark:border-white/10'
                      }`}
                    >
                      {idx === 0 ? <Crown className="w-3.5 h-3.5" /> : `#${idx + 1}`}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                          {isVi ? clan.nameVi : clan.nameEn}
                        </p>
                        <span className="hidden sm:inline text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 truncate">
                          · {isVi ? clan.signatureVi : clan.signatureEn}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                        {isVi ? clan.mottoVi : clan.mottoEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <p className="text-xs sm:text-sm font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums leading-tight">
                        {clan.score.toLocaleString('vi-VN')} pts
                      </p>
                      <p className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                        {clan.membersCount.toLocaleString('vi-VN')} {t('chiến binh', 'members')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleJoinClan(clan.slug)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        clan.isMine
                          ? 'bg-[#00552B] text-white'
                          : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-[#202020] dark:text-[#F1EFEA]'
                      }`}
                    >
                      {clan.isMine ? t('Team bạn', 'Joined') : t('Gia nhập', 'Join')}
                    </button>
                  </div>
                </div>

                {/* Compact Progress Bar & Direct Product Link */}
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex-1 h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        idx === 0 ? 'bg-[#C6A667]' : 'bg-[#00552B] dark:bg-[#3EA672]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <Link
                    to={localePath(`/product/${clan.productSlug}`)}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
                  >
                    {t('Hạt đặc trưng →', 'Coffee →')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Sidebar: Weekly Missions & Champion Reward */}
        <div className="lg:col-span-4 space-y-3.5">
          <div className="p-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-3.5">
            <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Nhiệm Vụ Cộng Điểm Bộ Lạc', 'Weekly Clan Boost Missions')}</span>
            </h3>
            <div className="space-y-2.5">
              {CLAN_MISSIONS.map((m) => {
                const done = state.completedMissions.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/8 dark:border-white/10 flex items-start justify-between gap-2.5"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium text-[#202020] dark:text-[#F1EFEA]">
                        {isVi ? m.labelVi : m.labelEn}
                      </p>
                      <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        +{m.pts} pts · +15 ROAR Bean
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => handleCompleteMission(m.id, m.pts)}
                      className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold shrink-0 whitespace-nowrap ${
                        done
                          ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#C6A667] cursor-default'
                          : 'bg-[#00552B] hover:bg-[#003D25] text-white cursor-pointer'
                      }`}
                    >
                      {done ? t('Đã nhận', 'Done') : t('Nhận điểm', 'Claim')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Champion Voucher Preview */}
          <div className="p-5 rounded-xl bg-[#003D25] text-[#F8F5EF] space-y-3 border border-[#C6A667]/30">
            <p className="text-xs font-semibold text-[#C6A667] flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              <span>{t('Phần Thưởng Bộ Lạc Dẫn Đầu #1', 'Leading Clan #1 Perk')}</span>
            </p>
            <p className="text-sm font-bold">
              {isVi ? rankedClans[0].nameVi : rankedClans[0].nameEn}
            </p>
            <p className="text-xs text-white/80 leading-relaxed">
              {t(
                'Thành viên Bộ Lạc đứng #1 được mở khóa mã ưu đãi 12% cho dòng hạt đặc trưng của Bộ Lạc trong tuần.',
                'Members of the #1 leading tribe unlock a 12% weekly discount on their Clan signature coffee.'
              )}
            </p>
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white/10 border border-white/15">
              <span className="font-mono text-xs font-bold tracking-wider text-[#C6A667]">
                {rankedClans[0].voucherCode}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await copyShareText(rankedClans[0].voucherCode);
                  setCopiedKey('voucher');
                  showToast(t(`Đã sao chép mã ${rankedClans[0].voucherCode}!`, `Copied ${rankedClans[0].voucherCode}!`));
                  window.setTimeout(() => setCopiedKey(null), 2000);
                }}
                className="text-xs font-semibold text-white hover:text-[#C6A667] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'voucher' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'voucher' ? t('Đã chép', 'Copied') : t('Chép mã', 'Copy')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
