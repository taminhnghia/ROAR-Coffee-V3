import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Check,
  Coffee,
  Compass,
  Flame,
  FlaskConical,
  Gamepad2,
  Gift,
  HeartHandshake,
  MapPin,
  Share2,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';

interface InterlinkItem {
  id: string;
  to: string;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  icon: React.ReactNode;
}

const COMMUNITY_LINKS: InterlinkItem[] = [
  {
    id: 'clan',
    to: '/dai-chien-bo-lac',
    labelVi: 'Đại Chiến 8 Bộ Lạc',
    labelEn: '8 Mascot Clan War',
    descVi: 'Tiếp sức hàng ngày & đua Top 8 mở mã giảm 12%',
    descEn: 'Rally daily points & unlock a 12% champion code',
    icon: <Trophy className="w-4 h-4" />,
  },
  {
    id: 'cupping',
    to: '/phong-thu-nem',
    labelVi: 'Phòng Thử Nếm Radar',
    labelEn: 'Cupping Radar Lab',
    descVi: 'Chấm điểm 5 trục hương vị & chia sẻ tasting notes',
    descEn: 'Rate 5 sensory axes & share cupping notes',
    icon: <FlaskConical className="w-4 h-4" />,
  },
  {
    id: 'match',
    to: '/hop-gu-ca-phe',
    labelVi: 'Đo Độ Hợp Gu 2 Người',
    labelEn: 'Coffee Soulmate Match',
    descVi: 'So sánh gu cà phê cùng bạn bè & đồng nghiệp',
    descEn: 'Compare coffee taste compatibility with friends',
    icon: <HeartHandshake className="w-4 h-4" />,
  },
  {
    id: 'badges',
    to: '/huy-hieu',
    labelVi: 'Kho 8 Huy Hiệu Linh Vật',
    labelEn: '8 Mascot Badge Vault',
    descVi: 'Mở khung Avatar & tải Thẻ Danh Hiệu PNG',
    descEn: 'Unlock avatar crests & download Collector PNG',
    icon: <Award className="w-4 h-4" />,
  },
  {
    id: 'passport',
    to: '/ho-chieu-ca-phe',
    labelVi: 'Hộ Chiếu 8 Vùng Cà Phê',
    labelEn: '8-Region Coffee Passport',
    descVi: 'Sưu tầm mộc 8 thủ phủ cà phê Việt Nam',
    descEn: 'Collect stamps across 8 Vietnamese coffee regions',
    icon: <Compass className="w-4 h-4" />,
  },
  {
    id: 'tarot',
    to: '/rut-que-ca-phe',
    labelVi: 'Rút Quẻ Cà Phê Đầu Ngày',
    labelEn: 'Daily Coffee Oracle',
    descVi: 'Gieo quẻ 8 Linh Vật gợi ý tách cà phê hôm nay',
    descEn: 'Draw a daily archetype card & brew suggestion',
    icon: <Wand2 className="w-4 h-4" />,
  },
  {
    id: 'map',
    to: '/ban-do-roar',
    labelVi: 'Bản Đồ Check-in VN',
    labelEn: 'Vietnam Check-in Map',
    descVi: 'Ghim ly cà phê sáng cùng cộng đồng 63 tỉnh thành',
    descEn: 'Pin your morning cup on the Vietnam community map',
    icon: <MapPin className="w-4 h-4" />,
  },
  {
    id: 'recipes',
    to: '/cong-thuc',
    labelVi: 'Cuộc Thi Công Thức Tuần',
    labelEn: 'Weekly Brew Contest',
    descVi: 'Chia sẻ & bình chọn công thức pha chế sáng tạo',
    descEn: 'Submit & vote on signature brewing recipes',
    icon: <Flame className="w-4 h-4" />,
  },
];

