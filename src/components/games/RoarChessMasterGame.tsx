import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, Gift, Lightbulb, Music, Play, RotateCcw, Sparkles, Trophy, Undo2, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarChessMasterGameProps {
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

type Side = 'w' | 'b';
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
interface Piece {
  side: Side;
  type: PieceType;
  moved?: boolean;
}
type Board = (Piece | null)[][];
interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  captured?: Piece | null;
  castle?: 'kingside' | 'queenside';
  promote?: PieceType;
}

const PIECE_GLYPH: Record<Side, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_VAL: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function createInitialBoard(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { side: 'b', type: back[c] };
    b[1][c] = { side: 'b', type: 'p' };
    b[6][c] = { side: 'w', type: 'p' };
    b[7][c] = { side: 'w', type: back[c] };
  }
  return b;
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inBounds(r: number, c: number) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function pseudoMovesFor(board: Board, r: number, c: number, includeCastle = true): Move[] {
  const p = board[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const enemy: Side = p.side === 'w' ? 'b' : 'w';

  if (p.type === 'p') {
    const dir = p.side === 'w' ? -1 : 1;
    const startRow = p.side === 'w' ? 6 : 1;
    const promoRow = p.side === 'w' ? 0 : 7;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ fr: r, fc: c, tr: r + dir, tc: c, promote: r + dir === promoRow ? 'q' : undefined });
      if (r === startRow && !board[r + dir * 2][c]) {
        moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.side === enemy) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, captured: board[nr][nc], promote: nr === promoRow ? 'q' : undefined });
      }
    }
    return moves;
  }

  if (p.type === 'n') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.side !== p.side) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, captured: board[nr][nc] });
      }
    }
    return moves;
  }

  if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.side !== p.side) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, captured: board[nr][nc] });
        }
      }
    }
    if (includeCastle && !p.moved) {
      const row = p.side === 'w' ? 7 : 0;
      if (r === row && c === 4) {
        const kr = board[row][7];
        if (kr?.type === 'r' && !kr.moved && !board[row][5] && !board[row][6]) {
          moves.push({ fr: row, fc: 4, tr: row, tc: 6, castle: 'kingside' });
        }
        const qr = board[row][0];
        if (qr?.type === 'r' && !qr.moved && !board[row][1] && !board[row][2] && !board[row][3]) {
          moves.push({ fr: row, fc: 4, tr: row, tc: 2, castle: 'queenside' });
        }
      }
    }
    return moves;
  }

  const dirs: Array<[number, number]> =
    p.type === 'b'
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : p.type === 'r'
        ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
        : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];

  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const t = board[nr][nc];
      if (!t) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      } else {
        if (t.side === enemy) moves.push({ fr: r, fc: c, tr: nr, tc: nc, captured: t });
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return moves;
}

function applyMove(board: Board, m: Move): Board {
  const next = cloneBoard(board);
  const piece = next[m.fr][m.fc];
  if (!piece) return next;
  next[m.fr][m.fc] = null;
  next[m.tr][m.tc] = { ...piece, type: m.promote || piece.type, moved: true };
  if (m.castle === 'kingside') {
    const rook = next[m.fr][7];
    next[m.fr][7] = null;
    if (rook) next[m.fr][5] = { ...rook, moved: true };
  } else if (m.castle === 'queenside') {
    const rook = next[m.fr][0];
    next[m.fr][0] = null;
    if (rook) next[m.fr][3] = { ...rook, moved: true };
  }
  return next;
}

function isKingInCheck(board: Board, side: Side): boolean {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.side === side && board[r][c]?.type === 'k') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const enemy: Side = side === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.side !== enemy) continue;
      const pm = pseudoMovesFor(board, r, c, false);
      if (pm.some((m) => m.tr === kr && m.tc === kc)) return true;
    }
  }
  return false;
}

