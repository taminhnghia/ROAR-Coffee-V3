import { gameSound } from '../components/games/RoarGamesSound';
import { roarGameThemeMusic } from '../components/games/RoarGameThemeMusic';
import { stereoArcadeAudio } from '../components/games/RoarStereoArcadeAudio';

/**
 * Universal Pause/Resume controller for all 74 ROAR mini-games.
 *
 * When paused:
 * - Suspends all queued `requestAnimationFrame` loops cleanly (holding callbacks in a synthetic map
 *   so `cancelAnimationFrame` continues to work reliably) and compensates timestamps on resume
 *   so physics/timers never experience a huge delta-time spike.
 * - Pauses active BGM across all 3 audio engines (`roarGameThemeMusic`, `gameSound`, `stereoArcadeAudio`)
 *   and resumes cleanly when the player taps Resume.
 */

type PauseListener = (paused: boolean) => void;

const listeners = new Set<PauseListener>();
let pausedState = false;
let pauseStartedAt = 0;
let accumulatedPauseMs = 0;
let rafPatched = false;
let syntheticIdCounter = 1_000_000;

let nativeRAF: typeof window.requestAnimationFrame | null = null;
let nativeCAF: typeof window.cancelAnimationFrame | null = null;

// Callbacks deferred while the game is paused
const heldCallbacks = new Map<number, FrameRequestCallback>();
// Mapping syntheticId -> active nativeId when unpaused
const activeNativeIds = new Map<number, number>();

function ensureRafPatched(): void {
  if (rafPatched || typeof window === 'undefined') return;
  rafPatched = true;
  nativeRAF = window.requestAnimationFrame.bind(window);
  nativeCAF = window.cancelAnimationFrame.bind(window);

  window.requestAnimationFrame = (callback: FrameRequestCallback): number => {
    const id = ++syntheticIdCounter;
    if (pausedState) {
      heldCallbacks.set(id, callback);
      return id;
    }
    const nativeId = nativeRAF!((ts: number) => {
      activeNativeIds.delete(id);
      if (pausedState) {
        heldCallbacks.set(id, callback);
        return;
      }
      callback(Math.max(0, ts - accumulatedPauseMs));
    });
    activeNativeIds.set(id, nativeId);
    return id;
  };

  window.cancelAnimationFrame = (id: number): void => {
    if (heldCallbacks.has(id)) {
      heldCallbacks.delete(id);
      return;
    }
    const nativeId = activeNativeIds.get(id);
    if (nativeId !== undefined) {
      activeNativeIds.delete(id);
      nativeCAF!(nativeId);
      return;
    }
    nativeCAF!(id);
  };
}

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn(pausedState);
    } catch {
      // ignore listener errors
    }
  });
}

export function isGamePaused(): boolean {
  return pausedState;
}

export function subscribeGamePause(listener: PauseListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setGamePaused(nextPaused: boolean): void {
  if (typeof window === 'undefined') return;
  ensureRafPatched();

  if (nextPaused === pausedState) return;
  pausedState = nextPaused;

  if (nextPaused) {
    pauseStartedAt = performance.now();
    roarGameThemeMusic.pauseTheme();
    gameSound.pauseActiveBgm();
    stereoArcadeAudio.pauseBgm();
    notifyListeners();
    return;
  }

  // Resume: accumulate paused duration so game loops get seamless timestamps
  if (pauseStartedAt > 0) {
    accumulatedPauseMs += Math.max(0, performance.now() - pauseStartedAt);
    pauseStartedAt = 0;
  }

  roarGameThemeMusic.resumeTheme();
  gameSound.resumeActiveBgm();
  stereoArcadeAudio.resumeBgm();

  // Flush all held RAF callbacks cleanly on the next native frame
  if (nativeRAF && heldCallbacks.size > 0) {
    const pending = Array.from(heldCallbacks.entries());
    heldCallbacks.clear();
    for (const [id, cb] of pending) {
      const nativeId = nativeRAF((ts: number) => {
        activeNativeIds.delete(id);
        if (pausedState) {
          heldCallbacks.set(id, cb);
          return;
        }
        cb(Math.max(0, ts - accumulatedPauseMs));
      });
      activeNativeIds.set(id, nativeId);
    }
  }

  notifyListeners();
}

export function toggleGamePause(): boolean {
  setGamePaused(!pausedState);
  return pausedState;
}

export function resetGamePauseState(): void {
  if (pausedState) {
    setGamePaused(false);
  }
}
