import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Gauge,
  Gift,
  Heart,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarPianoConcertGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; stateJson?: any }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

const W = 400;
const H = 560;
const LANE_W = W / 4;
const HIT_Y = 468;
const TILE_H = 104;
const KEYS = ['d', 'f', 'j', 'k'];
const MAX_LIVES = 5;

// Note frequency helpers (Hz)
const N = {
  G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.0, B5: 987.77,
  C6: 1046.5,
};

interface SongRound {
  round: number;
  id: string;
  nameVi: string;
  nameEn: string;
  genreVi: string;
  genreEn: string;
  speed: number; // Gentle musical scroll speed in px/s
  noteSpacing: number; // px between tiles (higher = calmer rhythm)
  bassChords: number[]; // Left-hand warm bass notes cycling every 4 melody notes
  notes: number[];
}

const ROUNDS: SongRound[] = [
  {
    round: 1,
    id: 'beo_dat_may_troi',
    nameVi: 'Bèo Dạt Mây Trôi',
    nameEn: 'Drifting Clouds (VN Folk)',
    genreVi: 'Dân ca · Dịu êm',
    genreEn: 'Folk · Gentle',
    speed: 142,
    noteSpacing: 156,
    bassChords: [146.83, 196.0, 164.81, 146.83],
    notes: [
      N.D4, N.E4, N.G4, N.A4, N.G4, N.E4, N.D4, N.E4,
      N.G4, N.A4, N.B4, N.A4, N.G4, N.E4, N.D4, N.G4,
      N.A4, N.B4, N.D5, N.B4, N.A4, N.G4, N.E4, N.D4,
      N.E4, N.G4, N.A4, N.G4,
    ],
  },
  {
    round: 2,
    id: 'happy_waltz',
    nameVi: 'Vũ Điệu Chúc Mừng',
    nameEn: 'Birthday Café Waltz',
    genreVi: 'Waltz · Ấm áp',
    genreEn: 'Waltz · Warm',
    speed: 148,
    noteSpacing: 152,
    bassChords: [130.81, 196.0, 174.61, 130.81],
    notes: [
      N.G4, N.G4, N.A4, N.G4, N.C5, N.B4,
      N.G4, N.G4, N.A4, N.G4, N.D5, N.C5,
      N.G4, N.G4, N.G5, N.E5, N.C5, N.B4, N.A4,
      N.F5, N.F5, N.E5, N.C5, N.D5, N.C5, N.G4, N.C5,
    ],
  },
  {
    round: 3,
    id: 'ode_to_joy',
    nameVi: 'Khải Hoàn Ca (Ode to Joy)',
    nameEn: 'Ode to Joy — Beethoven',
    genreVi: 'Cổ điển · Rộn ràng',
    genreEn: 'Classical · Joyful',
    speed: 154,
    noteSpacing: 148,
    bassChords: [130.81, 196.0, 146.83, 130.81],
    notes: [
      N.E4, N.E4, N.F4, N.G4, N.G4, N.F4, N.E4, N.D4,
      N.C4, N.C4, N.D4, N.E4, N.E4, N.D4, N.D4,
      N.E4, N.E4, N.F4, N.G4, N.G4, N.F4, N.E4, N.D4,
      N.C4, N.C4, N.D4, N.E4, N.D4, N.C4, N.C4,
    ],
  },
  {
    round: 4,
    id: 'anh_trang_da_lat',
    nameVi: 'Ánh Trăng Đà Lạt',
    nameEn: 'Dalat Moonlight Lullaby',
    genreVi: 'Ballad · Thư giãn',
    genreEn: 'Ballad · Relaxing',
    speed: 158,
    noteSpacing: 146,
    bassChords: [130.81, 174.61, 196.0, 130.81],
    notes: [
      N.C4, N.C4, N.G4, N.G4, N.A4, N.A4, N.G4,
      N.F4, N.F4, N.E4, N.E4, N.D4, N.D4, N.C4,
      N.G4, N.G4, N.F4, N.F4, N.E4, N.E4, N.D4,
      N.G4, N.G4, N.F4, N.F4, N.E4, N.E4, N.D4,
      N.C4, N.G4, N.A4, N.G4,
    ],
  },
  {
    round: 5,
    id: 'trong_com',
    nameVi: 'Trống Cơm Phố Cổ',
    nameEn: 'Trong Com Heritage',
    genreVi: 'Dân ca · Tươi vui',
    genreEn: 'VN Folk · Playful',
    speed: 164,
    noteSpacing: 142,
    bassChords: [130.81, 146.83, 196.0, 130.81],
    notes: [
      N.G4, N.A4, N.C5, N.A4, N.G4, N.E4, N.G4, N.D4,
      N.E4, N.G4, N.A4, N.G4, N.E4, N.D4, N.C4, N.E4,
      N.G4, N.C5, N.D5, N.C5, N.A4, N.G4, N.E4, N.G4,
      N.A4, N.G4, N.E4, N.D4, N.C4, N.E4, N.G4, N.C5,
    ],
  },
  {
    round: 6,
    id: 'canon_in_d',
    nameVi: 'Canon in D — Pachelbel',
    nameEn: 'Canon in D — Pachelbel',
    genreVi: 'Baroque · Bay bổng',
    genreEn: 'Baroque · Flowing',
    speed: 168,
    noteSpacing: 140,
    bassChords: [146.83, 110.0, 123.47, 98.0],
    notes: [
      N.Fs5, N.E5, N.D5, N.Cs5, N.B4, N.A4, N.B4, N.Cs5,
      N.D5, N.Fs5, N.A5, N.G5, N.Fs5, N.D5, N.Fs5, N.E5,
      N.D5, N.B4, N.D5, N.A5, N.G5, N.B5, N.A5, N.G5,
      N.Fs5, N.D5, N.E5, N.Cs5, N.D5, N.Fs5, N.A5, N.Fs5,
      N.G5, N.E5, N.D5, N.Fs5,
    ],
  },
  {
    round: 7,
    id: 'fur_elise',
    nameVi: 'Thư Gửi Elise — Für Elise',
    nameEn: 'Für Elise — Beethoven',
    genreVi: 'Lãng mạn · Kinh điển',
    genreEn: 'Romantic · Iconic',
    speed: 174,
    noteSpacing: 138,
    bassChords: [110.0, 164.81, 130.81, 196.0],
    notes: [
      N.E5, N.Ds5, N.E5, N.Ds5, N.E5, N.B4, N.D5, N.C5, N.A4,
      N.C4, N.E4, N.A4, N.B4, N.E4, N.Gs4, N.B4, N.C5,
      N.E5, N.Ds5, N.E5, N.Ds5, N.E5, N.B4, N.D5, N.C5, N.A4,
      N.C4, N.E4, N.A4, N.B4, N.E4, N.C5, N.B4, N.A4, N.E5, N.A5,
    ],
  },
  {
    round: 8,
    id: 'river_memories',
    nameVi: 'Dòng Sông Ký Ức',
    nameEn: 'River of Memories Ballad',
    genreVi: 'Hiện đại · Sâu lắng',
    genreEn: 'Modern · Expressive',
    speed: 180,
    noteSpacing: 136,
    bassChords: [146.83, 174.61, 130.81, 196.0],
    notes: [
      N.A4, N.Gs4, N.A4, N.Gs4, N.A4, N.E4, N.A4, N.D4,
      N.A4, N.B4, N.C5, N.B4, N.A4, N.G4, N.E4, N.G4,
      N.A4, N.C5, N.E5, N.D5, N.C5, N.B4, N.A4, N.G4,
      N.F4, N.A4, N.C5, N.D5, N.E5, N.D5, N.C5, N.B4,
      N.A4, N.E4, N.A4, N.C5,
    ],
  },
  {
    round: 9,
    id: 'espresso_jazz',
    nameVi: 'Dạ Khúc Espresso Jazz',
    nameEn: 'Midnight Espresso Jazz',
    genreVi: 'Lounge Jazz · Phiêu',
    genreEn: 'Lounge Jazz · Smooth',
    speed: 186,
    noteSpacing: 134,
    bassChords: [146.83, 196.0, 130.81, 110.0],
    notes: [
      N.D4, N.F4, N.A4, N.C5, N.B4, N.A4, N.G4, N.F4,
      N.E4, N.G4, N.B4, N.D5, N.C5, N.B4, N.A4, N.G4,
      N.F4, N.A4, N.C5, N.E5, N.D5, N.C5, N.Bb4, N.A4,
      N.G4, N.Bb4, N.D5, N.F5, N.E5, N.D5, N.C5, N.B4,
      N.A4, N.C5, N.E5, N.G5, N.F5, N.E5,
    ],
  },
  {
    round: 10,
    id: 'turkish_march',
    nameVi: 'Hành Khúc Thổ Nhĩ Kỳ (Mozart)',
    nameEn: 'Turkish March — Finale',
    genreVi: 'Đại hòa nhạc · Đỉnh cao',
    genreEn: 'Concert Finale · Pro',
    speed: 194,
    noteSpacing: 132,
    bassChords: [110.0, 130.81, 146.83, 164.81],
    notes: [
      N.B4, N.A4, N.Gs4, N.A4, N.C5,
      N.D5, N.C5, N.B4, N.C5, N.E5,
      N.F5, N.E5, N.Ds5, N.E5, N.B5, N.A5, N.Gs5, N.A5, N.B5, N.A5, N.Gs5, N.A5, N.C6,
      N.A5, N.C6, N.G5, N.A5, N.B5, N.A5, N.G5, N.Fs5, N.E5,
      N.E5, N.F5, N.G5, N.G5, N.A5, N.G5, N.F5, N.E5,
    ],
  },
];

