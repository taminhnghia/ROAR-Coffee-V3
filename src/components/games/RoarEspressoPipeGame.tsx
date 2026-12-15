import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Flame, Gift, Lightbulb, Play, RotateCcw, Sparkles, Timer, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarEspressoPipeGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type PipeShape = 'straight' | 'elbow' | 'tee' | 'cross' | 'source' | 'cup' | 'block';
type MixerKind = 'milk' | 'cacao' | 'salt' | null;

// Port mask bits: N=1, E=2, S=4, W=8
const BASE_MASK: Record<PipeShape, number> = {
  straight: 1 | 4, // N-S
  elbow: 1 | 2, // N-E
  tee: 1 | 2 | 8, // N-E-W
  cross: 1 | 2 | 4 | 8, // N-E-S-W
  source: 2 | 4, // Boiler exits East or South (fixed per stage via rot)
  cup: 1 | 8, // Cup accepts North or West (fixed per stage via rot)
  block: 0,
};

function rotateMask(mask: number, rotSteps: number): number {
  let m = mask;
  const steps = ((rotSteps % 4) + 4) % 4;
  for (let i = 0; i < steps; i++) {
    let next = 0;
    if (m & 1) next |= 2; // N -> E
    if (m & 2) next |= 4; // E -> S
    if (m & 4) next |= 8; // S -> W
    if (m & 8) next |= 1; // W -> N
    m = next;
  }
  return m;
}

interface PipeCell {
  shape: PipeShape;
  rot: number; // current rotation 0..3
  solutionRot: number;
  locked: boolean;
  mixer: MixerKind;
}

interface PipeStageBlueprint {
  size: number;
  timeLimit: number;
  titleVi: string;
  titleEn: string;
  mixersRequired: Array<Exclude<MixerKind, null>>;
  // Grid encoded cleanly by guaranteed solvable path!
  path: Array<[number, number]>;
  blocks: Array<[number, number]>;
  mixerPositions: Array<{ r: number; c: number; kind: Exclude<MixerKind, null> }>;
}