const EXPLORE_LINKS: InterlinkItem[] = [
  {
    id: 'personalities',
    to: '/personalities',
    labelVi: '8 Linh Vật Bản Sắc ROAR',
    labelEn: '8 ROAR Personalities',
    descVi: 'Sử thi 4 chương từ Hổ, Sư Tử đến Báo Đen & Rồng',
    descEn: '4-chapter chronicles from Tiger to Panther & Dragon',
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: 'play',
    to: '/play',
    labelVi: `Đấu Trường ${TOTAL_GAMES_COUNT} Games Săn Quà`,
    labelEn: `${TOTAL_GAMES_COUNT}-Game Arcade Hub`,
    descVi: 'Bida 8 Bi, Rồng Phá Thành, Cờ Vua, Xếp Gạch & nhận quà thật',
    descEn: 'Royal Billiards, Slingshot, Chess, Tetrix & real rewards',
    icon: <Gamepad2 className="w-4 h-4" />,
  },
  {
    id: 'prices',
    to: '/market-prices',
    labelVi: 'Giá Cà Phê Live & Biểu Đồ',
    labelEn: 'Live Coffee Prices & Charts',
    descVi: 'Cập nhật ROBCOFFEE, USCOFFEE & giá nội địa hàng ngày',
    descEn: 'Live ROBCOFFEE, USCOFFEE & daily highland prices',
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    id: 'journal',
    to: '/journal',
    labelVi: 'Tạp Chí Tri Thức B001–B050',
    labelEn: 'ROAR Journal B001–B050',
    descVi: '50 chuyên khảo từ thổ nhưỡng, sơ chế đến nghệ thuật rang',
    descEn: '50 chapters on terroir, processing & roast chemistry',
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    id: 'brew-guide',
    to: '/brewing-handbook',
    labelVi: 'Cẩm Nang Pha Chế Chuẩn Barista',
    labelEn: 'Barista Brew Guide',
    descVi: 'Tỷ lệ vàng Phin, Espresso 9-bar, Pour-Over & Cold Brew',
    descEn: 'Precision Phin, 9-bar Espresso, Pour-Over & Cold Brew',
    icon: <Coffee className="w-4 h-4" />,
  },
  {
    id: 'lab',
    to: '/coffee-lab',
    labelVi: 'ROAR Coffee Lab · 7 Công Cụ',
    labelEn: 'ROAR Coffee Lab · 7 Tools',
    descVi: 'Tự phối hạt, Bác sĩ pha chế, Lịch Caffeine & Bánh xe vị',
    descEn: 'Custom Blend, Brew Troubleshooter, Caffeine & Flavor Wheel',
    icon: <FlaskConical className="w-4 h-4" />,
  },
  {
    id: 'origins',
    to: '/origins',
    labelVi: 'Bản Đồ Vùng Nguyên Liệu VN',
    labelEn: 'Vietnamese Origin Corridors',
    descVi: 'Truy xuất vùng trồng Đắk Lắk, Cầu Đất, Sơn La, Quảng Trị',
    descEn: 'Explore Dak Lak, Cau Dat, Son La & Quang Tri terroirs',
    icon: <MapPin className="w-4 h-4" />,
  },
];

const CROSS_CATEGORY_LINKS: InterlinkItem[] = [
  {
    id: 'shop-roasted',
    to: '/coffee/roasted',
    labelVi: '8 Dòng Rang Xay Linh Vật',
    labelEn: '8 Mascot Roasted Blends',
    descVi: '100% rang mộc nguyên bản · Đủ Hổ, Sư Tử, Sói, Cú, Báo & Rồng',
    descEn: '100% pure roasts across all 8 ROAR Mascots',
    icon: <ShoppingBag className="w-4 h-4" />,
  },
  {
    id: 'shop-gifts',
    to: '/hop-qua-tang',
    labelVi: 'Thiết Kế Hộp Quà & Doanh Nghiệp',
    labelEn: 'Custom Luxury Gift Box',
    descVi: 'Hộp quà Song Đỉnh Báo Đen – Rồng Thăng Long sang trọng',
    descEn: 'Sovereign Black Panther & Imperial Dragon gift sets',
    icon: <Gift className="w-4 h-4" />,
  },
  {
    id: 'community-hub',
    to: '/community',
    labelVi: 'Cộng Đồng & 17 Tiện Ích ROAR',
    labelEn: 'Community & 17 Rituals',
    descVi: 'Khoe ly sáng, Đại Chiến 8 Bộ Lạc, Cà Phê Treo & Đơn Nhóm',
    descEn: 'Brew Feed, 8-Clan War, Suspended Cup & Group Orders',
    icon: <Trophy className="w-4 h-4" />,
  },
  {
    id: 'play-hub',
    to: '/play',
    labelVi: `Chơi ${TOTAL_GAMES_COUNT} Games Nhận Voucher`,
    labelEn: `Play ${TOTAL_GAMES_COUNT} Reward Games`,
    descVi: 'Vòng quay, Bida 8 Bi, Cờ Vua, Solitaire săn điểm đổi hạt',
    descEn: 'Billiards, Chess, Solitaire & Wheel for coffee perks',
    icon: <Gamepad2 className="w-4 h-4" />,
  },
];

