import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe,
  ListVideo,
  Loader2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ensureLoudspeakerAudioSession } from '../lib/mobileLoudspeakerAudio';
import { detectSpeechLanguage, type SpeechLang, type SpeechLangMode } from '../lib/speechLanguage';

export interface ArticleAudioReaderProps {
  articleId: string;
  title: string;
  excerpt?: string;
  content: string;
  lang: 'vi' | 'en';
  readMinutes?: number;
  nextArticleTitle?: string;
  onAutoNext?: () => void;
  autoPlayOnMount?: boolean;
}

type StudioVoiceId =
  | 'kore_north'
  | 'zephyr_south'
  | 'charon_warm'
  | 'charon_south'
  | 'puck_bright'
  | 'fenrir_deep';

interface StudioVoiceOption {
  id: StudioVoiceId;
  gender: 'female' | 'male';
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  shortVi: string;
  shortEn: string;
}

interface AudioChunk {
  text: string;
  estSeconds: number;
  detectedLang: SpeechLang;
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.3, 1.5] as const;

const STUDIO_VOICES: StudioVoiceOption[] = [
  {
    id: 'kore_north',
    gender: 'female',
    labelVi: 'Nữ Miền Bắc · Truyền cảm (Mặc định)',
    labelEn: 'Kore · Editorial Female (Default)',
    descVi: 'Chuẩn phát thanh viên tin tức, mượt mà rõ chữ',
    descEn: 'Warm, articulate newsroom broadcast voice',
    shortVi: 'Nữ Bắc',
    shortEn: 'Kore (F)',
  },
  {
    id: 'zephyr_south',
    gender: 'female',
    labelVi: 'Nữ Miền Nam · Dịu dàng',
    labelEn: 'Zephyr · Warm Podcast (F)',
    descVi: 'Giọng kể chuyện êm ái, tự nhiên như podcast',
    descEn: 'Expressive, melodic coffee podcast narrator',
    shortVi: 'Nữ Nam',
    shortEn: 'Zephyr (F)',
  },
  {
    id: 'charon_warm',
    gender: 'male',
    labelVi: 'Nam Miền Bắc · Biên tập',
    labelEn: 'Charon · Deep Editorial (M)',
    descVi: 'Trầm ổn, đĩnh đạc chuẩn bản tin chuyên sâu',
    descEn: 'Calm, authoritative documentary narrator',
    shortVi: 'Nam Bắc',
    shortEn: 'Charon (M)',
  },
  {
    id: 'charon_south',
    gender: 'male',
    labelVi: 'Nam Miền Nam · Trầm ấm',
    labelEn: 'Charon · Saigon Warm (M)',
    descVi: 'Gần gũi, ấm áp phong cách podcast cà phê Sài Gòn',
    descEn: 'Friendly, mellow Southern coffee podcast host',
    shortVi: 'Nam Nam',
    shortEn: 'Saigon (M)',
  },
  {
    id: 'puck_bright',
    gender: 'male',
    labelVi: 'Nam Trẻ trung · Sinh động',
    labelEn: 'Puck · Conversational (M)',
    descVi: 'Tự nhiên, lôi cuốn, nhịp đọc giàu cảm xúc',
    descEn: 'Engaging, natural storytelling host',
    shortVi: 'Nam Trẻ',
    shortEn: 'Puck (M)',
  },
  {
    id: 'fenrir_deep',
    gender: 'male',
    labelVi: 'Nam Trầm · Kể chuyện',
    labelEn: 'Fenrir · Velvety Story (M)',
    descVi: 'Sâu lắng, thư thái như sách nói phòng thu',
    descEn: 'Rich, unhurried late-night audiobook voice',
    shortVi: 'Nam Trầm',
    shortEn: 'Fenrir (M)',
  },
];

