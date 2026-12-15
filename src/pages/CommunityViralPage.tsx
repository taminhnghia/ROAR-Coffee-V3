import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Award,
  Bell,
  Calendar,
  CalendarCheck2,
  Camera,
  Check,
  ChevronDown,
  Coffee,
  Compass,
  Flame,
  FlaskConical,
  Gavel,
  Gift,
  HeartHandshake,
  HelpCircle,
  LayoutGrid,
  MapPin,
  PackageOpen,
  Pin,
  PinOff,
  Scissors,
  Share2,
  Sparkles,
  Trophy,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import {
  loadHubPinnedIds,
  MAX_HUB_PINS,
  subscribeHubPins,
  toggleHubPinById,
} from '../lib/pinnedUtilities';
import { BrewCommunityFeed } from '../components/BrewCommunityFeed';
import { CoffeePassportStudio } from '../components/CoffeePassportStudio';
import { CoffeeSoulmateMatch } from '../components/CoffeeSoulmateMatch';
import { CoffeeTarotOracle } from '../components/CoffeeTarotOracle';
import { CommunityCuppingRoom } from '../components/CommunityCuppingRoom';
import { DailyCoffeePollCard } from '../components/DailyCoffeePollCard';
import { GroupOrderHub } from '../components/GroupOrderHub';
import { GroupSlashHub } from '../components/GroupSlashHub';
import { LiveAuctionSection } from '../components/LiveAuctionSection';
import { LuckyEnvelopeHub } from '../components/LuckyEnvelopeHub';
import { MascotBadgeVault } from '../components/MascotBadgeVault';
import { AchievementsFramesHub } from '../components/AchievementsFramesHub';
import { MascotBlindBoxAlbum } from '../components/MascotBlindBoxAlbum';
import { MascotClanWarHub } from '../components/MascotClanWarHub';
import { RecipeContestHub } from '../components/RecipeContestHub';
import { ReferralMilestoneBar } from '../components/ReferralMilestoneBar';
import { ReferralMilestonePanel } from '../components/ReferralMilestonePanel';
import { SevenDayHabitChallenge } from '../components/SevenDayHabitChallenge';
import { SmartRestockBirthdayHub } from '../components/SmartRestockBirthdayHub';
import { SquadStreakHub } from '../components/SquadStreakHub';
import { StoryCardGenerator } from '../components/StoryCardGeneratorModal';
import { SuspendedCoffeeWall } from '../components/SuspendedCoffeeWall';
import { WeeklyTournamentHub } from '../components/WeeklyTournamentHub';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import { RoarQaHub } from '../components/RoarQaHub';
import { CommunityEventsHub } from '../components/CommunityEventsHub';
import { VerifiedPhotoReviewWall } from '../components/VerifiedPhotoReviewWall';
import { CommunityLeaderboardPanel } from '../components/CommunityMemberModal';
import { RoarLiveEngagementHub } from '../components/RoarLiveEngagementHub';

const VietnamCheckinMapHub = lazy(() =>
  import('../components/VietnamCheckinMapHub').then((m) => ({ default: m.VietnamCheckinMapHub }))
);
const LiveRoastDropHub = lazy(() =>
  import('../components/LiveRoastDropHub').then((m) => ({ default: m.LiveRoastDropHub }))
);
const RoarWrappedStudio = lazy(() =>
  import('../components/RoarWrappedStudio').then((m) => ({ default: m.RoarWrappedStudio }))
);

export type CommunityHubTab =
  | 'feed'
  | 'qa'
  | 'events'
  | 'reviews'
  | 'members'
  | 'match'
  | 'clan'
  | 'tournament'
  | 'blindbox'
  | 'squad'
  | 'slash'
  | 'roastdrop'
  | 'auction'
  | 'suspended'
  | 'habit7'
  | 'cupping'
  | 'poll'
  | 'tarot'
  | 'group'
  | 'passport'
  | 'restock'
  | 'referral'
  | 'story'
  | 'wrapped'
  | 'lucky'
  | 'recipes'
  | 'map'
  | 'badges';

