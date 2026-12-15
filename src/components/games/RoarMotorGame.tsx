import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Fuel,
  Gift,
  Music,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar, getDifficultyTier } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  stepJuice,
  triggerPraise,
} from './roarGameJuice';

interface RoarMotorGameProps {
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

const W = 540;
const H = 340;

interface MotorStageConfig {
  nameVi: string;
  nameEn: string;
  targetDistM: number;
  ampScale: number;
  freqScale: number;
  fuelDrain: number;
  fuelInterval: number; // every N pickups
  gravity: number;
  rain: boolean;
  sky: [string, string, string];
  hillTint: string;
  grassColor: string;
  soilTop: string;
  soilBottom: string;
  sunColor: string;
}

const MOTOR_STAGES: MotorStageConfig[] = [
  {
    nameVi: 'Đồi Bình Minh Ban Mê',
    nameEn: 'Ban Me Dawn Hills',
    targetDistM: 250,
    ampScale: 0.72,
    freqScale: 0.88,
    fuelDrain: 0.038,
    fuelInterval: 7,
    gravity: 0.34,
    rain: false,
    sky: ['#0B3022', '#1D5B3E', '#E6B87A'],
    hillTint: 'rgba(10, 42, 28, 0.45)',
    grassColor: '#34D399',
    soilTop: '#5C3A21',
    soilBottom: '#2D1A0E',
    sunColor: 'rgba(254, 243, 199, 0.95)',
  },
  {
    nameVi: 'Thung Lũng Thông Đà Lạt',
    nameEn: 'Da Lat Pine Valley',
    targetDistM: 320,
    ampScale: 0.86,
    freqScale: 0.96,
    fuelDrain: 0.043,
    fuelInterval: 8,
    gravity: 0.35,
    rain: false,
    sky: ['#0F2937', '#1E515E', '#A7D7C5'],
    hillTint: 'rgba(12, 46, 54, 0.48)',
    grassColor: '#2DD4BF',
    soilTop: '#4E3629',
    soilBottom: '#231712',
    sunColor: 'rgba(224, 242, 254, 0.9)',
  },
  {
    nameVi: 'Đèo Cà Phê Hoàng Hôn',
    nameEn: 'Golden Coffee Pass',
    targetDistM: 390,
    ampScale: 1.0,
    freqScale: 1.04,
    fuelDrain: 0.048,
    fuelInterval: 8,
    gravity: 0.36,
    rain: false,
    sky: ['#2B1810', '#7C3820', '#F5B971'],
    hillTint: 'rgba(54, 24, 16, 0.48)',
    grassColor: '#84CC16',
    soilTop: '#6B3418',
    soilBottom: '#2E1308',
    sunColor: 'rgba(253, 224, 71, 0.95)',
  },
  {
    nameVi: 'Dốc Đỏ Bazan Đắk Lắk',
    nameEn: 'Dak Lak Basalt Ridge',
    targetDistM: 460,
    ampScale: 1.12,
    freqScale: 1.1,
    fuelDrain: 0.052,
    fuelInterval: 9,
    gravity: 0.37,
    rain: false,
    sky: ['#1F1218', '#5B2133', '#E88D67'],
    hillTint: 'rgba(42, 16, 26, 0.5)',
    grassColor: '#F59E0B',
    soilTop: '#7C2D12',
    soilBottom: '#351006',
    sunColor: 'rgba(254, 215, 170, 0.95)',
  },
  {
    nameVi: 'Đèo Mưa Cao Nguyên',
    nameEn: 'Monsoon Highland Pass',
    targetDistM: 530,
    ampScale: 1.22,
    freqScale: 1.15,
    fuelDrain: 0.056,
    fuelInterval: 9,
    gravity: 0.37,
    rain: true,
    sky: ['#0B1524', '#1E3A5F', '#4B6B8A'],
    hillTint: 'rgba(11, 27, 46, 0.55)',
    grassColor: '#10B981',
    soilTop: '#3E2E23',
    soilBottom: '#1C1410',
    sunColor: 'rgba(186, 230, 253, 0.6)',
  },
  {
    nameVi: 'Chạng Vạng Cầu Đất',
    nameEn: 'Cau Dat Twilight',
    targetDistM: 600,
    ampScale: 1.3,
    freqScale: 1.2,
    fuelDrain: 0.06,
    fuelInterval: 10,
    gravity: 0.38,
    rain: false,
    sky: ['#14102B', '#372963', '#D97757'],
    hillTint: 'rgba(24, 18, 52, 0.54)',
    grassColor: '#34D399',
    soilTop: '#4A2B26',
    soilBottom: '#1F1112',
    sunColor: 'rgba(254, 202, 202, 0.9)',
  },
  {
    nameVi: 'Vách Đá Sêrêpốk',
    nameEn: 'Serepok Canyon',
    targetDistM: 670,
    ampScale: 1.38,
    freqScale: 1.24,
    fuelDrain: 0.064,
    fuelInterval: 10,
    gravity: 0.38,
    rain: false,
    sky: ['#0A2422', '#17544A', '#D8B46C'],
    hillTint: 'rgba(8, 36, 33, 0.52)',
    grassColor: '#4ADE80',
    soilTop: '#593A1E',
    soilBottom: '#26170A',
    sunColor: 'rgba(254, 240, 138, 0.92)',
  },
  {
    nameVi: 'Đường Đua Mây Mù',
    nameEn: 'Cloud Forest Run',
    targetDistM: 740,
    ampScale: 1.44,
    freqScale: 1.28,
    fuelDrain: 0.067,
    fuelInterval: 10,
    gravity: 0.39,
    rain: true,
    sky: ['#0F172A', '#334155', '#94A3B8'],
    hillTint: 'rgba(15, 23, 42, 0.56)',
    grassColor: '#38BDF8',
    soilTop: '#3F3530',
    soilBottom: '#1C1917',
    sunColor: 'rgba(241, 245, 249, 0.75)',
  },
  {
    nameVi: 'Hẻm Núi Lửa Chư Đăng Ya',
    nameEn: 'Volcano Crater Trail',
    targetDistM: 810,
    ampScale: 1.5,
    freqScale: 1.32,
    fuelDrain: 0.07,
    fuelInterval: 11,
    gravity: 0.39,
    rain: false,
    sky: ['#1F0C0A', '#6E2118', '#F97316'],
    hillTint: 'rgba(48, 14, 10, 0.56)',
    grassColor: '#FBBF24',
    soilTop: '#5C1E12',
    soilBottom: '#240A06',
    sunColor: 'rgba(254, 215, 170, 0.95)',
  },
  {
    nameVi: 'Đêm Trăng Đắk Nông',
    nameEn: 'Moonlit Dak Nong',
    targetDistM: 880,
    ampScale: 1.56,
    freqScale: 1.36,
    fuelDrain: 0.073,
    fuelInterval: 11,
    gravity: 0.4,
    rain: false,
    sky: ['#050B18', '#0F2544', '#2A4E6E'],
    hillTint: 'rgba(6, 16, 36, 0.6)',
    grassColor: '#2DD4BF',
    soilTop: '#2E2A38',
    soilBottom: '#14121A',
    sunColor: 'rgba(226, 232, 240, 0.95)',
  },
  {
    nameVi: 'Siêu Đèo Tây Nguyên',
    nameEn: 'Extreme Highland Summit',
    targetDistM: 950,
    ampScale: 1.62,
    freqScale: 1.4,
    fuelDrain: 0.076,
    fuelInterval: 11,
    gravity: 0.4,
    rain: true,
    sky: ['#1A0B24', '#4A1942', '#C85A53'],
    hillTint: 'rgba(30, 10, 38, 0.58)',
    grassColor: '#FB7185',
    soilTop: '#4A2029',
    soilBottom: '#1D0A10',
    sunColor: 'rgba(253, 186, 116, 0.9)',
  },
  {
    nameVi: 'Cúp Vô Địch ROAR Pro',
    nameEn: 'ROAR Pro Championship',
    targetDistM: 1050,
    ampScale: 1.68,
    freqScale: 1.44,
    fuelDrain: 0.08,
    fuelInterval: 12,
    gravity: 0.41,
    rain: false,
    sky: ['#062216', '#114A31', '#D4A853'],
    hillTint: 'rgba(6, 32, 20, 0.55)',
    grassColor: '#FDE047',
    soilTop: '#52341A',
    soilBottom: '#211308',
    sunColor: 'rgba(254, 249, 195, 0.98)',
  },
];

function getMotorStage(stage: number): MotorStageConfig {
  if (stage <= MOTOR_STAGES.length) return MOTOR_STAGES[stage - 1];
  const base = MOTOR_STAGES[(stage - 1) % MOTOR_STAGES.length];
  const extra = stage - MOTOR_STAGES.length;
  return {
    ...base,
    nameVi: `${base.nameVi} +${extra}`,
    nameEn: `${base.nameEn} +${extra}`,
    targetDistM: 1050 + extra * 110,
    ampScale: Math.min(1.9, 1.68 + extra * 0.04),
    freqScale: Math.min(1.6, 1.44 + extra * 0.03),
    fuelDrain: Math.min(0.095, 0.08 + extra * 0.003),
    fuelInterval: Math.min(13, 12 + Math.floor(extra / 2)),
  };
}

function terrainHeight(wx: number, cfg: MotorStageConfig, seed: number): number {
  const flatStart = Math.min(1, Math.max(0, (wx - 130) / 220));
  const f = cfg.freqScale;
  const a = cfg.ampScale * flatStart;
  return (
    236 +
    Math.sin(wx * 0.0041 * f + seed) * 34 * a +
    Math.sin(wx * 0.0112 * f + 1.3 + seed * 0.5) * 18 * a +
    Math.cos(wx * 0.0022 * f + seed * 0.25) * 22 * a
  );
}

interface Pickup {
  id: number;
  x: number;
  kind: 'bean' | 'fuel' | 'gold' | 'nitro';
  collected: boolean;
}

export const RoarMotorGame: React.FC<RoarMotorGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 350);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialStage = Math.max(1, savedProgress?.current_level || 1);
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(() => Math.max(initialStage, savedProgress?.max_level || 1));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stage_clear' | 'ended'>('ready');
  const [score, setScore] = useState(0);
  const [distanceM, setDistanceM] = useState(0);
  const [fuel, setFuel] = useState(100);
  const [nitro, setNitro] = useState(40);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [flips, setFlips] = useState(0);
  const [clearStars, setClearStars] = useState<1 | 2 | 3>(3);
  const [clearBonus, setClearBonus] = useState(0);
  const [bestScore, setBestScore] = useState(() => Math.max(0, savedProgress?.best_score || 0));
  const [muted, setMuted] = useState(gameSound.muted);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const [endReason, setEndReason] = useState<'fuel' | 'flip'>('fuel');

  const stageCfg = useMemo(() => getMotorStage(stage), [stage]);
  const nextStageCfg = useMemo(() => getMotorStage(stage + 1), [stage]);

  const controlsRef = useRef({ gas: false, brake: false, nitro: false });
  const stateRef = useRef({
    stage: initialStage,
    cfg: getMotorStage(initialStage),
    seed: initialStage * 1.7,
    targetX: 110 + getMotorStage(initialStage).targetDistM * 8,
    phase: 'ready' as 'ready' | 'playing' | 'stage_clear' | 'ended',
    x: 110,
    y: 205,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    grounded: true,
    fuel: 100,
    nitro: 40,
    score: 0,
    baseScore: 0,
    airRotation: 0,
    flips: 0,
    wheelSpin: 0,
    pickups: [] as Pickup[],
    nextPickupX: 250,
    pickupId: 1,
    juice: createJuiceState(W, H, 18),
    lastRevAt: 0,
    rainDrops: Array.from({ length: 42 }, () => ({ x: Math.random() * W, y: Math.random() * H, l: 8 + Math.random() * 10 })),
  });

  const spawnPickupsUpTo = (limitX: number) => {
    const s = stateRef.current;
    const stopX = Math.min(limitX, s.targetX - 70);
    while (s.nextPickupX < stopX) {
      const isFuel = s.pickupId % s.cfg.fuelInterval === 0;
      const isNitro = !isFuel && s.pickupId % 11 === 0;
      const isGold = !isFuel && !isNitro && s.pickupId % 4 === 0;
      s.pickups.push({
        id: s.pickupId++,
        x: s.nextPickupX,
        kind: isFuel ? 'fuel' : isNitro ? 'nitro' : isGold ? 'gold' : 'bean',
        collected: false,
      });
      s.nextPickupX += isFuel ? 175 : 112 + Math.random() * 50;
    }
  };

  const startStage = useCallback((targetStage: number, keepScore = false) => {
    const cfg = getMotorStage(targetStage);
    const seed = targetStage * 1.73;
    const s = stateRef.current;
    s.stage = targetStage;
    s.cfg = cfg;
    s.seed = seed;
    s.targetX = 110 + cfg.targetDistM * 8;
    s.phase = 'playing';
    s.x = 110;
    s.y = terrainHeight(110, cfg, seed) - 24;
    s.vx = 0;
    s.vy = 0;
    s.angle = 0;
    s.angVel = 0;
    s.grounded = true;
    s.fuel = 100;
    s.nitro = 45;
    s.baseScore = keepScore ? s.score : 0;
    s.score = s.baseScore;
    s.airRotation = 0;
    s.flips = 0;
    s.wheelSpin = 0;
    s.pickups = [];
    s.nextPickupX = 240;
    s.pickupId = 1;
    s.juice = createJuiceState(W, H, 18);
    spawnPickupsUpTo(2600);

    setStage(targetStage);
    setPhase('playing');
    setScore(s.score);
    setDistanceM(0);
    setFuel(100);
    setNitro(45);
    setSpeedKmh(0);
    setFlips(0);
    setClaimMessage(null);
    setShowFireworks(false);
    gameSound.motorRev();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') controlsRef.current.gas = true;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') controlsRef.current.brake = true;
      if (e.key === 'Shift' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') controlsRef.current.nitro = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') controlsRef.current.gas = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') controlsRef.current.brake = false;
      if (e.key === 'Shift' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') controlsRef.current.nitro = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (gameSound.getActiveBgmTrack() === 'motor') gameSound.stopGameBgm();
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let hudCounter = 0;
    spawnPickupsUpTo(2200);

    const loop = () => {
      const s = stateRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      stepJuice(s.juice, W, H);

      if (s.phase === 'playing') {
        const { gas, brake, nitro: nitroPressed } = controlsRef.current;
        const rearGround = terrainHeight(s.x - 18, s.cfg, s.seed);
        const frontGround = terrainHeight(s.x + 18, s.cfg, s.seed);
        const slope = Math.atan2(frontGround - rearGround, 36);
        const boosting = nitroPressed && s.nitro > 1 && s.fuel > 0;

        s.vy += s.cfg.gravity;
        if (s.grounded) {
          if (gas && s.fuel > 0) {
            s.vx += Math.cos(slope) * 0.36;
            s.fuel = Math.max(0, s.fuel - (s.cfg.fuelDrain + 0.08));
            if (performance.now() - s.lastRevAt > 350) {
              s.lastRevAt = performance.now();
              gameSound.motorRev();
            }
          }
          if (boosting) {
            s.vx += Math.cos(slope) * 0.55;
            s.nitro = Math.max(0, s.nitro - 0.9);
            s.fuel = Math.max(0, s.fuel - 0.04);
          }
          if (brake) {
            s.vx -= 0.3;
          }
          s.vx += Math.sin(slope) * 0.25;
          s.vx *= s.cfg.rain ? 0.989 : 0.984;
          const maxSpd = boosting ? 14.5 : 11.4;
          s.vx = Math.max(-4.5, Math.min(maxSpd, s.vx));
          s.angle += (slope - s.angle) * 0.28;
          s.angVel *= 0.68;
          s.airRotation = 0;
        } else {
          if (gas) s.angVel -= 0.0085;
          if (brake) s.angVel += 0.0085;
          if (boosting) {
            s.vx = Math.min(14.8, s.vx + 0.22);
            s.nitro = Math.max(0, s.nitro - 0.8);
          }
          s.angVel = Math.max(-0.145, Math.min(0.145, s.angVel * 0.96));
          s.angle += s.angVel;
          s.airRotation += Math.abs(s.angVel);
          if (s.airRotation >= Math.PI * 1.72) {
            s.airRotation = 0;
            s.flips += 1;
            const flipPts = 120 + s.stage * 15;
            s.score += flipPts;
            s.nitro = Math.min(100, s.nitro + 35);
            gameSound.motorFlip();
            triggerPraise(s.juice, `FLIP +${flipPts}!`, W * 0.42, 118, 'gold');
          }
        }

        s.fuel = Math.max(0, s.fuel - s.cfg.fuelDrain);
        s.x = Math.max(60, s.x + s.vx);
        s.y += s.vy;
        s.wheelSpin += s.vx * 0.13;

        const newGroundY = (terrainHeight(s.x - 16, s.cfg, s.seed) + terrainHeight(s.x + 16, s.cfg, s.seed)) * 0.5;
        if (s.y >= newGroundY - 22) {
          const normAngle = Math.atan2(Math.sin(s.angle), Math.cos(s.angle));
          if (!s.grounded && Math.abs(normAngle) > 2.28) {
            s.phase = 'ended';
            setEndReason('flip');
            setPhase('ended');
            gameSound.gameOver();
            const finalScore = Math.round(s.score + Math.max(0, s.x - 110) * 0.14);
            s.score = finalScore;
            setScore(finalScore);
            if (finalScore > bestScore) {
              setBestScore(finalScore);
              onSaveProgress?.({ currentLevel: s.stage, maxLevel: Math.max(maxStage, s.stage), bestScore: finalScore });
            }
          } else {
            s.y = newGroundY - 22;
            if (s.vy > 3.8) s.vy = -s.vy * 0.14;
            else s.vy = 0;
            s.grounded = true;
          }
        } else {
          s.grounded = false;
        }

        // Check Stage Finish Arch!
        if (s.x >= s.targetX) {
          s.phase = 'stage_clear';
          const stageBonus = 150 + s.stage * 40 + Math.round(s.fuel * 2);
          const finalScore = Math.round(s.score + Math.max(0, s.x - 110) * 0.14) + stageBonus;
          s.score = finalScore;
          const stars: 1 | 2 | 3 = s.fuel >= 45 || s.flips >= 2 ? 3 : s.fuel >= 20 || s.flips >= 1 ? 2 : 1;
          setClearBonus(stageBonus);
          setClearStars(stars);
          setScore(finalScore);
          setDistanceM(s.cfg.targetDistM);
          setFlips(s.flips);
          setPhase('stage_clear');
          setShowFireworks(true);
          gameSound.victoryFanfare();

          const nextMax = Math.max(maxStage, s.stage + 1);
          const nextBest = Math.max(bestScore, finalScore);
          setMaxStage(nextMax);
          setBestScore(nextBest);
          onSaveProgress?.({
            currentLevel: s.stage + 1,
            maxLevel: nextMax,
            bestScore: nextBest,
          });
        }

        // Collect pickups
        spawnPickupsUpTo(s.x + 1200);
        for (const p of s.pickups) {
          if (p.collected) continue;
          const py = terrainHeight(p.x, s.cfg, s.seed) - 26;
          if (Math.hypot(p.x - s.x, py - s.y) < 35) {
            p.collected = true;
            if (p.kind === 'fuel') {
              s.fuel = Math.min(100, s.fuel + 42);
              s.score += 35;
              gameSound.motorFuel();
              triggerPraise(s.juice, '+FUEL!', W * 0.42, 110, 'emerald');
            } else if (p.kind === 'nitro') {
              s.nitro = Math.min(100, s.nitro + 55);
              s.score += 50;
              gameSound.catchGolden();
              triggerPraise(s.juice, 'NITRO +55%!', W * 0.42, 108, 'gold');
            } else if (p.kind === 'gold') {
              s.score += 70;
              s.nitro = Math.min(100, s.nitro + 20);
              gameSound.catchGolden();
              triggerPraise(s.juice, '+70', W * 0.42, 115, 'gold');
            } else {
              s.score += 22;
              s.nitro = Math.min(100, s.nitro + 10);
              gameSound.catchGood();
            }
          }
        }

        if (s.fuel <= 0 && Math.abs(s.vx) < 0.35 && s.grounded && s.phase === 'playing') {
          s.phase = 'ended';
          setEndReason('fuel');
          setPhase('ended');
          const finalScore = Math.round(s.score + Math.max(0, s.x - 110) * 0.14);
          s.score = finalScore;
          setScore(finalScore);
          gameSound.gameOver();
          if (finalScore > bestScore) {
            setBestScore(finalScore);
            onSaveProgress?.({ currentLevel: s.stage, maxLevel: Math.max(maxStage, s.stage), bestScore: finalScore });
          }
        }

        hudCounter++;
        if (hudCounter % 5 === 0) {
          const dist = Math.max(0, Math.min(s.cfg.targetDistM, Math.round((s.x - 110) / 8)));
          setDistanceM(dist);
          setScore(Math.round(s.score + Math.max(0, s.x - 110) * 0.14));
          setFuel(Math.round(s.fuel));
          setNitro(Math.round(s.nitro));
          setSpeedKmh(Math.round(Math.abs(s.vx) * 9));
          setFlips(s.flips);
        }
      }

      if (ctx) {
        ctx.save();
        applyJuiceShake(ctx, s.juice, W, H);

        // Biome Sky
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, s.cfg.sky[0]);
        sky.addColorStop(0.55, s.cfg.sky[1]);
        sky.addColorStop(1, s.cfg.sky[2]);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Sun / Moon
        const sunGrad = ctx.createRadialGradient(W * 0.78, 72, 8, W * 0.78, 72, 84);
        sunGrad.addColorStop(0, s.cfg.sunColor);
        sunGrad.addColorStop(0.42, 'rgba(251, 191, 36, 0.32)');
        sunGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, W, H);

        drawChillAtmosphere(ctx, s.juice, W, H);

        const camX = s.x - 150;

        // Parallax Distant Hills
        ctx.fillStyle = s.cfg.hillTint;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let px = 0; px <= W; px += 18) {
          const wx = px + camX * 0.25;
          const hy = 162 + Math.sin(wx * 0.003 + s.seed) * 32 + Math.cos(wx * 0.007) * 14;
          ctx.lineTo(px, hy);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        // Terrain Fill
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let px = 0; px <= W; px += 8) {
          ctx.lineTo(px, terrainHeight(px + camX, s.cfg, s.seed));
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        const soilGrad = ctx.createLinearGradient(0, 170, 0, H);
        soilGrad.addColorStop(0, s.cfg.soilTop);
        soilGrad.addColorStop(1, s.cfg.soilBottom);
        ctx.fillStyle = soilGrad;
        ctx.fill();

        // Grass Ridge
        ctx.beginPath();
        for (let px = 0; px <= W; px += 8) {
          const py = terrainHeight(px + camX, s.cfg, s.seed);
          if (px === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = s.cfg.grassColor;
        ctx.lineWidth = 7;
        ctx.stroke();

        // Finish Archway
        const finSX = s.targetX - camX;
        if (finSX > -40 && finSX < W + 60) {
          const finY = terrainHeight(s.targetX, s.cfg, s.seed);
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(finSX - 4, finY - 96, 8, 96);
          ctx.fillStyle = '#C6A667';
          ctx.beginPath();
          ctx.roundRect(finSX - 38, finY - 104, 76, 24, 6);
          ctx.fill();
          ctx.fillStyle = '#111111';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🏁 MÀN ${s.stage}`, finSX, finY - 88);
        }

        // Draw Pickups
        for (const p of s.pickups) {
          if (p.collected) continue;
          const sx = p.x - camX;
          if (sx < -30 || sx > W + 30) continue;
          const sy = terrainHeight(p.x, s.cfg, s.seed) - 26 + Math.sin(performance.now() * 0.005 + p.id) * 4;
          ctx.save();
          ctx.translate(sx, sy);
          if (p.kind === 'fuel') {
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.roundRect(-12, -14, 24, 26, 5);
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⛽', 0, 4);
          } else if (p.kind === 'nitro') {
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#E0F2FE';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#082F49';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⚡', 0, 4);
          } else {
            ctx.fillStyle = p.kind === 'gold' ? '#FACC15' : '#D97706';
            ctx.beginPath();
            ctx.arc(0, 0, p.kind === 'gold' ? 12 : 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FEF9C3';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#451A03';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(p.kind === 'gold' ? '★' : '☕', 0, 4);
          }
          ctx.restore();
        }

        // Draw ROAR Coffee Delivery Van
        const carScreenX = s.x - camX;
        const carScreenY = s.y;
        const boosting = controlsRef.current.nitro && s.nitro > 1 && s.phase === 'playing';
        ctx.save();
        ctx.translate(carScreenX, carScreenY);
        ctx.rotate(s.angle);

        // Nitro exhaust flame!
        if (boosting) {
          const flameLen = 18 + Math.random() * 14;
          const fg = ctx.createLinearGradient(-28, -4, -28 - flameLen, -4);
          fg.addColorStop(0, '#38BDF8');
          fg.addColorStop(0.5, '#FACC15');
          fg.addColorStop(1, 'rgba(249,115,22,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(-28, -9);
          ctx.lineTo(-28 - flameLen, -4);
          ctx.lineTo(-28, 2);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = '#00552B';
        ctx.beginPath();
        ctx.roundRect(-28, -22, 56, 24, 7);
        ctx.fill();
        ctx.strokeStyle = boosting ? '#38BDF8' : '#C6A667';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.roundRect(4, -18, 18, 12, 3);
        ctx.fill();

        ctx.fillStyle = '#C6A667';
        ctx.fillRect(-20, -27, 26, 5);
        ctx.fillStyle = '#F8F5EF';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ROAR', -10, -7);

        ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
        ctx.beginPath();
        ctx.moveTo(28, -10);
        ctx.lineTo(74, -22);
        ctx.lineTo(74, 4);
        ctx.closePath();
        ctx.fill();

        for (const wx of [-17, 17]) {
          ctx.save();
          ctx.translate(wx, 5);
          ctx.rotate(s.wheelSpin);
          ctx.fillStyle = '#18181B';
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#C6A667';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(5, 0);
          ctx.moveTo(0, -5);
          ctx.lineTo(0, 5);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // Monsoon rain effect on rainy stages
        if (s.cfg.rain) {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
          ctx.lineWidth = 1.2;
          for (const d of s.rainDrops) {
            d.x -= 3.5;
            d.y += 9;
            if (d.y > H) {
              d.y = -10;
              d.x = Math.random() * W;
            }
            if (d.x < 0) d.x = W;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x - 3, d.y + d.l);
            ctx.stroke();
          }
        }

        // Compact Canvas Speedometer
        ctx.fillStyle = 'rgba(7, 25, 17, 0.72)';
        ctx.beginPath();
        ctx.roundRect(10, 10, 82, 24, 7);
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${Math.round(Math.abs(s.vx) * 9)} km/h`, 18, 26);

        drawJuiceOverlay(ctx, s.juice, W, H);
        ctx.restore();
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bestScore, maxStage, onSaveProgress]);

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimMessage(null);
    try {
      const res = await onPlayReal(useExtra, score);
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

  const handleDemoSpin = () => {
    const activeRewards = rewards.filter((r) => r.active);
    if (!activeRewards.length) return;
    gameSound.victoryFanfare();
    onDemoResult(activeRewards[Math.floor(Math.random() * activeRewards.length)]);
  };

  const tier = getDifficultyTier(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#0A2519] text-[#F8F5EF] border border-[#C6A667]/30 shadow-lg">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-black/30 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-[#FDE68A]">
            <Trophy className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{score.toLocaleString()}</span>
            <span className="text-white/50 font-normal">/ {minScore}</span>
          </span>
          <div className="flex items-center gap-1.5" title={isVi ? 'Nhiên liệu' : 'Fuel'}>
            <Fuel className={`w-3.5 h-3.5 ${fuel < 25 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`} />
            <div className="w-16 h-2 rounded-full bg-white/15 overflow-hidden">
              <div className={`h-full transition-all ${fuel < 25 ? 'bg-red-500' : 'bg-emerald-400'}`} style={{ width: `${fuel}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-1.5" title="Espresso Nitro">
            <Zap className="w-3.5 h-3.5 text-sky-300" />
            <div className="w-14 h-2 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full bg-sky-400 transition-all" style={{ width: `${nitro}%` }} />
            </div>
          </div>
          {flips > 0 && <span className="font-mono font-bold text-amber-300 tabular-nums">🔄 {flips}</span>}
        </div>

        <div className="flex items-center gap-1.5">
          {score >= minScore && phase === 'playing' && (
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
              const on = gameSound.toggleGameBgm('motor');
              setBgmOn(on);
              setMuted(gameSound.muted);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
              bgmOn ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Nhạc Roadtrip' : 'Roadtrip BGM'}</span>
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
          progressCurrent={distanceM}
          progressTarget={stageCfg.targetDistM}
          unitLabel="m"
          challengeNote={`${isVi ? stageCfg.nameVi : stageCfg.nameEn}${stageCfg.rain ? (isVi ? ' · Mưa trơn' : ' · Rain') : ''}`}
          isVi={isVi}
          onSelectStage={(s) => startStage(s, false)}
        />
      </div>

      {/* Canvas Viewport */}
      <div className="relative w-full aspect-[540/340] max-h-[380px] mx-auto bg-[#0B3022] select-none">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-full block" />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#071E14]/86 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center space-y-2.5">
            <Flame className="w-8 h-8 text-[#FDE68A]" />
            <div className="text-xs font-bold text-emerald-300">
              {isVi ? `Màn ${stage} · ${stageCfg.nameVi} (${tier.labelVi})` : `Stage ${stage} · ${stageCfg.nameEn} (${tier.labelEn})`}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FDE68A]">
              {isVi ? 'ROAR Lái Xe Cao Nguyên · 12+ Chặng Đua' : 'ROAR Highland Rally · 12+ Stages'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md">
              {isVi
                ? `Cán đích ${stageCfg.targetDistM}m để qua màn! Gom hạt cà phê nạp Nitro ⚡, tiếp xăng ⛽ đúng lúc và nhào lộn trên không nhận thưởng lớn.`
                : `Reach the ${stageCfg.targetDistM}m finish arch! Collect beans to charge Nitro ⚡, grab fuel ⛽, and land air flips!`}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, false)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] font-extrabold text-sm cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isVi ? `Xuất phát Màn ${stage}` : `Start Stage ${stage}`}</span>
            </button>
          </div>
        )}

        {phase === 'stage_clear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={clearStars}
            bonusText={`+${clearBonus.toLocaleString()}đ`}
            nextPreview={`${isVi ? nextStageCfg.nameVi : nextStageCfg.nameEn} (${nextStageCfg.targetDistM}m)`}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, true)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 bg-[#071E14]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Trophy className="w-9 h-9 text-[#FDE68A]" />
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FDE68A]">
              {endReason === 'flip'
                ? isVi
                  ? `Xe lật tại Màn ${stage}!`
                  : `Van Flipped on Stage ${stage}!`
                : isVi
                ? `Hết nhiên liệu tại Màn ${stage}!`
                : `Out of Fuel on Stage ${stage}!`}
            </h3>
            <p className="text-sm text-emerald-200 font-semibold tabular-nums">
              {isVi
                ? `Điểm: ${score.toLocaleString()} · ${distanceM}/${stageCfg.targetDistM}m · Kỷ lục: ${bestScore.toLocaleString()}`
                : `Score: ${score.toLocaleString()} · ${distanceM}/${stageCfg.targetDistM}m · Best: ${bestScore.toLocaleString()}`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage(stage, false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? `Chạy lại Màn ${stage}` : `Retry Stage ${stage}`}</span>
              </button>
              {score >= minScore && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#071E14] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>{isSignedIn ? (isVi ? 'Nhận quà thật' : 'Claim Reward') : isVi ? 'Đăng nhập' : 'Sign in'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDemoSpin}
                className="px-3.5 py-2 rounded-xl border border-white/25 text-xs font-semibold hover:bg-white/10 cursor-pointer"
              >
                {isVi ? 'Quà Demo' : 'Demo Prize'}
              </button>
            </div>
            {claimMessage && <p className="text-xs text-amber-300">{claimMessage}</p>}
          </div>
        )}
      </div>

      {/* Tactile Pedal & Nitro Controls */}
      <div className="p-3 bg-black/30 border-t border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onPointerDown={() => {
            controlsRef.current.brake = true;
          }}
          onPointerUp={() => {
            controlsRef.current.brake = false;
          }}
          onPointerLeave={() => {
            controlsRef.current.brake = false;
          }}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 active:scale-95 border border-red-400/40 text-red-100 font-extrabold text-xs sm:text-sm cursor-pointer select-none transition"
        >
          ◀ {isVi ? 'PHANH (←)' : 'BRAKE (←)'}
        </button>

        <button
          type="button"
          disabled={nitro < 5}
          onPointerDown={() => {
            controlsRef.current.nitro = true;
          }}
          onPointerUp={() => {
            controlsRef.current.nitro = false;
          }}
          onPointerLeave={() => {
            controlsRef.current.nitro = false;
          }}
          className="px-3.5 sm:px-5 min-h-[44px] py-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 active:scale-95 border border-sky-400/50 text-sky-100 font-extrabold text-xs sm:text-sm cursor-pointer select-none transition disabled:opacity-35 whitespace-nowrap"
        >
          ⚡ NITRO ({nitro}%)
        </button>

        <button
          type="button"
          onPointerDown={() => {
            controlsRef.current.gas = true;
          }}
          onPointerUp={() => {
            controlsRef.current.gas = false;
          }}
          onPointerLeave={() => {
            controlsRef.current.gas = false;
          }}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 active:scale-95 border border-emerald-400/50 text-emerald-100 font-extrabold text-xs sm:text-sm cursor-pointer select-none transition"
        >
          {isVi ? 'GA / FLIP (→)' : 'GAS / FLIP (→)'} ▶
        </button>
      </div>
      <div className="px-4 pb-2 bg-black/30 flex items-center justify-between text-[10px] text-white/55 tabular-nums">
        <span>{isVi ? `Tốc độ: ${speedKmh} km/h · Phím A/D + Shift tăng tốc` : `Speed: ${speedKmh} km/h · A/D + Shift Nitro`}</span>
        <span>{isSignedIn ? `${userPoints.toLocaleString()} pts` : `${isVi ? 'Kỷ lục' : 'Best'}: ${bestScore.toLocaleString()}`}</span>
      </div>
    </div>
  );
};
