import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crown,
  Gift,
  Music,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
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

interface RoarSlitherBeanGameProps {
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

const VIEW_W = 460;
const VIEW_H = 500;
const WORLD_R = 640;

interface Vec2 {
  x: number;
  y: number;
}

interface Pellet {
  x: number;
  y: number;
  val: number;
  r: number;
  color: string;
  pulse: number;
}

interface Snake {
  id: string;
  name: string;
  isPlayer: boolean;
  x: number;
  y: number;
  angle: number;
  targetAngle: number;
  speed: number;
  boosting: boolean;
  length: number;
  radius: number;
  color: string;
  stripe: string;
  segments: Vec2[];
  aiTimer: number;
  alive: boolean;
}

const BOT_PRESETS = [
  { name: 'Robusta', color: '#DC2626', stripe: '#FCA5A5' },
  { name: 'Arabica', color: '#10B981', stripe: '#A7F3D0' },
  { name: 'Culi', color: '#F59E0B', stripe: '#FDE68A' },
  { name: 'ColdBrew', color: '#0EA5E9', stripe: '#BAE6FD' },
  { name: 'Panther', color: '#9333EA', stripe: '#E9D5FF' },
  { name: 'Espresso', color: '#F97316', stripe: '#FFEDD5' },
  { name: 'Highland', color: '#EC4899', stripe: '#FBCFE8' },
];

interface SlitherStageSpec {
  stage: number;
  targetScore: number;
  botCount: number;
  botSpeed: number;
  botBoostChance: number;
  botStartLen: number;
  noteVi: string;
  noteEn: string;
}

function getSlitherStageSpec(stage: number): SlitherStageSpec {
  const s = Math.max(1, stage);
  const botCount = Math.min(10, 4 + Math.floor(s * 0.85));
  const botSpeed = Math.min(4.2, 2.45 + (s - 1) * 0.16);
  return {
    stage: s,
    targetScore: 140 + (s - 1) * 110,
    botCount,
    botSpeed,
    botBoostChance: Math.min(0.45, 0.1 + (s - 1) * 0.04),
    botStartLen: 14 + Math.min(30, (s - 1) * 3),
    noteVi: `${botCount} rắn địch · Tốc độ ${(botSpeed / 2.45).toFixed(1)}x`,
    noteEn: `${botCount} rivals · ${(botSpeed / 2.45).toFixed(1)}x speed`,
  };
}

const PELLET_COLORS = ['#FEF08A', '#34D399', '#FB923C', '#38BDF8', '#F472B6', '#C6A667'];

function randomInArena(margin = 80): Vec2 {
  const a = Math.random() * Math.PI * 2;
  const dist = Math.sqrt(Math.random()) * (WORLD_R - margin);
  return { x: Math.cos(a) * dist, y: Math.sin(a) * dist };
}

function createSnake(
  id: string,
  name: string,
  isPlayer: boolean,
  x: number,
  y: number,
  color: string,
  stripe: string,
  startLen = 18
): Snake {
  const angle = Math.random() * Math.PI * 2;
  const segments: Vec2[] = [];
  for (let i = 0; i < startLen; i++) {
    segments.push({ x: x - Math.cos(angle) * i * 6, y: y - Math.sin(angle) * i * 6 });
  }
  return {
    id,
    name,
    isPlayer,
    x,
    y,
    angle,
    targetAngle: angle,
    speed: 2.8,
    boosting: false,
    length: startLen,
    radius: 10.5,
    color,
    stripe,
    segments,
    aiTimer: 0,
    alive: true,
  };
}

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export const RoarSlitherBeanGame: React.FC<RoarSlitherBeanGameProps> = ({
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
  const juiceRef = useRef(createJuiceState(VIEW_W, VIEW_H, 24));
  const snakesRef = useRef<Snake[]>([]);
  const pelletsRef = useRef<Pellet[]>([]);
  const pointerAngleRef = useRef<number | null>(null);
  const boostHeldRef = useRef<boolean>(false);
  const keysRef = useRef<{ up: boolean; down: boolean; left: boolean; right: boolean }>({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  const initStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState<number>(initStage);
  const [maxStage, setMaxStage] = useState<number>(Math.max(initStage, Number(savedProgress?.max_level || 1)));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [score, setScore] = useState<number>(0);
  const [stageScore, setStageScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [kills, setKills] = useState<number>(0);
  const [leaderboard, setLeaderboard] = useState<Array<{ name: string; pts: number; isPlayer: boolean }>>([]);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [lofiOn, setLofiOn] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef<number>(initStage);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const scoreRef = useRef<number>(0);
  const stageScoreRef = useRef<number>(0);
  const killsRef = useRef<number>(0);
  const soundRef = useRef<boolean>(true);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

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
      stateJson: { bestScore: resolvedBest, stage, maxStage: resolvedMax },
    });
  }, [bestScore, score, stage, maxStage]);

  const seedPellets = useCallback((count: number) => {
    for (let i = 0; i < count; i++) {
      const p = randomInArena(45);
      const big = Math.random() < 0.14;
      pelletsRef.current.push({
        x: p.x,
        y: p.y,
        val: big ? 12 : 4,
        r: big ? 7.5 : 4.5,
        color: PELLET_COLORS[Math.floor(Math.random() * PELLET_COLORS.length)],
        pulse: Math.random() * Math.PI * 2,
      });
    }
  }, []);

  const startStageMatch = useCallback(
    (targetStage: number, keepTotalScore = false) => {
      const s = Math.max(1, targetStage);
      stageRef.current = s;
      setStage(s);
      const spec = getSlitherStageSpec(s);
      pelletsRef.current = [];
      seedPellets(115);
      const player = createSnake('player', isVi ? 'Bạn (ROAR)' : 'You (ROAR)', true, 0, 0, '#C6A667', '#FEF08A', 20);
      const bots = Array.from({ length: spec.botCount }, (_, idx) => {
        const b = BOT_PRESETS[idx % BOT_PRESETS.length];
        const ang = (Math.PI * 2 * idx) / spec.botCount + 0.4;
        const dist = 250 + Math.random() * 200;
        return createSnake(
          `bot-${idx}`,
          idx >= BOT_PRESETS.length ? `${b.name} ${idx + 1}` : b.name,
          false,
          Math.cos(ang) * dist,
          Math.sin(ang) * dist,
          b.color,
          b.stripe,
          spec.botStartLen + (idx % 4) * 3
        );
      });
      snakesRef.current = [player, ...bots];
      if (!keepTotalScore) {
        scoreRef.current = 0;
        killsRef.current = 0;
        setScore(0);
        setKills(0);
        setClaimed(false);
      }
      stageScoreRef.current = 0;
      setStageScore(0);
      setShowFireworks(false);
      phaseRef.current = 'playing';
      setPhase('playing');
    },
    [isVi, seedPellets]
  );

  const startMatch = useCallback(() => {
    startStageMatch(stageRef.current, false);
  }, [startStageMatch]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = true;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.code === 'Space') {
        e.preventDefault();
        boostHeldRef.current = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.code === 'Space') boostHeldRef.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let tickNum = 0;

    const killSnake = (victim: Snake, killerIsPlayer: boolean) => {
      victim.alive = false;
      // Drop luscious golden feast pellets along its body!
      for (let i = 0; i < victim.segments.length; i += 2) {
        const seg = victim.segments[i];
        pelletsRef.current.push({
          x: seg.x + (Math.random() - 0.5) * 14,
          y: seg.y + (Math.random() - 0.5) * 14,
          val: 16,
          r: 8.5,
          color: '#FEF08A',
          pulse: Math.random() * Math.PI * 2,
        });
      }
      const activePlayer = snakesRef.current.find((s) => s.isPlayer);
      const camRefX = activePlayer ? activePlayer.x : 0;
      const camRefY = activePlayer ? activePlayer.y : 0;
      const sx = Math.max(24, Math.min(VIEW_W - 24, victim.x - camRefX + VIEW_W / 2));
      const sy = Math.max(24, Math.min(VIEW_H - 24, victim.y - camRefY + VIEW_H / 2));

      if (victim.isPlayer) {
        triggerBombExplosion(juiceRef.current, VIEW_W / 2, VIEW_H / 2, 'mega', '#EF4444');
        phaseRef.current = 'gameover';
        setPhase('gameover');
        if (soundRef.current) {
          gameSound.megaBombBlast();
          gameSound.gameOver();
        }
      } else {
        if (killerIsPlayer) {
          killsRef.current += 1;
          setKills(killsRef.current);
          scoreRef.current += 60;
          stageScoreRef.current += 60;
          setScore(scoreRef.current);
          setStageScore(stageScoreRef.current);
          setBestScore((b) => Math.max(b, scoreRef.current));
          triggerBombExplosion(juiceRef.current, sx, sy, 'mega', '#FEF08A');
          triggerLightning(juiceRef.current, sx, 12, sx, sy, '#FEF08A', true);
          triggerPraise(
            juiceRef.current,
            isVi ? 'HẠ GỤC ĐỈNH CAO!' : 'RIVAL ELIMINATED!',
            VIEW_W / 2,
            128,
            'fire',
            '+60 PTS'
          );
          if (soundRef.current) {
            gameSound.megaBombBlast();
            gameSound.lightningStrike();
            gameSound.praiseChime(killsRef.current);
          }
          const stSpec = getSlitherStageSpec(stageRef.current);
          if (stageScoreRef.current >= stSpec.targetScore && phaseRef.current === 'playing') {
            const bonus = stageRef.current * 80;
            scoreRef.current += bonus;
            setScore(scoreRef.current);
            setBestScore((b) => Math.max(b, scoreRef.current));
            setMaxStage((m) => Math.max(m, stageRef.current + 1));
            phaseRef.current = 'stageclear';
            setPhase('stageclear');
            setShowFireworks(true);
            if (soundRef.current) gameSound.victoryFanfare();
          }
        }
        // Respawn rival bot on the rim so arena stays lively
        const pos = randomInArena(140);
        const preset = BOT_PRESETS[Math.floor(Math.random() * BOT_PRESETS.length)];
        const stSpec = getSlitherStageSpec(stageRef.current);
        snakesRef.current.push(
          createSnake(`bot-${Date.now()}-${Math.random()}`, preset.name, false, pos.x, pos.y, preset.color, preset.stripe, stSpec.botStartLen)
        );
      }
    };

    const loop = () => {
      tickNum += 1;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const snakes = snakesRef.current;
          const player = snakes.find((s) => s.isPlayer);

          if (phaseRef.current === 'playing' && player && player.alive) {
            // Keyboard directional override
            const kx = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
            const ky = (keysRef.current.down ? 1 : 0) - (keysRef.current.up ? 1 : 0);
            if (kx !== 0 || ky !== 0) {
              player.targetAngle = Math.atan2(ky, kx);
            } else if (pointerAngleRef.current !== null) {
              player.targetAngle = pointerAngleRef.current;
            }
            player.boosting = boostHeldRef.current && player.length > 14;

            // Update all snakes
            for (const s of snakes) {
              if (!s.alive) continue;

              if (!s.isPlayer) {
                s.aiTimer -= 1;
                const distFromCenter = Math.hypot(s.x, s.y);
                if (distFromCenter > WORLD_R - 110) {
                  s.targetAngle = Math.atan2(-s.y, -s.x);
                  s.boosting = false;
                } else if (s.aiTimer <= 0) {
                  s.aiTimer = 18 + Math.floor(Math.random() * 28);
                  // Seek nearest big pellet
                  let nearest: Pellet | null = null;
                  let bestD = 260;
                  for (const pel of pelletsRef.current) {
                    const d = Math.hypot(pel.x - s.x, pel.y - s.y) - pel.val * 5;
                    if (d < bestD) {
                      bestD = d;
                      nearest = pel;
                    }
                  }
                  if (nearest) {
                    s.targetAngle = Math.atan2(nearest.y - s.y, nearest.x - s.x);
                  } else {
                    s.targetAngle = s.angle + (Math.random() - 0.5) * 1.4;
                  }
                  s.boosting = Math.random() < getSlitherStageSpec(stageRef.current).botBoostChance && s.length > 20;
                }
              }

              // Smooth steering
              const diff = angleDiff(s.angle, s.targetAngle);
              s.angle += Math.max(-0.11, Math.min(0.11, diff * 0.22));
              const specSpd = getSlitherStageSpec(stageRef.current).botSpeed;
              s.speed = s.isPlayer ? (s.boosting ? 4.85 : 2.85) : (s.boosting ? specSpd + 1.85 : specSpd);
              s.x += Math.cos(s.angle) * s.speed;
              s.y += Math.sin(s.angle) * s.speed;

              if (s.boosting && tickNum % 14 === 0 && s.length > 14) {
                s.length -= 0.5;
                const tail = s.segments[s.segments.length - 1];
                if (tail) {
                  pelletsRef.current.push({
                    x: tail.x,
                    y: tail.y,
                    val: 3,
                    r: 4,
                    color: s.stripe,
                    pulse: 0,
                  });
                }
                if (s.isPlayer && soundRef.current) gameSound.slitherBoost();
              }

              // Follow chain segments cleanly
              s.segments.unshift({ x: s.x, y: s.y });
              const targetCount = Math.max(12, Math.floor(s.length));
              while (s.segments.length > targetCount) {
                s.segments.pop();
              }
              s.radius = Math.min(18, 9.5 + Math.sqrt(s.length) * 0.55);

              // Arena boundary death
              if (Math.hypot(s.x, s.y) >= WORLD_R - s.radius) {
                killSnake(s, false);
                continue;
              }

              // Eat pellets
              for (const pel of pelletsRef.current) {
                if (pel.val <= 0) continue;
                const d = Math.hypot(pel.x - s.x, pel.y - s.y);
                if (d < s.radius + pel.r + 12) {
                  // Magnet pull
                  pel.x += (s.x - pel.x) * 0.35;
                  pel.y += (s.y - pel.y) * 0.35;
                }
                if (d < s.radius + pel.r + 3) {
                  s.length += pel.val * 0.24;
                  if (s.isPlayer) {
                    const prev = scoreRef.current;
                    scoreRef.current += pel.val;
                    stageScoreRef.current += pel.val;
                    setScore(scoreRef.current);
                    setStageScore(stageScoreRef.current);
                    setBestScore((b) => Math.max(b, scoreRef.current));
                    if (soundRef.current) gameSound.slitherEat(pel.val >= 12);
                    if (pel.val >= 12) {
                      juiceRef.current.shakeTrauma = Math.min(12, juiceRef.current.shakeTrauma + 2.2);
                    }
                    const stSpec = getSlitherStageSpec(stageRef.current);
                    if (stageScoreRef.current >= stSpec.targetScore && phaseRef.current === 'playing') {
                      const bonus = stageRef.current * 80;
                      scoreRef.current += bonus;
                      setScore(scoreRef.current);
                      setBestScore((b) => Math.max(b, scoreRef.current));
                      setMaxStage((m) => Math.max(m, stageRef.current + 1));
                      phaseRef.current = 'stageclear';
                      setPhase('stageclear');
                      setShowFireworks(true);
                      if (soundRef.current) gameSound.victoryFanfare();
                    } else if (Math.floor(scoreRef.current / 100) > Math.floor(prev / 100)) {
                      const tier = Math.min(5, Math.floor(scoreRef.current / 100));
                      const pr = getPraiseByTier(tier, isVi);
                      triggerLightning(juiceRef.current, VIEW_W / 2, 12, VIEW_W / 2, VIEW_H / 2, '#7DD3FC', true);
                      triggerPraise(juiceRef.current, pr.text, VIEW_W / 2, 124, pr.tone, `${scoreRef.current} PTS`);
                      if (soundRef.current) {
                        gameSound.lightningStrike();
                        gameSound.praiseChime(tier);
                      }
                    }
                    if (prev < minScoreToWin && scoreRef.current >= minScoreToWin) {
                      setShowFireworks(true);
                      window.setTimeout(() => setShowFireworks(false), 2600);
                    }
                  }
                  pel.val = 0;
                }
              }
            }

            // Head-to-body collisions between snakes
            for (const attacker of snakes) {
              if (!attacker.alive) continue;
              for (const other of snakes) {
                if (!other.alive || other.id === attacker.id) continue;
                for (let i = 3; i < other.segments.length; i += 2) {
                  const seg = other.segments[i];
                  if (Math.hypot(attacker.x - seg.x, attacker.y - seg.y) < attacker.radius + other.radius - 4) {
                    killSnake(attacker, other.isPlayer);
                    break;
                  }
                }
                if (!attacker.alive) break;
              }
            }

            snakesRef.current = snakesRef.current.filter((s) => s.alive);
            pelletsRef.current = pelletsRef.current.filter((p) => p.val > 0);
            if (pelletsRef.current.length < 95) {
              seedPellets(10);
            }

            if (tickNum % 20 === 0) {
              const sorted = [...snakesRef.current]
                .sort((a, b) => b.length - a.length)
                .slice(0, 4)
                .map((s) => ({
                  name: s.name,
                  pts: s.isPlayer ? scoreRef.current : Math.round(s.length * 10),
                  isPlayer: s.isPlayer,
                }));
              setLeaderboard(sorted);
            }
          }

          stepJuice(juiceRef.current, VIEW_W, VIEW_H);

          // --- RENDER ---
          ctx.save();
          applyJuiceShake(ctx, juiceRef.current, VIEW_W, VIEW_H);

          ctx.fillStyle = '#04140D';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
          drawChillAtmosphere(ctx, juiceRef.current, VIEW_W, VIEW_H);

          const camX = player ? player.x : 0;
          const camY = player ? player.y : 0;

          ctx.save();
          ctx.translate(VIEW_W / 2 - camX, VIEW_H / 2 - camY);

          // Hex/grid background
          ctx.strokeStyle = 'rgba(198,166,103,0.08)';
          ctx.lineWidth = 1;
          const step = 48;
          const startX = Math.floor((camX - VIEW_W / 2) / step) * step;
          const startY = Math.floor((camY - VIEW_H / 2) / step) * step;
          for (let gx = startX; gx < camX + VIEW_W / 2 + step; gx += step) {
            ctx.beginPath();
            ctx.moveTo(gx, camY - VIEW_H / 2);
            ctx.lineTo(gx, camY + VIEW_H / 2);
            ctx.stroke();
          }
          for (let gy = startY; gy < camY + VIEW_H / 2 + step; gy += step) {
            ctx.beginPath();
            ctx.moveTo(camX - VIEW_W / 2, gy);
            ctx.lineTo(camX + VIEW_W / 2, gy);
            ctx.stroke();
          }

          // Arena glowing crimson-gold perimeter ring
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(0, 0, WORLD_R, 0, Math.PI * 2);
          ctx.stroke();

          // Pellets
          for (const pel of pelletsRef.current) {
            if (Math.abs(pel.x - camX) > VIEW_W * 0.65 || Math.abs(pel.y - camY) > VIEW_H * 0.65) continue;
            const rr = pel.r + Math.sin(tickNum * 0.1 + pel.pulse) * 1.1;
            ctx.fillStyle = pel.color;
            ctx.beginPath();
            ctx.arc(pel.x, pel.y, Math.max(2, rr), 0, Math.PI * 2);
            ctx.fill();
          }

          // Snakes (draw tail-to-head so head overlaps cleanly)
          for (const s of snakesRef.current) {
            for (let i = s.segments.length - 1; i >= 0; i--) {
              const seg = s.segments[i];
              const taper = i > s.segments.length - 5 ? 0.65 + ((s.segments.length - i) / 5) * 0.35 : 1;
              ctx.fillStyle = i % 3 === 0 ? s.stripe : s.color;
              ctx.beginPath();
              ctx.arc(seg.x, seg.y, s.radius * taper, 0, Math.PI * 2);
              ctx.fill();
            }
            // Eyes on head
            const ex = Math.cos(s.angle) * (s.radius * 0.45);
            const ey = Math.sin(s.angle) * (s.radius * 0.45);
            const perpX = -Math.sin(s.angle) * (s.radius * 0.42);
            const perpY = Math.cos(s.angle) * (s.radius * 0.42);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(s.x + ex + perpX, s.y + ey + perpY, 3.4, 0, Math.PI * 2);
            ctx.arc(s.x + ex - perpX, s.y + ey - perpY, 3.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#071E14';
            ctx.beginPath();
            ctx.arc(s.x + ex * 1.25 + perpX, s.y + ey * 1.25 + perpY, 1.7, 0, Math.PI * 2);
            ctx.arc(s.x + ex * 1.25 - perpX, s.y + ey * 1.25 - perpY, 1.7, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();

          // Mini-radar in bottom-right
          const radR = 34;
          const radX = VIEW_W - radR - 14;
          const radY = VIEW_H - radR - 14;
          ctx.fillStyle = 'rgba(4, 20, 13, 0.78)';
          ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(radX, radY, radR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          for (const s of snakesRef.current) {
            const mx = radX + (s.x / WORLD_R) * (radR - 4);
            const my = radY + (s.y / WORLD_R) * (radR - 4);
            ctx.fillStyle = s.isPlayer ? '#FEF08A' : s.color;
            ctx.beginPath();
            ctx.arc(mx, my, s.isPlayer ? 3.2 : 2.1, 0, Math.PI * 2);
            ctx.fill();
          }

          drawJuiceOverlay(ctx, juiceRef.current, VIEW_W, VIEW_H);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isVi, minScoreToWin, seedPellets]);

  const updatePointerDir = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    pointerAngleRef.current = Math.atan2(clientY - cy, clientX - cx);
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
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Điểm' : 'Score'}</span>
            <span className="font-bold text-[#FEF08A]">{score}</span>
          </div>
          <div>
            <span className="text-white/50 mr-1.5">{isVi ? 'Hạ gục' : 'KOs'}</span>
            <span className="font-bold text-emerald-300">{kills}</span>
          </div>
          <div>
            <span className="text-white/50 mr-1.5">{isVi ? 'Kỷ lục' : 'Best'}</span>
            <span className="font-semibold">{bestScore}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              boostHeldRef.current = true;
            }}
            onPointerUp={() => {
              boostHeldRef.current = false;
            }}
            onPointerLeave={() => {
              boostHeldRef.current = false;
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-bold select-none"
          >
            <Zap className="w-3.5 h-3.5" />
            {isVi ? 'Tăng Tốc' : 'Boost'}
          </button>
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
            onClick={startMatch}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-3 pt-3 bg-[#04140D]">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={stageScore}
          progressTarget={getSlitherStageSpec(stage).targetScore}
          unitLabel={isVi ? 'đ' : 'pts'}
          challengeNote={isVi ? getSlitherStageSpec(stage).noteVi : getSlitherStageSpec(stage).noteEn}
          isVi={isVi}
          disabledSwitch={phase === 'playing'}
          onSelectStage={(nextS) => startStageMatch(nextS, false)}
        />
      </div>

      <div className="relative flex justify-center bg-[#04140D] px-2 pb-3 sm:px-3">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onPointerMove={(e) => updatePointerDir(e.clientX, e.clientY)}
          onPointerDown={(e) => {
            updatePointerDir(e.clientX, e.clientY);
            if (phaseRef.current === 'playing') boostHeldRef.current = true;
          }}
          onPointerUp={() => {
            boostHeldRef.current = false;
          }}
          onPointerLeave={() => {
            boostHeldRef.current = false;
          }}
          className="w-full max-w-[460px] aspect-[460/500] rounded-xl border border-[#C6A667]/25 cursor-crosshair touch-none select-none"
        />

        {/* Compact Top-4 Arena Leaderboard */}
        {phase === 'playing' && leaderboard.length > 0 && (
          <div className="pointer-events-none absolute top-5 left-5 bg-black/55 backdrop-blur-xs rounded-lg px-2.5 py-2 border border-white/10 text-[11px] font-mono tabular-nums space-y-0.5">
            <div className="text-[#C6A667] font-bold flex items-center gap-1 mb-1">
              <Crown className="w-3 h-3" />
              {isVi ? 'Đấu Trường' : 'Arena Top'}
            </div>
            {leaderboard.map((row, i) => (
              <div
                key={`${row.name}-${i}`}
                className={`flex items-center justify-between gap-3 ${row.isPlayer ? 'text-[#FEF08A] font-bold' : 'text-white/75'}`}
              >
                <span>
                  {i + 1}. {row.name}
                </span>
                <span>{row.pts}</span>
              </div>
            ))}
          </div>
        )}

        {phase === 'stageclear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={kills >= 2 ? 3 : 2}
            bonusText={`+${stage * 80} pts`}
            nextPreview={
              isVi
                ? getSlitherStageSpec(stage + 1).noteVi
                : getSlitherStageSpec(stage + 1).noteEn
            }
            isVi={isVi}
            onNextStage={() => startStageMatch(stage + 1, true)}
            onReplayStage={() => startStageMatch(stage, false)}
          />
        )}

        {(phase === 'ready' || phase === 'gameover') && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#092318] border border-[#C6A667]/40 p-5 text-center shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#C6A667]/20 text-[#FDE68A] flex items-center justify-center">
                <Crown className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white">
                {phase === 'ready'
                  ? 'ROAR Slither Bean'
                  : isVi
                  ? 'Kết Thúc Trận Đấu!'
                  : 'Match Over!'}
              </h3>
              <p className="mt-1 text-sm text-white/75">
                {phase === 'ready'
                  ? isVi
                    ? 'Di chuột hoặc chạm để lượn 360° ăn hạt cà phê, cắt đầu đối thủ để hốt kho hạt vàng!'
                    : 'Steer 360° to eat coffee beans and cut off rival snakes for giant golden feasts!'
                  : `${isVi ? 'Điểm:' : 'Score:'} ${score} · ${isVi ? 'Hạ gục:' : 'KOs:'} ${kills} (${isVi ? 'Mốc quà' : 'Goal'}: ${minScoreToWin})`}
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {phase === 'gameover' && canWin && !claimed && (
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
                  onClick={startMatch}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#071E14] font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  {phase === 'ready'
                    ? isVi
                      ? 'Vào Đấu Trường'
                      : 'Enter Arena'
                    : isVi
                    ? 'Đấu Lại Ngay'
                    : 'Play Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-[#05160E] border-t border-white/10 text-xs text-white/70 flex flex-wrap items-center justify-between gap-2">
        <span>
          {isVi
            ? 'Rê chuột / tay để đổi hướng · Giữ chuột hoặc Space để Tăng Tốc cắt đầu rắn địch'
            : 'Move pointer to steer · Hold click or Space to Boost and cut off rivals'}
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
