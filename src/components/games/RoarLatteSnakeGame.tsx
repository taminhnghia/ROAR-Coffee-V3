import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface GameProps {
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

const COLS = 18;
const ROWS = 14;
const CELL = 26;
const W = COLS * CELL;
const H = ROWS * CELL;

interface Pt {
  x: number;
  y: number;
}

interface StageSpec {
  nameVi: string;
  nameEn: string;
  tickMs: number;
  targetBeans: number;
  walls: Pt[];
  noteVi: string;
  noteEn: string;
}

const STAGES: StageSpec[] = [
  {
    nameVi: 'Vườn Ươm Không Tường',
    nameEn: 'Open Nursery',
    tickMs: 140,
    targetBeans: 10,
    walls: [],
    noteVi: 'Ăn 10 hạt chín đỏ · Không va chạm tường biên',
    noteEn: 'Eat 10 ripe cherries · Clear open highland grid',
  },
  {
    nameVi: 'Hai Trụ Đá Bazan',
    nameEn: 'Twin Basalt Pillars',
    tickMs: 125,
    targetBeans: 12,
    walls: [
      { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 5, y: 8 }, { x: 5, y: 9 },
      { x: 12, y: 4 }, { x: 12, y: 5 }, { x: 12, y: 8 }, { x: 12, y: 9 },
    ],
    noteVi: 'Né 2 cột đá Bazan · Ăn 12 hạt mở màn tiếp',
    noteEn: 'Dodge twin basalt pillars · Collect 12 beans',
  },
  {
    nameVi: 'Cổng Rang Chữ Thập',
    nameEn: 'Cross Roaster Gate',
    tickMs: 112,
    targetBeans: 14,
    walls: [
      { x: 8, y: 5 }, { x: 9, y: 5 }, { x: 8, y: 8 }, { x: 9, y: 8 },
      { x: 4, y: 6 }, { x: 4, y: 7 }, { x: 13, y: 6 }, { x: 13, y: 7 },
    ],
    noteVi: 'Ăn Sao Vàng nhận +80đ · Ăn Đá Lạnh làm chậm tốc độ',
    noteEn: 'Gold Stars grant +80 pts · Ice Cubes slow speed',
  },
  {
    nameVi: 'Mê Cung Cầu Đất',
    nameEn: 'Cau Dat Ridge Maze',
    tickMs: 98,
    targetBeans: 16,
    walls: [
      { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 },
      { x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 },
      { x: 3, y: 10 }, { x: 4, y: 10 }, { x: 5, y: 10 },
      { x: 12, y: 10 }, { x: 13, y: 10 }, { x: 14, y: 10 },
    ],
    noteVi: 'Tốc độ cao · 16 hạt vượt mê cung Cầu Đất',
    noteEn: 'High velocity · Collect 16 beans through ridge walls',
  },
  {
    nameVi: 'Đỉnh Cao Rắn Hoàng Kim',
    nameEn: 'Golden Serpent Summit',
    tickMs: 86,
    targetBeans: 18,
    walls: [
      { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 10, y: 3 }, { x: 11, y: 3 },
      { x: 6, y: 10 }, { x: 7, y: 10 }, { x: 10, y: 10 }, { x: 11, y: 10 },
      { x: 8, y: 6 }, { x: 9, y: 7 },
    ],
    noteVi: 'Màn cuối siêu tốc · Ăn 18 hạt lập kỷ lục ROAR!',
    noteEn: 'Turbo finale · Collect 18 beans to claim the crown!',
  },
];

function randomFreeCell(snake: Pt[], walls: Pt[], exclude?: Pt | null): Pt {
  for (let tries = 0; tries < 200; tries++) {
    const x = Math.floor(Math.random() * COLS);
    const y = Math.floor(Math.random() * ROWS);
    if (snake.some((s) => s.x === x && s.y === y)) continue;
    if (walls.some((w) => w.x === x && w.y === y)) continue;
    if (exclude && exclude.x === x && exclude.y === y) continue;
    return { x, y };
  }
  return { x: 1, y: 1 };
}

export const RoarLatteSnakeGame: React.FC<GameProps> = ({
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [eaten, setEaten] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const stateRef = useRef({
    snake: [
      { x: 4, y: 7 },
      { x: 3, y: 7 },
      { x: 2, y: 7 },
    ] as Pt[],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 12, y: 7 } as Pt,
    bonus: null as (Pt & { kind: 'gold' | 'ice'; ttl: number }) | null,
    slowTicks: 0,
    eaten: 0,
    score: 0,
    stage: 1,
    active: false,
  });

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = STAGES[Math.min(STAGES.length - 1, Math.max(0, stage - 1))];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(STAGES.length, targetStage));
    const st = STAGES[clamped - 1];
    const initSnake: Pt[] = [
      { x: 3, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 1 },
    ];
    const s = stateRef.current;
    s.snake = initSnake;
    s.dir = { x: 1, y: 0 };
    s.nextDir = { x: 1, y: 0 };
    s.food = randomFreeCell(initSnake, st.walls);
    s.bonus = null;
    s.slowTicks = 0;
    s.eaten = 0;
    s.stage = clamped;
    s.active = true;
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    setStage(clamped);
    setEaten(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const setDir = useCallback((dx: number, dy: number) => {
    const s = stateRef.current;
    if (!s.active) return;
    if (s.dir.x === -dx && s.dir.y === -dy) return;
    s.nextDir = { x: dx, y: dy };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.active) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        setDir(0, -1);
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        setDir(0, 1);
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        setDir(-1, 0);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        setDir(1, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setDir]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let timerId = 0;

    const draw = () => {
      const s = stateRef.current;
      const st = STAGES[s.stage - 1];
      ctx.fillStyle = '#07140e';
      ctx.fillRect(0, 0, W, H);

      // Subtle checkerboard grid
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.025)';
            ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
          }
        }
      }

      // Basalt walls
      for (const w of st.walls) {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(w.x * CELL + 2, w.y * CELL + 2, CELL - 4, CELL - 4, 5);
        ctx.fill();
        ctx.stroke();
      }

      // Food cherry
      ctx.fillStyle = '#EF4444';
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(s.food.x * CELL + CELL / 2, s.food.y * CELL + CELL / 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Bonus item
      if (s.bonus) {
        ctx.fillStyle = s.bonus.kind === 'gold' ? '#FACC15' : '#38BDF8';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(s.bonus.x * CELL + CELL / 2, s.bonus.y * CELL + CELL / 2, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.bonus.kind === 'gold' ? '★' : '❄', s.bonus.x * CELL + CELL / 2, s.bonus.y * CELL + CELL / 2 + 1);
      }

      // Snake body
      s.snake.forEach((seg, idx) => {
        const isHead = idx === 0;
        ctx.fillStyle = isHead ? '#FDE047' : idx % 2 === 0 ? '#10B981' : '#059669';
        ctx.beginPath();
        ctx.roundRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4, isHead ? 7 : 5);
        ctx.fill();
        if (isHead) {
          ctx.fillStyle = '#111827';
          ctx.beginPath();
          ctx.arc(seg.x * CELL + CELL / 2 + s.dir.x * 4 - s.dir.y * 4, seg.y * CELL + CELL / 2 + s.dir.y * 4 + s.dir.x * 4, 2.2, 0, Math.PI * 2);
          ctx.arc(seg.x * CELL + CELL / 2 + s.dir.x * 4 + s.dir.y * 4, seg.y * CELL + CELL / 2 + s.dir.y * 4 - s.dir.x * 4, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    const step = () => {
      const s = stateRef.current;
      if (!s.active) return;
      const st = STAGES[s.stage - 1];
      s.dir = s.nextDir;
      const head = { x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y };

      const hitWall =
        head.x < 0 ||
        head.x >= COLS ||
        head.y < 0 ||
        head.y >= ROWS ||
        st.walls.some((w) => w.x === head.x && w.y === head.y) ||
        s.snake.some((seg) => seg.x === head.x && seg.y === head.y);

      if (hitWall) {
        s.active = false;
        const newBest = Math.max(bestScore, s.score);
        setBestScore(newBest);
        onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
        gameSound.catchBad();
        setPhase('ended');
        return;
      }

      s.snake.unshift(head);

      if (head.x === s.food.x && head.y === s.food.y) {
        s.eaten += 1;
        s.score += 35 + s.stage * 10;
        setEaten(s.eaten);
        setScore(s.score);
        gameSound.coin();
        if (s.eaten >= st.targetBeans) {
          s.active = false;
          const bonusPts = s.stage * 90 + s.snake.length * 5;
          s.score += bonusPts;
          setScore(s.score);
          const nextMax = Math.max(maxStage, Math.min(STAGES.length, s.stage + 1));
          setMaxStage(nextMax);
          const newBest = Math.max(bestScore, s.score);
          setBestScore(newBest);
          onSaveProgress?.({
            currentLevel: Math.min(STAGES.length, s.stage + 1),
            maxLevel: nextMax,
            bestScore: newBest,
            incrementPlay: true,
          });
          gameSound.stageClearFanfare(s.stage);
          setPhase(s.stage >= STAGES.length ? 'ended' : 'stageClear');
          return;
        }
        s.food = randomFreeCell(s.snake, st.walls, s.bonus);
        if (!s.bonus && Math.random() < 0.35) {
          const bPt = randomFreeCell(s.snake, st.walls, s.food);
          s.bonus = { ...bPt, kind: Math.random() < 0.65 ? 'gold' : 'ice', ttl: 42 };
        }
      } else {
        s.snake.pop();
      }

      if (s.bonus) {
        if (head.x === s.bonus.x && head.y === s.bonus.y) {
          if (s.bonus.kind === 'gold') {
            s.score += 80;
            setScore(s.score);
            gameSound.feverActivate();
          } else {
            s.slowTicks = 28;
            s.score += 40;
            setScore(s.score);
            gameSound.powerupCollect();
          }
          s.bonus = null;
        } else {
          s.bonus.ttl -= 1;
          if (s.bonus.ttl <= 0) s.bonus = null;
        }
      }

      if (s.slowTicks > 0) s.slowTicks -= 1;
      draw();
      const delay = s.slowTicks > 0 ? Math.round(st.tickMs * 1.45) : st.tickMs;
      timerId = window.setTimeout(step, delay);
    };

    draw();
    timerId = window.setTimeout(step, STAGES[stateRef.current.stage - 1].tickMs);
    return () => window.clearTimeout(timerId);
  }, [phase, bestScore, maxStage, onSaveProgress]);

  const handleClaim = async (usePoints: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(usePoints, score);
      if (res?.reward) {
        setWonReward(res.reward);
        gameSound.win();
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleDemo = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1200) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0a1d14] to-[#050f0a] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={eaten}
        progressTarget={spec.targetBeans}
        unitLabel={isVi ? 'hạt' : 'beans'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <span className="font-mono font-bold text-amber-300">
          {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
        </span>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[468px] overflow-hidden rounded-xl border border-white/10 bg-[#050d09]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block w-full h-auto touch-none select-none"
          onPointerDown={(e) => {
            touchStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            if (!touchStartRef.current) return;
            const dx = e.clientX - touchStartRef.current.x;
            const dy = e.clientY - touchStartRef.current.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
              if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
              else setDir(0, dy > 0 ? 1 : -1);
            }
            touchStartRef.current = null;
          }}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-amber-400 text-[#08150d] shadow-lg text-2xl">
              🐍
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Rắn Hạt Cổ Điển' : 'ROAR Classic Espresso Snake'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Điều khiển rắn ăn hạt cà phê chín đỏ, Sao Vàng +80đ & Đá Lạnh làm chậm qua 5 bản đồ đá Bazan!'
                : 'Guide the serpent to eat ripe cherries, +80 Gold Stars & Slow-Mo Ice across 5 basalt-walled grids!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Chơi Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={3}
            bonusText={`+${stage * 90} pts`}
            nextPreview={isVi ? STAGES[stage]?.nameVi : STAGES[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/82 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {eaten >= spec.targetBeans && stage >= STAGES.length
                ? isVi ? 'Vua Rắn Cao Nguyên!' : 'Highland Snake Legend!'
                : isVi ? 'Va Chạm Rồi!' : 'Game Over!'}
            </h3>
            <p className="mt-1 font-mono text-base font-bold text-amber-300">{score.toLocaleString()} pts</p>

            {wonReward ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200">
                {isVi ? wonReward.label_vi : wonReward.label_en}
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {remainingFreeToday > 0 ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40 cursor-pointer"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chơi lại Màn 1' : 'Replay from Stage 1'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 mx-auto max-w-[260px] grid grid-cols-3 gap-2">
        <div />
        <button type="button" onPointerDown={() => setDir(0, -1)} aria-label="Up" className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 cursor-pointer">
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button type="button" onPointerDown={() => setDir(-1, 0)} aria-label="Left" className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 cursor-pointer">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button type="button" onPointerDown={() => setDir(0, 1)} aria-label="Down" className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 cursor-pointer">
          <ArrowDown className="h-5 w-5" />
        </button>
        <button type="button" onPointerDown={() => setDir(1, 0)} aria-label="Right" className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 cursor-pointer">
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default RoarLatteSnakeGame;