type TempoPreset = 0.8 | 1.0 | 1.25;

// Warm stereo Grand Piano + bass chord synthesizer (Web Audio API)
class StereoGrandPiano {
  private ctx: AudioContext | null = null;
  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playNote(freq: number, pan = 0, golden = false, bassFreq?: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(golden ? 0.24 : 0.2, now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.075, now + 0.22);
    master.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);

    let dest: AudioNode = ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.7, Math.min(0.7, pan)), now);
      panner.connect(ctx.destination);
      dest = panner;
    }

    // Warm piano low-pass filter envelope (bright hammer -> warm body)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(golden ? 3600 : 2800, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.55);

    master.connect(filter);
    filter.connect(dest);

    // Fundamental + harmonic overtones for acoustic grand piano timbre
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28, now);
    g2.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(golden ? 0.14 : 0.08, now);
    g3.gain.exponentialRampToValueAtTime(0.005, now + 0.2);

    osc1.connect(master);
    osc2.connect(g2);
    g2.connect(master);
    osc3.connect(g3);
    g3.connect(master);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + 1.0);
    osc2.stop(now + 0.45);
    osc3.stop(now + 0.3);

    // Optional soft left-hand bass accompaniment
    if (bassFreq) {
      const bassOsc = ctx.createOscillator();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      const bassGain = ctx.createGain();
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.11, now + 0.025);
      bassGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.9);
    }
  }

  playMiss() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.18);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playRoundFanfare() {
    const chord = [N.C4, N.E4, N.G4, N.C5, N.E5];
    chord.forEach((f, idx) => {
      window.setTimeout(() => this.playNote(f, (idx - 2) * 0.25, true), idx * 95);
    });
  }
}

