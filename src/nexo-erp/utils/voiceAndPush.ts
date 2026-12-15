import type { Language } from '../types';

export type StudioVoiceName = 'Kore' | 'Aoede' | 'Puck' | 'Fenrir' | 'Zephyr' | 'Charon';

export interface StudioVoiceOption {
  id: StudioVoiceName;
  labelVi: string;
  labelEn: string;
  toneVi: string;
  toneEn: string;
}

export const STUDIO_VOICE_OPTIONS: StudioVoiceOption[] = [
  {
    id: 'Kore',
    labelVi: 'Kore (Nữ — Chuẩn Studio)',
    labelEn: 'Kore (Female — Studio Standard)',
    toneVi: 'Ấm áp, rõ chữ, tự nhiên tiếng Việt',
    toneEn: 'Warm, articulate, natural',
  },
  {
    id: 'Aoede',
    labelVi: 'Aoede (Nữ — Nhẹ nhàng)',
    labelEn: 'Aoede (Female — Soft)',
    toneVi: 'Dịu dàng, phù hợp chăm sóc khách hàng',
    toneEn: 'Gentle, customer-care friendly',
  },
  {
    id: 'Zephyr',
    labelVi: 'Zephyr (Nữ — Năng động)',
    labelEn: 'Zephyr (Female — Bright)',
    toneVi: 'Tươi sáng, rõ ràng cho thông báo đơn hàng',
    toneEn: 'Bright, crisp for alerts',
  },
  {
    id: 'Puck',
    labelVi: 'Puck (Nam — Trẻ trung)',
    labelEn: 'Puck (Male — Energetic)',
    toneVi: 'Hoạt bát, nhanh gọn cho sales',
    toneEn: 'Lively, upbeat for sales',
  },
  {
    id: 'Fenrir',
    labelVi: 'Fenrir (Nam — Trầm ấm)',
    labelEn: 'Fenrir (Male — Deep)',
    toneVi: 'Đĩnh đạc, tin cậy cho báo cáo điều hành',
    toneEn: 'Steady, authoritative',
  },
  {
    id: 'Charon',
    labelVi: 'Charon (Nam — Chuyên nghiệp)',
    labelEn: 'Charon (Male — Professional)',
    toneVi: 'Điềm tĩnh, rõ ràng khi đọc nhắc lịch',
    toneEn: 'Calm, informative',
  },
];

export interface VoicePlaybackResult {
  engine: 'studio' | 'browser_fallback' | 'cancelled';
  voiceName?: string;
  cached?: boolean;
  reason?: string;
}

const VOICE_PREF_KEY_VI = 'kova_studio_voice_vi';
const VOICE_PREF_KEY_EN = 'kova_studio_voice_en';
const VALID_VOICES = new Set<string>(STUDIO_VOICE_OPTIONS.map((v) => v.id));

let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeSpeakToken = 0;
let gestureListenersAttached = false;
let lastPlaybackResult: VoicePlaybackResult | null = null;

// Client-side memory cache (saves free-tier API quota & makes repeated alerts instant)
const clientAudioCache = new Map<string, { bytes: Uint8Array; mimeType: string; voiceName: string }>();

export function getPreferredStudioVoice(lang: Language): StudioVoiceName {
  const fallback: StudioVoiceName = lang === 'vi' ? 'Kore' : 'Zephyr';
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(lang === 'vi' ? VOICE_PREF_KEY_VI : VOICE_PREF_KEY_EN);
    if (saved && VALID_VOICES.has(saved)) {
      return saved as StudioVoiceName;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function setPreferredStudioVoice(lang: Language, voice: StudioVoiceName): void {
  if (typeof window === 'undefined' || !VALID_VOICES.has(voice)) return;
  try {
    window.localStorage.setItem(lang === 'vi' ? VOICE_PREF_KEY_VI : VOICE_PREF_KEY_EN, voice);
  } catch {
    // ignore storage errors
  }
}

export function getLastVoicePlaybackResult(): VoicePlaybackResult | null {
  return lastPlaybackResult;
}

export function detectLikelyVietnamese(text: string): boolean {
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text)) {
    return true;
  }
  return /\b(chao|ban tin|don hang|khach hang|doanh thu|cong no|ton kho|chi nhanh|lich hen|bao cao|nhan vien|nha cung cap|thanh toan|trieu|ty dong|hom nay|ngay mai|tuan nay|thang nay|san pham)\b/i.test(
    text
  );
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtxCtor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new AudioCtxCtor();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio synchronously inside a user gesture so async /api/ai/tts
 * responses play reliably in production (Safari, iOS, Chrome autoplay policies).
 */
export function primeStudioAudioPlayback(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // will retry on next gesture
    });
  }
}

