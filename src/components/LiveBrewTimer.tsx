import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, CheckCircle2, Flame, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { AnimatedBrewVessel } from './AnimatedBrewVessel';
import { completeQuestStep } from '../lib/dailyQuestEngine';

type BrewPresetKey = 'phin' | 'v60' | 'espresso' | 'coldbrew';

interface BrewStep {
  labelVi: string;
  labelEn: string;
  tipVi: string;
  tipEn: string;
  durationSec: number;
  waterFraction: number;
}

interface BrewPreset {
  key: BrewPresetKey;
  nameVi: string;
  nameEn: string;
  dosePerCupG: number;
  waterPerCupMl: number;
  tempLabel: string;
  grindVi: string;
  grindEn: string;
  steps: BrewStep[];
}

const BREW_PRESETS: BrewPreset[] = [
  {
    key: 'phin',
    nameVi: 'Phin Truyền Thống',
    nameEn: 'Vietnamese Phin',
    dosePerCupG: 25,
    waterPerCupMl: 95,
    tempLabel: '93°C',
    grindVi: 'Vừa-thô (Medium-Coarse)',
    grindEn: 'Medium-Coarse',
    steps: [
      {
        labelVi: 'Tráng phin & Ủ Bloom',
        labelEn: 'Pre-heat & Bloom',
        tipVi: 'Rót nước nóng thấm đều mặt bột, đậy nắp ủ cho khí CO₂ thoát ra.',
        tipEn: 'Saturate the coffee bed gently and bloom covered to release CO₂.',
        durationSec: 45,
        waterFraction: 0.3,
      },
      {
        labelVi: 'Rót nhịp chính lần 1',
        labelEn: 'Main Pour 1',
        tipVi: 'Rót chậm theo vòng xoáy đều tay, không xới tung tầng bột.',
        tipEn: 'Pour slowly in concentric circles without agitating the bed.',
        durationSec: 90,
        waterFraction: 0.45,
      },
      {
        labelVi: 'Rót hoàn tất & Chờ nhỏ giọt',
        labelEn: 'Final Top-up & Drawdown',
        tipVi: 'Rót nốt phần nước còn lại, chờ cà phê nhỏ từng giọt sánh đậm.',
        tipEn: 'Add remaining water and let syrupy concentrate finish dripping.',
        durationSec: 120,
        waterFraction: 0.25,
      },
    ],
  },
  {
    key: 'v60',
    nameVi: 'Pour-Over V60',
    nameEn: 'Pour-Over V60',
    dosePerCupG: 16,
    waterPerCupMl: 240,
    tempLabel: '91°C',
    grindVi: 'Vừa (Medium · như đường cát)',
    grindEn: 'Medium (table sugar)',
    steps: [
      {
        labelVi: 'Ủ nở Bloom (1:2.5)',
        labelEn: 'Bloom Pour',
        tipVi: 'Rót vòng tròn nhẹ và lắc nhẹ phễu cho toàn bộ bột thấm ướt.',
        tipEn: 'Wet all grounds evenly and give the dripper a gentle swirl.',
        durationSec: 40,
        waterFraction: 0.17,
      },
      {
        labelVi: 'Rót nhịp 1 (Chiết xuất hương)',
        labelEn: 'Pour 1 (Aromatics)',
        tipVi: 'Rót đều dòng mảnh giữ mực nước ổn định ở giữa phễu.',
        tipEn: 'Pour steadily in a thin stream keeping water height consistent.',
        durationSec: 45,
        waterFraction: 0.43,
      },
      {
        labelVi: 'Rót nhịp 2 & Lọc trong',
        labelEn: 'Pour 2 & Drawdown',
        tipVi: 'Hoàn tất tổng lượng nước, lắc nhẹ 1 vòng cho đáy bột phẳng.',
        tipEn: 'Reach target water weight, swirl once to flatten the coffee bed.',
        durationSec: 65,
        waterFraction: 0.4,
      },
    ],
  },
  {
    key: 'espresso',
    nameVi: 'Espresso 9 Bar',
    nameEn: '9-Bar Espresso',
    dosePerCupG: 18,
    waterPerCupMl: 36,
    tempLabel: '93°C',
    grindVi: 'Mịn (Fine Espresso)',
    grindEn: 'Fine Espresso',
    steps: [
      {
        labelVi: 'Pre-Infusion (Ngấm áp suất thấp)',
        labelEn: 'Pre-Infusion',
        tipVi: 'Nước nóng thấm đều bánh cà phê trước khi đạt áp suất 9 bar.',
        tipEn: 'Gentle low-pressure saturation across the tamped puck.',
        durationSec: 6,
        waterFraction: 0.15,
      },
      {
        labelVi: 'Chiết xuất dòng mật ong',
        labelEn: 'Honey-Stream Extraction',
        tipVi: 'Quan sát dòng chảy màu nâu hạt dẻ mượt đều, tạo lớp crema dày.',
        tipEn: 'Watch for a syrupy tiger-striped hazelnut stream with thick crema.',
        durationSec: 21,
        waterFraction: 0.85,
      },
    ],
  },
  {
    key: 'coldbrew',
    nameVi: 'Cold Brew Nhanh (Flash)',
    nameEn: 'Japanese Iced / Flash Brew',
    dosePerCupG: 20,
    waterPerCupMl: 180,
    tempLabel: '92°C + 100g Đá',
    grindVi: 'Vừa-mịn (Medium-Fine)',
    grindEn: 'Medium-Fine',
    steps: [
      {
        labelVi: 'Ủ Bloom trên bình đá',
        labelEn: 'Bloom Over Ice Carafe',
        tipVi: 'Đặt 100g đá viên trong bình hứng, rót nước nóng ủ bột.',
        tipEn: 'Place 100g clear ice in carafe and bloom coffee grounds above.',
        durationSec: 40,
        waterFraction: 0.25,
      },
      {
        labelVi: 'Rót chậm làm lạnh sốc',
        labelEn: 'Slow Flash Extraction',
        tipVi: 'Rót nước nóng chậm để khóa trọn hương hoa quả vào đá lạnh.',
        tipEn: 'Pour steadily so hot aromatics chill instantly onto the ice.',
        durationSec: 80,
        waterFraction: 0.75,
      },
    ],
  },
];

