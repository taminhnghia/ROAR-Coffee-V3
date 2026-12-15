import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Clock,
  CloudRain,
  Coffee,
  Dices,
  Flame,
  Headphones,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { formatDotNumber, VndNumberInput } from './fnb/fnbPrintUtils';

function buildLocalizedPath(pathname: string, targetPath: string): string {
  if (pathname.startsWith('/en/') || pathname === '/en') return `/en${targetPath}`;
  if (pathname.startsWith('/vi/') || pathname === '/vi') return `/vi${targetPath}`;
  return targetPath;
}

// ============================================================================
// USER UTILITY 4: CAFFEINE HALF-LIFE & MONTHLY COFFEE BUDGET TRACKER
// ============================================================================
interface CaffeineDrinkPreset {
  id: string;
  name: string;
  caffeineMg: number;
  cafePriceVnd: number;
  homeCostVnd: number;
  tag: string;
}

interface CaffeineLogEntry {
  id: string;
  name: string;
  caffeineMg: number;
  priceVnd: number;
  source: 'cafe' | 'home';
  timeHour: number; // 0-23.99
  dateStr: string; // YYYY-MM-DD
}

const CAFFEINE_PRESETS: CaffeineDrinkPreset[] = [
  { id: 'phin-den', name: 'Phin Đen Đá (Robusta)', caffeineMg: 145, cafePriceVnd: 29000, homeCostVnd: 6500, tag: 'Đậm' },
  { id: 'phin-sua', name: 'Phin Sữa Đá Sài Gòn', caffeineMg: 125, cafePriceVnd: 35000, homeCostVnd: 8500, tag: 'Gu Việt' },
  { id: 'esp-single', name: 'Espresso Single Shot', caffeineMg: 65, cafePriceVnd: 35000, homeCostVnd: 6000, tag: 'Chuẩn Ý' },
  { id: 'esp-double', name: 'Espresso Double / Americano', caffeineMg: 130, cafePriceVnd: 45000, homeCostVnd: 9500, tag: 'Tỉnh táo' },
  { id: 'latte', name: 'Latte / Bạc Xỉu / Kem Muối', caffeineMg: 95, cafePriceVnd: 48000, homeCostVnd: 12000, tag: 'Béo thơm' },
  { id: 'coldbrew', name: 'Cold Brew 250ml', caffeineMg: 165, cafePriceVnd: 52000, homeCostVnd: 11000, tag: 'Mượt êm' },
  { id: 'v60', name: 'Pour-Over V60 Arabica', caffeineMg: 105, cafePriceVnd: 65000, homeCostVnd: 13000, tag: 'Thanh hương' },
  { id: 'matcha', name: 'Matcha Latte / Trà Sữa', caffeineMg: 60, cafePriceVnd: 49000, homeCostVnd: 11000, tag: 'Nhẹ nhàng' },
];

const CAFFEINE_STORAGE_KEY = 'roar_user_caffeine_budget_v1';
const HALF_LIFE_HOURS = 5; // Standard adult caffeine half-life ~5h

