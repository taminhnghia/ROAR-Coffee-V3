import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Fish,
  Flame,
  Gift,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar, getDifficultyTier } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';
import { createJuiceState, drawChillAtmosphere, drawJuiceOverlay, stepJuice, triggerPraise } from './roarGameJuice';

interface RoarFishGameProps {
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

interface CatchSpecies {
  id: string;
  nameVi: string;
  nameEn: string;
  emoji: string;
  points: number;
  rare: boolean;
  boss?: boolean;
  speed: number;
  behavior: 'smooth' | 'dart' | 'sine' | 'erratic';
  minStage: number;
  color: string;
}

const SPECIES: CatchSpecies[] = [
  { id: 'carp', nameVi: 'Cá Chép Vàng Hồ Lắk', nameEn: 'Lak Golden Carp', emoji: '🐟', points: 65, rare: false, speed: 0.95, behavior: 'smooth', minStage: 1, color: '#F59E0B' },
  { id: 'trout', nameVi: 'Cá Hồi Suối Đà Lạt', nameEn: 'Da Lat Stream Trout', emoji: '🐠', points: 90, rare: false, speed: 1.15, behavior: 'sine', minStage: 1, color: '#38BDF8' },
  { id: 'catfish', nameVi: 'Cá Lăng Sêrêpốk', nameEn: 'Serepok Catfish', emoji: '🐡', points: 115, rare: false, speed: 1.3, behavior: 'smooth', minStage: 1, color: '#34D399' },
  { id: 'perch', nameVi: 'Cá Rô Bazan', nameEn: 'Basalt Perch', emoji: '🐟', points: 130, rare: false, speed: 1.4, behavior: 'dart', minStage: 2, color: '#A3E635' },
  { id: 'eel', nameVi: 'Lươn Suối Cao Nguyên', nameEn: 'Highland Stream Eel', emoji: '🐍', points: 155, rare: false, speed: 1.5, behavior: 'sine', minStage: 3, color: '#2DD4BF' },
  { id: 'koi', nameVi: 'Cá Koi Hoàng Kim', nameEn: 'Imperial Golden Koi', emoji: '🎏', points: 190, rare: true, speed: 1.62, behavior: 'dart', minStage: 2, color: '#FB7185' },
  { id: 'turtle', nameVi: 'Rùa Cổ Espresso', nameEn: 'Ancient Espresso Turtle', emoji: '🐢', points: 230, rare: true, speed: 1.55, behavior: 'smooth', minStage: 4, color: '#10B981' },
  { id: 'dragonfish', nameVi: 'Cá Rồng Ngân Long', nameEn: 'Silver Dragonfish', emoji: '🐉', points: 280, rare: true, boss: true, speed: 1.8, behavior: 'erratic', minStage: 5, color: '#C084FC' },
  { id: 'chest', nameVi: 'Rương Cà Phê Cổ ROAR', nameEn: 'Sunken ROAR Chest', emoji: '🧳', points: 320, rare: true, boss: true, speed: 1.75, behavior: 'dart', minStage: 3, color: '#FDE68A' },
  { id: 'golden_dragon', nameVi: 'Thần Ngư Hoàng Kim', nameEn: 'Mythic Golden Leviathan', emoji: '👑', points: 420, rare: true, boss: true, speed: 2.0, behavior: 'erratic', minStage: 8, color: '#FACC15' },
];

interface FishStageConfig {
  lakeVi: string;
  lakeEn: string;
  targetScore: number;
  casts: number;
  zoneRadius: number; // half-height of green bar (18 down to 10.5)
  speedMult: number;
  drainRate: number;
  sky: [string, string, string];
  water: [string, string, string];
  hillColor: string;
  sunColor: string;
}

const FISH_STAGES: FishStageConfig[] = [
  { lakeVi: 'Hồ Lắk Bình Minh', lakeEn: 'Lak Lake Dawn', targetScore: 240, casts: 7, zoneRadius: 19, speedMult: 0.85, drainRate: 0.42, sky: ['#0F2922', '#2A5944', '#F3B773'], water: ['#134E4A', '#0F3D3E', '#072427'], hillColor: '#0D3324', sunColor: 'rgba(255,251,235,0.95)' },
  { lakeVi: 'Suối Thông Đà Lạt', lakeEn: 'Da Lat Pine Stream', targetScore: 340, casts: 7, zoneRadius: 17.5, speedMult: 0.94, drainRate: 0.45, sky: ['#0B2730', '#1E545A', '#A7E0C9'], water: ['#115E59', '#0D4347', '#062328'], hillColor: '#0A2E2B', sunColor: 'rgba(224,242,254,0.9)' },
  { lakeVi: 'Đầm Sen Ban Mê', lakeEn: 'Ban Me Lotus Pond', targetScore: 440, casts: 7, zoneRadius: 16.5, speedMult: 1.02, drainRate: 0.48, sky: ['#1F2038', '#523C5F', '#F4A28C'], water: ['#1A4552', '#123240', '#091A26'], hillColor: '#1E1D33', sunColor: 'rgba(254,215,170,0.92)' },
  { lakeVi: 'Thác Đray Nur', lakeEn: 'Dray Nur Rapids', targetScore: 550, casts: 8, zoneRadius: 15.5, speedMult: 1.1, drainRate: 0.51, sky: ['#0B1D33', '#1D4E6B', '#67C6D4'], water: ['#0E5066', '#0A3A4F', '#051F2E'], hillColor: '#0A2A3B', sunColor: 'rgba(224,242,254,0.9)' },
  { lakeVi: 'Sông Sêrêpốk Hoàng Hôn', lakeEn: 'Serepok Sunset River', targetScore: 670, casts: 8, zoneRadius: 14.8, speedMult: 1.17, drainRate: 0.54, sky: ['#2B1410', '#8C3B24', '#F6B86A'], water: ['#3D3431', '#222E36', '#0C1720'], hillColor: '#3A1912', sunColor: 'rgba(253,224,71,0.96)' },
  { lakeVi: 'Hồ Tuyền Lâm Sương Sớm', lakeEn: 'Tuyen Lam Misty Lake', targetScore: 790, casts: 8, zoneRadius: 14.0, speedMult: 1.24, drainRate: 0.57, sky: ['#0C142B', '#253661', '#7A89B8'], water: ['#153252', '#0E2440', '#071426'], hillColor: '#111C38', sunColor: 'rgba(226,232,240,0.85)' },
  { lakeVi: 'Hẻm Núi Bazan', lakeEn: 'Basalt Gorge Waters', targetScore: 910, casts: 8, zoneRadius: 13.4, speedMult: 1.3, drainRate: 0.6, sky: ['#241114', '#6E262A', '#E38B59'], water: ['#2C353D', '#18242E', '#0A131A'], hillColor: '#381518', sunColor: 'rgba(254,215,170,0.92)' },
  { lakeVi: 'Thác Pongour Trăng Rằm', lakeEn: 'Pongour Moonlit Falls', targetScore: 1050, casts: 8, zoneRadius: 12.8, speedMult: 1.36, drainRate: 0.63, sky: ['#050B18', '#0F2544', '#2F5B78'], water: ['#0C2D47', '#082035', '#04101C'], hillColor: '#07172E', sunColor: 'rgba(241,245,249,0.95)' },
  { lakeVi: 'Hồ Tà Đùng Vịnh Xanh', lakeEn: 'Ta Dung Emerald Bay', targetScore: 1180, casts: 9, zoneRadius: 12.2, speedMult: 1.42, drainRate: 0.66, sky: ['#041E1C', '#0F4D44', '#46B39A'], water: ['#0A4744', '#063133', '#031A1D'], hillColor: '#052B26', sunColor: 'rgba(209,250,229,0.9)' },
  { lakeVi: 'Sông Krông Ana Bão Tố', lakeEn: 'Krong Ana Storm River', targetScore: 1320, casts: 9, zoneRadius: 11.7, speedMult: 1.48, drainRate: 0.69, sky: ['#0B1020', '#242B4A', '#566482'], water: ['#152538', '#0D1A2B', '#060D17'], hillColor: '#131930', sunColor: 'rgba(186,230,253,0.65)' },
  { lakeVi: 'Đầm Long Vương Cà Phê', lakeEn: 'Dragon King Reservoir', targetScore: 1480, casts: 9, zoneRadius: 11.2, speedMult: 1.54, drainRate: 0.72, sky: ['#1C091E', '#57193B', '#D96B43'], water: ['#29223B', '#16162B', '#0A0A17'], hillColor: '#2B0D24', sunColor: 'rgba(253,186,116,0.95)' },
  { lakeVi: 'Hồ Hoàng Kim ROAR Reserve', lakeEn: 'ROAR Reserve Golden Lake', targetScore: 1680, casts: 9, zoneRadius: 10.6, speedMult: 1.62, drainRate: 0.76, sky: ['#071E13', '#12472E', '#C6A667'], water: ['#0C3C30', '#072A23', '#031714'], hillColor: '#08291A', sunColor: 'rgba(254,249,195,0.98)' },
];

function getFishStage(stage: number): FishStageConfig {
  if (stage <= FISH_STAGES.length) return FISH_STAGES[stage - 1];
  const base = FISH_STAGES[(stage - 1) % FISH_STAGES.length];
  const extra = stage - FISH_STAGES.length;
  return {
    ...base,
    lakeVi: `${base.lakeVi} +${extra}`,
    lakeEn: `${base.lakeEn} +${extra}`,
    targetScore: 1680 + extra * 220,
    zoneRadius: Math.max(9.2, 10.6 - extra * 0.25),
    speedMult: Math.min(1.95, 1.62 + extra * 0.06),
    drainRate: Math.min(0.88, 0.76 + extra * 0.02),
  };
}

const W = 520;
const H = 340;

export const RoarFishGame: React.FC<RoarFishGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 320);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialStage = Math.max(1, savedProgress?.current_level || 1);
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(() => Math.max(initialStage, savedProgress?.max_level || 1));
  const [phase, setPhase] = useState<'ready' | 'idle' | 'aiming' | 'waiting' | 'reeling' | 'stage_clear' | 'ended'>('ready');
  const [totalScore, setTotalScore] = useState(0);
  const [stageScore, setStageScore] = useState(0);
  const [castsLeft, setCastsLeft] = useState(() => getFishStage(initialStage).casts);
  const [streak, setStreak] = useState(0);
  const [catches, setCatches] = useState<CatchSpecies[]>([]);
  const [lastCatch, setLastCatch] = useState<{ fish: CatchSpecies; pts: number; perfect: boolean } | null>(null);
  const [clearStars, setClearStars] = useState<1 | 2 | 3>(3);
  const [clearBonus, setClearBonus] = useState(0);
  const [bestScore, setBestScore] = useState(() => Math.max(0, savedProgress?.best_score || 0));
  const [muted, setMuted] = useState(gameSound.muted);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);

  const stageCfg = useMemo(() => getFishStage(stage), [stage]);
  const nextStageCfg = useMemo(() => getFishStage(stage + 1), [stage]);

  const holdingRef = useRef(false);
  const simRef = useRef({
    stage: initialStage,
    cfg: getFishStage(initialStage),
    phase: 'ready' as 'ready' | 'idle' | 'aiming' | 'waiting' | 'reeling' | 'stage_clear' | 'ended',
    stageScore: 0,
    totalScore: 0,
    castsLeft: getFishStage(initialStage).casts,
    streak: 0,
    castPower: 50,
    castDir: 1,
    luckyCast: false,
    bobberX: 300,
    bobberY: 225,
    biteTimer: 0,
    fishPos: 50,
    fishTarget: 50,
    fishVel: 0,
    fishTick: 0,
    barPos: 45,
    barVel: 0,
    catchProgress: 32,
    inZoneTicks: 0,
    totalReelTicks: 0,
    activeFish: SPECIES[0],
    ripples: [] as Array<{ x: number; y: number; r: number; a: number }>,
    swimmers: Array.from({ length: 7 }, (_, i) => ({
      x: 70 + i * 65,
      y: 215 + (i % 3) * 32,
      vx: (i % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.55),
      size: 12 + (i % 3) * 5,
    })),
    juice: createJuiceState(W, H, 22),
  });

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'fish') gameSound.stopGameBgm();
    };
  }, []);

  const startStage = useCallback((targetStage: number, keepTotalScore = false) => {
    const cfg = getFishStage(targetStage);
    const s = simRef.current;
    s.stage = targetStage;
    s.cfg = cfg;
    s.phase = 'idle';
    s.stageScore = 0;
    if (!keepTotalScore) s.totalScore = 0;
    s.castsLeft = cfg.casts;
    s.streak = 0;
    s.ripples = [];
    setStage(targetStage);
    setPhase('idle');
    setStageScore(0);
    if (!keepTotalScore) setTotalScore(0);
    setCastsLeft(cfg.casts);
    setStreak(0);
    setCatches([]);
    setLastCatch(null);
    setClaimMessage(null);
    setShowFireworks(false);
    gameSound.chillBell();
  }, []);

  const beginAimCast = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'idle') return;
    s.phase = 'aiming';
    s.castPower = 15;
    s.castDir = 1;
    setPhase('aiming');
    setLastCatch(null);
    gameSound.tick();
  }, []);

  const releaseCast = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'aiming') return;
    const isSweet = s.castPower >= 76 && s.castPower <= 92;
    s.luckyCast = isSweet;
    s.phase = 'waiting';
    s.bobberX = 200 + (s.castPower / 100) * 245;
    s.bobberY = 208 + Math.random() * 50;
    s.biteTimer = Math.max(45, 70 + Math.floor(Math.random() * 75) - (isSweet ? 20 : 0));
    s.ripples.push({ x: s.bobberX, y: s.bobberY, r: 6, a: 0.95 });
    setPhase('waiting');
    gameSound.fishCast();
    if (isSweet) {
      triggerPraise(s.juice, isVi ? 'QUĂNG CHUẨN +LUCK!' : 'PERFECT CAST +LUCK!', s.bobberX, 145, 'gold');
    }
    window.setTimeout(() => gameSound.fishSplash(), 180);
  }, [isVi]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp') {
        e.preventDefault();
        const p = simRef.current.phase;
        if (p === 'idle') beginAimCast();
        else if (p === 'aiming') releaseCast();
        holdingRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp') holdingRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [beginAimCast, releaseCast]);

  useEffect(() => {
    let raf = 0;

    const completeStageCheck = (finalStageScore: number, finalTotalScore: number) => {
      const s = simRef.current;
      if (finalStageScore >= s.cfg.targetScore) {
        const bonus = 100 + s.stage * 35;
        const nextTotal = finalTotalScore + bonus;
        s.totalScore = nextTotal;
        const ratio = finalStageScore / s.cfg.targetScore;
        const stars: 1 | 2 | 3 = ratio >= 1.38 ? 3 : ratio >= 1.15 ? 2 : 1;
        setClearStars(stars);
        setClearBonus(bonus);
        setTotalScore(nextTotal);
        s.phase = 'stage_clear';
        setPhase('stage_clear');
        setShowFireworks(true);
        gameSound.victoryFanfare();

        const nextMax = Math.max(maxStage, s.stage + 1);
        const nextBest = Math.max(bestScore, nextTotal);
        setMaxStage(nextMax);
        setBestScore(nextBest);
        onSaveProgress?.({
          currentLevel: s.stage + 1,
          maxLevel: nextMax,
          bestScore: nextBest,
        });
      } else {
        s.phase = 'ended';
        setPhase('ended');
        gameSound.gameOver();
        if (finalTotalScore > bestScore) {
          setBestScore(finalTotalScore);
          onSaveProgress?.({
            currentLevel: s.stage,
            maxLevel: Math.max(maxStage, s.stage),
            bestScore: finalTotalScore,
          });
        }
      }
    };

    const finishCast = (caught: boolean) => {
      const s = simRef.current;
      const fish = s.activeFish;
      let nextStageScore = s.stageScore;
      let nextTotal = s.totalScore;

      if (caught) {
        const perfect = s.totalReelTicks > 0 && s.inZoneTicks / s.totalReelTicks >= 0.82;
        s.streak += 1;
        const streakMult = 1 + Math.min(0.6, (s.streak - 1) * 0.15);
        const pts = Math.round(fish.points * (perfect ? 1.45 : 1) * streakMult);
        nextStageScore += pts;
        nextTotal += pts;
        s.stageScore = nextStageScore;
        s.totalScore = nextTotal;

        gameSound.fishCatch(fish.rare || perfect);
        triggerPraise(
          s.juice,
          `${fish.emoji} +${pts}${perfect ? ' PERFECT!' : ''}`,
          s.bobberX,
          145,
          fish.rare || perfect ? 'gold' : 'emerald'
        );
        setLastCatch({ fish, pts, perfect });
        setCatches((prev) => [fish, ...prev]);
        setStageScore(nextStageScore);
        setTotalScore(nextTotal);
        setStreak(s.streak);
        if (nextTotal > bestScore) {
          setBestScore(nextTotal);
          onSaveProgress?.({ currentLevel: s.stage, maxLevel: Math.max(maxStage, s.stage), bestScore: nextTotal });
        }
      } else {
        s.streak = 0;
        setStreak(0);
        gameSound.clawSlip();
        triggerPraise(s.juice, isVi ? 'Cá tuột mất!' : 'Escaped!', s.bobberX, 155, 'fire');
      }

      s.castsLeft -= 1;
      setCastsLeft(s.castsLeft);
      if (s.castsLeft <= 0) {
        completeStageCheck(nextStageScore, nextTotal);
      } else {
        s.phase = 'idle';
        setPhase('idle');
      }
    };

    const pickFishForStage = () => {
      const s = simRef.current;
      const eligible = SPECIES.filter((sp) => sp.minStage <= s.stage);
      const luckBoost = s.luckyCast ? 0.24 : 0;
      const roll = Math.min(0.99, Math.random() + luckBoost);
      const bosses = eligible.filter((sp) => sp.boss);
      const rares = eligible.filter((sp) => sp.rare && !sp.boss);
      const commons = eligible.filter((sp) => !sp.rare);
      if (bosses.length && roll > 0.88) return bosses[Math.floor(Math.random() * bosses.length)];
      if (rares.length && roll > 0.64) return rares[Math.floor(Math.random() * rares.length)];
      return commons[Math.floor(Math.random() * commons.length)] || SPECIES[0];
    };

    const loop = () => {
      const s = simRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      stepJuice(s.juice, W, H);

      for (const sw of s.swimmers) {
        sw.x += sw.vx;
        if (sw.x < 35 || sw.x > W - 35) sw.vx = -sw.vx;
      }

      for (let i = s.ripples.length - 1; i >= 0; i--) {
        s.ripples[i].r += 0.65;
        s.ripples[i].a -= 0.015;
        if (s.ripples[i].a <= 0) s.ripples.splice(i, 1);
      }

      if (s.phase === 'aiming') {
        s.castPower += s.castDir * (2.4 + s.stage * 0.12);
        if (s.castPower >= 100) {
          s.castPower = 100;
          s.castDir = -1;
        } else if (s.castPower <= 8) {
          s.castPower = 8;
          s.castDir = 1;
        }
      } else if (s.phase === 'waiting') {
        s.biteTimer -= 1;
        if (s.biteTimer % 34 === 0) {
          s.ripples.push({ x: s.bobberX, y: s.bobberY, r: 5, a: 0.7 });
        }
        if (s.biteTimer <= 0) {
          const picked = pickFishForStage();
          s.activeFish = picked;
          s.fishPos = 48;
          s.fishTarget = 24 + Math.random() * 55;
          s.fishVel = 0;
          s.fishTick = 0;
          s.barPos = 48;
          s.barVel = 0;
          s.catchProgress = 34;
          s.inZoneTicks = 0;
          s.totalReelTicks = 0;
          s.phase = 'reeling';
          setPhase('reeling');
          gameSound.fishBite();
          s.ripples.push({ x: s.bobberX, y: s.bobberY, r: 9, a: 1 });
        }
      } else if (s.phase === 'reeling') {
        s.fishTick++;
        const spd = s.activeFish.speed * s.cfg.speedMult;

        if (s.activeFish.behavior === 'sine') {
          s.fishTarget = 50 + Math.sin(s.fishTick * 0.045 * spd) * 34;
        } else if (s.activeFish.behavior === 'dart') {
          if (Math.random() < 0.042 * spd) s.fishTarget = 10 + Math.random() * 80;
        } else if (s.activeFish.behavior === 'erratic') {
          if (Math.random() < 0.06 * spd) s.fishTarget = 8 + Math.random() * 84;
        } else {
          if (Math.random() < 0.028 * spd) s.fishTarget = 14 + Math.random() * 72;
        }

        s.fishVel += (s.fishTarget - s.fishPos) * 0.014 * spd;
        s.fishVel *= 0.85;
        s.fishPos = Math.max(7, Math.min(93, s.fishPos + s.fishVel));

        if (holdingRef.current) s.barVel += 0.64;
        else s.barVel -= 0.49;
        s.barVel *= 0.88;
        s.barPos += s.barVel;

        const minBar = s.cfg.zoneRadius;
        const maxBar = 100 - s.cfg.zoneRadius;
        if (s.barPos < minBar) {
          s.barPos = minBar;
          s.barVel = Math.max(0, -s.barVel * 0.35);
        } else if (s.barPos > maxBar) {
          s.barPos = maxBar;
          s.barVel = Math.min(0, -s.barVel * 0.35);
        }

        s.totalReelTicks++;
        const inZone = Math.abs(s.fishPos - s.barPos) <= s.cfg.zoneRadius;
        if (inZone) {
          s.inZoneTicks++;
          s.catchProgress = Math.min(100, s.catchProgress + 0.84);
        } else {
          s.catchProgress = Math.max(0, s.catchProgress - s.cfg.drainRate);
        }

        if (Math.random() < 0.16) {
          s.ripples.push({ x: s.bobberX + (Math.random() - 0.5) * 14, y: s.bobberY, r: 4, a: 0.78 });
        }

        if (s.catchProgress >= 100) finishCast(true);
        else if (s.catchProgress <= 0) finishCast(false);
      }

      if (ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, 175);
        sky.addColorStop(0, s.cfg.sky[0]);
        sky.addColorStop(0.55, s.cfg.sky[1]);
        sky.addColorStop(1, s.cfg.sky[2]);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, 175);

        const sun = ctx.createRadialGradient(W * 0.68, 118, 6, W * 0.68, 118, 76);
        sun.addColorStop(0, s.cfg.sunColor);
        sun.addColorStop(0.45, 'rgba(251, 191, 36, 0.35)');
        sun.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, W, 180);

        ctx.fillStyle = s.cfg.hillColor;
        ctx.beginPath();
        ctx.moveTo(0, 175);
        for (let x = 0; x <= W; x += 26) {
          ctx.lineTo(x, 146 - Math.sin(x * 0.015 + s.stage) * 18 - Math.cos(x * 0.03) * 8);
        }
        ctx.lineTo(W, 175);
        ctx.closePath();
        ctx.fill();

        const water = ctx.createLinearGradient(0, 175, 0, H);
        water.addColorStop(0, s.cfg.water[0]);
        water.addColorStop(0.45, s.cfg.water[1]);
        water.addColorStop(1, s.cfg.water[2]);
        ctx.fillStyle = water;
        ctx.fillRect(0, 175, W, H - 175);

        ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
        for (let row = 0; row < 8; row++) {
          const wy = 184 + row * 16;
          const waveW = 80 - row * 7 + Math.sin(performance.now() * 0.003 + row) * 10;
          ctx.fillRect(W * 0.68 - waveW / 2, wy, waveW, 3);
        }

        ctx.fillStyle = 'rgba(2, 18, 20, 0.36)';
        for (const sw of s.swimmers) {
          ctx.save();
          ctx.translate(sw.x, sw.y);
          ctx.scale(sw.vx > 0 ? 1 : -1, 1);
          ctx.beginPath();
          ctx.ellipse(0, 0, sw.size, sw.size * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-sw.size + 2, 0);
          ctx.lineTo(-sw.size - 7, -5);
          ctx.lineTo(-sw.size - 7, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Wooden Pier & Fisherman
        ctx.fillStyle = '#5C3A21';
        ctx.fillRect(0, 182, 118, 12);
        ctx.fillStyle = '#3E2514';
        ctx.fillRect(22, 194, 10, 48);
        ctx.fillRect(92, 194, 10, 48);

        ctx.fillStyle = '#0B2418';
        ctx.beginPath();
        ctx.arc(76, 152, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.moveTo(58, 150);
        ctx.lineTo(76, 134);
        ctx.lineTo(94, 150);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#065F46';
        ctx.fillRect(66, 162, 20, 22);

        const rodTipX = 162;
        const rodTipY = s.phase === 'reeling' ? 124 + Math.sin(performance.now() * 0.03) * 7 : 108;
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(86, 166);
        ctx.quadraticCurveTo(126, 126, rodTipX, rodTipY);
        ctx.stroke();

        // Cast Power Sweet-Spot Gauge during 'aiming'
        if (s.phase === 'aiming') {
          const gx = 155;
          const gy = 48;
          const gw = 190;
          ctx.fillStyle = 'rgba(7, 25, 22, 0.85)';
          ctx.beginPath();
          ctx.roundRect(gx - 8, gy - 22, gw + 16, 46, 10);
          ctx.fill();
          ctx.strokeStyle = '#C6A667';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.fillStyle = '#FDE68A';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(isVi ? 'CANH VÙNG VÀNG +LUCK!' : 'HIT GOLD ZONE FOR +LUCK!', gx + gw / 2, gy - 7);

          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.roundRect(gx, gy, gw, 14, 6);
          ctx.fill();
          // Gold sweet spot (76..92%)
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(gx + gw * 0.76, gy, gw * 0.16, 14);
          // Moving indicator
          const px = gx + (s.castPower / 100) * gw;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(px - 2.5, gy - 3, 5, 20);
        }

        for (const rp of s.ripples) {
          ctx.strokeStyle = `rgba(254, 243, 199, ${rp.a})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r * 1.6, rp.r * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (s.phase === 'waiting' || s.phase === 'reeling') {
          const bobY = s.bobberY + (s.phase === 'reeling' ? Math.sin(performance.now() * 0.04) * 5 : Math.sin(performance.now() * 0.006) * 2.5);
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(rodTipX, rodTipY);
          ctx.quadraticCurveTo((rodTipX + s.bobberX) / 2, bobY - 22, s.bobberX, bobY);
          ctx.stroke();

          ctx.fillStyle = s.activeFish.boss && s.phase === 'reeling' ? '#FACC15' : '#EF4444';
          ctx.beginPath();
          ctx.arc(s.bobberX, bobY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(s.bobberX, bobY + 2, 4, 0, Math.PI);
          ctx.fill();
        }

        // Interactive Vertical Tension Reel Bar
        if (s.phase === 'reeling') {
          const bx = W - 64;
          const by = 38;
          const bh = 256;

          ctx.fillStyle = 'rgba(7, 30, 20, 0.9)';
          ctx.beginPath();
          ctx.roundRect(bx - 10, by - 10, 52, bh + 20, 12);
          ctx.fill();
          ctx.strokeStyle = s.activeFish.boss ? '#FACC15' : '#C6A667';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#0F3D3E';
          ctx.beginPath();
          ctx.roundRect(bx, by, 22, bh, 8);
          ctx.fill();

          const zoneH = bh * ((s.cfg.zoneRadius * 2) / 100);
          const zoneCenterY = by + bh - (s.barPos / 100) * bh;
          const inZone = Math.abs(s.fishPos - s.barPos) <= s.cfg.zoneRadius;
          ctx.fillStyle = inZone ? 'rgba(52, 211, 153, 0.85)' : 'rgba(52, 211, 153, 0.42)';
          ctx.beginPath();
          ctx.roundRect(bx + 1, Math.max(by, Math.min(by + bh - zoneH, zoneCenterY - zoneH / 2)), 20, zoneH, 6);
          ctx.fill();

          const fishY = by + bh - (s.fishPos / 100) * bh;
          ctx.font = '16px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(s.activeFish.emoji, bx + 11, fishY + 6);

          ctx.fillStyle = '#1E293B';
          ctx.fillRect(bx + 28, by, 7, bh);
          const pH = (s.catchProgress / 100) * bh;
          ctx.fillStyle = s.catchProgress > 65 ? '#34D399' : '#FACC15';
          ctx.fillRect(bx + 28, by + bh - pH, 7, pH);
        }

        drawChillAtmosphere(ctx, s.juice, W, H);
        drawJuiceOverlay(ctx, s.juice, W, H);
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bestScore, isVi, maxStage, onSaveProgress]);

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimMessage(null);
    try {
      const res = await onPlayReal(useExtra, Math.max(totalScore, stageScore));
      if (res?.won) {
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else if (res?.error) {
        setClaimMessage(res.error);
      }
    } catch (e: any) {
      setClaimMessage(e?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const tier = getDifficultyTier(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#082423] text-[#F8F5EF] border border-[#C6A667]/30 shadow-lg">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-black/30 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-[#FDE68A]">
            <Trophy className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{totalScore.toLocaleString()}</span>
            <span className="text-white/50 font-normal">/ {minScore}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-200 font-semibold tabular-nums">
            <Anchor className="w-3.5 h-3.5" />
            {isVi ? `Còn ${castsLeft} lần` : `${castsLeft} casts`}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-200 tabular-nums">
            <Fish className="w-3.5 h-3.5" />
            {catches.length}
          </span>
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 text-orange-300 font-extrabold tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              x{(1 + Math.min(0.6, (streak - 1) * 0.15)).toFixed(2)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {totalScore >= minScore && phase !== 'ready' && phase !== 'ended' && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaimReward(remainingFreeToday <= 0)}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-[#071E14] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isVi ? 'Nhận quà' : 'Claim'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const on = gameSound.toggleGameBgm('fish');
              setBgmOn(on);
              setMuted(gameSound.muted);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
              bgmOn ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Nhạc Hồ Chill' : 'Lake BGM'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(!muted);
              if (!muted) {
                gameSound.stopGameBgm();
                setBgmOn(false);
              }
            }}
            className="w-8 h-7 rounded-lg bg-white/10 border border-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="px-4 pt-2.5">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={stageScore}
          progressTarget={stageCfg.targetScore}
          unitLabel={isVi ? 'đ' : 'pts'}
          challengeNote={`${isVi ? stageCfg.lakeVi : stageCfg.lakeEn}`}
          isVi={isVi}
          onSelectStage={(s) => startStage(s, false)}
        />
      </div>

      {/* Lake Canvas */}
      <div className="relative w-full aspect-[520/340] max-h-[380px] mx-auto select-none">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-full block" />

        {lastCatch && phase === 'idle' && (
          <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-black/70 border border-[#C6A667]/50 text-xs flex items-center gap-2">
            <span className="text-lg">{lastCatch.fish.emoji}</span>
            <div>
              <p className="font-bold text-[#FDE68A]">{isVi ? lastCatch.fish.nameVi : lastCatch.fish.nameEn}</p>
              <p className="text-[10px] text-emerald-300 tabular-nums">
                +{lastCatch.pts} pts {lastCatch.perfect ? '· PERFECT x1.45' : ''}
              </p>
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#072020]/86 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center space-y-2.5">
            <Sparkles className="w-8 h-8 text-[#FDE68A]" />
            <div className="text-xs font-bold text-emerald-300">
              {isVi ? `Màn ${stage} · ${stageCfg.lakeVi} (${tier.labelVi})` : `Stage ${stage} · ${stageCfg.lakeEn} (${tier.labelEn})`}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FDE68A]">
              {isVi ? 'ROAR Câu Cá Chill · 12 Hồ Cao Nguyên' : 'ROAR Highland Fishing · 12 Lakes'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md">
              {isVi
                ? `Đạt ${stageCfg.targetScore.toLocaleString()}đ trong ${stageCfg.casts} lần thả câu để qua hồ mới! Canh vùng vàng khi quăng để gọi Thần Ngư & Rương ROAR.`
                : `Score ${stageCfg.targetScore.toLocaleString()} pts in ${stageCfg.casts} casts to unlock the next lake! Hit the gold cast zone for rare boss fish.`}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, false)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] font-extrabold text-sm cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isVi ? `Thả câu Màn ${stage}` : `Fish Stage ${stage}`}</span>
            </button>
          </div>
        )}

        {phase === 'stage_clear' && (
          <StageClearModal
            stage={stage}
            score={totalScore}
            stars={clearStars}
            bonusText={`+${clearBonus.toLocaleString()}đ`}
            nextPreview={`${isVi ? nextStageCfg.lakeVi : nextStageCfg.lakeEn} (${nextStageCfg.targetScore}đ)`}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, true)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 bg-[#072020]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Trophy className="w-9 h-9 text-[#FDE68A]" />
            <h3 className="font-serif text-2xl font-bold text-[#FDE68A]">
              {isVi ? `Chưa đủ chỉ tiêu Màn ${stage}!` : `Stage ${stage} Goal Missed!`}
            </h3>
            <p className="text-sm text-emerald-200 font-semibold tabular-nums">
              {isVi
                ? `Đạt ${stageScore.toLocaleString()} / ${stageCfg.targetScore.toLocaleString()}đ · Câu được ${catches.length} cá`
                : `Scored ${stageScore.toLocaleString()} / ${stageCfg.targetScore.toLocaleString()} pts · ${catches.length} caught`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage(stage, false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? `Câu lại Màn ${stage}` : `Retry Stage ${stage}`}</span>
              </button>
              {totalScore >= minScore && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#071E14] text-xs font-extrabold cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>{isSignedIn ? (isVi ? 'Nhận quà thật' : 'Claim Reward') : isVi ? 'Đăng nhập' : 'Sign in'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const activeRewards = rewards.filter((r) => r.active);
                  if (activeRewards.length) onDemoResult(activeRewards[Math.floor(Math.random() * activeRewards.length)]);
                }}
                className="px-3.5 py-2 rounded-xl border border-white/25 text-xs font-semibold hover:bg-white/10 cursor-pointer"
              >
                {isVi ? 'Quà Demo' : 'Demo Prize'}
              </button>
            </div>
            {claimMessage && <p className="text-xs text-amber-300">{claimMessage}</p>}
          </div>
        )}
      </div>

      {/* Primary Action Dock */}
      <div className="p-3 bg-black/30 border-t border-white/10 flex items-center justify-between gap-3">
        {phase === 'idle' ? (
          <button
            type="button"
            onClick={beginAimCast}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] font-extrabold text-sm cursor-pointer transition shadow"
          >
            🎣 {isVi ? 'CANH LỰC QUĂNG CẦN (SPACE)' : 'AIM & CAST LINE (SPACE)'}
          </button>
        ) : phase === 'aiming' ? (
          <button
            type="button"
            onClick={releaseCast}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111111] font-extrabold text-sm cursor-pointer transition shadow-lg animate-pulse"
          >
            ✨ {isVi ? 'THẢ CẦN NGAY! (CANH VÙNG VÀNG)' : 'RELEASE NOW! (HIT GOLD ZONE)'}
          </button>
        ) : phase === 'waiting' ? (
          <div className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-xs sm:text-sm font-bold text-amber-200 animate-pulse">
            🌊 {isVi ? 'Đang chờ cá cắn câu...' : 'Waiting for a bite...'}
          </div>
        ) : phase === 'reeling' ? (
          <button
            type="button"
            onPointerDown={() => {
              holdingRef.current = true;
            }}
            onPointerUp={() => {
              holdingRef.current = false;
            }}
            onPointerLeave={() => {
              holdingRef.current = false;
            }}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#062018] font-extrabold text-sm cursor-pointer select-none shadow-lg"
          >
            ⚡ {isVi ? 'NHẤN GIỮ KÉO CẦN LÊN (SPACE)' : 'HOLD TO REEL IN (SPACE)'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => startStage(stage, false)}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-sm cursor-pointer"
          >
            {isVi ? `Bắt đầu Màn ${stage}` : `Start Stage ${stage}`}
          </button>
        )}
        <div className="hidden sm:block text-[11px] text-white/65 shrink-0 tabular-nums">
          {isSignedIn ? `${userPoints.toLocaleString()} pts` : `${isVi ? 'Kỷ lục' : 'Best'}: ${bestScore.toLocaleString()}`}
        </div>
      </div>
    </div>
  );
};
