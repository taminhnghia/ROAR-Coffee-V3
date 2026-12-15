import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Coins,
  Gift,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';

interface CoffeeConnectGameProps {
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

interface TileSymbol {
  id: number;
  emoji: string;
  labelVi: string;
  labelEn: string;
  tint: string;
}

const SYMBOLS: TileSymbol[] = [
  { id: 1, emoji: '🦁', labelVi: 'Sư Tử', labelEn: 'Lion', tint: 'bg-[#FFF3DA] dark:bg-[#2F2819] border-[#C6A667]/50' },
  { id: 2, emoji: '🐯', labelVi: 'Hổ', labelEn: 'Tiger', tint: 'bg-[#FFE8D6] dark:bg-[#312217] border-[#D98236]/50' },
  { id: 3, emoji: '🦊', labelVi: 'Cáo', labelEn: 'Fox', tint: 'bg-[#FFE4D9] dark:bg-[#331F19] border-[#E06B47]/50' },
  { id: 4, emoji: '🦅', labelVi: 'Đại Bàng', labelEn: 'Eagle', tint: 'bg-[#E3EFFA] dark:bg-[#192836] border-[#5B95C9]/50' },
  { id: 5, emoji: '🐺', labelVi: 'Sói', labelEn: 'Wolf', tint: 'bg-[#E9ECF2] dark:bg-[#222730] border-[#8290A6]/50' },
  { id: 6, emoji: '🦉', labelVi: 'Cú Mèo', labelEn: 'Owl', tint: 'bg-[#EFE6F7] dark:bg-[#271F33] border-[#9C7BC7]/50' },
  { id: 7, emoji: '🐆', labelVi: 'Báo Đen', labelEn: 'Panther', tint: 'bg-[#E2EFE8] dark:bg-[#162C22] border-[#3E8E63]/50' },
  { id: 8, emoji: '☕', labelVi: 'Phin', labelEn: 'Phin', tint: 'bg-[#EFE5D8] dark:bg-[#2A221A] border-[#9B7248]/50' },
  { id: 9, emoji: '🫘', labelVi: 'Robusta', labelEn: 'Robusta', tint: 'bg-[#EBE1D2] dark:bg-[#271E17] border-[#7E5734]/50' },
  { id: 10, emoji: '🍫', labelVi: 'Cacao', labelEn: 'Cocoa', tint: 'bg-[#F2E0D5] dark:bg-[#2F1E18] border-[#8F4D36]/50' },
  { id: 11, emoji: '🍊', labelVi: 'Cam Vàng', labelEn: 'Citrus', tint: 'bg-[#FFF0D4] dark:bg-[#332714] border-[#E09B2D]/50' },
  { id: 12, emoji: '🧂', labelVi: 'Muối Kem', labelEn: 'Salt', tint: 'bg-[#E4F4F1] dark:bg-[#162D2A] border-[#4AA396]/50' },
];

type CellCoord = { r: number; c: number };

// Classic Pikachu 0/1/2-turn BFS pathfinder on padded grid (rows+2 x cols+2)
function findConnectPath(
  grid: number[][],
  a: CellCoord,
  b: CellCoord
): CellCoord[] | null {
  if (a.r === b.r && a.c === b.c) return null;
  if (grid[a.r][a.c] === 0 || grid[a.r][a.c] !== grid[b.r][b.c]) return null;

  const rows = grid.length;
  const cols = grid[0].length;
  // Build padded grid (+1 border of 0s around edges)
  const R = rows + 2;
  const C = cols + 2;
  const isEmpty = (pr: number, pc: number) => {
    if (pr === b.r + 1 && pc === b.c + 1) return true;
    if (pr === 0 || pr === R - 1 || pc === 0 || pc === C - 1) return true;
    return grid[pr - 1][pc - 1] === 0;
  };

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  // State: [pr, pc, dirIdx, turns, path]
  // visited[pr][pc][dirIdx] = minTurns
  const bestTurns: number[][][] = Array.from({ length: R }, () =>
    Array.from({ length: C }, () => [9, 9, 9, 9])
  );

  interface Node {
    r: number;
    c: number;
    dir: number;
    turns: number;
    path: CellCoord[];
  }

  const queue: Node[] = [];
  const startR = a.r + 1;
  const startC = a.c + 1;
  const endR = b.r + 1;
  const endC = b.c + 1;

  for (let d = 0; d < 4; d++) {
    bestTurns[startR][startC][d] = 0;
    queue.push({ r: startR, c: startC, dir: d, turns: 0, path: [{ r: startR, c: startC }] });
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (let d = 0; d < 4; d++) {
      const nextTurns = cur.dir === d ? cur.turns : cur.turns + 1;
      if (nextTurns > 2) continue;
      let nr = cur.r + dirs[d][0];
      let nc = cur.c + dirs[d][1];
      while (nr >= 0 && nr < R && nc >= 0 && nc < C && isEmpty(nr, nc)) {
        if (nr === endR && nc === endC) {
          return [...cur.path, { r: nr, c: nc }];
        }
        if (bestTurns[nr][nc][d] > nextTurns) {
          bestTurns[nr][nc][d] = nextTurns;
          queue.push({
            r: nr,
            c: nc,
            dir: d,
            turns: nextTurns,
            path: [...cur.path, { r: nr, c: nc }],
          });
        }
        nr += dirs[d][0];
        nc += dirs[d][1];
      }
    }
  }
  return null;
}

function findAnyPair(grid: number[][]): [CellCoord, CellCoord] | null {
  const cells: CellCoord[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (grid[r][c] > 0) cells.push({ r, c });
    }
  }
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      if (grid[cells[i].r][cells[i].c] === grid[cells[j].r][cells[j].c]) {
        if (findConnectPath(grid, cells[i], cells[j])) {
          return [cells[i], cells[j]];
        }
      }
    }
  }
  return null;
}

