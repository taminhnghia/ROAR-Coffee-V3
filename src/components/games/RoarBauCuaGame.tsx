import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarBauCuaGameProps {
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

type SymbolId = 'bau' | 'cua' | 'bean' | 'ca' | 'ga' | 'nai';

const SYMBOLS: Array<{
  id: SymbolId;
  vi: string;
  en: string;
  accent: string;
  svg: React.ReactNode;
}> = [
  {
    id: 'bau',
    vi: 'Bầu Phin',
    en: 'Gourd Phin',
    accent: '#D97706',
    svg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        <path d="M26 10h12v5c0 4 5 6 5 11 0 4-3 7-5 8 5 3 8 8 8 14 0 8-6 12-14 12s-14-4-14-12c0-6 3-11 8-14-2-1-5-4-5-8 0-5 5-7 5-11v-5z" fill="#D97706" stroke="#FEF3C7" strokeWidth="2.5" />
        <path d="M24 44c3 3 13 3 16 0" stroke="#FEF3C7" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cua',
    vi: 'Cua Đồng',
    en: 'Golden Crab',
    accent: '#DC2626',
    svg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        <ellipse cx="32" cy="37" rx="15" ry="11" fill="#DC2626" stroke="#FEE2E2" strokeWidth="2.5" />
        <path d="M18 30c-6-5-7-12-2-16 4-3 8 1 6 6M46 30c6-5 7-12 2-16-4-3-8 1-6 6" stroke="#EF4444" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="26" cy="34" r="2.2" fill="#FFF" />
        <circle cx="38" cy="34" r="2.2" fill="#FFF" />
      </svg>
    ),
  },
  {
    id: 'bean',
    vi: 'Hạt ROAR',
    en: 'ROAR Bean',
    accent: '#C6A667',
    svg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        <ellipse cx="32" cy="32" rx="16" ry="22" transform="rotate(-18 32 32)" fill="#4A2B18" stroke="#E6C987" strokeWidth="2.8" />
        <path d="M25 14c6 9-2 17 4 26 2 3 5 6 8 10" stroke="#E6C987" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'ca',
    vi: 'Cá Suối',
    en: 'Stream Fish',
    accent: '#0284C7',
    svg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        <path d="M12 32c8-12 22-14 34-4l10-8v24l-10-8c-12 10-26 8-34-4z" fill="#0284C7" stroke="#E0F2FE" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="23" cy="30" r="2.4" fill="#FFF" />
      </svg>
    ),
  },
  {
    id: 'ga',
    vi: 'Gà Rừng',
    en: 'Rooster',
    accent: '#EA580C',
    svg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        <path d="M18 44c0-11 7-19 16-19 7 0 11 4 13 10l6 2-5 5c-2 8-8 12-16 12-8 0-14-4-14-10z" fill="#EA580C" stroke="#FFEDD5" strokeWidth="2.5" />
        <path d="M28 24c0-6 5-10 9-8 2-4 7-3 7 2" stroke="#FACC15" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="38" cy="34" r="2.2" fill="#FFF" />
      </svg>
    ),
  },
  {
    id: 'nai',
    vi: 'Nai Cao Nguyên',
    en: 'Highland Stag',
    accent: '#10B981',
    svg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        <path d="M22 30c0-6 4-10 10-10s10 4 10 10l-3 18c-1 4-4 6-7 6s-6-2-7-6l-3-18z" fill="#059669" stroke="#D1FAE5" strokeWidth="2.5" />
        <path d="M25 22l-7-10m3 6l-6-1M39 22l7-10m-3 6l6-1" stroke="#E6C987" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="28" cy="33" r="2" fill="#FFF" />
        <circle cx="36" cy="33" r="2" fill="#FFF" />
      </svg>
    ),
  },
];

const MAX_ROUNDS = 6;

