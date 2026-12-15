import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Gift, Play, RotateCcw, SkipForward, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarTienLenGameProps {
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

// Rank: 0 = '3', 1 = '4', ..., 11 = 'A', 12 = '2'
// Suit: 0 = Spades (♠), 1 = Clubs (♣), 2 = Diamonds (♦), 3 = Hearts (♥)
interface Card {
  id: string;
  rank: number;
  suit: number;
}

type ComboType = 'single' | 'pair' | 'triple' | 'straight' | 'four' | 'pair_seq';

interface Combo {
  type: ComboType;
  cards: Card[];
  length: number;
  power: number; // highest card power (rank * 4 + suit)
  pairCount?: number; // for pair_seq (3 or 4 đôi thông)
}

const RANK_LABELS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const SUIT_GLYPHS = ['♠', '♣', '♦', '♥'];
const SUIT_IS_RED = [false, false, true, true];

const SEAT_META = [
  { nameVi: 'Bạn', nameEn: 'You', badge: '👑' },
  { nameVi: 'Hổ Đen AI', nameEn: 'Panther AI', badge: '🐆' },
  { nameVi: 'Cáo Lửa AI', nameEn: 'Fox AI', badge: '🦊' },
  { nameVi: 'Đại Bàng AI', nameEn: 'Eagle AI', badge: '🦅' },
];

const cardPower = (c: Card) => c.rank * 4 + c.suit;

function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => cardPower(a) - cardPower(b));
}

