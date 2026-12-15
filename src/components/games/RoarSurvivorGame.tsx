import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Heart,
  Music,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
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

interface RoarSurvivorGameProps {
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
const H = 520;

interface Enemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  r: number;
  kind: 'bean' | 'slime' | 'wasp' | 'boss';
  hitFlash: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  pierce: number;
  color: string;
}

interface XpGem {
  x: number;
  y: number;
  val: number;
  color: string;
  heal?: boolean;
}

interface UpgradeOption {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  accent: string;
  icon: string;
}

const UPGRADE_POOL: UpgradeOption[] = [
  {
    id: 'multishot',
    titleVi: 'Đạn Espresso +1 Tia',
    titleEn: '+1 Espresso Bolt',
    descVi: 'Bắn thêm tia năng lượng tầm xa tự động ngắm quái gần nhất',
    descEn: 'Fire an extra auto-aiming espresso plasma bolt per volley',
    accent: 'from-amber-400 to-orange-500',
    icon: '🔥',
  },
  {
    id: 'orbit',
    titleVi: 'Khiên Phin Xoay +1',
    titleEn: '+1 Orbiting Phin Blade',
    descVi: 'Triệu hồi thêm Phin Vàng xoay quanh người chém tan quái áp sát',
    descEn: 'Summon an orbiting Golden Phin blade slicing nearby foes',
    accent: 'from-emerald-400 to-teal-500',
    icon: '🛡️',
  },
  {
    id: 'lightning',
    titleVi: 'Sấm Chớp Cao Nguyên',
    titleEn: 'Highland Chain Lightning',
    descVi: 'Giật sét lan truyền cực mạnh vào đám đông mỗi 1.8 giây',
    descEn: 'Call forked lightning arcs zapping enemy clusters every 1.8s',
    accent: 'from-sky-400 to-indigo-500',
    icon: '⚡',
  },
  {
    id: 'firerate',
    titleVi: 'Tốc Bắn & Sát Thương',
    titleEn: 'Rapid Roast Power',
    descVi: '+25% tốc độ bắn & +30% sát thương toàn vũ khí',
    descEn: '+25% fire rate & +30% damage across all weapons',
    accent: 'from-rose-400 to-amber-500',
    icon: '💥',
  },
  {
    id: 'magnet',
    titleVi: 'Nam Châm + Hồi 40% Máu',
    titleEn: 'Magnet Surge + 40% Heal',
    descVi: 'Hút ngọc XP siêu xa, tăng tốc chạy & hồi 40% sinh lực ngay',
    descEn: 'Massive XP pull range, speed boost & instant 40% HP heal',
    accent: 'from-lime-400 to-emerald-500',
    icon: '🧲',
  },
];