const TAB_CANONICAL_PATH: Record<CommunityHubTab, string> = {
  feed: '/community',
  qa: '/hoi-dap-roaster',
  events: '/su-kien-roar',
  reviews: '/anh-danh-gia',
  members: '/bang-xep-hang-thanh-vien',
  match: '/hop-gu-ca-phe',
  clan: '/dai-chien-bo-lac',
  tournament: '/giai-dau-tuan',
  blindbox: '/bo-suu-tap-linh-vat',
  squad: '/to-doi-diem-danh',
  slash: '/chem-gia-tap-the',
  roastdrop: '/san-me-rang-moi',
  auction: '/dau-gia',
  suspended: '/ca-phe-treo',
  habit7: '/thu-thach-7-ngay',
  cupping: '/phong-thu-nem',
  poll: '/binh-chon-gu',
  lucky: '/chia-loc',
  recipes: '/cong-thuc',
  map: '/ban-do-roar',
  badges: '/huy-hieu',
  tarot: '/rut-que-ca-phe',
  group: '/mua-chung',
  passport: '/ho-chieu-ca-phe',
  restock: '/nhac-het-hat',
  referral: '/moi-ban',
  story: '/the-gu-story',
  wrapped: '/roar-wrapped',
};

const VALID_TABS = new Set<string>(Object.keys(TAB_CANONICAL_PATH));
const FEATURED_TABS: CommunityHubTab[] = ['feed', 'qa', 'events', 'reviews', 'members'];

type TabGroupKey = 'social' | 'events_reviews' | 'deals_arena' | 'challenges_tools';

interface CommunityPulsePayload {
  stats: {
    totalPosts: number;
    totalQa: number;
    totalEvents: number;
    totalRsvps: number;
    activeArenas: number;
    totalReviews: number;
  };
  items: Array<{
    id: string;
    type: string;
    textVi: string;
    textEn: string;
    link: string;
    createdAt: string;
  }>;
}

