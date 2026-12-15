import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarCaroMasterGameProps {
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

const BOARD_SIZE = 13;
type CellVal = 0 | 1 | 2; // 1 = Player (Robusta Dark), 2 = AI (Golden Arabica)
type Difficulty = 'easy' | 'medium' | 'hard';
type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

const DIRS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function checkWinAt(board: CellVal[][], r: number, c: number, who: CellVal): Array<[number, number]> | null {
  for (const [dr, dc] of DIRS) {
    const line: Array<[number, number]> = [[r, c]];
    for (let k = 1; k < 5; k++) {
      const nr = r + dr * k;
      const nc = c + dc * k;
      if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === who) {
        line.push([nr, nc]);
      } else break;
    }
    for (let k = 1; k < 5; k++) {
      const nr = r - dr * k;
      const nc = c - dc * k;
      if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === who) {
        line.unshift([nr, nc]);
      } else break;
    }
    if (line.length >= 5) return line.slice(0, 5);
  }
  return null;
}

function evaluateCell(board: CellVal[][], r: number, c: number, who: CellVal): number {
  let score = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [1, -1]) {
      let k = 1;
      while (k <= 4) {
        const nr = r + dr * k * sign;
        const nc = c + dc * k * sign;
        if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) break;
        if (board[nr][nc] === who) {
          count += 1;
          k += 1;
        } else {
          if (board[nr][nc] === 0) openEnds += 1;
          break;
        }
      }
    }
    if (count >= 5) score += 100000;
    else if (count === 4 && openEnds === 2) score += 18000;
    else if (count === 4 && openEnds === 1) score += 3200;
    else if (count === 3 && openEnds === 2) score += 1800;
    else if (count === 3 && openEnds === 1) score += 260;
    else if (count === 2 && openEnds === 2) score += 120;
    else if (count === 2 && openEnds === 1) score += 25;
  }
  return score;
}

function pickAiMove(board: CellVal[][], diff: Difficulty): [number, number] | null {
  const candidates: Array<{ r: number; c: number; score: number }> = [];
  let hasAny = false;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== 0) {
        hasAny = true;
        continue;
      }
      // Only consider empty cells within 2 steps of any occupied cell
      let near = false;
      for (let dr = -2; dr <= 2 && !near; dr++) {
        for (let dc = -2; dc <= 2 && !near; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] !== 0) {
            near = true;
          }
        }
      }
      if (!near) continue;
      const atk = evaluateCell(board, r, c, 2);
      const def = evaluateCell(board, r, c, 1);
      const centerBonus = Math.max(0, 6 - Math.abs(r - 6) - Math.abs(c - 6)) * 4;
      const jitter = diff === 'easy' ? Math.random() * 420 : diff === 'medium' ? Math.random() * 90 : Math.random() * 12;
      const total = atk * (diff === 'hard' ? 1.18 : 1.0) + def * (diff === 'easy' ? 0.65 : 1.05) + centerBonus + jitter;
      candidates.push({ r, c, score: total });
    }
  }
  if (!hasAny) return [6, 6];
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return [candidates[0].r, candidates[0].c];
}

function emptyBoard(): CellVal[][] {
  return Array.from({ length: BOARD_SIZE }, () => Array<CellVal>(BOARD_SIZE).fill(0));
}

