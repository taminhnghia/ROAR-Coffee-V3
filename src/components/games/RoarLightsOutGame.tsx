import React, { useState } from 'react';
import { Gift, HelpCircle, Lightbulb, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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

const SIZE = 5;

// Guaranteed-solvable stages: each stage is defined by the exact set of taps that transforms an all-lit board.
const STAGE_PATTERNS: Array<{ titleVi: string; titleEn: string; taps: Array<[number, number]> }> = [
  { titleVi: 'Khởi Động Lò Rang', titleEn: 'Roaster Ignition', taps: [[2, 2], [1, 1], [3, 3]] },
  { titleVi: 'Chữ Thập Cầu Đất', titleEn: 'Cau Dat Cross', taps: [[0, 2], [2, 0], [2, 4], [4, 2]] },
  { titleVi: 'Bốn Góc Cao Nguyên', titleEn: 'Four Highland Corners', taps: [[0, 0], [0, 4], [4, 0], [4, 4], [2, 2]] },
  { titleVi: 'Đường Chéo Hoàng Kim', titleEn: 'Golden Diagonal', taps: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 1]] },
  { titleVi: 'Kim Cương Bazan', titleEn: 'Basalt Diamond', taps: [[0, 2], [1, 1], [1, 3], [3, 1], [3, 3], [4, 2]] },
  { titleVi: 'Mạng Đèn Thử Nếm VIP', titleEn: 'VIP Cupping Matrix', taps: [[0, 0], [1, 2], [2, 1], [2, 4], [3, 2], [4, 0], [4, 4]] },
];

function applyToggle(grid: boolean[][], r: number, c: number): boolean[][] {
  const next = grid.map((row) => [...row]);
  const coords: Array<[number, number]> = [
    [r, c],
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ];
  for (const [nr, nc] of coords) {
    if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
      next[nr][nc] = !next[nr][nc];
    }
  }
  return next;
}

function buildStageGrid(taps: Array<[number, number]>): boolean[][] {
  let g = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  for (const [r, c] of taps) {
    g = applyToggle(g, r, c);
  }
  return g;
}

