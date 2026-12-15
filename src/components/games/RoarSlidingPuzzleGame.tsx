import React, { useCallback, useEffect, useState } from 'react';
import { Gift, Grid3X3, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type GridSize = 3 | 4;

const ROAST_LABELS_VI = [
  'Hái Chín',
  'Sơ Chế',
  'Phơi Giàn',
  'Tách Vỏ',
  'Hạt Xanh',
  'Sấy Khô',
  'Ngả Vàng',
  'Cinnamon',
  'First Crack',
  'Rang Vừa',
  'City Roast',
  'Full City',
  'Espresso',
  'Crema Vàng',
  'ROAR Gold',
];

const ROAST_LABELS_EN = [
  'Harvest',
  'Washed',
  'Sun Dry',
  'Hulling',
  'Green Bean',
  'Drying',
  'Yellowing',
  'Cinnamon',
  '1st Crack',
  'Medium',
  'City Roast',
  'Full City',
  'Espresso',
  'Crema',
  'ROAR Gold',
];

function playSlideTone(freq: number, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    window.setTimeout(() => ctx.close().catch(() => {}), 150);
  } catch {}
}

function isSolved(tiles: number[]): boolean {
  for (let i = 0; i < tiles.length - 1; i++) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[tiles.length - 1] === 0;
}

function createShuffledBoard(size: GridSize): number[] {
  const total = size * size;
  const board = Array.from({ length: total }, (_, i) => (i === total - 1 ? 0 : i + 1));
  let blank = total - 1;
  let lastBlank = -1;
  const steps = size === 3 ? 42 : 95;

  for (let s = 0; s < steps; s++) {
    const r = Math.floor(blank / size);
    const c = blank % size;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push((r - 1) * size + c);
    if (r < size - 1) neighbors.push((r + 1) * size + c);
    if (c > 0) neighbors.push(r * size + (c - 1));
    if (c < size - 1) neighbors.push(r * size + (c + 1));
    const filtered = neighbors.filter((n) => n !== lastBlank);
    const pick = filtered[Math.floor(Math.random() * filtered.length)] ?? neighbors[0];
    board[blank] = board[pick];
    board[pick] = 0;
    lastBlank = blank;
    blank = pick;
  }

  if (isSolved(board)) {
    // Swap two valid adjacent to blank
    const swapIdx = blank === 0 ? 1 : blank - 1;
    board[blank] = board[swapIdx];
    board[swapIdx] = 0;
  }
  return board;
}

function tileRoastColor(val: number, maxVal: number): string {
  const ratio = val / maxVal;
  if (ratio <= 0.25) return 'from-[#166534] to-[#14532D] border-[#4ADE80]/40 text-[#ECFDF5]';
  if (ratio <= 0.5) return 'from-[#854D0E] to-[#713F12] border-[#FACC15]/45 text-[#FEF9C3]';
  if (ratio <= 0.75) return 'from-[#9A3412] to-[#7C2D12] border-[#FB923C]/45 text-[#FFEDD5]';
  return 'from-[#5C2E14] to-[#3A1B0A] border-[#C6A667]/65 text-[#FDE68A]';
}

