import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CloudRain,
  Coffee,
  Headphones,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { completeQuestStep } from '../lib/dailyQuestEngine';
import { AnimatedBrewVessel, type BrewVesselMethod } from './AnimatedBrewVessel';
import {
  CAFE_GENRES,
  CAFE_TRACK_LIST,
  roarCafeAudio,
  type CafeGenreId,
  type CafeTrackId,
} from './RoarCafeAudioEngine';

type FocusPresetId = 'focus25' | 'deep50' | 'break5';

interface FocusPreset {
  id: FocusPresetId;
  minutes: number;
  labelVi: string;
  labelEn: string;
  subtitleVi: string;
  subtitleEn: string;
}

const FOCUS_PRESETS: FocusPreset[] = [
  {
    id: 'focus25',
    minutes: 25,
    labelVi: '25p Tập Trung',
    labelEn: '25m Focus',
    subtitleVi: 'Nhịp Pomodoro tiêu chuẩn · 1 phin cà phê sáng',
    subtitleEn: 'Classic Pomodoro rhythm · 1 morning phin ritual',
  },
  {
    id: 'deep50',
    minutes: 50,
    labelVi: '50p Deep Work',
    labelEn: '50m Deep Work',
    subtitleVi: 'Đào sâu không gián đoạn cho công việc sáng tạo',
    subtitleEn: 'Uninterrupted deep flow for high-focus creative work',
  },
  {
    id: 'break5',
    minutes: 5,
    labelVi: '5p Nghỉ Thưởng Vị',
    labelEn: '5m Coffee Break',
    subtitleVi: 'Thư giãn mắt, nhấp ngụm cà phê và nạp lại năng lượng',
    subtitleEn: 'Rest your eyes, take a slow sip, and reset your mind',
  },
];

const VESSEL_OPTIONS: Array<{ id: BrewVesselMethod; labelVi: string; labelEn: string }> = [
  { id: 'phin', labelVi: 'Phin Di Sản', labelEn: 'Heritage Phin' },
  { id: 'v60', labelVi: 'V60 Pour-Over', labelEn: 'V60 Pour-Over' },
  { id: 'espresso', labelVi: 'Espresso', labelEn: 'Espresso' },
  { id: 'coldbrew', labelVi: 'Cold Brew', labelEn: 'Cold Brew' },
];

const FOCUS_QUOTES: Array<{ vi: string; en: string }> = [
  {
    vi: '“Từng giọt phin chậm rãi nhắc ta rằng: việc lớn luôn bắt đầu từ một nhịp tập trung tĩnh tại.”',
    en: '“Each slow phin drop reminds us: meaningful work begins with one calm stretch of focus.”',
  },
  {
    vi: '“Hương cao nguyên trong tách, mục tiêu rõ ràng trên bàn — 25 phút tới chỉ dành cho điều quan trọng nhất.”',
    en: '“Highland aroma in your cup, one clear goal ahead — the next 25 minutes belong only to what matters.”',
  },
  {
    vi: '“Mưa Đà Lạt dịu bên ngoài, nhạc Jazz ấm trong tai, đầu óc sắc bén như lớp crema mới chiết.”',
    en: '“Soft Da Lat rain outside, warm jazz in your ears, clarity as crisp as fresh golden crema.”',
  },
];

function playLoungeChime() {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  } catch {
    // ignore audio context restrictions
  }
}

