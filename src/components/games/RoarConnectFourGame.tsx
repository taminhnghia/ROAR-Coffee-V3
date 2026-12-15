import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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

const ROWS = 6;
const COLS = 7;
type Cell = 0 | 1 | 2; // 1 = Player (Gold), 2 = Bot (Emerald)
type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

function createEmptyGrid(): Cell[][] {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0));
}

function getDropRow(grid: Cell[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (grid[r][col] === 0) return r;
  }
  return -1;
}

function findWinningCells(grid: Cell[][], player: Cell): Array<[number, number]> | null {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== player) continue;
      for (const [dr, dc] of dirs) {
        const line: Array<[number, number]> = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === player) {
            line.push([nr, nc]);
          } else {
            break;
          }
        }
        if (line.length === 4) return line;
      }
    }
  }
  return null;
}

function isBoardFull(grid: Cell[][]): boolean {
  return grid[0].every((cell) => cell !== 0);
}

function scoreWindow(windowCells: Cell[], bot: Cell, opp: Cell): number {
  const botCount = windowCells.filter((x) => x === bot).length;
  const oppCount = windowCells.filter((x) => x === opp).length;
  const emptyCount = windowCells.filter((x) => x === 0).length;
  if (botCount === 4) return 10000;
  if (botCount === 3 && emptyCount === 1) return 18;
  if (botCount === 2 && emptyCount === 2) return 5;
  if (oppCount === 3 && emptyCount === 1) return -28;
  if (oppCount === 2 && emptyCount === 2) return -4;
  return 0;
}

function evaluateGrid(grid: Cell[][]): number {
  let total = 0;
  // Center preference
  for (let r = 0; r < ROWS; r++) {
    if (grid[r][3] === 2) total += 6;
    if (grid[r][3] === 1) total -= 4;
  }
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      total += scoreWindow([grid[r][c], grid[r][c + 1], grid[r][c + 2], grid[r][c + 3]], 2, 1);
    }
  }
  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      total += scoreWindow([grid[r][c], grid[r + 1][c], grid[r + 2][c], grid[r + 3][c]], 2, 1);
    }
  }
  // Diagonals
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      total += scoreWindow([grid[r][c], grid[r + 1][c + 1], grid[r + 2][c + 2], grid[r + 3][c + 3]], 2, 1);
      total += scoreWindow([grid[r + 3][c], grid[r + 2][c + 1], grid[r + 1][c + 2], grid[r][c + 3]], 2, 1);
    }
  }
  return total;
}

function chooseBotColumn(grid: Cell[][]): number {
  const validCols = [];
  for (let c = 0; c < COLS; c++) {
    if (getDropRow(grid, c) !== -1) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  // 1. Immediate win
  for (const c of validCols) {
    const r = getDropRow(grid, c);
    const clone = grid.map((row) => [...row]);
    clone[r][c] = 2;
    if (findWinningCells(clone, 2)) return c;
  }
  // 2. Block player's immediate win
  for (const c of validCols) {
    const r = getDropRow(grid, c);
    const clone = grid.map((row) => [...row]);
    clone[r][c] = 1;
    if (findWinningCells(clone, 1)) return c;
  }

  // 3. 2-ply minimax heuristic
  let bestCol = validCols[0];
  let bestScore = -Infinity;
  for (const c of validCols) {
    const r = getDropRow(grid, c);
    const clone = grid.map((row) => [...row]);
    clone[r][c] = 2;
    // Assume player picks strongest reply
    let worstReply = Infinity;
    let hasReply = false;
    for (let pc = 0; pc < COLS; pc++) {
      const pr = getDropRow(clone, pc);
      if (pr === -1) continue;
      hasReply = true;
      clone[pr][pc] = 1;
      const val = findWinningCells(clone, 1) ? -9000 : evaluateGrid(clone);
      clone[pr][pc] = 0;
      if (val < worstReply) worstReply = val;
    }
    const colScore = (hasReply ? worstReply : evaluateGrid(clone)) + Math.random() * 2;
    if (colScore > bestScore) {
      bestScore = colScore;
      bestCol = c;
    }
  }
  return bestCol;
}

function dropSound(freq: number, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    window.setTimeout(() => ctx.close().catch(() => {}), 150);
  } catch {}
}