const PIPE_STAGES: PipeStageBlueprint[] = [
  {
    size: 5,
    timeLimit: 55,
    titleVi: 'Màn 1 · Espresso Sữa Đá',
    titleEn: 'Stage 1 · Iced Milk Espresso',
    mixersRequired: ['milk'],
    path: [[0,0],[0,1],[1,1],[2,1],[2,2],[2,3],[3,3],[4,3],[4,4]],
    blocks: [[1,3],[3,1]],
    mixerPositions: [{ r: 2, c: 2, kind: 'milk' }],
  },
  {
    size: 5,
    timeLimit: 55,
    titleVi: 'Màn 2 · Cà Phê Muối Huế',
    titleEn: 'Stage 2 · Salted Cream Brew',
    mixersRequired: ['salt', 'milk'],
    path: [[0,0],[1,0],[2,0],[2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[3,4],[4,4]],
    blocks: [[0,2],[3,1]],
    mixerPositions: [{ r: 2, c: 0, kind: 'salt' }, { r: 1, c: 3, kind: 'milk' }],
  },
  {
    size: 5,
    timeLimit: 60,
    titleVi: 'Màn 3 · Mocha Cacao Đắk Lắk',
    titleEn: 'Stage 3 · Highland Cacao Mocha',
    mixersRequired: ['cacao', 'milk'],
    path: [[0,0],[0,1],[0,2],[1,2],[2,2],[2,1],[3,1],[4,1],[4,2],[4,3],[4,4]],
    blocks: [[1,0],[3,3],[2,4]],
    mixerPositions: [{ r: 0, c: 2, kind: 'cacao' }, { r: 4, c: 2, kind: 'milk' }],
  },
  {
    size: 5,
    timeLimit: 60,
    titleVi: 'Màn 4 · Bộ Ba Sữa · Muối · Cacao',
    titleEn: 'Stage 4 · Triple Signature Infusion',
    mixersRequired: ['milk', 'cacao', 'salt'],
    path: [[0,0],[0,1],[1,1],[1,2],[0,2],[0,3],[1,3],[2,3],[2,2],[3,2],[3,3],[3,4],[4,4]],
    blocks: [[2,0],[4,1]],
    mixerPositions: [
      { r: 0, c: 3, kind: 'milk' },
      { r: 2, c: 2, kind: 'cacao' },
      { r: 3, c: 4, kind: 'salt' },
    ],
  },
  {
    size: 6,
    timeLimit: 70,
    titleVi: 'Màn 5 · Lò Hơi 9 BAR Cao Nguyên',
    titleEn: 'Stage 5 · 9-BAR Highland Boiler',
    mixersRequired: ['cacao', 'salt'],
    path: [[0,0],[0,1],[0,2],[1,2],[1,1],[2,1],[3,1],[3,2],[3,3],[2,3],[2,4],[3,4],[4,4],[4,5],[5,5]],
    blocks: [[1,4],[4,1],[4,2]],
    mixerPositions: [{ r: 3, c: 1, kind: 'cacao' }, { r: 2, c: 4, kind: 'salt' }],
  },
  {
    size: 6,
    timeLimit: 75,
    titleVi: 'Màn 6 · Đại Mạch Đồng Reserve',
    titleEn: 'Stage 6 · Reserve Copper Circuit',
    mixersRequired: ['milk', 'cacao', 'salt'],
    path: [[0,0],[1,0],[1,1],[0,1],[0,2],[0,3],[1,3],[2,3],[2,2],[3,2],[4,2],[4,3],[3,3],[3,4],[3,5],[4,5],[5,5]],
    blocks: [[2,0],[5,1],[1,5]],
    mixerPositions: [
      { r: 0, c: 3, kind: 'milk' },
      { r: 4, c: 2, kind: 'cacao' },
      { r: 3, c: 5, kind: 'salt' },
    ],
  },
];

function dirBit(dr: number, dc: number): number {
  if (dr === -1) return 1; // N
  if (dc === 1) return 2; // E
  if (dr === 1) return 4; // S
  return 8; // W
}

function shapeAndRotFromMask(mask: number): { shape: PipeShape; rot: number } {
  for (const shape of ['straight', 'elbow', 'tee', 'cross'] as PipeShape[]) {
    for (let rot = 0; rot < 4; rot++) {
      if (rotateMask(BASE_MASK[shape], rot) === mask) {
        return { shape, rot };
      }
    }
  }
  return { shape: 'cross', rot: 0 };
}

function buildStageGrid(bp: PipeStageBlueprint): PipeCell[][] {
  const n = bp.size;
  const grid: PipeCell[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => {
      const shapes: PipeShape[] = ['straight', 'elbow', 'elbow', 'tee'];
      const sh = shapes[Math.floor(Math.random() * shapes.length)];
      const r = Math.floor(Math.random() * 4);
      return { shape: sh, rot: r, solutionRot: r, locked: false, mixer: null };
    })
  );

  bp.blocks.forEach(([r, c]) => {
    grid[r][c] = { shape: 'block', rot: 0, solutionRot: 0, locked: true, mixer: null };
  });

  // Wire guaranteed solution path
  for (let i = 0; i < bp.path.length; i++) {
    const [r, c] = bp.path[i];
    let mask = 0;
    if (i > 0) {
      const [pr, pc] = bp.path[i - 1];
      mask |= dirBit(pr - r, pc - c);
    }
    if (i < bp.path.length - 1) {
      const [nr, nc] = bp.path[i + 1];
      mask |= dirBit(nr - r, nc - c);
    }

    if (i === 0) {
      // Source boiler exits toward bp.path[1]
      const [nr, nc] = bp.path[1];
      const exitBit = dirBit(nr - r, nc - c);
      let sRot = 0;
      for (let k = 0; k < 4; k++) {
        if ((rotateMask(BASE_MASK.source, k) & exitBit) === exitBit) {
          sRot = k;
          break;
        }
      }
      grid[r][c] = { shape: 'source', rot: sRot, solutionRot: sRot, locked: true, mixer: null };
    } else if (i === bp.path.length - 1) {
      const [pr, pc] = bp.path[i - 1];
      const enterBit = dirBit(pr - r, pc - c);
      let cRot = 0;
      for (let k = 0; k < 4; k++) {
        if ((rotateMask(BASE_MASK.cup, k) & enterBit) === enterBit) {
          cRot = k;
          break;
        }
      }
      grid[r][c] = { shape: 'cup', rot: cRot, solutionRot: cRot, locked: true, mixer: null };
    } else {
      const { shape, rot } = shapeAndRotFromMask(mask);
      // Scramble rotation by 1..3 turns so player solves it!
      const scrambled = shape === 'cross' ? 0 : (rot + 1 + Math.floor(Math.random() * 3)) % 4;
      grid[r][c] = { shape, rot: scrambled, solutionRot: rot, locked: false, mixer: null };
    }
  }

  bp.mixerPositions.forEach((m) => {
    if (grid[m.r]?.[m.c]) {
      grid[m.r][m.c].mixer = m.kind;
    }
  });

  return grid;
}