const grandPiano = new StereoGrandPiano();

interface Tile {
  id: number;
  noteIndex: number;
  lane: number;
  y: number;
  freq: number;
  bassFreq?: number;
  hit: boolean;
  missed: boolean;
  golden: boolean;
}

interface Burst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface RingWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Judgement {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const STARDUST = Array.from({ length: 26 }, (_, i) => ({
  x: ((i * 73 + 17) % (W - 20)) + 10,
  y: ((i * 89 + 31) % (HIT_Y - 40)) + 20,
  speed: 10 + (i % 5) * 4,
  r: 1 + (i % 3) * 0.6,
  phase: i * 0.9,
}));

// Map melody frequency smoothly onto 4 piano lanes so musical contour matches visual keys!
function freqToLane(freq: number, prevLane: number, idx: number): number {
  let target = freq < 355 ? 0 : freq < 495 ? 1 : freq < 660 ? 2 : 3;
  // Avoid tedious 3-in-a-row identical lane taps unless intentional double note
  if (target === prevLane && idx % 3 === 0) {
    target = (target + (idx % 2 === 0 ? 1 : 3)) % 4;
  }
  return target;
}

export const RoarPianoConcertGame: React.FC<RoarPianoConcertGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang !== 'en';
  const minScoreToWin = Number(config?.min_score_to_win || 280);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialRoundIdx = Math.min(ROUNDS.length - 1, Math.max(0, Number(savedProgress?.current_level || 1) - 1));

