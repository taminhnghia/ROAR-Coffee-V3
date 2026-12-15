import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  Gift,
  Music,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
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

interface RoarArcherGameProps {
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

const W = 460;
const H = 500;
const BOW_X = 76;
const BOW_Y = 345;
const GRAVITY = 0.24;

type ArrowPower = 'normal' | 'fire' | 'triple' | 'lightning';

interface TargetNode {
  id: number;
  x: number;
  y: number;
  baseY: number;
  r: number;
  kind: 'bullseye' | 'tnt' | 'star';
  moveAmp: number;
  moveSpeed: number;
  phase: number;
  hit: boolean;
  shielded?: boolean;
}

interface FlyingArrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  power: ArrowPower;
  trail: Array<{ x: number; y: number }>;
  alive: boolean;
}

interface WindLeaf {
  x: number;
  y: number;
  rot: number;
  size: number;
}

function buildArcherStage(stageNum: number): { targets: TargetNode[]; wind: number; arrows: number } {
  const targets: TargetNode[] = [];
  const count = Math.min(7, 3 + Math.floor(stageNum * 0.7));
  let id = 1;

  for (let i = 0; i < count; i++) {
    const colX = 250 + (i % 3) * 72 + (Math.random() - 0.5) * 18;
    const baseY = 125 + Math.floor(i / 3) * 115 + (i % 2) * 32;
    const isMoving = stageNum >= 2 && (i % 2 === 1 || stageNum >= 4);
    targets.push({
      id: id++,
      x: Math.min(W - 44, colX),
      y: baseY,
      baseY,
      r: Math.max(20, 26 - Math.floor(stageNum * 0.5)),
      kind: 'bullseye',
      moveAmp: isMoving ? 24 + Math.min(34, stageNum * 4) : 0,
      moveSpeed: isMoving ? 0.025 + stageNum * 0.004 : 0,
      phase: i * 1.4,
      hit: false,
    });
  }

  // Add explosive TNT barrel on stage 2+
  if (stageNum >= 2) {
    targets.push({
      id: id++,
      x: 328,
      y: 255,
      baseY: 255,
      r: 20,
      kind: 'tnt',
      moveAmp: 0,
      moveSpeed: 0,
      phase: 0,
      hit: false,
    });
  }

  // Floating golden bonus star
  targets.push({
    id: id++,
    x: 225,
    y: 120,
    baseY: 120,
    r: 15,
    kind: 'star',
    moveAmp: 18,
    moveSpeed: 0.035,
    phase: 0.5,
    hit: false,
  });

  const wind =
    stageNum === 1 ? 0 : Number((((Math.random() > 0.5 ? 1 : -1) * (0.015 + Math.min(0.055, stageNum * 0.007)))).toFixed(3));
  const arrows = count + 4;
  return { targets, wind, arrows };
}

