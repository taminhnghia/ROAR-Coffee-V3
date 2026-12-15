import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Gift, Music, Play, RotateCcw, Sparkles, Target, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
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

interface RoarBilliardsGameProps {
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
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  accent: string;
  stripe: boolean;
  isCue?: boolean;
  isEight?: boolean;
  pocketed: boolean;
  pocketAnim: number;
  spinAngle: number;
}

const TABLE_W = 760;
const TABLE_H = 420;
const RAIL = 38;
const PLAY_L = RAIL;
const PLAY_R = TABLE_W - RAIL;
const PLAY_T = RAIL;
const PLAY_B = TABLE_H - RAIL;
const BALL_R = 13.5;
const POCKET_R = 22;
const FRICTION = 0.9865;
const MIN_SPEED = 0.08;
const MAX_PULL = 145;

const POCKETS = [
  { x: PLAY_L + 4, y: PLAY_T + 4 },
  { x: TABLE_W / 2, y: PLAY_T - 2 },
  { x: PLAY_R - 4, y: PLAY_T + 4 },
  { x: PLAY_L + 4, y: PLAY_B - 4 },
  { x: TABLE_W / 2, y: PLAY_B + 2 },
  { x: PLAY_R - 4, y: PLAY_B - 4 },
];

const BALL_STYLES: Array<{ color: string; accent: string; stripe: boolean }> = [
  { color: '#FACC15', accent: '#FEF08A', stripe: false }, // 1 Gold
  { color: '#2563EB', accent: '#93C5FD', stripe: false }, // 2 Sapphire
  { color: '#DC2626', accent: '#FCA5A5', stripe: false }, // 3 Ruby
  { color: '#7C3AED', accent: '#C4B5FD', stripe: false }, // 4 Amethyst
  { color: '#EA580C', accent: '#FDBA74', stripe: false }, // 5 Amber
  { color: '#059669', accent: '#6EE7B7', stripe: false }, // 6 Emerald
  { color: '#991B1B', accent: '#F87171', stripe: false }, // 7 Crimson
  { color: '#111827', accent: '#F59E0B', stripe: false }, // 8 Royal Obsidian-Gold
  { color: '#FACC15', accent: '#FEF08A', stripe: true },
  { color: '#2563EB', accent: '#93C5FD', stripe: true },
  { color: '#DC2626', accent: '#FCA5A5', stripe: true },
  { color: '#7C3AED', accent: '#C4B5FD', stripe: true },
];

function buildStageBalls(stage: number): { balls: Ball[]; shots: number; nameVi: string; nameEn: string } {
  const cue: Ball = {
    id: 0,
    x: PLAY_L + 165,
    y: TABLE_H / 2,
    vx: 0,
    vy: 0,
    color: '#FFFDF7',
    accent: '#E2E8F0',
    stripe: false,
    isCue: true,
    pocketed: false,
    pocketAnim: 0,
    spinAngle: 0,
  };

  const balls: Ball[] = [cue];
  const makeObj = (id: number, x: number, y: number, isEight = false): Ball => {
    const st = isEight ? BALL_STYLES[7] : BALL_STYLES[(id - 1) % BALL_STYLES.length];
    return {
      id,
      x,
      y,
      vx: 0,
      vy: 0,
      color: st.color,
      accent: st.accent,
      stripe: st.stripe,
      isEight,
      pocketed: false,
      pocketAnim: 0,
      spinAngle: 0,
    };
  };

  const cx = PLAY_L + (PLAY_R - PLAY_L) * 0.68;
  const cy = TABLE_H / 2;
  const sp = BALL_R * 2.08;

  if (stage === 1) {
    // 4-ball warm-up diamond
    balls.push(
      makeObj(1, cx - sp, cy),
      makeObj(2, cx, cy - sp * 0.72),
      makeObj(3, cx, cy + sp * 0.72),
      makeObj(8, cx + sp, cy, true)
    );
    return { balls, shots: 10, nameVi: 'Khai Cơ Hoàng Gia', nameEn: 'Royal Warm-Up' };
  }
  if (stage === 2) {
    // 6-ball triangle
    let idx = 1;
    for (let col = 0; col < 3; col++) {
      for (let row = 0; row <= col; row++) {
        const bx = cx - 25 + col * (sp * 0.88);
        const by = cy + (row - col / 2) * sp;
        const isEight = col === 1 && row === 1;
        balls.push(makeObj(isEight ? 8 : idx++, bx, by, isEight));
      }
    }
    return { balls, shots: 12, nameVi: 'Tam Giác Lục Ngọc', nameEn: 'Emerald 6-Rack' };
  }

  // Stage 3+: 9-ball or 10-ball championship rack with tighter shot budgets
  const cols = stage >= 5 ? 4 : 3;
  let idNum = 1;
  if (cols === 3) {
    // 9-ball diamond
    const rows = [1, 2, 3, 2, 1];
    rows.forEach((count, c) => {
      for (let r = 0; r < count; r++) {
        const bx = cx - 55 + c * (sp * 0.88);
        const by = cy + (r - (count - 1) / 2) * sp;
        const isEight = c === 2 && r === 1;
        balls.push(makeObj(isEight ? 8 : idNum++, bx, by, isEight));
      }
    });
    return {
      balls,
      shots: Math.max(11, 16 - stage),
      nameVi: stage === 3 ? 'Giải 9 Bi Cao Nguyên' : 'Vòng Chung Kết 9 Bi',
      nameEn: stage === 3 ? 'Highland 9-Ball' : 'Championship 9-Ball',
    };
  }

  // 10-ball royal pyramid
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row <= col; row++) {
      const bx = cx - 45 + col * (sp * 0.88);
      const by = cy + (row - col / 2) * sp;
      const isEight = col === 2 && row === 1;
      balls.push(makeObj(isEight ? 8 : idNum++, bx, by, isEight));
    }
  }
  return {
    balls,
    shots: Math.max(12, 18 - Math.floor(stage / 2)),
    nameVi: `Cúp Vàng ROAR · Bàn ${stage}`,
    nameEn: `ROAR Gold Cup · Table ${stage}`,
  };
}