  const [roundIdx, setRoundIdx] = useState(initialRoundIdx);
  const [maxUnlockedRound, setMaxUnlockedRound] = useState(() =>
    Math.min(ROUNDS.length, Math.max(1, Number(savedProgress?.max_level || 1)))
  );
  const [tempo, setTempo] = useState<TempoPreset>(1.0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'roundclear' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [notesProgress, setNotesProgress] = useState({ done: 0, total: ROUNDS[initialRoundIdx].notes.length });
  const [roundSummary, setRoundSummary] = useState({ accuracy: 100, stars: 3, perfect: 0, good: 0, miss: 0 });
  const [soundOn, setSoundOn] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const tempoRef = useRef<TempoPreset>(tempo);
  tempoRef.current = tempo;
  const roundIdxRef = useRef(roundIdx);
  roundIdxRef.current = roundIdx;
  const maxUnlockedRef = useRef(maxUnlockedRound);
  maxUnlockedRef.current = maxUnlockedRound;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'roundclear' | 'gameover',
    score: 0,
    combo: 0,
    maxCombo: 0,
    lives: MAX_LIVES,
    elapsed: 0,
    nextId: 1,
    spawnCursor: 0,
    resolvedNotes: 0,
    roundPerfect: 0,
    roundGood: 0,
    roundMiss: 0,
    lastLane: 0,
    tiles: [] as Tile[],
    bursts: [] as Burst[],
    rings: [] as RingWave[],
    judgements: [] as Judgement[],
    keyFlash: [0, 0, 0, 0],
    ambientTime: 0,
    shake: 0,
  });

  const currentSong = ROUNDS[roundIdx] || ROUNDS[0];

  const persistProgress = useCallback((nextRoundNum: number, newScore: number) => {
    const nextMax = Math.min(ROUNDS.length, Math.max(maxUnlockedRef.current, nextRoundNum));
    setMaxUnlockedRound(nextMax);
    maxUnlockedRef.current = nextMax;
    const nextBest = Math.max(bestRef.current, newScore);
    if (nextBest > bestRef.current) {
      setBestScore(nextBest);
      bestRef.current = nextBest;
    }
    onSaveRef.current?.({
      currentLevel: nextRoundNum,
      maxLevel: nextMax,
      bestScore: nextBest,
    });
  }, []);

  const endGameOver = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'gameover') return;
    s.phase = 'gameover';
    setPhase('gameover');
    if (s.score >= minScoreToWin) {
      if (soundRef.current) grandPiano.playRoundFanfare();
      setShowFx(true);
    }
    persistProgress(roundIdxRef.current + 1, s.score);
  }, [minScoreToWin, persistProgress]);

  const completeRound = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    const song = ROUNDS[roundIdxRef.current] || ROUNDS[0];
    const total = Math.max(1, song.notes.length);
    const hits = s.roundPerfect + s.roundGood;
    const acc = Math.round((hits / total) * 100);
    const stars = acc >= 90 ? 3 : acc >= 75 ? 2 : 1;
    const clearBonus = 80 + roundIdxRef.current * 25 + stars * 30;
    s.score += clearBonus;
    s.lives = Math.min(MAX_LIVES, s.lives + 1);
    setScore(s.score);
    setLives(s.lives);
    setRoundSummary({ accuracy: acc, stars, perfect: s.roundPerfect, good: s.roundGood, miss: s.roundMiss });

    if (soundRef.current) grandPiano.playRoundFanfare();
    setShowFx(true);
    window.setTimeout(() => setShowFx(false), 1800);

    const nextRoundNum = Math.min(ROUNDS.length, roundIdxRef.current + 2);
    persistProgress(nextRoundNum, s.score);

    s.phase = 'roundclear';
    setPhase('roundclear');
  }, [persistProgress]);

  const launchRound = useCallback((targetRoundIndex: number, keepSessionScore: boolean) => {
    const clampedIdx = Math.max(0, Math.min(ROUNDS.length - 1, targetRoundIndex));
    const song = ROUNDS[clampedIdx];
    const s = stateRef.current;

    setRoundIdx(clampedIdx);
    roundIdxRef.current = clampedIdx;

    if (!keepSessionScore) {
      s.score = 0;
      s.combo = 0;
      s.maxCombo = 0;
      s.lives = MAX_LIVES;
      setScore(0);
      setCombo(0);
      setLives(MAX_LIVES);
      setClaimed(false);
      setClaimError('');
    }

    s.phase = 'playing';
    s.elapsed = 0;
    s.spawnCursor = 0;
    s.resolvedNotes = 0;
    s.roundPerfect = 0;
    s.roundGood = 0;
    s.roundMiss = 0;
    s.lastLane = 0;
    s.tiles = [];
    s.bursts = [];
    s.rings = [];
    s.judgements = [];
    s.keyFlash = [0, 0, 0, 0];
    s.shake = 0;

    // Pre-seed the first 4 tiles cleanly spaced above the screen so music starts smoothly
    const spacing = song.noteSpacing;
    const initialCount = Math.min(4, song.notes.length);
    for (let i = 0; i < initialCount; i++) {
      const freq = song.notes[i];
      const lane = freqToLane(freq, s.lastLane, i);
      s.lastLane = lane;
      s.tiles.push({
        id: s.nextId++,
        noteIndex: i,
        lane,
        y: -TILE_H - i * spacing,
        freq,
        bassFreq: i % 4 === 0 ? song.bassChords[Math.floor(i / 4) % song.bassChords.length] : undefined,
        hit: false,
        missed: false,
        golden: i > 0 && i % 6 === 0,
      });
      s.spawnCursor = i + 1;
    }

    setNotesProgress({ done: 0, total: song.notes.length });
    setShowFx(false);
    setPhase('playing');
  }, []);

  const hitLane = useCallback(
    (lane: number) => {
      const s = stateRef.current;
      if (s.phase !== 'playing') return;
      s.keyFlash[lane] = 1;

      let candidate: Tile | null = null;
      let bestDist = Infinity;
      for (const t of s.tiles) {
        if (t.lane !== lane || t.hit || t.missed) continue;
        const centerY = t.y + TILE_H * 0.5;
        const dist = Math.abs(centerY - HIT_Y);
        // Generous musical hit window (124px) for smooth mobile & keyboard feel
        if (dist < 124 && dist < bestDist) {
          bestDist = dist;
          candidate = t;
        }
      }

      const cx = lane * LANE_W + LANE_W / 2;
      if (!candidate) {
        s.rings.push({ x: cx, y: HIT_Y, r: 8, maxR: 36, life: 0.2, maxLife: 0.2, color: 'rgba(198,166,103,0.45)' });
        return;
      }

      candidate.hit = true;
      s.resolvedNotes += 1;

      const isPerfect = bestDist <= 52;
      const isGood = !isPerfect && bestDist <= 96;
      if (isPerfect) s.roundPerfect += 1;
      else s.roundGood += 1;

      s.combo += 1;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;

      const base = isPerfect ? 26 : isGood ? 18 : 12;
      const goldenMult = candidate.golden ? 2 : 1;
      const comboBonus = Math.min(28, Math.floor(s.combo / 4) * 4);
      const pts = (base + comboBonus) * goldenMult;

      s.score += pts;
      setScore(s.score);
      setCombo(s.combo);

      const song = ROUNDS[roundIdxRef.current] || ROUNDS[0];
      setNotesProgress({ done: s.resolvedNotes, total: song.notes.length });

      if (soundRef.current) {
        const pan = (lane - 1.5) * 0.42;
        grandPiano.playNote(candidate.freq, pan, candidate.golden, candidate.bassFreq);
      }

      const ringColor = candidate.golden ? '#FDE047' : isPerfect ? '#34D399' : '#60A5FA';
      s.rings.push({ x: cx, y: HIT_Y, r: 14, maxR: isPerfect ? 74 : 54, life: 0.36, maxLife: 0.36, color: ringColor });

      for (let i = 0; i < (isPerfect ? 14 : 8); i++) {
        const ang = (Math.PI * 2 * i) / (isPerfect ? 14 : 8) + Math.random() * 0.3;
        const spd = 70 + Math.random() * 140;
        s.bursts.push({
          x: cx,
          y: HIT_Y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0.45,
          maxLife: 0.45,
          color: i % 3 === 0 ? '#FFFFFF' : ringColor,
          size: 2.5 + Math.random() * 2.5,
        });
      }

      s.judgements.push({
        x: cx,
        y: HIT_Y - 38,
        text: candidate.golden ? `GOLD +${pts}` : isPerfect ? `PERFECT +${pts}` : isGood ? `GOOD +${pts}` : `OK +${pts}`,
        color: ringColor,
        life: 0.72,
      });

      if (s.resolvedNotes >= song.notes.length) {
        completeRound();
      }
    },
    [completeRound]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      const idx = KEYS.indexOf(k);
      if (idx !== -1 && !e.repeat) {
        e.preventDefault();
        hitLane(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hitLane]);

  // Main 60fps canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      s.ambientTime += dt;

      if (s.phase === 'playing') {
        s.elapsed += dt;
        const song = ROUNDS[roundIdxRef.current] || ROUNDS[0];
        // Gentle max +12% musical crescendo across the round, multiplied by player's tempo preset
        const progressFrac = song.notes.length > 0 ? s.resolvedNotes / song.notes.length : 0;
        const speed = song.speed * tempoRef.current * (1 + progressFrac * 0.12);

        // Move active tiles
        let highestY = Infinity;
        for (const t of s.tiles) {
          t.y += speed * dt;
          if (t.y < highestY) highestY = t.y;
        }

        // Spawn next note cleanly using fixed musical spacing
        if (s.spawnCursor < song.notes.length && (s.tiles.length === 0 || highestY > -TILE_H + song.noteSpacing)) {
          const i = s.spawnCursor;
          const freq = song.notes[i];
          const lane = freqToLane(freq, s.lastLane, i);
          s.lastLane = lane;
          s.tiles.push({
            id: s.nextId++,
            noteIndex: i,
            lane,
            y: highestY === Infinity ? -TILE_H : highestY - song.noteSpacing,
            freq,
            bassFreq: i % 4 === 0 ? song.bassChords[Math.floor(i / 4) % song.bassChords.length] : undefined,
            hit: false,
            missed: false,
            golden: i > 0 && i % 6 === 0,
          });
          s.spawnCursor += 1;
        }

        // Check missed tiles
        for (let i = s.tiles.length - 1; i >= 0; i--) {
          const t = s.tiles[i];
          if (!t.hit && !t.missed && t.y > HIT_Y + 56) {
            t.missed = true;
            s.resolvedNotes += 1;
            s.roundMiss += 1;
            s.combo = 0;
            s.lives = Math.max(0, s.lives - 1);
            s.shake = 6;
            setCombo(0);
            setLives(s.lives);
            setNotesProgress({ done: s.resolvedNotes, total: song.notes.length });
            if (soundRef.current) grandPiano.playMiss();
            s.judgements.push({
              x: t.lane * LANE_W + LANE_W / 2,
              y: HIT_Y - 26,
              text: 'MISS',
              color: '#FB7185',
              life: 0.65,
            });
            if (s.lives <= 0) {
              endGameOver();
            } else if (s.resolvedNotes >= song.notes.length) {
              completeRound();
            }
          }
          if (t.hit || t.y > H + 40) {
            s.tiles.splice(i, 1);
          }
        }
      }

      // Decay VFX
      s.shake = Math.max(0, s.shake - dt * 20);
      for (let l = 0; l < 4; l++) s.keyFlash[l] = Math.max(0, s.keyFlash[l] - dt * 4.5);
      for (let i = s.bursts.length - 1; i >= 0; i--) {
        const b = s.bursts[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 260 * dt;
        b.life -= dt;
        if (b.life <= 0) s.bursts.splice(i, 1);
      }
      for (let i = s.rings.length - 1; i >= 0; i--) {
        const r = s.rings[i];
        r.life -= dt;
        r.r = r.maxR * (1 - r.life / r.maxLife);
        if (r.life <= 0) s.rings.splice(i, 1);
      }
      for (let i = s.judgements.length - 1; i >= 0; i--) {
        const j = s.judgements[i];
        j.y -= 42 * dt;
        j.life -= dt;
        if (j.life <= 0) s.judgements.splice(i, 1);
      }

      // ===== RENDER =====
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Warm Concert Hall Gradient
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#041A12');
      bg.addColorStop(0.55, '#072C1E');
      bg.addColorStop(1, '#03120C');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Ambient Stardust
      for (const st of STARDUST) {
        const sy = (st.y + s.ambientTime * st.speed) % (HIT_Y - 24);
        const alpha = 0.22 + 0.35 * Math.abs(Math.sin(s.ambientTime * 1.5 + st.phase));
        ctx.fillStyle = `rgba(253,230,138,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4 Piano Lane Dividers & Key Flash Beams
      for (let l = 0; l < 4; l++) {
        const lx = l * LANE_W;
        if (s.keyFlash[l] > 0.02) {
          const beam = ctx.createLinearGradient(lx, HIT_Y, lx, 60);
          beam.addColorStop(0, `rgba(198,166,103,${s.keyFlash[l] * 0.35})`);
          beam.addColorStop(1, 'rgba(198,166,103,0)');
          ctx.fillStyle = beam;
          ctx.fillRect(lx + 2, 60, LANE_W - 4, HIT_Y - 60);
        }
        if (l > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.09)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, HIT_Y);
          ctx.stroke();
        }
      }

      // Falling Concert Piano Tiles
      for (const t of s.tiles) {
        const tx = t.lane * LANE_W + 7;
        const tw = LANE_W - 14;
        ctx.save();
        if (t.golden) {
          ctx.shadowColor = '#FDE047';
          ctx.shadowBlur = 16;
          const grad = ctx.createLinearGradient(tx, t.y, tx + tw, t.y + TILE_H);
          grad.addColorStop(0, '#FEF08A');
          grad.addColorStop(0.55, '#EAB308');
          grad.addColorStop(1, '#92400E');
          ctx.fillStyle = grad;
        } else {
          ctx.shadowColor = '#10B981';
          ctx.shadowBlur = 10;
          const grad = ctx.createLinearGradient(tx, t.y, tx, t.y + TILE_H);
          grad.addColorStop(0, '#10B981');
          grad.addColorStop(0.45, '#047857');
          grad.addColorStop(1, '#022C22');
          ctx.fillStyle = grad;
        }
        ctx.beginPath();
        ctx.roundRect(tx, t.y, tw, TILE_H, 12);
        ctx.fill();

        ctx.strokeStyle = t.golden ? '#FFFFFF' : 'rgba(167,243,208,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glossy key highlight
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.roundRect(tx + 7, t.y + 7, tw - 14, 16, 6);
        ctx.fill();

        // Musical note glyph inside tile
        ctx.fillStyle = t.golden ? '#111111' : 'rgba(255,255,255,0.9)';
        ctx.font = '900 18px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.golden ? '★' : '♪', tx + tw / 2, t.y + TILE_H * 0.56);
        ctx.restore();
      }

      // Golden Hit Line
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, HIT_Y);
      ctx.lineTo(W, HIT_Y);
      ctx.stroke();

      // Ivory Piano Keyboard Footer
      for (let l = 0; l < 4; l++) {
        const kx = l * LANE_W + 4;
        const kw = LANE_W - 8;
        const pressed = s.keyFlash[l];
        const keyGrad = ctx.createLinearGradient(kx, HIT_Y + 4, kx, H - 6);
        keyGrad.addColorStop(0, pressed > 0.2 ? '#FEF08A' : '#F8FAFC');
        keyGrad.addColorStop(1, pressed > 0.2 ? '#C6A667' : '#CBD5E1');
        ctx.fillStyle = keyGrad;
        ctx.beginPath();
        ctx.roundRect(kx, HIT_Y + 6, kw, H - HIT_Y - 12, [6, 6, 12, 12]);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.font = '900 16px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(KEYS[l].toUpperCase(), kx + kw / 2, HIT_Y + 48);
      }

      // Rings, Bursts & Judgements
      for (const r of s.rings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const b of s.bursts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const j of s.judgements) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, j.life * 1.4));
        ctx.font = '900 14px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.fillText(j.text, j.x + 1, j.y + 1);
        ctx.fillStyle = j.color;
        ctx.fillText(j.text, j.x, j.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [completeRound, endGameOver]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const lane = Math.min(3, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * 4)));
    hitLane(lane);
  };

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, score);
      setClaimed(true);
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoPrize = () => {
    if (!rewards.length) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const qualified = score >= minScoreToWin;
  const pct = Math.min(100, Math.round((notesProgress.done / Math.max(1, notesProgress.total)) * 100));
  const hasNextRound = roundIdx < ROUNDS.length - 1;

  return (
    <div className="relative flex flex-col items-center gap-2.5 w-full max-w-[440px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      {/* Header & Tempo Bar */}
      <div className="w-full rounded-xl bg-[#041C12] border border-[#C6A667]/30 p-2.5 text-white space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FDE68A]">
              <Music className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isVi ? `Vòng ${currentSong.round}/10 · ${currentSong.nameVi}` : `Round ${currentSong.round}/10 · ${currentSong.nameEn}`}
              </span>
            </div>
            <div className="text-[10px] text-white/60">
              {isVi ? currentSong.genreVi : currentSong.genreEn}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              aria-label="Toggle sound"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#FDE68A]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
            </button>
          </div>
        </div>

        {/* Speed / Tempo Presets */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-white/65 shrink-0">
            <Gauge className="w-3.5 h-3.5 text-[#C6A667]" />
            {isVi ? 'Nhịp tốc độ:' : 'Tempo:'}
          </span>
          <div className="flex items-center gap-1">
            {([
              { v: 0.8 as TempoPreset, vi: '0.8× Êm', en: '0.8× Chill' },
              { v: 1.0 as TempoPreset, vi: '1.0× Chuẩn', en: '1.0× Normal' },
              { v: 1.25 as TempoPreset, vi: '1.25× Nghệ sĩ', en: '1.25× Pro' },
            ]).map((opt) => (
              <button
                key={opt.v}
                type="button"
                disabled={phase === 'playing'}
                onClick={() => setTempo(opt.v)}
                className={`px-2 py-1 rounded-md font-bold text-[10px] transition cursor-pointer disabled:opacity-50 ${
                  tempo === opt.v
                    ? 'bg-[#C6A667] text-[#111111]'
                    : 'bg-white/10 text-white/75 hover:bg-white/15'
                }`}
              >
                {isVi ? opt.vi : opt.en}
              </button>
            ))}
          </div>
        </div>

        {/* 10-Round Horizontal Song Picker */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {ROUNDS.map((r, idx) => {
            const active = idx === roundIdx;
            const unlocked = r.round <= maxUnlockedRound || idx <= 2; // First 3 songs always open to explore
            return (
              <button
                key={r.id}
                type="button"
                disabled={phase === 'playing'}
                onClick={() => {
                  setRoundIdx(idx);
                  roundIdxRef.current = idx;
                  setNotesProgress({ done: 0, total: r.notes.length });
                  if (phase !== 'ready') setPhase('ready');
                }}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 border transition cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-300'
                    : unlocked
                      ? 'bg-white/8 text-white/80 border-white/10 hover:bg-white/15'
                      : 'bg-white/5 text-white/45 border-white/5 hover:text-white/75'
                }`}
              >
                R{r.round} · {isVi ? r.nameVi.split('—')[0].trim() : r.nameEn.split('—')[0].trim()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Stats & Round Progress */}
      <div className="w-full bg-[#041C12] border border-[#C6A667]/25 rounded-xl p-2 text-white space-y-1.5">
        <div className="grid grid-cols-4 gap-1.5">
          <div className="bg-black/35 rounded-lg px-2 py-1 text-center">
            <div className="text-[10px] text-white/60">{isVi ? 'Điểm' : 'Score'}</div>
            <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
          </div>
          <div className="bg-black/35 rounded-lg px-2 py-1 text-center">
            <div className="text-[10px] text-white/60">Combo</div>
            <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">x{combo}</div>
          </div>
          <div className="bg-black/35 rounded-lg px-2 py-1 text-center">
            <div className="text-[10px] text-white/60">{isVi ? 'Mạng' : 'Lives'}</div>
            <div className="font-mono text-sm font-black text-rose-400 inline-flex items-center justify-center gap-0.5 tabular-nums">
              <Heart className="w-3.5 h-3.5 fill-current" />
              {lives}
            </div>
          </div>
          <div className="bg-black/35 rounded-lg px-2 py-1 text-center">
            <div className="text-[10px] text-white/60">{isVi ? 'Kỷ lục' : 'Best'}</div>
            <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-white/70">
          <span>
            {notesProgress.done}/{notesProgress.total} ♪
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-[#FDE047] transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span>{pct}%</span>
        </div>
      </div>

      {/* Piano Stage Canvas */}
      <div className="relative w-full aspect-[400/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#041A12]">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointer}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/84 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-[#C6A667] flex items-center justify-center shadow-lg mb-3">
              <Music className="w-7 h-7 text-white" />
            </div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-300">
              {isVi ? `VÒNG ${currentSong.round} / 10` : `ROUND ${currentSong.round} / 10`}
            </div>
            <h3 className="text-xl font-black text-[#FDE68A] mt-0.5">
              {isVi ? currentSong.nameVi : currentSong.nameEn}
            </h3>
            <p className="text-xs text-white/80 mt-2 max-w-[300px] leading-relaxed">
              {isVi
                ? `Nhịp đàn êm ái hơn với 10 bài nhạc chọn lọc từ dân ca tới cổ điển & jazz. Chạm 4 phím trắng hoặc bấm D · F · J · K khi phím chạm vạch vàng. Đạt ${minScoreToWin} điểm mở hộp quà ROAR!`
                : `Smoother musical pacing across 10 curated pieces from folk to classical & jazz. Tap the 4 ivory keys or press D · F · J · K on the gold line. Reach ${minScoreToWin} pts to claim rewards!`}
            </p>
            <button
              type="button"
              onClick={() => launchRound(roundIdx, false)}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu biểu diễn' : 'Start Recital'}
            </button>
          </div>
        )}

        {phase === 'roundclear' && (
          <div className="absolute inset-0 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <div className="flex items-center gap-1.5 mb-2">
              {[1, 2, 3].map((st) => (
                <Star
                  key={st}
                  className={`w-7 h-7 ${st <= roundSummary.stars ? 'text-[#FDE047] fill-[#FDE047]' : 'text-white/25'}`}
                />
              ))}
            </div>
            <h4 className="text-lg font-black text-[#FDE68A]">
              {isVi
                ? `HOÀN THÀNH VÒNG ${currentSong.round}!`
                : `ROUND ${currentSong.round} CLEARED!`}
            </h4>
            <p className="text-xs text-emerald-300 font-semibold mt-0.5">
              {isVi ? currentSong.nameVi : currentSong.nameEn} · {roundSummary.accuracy}% {isVi ? 'chính xác' : 'accuracy'}
            </p>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-[11px] text-white/70 mt-1 font-mono">
              Perfect {roundSummary.perfect} · Good {roundSummary.good} · Miss {roundSummary.miss} · +1♥
            </p>

            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {hasNextRound && (
                <button
                  type="button"
                  onClick={() => launchRound(roundIdx + 1, true)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
                >
                  <span>{isVi ? `Sang Vòng ${currentSong.round + 1}` : `Next Round ${currentSong.round + 1}`}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost}đ nhận quà` : `Use ${extraCost} pts`}
                </button>
              )}
              <button
                type="button"
                onClick={() => launchRound(roundIdx, true)}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Chơi lại bài này' : 'Replay Piece'}
              </button>
            </div>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'NGHỆ SĨ PIANO ROAR!' : 'CONCERT VIRTUOSO!') : (isVi ? 'KẾT THÚC BUỔI DIỄN' : 'RECITAL ENDED')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi
                  ? `Đạt mốc ${minScoreToWin} điểm — Mở hộp quà ROAR ngay!`
                  : `Cleared ${minScoreToWin} pts — Claim your ROAR reward!`
                : isVi
                  ? `Cần tối thiểu ${minScoreToWin} điểm để mở quà. Hãy thử tốc độ 0.8× Êm nhé!`
                  : `Reach ${minScoreToWin} pts to claim rewards. Try 0.8× Chill tempo!`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm nhận quà` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={handleDemoPrize}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
              <button
                type="button"
                onClick={() => launchRound(roundIdx, false)}
                className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Chơi lại' : 'Play Again'}
              </button>
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Tactile Mobile Keys */}
      <div className="w-full grid grid-cols-4 gap-2">
        {KEYS.map((k, idx) => (
          <button
            key={k}
            type="button"
            disabled={phase !== 'playing'}
            onPointerDown={(e) => {
              e.preventDefault();
              hitLane(idx);
            }}
            className="py-3.5 rounded-xl bg-gradient-to-b from-white to-slate-200 dark:from-slate-100 dark:to-slate-300 text-slate-900 border border-[#C6A667]/60 font-mono font-black text-base shadow-sm active:scale-95 active:from-[#FEF08A] active:to-[#C6A667] disabled:opacity-45 cursor-pointer touch-none"
          >
            {k.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
};