export const CommunityViralPage: React.FC<{ defaultTab?: CommunityHubTab }> = ({ defaultTab = 'feed' }) => {
  const { lang, t, localePath } = useI18n();
  const { setCustomBreadcrumb, showToast, apiFetch } = useStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [copiedLink, setCopiedLink] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pulse, setPulse] = useState<CommunityPulsePayload | null>(null);
  const [pulseIdx, setPulseIdx] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const resolveTab = (): CommunityHubTab => {
    const param = searchParams.get('tab');
    if (param && VALID_TABS.has(param)) {
      return param as CommunityHubTab;
    }
    if (searchParams.get('cardGift')) return 'blindbox';
    if (searchParams.get('squad')) return 'squad';
    if (searchParams.get('slash')) return 'slash';
    if (searchParams.get('m') || searchParams.get('match')) return 'match';
    if (searchParams.get('clan')) return 'clan';
    if (searchParams.get('fromOrder') || searchParams.get('envelope') || searchParams.get('e')) {
      return 'lucky';
    }
    if (searchParams.get('boost')) return 'referral';
    if (searchParams.get('room') || searchParams.get('gdata')) return 'group';
    if (searchParams.get('gu')) return 'story';
    return defaultTab;
  };

  const [activeTab, setActiveTab] = useState<CommunityHubTab>(resolveTab);

  useEffect(() => {
    setActiveTab(resolveTab());
  }, [searchParams, defaultTab]);

  const [hubPinnedIds, setHubPinnedIds] = useState<string[]>(() => loadHubPinnedIds());
  useEffect(() => subscribeHubPins(setHubPinnedIds), []);

  const COMMUNITY_TAB_PIN_ID: Partial<Record<CommunityHubTab, string>> = {
    feed: 'community_feed',
    group: 'community_group',
    recipes: 'community_recipes',
    qa: 'community_qa',
    events: 'community_events',
    reviews: 'community_reviews',
    habit7: 'community_habit7',
    passport: 'community_passport',
    story: 'community_story',
    wrapped: 'community_wrapped',
    roastdrop: 'community_roastdrop',
    tarot: 'community_tarot',
    restock: 'community_restock',
  };
  const activeCommunityPinId = COMMUNITY_TAB_PIN_ID[activeTab] || 'community_feed';
  const isCommunityTabPinned = hubPinnedIds.includes(activeCommunityPinId);

  const handleToggleCommunityPin = () => {
    const res = toggleHubPinById(activeCommunityPinId);
    if (res.limitReached) {
      showToast(
        t(
          `ROAR Hub đang ghim tối đa ${MAX_HUB_PINS} tiện ích — hãy đổi trong ROAR Hub trước nhé.`,
          `ROAR Hub already has ${MAX_HUB_PINS} pinned tools — swap one inside ROAR Hub first.`
        )
      );
      return;
    }
    showToast(
      res.added
        ? t('Đã ghim tiện ích Cộng đồng này vào hộp nổi ROAR Hub!', 'Pinned this Community tool to ROAR Hub!')
        : t('Đã bỏ ghim tiện ích này khỏi ROAR Hub.', 'Unpinned this tool from ROAR Hub.')
    );
  };

  const connectedUtilityLinks = useMemo(() => {
    if (activeTab === 'group' || activeTab === 'slash') {
      return [
        { labelVi: 'Chia Tiền Nhóm + VietQR', labelEn: 'Split Bill + VietQR', path: '/chia-tien-ca-phe-nhom' },
        { labelVi: 'Quay Món Cho Team', labelEn: 'Team Drink Picker', path: '/quay-mon-hom-nay' },
        { labelVi: 'Cổng User', labelEn: 'User Hub', path: '/cho-user' },
      ];
    }
    if (activeTab === 'restock' || activeTab === 'reviews' || activeTab === 'qa') {
      return [
        { labelVi: 'Tủ Hạt Tại Nhà & Degas', labelEn: 'Home Bean Vault', path: '/tu-hat-ca-phe-tai-nha' },
        { labelVi: 'Caffeine & Ngân Sách', labelEn: 'Caffeine & Budget', path: '/theo-doi-caffeine-ngan-sach' },
        { labelVi: 'Hóa Học Nước Pha', labelEn: 'Water Lab', path: '/nuoc-pha-che' },
      ];
    }
    if (activeTab === 'recipes' || activeTab === 'cupping') {
      return [
        { labelVi: 'Quy Đổi Công Thức Mẻ', labelEn: 'Batch Recipe Scaler', path: '/quy-doi-cong-thuc-me' },
        { labelVi: 'Sổ Dial-In Espresso', labelEn: 'Espresso Dial-In', path: '/so-dial-in-espresso' },
        { labelVi: 'Thẻ Gu Cá Nhân', labelEn: 'My Brew Card', path: '/the-gu-ca-phe-ca-nhan' },
      ];
    }
    return [
      { labelVi: 'Caffeine & Ngân Sách', labelEn: 'Caffeine & Budget', path: '/theo-doi-caffeine-ngan-sach' },
      { labelVi: 'ROAR Focus Café', labelEn: 'ROAR Focus Café', path: '/roar-focus-cafe' },
      { labelVi: 'Chia Tiền + VietQR', labelEn: 'Split Bill VietQR', path: '/chia-tien-ca-phe-nhom' },
      { labelVi: 'Quay Món Hôm Nay', labelEn: 'Drink Picker', path: '/quay-mon-hom-nay' },
    ];
  }, [activeTab]);

  useEffect(() => {
    apiFetch('/api/community/pulse')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.stats) setPulse(data);
      })
      .catch(() => {});
  }, [activeTab]);

  useEffect(() => {
    if (!pulse || pulse.items.length <= 1) return;
    const timer = window.setInterval(() => {
      setPulseIdx((prev) => (prev + 1) % pulse.items.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [pulse]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const tabs: Array<{ id: CommunityHubTab; vi: string; en: string; group: TabGroupKey; icon: React.ReactNode }> = [
    // Pillar 1: Bảng tin, Hỏi Đáp & Thành Viên
    { id: 'feed', vi: 'Khoe Ly Sáng', en: 'Brew Feed', group: 'social', icon: <Coffee className="w-3.5 h-3.5" /> },
    { id: 'qa', vi: 'Hỏi Chuyên Gia', en: 'Ask a Roaster', group: 'social', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    { id: 'members', vi: 'BXH Thành Viên', en: 'Top Members', group: 'social', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'cupping', vi: 'Phòng Thử Nếm', en: 'Cupping Radar', group: 'social', icon: <FlaskConical className="w-3.5 h-3.5" /> },
    { id: 'recipes', vi: 'Thi Công Thức', en: 'Recipe Contest', group: 'social', icon: <Flame className="w-3.5 h-3.5" /> },
    { id: 'suspended', vi: 'Cà Phê Treo', en: 'Suspended Cup', group: 'social', icon: <Gift className="w-3.5 h-3.5" /> },

    // Pillar 2: Sự Kiện, Ảnh Đánh Giá & Bản Đồ
    { id: 'events', vi: 'Sự Kiện & QR Vé', en: 'Events & RSVP', group: 'events_reviews', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'reviews', vi: 'Ảnh Đánh Giá', en: 'Photo Reviews', group: 'events_reviews', icon: <Camera className="w-3.5 h-3.5" /> },
    { id: 'map', vi: 'Bản Đồ VN', en: 'Vietnam Map', group: 'events_reviews', icon: <MapPin className="w-3.5 h-3.5" /> },
    { id: 'passport', vi: 'Hộ Chiếu 8 Vùng', en: 'Coffee Passport', group: 'events_reviews', icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'story', vi: 'Thẻ Story 9:16', en: '9:16 Story', group: 'events_reviews', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'wrapped', vi: 'ROAR Wrapped 9:16', en: 'ROAR Wrapped', group: 'events_reviews', icon: <Award className="w-3.5 h-3.5" /> },

    // Pillar 3: Săn Deal, Đấu Giá & Đấu Trường
    { id: 'roastdrop', vi: 'Săn Mẻ Rang Mới', en: 'Live Roast Drop', group: 'deals_arena', icon: <Flame className="w-3.5 h-3.5" /> },
    { id: 'auction', vi: 'Đấu Giá Live', en: 'Live Auction', group: 'deals_arena', icon: <Gavel className="w-3.5 h-3.5" /> },
    { id: 'slash', vi: 'Chém Giá Tập Thể', en: 'Group Slash', group: 'deals_arena', icon: <Scissors className="w-3.5 h-3.5" /> },
    { id: 'group', vi: 'Đơn Nhóm Live', en: 'Group Order', group: 'deals_arena', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'tournament', vi: 'Giải Đấu Tuần', en: 'Weekly Tourney', group: 'deals_arena', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'clan', vi: 'Đại Chiến 8 Bộ Lạc', en: '8 Clan War', group: 'deals_arena', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'match', vi: 'Hợp Gu 2 Người', en: 'Coffee Match', group: 'deals_arena', icon: <HeartHandshake className="w-3.5 h-3.5" /> },

    // Pillar 4: Thử Thách, Quà Tặng & Tiện Ích
    { id: 'poll', vi: 'Bình Chọn Gu', en: 'Daily Poll', group: 'challenges_tools', icon: <Flame className="w-3.5 h-3.5" /> },
    { id: 'tarot', vi: 'Rút Quẻ Cà Phê', en: 'Coffee Tarot', group: 'challenges_tools', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'blindbox', vi: 'Hộp Mù 8 Linh Vật', en: 'Mascot Blind-Box', group: 'challenges_tools', icon: <PackageOpen className="w-3.5 h-3.5" /> },
    { id: 'squad', vi: 'Tổ Đội 7 Ngày', en: 'Squad Streak', group: 'challenges_tools', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'habit7', vi: 'Thử Thách 7 Ngày', en: '7-Day Habit', group: 'challenges_tools', icon: <CalendarCheck2 className="w-3.5 h-3.5" /> },
    { id: 'lucky', vi: 'Bao Lì Xì', en: 'Lucky Envelope', group: 'challenges_tools', icon: <Gift className="w-3.5 h-3.5" /> },
    { id: 'badges', vi: '8 Huy Hiệu', en: '8 Badges', group: 'challenges_tools', icon: <Award className="w-3.5 h-3.5" /> },
    { id: 'referral', vi: 'Mời Bạn', en: 'Referral', group: 'challenges_tools', icon: <Gift className="w-3.5 h-3.5" /> },
    { id: 'restock', vi: 'Nhắc Hết Hạt & SN', en: 'Restock & B-Day', group: 'challenges_tools', icon: <Bell className="w-3.5 h-3.5" /> },
  ];

  const tabGroups: Array<{ key: TabGroupKey; vi: string; en: string }> = [
    { key: 'social', vi: '01. Bảng Tin & Hỏi Đáp', en: '01. Feed & Ask a Roaster' },
    { key: 'events_reviews', vi: '02. Sự Kiện & Ảnh Đánh Giá', en: '02. Events & Photo Reviews' },
    { key: 'deals_arena', vi: '03. Săn Deal & Đấu Trường', en: '03. Group Deals & Arena' },
    { key: 'challenges_tools', vi: '04. Thử Thách & Quà Tặng', en: '04. Challenges & Perks' },
  ];

  const activeTabMeta = useMemo(
    () => tabs.find((item) => item.id === activeTab) || tabs[0],
    [activeTab]
  );

  const quickTabs = useMemo(() => {
    const base = FEATURED_TABS.map((id) => tabs.find((item) => item.id === id)!).filter(Boolean);
    if (!FEATURED_TABS.includes(activeTab)) {
      return [...base, activeTabMeta];
    }
    return base;
  }, [activeTab, activeTabMeta]);

  useEffect(() => {
    setCustomBreadcrumb([
      { labelVi: 'Cộng Đồng ROAR', labelEn: 'ROAR Community', to: '/community' },
      ...(activeTab !== 'feed'
        ? [{ labelVi: activeTabMeta.vi, labelEn: activeTabMeta.en }]
        : []),
    ]);
    return () => setCustomBreadcrumb(null);
  }, [setCustomBreadcrumb, activeTab, activeTabMeta]);

  const switchTab = (next: CommunityHubTab) => {
    setActiveTab(next);
    setMenuOpen(false);
    const targetPath = localePath(TAB_CANONICAL_PATH[next]);
    navigate(targetPath, { replace: false });
  };

  const currentShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath(TAB_CANONICAL_PATH[activeTab])}`;
  }, [activeTab, localePath]);

  const currentPulseItem = pulse && pulse.items.length > 0 ? pulse.items[pulseIdx % pulse.items.length] : null;

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Editorial Header */}
      <header className="space-y-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('ROAR COFFEE® · Cộng đồng Barista, Hỏi Đáp & Sự kiện', 'ROAR COFFEE® · Barista Community, Q&A & Events')}
          </p>
          <div className="flex items-center gap-2">
            <Link
              to={localePath('/cafe-arena')}
              className="px-2.5 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{t('Đấu Trường Quán Live', 'Live Café Arena')}</span>
            </Link>
            <button
              type="button"
              onClick={async () => {
                await copyShareText(currentShareUrl);
                setCopiedLink(true);
                showToast(
                  t(
                    `Đã sao chép đường dẫn riêng: ${TAB_CANONICAL_PATH[activeTab]}`,
                    `Copied shareable URL: ${TAB_CANONICAL_PATH[activeTab]}`
                  )
                );
                window.setTimeout(() => setCopiedLink(false), 2200);
              }}
              title={currentShareUrl}
              className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />}
              <span>{copiedLink ? t('Đã chép link!', 'Copied!') : t('Chép link', 'Copy Link')}</span>
            </button>
          </div>
        </div>

        <div className="space-y-1 max-w-3xl">
          <h1 className="text-lg sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance leading-snug">
            {t('Cộng Đồng Yêu Cà Phê & Trải Nghiệm ROAR', 'ROAR Coffee Community & Ritual Hub')}
          </h1>
          <p className="hidden sm:block text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Khoe ly cà phê sáng mua nhanh đúng công thức, hỏi đáp trực tiếp cùng Chuyên gia Rang, đăng ký sự kiện Cupping lấy vé QR và theo dõi các Barista nổi bật.',
              'Share shoppable morning brews, ask ROAR Head Roasters directly, RSVP for cupping events with QR passes, and follow inspiring home baristas.'
            )}
          </p>
        </div>

        {/* Live Community Pulse Strip (Real DB stats + latest activity) */}
        {pulse && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#131F19] border border-[#202020]/8 dark:border-white/10 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              {currentPulseItem ? (
                <Link
                  to={localePath(currentPulseItem.link)}
                  className="text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:text-[#00552B] dark:hover:text-[#C6A667] truncate font-medium"
                >
                  {lang === 'en' ? currentPulseItem.textEn : currentPulseItem.textVi}
                </Link>
              ) : (
                <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t('Nhịp sống cộng đồng ROAR đang hoạt động', 'ROAR Community is active')}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 shrink-0 tabular-nums">
              <span>{pulse.stats.totalPosts} {t('bài pha', 'brews')}</span>
              <span aria-hidden="true">·</span>
              <span>{pulse.stats.totalQa} Q&A</span>
              <span aria-hidden="true">·</span>
              <span>{pulse.stats.totalReviews} {t('đánh giá', 'reviews')}</span>
              <span aria-hidden="true">·</span>
              <span>{pulse.stats.totalEvents} {t('sự kiện', 'events')}</span>
            </div>
          </div>
        )}

        {/* Compact Single-Row Navigation (Desktop & Mobile) */}
        <div ref={menuRef} className="relative">
          <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#16221C] p-1.5 rounded-xl border border-[#202020]/10 dark:border-white/10">
            {/* Mobile: Compact Active Tab Display */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold inline-flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                {activeTabMeta.icon}
                <span className="truncate">{t(activeTabMeta.vi, activeTabMeta.en)}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/85 shrink-0">
                <span>{t(`Đổi mục (${tabs.length})`, `Switch (${tabs.length})`)}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>

            {/* Desktop: 5 Core Pillar Quick Tabs (+ active tab if outside featured) */}
            <div className="hidden md:flex flex-wrap items-center gap-1">
              {quickTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-[#00552B] text-white'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                  }`}
                >
                  {tab.icon}
                  <span>{t(tab.vi, tab.en)}</span>
                </button>
              ))}
            </div>

            {/* Desktop: Compact Categorized All-Tabs Trigger */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                menuOpen
                  ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667]'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{t(`Tất cả (${tabs.length})`, `All (${tabs.length})`)}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Categorized 4-Pillar Popover Directory */}
          {menuOpen && (
            <>
              <div
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
                className="fixed inset-0 bg-black/45 backdrop-blur-[1px] z-[70] md:hidden"
              />
              <div className="fixed inset-x-2.5 top-1/2 -translate-y-1/2 z-[75] max-h-[88dvh] overflow-y-auto md:overflow-visible md:max-h-none md:translate-y-0 md:top-auto md:inset-x-0 md:absolute md:mt-2 md:z-30 bg-white dark:bg-[#131F19] rounded-2xl border border-[#202020]/12 dark:border-white/15 shadow-2xl p-3 sm:p-4 md:p-5">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#202020]/10 dark:border-white/10 md:hidden">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>{t(`Chuyên mục Cộng Đồng (${tabs.length})`, `Community Hub (${tabs.length})`)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label={t('Đóng menu', 'Close menu')}
                    className="w-6 h-6 rounded-lg bg-[#F8F5EF] dark:bg-white/10 text-[#202020] dark:text-[#F1EFEA] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                  {tabGroups.map((group) => {
                    const groupItems = tabs.filter((item) => item.group === group.key);
                    return (
                      <div key={group.key} className="space-y-1 md:space-y-1.5">
                        <p className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] px-1 md:px-2">
                          {t(group.vi, group.en)}
                        </p>
                        <div className="grid grid-cols-2 gap-1 md:grid-cols-1 md:gap-0.5">
                          {groupItems.map((tab) => {
                            const isActive = activeTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => switchTab(tab.id)}
                                className={`w-full px-2 py-1.5 md:px-2.5 md:py-2 rounded-lg text-[11px] md:text-xs font-semibold flex items-center justify-between gap-1 md:gap-2 text-left transition-colors cursor-pointer ${
                                  isActive
                                    ? 'bg-[#00552B] text-white'
                                    : 'bg-[#F8F5EF]/75 dark:bg-white/[0.04] md:bg-transparent md:dark:bg-transparent text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:bg-[#F8F5EF] dark:hover:bg-white/10'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5 md:gap-2 min-w-0">
                                  <span className="shrink-0">{tab.icon}</span>
                                  <span className="truncate">{t(tab.vi, tab.en)}</span>
                                </span>
                                {isActive && <Check className="w-3 h-3 md:w-3.5 md:h-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Two-way Bridge: Connect Community Tab with Daily/F&B Utilities + Pin to ROAR Hub */}
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#00552B]/15 dark:border-[#C6A667]/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] mr-1">
            <Sparkles className="w-3.5 h-3.5" />
            {t('Tiện ích liên kết:', 'Linked Utilities:')}
          </span>
          {connectedUtilityLinks.map((lnk) => (
            <Link
              key={lnk.path}
              to={localePath(lnk.path)}
              className="px-2.5 py-1 rounded-lg bg-[#F8F5EF] dark:bg-white/6 hover:bg-[#00552B]/10 dark:hover:bg-[#C6A667]/15 border border-[#202020]/10 dark:border-white/10 text-[11.5px] font-semibold text-[#202020] dark:text-[#F1EFEA] transition-colors"
            >
              {t(lnk.labelVi, lnk.labelEn)} →
            </Link>
          ))}
        </div>

        <button
          type="button"
          onClick={handleToggleCommunityPin}
          className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
            isCommunityTabPinned
              ? 'bg-[#00552B] text-white border-[#00552B]'
              : 'bg-[#F8F5EF] dark:bg-white/6 text-[#202020] dark:text-[#F1EFEA] border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
          }`}
        >
          {isCommunityTabPinned ? (
            <PinOff className="w-3.5 h-3.5 text-[#E6CB8A]" />
          ) : (
            <Pin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
          )}
          {isCommunityTabPinned
            ? t('Đã ghim ROAR Hub', 'Pinned in ROAR Hub')
            : t('Ghim vào ROAR Hub', 'Pin to ROAR Hub')}
        </button>
      </div>

      {/* Active Feature Panel */}
      <Suspense
        fallback={
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-2">
            <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#00552B] dark:border-[#C6A667] border-t-transparent animate-spin" />
            <p className="text-xs font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t('Đang tải không gian tương tác ROAR...', 'Loading ROAR interactive module...')}
            </p>
          </div>
        }
      >
        {activeTab === 'feed' && (
          <div className="space-y-6">
            <RoarLiveEngagementHub />
            <DailyCoffeePollCard compact />
            <BrewCommunityFeed />
          </div>
        )}
        {activeTab === 'qa' && <RoarQaHub />}
        {activeTab === 'events' && <CommunityEventsHub />}
        {activeTab === 'reviews' && <VerifiedPhotoReviewWall />}
        {activeTab === 'members' && <CommunityLeaderboardPanel />}
        {activeTab === 'tournament' && <WeeklyTournamentHub />}
        {activeTab === 'blindbox' && <MascotBlindBoxAlbum />}
        {activeTab === 'squad' && <SquadStreakHub />}
        {activeTab === 'slash' && <GroupSlashHub />}
        {activeTab === 'roastdrop' && <LiveRoastDropHub />}
        {activeTab === 'auction' && <LiveAuctionSection />}
        {activeTab === 'match' && <CoffeeSoulmateMatch />}
        {activeTab === 'clan' && <MascotClanWarHub />}
        {activeTab === 'suspended' && <SuspendedCoffeeWall />}
        {activeTab === 'habit7' && <SevenDayHabitChallenge />}
        {activeTab === 'cupping' && <CommunityCuppingRoom />}
        {activeTab === 'poll' && <DailyCoffeePollCard />}
        {activeTab === 'lucky' && <LuckyEnvelopeHub />}
        {activeTab === 'recipes' && <RecipeContestHub />}
        {activeTab === 'map' && <VietnamCheckinMapHub />}
        {activeTab === 'badges' && (
          <div className="space-y-6">
            <AchievementsFramesHub />
            <MascotBadgeVault />
          </div>
        )}
        {activeTab === 'tarot' && <CoffeeTarotOracle />}
        {activeTab === 'group' && <GroupOrderHub />}
        {activeTab === 'passport' && <CoffeePassportStudio />}
        {activeTab === 'restock' && <SmartRestockBirthdayHub />}
        {activeTab === 'referral' && (
          <div className="space-y-6">
            <ReferralMilestoneBar />
            <ReferralMilestonePanel />
          </div>
        )}
        {activeTab === 'story' && (
          <StoryCardGenerator
            mode="inline"
            initialArchetypeSlug={searchParams.get('gu') || 'tiger'}
          />
        )}
        {activeTab === 'wrapped' && <RoarWrappedStudio />}
      </Suspense>

      {/* Community Same-Category & Cross-Category Interlinks + Utilities */}
      <EcosystemInterlinkHub context="community" currentId={activeTab} />
    </div>
  );
};
