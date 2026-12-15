import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { nextGenAudio } from './RoarNextGenAudio';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarHighlandGolfGameProps {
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

const W = 400;
const H = 540;
const BALL_R = 9;
const CUP_R = 15.5;

interface RectObs {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'wall' | 'sand' | 'boost';
  boostVx?: number;
  boostVy?: number;
}

interface MovingBumper {
  cx: number;
  cy: number;
  r: number;
  ampX: number;
  ampY: number;
  speed: number;
}

interface HoleDef {
  nameVi: string;
  nameEn: string;
  par: number;
  tee: { x: number; y: number };
  cup: { x: number; y: number };
  obstacles: RectObs[];
  bumpers: MovingBumper[];
}

const HOLES: HoleDef[] = [
  {
    nameVi: 'Hố 1 · Đồi Bazan Khởi Đầu',
    nameEn: 'Hole 1 · Basalt Ridge',
    par: 2,
    tee: { x: 200, y: 465 },
    cup: { x: 200, y: 92 },
    obstacles: [
      { x: 135, y: 255, w: 130, h: 20, kind: 'wall' },
      { x: 52, y: 175, w: 66, h: 52, kind: 'sand' },
      { x: 282, y: 175, w: 66, h: 52, kind: 'sand' },
    ],
    bumpers: [],
  },
  {
    nameVi: 'Hố 2 · Dốc Gió Cầu Đất',
    nameEn: 'Hole 2 · Cau Dat Breeze',
    par: 3,
    tee: { x: 96, y: 468 },
    cup: { x: 306, y: 95 },
    obstacles: [
      { x: 184, y: 200, w: 22, h: 215, kind: 'wall' },
      { x: 64, y: 230, w: 72, h: 110, kind: 'boost', boostVx: 0, boostVy: -275 },
      { x: 242, y: 225, w: 92, h: 58, kind: 'sand' },
    ],
    bumpers: [{ cx: 295, cy: 162, r: 16, ampX: 48, ampY: 0, speed: 1.9 }],
  },
  {
    nameVi: 'Hố 3 · Cối Rang Xoay',
    nameEn: 'Hole 3 · Roaster Mill',
    par: 3,
    tee: { x: 200, y: 472 },
    cup: { x: 200, y: 84 },
    obstacles: [
      { x: 42, y: 310, w: 108, h: 20, kind: 'wall' },
      { x: 250, y: 310, w: 108, h: 20, kind: 'wall' },
      { x: 120, y: 160, w: 160, h: 20, kind: 'wall' },
      { x: 162, y: 356, w: 76, h: 68, kind: 'boost', boostVx: 0, boostVy: -285 },
    ],
    bumpers: [
      { cx: 200, cy: 240, r: 18, ampX: 84, ampY: 0, speed: 2.35 },
      { cx: 200, cy: 128, r: 14, ampX: 70, ampY: 0, speed: 2.75 },
    ],
  },
  {
    nameVi: 'Hố 4 · Hành Lang Hoàng Kim',
    nameEn: 'Hole 4 · Golden Corridor',
    par: 3,
    tee: { x: 312, y: 468 },
    cup: { x: 96, y: 92 },
    obstacles: [
      { x: 132, y: 345, w: 228, h: 20, kind: 'wall' },
      { x: 40, y: 215, w: 220, h: 20, kind: 'wall' },
      { x: 56, y: 265, w: 68, h: 68, kind: 'boost', boostVx: 240, boostVy: -150 },
      { x: 266, y: 106, w: 74, h: 66, kind: 'sand' },
    ],
    bumpers: [{ cx: 200, cy: 280, r: 15, ampX: 55, ampY: 16, speed: 2.4 }],
  },
  {
    nameVi: 'Hố 5 · Đỉnh Cư M’gar Chung Kết',
    nameEn: 'Hole 5 · Cư M’gar Finale',
    par: 4,
    tee: { x: 200, y: 478 },
    cup: { x: 200, y: 78 },
    obstacles: [
      { x: 112, y: 348, w: 176, h: 20, kind: 'wall' },
      { x: 40, y: 230, w: 112, h: 20, kind: 'wall' },
      { x: 248, y: 230, w: 112, h: 20, kind: 'wall' },
      { x: 156, y: 146, w: 88, h: 52, kind: 'sand' },
      { x: 58, y: 274, w: 50, h: 54, kind: 'boost', boostVx: 185, boostVy: -250 },
      { x: 292, y: 274, w: 50, h: 54, kind: 'boost', boostVx: -185, boostVy: -250 },
    ],
    bumpers: [
      { cx: 200, cy: 288, r: 16, ampX: 78, ampY: 0, speed: 2.55 },
      { cx: 200, cy: 118, r: 14, ampX: 88, ampY: 0, speed: 3.05 },
    ],
  },
];

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const BUSHES = [
  { x: 16, y: 46, r: 14 },
  { x: 384, y: 68, r: 15 },
  { x: 14, y: 195, r: 13 },
  { x: 386, y: 260, r: 14 },
  { x: 15, y: 385, r: 15 },
  { x: 385, y: 440, r: 13 },
  { x: 16, y: 505, r: 12 },
  { x: 384, y: 512, r: 12 },
];

export const RoarHighlandGolfGame: React.FC<RoarHighlandGolfGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 320);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [holeIdx, setHoleIdx] = useState(0);
  const [strokes, setStrokes] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [banner, setBanner] = useState('');
  const [muted, setMuted] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    holeIdx: 0,
    strokes: 0,
    score: 0,
    ball: { x: HOLES[0].tee.x, y: HOLES[0].tee.y, vx: 0, vy: 0, sinking: 0, spinAngle: 0 },
    trail: [] as Array<{ x: number; y: number }>,
    sparks: [] as Spark[],
    ripples: [] as Ripple[],
    popups: [] as Popup[],
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurX: 0,
    dragCurY: 0,
    elapsed: 0,
    shake: 0,
    nextHoleTimer: 0,
    sandSoundCd: 0,
    boostSoundCd: 0,
  });

  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const isViRef = useRef(isVi);
  isViRef.current = isVi;
  const onSaveProgressRef = useRef(onSaveProgress);
  onSaveProgressRef.current = onSaveProgress;
  const savedMaxLevelRef = useRef(Number(savedProgress?.max_level || 1));
  savedMaxLevelRef.current = Number(savedProgress?.max_level || 1);

  const loadHole = useCallback((idx: number) => {
    const h = HOLES[idx];
    const s = stateRef.current;
    s.holeIdx = idx;
    s.strokes = 0;
    s.ball = { x: h.tee.x, y: h.tee.y, vx: 0, vy: 0, sinking: 0, spinAngle: 0 };
    s.trail = [];
    s.dragging = false;
    s.nextHoleTimer = 0;
    setHoleIdx(idx);
    setStrokes(0);
    setBanner('');
  }, []);

  const finishCourse = useCallback(
    (finalScore: number) => {
      const s = stateRef.current;
      s.phase = 'gameover';
      setPhase('gameover');
      setTotalScore(finalScore);
      const newBest = Math.max(bestScoreRef.current, finalScore);
      setBestScore(newBest);
      onSaveProgressRef.current?.({
        currentLevel: HOLES.length,
        maxLevel: Math.max(savedMaxLevelRef.current, HOLES.length),
        bestScore: newBest,
      });
      if (finalScore >= minScoreToWin) {
        nextGenAudio.victory();
        setShowFx(true);
        window.setTimeout(() => setShowFx(false), 3200);
      }
    },
    [minScoreToWin]
  );

  const finishCourseRef = useRef(finishCourse);
  finishCourseRef.current = finishCourse;
  const loadHoleRef = useRef(loadHole);
  loadHoleRef.current = loadHole;

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.score = 0;
    s.sparks = [];
    s.ripples = [];
    s.popups = [];
    s.shake = 0;
    setPhase('playing');
    setTotalScore(0);
    setClaimed(false);
    setClaimError('');
    loadHole(0);
    nextGenAudio.golfBoostPad();
  }, [loadHole]);

  const spawnSparks = (x: number, y: number, color: string, n = 16, speedMul = 1) => {
    const s = stateRef.current;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (35 + Math.random() * 145) * speedMul;
      s.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        color,
        size: 2 + Math.random() * 2.8,
      });
    }
  };

  const spawnRipple = (x: number, y: number, color: string, maxR = 52) => {
    stateRef.current.ripples.push({ x, y, r: 6, maxR, life: 0.42, maxLife: 0.42, color });
  };

  // Helper: compute predicted 1-bounce laser trajectory for aiming
  const computeAimPath = (bx: number, by: number, dx: number, dy: number, power: number, hole: HoleDef) => {
    const pts: Array<{ x: number; y: number }> = [{ x: bx, y: by }];
    let px = bx;
    let py = by;
    let vx = dx;
    let vy = dy;
    const totalLen = Math.min(230, power * 1.45);
    const step = 4;
    let bounced = false;
    for (let d = 0; d < totalLen; d += step) {
      px += vx * step;
      py += vy * step;
      let hit = false;
      if (px < 26 + BALL_R) { px = 26 + BALL_R; vx = Math.abs(vx); hit = true; }
      if (px > W - 26 - BALL_R) { px = W - 26 - BALL_R; vx = -Math.abs(vx); hit = true; }
      if (py < 26 + BALL_R) { py = 26 + BALL_R; vy = Math.abs(vy); hit = true; }
      if (py > H - 26 - BALL_R) { py = H - 26 - BALL_R; vy = -Math.abs(vy); hit = true; }
      for (const obs of hole.obstacles) {
        if ((obs.kind || 'wall') !== 'wall') continue;
        const cx = Math.max(obs.x, Math.min(px, obs.x + obs.w));
        const cy = Math.max(obs.y, Math.min(py, obs.y + obs.h));
        const ox = px - cx;
        const oy = py - cy;
        if (ox * ox + oy * oy < BALL_R * BALL_R) {
          if (Math.abs(ox) > Math.abs(oy)) vx = -vx;
          else vy = -vy;
          hit = true;
          break;
        }
      }
      pts.push({ x: px, y: py });
      if (hit) {
        if (bounced) break;
        bounced = true;
      }
    }
    return pts;
  };

  // Main 60fps loop — mounts once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;
      s.sandSoundCd = Math.max(0, s.sandSoundCd - dt);
      s.boostSoundCd = Math.max(0, s.boostSoundCd - dt);
      const hole = HOLES[s.holeIdx];

      if (s.phase === 'playing') {
        if (s.nextHoleTimer > 0) {
          s.nextHoleTimer -= dt;
          if (s.nextHoleTimer <= 0) {
            if (s.holeIdx + 1 < HOLES.length) {
              loadHoleRef.current(s.holeIdx + 1);
            } else {
              finishCourseRef.current(s.score);
            }
          }
        } else if (s.ball.sinking > 0) {
          s.ball.sinking = Math.min(1, s.ball.sinking + dt * 2.9);
          s.ball.x += (hole.cup.x - s.ball.x) * dt * 11;
          s.ball.y += (hole.cup.y - s.ball.y) * dt * 11;
          s.ball.spinAngle += dt * 14;
        } else {
          const steps = 4;
          const subDt = dt / steps;
          for (let step = 0; step < steps; step++) {
            s.ball.x += s.ball.vx * subDt;
            s.ball.y += s.ball.vy * subDt;

            // Outer wooden border walls
            const pad = 26;
            if (s.ball.x - BALL_R < pad) {
              s.ball.x = pad + BALL_R;
              s.ball.vx = Math.abs(s.ball.vx) * 0.84;
              nextGenAudio.golfWallBounce(Math.abs(s.ball.vx) / 480);
              spawnSparks(s.ball.x - BALL_R, s.ball.y, '#FDE68A', 7, 0.7);
              s.shake = Math.max(s.shake, 3);
            } else if (s.ball.x + BALL_R > W - pad) {
              s.ball.x = W - pad - BALL_R;
              s.ball.vx = -Math.abs(s.ball.vx) * 0.84;
              nextGenAudio.golfWallBounce(Math.abs(s.ball.vx) / 480);
              spawnSparks(s.ball.x + BALL_R, s.ball.y, '#FDE68A', 7, 0.7);
              s.shake = Math.max(s.shake, 3);
            }
            if (s.ball.y - BALL_R < pad) {
              s.ball.y = pad + BALL_R;
              s.ball.vy = Math.abs(s.ball.vy) * 0.84;
              nextGenAudio.golfWallBounce(Math.abs(s.ball.vy) / 480);
              spawnSparks(s.ball.x, s.ball.y - BALL_R, '#FDE68A', 7, 0.7);
              s.shake = Math.max(s.shake, 3);
            } else if (s.ball.y + BALL_R > H - pad) {
              s.ball.y = H - pad - BALL_R;
              s.ball.vy = -Math.abs(s.ball.vy) * 0.84;
              nextGenAudio.golfWallBounce(Math.abs(s.ball.vy) / 480);
              spawnSparks(s.ball.x, s.ball.y + BALL_R, '#FDE68A', 7, 0.7);
              s.shake = Math.max(s.shake, 3);
            }

            let inSand = false;
            for (const obs of hole.obstacles) {
              const kind = obs.kind || 'wall';
              if (kind === 'wall') {
                const cx = Math.max(obs.x, Math.min(s.ball.x, obs.x + obs.w));
                const cy = Math.max(obs.y, Math.min(s.ball.y, obs.y + obs.h));
                const dx = s.ball.x - cx;
                const dy = s.ball.y - cy;
                const d2 = dx * dx + dy * dy;
                if (d2 < BALL_R * BALL_R) {
                  const dist = Math.sqrt(d2) || 0.001;
                  const nx = dx / dist;
                  const ny = dy / dist;
                  s.ball.x = cx + nx * BALL_R;
                  s.ball.y = cy + ny * BALL_R;
                  const dot = s.ball.vx * nx + s.ball.vy * ny;
                  if (dot < 0) {
                    s.ball.vx = (s.ball.vx - 2 * dot * nx) * 0.86;
                    s.ball.vy = (s.ball.vy - 2 * dot * ny) * 0.86;
                    nextGenAudio.golfWallBounce(Math.hypot(s.ball.vx, s.ball.vy) / 480);
                    spawnSparks(cx, cy, '#FDE68A', 9, 0.8);
                    s.shake = Math.max(s.shake, 3.5);
                  }
                }
              } else if (
                s.ball.x > obs.x &&
                s.ball.x < obs.x + obs.w &&
                s.ball.y > obs.y &&
                s.ball.y < obs.y + obs.h
              ) {
                if (kind === 'sand') {
                  inSand = true;
                  if (Math.hypot(s.ball.vx, s.ball.vy) > 65 && s.sandSoundCd <= 0) {
                    s.sandSoundCd = 0.25;
                    nextGenAudio.golfSandSplash();
                    spawnSparks(s.ball.x, s.ball.y, '#FDE68A', 8, 0.5);
                  }
                } else if (kind === 'boost') {
                  s.ball.vx += (obs.boostVx || 0) * subDt * 3.8;
                  s.ball.vy += (obs.boostVy || 0) * subDt * 3.8;
                  if (s.boostSoundCd <= 0) {
                    s.boostSoundCd = 0.28;
                    nextGenAudio.golfBoostPad();
                    spawnRipple(s.ball.x, s.ball.y, '#38BDF8', 40);
                    spawnSparks(s.ball.x, s.ball.y, '#38BDF8', 10, 0.9);
                  }
                }
              }
            }

            // Moving brass roaster bumpers
            for (const b of hole.bumpers) {
              const bx = b.cx + Math.sin(s.elapsed * b.speed) * b.ampX;
              const by = b.cy + Math.cos(s.elapsed * b.speed) * b.ampY;
              const dx = s.ball.x - bx;
              const dy = s.ball.y - by;
              const dist = Math.hypot(dx, dy);
              const minD = BALL_R + b.r;
              if (dist < minD && dist > 0.001) {
                const nx = dx / dist;
                const ny = dy / dist;
                s.ball.x = bx + nx * minD;
                s.ball.y = by + ny * minD;
                const spd = Math.max(260, Math.hypot(s.ball.vx, s.ball.vy) * 1.15);
                s.ball.vx = nx * spd;
                s.ball.vy = ny * spd;
                s.shake = 6;
                nextGenAudio.golfWallBounce(0.95);
                spawnRipple(bx, by, '#F59E0B', 44);
                spawnSparks(bx + nx * b.r, by + ny * b.r, '#FDE047', 14);
              }
            }

            const friction = inSand ? 0.938 : 0.9895;
            s.ball.vx *= Math.pow(friction, subDt * 60);
            s.ball.vy *= Math.pow(friction, subDt * 60);

            // Cup detection (forgiving rim physics)
            const cDist = Math.hypot(s.ball.x - hole.cup.x, s.ball.y - hole.cup.y);
            const speed = Math.hypot(s.ball.vx, s.ball.vy);
            if (cDist < CUP_R + 3 && speed < 360) {
              s.ball.vx *= 0.9;
              s.ball.vy *= 0.9;
              s.ball.x += (hole.cup.x - s.ball.x) * 0.16;
              s.ball.y += (hole.cup.y - s.ball.y) * 0.16;
            }
            if (cDist < CUP_R * 0.78 && speed < 295) {
              s.ball.vx = 0;
              s.ball.vy = 0;
              s.ball.sinking = 0.05;
              const isAce = s.strokes === 1;
              const diff = s.strokes - hole.par;
              const holePts = isAce ? 240 : diff <= -1 ? 170 : diff === 0 ? 120 : Math.max(45, 95 - diff * 20);
              s.score += holePts;
              setTotalScore(s.score);
              const label = isAce
                ? 'HOLE IN ONE! +240'
                : diff <= -1
                  ? `BIRDIE! +${holePts}`
                  : diff === 0
                    ? `PAR! +${holePts}`
                    : `${isViRef.current ? 'HOÀN THÀNH' : 'CLEARED'} +${holePts}`;
              setBanner(label);
              s.popups.push({ x: hole.cup.x, y: hole.cup.y - 24, text: label, color: '#FDE047', life: 1.5 });
              nextGenAudio.golfCupDrop(isAce);
              spawnRipple(hole.cup.x, hole.cup.y, '#FDE047', 85);
              spawnRipple(hole.cup.x, hole.cup.y, '#34D399', 58);
              spawnSparks(hole.cup.x, hole.cup.y, '#FDE047', isAce ? 40 : 24, isAce ? 1.35 : 1);
              s.shake = isAce ? 9 : 4;
              s.nextHoleTimer = 1.65;
              break;
            }
          }

          const speed = Math.hypot(s.ball.vx, s.ball.vy);
          s.ball.spinAngle += speed * dt * 0.06;
          if (speed < 9) {
            s.ball.vx = 0;
            s.ball.vy = 0;
          } else {
            s.trail.push({ x: s.ball.x, y: s.ball.y });
            if (s.trail.length > 26) s.trail.shift();
          }
        }
      }

      // Sparks, ripples, popups
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life -= dt;
        if (sp.life <= 0) s.sparks.splice(i, 1);
      }
      for (let i = s.ripples.length - 1; i >= 0; i--) {
        const rp = s.ripples[i];
        rp.life -= dt;
        const t = 1 - Math.max(0, rp.life / rp.maxLife);
        rp.r = 6 + (rp.maxR - 6) * (1 - Math.pow(1 - t, 3));
        if (rp.life <= 0) s.ripples.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        s.popups[i].y -= 30 * dt;
        s.popups[i].life -= dt;
        if (s.popups[i].life <= 0) s.popups.splice(i, 1);
      }
      s.shake = Math.max(0, s.shake - dt * 24);

      // ======================== AAA RENDER ========================
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // 1. Rich Mahogany Coffee Estate Frame
      const woodGrad = ctx.createLinearGradient(0, 0, W, H);
      woodGrad.addColorStop(0, '#3D2212');
      woodGrad.addColorStop(0.5, '#5C3317');
      woodGrad.addColorStop(1, '#2D170B');
      ctx.fillStyle = woodGrad;
      ctx.fillRect(0, 0, W, H);

      // Swaying Highland Coffee Bushes around border
      for (const b of BUSHES) {
        const sway = Math.sin(s.elapsed * 2 + b.y * 0.05) * 2;
        ctx.fillStyle = '#064E3B';
        ctx.beginPath();
        ctx.arc(b.x + sway, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(b.x + sway - 3, b.y - 3, b.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        // Tiny red coffee cherries
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(b.x + sway + 4, b.y + 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Fairway Striped Emerald Turf + Inner Bevel
      const pad = 26;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 12);
      ctx.clip();

      const stripeH = 30;
      for (let y = pad; y < H - pad; y += stripeH) {
        const idx = Math.floor((y - pad) / stripeH);
        ctx.fillStyle = idx % 2 === 0 ? '#0A6A3B' : '#085C33';
        ctx.fillRect(pad, y, W - pad * 2, stripeH);
      }

      // Subtle drifting Highland Cloud Shadow
      const cloudY = ((s.elapsed * 22) % (H + 180)) - 90;
      const cloudGrad = ctx.createRadialGradient(W * 0.55, cloudY, 20, W * 0.55, cloudY, 175);
      cloudGrad.addColorStop(0, 'rgba(0,0,0,0.12)');
      cloudGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cloudGrad;
      ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

      // Subtle sun vignette
      const lightGrad = ctx.createRadialGradient(W * 0.3, H * 0.2, 30, W * 0.5, H * 0.5, 360);
      lightGrad.addColorStop(0, 'rgba(254,240,138,0.11)');
      lightGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = lightGrad;
      ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

      // 3. Obstacles (Sand, Neon Boost Pads, Mahogany Walls)
      for (const obs of hole.obstacles) {
        const kind = obs.kind || 'wall';
        if (kind === 'sand') {
          ctx.fillStyle = '#B48A4D';
          ctx.beginPath();
          ctx.roundRect(obs.x - 2, obs.y - 2, obs.w + 4, obs.h + 4, 15);
          ctx.fill();
          const sg = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
          sg.addColorStop(0, '#F3DDA8');
          sg.addColorStop(1, '#D4B06A');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 13);
          ctx.fill();
          // Sand ripple lines
          ctx.strokeStyle = 'rgba(146,64,14,0.18)';
          ctx.lineWidth = 1.3;
          for (let sy = obs.y + 12; sy < obs.y + obs.h - 8; sy += 11) {
            ctx.beginPath();
            ctx.moveTo(obs.x + 10, sy);
            ctx.quadraticCurveTo(obs.x + obs.w / 2, sy + 4, obs.x + obs.w - 10, sy);
            ctx.stroke();
          }
        } else if (kind === 'boost') {
          ctx.fillStyle = 'rgba(14,165,233,0.26)';
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Animated directional chevron flow
          const ang = Math.atan2(obs.boostVy || -1, obs.boostVx || 0);
          const flow = (s.elapsed * 2.2) % 1;
          ctx.save();
          ctx.translate(obs.x + obs.w / 2, obs.y + obs.h / 2);
          ctx.rotate(ang);
          for (let k = -1; k <= 1; k++) {
            const off = ((k + flow * 2) % 2.4) * 14 - 14;
            const a = Math.max(0.25, 1 - Math.abs(off) / 22);
            ctx.strokeStyle = `rgba(224,242,254,${a})`;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(off - 6, -9);
            ctx.lineTo(off + 5, 0);
            ctx.lineTo(off - 6, 9);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          // 3D beveled mahogany & gold barrier
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath();
          ctx.roundRect(obs.x + 4, obs.y + 6, obs.w, obs.h, 6);
          ctx.fill();
          const wg = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
          wg.addColorStop(0, '#925428');
          wg.addColorStop(0.5, '#683919');
          wg.addColorStop(1, '#3D1F0B');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
          ctx.fill();
          ctx.strokeStyle = '#E5C484';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // 4. Spinning Brass Coffee-Roaster Bumpers
      for (const b of hole.bumpers) {
        const bx = b.cx + Math.sin(s.elapsed * b.speed) * b.ampX;
        const by = b.cy + Math.cos(s.elapsed * b.speed) * b.ampY;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(bx + 3, by + 5, b.r + 1, 0, Math.PI * 2);
        ctx.fill();

        const bg = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, b.r);
        bg.addColorStop(0, '#FEF08A');
        bg.addColorStop(0.6, '#D97706');
        bg.addColorStop(1, '#78350F');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();

        // Spinning gear spokes
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(s.elapsed * 3.5);
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(-b.r * 0.65, 0);
          ctx.lineTo(b.r * 0.65, 0);
          ctx.stroke();
          ctx.rotate(Math.PI / 4);
        }
        ctx.restore();
      }

      // 5. Tee Mat
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(hole.tee.x - 20, hole.tee.y - 12, 40, 24, 6);
      ctx.fill();

      // 6. Pulsing Golden Cup & Waving ROAR Pennant Flag
      const cupPulse = 1 + 0.12 * Math.sin(s.elapsed * 4.5);
      ctx.strokeStyle = 'rgba(253,224,71,0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hole.cup.x, hole.cup.y, CUP_R * 1.38 * cupPulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#07110C';
      ctx.beginPath();
      ctx.arc(hole.cup.x, hole.cup.y, CUP_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Flagpole + waving triangular pennant
      const wave = Math.sin(s.elapsed * 6.5) * 4;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hole.cup.x, hole.cup.y);
      ctx.lineTo(hole.cup.x, hole.cup.y - 44);
      ctx.stroke();
      ctx.fillStyle = '#C6A667';
      ctx.beginPath();
      ctx.moveTo(hole.cup.x, hole.cup.y - 44);
      ctx.quadraticCurveTo(hole.cup.x + 15, hole.cup.y - 40 + wave, hole.cup.x + 28, hole.cup.y - 35 + wave * 0.6);
      ctx.lineTo(hole.cup.x, hole.cup.y - 26);
      ctx.closePath();
      ctx.fill();

      // 7. Glowing Ball Comet Trail
      for (let i = 0; i < s.trail.length; i++) {
        const t = s.trail[i];
        const frac = (i + 1) / s.trail.length;
        ctx.fillStyle = `rgba(254, 240, 138, ${frac * 0.42})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, BALL_R * frac * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. 1-Bounce Predicted Laser Aim Line + Power Ring (Relative Pullback!)
      const isStopped = Math.hypot(s.ball.vx, s.ball.vy) < 9 && s.ball.sinking === 0 && s.nextHoleTimer <= 0;
      if (s.dragging && isStopped) {
        const pullX = s.dragStartX - s.dragCurX;
        const pullY = s.dragStartY - s.dragCurY;
        const pullDist = Math.min(145, Math.hypot(pullX, pullY));
        if (pullDist > 6) {
          const nx = pullX / (Math.hypot(pullX, pullY) || 1);
          const ny = pullY / (Math.hypot(pullX, pullY) || 1);
          const pct = pullDist / 145;
          const aimColor = pct < 0.45 ? '#34D399' : pct < 0.78 ? '#FDE047' : '#FB7185';

          // Power halo around ball
          ctx.strokeStyle = aimColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(s.ball.x, s.ball.y, BALL_R + 7 + pct * 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.stroke();

          // Slingshot pullback rubber cue
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.ball.x, s.ball.y);
          ctx.lineTo(s.ball.x - nx * pullDist * 0.55, s.ball.y - ny * pullDist * 0.55);
          ctx.stroke();

          // Predicted bounce path
          const aimPts = computeAimPath(s.ball.x, s.ball.y, nx, ny, pullDist, hole);
          ctx.save();
          ctx.strokeStyle = aimColor;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([7, 6]);
          ctx.shadowColor = aimColor;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          aimPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
          ctx.restore();

          // Power badge near ball
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = aimColor;
          ctx.fillText(`${Math.round(pct * 100)}%`, s.ball.x, s.ball.y + 28);
        }
      }

      // 9. Glossy Dimpled Golf Ball with Rolling Highlight
      const scale = Math.max(0.18, 1 - s.ball.sinking * 0.78);
      ctx.save();
      ctx.translate(s.ball.x, s.ball.y);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(2.5, 4, BALL_R * 1.05, BALL_R * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      const ballG = ctx.createRadialGradient(-3, -3.5, 1.5, 0, 0, BALL_R);
      ballG.addColorStop(0, '#FFFFFF');
      ballG.addColorStop(0.7, '#F1F5F9');
      ballG.addColorStop(1, '#94A3B8');
      ctx.fillStyle = ballG;
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rolling coffee-gold seam
      ctx.rotate(s.ball.spinAngle);
      ctx.fillStyle = 'rgba(198,166,103,0.55)';
      ctx.beginPath();
      ctx.arc(3.2, 0, 1.8, 0, Math.PI * 2);
      ctx.arc(-3.2, 2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 10. Ripples, Sparks & Popups
      for (const rp of s.ripples) {
        const a = Math.max(0, rp.life / rp.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 3 * a;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const sp of s.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const pop of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, pop.life * 1.2);
        ctx.font = '900 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      ctx.restore(); // end inner clip

      // Brass inner trim border
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 12);
      ctx.stroke();

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  // Relative drag pullback from ANYWHERE on canvas (fixes accidental-click misfire bug!)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.ball.sinking > 0 || s.nextHoleTimer > 0) return;
    if (Math.hypot(s.ball.vx, s.ball.vy) > 9) return;
    const pt = toCanvasCoords(e);
    s.dragging = true;
    s.dragStartX = pt.x;
    s.dragStartY = pt.y;
    s.dragCurX = pt.x;
    s.dragCurY = pt.y;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.dragging) return;
    const pt = toCanvasCoords(e);
    s.dragCurX = pt.x;
    s.dragCurY = pt.y;
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.dragging) return;
    s.dragging = false;
    const pullX = s.dragStartX - s.dragCurX;
    const pullY = s.dragStartY - s.dragCurY;
    const dist = Math.min(145, Math.hypot(pullX, pullY));
    if (dist < 10) return;
    const nx = pullX / (Math.hypot(pullX, pullY) || 1);
    const ny = pullY / (Math.hypot(pullX, pullY) || 1);
    const power = dist * 5.2;
    s.ball.vx = nx * power;
    s.ball.vy = ny * power;
    s.strokes += 1;
    setStrokes(s.strokes);
    nextGenAudio.golfPutt(dist / 145);
    spawnSparks(s.ball.x, s.ball.y, '#FFFFFF', 10, 0.7);
  };

  const handleClaim = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      const res = await onPlayReal(useExtra, totalScore);
      if (res?.ok !== false) setClaimed(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Could not claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const toggleMute = () => {
    nextGenAudio.muted = !muted;
    setMuted(!muted);
  };

  const hole = HOLES[holeIdx];
  const qualified = totalScore >= minScoreToWin;

  return (
    <div className="relative flex flex-col items-center gap-3 w-full max-w-[430px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      {/* Top HUD */}
      <div className="w-full grid grid-cols-4 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Hố' : 'Hole'}</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">{holeIdx + 1}/{HOLES.length}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Gậy / Par' : 'Strokes'}</div>
          <div className="font-mono text-sm font-black text-white tabular-nums">{strokes} / {hole.par}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{totalScore}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Course Title & Audio */}
      <div className="w-full flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-bold text-[#C6A667] truncate">
          {isVi ? hole.nameVi : hole.nameEn}
        </span>
        <div className="flex items-center gap-1.5">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => loadHole(holeIdx)}
              className="px-2.5 py-1 rounded-lg bg-[#041C12] border border-white/15 text-white/85 text-[11px] font-bold hover:text-white cursor-pointer"
            >
              {isVi ? 'Đặt lại hố' : 'Reset Hole'}
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-label="Toggle sound"
            className="p-1.5 rounded-lg bg-[#041C12] border border-white/15 text-white/80 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Course Canvas */}
      <div className="relative w-full aspect-[400/540] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#1A0E07]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {banner && phase === 'playing' && (
          <div className="pointer-events-none absolute top-10 inset-x-0 flex justify-center">
            <div className="px-4 py-1.5 rounded-full bg-[#041C12]/90 border border-[#FDE047] text-[#FDE047] font-black text-sm shadow-lg animate-bounce">
              {banner}
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02140C]/82 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#C6A667] to-[#00552B] flex items-center justify-center shadow-lg mb-3">
              <Flag className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black text-[#FDE68A]">ROAR HIGHLAND GOLF PRO</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[300px] leading-relaxed">
              {isVi
                ? `Giữ & kéo lùi ở bất kỳ vị trí nào để ngắm đường phản xạ laser, thả tay đánh bóng vào lỗ! Vượt 5 hố đạt ${minScoreToWin} điểm để mở quà.`
                : `Press & pull back anywhere to preview the laser bank-shot line, release to putt! Clear 5 holes with ${minScoreToWin}+ pts for real rewards.`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'VÀO SÂN GOLF NGAY' : 'TEE OFF NOW'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02140C]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? 'HOÀN TẤT 5 HỐ CAO NGUYÊN!' : '5-HOLE COURSE COMPLETE!'}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">{totalScore} {isVi ? 'điểm' : 'pts'}</div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi ? `Xuất sắc vượt mốc ${minScoreToWin} điểm!` : `Cleared ${minScoreToWin} pts!`
                : isVi ? `Cần đạt ${minScoreToWin} điểm để nhận quà thật.` : `Score ${minScoreToWin}+ pts to claim a reward.`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm nhận quà` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && rewards.length > 0 && (
                <button
                  type="button"
                  onClick={() => onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Chơi lại' : 'Play Again'}
              </button>
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-[11px] text-center text-[#202020]/65 dark:text-white/60">
        {isVi
          ? 'Mẹo: Kéo lùi từ bất kỳ đâu để xem đường phản xạ bật tường laser 1 chạm!'
          : 'Tip: Pull back from anywhere on the green to preview the 1-bounce laser bank shot!'}
      </p>
    </div>
  );
};
