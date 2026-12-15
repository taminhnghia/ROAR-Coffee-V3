// Pro Stereo Multi-Track BGM Sequencer & Spatial SFX Synthesizer for ROAR Flagship Arcade
// Pure Web Audio API (zero external audio files, zero latency):
// - True StereoPannerNode L/R spatial positioning for SFX and wide stereo BGM layers
// - 5 switchable multi-channel procedural soundtracks (Drums + Bass + Chords + Dynamic Lead)
// - Real-time combo/fever intensity layer that blooms automatically during streaks
// - Synced with global ROAR Stage Cinema VFX Overlay & Haptic Feedback Engine

import { gameSound } from './RoarGamesSound';
import { roarGameThemeMusic } from './RoarGameThemeMusic';
import {
  ensureLoudspeakerAudioSession,
  registerLoudspeakerContext,
} from '../../lib/mobileLoudspeakerAudio';

export type BgmTrackId = 'synthwave' | 'funk' | 'tropical' | 'futurebass' | 'disco' | 'lofi' | 'dnb' | 'off';

export interface BgmTrackMeta {
  id: BgmTrackId;
  labelVi: string;
  labelEn: string;
  bpm: number;
}

export const BGM_TRACK_LIST: BgmTrackMeta[] = [
  { id: 'futurebass', labelVi: 'Future Bass Bùng Nổ', labelEn: 'Hyper Future Bass', bpm: 136 },
  { id: 'disco', labelVi: 'Nu-Disco Sôi Động', labelEn: 'Nu-Disco Groove', bpm: 124 },
  { id: 'synthwave', labelVi: 'Synthwave Neon', labelEn: 'Neon Synthwave', bpm: 128 },
  { id: 'funk', labelVi: 'Funky Sôi Động', labelEn: 'Funky Bounce', bpm: 116 },
  { id: 'tropical', labelVi: 'Tropical House', labelEn: 'Tropical House', bpm: 112 },
  { id: 'lofi', labelVi: 'Lo-Fi Café Chill', labelEn: 'Lo-Fi Café Jazz', bpm: 88 },
  { id: 'dnb', labelVi: 'Cyber Drum & Bass', labelEn: 'Cyber DnB', bpm: 156 },
  { id: 'off', labelVi: 'Tắt nhạc nền', labelEn: 'BGM Off', bpm: 0 },
];

