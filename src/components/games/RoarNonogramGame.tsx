import React, { useMemo, useState } from 'react';
import { Check, Gift, HelpCircle, Play, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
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

interface NonogramPuzzle {
  titleVi: string;
  titleEn: string;
  grid: number[][]; // 6x6
}

const PUZZLES: NonogramPuzzle[] = [
  {
    titleVi: 'Ly Cà Phê Phin Nóng',
    titleEn: 'Hot Vietnamese Phin Cup',
    grid: [
      [0, 1, 1, 1, 0, 0],
      [0, 1, 1, 1, 1, 0],
      [0, 1, 1, 1, 0, 1],
      [0, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 0, 0],
      [1, 1, 1, 1, 1, 0],
    ],
  },
  {
    titleVi: 'Trái Tim Bọt Sữa Latte',
    titleEn: 'Latte Art Heart',
    grid: [
      [0, 1, 0, 0, 1, 0],
      [1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 0, 0],
      [0, 0, 0, 0, 0, 0],
    ],
  },
  {
    titleVi: 'Hạt Cà Phê Cầu Đất',
    titleEn: 'Cau Dat Coffee Bean',
    grid: [
      [0, 0, 1, 1, 0, 0],
      [0, 1, 1, 0, 1, 0],
      [1, 1, 0, 1, 1, 1],
      [1, 1, 1, 0, 1, 1],
      [0, 1, 0, 1, 1, 0],
      [0, 0, 1, 1, 0, 0],
    ],
  },
  {
    titleVi: 'Đỉnh Cao Nguyên Langbiang',
    titleEn: 'Highland Mountain Peak',
    grid: [
      [0, 0, 1, 0, 0, 0],
      [0, 1, 1, 1, 0, 0],
      [0, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1],
    ],
  },
  {
    titleVi: 'Ngôi Sao Thương Hiệu ROAR',
    titleEn: 'ROAR Heritage Crest',
    grid: [
      [0, 0, 1, 1, 0, 0],
      [0, 1, 1, 1, 1, 0],
      [1, 1, 0, 0, 1, 1],
      [1, 1, 0, 0, 1, 1],
      [0, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 0, 0],
    ],
  },
];

function computeClues(line: number[]): number[] {
  const runs: number[] = [];
  let count = 0;
  for (const v of line) {
    if (v === 1) count++;
    else if (count > 0) {
      runs.push(count);
      count = 0;
    }
  }
  if (count > 0) runs.push(count);
  return runs.length > 0 ? runs : [0];
}

// Cell state: 0 = empty, 1 = filled, 2 = marked X
export const RoarNonogramGame: React.FC<GameProps> = ({
  lang,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isEn = lang === 'en';
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'GAME_OVER'>('TITLE_MENU');
  const [stageIdx, setStageIdx] = useState(0);
  const [board, setBoard] = useState<number[][]>(() => Array.from({ length: 6 }, () => Array(6).fill(0)));
  const [tool, setTool] = useState<'fill' | 'mark'>('fill');
  const [mistakes, setMistakes] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [score, setScore] = useState(0);
  const [stageCleared, setStageCleared] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const puzzle = PUZZLES[stageIdx] || PUZZLES[0];

  const rowClues = useMemo(() => puzzle.grid.map((row) => computeClues(row)), [puzzle]);
  const colClues = useMemo(
    () => Array.from({ length: 6 }, (_, c) => computeClues(puzzle.grid.map((r) => r[c]))),
    [puzzle]
  );

  const resetBoard = (nextStage: number) => {
    setStageIdx(nextStage);
    setBoard(Array.from({ length: 6 }, () => Array(6).fill(0)));
    setStageCleared(false);
    setMistakes(0);
    setHintsLeft(3);
  };

  const startMatch = () => {
    setScore(0);
    setShowFireworks(false);
    resetBoard(0);
    setPhase('PLAYING');
  };

  const checkSolved = (nextBoard: number[][]) => {
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const shouldFill = puzzle.grid[r][c] === 1;
        const isFilled = nextBoard[r][c] === 1;
        if (shouldFill !== isFilled) return false;
      }
    }
    return true;
  };

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'PLAYING' || stageCleared) return;
    const next = board.map((row) => [...row]);
    if (tool === 'fill') {
      if (next[r][c] === 1) {
        next[r][c] = 0;
      } else {
        if (puzzle.grid[r][c] === 1) {
          next[r][c] = 1;
        } else {
          next[r][c] = 2; // auto-mark X on mistake so player gets clear non-color feedback
          setMistakes((m) => m + 1);
        }
      }
    } else {
      next[r][c] = next[r][c] === 2 ? 0 : 2;
    }

    setBoard(next);

    if (checkSolved(next)) {
      const stagePts = Math.max(150, 450 - mistakes * 40 - (3 - hintsLeft) * 35);
      const nextTotal = score + stagePts;
      setScore(nextTotal);
      setStageCleared(true);
      onSaveProgress?.({
        currentLevel: stageIdx + 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, stageIdx + 1),
        bestScore: Math.max(savedProgress?.best_score || 0, nextTotal),
        incrementPlay: stageIdx === 0,
      });
      if (stageIdx >= PUZZLES.length - 1) {
        setShowFireworks(true);
        window.setTimeout(() => setPhase('GAME_OVER'), 900);
      }
    }
  };

  const handleUseHint = () => {
    if (hintsLeft <= 0 || stageCleared) return;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        if (puzzle.grid[r][c] === 1 && board[r][c] !== 1) {
          const next = board.map((row) => [...row]);
          next[r][c] = 1;
          setBoard(next);
          setHintsLeft((h) => h - 1);
          if (checkSolved(next)) {
            const stagePts = Math.max(120, 400 - mistakes * 40);
            setScore((s) => s + stagePts);
            setStageCleared(true);
          }
          return;
        }
      }
    }
  };

  const handleClaim = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, Math.max(score, 200));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl bg-[#FAF8F3] dark:bg-[#111A16] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/12 dark:border-white/12 overflow-hidden shadow-lg">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="px-4 sm:px-6 py-3 bg-[#003D25] text-[#F8F5EF] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-4">
          <span className="font-bold text-[#C6A667]">
            {isEn ? `Stage ${stageIdx + 1}/${PUZZLES.length}` : `Bức Tranh ${stageIdx + 1}/${PUZZLES.length}`}
          </span>
          <span>{isEn ? `Score: ${score}` : `Điểm: ${score}`}</span>
          <span>{isEn ? `Mistakes: ${mistakes}` : `Lỗi: ${mistakes}`}</span>
        </div>
        <span>{isEn ? `Hints: ${hintsLeft}` : `Gợi ý: ${hintsLeft}`}</span>
      </div>

      <div className="p-5 sm:p-7 min-h-[430px] flex flex-col items-center justify-center">
        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#00552B] dark:text-[#C6A667] font-bold">
              ROAR PICROSS · 6×6 LOGIC ART
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? 'Golden Bean Nonogram' : 'Picross Hạt Vàng ROAR'}
            </h3>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {isEn
                ? 'Use row and column number clues to fill coffee pixel-art tiles and reveal 5 hidden ROAR emblems.'
                : 'Dựa vào các con số gợi ý đầu hàng và cột để tô đúng các ô tạo nên 5 bức tranh nghệ thuật cà phê ROAR.'}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 text-[#C6A667]" />
              <span>{isEn ? 'Start Puzzle' : 'Bắt Đầu Giải Đố'}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {isEn ? 'All 5 Coffee Artworks Revealed!' : 'Hoàn Thành Cả 5 Tranh Cà Phê!'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {score.toLocaleString('vi-VN')} pts
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4 text-[#C6A667]" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5 w-full max-w-md">
            {/* Tool bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-lg bg-[#202020]/8 dark:bg-white/10">
                <button
                  type="button"
                  onClick={() => setTool('fill')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    tool === 'fill' ? 'bg-[#00552B] text-white' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Fill Tile' : 'Tô Ô'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('mark')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    tool === 'mark' ? 'bg-[#C6A667] text-[#141A16]' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Mark Empty (X)' : 'Đánh Dấu Trống (X)'}</span>
                </button>
              </div>
              <button
                type="button"
                disabled={hintsLeft <= 0 || stageCleared}
                onClick={handleUseHint}
                className="px-3 py-1.5 rounded-lg border border-[#00552B]/30 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{isEn ? `Hint (${hintsLeft})` : `Gợi ý (${hintsLeft})`}</span>
              </button>
            </div>

            {/* Nonogram Grid */}
            <div className="overflow-x-auto flex justify-center">
              <div className="inline-grid grid-cols-[64px_repeat(6,44px)] gap-1 select-none">
                <div />
                {colClues.map((clues, ci) => (
                  <div
                    key={ci}
                    className="flex flex-col items-center justify-end pb-1 font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] leading-tight"
                  >
                    {clues.map((n, idx) => (
                      <span key={idx}>{n}</span>
                    ))}
                  </div>
                ))}

                {board.map((row, ri) => (
                  <React.Fragment key={ri}>
                    <div className="flex items-center justify-end pr-2 font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] gap-1.5">
                      {rowClues[ri].map((n, idx) => (
                        <span key={idx}>{n}</span>
                      ))}
                    </div>
                    {row.map((cell, ci) => (
                      <button
                        key={`${ri}-${ci}`}
                        type="button"
                        onClick={() => handleCellClick(ri, ci)}
                        aria-label={`Row ${ri + 1} Column ${ci + 1}`}
                        className={`w-11 h-11 rounded-lg border text-sm font-bold flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                          cell === 1
                            ? 'bg-[#00552B] border-[#C6A667] text-[#C6A667] shadow-inner'
                            : cell === 2
                              ? 'bg-[#202020]/5 dark:bg-white/5 border-[#202020]/15 dark:border-white/15 text-[#202020]/45 dark:text-white/45'
                              : 'bg-white dark:bg-[#192620] border-[#202020]/18 dark:border-white/15 hover:border-[#00552B]'
                        }`}
                      >
                        {cell === 2 ? '×' : ''}
                      </button>
                    ))}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {stageCleared && (
              <div className="p-4 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/30 text-center space-y-2.5">
                <p className="text-sm font-bold text-[#003D25] dark:text-[#F0D59B]">
                  {isEn ? `Revealed: ${puzzle.titleEn}!` : `Đã giải mã: ${puzzle.titleVi}!`}
                </p>
                {stageIdx < PUZZLES.length - 1 && (
                  <button
                    type="button"
                    onClick={() => resetBoard(stageIdx + 1)}
                    className="px-5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                  >
                    {isEn ? 'Next Artwork →' : 'Bức Tranh Tiếp Theo →'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
