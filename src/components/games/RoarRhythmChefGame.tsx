import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trash2, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarRhythmChefGameProps {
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

type DifficultyKey = 'easy' | 'normal' | 'pro' | 'master';
type IngredientId = 'espresso' | 'milk' | 'ice' | 'cacao' | 'cashew' | 'granola';

interface Station {
  id: IngredientId;
  labelVi: string;
  labelEn: string;
  emoji: string;
  color: string;
  pan: number;
}

const STATIONS: Station[] = [
  { id: 'espresso', labelVi: 'Espresso', labelEn: 'Espresso', emoji: '☕', color: 'from-amber-900 to-stone-900 border-amber-500/50', pan: -0.75 },
  { id: 'milk', labelVi: 'Sữa Đặc', labelEn: 'Milk', emoji: '🥛', color: 'from-amber-100/20 to-amber-200/10 border-amber-200/40', pan: -0.45 },
  { id: 'ice', labelVi: 'Đá Viên', labelEn: 'Ice', emoji: '🧊', color: 'from-sky-900/70 to-cyan-950 border-sky-400/45', pan: -0.15 },
  { id: 'cacao', labelVi: 'Bột Cacao', labelEn: 'Cacao', emoji: '🍫', color: 'from-purple-950 to-amber-950 border-amber-400/45', pan: 0.15 },
  { id: 'cashew', labelVi: 'Điều Muối', labelEn: 'Cashews', emoji: '🥜', color: 'from-orange-900/80 to-amber-950 border-orange-400/50', pan: 0.45 },
  { id: 'granola', labelVi: 'Granola', labelEn: 'Granola', emoji: '🥣', color: 'from-emerald-900/80 to-emerald-950 border-emerald-400/50', pan: 0.75 },
];

interface Recipe {
  id: string;
  nameVi: string;
  nameEn: string;
  emoji: string;
  steps: IngredientId[];
  points: number;
  minStage: number;
}

const RECIPES: Recipe[] = [
  { id: 'black', nameVi: 'Espresso Đen Đá', nameEn: 'Iced Espresso', emoji: '🖤', steps: ['espresso', 'ice'], points: 65, minStage: 1 },
  { id: 'phin_sua', nameVi: 'Phin Sữa Đá ROAR', nameEn: 'Phin Milk Coffee', emoji: '🧋', steps: ['espresso', 'milk', 'ice'], points: 95, minStage: 1 },
  { id: 'combo_dieu', nameVi: 'Cà Phê + Điều Muối', nameEn: 'Coffee & Cashews', emoji: '🥜', steps: ['espresso', 'cashew'], points: 85, minStage: 1 },
  { id: 'mocha', nameVi: 'Mocha Cacao Nóng', nameEn: 'Hot Cacao Mocha', emoji: '🍫', steps: ['espresso', 'cacao', 'milk'], points: 115, minStage: 2 },
  { id: 'granola_bowl', nameVi: 'Granola & Hạt Điều', nameEn: 'Granola Nut Bowl', emoji: '🥗', steps: ['granola', 'cashew', 'milk'], points: 120, minStage: 2 },
  { id: 'royal_set', nameVi: 'Combo VIP Tây Nguyên', nameEn: 'Highlands VIP Set', emoji: '👑', steps: ['espresso', 'cacao', 'cashew', 'granola'], points: 165, minStage: 3 },
];

const DIFFS: Record<DifficultyKey, { labelVi: string; labelEn: string; patienceSec: number; showHint: boolean; mult: number; shiftDuration: number }> = {
  easy: { labelVi: 'Dễ · Nhập Môn', labelEn: 'Easy', patienceSec: 22, showHint: true, mult: 1.0, shiftDuration: 55 },
  normal: { labelVi: 'Thường', labelEn: 'Normal', patienceSec: 17, showHint: true, mult: 1.25, shiftDuration: 55 },
  pro: { labelVi: 'Cao Thủ', labelEn: 'Pro', patienceSec: 13, showHint: false, mult: 1.55, shiftDuration: 50 },
  master: { labelVi: 'Giờ Cao Điểm', labelEn: 'Rush Hour', patienceSec: 10, showHint: false, mult: 1.9, shiftDuration: 45 },
};

const SHIFTS = [
  { stage: 1, nameVi: 'Ca Sáng Êm Dịu', nameEn: 'Morning Warmup', goalServed: 5, slots: 2 },
  { stage: 2, nameVi: 'Giờ Cà Phê Văn Phòng', nameEn: 'Office Brew Rush', goalServed: 7, slots: 3 },
  { stage: 3, nameVi: 'Quầy Hạt & Cacao VIP', nameEn: 'Nuts & Cacao Lounge', goalServed: 8, slots: 3 },
  { stage: 4, nameVi: 'Cao Điểm Cuối Tuần', nameEn: 'Weekend Flagship', goalServed: 10, slots: 3 },
  { stage: 5, nameVi: 'Siêu Barista ROAR', nameEn: 'Master Barista Shift', goalServed: 12, slots: 3 },
];

const CUSTOMER_AVATARS = ['👩‍💼', '🧑‍💻', '👨‍🎨', '👩‍🎓', '🧑‍🍳', '🧔‍♂️', '👩'];

interface CustomerSlot {
  uid: number;
  avatar: string;
  recipe: Recipe;
  patience: number;
  maxPatience: number;
}

export const RoarRhythmChefGame: React.FC<RoarRhythmChefGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 320);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [stageIdx, setStageIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [servedInShift, setServedInShift] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DIFFS.easy.shiftDuration);
  const [combo, setCombo] = useState(0);
  const [feverSec, setFeverSec] = useState(0);
  const [customers, setCustomers] = useState<CustomerSlot[]>([]);
  const [tray, setTray] = useState<IngredientId[]>([]);
  const [banner, setBanner] = useState('');
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('dnb');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const uidRef = useRef(1);
  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;
  const scoreRef = useRef(score);
  scoreRef.current = score;

  const spawnCustomer = useCallback((stIdx: number, diffKey: DifficultyKey): CustomerSlot => {
    const eligible = RECIPES.filter((r) => r.minStage <= stIdx + 1);
    const recipe = eligible[Math.floor(Math.random() * eligible.length)];
    const maxP = Math.max(8, DIFFS[diffKey].patienceSec - stIdx * 1.4);
    return {
      uid: uidRef.current++,
      avatar: CUSTOMER_AVATARS[Math.floor(Math.random() * CUSTOMER_AVATARS.length)],
      recipe,
      patience: maxP,
      maxPatience: maxP,
    };
  }, []);

  const startShift = useCallback(
    (idx: number, resetScore: boolean, chosenDiff?: DifficultyKey) => {
      const activeDiff = chosenDiff || difficulty;
      if (chosenDiff) setDifficulty(chosenDiff);
      const shift = SHIFTS[idx] || SHIFTS[0];
      const initialCustomers = Array.from({ length: shift.slots }, () => spawnCustomer(idx, activeDiff));

      setStageIdx(idx);
      if (resetScore) {
        setScore(0);
        scoreRef.current = 0;
        setCombo(0);
        setClaimed(false);
      }
      setServedInShift(0);
      setTimeLeft(DIFFS[activeDiff].shiftDuration);
      setFeverSec(0);
      setCustomers(initialCustomers);
      setTray([]);
      setPhase('playing');
      setBanner('');
      setShowFx(false);
      setClaimError('');

      stereoArcadeAudio.unlock();
      stereoArcadeAudio.chefBell();
      stereoArcadeAudio.startBgm(bgmTrack);
    },
    [bgmTrack, difficulty, spawnCustomer],
  );

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  // Shift countdown + customer patience ticker (10Hz)
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        if (next <= 0) {
          setPhase('gameover');
          stereoArcadeAudio.stopBgm();
          const finalSc = scoreRef.current;
          const nextBest = Math.max(bestRef.current, finalSc);
          setBestScore(nextBest);
          onSaveRef.current?.({
            currentLevel: stageIdx + 1,
            maxLevel: Math.max(Number(savedProgress?.max_level || 1), stageIdx + 1),
            bestScore: nextBest,
          });
          if (finalSc >= minScoreToWin) {
            stereoArcadeAudio.victoryFanfare();
            setShowFx(true);
          } else {
            stereoArcadeAudio.gameOverTone();
          }
        }
        return next;
      });

      setFeverSec((f) => Math.max(0, +(f - 0.1).toFixed(1)));

      setCustomers((prev) =>
        prev.map((c) => {
          const nextP = c.patience - 0.1;
          if (nextP <= 0) {
            setCombo(0);
            stereoArcadeAudio.chefMistake();
            setBanner(isVi ? 'Khách chờ lâu quá đã rời đi!' : 'Customer left impatiently!');
            window.setTimeout(() => setBanner(''), 1200);
            return spawnCustomer(stageIdx, difficulty);
          }
          return { ...c, patience: nextP };
        }),
      );
    }, 100);
    return () => window.clearInterval(timer);
  }, [difficulty, isVi, minScoreToWin, phase, savedProgress?.max_level, spawnCustomer, stageIdx]);

  // Identify the priority customer (lowest patience) for optional Easy-mode next-ingredient hint
  const priorityCustomer = customers.length
    ? customers.reduce((min, c) => (c.patience / c.maxPatience < min.patience / min.maxPatience ? c : min), customers[0])
    : null;

  const hintedNextIngredient: IngredientId | null = (() => {
    if (!DIFFS[difficulty].showHint || !priorityCustomer) return null;
    // Check if current tray is a prefix of any customer; if so, guide next step of that customer!
    const matchingPrefixCustomer = customers.find((c) =>
      tray.every((ing, i) => c.recipe.steps[i] === ing),
    );
    const target = matchingPrefixCustomer || priorityCustomer;
    return target.recipe.steps[tray.length] || null;
  })();

  const handleStationTap = (station: Station) => {
    if (phase !== 'playing') return;
    if (tray.length >= 4) {
      stereoArcadeAudio.chefMistake();
      return;
    }

    const nextTray = [...tray, station.id];
    stereoArcadeAudio.chefPrep(station.pan, nextTray.length - 1);

    // Check if nextTray EXACTLY completes any waiting customer's order (order-flexible or exact!)
    const exactMatchIdx = customers.findIndex(
      (c) =>
        c.recipe.steps.length === nextTray.length &&
        c.recipe.steps.every((step, i) => step === nextTray[i]),
    );

    if (exactMatchIdx >= 0) {
      const servedCustomer = customers[exactMatchIdx];
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const isFever = feverSec > 0 || nextCombo >= 3;
      if (nextCombo >= 3 && feverSec <= 0) {
        setFeverSec(8);
        stereoArcadeAudio.suikaFever();
      }
      const speedBonus = Math.round((servedCustomer.patience / servedCustomer.maxPatience) * 35);
      const gained = Math.round(
        (servedCustomer.recipe.points + speedBonus + nextCombo * 12) * DIFFS[difficulty].mult * (isFever ? 2 : 1),
      );
      const newTotal = score + gained;
      setScore(newTotal);
      scoreRef.current = newTotal;
      setTray([]);

      const pan = exactMatchIdx === 0 ? -0.5 : exactMatchIdx === 2 ? 0.5 : 0;
      stereoArcadeAudio.chefServe(pan, nextCombo);
      setBanner(
        isVi
          ? `🔔 Phục vụ ${servedCustomer.recipe.nameVi}! +${gained}${isFever ? ' (2X FEVER!)' : ''}`
          : `🔔 Served ${servedCustomer.recipe.nameEn}! +${gained}${isFever ? ' (2X FEVER!)' : ''}`,
      );
      window.setTimeout(() => setBanner(''), 1300);

      const nextServed = servedInShift + 1;
      setServedInShift(nextServed);

      const shift = SHIFTS[stageIdx] || SHIFTS[0];
      if (nextServed >= shift.goalServed) {
        const shiftBonus = Math.round((110 + Math.round(timeLeft) * 4) * DIFFS[difficulty].mult);
        const finalSc = newTotal + shiftBonus;
        setScore(finalSc);
        scoreRef.current = finalSc;
        const nextBest = Math.max(bestRef.current, finalSc);
        setBestScore(nextBest);
        onSaveRef.current?.({
          currentLevel: stageIdx + 1,
          maxLevel: Math.max(Number(savedProgress?.max_level || 1), stageIdx + 2),
          bestScore: nextBest,
        });
        stereoArcadeAudio.victoryFanfare();
        setShowFx(true);
        if (stageIdx + 1 < SHIFTS.length) {
          setPhase('stageclear');
        } else {
          setPhase('gameover');
          stereoArcadeAudio.stopBgm();
        }
        return;
      }

      // Replace served customer with a fresh VIP
      setCustomers((prev) => prev.map((c, i) => (i === exactMatchIdx ? spawnCustomer(stageIdx, difficulty) : c)));
      return;
    }

    // Check if tray still matches prefix of at least one customer
    const stillValidPrefix = customers.some((c) => nextTray.every((ing, i) => c.recipe.steps[i] === ing));
    if (!stillValidPrefix) {
      stereoArcadeAudio.chefMistake();
      setCombo(0);
      setTray([]);
      setBanner(isVi ? 'Sai công thức! Khay đã được dọn nhanh.' : 'Wrong ingredient! Tray cleared.');
      window.setTimeout(() => setBanner(''), 1100);
      return;
    }

    setTray(nextTray);
  };

  const currentShift = SHIFTS[stageIdx] || SHIFTS[0];
  const qualified = score >= minScoreToWin;

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, score);
      setClaimed(true);
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Could not claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="w-full max-w-[780px] mx-auto flex flex-col items-center gap-2.5 select-none">
      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={(t) => {
          setBgmTrack(t);
          if (phase === 'playing') stereoArcadeAudio.startBgm(t);
        }}
        onToggleMute={() => {
          const next = !stereoArcadeAudio.isMuted();
          stereoArcadeAudio.setMuted(next);
          setMuted(next);
        }}
      />

      {/* Top Barista Telemetry Strip */}
      <div className="w-full grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Điểm Quầy' : 'Counter Pts'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-[#FDE68A] tabular-nums">{score}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Đã Phục Vụ' : 'Served'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-emerald-300 tabular-nums">
            {servedInShift}/{currentShift.goalServed}
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Thời Gian' : 'Time Left'}</div>
          <div className={`font-mono text-base sm:text-lg font-black tabular-nums ${timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
            {Math.ceil(timeLeft)}s
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Combo / Ca' : 'Combo / Shift'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-amber-300 inline-flex items-center gap-1 tabular-nums">
            {feverSec > 0 && <Flame className="w-3.5 h-3.5 text-amber-400" />}
            x{Math.max(1, combo)} · C{stageIdx + 1}
          </div>
        </div>
      </div>

      {/* Flagship ROAR Cafe Counter Arena */}
      <div className="relative w-full min-h-[450px] rounded-2xl overflow-hidden border-2 border-[#C6A667]/40 bg-gradient-to-b from-[#082619] via-[#04180F] to-[#120B06] shadow-2xl p-3.5 sm:p-5 flex flex-col justify-between gap-3">
        {showFx && <FireworksOverlay active={showFx} />}

        {/* Counter Header */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-black text-[#FDE68A] tracking-wide">
            ☕ {isVi ? `CA ${stageIdx + 1}: ${currentShift.nameVi}` : `SHIFT ${stageIdx + 1}: ${currentShift.nameEn}`}
          </span>
          {feverSec > 0 ? (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#081A10] font-black text-[11px] animate-pulse">
              🔥 HAPPY HOUR 2X ({feverSec.toFixed(0)}s)
            </span>
          ) : (
            <span className="text-white/60 text-[11px] font-semibold">
              {isVi ? 'Đạt Combo x3 để bật 2X Điểm!' : 'Hit x3 Combo for 2X Fever!'}
            </span>
          )}
        </div>

        {banner && (
          <div className="pointer-events-none absolute top-11 inset-x-4 z-20 flex justify-center">
            <div className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs shadow-xl">
              {banner}
            </div>
          </div>
        )}

        {/* Waiting VIP Customers Row */}
        <div className={`grid gap-2.5 ${customers.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {customers.map((c) => {
            const ratio = Math.max(0, Math.min(1, c.patience / c.maxPatience));
            const matchesPrefix = tray.length > 0 && tray.every((ing, i) => c.recipe.steps[i] === ing);
            return (
              <div
                key={c.uid}
                className={`rounded-2xl p-2.5 sm:p-3 border transition-all flex flex-col items-center text-center ${
                  matchesPrefix
                    ? 'bg-[#C6A667]/20 border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.25)]'
                    : 'bg-black/35 border-white/15'
                }`}
              >
                <div className="text-3xl sm:text-4xl mb-1">{c.avatar}</div>
                <div className="text-[11px] sm:text-xs font-black text-[#FDE68A] leading-tight line-clamp-1">
                  {c.recipe.emoji} {isVi ? c.recipe.nameVi : c.recipe.nameEn}
                </div>

                {/* Step-by-step recipe sequence */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
                  {c.recipe.steps.map((stepId, idx) => {
                    const st = STATIONS.find((x) => x.id === stepId)!;
                    const done = matchesPrefix && idx < tray.length;
                    const isNext = matchesPrefix && idx === tray.length;
                    return (
                      <span
                        key={idx}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-sm sm:text-base flex items-center justify-center border transition-all ${
                          done
                            ? 'bg-emerald-500/35 border-emerald-400 scale-95'
                            : isNext
                              ? 'bg-[#FDE047]/30 border-[#FDE047] scale-110 shadow'
                              : 'bg-white/10 border-white/15'
                        }`}
                        title={isVi ? st.labelVi : st.labelEn}
                      >
                        {st.emoji}
                      </span>
                    );
                  })}
                </div>

                {/* Patience Bar */}
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mt-2.5">
                  <div
                    className={`h-full transition-all duration-100 ${
                      ratio > 0.5 ? 'bg-emerald-400' : ratio > 0.25 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${ratio * 100}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Serving Tray */}
        <div className="rounded-xl bg-[#1A1008]/90 border border-[#C6A667]/35 px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667] shrink-0">
              {isVi ? 'Khay pha chế:' : 'Serving Tray:'}
            </span>
            <div className="flex items-center gap-1.5">
              {tray.length === 0 ? (
                <span className="text-xs text-white/45 italic">
                  {isVi ? 'Chạm nguyên liệu bên dưới theo đúng thứ tự...' : 'Tap ingredients below in order...'}
                </span>
              ) : (
                tray.map((id, i) => {
                  const st = STATIONS.find((x) => x.id === id)!;
                  return (
                    <span
                      key={i}
                      className="px-2 py-1 rounded-lg bg-[#C6A667]/25 border border-[#FDE68A]/50 text-xs font-bold text-white inline-flex items-center gap-1"
                    >
                      {st.emoji} <span className="hidden sm:inline">{isVi ? st.labelVi : st.labelEn}</span>
                    </span>
                  );
                })
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={tray.length === 0 || phase !== 'playing'}
            onClick={() => {
              setTray([]);
              stereoArcadeAudio.uiClick();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-rose-500/30 disabled:opacity-35 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isVi ? 'Dọn khay' : 'Clear'}
          </button>
        </div>

        {/* 6 Interactive Barista Ingredient Stations */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {STATIONS.map((st) => {
            const isHinted = phase === 'playing' && hintedNextIngredient === st.id;
            return (
              <button
                key={st.id}
                type="button"
                disabled={phase !== 'playing'}
                onClick={() => handleStationTap(st)}
                className={`relative py-3 px-2 rounded-2xl bg-gradient-to-b ${st.color} border-2 flex flex-col items-center justify-center gap-1 text-white transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
                  isHinted ? 'ring-2 ring-[#FDE047] shadow-[0_0_20px_rgba(253,224,71,0.45)] -translate-y-0.5' : 'hover:-translate-y-0.5'
                }`}
              >
                {isHinted && (
                  <span className="absolute -top-2 right-1.5 px-1.5 py-0.5 rounded-full bg-[#FDE047] text-[#081A10] text-[9px] font-black shadow">
                    {isVi ? 'CHỌN' : 'NEXT'}
                  </span>
                )}
                <span className="text-2xl sm:text-3xl drop-shadow">{st.emoji}</span>
                <span className="text-[11px] font-black tracking-tight">{isVi ? st.labelVi : st.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white">
            <div className="text-3xl mb-1.5">☕ 🧋 🥜 🍫</div>
            <h3 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR RHYTHM CHEF · ĐỨNG QUẦY BARISTA' : 'ROAR RHYTHM CHEF · CAFE COUNTER'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md mt-1.5">
              {isVi
                ? 'Chạm đúng thứ tự nguyên liệu để pha Phin Sữa Đá, Mocha Cacao & đóng gói Điều Rang Muối, Granola cho khách VIP! Cấp Dễ có gợi ý sáng viền vàng siêu thân thiện.'
                : 'Tap ingredients in order to craft Phin Milk Coffee, Hot Cacao Mocha & ROAR Cashew/Granola sets! Easy mode highlights the next ingredient for instant fun.'}
            </p>

            <div className="mt-4 w-full max-w-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667] mb-1.5">
                {isVi ? 'Chọn cấp độ (Mặc định: Dễ)' : 'Select Difficulty (Default: Easy)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.keys(DIFFS) as DifficultyKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDifficulty(key)}
                    className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      difficulty === key
                        ? 'bg-[#C6A667] text-[#081A10] border-[#FDE68A]'
                        : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    {isVi ? DIFFS[key].labelVi : DIFFS[key].labelEn}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startShift(0, true)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'MỞ QUẦY PHỤC VỤ' : 'OPEN COUNTER'}
            </button>
          </div>
        )}

        {/* Stage Clear Overlay */}
        {phase === 'stageclear' && (
          <div className="absolute inset-0 z-20 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-12 h-12 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? `HOÀN THÀNH CA ${stageIdx + 1}: ${currentShift.nameVi.toUpperCase()}!` : `SHIFT ${stageIdx + 1} COMPLETE!`}
            </h4>
            <p className="text-sm text-emerald-300 font-bold mt-1">
              {score} {isVi ? 'điểm' : 'pts'} · {isVi ? `Còn dư ${Math.ceil(timeLeft)}s` : `${Math.ceil(timeLeft)}s left`}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startShift(stageIdx + 1, false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? `Tiếp Ca ${stageIdx + 2}: ${SHIFTS[stageIdx + 1].nameVi}` : `Next Shift ${stageIdx + 2}`}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {isVi ? 'Nhận Quà Ngay' : 'Claim Prize'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 bg-[#02120B]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {stageIdx === SHIFTS.length - 1 && servedInShift >= currentShift.goalServed
                ? isVi ? 'SIÊU BARISTA FLAGSHIP ROAR!' : 'ROAR MASTER BARISTA!'
                : isVi ? 'HẾT CA PHỤC VỤ' : 'SHIFT COMPLETE'}
            </h4>
            <div className="mt-1.5 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi ? 'Thành tích tuyệt vời · Mở quà ROAR ngay!' : 'Qualified for a real ROAR reward!'
                : isVi ? `Cần tối thiểu ${minScoreToWin} điểm để mở quà.` : `Reach at least ${minScoreToWin} pts to claim.`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-md"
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
              <button
                type="button"
                onClick={() => startShift(0, true)}
                className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Mở ca lại' : 'Play Again'}
              </button>
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