export const RoarLightsOutGame: React.FC<GameProps> = ({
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
  const [grid, setGrid] = useState<boolean[][]>(() => buildStageGrid(STAGE_PATTERNS[0].taps));
  const [remainingSolution, setRemainingSolution] = useState<Set<string>>(
    () => new Set(STAGE_PATTERNS[0].taps.map(([r, c]) => `${r},${c}`))
  );
  const [hintCell, setHintCell] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [stageCleared, setStageCleared] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stage = STAGE_PATTERNS[stageIdx] || STAGE_PATTERNS[0];

  const loadStage = (idx: number) => {
    const def = STAGE_PATTERNS[idx] || STAGE_PATTERNS[0];
    setStageIdx(idx);
    setGrid(buildStageGrid(def.taps));
    setRemainingSolution(new Set(def.taps.map(([r, c]) => `${r},${c}`)));
    setHintCell(null);
    setMoves(0);
    setStageCleared(false);
  };

  const startMatch = () => {
    setScore(0);
    setShowFireworks(false);
    loadStage(0);
    setPhase('PLAYING');
  };

  const handleTap = (r: number, c: number) => {
    if (phase !== 'PLAYING' || stageCleared) return;
    const nextGrid = applyToggle(grid, r, c);
    const nextMoves = moves + 1;
    setGrid(nextGrid);
    setMoves(nextMoves);
    setHintCell(null);

    const key = `${r},${c}`;
    const nextSol = new Set(remainingSolution);
    if (nextSol.has(key)) nextSol.delete(key);
    else nextSol.add(key);
    setRemainingSolution(nextSol);

    const solved = nextGrid.every((row) => row.every((cell) => !cell));
    if (solved) {
      const par = stage.taps.length;
      const pts = Math.max(120, 400 - Math.max(0, nextMoves - par) * 30);
      const total = score + pts;
      setScore(total);
      setStageCleared(true);
      onSaveProgress?.({
        currentLevel: stageIdx + 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, stageIdx + 1),
        bestScore: Math.max(savedProgress?.best_score || 0, total),
        incrementPlay: stageIdx === 0,
      });
      if (stageIdx >= STAGE_PATTERNS.length - 1) {
        setShowFireworks(true);
        window.setTimeout(() => setPhase('GAME_OVER'), 850);
      }
    }
  };

  const handleHint = () => {
    const first = Array.from(remainingSolution)[0];
    if (first) setHintCell(first);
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

  const litCount = grid.flat().filter(Boolean).length;

  return (
    <div className="relative rounded-2xl bg-[#0F1B16] text-[#F8F5EF] border border-[#C6A667]/40 overflow-hidden shadow-xl">
      <FireworksOverlay active={showFireworks} />

      <div className="px-4 sm:px-6 py-3 bg-[#09120E] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4" />
          {isEn ? `Stage ${stageIdx + 1}/${STAGE_PATTERNS.length}` : `Màn ${stageIdx + 1}/${STAGE_PATTERNS.length}`}
        </span>
        <span>{isEn ? `Lit: ${litCount}` : `Đèn bật: ${litCount}`}</span>
        <span>{isEn ? `Moves: ${moves} (Par ${stage.taps.length})` : `Bước: ${moves} (Chuẩn ${stage.taps.length})`}</span>
        <span className="text-emerald-300 font-bold">{score} pts</span>
      </div>

      <div className="p-5 sm:p-7 min-h-[430px] flex flex-col items-center justify-center">
        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#C6A667]">
              ROAR ROASTERY MATRIX · 5×5 PUZZLE
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? 'Highland Lights Out' : 'Đảo Đèn Pha Lê ROAR 5×5'}
            </h3>
            <p className="text-sm text-white/80 leading-relaxed">
              {isEn
                ? 'Tap any crystal lantern to flip itself and its 4 adjacent neighbors. Clear all glowing lights across 6 handcrafted puzzles.'
                : 'Chạm vào một ô đèn pha lê để đảo trạng thái chính nó và 4 ô liền kề. Tắt hết toàn bộ đèn sáng qua 6 màn đấu trí.'}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{isEn ? 'Start Puzzle' : 'Bắt Đầu Giải Mạch'}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {isEn ? 'All 6 Matrices Cleared!' : 'Hoàn Thành Cả 6 Mạng Đèn!'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#C6A667] tabular-nums">{score.toLocaleString('vi-VN')} pts</p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2.5 rounded-xl border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 w-full max-w-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-serif font-bold text-[#F0D59B]">
                {isEn ? stage.titleEn : stage.titleVi}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHint}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>{isEn ? 'Hint' : 'Gợi ý'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadStage(stageIdx)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2.5 p-3 rounded-2xl bg-black/35 border border-white/10">
              {grid.map((row, r) =>
                row.map((lit, c) => {
                  const isHint = hintCell === `${r},${c}`;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleTap(r, c)}
                      className={`aspect-square rounded-xl border transition-all duration-150 cursor-pointer flex items-center justify-center ${
                        lit
                          ? 'bg-gradient-to-br from-[#F3D79B] to-[#C6A667] border-[#FFF3D1] text-[#1C1409] shadow-[0_0_16px_rgba(198,166,103,0.65)] scale-[1.02]'
                          : 'bg-[#172821] border-white/10 text-white/25 hover:border-[#C6A667]/45'
                      } ${isHint ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0F1B16]' : ''}`}
                    >
                      <Lightbulb className={`w-5 h-5 ${lit ? 'fill-current' : ''}`} />
                    </button>
                  );
                })
              )}
            </div>

            {stageCleared && stageIdx < STAGE_PATTERNS.length - 1 && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => loadStage(stageIdx + 1)}
                  className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold cursor-pointer"
                >
                  {isEn ? 'Next Matrix →' : 'Sang Màn Tiếp Theo →'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
