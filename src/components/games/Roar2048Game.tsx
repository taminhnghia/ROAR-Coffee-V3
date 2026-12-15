import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Gift,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';

interface Roar2048GameProps {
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

interface TileTier {
  labelVi: string;
  labelEn: string;
  emoji: string;
  bg: string;
  text: string;
  ring: string;
}

const TILE_TIERS: Record<number, TileTier> = {
  2: { labelVi: 'Hạt Xanh', labelEn: 'Green Bean', emoji: '🌱', bg: 'bg-[#ECE5D5] dark:bg-[#23322A]', text: 'text-[#202020] dark:text-[#F1EFEA]', ring: 'border-[#C6A667]/30' },
  4: { labelVi: 'Phơi Nắng', labelEn: 'Sun Dried', emoji: '☀️', bg: 'bg-[#E3D5B8] dark:bg-[#2C3E34]', text: 'text-[#202020] dark:text-[#F1EFEA]', ring: 'border-[#C6A667]/45' },
  8: { labelVi: 'Rang Mộc', labelEn: 'Artisan Roast', emoji: '🔥', bg: 'bg-[#D6B172]', text: 'text-[#1A1308]', ring: 'border-[#B68D47]' },
  16: { labelVi: 'Bột Phin', labelEn: 'Phin Grind', emoji: '🫘', bg: 'bg-[#B98643]', text: 'text-white', ring: 'border-[#96682E]' },
  32: { labelVi: 'Phin Đen', labelEn: 'Black Phin', emoji: '☕', bg: 'bg-[#7A4B2A]', text: 'text-white', ring: 'border-[#5D361C]' },
  64: { labelVi: 'Sữa Đá', labelEn: 'Milk Phin', emoji: '🧊', bg: 'bg-[#0E6A3E]', text: 'text-white', ring: 'border-[#084A2A]' },
  128: { labelVi: 'Bạc Xỉu', labelEn: 'Bac Xiu', emoji: '🥛', bg: 'bg-[#00552B]', text: 'text-[#F8E7BF]', ring: 'border-[#C6A667]' },
  256: { labelVi: 'Cà Phê Muối', labelEn: 'Salt Cream', emoji: '🧂', bg: 'bg-[#003D25]', text: 'text-[#F5D993]', ring: 'border-[#C6A667]' },
  512: { labelVi: 'Cold Brew', labelEn: 'Cold Brew', emoji: '🥃', bg: 'bg-[#1D3E5E]', text: 'text-[#E7F4FF]', ring: 'border-[#7EB6E8]' },
  1024: { labelVi: 'Cầu Đất', labelEn: 'Cau Dat', emoji: '🏔️', bg: 'bg-[#4E2A6B]', text: 'text-[#F5D993]', ring: 'border-[#C6A667]' },
  2048: { labelVi: 'ROAR Reserve', labelEn: 'ROAR Reserve', emoji: '👑', bg: 'bg-gradient-to-br from-[#C6A667] via-[#E5C98B] to-[#9E7835]', text: 'text-[#141A16]', ring: 'border-white' },
};

const LOCAL_2048_KEY = 'roar_game_2048_board_v1';

type Board = number[][];
type Dir = 'up' | 'down' | 'left' | 'right';

function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function cloneBoard(b: Board): Board {
  return b.map((row) => [...row]);
}

function addRandomTile(board: Board): Board {
  const next = cloneBoard(board);
  const empties: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empties.push([r, c]);
    }
  }
  if (!empties.length) return next;
  const [rr, cc] = empties[Math.floor(Math.random() * empties.length)];
  next[rr][cc] = Math.random() < 0.88 ? 2 : 4;
  return next;
}

function createFreshBoard(): Board {
  return addRandomTile(addRandomTile(emptyBoard()));
}

function slideLine(line: number[]): { row: number[]; gained: number; moved: boolean } {
  const compact = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < compact.length; i++) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const merged = compact[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(compact[i]);
    }
  }
  while (out.length < 4) out.push(0);
  const moved = out.some((v, idx) => v !== line[idx]);
  return { row: out, gained, moved };
}