export const RoarSurvivorGame: React.FC<RoarSurvivorGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 340;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 26));

  const [stage, setStage] = useState(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [hp, setHp] = useState(100);
  const [heroLevel, setHeroLevel] = useState(1);
  const [kills, setKills] = useState(0);
  const [stageGoalKills, setStageGoalKills] = useState(28);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'levelup' | 'stageclear' | 'gameover'>('ready');
  const [upgradeChoices, setUpgradeChoices] = useState<UpgradeOption[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stageRef = useRef(stage);
  const scoreRef = useRef(0);
  const killsRef = useRef(0);
  const goalKillsRef = useRef(28);
  const phaseRef = useRef<'ready' | 'playing' | 'levelup' | 'stageclear' | 'gameover'>('ready');
  const soundRef = useRef(true);

  const playerRef = useRef({
    x: W / 2,
    y: H / 2,
    hp: 100,
    maxHp: 100,
    xp: 0,
    xpNeed: 35,
    level: 1,
    speed: 3.1,
    invuln: 0,
    facing: 0,
    // Roguelite build stats
    multiShot: 1,
    orbitCount: 1,
    orbitAngle: 0,
    lightningLevel: 0,
    fireCooldown: 24,
    damage: 22,
    magnetRadius: 68,
  });

  const enemiesRef = useRef<Enemy[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const gemsRef = useRef<XpGem[]>([]);
  const enemyIdRef = useRef(1);
  const bossSpawnedRef = useRef(false);
  const timersRef = useRef({ fire: 0, spawn: 0, lightning: 60, frame: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const joyRef = useRef<{ active: boolean; ox: number; oy: number; cx: number; cy: number }>({
    active: false,
    ox: 0,
    oy: 0,
    cx: 0,
    cy: 0,
  });

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'survivor') {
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
    if (soundRef.current && gameSound.getActiveBgmTrack() !== 'survivor') {
      const ok = gameSound.startGameBgm('survivor');
      if (ok) setBgmOn(true);
    }
  }, []);

  const setupStage = useCallback((stageNum: number, resetRun = false, autoStart = true) => {
    stageRef.current = stageNum;
    setStage(stageNum);
    setMaxStage((m) => Math.max(m, stageNum));
    const goal = 24 + stageNum * 7;
    goalKillsRef.current = goal;
    setStageGoalKills(goal);
    killsRef.current = 0;
    setKills(0);
    bossSpawnedRef.current = false;
    enemiesRef.current = [];
    bulletsRef.current = [];
    gemsRef.current = [];
    timersRef.current = { fire: 0, spawn: 20, lightning: 80, frame: 0 };

    if (resetRun) {
      scoreRef.current = 0;
      setScore(0);
      setClaimed(false);
      playerRef.current = {
        x: W / 2,
        y: H / 2,
        hp: 100,
        maxHp: 100,
        xp: 0,
        xpNeed: 32,
        level: 1,
        speed: 3.15,
        invuln: 0,
        facing: 0,
        multiShot: 1,
        orbitCount: 1,
        orbitAngle: 0,
        lightningLevel: 0,
        fireCooldown: 24,
        damage: 24,
        magnetRadius: 72,
      };
      setHeroLevel(1);
      setHp(100);
    } else {
      // Carry forward upgrades into next stage and restore 45% HP!
      const p = playerRef.current;
      p.x = W / 2;
      p.y = H / 2;
      p.hp = Math.min(p.maxHp, p.hp + 45);
      p.invuln = 45;
      setHp(Math.round(p.hp));
    }

    const nextP = autoStart ? 'playing' : 'ready';
    phaseRef.current = nextP;
    setPhase(nextP);
  }, []);

  useEffect(() => {
    setupStage(Math.max(1, savedProgress?.current_level || 1), true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyUpgrade = (id: string) => {
    const p = playerRef.current;
    if (id === 'multishot') p.multiShot = Math.min(6, p.multiShot + 1);
    else if (id === 'orbit') p.orbitCount = Math.min(6, p.orbitCount + 1);
    else if (id === 'lightning') p.lightningLevel = Math.min(5, p.lightningLevel + 1);
    else if (id === 'firerate') {
      p.fireCooldown = Math.max(9, Math.round(p.fireCooldown * 0.8));
      p.damage = Math.round(p.damage * 1.28);
    } else if (id === 'magnet') {
      p.magnetRadius = Math.min(200, p.magnetRadius + 42);
      p.speed = Math.min(4.6, p.speed + 0.35);
      p.hp = Math.min(p.maxHp, p.hp + 40);
      setHp(Math.round(p.hp));
    }
    triggerBombExplosion(juiceRef.current, p.x, p.y, 'medium', '#34D399');
    if (soundRef.current) gameSound.praiseChime(3);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const killEnemy = (e: Enemy) => {
      const juice = juiceRef.current;
      const isBoss = e.kind === 'boss';
      const pts = isBoss ? 250 + stageRef.current * 60 : e.kind === 'wasp' ? 28 : e.kind === 'slime' ? 22 : 16;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setBestScore((b) => Math.max(b, scoreRef.current));

      if (!isBoss) {
        killsRef.current += 1;
        setKills(killsRef.current);
      }

      gemsRef.current.push({
        x: e.x,
        y: e.y,
        val: isBoss ? 50 : e.kind === 'wasp' ? 14 : 10,
        color: isBoss ? '#FDE047' : e.kind === 'wasp' ? '#38BDF8' : '#34D399',
        heal: !isBoss && Math.random() < 0.06,
      });

      triggerBombExplosion(juice, e.x, e.y, isBoss ? 'mega' : 'medium', isBoss ? '#FACC15' : '#34D399');

      if (isBoss) {
        const praise = getPraiseByTier(5, isVi);
        triggerPraise(juice, praise.text, e.x, Math.max(80, e.y - 24), 'lightning', `BOSS DEFEATED +${pts}`);
        triggerLightning(juice, W / 2, 0, e.x, e.y, '#FEF08A', true);
        if (soundRef.current) gameSound.victoryFanfare();
        phaseRef.current = 'stageclear';
        setPhase('stageclear');
        setShowFireworks(true);
        window.setTimeout(() => setShowFireworks(false), 3200);
      }
    };

    const loop = () => {
      const juice = juiceRef.current;
      const p = playerRef.current;
      const t = timersRef.current;

      if (phaseRef.current === 'playing') {
        t.frame++;
        if (p.invuln > 0) p.invuln--;

        // Movement via keyboard or virtual joystick
        let dx = 0;
        let dy = 0;
        if (keysRef.current.ArrowLeft || keysRef.current.KeyA) dx -= 1;
        if (keysRef.current.ArrowRight || keysRef.current.KeyD) dx += 1;
        if (keysRef.current.ArrowUp || keysRef.current.KeyW) dy -= 1;
        if (keysRef.current.ArrowDown || keysRef.current.KeyS) dy += 1;

        if (joyRef.current.active) {
          const jx = joyRef.current.cx - joyRef.current.ox;
          const jy = joyRef.current.cy - joyRef.current.oy;
          const jLen = Math.hypot(jx, jy);
          if (jLen > 6) {
            dx = jx / jLen;
            dy = jy / jLen;
          }
        }
        const mag = Math.hypot(dx, dy);
        if (mag > 0.01) {
          p.x = Math.max(22, Math.min(W - 22, p.x + (dx / mag) * p.speed));
          p.y = Math.max(22, Math.min(H - 22, p.y + (dy / mag) * p.speed));
          p.facing = Math.atan2(dy, dx);
        }

        // Spawn Enemies or Stage Boss
        t.spawn--;
        if (t.spawn <= 0) {
          if (killsRef.current >= goalKillsRef.current && !bossSpawnedRef.current) {
            bossSpawnedRef.current = true;
            const bossHp = 260 + stageRef.current * 130;
            enemiesRef.current.push({
              id: enemyIdRef.current++,
              x: W / 2,
              y: -30,
              hp: bossHp,
              maxHp: bossHp,
              speed: 1.05 + stageRef.current * 0.08,
              r: 30,
              kind: 'boss',
              hitFlash: 0,
            });
            triggerPraise(
              juice,
              isVi ? `BOSS MÀN ${stageRef.current} XUẤT HIỆN!` : `STAGE ${stageRef.current} BOSS!`,
              W / 2,
              120,
              'fire'
            );
            if (soundRef.current) gameSound.lightningStrike();
          } else if (enemiesRef.current.length < 28) {
            const side = Math.floor(Math.random() * 4);
            const sx = side === 0 ? Math.random() * W : side === 1 ? W + 22 : side === 2 ? Math.random() * W : -22;
            const sy = side === 0 ? -22 : side === 1 ? Math.random() * H : side === 2 ? H + 22 : Math.random() * H;
            const roll = Math.random();
            const kind: Enemy['kind'] =
              stageRef.current >= 2 && roll < 0.22 ? 'wasp' : roll < 0.55 ? 'slime' : 'bean';
            const hpScale = 1 + (stageRef.current - 1) * 0.24;
            enemiesRef.current.push({
              id: enemyIdRef.current++,
              x: sx,
              y: sy,
              hp: Math.round((kind === 'slime' ? 42 : kind === 'wasp' ? 28 : 26) * hpScale),
              maxHp: Math.round((kind === 'slime' ? 42 : kind === 'wasp' ? 28 : 26) * hpScale),
              speed: (kind === 'wasp' ? 1.95 : kind === 'slime' ? 1.15 : 1.4) + stageRef.current * 0.05,
              r: kind === 'slime' ? 16 : kind === 'wasp' ? 12 : 14,
              kind,
              hitFlash: 0,
            });
          }
          t.spawn = Math.max(16, 46 - stageRef.current * 3);
        }

        // Auto-Fire Espresso Plasma Bolts at nearest enemy
        t.fire--;
        if (t.fire <= 0 && enemiesRef.current.length > 0) {
          let nearest = enemiesRef.current[0];
          let minDist = Infinity;
          for (const en of enemiesRef.current) {
            const d = Math.hypot(en.x - p.x, en.y - p.y);
            if (d < minDist) {
              minDist = d;
              nearest = en;
            }
          }
          const baseAng = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const count = p.multiShot;
          const spread = 0.17;
          for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * spread;
            const ang = baseAng + offset;
            bulletsRef.current.push({
              x: p.x + Math.cos(ang) * 16,
              y: p.y + Math.sin(ang) * 16,
              vx: Math.cos(ang) * 8.2,
              vy: Math.sin(ang) * 8.2,
              dmg: p.damage,
              pierce: count >= 4 ? 2 : 1,
              color: count >= 3 ? '#FDE047' : '#FB923C',
            });
          }
          if (soundRef.current) gameSound.survivorShot();
          t.fire = p.fireCooldown;
        }

        // Chain Lightning Skill
        if (p.lightningLevel > 0 && enemiesRef.current.length > 0) {
          t.lightning--;
          if (t.lightning <= 0) {
            const strikes = Math.min(enemiesRef.current.length, 1 + p.lightningLevel);
            const shuffled = [...enemiesRef.current].sort(() => Math.random() - 0.5).slice(0, strikes);
            let prevX = p.x;
            let prevY = p.y;
            for (const target of shuffled) {
              triggerLightning(juice, prevX, prevY, target.x, target.y, '#7DD3FC', false);
              target.hp -= 38 + p.lightningLevel * 18;
              target.hitFlash = 8;
              prevX = target.x;
              prevY = target.y;
            }
            if (soundRef.current) gameSound.lightningStrike();
            t.lightning = Math.max(55, 118 - p.lightningLevel * 12);
          }
        }

        // Orbiting Golden Phin Blades
        p.orbitAngle += 0.068;
        const orbitRadius = 56;
        for (let b = 0; b < p.orbitCount; b++) {
          const ang = p.orbitAngle + (Math.PI * 2 * b) / p.orbitCount;
          const bx = p.x + Math.cos(ang) * orbitRadius;
          const by = p.y + Math.sin(ang) * orbitRadius;
          for (const en of enemiesRef.current) {
            if (Math.hypot(en.x - bx, en.y - by) < en.r + 13) {
              if (t.frame % 6 === 0) {
                en.hp -= Math.round(p.damage * 0.72);
                en.hitFlash = 5;
                if (soundRef.current) gameSound.survivorHit();
              }
            }
          }
        }

        // Update Bullets
        for (let i = bulletsRef.current.length - 1; i >= 0; i--) {
          const b = bulletsRef.current[i];
          b.x += b.vx;
          b.y += b.vy;
          if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
            bulletsRef.current.splice(i, 1);
            continue;
          }
          for (const en of enemiesRef.current) {
            if (Math.hypot(b.x - en.x, b.y - en.y) < en.r + 6) {
              en.hp -= b.dmg;
              en.hitFlash = 5;
              b.pierce--;
              if (soundRef.current) gameSound.survivorHit();
              if (b.pierce <= 0) {
                bulletsRef.current.splice(i, 1);
                break;
              }
            }
          }
        }

        // Update Enemies + Player collision
        for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
          const en = enemiesRef.current[i];
          if (en.hitFlash > 0) en.hitFlash--;
          if (en.hp <= 0) {
            enemiesRef.current.splice(i, 1);
            killEnemy(en);
            continue;
          }
          const ang = Math.atan2(p.y - en.y, p.x - en.x);
          en.x += Math.cos(ang) * en.speed;
          en.y += Math.sin(ang) * en.speed;

          if (Math.hypot(en.x - p.x, en.y - p.y) < en.r + 15) {
            if (p.invuln <= 0) {
              const dmg = en.kind === 'boss' ? 18 : 10;
              p.hp = Math.max(0, p.hp - dmg);
              p.invuln = 28;
              juice.shakeTrauma = Math.min(18, juice.shakeTrauma + 9);
              setHp(Math.round(p.hp));
              if (soundRef.current) gameSound.catchBad();
              if (p.hp <= 0) {
                phaseRef.current = 'gameover';
                setPhase('gameover');
                if (soundRef.current) gameSound.gameOver();
              }
            }
          }
        }

        // Update XP Gems (magnetic pull + level up)
        for (let i = gemsRef.current.length - 1; i >= 0; i--) {
          const g = gemsRef.current[i];
          const d = Math.hypot(p.x - g.x, p.y - g.y);
          if (d < p.magnetRadius) {
            g.x += ((p.x - g.x) / Math.max(1, d)) * 6.8;
            g.y += ((p.y - g.y) / Math.max(1, d)) * 6.8;
          }
          if (d < 18) {
            gemsRef.current.splice(i, 1);
            if (g.heal) {
              p.hp = Math.min(p.maxHp, p.hp + 18);
              setHp(Math.round(p.hp));
            }
            p.xp += g.val;
            if (soundRef.current) gameSound.survivorGem(p.level);
            if (p.xp >= p.xpNeed) {
              p.xp -= p.xpNeed;
              p.level += 1;
              p.xpNeed = Math.round(p.xpNeed * 1.38);
              setHeroLevel(p.level);
              const picks = [...UPGRADE_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
              setUpgradeChoices(picks);
              phaseRef.current = 'levelup';
              setPhase('levelup');
              if (soundRef.current) gameSound.survivorLevelUp();
              break;
            }
          }
        }
      }

      stepJuice(juice, W, H);

      // --- RENDER ARENA ---
      ctx.save();
      ctx.fillStyle = '#081812';
      ctx.fillRect(0, 0, W, H);

      // Subtle tactical basalt grid
      ctx.strokeStyle = 'rgba(198,166,103,0.07)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= W; gx += 46) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= H; gy += 46) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      drawChillAtmosphere(ctx, juice, W, H);
      applyJuiceShake(ctx, juice, W, H);

      // XP Gems
      for (const g of gemsRef.current) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.fillStyle = g.heal ? '#FB7185' : g.color;
        ctx.shadowColor = g.heal ? '#FB7185' : g.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Orbiting Golden Phin Blades
      const orbitRadius = 56;
      for (let b = 0; b < p.orbitCount; b++) {
        const ang = p.orbitAngle + (Math.PI * 2 * b) / p.orbitCount;
        const bx = p.x + Math.cos(ang) * orbitRadius;
        const by = p.y + Math.sin(ang) * orbitRadius;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + Math.PI / 2);
        ctx.shadowColor = '#FDE047';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.roundRect(-8, -10, 16, 20, 4);
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Enemies
      for (const en of enemiesRef.current) {
        ctx.save();
        ctx.translate(en.x, en.y);
        const grad = ctx.createRadialGradient(-en.r * 0.3, -en.r * 0.3, 2, 0, 0, en.r);
        if (en.hitFlash > 0) {
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(1, '#FEF08A');
        } else if (en.kind === 'boss') {
          grad.addColorStop(0, '#FCA5A5');
          grad.addColorStop(0.5, '#DC2626');
          grad.addColorStop(1, '#450A0A');
        } else if (en.kind === 'wasp') {
          grad.addColorStop(0, '#FDE047');
          grad.addColorStop(1, '#B45309');
        } else if (en.kind === 'slime') {
          grad.addColorStop(0, '#C084FC');
          grad.addColorStop(1, '#4C1D95');
        } else {
          grad.addColorStop(0, '#92400E');
          grad.addColorStop(1, '#29150A');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, en.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = en.kind === 'boss' ? '#FDE047' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = en.kind === 'boss' ? 3 : 1.5;
        ctx.stroke();

        // Fierce eyes
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(-en.r * 0.28, -en.r * 0.15, en.kind === 'boss' ? 4 : 2.3, 0, Math.PI * 2);
        ctx.arc(en.r * 0.28, -en.r * 0.15, en.kind === 'boss' ? 4 : 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Boss HP bar
        if (en.kind === 'boss') {
          const bw = 64;
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(-bw / 2, -en.r - 14, bw, 7);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(-bw / 2, -en.r - 14, bw * Math.max(0, en.hp / en.maxHp), 7);
        }
        ctx.restore();
      }

      // Bullets
      for (const b of bulletsRef.current) {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Hero Barista Knight
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.invuln > 0 && Math.floor(p.invuln / 3) % 2 === 0) ctx.globalAlpha = 0.45;
      // Aura ring
      ctx.strokeStyle = 'rgba(52,211,153,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();

      const heroG = ctx.createRadialGradient(-5, -5, 2, 0, 0, 17);
      heroG.addColorStop(0, '#FEF08A');
      heroG.addColorStop(0.55, '#10B981');
      heroG.addColorStop(1, '#064E3B');
      ctx.fillStyle = heroG;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', 0, 1);

      // Tiny overhead HP bar
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-18, 22, 36, 4.5);
      ctx.fillStyle = p.hp > 35 ? '#34D399' : '#FB7185';
      ctx.fillRect(-18, 22, 36 * (p.hp / p.maxHp), 4.5);
      ctx.restore();

      // Virtual thumb joystick indicator
      if (joyRef.current.active) {
        const j = joyRef.current;
        ctx.save();
        ctx.strokeStyle = 'rgba(253,230,138,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(j.ox, j.oy, 36, 0, Math.PI * 2);
        ctx.stroke();
        const ang = Math.atan2(j.cy - j.oy, j.cx - j.ox);
        const dist = Math.min(30, Math.hypot(j.cx - j.ox, j.cy - j.oy));
        ctx.fillStyle = 'rgba(253,230,138,0.65)';
        ctx.beginPath();
        ctx.arc(j.ox + Math.cos(ang) * dist, j.oy + Math.sin(ang) * dist, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // XP bar along top edge of canvas
      const xpRatio = Math.min(1, p.xp / Math.max(1, p.xpNeed));
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, W, 6);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(0, 0, W * xpRatio, 6);

      drawJuiceOverlay(ctx, juice, W, H);
      ctx.restore();

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVi]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c) return { x: W / 2, y: H / 2 };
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
            {isVi ? 'ROAR Survivor · Đấu Trường Sinh Tồn' : 'ROAR Survivor · Roguelite Arena'}
          </h2>
          <p className="text-[11px] text-white/65">
            {isVi
              ? 'Kéo ngón tay / WASD để di chuyển · Tự bắn, nhặt Ngọc nâng chiêu & diệt BOSS!'
              : 'Drag thumb / WASD to move · Auto-fire, collect XP gems, upgrade skills & defeat the Boss!'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const active = gameSound.toggleGameBgm('survivor');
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
        progressCurrent={kills}
        progressTarget={stageGoalKills}
        unitLabel={isVi ? 'quái -> BOSS' : 'foes -> BOSS'}
        challengeNote={isVi ? 'Giữ nguyên bộ kỹ năng sang màn sau' : 'Keep all unlocked skills across stages'}
        isVi={isVi}
        onSelectStage={(s) => setupStage(s, false, true)}
      />

      <div className="mb-3 grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55 flex items-center justify-center gap-0.5">
            <Heart className="h-3 w-3 text-rose-400" /> HP
          </div>
          <div className="font-mono text-sm sm:text-base font-black text-rose-300 tabular-nums">{hp}%</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55 flex items-center justify-center gap-0.5">
            <Zap className="h-3 w-3 text-sky-400" /> LV
          </div>
          <div className="font-mono text-sm sm:text-base font-black text-sky-300 tabular-nums">Lv.{heroLevel}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-emerald-300 tabular-nums">{bestScore.toLocaleString()}</div>
        </div>
      </div>

      {/* Arena Canvas */}
      <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#081812]">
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
            const pt = toCanvasCoords(e.clientX, e.clientY);
            joyRef.current = { active: true, ox: pt.x, oy: pt.y, cx: pt.x, cy: pt.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!joyRef.current.active) return;
            const pt = toCanvasCoords(e.clientX, e.clientY);
            joyRef.current.cx = pt.x;
            joyRef.current.cy = pt.y;
          }}
          onPointerUp={() => {
            joyRef.current.active = false;
          }}
          onPointerCancel={() => {
            joyRef.current.active = false;
          }}
          className="block w-full h-auto touch-none cursor-move select-none"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-[2px]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/35">
              <Shield className="h-7 w-7" />
            </div>
            <h3 className="font-serif text-2xl font-black text-[#FDE68A]">ROAR Survivor</h3>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/80">
              {isVi
                ? 'Hóa thân Chiến Binh Barista! Di chuyển né bầy quái, nhặt Ngọc XP lên cấp chọn tuyệt chiêu Sấm Sét, Khiên Phin Xoay & hạ gục BOSS!'
                : 'Become the Barista Knight! Dodge waves, vacuum XP gems to unlock Chain Lightning & Orbiting Blades, and defeat the Stage Boss!'}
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
              {isVi ? `Vào Trận Màn ${stage}` : `Enter Stage ${stage}`}
            </button>
          </div>
        )}

        {/* Roguelite Level-Up Skill Picker Modal */}
        {phase === 'levelup' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/82 p-4 backdrop-blur-sm">
            <div className="mb-3 text-center">
              <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                <Sparkles className="h-4 w-4" />
                {isVi ? `LÊN CẤP LV.${heroLevel}!` : `LEVEL UP · LV.${heroLevel}!`}
              </div>
              <h3 className="mt-0.5 text-lg font-black text-white">
                {isVi ? 'Chọn 1 Tuyệt Chiêu Nâng Cấp' : 'Choose 1 Power-Up Skill'}
              </h3>
            </div>
            <div className="w-full max-w-xs space-y-2.5">
              {upgradeChoices.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => applyUpgrade(u.id)}
                  className="w-full rounded-xl border border-amber-300/35 bg-[#10291e] p-3 text-left transition hover:border-amber-300 hover:bg-[#173a2b] active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${u.accent} text-lg shadow`}>
                      {u.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-black text-amber-200">
                        {isVi ? u.titleVi : u.titleEn}
                      </div>
                      <div className="text-[11px] leading-snug text-white/75">
                        {isVi ? u.descVi : u.descEn}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'stageclear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 70 ? 3 : hp >= 40 ? 2 : 1}
            bonusText={isVi ? '+45% Hồi Máu' : '+45% HP Heal'}
            nextPreview={isVi ? 'Quái đông hơn & Boss mạnh hơn' : 'Stronger wave & Boss'}
            isVi={isVi}
            onNextStage={() => setupStage(stage + 1, false, true)}
            onReplayStage={() => setupStage(stage, false, true)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/82 p-6 text-center backdrop-blur-sm">
            <Trophy className="mb-2 h-11 w-11 text-amber-300" />
            <h3 className="text-2xl font-black text-white">{isVi ? 'Hết Sinh Lực!' : 'Defeated in Arena!'}</h3>
            <p className="mt-1 font-mono text-lg font-extrabold text-amber-300">
              {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
            </p>
            <button
              type="button"
              onClick={() => setupStage(1, true, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {isVi ? 'Chơi Lại Từ Màn 1' : 'Restart Run'}
            </button>
          </div>
        )}
      </div>

      {/* Reward Claim Footer */}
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
