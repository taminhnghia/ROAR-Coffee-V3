import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Award, BellRing, Check, ChevronDown, Clock, Coffee, Compass, Factory, Flame, Gift, LayoutGrid, MapPin, Monitor, Nut, Radio, Ruler, ScanEye, Share2, ShieldCheck, Sliders, Sparkles, Stethoscope, Timer, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { BaristaTroubleshooter } from '../components/BaristaTroubleshooter';
import { CaffeineSleepPlanner } from '../components/CaffeineSleepPlanner';
import { CoffeeTasteQuiz } from '../components/CoffeeTasteQuizModal';
import { FlavorWheelExplorer } from '../components/FlavorWheelExplorer';
import { GiftBoxBuilder } from '../components/GiftBoxBuilder';
import { LiveBrewTimer } from '../components/LiveBrewTimer';
import { MoodPairingPicker } from '../components/MoodPairingPicker';
import { SmartVoiceReminderHub } from '../components/SmartVoiceReminderHub';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';

const CoffeeNutsPairingLab = lazy(() =>
  import('../components/CoffeeNutsPairingLab').then((m) => ({ default: m.CoffeeNutsPairingLab }))
);
const InteractiveRoastLab = lazy(() =>
  import('../components/InteractiveRoastLab').then((m) => ({ default: m.InteractiveRoastLab }))
);
const CustomBlendStudio = lazy(() =>
  import('../components/CustomBlendStudio').then((m) => ({ default: m.CustomBlendStudio }))
);
const Gs1AuthenticVerifier = lazy(() =>
  import('../components/Gs1AuthenticVerifier').then((m) => ({ default: m.Gs1AuthenticVerifier }))
);
const BrewRatioGrindStudio = lazy(() =>
  import('../components/BrewRatioGrindStudio').then((m) => ({ default: m.BrewRatioGrindStudio }))
);
const RoarMorningRadio = lazy(() =>
  import('../components/RoarMorningRadio').then((m) => ({ default: m.RoarMorningRadio }))
);
const VietnamHarvestTerroirMap = lazy(() =>
  import('../components/VietnamHarvestTerroirMap').then((m) => ({ default: m.VietnamHarvestTerroirMap }))
);
const CafeTvMenuKiosk = lazy(() =>
  import('../components/CafeTvMenuKiosk').then((m) => ({ default: m.CafeTvMenuKiosk }))
);
const OfficeCoffeePool = lazy(() =>
  import('../components/OfficeCoffeePool').then((m) => ({ default: m.OfficeCoffeePool }))
);
const CoffeeHabitChallenge = lazy(() =>
  import('../components/CoffeeHabitChallenge').then((m) => ({ default: m.CoffeeHabitChallenge }))
);
const OemPrivateLabelEstimator = lazy(() =>
  import('../components/OemPrivateLabelEstimator').then((m) => ({ default: m.OemPrivateLabelEstimator }))
);
const BaristaVisionScanner = lazy(() =>
  import('../components/BaristaVisionScanner').then((m) => ({ default: m.BaristaVisionScanner }))
);

export type LabTab =
  | 'vision_ai'
  | 'tv_menu'
  | 'office_pool'
  | 'habit_7day'
  | 'oem_cost'
  | 'radio'
  | 'harvest_map'
  | 'gs1'
  | 'grind_ratio'
  | 'reminders'
  | 'roast'
  | 'mood'
  | 'pairing'
  | 'quiz'
  | 'blend'
  | 'troubleshoot'
  | 'caffeine'
  | 'wheel'
  | 'giftbox'
  | 'timer';

const LAB_CANONICAL_PATH: Record<LabTab, string> = {
  vision_ai: '/chan-doan-anh-pha-che',
  tv_menu: '/menu-tv-quan',
  office_pool: '/chia-bill-van-phong',
  habit_7day: '/thu-thach-khoa-hoc-7-ngay',
  oem_cost: '/dinh-gia-oem',
  radio: '/radio-sang-roar',
  harvest_map: '/ban-do-mua-vu-ca-phe',
  gs1: '/xac-thuc-gs1',
  grind_ratio: '/thuoc-co-xay-ty-le-pha',
  reminders: '/lich-nhac-giong-noi',
  roast: '/phong-rang-ao',
  mood: '/hom-nay-uong-gi',
  pairing: '/ghep-cap-ca-phe-hat',
  quiz: '/tim-gu-ca-phe',
  blend: '/tu-phoi-tron',
  troubleshoot: '/bac-si-pha-che',
  caffeine: '/lich-caffeine',
  wheel: '/banh-xe-huong-vi',
  giftbox: '/hop-qua-tang',
  timer: '/dong-ho-pha-che',
};

const VALID_LAB_TABS: LabTab[] = [
  'vision_ai',
  'tv_menu',
  'office_pool',
  'habit_7day',
  'oem_cost',
  'radio',
  'harvest_map',
  'gs1',
  'grind_ratio',
  'reminders',
  'roast',
  'mood',
  'pairing',
  'quiz',
  'blend',
  'troubleshoot',
  'caffeine',
  'wheel',
  'giftbox',
  'timer',
];