function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (let r = 0; r < 13; r++) {
    for (let s = 0; s < 4; s++) {
      deck.push({ id: `${r}-${s}`, rank: r, suit: s });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function classifyCombo(rawCards: Card[]): Combo | null {
  if (rawCards.length === 0) return null;
  const cards = sortHand(rawCards);
  const n = cards.length;
  const top = cardPower(cards[n - 1]);

  if (n === 1) return { type: 'single', cards, length: 1, power: top };
  if (n === 2 && cards[0].rank === cards[1].rank) {
    return { type: 'pair', cards, length: 2, power: top };
  }
  if (n === 3 && cards.every((c) => c.rank === cards[0].rank)) {
    return { type: 'triple', cards, length: 3, power: top };
  }
  if (n === 4 && cards.every((c) => c.rank === cards[0].rank)) {
    return { type: 'four', cards, length: 4, power: top };
  }

  // Straight (Sảnh): >= 3 consecutive ranks, cannot contain '2' (rank 12)
  if (n >= 3 && cards.every((c) => c.rank < 12)) {
    let isSeq = true;
    for (let i = 1; i < n; i++) {
      if (cards[i].rank !== cards[i - 1].rank + 1) {
        isSeq = false;
        break;
      }
    }
    if (isSeq) return { type: 'straight', cards, length: n, power: top };
  }

  // Pair sequence (Đôi thông): 3+ consecutive pairs, cannot contain '2'
  if (n >= 6 && n % 2 === 0 && cards.every((c) => c.rank < 12)) {
    let validPairs = true;
    const pairCount = n / 2;
    for (let i = 0; i < pairCount; i++) {
      const a = cards[i * 2];
      const b = cards[i * 2 + 1];
      if (a.rank !== b.rank) {
        validPairs = false;
        break;
      }
      if (i > 0 && a.rank !== cards[(i - 1) * 2].rank + 1) {
        validPairs = false;
        break;
      }
    }
    if (validPairs) {
      return { type: 'pair_seq', cards, length: n, power: top, pairCount };
    }
  }

  return null;
}

function canBeat(play: Combo, table: Combo | null): boolean {
  if (!table) return true;
  const tableIsSingleTwo = table.type === 'single' && table.cards[0].rank === 12;
  const tableIsPairTwo = table.type === 'pair' && table.cards[0].rank === 12;

  // Chặt Heo rules (authentic Tiến Lên Miền Nam)
  if (tableIsSingleTwo) {
    if (play.type === 'four') return true;
    if (play.type === 'pair_seq' && (play.pairCount || 0) >= 3) return true;
  }
  if (tableIsPairTwo) {
    if (play.type === 'four') return true;
    if (play.type === 'pair_seq' && (play.pairCount || 0) >= 4) return true;
  }
  if (table.type === 'pair_seq' && table.pairCount === 3) {
    if (play.type === 'four') return true;
    if (play.type === 'pair_seq' && (play.pairCount || 0) === 4) return true;
  }
  if (table.type === 'four') {
    if (play.type === 'pair_seq' && (play.pairCount || 0) >= 4) return true;
  }

  if (play.type !== table.type) return false;
  if (play.type === 'straight' && play.length !== table.length) return false;
  if (play.type === 'pair_seq' && play.pairCount !== table.pairCount) return false;
  return play.power > table.power;
}

function findBotMove(hand: Card[], table: Combo | null): Combo | null {
  const sorted = sortHand(hand);
  const byRank = new Map<number, Card[]>();
  for (const c of sorted) {
    const arr = byRank.get(c.rank) || [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }

  const candidates: Combo[] = [];

  // Singles
  for (const c of sorted) {
    const cb = classifyCombo([c]);
    if (cb) candidates.push(cb);
  }
  // Pairs, Triples, Fours
  for (const [, list] of byRank) {
    if (list.length >= 2) {
      const cb = classifyCombo(list.slice(0, 2));
      if (cb) candidates.push(cb);
      if (list.length >= 3) {
        const cbHigh = classifyCombo(list.slice(list.length - 2));
        if (cbHigh) candidates.push(cbHigh);
      }
    }
    if (list.length >= 3) {
      const cb = classifyCombo(list.slice(0, 3));
      if (cb) candidates.push(cb);
    }
    if (list.length === 4) {
      const cb = classifyCombo(list);
      if (cb) candidates.push(cb);
    }
  }
  // Straights (length 3..6)
  const nonTwoRanks = Array.from(byRank.keys())
    .filter((r) => r < 12)
    .sort((a, b) => a - b);
  for (let i = 0; i < nonTwoRanks.length; i++) {
    const run: Card[] = [byRank.get(nonTwoRanks[i])![0]];
    for (let j = i + 1; j < nonTwoRanks.length; j++) {
      if (nonTwoRanks[j] === nonTwoRanks[j - 1] + 1) {
        run.push(byRank.get(nonTwoRanks[j])![0]);
        if (run.length >= 3) {
          const cb = classifyCombo([...run]);
          if (cb) candidates.push(cb);
        }
      } else {
        break;
      }
    }
  }

  // Opening move: prefer multi-card non-2 combos to shed cards quickly
  if (!table) {
    const nonTwo = candidates.filter((c) => !c.cards.some((x) => x.rank === 12));
    const pool = nonTwo.length > 0 ? nonTwo : candidates;
    pool.sort((a, b) => {
      if (b.length !== a.length) return b.length - a.length;
      return a.power - b.power;
    });
    return pool[0] || null;
  }

  const valid = candidates.filter((c) => canBeat(c, table));
  if (valid.length === 0) return null;
  valid.sort((a, b) => a.power - b.power);
  return valid[0];
}

function comboLabel(combo: Combo | null, isVi: boolean): string {
  if (!combo) return '';
  if (combo.type === 'single') {
    const c = combo.cards[0];
    return `${RANK_LABELS[c.rank]}${SUIT_GLYPHS[c.suit]}`;
  }
  if (combo.type === 'pair') return isVi ? `Đôi ${RANK_LABELS[combo.cards[0].rank]}` : `Pair ${RANK_LABELS[combo.cards[0].rank]}`;
  if (combo.type === 'triple') return isVi ? `Sám ${RANK_LABELS[combo.cards[0].rank]}` : `Triple ${RANK_LABELS[combo.cards[0].rank]}`;
  if (combo.type === 'four') return isVi ? `Tứ Quý ${RANK_LABELS[combo.cards[0].rank]}!` : `Four ${RANK_LABELS[combo.cards[0].rank]}!`;
  if (combo.type === 'pair_seq') return isVi ? `${combo.pairCount} Đôi Thông!` : `${combo.pairCount} Pair Run!`;
  return isVi
    ? `Sảnh ${combo.length} (${RANK_LABELS[combo.cards[0].rank]}–${RANK_LABELS[combo.cards[combo.length - 1].rank]})`
    : `${combo.length}-Straight`;
}

export const RoarTienLenGame: React.FC<RoarTienLenGameProps> = ({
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
  const [hands, setHands] = useState<Card[][]>([[], [], [], []]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [turn, setTurn] = useState<number>(0);
  const [tableCombo, setTableCombo] = useState<Combo | null>(null);
  const [lastPlaySeat, setLastPlaySeat] = useState<number | null>(null);
  const [passedSeats, setPassedSeats] = useState<Set<number>>(new Set());
  const [seatStatus, setSeatStatus] = useState<string[]>(['', '', '', '']);
  const [winnerSeat, setWinnerSeat] = useState<number | null>(null);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(savedProgress?.best_score || 0);
  const [winsCount, setWinsCount] = useState<number>(savedProgress?.max_level || 0);
  const [muted, setMuted] = useState<boolean>(gameSound.muted);
  const [claiming, setClaiming] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const [notice, setNotice] = useState('');
  const botTimerRef = useRef<number | null>(null);

  const clearBotTimer = () => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  };

  useEffect(() => () => clearBotTimer(), []);

  const startNewGame = useCallback(() => {
    clearBotTimer();
    const deck = createShuffledDeck();
    const nextHands: Card[][] = [
      sortHand(deck.slice(0, 13)),
      sortHand(deck.slice(13, 26)),
      sortHand(deck.slice(26, 39)),
      sortHand(deck.slice(39, 52)),
    ];
    // Whoever holds 3♠ opens (or player 0 if we want fast action — authentic 3♠ check!)
    let opener = 0;
    for (let s = 0; s < 4; s++) {
      if (nextHands[s].some((c) => c.rank === 0 && c.suit === 0)) {
        opener = s;
        break;
      }
    }
    setHands(nextHands);
    setSelectedIds(new Set());
    setTableCombo(null);
    setLastPlaySeat(null);
    setPassedSeats(new Set());
    setSeatStatus(['', '', '', '']);
    setWinnerSeat(null);
    setScore(0);
    setClaimedReward(null);
    setShowFireworks(false);
    setTurn(opener);
    setNotice(
      opener === 0
        ? isVi
          ? 'Bạn cầm 3♠ — Được đi trước!'
          : 'You hold 3♠ — You open!'
        : isVi
          ? `${SEAT_META[opener].nameVi} cầm 3♠ mở ván!`
          : `${SEAT_META[opener].nameEn} opens with 3♠!`
    );
    setPhase('playing');
    gameSound.tarotShuffle();
  }, [isVi]);

  const finishMatch = useCallback(
    (winSeat: number, finalHands: Card[][]) => {
      clearBotTimer();
      setWinnerSeat(winSeat);
      const othersRemaining = finalHands.reduce((sum, h, i) => (i === 0 ? sum : sum + h.length), 0);
      const myRemaining = finalHands[0].length;
      const computedScore =
        winSeat === 0
          ? 650 + othersRemaining * 25
          : Math.max(180, 420 - myRemaining * 22);
      setScore(computedScore);
      const nextBest = Math.max(bestScore, computedScore);
      const nextWins = winSeat === 0 ? winsCount + 1 : winsCount;
      setBestScore(nextBest);
      setWinsCount(nextWins);
      onSaveProgress?.({
        currentLevel: nextWins + 1,
        maxLevel: nextWins,
        bestScore: nextBest,
      });
      if (winSeat === 0) {
        setPhase('won');
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else {
        setPhase('lost');
        gameSound.gameOver();
      }
    },
    [bestScore, winsCount, onSaveProgress]
  );

  const advanceTurn = useCallback(
    (
      currentSeat: number,
      nextPassed: Set<number>,
      nextLastPlaySeat: number | null,
      nextTable: Combo | null
    ) => {
      // Find next active seat not in passedSeats
      for (let step = 1; step <= 4; step++) {
        const candidate = (currentSeat + step) % 4;
        if (candidate === nextLastPlaySeat) {
          // Everyone else passed -> round resets to lastPlaySeat!
          setPassedSeats(new Set());
          setTableCombo(null);
          setSeatStatus(['', '', '', '']);
          setTurn(candidate);
          setNotice(
            candidate === 0
              ? isVi
                ? 'Vòng mới — Bạn được quyền đánh tự do!'
                : 'New round — You lead freely!'
              : isVi
                ? `${SEAT_META[candidate].nameVi} thắng vòng và mở lượt mới!`
                : `${SEAT_META[candidate].nameEn} leads the new round!`
          );
          return;
        }
        if (!nextPassed.has(candidate)) {
          setPassedSeats(nextPassed);
          setTableCombo(nextTable);
          setTurn(candidate);
          return;
        }
      }
    },
    [isVi]
  );

  const commitPlay = useCallback(
    (seat: number, combo: Combo) => {
      const nextHands = hands.map((h, idx) =>
        idx === seat ? h.filter((c) => !combo.cards.some((p) => p.id === c.id)) : h
      );
      setHands(nextHands);
      setLastPlaySeat(seat);
      setSelectedIds(new Set());
      const label = comboLabel(combo, isVi);
      setSeatStatus((prev) => prev.map((v, idx) => (idx === seat ? label : v)));
      const isChop =
        tableCombo &&
        ((tableCombo.type === 'single' && tableCombo.cards[0].rank === 12) ||
          (tableCombo.type === 'pair' && tableCombo.cards[0].rank === 12)) &&
        (combo.type === 'four' || combo.type === 'pair_seq');
      setNotice(
        isChop
          ? isVi
            ? `🔥 ${SEAT_META[seat].nameVi} CHẶT HEO bằng ${label}!`
            : `🔥 ${SEAT_META[seat].nameEn} CHOPPED the 2 with ${label}!`
          : `${isVi ? SEAT_META[seat].nameVi : SEAT_META[seat].nameEn}: ${label}`
      );
      if (isChop) gameSound.blockBombBlast();
      else gameSound.flip();

      if (nextHands[seat].length === 0) {
        finishMatch(seat, nextHands);
        return;
      }
      advanceTurn(seat, passedSeats, seat, combo);
    },
    [hands, isVi, tableCombo, passedSeats, finishMatch, advanceTurn]
  );

  const commitPass = useCallback(
    (seat: number) => {
      const nextPassed = new Set(passedSeats);
      nextPassed.add(seat);
      setSeatStatus((prev) => prev.map((v, idx) => (idx === seat ? (isVi ? 'Bỏ lượt' : 'Pass') : v)));
      gameSound.tick();
      advanceTurn(seat, nextPassed, lastPlaySeat, tableCombo);
    },
    [passedSeats, isVi, advanceTurn, lastPlaySeat, tableCombo]
  );

  // Bot turn automation
  useEffect(() => {
    if (phase !== 'playing' || turn === 0) return;
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      const botHand = hands[turn] || [];
      const move = findBotMove(botHand, tableCombo);
      if (move) {
        commitPlay(turn, move);
      } else {
        commitPass(turn);
      }
    }, 680);
    return clearBotTimer;
  }, [phase, turn, hands, tableCombo, commitPlay, commitPass]);

  const selectedCards = useMemo(
    () => hands[0].filter((c) => selectedIds.has(c.id)),
    [hands, selectedIds]
  );
  const selectedCombo = useMemo(() => classifyCombo(selectedCards), [selectedCards]);
  const canSubmitSelected = Boolean(
    phase === 'playing' && turn === 0 && selectedCombo && canBeat(selectedCombo, tableCombo)
  );

  const toggleCard = (id: string) => {
    if (phase !== 'playing' || turn !== 0) return;
    gameSound.tick();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleHint = () => {
    if (phase !== 'playing' || turn !== 0) return;
    const suggestion = findBotMove(hands[0], tableCombo);
    if (suggestion) {
      setSelectedIds(new Set(suggestion.cards.map((c) => c.id)));
      gameSound.playClick();
    } else {
      setNotice(isVi ? 'Không có bộ lớn hơn — hãy chọn Bỏ lượt!' : 'No higher combo — tap Pass!');
      gameSound.playWrong();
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

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A3A24] via-[#072B1B] to-[#051F14] p-3 sm:p-4 text-white shadow-xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#C6A667]" />
          <span className="font-bold text-white">
            {isVi ? 'ROAR Tiến Lên Miền Nam' : 'ROAR Vietnamese Thirteen'}
          </span>
          <span className="text-white/55">·</span>
          <span className="font-mono tabular-nums text-[#C6A667]">
            {isVi ? `Thắng: ${winsCount}` : `Wins: ${winsCount}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              gameSound.muted = next;
              setMuted(next);
            }}
            aria-label="Toggle Sound"
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80 hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={startNewGame}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/20 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            {isVi ? 'Chia lại' : 'Redeal'}
          </button>
        </div>
      </div>

      {/* Table Felt Surface */}
      <div className="relative min-h-[430px] sm:min-h-[460px] rounded-xl border border-[#C6A667]/25 bg-[radial-gradient(ellipse_at_center,_#115937_0%,_#0A3B24_65%,_#062516_100%)] p-3 sm:p-4 flex flex-col justify-between">
        {/* Top Row: 3 AI Opponents */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((seat) => {
            const isTurn = phase === 'playing' && turn === seat;
            const passed = passedSeats.has(seat);
            return (
              <div
                key={seat}
                className={`rounded-xl border px-2.5 py-2 text-center transition-all ${
                  isTurn
                    ? 'border-[#C6A667] bg-[#C6A667]/20 shadow-md scale-[1.02]'
                    : passed
                      ? 'border-white/10 bg-black/25 opacity-55'
                      : 'border-white/12 bg-black/25'
                }`}
              >
                <div className="flex items-center justify-center gap-1 text-xs font-bold truncate">
                  <span>{SEAT_META[seat].badge}</span>
                  <span className="truncate">{isVi ? SEAT_META[seat].nameVi : SEAT_META[seat].nameEn}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] font-mono tabular-nums text-amber-200">
                  <span>{hands[seat].length} {isVi ? 'lá' : 'cards'}</span>
                  {seatStatus[seat] && (
                    <span className="text-white/75 truncate">· {seatStatus[seat]}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Battle Zone */}
        <div className="my-4 flex flex-col items-center justify-center gap-2 min-h-[135px]">
          <p className="text-xs font-medium text-amber-200/95 text-center px-2">
            {notice || (isVi ? 'Sẵn sàng chia bài 52 lá chuẩn Tiến Lên Miền Nam' : 'Ready to deal 52-card Tiến Lên')}
          </p>
          {tableCombo ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center justify-center -space-x-3 sm:-space-x-2">
                {tableCombo.cards.map((c) => (
                  <div
                    key={c.id}
                    className="w-12 h-16 sm:w-14 sm:h-20 rounded-lg bg-white border border-slate-300 shadow-lg flex flex-col items-center justify-between p-1.5 select-none"
                  >
                    <span className={`self-start text-xs sm:text-sm font-black leading-none ${SUIT_IS_RED[c.suit] ? 'text-red-600' : 'text-slate-900'}`}>
                      {RANK_LABELS[c.rank]}
                    </span>
                    <span className={`text-lg sm:text-xl leading-none ${SUIT_IS_RED[c.suit] ? 'text-red-600' : 'text-slate-900'}`}>
                      {SUIT_GLYPHS[c.suit]}
                    </span>
                  </div>
                ))}
              </div>
              <span className="text-[11px] font-mono text-white/75">
                {comboLabel(tableCombo, isVi)}
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/20 px-5 py-4 text-xs text-white/55">
              {isVi ? 'Bàn trống — Đánh bất kỳ bộ hợp lệ nào' : 'Open table — Lead any valid combination'}
            </div>
          )}
        </div>

        {/* Player Controls & Hand */}
        <div className="space-y-2.5">
          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-white/85">
              {turn === 0 && phase === 'playing'
                ? isVi
                  ? 'Lượt của bạn'
                  : 'Your turn'
                : phase === 'playing'
                  ? isVi
                    ? `Đang chờ ${SEAT_META[turn].nameVi}...`
                    : `Waiting for ${SEAT_META[turn].nameEn}...`
                  : ''}
              {selectedCombo && (
                <span className="ml-2 text-[#C6A667] font-mono">
                  · {comboLabel(selectedCombo, isVi)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={phase !== 'playing' || turn !== 0}
                onClick={handleHint}
                className="px-2.5 py-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-[11px] font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {isVi ? 'Gợi ý' : 'Hint'}
              </button>
              <button
                type="button"
                disabled={phase !== 'playing' || turn !== 0 || !tableCombo}
                onClick={() => commitPass(0)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-white/20 bg-black/35 hover:bg-black/55 text-[11px] font-semibold disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="h-3.5 w-3.5" />
                {isVi ? 'Bỏ lượt' : 'Pass'}
              </button>
              <button
                type="button"
                disabled={!canSubmitSelected}
                onClick={() => selectedCombo && commitPlay(0, selectedCombo)}
                className="px-4 py-2 rounded-lg bg-[#C6A667] text-[#15120A] hover:brightness-110 text-xs font-black disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                {isVi ? 'Đánh bài' : 'Play Cards'}
              </button>
            </div>
          </div>

          {/* Player Hand Fan */}
          <div className="flex items-end justify-center flex-wrap gap-1 sm:gap-1.5 pt-2 min-h-[82px]">
            {hands[0].map((c) => {
              const isSel = selectedIds.has(c.id);
              const isRed = SUIT_IS_RED[c.suit];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCard(c.id)}
                  className={`relative w-10 h-14 sm:w-12 sm:h-[72px] rounded-lg bg-white border-2 shadow-md flex flex-col items-center justify-between p-1 transition-transform duration-150 cursor-pointer select-none ${
                    isSel
                      ? '-translate-y-3 border-[#C6A667] ring-2 ring-[#C6A667]/60 z-10'
                      : 'border-slate-300 hover:-translate-y-1'
                  }`}
                >
                  <span className={`self-start text-xs sm:text-sm font-black leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
                    {RANK_LABELS[c.rank]}
                  </span>
                  <span className={`text-base sm:text-xl leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
                    {SUIT_GLYPHS[c.suit]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-black/78 p-5 text-center backdrop-blur-sm">
            <Award className="mb-3 h-12 w-12 text-[#C6A667]" />
            <h4 className="text-2xl font-black text-white">
              {isVi ? 'ROAR Tiến Lên Miền Nam' : 'ROAR Vietnamese Thirteen'}
            </h4>
            <p className="mt-2 max-w-sm text-xs text-white/80 leading-relaxed">
              {isVi
                ? 'Đấu trí 4 nhà cùng 3 Linh Vật AI (Hổ, Cáo, Đại Bàng). Đủ luật chuẩn Miền Nam: Sảnh, Đôi thông, Tứ Quý chặt Heo ♠ < ♣ < ♦ < ♥!'
                : 'Classic 4-player Vietnamese Thirteen against 3 ROAR Mascot AI bots. Full chop rules: Pairs, Straights, Pair Runs & Quads!'}
            </p>
            <button
              type="button"
              onClick={startNewGame}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#C6A667] px-6 py-3 text-sm font-black text-[#1B1202] shadow-lg hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? 'Chia Bài Ngay' : 'Deal Cards'}
            </button>
          </div>
        )}

        {/* Result Modal */}
        {(phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-black/82 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-[#C6A667]/45 bg-[#0C2418] p-5 text-center shadow-2xl">
              <Trophy className="mx-auto h-10 w-10 text-[#C6A667]" />
              <h4 className="mt-2 text-xl font-black text-white">
                {phase === 'won'
                  ? isVi
                    ? 'Tới Nhất Tuyệt Đẹp!'
                    : 'First Place Victory!'
                  : isVi
                    ? `${SEAT_META[winnerSeat ?? 1].nameVi} Tới Nhất!`
                    : `${SEAT_META[winnerSeat ?? 1].nameEn} Won!`}
              </h4>
              <p className="mt-1 text-xs font-mono tabular-nums text-amber-200">
                {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
              </p>
              {claimedReward && (
                <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  <Sparkles className="mx-auto mb-1 h-4 w-4 text-[#C6A667]" />
                  <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {!claimedReward && score >= (config?.min_score_to_win || 250) && (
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
                  {isVi ? 'Chơi Ván Mới' : 'Play Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isSignedIn && (
        <div className="mt-2.5 text-center">
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-[#C6A667] hover:underline cursor-pointer">
            {isVi ? 'Đăng nhập để lưu chuỗi thắng & nhận quà ROAR' : 'Sign in to save win streaks & claim ROAR rewards'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarTienLenGame;
