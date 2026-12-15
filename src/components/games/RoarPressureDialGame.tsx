import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Gauge, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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

interface EspressoOrder {
  nameVi: string;
  nameEn: string;
  minBar: number;
  maxBar: number;
  targetMl: number;
  volatility: number;
  noteVi: string;
  noteEn: string;
}

const ORDERS: EspressoOrder[] = [
  { nameVi: 'Espresso Cổ Điển 9-Bar', nameEn: 'Classic 9-Bar Espresso', minBar: 7.9, maxBar: 10.1, targetMl: 34, volatility: 0.95, noteVi: 'Vùng vàng rộng 7.9–10.1 Bar · Làm quen van áp', noteEn: 'Wide 7.9–10.1 Bar sweet spot · Warm up valve' },
  { nameVi: 'Ristretto Đậm Đặc Bazan', nameEn: 'Basalt Ristretto', minBar: 8.2, maxBar: 9.8, targetMl: 30, volatility: 1.25, noteVi: 'Áp dao động mạnh hơn · Giữ đều lớp Crema', noteEn: 'Higher pressure wave · Hold steady Crema' },
  { nameVi: 'Double Crema Robusta Honey', nameEn: 'Double Crema Honey', minBar: 8.35, maxBar: 9.65, targetMl: 42, volatility: 1.45, noteVi: 'Chiết xuất 42ml · Giữ chuẩn 3s bật Fever x2', noteEn: '42ml pull · Hold sweet spot 3s for Fever x2' },
  { nameVi: 'Single Origin Cầu Đất SOE', nameEn: 'Cau Dat Single Origin', minBar: 8.5, maxBar: 9.5, targetMl: 40, volatility: 1.7, noteVi: 'Vùng hẹp 8.5–9.5 Bar · Thử thách Barista!', noteEn: 'Tight 8.5–9.5 Bar zone · Pro Barista test!' },
  { nameVi: 'ROAR Reserve Signature Shot', nameEn: 'ROAR Reserve Signature', minBar: 8.6, maxBar: 9.4, targetMl: 46, volatility: 1.95, noteVi: 'Màn cuối 9-Bar chuẩn SCA · Điểm thưởng x2!', noteEn: 'Final SCA 9-Bar signature · Bonus multiplier!' },
];

