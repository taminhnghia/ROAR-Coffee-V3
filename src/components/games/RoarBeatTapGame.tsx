import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Flame,
  Gift,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface RoarBeatTapGameProps {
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

type TrackId = 'lofi' | 'sunset' | 'groove' | 'funk' | 'espresso' | 'overdrive';

interface TrackDef {
  id: TrackId;
  nameVi: string;
  nameEn: string;
  diffVi: string;
  diffEn: string;
  bpm: number;
  approachMs: number; // travel time from horizon -> strike bar
  durationSec: number;
  bassLine: number[];
  pattern: number[][]; // 16-step beat chart (each step = array of lane indices 0..3)
}

interface ChartNote {
  id: number;
  lane: number;
  hitTimeMs: number;
  durationMs: number; // >0 = Beatstar/Guitar Hero hold note ribbon!
  isGolden: boolean;
  hit: boolean;
  holding: boolean;
  missed: boolean;
}

interface HitSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface FloatingJudge {
  text: string;
  color: string;
  y: number;
  life: number;
  scale: number;
}

const TRACKS: TrackDef[] = [
  {
    id: 'lofi',
    nameVi: 'Café Lo-Fi Sáng Sớm',
    nameEn: 'Morning Café Lo-Fi',
    diffVi: 'Thư giãn · 88 BPM',
    diffEn: 'Chill · 88 BPM',
    bpm: 88,
    approachMs: 1540,
    durationSec: 32,
    bassLine: [130.81, 146.83, 164.81, 174.61, 196.0, 174.61, 164.81, 146.83],
    pattern: [
      [0], [], [], [], [1], [], [], [],
      [2], [], [], [], [3], [], [2], [],
      [0], [], [1], [], [2], [], [], [],
      [3], [], [1], [], [0, 3], [], [], [],
    ],
  },
  {
    id: 'sunset',
    nameVi: 'Hoàng Hôn Sài Gòn',
    nameEn: 'Saigon Sunset Chill',
    diffVi: 'Dễ · 96 BPM',
    diffEn: 'Easy · 96 BPM',
    bpm: 96,
    approachMs: 1450,
    durationSec: 32,
    bassLine: [110.0, 130.81, 164.81, 146.83, 174.61, 164.81, 146.83, 130.81],
    pattern: [
      [0], [], [2], [], [1], [], [], [],
      [3], [], [1], [], [2], [], [0], [],
      [0], [], [1], [], [2], [], [3], [],
      [2], [], [1], [], [0, 2], [], [], [],
    ],
  },
  {
    id: 'groove',
    nameVi: 'Nhịp Cao Nguyên',
    nameEn: 'Highland Groove',
    diffVi: 'Chuẩn · 108 BPM',
    diffEn: 'Normal · 108 BPM',
    bpm: 108,
    approachMs: 1350,
    durationSec: 32,
    bassLine: [130.81, 130.81, 164.81, 146.83, 174.61, 174.61, 196.0, 164.81],
    pattern: [
      [0], [], [1], [], [2], [], [3], [],
      [0], [], [2], [], [1], [3], [], [],
      [0], [], [1], [], [2], [], [1], [],
      [3], [], [2], [], [0, 3], [], [], [],
    ],
  },
  {
    id: 'funk',
    nameVi: 'Đà Lạt Disco Funk',
    nameEn: 'Dalat Disco Funk',
    diffVi: 'Sôi động · 116 BPM',
    diffEn: 'Groovy · 116 BPM',
    bpm: 116,
    approachMs: 1240,
    durationSec: 34,
    bassLine: [146.83, 164.81, 196.0, 220.0, 196.0, 164.81, 146.83, 130.81],
    pattern: [
      [0], [], [1], [], [2], [3], [], [2],
      [1], [], [0, 2], [], [3], [], [1, 3], [],
      [0], [], [2], [1], [3], [], [2], [],
      [0, 3], [], [1], [], [2], [3], [], [],
    ],
  },
  {
    id: 'espresso',
    nameVi: 'Espresso Rush',
    nameEn: 'Espresso Rush',
    diffVi: 'Khó · 126 BPM',
    diffEn: 'Hard · 126 BPM',
    bpm: 126,
    approachMs: 1120,
    durationSec: 34,
    bassLine: [146.83, 174.61, 196.0, 220.0, 174.61, 164.81, 146.83, 130.81],
    pattern: [
      [0], [], [1], [2], [3], [], [2], [1],
      [0, 2], [], [3], [], [1, 3], [], [2], [],
      [0], [1], [2], [], [3], [2], [1], [],
      [0, 3], [], [1], [2], [3], [], [0, 2], [],
    ],
  },
  {
    id: 'overdrive',
    nameVi: 'Báo Đen Overdrive',
    nameEn: 'Panther Overdrive',
    diffVi: 'Cực cháy · 142 BPM',
    diffEn: 'Extreme · 142 BPM',
    bpm: 142,
    approachMs: 960,
    durationSec: 34,
    bassLine: [110.0, 130.81, 146.83, 164.81, 196.0, 164.81, 146.83, 130.81],
    pattern: [
      [0], [1], [2], [3], [2], [1], [0, 3], [],
      [1], [2], [3], [1], [0], [2], [1, 3], [],
      [3], [2], [1], [0], [1], [2], [0, 2], [3],
      [0, 3], [], [1, 2], [], [0], [1], [2], [3],
    ],
  },
];

function buildStageTrack(base: TrackDef, stage: number): TrackDef & { targetScore: number; hitWindowMs: number } {
  const s = Math.max(1, stage);
  const bpmBoost = (s - 1) * 4;
  const scaledBpm = Math.min(176, base.bpm + bpmBoost);
  const approachMs = Math.max(760, base.approachMs - (s - 1) * 38);
  const durationSec = Math.min(44, base.durationSec + Math.floor((s - 1) * 1.5));
  const hitWindowMs = Math.max(132, 185 - (s - 1) * 3);
  const targetScore = 340 + (s - 1) * 210;
  // On stage 4+, enrich empty steps with syncopated beats for escalating rhythm density
  const pattern =
    s >= 4
      ? base.pattern.map((step, idx) =>
          step.length === 0 && idx % Math.max(2, 6 - Math.floor(s / 3)) === 0
            ? [(idx + s) % 4]
            : step
        )
      : base.pattern;
  return {
    ...base,
    bpm: scaledBpm,
    approachMs,
    durationSec,
    pattern,
    targetScore,
    hitWindowMs,
  };
}

const W = 480;
const H = 430;
const TOP_Y = 74;
const STRIKE_Y = 360;
const TOP_HALF_W = 82;
const BOT_HALF_W = 216;
const LANE_LABELS = ['R', 'O', 'A', 'R'];
const LANE_KEYS = ['d', 'f', 'j', 'k'];
const LANE_COLORS = ['#10B981', '#F59E0B', '#38BDF8', '#EAB308'];

// 3D perspective projection from normalized highway depth z (0 = horizon, 1 = strike bar)
function projectHighway(laneCenterFrac: number, z: number): { x: number; y: number; scale: number; halfW: number } {
  // Exponential perspective curve makes notes accelerate naturally as they approach!
  const p = Math.pow(Math.max(0, z), 1.85);
  const y = TOP_Y + (STRIKE_Y - TOP_Y) * p;
  const halfW = TOP_HALF_W + (BOT_HALF_W - TOP_HALF_W) * p;
  const x = W / 2 + (laneCenterFrac * 2 - 1) * halfW;
  const scale = 0.36 + 0.64 * p;
  return { x, y, scale, halfW };
}

function buildTrackChart(track: TrackDef): ChartNote[] {
  const notes: ChartNote[] = [];
  const stepMs = (60_000 / track.bpm) / 2; // 8th-note steps
  const totalMs = track.durationSec * 1000;
  let id = 1;
  let stepIdx = 0;

  // Start first note cleanly after lead-in
  for (let t = track.approachMs + 250; t < totalMs - 700; t += stepMs) {
    const lanes = track.pattern[stepIdx % track.pattern.length];
    const nextStepEmpty = track.pattern[(stepIdx + 1) % track.pattern.length].length === 0;
    for (const lane of lanes) {
      const isHold = nextStepEmpty && lanes.length === 1 && stepIdx % 6 === 0;
      const isGolden = stepIdx % 8 === 0 && !isHold;
      notes.push({
        id: id++,
        lane,
        hitTimeMs: t,
        durationMs: isHold ? stepMs * 1.4 : 0,
        isGolden,
        hit: false,
        holding: false,
        missed: false,
      });
    }
    stepIdx += 1;
  }
  return notes;
}

export const RoarBeatTapGame: React.FC<RoarBeatTapGameProps> = ({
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
  const isVi = lang === 'vi';
  const minScoreToWin = config?.min_score_to_win ?? 400;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const initStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState<number>(initStage);
  const [maxStage, setMaxStage] = useState<number>(Math.max(initStage, Number(savedProgress?.max_level || 1)));
  const [selectedTrackId, setSelectedTrackId] = useState<TrackId>(() => TRACKS[(initStage - 1) % TRACKS.length].id);
  const baseTrack = TRACKS.find((t) => t.id === selectedTrackId) || TRACKS[0];
  const track = buildStageTrack(baseTrack, stage);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const notesRef = useRef<ChartNote[]>([]);
  const sparksRef = useRef<HitSpark[]>([]);
  const judgesRef = useRef<FloatingJudge[]>([]);
  const laneFlashRef = useRef<number[]>([0, 0, 0, 0]);
  const laneHeldRef = useRef<boolean[]>([false, false, false, false]);
  const eqBarsRef = useRef<number[]>(Array.from({ length: 16 }, () => 0.15));
  const startTimeRef = useRef<number>(0);
  const lastAudioStepRef = useRef<number>(-1);
  const shakeRef = useRef<number>(0);
  const statsRef = useRef({ perfect: 0, great: 0, miss: 0 });

  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'finished'>('ready');
  const [timeLeft, setTimeLeft] = useState<number>(track.durationSec);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [summaryStats, setSummaryStats] = useState({ perfect: 0, great: 0, miss: 0, accuracy: 100, rank: 'S' });
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimedRound, setClaimedRound] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef<number>(initStage);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'finished'>('ready');
  const trackRef = useRef(track);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const soundRef = useRef(true);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    trackRef.current = track;
  }, [track]);

  const onSaveProgressRef = useRef(onSaveProgress);
  const lastSavedKeyRef = useRef('');
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);

  useEffect(() => {
    const resolvedBest = Math.max(bestScore, score);
    const resolvedMax = Math.max(maxStage, stage);
    if (resolvedBest <= 0 && resolvedMax <= 1) return;
    const key = `${stage}:${resolvedMax}:${resolvedBest}:${maxCombo}`;
    if (lastSavedKeyRef.current === key) return;
    lastSavedKeyRef.current = key;
    onSaveProgressRef.current?.({
      currentLevel: stage,
      maxLevel: resolvedMax,
      bestScore: resolvedBest,
      stateJson: { bestScore: resolvedBest, maxCombo, stage, maxStage: resolvedMax },
    });
  }, [score, bestScore, maxCombo, stage, maxStage]);

  const selectStage = useCallback((nextStage: number) => {
    const s = Math.max(1, nextStage);
    const nextTrack = TRACKS[(s - 1) % TRACKS.length];
    stageRef.current = s;
    setStage(s);
    setSelectedTrackId(nextTrack.id);
    const built = buildStageTrack(nextTrack, s);
    trackRef.current = built;
    setTimeLeft(built.durationSec);
    setScore(0);
    setCombo(0);
    setShowFireworks(false);
    phaseRef.current = 'ready';
    setPhase('ready');
  }, []);

  const startGame = useCallback(() => {
    const activeTrack = trackRef.current;
    notesRef.current = buildTrackChart(activeTrack);
    sparksRef.current = [];
    judgesRef.current = [];
    laneFlashRef.current = [0, 0, 0, 0];
    laneHeldRef.current = [false, false, false, false];
    statsRef.current = { perfect: 0, great: 0, miss: 0 };
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    lastAudioStepRef.current = -1;
    startTimeRef.current = performance.now();

    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setTimeLeft(activeTrack.durationSec);
    setClaimedRound(false);
    setShowFireworks(false);
    phaseRef.current = 'playing';
    setPhase('playing');
    if (soundRef.current) gameSound.dojoGong();
  }, []);

  const triggerLaneDown = useCallback((lane: number) => {
    if (phaseRef.current !== 'playing') return;
    laneFlashRef.current[lane] = 1;
    laneHeldRef.current[lane] = true;

    const songMs = performance.now() - startTimeRef.current;

    // Find closest unhit note in this lane within timing window
    let bestNote: ChartNote | null = null;
    let bestAbsDiff = Infinity;
    for (const n of notesRef.current) {
      if (n.hit || n.missed || n.lane !== lane) continue;
      const diff = Math.abs(n.hitTimeMs - songMs);
      if (diff < bestAbsDiff) {
        bestAbsDiff = diff;
        bestNote = n;
      }
    }

    const receptor = projectHighway((lane + 0.5) / 4, 1);

    if (bestNote && bestAbsDiff <= trackRef.current.hitWindowMs) {
      const isPerfectPlus = bestAbsDiff <= Math.round(trackRef.current.hitWindowMs * 0.39);
      const isPerfect = bestAbsDiff <= Math.round(trackRef.current.hitWindowMs * 0.66);
      if (bestNote.durationMs > 0) {
        bestNote.holding = true;
      } else {
        bestNote.hit = true;
      }

      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      setCombo(comboRef.current);
      setMaxCombo(maxComboRef.current);

      const mult = comboRef.current >= 24 ? 4 : comboRef.current >= 14 ? 3 : comboRef.current >= 6 ? 2 : 1;
      const basePts = (isPerfectPlus ? 55 : isPerfect ? 42 : 25) * (bestNote.isGolden ? 1.5 : 1);
      const pts = Math.round(basePts * mult);
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setBestScore((b) => Math.max(b, scoreRef.current));

      if (isPerfect) statsRef.current.perfect += 1;
      else statsRef.current.great += 1;

      judgesRef.current.push({
        text: isPerfectPlus ? `PERFECT+` : isPerfect ? `PERFECT` : `GREAT`,
        color: isPerfectPlus ? '#FEF08A' : isPerfect ? '#34D399' : '#38BDF8',
        y: STRIKE_Y - 56,
        life: 1,
        scale: isPerfectPlus ? 1.25 : 1.05,
      });

      // Starburst particle explosion at strike receptor
      const pCount = isPerfectPlus ? 16 : 10;
      for (let i = 0; i < pCount; i++) {
        const ang = (Math.PI * 2 * i) / pCount + Math.random() * 0.3;
        const spd = 2.2 + Math.random() * 4.2;
        sparksRef.current.push({
          x: receptor.x,
          y: STRIKE_Y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          life: 1,
          color: bestNote.isGolden ? '#FEF08A' : LANE_COLORS[lane],
          size: isPerfectPlus ? 3.5 : 2.5,
        });
      }

      // Bounce spectrum bars on hit!
      for (let b = 0; b < eqBarsRef.current.length; b++) {
        eqBarsRef.current[b] = Math.min(1, eqBarsRef.current[b] + 0.32 * Math.random());
      }

      if (soundRef.current) {
        gameSound.beatNoteHit(lane, isPerfect ? 'perfect' : 'great', comboRef.current);
      }
    } else {
      comboRef.current = 0;
      setCombo(0);
      statsRef.current.miss += 1;
      shakeRef.current = 4;
      judgesRef.current.push({
        text: 'MISS',
        color: '#F87171',
        y: STRIKE_Y - 54,
        life: 1,
        scale: 0.95,
      });
      if (soundRef.current) gameSound.wordWrong();
    }
  }, []);

  const triggerLaneUp = useCallback((lane: number) => {
    laneHeldRef.current[lane] = false;
    // Complete any currently held note on that lane cleanly
    for (const n of notesRef.current) {
      if (n.lane === lane && n.holding) {
        n.holding = false;
        n.hit = true;
      }
    }
  }, []);

  // Keyboard bindings (D, F, J, K) with hold support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing' || e.repeat) return;
      const idx = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (idx !== -1) {
        e.preventDefault();
        triggerLaneDown(idx);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const idx = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (idx !== -1) {
        triggerLaneUp(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerLaneDown, triggerLaneUp]);

  // 60fps 3D Perspective Guitar-Hero/Beatstar Highway + Synchronized Synth Backing Track
  useEffect(() => {
    let rafId = 0;

    const frame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
        canvas.width = W * dpr;
        canvas.height = H * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      const activeTrack = trackRef.current;
      const stepMs = (60_000 / activeTrack.bpm) / 2;
      const songMs = phaseRef.current === 'playing' ? now - startTimeRef.current : 0;

      if (phaseRef.current === 'playing') {
        const remainSec = Math.max(0, activeTrack.durationSec - songMs / 1000);
        setTimeLeft(Math.ceil(remainSec));

        // Synchronized Web Audio Electronic Coffeehouse Drum & Bass Backing Track!
        const currentAudioStep = Math.floor(songMs / stepMs);
        if (currentAudioStep > lastAudioStepRef.current) {
          lastAudioStepRef.current = currentAudioStep;
          if (soundRef.current) {
            const beatInBar = currentAudioStep % 8;
            if (beatInBar === 0 || beatInBar === 4) {
              gameSound.beatKick();
              // Pulse equalizer on kick drum!
              for (let b = 0; b < eqBarsRef.current.length; b++) {
                eqBarsRef.current[b] = Math.max(eqBarsRef.current[b], 0.55 + Math.random() * 0.45);
              }
            }
            if (beatInBar === 2 || beatInBar === 6) {
              gameSound.beatSnare();
            }
            gameSound.beatHat(beatInBar === 7);
            if (beatInBar % 2 === 0) {
              const bassFreq = activeTrack.bassLine[Math.floor(currentAudioStep / 2) % activeTrack.bassLine.length];
              gameSound.beatBass(bassFreq);
            }
          }
        }

        // Update Hold Notes & Miss Detection
        for (const n of notesRef.current) {
          if (n.hit || n.missed) continue;
          if (n.holding) {
            if (laneHeldRef.current[n.lane]) {
              scoreRef.current += 2;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              if (songMs >= n.hitTimeMs + n.durationMs) {
                n.holding = false;
                n.hit = true;
              }
            } else {
              n.holding = false;
              n.hit = true;
            }
          } else if (songMs > n.hitTimeMs + 185) {
            n.missed = true;
            comboRef.current = 0;
            setCombo(0);
            statsRef.current.miss += 1;
            judgesRef.current.push({
              text: 'MISS',
              color: '#F87171',
              y: STRIKE_Y - 54,
              life: 0.9,
              scale: 0.9,
            });
          }
        }

        if (remainSec <= 0) {
          const { perfect, great, miss } = statsRef.current;
          const total = Math.max(1, perfect + great + miss);
          const accuracy = Math.round(((perfect + great * 0.75) / total) * 100);
          const rank = accuracy >= 95 ? 'S+' : accuracy >= 88 ? 'S' : accuracy >= 76 ? 'A' : accuracy >= 60 ? 'B' : 'C';
          setSummaryStats({ perfect, great, miss, accuracy, rank });
          const clearedStage = scoreRef.current >= activeTrack.targetScore;
          if (clearedStage) {
            setMaxStage((m) => Math.max(m, stageRef.current + 1));
            phaseRef.current = 'stageclear';
            setPhase('stageclear');
            setShowFireworks(true);
            if (soundRef.current) gameSound.victoryFanfare();
          } else {
            phaseRef.current = 'finished';
            setPhase('finished');
            if (scoreRef.current >= minScoreToWin) {
              setShowFireworks(true);
              if (soundRef.current) gameSound.victoryFanfare();
            } else if (soundRef.current) {
              gameSound.gameOver();
            }
          }
        }
      }

      // Decay flashes, equalizer bars, particles, shake
      if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - 0.5);
      for (let i = 0; i < 4; i++) {
        if (!laneHeldRef.current[i] && laneFlashRef.current[i] > 0) {
          laneFlashRef.current[i] = Math.max(0, laneFlashRef.current[i] - 0.08);
        }
      }
      for (let b = 0; b < eqBarsRef.current.length; b++) {
        eqBarsRef.current[b] = Math.max(0.12, eqBarsRef.current[b] * 0.92);
      }
      for (const s of sparksRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.14;
        s.life -= 0.04;
      }
      sparksRef.current = sparksRef.current.filter((s) => s.life > 0);

      for (const j of judgesRef.current) {
        j.y -= 0.75;
        j.life -= 0.032;
      }
      judgesRef.current = judgesRef.current.filter((j) => j.life > 0);

      // --- RENDER 3D PERSPECTIVE RHYTHM HIGHWAY ---
      ctx.save();
      ctx.scale(dpr, dpr);

      if (shakeRef.current > 0) {
        ctx.translate((Math.random() - 0.5) * shakeRef.current, (Math.random() - 0.5) * shakeRef.current);
      }

      const isFever = comboRef.current >= 14;

      // Concert Stage Sky Backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, isFever ? '#2A1806' : '#04140D');
      sky.addColorStop(0.35, isFever ? '#162814' : '#062116');
      sky.addColorStop(1, '#030E09');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Horizon Audio Spectrum Equalizer Bars
      const barCount = eqBarsRef.current.length;
      const barZoneW = TOP_HALF_W * 2.2;
      const barStartX = W / 2 - barZoneW / 2;
      const barStep = barZoneW / barCount;
      for (let b = 0; b < barCount; b++) {
        const bh = eqBarsRef.current[b] * 48;
        ctx.fillStyle = isFever ? 'rgba(251, 191, 36, 0.7)' : 'rgba(16, 185, 129, 0.52)';
        ctx.fillRect(barStartX + b * barStep + 1, TOP_Y - bh - 4, barStep - 3, bh);
      }

      // 3D Trapezoid Highway Deck
      const topL = W / 2 - TOP_HALF_W;
      const topR = W / 2 + TOP_HALF_W;
      const botL = W / 2 - BOT_HALF_W;
      const botR = W / 2 + BOT_HALF_W;

      const deckGrad = ctx.createLinearGradient(0, TOP_Y, 0, H);
      deckGrad.addColorStop(0, '#071F15');
      deckGrad.addColorStop(1, '#0C3121');
      ctx.fillStyle = deckGrad;
      ctx.beginPath();
      ctx.moveTo(topL, TOP_Y);
      ctx.lineTo(topR, TOP_Y);
      ctx.lineTo(botR + 18, H);
      ctx.lineTo(botL - 18, H);
      ctx.closePath();
      ctx.fill();

      // Fever Glowing Outer Highway Rails
      ctx.strokeStyle = isFever ? '#FDE68A' : 'rgba(198,166,103,0.75)';
      ctx.lineWidth = isFever ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(topL, TOP_Y);
      ctx.lineTo(botL - 18, H);
      ctx.moveTo(topR, TOP_Y);
      ctx.lineTo(botR + 18, H);
      ctx.stroke();

      // Perspective Lane Dividers & Pressed Glow Beams
      for (let i = 0; i < 4; i++) {
        const tl = topL + (i / 4) * (TOP_HALF_W * 2);
        const tr = topL + ((i + 1) / 4) * (TOP_HALF_W * 2);
        const bl = botL + (i / 4) * (BOT_HALF_W * 2);
        const br = botL + ((i + 1) / 4) * (BOT_HALF_W * 2);

        if (laneFlashRef.current[i] > 0.02) {
          const beam = ctx.createLinearGradient(0, TOP_Y, 0, STRIKE_Y + 30);
          beam.addColorStop(0, 'rgba(255,255,255,0)');
          beam.addColorStop(1, `${LANE_COLORS[i]}55`);
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(tl, TOP_Y);
          ctx.lineTo(tr, TOP_Y);
          ctx.lineTo(br, STRIKE_Y + 30);
          ctx.lineTo(bl, STRIKE_Y + 30);
          ctx.closePath();
          ctx.fill();
        }

        if (i > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tl, TOP_Y);
          ctx.lineTo(bl, H);
          ctx.stroke();
        }
      }

      // Scrolling BPM Beat Measure Lines (locked to song tempo!)
      if (phaseRef.current === 'playing') {
        const beatMs = 60_000 / activeTrack.bpm;
        const firstBeat = Math.floor(songMs / beatMs) * beatMs;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.2;
        for (let bt = firstBeat; bt <= songMs + activeTrack.approachMs; bt += beatMs) {
          const z = 1 - (bt - songMs) / activeTrack.approachMs;
          if (z < 0 || z > 1.12) continue;
          const leftPt = projectHighway(0, z);
          const rightPt = projectHighway(1, z);
          ctx.beginPath();
          ctx.moveTo(leftPt.x, leftPt.y);
          ctx.lineTo(rightPt.x, rightPt.y);
          ctx.stroke();
        }
      }

      // Strike Receptor Bar (Guitar Hero / Beatstar glowing strike deck)
      const sLeft = projectHighway(0, 1);
      const sRight = projectHighway(1, 1);
      ctx.fillStyle = isFever ? 'rgba(253,230,138,0.22)' : 'rgba(198,166,103,0.16)';
      ctx.fillRect(sLeft.x, STRIKE_Y - 15, sRight.x - sLeft.x, 30);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sLeft.x, STRIKE_Y);
      ctx.lineTo(sRight.x, STRIKE_Y);
      ctx.stroke();

      // 4 Circular 3D Perspective Strike Receptors (R · O · A · R)
      for (let i = 0; i < 4; i++) {
        const p = projectHighway((i + 0.5) / 4, 1);
        const pressed = laneFlashRef.current[i] > 0.15;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(p.x, STRIKE_Y, 34, 14, 0, 0, Math.PI * 2);
        ctx.fillStyle = pressed ? `${LANE_COLORS[i]}66` : 'rgba(6, 24, 16, 0.85)';
        ctx.fill();
        ctx.strokeStyle = pressed ? '#FFFFFF' : LANE_COLORS[i];
        ctx.lineWidth = pressed ? 3.2 : 2;
        ctx.stroke();

        ctx.fillStyle = pressed ? '#FFFFFF' : '#FDE68A';
        ctx.font = '900 15px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_LABELS[i], p.x, STRIKE_Y + 1);
        ctx.restore();
      }

      // Render 3D Approaching Notes & Glowing Hold-Note Ribbons!
      if (phaseRef.current === 'playing') {
        for (const n of notesRef.current) {
          if (n.hit || n.missed) continue;
          const headZ = 1 - (n.hitTimeMs - songMs) / activeTrack.approachMs;
          if (headZ < 0 || headZ > 1.15) continue;

          const laneCenter = (n.lane + 0.5) / 4;
          const col = n.isGolden ? '#FDE68A' : LANE_COLORS[n.lane];

          // Long Hold Ribbon Tail
          if (n.durationMs > 0) {
            const tailZ = Math.max(0, 1 - (n.hitTimeMs + n.durationMs - songMs) / activeTrack.approachMs);
            const clampedHeadZ = Math.min(1, headZ);
            const hPt = projectHighway(laneCenter, clampedHeadZ);
            const tPt = projectHighway(laneCenter, tailZ);
            const hwH = 20 * hPt.scale;
            const hwT = 20 * tPt.scale;

            ctx.fillStyle = n.holding ? 'rgba(254, 240, 138, 0.72)' : `${col}88`;
            ctx.beginPath();
            ctx.moveTo(tPt.x - hwT, tPt.y);
            ctx.lineTo(tPt.x + hwT, tPt.y);
            ctx.lineTo(hPt.x + hwH, hPt.y);
            ctx.lineTo(hPt.x - hwH, hPt.y);
            ctx.closePath();
            ctx.fill();
          }

          // Note Gem Body (3D Beatstar Tile Capsule)
          const pt = projectHighway(laneCenter, n.holding ? 1 : headZ);
          const noteW = 74 * pt.scale;
          const noteH = 26 * pt.scale;

          ctx.save();
          ctx.translate(pt.x, pt.y);
          // 3D drop bevel
          ctx.fillStyle = '#09090B';
          ctx.beginPath();
          ctx.roundRect(-noteW / 2, -noteH / 2 + 3 * pt.scale, noteW, noteH, 8 * pt.scale);
          ctx.fill();

          // Glossy glowing face
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(-noteW / 2, -noteH / 2, noteW, noteH, 8 * pt.scale);
          ctx.fill();

          // White top sheen stripe
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.roundRect(-noteW * 0.38, -noteH * 0.36, noteW * 0.76, noteH * 0.28, 4 * pt.scale);
          ctx.fill();

          ctx.strokeStyle = n.isGolden ? '#FFFFFF' : 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 1.6 * pt.scale;
          ctx.stroke();

          if (pt.scale > 0.55) {
            ctx.fillStyle = '#111111';
            ctx.font = `900 ${Math.round(11 * pt.scale)}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(n.isGolden ? '★' : n.durationMs > 0 ? 'HOLD' : LANE_LABELS[n.lane], 0, 1);
          }
          ctx.restore();
        }
      }

      // Big Center Combo Counter behind notes (classic rhythm game visual!)
      if (phaseRef.current === 'playing' && comboRef.current >= 3) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = isFever ? '#FEF08A' : 'rgba(255,255,255,0.88)';
        ctx.font = '900 34px ui-monospace, monospace';
        ctx.fillText(`${comboRef.current}`, W / 2, 162);
        ctx.font = '800 11px ui-sans-serif, sans-serif';
        ctx.fillStyle = isFever ? '#F59E0B' : '#A7F3D0';
        ctx.fillText(isFever ? 'FEVER OVERDRIVE' : 'COMBO', W / 2, 180);
        ctx.restore();
      }

      // Hit Explosion Sparks
      for (const s of sparksRef.current) {
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Judgement Callouts (PERFECT+, PERFECT, GREAT, MISS)
      for (const j of judgesRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, j.life);
        ctx.font = `900 ${Math.round(18 * j.scale)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.fillText(j.text, W / 2 + 1.5, j.y + 1.5);
        ctx.fillStyle = j.color;
        ctx.fillText(j.text, W / 2, j.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [minScoreToWin]);

  const handleClaimPrize = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScoreToWin));
      if (res?.ok) setClaimedRound(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoClaim = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
    setClaimedRound(true);
  };

  const canWin = score >= minScoreToWin;
  const multVal = combo >= 24 ? 4 : combo >= 14 ? 3 : combo >= 6 ? 2 : 1;

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/35 p-3 sm:p-4 space-y-3 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-3 text-xs">
          <div>
            <span className="text-white/60">{isVi ? 'Điểm' : 'Score'}: </span>
            <span className="font-mono font-extrabold text-sm text-[#FDE68A] tabular-nums">{score}</span>
          </div>
          <span className="text-white/25">·</span>
          <div>
            <span className="text-white/60">Mult: </span>
            <span className={`font-mono font-black tabular-nums ${multVal >= 3 ? 'text-amber-300' : 'text-emerald-300'}`}>
              {multVal}x
            </span>
          </div>
          <span className="text-white/25">·</span>
          <span className="font-mono font-bold text-white tabular-nums">{timeLeft}s</span>
        </div>
        <div className="flex items-center gap-2">
          {combo >= 14 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-300">
              <Flame className="w-3.5 h-3.5" /> FEVER
            </span>
          )}
          <span className="text-[11px] text-white/60 font-mono hidden sm:inline">
            {isVi ? `Mục tiêu: ${minScoreToWin}` : `Target: ${minScoreToWin}`}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[#C6A667]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={score}
        progressTarget={track.targetScore}
        unitLabel={isVi ? 'đ' : 'pts'}
        challengeNote={`${track.bpm} BPM · ${track.durationSec}s`}
        isVi={isVi}
        disabledSwitch={phase === 'playing'}
        onSelectStage={(nextS) => selectStage(nextS)}
      />

      {/* Song / Difficulty Selector (visible when not mid-song) */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {TRACKS.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={phase === 'playing'}
            onClick={() => {
              setSelectedTrackId(t.id);
              setTimeLeft(t.durationSec);
            }}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
              selectedTrackId === t.id
                ? 'bg-[#C6A667] text-[#111111] border-[#FEF08A]'
                : 'bg-black/30 text-white/75 border-white/10 hover:text-white'
            }`}
          >
            <span>{isVi ? t.nameVi : t.nameEn}</span>
            <span className="ml-1.5 opacity-75 font-mono text-[10px]">({t.bpm} BPM)</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center gap-2.5">
        <div className="relative w-full max-w-[480px]">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (phase !== 'playing') return;
              const rect = e.currentTarget.getBoundingClientRect();
              const lane = Math.min(3, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * 4)));
              triggerLaneDown(lane);
            }}
            onPointerUp={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const lane = Math.min(3, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * 4)));
              triggerLaneUp(lane);
            }}
            className="w-full aspect-[480/430] rounded-xl border-2 border-[#C6A667]/40 bg-[#04140D] shadow-2xl touch-none cursor-pointer"
          />

          {phase === 'ready' && (
            <div className="absolute inset-0 rounded-xl bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 p-5 text-center">
              <Music className="w-10 h-10 text-[#FDE68A]" />
              <div className="space-y-1">
                <p className="text-lg font-black text-[#FDE68A]">
                  {isVi ? track.nameVi : track.nameEn}
                </p>
                <p className="text-xs font-mono text-emerald-300">
                  {isVi ? track.diffVi : track.diffEn}
                </p>
                <p className="text-xs text-white/80 max-w-xs pt-1">
                  {isVi
                    ? `Bấm 4 làn R · O · A · R (hoặc phím D, F, J, K) khớp nhạc trống & bass. Giữ phím khi gặp thanh HOLD!`
                    : `Hit lanes R · O · A · R (or keys D, F, J, K) on the beat! Hold down for glowing HOLD ribbons!`}
                </p>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="h-12 px-7 rounded-xl bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-black text-sm inline-flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isVi ? 'BẮT ĐẦU BẢN NHẠC' : 'START TRACK'}</span>
              </button>
            </div>
          )}
          {phase === 'stageclear' && (
            <StageClearModal
              stage={stage}
              score={score}
              stars={summaryStats.accuracy >= 90 ? 3 : summaryStats.accuracy >= 75 ? 2 : 1}
              bonusText={`Rank ${summaryStats.rank} · ${summaryStats.accuracy}%`}
              nextPreview={`${buildStageTrack(TRACKS[stage % TRACKS.length], stage + 1).bpm} BPM · ${isVi ? 'Mục tiêu' : 'Goal'} ${buildStageTrack(TRACKS[stage % TRACKS.length], stage + 1).targetScore}`}
              isVi={isVi}
              onNextStage={() => {
                selectStage(stage + 1);
                window.setTimeout(() => startGame(), 40);
              }}
              onReplayStage={() => startGame()}
            />
          )}
        </div>

        {/* 4 Tactile Beatstar / Arcade Touch Keys (support tap + hold!) */}
        <div className="w-full max-w-[480px] grid grid-cols-4 gap-2">
          {LANE_LABELS.map((lbl, idx) => (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'playing'}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                triggerLaneDown(idx);
              }}
              onPointerUp={() => triggerLaneUp(idx)}
              onPointerCancel={() => triggerLaneUp(idx)}
              style={{ borderColor: `${LANE_COLORS[idx]}88` }}
              className="h-16 rounded-xl bg-[#0D2E20] hover:bg-[#144430] active:scale-[0.96] active:bg-[#C6A667] active:text-[#111111] disabled:opacity-45 border-2 flex flex-col items-center justify-center cursor-pointer select-none touch-none transition"
            >
              <span className="font-mono text-xl font-black leading-none">{lbl}</span>
              <span className="text-[10px] font-mono opacity-65 uppercase mt-1">{LANE_KEYS[idx]}</span>
            </button>
          ))}
        </div>

        {/* End-of-Track Scorecard & Rank Stamp */}
        {phase === 'finished' && (
          <div className="w-full max-w-[480px] rounded-xl bg-[#0D2E20] border border-[#C6A667]/45 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#C6A667] text-[#111111] font-mono font-black text-2xl flex items-center justify-center shrink-0">
                  {summaryStats.rank}
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#FDE68A]">
                    {score} {isVi ? 'điểm' : 'pts'} · {summaryStats.accuracy}% {isVi ? 'chuẩn xác' : 'Accuracy'}
                  </p>
                  <p className="text-[11px] text-white/75 font-mono">
                    Perfect {summaryStats.perfect} · Great {summaryStats.great} · Miss {summaryStats.miss} · Max x{maxCombo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="h-10 px-3 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chơi lại' : 'Replay'}</span>
              </button>
            </div>

            {!canWin && (
              <p className="text-xs text-white/75">
                {isVi
                  ? `Cần tối thiểu ${minScoreToWin} điểm để mở thưởng — thử giữ chuỗi Combo để kích hoạt nhân x4 FEVER nhé!`
                  : `Reach ${minScoreToWin} pts to unlock rewards — hold your Combo streak for 4x FEVER!`}
              </p>
            )}

            {canWin && !claimedRound && (
              <div className="flex flex-wrap gap-2">
                {isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => handleClaimPrize(false)}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{claiming ? (isVi ? 'Đang mở quà...' : 'Claiming...') : isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={claiming || userPoints < extraCost}
                      onClick={() => handleClaimPrize(true)}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] disabled:opacity-50 text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isVi ? `Đổi ${extraCost} điểm mở quà` : `Use ${extraCost} pts`}</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{isVi ? 'Đăng nhập nhận quà thật' : 'Sign In to Claim'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDemoClaim}
                      className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                      <span>{isVi ? 'Thử mở quà' : 'Demo Prize'}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
