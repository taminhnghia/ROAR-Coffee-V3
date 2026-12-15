import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarOthelloGameProps {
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

type CellVal = 0 | 1 | 2; // 0 = empty, 1 = Dark Basalt Roast (Player), 2 = Champagne Gold (AI)
type AiTier = 'easy' | 'normal' | 'master';

const DIRS: Array<[number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

// Classic Othello positional weight matrix (4 Golden Corners = +120, X-squares = -40)
const WEIGHTS = [
  [120, -25, 20,  6,  6, 20, -25, 120],
  [-25, -45, -5, -5, -5, -5, -45, -25],
  [ 20,  -5, 15,  3,  3, 15,  -5,  20],
  [  6,  -5,  3,  3,  3,  3,  -5,   6],
  [  6,  -5,  3,  3,  3,  3,  -5,   6],
  [ 20,  -5, 15,  3,  3, 15,  -5,  20],
  [-25, -45, -5, -5, -5, -5, -45, -25],
  [120, -25, 20,  6,  6, 20, -25, 120],
];

const AI_INFO: Record<AiTier, { vi: string; en: string; mult: number }> = {
  easy: { vi: 'Dễ · Nhập Môn', en: 'Easy', mult: 1.0 },
  normal: { vi: 'Vừa · Chiến Thuật', en: 'Normal', mult: 1.3 },
  master: { vi: 'Cao Thủ · Bazan', en: 'Master', mult: 1.65 },
};

function createInitialBoard(): CellVal[][] {
  const b: CellVal[][] = Array.from({ length: 8 }, () => Array<CellVal>(8).fill(0));
  b[3][3] = 2;
  b[3][4] = 1;
  b[4][3] = 1;
  b[4][4] = 2;
  return b;
}

function cloneBoard(b: CellVal[][]): CellVal[][] {
  return b.map((row) => [...row]);
}

function getFlips(board: CellVal[][], r: number, c: number, side: 1 | 2): Array<[number, number]> {
  if (board[r][c] !== 0) return [];
  const opp: 1 | 2 = side === 1 ? 2 : 1;
  const total: Array<[number, number]> = [];

  for (const [dr, dc] of DIRS) {
    const line: Array<[number, number]> = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === side) {
      total.push(...line);
    }
  }
  return total;
}

function getValidMoves(board: CellVal[][], side: 1 | 2): Array<{ r: number; c: number; flips: Array<[number, number]> }> {
  const res: Array<{ r: number; c: number; flips: Array<[number, number]> }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] !== 0) continue;
      const flips = getFlips(board, r, c, side);
      if (flips.length > 0) res.push({ r, c, flips });
    }
  }
  return res;
}

function applyMove(board: CellVal[][], r: number, c: number, side: 1 | 2, flips: Array<[number, number]>): CellVal[][] {
  const next = cloneBoard(board);
  next[r][c] = side;
  for (const [fr, fc] of flips) {
    next[fr][fc] = side;
  }
  return next;
}

function evaluateBoard(board: CellVal[][], side: 1 | 2): number {
  const opp: 1 | 2 = side === 1 ? 2 : 1;
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === side) score += WEIGHTS[r][c];
      else if (board[r][c] === opp) score -= WEIGHTS[r][c];
    }
  }
  const myMob = getValidMoves(board, side).length;
  const oppMob = getValidMoves(board, opp).length;
  score += (myMob - oppMob) * 6;
  return score;
}