export const RoarBauCuaGame: React.FC<RoarBauCuaGameProps> = ({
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
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'GAME_OVER'>('TITLE_MENU');
  const [bankroll, setBankroll] = useState(300);
  const [round, setRound] = useState(1);
  const [chip, setChip] = useState(50);
  const [bets, setBets] = useState<Record<SymbolId, number>>({ bau: 0, cua: 0, bean: 0, ca: 0, ga: 0, nai: 0 });
  const [dice, setDice] = useState<[SymbolId, SymbolId, SymbolId]>(['bean', 'bau', 'nai']);
  const [rolling, setRolling] = useState(false);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<[SymbolId, SymbolId, SymbolId]>>([]);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
    };
  }, []);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const startSession = useCallback(() => {
    ensureLoudspeakerAudioSession();
    setBankroll(300);
    setRound(1);
    setBets({ bau: 0, cua: 0, bean: 0, ca: 0, ga: 0, nai: 0 });
    setLastDelta(null);
    setHistory([]);
    setClaimed(false);
    setPhase('PLAYING');
    gameSound.playClick?.();
  }, []);

  const placeBet = (id: SymbolId) => {
    if (rolling || phase !== 'PLAYING') return;
    const avail = bankroll - totalBet;
    if (avail <= 0) return;
    const add = Math.min(chip, avail);
    setBets((prev) => ({ ...prev, [id]: prev[id] + add }));
    gameSound.playClick?.();
  };

  const clearBets = () => {
    if (rolling) return;
    setBets({ bau: 0, cua: 0, bean: 0, ca: 0, ga: 0, nai: 0 });
  };

  const handleShakeAndRoll = () => {
    if (rolling || totalBet <= 0 || phase !== 'PLAYING') return;
    setRolling(true);
    setLastDelta(null);
    gameSound.playTick?.();

    const pool = SYMBOLS.map((s) => s.id);
    let ticks = 0;
    const tick = () => {
      ticks += 1;
      setDice([
        pool[Math.floor(Math.random() * 6)],
        pool[Math.floor(Math.random() * 6)],
        pool[Math.floor(Math.random() * 6)],
      ]);
      if (ticks < 10) {
        rollTimerRef.current = window.setTimeout(tick, 75);
      } else {
        const finalRoll: [SymbolId, SymbolId, SymbolId] = [
          pool[Math.floor(Math.random() * 6)],
          pool[Math.floor(Math.random() * 6)],
          pool[Math.floor(Math.random() * 6)],
        ];
        setDice(finalRoll);
        setHistory((h) => [finalRoll, ...h].slice(0, 6));

        let returned = 0;
        for (const sym of pool) {
          const wager = bets[sym];
          if (wager <= 0) continue;
          const hits = finalRoll.filter((d) => d === sym).length;
          if (hits > 0) returned += wager * (hits + 1);
        }
        const net = returned - totalBet;
        const nextBankroll = bankroll - totalBet + returned;
        setBankroll(nextBankroll);
        setLastDelta(net);
        setBets({ bau: 0, cua: 0, bean: 0, ca: 0, ga: 0, nai: 0 });
        setRolling(false);

        if (net > 0) gameSound.playWin?.();
        else gameSound.playFail?.();

        if (round >= MAX_ROUNDS || nextBankroll <= 0) {
          const finalScore = Math.max(100, nextBankroll);
          const nextBest = Math.max(bestScore, finalScore);
          setBestScore(nextBest);
          onSaveProgress?.({
            currentLevel: Math.min(MAX_ROUNDS, round),
            maxLevel: Math.max(savedProgress?.max_level || 1, nextBankroll >= 450 ? 2 : 1),
            bestScore: nextBest,
            incrementPlay: true,
          });
          setPhase('GAME_OVER');
        } else {
          setRound((r) => r + 1);
        }
      }
    };
    tick();
  };

  const handleClaim = async (useExtra = false) => {
    if (claiming || claimed) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(useExtra, Math.max(120, bankroll));
      setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#0D2419] text-[#F8F5EF] border border-[#C6A667]/35 overflow-hidden relative">
      {phase === 'GAME_OVER' && bankroll >= 350 && <FireworksOverlay active />}

      {/* HUD */}
      <div className="px-4 py-3 bg-[#091A12] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-serif font-bold text-sm text-[#E6C987]">
            {isVi ? 'ROAR Bầu Cua Cao Nguyên' : 'ROAR Highland Bau Cua'}
          </span>
          <span className="text-white/65 tabular-nums">
            {isVi ? `Vòng ${round}/${MAX_ROUNDS}` : `Round ${round}/${MAX_ROUNDS}`}
          </span>
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span>
            {isVi ? 'Vốn Xu:' : 'Chips:'} <strong className="text-[#E6C987] text-sm">{bankroll}</strong>
          </span>
          <span className="text-white/70">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong>{bestScore}</strong>
          </span>
        </div>
      </div>

      {phase === 'TITLE_MENU' ? (
        <div className="p-6 sm:p-8 text-center space-y-5 max-w-lg mx-auto">
          <div className="flex justify-center gap-2">
            {SYMBOLS.slice(0, 3).map((s) => (
              <div key={s.id} className="w-14 h-14 rounded-xl bg-white/10 border border-[#C6A667]/35 flex items-center justify-center">
                {s.svg}
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <h3 className="font-serif text-2xl font-bold">
              {isVi ? 'Lắc Bát Gốm · 6 Linh Vật Tây Nguyên' : 'Shake the Ceramic Bowl · 6 Highland Symbols'}
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              {isVi
                ? 'Đặt xu vào 6 ô linh vật (Bầu Phin, Cua Đồng, Hạt ROAR, Cá Suối, Gà Rừng, Nai Cao Nguyên) trong 6 vòng lắc. Trúng 1/2/3 viên nhân thưởng tương ứng để đổi Voucher ROAR!'
                : 'Wager chips across 6 handcrafted Highland symbols over 6 rolls. Match 1, 2, or 3 dice to multiply your bankroll and claim ROAR prizes!'}
            </p>
          </div>
          <button
            type="button"
            onClick={startSession}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-sm font-bold cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{isVi ? 'Vào Sới Bầu Cua' : 'Enter Table'}</span>
          </button>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Ceramic Bowl & 3 Dice Display */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl bg-[#091A12] border border-[#C6A667]/25 p-4">
            <div className="flex items-center gap-3">
              {dice.map((symId, i) => {
                const sym = SYMBOLS.find((s) => s.id === symId)!;
                return (
                  <div
                    key={i}
                    className={`w-16 h-16 rounded-2xl bg-[#F8F5EF] border-2 border-[#C6A667] flex flex-col items-center justify-center shadow-lg transition-transform ${
                      rolling ? 'animate-bounce' : ''
                    }`}
                  >
                    <div className="scale-75">{sym.svg}</div>
                  </div>
                );
              })}
            </div>
            <div className="text-center sm:text-right space-y-1">
              {lastDelta !== null && (
                <p
                  className={`font-mono text-sm font-bold tabular-nums ${
                    lastDelta > 0 ? 'text-emerald-400' : lastDelta === 0 ? 'text-[#E6C987]' : 'text-rose-400'
                  }`}
                >
                  {lastDelta > 0 ? `+${lastDelta}` : lastDelta} {isVi ? 'Xu vòng vừa rồi' : 'Chips last roll'}
                </p>
              )}
              <p className="text-[11px] text-white/65 tabular-nums">
                {isVi ? 'Đang đặt:' : 'Current Wager:'} <strong className="text-[#E6C987]">{totalBet}</strong>
              </p>
            </div>
          </div>

          {/* 6 Symbol Board */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {SYMBOLS.map((sym) => {
              const wager = bets[sym.id];
              const hits = !rolling && history.length > 0 ? dice.filter((d) => d === sym.id).length : 0;
              return (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() => placeBet(sym.id)}
                  className={`rounded-xl p-3 border text-left transition-all cursor-pointer flex items-center gap-3 ${
                    wager > 0
                      ? 'bg-[#163A28] border-[#C6A667] shadow-md'
                      : 'bg-white/[0.04] border-white/10 hover:border-[#C6A667]/50'
                  }`}
                >
                  <div className="shrink-0">{sym.svg}</div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-xs truncate">{isVi ? sym.vi : sym.en}</p>
                    <p className="font-mono text-xs tabular-nums text-[#E6C987] mt-0.5">
                      {wager > 0 ? `${wager} xu` : isVi ? 'Chạm đặt cược' : 'Tap to bet'}
                    </p>
                    {hits > 0 && (
                      <p className="text-[10px] font-bold text-emerald-400">
                        ×{hits} {isVi ? 'Viên vừa ra' : 'Hit'}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chip Selector & Shake CTA */}
          {phase === 'PLAYING' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {[10, 25, 50, 100].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setChip(v)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold tabular-nums cursor-pointer ${
                      chip === v ? 'bg-[#C6A667] text-[#141414]' : 'bg-white/10 hover:bg-white/15'
                    }`}
                  >
                    +{v}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearBets}
                  className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs cursor-pointer hover:bg-white/10"
                >
                  {isVi ? 'Xóa cược' : 'Clear'}
                </button>
              </div>
              <button
                type="button"
                disabled={rolling || totalBet <= 0}
                onClick={handleShakeAndRoll}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006936] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <Dices className="w-4 h-4 text-[#E6C987]" />
                <span>{rolling ? (isVi ? 'Đang lắc bát...' : 'Shaking...') : isVi ? 'Lắc Bát Gốm!' : 'Shake & Roll!'}</span>
              </button>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="rounded-xl bg-[#091A12] border border-[#C6A667]/40 p-4 text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-[#E6C987]">
                <Trophy className="w-5 h-5" />
                <h4 className="font-serif text-lg font-bold">
                  {isVi ? `Kết Thúc 6 Vòng · Tổng ${bankroll} Xu!` : `6 Rounds Complete · ${bankroll} Chips!`}
                </h4>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {!claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(remainingFreeToday <= 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#141414] text-xs font-bold cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    {remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà ROAR Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi 20 điểm nhận quà (${userPoints})` : 'Use 20 pts to Claim'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => rewards.length > 0 && onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" /> {isVi ? 'Thử Quà Demo' : 'Demo Prize'}
                </button>
                <button
                  type="button"
                  onClick={startSession}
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
