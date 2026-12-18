import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Anchor,
  ArrowRight,
  Award,
  Box,
  Brain,
  Camera,
  Candy,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Compass,
  Copy,
  CupSoda,
  Disc3,
  Droplets,
  Eye,
  Flame,
  Gamepad2,
  Gift,
  Globe2,
  Grid3X3,
  HelpCircle,
  Layers,
  LayoutGrid,
  Navigation,
  PackageCheck,
  PackageOpen,
  Palette,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  ScrollText,
  Shield,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sprout,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  Type,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { QuickReorderRefillBar } from '../components/QuickReorderRefillBar';
import {
  DEFAULT_GAME_CONFIGS,
  GAME_CATEGORIES,
  GAME_CATEGORY_MAP,
  GAME_URL_SLUGS,
  type GameCategoryKey,
  type GameConfigRecord,
  type GameKey,
} from '../lib/gamesCatalog';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { LazyViewportSection } from '../components/LazyViewportSection';
import { MediaImage } from '../components/MediaImage';
import { ProductQuickViewModal } from '../components/ProductQuickViewModal';
import { SEO_LANDING_HUBS } from '../lib/seoLandingCatalog';
import { ScrollReveal } from '../components/ScrollReveal';
import { lazyNamedWithRetry } from '../lib/lazyWithRetry';

const DailyChillRitualBar = lazyNamedWithRetry(() => import('../components/DailyChillRitualBar'), 'DailyChillRitualBar');
const DailyCoffeePollCard = lazyNamedWithRetry(() => import('../components/DailyCoffeePollCard'), 'DailyCoffeePollCard');
const FlashComboSection = lazyNamedWithRetry(() => import('../components/FlashComboSection'), 'FlashComboSection');
const RoarCubePromoSection = lazyNamedWithRetry(() => import('../components/roarcube/RoarCubePromoSection'), 'RoarCubePromoSection');
const TasteFinderSection = lazyNamedWithRetry(() => import('../components/TasteFinderSection'), 'TasteFinderSection');
const VietnamOriginMap = lazyNamedWithRetry(() => import('../components/VietnamOriginMap'), 'VietnamOriginMap');
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { localizeCoffeeType, localizeJournalCategory } from '../lib/i18nHelpers';
import { getPromoVoucherImage } from '../lib/media';
import { parseHeroMetrics, parseHeroSlides, type HeroSlideConfig } from '../lib/heroBanners';
import {
  formatMarketNumber,
  formatSignedChange,
  type MarketPricesResponse,
} from '../lib/marketPrices';
import { fetchJournalWithFallback, fetchProductsWithFallback, fetchPromotionsWithFallback } from '../lib/staticFallback';

interface HomeGameShowcaseItem {
  key: GameKey;
  titleVi: string;
  titleEn: string;
  shortVi: string;
  shortEn: string;
  badgeVi: string;
  badgeEn: string;
  descVi: string;
  descEn: string;
  highlightVi: string;
  highlightEn: string;
  rewardVi: string;
  rewardEn: string;
  accentGradient: string;
  iconBg: string;
  icon: React.ReactNode;
}