export const RoarArcherGame: React.FC<RoarArcherGameProps> = ({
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
  const targetsRef = useRef<TargetNode[]>([]);
  const arrowsFlyingRef = useRef<FlyingArrow[]>([]);
  const leavesRef = useRef<WindLeaf[]>(
    Array.from({ length: 12 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      rot: Math.random() * Math.PI * 2,
      size: 4 + Math.random() * 4,
    }))
  );

  const [stage, setStage] = useState(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [arrowsLeft, setArrowsLeft] = useState(8);
  const [targetsHit, setTargetsHit] = useState(0);
  const [targetsTotal, setTargetsTotal] = useState(4);
  const [windVal, setWindVal] = useState(0);
  const [arrowPower, setArrowPower] = useState<ArrowPower>('normal');
  const [streak, setStreak] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [soundOn, setSoundOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stageRef = useRef(stage);
  const scoreRef = useRef(0);
  const arrowsLeftRef = useRef(8);
  const windRef = useRef(0);
  const streakRef = useRef(0);
  const powerRef = useRef<ArrowPower>('normal');
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const soundRef = useRef(true);

  const aimRef = useRef<{ dragging: boolean; sx: number; sy: number; cx: number; cy: number }>({
    dragging: false,
    sx: BOW_X,
    sy: BOW_Y,
    cx: BOW_X,
    cy: BOW_Y,
  });

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'archer') {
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
    if (soundRef.current && gameSound.getActiveBgmTrack() !== 'archer') {
      const ok = gameSound.startGameBgm('archer');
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
      streakRef.current = 0;
      setStreak(0);
      powerRef.current = 'normal';
      setArrowPower('normal');
    }

    const built = buildArcherStage(stageNum);
    targetsRef.current = built.targets;
    arrowsFlyingRef.current = [];
    windRef.current = built.wind;
    setWindVal(built.wind);
    arrowsLeftRef.current = built.arrows;
    setArrowsLeft(built.arrows);
    const bullTotal = built.targets.filter((t) => t.kind === 'bullseye').length;
    setTargetsTotal(bullTotal);
    setTargetsHit(0);

    const nextP = autoStart ? 'playing' : 'ready';
    phaseRef.current = nextP;
    setPhase(nextP);
  }, []);

  useEffect(() => {
    setupStage(Math.max(1, savedProgress?.current_level || 1), true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computeLaunchVel = () => {
    const a = aimRef.current;
    const dx = a.sx - a.cx;
    const dy = a.sy - a.cy;
    const dist = Math.min(130, Math.hypot(dx, dy));
    if (dist < 14) return null;
    const ang = Math.atan2(dy, dx);
    const spd = 6.5 + (dist / 130) * 11.2;
    return { vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, ang, powerRatio: dist / 130 };
  };

  const releaseArrow = () => {
    if (phaseRef.current !== 'playing') return;
    const vel = computeLaunchVel();
    aimRef.current.dragging = false;
    if (!vel || arrowsLeftRef.current <= 0) return;

    ensureBgm();
    arrowsLeftRef.current -= 1;
    setArrowsLeft(arrowsLeftRef.current);

    const pwr = powerRef.current;
    if (pwr === 'triple') {
      [-0.12, 0, 0.12].forEach((offset) => {
        const a = vel.ang + offset;
        const spd = Math.hypot(vel.vx, vel.vy);
        arrowsFlyingRef.current.push({
          x: BOW_X + Math.cos(a) * 18,
          y: BOW_Y + Math.sin(a) * 18,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          power: 'triple',
          trail: [],
          alive: true,
        });
      });
    } else {
      arrowsFlyingRef.current.push({
        x: BOW_X + Math.cos(vel.ang) * 18,
        y: BOW_Y + Math.sin(vel.ang) * 18,
        vx: vel.vx,
        vy: vel.vy,
        power: pwr,
        trail: [],
        alive: true,
      });
    }
    powerRef.current = 'normal';
    setArrowPower('normal');
    if (soundRef.current) gameSound.archerRelease();
  };

  // Main 60fps archery physics & scenic highland render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const loop = () => {
      const juice = juiceRef.current;
      const targets = targetsRef.current;
      const flying = arrowsFlyingRef.current;

      if (phaseRef.current === 'playing') {
        // Animate moving targets
        for (const tg of targets) {
          if (!tg.hit && tg.moveAmp > 0) {
            tg.phase += tg.moveSpeed;
            tg.y = tg.baseY + Math.sin(tg.phase) * tg.moveAmp;
          }
        }

        // Update drifting highland wind leaves
        for (const lf of leavesRef.current) {
          lf.x += windRef.current * 42 + 0.35;
          lf.y += 0.45 + Math.sin(lf.rot) * 0.25;
          lf.rot += 0.04;
          if (lf.x > W + 10) lf.x = -10;
          if (lf.x < -10) lf.x = W + 10;
          if (lf.y > H + 10) {
            lf.y = -10;
            lf.x = Math.random() * W;
          }
        }

        // Update arrows
        for (let i = flying.length - 1; i >= 0; i--) {
          const ar = flying[i];
          ar.trail.push({ x: ar.x, y: ar.y });
          if (ar.trail.length > 14) ar.trail.shift();

          ar.vx += windRef.current;
          ar.vy += GRAVITY;
          ar.x += ar.vx;
          ar.y += ar.vy;

          // Target collisions
          for (const tg of targets) {
            if (tg.hit) continue;
            const d = Math.hypot(ar.x - tg.x, ar.y - tg.y);
            if (d < tg.r + 6) {
              tg.hit = true;
              if (tg.kind === 'tnt') {
                triggerBombExplosion(juice, tg.x, tg.y, 'mega', '#FB923C');
                if (soundRef.current) gameSound.megaBombBlast();
                // Blast nearby bullseyes!
                for (const other of targets) {
                  if (!other.hit && other.kind === 'bullseye' && Math.hypot(other.x - tg.x, other.y - tg.y) < 125) {
                    other.hit = true;
                    scoreRef.current += 90;
                    triggerBombExplosion(juice, other.x, other.y, 'medium', '#FDE047');
                  }
                }
                triggerPraise(juice, isVi ? 'NỔ THÙNG TNT!' : 'TNT BLAST!', tg.x, tg.y - 24, 'fire');
              } else if (tg.kind === 'star') {
                scoreRef.current += 120;
                arrowsLeftRef.current += 2;
                setArrowsLeft(arrowsLeftRef.current);
                // Unlock elemental power arrow!
                const powers: ArrowPower[] = ['fire', 'triple', 'lightning'];
                const nextPwr = powers[Math.floor(Math.random() * powers.length)];
                powerRef.current = nextPwr;
                setArrowPower(nextPwr);
                triggerBombExplosion(juice, tg.x, tg.y, 'medium', '#FDE047');
                triggerPraise(
                  juice,
                  nextPwr === 'triple' ? 'TRIPLE ARROW!' : nextPwr === 'lightning' ? 'LIGHTNING ARROW!' : 'FIRE ARROW!',
                  tg.x,
                  tg.y - 18,
                  'lightning',
                  '+2 Arrows'
                );
                if (soundRef.current) gameSound.starCollect(3);
              } else {
                const isCenter = d < tg.r * 0.42;
                streakRef.current += 1;
                setStreak(streakRef.current);
                const pts = (isCenter ? 110 : 60) + streakRef.current * 15;
                scoreRef.current += pts;
                if (soundRef.current) gameSound.archerHit(isCenter);
                triggerBombExplosion(juice, tg.x, tg.y, isCenter ? 'mega' : 'medium', isCenter ? '#FDE047' : '#34D399');

                if (ar.power === 'lightning' || isCenter) {
                  triggerLightning(juice, BOW_X, BOW_Y - 40, tg.x, tg.y, '#7DD3FC', isCenter);
                  if (soundRef.current && ar.power === 'lightning') gameSound.lightningStrike();
                }

                if (isCenter || streakRef.current >= 2) {
                  const pr = getPraiseByTier(Math.min(5, streakRef.current + (isCenter ? 1 : 0)), isVi);
                  triggerPraise(
                    juice,
                    isCenter ? (isVi ? 'HỒNG TÂM!!' : 'BULLSEYE!!') : pr.text,
                    tg.x,
                    Math.max(70, tg.y - 24),
                    isCenter ? 'gold' : pr.tone,
                    `+${pts}`
                  );
                }
                if (streakRef.current >= 2 && powerRef.current === 'normal') {
                  powerRef.current = streakRef.current % 2 === 0 ? 'triple' : 'lightning';
                  setArrowPower(powerRef.current);
                }
              }

              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              if (ar.power !== 'lightning') {
                ar.alive = false;
                break;
              }
            }
          }

          if (!ar.alive || ar.x > W + 30 || ar.x < -30 || ar.y > H + 30) {
            flying.splice(i, 1);
          }
        }

        const bullTotal = targets.filter((t) => t.kind === 'bullseye').length;
        const bullCleared = targets.filter((t) => t.kind === 'bullseye' && t.hit).length;
        setTargetsHit(bullCleared);

        if (bullTotal > 0 && bullCleared >= bullTotal) {
          const arrowBonus = arrowsLeftRef.current * 35;
          scoreRef.current += 120 + arrowBonus;
          setScore(scoreRef.current);
          setBestScore((b) => Math.max(b, scoreRef.current));
          phaseRef.current = 'stageclear';
          setPhase('stageclear');
          setShowFireworks(true);
          window.setTimeout(() => setShowFireworks(false), 3200);
          if (soundRef.current) gameSound.victoryFanfare();
        } else if (arrowsLeftRef.current <= 0 && flying.length === 0) {
          phaseRef.current = 'gameover';
          setPhase('gameover');
          if (soundRef.current) gameSound.gameOver();
        }
      }

      stepJuice(juice, W, H);

      // --- RENDER HIGHLAND ARCHERY RANGE ---
      ctx.save();
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      const theme = (stageRef.current - 1) % 3;
      if (theme === 0) {
        sky.addColorStop(0, '#071F18');
        sky.addColorStop(0.55, '#123D2B');
        sky.addColorStop(1, '#26180E');
      } else if (theme === 1) {
        sky.addColorStop(0, '#1D1229');
        sky.addColorStop(0.55, '#59291E');
        sky.addColorStop(1, '#1C110A');
      } else {
        sky.addColorStop(0, '#061326');
        sky.addColorStop(0.55, '#102C3D');
        sky.addColorStop(1, '#091812');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Distant misty Cau Dat mountains silhouette
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 355);
      ctx.lineTo(115, 290);
      ctx.lineTo(235, 342);
      ctx.lineTo(360, 268);
      ctx.lineTo(W, 325);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Ground ledge
      ctx.fillStyle = '#0D261B';
      ctx.fillRect(0, 412, W, H - 412);
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(0, 410, W, 3);

      drawChillAtmosphere(ctx, juice, W, H);
      applyJuiceShake(ctx, juice, W, H);

      // Drifting wind leaves
      for (const lf of leavesRef.current) {
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.fillStyle = 'rgba(253, 230, 138, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, lf.size, lf.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Archer Wooden Pedestal & Golden Recurve Bow
      ctx.save();
      ctx.fillStyle = '#3B2313';
      ctx.fillRect(BOW_X - 24, 372, 48, 38);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(BOW_X - 24, 372, 48, 38);

      const aimVel = aimRef.current.dragging ? computeLaunchVel() : null;
      const bowAngle = aimVel ? aimVel.ang : -0.35;
      const pullDist = aimVel ? aimVel.powerRatio * 24 : 0;

      ctx.translate(BOW_X, BOW_Y);
      ctx.rotate(bowAngle);

      // Curved bow limbs
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 28, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();

      // Bowstring pulled taut
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -27);
      ctx.lineTo(-4 - pullDist, 0);
      ctx.lineTo(4, 27);
      ctx.stroke();

      // Loaded arrow on string
      if (arrowsLeftRef.current > 0) {
        ctx.strokeStyle = powerRef.current === 'lightning' ? '#7DD3FC' : powerRef.current === 'fire' ? '#FB923C' : '#FDE68A';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-4 - pullDist, 0);
        ctx.lineTo(36 - pullDist, 0);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(42 - pullDist, 0);
        ctx.lineTo(34 - pullDist, -4.5);
        ctx.lineTo(34 - pullDist, 4.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Dotted Ballistic Trajectory Preview while aiming
      if (aimVel) {
        ctx.save();
        let px = BOW_X + Math.cos(aimVel.ang) * 18;
        let py = BOW_Y + Math.sin(aimVel.ang) * 18;
        let pvx = aimVel.vx;
        let pvy = aimVel.vy;
        for (let step = 0; step < 26; step++) {
          pvx += windRef.current;
          pvy += GRAVITY;
          px += pvx;
          py += pvy;
          if (step % 2 === 0) {
            ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0.12, 0.85 - step * 0.03)})`;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.8, 3.8 - step * 0.08), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Draw Targets (Bullseye, TNT Barrel, Bonus Star)
      for (const tg of targets) {
        if (tg.hit) continue;
        ctx.save();
        ctx.translate(tg.x, tg.y);
        if (tg.kind === 'bullseye') {
          const rings = [
            { r: tg.r, color: '#FFFFFF' },
            { r: tg.r * 0.78, color: '#EF4444' },
            { r: tg.r * 0.55, color: '#FFFFFF' },
            { r: tg.r * 0.34, color: '#FACC15' },
          ];
          for (const rg of rings) {
            ctx.fillStyle = rg.color;
            ctx.beginPath();
            ctx.arc(0, 0, rg.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, tg.r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (tg.kind === 'tnt') {
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(-16, -20, 32, 40, 6);
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 11px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TNT', 0, 1);
        } else {
          ctx.shadowColor = '#FDE047';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(0, 0, tg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#451A03';
          ctx.font = '900 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', 0, 1);
        }
        ctx.restore();
      }

      // Draw Flying Arrows + Glowing Trails
      for (const ar of flying) {
        if (ar.trail.length > 1) {
          ctx.save();
          ctx.strokeStyle =
            ar.power === 'lightning' ? '#7DD3FC' : ar.power === 'fire' ? '#FB923C' : 'rgba(253,230,138,0.65)';
          ctx.lineWidth = ar.power === 'normal' ? 2 : 3.5;
          ctx.beginPath();
          ar.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.restore();
        }
        const a = Math.atan2(ar.vy, ar.vx);
        ctx.save();
        ctx.translate(ar.x, ar.y);
        ctx.rotate(a);
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.fillStyle = ar.power === 'lightning' ? '#38BDF8' : '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(8, -4);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      drawJuiceOverlay(ctx, juice, W, H);
      ctx.restore();

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVi]);

  const toCanvas = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c) return { x: BOW_X, y: BOW_Y };
    const r = c.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  };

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
            {isVi ? 'ROAR Cung Thủ · Bắn Cung Cao Nguyên' : 'ROAR Archer Duel · Highland Bow'}
          </h2>
          <p className="text-[11px] text-white/65">
            {isVi
              ? 'Kéo ngược dây cung để ngắm quỹ đạo theo gió · Bắn Sao Vàng mở Tên 3 Tia & Tên Sấm Sét!'
              : 'Drag back anywhere to draw & aim with wind · Hit Golden Stars for Triple & Lightning Arrows!'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const active = gameSound.toggleGameBgm('archer');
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
        progressCurrent={targetsHit}
        progressTarget={targetsTotal}
        unitLabel={isVi ? 'bia' : 'targets'}
        challengeNote={isVi ? 'Gió cao nguyên đổi chiều & bia di động' : 'Dynamic highland wind & moving targets'}
        isVi={isVi}
        onSelectStage={(s) => setupStage(s, false, true)}
      />

      <div className="mb-3 grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Mũi Tên' : 'Arrows'}</div>
          <div className={`font-mono text-sm sm:text-base font-black tabular-nums ${arrowsLeft <= 2 ? 'text-rose-400' : 'text-emerald-300'}`}>
            🏹 x{arrowsLeft}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-white/55 flex items-center justify-center gap-0.5">
            <Wind className="h-3 w-3 text-sky-300" /> {isVi ? 'Gió' : 'Wind'}
          </div>
          <div className="font-mono text-sm sm:text-base font-black text-sky-300 tabular-nums">
            {windVal === 0 ? '0' : `${windVal > 0 ? '→' : '←'}${Math.round(Math.abs(windVal) * 100)}`}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Loại Tên' : 'Arrow'}</div>
          <div className="font-mono text-xs sm:text-sm font-black text-orange-300 truncate">
            {arrowPower === 'triple' ? '3x SPLIT' : arrowPower === 'lightning' ? '⚡ BOLT' : arrowPower === 'fire' ? '🔥 FIRE' : `x${streak || 1}`}
          </div>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#071F18]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            if (phaseRef.current === 'ready') {
              ensureBgm();
              phaseRef.current = 'playing';
              setPhase('playing');
              return;
            }
            if (phaseRef.current !== 'playing') return;
            const pt = toCanvas(e.clientX, e.clientY);
            aimRef.current = { dragging: true, sx: pt.x, sy: pt.y, cx: pt.x, cy: pt.y };
            if (soundRef.current) gameSound.archerDraw();
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!aimRef.current.dragging) return;
            const pt = toCanvas(e.clientX, e.clientY);
            aimRef.current.cx = pt.x;
            aimRef.current.cy = pt.y;
          }}
          onPointerUp={() => {
            if (aimRef.current.dragging) releaseArrow();
          }}
          onPointerCancel={() => {
            aimRef.current.dragging = false;
          }}
          className="block w-full h-auto touch-none cursor-crosshair select-none"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/74 p-6 text-center backdrop-blur-[2px]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-emerald-500 text-[#1b1202] shadow-lg">
              <Crosshair className="h-7 w-7" />
            </div>
            <h3 className="font-serif text-2xl font-black text-[#FDE68A]">ROAR Cung Thủ</h3>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/80">
              {isVi
                ? 'Kéo ngược tay như kéo dây cung, canh hướng gió cao nguyên để bắn hạ mọi bia Hồng Tâm & thùng TNT. Trúng Sao Vàng mở Tên 3 Tia & Tên Sấm Sét!'
                : 'Pull back to draw your bow, read the highland wind, and shatter all Bullseyes & TNT barrels. Hit Stars to unlock Triple & Lightning Arrows!'}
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
              {isVi ? `Giương Cung Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageclear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={arrowsLeft >= 3 ? 3 : arrowsLeft >= 1 ? 2 : 1}
            bonusText={`+${120 + arrowsLeft * 35} pts`}
            nextPreview={isVi ? 'Bia di động nhanh hơn & gió mạnh hơn' : 'Faster moving targets & stronger wind'}
            isVi={isVi}
            onNextStage={() => setupStage(stage + 1, false, true)}
            onReplayStage={() => setupStage(stage, false, true)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/82 p-6 text-center backdrop-blur-sm">
            <Trophy className="mb-2 h-11 w-11 text-amber-300" />
            <h3 className="text-2xl font-black text-white">{isVi ? 'Hết Mũi Tên!' : 'Out of Arrows!'}</h3>
            <p className="mt-1 font-mono text-lg font-extrabold text-amber-300">
              {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
            </p>
            <button
              type="button"
              onClick={() => setupStage(stage, true, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {isVi ? 'Bắn Lại Màn Này' : 'Retry Stage'}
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
