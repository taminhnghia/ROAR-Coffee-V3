import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Gift, Play, RotateCcw, Shield, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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

type Suit = '♠' | '♥' | '♦' | '♣';
type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}
type Phase = 'TITLE_MENU' | 'BETTING' | 'PLAYER_TURN' | 'DEALER_TURN' | 'ROUND_SUMMARY' | 'GAME_OVER';

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const MAX_ROUNDS = 5;

function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ id: `${d}-${suit}-${rank}-${Math.random().toString(36).slice(2, 6)}`, suit, rank });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (['K', 'Q', 'J'].includes(c.rank)) {
      total += 10;
    } else {
      total += Number(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

function playTone(freq: number, duration = 0.12, type: OscillatorType = 'triangle', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => ctx.close().catch(() => {}), duration * 1000 + 80);
  } catch {
    // ignore audio errors
  }
}

export const RoarBlackjackGame: React.FC<GameProps> = ({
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
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [deck, setDeck] = useState<Card[]>(() => createShuffledDeck());
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [chips, setChips] = useState(1000);
  const [bet, setBet] = useState(150);
  const [round, setRound] = useState(1);
  const [wins, setWins] = useState(0);
  const [streak, setStreak] = useState(0);
  const [roundMsg, setRoundMsg] = useState('');
  const [muted, setMuted] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const bestScore = Math.max(savedProgress?.best_score || 0, chips);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const startMatch = () => {
    setDeck(createShuffledDeck());
    setChips(1000);
    setBet(150);
    setRound(1);
    setWins(0);
    setStreak(0);
    setPlayerHand([]);
    setDealerHand([]);
    setRoundMsg('');
    setShowFireworks(false);
    setPhase('BETTING');
    playTone(520, 0.1, 'sine', muted);
  };

  const concludeRound = useCallback(
    (pHand: Card[], dHand: Card[], currentBet: number, currentChips: number, currentRound: number) => {
      const pv = handValue(pHand).total;
      const dv = handValue(dHand).total;
      let delta = 0;
      let won = false;
      let msg = '';

      const playerBj = pHand.length === 2 && pv === 21;
      const dealerBj = dHand.length === 2 && dv === 21;

      if (pv > 21) {
        delta = -currentBet;
        msg = isEn ? `Bust (${pv})! Dealer wins.` : `Quắc (${pv} điểm)! Nhà cái thắng ván này.`;
        playTone(210, 0.22, 'sawtooth', muted);
      } else if (playerBj && !dealerBj) {
        delta = Math.round(currentBet * 1.5);
        won = true;
        msg = isEn ? 'BLACKJACK 21! Instant 1.5× Coffee Chips!' : 'XÌ DÁCH 21! Thưởng ngay 1.5× chip ROAR!';
        playTone(880, 0.2, 'triangle', muted);
      } else if (dv > 21 || pv > dv) {
        delta = currentBet;
        won = true;
        msg = isEn
          ? dv > 21
            ? `Dealer busts (${dv})! You win +${currentBet} chips.`
            : `You win ${pv} vs ${dv}! +${currentBet} chips.`
          : dv > 21
            ? `Nhà cái quắc (${dv})! Bạn thắng +${currentBet} chip.`
            : `Bạn thắng ${pv} vs ${dv}! +${currentBet} chip.`;
        playTone(680, 0.18, 'triangle', muted);
      } else if (pv === dv) {
        delta = 0;
        msg = isEn ? `Push (${pv} - ${dv}). Bet returned.` : `Hòa điểm (${pv} - ${dv}). Hoàn lại cược.`;
        playTone(440, 0.12, 'sine', muted);
      } else {
        delta = -currentBet;
        msg = isEn ? `Dealer wins ${dv} vs ${pv}.` : `Nhà cái thắng ${dv} vs ${pv}.`;
        playTone(230, 0.2, 'sawtooth', muted);
      }

      const nextChips = Math.max(0, currentChips + delta);
      setChips(nextChips);
      setRoundMsg(msg);
      if (won) {
        setWins((w) => w + 1);
        setStreak((s) => s + 1);
      } else if (delta < 0) {
        setStreak(0);
      }

      if (currentRound >= MAX_ROUNDS || nextChips <= 0) {
        setPhase('GAME_OVER');
        if (nextChips >= 1100) setShowFireworks(true);
        onSaveProgress?.({
          currentLevel: currentRound,
          maxLevel: Math.max(savedProgress?.max_level || 1, currentRound),
          bestScore: Math.max(savedProgress?.best_score || 0, nextChips),
          incrementPlay: true,
        });
      } else {
        setPhase('ROUND_SUMMARY');
      }
    },
    [isEn, muted, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]
  );

  const dealHand = (chosenBet = bet) => {
    const safeBet = Math.min(Math.max(50, chosenBet), Math.max(50, chips));
    setBet(safeBet);
    let workingDeck = deck.length < 15 ? createShuffledDeck() : [...deck];
    const p1 = workingDeck.pop()!;
    const d1 = workingDeck.pop()!;
    const p2 = workingDeck.pop()!;
    const d2 = workingDeck.pop()!;
    const pHand = [p1, p2];
    const dHand = [d1, d2];
    setDeck(workingDeck);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setRoundMsg('');
    playTone(540, 0.09, 'triangle', muted);

    if (handValue(pHand).total === 21) {
      setPhase('DEALER_TURN');
      timerRef.current = window.setTimeout(() => {
        concludeRound(pHand, dHand, safeBet, chips, round);
      }, 650);
    } else {
      setPhase('PLAYER_TURN');
    }
  };

  const runDealerTurn = (pHand: Card[], currentBet: number, workingDeck: Card[]) => {
    setPhase('DEALER_TURN');
    const dHand = [...dealerHand];
    const dDeck = [...workingDeck];

    const stepDealer = () => {
      const dv = handValue(dHand).total;
      if (dv < 17 && dDeck.length > 0) {
        dHand.push(dDeck.pop()!);
        setDealerHand([...dHand]);
        setDeck([...dDeck]);
        playTone(420, 0.08, 'sine', muted);
        timerRef.current = window.setTimeout(stepDealer, 520);
      } else {
        timerRef.current = window.setTimeout(() => {
          concludeRound(pHand, dHand, currentBet, chips, round);
        }, 420);
      }
    };
    timerRef.current = window.setTimeout(stepDealer, 480);
  };

  const handleHit = () => {
    if (phase !== 'PLAYER_TURN') return;
    const workingDeck = deck.length < 4 ? createShuffledDeck() : [...deck];
    const nextCard = workingDeck.pop()!;
    const nextHand = [...playerHand, nextCard];
    setDeck(workingDeck);
    setPlayerHand(nextHand);
    playTone(620, 0.09, 'triangle', muted);
    const total = handValue(nextHand).total;
    if (total > 21) {
      concludeRound(nextHand, dealerHand, bet, chips, round);
    } else if (total === 21 || nextHand.length >= 5) {
      runDealerTurn(nextHand, bet, workingDeck);
    }
  };

  const handleStand = () => {
    if (phase !== 'PLAYER_TURN') return;
    playTone(480, 0.08, 'sine', muted);
    runDealerTurn(playerHand, bet, deck);
  };

  const handleDouble = () => {
    if (phase !== 'PLAYER_TURN' || playerHand.length !== 2 || chips < bet * 2) return;
    const doubled = bet * 2;
    setBet(doubled);
    const workingDeck = deck.length < 4 ? createShuffledDeck() : [...deck];
    const nextCard = workingDeck.pop()!;
    const nextHand = [...playerHand, nextCard];
    setDeck(workingDeck);
    setPlayerHand(nextHand);
    playTone(720, 0.12, 'triangle', muted);
    if (handValue(nextHand).total > 21) {
      concludeRound(nextHand, dealerHand, doubled, chips, round);
    } else {
      runDealerTurn(nextHand, doubled, workingDeck);
    }
  };

  const handleNextRound = () => {
    setRound((r) => r + 1);
    setPlayerHand([]);
    setDealerHand([]);
    setRoundMsg('');
    setBet((prev) => Math.min(prev, Math.max(50, chips)));
    setPhase('BETTING');
  };

  const handleClaim = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const useExtra = remainingFreeToday <= 0;
      await onPlayReal(useExtra, chips);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoReward = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((chips / 2500) * rewards.length))];
    onDemoResult(pick || rewards[0]);
  };

  const renderCard = (c: Card, hidden = false) => {
    if (hidden) {
      return (
        <div
          key="hidden"
          className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-gradient-to-br from-[#003D25] to-[#002415] border-2 border-[#C6A667] shadow-lg flex items-center justify-center shrink-0"
        >
          <span className="font-serif text-xs font-bold tracking-widest text-[#C6A667]">ROAR</span>
        </div>
      );
    }
    const isRed = c.suit === '♥' || c.suit === '♦';
    return (
      <div
        key={c.id}
        className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-white border border-black/15 shadow-lg p-2 flex flex-col justify-between shrink-0 select-none transition-transform duration-150"
      >
        <div className={`text-sm sm:text-base font-bold leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
          {c.rank}
          <span className="ml-0.5">{c.suit}</span>
        </div>
        <div className={`text-2xl sm:text-3xl text-center leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
          {c.suit}
        </div>
        <div className={`text-xs font-bold leading-none text-right ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
          {c.rank}
        </div>
      </div>
    );
  };

  const playerScore = handValue(playerHand).total;
  const dealerVisibleScore =
    phase === 'PLAYER_TURN' && dealerHand.length > 0
      ? handValue([dealerHand[0]]).total
      : handValue(dealerHand).total;

  return (
    <div className="relative rounded-2xl bg-[#0B3B26] text-[#F8F5EF] border border-[#C6A667]/40 overflow-hidden shadow-xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="px-4 sm:px-6 py-3 bg-[#062618] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
            <Coins className="w-4 h-4" /> {chips.toLocaleString('vi-VN')}
          </span>
          <span className="text-white/75">
            {isEn ? `Round ${round}/${MAX_ROUNDS}` : `Ván ${round}/${MAX_ROUNDS}`}
          </span>
          <span className="text-white/75">
            {isEn ? `Wins: ${wins}` : `Thắng: ${wins}`}
          </span>
          {streak >= 2 && <span className="text-amber-300 font-bold">{streak}× Streak</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-white/60 tabular-nums">
            {isEn ? 'Best:' : 'Kỷ lục:'} {bestScore.toLocaleString('vi-VN')}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label="Toggle sound"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#C6A667]" />}
          </button>
        </div>
      </div>

      {/* Felt Arena */}
      <div className="p-5 sm:p-7 min-h-[430px] flex flex-col justify-between bg-[radial-gradient(circle_at_50%_30%,#135638_0%,#0B3B26_65%,#062618_100%)]">
        {phase === 'TITLE_MENU' ? (
          <div className="my-auto max-w-md mx-auto text-center space-y-4 py-6">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#C6A667]">
              ROAR COFFEE HOUSE · 21 TABLE
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? 'Royal Blackjack 21' : 'Xì Dách Hoàng Gia ROAR 21'}
            </h3>
            <p className="text-sm text-white/80 leading-relaxed">
              {isEn
                ? 'Face the ROAR Head Barista across 5 rounds. Reach as close to 21 as possible without busting, double down on strong hands, and grow your chip stack.'
                : 'Đấu trí 5 ván cùng Head Barista ROAR. Rút bài tiến sát 21 điểm mà không quắc, nhân đôi cược khi gặp bài đẹp để tích lũy chip đổi thưởng.'}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>{isEn ? 'Start Match' : 'Bắt Đầu Vào Bàn'}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="my-auto max-w-md mx-auto text-center space-y-4 py-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {isEn ? 'Match Complete' : 'Kết Thúc 5 Ván Đấu'}
            </h3>
            <p className="text-sm text-white/80">{roundMsg}</p>
            <div className="grid grid-cols-2 gap-3 bg-black/25 rounded-xl p-4 font-mono tabular-nums">
              <div>
                <p className="text-[11px] text-white/60">{isEn ? 'Final Chips' : 'Tổng Chip'}</p>
                <p className="text-xl font-bold text-[#C6A667]">{chips.toLocaleString('vi-VN')}</p>
              </div>
              <div>
                <p className="text-[11px] text-white/60">{isEn ? 'Hands Won' : 'Số Ván Thắng'}</p>
                <p className="text-xl font-bold text-white">{wins}/{MAX_ROUNDS}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận quà...') : isEn ? 'Claim ROAR Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={handleDemoReward}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Dealer Zone */}
            <div className="space-y-2 text-center">
              <p className="text-xs font-mono text-white/75">
                {isEn ? 'ROAR Barista Dealer' : 'Nhà Cái Barista ROAR'} ·{' '}
                <span className="font-bold text-[#C6A667] tabular-nums">
                  {dealerHand.length > 0 ? `${dealerVisibleScore} pts` : '--'}
                </span>
              </p>
              <div className="flex items-center justify-center gap-2.5 min-h-[104px]">
                {dealerHand.length === 0 ? (
                  <p className="text-xs text-white/45 italic">
                    {isEn ? 'Place your wager to deal cards' : 'Chọn mức cược chip để chia bài'}
                  </p>
                ) : (
                  dealerHand.map((c, idx) => renderCard(c, phase === 'PLAYER_TURN' && idx === 1))
                )}
              </div>
            </div>

            {/* Center Status Banner */}
            <div className="my-3 text-center min-h-[32px] flex items-center justify-center">
              {roundMsg ? (
                <p className="px-4 py-1.5 rounded-lg bg-black/35 border border-[#C6A667]/40 text-xs sm:text-sm font-semibold text-[#F0D59B]">
                  {roundMsg}
                </p>
              ) : (
                <p className="text-xs font-mono text-white/65 tabular-nums">
                  {isEn ? `Current Wager: ${bet} chips` : `Cược ván này: ${bet} chip`}
                </p>
              )}
            </div>

            {/* Player Zone */}
            <div className="space-y-4">
              <div className="space-y-2 text-center">
                <div className="flex items-center justify-center gap-2.5 min-h-[104px]">
                  {playerHand.map((c) => renderCard(c))}
                </div>
                <p className="text-xs font-mono text-white/80">
                  {isEn ? 'Your Hand' : 'Bài Của Bạn'} ·{' '}
                  <span className={`font-bold tabular-nums ${playerScore > 21 ? 'text-red-300' : 'text-[#C6A667]'}`}>
                    {playerHand.length > 0 ? `${playerScore} pts` : '--'}
                  </span>
                </p>
              </div>

              {/* Action Controls */}
              {phase === 'BETTING' && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {[50, 100, 150, 250, 500]
                    .filter((amt) => amt <= Math.max(50, chips))
                    .map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBet(amt)}
                        className={`px-3.5 py-2 rounded-lg font-mono text-xs font-bold border cursor-pointer transition-colors ${
                          bet === amt
                            ? 'bg-[#C6A667] text-[#141A16] border-[#C6A667]'
                            : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                        }`}
                      >
                        {amt}
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={() => dealHand(bet)}
                    className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#052014] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Deal Cards' : 'Chia Bài'}
                  </button>
                </div>
              )}

              {phase === 'PLAYER_TURN' && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleHit}
                    className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] text-xs font-bold cursor-pointer"
                  >
                    {isEn ? 'Hit (Draw)' : 'Rút Thêm Bài'}
                  </button>
                  <button
                    type="button"
                    onClick={handleStand}
                    className="px-5 py-2.5 rounded-xl bg-white text-[#0B3B26] hover:bg-white/90 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Stand' : 'Dằn Bài'}</span>
                  </button>
                  {playerHand.length === 2 && chips >= bet * 2 && (
                    <button
                      type="button"
                      onClick={handleDouble}
                      className="px-4 py-2.5 rounded-xl border border-[#C6A667] text-[#F0D59B] hover:bg-[#C6A667]/15 text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Double Down (2×)' : 'Nhân Đôi Cược (2×)'}
                    </button>
                  )}
                </div>
              )}

              {phase === 'ROUND_SUMMARY' && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleNextRound}
                    className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] text-xs font-bold cursor-pointer"
                  >
                    {isEn ? `Next Round (${round + 1}/${MAX_ROUNDS})` : `Sang Ván Tiếp (${round + 1}/${MAX_ROUNDS})`}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