export const MorningFocusLoungeModal: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { showToast } = useStore();
  const [open, setOpen] = useState(false);

  // Timer & Ritual state
  const [presetId, setPresetId] = useState<FocusPresetId>('focus25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [sessionGoal, setSessionGoal] = useState('');
  const [vessel, setVessel] = useState<BrewVesselMethod>('phin');
  const [quoteIdx, setQuoteIdx] = useState(0);

  // Audio state synced with global roarCafeAudio
  const [playing, setPlaying] = useState(false);
  const [trackId, setTrackId] = useState<CafeTrackId>('highland_dawn');
  const [genreFilter, setGenreFilter] = useState<CafeGenreId>('all');
  const [lofi, setLofi] = useState(65);
  const [rain, setRain] = useState(40);
  const [cafe, setCafe] = useState(25);

  const activePreset = useMemo(
    () => FOCUS_PRESETS.find((p) => p.id === presetId) || FOCUS_PRESETS[0],
    [presetId]
  );

  // Global event listener & audio state subscription
  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      setQuoteIdx((prev) => (prev + 1) % FOCUS_QUOTES.length);
    };
    window.addEventListener('roar-open-focus-lounge', onOpen);

    const unsub = roarCafeAudio.subscribe((st) => {
      setPlaying(st.playing);
      setTrackId(st.trackId);
      setLofi(Math.max(0, Math.min(100, Math.round(st.lofi))));
      setRain(Math.max(0, Math.min(100, Math.round(st.rain))));
      setCafe(Math.max(0, Math.min(100, Math.round(st.cafe))));
    });

    return () => {
      window.removeEventListener('roar-open-focus-lounge', onOpen);
      unsub();
    };
  }, []);

  // ESC key + body scroll lock when modal is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playLoungeChime();
          setRunning(false);
          setFinished(true);
          if (presetId !== 'break5') {
            setCompletedSessions((c) => c + 1);
          }
          showToast(
            presetId === 'break5'
              ? t('Hết giờ nghỉ! Sẵn sàng cho phiên tập trung tiếp theo.', 'Break complete! Ready for your next focus sprint.')
              : t('Tuyệt vời! Bạn đã hoàn thành 1 phiên tập trung tại ROAR Lounge.', 'Well done! You completed a ROAR Focus Lounge session.')
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetId, showToast, t]);

  const filteredTracks = useMemo(
    () =>
      genreFilter === 'all'
        ? CAFE_TRACK_LIST
        : CAFE_TRACK_LIST.filter((tr) => tr.genre === genreFilter),
    [genreFilter]
  );

  const activeTrackMeta = useMemo(
    () => CAFE_TRACK_LIST.find((tr) => tr.id === trackId) || CAFE_TRACK_LIST[0],
    [trackId]
  );

  if (!open || typeof document === 'undefined') return null;

  const totalSec = activePreset.minutes * 60;
  const elapsedSec = Math.max(0, totalSec - secondsLeft);
  const progressPct = totalSec > 0 ? Math.min(100, Math.round((elapsedSec / totalSec) * 100)) : 0;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const quote = FOCUS_QUOTES[quoteIdx % FOCUS_QUOTES.length];

  const handleSelectPreset = (nextId: FocusPresetId) => {
    const found = FOCUS_PRESETS.find((p) => p.id === nextId) || FOCUS_PRESETS[0];
    setPresetId(nextId);
    setRunning(false);
    setFinished(false);
    setSecondsLeft(found.minutes * 60);
  };

  const handleToggleTimer = () => {
    if (finished || secondsLeft <= 0) {
      setSecondsLeft(activePreset.minutes * 60);
      setFinished(false);
    }
    const willStart = !running;
    setRunning(willStart);
    if (willStart) {
      completeQuestStep('brew_or_read');
      if (!playing) {
        roarCafeAudio.start();
      }
    }
  };

  const handleResetTimer = () => {
    setRunning(false);
    setFinished(false);
    setSecondsLeft(activePreset.minutes * 60);
  };

  const updateMixer = (next: { lofi?: number; rain?: number; cafe?: number }) => {
    const payload: { lofi?: number; rain?: number; cafe?: number } = {};
    if (next.lofi !== undefined) {
      const clamped = Math.max(0, Math.min(100, Math.round(next.lofi)));
      setLofi(clamped);
      payload.lofi = clamped / 100;
    }
    if (next.rain !== undefined) {
      const clamped = Math.max(0, Math.min(100, Math.round(next.rain)));
      setRain(clamped);
      payload.rain = clamped / 100;
    }
    if (next.cafe !== undefined) {
      const clamped = Math.max(0, Math.min(100, Math.round(next.cafe)));
      setCafe(clamped);
      payload.cafe = clamped / 100;
    }
    roarCafeAudio.setLevels(payload);
  };

  const handleSelectTrack = (id: CafeTrackId) => {
    setTrackId(id);
    roarCafeAudio.setTrack(id);
    if (!playing) {
      roarCafeAudio.start();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Phòng Tập Trung Sáng ROAR', 'ROAR Morning Focus Lounge')}
      className="fixed inset-0 z-[115] bg-gradient-to-br from-[#06110C] via-[#0A1C14] to-[#12170E] text-[#F8F5EF] overflow-y-auto"
    >
      {/* Subtle ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 w-[440px] h-[440px] rounded-full bg-[#00552B]/25 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[420px] h-[420px] rounded-full bg-[#C6A667]/12 blur-[130px]" />
      </div>

      <div className="relative z-10 min-h-screen max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex flex-col justify-between gap-6">
        {/* Top Sanctuary Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A667]">
              ROAR COFFEE® · {t('PHÒNG TẬP TRUNG SÁNG', 'MORNING FOCUS LOUNGE')}
            </p>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/75 mt-1 italic line-clamp-1">
              {lang === 'vi' ? quote.vi : quote.en}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {completedSessions > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-[#C6A667] border-r border-white/15 pr-3 mr-1 tabular-nums">
                <Sparkles className="w-3.5 h-3.5" />
                {completedSessions} {t('phiên xong', 'done')}
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-[#F8F5EF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
              <span>{t('Thu nhỏ (ESC)', 'Exit (ESC)')}</span>
            </button>
          </div>
        </header>

        {/* Main Sanctuary 2-Column Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start my-auto">
          {/* Left / Center Stage: Brew Ritual Visualizer & Focus Timer */}
          <section className="lg:col-span-7 rounded-2xl bg-[#0D1E16]/85 border border-[#C6A667]/25 p-5 sm:p-7 space-y-6 shadow-2xl">
            {/* Mode Preset Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {FOCUS_PRESETS.map((p) => {
                  const active = p.id === presetId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#C6A667] text-[#111111]'
                          : 'bg-white/8 text-[#F8F5EF]/80 hover:bg-white/15'
                      }`}
                    >
                      {lang === 'vi' ? p.labelVi : p.labelEn}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-mono text-[#C6A667] tabular-nums">
                {progressPct}% {t('tiến độ', 'complete')}
              </span>
            </div>

            {/* Focal Clock + Animated Brew Vessel */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center py-2">
              <div className="sm:col-span-5 flex flex-col items-center gap-3">
                <AnimatedBrewVessel
                  method={vessel}
                  progressPct={progressPct}
                  running={running}
                  finished={finished}
                  stepLabel={
                    finished
                      ? t('Hoàn tất phiên tập trung', 'Focus session complete')
                      : running
                        ? t('Đang chiết xuất tập trung...', 'Brewing deep focus...')
                        : t('Sẵn sàng bắt đầu', 'Ready to begin')
                  }
                />
                <div className="flex flex-wrap justify-center gap-1">
                  {VESSEL_OPTIONS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVessel(v.id)}
                      className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                        vessel === v.id
                          ? 'bg-[#00552B] text-[#F8F5EF] border border-[#C6A667]/60'
                          : 'bg-white/6 text-[#F8F5EF]/65 hover:text-white'
                      }`}
                    >
                      {lang === 'vi' ? v.labelVi : v.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-7 space-y-4 text-center sm:text-left">
                <div>
                  <p className="text-xs text-[#F8F5EF]/65">
                    {lang === 'vi' ? activePreset.subtitleVi : activePreset.subtitleEn}
                  </p>
                  <div className="mt-2 font-mono text-6xl sm:text-7xl font-bold tracking-tight text-[#F8F5EF] tabular-nums leading-none">
                    {mm}:{ss}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00552B] via-[#4D9E6F] to-[#C6A667] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Primary Controls */}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleToggleTimer}
                    className="px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d5b77b] text-[#111111] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-lg"
                  >
                    {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>
                      {running
                        ? t('Tạm dừng', 'Pause Focus')
                        : finished
                          ? t('Bắt đầu phiên mới', 'Start New Session')
                          : t('Bắt đầu tập trung + Nhạc', 'Start Focus + Audio')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    aria-label={t('Đặt lại đồng hồ', 'Reset timer')}
                    className="px-3.5 py-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-[#F8F5EF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t('Đặt lại', 'Reset')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Editable Session Goal */}
            <div className="pt-4 border-t border-white/10 space-y-2">
              <label
                htmlFor="roar-focus-goal-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#C6A667]"
              >
                <Target className="w-3.5 h-3.5" />
                <span>{t('Mục tiêu duy nhất cho phiên này', 'Single Focus Goal for This Session')}</span>
              </label>
              <input
                id="roar-focus-goal-input"
                type="text"
                value={sessionGoal}
                onChange={(e) => setSessionGoal(e.target.value)}
                placeholder={t(
                  'VD: Hoàn thành bản thiết kế trang chủ hoặc đọc xong 2 chương sách...',
                  'e.g. Finish Q3 proposal draft or study 2 chapters without distraction...'
                )}
                className="w-full px-4 py-3 rounded-xl bg-black/30 border border-white/15 focus:border-[#C6A667] focus:outline-none text-sm text-[#F8F5EF] placeholder:text-white/35"
              />
            </div>
          </section>

          {/* Right Stage: Live ROAR Café Audio Mixer */}
          <aside className="lg:col-span-5 rounded-2xl bg-[#0D1E16]/85 border border-white/12 p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#00552B] border border-[#C6A667]/40 flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4 text-[#C6A667]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#F8F5EF] truncate">
                    {t('ROAR Café Soundscape', 'ROAR Café Soundscape')}
                  </h2>
                  <p className="text-[11px] text-[#C6A667] truncate">
                    {playing
                      ? `${lang === 'vi' ? activeTrackMeta.labelVi : activeTrackMeta.labelEn} · ${activeTrackMeta.bpm} BPM`
                      : t('Chọn bản nhạc & hòa trộn âm quán', 'Pick a track & blend café ambience')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => roarCafeAudio.randomTrack(genreFilter)}
                title={t('Đổi bản nhạc ngẫu nhiên', 'Shuffle track')}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{t('Ngẫu nhiên', 'Mix')}</span>
              </button>
            </div>

            {/* Transport Row */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => roarCafeAudio.prevTrack(genreFilter)}
                aria-label={t('Bài trước', 'Previous track')}
                className="p-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => (playing ? roarCafeAudio.stop() : roarCafeAudio.start())}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#006936] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{playing ? t('Tạm dừng âm thanh', 'Pause Soundscape') : t('Bật nhạc không gian', 'Play Soundscape')}</span>
              </button>
              <button
                type="button"
                onClick={() => roarCafeAudio.nextTrack(genreFilter)}
                aria-label={t('Bài tiếp theo', 'Next track')}
                className="p-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            {/* Genre Filter + Compact Playlist */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {CAFE_GENRES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGenreFilter(g.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      genreFilter === g.id
                        ? 'bg-[#C6A667] text-[#111111]'
                        : 'bg-white/8 text-[#F8F5EF]/75 hover:bg-white/15'
                    }`}
                  >
                    {lang === 'vi' ? g.labelVi : g.labelEn}
                  </button>
                ))}
              </div>

              <div className="max-h-[168px] overflow-y-auto space-y-1 pr-1 rounded-xl bg-black/25 border border-white/10 p-1.5">
                {filteredTracks.map((tr) => {
                  const selected = tr.id === trackId;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => handleSelectTrack(tr.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#00552B] text-white'
                          : 'text-[#F8F5EF]/80 hover:bg-white/8'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {lang === 'vi' ? tr.labelVi : tr.labelEn}
                        </p>
                        <p className="text-[10px] text-[#C6A667]/90 truncate">
                          {lang === 'vi' ? tr.moodVi : tr.moodEn}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono tabular-nums shrink-0 text-[#C6A667]">
                        {selected && playing ? 'ON' : `${tr.bpm}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Independent Ambient Channels */}
            <div className="space-y-3 pt-1">
              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Music2 className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Nhạc Nền Quán', 'Café Music')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#C6A667] tabular-nums">{lofi}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={lofi}
                  onChange={(e) => updateMixer({ lofi: Number(e.target.value) })}
                  className="w-full accent-[#C6A667] h-1.5 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CloudRain className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Mưa Rừng Cao Nguyên', 'Highland Rain')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#C6A667] tabular-nums">{rain}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={rain}
                  onChange={(e) => updateMixer({ rain: Number(e.target.value) })}
                  className="w-full accent-[#C6A667] h-1.5 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Coffee className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Tiếng Phin & Không Gian Quán', 'Phin Drip & Café Bar')}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#C6A667] tabular-nums">{cafe}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cafe}
                  onChange={(e) => updateMixer({ cafe: Number(e.target.value) })}
                  className="w-full accent-[#C6A667] h-1.5 cursor-pointer"
                />
              </label>
            </div>
          </aside>
        </div>

        {/* Footer Action Bar */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-[#F8F5EF]/70">
          <span>
            {t(
              'Mẹo: Nhạc vẫn tiếp tục phát nền khi bạn thu nhỏ phòng để lướt chọn cà phê ROAR.',
              'Tip: Audio keeps playing seamlessly in the background if you exit to browse ROAR beans.'
            )}
          </span>
          <div className="flex items-center gap-4">
            <Link
              to={localePath('/hom-nay-uong-gi')}
              onClick={() => setOpen(false)}
              className="text-[#C6A667] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <span>{t('Hôm nay uống gì?', 'Mood Pairing')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={localePath('/shop')}
              onClick={() => setOpen(false)}
              className="text-[#F8F5EF] font-semibold hover:text-[#C6A667] inline-flex items-center gap-1"
            >
              <span>{t('Đặt hạt rang mới', 'Order Fresh Beans')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
};
