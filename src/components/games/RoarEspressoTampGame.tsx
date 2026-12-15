import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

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

interface ShiftSpec {
  nameVi: string;
  nameEn: string;
  orders: number;
  toleranceKg: number;
  fillSpeed: number;
  noteVi: string;
  noteEn: string;
}

const SHIFTS: ShiftSpec[] = [
  { nameVi: 'Ca Sáng Mở Quán', nameEn: 'Morning Opening Shift', orders: 5, toleranceKg: 2.2, fillSpeed: 0.42, noteVi: 'Nhấn giữ nén chuẩn lực 15kg trong vùng vàng (±2.2kg)', noteEn: 'Hold & release near 15kg target (±2.2kg tolerance)' },
  { nameVi: 'Cao Điểm Công Sở', nameEn: 'Office Rush Hour', orders: 6, toleranceKg: 1.7, fillSpeed: 0.56, noteVi: 'Vùng vàng hẹp hơn (±1.7kg) · 6 ly Espresso liên tiếp', noteEn: 'Tighter ±1.7kg sweet spot · 6 consecutive shots' },
  { nameVi: 'Quầy Bar Specialty', nameEn: 'Specialty Barista Lab', orders: 6, toleranceKg: 1.35, fillSpeed: 0.68, noteVi: 'Lực nén chuẩn 13–18kg thay đổi theo từng dòng hạt', noteEn: 'Target tamp force shifts (13–18kg) per bean origin' },
  { nameVi: 'Giải Vô Địch Barista', nameEn: 'National Barista Cup', orders: 7, toleranceKg: 1.05, fillSpeed: 0.82, noteVi: 'Cần tay nén cực chuẩn · Chuỗi Perfect nhân điểm x2', noteEn: 'Precision pressure · Perfect streaks trigger x2 bonus' },
  { nameVi: 'Cực Phẩm Tiger Crema', nameEn: 'Master Tiger Crema', orders: 8, toleranceKg: 0.85, fillSpeed: 0.96, noteVi: '8 shot đẳng cấp Master · Chuẩn từng 0.1kg!', noteEn: '8 Master-grade shots · Pinpoint 0.1kg precision!' },
];

const DRINKS = [
  { vi: 'Double Espresso Robusta', en: 'Double Espresso Robusta', targetKg: 15.0 },
  { vi: 'Ristretto Arabica Cầu Đất', en: 'Cau Dat Arabica Ristretto', targetKg: 16.5 },
  { vi: 'Flat White Sữa Yến Mạch', en: 'Oat Milk Flat White', targetKg: 14.0 },
  { vi: 'Cà Phê Muối Kem Béo', en: 'Hue Salted Cream Espresso', targetKg: 15.5 },
  { vi: 'Lungo Hương Hoa Nhài', en: 'Jasmine Floral Lungo', targetKg: 13.5 },
  { vi: 'Signature ROAR Gold Shot', en: 'Signature ROAR Gold Shot', targetKg: 17.0 },
];