function getAllLegalMoves(board: Board, side: Side): Move[] {
  const legal: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.side !== side) continue;
      for (const m of pseudoMovesFor(board, r, c, true)) {
        if (m.castle && isKingInCheck(board, side)) continue;
        const nb = applyMove(board, m);
        if (!isKingInCheck(nb, side)) legal.push(m);
      }
    }
  }
  return legal;
}

function evaluateBoard(board: Board): number {
  let total = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - c)) * 5 + (3.5 - Math.abs(3.5 - r)) * 4;
      const val = PIECE_VAL[p.type] + (p.type !== 'k' ? centerBonus : 0);
      total += p.side === 'b' ? val : -val;
    }
  }
  return total;
}

function minimax(board: Board, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  const side: Side = maximizing ? 'b' : 'w';
  const moves = getAllLegalMoves(board, side);
  if (moves.length === 0) {
    if (isKingInCheck(board, side)) return maximizing ? -50000 - depth * 100 : 50000 + depth * 100;
    return 0;
  }
  if (depth === 0) return evaluateBoard(board);

  // Sort captures first for faster alpha-beta pruning
  moves.sort((a, b) => (b.captured ? PIECE_VAL[b.captured.type] : 0) - (a.captured ? PIECE_VAL[a.captured.type] : 0));

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = minimax(applyMove(board, m), depth - 1, alpha, beta, false);
      best = Math.max(best, val);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = minimax(applyMove(board, m), depth - 1, alpha, beta, true);
      best = Math.min(best, val);
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickBestMove(board: Board, side: Side, difficulty: 1 | 2 | 3): Move | null {
  const moves = getAllLegalMoves(board, side);
  if (moves.length === 0) return null;
  const depth = difficulty === 1 ? 1 : difficulty === 2 ? 2 : 3;
  const maximizing = side === 'b';
  let bestVal = maximizing ? -Infinity : Infinity;
  let bestMoves: Move[] = [];
  for (const m of moves) {
    const val = minimax(applyMove(board, m), depth - 1, -Infinity, Infinity, !maximizing) + (Math.random() - 0.5) * (difficulty === 1 ? 45 : 8);
    if ((maximizing && val > bestVal) || (!maximizing && val < bestVal)) {
      bestVal = val;
      bestMoves = [m];
    } else if (Math.abs(val - bestVal) < 4) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
}

export const RoarChessMasterGame: React.FC<RoarChessMasterGameProps> = ({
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
  const isVi = lang === 'vi';
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [history, setHistory] = useState<Board[]>([]);
  const [phase, setPhase] = useState<'title' | 'playing' | 'won' | 'lost' | 'draw'>('title');
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(2);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [thinking, setThinking] = useState(false);
  const [score, setScore] = useState(0);
  const [capturedByWhite, setCapturedByWhite] = useState<PieceType[]>([]);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => () => gameSound.stopGameBgm(), []);

  const whiteLegalMoves = useMemo(() => (phase === 'playing' ? getAllLegalMoves(board, 'w') : []), [board, phase]);
  const selectedMoves = useMemo(
    () => (selected ? whiteLegalMoves.filter((m) => m.fr === selected.r && m.fc === selected.c) : []),
    [selected, whiteLegalMoves]
  );
  const whiteInCheck = useMemo(() => isKingInCheck(board, 'w'), [board]);
  const blackInCheck = useMemo(() => isKingInCheck(board, 'b'), [board]);

  const startNewGame = useCallback((diff?: 1 | 2 | 3) => {
    if (diff) setDifficulty(diff);
    setBoard(createInitialBoard());
    setHistory([]);
    setSelected(null);
    setLastMove(null);
    setHintMove(null);
    setThinking(false);
    setScore(0);
    setCapturedByWhite([]);
    setShowFireworks(false);
    setClaimedReward(null);
    setPhase('playing');
    gameSound.chessMove(true);
  }, []);

  const handleSquareClick = (r: number, c: number) => {
    if (phase !== 'playing' || thinking) return;

    // Execute legal move if clicking highlighted destination
    const chosen = selectedMoves.find((m) => m.tr === r && m.tc === c);
    if (chosen) {
      const prevBoard = cloneBoard(board);
      const nextBoard = applyMove(board, chosen);
      setHistory((h) => [...h.slice(-20), prevBoard]);
      setBoard(nextBoard);
      setSelected(null);
      setHintMove(null);
      setLastMove(chosen);

      let nextScore = score + 25;
      if (chosen.captured) {
        nextScore += Math.round(PIECE_VAL[chosen.captured.type] * 0.6);
        setCapturedByWhite((prev) => [...prev, chosen.captured!.type]);
        gameSound.chessCapture();
      } else {
        gameSound.chessMove(true);
      }

      const bMoves = getAllLegalMoves(nextBoard, 'b');
      const bCheck = isKingInCheck(nextBoard, 'b');
      if (bMoves.length === 0) {
        if (bCheck) {
          const finalScore = nextScore + difficulty * 600;
          setScore(finalScore);
          setPhase('won');
          setShowFireworks(true);
          gameSound.victoryFanfare();
          onSaveProgress?.({
            currentLevel: Math.max(savedProgress?.current_level || 1, difficulty),
            maxLevel: Math.max(savedProgress?.max_level || 1, difficulty + 1),
            bestScore: Math.max(savedProgress?.best_score || 0, finalScore),
          });
        } else {
          setScore(nextScore + 200);
          setPhase('draw');
        }
        return;
      }

      if (bCheck) {
        nextScore += 80;
        gameSound.chessCheck();
      }
      setScore(nextScore);

      // AI Response
      setThinking(true);
      window.setTimeout(() => {
        const aiMove = pickBestMove(nextBoard, 'b', difficulty);
        if (!aiMove) {
          setThinking(false);
          setPhase('won');
          setShowFireworks(true);
          gameSound.victoryFanfare();
          return;
        }
        const afterAi = applyMove(nextBoard, aiMove);
        setBoard(afterAi);
        setLastMove(aiMove);
        setThinking(false);

        if (aiMove.captured) gameSound.chessCapture();
        else gameSound.chessMove(false);

        const wMoves = getAllLegalMoves(afterAi, 'w');
        const wCheck = isKingInCheck(afterAi, 'w');
        if (wMoves.length === 0) {
          if (wCheck) {
            setPhase('lost');
            gameSound.playFail();
          } else {
            setPhase('draw');
          }
        } else if (wCheck) {
          gameSound.chessCheck();
        }
      }, 360);
      return;
    }

    // Select own piece
    if (board[r][c]?.side === 'w') {
      setSelected({ r, c });
      setHintMove(null);
    } else {
      setSelected(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || thinking) return;
    setBoard(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    setLastMove(null);
    gameSound.chessMove(true);
  };

  const handleHint = () => {
    if (phase !== 'playing' || thinking) return;
    const best = pickBestMove(board, 'w', 2);
    if (best) {
      setHintMove(best);
      setSelected({ r: best.fr, c: best.fc });
      gameSound.hintChime();
    }
  };

  const handleClaim = async () => {
    if (!isSignedIn) {
      const pick = rewards[0];
      if (pick) {
        setClaimedReward(pick);
        onDemoResult(pick);
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(remainingFreeToday <= 0, score);
      if (res?.reward) {
        setClaimedReward(res.reward);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/35 bg-gradient-to-b from-[#1A130D] via-[#120D08] to-[#090604] p-3.5 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-700 text-[#1B1202] shadow-lg">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-100">
              {isVi ? 'ROAR Cờ Vua Hoàng Gia' : 'ROAR Grandmaster Coffee Chess'}
            </h3>
            <p className="text-[11px] text-amber-200/75">
              {thinking
                ? isVi
                  ? 'Đại Kiện Tướng ROAR AI đang tính nước...'
                  : 'ROAR Grandmaster AI is thinking...'
                : whiteInCheck
                  ? isVi
                    ? 'Cảnh báo: Vua Trắng đang bị Chiếu!'
                    : 'Check! Protect your White King!'
                  : blackInCheck
                    ? isVi
                      ? 'Chiếu Tướng! Vua Đen đang nguy kịch!'
                      : 'Check! Black King under attack!'
                    : isVi
                      ? 'Lượt của bạn (Quân Vàng Ngà) · Nhập thành & Phong Hậu chuẩn quốc tế'
                      : 'Your turn (Ivory Gold) · Castling & Queen Promotion enabled'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([1, 2, 3] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => startNewGame(d)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                difficulty === d
                  ? 'bg-amber-400 text-[#1B1202]'
                  : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              {d === 1 ? (isVi ? 'Tập Sự' : 'Novice') : d === 2 ? (isVi ? 'Kiện Tướng' : 'Master') : isVi ? 'Đại Sư' : 'Grandmaster'}
            </button>
          ))}
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || thinking}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/85 hover:bg-white/15 disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleHint}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
          >
            <Lightbulb className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBgmOn(gameSound.toggleGameBgm('chessmaster'))}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              bgmOn ? 'border-amber-400/60 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/70'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const n = !muted;
              setMuted(n);
              gameSound.setMuted(n);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Captured Bar & Score */}
      <div className="mb-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 overflow-hidden">
          <span className="text-white/55 whitespace-nowrap">{isVi ? 'Quân đã ăn:' : 'Captured:'}</span>
          <span className="truncate text-base leading-none text-amber-200">
            {capturedByWhite.length > 0 ? capturedByWhite.map((t) => PIECE_GLYPH.b[t]).join(' ') : '—'}
          </span>
        </div>
        <div className="font-mono font-black text-amber-300 tabular-nums whitespace-nowrap">
          {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
        </div>
      </div>

      {/* Sculpted Walnut & Champagne Maple 8x8 Chessboard */}
      <div className="relative mx-auto max-w-[490px] rounded-2xl border-4 border-[#6B4423] bg-[#3E2411] p-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
        <div className="grid grid-cols-8 overflow-hidden rounded-lg border border-[#C6A667]/40">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isLight = (r + c) % 2 === 0;
              const isSel = selected?.r === r && selected?.c === c;
              const isLegal = selectedMoves.some((m) => m.tr === r && m.tc === c);
              const isLast = (lastMove?.fr === r && lastMove?.fc === c) || (lastMove?.tr === r && lastMove?.tc === c);
              const isHint = (hintMove?.fr === r && hintMove?.fc === c) || (hintMove?.tr === r && hintMove?.tc === c);
              const isCheckedKing =
                piece?.type === 'k' && ((piece.side === 'w' && whiteInCheck) || (piece.side === 'b' && blackInCheck));

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={`relative flex aspect-square items-center justify-center transition ${
                    isLight ? 'bg-[#E9D7B8]' : 'bg-[#6F472B]'
                  } ${isSel ? 'ring-2 ring-inset ring-amber-300 bg-amber-300/45' : ''} ${
                    isLast ? 'after:pointer-events-none after:absolute after:inset-0 after:bg-amber-400/25' : ''
                  } ${isHint ? 'ring-2 ring-inset ring-emerald-400' : ''} ${
                    isCheckedKing ? 'bg-rose-600/80' : ''
                  }`}
                >
                  {/* Rank/file coordinates */}
                  {c === 0 && (
                    <span className={`pointer-events-none absolute top-0.5 left-1 text-[8px] font-bold ${isLight ? 'text-[#6F472B]/70' : 'text-[#E9D7B8]/70'}`}>
                      {8 - r}
                    </span>
                  )}
                  {r === 7 && (
                    <span className={`pointer-events-none absolute bottom-0.5 right-1 text-[8px] font-bold ${isLight ? 'text-[#6F472B]/70' : 'text-[#E9D7B8]/70'}`}>
                      {'abcdefgh'[c]}
                    </span>
                  )}

                  {/* Legal destination dot or capture ring */}
                  {isLegal && !piece && (
                    <span className="h-3 w-3 rounded-full bg-emerald-500/80 shadow-[0_0_8px_rgba(16,185,129,0.85)]" />
                  )}
                  {isLegal && piece && (
                    <span className="pointer-events-none absolute inset-1 rounded-full border-2 border-rose-500/90" />
                  )}

                  {piece && (
                    <span
                      className={`select-none text-2xl sm:text-4xl leading-none transition-transform ${
                        isSel ? 'scale-110 -translate-y-0.5' : ''
                      } ${
                        piece.side === 'w'
                          ? 'text-[#FFFDF5] drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]'
                          : 'text-[#140E0A] drop-shadow-[0_1px_1px_rgba(255,235,190,0.4)]'
                      }`}
                    >
                      {PIECE_GLYPH[piece.side][piece.type]}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-black/78 p-5 text-center backdrop-blur-sm">
            <Crown className="mb-3 h-12 w-12 text-amber-300" />
            <h4 className="text-2xl font-black text-white">{isVi ? 'ROAR Cờ Vua Hoàng Gia' : 'ROAR Grandmaster Chess'}</h4>
            <p className="mt-2 max-w-xs text-xs text-amber-100/80 leading-relaxed">
              {isVi
                ? 'Đấu trí 3 cấp độ AI Minimax trên bàn gỗ óc chó hoàng gia. Hỗ trợ Nhập thành, Phong Hậu, Gợi Ý & Đi Lại!'
                : 'Challenge 3 AI Minimax strength tiers on a walnut & maple royal board. Full castling, promotion, hints & undo!'}
            </p>
            <button
              type="button"
              onClick={() => startNewGame()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-3 text-sm font-black text-[#1B1202] shadow-lg transition hover:brightness-105 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? 'Khai Cuộc Ngay' : 'Start Match'}
            </button>
          </div>
        )}

        {/* Result Modal */}
        {(phase === 'won' || phase === 'lost' || phase === 'draw') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-black/82 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-amber-400/45 bg-[#1B130B] p-5 text-center shadow-2xl">
              <Trophy className="mx-auto h-10 w-10 text-amber-300" />
              <h4 className="mt-2 text-xl font-black text-white">
                {phase === 'won'
                  ? isVi
                    ? 'Chiếu Bí Tuyệt Đẹp!'
                    : 'Checkmate Victory!'
                  : phase === 'draw'
                    ? isVi
                      ? 'Ván Cờ Hòa!'
                      : 'Stalemate Draw!'
                    : isVi
                      ? 'Vua Trắng Đã Thất Thủ!'
                      : 'Checkmated!'}
              </h4>
              <p className="mt-1 text-xs text-white/75">
                {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
              </p>
              {claimedReward && (
                <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  <Sparkles className="mx-auto mb-1 h-4 w-4 text-amber-300" />
                  <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {!claimedReward && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={handleClaim}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2.5 text-xs font-black text-[#1B1202]"
                  >
                    <Gift className="h-4 w-4" />
                    {isSignedIn
                      ? remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà Miễn Phí (${remainingFreeToday})`
                          : `Claim Free (${remainingFreeToday})`
                        : isVi
                          ? `Đổi ${config?.extra_play_cost_points || 15}đ nhận quà`
                          : `Spend ${config?.extra_play_cost_points || 15} pts`
                      : isVi
                        ? 'Mở Quà Demo'
                        : 'Open Demo Reward'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startNewGame()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isVi ? 'Đánh Ván Mới' : 'New Match'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isSignedIn && (
        <div className="mt-2.5 text-center">
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-amber-300 hover:underline">
            {isVi ? 'Đăng nhập để lưu hạng Đại Kiện Tướng & nhận quà' : 'Sign in to save Grandmaster rank & claim rewards'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarChessMasterGame;
