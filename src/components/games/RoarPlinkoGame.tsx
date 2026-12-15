import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Gift,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface RoarPlinkoGameProps {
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

type RiskLevel = 'low' | 'medium' | 'high';
type RowCount = 8 | 11;

interface PlinkoSlot {
  mult: number;
  points: number;
  label: string;
  bg: string;
  topBg: string;
  glow: string;
}

interface PlinkoBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  trail: Array<{ x: number; y: number }>;
  settled: boolean;
}

interface Peg {
  x: number;
  y: number;
  row: number;
  colOffset: number;
  hitFlash: number;
  ripple: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  big: boolean;
}

const CANVAS_W = 480;
const CANVAS_H = 500;
const BALLS_PER_ROUND = 10;
const BASE_BET_POINTS = 25;

interface PlinkoStageSpec {
  stage: number;
  targetScore: number;
  balls: number;
  movingBumper: boolean;
  bumperSpeed: number;
  windStrength: number;
  noteVi: string;
  noteEn: string;
}

function getPlinkoStageSpec(stage: number): PlinkoStageSpec {
  const s = Math.max(1, stage);
  const balls = Math.max(7, 11 - Math.floor((s - 1) / 3));
  const movingBumper = s >= 2;
  const windStrength = s >= 4 ? Math.min(0.028, 0.008 + (s - 4) * 0.004) : 0;
  return {
    stage: s,
    targetScore: 220 + (s - 1) * 95,
    balls,
    movingBumper,
    bumperSpeed: 0.026 + Math.min(0.04, (s - 1) * 0.006),
    windStrength,
    noteVi:
      windStrength > 0
        ? `${balls} bi · Gió cao nguyên + Thanh chắn động`
        : movingBumper
        ? `${balls} bi · Thanh chắn động`
        : `${balls} bi · Bảng chuẩn`,
    noteEn:
      windStrength > 0
        ? `${balls} balls · Wind + Moving bumper`
        : movingBumper
        ? `${balls} balls · Moving bumper`
        : `${balls} balls · Classic board`,
  };
}

function getSlotPalette(mult: number): { bg: string; topBg: string; glow: string } {
  if (mult >= 15) return { bg: '#991B1B', topBg: '#EF4444', glow: '#FEF08A' };
  if (mult >= 5) return { bg: '#B45309', topBg: '#F59E0B', glow: '#FDE68A' };
  if (mult >= 2) return { bg: '#C2410C', topBg: '#FB923C', glow: '#FFEDD5' };
  if (mult >= 1) return { bg: '#047857', topBg: '#10B981', glow: '#A7F3D0' };
  return { bg: '#133728', topBg: '#1E523C', glow: '#9CA3AF' };
}

function buildSlots(risk: RiskLevel, rows: RowCount): PlinkoSlot[] {
  const table: Record<RowCount, Record<RiskLevel, number[]>> = {
    8: {
      low: [5.5, 2.2, 1.4, 1.1, 0.8, 1.1, 1.4, 2.2, 5.5],
      medium: [12, 3.2, 1.5, 0.8, 0.4, 0.8, 1.5, 3.2, 12],
      high: [28, 5, 1.6, 0.4, 0.2, 0.4, 1.6, 5, 28],
    },
    11: {
      low: [8, 3, 1.8, 1.3, 1.1, 0.8, 0.8, 1.1, 1.3, 1.8, 3, 8],
      medium: [18, 5, 2.2, 1.2, 0.7, 0.4, 0.4, 0.7, 1.2, 2.2, 5, 18],
      high: [42, 10, 3, 1.2, 0.4, 0.2, 0.2, 0.4, 1.2, 3, 10, 42],
    },
  };
  return table[rows][risk].map((mult) => {
    const pal = getSlotPalette(mult);
    return {
      mult,
      points: Math.max(5, Math.round(BASE_BET_POINTS * mult)),
      label: mult >= 10 ? `${mult}x` : `${mult}x`,
      ...pal,
    };
  });
}

