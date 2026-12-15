/**
 * Mobile External Loudspeaker Audio Session Manager (iOS Safari / PWA / WKWebView & Android Chrome)
 *
 * Why this is needed:
 * 1. On iOS Safari & installed PWAs, Web Audio API (`AudioContext`) defaults to `ambient` audio session,
 *    which is completely SILENCED whenever the hardware silent/mute switch is ON.
 * 2. Opening camera/media streams (e.g. QR scanner) can push mobile audio routing to `playAndRecord`
 *    (quiet earpiece receiver) instead of the main external loudspeaker.
 * 3. Mobile browsers suspend or mark `AudioContext` as `interrupted` when returning from background.
 *
 * Strategy:
 * - Set `navigator.audioSession.type = 'playback'` (Safari 16.4+ / iOS 17–18+) to force external speaker playback.
 * - Prime & maintain a tiny silent PCM WAV `<audio playsInline loop>` element on user gesture so older iOS /
 *   WKWebView browsers also promote the page's hardware audio session to the loud external media speaker.
 * - Track all app/game `AudioContext` instances and automatically resume them on user gestures & visibility return.
 */

interface NavigatorAudioSession {
  type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
}

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: NavigatorAudioSession;
}

const registeredContexts = new Set<AudioContext>();
let keepAliveAudio: HTMLAudioElement | null = null;
let silentWavUrl: string | null = null;
let globalUnlockInstalled = false;
let globallyMuted = false;
let sessionPrimed = false;

/**
 * Generates a tiny valid 0.4s mono 8kHz 8-bit silent PCM WAV data URL (zero audio noise, ~3.2KB).
 */
function getSilentWavDataUrl(): string {
  if (silentWavUrl) return silentWavUrl;
  const sampleRate = 8000;
  const numSamples = 3200; // 0.4s
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, 1, true); // NumChannels = 1
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // ByteRate = SampleRate * 1 * 1
  view.setUint16(32, 1, true); // BlockAlign
  view.setUint16(34, 8, true); // BitsPerSample = 8-bit unsigned PCM
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  // 8-bit unsigned PCM silence is 128 (0x80)
  for (let i = 0; i < numSamples; i++) {
    view.setUint8(44 + i, 128);
  }

  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  silentWavUrl = `data:audio/wav;base64,${btoa(binary)}`;
  return silentWavUrl;
}

function setPlaybackAudioSessionType(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as NavigatorWithAudioSession;
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Unsupported browser or restricted context
  }
}

function getOrCreateKeepAliveAudio(): HTMLAudioElement | null {
  if (typeof document === 'undefined') return null;
  if (keepAliveAudio) return keepAliveAudio;
  try {
    const el = document.createElement('audio');
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.setAttribute('x-webkit-airplay', 'allow');
    el.preload = 'auto';
    el.loop = true;
    el.muted = false;
    el.volume = 1;
    el.src = getSilentWavDataUrl();
    keepAliveAudio = el;
    return el;
  } catch {
    return null;
  }
}

function resumeContextSafe(ctx: AudioContext): void {
  try {
    const state = ctx.state as AudioContextState | 'interrupted';
    if (state === 'closed') {
      registeredContexts.delete(ctx);
      return;
    }
    if (state === 'suspended' || state === 'interrupted') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // ignore
  }
}

/**
 * Forces the browser/OS audio session into external loudspeaker `playback` mode
 * and resumes all registered Web Audio contexts.
 */
export function ensureLoudspeakerAudioSession(forcePlayKeepAlive = false): void {
  if (typeof window === 'undefined') return;

  setPlaybackAudioSessionType();

  if (!globallyMuted && (forcePlayKeepAlive || registeredContexts.size > 0 || !sessionPrimed)) {
    const el = getOrCreateKeepAliveAudio();
    if (el && (el.paused || forcePlayKeepAlive)) {
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          sessionPrimed = true;
        }).catch(() => {
          // Will succeed automatically on next user gesture
        });
      }
    }
  }

  if (!globallyMuted) {
    registeredContexts.forEach((ctx) => resumeContextSafe(ctx));
  }
}

export function pauseLoudspeakerKeepAlive(): void {
  if (keepAliveAudio && !keepAliveAudio.paused) {
    try {
      keepAliveAudio.pause();
    } catch {
      // ignore
    }
  }
}

export function setLoudspeakerMuted(muted: boolean): void {
  globallyMuted = muted;
  if (muted) {
    pauseLoudspeakerKeepAlive();
  } else {
    ensureLoudspeakerAudioSession(true);
  }
}

/**
 * Registers a Web Audio `AudioContext` so it stays unlocked & routed to external loudspeaker.
 */
export function registerLoudspeakerContext(ctx: AudioContext | null | undefined): void {
  if (!ctx || typeof window === 'undefined') return;
  registeredContexts.add(ctx);
  installGlobalLoudspeakerUnlock();
  ensureLoudspeakerAudioSession();
  resumeContextSafe(ctx);
}

/**
 * Call after closing camera streams (QR / Barcode scanner) so iOS restores external loudspeaker output.
 */
export function restoreLoudspeakerAfterCamera(): void {
  setPlaybackAudioSessionType();
  if (!globallyMuted && registeredContexts.size > 0) {
    ensureLoudspeakerAudioSession(true);
  }
}

/**
 * Installs lightweight global gesture & visibility listeners once per session.
 */
export function installGlobalLoudspeakerUnlock(): void {
  if (typeof window === 'undefined' || globalUnlockInstalled) return;
  globalUnlockInstalled = true;

  const onUserGesture = () => {
    if (globallyMuted) return;
    const needsResume = Array.from(registeredContexts).some((ctx) => {
      const st = ctx.state as AudioContextState | 'interrupted';
      return st === 'suspended' || st === 'interrupted';
    });
    if (!sessionPrimed || needsResume || (keepAliveAudio && keepAliveAudio.paused && registeredContexts.size > 0)) {
      ensureLoudspeakerAudioSession(true);
    } else {
      setPlaybackAudioSessionType();
    }
  };

  window.addEventListener('pointerdown', onUserGesture, { passive: true, capture: true });
  window.addEventListener('touchstart', onUserGesture, { passive: true, capture: true });
  window.addEventListener('click', onUserGesture, { passive: true, capture: true });
  window.addEventListener('keydown', onUserGesture, { passive: true, capture: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseLoudspeakerKeepAlive();
    } else if (!globallyMuted && registeredContexts.size > 0) {
      ensureLoudspeakerAudioSession(true);
    }
  });

  window.addEventListener('pageshow', () => {
    if (!globallyMuted && registeredContexts.size > 0) {
      ensureLoudspeakerAudioSession(true);
    }
  });
}
