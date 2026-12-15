import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Loader2, Pause, Play, Radio, Square, Volume2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useI18n } from '../../i18n/I18nContext';

interface BriefingPayload {
  headlineVi: string;
  updatedDate: string;
  metrics: {
    dakLakPrice: string;
    lamDongPrice: string;
    londonPrice: string;
    nyPrice: string;
  };
  scriptVi: string;
  scriptEn: string;
}

const RADIO_VOICES = [
  { id: 'roar-studio-warm', labelVi: 'Biên tập viên Nữ · Ấm áp', labelEn: 'Female Anchor · Warm' },
  { id: 'roar-studio-news', labelVi: 'Phát thanh viên Nam · Tin tức', labelEn: 'Male Anchor · News' },
  { id: 'roar-studio-deep', labelVi: 'Giọng Nam Trầm · Phân tích', labelEn: 'Deep Analyst · Male' },
];

export function MorningCoffeeAudioBriefing() {
  const { apiFetch, showToast } = useStore();
  const { lang, t } = useI18n();

  const [briefing, setBriefing] = useState<BriefingPayload | null>(null);
  const [voiceId, setVoiceId] = useState('roar-studio-warm');
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [providerLabel, setProviderLabel] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlCacheRef = useRef<Map<string, { url: string; provider: string }>>(new Map());

  useEffect(() => {
    let active = true;
    apiFetch('/api/market/audio-briefing')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.ok) {
          setBriefing(d);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
    setPaused(false);
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleTogglePlay = async () => {
    if (!briefing) return;

    if (playing && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
      setPaused(true);
      return;
    }
    if (paused && audioRef.current) {
      await audioRef.current.play().catch(() => {});
      setPlaying(true);
      setPaused(false);
      return;
    }

    stopPlayback();
    const targetLang = lang === 'en' ? 'en' : 'vi';
    const scriptText = targetLang === 'en' ? briefing.scriptEn : briefing.scriptVi;
    const cacheKey = `${targetLang}:${voiceId}`;

    const cached = audioUrlCacheRef.current.get(cacheKey);
    if (cached) {
      const audio = new Audio(cached.url);
      audioRef.current = audio;
      setProviderLabel(cached.provider);
      audio.onended = () => {
        setPlaying(false);
        setPaused(false);
      };
      await audio.play().catch(() => {});
      setPlaying(true);
      return;
    }

    setLoadingAudio(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptText.slice(0, 600),
          voiceId,
          lang: 'auto',
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('audio')) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const providerRaw = res.headers.get('x-tts-provider') || 'gemini';
        const detectedLang = res.headers.get('x-tts-detected-lang') || targetLang;
        const provider =
          providerRaw === 'azure'
            ? `Azure Neural (${detectedLang.toUpperCase()})`
            : providerRaw === 'google_neural'
            ? `Google Neural (${detectedLang.toUpperCase()})`
            : `Gemini Studio (${detectedLang.toUpperCase()})`;
        audioUrlCacheRef.current.set(cacheKey, { url: objectUrl, provider });
        setProviderLabel(provider);
        const audio = new Audio(objectUrl);
        audioRef.current = audio;
        audio.onended = () => {
          setPlaying(false);
          setPaused(false);
        };
        audio.onerror = () => {
          setPlaying(false);
          setPaused(false);
        };
        await audio.play();
        setPlaying(true);
        return;
      }
    } catch {
      // fall through to Web Speech fallback only if Studio TTS server is unreachable
    } finally {
      setLoadingAudio(false);
    }

    // Graceful browser Web Speech fallback if server TTS key is not configured yet
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(scriptText);
      const hasViDiacritics = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i.test(scriptText);
      const fallbackLang = hasViDiacritics ? 'vi-VN' : 'en-US';
      utter.lang = fallbackLang;
      const voices = window.speechSynthesis.getVoices() || [];
      const matched = voices.find((v) => v.lang.toLowerCase().startsWith(fallbackLang.slice(0, 2)));
      if (matched) utter.voice = matched;
      utter.onend = () => {
        setPlaying(false);
        setPaused(false);
      };
      utter.onerror = () => {
        setPlaying(false);
        setPaused(false);
      };
      setProviderLabel(t('Giọng trình duyệt', 'Browser Speech'));
      setPlaying(true);
      window.speechSynthesis.speak(utter);
    } else {
      showToast(t('Trình duyệt hiện chưa hỗ trợ phát giọng nói.', 'Audio playback is not supported in this browser.'));
    }
  };

  if (!briefing) return null;

  return (
    <div className="rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-gradient-to-r from-[#0A2619] via-[#0F3523] to-[#122D20] text-[#F8F5EF] p-4 sm:p-5 shadow-md space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#C6A667]/20 border border-[#C6A667]/40 flex items-center justify-center shrink-0">
            <Radio className={`w-5 h-5 text-[#C6A667] ${playing ? 'animate-pulse' : ''}`} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A667] flex items-center gap-1">
                <Headphones className="w-3.5 h-3.5" />
                {t('ROAR MORNING RADIO · 60S STUDIO AUDIO', 'ROAR MORNING RADIO · 60S STUDIO AUDIO')}
              </span>
              {providerLabel && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-white/85">
                  {providerLabel}
                </span>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white">
              {t(briefing.headlineVi, `Morning Coffee Market Audio Briefing · ${briefing.updatedDate}`)}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#F8F5EF]/75 font-mono tabular-nums">
              Đắk Lắk: <strong className="text-[#E7C983]">{briefing.metrics.dakLakPrice}đ</strong> · Lâm Đồng:{' '}
              <strong className="text-[#E7C983]">{briefing.metrics.lamDongPrice}đ</strong> · London:{' '}
              <strong className="text-[#E7C983]">${briefing.metrics.londonPrice}</strong> · NY:{' '}
              <strong className="text-[#E7C983]">{briefing.metrics.nyPrice}¢</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={voiceId}
            onChange={(e) => {
              stopPlayback();
              setVoiceId(e.target.value);
            }}
            aria-label={t('Chọn giọng đọc Radio', 'Select radio voice')}
            className="px-2.5 py-2 rounded-lg bg-black/30 border border-white/20 text-xs text-white cursor-pointer"
          >
            {RADIO_VOICES.map((v) => (
              <option key={v.id} value={v.id} className="text-[#111111]">
                {t(v.labelVi, v.labelEn)}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loadingAudio}
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#D5B87B] disabled:opacity-60 text-[#111111] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            {loadingAudio ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : playing ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {loadingAudio
              ? t('Đang thu âm...', 'Synthesizing...')
              : playing
              ? t('Tạm dừng', 'Pause')
              : paused
              ? t('Nghe tiếp', 'Resume')
              : t('Nghe bản tin 60s', 'Play 60s Briefing')}
          </button>

          {(playing || paused) && (
            <button
              type="button"
              onClick={stopPlayback}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title={t('Dừng hẳn', 'Stop')}
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowScript((s) => !s)}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-[11px] font-semibold text-white/85 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            {showScript ? t('Ẩn kịch bản', 'Hide script') : t('Xem lời đọc', 'Read script')}
          </button>
        </div>
      </div>

      {showScript && (
        <p className="text-xs leading-relaxed text-[#F8F5EF]/85 bg-black/25 rounded-xl p-3.5 border border-white/10">
          “{lang === 'en' ? briefing.scriptEn : briefing.scriptVi}”
        </p>
      )}
    </div>
  );
}
