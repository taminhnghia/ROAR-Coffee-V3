import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BellRing, Clock, Coffee, Download, Moon, Plus, Sunrise, Trash2, Zap } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { applySmartRemindersFromCaffeinePlan } from '../lib/smartReminderEngine';

type SensitivityLevel = 'sensitive' | 'normal' | 'strong';

interface LoggedCup {
  id: string;
  nameVi: string;
  nameEn: string;
  mg: number;
  ts: number;
}

const DAILY_CUP_PRESETS = [
  { id: 'phin', nameVi: 'Phin Sữa Đá', nameEn: 'Phin Milk Coffee', mg: 135 },
  { id: 'salted', nameVi: 'Cà Phê Muối', nameEn: 'Salted Coffee', mg: 120 },
  { id: 'espresso', nameVi: 'Espresso 9-Bar', nameEn: '9-Bar Espresso', mg: 75 },
  { id: 'coldbrew', nameVi: 'Cold Brew', nameEn: 'Cold Brew', mg: 185 },
  { id: 'pourover', nameVi: 'Pour-Over Arabica', nameEn: 'Arabica Pour-Over', mg: 95 },
  { id: 'matcha', nameVi: 'Matcha Kem Muối', nameEn: 'Salted Matcha', mg: 65 },
];

const DAILY_LOG_STORAGE_KEY = 'roar_caffeine_today_log_v1';

interface PlannedCup {
  hour: number; // 0..24 decimal
  labelVi: string;
  labelEn: string;
  mg: number;
  productSlug: string;
  productNameVi: string;
  productNameEn: string;
  reasonVi: string;
  reasonEn: string;
}

