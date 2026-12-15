import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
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

const GRID_SIZE = 6;

interface StageConfig {
  nameVi: string;
  nameEn: string;
  moves: number;
  targetScore: number;
  noteVi: string;
  noteEn: string;
  minSeed: number;
}

const STAGES: StageConfig[] = [
  {
    nameVi: 'Vườn Hạt Khởi Nguồn',
    nameEn: 'Origin Sprout',
    moves: 10,
    targetScore: 320,
    noteVi: 'Kích nổ dây chuyền 4 hướng đạt 320 điểm',
    noteEn: 'Trigger 4-way splash chains to hit 320 pts',
    minSeed: 2,
  },
  {
    nameVi: 'Làn Sóng Crema Vàng',
    nameEn: 'Golden Crema Wave',
    moves: 10,
    targetScore: 540,
    noteVi: 'Tạo combo 6+ hạt kích hoạt Fever x2',
    noteEn: 'Chain 6+ pods to activate Fever x2',
    minSeed: 1,
  },
  {
    nameVi: 'Trống Rang Bùng Nổ',
    nameEn: 'Roaster Surge',
    moves: 9,
    targetScore: 780,
    noteVi: 'Ít lượt hơn · Tận dụng hạt cấp 3 nổ lan',
    noteEn: 'Fewer moves · Chain level-3 pods wisely',
    minSeed: 1,
  },
  {
    nameVi: 'Bão Espresso Đại Ngàn',
    nameEn: 'Highland Espresso Storm',
    moves: 9,
    targetScore: 1050,
    noteVi: 'Chuỗi dây chuyền liên hoàn siêu thưởng',
    noteEn: 'Massive cascade multiplier challenge',
    minSeed: 1,
  },
  {
    nameVi: 'Cực Phẩm Hạt Hoàng Kim',
    nameEn: 'Imperial Golden Cascade',
    moves: 8,
    targetScore: 1380,
    noteVi: 'Màn cuối · Quét sạch bảng lập kỷ lục!',
    noteEn: 'Final stage · Clear the board for huge bonuses!',
    minSeed: 0,
  },
];

function createBoard(stageIdx: number): number[] {
  const minSeed = STAGES[stageIdx]?.minSeed ?? 1;
  const cells: number[] = [];
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    const r = Math.random();
    if (r < 0.24) cells.push(3);
    else if (r < 0.56) cells.push(2);
    else if (r < 0.85) cells.push(1);
    else cells.push(minSeed > 0 ? 1 : 0);
  }
  return cells;
}

const POD_STYLES: Record<number, { bg: string; label: string; ring: string }> = {
  0: { bg: 'bg-white/[0.04] border-white/10 text-white/25', label: '·', ring: '' },
  1: { bg: 'bg-emerald-950/90 border-emerald-500/40 text-emerald-300', label: '🌱', ring: '' },
  2: { bg: 'bg-amber-950/90 border-amber-400/55 text-amber-300', label: '🫘', ring: '' },
  3: {
    bg: 'bg-gradient-to-br from-amber-400 via-orange-400 to-rose-500 border-yellow-200 text-[#1c1104] shadow-lg shadow-amber-500/35',
    label: '☕',
    ring: 'animate-pulse',
  },
};

