import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Layers,
  Music,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  getPraiseByTier,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

interface RoarHelixGameProps {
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

const W = 440;
const H = 540;
const SEGMENTS = 12;
const FLOOR_SPACING = 88;
const OUTER_RX = 136;
const OUTER_RY = 42;
const INNER_RX = 42;
const INNER_RY = 14;
const BALL_X = W / 2;
const BALL_FRONT_OFFSET_Y = 26;

type SegmentKind = 'empty' | 'safe' | 'hazard' | 'spring';

interface TowerFloor {
  index: number;
  y: number;
  segments: SegmentKind[];
  broken: boolean;
  isFinish?: boolean;
  splats: Array<{ angle: number; r: number }>;
  spinSpeed: number;
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
  life: number;
}

function buildTower(stageNum: number): TowerFloor[] {
  const floorCount = Math.min(34, 16 + stageNum * 2);
  const floors: TowerFloor[] = [];

  for (let i = 0; i < floorCount; i++) {
    const segs: SegmentKind[] = new Array(SEGMENTS).fill('safe');
    if (i === 0) {
      // Friendly starting landing floor with wide opening away from front
      segs[4] = 'empty';
      segs[5] = 'empty';
      segs[6] = 'empty';
    } else if (i === floorCount - 1) {
      // Solid golden trophy pedestal at bottom
      floors.push({
        index: i,
        y: i * FLOOR_SPACING,
        segments: new Array(SEGMENTS).fill('safe'),
        broken: false,
        isFinish: true,
        splats: [],
        spinSpeed: 0,
      });
      continue;
    } else {
      const gapSize = stageNum <= 2 ? 3 : stageNum <= 6 ? 2 : 2;
      const gapStart = Math.floor(Math.random() * SEGMENTS);
      for (let g = 0; g < gapSize; g++) {
        segs[(gapStart + g) % SEGMENTS] = 'empty';
      }
      // Optional second narrow gap on early/mid stages
      if (Math.random() < 0.35) {
        const g2 = (gapStart + 6) % SEGMENTS;
        segs[g2] = 'empty';
        if (stageNum <= 3) segs[(g2 + 1) % SEGMENTS] = 'empty';
      }
      // Hazard lava slices scale with stage
      const hazardCount = Math.min(4, Math.floor(1 + stageNum * 0.45));
      for (let h = 0; h < hazardCount; h++) {
        const idx = Math.floor(Math.random() * SEGMENTS);
        if (segs[idx] === 'safe') segs[idx] = 'hazard';
      }
      // Occasional glowing emerald spring pad
      if (i % 5 === 3) {
        const spIdx = segs.findIndex((s) => s === 'safe');
        if (spIdx >= 0) segs[spIdx] = 'spring';
      }
    }

    floors.push({
      index: i,
      y: i * FLOOR_SPACING,
      segments: segs,
      broken: false,
      splats: [],
      spinSpeed: stageNum >= 4 && i > 0 && i % 4 === 0 ? (i % 8 === 0 ? 0.008 : -0.008) * Math.min(2, stageNum / 4) : 0,
    });
  }
  return floors;
}

export const RoarHelixGame: React.FC<RoarHelixGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 300;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 20));
  const floorsRef = useRef<TowerFloor[]>([]);
  const shardsRef = useRef<Shard[]>([]);

  const [stage, setStage] = useState(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [floorsCleared, setFloorsCleared] = useState(0);
  const [totalFloors, setTotalFloors] = useState(18);
  const [streak, setStreak] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [soundOn, setSoundOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stageRef = useRef(stage);
  const scoreRef = useRef(0);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const soundRef = useRef(true);

  const towerAngleRef = useRef(0);
  const camYRef = useRef(-140);
  const ballRef = useRef({ y: -55, vy: 0, squash: 1, streak: 0, floorIdx: 0 });
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'helix') {
        gameSound.stopGameBgm();
      }
    };
  }, []);

  const onSaveProgressRef = useRef(onSaveProgress);
  const lastSavedKeyRef = useRef('');
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);

  useEffect(() => {
    const resolvedBest = Math.max(bestScore, score);
    const resolvedMax = Math.max(maxStage, stage);
    if (resolvedBest <= 0 && resolvedMax <= 1) return;
    const key = `${stage}:${resolvedMax}:${resolvedBest}`;
    if (lastSavedKeyRef.current === key) return;
    lastSavedKeyRef.current = key;
    onSaveProgressRef.current?.({
      currentLevel: stage,
      maxLevel: resolvedMax,
      bestScore: resolvedBest,
      stateJson: { stage, bestScore: resolvedBest },
    });
  }, [stage, maxStage, bestScore, score]);

  const ensureBgm = useCallback(() => {
    if (soundRef.current && gameSound.getActiveBgmTrack() !== 'helix') {
      const ok = gameSound.startGameBgm('helix');
      if (ok) setBgmOn(true);
    }
  }, []);

  const setupStage = useCallback((stageNum: number, resetScore = false, autoStart = true) => {
    stageRef.current = stageNum;
    setStage(stageNum);
    setMaxStage((m) => Math.max(m, stageNum));
    if (resetScore) {
      scoreRef.current = 0;
      setScore(0);
      setClaimed(false);
    }
    const tower = buildTower(stageNum);
    floorsRef.current = tower;
    shardsRef.current = [];
    towerAngleRef.current = 0;
    camYRef.current = -140;
    ballRef.current = { y: -58, vy: 0, squash: 1, streak: 0, floorIdx: 0 };
    setFloorsCleared(0);
    setTotalFloors(tower.length - 1);
    setStreak(0);
    const nextP = autoStart ? 'playing' : 'ready';
    phaseRef.current = nextP;
    setPhase(nextP);
  }, []);

  useEffect(() => {
    setupStage(Math.max(1, savedProgress?.current_level || 1), true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main 60fps pseudo-3D Helix render + physics
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const shatterFloor = (floor: TowerFloor, screenY: number, isFireball: boolean) => {
      floor.broken = true;
      for (let s = 0; s < SEGMENTS; s++) {
        if (floor.segments[s] === 'empty') continue;
        const a = towerAngleRef.current + (s / SEGMENTS) * Math.PI * 2;
        shardsRef.current.push({
          x: BALL_X + Math.cos(a) * 85,
          y: screenY + Math.sin(a) * 24,
          vx: Math.cos(a) * (3 + Math.random() * 4.5),
          vy: -2.2 - Math.random() * 3.5,
          w: 20 + Math.random() * 14,
          h: 10 + Math.random() * 6,
          rot: a,
          vRot: (Math.random() - 0.5) * 0.25,
          color: floor.segments[s] === 'hazard' ? '#F97316' : isFireball ? '#FDE047' : '#10B981',
          life: 1,
        });
      }
    };

    const loop = () => {
      const juice = juiceRef.current;
      const floors = floorsRef.current;
      const ball = ballRef.current;

      if (phaseRef.current === 'playing') {
        if (keysRef.current.left) towerAngleRef.current -= 0.062;
        if (keysRef.current.right) towerAngleRef.current += 0.062;

        // Spin moving floors on higher stages
        for (const fl of floors) {
          if (!fl.broken && fl.spinSpeed !== 0) {
            // Track individual spin visually by shifting segment check via phase
            fl.splats.forEach((sp) => (sp.angle += fl.spinSpeed));
          }
        }

        // Gravity & vertical bounce physics
        ball.vy = Math.min(12.5, ball.vy + 0.44);
        const prevY = ball.y;
        ball.y += ball.vy;
        ball.squash += (1 - ball.squash) * 0.22;

        // Check passing or landing on current floor
        const activeFloor = floors[ball.floorIdx];
        if (activeFloor && !activeFloor.broken) {
          const hitY = activeFloor.y - 12;
          if (ball.vy > 0 && prevY <= hitY + 14 && ball.y >= hitY) {
            // Determine which segment is right at the front (angle = Math.PI / 2)
            let relAngle = (Math.PI / 2 - towerAngleRef.current) % (Math.PI * 2);
            if (relAngle < 0) relAngle += Math.PI * 2;
            const segIdx = Math.floor((relAngle / (Math.PI * 2)) * SEGMENTS) % SEGMENTS;
            const segKind = activeFloor.segments[segIdx];
            const screenFloorY = activeFloor.y - camYRef.current;

            if (activeFloor.isFinish) {
              // Stage Victory!
              ball.y = hitY;
              ball.vy = -8;
              const bonus = 160 + stageRef.current * 45;
              scoreRef.current += bonus;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              setFloorsCleared(floors.length - 1);
              phaseRef.current = 'stageclear';
              setPhase('stageclear');
              setShowFireworks(true);
              window.setTimeout(() => setShowFireworks(false), 3200);
              triggerBombExplosion(juice, BALL_X, screenFloorY, 'mega', '#FDE047');
              if (soundRef.current) gameSound.victoryFanfare();
            } else if (segKind === 'empty') {
              // Clean drop through gap!
              ball.streak += 1;
              setStreak(ball.streak);
              shatterFloor(activeFloor, screenFloorY, ball.streak >= 3);
              ball.floorIdx += 1;
              setFloorsCleared(ball.floorIdx);

              const pts = 20 * ball.streak;
              scoreRef.current += pts;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              if (soundRef.current) gameSound.helixDropFloor(ball.streak);

              if (ball.streak >= 3) {
                const praise = getPraiseByTier(Math.min(5, ball.streak), isVi);
                triggerPraise(
                  juice,
                  praise.text,
                  BALL_X,
                  Math.max(90, screenFloorY - 24),
                  'fire',
                  `FIREBALL x${ball.streak}!`
                );
              }
            } else if (ball.streak >= 3) {
              // FIREBALL SMASH — destroys even hazard floors!
              ball.y = hitY;
              ball.vy = -9.2;
              ball.squash = 1.42;
              shatterFloor(activeFloor, screenFloorY, true);
              ball.floorIdx += 1;
              setFloorsCleared(ball.floorIdx);

              const smashPts = 90 + ball.streak * 25;
              scoreRef.current += smashPts;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              ball.streak = 0;
              setStreak(0);
              triggerBombExplosion(juice, BALL_X, screenFloorY + BALL_FRONT_OFFSET_Y, 'mega', '#FB923C');
              triggerLightning(juice, BALL_X, 0, BALL_X, screenFloorY + BALL_FRONT_OFFSET_Y, '#FEF08A', true);
              triggerPraise(juice, isVi ? 'PHÁ VỠ TẦNG!!' : 'MEGA SMASH!!', BALL_X, screenFloorY - 26, 'lightning', `+${smashPts}`);
              if (soundRef.current) gameSound.helixSmash();
            } else if (segKind === 'hazard') {
              // Hit lava hazard slice -> Game Over
              ball.y = hitY;
              phaseRef.current = 'gameover';
              setPhase('gameover');
              triggerBombExplosion(juice, BALL_X, screenFloorY + BALL_FRONT_OFFSET_Y, 'mega', '#EF4444');
              if (soundRef.current) gameSound.gameOver();
            } else {
              // Normal safe or spring bounce
              ball.y = hitY;
              ball.vy = segKind === 'spring' ? -13.2 : -8.9;
              ball.squash = 1.38;
              ball.streak = 0;
              setStreak(0);
              activeFloor.splats.push({ angle: relAngle, r: 10 + Math.random() * 5 });
              if (activeFloor.splats.length > 8) activeFloor.splats.shift();
              if (soundRef.current) {
                if (segKind === 'spring') gameSound.praiseChime(2);
                else gameSound.helixBounce();
              }
              if (segKind === 'spring') {
                triggerPraise(juice, isVi ? 'BẬT SIÊU CAO!' : 'SUPER BOUNCE!', BALL_X, screenFloorY - 24, 'emerald');
              }
            }
          }
        }

        // Smooth camera follow downward
        const targetCam = ball.y - 165;
        if (targetCam > camYRef.current) {
          camYRef.current += (targetCam - camYRef.current) * 0.14;
        }
      }

      // Update shattering shards
      for (const sh of shardsRef.current) {
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.vy += 0.28;
        sh.rot += sh.vRot;
        sh.life -= 0.028;
      }
      shardsRef.current = shardsRef.current.filter((s) => s.life > 0);

      stepJuice(juice, W, H);

      // --- RENDER PSEUDO-3D HELIX TOWER ---
      ctx.save();
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#071F17');
      sky.addColorStop(0.55, '#0F3325');
      sky.addColorStop(1, '#1B140C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      drawChillAtmosphere(ctx, juice, W, H);
      applyJuiceShake(ctx, juice, W, H);

      // Central metallic espresso brass tower column
      const colGrad = ctx.createLinearGradient(BALL_X - INNER_RX, 0, BALL_X + INNER_RX, 0);
      colGrad.addColorStop(0, '#1B140B');
      colGrad.addColorStop(0.32, '#8C6E3B');
      colGrad.addColorStop(0.5, '#FDE68A');
      colGrad.addColorStop(0.75, '#6B5228');
      colGrad.addColorStop(1, '#120D07');
      ctx.fillStyle = colGrad;
      ctx.fillRect(BALL_X - INNER_RX, 0, INNER_RX * 2, H);

      // Draw visible floors from bottom to top (painter's order so higher floors overlap lower ones cleanly!)
      const visibleFloors = floors.filter((fl) => {
        const sy = fl.y - camYRef.current;
        return !fl.broken && sy > -80 && sy < H + 90;
      });
      visibleFloors.sort((a, b) => b.y - a.y);

      const drawFloorRing = (fl: TowerFloor, isBackHalf: boolean) => {
        const sy = fl.y - camYRef.current;
        const step = (Math.PI * 2) / SEGMENTS;
        const thickness = 16;

        for (let s = 0; s < SEGMENTS; s++) {
          const kind = fl.segments[s];
          if (kind === 'empty') continue;
          const a0 = towerAngleRef.current + s * step;
          const a1 = a0 + step;
          const midA = (a0 + a1) / 2;
          const sinMid = Math.sin(midA);
          if (isBackHalf ? sinMid >= 0 : sinMid < 0) continue;

          const topFill = fl.isFinish
            ? '#FACC15'
            : kind === 'hazard'
            ? '#EF4444'
            : kind === 'spring'
            ? '#34D399'
            : '#164E38';
          const sideFill = fl.isFinish
            ? '#92400E'
            : kind === 'hazard'
            ? '#7F1D1D'
            : kind === 'spring'
            ? '#065F46'
            : '#09261B';

          // Extruded 3D thickness lip for front wedges
          if (!isBackHalf) {
            ctx.beginPath();
            ctx.ellipse(BALL_X, sy + thickness, OUTER_RX, OUTER_RY, 0, a0, a1);
            ctx.ellipse(BALL_X, sy, OUTER_RX, OUTER_RY, 0, a1, a0, true);
            ctx.closePath();
            ctx.fillStyle = sideFill;
            ctx.fill();
          }

          // Top surface arc slice
          ctx.beginPath();
          ctx.ellipse(BALL_X, sy, OUTER_RX, OUTER_RY, 0, a0, a1);
          ctx.ellipse(BALL_X, sy, INNER_RX, INNER_RY, 0, a1, a0, true);
          ctx.closePath();
          ctx.fillStyle = topFill;
          ctx.fill();
          ctx.strokeStyle = fl.isFinish ? '#FEF08A' : kind === 'hazard' ? '#FCA5A5' : 'rgba(253,230,138,0.22)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Espresso splatter marks on front half
        if (!isBackHalf) {
          for (const sp of fl.splats) {
            const worldA = towerAngleRef.current + sp.angle;
            if (Math.sin(worldA) >= 0) {
              const sx = BALL_X + Math.cos(worldA) * ((OUTER_RX + INNER_RX) * 0.5);
              const ssy = sy + Math.sin(worldA) * ((OUTER_RY + INNER_RY) * 0.5);
              ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
              ctx.beginPath();
              ctx.ellipse(sx, ssy, sp.r, sp.r * 0.36, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      };

      // Back halves first, then column glow, then front halves!
      for (const fl of visibleFloors) drawFloorRing(fl, true);
      for (const fl of visibleFloors) drawFloorRing(fl, false);

      // Draw shattering 3D shards
      for (const sh of shardsRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sh.life);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
        ctx.restore();
      }

      // Draw Bouncing Golden ROAR Coffee Bean Ball
      const ballScreenY = ball.y - camYRef.current + BALL_FRONT_OFFSET_Y;
      const isFire = ball.streak >= 3;
      ctx.save();
      ctx.translate(BALL_X, ballScreenY);
      ctx.scale(ball.squash, 2 - ball.squash);
      if (isFire) {
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 24;
      } else {
        ctx.shadowColor = '#FDE047';
        ctx.shadowBlur = 12;
      }
      const bg = ctx.createRadialGradient(-5, -6, 2, 0, 0, 16);
      if (isFire) {
        bg.addColorStop(0, '#FFFFFF');
        bg.addColorStop(0.35, '#FEF08A');
        bg.addColorStop(0.75, '#F97316');
        bg.addColorStop(1, '#DC2626');
      } else {
        bg.addColorStop(0, '#FEF9C3');
        bg.addColorStop(0.45, '#F59E0B');
        bg.addColorStop(1, '#78350F');
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Coffee bean crease
      ctx.strokeStyle = isFire ? '#7C2D12' : '#451A03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8, -0.7, 0.9);
      ctx.stroke();
      ctx.restore();

      drawJuiceOverlay(ctx, juice, W, H);
      ctx.restore();

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVi]);

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, scoreRef.current);
      if (res?.won) setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const canClaimReal = score >= minScoreToWin && !claimed;

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A2218] via-[#071710] to-[#040D09] p-3.5 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base sm:text-lg font-bold text-[#FDE68A]">
            {isVi ? 'ROAR Helix Drop · Tháp Xoắn 3D' : 'ROAR Helix Drop · 3D Tower Smash'}
          </h2>
          <p className="text-[11px] text-white/65">
            {isVi
              ? 'Vuốt trái/phải (hoặc phím A/D) xoay tháp tránh gạch đỏ · Rơi 3 tầng liền bật Cầu Lửa!'
              : 'Drag left/right (or A/D) to spin tower past lava slices · Drop 3 floors in a row for Fireball Smash!'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const active = gameSound.toggleGameBgm('helix');
              setBgmOn(active);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
              bgmOn
                ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-200'
                : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/15'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            {bgmOn ? 'BGM ON' : 'BGM'}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              gameSound.muted = !next;
              if (!next) {
                gameSound.stopGameBgm();
                setBgmOn(false);
              }
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-rose-300" />}
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={floorsCleared}
        progressTarget={totalFloors}
        unitLabel={isVi ? 'tầng' : 'floors'}
        challengeNote={isVi ? 'Tầng sâu hơn · Khe hẹp hơn' : 'Deeper tower · Narrower gaps'}
        isVi={isVi}
        onSelectStage={(s) => setupStage(s, false, true)}
      />

      <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-base font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Chuỗi Rơi' : 'Drop Streak'}</div>
          <div className={`font-mono text-base font-black tabular-nums ${streak >= 3 ? 'text-orange-400' : 'text-emerald-300'}`}>
            {streak >= 3 ? `🔥 FIRE x${streak}` : `x${streak}`}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-base font-black text-sky-300 tabular-nums">{bestScore.toLocaleString()}</div>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#071F17]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            if (phaseRef.current === 'ready') {
              ensureBgm();
              phaseRef.current = 'playing';
              setPhase('playing');
            }
            dragRef.current = { active: true, lastX: e.clientX };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active || phaseRef.current !== 'playing') return;
            const dx = e.clientX - dragRef.current.lastX;
            dragRef.current.lastX = e.clientX;
            towerAngleRef.current += dx * 0.0115;
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
          className="block w-full h-auto touch-none cursor-grab active:cursor-grabbing select-none"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/74 p-6 text-center backdrop-blur-[2px]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#1b1202] shadow-lg">
              <Layers className="h-7 w-7" />
            </div>
            <h3 className="font-serif text-2xl font-black text-[#FDE68A]">ROAR Helix Drop</h3>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/80">
              {isVi
                ? 'Vuốt xoay trụ tháp đưa Hạt Vàng rơi xuyên khe trống xuống bục Cúp Vàng! Rơi liền 3 tầng sẽ kích hoạt Cầu Lửa phá nát cả bẫy đỏ!'
                : 'Spin the 3D pillar to drop the Golden Bean through gaps to the Trophy pedestal! Drop 3 floors straight to ignite Fireball Smash!'}
            </p>
            <button
              type="button"
              onClick={() => {
                ensureBgm();
                phaseRef.current = 'playing';
                setPhase('playing');
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-3 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Thả Hạt Màn ${stage}` : `Drop Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageclear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={3}
            bonusText={`+${160 + stage * 45} pts`}
            nextPreview={isVi ? 'Tháp cao hơn & nhiều bẫy dung nham' : 'Taller tower & extra lava slices'}
            isVi={isVi}
            onNextStage={() => setupStage(stage + 1, false, true)}
            onReplayStage={() => setupStage(stage, false, true)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 p-6 text-center backdrop-blur-sm">
            <Trophy className="mb-2 h-11 w-11 text-amber-300" />
            <h3 className="text-2xl font-black text-white">{isVi ? 'Chạm Gạch Dung Nham!' : 'Hit Lava Slice!'}</h3>
            <p className="mt-1 font-mono text-lg font-extrabold text-amber-300">
              {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
            </p>
            <button
              type="button"
              onClick={() => setupStage(stage, true, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {isVi ? 'Thử Lại Ngay' : 'Try Again'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C6A667]/25 bg-black/30 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-white/80">
          <Flame className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            {isVi
              ? `Đạt ${minScoreToWin} điểm để nhận quà ROAR (${remainingFreeToday} lượt miễn phí)`
              : `Reach ${minScoreToWin} pts to claim a ROAR reward (${remainingFreeToday} free left)`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {canClaimReal ? (
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaim(remainingFreeToday <= 0)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C6A667] px-3.5 py-2 font-black text-[#111111] hover:bg-[#d8b878] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Gift className="h-3.5 w-3.5" />
              {remainingFreeToday > 0
                ? isVi
                  ? 'Nhận Quà Miễn Phí'
                  : 'Claim Free Gift'
                : isVi
                ? `Đổi ${extraCost}đ Nhận Quà`
                : `Claim (${extraCost} pts)`}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => rewards.length > 0 && onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 font-bold text-white/85 hover:bg-white/15 cursor-pointer whitespace-nowrap"
            >
              <Gift className="h-3.5 w-3.5 text-amber-300" />
              {isVi ? 'Xem Quà Thử' : 'Preview Gift'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
