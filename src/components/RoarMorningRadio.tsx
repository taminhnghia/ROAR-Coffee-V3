import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  Coffee,
  Headphones,
  Loader2,
  Moon,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchJournalWithFallback } from '../lib/staticFallback';

type AmbientScene = 'off' | 'rain' | 'cafe' | 'lofi';
type RadioLangMode = 'auto' | 'vi' | 'en';

interface RadioSegment {
  id: string;
  tagVi: string;
  tagEn: string;
  titleVi: string;
  titleEn: string;
  scriptVi: string;
  scriptEn: string;
  durationLabel: string;
}

const STUDIO_VOICES = [
  { id: 'kore_north', labelVi: 'Nữ Miền Bắc (Biên tập viên)', labelEn: 'Northern Female (Anchor)' },
  { id: 'zephyr_south', labelVi: 'Nữ Miền Nam (Ấm áp)', labelEn: 'Southern Female (Warm)' },
  { id: 'charon_warm', labelVi: 'Nam Miền Bắc (Trầm ấm)', labelEn: 'Northern Male (Deep)' },
  { id: 'charon_south', labelVi: 'Nam Miền Nam (Gần gũi)', labelEn: 'Southern Male (Friendly)' },
  { id: 'puck_bright', labelVi: 'Nữ Trẻ Trung (Năng động)', labelEn: 'Bright Upbeat Host' },
  { id: 'fenrir_deep', labelVi: 'Nam Reserve (Sang trọng)', labelEn: 'Reserve Deep Host' },
] as const;

const AMBIENT_SCENES: Array<{ id: AmbientScene; labelVi: string; labelEn: string }> = [
  { id: 'rain', labelVi: 'Mưa Đà Lạt', labelEn: 'Da Lat Rain' },
  { id: 'cafe', labelVi: 'Quán Quen Sáng', labelEn: 'Morning Café' },
  { id: 'lofi', labelVi: 'Lo-Fi Phòng Rang', labelEn: 'Roastery Lo-Fi' },
  { id: 'off', labelVi: 'Tắt nhạc nền', labelEn: 'Ambient Off' },
];

const DEFAULT_SEGMENTS: RadioSegment[] = [
  {
    id: 'market-pulse',
    tagVi: 'THỊ TRƯỜNG SÁNG',
    tagEn: 'MARKET BRIEF',
    titleVi: 'Điểm tin giá cà phê Tây Nguyên & Nhịp phòng rang hôm nay',
    titleEn: 'Central Highlands Coffee Market & Roastery Morning Brief',
    scriptVi:
      'Chào buổi sáng cùng ROAR Coffee Radio. Hôm nay vùng nguyên liệu Đắk Lắk và Lâm Đồng duy trì nguồn hạt chín cây tuyển chọn, với các mẻ rang mới ra lò cho gu Phin truyền thống và Espresso chuẩn 9 Bar. Chúc bạn một ngày mới tỉnh táo và hiệu suất cao.',
    scriptEn:
      'Good morning and welcome to ROAR Coffee Radio. Fresh highland lots from Dak Lak and Cau Dat are resting in our roastery today, bringing balanced dark cocoa body for Phin and crisp citrus clarity for Espresso and V60. Have an energized, focused morning.',
    durationLabel: '~25s',
  },
  {
    id: 'barista-tip',
    tagVi: 'BÍ QUYẾT PHA CHẾ',
    tagEn: 'BARISTA TIP',
    titleVi: 'Vì sao tráng nóng Phin & chờ 45 giây Bloom quyết định 50% độ ngọt?',
    titleEn: 'Why Preheating & a 45-Second Bloom Unlock Half Your Cup Sweetness',
    scriptVi:
      'Mẹo nhỏ buổi sáng từ phòng thử nếm ROAR: trước khi pha Phin hay V60, hãy tráng qua nước nóng để giữ nhiệt ổn định quanh 92 độ C. Rót 30 ml nước đầu tiên và chờ đúng 45 giây để hạt xả khí CO2. Bước ủ nở này giúp nước thẩm thấu đều, giảm hẳn vị chua gắt và kéo trọn hậu ngọt caramel.',
    scriptEn:
      'Today’s quick dial-in tip from the ROAR tasting lab: preheat your brewer so brew temperature holds steady near 92 degrees Celsius. Pour 30 milliliters first and wait a full 45 seconds for fresh CO2 degassing. That calm bloom prevents channeling and unlocks clean caramel sweetness.',
    durationLabel: '~28s',
  },
  {
    id: 'wellness-rhythm',
    tagVi: 'NHỊP SINH HỌC',
    tagEn: 'CAFFEINE SCIENCE',
    titleVi: 'Khung giờ vàng thưởng thức ly cà phê đầu tiên trong ngày',
    titleEn: 'The Science-Backed Golden Window for Your First Coffee',
    scriptVi:
      'Khoa học nhịp sinh học cho thấy nồng độ Cortisol tự nhiên đạt đỉnh trong 45 phút đầu sau khi thức dậy. Uống một ly nước lọc ấm trước, rồi thưởng thức ly cà phê ROAR nguyên chất sau khi dậy khoảng 60 phút sẽ giúp caffeine phát huy sự tỉnh táo bền bỉ đến tận đầu giờ chiều mà không gây mệt mỏi tụt năng lượng.',
    scriptEn:
      'Circadian science shows natural morning cortisol peaks during the first 45 minutes after waking. Hydrating with a glass of water first, then enjoying your ROAR coffee around 60 minutes after waking, delivers smooth sustained focus well into the afternoon without an energy crash.',
    durationLabel: '~26s',
  },
];

