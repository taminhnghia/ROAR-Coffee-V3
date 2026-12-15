import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CloudRain,
  Coffee,
  Dices,
  Headphones,
  Maximize2,
  Moon,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  CAFE_GENRES,
  CAFE_TRACK_LIST,
  roarCafeAudio,
  type CafeGenreId,
  type CafeTrackId,
} from './RoarCafeAudioEngine';

const MOOD_DRINK_CARDS = [
  {
    moodVi: 'Cần tỉnh táo bứt phá',
    moodEn: 'Deep Focus Energy',
    drinkVi: 'Phin Đen Đá Bản Lĩnh',
    drinkEn: 'Bold Iced Black Phin',
    productSlug: 'roar-dam-bold',
    ctaVi: 'Xem Cà Phê Đậm',
    ctaEn: 'Explore Bold Roast',
  },
  {
    moodVi: 'Thư giãn nhẹ nhàng',
    moodEn: 'Slow Afternoon Chill',
    drinkVi: 'Pour-Over Arabica Thanh Tao',
    drinkEn: 'Bright Arabica Pour-Over',
    productSlug: 'arabica-selection',
    ctaVi: 'Xem Arabica Selection',
    ctaEn: 'Explore Arabica',
  },
  {
    moodVi: 'Sáng tạo & Làm việc',
    moodEn: 'Creative Espresso Flow',
    drinkVi: 'Espresso Gold Kem Béo Mịn',
    drinkEn: 'Velvety Espresso Gold',
    productSlug: 'roar-espresso-gold',
    ctaVi: 'Xem Espresso Gold',
    ctaEn: 'Explore Espresso Gold',
  },
  {
    moodVi: 'Tiện lợi tức thì',
    moodEn: 'Quick Desk Ritual',
    drinkVi: 'Hòa Tan Gold Sấy Lạnh',
    drinkEn: 'Freeze-Dried Gold',
    productSlug: 'instant-gold-collection',
    ctaVi: 'Xem Hòa Tan Gold',
    ctaEn: 'Explore Instant Gold',
  },
  {
    moodVi: 'Thưởng thức chuẩn gu sành',
    moodEn: 'Evening Reserve Tasting',
    drinkVi: 'Signature Reserve Cao Nguyên',
    drinkEn: 'Signature Highland Reserve',
    productSlug: 'signature-reserve',
    ctaVi: 'Xem Signature Reserve',
    ctaEn: 'Explore Reserve',
  },
];

function playFocusChime() {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.52);
    });
  } catch {
    // ignore Web Audio errors
  }
}