function computeFlow(grid: PipeCell[][]): {
  powered: Set<string>;
  reachedCup: boolean;
  hitMixers: Set<Exclude<MixerKind, null>>;
} {
  const n = grid.length;
  const powered = new Set<string>();
  const hitMixers = new Set<Exclude<MixerKind, null>>();
  let reachedCup = false;

  const queue: Array<[number, number]> = [[0, 0]];
  powered.add('0,0');

  const dirs: Array<[number, number, number, number]> = [
    [-1, 0, 1, 4], // N <-> S
    [0, 1, 2, 8], // E <-> W
    [1, 0, 4, 1], // S <-> N
    [0, -1, 8, 2], // W <-> E
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const cell = grid[r][c];
    if (cell.mixer) hitMixers.add(cell.mixer);
    if (cell.shape === 'cup') reachedCup = true;

    const myMask = rotateMask(BASE_MASK[cell.shape], cell.rot);
    for (const [dr, dc, outBit, inBit] of dirs) {
      if ((myMask & outBit) === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
      const key = `${nr},${nc}`;
      if (powered.has(key)) continue;
      const neighbor = grid[nr][nc];
      const nMask = rotateMask(BASE_MASK[neighbor.shape], neighbor.rot);
      if ((nMask & inBit) !== 0) {
        powered.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  return { powered, reachedCup, hitMixers };
}

const MIXER_LABEL: Record<Exclude<MixerKind, null>, { emoji: string; vi: string; en: string }> = {
  milk: { emoji: '🥛', vi: 'Sữa', en: 'Milk' },
  cacao: { emoji: '🍫', vi: 'Cacao', en: 'Cacao' },
  salt: { emoji: '🧂', vi: 'Muối', en: 'Salt' },
};

export const RoarEspressoPipeGame: React.FC<RoarEspressoPipeGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 260);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [stageIdx, setStageIdx] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'timeout'>('ready');
  const [grid, setGrid] = useState<PipeCell[][]>(() => buildStageGrid(PIPE_STAGES[0]));
  const [timeLeft, setTimeLeft] = useState(PIPE_STAGES[0].timeLimit);
  const [taps, setTaps] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [showFx, setShowFx] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');

  const blueprint = PIPE_STAGES[stageIdx % PIPE_STAGES.length];
  const flow = useMemo(() => computeFlow(grid), [grid]);
  const allMixersConnected = blueprint.mixersRequired.every((m) => flow.hitMixers.has(m));
  const isSolved = flow.reachedCup && allMixersConnected;

  const startStage = useCallback((idx: number, resetScore = false) => {
    ensureLoudspeakerAudioSession(true);
    const bp = PIPE_STAGES[idx % PIPE_STAGES.length];
    setStageIdx(idx);
    setGrid(buildStageGrid(bp));
    setTimeLeft(bp.timeLimit);
    setTaps(0);
    setHintsLeft(2);
    setShowFx(false);
    if (resetScore) {
      setScore(0);
      setClaimed(false);
      setClaimError('');
    }
    setPhase('playing');
    gameSound.dojoGong();
  }, []);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('timeout');
          gameSound.playFail();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Trigger stage win when circuit completes!
  useEffect(() => {
    if (phase !== 'playing' || !isSolved) return;
    const stagePts = 140 + timeLeft * 4 + Math.max(0, 40 - taps);
    const nextScore = score + stagePts;
    setScore(nextScore);
    setPhase('stageclear');
    setShowFx(true);
    gameSound.victoryFanfare();
    gameSound.emitVfx('victory', 1.35, '#C6A667', isVi ? 'CHIẾT XUẤT 9 BAR!' : '9-BAR EXTRACTION!');
    const nextBest = Math.max(bestScore, nextScore);
    setBestScore(nextBest);
    onSaveProgress?.({
      currentLevel: stageIdx + 2,
      maxLevel: stageIdx + 2,
      bestScore: nextBest,
      incrementPlay: true,
    });
  }, [phase, isSolved, timeLeft, taps, score, bestScore, stageIdx, isVi, onSaveProgress]);

  const handleRotateCell = (r: number, c: number) => {
    if (phase !== 'playing') return;
    const cell = grid[r][c];
    if (cell.locked || cell.shape === 'block') return;
    ensureLoudspeakerAudioSession(true);
    gameSound.tick();
    setTaps((t) => t + 1);
    setGrid((prev) =>
      prev.map((row, ri) =>
        row.map((item, ci) => (ri === r && ci === c ? { ...item, rot: (item.rot + 1) % 4 } : item))
      )
    );
  };

  const handleHint = () => {
    if (phase !== 'playing' || hintsLeft <= 0) return;
    // Find first path cell not yet at solutionRot and snap + lock it!
    for (const [r, c] of blueprint.path) {
      const cell = grid[r][c];
      if (!cell.locked && cell.rot !== cell.solutionRot) {
        gameSound.comboStreakChime(2);
        setHintsLeft((h) => h - 1);
        setGrid((prev) =>
          prev.map((row, ri) =>
            row.map((item, ci) =>
              ri === r && ci === c ? { ...item, rot: item.solutionRot, locked: true } : item
            )
          )
        );
        return;
      }
    }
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
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Failed to claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  const renderPipeSvg = (cell: PipeCell, active: boolean) => {
    if (cell.shape === 'block') {
      return (
        <div className="w-full h-full rounded-lg bg-[#291B12] border border-[#5C3A21] flex items-center justify-center text-[10px] text-white/30">
          🪨
        </div>
      );
    }

    const mask = rotateMask(BASE_MASK[cell.shape], cell.rot);
    const strokeOuter = active ? '#FDE68A' : '#855830';
    const strokeInner = active ? '#D97706' : '#3B2314';

    return (
      <svg viewBox="0 0 60 60" className="w-full h-full block">
        {/* North */}
        {(mask & 1) !== 0 && (
          <>
            <line x1="30" y1="0" x2="30" y2="30" stroke={strokeOuter} strokeWidth="14" strokeLinecap="butt" />
            <line x1="30" y1="0" x2="30" y2="30" stroke={strokeInner} strokeWidth="7" strokeLinecap="butt" />
          </>
        )}
        {/* East */}
        {(mask & 2) !== 0 && (
          <>
            <line x1="30" y1="30" x2="60" y2="30" stroke={strokeOuter} strokeWidth="14" strokeLinecap="butt" />
            <line x1="30" y1="30" x2="60" y2="30" stroke={strokeInner} strokeWidth="7" strokeLinecap="butt" />
          </>
        )}
        {/* South */}
        {(mask & 4) !== 0 && (
          <>
            <line x1="30" y1="30" x2="30" y2="60" stroke={strokeOuter} strokeWidth="14" strokeLinecap="butt" />
            <line x1="30" y1="30" x2="30" y2="60" stroke={strokeInner} strokeWidth="7" strokeLinecap="butt" />
          </>
        )}
        {/* West */}
        {(mask & 8) !== 0 && (
          <>
            <line x1="0" y1="30" x2="30" y2="30" stroke={strokeOuter} strokeWidth="14" strokeLinecap="butt" />
            <line x1="0" y1="30" x2="30" y2="30" stroke={strokeInner} strokeWidth="7" strokeLinecap="butt" />
          </>
        )}
        {/* Center Joint */}
        <circle cx="30" cy="30" r={cell.shape === 'source' || cell.shape === 'cup' ? 16 : 9} fill={strokeOuter} />
        <circle cx="30" cy="30" r={cell.shape === 'source' || cell.shape === 'cup' ? 12 : 5} fill={strokeInner} />
      </svg>
    );
  };

  const qualified = score >= minScoreToWin;

  return (
    <div className="w-full max-w-[520px] mx-auto flex flex-col gap-3 select-none">
      {/* Top Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#102218] border border-[#C6A667]/25 px-3 py-2 text-white">
        <div>
          <span className="text-[10px] text-white/60 block">{isVi ? 'Màn chiết xuất' : 'Stage'}</span>
          <span className="font-mono text-sm font-black text-[#FDE68A] tabular-nums">
            {(stageIdx % PIPE_STAGES.length) + 1}/{PIPE_STAGES.length}
          </span>
        </div>
        <div className="text-center">
          <span className="text-[10px] text-white/60 block">{isVi ? 'Thời gian' : 'Timer'}</span>
          <span className={`font-mono text-sm font-black tabular-nums inline-flex items-center gap-1 ${timeLeft <= 12 ? 'text-rose-400' : 'text-emerald-300'}`}>
            <Timer className="w-3.5 h-3.5" /> {timeLeft}s
          </span>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-white/60 block">{isVi ? 'Tổng điểm' : 'Score'}</span>
          <span className="font-mono text-sm font-black text-white tabular-nums">{score}</span>
        </div>
      </div>

      {/* Required Flavor Mixers Strip */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1B120C] border border-[#C6A667]/20 text-xs text-white">
        <span className="font-bold text-[#FDE68A] truncate">
          {isVi ? blueprint.titleVi : blueprint.titleEn}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {blueprint.mixersRequired.map((m) => {
            const ok = flow.hitMixers.has(m);
            return (
              <span
                key={m}
                className={`text-[11px] font-bold ${ok ? 'text-emerald-300' : 'text-white/55'}`}
              >
                {MIXER_LABEL[m].emoji} {isVi ? MIXER_LABEL[m].vi : MIXER_LABEL[m].en} {ok ? '✓' : ''}
              </span>
            );
          })}
        </div>
      </div>

      {/* Pipe Grid Arena */}
      <div className="relative rounded-2xl border border-[#C6A667]/35 bg-gradient-to-b from-[#1E140E] to-[#0D1A13] p-2.5 sm:p-3.5 shadow-2xl overflow-hidden">
        <FireworksOverlay active={showFx} />

        <div
          className="grid gap-1.5 aspect-square w-full"
          style={{ gridTemplateColumns: `repeat(${blueprint.size}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const active = flow.powered.has(`${r},${c}`);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={cell.locked || cell.shape === 'block' || phase !== 'playing'}
                  onClick={() => handleRotateCell(r, c)}
                  className={`relative rounded-xl border overflow-hidden transition-all cursor-pointer disabled:cursor-default active:scale-95 ${
                    cell.shape === 'source'
                      ? 'border-[#FDE047] bg-[#451A03]'
                      : cell.shape === 'cup'
                        ? active && allMixersConnected
                          ? 'border-emerald-400 bg-emerald-950'
                          : 'border-[#C6A667]/60 bg-[#0B2217]'
                        : active
                          ? 'border-[#FDE68A]/70 bg-[#2C1A0E] shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                          : 'border-white/12 bg-[#121D17] hover:border-[#C6A667]/50'
                  }`}
                >
                  {renderPipeSvg(cell, active)}

                  {/* Node Badges */}
                  {cell.shape === 'source' && (
                    <span className="absolute inset-0 flex items-center justify-center text-sm sm:text-base font-black text-white drop-shadow pointer-events-none">
                      <Flame className="w-4 h-4 text-[#FDE047]" />
                    </span>
                  )}
                  {cell.shape === 'cup' && (
                    <span className="absolute inset-0 flex items-center justify-center text-base sm:text-lg pointer-events-none">
                      ☕
                    </span>
                  )}
                  {cell.mixer && (
                    <span
                      className={`absolute inset-0 flex items-center justify-center text-sm sm:text-base drop-shadow pointer-events-none ${
                        active ? 'scale-110' : 'opacity-90'
                      }`}
                    >
                      {MIXER_LABEL[cell.mixer].emoji}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR Espresso Pipe · Nối Ống Chiết Xuất' : 'ROAR Espresso Pipe · Copper Circuit'}
            </h4>
            <p className="mt-2 text-xs text-white/75 max-w-xs leading-relaxed">
              {isVi
                ? 'Chạm xoay các đoạn ống đồng để dẫn dòng Espresso từ lò hơi (🔥) qua đủ bộ trộn hương (🥛🍫🧂) tới ly ROAR (☕) trước khi hết giờ!'
                : 'Tap copper pipe tiles to route pressurized Espresso from the boiler (🔥) through all flavor mixers (🥛🍫🧂) into the ROAR cup (☕)!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(0, true)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Mở van chiết xuất' : 'Start Extraction'}
            </button>
          </div>
        )}

        {/* Timeout Overlay */}
        {phase === 'timeout' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-lg font-black text-rose-300">
              {isVi ? 'Hết giờ chiết xuất!' : 'Extraction Timed Out!'}
            </h4>
            <p className="mt-1 text-xs text-white/75">
              {isVi ? 'Áp suất lò hơi đã hạ. Xoay nối lại mạch đồng thật nhanh nhé!' : 'Boiler pressure dropped. Reconnect the copper pipes!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stageIdx, false)}
              className="mt-4 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isVi ? 'Thử lại màn này' : 'Retry Stage'}
            </button>
          </div>
        )}

        {/* Stage Clear Overlay */}
        {phase === 'stageclear' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-10 h-10 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? `CHIẾT XUẤT HOÀN HẢO MÀN ${stageIdx + 1}!` : `STAGE ${stageIdx + 1} BREWED!`}
            </h4>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {isVi ? `Còn dư ${timeLeft}s · ${taps} lần xoay ống` : `${timeLeft}s left · ${taps} rotations`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage((stageIdx + 1) % PIPE_STAGES.length, false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? `Qua Màn ${((stageIdx + 1) % PIPE_STAGES.length) + 1}` : 'Next Stage'}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => rewards.length && onDemoResult(rewards[0])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Utility Strip */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleHint}
          disabled={phase !== 'playing' || hintsLeft <= 0}
          className="py-2.5 px-3 rounded-xl bg-[#C6A667] hover:bg-[#D5B879] disabled:opacity-40 text-[#081A10] font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Lightbulb className="w-4 h-4" />
          {isVi ? `Gợi ý khóa ống (${hintsLeft})` : `Lock Hint (${hintsLeft})`}
        </button>
        <button
          type="button"
          onClick={() => startStage(stageIdx, false)}
          className="py-2.5 px-3 rounded-xl bg-[#0B1E15] hover:bg-[#133224] border border-[#C6A667]/25 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#C6A667]" />
          {isVi ? 'Xếp lại ống' : 'Reset Pipes'}
        </button>
      </div>
    </div>
  );
};