function attachGlobalAudioUnlock(): void {
  if (typeof window === 'undefined' || gestureListenersAttached) return;
  gestureListenersAttached = true;
  const unlock = () => {
    primeStudioAudioPlayback();
  };
  window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
  window.addEventListener('keydown', unlock, { passive: true, capture: true });
}

if (typeof window !== 'undefined') {
  attachGlobalAudioUnlock();
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function stopSpeaking(): void {
  activeSpeakToken += 1;
  if (activeBufferSource) {
    try {
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.removeAttribute('src');
      activeAudioEl.load();
    } catch {
      // ignore
    }
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function pickStrictBrowserVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: Language
): SpeechSynthesisVoice | undefined {
  const prefix = targetLang === 'vi' ? 'vi' : 'en';
  const exactTag = targetLang === 'vi' ? 'vi-vn' : 'en-us';
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matching.length === 0) return undefined;

  // Prefer Microsoft/Google/Apple Neural online voices over robotic local voices
  const preferred =
    matching.find(
      (v) =>
        v.lang.toLowerCase() === exactTag &&
        /hoaimy|namminh|google tiếng việt|google vietnamese|online|natural|enhanced|premium|linh|samantha/i.test(v.name)
    ) ||
    matching.find((v) => /hoaimy|namminh|google|online|natural|linh/i.test(v.name)) ||
    matching.find((v) => v.lang.toLowerCase() === exactTag) ||
    matching[0];
  return preferred;
}

function speakWithBrowserFallback(text: string, targetLang: Language, token: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (token !== activeSpeakToken) return;

  const runSpeak = () => {
    if (token !== activeSpeakToken) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang === 'vi' ? 'vi-VN' : 'en-US';
    utterance.rate = targetLang === 'vi' ? 0.98 : 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const strictVoice = pickStrictBrowserVoice(voices, targetLang);
    if (strictVoice) {
      utterance.voice = strictVoice;
    }
    window.speechSynthesis.speak(utterance);
  };

  const existingVoices = window.speechSynthesis.getVoices();
  if (existingVoices.length > 0) {
    runSpeak();
  } else {
    let spoken = false;
    const handler = () => {
      if (spoken) return;
      spoken = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', handler);
      runSpeak();
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handler);
    setTimeout(handler, 350);
  }
}

async function playAudioBytes(
  bytes: Uint8Array,
  mimeType: string,
  token: number
): Promise<boolean> {
  if (token !== activeSpeakToken) return false;

  // Strategy 1: Web Audio API (immune to async fetch autoplay expiration once AudioContext is resumed)
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
        const copy = bytes.slice().buffer;
        const decoded = await ctx.decodeAudioData(copy);
        if (token !== activeSpeakToken) return false;
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.connect(ctx.destination);
        activeBufferSource = src;
        src.onended = () => {
          if (activeBufferSource === src) activeBufferSource = null;
        };
        src.start(0);
        return true;
      }
    } catch {
      // Fall through to Blob HTMLAudioElement
    }
  }

  // Strategy 2: Blob URL via reusable HTMLAudioElement (far more reliable than huge data: URIs)
  if (token !== activeSpeakToken) return false;
  try {
    const blob = new Blob([bytes.slice()], { type: mimeType || 'audio/wav' });
    const url = URL.createObjectURL(blob);
    activeObjectUrl = url;
    if (!activeAudioEl) {
      activeAudioEl = new Audio();
    }
    const audio = activeAudioEl;
    audio.src = url;
    audio.onended = () => {
      if (activeObjectUrl === url) {
        URL.revokeObjectURL(url);
        activeObjectUrl = null;
      }
    };
    await audio.play();
    return true;
  } catch {
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
    return false;
  }
}

async function fetchStudioAudioWithRetry(
  cleanText: string,
  effectiveLang: Language,
  voiceName: StudioVoiceName
): Promise<
  | { ok: true; audioBase64: string; mimeType: string; voiceName: string; cached: boolean }
  | { ok: false; reason: string }