function formatHourLabel(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.round((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`;
}

export const CaffeineBudgetTrackerTool: React.FC = () => {
  const { pathname } = useLocation();
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentDecimalHour = new Date().getHours() + new Date().getMinutes() / 60;

  const [entries, setEntries] = useState<CaffeineLogEntry[]>([
    {
      id: 'cf-seed-1',
      name: 'Phin Sữa Đá Sài Gòn',
      caffeineMg: 125,
      priceVnd: 35000,
      source: 'cafe',
      timeHour: 8.5,
      dateStr: todayStr,
    },
  ]);
  const [dailyLimitMg, setDailyLimitMg] = useState(400);
  const [sleepThresholdMg, setSleepThresholdMg] = useState(50);
  const [bedtimeHour, setBedtimeHour] = useState(23);
  const [monthlyBudgetVnd, setMonthlyBudgetVnd] = useState(1200000);
  const [drinkSource, setDrinkSource] = useState<'cafe' | 'home'>('cafe');
  const [customTimeStr, setCustomTimeStr] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [customName, setCustomName] = useState('');
  const [customMg, setCustomMg] = useState(110);
  const [customPrice, setCustomPrice] = useState(39000);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CAFFEINE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.entries)) setEntries(parsed.entries);
      if (typeof parsed.dailyLimitMg === 'number') setDailyLimitMg(parsed.dailyLimitMg);
      if (typeof parsed.bedtimeHour === 'number') setBedtimeHour(parsed.bedtimeHour);
      if (typeof parsed.monthlyBudgetVnd === 'number') setMonthlyBudgetVnd(parsed.monthlyBudgetVnd);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CAFFEINE_STORAGE_KEY,
        JSON.stringify({ entries: entries.slice(0, 150), dailyLimitMg, bedtimeHour, monthlyBudgetVnd })
      );
    } catch {
      // ignore
    }
  }, [entries, dailyLimitMg, bedtimeHour, monthlyBudgetVnd]);

  const parseTimeToHour = (tStr: string): number => {
    const [hh, mm] = tStr.split(':').map((n) => Number(n) || 0);
    return Math.min(23.95, Math.max(0, hh + mm / 60));
  };

  const logPresetDrink = (preset: CaffeineDrinkPreset) => {
    const entry: CaffeineLogEntry = {
      id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: preset.name,
      caffeineMg: preset.caffeineMg,
      priceVnd: drinkSource === 'cafe' ? preset.cafePriceVnd : preset.homeCostVnd,
      source: drinkSource,
      timeHour: parseTimeToHour(customTimeStr),
      dateStr: todayStr,
    };
    setEntries((prev) => [entry, ...prev]);
  };

  const logCustomDrink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    setEntries((prev) => [
      {
        id: `cf-${Date.now()}`,
        name: customName.trim(),
        caffeineMg: Math.max(0, customMg),
        priceVnd: Math.max(0, customPrice),
        source: drinkSource,
        timeHour: parseTimeToHour(customTimeStr),
        dateStr: todayStr,
      },
      ...prev,
    ]);
    setCustomName('');
  };

  const todayEntries = useMemo(() => entries.filter((e) => e.dateStr === todayStr), [entries, todayStr]);
  const monthPrefix = todayStr.slice(0, 7);
  const monthEntries = useMemo(() => entries.filter((e) => e.dateStr.startsWith(monthPrefix)), [entries, monthPrefix]);

  const totalTodayMg = useMemo(() => todayEntries.reduce((s, e) => s + e.caffeineMg, 0), [todayEntries]);
  const totalTodayVnd = useMemo(() => todayEntries.reduce((s, e) => s + e.priceVnd, 0), [todayEntries]);

  const activeMgAtHour = (targetH: number): number => {
    let mg = 0;
    for (const e of todayEntries) {
      const elapsed = targetH - e.timeHour;
      if (elapsed >= 0) {
        mg += e.caffeineMg * Math.pow(0.5, elapsed / HALF_LIFE_HOURS);
      }
    }
    return Math.round(mg);
  };

  const currentActiveMg = activeMgAtHour(currentDecimalHour);
  const mgAtBedtime = activeMgAtHour(bedtimeHour < 6 ? bedtimeHour + 24 : bedtimeHour);

  // Find earliest hour after last drink where active mg <= sleepThresholdMg
  const safeSleepHour = useMemo(() => {
    if (todayEntries.length === 0) return null;
    const latestDrink = Math.max(...todayEntries.map((e) => e.timeHour));
    for (let h = latestDrink; h <= 36; h += 0.25) {
      if (activeMgAtHour(h) <= sleepThresholdMg) return h;
    }
    return 36;
  }, [todayEntries, sleepThresholdMg]);

  // SVG chart curve points from 06:00 to 26:00 (02:00 next day)
  const curveHours = useMemo(() => Array.from({ length: 21 }, (_, idx) => 6 + idx), []);
  const curveData = useMemo(
    () => curveHours.map((h) => ({ hour: h, mg: activeMgAtHour(h) })),
    [curveHours, todayEntries]
  );
  const maxChartMg = Math.max(200, dailyLimitMg, ...curveData.map((d) => d.mg));

  // Monthly & projected savings vs ROAR home brew (~8,500đ/cup)
  const monthSpentVnd = useMemo(() => monthEntries.reduce((s, e) => s + e.priceVnd, 0), [monthEntries]);
  const monthCafeCups = useMemo(() => monthEntries.filter((e) => e.source === 'cafe').length, [monthEntries]);
  const projectedMonthlyCafeSpend = Math.max(monthSpentVnd, totalTodayVnd * 26);
  const projectedHomeCost = Math.max(monthEntries.length, todayEntries.length * 26) * 8500;
  const projectedMonthlySavings = Math.max(0, projectedMonthlyCafeSpend - projectedHomeCost);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">
            Caffeine hôm nay
          </p>
          <p className={`text-2xl font-mono font-bold tabular-nums mt-1 ${totalTodayMg > dailyLimitMg ? 'text-red-600 dark:text-red-400' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
            {totalTodayMg} <span className="text-xs font-normal">/ {dailyLimitMg}mg</span>
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            Đang hoạt động hiện tại: <strong className="font-mono">{currentActiveMg}mg</strong>
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">
            Giờ ngủ ngon (&lt;{sleepThresholdMg}mg)
          </p>
          <p className="text-2xl font-mono font-bold tabular-nums mt-1 text-[#00552B] dark:text-[#C6A667]">
            {safeSleepHour ? formatHourLabel(safeSleepHour) : '--:--'}
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            Lúc {formatHourLabel(bedtimeHour)} còn <strong className={mgAtBedtime > sleepThresholdMg ? 'text-amber-600' : 'text-emerald-600'}>{mgAtBedtime}mg</strong>
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">
            Chi tiêu tháng này
          </p>
          <p className="text-2xl font-mono font-bold tabular-nums mt-1 text-[#202020] dark:text-white">
            {formatDotNumber(monthSpentVnd)}đ
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            {monthEntries.length} ly ({monthCafeCups} ly ngoài quán) · Hạn mức {formatDotNumber(monthlyBudgetVnd)}đ
          </p>
        </div>

        <div className="rounded-xl bg-gradient-to-br from-[#003D25] to-[#00552B] text-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C6A667]">
            Tiết kiệm nếu tự pha ROAR
          </p>
          <p className="text-2xl font-mono font-bold tabular-nums mt-1">
            ~{formatDotNumber(projectedMonthlySavings)}đ<span className="text-xs font-normal">/tháng</span>
          </p>
          <Link
            to={buildLocalizedPath(pathname, '/coffee/roasted')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C6A667] hover:underline mt-0.5"
          >
            <span>~{formatDotNumber(projectedMonthlySavings * 12)}đ/năm · Xem hạt rang</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Main Split: Quick Logger | Live Decay Curve & Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 1-Tap Drink Logger */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Ghi nhanh ly vừa uống
            </h3>
            <div className="inline-flex rounded-lg bg-[#F8F5EF] dark:bg-white/8 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setDrinkSource('cafe')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${drinkSource === 'cafe' ? 'bg-[#00552B] text-white' : ''}`}
              >
                Uống quán
              </button>
              <button
                type="button"
                onClick={() => setDrinkSource('home')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${drinkSource === 'home' ? 'bg-[#00552B] text-white' : ''}`}
              >
                Tự pha nhà
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">Giờ uống</span>
              <input
                type="time"
                value={customTimeStr}
                onChange={(e) => setCustomTimeStr(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">Giờ đi ngủ mục tiêu</span>
              <select
                value={bedtimeHour}
                onChange={(e) => setBedtimeHour(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              >
                {[21, 22, 22.5, 23, 23.5, 24, 1].map((h) => (
                  <option key={h} value={h}>
                    {formatHourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CAFFEINE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => logPresetDrink(p)}
                className="text-left p-2.5 rounded-xl border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF]/70 dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold text-[#00552B] dark:text-[#C6A667]">{p.tag}</span>
                  <span className="text-[10px] font-mono font-bold tabular-nums">{p.caffeineMg}mg</span>
                </div>
                <div className="text-xs font-bold leading-snug mt-0.5 line-clamp-1">{p.name}</div>
                <div className="text-[11px] font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {formatDotNumber(drinkSource === 'cafe' ? p.cafePriceVnd : p.homeCostVnd)}đ
                </div>
              </button>
            ))}
          </div>

          <form onSubmit={logCustomDrink} className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2">
            <p className="text-[11px] font-bold text-[#202020]/70 dark:text-[#F1EFEA]/70">Hoặc nhập món tùy chỉnh:</p>
            <div className="grid grid-cols-12 gap-2 text-xs">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Tên món (VD: Cà phê Trứng)"
                className="col-span-6 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="number"
                value={customMg}
                onChange={(e) => setCustomMg(Number(e.target.value))}
                placeholder="mg"
                className="col-span-3 px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              />
              <VndNumberInput
                value={customPrice}
                onChangeValue={setCustomPrice}
                className="col-span-3 px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm vào nhật ký hôm nay
            </button>
          </form>
        </div>

        {/* Right: SVG Caffeine Decay Chart + Today's Log */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                  Biểu đồ bán rã Caffeine trong cơ thể (chu kỳ 5 tiếng)
                </h3>
                <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  Đường nét đứt vàng là ngưỡng ngủ ngon ({sleepThresholdMg}mg).
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span>Ngân sách tháng:</span>
                <VndNumberInput
                  value={monthlyBudgetVnd}
                  onChangeValue={setMonthlyBudgetVnd}
                  className="w-28 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 620 200" className="w-full min-w-[440px] h-48">
                {/* Sleep threshold line */}
                {(() => {
                  const yThresh = 170 - (sleepThresholdMg / maxChartMg) * 145;
                  return (
                    <g>
                      <line x1="36" y1={yThresh} x2="600" y2={yThresh} stroke="#C6A667" strokeDasharray="5 4" strokeWidth="1.5" />
                      <text x="598" y={yThresh - 4} textAnchor="end" fontSize="10" fill="#C6A667" fontWeight="600">
                        Ngưỡng ngủ ngon ({sleepThresholdMg}mg)
                      </text>
                    </g>
                  );
                })()}

                {/* Area + Line */}
                {(() => {
                  const pts = curveData.map((d, idx) => {
                    const x = 36 + (idx / (curveData.length - 1)) * 564;
                    const y = 170 - (d.mg / maxChartMg) * 145;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  });
                  const areaPath = `M 36,170 L ${pts.join(' L ')} L 600,170 Z`;
                  return (
                    <>
                      <path d={areaPath} fill="#00552B" fillOpacity="0.16" />
                      <polyline fill="none" stroke="#00552B" strokeWidth="2.5" points={pts.join(' ')} />
                    </>
                  );
                })()}

                {/* X-axis ticks */}
                {curveData
                  .filter((_, idx) => idx % 2 === 0)
                  .map((d) => {
                    const idx = d.hour - 6;
                    const x = 36 + (idx / (curveData.length - 1)) * 564;
                    return (
                      <text key={d.hour} x={x} y="190" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.65">
                        {formatHourLabel(d.hour)}
                      </text>
                    );
                  })}
              </svg>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                Nhật ký ly đã uống ({todayEntries.length} ly hôm nay)
              </h3>
              {todayEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setEntries((prev) => prev.filter((e) => e.dateStr !== todayStr))}
                  className="text-[11px] text-red-600 hover:underline cursor-pointer"
                >
                  Xóa hôm nay
                </button>
              )}
            </div>

            {todayEntries.length === 0 ? (
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 py-4 text-center">
                Chưa ghi nhận ly cà phê nào hôm nay. Chạm vào món bên trái để bắt đầu!
              </p>
            ) : (
              <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
                {todayEntries.map((e) => (
                  <div key={e.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{e.name}</p>
                      <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 font-mono">
                        {formatHourLabel(e.timeHour)} · {e.caffeineMg}mg · {e.source === 'cafe' ? 'Quán' : 'Tự pha'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatDotNumber(e.priceVnd)}đ
                      </span>
                      <button
                        type="button"
                        onClick={() => setEntries((prev) => prev.filter((x) => x.id !== e.id))}
                        aria-label="Xóa"
                        className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// USER UTILITY 5: ROAR FOCUS CAFÉ (POMODORO + PROCEDURAL WEB AUDIO AMBIENCE)
// ============================================================================
type SoundChannelId = 'rain' | 'cafe' | 'roaster' | 'brown';

interface SoundChannelState {
  id: SoundChannelId;
  label: string;
  desc: string;
  volume: number; // 0..100
}

const DEFAULT_CHANNELS: SoundChannelState[] = [
  { id: 'rain', label: 'Mưa nhẹ ngoài hiên', desc: 'Tiếng mưa đều giúp lọc tạp âm xung quanh', volume: 45 },
  { id: 'cafe', label: 'Không gian quán êm dịu', desc: 'Âm nền quán cà phê ấm áp, không lời nói rõ', volume: 30 },
  { id: 'roaster', label: 'Lò rang tách hạt ấm', desc: 'Tiếng lách tách nhẹ đầy thư giãn kiểu xưởng rang', volume: 25 },
  { id: 'brown', label: 'Sóng Brown Noise sâu', desc: 'Tần số trầm hỗ trợ tập trung chạy deadline', volume: 0 },
];

export const RoarFocusCafeTool: React.FC = () => {
  const [focusMins, setFocusMins] = useState(25);
  const [breakMins, setBreakMins] = useState(5);
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [taskTitle, setTaskTitle] = useState('Hoàn thành báo cáo buổi sáng cùng 1 ly Phin Sữa Đá');
  const [completedSessions, setCompletedSessions] = useState(0);

  // Ambient Web Audio Engine
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [channels, setChannels] = useState<SoundChannelState[]>(DEFAULT_CHANNELS);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodesRef = useRef<Record<SoundChannelId, GainNode | null>>({
    rain: null,
    cafe: null,
    roaster: null,
    brown: null,
  });

  const playChime = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.6);
      });
    } catch {
      // ignore audio autoplay restriction
    }
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playChime();
          if (phase === 'focus') {
            setCompletedSessions((c) => c + 1);
            setPhase('break');
            return breakMins * 60;
          }
          setPhase('focus');
          return focusMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, focusMins, breakMins]);

  const stopAudioEngine = () => {
    try {
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch {
      // ignore
    }
    gainNodesRef.current = { rain: null, cafe: null, roaster: null, brown: null };
    setAudioEnabled(false);
  };

  const startAudioEngine = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;

      const bufferSize = ctx.sampleRate * 3;
      const makeNoiseSource = (type: 'pink' | 'brown' | 'crackle') => {
        const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, lastOut = 0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          if (type === 'pink') {
            b0 = 0.99765 * b0 + white * 0.099046;
            b1 = 0.963 * b1 + white * 0.2965164;
            b2 = 0.57 * b2 + white * 1.0526913;
            data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
          } else if (type === 'brown') {
            lastOut = (lastOut + 0.02 * white) / 1.02;
            data[i] = lastOut * 2.6;
          } else {
            lastOut = (lastOut + 0.03 * white) / 1.03;
            const pop = Math.random() > 0.9992 ? (Math.random() * 2 - 1) * 0.45 : 0;
            data[i] = lastOut * 1.4 + pop;
          }
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        return src;
      };

      const setupChannel = (id: SoundChannelId, noiseType: 'pink' | 'brown' | 'crackle', freq: number, filterType: BiquadFilterType) => {
        const src = makeNoiseSource(noiseType);
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = freq;
        const gain = ctx.createGain();
        const vol = channels.find((c) => c.id === id)?.volume || 0;
        gain.gain.value = (vol / 100) * 0.35;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        gainNodesRef.current[id] = gain;
      };

      setupChannel('rain', 'pink', 1400, 'bandpass');
      setupChannel('cafe', 'pink', 480, 'lowpass');
      setupChannel('roaster', 'crackle', 950, 'lowpass');
      setupChannel('brown', 'brown', 260, 'lowpass');
      setAudioEnabled(true);
    } catch {
      setAudioEnabled(false);
    }
  };

  useEffect(() => {
    return () => {
      try {
        audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  const setChannelVolume = (id: SoundChannelId, volume: number) => {
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, volume } : c)));
    const node = gainNodesRef.current[id];
    if (node && audioCtxRef.current) {
      node.gain.setTargetAtTime((volume / 100) * 0.35, audioCtxRef.current.currentTime, 0.05);
    }
  };

  const applySoundPreset = (vols: Record<SoundChannelId, number>) => {
    setChannels((prev) => prev.map((c) => ({ ...c, volume: vols[c.id] })));
    if (audioCtxRef.current) {
      (Object.keys(vols) as SoundChannelId[]).forEach((id) => {
        const node = gainNodesRef.current[id];
        if (node && audioCtxRef.current) {
          node.gain.setTargetAtTime((vols[id] / 100) * 0.35, audioCtxRef.current.currentTime, 0.05);
        }
      });
    } else {
      startAudioEngine();
    }
  };

  const applyPomodoroPreset = (f: number, b: number) => {
    setRunning(false);
    setFocusMins(f);
    setBreakMins(b);
    setPhase('focus');
    setSecondsLeft(f * 60);
  };

  const totalPhaseSecs = (phase === 'focus' ? focusMins : breakMins) * 60;
  const pct = Math.max(0, Math.min(100, ((totalPhaseSecs - secondsLeft) / Math.max(1, totalPhaseSecs)) * 100));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Pomodoro Coffee Timer */}
      <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#0E1D16] to-[#162C22] text-[#F1EFEA] border border-[#C6A667]/25 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C6A667]" />
            <h3 className="text-sm font-bold text-white">ROAR Pomodoro Focus Timer</h3>
          </div>
          <span className="text-xs font-mono text-[#C6A667] font-bold">
            Đã hoàn thành: {completedSessions} phiên
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: '25 / 5 Cổ điển', f: 25, b: 5 },
            { label: '50 / 10 Chuyên sâu', f: 50, b: 10 },
            { label: '15 / 3 Nhanh', f: 15, b: 3 },
          ].map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => applyPomodoroPreset(pr.f, pr.b)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                focusMins === pr.f && breakMins === pr.b
                  ? 'bg-[#C6A667] text-[#111111]'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {pr.label}
            </button>
          ))}
        </div>

        {/* Visual Ring Timer */}
        <div className="flex flex-col items-center justify-center py-3">
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={phase === 'focus' ? '#C6A667' : '#34D399'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 52}`}
                strokeDashoffset={`${2 * Math.PI * 52 * (1 - pct / 100)}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#C6A667]">
                {phase === 'focus' ? 'Đang tập trung' : 'Nghỉ ngơi pha ly'}
              </span>
              <span className="text-4xl font-mono font-bold tabular-nums text-white mt-1">
                {mm}:{ss}
              </span>
            </div>
          </div>
        </div>

        <input
          type="text"
          value={taskTitle}
          onChange={(e) => setTaskTitle(e.target.value)}
          placeholder="Mục tiêu phiên tập trung này..."
          className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/50 focus:outline-none focus:border-[#C6A667]"
        />

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{running ? 'Tạm dừng' : 'Bắt đầu tập trung'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft((phase === 'focus' ? focusMins : breakMins) * 60);
            }}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
          </button>
        </div>
      </div>

      {/* Right: Web Audio Café Ambient Sound Mixer */}
      <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Trạm Âm Thanh Quán Cà Phê (Offline Studio)
            </h3>
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
              Tự pha trộn tiếng mưa, không gian quán & lò rang theo gu làm việc của bạn.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (audioEnabled ? stopAudioEngine() : startAudioEngine())}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              audioEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-[#00552B] hover:bg-[#003D25] text-white'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{audioEnabled ? 'Đang phát · Tắt âm' : 'Bật âm thanh nền'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => applySoundPreset({ rain: 55, cafe: 25, roaster: 20, brown: 0 })}
            className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-white/8 hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <CloudRain className="w-3.5 h-3.5" /> Chiều Mưa Quán Quen
          </button>
          <button
            type="button"
            onClick={() => applySoundPreset({ rain: 0, cafe: 40, roaster: 45, brown: 15 })}
            className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-white/8 hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Flame className="w-3.5 h-3.5" /> Xưởng Rang Sáng Sớm
          </button>
          <button
            type="button"
            onClick={() => applySoundPreset({ rain: 20, cafe: 0, roaster: 0, brown: 65 })}
            className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-white/8 hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Moon className="w-3.5 h-3.5" /> Chạy Deadline Tĩnh Lặng
          </button>
        </div>

        <div className="space-y-3.5">
          {channels.map((ch) => (
            <div key={ch.id} className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold">{ch.label}</p>
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{ch.desc}</p>
                </div>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">{ch.volume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={ch.volume}
                onChange={(e) => setChannelVolume(ch.id, Number(e.target.value))}
                className="w-full accent-[#00552B] cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// USER UTILITY 6: "HÔM NAY UỐNG GÌ?" MOOD & OFFICE TEAM DRINK PICKER
// ============================================================================
type MoodTag = 'all' | 'sleepy' | 'hot' | 'diet' | 'sweet' | 'focus' | 'chill';

interface MoodDrinkItem {
  id: string;
  name: string;
  moods: MoodTag[];
  caffeine: string;
  calories: string;
  tasting: string;
  roarBean: string;
  roarSlug: string;
}

const MOOD_DRINKS: MoodDrinkItem[] = [
  { id: 'md-1', name: 'Phin Sữa Đá Đậm Vị Sài Gòn', moods: ['sleepy', 'focus', 'sweet'], caffeine: 'Cao (125mg)', calories: '~165 kcal', tasting: 'Đậm socola đen, béo thơm sữa đặc', roarBean: 'ROAR Phin Truyền Thống (Sư Tử)', roarSlug: '/coffee/roasted' },
  { id: 'md-2', name: 'Phin Đen Không Đường Đá Già', moods: ['sleepy', 'diet', 'focus'], caffeine: 'Rất cao (145mg)', calories: '~10 kcal', tasting: 'Đậm đắng bản lĩnh, hậu ngọt sạch', roarBean: 'ROAR Vị Đậm Bản Lĩnh (Hổ)', roarSlug: '/coffee/roasted' },
  { id: 'md-3', name: 'Cold Brew Cam Sả Mật Ong', moods: ['hot', 'focus', 'chill'], caffeine: 'Cao (160mg)', calories: '~75 kcal', tasting: 'Mát lạnh, hương cam vàng, êm bụng', roarBean: 'ROAR Pour-Over & Cold Brew (Cú Mèo)', roarSlug: '/coffee/roasted' },
  { id: 'md-4', name: 'Cà Phê Kem Muối Biển', moods: ['sweet', 'chill'], caffeine: 'Vừa (95mg)', calories: '~210 kcal', tasting: 'Kem mặn mịn quyện espresso caramel', roarBean: 'ROAR Espresso Gold (Đại Bàng)', roarSlug: '/coffee/roasted-beans' },
  { id: 'md-5', name: 'Iced Americano Thanh Nhẹ', moods: ['hot', 'diet', 'focus'], caffeine: 'Cao (130mg)', calories: '~15 kcal', tasting: 'Sạch vị, thanh dịu, không ngấy', roarBean: 'ROAR Espresso (Cáo)', roarSlug: '/coffee/roasted-beans' },
  { id: 'md-6', name: 'Bạc Xỉu 3 Tầng Ít Đường', moods: ['sweet', 'chill'], caffeine: 'Nhẹ (70mg)', calories: '~185 kcal', tasting: 'Béo sữa tươi, thơm nhẹ lớp cà phê', roarBean: 'ROAR Phin Giấy Tiện Lợi', roarSlug: '/coffee/ca-phe-phin-giay' },
  { id: 'md-7', name: 'Cacao Đắk Lắk Đá Xay Sữa Hạt', moods: ['chill', 'sweet', 'hot'], caffeine: 'Rất thấp (20mg)', calories: '~155 kcal', tasting: 'Thơm lừng cacao nguyên chất Tây Nguyên', roarBean: 'Bột Cacao Nguyên Chất ROAR', roarSlug: '/coffee/hat-do-an-nhe-cacao' },
  { id: 'md-8', name: 'Pour-Over V60 Đá Hương Hoa', moods: ['diet', 'chill', 'hot'], caffeine: 'Vừa (105mg)', calories: '~5 kcal', tasting: 'Chua thanh trái cây, hậu ngọt hoa trà', roarBean: 'ROAR Signature Reserve (Báo Đen)', roarSlug: '/coffee/roasted' },
  { id: 'md-9', name: 'Espresso Tonic Chanh Vàng', moods: ['hot', 'sleepy', 'diet'], caffeine: 'Vừa (90mg)', calories: '~65 kcal', tasting: 'Sảng khoái bùng tỉnh vị sủi bọt', roarBean: 'ROAR Espresso Gold (Đại Bàng)', roarSlug: '/coffee/roasted-beans' },
];

export const MoodDrinkPickerTool: React.FC = () => {
  const { pathname } = useLocation();
  const [mood, setMood] = useState<MoodTag>('all');
  const [picked, setPicked] = useState<MoodDrinkItem>(MOOD_DRINKS[0]);
  const [spinning, setSpinning] = useState(false);
  const [teamInput, setTeamInput] = useState('Minh Quân, Thu Hà, Hoàng Nam, Khánh Linh');
  const [teamResults, setTeamResults] = useState<Array<{ member: string; drink: MoodDrinkItem }>>([]);

  const pool = useMemo(
    () => (mood === 'all' ? MOOD_DRINKS : MOOD_DRINKS.filter((d) => d.moods.includes(mood))),
    [mood]
  );

  const spinSingle = () => {
    if (pool.length === 0) return;
    setSpinning(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      setPicked(pool[Math.floor(Math.random() * pool.length)]);
      if (ticks >= 10) {
        window.clearInterval(timer);
        setSpinning(false);
      }
    }, 70);
  };

  const spinTeam = () => {
    const names = teamInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0 || pool.length === 0) return;
    setTeamResults(
      names.map((member) => ({
        member,
        drink: pool[Math.floor(Math.random() * pool.length)],
      }))
    );
  };

  return (
    <div className="space-y-5">
      {/* Mood Selector */}
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Chọn tâm trạng hoặc nhu cầu ngay lúc này
            </h3>
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
              Hệ thống sẽ lọc đúng món hợp gu và quay ngẫu nhiên cho bạn hoặc cả team văn phòng.
            </p>
          </div>
          <span className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-bold">
            {pool.length} lựa chọn phù hợp
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all' as MoodTag, label: 'Tất cả gu' },
            { id: 'sleepy' as MoodTag, label: 'Buồn ngủ · Cần tỉnh ngay' },
            { id: 'hot' as MoodTag, label: 'Trời nóng · Giải nhiệt' },
            { id: 'diet' as MoodTag, label: 'Ít calo · Eat Clean' },
            { id: 'sweet' as MoodTag, label: 'Thèm béo ngọt' },
            { id: 'focus' as MoodTag, label: 'Chạy deadline tập trung' },
            { id: 'chill' as MoodTag, label: 'Thư giãn buổi chiều' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMood(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mood === m.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-[#F8F5EF] dark:bg-white/8 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Individual Picker */}
        <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#0F2018] to-[#173024] text-[#F1EFEA] border border-[#C6A667]/30 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#C6A667]">
              Gợi ý cho riêng bạn
            </span>
            <button
              type="button"
              onClick={spinSingle}
              disabled={spinning}
              className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Dices className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
              <span>{spinning ? 'Đang chọn...' : 'Quay chọn món ngay'}</span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-2.5">
            <h4 className="text-xl font-bold text-white leading-snug">{picked.name}</h4>
            <p className="text-xs text-[#F1EFEA]/80">{picked.tasting}</p>
            <div className="flex flex-wrap gap-3 text-[11px] font-mono text-[#C6A667] pt-1">
              <span>Caffeine: {picked.caffeine}</span>
              <span>·</span>
              <span>Năng lượng: {picked.calories}</span>
            </div>
            <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-white/75">Hạt gợi ý: <strong className="text-white">{picked.roarBean}</strong></span>
              <Link
                to={buildLocalizedPath(pathname, picked.roarSlug)}
                className="text-[#C6A667] font-semibold hover:underline inline-flex items-center gap-1"
              >
                Xem hạt ROAR <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Team / Office Group Picker */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Chọn nhanh cho cả Team Văn Phòng
            </h3>
            <button
              type="button"
              onClick={spinTeam}
              className="px-3.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5" /> Chia món cả nhóm
            </button>
          </div>

          <textarea
            rows={2}
            value={teamInput}
            onChange={(e) => setTeamInput(e.target.value)}
            placeholder="Nhập tên các thành viên, cách nhau bằng dấu phẩy..."
            className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
          />

          {teamResults.length > 0 ? (
            <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
              {teamResults.map((r, i) => (
                <div key={`${r.member}-${i}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold">{r.member}</span>
                  <span className="text-[#00552B] dark:text-[#C6A667] font-semibold text-right">{r.drink.name}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
              Bấm <strong>Chia món cả nhóm</strong> để bốc ngẫu nhiên đồ uống hợp tâm trạng cho từng đồng nghiệp — xong có thể chuyển sang công cụ <strong>Chia tiền nhóm VietQR</strong>!
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