export const RoarEspressoTampGame: React.FC<GameProps> = ({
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
  const isVi = lang === 'vi';
  const rafRef = useRef<number | null>(null);
  const pressingRef = useRef(false);
  const kgRef = useRef(0);

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [orderIdx, setOrderIdx] = useState(0);
  const [currentDrink, setCurrentDrink] = useState(DRINKS[0]);
  const [currentKg, setCurrentKg] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [streak, setStreak] = useState(0);
  const [hp, setHp] = useState(3);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'gold' | 'emerald' | 'rose' } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = SHIFTS[Math.min(SHIFTS.length - 1, Math.max(0, stage - 1))];

  const pickDrink = (stageNum: number, idx: number) => {
    if (stageNum <= 2) return { ...DRINKS[idx % DRINKS.length], targetKg: 15.0 };
    return DRINKS[(idx + stageNum) % DRINKS.length];
  };

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(SHIFTS.length, targetStage));
    pressingRef.current = false;
    kgRef.current = 0;
    setStage(clamped);
    setOrderIdx(0);
    setCurrentDrink(pickDrink(clamped, 0));
    setCurrentKg(0);
    setHp(3);
    setStreak(0);
    setFeedback(null);
    if (resetScore) setScore(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const step = () => {
      if (pressingRef.current) {
        kgRef.current = Math.min(24, kgRef.current + spec.fillSpeed);
        setCurrentKg(Math.round(kgRef.current * 10) / 10);
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, spec.fillSpeed]);

  const handlePressStart = () => {
    if (phase !== 'playing') return;
    kgRef.current = 0;
    setCurrentKg(0);
    pressingRef.current = true;
    gameSound.tick();
  };

  const handlePressEnd = () => {
    if (phase !== 'playing' || !pressingRef.current) return;
    pressingRef.current = false;
    const finalKg = Math.round(kgRef.current * 10) / 10;
    const diff = Math.abs(finalKg - currentDrink.targetKg);
    const isPerfect = diff <= spec.toleranceKg * 0.42;
    const isGood = diff <= spec.toleranceKg;

    let nextScore = score;
    let nextHp = hp;
    let nextStreak = streak;

    if (isPerfect) {
      nextStreak += 1;
      const pts = (120 + stage * 20) * (nextStreak >= 3 ? 2 : 1);
      nextScore += pts;
      setFeedback({ text: `PERFECT ${finalKg.toFixed(1)}kg · +${pts}`, tone: 'gold' });
      gameSound.perfectTimingHit(nextStreak + 2);
    } else if (isGood) {
      nextStreak += 1;
      const pts = 75 + stage * 15;
      nextScore += pts;
      setFeedback({ text: `GOOD ${finalKg.toFixed(1)}kg · +${pts}`, tone: 'emerald' });
      gameSound.coin();
    } else {
      nextStreak = 0;
      nextHp -= 1;
      setFeedback({
        text: isVi
          ? `${finalKg.toFixed(1)}kg — ${finalKg < currentDrink.targetKg ? 'Nén nhẹ tay quá!' : 'Nén quá lực!'}`
          : `${finalKg.toFixed(1)}kg — ${finalKg < currentDrink.targetKg ? 'Under-tamped!' : 'Over-tamped!'}`,
        tone: 'rose',
      });
      gameSound.catchBad();
    }

    setScore(nextScore);
    setStreak(nextStreak);
    setHp(nextHp);

    if (nextHp <= 0) {
      const newBest = Math.max(bestScore, nextScore);
      setBestScore(newBest);
      onSaveProgress?.({ currentLevel: stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
      setPhase('ended');
      return;
    }

    const nextOrder = orderIdx + 1;
    if (nextOrder >= spec.orders) {
      const bonus = nextHp * 60 + stage * 80;
      const grand = nextScore + bonus;
      setScore(grand);
      setOrderIdx(nextOrder);
      const nextMax = Math.max(maxStage, Math.min(SHIFTS.length, stage + 1));
      setMaxStage(nextMax);
      const newBest = Math.max(bestScore, grand);
      setBestScore(newBest);
      onSaveProgress?.({
        currentLevel: Math.min(SHIFTS.length, stage + 1),
        maxLevel: nextMax,
        bestScore: newBest,
        incrementPlay: true,
      });
      gameSound.stageClearFanfare(stage);
      setPhase(stage >= SHIFTS.length ? 'ended' : 'stageClear');
    } else {
      setOrderIdx(nextOrder);
      setCurrentDrink(pickDrink(stage, nextOrder));
      kgRef.current = 0;
      setCurrentKg(0);
    }
  };

  const handleClaim = async (usePoints: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(usePoints, score);
      if (res?.reward) {
        setWonReward(res.reward);
        gameSound.win();
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleDemo = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1500) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  const pct = Math.min(100, (currentKg / 24) * 100);
  const zoneLeftPct = Math.max(0, ((currentDrink.targetKg - spec.toleranceKg) / 24) * 100);
  const zoneWidthPct = Math.min(100 - zoneLeftPct, ((spec.toleranceKg * 2) / 24) * 100);
  const targetPct = (currentDrink.targetKg / 24) * 100;

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#1a130b] to-[#0d0905] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={orderIdx}
        progressTarget={spec.orders}
        unitLabel="shots"
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 font-bold text-orange-300">
              <Flame className="h-3.5 w-3.5" /> Streak x{streak}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-rose-300">{'❤'.repeat(Math.max(0, hp))}</span>
          <span className="text-white/60">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      <div className="relative mx-auto max-w-[460px] rounded-2xl border border-amber-500/20 bg-[#140e08] p-5 text-center space-y-5 overflow-hidden">
        <div>
          <p className="text-xs font-semibold text-amber-300/80">
            {isVi ? `Đơn #${orderIdx + 1}/${spec.orders}` : `Order #${orderIdx + 1}/${spec.orders}`}
          </p>
          <h4 className="text-lg font-black text-white mt-0.5">
            {isVi ? currentDrink.vi : currentDrink.en}
          </h4>
          <p className="text-xs text-white/70 mt-1 tabular-nums">
            {isVi ? 'Lực nén mục tiêu:' : 'Target Tamp Force:'}{' '}
            <strong className="text-amber-300 text-sm">{currentDrink.targetKg.toFixed(1)} kg</strong>{' '}
            (±{spec.toleranceKg.toFixed(1)} kg)
          </p>
        </div>

        {/* Live Pressure Scale Bar */}
        <div className="space-y-2">
          <div className="text-3xl font-mono font-black tabular-nums text-amber-200">
            {currentKg.toFixed(1)} <span className="text-sm font-semibold text-white/60">kg</span>
          </div>
          <div className="relative h-8 w-full rounded-xl bg-white/10 overflow-hidden border border-white/15">
            {/* Sweet spot */}
            <div
              className="absolute top-0 bottom-0 bg-emerald-500/35 border-x border-emerald-400"
              style={{ left: `${zoneLeftPct}%`, width: `${zoneWidthPct}%` }}
            />
            {/* Exact target line */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-yellow-300 z-10"
              style={{ left: `${targetPct}%` }}
            />
            {/* Current force bar */}
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 transition-none"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-white/45">
            <span>0 kg</span>
            <span>12 kg</span>
            <span>24 kg</span>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-bold ${
              feedback.tone === 'gold'
                ? 'text-yellow-300'
                : feedback.tone === 'emerald'
                  ? 'text-emerald-300'
                  : 'text-rose-400'
            }`}
          >
            {feedback.text}
          </p>
        )}

        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            handlePressStart();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            handlePressEnd();
          }}
          onPointerLeave={() => {
            if (pressingRef.current) handlePressEnd();
          }}
          className="w-full py-4 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#E5C67E] to-[#B8924F] text-[#1a1104] font-black text-sm shadow-lg active:scale-[0.98] transition-transform select-none touch-none cursor-pointer disabled:opacity-40"
        >
          {isVi ? 'NHẤN GIỮ ĐỂ NÉN — THẢ ĐÚNG VÙNG XANH' : 'PRESS & HOLD TO TAMP — RELEASE IN GREEN ZONE'}
        </button>

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/78 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#1a1004] shadow-lg">
              <Coffee className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Nén Cà Phê 15kg' : 'ROAR Barista Tamp Pro'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Nhấn giữ nút nén lực cho tới khi kim chạm đúng vùng xanh mục tiêu rồi thả tay để chiết xuất lớp Crema hoàn hảo!'
                : 'Hold to build portafilter tamp force and release inside the green sweet spot for golden tiger-stripe crema!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Vào Ca ${stage}` : `Start Shift ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 3 ? 3 : hp === 2 ? 2 : 1}
            bonusText={`+${hp * 60 + stage * 80} pts`}
            nextPreview={isVi ? SHIFTS[stage]?.nameVi : SHIFTS[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/84 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {hp > 0 ? (isVi ? 'Nghệ Nhân Nén Cà Phê!' : 'Master Tamp Barista!') : isVi ? 'Hỏng Quá Nhiều Shot!' : 'Shift Ended!'}
            </h3>
            <p className="mt-1 font-mono text-base font-bold text-amber-300">{score.toLocaleString()} pts</p>

            {wonReward ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200">
                {isVi ? wonReward.label_vi : wonReward.label_en}
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {remainingFreeToday > 0 ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40 cursor-pointer"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chơi lại Ca 1' : 'Replay Shift 1'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoarEspressoTampGame;
