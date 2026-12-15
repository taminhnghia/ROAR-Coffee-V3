import { HapticIntensity, MusicStyle } from '../types/game';
import {
  ensureLoudspeakerAudioSession,
  registerLoudspeakerContext,
} from '../../../lib/mobileLoudspeakerAudio';

/**
 * Procedural Web Audio API Sound Effects + Dual BGM (Upbeat 126 BPM Synth-Pop & Chill 84 BPM Lo-Fi) + Haptics.
 * Zero external audio files — instant low-latency playback, 100% offline-ready, studio dynamics compressor.
 */

// MIDI note -> frequency helper
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Chill Lo-Fi 4-bar dreamy Rhodes progression: Fmaj9 | Em7 | Dm9 | Cmaj9
const CHILL_CHORDS: number[][] = [
  [65, 69, 72, 76, 79], // Fmaj9
  [64, 67, 71, 74, 79], // Em7(11)
  [62, 65, 69, 72, 76], // Dm9
  [60, 64, 67, 71, 74], // Cmaj9
];
const CHILL_BASS = [41, 40, 38, 36]; // F2, E2, D2, C2
const CHILL_BELLS: (number | null)[][] = [
  [null, null, 79, null, null, null, 81, null, null, null, 76, null, null, null, 72, null],
  [null, null, 79, null, null, null, 76, null, null, null, 74, null, null, null, 71, null],
  [null, null, 76, null, null, null, 79, null, null, null, 72, null, null, null, 69, null],
  [null, null, 74, null, null, null, 76, null, null, null, 79, null, null, null, 84, null],
];

// 8-bar (128 x 16th-note) uplifting arcade synth-pop progression:
// Bars 0-3: Fmaj7 | G6 | Em7 | Am7
// Bars 4-7: Dm7   | G7 | Cmaj7 | E7/G# -> resolve
const BASS_ROOTS = [53, 55, 52, 57, 50, 55, 48, 55]; // F3, G3, E3, A3, D3, G3, C3, G3
const CHORD_VOICINGS: number[][] = [
  [65, 69, 72, 76], // Fmaj7
  [67, 71, 74, 76], // G6
  [64, 67, 71, 74], // Em7
  [69, 72, 76, 79], // Am7
  [62, 65, 69, 72], // Dm7
  [67, 71, 74, 77], // G7
  [60, 64, 67, 71], // Cmaj7
  [67, 71, 74, 79], // Gadd9
];