function moveBoard(board: Board, dir: Dir): { next: Board; gained: number; moved: boolean } {
  const next = emptyBoard();
  let totalGained = 0;
  let anyMoved = false;

  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < 4; r++) {
      const raw = dir === 'left' ? [...board[r]] : [...board[r]].reverse();
      const res = slideLine(raw);
      const finalRow = dir === 'left' ? res.row : res.row.reverse();
      next[r] = finalRow;
      totalGained += res.gained;
      if (res.moved) anyMoved = true;
    }
  } else {
    for (let c = 0; c < 4; c++) {
      const col = [board[0][c], board[1][c], board[2][c], board[3][c]];
      const raw = dir === 'up' ? col : col.reverse();
      const res = slideLine(raw);
      const finalCol = dir === 'up' ? res.row : res.row.reverse();
      for (let r = 0; r < 4; r++) next[r][c] = finalCol[r];
      totalGained += res.gained;
      if (res.moved) anyMoved = true;
    }
  }

  return { next, gained: totalGained, moved: anyMoved };
}

function canMoveAny(board: Board): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

function getMaxTile(board: Board): number {
  let m = 2;
  for (const row of board) for (const v of row) if (v > m) m = v;
  return m;
}

function tileToLevel(maxTile: number): number {
  return Math.max(1, Math.round(Math.log2(Math.max(2, maxTile))));
}

function isValidBoard(b: unknown): b is Board {
  return (
    Array.isArray(b) &&
    b.length === 4 &&
    b.every((row) => Array.isArray(row) && row.length === 4 && row.every((n) => typeof n === 'number'))
  );
}