type BrewerPreset = 'phin' | 'pourover' | 'espresso' | 'coldbrew';
const BREWER_SPECS: Record<
  BrewerPreset,
  { nameVi: string; nameEn: string; ratio: number; temp: string; timeVi: string; timeEn: string; cafPerGram: number; mascotSlug: string; mascotVi: string; mascotEn: string }
> = {
  phin: {
    nameVi: 'Phin Việt',
    nameEn: 'VN Phin',
    ratio: 4.5,
    temp: '92–94°C',
    timeVi: '4–5 phút',
    timeEn: '4–5 min',
    cafPerGram: 12.5,
    mascotSlug: 'tiger',
    mascotVi: 'Hổ · Đậm Bản Lĩnh',
    mascotEn: 'Tiger · Bold Strength',
  },
  pourover: {
    nameVi: 'Pour-Over V60',
    nameEn: 'Pour-Over V60',
    ratio: 15,
    temp: '91–93°C',
    timeVi: '2m45 – 3m15',
    timeEn: '2m45 – 3m15',
    cafPerGram: 9.2,
    mascotSlug: 'eagle',
    mascotVi: 'Đại Bàng · Thanh Cao',
    mascotEn: 'Eagle · High Clarity',
  },
  espresso: {
    nameVi: 'Espresso 9-Bar',
    nameEn: 'Espresso 9-Bar',
    ratio: 2.1,
    temp: '93°C',
    timeVi: '27–30 giây',
    timeEn: '27–30 sec',
    cafPerGram: 11.4,
    mascotSlug: 'dragon',
    mascotVi: 'Rồng · Hào Khí Đậm Sâu',
    mascotEn: 'Dragon · Imperial Depth',
  },
  coldbrew: {
    nameVi: 'Cold Brew 14h',
    nameEn: 'Cold Brew 14h',
    ratio: 10,
    temp: '4–8°C',
    timeVi: '14–16 giờ',
    timeEn: '14–16 hrs',
    cafPerGram: 10.6,
    mascotSlug: 'owl',
    mascotVi: 'Cú · Mượt Mà Tỉnh Thức',
    mascotEn: 'Owl · Midnight Smooth',
  },
};

const MOOD_ORACLE = [
  {
    key: 'power',
    labelVi: 'Bứt tốc deadline',
    labelEn: 'Deep Power',
    slug: 'tiger',
    mascotVi: 'Hổ — Tiger Bold',
    mascotEn: 'Tiger — Bold Strength',
    noteVi: 'Robusta Cư M’gar đậm đà, bùng tỉnh táo bền bỉ.',
    noteEn: 'Bold Cu M’gar Robusta for relentless focus.',
  },
  {
    key: 'clarity',
    labelVi: 'Sáng tạo & thanh thoát',
    labelEn: 'Creative Flow',
    slug: 'eagle',
    mascotVi: 'Đại Bàng — Eagle Clarity',
    mascotEn: 'Eagle — Highland Clarity',
    noteVi: 'Arabica Cầu Đất hương hoa cam, hậu vị ngọt sạch.',
    noteEn: 'Cau Dat Arabica with citrus bloom & crisp sweetness.',
  },
  {
    key: 'night',
    labelVi: 'Tập trung đêm muộn',
    labelEn: 'Night Owl Focus',
    slug: 'owl',
    mascotVi: 'Cú — Owl Wisdom',
    mascotEn: 'Owl — Midnight Wisdom',
    noteVi: 'Ủ lạnh êm mượt, thơm hạt phỉ & cacao, không gắt.',
    noteEn: 'Velvety smooth hazelnut & cocoa with clean calm energy.',
  },
  {
    key: 'sovereign',
    labelVi: 'Thưởng lãm đỉnh cao',
    labelEn: 'Sovereign Luxury',
    slug: 'dragon',
    mascotVi: 'Rồng Thăng Long — Imperial',
    mascotEn: 'Imperial Dragon Reserve',
    noteVi: 'Song đỉnh di sản Việt, hậu ngọt dài và khí phách vương giả.',
    noteEn: 'Sovereign Vietnamese heritage roast with royal finish.',
  },
];