function buildLevelGrid(level: number): number[][] {
  const rows = level >= 3 ? 6 : 4;
  const cols = level >= 2 ? 8 : 6;
  const total = rows * cols;
  const pairCount = total / 2;
  const symbolPoolSize = Math.min(SYMBOLS.length, 6 + level * 2);
  const bag: number[] = [];
  for (let i = 0; i < pairCount; i++) {
    const symId = (i % symbolPoolSize) + 1;
    bag.push(symId, symId);
  }
  // Fisher-Yates shuffle
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  const grid: number[][] = [];
  for (let r = 0; r < rows; r++) {
    grid.push(bag.slice(r * cols, (r + 1) * cols));
  }
  return grid;
}

function shuffleRemaining(grid: number[][]): number[][] {
  const vals: number[] = [];
  for (const row of grid) for (const v of row) if (v > 0) vals.push(v);
  for (let i = vals.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [vals[i], vals[j]] = [vals[j], vals[i]];
  }
  let idx = 0;
  return grid.map((row) => row.map((v) => (v > 0 ? vals[idx++] : 0)));
}

export const CoffeeConnectGame: React.FC<CoffeeConnectGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 300;
  const extraCost = config?.extra_play_cost_points ?? 35;

  const initialLevel = Math.max(1, Number(savedProgress?.current_level || 1));
  const [level, setLevel] = useState<number>(initialLevel);
  const [maxLevel, setMaxLevel] = useState<number>(Math.max(initialLevel, Number(savedProgress?.max_level || 1)));
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [grid, setGrid] = useState<number[][]>(() => buildLevelGrid(initialLevel));
  const [selected, setSelected] = useState<CellCoord | null>(null);
  const [hintPair, setHintPair] = useState<[CellCoord, CellCoord] | null>(null);
  const [flashPath, setFlashPath] = useState<CellCoord[] | null>(null);
  const [combo, setCombo] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(95);
  const [shufflesLeft, setShufflesLeft] = useState<number>(3);
  const [hintsLeft, setHintsLeft] = useState<number>(3);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [stageCleared, setStageCleared] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimedThisRun, setClaimedThisRun] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const remainingTiles = useMemo(
    () => grid.reduce((s, row) => s + row.filter((v) => v > 0).length, 0),
    [grid]
  );

  const rows = grid.length;
  const cols = grid[0].length;
  const isTimeUp = timeLeft <= 0 && remainingTiles > 0;

  // Countdown timer
  useEffect(() => {
    if (stageCleared || isTimeUp || remainingTiles === 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stageCleared, isTimeUp, remainingTiles]);

  // Persist level & best score
  useEffect(() => {
    onSaveProgress?.({
      currentLevel: level,
      maxLevel: Math.max(level, maxLevel),
      bestScore: Math.max(bestScore, score),
      stateJson: { level, score },
    });
  }, [level, maxLevel, bestScore, score]);

  const startStage = useCallback((nextLvl: number, resetScore = false) => {
    setLevel(nextLvl);
    setMaxLevel((m) => Math.max(m, nextLvl));
    setGrid(buildLevelGrid(nextLvl));
    setSelected(null);
    setHintPair(null);
    setFlashPath(null);
    setCombo(0);
    setTimeLeft(Math.max(65, 105 - nextLvl * 4));
    setShufflesLeft(3);
    setHintsLeft(3);
    setStageCleared(false);
    if (resetScore) {
      setScore(0);
      setClaimedThisRun(false);
    }
  }, []);

  const handleTileClick = (r: number, c: number) => {
    if (isTimeUp || stageCleared || grid[r][c] === 0) return;
    setHintPair(null);

    if (!selected) {
      setSelected({ r, c });
      if (soundOn) gameSound.playClick();
      return;
    }

    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }

    const path = findConnectPath(grid, selected, { r, c });
    if (path) {
      const nextCombo = combo + 1;
      const gained = 30 + Math.min(50, nextCombo * 10);
      const nextScore = score + gained;
      setCombo(nextCombo);
      setScore(nextScore);
      if (nextScore > bestScore) setBestScore(nextScore);
      setFlashPath(path);
      setSelected(null);
      if (soundOn) gameSound.playCorrect();

      const nextGrid = grid.map((row) => [...row]);
      nextGrid[selected.r][selected.c] = 0;
      nextGrid[r][c] = 0;

      window.setTimeout(() => setFlashPath(null), 260);

      const leftCount = nextGrid.reduce((s, row) => s + row.filter((v) => v > 0).length, 0);
      if (leftCount === 0) {
        const timeBonus = timeLeft * 4;
        const finalScore = nextScore + timeBonus;
        setGrid(nextGrid);
        setScore(finalScore);
        if (finalScore > bestScore) setBestScore(finalScore);
        setStageCleared(true);
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      } else {
        // Auto-shuffle if deadlocked
        if (!findAnyPair(nextGrid)) {
          setGrid(shuffleRemaining(nextGrid));
        } else {
          setGrid(nextGrid);
        }
      }
    } else {
      setCombo(0);
      setSelected({ r, c });
      if (soundOn) gameSound.playWrong();
    }
  };

  const handleHint = () => {
    if (hintsLeft <= 0 || isTimeUp || stageCleared) return;
    const pair = findAnyPair(grid);
    if (pair) {
      setHintPair(pair);
      setHintsLeft((h) => h - 1);
      if (soundOn) gameSound.playTick();
    }
  };

  const handleShuffle = () => {
    if (shufflesLeft <= 0 || isTimeUp || stageCleared) return;
    setGrid((g) => shuffleRemaining(g));
    setSelected(null);
    setHintPair(null);
    setShufflesLeft((s) => s - 1);
    if (soundOn) gameSound.playTick();
  };

  const handleClaim = async (useExtra: boolean) => {
    if (score < minScoreToWin && !stageCleared) return;
    if (!isSignedIn) {
      if (rewards.length > 0) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
        setClaimedThisRun(true);
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      } else {
        onRequireLogin();
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScoreToWin));
      if (res) {
        setClaimedThisRun(true);
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      }
    } finally {
      setClaiming(false);
    }
  };

  const canClaim = (score >= minScoreToWin || stageCleared) && !claimedThisRun;

  return (
    <div className="relative rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-4">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {isVi ? `MÀN ${level} · NỐI CẶP TỐI ĐA 3 ĐOẠN THẲNG` : `STAGE ${level} · CLASSIC TILE CONNECT`}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {isVi ? 'Coffee Connect · Nối Cặp Hương Vị' : 'Coffee Connect · Flavor Pairs'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 tabular-nums ${
            timeLeft <= 15
              ? 'bg-red-500/15 border-red-500/40 text-red-600 dark:text-red-300'
              : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10 text-[#202020] dark:text-[#F1EFEA]'
          }`}>
            <Clock className="w-3.5 h-3.5" />
            {timeLeft}s
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
            {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
          </div>
          {combo >= 2 && (
            <span className="px-2.5 py-1.5 rounded-xl bg-[#C6A667]/20 text-[#8A6721] dark:text-[#F0D394] text-xs font-bold tabular-nums">
              {combo}x Combo
            </span>
          )}
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="p-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Board Container */}
      <div className="relative rounded-2xl bg-[#131F19] p-3 sm:p-4 border border-[#C6A667]/25 overflow-hidden">
        <div
          className="relative grid gap-1.5 sm:gap-2 mx-auto max-w-[680px]"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const sym = SYMBOLS[val - 1];
              const isSel = selected?.r === r && selected?.c === c;
              const isHint =
                hintPair &&
                ((hintPair[0].r === r && hintPair[0].c === c) ||
                  (hintPair[1].r === r && hintPair[1].c === c));

              if (val === 0) {
                return <div key={`${r}-${c}`} className="aspect-square rounded-lg bg-white/[0.02]" />;
              }

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleTileClick(r, c)}
                  className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
                    sym?.tint || 'bg-white border-stone-200'
                  } ${
                    isSel
                      ? 'ring-2 ring-[#C6A667] scale-105 shadow-lg z-10'
                      : isHint
                      ? 'ring-2 ring-emerald-400 animate-pulse'
                      : 'hover:scale-[1.03]'
                  }`}
                >
                  <span className="text-xl sm:text-2xl leading-none">{sym?.emoji}</span>
                  <span className="hidden sm:block text-[9px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/80 mt-0.5 truncate max-w-[92%]">
                    {isVi ? sym?.labelVi : sym?.labelEn}
                  </span>
                </button>
              );
            })
          )}

          {/* SVG Lightning Connector Overlay */}
          {flashPath && flashPath.length >= 2 && (
            <svg
              className="pointer-events-none absolute inset-0 w-full h-full z-20"
              viewBox={`0 0 ${cols * 100} ${rows * 100}`}
              preserveAspectRatio="none"
            >
              <polyline
                fill="none"
                stroke="#E8C984"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={flashPath
                  .map((pt) => {
                    const x = Math.max(8, Math.min(cols * 100 - 8, (pt.c - 1) * 100 + 50));
                    const y = Math.max(8, Math.min(rows * 100 - 8, (pt.r - 1) * 100 + 50));
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
            </svg>
          )}
        </div>

        {/* Stage Clear / Time Up Overlay */}
        {(stageCleared || isTimeUp) && (
          <div className="absolute inset-0 bg-[#0B120E]/88 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-3 z-30">
            <Trophy className="w-11 h-11 text-[#C6A667]" />
            <h3 className="text-2xl font-bold text-white">
              {stageCleared
                ? isVi ? `Hoàn thành Màn ${level}!` : `Stage ${level} Cleared!`
                : isVi ? 'Hết giờ mất rồi!' : 'Time Is Up!'}
            </h3>
            <p className="text-xs text-white/80">
              {isVi
                ? `Tổng điểm: ${score.toLocaleString()} · Kỷ lục: ${bestScore.toLocaleString()}`
                : `Total Score: ${score.toLocaleString()} · Best: ${bestScore.toLocaleString()}`}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {stageCleared && (
                <button
                  type="button"
                  onClick={() => startStage(level + 1, false)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {isVi ? `Sang Màn ${level + 1}` : `Next Stage ${level + 1}`}
                </button>
              )}
              {canClaim && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {isVi ? 'Mở quà ROAR ngay' : 'Claim ROAR Gift'}
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(level, true)}
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Chơi lại màn này' : 'Retry Stage'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={hintsLeft <= 0 || stageCleared || isTimeUp}
            onClick={handleHint}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#C6A667]" />
            {isVi ? `Gợi ý (${hintsLeft})` : `Hint (${hintsLeft})`}
          </button>
          <button
            type="button"
            disabled={shufflesLeft <= 0 || stageCleared || isTimeUp}
            onClick={handleShuffle}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            {isVi ? `Đảo bàn (${shufflesLeft})` : `Shuffle (${shufflesLeft})`}
          </button>
          <button
            type="button"
            onClick={() => startStage(level, false)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isVi ? 'Chơi lại' : 'Restart'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {canClaim && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaim(remainingFreeToday <= 0)}
              className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {remainingFreeToday <= 0 && isSignedIn ? <Coins className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
              {remainingFreeToday > 0 || !isSignedIn
                ? isVi ? 'Đổi quà miễn phí' : 'Claim Free Gift'
                : isVi ? `Đổi quà (${extraCost}đ)` : `Claim (${extraCost} pts)`}
            </button>
          )}
          <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
            {isVi ? `Còn ${remainingTiles / 2} cặp · Mốc quà ${minScoreToWin}đ` : `${remainingTiles / 2} pairs left`}
          </span>
        </div>
      </div>
    </div>
  );
};