export const RoarCaroMasterGame: React.FC<RoarCaroMasterGameProps> = ({
  lang,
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
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<CellVal[][]>(emptyBoard);
  const [history, setHistory] = useState<Array<[number, number, CellVal]>>([]);
  const [turn, setTurn] = useState<CellVal>(1);
  const [winner, setWinner] = useState<CellVal | 'draw' | null>(null);
  const [winLine, setWinLine] = useState<Array<[number, number]>>([]);
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const aiTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    };
  }, []);

  const winSet = useMemo(() => new Set(winLine.map(([r, c]) => `${r}-${c}`)), [winLine]);
  const lastMove = history.length > 0 ? history[history.length - 1] : null;

  const startNewGame = useCallback(
    (diff: Difficulty = difficulty) => {
      ensureLoudspeakerAudioSession();
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      setDifficulty(diff);
      setBoard(emptyBoard());
      setHistory([]);
      setTurn(1);
      setWinner(null);
      setWinLine([]);
      setHintCell(null);
      setScore(0);
      setClaimed(false);
      setPhase('PLAYING');
      gameSound.playClick?.();
    },
    [difficulty]
  );

  const finishMatch = useCallback(
    (result: CellVal | 'draw', movesCount: number) => {
      setWinner(result);
      setPhase('GAME_OVER');
      const diffMult = difficulty === 'hard' ? 1.5 : difficulty === 'medium' ? 1.2 : 1.0;
      const computed =
        result === 1
          ? Math.round((420 + Math.max(0, 60 - movesCount) * 8) * diffMult)
          : result === 'draw'
            ? Math.round(220 * diffMult)
            : Math.min(180, movesCount * 8);
      setScore(computed);
      const nextBest = Math.max(bestScore, computed);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, result === 1 ? (difficulty === 'hard' ? 3 : 2) : 1),
        bestScore: nextBest,
        incrementPlay: true,
      });
      if (result === 1) gameSound.playWin?.();
      else gameSound.playFail?.();
    },
    [bestScore, difficulty, onSaveProgress, savedProgress?.max_level]
  );

  const handlePlace = (r: number, c: number) => {
    if (phase !== 'PLAYING' || turn !== 1 || board[r][c] !== 0) return;
    setHintCell(null);
    const next = board.map((row) => [...row]) as CellVal[][];
    next[r][c] = 1;
    const nextHist: Array<[number, number, CellVal]> = [...history, [r, c, 1]];
    setBoard(next);
    setHistory(nextHist);
    gameSound.playClick?.();

    const pWin = checkWinAt(next, r, c, 1);
    if (pWin) {
      setWinLine(pWin);
      finishMatch(1, nextHist.length);
      return;
    }
    if (nextHist.length >= BOARD_SIZE * BOARD_SIZE) {
      finishMatch('draw', nextHist.length);
      return;
    }

    setTurn(2);
    aiTimerRef.current = window.setTimeout(() => {
      const move = pickAiMove(next, difficulty);
      if (!move) {
        finishMatch('draw', nextHist.length);
        return;
      }
      const [ar, ac] = move;
      const afterAi = next.map((row) => [...row]) as CellVal[][];
      afterAi[ar][ac] = 2;
      const afterHist: Array<[number, number, CellVal]> = [...nextHist, [ar, ac, 2]];
      setBoard(afterAi);
      setHistory(afterHist);
      gameSound.playClick?.();

      const aiWin = checkWinAt(afterAi, ar, ac, 2);
      if (aiWin) {
        setWinLine(aiWin);
        finishMatch(2, afterHist.length);
        return;
      }
      if (afterHist.length >= BOARD_SIZE * BOARD_SIZE) {
        finishMatch('draw', afterHist.length);
        return;
      }
      setTurn(1);
    }, 340);
  };

  const handleUndo = () => {
    if (phase !== 'PLAYING' || turn !== 1 || history.length < 2) return;
    const trimmed = history.slice(0, -2);
    const rebuilt = emptyBoard();
    for (const [r, c, who] of trimmed) rebuilt[r][c] = who;
    setBoard(rebuilt);
    setHistory(trimmed);
    setHintCell(null);
  };

  const handleHint = () => {
    if (phase !== 'PLAYING' || turn !== 1) return;
    // Pick best move for player using inverted evaluation
    let best: [number, number] | null = null;
    let bestVal = -1;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (board[r][c] !== 0) continue;
        const val = evaluateCell(board, r, c, 1) * 1.15 + evaluateCell(board, r, c, 2);
        if (val > bestVal) {
          bestVal = val;
          best = [r, c];
        }
      }
    }
    setHintCell(best || [6, 6]);
  };

  const handleClaim = async (useExtra = false) => {
    if (claiming || claimed) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(useExtra, Math.max(120, score));
      setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemo = () => {
    if (rewards.length > 0) {
      const r = rewards[Math.floor(Math.random() * rewards.length)];
      onDemoResult(r);
    }
  };

  return (
    <div className="rounded-2xl bg-[#101F18] text-[#F8F5EF] border border-[#C6A667]/30 overflow-hidden relative">
      {phase === 'GAME_OVER' && winner === 1 && <FireworksOverlay active />}

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#0B1712] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-serif font-bold text-sm text-[#E6C987]">
            {isVi ? 'ROAR Cờ Caro Cao Nguyên' : 'ROAR Highland Gomoku'}
          </span>
          <span className="text-white/65">
            {phase === 'PLAYING'
              ? turn === 1
                ? isVi ? 'Lượt của bạn (Hạt Đen)' : 'Your Turn (Dark Bean)'
                : isVi ? 'AI đang tính nước...' : 'AI thinking...'
              : isVi ? 'Xếp 5 hạt liên tiếp để thắng' : 'Connect 5 beans in a row'}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>{isVi ? 'Nước:' : 'Moves:'} <strong>{history.length}</strong></span>
          <span className="text-[#E6C987]">{isVi ? 'Kỷ lục:' : 'Best:'} <strong>{bestScore}</strong></span>
        </div>
      </div>

      {phase === 'TITLE_MENU' ? (
        <div className="p-6 sm:p-8 text-center space-y-5 max-w-lg mx-auto">
          <div className="space-y-1.5">
            <p className="text-xs text-[#E6C987] font-semibold">
              {isVi ? 'Chiến Thuật Dân Gian · Bàn Gỗ 13×13' : 'Classic Strategy · 13×13 Board'}
            </p>
            <h3 className="font-serif text-2xl font-bold">
              {isVi ? 'Đấu Trí Cờ Caro Hạt Cà Phê' : 'Robusta vs Arabica Gomoku'}
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              {isVi
                ? 'Bạn cầm quân Hạt Robusta Đậm, AI cầm quân Hạt Arabica Vàng. Tạo hàng 5 quân ngang, dọc hoặc chéo trước AI để giành điểm săn Voucher ROAR.'
                : 'Play Dark Robusta beans against Golden Arabica AI. Connect 5 in any direction first to claim ROAR rewards.'}
            </p>
          </div>
          <div className="flex justify-center gap-2">
            {(
              [
                { id: 'easy', vi: 'Tập Sự (1×)', en: 'Casual (1×)' },
                { id: 'medium', vi: 'Nghệ Nhân (1.2×)', en: 'Artisan (1.2×)' },
                { id: 'hard', vi: 'Đại Kiện Tướng (1.5×)', en: 'Master (1.5×)' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDifficulty(d.id)}
                className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  difficulty === d.id ? 'bg-[#C6A667] text-[#141414]' : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                {isVi ? d.vi : d.en}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => startNewGame(difficulty)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#006936] text-white text-sm font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#E6C987]" />
            <span>{isVi ? 'Bắt Đầu Ván Caro' : 'Start Gomoku Match'}</span>
          </button>
        </div>
      ) : (
        <div className="p-3 sm:p-5 space-y-4">
          {/* Interactive 13x13 Board */}
          <div className="w-full max-w-[490px] mx-auto aspect-square rounded-xl p-1.5 sm:p-2 bg-[#C89D66] border-2 border-[#7A5226] shadow-inner">
            <div
              className="w-full h-full grid gap-[1px] bg-[#8A6132]"
              style={{ gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))` }}
            >
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const isWin = winSet.has(`${r}-${c}`);
                  const isLast = lastMove && lastMove[0] === r && lastMove[1] === c;
                  const isHint = hintCell && hintCell[0] === r && hintCell[1] === c;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handlePlace(r, c)}
                      className={`relative flex items-center justify-center bg-[#E4C28E] hover:bg-[#EDD0A1] transition-colors cursor-pointer ${
                        isWin ? 'ring-2 ring-inset ring-emerald-500 bg-emerald-200' : ''
                      }`}
                      aria-label={`Row ${r + 1} Col ${c + 1}`}
                    >
                      {cell === 1 && (
                        <span
                          className={`w-[78%] h-[78%] rounded-full bg-gradient-to-br from-[#3C281E] via-[#1B110C] to-[#090604] shadow-md flex items-center justify-center ${
                            isLast ? 'ring-2 ring-[#E6C987]' : ''
                          }`}
                        >
                          <span className="w-[2px] h-[55%] bg-[#6E4C3B]/70 rounded-full rotate-12" />
                        </span>
                      )}
                      {cell === 2 && (
                        <span
                          className={`w-[78%] h-[78%] rounded-full bg-gradient-to-br from-[#F7E0A3] via-[#C6A667] to-[#8C6826] shadow-md flex items-center justify-center ${
                            isLast ? 'ring-2 ring-white' : ''
                          }`}
                        >
                          <span className="w-[2px] h-[55%] bg-[#5C4114]/60 rounded-full -rotate-12" />
                        </span>
                      )}
                      {cell === 0 && isHint && (
                        <span className="w-3 h-3 rounded-full bg-[#00552B]/70 animate-ping" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Controls */}
          {phase === 'PLAYING' && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length < 2 || turn !== 1}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5" /> {isVi ? 'Đi lại' : 'Undo'}
              </button>
              <button
                type="button"
                onClick={handleHint}
                disabled={turn !== 1}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/30 text-[#E6C987] text-xs font-bold cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" /> {isVi ? 'Gợi ý nước hay' : 'Hint'}
              </button>
              <button
                type="button"
                onClick={() => startNewGame(difficulty)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 text-xs font-bold cursor-pointer hover:bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {isVi ? 'Ván mới' : 'Reset'}
              </button>
            </div>
          )}

          {/* Game Over Bar */}
          {phase === 'GAME_OVER' && (
            <div className="rounded-xl bg-[#0B1712] border border-[#C6A667]/40 p-4 text-center space-y-3 max-w-md mx-auto">
              <div className="flex items-center justify-center gap-2 text-[#E6C987]">
                <Trophy className="w-5 h-5" />
                <h4 className="font-serif text-lg font-bold">
                  {winner === 1
                    ? isVi ? 'Tuyệt đỉnh! Bạn thắng Cờ Caro!' : 'Victory! 5 in a Row!'
                    : winner === 'draw'
                      ? isVi ? 'Hòa cờ bất phân thắng bại!' : 'A Close Draw!'
                      : isVi ? 'AI Arabica đã về đích trước!' : 'AI Connected 5 First!'}
                </h4>
              </div>
              <p className="text-xs text-white/75 font-mono tabular-nums">
                {isVi ? 'Điểm ván đấu:' : 'Match Score:'} <strong className="text-[#E6C987] text-sm">{score}</strong>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {!claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(remainingFreeToday <= 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    {remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà ROAR Miễn Phí' : 'Claim Free ROAR Reward'
                      : isVi ? `Đổi 20 điểm nhận quà (${userPoints})` : `Use 20 pts to Claim`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" /> {isVi ? 'Thử Quà Demo' : 'Demo Prize'}
                </button>
                <button
                  type="button"
                  onClick={() => startNewGame(difficulty)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {isVi ? 'Chơi Lại' : 'Play Again'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