export const Roar2048Game: React.FC<Roar2048GameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 600;
  const extraCost = config?.extra_play_cost_points ?? 35;

  const loadInitialState = () => {
    try {
      const fromSaved = savedProgress?.state_json;
      if (fromSaved && isValidBoard(fromSaved.board)) {
        return {
          board: fromSaved.board as Board,
          score: Number(fromSaved.score || 0),
          bestScore: Math.max(Number(savedProgress?.best_score || 0), Number(fromSaved.score || 0)),
          moves: Number(fromSaved.moves || 0),
        };
      }
      const raw = window.localStorage.getItem(LOCAL_2048_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && isValidBoard(parsed.board)) {
          return {
            board: parsed.board as Board,
            score: Number(parsed.score || 0),
            bestScore: Math.max(Number(savedProgress?.best_score || 0), Number(parsed.bestScore || 0)),
            moves: Number(parsed.moves || 0),
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      board: createFreshBoard(),
      score: 0,
      bestScore: Number(savedProgress?.best_score || 0),
      moves: 0,
    };
  };

  const initial = useMemo(loadInitialState, []);
  const [board, setBoard] = useState<Board>(initial.board);
  const [prevSnapshot, setPrevSnapshot] = useState<{ board: Board; score: number } | null>(null);
  const [score, setScore] = useState<number>(initial.score);
  const [bestScore, setBestScore] = useState<number>(initial.bestScore);
  const [moves, setMoves] = useState<number>(initial.moves);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimedThisRun, setClaimedThisRun] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const maxTile = useMemo(() => getMaxTile(board), [board]);
  const gameOver = useMemo(() => !canMoveAny(board), [board]);
  const reachedTarget = score >= minScoreToWin || maxTile >= 256;

  // Persist board automatically on every move
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_2048_KEY,
        JSON.stringify({ board, score, bestScore, moves, updatedAt: Date.now() })
      );
    } catch {
      // ignore
    }
    const levelNow = tileToLevel(maxTile);
    onSaveProgress?.({
      currentLevel: levelNow,
      maxLevel: Math.max(levelNow, savedProgress?.max_level || 1),
      bestScore: Math.max(bestScore, score),
      stateJson: { board, score, moves },
    });
  }, [board, score, bestScore, moves]);

  const applyMove = useCallback(
    (dir: Dir) => {
      if (gameOver) return;
      const res = moveBoard(board, dir);
      if (!res.moved) return;
      setPrevSnapshot({ board: cloneBoard(board), score });
      const withNew = addRandomTile(res.next);
      const nextScore = score + res.gained;
      setBoard(withNew);
      setScore(nextScore);
      setMoves((m) => m + 1);
      if (nextScore > bestScore) setBestScore(nextScore);
      if (soundOn) {
        if (res.gained >= 64) gameSound.playCorrect();
        else if (res.gained > 0) gameSound.playTick();
        else gameSound.playClick();
      }
      if (getMaxTile(withNew) >= 2048 && maxTile < 2048) {
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      }
    },
    [board, score, bestScore, gameOver, soundOn, maxTile]
  );

  // Keyboard arrow & WASD support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        applyMove('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        applyMove('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        applyMove('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        applyMove('right');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyMove]);

  const handleUndo = () => {
    if (!prevSnapshot) return;
    setBoard(prevSnapshot.board);
    setScore(prevSnapshot.score);
    setPrevSnapshot(null);
    if (soundOn) gameSound.playClick();
  };

  const handleRestart = () => {
    setBoard(createFreshBoard());
    setScore(0);
    setMoves(0);
    setPrevSnapshot(null);
    setClaimedThisRun(false);
    setShowFireworks(false);
    if (soundOn) gameSound.playClick();
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (!reachedTarget) return;
    if (!isSignedIn) {
      if (rewards.length > 0) {
        const pick = rewards[Math.floor(Math.random() * rewards.length)];
        onDemoResult(pick);
        setShowFireworks(true);
        setClaimedThisRun(true);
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

  const tierInfo = (val: number): TileTier =>
    TILE_TIERS[val] || {
      labelVi: `ROAR ${val}`,
      labelEn: `ROAR ${val}`,
      emoji: '🏆',
      bg: 'bg-[#C6A667]',
      text: 'text-[#141A16]',
      ring: 'border-white',
    };

  const pctToTarget = Math.min(100, Math.round((score / Math.max(1, minScoreToWin)) * 100));

  return (
    <div className="relative rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-5">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Header HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {isVi ? 'TIẾN HÓA CÀ PHÊ · TỰ LƯU BÀN CHƠI' : 'COFFEE EVOLUTION · AUTO-SAVED'}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            ROAR 2048
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {isVi ? 'Điểm' : 'Score'}
            </div>
            <div className="text-base font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {score.toLocaleString()}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {isVi ? 'Kỷ lục' : 'Best'}
            </div>
            <div className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
              {bestScore.toLocaleString()}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="p-2.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-[#202020] dark:text-[#F1EFEA] cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Reward Progress Bar */}
      <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80">
            {isVi
              ? `Mục tiêu mở quà: ${minScoreToWin.toLocaleString()} điểm (hoặc ghép Cà Phê Muối 256)`
              : `Reward goal: ${minScoreToWin.toLocaleString()} pts (or reach 256 Salt Coffee)`}
          </span>
          <span className="font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
            {pctToTarget}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-300"
            style={{ width: `${pctToTarget}%` }}
          />
        </div>
      </div>

      {/* Main Split: 4x4 Interactive Grid + Evolution Legend */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_1fr] gap-5 items-start">
        <div className="space-y-3 mx-auto w-full max-w-[420px]">
          <div
            className="relative aspect-square w-full rounded-2xl bg-[#1A2620] p-2.5 sm:p-3 grid grid-cols-4 grid-rows-4 gap-2 sm:gap-2.5 select-none touch-none shadow-lg border border-[#C6A667]/25"
            onTouchStart={(e) => {
              const touch = e.touches[0];
              touchStartRef.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchEnd={(e) => {
              if (!touchStartRef.current) return;
              const touch = e.changedTouches[0];
              const dx = touch.clientX - touchStartRef.current.x;
              const dy = touch.clientY - touchStartRef.current.y;
              touchStartRef.current = null;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
              if (Math.abs(dx) > Math.abs(dy)) applyMove(dx > 0 ? 'right' : 'left');
              else applyMove(dy > 0 ? 'down' : 'up');
            }}
          >
            {board.flatMap((row, r) =>
              row.map((val, c) => {
                if (val === 0) {
                  return (
                    <div
                      key={`${r}-${c}`}
                      className="rounded-xl bg-white/[0.06] border border-white/[0.04]"
                    />
                  );
                }
                const info = tierInfo(val);
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`rounded-xl border ${info.bg} ${info.text} ${info.ring} flex flex-col items-center justify-center p-1 text-center transition-transform duration-150 shadow-sm`}
                  >
                    <span className="text-lg sm:text-xl leading-none">{info.emoji}</span>
                    <span className="text-sm sm:text-base font-extrabold tabular-nums leading-tight mt-0.5">
                      {val}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-semibold leading-tight opacity-90 line-clamp-1">
                      {isVi ? info.labelVi : info.labelEn}
                    </span>
                  </div>
                );
              })
            )}

            {gameOver && (
              <div className="absolute inset-0 rounded-2xl bg-[#0B120E]/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Trophy className="w-10 h-10 text-[#C6A667]" />
                <h3 className="text-xl font-bold text-white">
                  {isVi ? 'Hết nước đi!' : 'No Moves Left!'}
                </h3>
                <p className="text-xs text-white/75">
                  {isVi
                    ? `Bạn đạt ${score.toLocaleString()} điểm · Cấp cao nhất: ${maxTile} (${tierInfo(maxTile).labelVi})`
                    : `Score: ${score.toLocaleString()} · Highest tile: ${maxTile}`}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {reachedTarget && !claimedThisRun && (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                      className="px-4 py-2 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      {isVi ? 'Nhận thưởng ngay' : 'Claim Reward'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {isVi ? 'Chơi ván mới' : 'New Game'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile / Mouse D-Pad & Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!prevSnapshot}
                className="px-3 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                {isVi ? 'Hoàn tác' : 'Undo'}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="px-3 py-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Làm mới' : 'Reset'}
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button type="button" onClick={() => applyMove('left')} className="p-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer" aria-label="Left"><ArrowLeft className="w-4 h-4" /></button>
              <button type="button" onClick={() => applyMove('up')} className="p-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer" aria-label="Up"><ArrowUp className="w-4 h-4" /></button>
              <button type="button" onClick={() => applyMove('down')} className="p-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer" aria-label="Down"><ArrowDown className="w-4 h-4" /></button>
              <button type="button" onClick={() => applyMove('right')} className="p-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer" aria-label="Right"><ArrowRight className="w-4 h-4" /></button>
            </div>
          </div>
        </div>

        {/* Right Column: Reward Claim + Evolution Ladder */}
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                {isVi ? 'Đổi thưởng từ ván chơi' : 'Claim Run Reward'}
              </span>
              <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                {isVi ? `Lượt miễn phí: ${remainingFreeToday}` : `Free today: ${remainingFreeToday}`}
              </span>
            </div>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {isVi
                ? 'Vuốt trên màn hình hoặc dùng phím mũi tên để gộp 2 ô giống nhau. Bàn chơi được tự động lưu sau từng bước để bạn quay lại chơi tiếp bất cứ lúc nào.'
                : 'Swipe or use Arrow/WASD keys to merge matching coffee stages. Your board auto-saves on every move so you can resume anytime.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!reachedTarget || claiming || claimedThisRun}
                onClick={() => handleClaimReward(false)}
                className="flex-1 min-w-[160px] py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Gift className="w-4 h-4" />
                {claimedThisRun
                  ? isVi ? 'Đã nhận quà ván này' : 'Reward Claimed'
                  : claiming
                  ? isVi ? 'Đang mở quà...' : 'Claiming...'
                  : remainingFreeToday > 0 || !isSignedIn
                  ? isVi ? 'Nhận quà miễn phí' : 'Claim Free Reward'
                  : isVi ? 'Hết lượt miễn phí hôm nay' : 'Out of Free Plays'}
              </button>

              {isSignedIn && remainingFreeToday <= 0 && reachedTarget && !claimedThisRun && (
                <button
                  type="button"
                  disabled={claiming || userPoints < extraCost}
                  onClick={() => handleClaimReward(true)}
                  className="py-2.5 px-4 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  <Coins className="w-4 h-4" />
                  {isVi ? `Đổi ${extraCost}đ nhận quà` : `Use ${extraCost} pts`}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                {isVi ? 'Chuỗi tiến hóa cà phê ROAR' : 'ROAR Coffee Evolution Ladder'}
              </h3>
              <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {isVi ? `Cao nhất: ${maxTile}` : `Peak: ${maxTile}`}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {[2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048].map((val) => {
                const info = tierInfo(val);
                const unlocked = maxTile >= val;
                return (
                  <div
                    key={val}
                    className={`rounded-lg px-2 py-1.5 border text-center transition-opacity ${
                      unlocked
                        ? `${info.bg} ${info.text} ${info.ring}`
                        : 'bg-[#F8F5EF] dark:bg-white/5 border-[#202020]/10 dark:border-white/10 text-[#202020]/40 dark:text-[#F1EFEA]/35'
                    }`}
                  >
                    <div className="text-xs font-bold tabular-nums">{info.emoji} {val}</div>
                    <div className="text-[9px] font-medium truncate">{isVi ? info.labelVi : info.labelEn}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