const HOME_GAMES_SHOWCASE: HomeGameShowcaseItem[] = [
  {
    key: 'roarbrewdef',
    titleVi: 'ROAR Thủ Thành Cao Nguyên · Brew Defense 5 Vòng',
    titleEn: 'ROAR Highland Brew Defense · 5-Wave TD',
    shortVi: 'Thủ Thành 5 Vòng',
    shortEn: 'Brew Defense',
    badgeVi: 'MỚI RA MẮT · TOWER DEFENSE',
    badgeEn: 'BRAND NEW · 5-WAVE TD',
    descVi: 'Xây 3 loại Tháp Phin, Tháp Sữa Đá làm chậm & Espresso Tia Laser chống 5 đợt sâu bọ & Boss bảo vệ kho rang đặc sản.',
    descEn: 'Build Phin Cannons, Iced Slow & Espresso Lasers to defend the highland roastery across 5 escalating waves & Boss battles.',
    highlightVi: '5 vòng tăng tốc + Boss + Nâng cấp tháp & Hiệu ứng cháy nổ',
    highlightEn: '5 waves + Boss + Tower upgrades & explosive VFX',
    rewardVi: 'Điểm thưởng + Voucher -20% + Hạt Rang Đặc Sản',
    rewardEn: 'Points + 20% OFF Voucher + Specialty Coffee',
    accentGradient: 'from-[#1F1A07] via-[#0F2418] to-[#08150F]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <Shield className="w-5 h-5" />,
  },
  {
    key: 'roarmusicbeat',
    titleVi: 'ROAR DJ Nhịp Điệu Rang · Beat Rush 5 Sàn',
    titleEn: 'ROAR DJ Beat Rush · 5 Club Stages',
    shortVi: 'DJ Beat Rush',
    shortEn: 'DJ Beat Rush',
    badgeVi: 'MỚI RA MẮT · 5 BẢN DJ 150 BPM',
    badgeEn: 'BRAND NEW · 5 DJ TRACKS',
    descVi: 'Gõ 4 làn nhạc (D/F/J/K hoặc chạm) chuẩn nhịp Funk Disco, Samba, Future Bass & Dragon Trance 150 BPM, kích hoạt FEVER x2 cực cháy!',
    descEn: '4-lane DJ rhythm stage synced to 5 upbeat Funk, Samba, Future Bass & 150 BPM Dragon Trance tracks with FEVER x2.',
    highlightVi: '5 bản nhạc DJ sôi động · 4 làn chạm/phím & Fever x2',
    highlightEn: '5 energetic DJ tracks · 4-lane tap/keys & Fever x2',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê',
    rewardEn: 'Points + 20% OFF Voucher + Coffee Gifts',
    accentGradient: 'from-[#2A0E2E] via-[#101C2C] to-[#0A1D15]',
    iconBg: 'bg-pink-400/20 text-pink-200 border-pink-300/40',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    key: 'roarsprintcup',
    titleVi: 'ROAR Shipper Siêu Tốc · Barista Sprint 5 Chặng',
    titleEn: 'ROAR Barista Sprint · 5-District Runner',
    shortVi: 'Shipper Siêu Tốc',
    shortEn: 'Barista Sprint',
    badgeVi: 'MỚI RA MẮT · 3-LANE 60FPS',
    badgeEn: 'BRAND NEW · 60FPS RUNNER',
    descVi: 'Lạng lách 3 làn giao cà phê nóng từ Đà Lạt tới Cao Tốc Sài Gòn: gom ly Espresso Vàng, Khiên bảo vệ & Nitro x2 húc bay vật cản.',
    descEn: '3-lane high-speed coffee courier runner through 5 highland-to-city districts with Shields & obstacle-smashing Nitro.',
    highlightVi: '5 chặng đường · Vuốt/Phím A-D & Nitro phá vật cản',
    highlightEn: '5 districts · Swipe/A-D steering & Nitro smash',
    rewardVi: 'Điểm thưởng + Voucher -20% + Phin Giấy',
    rewardEn: 'Points + 20% OFF Voucher + Drip Coffee',
    accentGradient: 'from-[#092920] via-[#0B1B26] to-[#241309]',
    iconBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    key: 'roarcafejump',
    titleVi: 'ROAR Hạt Nhảy Tầng Mây · Sky Bean Jump 5 Tầng',
    titleEn: 'ROAR Highland Sky Jump · 5 Zones',
    shortVi: 'Hạt Nhảy Mây',
    shortEn: 'Sky Bean Jump',
    badgeVi: 'MỚI RA MẮT · 5 TẦNG MÂY',
    badgeEn: 'BRAND NEW · 5 SKY ZONES',
    descVi: 'Bật nhảy 60fps chinh phục 5 tầng mây Cao Nguyên cùng đệm lò xo, Jet Espresso phóng vút & săn Hạt Vàng Combo.',
    descEn: '60fps vertical altitude climber through 5 highland sky zones with Espresso Jetpacks, spring pads & Golden Beans.',
    highlightVi: '5 tầng độ cao · Jet Espresso & Bật nhảy siêu mượt',
    highlightEn: '5 altitude zones · Espresso Jetpack & smooth bounce',
    rewardVi: 'Điểm thưởng + Voucher -18% + Quà ROAR',
    rewardEn: 'Points + 18% OFF Voucher + ROAR Gifts',
    accentGradient: 'from-[#082233] via-[#0C1D1B] to-[#1A1A0B]',
    iconBg: 'bg-sky-400/20 text-sky-200 border-sky-300/40',
    icon: <Flame className="w-5 h-5" />,
  },
  {
    key: 'roarespressoshot',
    titleVi: 'ROAR Pháo Đạn Espresso · Ricochet 5 Màn',
    titleEn: 'ROAR Espresso Ricochet · Physics Cannon',
    shortVi: 'Pháo Ricochet',
    shortEn: 'Ricochet Shot',
    badgeVi: 'MỚI RA MẮT · VẬT LÝ NẢY ĐẠN',
    badgeEn: 'BRAND NEW · BANK SHOTS',
    descVi: 'Ngắm góc nảy đạn vật lý qua 5 màn tường thép phá toàn bộ Cốc Bạc & Sao Vàng kích hoạt chuỗi Fever.',
    descEn: 'Aim precision bank shots across 5 steel-bumper stages to shatter all Coffee Targets & Gold Stars.',
    highlightVi: '5 màn tường thép · Tia ngắm Laser & Combo nảy tường',
    highlightEn: '5 steel-bumper stages · Laser sight & bank combos',
    rewardVi: 'Điểm thưởng + Voucher -18% + Hạt Rang',
    rewardEn: 'Points + 18% OFF Voucher + Roasted Beans',
    accentGradient: 'from-[#2B170A] via-[#1B120C] to-[#0B1E18]',
    iconBg: 'bg-orange-400/20 text-orange-200 border-orange-300/40',
    icon: <Trophy className="w-5 h-5" />,
  },
  {
    key: 'roarflipsaga',
    titleVi: 'ROAR Nổ Chuỗi Hạt Vàng · Bean Chain Pop 6×6',
    titleEn: 'ROAR Golden Bean Chain Pop · 6×6',
    shortVi: 'Nổ Chuỗi Hạt',
    shortEn: 'Bean Chain Pop',
    badgeVi: 'MỚI RA MẮT · COMBO DÂY CHUYỀN',
    badgeEn: 'BRAND NEW · CHAIN POP',
    descVi: 'Chạm nâng cấp hạt Lv.3 phát nổ 4 hướng kích hoạt dây chuyền Combo khổng lồ & FEVER x2 qua 5 màn thử thách.',
    descEn: 'Tap pods to burst Lv.3 coffee beans 4-way triggering explosive chain-reaction combos & FEVER x2 across 5 stages.',
    highlightVi: '5 màn lưới 6×6 · Nổ lan 4 hướng & Siêu thưởng sạch bàn',
    highlightEn: '5 stages 6×6 · 4-way cascade & full-clear bonus',
    rewardVi: 'Điểm thưởng + Voucher -18% + Cà Phê Sạch',
    rewardEn: 'Points + 18% OFF Voucher + Pure Coffee',
    accentGradient: 'from-[#1E2509] via-[#122216] to-[#0B1712]',
    iconBg: 'bg-yellow-400/20 text-yellow-200 border-yellow-300/40',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    key: 'roarroasterytycoon',
    titleVi: 'ROAR Empire Tycoon · Kinh Doanh Xưởng Rang 30 Ngày',
    titleEn: 'ROAR Empire Tycoon · 30-Day Roastery Sim',
    shortVi: 'Empire Tycoon',
    shortEn: 'Empire Tycoon',
    badgeVi: 'FULL PRO · MÔ PHỎNG 30 NGÀY',
    badgeEn: 'FULL PRO · 30-DAY TYCOON',
    descVi: 'Điều hành đế chế cà phê từ Xe Phin lên Xưởng Rang Probat 15kg & Xuất khẩu B2B: săn giá hạt biến động, rang hồ sơ Light/Med/Dark, thuê nhân sự và ký 5 hợp đồng lớn.',
    descEn: 'Scale from street phin cart to 15kg Probat roastery & B2B export with live bean pricing, roast profiles, staff upgrades, market events, and milestone contracts.',
    highlightVi: 'Chiến dịch 30 ngày · Biến động thị trường & Tự lưu tiến độ',
    highlightEn: '30-day campaign · Live market events & Auto-save',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê Đặc Sản',
    rewardEn: 'Points + 20% OFF Voucher + Specialty Coffee Gift',
    accentGradient: 'from-[#2C1B0D] via-[#1B1208] to-[#0A2418]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <TrendingUp className="w-5 h-5" />,
  },
  {
    key: 'roarroguedeck',
    titleVi: 'ROAR Chiến Thần Thẻ Bài · Roguelike 6 Tầng',
    titleEn: 'ROAR Brew Spire · 6-Floor Roguelike Deckbuilder',
    shortVi: 'Chiến Thần Thẻ',
    shortEn: 'Brew Spire',
    badgeVi: 'FULL PRO · ROGUELIKE DECK',
    badgeEn: 'FULL PRO · DECKBUILDER',
    descVi: 'Xây dựng bộ bài chiến thuật 12 lá (Espresso Đòn, Khiên Bọt Sữa, Lửa Rang Thiêu Đốt...), đọc ý đồ quái, chọn thẻ sau trận, rèn bài tại Lửa Trại và hạ Boss Hắc Sương.',
    descEn: 'Draft 12 tactical coffee-warrior cards across 6 spire floors with Enemy Intent telegraphs, Burn/Block synergies, Campfire upgrades, and Boss battle.',
    highlightVi: '6 tầng tháp + Lửa Trại + Chọn bài 1-trong-3 & Đấu Boss',
    highlightEn: '6-floor spire + Campfire forge + Card drafting & Boss',
    rewardVi: 'Điểm thưởng + Voucher -20% + Robusta Honey 250g',
    rewardEn: 'Points + 20% OFF Voucher + Robusta Honey 250g',
    accentGradient: 'from-[#2A1038] via-[#190B24] to-[#081F15]',
    iconBg: 'bg-purple-400/20 text-purple-200 border-purple-300/40',
    icon: <Layers className="w-5 h-5" />,
  },
  {
    key: 'roardungeonrpg',
    titleVi: 'ROAR Hầm Ngục Đại Ngàn · Action RPG 60fps',
    titleEn: 'ROAR Highland Dungeon · 60fps Action RPG',
    shortVi: 'Hầm Ngục RPG',
    shortEn: 'Dungeon RPG',
    badgeVi: 'FULL PRO · ACTION RPG 60FPS',
    badgeEn: 'FULL PRO · ACTION RPG',
    descVi: 'Phiêu lưu hành động 60fps qua 5 tầng hầm ngục Tây Nguyên: bắn tia Espresso tự ngắm, lướt né bất tử, tung chiêu cuối ROAR Nova 16 tia và chọn kỹ năng mỗi lần lên cấp.',
    descEn: '60fps top-down action RPG across 5 dungeon floors + Final Boss with auto-aim Espresso Bolts, i-frame Dash, 16-bolt ROAR Nova ultimate, and level-up perks.',
    highlightVi: '5 tầng hầm ngục + Boss · Lên cấp chọn kỹ năng & D-Pad mobile',
    highlightEn: '5 floors + Final Boss · RPG level-up perks & touch D-pad',
    rewardVi: 'Điểm thưởng + Voucher -22% + Quà Cà Phê Hạt Rang',
    rewardEn: 'Points + 22% OFF Voucher + Whole Bean Coffee',
    accentGradient: 'from-[#0B2D22] via-[#091D16] to-[#261409]',
    iconBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    icon: <Swords className="w-5 h-5" />,
  },
  {
    key: 'roartacticsgrid',
    titleVi: 'ROAR Tactics 8 Linh Vật · Chiến Thuật Lưới 8×6',
    titleEn: 'ROAR Spirit Tactics · 8×6 Tactical RPG',
    shortVi: 'Tactics Linh Vật',
    shortEn: 'Spirit Tactics',
    badgeVi: 'FULL PRO · CHIẾN THUẬT 4 CHƯƠNG',
    badgeEn: 'FULL PRO · TACTICAL RPG',
    descVi: 'Chỉ huy đội hình 4 Linh Vật (Voi, Sư Tử, Đại Bàng, Rồng) qua 4 chương chiến dịch trên lưới địa hình Cao nguyên (+2 DEF), Suối (+7 HP/lượt) với kỹ năng chủ động & AI thông minh.',
    descEn: 'Command 4 ROAR Spirit Heroes across 4 tactical campaign chapters on an 8×6 highland terrain grid with active cooldown skills and smart enemy AI.',
    highlightVi: '4 chương chiến dịch · Lưới 8×6 địa hình & Kỹ năng Linh Vật',
    highlightEn: '4 campaign chapters · 8×6 terrain grid & Hero skills',
    rewardVi: 'Điểm thưởng + Voucher -20% + Arabica Cầu Đất 250g',
    rewardEn: 'Points + 20% OFF Voucher + Cau Dat Arabica 250g',
    accentGradient: 'from-[#0E2836] via-[#0A1D27] to-[#1E190C]',
    iconBg: 'bg-sky-400/20 text-sky-200 border-sky-300/40',
    icon: <Shield className="w-5 h-5" />,
  },
  {
    key: 'roarmetroidrun',
    titleVi: 'ROAR Cyber Express · Đi Cảnh & Boss Rush 3 Màn',
    titleEn: 'ROAR Cyber Express · Action Platformer & Boss Rush',
    shortVi: 'Cyber Express',
    shortEn: 'Cyber Express',
    badgeVi: 'FULL PRO · PLATFORMER BOSS RUSH',
    badgeEn: 'FULL PRO · BOSS RUSH',
    descVi: 'Đi cảnh hành động 60fps vượt 3 màn chơi nhiều tầng địa hình: nhảy kép, săn súng 3 tia Spread Blaster, tiêu diệt Drone tuần tra và hạ gục Boss cuối mỗi màn.',
    descEn: '60fps side-scrolling action platformer across 3 multi-tier stages featuring double jump, 3X Spread Blaster powerups, patrolling drones, and multi-phase Stage Bosses.',
    highlightVi: '3 màn Boss Rush · Nhảy kép, Súng 3 tia & Điều khiển mượt',
    highlightEn: '3 Boss Rush stages · Double jump, 3X Spread & smooth controls',
    rewardVi: 'Điểm thưởng + Voucher -20% + Phin Giấy Đặc Sản',
    rewardEn: 'Points + 20% OFF Voucher + Specialty Drip Coffee',
    accentGradient: 'from-[#2D142C] via-[#1B0E20] to-[#0A2218]',
    iconBg: 'bg-rose-400/20 text-rose-200 border-rose-300/40',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    key: 'roarcybervolley',
    titleVi: 'ROAR Cyber Volley · Bóng Chuyền Plasma 1v1',
    titleEn: 'ROAR Cyber Volley · Neon Plasma 1v1',
    shortVi: 'Cyber Volley',
    shortEn: 'Cyber Volley',
    badgeVi: 'HOT MỚI · NEON PLASMA 60FPS',
    badgeEn: 'NEW HIT · NEON 60FPS',
    descVi: 'Đấu bóng chuyền ánh sáng 1v1 chạm 7 điểm: nạp thanh Overdrive tung cú Đập Thiên Thạch sấm sét, ánh sáng sân khấu quét ngang & âm thanh cực cháy.',
    descEn: '60fps 1v1 neon plasma volleyball first-to-7 with Overdrive Meteor Spikes, forked lightning & sweeping concert beams.',
    highlightVi: 'Đập Meteor Spike sấm sét · Đèn sân khấu & AI leo cấp',
    highlightEn: 'Lightning Meteor Spike · Stage spotlights & escalating AI',
    rewardVi: 'Điểm thưởng + Voucher -20% + Hạt Rang Đặc Sản',
    rewardEn: 'Points + 20% OFF Voucher + Specialty Coffee',
    accentGradient: 'from-[#07261C] via-[#0B1E17] to-[#261B0A]',
    iconBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    key: 'roarholeio',
    titleVi: 'ROAR Espresso Vortex · Hố Đen Thành Phố 360°',
    titleEn: 'ROAR Espresso Vortex · 360° Hole.io Arena',
    shortVi: 'Espresso Vortex',
    shortEn: 'Espresso Vortex',
    badgeVi: 'SIÊU HOT · HOLE.IO 360°',
    badgeEn: 'VIRAL HIT · 360° VORTEX',
    descVi: 'Lái Hố Đen Espresso nuốt chửng từ hạt cà phê, xe giao hàng, quầy café tới Tháp Rang & Hố Đen đối thủ trong 60 giây Fever x8 cực đã.',
    descEn: 'Steer a growing 360° Espresso Vortex swallowing beans, scooters, cafes, towers & rival holes in a 60s x8 Fever showdown.',
    highlightVi: 'Zoom bản đồ mượt 60fps · Nuốt đối thủ & Combo x8',
    highlightEn: 'Smooth 60fps zoom · Rival hole absorb & x8 Fever',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Tặng ROAR',
    rewardEn: 'Points + 20% OFF Voucher + ROAR Gifts',
    accentGradient: 'from-[#1C1606] via-[#0F1B15] to-[#081A24]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <Flame className="w-5 h-5" />,
  },
  {
    key: 'roargravitydash',
    titleVi: 'ROAR Gravity Dash · Đảo Trọng Lực Ánh Sáng',
    titleEn: 'ROAR Gravity Dash · Neon Light Runner',
    shortVi: 'Gravity Dash',
    shortEn: 'Gravity Dash',
    badgeVi: 'HOT MỚI · 1 CHẠM SIÊU TỐC',
    badgeEn: 'NEW HIT · 1-TAP SPEED',
    descVi: '1 chạm đảo trọng lực trần-sàn tốc độ ánh sáng với dải lụa Neon rực lửa, né cổng laser đỏ và đâm vỡ tường pha lê bằng Khiên Espresso.',
    descEn: '1-tap neon gravity-flip runner with luminous ribbon trails, laser barriers & shatterable crystal walls.',
    highlightVi: 'Đổi sắc ánh sáng 4 vùng tốc độ · Khiên phá rào +120',
    highlightEn: '4 neon speed zones · Shield crystal shatter +120',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê',
    rewardEn: 'Points + 20% OFF Voucher + Coffee Gifts',
    accentGradient: 'from-[#071D2E] via-[#0B1424] to-[#1E0C24]',
    iconBg: 'bg-sky-400/20 text-sky-200 border-sky-300/40',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    key: 'roarblockcrush',
    titleVi: 'ROAR Plasma Ballz · Phá Gạch Nảy Chuỗi',
    titleEn: 'ROAR Plasma Ballz · Chain Brick Breaker',
    shortVi: 'Plasma Ballz',
    shortEn: 'Plasma Ballz',
    badgeVi: 'SIÊU CUỐN · 40+ BI PLASMA',
    badgeEn: 'ADDICTIVE · 40+ ORBS',
    descVi: 'Kéo ngắm tia Laser bắn hàng chục bi Plasma nảy liên hoàn âm thanh bắt tai, kích nổ gạch Bom 3×3 & Tia Laser quét sạch hàng.',
    descEn: 'Aim the laser line to fire 40+ ricocheting plasma orbs with pitch-rising chimes, 3×3 bombs & row lasers.',
    highlightVi: 'Chuỗi va chạm siêu đã tai · Bom nổ 3×3 & Laser hàng',
    highlightEn: 'Pitch-rising cascade audio · 3×3 bombs & row lasers',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê',
    rewardEn: 'Points + 20% OFF Voucher + Coffee Gifts',
    accentGradient: 'from-[#2A1024] via-[#141122] to-[#08221A]',
    iconBg: 'bg-pink-400/20 text-pink-200 border-pink-300/40',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    key: 'roarrhythmbeat',
    titleVi: 'ROAR Cyber Taiko · Trống Hội Tây Nguyên',
    titleEn: 'ROAR Cyber Taiko · Highland Rhythm',
    shortVi: 'Cyber Taiko',
    shortEn: 'Cyber Taiko',
    badgeVi: 'ÂM NHẠC · 3 NHỊP BPM',
    badgeEn: 'RHYTHM · 3 BPM TRACKS',
    descVi: 'Gõ trống DON vàng & KA xanh theo 3 bản nhạc nhịp lễ hội Tây Nguyên, bung đèn sân khấu Fever x2 & Trống Rồng Mega cực phấn khích.',
    descEn: 'Hit GOLD DON & CYAN KA glowing drum notes across 3 festival BPM tracks with x2 Fever spotlights & Mega hits.',
    highlightVi: '3 tốc độ 118–148 BPM · Phím D/F/J/K & Pad cảm ứng lớn',
    highlightEn: '3 speeds 118–148 BPM · D/F/J/K keys & big touch pads',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê',
    rewardEn: 'Points + 20% OFF Voucher + Coffee Gifts',
    accentGradient: 'from-[#2A1806] via-[#1C1108] to-[#071D15]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <Flame className="w-5 h-5" />,
  },
  {
    key: 'roarlasercore',
    titleVi: 'ROAR Laser Prism · Quang Học Pha Lê',
    titleEn: 'ROAR Laser Prism · Crystal Optics',
    shortVi: 'Laser Prism',
    shortEn: 'Laser Prism',
    badgeVi: 'TRÍ TUỆ · TIA LASER 60FPS',
    badgeEn: 'PUZZLE · LIVE RAYCAST',
    descVi: 'Xoay Gương Hoàng Kim & Lăng Kính Tách Tia chiếu chùm Laser 60fps rực rỡ thắp sáng toàn bộ Pha Lê Rang Xay qua 6 màn thử thách.',
    descEn: 'Rotate Golden Mirrors & Beam Splitters in glowing 60fps raycasting across 6 handcrafted optic crystal stages.',
    highlightVi: 'Khúc xạ thời gian thực · 6 màn lăng kính & âm pha lê',
    highlightEn: 'Live raycasting beams · 6 prism stages & crystal chimes',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê',
    rewardEn: 'Points + 20% OFF Voucher + Coffee Gifts',
    accentGradient: 'from-[#072128] via-[#091A22] to-[#082218]',
    iconBg: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/40',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    key: 'roarmahjong',
    titleVi: 'ROAR Mạt Chược Chill · Mahjong Solitaire',
    titleEn: 'ROAR Mahjong Chill · Zen Bamboo Solitaire',
    shortVi: 'Mạt Chược Chill',
    shortEn: 'Mahjong Chill',
    badgeVi: 'HOT MỚI · ZEN CHILL 3D',
    badgeEn: 'NEW HIT · ZEN 3D',
    descVi: 'Ghép cặp quân bài mạt chược tre trúc 3D đậm chất cà phê giữa đồi thông Đà Lạt, kèm nhạc Lo-Fi chill và hiệu ứng ghép cặp cực đã tay.',
    descEn: 'Match layered 3D bamboo coffee mahjong tiles in a tranquil highland sanctuary with warm Lo-Fi chords and satisfying clacks.',
    highlightVi: 'Nhiều thế bài 3D · Gợi ý thông minh & Hoàn tác',
    highlightEn: 'Layered 3D boards · Smart hints & Undo',
    rewardVi: 'Điểm thưởng + Voucher -20% + Quà Cà Phê Đặc Sản',
    rewardEn: 'Points + 20% OFF Voucher + Specialty Coffee Gift',
    accentGradient: 'from-[#0D3824] via-[#0A2518] to-[#261D0D]',
    iconBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    icon: <LayoutGrid className="w-5 h-5" />,
  },
  {
    key: 'roarmotor',
    titleVi: 'ROAR Lái Xe Cao Nguyên · Hill Climb Coffee',
    titleEn: 'ROAR Hill Climb Coffee · Highland Jeep',
    shortVi: 'Lái Xe Cao Nguyên',
    shortEn: 'Hill Climb Coffee',
    badgeVi: 'HOT MỚI · VẬT LÝ LEO ĐỒI',
    badgeEn: 'NEW HIT · HILL CLIMB',
    descVi: 'Điều khiển xe Jeep chở hạt cà phê vượt địa hình đồi bazan Tây Nguyên, nhào lộn trên không săn xu vàng và nạp nhiên liệu espresso.',
    descEn: 'Drive a highland coffee jeep over rolling basalt hills, nail mid-air flips for bonus coins, and grab espresso fuel canisters.',
    highlightVi: 'Vật lý nhún cực mượt · Nhào lộn x2 điểm & 3 địa hình',
    highlightEn: 'Silky suspension physics · Flip combos & 3 biomes',
    rewardVi: 'Điểm thưởng + Voucher -18% + Robusta Honey 250g',
    rewardEn: 'Points + 18% OFF Voucher + Robusta Honey 250g',
    accentGradient: 'from-[#3B2312] via-[#22150A] to-[#0B2317]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <Car className="w-5 h-5" />,
  },
  {
    key: 'roarchess',
    titleVi: 'ROAR Cờ Caro Đấu Trí · Gomoku Arena',
    titleEn: 'ROAR Gomoku Arena · Tactical 5-in-a-Row',
    shortVi: 'Cờ Caro Đấu Trí',
    shortEn: 'Gomoku Arena',
    badgeVi: 'HOT MỚI · ĐẤU TRÍ AI',
    badgeEn: 'NEW HIT · AI STRATEGY',
    descVi: 'Đấu trí cờ Caro 13×13 trên bàn gỗ óc chó ấm áp cùng 3 cấp độ AI Cao Thủ (Chill · Chiến Thuật · Đại Kiện Tướng) có âm thanh quân cờ gỗ cực chill.',
    descEn: 'Challenge a smart 13×13 Gomoku AI across 3 difficulty tiers on a warm walnut board with authentic ceramic stone resonance.',
    highlightVi: '3 cấp độ AI thông minh · Đánh dấu nước đi & Hoàn tác',
    highlightEn: '3 smart AI tiers · Move hints & Undo',
    rewardVi: 'Điểm thưởng + Voucher -16% + Arabica Cầu Đất 250g',
    rewardEn: 'Points + 16% OFF Voucher + Cau Dat Arabica 250g',
    accentGradient: 'from-[#2F1E10] via-[#1C1209] to-[#0A2218]',
    iconBg: 'bg-amber-300/20 text-amber-100 border-amber-200/40',
    icon: <Grid3X3 className="w-5 h-5" />,
  },
  {
    key: 'roarfish',
    titleVi: 'ROAR Câu Cá Chill · Hồ Cao Nguyên',
    titleEn: 'ROAR Highland Fishing · Sunset Lake',
    shortVi: 'Câu Cá Cao Nguyên',
    shortEn: 'Highland Fishing',
    badgeVi: 'HOT MỚI · THƯ GIÃN CỰC ĐỈNH',
    badgeEn: 'NEW HIT · COZY FISHING',
    descVi: 'Thả cần bên hồ cao nguyên lúc hoàng hôn, canh thanh lực kéo mượt mà để săn cá Koi Vàng, Cá Tầm Cầu Đất và Rương Cà Phê Quý hiếm.',
    descEn: 'Cast your line into a tranquil sunset highland lake, master the reel tension bar, and land legendary Golden Koi & Coffee Chests.',
    highlightVi: 'Đồ họa hoàng hôn sống động · 8 loài cá quý & Bộ sưu tập',
    highlightEn: 'Sunset water reflections · 8 species & Trophy Journal',
    rewardVi: 'Điểm thưởng + Voucher -20% + Phin Giấy Đặc Sản',
    rewardEn: 'Points + 20% OFF Voucher + Specialty Drip Coffee',
    accentGradient: 'from-[#0E293B] via-[#0B1E2B] to-[#1D1B0F]',
    iconBg: 'bg-sky-400/20 text-sky-200 border-sky-300/40',
    icon: <Anchor className="w-5 h-5" />,
  },
  {
    key: 'roartower',
    titleVi: 'ROAR Thủ Thành Cà Phê · Highland Defense',
    titleEn: 'ROAR Highland Defense · Coffee Tower TD',
    shortVi: 'Thủ Thành Cà Phê',
    shortEn: 'Highland Defense',
    badgeVi: 'HOT MỚI · CHIẾN THUẬT TD',
    badgeEn: 'NEW HIT · TOWER DEFENSE',
    descVi: 'Xây dựng và nâng cấp 4 tháp Espresso, Cold Brew đóng băng, Đại Bác Phin và Tia Matcha bảo vệ kho hạt đặc sản qua nhiều đợt Boss kịch tính.',
    descEn: 'Build & upgrade 4 specialty coffee towers (Espresso, Cold Brew Slow, Phin Mortar, Matcha Beam) against escalating waves & Bosses.',
    highlightVi: '4 hệ tháp nâng cấp Lv3 · Hiệu ứng kỹ năng rực rỡ',
    highlightEn: '4 upgradeable coffee towers · Tactical wave defense',
    rewardVi: 'Điểm thưởng + Voucher -22% + Quà Cà Phê Hạt Rang',
    rewardEn: 'Points + 22% OFF Voucher + Whole Bean Coffee',
    accentGradient: 'from-[#0E331F] via-[#0A2014] to-[#29180B]',
    iconBg: 'bg-lime-400/20 text-lime-200 border-lime-300/40',
    icon: <Shield className="w-5 h-5" />,
  },
  {
    key: 'roar2048',
    titleVi: 'ROAR 2048 · Tiến Hóa Cà Phê Tây Nguyên',
    titleEn: 'ROAR 2048 · Coffee Bean Evolution',
    shortVi: 'ROAR 2048',
    shortEn: 'ROAR 2048',
    badgeVi: 'MỚI · GHÉP Ô GÂY NGHIỆN',
    badgeEn: 'NEW · ADDICTIVE 2048',
    descVi: 'Vuốt 4 hướng ghép Hạt Xanh → Rang Nhạt → Espresso → Phin Sữa Đá → Đỉnh Cao 2048 ROAR Reserve. Tự lưu bàn chơi & hoàn tác mọi lúc!',
    descEn: 'Swipe to evolve tiles from Green Bean → Espresso → Phin → 2048 ROAR Reserve. Auto-saved board with undo support!',
    highlightVi: '11 cấp tiến hóa cà phê · Tự lưu bàn cờ & Hoàn tác',
    highlightEn: '11 coffee evolution tiers · Auto-save board & Undo',
    rewardVi: 'Điểm thưởng + Voucher -16% + Quà Robusta 250g',
    rewardEn: 'Points + 16% OFF Voucher + Robusta 250g',
    accentGradient: 'from-[#3D2411] via-[#24160A] to-[#0B2217]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <LayoutGrid className="w-5 h-5" />,
  },
  {
    key: 'coffeeconnect',
    titleVi: 'Coffee Connect · Nối Cặp Hương Vị Pikachu',
    titleEn: 'Coffee Connect · Classic Pair Link',
    shortVi: 'Coffee Connect',
    shortEn: 'Coffee Connect',
    badgeVi: 'MỚI · PIKACHU CÀ PHÊ',
    badgeEn: 'NEW · PAIR CONNECT',
    descVi: 'Tìm và nối các cặp hạt, phin, kem muối, caramel bằng tối đa 3 đoạn gấp khúc. Nhiều màn độ khó tăng dần, tự lưu cấp độ chơi tiếp!',
    descEn: 'Link matching coffee icons with up to 3 straight segments across escalating stages with smart hints & saved level progress.',
    highlightVi: 'Đường nối vàng óng · Gợi ý + Đảo bảng & Lưu màn',
    highlightEn: 'Golden link trails · Smart hint, shuffle & auto-save',
    rewardVi: 'Điểm thưởng + Voucher -15% + Cà Phê Muối Chill',
    rewardEn: 'Points + 15% OFF Voucher + Salted Coffee Box',
    accentGradient: 'from-[#0D3020] via-[#0A2218] to-[#231B0E]',
    iconBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    key: 'roarfarm',
    titleVi: 'ROAR Farm Mini · Nông Trại Tây Nguyên',
    titleEn: 'ROAR Farm Mini · Highland Coffee Farm',
    shortVi: 'ROAR Farm',
    shortEn: 'ROAR Farm',
    badgeVi: 'MỚI · TRỒNG CÂY THẬT CHILL',
    badgeEn: 'NEW · IDLE FARMING',
    descVi: 'Gieo hạt Robusta Cư M’gar, Arabica Cầu Đất, bón phân & tưới nước trên 9 ô đất bazan; thu hoạch quả chín đỏ ngay cả khi quay lại sau!',
    descEn: 'Plant Robusta & Arabica across 9 highland plots, water & fertilize, and harvest ripe cherries — grows even while you are away!',
    highlightVi: '9 ô đất bazan · Mọc theo thời gian thực & Nâng cấp nông trại',
    highlightEn: '9 basalt plots · Real-time offline growth & farm upgrades',
    rewardVi: 'Điểm thưởng + Voucher -20% + Arabica Selection 250g',
    rewardEn: 'Points + 20% OFF Voucher + Arabica Selection 250g',
    accentGradient: 'from-[#143419] via-[#0E2414] to-[#271C0D]',
    iconBg: 'bg-lime-400/20 text-lime-200 border-lime-300/40',
    icon: <Sprout className="w-5 h-5" />,
  },
  {
    key: 'phindrip',
    titleVi: 'Phin Drip Master · Canh Nhịp Chiết Xuất',
    titleEn: 'Phin Drip Master · Rhythm Extraction',
    shortVi: 'Phin Drip',
    shortEn: 'Phin Drip',
    badgeVi: 'MỚI · NHỊP ĐIỆU PHIN VIỆT',
    badgeEn: 'NEW · PHIN RHYTHM',
    descVi: 'Canh đúng nhịp từng giọt cà phê phin rơi xuống vùng vàng óng để đạt chuỗi Perfect & độ cân bằng chiết xuất hoàn hảo cho 5 ly đỉnh cao!',
    descEn: 'Time every slow Vietnamese Phin drop inside the golden sweet spot to build Perfect streaks and craft 5 master cups!',
    highlightVi: 'Âm thanh giọt phin chill · Chuỗi Perfect x5 & Lưu điểm cao',
    highlightEn: 'Soothing Phin drip audio · Perfect streak x5 & saved best',
    rewardVi: 'Điểm thưởng + Freeship + Phin Heritage 250g',
    rewardEn: 'Points + Free Shipping + Phin Heritage 250g',
    accentGradient: 'from-[#2F1B0E] via-[#1B130B] to-[#0A2218]',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    icon: <Droplets className="w-5 h-5" />,
  },
  {
    key: 'latteart',
    titleVi: 'ROAR Latte Art Studio · Vẽ Bọt Sữa Nghệ Thuật',
    titleEn: 'ROAR Latte Art Studio · Precision Milk Pour',
    shortVi: 'Latte Art',
    shortEn: 'Latte Art',
    badgeVi: 'MỚI · SÁNG TẠO LATTE ART',
    badgeEn: 'NEW · LATTE ART STUDIO',
    descVi: 'Giữ và kéo dòng sữa mượt tạo hình Trái tim, Lá Rosetta, Thiên nga & Sư tử ROAR trên nền Crema vàng óng. Chấm điểm hạng S/A/B và lưu ảnh khoe bạn bè!',
    descEn: 'Hold and pour silky microfoam to craft Heart, Rosetta, Swan & ROAR Lion patterns on golden crema. Earn S/A/B ranks and download your cup!',
    highlightVi: '4 mẫu nghệ thuật · Chấm độ chuẩn thời gian thực & Xuất ảnh PNG',
    highlightEn: '4 iconic pours · Live accuracy rating & PNG cup download',
    rewardVi: 'Điểm thưởng + Voucher -35K + Quà Arabica 250g',
    rewardEn: 'Points + 35K Voucher + Arabica Selection 250g',
    accentGradient: 'from-[#3D2211] via-[#22140B] to-[#081F15]',
    iconBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    icon: <Palette className="w-5 h-5" />,
  },
  {
    key: 'roaster',
    titleVi: 'Master Roaster · Bậc Thầy Rang Hạt Cư M\'gar',
    titleEn: 'Master Roaster · Highland Drum Roast Lab',
    shortVi: 'Master Roaster',
    shortEn: 'Master Roaster',
    badgeVi: 'MỚI · XƯỞNG RANG THỰC TẾ',
    badgeEn: 'NEW · ROASTING LAB',
    descVi: 'Điều khiển lửa & gió làm mát đưa mẻ hạt qua giai đoạn Dry → Maillard → First Crack tách tách và xả hạt chuẩn vùng nhiệt Light, Medium hay Dark.',
    descEn: 'Control drum flame & airflow through Dry, Maillard & crackling First Crack stages and drop beans inside exact Light, Medium, or Dark bands.',
    highlightVi: 'Đường cong nhiệt trực tiếp · Hạt đổi màu & âm thanh First Crack',
    highlightEn: 'Live roast curve · Real-time bean color morph & First Crack audio',
    rewardVi: 'Điểm thưởng + Voucher -45K + Quà Robusta House 250g',
    rewardEn: 'Points + 45K Voucher + Robusta House 250g',
    accentGradient: 'from-[#421A09] via-[#261108] to-[#0B1B13]',
    iconBg: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    icon: <Flame className="w-5 h-5" />,
  },
  {
    key: 'phinstack',
    titleVi: 'Phin Stack Tower · Xếp Tháp Phin 1 Chạm',
    titleEn: 'Phin Stack Tower · One-Tap Crema Stacker',
    shortVi: 'Phin Stack',
    shortEn: 'Phin Stack',
    badgeVi: 'MỚI · CĂN NHỊP 1 CHẠM',
    badgeEn: 'NEW · ONE-TAP STACKER',
    descVi: 'Chạm đúng khoảnh khắc để xếp chồng các tầng phin cao chọc trời. Chuỗi 5 lần Perfect liên tiếp kích hoạt Golden Crema mở rộng mặt tháp cực cuốn!',
    descEn: 'Tap at the exact rhythm to stack Phin coffee tiers sky-high. Chain 5 Perfect drops to unleash Golden Crema tower expansion!',
    highlightVi: 'Chơi 1 tay cực đã · Hiệu ứng cắt cạnh vật lý & Golden Crema x5',
    highlightEn: 'One-hand mobile play · Physics slice overhang & 5x expansion',
    rewardVi: 'Điểm thưởng + Freeship + Quà Phin Heritage 250g',
    rewardEn: 'Points + Free Shipping + Phin Heritage 250g',
    accentGradient: 'from-[#0A3020] via-[#0B2218] to-[#26190C]',
    iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    icon: <Layers className="w-5 h-5" />,
  },
  {
    key: 'pinball',
    titleVi: 'ROAR Pinball Cao Nguyên · Bắn Bi Vật Lý 2D',
    titleEn: 'ROAR Highland Pinball · 2D Physics Arcade',
    shortVi: 'ROAR Pinball',
    shortEn: 'ROAR Pinball',
    badgeVi: 'MỚI · ARCADE MULTI-BALL',
    badgeEn: 'NEW · 2D PINBALL ARCADE',
    descVi: 'Phóng hạt cà phê vàng vào bàn Pinball Đắk Lắk, dùng 2 cần gạt đánh bật bi vào Bumper Phin, Máy Rang & thắp sáng R-O-A-R để bung 3 bi Multi-Ball x5!',
    descEn: 'Launch golden coffee beans onto the Dak Lak pinball table, hit Phin & Roaster bumpers, and light R-O-A-R to unlock 3-ball Multi-Ball x5!',
    highlightVi: 'Vật lý 60fps chân thực · Cần gạt trái/phải & 3 bi Multi-Ball',
    highlightEn: '60fps 2D physics · Dual flippers, slingshots & 3-ball Multi-Ball',
    rewardVi: 'Điểm thưởng + Voucher -18% + Hộp Hòa Tan Gold',
    rewardEn: 'Points + 18% OFF Voucher + Instant Gold Box',
    accentGradient: 'from-[#072B19] via-[#0E2419] to-[#2B1F0B]',
    iconBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/40',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    key: 'beandash',
    titleVi: 'ROAR Bean Dash · Shipper Giao Cà Phê Vượt Phố',
    titleEn: 'ROAR Bean Dash · 3-Lane Coffee Courier',
    shortVi: 'Bean Dash',
    shortEn: 'Bean Dash',
    badgeVi: 'MỚI · CHẠY 3 LÀN VÔ TẬN',
    badgeEn: 'NEW · 3-LANE RUNNER',
    descVi: 'Vuốt chuyển 3 làn & nhảy qua ổ gà, cọc tiêu để giao cà phê nóng xuyên phố. Ăn hạt Robusta vàng, Nam châm hút điểm & Espresso Turbo vượt mốc 500m!',
    descEn: 'Swipe across 3 lanes & leap over cones and potholes delivering hot brews. Collect Golden Robusta Beans, Magnets & Espresso Turbo shields!',
    highlightVi: 'Nhiệm vụ 500m nhận +80đ · Nam châm & Khiên Turbo cực mượt',
    highlightEn: '500m daily courier mission · Magnet & Espresso Turbo shields',
    rewardVi: 'Điểm thưởng + Freeship Hỏa Tốc + Hộp Silver Box',
    rewardEn: 'Points + Express Freeship + Instant Silver Box',
    accentGradient: 'from-[#0C2E1E] via-[#13221C] to-[#291C0E]',
    iconBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    icon: <Navigation className="w-5 h-5" />,
  },
  {
    key: 'wordbrew',
    titleVi: 'Word Brew · Ô Chữ Cà Phê Mỗi Ngày',
    titleEn: 'Word Brew · Daily Coffee Word Puzzle',
    shortVi: 'Word Brew',
    shortEn: 'Word Brew',
    badgeVi: 'MỚI · Ô CHỮ MỖI SÁNG',
    badgeEn: 'NEW · DAILY WORDLE',
    descVi: 'Giải mã từ khóa bí mật 5 chữ cái về cà phê & Tây Nguyên trong 6 lượt đoán. Giữ chuỗi Streak mỗi sáng và sao chép lưới ô xanh-vàng đố bạn bè!',
    descEn: 'Crack the daily 5-letter coffee word in 6 guesses, build your morning Streak, and copy a spoiler-free emoji grid to challenge friends!',
    highlightVi: 'Từ khóa đổi mới mỗi ngày · Gợi ý thông minh & Khoe lưới ô màu',
    highlightEn: 'Fresh daily coffee puzzle · Smart letter hint & emoji grid share',
    rewardVi: 'Điểm thưởng + Voucher -14% + Quà ROAR Espresso 250g',
    rewardEn: 'Points + 14% OFF Voucher + ROAR Espresso 250g',
    accentGradient: 'from-[#0D2E20] via-[#0B2219] to-[#1D1B12]',
    iconBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
    icon: <Type className="w-5 h-5" />,
  },
  {
    key: 'candysaga',
    titleVi: 'ROAR Candy Saga · Phiên Bản Sấm Chớp',
    titleEn: 'ROAR Candy Saga · Lightning Edition',
    shortVi: 'Candy Saga',
    shortEn: 'Candy Saga',
    badgeVi: 'HOT · MATCH-3 CHUẨN SAGA',
    badgeEn: 'HOT · SAGA MATCH-3',
    descVi: 'Nối kẹo 8 hướng & đổi chéo đầy chiến thuật. Kích hoạt tia laser sọc ngang/dọc, kẹo bọc nổ 2 nhịp, bom màu cầu vồng, phá lớp băng & Sugar Crush bùng nổ!',
    descEn: '8-direction & diagonal swap match-3 action. Trigger sweeping striped lasers, double-blast wrapped candies, color bombs, jelly shatter & Sugar Crush finale!',
    highlightVi: '10+ màn độ khó tăng dần · Gợi ý & lưu tiến trình từng màn',
    highlightEn: '10+ progressive stages · Smart hints & saved stage progress',
    rewardVi: 'Điểm thưởng + Mã giảm giá + Quà ROAR COFFEE',
    rewardEn: 'Bonus points + Vouchers + ROAR COFFEE gifts',
    accentGradient: 'from-[#3B102F] via-[#1B0D2B] to-[#081F15]',
    iconBg: 'bg-pink-500/20 text-pink-300 border-pink-400/40',
    icon: <Candy className="w-5 h-5" />,
  },
  {
    key: 'mergecup',
    titleVi: 'ROAR Merge Cup · Hợp Nhất Ly Cà Phê',
    titleEn: 'ROAR Merge Cup · Suika Coffee Drop',
    shortVi: 'Merge Cup',
    shortEn: 'Merge Cup',
    badgeVi: 'MỚI · VẬT LÝ SUIKA',
    badgeEn: 'NEW · SUIKA PHYSICS',
    descVi: 'Thả nguyên liệu từ Hạt xanh → Rang xay → Espresso → Phin Sữa Đá → Cold Brew → Ly ROAR Reserve Vàng. Hai món chạm nhau nổ tung bọt kem cực đã!',
    descEn: 'Drop beans and brews in tactile 2D physics to merge from Green Bean all the way up to the Golden ROAR Reserve Cup!',
    highlightVi: 'Vật lý va chạm nảy 60fps · Lắc ly & Nâng hạt thông minh',
    highlightEn: '60fps 2D physics collisions · Shake jar & Upgrade boosters',
    rewardVi: 'Điểm thưởng + Voucher -45K + Quà Hòa Tan Gold',
    rewardEn: 'Bonus points + 45K Voucher + Instant Gold Box',
    accentGradient: 'from-[#3E210C] via-[#271508] to-[#0E2016]',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    icon: <CupSoda className="w-5 h-5" />,
  },
  {
    key: 'tripletile',
    titleVi: 'ROAR Triple Tile · Ghép 3 Tầng Xoắn Não',
    titleEn: 'ROAR Triple Tile · 3-Layer Match',
    shortVi: 'Triple Tile',
    shortEn: 'Triple Tile',
    badgeVi: 'MỚI · SHEEP A SHEEP',
    badgeEn: 'NEW · TRIPLE LAYER',
    descVi: 'Xếp chồng nhiều lớp thẻ pha chế & hương vị; chạm đưa xuống khay 7 ô, đủ 3 thẻ giống nhau là triệt tiêu. Màn 1 chill, màn 2+ cực xoắn não!',
    descEn: 'Pick layered barista tiles into the 7-slot holding tray and match triplets to clear progressively deeper puzzle stacks.',
    highlightVi: 'Khay 7 ô + Kệ đẩy dự phòng · Hoàn tác & Xáo thẻ',
    highlightEn: '7-slot tray + Reserve shelf · Undo & Shuffle boosters',
    rewardVi: 'Điểm thưởng + Voucher -16% + Quà Arabica 250g',
    rewardEn: 'Points + 16% OFF Voucher + Arabica 250g',
    accentGradient: 'from-[#0C3323] via-[#092419] to-[#17211C]',
    iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    icon: <Layers className="w-5 h-5" />,
  },
  {
    key: 'layersort',
    titleVi: 'Coffee Layer Sort · Rót Tầng Cà Phê Chill',
    titleEn: 'Coffee Layer Sort · Layered Pour Puzzle',
    shortVi: 'Layer Sort',
    shortEn: 'Layer Sort',
    badgeVi: 'MỚI · ASMR THƯ GIÃN',
    badgeEn: 'NEW · ASMR CHILL',
    descVi: 'Rót từng tầng Espresso, Sữa tươi, Matcha, Caramel, Kem muối giữa các ly thủy tinh cho tới khi mỗi ly đồng nhất một hương vị.',
    descEn: 'Pour Espresso, Fresh Milk, Matcha, Caramel & Salted Cream layers between glass cups until every glass is pure.',
    highlightVi: 'Âm thanh rót nước thư giãn · Thêm ly rỗng & Gợi ý',
    highlightEn: 'Soothing ASMR pouring audio · Extra glass & Smart hint',
    rewardVi: 'Điểm thưởng + Voucher -15% + Hộp Hòa Tan Silver',
    rewardEn: 'Points + 15% OFF Voucher + Instant Silver Box',
    accentGradient: 'from-[#0D2A38] via-[#0A1E29] to-[#0B1E18]',
    iconBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    icon: <Droplets className="w-5 h-5" />,
  },
  {
    key: 'baristarush',
    titleVi: 'Good Barista Rush · Pha Chế Tính Giờ',
    titleEn: 'Good Barista Rush · Speed Brew Counter',
    shortVi: 'Barista Rush',
    shortEn: 'Barista Rush',
    badgeVi: 'MỚI · QUẦY BAR 50S',
    badgeEn: 'NEW · BAR COUNTER',
    descVi: 'Khách gọi Bạc xỉu, Cà phê muối, Latte, Cold Brew Cam Sả liên tục! Chạm ghép đúng trình tự nguyên liệu trong 50 giây để giữ chuỗi combo.',
    descEn: 'Serve Bac Xiu, Salted Cream Coffee & Citrus Cold Brew orders in exact bottom-to-top sequence within 50 seconds for combo tips.',
    highlightVi: '3 khách gọi song song · Combo tiền thưởng x2–x6',
    highlightEn: '3 live order tickets · High-speed tip combos',
    rewardVi: 'Điểm thưởng + Voucher -20% + Cà Phê Muối Chill',
    rewardEn: 'Points + 20% OFF Voucher + Salted Coffee Box',
    accentGradient: 'from-[#3B1E0D] via-[#261308] to-[#0D1E15]',
    iconBg: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    icon: <Coffee className="w-5 h-5" />,
  },
  {
    key: 'woodbolts',
    titleVi: 'Gỡ Thanh Gỗ & Ốc Vít · Vật Lý Trọng Lực',
    titleEn: 'Wood Nuts & Bolts · Gravity Pin Puzzle',
    shortVi: 'Gỡ Thanh Gỗ',
    shortEn: 'Wood Bolts',
    badgeVi: 'MỚI · VẬT LÝ TRỌNG LỰC',
    badgeEn: 'NEW · GRAVITY PHYSICS',
    descVi: 'Tháo từng con ốc vít chuyển sang lỗ trống hợp lý để các thanh gỗ xoay lắc con lắc và rơi tự do theo trọng lực cực cuốn.',
    descEn: 'Unscrew and relocate steel bolts into unobstructed sockets so wooden beams swing and drop free under gravity.',
    highlightVi: 'Trọng lực & xoay con lắc thật · +1 Lỗ chờ & Tháo ốc',
    highlightEn: 'Real pendulum & gravity physics · +1 Socket & Unscrew',
    rewardVi: 'Điểm thưởng + Voucher -16% + Quà ROAR Espresso 250g',
    rewardEn: 'Points + 16% OFF Voucher + ROAR Espresso 250g',
    accentGradient: 'from-[#331F12] via-[#22140B] to-[#0E1E16]',
    iconBg: 'bg-amber-600/25 text-amber-200 border-amber-500/45',
    icon: <Wrench className="w-5 h-5" />,
  },
  {
    key: 'fruitninja',
    titleVi: 'ROAR Fruit Ninja · Chém Trái Cây Dojo',
    titleEn: 'ROAR Fruit Ninja · Dojo Blade Master',
    shortVi: 'Fruit Ninja',
    shortEn: 'Fruit Ninja',
    badgeVi: 'HÀNH ĐỘNG 60FPS',
    badgeEn: '60FPS ACTION',
    descVi: 'Vung kiếm 4 hiệu ứng (Lục Bảo, Hỏa Long, Lôi Thần, Băng Tuyết) chẻ đôi trái cây đúng góc cắt, săn Chuối Băng/Frenzy/x2 & Lựu liên hoàn cực đã!',
    descEn: 'Wield 4 mythic katana trails to split fruits at real cut angles, trigger Freeze/Frenzy/2x Bananas & unleash Pomegranate blitz blasts!',
    highlightVi: '3 chế độ Classic · Zen · Arcade cùng âm thanh võ đường sống động',
    highlightEn: 'Classic · Zen · Arcade modes with rich katana & splash audio',
    rewardVi: 'Điểm thưởng + Mã giảm giá + Quà ROAR COFFEE',
    rewardEn: 'Bonus points + Vouchers + ROAR COFFEE gifts',
    accentGradient: 'from-[#3A1B0D] via-[#221008] to-[#0B1E14]',
    iconBg: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    icon: <Swords className="w-5 h-5" />,
  },
  {
    key: 'cubeaway',
    titleVi: 'ROAR Cube Away 3D · Giải Mã Khối Rubik',
    titleEn: 'ROAR Cube Away 3D · Rubik Puzzle',
    shortVi: 'Cube Away 3D',
    shortEn: 'Cube Away 3D',
    badgeVi: '3D TƯƠNG TÁC 360°',
    badgeEn: '360° 3D PUZZLE',
    descVi: 'Xoay tự do khối Rubik 3D không đế trong không gian 360°. Rung lắc khi chạm, dùng Búa đập hoặc Đảo hướng, bùng nổ pháo hoa rực rỡ khi hoàn thành màn!',
    descEn: 'Rotate the floating 3D Rubik cluster freely in 360°. Tactile hover shake, Hammer & Flip boosters, and celebratory fireworks on every clear!',
    highlightVi: 'Rung lắc xúc giác · Combo liên hoàn & pháo hoa chiến thắng',
    highlightEn: 'Tactile hover shake · Chain combos & victory fireworks',
    rewardVi: 'Lưu cấp độ tự động + Quà tặng & Điểm thành viên',
    rewardEn: 'Auto level save + Member points & vouchers',
    accentGradient: 'from-[#0A2D24] via-[#071D17] to-[#17211D]',
    iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    icon: <Box className="w-5 h-5" />,
  },
  {
    key: 'blockblast',
    titleVi: 'ROAR Block Blast · Xếp Khối Nổ Combo',
    titleEn: 'ROAR Block Blast · Combo Puzzle',
    shortVi: 'Block Blast',
    shortEn: 'Block Blast',
    badgeVi: 'COMBO LIÊN HOÀN',
    badgeEn: 'CHAIN COMBOS',
    descVi: 'Kéo thả khối hạt cà phê vào bảng 8×8, xóa đồng thời nhiều hàng & cột để tích combo x2-x5 với hiệu ứng rung màn hình, chữ khen thưởng và pháo hoa.',
    descEn: 'Drag coffee-block shapes onto an 8×8 grid, clear multiple lines at once to stack x2-x5 combos with screen shake, praise ribbons & fireworks.',
    highlightVi: 'Độ khó tăng dần theo màn · Lưu điểm cao & level',
    highlightEn: 'Progressive stages · Saved high scores & levels',
    rewardVi: 'Điểm tích lũy + Ưu đãi đơn hàng ROAR',
    rewardEn: 'Loyalty points + ROAR order perks',
    accentGradient: 'from-[#2A210B] via-[#1B170A] to-[#081F15]',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    icon: <LayoutGrid className="w-5 h-5" />,
  },
  {
    key: 'wheel',
    titleVi: 'Vòng Quay May Mắn ROAR Reserve',
    titleEn: 'ROAR Reserve Lucky Wheel',
    shortVi: 'Vòng Quay',
    shortEn: 'Lucky Wheel',
    badgeVi: 'QUAY LÀ TRÚNG',
    badgeEn: 'INSTANT WIN',
    descVi: 'Quay vòng quay 8 ô phần thưởng mỗi ngày để nhận ngay mã giảm giá trực tiếp, cộng điểm thành viên hoặc quà cà phê đặc sản.',
    descEn: 'Spin the 8-slice prize wheel daily to win instant checkout promo codes, loyalty points, or specialty coffee gifts.',
    highlightVi: '1 lượt miễn phí mỗi ngày + đổi điểm quay thêm',
    highlightEn: '1 free daily spin + bonus point spins',
    rewardVi: 'Voucher giảm giá & Quà cà phê thật 100%',
    rewardEn: 'Real checkout vouchers & coffee prizes',
    accentGradient: 'from-[#004A26] via-[#00311A] to-[#111915]',
    iconBg: 'bg-[#C6A667]/25 text-[#F6DFA4] border-[#C6A667]/45',
    icon: <Disc3 className="w-5 h-5" />,
  },
  {
    key: 'shake',
    titleVi: 'Lắc Điện Thoại Săn Lộc Cao Nguyên',
    titleEn: 'Shake & Win Highland Drops',
    shortVi: 'Lắc Điện Thoại',
    shortEn: 'Shake & Win',
    badgeVi: 'CẢM BIẾN LẮC MOBILE',
    badgeEn: 'MOTION SHAKE',
    descVi: 'Lắc nhẹ điện thoại hoặc bấm nút lắc túi cà phê để rơi ra những gói quà bí mật và điểm thưởng ngẫu nhiên mỗi ngày.',
    descEn: 'Shake your phone or tap to rattle the coffee pouch and drop surprise reward packets and daily bonus points.',
    highlightVi: 'Hỗ trợ cảm biến chuyển động & chạm nhanh',
    highlightEn: 'Supports mobile motion sensor & quick tap',
    rewardVi: 'Quà rơi ngẫu nhiên & Điểm thưởng ngay',
    rewardEn: 'Instant drop rewards & bonus points',
    accentGradient: 'from-[#0D3226] via-[#082119] to-[#141E1A]',
    iconBg: 'bg-teal-500/20 text-teal-300 border-teal-400/40',
    icon: <Smartphone className="w-5 h-5" />,
  },
  {
    key: 'fortune',
    titleVi: 'Xin Xăm Gu Cà Phê Đầu Ngày',
    titleEn: 'Daily Coffee Fortune Stick',
    shortVi: 'Xin Xăm',
    shortEn: 'Fortune Stick',
    badgeVi: 'QUẺ VUI & GỢI Ý GU',
    badgeEn: 'FORTUNE & PAIRING',
    descVi: 'Lắc ống xăm tre rút quẻ may mắn theo 8 linh vật bản sắc ROAR kèm lời khuyên thưởng thức và quà tặng ẩn bên trong.',
    descEn: 'Shake the bamboo cylinder to draw your daily fortune paired with ROAR tasting notes and hidden gift rewards.',
    highlightVi: 'Quẻ thơ tiếng Việt/Anh + Gợi ý sản phẩm hợp gu',
    highlightEn: 'Bilingual fortune notes + Smart coffee pairing',
    rewardVi: 'Điểm thưởng + Mã ưu đãi hợp gu',
    rewardEn: 'Bonus points + Tailored promo code',
    accentGradient: 'from-[#2C1E0B] via-[#1C1308] to-[#0A1E15]',
    iconBg: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    icon: <ScrollText className="w-5 h-5" />,
  },
  {
    key: 'quiz',
    titleVi: 'Trắc Nghiệm Gu 8 Linh Vật Cà Phê',
    titleEn: '8 Roast Personalities Taste Quiz',
    shortVi: 'Gu 8 Linh Vật',
    shortEn: 'Taste Quiz',
    badgeVi: 'KHÁM PHÁ GU VỊ',
    badgeEn: 'TASTE DISCOVERY',
    descVi: 'Trả lời vài câu hỏi ngắn về thói quen uống cà phê để tìm ra dòng hạt hợp khẩu vị nhất trong 8 linh vật ROAR và nhận quà.',
    descEn: 'Answer quick flavor-preference questions to discover your signature match across ROAR’s 8 coffee personalities and claim a gift.',
    highlightVi: 'Gợi ý chính xác sản phẩm & thêm giỏ 1 chạm',
    highlightEn: 'Personalized roast match + 1-tap add to cart',
    rewardVi: 'Điểm thưởng + Voucher trải nghiệm vị mới',
    rewardEn: 'Points + First-tasting voucher',
    accentGradient: 'from-[#1D2B12] via-[#121D0B] to-[#0B1C14]',
    iconBg: 'bg-lime-500/20 text-lime-300 border-lime-400/40',
    icon: <HelpCircle className="w-5 h-5" />,
  },
  {
    key: 'memory',
    titleVi: 'Lật Thẻ Trí Nhớ Hạt Đặc Sản',
    titleEn: 'Specialty Coffee Memory Match',
    shortVi: 'Lật Thẻ',
    shortEn: 'Memory Match',
    badgeVi: 'RÈN TRÍ NHỚ',
    badgeEn: 'BRAIN CHALLENGE',
    descVi: 'Lật tìm các cặp thẻ dòng cà phê & dụng cụ pha chế trong thời gian ngắn nhất để mở khóa màn khó hơn và nhận thưởng.',
    descEn: 'Flip and match pairs of specialty roast and brewing cards against the clock to unlock higher tiers and earn points.',
    highlightVi: 'Nhiều cấp độ tăng dần · Lưu kỷ lục điểm',
    highlightEn: 'Multi-level progression · Saved best score',
    rewardVi: 'Điểm thành viên & Quà chinh phục',
    rewardEn: 'Member points & milestone prizes',
    accentGradient: 'from-[#0E2B35] via-[#0A1E26] to-[#0B1F16]',
    iconBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    icon: <Brain className="w-5 h-5" />,
  },
  {
    key: 'harvest',
    titleVi: 'Hứng Hạt Chín Mùa Thu Hoạch Cao Nguyên',
    titleEn: 'Highland Cherry Harvest Catch',
    shortVi: 'Hứng Hạt',
    shortEn: 'Harvest',
    badgeVi: 'PHẢN XẠ NHANH',
    badgeEn: 'ARCADE CATCH',
    descVi: 'Di chuyển giỏ mây hứng những trái cà phê chín mọng từ núi cao Lâm Đồng & Đắk Lắk, né vật cản để đạt điểm kỷ lục.',
    descEn: 'Slide the woven basket to catch ripe highland coffee cherries from Lam Dong & Dak Lak while dodging obstacles.',
    highlightVi: 'Điều khiển mượt trên cả chạm mobile & bàn phím',
    highlightEn: 'Smooth touch & keyboard arcade controls',
    rewardVi: 'Điểm thưởng theo thành tích & Quà mùa vụ',
    rewardEn: 'Score-based points & harvest rewards',
    accentGradient: 'from-[#2A1D0D] via-[#1B1208] to-[#081F15]',
    iconBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/40',
    icon: <Sprout className="w-5 h-5" />,
  },
  {
    key: 'mystery',
    titleVi: 'Mở Hộp Bí Ẩn ROAR Treasure Box',
    titleEn: 'ROAR Mystery Treasure Box',
    shortVi: 'Hộp Bí Ẩn',
    shortEn: 'Mystery Box',
    badgeVi: 'RƯƠNG QUÀ BÍ MẬT',
    badgeEn: 'MYSTERY PRIZES',
    descVi: 'Chọn 1 trong 3 chiếc rương đồng-vàng để giải mã phần thưởng bất ngờ từ điểm tích lũy đến voucher giảm sâu.',
    descEn: 'Pick one of three brass-and-gold chests to unbox surprise perks ranging from bonus points to deep checkout discounts.',
    highlightVi: 'Mở rương hồi hộp · Trúng thưởng minh bạch',
    highlightEn: 'Instant chest reveal · Verified rewards',
    rewardVi: 'Voucher bí mật & Điểm thưởng ROAR',
    rewardEn: 'Mystery vouchers & ROAR points',
    accentGradient: 'from-[#2E2212] via-[#1A140B] to-[#0A1C14]',
    iconBg: 'bg-[#C6A667]/25 text-[#F6DFA4] border-[#C6A667]/45',
    icon: <PackageOpen className="w-5 h-5" />,
  },
];

