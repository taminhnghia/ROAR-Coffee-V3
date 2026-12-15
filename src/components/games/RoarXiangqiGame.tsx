import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, Gift, Play, RotateCcw, Sparkles, Trophy, Undo2, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarXiangqiGameProps {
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

type Side = 'r' | 'b'; // Red (Player, bottom rows 5-9) vs Black (AI, top rows 0-4)
type PType = 'k' | 'a' | 'e' | 'h' | 'r' | 'c' | 'p';

interface XPiece {
  side: Side;
  type: PType;
}

type XBoard = (XPiece | null)[][];

interface XMove {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  captured?: XPiece | null;
}

const CHAR_LABEL: Record<Side, Record<PType, { han: string; vi: string }>> = {
  r: {
    k: { han: '帥', vi: 'Soái' },
    a: { han: '仕', vi: 'Sĩ' },
    e: { han: '相', vi: 'Tượng' },
    h: { han: '傌', vi: 'Mã' },
    r: { han: '俥', vi: 'Xe' },
    c: { han: '炮', vi: 'Pháo' },
    p: { han: '兵', vi: 'Binh' },
  },
  b: {
    k: { han: '將', vi: 'Tướng' },
    a: { han: '士', vi: 'Sĩ' },
    e: { han: '象', vi: 'Tượng' },
    h: { han: '馬', vi: 'Mã' },
    r: { han: '車', vi: 'Xe' },
    c: { han: '砲', vi: 'Pháo' },
    p: { han: '卒', vi: 'Tốt' },
  },
};

const VAL: Record<PType, number> = { k: 20000, r: 900, c: 460, h: 420, e: 220, a: 210, p: 130 };

function createXiangqiBoard(): XBoard {
  const b: XBoard = Array.from({ length: 10 }, () => Array<XPiece | null>(9).fill(null));
  const back: PType[] = ['r', 'h', 'e', 'a', 'k', 'a', 'e', 'h', 'r'];
  for (let c = 0; c < 9; c++) {
    b[0][c] = { side: 'b', type: back[c] };
    b[9][c] = { side: 'r', type: back[c] };
  }
  b[2][1] = { side: 'b', type: 'c' };
  b[2][7] = { side: 'b', type: 'c' };
  b[7][1] = { side: 'r', type: 'c' };
  b[7][7] = { side: 'r', type: 'c' };
  for (const c of [0, 2, 4, 6, 8]) {
    b[3][c] = { side: 'b', type: 'p' };
    b[6][c] = { side: 'r', type: 'p' };
  }
  return b;
}

function cloneX(b: XBoard): XBoard {
  return b.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inGrid(r: number, c: number) {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function inPalace(side: Side, r: number, c: number) {
  if (c < 3 || c > 5) return false;
  return side === 'r' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

function applyXMove(board: XBoard, m: XMove): XBoard {
  const nb = cloneX(board);
  nb[m.tr][m.tc] = nb[m.fr][m.fc];
  nb[m.fr][m.fc] = null;
  return nb;
}

function kingsFacing(board: XBoard): boolean {
  let rk: [number, number] | null = null;
  let bk: [number, number] | null = null;
  for (let r = 0; r < 10; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p?.type === 'k') {
        if (p.side === 'r') rk = [r, c];
        else bk = [r, c];
      }
    }
  }
  if (!rk || !bk || rk[1] !== bk[1]) return false;
  const col = rk[1];
  for (let r = bk[0] + 1; r < rk[0]; r++) {
    if (board[r][col]) return false;
  }
  return true;
}

function pseudoMovesFor(board: XBoard, r: number, c: number): XMove[] {
  const p = board[r][c];
  if (!p) return [];
  const moves: XMove[] = [];
  const pushIfValid = (tr: number, tc: number) => {
    if (!inGrid(tr, tc)) return;
    const target = board[tr][tc];
    if (!target || target.side !== p.side) {
      moves.push({ fr: r, fc: c, tr, tc, captured: target });
    }
  };

  if (p.type === 'k') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(p.side, nr, nc)) pushIfValid(nr, nc);
    }
  } else if (p.type === 'a') {
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(p.side, nr, nc)) pushIfValid(nr, nc);
    }
  } else if (p.type === 'e') {
    for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
      const nr = r + dr;
      const nc = c + dc;
      const er = r + dr / 2;
      const ec = c + dc / 2;
      const ownSide = p.side === 'r' ? nr >= 5 : nr <= 4;
      if (inGrid(nr, nc) && ownSide && !board[er][ec]) pushIfValid(nr, nc);
    }
  } else if (p.type === 'h') {
    const legs: Array<[number, number, number, number]> = [
      [-1, 0, -2, -1], [-1, 0, -2, 1],
      [1, 0, 2, -1], [1, 0, 2, 1],
      [0, -1, -1, -2], [0, -1, 1, -2],
      [0, 1, -1, 2], [0, 1, 1, 2],
    ];
    for (const [lr, lc, dr, dc] of legs) {
      const br = r + lr;
      const bc = c + lc;
      const nr = r + dr;
      const nc = c + dc;
      if (inGrid(br, bc) && !board[br][bc]) pushIfValid(nr, nc);
    }
  } else if (p.type === 'r') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr;
      let nc = c + dc;
      while (inGrid(nr, nc)) {
        const t = board[nr][nc];
        if (!t) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (t.side !== p.side) moves.push({ fr: r, fc: c, tr: nr, tc: nc, captured: t });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (p.type === 'c') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inGrid(nr, nc)) {
        const t = board[nr][nc];
        if (!jumped) {
          if (!t) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          else jumped = true;
        } else if (t) {
          if (t.side !== p.side) moves.push({ fr: r, fc: c, tr: nr, tc: nc, captured: t });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (p.type === 'p') {
    const forward = p.side === 'r' ? -1 : 1;
    pushIfValid(r + forward, c);
    const crossedRiver = p.side === 'r' ? r <= 4 : r >= 5;
    if (crossedRiver) {
      pushIfValid(r, c - 1);
      pushIfValid(r, c + 1);
    }
  }
  return moves;
}

function isInCheck(board: XBoard, side: Side): boolean {
  if (kingsFacing(board)) return true;
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 10; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p?.side === side && p.type === 'k') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const enemy: Side = side === 'r' ? 'b' : 'r';
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c]?.side === enemy) {
        if (pseudoMovesFor(board, r, c).some((m) => m.tr === kr && m.tc === kc)) {
          return true;
        }
      }
    }
  }
  return false;
}