interface EcosystemInterlinkHubProps {
  context: 'community' | 'explore';
  currentId?: string;
}

export const EcosystemInterlinkHub: React.FC<EcosystemInterlinkHubProps> = ({ context, currentId }) => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();
  const isVi = lang === 'vi';

  const [utilTab, setUtilTab] = useState<'brew' | 'mood'>('brew');
  const [brewer, setBrewer] = useState<BrewerPreset>('phin');
  const [grams, setGrams] = useState<number>(20);
  const [moodIdx, setMoodIdx] = useState<number>(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const sameCategoryItems = useMemo(() => {
    const source = context === 'community' ? COMMUNITY_LINKS : EXPLORE_LINKS;
    return source.filter((item) => item.id !== currentId).slice(0, 6);
  }, [context, currentId]);

  const crossCategoryItems = useMemo(() => {
    return CROSS_CATEGORY_LINKS.filter((item) => {
      if (context === 'community' && item.id === 'community-hub') return false;
      if (currentId === 'play' && item.id === 'play-hub') return false;
      return true;
    }).slice(0, 3);
  }, [context, currentId]);

  const spec = BREWER_SPECS[brewer];
  const waterMl = Math.round(grams * spec.ratio);
  const estCaffeine = Math.round(grams * spec.cafPerGram);
  const activeMood = MOOD_ORACLE[moodIdx];

  return (
    <section className="mt-6 sm:mt-10 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF7F2] dark:bg-[#111B16] p-3.5 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-3 sm:pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {context === 'community'
              ? t('Hệ Sinh Thái Cộng Đồng & Tiện Ích ROAR', 'ROAR Community Interlinks & Utilities')
              : t('Khám Phá Liên Kết & Tiện Ích Nhanh ROAR', 'ROAR Discovery Interlinks & Quick Tools')}
          </p>
          <h2 className="mt-0.5 text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Tiếp tục hành trình trải nghiệm cùng ROAR COFFEE®', 'Continue Exploring the ROAR COFFEE® Ecosystem')}
          </h2>
        </div>

        <button
          type="button"
          onClick={async () => {
            if (typeof window !== 'undefined') {
              await copyShareText(window.location.href);
              setCopiedUrl(true);
              showToast(t('Đã sao chép đường dẫn trang để chia sẻ!', 'Copied page link to share!'));
              window.setTimeout(() => setCopiedUrl(false), 2000);
            }
          }}
          className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#17241D] hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 text-[#202020] dark:text-[#F1EFEA] cursor-pointer whitespace-nowrap shrink-0"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />}
          <span>{copiedUrl ? t('Đã chép link', 'Copied') : t('Chia sẻ trang này', 'Share Page')}</span>
        </button>
      </div>

      {/* Main Grid: Same-Category Interlinks + Interactive Utility Dock */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Same-Category Interlinks (6 compact cards) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {context === 'community'
                ? t('Cùng danh mục Cộng Đồng', 'More in Community')
                : t('Cùng danh mục Khám Phá', 'More to Explore')}
            </h3>
            <Link
              to={localePath(context === 'community' ? '/community' : '/personalities')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
            >
              {t('Xem tất cả →', 'View all →')}
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {sameCategoryItems.map((item) => (
              <Link
                key={item.id}
                to={localePath(item.to)}
                className="group rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-3 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors flex items-start gap-2.5"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667]">
                  {item.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs sm:text-[13px] font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] truncate">
                      {isVi ? item.labelVi : item.labelEn}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#202020]/35 dark:text-white/35 group-hover:translate-x-0.5 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-transform" />
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-1">
                    {isVi ? item.descVi : item.descEn}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Right: Integrated Quick Coffee Utilities */}
        <div className="lg:col-span-5 rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/25 bg-white dark:bg-[#16221C] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" />
              {t('Tiện Ích Cà Phê Tích Hợp', 'Quick Coffee Utilities')}
            </span>
            <div className="inline-flex rounded-lg border border-[#202020]/10 dark:border-white/10 p-0.5 bg-[#F8F5EF] dark:bg-[#0D1611]">
              <button
                type="button"
                onClick={() => setUtilTab('brew')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  utilTab === 'brew'
                    ? 'bg-[#00552B] text-white'
                    : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                }`}
              >
                {t('Tỷ Lệ Pha', 'Brew Ratio')}
              </button>
              <button
                type="button"
                onClick={() => setUtilTab('mood')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  utilTab === 'mood'
                    ? 'bg-[#00552B] text-white'
                    : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                }`}
              >
                {t('Chọn Gu Nhanh', 'Quick Gu')}
              </button>
            </div>
          </div>

          {utilTab === 'brew' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {(Object.keys(BREWER_SPECS) as BrewerPreset[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBrewer(k)}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                      brewer === k
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1612] text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    {isVi ? BREWER_SPECS[k].nameVi : BREWER_SPECS[k].nameEn}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 whitespace-nowrap">
                  {t('Lượng cà phê:', 'Coffee dose:')} <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{grams}g</strong>
                </label>
                <input
                  type="range"
                  min={12}
                  max={45}
                  step={1}
                  value={grams}
                  onChange={(e) => setGrams(Number(e.target.value))}
                  className="flex-1 accent-[#00552B] dark:accent-[#C6A667]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1612] p-2.5 text-center border border-[#202020]/8 dark:border-white/8">
                <div>
                  <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Nước chuẩn', 'Water')}</div>
                  <div className="font-mono text-sm font-black text-[#00552B] dark:text-[#C6A667] tabular-nums">{waterMl} ml</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Nhiệt / Thời gian', 'Temp / Time')}</div>
                  <div className="font-mono text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">{spec.temp}</div>
                  <div className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{isVi ? spec.timeVi : spec.timeEn}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">Caffeine</div>
                  <div className="font-mono text-sm font-black text-[#202020] dark:text-[#F1EFEA] tabular-nums">~{estCaffeine}mg</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t('Hạt hợp nhất:', 'Best match:')} <strong className="text-[#00552B] dark:text-[#C6A667]">{isVi ? spec.mascotVi : spec.mascotEn}</strong>
                </span>
                <Link
                  to={localePath(`/personalities/${spec.mascotSlug}`)}
                  className="font-bold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                >
                  {t('Xem hồ sơ →', 'View profile →')}
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                {MOOD_ORACLE.map((m, idx) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMoodIdx(idx)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border text-left transition cursor-pointer ${
                      moodIdx === idx
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1612] text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    {isVi ? m.labelVi : m.labelEn}
                  </button>
                ))}
              </div>
              <div className="rounded-lg bg-[#003D25] text-[#F8F5EF] p-3 space-y-1">
                <p className="text-xs font-bold text-[#E2C175]">
                  {isVi ? activeMood.mascotVi : activeMood.mascotEn}
                </p>
                <p className="text-[11px] text-white/85 leading-relaxed">
                  {isVi ? activeMood.noteVi : activeMood.noteEn}
                </p>
                <div className="pt-1 flex items-center gap-3">
                  <Link
                    to={localePath(`/personalities/${activeMood.slug}`)}
                    className="text-[11px] font-bold text-[#E2C175] hover:underline"
                  >
                    {t('Đọc sử thi Linh Vật →', 'Read Chronicle →')}
                  </Link>
                  <Link
                    to={localePath('/coffee/roasted')}
                    className="text-[11px] font-semibold text-white/85 hover:underline"
                  >
                    {t('Đặt hạt rang mộc →', 'Shop Roast →')}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cross-Category Bridges Row */}
      <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70">
          {t('Gợi ý chéo từ danh mục khác của ROAR COFFEE®', 'Cross-Category ROAR Highlights')}
        </h3>
        <div className="grid sm:grid-cols-3 gap-2.5">
          {crossCategoryItems.map((item) => (
            <Link
              key={item.id}
              to={localePath(item.to)}
              className="group rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] px-3.5 py-3 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667]">
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]">
                    {isVi ? item.labelVi : item.labelEn}
                  </p>
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                    {isVi ? item.descVi : item.descEn}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#00552B] dark:text-[#C6A667] group-hover:translate-x-0.5 transition-transform" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
