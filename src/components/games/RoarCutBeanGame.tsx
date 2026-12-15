import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Gift,
  Music,
  Play,
  RotateCcw,
  Scissors,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

interface RoarCutBeanGameProps {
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
const H = 520;
const GRAVITY = 0.28;

interface AnchorDef {
  x: number;
  y: number;
  len: number;
}

interface StarDef {
  x: number;
  y: number;
}

interface PufferDef {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

interface BubbleDef {
  x: number;
  y: number;
}

interface LevelDef {
  titleVi: string;
  titleEn: string;
  beanStart: { x: number; y: number };
  cup: { x: number; y: number };
  ropes: AnchorDef[];
  stars: StarDef[];
  puffers?: PufferDef[];
  bubbles?: BubbleDef[];
}

const LEVELS: LevelDef[] = [
  {
    titleVi: 'Giọt Phin Đầu Tiên',
    titleEn: 'First Golden Drop',
    beanStart: { x: 220, y: 170 },
    cup: { x: 220, y: 452 },
    ropes: [{ x: 220, y: 46, len: 124 }],
    stars: [
      { x: 220, y: 245 },
      { x: 220, y: 318 },
      { x: 220, y: 390 },
    ],
  },
  {
    titleVi: 'Nhịp Đung Đưa Tây Nguyên',
    titleEn: 'Highland Pendulum',
    beanStart: { x: 145, y: 185 },
    cup: { x: 315, y: 452 },
    ropes: [
      { x: 220, y: 50, len: 155 },
      { x: 96, y: 100, len: 105 },
    ],
    stars: [
      { x: 220, y: 215 },
      { x: 295, y: 290 },
      { x: 315, y: 382 },
    ],
  },
  {
    titleVi: 'Làn Gió Cầu Đất',
    titleEn: 'Cau Dat Breeze',
    beanStart: { x: 130, y: 165 },
    cup: { x: 326, y: 452 },
    ropes: [{ x: 130, y: 52, len: 114 }],
    stars: [
      { x: 195, y: 215 },
      { x: 280, y: 270 },
      { x: 326, y: 375 },
    ],
    puffers: [{ x: 56, y: 205, dx: 1, dy: -0.18 }],
  },
  {
    titleVi: 'Bong Bóng Crema',
    titleEn: 'Crema Lift Bubble',
    beanStart: { x: 115, y: 330 },
    cup: { x: 315, y: 148 },
    ropes: [{ x: 115, y: 225, len: 106 }],
    stars: [
      { x: 145, y: 235 },
      { x: 220, y: 145 },
      { x: 290, y: 148 },
    ],
    bubbles: [{ x: 115, y: 340 }],
    puffers: [{ x: 58, y: 148, dx: 1, dy: 0 }],
  },
  {
    titleVi: 'Hai Dây Phối Vị',
    titleEn: 'Dual Blend Swing',
    beanStart: { x: 220, y: 172 },
    cup: { x: 122, y: 452 },
    ropes: [
      { x: 120, y: 58, len: 152 },
      { x: 324, y: 58, len: 152 },
    ],
    stars: [
      { x: 165, y: 228 },
      { x: 125, y: 312 },
      { x: 122, y: 388 },
    ],
    puffers: [{ x: 380, y: 245, dx: -1, dy: -0.1 }],
  },
  {
    titleVi: 'Tuyệt Phẩm Báo Đen',
    titleEn: 'Reserve Master Drop',
    beanStart: { x: 320, y: 160 },
    cup: { x: 120, y: 452 },
    ropes: [
      { x: 320, y: 48, len: 112 },
      { x: 220, y: 68, len: 140 },
    ],
    stars: [
      { x: 220, y: 210 },
      { x: 148, y: 295 },
      { x: 120, y: 385 },
    ],
    puffers: [{ x: 384, y: 195, dx: -1, dy: -0.15 }],
  },
];

interface LiveRope {
  ax: number;
  ay: number;
  len: number;
  cut: boolean;
  fade: number;
}

interface LiveStar {
  x: number;
  y: number;
  taken: boolean;
  bob: number;
}

interface LivePuffer {
  x: number;
  y: number;
  dx: number;
  dy: number;
  pulse: number;
}

interface LiveBubble {
  x: number;
  y: number;
  captured: boolean;
  popped: boolean;
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

export const RoarCutBeanGame: React.FC<RoarCutBeanGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 250;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 24));
  const beanRef = useRef({ x: 220, y: 170, vx: 0, vy: 0, rot: 0, inBubble: false });
  const ropesRef = useRef<LiveRope[]>([]);
  const starsRef = useRef<LiveStar[]>([]);
  const puffersRef = useRef<LivePuffer[]>([]);
  const bubblesRef = useRef<LiveBubble[]>([]);
  const slashTrailRef = useRef<Array<{ x: number; y: number; life: number }>>([]);
  const particlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number; life: number }>>([]);
  const pointerDownRef = useRef(false);
  const lastPtrRef = useRef<{ x: number; y: number } | null>(null);

  const [levelIdx, setLevelIdx] = useState<number>(() =>
    Math.min(LEVELS.length - 1, Math.max(0, (savedProgress?.current_level || 1) - 1))
  );
  const [maxLevel, setMaxLevel] = useState<number>(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [starsCount, setStarsCount] = useState<number>(0);
  const [status, setStatus] = useState<'playing' | 'won' | 'failed'>('playing');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [lofiOn, setLofiOn] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const levelIdxRef = useRef(levelIdx);
  const scoreRef = useRef(0);
  const starsCountRef = useRef(0);
  const statusRef = useRef<'playing' | 'won' | 'failed'>('playing');
  const soundRef = useRef(true);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  const onSaveProgressRef = useRef(onSaveProgress);
  const lastSavedKeyRef = useRef('');
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);

  useEffect(() => {
    const resolvedBest = Math.max(bestScore, score);
    const resolvedMax = Math.max(maxLevel, levelIdx + 1);
    if (resolvedBest <= 0 && resolvedMax <= 1) return;
    const key = `${levelIdx + 1}:${resolvedMax}:${resolvedBest}`;
    if (lastSavedKeyRef.current === key) return;
    lastSavedKeyRef.current = key;
    onSaveProgressRef.current?.({
      currentLevel: levelIdx + 1,
      maxLevel: resolvedMax,
      bestScore: resolvedBest,
      stateJson: { level: levelIdx + 1, bestScore: resolvedBest },
    });
  }, [levelIdx, maxLevel, bestScore, score]);

  const loadLevel = useCallback((idx: number, resetTotal = false) => {
    const safeIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const lv = LEVELS[safeIdx];
    levelIdxRef.current = safeIdx;
    setLevelIdx(safeIdx);
    setMaxLevel((m) => Math.max(m, safeIdx + 1));
    if (resetTotal) {
      scoreRef.current = 0;
      setScore(0);
      setClaimed(false);
    }

    beanRef.current = { x: lv.beanStart.x, y: lv.beanStart.y, vx: 0, vy: 0, rot: 0, inBubble: false };
    ropesRef.current = lv.ropes.map((r) => ({ ax: r.x, ay: r.y, len: r.len, cut: false, fade: 1 }));
    starsRef.current = lv.stars.map((s, i) => ({ x: s.x, y: s.y, taken: false, bob: i * 1.4 }));
    puffersRef.current = (lv.puffers || []).map((p) => ({ ...p, pulse: 0 }));
    bubblesRef.current = (lv.bubbles || []).map((b) => ({ ...b, captured: false, popped: false }));
    slashTrailRef.current = [];
    particlesRef.current = [];
    starsCountRef.current = 0;
    setStarsCount(0);
    statusRef.current = 'playing';
    setStatus('playing');
    setShowFireworks(false);
  }, []);

  useEffect(() => {
    loadLevel(levelIdxRef.current, true);
  }, [loadLevel]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1,
        color,
        size: 3 + Math.random() * 3.5,
        life: 1,
      });
    }
  }, []);

  const toCanvasXY = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (statusRef.current !== 'playing') return;
    const pt = toCanvasXY(e.clientX, e.clientY);
    pointerDownRef.current = true;
    lastPtrRef.current = pt;

    // Tap Air Puffer to blast wind jet!
    for (const pf of puffersRef.current) {
      if (Math.hypot(pt.x - pf.x, pt.y - pf.y) < 34) {
        pf.pulse = 1;
        const b = beanRef.current;
        const dist = Math.hypot(b.x - pf.x, b.y - pf.y);
        if (dist < 280) {
          const strength = Math.max(3.6, 8.2 - dist * 0.015);
          b.vx += pf.dx * strength;
          b.vy += pf.dy * strength;
        }
        spawnBurst(pf.x + pf.dx * 22, pf.y + pf.dy * 22, '#BAE6FD', 10);
        if (soundRef.current) gameSound.airPuff();
        return;
      }
    }

    // Tap captured Crema Bubble to pop it!
    for (const bub of bubblesRef.current) {
      if (bub.captured && !bub.popped && Math.hypot(pt.x - beanRef.current.x, pt.y - beanRef.current.y) < 36) {
        bub.popped = true;
        bub.captured = false;
        beanRef.current.inBubble = false;
        spawnBurst(beanRef.current.x, beanRef.current.y, '#E0F2FE', 14);
        if (soundRef.current) gameSound.bubblePop(3);
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerDownRef.current || statusRef.current !== 'playing') return;
    const pt = toCanvasXY(e.clientX, e.clientY);
    const prev = lastPtrRef.current;
    if (prev) {
      slashTrailRef.current.push({ x: pt.x, y: pt.y, life: 1 });
      const b = beanRef.current;
      for (const rope of ropesRef.current) {
        if (rope.cut) continue;
        if (segmentsIntersect(prev.x, prev.y, pt.x, pt.y, rope.ax, rope.ay, b.x, b.y)) {
          rope.cut = true;
          const midX = (rope.ax + b.x) / 2;
          const midY = (rope.ay + b.y) / 2;
          spawnBurst(midX, midY, '#FDE68A', 12);
          juiceRef.current.shakeTrauma = Math.min(10, juiceRef.current.shakeTrauma + 3);
          juiceRef.current.shockwaves.push({
            x: midX,
            y: midY,
            radius: 5,
            maxRadius: 46,
            color: '#FEF08A',
            lineWidth: 3.2,
            life: 0.9,
          });
          if (soundRef.current) gameSound.ropeSnip();
        }
      }
    }
    lastPtrRef.current = pt;
  };

  const handlePointerUp = () => {
    pointerDownRef.current = false;
    lastPtrRef.current = null;
  };

  useEffect(() => {
    let rafId = 0;
    let frameTick = 0;

    const loop = () => {
      frameTick += 1;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const lv = LEVELS[levelIdxRef.current];
          const b = beanRef.current;

          if (statusRef.current === 'playing') {
            // Physics step
            if (b.inBubble) {
              b.vy = Math.max(-2.6, b.vy - 0.16);
              b.vx *= 0.96;
            } else {
              b.vy += GRAVITY;
              b.vx *= 0.994;
              b.vy *= 0.996;
            }
            b.x += b.vx;
            b.y += b.vy;
            b.rot += b.vx * 0.04;

            // Solve taut rope pendulum constraints (3 iterations for firm snap)
            for (let iter = 0; iter < 3; iter++) {
              for (const r of ropesRef.current) {
                if (r.cut) continue;
                const dx = b.x - r.ax;
                const dy = b.y - r.ay;
                const dist = Math.hypot(dx, dy) || 0.001;
                if (dist > r.len) {
                  const nx = dx / dist;
                  const ny = dy / dist;
                  const pull = dist - r.len;
                  b.x -= nx * pull;
                  b.y -= ny * pull;
                  const radialVel = b.vx * nx + b.vy * ny;
                  if (radialVel > 0) {
                    b.vx -= radialVel * nx;
                    b.vy -= radialVel * ny;
                  }
                }
              }
            }

            // Capture bubble
            for (const bub of bubblesRef.current) {
              if (!bub.popped && !bub.captured && Math.hypot(b.x - bub.x, b.y - bub.y) < 30) {
                bub.captured = true;
                b.inBubble = true;
                b.vy = -1.8;
                if (soundRef.current) gameSound.bubbleShoot();
              }
            }

            // Collect stars
            for (const st of starsRef.current) {
              st.bob += 0.07;
              if (!st.taken && Math.hypot(b.x - st.x, b.y - st.y) < 28) {
                st.taken = true;
                starsCountRef.current += 1;
                setStarsCount(starsCountRef.current);
                spawnBurst(st.x, st.y, '#FEF08A', 16);
                triggerLightning(juiceRef.current, st.x, 12, st.x, st.y, '#FEF08A', true);
                triggerPraise(
                  juiceRef.current,
                  starsCountRef.current === 3
                    ? isVi
                      ? '3 SAO TUYỆT ĐỈNH!'
                      : '3 STARS PERFECT!'
                    : `${starsCountRef.current}★ ${isVi ? 'XUẤT SẮC!' : 'GREAT!'}`,
                  W / 2,
                  Math.max(96, st.y - 24),
                  starsCountRef.current === 3 ? 'lightning' : 'gold'
                );
                if (soundRef.current) {
                  gameSound.starCollect(starsCountRef.current);
                  gameSound.praiseChime(starsCountRef.current);
                }
              }
            }

            // Check Cup Victory!
            if (Math.hypot(b.x - lv.cup.x, b.y - lv.cup.y) < 36) {
              statusRef.current = 'won';
              setStatus('won');
              const lvPts = 60 + starsCountRef.current * 35;
              scoreRef.current += lvPts;
              setScore(scoreRef.current);
              setBestScore((prev) => Math.max(prev, scoreRef.current));
              spawnBurst(lv.cup.x, lv.cup.y - 10, '#FEF08A', 28);
              triggerBombExplosion(juiceRef.current, lv.cup.x, lv.cup.y - 16, 'mega', '#FACC15');
              triggerLightning(juiceRef.current, lv.cup.x, 10, lv.cup.x, lv.cup.y - 18, '#7DD3FC', true);
              triggerPraise(
                juiceRef.current,
                isVi ? 'HOÀN HẢO! RÓT CHUẨN GU!' : 'PERFECT BREW DROP!',
                W / 2,
                138,
                'emerald',
                `+${lvPts} PTS`
              );
              setShowFireworks(true);
              if (soundRef.current) {
                gameSound.espressoSplash();
                gameSound.lightningStrike();
                gameSound.victoryFanfare();
              }
            }

            // Check out of bounds
            if (b.y > H + 55 || b.y < -65 || b.x < -55 || b.x > W + 55) {
              statusRef.current = 'failed';
              setStatus('failed');
              juiceRef.current.shakeTrauma = 9;
              if (soundRef.current) gameSound.catchBad();
            }
          }

          // Animations
          for (const pf of puffersRef.current) {
            if (pf.pulse > 0) pf.pulse = Math.max(0, pf.pulse - 0.08);
          }
          for (const r of ropesRef.current) {
            if (r.cut && r.fade > 0) r.fade = Math.max(0, r.fade - 0.08);
          }
          for (const sl of slashTrailRef.current) sl.life -= 0.12;
          slashTrailRef.current = slashTrailRef.current.filter((sl) => sl.life > 0);
          for (const pt of particlesRef.current) {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.14;
            pt.life -= 0.03;
          }
          particlesRef.current = particlesRef.current.filter((pt) => pt.life > 0);

          stepJuice(juiceRef.current, W, H);

          // --- RENDER ---
          ctx.save();
          applyJuiceShake(ctx, juiceRef.current, W, H);

          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#071E14');
          bg.addColorStop(1, '#103424');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, W, H);
          drawChillAtmosphere(ctx, juiceRef.current, W, H);

          // Coffee burlap weave pattern lines
          ctx.strokeStyle = 'rgba(198,166,103,0.06)';
          ctx.lineWidth = 1;
          for (let i = 0; i < W; i += 28) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, H);
            ctx.stroke();
          }

          // Ropes & brass anchor pins
          for (const r of ropesRef.current) {
            if (!r.cut) {
              ctx.strokeStyle = '#D6B882';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(r.ax, r.ay);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
            ctx.fillStyle = '#C6A667';
            ctx.beginPath();
            ctx.arc(r.ax, r.ay, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#05150E';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Air Puffers
          for (const pf of puffersRef.current) {
            ctx.save();
            ctx.translate(pf.x, pf.y);
            ctx.rotate(Math.atan2(pf.dy, pf.dx));
            const sc = 1 + pf.pulse * 0.22;
            ctx.scale(sc, sc);
            ctx.fillStyle = '#0284C7';
            ctx.strokeStyle = '#BAE6FD';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Nozzle
            ctx.fillStyle = '#E0F2FE';
            ctx.beginPath();
            ctx.moveTo(18, -7);
            ctx.lineTo(29, 0);
            ctx.lineTo(18, 7);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Uncaptured bubbles
          for (const bub of bubblesRef.current) {
            if (bub.popped || bub.captured) continue;
            ctx.save();
            ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
            ctx.strokeStyle = '#BAE6FD';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bub.x, bub.y, 26, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Stars
          for (const st of starsRef.current) {
            if (st.taken) continue;
            const sy = st.y + Math.sin(st.bob) * 4;
            ctx.save();
            ctx.translate(st.x, sy);
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#FEF9C3';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
              const rad = i % 2 === 0 ? 15 : 6.5;
              const ang = (Math.PI / 5) * i - Math.PI / 2;
              if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
              else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // ROAR Espresso Cup Goal + rising warm highland steam wisps
          ctx.save();
          ctx.translate(lv.cup.x, lv.cup.y);
          for (let sm = 0; sm < 3; sm++) {
            const phase = frameTick * 0.032 + sm * 2.1;
            const rise = (phase % 1) * 34;
            const alpha = Math.sin((phase % 1) * Math.PI) * 0.34;
            const sxOff = (sm - 1) * 14 + Math.sin(frameTick * 0.05 + sm) * 5;
            ctx.strokeStyle = `rgba(254, 243, 199, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(sxOff, -26 - rise * 0.4);
            ctx.quadraticCurveTo(sxOff + 6, -38 - rise * 0.7, sxOff - 3, -52 - rise);
            ctx.stroke();
          }
          // Cup body
          const cupGrad = ctx.createLinearGradient(-34, -22, 34, 24);
          cupGrad.addColorStop(0, '#E8CC8C');
          cupGrad.addColorStop(0.5, '#C6A667');
          cupGrad.addColorStop(1, '#7D5E26');
          ctx.fillStyle = cupGrad;
          ctx.beginPath();
          ctx.moveTo(-32, -20);
          ctx.lineTo(32, -20);
          ctx.lineTo(24, 24);
          ctx.lineTo(-24, 24);
          ctx.closePath();
          ctx.fill();
          // Cup handle
          ctx.strokeStyle = '#C6A667';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(30, 0, 11, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
          // Dark coffee rim
          ctx.fillStyle = '#2A1408';
          ctx.beginPath();
          ctx.ellipse(0, -20, 32, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#071E14';
          ctx.font = '800 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ROAR', 0, 6);
          ctx.restore();

          // Golden Robusta Bean
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          ctx.fillStyle = '#92400E';
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Signature center crease
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.bezierCurveTo(-4, -5, 4, 5, 12, 0);
          ctx.stroke();
          ctx.restore();

          // Captured bubble aura around bean
          if (b.inBubble) {
            ctx.save();
            ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
            ctx.strokeStyle = '#E0F2FE';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(b.x, b.y, 28, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Blade swipe trail
          if (slashTrailRef.current.length > 1) {
            ctx.save();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            slashTrailRef.current.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
            ctx.restore();
          }

          // Particles
          for (const pt of particlesRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, pt.life);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          drawJuiceOverlay(ctx, juiceRef.current, W, H);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isVi, spawnBurst]);

  const handleClaim = async (useExtra: boolean) => {
    if (claiming) return;
    if (!isSignedIn) {
      if (rewards.length > 0) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
        setClaimed(true);
      } else {
        onRequireLogin();
      }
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

  const canWin = score >= minScoreToWin;
  const lv = LEVELS[levelIdx];

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/30 overflow-hidden shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#05160E] border-b border-white/10">
        <div className="flex items-center gap-4 text-xs sm:text-sm font-mono tabular-nums">
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Màn' : 'Lv'}</span>
            <span className="font-bold">
              {levelIdx + 1}/{LEVELS.length}
            </span>
          </div>
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Điểm' : 'Score'}</span>
            <span className="font-bold text-[#FEF08A]">{score}</span>
          </div>
          <div className="flex items-center gap-0.5">
            {[0, 1, 2].map((i) => (
              <Star
                key={i}
                className={`w-3.5 h-3.5 ${i < starsCount ? 'text-yellow-400 fill-yellow-400' : 'text-white/20'}`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              lofiOn
                ? 'bg-[#C6A667]/25 text-[#FEF08A] border border-[#C6A667]/50'
                : 'bg-white/10 hover:bg-white/15 text-white/75'
            }`}
            aria-label="Toggle Chill Lo-Fi"
          >
            <Music className="w-3.5 h-3.5" />
            <span>Chill</span>
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => loadLevel(levelIdx, false)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Retry stage"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stage selector strip */}
      <div className="px-4 py-2 bg-[#0A2519] border-b border-white/5 flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#FDE68A] truncate">
          {isVi ? lv.titleVi : lv.titleEn}
        </span>
        <div className="flex items-center gap-1">
          {LEVELS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => loadLevel(i, false)}
              className={`w-6 h-6 rounded-md font-mono text-[11px] font-bold transition-colors ${
                i === levelIdx
                  ? 'bg-[#C6A667] text-[#071E14]'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="relative flex justify-center bg-[#04140D] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full max-w-[440px] aspect-[440/520] rounded-xl border border-[#C6A667]/25 cursor-crosshair touch-none select-none"
        />

        {status !== 'playing' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#092318] border border-[#C6A667]/40 p-5 text-center shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#C6A667]/20 text-[#FDE68A] flex items-center justify-center">
                {status === 'won' ? <Trophy className="w-6 h-6" /> : <Scissors className="w-6 h-6" />}
              </div>
              <h3 className="text-xl font-bold text-white">
                {status === 'won'
                  ? isVi
                    ? `Hạt Rơi Trúng Ly! (${starsCount}★)`
                    : `Perfect Brew Drop! (${starsCount}★)`
                  : isVi
                  ? 'Hạt Rơi Ra Ngoài Rồi!'
                  : 'Bean Missed the Cup!'}
              </h3>
              <p className="mt-1 text-sm text-white/75 font-mono tabular-nums">
                {isVi ? 'Tổng điểm:' : 'Total:'} <span className="text-[#FEF08A] font-bold">{score}</span> ·{' '}
                {isVi ? `Mốc quà: ${minScoreToWin}` : `Goal: ${minScoreToWin}`}
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {status === 'won' && (
                  <button
                    type="button"
                    onClick={() => loadLevel((levelIdx + 1) % LEVELS.length, false)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#071E14] font-bold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    {levelIdx + 1 < LEVELS.length
                      ? isVi
                        ? `Màn Tiếp Theo (${levelIdx + 2})`
                        : `Next Stage (${levelIdx + 2})`
                      : isVi
                      ? 'Chơi Lại Vòng Mới'
                      : 'Replay Loop'}
                  </button>
                )}

                {canWin && !claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(remainingFreeToday <= 0)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Gift className="w-4 h-4" />
                    {claiming
                      ? isVi
                        ? 'Đang nhận quà...'
                        : 'Claiming...'
                      : !isSignedIn
                      ? isVi
                        ? 'Nhận Quà Dùng Thử'
                        : 'Claim Demo Prize'
                      : remainingFreeToday > 0
                      ? isVi
                        ? 'Nhận Quà Thật ROAR'
                        : 'Claim Real Gift'
                      : isVi
                      ? `Đổi ${extraCost}đ Nhận Quà (${userPoints}đ)`
                      : `Use ${extraCost} pts to Claim`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => loadLevel(levelIdx, false)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm"
                >
                  {isVi ? 'Thử Lại Màn Này' : 'Retry Stage'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-[#05160E] border-t border-white/10 text-xs text-white/70 flex flex-wrap items-center justify-between gap-2">
        <span>
          {isVi
            ? 'Vuốt ngang dây thừng để cắt · Chạm ống thổi gió hoặc bong bóng Crema để điều hướng hạt'
            : 'Swipe across ropes to cut · Tap air puffers or Crema bubbles to guide the bean'}
        </span>
      </div>
    </div>
  );
};
