import React, { useCallback, useMemo, useState } from 'react';
import { Droplets, Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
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

const FLAVORS = [
  { id: 0, nameVi: 'Espresso', nameEn: 'Espresso', hex: '#78350F', icon: '☕' },
  { id: 1, nameVi: 'Matcha', nameEn: 'Matcha', hex: '#10B981', icon: '🍵' },
  { id: 2, nameVi: 'Caramel', nameEn: 'Caramel', hex: '#F59E0B', icon: '🍯' },
  { id: 3, nameVi: 'Berry', nameEn: 'Berry', hex: '#E11D48', icon: '🍒' },
  { id: 4, nameVi: 'Bạc Hà', nameEn: 'Mint', hex: '#0284C7', icon: '❄️' },
  { id: 5, nameVi: 'Vani', nameEn: 'Vanilla', hex: '#A855F7', icon: '🌼' },
];

interface StageSpec {
  nameVi: string;
  nameEn: string;
  size: number;
  colors: number;
  maxMoves: number;
  noteVi: string;
  noteEn: string;
}

const STAGES: StageSpec[] = [
  { nameVi: 'Tách Nhỏ 7×7', nameEn: '7×7 Tasting Cup', size: 7, colors: 5, maxMoves: 14, noteVi: 'Chọn nốt hương từ góc trên-trái để phủ đồng màu toàn bảng', noteEn: 'Flood the entire 7×7 grid from top-left within 14 moves' },
  { nameVi: 'Khay Nếm 8×8', nameEn: '8×8 Cupping Tray', size: 8, colors: 5, maxMoves: 16, noteVi: 'Tối ưu lượt chọn nhóm ô lớn để dư lượt nhận thưởng!', noteEn: 'Expand into large clusters to bank spare move bonuses!' },
  { nameVi: 'Lưới Hương 9×9', nameEn: '9×9 Flavor Wheel', size: 9, colors: 6, maxMoves: 19, noteVi: '6 nốt hương đầy đủ · Tính toán lan tỏa thông minh', noteEn: 'All 6 coffee notes active · Plan sweeping expansions' },
  { nameVi: 'Bản Đồ Rang 10×10', nameEn: '10×10 Roast Grid', size: 10, colors: 6, maxMoves: 21, noteVi: '100 ô hương vị · Chỉ 21 lượt phủ trọn bảng!', noteEn: '100 cells · Conquer the full board within 21 moves!' },
  { nameVi: 'Cực Phẩm 10×10 Master', nameEn: '10×10 Master Flood', size: 10, colors: 6, maxMoves: 18, noteVi: 'Thử thách tối thượng · Chỉ 18 lượt phủ 100% bảng!', noteEn: 'Master challenge · Flood 100% in just 18 moves!' },
];

function makeGrid(size: number, colors: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < size * size; i++) {
    out.push(Math.floor(Math.random() * colors));
  }
  return out;
}

function getConnectedRegion(grid: number[], size: number): Set<number> {
  const startColor = grid[0];
  const visited = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const r = Math.floor(cur / size);
    const c = cur % size;
    const neighbors = [
      r > 0 ? cur - size : -1,
      r < size - 1 ? cur + size : -1,
      c > 0 ? cur - 1 : -1,
      c < size - 1 ? cur + 1 : -1,
    ];
    for (const n of neighbors) {
      if (n >= 0 && !visited.has(n) && grid[n] === startColor) {
        visited.add(n);
        queue.push(n);
      }
    }
  }
  return visited;
}

