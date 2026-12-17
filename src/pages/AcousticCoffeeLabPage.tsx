import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AudioWaveform,
  Download,
  Flame,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type LabMode = 'roaster' | 'barista';

interface AcousticEvent {
  id: string;
  timeSec: number;
  label: string;
  detail: string;
}

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function AcousticCoffeeLabPage() {
  const { lang, localePath } = useI18n();
  const { showToast } = useStore();
  const isVi = lang === 'vi';

  const [mode, setMode] = useState<LabMode>('roaster');
  const [sourceState, setSourceState] = useState<'idle' | 'mic' | 'test_tone'>('idle');
  const [micError, setMicError] = useState('');
  const [sensitivity, setSensitivity] = useState<number>(62); // 0..100

  // Live acoustic telemetry
  const [rmsDb, setRmsDb] = useState<number>(-60);
  const [centroidHz, setCentroidHz] = useState<number>(0);
  const [crackEnergy, setCrackEnergy] = useState<number>(0);
  const [popCount, setPopCount] = useState<number>(0);
  const [popsPerMin, setPopsPerMin] = useState<number>(0);

  // Roast stopwatch & DTR%
  const [roastRunning, setRoastRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [fcStartSec, setFcStartSec] = useState<number | null>(null);
  const [scStartSec, setScStartSec] = useState<number | null>(null);
  const [dropSec, setDropSec] = useState<number | null>(null);
  const [events, setEvents] = useState<AcousticEvent[]>([]);

  // Web Audio refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const testTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastPopMsRef = useRef<number>(0);
  const popTimestampsRef = useRef<number[]>([]);
  const sensitivityRef = useRef<number>(sensitivity);
  const elapsedRef = useRef<number>(elapsedSec);
  const fcRef = useRef<number | null>(fcStartSec);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    fcRef.current = fcStartSec;
  }, [fcStartSec]);

  // Stopwatch ticker
  useEffect(() => {
    if (!roastRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [roastRunning]);

  const stopAudioEngine = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (testTimerRef.current !== null) {
      window.clearInterval(testTimerRef.current);
      testTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setSourceState('idle');
    setRmsDb(-60);
    setCentroidHz(0);
    setCrackEnergy(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioEngine();
    };
  }, [stopAudioEngine]);

  const startRenderLoop = useCallback((analyser: AnalyserNode, sampleRate: number) => {
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);
    const nyquist = sampleRate / 2;
    const binHz = nyquist / analyser.frequencyBinCount;

    const render = () => {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      // Compute RMS dB
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        const v = (timeData[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const db = Math.max(-60, Math.round(20 * Math.log10(Math.max(rms, 0.001))));

      // Spectral Centroid & Crack Band Energy (2200Hz – 6500Hz)
      let weightedFreq = 0;
      let totalMag = 0;
      let crackSum = 0;
      let crackBins = 0;

      for (let i = 1; i < freqData.length; i++) {
        const mag = freqData[i];
        const hz = i * binHz;
        weightedFreq += hz * mag;
        totalMag += mag;
        if (hz >= 2200 && hz <= 6500) {
          crackSum += mag;
          crackBins++;
        }
      }

      const centroid = totalMag > 10 ? Math.round(weightedFreq / totalMag) : 0;
      const crackAvg = crackBins > 0 ? Math.round((crackSum / (crackBins * 255)) * 100) : 0;

      setRmsDb(db);
      setCentroidHz(centroid);
      setCrackEnergy(crackAvg);

      // First Crack Transient Pop Detection
      const thresholdPct = Math.max(12, 100 - sensitivityRef.current);
      const now = performance.now();
      if (crackAvg >= thresholdPct && now - lastPopMsRef.current > 220) {
        lastPopMsRef.current = now;
        popTimestampsRef.current = [...popTimestampsRef.current.filter((t) => now - t <= 60000), now];
        setPopCount((c) => c + 1);
        setPopsPerMin(popTimestampsRef.current.length);

        // Auto-suggest First Crack when >= 4 pops detected within 10s while timer running
        const recent10s = popTimestampsRef.current.filter((t) => now - t <= 10000);
        if (recent10s.length >= 4 && fcRef.current === null && elapsedRef.current > 0) {
          const markSec = elapsedRef.current;
          fcRef.current = markSec;
          setFcStartSec(markSec);
          setEvents((prev) => [
            {
              id: `fc-auto-${now}`,
              timeSec: markSec,
              label: 'First Crack (Auto-Detected)',
              detail: `${recent10s.length} pops/10s · ${centroid} Hz`,
            },
            ...prev,
          ]);
        }
      } else {
        // Decay rolling pops/min display cleanly
        const rolling = popTimestampsRef.current.filter((t) => now - t <= 60000);
        if (rolling.length !== popTimestampsRef.current.length) {
          popTimestampsRef.current = rolling;
          setPopsPerMin(rolling.length);
        }
      }

      // Draw Spectrum Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#0E1914';
          ctx.fillRect(0, 0, w, h);

          // Highlight target sweet-spot frequency band
          const maxDisplayHz = 8000;
          const xStart = ((mode === 'roaster' ? 2200 : 1800) / maxDisplayHz) * w;
          const xEnd = ((mode === 'roaster' ? 6500 : 4200) / maxDisplayHz) * w;
          ctx.fillStyle = 'rgba(198, 166, 103, 0.14)';
          ctx.fillRect(xStart, 0, xEnd - xStart, h);

          // Draw frequency bars up to 8kHz
          const maxBin = Math.min(freqData.length - 1, Math.floor(maxDisplayHz / binHz));
          const barCount = 64;
          const step = Math.max(1, Math.floor(maxBin / barCount));
          const barW = w / barCount;

          for (let b = 0; b < barCount; b++) {
            const idx = b * step;
            const val = freqData[idx] / 255;
            const barH = Math.max(2, val * (h - 24));
            const hz = idx * binHz;
            const inSweetSpot =
              mode === 'roaster' ? hz >= 2200 && hz <= 6500 : hz >= 1800 && hz <= 4200;
            ctx.fillStyle = inSweetSpot ? '#C6A667' : '#2E8B57';
            ctx.fillRect(b * barW + 1, h - barH - 18, Math.max(2, barW - 2), barH);
          }

          // Frequency axis labels
          ctx.fillStyle = '#8FA69A';
          ctx.font = '11px monospace';
          ['0kHz', '2kHz', '4kHz', '6kHz', '8kHz'].forEach((lbl, idx) => {
            const x = (idx / 4) * (w - 32) + 4;
            ctx.fillText(lbl, x, h - 4);
          });
        }
      }

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
  }, [mode]);

  const startMicrophone = async () => {
    stopAudioEngine();
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.65;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      streamRef.current = stream;
      setSourceState('mic');
      startRenderLoop(analyser, ctx.sampleRate);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể truy cập Microphone. Hãy cấp quyền Mic trên trình duyệt hoặc dùng Chế Độ Tín Hiệu Kiểm Thử.'
            : 'Microphone access denied. Enable mic permissions or try Test-Tone Calibration Mode.'
      );
    }
  };

  // Real Web Audio test-tone / synthetic crack & steam generator routed through the exact AnalyserNode (explicitly labeled calibration mode)
  const startTestToneCalibration = () => {
    stopAudioEngine();
    setMicError('');
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.6;

      // Quiet monitor gain so it doesn't startle the user while feeding full signal to analyser
      const monitorGain = ctx.createGain();
      monitorGain.gain.value = 0.04;
      analyser.connect(monitorGain);
      monitorGain.connect(ctx.destination);

      const triggerSyntheticBurst = () => {
        if (!audioCtxRef.current) return;
        const now = ctx.currentTime;
        const bufferSize = Math.floor(ctx.sampleRate * (mode === 'roaster' ? 0.08 : 0.45));
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const out = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = mode === 'roaster' ? Math.exp(-i / (bufferSize * 0.25)) : 1;
          out[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = mode === 'roaster' ? 3400 + Math.random() * 1400 : 2600 + Math.random() * 800;
        filter.Q.value = mode === 'roaster' ? 2.2 : 1.4;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + (mode === 'roaster' ? 0.08 : 0.45));

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(analyser);
        noise.start(now);
      };

      triggerSyntheticBurst();
      testTimerRef.current = window.setInterval(triggerSyntheticBurst, mode === 'roaster' ? 950 : 420);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setSourceState('test_tone');
      startRenderLoop(analyser, ctx.sampleRate);
    } catch {
      showToast(isVi ? 'Trình duyệt chưa hỗ trợ Web Audio.' : 'Web Audio API unavailable.');
    }
  };

  // DTR% Computation
  const dtrPct = useMemo(() => {
    if (fcStartSec === null) return 0;
    const total = dropSec ?? elapsedSec;
    if (total <= fcStartSec || total <= 0) return 0;
    return Number((((total - fcStartSec) / total) * 100).toFixed(1));
  }, [fcStartSec, dropSec, elapsedSec]);

  const microfoamZone = useMemo(() => {
    if (sourceState === 'idle' || rmsDb < -48) {
      return {
        labelVi: 'Đang chờ tín hiệu hơi đánh sữa...',
        labelEn: 'Waiting for steam wand signal...',
        tone: 'text-[#61756B] dark:text-[#96ACA1]',
      };
    }
    if (centroidHz < 1600) {
      return {
        labelVi: 'Bọt lớn ục ục (< 1.6 kHz) — Nâng nhẹ đầu vòi gần mặt sữa hơn',
        labelEn: 'Coarse bubbling (< 1.6 kHz) — Keep tip closer to surface',
        tone: 'text-amber-700 dark:text-amber-300',
      };
    }
    if (centroidHz <= 4200) {
      return {
        labelVi: 'VÙNG CHUẨN "XÉ GIẤY" (1.8 – 4.2 kHz) — Microfoam mịn lụa lý tưởng!',
        labelEn: 'IDEAL "PAPER-TEARING" ZONE (1.8 – 4.2 kHz) — Silky microfoam!',
        tone: 'text-[#00552B] dark:text-[#57D192]',
      };
    }
    return {
      labelVi: 'Tiếng rít chói (> 4.2 kHz) — Giảm góc nghiêng hoặc kiểm tra nhiệt > 65°C',
      labelEn: 'High screeching (> 4.2 kHz) — Adjust wand angle or check temp > 65°C',
      tone: 'text-red-700 dark:text-red-300',
    };
  }, [sourceState, rmsDb, centroidHz]);

  const handleMarkEvent = (kind: 'fc' | 'sc' | 'drop') => {
    const t = elapsedSec;
    if (kind === 'fc') {
      setFcStartSec(t);
      setEvents((prev) => [
        { id: `fc-${Date.now()}`, timeSec: t, label: 'First Crack (Manual)', detail: `Pops: ${popCount}` },
        ...prev,
      ]);
    } else if (kind === 'sc') {
      setScStartSec(t);
      setEvents((prev) => [
        { id: `sc-${Date.now()}`, timeSec: t, label: 'Second Crack', detail: `DTR: ${dtrPct}%` },
        ...prev,
      ]);
    } else {
      setDropSec(t);
      setRoastRunning(false);
      setEvents((prev) => [
        { id: `drop-${Date.now()}`, timeSec: t, label: 'Roast Drop', detail: `Final DTR: ${dtrPct}%` },
        ...prev,
      ]);
    }
  };

  const handleResetSession = () => {
    setRoastRunning(false);
    setElapsedSec(0);
    setFcStartSec(null);
    setScStartSec(null);
    setDropSec(null);
    setPopCount(0);
    setPopsPerMin(0);
    popTimestampsRef.current = [];
    setEvents([]);
  };

  const handleExportCsv = () => {
    const header = 'Time(mm:ss),Time(sec),Event,Detail\n';
    const rows = [...events]
      .reverse()
      .map((e) => `${formatClock(e.timeSec)},${e.timeSec},"${e.label}","${e.detail}"`)
      .join('\n');
    const summary = `\nSummary,Total:${formatClock(dropSec ?? elapsedSec)},DTR:${dtrPct}%,Pops:${popCount}`;
    const blob = new Blob([header + rows + summary], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-acoustic-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] pb-16">
      {/* Header */}
      <div className="border-b border-[#E4DDD0] dark:border-[#243830] bg-white/90 dark:bg-[#131F1A]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
              ROAR ACOUSTIC LAB · WEB AUDIO FFT ANALYZER
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-[#00552B] dark:text-[#E7F4EC]">
              {isVi ? 'Phòng Lab Phân Tích Âm Thanh Rang & Đánh Sữa' : 'Acoustic Coffee Lab (Roast & Microfoam)'}
            </h1>
            <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1 max-w-2xl">
              {isVi
                ? 'Phân tích phổ tần số trực tiếp qua Microphone thiết bị: đếm tiếng nổ First Crack tính DTR% cho Thợ Rang và đo dải tần "xé giấy" đánh sữa cho Barista.'
                : 'Real-time microphone FFT spectrum analysis: count First Crack pops with live DTR% for roasters and verify paper-tearing microfoam pitch for baristas.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('roaster');
                if (sourceState === 'test_tone') stopAudioEngine();
              }}
              className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap border ${
                mode === 'roaster'
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'border-[#D4CBB9] dark:border-[#2C4238] hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26]'
              }`}
            >
              <Flame className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              {isVi ? 'Thợ Rang (First Crack)' : 'Roaster (First Crack)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('barista');
                if (sourceState === 'test_tone') stopAudioEngine();
              }}
              className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap border ${
                mode === 'barista'
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'border-[#D4CBB9] dark:border-[#2C4238] hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26]'
              }`}
            >
              <AudioWaveform className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              {isVi ? 'Barista (Đánh Sữa)' : 'Barista (Microfoam)'}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Spectrum & Telemetry Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Audio Input Controls + Live Canvas */}
          <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {sourceState !== 'mic' ? (
                  <button
                    type="button"
                    onClick={startMicrophone}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
                  >
                    <Mic className="w-4 h-4" />
                    {isVi ? 'Bật Microphone Thực Tế' : 'Start Live Microphone'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopAudioEngine}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold whitespace-nowrap"
                  >
                    <MicOff className="w-4 h-4" />
                    {isVi ? 'Dừng Microphone' : 'Stop Microphone'}
                  </button>
                )}

                {sourceState !== 'test_tone' ? (
                  <button
                    type="button"
                    onClick={startTestToneCalibration}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-xs font-semibold hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26] whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4 text-[#C6A667]" />
                    {isVi ? 'Chế độ tín hiệu kiểm thử (Test-Tone)' : 'Test-Tone Calibration'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopAudioEngine}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-amber-500 text-amber-700 dark:text-amber-300 text-xs font-semibold whitespace-nowrap"
                  >
                    <Square className="w-3.5 h-3.5" />
                    {isVi ? 'Tắt tín hiệu kiểm thử' : 'Stop Test-Tone'}
                  </button>
                )}
              </div>

              <div className="text-xs font-mono text-[#61756B] dark:text-[#96ACA1]">
                {sourceState === 'mic'
                  ? isVi ? 'NGUỒN: MICROPHONE TRỰC TIẾP' : 'SOURCE: LIVE MIC'
                  : sourceState === 'test_tone'
                    ? isVi ? 'NGUỒN: TÍN HIỆU KIỂM THỬ WEB AUDIO' : 'SOURCE: CALIBRATION SYNTH'
                    : isVi ? 'NGUỒN: ĐANG CHỜ' : 'SOURCE: STANDBY'}
              </div>
            </div>

            {micError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                {micError}
              </div>
            )}

            {/* 60fps Canvas FFT Oscilloscope */}
            <div className="rounded-xl overflow-hidden border border-[#243830] bg-[#0E1914]">
              <canvas ref={canvasRef} width={760} height={240} className="w-full h-56 sm:h-64 block" />
            </div>

            {/* Real-time KPI Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">
                  {isVi ? 'Mức âm lượng' : 'Input Level'}
                </div>
                <div className="text-xl font-extrabold tabular-nums mt-0.5">{rmsDb} dB</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">
                  {isVi ? 'Tần số trọng tâm' : 'Spectral Centroid'}
                </div>
                <div className="text-xl font-extrabold tabular-nums mt-0.5 text-[#00552B] dark:text-[#C6A667]">
                  {centroidHz} Hz
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">
                  {mode === 'roaster' ? (isVi ? 'Năng lượng dải nổ' : 'Crack Band Energy') : (isVi ? 'Dải tần chuẩn' : 'Sweet Spot')}
                </div>
                <div className="text-xl font-extrabold tabular-nums mt-0.5">
                  {mode === 'roaster' ? `${crackEnergy}%` : '1.8–4.2 kHz'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">
                  {mode === 'roaster' ? (isVi ? 'Tốc độ nổ' : 'Crack Rate') : (isVi ? 'Tổng tiếng nổ' : 'Transient Count')}
                </div>
                <div className="text-xl font-extrabold tabular-nums mt-0.5">
                  {mode === 'roaster' ? `${popsPerMin}/min` : popCount}
                </div>
              </div>
            </div>

            {/* Sensitivity Slider */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFEAE0] dark:border-[#243830]">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Sliders className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {isVi ? 'Độ nhạy phát hiện tiếng nổ (First Crack Sensitivity)' : 'Crack Detection Sensitivity'}
              </div>
              <div className="flex items-center gap-3 w-full sm:w-64">
                <input
                  type="range"
                  min={20}
                  max={90}
                  value={sensitivity}
                  onChange={(e) => setSensitivity(Number(e.target.value))}
                  className="flex-1 accent-[#00552B]"
                />
                <span className="text-xs font-mono font-bold tabular-nums w-10 text-right">{sensitivity}%</span>
              </div>
            </div>
          </div>

          {/* Mode-Specific Interactive Feedback Panel */}
          {mode === 'barista' ? (
            <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                <Activity className="w-4 h-4" />
                {isVi ? 'CHẨN ĐOÁN ÂM THANH ĐÁNH SỮA MICROFOAM' : 'LIVE MICROFOAM PITCH DIAGNOSTICS'}
              </div>
              <div className={`text-lg sm:text-xl font-bold ${microfoamZone.tone}`}>
                {isVi ? microfoamZone.labelVi : microfoamZone.labelEn}
              </div>

              {/* Visual Pitch Gauge Bar (0Hz -> 6000Hz) */}
              <div className="space-y-1.5">
                <div className="h-4 rounded-full overflow-hidden flex bg-[#EFEAE0] dark:bg-[#1D2D26] relative">
                  <div className="w-[27%] bg-amber-400/60" title="<1.6kHz" />
                  <div className="w-[43%] bg-[#00552B]/80" title="1.8–4.2kHz Sweet Spot" />
                  <div className="w-[30%] bg-red-500/60" title=">4.2kHz" />
                  <div
                    className="absolute top-0 bottom-0 w-1.5 bg-white border border-black transition-all duration-100"
                    style={{ left: `${Math.min(98, Math.max(1, (centroidHz / 6000) * 100))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-[#61756B] dark:text-[#96ACA1]">
                  <span>0 Hz (Bọt thô)</span>
                  <span className="font-bold text-[#00552B] dark:text-[#C6A667]">1.8–4.2 kHz (Xé giấy chuẩn)</span>
                  <span>6.0 kHz (Rít)</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                    {isVi ? 'BẤM GIỜ MẺ RANG & TÍNH DTR% TỰ ĐỘNG' : 'ROAST TIMER & LIVE DTR% GAUGE'}
                  </div>
                  <div className="text-3xl font-extrabold font-mono tabular-nums mt-1 text-[#00552B] dark:text-[#E7F4EC]">
                    {formatClock(elapsedSec)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRoastRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {roastRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {roastRunning ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Bắt đầu rang' : 'Start Roast'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkEvent('fc')}
                    className="px-3 py-2 rounded-xl border border-[#C6A667] text-xs font-semibold hover:bg-[#C6A667]/15 whitespace-nowrap"
                  >
                    {isVi ? 'Đánh dấu First Crack' : 'Mark 1st Crack'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkEvent('sc')}
                    className="px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-xs font-semibold hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26] whitespace-nowrap"
                  >
                    {isVi ? 'Second Crack' : '2nd Crack'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkEvent('drop')}
                    className="px-3 py-2 rounded-xl bg-[#8F6E2E] hover:bg-[#745822] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {isVi ? 'Xả Hạt (Drop)' : 'Drop Beans'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetSession}
                    className="p-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26]"
                    aria-label="Reset"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* DTR% Metrics */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26] tabular-nums">
                  <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">First Crack</div>
                  <div className="text-lg font-bold mt-0.5">
                    {fcStartSec !== null ? formatClock(fcStartSec) : '—'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26] tabular-nums">
                  <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">Second Crack</div>
                  <div className="text-lg font-bold mt-0.5">
                    {scStartSec !== null ? formatClock(scStartSec) : '—'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 tabular-nums">
                  <div className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                    DTR% ({isVi ? 'Mục tiêu 15–25%' : 'Target 15–25%'})
                  </div>
                  <div className="text-lg font-extrabold mt-0.5 text-[#00552B] dark:text-[#E5C98B]">
                    {dtrPct}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Acoustic Event Log + Export + Academy Link */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold">
                {isVi ? 'Nhật Ký Mốc Âm Thanh' : 'Acoustic Event Log'}
              </h3>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={events.length === 0 && elapsedSec === 0}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] disabled:opacity-40 hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
            {events.length === 0 ? (
              <p className="text-xs text-[#61756B] dark:text-[#96ACA1] py-4 leading-relaxed">
                {isVi
                  ? 'Bật Microphone (hoặc Test-Tone) và nhấn "Bắt đầu rang" để tự động ghi nhận thời điểm First Crack và xuất bảng CSV.'
                  : 'Enable Mic (or Test-Tone) and press Start Roast to auto-log First Crack milestones and export CSV.'}
              </p>
            ) : (
              <div className="divide-y divide-[#EFEAE0] dark:divide-[#243830] max-h-64 overflow-y-auto">
                {events.map((ev) => (
                  <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold">{ev.label}</div>
                      <div className="text-[#61756B] dark:text-[#96ACA1] text-[11px]">{ev.detail}</div>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {formatClock(ev.timeSec)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-[#00552B] text-white space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E5C98B]">
              <Sparkles className="w-4 h-4" />
              {isVi ? 'KẾT NỐI HỌC VIỆN & XƯỞNG RANG' : 'ROAR ACADEMY & ROAST LAB'}
            </div>
            <p className="text-xs text-white/85 leading-relaxed">
              {isVi
                ? 'Học sâu cách kiểm soát DTR% và kỹ thuật đánh sữa Microfoam để nhận Chứng Chỉ Điện Tử ROAR Academy.'
                : 'Deepen your DTR% roasting curves and microfoam mastery to earn your ROAR Academy Certificate.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to={localePath('/academy')}
                className="px-3.5 py-2 rounded-lg bg-white text-[#00552B] text-xs font-bold hover:bg-[#F4EFE6]"
              >
                {isVi ? 'Vào Học Viện ROAR' : 'Open Academy'}
              </Link>
              <Link
                to={localePath('/phong-rang-ao')}
                className="px-3.5 py-2 rounded-lg border border-white/30 text-white text-xs font-semibold hover:bg-white/10"
              >
                {isVi ? 'Phòng Rang Ảo' : 'Virtual Roast Lab'}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