function legalMovesForSide(board: XBoard, side: Side): XMove[] {
  const all: XMove[] = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c]?.side === side) {
        for (const m of pseudoMovesFor(board, r, c)) {
          const nb = applyXMove(board, m);
          if (!isInCheck(nb, side)) all.push(m);
        }
      }
    }
  }
  return all;
}

function evaluateBoard(board: XBoard): number {
  let score = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      let v = VAL[p.type];
      if (p.type === 'p') {
        const crossed = p.side === 'r' ? r <= 4 : r >= 5;
        if (crossed) v += 95;
      }
      if (c >= 3 && c <= 5) v += 14;
      score += p.side === 'b' ? v : -v;
    }
  }
  return score;
}

function pickAiMove(board: XBoard, depth: number): XMove | null {
  const moves = legalMovesForSide(board, 'b');
  if (moves.length === 0) return null;
  // Sort captures first for alpha-beta pruning speed
  moves.sort((a, b) => (b.captured ? VAL[b.captured.type] : 0) - (a.captured ? VAL[a.captured.type] : 0));

  const minimax = (b: XBoard, d: number, alpha: number, beta: number, maximizing: boolean): number => {
    if (d === 0) return evaluateBoard(b);
    const side: Side = maximizing ? 'b' : 'r';
    const ms = legalMovesForSide(b, side);
    if (ms.length === 0) return maximizing ? -18000 - d : 18000 + d;
    if (maximizing) {
      let best = -Infinity;
      for (const m of ms.slice(0, 26)) {
        const val = minimax(applyXMove(b, m), d - 1, alpha, beta, false);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of ms.slice(0, 26)) {
        const val = minimax(applyXMove(b, m), d - 1, alpha, beta, true);
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  };

  let bestMove = moves[0];
  let bestVal = -Infinity;
  for (const m of moves) {
    const val = minimax(applyXMove(board, m), Math.max(0, depth - 1), -Infinity, Infinity, false) + Math.random() * 8;
    if (val > bestVal) {
      bestVal = val;
      bestMove = m;
    }
  }
  return bestMove;
}

export const RoarXiangqiGame: React.FC<RoarXiangqiGameProps> = ({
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
  const [board, setBoard] = useState<XBoard>(() => createXiangqiBoard());
  const [history, setHistory] = useState<XBoard[]>([]);
  const [turn, setTurn] = useState<Side>('r');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<XMove | null>(null);
  const [difficulty, setDifficulty] = useState<1 | 2>(2);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(savedProgress?.best_score || 0);
  const [muted, setMuted] = useState<boolean>(gameSound.muted);
  const [claiming, setClaiming] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);

  const playerMoves = useMemo(() => (phase === 'playing' && turn === 'r' ? legalMovesForSide(board, 'r') : []), [board, phase, turn]);
  const selectedMoves = useMemo(
    () => (selected ? playerMoves.filter((m) => m.fr === selected[0] && m.fc === selected[1]) : []),
    [playerMoves, selected]
  );
  const redInCheck = useMemo(() => phase === 'playing' && isInCheck(board, 'r'), [board, phase]);
  const blackInCheck = useMemo(() => phase === 'playing' && isInCheck(board, 'b'), [board, phase]);

  const startNewGame = useCallback(() => {
    setBoard(createXiangqiBoard());
    setHistory([]);
    setTurn('r');
    setSelected(null);
    setLastMove(null);
    setScore(0);
    setClaimedReward(null);
    setShowFireworks(false);
    setPhase('playing');
    gameSound.playClick();
  }, []);

  // AI Turn
  useEffect(() => {
    if (phase !== 'playing' || turn !== 'b') return;
    const timer = window.setTimeout(() => {
      const aiMove = pickAiMove(board, difficulty);
      if (!aiMove) {
        const winPts = difficulty === 2 ? 780 + score : 580 + score;
        setScore(winPts);
        const nb = Math.max(bestScore, winPts);
        setBestScore(nb);
        onSaveProgress?.({ currentLevel: 1, maxLevel: 1, bestScore: nb });
        setPhase('won');
        setShowFireworks(true);
        gameSound.victoryFanfare();
        return;
      }
      const nextB = applyXMove(board, aiMove);
      setBoard(nextB);
      setLastMove(aiMove);
      if (aiMove.captured) gameSound.blockSnap();
      else gameSound.tick();

      const nextRedMoves = legalMovesForSide(nextB, 'r');
      if (nextRedMoves.length === 0) {
        const losePts = Math.max(150, score);
        setScore(losePts);
        setPhase('lost');
        gameSound.gameOver();
        return;
      }
      setTurn('r');
    }, 520);
    return () => window.clearTimeout(timer);
  }, [phase, turn, board, difficulty, score, bestScore, onSaveProgress]);

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'playing' || turn !== 'r') return;
    const targetMove = selectedMoves.find((m) => m.tr === r && m.tc === c);
    if (targetMove) {
      const nextB = applyXMove(board, targetMove);
      setHistory((prev) => [...prev.slice(-14), board]);
      setBoard(nextB);
      setLastMove(targetMove);
      setSelected(null);
      const gain = targetMove.captured ? Math.round(VAL[targetMove.captured.type] / 6) : 12;
      const nextScore = score + gain;
      setScore(nextScore);
      if (targetMove.captured) gameSound.blockSnap();
      else gameSound.tick();

      const enemyMoves = legalMovesForSide(nextB, 'b');
      if (enemyMoves.length === 0) {
        const winTotal = nextScore + (difficulty === 2 ? 600 : 420);
        setScore(winTotal);
        const nb = Math.max(bestScore, winTotal);
        setBestScore(nb);
        onSaveProgress?.({ currentLevel: 1, maxLevel: 1, bestScore: nb });
        setPhase('won');
        setShowFireworks(true);
        gameSound.victoryFanfare();
        return;
      }
      setTurn('b');
      return;
    }

    const p = board[r][c];
    if (p && p.side === 'r') {
      setSelected([r, c]);
      gameSound.tick();
    } else {
      setSelected(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || turn !== 'r' || phase !== 'playing') return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(prev);
    setSelected(null);
    setLastMove(null);
    gameSound.tick();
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
      const res = await onPlayReal(remainingFreeToday <= 0, Math.max(300, score));
      if (res?.reward) setClaimedReward(res.reward);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/35 bg-gradient-to-b from-[#2A1A0E] via-[#1E130A] to-[#140D07] p-3 sm:p-4 text-white shadow-xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Crown className="h-4 w-4 text-[#C6A667]" />
          <span className="font-bold">{isVi ? 'ROAR Cờ Tướng Hoàng Kim' : 'ROAR Imperial Xiangqi'}</span>
          <span className="text-white/50">·</span>
          <span className="font-mono tabular-nums text-[#C6A667]">{score.toLocaleString()} {isVi ? 'đ' : 'pts'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg border border-white/15 bg-black/30 p-0.5 text-[11px]">
            {([1, 2] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficulty(lvl)}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  difficulty === lvl ? 'bg-[#C6A667] text-[#1A1208]' : 'text-white/70'
                }`}
              >
                {lvl === 1 ? (isVi ? 'Kỳ Thủ' : 'Club') : isVi ? 'Đại Sư' : 'Master'}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={history.length === 0 || turn !== 'r'}
            onClick={handleUndo}
            title={isVi ? 'Đi lại' : 'Undo'}
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/85 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              gameSound.muted = next;
              setMuted(next);
            }}
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/85 cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={startNewGame}
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/85 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Turn / Check Status Line */}
      <div className="mb-2 flex items-center justify-between text-[11px] px-1">
        <span className={turn === 'r' ? 'text-amber-300 font-bold' : 'text-white/65'}>
          {phase === 'playing'
            ? turn === 'r'
              ? isVi
                ? 'Lượt Quân Đỏ (Bạn)'
                : 'Red Turn (You)'
              : isVi
                ? 'Quân Đen AI đang suy nghĩ...'
                : 'Black AI thinking...'
            : isVi
              ? 'Bàn gỗ đàn hương 9×10 chuẩn quốc tế'
              : 'Classic 9×10 Sandalwood Xiangqi Board'}
        </span>
        {(redInCheck || blackInCheck) && (
          <span className="font-black text-red-400">
            {redInCheck ? (isVi ? 'CHIẾU TƯỚNG ĐỎ!' : 'RED IN CHECK!') : isVi ? 'CHIẾU TƯỚNG ĐEN!' : 'BLACK IN CHECK!'}
          </span>
        )}
      </div>

      {/* 9x10 Xiangqi Board Container */}
      <div className="relative mx-auto w-full max-w-[420px] aspect-[9/10] rounded-xl border-2 border-[#8D6439] bg-gradient-to-b from-[#E5C68E] via-[#DCB778] to-[#CFA462] p-2 sm:p-3 shadow-inner select-none">
        {/* SVG Traditional Grid & River */}
        <svg viewBox="0 0 800 900" className="absolute inset-3 w-[calc(100%-24px)] h-[calc(100%-24px)] pointer-events-none">
          {/* Outer frame */}
          <rect x="0" y="0" width="800" height="900" fill="none" stroke="#5C3A1B" strokeWidth="5" />
          {/* Horizontal lines */}
          {Array.from({ length: 10 }).map((_, r) => (
            <line key={`h-${r}`} x1="0" y1={r * 100} x2="800" y2={r * 100} stroke="#5C3A1B" strokeWidth="2.5" />
          ))}
          {/* Vertical lines split at river */}
          {Array.from({ length: 9 }).map((_, c) =>
            c === 0 || c === 8 ? (
              <line key={`v-${c}`} x1={c * 100} y1="0" x2={c * 100} y2="900" stroke="#5C3A1B" strokeWidth="2.5" />
            ) : (
              <g key={`v-${c}`}>
                <line x1={c * 100} y1="0" x2={c * 100} y2="400" stroke="#5C3A1B" strokeWidth="2.5" />
                <line x1={c * 100} y1="500" x2={c * 100} y2="900" stroke="#5C3A1B" strokeWidth="2.5" />
              </g>
            )
          )}
          {/* Nine-Palace Diagonals */}
          <line x1="300" y1="0" x2="500" y2="200" stroke="#5C3A1B" strokeWidth="2.5" />
          <line x1="500" y1="0" x2="300" y2="200" stroke="#5C3A1B" strokeWidth="2.5" />
          <line x1="300" y1="700" x2="500" y2="900" stroke="#5C3A1B" strokeWidth="2.5" />
          <line x1="500" y1="700" x2="300" y2="900" stroke="#5C3A1B" strokeWidth="2.5" />
          {/* Sở Hà - Hán Giới */}
          <text x="190" y="464" fontSize="34" fontWeight="700" fill="#6D441E" opacity="0.62" textAnchor="middle">
            楚 河
          </text>
          <text x="610" y="464" fontSize="34" fontWeight="700" fill="#6D441E" opacity="0.62" textAnchor="middle">
            漢 界
          </text>
        </svg>

        {/* 9x10 Interactive Intersections */}
        <div className="relative z-10 grid grid-cols-9 grid-rows-10 w-full h-full">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isTarget = selectedMoves.some((m) => m.tr === r && m.tc === c);
              const isLast = (lastMove?.fr === r && lastMove?.fc === c) || (lastMove?.tr === r && lastMove?.tc === c);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  className="relative flex items-center justify-center cursor-pointer focus:outline-none"
                >
                  {isLast && (
                    <span className="absolute inset-1 rounded-full border-2 border-amber-500/70 pointer-events-none" />
                  )}
                  {isTarget && !piece && (
                    <span className="w-3 h-3 rounded-full bg-[#00552B]/80 ring-2 ring-white/80" />
                  )}
                  {piece && (
                    <span
                      className={`relative w-[88%] h-[88%] rounded-full border-2 shadow-md flex flex-col items-center justify-center transition-transform ${
                        piece.side === 'r'
                          ? 'bg-[#FDF4E1] border-[#B91C1C] text-[#B91C1C]'
                          : 'bg-[#F5EFE2] border-[#1F2937] text-[#111827]'
                      } ${isSel ? 'scale-110 ring-2 ring-[#00552B]' : ''} ${
                        isTarget ? 'ring-2 ring-red-500 animate-pulse' : ''
                      }`}
                    >
                      <span className="text-sm sm:text-base font-black leading-none">
                        {CHAR_LABEL[piece.side][piece.type].han}
                      </span>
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
            <Crown className="mb-3 h-12 w-12 text-[#C6A667]" />
            <h4 className="text-2xl font-black text-white">
              {isVi ? 'ROAR Cờ Tướng Hoàng Kim' : 'ROAR Imperial Xiangqi'}
            </h4>
            <p className="mt-2 max-w-xs text-xs text-amber-100/85 leading-relaxed">
              {isVi
                ? 'Đấu trí Cờ Tướng chuẩn luật Việt Nam: Mã cản chân, Pháo ăn qua ngòi, chống lộ mặt Tướng cùng AI 2 cấp độ!'
                : 'Authentic 9×10 Xiangqi with Horse leg blocking, Cannon screen captures & 2-tier Minimax AI!'}
            </p>
            <button
              type="button"
              onClick={startNewGame}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#C6A667] px-6 py-3 text-sm font-black text-[#1B1202] shadow-lg hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? 'Bắt Đầu Ván Cờ' : 'Start Match'}
            </button>
          </div>
        )}

        {/* Result Modal */}
        {(phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-black/82 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-[#C6A667]/45 bg-[#1B130B] p-5 text-center shadow-2xl">
              <Trophy className="mx-auto h-10 w-10 text-[#C6A667]" />
              <h4 className="mt-2 text-xl font-black text-white">
                {phase === 'won' ? (isVi ? 'Chiếu Bí Tướng Đen!' : 'Checkmate Victory!') : isVi ? 'Quân Đỏ Đã Thất Thủ!' : 'Checkmated!'}
              </h4>
              <p className="mt-1 text-xs font-mono text-amber-200">{score.toLocaleString()} {isVi ? 'điểm' : 'pts'}</p>
              {claimedReward && (
                <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  <Sparkles className="mx-auto mb-1 h-4 w-4 text-[#C6A667]" />
                  <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {!claimedReward && (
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
                  onClick={startNewGame}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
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
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-[#C6A667] hover:underline cursor-pointer">
            {isVi ? 'Đăng nhập để lưu kỳ tích & nhận quà ROAR' : 'Sign in to save your rank & claim rewards'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarXiangqiGame;
