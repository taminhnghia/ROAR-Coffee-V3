import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Flame,
  Gift,
  Music,
  Play,
  RotateCcw,
  Thermometer,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface MasterRoasterGameProps {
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

interface RoastOrder {
  id: string;
  nameVi: string;
  nameEn: string;
  productVi: string;
  productEn: string;
  minTemp: number;
  maxTemp: number;
  idealTemp: number;
  labelVi: string;
  labelEn: string;
}

const ROAST_ORDERS: RoastOrder[] = [
  {
    id: 'light',
    nameVi: 'Rang Sáng (Light Roast)',
    nameEn: 'Light Roast (Pour-Over)',
    productVi: 'ROAR Arabica Selection Cầu Đất',
    productEn: 'ROAR Cau Dat Arabica Selection',
    minTemp: 196,
    maxTemp: 204,
    idealTemp: 200,
    labelVi: 'Hương hoa & trái cây chín',
    labelEn: 'Floral & bright citrus notes',
  },
  {
    id: 'medium',
    nameVi: 'Rang Vừa (Medium Roast)',
    nameEn: 'Medium Roast (Espresso)',
    productVi: 'ROAR Espresso Gold',
    productEn: 'ROAR Espresso Gold',
    minTemp: 206,
    maxTemp: 214,
    idealTemp: 210,
    labelVi: 'Caramel ngọt & hậu vị cân bằng',
    labelEn: 'Sweet caramel & balanced crema',
  },
  {
    id: 'dark',
    nameVi: 'Rang Đậm Phin (Medium-Dark)',
    nameEn: 'Medium-Dark (Phin Heritage)',
    productVi: 'ROAR Phin Heritage Cư M\'gar',
    productEn: 'ROAR Cu M\'gar Phin Heritage',
    minTemp: 216,
    maxTemp: 224,
    idealTemp: 220,
    labelVi: 'Socola đen đậm đà & vị dày',
    labelEn: 'Dark cocoa body & bold finish',
  },
];

const GUEST_STORAGE_KEY = 'roar_roaster_best_v1';

function getRoasterStageSpec(stage: number) {
  const bandShrink = Math.min(2.6, (stage - 1) * 0.45);
  const rorMult = Math.min(1.65, 1 + (stage - 1) * 0.09);
  const maxTime = Math.max(17, Number((26 - (stage - 1) * 1.0).toFixed(1)));
  const stagePassScore = Math.min(265, 150 + (stage - 1) * 14);
  return {
    bandShrink,
    rorMult,
    maxTime,
    stagePassScore,
    noteVi: `Biên ±${Math.max(1.4, 4 - bandShrink).toFixed(1)}°C · Tốc độ x${rorMult.toFixed(1)} · Mốc ${stagePassScore}đ`,
    noteEn: `±${Math.max(1.4, 4 - bandShrink).toFixed(1)}°C band · ${rorMult.toFixed(1)}x heat · Goal ${stagePassScore}`,
  };
}

function getStageOrder(batchIdx: number, stage: number): RoastOrder {
  const base = ROAST_ORDERS[(batchIdx + (stage - 1)) % ROAST_ORDERS.length];
  const shrink = getRoasterStageSpec(stage).bandShrink;
  const shift = ((stage - 1) % 3) - 1; // -1, 0, +1 °C variety
  const ideal = base.idealTemp + shift;
  const half = Math.max(1.4, 4 - shrink);
  return {
    ...base,
    idealTemp: ideal,
    minTemp: Math.round((ideal - half) * 10) / 10,
    maxTemp: Math.round((ideal + half) * 10) / 10,
  };
}

function tempToBeanHex(temp: number): string {
  if (temp < 130) return '#7E9C5E'; // Green raw bean
  if (temp < 165) return '#C9A85C'; // Yellow drying
  if (temp < 195) return '#B16830'; // Cinnamon Maillard
  if (temp < 210) return '#7A3E1D'; // Medium chestnut
  if (temp < 224) return '#4A2310'; // Medium-Dark
  if (temp < 234) return '#2B1308'; // Dark glossy
  return '#140906'; // Scorched
}

function getStageLabel(temp: number, isEn: boolean): string {
  if (temp < 140) return isEn ? 'Drying Phase' : 'Giai đoạn Sấy ẩm';
  if (temp < 194) return isEn ? 'Maillard Browning' : 'Phản ứng Maillard (Hương thơm)';
  if (temp < 212) return isEn ? 'First Crack! ⚡' : 'Nổ lần 1 (First Crack)! ⚡';
  if (temp < 226) return isEn ? 'Development Sweet Spot' : 'Phát triển Hậu vị Đậm';
  return isEn ? 'OVERHEAT RISK! 🔥' : 'NGUY CƠ CHÁY KHÉT! 🔥';
}

export const MasterRoasterGame: React.FC<MasterRoasterGameProps> = ({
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
  const isEn = lang === 'en';
  const minScore = Number(config?.min_score_to_win || 180);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const initialStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const [phase, setPhase] = useState<'ready' | 'roasting' | 'batch_result' | 'stageclear' | 'ended'>('ready');
  const [batchIdx, setBatchIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [stageScore, setStageScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const remote = Number(savedProgress?.best_score || 0);
    try {
      return Math.max(remote, Number(localStorage.getItem(GUEST_STORAGE_KEY) || 0));
    } catch {
      return remote;
    }
  });
  const [temp, setTemp] = useState(95);
  const [elapsed, setElapsed] = useState(0);
  const [flameOn, setFlameOn] = useState(false);
  const [airflowOn, setAirflowOn] = useState(false);
  const [history, setHistory] = useState<Array<{ t: number; temp: number }>>([{ t: 0, temp: 95 }]);
  const [drumAngle, setDrumAngle] = useState(0);
  const [lastBatchInfo, setLastBatchInfo] = useState<{
    pts: number;
    finalTemp: number;
    verdictVi: string;
    verdictEn: string;
    perfect: boolean;
  } | null>(null);
  const [muted, setMuted] = useState(gameSound.muted);
  const [lofiOn, setLofiOn] = useState(gameSound.lofiActive);
  const [submitting, setSubmitting] = useState(false);
  const [claimedThisRun, setClaimedThisRun] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const flameRef = useRef(false);
  const airflowRef = useRef(false);
  const tempRef = useRef(95);
  const rorRef = useRef(4);
  const elapsedRef = useRef(0);
  const lastCrackRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const stageSpec = getRoasterStageSpec(stage);
  const currentOrder = getStageOrder(batchIdx, stage);

  useEffect(() => {
    flameRef.current = flameOn;
  }, [flameOn]);

  useEffect(() => {
    airflowRef.current = airflowOn;
  }, [airflowOn]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const handleDropBeans = useCallback(
    (forcedBurn = false) => {
      stopLoop();
      setFlameOn(false);
      setAirflowOn(false);
      flameRef.current = false;
      airflowRef.current = false;
      gameSound.roastDrop();

      const finalT = Math.round(tempRef.current);
      const order = getStageOrder(batchIdx, stage);
      let pts = 0;
      let verdictVi = '';
      let verdictEn = '';
      let perfect = false;

      if (forcedBurn || finalT >= 235) {
        pts = 10;
        verdictVi = 'Mẻ hạt bị cháy khét quá nhiệt!';
        verdictEn = 'Beans scorched past 235°C!';
        gameSound.catchBad();
      } else if (finalT >= order.minTemp && finalT <= order.maxTemp) {
        const diff = Math.abs(finalT - order.idealTemp);
        pts = Math.max(78, Math.round(100 - diff * 5));
        perfect = diff <= 1.5;
        verdictVi = perfect
          ? 'Chuẩn Đỉnh Master Roaster! Hương vị bùng nổ!'
          : 'Mẻ rang đạt chuẩn hương vị xưởng ROAR!';
        verdictEn = perfect
          ? 'Master Roaster Bullseye! Peak aromatics!'
          : 'Spot-on ROAR roastery profile!';
        gameSound.baristaServe(perfect ? 2 : 1);
      } else if (finalT < order.minTemp) {
        const gap = order.minTemp - finalT;
        pts = Math.max(15, Math.round(62 - gap * 1.8));
        verdictVi = 'Hạt hơi non lửa (Under-developed).';
        verdictEn = 'Slightly under-developed roast.';
        gameSound.stackLand();
      } else {
        const gap = finalT - order.maxTemp;
        pts = Math.max(15, Math.round(60 - gap * 2.2));
        verdictVi = 'Hạt hơi quá nhiệt so với yêu cầu.';
        verdictEn = 'Slightly over-roasted past target band.';
        gameSound.stackLand();
      }

      const nextStageScore = stageScore + pts;
      const nextScore = score + pts;
      setStageScore(nextStageScore);
      setScore(nextScore);
      setLastBatchInfo({ pts, finalTemp: finalT, verdictVi, verdictEn, perfect });

      if (batchIdx + 1 >= ROAST_ORDERS.length) {
        const passed = nextStageScore >= stageSpec.stagePassScore;
        const stageBonus = passed ? 40 + stage * 20 : 0;
        const finalTotal = nextScore + stageBonus;
        setScore(finalTotal);
        const nextBest = Math.max(bestScore, finalTotal);
        setBestScore(nextBest);
        try {
          localStorage.setItem(GUEST_STORAGE_KEY, String(nextBest));
        } catch {
          // ignore
        }
        const nextMax = passed ? Math.max(maxStage, stage + 1) : maxStage;
        if (passed) setMaxStage(nextMax);
        onSaveProgress?.({
          currentLevel: passed ? stage + 1 : stage,
          maxLevel: nextMax,
          bestScore: nextBest,
        });
        if (passed) {
          setShowFireworks(true);
          gameSound.victoryFanfare();
          setPhase('stageclear');
        } else {
          if (finalTotal >= minScore) {
            setShowFireworks(true);
            gameSound.victoryFanfare();
          }
          setPhase('ended');
        }
      } else {
        setPhase('batch_result');
      }
    },
    [stopLoop, batchIdx, stage, stageScore, score, stageSpec.stagePassScore, bestScore, maxStage, onSaveProgress, minScore]
  );

  const startBatch = useCallback(
    (nextIdx: number, stageOverride?: number) => {
      const activeStage = stageOverride ?? stage;
      const spec = getRoasterStageSpec(activeStage);
      stopLoop();
      setBatchIdx(nextIdx);
      tempRef.current = 95;
      rorRef.current = 4.5 * spec.rorMult;
      elapsedRef.current = 0;
      lastCrackRef.current = 0;
      setTemp(95);
      setElapsed(0);
      setHistory([{ t: 0, temp: 95 }]);
      setFlameOn(false);
      setAirflowOn(false);
      setPhase('roasting');

      let prevTime = performance.now();
      let lastHistAt = 0;

      const step = (now: number) => {
        const dt = Math.min(0.05, (now - prevTime) / 1000);
        prevTime = now;

        // Thermal inertia physics scaled by stage intensity
        const baseRor =
          (flameRef.current ? 15.5 : 3.2) - (airflowRef.current ? 6.8 : 0) + (tempRef.current > 195 ? 2.1 : 0);
        const targetRor = baseRor * spec.rorMult;
        rorRef.current += (targetRor - rorRef.current) * Math.min(1, dt * 3.5);
        tempRef.current = Math.max(85, tempRef.current + rorRef.current * dt);
        elapsedRef.current += dt;

        setTemp(tempRef.current);
        setElapsed(elapsedRef.current);
        setDrumAngle((a) => (a + dt * 155 * spec.rorMult) % 360);

        if (elapsedRef.current - lastHistAt >= 0.25) {
          lastHistAt = elapsedRef.current;
          setHistory((prev) => [...prev.slice(-80), { t: elapsedRef.current, temp: tempRef.current }]);
        }

        // Authentic First Crack audio pops between 194°C and 222°C
        if (tempRef.current >= 194 && tempRef.current <= 226) {
          const interval = tempRef.current > 214 ? 260 : 420;
          if (now - lastCrackRef.current > interval + Math.random() * 240) {
            lastCrackRef.current = now;
            gameSound.roastCrack(tempRef.current > 212);
          }
        }

        if (tempRef.current >= 238 || elapsedRef.current >= spec.maxTime) {
          handleDropBeans(tempRef.current >= 238);
          return;
        }
        rafRef.current = requestAnimationFrame(step);
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [stage, stopLoop, handleDropBeans]
  );

  useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  // Keyboard support: Space/ArrowUp for Flame, Shift/A for Airflow, Enter for Drop
  useEffect(() => {
    if (phase !== 'roasting') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        setFlameOn(true);
      } else if (e.code === 'KeyA' || e.code === 'ShiftLeft') {
        setAirflowOn(true);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        handleDropBeans(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') setFlameOn(false);
      if (e.code === 'KeyA' || e.code === 'ShiftLeft') setAirflowOn(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, handleDropBeans]);

  const startStageShift = (targetStage: number, keepScore = false) => {
    setStage(targetStage);
    setMaxStage((m) => Math.max(m, targetStage));
    setStageScore(0);
    if (!keepScore) {
      setScore(0);
      setClaimedThisRun(false);
    }
    setShowFireworks(false);
    setLastBatchInfo(null);
    startBatch(0, targetStage);
  };

  const startNewShift = () => {
    startStageShift(stage, false);
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSubmitting(true);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.won) setClaimedThisRun(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoPlay = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const beanHex = tempToBeanHex(temp);
  const inSweetSpot = temp >= currentOrder.minTemp && temp <= currentOrder.maxTemp;
  const reachedTarget = score >= minScore;

  // Map temperature (80..240) to SVG y (128..12)
  const mapY = (tVal: number) => 128 - ((Math.min(240, Math.max(80, tVal)) - 80) / 160) * 116;
  const mapX = (sec: number) => 14 + (Math.min(stageSpec.maxTime, sec) / stageSpec.maxTime) * 292;
  const curvePath = history.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.t).toFixed(1)} ${mapY(pt.temp).toFixed(1)}`).join(' ');

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#160D08] via-[#1C120B] to-[#0B0806] text-white border border-[#C6A667]/30 shadow-xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/35 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AdaptiveLogo className="h-6 w-auto" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#C6A667]">
              Master Roaster · Cư M&apos;gar Lab
            </div>
            <div className="text-[11px] text-white/70">
              {isEn
                ? `Stage ${stage} · Batch ${Math.min(batchIdx + 1, ROAST_ORDERS.length)}/${ROAST_ORDERS.length} · Goal ${minScore} pts`
                : `Màn ${stage} · Mẻ ${Math.min(batchIdx + 1, ROAST_ORDERS.length)}/${ROAST_ORDERS.length} · Mốc quà ${minScore}đ`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {reachedTarget && !claimedThisRun && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => (isSignedIn ? handleClaimReward(remainingFreeToday <= 0) : handleDemoPlay())}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#071A11] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isEn ? 'Claim' : 'Nhận Quà'}</span>
            </button>
          )}
          <div className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-mono font-bold tabular-nums">
            <span className="text-[#C6A667] mr-1">{isEn ? 'PTS' : 'ĐIỂM'}</span>
            {score}
          </div>
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              lofiOn ? 'bg-[#C6A667] text-[#111] border-[#C6A667]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(gameSound.muted);
            }}
            className="p-1.5 rounded-lg bg-white/10 border border-white/15 text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Multi-Stage Campaign Progress */}
      <div className="px-4 pt-3">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={stageScore}
          progressTarget={stageSpec.stagePassScore}
          unitLabel={isEn ? 'pts' : 'đ'}
          challengeNote={isEn ? stageSpec.noteEn : stageSpec.noteVi}
          isVi={!isEn}
          disabledSwitch={phase === 'roasting'}
          onSelectStage={(nextStage) => startStageShift(nextStage, false)}
        />
      </div>

      {/* Main Roaster Console */}
      <div className="p-4 sm:p-5 pt-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Left: Live Rotating Drum Visualizer */}
        <div className="lg:col-span-5 flex flex-col items-center space-y-3">
          <div className="relative w-52 h-52 rounded-full border-4 border-[#C6A667]/60 bg-[#0D0907] shadow-[0_0_40px_rgba(198,166,103,0.18)] flex items-center justify-center overflow-hidden">
            {/* Ember flame glow underneath */}
            <div
              className="absolute inset-x-0 bottom-0 h-20 transition-opacity duration-200 pointer-events-none"
              style={{
                opacity: flameOn ? 0.95 : 0.25,
                background: 'radial-gradient(circle at 50% 100%, rgba(251,146,60,0.85), rgba(220,38,38,0.25) 60%, transparent 80%)',
              }}
            />

            {/* Rotating coffee beans inside drum */}
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <g transform={`rotate(${drumAngle} 100 100)`}>
                {[0, 35, 72, 108, 145, 180, 215, 252, 290, 325].map((deg, i) => {
                  const rad = (deg * Math.PI) / 180;
                  const dist = 30 + (i % 3) * 19;
                  const bx = 100 + Math.cos(rad) * dist;
                  const by = 100 + Math.sin(rad) * dist;
                  return (
                    <g key={i} transform={`translate(${bx}, ${by}) rotate(${deg + 40})`}>
                      <ellipse rx="11" ry="7.5" fill={beanHex} stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
                      <path d="M -8 0 Q 0 3 8 0" stroke="rgba(0,0,0,0.45)" strokeWidth="1.5" fill="none" />
                    </g>
                  );
                })}
              </g>
              {/* Glass porthole cross */}
              <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(198,166,103,0.4)" strokeWidth="3" />
            </svg>

            {/* Center Digital Thermometer */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div
                className={`px-3 py-1 rounded-xl backdrop-blur-xs border font-mono text-2xl font-black tabular-nums ${
                  inSweetSpot
                    ? 'bg-emerald-500/85 border-emerald-200 text-[#05180E] shadow-lg'
                    : temp >= 228
                    ? 'bg-red-600/85 border-red-200 text-white'
                    : 'bg-black/70 border-white/20 text-[#FDE68A]'
                }`}
              >
                {Math.round(temp)}°C
              </div>
              <span className="mt-1 text-[10px] font-bold px-2 py-0.5 rounded bg-black/75 text-white/90">
                {getStageLabel(temp, isEn)}
              </span>
            </div>
          </div>

          <div className="text-center">
            <div className="text-xs font-bold text-[#C6A667]">
              {isEn ? currentOrder.nameEn : currentOrder.nameVi}
            </div>
            <div className="text-[11px] text-white/70">
              {isEn
                ? `Target Band: ${currentOrder.minTemp}°C – ${currentOrder.maxTemp}°C · ${currentOrder.productEn}`
                : `Vùng chuẩn: ${currentOrder.minTemp}°C – ${currentOrder.maxTemp}°C · ${currentOrder.productVi}`}
            </div>
          </div>
        </div>

        {/* Right: Roast Curve Chart & Controls */}
        <div className="lg:col-span-7 space-y-3.5">
          {/* SVG Temperature Curve */}
          <div className="rounded-xl bg-black/50 border border-white/12 p-3">
            <div className="flex items-center justify-between text-[11px] text-white/70 mb-1.5">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Thermometer className="w-3.5 h-3.5 text-[#C6A667]" />
                {isEn ? 'Live Roast Curve' : 'Đường Cong Nhiệt Thời Gian Thực'}
              </span>
              <span className="font-mono text-[#C6A667]">{elapsed.toFixed(1)}s / {stageSpec.maxTime}s</span>
            </div>
            <svg viewBox="0 0 320 140" className="w-full h-36 block">
              {/* Target sweet spot band */}
              <rect
                x="14"
                y={mapY(currentOrder.maxTemp)}
                width="292"
                height={Math.max(6, mapY(currentOrder.minTemp) - mapY(currentOrder.maxTemp))}
                fill="rgba(16, 185, 129, 0.24)"
                stroke="rgba(52, 211, 153, 0.6)"
                strokeDasharray="4 4"
              />
              <text x="18" y={mapY(currentOrder.maxTemp) + 11} fill="#6EE7B7" fontSize="9" fontWeight="700">
                {currentOrder.minTemp}°–{currentOrder.maxTemp}°C TARGET
              </text>

              {/* First crack line */}
              <line x1="14" y1={mapY(196)} x2="306" y2={mapY(196)} stroke="rgba(251,191,36,0.35)" strokeDasharray="3 3" />
              <text x="236" y={mapY(196) - 3} fill="#FCD34D" fontSize="8">
                196°C First Crack
              </text>

              {/* Axes */}
              <line x1="14" y1="128" x2="306" y2="128" stroke="rgba(255,255,255,0.2)" />
              <line x1="14" y1="12" x2="14" y2="128" stroke="rgba(255,255,255,0.2)" />

              {/* Live curve */}
              {curvePath && (
                <path
                  d={curvePath}
                  fill="none"
                  stroke={inSweetSpot ? '#34D399' : temp > 226 ? '#F87171' : '#F59E0B'}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </div>

          {phase === 'ready' && (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3 text-center">
              <p className="text-xs text-white/80 leading-relaxed">
                {isEn
                  ? 'Hold FLAME to heat up, toggle AIRFLOW to steady the curve, listen for First Crack pops, and press DROP BEANS right inside the green target band!'
                  : 'Nhấn giữ TĂNG LỬA để nâng nhiệt, bật GIÓ LÀM MÁT để giữ nhịp ổn định, lắng nghe tiếng nổ First Crack và bấm XẢ HẠT đúng vùng màu xanh!'}
              </p>
              <button
                type="button"
                onClick={startNewShift}
                className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#111111] font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isEn ? 'Ignite Roaster Drum' : 'Khởi Động Trống Rang'}</span>
              </button>
            </div>
          )}

          {phase === 'roasting' && (
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onPointerDown={() => setFlameOn(true)}
                onPointerUp={() => setFlameOn(false)}
                onPointerLeave={() => setFlameOn(false)}
                className={`py-3.5 px-2 rounded-xl border font-extrabold text-xs flex flex-col items-center justify-center gap-1 select-none cursor-pointer transition ${
                  flameOn
                    ? 'bg-orange-500 border-amber-200 text-[#140A05] scale-[0.98]'
                    : 'bg-orange-500/20 border-orange-400/40 text-orange-100 hover:bg-orange-500/30'
                }`}
              >
                <Flame className="w-5 h-5" />
                <span>{isEn ? 'HOLD FLAME' : 'GIỮ TĂNG LỬA'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAirflowOn((v) => !v)}
                className={`py-3.5 px-2 rounded-xl border font-extrabold text-xs flex flex-col items-center justify-center gap-1 cursor-pointer transition ${
                  airflowOn
                    ? 'bg-sky-400 border-sky-200 text-[#071822]'
                    : 'bg-sky-500/15 border-sky-400/35 text-sky-100 hover:bg-sky-500/25'
                }`}
              >
                <Wind className="w-5 h-5" />
                <span>{airflowOn ? (isEn ? 'AIRFLOW ON' : 'GIÓ: BẬT') : (isEn ? 'AIRFLOW' : 'GIÓ MÁT')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleDropBeans(false)}
                className={`py-3.5 px-2 rounded-xl border font-extrabold text-xs flex flex-col items-center justify-center gap-1 cursor-pointer transition ${
                  inSweetSpot
                    ? 'bg-emerald-500 border-emerald-200 text-[#051B10] animate-pulse'
                    : 'bg-[#C6A667] border-[#FDE68A] text-[#111111] hover:bg-[#d7b97b]'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{isEn ? 'DROP BEANS!' : 'XẢ HẠT NGAY!'}</span>
              </button>
            </div>
          )}

          {phase === 'batch_result' && lastBatchInfo && (
            <div className="p-4 rounded-xl bg-white/8 border border-[#C6A667]/35 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-white">
                    {isEn ? lastBatchInfo.verdictEn : lastBatchInfo.verdictVi}
                  </div>
                  <div className="text-xs text-white/70 mt-0.5">
                    {isEn
                      ? `Dropped at ${lastBatchInfo.finalTemp}°C · Ideal ${currentOrder.idealTemp}°C · Recommended: ${currentOrder.productEn}`
                      : `Xả hạt ở ${lastBatchInfo.finalTemp}°C · Chuẩn ${currentOrder.idealTemp}°C · Gợi ý: ${currentOrder.productVi}`}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-[#C6A667] text-[#111111] font-mono font-black text-sm shrink-0">
                  +{lastBatchInfo.pts}
                </span>
              </div>
              <button
                type="button"
                onClick={() => startBatch(batchIdx + 1)}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071A11] font-extrabold text-xs cursor-pointer"
              >
                {isEn
                  ? `Roast Next Order (${batchIdx + 2}/${ROAST_ORDERS.length}) →`
                  : `Rang Mẻ Tiếp Theo (${batchIdx + 2}/${ROAST_ORDERS.length}) →`}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Ended Overlay */}
      {phase === 'ended' && (
        <div className="absolute inset-0 z-30 bg-black/84 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-4">
          <Trophy className="w-11 h-11 text-[#FDE047]" />
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#C6A667]">
              {isEn ? 'Roastery Shift Complete!' : 'Hoàn Thành Ca Rang Cư M\'gar!'}
            </div>
            <div className="text-3xl font-black text-white mt-1 tabular-nums">{score}</div>
            <div className="text-xs text-white/75 mt-1">
              {isEn ? `3 Batches Completed · Best ${Math.max(bestScore, score)}` : `Hoàn thành 3 mẻ rang · Kỷ lục ${Math.max(bestScore, score)}`}
            </div>
          </div>

          <div className="w-full max-w-[270px] space-y-2">
            {reachedTarget && !claimedThisRun ? (
              <>
                {isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleClaimReward(false)}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1F14] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>
                        {submitting
                          ? isEn ? 'Claiming...' : 'Đang nhận...'
                          : isEn ? `Claim Free Reward (${remainingFreeToday})` : `Nhận Quà Miễn Phí (${remainingFreeToday})`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting || userPoints < extraCost}
                      onClick={() => handleClaimReward(true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isEn ? `Use ${extraCost} pts to Claim` : `Đổi ${extraCost} điểm Nhận Quà`}</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={onRequireLogin}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-xs cursor-pointer"
                  >
                    {isEn ? 'Sign In to Claim Gift' : 'Đăng Nhập Nhận Quà'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemoPlay}
                  className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  {isEn ? 'Preview Reward Draw' : 'Xem Thử Quà'}
                </button>
              </>
            ) : !reachedTarget ? (
              <p className="text-xs text-amber-200/85">
                {isEn
                  ? `Score ${minScore}+ pts across 3 batches to unlock real ROAR rewards!`
                  : `Đạt ${minScore}+ điểm qua 3 mẻ rang để mở khóa quà thật ROAR nhé!`}
              </p>
            ) : null}

            <button
              type="button"
              onClick={startNewShift}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Roast New Shift' : 'Rang Ca Mới'}</span>
            </button>
          </div>
        </div>
      )}
      {/* Stage Clear Celebration */}
      {phase === 'stageclear' && (
        <StageClearModal
          stage={stage}
          score={score}
          stars={stageScore >= stageSpec.stagePassScore + 55 ? 3 : stageScore >= stageSpec.stagePassScore + 20 ? 2 : 1}
          bonusText={`+${40 + stage * 20}đ`}
          nextPreview={isEn ? getRoasterStageSpec(stage + 1).noteEn : getRoasterStageSpec(stage + 1).noteVi}
          isVi={!isEn}
          onNextStage={() => startStageShift(stage + 1, true)}
          onReplayStage={() => startStageShift(stage, false)}
        />
      )}
    </div>
  );
};
