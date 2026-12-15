import React, { useEffect, useRef, useState } from 'react';
import {
  Coffee,
  Coins,
  Droplets,
  Flame,
  Gift,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface PhinDripGameProps {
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

interface PhinOrder {
  level: number;
  nameVi: string;
  nameEn: string;
  targetMl: number;
  zoneWidth: number;
  zoneSpeed: number;
  noteVi: string;
  noteEn: string;
}

const PHIN_ORDERS: PhinOrder[] = [
  { level: 1, nameVi: 'Phin Đen Truyền Thống', nameEn: 'Classic Black Phin', targetMl: 45, zoneWidth: 26, zoneSpeed: 0.7, noteVi: 'Nhịp chảy ổn định 1 giọt/giây', noteEn: 'Steady 1 drop/sec cadence' },
  { level: 2, nameVi: 'Phin Sữa Đá Sài Gòn', nameEn: 'Saigon Milk Phin', targetMl: 55, zoneWidth: 22, zoneSpeed: 1.0, noteVi: 'Chiết xuất đậm sóng sánh', noteEn: 'Rich condensed milk balance' },
  { level: 3, nameVi: 'Phin Kem Muối Cố Đô', nameEn: 'Imperial Salt Cream Phin', targetMl: 65, zoneWidth: 19, zoneSpeed: 1.35, noteVi: 'Giữ nhiệt 92°C vùng vàng', noteEn: 'Hold 92°C golden extraction' },
  { level: 4, nameVi: 'Signature Reserve Thủ Công', nameEn: 'Artisan Signature Reserve', targetMl: 75, zoneWidth: 16, zoneSpeed: 1.7, noteVi: 'Đỉnh cao Barista Tây Nguyên', noteEn: 'Highland Master Barista challenge' },
];

function getPhinOrder(lvl: number): PhinOrder {
  if (lvl <= PHIN_ORDERS.length) {
    return PHIN_ORDERS[Math.max(0, lvl - 1)];
  }
  const extra = lvl - PHIN_ORDERS.length;
  const base = PHIN_ORDERS[(lvl - 1) % PHIN_ORDERS.length];
  return {
    level: lvl,
    nameVi: `${base.nameVi} · Màn ${lvl}`,
    nameEn: `${base.nameEn} · Stage ${lvl}`,
    targetMl: Math.min(130, 75 + extra * 8),
    zoneWidth: Math.max(9.5, Number((16 - extra * 1.1).toFixed(1))),
    zoneSpeed: Math.min(3.5, Number((1.7 + extra * 0.22).toFixed(2))),
    noteVi: `Vùng vàng hẹp ${Math.max(10, Math.round(16 - extra * 1.1))}% · Nhịp x${(1.7 + extra * 0.22).toFixed(1)}`,
    noteEn: `${Math.max(10, Math.round(16 - extra * 1.1))}% golden band · ${(1.7 + extra * 0.22).toFixed(1)}x drift`,
  };
}

export const PhinDripGame: React.FC<PhinDripGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 320;
  const extraCost = config?.extra_play_cost_points ?? 35;

  const initialLevel = Math.max(1, Number(savedProgress?.current_level || 1));
  const [level, setLevel] = useState<number>(initialLevel);
  const [maxLevel, setMaxLevel] = useState<number>(Math.max(initialLevel, Number(savedProgress?.max_level || 1)));
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [phase, setPhase] = useState<'ready' | 'brewing' | 'finished'>('ready');
  const [pressure, setPressure] = useState<number>(48); // 0..100 needle
  const [zoneCenter, setZoneCenter] = useState<number>(52);
  const [extractedMl, setExtractedMl] = useState<number>(0);
  const [perfectTicks, setPerfectTicks] = useState<number>(0);
  const [totalTicks, setTotalTicks] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [isPouring, setIsPouring] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimedRun, setClaimedRun] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const pouringRef = useRef(false);
  const pressureRef = useRef(48);
  const zoneRef = useRef(52);
  const timeRef = useRef(0);
  const dripCounterRef = useRef(0);
  const scoreRef = useRef(0);
  const bestScoreRef = useRef(bestScore);
  const maxLevelRef = useRef(maxLevel);
  const lastSavedKeyRef = useRef('');

  const order = getPhinOrder(level);
  const zoneLow = Math.max(6, zoneCenter - order.zoneWidth / 2);
  const zoneHigh = Math.min(94, zoneCenter + order.zoneWidth / 2);
  const inSweetSpot = pressure >= zoneLow && pressure <= zoneHigh;

  useEffect(() => {
    pouringRef.current = isPouring;
  }, [isPouring]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    maxLevelRef.current = maxLevel;
  }, [maxLevel]);

  const persistProgress = (nextLevel: number, nextMax: number, nextBest: number) => {
    const key = `${nextLevel}:${nextMax}:${nextBest}`;
    if (key === lastSavedKeyRef.current) return;
    lastSavedKeyRef.current = key;
    onSaveProgress?.({
      currentLevel: nextLevel,
      maxLevel: nextMax,
      bestScore: nextBest,
      stateJson: { level: nextLevel, bestScore: nextBest },
    });
  };

  // Physics loop (30fps smooth gauge)
  useEffect(() => {
    if (phase !== 'brewing') return;
    const interval = window.setInterval(() => {
      timeRef.current += 0.05;
      // Smooth dual-harmonic sine wave drift (more dynamic on higher stages)
      const harmonic = level >= 5 ? Math.sin(timeRef.current * order.zoneSpeed * 1.45) * 6 : 0;
      const nextZone = 50 + Math.sin(timeRef.current * order.zoneSpeed) * 24 + Math.cos(timeRef.current * order.zoneSpeed * 0.55) * 8 + harmonic;
      zoneRef.current = Math.max(16, Math.min(84, nextZone));
      setZoneCenter(zoneRef.current);

      // Needle physics: pouring increases pressure, releasing lets gravity lower it
      const delta = pouringRef.current ? 2.55 + Math.min(0.8, (level - 1) * 0.08) : -(1.85 + Math.min(0.6, (level - 1) * 0.06));
      pressureRef.current = Math.max(4, Math.min(96, pressureRef.current + delta));
      setPressure(pressureRef.current);

      const low = zoneRef.current - order.zoneWidth / 2;
      const high = zoneRef.current + order.zoneWidth / 2;
      const hit = pressureRef.current >= low && pressureRef.current <= high;

      setTotalTicks((t) => t + 1);
      if (hit) {
        setPerfectTicks((p) => p + 1);
        setStreak((s) => s + 1);
        setScore((sc) => {
          const next = sc + 4 + Math.min(4, Math.floor((level - 1) / 2));
          scoreRef.current = next;
          setBestScore((b) => Math.max(b, next));
          return next;
        });
        dripCounterRef.current += 1;
        if (soundOn && dripCounterRef.current % 7 === 0) {
          gameSound.playTick();
        }
      } else {
        setStreak(0);
      }

      const mlGain = hit ? 0.58 : 0.22;
      setExtractedMl((ml) => {
        const nextMl = ml + mlGain;
        if (nextMl >= order.targetMl) {
          const stageBonus = 25 + level * 15;
          const finalSc = scoreRef.current + stageBonus;
          const nextMax = Math.max(maxLevelRef.current, level + 1);
          const nextBest = Math.max(bestScoreRef.current, finalSc);
          scoreRef.current = finalSc;
          setScore(finalSc);
          setMaxLevel(nextMax);
          setBestScore(nextBest);
          persistProgress(level + 1, nextMax, nextBest);
          setPhase('finished');
          setIsPouring(false);
          setShowFireworks(true);
          if (soundOn) gameSound.victoryFanfare();
          return order.targetMl;
        }
        return nextMl;
      });
    }, 50);

    return () => window.clearInterval(interval);
  }, [phase, order, level, soundOn]);

  // Keyboard spacebar support
  useEffect(() => {
    if (phase !== 'brewing') return;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPouring(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPouring(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase]);

  const startOrder = (lvl: number, keepScore = false) => {
    setLevel(lvl);
    setMaxLevel((m) => Math.max(m, lvl));
    pressureRef.current = 50;
    zoneRef.current = 50;
    timeRef.current = 0;
    dripCounterRef.current = 0;
    setPressure(50);
    setZoneCenter(50);
    setExtractedMl(0);
    setPerfectTicks(0);
    setTotalTicks(0);
    setStreak(0);
    setIsPouring(false);
    if (!keepScore) {
      setScore(0);
      setClaimedRun(false);
    }
    setPhase('brewing');
    if (soundOn) gameSound.playClick();
  };

  const handleTampPulse = () => {
    if (phase !== 'brewing') return;
    // Quick nudge toward center of golden zone
    const diff = zoneRef.current - pressureRef.current;
    pressureRef.current = Math.max(4, Math.min(96, pressureRef.current + diff * 0.45));
    setPressure(pressureRef.current);
    if (soundOn) gameSound.playClick();
  };

  const accuracyPct = totalTicks > 0 ? Math.round((perfectTicks / totalTicks) * 100) : 100;
  const fillPct = Math.min(100, Math.round((extractedMl / order.targetMl) * 100));
  const canClaim = score >= minScoreToWin && !claimedRun;

  const handleClaim = async (useExtra: boolean) => {
    if (!canClaim) return;
    if (!isSignedIn) {
      if (rewards.length > 0) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
        setClaimedRun(true);
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      } else {
        onRequireLogin();
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res) {
        setClaimedRun(true);
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-5">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {isVi ? `LY #${level} · CANH NHỊP CHIẾT XUẤT VÀNG` : `CUP #${level} · GOLDEN EXTRACTION RHYTHM`}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {isVi ? 'Phin Drip Master · Nghệ Nhân Pha Phin' : 'Phin Drip Master · Artisan Pour'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
            {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
            {isVi ? `Kỷ lục ${bestScore}` : `Best ${bestScore}`}
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="p-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Multi-Stage Campaign Progress Bar */}
      <StageProgressBar
        stage={level}
        maxStage={maxLevel}
        progressCurrent={Math.round(extractedMl)}
        progressTarget={order.targetMl}
        unitLabel="ml"
        challengeNote={isVi ? order.noteVi : order.noteEn}
        isVi={isVi}
        disabledSwitch={phase === 'brewing'}
        onSelectStage={(nextStage) => startOrder(nextStage, false)}
      />

      {/* Main Barista Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-center">
        <div className="rounded-2xl bg-gradient-to-b from-[#131F19] to-[#0B120E] border border-[#C6A667]/25 p-5 sm:p-6 space-y-5 text-[#F1EFEA]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#E8C984]">
              {isVi ? order.nameVi : order.nameEn}
            </span>
            <span className="font-mono tabular-nums text-white/80">
              {Math.round(extractedMl)} / {order.targetMl} ml · {accuracyPct}%
            </span>
          </div>

          {/* Stylized Vietnamese Brass Phin & Glass */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-32 flex flex-col items-center">
              {/* Phin Lid & Chamber */}
              <div className="w-24 h-2.5 rounded-t-full bg-gradient-to-r from-[#9E7835] via-[#E5C98B] to-[#9E7835]" />
              <div className="w-20 h-14 bg-gradient-to-r from-[#8D682B] via-[#D8BA7C] to-[#8D682B] rounded-b-md border-x border-white/20 flex items-center justify-center">
                <Coffee className="w-5 h-5 text-[#1A1308]/70" />
              </div>
              <div className="w-28 h-2 rounded-full bg-gradient-to-r from-[#9E7835] via-[#F2D99B] to-[#9E7835] shadow-md" />

              {/* Animated Coffee Drip */}
              <div className="h-7 flex items-center justify-center">
                {phase === 'brewing' && (
                  <span
                    className={`w-2.5 h-3.5 rounded-full transition-all ${
                      inSweetSpot
                        ? 'bg-[#C6A667] animate-bounce shadow-[0_0_12px_#C6A667]'
                        : 'bg-[#6A4123] opacity-70'
                    }`}
                  />
                )}
              </div>

              {/* Coffee Glass */}
              <div className="relative w-24 h-28 rounded-b-2xl rounded-t-sm border-2 border-white/30 bg-white/5 overflow-hidden">
                {/* Condensed Milk Layer for Level 2+ */}
                {level >= 2 && (
                  <div className="absolute bottom-0 inset-x-0 h-5 bg-[#F4E9D2]" />
                )}
                {/* Brewed Coffee Fill */}
                <div
                  className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#2B170A] via-[#4A2811] to-[#7A441F] transition-all duration-150"
                  style={{ height: `${fillPct}%`, opacity: 0.92 }}
                />
                {/* Golden Crema Shimmer */}
                {fillPct > 6 && (
                  <div
                    className="absolute inset-x-0 h-1.5 bg-[#C6A667]/85 transition-all duration-150"
                    style={{ bottom: `${fillPct}%` }}
                  />
                )}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs font-extrabold font-mono text-white drop-shadow tabular-nums">
                    {fillPct}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Horizontal Extraction Sweet-Spot Gauge */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-white/70">
                {isVi ? 'Áp suất dòng chảy (Giữ trong Vùng Vàng)' : 'Flow Pressure (Stay in Golden Zone)'}
              </span>
              <span className={`font-bold ${inSweetSpot ? 'text-[#4CE09B]' : 'text-amber-300'}`}>
                {inSweetSpot
                  ? isVi ? `CHUẨN VÀNG! (${streak}x)` : `SWEET SPOT! (${streak}x)`
                  : isVi ? 'ĐIỀU CHỈNH LẠI' : 'ADJUST FLOW'}
              </span>
            </div>
            <div className="relative h-7 rounded-full bg-white/10 border border-white/15 overflow-hidden">
              {/* Moving Golden Zone */}
              <div
                className="absolute top-0 bottom-0 bg-gradient-to-r from-[#C6A667]/60 via-[#E8C984]/90 to-[#C6A667]/60 border-x-2 border-[#FFF1C7]"
                style={{ left: `${zoneLow}%`, width: `${order.zoneWidth}%` }}
              />
              {/* Live Needle */}
              <div
                className={`absolute top-0.5 bottom-0.5 w-3 -ml-1.5 rounded-full transition-colors ${
                  inSweetSpot ? 'bg-[#4CE09B] shadow-[0_0_12px_#4CE09B]' : 'bg-white shadow'
                }`}
                style={{ left: `${pressure}%` }}
              />
            </div>
          </div>

          {/* Interactive Controls */}
          {phase === 'ready' && (
            <button
              type="button"
              onClick={() => startOrder(level, false)}
              className="w-full py-3.5 rounded-xl bg-[#00552B] hover:bg-[#006935] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {isVi ? `Bắt đầu pha ${order.nameVi}` : `Start Brewing ${order.nameEn}`}
            </button>
          )}

          {phase === 'brewing' && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
              <button
                type="button"
                onMouseDown={() => setIsPouring(true)}
                onMouseUp={() => setIsPouring(false)}
                onMouseLeave={() => setIsPouring(false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setIsPouring(true);
                }}
                onTouchEnd={() => setIsPouring(false)}
                className={`py-4 px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer transition-all ${
                  isPouring
                    ? 'bg-[#C6A667] text-[#141A16] scale-[0.98]'
                    : 'bg-[#00552B] hover:bg-[#006A36] text-white'
                }`}
              >
                <Droplets className="w-4 h-4" />
                {isVi ? 'GIỮ ĐỂ CHÂM NƯỚC (HOẶC PHÍM SPACE)' : 'HOLD TO POUR (OR SPACEBAR)'}
              </button>
              <button
                type="button"
                onClick={handleTampPulse}
                className="py-3.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Flame className="w-4 h-4 text-[#E8C984]" />
                {isVi ? 'Cân bằng nhanh' : 'Stabilize'}
              </button>
            </div>
          )}

          {phase === 'finished' && (
            <div className="rounded-xl bg-white/10 border border-[#C6A667]/40 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#E8C984] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" />
                  {isVi ? `Pha xong ${order.nameVi}! Độ chuẩn ${accuracyPct}%` : `Brew Complete! ${accuracyPct}% Precision`}
                </div>
                <p className="text-xs text-white/75 mt-0.5">
                  {isVi ? `Tổng điểm hiện tại: ${score} (Mốc quà: ${minScoreToWin}đ)` : `Current score: ${score}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startOrder(level + 1, true)}
                  className="px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isVi ? `Qua Màn ${level + 1}` : `Stage ${level + 1}`}
                </button>
                <button
                  type="button"
                  onClick={() => startOrder(level, false)}
                  className="px-3.5 py-2 rounded-xl bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {isVi ? 'Pha lại' : 'Retry'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Info & Reward Card */}
        <div className="space-y-3">
          <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                {isVi ? 'Hành Trình Nghệ Nhân Phin' : 'Phin Mastery Campaign'}
              </h3>
              <span className="text-[10px] font-mono font-bold text-[#8C6D32] dark:text-[#C6A667]">
                {isVi ? `Mở: Màn ${maxLevel}` : `Unlocked: ${maxLevel}`}
              </span>
            </div>
            <div className="space-y-1.5">
              {PHIN_ORDERS.map((item) => (
                <button
                  key={item.level}
                  type="button"
                  onClick={() => startOrder(item.level, false)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    level === item.level
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-white/5 border-[#202020]/10 dark:border-white/10 text-[#202020] dark:text-[#F1EFEA]'
                  }`}
                >
                  <div className="font-bold">{item.level}. {isVi ? item.nameVi : item.nameEn}</div>
                  <div className={`text-[10px] ${level === item.level ? 'text-white/80' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                    {isVi ? item.noteVi : item.noteEn}
                  </div>
                </button>
              ))}
              {maxLevel > 4 && (
                <button
                  type="button"
                  onClick={() => startOrder(maxLevel, false)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    level >= 5
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-amber-50 dark:bg-amber-500/10 border-amber-400/40 text-[#202020] dark:text-[#F1EFEA]'
                  }`}
                >
                  <div className="font-bold">
                    {isVi ? `Màn ${Math.max(level, maxLevel)} · Cao Thủ Phin Vô Tận` : `Stage ${Math.max(level, maxLevel)} · Endless Master`}
                  </div>
                  <div className={`text-[10px] ${level >= 5 ? 'text-white/80' : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'}`}>
                    {isVi ? getPhinOrder(Math.max(level, maxLevel)).noteVi : getPhinOrder(Math.max(level, maxLevel)).noteEn}
                  </div>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#C6A667]/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                {isVi ? `Mốc nhận quà: ${minScoreToWin}đ` : `Reward goal: ${minScoreToWin} pts`}
              </span>
              <span className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {Math.min(100, Math.round((score / Math.max(1, minScoreToWin)) * 100))}%
              </span>
            </div>
            <button
              type="button"
              disabled={!canClaim || claiming}
              onClick={() => handleClaim(remainingFreeToday <= 0)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#D4B475] disabled:opacity-45 text-[#141A16] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {remainingFreeToday <= 0 && isSignedIn ? <Coins className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
              {claimedRun
                ? isVi ? 'Đã nhận quà lượt này' : 'Reward Claimed'
                : claiming
                ? isVi ? 'Đang mở quà...' : 'Claiming...'
                : remainingFreeToday > 0 || !isSignedIn
                ? isVi ? 'Mở quà Barista miễn phí' : 'Claim Free Gift'
                : isVi ? `Đổi ${extraCost}đ nhận quà` : `Claim (${extraCost} pts)`}
            </button>
          </div>
        </div>
      </div>

      {phase === 'finished' && (
        <StageClearModal
          stage={level}
          score={score}
          stars={accuracyPct >= 82 ? 3 : accuracyPct >= 62 ? 2 : 1}
          bonusText={`+${25 + level * 15}đ · ${accuracyPct}%`}
          nextPreview={isVi ? getPhinOrder(level + 1).noteVi : getPhinOrder(level + 1).noteEn}
          isVi={isVi}
          onNextStage={() => startOrder(level + 1, true)}
          onReplayStage={() => startOrder(level, false)}
        />
      )}
    </div>
  );
};
