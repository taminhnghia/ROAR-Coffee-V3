import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Heart, Music, Play, RotateCcw, Shield, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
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

interface RoarDragonFlightGameProps {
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

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  fromEnemy?: boolean;
  color: string;
  r: number;
}

interface Enemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  kind: 'scout' | 'striker' | 'boss';
  fireCooldown: number;
  phase: number;
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'spread' | 'shield' | 'overdrive' | 'heal';
}

const W = 460;
const H = 560;

export const RoarDragonFlightGame: React.FC<RoarDragonFlightGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang === 'vi';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 22));

  const [stage, setStage] = useState(() => Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(() => Math.max(1, savedProgress?.max_level || 1));
  const [bestScore, setBestScore] = useState(() => savedProgress?.best_score || 0);
  const [phase, setPhase] = useState<'title' | 'playing' | 'stage_clear' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(5);
  const [shield, setShield] = useState(0);
  const [weaponLevel, setWeaponLevel] = useState(1);
  const [kills, setKills] = useState(0);
  const [waveTarget, setWaveTarget] = useState(14);
  const [bossActive, setBossActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [claiming, setClaiming] = useState(false);

  const stRef = useRef({
    px: W / 2,
    py: H - 90,
    targetX: W / 2,
    targetY: H - 90,
    hp: 5,
    shield: 0,
    invuln: 0,
    weaponLv: 1,
    overdriveTimer: 0,
    fireTick: 0,
    spawnTick: 0,
    kills: 0,
    waveTarget: 14,
    bossSpawned: false,
    score: 0,
    stage: 1,
    scrollY: 0,
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    powerups: [] as PowerUp[],
    keys: {} as Record<string, boolean>,
    eid: 1,
    phase: 'title' as 'title' | 'playing' | 'stage_clear' | 'gameover',
  });

  const startStage = useCallback((targetStage: number, keepScore = false) => {
    const wt = 12 + targetStage * 4;
    const prevScore = keepScore ? stRef.current.score : 0;
    stRef.current = {
      ...stRef.current,
      px: W / 2,
      py: H - 90,
      targetX: W / 2,
      targetY: H - 90,
      hp: 5,
      shield: 1,
      invuln: 30,
      weaponLv: Math.min(3, 1 + Math.floor((targetStage - 1) / 2)),
      overdriveTimer: 0,
      fireTick: 0,
      spawnTick: 0,
      kills: 0,
      waveTarget: wt,
      bossSpawned: false,
      score: prevScore,
      stage: targetStage,
      bullets: [],
      enemies: [],
      powerups: [],
      phase: 'playing',
    };
    setStage(targetStage);
    setWaveTarget(wt);
    setKills(0);
    setScore(prevScore);
    setHp(5);
    setShield(1);
    setWeaponLevel(stRef.current.weaponLv);
    setBossActive(false);
    setShowFireworks(false);
    setClaimedReward(null);
    setPhase('playing');
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      stRef.current.keys[e.code] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      stRef.current.keys[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      gameSound.stopGameBgm();
    };
  }, []);

  const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c || stRef.current.phase !== 'playing') return;
    const r = c.getBoundingClientRect();
    stRef.current.targetX = Math.max(24, Math.min(W - 24, ((e.clientX - r.left) / r.width) * W));
    stRef.current.targetY = Math.max(55, Math.min(H - 36, ((e.clientY - r.top) / r.height) * H));
  };

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const step = () => {
      const st = stRef.current;
      st.scrollY = (st.scrollY + 2.2) % H;
      if (st.phase !== 'playing') return;

      // Keyboard nudging
      const kSpd = 6.2;
      if (st.keys.ArrowLeft || st.keys.KeyA) st.targetX = Math.max(24, st.targetX - kSpd);
      if (st.keys.ArrowRight || st.keys.KeyD) st.targetX = Math.min(W - 24, st.targetX + kSpd);
      if (st.keys.ArrowUp || st.keys.KeyW) st.targetY = Math.max(55, st.targetY - kSpd);
      if (st.keys.ArrowDown || st.keys.KeyS) st.targetY = Math.min(H - 36, st.targetY + kSpd);

      // Smooth drag interpolation
      st.px += (st.targetX - st.px) * 0.24;
      st.py += (st.targetY - st.py) * 0.24;
      if (st.invuln > 0) st.invuln -= 1;
      if (st.overdriveTimer > 0) st.overdriveTimer -= 1;

      // Auto-Fire Golden Dragon Plasma
      st.fireTick += 1;
      const fireRate = st.overdriveTimer > 0 ? 6 : 9;
      if (st.fireTick >= fireRate) {
        st.fireTick = 0;
        const lv = st.overdriveTimer > 0 ? 4 : st.weaponLv;
        const col = st.overdriveTimer > 0 ? '#7DD3FC' : '#FEF08A';
        if (lv === 1) {
          st.bullets.push({ x: st.px, y: st.py - 20, vx: 0, vy: -11, dmg: 18, color: col, r: 4.5 });
        } else if (lv === 2) {
          st.bullets.push(
            { x: st.px - 10, y: st.py - 16, vx: -0.6, vy: -11, dmg: 16, color: col, r: 4.2 },
            { x: st.px + 10, y: st.py - 16, vx: 0.6, vy: -11, dmg: 16, color: col, r: 4.2 }
          );
        } else if (lv === 3) {
          st.bullets.push(
            { x: st.px, y: st.py - 22, vx: 0, vy: -12, dmg: 18, color: col, r: 5 },
            { x: st.px - 12, y: st.py - 14, vx: -2.1, vy: -10.8, dmg: 14, color: '#34D399', r: 4 },
            { x: st.px + 12, y: st.py - 14, vx: 2.1, vy: -10.8, dmg: 14, color: '#34D399', r: 4 }
          );
        } else {
          // Overdrive 5-way Golden Dragon Beam!
          [-3.2, -1.5, 0, 1.5, 3.2].forEach((vx) => {
            st.bullets.push({ x: st.px, y: st.py - 20, vx, vy: -12.5, dmg: 20, color: '#38BDF8', r: 5 });
          });
        }
        gameSound.dragonPlasma(st.overdriveTimer > 0);
      }

      // Spawn Waves & Stage Sky Boss
      if (!st.bossSpawned) {
        if (st.kills >= st.waveTarget) {
          st.bossSpawned = true;
          setBossActive(true);
          gameSound.dragonBossWarning();
          triggerPraise(juiceRef.current, isVi ? 'CẢNH BÁO BOSS KHÔNG TRUNG!' : 'SKY BOSS INCOMING!', W / 2, H * 0.36, 'fire');
          const bossHp = 480 + st.stage * 240;
          st.enemies.push({
            id: st.eid++,
            x: W / 2,
            y: -50,
            vx: 1.8 + st.stage * 0.25,
            vy: 1.4,
            hp: bossHp,
            maxHp: bossHp,
            r: 42,
            kind: 'boss',
            fireCooldown: 48,
            phase: 0,
          });
        } else {
          st.spawnTick += 1;
          const spawnRate = Math.max(24, 52 - st.stage * 4);
          if (st.spawnTick >= spawnRate) {
            st.spawnTick = 0;
            const isStriker = Math.random() < 0.35 + st.stage * 0.04;
            const ehp = isStriker ? 48 + st.stage * 14 : 24 + st.stage * 8;
            st.enemies.push({
              id: st.eid++,
              x: 34 + Math.random() * (W - 68),
              y: -24,
              vx: (Math.random() - 0.5) * 1.4,
              vy: isStriker ? 1.8 : 2.6 + st.stage * 0.18,
              hp: ehp,
              maxHp: ehp,
              r: isStriker ? 20 : 15,
              kind: isStriker ? 'striker' : 'scout',
              fireCooldown: 55 + Math.floor(Math.random() * 45),
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
      }

      // Update Bullets
      for (const b of st.bullets) {
        b.x += b.vx;
        b.y += b.vy;
      }
      st.bullets = st.bullets.filter((b) => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

      // Update Enemies
      for (const e of st.enemies) {
        e.phase += 0.05;
        if (e.kind === 'boss') {
          if (e.y < 102) e.y += e.vy;
          else {
            e.x += e.vx;
            if (e.x < 60 || e.x > W - 60) e.vx *= -1;
            e.y = 102 + Math.sin(e.phase) * 14;
          }
          e.fireCooldown -= 1;
          if (e.fireCooldown <= 0) {
            e.fireCooldown = Math.max(28, 52 - st.stage * 3);
            const fan = [-2.4, -1.2, 0, 1.2, 2.4];
            fan.forEach((vx) => {
              st.bullets.push({ x: e.x, y: e.y + 28, vx, vy: 4.5 + st.stage * 0.25, dmg: 1, fromEnemy: true, color: '#FB7185', r: 5.5 });
            });
          }
        } else {
          e.x += e.vx + Math.sin(e.phase) * (e.kind === 'striker' ? 1.1 : 0.4);
          e.y += e.vy;
          e.fireCooldown -= 1;
          if (e.kind === 'striker' && e.fireCooldown <= 0 && e.y > 20 && e.y < H * 0.65) {
            e.fireCooldown = 78;
            const ang = Math.atan2(st.py - e.y, st.px - e.x);
            st.bullets.push({
              x: e.x,
              y: e.y + 14,
              vx: Math.cos(ang) * 4.2,
              vy: Math.sin(ang) * 4.2,
              dmg: 1,
              fromEnemy: true,
              color: '#F97316',
              r: 4.5,
            });
          }
        }
      }
      st.enemies = st.enemies.filter((e) => e.y < H + 50 && e.hp > 0);

      // Bullet-Enemy collisions
      for (const b of st.bullets) {
        if (b.fromEnemy) {
          if (st.invuln === 0 && Math.hypot(b.x - st.px, b.y - st.py) < b.r + 14) {
            b.y = H + 99;
            if (st.shield > 0) {
              st.shield -= 1;
              setShield(st.shield);
              st.invuln = 35;
              triggerBombExplosion(juiceRef.current, st.px, st.py, 'medium', '#34D399');
            } else {
              st.hp -= 1;
              setHp(st.hp);
              st.invuln = 48;
              triggerBombExplosion(juiceRef.current, st.px, st.py, 'medium', '#EF4444');
              gameSound.ninjaBomb();
              if (st.hp <= 0) {
                st.phase = 'gameover';
                setPhase('gameover');
                const nb = Math.max(bestScore, st.score);
                setBestScore(nb);
                onSaveProgress?.({ currentLevel: st.stage, maxLevel: maxStage, bestScore: nb });
                gameSound.playFail();
                return;
              }
            }
          }
          continue;
        }

        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) < b.r + e.r) {
            e.hp -= b.dmg;
            b.y = -99;
            gameSound.dragonHit();
            if (e.hp <= 0) {
              const pts = e.kind === 'boss' ? 1500 + st.stage * 300 : e.kind === 'striker' ? 180 : 95;
              st.score += pts;
              setScore(st.score);
              triggerBombExplosion(juiceRef.current, e.x, e.y, e.kind === 'boss' ? 'mega' : 'medium', e.kind === 'boss' ? '#FACC15' : '#FB923C');

              if (e.kind === 'boss') {
                triggerLightning(juiceRef.current, e.x - 90, e.y - 40, e.x + 90, e.y + 60, '#FEF08A', true);
                triggerPraise(juiceRef.current, isVi ? 'ĐẠI THẮNG LONG VƯƠNG!' : 'DRAGON VICTORY!', W / 2, H * 0.4, 'gold', `+${pts}`);
                const nb = Math.max(bestScore, st.score);
                const nm = Math.max(maxStage, st.stage + 1);
                setBestScore(nb);
                setMaxStage(nm);
                onSaveProgress?.({ currentLevel: st.stage + 1, maxLevel: nm, bestScore: nb });
                st.phase = 'stage_clear';
                setPhase('stage_clear');
                setShowFireworks(true);
                gameSound.victoryFanfare();
                return;
              } else {
                st.kills += 1;
                setKills(st.kills);
                // Powerup drop chance
                if (Math.random() < 0.24) {
                  const kinds: PowerUp['kind'][] = ['spread', 'shield', 'overdrive', 'heal'];
                  st.powerups.push({ x: e.x, y: e.y, vy: 2.1, kind: kinds[Math.floor(Math.random() * kinds.length)] });
                }
              }
            }
            break;
          }
        }
      }

      // Enemy-Player collision
      for (const e of st.enemies) {
        if (e.hp > 0 && st.invuln === 0 && Math.hypot(e.x - st.px, e.y - st.py) < e.r + 16) {
          if (e.kind !== 'boss') e.hp = 0;
          if (st.shield > 0) {
            st.shield -= 1;
            setShield(st.shield);
            st.invuln = 35;
          } else {
            st.hp -= 1;
            setHp(st.hp);
            st.invuln = 48;
            gameSound.ninjaBomb();
            if (st.hp <= 0) {
              st.phase = 'gameover';
              setPhase('gameover');
              const nb = Math.max(bestScore, st.score);
              setBestScore(nb);
              onSaveProgress?.({ currentLevel: st.stage, maxLevel: maxStage, bestScore: nb });
              return;
            }
          }
          triggerBombExplosion(juiceRef.current, st.px, st.py, 'medium', '#EF4444');
        }
      }

      // Power-ups update & collect
      for (const pu of st.powerups) {
        pu.y += pu.vy;
        if (Math.hypot(pu.x - st.px, pu.y - st.py) < 28) {
          pu.y = H + 99;
          gameSound.dragonPowerup();
          if (pu.kind === 'spread') {
            st.weaponLv = Math.min(3, st.weaponLv + 1);
            setWeaponLevel(st.weaponLv);
            triggerPraise(juiceRef.current, isVi ? 'ĐẠN TỎA +1!' : 'SPREAD UP!', st.px, st.py - 28, 'gold');
          } else if (pu.kind === 'shield') {
            st.shield = Math.min(3, st.shield + 1);
            setShield(st.shield);
            triggerPraise(juiceRef.current, isVi ? 'KHIÊN LỤC NGỌC!' : 'EMERALD SHIELD!', st.px, st.py - 28, 'emerald');
          } else if (pu.kind === 'overdrive') {
            st.overdriveTimer = 280;
            triggerPraise(juiceRef.current, isVi ? 'LONG HỎA BÙNG NỔ!' : 'OVERDRIVE BEAM!', st.px, st.py - 28, 'lightning');
          } else {
            st.hp = Math.min(5, st.hp + 1);
            setHp(st.hp);
            triggerPraise(juiceRef.current, '+1 HP!', st.px, st.py - 28, 'emerald');
          }
        }
      }
      st.powerups = st.powerups.filter((p) => p.y < H + 20);
    };

    const draw = () => {
      const st = stRef.current;
      ctx.save();
      ctx.scale(dpr, dpr);
      applyJuiceShake(ctx, juiceRef.current, W, H);

      // Deep Imperial Highlands Night-Dawn Sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#04120E');
      sky.addColorStop(0.55, '#092B21');
      sky.addColorStop(1, '#1A3A2B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Scrolling Highland Cloud Wisps & Starlight
      ctx.fillStyle = 'rgba(255, 250, 230, 0.08)';
      for (let i = 0; i < 6; i++) {
        const cy = ((i * 110 + st.scrollY) % (H + 90)) - 45;
        const cx = ((i * 137) % (W - 80)) + 40;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 65, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      drawChillAtmosphere(ctx, juiceRef.current, W, H);

      // Power-ups
      for (const pu of st.powerups) {
        const col = pu.kind === 'overdrive' ? '#38BDF8' : pu.kind === 'shield' ? '#34D399' : pu.kind === 'heal' ? '#FB7185' : '#FACC15';
        ctx.save();
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#07150E';
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pu.kind === 'overdrive' ? '⚡' : pu.kind === 'shield' ? '🛡' : pu.kind === 'heal' ? '♥' : '★', pu.x, pu.y + 1);
        ctx.restore();
      }

      // Enemies & Sky Boss
      for (const e of st.enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.kind === 'boss') {
          // Armored Sky Dreadnought Boss
          const bg = ctx.createRadialGradient(0, -10, 6, 0, 0, e.r + 6);
          bg.addColorStop(0, '#FDE047');
          bg.addColorStop(0.55, '#DC2626');
          bg.addColorStop(1, '#450A0A');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(0, -e.r);
          ctx.lineTo(e.r * 1.2, -10);
          ctx.lineTo(e.r * 0.75, e.r * 0.85);
          ctx.lineTo(0, e.r);
          ctx.lineTo(-e.r * 0.75, e.r * 0.85);
          ctx.lineTo(-e.r * 1.2, -10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Boss HP Bar
          const bw = 96;
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(-bw / 2, -e.r - 16, bw, 7);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-bw / 2, -e.r - 16, bw * Math.max(0, e.hp / e.maxHp), 7);
        } else {
          ctx.fillStyle = e.kind === 'striker' ? '#EA580C' : '#94A3B8';
          ctx.beginPath();
          ctx.moveTo(0, e.r);
          ctx.lineTo(e.r * 0.95, -e.r * 0.7);
          ctx.lineTo(0, -e.r * 0.3);
          ctx.lineTo(-e.r * 0.95, -e.r * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Bullets
      for (const b of st.bullets) {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Imperial Dragon Fighter (Player)
      if (st.phase === 'playing' && (st.invuln === 0 || Math.floor(st.invuln / 4) % 2 === 0)) {
        ctx.save();
        ctx.translate(st.px, st.py);
        // Emerald Shield Aura
        if (st.shield > 0) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 29, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Golden thruster flame
        const flameH = 14 + Math.random() * 10;
        ctx.fillStyle = st.overdriveTimer > 0 ? '#38BDF8' : '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(-6, 18);
        ctx.lineTo(0, 18 + flameH);
        ctx.lineTo(6, 18);
        ctx.closePath();
        ctx.fill();

        // Swept Imperial Dragon Wings
        const wg = ctx.createLinearGradient(-26, 0, 26, 0);
        wg.addColorStop(0, '#059669');
        wg.addColorStop(0.5, '#FACC15');
        wg.addColorStop(1, '#059669');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(26, 10);
        ctx.lineTo(10, 16);
        ctx.lineTo(0, 8);
        ctx.lineTo(-10, 16);
        ctx.lineTo(-26, 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🐉', 0, -2);
        ctx.restore();
      }

      drawJuiceOverlay(ctx, juiceRef.current, W, H);
      ctx.restore();
    };

    const loop = () => {
      step();
      stepJuice(juiceRef.current, W, H);
      draw();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [bestScore, isVi, maxStage, onSaveProgress]);

  const handleClaim = async () => {
    if (!isSignedIn) {
      const pick = rewards[0];
      if (pick) {
        setClaimedReward(pick);
        onDemoResult(pick);
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(remainingFreeToday <= 0, score);
      if (res?.reward) {
        setClaimedReward(res.reward);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/35 bg-gradient-to-b from-[#081F17] via-[#05140E] to-[#030A07] p-4 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-amber-400 to-yellow-300 text-[#071810] shadow-lg">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-100">
              {isVi ? 'ROAR Rồng Thăng Long Không Kích' : 'ROAR Imperial Dragon Sky Raid'}
            </h3>
            <p className="text-[11px] text-emerald-200/75">
              {isVi ? 'Di chuột / vuốt chạm để điều khiển Rồng · Tự động xả hỏa lực' : 'Drag / mouse / arrows to fly · Auto plasma fire'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-bold">
            <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
            <span className="font-mono tabular-nums">{hp}</span>
            <Shield className="ml-1.5 h-3.5 w-3.5 text-emerald-400" />
            <span className="font-mono tabular-nums">{shield}</span>
            <Zap className="ml-1.5 h-3.5 w-3.5 text-amber-300" />
            <span className="font-mono tabular-nums">Lv.{weaponLevel}</span>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-xs font-black text-amber-300 tabular-nums">
            {score.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={() => setBgmOn(gameSound.toggleGameBgm('dragonflight'))}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              bgmOn ? 'border-amber-400/60 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/70'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const n = !muted;
              setMuted(n);
              gameSound.setMuted(n);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={Math.min(kills, waveTarget)}
        progressTarget={waveTarget}
        unitLabel={isVi ? 'mục tiêu' : 'hostiles'}
        challengeNote={bossActive ? (isVi ? 'BOSS ĐANG XUẤT HIỆN!' : 'BOSS ENGAGED!') : undefined}
        isVi={isVi}
        onSelectStage={(s) => startStage(s, false)}
      />

      <div className="relative mx-auto max-w-[460px] overflow-hidden rounded-2xl border border-[#C6A667]/40 bg-[#030D09] shadow-2xl">
        <canvas
          ref={canvasRef}
          onPointerDown={updatePointer}
          onPointerMove={updatePointer}
          className="block w-full aspect-[460/560] cursor-none touch-none select-none"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 text-5xl">🐉</div>
            <h4 className="text-2xl font-black text-white">
              {isVi ? 'Rồng Thăng Long Không Kích' : 'Imperial Dragon Sky Raid'}
            </h4>
            <p className="mt-2 max-w-xs text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
              {isVi
                ? 'Hóa thân Rồng Thăng Long xuyên tầng mây Tây Nguyên, thu thập Đạn Tỏa ★, Khiên Ngọc 🛡 và Long Hỏa ⚡ để hạ gục Chiến Hạm Boss!'
                : 'Pilot the Imperial Dragon across misty highland skies, grab Spread ★, Shield 🛡 & Overdrive ⚡ power-ups, and obliterate Sky Bosses!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, false)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-[#0F1805] shadow-lg transition hover:brightness-105 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Cất Cánh · Màn ${stage}` : `Launch · Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stage_clear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 4 ? 3 : hp >= 2 ? 2 : 1}
            bonusText={`+${stage * 300}`}
            nextPreview={isVi ? 'Đội hình tiêm kích & Boss mạnh hơn' : 'Faster squadrons & stronger Sky Boss'}
            isVi={isVi}
            onReplayStage={() => startStage(stage, false)}
            onNextStage={() => startStage(stage + 1, true)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-amber-400/40 bg-[#0A2016] p-5 text-center shadow-2xl">
              <Trophy className="mx-auto h-10 w-10 text-amber-300" />
              <h4 className="mt-2 text-xl font-black text-white">{isVi ? 'Kết Thúc Không Kích!' : 'Mission Ended!'}</h4>
              <p className="mt-1 text-xs text-white/75">
                {score.toLocaleString()} {isVi ? 'điểm' : 'pts'} · {isVi ? 'Kỷ lục:' : 'Best:'} {bestScore.toLocaleString()}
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
                    onClick={handleClaim}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2.5 text-xs font-black text-[#1B1202]"
                  >
                    <Gift className="h-4 w-4" />
                    {isSignedIn
                      ? remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà Miễn Phí (${remainingFreeToday})`
                          : `Claim Free (${remainingFreeToday})`
                        : isVi
                          ? `Đổi ${config?.extra_play_cost_points || 15}đ nhận quà`
                          : `Spend ${config?.extra_play_cost_points || 15} pts`
                      : isVi
                        ? 'Mở Quà Demo'
                        : 'Open Demo Reward'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startStage(stage, false)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isVi ? 'Bay Lại Màn Này' : 'Retry Stage'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isSignedIn && (
        <div className="mt-2.5 text-center">
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-amber-300 hover:underline">
            {isVi ? 'Đăng nhập để lưu kỷ lục & nhận thưởng ROAR' : 'Sign in to save score & claim rewards'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarDragonFlightGame;