function cleanMarkdownForNaturalSpeech(raw: string, lang: 'vi' | 'en'): string {
  let text = String(raw || '');
  text = text.replace(/<[^>]+>/g, ' ');
  text = text.replace(/!\[[^\]]*\]\([^)]+\)/g, ' ');
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  // Remove markdown table separator lines
  text = text.replace(/^\s*\|?[\s:-]+\|[\s|:-]*$/gm, '');
  // Turn markdown table rows into flowing spoken clauses
  text = text.replace(/^\s*\|(.+)\|\s*$/gm, (_, inner: string) => {
    const cells = inner
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);
    return cells.length > 0 ? `${cells.join(': ')}. ` : '';
  });
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/^>\s*/gm, '');
  text = text.replace(/^\s*[-*+]\s+/gm, '');
  text = text.replace(/^\s*\d+\.\s+/gm, '');
  text = text.replace(/[*_`~]/g, '');
  text = text
    .replace(/CO₂/g, 'CO2')
    .replace(/Mg²⁺/g, lang === 'vi' ? 'Magie' : 'Magnesium')
    .replace(/Ca²⁺/g, lang === 'vi' ? 'Canxi' : 'Calcium')
    .replace(/Na⁺/g, lang === 'vi' ? 'Natri' : 'Sodium')
    .replace(/®|™|©/g, '')
    .replace(/→|➜|⇒/g, lang === 'vi' ? ' đến ' : ' to ')
    .replace(/·|•/g, ', ');

  if (lang === 'vi') {
    text = text.replace(/(\d+)\s*°C/g, '$1 độ C');
    text = text.replace(/µm/g, 'micro mét');
    text = text.replace(/\bTDS\b/g, 'T D S');
  } else {
    text = text.replace(/(\d+)\s*°C/g, '$1 degrees Celsius');
    text = text.replace(/µm/g, 'microns');
  }
  return text.replace(/\r\n/g, '\n');
}

/**
 * Tiny 0.05s silent 8kHz mono PCM WAV data URI used synchronously inside user tap
 * handlers to unlock a reusable <audio> element on iOS Safari before async TTS fetch.
 */
const SILENT_UNLOCK_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * Group article content into fast-start, zero-stutter studio blocks:
 * - Chunk 0 (Headline + Sapo): <= 280 chars for ~2s instant startup
 * - Body chunks: ~460 chars (hard cap 620 chars) so synthesis (~3-4s) is 5x faster
 *   than playback (~18-24s), keeping lookahead prefetch 100% ready before chunk end.
 */
function buildNaturalSpeechChunks(
  title: string,
  excerpt: string | undefined,
  content: string,
  fallbackLang: 'vi' | 'en'
): AudioChunk[] {
  const chunksText: string[] = [];
  const docLang = detectSpeechLanguage(`${title || ''} ${excerpt || ''} ${(content || '').slice(0, 1200)}`, fallbackLang);

  // Chunk 0: Headline + brief Sapo for rapid first-audio start
  const cleanTitle = cleanMarkdownForNaturalSpeech(title, docLang).replace(/\s+/g, ' ').trim();
  const cleanExcerpt = cleanMarkdownForNaturalSpeech(excerpt || '', docLang).replace(/\s+/g, ' ').trim();
  const intro = [cleanTitle, cleanExcerpt]
    .filter(Boolean)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
    .join(' ');
  if (intro) {
    if (intro.length <= 280) {
      chunksText.push(intro);
    } else {
      if (cleanTitle) chunksText.push(/[.!?]$/.test(cleanTitle) ? cleanTitle : `${cleanTitle}.`);
      if (cleanExcerpt) chunksText.push(/[.!?]$/.test(cleanExcerpt) ? cleanExcerpt : `${cleanExcerpt}.`);
    }
  }

  // Body paragraphs grouped into smooth ~340-char studio blocks (~14-18s spoken audio each)
  const cleanBody = cleanMarkdownForNaturalSpeech(content, docLang);
  const paragraphs = cleanBody
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 3);

  const TARGET_CHUNK = 340;
  const HARD_CAP = 440;

  const pushOversizedParagraph = (para: string) => {
    const sentences = para
      .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ỹ0-9"“'(])/)
      .map((s) => s.trim())
      .filter(Boolean);

    let buf = '';
    for (const s of sentences) {
      if (s.length > TARGET_CHUNK) {
        if (buf) {
          chunksText.push(buf);
          buf = '';
        }
        const parts = s.split(/(?<=[,;:])\s+/);
        let sub = '';
        for (const p of parts) {
          if ((sub + ' ' + p).trim().length > TARGET_CHUNK && sub) {
            chunksText.push(sub.trim());
            sub = p;
          } else {
            sub = (sub + ' ' + p).trim();
          }
        }
        if (sub.trim()) chunksText.push(sub.trim());
        continue;
      }

      if ((buf + ' ' + s).trim().length > TARGET_CHUNK && buf) {
        chunksText.push(buf.trim());
        buf = s;
      } else {
        buf = (buf + ' ' + s).trim();
      }
    }
    if (buf.trim()) chunksText.push(buf.trim());
  };

  let acc = '';
  for (const rawPara of paragraphs) {
    const para = /[.!?]$/.test(rawPara) ? rawPara : `${rawPara}.`;
    if (para.length > TARGET_CHUNK) {
      if (acc) {
        chunksText.push(acc.trim());
        acc = '';
      }
      pushOversizedParagraph(para);
    } else if ((acc + ' ' + para).trim().length > TARGET_CHUNK && acc) {
      chunksText.push(acc.trim());
      acc = para;
    } else {
      acc = (acc + ' ' + para).trim();
    }
  }
  if (acc.trim()) chunksText.push(acc.trim());

  return chunksText.map((text) => {
    const safeText = text.slice(0, HARD_CAP);
    const chunkLang = detectSpeechLanguage(safeText, docLang);
    const wps = chunkLang === 'vi' ? 2.65 : 2.75;
    const words = Math.max(1, safeText.split(/\s+/).length);
    return {
      text: safeText,
      estSeconds: Math.max(2.0, words / wps),
      detectedLang: chunkLang,
    };
  });
}

function formatAudioTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ArticleAudioReader: React.FC<ArticleAudioReaderProps> = ({
  articleId,
  title,
  excerpt,
  content,
  lang,
  nextArticleTitle,
  onAutoNext,
  autoPlayOnMount = false,
}) => {
  const articleDetectedLang = useMemo<SpeechLang>(
    () => detectSpeechLanguage(`${title || ''} ${excerpt || ''} ${(content || '').slice(0, 1500)}`, lang),
    [title, excerpt, content, lang]
  );

  const chunks = useMemo(
    () => buildNaturalSpeechChunks(title, excerpt, content, articleDetectedLang),
    [title, excerpt, content, articleDetectedLang]
  );

  const [voiceId, setVoiceId] = useState<StudioVoiceId>('kore_north');
  const [langMode, setLangMode] = useState<SpeechLangMode>('auto');
  const [activeSpeechLang, setActiveSpeechLang] = useState<SpeechLang>(articleDetectedLang);
  const [activeTtsProvider, setActiveTtsProvider] = useState<string>('Studio AI');
  const [speed, setSpeed] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentChunkIdx, setCurrentChunkIdx] = useState<number>(0);
  const [chunkCurrentTime, setChunkCurrentTime] = useState<number>(0);
  const [realDurations, setRealDurations] = useState<Record<number, number>>({});
  const [showVoiceMenu, setShowVoiceMenu] = useState<boolean>(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState<boolean>(false);
  const [showSleepMenu, setShowSleepMenu] = useState<boolean>(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [autoNextEnabled, setAutoNextEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('roar_podcast_autonext') === '1';
    } catch {
      return false;
    }
  });
  const [autoNextCountdown, setAutoNextCountdown] = useState<number | null>(null);
  const [showFloatingBar, setShowFloatingBar] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [fallbackNotice, setFallbackNotice] = useState<string>('');
  const [browserFallbackMode, setBrowserFallbackMode] = useState<boolean>(false);

  const barContainerRef = useRef<HTMLDivElement | null>(null);
  const voiceMenuRef = useRef<HTMLDivElement | null>(null);
  const speedMenuRef = useRef<HTMLDivElement | null>(null);
  const sleepMenuRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightFetchRef = useRef<Map<string, Promise<{ url: string; detectedLang: SpeechLang; provider: string }>>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionGenRef = useRef<number>(0);
  const speedRef = useRef<number>(speed);
  const mutedRef = useRef<boolean>(muted);
  const voiceIdRef = useRef<StudioVoiceId>(voiceId);
  const langModeRef = useRef<SpeechLangMode>(langMode);
  const currentIdxRef = useRef<number>(currentChunkIdx);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const isPausedRef = useRef<boolean>(isPaused);
  const autoNextRef = useRef<boolean>(autoNextEnabled);
  const onAutoNextRef = useRef<(() => void) | undefined>(onAutoNext);

  speedRef.current = speed;
  mutedRef.current = muted;
  voiceIdRef.current = voiceId;
  langModeRef.current = langMode;
  currentIdxRef.current = currentChunkIdx;
  isPlayingRef.current = isPlaying;
  isPausedRef.current = isPaused;
  autoNextRef.current = autoNextEnabled;
  onAutoNextRef.current = onAutoNext;

  const lastFemaleVoiceRef = useRef<StudioVoiceId>('kore_north');
  const lastMaleVoiceRef = useRef<StudioVoiceId>('charon_warm');

  const activeVoice = useMemo(
    () => STUDIO_VOICES.find((v) => v.id === voiceId) || STUDIO_VOICES[0],
    [voiceId]
  );

  useEffect(() => {
    setActiveSpeechLang(langMode === 'auto' ? articleDetectedLang : langMode);
  }, [articleDetectedLang, langMode]);

  // Compute cumulative timeline using exact WAV durations where known, estimated elsewhere
  const timeline = useMemo(() => {
    let cursor = 0;
    const entries = chunks.map((chunk, idx) => {
      const dur = realDurations[idx] ?? chunk.estSeconds;
      const start = cursor;
      cursor += dur;
      return { start, end: cursor, dur };
    });
    return { entries, totalBaseSec: Math.max(1, cursor) };
  }, [chunks, realDurations]);

  const revokeAllCachedBlobs = useCallback(() => {
    for (const url of blobUrlCacheRef.current.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    blobUrlCacheRef.current.clear();
    inFlightFetchRef.current.clear();
  }, []);

  const stopAllPlayback = useCallback((resetPosition = false) => {
    sessionGenRef.current += 1;
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch {
        // ignore
      }
      abortControllerRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.ontimeupdate = null;
        audioRef.current.onloadedmetadata = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsLoading(false);
    setIsPlaying(false);
    setIsPaused(false);
    setChunkCurrentTime(0);
    if (resetPosition) {
      setCurrentChunkIdx(0);
    }
  }, []);

  // Reset & clean up blobs on article/lang change or unmount
  useEffect(() => {
    stopAllPlayback(true);
    revokeAllCachedBlobs();
    setRealDurations({});
    setErrorMsg('');
    setFallbackNotice('');
    setBrowserFallbackMode(false);
    setAutoNextCountdown(null);
    return () => {
      stopAllPlayback(false);
      revokeAllCachedBlobs();
    };
  }, [articleId, lang, stopAllPlayback, revokeAllCachedBlobs]);

  // Sleep timer countdown ticker
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      stopAllPlayback(false);
      setSleepRemainingSec(null);
      return;
    }
    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          stopAllPlayback(false);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepRemainingSec, stopAllPlayback]);

  // Podcast Auto-Next 3-second countdown ticker
  useEffect(() => {
    if (autoNextCountdown === null) return;
    if (autoNextCountdown <= 0) {
      setAutoNextCountdown(null);
      onAutoNextRef.current?.();
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoNextCountdown((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [autoNextCountdown]);

  // Close menus on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (voiceMenuRef.current && !voiceMenuRef.current.contains(e.target as Node)) {
        setShowVoiceMenu(false);
      }
      if (speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setShowSpeedMenu(false);
      }
      if (sleepMenuRef.current && !sleepMenuRef.current.contains(e.target as Node)) {
        setShowSleepMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Sticky mini-player visibility when scrolling past main bar while listening
  useEffect(() => {
    if (!isPlaying && !isPaused && !isLoading) {
      setShowFloatingBar(false);
      return;
    }
    const checkScroll = () => {
      if (!barContainerRef.current) return;
      const rect = barContainerRef.current.getBoundingClientRect();
      setShowFloatingBar(rect.bottom < 20);
    };
    checkScroll();
    window.addEventListener('scroll', checkScroll, { passive: true });
    return () => window.removeEventListener('scroll', checkScroll);
  }, [isPlaying, isPaused, isLoading]);

  // Keep native <audio> playbackRate & muted synchronized seamlessly without restarting!
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = speed;
    if ('preservesPitch' in el) {
      (el as any).preservesPitch = true;
    }
    el.muted = muted;
  }, [speed, muted]);

  const resolveChunkSpeechLang = useCallback(
    (chunk: AudioChunk, overrideMode?: SpeechLangMode): SpeechLang => {
      const mode = overrideMode ?? langModeRef.current;
      if (mode === 'vi' || mode === 'en') return mode;
      return chunk.detectedLang || articleDetectedLang;
    },
    [articleDetectedLang]
  );

  const fetchChunkAudioUrl = useCallback(
    async (
      idx: number,
      targetVoice: StudioVoiceId,
      signal?: AbortSignal,
      allowRetry = true,
      overrideLangMode?: SpeechLangMode
    ): Promise<{ url: string; detectedLang: SpeechLang; provider: string }> => {
      const chunk = chunks[idx];
      if (!chunk) throw new Error('CHUNK_OUT_OF_RANGE');

      const mode = overrideLangMode ?? langModeRef.current;
      const effectiveLang = resolveChunkSpeechLang(chunk, mode);
      const cacheKey = `${mode}|${effectiveLang}|${targetVoice}|${idx}|${chunk.text.slice(0, 48)}`;
      const cached = blobUrlCacheRef.current.get(cacheKey);
      if (cached) {
        return { url: cached, detectedLang: effectiveLang, provider: 'Studio AI' };
      }

      const inFlight = inFlightFetchRef.current.get(cacheKey);
      if (inFlight) return inFlight;

      const reqPromise = (async () => {
        const maxAttempts = allowRetry ? 3 : 1;
        let lastError: (Error & { status?: number }) | null = null;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: chunk.text,
              voiceId: targetVoice,
              lang: mode === 'auto' ? 'auto' : effectiveLang,
              forceLang: mode !== 'auto',
            }),
            signal,
          });

          if (!res.ok) {
            let errText =
              lang === 'vi'
                ? 'Không thể tải giọng đọc studio lúc này.'
                : 'Unable to load studio voice right now.';
            try {
              const payload = await res.json();
              if (payload?.error) errText = String(payload.error);
            } catch {
              // ignore non-json error body
            }
            const err = new Error(errText) as Error & { status?: number };
            err.status = res.status;
            lastError = err;

            const isTransient = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
            if (isTransient && attempt < maxAttempts) {
              const retryAfterSec = Number(res.headers.get('retry-after') || '0');
              const delayMs = Math.min(3500, Math.max(900 * attempt, retryAfterSec * 1000));
              await new Promise<void>((resolve, reject) => {
                const timer = window.setTimeout(resolve, delayMs);
                if (signal) {
                  signal.addEventListener(
                    'abort',
                    () => {
                      window.clearTimeout(timer);
                      reject(new DOMException('Aborted', 'AbortError'));
                    },
                    { once: true }
                  );
                }
              });
              continue;
            }
            throw err;
          }

          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('audio')) {
            const err = new Error(
              lang === 'vi'
                ? 'Máy chủ giọng đọc studio hiện không khả dụng trên bản tĩnh.'
                : 'Studio neural TTS server is unavailable in static preview.'
            ) as Error & { status?: number };
            err.status = 503;
            throw err;
          }

          const headerLang = res.headers.get('x-tts-detected-lang');
          const detectedLang: SpeechLang =
            headerLang === 'en' ? 'en' : headerLang === 'vi' ? 'vi' : effectiveLang;
          const providerHeader = res.headers.get('x-tts-provider') || 'gemini';
          const provider =
            providerHeader === 'azure'
              ? 'Azure Neural'
              : providerHeader === 'google_neural'
              ? 'Google Neural'
              : providerHeader === 'google_tts'
              ? 'ROAR Cloud Voice'
              : 'Gemini Studio AI';

          const blob = await res.blob();
          const objectUrl = URL.createObjectURL(blob);
          blobUrlCacheRef.current.set(cacheKey, objectUrl);
          return { url: objectUrl, detectedLang, provider };
        }

        throw lastError || new Error('TTS_FETCH_FAILED');
      })();

      inFlightFetchRef.current.set(cacheKey, reqPromise);
      try {
        return await reqPromise;
      } finally {
        inFlightFetchRef.current.delete(cacheKey);
      }
    },
    [chunks, lang, resolveChunkSpeechLang]
  );

  // Prefetch next paragraph silently once current chunk is midway (never retries to protect quota)
  const prefetchChunk = useCallback(
    (idx: number, targetVoice: StudioVoiceId) => {
      if (idx < 0 || idx >= chunks.length) return;
      fetchChunkAudioUrl(idx, targetVoice, undefined, false).catch(() => {
        // Silent prefetch failure is harmless; foreground player handles playback cleanly
      });
    },
    [chunks.length, fetchChunkAudioUrl]
  );

  // Pick the most natural available device voice matching the exact chunk language & gender
  const pickBestBrowserVoice = useCallback((targetLang: SpeechLang): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const targetPrefix = targetLang === 'vi' ? 'vi' : 'en';
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (matching.length === 0) return null;
    const currentSpec = STUDIO_VOICES.find((v) => v.id === voiceIdRef.current) || STUDIO_VOICES[0];
    const genderRe =
      currentSpec.gender === 'male'
        ? /namminh|male|david|daniel|alex|guy|andrew|ryan|mark|an\b/i
        : /hoaimy|linh|female|samantha|aria|jenny|zira|karen|victoria/i;
    const preferredGender = matching.find((v) => genderRe.test(v.name));
    if (preferredGender) return preferredGender;
    const preferred = matching.find((v) =>
      /natural|neural|google|enhanced|hoaimy|namminh|linh|samantha|aria|jenny/i.test(v.name)
    );
    return preferred || matching[0];
  }, []);

  // Browser Web Speech API fallback (last resort only; respects per-chunk auto-detected VI/EN language)
  const playBrowserFallbackFrom = useCallback(
    (startIdx: number, noticeText?: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setErrorMsg(
          lang === 'vi'
            ? 'Trình duyệt không hỗ trợ đọc giọng nói dự phòng.'
            : 'Browser fallback speech is not supported.'
        );
        return;
      }
      const clamped = Math.max(0, Math.min(chunks.length - 1, startIdx));
      const myGen = sessionGenRef.current + 1;
      sessionGenRef.current = myGen;
      window.speechSynthesis.cancel();
      setBrowserFallbackMode(true);
      setActiveTtsProvider(lang === 'vi' ? 'Dự phòng trình duyệt' : 'Device Fallback');
      setErrorMsg('');
      setFallbackNotice(
        noticeText ||
          (lang === 'vi'
            ? 'Đang phát bằng giọng đọc dự phòng tự động theo ngôn ngữ bài viết.'
            : 'Playing via language-matched device fallback voice.')
      );
      setIsLoading(false);
      setIsPlaying(true);
      setIsPaused(false);

      const speakIdx = (idx: number) => {
        if (sessionGenRef.current !== myGen) return;
        if (idx >= chunks.length) {
          setIsPlaying(false);
          setIsPaused(false);
          setCurrentChunkIdx(0);
          setChunkCurrentTime(0);
          if (autoNextRef.current && onAutoNextRef.current) {
            setAutoNextCountdown(3);
          }
          return;
        }
        const chunkLang = resolveChunkSpeechLang(chunks[idx]);
        setCurrentChunkIdx(idx);
        setActiveSpeechLang(chunkLang);
        setChunkCurrentTime(0);
        const u = new SpeechSynthesisUtterance(chunks[idx].text);
        u.lang = chunkLang === 'vi' ? 'vi-VN' : 'en-US';
        const bestVoice = pickBestBrowserVoice(chunkLang);
        if (bestVoice) u.voice = bestVoice;
        u.rate = speedRef.current;
        u.volume = mutedRef.current ? 0 : 1;
        u.onend = () => {
          if (sessionGenRef.current === myGen) speakIdx(idx + 1);
        };
        u.onerror = (e) => {
          if (sessionGenRef.current !== myGen) return;
          if (e.error === 'canceled' || e.error === 'interrupted') return;
          speakIdx(idx + 1);
        };
        window.speechSynthesis.speak(u);
      };
      speakIdx(clamped);
    },
    [chunks, lang, pickBestBrowserVoice, resolveChunkSpeechLang]
  );

  // Synchronously create & unlock a single reusable <audio> element inside user tap gestures
  // so iOS Safari never throws NotAllowedError after async TTS fetch or on chunk transitions.
  const primeAudioElementForGesture = useCallback(() => {
    ensureLoudspeakerAudioSession(true);
    let el = audioRef.current;
    if (!el) {
      el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.setAttribute('x-webkit-airplay', 'allow');
      audioRef.current = el;
    }
    if (!audioUnlockedRef.current) {
      try {
        el.muted = false;
        el.volume = 1;
        el.src = SILENT_UNLOCK_WAV;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (el && el.src === SILENT_UNLOCK_WAV) {
              el.pause();
            }
            audioUnlockedRef.current = true;
          }).catch(() => {
            // Will unlock on subsequent user gesture
          });
        } else {
          audioUnlockedRef.current = true;
        }
      } catch {
        // ignore
      }
    }
    return el;
  }, []);

  const playStudioChunk = useCallback(
    async (
      idx: number,
      seekFractionWithinChunk = 0,
      explicitVoice?: StudioVoiceId,
      explicitLangMode?: SpeechLangMode
    ) => {
      if (chunks.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(chunks.length - 1, idx));
      const targetVoice = explicitVoice || voiceIdRef.current;
      const targetLangMode = explicitLangMode || langModeRef.current;
      const effectiveChunkLang = resolveChunkSpeechLang(chunks[clampedIdx], targetLangMode);

      // Increment generation to invalidate any prior playback callbacks
      const myGen = sessionGenRef.current + 1;
      sessionGenRef.current = myGen;

      if (abortControllerRef.current) {
        try {
          abortControllerRef.current.abort();
        } catch {
          // ignore
        }
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Ensure the single reusable <audio> element exists & is unlocked on iOS Safari
      const el = primeAudioElementForGesture();
      if (el && el.src && el.src !== SILENT_UNLOCK_WAV) {
        try {
          el.onended = null;
          el.onerror = null;
          el.ontimeupdate = null;
          el.onloadedmetadata = null;
          el.pause();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }

      const currentCacheKey = `${targetLangMode}|${effectiveChunkLang}|${targetVoice}|${clampedIdx}|${chunks[clampedIdx].text.slice(0, 48)}`;
      const alreadyBuffered = blobUrlCacheRef.current.has(currentCacheKey);

      setCurrentChunkIdx(clampedIdx);
      setActiveSpeechLang(effectiveChunkLang);
      setChunkCurrentTime(0);
      setErrorMsg('');
      setFallbackNotice('');
      setBrowserFallbackMode(false);
      setIsLoading(!alreadyBuffered);
      setIsPaused(false);

      let prefetchedSecond = false;

      try {
        const fetched = await fetchChunkAudioUrl(
          clampedIdx,
          targetVoice,
          controller.signal,
          true,
          targetLangMode
        );
        if (sessionGenRef.current !== myGen) return;

        setActiveSpeechLang(fetched.detectedLang);
        setActiveTtsProvider(fetched.provider);

        el.onloadedmetadata = () => {
          if (sessionGenRef.current !== myGen) return;
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : chunks[clampedIdx].estSeconds;
          setRealDurations((prev) => (prev[clampedIdx] === dur ? prev : { ...prev, [clampedIdx]: dur }));
          if (seekFractionWithinChunk > 0 && seekFractionWithinChunk < 0.98) {
            el.currentTime = dur * seekFractionWithinChunk;
          }
        };

        el.ontimeupdate = () => {
          if (sessionGenRef.current !== myGen) return;
          const t = el.currentTime || 0;
          setChunkCurrentTime(t);
          if (!prefetchedSecond && clampedIdx + 2 < chunks.length) {
            const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : chunks[clampedIdx].estSeconds;
            if (t >= Math.min(6, dur * 0.35)) {
              prefetchedSecond = true;
              prefetchChunk(clampedIdx + 2, targetVoice);
            }
          }
        };

        el.onended = () => {
          if (sessionGenRef.current !== myGen) return;
          if (clampedIdx + 1 < chunks.length) {
            void playStudioChunk(clampedIdx + 1, 0, targetVoice, targetLangMode);
          } else {
            setIsPlaying(false);
            setIsPaused(false);
            setIsLoading(false);
            setCurrentChunkIdx(0);
            setChunkCurrentTime(0);
            if (autoNextRef.current && onAutoNextRef.current) {
              setAutoNextCountdown(3);
            }
          }
        };

        el.onerror = () => {
          if (sessionGenRef.current !== myGen) return;
          if (!el.src || el.src === SILENT_UNLOCK_WAV) return;
          setIsLoading(false);
          setIsPlaying(false);
          setErrorMsg(
            lang === 'vi'
              ? 'Không phát được đoạn âm thanh studio này, bấm Thử lại Studio.'
              : 'Could not play this studio audio segment — click Retry Studio.'
          );
        };

        try {
          el.pause();
        } catch {
          // ignore
        }
        el.src = fetched.url;
        el.load();
        el.playbackRate = speedRef.current;
        if ('preservesPitch' in el) {
          (el as any).preservesPitch = true;
        }
        el.muted = mutedRef.current;

        try {
          await el.play();
        } catch (playErr: any) {
          if (sessionGenRef.current !== myGen) return;
          if (playErr?.name === 'NotAllowedError') {
            setIsLoading(false);
            setIsPlaying(false);
            setIsPaused(true);
            setFallbackNotice(
              lang === 'vi'
                ? 'Đã tải xong giọng Studio — chạm nút Phát để tiếp tục nghe.'
                : 'Studio audio ready — tap Play to continue.'
            );
            return;
          }
          if (playErr?.name === 'AbortError') {
            return;
          }
          throw playErr;
        }

        if (sessionGenRef.current !== myGen) return;

        audioUnlockedRef.current = true;
        setIsLoading(false);
        setIsPlaying(true);
        setIsPaused(false);

        if (clampedIdx + 1 < chunks.length) {
          prefetchChunk(clampedIdx + 1, targetVoice);
        }

        if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
          try {
            const voiceLabel = STUDIO_VOICES.find((v) => v.id === targetVoice);
            navigator.mediaSession.metadata = new MediaMetadata({
              title: title || 'ROAR COFFEE Journal',
              artist: voiceLabel
                ? `ROAR Studio (${fetched.detectedLang.toUpperCase()}) · ${lang === 'vi' ? voiceLabel.shortVi : voiceLabel.shortEn}`
                : 'ROAR COFFEE Studio',
              album: lang === 'vi' ? 'Tạp chí ROAR COFFEE' : 'ROAR COFFEE Journal',
            });
            navigator.mediaSession.playbackState = 'playing';
          } catch {
            // ignore unsupported MediaMetadata
          }
        }
      } catch (err: any) {
        if (sessionGenRef.current !== myGen || err?.name === 'AbortError') return;
        const status = typeof err?.status === 'number' ? err.status : 0;
        // Only engage browser fallback if the Studio TTS server explicitly reports unavailability/rate-limit
        const canAutoFallback =
          typeof window !== 'undefined' &&
          'speechSynthesis' in window &&
          (status === 429 || status === 503 || status === 404);

        if (canAutoFallback) {
          playBrowserFallbackFrom(
            clampedIdx,
            lang === 'vi'
              ? 'Phòng thu Studio AI đang tạm bận — đã tự động chuyển sang giọng dự phòng đúng ngôn ngữ bài viết.'
              : 'Studio AI voice is temporarily busy — switched to language-matched fallback voice.'
          );
          return;
        }

        setIsLoading(false);
        setIsPlaying(false);
        setIsPaused(false);
        setErrorMsg(
          err?.message ||
            (lang === 'vi'
              ? 'Không thể kết nối giọng đọc studio AI lúc này. Nhấn Thử lại Studio.'
              : 'Unable to reach studio AI voice right now. Click Retry Studio.')
        );
      }
    },
    [
      chunks,
      fetchChunkAudioUrl,
      prefetchChunk,
      playBrowserFallbackFrom,
      primeAudioElementForGesture,
      resolveChunkSpeechLang,
      lang,
      title,
    ]
  );

  // Seamless Podcast Auto-Play when navigated from previous article via Auto-Next
  useEffect(() => {
    if (!autoPlayOnMount) return;
    const t = window.setTimeout(() => {
      void playStudioChunk(0);
    }, 350);
    return () => window.clearTimeout(t);
  }, [autoPlayOnMount, articleId, playStudioChunk]);

  const handleToggleAutoNext = useCallback(() => {
    setAutoNextEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('roar_podcast_autonext', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isLoading) return;

    if (browserFallbackMode && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (isPlaying) {
        window.speechSynthesis.pause();
        setIsPlaying(false);
        setIsPaused(true);
      } else if (isPaused) {
        window.speechSynthesis.resume();
        setIsPlaying(true);
        setIsPaused(false);
      } else {
        playBrowserFallbackFrom(currentIdxRef.current);
      }
      return;
    }

    const el = audioRef.current;
    if (isPlaying && el && !el.paused) {
      el.pause();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }

    if (isPaused && el && el.src && el.src !== SILENT_UNLOCK_WAV) {
      ensureLoudspeakerAudioSession(true);
      el.playbackRate = speedRef.current;
      el.muted = mutedRef.current;
      el.play()
        .then(() => {
          audioUnlockedRef.current = true;
          setFallbackNotice('');
          setIsPlaying(true);
          setIsPaused(false);
        })
        .catch(() => {
          void playStudioChunk(currentIdxRef.current);
        });
      return;
    }

    primeAudioElementForGesture();
    void playStudioChunk(currentIdxRef.current);
  }, [isLoading, browserFallbackMode, isPlaying, isPaused, playStudioChunk, playBrowserFallbackFrom, primeAudioElementForGesture]);

  const handleSelectSpeed = useCallback((nextSpeed: number) => {
    setSpeed(nextSpeed);
    speedRef.current = nextSpeed;
    setShowSpeedMenu(false);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  }, []);

  const handleSelectVoice = useCallback(
    (nextVoice: StudioVoiceId) => {
      const spec = STUDIO_VOICES.find((v) => v.id === nextVoice);
      if (spec?.gender === 'male') lastMaleVoiceRef.current = nextVoice;
      else if (spec?.gender === 'female') lastFemaleVoiceRef.current = nextVoice;
      setVoiceId(nextVoice);
      voiceIdRef.current = nextVoice;
      setShowVoiceMenu(false);
      setRealDurations({});
      if (isPlayingRef.current || isPausedRef.current) {
        void playStudioChunk(currentIdxRef.current, 0, nextVoice);
      }
    },
    [playStudioChunk]
  );

  const handleToggleGender = useCallback(
    (targetGender: 'female' | 'male') => {
      if (activeVoice.gender === targetGender) return;
      const nextVoice = targetGender === 'male' ? lastMaleVoiceRef.current : lastFemaleVoiceRef.current;
      handleSelectVoice(nextVoice);
    },
    [activeVoice.gender, handleSelectVoice]
  );

  const handleCycleLangMode = useCallback(() => {
    const order: SpeechLangMode[] = ['auto', 'vi', 'en'];
    const nextMode = order[(order.indexOf(langModeRef.current) + 1) % order.length];
    setLangMode(nextMode);
    langModeRef.current = nextMode;
    setRealDurations({});
    if (isPlayingRef.current || isPausedRef.current) {
      void playStudioChunk(currentIdxRef.current, 0, voiceIdRef.current, nextMode);
    }
  }, [playStudioChunk]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
  }, []);

  const handleSkipChunk = useCallback(
    (delta: number) => {
      const nextIdx = Math.max(0, Math.min(chunks.length - 1, currentIdxRef.current + delta));
      if (browserFallbackMode) {
        playBrowserFallbackFrom(nextIdx);
        return;
      }
      if (isPlayingRef.current || isPausedRef.current || isLoading) {
        void playStudioChunk(nextIdx);
      } else {
        setCurrentChunkIdx(nextIdx);
        setChunkCurrentTime(0);
      }
    },
    [chunks.length, browserFallbackMode, isLoading, playStudioChunk, playBrowserFallbackFrom]
  );

  const handleSeekRatio = useCallback(
    (ratio: number) => {
      if (chunks.length === 0) return;
      const clampedRatio = Math.max(0, Math.min(1, ratio));
      const targetBaseSec = clampedRatio * timeline.totalBaseSec;
      let targetIdx = timeline.entries.findIndex(
        (entry) => targetBaseSec >= entry.start && targetBaseSec <= entry.end
      );
      if (targetIdx < 0) targetIdx = chunks.length - 1;

      const entry = timeline.entries[targetIdx];
      const fracWithinChunk =
        entry && entry.dur > 0 ? Math.max(0, Math.min(0.95, (targetBaseSec - entry.start) / entry.dur)) : 0;

      // Instant seek inside the currently loaded <audio> element!
      if (
        !browserFallbackMode &&
        targetIdx === currentIdxRef.current &&
        audioRef.current &&
        audioRef.current.src &&
        Number.isFinite(audioRef.current.duration) &&
        audioRef.current.duration > 0
      ) {
        audioRef.current.currentTime = audioRef.current.duration * fracWithinChunk;
        setChunkCurrentTime(audioRef.current.currentTime);
        return;
      }

      if (browserFallbackMode) {
        playBrowserFallbackFrom(targetIdx);
      } else if (isPlayingRef.current || isPausedRef.current) {
        void playStudioChunk(targetIdx, fracWithinChunk);
      } else {
        setCurrentChunkIdx(targetIdx);
        setChunkCurrentTime(entry ? entry.dur * fracWithinChunk : 0);
      }
    },
    [chunks.length, timeline, browserFallbackMode, playStudioChunk, playBrowserFallbackFrom]
  );

  const currentEntry = timeline.entries[currentChunkIdx];
  const currentBaseSec = Math.min(
    timeline.totalBaseSec,
    (currentEntry?.start || 0) + Math.min(currentEntry?.dur || 0, chunkCurrentTime)
  );
  const totalAdjustedSec = timeline.totalBaseSec / Math.max(0.5, speed);
  const currentAdjustedSec = currentBaseSec / Math.max(0.5, speed);
  const progressPct =
    totalAdjustedSec > 0 ? Math.min(100, Math.max(0, (currentAdjustedSec / totalAdjustedSec) * 100)) : 0;

  return (
    <>
      {/* Main Inline Dân Trí-Style Studio Neural Audio Player */}
      <div
        ref={barContainerRef}
        className="rounded-xl border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#132019] px-3.5 py-2.5 sm:px-4 sm:py-3 transition-colors"
        role="region"
        aria-label={lang === 'vi' ? 'Trình đọc báo audio giọng studio' : 'Studio audio article reader'}
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3">
          {/* Primary Play / Loading / Pause Button */}
          <button
            type="button"
            onClick={handleTogglePlay}
            className="w-10 h-10 rounded-full bg-[#00552B] hover:bg-[#004221] dark:bg-[#C6A667] dark:hover:bg-[#b59454] text-white dark:text-[#111111] flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00552B]"
            aria-label={
              isLoading
                ? lang === 'vi'
                  ? 'Đang chuẩn bị giọng đọc'
                  : 'Preparing voice'
                : isPlaying
                ? lang === 'vi'
                  ? 'Tạm dừng đọc bài'
                  : 'Pause article audio'
                : lang === 'vi'
                ? 'Nghe đọc bài viết'
                : 'Listen to article'
            }
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          {/* Status Label + Scrubber Rail + Tabular Time */}
          <div className="flex-1 min-w-[180px] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] whitespace-nowrap">
                  {isLoading
                    ? lang === 'vi'
                      ? `Đang tạo giọng ${activeSpeechLang === 'vi' ? 'Việt' : 'Anh'} Studio...`
                      : `Synthesizing ${activeSpeechLang === 'vi' ? 'Vietnamese' : 'English'} Studio...`
                    : isPlaying
                    ? `${activeTtsProvider} · ${activeSpeechLang === 'vi' ? 'Tiếng Việt' : 'English'}`
                    : isPaused
                    ? lang === 'vi'
                      ? `Đã tạm dừng · ${activeSpeechLang === 'vi' ? 'Tiếng Việt' : 'English'}`
                      : `Paused · ${activeSpeechLang === 'vi' ? 'Vietnamese' : 'English'}`
                    : lang === 'vi'
                    ? `Đọc báo Studio AI · Tự động (${activeSpeechLang === 'vi' ? 'VI' : 'EN'})`
                    : `Listen · Studio AI (${activeSpeechLang === 'vi' ? 'VI' : 'EN'})`}
                </span>

                {/* Subtle animated waveform strictly while audio is actively playing */}
                {isPlaying && (
                  <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                    <span className="w-[2.5px] h-2 bg-[#00552B] dark:bg-[#C6A667] rounded-full animate-bounce [animation-duration:0.6s]" />
                    <span className="w-[2.5px] h-3 bg-[#00552B] dark:bg-[#C6A667] rounded-full animate-bounce [animation-duration:0.45s] [animation-delay:0.12s]" />
                    <span className="w-[2.5px] h-1.5 bg-[#00552B] dark:bg-[#C6A667] rounded-full animate-bounce [animation-duration:0.55s] [animation-delay:0.22s]" />
                  </span>
                )}

                {(isPlaying || isPaused || isLoading) && chunks.length > 1 && (
                  <span className="hidden md:inline text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 font-mono tabular-nums whitespace-nowrap">
                    · {lang === 'vi' ? 'Đoạn' : 'Part'} {currentChunkIdx + 1}/{chunks.length}
                  </span>
                )}
              </div>

              <span className="text-[11px] font-mono tabular-nums text-[#202020]/70 dark:text-[#F1EFEA]/70 whitespace-nowrap shrink-0">
                {formatAudioTime(currentAdjustedSec)} / {formatAudioTime(totalAdjustedSec)}
              </span>
            </div>

            {/* Interactive Scrubber */}
            <div className="relative flex items-center h-4">
              <div className="w-full h-1.5 rounded-full bg-[#202020]/12 dark:bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progressPct * 10)}
                onChange={(e) => handleSeekRatio(Number(e.target.value) / 1000)}
                aria-label={lang === 'vi' ? 'Tua tiến độ đọc bài' : 'Seek audio progress'}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Right Controls: Skip, Speed, Studio Voice Selector, Mute, Stop */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => handleSkipChunk(-1)}
              disabled={currentChunkIdx <= 0}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:bg-[#202020]/8 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer transition-colors"
              title={lang === 'vi' ? 'Lùi đoạn trước' : 'Previous section'}
              aria-label={lang === 'vi' ? 'Lùi đoạn trước' : 'Previous section'}
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleSkipChunk(1)}
              disabled={currentChunkIdx >= chunks.length - 1}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:bg-[#202020]/8 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer transition-colors"
              title={lang === 'vi' ? 'Sang đoạn kế tiếp' : 'Next section'}
              aria-label={lang === 'vi' ? 'Sang đoạn kế tiếp' : 'Next section'}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            {/* Playback Speed Menu */}
            <div ref={speedMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowSpeedMenu((v) => !v);
                  setShowVoiceMenu(false);
                }}
                className="h-8 px-2 rounded-lg border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#192820] text-xs font-mono font-semibold tabular-nums text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                title={lang === 'vi' ? 'Tốc độ đọc' : 'Playback speed'}
              >
                {speed}x
              </button>
              {showSpeedMenu && (
                <div className="absolute right-0 mt-1.5 w-28 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14211B] shadow-lg py-1 z-30">
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectSpeed(opt)}
                      className={`w-full px-3 py-1.5 text-left text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                        speed === opt
                          ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] font-bold'
                          : 'text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                      }`}
                    >
                      {opt}x {opt === 1 ? (lang === 'vi' ? '(Chuẩn)' : '(Std)') : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Auto / VI / EN Speech Language Detection Toggle */}
            <button
              type="button"
              onClick={handleCycleLangMode}
              className="h-8 px-2 rounded-lg border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#192820] text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:border-[#00552B] dark:hover:border-[#C6A667] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              title={
                lang === 'vi'
                  ? 'Chế độ ngôn ngữ đọc: Tự động phát hiện Tiếng Việt / Tiếng Anh (nhấn để đổi)'
                  : 'Speech language mode: Auto-detect Vietnamese / English (click to switch)'
              }
            >
              <Globe className="w-3 h-3" />
              <span>
                {langMode === 'auto'
                  ? `Auto·${activeSpeechLang.toUpperCase()}`
                  : langMode.toUpperCase()}
              </span>
            </button>

            {/* Quick Female / Male Voice Toggle (Default: Female kore_north) */}
            <div
              className="inline-flex items-center p-0.5 rounded-lg border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#192820] shrink-0"
              role="group"
              aria-label={lang === 'vi' ? 'Chọn giọng nữ hoặc giọng nam' : 'Select female or male voice'}
            >
              <button
                type="button"
                onClick={() => handleToggleGender('female')}
                className={`h-7 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeVoice.gender === 'female'
                    ? 'bg-[#00552B] dark:bg-[#C6A667] text-white dark:text-[#111111]'
                    : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                }`}
                aria-pressed={activeVoice.gender === 'female'}
              >
                {lang === 'vi' ? 'Nữ' : 'Female'}
              </button>
              <button
                type="button"
                onClick={() => handleToggleGender('male')}
                className={`h-7 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeVoice.gender === 'male'
                    ? 'bg-[#00552B] dark:bg-[#C6A667] text-white dark:text-[#111111]'
                    : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                }`}
                aria-pressed={activeVoice.gender === 'male'}
              >
                {lang === 'vi' ? 'Nam' : 'Male'}
              </button>
            </div>

            {/* Studio Narrator Voice Menu (Grouped Female & Male) */}
            <div ref={voiceMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowVoiceMenu((v) => !v);
                  setShowSpeedMenu(false);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#192820] text-xs font-medium text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                title={lang === 'vi' ? 'Chọn chi tiết chất giọng phòng thu' : 'Select studio narrator'}
              >
                <span>{lang === 'vi' ? activeVoice.shortVi : activeVoice.shortEn}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
              {showVoiceMenu && (
                <div className="absolute right-0 mt-1.5 w-72 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14211B] shadow-xl py-1 z-30 max-h-80 overflow-y-auto">
                  {(['female', 'male'] as const).map((groupGender) => (
                    <div key={groupGender}>
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60 bg-[#F8F5EF]/70 dark:bg-white/5 border-y first:border-t-0 border-[#202020]/8 dark:border-white/10">
                        {groupGender === 'female'
                          ? lang === 'vi'
                            ? 'Giọng Nữ (Mặc định)'
                            : 'Female Voices (Default)'
                          : lang === 'vi'
                          ? 'Giọng Nam Studio'
                          : 'Male Studio Voices'}
                      </div>
                      {STUDIO_VOICES.filter((v) => v.gender === groupGender).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleSelectVoice(v.id)}
                          className={`w-full px-3 py-2 text-left cursor-pointer transition-colors ${
                            activeVoice.id === v.id
                              ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667]'
                              : 'text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="text-xs font-semibold">{lang === 'vi' ? v.labelVi : v.labelEn}</div>
                          <div className="text-[11px] opacity-65 mt-0.5">{lang === 'vi' ? v.descVi : v.descEn}</div>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sleep Timer (15 / 30 / 45 min) */}
            <div ref={sleepMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowSleepMenu((v) => !v);
                  setShowVoiceMenu(false);
                  setShowSpeedMenu(false);
                }}
                className={`h-8 px-2 rounded-lg border text-xs font-mono tabular-nums inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  sleepRemainingSec !== null
                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] font-semibold'
                    : 'border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#192820] text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                }`}
                title={lang === 'vi' ? 'Hẹn giờ tắt Podcast' : 'Podcast sleep timer'}
                aria-label={lang === 'vi' ? 'Hẹn giờ tắt Podcast' : 'Podcast sleep timer'}
              >
                <Moon className="w-3.5 h-3.5" />
                {sleepRemainingSec !== null && <span>{Math.ceil(sleepRemainingSec / 60)}m</span>}
              </button>
              {showSleepMenu && (
                <div className="absolute right-0 mt-1.5 w-36 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14211B] shadow-lg py-1 z-30">
                  <div className="px-3 py-1 text-[10px] font-semibold text-[#202020]/55 dark:text-[#F1EFEA]/55 border-b border-[#202020]/8 dark:border-white/10">
                    {lang === 'vi' ? 'Hẹn giờ tắt' : 'Sleep timer'}
                  </div>
                  {[0, 15, 30, 45].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setSleepRemainingSec(mins === 0 ? null : mins * 60);
                        setShowSleepMenu(false);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:bg-[#F8F5EF] dark:hover:bg-white/5 cursor-pointer"
                    >
                      {mins === 0
                        ? lang === 'vi'
                          ? 'Tắt hẹn giờ'
                          : 'Off'
                        : lang === 'vi'
                        ? `${mins} phút`
                        : `${mins} min`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Podcast Auto-Next Toggle */}
            {onAutoNext && (
              <button
                type="button"
                onClick={handleToggleAutoNext}
                className={`h-8 px-2 rounded-lg border text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  autoNextEnabled
                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] font-semibold'
                    : 'border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#192820] text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                }`}
                title={
                  lang === 'vi'
                    ? 'Chế độ Podcast: Tự động phát bài tiếp theo'
                    : 'Podcast mode: Auto-play next article'
                }
                aria-pressed={autoNextEnabled}
              >
                <ListVideo className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{lang === 'vi' ? 'Liên hoàn' : 'Auto-Next'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:bg-[#202020]/8 dark:hover:bg-white/10 cursor-pointer transition-colors"
              title={muted ? (lang === 'vi' ? 'Bật âm lượng' : 'Unmute') : lang === 'vi' ? 'Tắt tiếng' : 'Mute'}
              aria-label={muted ? (lang === 'vi' ? 'Bật âm lượng' : 'Unmute') : lang === 'vi' ? 'Tắt tiếng' : 'Mute'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-red-500" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            {(isPlaying || isPaused || currentChunkIdx > 0) && (
              <button
                type="button"
                onClick={() => stopAllPlayback(true)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:bg-[#202020]/8 dark:hover:bg-white/10 cursor-pointer transition-colors"
                title={lang === 'vi' ? 'Dừng và đọc lại từ đầu' : 'Stop & restart'}
                aria-label={lang === 'vi' ? 'Dừng và đọc lại từ đầu' : 'Stop & restart'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Podcast Auto-Next 3-second countdown strip */}
        {autoNextCountdown !== null && nextArticleTitle && (
          <div className="mt-2 pt-2 border-t border-[#00552B]/15 dark:border-[#C6A667]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#00552B] dark:text-[#C6A667] font-medium truncate">
              {lang === 'vi'
                ? `Đang chuyển sang bài tiếp theo sau ${autoNextCountdown}s: ${nextArticleTitle}`
                : `Playing next article in ${autoNextCountdown}s: ${nextArticleTitle}`}
            </span>
            <button
              type="button"
              onClick={() => setAutoNextCountdown(null)}
              className="px-2.5 py-1 rounded-md border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold cursor-pointer hover:bg-[#202020]/5"
            >
              {lang === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
          </div>
        )}

        {/* Current reading line preview while listening */}
        {(isPlaying || isPaused) && chunks[currentChunkIdx]?.text && (
          <div className="mt-2 pt-2 border-t border-[#202020]/8 dark:border-white/8 text-[12px] text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-1 italic">
            “{chunks[currentChunkIdx].text}”
          </div>
        )}

        {/* Calm notice when seamlessly playing via browser fallback, with 1-click return to Studio AI */}
        {browserFallbackMode && fallbackNotice && !errorMsg && (
          <div className="mt-2 pt-2 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#00552B] dark:text-[#C6A667]">
            <span>{fallbackNotice}</span>
            <button
              type="button"
              onClick={() => void playStudioChunk(currentChunkIdx)}
              className="px-2.5 py-1 rounded-md border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-white/80 dark:bg-[#192820] font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {lang === 'vi' ? 'Chuyển lại giọng Studio' : 'Switch back to Studio voice'}
            </button>
          </div>
        )}

        {/* Transparent error display + quick retry & fallback actions */}
        {errorMsg && (
          <div className="mt-2 pt-2 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-300">
            <span>{errorMsg}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void playStudioChunk(currentChunkIdx)}
                className="px-2.5 py-1 rounded-md border border-[#00552B]/30 dark:border-[#C6A667]/35 bg-white dark:bg-[#192820] text-[#00552B] dark:text-[#C6A667] font-semibold hover:underline cursor-pointer whitespace-nowrap"
              >
                {lang === 'vi' ? 'Thử lại Studio' : 'Retry Studio'}
              </button>
              <button
                type="button"
                onClick={() => playBrowserFallbackFrom(currentChunkIdx)}
                className="px-2.5 py-1 rounded-md border border-amber-700/30 dark:border-amber-300/30 bg-amber-50 dark:bg-amber-950/40 font-semibold hover:underline cursor-pointer whitespace-nowrap"
              >
                {lang === 'vi' ? 'Nghe giọng dự phòng' : 'Use fallback voice'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compact Sticky Mini-Player when scrolled down while listening */}
      {showFloatingBar && (isPlaying || isPaused || isLoading) && (
        <div
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,620px)] rounded-full border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-white/95 dark:bg-[#111E17]/95 backdrop-blur-md shadow-xl px-3 py-2 flex items-center gap-2.5"
          role="region"
          aria-label={lang === 'vi' ? 'Thanh đọc audio thu gọn' : 'Mini audio reader'}
        >
          <button
            type="button"
            onClick={handleTogglePlay}
            className="w-8 h-8 rounded-full bg-[#00552B] dark:bg-[#C6A667] text-white dark:text-[#111111] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label={isPlaying ? (lang === 'vi' ? 'Tạm dừng' : 'Pause') : lang === 'vi' ? 'Tiếp tục' : 'Resume'}
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                {title}
              </span>
              <span className="font-mono tabular-nums text-[#202020]/65 dark:text-[#F1EFEA]/65 shrink-0">
                {formatAudioTime(currentAdjustedSec)} / {formatAudioTime(totalAdjustedSec)}
              </span>
            </div>
            <div className="mt-1 w-full h-1 rounded-full bg-[#202020]/12 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const idx = SPEED_OPTIONS.indexOf(speed as (typeof SPEED_OPTIONS)[number]);
              const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
              handleSelectSpeed(next);
            }}
            className="px-2 py-1 rounded-full bg-[#F8F5EF] dark:bg-white/10 text-[11px] font-mono font-semibold tabular-nums text-[#202020] dark:text-[#F1EFEA] cursor-pointer shrink-0"
            title={lang === 'vi' ? 'Đổi tốc độ đọc' : 'Cycle speed'}
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={() => stopAllPlayback(true)}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:bg-[#202020]/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
            title={lang === 'vi' ? 'Tắt đọc bài' : 'Stop listening'}
            aria-label={lang === 'vi' ? 'Tắt đọc bài' : 'Stop listening'}
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
        </div>
      )}
    </>
  );
};