export const CafeChillPlayer: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<'mixer' | 'focus'>('mixer');
  const [genreFilter, setGenreFilter] = useState<CafeGenreId>('all');
  const [playing, setPlaying] = useState(false);
  const [track, setTrack] = useState<CafeTrackId>('roar_morning_energy');
  const [lofi, setLofi] = useState(72);
  const [rain, setRain] = useState(35);
  const [cafe, setCafe] = useState(25);

  // Pomodoro Focus Mode (25 min Focus / 5 min Coffee Break)
  const [focusMode, setFocusMode] = useState<'work' | 'break'>('work');
  const [focusSecLeft, setFocusSecLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [moodIdx, setMoodIdx] = useState(0);
  const [sleepSecLeft, setSleepSecLeft] = useState<number | null>(null);

  useEffect(() => {
    const unsub = roarCafeAudio.subscribe((st) => {
      setPlaying(st.playing);
      setTrack(st.trackId);
      setLofi(Math.max(0, Math.min(100, Math.round(st.lofi))));
      setRain(Math.max(0, Math.min(100, Math.round(st.rain))));
      setCafe(Math.max(0, Math.min(100, Math.round(st.cafe))));
    });
    const onOpenChill = () => setExpanded((prev) => !prev);
    window.addEventListener('roar-open-chill-player', onOpenChill);
    return () => {
      unsub();
      window.removeEventListener('roar-open-chill-player', onOpenChill);
    };
  }, []);

  useEffect(() => {
    if (sleepSecLeft === null) return;
    const id = window.setInterval(() => {
      setSleepSecLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          roarCafeAudio.stop();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepSecLeft !== null]);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecLeft((prev) => {
        if (prev <= 1) {
          playFocusChime();
          const nextMode = focusMode === 'work' ? 'break' : 'work';
          setFocusMode(nextMode);
          setFocusRunning(false);
          return nextMode === 'work' ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, focusMode]);

  useEffect(() => {
    return () => {
      roarCafeAudio.stop();
    };
  }, []);

  const filteredTracks = useMemo(
    () =>
      genreFilter === 'all'
        ? CAFE_TRACK_LIST
        : CAFE_TRACK_LIST.filter((tr) => tr.genre === genreFilter),
    [genreFilter]
  );

  const activeTrackMeta = useMemo(
    () => CAFE_TRACK_LIST.find((tr) => tr.id === track) || CAFE_TRACK_LIST[0],
    [track]
  );

  if (pathname.includes('/admin')) return null;
  const isGameRoute =
    pathname.includes('/play') ||
    pathname.includes('/games') ||
    pathname.includes('/roar-play') ||
    pathname.includes('/roar-cube') ||
    /\/game(\/|$)/.test(pathname);
  const isProductRoute = pathname.includes('/product/');

  const togglePlay = () => {
    if (playing) {
      roarCafeAudio.stop();
      setPlaying(false);
    } else {
      roarCafeAudio.start();
      setPlaying(true);
    }
  };

  const handleSelectTrack = (id: CafeTrackId) => {
    setTrack(id);
    roarCafeAudio.setTrack(id);
    if (!playing) {
      roarCafeAudio.start();
      setPlaying(true);
    }
  };

  const switchFocusPhase = (next: 'work' | 'break') => {
    setFocusRunning(false);
    setFocusMode(next);
    setFocusSecLeft(next === 'work' ? 25 * 60 : 5 * 60);
  };

  const focusMm = String(Math.floor(focusSecLeft / 60)).padStart(2, '0');
  const focusSs = String(focusSecLeft % 60).padStart(2, '0');
  const activeMood = MOOD_DRINK_CARDS[moodIdx % MOOD_DRINK_CARDS.length];

  // Keep bottom-left clean unless expanded, playing audio, or running Pomodoro timer
  if (!expanded && !playing && !focusRunning) return null;

  return (
    <div
      className={`fixed ${
        isProductRoute
          ? 'bottom-[calc(126px+env(safe-area-inset-bottom,0px))]'
          : 'bottom-[calc(70px+env(safe-area-inset-bottom,0px))]'
      } lg:bottom-6 left-4 sm:left-5 ${
        expanded ? 'z-[55]' : 'z-[42]'
      }`}
    >
      {expanded && (
        <div
          role="region"
          aria-label={t('Trình phát ROAR Café Chill', 'ROAR Café Chill Studio')}
          className="mb-2.5 w-[310px] sm:w-[350px] rounded-2xl bg-white/95 dark:bg-[#131F19]/95 backdrop-blur-md border border-[#202020]/12 dark:border-[#C6A667]/25 shadow-xl overflow-hidden text-[#202020] dark:text-[#F1EFEA]"
        >
          <div className="px-4 py-3 bg-[#003D25] text-[#F8F5EF] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Headphones className="w-4 h-4 text-[#C6A667] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">ROAR Café Sound · {CAFE_TRACK_LIST.length} Tracks</p>
                <p className="text-[10px] text-[#C6A667] truncate tabular-nums">
                  {focusRunning
                    ? `${focusMode === 'work' ? 'Focus' : 'Break'} · ${focusMm}:${focusSs}`
                    : playing
                    ? `${lang === 'vi' ? activeTrackMeta.labelVi : activeTrackMeta.labelEn} · ${lang === 'vi' ? activeTrackMeta.moodVi : activeTrackMeta.moodEn}`
                    : t('Sôi Động · Nu-Disco · Hit Việt · Jazz · Lo-Fi', 'Upbeat · Nu-Disco · V-Pop · Jazz · Lo-Fi')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  window.dispatchEvent(new CustomEvent('roar-open-focus-lounge'));
                }}
                title={t('Mở Phòng Tập Trung Toàn Màn Hình', 'Open Fullscreen Focus Lounge')}
                aria-label={t('Mở Phòng Tập Trung Toàn Màn Hình', 'Open Fullscreen Focus Lounge')}
                className="p-1.5 rounded-lg hover:bg-white/15 text-[#C6A667] hover:text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label={t('Thu gọn trình phát nhạc', 'Collapse audio studio')}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Studio Mode Switcher */}
          <div className="grid grid-cols-2 border-b border-[#202020]/10 dark:border-white/10 text-[11px] font-semibold bg-[#F8F5EF]/60 dark:bg-[#0E1512]">
            <button
              type="button"
              onClick={() => setTab('mixer')}
              className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'mixer'
                  ? 'text-[#00552B] dark:text-[#C6A667] border-b-2 border-[#00552B] dark:border-[#C6A667] bg-white dark:bg-[#131F19]'
                  : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'
              }`}
            >
              <Music2 className="w-3.5 h-3.5" />
              <span>{t('Playlist & Âm Quán', 'Playlist & Mixer')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('focus')}
              className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'focus'
                  ? 'text-[#00552B] dark:text-[#C6A667] border-b-2 border-[#00552B] dark:border-[#C6A667] bg-white dark:bg-[#131F19]'
                  : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>{t('Focus 25/5 & Gu', 'Focus & Mood')}</span>
            </button>
          </div>

          {tab === 'mixer' ? (
            <div className="p-3.5 space-y-3">
              {/* Transport Controls: Prev / Play-Pause / Next / Shuffle */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => roarCafeAudio.prevTrack(genreFilter)}
                    aria-label={t('Bài trước', 'Previous track')}
                    className="p-2 rounded-lg border border-[#202020]/10 dark:border-white/10 hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{playing ? t('Tạm dừng', 'Pause') : t('Phát Nhạc', 'Play Music')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => roarCafeAudio.nextTrack(genreFilter)}
                    aria-label={t('Bài tiếp theo', 'Next track')}
                    className="p-2 rounded-lg border border-[#202020]/10 dark:border-white/10 hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => roarCafeAudio.randomTrack(genreFilter)}
                  title={t('Chọn ngẫu nhiên 1 bài chill', 'Shuffle a chill track')}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Ngẫu nhiên', 'Mix')}</span>
                </button>
              </div>

              {/* Genre Tabs */}
              <div className="flex flex-wrap gap-1">
                {CAFE_GENRES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGenreFilter(g.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      genreFilter === g.id
                        ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                    }`}
                  >
                    {lang === 'vi' ? g.labelVi : g.labelEn}
                  </button>
                ))}
              </div>

              {/* Scrollable Multi-Genre Playlist */}
              <div className="max-h-[156px] overflow-y-auto pr-0.5 space-y-1 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-1.5 border border-[#202020]/8 dark:border-white/10">
                {filteredTracks.map((preset) => {
                  const isSelected = track === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectTrack(preset.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#00552B] text-white'
                          : 'text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:bg-white dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold truncate">
                          {lang === 'vi' ? preset.labelVi : preset.labelEn}
                        </p>
                        <p
                          className={`text-[10px] truncate ${
                            isSelected ? 'text-[#C6A667]' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'
                          }`}
                        >
                          {lang === 'vi' ? preset.moodVi : preset.moodEn}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          isSelected ? 'text-[#C6A667] font-bold' : 'opacity-50'
                        }`}
                      >
                        {isSelected && playing ? 'ON' : `${preset.bpm}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 3 Independent Ambient Channels */}
              <div className="space-y-2 text-xs">
                <label className="block space-y-1">
                  <span className="flex items-center justify-between text-[11px] font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Music2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>{t('Nhạc Nền Quán (Jazz/Pop/Ballad)', 'Music Channel')}</span>
                    </span>
                    <span className="font-mono text-[10px] opacity-65 tabular-nums">{lofi}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={lofi}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(100, Number(e.target.value)));
                      setLofi(val);
                      roarCafeAudio.setLevels({ lofi: val / 100 });
                    }}
                    className="w-full accent-[#00552B] dark:accent-[#C6A667] h-1.5 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="flex items-center justify-between text-[11px] font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <CloudRain className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>{t('Mưa Rừng Cao Nguyên', 'Highland Rain')}</span>
                    </span>
                    <span className="font-mono text-[10px] opacity-65 tabular-nums">{rain}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={rain}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(100, Number(e.target.value)));
                      setRain(val);
                      roarCafeAudio.setLevels({ rain: val / 100 });
                    }}
                    className="w-full accent-[#00552B] dark:accent-[#C6A667] h-1.5 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="flex items-center justify-between text-[11px] font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>{t('Tiếng Phin & Quán Cà Phê', 'Phin Drip & Bar')}</span>
                    </span>
                    <span className="font-mono text-[10px] opacity-65 tabular-nums">{cafe}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={cafe}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(100, Number(e.target.value)));
                      setCafe(val);
                      roarCafeAudio.setLevels({ cafe: val / 100 });
                    }}
                    className="w-full accent-[#00552B] dark:accent-[#C6A667] h-1.5 cursor-pointer"
                  />
                </label>
              </div>

              {/* Sleep Auto-Off Timer */}
              <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#202020]/70 dark:text-[#F1EFEA]/70 font-medium whitespace-nowrap">
                  <Moon className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>
                    {sleepSecLeft !== null && sleepSecLeft > 0
                      ? `${t('Tắt sau', 'Off in')} ${String(Math.floor(sleepSecLeft / 60)).padStart(2, '0')}:${String(sleepSecLeft % 60).padStart(2, '0')}`
                      : t('Hẹn giờ tắt', 'Sleep timer')}
                  </span>
                </span>
                <div className="flex items-center gap-1 font-mono tabular-nums">
                  {[0, 15, 30, 60].map((mins) => {
                    const secVal = sleepSecLeft ?? 0;
                    const isActive =
                      mins === 0 ? secVal === 0 : secVal > (mins - 15) * 60 && secVal <= mins * 60;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => {
                          setSleepSecLeft(mins === 0 ? null : mins * 60);
                          if (mins > 0 && !playing) {
                            roarCafeAudio.start();
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                        }`}
                      >
                        {mins === 0 ? t('Tắt', 'Off') : `${mins}m`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 space-y-3.5">
              {/* Pomodoro Focus Timer */}
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => switchFocusPhase('work')}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        focusMode === 'work'
                          ? 'bg-[#00552B] text-white'
                          : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'
                      }`}
                    >
                      25m Focus
                    </button>
                    <button
                      type="button"
                      onClick={() => switchFocusPhase('break')}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        focusMode === 'break'
                          ? 'bg-[#C6A667] text-[#111111]'
                          : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'
                      }`}
                    >
                      5m Break
                    </button>
                  </div>
                  <span className="font-mono text-lg font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {focusMm}:{focusSs}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!focusRunning && !playing) {
                        roarCafeAudio.start();
                        setPlaying(true);
                      }
                      setFocusRunning((r) => !r);
                    }}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {focusRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{focusRunning ? t('Tạm dừng', 'Pause') : t('Tập trung ngay', 'Start Focus')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchFocusPhase(focusMode)}
                    aria-label={t('Đặt lại Pomodoro', 'Reset Pomodoro')}
                    className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* "Hôm nay uống gì?" Mood Roulette Card */}
              <div className="rounded-xl bg-[#003D25] text-[#F8F5EF] p-3 space-y-2 border border-[#C6A667]/30">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C6A667]">
                    {t('Hôm nay uống gì?', 'Mood Drink Pick')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMoodIdx((prev) => (prev + 1) % MOOD_DRINK_CARDS.length)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px] font-semibold cursor-pointer"
                  >
                    <Dices className="w-3 h-3 text-[#C6A667]" />
                    <span>{t('Đổi gu', 'Spin')}</span>
                  </button>
                </div>
                <div>
                  <p className="text-[11px] text-white/70">
                    {lang === 'vi' ? activeMood.moodVi : activeMood.moodEn}
                  </p>
                  <p className="text-xs font-bold text-white">
                    {lang === 'vi' ? activeMood.drinkVi : activeMood.drinkEn}
                  </p>
                </div>
                <Link
                  to={localePath(`/product/${activeMood.productSlug}`)}
                  onClick={() => setExpanded(false)}
                  className="inline-block text-[11px] font-bold text-[#C6A667] hover:underline"
                >
                  {t(activeMood.ctaVi, activeMood.ctaEn)} →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compact Launcher Button (Desktop persistent; Mobile opens via unified Smart Hub FAB) */}
      <div className="hidden lg:inline-flex items-center rounded-xl bg-white/90 dark:bg-[#16221C]/90 backdrop-blur-md border border-[#202020]/12 dark:border-[#C6A667]/30 shadow-md overflow-hidden">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={
            playing ? t('Tắt nhạc chill', 'Pause chill audio') : t('Bật nhạc ROAR Café Chill', 'Play ROAR Café Chill')
          }
          className={`px-3 py-2.5 inline-flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
            playing
              ? 'bg-[#00552B] text-white'
              : 'text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/10'
          }`}
        >
          {playing ? (
            <Pause className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
          ) : (
            <Headphones className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          )}
          <span className="hidden sm:inline tabular-nums max-w-[120px] truncate">
            {focusRunning
              ? `${focusMm}:${focusSs}`
              : playing
              ? lang === 'vi'
                ? activeTrackMeta.labelVi
                : activeTrackMeta.labelEn
              : 'ROAR Chill'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-label={t('Chỉnh âm thanh & Chọn playlist', 'Open sound mixer & playlists')}
          title={t(`${CAFE_TRACK_LIST.length} bản nhạc Hit Việt · Jazz · Pop · Ballad · Lo-Fi · Bossa`, `${CAFE_TRACK_LIST.length} tracks: V-Pop Hits · Jazz · Pop · Ballad · Lo-Fi · Bossa`)}
          className="px-2.5 py-2.5 border-l border-[#202020]/10 dark:border-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
