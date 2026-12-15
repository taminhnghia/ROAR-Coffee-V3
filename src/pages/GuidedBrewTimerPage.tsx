import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Coffee,
  Droplets,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Thermometer,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type BrewMethodKey = 'phin' | 'v60' | 'espresso' | 'coldbrew';

interface BrewStepDef {
  id: string;
  titleVi: string;
  titleEn: string;
  durationSec: number;
  waterFraction: number; // cumulative target fraction of total water (0..1)
  instructionVi: string;
  instructionEn: string;
  voicePromptVi: string;
  voicePromptEn: string;
}

interface BrewMethodPreset {
  key: BrewMethodKey;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  defaultDoseG: number;
  minDoseG: number;
  maxDoseG: number;
  defaultRatio: number; // 1 : ratio
  minRatio: number;
  maxRatio: number;
  tempC: string;
  grindVi: string;
  grindEn: string;
  recommendedBeanVi: string;
  recommendedBeanEn: string;
  steps: BrewStepDef[];
}

const BREW_METHODS: BrewMethodPreset[] = [
  {
    key: 'phin',
    nameVi: 'Phin Truyền Thống Việt Nam',
    nameEn: 'Vietnamese Traditional Phin',
    subtitleVi: 'Đậm sâu, hậu ngọt cacao, lớp crema mật ong chuẩn gu ROAR',
    subtitleEn: 'Rich body, cacao sweetness, signature honey-thick drip',
    defaultDoseG: 25,
    minDoseG: 15,
    maxDoseG: 45,
    defaultRatio: 4,
    minRatio: 3,
    maxRatio: 6,
    tempC: '94 – 96°C',
    grindVi: 'Thô vừa (Medium-Coarse · như muối hạt mịn)',
    grindEn: 'Medium-Coarse (like fine sea salt)',
    recommendedBeanVi: 'ROAR Robusta Honey Buôn Ma Thuột hoặc Signature Blend 70/30',
    recommendedBeanEn: 'ROAR Robusta Honey Buon Ma Thuot or Signature Blend 70/30',
    steps: [
      {
        id: 'phin-bloom',
        titleVi: 'Ủ nở cà phê (Blooming)',
        titleEn: 'Blooming',
        durationSec: 45,
        waterFraction: 0.3,
        instructionVi: 'Rót nhẹ nước sôi lên mặt nắp gài và đáy phin để bột cà phê nở đều, giải phóng khí CO₂.',
        instructionEn: 'Pour hot water gently over the press lid and base to saturate grounds evenly and release CO₂.',
        voicePromptVi: 'Bước 1: Ủ nở cà phê phin. Rót 30 phần trăm lượng nước và chờ 45 giây cho bột cà phê nở đều.',
        voicePromptEn: 'Step 1: Bloom the Phin grounds with 30 percent water and wait 45 seconds.',
      },
      {
        id: 'phin-main',
        titleVi: 'Rót nước chính & nén nhẹ',
        titleEn: 'Main Pour & Press',
        durationSec: 165,
        waterFraction: 1,
        instructionVi: 'Đặt nhẹ nắp gài vừa tay, rót hết phần nước còn lại. Đậy nắp phin để giữ nhiệt và đếm từng giọt rơi đều.',
        instructionEn: 'Set the inner press gently, pour the remaining water, cover the lid to retain heat, and let it drip steadily.',
        voicePromptVi: 'Bước 2: Rót hết lượng nước còn lại, đậy nắp phin và chờ chiết xuất hoàn tất.',
        voicePromptEn: 'Step 2: Pour the remaining water, cover the Phin lid, and let the extraction finish steadily.',
      },
      {
        id: 'phin-settle',
        titleVi: 'Ổn định hương & thưởng thức',
        titleEn: 'Rest & Serve',
        durationSec: 30,
        waterFraction: 1,
        instructionVi: 'Khi giọt cuối vừa dứt, nhấc phin ra. Khuấy nhẹ ly cốt cùng sữa đặc hoặc thưởng thức đen đá nguyên bản.',
        instructionEn: 'Remove the Phin as dripping finishes. Swirl with condensed milk or pour over crystal ice.',
        voicePromptVi: 'Hoàn tất chiết xuất phin. Nhấc phin ra, khuấy nhẹ và thưởng thức ly cà phê ROAR đậm đà.',
        voicePromptEn: 'Extraction complete. Lift the Phin and enjoy your Vietnamese coffee.',
      },
    ],
  },
  {
    key: 'v60',
    nameVi: 'V60 Pour-Over Thủ Công',
    nameEn: 'V60 Pour-Over',
    subtitleVi: 'Sáng vị hoa quả, sạch miệng, rõ tầng hương Arabica Cầu Đất',
    subtitleEn: 'Bright floral clarity, clean cup for Cau Dat Arabica',
    defaultDoseG: 16,
    minDoseG: 10,
    maxDoseG: 32,
    defaultRatio: 15,
    minRatio: 13,
    maxRatio: 18,
    tempC: '91 – 93°C',
    grindVi: 'Trung bình mịn (Medium-Fine · như cát mịn)',
    grindEn: 'Medium-Fine (like table salt)',
    recommendedBeanVi: 'ROAR Arabica Cầu Đất Washed hoặc Honey Light-Medium',
    recommendedBeanEn: 'ROAR Cau Dat Arabica Washed or Honey Light-Medium',
    steps: [
      {
        id: 'v60-bloom',
        titleVi: 'Bloom ủ nở vòng tròn',
        titleEn: 'Circular Bloom',
        durationSec: 40,
        waterFraction: 0.2,
        instructionVi: 'Rót xoáy tròn từ tâm ra ngoài cho ướt đều bột. Lắc nhẹ phễu (swirl) để không còn điểm bột khô.',
        instructionEn: 'Pour in slow concentric circles from center outward and give the cone a gentle swirl.',
        voicePromptVi: 'Bước 1: Ủ nở V60. Rót nhẹ 20 phần trăm lượng nước từ tâm ra ngoài và chờ 40 giây.',
        voicePromptEn: 'Step 1: V60 Bloom. Pour 20 percent water in circles and wait 40 seconds.',
      },
      {
        id: 'v60-pour1',
        titleVi: 'Lần rót 1 — Tạo độ ngọt',
        titleEn: 'First Pour — Sweetness',
        durationSec: 40,
        waterFraction: 0.6,
        instructionVi: 'Rót dòng nước mảnh, giữ mực nước ổn định khoảng 2/3 phễu để chiết xuất hương hoa và vị ngọt.',
        instructionEn: 'Maintain a thin steady spiral pour to extract florals and balanced sweetness.',
        voicePromptVi: 'Bước 2: Lần rót đầu tiên. Rót xoáy tròn đều tay lên 60 phần trăm tổng lượng nước.',
        voicePromptEn: 'Step 2: First main pour up to 60 percent total water weight.',
      },
      {
        id: 'v60-pour2',
        titleVi: 'Lần rót 2 — Cân bằng cấu trúc',
        titleEn: 'Final Pour — Balance',
        durationSec: 45,
        waterFraction: 1,
        instructionVi: 'Rót nốt phần nước còn lại theo vòng tròn chậm, tránh rót thẳng vào thành giấy lọc.',
        instructionEn: 'Finish pouring remaining water slowly in concentric circles, avoiding the filter walls.',
        voicePromptVi: 'Bước 3: Rót nốt lượng nước còn lại để đạt 100 phần trăm định lượng.',
        voicePromptEn: 'Step 3: Complete the final pour to reach 100 percent target weight.',
      },
      {
        id: 'v60-drawdown',
        titleVi: 'Chờ rút nước (Drawdown)',
        titleEn: 'Final Drawdown',
        durationSec: 45,
        waterFraction: 1,
        instructionVi: 'Lắc nhẹ phễu một vòng để mặt bã phẳng. Chờ nước rút sạch và lắc bình server trước khi rót.',
        instructionEn: 'Give one gentle final swirl for a flat coffee bed and wait for drawdown to finish.',
        voicePromptVi: 'Bước cuối: Lắc nhẹ phễu cho phẳng mặt bã và chờ nước rút hết. Chúc bạn ngon miệng.',
        voicePromptEn: 'Final step: Gentle swirl and wait for drawdown. Enjoy your pour-over.',
      },
    ],
  },
  {
    key: 'espresso',
    nameVi: 'Espresso Máy Áp Suất 9 Bar',
    nameEn: '9-Bar Espresso Shot',
    subtitleVi: 'Chiết xuất Double Shot 1:2 chuẩn quán café chuyên nghiệp',
    subtitleEn: 'Precision 1:2 Double Shot calibration for café bars',
    defaultDoseG: 18,
    minDoseG: 14,
    maxDoseG: 22,
    defaultRatio: 2,
    minRatio: 1.5,
    maxRatio: 3,
    tempC: '92 – 93°C',
    grindVi: 'Mịn Espresso (Fine · tơi không vón cục)',
    grindEn: 'Fine Espresso (fluffy, clump-free)',
    recommendedBeanVi: 'ROAR Espresso Bar Blend (Robusta Fine + Arabica Đà Lạt)',
    recommendedBeanEn: 'ROAR Espresso Bar Blend (Fine Robusta + Da Lat Arabica)',
    steps: [
      {
        id: 'esp-pre',
        titleVi: 'Pre-Infusion thấm bánh cà phê',
        titleEn: 'Pre-Infusion',
        durationSec: 7,
        waterFraction: 0.15,
        instructionVi: 'Áp suất thấp làm ướt toàn bộ puck cà phê, hạn chế channeling trước khi lên 9 bar.',
        instructionEn: 'Low-pressure soak saturates the coffee puck evenly to prevent channeling.',
        voicePromptVi: 'Bắt đầu chiết xuất Espresso. Giai đoạn thấm bánh 7 giây.',
        voicePromptEn: 'Starting Espresso extraction. Pre-infusion for 7 seconds.',
      },
      {
        id: 'esp-extract',
        titleVi: 'Chiết xuất áp suất 9 Bar',
        titleEn: '9-Bar Extraction',
        durationSec: 21,
        waterFraction: 1,
        instructionVi: 'Quan sát dòng chảy mật ong vằn hổ (tiger striping). Dừng bơm ngay khi đạt đúng sản lượng gam đích.',
        instructionEn: 'Watch for syrupy tiger-striped flow and cut the shot cleanly at target yield weight.',
        voicePromptVi: 'Áp suất 9 bar đang chiết xuất. Theo dõi cân tiểu ly để dừng đúng định lượng.',
        voicePromptEn: 'Full 9-bar extraction. Watch your scale to stop cleanly at target yield.',
      },
    ],
  },
  {
    key: 'coldbrew',
    nameVi: 'Cold Brew Ủ Lạnh (Bản Demo 3 Bước)',
    nameEn: 'Cold Brew Steep Guide',
    subtitleVi: 'Êm dịu, ít axit, hương chocolate & trái cây chín cực cuốn',
    subtitleEn: 'Low acidity, silky chocolate & ripe fruit aromatics',
    defaultDoseG: 60,
    minDoseG: 30,
    maxDoseG: 150,
    defaultRatio: 10,
    minRatio: 6,
    maxRatio: 14,
    tempC: '4 – 8°C (Nước lọc lạnh)',
    grindVi: 'Rất thô (Extra Coarse · giống tiêu đập dập)',
    grindEn: 'Extra Coarse (like cracked pepper)',
    recommendedBeanVi: 'ROAR Cold Brew Reserve (Arabica + Fine Robusta Rang Vừa)',
    recommendedBeanEn: 'ROAR Cold Brew Reserve (Medium Roast Arabica + Fine Robusta)',
    steps: [
      {
        id: 'cb-wet',
        titleVi: 'Làm ướt bột thô & khuấy đều',
        titleEn: 'Saturate Coarse Grounds',
        durationSec: 60,
        waterFraction: 0.35,
        instructionVi: 'Rót 1/3 lượng nước lọc mát vào bình chứa cà phê thô, khuấy nhẹ trong 1 phút để không nổi váng khô.',
        instructionEn: 'Add one-third cool filtered water to coarse grounds and stir gently for 1 minute until fully wet.',
        voicePromptVi: 'Bước 1 pha Cold Brew: Rót một phần ba lượng nước lọc mát và khuấy nhẹ cho bột cà phê thấm đều.',
        voicePromptEn: 'Cold Brew Step 1: Saturate coarse grounds with one-third cool water and stir gently.',
      },
      {
        id: 'cb-topup',
        titleVi: 'Bổ sung đủ nước & đậy kín bình',
        titleEn: 'Top Up & Seal',
        durationSec: 45,
        waterFraction: 1,
        instructionVi: 'Rót hết lượng nước còn lại, đậy kín nắp để tránh ám mùi tủ lạnh, dán nhãn giờ bắt đầu ủ (14 – 16 tiếng).',
        instructionEn: 'Pour the remaining water, seal airtight to avoid fridge odors, and label the 14 to 16 hour steep time.',
        voicePromptVi: 'Bước 2: Rót đủ lượng nước còn lại, đậy kín bình và đưa vào ngăn mát ủ từ 14 đến 16 tiếng.',
        voicePromptEn: 'Step 2: Top up remaining water, seal airtight, and steep chilled for 14 to 16 hours.',
      },
    ],
  },
];