export const RoarBeanChainGame: React.FC<GameProps> = ({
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
  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [board, setBoard] = useState<number[]>(() => createBoard(0));
  const [burstingCells, setBurstingCells] = useState<number[]>([]);
  const [movesLeft, setMovesLeft] = useState(STAGES[0].moves);
  const [stageScore, setStageScore] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [lastChain, setLastChain] = useState(0);
  const [feverActive, setFeverActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const timersRef = useRef<number[]>([]);
  const extraCost = config?.extra_play_cost_points || 45;
  const spec = STAGES[Math.min(STAGES.length - 1, Math.max(0, stage - 1))];

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const startStage = useCallback((targetStage: number, resetTotal = false) => {
    clearTimers();
    const clamped = Math.max(1, Math.min(STAGES.length, targetStage));
    const st = STAGES[clamped - 1];
    setStage(clamped);
    setBoard(createBoard(clamped - 1));
    setBurstingCells([]);
    setMovesLeft(st.moves);
    setStageScore(0);
    if (resetTotal) setTotalScore(0);
    setLastChain(0);
    setFeverActive(false);
    setBusy(false);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const handleCellTap = (index: number) => {
    if (phase !== 'playing' || busy) return;

    setBusy(true);
    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);

    let working = [...board];
    working[index] = Math.min(4, working[index] + 1);
    gameSound.tick();

    let waveCount = 0;
    let totalBursts = 0;
    let gainedPts = 0;
    const isFeverNow = feverActive;

    const runWave = () => {
      const toBurst: number[] = [];
      for (let i = 0; i < working.length; i++) {
        if (working[i] >= 4) toBurst.push(i);
      }

      if (toBurst.length === 0) {
        setBurstingCells([]);
        const nextStageScore = stageScore + gainedPts;
        const nextTotalScore = totalScore + gainedPts;
        setStageScore(nextStageScore);
        setTotalScore(nextTotalScore);
        setLastChain(totalBursts);

        if (totalBursts >= 6) {
          setFeverActive(true);
          gameSound.feverActivate();
        } else if (totalBursts === 0) {
          setFeverActive(false);
        }

        const remainingPods = working.filter((v) => v > 0).length;
        const clearedBoardBonus = remainingPods === 0 ? 250 : 0;
        const finalStageScore = nextStageScore + clearedBoardBonus;
        const finalTotal = nextTotalScore + clearedBoardBonus;

        if (clearedBoardBonus > 0) {
          setStageScore(finalStageScore);
          setTotalScore(finalTotal);
        }

        if (finalStageScore >= spec.targetScore || remainingPods === 0) {
          const bonus = nextMoves * 35 + stage * 60;
          const grandTotal = finalTotal + bonus;
          setTotalScore(grandTotal);
          const nextMax = Math.max(maxStage, Math.min(STAGES.length, stage + 1));
          setMaxStage(nextMax);
          const newBest = Math.max(bestScore, grandTotal);
          setBestScore(newBest);
          onSaveProgress?.({
            currentLevel: Math.min(STAGES.length, stage + 1),
            maxLevel: nextMax,
            bestScore: newBest,
            incrementPlay: true,
          });
          gameSound.stageClearFanfare(stage);
          setBusy(false);
          if (stage >= STAGES.length) {
            setPhase('ended');
          } else {
            setPhase('stageClear');
          }
          return;
        }

        if (nextMoves <= 0) {
          const newBest = Math.max(bestScore, finalTotal);
          setBestScore(newBest);
          onSaveProgress?.({ currentLevel: stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
          gameSound.catchBad();
          setBusy(false);
          setPhase('ended');
          return;
        }

        setBusy(false);
        return;
      }

      waveCount += 1;
      totalBursts += toBurst.length;
      setBurstingCells(toBurst);

      const mul = (isFeverNow ? 2 : 1) * Math.min(4, waveCount);
      gainedPts += toBurst.length * 30 * mul;

      if (waveCount >= 3) {
        gameSound.perfectTimingHit(waveCount + 2);
      } else {
        gameSound.match();
      }

      const nextGrid = [...working];
      for (const idx of toBurst) {
        nextGrid[idx] = 0;
      }
      for (const idx of toBurst) {
        const r = Math.floor(idx / GRID_SIZE);
        const c = idx % GRID_SIZE;
        const dirs = [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ];
        for (const [nr, nc] of dirs) {
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            const ni = nr * GRID_SIZE + nc;
            if (nextGrid[ni] > 0) {
              nextGrid[ni] = Math.min(4, nextGrid[ni] + 1);
            }
          }
        }
      }

      working = nextGrid;
      setBoard(working);

      const tid = window.setTimeout(runWave, 210);
      timersRef.current.push(tid);
    };

    setBoard([...working]);
    const firstTid = window.setTimeout(runWave, 90);
    timersRef.current.push(firstTid);
  };

  const handleClaim = async (usePoints: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(usePoints, totalScore);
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
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((totalScore / 1400) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1f17] to-[#06110c] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={stageScore}
        progressTarget={spec.targetScore}
        unitLabel="pts"
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Tổng điểm:' : 'Total:'} {totalScore.toLocaleString()}
          </span>
          <span className="font-semibold text-sky-300">
            {isVi ? 'Lượt còn:' : 'Moves:'} <strong>{movesLeft}</strong>
          </span>
          {lastChain > 1 && (
            <span className="font-bold text-emerald-300">
              Chain x{lastChain}!
            </span>
          )}
          {feverActive && (
            <span className="inline-flex items-center gap-1 font-black text-yellow-300 animate-pulse">
              <Flame className="h-3.5 w-3.5" /> FEVER x2
            </span>
          )}
        </div>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[400px] overflow-hidden rounded-2xl border border-white/10 bg-[#07150f] p-3">
        <div className="grid grid-cols-6 gap-1.5">
          {board.map((lvl, idx) => {
            const style = POD_STYLES[Math.min(3, Math.max(0, lvl))];
            const isBurst = burstingCells.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={busy || phase !== 'playing'}
                onClick={() => handleCellTap(idx)}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border text-lg font-black transition-all duration-150 active:scale-90 ${style.bg} ${style.ring} ${
                  isBurst ? 'scale-125 ring-2 ring-yellow-300 brightness-125' : 'hover:brightness-110'
                }`}
              >
                <span className="leading-none">{style.label}</span>
                {lvl > 0 && (
                  <span className="mt-0.5 text-[9px] font-mono font-extrabold opacity-80">Lv.{lvl}</span>
                )}
              </button>
            );
          })}
        </div>

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#1a1004] shadow-lg">
              <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">
              {isVi ? 'Nổ Chuỗi Hạt Hoàng Kim' : 'Golden Bean Chain Pop'}
            </h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Chạm vào hạt cà phê để nâng cấp. Hạt Lv.3 khi chạm sẽ phát nổ 4 hướng kích hoạt dây chuyền Combo & FEVER x2!'
                : 'Tap coffee pods to level them up. Lv.3 pods burst in 4 directions triggering explosive combos & FEVER x2!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Bắt Đầu Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={totalScore}
            stars={movesLeft >= 4 ? 3 : movesLeft >= 2 ? 2 : 1}
            bonusText={`+${movesLeft * 35 + stage * 60} pts`}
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
              {stage >= STAGES.length && stageScore >= spec.targetScore
                ? isVi
                  ? 'Bậc Thầy Dây Chuyền!'
                  : 'Chain Reaction Master!'
                : isVi
                ? 'Hết Lượt Chạm!'
                : 'Out of Moves!'}
            </h3>
            <p className="mt-1 font-mono text-base font-bold text-amber-300">{totalScore.toLocaleString()} pts</p>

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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304]"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chơi lại Màn 1' : 'Replay from Stage 1'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoarBeanChainGame;