function minimax(
  board: CellVal[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiSide: 1 | 2
): number {
  const side: 1 | 2 = maximizing ? aiSide : aiSide === 1 ? 2 : 1;
  const moves = getValidMoves(board, side);
  if (depth === 0 || moves.length === 0) {
    return evaluateBoard(board, aiSide);
  }

  if (maximizing) {
    let val = -Infinity;
    for (const m of moves) {
      const nb = applyMove(board, m.r, m.c, side, m.flips);
      val = Math.max(val, minimax(nb, depth - 1, alpha, beta, false, aiSide));
      alpha = Math.max(alpha, val);
      if (beta <= alpha) break;
    }
    return val;
  } else {
    let val = Infinity;
    for (const m of moves) {
      const nb = applyMove(board, m.r, m.c, side, m.flips);
      val = Math.min(val, minimax(nb, depth - 1, alpha, beta, true, aiSide));
      beta = Math.min(beta, val);
      if (beta <= alpha) break;
    }
    return val;
  }
}

function pickBestMove(board: CellVal[][], side: 1 | 2, tier: AiTier) {
  const moves = getValidMoves(board, side);
  if (moves.length === 0) return null;

  if (tier === 'easy') {
    const scored = moves.map((m) => ({ m, v: m.flips.length * 0.5 + Math.random() * 8 }));
    scored.sort((a, b) => b.v - a.v);
    return scored[0].m;
  }

  if (tier === 'normal') {
    const scored = moves.map((m) => ({
      m,
      v: WEIGHTS[m.r][m.c] + m.flips.length * 4 + Math.random() * 2,
    }));
    scored.sort((a, b) => b.v - a.v);
    return scored[0].m;
  }

  // Master: Depth-3 Alpha-Beta Minimax
  let best = moves[0];
  let bestVal = -Infinity;
  for (const m of moves) {
    const nb = applyMove(board, m.r, m.c, side, m.flips);
    const v = minimax(nb, 2, -Infinity, Infinity, false, side) + Math.random() * 0.5;
    if (v > bestVal) {
      bestVal = v;
      best = m;
    }
  }
  return best;
}

function isCorner(r: number, c: number): boolean {
  return (r === 0 || r === 7) && (c === 0 || c === 7);
}

export const RoarOthelloGame: React.FC<RoarOthelloGameProps> = ({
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
  const isVi = lang !== 'en';
  const minScoreToWin = Number(config?.min_score_to_win || 280);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [aiTier, setAiTier] = useState<AiTier>('normal');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [board, setBoard] = useState<CellVal[][]>(() => createInitialBoard());
  const [history, setHistory] = useState<CellVal[][][]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastMove, setLastMove] = useState<string>('');
  const [recentFlips, setRecentFlips] = useState<Set<string>>(new Set());
  const [hintCell, setHintCell] = useState<string>('');
  const [notice, setNotice] = useState('');
  const [finalScore, setFinalScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [showFx, setShowFx] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');

  const aiTimerRef = useRef<number | null>(null);
  const clearAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearAiTimer(), [clearAiTimer]);

  const counts = useMemo(() => {
    let dark = 0;
    let gold = 0;
    let playerCorners = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === 1) {
          dark++;
          if (isCorner(r, c)) playerCorners++;
        } else if (board[r][c] === 2) {
          gold++;
        }
      }
    }
    return { dark, gold, playerCorners };
  }, [board]);

  const validMovesMap = useMemo(() => {
    const map = new Map<string, Array<[number, number]>>();
    if (phase !== 'playing' || turn !== 1) return map;
    getValidMoves(board, 1).forEach((m) => map.set(`${m.r},${m.c}`, m.flips));
    return map;
  }, [board, phase, turn]);

  const finalizeGame = useCallback(
    (endBoard: CellVal[][]) => {
      let dark = 0;
      let gold = 0;
      let pCorners = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (endBoard[r][c] === 1) {
            dark++;
            if (isCorner(r, c)) pCorners++;
          } else if (endBoard[r][c] === 2) {
            gold++;
          }
        }
      }
      const won = dark >= gold;
      const pts = Math.round((dark * 6 + pCorners * 35 + (won ? 160 : 40)) * AI_INFO[aiTier].mult);
      setFinalScore(pts);
      setPhase('ended');
      if (won) {
        setShowFx(true);
        gameSound.victoryFanfare();
        gameSound.emitVfx('victory', 1.4, '#C6A667', isVi ? 'THẮNG CỜ LẬT BAZAN!' : 'REVERSI VICTORY!');
      } else {
        gameSound.playFail();
      }
      const nextBest = Math.max(bestScore, pts);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: aiTier === 'master' ? 3 : aiTier === 'normal' ? 2 : 1,
        maxLevel: won ? (aiTier === 'master' ? 3 : aiTier === 'normal' ? 2 : 1) : 1,
        bestScore: nextBest,
        incrementPlay: true,
      });
    },
    [aiTier, bestScore, isVi, onSaveProgress]
  );

  const commitTurn = useCallback(
    (nextBoard: CellVal[][], mover: 1 | 2, r: number, c: number, flips: Array<[number, number]>) => {
      setBoard(nextBoard);
      setLastMove(`${r},${c}`);
      setHintCell('');
      setRecentFlips(new Set(flips.map(([fr, fc]) => `${fr},${fc}`)));

      if (isCorner(r, c) && mover === 1) {
        gameSound.comboStreakChime(5);
        gameSound.emitVfx('explosion', 1.15, '#F59E0B', isVi ? 'CHIẾM GÓC VÀNG!' : 'GOLDEN CORNER!');
      } else if (flips.length >= 4) {
        gameSound.comboStreakChime(3);
      } else {
        gameSound.coinClink();
      }

      const other: 1 | 2 = mover === 1 ? 2 : 1;
      const otherMoves = getValidMoves(nextBoard, other);
      if (otherMoves.length > 0) {
        setTurn(other);
        setNotice(
          other === 1
            ? isVi ? 'Lượt bạn · Đặt Hạt Rang Đen' : 'Your Turn · Place Dark Roast'
            : isVi ? 'AI đang tính nước Hạt Vàng...' : 'AI thinking...'
        );
        return;
      }

      const sameMoves = getValidMoves(nextBoard, mover);
      if (sameMoves.length > 0) {
        setTurn(mover);
        setNotice(
          other === 2
            ? isVi ? 'AI hết nước đi — Bạn được đi tiếp!' : 'AI has no legal moves — Your turn again!'
            : isVi ? 'Bạn tạm hết nước — AI đi tiếp!' : 'No legal moves — AI plays again!'
        );
        return;
      }

      finalizeGame(nextBoard);
    },
    [finalizeGame, isVi]
  );

  // Automatic AI turn execution
  useEffect(() => {
    if (phase !== 'playing' || turn !== 2) return;
    aiTimerRef.current = window.setTimeout(() => {
      const m = pickBestMove(board, 2, aiTier);
      if (!m) {
        if (getValidMoves(board, 1).length > 0) {
          setTurn(1);
        } else {
          finalizeGame(board);
        }
        return;
      }
      const nb = applyMove(board, m.r, m.c, 2, m.flips);
      commitTurn(nb, 2, m.r, m.c, m.flips);
    }, 520);
    return () => clearAiTimer();
  }, [phase, turn, board, aiTier, commitTurn, finalizeGame, clearAiTimer]);

  const handlePlayerTap = (r: number, c: number) => {
    if (phase !== 'playing' || turn !== 1) return;
    const flips = validMovesMap.get(`${r},${c}`);
    if (!flips) return;
    ensureLoudspeakerAudioSession(true);
    setHistory((prev) => [...prev.slice(-10), cloneBoard(board)]);
    const nb = applyMove(board, r, c, 1, flips);
    commitTurn(nb, 1, r, c, flips);
  };

  const handleUndo = () => {
    if (phase !== 'playing' || turn !== 1 || history.length === 0) return;
    clearAiTimer();
    const prevBoard = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(prevBoard);
    setRecentFlips(new Set());
    setLastMove('');
    setHintCell('');
    gameSound.tick();
  };

  const handleSmartHint = () => {
    if (phase !== 'playing' || turn !== 1) return;
    const best = pickBestMove(board, 1, 'master');
    if (best) {
      setHintCell(`${best.r},${best.c}`);
      gameSound.tick();
    }
  };

  const startNewGame = useCallback(
    (tier?: AiTier) => {
      ensureLoudspeakerAudioSession(true);
      clearAiTimer();
      if (tier) setAiTier(tier);
      setBoard(createInitialBoard());
      setHistory([]);
      setTurn(1);
      setLastMove('');
      setRecentFlips(new Set());
      setHintCell('');
      setFinalScore(0);
      setShowFx(false);
      setClaimed(false);
      setClaimError('');
      setNotice(isVi ? 'Chạm vào ô có chấm sáng để đặt Hạt Rang Đen & lật quân!' : 'Tap any highlighted cell to flip AI discs!');
      setPhase('playing');
      gameSound.dojoGong();
    },
    [clearAiTimer, isVi]
  );

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, finalScore);
      setClaimed(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Failed to claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  const qualified = finalScore >= minScoreToWin;

  return (
    <div className="w-full max-w-[520px] mx-auto flex flex-col gap-3 select-none">
      {/* Scoreboard Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0D1E16] border border-[#C6A667]/25 px-3 py-2 text-white items-center">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#3B2314] to-[#110804] border-2 border-[#C6A667]/70 inline-block shrink-0" />
          <div>
            <span className="text-[10px] text-white/60 block">{isVi ? 'Bạn (Rang Đen)' : 'You (Dark)'}</span>
            <span className="font-mono text-lg font-black text-white tabular-nums">{counts.dark}</span>
          </div>
        </div>
        <div className="text-center">
          <span className="text-[11px] font-bold text-[#FDE68A] block truncate">
            {phase === 'playing'
              ? turn === 1 ? (isVi ? 'Lượt Bạn' : 'Your Turn') : (isVi ? 'Lượt AI' : 'AI Turn')
              : AI_INFO[aiTier][isVi ? 'vi' : 'en']}
          </span>
          <span className="text-[10px] text-emerald-300/80 tabular-nums">
            {isVi ? `Góc vàng: ${counts.playerCorners}/4` : `Corners: ${counts.playerCorners}/4`}
          </span>
        </div>
        <div className="flex items-center justify-end gap-2">
          <div className="text-right">
            <span className="text-[10px] text-white/60 block">{isVi ? 'AI (Vàng)' : 'AI (Gold)'}</span>
            <span className="font-mono text-lg font-black text-[#FDE68A] tabular-nums">{counts.gold}</span>
          </div>
          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#C6A667] to-[#854D0E] border-2 border-white/70 inline-block shrink-0" />
        </div>
      </div>

      {/* 8x8 Championship Basalt Reversi Board */}
      <div className="relative rounded-2xl border border-[#C6A667]/35 bg-[#082216] p-2 sm:p-3 shadow-2xl overflow-hidden">
        <FireworksOverlay active={showFx} />

        <div className="text-center text-[11px] text-[#FDE68A]/90 font-medium mb-2 min-h-[16px]">
          {notice || (isVi ? 'Chiếm 4 góc vàng để làm chủ bàn cờ Bazan!' : 'Control the 4 Golden Corners to dominate!')}
        </div>

        <div className="grid grid-cols-8 gap-1 aspect-square w-full bg-[#04140C] p-1.5 rounded-xl border border-[#C6A667]/25">
          {board.map((row, r) =>
            row.map((val, c) => {
              const key = `${r},${c}`;
              const validFlips = validMovesMap.get(key);
              const corner = isCorner(r, c);
              const isHint = hintCell === key;
              const isLast = lastMove === key;
              const isFlipped = recentFlips.has(key);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!validFlips || phase !== 'playing'}
                  onClick={() => handlePlayerTap(r, c)}
                  className={`relative rounded-md flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                    isHint
                      ? 'bg-amber-500/35 ring-2 ring-[#FDE047]'
                      : corner
                        ? 'bg-[#14432C] border border-[#C6A667]/50'
                        : (r + c) % 2 === 0
                          ? 'bg-[#0F3824]'
                          : 'bg-[#0C2F1E]'
                  } ${validFlips ? 'hover:bg-[#1B573A] active:scale-95' : ''}`}
                >
                  {val === 1 && (
                    <span
                      className={`w-[80%] h-[80%] rounded-full bg-gradient-to-br from-[#4A2B18] via-[#241107] to-[#0C0502] border-2 ${
                        isLast ? 'border-[#FDE047]' : 'border-[#C6A667]/60'
                      } shadow-[0_3px_8px_rgba(0,0,0,0.6)] flex items-center justify-center transition-transform duration-200 ${
                        isFlipped ? 'scale-105' : ''
                      }`}
                    >
                      <span className="w-2.5 h-0.5 rounded-full bg-[#C6A667]/45 -rotate-45" />
                    </span>
                  )}
                  {val === 2 && (
                    <span
                      className={`w-[80%] h-[80%] rounded-full bg-gradient-to-br from-[#FEF3C7] via-[#D4AF37] to-[#926213] border-2 ${
                        isLast ? 'border-white' : 'border-[#FEF08A]/70'
                      } shadow-[0_3px_8px_rgba(0,0,0,0.5)] flex items-center justify-center transition-transform duration-200 ${
                        isFlipped ? 'scale-105' : ''
                      }`}
                    >
                      <span className="w-2.5 h-0.5 rounded-full bg-[#713F12]/40 -rotate-45" />
                    </span>
                  )}
                  {val === 0 && validFlips && (
                    <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#FDE047]/20 border border-[#FDE047]/70 flex items-center justify-center text-[10px] font-mono font-black text-[#FDE68A]">
                      +{validFlips.length}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR Cờ Lật Bazan (Othello)' : 'ROAR Basalt Reversi (Othello)'}
            </h4>
            <p className="mt-1.5 text-xs text-white/75 max-w-sm leading-relaxed">
              {isVi
                ? 'Đặt quân Hạt Rang Đen kẹp lật quân Hạt Vàng Champagne của AI. Chiếm trọn 4 Góc Vàng để lật ngược thế cờ!'
                : 'Flank Champagne Gold AI discs with Dark Roast beans. Capture the 4 Golden Corners to lock in victory!'}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 w-full max-w-sm">
              {(['easy', 'normal', 'master'] as AiTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setAiTier(tier)}
                  className={`p-2.5 rounded-xl border text-center cursor-pointer transition-all ${
                    aiTier === tier
                      ? 'border-[#FDE047] bg-[#00552B] text-white shadow-md'
                      : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold">{AI_INFO[tier][isVi ? 'vi' : 'en']}</div>
                  <div className="text-[10px] opacity-75">×{AI_INFO[tier].mult}</div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => startNewGame()}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu đấu trí' : 'Start Match'}
            </button>
          </div>
        )}

        {/* Match End Overlay */}
        {phase === 'ended' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${counts.dark >= counts.gold ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {counts.dark > counts.gold
                ? isVi ? 'CHIẾN THẮNG CỜ LẬT BAZAN!' : 'BASALT REVERSI VICTORY!'
                : counts.dark === counts.gold
                  ? isVi ? 'HÒA CỜ BẤT PHÂN THẮNG BẠI!' : 'DRAMATIC DRAW!'
                  : isVi ? 'AI CHIẾM ƯU THẾ VÁN NÀY!' : 'AI TAKES THIS ROUND!'}
            </h4>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {finalScore} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {isVi
                ? `Tỷ số quân: Bạn ${counts.dark} – ${counts.gold} AI · Góc vàng: ${counts.playerCorners}/4`
                : `Discs: You ${counts.dark} – ${counts.gold} AI · Corners: ${counts.playerCorners}/4`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startNewGame()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Đấu ván mới' : 'Play Again'}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => rewards.length && onDemoResult(rewards[0])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Utility Controls */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleUndo}
          disabled={phase !== 'playing' || turn !== 1 || history.length === 0}
          className="py-2.5 px-3 rounded-xl bg-[#0B1E15] hover:bg-[#133224] disabled:opacity-40 border border-[#C6A667]/25 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5 text-[#C6A667]" />
          {isVi ? 'Đi lại' : 'Undo'}
        </button>
        <button
          type="button"
          onClick={handleSmartHint}
          disabled={phase !== 'playing' || turn !== 1}
          className="py-2.5 px-3 rounded-xl bg-[#C6A667] hover:bg-[#D5B879] disabled:opacity-40 text-[#081A10] font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Lightbulb className="w-3.5 h-3.5" />
          {isVi ? 'Gợi ý nước hay' : 'Smart Hint'}
        </button>
        <button
          type="button"
          onClick={() => startNewGame()}
          className="py-2.5 px-3 rounded-xl bg-[#0B1E15] hover:bg-[#133224] border border-[#C6A667]/25 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          {isVi ? 'Ván mới' : 'Restart'}
        </button>
      </div>
    </div>
  );
};