function stripHtmlAndShorten(raw: string, maxLen = 360): string {
  const clean = (raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastPeriod = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'));
  return lastPeriod > 140 ? cut.slice(0, lastPeriod + 1) : `${cut.trim()}...`;
}

export const RoarMorningRadio: React.FC = () => {
  const { lang, t } = useI18n();
  const isVi = lang === 'vi';

  const [segments, setSegments] = useState<RadioSegment[]>(DEFAULT_SEGMENTS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceId, setVoiceId] = useState<(typeof STUDIO_VOICES)[number]['id']>('kore_north');
  const [langMode, setLangMode] = useState<RadioLangMode>('auto');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [ambientScene, setAmbientScene] = useState<AmbientScene>('rain');
  const [ambientVolume, setAmbientVolume] = useState<number>(0.42);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0); // 0 = off, 15, 30
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number>(0);
  const [statusError, setStatusError] = useState<string>('');

  // Audio playback refs
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const sessionTokenRef = useRef<number>(0);

  // Web Audio Ambient Synthesizer + Auto-Ducking refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambientMasterGainRef = useRef<GainNode | null>(null);
  const activeNodesRef = useRef<AudioNode[]>([]);

  // Fetch live Market Prices + Top Journal articles to enrich broadcast playlist
  useEffect(() => {
    let mounted = true;
    const hydrateBroadcast = async () => {
      const nextSegments: RadioSegment[] = [...DEFAULT_SEGMENTS];

      // 1. Live market prices
      try {
        const mRes = await fetch('/api/market-prices');
        if (mRes.ok) {
          const data = await mRes.json();
          const items = Array.isArray(data?.prices) ? data.prices : Array.isArray(data) ? data : [];
          if (items.length > 0 && mounted) {
            const topRegions = items.slice(0, 3);
            const summaryVi = topRegions
              .map((r: any) => `${r.region || r.name || 'Tây Nguyên'} quanh mức ${Number(r.price_vnd || r.price || 115000).toLocaleString('vi-VN')} đồng mỗi ký`)
              .join(', ');
            const summaryEn = topRegions
              .map((r: any) => `${r.region || r.name || 'Central Highlands'} near ${Number(r.price_vnd || r.price || 115000).toLocaleString('en-US')} VND per kilo`)
              .join(', ');
            nextSegments[0] = {
              ...nextSegments[0],
              scriptVi: `Chào buổi sáng cùng ROAR Coffee Radio. Cập nhật thị trường nhân xanh hôm nay: ${summaryVi}. Phòng rang ROAR luôn tuyển chọn hạt chín đỏ trên 95 phần trăm để đảm bảo hương vị ngọt sạch cho tách cà phê sáng của bạn.`,
              scriptEn: `Good morning from ROAR Coffee Radio. Today’s Vietnam green-bean pulse shows ${summaryEn}. Every ROAR batch uses over 95 percent ripe-picked cherries for a clean, sweet morning cup.`,
            };
          }
        }
      } catch {
        // Keep static market brief
      }

      // 2. Live Journal articles
      try {
        const articles = await fetchJournalWithFallback();
        if (Array.isArray(articles) && articles.length > 0 && mounted) {
          const picked = articles.slice(0, 2);
          const articleSegments: RadioSegment[] = picked.map((art, i) => ({
            id: `journal-${art.slug || i}`,
            tagVi: `TẠP CHÍ ROAR #${i + 1}`,
            tagEn: `ROAR JOURNAL #${i + 1}`,
            titleVi: art.title_vi || art.title_en,
            titleEn: art.title_en || art.title_vi,
            scriptVi: `${art.title_vi || art.title_en}. ${stripHtmlAndShorten(art.excerpt_vi || art.content_vi || '', 340)}`,
            scriptEn: `${art.title_en || art.title_vi}. ${stripHtmlAndShorten(art.excerpt_en || art.content_en || '', 340)}`,
            durationLabel: '~35s',
          }));
          // Insert journal stories right after market brief
          nextSegments.splice(1, 0, ...articleSegments);
        }
      } catch {
        // Keep defaults
      }

      if (mounted) setSegments(nextSegments);
    };

    hydrateBroadcast();
    return () => {
      mounted = false;
    };
  }, []);

  // Stop & clean up procedural ambient nodes
  const stopAmbientSound = useCallback(() => {
    activeNodesRef.current.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    });
    activeNodesRef.current = [];
  }, []);

  // Start procedural Web Audio Ambient soundscape
  const startAmbientSound = useCallback(
    (scene: AmbientScene) => {
      stopAmbientSound();
      if (scene === 'off') return;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (!ambientMasterGainRef.current) {
        ambientMasterGainRef.current = ctx.createGain();
        ambientMasterGainRef.current.connect(ctx.destination);
      }

      const masterGain = ambientMasterGainRef.current;
      const targetVol = (isSpeaking ? 0.22 : 1.0) * ambientVolume * 0.35;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(Math.max(0.001, targetVol), ctx.currentTime, 0.25);

      // Helper: create 3-second seamless noise buffer
      const createNoiseBuffer = (brown = false) => {
        const bufferSize = ctx.sampleRate * 3;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          if (brown) {
            data[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = data[i];
            data[i] *= 3.2;
          } else {
            data[i] = white * 0.45;
          }
        }
        return buffer;
      };

      if (scene === 'rain') {
        // Da Lat Soft Highland Rain: gentle pink-ish filtered noise + subtle roof patter
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(true);
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 820;
        bp.Q.value = 0.65;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2100;
        src.connect(bp);
        bp.connect(lp);
        lp.connect(masterGain);
        src.start();
        activeNodesRef.current.push(src, bp, lp);
      } else if (scene === 'cafe') {
        // Morning Café Ambience: warm low-mid room tone + soft modulated murmur
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(true);
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 540;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.18;
        lfoGain.gain.value = 120;
        lfo.connect(lfoGain);
        lfoGain.connect(lp.frequency);
        src.connect(lp);
        lp.connect(masterGain);
        src.start();
        lfo.start();
        activeNodesRef.current.push(src, lp, lfo, lfoGain);
      } else if (scene === 'lofi') {
        // Warm Roastery Lo-Fi Chord Pad (Cmaj9 soft sine/triangle harmonics + subtle vinyl hiss)
        const freqs = [130.81, 164.81, 196.0, 246.94, 293.66];
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 480;
        lp.connect(masterGain);
        activeNodesRef.current.push(lp);

        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          g.gain.value = idx === 0 ? 0.12 : 0.055;
          osc.connect(g);
          g.connect(lp);
          osc.start();
          activeNodesRef.current.push(osc, g);
        });

        const hiss = ctx.createBufferSource();
        hiss.buffer = createNoiseBuffer(false);
        hiss.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1800;
        const hg = ctx.createGain();
        hg.gain.value = 0.03;
        hiss.connect(hp);
        hp.connect(hg);
        hg.connect(masterGain);
        hiss.start();
        activeNodesRef.current.push(hiss, hp, hg);
      }
    },
    [ambientVolume, isSpeaking, stopAmbientSound]
  );

  // Automatic Audio Ducking smoothly ramps ambient gain down to 22% during speech, swells back to 100% otherwise
  useEffect(() => {
    const ctx = audioCtxRef.current;
    const gainNode = ambientMasterGainRef.current;
    if (!ctx || !gainNode || !isPlaying || ambientScene === 'off') return;
    const duckFactor = isSpeaking ? 0.22 : 1.0;
    const target = Math.max(0.001, ambientVolume * 0.35 * duckFactor);
    const now = ctx.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(Math.max(0.001, gainNode.gain.value), now);
    gainNode.gain.linearRampToValueAtTime(target, now + (isSpeaking ? 0.45 : 0.75));
  }, [isSpeaking, ambientVolume, isPlaying, ambientScene]);

  // Switch ambient scene live while radio is on
  useEffect(() => {
    if (isPlaying) {
      startAmbientSound(ambientScene);
    } else {
      stopAmbientSound();
    }
  }, [ambientScene, isPlaying, startAmbientSound, stopAmbientSound]);

  // Sleep Timer countdown
  useEffect(() => {
    if (!isPlaying || sleepSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSleepSecondsLeft((prev) => {
        if (prev <= 1) {
          stopRadio();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, sleepSecondsLeft]);

  const stopRadio = useCallback(() => {
    sessionTokenRef.current += 1;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    stopAmbientSound();
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setIsSpeaking(false);
  }, [stopAmbientSound]);

  useEffect(() => {
    return () => {
      stopRadio();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopRadio]);

  const playSegmentAt = useCallback(
    async (idx: number) => {
      const safeIdx = ((idx % segments.length) + segments.length) % segments.length;
      const seg = segments[safeIdx];
      if (!seg) return;

      const myToken = ++sessionTokenRef.current;
      setActiveIndex(safeIdx);
      setIsPlaying(true);
      setIsLoadingAudio(true);
      setIsSpeaking(false);
      setStatusError('');

      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      const useEnglishScript = langMode === 'en' || (langMode === 'auto' && !isVi);
      const scriptText = useEnglishScript ? seg.scriptEn : seg.scriptVi;

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: scriptText,
            lang: langMode,
            voice: voiceId,
          }),
        });

        if (sessionTokenRef.current !== myToken) return;

        if (!res.ok) {
          throw new Error(`TTS HTTP ${res.status}`);
        }

        const blob = await res.blob();
        if (sessionTokenRef.current !== myToken) return;

        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        const audio = new Audio(url);
        audio.playbackRate = playbackRate;
        audioElRef.current = audio;

        audio.onplay = () => {
          if (sessionTokenRef.current === myToken) {
            setIsLoadingAudio(false);
            setIsSpeaking(true);
          }
        };

        audio.onended = () => {
          if (sessionTokenRef.current !== myToken) return;
          setIsSpeaking(false);
          // Smooth 1.8s ambient swell between segments before advancing
          window.setTimeout(() => {
            if (sessionTokenRef.current !== myToken) return;
            if (safeIdx + 1 < segments.length) {
              playSegmentAt(safeIdx + 1);
            } else {
              // Loop back softly or stop after full morning edition
              stopRadio();
            }
          }, 1800);
        };

        audio.onerror = () => {
          if (sessionTokenRef.current !== myToken) return;
          setIsLoadingAudio(false);
          setIsSpeaking(false);
          setStatusError(t('Không phát được âm thanh đoạn này — chuyển sang đoạn tiếp theo.', 'Audio error on segment — skipping.'));
        };

        await audio.play();
      } catch {
        if (sessionTokenRef.current !== myToken) return;
        setIsLoadingAudio(false);
        setIsSpeaking(false);
        setStatusError(t('Kết nối phòng thu AI bị gián đoạn, vui lòng bấm Phát lại.', 'Studio audio interrupted — please tap Play again.'));
      }
    },
    [isVi, langMode, playbackRate, segments, stopRadio, t, voiceId]
  );

  // Sync live playbackRate to currently playing audio
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      if (audioElRef.current && !audioElRef.current.paused) {
        audioElRef.current.pause();
        setIsSpeaking(false);
        setIsPlaying(false);
        stopAmbientSound();
      } else {
        stopRadio();
      }
    } else {
      if (sleepMinutes > 0 && sleepSecondsLeft === 0) {
        setSleepSecondsLeft(sleepMinutes * 60);
      }
      playSegmentAt(activeIndex);
    }
  };

  const activeSegment = segments[activeIndex] || segments[0];
  const activeUseEn = langMode === 'en' || (langMode === 'auto' && !isVi);

  const sleepCountdownLabel = useMemo(() => {
    if (sleepSecondsLeft <= 0) return '';
    const m = Math.floor(sleepSecondsLeft / 60);
    const s = sleepSecondsLeft % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }, [sleepSecondsLeft]);

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Broadcast Console (Deep Studio Forest) */}
        <div className="lg:col-span-7 bg-gradient-to-br from-[#00331E] via-[#004827] to-[#0B1D14] text-[#F8F5EF] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667] inline-flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                <span>ROAR MORNING RADIO · STUDIO AI + AUTO-DUCKING</span>
              </p>
              <span className="text-[11px] font-mono text-[#F8F5EF]/75 tabular-nums">
                {activeIndex + 1} / {segments.length}
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded bg-[#C6A667]/20 border border-[#C6A667]/40 text-[#E7C983] text-[10px] font-mono font-bold tracking-wider">
                {activeUseEn ? activeSegment.tagEn : activeSegment.tagVi}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                {activeUseEn ? activeSegment.titleEn : activeSegment.titleVi}
              </h2>
            </div>

            {/* Live Transcript Teleprompter Box */}
            <div className="rounded-xl bg-black/25 border border-white/12 p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#C6A667] font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Waves className="w-3.5 h-3.5" />
                  {isSpeaking
                    ? t('Đang phát sóng · Nhạc nền tự hạ 22% (Auto-Ducking)', 'On Air · Ambient auto-ducked to 22%')
                    : isLoadingAudio
                      ? t('Đang kết nối giọng phòng thu Studio AI...', 'Synthesizing Studio AI broadcast...')
                      : isPlaying
                        ? t('Chuyển đoạn · Nhạc nền tăng dịu về 100%', 'Transition · Ambient swelling to 100%')
                        : t('Bấm Phát để mở Đài Cà Phê Sáng ROAR', 'Press Play to start ROAR Morning Radio')}
                </span>
                {sleepCountdownLabel && (
                  <span className="tabular-nums inline-flex items-center gap-1">
                    <Moon className="w-3 h-3" /> {sleepCountdownLabel}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#F8F5EF]/88 leading-relaxed">
                {activeUseEn ? activeSegment.scriptEn : activeSegment.scriptVi}
              </p>
            </div>

            {statusError && (
              <p className="text-xs text-amber-300 font-medium">{statusError}</p>
            )}
          </div>

          {/* Primary Transport Controls */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playSegmentAt(activeIndex - 1)}
                  aria-label={t('Đoạn trước', 'Previous segment')}
                  className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#b59556] text-[#111111] font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {isLoadingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  <span>
                    {isLoadingAudio
                      ? t('Đang tải...', 'Loading...')
                      : isPlaying
                        ? t('Tạm dừng', 'Pause')
                        : t('Phát Radio Sáng', 'Play Morning Radio')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => playSegmentAt(activeIndex + 1)}
                  aria-label={t('Đoạn tiếp theo', 'Next segment')}
                  className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                {isPlaying && (
                  <button
                    type="button"
                    onClick={stopRadio}
                    aria-label={t('Dừng hẳn', 'Stop')}
                    className="p-2.5 rounded-lg bg-white/10 hover:bg-red-500/40 text-white cursor-pointer transition-colors"
                  >
                    <Square className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Speed & Sleep Timer */}
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  aria-label={t('Tốc độ đọc', 'Playback speed')}
                  className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/15 text-[#F8F5EF] font-mono tabular-nums cursor-pointer"
                >
                  <option value={0.9}>0.9x</option>
                  <option value={1.0}>1.0x</option>
                  <option value={1.15}>1.15x</option>
                  <option value={1.25}>1.25x</option>
                </select>
                <select
                  value={sleepMinutes}
                  onChange={(e) => {
                    const mins = Number(e.target.value);
                    setSleepMinutes(mins);
                    setSleepSecondsLeft(mins > 0 ? mins * 60 : 0);
                  }}
                  aria-label={t('Hẹn giờ tắt', 'Sleep timer')}
                  className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/15 text-[#F8F5EF] cursor-pointer"
                >
                  <option value={0}>{t('Hẹn tắt: Tắt', 'Sleep: Off')}</option>
                  <option value={15}>{t('Hẹn tắt: 15 phút', 'Sleep: 15m')}</option>
                  <option value={30}>{t('Hẹn tắt: 30 phút', 'Sleep: 30m')}</option>
                </select>
              </div>
            </div>

            {/* Ambient Mixer Strip */}
            <div className="rounded-xl bg-black/25 border border-white/12 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#E7C983] inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5" />
                  {t('Nhạc nền thư giãn (Tự hạ âm lượng khi phát thanh viên nói)', 'Ambient Soundscape (Auto-Ducks during narration)')}
                </span>
                <div className="flex items-center gap-2 min-w-[140px]">
                  {ambientScene === 'off' ? <VolumeX className="w-3.5 h-3.5 opacity-60" /> : <Volume2 className="w-3.5 h-3.5 text-[#C6A667]" />}
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={ambientVolume}
                    disabled={ambientScene === 'off'}
                    onChange={(e) => setAmbientVolume(Number(e.target.value))}
                    className="w-24 accent-[#C6A667] cursor-pointer"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {AMBIENT_SCENES.map((sc) => {
                  const active = ambientScene === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setAmbientScene(sc.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        active
                          ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                          : 'bg-white/5 text-[#F8F5EF]/85 border-white/15 hover:bg-white/12'
                      }`}
                    >
                      {sc.id === 'rain' && <CloudRain className="w-3.5 h-3.5" />}
                      {sc.id === 'cafe' && <Coffee className="w-3.5 h-3.5" />}
                      <span>{isVi ? sc.labelVi : sc.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Voice Settings & Clickable Morning Queue */}
        <div className="lg:col-span-5 p-6 sm:p-7 space-y-5 bg-[#FAF7F0]/70 dark:bg-[#0E1512]/70">
          <div className="space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              {t('Cấu hình Phát Thanh Viên Studio AI', 'Studio AI Announcer Settings')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  {t('Giọng đọc Studio', 'Studio Voice')}
                </label>
                <select
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value as (typeof STUDIO_VOICES)[number]['id'])}
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]"
                >
                  {STUDIO_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {isVi ? v.labelVi : v.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  {t('Ngôn ngữ phát sóng', 'Broadcast Language')}
                </label>
                <select
                  value={langMode}
                  onChange={(e) => setLangMode(e.target.value as RadioLangMode)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]"
                >
                  <option value="auto">{t('Tự động theo giao diện (Auto)', 'Auto Match Language')}</option>
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#202020]/10 dark:border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#202020] dark:text-[#F1EFEA]">
                {t('Danh sách phát bản tin sáng nay', 'Today’s Broadcast Queue')}
              </h3>
              <span className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                {segments.length} {t('chuyên mục', 'segments')}
              </span>
            </div>

            <div className="space-y-2">
              {segments.map((seg, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => playSegmentAt(idx)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isCurrent
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <span
                        className={`text-[10px] font-mono font-bold uppercase tracking-wider block ${
                          isCurrent ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'
                        }`}
                      >
                        0{idx + 1} · {activeUseEn ? seg.tagEn : seg.tagVi}
                      </span>
                      <span className="text-xs font-bold line-clamp-2 block">
                        {activeUseEn ? seg.titleEn : seg.titleVi}
                      </span>
                    </div>
                    <span className={`text-[10px] font-mono tabular-nums shrink-0 ${isCurrent ? 'text-white/80' : 'opacity-55'}`}>
                      {seg.durationLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
