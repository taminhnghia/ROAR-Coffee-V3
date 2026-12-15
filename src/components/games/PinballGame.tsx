import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Gift,
  Music,
  Play,
  RotateCcw,
  Sparkles,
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

interface PinballGameProps {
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

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  inLane: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface Bumper {
  x: number;
  y: number;
  r: number;
  label: string;
  pts: number;
  color: string;
  flash: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

const W = 360;
const H = 520;
const LANE_X = 326;
const GUEST_STORAGE_KEY = 'roar_pinball_best_v1';

interface PinballStageSpec {
  targetScore: number;
  gravity: number;
  bumperOscAmp: number;
  bumperOscSpeed: number;
  bumperKickMult: number;
  noteVi: string;
  noteEn: string;
}

function getPinballStageSpec(stage: number): PinballStageSpec {
  const s = Math.max(1, stage);
  return {
    targetScore: 240 + (s - 1) * 175,
    gravity: Math.min(780, 540 + (s - 1) * 28),
    bumperOscAmp: s >= 3 ? Math.min(24, (s - 2) * 5) : 0,
    bumperOscSpeed: 1.5 + (s - 1) * 0.25,
    bumperKickMult: Math.min(1.38, 1 + (s - 1) * 0.05),
    noteVi: s >= 3 ? 'Bumper di động · Trọng lực tăng' : s >= 2 ? 'Bi lăn nhanh hơn' : 'Bàn tiêu chuẩn khởi động',
    noteEn: s >= 3 ? 'Moving bumpers · Fast table' : s >= 2 ? 'Faster gravity' : 'Standard warm-up table',
  };
}

// Helper: closest point on line segment AB to point P
function closestPointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 0.0001) return { x: ax, y: ay, t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return { x: ax + abx * t, y: ay + aby * t, t };
}

export const PinballGame: React.FC<PinballGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 220);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const initialStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const [stageScore, setStageScore] = useState(0);
  const [stageClearBonus, setStageClearBonus] = useState(0);
  const [stageClearStars, setStageClearStars] = useState<1 | 2 | 3>(3);

  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'ended'>('ready');
  const [score, setScore] = useState(0);
  const [ballsLeft, setBallsLeft] = useState(3);
  const [multiplier, setMultiplier] = useState(1);
  const [multiBallBanner, setMultiBallBanner] = useState(false);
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

  const ballsRef = useRef<Ball[]>([]);
  const ballsLeftRef = useRef(3);
  const scoreRef = useRef(0);
  const stageScoreRef = useRef(0);
  const stageRef = useRef(initialStage);
  const maxStageRef = useRef(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const elapsedRef = useRef(0);
  const multRef = useRef(1);
  const litLettersRef = useRef<boolean[]>([false, false, false, false]); // R-O-A-R
  const bumpersRef = useRef<Bumper[]>([
    { x: 112, y: 158, r: 24, label: 'PHIN', pts: 25, color: '#007A3D', flash: 0 },
    { x: 222, y: 158, r: 24, label: 'ROAST', pts: 25, color: '#B45309', flash: 0 },
    { x: 167, y: 236, r: 27, label: 'ROAR', pts: 40, color: '#C6A667', flash: 0 },
  ]);
  const floatTextsRef = useRef<FloatingText[]>([]);

  // Flipper angles & states
  const leftPressedRef = useRef(false);
  const rightPressedRef = useRef(false);
  const leftAngleRef = useRef(0.45);
  const rightAngleRef = useRef(Math.PI - 0.45);
  const leftPrevAngleRef = useRef(0.45);
  const rightPrevAngleRef = useRef(Math.PI - 0.45);

  const spawnBallInLane = useCallback(() => {
    ballsRef.current.push({
      x: LANE_X + 12,
      y: H - 64,
      vx: 0,
      vy: 0,
      r: 9.5,
      inLane: true,
      trail: [],
    });
  }, []);

  const launchPlunger = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    let launched = false;
    for (const b of ballsRef.current) {
      if (b.inLane && b.y > H - 140) {
        b.vy = -860 - Math.random() * 90;
        b.vx = -12;
        launched = true;
      }
    }
    if (launched) gameSound.pinballLaunch();
  }, []);

  const triggerMultiBall = useCallback(() => {
    if (ballsRef.current.length >= 3) return;
    setMultiBallBanner(true);
    setTimeout(() => setMultiBallBanner(false), 2600);
    gameSound.ninjaFrenzy();
    for (let i = 0; i < 2; i++) {
      ballsRef.current.push({
        x: 165 + (i === 0 ? -24 : 24),
        y: 92,
        vx: (i === 0 ? -190 : 190),
        vy: 80,
        r: 9.5,
        inLane: false,
        trail: [],
      });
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
    const finalScore = scoreRef.current;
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
    const bonus = curStage * 85 + ballsLeftRef.current * 25;
    scoreRef.current += bonus;
    const finalScore = scoreRef.current;
    const nextMax = Math.max(maxStageRef.current, curStage + 1);
    maxStageRef.current = nextMax;
    setMaxStage(nextMax);
    setScore(finalScore);
    setStageClearBonus(bonus);
    setStageClearStars(ballsLeftRef.current >= 3 ? 3 : ballsLeftRef.current === 2 ? 2 : 1);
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

  const drawTable = useCallback(() => {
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

    // Rich Dak Lak highland pinball table background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#072214');
    bg.addColorStop(0.55, '#0B2D1B');
    bg.addColorStop(1, '#06130C');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric field emblem
    ctx.strokeStyle = 'rgba(198, 166, 103, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(165, 250, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Outer table rails + top curve
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(14, H - 10);
    ctx.lineTo(14, 72);
    ctx.quadraticCurveTo(14, 14, 180, 14);
    ctx.quadraticCurveTo(W - 10, 14, W - 10, 72);
    ctx.lineTo(W - 10, H - 10);
    ctx.stroke();

    // Plunger lane divider wall
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(LANE_X - 4, 118);
    ctx.lineTo(LANE_X - 4, H - 10);
    ctx.stroke();

    // Guide rails leading down to flippers
    ctx.strokeStyle = '#8A6F38';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(16, 365);
    ctx.lineTo(94, 434);
    ctx.moveTo(LANE_X - 6, 365);
    ctx.lineTo(240, 434);
    ctx.stroke();

    // Top R-O-A-R Rollover lights (triggers x2-x5 + Multi-ball!)
    const letters = ['R', 'O', 'A', 'R'];
    letters.forEach((ch, idx) => {
      const lx = 74 + idx * 60;
      const ly = 72;
      const lit = litLettersRef.current[idx];
      ctx.beginPath();
      ctx.arc(lx, ly, 15, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#FDE68A' : 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = lit ? '#F59E0B' : 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = lit ? '#111111' : '#C6A667';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, lx, ly + 0.5);
    });

    // Highland Bumpers
    for (const bp of bumpersRef.current) {
      if (bp.flash > 0) {
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.r + 9 * bp.flash, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253, 230, 138, ${bp.flash * 0.85})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(bp.x - 5, bp.y - 5, 4, bp.x, bp.y, bp.r);
      g.addColorStop(0, bp.flash > 0 ? '#FEF08A' : '#FDE68A');
      g.addColorStop(0.65, bp.color);
      g.addColorStop(1, '#09160F');
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bp.label, bp.x, bp.y);
    }

    // Slingshot triangles
    ctx.fillStyle = 'rgba(198, 166, 103, 0.22)';
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 2;
    // Left slingshot
    ctx.beginPath();
    ctx.moveTo(46, 315);
    ctx.lineTo(46, 368);
    ctx.lineTo(94, 386);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right slingshot
    ctx.beginPath();
    ctx.moveTo(286, 315);
    ctx.lineTo(286, 368);
    ctx.lineTo(238, 386);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plunger spring
    ctx.fillStyle = '#C6A667';
    ctx.fillRect(LANE_X + 4, H - 48, 16, 34);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(LANE_X + 6, H - 52, 12, 6);

    // Flippers
    const drawFlipper = (px: number, py: number, angle: number, len: number) => {
      const ex = px + Math.cos(angle) * len;
      const ey = py + Math.sin(angle) * len;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = '#00552B';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#C6A667';
      ctx.fill();
    };
    drawFlipper(94, 436, leftAngleRef.current, 60);
    drawFlipper(240, 436, rightAngleRef.current, 60);

    // Golden Coffee Bean Balls + motion trail
    for (const b of ballsRef.current) {
      for (let i = 0; i < b.trail.length; i++) {
        const tp = b.trail[i];
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, b.r * (0.35 + (i / b.trail.length) * 0.45), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(253, 230, 138, ${(i / b.trail.length) * 0.25})`;
        ctx.fill();
      }
      const bgBall = ctx.createRadialGradient(b.x - 3, b.y - 3, 2, b.x, b.y, b.r);
      bgBall.addColorStop(0, '#FFFBEB');
      bgBall.addColorStop(0.5, '#F59E0B');
      bgBall.addColorStop(1, '#78350F');
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = bgBall;
      ctx.fill();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Floating score popups
    for (const ft of floatTextsRef.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }, []);

  const collideWallSeg = (
    b: Ball,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    restitution = 0.78,
    extraKick = 0
  ) => {
    const cp = closestPointOnSegment(b.x, b.y, ax, ay, bx, by);
    const dx = b.x - cp.x;
    const dy = b.y - cp.y;
    const dist = Math.hypot(dx, dy);
    if (dist < b.r + 3 && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      b.x = cp.x + nx * (b.r + 3.2);
      b.y = cp.y + ny * (b.r + 3.2);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + restitution) * vn * nx;
        b.vy -= (1 + restitution) * vn * ny;
        if (extraKick > 0) {
          b.vx += nx * extraKick;
          b.vy += ny * extraKick;
        }
        return true;
      }
    }
    return false;
  };

  const startLoop = useCallback(() => {
    stopLoop();
    let prev = performance.now();

    const tick = (now: number) => {
      const rawDt = Math.min(0.032, (now - prev) / 1000);
      prev = now;
      const subSteps = 3;
      const dt = rawDt / subSteps;

      if (phaseRef.current === 'playing') {
        const spec = getPinballStageSpec(stageRef.current);
        elapsedRef.current += rawDt;

        // Stage 3+: smoothly oscillate bumpers horizontally
        const baseXs = [112, 222, 167];
        bumpersRef.current.forEach((bp, idx) => {
          if (spec.bumperOscAmp > 0) {
            const phaseOffset = idx === 2 ? Math.PI : idx * 0.9;
            bp.x = baseXs[idx] + Math.sin(elapsedRef.current * spec.bumperOscSpeed + phaseOffset) * spec.bumperOscAmp;
          } else {
            bp.x = baseXs[idx];
          }
        });

        const addPoints = (pts: number) => {
          scoreRef.current += pts;
          stageScoreRef.current += pts;
          setScore(scoreRef.current);
          setStageScore(stageScoreRef.current);
        };

        for (let step = 0; step < subSteps; step++) {
          // Update flippers smoothly
          leftPrevAngleRef.current = leftAngleRef.current;
          rightPrevAngleRef.current = rightAngleRef.current;
          const targetL = leftPressedRef.current ? -0.52 : 0.45;
          const targetR = rightPressedRef.current ? Math.PI + 0.52 : Math.PI - 0.45;
          leftAngleRef.current += (targetL - leftAngleRef.current) * Math.min(1, dt * 32);
          rightAngleRef.current += (targetR - rightAngleRef.current) * Math.min(1, dt * 32);

          const leftOmega = (leftAngleRef.current - leftPrevAngleRef.current) / Math.max(0.001, dt);
          const rightOmega = (rightAngleRef.current - rightPrevAngleRef.current) / Math.max(0.001, dt);

          const survivedBalls: Ball[] = [];

          for (const b of ballsRef.current) {
            if (b.inLane && b.y >= H - 64 && Math.abs(b.vy) < 5) {
              b.y = H - 64;
              b.vy = 0;
              b.vx = 0;
            } else {
              b.vy += spec.gravity * dt;
              b.x += b.vx * dt;
              b.y += b.vy * dt;

              // Velocity cap
              const spd = Math.hypot(b.vx, b.vy);
              if (spd > 950) {
                b.vx = (b.vx / spd) * 950;
                b.vy = (b.vy / spd) * 950;
              }
            }

            // Exit plunger lane once high enough
            if (b.inLane && b.y < 105) {
              b.inLane = false;
              b.vx = -220 - Math.random() * 90;
            }

            // Table boundaries
            if (b.x < 18 + b.r) {
              b.x = 18 + b.r;
              b.vx = Math.abs(b.vx) * 0.82;
            }
            if (b.x > W - 14 - b.r) {
              b.x = W - 14 - b.r;
              b.vx = -Math.abs(b.vx) * 0.82;
            }
            if (b.y < 18 + b.r) {
              b.y = 18 + b.r;
              b.vy = Math.abs(b.vy) * 0.78;
              if (b.x > LANE_X - 24) {
                b.vx -= 220;
              }
            }

            // Plunger lane divider wall
            if (!b.inLane && b.y > 118 && b.x > LANE_X - 6 - b.r) {
              b.x = LANE_X - 6 - b.r;
              b.vx = -Math.abs(b.vx) * 0.82;
            }
            if (b.inLane && b.x < LANE_X + b.r) {
              b.x = LANE_X + b.r;
              b.vx = Math.abs(b.vx) * 0.5;
            }

            // Funnel walls into flippers
            collideWallSeg(b, 16, 365, 94, 434, 0.72);
            collideWallSeg(b, LANE_X - 6, 365, 240, 434, 0.72);

            // Slingshots with kick
            if (collideWallSeg(b, 46, 315, 94, 386, 0.9, 175)) {
              const pts = 15 * multRef.current;
              addPoints(pts);
              gameSound.pinballBumper(1);
              floatTextsRef.current.push({ x: b.x, y: b.y - 8, text: `+${pts}`, life: 1, color: '#FDE68A' });
            }
            if (collideWallSeg(b, 286, 315, 238, 386, 0.9, 175)) {
              const pts = 15 * multRef.current;
              addPoints(pts);
              gameSound.pinballBumper(1);
              floatTextsRef.current.push({ x: b.x, y: b.y - 8, text: `+${pts}`, life: 1, color: '#FDE68A' });
            }

            // Left Flipper collision
            const lEx = 94 + Math.cos(leftAngleRef.current) * 60;
            const lEy = 436 + Math.sin(leftAngleRef.current) * 60;
            const lCp = closestPointOnSegment(b.x, b.y, 94, 436, lEx, lEy);
            const lDist = Math.hypot(b.x - lCp.x, b.y - lCp.y);
            if (lDist < b.r + 7 && lDist > 0.001) {
              const nx = (b.x - lCp.x) / lDist;
              const ny = (b.y - lCp.y) / lDist;
              b.x = lCp.x + nx * (b.r + 7.5);
              b.y = lCp.y + ny * (b.r + 7.5);
              const kick = leftOmega < -1 ? 470 + lCp.t * 210 : 120;
              b.vx = nx * kick + (lCp.t - 0.3) * 140;
              b.vy = Math.min(-210, ny * kick - (leftOmega < -1 ? 260 : 60));
              if (leftOmega < -1) gameSound.pinballFlipper();
            }

            // Right Flipper collision
            const rEx = 240 + Math.cos(rightAngleRef.current) * 60;
            const rEy = 436 + Math.sin(rightAngleRef.current) * 60;
            const rCp = closestPointOnSegment(b.x, b.y, 240, 436, rEx, rEy);
            const rDist = Math.hypot(b.x - rCp.x, b.y - rCp.y);
            if (rDist < b.r + 7 && rDist > 0.001) {
              const nx = (b.x - rCp.x) / rDist;
              const ny = (b.y - rCp.y) / rDist;
              b.x = rCp.x + nx * (b.r + 7.5);
              b.y = rCp.y + ny * (b.r + 7.5);
              const kick = rightOmega > 1 ? 470 + rCp.t * 210 : 120;
              b.vx = nx * kick - (rCp.t - 0.3) * 140;
              b.vy = Math.min(-210, ny * kick - (rightOmega > 1 ? 260 : 60));
              if (rightOmega > 1) gameSound.pinballFlipper();
            }

            // Highland Bumpers
            for (const bp of bumpersRef.current) {
              const dx = b.x - bp.x;
              const dy = b.y - bp.y;
              const d = Math.hypot(dx, dy);
              if (d < bp.r + b.r && d > 0.001) {
                const nx = dx / d;
                const ny = dy / d;
                b.x = bp.x + nx * (bp.r + b.r + 2);
                b.y = bp.y + ny * (bp.r + b.r + 2);
                const bounceSpd = Math.max(380, Math.hypot(b.vx, b.vy) * 1.06) * spec.bumperKickMult;
                b.vx = nx * bounceSpd;
                b.vy = ny * bounceSpd;
                bp.flash = 1;
                const pts = bp.pts * multRef.current;
                addPoints(pts);
                gameSound.pinballBumper(multRef.current);
                floatTextsRef.current.push({
                  x: bp.x,
                  y: bp.y - bp.r - 4,
                  text: `+${pts}`,
                  life: 1,
                  color: '#34D399',
                });
              }
            }

            // R-O-A-R Top Rollovers
            [74, 134, 194, 254].forEach((lx, idx) => {
              if (!litLettersRef.current[idx] && Math.hypot(b.x - lx, b.y - 72) < 19) {
                litLettersRef.current[idx] = true;
                addPoints(30 * multRef.current);
                gameSound.catchGood();
                if (litLettersRef.current.every(Boolean)) {
                  litLettersRef.current = [false, false, false, false];
                  multRef.current = Math.min(5, multRef.current + 1);
                  setMultiplier(multRef.current);
                  floatTextsRef.current.push({
                    x: 165,
                    y: 110,
                    text: `MULTI-BALL x${multRef.current}!`,
                    life: 1.4,
                    color: '#FDE047',
                  });
                  triggerMultiBall();
                }
              }
            });

            if (b.y < H + 18) {
              survivedBalls.push(b);
            }
          }

          ballsRef.current = survivedBalls;
        }

        // Update trails & flashes once per frame
        for (const b of ballsRef.current) {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 7) b.trail.shift();
        }
        for (const bp of bumpersRef.current) {
          bp.flash = Math.max(0, bp.flash - rawDt * 4.5);
        }
        floatTextsRef.current = floatTextsRef.current
          .map((ft) => ({ ...ft, y: ft.y - rawDt * 38, life: ft.life - rawDt * 1.4 }))
          .filter((ft) => ft.life > 0);

        // Check stage target cleared!
        if (stageScoreRef.current >= spec.targetScore) {
          completeStage();
        } else if (ballsRef.current.length === 0) {
          ballsLeftRef.current -= 1;
          setBallsLeft(ballsLeftRef.current);
          if (ballsLeftRef.current <= 0) {
            endGame();
          } else {
            gameSound.catchBad();
            spawnBallInLane();
          }
        }
      }

      drawTable();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [completeStage, drawTable, endGame, spawnBallInLane, stopLoop, triggerMultiBall]);

  const startStage = useCallback((targetStage: number, keepScore: boolean) => {
    const safeStage = Math.max(1, targetStage);
    stageRef.current = safeStage;
    setStage(safeStage);
    stageScoreRef.current = 0;
    setStageScore(0);
    elapsedRef.current = 0;
    ballsLeftRef.current = 3;
    multRef.current = 1;
    litLettersRef.current = [false, false, false, false];
    ballsRef.current = [];
    floatTextsRef.current = [];
    if (!keepScore) {
      scoreRef.current = 0;
      setScore(0);
      setClaimedThisRun(false);
    }
    setBallsLeft(3);
    setMultiplier(1);
    setMultiBallBanner(false);
    setShowFireworks(false);
    setPhase('playing');
    phaseRef.current = 'playing';
    spawnBallInLane();
    startLoop();
    setTimeout(() => launchPlunger(), 320);
  }, [launchPlunger, spawnBallInLane, startLoop]);

  const startGame = useCallback(() => {
    startStage(stageRef.current, false);
  }, [startStage]);

  useEffect(() => {
    drawTable();
    return () => stopLoop();
  }, [drawTable, stopLoop]);

  // Keyboard controls: Left/A/Z, Right/D/M, Space/Down to launch
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') {
        e.preventDefault();
        if (!leftPressedRef.current) gameSound.pinballFlipper();
        leftPressedRef.current = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'KeyM') {
        e.preventDefault();
        if (!rightPressedRef.current) gameSound.pinballFlipper();
        rightPressedRef.current = true;
      } else if (e.code === 'Space' || e.code === 'ArrowDown') {
        e.preventDefault();
        launchPlunger();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') {
        leftPressedRef.current = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'KeyM') {
        rightPressedRef.current = false;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [launchPlunger]);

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

  const hasBallWaiting = ballsRef.current.some((b) => b.inLane);
  const reachedTarget = score >= minScore;
  const stageSpec = getPinballStageSpec(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071A11] to-[#040D09] text-white border border-[#C6A667]/30 shadow-xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/35 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AdaptiveLogo className="h-6 w-auto" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#C6A667]">
              ROAR Pinball Cao Nguyên
            </div>
            <div className="text-[11px] text-white/70">
              {isEn ? `Balls: ${ballsLeft} · Combo x${multiplier} · Target ${minScore}` : `Bi còn: ${ballsLeft} · Nhân x${multiplier} · Mốc quà ${minScore}`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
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

      {/* Stage Progress Bar */}
      <div className="px-4 pt-3 max-w-[392px] mx-auto">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={stageScore}
          progressTarget={stageSpec.targetScore}
          unitLabel="pts"
          challengeNote={isEn ? stageSpec.noteEn : stageSpec.noteVi}
          isVi={!isEn}
          disabledSwitch={phase === 'playing'}
          onSelectStage={(next) => {
            setStage(next);
            stageRef.current = next;
            setStageScore(0);
            stageScoreRef.current = 0;
            setPhase('ready');
            phaseRef.current = 'ready';
          }}
        />
      </div>

      {/* Pinball Stage */}
      <div className="px-4 pb-4 flex flex-col items-center">
        <div className="relative rounded-2xl overflow-hidden border-2 border-[#C6A667]/35 shadow-2xl">
          <canvas
            ref={canvasRef}
            style={{ width: W, height: H, maxWidth: '100%', touchAction: 'none' }}
            className="block select-none"
          />

          {multiBallBanner && phase === 'playing' && (
            <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none">
              <span className="px-3.5 py-1 rounded-full bg-[#C6A667] text-[#111111] text-xs font-black tracking-wider shadow-lg animate-bounce">
                ⚡ MULTI-BALL x{multiplier}!
              </span>
            </div>
          )}

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-black/72 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center space-y-3.5">
              <Zap className="w-10 h-10 text-[#C6A667]" />
              <h3 className="text-xl font-black text-white">
                {isEn ? `Stage ${stage} · Target ${stageSpec.targetScore} pts` : `Màn ${stage} · Mục Tiêu ${stageSpec.targetScore} Điểm`}
              </h3>
              <p className="text-xs text-white/80 max-w-[265px] leading-relaxed">
                {isEn
                  ? 'Hit PHIN, ROAST & ROAR bumpers, light up R-O-A-R for 3-Ball Multi-Ball! Higher stages add faster gravity & moving bumpers.'
                  : 'Đánh vào Bumper Phin, Máy Rang & thắp sáng R-O-A-R mở 3 bi Multi-Ball! Màn càng cao bi lăn nhanh & Bumper biết di chuyển.'}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8ba7c] text-[#111111] font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isEn ? `Launch Stage ${stage}` : `Phóng Bi Màn ${stage}`}</span>
              </button>
            </div>
          )}
        </div>

        {/* Dedicated Tactile Flipper & Plunger Controls (Mobile + Desktop) */}
        <div className="w-full max-w-[360px] mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              leftPressedRef.current = true;
              gameSound.pinballFlipper();
            }}
            onPointerUp={() => {
              leftPressedRef.current = false;
            }}
            onPointerLeave={() => {
              leftPressedRef.current = false;
            }}
            className="py-3.5 rounded-xl bg-[#00552B] active:bg-[#007a3d] border border-[#C6A667]/40 text-white font-extrabold text-xs select-none cursor-pointer"
          >
            ◀ {isEn ? 'LEFT (A)' : 'GẠT TRÁI'}
          </button>

          <button
            type="button"
            onClick={launchPlunger}
            className={`py-3.5 rounded-xl border font-extrabold text-xs select-none cursor-pointer ${
              hasBallWaiting
                ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A] animate-pulse'
                : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/20'
            }`}
          >
            🚀 {isEn ? 'LAUNCH' : 'PHÓNG BI'}
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              rightPressedRef.current = true;
              gameSound.pinballFlipper();
            }}
            onPointerUp={() => {
              rightPressedRef.current = false;
            }}
            onPointerLeave={() => {
              rightPressedRef.current = false;
            }}
            className="py-3.5 rounded-xl bg-[#00552B] active:bg-[#007a3d] border border-[#C6A667]/40 text-white font-extrabold text-xs select-none cursor-pointer"
          >
            {isEn ? 'RIGHT (D)' : 'GẠT PHẢI'} ▶
          </button>
        </div>

        <div className="w-full max-w-[360px] mt-2 flex items-center justify-between text-[11px] text-white/60">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#C6A667]" />
            {isEn ? 'Keys: ←/→ or A/D · Space Launch' : 'Phím: ←/→ hoặc A/D · Space Phóng bi'}
          </span>
          <span className="font-mono font-bold text-[#C6A667]">
            {isEn ? 'Best' : 'Kỷ lục'}: {Math.max(bestScore, score)}
          </span>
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
              ? `${getPinballStageSpec(stage + 1).targetScore} pts · ${getPinballStageSpec(stage + 1).noteEn}`
              : `${getPinballStageSpec(stage + 1).targetScore} điểm · ${getPinballStageSpec(stage + 1).noteVi}`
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
              {isEn ? 'Pinball Session Complete!' : 'Kết Thúc Ván Pinball!'}
            </div>
            <div className="text-3xl font-black text-white mt-1 tabular-nums">{score}</div>
            <div className="text-xs text-white/75 mt-1">
              {isEn ? `Max Combo x${multiplier} · Best ${Math.max(bestScore, score)}` : `Hệ số tối đa x${multiplier} · Kỷ lục ${Math.max(bestScore, score)}`}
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
              <span>{isEn ? 'Play New Table' : 'Chơi Ván Mới'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
