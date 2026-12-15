import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Heart,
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

interface RoarBrickBreakerGameProps {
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
const H = 540;
const PADDLE_BASE_W = 92;
const PADDLE_H = 14;
const PADDLE_Y = H - 36;
const BALL_R = 7.5;

type PowerKind = 'multi' | 'wide' | 'fire' | 'laser';

interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  accent: string;
  isTnt?: boolean;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface PowerDrop {
  x: number;
  y: number;
  vy: number;
  kind: PowerKind;
}

interface LaserBolt {
  x: number;
  y: number;
  vy: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

const STAGE_PATTERNS: string[][] = [
  [
    '11111111',
    '22T22T22',
    '11111111',
    '.122221.',
    '..1111..',
  ],
  [
    '..3333..',
    '.22T222.',
    '11222211',
    '1T1111T1',
    '.112211.',
  ],
  [
    '32111123',
    '2T2222T2',
    '12333321',
    '122T2221',
    '11111111',
  ],
  [
    '3.3.3.3.',
    '22T22T22',
    '32222223',
    '11T33T11',
    '11122111',
    '.111111.',
  ],
];

function buildStageBricks(stage: number): Brick[] {
  const pattern = STAGE_PATTERNS[(stage - 1) % STAGE_PATTERNS.length];
  const cols = 8;
  const gap = 5;
  const marginX = 16;
  const brickW = (W - marginX * 2 - gap * (cols - 1)) / cols;
  const brickH = 22;
  const topOffset = 58;
  const bricks: Brick[] = [];
  let seq = 1;

  pattern.forEach((rowStr, r) => {
    for (let c = 0; c < cols; c++) {
      const ch = rowStr[c] || '.';
      if (ch === '.') continue;
      const isTnt = ch === 'T';
      const hp = isTnt ? 1 : Number(ch) || 1;
      const palette = isTnt
        ? { color: '#DC2626', accent: '#FEF08A' }
        : hp === 3
        ? { color: '#7C3AED', accent: '#E9D5FF' }
        : hp === 2
        ? { color: '#D97706', accent: '#FDE68A' }
        : r % 2 === 0
        ? { color: '#059669', accent: '#A7F3D0' }
        : { color: '#0284C7', accent: '#BAE6FD' };
      bricks.push({
        id: seq++,
        x: marginX + c * (brickW + gap),
        y: topOffset + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp,
        maxHp: hp,
        color: palette.color,
        accent: palette.accent,
        isTnt,
      });
    }
  });
  return bricks;
}

const POWER_META: Record<PowerKind, { label: string; color: string }> = {
  multi: { label: 'x3', color: '#38BDF8' },
  wide: { label: 'WIDE', color: '#34D399' },
  fire: { label: 'FIRE', color: '#FB923C' },
  laser: { label: 'LASER', color: '#FACC15' },
};

export const RoarBrickBreakerGame: React.FC<RoarBrickBreakerGameProps> = ({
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
  const bricksRef = useRef<Brick[]>(buildStageBricks(1));
  const ballsRef = useRef<Ball[]>([]);
  const dropsRef = useRef<PowerDrop[]>([]);
  const lasersRef = useRef<LaserBolt[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const paddleXRef = useRef<number>(W / 2);
  const paddleWRef = useRef<number>(PADDLE_BASE_W);
  const wideTimerRef = useRef<number>(0);
  const fireTimerRef = useRef<number>(0);
  const laserTimerRef = useRef<number>(0);
  const laserCooldownRef = useRef<number>(0);
  const juiceRef = useRef(createJuiceState(W, H, 24));
  const [lofiOn, setLofiOn] = useState<boolean>(gameSound.lofiActive);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  const [stage, setStage] = useState<number>(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState<number>(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [lives, setLives] = useState<number>(3);
  const [combo, setCombo] = useState<number>(0);
  const [activeBuffs, setActiveBuffs] = useState<string[]>([]);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'cleared' | 'gameover'>('ready');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef(stage);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const comboRef = useRef(0);
  const phaseRef = useRef<'ready' | 'playing' | 'cleared' | 'gameover'>('ready');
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

  const spawnStuckBall = useCallback(() => {
    const speed = Math.min(7.6, 5.4 + (stageRef.current - 1) * 0.45);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.45;
    ballsRef.current = [
      {
        x: paddleXRef.current,
        y: PADDLE_Y - BALL_R - 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        stuck: true,
        trail: [],
      },
    ];
  }, []);

  const initStage = useCallback(
    (nextStageNum: number, fullReset = false) => {
      stageRef.current = nextStageNum;
      setStage(nextStageNum);
      setMaxStage((m) => Math.max(m, nextStageNum));
      bricksRef.current = buildStageBricks(nextStageNum);
      dropsRef.current = [];
      lasersRef.current = [];
      sparksRef.current = [];
      paddleXRef.current = W / 2;
      paddleWRef.current = PADDLE_BASE_W;
      wideTimerRef.current = 0;
      fireTimerRef.current = 0;
      laserTimerRef.current = 0;
      setActiveBuffs([]);
      comboRef.current = 0;
      setCombo(0);
      if (fullReset) {
        scoreRef.current = 0;
        setScore(0);
        livesRef.current = 3;
        setLives(3);
        setClaimed(false);
      }
      spawnStuckBall();
      phaseRef.current = 'ready';
      setPhase('ready');
      setShowFireworks(false);
    },
    [spawnStuckBall]
  );

  useEffect(() => {
    initStage(stageRef.current, true);
  }, [initStage]);

  const launchStuckBalls = useCallback(() => {
    if (phaseRef.current === 'ready' || phaseRef.current === 'playing') {
      let launched = false;
      for (const b of ballsRef.current) {
        if (b.stuck) {
          b.stuck = false;
          launched = true;
        }
      }
      if (launched) {
        phaseRef.current = 'playing';
        setPhase('playing');
        if (soundRef.current) gameSound.brickPaddle();
      }
    }
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.code === 'Space') {
        e.preventDefault();
        launchStuckBalls();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [launchStuckBalls]);

  const spawnSparks = useCallback((x: number, y: number, color: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.2;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 1,
      });
    }
  }, []);

  const damageBrick = useCallback(
    (brick: Brick, instantKill = false) => {
      brick.hp = instantKill ? 0 : brick.hp - 1;
      const cx = brick.x + brick.w / 2;
      const cy = brick.y + brick.h / 2;
      if (brick.hp <= 0) {
        comboRef.current += 1;
        setCombo(comboRef.current);
        const pts = (brick.isTnt ? 40 : brick.maxHp * 15) + Math.min(25, comboRef.current * 2);
        scoreRef.current += pts;
        setScore(scoreRef.current);
        setBestScore((b) => Math.max(b, scoreRef.current));
        spawnSparks(cx, cy, brick.accent, brick.isTnt ? 24 : 12);
        if (soundRef.current) {
          if (brick.isTnt) {
            gameSound.megaBombBlast();
            gameSound.lightningStrike();
          } else {
            gameSound.brickBreak(comboRef.current, brick.maxHp > 1);
          }
        }
        // TNT chain explosion with forked lightning arcs & praise!
        if (brick.isTnt) {
          triggerBombExplosion(juiceRef.current, cx, cy, 'mega', '#FACC15');
          triggerPraise(
            juiceRef.current,
            isVi ? 'BÙM! NỔ TUNG TNT!' : 'BOOM! TNT BLAST!',
            W / 2,
            Math.max(110, cy),
            'fire',
            '+CHAIN BLAST'
          );
          for (const other of bricksRef.current) {
            if (other.hp > 0 && other.id !== brick.id) {
              const ox = other.x + other.w / 2;
              const oy = other.y + other.h / 2;
              if (Math.hypot(ox - cx, oy - cy) < 92) {
                other.hp = 0;
                scoreRef.current += 20;
                spawnSparks(ox, oy, '#FDE68A', 8);
                triggerLightning(juiceRef.current, cx, cy, ox, oy, '#FEF08A', false);
              }
            }
          }
          setScore(scoreRef.current);
          setBestScore((b) => Math.max(b, scoreRef.current));
        } else {
          juiceRef.current.shakeTrauma = Math.min(12, juiceRef.current.shakeTrauma + (brick.maxHp > 1 ? 3.5 : 2));
          if (comboRef.current > 0 && comboRef.current % 5 === 0) {
            const tier = Math.min(5, Math.floor(comboRef.current / 5));
            const pr = getPraiseByTier(tier, isVi);
            triggerLightning(juiceRef.current, cx, 8, cx, cy, '#7DD3FC', true);
            triggerPraise(juiceRef.current, pr.text, W / 2, Math.max(120, cy + 20), pr.tone, `COMBO x${comboRef.current}`);
            if (soundRef.current) {
              gameSound.lightningStrike();
              gameSound.praiseChime(tier);
            }
          }
          if (Math.random() < 0.25) {
            const kinds: PowerKind[] = ['multi', 'wide', 'fire', 'laser'];
            const kind = kinds[Math.floor(Math.random() * kinds.length)];
            dropsRef.current.push({ x: cx, y: cy, vy: 2.6, kind });
          }
        }
      } else {
        spawnSparks(cx, cy, '#FFFFFF', 5);
        if (soundRef.current) gameSound.brickBreak(1, true);
      }
    },
    [spawnSparks]
  );

  // Main 60fps loop
  useEffect(() => {
    let rafId = 0;
    let frameTick = 0;

    const loop = () => {
      frameTick += 1;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Keyboard paddle glide
          const halfW = paddleWRef.current / 2;
          if (keysRef.current.left) paddleXRef.current = Math.max(halfW + 6, paddleXRef.current - 7.5);
          if (keysRef.current.right) paddleXRef.current = Math.min(W - halfW - 6, paddleXRef.current + 7.5);

          // Power-up timers
          if (wideTimerRef.current > 0) {
            wideTimerRef.current -= 1;
            paddleWRef.current = 138;
          } else {
            paddleWRef.current = PADDLE_BASE_W;
          }
          if (fireTimerRef.current > 0) fireTimerRef.current -= 1;
          if (laserTimerRef.current > 0) {
            laserTimerRef.current -= 1;
            laserCooldownRef.current -= 1;
            if (laserCooldownRef.current <= 0 && phaseRef.current === 'playing') {
              laserCooldownRef.current = 20;
              lasersRef.current.push(
                { x: paddleXRef.current - paddleWRef.current / 2 + 8, y: PADDLE_Y - 6, vy: -10 },
                { x: paddleXRef.current + paddleWRef.current / 2 - 8, y: PADDLE_Y - 6, vy: -10 }
              );
              if (soundRef.current) gameSound.brickLaser();
            }
          }

          if (frameTick % 12 === 0) {
            const buffs: string[] = [];
            if (wideTimerRef.current > 0) buffs.push('WIDE');
            if (fireTimerRef.current > 0) buffs.push('FIRE');
            if (laserTimerRef.current > 0) buffs.push('LASER');
            setActiveBuffs((prev) => (prev.join(',') === buffs.join(',') ? prev : buffs));
          }

          // Update lasers
          for (const l of lasersRef.current) {
            l.y += l.vy;
            for (const br of bricksRef.current) {
              if (br.hp > 0 && l.x >= br.x && l.x <= br.x + br.w && l.y >= br.y && l.y <= br.y + br.h) {
                damageBrick(br, false);
                l.y = -99;
                break;
              }
            }
          }
          lasersRef.current = lasersRef.current.filter((l) => l.y > -20);

          // Update balls
          const survivingBalls: Ball[] = [];
          for (const b of ballsRef.current) {
            if (b.stuck) {
              b.x = paddleXRef.current;
              b.y = PADDLE_Y - BALL_R - 2;
              survivingBalls.push(b);
              continue;
            }
            b.x += b.vx;
            b.y += b.vy;
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 9) b.trail.shift();

            // Walls
            if (b.x - BALL_R <= 4) {
              b.x = BALL_R + 4;
              b.vx = Math.abs(b.vx);
            } else if (b.x + BALL_R >= W - 4) {
              b.x = W - BALL_R - 4;
              b.vx = -Math.abs(b.vx);
            }
            if (b.y - BALL_R <= 4) {
              b.y = BALL_R + 4;
              b.vy = Math.abs(b.vy);
            }

            // Paddle collision
            const pLeft = paddleXRef.current - paddleWRef.current / 2;
            const pRight = paddleXRef.current + paddleWRef.current / 2;
            if (
              b.vy > 0 &&
              b.y + BALL_R >= PADDLE_Y &&
              b.y - BALL_R <= PADDLE_Y + PADDLE_H &&
              b.x >= pLeft - 4 &&
              b.x <= pRight + 4
            ) {
              const hitOffset = (b.x - paddleXRef.current) / (paddleWRef.current / 2);
              const clamped = Math.max(-0.92, Math.min(0.92, hitOffset));
              const spd = Math.min(8.6, Math.hypot(b.vx, b.vy) * 1.01);
              const angle = -Math.PI / 2 + clamped * 1.08;
              b.vx = Math.cos(angle) * spd;
              b.vy = Math.sin(angle) * spd;
              b.y = PADDLE_Y - BALL_R - 1;
              comboRef.current = 0;
              setCombo(0);
              if (soundRef.current) gameSound.brickPaddle();
            }

            // Brick collisions
            const isFire = fireTimerRef.current > 0;
            for (const br of bricksRef.current) {
              if (br.hp <= 0) continue;
              const closestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
              const closestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
              const dx = b.x - closestX;
              const dy = b.y - closestY;
              if (dx * dx + dy * dy <= BALL_R * BALL_R) {
                damageBrick(br, isFire);
                if (!isFire) {
                  if (Math.abs(dx) > Math.abs(dy)) b.vx = -b.vx;
                  else b.vy = -b.vy;
                  break;
                }
              }
            }

            if (b.y - BALL_R <= H + 12) {
              survivingBalls.push(b);
            }
          }
          ballsRef.current = survivingBalls;

          // Prune broken bricks
          bricksRef.current = bricksRef.current.filter((br) => br.hp > 0);

          // Check stage clear
          if (phaseRef.current === 'playing' && bricksRef.current.length === 0) {
            scoreRef.current += 200 + stageRef.current * 50;
            setScore(scoreRef.current);
            setBestScore((b) => Math.max(b, scoreRef.current));
            phaseRef.current = 'cleared';
            setPhase('cleared');
            setShowFireworks(true);
            if (soundRef.current) gameSound.victoryFanfare();
          }

          // Check life lost
          if (phaseRef.current === 'playing' && ballsRef.current.length === 0) {
            livesRef.current -= 1;
            setLives(livesRef.current);
            juiceRef.current.shakeTrauma = 12;
            if (livesRef.current <= 0) {
              phaseRef.current = 'gameover';
              setPhase('gameover');
              if (soundRef.current) gameSound.gameOver();
            } else {
              if (soundRef.current) gameSound.catchBad();
              spawnStuckBall();
              phaseRef.current = 'ready';
              setPhase('ready');
            }
          }

          // Power-up drops
          const pLeft = paddleXRef.current - paddleWRef.current / 2;
          const pRight = paddleXRef.current + paddleWRef.current / 2;
          for (const d of dropsRef.current) {
            d.y += d.vy;
            if (d.y >= PADDLE_Y - 10 && d.y <= PADDLE_Y + PADDLE_H + 8 && d.x >= pLeft - 8 && d.x <= pRight + 8) {
              if (soundRef.current) gameSound.brickPowerup();
              triggerBombExplosion(juiceRef.current, d.x, PADDLE_Y, 'medium', POWER_META[d.kind].color);
              triggerPraise(
                juiceRef.current,
                d.kind === 'multi'
                  ? 'MULTI-BALL x3!'
                  : d.kind === 'fire'
                  ? 'FIREBALL!'
                  : d.kind === 'laser'
                  ? 'LASER CANNON!'
                  : 'WIDE PADDLE!',
                W / 2,
                PADDLE_Y - 58,
                d.kind === 'fire' ? 'fire' : 'lightning'
              );
              if (d.kind === 'wide') wideTimerRef.current = 600;
              else if (d.kind === 'fire') fireTimerRef.current = 420;
              else if (d.kind === 'laser') laserTimerRef.current = 420;
              else if (d.kind === 'multi') {
                const extra: Ball[] = [];
                for (const b of ballsRef.current.slice(0, 3)) {
                  const spd = Math.max(5.8, Math.hypot(b.vx, b.vy));
                  extra.push(
                    { x: b.x, y: b.y, vx: spd * 0.55, vy: -Math.abs(spd * 0.82), stuck: false, trail: [] },
                    { x: b.x, y: b.y, vx: -spd * 0.55, vy: -Math.abs(spd * 0.82), stuck: false, trail: [] }
                  );
                }
                ballsRef.current.push(...extra);
              }
              d.y = H + 99;
            }
          }
          dropsRef.current = dropsRef.current.filter((d) => d.y < H + 20);

          // Sparks
          for (const s of sparksRef.current) {
            s.x += s.vx;
            s.y += s.vy;
            s.vy += 0.14;
            s.life -= 0.032;
          }
          sparksRef.current = sparksRef.current.filter((s) => s.life > 0);
          stepJuice(juiceRef.current, W, H);

          // --- DRAW ---
          ctx.save();
          applyJuiceShake(ctx, juiceRef.current, W, H);

          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#04140D');
          bg.addColorStop(0.55, '#0B2A1D');
          bg.addColorStop(1, '#061A12');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, W, H);
          drawChillAtmosphere(ctx, juiceRef.current, W, H);

          // Subtle grid lines
          ctx.strokeStyle = 'rgba(198,166,103,0.05)';
          ctx.lineWidth = 1;
          for (let gx = 40; gx < W; gx += 40) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, H);
            ctx.stroke();
          }

          // Bricks
          for (const br of bricksRef.current) {
            ctx.save();
            ctx.fillStyle = br.color;
            ctx.beginPath();
            ctx.roundRect(br.x, br.y, br.w, br.h, 5);
            ctx.fill();
            // Top highlight bevel
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(br.x + 2, br.y + 2, br.w - 4, 4);
            ctx.strokeStyle = br.accent;
            ctx.lineWidth = 1.2;
            ctx.stroke();

            if (br.isTnt) {
              ctx.fillStyle = '#FEF08A';
              ctx.font = 'bold 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('TNT', br.x + br.w / 2, br.y + br.h / 2 + 1);
            } else if (br.hp > 1) {
              ctx.fillStyle = 'rgba(255,255,255,0.92)';
              ctx.font = 'bold 11px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(br.hp), br.x + br.w / 2, br.y + br.h / 2 + 1);
            }
            ctx.restore();
          }

          // Falling power-up capsules
          for (const d of dropsRef.current) {
            const meta = POWER_META[d.kind];
            ctx.save();
            ctx.fillStyle = meta.color;
            ctx.beginPath();
            ctx.roundRect(d.x - 22, d.y - 10, 44, 20, 10);
            ctx.fill();
            ctx.fillStyle = '#05150E';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(meta.label, d.x, d.y + 1);
            ctx.restore();
          }

          // Lasers
          ctx.fillStyle = '#FEF08A';
          for (const l of lasersRef.current) {
            ctx.fillRect(l.x - 2, l.y - 10, 4, 14);
          }

          // Paddle
          const px = paddleXRef.current - paddleWRef.current / 2;
          const pg = ctx.createLinearGradient(px, PADDLE_Y, px, PADDLE_Y + PADDLE_H);
          pg.addColorStop(0, '#FDE68A');
          pg.addColorStop(0.5, '#C6A667');
          pg.addColorStop(1, '#85652B');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.roundRect(px, PADDLE_Y, paddleWRef.current, PADDLE_H, 7);
          ctx.fill();
          if (laserTimerRef.current > 0) {
            ctx.fillStyle = '#FACC15';
            ctx.fillRect(px + 5, PADDLE_Y - 5, 5, 6);
            ctx.fillRect(px + paddleWRef.current - 10, PADDLE_Y - 5, 5, 6);
          }

          // Balls
          const isFire = fireTimerRef.current > 0;
          for (const b of ballsRef.current) {
            b.trail.forEach((pt, idx) => {
              ctx.save();
              ctx.globalAlpha = ((idx + 1) / b.trail.length) * 0.4;
              ctx.fillStyle = isFire ? '#FB923C' : '#FDE68A';
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, BALL_R * ((idx + 2) / (b.trail.length + 2)), 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
            ctx.fillStyle = isFire ? '#F97316' : '#FEF9C3';
            ctx.beginPath();
            ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = isFire ? '#FEF08A' : '#C6A667';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Sparks
          for (const s of sparksRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, s.life);
            ctx.fillStyle = s.color;
            ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
            ctx.restore();
          }

          // Ready prompt
          if (phaseRef.current === 'ready') {
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(isVi ? 'CHẠM HOẶC SPACE ĐỂ PHÓNG BI' : 'TAP OR PRESS SPACE TO LAUNCH', W / 2, H - 82);
          }

          drawJuiceOverlay(ctx, juiceRef.current, W, H);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [damageBrick, isVi, spawnStuckBall]);

  const movePaddleToClient = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const half = paddleWRef.current / 2;
    paddleXRef.current = Math.max(half + 6, Math.min(W - half - 6, x));
  };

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

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/30 overflow-hidden shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#05160E] border-b border-white/10">
        <div className="flex items-center gap-4 text-xs sm:text-sm font-mono tabular-nums">
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Màn' : 'Stage'}</span>
            <span className="font-bold">{stage}</span>
          </div>
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Điểm' : 'Score'}</span>
            <span className="font-bold text-[#FEF08A]">{score}</span>
          </div>
          <div className="flex items-center gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <Heart
                key={i}
                className={`w-3.5 h-3.5 ${i < lives ? 'text-rose-500 fill-rose-500' : 'text-white/20'}`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeBuffs.length > 0 && (
            <span className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" />
              {activeBuffs.join(' · ')}
            </span>
          )}
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              lofiOn ? 'bg-[#C6A667] text-[#071E14]' : 'bg-white/10 hover:bg-white/15 text-white/80'
            }`}
            aria-label="Toggle Chill Lo-Fi"
          >
            <Music className="w-3.5 h-3.5" />
            Chill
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
            onClick={() => initStage(1, true)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="relative flex justify-center bg-[#04140D] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={(e) => movePaddleToClient(e.clientX)}
          onPointerDown={(e) => {
            movePaddleToClient(e.clientX);
            launchStuckBalls();
          }}
          className="w-full max-w-[460px] aspect-[460/540] rounded-xl border border-[#C6A667]/25 cursor-ew-resize touch-none select-none"
        />

        {(phase === 'cleared' || phase === 'gameover') && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#092318] border border-[#C6A667]/40 p-5 text-center shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#C6A667]/20 text-[#FDE68A] flex items-center justify-center">
                {phase === 'cleared' ? <Trophy className="w-6 h-6" /> : <Flame className="w-6 h-6" />}
              </div>
              <h3 className="text-xl font-bold text-white">
                {phase === 'cleared'
                  ? isVi
                    ? `Phá Sạch Màn ${stage}!`
                    : `Stage ${stage} Smashed!`
                  : isVi
                  ? 'Hết Mạng Rồi!'
                  : 'Game Over!'}
              </h3>
              <p className="mt-1 text-sm text-white/70 font-mono tabular-nums">
                {isVi ? 'Điểm:' : 'Score:'} <span className="text-[#FEF08A] font-bold">{score}</span> ·{' '}
                {isVi ? `Mốc quà: ${minScoreToWin}` : `Goal: ${minScoreToWin}`}
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {phase === 'cleared' && (
                  <button
                    type="button"
                    onClick={() => initStage(stage + 1, false)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#071E14] font-bold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    {isVi ? `Màn Tiếp Theo (${stage + 1})` : `Next Stage (${stage + 1})`}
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
                  onClick={() => initStage(1, true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm"
                >
                  {isVi ? 'Chơi Lại' : 'Play Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-[#05160E] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
        <span>
          {isVi
            ? `Kéo thanh đỡ hứng vật phẩm x3 · FIRE · LASER · WIDE${combo > 2 ? ` · Combo x${combo}` : ''}`
            : `Slide paddle to catch x3 · FIRE · LASER · WIDE power-ups${combo > 2 ? ` · Combo x${combo}` : ''}`}
        </span>
        {canWin && !claimed && phase === 'playing' && (
          <button
            type="button"
            disabled={claiming}
            onClick={() => handleClaim(remainingFreeToday <= 0)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#071E14] font-bold hover:bg-[#d4b679]"
          >
            <Gift className="w-3.5 h-3.5" />
            {isVi ? 'Đủ điểm · Nhận Quà!' : 'Goal Met · Claim!'}
          </button>
        )}
      </div>
    </div>
  );
};