export const RoarPressureDialGame: React.FC<GameProps> = ({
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
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'STAGE_CLEAR' | 'GAME_OVER'>('TITLE_MENU');
  const [orderIdx, setOrderIdx] = useState<number>(() => Math.max(0, Math.min(ORDERS.length - 1, (savedProgress?.current_level || 1) - 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(ORDERS.length, savedProgress?.max_level || 1)));
  const [pressure, setPressure] = useState(4.5);
  const [yieldMl, setYieldMl] = useState(0);
  const [quality, setQuality] = useState(100);
  const [score, setScore] = useState(0);
  const [sweetStreakSec, setSweetStreakSec] = useState(0);
  const [feverActive, setFeverActive] = useState(false);
  const [pumping, setPumping] = useState(false);
  const [shotNote, setShotNote] = useState('');
  const [lastShotBonus, setLastShotBonus] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const pumpingRef = useRef(false);
  const pressureRef = useRef(4.5);
  const yieldRef = useRef(0);
  const qualityRef = useRef(100);
  const orderIdxRef = useRef(orderIdx);
  const scoreRef = useRef(0);
  const sweetSecRef = useRef(0);
  const feverRef = useRef(false);

  const currentOrder = ORDERS[orderIdx] || ORDERS[0];

  useEffect(() => {
    pumpingRef.current = pumping;
  }, [pumping]);

  // Allow holding Spacebar on desktop
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPumping(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setPumping(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const ord = ORDERS[orderIdxRef.current] || ORDERS[0];

      const wave = Math.sin(now / 360) * 1.55 * ord.volatility;
      const deltaBar = (pumpingRef.current ? 7.8 : -6.3) * dt + wave * dt;
      pressureRef.current = Math.max(0, Math.min(15, pressureRef.current + deltaBar));

      const inSweet = pressureRef.current >= ord.minBar && pressureRef.current <= ord.maxBar;
      if (inSweet) {
        sweetSecRef.current += dt;
        if (!feverRef.current && sweetSecRef.current >= 2.6) {
          feverRef.current = true;
          setFeverActive(true);
          gameSound.feverActivate();
        }
        yieldRef.current = Math.min(ord.targetMl, yieldRef.current + (feverRef.current ? 15.5 : 12.5) * dt);
        qualityRef.current = Math.min(100, qualityRef.current + 4.2 * dt);
      } else {
        sweetSecRef.current = Math.max(0, sweetSecRef.current - dt * 1.8);
        if (feverRef.current && sweetSecRef.current <= 0.2) {
          feverRef.current = false;
          setFeverActive(false);
        }
        if (pressureRef.current > 4) {
          yieldRef.current = Math.min(ord.targetMl, yieldRef.current + 4.2 * dt);
        }
        const dist =
          pressureRef.current < ord.minBar
            ? ord.minBar - pressureRef.current
            : pressureRef.current - ord.maxBar;
        qualityRef.current = Math.max(0, qualityRef.current - (6 + dist * 3.8) * dt);
      }

      setPressure(pressureRef.current);
      setYieldMl(yieldRef.current);
      setQuality(qualityRef.current);
      setSweetStreakSec(Math.floor(sweetSecRef.current));

      if (yieldRef.current >= ord.targetMl) {
        const feverMul = feverRef.current ? 1.5 : 1;
        const shotScore = Math.round((200 + qualityRef.current * 5) * feverMul);
        scoreRef.current += shotScore;
        setScore(scoreRef.current);
        setLastShotBonus(shotScore);
        setPumping(false);
        setShotNote(
          isEn
            ? `${ord.nameEn} pulled at ${Math.round(qualityRef.current)}% crema (+${shotScore} pts)`
            : `Chiết xuất ${ord.nameVi} đạt ${Math.round(qualityRef.current)}% Crema (+${shotScore}đ)`
        );

        const nextStageNum = Math.min(ORDERS.length, orderIdxRef.current + 2);
        const nextMax = Math.max(maxStage, nextStageNum);
        setMaxStage(nextMax);
        onSaveProgress?.({
          currentLevel: nextStageNum,
          maxLevel: Math.max(savedProgress?.max_level || 1, nextMax),
          bestScore: Math.max(savedProgress?.best_score || 0, scoreRef.current),
          incrementPlay: true,
        });
        gameSound.stageClearFanfare(orderIdxRef.current + 1);

        if (orderIdxRef.current >= ORDERS.length - 1) {
          setShowFireworks(true);
          setPhase('GAME_OVER');
        } else {
          setPhase('STAGE_CLEAR');
        }
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, isEn, maxStage, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

  const startStage = (stageNum: number, resetScore = false) => {
    const idx = Math.max(0, Math.min(ORDERS.length - 1, stageNum - 1));
    orderIdxRef.current = idx;
    pressureRef.current = 5.0;
    yieldRef.current = 0;
    qualityRef.current = 100;
    sweetSecRef.current = 0;
    feverRef.current = false;
    if (resetScore) {
      scoreRef.current = 0;
      setScore(0);
    }
    setOrderIdx(idx);
    setPressure(5.0);
    setYieldMl(0);
    setQuality(100);
    setSweetStreakSec(0);
    setFeverActive(false);
    setPumping(false);
    setShotNote('');
    setShowFireworks(false);
    setPhase('PLAYING');
    gameSound.tick();
  };

  const handleClaim = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
    } finally {
      setClaiming(false);
    }
  };

  const inZone = pressure >= currentOrder.minBar && pressure <= currentOrder.maxBar;
  const pctPressure = Math.min(100, Math.max(0, (pressure / 15) * 100));
  const minPct = (currentOrder.minBar / 15) * 100;
  const maxPct = (currentOrder.maxBar / 15) * 100;
  const fillPct = Math.min(100, (yieldMl / currentOrder.targetMl) * 100);

  return (
    <div className="relative rounded-2xl bg-[#111915] text-[#F8F5EF] border border-[#C6A667]/40 overflow-hidden shadow-xl">
      <FireworksOverlay active={showFireworks} />

      <div className="px-4 sm:px-6 py-3 bg-[#09100D] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
          <Gauge className="w-4 h-4" /> {isEn ? `Shot ${orderIdx + 1}/${ORDERS.length}` : `Màn ${orderIdx + 1}/${ORDERS.length}`}
        </span>
        <span>{isEn ? `Score: ${score.toLocaleString()}` : `Điểm: ${score.toLocaleString()}`}</span>
        <span className={feverActive ? 'text-yellow-300 font-black animate-pulse' : quality >= 75 ? 'text-emerald-300' : 'text-amber-300'}>
          {feverActive ? '⚡ CREMA FEVER x1.5' : `Crema: ${Math.round(quality)}%`}
        </span>
      </div>

      <div className="p-4 sm:p-6 min-h-[450px] flex flex-col items-center justify-center relative">
        <div className="w-full max-w-md">
          <StageProgressBar
            stage={orderIdx + 1}
            maxStage={maxStage}
            progressCurrent={Math.round(yieldMl)}
            progressTarget={currentOrder.targetMl}
            unitLabel="ml"
            challengeNote={isEn ? currentOrder.noteEn : currentOrder.noteVi}
            combo={sweetStreakSec >= 2 ? sweetStreakSec : undefined}
            feverActive={feverActive}
            isVi={!isEn}
            onSelectStage={phase !== 'PLAYING' ? (s) => startStage(s, true) : undefined}
            disabledSwitch={phase === 'PLAYING'}
          />
        </div>

        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4 py-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#C6A667]">
              ROAR ESPRESSO LAB · 5-STAGE 9-BAR DIAL
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? '9-Bar Espresso Pressure Master' : 'Săn Đỉnh Áp Suất 9-Bar ROAR'}
            </h3>
            <p className="text-sm text-white/80 leading-relaxed">
              {isEn
                ? 'Hold the valve button (or Spacebar) to lock extraction pressure in the golden 9-Bar zone across 5 signature shots. Hold steady 3s to ignite Crema Fever!'
                : 'Nhấn giữ van bơm (hoặc phím Space) để khóa áp suất trong vùng vàng 9-Bar qua 5 ly Espresso đặc sản. Giữ chuẩn 3 giây bật Crema Fever thưởng x1.5!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(orderIdx + 1, true)}
              className="px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{isEn ? `Start Stage ${orderIdx + 1}` : `Chiết Xuất Màn ${orderIdx + 1}`}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4 py-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {isEn ? 'All 5 Espresso Shots Served!' : 'Hoàn Thành 5 Ly Espresso Chuẩn 9-Bar!'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#C6A667] tabular-nums">{score.toLocaleString('vi-VN')} pts</p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={() => startStage(1, true)}
                className="px-4 py-2.5 rounded-xl border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại Màn 1'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-5">
            <div className="text-center space-y-1">
              <p className="text-xs font-mono text-[#C6A667]">
                {isEn ? currentOrder.nameEn : currentOrder.nameVi}
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums">
                {pressure.toFixed(1)} <span className="text-sm text-white/60">BAR</span>
              </p>
              <p className={`text-xs font-semibold ${inZone ? 'text-emerald-400' : 'text-amber-300'}`}>
                {inZone
                  ? isEn
                    ? 'SWEET SPOT · GOLDEN CREMA FLOWING'
                    : 'CHUẨN 9-BAR · DÒNG CREMA VÀNG ÓNG'
                  : pressure < currentOrder.minBar
                    ? isEn
                      ? 'UNDER-EXTRACTED · HOLD VALVE'
                      : 'THIẾU ÁP · GIỮ NÚT BƠM ÁP'
                    : isEn
                      ? 'OVER-PRESSURE · RELEASE VALVE'
                      : 'QUÁ ÁP · NHẢ NÚT XẢ ÁP'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="relative h-8 rounded-xl bg-black/50 border border-white/15 overflow-hidden">
                <div
                  className={`absolute top-0 bottom-0 border-x-2 border-[#C6A667] transition-colors ${
                    feverActive ? 'bg-yellow-400/45' : 'bg-[#C6A667]/35'
                  }`}
                  style={{ left: `${minPct}%`, width: `${maxPct - minPct}%` }}
                />
                <div
                  className={`absolute top-1 bottom-1 w-2.5 -ml-1.5 rounded-full transition-colors ${
                    inZone ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]' : 'bg-white'
                  }`}
                  style={{ left: `${pctPressure}%` }}
                />
              </div>
              <div className="flex justify-between font-mono text-[10px] text-white/50 tabular-nums">
                <span>0 BAR</span>
                <span className="text-[#C6A667] font-bold">
                  {currentOrder.minBar.toFixed(1)}–{currentOrder.maxBar.toFixed(1)} BAR
                </span>
                <span>15 BAR</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-white/75 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-[#C6A667]" />
                  {isEn ? 'Yield Extracted' : 'Cốt Espresso'}
                </span>
                <span>
                  {yieldMl.toFixed(0)} / {currentOrder.targetMl} ml
                </span>
              </div>
              <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#5C2E14] via-[#A96A2A] to-[#E6C987]"
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </div>

            {shotNote && <p className="text-center text-xs text-emerald-300 font-medium">{shotNote}</p>}

            <button
              type="button"
              onMouseDown={() => {
                setPumping(true);
                gameSound.tick();
              }}
              onMouseUp={() => setPumping(false)}
              onMouseLeave={() => setPumping(false)}
              onTouchStart={(e) => {
                e.preventDefault();
                setPumping(true);
                gameSound.tick();
              }}
              onTouchEnd={() => setPumping(false)}
              className={`w-full py-4 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer select-none transition-transform active:scale-[0.98] ${
                pumping
                  ? 'bg-[#C6A667] text-[#141A16] shadow-[0_0_24px_rgba(198,166,103,0.45)]'
                  : 'bg-[#00552B] text-white border border-[#C6A667]/50'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>
                {pumping
                  ? isEn
                    ? 'PUMPING PRESSURE...'
                    : 'ĐANG BƠM ÁP SUẤT...'
                  : isEn
                    ? 'HOLD TO PUMP PRESSURE (OR SPACE)'
                    : 'NHẤN GIỮ ĐỂ BƠM ÁP (HOẶC PHÍM SPACE)'}
              </span>
            </button>
          </div>
        )}

        {phase === 'STAGE_CLEAR' && (
          <StageClearModal
            stage={orderIdx + 1}
            score={score}
            stars={quality >= 85 ? 3 : quality >= 65 ? 2 : 1}
            bonusText={`+${lastShotBonus} pts`}
            nextPreview={isEn ? ORDERS[orderIdx + 1]?.nameEn : ORDERS[orderIdx + 1]?.nameVi}
            isVi={!isEn}
            onNextStage={() => startStage(orderIdx + 2, false)}
            onReplayStage={() => startStage(orderIdx + 1, false)}
          />
        )}
      </div>
    </div>
  );
};