export const CoffeeLabPage: React.FC<{ defaultTab?: LabTab }> = ({ defaultTab = 'quiz' }) => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = searchParams.get('tab') as LabTab | null;
  const activeTabBtnRef = useRef<HTMLButtonElement | null>(null);
  const gridMenuRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<LabTab>(() => {
    if (tabParam && VALID_LAB_TABS.includes(tabParam)) return tabParam;
    return defaultTab;
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const [allToolsOpen, setAllToolsOpen] = useState(false);

  useEffect(() => {
    if (tabParam && VALID_LAB_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    } else {
      setActiveTab(defaultTab);
    }
  }, [tabParam, defaultTab]);

  useEffect(() => {
    activeTabBtnRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeTab]);

  useEffect(() => {
    if (!allToolsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (gridMenuRef.current && !gridMenuRef.current.contains(e.target as Node)) {
        setAllToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [allToolsOpen]);

  const selectTab = (tab: LabTab) => {
    setActiveTab(tab);
    setAllToolsOpen(false);
    navigate(localePath(LAB_CANONICAL_PATH[tab]), { replace: false });
  };

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath(LAB_CANONICAL_PATH[activeTab])}`;
  }, [activeTab, localePath]);

  const tabs: Array<{ key: LabTab; icon: React.ComponentType<{ className?: string }>; labelVi: string; labelEn: string }> = [
    { key: 'vision_ai', icon: ScanEye, labelVi: 'Soi Ảnh Pha Chế AI', labelEn: 'Barista Vision AI' },
    { key: 'tv_menu', icon: Monitor, labelVi: 'Menu TV Quán 16:9', labelEn: 'Café TV Menu' },
    { key: 'office_pool', icon: Users, labelVi: 'Chia Bill Văn Phòng', labelEn: 'Office Coffee Pool' },
    { key: 'habit_7day', icon: Award, labelVi: 'Thử Thách 7 Ngày', labelEn: '7-Day Challenge' },
    { key: 'oem_cost', icon: Factory, labelVi: 'Định Giá Rang OEM', labelEn: 'OEM Estimator' },
    { key: 'radio', icon: Radio, labelVi: 'Radio Sáng ROAR', labelEn: 'Morning Radio' },
    { key: 'harvest_map', icon: MapPin, labelVi: 'Bản Đồ Mùa Vụ 6 Vùng', labelEn: 'Harvest Map' },
    { key: 'gs1', icon: ShieldCheck, labelVi: 'Xác Thực GS1', labelEn: 'GS1 Verifier' },
    { key: 'grind_ratio', icon: Ruler, labelVi: 'Cỡ Xay 1:1 & Tỷ Lệ', labelEn: 'Grind 1:1 & Ratio' },
    { key: 'reminders', icon: BellRing, labelVi: 'Lịch Nhắc Giọng Nói', labelEn: 'Voice Reminders' },
    { key: 'roast', icon: Flame, labelVi: 'Phòng Rang Ảo', labelEn: 'Roast Curve Lab' },
    { key: 'mood', icon: Coffee, labelVi: 'Hôm Nay Uống Gì?', labelEn: 'Mood & Pairing' },
    { key: 'pairing', icon: Nut, labelVi: 'Ghép Cặp Cà Phê × Hạt', labelEn: 'Coffee × Nuts Pairing' },
    { key: 'quiz', icon: Sparkles, labelVi: 'Tìm Gu 30s', labelEn: '30s Taste Quiz' },
    { key: 'blend', icon: Sliders, labelVi: 'Tự Phối Trộn 3D', labelEn: '3D Custom Blend' },
    { key: 'troubleshoot', icon: Stethoscope, labelVi: 'La Bàn Chiết Xuất', labelEn: 'Extraction Compass' },
    { key: 'caffeine', icon: Clock, labelVi: 'Lịch Caffeine & Ngủ', labelEn: 'Caffeine Planner' },
    { key: 'wheel', icon: Compass, labelVi: 'Bánh Xe Hương Vị', labelEn: 'Flavor Wheel' },
    { key: 'giftbox', icon: Gift, labelVi: 'Thiết Kế Hộp Quà', labelEn: 'Custom Gift Box' },
    { key: 'timer', icon: Timer, labelVi: 'Đồng Hồ Pha Chế', labelEn: 'Live Brew Timer' },
  ];

  const currentTabMeta = tabs.find((item) => item.key === activeTab) || tabs[0];

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] min-h-[75vh]">
      <div className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div ref={gridMenuRef} className="max-w-[1280px] mx-auto px-3 sm:px-6 py-2 sm:py-3 space-y-2 relative">
          {/* Ultra-Compact Row 1: Active Tool Title + Quick Actions */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C6A667] shrink-0">
                LAB
              </span>
              <span className="text-[#F8F5EF]/30 shrink-0">/</span>
              <h1 className="text-sm sm:text-lg font-bold tracking-tight truncate">
                {t(currentTabMeta.labelVi, currentTabMeta.labelEn)}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setAllToolsOpen((v) => !v)}
                aria-expanded={allToolsOpen}
                className={`px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  allToolsOpen
                    ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                    : 'bg-white/10 hover:bg-white/18 border-white/18 text-white'
                }`}
              >
                <LayoutGrid className="w-3 h-3" />
                <span>{t(`${tabs.length} mục`, `${tabs.length} tools`)}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${allToolsOpen ? 'rotate-180' : ''}`} />
              </button>

              <button
                type="button"
                onClick={async () => {
                  await copyShareText(shareUrl);
                  setCopiedLink(true);
                  showToast(
                    t(
                      `Đã sao chép đường dẫn riêng: ${LAB_CANONICAL_PATH[activeTab]}`,
                      `Copied direct URL: ${LAB_CANONICAL_PATH[activeTab]}`
                    )
                  );
                  window.setTimeout(() => setCopiedLink(false), 2200);
                }}
                title={shareUrl}
                aria-label={t('Sao chép liên kết', 'Copy direct link')}
                className="px-2 sm:px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/18 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
              >
                {copiedLink ? <Check className="w-3 h-3 text-[#C6A667]" /> : <Share2 className="w-3 h-3 text-[#C6A667]" />}
                <span className="hidden xs:inline sm:inline">
                  {copiedLink ? t('Đã chép', 'Copied') : t('Chép link', 'Share')}
                </span>
              </button>
            </div>
          </div>

          {/* Ultra-Compact Row 2: Single-Line Horizontal Scroll Strip */}
          <div className="relative -mx-3 sm:mx-0">
            <div
              role="tablist"
              aria-label={t('Công cụ ROAR Coffee Lab', 'ROAR Coffee Lab tools')}
              className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar px-3 sm:px-0 pr-8 sm:pr-0"
            >
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    ref={active ? activeTabBtnRef : null}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectTab(item.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] sm:text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#C6A667] text-[#111111] shadow-xs'
                        : 'bg-white/10 text-[#F8F5EF]/90 hover:bg-white/18'
                    }`}
                  >
                    <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span>{t(item.labelVi, item.labelEn)}</span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none sm:hidden absolute right-0 top-0 bottom-0 w-7 bg-gradient-to-l from-[#003D25] to-transparent"
            />
          </div>

          {/* Optional Compact Popover Grid for Instant Jumping */}
          {allToolsOpen && (
            <div className="rounded-xl bg-[#042A1B] border border-[#C6A667]/35 p-2 shadow-xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={`grid-${item.key}`}
                    type="button"
                    onClick={() => selectTab(item.key)}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11.5px] font-semibold text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#C6A667] text-[#111111]'
                        : 'bg-white/6 text-[#F8F5EF] hover:bg-white/14'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t(item.labelVi, item.labelEn)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-3 sm:py-5">
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-2">
              <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#00552B] dark:border-[#C6A667] border-t-transparent animate-spin" />
              <p className="text-xs font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Đang tải công cụ ROAR Coffee Lab...', 'Loading ROAR Coffee Lab studio...')}
              </p>
            </div>
          }
        >
          {activeTab === 'vision_ai' && <BaristaVisionScanner />}
          {activeTab === 'tv_menu' && <CafeTvMenuKiosk />}
          {activeTab === 'office_pool' && <OfficeCoffeePool />}
          {activeTab === 'habit_7day' && <CoffeeHabitChallenge />}
          {activeTab === 'oem_cost' && <OemPrivateLabelEstimator />}
          {activeTab === 'radio' && <RoarMorningRadio />}
          {activeTab === 'harvest_map' && <VietnamHarvestTerroirMap />}
          {activeTab === 'gs1' && <Gs1AuthenticVerifier embedded />}
          {activeTab === 'grind_ratio' && <BrewRatioGrindStudio embedded />}
          {activeTab === 'reminders' && <SmartVoiceReminderHub />}
          {activeTab === 'roast' && <InteractiveRoastLab />}
          {activeTab === 'mood' && <MoodPairingPicker />}
          {activeTab === 'pairing' && <CoffeeNutsPairingLab />}
          {activeTab === 'quiz' && <CoffeeTasteQuiz />}
          {activeTab === 'blend' && <CustomBlendStudio />}
          {activeTab === 'troubleshoot' && <BaristaTroubleshooter />}
          {activeTab === 'caffeine' && <CaffeineSleepPlanner />}
          {activeTab === 'wheel' && <FlavorWheelExplorer />}
          {activeTab === 'giftbox' && <GiftBoxBuilder />}
          {activeTab === 'timer' && <LiveBrewTimer />}
        </Suspense>

        <EcosystemInterlinkHub context="explore" currentId="lab" />
      </div>
    </div>
  );
};