> {
  let lastReason = 'Không kết nối được dịch vụ giọng nói Studio.';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText.slice(0, 700),
          language: effectiveLang,
          voiceName,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok && payload?.audioBase64) {
        return {
          ok: true,
          audioBase64: String(payload.audioBase64),
          mimeType: String(payload.mimeType || 'audio/wav'),
          voiceName: String(payload.voiceName || voiceName),
          cached: Boolean(payload.cached),
        };
      }
      lastReason = String(payload?.error || `HTTP ${res.status}`);
      // Retry once on transient cold-start 502/503/504 (except missing API key)
      if (
        attempt === 0 &&
        (res.status === 502 || res.status === 503 || res.status === 504) &&
        payload?.code !== 'missing_api_key'
      ) {
        await new Promise((r) => setTimeout(r, 450));
        continue;
      }
      return { ok: false, reason: lastReason };
    } catch {
      lastReason = 'Lỗi mạng khi gọi giọng nói Studio.';
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
    }
  }
  return { ok: false, reason: lastReason };
}

/**
 * Plays text with Gemini Studio Neural TTS (/api/ai/tts), returning detailed playback status.
 * Uses synchronous AudioContext unlock + Blob playback + client cache so production plays reliably.
 */
export async function speakReminderDetailed(
  text: string,
  lang: Language = 'vi',
  overrideVoice?: StudioVoiceName
): Promise<VoicePlaybackResult> {
  const cleanText = String(text || '').trim();
  if (!cleanText || typeof window === 'undefined') {
    return { engine: 'cancelled' };
  }

  const effectiveLang: Language = detectLikelyVietnamese(cleanText)
    ? 'vi'
    : lang === 'en'
      ? 'en'
      : 'vi';
  const voiceName = overrideVoice || getPreferredStudioVoice(effectiveLang);

  // Unlock AudioContext synchronously while still inside user click gesture
  primeStudioAudioPlayback();
  stopSpeaking();
  const token = activeSpeakToken;

  const cacheKey = `${effectiveLang}::${voiceName}::${cleanText.slice(0, 700)}`;
  const cachedClient = clientAudioCache.get(cacheKey);
  if (cachedClient) {
    const played = await playAudioBytes(cachedClient.bytes, cachedClient.mimeType, token);
    if (token !== activeSpeakToken) return { engine: 'cancelled' };
    if (played) {
      const result: VoicePlaybackResult = {
        engine: 'studio',
        voiceName: cachedClient.voiceName,
        cached: true,
      };
      lastPlaybackResult = result;
      return result;
    }
  }

  const fetched = await fetchStudioAudioWithRetry(cleanText, effectiveLang, voiceName);
  if (token !== activeSpeakToken) return { engine: 'cancelled' };

  if (fetched.ok) {
    try {
      const bytes = base64ToBytes(fetched.audioBase64);
      if (clientAudioCache.size >= 48) {
        const oldestKey = clientAudioCache.keys().next().value;
        if (oldestKey) clientAudioCache.delete(oldestKey);
      }
      clientAudioCache.set(cacheKey, {
        bytes,
        mimeType: fetched.mimeType,
        voiceName: fetched.voiceName,
      });

      const played = await playAudioBytes(bytes, fetched.mimeType, token);
      if (token !== activeSpeakToken) return { engine: 'cancelled' };
      if (played) {
        const result: VoicePlaybackResult = {
          engine: 'studio',
          voiceName: fetched.voiceName,
          cached: fetched.cached,
        };
        lastPlaybackResult = result;
        return result;
      }
      speakWithBrowserFallback(cleanText, effectiveLang, token);
      const result: VoicePlaybackResult = {
        engine: 'browser_fallback',
        reason: 'Trình duyệt đang chặn tự động phát âm thanh — hãy bấm tương tác trên trang rồi thử lại.',
      };
      lastPlaybackResult = result;
      return result;
    } catch {
      // fall through to browser fallback
    }
  }

  speakWithBrowserFallback(cleanText, effectiveLang, token);
  const result: VoicePlaybackResult = {
    engine: 'browser_fallback',
    reason: fetched.ok ? 'Không giải mã được âm thanh.' : fetched.reason,
  };
  lastPlaybackResult = result;
  return result;
}

/**
 * Backwards-compatible fire-and-forget voice reader used across CRM/ERP views.
 */
export function speakReminder(text: string, lang: Language = 'vi'): boolean {
  const cleanText = String(text || '').trim();
  if (!cleanText || typeof window === 'undefined') return false;
  void speakReminderDetailed(cleanText, lang);
  return true;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function sendBrowserPushNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
    } catch {
      // Some sandboxed iframes restrict Notification constructor
    }
  }
}
