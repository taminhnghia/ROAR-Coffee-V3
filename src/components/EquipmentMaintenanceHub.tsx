import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Home,
  RotateCcw,
  Settings,
  Store,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';
import { ContextualBeanBridgeBar } from './ContextualBeanBridgeBar';
import { useUserToolCloudSync } from '../lib/userToolCloudSync';

type CareMode = 'cafe' | 'home';
type WaterHardness = 'soft' | 'medium' | 'hard';

interface EquipmentProfile {
  mode: CareMode;
  waterHardness: WaterHardness;
  machineModel: string;
  grinderModel: string;
  filterModel: string;
  dailyCups: number;
  lastBackflushDate: string;
  lastGasketDate: string;
  lastBurrDate: string;
  lastFilterDate: string;
}

const STORAGE_KEY = 'roar_cafe_equipment_care_v1';

function daysAgo(d: number): string {
  return new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
}

function diffDays(isoDate: string): number {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - dt.getTime()) / 86400000));
}

const CAFE_PRESET: EquipmentProfile = {
  mode: 'cafe',
  waterHardness: 'medium',
  machineModel: 'Nuova Simonelli Appia Life 2G',
  grinderModel: 'Mahlkönig E65S (65mm Flat Steel)',
  filterModel: 'BWT Bestmax M (3.800L)',
  dailyCups: 140,
  lastBackflushDate: daysAgo(5),
  lastGasketDate: daysAgo(110),
  lastBurrDate: daysAgo(180),
  lastFilterDate: daysAgo(135),
};

const HOME_PRESET: EquipmentProfile = {
  mode: 'home',
  waterHardness: 'medium',
  machineModel: 'Breville Barista Express / Delonghi / Gaggia Classic',
  grinderModel: 'Timemore C3 / DF64 / Comandante',
  filterModel: 'Lọc bình Brita / Nước tinh khiết khoáng nhẹ',
  dailyCups: 3,
  lastBackflushDate: daysAgo(18),
  lastGasketDate: daysAgo(45),
  lastBurrDate: daysAgo(24),
  lastFilterDate: daysAgo(40),
};

const HARDNESS_SPEC: Record<
  WaterHardness,
  { mult: number; vi: string; en: string; ppm: string; noteVi: string; noteEn: string }
> = {
  soft: {
    mult: 1.35,
    vi: 'Nước mềm · Đà Lạt / RO bù khoáng',
    en: 'Soft Water (<60 ppm)',
    ppm: '<60 ppm',
    noteVi: 'Ít cặn vôi — kéo dài tuổi thọ lõi lọc & chu kỳ tẩy cặn thêm +35%.',
    noteEn: 'Low mineral scale — extends descale & filter cartridge cycles by +35%.',
  },
  medium: {
    mult: 1.0,
    vi: 'Nước trung bình · TP.HCM / Chuẩn máy',
    en: 'Medium Water (60–120 ppm)',
    ppm: '60–120 ppm',
    noteVi: 'Mức khoáng cân bằng tiêu chuẩn — giữ đúng lịch bảo trì khuyến nghị từ hãng.',
    noteEn: 'Balanced mineral profile — follows standard OEM maintenance schedule.',
  },
  hard: {
    mult: 0.65,
    vi: 'Nước cứng · Hà Nội / Giếng khoan',
    en: 'Hard Water (>120 ppm)',
    ppm: '>120 ppm',
    noteVi: 'Nguy cơ đóng cặn canxi cao — rút ngắn lịch tẩy cặn & thay lõi lọc còn 65% để bảo vệ nồi hơi.',
    noteEn: 'High limescale risk — shortens descale & filter intervals to 65% to protect boilers.',
  },
};