function playSoftBell() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // ignore audio restrictions
  }
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LiveBrewTimer: React.FC<{ defaultPreset?: BrewPresetKey }> = ({ defaultPreset = 'phin' }) => {
  const { lang, t } = useI18n();
  const [presetKey, setPresetKey] = useState<BrewPresetKey>(defaultPreset);
  const [cups, setCups] = useState(1);
  const [stepIdx, setStepIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const preset = useMemo(
    () => BREW_PRESETS.find((p) => p.key === presetKey) || BREW_PRESETS[0],
    [presetKey]
  );

  const [stepElapsed, setStepElapsed] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    setPresetKey(defaultPreset);
    setStepIdx(0);
    setStepElapsed(0);
    setRunning(false);
    setFinished(false);
  }, [defaultPreset]);

  const currentStep = preset.steps[stepIdx] || preset.steps[0];
  const totalCoffeeG = preset.dosePerCupG * cups;
  const totalWaterMl = preset.waterPerCupMl * cups;
  const totalDurationSec = preset.steps.reduce((sum, s) => sum + s.durationSec, 0);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setStepElapsed((prev) => {
        const next = prev + 1;
        if (next >= currentStep.durationSec) {
          if (soundOn) playSoftBell();
          if (stepIdx + 1 < preset.steps.length) {
            setStepIdx((i) => i + 1);
            return 0;
          } else {
            setRunning(false);
            setFinished(true);
            return currentStep.durationSec;
          }
        }
        return next;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running, currentStep.durationSec, stepIdx, preset.steps.length, soundOn]);

  const handleSelectPreset = (key: BrewPresetKey) => {
    setPresetKey(key);
    setStepIdx(0);
    setStepElapsed(0);
    setRunning(false);
    setFinished(false);
  };

  const handleReset = () => {
    setRunning(false);
    setFinished(false);
    setStepIdx(0);
    setStepElapsed(0);
  };

  const remainingInStep = Math.max(0, currentStep.durationSec - stepElapsed);
  const stepPct = Math.min(100, (stepElapsed / Math.max(1, currentStep.durationSec)) * 100);
  let elapsedBeforeStep = 0;
  for (let i = 0; i < stepIdx; i++) {
    elapsedBeforeStep += preset.steps[i].durationSec;
  }
  const overallProgressPct = finished
    ? 100
    : Math.min(100, Math.round(((elapsedBeforeStep + stepElapsed) / Math.max(1, totalDurationSec)) * 100));

  let cumulativeWaterBefore = 0;
  for (let i = 0; i < stepIdx; i++) {
    cumulativeWaterBefore += Math.round(totalWaterMl * preset.steps[i].waterFraction);
  }
  const currentStepWaterMl = Math.round(totalWaterMl * currentStep.waterFraction);
  const cumulativeTargetMl = Math.min(totalWaterMl, cumulativeWaterBefore + currentStepWaterMl);

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-[#C6A667]/25 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
        <div>
          <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            <span>{t('Trợ Lý Pha Chế Trực Tiếp', 'Live Interactive Brew Timer')}</span>
          </p>
          <h3 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
            {t('Đồng Hồ Đếm Nhịp Rót & Quy Đổi Tỷ Lệ Chuẩn', 'Step-by-Step Pour Timer & Auto Ratio Scaler')}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F8F5EF] dark:hover:bg-white/10"
        >
          {soundOn ? <Bell className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <BellOff className="w-3.5 h-3.5 opacity-60" />}
          <span>{soundOn ? t('Chuông bật', 'Chime On') : t('Tắt tiếng', 'Muted')}</span>
        </button>
      </div>

      {/* Method Tabs + Cup Scaler */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {BREW_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => handleSelectPreset(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                presetKey === p.key
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80'
              }`}
            >
              {lang === 'vi' ? p.nameVi : p.nameEn}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold opacity-75">{t('Số ly:', 'Cups:')}</span>
          <div className="inline-flex items-center rounded-lg border border-[#202020]/15 dark:border-white/15 overflow-hidden">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCups(n)}
                className={`px-2.5 py-1 font-mono font-bold cursor-pointer ${
                  cups === n
                    ? 'bg-[#C6A667] text-[#111111]'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recipe Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 p-3">
          <span className="text-[10px] uppercase tracking-wider opacity-60 block">{t('Lượng cà phê', 'Coffee Dose')}</span>
          <span className="font-mono text-lg font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">{totalCoffeeG} g</span>
        </div>
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 p-3">
          <span className="text-[10px] uppercase tracking-wider opacity-60 block">{t('Tổng nước nóng', 'Total Water')}</span>
          <span className="font-mono text-lg font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">{totalWaterMl} ml</span>
        </div>
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 p-3">
          <span className="text-[10px] uppercase tracking-wider opacity-60 flex items-center gap-1">
            <Flame className="w-3 h-3 text-[#C6A667]" /> {t('Nhiệt độ', 'Temp')}
          </span>
          <span className="font-mono text-lg font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">{preset.tempLabel}</span>
        </div>
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 p-3">
          <span className="text-[10px] uppercase tracking-wider opacity-60 block">{t('Tổng thời gian', 'Total Time')}</span>
          <span className="font-mono text-lg font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">{formatClock(totalDurationSec)}</span>
        </div>
      </div>

      {/* Live Countdown, Animated Extraction Vessel & Steps */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        <div className="md:col-span-6 rounded-xl bg-[#003D25] text-[#F8F5EF] p-5 flex flex-col sm:flex-row items-center gap-4">
          <div className="shrink-0">
            <AnimatedBrewVessel
              method={presetKey}
              progressPct={overallProgressPct}
              running={running}
              finished={finished}
              targetWaterMl={cumulativeTargetMl}
              stepLabel={
                finished
                  ? t('Chiết xuất hoàn tất!', 'Brew complete!')
                  : lang === 'vi'
                    ? currentStep.labelVi
                    : currentStep.labelEn
              }
              compact
            />
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3 min-w-0 w-full">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
              {finished
                ? t('HOÀN TẤT CHIẾT XUẤT', 'EXTRACTION COMPLETE')
                : `${t('BƯỚC', 'STEP')} ${stepIdx + 1}/${preset.steps.length}`}
            </p>
            <div className="font-mono text-4xl sm:text-5xl font-bold tracking-tight tabular-nums leading-none">
              {finished ? '00:00' : formatClock(remainingInStep)}
            </div>
            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#C6A667] transition-all duration-500"
                style={{ width: `${finished ? 100 : stepPct}%` }}
              />
            </div>
            <p className="text-xs font-semibold leading-snug">
              {finished
                ? t('Thưởng thức ly cà phê ROAR thơm nóng!', 'Enjoy your freshly brewed ROAR Coffee!')
                : `${lang === 'vi' ? currentStep.labelVi : currentStep.labelEn} · +${currentStepWaterMl}ml (${t('Tổng', 'Cum.')} ${cumulativeTargetMl}ml)`}
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              {!finished ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!running) completeQuestStep('brew_or_read');
                    setRunning((r) => !r);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d7b97b] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? t('Tạm dừng', 'Pause') : stepElapsed > 0 ? t('Tiếp tục', 'Resume') : t('Bắt đầu pha', 'Start Brew')}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7CE0A8]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('Sẵn sàng thưởng thức!', 'Ready to serve!')}</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('Làm lại', 'Reset')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="md:col-span-6 space-y-2.5 flex flex-col justify-center">
          {preset.steps.map((s, idx) => {
            const isActive = idx === stepIdx && !finished;
            const isDone = idx < stepIdx || finished;
            const stepWater = Math.round(totalWaterMl * s.waterFraction);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setStepIdx(idx);
                  setStepElapsed(0);
                  setFinished(false);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#00552B]/8 dark:bg-[#C6A667]/12 border-[#00552B] dark:border-[#C6A667]'
                    : isDone
                      ? 'bg-[#F8F5EF] dark:bg-[#0E1512] border-emerald-600/30 opacity-75'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {idx + 1}. {lang === 'vi' ? s.labelVi : s.labelEn}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                    +{stepWater}ml · {formatClock(s.durationSec)}
                  </span>
                </div>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1 leading-relaxed">
                  {lang === 'vi' ? s.tipVi : s.tipEn}
                </p>
              </button>
            );
          })}
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 pt-1">
            {t('Cỡ xay khuyến nghị:', 'Recommended grind:')}{' '}
            <strong>{lang === 'vi' ? preset.grindVi : preset.grindEn}</strong>
          </p>
        </div>
      </div>
    </section>
  );
};