// Catchy upbeat plucky lead melody (16th steps per bar, null = rest)
const LEAD_PATTERNS: (number | null)[][] = [
  // Bar 0 (Fmaj7)
  [76, null, 79, null, 81, null, 79, 76, null, 72, 74, null, 76, null, null, null],
  // Bar 1 (G6)
  [79, null, 81, null, 83, null, 81, 79, null, 74, 76, null, 79, null, 81, null],
  // Bar 2 (Em7)
  [83, null, 79, null, 76, null, 79, 83, null, 81, 79, null, 76, null, null, null],
  // Bar 3 (Am7)
  [76, null, 79, null, 81, null, 84, null, 83, null, 81, null, 79, null, 76, null],
  // Bar 4 (Dm7)
  [77, null, 81, null, 84, null, 81, 77, null, 74, 76, null, 77, null, 81, null],
  // Bar 5 (G7)
  [79, null, 83, null, 86, null, 83, 79, null, 77, 79, null, 83, null, null, null],
  // Bar 6 (Cmaj7)
  [84, null, 83, null, 79, null, 76, null, 79, null, 84, null, 88, null, 86, null],
  // Bar 7 (G turn)
  [83, null, 79, null, 74, null, 79, null, 83, null, 86, null, 83, null, 79, null],
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public soundEnabled = true;
  public musicEnabled = true;
  public musicStyle: MusicStyle = 'upbeat';
  public hapticsEnabled = true;
  public hapticIntensity: HapticIntensity = 'medium';

  // BGM Sequencer state
  private bgmRunning = false;
  private bgmTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private highEnergy = false;
  private bgmPausedByVisibility = false;

  // Throttle timers
  private lastHoverAt = 0;
  private lastDragTickAt = 0;

  private initContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    ensureLoudspeakerAudioSession();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Studio master bus with gentle limiter/compressor so SFX + energetic BGM stay crisp
      this.masterComp = this.ctx.createDynamicsCompressor();
      this.masterComp.threshold.value = -10;
      this.masterComp.knee.value = 18;
      this.masterComp.ratio.value = 4;
      this.masterComp.attack.value = 0.004;
      this.masterComp.release.value = 0.16;
      this.masterComp.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.masterComp);

      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = this.musicEnabled ? 0.38 : 0.0001;
      this.bgmBus.connect(this.masterComp);

      // Shared 0.6s white-noise buffer for snares, hi-hats, whooshes, explosions
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      registerLoudspeakerContext(this.ctx);
    }

    const state = this.ctx.state as AudioContextState | 'interrupted';
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureSfx(): { ctx: AudioContext; bus: GainNode } | null {
    if (!this.soundEnabled) return null;
    const ctx = this.initContext();
    if (!ctx || !this.sfxBus) return null;
    return { ctx, bus: this.sfxBus };
  }

  private getHapticScale(): number {
    if (this.hapticIntensity === 'weak') return 0.45;
    if (this.hapticIntensity === 'strong') return 1.7;
    return 1.0;
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const scale = this.getHapticScale();
        const scaled = Array.isArray(pattern)
          ? pattern.map((ms, idx) =>
              idx % 2 === 0 ? Math.max(4, Math.min(200, Math.round(ms * scale))) : ms
            )
          : Math.max(4, Math.min(200, Math.round(pattern * scale)));
        navigator.vibrate(scaled);
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  /** Instant tactile + subtle audio preview when user adjusts Haptic Intensity slider */
  public playHapticPreview(intensity: HapticIntensity): void {
    this.hapticIntensity = intensity;
    this.vibrate(intensity === 'strong' ? [26, 18, 42] : intensity === 'medium' ? [18, 16, 24] : 16);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const freq = intensity === 'strong' ? 520 : intensity === 'medium' ? 680 : 860;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(intensity === 'strong' ? 0.14 : intensity === 'medium' ? 0.1 : 0.07, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // ==================== UPBEAT BGM SEQUENCER (126 BPM) ====================

  public setMusicStyle(style: MusicStyle): void {
    this.musicStyle = style;
    const enabled = style !== 'off';
    this.setMusicEnabled(enabled);
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) this.musicStyle = 'off';
    else if (this.musicStyle === 'off') this.musicStyle = 'upbeat';
    if (!this.ctx || !this.bgmBus) {
      if (enabled) this.startMusic();
      return;
    }
    const now = this.ctx.currentTime;
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setValueAtTime(this.bgmBus.gain.value, now);
    if (enabled) {
      const targetVol = this.musicStyle === 'chill' ? 0.36 : 0.38;
      this.bgmBus.gain.linearRampToValueAtTime(targetVol, now + 0.25);
      if (!this.bgmRunning) this.startMusic();
    } else {
      this.bgmBus.gain.linearRampToValueAtTime(0.0001, now + 0.18);
      this.stopMusic();
    }
  }

  public setMusicEnergy(high: boolean): void {
    this.highEnergy = high;
  }

  /** Called on first user gesture to unlock AudioContext and kick off upbeat BGM */
  public unlockAudio(): void {
    ensureLoudspeakerAudioSession(true);
    const ctx = this.initContext();
    if (!ctx) return;
    if (this.musicEnabled && !this.bgmRunning && !this.bgmPausedByVisibility) {
      this.startMusic();
    }
  }

  public handleVisibilityChange(hidden: boolean): void {
    this.bgmPausedByVisibility = hidden;
    if (hidden) {
      this.stopMusic();
    } else if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
      this.startMusic();
    }
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.bgmRunning) return;
    const ctx = this.initContext();
    if (!ctx || !this.bgmBus) return;

    const now = ctx.currentTime;
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setValueAtTime(Math.max(0.001, this.bgmBus.gain.value), now);
    this.bgmBus.gain.linearRampToValueAtTime(0.38, now + 0.3);

    this.bgmRunning = true;
    this.nextStepTime = ctx.currentTime + 0.06;

    const scheduleAhead = 0.12;
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmRunning) return;
      if (this.ctx.state !== 'running') return;
      const isChill = this.musicStyle === 'chill';
      const bpm = isChill ? 84 : this.highEnergy ? 134 : 128;
      const stepDur = 60 / bpm / 4; // 16th note
      while (this.nextStepTime < this.ctx.currentTime + scheduleAhead) {
        if (isChill) {
          this.scheduleChillStep(this.currentStep, this.nextStepTime, stepDur);
        } else {
          this.scheduleBgmStep(this.currentStep, this.nextStepTime, stepDur);
        }
        this.nextStepTime += stepDur;
        this.currentStep = (this.currentStep + 1) % 128;
      }
    }, 25);
  }

  public stopMusic(): void {
    this.bgmRunning = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  /** Warm, relaxing 84 BPM Lo-Fi Chill Rhodes + brushed percussion + dreamy kalimba bells */
  private scheduleChillStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.bgmBus) return;
    const ctx = this.ctx;
    const out = this.bgmBus;
    const bar = Math.floor(step / 16) % 4;
    const beatStep = step % 16;

    // 1. Soft lo-fi muted kick on 0 and syncopated 10
    if (beatStep === 0 || beatStep === 10) {
      const kick = ctx.createOscillator();
      const kG = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(98, time);
      kick.frequency.exponentialRampToValueAtTime(38, time + 0.11);
      kG.gain.setValueAtTime(beatStep === 0 ? 0.38 : 0.26, time);
      kG.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      kick.connect(kG);
      kG.connect(out);
      kick.start(time);
      kick.stop(time + 0.2);
    }

    // 2. Silky brushed lo-fi snare on steps 4 & 12
    if ((beatStep === 4 || beatStep === 12) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1250, time);
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(time);
      src.stop(time + 0.15);
    }

    // 3. Whisper-soft swung shaker on even 8th notes
    if (beatStep % 2 === 0 && this.noiseBuffer) {
      const hat = ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6400, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(beatStep % 4 === 2 ? 0.045 : 0.024, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      hat.connect(hp);
      hp.connect(g);
      g.connect(out);
      hat.start(time);
      hat.stop(time + 0.05);
    }

    // 4. Warm Rhodes Electric Piano Maj9 Chord swell at start of each bar (and gentle ghost hit at step 8)
    if (beatStep === 0 || beatStep === 8) {
      const chord = CHILL_CHORDS[bar];
      const dur = beatStep === 0 ? stepDur * 10 : stepDur * 7;
      chord.forEach((note, idx) => {
        const strum = time + idx * 0.018;
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const f = midiToFreq(note);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, strum);
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(f * 1.0025, strum);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(980, strum);

        const peak = beatStep === 0 ? 0.068 : 0.042;
        g.gain.setValueAtTime(0.001, strum);
        g.gain.linearRampToValueAtTime(peak, strum + 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, strum + dur);

        osc.connect(lp);
        osc2.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(strum);
        osc2.start(strum);
        osc.stop(strum + dur + 0.04);
        osc2.stop(strum + dur + 0.04);
      });
    }

    // 5. Deep smooth sine sub-bass on step 0 & step 10
    if (beatStep === 0 || beatStep === 10) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(CHILL_BASS[bar]), time);
      const dur = beatStep === 0 ? stepDur * 8 : stepDur * 5;
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.24, time + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }

    // 6. Dreamy floating kalimba / crystal bell notes
    const bell = CHILL_BELLS[bar][beatStep];
    if (bell !== null) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(bell), time);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.085, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 5.2);
      osc.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + stepDur * 5.4);
    }
  }

  private scheduleBgmStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.bgmBus) return;
    const ctx = this.ctx;
    const out = this.bgmBus;
    const bar = Math.floor(step / 16) % 8;
    const beatStep = step % 16;

    // 1. Punchy Four-on-the-Floor Kick (steps 0, 4, 8, 12 + energetic pickup on 14 every 2nd bar)
    if (beatStep % 4 === 0 || (this.highEnergy && bar % 2 === 1 && beatStep === 14)) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(142, time);
      kick.frequency.exponentialRampToValueAtTime(42, time + 0.09);
      kGain.gain.setValueAtTime(0.52, time);
      kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      kick.connect(kGain);
      kGain.connect(out);
      kick.start(time);
      kick.stop(time + 0.15);
    }

    // 2. Crisp Electronic Clap / Snare on beats 2 & 4 (steps 4 & 12)
    if ((beatStep === 4 || beatStep === 12) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, time);
      bp.Q.value = 1.2;
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.22, time);
      sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      src.connect(bp);
      bp.connect(sGain);
      sGain.connect(out);
      src.start(time);
      src.stop(time + 0.12);

      // Snare body snap
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, time);
      body.frequency.exponentialRampToValueAtTime(115, time + 0.05);
      bGain.gain.setValueAtTime(0.14, time);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      body.connect(bGain);
      bGain.connect(out);
      body.start(time);
      body.stop(time + 0.065);
    }

    // 3. Driving Hi-Hats (off-beat open hat + crisp 16th groove)
    if (this.noiseBuffer) {
      const isOffbeat = beatStep % 4 === 2;
      const isSixteenth = this.highEnergy ? beatStep % 2 === 1 : beatStep % 4 === 3;
      if (isOffbeat || isSixteenth) {
        const hat = ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(isOffbeat ? 7200 : 8800, time);
        const hGain = ctx.createGain();
        const dur = isOffbeat ? 0.075 : 0.032;
        hGain.gain.setValueAtTime(isOffbeat ? 0.11 : 0.06, time);
        hGain.gain.exponentialRampToValueAtTime(0.001, time + dur);
        hat.connect(hp);
        hp.connect(hGain);
        hGain.connect(out);
        hat.start(time);
        hat.stop(time + dur + 0.01);
      }
    }

    // 4. Bouncy Octave Synth Bassline (future-pop offbeat pumping groove)
    const bassPattern = [0, -1, 12, 0, -1, 12, 0, -1, 0, -1, 12, 0, -1, 12, 7, -1];
    const bassOffset = bassPattern[beatStep];
    if (bassOffset >= 0) {
      const bassNote = BASS_ROOTS[bar] + bassOffset - 12;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(bassNote), time);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(this.highEnergy ? 920 : 720, time);
      lp.frequency.exponentialRampToValueAtTime(220, time + stepDur * 1.4);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.22, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.65);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + stepDur * 1.75);
    }

    // 5. Shimmering Syncopated Synth Chord Stabs (steps 0, 6, 10)
    if (beatStep === 0 || beatStep === 6 || beatStep === 10) {
      const chord = CHORD_VOICINGS[bar];
      const stabLen = beatStep === 0 ? stepDur * 3.2 : stepDur * 2.1;
      for (const note of chord) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(note), time);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(this.highEnergy ? 2400 : 1850, time);
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(0.048, time + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, time + stabLen);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(time);
        osc.stop(time + stabLen + 0.02);
      }
    }

    // 6. Bright Plucky Arcade Synth Lead Melody
    const leadNote = LEAD_PATTERNS[bar][beatStep];
    if (leadNote !== null) {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const f = midiToFreq(leadNote);

      osc.type = 'square';
      osc.frequency.setValueAtTime(f, time);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f * 1.003, time); // subtle chorus shimmer

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(this.highEnergy ? 3400 : 2700, time);
      lp.frequency.exponentialRampToValueAtTime(950, time + stepDur * 2.2);

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.095, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 2.4);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(out);

      osc.start(time);
      osc2.start(time);
      osc.stop(time + stepDur * 2.5);
      osc2.stop(time + stepDur * 2.5);
    }

    // 7. Sparkling 16th-note Commercial Arcade Arpeggiator (shimmers above the chords)
    if (beatStep % 2 === 1 || this.highEnergy) {
      const chord = CHORD_VOICINGS[bar];
      const arpNote = chord[beatStep % chord.length] + 12;
      const arp = ctx.createOscillator();
      const arpG = ctx.createGain();
      arp.type = 'sine';
      arp.frequency.setValueAtTime(midiToFreq(arpNote), time);
      const peak = this.highEnergy ? 0.052 : 0.032;
      arpG.gain.setValueAtTime(0.001, time);
      arpG.gain.linearRampToValueAtTime(peak, time + 0.006);
      arpG.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 0.95);
      arp.connect(arpG);
      arpG.connect(out);
      arp.start(time);
      arp.stop(time + stepDur);
    }

    // 8. Energetic Bar-8 Drum Roll Fill & Bar-1 Crash Shimmer for non-stop excitement
    if (bar === 7 && beatStep >= 12 && this.noiseBuffer) {
      const fill = ctx.createBufferSource();
      fill.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 + (beatStep - 12) * 420, time);
      const fG = ctx.createGain();
      fG.gain.setValueAtTime(0.11 + (beatStep - 12) * 0.025, time);
      fG.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
      fill.connect(bp);
      bp.connect(fG);
      fG.connect(out);
      fill.start(time);
      fill.stop(time + 0.085);
    } else if (bar === 0 && beatStep === 0 && this.noiseBuffer) {
      const crash = ctx.createBufferSource();
      crash.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5200, time);
      const cG = ctx.createGain();
      cG.gain.setValueAtTime(0.13, time);
      cG.gain.exponentialRampToValueAtTime(0.001, time + 0.42);
      crash.connect(hp);
      hp.connect(cG);
      cG.connect(out);
      crash.start(time);
      crash.stop(time + 0.45);
    }
  }

  // ==================== EXPRESSIVE SFX & HAPTICS ====================

  /** Ultra-crisp glassy micro-tick on hovering a new arrow */
  public playHover(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 65) return;
    this.lastHoverAt = nowMs;

    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1560, now + 0.025);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /** Soft tactile pull ratchet tick while dragging an arrow forward */
  public playDragTick(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastDragTickAt < 90) return;
    this.lastDragTickAt = nowMs;
    this.vibrate(8);

    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.03);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /** Punchy laser-crystal zip + snappy pop + rising upbeat pentatonic chime on clear launch */
  public playLaunch(combo: number): void {
    this.vibrate(combo >= 4 ? [18, 12, 22] : 18);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    // 12-note bright major pentatonic scale climbing across 2.5 octaves
    const scale = [
      523.25, 587.33, 659.25, 783.99, 880.0,
      1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
      2093.0, 2349.32,
    ];
    const freq = scale[Math.min(combo, scale.length - 1)];

    // 1. Crisp kinetic zip-whoosh (bandpass noise sweep)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(4200, now + 0.14);
      filter.Q.value = 2.0;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.018);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(bus);
      noise.start(now);
      noise.stop(now + 0.16);
    }

    // 2. Tactile snappy pop transient (short pitch kick)
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(340, now);
    pop.frequency.exponentialRampToValueAtTime(920, now + 0.055);
    popGain.gain.setValueAtTime(0.22, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    pop.connect(popGain);
    popGain.connect(bus);
    pop.start(now);
    pop.stop(now + 0.07);

    // 3. Harmonic crystalline chime + fifth shimmer
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.08);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.5, now + 0.02);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc2.start(now + 0.02);
    osc.stop(now + 0.3);
    osc2.stop(now + 0.3);

    // 4. Extra combo streak sparkle & milestone power chord!
    if (combo > 0 && combo % 5 === 0) {
      this.playComboMilestone(combo);
    } else if (combo >= 3) {
      const spark = ctx.createOscillator();
      const sGain = ctx.createGain();
      spark.type = 'sine';
      spark.frequency.setValueAtTime(freq * 2, now + 0.045);
      sGain.gain.setValueAtTime(0.001, now + 0.045);
      sGain.gain.linearRampToValueAtTime(0.11, now + 0.055);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      spark.connect(sGain);
      sGain.connect(bus);
      spark.start(now + 0.045);
      spark.stop(now + 0.24);
    }
  }

  /** Energetic chord shimmer on 5x, 10x, 15x combos! */
  public playComboMilestone(combo: number): void {
    this.vibrate([20, 18, 35]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const base = combo >= 10 ? 783.99 : 659.25;
    [base, base * 1.25, base * 1.5, base * 2].forEach((f, idx) => {
      const t = now + idx * 0.035;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.37);
    });
  }

  /** Heavy collision impact thud + glassy clack + metallic spring recoil + strong haptic jolt */
  public playBlocked(): void {
    this.vibrate([45, 25, 75]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    // 1. Deep punchy sub-thud
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    subG.gain.setValueAtTime(0.42, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    sub.connect(subG);
    subG.connect(bus);
    sub.start(now);
    sub.stop(now + 0.22);

    // 2. Harsh sawtooth clash buzz
    const buzz = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const bG = ctx.createGain();
    buzz.type = 'sawtooth';
    buzz.frequency.setValueAtTime(195, now);
    buzz.frequency.exponentialRampToValueAtTime(72, now + 0.17);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    bG.gain.setValueAtTime(0.26, now);
    bG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    buzz.connect(lp);
    lp.connect(bG);
    bG.connect(bus);
    buzz.start(now);
    buzz.stop(now + 0.22);

    // 3. Secondary metallic spring recoil boing
    const spring = ctx.createOscillator();
    const sG = ctx.createGain();
    spring.type = 'square';
    spring.frequency.setValueAtTime(125, now + 0.085);
    spring.frequency.exponentialRampToValueAtTime(175, now + 0.13);
    spring.frequency.exponentialRampToValueAtTime(70, now + 0.22);
    sG.gain.setValueAtTime(0.001, now + 0.08);
    sG.gain.linearRampToValueAtTime(0.14, now + 0.095);
    sG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    spring.connect(lp);
    spring.connect(sG);
    sG.connect(bus);
    spring.start(now + 0.08);
    spring.stop(now + 0.25);

    // 4. Short glass crack transient
    if (this.noiseBuffer) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, now);
      const cG = ctx.createGain();
      cG.gain.setValueAtTime(0.16, now);
      cG.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      crack.connect(bp);
      bp.connect(cG);
      cG.connect(bus);
      crack.start(now);
      crack.stop(now + 0.06);
    }
  }

  /** Cinematic mega bomb explosion + crystal shatter + intense vibration */
  public playExplosion(): void {
    this.vibrate([70, 20, 100, 20, 60]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    // 1. Massive sub-bass boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(170, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.48);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    sub.connect(subGain);
    subGain.connect(bus);
    sub.start(now);
    sub.stop(now + 0.55);

    // 2. Filtered thunder crackle
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.48);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.38, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(bus);
      noise.start(now);
      noise.stop(now + 0.52);
    }

    // 3. Crystal shard scatter chimes
    [1480, 1975, 2489, 3136].forEach((f, idx) => {
      const t = now + 0.03 + idx * 0.028;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /** Grand commercial-grade victory fanfare: sub-timpani impact + supersaw brass + sparkling bells + cymbal shimmer */
  public playVictory(): void {
    this.vibrate([32, 26, 36, 26, 95]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    // 1. Celebratory timpani / sub-bass impact on launch & finale
    [0, 0.44].forEach((offset, idx) => {
      const t = now + offset;
      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(idx === 0 ? 155 : 190, t);
      sub.frequency.exponentialRampToValueAtTime(42, t + 0.32);
      sG.gain.setValueAtTime(idx === 0 ? 0.34 : 0.42, t);
      sG.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      sub.connect(sG);
      sG.connect(bus);
      sub.start(t);
      sub.stop(t + 0.38);
    });

    // 2. Heroic rising brass-synth fanfare melody
    const melody = [
      { f: 523.25, t: 0.0, d: 0.2 },
      { f: 659.25, t: 0.085, d: 0.2 },
      { f: 783.99, t: 0.17, d: 0.22 },
      { f: 1046.5, t: 0.26, d: 0.24 },
      { f: 880.0, t: 0.36, d: 0.16 },
      { f: 1046.5, t: 0.44, d: 0.85 },
      { f: 1318.51, t: 0.44, d: 0.85 },
      { f: 1567.98, t: 0.48, d: 0.9 },
    ];
    melody.forEach(({ f, t: off, d }, idx) => {
      const t = now + off;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = idx >= 5 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f * 1.004, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(idx >= 5 ? 4200 : 3200, t);
      lp.frequency.exponentialRampToValueAtTime(1400, t + d);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(idx >= 5 ? 0.16 : 0.19, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(bus);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + d + 0.04);
      osc2.stop(t + d + 0.04);
    });

    // 3. Shimmering golden sparkle bell cascade + cymbal swell
    if (this.noiseBuffer) {
      const shimmer = ctx.createBufferSource();
      shimmer.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5600, now + 0.42);
      const cG = ctx.createGain();
      cG.gain.setValueAtTime(0.001, now + 0.42);
      cG.gain.linearRampToValueAtTime(0.14, now + 0.48);
      cG.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      shimmer.connect(hp);
      hp.connect(cG);
      cG.connect(bus);
      shimmer.start(now + 0.42);
      shimmer.stop(now + 1.08);
    }

    [1567.98, 2093.0, 2637.02, 3135.96].forEach((freq, i) => {
      const t = now + 0.56 + i * 0.065;
      const bell = ctx.createOscillator();
      const bG = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, t);
      bG.gain.setValueAtTime(0.001, t);
      bG.gain.linearRampToValueAtTime(0.1, t + 0.012);
      bG.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      bell.connect(bG);
      bG.connect(bus);
      bell.start(t);
      bell.stop(t + 0.38);
    });
  }

  /** Dramatic suspense rumble while the 7-Day Legendary Chest shakes */
  public playLegendaryChestShake(): void {
    this.vibrate([18, 28, 24, 24, 34]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    const riser = ctx.createOscillator();
    const rG = ctx.createGain();
    riser.type = 'triangle';
    riser.frequency.setValueAtTime(220, now);
    riser.frequency.exponentialRampToValueAtTime(660, now + 0.62);
    rG.gain.setValueAtTime(0.001, now);
    rG.gain.linearRampToValueAtTime(0.16, now + 0.52);
    rG.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    riser.connect(rG);
    rG.connect(bus);
    riser.start(now);
    riser.stop(now + 0.7);
  }

  /** Epic golden treasure explosion & royal fanfare when 7-Day Legendary Chest opens! */
  public playLegendaryChestOpen(): void {
    this.vibrate([38, 22, 48, 22, 110]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;

    // 1. Deep golden vault burst impact
    const boom = ctx.createOscillator();
    const boomG = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(195, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.45);
    boomG.gain.setValueAtTime(0.45, now);
    boomG.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    boom.connect(boomG);
    boomG.connect(bus);
    boom.start(now);
    boom.stop(now + 0.52);

    // 2. Royal radiant major-9th arpeggio + choir-like chord sustain
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 2093.0];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(f * 2, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3800, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.76);
      osc2.stop(t + 0.76);
    });

    // 3. Sparkling diamond glitter sweep
    if (this.noiseBuffer) {
      const glit = ctx.createBufferSource();
      glit.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4800, now);
      const gG = ctx.createGain();
      gG.gain.setValueAtTime(0.18, now);
      gG.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      glit.connect(hp);
      hp.connect(gG);
      gG.connect(bus);
      glit.start(now);
      glit.stop(now + 0.58);
    }
  }

  /** Energetic level-start synth swell */
  public playLevelStart(): void {
    this.vibrate(15);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [392.0, 523.25, 659.25].forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /** Urgent low-heart alert blip */
  public playHeartLow(): void {
    this.vibrate([30, 40, 30]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [440, 330].forEach((f, i) => {
      const t = now + i * 0.1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  /** Hint sonar ping */
  public playHint(): void {
    this.vibrate([15, 20, 20]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** X-Ray radar sweep */
  public playScan(): void {
    this.vibrate([18, 25, 18, 25, 18]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.17, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Crisp coin clink / shop purchase */
  public playCoin(): void {
    this.vibrate(14);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [1318.5, 1760, 2093].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  /** Heart heal chord */
  public playHeal(): void {
    this.vibrate([15, 25, 25]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const t = now + i * 0.03;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  /** Countdown warning tick */
  public playTick(urgent = false): void {
    if (urgent) this.vibrate(14);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = urgent ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(urgent ? 1040 : 680, now);
    g.gain.setValueAtTime(urgent ? 0.14 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /** Crisp UI click */
  public playClick(): void {
    this.vibrate(6);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.032);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /** Sparkling Magic Wand cascade chime */
  public playWand(): void {
    this.vibrate([16, 15, 22, 15, 28]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const notes = [880, 1108.73, 1318.51, 1760, 2217.46];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 0.14);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Smooth reverse whoosh for Undo */
  public playUndo(): void {
    this.vibrate(12);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Crisp crystalline frost shatter when frozen arrows thaw */
  public playIceCrack(): void {
    this.vibrate([12, 16, 14]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [2200, 2960, 3520].forEach((f, i) => {
      const t = now + i * 0.022;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.09);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  /** Metallic golden padlock open chime */
  public playUnlock(): void {
    this.vibrate([18, 22, 32]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [659.25, 987.77, 1318.51, 1567.98].forEach((f, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  /** Euphoric rising synth chord burst when entering Fever 2x Rush (6x+ combo) */
  public playFever(): void {
    this.vibrate([16, 18, 28, 18, 40]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.032;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, t + 0.28);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  /** Escalating sparkling chime for 1-to-3 Star victory reveal */
  public playStarPop(starIndex: number): void {
    this.vibrate(14);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    const baseFreqs = [659.25, 880.0, 1174.66];
    const freq = baseFreqs[Math.max(0, Math.min(2, starIndex))];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Rich treasure-chest reward fanfare for Login Streak & Season Pass claims */
  public playRewardClaim(): void {
    this.vibrate([15, 20, 35]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /** Ethereal stereo-shimmer warp sound when an arrow teleports through a Portal pair */
  public playPortalWarp(): void {
    this.vibrate([12, 14, 24]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [440, 659.25, 1318.5].forEach((f, idx) => {
      const t = now + idx * 0.025;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.65, t + 0.22);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Crisp magnetic snap & soaring power chord for 5x Chain-Reaction Super-Magnet! */
  public playMagnetChain(): void {
    this.vibrate([18, 16, 32]);
    const sfx = this.ensureSfx();
    if (!sfx) return;
    const { ctx, bus } = sfx;
    const now = ctx.currentTime;
    [523.25, 783.99, 1046.5, 1567.98].forEach((f, idx) => {
      const t = now + idx * 0.032;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 0.94, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.18);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}

export const soundEngine = new SoundEngine();