function buildPegs(rows: RowCount): { pegs: Peg[]; spacingX: number; topY: number; bottomY: number; pegRadius: number } {
  const pegs: Peg[] = [];
  const topY = 82;
  const bottomY = CANVAS_H - 96;
  const rowGap = (bottomY - topY) / (rows - 1);
  const maxCols = rows + 2;
  const boardInnerW = CANVAS_W - 76;
  const spacingX = boardInnerW / (maxCols - 1);
  const pegRadius = rows === 11 ? 3.8 : 4.8;

  for (let r = 0; r < rows; r++) {
    const count = r + 3;
    const rowWidth = (count - 1) * spacingX;
    const startX = (CANVAS_W - rowWidth) / 2;
    const centerIdx = (count - 1) / 2;
    for (let c = 0; c < count; c++) {
      pegs.push({
        x: startX + c * spacingX,
        y: topY + r * rowGap,
        row: r,
        colOffset: c - centerIdx,
        hitFlash: 0,
        ripple: 0,
      });
    }
  }
  return { pegs, spacingX, topY, bottomY, pegRadius };
}

export const RoarPlinkoGame: React.FC<RoarPlinkoGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 300;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const initStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState<number>(initStage);
  const [maxStage, setMaxStage] = useState<number>(Math.max(initStage, Number(savedProgress?.max_level || 1)));
  const [stageCleared, setStageCleared] = useState<boolean>(false);

  const [risk, setRisk] = useState<RiskLevel>(initStage >= 3 ? 'high' : 'medium');
  const [rows, setRows] = useState<RowCount>(initStage >= 3 ? 11 : 8);
  const [autoDrop, setAutoDrop] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutRef = useRef(buildPegs(initStage >= 3 ? 11 : 8));
  const slotsRef = useRef<PlinkoSlot[]>(buildSlots(initStage >= 3 ? 'high' : 'medium', initStage >= 3 ? 11 : 8));
  const ballsRef = useRef<PlinkoBall[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const slotBounceRef = useRef<number[]>(slotsRef.current.map(() => 0));
  const nextBallIdRef = useRef(1);
  const dropXRef = useRef(CANVAS_W / 2);
  const boardShakeRef = useRef(0);

  const initBalls = getPlinkoStageSpec(initStage).balls;
  const [dropX, setDropX] = useState<number>(CANVAS_W / 2);
  const [ballsLeft, setBallsLeft] = useState<number>(initBalls);
  const [score, setScore] = useState<number>(0);
  const [stageScore, setStageScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [history, setHistory] = useState<Array<{ id: number; mult: number; bg: string }>>([]);
  const [roundDone, setRoundDone] = useState<boolean>(false);
  const [claimedRound, setClaimedRound] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef(initStage);
  const scoreRef = useRef(0);
  const stageScoreRef = useRef(0);
  const ballsLeftRef = useRef(initBalls);
  const soundRef = useRef(true);
  const rowsRef = useRef<RowCount>(initStage >= 3 ? 11 : 8);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    dropXRef.current = dropX;
  }, [dropX]);

  // Rebuild board cleanly when risk or rows changes (only when no active balls)
  const applyBoardConfig = useCallback((nextRisk: RiskLevel, nextRows: RowCount) => {
    if (ballsRef.current.length > 0) return;
    setRisk(nextRisk);
    setRows(nextRows);
    rowsRef.current = nextRows;
    layoutRef.current = buildPegs(nextRows);
    slotsRef.current = buildSlots(nextRisk, nextRows);
    slotBounceRef.current = slotsRef.current.map(() => 0);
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
    const key = `${stage}:${resolvedMax}:${resolvedBest}:${risk}:${rows}`;
    if (lastSavedKeyRef.current === key) return;
    lastSavedKeyRef.current = key;
    onSaveProgressRef.current?.({
      currentLevel: stage,
      maxLevel: resolvedMax,
      bestScore: resolvedBest,
      stateJson: { bestScore: resolvedBest, risk, rows, stage, maxStage: resolvedMax },
    });
  }, [score, bestScore, risk, rows, stage, maxStage]);

  const dropBall = useCallback((customX?: number) => {
    if (ballsLeftRef.current <= 0) return;
    const minDropX = CANVAS_W / 2 - 48;
    const maxDropX = CANVAS_W / 2 + 48;
    const baseLaunchX = customX ?? dropXRef.current;
    const launchX = Math.max(minDropX, Math.min(maxDropX, baseLaunchX));
    const ballRadius = rowsRef.current === 11 ? 6.6 : 8.2;

    // Micro variance like authentic Stake Plinko drop chute
    const jitterX = (Math.random() - 0.5) * 6.5;
    ballsRef.current.push({
      id: nextBallIdRef.current++,
      x: launchX + jitterX,
      y: 44,
      vx: (Math.random() - 0.5) * 0.7,
      vy: 0.6,
      radius: ballRadius,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.12,
      trail: [],
      settled: false,
    });
    ballsLeftRef.current -= 1;
    setBallsLeft(ballsLeftRef.current);
    if (soundRef.current) gameSound.mergeDrop();
  }, []);

  // Auto-drop rapid fire cadence
  useEffect(() => {
    if (!autoDrop || roundDone || ballsLeft <= 0) {
      if (autoDrop && (roundDone || ballsLeft <= 0)) setAutoDrop(false);
      return;
    }
    const id = window.setInterval(() => {
      if (ballsLeftRef.current > 0) {
        dropBall();
      } else {
        setAutoDrop(false);
      }
    }, 260);
    return () => window.clearInterval(id);
  }, [autoDrop, roundDone, ballsLeft, dropBall]);

  const startStageRound = useCallback((targetStage: number, keepTotal = false) => {
    const s = Math.max(1, targetStage);
    const spec = getPlinkoStageSpec(s);
    const nextRows: RowCount = s >= 3 ? 11 : 8;
    const nextRisk: RiskLevel = s >= 4 ? 'high' : s >= 2 ? 'medium' : 'low';
    stageRef.current = s;
    setStage(s);
    setAutoDrop(false);
    ballsRef.current = [];
    sparksRef.current = [];
    popupsRef.current = [];
    setRisk(nextRisk);
    setRows(nextRows);
    rowsRef.current = nextRows;
    layoutRef.current = buildPegs(nextRows);
    slotsRef.current = buildSlots(nextRisk, nextRows);
    slotBounceRef.current = slotsRef.current.map(() => 0);
    stageScoreRef.current = 0;
    setStageScore(0);
    if (!keepTotal) {
      scoreRef.current = 0;
      setScore(0);
      setClaimedRound(false);
    }
    ballsLeftRef.current = spec.balls;
    setBallsLeft(spec.balls);
    setHistory([]);
    setStageCleared(false);
    setRoundDone(false);
    setShowFireworks(false);
  }, []);

  const resetRound = useCallback(() => {
    startStageRound(stageRef.current, false);
  }, [startStageRound]);

  // Main 60fps HiDPI sub-stepped physics & casino-grade Plinko render loop
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;

    const tick = () => {
      frameCount += 1;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
        canvas.width = CANVAS_W * dpr;
        canvas.height = CANVAS_H * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const { pegs, spacingX, bottomY, pegRadius } = layoutRef.current;
      const slots = slotsRef.current;
      const balls = ballsRef.current;
      const sparks = sparksRef.current;
      const popups = popupsRef.current;
      const slotTop = CANVAS_H - 68;
      const totalSlotsW = slots.length * spacingX;
      const slotsStartX = (CANVAS_W - totalSlotsW) / 2;

      // Decay flashes & shake
      if (boardShakeRef.current > 0) boardShakeRef.current = Math.max(0, boardShakeRef.current - 0.6);
      for (const p of pegs) {
        if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - 0.065);
        if (p.ripple > 0) p.ripple = Math.max(0, p.ripple - 0.045);
      }
      for (let i = 0; i < slotBounceRef.current.length; i++) {
        if (slotBounceRef.current[i] > 0) {
          slotBounceRef.current[i] = Math.max(0, slotBounceRef.current[i] - 0.075);
        }
      }

      // 2 physics substeps per frame for ultra-accurate peg bounces
      const stageSpec = getPlinkoStageSpec(stageRef.current);
      const bumperX = CANVAS_W / 2 + Math.sin(frameCount * stageSpec.bumperSpeed) * 96;
      const bumperY = 238;
      const bumperHalfW = 28;
      const windX = stageSpec.windStrength > 0 ? Math.sin(frameCount * 0.025) * stageSpec.windStrength : 0;

      const SUBSTEPS = 2;
      const dt = 1 / SUBSTEPS;
      for (let step = 0; step < SUBSTEPS; step++) {
        for (const b of balls) {
          if (b.settled) continue;

          b.vy += 0.29 * dt;
          b.vx = (b.vx + windX * dt) * Math.pow(0.996, dt);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += b.spin * dt;

          // Stage 2+ Moving Golden Bumper Deflector
          if (
            stageSpec.movingBumper &&
            Math.abs(b.y - bumperY) < b.radius + 5 &&
            Math.abs(b.x - bumperX) < bumperHalfW + b.radius
          ) {
            b.vy = -Math.abs(b.vy) * 0.72 - 1.2;
            b.vx += Math.sign(b.x - bumperX || 1) * 1.4;
            b.y = b.y < bumperY ? bumperY - b.radius - 5 : bumperY + b.radius + 5;
          }

          // Tapered pyramid side guardrails (keeps balls authentically inside the pyramid!)
          const progressY = Math.max(0, Math.min(1, (b.y - 72) / (bottomY - 72)));
          const topHalfW = spacingX * 1.65;
          const botHalfW = totalSlotsW / 2 + 4;
          const allowedHalfW = topHalfW + (botHalfW - topHalfW) * progressY;
          const minX = CANVAS_W / 2 - allowedHalfW + b.radius;
          const maxX = CANVAS_W / 2 + allowedHalfW - b.radius;

          if (b.x < minX) {
            b.x = minX;
            b.vx = Math.abs(b.vx) * 0.55 + 0.4;
          } else if (b.x > maxX) {
            b.x = maxX;
            b.vx = -Math.abs(b.vx) * 0.55 - 0.4;
          }

          // Peg collisions
          for (const p of pegs) {
            const dx = b.x - p.x;
            const dy = b.y - p.y;
            const distSq = dx * dx + dy * dy;
            const minDist = b.radius + pegRadius;
            if (distSq < minDist * minDist && distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              b.x = p.x + nx * minDist;
              b.y = p.y + ny * minDist;

              const dot = b.vx * nx + b.vy * ny;
              const restitution = 0.54;
              // Slight horizontal nudge when hitting dead-center top of peg so it never balances
              const deadCenterKick = Math.abs(nx) < 0.08 ? (Math.random() < 0.5 ? -0.95 : 0.95) : 0;
              b.vx = (b.vx - 2 * dot * nx) * restitution + (Math.random() - 0.5) * 0.72 + deadCenterKick;
              b.vy = Math.max(-2.1, (b.vy - 2 * dot * ny) * restitution);
              b.spin = b.vx * 0.09;

              if (p.hitFlash < 0.4) {
                p.hitFlash = 1;
                p.ripple = 1;
                if (soundRef.current) {
                  gameSound.plinkoPinHit(p.row, p.colOffset);
                }
                for (let k = 0; k < 3; k++) {
                  sparks.push({
                    x: p.x,
                    y: p.y,
                    vx: (Math.random() - 0.5) * 2.8,
                    vy: (Math.random() - 0.5) * 2.6 - 0.5,
                    life: 1,
                    size: 1.8 + Math.random() * 1.4,
                    color: '#FEF08A',
                  });
                }
              }
            }
          }

          // Ball-to-ball collisions for thrilling multi-ball drops!
          for (const other of balls) {
            if (other.id <= b.id || other.settled) continue;
            const dx = other.x - b.x;
            const dy = other.y - b.y;
            const distSq = dx * dx + dy * dy;
            const minDist = b.radius + other.radius;
            if (distSq < minDist * minDist && distSq > 0.001) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) * 0.5;
              b.x -= nx * overlap;
              b.y -= ny * overlap;
              other.x += nx * overlap;
              other.y += ny * overlap;
              const dvx = b.vx - other.vx;
              const dvy = b.vy - other.vy;
              const impulse = (dvx * nx + dvy * ny) * 0.55;
              b.vx -= impulse * nx;
              b.vy -= impulse * ny;
              other.vx += impulse * nx;
              other.vy += impulse * ny;
            }
          }

          // Bucket landing check
          if (b.y >= slotTop + 8) {
            b.settled = true;
            const relX = Math.max(0, Math.min(totalSlotsW - 0.1, b.x - slotsStartX));
            const slotIdx = Math.max(0, Math.min(slots.length - 1, Math.floor(relX / spacingX)));
            const slot = slots[slotIdx];
            slotBounceRef.current[slotIdx] = 1;

            scoreRef.current += slot.points;
            stageScoreRef.current += slot.points;
            setScore(scoreRef.current);
            setStageScore(stageScoreRef.current);
            setBestScore((prev) => Math.max(prev, scoreRef.current));
            setHistory((prev) => [{ id: b.id, mult: slot.mult, bg: slot.topBg }, ...prev].slice(0, 7));

            const centerSlotX = slotsStartX + slotIdx * spacingX + spacingX / 2;
            popups.push({
              x: centerSlotX,
              y: slotTop - 6,
              text: slot.mult >= 10 ? `★ ${slot.label} +${slot.points}` : `+${slot.points}`,
              color: slot.glow,
              life: 1,
              big: slot.mult >= 5,
            });

            if (slot.mult >= 10) {
              boardShakeRef.current = 6;
            }

            if (soundRef.current) {
              gameSound.plinkoBucket(slot.mult);
            }

            const sparkCount = slot.mult >= 10 ? 28 : slot.mult >= 3 ? 14 : 7;
            for (let k = 0; k < sparkCount; k++) {
              sparks.push({
                x: centerSlotX,
                y: slotTop + 4,
                vx: (Math.random() - 0.5) * (slot.mult >= 10 ? 7.5 : 4.5),
                vy: -Math.random() * (slot.mult >= 10 ? 7.5 : 4.8) - 1.2,
                life: 1,
                size: slot.mult >= 10 ? 3.2 : 2.2,
                color: k % 2 === 0 ? slot.glow : '#FFFFFF',
              });
            }

            const anyActive = balls.some((item) => !item.settled);
            if (!anyActive && ballsLeftRef.current === 0) {
              setRoundDone(true);
              if (stageScoreRef.current >= stageSpec.targetScore) {
                setMaxStage((m) => Math.max(m, stageRef.current + 1));
                setStageCleared(true);
                setShowFireworks(true);
                if (soundRef.current) gameSound.victoryFanfare();
              } else if (scoreRef.current >= minScoreToWin) {
                setShowFireworks(true);
                if (soundRef.current) gameSound.victoryFanfare();
              }
            }
          }
        }
      }

      // Record trails once per visual frame
      for (const b of balls) {
        if (!b.settled) {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 10) b.trail.shift();
        }
      }
      if (balls.length > 0) {
        ballsRef.current = balls.filter((b) => !b.settled);
      }

      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.14;
        s.life -= 0.032;
      }
      sparksRef.current = sparks.filter((s) => s.life > 0);

      for (const p of popups) {
        p.y -= 0.9;
        p.life -= 0.022;
      }
      popupsRef.current = popups.filter((p) => p.life > 0);

      // --- RENDER HI-DPI PLINKO ARCADE BOARD ---
      ctx.save();
      ctx.scale(dpr, dpr);

      if (boardShakeRef.current > 0) {
        ctx.translate(
          (Math.random() - 0.5) * boardShakeRef.current,
          (Math.random() - 0.5) * boardShakeRef.current
        );
      }

      // Deep velvet dark emerald cabinet interior
      const bg = ctx.createRadialGradient(CANVAS_W / 2, 130, 30, CANVAS_W / 2, CANVAS_H / 2, 340);
      bg.addColorStop(0, '#0C3422');
      bg.addColorStop(0.65, '#072015');
      bg.addColorStop(1, '#03110B');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Outer cabinet brass bezel + warm chasing marquee bulbs
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(8, 8, CANVAS_W - 16, CANVAS_H - 16, 14);
      ctx.stroke();

      // Side marquee bulbs
      const bulbPhase = Math.floor(frameCount / 14);
      for (let i = 0; i < 12; i++) {
        const by = 40 + i * 38;
        const lit = (i + bulbPhase) % 2 === 0;
        for (const bx of [16, CANVAS_W - 16]) {
          ctx.beginPath();
          ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
          ctx.fillStyle = lit ? '#FDE68A' : 'rgba(198,166,103,0.22)';
          ctx.fill();
        }
      }

      // Subtle pyramidal guide rails
      ctx.save();
      ctx.strokeStyle = 'rgba(198,166,103,0.2)';
      ctx.lineWidth = 2;
      const topRailOffset = spacingX * 1.65;
      const botRailOffset = totalSlotsW / 2 + 4;
      ctx.beginPath();
      ctx.moveTo(CANVAS_W / 2 - topRailOffset, 72);
      ctx.lineTo(CANVAS_W / 2 - botRailOffset, slotTop);
      ctx.moveTo(CANVAS_W / 2 + topRailOffset, 72);
      ctx.lineTo(CANVAS_W / 2 + botRailOffset, slotTop);
      ctx.stroke();
      ctx.restore();

      // Top Metallic Drop Funnel + Bean Aim Position
      const minDropX = CANVAS_W / 2 - 48;
      const maxDropX = CANVAS_W / 2 + 48;
      ctx.fillStyle = 'rgba(198,166,103,0.12)';
      ctx.beginPath();
      ctx.roundRect(minDropX - 18, 22, maxDropX - minDropX + 36, 36, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(198,166,103,0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (ballsLeftRef.current > 0) {
        const ax = Math.max(minDropX, Math.min(maxDropX, dropXRef.current));
        // Aim guide laser
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.22)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(ax, 54);
        ctx.lineTo(ax, 84);
        ctx.stroke();
        ctx.setLineDash([]);

        // Suspended Roasted Golden Bean ready to drop
        ctx.save();
        ctx.translate(ax, 40);
        const readyGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 10);
        readyGrad.addColorStop(0, '#FEF9C3');
        readyGrad.addColorStop(0.5, '#D97706');
        readyGrad.addColorStop(1, '#78350F');
        ctx.fillStyle = readyGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.quadraticCurveTo(0, 3.5, 6, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Pegs with 3D metallic sheen + expanding shockwave ripple rings
      for (const p of pegs) {
        if (p.ripple > 0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, pegRadius + (1 - p.ripple) * 15, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(253, 230, 138, ${p.ripple * 0.55})`;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        // Cast shadow
        ctx.beginPath();
        ctx.arc(p.x + 1, p.y + 2, pegRadius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fill();

        // Metallic peg body
        const pGrad = ctx.createRadialGradient(p.x - 1.5, p.y - 1.5, 0.5, p.x, p.y, pegRadius);
        if (p.hitFlash > 0.15) {
          pGrad.addColorStop(0, '#FFFFFF');
          pGrad.addColorStop(0.55, '#FEF08A');
          pGrad.addColorStop(1, '#D97706');
        } else {
          pGrad.addColorStop(0, '#FFFBEB');
          pGrad.addColorStop(0.45, '#DFC180');
          pGrad.addColorStop(1, '#7C5A21');
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, pegRadius, 0, Math.PI * 2);
        ctx.fillStyle = pGrad;
        ctx.fill();
      }

      // Multiplier Pockets (Stake/Arcade tactile 3D blocks with dividers)
      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        const x = slotsStartX + i * spacingX + 1.5;
        const w = spacingX - 3;
        const bounceY = slotBounceRef.current[i] * 7;

        ctx.save();
        // Pocket depth shadow
        ctx.fillStyle = sl.bg;
        ctx.beginPath();
        ctx.roundRect(x, slotTop + bounceY + 4, w, 46, 6);
        ctx.fill();

        // Pocket top face
        ctx.fillStyle = sl.topBg;
        ctx.beginPath();
        ctx.roundRect(x, slotTop + bounceY, w, 41, 6);
        ctx.fill();

        // Top gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.roundRect(x + 2, slotTop + bounceY + 2, w - 4, 8, 4);
        ctx.fill();

        if (slotBounceRef.current[i] > 0.08) {
          ctx.strokeStyle = '#FEF9C3';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, slotTop + bounceY, w, 41);
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${slots.length > 9 ? 10 : 12}px ui-monospace, SFMono-Regular, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sl.label, x + w / 2, slotTop + bounceY + 22);
        ctx.restore();
      }

      // Active Spinning Golden Coffee Bean Balls + Comet Trails
      for (const b of ballsRef.current) {
        for (let t = 0; t < b.trail.length; t++) {
          const tp = b.trail[t];
          const ratio = (t + 1) / b.trail.length;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, b.radius * (0.28 + ratio * 0.58), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(251, 191, 36, ${ratio * 0.34})`;
          ctx.fill();
        }

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        const bGrad = ctx.createRadialGradient(-2.5, -2.5, 1, 0, 0, b.radius);
        bGrad.addColorStop(0, '#FEF9C3');
        bGrad.addColorStop(0.45, '#F59E0B');
        bGrad.addColorStop(0.85, '#92400E');
        bGrad.addColorStop(1, '#451A03');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Spinning coffee bean center seam
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-b.radius * 0.65, 0);
        ctx.quadraticCurveTo(0, b.radius * 0.35, b.radius * 0.65, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Stage 2+ Moving Golden Bumper Bar
      if (stageSpec.movingBumper) {
        ctx.save();
        ctx.shadowColor = '#F59E0B';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.roundRect(bumperX - bumperHalfW, bumperY - 5, bumperHalfW * 2, 10, 5);
        ctx.fill();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Sparks
      for (const s of sparksRef.current) {
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating Score Popups
      for (const p of popupsRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.font = p.big ? '900 16px ui-monospace, monospace' : '800 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.fillText(p.text, p.x + 1, p.y + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [minScoreToWin]);

  // Keyboard support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setDropX((x) => Math.max(CANVAS_W / 2 - 48, x - 14));
      } else if (e.key === 'ArrowRight') {
        setDropX((x) => Math.min(CANVAS_W / 2 + 48, x + 14));
      } else if (e.key === ' ' && ballsLeftRef.current > 0) {
        e.preventDefault();
        dropBall();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dropBall]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const rawX = (e.clientX - rect.left) * scaleX;
    const clamped = Math.max(CANVAS_W / 2 - 48, Math.min(CANVAS_W / 2 + 48, rawX));
    setDropX(clamped);
    dropXRef.current = clamped;
    if (e.type === 'pointerdown' && ballsLeftRef.current > 0) {
      dropBall(clamped);
    }
  };

  const handleClaimPrize = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScoreToWin));
      if (res?.ok) setClaimedRound(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoClaim = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
    setClaimedRound(true);
  };

  const canWin = score >= minScoreToWin;
  const boardLocked = ballsLeft < BALLS_PER_ROUND && !roundDone;

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/35 p-3 sm:p-4 space-y-3 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-3 text-xs">
          <div>
            <span className="text-white/60">{isVi ? 'Tổng điểm' : 'Score'}: </span>
            <span className="font-mono font-extrabold text-sm text-[#FDE68A] tabular-nums">{score}</span>
          </div>
          <span className="text-white/25">·</span>
          <div>
            <span className="text-white/60">{isVi ? 'Mục tiêu' : 'Target'}: </span>
            <span className="font-mono font-bold text-emerald-300 tabular-nums">{minScoreToWin}</span>
          </div>
          <span className="text-white/25 hidden sm:inline">·</span>
          <div className="hidden sm:block">
            <span className="text-white/60">{isVi ? 'Kỷ lục' : 'Best'}: </span>
            <span className="font-mono font-bold text-white tabular-nums">{bestScore}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#C6A667] tabular-nums">
            {isVi
              ? `${ballsLeft}/${getPlinkoStageSpec(stage).balls} hạt`
              : `${ballsLeft}/${getPlinkoStageSpec(stage).balls} beans`}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            aria-label={soundOn ? 'Mute' : 'Unmute'}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[#C6A667]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={stageScore}
        progressTarget={getPlinkoStageSpec(stage).targetScore}
        unitLabel={isVi ? 'đ' : 'pts'}
        challengeNote={isVi ? getPlinkoStageSpec(stage).noteVi : getPlinkoStageSpec(stage).noteEn}
        isVi={isVi}
        disabledSwitch={ballsLeft < getPlinkoStageSpec(stage).balls && !roundDone}
        onSelectStage={(nextS) => startStageRound(nextS, false)}
      />

      {/* Authentic Stake-Style Plinko Mode Controls (Risk + Rows) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/30 border border-white/10">
          {(['low', 'medium', 'high'] as RiskLevel[]).map((level) => (
            <button
              key={level}
              type="button"
              disabled={boardLocked}
              onClick={() => applyBoardConfig(level, rows)}
              className={`px-2.5 py-1 rounded-md font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                risk === level
                  ? level === 'high'
                    ? 'bg-red-600 text-white'
                    : level === 'medium'
                      ? 'bg-[#C6A667] text-[#111111]'
                      : 'bg-emerald-600 text-white'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {level === 'low'
                ? isVi
                  ? 'An toàn'
                  : 'Low'
                : level === 'medium'
                  ? isVi
                    ? 'Chuẩn'
                    : 'Medium'
                  : isVi
                    ? 'Nổ Hũ 42x'
                    : 'High Risk'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/30 border border-white/10">
          {([8, 11] as RowCount[]).map((rCount) => (
            <button
              key={rCount}
              type="button"
              disabled={boardLocked}
              onClick={() => applyBoardConfig(risk, rCount)}
              className={`px-2.5 py-1 rounded-md font-mono font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                rows === rCount ? 'bg-white text-[#111111]' : 'text-white/65 hover:text-white'
              }`}
            >
              {isVi ? `${rCount} hàng` : `${rCount} Rows`}
            </button>
          ))}
        </div>
      </div>

      {/* Main Plinko Stage + Recent Multipliers Ticker */}
      <div className="flex flex-col items-center gap-2.5">
        {history.length > 0 && (
          <div className="w-full max-w-[480px] flex items-center justify-between gap-2 text-[11px]">
            <span className="text-white/55 shrink-0">{isVi ? 'Vừa rơi:' : 'Recent:'}</span>
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {history.map((h) => (
                <span
                  key={h.id}
                  style={{ backgroundColor: h.bg }}
                  className="px-2 py-0.5 rounded font-mono font-black text-white text-[11px] tabular-nums shrink-0"
                >
                  {h.mult}x
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="relative w-full max-w-[480px]">
          <canvas
            ref={canvasRef}
            onPointerMove={handleCanvasPointer}
            onPointerDown={handleCanvasPointer}
            className="w-full aspect-[480/500] rounded-xl border border-[#C6A667]/40 shadow-2xl cursor-crosshair touch-none bg-[#03110B]"
          />
          {stageCleared && (
            <StageClearModal
              stage={stage}
              score={score}
              stars={stageScore >= getPlinkoStageSpec(stage).targetScore * 1.4 ? 3 : 2}
              bonusText={`${stageScore} pts`}
              nextPreview={
                isVi
                  ? getPlinkoStageSpec(stage + 1).noteVi
                  : getPlinkoStageSpec(stage + 1).noteEn
              }
              isVi={isVi}
              onNextStage={() => startStageRound(stage + 1, true)}
              onReplayStage={() => startStageRound(stage, false)}
            />
          )}
        </div>

        {/* Arcade Action Deck */}
        <div className="w-full max-w-[480px] flex flex-wrap items-center gap-2">
          {!roundDone ? (
            <>
              <button
                type="button"
                disabled={ballsLeft <= 0}
                onClick={() => dropBall()}
                className="flex-1 min-w-[170px] h-12 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b874] active:scale-[0.98] disabled:opacity-50 text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isVi ? `THẢ HẠT VÀNG (${ballsLeft})` : `DROP BEAN (${ballsLeft})`}</span>
              </button>
              <button
                type="button"
                disabled={ballsLeft <= 0}
                onClick={() => setAutoDrop((a) => !a)}
                className={`h-12 px-4 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                  autoDrop
                    ? 'bg-amber-500 text-[#111111] border-amber-300'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>{autoDrop ? (isVi ? 'Dừng Auto' : 'Stop Auto') : isVi ? 'Thả liên hoàn' : 'Auto Rain'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={resetRound}
              className="flex-1 h-12 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVi ? 'Chơi 10 hạt mới' : 'Play New 10-Bean Round'}</span>
            </button>
          )}
        </div>

        <p className="text-[11px] text-white/60 text-center">
          {isVi
            ? 'Nhấn liên tục hoặc bật Thả liên hoàn để nhiều hạt va chạm nhau như máy Plinko thật! Chọn Nổ Hũ để săn ô x28 – x42.'
            : 'Tap rapidly or toggle Auto Rain to watch beans collide in real time! Switch to High Risk for x28 – x42 outer pockets.'}
        </p>

        {/* Reward Claim Strip */}
        {roundDone && (
          <div className="w-full max-w-[480px] rounded-xl bg-[#0D2E20] border border-[#C6A667]/40 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#FDE68A] shrink-0" />
              <span className="text-sm font-bold">
                {canWin
                  ? isVi
                    ? `Bùng nổ! Đạt ${score} điểm — Mở khóa vòng rút quà thật!`
                    : `Jackpot run! ${score} pts — Real prize draw unlocked!`
                  : isVi
                    ? `Đạt ${score}/${minScoreToWin} điểm — Thử chế độ Chuẩn hoặc Nổ Hũ để vượt mốc nhé!`
                    : `Scored ${score}/${minScoreToWin} pts — Try Medium or High Risk to beat the target!`}
              </span>
            </div>

            {canWin && !claimedRound && (
              <div className="flex flex-wrap gap-2">
                {isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => handleClaimPrize(false)}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{claiming ? (isVi ? 'Đang rút quà...' : 'Claiming...') : isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={claiming || userPoints < extraCost}
                      onClick={() => handleClaimPrize(true)}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] disabled:opacity-50 text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isVi ? `Đổi ${extraCost} điểm rút quà` : `Use ${extraCost} pts to Claim`}</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{isVi ? 'Đăng nhập nhận quà thật' : 'Sign In to Claim Prize'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDemoClaim}
                      className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                      <span>{isVi ? 'Thử mở quà' : 'Demo Prize'}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
