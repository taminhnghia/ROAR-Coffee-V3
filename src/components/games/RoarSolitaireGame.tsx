import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Gift, Lightbulb, Music, Play, RotateCcw, Sparkles, Trophy, Undo2, Volume2, VolumeX, Wand2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarSolitaireGameProps {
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

type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';
interface Card {
  id: string;
  suit: Suit;
  rank: number; // 1 (A) .. 13 (K)
  faceUp: boolean;
}

interface BoardSnapshot {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  score: number;
  moves: number;
}

const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
const SUIT_SYMBOL: Record<Suit, string> = { spades: '♠', hearts: '♥', clubs: '♣', diamonds: '♦' };
const IS_RED = (s: Suit) => s === 'hearts' || s === 'diamonds';
const RANK_LABEL = (r: number) => (r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r));
const COURT_MASCOT = (suit: Suit, rank: number): string | null => {
  if (rank === 13) return suit === 'spades' || suit === 'clubs' ? '🐉' : '🦁';
  if (rank === 12) return suit === 'hearts' || suit === 'diamonds' ? '🐆' : '🦉';
  if (rank === 11) return suit === 'spades' || suit === 'hearts' ? '🐯' : '🐺';
  if (rank === 1) return suit === 'spades' ? '🦅' : suit === 'hearts' ? '🦊' : null;
  return null;
};

function dealSolitaire(): BoardSnapshot {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tableau: Card[][] = Array.from({ length: 7 }, () => []);
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const c = deck.pop()!;
      c.faceUp = row === col;
      tableau[col].push(c);
    }
  }
  return {
    stock: deck,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    score: 0,
    moves: 0,
  };
}

function cloneSnap(s: BoardSnapshot): BoardSnapshot {
  return {
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    foundations: s.foundations.map((f) => f.map((c) => ({ ...c }))),
    tableau: s.tableau.map((t) => t.map((c) => ({ ...c }))),
    score: s.score,
    moves: s.moves,
  };
}