interface HeroMetricCarouselItem {
  id?: string;
  value: string;
  dot: string;
  titleVi: string;
  titleEn: string;
  subVi: string;
  subEn: string;
  to: string;
}

const HeroMetricsCarousel: React.FC<{
  items: HeroMetricCarouselItem[];
  lang: 'vi' | 'en';
  t: (vi: string, en: string) => string;
  localePath: (p: string) => string;
}> = React.memo(({ items, lang, t, localePath }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const manualPausedRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const movedDuringDragRef = useRef(false);
  const [manualPaused, setManualPaused] = useState(false);

  const scheduleResume = (delayMs = 1500) => {
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = window.setTimeout(() => {
      if (!manualPausedRef.current && !draggingRef.current) {
        pausedRef.current = false;
      }
    }, delayMs);
  };

  useEffect(() => {
    manualPausedRef.current = manualPaused;
    if (manualPaused) {
      pausedRef.current = true;
    } else {
      pausedRef.current = false;
    }
  }, [manualPaused]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || items.length === 0) return;

    // Position track at the start of the middle copy so both left & right swipes have full runway immediately
    const initMiddle = () => {
      const seg = el.scrollWidth / 3;
      if (seg > 0 && el.scrollLeft < 10) {
        el.scrollLeft = seg;
      }
    };
    initMiddle();

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTs = 0;
    let carryPx = 0;
    const speedPxPerSec = 32;

    const step = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min((ts - lastTs) / 1000, 0.08);
      lastTs = ts;

      const seg = el.scrollWidth / 3;
      if (!pausedRef.current && !manualPausedRef.current && !draggingRef.current && seg > 16) {
        carryPx += speedPxPerSec * dt;
        if (carryPx >= 0.5) {
          const delta = Math.floor(carryPx);
          carryPx -= delta;
          el.scrollLeft += delta;
          if (el.scrollLeft >= seg * 2) {
            el.scrollLeft -= seg;
          } else if (el.scrollLeft < seg * 0.5) {
            el.scrollLeft += seg;
          }
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    };
  }, [items.length]);

  const wrapScrollEdges = () => {
    const el = trackRef.current;
    if (!el) return;
    const seg = el.scrollWidth / 3;
    if (seg <= 16) return;
    if (el.scrollLeft >= seg * 2) {
      el.scrollLeft -= seg;
    } else if (el.scrollLeft <= seg * 0.25) {
      el.scrollLeft += seg;
    }
  };

  const nudge = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    pausedRef.current = true;
    const seg = el.scrollWidth / 3;
    const stepPx = 196;
    if (seg > 16) {
      if (direction === -1 && el.scrollLeft < seg * 0.6) {
        el.scrollLeft += seg;
      } else if (direction === 1 && el.scrollLeft >= seg * 1.85) {
        el.scrollLeft -= seg;
      }
    }
    el.scrollBy({ left: direction * stepPx, behavior: 'smooth' });
    scheduleResume(2000);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !trackRef.current) return;
    draggingRef.current = true;
    movedDuringDragRef.current = false;
    pausedRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartScrollRef.current = trackRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !trackRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6) {
      movedDuringDragRef.current = true;
    }
    const el = trackRef.current;
    const seg = el.scrollWidth / 3;
    let nextScroll = dragStartScrollRef.current - dx;
    if (seg > 16) {
      if (nextScroll < seg * 0.35) {
        nextScroll += seg;
        dragStartScrollRef.current += seg;
      } else if (nextScroll >= seg * 2) {
        nextScroll -= seg;
        dragStartScrollRef.current -= seg;
      }
    }
    el.scrollLeft = nextScroll;
  };

  const endMouseDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    scheduleResume(1200);
  };

  if (items.length === 0) return null;

  return (
    <section
      aria-label={t('Điểm nhấn ROAR', 'ROAR Highlights')}
      className="relative bg-[#0B2318] dark:bg-[#09140F] border-b border-[#C6A667]/20 text-white"
      onTouchStart={(e) => {
        e.stopPropagation();
        pausedRef.current = true;
      }}
      onTouchEnd={(e) => {
        e.stopPropagation();
        scheduleResume(1500);
      }}
      onTouchCancel={(e) => {
        e.stopPropagation();
        scheduleResume(1500);
      }}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 sm:py-3.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#C6A667] whitespace-nowrap">
              {t('Điểm nhấn ROAR', 'ROAR Highlights')}
            </span>
            <span className="hidden sm:inline text-[11px] text-white/45 truncate">
              · {t('Cuộn độc lập · Kéo hoặc bấm mũi tên để xem nhanh', 'Independent ribbon · Drag or tap arrows to browse')}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label={t('Cuộn sang trái', 'Scroll highlights left')}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-[#C6A667] text-white hover:text-[#111111] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setManualPaused((p) => !p)}
              aria-label={manualPaused ? t('Tiếp tục chạy băng chuyền', 'Resume highlights') : t('Tạm dừng băng chuyền', 'Pause highlights')}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-[#C6A667] text-white hover:text-[#111111] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              {manualPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label={t('Cuộn sang phải', 'Scroll highlights right')}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-[#C6A667] text-white hover:text-[#111111] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          onScroll={wrapScrollEdges}
          onMouseEnter={() => {
            pausedRef.current = true;
          }}
          onMouseLeave={() => {
            endMouseDrag();
            if (!manualPausedRef.current) pausedRef.current = false;
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={endMouseDrag}
          className="relative flex overflow-x-auto no-scrollbar select-none cursor-grab active:cursor-grabbing touch-pan-x [mask-image:linear-gradient(to_right,transparent,black_2%,black_98%,transparent)]"
        >
          {[0, 1, 2].map((dup) => (
            <div key={dup} className="flex items-stretch gap-2.5 pr-2.5 shrink-0" aria-hidden={dup !== 1}>
              {items.map((item, idx) => (
                <Link
                  key={`${dup}-${item.id || idx}`}
                  to={localePath(item.to)}
                  draggable={false}
                  onClick={(e) => {
                    if (movedDuringDragRef.current) {
                      e.preventDefault();
                      movedDuringDragRef.current = false;
                    }
                  }}
                  className="group w-[178px] sm:w-[208px] shrink-0 p-2.5 sm:p-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.13] border border-white/12 hover:border-[#C6A667]/65 transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="font-mono text-sm sm:text-base font-bold text-[#C6A667] tabular-nums group-hover:scale-105 transition-transform origin-left">
                      {item.value}
                    </span>
                    <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                  </div>
                  <span className="block text-[11.5px] font-semibold text-white leading-tight mt-0.5 truncate">
                    {lang === 'vi' ? item.titleVi : item.titleEn}
                  </span>
                  <span className="block text-[10.5px] text-[#F8F5EF]/70 mt-0.5 truncate">
                    {lang === 'vi' ? item.subVi : item.subEn}
                  </span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});

const HeroBannerSlider: React.FC<{
  slides: HeroSlideConfig[];
  lang: 'vi' | 'en';
  t: (vi: string, en: string) => string;
  localePath: (p: string) => string;
}> = React.memo(({ slides, lang, t, localePath }) => {
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const isCarouselPaused = heroPaused || userPaused;

  useEffect(() => {
    if (isCarouselPaused || slides.length <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isCarouselPaused, slides.length]);

  if (slides.length === 0) return null;

  const safeHeroIdx = heroIdx % slides.length;
  const activeSlide = slides[safeHeroIdx];

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || slides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 45) {
      setHeroIdx((prev) => (delta < 0 ? (prev + 1) % slides.length : (prev - 1 + slides.length) % slides.length));
    }
    touchStartX.current = null;
  };

  return (
    <section
      aria-label={t('Banner nổi bật ROAR COFFEE', 'ROAR COFFEE Hero Banner')}
      className={`relative ${activeSlide.surfaceClass} text-white overflow-hidden transition-colors duration-700`}
      onMouseEnter={() => setHeroPaused(true)}
      onMouseLeave={() => setHeroPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-5 pb-5 lg:pt-8 lg:pb-7 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
          <div className="flex items-center justify-between gap-3">
            <AdaptiveLogo variant="horizontal" surface="dark" size="sm" />
            <span className="font-mono text-[11px] text-[#C6A667]/90 border border-[#C6A667]/30 px-2 py-0.5 rounded tabular-nums">
              {String(safeHeroIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
          </div>

          <div key={activeSlide.id} className="space-y-4 transition-opacity duration-500">
            <div className="space-y-2 sm:space-y-2.5 min-h-[144px] sm:min-h-[184px] flex flex-col justify-center">
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#C6A667] leading-snug pt-0.5">
                {lang === 'vi' ? activeSlide.badgeVi : activeSlide.badgeEn}
              </p>
              <h1 className="text-[clamp(1.45rem,2.85vw,2.5rem)] leading-[1.24] font-bold tracking-tight text-balance pt-0.5 pb-0.5">
                {lang === 'vi' ? activeSlide.titleVi : activeSlide.titleEn}
              </h1>
              <p className="text-xs sm:text-sm text-[#F8F5EF]/82 leading-relaxed max-w-xl pt-0.5 line-clamp-3">
                {lang === 'vi' ? activeSlide.descVi : activeSlide.descEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={localePath(activeSlide.primaryTo)}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 sm:px-5 py-2.5 bg-[#C6A667] text-[#111111] font-semibold text-xs sm:text-sm rounded-lg hover:bg-[#d4b67a] transition-colors whitespace-nowrap"
              >
                <span>{lang === 'vi' ? activeSlide.primaryCtaVi : activeSlide.primaryCtaEn}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {activeSlide.secondaryCtaVi && activeSlide.secondaryTo && (
                <Link
                  to={localePath(activeSlide.secondaryTo)}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 sm:px-5 py-2.5 border border-white/30 text-white font-medium text-xs sm:text-sm rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <span>{lang === 'vi' ? activeSlide.secondaryCtaVi : activeSlide.secondaryCtaEn}</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Uniform Aspect Ratio Hero Media Frame */}
        <div className="lg:col-span-6 w-full">
          <div className="relative w-full aspect-[16/10] sm:aspect-[4/3] max-h-[360px] rounded-xl overflow-hidden border border-[#C6A667]/25 bg-black/25">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                aria-hidden={idx !== safeHeroIdx}
                className={`absolute inset-0 transition-all duration-700 ease-out ${
                  idx === safeHeroIdx ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
                }`}
              >
                <MediaImage
                  imageKey={slide.imageKey}
                  alt={lang === 'vi' ? slide.titleVi : slide.titleEn}
                  className="w-full h-full object-cover object-center"
                  priority={idx === 0}
                />
              </div>
            ))}
            <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/80 via-black/10 to-transparent flex items-end justify-between gap-3 p-4">
              <p className="text-[11px] sm:text-xs text-[#F8F5EF]/90 max-w-md line-clamp-2">
                {lang === 'vi' ? activeSlide.captionVi : activeSlide.captionEn}
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  aria-label={userPaused ? t('Tiếp tục chạy banner', 'Resume banner') : t('Tạm dừng banner', 'Pause banner')}
                  className="w-8 h-8 rounded-full bg-black/55 border border-white/25 text-white flex items-center justify-center hover:bg-[#C6A667] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  {userPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIdx((prev) => (prev - 1 + slides.length) % slides.length)}
                  aria-label={t('Banner trước', 'Previous banner')}
                  className="w-8 h-8 rounded-full bg-black/55 border border-white/25 text-white flex items-center justify-center hover:bg-[#C6A667] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIdx((prev) => (prev + 1) % slides.length)}
                  aria-label={t('Banner tiếp theo', 'Next banner')}
                  className="w-8 h-8 rounded-full bg-black/55 border border-white/25 text-white flex items-center justify-center hover:bg-[#C6A667] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Hero Banner Selector Tabs with Dynamic Progress Track */}
      <div className="border-t border-white/10 bg-black/15">
        <div
          className={`max-w-[1280px] mx-auto px-4 sm:px-6 py-2 grid gap-2 ${
            slides.length >= 6
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              : slides.length === 5
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                : slides.length === 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {slides.map((slide, idx) => {
            const active = idx === safeHeroIdx;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setHeroIdx(idx)}
                className={`relative overflow-hidden text-left px-3 py-2 rounded-lg border text-[11px] sm:text-xs transition-all cursor-pointer ${
                  active
                    ? 'bg-[#C6A667] text-[#111111] border-[#C6A667] font-semibold'
                    : 'bg-white/5 text-white/75 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="block truncate">{lang === 'vi' ? slide.tabLabelVi : slide.tabLabelEn}</span>
                {active && !isCarouselPaused && (
                  <span
                    key={`prog-${safeHeroIdx}`}
                    className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#003D25]/60 animate-hero-progress"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
});

export const HomePage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { personalities, settings, formatPrice, addToCart, showToast, theme, apiFetch } = useStore();

  const heroSlides = useMemo(
    () => parseHeroSlides(settings.cms_hero_slides_json).filter((s) => s.visible !== false),
    [settings.cms_hero_slides_json]
  );
  const rawHeroMetrics = useMemo(
    () => parseHeroMetrics(settings.cms_hero_metrics_json).filter((m) => m.visible !== false),
    [settings.cms_hero_metrics_json]
  );

  const [allCatalogProducts, setAllCatalogProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [giftVouchers, setGiftVouchers] = useState<Product[]>([]);
  const [liveGameConfigs, setLiveGameConfigs] = useState<GameConfigRecord[]>(DEFAULT_GAME_CONFIGS);
  const [giftOpen, setGiftOpen] = useState(false);
  const [gamesShowcaseOpen, setGamesShowcaseOpen] = useState(false);
  const [selectedShowcaseCat, setSelectedShowcaseCat] = useState<GameCategoryKey>('all');
  const [selectedShowcaseGame, setSelectedShowcaseGame] = useState<GameKey>('roarroasterytycoon');
  const [articles, setArticles] = useState<any[]>([]);
  const [totalJournalCount, setTotalJournalCount] = useState<number>(50);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [marketSnapshot, setMarketSnapshot] = useState<MarketPricesResponse | null>(null);
  const categoryTrackRef = useRef<HTMLDivElement | null>(null);
  const categoryPausedRef = useRef(false);
  const categoryResumeTimerRef = useRef<number | null>(null);

  // Quick interactive Green Coffee selector
  const [gcType, setGcType] = useState('RO');
  const [gcScreen, setGcScreen] = useState('S18');
  const [gcProc, setGcProc] = useState('HON');
  const [activePersonalitySlug, setActivePersonalitySlug] = useState<string>('tiger');
  const [experienceTab, setExperienceTab] = useState<'featured' | 'shop' | 'community' | 'play' | 'all'>('featured');
  const [atelierOpen, setAtelierOpen] = useState(false);
  const [labCommunityOpen, setLabCommunityOpen] = useState(false);
  const [seoHubsOpen, setSeoHubsOpen] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        setAllCatalogProducts(list || []);
        setFeaturedProducts(list.filter((p: Product) => p.category !== 'green_bean' && p.sub_category !== 'Gift Voucher').slice(0, 4));
        setGiftVouchers(list.filter((p: Product) => p.sub_category === 'Gift Voucher').sort((a: Product, b: Product) => a.price_vnd - b.price_vnd));
      })
      .catch(() => {});
    fetchJournalWithFallback()
      .then((list) => {
        setTotalJournalCount(list.length || 50);
        setArticles(list.slice(0, 3));
      })
      .catch(() => {});
    fetchPromotionsWithFallback()
      .then((list) => setPromotions(list.slice(0, 4)))
      .catch(() => {});
    apiFetch('/api/market-prices')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: MarketPricesResponse | null) => {
        if (json && json.futures && json.vietnam) {
          setMarketSnapshot(json);
        }
      })
      .catch(() => {});
    apiFetch('/api/games')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { configs?: GameConfigRecord[] } | null) => {
        if (Array.isArray(json?.configs) && json.configs.length > 0) {
          setLiveGameConfigs(json.configs);
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  const allHomeGames = useMemo<HomeGameShowcaseItem[]>(() => {
    const showcaseByKey = new Map<string, HomeGameShowcaseItem>(
      HOME_GAMES_SHOWCASE.map((item) => [item.key, item])
    );
    const activeConfigs = (liveGameConfigs.length > 0 ? liveGameConfigs : DEFAULT_GAME_CONFIGS).filter(
      (cfg) => cfg.active !== 0
    );
    const configByKey = new Map<string, GameConfigRecord>(
      activeConfigs.map((cfg) => [cfg.game_key, cfg])
    );

    const ordered: HomeGameShowcaseItem[] = [];
    const seen = new Set<string>();

    // Keep curated featured games first (in showcase priority order)
    for (const item of HOME_GAMES_SHOWCASE) {
      const liveCfg = configByKey.get(item.key);
      if (liveGameConfigs.length > 0 && !liveCfg && !DEFAULT_GAME_CONFIGS.some((d) => d.game_key === item.key)) {
        continue;
      }
      ordered.push(
        liveCfg
          ? {
              ...item,
              titleVi: liveCfg.title_vi || item.titleVi,
              titleEn: liveCfg.title_en || item.titleEn,
            }
          : item
      );
      seen.add(item.key);
    }

    // Automatically append EVERY additional game from DEFAULT_GAME_CONFIGS or /api/games
    for (const cfg of activeConfigs) {
      const gKey = cfg.game_key as GameKey;
      if (seen.has(gKey)) continue;
      seen.add(gKey);
      const cat = GAME_CATEGORY_MAP[gKey] || 'action';
      const fallbackIcon =
        cat === 'puzzle' ? (
          <LayoutGrid className="w-5 h-5" />
        ) : cat === 'brain' ? (
          <Brain className="w-5 h-5" />
        ) : cat === 'lucky' ? (
          <Sparkles className="w-5 h-5" />
        ) : (
          <Gamepad2 className="w-5 h-5" />
        );
      const shortVi = (cfg.title_vi || gKey).split('·')[0].trim();
      const shortEn = (cfg.title_en || gKey).split('·')[0].trim();
      const preset = showcaseByKey.get(gKey);
      ordered.push(
        preset || {
          key: gKey,
          titleVi: cfg.title_vi || shortVi,
          titleEn: cfg.title_en || shortEn,
          shortVi,
          shortEn,
          badgeVi: 'ROAR PLAY & WIN',
          badgeEn: 'ROAR PLAY & WIN',
          descVi: cfg.subtitle_vi || 'Trò chơi giải trí săn điểm ROAR, voucher giảm giá và quà cà phê đặc sản.',
          descEn: cfg.subtitle_en || 'Play to earn ROAR loyalty points, discount vouchers, and specialty coffee gifts.',
          highlightVi: 'Tự lưu tiến trình · Bảng xếp hạng & Quà thật',
          highlightEn: 'Auto-saved progress · Leaderboard & Real Prizes',
          rewardVi: 'Điểm thưởng + Voucher ROAR + Quà Cà Phê',
          rewardEn: 'ROAR Points + Discount Vouchers + Coffee Gifts',
          accentGradient: 'from-[#0C2F1E] via-[#092115] to-[#231B0E]',
          iconBg: 'bg-[#C6A667]/20 text-[#FDE68A] border-[#C6A667]/40',
          icon: fallbackIcon,
        }
      );
    }

    return ordered;
  }, [liveGameConfigs]);

  const totalGamesCount = allHomeGames.length;

  const catalogStats = useMemo(() => {
    const totalProducts = allCatalogProducts.length || 65;
    const totalSkus =
      allCatalogProducts.reduce((sum, p) => sum + Math.max(1, Array.isArray(p.variants) ? p.variants.length : 1), 0) ||
      222;
    const roastedCount =
      allCatalogProducts.filter((p) => p.category === 'roasted' && p.sub_category !== 'Gift Voucher').length || 11;
    const roastedBeansCount = allCatalogProducts.filter((p) => p.category === 'roasted_beans').length || 9;
    const dripBagList = allCatalogProducts.filter((p) => p.category === 'drip_bag');
    const dripBagCount = dripBagList.length || 3;
    const dripBagSkus =
      dripBagList.reduce((sum, p) => sum + Math.max(1, Array.isArray(p.variants) ? p.variants.length : 1), 0) || 6;
    const greenBeanCount = allCatalogProducts.filter((p) => p.category === 'green_bean').length || 27;
    const instantCount = allCatalogProducts.filter((p) => p.category === 'instant').length || 5;
    const pepperCount = allCatalogProducts.filter((p) => p.category === 'pepper').length || 6;
    const voucherCount = giftVouchers.length || 4;
    return {
      totalProducts,
      totalSkus,
      roastedCount,
      roastedBeansCount,
      dripBagCount,
      dripBagSkus,
      greenBeanCount,
      instantCount,
      pepperCount,
      voucherCount,
    };
  }, [allCatalogProducts, giftVouchers.length]);

  const heroMetrics = useMemo(() => {
    const vnAvg = marketSnapshot?.vietnam?.average?.priceVndPerKg;
    return rawHeroMetrics.map((m) => {
      if (m.id === 'hm-1' && allCatalogProducts.length > 0) {
        return {
          ...m,
          value: `${catalogStats.totalProducts} SP`,
          titleVi: `Danh mục ${catalogStats.totalSkus} SKU`,
          titleEn: `${catalogStats.totalProducts} Items · ${catalogStats.totalSkus} SKUs`,
        };
      }
      if (m.id === 'hm-6' || m.to === '/play') {
        return {
          ...m,
          value: `${totalGamesCount} Game`,
        };
      }
      if (m.to === '/gia-thi-truong' && typeof vnAvg === 'number' && vnAvg > 0) {
        return {
          ...m,
          value: `${formatMarketNumber(vnAvg, lang, 0)}đ`,
          titleVi: 'Cà phê Tây Nguyên / kg',
          titleEn: 'Vietnam Coffee / kg',
        };
      }
      return m;
    });
  }, [rawHeroMetrics, allCatalogProducts.length, catalogStats.totalProducts, catalogStats.totalSkus, marketSnapshot, lang, totalGamesCount]);

  // Hero banner auto-rotation is isolated inside HeroBannerSlider so flipping slides never touches HomePage or HeroMetricsCarousel.

  useEffect(() => {
    const el = categoryTrackRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTs = 0;
    let carryPx = 0;
    const speedPxPerSec = 28; // Slow, smooth gallery glide

    const step = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min((ts - lastTs) / 1000, 0.08);
      lastTs = ts;

      if (!categoryPausedRef.current && el.scrollWidth > el.clientWidth + 8) {
        carryPx += speedPxPerSec * dt;
        if (carryPx >= 0.5) {
          const delta = Math.floor(carryPx);
          carryPx -= delta;
          el.scrollLeft += delta;
          const halfWidth = el.scrollWidth / 2;
          if (halfWidth > 0 && el.scrollLeft >= halfWidth) {
            el.scrollLeft -= halfWidth;
          }
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (categoryResumeTimerRef.current) {
        window.clearTimeout(categoryResumeTimerRef.current);
      }
    };
  }, []);

  const nudgeCategoryCarousel = (direction: -1 | 1) => {
    const el = categoryTrackRef.current;
    if (!el) return;
    categoryPausedRef.current = true;
    const halfWidth = el.scrollWidth / 2;
    if (direction === -1 && el.scrollLeft < 260 && halfWidth > 0) {
      el.scrollLeft += halfWidth;
    } else if (direction === 1 && halfWidth > 0 && el.scrollLeft >= halfWidth) {
      el.scrollLeft -= halfWidth;
    }
    el.scrollBy({ left: direction * 252, behavior: 'smooth' });
    if (categoryResumeTimerRef.current) {
      window.clearTimeout(categoryResumeTimerRef.current);
    }
    categoryResumeTimerRef.current = window.setTimeout(() => {
      categoryPausedRef.current = false;
    }, 1800);
  };

  const selectedGreenSku = `${gcType}-${gcScreen}-${gcProc}`;
  const selectedGreenSlug = `green-${gcType.toLowerCase()}-${gcScreen.toLowerCase()}-${gcProc.toLowerCase()}`;

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] transition-colors">
      {/* 1. INDEPENDENT MULTI-SLIDE HERO BANNER */}
      <HeroBannerSlider
        slides={heroSlides}
        lang={lang}
        t={t}
        localePath={localePath}
      />

      {/* 1B. DECOUPLED FULL-WIDTH ROAR HIGHLIGHTS CAROUSEL (ZERO COUPLING WITH HERO BANNER) */}
      <HeroMetricsCarousel
        items={heroMetrics}
        lang={lang}
        t={t}
        localePath={localePath}
      />

      {/* 1C. 5-SECOND 3-PATH INTENT ROUTER (Trial 99K · Daily/Office -15% · Café Wholesale & Corporate VAT) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 pb-1 space-y-3">
        <QuickReorderRefillBar />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link
            to={localePath('/dung-thu-99k')}
            className="group rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-white dark:bg-[#14201A] hover:border-[#00552B] dark:hover:border-[#C6A667] p-4 flex items-center justify-between gap-3 transition shadow-xs"
          >
            <div className="space-y-1 min-w-0">
              <p className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('LỐI 1 · DÙNG THỬ LẦN ĐẦU', 'PATH 1 · FIRST-TIME TRIAL')}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-white group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition">
                {t('Bộ Dùng Thử 3 Gu Rang Mộc · 99K', '3-Roast Trial Kit · 99K VND')}
              </h2>
              <p className="text-xs text-[#202020]/65 dark:text-white/65 line-clamp-1">
                {t('Tìm đúng gu Phin / Espresso sạch chỉ trong 3 ngày · Freeship', 'Find your exact Phin or Espresso roast · Free delivery')}
              </p>
            </div>
            <span className="w-9 h-9 rounded-lg bg-[#00552B] text-[#C6A667] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <div className="rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-white dark:bg-[#14201A] p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="space-y-1 min-w-0">
              <p className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('LỐI 2 · UỐNG HẰNG NGÀY & VĂN PHÒNG', 'PATH 2 · DAILY & OFFICE -15%')}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-white">
                {t('Rang Mới 48h · Định Kỳ Giảm Đến 15%', 'Fresh 48h Roast · Auto-Pilot -15%')}
              </h2>
              <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs font-semibold">
                <Link to={localePath('/mua-ngay')} className="text-[#00552B] dark:text-[#7CE0A8] hover:underline inline-flex items-center gap-1">
                  {t('Mua nhanh 30s', 'Quick Buy')} <ArrowRight className="w-3 h-3" />
                </Link>
                <span className="opacity-30">·</span>
                <Link to={localePath('/subscriptions')} className="text-[#9B7830] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1">
                  {t('Gói định kỳ -15%', 'Subscribe -15%')} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
            <span className="w-9 h-9 rounded-lg bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4" />
            </span>
          </div>

          <div className="rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-[#003D25] text-white p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="space-y-1 min-w-0">
              <p className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#C6A667]">
                {t('LỐI 3 · QUÁN CAFÉ SỈ & QUÀ TẶNG VAT', 'PATH 3 · CAFÉ WHOLESALE & B2B VAT')}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-white">
                {t('Báo Giá Sỉ Tại Xưởng & Hộp Quà In Logo', 'Direct Roastery Wholesale & Corporate Gifts')}
              </h2>
              <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs font-semibold">
                <Link to={localePath('/bao-gia-si')} className="text-[#E6CC93] hover:underline inline-flex items-center gap-1">
                  {t('Nhận giá sỉ', 'Wholesale Quote')} <ArrowRight className="w-3 h-3" />
                </Link>
                <span className="opacity-35">·</span>
                <Link to={localePath('/qua-tang-doanh-nghiep')} className="text-[#7CE0A8] hover:underline inline-flex items-center gap-1">
                  {t('Quà doanh nghiệp', 'Corporate Gifts')} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
            <span className="w-9 h-9 rounded-lg bg-[#C6A667] text-[#0E1512] flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </span>
          </div>
        </div>
      </section>

      {/* TIME-OF-DAY CHILL COFFEE RITUAL & UNIFIED QUICK-JUMP RIBBON */}
      <LazyViewportSection minHeight="72px" rootMargin="360px 0px">
        <DailyChillRitualBar />
      </LazyViewportSection>

      {/* COMPACT LIVE MARKET PRICES SNAPSHOT STRIP */}
      {(() => {
        const vnAvg = marketSnapshot?.vietnam?.average;
        const robustaTop = marketSnapshot?.futures?.robustaLondon?.rows?.[0];
        const arabicaTop = marketSnapshot?.futures?.arabicaNewYork?.rows?.[0];
        const pepperDom = marketSnapshot?.vietnam?.domesticPepper?.rows?.[0];
        const fxSell = marketSnapshot?.exchangeRate?.sell;
        const hasAnyLivePrice = Boolean(
          vnAvg?.priceVndPerKg || robustaTop?.price || arabicaTop?.price || pepperDom?.priceVndPerKg || fxSell
        );
        if (!hasAnyLivePrice) return null;

        const deltaCls = (v: number | null | undefined) =>
          typeof v === 'number' && v > 0
            ? 'text-emerald-700 dark:text-emerald-400'
            : typeof v === 'number' && v < 0
              ? 'text-red-700 dark:text-red-400'
              : 'text-[#202020]/60 dark:text-[#F1EFEA]/60';

        return (
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-3 pb-1">
            <div className="rounded-xl border border-[#00552B]/15 dark:border-[#C6A667]/25 bg-white dark:bg-[#14201A] px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] shrink-0">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
                <div className="leading-tight">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                    {t('Giá thị trường hôm nay', 'Today’s Market Prices')}
                  </p>
                  <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 whitespace-nowrap">
                    {t('Tham khảo nông sản · Độc lập với /shop', 'Commodity reference · Separate from /shop')}
                  </p>
                </div>
              </div>

              <div className="min-w-0 flex-1 overflow-x-auto no-scrollbar py-0.5">
                <div className="flex items-center gap-2 w-max lg:mx-auto">
                {vnAvg?.priceVndPerKg && (
                  <Link
                    to={localePath('/gia-thi-truong?tab=vietnam')}
                    className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 hover:border-[#00552B]/40 text-[11px] flex items-center gap-1.5"
                  >
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 font-medium">{t('Tây Nguyên', 'Vietnam')}:</span>
                    <span className="font-mono font-bold tabular-nums">{formatMarketNumber(vnAvg.priceVndPerKg, lang, 0)}₫/kg</span>
                    {vnAvg.changeVnd !== null && (
                      <span className={`font-mono font-semibold tabular-nums ${deltaCls(vnAvg.changeVnd)}`}>
                        {formatSignedChange(vnAvg.changeVnd, lang, 0)}
                      </span>
                    )}
                  </Link>
                )}
                {robustaTop?.price && (
                  <Link
                    to={localePath('/gia-thi-truong?tab=futures')}
                    className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 hover:border-[#00552B]/40 text-[11px] flex items-center gap-1.5"
                  >
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 font-medium">Robusta ({robustaTop.maturityLabel}):</span>
                    <span className="font-mono font-bold tabular-nums">${formatMarketNumber(robustaTop.price, lang, 0)}</span>
                    {robustaTop.changeAbs !== null && (
                      <span className={`font-mono font-semibold tabular-nums ${deltaCls(robustaTop.changeAbs)}`}>
                        {formatSignedChange(robustaTop.changeAbs, lang, 0)}
                      </span>
                    )}
                  </Link>
                )}
                {arabicaTop?.price && (
                  <Link
                    to={localePath('/gia-thi-truong?tab=futures')}
                    className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 hover:border-[#00552B]/40 text-[11px] flex items-center gap-1.5"
                  >
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 font-medium">Arabica ({arabicaTop.maturityLabel}):</span>
                    <span className="font-mono font-bold tabular-nums">{formatMarketNumber(arabicaTop.price, lang, 2)}¢</span>
                    {arabicaTop.changeAbs !== null && (
                      <span className={`font-mono font-semibold tabular-nums ${deltaCls(arabicaTop.changeAbs)}`}>
                        {formatSignedChange(arabicaTop.changeAbs, lang, 2)}
                      </span>
                    )}
                  </Link>
                )}
                {pepperDom?.priceVndPerKg && (
                  <Link
                    to={localePath('/gia-thi-truong?tab=pepper')}
                    className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 hover:border-[#00552B]/40 text-[11px] flex items-center gap-1.5"
                  >
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 font-medium">{t('Hồ tiêu', 'Pepper')}:</span>
                    <span className="font-mono font-bold tabular-nums">{formatMarketNumber(pepperDom.priceVndPerKg, lang, 0)}₫/kg</span>
                    {pepperDom.changeVnd !== null && (
                      <span className={`font-mono font-semibold tabular-nums ${deltaCls(pepperDom.changeVnd)}`}>
                        {formatSignedChange(pepperDom.changeVnd, lang, 0)}
                      </span>
                    )}
                  </Link>
                )}
                {fxSell && (
                  <Link
                    to={localePath('/gia-thi-truong?tab=vietnam')}
                    className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 hover:border-[#00552B]/40 text-[11px] flex items-center gap-1.5"
                  >
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 font-medium">USD/VND:</span>
                    <span className="font-mono font-bold tabular-nums">{formatMarketNumber(fxSell, lang, 0)}</span>
                  </Link>
                )}
                </div>
              </div>

              <Link
                to={localePath('/gia-thi-truong')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0 self-end lg:self-center"
              >
                <span>{t('Xem 5 bảng giá', 'All 5 Tables')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>
        );
      })()}

      {/* CLEAN 2-COLUMN EDITORIAL FEATURE SPLIT: ROAR PLAY & WIN (DYNAMIC GAMES) + GIFT VOUCHERS */}
      <section id="games-launcher" className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-3 pb-1 scroll-mt-24">
        {(() => {
          const filteredShowcaseItems =
            selectedShowcaseCat === 'all'
              ? allHomeGames
              : allHomeGames.filter((g) => (GAME_CATEGORY_MAP[g.key] || 'action') === selectedShowcaseCat);
          const activeShowcase =
            allHomeGames.find((g) => g.key === selectedShowcaseGame) ||
            filteredShowcaseItems[0] ||
            allHomeGames[0];

          return (
            <div className="space-y-3">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* First (Left 5 Cols): ROAR Gift Vouchers & Daily Check-in */}
                <div className="lg:col-span-5 rounded-2xl border border-[#C6A667]/35 bg-[#FAF7F0] dark:bg-[#16221C] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D32] dark:text-[#C6A667]">
                      <Gift className="w-4 h-4 shrink-0" />
                      <span>{t('QUÀ TẶNG & ĐIỂM THƯỞNG', 'GIFTS & MEMBER REWARDS')}</span>
                    </span>
                    <h2 className="text-base sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                      {t('Thẻ Quà Tặng ROAR Gift Voucher', 'ROAR Coffee Gift Vouchers')}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                      {t(
                        'Mệnh giá 50.000 · 100.000 · 500.000 · 1.000.000₫ · E-Voucher gửi tức thì & Thẻ cứng ép kim sang trọng.',
                        'Denominations 50.000 · 100.000 · 500.000 · 1.000.000 VND · Instant digital E-Voucher & foil-stamped physical card.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {giftVouchers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setGiftOpen((prev) => {
                            const next = !prev;
                            if (next) setGamesShowcaseOpen(false);
                            return next;
                          });
                        }}
                        aria-expanded={giftOpen}
                        className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>{giftOpen ? t('Đóng danh sách', 'Hide Vouchers') : t('Xem 4 mệnh giá', 'View 4 Values')}</span>
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${giftOpen ? 'rotate-180' : ''}`} />
                      </button>
                    )}
                    <Link
                      to={localePath('/account?tab=rewards')}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#00552B] dark:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap py-1.5"
                    >
                      <Award className="w-4 h-4 shrink-0" />
                      <span>{t('Điểm danh +100đ →', 'Daily Check-in +100 pts →')}</span>
                    </Link>
                  </div>
                </div>

                {/* Second (Right 7 Cols): ROAR Play & Win — directly above the full expandable game showcase */}
                <div className="lg:col-span-7 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667]">
                        <Gamepad2 className="w-4 h-4 shrink-0" />
                        <span>
                          {t(
                            `ROAR PLAY & WIN · ${totalGamesCount} MINI-GAME`,
                            `ROAR PLAY & WIN · ${totalGamesCount} MINI-GAMES`
                          )}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#8C6D32] dark:text-[#C6A667]">
                        {t('+5 Game Full Chuyên Nghiệp Mới', '+5 New Full Pro Games')}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                      {t('Chơi Mini-Game Săn Voucher & Quà Cà Phê Thật', 'Play Coffee Mini-Games for Real Vouchers & Gifts')}
                    </h2>

                    {/* Compact 3-col Mobile / 6-col Desktop Featured Game Tiles */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 sm:gap-2 pt-1">
                      {allHomeGames.slice(0, 6).map((g) => (
                        <Link
                          key={g.key}
                          to={localePath(`/play/${GAME_URL_SLUGS[g.key] || g.key}`)}
                          title={lang === 'vi' ? g.titleVi : g.titleEn}
                          className="group p-2 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF7F0] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] flex flex-col items-center justify-center text-center gap-1 min-h-[66px] transition-colors"
                        >
                          <span className="w-7 h-7 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] group-hover:bg-[#00552B] group-hover:text-white dark:group-hover:bg-[#C6A667] dark:group-hover:text-[#111111] flex items-center justify-center shrink-0 transition-colors [&_svg]:w-3.5 [&_svg]:h-3.5">
                            {g.icon}
                          </span>
                          <span className="text-[11px] font-bold text-[#202020] dark:text-[#F1EFEA] leading-tight w-full break-words">
                            {lang === 'vi' ? g.shortVi : g.shortEn}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                    <Link
                      to={localePath(`/play/${GAME_URL_SLUGS[activeShowcase.key] || activeShowcase.key}`)}
                      className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <span>{t('Vào sảnh chơi ngay', 'Play Now')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setGamesShowcaseOpen((prev) => {
                          const next = !prev;
                          if (next) setGiftOpen(false);
                          return next;
                        });
                      }}
                      aria-expanded={gamesShowcaseOpen}
                      className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs sm:text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {gamesShowcaseOpen
                          ? t('Thu gọn', 'Hide Grid')
                          : t(`Xem cả ${totalGamesCount} game`, `All ${totalGamesCount} Games`)}
                      </span>
                      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${gamesShowcaseOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Full-Width Expandable Drawer 1: Compact 22-Game Mobile-Ready Grid & Spotlight */}
              {gamesShowcaseOpen && (
                <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-3.5 sm:p-5 shadow-sm space-y-3.5">
                  {/* Category Filter Tabs */}
                  <div className="flex items-center gap-3 overflow-x-auto pb-0.5 no-scrollbar border-b border-[#202020]/10 dark:border-white/10">
                    {GAME_CATEGORIES.map((cat) => {
                      const activeCat = selectedShowcaseCat === cat.key;
                      const catCount =
                        cat.key === 'all'
                          ? allHomeGames.length
                          : allHomeGames.filter((g) => (GAME_CATEGORY_MAP[g.key] || 'action') === cat.key).length;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => {
                            setSelectedShowcaseCat(cat.key);
                            if (cat.key !== 'all' && (GAME_CATEGORY_MAP[selectedShowcaseGame] || 'action') !== cat.key) {
                              const firstMatch = allHomeGames.find((g) => (GAME_CATEGORY_MAP[g.key] || 'action') === cat.key);
                              if (firstMatch) setSelectedShowcaseGame(firstMatch.key);
                            }
                          }}
                          className={`shrink-0 pb-2 px-0.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap border-b-2 transition-colors ${
                            activeCat
                              ? 'border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667]'
                              : 'border-transparent text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:text-[#202020] dark:hover:text-white'
                          }`}
                        >
                          <span className="sm:hidden">{lang === 'en' ? cat.shortEn : cat.shortVi}</span>
                          <span className="hidden sm:inline">{lang === 'en' ? cat.labelEn : cat.labelVi}</span>
                          <span className="font-mono text-[10px] opacity-70 tabular-nums">({catCount})</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Compact 3-Column Mobile / 6-Column Desktop Game Tile Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 sm:gap-2 max-h-[320px] overflow-y-auto pr-1">
                    {filteredShowcaseItems.map((gItem) => {
                      const active = gItem.key === activeShowcase.key;
                      return (
                        <button
                          key={gItem.key}
                          type="button"
                          title={lang === 'vi' ? gItem.titleVi : gItem.titleEn}
                          onClick={() => setSelectedShowcaseGame(gItem.key)}
                          className={`p-2 rounded-xl border flex flex-col items-center justify-center text-center gap-1.5 min-h-[68px] transition-all cursor-pointer ${
                            active
                              ? 'bg-[#00552B] text-white border-[#00552B] dark:bg-[#C6A667] dark:text-[#111111] dark:border-[#C6A667] shadow-sm'
                              : 'bg-[#FAF7F0] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 [&_svg]:w-4 [&_svg]:h-4 ${
                              active
                                ? 'bg-white/15 dark:bg-[#111111]/12'
                                : 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667]'
                            }`}
                          >
                            {gItem.icon}
                          </span>
                          <span className="text-[11px] font-bold leading-tight w-full break-words">
                            {lang === 'vi' ? gItem.shortVi : gItem.shortEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Compact Selected Game Spotlight Card */}
                  <div className="rounded-xl border border-[#202020]/10 dark:border-white/12 bg-[#FAF7F0] dark:bg-[#0E1512] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                    <div
                      className={`lg:col-span-5 bg-gradient-to-br ${activeShowcase.accentGradient} text-white p-4 sm:p-5 flex flex-col justify-between gap-3`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#C6A667]">
                          {lang === 'vi' ? activeShowcase.badgeVi : activeShowcase.badgeEn}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-white/70">
                          {allHomeGames.findIndex((g) => g.key === activeShowcase.key) + 1}/{allHomeGames.length}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div
                          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border ${activeShowcase.iconBg} flex items-center justify-center shrink-0 shadow-md [&_svg]:w-6 [&_svg]:h-6`}
                        >
                          {activeShowcase.icon}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base sm:text-lg font-bold leading-snug text-white">
                            {lang === 'vi' ? activeShowcase.titleVi : activeShowcase.titleEn}
                          </h3>
                          <p className="text-[11px] text-white/75 mt-0.5">
                            {t('Lưu tiến trình tự động · Mobile & Desktop', 'Auto-saved progress · Mobile & Desktop')}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
                      <div className="space-y-2.5">
                        <p className="text-xs sm:text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                          {lang === 'vi' ? activeShowcase.descVi : activeShowcase.descEn}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/8 dark:border-white/10">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                              {t('Điểm nổi bật', 'Highlights')}
                            </p>
                            <p className="text-xs font-medium text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                              {lang === 'vi' ? activeShowcase.highlightVi : activeShowcase.highlightEn}
                            </p>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/8 dark:border-white/10">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                              {t('Phần thưởng', 'Rewards')}
                            </p>
                            <p className="text-xs font-medium text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                              {lang === 'vi' ? activeShowcase.rewardVi : activeShowcase.rewardEn}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                          to={localePath(`/play/${GAME_URL_SLUGS[activeShowcase.key]}`)}
                          className="flex-1 sm:flex-none justify-center px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                        >
                          <Gamepad2 className="w-4 h-4 text-[#C6A667]" />
                          <span>
                            {t(`Chơi ${activeShowcase.shortVi}`, `Play ${activeShowcase.shortEn}`)}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            const url = `${window.location.origin}${localePath(`/play/${GAME_URL_SLUGS[activeShowcase.key]}`)}`;
                            navigator.clipboard?.writeText(url).catch(() => {});
                            showToast(
                              t(
                                `Đã sao chép link chơi ${activeShowcase.shortVi}!`,
                                `Copied direct link for ${activeShowcase.shortEn}!`
                              )
                            );
                          }}
                          className="px-3 py-2 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                          <span>{t('Copy link', 'Copy Link')}</span>
                        </button>
                        <Link
                          to={localePath('/play')}
                          className="px-2.5 py-2 text-[#00552B] dark:text-[#C6A667] hover:underline underline-offset-4 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>{t(`Mở sảnh ${totalGamesCount} game →`, `All ${totalGamesCount} Games →`)}</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Full-Width Expandable Drawer 2: 4 Gift Voucher Products */}
              {giftOpen && giftVouchers.length > 0 && (
                <div className="rounded-2xl border border-[#C6A667]/35 bg-white dark:bg-[#14201A] p-4 sm:p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {giftVouchers.map((gv) => (
                    <div
                      key={gv.id}
                      className="rounded-xl bg-[#FAF7F0] dark:bg-[#16221C] border border-[#00552B]/15 dark:border-[#C6A667]/25 overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <Link to={localePath(`/product/${gv.slug}`)} className="block relative aspect-[4/5] bg-[#0B120E] overflow-hidden">
                          <MediaImage
                            imageKey={gv.image_key}
                            alt={lang === 'en' ? gv.name_en : gv.name_vi}
                            brandMark="bottom-right"
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                          />
                          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-[#111111]/85 text-[#C6A667] font-mono text-[11px] font-bold shadow-sm">
                            {formatPrice(gv.price_vnd, gv.price_usd)}
                          </span>
                        </Link>
                        <div className="p-3 space-y-1.5">
                          <Link
                            to={localePath(`/product/${gv.slug}`)}
                            className="block text-xs font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-2"
                          >
                            {lang === 'en' ? gv.name_en : gv.name_vi}
                          </Link>
                          <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2 leading-relaxed">
                            {lang === 'en' ? gv.subtitle_en || gv.description_en : gv.subtitle_vi || gv.description_vi}
                          </p>
                        </div>
                      </div>
                      <div className="px-3 pb-3 pt-1 flex items-center gap-2">
                        <Link
                          to={localePath(`/product/${gv.slug}`)}
                          className="flex-1 py-1.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/30 text-center text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5"
                        >
                          {t('Chi tiết', 'Details')}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            const firstVar = gv.variants?.[0];
                            addToCart({
                              productId: gv.id,
                              slug: gv.slug,
                              sku: gv.sku,
                              nameVi: gv.name_vi,
                              nameEn: gv.name_en,
                              variantLabel: firstVar?.label || 'E-Voucher',
                              unitPriceVnd: gv.price_vnd,
                              unitPriceUsd: gv.price_usd,
                              quantity: 1,
                              imageKey: gv.image_key,
                            });
                            showToast(t(`Đã thêm ${gv.name_vi} vào giỏ`, `Added ${gv.name_en} to cart`));
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>{t('Chọn mua', 'Add')}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* 2. BRAND INTRODUCTION (with Official Vertical Logo) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-6 border-b border-[#202020]/10 dark:border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden w-full bg-white dark:bg-[#14201A] p-8 sm:p-10 rounded-2xl border border-[#202020]/10 dark:border-[#C6A667]/20 shadow-sm flex flex-col items-center text-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-[#C6A667]/10 blur-3xl"
              />
              <div className="relative py-2">
                <AdaptiveLogo variant="vertical" surface={theme === 'dark' ? 'dark' : 'light'} size="lg" />
              </div>
              <div className="relative w-full mt-6 pt-5 border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="font-mono text-base font-bold text-[#00552B] dark:text-[#C6A667]">10</p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {t('Vùng nguyên liệu', 'Origin Regions')}
                  </p>
                </div>
                <div className="border-x border-[#202020]/10 dark:border-white/10 px-2">
                  <p className="font-mono text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                    {catalogStats.totalProducts} / {catalogStats.totalSkus}
                  </p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {t('Sản phẩm · SKU', 'Products · SKUs')}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                    {String(personalities.length || 8).padStart(2, '0')}
                  </p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {t('Linh vật bản sắc', 'Brand Archetypes')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <ScrollReveal variant="header" className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2">
              <span className="h-px w-6 bg-[#00552B] dark:bg-[#C6A667]" />
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
                {t('Triết lý thương hiệu', 'Brand Positioning')}
              </p>
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight text-[#202020] dark:text-[#F1EFEA] text-balance">
              {t(
                'Bản sắc cà phê Việt Nam đương đại cho thị trường nội địa và quốc tế',
                'Authentic Vietnamese coffee heritage shaped for contemporary life and global trade'
              )}
            </h2>
            <p className="text-base text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
              {t(
                'ROAR COFFEE kết hợp nguồn gốc cà phê Việt Nam chân thực, tay nghề chế tác chuẩn mực, phong cách sống hiện đại và tám linh vật bản sắc độc bản. Từ tách cà phê hằng ngày đến chuỗi cung ứng nhân xanh thương mại S14/S16/S18, mọi điểm chạm đều nhất quán về chất lượng và sự minh bạch.',
                'ROAR COFFEE bridges authentic Vietnamese highland coffee origins, disciplined craft, modern lifestyles, and eight distinct character archetypes — spanning daily roasted rituals, luxury Reserve gifting, and institutional S14/S16/S18 green bean supply.'
              )}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {[
                { letter: 'R', en: 'Roots', vi: 'Rễ từ đất Việt', subEn: 'Rooted in Vietnamese Soil' },
                { letter: 'O', en: 'Originality', vi: 'Oai phong theo cách riêng', subEn: 'Distinctive by Nature' },
                { letter: 'A', en: 'Artistry', vi: 'Am hiểu để phối vị', subEn: 'Understanding the Art of Flavor' },
                { letter: 'R', en: 'Refinement', vi: 'Rèn giũa qua từng mẻ', subEn: 'Refined Through Every Roast' },
              ].map((pillar, idx) => (
                <Link
                  key={`${pillar.en}-${idx}`}
                  to={`${localePath('/about')}#brand-dna`}
                  className="group rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] p-3 transition-colors"
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-lg font-black text-[#00552B] dark:text-[#C6A667]">
                      {pillar.letter}
                    </span>
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#202020] dark:text-[#F1EFEA]">
                      {pillar.en}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1 leading-snug group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                    {t(pillar.vi, pillar.subEn)}
                  </p>
                </Link>
              ))}
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to={localePath('/about')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#00552B]/5 dark:bg-[#C6A667]/10 text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#111111] transition-colors"
              >
                <span>{t('Tìm hiểu câu chuyện & Brand DNA ROAR', 'Explore ROAR Story & Brand DNA')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 2B. DIRECT SHOP-BY-CATEGORY DIRECTORY — SINGLE-ROW SLOW CAROUSEL */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-1 space-y-3">
        <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Danh mục sản phẩm chính thức', 'Browse by Coffee Category')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-1">
              {t('Chọn Nhanh Theo Dòng Sản Phẩm', 'Direct Category Access')}
            </h2>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => nudgeCategoryCarousel(-1)}
                aria-label={t('Danh mục trước', 'Previous categories')}
                className="w-8 h-8 rounded-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] hover:text-[#00552B] dark:hover:text-[#C6A667] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => nudgeCategoryCarousel(1)}
                aria-label={t('Danh mục tiếp theo', 'Next categories')}
                className="w-8 h-8 rounded-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] hover:text-[#00552B] dark:hover:text-[#C6A667] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <Link to={localePath('/shop')} className="text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap">
              {t('Mở toàn bộ cửa hàng →', 'Open Full Catalog →')}
            </Link>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="section" className="relative">
          <div
            ref={categoryTrackRef}
            onMouseEnter={() => {
              categoryPausedRef.current = true;
            }}
            onMouseLeave={() => {
              categoryPausedRef.current = false;
            }}
            onFocus={() => {
              categoryPausedRef.current = true;
            }}
            onBlur={() => {
              categoryPausedRef.current = false;
            }}
            onTouchStart={() => {
              categoryPausedRef.current = true;
              if (categoryResumeTimerRef.current) {
                window.clearTimeout(categoryResumeTimerRef.current);
              }
            }}
            onTouchEnd={() => {
              if (categoryResumeTimerRef.current) {
                window.clearTimeout(categoryResumeTimerRef.current);
              }
              categoryResumeTimerRef.current = window.setTimeout(() => {
                categoryPausedRef.current = false;
              }, 2200);
            }}
            className="flex flex-nowrap overflow-x-auto no-scrollbar py-1 touch-pan-x"
          >
            {(() => {
              const directCategories = [
                {
                  to: '/coffee/roasted',
                  titleVi: 'Cà phê Rang Xay',
                  titleEn: 'Roasted Ground',
                  subVi: `${catalogStats.roastedCount} dòng chuẩn Phin, Espresso & 500g`,
                  subEn: `${catalogStats.roastedCount} Phin, Espresso & 500g blends`,
                  img: '/assets/roasted-ground/robusta-house-blend.jpg',
                },
                {
                  to: '/coffee/roasted-beans',
                  titleVi: 'Cà phê Hạt Rang (kg)',
                  titleEn: 'Roasted Beans (kg)',
                  subVi: `${catalogStats.roastedBeansCount} dòng · 6 mã S18 sỉ 5 bậc kg & 200g`,
                  subEn: `${catalogStats.roastedBeansCount} lines · 6 S18 kg tiers & 200g`,
                  img: '/assets/roasted-beans/robusta-s18.jpg',
                },
                {
                  to: '/coffee/ca-phe-phin-giay',
                  titleVi: 'Cà phê phin giấy',
                  titleEn: 'Drip Bag Coffee',
                  subVi: `${catalogStats.dripBagCount} vị · ${catalogStats.dripBagSkus} SKU (Hộp 10 · Túi zip 30)`,
                  subEn: `${catalogStats.dripBagCount} blends · ${catalogStats.dripBagSkus} SKUs (Box 10 · Zip 30)`,
                  img: 'drip_gu_viet_box10',
                },
                {
                  to: '/coffee/green-coffee',
                  titleVi: 'Cà phê Nhân Xanh',
                  titleEn: 'Green Coffee Beans',
                  subVi: `${catalogStats.greenBeanCount} mã S14/S16/S18 · Đặt theo kg`,
                  subEn: `${catalogStats.greenBeanCount} S14/S16/S18 lots · Per kg`,
                  img: '/assets/green-beans/robusta-natural.jpg',
                },
                {
                  to: '/coffee/instant',
                  titleVi: 'Cà phê Hòa Tan',
                  titleEn: 'Instant Coffee',
                  subVi: `${catalogStats.instantCount} dòng · 3in1, Cà Phê Muối, Silver & Gold`,
                  subEn: `${catalogStats.instantCount} lines · 3in1, Salted, Silver & Gold`,
                  img: 'instant_gold_chill',
                },
                {
                  to: '/coffee/pepper',
                  titleVi: 'Tiêu Tây Nguyên',
                  titleEn: 'Highland Pepper',
                  subVi: `${catalogStats.pepperCount} dòng · Tiêu Đen, Tiêu Sọ & Cối Xay 70g`,
                  subEn: `${catalogStats.pepperCount} lines · Black, White & 70g Grinders`,
                  img: 'pepper_black_grinder_jar',
                },
                {
                  to: '/coffee/gift-vouchers',
                  titleVi: 'Gift Voucher ROAR',
                  titleEn: 'Gift Vouchers',
                  subVi: `${catalogStats.voucherCount} mệnh giá · 50K · 100K · 500K · 1.000K`,
                  subEn: `${catalogStats.voucherCount} values · 50K · 100K · 500K · 1,000K`,
                  img: '/assets/vouchers/gift-voucher-500k.jpg',
                },
              ];

              return [0, 1].map((loopIdx) => (
                <div
                  key={loopIdx}
                  aria-hidden={loopIdx === 1 ? true : undefined}
                  className="flex flex-nowrap gap-4 pr-4 shrink-0"
                >
                  {directCategories.map((cat) => (
                    <Link
                      key={`${loopIdx}-${cat.to}`}
                      to={localePath(cat.to)}
                      tabIndex={loopIdx === 1 ? -1 : undefined}
                      className="group w-[176px] sm:w-[214px] lg:w-[234px] shrink-0 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between hover:border-[#00552B] dark:hover:border-[#C6A667] hover:-translate-y-0.5 transition-all"
                    >
                      <div className="aspect-[4/5] bg-[#0B120E] overflow-hidden relative">
                        <MediaImage
                          imageKey={cat.img}
                          alt={t(cat.titleVi, cat.titleEn)}
                          brandMark="top-left"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded bg-[#111111]/85 text-[#C6A667] text-[11px] font-semibold inline-flex items-center gap-1">
                          <span>{t('Mở', 'View')}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] leading-snug">
                          {t(cat.titleVi, cat.titleEn)}
                        </h3>
                        <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-1">
                          {t(cat.subVi, cat.subEn)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ));
            })()}
          </div>
        </ScrollReveal>
      </section>

      {/* 2C. UNIFIED PERSONALIZED TASTE STUDIO & SEASONAL COMBOS */}
      <div id="picks" className="scroll-mt-32">
        <LazyViewportSection minHeight="220px">
          <TasteFinderSection products={allCatalogProducts} />
        </LazyViewportSection>
      </div>
      <div id="roar-cube-3d" className="scroll-mt-32">
        <LazyViewportSection minHeight="260px">
          <RoarCubePromoSection />
        </LazyViewportSection>
      </div>
      <div id="combos" className="scroll-mt-32">
        <LazyViewportSection minHeight="240px">
          <FlashComboSection products={allCatalogProducts} />
        </LazyViewportSection>
      </div>

      {/* 2D. COMPACT ROAR EXPERIENCE & UTILITIES HUB (SINGLE-ROW TABBED STRIP) */}
      <section id="subscription-trace" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 sm:py-4 scroll-mt-32">
        {(() => {
          type ExpTab = 'featured' | 'shop' | 'community' | 'play' | 'all';
          interface CompactExpItem {
            id: string;
            to: string;
            icon: React.ReactNode;
            kickerVi: string;
            kickerEn: string;
            titleVi: string;
            titleEn: string;
            descVi: string;
            descEn: string;
            groups: Array<Exclude<ExpTab, 'all'>>;
          }

          const items: CompactExpItem[] = [
            {
              id: 'subscriptions',
              to: '/subscriptions',
              icon: <RefreshCw className="w-4 h-4" />,
              kickerVi: '-15% · Freeship',
              kickerEn: '-15% · Free Ship',
              titleVi: 'Giao Cà Phê Định Kỳ',
              titleEn: 'Coffee Subscription',
              descVi: 'Rang mới 48h, tự chọn chu kỳ 14–45 ngày & độ xay.',
              descEn: 'Roasted within 48h on your 14–45 day schedule.',
              groups: ['featured', 'shop'],
            },
            {
              id: 'lucky-envelope',
              to: '/lucky-envelope',
              icon: <Gift className="w-4 h-4" />,
              kickerVi: 'Chia lộc · 5 suất',
              kickerEn: '5-Slot Lucky Drop',
              titleVi: 'Bao Lì Xì Chia Lộc',
              titleEn: 'ROAR Lucky Envelope',
              descVi: 'Bốc mã -50K, -25K hoặc tạo bao 5 suất gửi bạn bè.',
              descEn: 'Claim up to 50K off or send 5 envelopes to friends.',
              groups: ['featured', 'community'],
            },
            {
              id: 'play-games',
              to: '/play',
              icon: <Gamepad2 className="w-4 h-4" />,
              kickerVi: `${totalGamesCount} game · Tự lưu`,
              kickerEn: `${totalGamesCount} Games · Auto-Save`,
              titleVi: `${totalGamesCount} Mini-Game Săn Quà`,
              titleEn: `${totalGamesCount} Reward Mini-Games`,
              descVi: 'Tự lưu cấp độ & điểm kỷ lục lên cloud để chơi tiếp.',
              descEn: 'Auto-saved levels & high scores synced to cloud.',
              groups: ['featured', 'play'],
            },
            {
              id: 'recipes',
              to: '/recipes',
              icon: <Flame className="w-4 h-4" />,
              kickerVi: 'Top tuần · -15%',
              kickerEn: 'Weekly Top · -15%',
              titleVi: 'Thi Công Thức Pha Chế',
              titleEn: 'Weekly Recipe Contest',
              descVi: 'Chia sẻ công thức Phin/Muối, bình chọn nhận mã -15%.',
              descEn: 'Share your signature brew & unlock ROARRECIPE15.',
              groups: ['featured', 'community'],
            },
            {
              id: 'trace',
              to: '/trace',
              icon: <QrCode className="w-4 h-4" />,
              kickerVi: 'Lot #ROAR-2611',
              kickerEn: 'Lot #ROAR-2611',
              titleVi: 'Truy Xuất Mẻ Rang',
              titleEn: 'Roast Batch Trace',
              descVi: 'Xem biểu đồ nhiệt trống rang & trạng thái degassing.',
              descEn: 'Inspect live roast curves, CO₂ degassing & COA.',
              groups: ['shop'],
            },
            {
              id: 'gift-wax',
              to: '/gift/roar-reserve-gift-demo',
              icon: <Gift className="w-4 h-4" />,
              kickerVi: 'Bóc sáp vàng',
              kickerEn: 'Wax-Seal Card',
              titleVi: 'Thiệp Mở Quà Sáp Vàng',
              titleEn: 'Interactive Gift Card',
              descVi: 'Phong thư bóc tem sáp vàng kèm âm thanh & mã quà.',
              descEn: 'Digital wax-seal envelope with instant gift claim.',
              groups: ['shop'],
            },
            {
              id: 'group-order',
              to: '/group-order',
              icon: <Users className="w-4 h-4" />,
              kickerVi: 'Cloud Live · -15%',
              kickerEn: 'Live Room · -15%',
              titleVi: 'Đơn Nhóm Văn Phòng',
              titleEn: 'Team Group Order',
              descVi: 'Tạo phòng gom đơn đồng bộ trực tiếp, tự chia tiền.',
              descEn: 'Sync coworker picks live & auto-split team bills.',
              groups: ['shop'],
            },
            {
              id: 'vietnam-map',
              to: '/vietnam-map',
              icon: <Globe2 className="w-4 h-4" />,
              kickerVi: '11 tỉnh thành · Live',
              kickerEn: '11 Cities · Live',
              titleVi: 'Bản Đồ ROAR Việt Nam',
              titleEn: 'Vietnam Check-In Map',
              descVi: 'Thắp sáng thành phố bạn đang uống & nhận mã -10%.',
              descEn: 'Pin your city on the live map & earn ROARMAP10.',
              groups: ['community'],
            },
            {
              id: 'tarot',
              to: '/tarot',
              icon: <Sparkles className="w-4 h-4" />,
              kickerVi: 'Story 9:16 · -15%',
              kickerEn: '9:16 Story · -15%',
              titleVi: 'Rút Quẻ Cà Phê',
              titleEn: 'Daily Coffee Tarot',
              descVi: 'Rút lá bài gu hôm nay, tải ảnh Story & nhận -15%.',
              descEn: 'Draw today’s brew card, export Story & get 15% off.',
              groups: ['community'],
            },
            {
              id: 'badges',
              to: '/badges',
              icon: <Award className="w-4 h-4" />,
              kickerVi: '8 linh vật · PNG',
              kickerEn: '8 Mascots · PNG',
              titleVi: 'Huy Hiệu 8 Linh Vật',
              titleEn: '8 Mascot Badges',
              descVi: 'Mở khóa khung avatar Hổ, Sư Tử, Báo Đen, Rồng… tải PNG.',
              descEn: 'Unlock mascot avatar frames & export collector PNG.',
              groups: ['community'],
            },
            {
              id: 'pvp-duel',
              to: '/game?pvp=1',
              icon: <Swords className="w-4 h-4" />,
              kickerVi: 'PvP 1v1 · 2× Xu',
              kickerEn: 'PvP 1v1 · 2× Pot',
              titleVi: 'Thách Đấu 1v1 Cược Xu',
              titleEn: '1v1 Beans Wager Duel',
              descVi: 'Đấu giải khối Cube 3D cược 50–250 Xu ăn trọn hũ.',
              descEn: 'Challenge friends in Arrow Cube 3D for double pot.',
              groups: ['play'],
            },
            {
              id: 'passport',
              to: '/passport',
              icon: <Compass className="w-4 h-4" />,
              kickerVi: '8 vùng · Quà -150K',
              kickerEn: '8 Regions · 150K Off',
              titleVi: 'Hộ Chiếu 8 Vùng Vị',
              titleEn: 'Coffee Tasting Passport',
              descVi: 'Đóng mộc 8 vùng nguyên liệu & nhận Master Taster.',
              descEn: 'Stamp 8 Vietnamese origins & unlock milestone perks.',
              groups: ['play'],
            },
            {
              id: 'restock',
              to: '/restock',
              icon: <Timer className="w-4 h-4" />,
              kickerVi: 'Lịch .ICS · SN -20%',
              kickerEn: '.ICS · B-Day -20%',
              titleVi: 'Nhắc Hết Hạt & Sinh Nhật',
              titleEn: 'Restock & Birthday',
              descVi: 'Tính ngày hết hạt, tải lịch .ics & mã sinh nhật -20%.',
              descEn: 'Predict bean run-out date & unlock 20% birthday gift.',
              groups: ['play'],
            },
            {
              id: 'market-prices',
              to: '/gia-thi-truong',
              icon: <TrendingUp className="w-4 h-4" />,
              kickerVi: '5 bảng giá · Live',
              kickerEn: '5 Price Boards · Live',
              titleVi: 'Giá Thị Trường Nông Sản',
              titleEn: 'Coffee & Pepper Market Prices',
              descVi: 'Robusta London, Arabica NY/B3, Tây Nguyên, Brazil & Hồ tiêu.',
              descEn: 'London Robusta, NY/B3 Arabica, Vietnam, Brazil & Pepper.',
              groups: ['featured', 'shop'],
            },
          ];

          const tabOptions: Array<{ id: ExpTab; vi: string; en: string }> = [
            { id: 'featured', vi: 'Nổi bật', en: 'Featured' },
            { id: 'shop', vi: 'Mua sắm & Quà', en: 'Shop & Gifts' },
            { id: 'community', vi: 'Cộng đồng', en: 'Community' },
            { id: 'play', vi: 'Game & Tiện ích', en: 'Play & Tools' },
            { id: 'all', vi: `Tất cả (${items.length})`, en: `All (${items.length})` },
          ];

          const visibleItems =
            experienceTab === 'all'
              ? items
              : items.filter((item) => item.groups.includes(experienceTab));

          const renderCompactTile = (item: CompactExpItem, dense = false) => (
            <Link
              key={item.id}
              to={localePath(item.to)}
              className={`group rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors flex flex-col justify-between gap-2 ${
                dense ? 'p-3.5' : 'p-4'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] truncate">
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{t(item.kickerVi, item.kickerEn)}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#202020]/35 dark:text-white/35 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <h3 className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] leading-snug line-clamp-1">
                  {t(item.titleVi, item.titleEn)}
                </h3>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed line-clamp-1">
                  {t(item.descVi, item.descEn)}
                </p>
              </div>
            </Link>
          );

          return (
            <div className="space-y-3.5">
              {/* Compact Header & Segmented Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Hệ Sinh Thái Tiện Ích ROAR', 'ROAR Experience Hub')}
                  </h2>
                  <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                    {t(`${items.length} trải nghiệm`, `${items.length} experiences`)}
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label={t('Nhóm trải nghiệm ROAR', 'ROAR experience categories')}
                  className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-x-auto no-scrollbar max-w-full"
                >
                  {tabOptions.map((tab) => {
                    const active = experienceTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setExperienceTab(tab.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#00552B] text-white'
                            : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                        }`}
                      >
                        {t(tab.vi, tab.en)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Balanced Grid — Zero Orphan Cards (4 + 5 + 5 = 14) */}
              {experienceTab === 'all' ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {items.slice(0, 4).map((item) => renderCompactTile(item, true))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {items.slice(4).map((item) => renderCompactTile(item, true))}
                  </div>
                </div>
              ) : (
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                    visibleItems.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
                  }`}
                >
                  {visibleItems.map((item) => renderCompactTile(item, false))}
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* 3. FEATURED COFFEE COLLECTIONS */}
      <section id="featured-catalog" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4 scroll-mt-32">
        <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Bộ sưu tập tiêu biểu', 'Featured Collections')}
            </p>
            <h2 className="text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-1">
              {t('Cà Phê Rang Xay & Hòa Tan ROAR', 'Roasted & Instant Collections')}
            </h2>
          </div>
          <Link to={localePath('/shop')} className="text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap">
            {t('Xem tất cả sản phẩm →', 'View All Products →')}
          </Link>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((p, idx) => (
            <ScrollReveal key={p.id} variant="card" staggerIndex={idx} columns={4} className="h-full">
              <div
                className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/8 dark:border-white/10 overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 transition-transform"
              >
                <div>
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <Link to={localePath(`/product/${p.slug}`)} className="block w-full h-full">
                      <MediaImage
                        imageKey={p.image_key}
                        alt={lang === 'vi' ? p.name_vi : p.name_en}
                        brandMark="bottom-left"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setQuickViewProduct(p)}
                      aria-label={t('Xem nhanh sản phẩm', 'Quick view product')}
                      className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-[#0E1512]/80 hover:bg-[#00552B] text-white text-[11px] font-medium inline-flex items-center gap-1 backdrop-blur-xs transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('Xem nhanh', 'Quick View')}</span>
                    </button>
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                      {p.sku} · {localizeCoffeeType(p.coffee_type, lang)}
                    </p>
                    <Link
                      to={localePath(`/product/${p.slug}`)}
                      className="block text-base font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] leading-snug"
                    >
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </Link>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2">
                      {lang === 'vi' ? p.subtitle_vi : p.subtitle_en}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5 pt-3 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                    {formatPrice(p.price_vnd, p.price_usd)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const firstVar = p.variants[0];
                      addToCart({
                        productId: p.id,
                        slug: p.slug,
                        sku: p.sku,
                        nameVi: p.name_vi,
                        nameEn: p.name_en,
                        variantLabel: firstVar ? firstVar.label : 'Standard',
                        unitPriceVnd: firstVar ? firstVar.priceVnd : p.price_vnd,
                        unitPriceUsd: firstVar ? firstVar.priceUsd : p.price_usd,
                        quantity: 1,
                        imageKey: p.image_key,
                      });
                      showToast(t('Đã thêm vào giỏ hàng', 'Added to cart'));
                    }}
                    className="px-3 py-1.5 bg-[#00552B] text-white text-xs font-medium rounded hover:bg-[#003D25] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t('Thêm vào giỏ', 'Add to Cart')}
                  </button>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* 4. EIGHT BRAND PERSONALITIES — COMPACT ATELIER & DUAL FLAGSHIP SHOWCASE */}
      {(() => {
        const activeIdx = Math.max(
          0,
          personalities.findIndex((p) => p.slug === activePersonalitySlug)
        );
        const activePersonality = personalities[activeIdx] || personalities[0];
        const standardSpirits = personalities.filter(
          (p) => p.slug !== 'black-panther' && p.slug !== 'dragon'
        );
        const pantherSpirit = personalities.find((p) => p.slug === 'black-panther');
        const dragonSpirit = personalities.find((p) => p.slug === 'dragon');

        const stepPersonality = (dir: -1 | 1) => {
          if (!personalities.length) return;
          const nextIdx = (activeIdx + dir + personalities.length) % personalities.length;
          setActivePersonalitySlug(personalities[nextIdx].slug);
        };

        const isActivePanther = activePersonality?.slug === 'black-panther';
        const isActiveDragon = activePersonality?.slug === 'dragon';
        const isActiveSovereign = isActivePanther || isActiveDragon;
        const activeStoryPreview = activePersonality
          ? (lang === 'vi' ? activePersonality.story_vi : activePersonality.story_en).split('\n\n')[0]
          : '';

        const pantherPreview = pantherSpirit
          ? (lang === 'vi' ? pantherSpirit.story_vi : pantherSpirit.story_en).split('\n\n')[0]
          : '';
        const dragonPreview = dragonSpirit
          ? (lang === 'vi' ? dragonSpirit.story_vi : dragonSpirit.story_en).split('\n\n')[0]
          : '';

        return (
          <section className="bg-[#EFECE4] dark:bg-[#0B120E] border-y border-[#202020]/10 dark:border-[#C6A667]/15 py-6 sm:py-8">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-5">
              <ScrollReveal variant="header" className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                <div className="space-y-1.5 max-w-2xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
                    {t('01–08 · 8 Linh Vật Bản Sắc ROAR', '01–08 · Eight Brand Archetypes')}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance tracking-tight">
                    {t('Khám phá Linh Vật Bản Sắc ROAR COFFEE', 'Discover the Eight ROAR Archetypes')}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {t(
                      'Sáu linh vật di sản hội tụ cùng song đỉnh Báo Đen độc bản và Rồng Thăng Long hào khí — chạm để chiêm nghiệm câu chuyện và gu cà phê tương ứng.',
                      'Six heritage archetypes united beneath our dual sovereign crests — the Black Panther and Imperial Dragon. Hover or select any emblem to explore its story.'
                    )}
                  </p>
                </div>
                <Link
                  to={localePath('/personalities')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>{t('Xem trọn bộ 8 Linh Vật', 'Explore All Eight')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </ScrollReveal>

              {activePersonality && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: Editorial Spirit Spotlight */}
                  <div
                    className={`lg:col-span-5 rounded-2xl border p-5 sm:p-6 flex flex-col justify-between transition-colors duration-200 ${
                      isActivePanther
                        ? 'bg-[#101211] text-[#F8F5EF] border-[#C6A667]/45'
                        : isActiveDragon
                          ? 'bg-gradient-to-br from-[#072015] via-[#0B2C1D] to-[#0D1A13] text-[#FBF7EE] border-[#D8B66E]/55'
                          : 'bg-[#FAF8F3] dark:bg-[#121C17] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-current/10">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums tracking-wider shrink-0 ${
                            isActiveDragon
                              ? 'text-[#E2C175]'
                              : isActivePanther
                                ? 'text-[#C6A667]'
                                : 'text-[#00552B] dark:text-[#C6A667]'
                          }`}
                        >
                          {String(activeIdx + 1).padStart(2, '0')} / {String(personalities.length).padStart(2, '0')}
                        </span>
                        <span className="text-xs opacity-40">·</span>
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-[0.12em] truncate ${
                            isActiveDragon
                              ? 'text-[#E2C175]'
                              : isActivePanther
                                ? 'text-[#C6A667]'
                                : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'
                          }`}
                        >
                          {isActivePanther
                            ? t('Song Đỉnh · Độc Bản Thượng Lưu', 'Flagship · Quiet Luxury')
                            : isActiveDragon
                              ? t('Song Đỉnh · Hào Khí Việt Nam', 'Flagship · Imperial Heritage')
                              : lang === 'vi'
                                ? activePersonality.product_association_vi
                                : activePersonality.product_association_en}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => stepPersonality(-1)}
                          aria-label={t('Linh vật trước', 'Previous archetype')}
                          className="w-7 h-7 rounded-lg border border-current/15 flex items-center justify-center hover:border-current/40 transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepPersonality(1)}
                          aria-label={t('Linh vật tiếp theo', 'Next archetype')}
                          className="w-7 h-7 rounded-lg border border-current/15 flex items-center justify-center hover:border-current/40 transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div key={activePersonality.slug} className="py-5 space-y-4 flex-1 flex flex-col justify-center">
                      <div
                        className={`relative aspect-square w-full max-w-[215px] mx-auto rounded-xl overflow-hidden border ${
                          isActivePanther
                            ? 'bg-[#090A09] border-[#C6A667]/40'
                            : isActiveDragon
                              ? 'bg-[#061810] border-[#D8B66E]/45'
                              : 'bg-[#F3EFE5] border-[#202020]/10 dark:border-[#C6A667]/20'
                        }`}
                      >
                        <MediaImage
                          imageKey={activePersonality.custom_image_url || activePersonality.image_key}
                          alt={`${activePersonality.animal_en} — ${activePersonality.animal_vi}`}
                          className="w-full h-full object-cover scale-[1.09] transition-transform duration-200"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-2xl font-bold tracking-tight">
                            {lang === 'vi'
                              ? activePersonality.animal_vi
                              : `${activePersonality.animal_en} · ${activePersonality.animal_vi}`}
                          </h3>
                          {lang === 'vi' && (
                            <span className="text-[11px] font-mono uppercase tracking-[0.14em] opacity-55">
                              {activePersonality.animal_en}
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-xs font-semibold tracking-wide ${
                            isActiveDragon
                              ? 'text-[#E2C175]'
                              : isActivePanther
                                ? 'text-[#C6A667]'
                                : 'text-[#00552B] dark:text-[#C6A667]'
                          }`}
                        >
                          {lang === 'vi' ? activePersonality.traits_vi : activePersonality.traits_en}
                        </p>

                        <p
                          className={`text-sm leading-relaxed line-clamp-4 pt-1 ${
                            isActiveSovereign ? 'text-[#F8F5EF]/82' : 'text-[#202020]/75 dark:text-[#F1EFEA]/75'
                          }`}
                        >
                          {activeStoryPreview}
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-current/10 flex flex-wrap items-center gap-3">
                      <Link
                        to={localePath(`/personalities/${activePersonality.slug}`)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap ${
                          isActiveDragon
                            ? 'bg-[#D8B66E] text-[#081A11]'
                            : isActivePanther
                              ? 'bg-[#C6A667] text-[#111111]'
                              : 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                        }`}
                      >
                        <span>
                          {t(`Đọc trường ca ${activePersonality.animal_vi}`, `Read ${activePersonality.animal_en} Story`)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

                      {activePersonality.is_future_collection !== 1 && (
                        <Link
                          to={localePath(
                            isActivePanther
                              ? '/signature-reserve'
                              : `/product/${activePersonality.associated_product_slug}`
                          )}
                          className="text-xs font-semibold underline-offset-4 hover:underline opacity-85 hover:opacity-100 whitespace-nowrap"
                        >
                          {t('Xem dòng cà phê gắn kết →', 'View paired coffee →')}
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Right: Compact 2-per-row (6 Heritage Mascots) + Dual Full-Width Flagships (Panther & Dragon, 1 per row) */}
                  <div className="lg:col-span-7 flex flex-col justify-between gap-3">
                    {/* 6 Standard Mascots: 2 per row, compact horizontal atelier strips */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {standardSpirits.map((m) => {
                        const globalIdx = personalities.findIndex((p) => p.slug === m.slug);
                        const isSelected = activePersonality.slug === m.slug;
                        return (
                          <Link
                            key={m.slug}
                            to={localePath(`/personalities/${m.slug}`)}
                            onMouseEnter={() => setActivePersonalitySlug(m.slug)}
                            onFocus={() => setActivePersonalitySlug(m.slug)}
                            className={`group rounded-xl border p-2.5 flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 ${
                              isSelected
                                ? 'bg-white dark:bg-[#17251E] border-[#00552B]/65 dark:border-[#C6A667]/65 ring-1 ring-[#00552B]/20 dark:ring-[#C6A667]/25'
                                : 'bg-[#FAF8F3] dark:bg-[#121C17] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/40'
                            }`}
                          >
                            <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden bg-[#F3EFE5] border border-[#202020]/8 dark:border-[#C6A667]/15">
                              <MediaImage
                                imageKey={m.custom_image_url || m.image_key}
                                alt={`${m.animal_en} — ${m.animal_vi}`}
                                className="w-full h-full object-cover scale-[1.09] group-hover:scale-[1.14] transition-transform duration-200"
                              />
                            </div>

                            <div className="flex-1 min-w-0 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                                  {lang === 'vi' ? m.animal_vi : m.animal_en}
                                </h3>
                                <span
                                  className={`font-mono text-[10px] font-semibold tabular-nums shrink-0 ${
                                    isSelected ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/40 dark:text-[#F1EFEA]/40'
                                  }`}
                                >
                                  {String((globalIdx >= 0 ? globalIdx : 0) + 1).padStart(2, '0')}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                                {lang === 'vi' ? m.traits_vi : m.traits_en}
                              </p>
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] truncate pt-0.5">
                                {lang === 'vi' ? m.product_association_vi : m.product_association_en}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    {/* Sovereign Divider */}
                    <div className="flex items-center gap-3 pt-1">
                      <span className="h-px flex-1 bg-[#202020]/12 dark:bg-[#C6A667]/20" />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                        {t('Song Đỉnh Linh Vật · Báo Đen & Rồng Thăng Long', 'Dual Sovereign Crests · Panther & Dragon')}
                      </span>
                      <span className="h-px flex-1 bg-[#202020]/12 dark:bg-[#C6A667]/20" />
                    </div>

                    {/* Flagship Row 1 (1 per row): Black Panther — Obsidian & Champagne Gold */}
                    {pantherSpirit && (
                      <Link
                        to={localePath(`/personalities/${pantherSpirit.slug}`)}
                        onMouseEnter={() => setActivePersonalitySlug(pantherSpirit.slug)}
                        onFocus={() => setActivePersonalitySlug(pantherSpirit.slug)}
                        className={`group rounded-xl border p-3.5 sm:p-4 bg-[#101211] text-[#F8F5EF] flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 transition-all duration-200 hover:-translate-y-0.5 ${
                          isActivePanther
                            ? 'border-[#C6A667] ring-1 ring-[#C6A667]/40'
                            : 'border-[#C6A667]/35 hover:border-[#C6A667]/75'
                        }`}
                      >
                        <div className="w-20 h-20 sm:w-22 sm:h-22 shrink-0 rounded-lg overflow-hidden bg-[#090A09] border border-[#C6A667]/35">
                          <MediaImage
                            imageKey={pantherSpirit.custom_image_url || pantherSpirit.image_key}
                            alt={`${pantherSpirit.animal_en} — ${pantherSpirit.animal_vi}`}
                            className="w-full h-full object-cover scale-[1.08] group-hover:scale-[1.13] transition-transform duration-200"
                          />
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C6A667]">
                            <span className="font-mono tabular-nums">07</span>
                            <span className="opacity-45">·</span>
                            <span>{t('Tuyệt Tác Độc Bản', 'Quiet Luxury Reserve')}</span>
                            <span className="opacity-45">·</span>
                            <span className="truncate">
                              {lang === 'vi' ? pantherSpirit.product_association_vi : pantherSpirit.product_association_en}
                            </span>
                          </div>
                          <h3 className="text-base sm:text-lg font-bold text-[#F8F5EF] tracking-tight">
                            {lang === 'vi'
                              ? `${pantherSpirit.animal_vi} — Huyền Thoại Ẩn Mình`
                              : `${pantherSpirit.animal_en} — The Silent Sovereign`}
                          </h3>
                          <p className="text-xs text-[#F8F5EF]/75 leading-relaxed line-clamp-2">
                            {pantherPreview}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C6A667] whitespace-nowrap shrink-0 sm:self-center">
                          <span>{t('Signature Reserve', 'Signature Reserve')}</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform duration-200" />
                        </div>
                      </Link>
                    )}

                    {/* Flagship Row 2 (1 per row): Imperial Dragon — Imperial Emerald & Burnished Gold */}
                    {dragonSpirit && (
                      <Link
                        to={localePath(`/personalities/${dragonSpirit.slug}`)}
                        onMouseEnter={() => setActivePersonalitySlug(dragonSpirit.slug)}
                        onFocus={() => setActivePersonalitySlug(dragonSpirit.slug)}
                        className={`group rounded-xl border p-3.5 sm:p-4 bg-gradient-to-r from-[#072015] via-[#0B2B1C] to-[#0E1E15] text-[#FBF7EE] flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 transition-all duration-200 hover:-translate-y-0.5 ${
                          isActiveDragon
                            ? 'border-[#E2C175] ring-1 ring-[#D8B66E]/45'
                            : 'border-[#D8B66E]/40 hover:border-[#E2C175]/80'
                        }`}
                      >
                        <div className="w-20 h-20 sm:w-22 sm:h-22 shrink-0 rounded-lg overflow-hidden bg-[#061810] border border-[#D8B66E]/40">
                          <MediaImage
                            imageKey={dragonSpirit.custom_image_url || dragonSpirit.image_key}
                            alt={`${dragonSpirit.animal_en} — ${dragonSpirit.animal_vi}`}
                            className="w-full h-full object-cover scale-[1.08] group-hover:scale-[1.13] transition-transform duration-200"
                          />
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E2C175]">
                            <span className="font-mono tabular-nums">08</span>
                            <span className="opacity-45">·</span>
                            <span>{t('Biểu Tượng Hào Khí Việt', 'Imperial Heritage Crest')}</span>
                            <span className="opacity-45">·</span>
                            <span className="truncate">
                              {lang === 'vi' ? dragonSpirit.product_association_vi : dragonSpirit.product_association_en}
                            </span>
                          </div>
                          <h3 className="text-base sm:text-lg font-bold text-[#FBF7EE] tracking-tight">
                            {lang === 'vi'
                              ? `${dragonSpirit.animal_vi} — Khí Phách Vươn Tầm`
                              : `${dragonSpirit.animal_en} — Sovereign Ascent`}
                          </h3>
                          <p className="text-xs text-[#FBF7EE]/78 leading-relaxed line-clamp-2">
                            {dragonPreview}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E2C175] whitespace-nowrap shrink-0 sm:self-center">
                          <span>{t('Rồng Thăng Long', 'Imperial Dragon')}</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform duration-200" />
                        </div>
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {/* 5. GREEN COFFEE BEANS (B2B CONFIGURABLE MATRIX GATEWAY - COMPACT) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5">
        <div className="bg-[#003D25] text-white rounded-2xl p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <ScrollReveal variant="header" className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C6A667]">
                {t('Thương mại B2B & Xuất khẩu', 'B2B Green Coffee Supply')}
              </p>
              <span className="font-mono text-xs text-[#C6A667]/90 font-semibold">SKU: {selectedGreenSku}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-balance leading-snug">
              {t('Cà Phê Nhân Xanh Việt Nam — 27 Cấu Hình Chuẩn Hóa', 'Vietnamese Green Coffee Beans — 27 Configurable Specifications')}
            </h2>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed">
              {t(
                '3 dòng hạt (Robusta, Arabica, Culi) × 3 cỡ sàng (S14, S16, S18) × 3 chế biến (Natural, Honey, Washed CBU). Yêu cầu mẫu thử & báo giá 30kg–1.000kg.',
                '3 classifications (Robusta, Arabica, Culi) × 3 screens (S14, S16, S18) × 3 processes (Natural, Honey, Washed CBU). Samples & quotes from 30kg to 1,000kg.'
              )}
            </p>

            {/* Quick Compact Interactive Matrix Builder */}
            <div className="bg-white/10 rounded-xl p-3 space-y-2.5 border border-white/15">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[#C6A667] block mb-1 text-[11px] font-medium">{t('Dòng hạt', 'Type')}</span>
                  <select
                    value={gcType}
                    onChange={(e) => setGcType(e.target.value)}
                    className="w-full bg-[#002D1B] border border-white/20 rounded px-2 py-1.5 text-white text-xs"
                  >
                    <option value="RO">Robusta (RO)</option>
                    <option value="AR">Arabica (AR)</option>
                    <option value="CU">{t('Culi / Hạt tròn (CU)', 'Culi / Peaberry (CU)')}</option>
                  </select>
                </div>
                <div>
                  <span className="text-[#C6A667] block mb-1 text-[11px] font-medium">{t('Cỡ sàng', 'Screen')}</span>
                  <select
                    value={gcScreen}
                    onChange={(e) => setGcScreen(e.target.value)}
                    className="w-full bg-[#002D1B] border border-white/20 rounded px-2 py-1.5 text-white text-xs"
                  >
                    <option value="S14">S14</option>
                    <option value="S16">S16</option>
                    <option value="S18">S18</option>
                  </select>
                </div>
                <div>
                  <span className="text-[#C6A667] block mb-1 text-[11px] font-medium">{t('Chế biến', 'Process')}</span>
                  <select
                    value={gcProc}
                    onChange={(e) => setGcProc(e.target.value)}
                    className="w-full bg-[#002D1B] border border-white/20 rounded px-2 py-1.5 text-white text-xs"
                  >
                    <option value="NAT">{t('Sơ chế Khô (Natural)', 'Natural')}</option>
                    <option value="HON">{t('Sơ chế Mật ong (Honey)', 'Honey')}</option>
                    <option value="CBU">{t('Chế biến ướt (CBU)', 'Washed (CBU)')}</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={localePath(`/product/${selectedGreenSlug}`)}
                  className="px-3.5 py-1.5 bg-[#C6A667] text-[#111111] text-xs font-semibold rounded hover:bg-[#d4b67a] transition-colors"
                >
                  {t('Xem thông số & Yêu cầu mẫu', 'Inspect Spec & Sample')}
                </Link>
                <Link
                  to={localePath('/coffee/green-beans')}
                  className="px-3.5 py-1.5 border border-white/25 text-white text-xs font-medium rounded hover:bg-white/10 transition-colors"
                >
                  {t('Mở ma trận 27 mã', 'Full 27-SKU Matrix')}
                </Link>
              </div>
            </div>
          </ScrollReveal>

          <div className="lg:col-span-5 h-[195px] sm:h-[230px] rounded-xl overflow-hidden border border-white/15">
            <MediaImage
              imageKey="product_green_coffee_beans"
              alt="Natural, Honey, and Washed CBU green coffee sorting trays"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 6. VIETNAMESE COFFEE ORIGIN MAP */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 sm:py-4 space-y-2.5">
        <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Khám phá vùng nguyên liệu cà phê Việt Nam', 'Discover the Origins of Vietnamese Coffee')}
            </p>
            <h2 className="text-lg sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5 leading-snug">
              {t('10 Vùng Trồng Cà Phê Việt Nam — Bản Đồ Vệ Tinh & Địa Hình Thật', '10 Vietnamese Coffee Regions — Real Satellite & Terrain Map')}
            </h2>
          </div>
        </ScrollReveal>
        <LazyViewportSection minHeight="360px">
          <VietnamOriginMap compact />
        </LazyViewportSection>
      </section>

      {/* 7 & 8. FROM FARM TO CUP + BREWING EXPERIENCE */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <ScrollReveal variant="card" staggerIndex={0} columns={2} className="h-full">
          <div className="h-full bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between shadow-sm">
            <div>
              <div className="relative aspect-[16/7] bg-[#092116] overflow-hidden">
                <MediaImage
                  imageKey="journal_farmer_harvest"
                  alt={t('Hành trình Từ Nông Trại Đến Tách Cà Phê', 'From Farm to Cup Journey')}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#061810]/85 via-[#061810]/20 to-transparent" />
                <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#FDE68A]">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
                    <Compass className="w-3.5 h-3.5" />
                    {t('8 Giai Đoạn Khép Kín · Chuẩn COA', '8 Closed-Loop Stages · COA')}
                  </span>
                  <span className="font-mono text-white/85">≥95% chín đỏ</span>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Hành trình Từ Nông Trại Đến Tách Cà Phê', 'From Farm to Cup Journey')}
                </h3>
                <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                  {t(
                    'Minh bạch từng bước từ đất đỏ bazan Tây Nguyên, thu hái chín đỏ, sơ chế Natural · Honey · CBU, phân sàng S14–S18 đến mẻ rang mộc 100% và thử nếm Cupping.',
                    'Transparent craftsmanship from volcanic highland farms and ripe picking through Natural, Honey & CBU processing, S14–S18 grading, 100% pure roasting, and Q-standard cupping.'
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  <Link
                    to={localePath('/origins')}
                    className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-white/6 border border-[#202020]/10 dark:border-white/10 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]"
                  >
                    {t('10 Vùng trồng', '10 Origins')}
                  </Link>
                  <Link
                    to={localePath('/green-coffee')}
                    className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-white/6 border border-[#202020]/10 dark:border-white/10 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]"
                  >
                    {t('27 Mã nhân xanh', '27 Green SKUs')}
                  </Link>
                  <Link
                    to={localePath('/trace')}
                    className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-white/6 border border-[#202020]/10 dark:border-white/10 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]"
                  >
                    {t('Truy xuất QR', 'QR Batch Trace')}
                  </Link>
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 pb-5 pt-2 border-t border-[#202020]/8 dark:border-white/10">
              <Link
                to={localePath('/farm-to-cup')}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                <span>{t('Khám phá chi tiết quy trình 8 bước', 'Explore the Illustrated 8-Stage Process')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="card" staggerIndex={1} columns={2} className="h-full">
          <div className="h-full bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between shadow-sm">
            <div>
              <div className="relative aspect-[16/7] bg-[#092116] overflow-hidden">
                <MediaImage
                  imageKey="product_brewing_ritual"
                  alt={t('Nghệ thuật Pha Chế Chuẩn Mực', 'Coffee Brewing Guide')}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#061810]/85 via-[#061810]/20 to-transparent" />
                <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#FDE68A]">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
                    <Flame className="w-3.5 h-3.5" />
                    {t('Công thức Chuẩn · 90–94°C', 'Calibrated Brew · 90–94°C')}
                  </span>
                  <span className="font-mono text-white/85">Phin · Espresso · V60</span>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Nghệ thuật Pha Chế Chuẩn Mực', 'Coffee Brewing Guide')}
                </h3>
                <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                  {t(
                    'Công thức tham chiếu song ngữ & máy tính tỷ lệ tự động cho Phin Việt Nam (20g · ủ 30s), Espresso (18g → 36g · 90–94°C), Pour-over V60, French Press và Cold Brew 16h.',
                    'Interactive bilingual recipes & ratio calculator for Vietnamese Phin (20g · 30s bloom), Espresso (18g → 36g · 90–94°C), V60 Pour-over, French Press, and 16h Cold Brew.'
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  <Link
                    to={localePath('/cam-nang-pha-che')}
                    className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-white/6 border border-[#202020]/10 dark:border-white/10 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]"
                  >
                    {t('Cẩm nang pha chế', 'Brewing Handbook')}
                  </Link>
                  <Link
                    to={localePath('/coffee/ca-phe-phin-giay')}
                    className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-white/6 border border-[#202020]/10 dark:border-white/10 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]"
                  >
                    {t('Phin giấy 10g', 'Drip Bags 10g')}
                  </Link>
                  <Link
                    to={localePath('/personalities')}
                    className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-white/6 border border-[#202020]/10 dark:border-white/10 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]"
                  >
                    {t('Chọn gu theo 8 Linh vật', '8 Personalities')}
                  </Link>
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 pb-5 pt-2 border-t border-[#202020]/8 dark:border-white/10">
              <Link
                to={localePath('/brewing')}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                <span>{t('Mở hướng dẫn & máy tính pha chế', 'Open Brewing Calculator & Guide')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 8B. ROAR DIGITAL ATELIER — AI BARISTA LENS & 360° 3D STUDIO (Collapsible) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-5 roar-cv-auto">
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#131D18] border border-[#202020]/10 dark:border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setAtelierOpen((v) => !v)}
            aria-expanded={atelierOpen}
            className="w-full px-4 py-3 sm:px-6 sm:py-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <p className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] font-semibold">
                {t('ROAR DIGITAL ATELIER · AI BARISTA LENS · 3D 360° · B2B', 'ROAR DIGITAL ATELIER · AI LENS · 3D 360° · B2B')}
              </p>
              <h3 className="font-serif text-base sm:text-lg font-bold text-[#141A17] dark:text-[#F5F2EB] mt-0.5 truncate">
                {t('Công cụ Chuyên sâu dành cho Người yêu Cà phê & Chủ Quán', 'Interactive Studio for Coffee Lovers & Café Owners')}
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00552B]/20 dark:border-[#C6A667]/30 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 whitespace-nowrap">
              <span>{atelierOpen ? t('Thu gọn', 'Collapse') : t('Mở 4 công cụ', 'Expand 4 Tools')}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${atelierOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>

          {atelierOpen && (
          <div className="px-4 pb-5 pt-4 sm:px-6 border-t border-[#202020]/10 dark:border-white/10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                tag: 'AI Vision',
                titleVi: 'ROAR AI Barista Lens',
                titleEn: 'ROAR AI Barista Lens',
                descVi: 'Chụp ảnh tách Espresso hoặc hạt rang — AI chấm điểm crema & gợi ý chỉnh cỡ xay 3 bước.',
                descEn: 'Upload espresso crema or roasted bean photos for instant scoring & 3-step dial-in advice.',
                to: '/ai-barista-lens',
              },
              {
                tag: '3D 360°',
                titleVi: 'Studio Bao Bì & Hộp Quà 3D',
                titleEn: '360° 3D Packaging Studio',
                descVi: 'Xoay trực quan túi van 1 chiều, mở nắp hộp quà nam châm & đổi 4 phiên bản chất liệu.',
                descEn: 'Rotate one-way valve pouches, open hinged luxury gift boxes, and preview 4 material finishes.',
                to: '/3d-studio',
              },
              {
                tag: 'B2B Café',
                titleVi: 'Bộ Mẫu Thử Quán & Báo Giá',
                titleEn: 'Café Sample Kit & Quote',
                descVi: 'Nhận 3–5 dòng hạt rang mộc thử máy pha cùng bảng giá sỉ PDF & tư vấn công thức.',
                descEn: 'Order 3–5 pure roast samples with instant PDF wholesale pricing for your coffee shop.',
                to: '/mau-thu-quan-cafe',
              },
              {
                tag: 'Farm to Cup',
                titleVi: 'Hành Trình 8 Bước Tây Nguyên',
                titleEn: '8-Stage Farm to Cup',
                descVi: 'Minh bạch thông số từ thổ nhưỡng Bazan, sơ chế Natural/Honey/CBU đến tách pha chuẩn.',
                descEn: 'Full transparency from volcanic basalt terroir and processing tracks to calibrated extraction.',
                to: '/farm-to-cup',
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={localePath(item.to)}
                className="group rounded-xl bg-white dark:bg-[#17241E] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-semibold">
                    {item.tag}
                  </span>
                  <h4 className="font-serif text-base font-bold text-[#141A17] dark:text-white group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                    {t(item.titleVi, item.titleEn)}
                  </h4>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {t(item.descVi, item.descEn)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  <span>{t('Mở trải nghiệm', 'Open now')}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            ))}
          </div>
          </div>
          )}
        </div>
      </section>

      {/* 9. SIGNATURE RESERVE LUXURY SPOTLIGHT */}
      <section className="relative overflow-hidden bg-[#070807] text-[#F8F5EF] py-6 sm:py-8 border-y border-[#C6A667]/20">
        {/* Subtle atmospheric champagne & forest glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 78% 35%, rgba(198,166,103,0.11), transparent 55%), radial-gradient(circle at 15% 80%, rgba(0,85,43,0.14), transparent 50%)',
          }}
        />

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Narrative & Blend Architecture */}
          <div className="lg:col-span-6 space-y-6">
            <ScrollReveal variant="header" className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-8 h-px bg-[#C6A667]" />
                <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-[#C6A667]">
                  {t('Phiên bản Độc bản · Báo Đen', 'Flagship Reserve · Black Panther')}
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.1] text-balance">
                  ROAR COFFEE{' '}
                  <span className="block text-[#C6A667] font-semibold mt-1">
                    SIGNATURE RESERVE
                  </span>
                </h2>
              </div>
            </ScrollReveal>

            <p className="text-sm sm:text-base text-[#F8F5EF]/78 leading-relaxed max-w-xl">
              {t(
                'Tuyệt phẩm sang trọng mang dấu ấn Báo Đen — phối trộn kiến trúc từ nhân xanh CBU chỉ định trong diện mạo hộp thiếc đen huyền và vàng champagne dành cho thưởng thức tinh tế và quà tặng cấp cao.',
                'Our flagship Black Panther edition — an architectural blend anchored by CBU-washed highland lots, presented in matte obsidian and champagne gold for refined rituals and executive gifting.'
              )}
            </p>

            {/* Precision 60 / 20 / 20 Blend Ratio Architecture */}
            <div className="space-y-3 pt-1 max-w-xl">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#F8F5EF]/55">
                <span>{t('Tỷ lệ Phối trộn Độc bản', 'Signature Blend Architecture')}</span>
                <span className="font-mono text-[#C6A667]">60 · 20 · 20</span>
              </div>

              <div className="h-1.5 rounded-full overflow-hidden flex gap-1 bg-white/5">
                <div className="h-full bg-[#C6A667] rounded-l-full" style={{ width: '60%' }} />
                <div className="h-full bg-[#8A7143]" style={{ width: '20%' }} />
                <div className="h-full bg-[#1C6B45] rounded-r-full" style={{ width: '20%' }} />
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1 border-t border-white/10">
                <div>
                  <div className="font-mono text-base sm:text-lg font-bold text-[#C6A667] tabular-nums">60%</div>
                  <div className="text-xs font-semibold text-white">Robusta S18</div>
                  <div className="text-[11px] text-[#F8F5EF]/55">{t('Nội lực đậm sánh', 'Commanding body')}</div>
                </div>
                <div>
                  <div className="font-mono text-base sm:text-lg font-bold text-[#D6C39A] tabular-nums">20%</div>
                  <div className="text-xs font-semibold text-white">Culi Peaberry</div>
                  <div className="text-[11px] text-[#F8F5EF]/55">{t('Hậu vị nhung lụa', 'Velvety depth')}</div>
                </div>
                <div>
                  <div className="font-mono text-base sm:text-lg font-bold text-[#67B58D] tabular-nums">20%</div>
                  <div className="text-xs font-semibold text-white">Arabica CBU</div>
                  <div className="text-[11px] text-[#F8F5EF]/55">{t('Hương hoa thanh lịch', 'Floral lift')}</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={localePath('/signature-reserve')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#C6A667] text-[#111111] text-sm font-bold rounded-lg hover:bg-[#d5b578] transition-colors shadow-lg shadow-[#C6A667]/10"
              >
                <span>{t('Khám phá Signature Reserve', 'Discover Signature Reserve')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={localePath('/product/signature-reserve')}
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#C6A667]/40 bg-white/[0.02] text-[#C6A667] text-sm font-medium rounded-lg hover:bg-[#C6A667]/10 hover:border-[#C6A667] transition-colors"
              >
                <span>{t('Đặt mua ngay', 'Shop Reserve Edition')}</span>
              </Link>
            </div>
          </div>

          {/* Right Unified Gallery Stage */}
          <div className="lg:col-span-6 space-y-3 sm:space-y-4">
            <div className="group relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#C6A667]/30 bg-[#0D0F0E] shadow-2xl">
              <MediaImage
                imageKey="product_signature_reserve"
                alt="ROAR COFFEE Signature Reserve Obsidian & Gold Edition"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                    Obsidian Canister · Champagne Foil
                  </p>
                  <p className="text-sm sm:text-base font-semibold text-white">
                    {t('Hộp thiếc 250g & Hộp quà Cao cấp 500g', '250g Tin & 500g Luxury Gift Box')}
                  </p>
                </div>
                <span className="hidden sm:inline-block font-mono text-[11px] text-[#F8F5EF]/70 border border-white/15 bg-black/50 backdrop-blur-sm px-2.5 py-1 rounded">
                  Agtron ~48
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3 sm:gap-4 items-stretch">
              <div className="col-span-4 sm:col-span-4 aspect-square rounded-xl overflow-hidden border border-[#C6A667]/30 bg-[#0B0B0B]">
                <MediaImage
                  imageKey="mascot_panther"
                  alt="Black Panther Crest — Signature Reserve"
                  className="w-full h-full object-cover scale-[1.05]"
                />
              </div>
              <div className="col-span-8 sm:col-span-8 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 flex flex-col justify-between gap-2">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C6A667]">
                    {t('Hồ sơ Hương vị & Quà tặng', 'Tasting & Gifting Notes')}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                    {t(
                      'Cacao đen nguyên chất · Vani ấm · Quả sung sấy · Hậu vị nhung lụa',
                      'Pure cacao nib · Warm vanilla bean · Dried fig · Silky cashmere finish'
                    )}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#F8F5EF]/65 leading-relaxed line-clamp-2">
                    {t(
                      'Phối trộn chuẩn mực cho Espresso, Phin sang trọng và quà tặng đối tác cao cấp.',
                      'Calibrated for velvety espresso, refined Phin service, and bespoke corporate gifting.'
                    )}
                  </p>
                </div>
                <Link
                  to={localePath('/product/signature-reserve')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C6A667] hover:underline pt-1"
                >
                  <span>{t('Xem chi tiết thông số & đặt hộp quà →', 'View full specs & gift sets →')}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10 & 11. WHOLESALE / DISTRIBUTION + OEM & EXPORT */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <ScrollReveal variant="card" staggerIndex={0} columns={2} className="h-full">
          <div className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 space-y-4">
            <PackageCheck className="w-6 h-6 text-[#00552B] dark:text-[#C6A667]" />
            <h3 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Phân phối, Bán sỉ & Giải pháp HORECA', 'Wholesale, Distribution & HORECA')}
            </h3>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {t(
                'Cung ứng ổn định cho chuỗi cà phê, nhà hàng, khách sạn, siêu thị và nhà phân phối với chính sách giá đối tác, mẫu thử và hỗ trợ kỹ thuật pha chế.',
                'Dedicated partner supply for cafes, hotels, restaurants, retailers, and distributors — featuring tiered partner pricing, sample kits, and barista consultation.'
              )}
            </p>
            <Link to={localePath('/partners')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
              <span>{t('Cổng đối tác B2B', 'Enter B2B Partner Portal')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="card" staggerIndex={1} columns={2} className="h-full">
          <div className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 space-y-4">
            <Globe2 className="w-6 h-6 text-[#00552B] dark:text-[#C6A667]" />
            <h3 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Gia công OEM, Nhãn riêng & Xuất khẩu Quốc tế', 'OEM, Private Label & Global Export')}
            </h3>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {t(
                'Hỗ trợ tìm nguồn nhân xanh, gia công rang xay, đóng gói nhãn hiệu riêng (Private Label) và tư vấn hồ sơ xuất khẩu theo năng lực xác thực từng dự án.',
                'End-to-end green coffee sourcing, contract roasting, private-label packaging, MOQ planning, and verified export documentation support for international buyers.'
              )}
            </p>
            <Link to={localePath('/oem-export')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
              <span>{t('Gửi yêu cầu OEM / Xuất khẩu', 'Submit OEM & Export Inquiry')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </ScrollReveal>
      </section>

      {/* 12 & 13. MEMBER BENEFITS & ACTIVE PROMOTIONS */}
      <section className="bg-white dark:bg-[#131D18] border-y border-[#202020]/10 dark:border-white/10 py-4 sm:py-5">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-3.5">
          <ScrollReveal variant="header" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                <h2 className="text-lg sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight">
                  {t('Thành viên ROAR COFFEE & Điểm Thưởng', 'ROAR COFFEE Members & Rewards')}
                </h2>
              </div>
              <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-snug">
                {t(
                  'Tích 1 điểm / 10.000đ (1 điểm = 100đ) · 4 hạng Thành viên, Bạc, Vàng & Reserve.',
                  'Earn 1 pt / 10,000₫ (1 pt = 100₫) across 4 tiers: Member, Silver, Gold & Reserve.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link to={localePath('/account')} className="px-3.5 py-2 bg-[#00552B] text-white text-xs font-semibold rounded-lg hover:bg-[#003D25] transition-colors">
                {t('Đăng ký / Đăng nhập', 'Join Members')}
              </Link>
              <Link to={localePath('/play')} className="px-3.5 py-2 bg-[#C6A667] text-[#111111] text-xs font-bold rounded-lg hover:bg-[#b59454] transition-colors">
                {t('Chơi Mini-Game →', 'Play & Win →')}
              </Link>
              <Link to={localePath('/promotions')} className="px-3.5 py-2 border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold rounded-lg hover:bg-[#00552B]/5 transition-colors">
                {t('Tất cả ưu đãi', 'All Offers')}
              </Link>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {promotions.map((promo, idx) => (
              <ScrollReveal key={promo.id} variant="card" staggerIndex={idx} columns={4} className="h-full">
                <div className="h-full bg-[#F8F5EF] dark:bg-[#1A2820] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between hover:border-[#C6A667]/60 transition-colors">
                  <div>
                    <div className="relative aspect-[16/8] bg-[#0B120E] overflow-hidden">
                      <MediaImage
                        imageKey={getPromoVoucherImage(promo)}
                        alt={lang === 'vi' ? promo.title_vi : promo.title_en}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#111111]/85 text-[#C6A667] font-mono text-[10px] font-bold tracking-wider">
                        {promo.code}
                      </span>
                      <span className="hidden sm:inline-block absolute bottom-1.5 right-2 px-1.5 py-0.5 rounded bg-black/70 text-white/90 font-mono text-[9px] tabular-nums">
                        {promo.end_date}
                      </span>
                    </div>
                    <div className="p-2.5 sm:p-3 space-y-1">
                      <h3 className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">
                        {lang === 'vi' ? promo.title_vi : promo.title_en}
                      </h3>
                      <p className="hidden sm:block text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-snug line-clamp-2">
                        {lang === 'vi' ? promo.description_vi : promo.description_en}
                      </p>
                    </div>
                  </div>
                  <div className="px-2.5 sm:px-3 pb-2.5">
                    <Link
                      to={localePath('/shop')}
                      className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                    >
                      <span>{t('Mua sắm ngay', 'Shop Now')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 13.2 & 13.5. ROAR COFFEE LAB & COMMUNITY HUB (Collapsible to keep HomePage crisp & super fast) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 pb-1 roar-cv-auto">
        <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setLabCommunityOpen((v) => !v)}
            aria-expanded={labCommunityOpen}
            className="w-full px-4 py-3 sm:px-6 sm:py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('ROAR Coffee Lab · Cộng Đồng & Tương Tác', 'ROAR Coffee Lab · Community & Sensory Hub')}
              </p>
              <h2 className="text-base sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5 truncate">
                {t('Tìm Gu 30s · Bánh Xe Hương Vị · Hộp Quà · Mua Chung & Săn Mẻ Rang', '30s Taste Quiz · Flavor Wheel · Gift Box · Group Orders & Roast Drops')}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00552B]/20 dark:border-[#C6A667]/30 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 whitespace-nowrap">
              <span>{labCommunityOpen ? t('Thu gọn', 'Collapse') : t('Mở trải nghiệm', 'Expand Hub')}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${labCommunityOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>

          {labCommunityOpen && (
          <div className="border-t border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-6 bg-[#F8F5EF]/40 dark:bg-[#0E1512]/40">
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('ROAR Coffee Lab · Trải Nghiệm Tương Tác', 'ROAR Coffee Lab · Interactive Sensory Tools')}
              </h3>
              <Link to={localePath('/coffee-lab')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap">
                {t('Mở ROAR Coffee Lab →', 'Open ROAR Coffee Lab →')}
              </Link>
            </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              to: '/coffee-lab?tab=quiz',
              icon: Sparkles,
              eyebrowVi: '01 · TRẮC NGHIỆM 30S',
              eyebrowEn: '01 · 30S TASTE QUIZ',
              titleVi: 'Tìm Đúng Gu & Cá Tính ROAR',
              titleEn: 'Find Your ROAR Archetype',
              descVi: '4 câu hỏi nhanh định vị gu đậm – thơm – thanh, gợi ý 2 dòng hạt hợp nhất & xuất ảnh Story 9:16.',
              descEn: '4 quick questions map your palate to 1 of 8 ROAR personalities with top 2 coffee matches.',
              ctaVi: 'Làm trắc nghiệm ngay',
              ctaEn: 'Start 30s Quiz',
            },
            {
              to: '/coffee-lab?tab=wheel',
              icon: Compass,
              eyebrowVi: '02 · BÁNH XE HƯƠNG VỊ',
              eyebrowEn: '02 · FLAVOR WHEEL',
              titleVi: 'Chạm Múi Hương Lọc Sản Phẩm',
              titleEn: 'Interactive Sensory Wheel',
              descVi: 'Bánh xe 8 tầng hương Sô-cô-la, Caramel, Hoa Nhài, Cam Chanh... lọc trực tiếp danh mục ROAR.',
              descEn: 'Click any of 8 sensory slices—Cacao, Caramel, Jasmine, Citrus—to filter live coffee lots.',
              ctaVi: 'Xoay bánh xe hương vị',
              ctaEn: 'Explore Flavor Wheel',
            },
            {
              to: '/coffee-lab?tab=giftbox',
              icon: Gift,
              eyebrowVi: '03 · HỘP QUÀ & THIỆP ĐIỆN TỬ',
              eyebrowEn: '03 · CUSTOM GIFT BOX',
              titleVi: 'Tự Chọn 2–3 Món Giảm Đến 12%',
              titleEn: 'Build a Gift Box (-12%)',
              descVi: 'Chọn hộp sơn mài/tre, tự phối 2–3 dòng cà phê, viết thiệp tải ảnh PNG & tùy chọn ẩn giá phiếu giao.',
              descEn: 'Pair 2–3 ROAR coffees with automatic bundle savings, downloadable e-card & hide-price option.',
              ctaVi: 'Thiết kế hộp quà',
              ctaEn: 'Design Gift Box',
            },
            {
              to: '/coffee-lab?tab=timer',
              icon: Timer,
              eyebrowVi: '04 · ĐỒNG HỒ PHA TRỰC TIẾP',
              eyebrowEn: '04 · LIVE BREW TIMER',
              titleVi: 'Đếm Ngược Từng Bước Pha Chuẩn',
              titleEn: 'Step-by-Step Brew Timer',
              descVi: 'Phin Việt Nam, V60, Espresso & Cold Brew — tự nhân tỷ lệ 1–4 ly kèm chuông báo từng giai đoạn.',
              descEn: 'Phin, V60, Espresso & Cold Brew presets with 1–4 cup ratio scaling and soft chime alerts.',
              ctaVi: 'Bấm giờ pha ngay',
              ctaEn: 'Launch Brew Timer',
            },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <ScrollReveal key={card.to} variant="card" staggerIndex={idx} columns={4} className="h-full">
                <Link
                  to={localePath(card.to)}
                  className="group h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#00552B]/15 dark:border-[#C6A667]/25 hover:border-[#00552B] dark:hover:border-[#C6A667] p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667]">
                        {lang === 'vi' ? card.eyebrowVi : card.eyebrowEn}
                      </span>
                      <Icon className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    </div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                      {lang === 'vi' ? card.titleVi : card.titleEn}
                    </h3>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                      {lang === 'vi' ? card.descVi : card.descEn}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] pt-2 border-t border-[#202020]/8 dark:border-white/8">
                    <span>{lang === 'vi' ? card.ctaVi : card.ctaEn}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
        <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
          <span className="text-[#202020]/55 dark:text-[#F1EFEA]/60 font-medium">
            {t('Công cụ mới trong Lab:', 'New in Coffee Lab:')}
          </span>
          <Link to={localePath('/coffee-lab?tab=blend')} className="hover:underline inline-flex items-center gap-1 whitespace-nowrap">
            <span>{t('Xưởng Tự Phối Trộn & In Nhãn Riêng →', 'Custom Blend & Bag Label Studio →')}</span>
          </Link>
          <span aria-hidden="true" className="text-[#202020]/20 dark:text-white/20">·</span>
          <Link to={localePath('/coffee-lab?tab=troubleshoot')} className="hover:underline inline-flex items-center gap-1 whitespace-nowrap">
            <span>{t('Bác Sĩ Pha Chế (Chỉnh vị 1 chạm) →', 'Barista Brew Troubleshooter →')}</span>
          </Link>
          <span aria-hidden="true" className="text-[#202020]/20 dark:text-white/20">·</span>
          <Link to={localePath('/coffee-lab?tab=caffeine')} className="hover:underline inline-flex items-center gap-1 whitespace-nowrap">
            <span>{t('Lịch Uống Caffeine & Giấc Ngủ →', 'Daily Caffeine & Sleep Planner →')}</span>
          </Link>
        </div>
          </div>

          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Cộng Đồng & Lan Tỏa ROAR', 'ROAR Community & Viral Hub')}
              </h3>
              <Link to={localePath('/community')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap">
                {t('Mở Trung Tâm Cộng Đồng →', 'Open Community Hub →')}
              </Link>
            </div>

        <LazyViewportSection minHeight="180px">
          <DailyCoffeePollCard compact />
        </LazyViewportSection>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              to: '/community?tab=story',
              icon: Sparkles,
              eyebrowVi: '01 · THẺ STORY 9:16',
              eyebrowEn: '01 · 9:16 STORY CARD',
              titleVi: 'Thẻ Gu Cà Phê Cá Nhân',
              titleEn: 'Coffee Identity Card',
              descVi: 'Chọn 1 trong 8 linh vật bản sắc ROAR, xuất ảnh chuẩn Instagram/TikTok kèm mã QR mời bạn.',
              descEn: 'Pick your ROAR archetype & export a 1080×1920 PNG Story card with embedded invite QR.',
              ctaVi: 'Tạo thẻ ngay',
              ctaEn: 'Create Card',
            },
            {
              to: '/community?tab=group',
              icon: Users,
              eyebrowVi: '02 · MUA CHUNG VĂN PHÒNG',
              eyebrowEn: '02 · OFFICE GROUP ORDER',
              titleVi: 'Gom Đơn & Chia Bill Tự Động',
              titleEn: 'Shared Cart & Auto-Split',
              descVi: 'Tạo link gửi nhóm Zalo để cùng gom đơn đạt Freeship 500.000₫ hoặc mốc sỉ 5kg (-6%).',
              descEn: 'Share one room link to unlock 500.000₫ Freeship or 5kg (-6%) wholesale tiers together.',
              ctaVi: 'Tạo phòng gom đơn',
              ctaEn: 'Start Group Order',
            },
            {
              to: '/community?tab=feed',
              icon: Camera,
              eyebrowVi: '03 · GÓC BARISTA TẠI GIA',
              eyebrowEn: '03 · MORNING BREW WALL',
              titleVi: 'Khoe Ly Sáng & Công Thức Pha',
              titleEn: 'Morning Brew Feed',
              descVi: 'Đăng ảnh ly cà phê sáng kèm tỷ lệ/nhiệt độ pha, nhận +30 điểm và đua Top Barista tuần.',
              descEn: 'Post your morning cup & recipe, earn +30 pts, and climb the weekly home barista board.',
              ctaVi: 'Khoe ly sáng nay',
              ctaEn: 'Post Your Brew',
            },
            {
              to: '/community?tab=referral',
              icon: Gift,
              eyebrowVi: '04 · TIẾP SỨC 3 BẠN',
              eyebrowEn: '04 · CO-OP BOOST CHEST',
              titleVi: 'Mở Rương Voucher 100.000₫',
              titleEn: 'Unlock 100.000₫ Voucher',
              descVi: 'Nhờ 3 bạn bấm tiếp sức để mở khóa mã ROARBOOST100 và leo 4 mốc thưởng mời bạn.',
              descEn: 'Get 3 friends to boost your chest for ROARBOOST100 and climb the 4-tier referral ladder.',
              ctaVi: 'Mở rương tiếp sức',
              ctaEn: 'Open Boost Chest',
            },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <ScrollReveal key={card.to} variant="card" staggerIndex={idx} columns={4} className="h-full">
                <Link
                  to={localePath(card.to)}
                  className="group h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/50 p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667]">
                        {lang === 'vi' ? card.eyebrowVi : card.eyebrowEn}
                      </span>
                      <Icon className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    </div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                      {lang === 'vi' ? card.titleVi : card.titleEn}
                    </h3>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                      {lang === 'vi' ? card.descVi : card.descEn}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] pt-2 border-t border-[#202020]/8 dark:border-white/8">
                    <span>{lang === 'vi' ? card.ctaVi : card.ctaEn}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>

        {/* Interactive Spotlight Strip: Live Roast Drop · Coffee × Nuts Pairing · ROAR Wrapped */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {[
            {
              to: '/san-me-rang-moi',
              icon: Flame,
              badgeVi: 'LIVE ROAST DROP · -25%',
              badgeEn: 'LIVE ROAST DROP · -25%',
              titleVi: 'Săn Mẻ Rang Mới Trong 48h',
              titleEn: 'Live Micro-Lot Roast Drops',
              descVi: 'Gom chung mẻ rang nóng từ Buôn Ma Thuột & Cầu Đất — càng nhiều người gom, mã giảm càng sâu (ROARDROP10/18/25).',
              descEn: 'Join live small-batch roasts from Dak Lak & Cau Dat — unlock deeper group tiers up to 25% off.',
              ctaVi: 'Giữ suất mẻ rang',
              ctaEn: 'Reserve Drop',
            },
            {
              to: '/ghep-cap-ca-phe-hat',
              icon: Coffee,
              badgeVi: 'CÀ PHÊ × HẠT · -10%',
              badgeEn: 'COFFEE × NUTS · -10%',
              titleVi: 'Trạm Ghép Cặp Cà Phê & Hạt',
              titleEn: 'Coffee × Highland Nuts Lab',
              descVi: 'Chấm điểm đồng điệu cảm quan giữa 20+ gu cà phê với Macca, Hạt Điều, Cacao Đắk Lắk — 1 chạm áp ROARCOMBO10.',
              descEn: 'Score sensory harmony between ROAR coffees & Highland Macadamia, Cashew, and Cacao with 1-click ROARCOMBO10.',
              ctaVi: 'Ghép cặp chuẩn gu',
              ctaEn: 'Launch Pairing Lab',
            },
            {
              to: '/roar-wrapped',
              icon: Award,
              badgeVi: 'ROAR WRAPPED · 9:16 HD',
              badgeEn: 'ROAR WRAPPED · 9:16 HD',
              titleVi: 'Tổng Kết Gu & Xuất Poster Story',
              titleEn: 'Your Coffee Year Wrapped',
              descVi: 'Tổng hợp kỷ lục Q-Grader, bản đồ 12 tỉnh, bộ sưu tập 8 Linh Vật GS1 thành ảnh Poster 1080×1920 chia sẻ ngay.',
              descEn: 'Turn your Q-Grader accuracy, 12-province map, and GS1 Blind-Box badges into a shareable 1080×1920 Story poster.',
              ctaVi: 'Xem Wrapped của tôi',
              ctaEn: 'Open My Wrapped',
            },
          ].map((spot, idx) => {
            const SpotIcon = spot.icon;
            return (
              <ScrollReveal key={spot.to} variant="card" staggerIndex={idx} columns={3} className="h-full">
                <Link
                  to={localePath(spot.to)}
                  className="group h-full rounded-xl bg-gradient-to-br from-[#003D25] to-[#00552B] text-[#F8F5EF] border border-[#C6A667]/35 hover:border-[#C6A667] p-5 flex flex-col justify-between gap-3.5 transition-all hover:-translate-y-0.5 shadow-sm"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6CB8A]">
                        {lang === 'vi' ? spot.badgeVi : spot.badgeEn}
                      </span>
                      <SpotIcon className="w-4 h-4 text-[#E6CB8A]" />
                    </div>
                    <h3 className="text-base font-bold text-white group-hover:text-[#F3D79B] transition-colors">
                      {lang === 'vi' ? spot.titleVi : spot.titleEn}
                    </h3>
                    <p className="text-xs text-[#F8F5EF]/80 leading-relaxed">
                      {lang === 'vi' ? spot.descVi : spot.descEn}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E6CB8A] pt-2 border-t border-white/15">
                    <span>{lang === 'vi' ? spot.ctaVi : spot.ctaEn}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
          </div>
          </div>
          )}
        </div>
      </section>

      {/* 14. COFFEE JOURNAL */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-3.5">
        <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Tạp chí & Tri thức Cà phê', 'Coffee Journal')}
            </p>
            <h2 className="text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-1">
              {t('Góc nhìn chuyên sâu từ ROAR COFFEE', 'Editorial & Origin Science')}
            </h2>
          </div>
          <Link to={localePath('/journal')} className="text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap">
            {t(`Đọc tất cả ${totalJournalCount} bài viết →`, `View All ${totalJournalCount} Articles →`)}
          </Link>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {articles.map((a, idx) => (
            <ScrollReveal key={a.id} variant="card" staggerIndex={idx} columns={3} className="h-full">
              <Link
                to={localePath(`/journal/${a.slug}`)}
                className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform"
              >
                <div className="aspect-[4/5] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden">
                  <MediaImage
                    imageKey={a.image_key}
                    alt={lang === 'vi' ? a.title_vi : a.title_en}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      <span>{localizeJournalCategory(a.category, lang)}</span>
                      <span>·</span>
                      <span>{a.read_minutes} {t('phút đọc', 'min read')}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                      {lang === 'vi' ? a.title_vi : a.title_en}
                    </h3>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2">
                      {lang === 'vi' ? a.excerpt_vi : a.excerpt_en}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] pt-2 inline-block">
                    {t('Đọc bài viết →', 'Read Article →')}
                  </span>
                </div>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* 15. QUICK-ACCESS SEO SOLUTION HUBS & VIRAL GROWTH STRIP (Collapsible) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-8 pt-1 roar-cv-auto">
        <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setSeoHubsOpen((v) => !v)}
            aria-expanded={seoHubsOpen}
            className="w-full px-4 py-3 sm:px-6 sm:py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('Chọn Cà Phê Chuẩn Gu · 9 Chuyên Trang & Công Cụ Viral', 'Curated Coffee Hubs · 9 Guides & Viral Tools')}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5 truncate">
                {t('Tìm nhanh đúng dòng cà phê, tính chi phí 1 ly & làm KOC ROAR', 'Jump straight to brew guides, cost calculator & ROAR KOC tools')}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00552B]/20 dark:border-[#C6A667]/30 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 whitespace-nowrap">
              <span>{seoHubsOpen ? t('Thu gọn', 'Collapse') : t('Mở chuyên trang', 'Expand Hubs')}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${seoHubsOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>

          {seoHubsOpen && (
          <div className="border-t border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-4">
          <div className="flex justify-end">
            <Link
              to={localePath('/giai-phap')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('Xem tất cả 9 Chuyên trang', 'Browse all 9 Hubs')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              {
                to: '/so-sanh-chi-phi-1-ly',
                kickerVi: 'TIẾT KIỆM TỚI 14 TRIỆU/NĂM',
                kickerEn: 'SAVE UP TO 14M VND/YEAR',
                titleVi: 'Tính Tiền Cà Phê 1 Năm',
                titleEn: '1-Year Coffee Cost Calculator',
                descVi: 'So sánh giá 1 ly quán 45K vs tự pha ROAR chỉ từ 6.000₫ + xuất thẻ 9:16.',
                descEn: 'Compare 45K cafe cups vs 6K home brew + export 9:16 card.',
              },
              {
                to: '/mo-khoa-qua-nhom',
                kickerVi: 'MỜI 2 BẠN · NHẬN QUÀ NGAY',
                kickerEn: 'INVITE 2 FRIENDS · INSTANT GIFT',
                titleVi: 'Mở Khóa 50K / Phin Giấy 0₫',
                titleEn: 'Unlock 50K / Free Drip Bag',
                descVi: 'Chia sẻ mã ROARNHOM50 cho bạn bè cùng thưởng thức cà phê rang mộc sạch.',
                descEn: 'Share ROARNHOM50 with friends to unlock instant clean-roast rewards.',
              },
              {
                to: '/tim-gu-ca-phe',
                kickerVi: 'TRẮC NGHIỆM 30 GIÂY · -15%',
                kickerEn: '30-SEC TASTE QUIZ · -15%',
                titleVi: 'Tìm Đúng Gu Cà Phê MBTI',
                titleEn: 'MBTI Coffee Taste Quiz',
                descVi: 'Gợi ý Combo 2 túi hợp gu nhất kèm mã ROARGU15 và ảnh Story 9:16.',
                descEn: 'Get a 2-bag matched bundle with ROARGU15 & 9:16 Story export.',
              },
              {
                to: '/tuyen-koc-ctv',
                kickerVi: 'VỐN 0₫ · HOA HỒNG TỚI 12%',
                kickerEn: 'ZERO CAPITAL · UP TO 12%',
                titleVi: 'Làm KOC / CTV ROAR COFFEE',
                titleEn: 'Join ROAR KOC & Affiliate',
                descVi: 'Lấy link + QR + 4 kịch bản quay TikTok 15s sẵn dùng chỉ trong 10 giây.',
                descEn: 'Generate your link, QR & 4 ready-to-film 15s TikTok scripts.',
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={localePath(item.to)}
                className="group rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/70 dark:bg-[#0E1512]/80 hover:border-[#00552B] dark:hover:border-[#C6A667] p-3.5 flex flex-col justify-between gap-2 transition-colors"
              >
                <div className="space-y-1">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
                    {lang === 'vi' ? item.kickerVi : item.kickerEn}
                  </p>
                  <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#F3D79B] transition-colors">
                    {lang === 'vi' ? item.titleVi : item.titleEn}
                  </p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed">
                    {lang === 'vi' ? item.descVi : item.descEn}
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                  <span>{t('Mở ngay', 'Open now')}</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>

          <div className="pt-3 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap items-center gap-x-2.5 gap-y-2">
            <span className="text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Theo nhu cầu:', 'By intent:')}
            </span>
            {SEO_LANDING_HUBS.map((hub) => (
              <Link
                key={hub.slug}
                to={localePath(hub.directPath)}
                className="text-xs font-medium text-[#202020]/80 dark:text-[#F1EFEA]/85 hover:text-[#00552B] dark:hover:text-[#F3D79B] px-2.5 py-1 rounded-md border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/40 bg-[#F8F5EF]/50 dark:bg-[#0E1512]/50 transition-colors"
              >
                {lang === 'vi' ? hub.keywordTagVi : hub.keywordTagEn}
              </Link>
            ))}
          </div>
          </div>
          )}
        </div>
      </section>

      <ProductQuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </div>
  );
};