function formatHour(h: number): string {
  const normalized = ((h % 24) + 24) % 24;
  const hrs = Math.floor(normalized);
  const mins = Math.round((normalized - hrs) * 60);
  const hh = String(mins === 60 ? (hrs + 1) % 24 : hrs).padStart(2, '0');
  const mm = String(mins === 60 ? 0 : mins).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const CaffeineSleepPlanner: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();
  const navigate = useNavigate();
  const isVi = lang === 'vi';

  const [wakeHour, setWakeHour] = useState<number>(6.5); // 06:30
  const [bedHour, setBedHour] = useState<number>(23); // 23:00
  const [sensitivity, setSensitivity] = useState<SensitivityLevel>('normal');
  const [cupCount, setCupCount] = useState<1 | 2 | 3>(2);
  const [loggedCups, setLoggedCups] = useState<LoggedCup[]>(() => {
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      const raw = window.localStorage.getItem(DAILY_LOG_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (parsed?.date === todayKey && Array.isArray(parsed.cups)) return parsed.cups;
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      window.localStorage.setItem(DAILY_LOG_STORAGE_KEY, JSON.stringify({ date: todayKey, cups: loggedCups }));
    } catch {}
  }, [loggedCups]);

  const liveMetrics = useMemo(() => {
    const halfLifeHours = sensitivity === 'sensitive' ? 6.5 : sensitivity === 'normal' ? 5.5 : 4.6;
    const now = new Date();
    const nowMs = now.getTime();
    const nowHour = now.getHours() + now.getMinutes() / 60;
    const bedTarget = bedHour <= wakeHour ? bedHour + 24 : bedHour;
    const hoursToBed = Math.max(0, bedTarget - nowHour);

    let activeNowMg = 0;
    let atBedMg = 0;
    let totalTodayMg = 0;
    for (const cup of loggedCups) {
      totalTodayMg += cup.mg;
      const elapsedH = Math.max(0, (nowMs - cup.ts) / 3600000);
      const absNow = Math.min(1, elapsedH / 0.45);
      activeNowMg += cup.mg * absNow * Math.pow(0.5, elapsedH / halfLifeHours);
      atBedMg += cup.mg * Math.pow(0.5, (elapsedH + hoursToBed) / halfLifeHours);
    }
    return {
      activeNowMg: Math.round(activeNowMg),
      atBedMg: Math.round(atBedMg),
      totalTodayMg,
    };
  }, [loggedCups, sensitivity, bedHour, wakeHour]);

  const handleQuickLogCup = (preset: (typeof DAILY_CUP_PRESETS)[number]) => {
    const entry: LoggedCup = {
      id: `cup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nameVi: preset.nameVi,
      nameEn: preset.nameEn,
      mg: preset.mg,
      ts: Date.now(),
    };
    setLoggedCups((prev) => [entry, ...prev]);
    showToast(
      t(
        `Đã ghi nhận ${preset.nameVi} (+${preset.mg}mg caffeine)!`,
        `Logged ${preset.nameEn} (+${preset.mg}mg caffeine)!`
      )
    );
  };

  const handleExportCaffeineCardPng = () => {
    const canvas = document.createElement('canvas');
    const S = 1080;
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(1, '#0A1611');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = 'rgba(198,166,103,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, S - 84, S - 84);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 24px monospace';
    ctx.fillText('ROAR COFFEE® · CAFFEINE & FOCUS SCHEDULE', 80, 118);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(isVi ? 'LỊCH UỐNG CÀ PHÊ TỈNH TÁO' : 'PERSONAL CAFFEINE FOCUS PLAN', 80, 186);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 24px monospace';
    ctx.fillText(
      `Thức dậy: ${formatHour(wakeHour)} · Giờ cắt Caffeine: ${formatHour(plan.curfewHour)} · Đi ngủ: ${formatHour(bedHour)}`,
      80,
      244
    );

    // 3 Stat boxes
    const stats = [
      { label: 'TỔNG CAFFEINE', val: `${plan.totalMg} mg` },
      { label: 'GIỜ CẮT AN TOÀN', val: formatHour(plan.curfewHour) },
      { label: 'CÒN LẠI LÚC NGỦ', val: `${plan.mgAtBed} mg` },
    ];
    stats.forEach((st, idx) => {
      const x = 80 + idx * 314;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, 286, 294, 130);
      ctx.fillStyle = '#C6A667';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(st.label, x + 22, 330);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 38px monospace';
      ctx.fillText(st.val, x + 22, 386);
    });

    // Planned Cups
    let y = 474;
    ctx.fillStyle = '#C6A667';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(isVi ? 'KHUNG GIỜ VÀNG MỖI NGÀY:' : 'DAILY GOLDEN COFFEE WINDOWS:', 80, y);
    y += 30;

    plan.cups.forEach((c) => {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(80, y, S - 160, 128);
      ctx.fillStyle = '#C6A667';
      ctx.font = '800 34px monospace';
      ctx.fillText(formatHour(c.hour), 108, y + 54);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText(isVi ? c.labelVi : c.labelEn, 245, y + 52);
      ctx.fillStyle = '#A7F3D0';
      ctx.font = '600 21px system-ui, sans-serif';
      ctx.fillText(`${isVi ? c.productNameVi : c.productNameEn} · ${c.mg} mg`, 245, y + 92);
      y += 148;
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px monospace';
    ctx.fillText('Tạo tại roarcoffee.vn/lich-caffeine · 100% Cà phê rang mộc nguyên chất', 80, S - 76);

    const a = document.createElement('a');
    a.download = `ROAR-Caffeine-Schedule-${formatHour(wakeHour).replace(':', '')}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast(t('Đã tải Thẻ Lịch Caffeine PNG (1080×1080) để chia sẻ!', 'Downloaded shareable Caffeine Schedule Card PNG!'));
  };

  const plan = useMemo(() => {
    const halfLifeHours = sensitivity === 'sensitive' ? 6.5 : sensitivity === 'normal' ? 5.5 : 4.6;
    const curfewLead = sensitivity === 'sensitive' ? 10.5 : sensitivity === 'normal' ? 9 : 7.5;
    const maxSafeMg = sensitivity === 'sensitive' ? 200 : sensitivity === 'normal' ? 300 : 400;

    const effectiveBed = bedHour <= wakeHour ? bedHour + 24 : bedHour;
    const firstCupHour = wakeHour + 1.25; // +75 mins post-wake cortisol dip
    const curfewHour = Math.max(firstCupHour + 0.5, effectiveBed - curfewLead);

    const cups: PlannedCup[] = [];
    // Cup 1: Morning peak focus
    cups.push({
      hour: firstCupHour,
      labelVi: 'Ly 01 · Kích hoạt tập trung sáng',
      labelEn: 'Cup 01 · Morning Focus Launch',
      mg: sensitivity === 'sensitive' ? 115 : sensitivity === 'normal' ? 145 : 165,
      productSlug: sensitivity === 'sensitive' ? 'arabica-selection' : 'robusta-house-blend',
      productNameVi: sensitivity === 'sensitive' ? 'Arabica Selection Cầu Đất' : 'Robusta House Blend',
      productNameEn: sensitivity === 'sensitive' ? 'Cau Dat Arabica Selection' : 'Robusta House Blend',
      reasonVi: 'Sau khi thức dậy 75 phút, hormone cortisol tự nhiên hạ xuống — uống lúc này giúp tỉnh sâu và không mệt đột ngột giữa trưa.',
      reasonEn: '75 minutes after waking, morning cortisol dips — timing your first cup here prevents the midday crash.',
    });

    if (cupCount >= 2) {
      const cup2Hour = Math.min(curfewHour - 0.25, firstCupHour + 4.25);
      if (cup2Hour > firstCupHour + 1.5) {
        cups.push({
          hour: cup2Hour,
          labelVi: 'Ly 02 · Duy trì năng lượng đầu giờ chiều',
          labelEn: 'Cup 02 · Afternoon Steady Focus',
          mg: sensitivity === 'sensitive' ? 65 : sensitivity === 'normal' ? 95 : 120,
          productSlug: 'ca-phe-rang-xay-hai-hoa-500g',
          productNameVi: 'ROAR Rang Xay Hài Hòa (500g)',
          productNameEn: 'ROAR Balanced Ground (500g)',
          reasonVi: 'Hàm lượng caffeine vừa phải giúp vượt qua cơn buồn ngủ sau ăn trưa mà vẫn đào thải kịp trước giờ ngủ.',
          reasonEn: 'Moderate caffeine lifts post-lunch alertness while clearing smoothly before bedtime.',
        });
      }
    }

    if (cupCount >= 3) {
      const cup3Hour = Math.min(curfewHour, (cups[1]?.hour ?? firstCupHour) + 2.5);
      if (cup3Hour > (cups[1]?.hour ?? firstCupHour) + 1.2 && cup3Hour <= curfewHour) {
        cups.push({
          hour: cup3Hour,
          labelVi: 'Ly 03 · Chốt năng lượng nhẹ trước giờ cắt',
          labelEn: 'Cup 03 · Light Pre-Curfew Lift',
          mg: 65,
          productSlug: 'ca-phe-phin-giay-vi-thanh-hop-10',
          productNameVi: 'Phin Giấy Vị Thanh (10g)',
          productNameEn: 'Light Floral Drip Bag (10g)',
          reasonVi: 'Định lượng chuẩn 10g gọn nhẹ, hương thơm thanh giúp tăng nhịp làm việc cuối chiều mà không gây bồn chồn.',
          reasonEn: 'Precise 10g clean-floral dose adds late-afternoon clarity without jitters.',
        });
      }
    }

    const totalMg = cups.reduce((s, c) => s + c.mg, 0);

    // Pharmacokinetic curve samples from wakeHour to effectiveBed + 1
    const samples: Array<{ h: number; mg: number }> = [];
    const spanHours = effectiveBed - wakeHour;
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const h = wakeHour + (spanHours * i) / steps;
      let activeMg = 0;
      for (const c of cups) {
        if (h >= c.hour) {
          const elapsed = h - c.hour;
          // Smooth absorption ramp over 35 mins then exponential decay
          const absorption = Math.min(1, elapsed / 0.55);
          const decay = Math.pow(0.5, elapsed / halfLifeHours);
          activeMg += c.mg * absorption * decay;
        }
      }
      samples.push({ h, mg: activeMg });
    }

    const mgAtBed = Math.round(samples[samples.length - 1]?.mg || 0);
    const peakMg = Math.max(120, ...samples.map((s) => s.mg));
    const sleepSafe = mgAtBed <= 55;

    return {
      cups,
      totalMg,
      maxSafeMg,
      firstCupHour,
      curfewHour,
      effectiveBed,
      samples,
      mgAtBed,
      peakMg,
      sleepSafe,
    };
  }, [wakeHour, bedHour, sensitivity, cupCount]);

  // Build SVG path
  const svgW = 520;
  const svgH = 156;
  const padX = 14;
  const padTop = 18;
  const padBottom = 24;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBottom;

  const points = plan.samples.map((s, idx) => {
    const x = padX + (idx / (plan.samples.length - 1)) * plotW;
    const y = padTop + plotH - (s.mg / (plan.peakMg * 1.12)) * plotH;
    return { x, y, h: s.h, mg: s.mg };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const curfewFrac = Math.min(
    1,
    Math.max(0, (plan.curfewHour - wakeHour) / (plan.effectiveBed - wakeHour))
  );
  const curfewX = padX + curfewFrac * plotW;

  return (
    <section
      id="caffeine-sleep-planner"
      className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-y lg:divide-y-0 divide-[#202020]/10 dark:divide-white/10">
        {/* LEFT: Daily Schedule Controls */}
        <div className="lg:col-span-5 p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {t('Đồng Hồ Năng Lượng · Tính Theo Chu Kỳ Bán Rã Caffeine', 'Energy Clock · Pharmacokinetic Caffeine Model')}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
              {t('Lịch Uống Cà Phê Tỉnh Táo Cả Ngày & Ngủ Ngon Đêm Nay', 'Daily Caffeine & Deep-Sleep Timing Planner')}
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/75 leading-relaxed">
              {t(
                'Chọn giờ thức dậy, giờ ngủ và độ nhạy caffeine để biết khung giờ vàng uống từng ly mà tối vẫn ngủ sâu giấc.',
                'Set your wake time, bedtime, and sensitivity to calculate optimal coffee windows and your exact caffeine curfew.'
              )}
            </p>
          </div>

          {/* Wake & Bed Sliders */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                  <Sunrise className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Giờ thức dậy', 'Wake-Up Time')}
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                  {formatHour(wakeHour)}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={10}
                step={0.5}
                value={wakeHour}
                onChange={(e) => setWakeHour(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Giờ đi ngủ mong muốn', 'Target Bedtime')}
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                  {formatHour(bedHour)}
                </span>
              </div>
              <input
                type="range"
                min={21}
                max={25.5}
                step={0.5}
                value={bedHour}
                onChange={(e) => setBedHour(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </div>
          </div>

          {/* Sensitivity & Cups */}
          <div className="space-y-4 pt-4 border-t border-[#202020]/10 dark:border-white/10">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] block">
                {t('Mức độ nhạy với Caffeine', 'Caffeine Sensitivity')}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'sensitive', vi: 'Nhạy (≤200mg)', en: 'Sensitive' },
                  { id: 'normal', vi: 'Vừa (≤300mg)', en: 'Normal' },
                  { id: 'strong', vi: 'Đô mạnh (≤400mg)', en: 'High' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSensitivity(opt.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap truncate ${
                      sensitivity === opt.id
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA]'
                    }`}
                  >
                    {isVi ? opt.vi : opt.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] block">
                {t('Số ly cà phê dự kiến hôm nay', 'Planned Cups Today')}
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/8">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCupCount(n)}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                      cupCount === n
                        ? 'bg-[#202020] dark:bg-[#C6A667] text-white dark:text-[#111111]'
                        : 'text-[#202020]/75 dark:text-[#F1EFEA]/80'
                    }`}
                  >
                    {n} {t('ly', n > 1 ? 'cups' : 'cup')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Live Curve + Cup-by-Cup Schedule */}
        <div className="lg:col-span-7 p-6 sm:p-8 bg-[#FAF7F0]/60 dark:bg-[#0E1512]/55 space-y-5">
          {/* 3-Col Summary Strip */}
          <div className="grid grid-cols-3 gap-4 pb-4 border-b border-[#202020]/10 dark:border-white/10">
            <div>
              <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/65 block">
                {t('Giờ vàng ly đầu', 'First Cup Window')}
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                {formatHour(plan.firstCupHour)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/65 block">
                {t('Mốc cắt Caffeine', 'Caffeine Curfew')}
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                {formatHour(plan.curfewHour)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/65 block">
                {t('Tổng / Còn lúc ngủ', 'Total / At Bedtime')}
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                {plan.totalMg}mg{' '}
                <span className="text-xs font-normal text-[#00552B] dark:text-[#C6A667]">
                  / {plan.mgAtBed}mg
                </span>
              </span>
            </div>
          </div>

          {/* SVG Active Caffeine Curve */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/70">
              <span className="inline-flex items-center gap-1 font-semibold text-[#202020] dark:text-[#F1EFEA]">
                <Zap className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                {t('Đường cong Caffeine trong máu theo giờ', 'Active Caffeine Curve Throughout the Day')}
              </span>
              <span className="font-mono tabular-nums">
                {plan.sleepSafe
                  ? t('An toàn cho giấc ngủ sâu', 'Sleep-Safe Level')
                  : t('Hơi cao khi ngủ — nên giảm 1 ly', 'Slightly elevated at bedtime')}
              </span>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block" role="img" aria-label="Caffeine Curve">
                <defs>
                  <linearGradient id="roarCaffFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00552B" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#00552B" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {/* Curfew dashed vertical marker */}
                <line
                  x1={curfewX}
                  y1={padTop}
                  x2={curfewX}
                  y2={padTop + plotH}
                  stroke="#C6A667"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <text
                  x={Math.min(svgW - 60, curfewX + 6)}
                  y={padTop + 11}
                  fill="#C6A667"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {t('CẮT', 'CUTOFF')} {formatHour(plan.curfewHour)}
                </text>

                <path d={areaPath} fill="url(#roarCaffFill)" />
                <path d={linePath} fill="none" stroke="#00552B" strokeWidth="2.5" strokeLinejoin="round" />

                {/* X-axis ticks */}
                <text x={padX} y={svgH - 6} fill="currentColor" opacity="0.55" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {formatHour(wakeHour)}
                </text>
                <text x={svgW / 2 - 14} y={svgH - 6} fill="currentColor" opacity="0.55" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {formatHour((wakeHour + plan.effectiveBed) / 2)}
                </text>
                <text x={svgW - padX - 32} y={svgH - 6} fill="currentColor" opacity="0.55" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {formatHour(bedHour)}
                </text>
              </svg>
            </div>
          </div>

          {/* Cup-by-Cup Schedule */}
          <div className="divide-y divide-[#202020]/10 dark:divide-white/10 border-t border-[#202020]/10 dark:border-white/10">
            {plan.cups.map((cup, idx) => (
              <div key={idx} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {formatHour(cup.hour)}
                    </span>
                    <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {isVi ? cup.labelVi : cup.labelEn}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#202020]/60 dark:text-[#F1EFEA]/65">
                      · ~{cup.mg}mg
                    </span>
                  </div>
                  <p className="text-xs text-[#202020]/72 dark:text-[#F1EFEA]/75 leading-relaxed">
                    {isVi ? cup.reasonVi : cup.reasonEn}
                  </p>
                </div>
                <Link
                  to={localePath(`/product/${cup.productSlug}`)}
                  className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>{isVi ? cup.productNameVi : cup.productNameEn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>

          {/* 1-Click Sync to Smart Voice Reminders */}
          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {t(
                'Tự động nạp toàn bộ giờ uống cà phê & giờ cắt caffeine trên vào Lịch Nhắc Giọng Nói ROAR.',
                'Auto-schedule all calculated cup times & your curfew into ROAR Smart Voice Reminders.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCaffeineCardPng}
                className="px-3.5 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 hover:bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Tải Thẻ Lịch PNG', 'Download Card PNG')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  applySmartRemindersFromCaffeinePlan(
                    plan.cups.map((c) => ({
                      time: formatHour(c.hour),
                      labelVi: c.labelVi,
                      labelEn: c.labelEn,
                      productNameVi: c.productNameVi,
                      productNameEn: c.productNameEn,
                    })),
                    formatHour(plan.curfewHour)
                  );
                  showToast(
                    t(
                      `Đã đồng bộ ${plan.cups.length + 1} mốc nhắc giọng nói từ biểu đồ Caffeine của bạn!`,
                      `Synced ${plan.cups.length + 1} voice reminders from your Caffeine chart!`
                    )
                  );
                  navigate(localePath('/lich-nhac-giong-noi'));
                }}
                className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <BellRing className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{t('Bật Lịch Nhắc Giọng Nói Từ Biểu Đồ Này', 'Sync to Smart Voice Reminders')}</span>
              </button>
            </div>
          </div>

          {/* Live Daily Cup Logger & Real-Time Active Caffeine Meter */}
          <div className="pt-5 border-t border-[#202020]/10 dark:border-white/10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5" />
                  <span>{t('NHẬT KÝ CAFFEINE THỰC TẾ HÔM NAY', 'TODAY LIVE CAFFEINE TRACKER')}</span>
                </p>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                  {t(
                    'Chạm 1 nút khi bạn vừa uống 1 ly ROAR để theo dõi lượng caffeine còn trong cơ thể ngay lúc này.',
                    'Tap once whenever you finish a ROAR drink to track live active caffeine and bedtime clearance.'
                  )}
                </p>
              </div>
              {loggedCups.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLoggedCups([])}
                  className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  {t('Xóa nhật ký hôm nay', 'Reset Today')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {DAILY_CUP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleQuickLogCup(preset)}
                  className="rounded-xl border border-[#202020]/12 dark:border-white/12 bg-[#FAF8F3] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] p-2.5 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {isVi ? preset.nameVi : preset.nameEn}
                    </span>
                    <Plus className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  </div>
                  <p className="text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums mt-0.5">
                    +{preset.mg} mg
                  </p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Caffeine đang hoạt động', 'Active Caffeine Now')}</p>
                <p className="text-lg font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                  {liveMetrics.activeNowMg} mg
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Tổng nạp hôm nay', 'Total Today')}</p>
                <p className="text-lg font-mono font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums mt-0.5">
                  {liveMetrics.totalTodayMg} / {plan.maxSafeMg} mg
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Dự báo lúc đi ngủ', 'Projected at Bedtime')}</p>
                <p
                  className={`text-lg font-mono font-bold tabular-nums mt-0.5 ${
                    liveMetrics.atBedMg <= 55 ? 'text-[#00552B] dark:text-[#7CE0A8]' : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {liveMetrics.atBedMg} mg · {liveMetrics.atBedMg <= 55 ? t('Ngủ ngon ✓', 'Sleep Safe ✓') : t('Nên dừng nạp', 'Pause Intake')}
                </p>
              </div>
            </div>

            {loggedCups.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {loggedCups.map((cup) => (
                  <div
                    key={cup.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/20 text-xs"
                  >
                    <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                      {isVi ? cup.nameVi : cup.nameEn}
                    </span>
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {cup.mg}mg · {new Date(cup.ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLoggedCups((prev) => prev.filter((x) => x.id !== cup.id))}
                      aria-label="Remove cup"
                      className="text-[#202020]/45 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {liveMetrics.atBedMg > 55 && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {t(
                    `Cảnh báo ngủ ngon: dự kiến lúc ${formatHour(bedHour)} vẫn còn ~${liveMetrics.atBedMg}mg caffeine. Bạn nên uống thêm 300ml nước lọc và chuyển sang Phin Giấy Arabica Vị Thanh cho buổi chiều ngày mai.`,
                    `Sleep alert: ~${liveMetrics.atBedMg}mg caffeine projected at ${formatHour(bedHour)}. Hydrate with water and switch to Light Floral Arabica for afternoon sessions.`
                  )}
                </span>
                <Link
                  to={localePath('/product/ca-phe-phin-giay-vi-thanh-hop-10')}
                  className="font-bold underline whitespace-nowrap"
                >
                  {t('Xem Phin Giấy nhẹ caffeine →', 'View Low-Caf Drip →')}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