export const RoarConnectFourGame: React.FC<GameProps> = ({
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
  const [muted, setMuted] = useState(false);

  const [grid, setGrid] = useState<Cell[][]>(() => createEmptyGrid());
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [movesCount, setMovesCount] = useState(0);
  const [winCells, setWinCells] = useState<Array<[number, number]>>([]);
  const [winner, setWinner] = useState<'player' | 'bot' | 'draw' | null>(null);
  const [score, setScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const botTimerRef = useRef<number | null>(null);
  const minWin = config?.min_score_to_win ?? 260;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  useEffect(() => () => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
  }, []);

  const finishMatch = useCallback(
    (result: 'player' | 'bot' | 'draw', moves: number, line: Array<[number, number]>) => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
      const finalScore =
        result === 'player'
          ? Math.max(300, 560 - moves * 14)
          : result === 'draw'
            ? 200
            : Math.max(75, moves * 12);

      setWinCells(line);
      setWinner(result);
      setScore(finalScore);
      setPhase('GAME_OVER');
      if (result === 'player') {
        setShowFireworks(true);
        dropSound(740, muted);
        window.setTimeout(() => dropSound(920, muted), 120);
      } else {
        dropSound(210, muted);
      }
      onSaveProgress?.({
        currentLevel: 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, result === 'player' ? 2 : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, finalScore),
        incrementPlay: true,
      });
    },
    [muted, onSaveProgress, savedProgress]
  );

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    setMode(playMode);
    setGrid(createEmptyGrid());
    setTurn('player');
    setMovesCount(0);
    setWinCells([]);
    setWinner(null);
    setScore(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
    dropSound(520, muted);
  };

  const handleDrop = (col: number) => {
    if (phase !== 'PLAYING' || turn !== 'player') return;
    const row = getDropRow(grid, col);
    if (row === -1) return;

    const nextGrid = grid.map((r) => [...r]);
    nextGrid[row][col] = 1;
    const nextMoves = movesCount + 1;
    setGrid(nextGrid);
    setMovesCount(nextMoves);
    dropSound(480 + (ROWS - row) * 28, muted);

    const winLine = findWinningCells(nextGrid, 1);
    if (winLine) {
      finishMatch('player', nextMoves, winLine);
      return;
    }
    if (isBoardFull(nextGrid)) {
      finishMatch('draw', nextMoves, []);
      return;
    }
    setTurn('bot');
  };

  useEffect(() => {
    if (phase !== 'PLAYING' || turn !== 'bot') return;
    botTimerRef.current = window.setTimeout(() => {
      const col = chooseBotColumn(grid);
      if (col === -1) {
        finishMatch('draw', movesCount, []);
        return;
      }
      const row = getDropRow(grid, col);
      const nextGrid = grid.map((r) => [...r]);
      nextGrid[row][col] = 2;
      setGrid(nextGrid);
      dropSound(340 + (ROWS - row) * 20, muted);

      const botWin = findWinningCells(nextGrid, 2);
      if (botWin) {
        finishMatch('bot', movesCount, botWin);
        return;
      }
      if (isBoardFull(nextGrid)) {
        finishMatch('draw', movesCount, []);
        return;
      }
      setTurn('player');
    }, 520);

    return () => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    };
  }, [phase, turn, grid, movesCount, finishMatch, muted]);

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
      await onPlayReal(remainingFreeToday <= 0, score);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const isWinCell = (r: number, c: number) => winCells.some(([wr, wc]) => wr === r && wc === c);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071D13] via-[#0B2D1E] to-[#05140D] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[530px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
            {vi ? 'CONNECT 4 · ĐẤU TRÍ THẢ HẠT 7×6' : 'CONNECT 4 · 7×6 TACTICAL DROP'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Nối 4 Hạt Vàng' : 'ROAR Golden Connect Four'}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Lượt đi' : 'Moves'}: <strong className="text-[#C6A667]">{movesCount}</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-[#C6A667]">{bestScore}</strong>
          </div>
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
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#1A3B2B] border border-[#C6A667]/40 shadow-xl">
            {[1, 1, 1, 1].map((_, i) => (
              <span
                key={i}
                className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F7DE9E] via-[#C6A667] to-[#8C6A29] border-2 border-[#FFF4D6] shadow-md"
              />
            ))}
          </div>
          <div className="max-w-md space-y-1.5">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Thả 4 Hạt Vàng Thẳng Hàng Trước AI Chiến Thuật' : 'Align 4 Golden Beans Before Tactical AI'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Thả hạt theo hàng ngang, dọc hoặc chéo để tạo chuỗi 4 hạt vàng liên tiếp. Thắng càng nhanh điểm càng cao (≥ ${minWin}đ nhận quà)!`
                : `Drop golden discs to form 4 in a row horizontally, vertically, or diagonally. Fewer moves earn higher scores (${minWin}+ unlocks rewards)!`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg"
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
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {(phase === 'PLAYING' || phase === 'GAME_OVER') && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3.5">
          <div className="flex items-center justify-between w-full max-w-[440px] text-xs px-1">
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-full bg-[#E3B873] inline-block" />
              <span className={turn === 'player' && phase === 'PLAYING' ? 'font-bold text-[#F3D79B]' : 'text-white/60'}>
                {vi ? 'Bạn (Hạt Vàng)' : 'You (Gold)'}
              </span>
            </div>
            <span className="font-bold text-white/90">
              {phase === 'GAME_OVER'
                ? winner === 'player'
                  ? vi
                    ? `Bạn Thắng! +${score}đ`
                    : `You Win! +${score} pts`
                  : winner === 'draw'
                    ? vi
                      ? 'Hòa Bàn!'
                      : 'Draw!'
                    : vi
                      ? 'AI Thắng Ván Này'
                      : 'AI Won This Round'
                : turn === 'player'
                  ? vi
                    ? 'Chạm cột để thả hạt'
                    : 'Tap a column to drop'
                  : vi
                    ? 'AI đang thả hạt...'
                    : 'AI is dropping...'}
            </span>
            <div className="flex items-center gap-2">
              <span className={turn === 'bot' && phase === 'PLAYING' ? 'font-bold text-emerald-300' : 'text-white/60'}>
                AI
              </span>
              <span className="w-3.5 h-3.5 rounded-full bg-emerald-400 inline-block" />
            </div>
          </div>

          {/* 7x6 Gravity Frame */}
          <div className="w-full max-w-[440px] rounded-2xl bg-[#183526] p-2.5 sm:p-3 border-2 border-[#C6A667]/45 shadow-2xl">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {Array.from({ length: COLS }).map((_, c) => {
                const canDrop = phase === 'PLAYING' && turn === 'player' && getDropRow(grid, c) !== -1;
                return (
                  <button
                    key={`col-${c}`}
                    type="button"
                    disabled={!canDrop}
                    onMouseEnter={() => setHoverCol(c)}
                    onMouseLeave={() => setHoverCol(null)}
                    onClick={() => handleDrop(c)}
                    className={`flex flex-col gap-1.5 sm:gap-2 rounded-xl p-0.5 transition-colors ${
                      canDrop ? 'cursor-pointer hover:bg-white/8' : 'cursor-default'
                    } ${hoverCol === c && canDrop ? 'bg-white/8' : ''}`}
                    aria-label={`Column ${c + 1}`}
                  >
                    {Array.from({ length: ROWS }).map((__, r) => {
                      const val = grid[r][c];
                      const winning = isWinCell(r, c);
                      return (
                        <span
                          key={`${r}-${c}`}
                          className={`aspect-square w-full rounded-full transition-all duration-200 border ${
                            val === 0
                              ? 'bg-[#07150E] border-white/10 shadow-inner'
                              : val === 1
                                ? 'bg-gradient-to-br from-[#F9E3A6] via-[#C6A667] to-[#8C6A29] border-[#FFF5D6] shadow-md'
                                : 'bg-gradient-to-br from-[#6EE7B7] via-[#10B981] to-[#065F46] border-[#D1FAE5] shadow-md'
                          } ${winning ? 'ring-3 ring-white scale-105 animate-pulse' : ''}`}
                        />
                      );
                    })}
                  </button>
                );
              })}
            </div>
          </div>

          {phase === 'GAME_OVER' && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {score >= minWin && !rewardClaimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={handleClaimReward}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>
                    {claiming
                      ? vi
                        ? 'Đang mở quà...'
                        : 'Claiming...'
                      : vi
                        ? `Nhận Thưởng ROAR (${score}đ)`
                        : `Claim Reward (${score} pts)`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startGame(mode)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{vi ? 'Chơi Ván Mới' : 'Play Again'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