export const RoarSlidingPuzzleGame: React.FC<GameProps> = ({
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
  const vi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [gridSize, setGridSize] = useState<GridSize>(3);
  const [muted, setMuted] = useState(false);

  const [tiles, setTiles] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hintTileVal, setHintTileVal] = useState<number | null>(null);
  const [finalScore, setFinalScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const minWin = config?.min_score_to_win ?? 400;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, finalScore);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const startGame = (playMode: 'demo' | 'real', size: GridSize = gridSize) => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    setMode(playMode);
    setGridSize(size);
    setTiles(createShuffledBoard(size));
    setMoves(0);
    setElapsedSec(0);
    setHintTileVal(null);
    setFinalScore(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const handleSolve = useCallback(
    (totalMoves: number, totalSec: number, size: GridSize) => {
      const base = size === 4 ? 760 : 520;
      const movePenalty = Math.max(0, totalMoves - (size === 4 ? 55 : 22)) * 3;
      const timePenalty = Math.min(180, totalSec * 1.5);
      const score = Math.max(minWin, Math.round(base - movePenalty - timePenalty));
      setFinalScore(score);
      setPhase('GAME_OVER');
      setShowFireworks(true);
      playSlideTone(660, muted);
      window.setTimeout(() => playSlideTone(880, muted), 120);
      onSaveProgress?.({
        currentLevel: size === 4 ? 2 : 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, size === 4 ? 2 : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, score),
        incrementPlay: true,
      });
    },
    [minWin, muted, onSaveProgress, savedProgress]
  );

  // Supports clicking ANY tile in the same row/col as blank (multi-slide!)
  const handleTileClick = useCallback(
    (clickedIdx: number) => {
      if (phase !== 'PLAYING') return;
      const blankIdx = tiles.indexOf(0);
      if (clickedIdx === blankIdx) return;

      const r1 = Math.floor(clickedIdx / gridSize);
      const c1 = clickedIdx % gridSize;
      const r0 = Math.floor(blankIdx / gridSize);
      const c0 = blankIdx % gridSize;

      if (r1 !== r0 && c1 !== c0) return;

      const next = [...tiles];
      if (r1 === r0) {
        const dir = c1 < c0 ? -1 : 1;
        for (let c = c0; c !== c1; c += dir) {
          next[r0 * gridSize + c] = next[r0 * gridSize + (c + dir)];
        }
        next[clickedIdx] = 0;
      } else {
        const dir = r1 < r0 ? -1 : 1;
        for (let r = r0; r !== r1; r += dir) {
          next[r * gridSize + c0] = next[(r + dir) * gridSize + c0];
        }
        next[clickedIdx] = 0;
      }

      const nextMoves = moves + 1;
      setTiles(next);
      setMoves(nextMoves);
      setHintTileVal(null);
      playSlideTone(420 + (nextMoves % 5) * 35, muted);

      if (isSolved(next)) {
        handleSolve(nextMoves, elapsedSec, gridSize);
      }
    },
    [phase, tiles, gridSize, moves, muted, handleSolve, elapsedSec]
  );

  // Arrow / WASD keyboard controls (moves tile INTO blank)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const blankIdx = tiles.indexOf(0);
      if (blankIdx < 0) return;
      const r = Math.floor(blankIdx / gridSize);
      const c = blankIdx % gridSize;
      let targetIdx = -1;

      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        if (r < gridSize - 1) targetIdx = (r + 1) * gridSize + c;
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        if (r > 0) targetIdx = (r - 1) * gridSize + c;
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        if (c < gridSize - 1) targetIdx = r * gridSize + (c + 1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        if (c > 0) targetIdx = r * gridSize + (c - 1);
      }

      if (targetIdx >= 0) {
        e.preventDefault();
        handleTileClick(targetIdx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, tiles, gridSize, handleTileClick]);

  const handleHint = () => {
    if (phase !== 'PLAYING') return;
    // Highlight the first tile out of place (lowest number not in its target index)
    for (let i = 0; i < tiles.length - 1; i++) {
      if (tiles[i] !== i + 1) {
        setHintTileVal(i + 1);
        playSlideTone(560, muted);
        return;
      }
    }
  };

  const handleClaimReward = async () => {
    if (claiming || rewardClaimed) return;
    if (mode === 'demo') {
      const sample = rewards[Math.floor(Math.random() * Math.max(1, rewards.length))];
      if (sample) onDemoResult(sample);
      setRewardClaimed(true);
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, finalScore);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const correctCount = tiles.filter((val, idx) => val !== 0 && val === idx + 1).length;
  const totalNumbers = gridSize * gridSize - 1;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0E1E17] via-[#132920] to-[#08130E] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[520px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Xếp Hình Trượt · Hành Trình Hạt Rang Từ Hạt Xanh Tới Crema' : 'Sliding Puzzle · Bean-to-Crema Roast Spectrum'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Xếp Hình Hạt Rang (Sliding Roast 15)' : 'ROAR 15-Tile Sliding Roast'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Bước' : 'Moves'}: <strong className="text-[#C6A667]">{moves}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Giờ' : 'Time'}: <strong className="text-white">{elapsedSec}s</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-emerald-300">{bestScore}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/15 border border-[#C6A667]/50 flex items-center justify-center">
            <Grid3X3 className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Sắp Xếp Lại Dải Màu Hạt Rang Theo Thứ Tự 1 → 8 hoặc 1 → 15' : 'Restore the Roast Journey Order (1–8 or 1–15)'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? 'Chạm bất kỳ ô nào cùng hàng/cột với ô trống để trượt cả hàng mượt mà (hoặc dùng phím Mũi tên / WASD). Mọi ván đều đảm bảo giải được 100%!'
                : 'Tap any tile in the same row or column as the empty slot to multi-slide, or use Arrow/WASD keys. Every shuffle is 100% solvable!'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/8 border border-white/10">
            <button
              type="button"
              onClick={() => setGridSize(3)}
              className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                gridSize === 3 ? 'bg-[#C6A667] text-[#111]' : 'text-white/75 hover:text-white'
              }`}
            >
              {vi ? '3×3 Nhanh (8 ô · +520đ)' : '3×3 Express (8 tiles)'}
            </button>
            <button
              type="button"
              onClick={() => setGridSize(4)}
              className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                gridSize === 4 ? 'bg-[#C6A667] text-[#111]' : 'text-white/75 hover:text-white'
              }`}
            >
              {vi ? '4×4 Master (15 ô · +760đ)' : '4×4 Master (15 tiles)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real', gridSize)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Chơi Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Play for Rewards (${remainingFreeToday} free)`
                  : vi
                    ? `Chơi Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo', gridSize)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="w-full max-w-md flex items-center justify-between text-xs text-white/80">
            <span className="font-mono tabular-nums">
              {vi ? 'Đúng vị trí' : 'Aligned'}: <strong className="text-emerald-300">{correctCount}/{totalNumbers}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleHint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 border border-[#C6A667]/40 text-[#F3D79B] font-semibold cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{vi ? 'Gợi ý ô tiếp theo' : 'Hint next tile'}</span>
              </button>
              <button
                type="button"
                onClick={() => startGame(mode, gridSize)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{vi ? 'Xáo lại' : 'Shuffle'}</span>
              </button>
            </div>
          </div>

          <div
            className={`w-full max-w-md aspect-square rounded-2xl bg-[#07100C] border border-white/15 p-2.5 sm:p-3 grid gap-2 sm:gap-2.5 ${
              gridSize === 3 ? 'grid-cols-3' : 'grid-cols-4'
            }`}
          >
            {tiles.map((val, idx) => {
              if (val === 0) {
                return <div key="blank" className="rounded-xl bg-white/[0.03] border border-dashed border-white/10" />;
              }
              const inPlace = val === idx + 1;
              const isHinted = hintTileVal === val;
              const label = vi ? ROAST_LABELS_VI[val - 1] : ROAST_LABELS_EN[val - 1];
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleTileClick(idx)}
                  className={`rounded-xl border-2 bg-gradient-to-br flex flex-col items-center justify-center p-1.5 transition-transform duration-150 cursor-pointer active:scale-95 hover:brightness-110 ${tileRoastColor(
                    val,
                    totalNumbers
                  )} ${isHinted ? 'ring-2 ring-white animate-pulse' : ''} ${
                    inPlace ? 'shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]' : ''
                  }`}
                >
                  <span className={`${gridSize === 3 ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'} font-mono font-extrabold tabular-nums leading-none`}>
                    {val}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-medium opacity-85 mt-1 truncate max-w-full px-0.5">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {vi ? 'Hoàn Hảo! Mẻ Rang Đã Vào Khuôn!' : 'Solved! Perfect Roast Sequence!'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {gridSize}×{gridSize} · {moves} {vi ? 'bước' : 'moves'} · {elapsedSec}s
            </p>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Điểm đạt được' : 'Score'}: {finalScore}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode, gridSize)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Chơi Ván Mới' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