function canPlaceOnFoundation(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 1;
  const top = pile[pile.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

function canPlaceOnTableau(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 13;
  const top = pile[pile.length - 1];
  if (!top.faceUp) return false;
  return IS_RED(card.suit) !== IS_RED(top.suit) && card.rank === top.rank - 1;
}

export const RoarSolitaireGame: React.FC<RoarSolitaireGameProps> = ({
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
  const [board, setBoard] = useState<BoardSnapshot>(() => dealSolitaire());
  const [history, setHistory] = useState<BoardSnapshot[]>([]);
  const [phase, setPhase] = useState<'title' | 'playing' | 'won'>('title');
  const [selected, setSelected] = useState<{ source: 'waste' | 'tableau'; col?: number; idx?: number } | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [bestScore, setBestScore] = useState(() => savedProgress?.best_score || 0);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    return () => gameSound.stopGameBgm();
  }, []);

  const totalFoundation = useMemo(
    () => board.foundations.reduce((acc, f) => acc + f.length, 0),
    [board.foundations]
  );

  const canAutoComplete = useMemo(() => {
    if (phase !== 'playing' || board.stock.length > 0 || board.waste.length > 0) return false;
    return board.tableau.every((col) => col.every((c) => c.faceUp));
  }, [board.stock.length, board.tableau, board.waste.length, phase]);

  const startNewGame = useCallback(() => {
    setBoard(dealSolitaire());
    setHistory([]);
    setSelected(null);
    setHintCardId(null);
    setSeconds(0);
    setShowFireworks(false);
    setClaimedReward(null);
    setPhase('playing');
    gameSound.cardDeal();
  }, []);

  const commit = useCallback(
    (next: BoardSnapshot, soundKind: 'deal' | 'snap' | 'foundation' = 'snap', rank = 1) => {
      setHistory((h) => [...h.slice(-24), cloneSnap(board)]);
      setBoard(next);
      setSelected(null);
      setHintCardId(null);
      if (soundKind === 'deal') gameSound.cardDeal();
      else gameSound.cardSnap(soundKind === 'foundation', rank);

      const foundationTotal = next.foundations.reduce((acc, f) => acc + f.length, 0);
      if (foundationTotal === 52) {
        const timeBonus = Math.max(0, 600 - seconds * 2);
        const finalScore = next.score + timeBonus + 500;
        next.score = finalScore;
        setBoard({ ...next });
        setPhase('won');
        setShowFireworks(true);
        gameSound.victoryFanfare();
        const nb = Math.max(bestScore, finalScore);
        setBestScore(nb);
        onSaveProgress?.({
          currentLevel: (savedProgress?.current_level || 1) + 1,
          maxLevel: Math.max(savedProgress?.max_level || 1, (savedProgress?.current_level || 1) + 1),
          bestScore: nb,
        });
      }
    },
    [bestScore, board, onSaveProgress, savedProgress?.current_level, savedProgress?.max_level, seconds]
  );

  const drawStock = () => {
    if (phase !== 'playing') return;
    const next = cloneSnap(board);
    if (next.stock.length > 0) {
      const card = next.stock.pop()!;
      card.faceUp = true;
      next.waste.push(card);
      next.moves += 1;
      commit(next, 'deal');
    } else if (next.waste.length > 0) {
      next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
      next.waste = [];
      next.moves += 1;
      commit(next, 'deal');
    }
  };

  const tryAutoMoveCard = (source: 'waste' | 'tableau', colIdx?: number, cardIdx?: number): boolean => {
    const next = cloneSnap(board);
    if (source === 'waste') {
      if (next.waste.length === 0) return false;
      const card = next.waste[next.waste.length - 1];
      // 1. Try foundation
      for (let f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(card, next.foundations[f])) {
          next.waste.pop();
          next.foundations[f].push(card);
          next.score += 100;
          next.moves += 1;
          commit(next, 'foundation', card.rank);
          return true;
        }
      }
      // 2. Try tableau
      for (let c = 0; c < 7; c++) {
        if (canPlaceOnTableau(card, next.tableau[c])) {
          next.waste.pop();
          next.tableau[c].push(card);
          next.score += 35;
          next.moves += 1;
          commit(next, 'snap');
          return true;
        }
      }
      return false;
    }

    if (colIdx === undefined || cardIdx === undefined) return false;
    const col = next.tableau[colIdx];
    const movingStack = col.slice(cardIdx);
    if (movingStack.length === 0 || !movingStack[0].faceUp) return false;

    // Single top card -> try foundation first
    if (movingStack.length === 1) {
      for (let f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(movingStack[0], next.foundations[f])) {
          col.pop();
          if (col.length > 0 && !col[col.length - 1].faceUp) {
            col[col.length - 1].faceUp = true;
            next.score += 40;
          }
          next.foundations[f].push(movingStack[0]);
          next.score += 100;
          next.moves += 1;
          commit(next, 'foundation', movingStack[0].rank);
          return true;
        }
      }
    }

    // Try tableau columns
    for (let c = 0; c < 7; c++) {
      if (c === colIdx) continue;
      if (canPlaceOnTableau(movingStack[0], next.tableau[c])) {
        next.tableau[colIdx] = col.slice(0, cardIdx);
        if (next.tableau[colIdx].length > 0 && !next.tableau[colIdx][next.tableau[colIdx].length - 1].faceUp) {
          next.tableau[colIdx][next.tableau[colIdx].length - 1].faceUp = true;
          next.score += 40;
        }
        next.tableau[c].push(...movingStack);
        next.score += 25;
        next.moves += 1;
        commit(next, 'snap');
        return true;
      }
    }
    return false;
  };

  const handleCardClick = (source: 'waste' | 'tableau', colIdx?: number, cardIdx?: number) => {
    if (phase !== 'playing') return;

    // If something is selected and user clicks a target tableau column, try placing selected onto that column
    if (selected && source === 'tableau' && colIdx !== undefined) {
      const isSame = selected.source === 'tableau' && selected.col === colIdx && selected.idx === cardIdx;
      if (isSame) {
        // Second click on same card => smart auto-move!
        tryAutoMoveCard('tableau', colIdx, cardIdx);
        return;
      }
      const next = cloneSnap(board);
      const moving =
        selected.source === 'waste'
          ? next.waste.length > 0
            ? [next.waste[next.waste.length - 1]]
            : []
          : selected.col !== undefined && selected.idx !== undefined
            ? next.tableau[selected.col].slice(selected.idx)
            : [];
      if (moving.length > 0 && canPlaceOnTableau(moving[0], next.tableau[colIdx])) {
        if (selected.source === 'waste') {
          next.waste.pop();
        } else if (selected.col !== undefined && selected.idx !== undefined) {
          next.tableau[selected.col] = next.tableau[selected.col].slice(0, selected.idx);
          const rem = next.tableau[selected.col];
          if (rem.length > 0 && !rem[rem.length - 1].faceUp) {
            rem[rem.length - 1].faceUp = true;
            next.score += 40;
          }
        }
        next.tableau[colIdx].push(...moving);
        next.score += 30;
        next.moves += 1;
        commit(next, 'snap');
        return;
      }
    }

    // Smart 1-click auto-move first for super fluid play; fallback to selecting
    if (!tryAutoMoveCard(source, colIdx, cardIdx)) {
      if (source === 'waste' && board.waste.length > 0) {
        setSelected({ source: 'waste' });
      } else if (source === 'tableau' && colIdx !== undefined && cardIdx !== undefined && board.tableau[colIdx][cardIdx]?.faceUp) {
        setSelected({ source: 'tableau', col: colIdx, idx: cardIdx });
      }
    }
  };

  const handleFoundationClick = (fIdx: number) => {
    if (!selected || phase !== 'playing') return;
    const next = cloneSnap(board);
    let card: Card | undefined;
    if (selected.source === 'waste') {
      card = next.waste[next.waste.length - 1];
    } else if (selected.col !== undefined && selected.idx !== undefined) {
      const col = next.tableau[selected.col];
      if (selected.idx === col.length - 1) card = col[col.length - 1];
    }
    if (card && canPlaceOnFoundation(card, next.foundations[fIdx])) {
      if (selected.source === 'waste') {
        next.waste.pop();
      } else if (selected.col !== undefined) {
        next.tableau[selected.col].pop();
        const rem = next.tableau[selected.col];
        if (rem.length > 0 && !rem[rem.length - 1].faceUp) {
          rem[rem.length - 1].faceUp = true;
          next.score += 40;
        }
      }
      next.foundations[fIdx].push(card);
      next.score += 100;
      next.moves += 1;
      commit(next, 'foundation', card.rank);
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(prev);
    setSelected(null);
    gameSound.cardDeal();
  };

  const handleHint = () => {
    if (phase !== 'playing') return;
    // Check waste -> foundation/tableau
    if (board.waste.length > 0) {
      const w = board.waste[board.waste.length - 1];
      if (board.foundations.some((f) => canPlaceOnFoundation(w, f)) || board.tableau.some((t) => canPlaceOnTableau(w, t))) {
        setHintCardId(w.id);
        gameSound.hintChime();
        return;
      }
    }
    for (let c = 0; c < 7; c++) {
      const col = board.tableau[c];
      for (let i = 0; i < col.length; i++) {
        const card = col[i];
        if (!card.faceUp) continue;
        if (i === col.length - 1 && board.foundations.some((f) => canPlaceOnFoundation(card, f))) {
          setHintCardId(card.id);
          gameSound.hintChime();
          return;
        }
        if (board.tableau.some((t, tc) => tc !== c && canPlaceOnTableau(card, t) && !(card.rank === 13 && i === 0))) {
          setHintCardId(card.id);
          gameSound.hintChime();
          return;
        }
      }
    }
    gameSound.hintChime();
  };

  const runAutoComplete = () => {
    if (!canAutoComplete) return;
    const next = cloneSnap(board);
    let progressed = true;
    let safety = 0;
    while (progressed && safety < 60) {
      progressed = false;
      safety += 1;
      for (let c = 0; c < 7; c++) {
        const col = next.tableau[c];
        if (col.length === 0) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceOnFoundation(top, next.foundations[f])) {
            col.pop();
            next.foundations[f].push(top);
            next.score += 100;
            progressed = true;
            break;
          }
        }
      }
    }
    commit(next, 'foundation', 13);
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
      const res = await onPlayReal(remainingFreeToday <= 0, board.score);
      if (res?.reward) {
        setClaimedReward(res.reward);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    } finally {
      setClaiming(false);
    }
  };

  const fmtTime = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/35 bg-gradient-to-b from-[#0A291C] via-[#061D14] to-[#04120C] p-3.5 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-emerald-500 text-[#0B1C14] font-black text-lg shadow-lg">
            ♠
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-100">
              {isVi ? 'ROAR Bài Tây Hoàng Gia' : 'ROAR Grand Coffee Solitaire'}
            </h3>
            <p className="text-[11px] text-emerald-200/75">
              {isVi ? 'Chạm lá bài để tự động xếp chuẩn · 8 Linh Vật trên quân J/Q/K/A' : '1-tap smart move · 8 ROAR Mascots on Court Cards'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="rounded-lg border border-white/10 bg-black/25 px-2.5 py-1 text-center">
            <div className="text-[9px] uppercase text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
            <div className="font-mono text-xs sm:text-sm font-black text-amber-300 tabular-nums">{board.score.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-white/10 bg-black/25 px-2.5 py-1 text-center">
            <div className="text-[9px] uppercase text-white/55">{isVi ? 'Thời gian' : 'Time'}</div>
            <div className="font-mono text-xs sm:text-sm font-bold text-emerald-200 tabular-nums">{fmtTime}</div>
          </div>
          <div className="rounded-lg border border-white/10 bg-black/25 px-2.5 py-1 text-center">
            <div className="text-[9px] uppercase text-white/55">{isVi ? 'Bộ' : 'Deck'}</div>
            <div className="font-mono text-xs sm:text-sm font-bold text-white tabular-nums">{totalFoundation}/52</div>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/85 hover:bg-white/15 disabled:opacity-30"
            title={isVi ? 'Đi lại' : 'Undo'}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleHint}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
            title={isVi ? 'Gợi ý' : 'Hint'}
          >
            <Lightbulb className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBgmOn(gameSound.toggleGameBgm('solitaire'))}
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
          <button
            type="button"
            onClick={startNewGame}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-bold hover:bg-white/15 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Chia lại' : 'Deal'}</span>
          </button>
        </div>
      </div>

      {/* Velvet Felt Table */}
      <div className="relative min-h-[430px] rounded-2xl border border-[#C6A667]/30 bg-[radial-gradient(ellipse_at_top,_#12563A_0%,_#083522_60%,_#041E13_100%)] p-2.5 sm:p-4 shadow-inner">
        {canAutoComplete && (
          <div className="mb-3 flex justify-center">
            <button
              type="button"
              onClick={runAutoComplete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 px-4 py-2 text-xs font-black text-[#121604] shadow-lg transition hover:brightness-105"
            >
              <Wand2 className="h-4 w-4" />
              {isVi ? 'Tự Động Về Đích Toàn Bộ Bài!' : 'Auto-Complete All Cards!'}
            </button>
          </div>
        )}

        {/* Top Row: Stock + Waste + 4 Foundations */}
        <div className="mb-4 grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {/* Stock */}
          <button
            type="button"
            onClick={drawStock}
            className="relative aspect-[2.5/3.5] w-full rounded-lg border-2 border-[#C6A667]/50 bg-gradient-to-br from-[#0F4C31] to-[#062417] shadow-md transition active:scale-95 flex flex-col items-center justify-center"
          >
            {board.stock.length > 0 ? (
              <>
                <span className="text-base sm:text-xl font-black text-[#E2C175]">R</span>
                <span className="text-[9px] font-mono text-amber-200/80">{board.stock.length}</span>
              </>
            ) : (
              <RotateCcw className="h-5 w-5 text-amber-300/70" />
            )}
          </button>

          {/* Waste */}
          <div className="relative aspect-[2.5/3.5] w-full">
            {board.waste.length > 0 ? (
              (() => {
                const top = board.waste[board.waste.length - 1];
                const red = IS_RED(top.suit);
                const isSel = selected?.source === 'waste';
                const isHint = hintCardId === top.id;
                const mascot = COURT_MASCOT(top.suit, top.rank);
                return (
                  <button
                    type="button"
                    onClick={() => handleCardClick('waste')}
                    className={`h-full w-full rounded-lg border bg-[#FFFDF8] p-1 sm:p-1.5 text-left shadow-md transition ${
                      isSel || isHint ? 'ring-2 ring-amber-400 border-amber-400 -translate-y-0.5' : 'border-stone-300'
                    }`}
                  >
                    <div className={`flex items-center justify-between text-[11px] sm:text-sm font-black leading-none ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                      <span>{RANK_LABEL(top.rank)}</span>
                      <span>{SUIT_SYMBOL[top.suit]}</span>
                    </div>
                    <div className={`mt-1 sm:mt-2 text-center text-lg sm:text-2xl ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                      {mascot || SUIT_SYMBOL[top.suit]}
                    </div>
                  </button>
                );
              })()
            ) : (
              <div className="h-full w-full rounded-lg border border-dashed border-white/15 bg-black/15" />
            )}
          </div>

          <div className="hidden sm:block" />
          <div className="sm:hidden" />

          {/* 4 Foundations */}
          {board.foundations.map((pile, fIdx) => {
            const top = pile[pile.length - 1];
            const red = top ? IS_RED(top.suit) : false;
            return (
              <button
                key={fIdx}
                type="button"
                onClick={() => handleFoundationClick(fIdx)}
                className={`relative aspect-[2.5/3.5] w-full rounded-lg border transition flex flex-col items-center justify-center ${
                  top
                    ? 'border-amber-300/70 bg-[#FFFDF8] shadow-md p-1 sm:p-1.5 items-stretch justify-between'
                    : 'border-dashed border-[#C6A667]/40 bg-black/20 hover:bg-black/30'
                }`}
              >
                {top ? (
                  <>
                    <div className={`flex items-center justify-between text-[11px] sm:text-sm font-black leading-none ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                      <span>{RANK_LABEL(top.rank)}</span>
                      <span>{SUIT_SYMBOL[top.suit]}</span>
                    </div>
                    <div className={`text-center text-lg sm:text-2xl ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                      {COURT_MASCOT(top.suit, top.rank) || SUIT_SYMBOL[top.suit]}
                    </div>
                    <div className="h-1" />
                  </>
                ) : (
                  <span className="text-lg sm:text-2xl text-[#C6A667]/45">{SUIT_SYMBOL[SUITS[fIdx]]}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* 7 Tableau Columns */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 items-start">
          {board.tableau.map((col, cIdx) => (
            <div key={cIdx} className="relative min-h-[260px]">
              {col.length === 0 ? (
                <button
                  type="button"
                  onClick={() => handleCardClick('tableau', cIdx, 0)}
                  className="aspect-[2.5/3.5] w-full rounded-lg border border-dashed border-white/15 bg-black/15 flex items-center justify-center text-xs font-bold text-white/25 hover:border-amber-300/40"
                >
                  K
                </button>
              ) : (
                col.map((card, rIdx) => {
                  const red = IS_RED(card.suit);
                  const isSel = selected?.source === 'tableau' && selected.col === cIdx && selected.idx !== undefined && rIdx >= selected.idx;
                  const isHint = hintCardId === card.id;
                  const topOffset = col
                    .slice(0, rIdx)
                    .reduce((acc, prev) => acc + (prev.faceUp ? 22 : 10), 0);
                  const mascot = COURT_MASCOT(card.suit, card.rank);

                  return card.faceUp ? (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleCardClick('tableau', cIdx, rIdx)}
                      style={{ top: `${topOffset}px` }}
                      className={`absolute left-0 right-0 aspect-[2.5/3.5] rounded-lg border bg-[#FFFDF8] p-1 sm:p-1.5 text-left shadow-md transition ${
                        isSel || isHint ? 'ring-2 ring-amber-400 border-amber-400 z-10' : 'border-stone-300 hover:brightness-98'
                      }`}
                    >
                      <div className={`flex items-center justify-between text-[10px] sm:text-xs font-black leading-none ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                        <span>{RANK_LABEL(card.rank)}</span>
                        <span>{SUIT_SYMBOL[card.suit]}</span>
                      </div>
                      <div className={`mt-1 sm:mt-2 text-center text-base sm:text-2xl ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                        {mascot || SUIT_SYMBOL[card.suit]}
                      </div>
                    </button>
                  ) : (
                    <div
                      key={card.id}
                      style={{ top: `${topOffset}px` }}
                      className="absolute left-0 right-0 aspect-[2.5/3.5] rounded-lg border border-[#C6A667]/40 bg-gradient-to-br from-[#0F4C31] to-[#062417] shadow-sm"
                    />
                  );
                })
              )}
            </div>
          ))}
        </div>

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-black/75 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-yellow-400 to-emerald-500 text-[#0B1C14] shadow-xl">
              <Award className="h-8 w-8" />
            </div>
            <h4 className="text-2xl sm:text-3xl font-black text-white">
              {isVi ? 'ROAR Bài Tây Hoàng Gia' : 'ROAR Grand Coffee Solitaire'}
            </h4>
            <p className="mt-2 max-w-md text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
              {isVi
                ? 'Xếp trọn 52 lá bài vào 4 bộ Hoàng Kim từ Át đến Già. Chạm 1 lần để bài tự bay về vị trí chuẩn, tích hợp Gợi Ý & Đi Lại không giới hạn!'
                : 'Sort all 52 cards into the 4 Royal Foundations from Ace to King. 1-tap smart moves, unlimited Undo & smart Hints included!'}
            </p>
            <button
              type="button"
              onClick={startNewGame}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-[#121604] shadow-lg transition hover:brightness-105 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? 'Chia Bài Ngay' : 'Deal Cards'}
            </button>
          </div>
        )}

        {/* Win Overlay */}
        {phase === 'won' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[#0A2217] p-6 text-center shadow-2xl">
              <Trophy className="mx-auto h-11 w-11 text-amber-300" />
              <h4 className="mt-2 text-2xl font-black text-white">{isVi ? 'Chiến Thắng Hoàng Gia!' : 'Royal Victory!'}</h4>
              <p className="mt-1 text-xs text-white/75">
                {board.score.toLocaleString()} {isVi ? 'điểm' : 'pts'} · {fmtTime} · {board.moves} {isVi ? 'nước' : 'moves'}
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
                  onClick={startNewGame}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isVi ? 'Chia Ván Mới' : 'Deal New Game'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isSignedIn && (
        <div className="mt-2.5 flex justify-end">
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-amber-300 hover:underline">
            {isVi ? 'Đăng nhập để nhận quà & lưu bảng vàng' : 'Sign in to claim rewards & save score'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarSolitaireGame;
