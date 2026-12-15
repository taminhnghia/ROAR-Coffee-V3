import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eraser, Gift, Grid3X3, Heart, Lightbulb, Pencil, Play, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarSudokuGameProps {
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

type DiffKey = 'easy' | 'medium' | 'hard';

const BASE_SOLUTION = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateSudoku(diff: DiffKey): { solution: number[][]; puzzle: number[][] } {
  const digitPerm = shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const bandOrder = shuffleArr([0, 1, 2]);
  const stackOrder = shuffleArr([0, 1, 2]);
  const rowOrder = bandOrder.flatMap((b) => shuffleArr([0, 1, 2]).map((r) => b * 3 + r));
  const colOrder = stackOrder.flatMap((s) => shuffleArr([0, 1, 2]).map((c) => s * 3 + c));

  const solution = rowOrder.map((r) => colOrder.map((c) => digitPerm[BASE_SOLUTION[r][c] - 1]));
  const puzzle = solution.map((row) => [...row]);

  const blanks = diff === 'easy' ? 32 : diff === 'medium' ? 42 : 50;
  const cells = shuffleArr(Array.from({ length: 81 }, (_, i) => i));
  for (let i = 0; i < blanks; i++) {
    const idx = cells[i];
    puzzle[Math.floor(idx / 9)][idx % 9] = 0;
  }
  return { solution, puzzle };
}

export const RoarSudokuGame: React.FC<RoarSudokuGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang !== 'en';
  const [phase, setPhase] = useState<'title' | 'playing' | 'won' | 'lost'>('title');
  const [diff, setDiff] = useState<DiffKey>('easy');
  const [solution, setSolution] = useState<number[][]>(BASE_SOLUTION);
  const [fixed, setFixed] = useState<boolean[][]>(() => Array.from({ length: 9 }, () => Array(9).fill(true)));
  const [grid, setGrid] = useState<number[][]>(BASE_SOLUTION);
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [noteMode, setNoteMode] = useState(false);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [undoStack, setUndoStack] = useState<number[][][]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [claiming, setClaiming] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);

  const startNewGame = useCallback((nextDiff?: DiffKey) => {
    const d = nextDiff || diff;
    const { solution: sol, puzzle } = generateSudoku(d);
    setSolution(sol);
    setGrid(puzzle.map((r) => [...r]));
    setFixed(puzzle.map((r) => r.map((v) => v !== 0)));
    setNotes({});
    setUndoStack([]);
    setSelected(null);
    setMistakes(0);
    setHintsLeft(3);
    setElapsedSec(0);
    setScore(0);
    setClaimedReward(null);
    setShowFireworks(false);
    setPhase('playing');
    gameSound.playClick();
  }, [diff]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  const digitCounts = useMemo(() => {
    const counts = Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = grid[r][c];
        if (v >= 1 && v <= 9) counts[v] += 1;
      }
    }
    return counts;
  }, [grid]);

  const inputDigit = useCallback(
    (num: number) => {
      if (phase !== 'playing' || !selected) return;
      const [r, c] = selected;
      if (fixed[r][c]) return;

      if (noteMode && num > 0) {
        const key = `${r}-${c}`;
        setNotes((prev) => {
          const cur = prev[key] || [];
          const next = cur.includes(num) ? cur.filter((x) => x !== num) : [...cur, num].sort();
          return { ...prev, [key]: next };
        });
        gameSound.tick();
        return;
      }

      setUndoStack((prev) => [...prev.slice(-20), grid.map((row) => [...row])]);
      const nextGrid = grid.map((row) => [...row]);
      nextGrid[r][c] = num;
      setGrid(nextGrid);

      if (num === 0) {
        gameSound.tick();
        return;
      }

      if (solution[r][c] !== num) {
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        gameSound.playWrong();
        if (nextMistakes >= 3) {
          setScore(Math.max(120, 300 - elapsedSec));
          setPhase('lost');
          gameSound.gameOver();
        }
        return;
      }

      gameSound.playCorrect();
      // Clear notes for cell
      setNotes((prev) => {
        const copy = { ...prev };
        delete copy[`${r}-${c}`];
        return copy;
      });

      // Check completion
      const completed = nextGrid.every((row, ri) => row.every((val, ci) => val === solution[ri][ci]));
      if (completed) {
        const diffBonus = diff === 'hard' ? 950 : diff === 'medium' ? 720 : 520;
        const finalScore = Math.max(350, diffBonus + Math.max(0, 300 - elapsedSec) - mistakes * 60);
        setScore(finalScore);
        const nb = Math.max(bestScore, finalScore);
        setBestScore(nb);
        onSaveProgress?.({ currentLevel: 1, maxLevel: 1, bestScore: nb });
        setPhase('won');
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    },
    [phase, selected, fixed, noteMode, grid, solution, mistakes, elapsedSec, diff, bestScore, onSaveProgress]
  );

  // Keyboard support
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') inputDigit(Number(e.key));
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') inputDigit(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, inputDigit]);

  const handleHint = () => {
    if (phase !== 'playing' || hintsLeft <= 0) return;
    let target: [number, number] | null = selected && !fixed[selected[0]][selected[1]] && grid[selected[0]][selected[1]] !== solution[selected[0]][selected[1]] ? selected : null;
    if (!target) {
      for (let r = 0; r < 9 && !target; r++) {
        for (let c = 0; c < 9 && !target; c++) {
          if (grid[r][c] !== solution[r][c]) target = [r, c];
        }
      }
    }
    if (!target) return;
    const [r, c] = target;
    setSelected([r, c]);
    setHintsLeft((h) => h - 1);
    const nextGrid = grid.map((row) => [...row]);
    nextGrid[r][c] = solution[r][c];
    setGrid(nextGrid);
    gameSound.zenChime();
    if (nextGrid.every((row, ri) => row.every((val, ci) => val === solution[ri][ci]))) {
      const finalScore = Math.max(350, 560 - mistakes * 50);
      setScore(finalScore);
      setPhase('won');
      setShowFireworks(true);
      gameSound.victoryFanfare();
    }
  };

  const handleClaim = async () => {
    if (claiming || claimedReward) return;
    setClaiming(true);
    try {
      if (!isSignedIn) {
        const rw = rewards[0];
        if (rw) {
          setClaimedReward(rw);
          onDemoResult(rw);
        }
        return;
      }
      const res = await onPlayReal(remainingFreeToday <= 0, score);
      if (res?.reward) setClaimedReward(res.reward);
    } finally {
      setClaiming(false);
    }
  };

  const selectedVal = selected ? grid[selected[0]][selected[1]] : 0;
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0E2419] to-[#091811] p-3 sm:p-4 text-white shadow-xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Grid3X3 className="h-4 w-4 text-[#C6A667]" />
          <span className="font-bold">{isVi ? 'ROAR Sudoku Hoàng Gia' : 'ROAR Royal Sudoku'}</span>
          <span className="text-white/50">·</span>
          <span className="font-mono tabular-nums text-amber-200">{mins}:{secs}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5" title={isVi ? 'Mạng còn lại' : 'Lives remaining'}>
            {[0, 1, 2].map((i) => (
              <Heart key={i} className={`h-3.5 w-3.5 ${i < 3 - mistakes ? 'fill-red-500 text-red-500' : 'text-white/25'}`} />
            ))}
          </div>
          <div className="flex rounded-lg border border-white/15 bg-black/30 p-0.5 text-[11px]">
            {(['easy', 'medium', 'hard'] as DiffKey[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDiff(d);
                  if (phase === 'playing') startNewGame(d);
                }}
                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                  diff === d ? 'bg-[#C6A667] text-[#1A1208]' : 'text-white/70'
                }`}
              >
                {d === 'easy' ? (isVi ? 'Dễ' : 'Easy') : d === 'medium' ? (isVi ? 'Vừa' : 'Med') : isVi ? 'Khó' : 'Hard'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 9x9 Board */}
      <div className="relative mx-auto w-full max-w-[396px] rounded-xl bg-[#F8F5EF] p-1.5 sm:p-2 shadow-inner">
        <div className="grid grid-cols-9 border-2 border-[#003D25]">
          {grid.map((row, r) =>
            row.map((val, c) => {
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isPeer = selected && (selected[0] === r || selected[1] === c || (Math.floor(selected[0] / 3) === Math.floor(r / 3) && Math.floor(selected[1] / 3) === Math.floor(c / 3)));
              const isSameVal = val > 0 && selectedVal === val && !isSel;
              const isWrong = val > 0 && val !== solution[r][c];
              const isFixedCell = fixed[r][c];
              const cellNotes = notes[`${r}-${c}`] || [];
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => setSelected([r, c])}
                  className={`aspect-square flex items-center justify-center text-base sm:text-lg font-mono tabular-nums cursor-pointer transition-colors ${
                    c % 3 === 2 && c < 8 ? 'border-r-2 border-r-[#003D25]' : 'border-r border-r-[#003D25]/20'
                  } ${
                    r % 3 === 2 && r < 8 ? 'border-b-2 border-b-[#003D25]' : 'border-b border-b-[#003D25]/20'
                  } ${
                    isSel
                      ? 'bg-[#00552B] text-white font-black'
                      : isWrong
                        ? 'bg-red-100 text-red-700 font-black'
                        : isSameVal
                          ? 'bg-[#C6A667]/45 text-[#111] font-bold'
                          : isPeer
                            ? 'bg-[#00552B]/10 text-[#111]'
                            : 'bg-[#FDFBF7] text-[#111]'
                  } ${isFixedCell && !isSel ? 'font-black text-[#1A1A1A]' : !isSel && !isWrong ? 'font-semibold text-[#00552B]' : ''}`}
                >
                  {val > 0 ? (
                    val
                  ) : cellNotes.length > 0 ? (
                    <span className="grid grid-cols-3 gap-0 text-[8px] leading-tight text-slate-500 w-full px-0.5">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <span key={n} className="text-center">{cellNotes.includes(n) ? n : ''}</span>
                      ))}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-[#091811]/90 p-5 text-center backdrop-blur-sm">
            <Grid3X3 className="mb-3 h-12 w-12 text-[#C6A667]" />
            <h4 className="text-2xl font-black text-white">{isVi ? 'ROAR Sudoku Hoàng Gia' : 'ROAR Royal Sudoku'}</h4>
            <p className="mt-2 max-w-xs text-xs text-white/80 leading-relaxed">
              {isVi
                ? 'Điền số 1–9 không trùng hàng, cột và ô 3×3. Có Ghi chú nháp, Gợi ý thông minh, Đi lại & 3 cấp độ!'
                : 'Fill 1–9 uniquely across every row, column & 3×3 box. Includes Pencil Notes, Smart Hints & 3 difficulty tiers!'}
            </p>
            <button
              type="button"
              onClick={() => startNewGame()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#C6A667] px-6 py-3 text-sm font-black text-[#1B1202] shadow-lg cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? 'Bắt Đầu Giải Số' : 'Start Puzzle'}
            </button>
          </div>
        )}

        {/* Result Modal */}
        {(phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-black/82 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-[#C6A667]/45 bg-[#0C2418] p-5 text-center shadow-2xl">
              <Trophy className="mx-auto h-10 w-10 text-[#C6A667]" />
              <h4 className="mt-2 text-xl font-black text-white">
                {phase === 'won' ? (isVi ? 'Hoàn Thành Sudoku!' : 'Sudoku Solved!') : isVi ? 'Hết Lượt Sai (3/3)!' : 'Out of Lives!'}
              </h4>
              <p className="mt-1 text-xs font-mono text-amber-200">
                {score.toLocaleString()} {isVi ? 'điểm' : 'pts'} · {mins}:{secs}
              </p>
              {claimedReward && (
                <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  <Sparkles className="mx-auto mb-1 h-4 w-4 text-[#C6A667]" />
                  <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {phase === 'won' && !claimedReward && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={handleClaim}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C6A667] px-4 py-2.5 text-xs font-black text-[#1B1202] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    {isSignedIn
                      ? remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà Miễn Phí (${remainingFreeToday})`
                          : `Claim Free (${remainingFreeToday})`
                        : isVi
                          ? `Đổi ${config?.extra_play_cost_points || 20}đ nhận quà`
                          : `Spend ${config?.extra_play_cost_points || 20} pts`
                      : isVi
                        ? 'Mở Quà Demo'
                        : 'Open Demo Reward'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startNewGame()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isVi ? 'Chơi Bàn Mới' : 'New Board'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tools + Number Pad */}
      <div className="mx-auto mt-3 w-full max-w-[396px] space-y-2">
        <div className="grid grid-cols-4 gap-1.5 text-[11px]">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={() => {
              const prev = undoStack[undoStack.length - 1];
              if (!prev) return;
              setUndoStack((s) => s.slice(0, -1));
              setGrid(prev);
              gameSound.tick();
            }}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 py-2 font-semibold disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" /> {isVi ? 'Lùi' : 'Undo'}
          </button>
          <button
            type="button"
            onClick={() => inputDigit(0)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 py-2 font-semibold cursor-pointer"
          >
            <Eraser className="h-3.5 w-3.5" /> {isVi ? 'Xóa' : 'Erase'}
          </button>
          <button
            type="button"
            onClick={() => setNoteMode((m) => !m)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 font-semibold cursor-pointer ${
              noteMode ? 'border-[#C6A667] bg-[#C6A667] text-[#15120A]' : 'border-white/15 bg-white/10 text-white'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" /> {isVi ? 'Nháp' : 'Notes'}
          </button>
          <button
            type="button"
            disabled={hintsLeft <= 0}
            onClick={handleHint}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 py-2 font-semibold disabled:opacity-35 cursor-pointer"
          >
            <Lightbulb className="h-3.5 w-3.5 text-[#C6A667]" /> {isVi ? `Gợi ý (${hintsLeft})` : `Hint (${hintsLeft})`}
          </button>
        </div>

        <div className="grid grid-cols-9 gap-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
            const left = Math.max(0, 9 - digitCounts[n]);
            return (
              <button
                key={n}
                type="button"
                disabled={phase !== 'playing'}
                onClick={() => inputDigit(n)}
                className={`rounded-lg py-2 flex flex-col items-center justify-center font-mono transition cursor-pointer ${
                  left === 0
                    ? 'bg-white/5 text-white/30 border border-white/5'
                    : 'bg-white/12 hover:bg-[#C6A667] hover:text-[#15120A] border border-white/15 text-white'
                }`}
              >
                <span className="text-sm font-black leading-none">{n}</span>
                <span className="text-[9px] opacity-65 mt-0.5">{left}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!isSignedIn && (
        <div className="mt-2.5 text-center">
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-[#C6A667] hover:underline cursor-pointer">
            {isVi ? 'Đăng nhập để lưu kỷ lục & nhận quà ROAR' : 'Sign in to save records & claim rewards'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarSudokuGame;