export const RoarBilliardsGame: React.FC<RoarBilliardsGameProps> = ({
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(TABLE_W, TABLE_H, 20));
  const [stage, setStage] = useState(() => Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(() => Math.max(1, savedProgress?.max_level || 1));
  const [bestScore, setBestScore] = useState(() => savedProgress?.best_score || 0);
  const [phase, setPhase] = useState<'title' | 'playing' | 'stage_clear' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [shotsLeft, setShotsLeft] = useState(10);
  const [combo, setCombo] = useState(0);
  const [pottedCount, setPottedCount] = useState(0);
  const [totalTargets, setTotalTargets] = useState(4);
  const [stageName, setStageName] = useState('');
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [claiming, setClaiming] = useState(false);

  const stateRef = useRef({
    balls: [] as Ball[],
    moving: false,
    aiming: false,
    aimAngle: 0,
    pullDist: 0,
    dragStartX: 0,
    dragStartY: 0,
    pottedThisShot: 0,
    scratchedThisShot: false,
    shotsLeft: 10,
    score: 0,
    combo: 0,
    stage: 1,
    phase: 'title' as 'title' | 'playing' | 'stage_clear' | 'gameover',
    cueBallInHand: false,
    pointerX: PLAY_L + 165,
    pointerY: TABLE_H / 2,
  });

  const initStage = useCallback((targetStage: number, keepScore = false) => {
    const built = buildStageBalls(targetStage);
    const prevScore = keepScore ? stateRef.current.score : 0;
    stateRef.current = {
      ...stateRef.current,
      balls: built.balls,
      moving: false,
      aiming: false,
      aimAngle: 0,
      pullDist: 0,
      pottedThisShot: 0,
      scratchedThisShot: false,
      shotsLeft: built.shots,
      score: prevScore,
      combo: 0,
      stage: targetStage,
      phase: 'playing',
      cueBallInHand: false,
    };
    setStage(targetStage);
    setStageName(isVi ? built.nameVi : built.nameEn);
    setShotsLeft(built.shots);
    setScore(prevScore);
    setCombo(0);
    setPottedCount(0);
    setTotalTargets(built.balls.length - 1);
    setStatusBanner(null);
    setShowFireworks(false);
    setClaimedReward(null);
    setPhase('playing');
  }, [isVi]);

  useEffect(() => {
    const built = buildStageBalls(stage);
    stateRef.current.balls = built.balls;
    stateRef.current.stage = stage;
    setStageName(isVi ? built.nameVi : built.nameEn);
    setTotalTargets(built.balls.length - 1);
    return () => {
      gameSound.stopGameBgm();
    };
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    gameSound.setMuted(next);
  };

  const toggleBgm = () => {
    const active = gameSound.toggleGameBgm('billiards');
    setBgmOn(active);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * TABLE_W,
      y: ((e.clientY - rect.top) / rect.height) * TABLE_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    if (st.phase !== 'playing' || st.moving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    st.pointerX = pt.x;
    st.pointerY = pt.y;

    const cue = st.balls.find((b) => b.isCue);
    if (!cue) return;

    if (st.cueBallInHand) {
      const clampedX = Math.max(PLAY_L + BALL_R + 4, Math.min(PLAY_R - BALL_R - 4, pt.x));
      const clampedY = Math.max(PLAY_T + BALL_R + 4, Math.min(PLAY_B - BALL_R - 4, pt.y));
      const blocked = st.balls.some(
        (b) => !b.isCue && !b.pocketed && Math.hypot(b.x - clampedX, b.y - clampedY) < BALL_R * 2.2
      );
      if (!blocked) {
        cue.x = clampedX;
        cue.y = clampedY;
        cue.pocketed = false;
        cue.vx = 0;
        cue.vy = 0;
        st.cueBallInHand = false;
        setStatusBanner(null);
        gameSound.cardSnap(false);
      }
      return;
    }

    st.aiming = true;
    st.dragStartX = pt.x;
    st.dragStartY = pt.y;
    st.aimAngle = Math.atan2(pt.y - cue.y, pt.x - cue.x);
    st.pullDist = 24;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    const pt = getCanvasPoint(e);
    st.pointerX = pt.x;
    st.pointerY = pt.y;
    const cue = st.balls.find((b) => b.isCue);
    if (!cue || st.phase !== 'playing' || st.moving) return;

    if (st.cueBallInHand) {
      cue.x = Math.max(PLAY_L + BALL_R + 4, Math.min(PLAY_R - BALL_R - 4, pt.x));
      cue.y = Math.max(PLAY_T + BALL_R + 4, Math.min(PLAY_B - BALL_R - 4, pt.y));
      return;
    }

    if (st.aiming) {
      // Pull-back gesture relative to cue ball: pull back opposite to target OR drag forward to aim cleanly
      const dx = cue.x - pt.x;
      const dy = cue.y - pt.y;
      const distFromCue = Math.hypot(dx, dy);
      if (distFromCue > 8) {
        st.aimAngle = Math.atan2(dy, dx);
        st.pullDist = Math.min(MAX_PULL, Math.max(14, distFromCue * 0.85));
      }
    } else {
      st.aimAngle = Math.atan2(pt.y - cue.y, pt.x - cue.x);
    }
  };

  const handlePointerUp = () => {
    const st = stateRef.current;
    if (!st.aiming || st.phase !== 'playing' || st.moving) return;
    st.aiming = false;
    const cue = st.balls.find((b) => b.isCue);
    if (!cue || st.pullDist < 16) {
      st.pullDist = 0;
      return;
    }
    const powerRatio = Math.min(1, st.pullDist / MAX_PULL);
    const speed = 4.2 + powerRatio * 17.5;
    cue.vx = Math.cos(st.aimAngle) * speed;
    cue.vy = Math.sin(st.aimAngle) * speed;
    st.moving = true;
    st.pottedThisShot = 0;
    st.scratchedThisShot = false;
    st.shotsLeft = Math.max(0, st.shotsLeft - 1);
    st.pullDist = 0;
    setShotsLeft(st.shotsLeft);
    gameSound.billiardCueHit(powerRatio);
    juiceRef.current.shakeTrauma = Math.min(10, juiceRef.current.shakeTrauma + powerRatio * 4.5);
  };

  // Physics + 60fps HiDPI Render Loop
  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = TABLE_W * dpr;
    canvas.height = TABLE_H * dpr;

    const stepPhysics = () => {
      const st = stateRef.current;
      if (st.phase !== 'playing' || !st.moving) return;

      const subSteps = 3;
      let anyMoving = false;

      for (let s = 0; s < subSteps; s++) {
        // Move & rail collisions
        for (const b of st.balls) {
          if (b.pocketed) continue;
          b.x += b.vx / subSteps;
          b.y += b.vy / subSteps;
          b.spinAngle += Math.hypot(b.vx, b.vy) * 0.04;

          // Check pockets first
          let dropped = false;
          for (const p of POCKETS) {
            if (Math.hypot(b.x - p.x, b.y - p.y) < POCKET_R - 2) {
              dropped = true;
              b.pocketed = true;
              b.vx = 0;
              b.vy = 0;
              if (b.isCue) {
                st.scratchedThisShot = true;
                gameSound.playFail();
                triggerPraise(juiceRef.current, isVi ? 'RỚT BI CÁI!' : 'SCRATCH!', p.x, p.y - 12, 'fire');
              } else {
                st.pottedThisShot += 1;
                st.combo += 1;
                const pts = (b.isEight ? 500 : 180) + st.combo * 75;
                st.score += pts;
                setScore(st.score);
                setCombo(st.combo);
                const pottedTotal = st.balls.filter((x) => !x.isCue && x.pocketed).length;
                setPottedCount(pottedTotal);
                gameSound.billiardPocket(Boolean(b.isEight));
                triggerBombExplosion(juiceRef.current, p.x, p.y, b.isEight ? 'mega' : 'medium', b.color);
                if (st.combo >= 2 || b.isEight) {
                  const pr = getPraiseByTier(Math.min(5, st.combo), isVi);
                  triggerPraise(juiceRef.current, b.isEight ? (isVi ? 'BI SỐ 8 HOÀNG GIA!' : 'ROYAL 8-BALL!') : pr.text, p.x, p.y - 16, pr.tone, `+${pts}`);
                }
              }
              break;
            }
          }
          if (dropped) continue;

          // Cushioned rail rebounds (skip right around pocket mouths)
          const nearSidePocketX = Math.abs(b.x - TABLE_W / 2) < POCKET_R * 0.9;
          if (b.x - BALL_R < PLAY_L) {
            b.x = PLAY_L + BALL_R;
            b.vx = Math.abs(b.vx) * 0.86;
            if (Math.abs(b.vx) > 1.2) gameSound.billiardRailBounce(Math.abs(b.vx) / 14);
          } else if (b.x + BALL_R > PLAY_R) {
            b.x = PLAY_R - BALL_R;
            b.vx = -Math.abs(b.vx) * 0.86;
            if (Math.abs(b.vx) > 1.2) gameSound.billiardRailBounce(Math.abs(b.vx) / 14);
          }
          if (!nearSidePocketX) {
            if (b.y - BALL_R < PLAY_T) {
              b.y = PLAY_T + BALL_R;
              b.vy = Math.abs(b.vy) * 0.86;
              if (Math.abs(b.vy) > 1.2) gameSound.billiardRailBounce(Math.abs(b.vy) / 14);
            } else if (b.y + BALL_R > PLAY_B) {
              b.y = PLAY_B - BALL_R;
              b.vy = -Math.abs(b.vy) * 0.86;
              if (Math.abs(b.vy) > 1.2) gameSound.billiardRailBounce(Math.abs(b.vy) / 14);
            }
          }
        }

        // Elastic ball-to-ball collisions
        for (let i = 0; i < st.balls.length; i++) {
          const a = st.balls[i];
          if (a.pocketed) continue;
          for (let j = i + 1; j < st.balls.length; j++) {
            const b = st.balls[j];
            if (b.pocketed) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = BALL_R * 2;
            if (dist > 0 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) * 0.51;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const rvx = a.vx - b.vx;
              const rvy = a.vy - b.vy;
              const vn = rvx * nx + rvy * ny;
              if (vn > 0) {
                const imp = vn * 0.96;
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;
                if (imp > 0.7) {
                  gameSound.billiardBallClack(Math.min(1, imp / 10));
                }
              }
            }
          }
        }
      }

      // Apply felt drag
      for (const b of st.balls) {
        if (b.pocketed) continue;
        b.vx *= FRICTION;
        b.vy *= FRICTION;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < MIN_SPEED) {
          b.vx = 0;
          b.vy = 0;
        } else {
          anyMoving = true;
        }
      }

      if (!anyMoving) {
        st.moving = false;
        const remainingTargets = st.balls.filter((b) => !b.isCue && !b.pocketed);
        if (remainingTargets.length === 0) {
          // Stage Cleared!
          const bonus = st.shotsLeft * 150;
          st.score += bonus;
          setScore(st.score);
          const nextBest = Math.max(bestScore, st.score);
          const nextMax = Math.max(maxStage, st.stage + 1);
          setBestScore(nextBest);
          setMaxStage(nextMax);
          onSaveProgress?.({ currentLevel: st.stage + 1, maxLevel: nextMax, bestScore: nextBest });
          st.phase = 'stage_clear';
          setPhase('stage_clear');
          setShowFireworks(true);
          gameSound.victoryFanfare();
          triggerLightning(juiceRef.current, PLAY_L + 40, PLAY_T + 30, PLAY_R - 40, PLAY_B - 30, '#FEF08A');
          return;
        }

        if (st.pottedThisShot > 0 && !st.scratchedThisShot) {
          // Reward +1 free shot on streak!
          st.shotsLeft += 1;
          setShotsLeft(st.shotsLeft);
          setStatusBanner(isVi ? `Cơ chuẩn +1 lượt! Combo x${st.combo}` : `Pocketed! +1 bonus shot · x${st.combo}`);
        } else {
          st.combo = 0;
          setCombo(0);
        }

        if (st.scratchedThisShot) {
          st.cueBallInHand = true;
          const cue = st.balls.find((b) => b.isCue);
          if (cue) {
            cue.pocketed = false;
            cue.x = PLAY_L + 165;
            cue.y = TABLE_H / 2;
          }
          setStatusBanner(isVi ? 'Chạm vào bàn để đặt lại bi cái (Ball in Hand)' : 'Click table to place cue ball');
        }

        if (st.shotsLeft <= 0) {
          const nextBest = Math.max(bestScore, st.score);
          setBestScore(nextBest);
          onSaveProgress?.({ currentLevel: st.stage, maxLevel: maxStage, bestScore: nextBest });
          st.phase = 'gameover';
          setPhase('gameover');
          gameSound.playFail();
        }
      }
    };

    const drawTable = () => {
      ctx.save();
      ctx.scale(dpr, dpr);
      applyJuiceShake(ctx, juiceRef.current, TABLE_W, TABLE_H);

      // Mahogany Outer Frame
      const frameGrad = ctx.createLinearGradient(0, 0, TABLE_W, TABLE_H);
      frameGrad.addColorStop(0, '#4A2511');
      frameGrad.addColorStop(0.5, '#2E1508');
      frameGrad.addColorStop(1, '#582B13');
      ctx.fillStyle = frameGrad;
      ctx.beginPath();
      ctx.roundRect(0, 0, TABLE_W, TABLE_H, 24);
      ctx.fill();

      // Gold Brass Trim Line
      ctx.strokeStyle = 'rgba(212, 175, 106, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(6, 6, TABLE_W - 12, TABLE_H - 12, 20);
      ctx.stroke();

      // Cushion Inner Bevel
      ctx.fillStyle = '#073620';
      ctx.beginPath();
      ctx.roundRect(RAIL - 10, RAIL - 10, TABLE_W - (RAIL - 10) * 2, TABLE_H - (RAIL - 10) * 2, 12);
      ctx.fill();

      // Championship Emerald Baize Felt with Overhead Lamp Spotlight
      const feltGrad = ctx.createRadialGradient(TABLE_W * 0.5, TABLE_H * 0.45, 30, TABLE_W * 0.5, TABLE_H * 0.5, 430);
      feltGrad.addColorStop(0, '#127147');
      feltGrad.addColorStop(0.62, '#0B5334');
      feltGrad.addColorStop(1, '#063621');
      ctx.fillStyle = feltGrad;
      ctx.fillRect(PLAY_L, PLAY_T, PLAY_R - PLAY_L, PLAY_B - PLAY_T);

      // Subtle Baulk Line & ROAR Crest Watermark
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PLAY_L + 165, PLAY_T);
      ctx.lineTo(PLAY_L + 165, PLAY_B);
      ctx.stroke();
      ctx.fillStyle = 'rgba(212, 175, 106, 0.09)';
      ctx.font = '800 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ROAR ROYAL', TABLE_W / 2, TABLE_H / 2);
      ctx.restore();

      // Mother-of-pearl Diamond Sights along rails
      ctx.fillStyle = '#E6C987';
      for (let i = 1; i <= 3; i++) {
        const dx = PLAY_L + ((PLAY_R - PLAY_L) * i) / 4;
        if (i !== 2) {
          ctx.beginPath();
          ctx.arc(dx, RAIL / 2 - 2, 3, 0, Math.PI * 2);
          ctx.arc(dx, TABLE_H - RAIL / 2 + 2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let i = 1; i <= 3; i++) {
        const dy = PLAY_T + ((PLAY_B - PLAY_T) * i) / 4;
        ctx.beginPath();
        ctx.arc(RAIL / 2 - 2, dy, 3, 0, Math.PI * 2);
        ctx.arc(TABLE_W - RAIL / 2 + 2, dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6 Brass-Rimmed Pockets
      for (const p of POCKETS) {
        const rimGrad = ctx.createRadialGradient(p.x, p.y, POCKET_R * 0.65, p.x, p.y, POCKET_R + 5);
        rimGrad.addColorStop(0, '#040806');
        rimGrad.addColorStop(0.76, '#14110D');
        rimGrad.addColorStop(0.86, '#C6A667');
        rimGrad.addColorStop(1, '#6E501E');
        ctx.fillStyle = rimGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, POCKET_R + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#020403';
        ctx.beginPath();
        ctx.arc(p.x, p.y, POCKET_R - 2, 0, Math.PI * 2);
        ctx.fill();
      }

      drawChillAtmosphere(ctx, juiceRef.current, TABLE_W, TABLE_H);

      const st = stateRef.current;
      const cue = st.balls.find((b) => b.isCue);

      // Aim Guide + Ghost Ball Raycast Preview
      if (st.phase === 'playing' && !st.moving && cue && !cue.pocketed && !st.cueBallInHand) {
        const dirX = Math.cos(st.aimAngle);
        const dirY = Math.sin(st.aimAngle);
        let bestT = 560;
        let hitBall: Ball | null = null;

        // Ray-wall distance
        if (dirX > 0.001) bestT = Math.min(bestT, (PLAY_R - BALL_R - cue.x) / dirX);
        if (dirX < -0.001) bestT = Math.min(bestT, (PLAY_L + BALL_R - cue.x) / dirX);
        if (dirY > 0.001) bestT = Math.min(bestT, (PLAY_B - BALL_R - cue.y) / dirY);
        if (dirY < -0.001) bestT = Math.min(bestT, (PLAY_T + BALL_R - cue.y) / dirY);

        // Ray-ball intersection (radius = 2 * BALL_R)
        for (const b of st.balls) {
          if (b.isCue || b.pocketed) continue;
          const ocx = b.x - cue.x;
          const ocy = b.y - cue.y;
          const proj = ocx * dirX + ocy * dirY;
          if (proj <= 0) continue;
          const perpSq = ocx * ocx + ocy * ocy - proj * proj;
          const rSum = BALL_R * 2;
          if (perpSq < rSum * rSum) {
            const tHit = proj - Math.sqrt(rSum * rSum - perpSq);
            if (tHit > 0 && tHit < bestT) {
              bestT = tHit;
              hitBall = b;
            }
          }
        }

        const gx = cue.x + dirX * bestT;
        const gy = cue.y + dirY * bestT;

        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = st.aiming ? 'rgba(254, 240, 138, 0.9)' : 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(gx, gy);
        ctx.stroke();

        // Ghost ball circle
        ctx.setLineDash([]);
        ctx.strokeStyle = st.aiming ? 'rgba(254, 240, 138, 0.85)' : 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(gx, gy, BALL_R, 0, Math.PI * 2);
        ctx.stroke();

        // Target ball predicted path vector!
        if (hitBall) {
          const tdx = hitBall.x - gx;
          const tdy = hitBall.y - gy;
          const tdLen = Math.hypot(tdx, tdy) || 1;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(hitBall.x, hitBall.y);
          ctx.lineTo(hitBall.x + (tdx / tdLen) * 95, hitBall.y + (tdy / tdLen) * 95);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Billiard Balls (3D Specular Shading + Soft Ground Shadow)
      for (const b of st.balls) {
        if (b.pocketed) continue;
        // Drop shadow
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(b.x + 3.5, b.y + 4.5, BALL_R, BALL_R * 0.88, 0, 0, Math.PI * 2);
        ctx.fill();

        // Base sphere gradient
        const grad = ctx.createRadialGradient(
          b.x - BALL_R * 0.35,
          b.y - BALL_R * 0.35,
          1.5,
          b.x,
          b.y,
          BALL_R
        );
        if (b.isCue) {
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.75, '#F1EDE2');
          grad.addColorStop(1, '#B8B0A0');
        } else {
          grad.addColorStop(0, b.accent);
          grad.addColorStop(0.45, b.color);
          grad.addColorStop(1, '#09090B');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        // Stripe band for striped balls
        if (b.stripe) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = 'rgba(255,253,245,0.92)';
          ctx.fillRect(b.x - BALL_R, b.y - BALL_R, BALL_R * 2, BALL_R * 0.45);
          ctx.fillRect(b.x - BALL_R, b.y + BALL_R * 0.55, BALL_R * 2, BALL_R * 0.45);
          ctx.restore();
        }

        // Number emblem disc
        if (!b.isCue) {
          ctx.fillStyle = b.isEight ? '#FACC15' : '#FFFDF8';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111827';
          ctx.font = '900 8.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(b.id), b.x, b.y + 0.4);
        } else if (st.cueBallInHand) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, BALL_R + 4, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Glossy specular highlight
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.beginPath();
        ctx.ellipse(b.x - 4.2, b.y - 4.8, 3.6, 2.2, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Handcrafted Maple & Gold Cue Stick when aiming
      if (st.phase === 'playing' && !st.moving && cue && !cue.pocketed && !st.cueBallInHand) {
        const pull = st.aiming ? st.pullDist : 16;
        ctx.save();
        ctx.translate(cue.x, cue.y);
        ctx.rotate(st.aimAngle + Math.PI);

        const tipStart = BALL_R + 8 + pull;
        const stickLen = 215;

        // Cue drop shadow
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tipStart, 5);
        ctx.lineTo(tipStart + stickLen, 5);
        ctx.stroke();

        // Main tapered shaft
        const cueGrad = ctx.createLinearGradient(tipStart, 0, tipStart + stickLen, 0);
        cueGrad.addColorStop(0, '#38BDF8'); // Blue chalk tip
        cueGrad.addColorStop(0.03, '#FFF8DC'); // Ivory ferrule
        cueGrad.addColorStop(0.07, '#E8C58E'); // Maple shaft
        cueGrad.addColorStop(0.55, '#9A5B25'); // Walnut splice
        cueGrad.addColorStop(0.6, '#D4AF37'); // Gold ring
        cueGrad.addColorStop(0.65, '#1C1917'); // Ebony grip wrap
        cueGrad.addColorStop(1, '#3B1D0A');
        ctx.strokeStyle = cueGrad;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(tipStart, 0);
        ctx.lineTo(tipStart + stickLen, 0);
        ctx.stroke();
        ctx.restore();

        // Pull power gauge next to cue
        if (st.aiming) {
          const pct = Math.min(1, st.pullDist / MAX_PULL);
          const barW = 136;
          const barX = TABLE_W / 2 - barW / 2;
          const barY = TABLE_H - 22;
          ctx.fillStyle = 'rgba(4,14,10,0.82)';
          ctx.beginPath();
          ctx.roundRect(barX - 4, barY - 4, barW + 8, 16, 8);
          ctx.fill();
          const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
          pGrad.addColorStop(0, '#34D399');
          pGrad.addColorStop(0.6, '#FACC15');
          pGrad.addColorStop(1, '#EF4444');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW * pct, 8, 4);
          ctx.fill();
        }
      }

      drawJuiceOverlay(ctx, juiceRef.current, TABLE_W, TABLE_H);
      ctx.restore();
    };

    const tick = () => {
      stepPhysics();
      stepJuice(juiceRef.current, TABLE_W, TABLE_H);
      drawTable();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [bestScore, isVi, maxStage, onSaveProgress]);

  const handleClaim = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.reward) {
        setClaimedReward(res.reward);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoClaim = () => {
    const pick = rewards[Math.min(rewards.length - 1, Math.floor(score / 600))] || rewards[0];
    if (pick) {
      setClaimedReward(pick);
      onDemoResult(pick);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A1F16] via-[#071610] to-[#050E0A] p-4 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-amber-500 text-[#07150E] shadow-lg">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-100">
              {isVi ? 'ROAR Bida 8 Bi Hoàng Gia' : 'ROAR Royal 8-Ball Billiards'}
            </h3>
            <p className="text-[11px] text-emerald-200/75">
              {stageName || (isVi ? 'Kéo ngược cơ để căn lực · Thả để đánh bi' : 'Pull cue back to set power · Release to shoot')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
            <div className="font-mono text-sm font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-white/55">{isVi ? 'Lượt cơ' : 'Shots'}</div>
            <div className={`font-mono text-sm font-black tabular-nums ${shotsLeft <= 2 ? 'text-rose-400' : 'text-emerald-300'}`}>
              {shotsLeft}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleBgm}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              bgmOn ? 'border-amber-400/60 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
            }`}
            title={isVi ? 'Nhạc Jazz Phòng Bida' : 'Lounge Jazz BGM'}
          >
            <Music className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
            title={isVi ? 'Âm thanh' : 'Sound'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => initStage(stage, false)}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-white/90 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Xếp lại' : 'Reset'}</span>
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={pottedCount}
        progressTarget={totalTargets}
        unitLabel={isVi ? 'bi' : 'balls'}
        challengeNote={combo >= 2 ? `Combo x${combo}` : undefined}
        isVi={isVi}
        onSelectStage={(s) => initStage(s, false)}
      />

      {/* Billiards Canvas Stage */}
      <div className="relative overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#04100A] shadow-inner">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full aspect-[760/420] cursor-crosshair touch-none select-none"
        />

        {statusBanner && phase === 'playing' && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-lg border border-amber-300/35 bg-black/75 px-3 py-1 text-xs font-bold text-amber-200 backdrop-blur-sm whitespace-nowrap">
            {statusBanner}
          </div>
        )}

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-yellow-400 to-emerald-500 text-[#0A1811] shadow-xl">
              <Trophy className="h-8 w-8" />
            </div>
            <h4 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {isVi ? 'Bida 8 Bi Hoàng Gia ROAR' : 'ROAR Royal 8-Ball Billiards'}
            </h4>
            <p className="mt-2 max-w-md text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
              {isVi
                ? 'Vật lý va chạm chuẩn xác, đường ngắm laser bóng ma và tiếng bi chạm chân thực. Chạm và kéo ngược từ bi cái để căn lực, thả tay để đánh!'
                : 'Precision 2D elastic physics, ghost-ball aiming vector & ivory clack audio. Drag back from the cue ball to set power and release!'}
            </p>
            <button
              type="button"
              onClick={() => initStage(stage, false)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-3 text-sm font-black text-[#1B1202] shadow-lg shadow-amber-500/30 transition hover:brightness-105 active:scale-95 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Vào Cơ · Bàn ${stage}` : `Break Rack · Stage ${stage}`}
            </button>
          </div>
        )}

        {/* Stage Clear Modal */}
        {phase === 'stage_clear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={shotsLeft >= 4 ? 3 : shotsLeft >= 2 ? 2 : 1}
            bonusText={`+${shotsLeft * 150}`}
            nextPreview={isVi ? 'Bàn xếp bi đông & thử thách hơn' : 'Tighter rack & higher multiplier'}
            isVi={isVi}
            onReplayStage={() => initStage(stage, false)}
            onNextStage={() => initStage(stage + 1, true)}
          />
        )}

        {/* Game Over & Reward Claim */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-amber-400/35 bg-[#0C2117] p-5 text-center shadow-2xl">
              <Award className="mx-auto h-10 w-10 text-amber-300" />
              <h4 className="mt-2 text-xl font-black text-white">
                {isVi ? 'Hết Lượt Cơ!' : 'Out of Shots!'}
              </h4>
              <p className="mt-1 text-xs text-white/70">
                {isVi ? `Điểm đạt được: ${score.toLocaleString()} · Kỷ lục: ${bestScore.toLocaleString()}` : `Score: ${score.toLocaleString()} · Best: ${bestScore.toLocaleString()}`}
              </p>

              {claimedReward && (
                <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  <Sparkles className="mx-auto mb-1 h-4 w-4 text-amber-300" />
                  <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2">
                {!claimedReward && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => (isSignedIn ? handleClaim(remainingFreeToday <= 0) : handleDemoClaim())}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2.5 text-xs font-black text-[#1B1202] shadow-md transition hover:brightness-105 disabled:opacity-50"
                  >
                    <Gift className="h-4 w-4" />
                    {isSignedIn
                      ? remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà Miễn Phí (${remainingFreeToday} lượt)`
                          : `Claim Free Reward (${remainingFreeToday} left)`
                        : isVi
                          ? `Đổi ${config?.extra_play_cost_points || 15} điểm nhận quà`
                          : `Spend ${config?.extra_play_cost_points || 15} pts to claim`
                      : isVi
                        ? 'Mở Quà Demo Ngay'
                        : 'Open Demo Reward'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => initStage(stage, false)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isVi ? 'Đánh Lại Bàn Này' : 'Replay Table'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Control Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/65">
        <span>
          {isVi
            ? 'Mẹo cơ thủ: Chạm & kéo ngược phía sau bi cái để tăng lực. Đánh lọt lỗ được thưởng +1 lượt cơ!'
            : 'Pro tip: Pull back behind cue ball to charge power. Every pocketed ball grants +1 bonus shot!'}
        </span>
        {isSignedIn && score >= 300 && phase === 'playing' && !claimedReward && (
          <button
            type="button"
            disabled={claiming}
            onClick={() => handleClaim(remainingFreeToday <= 0)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3 py-1 font-bold text-amber-200 hover:bg-amber-400/25 whitespace-nowrap shrink-0"
          >
            <Gift className="h-3.5 w-3.5" />
            {isVi ? 'Đổi Quà Điểm Hiện Tại' : 'Claim Score Reward'} ({userPoints} pts)
          </button>
        )}
      </div>
    </div>
  );
};

export default RoarBilliardsGame;
