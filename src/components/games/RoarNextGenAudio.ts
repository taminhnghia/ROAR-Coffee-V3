// Next-Gen Studio Web Audio Synthesizer & Haptics Engine for ROAR Flagship Games
// Zero external asset dependencies — pure low-latency Web Audio API with polyphonic voices,
// filtered noise, pitch sweeps, hall reverb tail, and gentle mobile vibration feedback.

class RoarNextGenAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbSend: GainNode | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.buildBus(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildBus(ctx: AudioContext) {
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;

      const master = ctx.createGain();
      master.gain.value = 0.85;

      master.connect(comp);
      comp.connect(ctx.destination);

      // Subtle stereo room reverb for piano, golf cup, bowling hall, and victory fanfares
      const len = Math.floor(ctx.sampleRate * 0.72);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8) * 0.35;
        }
      }
      const conv = ctx.createConvolver();
      conv.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      const send = ctx.createGain();
      send.gain.value = 1;
      send.connect(conv);
      conv.connect(wet);
      wet.connect(comp);

      this.master = master;
      this.compressor = comp;
      this.reverbSend = send;
    } catch {
      this.master = null;
      this.compressor = null;
      this.reverbSend = null;
    }
  }

  private out(ctx: AudioContext): AudioNode {
    return this.master || ctx.destination;
  }

  haptic(ms = 12) {
    try {
      if (!this.muted && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  // --- Warm Polyphonic Grand/Rhodes Piano Note (for Magic Piano Tiles) ---
  pianoNote(freq: number, velocity = 1, duration = 0.65) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = Math.max(0.25, Math.min(1.2, velocity));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5400, freq * 7.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.9), now + duration * 0.85);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.14 * v, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.055 * v, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    filter.connect(env);
    env.connect(this.out(ctx));
    if (this.reverbSend) env.connect(this.reverbSend);

    // Fundamental + warm 2nd harmonic + gentle bell 3rd transient
    const partials: Array<[number, OscillatorType, number, number]> = [
      [1, 'triangle', 0.72, 0],
      [2, 'sine', 0.28, 3.5],
      [3, 'sine', 0.1, -4],
    ];
    for (const [mult, type, gainScale, detune] of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, now);
      osc.detune.setValueAtTime(detune, now);
      g.gain.value = gainScale;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }
  }

  pianoMiss() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.22);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + 0.25);
    this.haptic(28);
  }

  // --- Neon Turbo Drift Racer Audio ---
  driftNitro() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.28);
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(900, now);
    flt.frequency.exponentialRampToValueAtTime(2800, now + 0.28);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + 0.36);
    this.noise(0.28, 2600, 'highpass', 0.06, 900);
    this.haptic(18);
  }

  driftNearMiss(combo = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const scale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const f = scale[Math.min(Math.max(combo - 1, 0), scale.length - 1)];
    this.noise(0.11, 2400, 'bandpass', 0.065, 650);
    this.tone(f, 0.12, 'triangle', 0.085, 0);
    this.tone(f * 1.5, 0.16, 'sine', 0.065, 0.035);
    this.haptic(10);
  }

  driftCrash() {
    this.sweep(150, 32, 0.44, 'sawtooth', 0.14);
    this.sweep(110, 26, 0.5, 'sine', 0.16);
    this.noise(0.42, 1100, 'lowpass', 0.15, 110);
    this.haptic(45);
  }

  // --- Mini-Golf Physics Audio ---
  golfPutt(power = 0.6) {
    const p = Math.max(0.2, Math.min(1, power));
    this.sweep(340 + p * 120, 120, 0.065, 'triangle', 0.07 + p * 0.06);
    this.noise(0.035, 1800, 'bandpass', 0.045 * p, 600);
    this.haptic(Math.round(8 + p * 12));
  }

  golfWallBounce(speed = 0.5) {
    const s = Math.max(0.2, Math.min(1, speed));
    this.tone(420 + s * 220, 0.055, 'triangle', 0.05 + s * 0.05, 0);
    this.noise(0.025, 1400, 'bandpass', 0.035 * s, 500);
  }

  golfBoostPad() {
    this.sweep(360, 1120, 0.18, 'sine', 0.085);
    this.tone(880, 0.14, 'triangle', 0.06, 0.04);
  }

  golfSandSplash() {
    this.noise(0.18, 1200, 'bandpass', 0.07, 450);
  }

  golfCupDrop(isAce = false) {
    // Crisp cup rim rattle + hollow drop + celebratory chime
    this.tone(680, 0.05, 'triangle', 0.07, 0);
    this.tone(540, 0.06, 'triangle', 0.065, 0.055);
    this.sweep(240, 115, 0.12, 'sine', 0.1, 0.09);
    const notes = isAce
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone(f, 0.28, 'triangle', 0.08, 0.16 + idx * 0.065, true);
    });
    this.haptic(isAce ? 35 : 18);
  }

  // --- 3D Neon Bowling Audio ---
  bowlingRoll() {
    this.noise(0.45, 320, 'lowpass', 0.075, 180);
    this.sweep(110, 82, 0.42, 'sine', 0.055);
  }

  bowlingPinCrash(count = 5) {
    const c = Math.max(1, Math.min(10, count));
    // Deep hardwood sub impact
    this.sweep(190, 44, 0.28, 'sine', 0.13 + c * 0.008);
    // Cascading wooden pin clatter!
    for (let i = 0; i < Math.min(8, c + 1); i++) {
      const delay = i * 0.028 + Math.random() * 0.02;
      const wood = 580 + Math.random() * 680;
      this.sweep(wood * 1.25, wood * 0.68, 0.06, 'triangle', 0.065, delay);
      this.noise(0.045, 2200 + Math.random() * 1400, 'bandpass', 0.065, 750, delay);
    }
    this.haptic(Math.min(45, 14 + c * 3));
  }

  bowlingStrikeFanfare() {
    this.sweep(165, 38, 0.4, 'sine', 0.15);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.tone(f, 0.34, i % 2 === 0 ? 'triangle' : 'sine', 0.09, i * 0.055, true);
    });
    this.noise(0.28, 4800, 'highpass', 0.05, 1800, 0.28);
    this.haptic(40);
  }

  // --- Neon Maze Chaser (Pac-Man Style) Audio ---
  mazeChomp(toggle: boolean) {
    this.sweep(toggle ? 320 : 410, toggle ? 520 : 260, 0.055, 'triangle', 0.05);
  }

  mazePowerOrb() {
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this.tone(f, 0.16, 'sine', 0.08, i * 0.04, true);
    });
    this.haptic(22);
  }

  mazeEatHunter(chain = 1) {
    const base = 420 + Math.min(chain, 4) * 180;
    this.sweep(base * 0.7, base * 1.85, 0.18, 'triangle', 0.11);
    this.tone(base * 1.5, 0.22, 'sine', 0.08, 0.06, true);
    this.haptic(25);
  }

  mazeHit() {
    this.sweep(480, 88, 0.42, 'sawtooth', 0.095);
    this.sweep(240, 48, 0.46, 'triangle', 0.11, 0.08);
    this.haptic(42);
  }

  // --- Shared Coin / Victory / Click Primitives ---
  coin(combo = 1) {
    const f = 880 + Math.min(combo, 10) * 65;
    this.tone(f, 0.07, 'sine', 0.065, 0);
    this.tone(f * 1.33, 0.12, 'triangle', 0.065, 0.045);
  }

  victory() {
    this.sweep(155, 42, 0.36, 'sine', 0.14);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.tone(f, 0.42, 'triangle', 0.09, i * 0.07, true);
    });
    this.haptic(35);
  }

  tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.07,
    delay = 0,
    withReverb = false
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.01, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(g);
    g.connect(this.out(ctx));
    if (withReverb && this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  sweep(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.012, duration * 0.18));
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(g);
    g.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  noise(
    duration: number,
    startFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    gainVal = 0.06,
    endFreq?: number,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const count = Math.max(256, Math.floor(ctx.sampleRate * duration));
      const buf = ctx.createBuffer(1, count, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < count; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(startFreq, now);
      if (endFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.out(ctx));
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch {
      // ignore audio node errors
    }
  }
}

export const nextGenAudio = new RoarNextGenAudioEngine();
