import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarDungeonRpgGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type Phase = 'TITLE_MENU' | 'PLAYING' | 'LEVEL_UP' | 'PAUSED' | 'GAME_OVER';

interface EnemyEntity {
  id: number;
  kind: 'slime' | 'ant' | 'turret' | 'boss';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  shootCd: number;
}

interface BulletEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fromPlayer: boolean;
  damage: number;
  color: string;
}

interface PickupEntity {
  x: number;
  y: number;
  kind: 'xp' | 'heal';
  value: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  r: number;
}

const W = 720;
const H = 440;
const MAX_FLOORS = 5;

export const RoarDungeonRpgGame: React.FC<RoarDungeonRpgGameProps> = ({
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
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const phaseRef = useRef<Phase>('TITLE_MENU');
  phaseRef.current = phase;

  const [hud, setHud] = useState({
    floor: 1,
    hp: 100,
    maxHp: 100,
    lvl: 1,
    xp: 0,
    xpNext: 50,
    score: 0,
    novaCharge: 0,
    enemiesLeft: 0,
    victory: false,
  });
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const keysRef = useRef<Record<string, boolean>>({});
  const touchMoveRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const gRef = useRef({
    floor: 1,
    score: 0,
    px: W / 2,
    py: H / 2,
    hp: 100,
    maxHp: 100,
    atk: 16,
    shots: 1,
    moveSpd: 3.1,
    dashCd: 0,
    invuln: 0,
    fireCd: 0,
    novaCharge: 0,
    lvl: 1,
    xp: 0,
    xpNext: 50,
    enemies: [] as EnemyEntity[],
    bullets: [] as BulletEntity[],
    pickups: [] as PickupEntity[],
    particles: [] as Particle[],
    nextId: 1,
    portalOpen: false,
  });

  const spawnFloor = useCallback((floorNum: number) => {
    const g = gRef.current;
    g.floor = floorNum;
    g.px = 90;
    g.py = H / 2;
    g.bullets = [];
    g.pickups = [];
    g.portalOpen = false;

    const list: EnemyEntity[] = [];
    if (floorNum === MAX_FLOORS) {
      list.push({
        id: g.nextId++,
        kind: 'boss',
        x: W - 130,
        y: H / 2,
        vx: 0,
        vy: 0,
        r: 34,
        hp: 360,
        maxHp: 360,
        speed: 1.45,
        shootCd: 55,
      });
      for (let i = 0; i < 3; i++) {
        list.push({
          id: g.nextId++,
          kind: 'ant',
          x: W - 190,
          y: 110 + i * 110,
          vx: 0,
          vy: 0,
          r: 14,
          hp: 45,
          maxHp: 45,
          speed: 2.1,
          shootCd: 999,
        });
      }
    } else {
      const count = 4 + floorNum * 2;
      for (let i = 0; i < count; i++) {
        const roll = i % 3;
        const kind: EnemyEntity['kind'] = roll === 0 ? 'slime' : roll === 1 ? 'ant' : 'turret';
        const hp = kind === 'turret' ? 40 + floorNum * 14 : kind === 'ant' ? 28 + floorNum * 10 : 36 + floorNum * 12;
        list.push({
          id: g.nextId++,
          kind,
          x: 260 + Math.random() * (W - 310),
          y: 56 + Math.random() * (H - 112),
          vx: 0,
          vy: 0,
          r: kind === 'turret' ? 18 : kind === 'ant' ? 13 : 16,
          hp,
          maxHp: hp,
          speed: kind === 'turret' ? 0.35 : kind === 'ant' ? 1.95 : 1.15,
          shootCd: 60 + Math.floor(Math.random() * 60),
        });
      }
    }
    g.enemies = list;
  }, []);

  const syncHud = useCallback((victory = false) => {
    const g = gRef.current;
    setHud({
      floor: g.floor,
      hp: Math.ceil(g.hp),
      maxHp: g.maxHp,
      lvl: g.lvl,
      xp: g.xp,
      xpNext: g.xpNext,
      score: g.score,
      novaCharge: Math.min(100, Math.round(g.novaCharge)),
      enemiesLeft: g.enemies.length,
      victory,
    });
  }, []);

  const startGame = useCallback(() => {
    ensureLoudspeakerAudioSession();
    gameSound.playClick();
    const g = gRef.current;
    g.score = 0;
    g.hp = 100;
    g.maxHp = 100;
    g.atk = 16;
    g.shots = 1;
    g.moveSpd = 3.1;
    g.dashCd = 0;
    g.invuln = 30;
    g.fireCd = 0;
    g.novaCharge = 40;
    g.lvl = 1;
    g.xp = 0;
    g.xpNext = 50;
    g.particles = [];
    spawnFloor(1);
    syncHud(false);
    setPhase('PLAYING');
  }, [spawnFloor, syncHud]);

  const triggerDash = useCallback(() => {
    const g = gRef.current;
    if (phaseRef.current !== 'PLAYING' || g.dashCd > 0) return;
    let dx = touchMoveRef.current.dx;
    let dy = touchMoveRef.current.dy;
    if (keysRef.current['w'] || keysRef.current['arrowup']) dy -= 1;
    if (keysRef.current['s'] || keysRef.current['arrowdown']) dy += 1;
    if (keysRef.current['a'] || keysRef.current['arrowleft']) dx -= 1;
    if (keysRef.current['d'] || keysRef.current['arrowright']) dx += 1;
    const len = Math.hypot(dx, dy) || 1;
    g.px = Math.max(24, Math.min(W - 24, g.px + (dx / len) * 68));
    g.py = Math.max(24, Math.min(H - 24, g.py + (dy / len) * 68));
    g.invuln = 26;
    g.dashCd = 55;
    gameSound.cubeWhoosh(3);
  }, []);

  const triggerNova = useCallback(() => {
    const g = gRef.current;
    if (phaseRef.current !== 'PLAYING' || g.novaCharge < 100) return;
    g.novaCharge = 0;
    gameSound.cubeSmash();
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      g.bullets.push({
        x: g.px,
        y: g.py,
        vx: Math.cos(ang) * 6.5,
        vy: Math.sin(ang) * 6.5,
        r: 7,
        fromPlayer: true,
        damage: g.atk * 2.2,
        color: '#F59E0B',
      });
    }
    syncHud();
  }, [syncHud]);

  const applyPerk = (perk: 'multishot' | 'power' | 'vitality') => {
    const g = gRef.current;
    gameSound.playWin();
    if (perk === 'multishot') {
      g.shots = Math.min(4, g.shots + 1);
    } else if (perk === 'power') {
      g.atk = Math.round(g.atk * 1.32);
      g.moveSpd = Math.min(4.4, g.moveSpd + 0.3);
    } else {
      g.maxHp += 30;
      g.hp = g.maxHp;
    }
    syncHud();
    setPhase('PLAYING');
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === ' ' || k === 'shift') {
        if (phaseRef.current === 'PLAYING') {
          e.preventDefault();
          triggerDash();
        }
      } else if (k === 'e') {
        triggerNova();
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [triggerDash, triggerNova]);

  // Main 60fps Game Loop
  useEffect(() => {
    let raf = 0;
    let frameTick = 0;

    const loop = () => {
      raf = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const g = gRef.current;

      if (phaseRef.current === 'PLAYING') {
        frameTick += 1;
        // Player movement
        let dx = touchMoveRef.current.dx;
        let dy = touchMoveRef.current.dy;
        if (keysRef.current['w'] || keysRef.current['arrowup']) dy -= 1;
        if (keysRef.current['s'] || keysRef.current['arrowdown']) dy += 1;
        if (keysRef.current['a'] || keysRef.current['arrowleft']) dx -= 1;
        if (keysRef.current['d'] || keysRef.current['arrowright']) dx += 1;
        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          g.px = Math.max(22, Math.min(W - 22, g.px + (dx / len) * g.moveSpd));
          g.py = Math.max(22, Math.min(H - 22, g.py + (dy / len) * g.moveSpd));
        }

        if (g.dashCd > 0) g.dashCd -= 1;
        if (g.invuln > 0) g.invuln -= 1;
        if (g.fireCd > 0) g.fireCd -= 1;

        // Auto-target nearest enemy & fire espresso bolts
        if (g.fireCd <= 0 && g.enemies.length > 0) {
          let nearest = g.enemies[0];
          let minD = Math.hypot(nearest.x - g.px, nearest.y - g.py);
          for (const en of g.enemies) {
            const d = Math.hypot(en.x - g.px, en.y - g.py);
            if (d < minD) {
              minD = d;
              nearest = en;
            }
          }
          const baseAng = Math.atan2(nearest.y - g.py, nearest.x - g.px);
          const spread = 0.16;
          for (let s = 0; s < g.shots; s++) {
            const offset = (s - (g.shots - 1) / 2) * spread;
            g.bullets.push({
              x: g.px,
              y: g.py,
              vx: Math.cos(baseAng + offset) * 6.8,
              vy: Math.sin(baseAng + offset) * 6.8,
              r: 5,
              fromPlayer: true,
              damage: g.atk,
              color: '#C6A667',
            });
          }
          g.fireCd = 18;
          gameSound.playTick();
        }

        // Update Enemies
        for (const en of g.enemies) {
          const ang = Math.atan2(g.py - en.y, g.px - en.x);
          en.x += Math.cos(ang) * en.speed;
          en.y += Math.sin(ang) * en.speed;
          en.x = Math.max(en.r + 10, Math.min(W - en.r - 10, en.x));
          en.y = Math.max(en.r + 10, Math.min(H - en.r - 10, en.y));

          // Enemy shooting
          if (en.kind === 'turret' || en.kind === 'boss') {
            en.shootCd -= 1;
            if (en.shootCd <= 0) {
              if (en.kind === 'boss') {
                const count = en.hp < en.maxHp * 0.5 ? 10 : 7;
                for (let k = 0; k < count; k++) {
                  const a = ang + ((Math.PI * 2) / count) * k;
                  g.bullets.push({
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(a) * 3.4,
                    vy: Math.sin(a) * 3.4,
                    r: 6,
                    fromPlayer: false,
                    damage: 14,
                    color: '#F43F5E',
                  });
                }
                en.shootCd = 68;
              } else {
                g.bullets.push({
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(ang) * 3.6,
                  vy: Math.sin(ang) * 3.6,
                  r: 5,
                  fromPlayer: false,
                  damage: 10,
                  color: '#FB7185',
                });
                en.shootCd = 95;
              }
            }
          }

          // Contact damage
          if (g.invuln <= 0 && Math.hypot(en.x - g.px, en.y - g.py) < en.r + 15) {
            g.hp = Math.max(0, g.hp - (en.kind === 'boss' ? 18 : 11));
            g.invuln = 36;
            gameSound.playWrong();
          }
        }

        // Update Bullets
        for (let i = g.bullets.length - 1; i >= 0; i--) {
          const b = g.bullets[i];
          b.x += b.vx;
          b.y += b.vy;
          if (b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) {
            g.bullets.splice(i, 1);
            continue;
          }
          if (b.fromPlayer) {
            let hit = false;
            for (let j = g.enemies.length - 1; j >= 0; j--) {
              const en = g.enemies[j];
              if (Math.hypot(b.x - en.x, b.y - en.y) < en.r + b.r) {
                en.hp -= b.damage;
                hit = true;
                g.particles.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, life: 16, color: '#F59E0B', r: 3 });
                if (en.hp <= 0) {
                  g.score += en.kind === 'boss' ? 500 : 45 + g.floor * 10;
                  g.novaCharge = Math.min(100, g.novaCharge + (en.kind === 'boss' ? 100 : 18));
                  g.pickups.push({ x: en.x, y: en.y, kind: 'xp', value: en.kind === 'boss' ? 80 : 22 });
                  if (Math.random() < 0.28) {
                    g.pickups.push({ x: en.x + 12, y: en.y, kind: 'heal', value: 24 });
                  }
                  g.enemies.splice(j, 1);
                  gameSound.coinClink();
                }
                break;
              }
            }
            if (hit) g.bullets.splice(i, 1);
          } else if (g.invuln <= 0 && Math.hypot(b.x - g.px, b.y - g.py) < 15 + b.r) {
            g.hp = Math.max(0, g.hp - b.damage);
            g.invuln = 30;
            g.bullets.splice(i, 1);
            gameSound.playWrong();
          }
        }

        // Collect Pickups
        for (let i = g.pickups.length - 1; i >= 0; i--) {
          const p = g.pickups[i];
          const d = Math.hypot(p.x - g.px, p.y - g.py);
          if (d < 80) {
            p.x += ((g.px - p.x) / Math.max(1, d)) * 4.5;
            p.y += ((g.py - p.y) / Math.max(1, d)) * 4.5;
          }
          if (d < 22) {
            if (p.kind === 'heal') {
              g.hp = Math.min(g.maxHp, g.hp + p.value);
              gameSound.playCorrect();
            } else {
              g.xp += p.value;
              if (g.xp >= g.xpNext) {
                g.xp -= g.xpNext;
                g.lvl += 1;
                g.xpNext = Math.round(g.xpNext * 1.45);
                syncHud();
                setPhase('LEVEL_UP');
              }
            }
            g.pickups.splice(i, 1);
          }
        }

        // Particles
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const pt = g.particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.life -= 1;
          if (pt.life <= 0) g.particles.splice(i, 1);
        }

        // Floor clear portal
        if (g.enemies.length === 0) {
          if (g.floor >= MAX_FLOORS) {
            g.score += Math.round(g.hp * 3);
            gameSound.playWin();
            setShowFx(true);
            syncHud(true);
            setPhase('GAME_OVER');
            onSaveProgress?.({
              currentLevel: MAX_FLOORS,
              maxLevel: MAX_FLOORS,
              bestScore: Math.max(savedProgress?.best_score || 0, g.score),
              incrementPlay: true,
            });
          } else {
            g.portalOpen = true;
            if (Math.hypot(W - 55 - g.px, H / 2 - g.py) < 34) {
              gameSound.playWin();
              spawnFloor(g.floor + 1);
            }
          }
        }

        // Death check
        if (g.hp <= 0) {
          gameSound.playFail();
          syncHud(false);
          setPhase('GAME_OVER');
          onSaveProgress?.({
            currentLevel: g.floor,
            maxLevel: Math.max(savedProgress?.max_level || 1, g.floor),
            bestScore: Math.max(savedProgress?.best_score || 0, g.score),
            incrementPlay: true,
          });
        }

        if (frameTick % 6 === 0) syncHud();
      }

      // RENDER ARENA
      ctx.fillStyle = '#0A1912';
      ctx.fillRect(0, 0, W, H);

      // Stone dungeon tiles grid
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Portal when cleared
      if (g.portalOpen) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(W - 55, H / 2, 24, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#C6A667';
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NEXT →', W - 55, H / 2 + 4);
        ctx.restore();
      }

      // Pickups
      for (const p of g.pickups) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = p.kind === 'heal' ? '#10B981' : '#F59E0B';
        ctx.fill();
      }

      // Enemies
      for (const en of g.enemies) {
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
        ctx.fillStyle =
          en.kind === 'boss' ? '#991B1B' : en.kind === 'turret' ? '#7C2D12' : en.kind === 'ant' ? '#D97706' : '#065F46';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = en.kind === 'boss' ? '#F59E0B' : '#F4F1EA';
        ctx.stroke();

        // HP bar
        const bw = en.r * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(en.x - bw / 2, en.y - en.r - 9, bw, 4);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(en.x - bw / 2, en.y - en.r - 9, bw * Math.max(0, en.hp / en.maxHp), 4);
      }

      // Player
      ctx.save();
      ctx.globalAlpha = g.invuln > 0 && g.invuln % 6 < 3 ? 0.45 : 1;
      ctx.beginPath();
      ctx.arc(g.px, g.py, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#00552B';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#C6A667';
      ctx.stroke();
      ctx.restore();

      // Bullets
      for (const b of g.bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
      }

      // Particles
      for (const pt of g.particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, pt.r, pt.r);
      }
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [onSaveProgress, savedProgress?.best_score, savedProgress?.max_level, spawnFloor, syncHud]);

  const minWinScore = config?.min_score_to_win || 300;

  return (
    <div className="rounded-2xl bg-[#0A1611] text-[#F4F1EA] border border-[#C6A667]/25 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 bg-[#060E0A] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">
            {isVi ? `TẦNG ${hud.floor}/${MAX_FLOORS}` : `FLOOR ${hud.floor}/${MAX_FLOORS}`}
          </span>
          <span className="text-rose-400 font-bold inline-flex items-center gap-1">
            <Heart className="w-3.5 h-3.5" /> {hud.hp}/{hud.maxHp}
          </span>
          <span className="text-amber-300 font-bold">LV.{hud.lvl} ({hud.xp}/{hud.xpNext})</span>
          <span className="text-emerald-400 font-bold">
            {isVi ? 'Điểm:' : 'Score:'} {hud.score}
          </span>
        </div>

        {phase !== 'TITLE_MENU' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPhase((p) => (p === 'PLAYING' ? 'PAUSED' : p === 'PAUSED' ? 'PLAYING' : p))}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {phase === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{phase === 'PLAYING' ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Tiếp' : 'Resume'}</span>
            </button>
            <button
              type="button"
              onClick={startGame}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Canvas Stage */}
      <div className="relative flex justify-center bg-[#060F0B] p-2 sm:p-4">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full max-w-[720px] aspect-[720/440] rounded-xl border border-white/10 bg-[#0A1912]"
        />

        {/* TITLE OVERLAY */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#060E0A]/90 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <p className="text-xs font-mono text-[#C6A667]">
              {isVi ? 'ACTION RPG 60FPS · 5 TẦNG HẦM NGỤC · BOSS ĐẠI NGÀN' : '60FPS ACTION RPG · 5 DUNGEON FLOORS · FINAL BOSS'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-white">
              {isVi ? 'ROAR Chronicles · Hầm Ngục Đại Ngàn' : 'ROAR Chronicles · Highland Dungeon RPG'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-lg">
              {isVi
                ? 'Di chuyển WASD / Phím mũi tên (hoặc D-Pad), tự động bắn đạn hạt Espresso, nhấn Space để Lướt né đạn (Dash) và nhấn E tung chiêu cuối ROAR Nova khi đầy 100%!'
                : 'Move with WASD / Arrows (or D-Pad), auto-fire Espresso Bolts, press Space to Dash with invulnerability frames, and press E to unleash ROAR Nova!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Swords className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Vào Hầm Ngục Ngay' : 'Enter Dungeon'}</span>
            </button>
          </div>
        )}

        {/* LEVEL UP PERK PICKER */}
        {phase === 'LEVEL_UP' && (
          <div className="absolute inset-0 bg-[#060E0A]/92 flex flex-col items-center justify-center p-5 text-center space-y-4">
            <Sparkles className="w-9 h-9 text-[#C6A667]" />
            <h4 className="text-xl font-bold text-white">
              {isVi ? `Lên Cấp ${hud.lvl}! Chọn 1 Kỹ Năng Nâng Cấp` : `Level ${hud.lvl}! Choose 1 Upgrade`}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl w-full">
              <button
                type="button"
                onClick={() => applyPerk('multishot')}
                className="p-4 rounded-xl bg-[#13261C] hover:bg-[#1B3728] border border-[#C6A667]/50 text-left space-y-1 cursor-pointer"
              >
                <p className="text-sm font-bold text-[#C6A667]">{isVi ? '+1 Tia Đạn Hạt' : '+1 Multi-Shot'}</p>
                <p className="text-xs text-white/75">{isVi ? 'Bắn tỏa nhiều tia Espresso cùng lúc.' : 'Fire an extra Espresso bolt per volley.'}</p>
              </button>
              <button
                type="button"
                onClick={() => applyPerk('power')}
                className="p-4 rounded-xl bg-[#13261C] hover:bg-[#1B3728] border border-amber-400/50 text-left space-y-1 cursor-pointer"
              >
                <p className="text-sm font-bold text-amber-300">{isVi ? '+32% Công & Tốc Chạy' : '+32% Power & Speed'}</p>
                <p className="text-xs text-white/75">{isVi ? 'Tăng sát thương đòn đánh & linh hoạt.' : 'Boost bolt damage and movement speed.'}</p>
              </button>
              <button
                type="button"
                onClick={() => applyPerk('vitality')}
                className="p-4 rounded-xl bg-[#13261C] hover:bg-[#1B3728] border border-emerald-400/50 text-left space-y-1 cursor-pointer"
              >
                <p className="text-sm font-bold text-emerald-300">{isVi ? '+30 HP Tối Đa & Hồi Đầy' : '+30 Max HP & Full Heal'}</p>
                <p className="text-xs text-white/75">{isVi ? 'Tăng sinh lực và hồi 100% máu.' : 'Increase vitality and restore full HP.'}</p>
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#060E0A]/92 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <Trophy className={`w-12 h-12 ${hud.victory ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {hud.victory ? (isVi ? 'Chinh Phục Toàn Bộ Hầm Ngục!' : 'Dungeon Conquered!') : isVi ? `Dừng bước ở Tầng ${hud.floor}` : `Defeated on Floor ${hud.floor}`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">
              {isVi ? `Điểm tổng: ${hud.score}` : `Score: ${hud.score}`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {hud.score >= minWinScore && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={async () => {
                    if (!isSignedIn) {
                      onRequireLogin();
                      return;
                    }
                    setClaiming(true);
                    try {
                      await onPlayReal(remainingFreeToday <= 0, hud.score);
                    } finally {
                      setClaiming(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>{claiming ? '...' : remainingFreeToday > 0 ? (isVi ? 'Nhận Quà Thật' : 'Claim Prize') : isVi ? `Đổi Quà (${config?.extra_play_cost_points || 20}đ)` : 'Redeem'}</span>
                </button>
              )}
              {rewards.length > 0 && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => onDemoResult(rewards[0])}
                  className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                >
                  {isVi ? 'Quà Demo' : 'Demo'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isVi ? 'Chơi Lại' : 'Play Again'}</span>
              </button>
            </div>
            {!isSignedIn && (
              <p className="text-[11px] text-white/55">
                {isVi ? `Điểm hiện có: ${userPoints} · Đăng nhập để nhận thưởng thật.` : 'Sign in to claim real rewards.'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Controls Bar (Mobile + Desktop Quick Skills) */}
      <div className="px-4 py-3 bg-[#08120D] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {[
            { label: '←', dx: -1, dy: 0 },
            { label: '↑', dx: 0, dy: -1 },
            { label: '↓', dx: 0, dy: 1 },
            { label: '→', dx: 1, dy: 0 },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onPointerDown={() => {
                touchMoveRef.current = { dx: btn.dx, dy: btn.dy };
              }}
              onPointerUp={() => {
                touchMoveRef.current = { dx: 0, dy: 0 };
              }}
              onPointerLeave={() => {
                touchMoveRef.current = { dx: 0, dy: 0 };
              }}
              className="w-10 h-10 rounded-lg bg-white/10 active:bg-[#C6A667] active:text-[#111111] font-bold text-sm cursor-pointer select-none"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerDash}
            className="px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{isVi ? 'Lướt Né (Space)' : 'Dash (Space)'}</span>
          </button>
          <button
            type="button"
            disabled={hud.novaCharge < 100}
            onClick={triggerNova}
            className={`px-4 py-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              hud.novaCharge >= 100
                ? 'bg-[#C6A667] hover:bg-[#d8b878] text-[#111111]'
                : 'bg-white/10 text-white/45 cursor-not-allowed'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>ROAR Nova ({hud.novaCharge}%)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