export const RoarAromaFloodGame: React.FC<GameProps> = ({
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
  const [grid, setGrid] = useState<number[]>(() => makeGrid(STAGES[0].size, STAGES[0].colors));
  const [movesLeft, setMovesLeft] = useState(STAGES[0].maxMoves);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = STAGES[Math.min(STAGES.length - 1, Math.max(0, stage - 1))];

  const region = useMemo(() => getConnectedRegion(grid, spec.size), [grid, spec.size]);
  const coveragePct = Math.round((region.size / (spec.size * spec.size)) * 100);

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(STAGES.length, targetStage));
    const st = STAGES[clamped - 1];
    setStage(clamped);
    setGrid(makeGrid(st.size, st.colors));
    setMovesLeft(st.maxMoves);
    if (resetScore) setScore(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const pickColor = (colorId: number) => {
    if (phase !== 'playing') return;
    if (grid[0] === colorId) return;

    const prevSize = region.size;
    const nextGrid = [...grid];
    region.forEach((idx) => {
      nextGrid[idx] = colorId;
    });

    const nextRegion = getConnectedRegion(nextGrid, spec.size);
    const gainedCells = Math.max(0, nextRegion.size - prevSize);
    const nextMoves = movesLeft - 1;
    const stepPts = gainedCells * (12 + stage * 3);
    const nextScore = score + stepPts;

    setGrid(nextGrid);
    setMovesLeft(nextMoves);
    setScore(nextScore);

    if (gainedCells >= 6) gameSound.coin();
    else gameSound.tick();

    if (nextRegion.size >= spec.size * spec.size) {
      const bonus = nextMoves * 45 + stage * 90;
      const grand = nextScore + bonus;
      setScore(grand);
      const nextMax = Math.max(maxStage, Math.min(STAGES.length, stage + 1));
      setMaxStage(nextMax);
      const newBest = Math.max(bestScore, grand);
      setBestScore(newBest);
      onSaveProgress?.({
        currentLevel: Math.min(STAGES.length, stage + 1),
        maxLevel: nextMax,
        bestScore: newBest,
        incrementPlay: true,
      });
      gameSound.stageClearFanfare(stage);
      setPhase(stage >= STAGES.length ? 'ended' : 'stageClear');
      return;
    }

    if (nextMoves <= 0) {
      const newBest = Math.max(bestScore, nextScore);
      setBestScore(newBest);
      onSaveProgress?.({ currentLevel: stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
      gameSound.catchBad();
      setPhase('ended');
    }
  };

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
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1500) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  const activePalette = FLAVORS.slice(0, spec.colors);

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1c18] to-[#06100d] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={coveragePct}
        progressTarget={100}
        unitLabel="%"
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          <span className="font-bold text-sky-300">
            {isVi ? 'Lượt còn:' : 'Moves:'} {movesLeft}
          </span>
        </div>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[390px] overflow-hidden rounded-2xl border border-white/10 bg-[#071410] p-3">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${spec.size}, minmax(0, 1fr))` }}
        >
          {grid.map((cId, idx) => {
            const fl = FLAVORS[cId] || FLAVORS[0];
            const inRegion = region.has(idx);
            return (
              <div
                key={idx}
                style={{ backgroundColor: fl.hex }}
                className={`aspect-square rounded-md flex items-center justify-center transition-transform duration-150 ${
                  idx === 0 ? 'ring-2 ring-yellow-300' : inRegion ? 'opacity-100' : 'opacity-80'
                }`}
              >
                {idx === 0 && <span className="text-[11px] leading-none">★</span>}
              </div>
            );
          })}
        </div>

        {/* Color Pickers */}
        <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
          {activePalette.map((fl) => {
            const isCurrent = grid[0] === fl.id;
            return (
              <button
                key={fl.id}
                type="button"
                disabled={phase !== 'playing' || isCurrent}
                onClick={() => pickColor(fl.id)}
                style={{ backgroundColor: fl.hex }}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-white font-bold text-[11px] transition-transform active:scale-95 cursor-pointer ${
                  isCurrent
                    ? 'opacity-35 border-white/10 cursor-not-allowed'
                    : 'border-white/30 hover:brightness-110 shadow-md'
                }`}
              >
                <span className="text-sm leading-none">{fl.icon}</span>
                <span className="mt-0.5 truncate max-w-full">{isVi ? fl.nameVi : fl.nameEn}</span>
              </button>
            );
          })}
        </div>

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/78 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-amber-400 text-[#09150d] shadow-lg">
              <Droplets className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Lan Tỏa Hương Vị' : 'ROAR Aroma Flood'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Chọn màu hương vị để lan tỏa từ ô ngôi sao góc trên-trái cho tới khi phủ đồng nhất 100% bảng trong số lượt giới hạn!'
                : 'Choose flavor notes to flood-fill from the top-left star until 100% of the board matches within your move limit!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Bắt Đầu Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={movesLeft >= 4 ? 3 : movesLeft >= 2 ? 2 : 1}
            bonusText={`+${movesLeft * 45 + stage * 90} pts`}
            nextPreview={isVi ? STAGES[stage]?.nameVi : STAGES[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/84 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {coveragePct >= 100 ? (isVi ? 'Chinh Phục Trọn 5 Màn!' : 'All 5 Flood Boards Cleared!') : isVi ? 'Hết Lượt Phủ Màu!' : 'Out of Moves!'}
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
    </div>
  );
};

export default RoarAromaFloodGame;