function playBrewCueChime(finalStep = false) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = finalStep ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.13;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // ignore before user gesture
  }
}

function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function GuidedBrewTimerPage() {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialMethodKey = useMemo<BrewMethodKey>(() => {
    const raw = (searchParams.get('method') || '').toLowerCase();
    if (raw === 'v60' || raw === 'espresso' || raw === 'coldbrew' || raw === 'phin') return raw;
    return 'phin';
  }, [searchParams]);

  const importedRecipe = useMemo(() => {
    const title = searchParams.get('recipeTitle')?.trim() || '';
    const author = searchParams.get('author')?.trim() || '';
    const temp = searchParams.get('temp')?.trim() || '';
    if (!title && !author) return null;
    return { title, author, temp };
  }, [searchParams]);

  const [methodKey, setMethodKey] = useState<BrewMethodKey>(initialMethodKey);
  const method = useMemo(
    () => BREW_METHODS.find((m) => m.key === methodKey) || BREW_METHODS[0],
    [methodKey]
  );

  const [doseG, setDoseG] = useState<number>(() => {
    const d = Number(searchParams.get('dose'));
    if (Number.isFinite(d) && d >= method.minDoseG && d <= method.maxDoseG) return Math.round(d);
    return method.defaultDoseG;
  });
  const [ratio, setRatio] = useState<number>(() => {
    const r = Number(searchParams.get('ratio'));
    if (Number.isFinite(r) && r >= method.minRatio && r <= method.maxRatio) return Number(r.toFixed(1));
    return method.defaultRatio;
  });

  const [stepIndex, setStepIndex] = useState(0);
  const [stepRemainingSec, setStepRemainingSec] = useState(method.steps[0].durationSec);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speaking, setSpeaking] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const totalWaterG = useMemo(() => Math.round(doseG * ratio), [doseG, ratio]);
  const totalBrewDurationSec = useMemo(
    () => method.steps.reduce((sum, st) => sum + st.durationSec, 0),
    [method]
  );

  const activeStep = method.steps[stepIndex] || method.steps[0];
  const stepTargetWaterG = Math.round(totalWaterG * activeStep.waterFraction);
  const prevFraction = stepIndex > 0 ? method.steps[stepIndex - 1].waterFraction : 0;
  const stepAddWaterG = Math.max(0, Math.round(totalWaterG * (activeStep.waterFraction - prevFraction)));

  const elapsedTotalSec = useMemo(() => {
    const prior = method.steps.slice(0, stepIndex).reduce((s, st) => s + st.durationSec, 0);
    const inCurrent = activeStep.durationSec - stepRemainingSec;
    return finished ? totalBrewDurationSec : Math.max(0, prior + inCurrent);
  }, [method.steps, stepIndex, activeStep.durationSec, stepRemainingSec, finished, totalBrewDurationSec]);

  const stopAudio = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakPrompt = useCallback(
    async (text: string) => {
      if (!voiceEnabled || !text.trim()) return;
      stopAudio();
      setSpeaking(true);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceId: 'kore_north',
            lang: 'auto',
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('audio')) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioElRef.current = audio;
          const cleanup = () => {
            setSpeaking(false);
            try {
              URL.revokeObjectURL(url);
            } catch {
              // ignore
            }
          };
          audio.onended = cleanup;
          audio.onerror = cleanup;
          await audio.play();
          return;
        }
      } catch {
        // fallback to Web Speech
      }

      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(text);
          const hasViDiacritics = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i.test(text);
          utter.lang = hasViDiacritics ? 'vi-VN' : 'en-US';
          const voices = window.speechSynthesis.getVoices() || [];
          const matched = voices.find((v) => v.lang.toLowerCase().startsWith(utter.lang.slice(0, 2)));
          if (matched) utter.voice = matched;
          utter.onend = () => setSpeaking(false);
          utter.onerror = () => setSpeaking(false);
          window.speechSynthesis.speak(utter);
          return;
        }
      } catch {
        // ignore
      }
      setSpeaking(false);
    },
    [voiceEnabled, stopAudio]
  );

  // Switch brew method resets parameters & timer cleanly
  const handleSelectMethod = (key: BrewMethodKey) => {
    stopAudio();
    const next = BREW_METHODS.find((m) => m.key === key) || BREW_METHODS[0];
    setMethodKey(key);
    setDoseG(next.defaultDoseG);
    setRatio(next.defaultRatio);
    setStepIndex(0);
    setStepRemainingSec(next.steps[0].durationSec);
    setRunning(false);
    setFinished(false);
  };

  const handleReset = () => {
    stopAudio();
    setStepIndex(0);
    setStepRemainingSec(method.steps[0].durationSec);
    setRunning(false);
    setFinished(false);
  };

  const handleStartPause = () => {
    if (finished) {
      handleReset();
      return;
    }
    if (!running) {
      playBrewCueChime(false);
      if (stepIndex === 0 && stepRemainingSec === method.steps[0].durationSec) {
        void speakPrompt(lang === 'en' ? activeStep.voicePromptEn : activeStep.voicePromptVi);
      }
      setRunning(true);
    } else {
      setRunning(false);
      stopAudio();
    }
  };

  const handleSkipStep = () => {
    if (stepIndex + 1 < method.steps.length) {
      const nextIdx = stepIndex + 1;
      const nextStep = method.steps[nextIdx];
      setStepIndex(nextIdx);
      setStepRemainingSec(nextStep.durationSec);
      playBrewCueChime(false);
      if (running) {
        void speakPrompt(lang === 'en' ? nextStep.voicePromptEn : nextStep.voicePromptVi);
      }
    } else {
      setRunning(false);
      setFinished(true);
      setStepRemainingSec(0);
      playBrewCueChime(true);
      showToast(t('Hoàn tất chiết xuất! Chúc bạn thưởng thức ly cà phê ROAR trọn vị.', 'Brew complete! Enjoy your cup of ROAR coffee.'));
    }
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setStepRemainingSec((prev) => {
        if (prev > 1) return prev - 1;
        // Advance to next step or finish
        if (stepIndex + 1 < method.steps.length) {
          const nextIdx = stepIndex + 1;
          const nextStep = method.steps[nextIdx];
          setStepIndex(nextIdx);
          playBrewCueChime(false);
          void speakPrompt(lang === 'en' ? nextStep.voicePromptEn : nextStep.voicePromptVi);
          return nextStep.durationSec;
        }
        setRunning(false);
        setFinished(true);
        playBrewCueChime(true);
        showToast(t('Hoàn tất chiết xuất! Chúc bạn thưởng thức ly cà phê ROAR.', 'Brew complete! Enjoy your ROAR coffee.'));
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, stepIndex, method.steps, lang, speakPrompt, showToast, t]);

  useEffect(() => () => stopAudio(), [stopAudio]);

  const progressPct = activeStep.durationSec > 0
    ? Math.min(100, Math.max(0, ((activeStep.durationSec - stepRemainingSec) / activeStep.durationSec) * 100))
    : 100;
  const ringRadius = 86;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            ROAR BREW LAB · {t('ĐỒNG HỒ PHA CHẾ TƯƠNG TÁC', 'GUIDED BREW TIMER')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
            {t('Đồng Hồ Pha Chế Cà Phê Có Giọng Đọc Hướng Dẫn', 'Interactive Guided Coffee Brew Timer')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
            {t(
              'Chọn phương pháp pha (Phin, V60, Espresso, Cold Brew), điều chỉnh gam cà phê và tỷ lệ nước — hệ thống tự tính từng mốc rót, phát chuông báo và đọc hướng dẫn Studio ở mỗi bước.',
              'Pick your brew method, dial in dose and ratio, and follow live pour targets with chime cues and optional Studio voice narration.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setVoiceEnabled((v) => !v);
            if (voiceEnabled) stopAudio();
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer self-start md:self-auto ${
            voiceEnabled
              ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] dark:border-[#C6A667]/40'
              : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/65 dark:text-white/65'
          }`}
        >
          {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          {voiceEnabled
            ? speaking
              ? t('Giọng Studio đang đọc...', 'Studio Voice speaking...')
              : t('Giọng đọc hướng dẫn: BẬT', 'Voice Guidance: ON')
            : t('Giọng đọc hướng dẫn: TẮT', 'Voice Guidance: OFF')}
        </button>
      </div>

      {importedRecipe && (
        <div className="rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#00552B]/8 dark:bg-[#00552B]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#1A1F1C] dark:text-[#F4F1EA]">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
              {t('Đang nạp công thức cộng đồng:', 'Loaded Community Recipe:')}
            </span>{' '}
            <strong>{importedRecipe.title}</strong>
            {importedRecipe.author ? ` · ${t('Tác giả', 'By')} ${importedRecipe.author}` : ''}
            {importedRecipe.temp ? ` · ${importedRecipe.temp}` : ''}
          </div>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
          >
            {t('Đóng nhãn công thức', 'Clear Recipe Tag')}
          </button>
        </div>
      )}

      {/* Method Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {BREW_METHODS.map((m) => {
          const active = m.key === methodKey;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => handleSelectMethod(m.key)}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                active
                  ? 'bg-[#00552B] text-white border-[#00552B] shadow-md'
                  : 'bg-white dark:bg-[#141E19] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
              }`}
            >
              <p className="text-sm font-bold">{t(m.nameVi, m.nameEn)}</p>
              <p className={`text-[11px] leading-snug ${active ? 'text-white/80' : 'text-[#202020]/60 dark:text-white/60'}`}>
                {t(m.subtitleVi, m.subtitleEn)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Split: Left Timer Ring + Controls, Right Dose Calculator & Step Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Countdown Ring & Active Step Instruction */}
        <div className="lg:col-span-6 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 sm:p-8 flex flex-col items-center text-center space-y-6">
          <div className="relative w-52 h-52 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
              <circle
                cx="100"
                cy="100"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                className="text-[#202020]/10 dark:text-white/10"
              />
              <circle
                cx="100"
                cy="100"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={finished ? 0 : ringOffset}
                className="text-[#00552B] dark:text-[#C6A667] transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/55 dark:text-white/55">
                {finished
                  ? t('Hoàn tất', 'Done')
                  : `${t('Bước', 'Step')} ${stepIndex + 1}/${method.steps.length}`}
              </span>
              <span className="text-4xl font-mono font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA] mt-1">
                {fmtClock(stepRemainingSec)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] mt-1">
                {t('Tổng:', 'Total:')} {fmtClock(elapsedTotalSec)} / {fmtClock(totalBrewDurationSec)}
              </span>
            </div>
          </div>

          <div className="space-y-2 max-w-md">
            <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              {finished ? t('Ly cà phê đã sẵn sàng thưởng thức!', 'Your brew is ready!') : t(activeStep.titleVi, activeStep.titleEn)}
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F4F1EA]/75 leading-relaxed">
              {t(activeStep.instructionVi, activeStep.instructionEn)}
            </p>
            {!finished && (
              <div className="inline-flex flex-wrap items-center justify-center gap-3 pt-1 text-xs font-mono tabular-nums">
                <span className="px-3 py-1 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-bold">
                  {stepAddWaterG > 0
                    ? t(`Rót thêm +${stepAddWaterG}g nước`, `Pour +${stepAddWaterG}g water`)
                    : t('Giữ yên chờ chiết xuất', 'Hold & extract')}
                </span>
                <span className="px-3 py-1 rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] text-[#1A1F1C] dark:text-[#F4F1EA] font-semibold">
                  {t(`Mốc cân: ${stepTargetWaterG}g / ${totalWaterG}g`, `Scale target: ${stepTargetWaterG}g / ${totalWaterG}g`)}
                </span>
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleStartPause}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold cursor-pointer shadow-sm"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {finished
                ? t('Pha Lại Từ Đầu', 'Brew Again')
                : running
                ? t('Tạm Dừng', 'Pause')
                : t('Bắt Đầu Pha', 'Start Brew')}
            </button>
            <button
              type="button"
              onClick={handleSkipStep}
              disabled={finished}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] disabled:opacity-40 text-xs font-semibold cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              {t('Bước tiếp', 'Next step')}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {t('Đặt lại', 'Reset')}
            </button>
          </div>
        </div>

        {/* Right: Dynamic Recipe Calculator + Step Roadmap */}
        <div className="lg:col-span-6 space-y-5">
          {/* Dose & Ratio Calculator */}
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Tùy Chỉnh Định Lượng & Tỷ Lệ Pha', 'Dose & Ratio Calculator')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#202020]/70 dark:text-white/70">{t('Lượng cà phê', 'Coffee Dose')}</span>
                  <strong className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">{doseG} g</strong>
                </div>
                <input
                  type="range"
                  min={method.minDoseG}
                  max={method.maxDoseG}
                  step={1}
                  value={doseG}
                  onChange={(e) => setDoseG(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#202020]/70 dark:text-white/70">{t('Tỷ lệ nước', 'Brew Ratio')}</span>
                  <strong className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">1 : {ratio}</strong>
                </div>
                <input
                  type="range"
                  min={method.minRatio}
                  max={method.maxRatio}
                  step={0.5}
                  value={ratio}
                  onChange={(e) => setRatio(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
              <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                <p className="text-[#202020]/55 dark:text-white/55 flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Tổng nước', 'Total Water')}
                </p>
                <p className="text-base font-mono font-bold tabular-nums mt-0.5">{totalWaterG} g</p>
              </div>
              <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                <p className="text-[#202020]/55 dark:text-white/55 flex items-center gap-1">
                  <Thermometer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Nhiệt độ', 'Water Temp')}
                </p>
                <p className="text-sm font-bold mt-1">{method.tempC}</p>
              </div>
              <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                <p className="text-[#202020]/55 dark:text-white/55 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Cỡ xay', 'Grind Size')}
                </p>
                <p className="text-[11px] font-semibold mt-1 leading-tight">{t(method.grindVi, method.grindEn)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
              <span className="text-[#202020]/70 dark:text-white/70 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                {t('Gợi ý hạt:', 'Bean match:')} <strong>{t(method.recommendedBeanVi, method.recommendedBeanEn)}</strong>
              </span>
              <Link
                to={localePath('/shop')}
                className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                {t('Chọn mua hạt rang mới →', 'Shop freshly roasted beans →')}
              </Link>
            </div>
          </div>

          {/* Step-by-Step Pour Schedule */}
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              {t('Lộ Trình Chiết Xuất Từng Giai Đoạn', 'Extraction Step Timeline')}
            </h3>
            <div className="space-y-2">
              {method.steps.map((st, idx) => {
                const isCurrent = idx === stepIndex && !finished;
                const isDone = idx < stepIndex || finished;
                const targetG = Math.round(totalWaterG * st.waterFraction);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setStepIndex(idx);
                      setStepRemainingSec(st.durationSec);
                      setFinished(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isCurrent
                        ? 'border-[#00552B] bg-[#00552B]/8 dark:bg-[#00552B]/20'
                        : isDone
                        ? 'border-[#202020]/10 dark:border-white/10 opacity-70'
                        : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/35'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                        {idx + 1}. {t(st.titleVi, st.titleEn)}
                      </p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                        {t(st.instructionVi, st.instructionEn)}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs shrink-0 tabular-nums">
                      <p className="font-bold text-[#00552B] dark:text-[#C6A667]">{fmtClock(st.durationSec)}</p>
                      <p className="text-[11px] text-[#202020]/60 dark:text-white/60">→ {targetG}g</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