export const EquipmentMaintenanceHub: React.FC = () => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();
  const [showSopGuide, setShowSopGuide] = useState(false);

  const [profile, setProfile] = useState<EquipmentProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...CAFE_PRESET, ...JSON.parse(raw) } : CAFE_PRESET;
    } catch {
      return CAFE_PRESET;
    }
  });

  useUserToolCloudSync<EquipmentProfile>('equipmentCare', profile, (cloudProfile) => {
    if (!cloudProfile || typeof cloudProfile !== 'object') return;
    setProfile((prev) => {
      const merged: EquipmentProfile = { ...prev, ...cloudProfile };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    });
  });

  const updateProfile = (patch: Partial<EquipmentProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const switchMode = (nextMode: CareMode) => {
    if (nextMode === profile.mode) return;
    const base = nextMode === 'home' ? HOME_PRESET : CAFE_PRESET;
    updateProfile({
      ...base,
      waterHardness: profile.waterHardness,
    });
    showToast(
      nextMode === 'home'
        ? t('Đã chuyển sang chế độ Home Barista (Máy gia đình & Phễu thủ công)!', 'Switched to Home Barista Care Mode!')
        : t('Đã chuyển sang chế độ Quán Café Espresso Công Nghiệp!', 'Switched to Commercial Café Care Mode!')
    );
  };

  const hardness = HARDNESS_SPEC[profile.waterHardness || 'medium'];

  const tasks = useMemo(() => {
    const isHome = profile.mode === 'home';
    const mult = hardness.mult;
    const dailyKg = (profile.dailyCups * 18) / 1000;
    const dailyLiters = profile.dailyCups * (isHome ? 0.22 : 0.14);

    if (isHome) {
      const bfDays = diffDays(profile.lastBackflushDate);
      const bfMax = Math.max(14, Math.round(30 * (profile.dailyCups > 4 ? 0.75 : 1)));

      const descaleDays = diffDays(profile.lastGasketDate);
      const descaleMax = Math.max(30, Math.round(90 * mult));

      const burrDays = diffDays(profile.lastBurrDate);
      const burrMax = 30;

      const filterDays = diffDays(profile.lastFilterDate);
      const filterMax = Math.max(25, Math.round(60 * mult));

      return [
        {
          id: 'backflush',
          field: 'lastBackflushDate' as const,
          titleVi: 'Vệ Sinh Dầu Cà Phê Họng Pha / Phin / Phễu',
          titleEn: 'Brew Head / Basket Oil Clean',
          usedLabel: `${bfDays} / ${bfMax} ${t('ngày', 'days')}`,
          pct: Math.min(100, Math.round((bfDays / bfMax) * 100)),
          daysLeft: Math.max(0, bfMax - bfDays),
          adviceVi: 'Ngâm rổ lọc, lưới chia nước hoặc ấm Moka/Phin bằng bột vệ sinh chuyên dụng để hết mùi dầu khét.',
          adviceEn: 'Soak baskets, shower screen, or Moka/Phin parts in coffee detergent to clear rancid oils.',
        },
        {
          id: 'descale',
          field: 'lastGasketDate' as const,
          titleVi: 'Tẩy Cặn Vôi Nồi Hơi / Ấm Cổ Ngỗng (Descale)',
          titleEn: 'Boiler & Gooseneck Kettle Descale',
          usedLabel: `${descaleDays} / ${descaleMax} ${t('ngày', 'days')}`,
          pct: Math.min(100, Math.round((descaleDays / descaleMax) * 100)),
          daysLeft: Math.max(0, descaleMax - descaleDays),
          adviceVi: `Chu kỳ tự điều chỉnh theo ${hardness.vi}. Dùng dung dịch axit citric/lactic chuyên dụng — tuyệt đối không dùng giấm ăn làm hỏng gioăng.`,
          adviceEn: `Auto-adjusted for ${hardness.en}. Use food-grade citric/lactic descaler—never vinegar which degrades seals.`,
        },
        {
          id: 'burrs',
          field: 'lastBurrDate' as const,
          titleVi: 'Chải Lưỡi Xay & Hiệu Chuẩn Điểm 0 (Burr Brush)',
          titleEn: 'Grinder Burr Brushing & Zero-Check',
          usedLabel: `${burrDays} / ${burrMax} ${t('ngày', 'days')}`,
          pct: Math.min(100, Math.round((burrDays / burrMax) * 100)),
          daysLeft: Math.max(0, burrMax - burrDays),
          adviceVi: 'Tháo khô và chải sạch bột cà phê tồn đọng mỗi tháng giúp cỡ xay đều, không lẫn mùi hạt cũ.',
          adviceEn: 'Dry-brush retained grounds monthly for clean particle uniformity and fresh aroma.',
        },
        {
          id: 'filter',
          field: 'lastFilterDate' as const,
          titleVi: 'Thay Lõi Lọc Nước Gia Đình (Brita / Bình Lọc)',
          titleEn: 'Home Water Filter Cartridge',
          usedLabel: `${filterDays} / ${filterMax} ${t('ngày', 'days')}`,
          pct: Math.min(100, Math.round((filterDays / filterMax) * 100)),
          daysLeft: Math.max(0, filterMax - filterDays),
          adviceVi: 'Thay lõi đúng hạn giữ TDS 70–110 ppm, giúp hương hoa quả của Arabica và độ ngọt hậu bật rõ.',
          adviceEn: 'Fresh cartridges keep TDS near 70–110 ppm so sweetness and aromatics shine.',
        },
      ];
    }

    const bfDays = diffDays(profile.lastBackflushDate);
    const bfMax = 7;

    const gasketDays = diffDays(profile.lastGasketDate);
    const gasketMax = 180;

    const burrUsedKg = Math.round(diffDays(profile.lastBurrDate) * dailyKg);
    const burrMaxKg = 500;

    const filterUsedL = Math.round(diffDays(profile.lastFilterDate) * dailyLiters);
    const filterMaxL = Math.round(3800 * mult);

    return [
      {
        id: 'backflush',
        field: 'lastBackflushDate' as const,
        titleVi: 'Vệ Sinh Backflush Hóa Chất (Cafiza / Puly)',
        titleEn: 'Chemical Group Backflush',
        usedLabel: `${bfDays} / ${bfMax} ${t('ngày', 'days')}`,
        pct: Math.min(100, Math.round((bfDays / bfMax) * 100)),
        daysLeft: Math.max(0, bfMax - bfDays),
        adviceVi: 'Ngâm tay pha & backflush định kỳ mỗi 7 ngày giúp loại bỏ dầu cà phê khét, giữ crema sạch vị.',
        adviceEn: 'Chemical backflush weekly prevents rancid coffee oils from spoiling espresso flavor.',
      },
      {
        id: 'gasket',
        field: 'lastGasketDate' as const,
        titleVi: 'Thay Gioăng Cao Su Họng Pha (Group Gasket)',
        titleEn: 'Grouphead Gasket & Shower Screen',
        usedLabel: `${gasketDays} / ${gasketMax} ${t('ngày', 'days')}`,
        pct: Math.min(100, Math.round((gasketDays / gasketMax) * 100)),
        daysLeft: Math.max(0, gasketMax - gasketDays),
        adviceVi: 'Gioăng cao su chai cứng sau 6 tháng gây rò nước áp suất 9 bar khi chiết xuất.',
        adviceEn: 'Hardened gaskets leak at 9-bar pressure after 6 months of thermal cycling.',
      },
      {
        id: 'burrs',
        field: 'lastBurrDate' as const,
        titleVi: 'Tuổi Thọ Lưỡi Xay Thép (Grinder Burrs)',
        titleEn: 'Grinder Burr Wear Life',
        usedLabel: `${burrUsedKg} / ${burrMaxKg} kg`,
        pct: Math.min(100, Math.round((burrUsedKg / burrMaxKg) * 100)),
        daysLeft: Math.max(0, Math.round((burrMaxKg - burrUsedKg) / Math.max(0.1, dailyKg))),
        adviceVi: 'Lưỡi xay mòn tạo nhiều bột mịn (fines) gây tắc dòng chảy và vị đắng chát dù chỉnh cỡ xay.',
        adviceEn: 'Worn burrs generate excess fines causing channeling and harsh bitterness.',
      },
      {
        id: 'filter',
        field: 'lastFilterDate' as const,
        titleVi: 'Thay Lõi Lọc Nước Làm Mềm (Water Cartridge)',
        titleEn: 'Water Softener Cartridge',
        usedLabel: `${filterUsedL.toLocaleString('vi-VN')} / ${filterMaxL.toLocaleString('vi-VN')} L`,
        pct: Math.min(100, Math.round((filterUsedL / filterMaxL) * 100)),
        daysLeft: Math.max(0, Math.round((filterMaxL - filterUsedL) / Math.max(1, dailyLiters))),
        adviceVi: `Dung lượng lọc thực tế (${filterMaxL.toLocaleString('vi-VN')}L) đã hiệu chỉnh theo ${hardness.vi}.`,
        adviceEn: `Effective filter capacity (${filterMaxL.toLocaleString('vi-VN')}L) adjusted for ${hardness.en}.`,
      },
    ];
  }, [profile, hardness, t]);

  const markCompletedToday = (field: keyof EquipmentProfile, label: string) => {
    updateProfile({ [field]: daysAgo(0) });
    showToast(t(`Đã ghi nhận hoàn tất bảo trì: ${label}!`, `Logged maintenance completed: ${label}!`));
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
                {profile.mode === 'home' ? 'HOME BARISTA DESCALE & GEAR CARE' : 'CAFE EQUIPMENT & WATER FILTER CARE HUB'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">
              {profile.mode === 'home'
                ? t('Sổ Chăm Sóc Máy Pha Gia Đình, Tẩy Cặn & Lưỡi Xay Tại Nhà', 'Home Barista Descale, Burr & Filter Care Tracker')
                : t('Sổ Bảo Trì Máy Pha, Lưỡi Xay & Lịch Thay Lõi Lọc Nước Cho Quán', 'Espresso Machine, Grinder & Water Filter Maintenance Tracker')}
            </h2>
            <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
              {t(
                'Chọn chế độ Quán Café hoặc Home Barista cùng độ cứng nước khu vực bạn — hệ thống tự hiệu chỉnh lịch tẩy cặn vôi, vệ sinh dầu cà phê và thay lõi lọc chuẩn kỹ thuật.',
                'Switch between Café and Home Barista modes plus local water hardness to dynamically calibrate descale, burr cleaning, and water filter intervals.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to={localePath('/nuoc-pha-che')}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5 text-[#E6C987]" /> {t('Đo nước SCA', 'Water Lab')}
            </Link>
            <Link
              to={localePath('/ho-tro-don-hang')}
              className="px-3.5 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5" /> {t('Đặt lịch kỹ thuật ROAR', 'Book ROAR Tech')}
            </Link>
          </div>
        </div>

        {/* Mode Switcher + Water Hardness Selector */}
        <div className="pt-3 border-t border-white/12 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-black/25 border border-white/15 p-1 self-start">
            <button
              type="button"
              onClick={() => switchMode('cafe')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                profile.mode === 'cafe' ? 'bg-[#C6A667] text-[#091A13]' : 'text-white/80 hover:text-white'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>{t('Chế độ Quán Café', 'Commercial Café')}</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('home')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                profile.mode === 'home' ? 'bg-[#C6A667] text-[#091A13]' : 'text-white/80 hover:text-white'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>{t('Tại Nhà (Home Barista)', 'Home Barista')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-semibold text-[#E6C987] mr-1 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5" /> {t('Độ cứng nguồn nước:', 'Water Hardness:')}
            </span>
            {(['soft', 'medium', 'hard'] as WaterHardness[]).map((level) => {
              const spec = HARDNESS_SPEC[level];
              const active = (profile.waterHardness || 'medium') === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => updateProfile({ waterHardness: level })}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-400 text-[#071A12] border-emerald-300'
                      : 'bg-white/8 hover:bg-white/15 text-white/85 border-white/15'
                  }`}
                >
                  {t(spec.vi, spec.en)}
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-[11px] text-[#E6C987]/90 font-medium">
          {t(hardness.noteVi, hardness.noteEn)} ({hardness.ppm} · ×{hardness.mult})
        </p>
      </div>

      {/* Equipment Profile Config */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div>
          <label className="block font-semibold mb-1">
            {profile.mode === 'home' ? t('Máy pha / Ấm đun tại nhà', 'Home Machine / Kettle') : t('Máy pha Espresso', 'Espresso Machine')}
          </label>
          <input type="text" value={profile.machineModel} onChange={(e) => updateProfile({ machineModel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
        </div>
        <div>
          <label className="block font-semibold mb-1">{t('Máy xay cà phê', 'Coffee Grinder')}</label>
          <input type="text" value={profile.grinderModel} onChange={(e) => updateProfile({ grinderModel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
        </div>
        <div>
          <label className="block font-semibold mb-1">{t('Hệ thống lọc nước', 'Water Filtration')}</label>
          <input type="text" value={profile.filterModel} onChange={(e) => updateProfile({ filterModel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
        </div>
        <div>
          <label className="block font-semibold mb-1">{t('Sản lượng trung bình (ly/ngày)', 'Average Volume (cups/day)')}</label>
          <input
            type="number"
            min={1}
            max={2000}
            value={profile.dailyCups}
            onChange={(e) => updateProfile({ dailyCups: Math.max(1, Number(e.target.value) || 1) })}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold tabular-nums"
          />
        </div>
      </div>

      {/* Live Maintenance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tasks.map((task) => {
          const urgent = task.pct >= 80;
          const warn = task.pct >= 55 && task.pct < 80;
          return (
            <div key={task.id} className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-1.5">
                    {urgent ? (
                      <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                    ) : (
                      <Settings className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    )}
                    <span>{t(task.titleVi, task.titleEn)}</span>
                  </h3>
                  <p className="font-mono text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5 tabular-nums">
                    {t('Đã tiêu hao:', 'Wear:')} <strong>{task.usedLabel}</strong> · {t('Còn khoảng', 'Est.')} <strong>{task.daysLeft}</strong> {t('ngày', 'days')}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold shrink-0 tabular-nums ${
                    urgent
                      ? 'bg-red-500/15 text-red-600 dark:text-red-300'
                      : warn
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {task.pct}%
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    urgent ? 'bg-red-500' : warn ? 'bg-amber-400' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${task.pct}%` }}
                />
              </div>

              <p className="text-[11px] text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{t(task.adviceVi, task.adviceEn)}</p>

              <div className="flex items-center justify-between pt-2 border-t border-[#202020]/8 dark:border-white/10">
                <span className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Lần gần nhất:', 'Last done:')} {profile[task.field]}
                </span>
                <button
                  type="button"
                  onClick={() => markCompletedToday(task.field, t(task.titleVi, task.titleEn))}
                  className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('Đánh dấu đã làm hôm nay', 'Mark Done Today')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Collapsible Step-by-Step Descale & Burr Cleaning SOP */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSopGuide((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5 transition"
        >
          <span className="text-sm font-bold flex items-center gap-2 text-[#00552B] dark:text-[#E6C987]">
            <BookOpen className="w-4 h-4 shrink-0" />
            {t(
              'Hướng Dẫn Tẩy Cặn Vôi (Descale) & Vệ Sinh Lưỡi Xay An Toàn 4 Bước',
              'Safe 4-Step Descale & Grinder Burr Cleaning SOP'
            )}
          </span>
          {showSopGuide ? <ChevronUp className="w-4 h-4 opacity-60" /> : <ChevronDown className="w-4 h-4 opacity-60" />}
        </button>

        {showSopGuide && (
          <div className="px-5 pb-5 pt-1 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs border-t border-[#202020]/8 dark:border-white/8">
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-4 space-y-2">
              <p className="font-bold text-[#00552B] dark:text-[#E6C987]">
                {t('A. Quy Trình Tẩy Cặn Nồi Hơi / Ấm Đun (Descale)', 'A. Safe Boiler / Kettle Descaling')}
              </p>
              <ol className="list-decimal pl-4 space-y-1.5 text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                <li>{t('Tháo lõi lọc nước ra khỏi bình chứa trước khi pha dung dịch tẩy cặn (Urnex Dezcal / Axit Citric 15g/1L nước).', 'Remove water filter cartridge before mixing food-grade descaler (15g citric/Dezcal per 1L).')}</li>
                <li>{t('Xả 1/3 bình qua họng pha và vòi đánh sữa, tắt máy ngâm 15–20 phút để cặn canxi mềm tan.', 'Run 1/3 tank through group & steam wand, then pause 15–20 mins to dissolve calcium scale.')}</li>
                <li>{t('Xả hết phần dung dịch còn lại, rửa thật sạch bình nước bằng nước lã.', 'Flush remaining solution completely and rinse the water reservoir thoroughly.')}</li>
                <li>{t('Chạy ít nhất 2 bình nước sạch đầy qua cả họng pha và vòi hơi cho tới khi nước hết hoàn toàn vị chua.', 'Flush at least 2 full tanks of fresh water until zero acidity remains.')}</li>
              </ol>
            </div>
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-4 space-y-2">
              <p className="font-bold text-[#00552B] dark:text-[#E6C987]">
                {t('B. Vệ Sinh Lưỡi Xay Không Rỉ Sét (Dry Burr Care)', 'B. Rust-Free Grinder Burr Care')}
              </p>
              <ol className="list-decimal pl-4 space-y-1.5 text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                <li>{t('Rút điện hoàn toàn (máy xay điện) và ghi lại số click/vạch cỡ xay hiện tại trước khi tháo.', 'Unplug electric grinders and record your current dial setting before opening.')}</li>
                <li>{t('Tuyệt đối KHÔNG rửa lưỡi xay thép bằng nước — chỉ dùng cọ khô, bóng thổi bụi và khăn giấy khô.', 'NEVER wash steel burrs with water—use only a dry brush, air blower, and dry cloth.')}</li>
                <li>{t('Với máy xay chạy liên tục, dùng viên vệ sinh Grindz mỗi 15–20kg hạt để hút dầu bám trên ren lưỡi.', 'For daily grinders, run food-safe grinder tablets (Grindz) every 15–20kg to absorb stale oils.')}</li>
                <li>{t('Lắp lại về điểm chạm nhẹ (zero point), xoay về cỡ cũ và xả bỏ 5g hạt đầu tiên trước khi pha.', 'Reassemble to zero touch-point, dial back, and purge 5g of beans before brewing.')}</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            const base = profile.mode === 'home' ? HOME_PRESET : CAFE_PRESET;
            setProfile(base);
            try {
              localStorage.removeItem(STORAGE_KEY);
            } catch {
              // ignore
            }
          }}
          className="text-xs font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-[#00552B] inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> {t('Đặt lại dữ liệu mẫu', 'Reset Demo Equipment')}
        </button>
      </div>
      <ContextualBeanBridgeBar
        titleVi={
          profile.mode === 'home'
            ? 'Hạt Rang Mộc Sạch Ít Dầu — Bảo Vệ Máy Pha & Lưỡi Xay Gia Đình'
            : 'Hạt Rang Mộc S18 Cho Máy Pha Quán — Hạn Chế Đóng Cặn Dầu Họng Pha'
        }
        titleEn={
          profile.mode === 'home'
            ? 'Clean Pure-Roast Beans — Gentle On Home Espresso Machines & Burrs'
            : 'Clean Commercial S18 Espresso Beans — Less Grouphead Oil Buildup'
        }
        subtitleVi="100% rang mộc không tẩm bơ caramel giúp lưỡi xay không bị bết dầu và họng pha luôn sạch."
        subtitleEn="100% pure-roasted without butter/sugar glazes to keep burrs dry and groupheads spotless."
        keywords={
          profile.mode === 'home'
            ? ['arabica', 'cầu đất', 'espresso', 'gold', 'phin']
            : ['espresso', 'blend', 'robusta', 's18', 'gold']
        }
      />
    </div>
  );
};