interface TrackPattern {
  bpm: number;
  bassNotes: number[]; // 16 steps (0 = rest), MIDI notes
  chordProg: number[][]; // 4 bars of MIDI triads/7ths
  leadNotes: number[]; // 16 steps (0 = rest)
  arpNotes: number[]; // 16 steps for high-intensity combo/fever layer
  kickSteps: number[]; // 16-step pattern (0..1)
  snareSteps: number[]; // 16-step pattern
  hatSteps: number[]; // 16-step pattern
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  chordWave: OscillatorType;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PATTERNS: Record<Exclude<BgmTrackId, 'off'>, TrackPattern> = {
  synthwave: {
    bpm: 128,
    // A minor -> F -> C -> G driving 80s neon pulse
    bassNotes: [45, 45, 57, 45, 41, 41, 53, 41, 48, 48, 60, 48, 43, 43, 55, 47],
    chordProg: [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [60, 64, 67, 71],
      [55, 59, 62, 67],
    ],
    leadNotes: [72, 0, 76, 0, 79, 0, 76, 72, 74, 0, 72, 0, 69, 0, 71, 72],
    arpNotes: [81, 84, 88, 84, 77, 81, 84, 81, 84, 88, 91, 88, 79, 83, 86, 91],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.35],
    hatSteps: [0.3, 0.2, 0.7, 0.2, 0.3, 0.2, 0.7, 0.3, 0.3, 0.2, 0.7, 0.2, 0.3, 0.4, 0.75, 0.35],
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    chordWave: 'triangle',
  },
  funk: {
    bpm: 116,
    // E minor funky slap groove
    bassNotes: [40, 0, 52, 43, 0, 45, 47, 0, 40, 0, 52, 47, 45, 0, 43, 42],
    chordProg: [
      [64, 67, 71, 74],
      [62, 66, 69, 72],
      [60, 64, 67, 71],
      [59, 62, 66, 69],
    ],
    leadNotes: [76, 0, 79, 81, 0, 79, 76, 0, 74, 76, 0, 71, 0, 74, 76, 0],
    arpNotes: [88, 0, 91, 0, 86, 88, 91, 0, 83, 86, 88, 91, 95, 0, 91, 88],
    kickSteps: [1, 0, 0, 0.55, 0, 0, 0.85, 0, 1, 0, 0.45, 0, 0, 0.7, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0.3, 0, 0, 0, 0, 1, 0, 0.35, 0],
    hatSteps: [0.65, 0.25, 0.55, 0.25, 0.7, 0.25, 0.55, 0.4, 0.65, 0.25, 0.55, 0.25, 0.7, 0.3, 0.6, 0.4],
    bassWave: 'triangle',
    leadWave: 'square',
    chordWave: 'sine',
  },
  tropical: {
    bpm: 112,
    // Sunny F major / D minor tropical pluck
    bassNotes: [41, 0, 0, 41, 45, 0, 41, 0, 38, 0, 0, 38, 43, 0, 48, 0],
    chordProg: [
      [65, 69, 72, 76],
      [62, 65, 69, 72],
      [67, 70, 74, 77],
      [60, 64, 67, 70],
    ],
    leadNotes: [77, 0, 81, 0, 84, 81, 0, 79, 77, 0, 74, 0, 76, 77, 79, 0],
    arpNotes: [89, 84, 81, 84, 86, 81, 77, 81, 82, 86, 89, 86, 84, 88, 91, 88],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 0.75, 0, 0, 0, 0, 0, 0, 0, 0.75, 0, 0, 0],
    hatSteps: [0, 0, 0.6, 0.2, 0, 0, 0.6, 0.25, 0, 0, 0.6, 0.2, 0, 0.3, 0.65, 0.2],
    bassWave: 'sine',
    leadWave: 'triangle',
    chordWave: 'triangle',
  },
  lofi: {
    bpm: 88,
    // Cozy Cmaj9 - Am9 - Dm9 - G13 coffee shop groove
    bassNotes: [48, 0, 0, 52, 45, 0, 0, 48, 50, 0, 0, 53, 43, 0, 47, 0],
    chordProg: [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [62, 65, 69, 72],
      [55, 59, 62, 65],
    ],
    leadNotes: [76, 0, 0, 74, 72, 0, 71, 0, 74, 0, 76, 0, 79, 0, 76, 0],
    arpNotes: [84, 0, 88, 0, 83, 0, 84, 0, 86, 0, 89, 0, 88, 0, 86, 84],
    kickSteps: [0.85, 0, 0, 0, 0, 0, 0.5, 0, 0.75, 0, 0.45, 0, 0, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 0.7, 0, 0, 0, 0, 0, 0, 0, 0.7, 0, 0, 0.25],
    hatSteps: [0.35, 0, 0.3, 0.2, 0.4, 0, 0.3, 0.2, 0.35, 0, 0.3, 0.2, 0.4, 0.15, 0.35, 0.2],
    bassWave: 'sine',
    leadWave: 'sine',
    chordWave: 'sine',
  },
  dnb: {
    bpm: 156,
    // Adrenaline F#m - D - A - E sci-fi starfighter breakbeat
    bassNotes: [42, 0, 42, 54, 0, 42, 45, 0, 38, 0, 38, 50, 45, 0, 40, 44],
    chordProg: [
      [54, 57, 61, 64],
      [50, 54, 57, 61],
      [57, 61, 64, 68],
      [52, 56, 59, 64],
    ],
    leadNotes: [78, 0, 81, 85, 0, 81, 78, 76, 74, 0, 78, 81, 80, 0, 76, 78],
    arpNotes: [85, 88, 90, 93, 86, 90, 93, 97, 88, 93, 97, 100, 92, 95, 99, 102],
    kickSteps: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0.3, 0, 0.25, 0, 0, 1, 0, 0, 0.4],
    hatSteps: [0.5, 0.3, 0.7, 0.3, 0.5, 0.3, 0.7, 0.4, 0.5, 0.3, 0.7, 0.3, 0.5, 0.4, 0.8, 0.45],
    bassWave: 'sawtooth',
    leadWave: 'square',
    chordWave: 'sawtooth',
  },
  futurebass: {
    bpm: 136,
    // Uplifting Cmaj7 - Am7 - Fmaj7 - G euphoric bounce
    bassNotes: [48, 0, 60, 48, 45, 0, 57, 45, 41, 0, 53, 41, 43, 0, 55, 47],
    chordProg: [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [55, 59, 62, 67],
    ],
    leadNotes: [76, 0, 79, 84, 0, 79, 76, 72, 74, 0, 76, 79, 84, 0, 81, 79],
    arpNotes: [84, 88, 91, 96, 81, 84, 88, 91, 77, 81, 84, 88, 79, 83, 86, 91],
    kickSteps: [1, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0.9, 0, 0, 0, 0.5, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0.3, 0],
    hatSteps: [0.4, 0.25, 0.75, 0.3, 0.4, 0.25, 0.75, 0.35, 0.4, 0.25, 0.75, 0.3, 0.4, 0.4, 0.85, 0.4],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    chordWave: 'sawtooth',
  },
  disco: {
    bpm: 124,
    // Catchy G major / Em Nu-Disco groove with octave bass
    bassNotes: [43, 55, 43, 55, 40, 52, 40, 52, 45, 57, 45, 57, 38, 50, 43, 50],
    chordProg: [
      [55, 59, 62, 66],
      [52, 55, 59, 62],
      [57, 60, 64, 67],
      [50, 54, 57, 60],
    ],
    leadNotes: [74, 0, 76, 79, 0, 81, 79, 76, 74, 76, 0, 79, 83, 0, 81, 79],
    arpNotes: [79, 83, 86, 91, 76, 79, 83, 88, 81, 84, 88, 93, 74, 78, 81, 86],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.4],
    hatSteps: [0.35, 0.2, 0.85, 0.2, 0.35, 0.2, 0.85, 0.25, 0.35, 0.2, 0.85, 0.2, 0.35, 0.3, 0.9, 0.3],
    bassWave: 'triangle',
    leadWave: 'triangle',
    chordWave: 'sawtooth',
  },
};

class RoarStereoArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;

  private muted = false;
  private currentTrack: BgmTrackId = 'synthwave';
  private bgmPlaying = false;
  private intensity = 0; // 0..1 drives high-energy combo arp layer
  private stepIdx = 0;
  private barIdx = 0;
  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private pausedForGame = false;

  constructor() {
    gameSound.onBeforeBgmStart(() => {
      this.stopBgm();
    });
    roarGameThemeMusic.onBeforeStart(() => {
      this.stopBgm();
    });
  }

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    ensureLoudspeakerAudioSession();
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.buildMasterBus(this.ctx);
      registerLoudspeakerContext(this.ctx);
    }
    const state = this.ctx.state as AudioContextState | 'interrupted';
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    ensureLoudspeakerAudioSession(true);
    this.ensure();
  }

  private buildMasterBus(ctx: AudioContext) {
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -13;
      comp.knee.value = 16;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;

      const master = ctx.createGain();
      master.gain.value = 0.88;

      const bgm = ctx.createGain();
      bgm.gain.value = 0.46;

      const sfx = ctx.createGain();
      sfx.gain.value = 0.92;

      bgm.connect(master);
      sfx.connect(master);
      master.connect(comp);
      comp.connect(ctx.destination);

      // Decorrelated Stereo Hall Reverb for lush spatial width
      const len = Math.floor(ctx.sampleRate * 0.85);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const decay = Math.pow(1 - i / len, 2.7);
          data[i] = (Math.random() * 2 - 1) * decay * 0.34;
        }
      }
      const convolver = ctx.createConvolver();
      convolver.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.24;
      const send = ctx.createGain();
      send.gain.value = 1;
      send.connect(convolver);
      convolver.connect(wet);
      wet.connect(comp);

      this.masterGain = master;
      this.bgmGain = bgm;
      this.sfxGain = sfx;
      this.reverbSend = send;
    } catch {
      this.masterGain = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.reverbSend = null;
    }
  }

  private createPanner(ctx: AudioContext, pan: number): AudioNode {
    const clamped = Math.max(-1, Math.min(1, pan));
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamped;
      return p;
    }
    const g = ctx.createGain();
    g.gain.value = 1;
    return g;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.88, this.ctx.currentTime, 0.02);
    }
    if (mute) {
      this.pauseScheduler();
    } else if (this.bgmPlaying && this.currentTrack !== 'off') {
      this.resumeScheduler();
    }
  }

  public getTrack(): BgmTrackId {
    return this.currentTrack;
  }

  public setIntensity(level: number): void {
    this.intensity = Math.max(0, Math.min(1, level));
  }

  public startBgm(track?: BgmTrackId): void {
    if (track) this.currentTrack = track;
    this.pausedForGame = false;
    if (this.currentTrack === 'off') {
      this.bgmPlaying = false;
      this.pauseScheduler();
      return;
    }
    // Guarantee zero overlap with 74-game theme synth or 8-channel DJ engine
    roarGameThemeMusic.stopTheme();
    gameSound.stopAllBgm();
    this.bgmPlaying = true;
    if (this.muted) {
      this.pauseScheduler();
      return;
    }
    const ctx = this.ensure();
    if (!ctx) return;
    this.resumeScheduler();
  }

  public switchTrack(track: BgmTrackId): void {
    this.currentTrack = track;
    if (track === 'off') {
      this.pauseScheduler();
      return;
    }
    if (this.bgmPlaying && !this.muted) {
      roarGameThemeMusic.stopTheme();
      gameSound.stopAllBgm();
      const ctx = this.ensure();
      if (ctx) {
        this.stepIdx = 0;
        this.barIdx = 0;
        this.nextNoteTime = ctx.currentTime + 0.04;
        this.resumeScheduler();
      }
    }
  }

  public stopBgm(): void {
    this.bgmPlaying = false;
    this.pausedForGame = false;
    this.intensity = 0;
    this.pauseScheduler();
  }

  public pauseBgm(): void {
    if (!this.bgmPlaying) return;
    this.pausedForGame = true;
    this.pauseScheduler();
  }

  public resumeBgm(): void {
    if (!this.pausedForGame) return;
    this.pausedForGame = false;
    if (this.bgmPlaying && !this.muted && this.currentTrack !== 'off') {
      const ctx = this.ensure();
      if (ctx) {
        this.nextNoteTime = ctx.currentTime + 0.04;
        this.resumeScheduler();
      }
    }
  }

  private pauseScheduler(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private resumeScheduler(): void {
    if (this.schedulerTimer !== null) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.nextNoteTime = Math.max(ctx.currentTime + 0.03, this.nextNoteTime);
    this.schedulerTimer = window.setInterval(() => this.tickScheduler(), 25);
  }

  private tickScheduler(): void {
    if (!this.bgmPlaying || this.muted || this.currentTrack === 'off') {
      this.pauseScheduler();
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const pat = PATTERNS[this.currentTrack];
    const stepDur = 60 / pat.bpm / 4; // 16th note duration

    // Lookahead 110ms for rock-solid jitter-free timing
    while (this.nextNoteTime < ctx.currentTime + 0.11) {
      this.scheduleStep(ctx, pat, this.stepIdx, this.barIdx, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIdx = (this.stepIdx + 1) % 16;
      if (this.stepIdx === 0) {
        this.barIdx = (this.barIdx + 1) % 4;
      }
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    pat: TrackPattern,
    step: number,
    bar: number,
    time: number,
    stepDur: number
  ): void {
    const dest = this.bgmGain || ctx.destination;

    // 1. Kick (center punch)
    const kVel = pat.kickSteps[step];
    if (kVel > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.28 * kVel, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + 0.18);
    }

    // 2. Snare / Clap (subtle stereo spread)
    const sVel = pat.snareSteps[step];
    if (sVel > 0) {
      this.scheduleNoise(ctx, dest, time, 0.11, 1850, 'bandpass', 0.12 * sVel, 900, step % 8 === 4 ? -0.14 : 0.14);
      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, time);
      body.frequency.exponentialRampToValueAtTime(105, time + 0.06);
      bg.gain.setValueAtTime(0.09 * sVel, time);
      bg.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
      body.connect(bg);
      bg.connect(dest);
      body.start(time);
      body.stop(time + 0.09);
    }

    // 3. Hi-Hat (panned stereo right-left shimmer)
    const hVel = pat.hatSteps[step];
    if (hVel > 0) {
      const pan = step % 2 === 0 ? 0.28 : -0.22;
      this.scheduleNoise(ctx, dest, time, 0.045, 6800, 'highpass', 0.045 * hVel, 4500, pan);
    }

    // 4. Bassline (warm center-low with dynamic lowpass)
    const bassMidi = pat.bassNotes[step];
    if (bassMidi > 0) {
      const freq = midiToFreq(bassMidi);
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = pat.bassWave;
      osc.frequency.setValueAtTime(freq, time);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(680 + this.intensity * 420, time);
      flt.frequency.exponentialRampToValueAtTime(240, time + stepDur * 1.4);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.14, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.45);
      osc.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + stepDur * 1.55);
    }

    // 5. Wide Stereo Chords on bar beat 0 & beat 8
    if (step === 0 || step === 8) {
      const chord = pat.chordProg[bar % pat.chordProg.length];
      chord.forEach((midi, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const panner = this.createPanner(ctx, idx % 2 === 0 ? -0.58 : 0.58);
        osc.type = pat.chordWave;
        osc.frequency.setValueAtTime(midiToFreq(midi), time);
        osc.detune.setValueAtTime(idx % 2 === 0 ? -5 : 5, time);
        const dur = stepDur * 7.2;
        g.gain.setValueAtTime(0.0005, time);
        g.gain.linearRampToValueAtTime(0.036, time + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
        osc.connect(g);
        g.connect(panner);
        panner.connect(dest);
        if (this.reverbSend) panner.connect(this.reverbSend);
        osc.start(time);
        osc.stop(time + dur + 0.04);
      });
    }

    // 6. Stereo Lead Melody
    const leadMidi = pat.leadNotes[step];
    if (leadMidi > 0) {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const panner = this.createPanner(ctx, Math.sin(step * 0.7) * 0.42);
      osc.type = pat.leadWave;
      osc.frequency.setValueAtTime(midiToFreq(leadMidi), time);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400 + this.intensity * 1600, time);
      flt.frequency.exponentialRampToValueAtTime(900, time + stepDur * 1.8);
      g.gain.setValueAtTime(0.0005, time);
      g.gain.linearRampToValueAtTime(0.055, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, time + stepDur * 1.9);
      osc.connect(flt);
      flt.connect(g);
      g.connect(panner);
      panner.connect(dest);
      if (this.reverbSend) panner.connect(this.reverbSend);
      osc.start(time);
      osc.stop(time + stepDur * 2.0);
    }

    // 7. Dynamic Fever / High-Combo Shimmer Arpeggio Layer (fades in when intensity > 0.25)
    if (this.intensity > 0.25) {
      const arpMidi = pat.arpNotes[step];
      if (arpMidi > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const panner = this.createPanner(ctx, step % 2 === 0 ? -0.75 : 0.75);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(arpMidi), time);
        const amp = 0.042 * ((this.intensity - 0.25) / 0.75);
        g.gain.setValueAtTime(0.0005, time);
        g.gain.linearRampToValueAtTime(amp, time + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0006, time + stepDur * 0.9);
        osc.connect(g);
        g.connect(panner);
        panner.connect(dest);
        if (this.reverbSend) panner.connect(this.reverbSend);
        osc.start(time);
        osc.stop(time + stepDur);
      }
    }
  }

  private scheduleNoise(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    dur: number,
    startFreq: number,
    filterType: BiquadFilterType,
    gainVal: number,
    endFreq?: number,
    pan = 0
  ) {
    try {
      const count = Math.max(128, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, count, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < count; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(startFreq, time);
      if (endFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), time + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0006, time + dur);
      const panner = this.createPanner(ctx, pan);
      src.connect(flt);
      flt.connect(g);
      g.connect(panner);
      panner.connect(dest);
      src.start(time);
      src.stop(time + dur + 0.02);
    } catch {
      // ignore
    }
  }

  private sfxTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gainVal: number,
    pan = 0,
    delay = 0,
    reverb = false
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const panner = this.createPanner(ctx, pan);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.008, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(panner);
    panner.connect(this.sfxGain || ctx.destination);
    if (reverb && this.reverbSend) panner.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private sfxSweep(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    gainVal: number,
    pan = 0,
    delay = 0,
    reverb = false
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const panner = this.createPanner(ctx, pan);
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), now + dur);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.01, dur * 0.18));
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(panner);
    panner.connect(this.sfxGain || ctx.destination);
    if (reverb && this.reverbSend) panner.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private sfxNoise(
    dur: number,
    f0: number,
    type: BiquadFilterType,
    gainVal: number,
    pan = 0,
    f1?: number,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.scheduleNoise(ctx, this.sfxGain || ctx.destination, ctx.currentTime + delay, dur, f0, type, gainVal, f1, pan);
  }

  public haptic(ms = 12): void {
    try {
      if (!this.muted && gameSound.hapticsEnabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore
    }
  }

  // ===== 1. BASKETBALL (DUNK RUSH) =====
  public basketShoot(pan = 0): void {
    this.sfxSweep(220, 520, 0.14, 'triangle', 0.11, pan);
    this.sfxNoise(0.11, 1400, 'bandpass', 0.05, pan, 2600);
    this.haptic(10);
  }

  public basketRim(pan = 0, strength = 0.7): void {
    const s = Math.max(0.25, Math.min(1, strength));
    this.sfxSweep(390, 140, 0.12, 'triangle', 0.14 * s, pan);
    this.sfxTone(780, 0.08, 'sine', 0.07 * s, pan);
    this.sfxNoise(0.06, 2200, 'bandpass', 0.07 * s, pan, 900);
    this.haptic(14);
  }

  public basketSwish(pan = 0, streak = 1): void {
    // Silky net swish + ascending celebratory chord
    this.sfxNoise(0.22, 3400, 'bandpass', 0.13, pan, 1200);
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const base = scale[Math.min(Math.max(0, streak - 1), scale.length - 1)];
    this.sfxTone(base, 0.18, 'triangle', 0.11, pan, 0.02, true);
    this.sfxTone(base * 1.25, 0.22, 'sine', 0.09, pan * 0.6, 0.065, true);
    if (streak >= 3) {
      this.sfxTone(base * 1.5, 0.28, 'triangle', 0.1, -pan * 0.5, 0.11, true);
      gameSound.emitVfx('combo', Math.min(1.5, 0.9 + streak * 0.12), '#FDE047', `ON FIRE ×${streak}!`);
    } else if (streak >= 2) {
      gameSound.emitVfx('combo', 0.85, '#34D399', 'SWISH!');
    }
    this.haptic(streak >= 3 ? 28 : 18);
  }

  // ===== 2. NEON SABER (BEAT SLASHER) =====
  public saberSlice(pan = 0, combo = 1, perfect = true): void {
    const scale = [440, 493.88, 554.37, 659.25, 739.99, 880, 987.77, 1108.73];
    const f = scale[Math.min(combo % scale.length, scale.length - 1)];
    // Plasma blade whoosh + crisp crystal shatter
    this.sfxSweep(perfect ? 1200 : 800, perfect ? 260 : 210, 0.11, 'sawtooth', 0.1, pan);
    this.sfxNoise(0.09, 4200, 'highpass', 0.09, pan, 1400);
    this.sfxTone(f, 0.15, 'triangle', perfect ? 0.12 : 0.08, pan, 0.015, true);
    if (perfect) {
      this.sfxTone(f * 1.5, 0.19, 'sine', 0.09, pan * 0.7, 0.04, true);
      if (combo >= 5 && combo % 5 === 0) {
        gameSound.emitVfx('lightning', 1.15, '#22D3EE', `OVERDRIVE ×${combo}!`);
      }
    }
    this.haptic(perfect ? 18 : 10);
  }

  public saberBomb(pan = 0): void {
    gameSound.emitVfx('explosion', 1.35, '#EF4444', 'BOOM!');
    this.sfxSweep(180, 32, 0.42, 'sawtooth', 0.18, pan);
    this.sfxNoise(0.38, 1200, 'lowpass', 0.17, pan, 120);
    this.haptic(45);
  }

  public saberMiss(pan = 0): void {
    this.sfxSweep(210, 88, 0.18, 'sawtooth', 0.09, pan);
    this.haptic(20);
  }

  // ===== 3. SMASH COURT (PICKLEBALL / BADMINTON) =====
  public smashPaddle(pan = 0, isPower = false): void {
    this.sfxSweep(isPower ? 640 : 480, isPower ? 140 : 180, isPower ? 0.14 : 0.08, 'triangle', isPower ? 0.16 : 0.11, pan);
    this.sfxNoise(0.055, isPower ? 3200 : 2100, 'bandpass', isPower ? 0.11 : 0.07, pan, 800);
    if (isPower) {
      this.sfxTone(880, 0.12, 'sine', 0.08, pan, 0.01, true);
      gameSound.emitVfx('lightning', 1.05, '#FACC15', 'POWER SMASH!');
    }
    this.haptic(isPower ? 26 : 12);
  }

  public smashBounce(pan = 0): void {
    this.sfxSweep(310, 135, 0.06, 'sine', 0.09, pan);
  }

  public smashPoint(won: boolean): void {
    if (won) {
      gameSound.emitVfx('combo', 1.15, '#34D399', 'ACE POINT!');
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.sfxTone(f, 0.24, 'triangle', 0.095, (i - 1.5) * 0.35, i * 0.055, true);
      });
      this.sfxNoise(0.3, 2400, 'bandpass', 0.06, 0, 1200, 0.12);
      this.haptic(26);
    } else {
      this.sfxSweep(320, 140, 0.26, 'sawtooth', 0.09, 0);
      this.haptic(30);
    }
  }

  // ===== 4. HEXA SORT 3D =====
  public hexPlace(pan = 0): void {
    this.sfxSweep(280, 160, 0.075, 'sine', 0.11, pan);
    this.sfxTone(520, 0.06, 'triangle', 0.06, pan);
    this.haptic(10);
  }

  public hexFlip(pan = 0, step = 0): void {
    // Ascending pentatonic marimba flip wave!
    const penta = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
    const f = penta[Math.min(step, penta.length - 1)];
    this.sfxTone(f, 0.11, 'sine', 0.095, pan, 0, true);
    this.sfxTone(f * 2, 0.06, 'triangle', 0.035, pan, 0);
  }

  public hexClear(pan = 0, combo = 1): void {
    gameSound.emitVfx(combo >= 3 ? 'lightning' : 'combo', Math.min(1.45, 0.9 + combo * 0.15), '#34D399', combo >= 3 ? `HEXA ×${combo}!` : 'CLEAR!');
    const base = 523.25 * (1 + Math.min(combo - 1, 4) * 0.12);
    [1, 1.25, 1.5, 2].forEach((mult, i) => {
      this.sfxTone(base * mult, 0.3, 'triangle', 0.1, pan * (i % 2 === 0 ? 1 : -1), i * 0.045, true);
    });
    this.sfxNoise(0.18, 4500, 'highpass', 0.06, pan, 2000, 0.06);
    this.haptic(28);
  }

  // ===== 5. ASTRO BLASTER (GALAXY SHOOTER) =====
  public astroLaser(pan = 0, level = 1): void {
    this.sfxSweep(860 + level * 140, 260, 0.075, level >= 3 ? 'sawtooth' : 'triangle', 0.055, pan);
  }

  public astroHit(pan = 0): void {
    this.sfxSweep(420, 180, 0.045, 'square', 0.05, pan);
  }

  public astroExplode(pan = 0, big = false): void {
    if (big) gameSound.emitVfx('explosion', 1.4, '#FB923C', 'MEGA BLAST!');
    this.sfxSweep(big ? 165 : 220, big ? 28 : 48, big ? 0.5 : 0.22, 'sawtooth', big ? 0.18 : 0.11, pan);
    this.sfxNoise(big ? 0.45 : 0.2, big ? 1300 : 2000, 'lowpass', big ? 0.16 : 0.1, pan, 110);
    if (big) {
      this.sfxSweep(110, 24, 0.55, 'sine', 0.2, 0);
    }
    this.haptic(big ? 45 : 14);
  }

  public astroPowerup(pan = 0): void {
    gameSound.emitVfx('combo', 1.0, '#38BDF8', 'POWER UP!');
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.sfxTone(f, 0.16, 'triangle', 0.095, pan, i * 0.045, true);
    });
    this.haptic(20);
  }

  public astroBossWarn(): void {
    gameSound.emitVfx('boss', 1.4, '#EF4444', 'BOSS WAVE!');
    for (let i = 0; i < 3; i++) {
      this.sfxSweep(420, 240, 0.22, 'sawtooth', 0.12, i % 2 === 0 ? -0.5 : 0.5, i * 0.28);
    }
    this.haptic(35);
  }

  // ===== 6. ROAR SUIKA DROP (NUTS & CACAO MERGE) =====
  public suikaDrop(pan = 0): void {
    this.sfxSweep(360, 210, 0.09, 'sine', 0.085, pan);
    this.sfxTone(540, 0.04, 'triangle', 0.04, pan);
    this.haptic(8);
  }

  public suikaMerge(tier = 1, combo = 1, pan = 0): void {
    const scale = [330, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const base = scale[Math.min(tier, scale.length - 1)] * (1 + Math.min(combo - 1, 5) * 0.07);
    this.sfxTone(base, 0.19, 'triangle', 0.13, pan, 0, true);
    this.sfxTone(base * 1.5, 0.14, 'sine', 0.085, pan * 0.7, 0.035, true);
    if (tier >= 5 || combo >= 2) {
      gameSound.emitVfx(tier >= 6 ? 'explosion' : 'combo', Math.min(1.45, 0.85 + tier * 0.09), '#FACC15', combo >= 2 ? `MERGE ×${combo}!` : 'GOLDEN MERGE!');
      this.sfxTone(base * 2, 0.24, 'sine', 0.08, -pan * 0.6, 0.06, true);
      this.sfxNoise(0.11, 5200, 'highpass', 0.045, pan, 2600, 0.04);
    }
    this.haptic(tier >= 5 ? 26 : 14);
  }

  public suikaFever(): void {
    gameSound.emitVfx('lightning', 1.45, '#FDE047', 'FEVER 2X!');
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.sfxTone(f, 0.28, 'sawtooth', 0.075, (i - 2) * 0.35, i * 0.045, true);
    });
    this.haptic(34);
  }

  // ===== 7. ROAR PENALTY KING 3D =====
  public penaltyWhistle(): void {
    this.sfxTone(2860, 0.16, 'sine', 0.07, 0, 0, true);
    this.sfxTone(2920, 0.16, 'sine', 0.06, 0.2, 0.01, true);
    this.sfxTone(2860, 0.22, 'sine', 0.07, -0.2, 0.2, true);
  }

  public penaltyKick(pan = 0, power = 1): void {
    this.sfxSweep(185 * (0.85 + power * 0.25), 42, 0.16, 'sine', 0.2, pan);
    this.sfxNoise(0.12, 1600, 'bandpass', 0.13, pan, 420);
    this.haptic(22);
  }

  public penaltyGoal(pan = 0): void {
    gameSound.emitVfx('victory', 1.35, '#FDE047', 'GOAL!!!');
    // Net swish + stadium crowd roar + brass chord!
    this.sfxNoise(0.28, 3400, 'bandpass', 0.11, pan, 1200);
    this.sfxNoise(0.65, 900, 'bandpass', 0.11, 0, 500, 0.08);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.sfxTone(f, 0.42, 'triangle', 0.11, (i - 1.5) * 0.35, 0.06 + i * 0.05, true);
    });
    this.haptic(36);
  }

  public penaltySave(pan = 0): void {
    gameSound.emitVfx('impact', 1.0, '#38BDF8', 'SUPER SAVE!');
    this.sfxSweep(260, 95, 0.13, 'triangle', 0.16, pan);
    this.sfxNoise(0.16, 1800, 'lowpass', 0.14, pan, 300);
    this.sfxTone(620, 0.14, 'sine', 0.08, pan, 0.04);
    this.haptic(24);
  }

  public penaltyPost(pan = 0): void {
    gameSound.emitVfx('impact', 1.15, '#FB923C', 'CLANG!');
    this.sfxTone(740, 0.35, 'triangle', 0.16, pan, 0, true);
    this.sfxTone(1112, 0.26, 'sine', 0.11, pan, 0.01, true);
    this.haptic(28);
  }

  // ===== 8. ROAR NUT & CACAO SORT =====
  public sortPick(pan = 0): void {
    this.sfxTone(760, 0.075, 'sine', 0.085, pan, 0, true);
    this.sfxTone(1140, 0.05, 'triangle', 0.045, pan, 0.02);
    this.haptic(10);
  }

  public sortPour(pan = 0, step = 0): void {
    const notes = [440, 523.25, 587.33, 659.25, 783.99, 880];
    const f = notes[Math.min(step, notes.length - 1)];
    this.sfxTone(f, 0.12, 'sine', 0.09, pan, 0, true);
    this.sfxNoise(0.065, 3800, 'bandpass', 0.04, pan, 1900);
    this.haptic(8);
  }

  public sortBottleDone(pan = 0): void {
    gameSound.emitVfx('combo', 1.15, '#C6A667', 'PERFECT JAR!');
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.sfxTone(f, 0.24, 'triangle', 0.095, pan * 0.5 + (i - 2) * 0.18, i * 0.04, true);
    });
    this.haptic(26);
  }

  // ===== 9. ROAR DART MASTER 501 =====
  public dartThrow(pan = 0): void {
    this.sfxNoise(0.11, 4600, 'highpass', 0.075, pan, 1400);
    this.sfxSweep(540, 220, 0.09, 'sine', 0.05, pan);
  }

  public dartStick(pan = 0, mult = 1): void {
    // Crisp sisal board thud + multiplier shimmer
    this.sfxSweep(150, 52, 0.09, 'sine', 0.18, pan);
    this.sfxNoise(0.05, 1200, 'lowpass', 0.1, pan, 350);
    if (mult >= 2) {
      gameSound.emitVfx('combo', mult === 3 ? 1.3 : 0.95, mult === 3 ? '#FDE047' : '#34D399', mult === 3 ? 'TRIPLE ×3!' : 'DOUBLE ×2!');
      const f = mult === 3 ? 880 : 659.25;
      this.sfxTone(f, 0.18, 'triangle', 0.11, pan, 0.03, true);
      this.sfxTone(f * 1.25, 0.2, 'sine', 0.09, -pan * 0.5, 0.075, true);
    }
    this.haptic(mult >= 2 ? 22 : 12);
  }

  public dartBullseye(): void {
    gameSound.emitVfx('lightning', 1.5, '#FDE047', 'BULLSEYE 50!');
    this.sfxSweep(180, 48, 0.11, 'sine', 0.2, 0);
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
      this.sfxTone(f, 0.34, 'triangle', 0.11, (i - 2) * 0.35, 0.03 + i * 0.045, true);
    });
    this.haptic(36);
  }

  public dartBust(): void {
    this.sfxSweep(280, 130, 0.24, 'sawtooth', 0.11, 0);
    this.haptic(24);
  }

  // ===== 10. ROAR RHYTHM CHEF (CAFE COUNTER RUSH) =====
  public chefPrep(pan = 0, step = 0): void {
    const notes = [440, 523.25, 659.25, 783.99, 987.77];
    const f = notes[Math.min(step, notes.length - 1)];
    this.sfxTone(f, 0.1, 'triangle', 0.095, pan, 0, true);
    this.sfxNoise(0.05, 4200, 'highpass', 0.04, pan, 2000);
    this.haptic(10);
  }

  public chefBell(): void {
    this.sfxTone(1760, 0.28, 'sine', 0.11, 0.15, 0, true);
    this.sfxTone(2637, 0.22, 'sine', 0.07, -0.15, 0.02, true);
    this.haptic(18);
  }

  public chefServe(pan = 0, combo = 1): void {
    if (combo >= 2) {
      gameSound.emitVfx('combo', Math.min(1.4, 0.85 + combo * 0.12), '#FACC15', `ORDER ×${combo}!`);
    }
    this.chefBell();
    const boost = 1 + Math.min(combo - 1, 5) * 0.08;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      this.sfxTone(f * boost, 0.2, 'triangle', 0.095, pan * 0.5 + (i - 1) * 0.25, 0.05 + i * 0.04, true);
    });
    this.haptic(24);
  }

  public chefMistake(): void {
    this.sfxSweep(240, 120, 0.18, 'sawtooth', 0.1, 0);
    this.haptic(22);
  }

  // ===== SHARED FANFARES =====
  public victoryFanfare(): void {
    gameSound.emitVfx('victory', 1.55, '#FDE047', 'STAGE CLEAR!');
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.sfxTone(f, 0.4, i % 2 === 0 ? 'triangle' : 'sine', 0.1, (i - 2.5) * 0.3, i * 0.065, true);
    });
    this.haptic(35);
  }

  public gameOverTone(): void {
    [392, 349.23, 311.13, 261.63].forEach((f, i) => {
      this.sfxTone(f, 0.28, 'triangle', 0.09, (i - 1.5) * 0.25, i * 0.11, true);
    });
    this.haptic(30);
  }

  public uiClick(): void {
    this.sfxTone(640, 0.04, 'sine', 0.055, 0);
  }
}

export const stereoArcadeAudio = new RoarStereoArcadeAudioEngine();
