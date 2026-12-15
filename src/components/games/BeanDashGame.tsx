import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Gift,
  Heart,
  Music,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface BeanDashGameProps {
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

type EntityKind = 'bean' | 'golden' | 'magnet' | 'turbo' | 'cone' | 'pothole' | 'scooter';

interface RoadEntity {
  id: number;
  lane: 0 | 1 | 2;
  y: number;
  kind: EntityKind;
  collected?: boolean;
}

const W = 360;
const H = 480;
const LANE_CENTERS = [90, 180, 270];
const PLAYER_Y = 392;
const GUEST_STORAGE_KEY = 'roar_beandash_best_v1';

interface DashStageSpec {
  targetMeters: number;
  baseSpeed: number;
  spawnInterval: number;
  obstacleRate: number;
  doubleObstacleChance: number;
  noteVi: string;
  noteEn: string;
}

function getDashStageSpec(stage: number): DashStageSpec {
  const s = Math.max(1, stage);
  return {
    targetMeters: 260 + (s - 1) * 120,
    baseSpeed: Math.min(440, 228 + (s - 1) * 24),
    spawnInterval: Math.max(0.32, 0.86 - (s - 1) * 0.055),
    obstacleRate: Math.min(0.62, 0.42 + (s - 1) * 0.03),
    doubleObstacleChance: s >= 3 ? Math.min(0.45, (s - 2) * 0.09) : 0,
    noteVi: s >= 3 ? 'Chướng ngại 2 làn · Cao tốc' : s >= 2 ? 'Tăng tốc độ đường phố' : 'Đường thoáng khởi động',
    noteEn: s >= 3 ? 'Double-lane hazards · Fast' : s >= 2 ? 'Faster traffic' : 'Open highway warm-up',
  };
}

export const BeanDashGame: React.FC<BeanDashGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 200);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const initialStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const [stageMeters, setStageMeters] = useState(0);
  const [stageClearBonus, setStageClearBonus] = useState(0);
  const [stageClearStars, setStageClearStars] = useState<1 | 2 | 3>(3);

  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'ended'>('ready');
  const [score, setScore] = useState(0);
  const [meters, setMeters] = useState(0);
  const [lives, setLives] = useState(3);
  const [magnetSec, setMagnetSec] = useState(0);
  const [turboSec, setTurboSec] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const remote = Number(savedProgress?.best_score || 0);
    try {
      return Math.max(remote, Number(localStorage.getItem(GUEST_STORAGE_KEY) || 0));
    } catch {
      return remote;
    }
  });
  const [muted, setMuted] = useState(gameSound.muted);
  const [lofiOn, setLofiOn] = useState(gameSound.lofiActive);
  const [submitting, setSubmitting] = useState(false);
  const [claimedThisRun, setClaimedThisRun] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'ended'>('ready');
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const laneRef = useRef<0 | 1 | 2>(1);
  const visualXRef = useRef<number>(LANE_CENTERS[1]);
  const jumpZRef = useRef(0);
  const jumpVzRef = useRef(0);
  const invulnRef = useRef(0);
  const magnetRef = useRef(0);
  const turboRef = useRef(0);
  const scoreRef = useRef(0);
  const metersRef = useRef(0);
  const stageMetersRef = useRef(0);
  const stageRef = useRef(initialStage);
  const maxStageRef = useRef(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const livesRef = useRef(3);
  const roadOffsetRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const entitiesRef = useRef<RoadEntity[]>([]);
  const nextIdRef = useRef(1);

  const moveLane = useCallback((delta: -1 | 1) => {
    if (phaseRef.current !== 'playing') return;
    const next = Math.max(0, Math.min(2, laneRef.current + delta)) as 0 | 1 | 2;
    if (next !== laneRef.current) {
      laneRef.current = next;
      gameSound.dashSwitch();
    }
  }, []);

  const triggerJump = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    if (jumpZRef.current <= 1) {
      jumpVzRef.current = 410;
      gameSound.dashJump();
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const endGame = useCallback(() => {
    phaseRef.current = 'ended';
    setPhase('ended');
    const finalScore = Math.round(scoreRef.current);
    const nextBest = Math.max(bestScore, finalScore);
    setBestScore(nextBest);
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, String(nextBest));
    } catch {
      // ignore
    }
    onSaveProgress?.({
      currentLevel: stageRef.current,
      maxLevel: maxStageRef.current,
      bestScore: nextBest,
    });
    if (finalScore >= minScore) {
      setShowFireworks(true);
      gameSound.victoryFanfare();
    } else {
      gameSound.gameOver();
    }
  }, [bestScore, minScore, onSaveProgress]);

  const completeStage = useCallback(() => {
    const curStage = stageRef.current;
    const bonus = curStage * 90 + livesRef.current * 25;
    scoreRef.current += bonus;
    const finalScore = Math.round(scoreRef.current);
    const nextMax = Math.max(maxStageRef.current, curStage + 1);
    maxStageRef.current = nextMax;
    setMaxStage(nextMax);
    setScore(finalScore);
    setStageClearBonus(bonus);
    setStageClearStars(livesRef.current >= 3 ? 3 : livesRef.current === 2 ? 2 : 1);
    const nextBest = Math.max(bestScore, finalScore);
    setBestScore(nextBest);
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, String(nextBest));
    } catch {
      // ignore
    }
    onSaveProgress?.({
      currentLevel: curStage + 1,
      maxLevel: nextMax,
      bestScore: nextBest,
    });
    phaseRef.current = 'stageclear';
    setPhase('stageclear');
    setShowFireworks(true);
    gameSound.victoryFanfare();
  }, [bestScore, onSaveProgress]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Sidewalks & Highland trees border
    ctx.fillStyle = '#0B2B1B';
    ctx.fillRect(0, 0, W, H);

    // Asphalt boulevard (3 lanes)
    ctx.fillStyle = '#1E2326';
    ctx.fillRect(42, 0, W - 84, H);

    // Golden curb stripes
    ctx.fillStyle = '#C6A667';
    ctx.fillRect(40, 0, 4, H);
    ctx.fillRect(W - 44, 0, 4, H);

    // Scrolling dashed lane dividers
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -roadOffsetRef.current;
    ctx.beginPath();
    ctx.moveTo(135, 0);
    ctx.lineTo(135, H);
    ctx.moveTo(225, 0);
    ctx.lineTo(225, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Scrolling roadside coffee bushes
    for (let i = -1; i < 8; i++) {
      const ty = ((i * 76 + roadOffsetRef.current) % (H + 80)) - 40;
      ctx.fillStyle = '#0F4B2C';
      ctx.beginPath();
      ctx.arc(18, ty, 13, 0, Math.PI * 2);
      ctx.arc(W - 18, ty + 32, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(16, ty - 2, 2.2, 0, Math.PI * 2);
      ctx.arc(W - 16, ty + 30, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Road Entities
    for (const ent of entitiesRef.current) {
      const ex = LANE_CENTERS[ent.lane];
      const ey = ent.y;
      if (ent.kind === 'pothole') {
        ctx.fillStyle = '#0D1012';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 26, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6B7280';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (ent.kind === 'cone') {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(ex, ey - 20);
        ctx.lineTo(ex - 16, ey + 14);
        ctx.lineTo(ex + 16, ey + 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(ex - 8, ey - 2, 16, 5);
      } else if (ent.kind === 'scooter') {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.roundRect(ex - 18, ey - 24, 36, 46, 10);
        ctx.fill();
        ctx.fillStyle = '#FCA5A5';
        ctx.fillRect(ex - 12, ey - 16, 24, 10);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(ex - 10, ey + 15, 20, 5);
      } else if (ent.kind === 'bean' || ent.kind === 'golden') {
        const isGold = ent.kind === 'golden';
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = isGold ? '#FDE047' : '#D97706';
        ctx.beginPath();
        ctx.ellipse(0, 0, isGold ? 13 : 10, isGold ? 16 : 13, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isGold ? '#FFFBEB' : '#78350F';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.quadraticCurveTo(4, 0, 0, 10);
        ctx.stroke();
        ctx.restore();
      } else if (ent.kind === 'magnet') {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(ex, ey, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#082F49';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧲', ex, ey + 1);
      } else if (ent.kind === 'turbo') {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(ex, ey, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', ex, ey + 1);
      }
    }

    // Player ROAR Courier + Espresso Tray
    const px = visualXRef.current;
    const pz = jumpZRef.current;
    const py = PLAYER_Y - pz;
    const scale = 1 + pz * 0.004;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(px, PLAYER_Y + 20, Math.max(10, 22 - pz * 0.14), 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);

    if (invulnRef.current > 0 && Math.floor(invulnRef.current * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Turbo or Magnet aura
    if (turboRef.current > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (magnetRef.current > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ROAR Green Delivery Jacket / Scooter body
    ctx.fillStyle = '#00552B';
    ctx.beginPath();
    ctx.roundRect(-18, -16, 36, 36, 12);
    ctx.fill();
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Steaming Golden Coffee Cup emblem on courier
    ctx.fillStyle = '#FAF6EE';
    ctx.beginPath();
    ctx.roundRect(-9, -9, 18, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-7, -3, 14, 7);
    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROAR', 0, 16);

    ctx.restore();
    ctx.restore();
  }, []);

  const startLoop = useCallback(() => {
    stopLoop();
    let prev = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      if (phaseRef.current === 'playing') {
        const spec = getDashStageSpec(stageRef.current);
        const baseSpeed = Math.min(510, spec.baseSpeed + stageMetersRef.current * 0.22);
        const speed = turboRef.current > 0 ? baseSpeed * 1.45 : baseSpeed;

        roadOffsetRef.current = (roadOffsetRef.current + speed * dt) % 40;
        const deltaMeters = (speed * dt) / 18;
        metersRef.current += deltaMeters;
        stageMetersRef.current += deltaMeters;
        scoreRef.current += (speed * dt) / 36;

        // Check stage clear target!
        if (stageMetersRef.current >= spec.targetMeters) {
          setStageMeters(spec.targetMeters);
          setMeters(Math.floor(metersRef.current));
          completeStage();
          drawScene();
          rafRef.current = requestAnimationFrame(tick);
          return;
        }

        // Smooth lane interpolation
        const targetX = LANE_CENTERS[laneRef.current];
        visualXRef.current += (targetX - visualXRef.current) * Math.min(1, dt * 18);

        // Jump physics
        if (jumpZRef.current > 0 || jumpVzRef.current > 0) {
          jumpZRef.current += jumpVzRef.current * dt;
          jumpVzRef.current -= 1150 * dt;
          if (jumpZRef.current <= 0) {
            jumpZRef.current = 0;
            jumpVzRef.current = 0;
          }
        }

        if (invulnRef.current > 0) invulnRef.current = Math.max(0, invulnRef.current - dt);
        if (magnetRef.current > 0) {
          magnetRef.current = Math.max(0, magnetRef.current - dt);
          setMagnetSec(Math.ceil(magnetRef.current));
        } else if (magnetSec > 0) {
          setMagnetSec(0);
        }
        if (turboRef.current > 0) {
          turboRef.current = Math.max(0, turboRef.current - dt);
          setTurboSec(Math.ceil(turboRef.current));
        } else if (turboSec > 0) {
          setTurboSec(0);
        }

        // Spawn obstacles & collectibles scaled to stage difficulty
        spawnTimerRef.current -= dt;
        if (spawnTimerRef.current <= 0) {
          spawnTimerRef.current = Math.max(0.28, spec.spawnInterval - stageMetersRef.current * 0.0004);
          const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          const roll = Math.random();
          const goodCut = 1 - spec.obstacleRate;
          let kind: EntityKind = 'bean';
          if (roll < goodCut * 0.62) kind = 'bean';
          else if (roll < goodCut * 0.80) kind = 'golden';
          else if (roll < goodCut * 0.90) kind = 'magnet';
          else if (roll < goodCut) kind = 'turbo';
          else {
            const obsRoll = (roll - goodCut) / Math.max(0.01, spec.obstacleRate);
            if (obsRoll < 0.4) kind = 'cone';
            else if (obsRoll < 0.7) kind = 'pothole';
            else kind = 'scooter';
          }

          entitiesRef.current.push({ id: nextIdRef.current++, lane, y: -32, kind });

          // Stage 3+: occasional double-lane obstacle (always leaves 1 safe lane)
          if (
            (kind === 'cone' || kind === 'pothole' || kind === 'scooter') &&
            Math.random() < spec.doubleObstacleChance
          ) {
            const otherLanes = ([0, 1, 2] as const).filter((l) => l !== lane);
            const secondLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
            const secondKind: EntityKind = Math.random() < 0.55 ? 'cone' : 'pothole';
            entitiesRef.current.push({ id: nextIdRef.current++, lane: secondLane, y: -32, kind: secondKind });
          }
        }

        // Move & collide entities
        const kept: RoadEntity[] = [];
        for (const ent of entitiesRef.current) {
          ent.y += speed * dt;

          // Magnet pulls beans into player's lane!
          if (
            magnetRef.current > 0 &&
            (ent.kind === 'bean' || ent.kind === 'golden') &&
            ent.y > PLAYER_Y - 150 &&
            ent.y < PLAYER_Y + 25
          ) {
            ent.lane = laneRef.current;
          }

          const sameLane = ent.lane === laneRef.current;
          const nearY = Math.abs(ent.y - PLAYER_Y) < 28;

          if (sameLane && nearY && !ent.collected) {
            if (ent.kind === 'bean') {
              ent.collected = true;
              scoreRef.current += 15;
              gameSound.catchGood();
              continue;
            }
            if (ent.kind === 'golden') {
              ent.collected = true;
              scoreRef.current += 35;
              gameSound.catchGolden();
              continue;
            }
            if (ent.kind === 'magnet') {
              ent.collected = true;
              magnetRef.current = 6.5;
              setMagnetSec(7);
              gameSound.coinClink();
              continue;
            }
            if (ent.kind === 'turbo') {
              ent.collected = true;
              turboRef.current = 4.5;
              setTurboSec(5);
              gameSound.ninjaFrenzy();
              continue;
            }

            // Obstacle collision (pothole & cone can be jumped over!)
            const jumpedOver = (ent.kind === 'pothole' || ent.kind === 'cone') && jumpZRef.current > 24;
            if (!jumpedOver) {
              if (turboRef.current > 0) {
                // Smash through obstacle while in Espresso Turbo!
                ent.collected = true;
                scoreRef.current += 20;
                gameSound.cubeSmash();
                continue;
              }
              if (invulnRef.current <= 0) {
                ent.collected = true;
                livesRef.current -= 1;
                setLives(livesRef.current);
                invulnRef.current = 1.4;
                gameSound.catchBad();
                if (livesRef.current <= 0) {
                  endGame();
                }
                continue;
              }
            }
          }

          if (ent.y < H + 48) kept.push(ent);
        }
        entitiesRef.current = kept;

        setScore(Math.round(scoreRef.current));
        setMeters(Math.floor(metersRef.current));
        setStageMeters(Math.floor(stageMetersRef.current));
      }

      drawScene();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [completeStage, drawScene, endGame, magnetSec, stopLoop, turboSec]);

  const startStage = useCallback((targetStage: number, keepProgress: boolean) => {
    const safeStage = Math.max(1, targetStage);
    stageRef.current = safeStage;
    setStage(safeStage);
    laneRef.current = 1;
    visualXRef.current = LANE_CENTERS[1];
    jumpZRef.current = 0;
    jumpVzRef.current = 0;
    invulnRef.current = 0;
    magnetRef.current = 0;
    turboRef.current = 0;
    stageMetersRef.current = 0;
    livesRef.current = 3;
    entitiesRef.current = [];
    spawnTimerRef.current = 0.5;
    if (!keepProgress) {
      scoreRef.current = 0;
      metersRef.current = 0;
      setScore(0);
      setMeters(0);
      setClaimedThisRun(false);
    }
    setStageMeters(0);
    setLives(3);
    setMagnetSec(0);
    setTurboSec(0);
    setShowFireworks(false);
    setPhase('playing');
    phaseRef.current = 'playing';
    gameSound.tick();
    startLoop();
  }, [startLoop]);

  const startGame = useCallback(() => {
    startStage(stageRef.current, false);
  }, [startStage]);

  useEffect(() => {
    drawScene();
    return () => stopLoop();
  }, [drawScene, stopLoop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveLane(1);
      } else if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveLane, triggerJump]);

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

  const reachedTarget = score >= minScore;
  const stageSpec = getDashStageSpec(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071A11] to-[#040D09] text-white border border-[#C6A667]/25 shadow-xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/35 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AdaptiveLogo className="h-6 w-auto" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#C6A667]">
              ROAR Bean Dash
            </div>
            <div className="text-[11px] text-white/70">
              {isEn ? `${meters}m · Target ${minScore} pts` : `Quãng đường ${meters}m · Mốc quà ${minScore} điểm`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-0.5 text-rose-400">
            {[0, 1, 2].map((i) => (
              <Heart key={i} className={`w-3.5 h-3.5 ${i < lives ? 'fill-current' : 'opacity-25'}`} />
            ))}
          </div>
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

      {/* Stage Progress & Active Powerups */}
      <div className="px-4 pt-3 max-w-[392px] mx-auto space-y-1.5">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={stageMeters}
          progressTarget={stageSpec.targetMeters}
          unitLabel="m"
          challengeNote={isEn ? stageSpec.noteEn : stageSpec.noteVi}
          isVi={!isEn}
          disabledSwitch={phase === 'playing'}
          onSelectStage={(next) => {
            setStage(next);
            stageRef.current = next;
            setStageMeters(0);
            stageMetersRef.current = 0;
            setPhase('ready');
            phaseRef.current = 'ready';
          }}
        />
        {(magnetSec > 0 || turboSec > 0) && (
          <div className="flex items-center gap-2 pt-0.5 text-[11px] font-bold">
            {magnetSec > 0 && (
              <span className="px-2 py-0.5 rounded bg-sky-500/25 text-sky-200 border border-sky-400/40">
                🧲 Magnet {magnetSec}s
              </span>
            )}
            {turboSec > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-400/40 inline-flex items-center gap-1">
                <Shield className="w-3 h-3" /> Espresso Turbo {turboSec}s
              </span>
            )}
          </div>
        )}
      </div>

      {/* Canvas & Swipe Area */}
      <div className="p-4 flex flex-col items-center">
        <div
          className="relative rounded-2xl overflow-hidden border border-[#C6A667]/30 shadow-2xl"
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            const t = e.changedTouches[0];
            if (!start || !t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 22) {
              moveLane(dx > 0 ? 1 : -1);
            } else if (dy < -22) {
              triggerJump();
            }
            touchStartRef.current = null;
          }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: W, height: H, maxWidth: '100%', touchAction: 'none' }}
            className="block select-none"
          />

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-black/72 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center space-y-3.5">
              <Zap className="w-10 h-10 text-[#C6A667]" />
              <h3 className="text-xl font-black text-white">
                {isEn ? `Stage ${stage} · ${stageSpec.targetMeters}m Sprint` : `Màn ${stage} · Chặng Giao ${stageSpec.targetMeters}m`}
              </h3>
              <p className="text-xs text-white/80 max-w-[260px] leading-relaxed">
                {isEn
                  ? 'Swipe or use ←/→ to switch lanes, ↑/Space to jump over cones & potholes. Clear the distance to unlock harder highways!'
                  : 'Vuốt hoặc bấm ←/→ chuyển làn, ↑/Space nhảy qua ổ gà & cọc tiêu. Về đích đủ quãng đường để mở màn cao tốc khó hơn!'}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8ba7c] text-[#111111] font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isEn ? `Start Stage ${stage}` : `Xuất Phát Màn ${stage}`}</span>
              </button>
            </div>
          )}
        </div>

        {/* Mobile/Desktop Thumb Pad */}
        <div className="w-full max-w-[360px] mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => moveLane(-1)}
            className="py-3 rounded-xl bg-white/10 active:bg-[#00552B] border border-white/15 text-white font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEn ? 'Left' : 'Trái'}</span>
          </button>
          <button
            type="button"
            onClick={triggerJump}
            className="py-3 rounded-xl bg-[#C6A667] active:bg-[#b29152] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
            <span>{isEn ? 'Jump' : 'Nhảy'}</span>
          </button>
          <button
            type="button"
            onClick={() => moveLane(1)}
            className="py-3 rounded-xl bg-white/10 active:bg-[#00552B] border border-white/15 text-white font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>{isEn ? 'Right' : 'Phải'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stage Clear Celebration */}
      {phase === 'stageclear' && (
        <StageClearModal
          stage={stage}
          score={score}
          stars={stageClearStars}
          bonusText={`+${stageClearBonus} pts`}
          nextPreview={
            isEn
              ? `${getDashStageSpec(stage + 1).targetMeters}m · ${getDashStageSpec(stage + 1).noteEn}`
              : `${getDashStageSpec(stage + 1).targetMeters}m · ${getDashStageSpec(stage + 1).noteVi}`
          }
          isVi={!isEn}
          onNextStage={() => startStage(stage + 1, true)}
          onReplayStage={() => startStage(stage, false)}
        />
      )}

      {/* Ended Overlay */}
      {phase === 'ended' && (
        <div className="absolute inset-0 z-30 bg-black/84 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-4">
          <Trophy className="w-11 h-11 text-[#FDE047]" />
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#C6A667]">
              {isEn ? 'Delivery Sprint Complete!' : 'Hoàn Thành Chuyến Giao Hàng!'}
            </div>
            <div className="text-3xl font-black text-white mt-1 tabular-nums">{score}</div>
            <div className="text-xs text-white/75 mt-1">
              {isEn
                ? `Distance ${meters}m · Best ${Math.max(bestScore, score)}`
                : `Quãng đường ${meters}m · Kỷ lục ${Math.max(bestScore, score)}`}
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
                  ? `Score ${minScore}+ pts to unlock real ROAR gifts!`
                  : `Đạt ${minScore}+ điểm để mở khóa nhận quà ROAR nhé!`}
              </p>
            ) : null}

            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Run Again' : 'Giao Chuyến Mới'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
