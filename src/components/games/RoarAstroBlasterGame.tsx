import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, Rocket, RotateCcw, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarAstroBlasterGameProps {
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
const H = 560;

interface Star {
  x: number;
  y: number;
  speed: number;
  r: number;
  alpha: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  color: string;
  r: number;
  fromEnemy?: boolean;
}

interface Enemy {
  id: number;
  kind: 'scout' | 'striker' | 'cruiser' | 'boss';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  fireCd: number;
  phase: number;
  flash: number;
  scoreVal: number;
}

interface Pickup {
  x: number;
  y: number;
  vy: number;
  kind: 'weapon' | 'shield' | 'nova' | 'star';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const STARS: Star[] = Array.from({ length: 68 }, (_, i) => ({
  x: ((i * 73 + 19) % W),
  y: ((i * 97 + 41) % H),
  speed: 32 + (i % 4) * 38,
  r: 0.7 + (i % 3) * 0.65,
  alpha: 0.3 + (i % 5) * 0.14,
}));

export const RoarAstroBlasterGame: React.FC<RoarAstroBlasterGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 650);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [wave, setWave] = useState(1);
  const [hp, setHp] = useState(5);
  const [weaponLvl, setWeaponLvl] = useState(1);
  const [novaCharge, setNovaCharge] = useState(100);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('dnb');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    px: W / 2,
    py: H - 78,
    targetX: W / 2,
    targetY: H - 78,
    hp: 5,
    shield: 1,
    invuln: 0,
    weaponLvl: 1,
    nova: 100,
    score: 0,
    wave: 1,
    killsInWave: 0,
    bossActive: false,
    fireTimer: 0,
    spawnTimer: 0.4,
    nextId: 1,
    shake: 0,
    elapsed: 0,
    pointerDown: false,
    keys: { left: false, right: false, up: false, down: false },
    stars: STARS.map((st) => ({ ...st })),
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    pickups: [] as Pickup[],
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    popups: [] as FloatPopup[],
  });

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  const spawnExplosion = (x: number, y: number, color: string, big = false) => {
    const s = stateRef.current;
    const count = big ? 38 : 16;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = (big ? 160 : 95) + Math.random() * (big ? 190 : 120);
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? color : '#FDE047',
        size: big ? 3.5 + Math.random() * 4 : 2.2 + Math.random() * 3,
        life: big ? 0.72 : 0.44,
        maxLife: big ? 0.72 : 0.44,
      });
    }
    s.shockwaves.push({
      x,
      y,
      r: 8,
      maxR: big ? 135 : 44,
      color,
      life: big ? 0.48 : 0.28,
      maxLife: big ? 0.48 : 0.28,
    });
  };

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'gameover') return;
    s.phase = 'gameover';
    setPhase('gameover');
    stereoArcadeAudio.setIntensity(0);
    stereoArcadeAudio.stopBgm();
    if (s.score >= minScoreToWin) {
      stereoArcadeAudio.victoryFanfare();
      setShowFx(true);
    } else {
      stereoArcadeAudio.gameOverTone();
    }
    if (s.score > bestRef.current) {
      setBestScore(s.score);
      bestRef.current = s.score;
      onSaveRef.current?.({
        currentLevel: s.wave,
        maxLevel: s.wave,
        bestScore: s.score,
      });
    }
  }, [minScoreToWin]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.px = W / 2;
    s.py = H - 78;
    s.targetX = W / 2;
    s.targetY = H - 78;
    s.hp = 5;
    s.shield = 1;
    s.invuln = 0;
    s.weaponLvl = 1;
    s.nova = 100;
    s.score = 0;
    s.wave = 1;
    s.killsInWave = 0;
    s.bossActive = false;
    s.fireTimer = 0;
    s.spawnTimer = 0.35;
    s.shake = 0;
    s.bullets = [];
    s.enemies = [];
    s.pickups = [];
    s.particles = [];
    s.shockwaves = [];
    s.popups = [];

    setPhase('playing');
    setScore(0);
    setWave(1);
    setHp(5);
    setWeaponLvl(1);
    setNovaCharge(100);
    setClaimed(false);
    setClaimError('');
    setShowFx(false);

    stereoArcadeAudio.setIntensity(0.25);
    stereoArcadeAudio.startBgm(bgmTrack);
  }, [bgmTrack]);

  const fireNovaPulse = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.nova < 100) return;
    s.nova = 0;
    setNovaCharge(0);
    s.shake = 12;
    // Clear all enemy bullets & damage all enemies heavily
    s.bullets = s.bullets.filter((b) => !b.fromEnemy);
    s.shockwaves.push({ x: s.px, y: s.py, r: 16, maxR: 480, color: '#38BDF8', life: 0.65, maxLife: 0.65 });
    s.shockwaves.push({ x: s.px, y: s.py, r: 8, maxR: 380, color: '#FDE047', life: 0.55, maxLife: 0.55 });
    stereoArcadeAudio.astroExplode(0, true);
    s.popups.push({ x: W / 2, y: H / 2 - 40, text: '⚡ ROAR NOVA PULSE!', color: '#38BDF8', life: 0.95 });

    for (const en of s.enemies) {
      en.hp -= 18;
      en.flash = 1;
    }
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') s.keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') s.keys.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') s.keys.down = true;
      if (e.code === 'Space' && s.phase === 'playing') {
        e.preventDefault();
        fireNovaPulse();
      }
    };
    const up = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') s.keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') s.keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') s.keys.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [fireNovaPulse]);

  const movePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    s.targetX = Math.max(24, Math.min(W - 24, x));
    s.targetY = Math.max(90, Math.min(H - 36, y));
  };

  // Main 60fps Game Loop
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

    const spawnBoss = (waveNum: number) => {
      const s = stateRef.current;
      s.bossActive = true;
      const bossHp = 45 + waveNum * 24;
      s.enemies.push({
        id: s.nextId++,
        kind: 'boss',
        x: W / 2,
        y: -70,
        vx: 95,
        vy: 60,
        hp: bossHp,
        maxHp: bossHp,
        r: 44,
        fireCd: 1.1,
        phase: 0,
        flash: 0,
        scoreVal: 320 + waveNum * 60,
      });
      stereoArcadeAudio.astroBossWarn();
      stereoArcadeAudio.setIntensity(0.95);
      s.popups.push({ x: W / 2, y: 185, text: `⚠ DREADNOUGHT BOSS · WAVE ${waveNum}`, color: '#FB7185', life: 1.4 });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;

      // Scroll parallax stars
      for (const st of s.stars) {
        st.y += st.speed * dt * (s.bossActive ? 1.8 : 1);
        if (st.y > H) {
          st.y = -4;
          st.x = Math.random() * W;
        }
      }

      if (s.phase === 'playing') {
        // Player movement
        const spd = 340;
        if (s.keys.left) s.targetX = Math.max(24, s.targetX - spd * dt);
        if (s.keys.right) s.targetX = Math.min(W - 24, s.targetX + spd * dt);
        if (s.keys.up) s.targetY = Math.max(90, s.targetY - spd * dt);
        if (s.keys.down) s.targetY = Math.min(H - 36, s.targetY + spd * dt);

        s.px += (s.targetX - s.px) * Math.min(1, dt * 16);
        s.py += (s.targetY - s.py) * Math.min(1, dt * 16);
        s.invuln = Math.max(0, s.invuln - dt);

        // Auto-Fire Plasma Weapons
        s.fireTimer -= dt;
        if (s.fireTimer <= 0) {
          const pan = (s.px - W / 2) / (W / 2);
          const lvl = s.weaponLvl;
          if (lvl === 1) {
            s.bullets.push(
              { x: s.px - 9, y: s.py - 18, vx: 0, vy: -590, dmg: 1.2, color: '#34D399', r: 3.5 },
              { x: s.px + 9, y: s.py - 18, vx: 0, vy: -590, dmg: 1.2, color: '#34D399', r: 3.5 }
            );
            s.fireTimer = 0.16;
          } else if (lvl === 2) {
            s.bullets.push(
              { x: s.px, y: s.py - 22, vx: 0, vy: -640, dmg: 1.4, color: '#FDE047', r: 4 },
              { x: s.px - 14, y: s.py - 12, vx: -95, vy: -610, dmg: 1.2, color: '#34D399', r: 3.5 },
              { x: s.px + 14, y: s.py - 12, vx: 95, vy: -610, dmg: 1.2, color: '#34D399', r: 3.5 }
            );
            s.fireTimer = 0.15;
          } else if (lvl === 3) {
            [-145, -60, 0, 60, 145].forEach((vx, idx) => {
              s.bullets.push({
                x: s.px + (idx - 2) * 7,
                y: s.py - 18,
                vx,
                vy: -650,
                dmg: idx === 2 ? 1.7 : 1.2,
                color: idx === 2 ? '#FDE047' : '#38BDF8',
                r: idx === 2 ? 4.5 : 3.5,
              });
            });
            s.fireTimer = 0.14;
          } else {
            // Lv.4 Hyper Golden Barrage
            [-180, -90, 0, 90, 180].forEach((vx, idx) => {
              s.bullets.push({
                x: s.px + (idx - 2) * 8,
                y: s.py - 20,
                vx,
                vy: -700,
                dmg: idx === 2 ? 2.4 : 1.5,
                color: idx % 2 === 0 ? '#FDE047' : '#10B981',
                r: idx === 2 ? 5.5 : 4,
              });
            });
            s.fireTimer = 0.125;
          }
          stereoArcadeAudio.astroLaser(pan, lvl);
        }

        // Spawn Enemies when no boss is active
        if (!s.bossActive) {
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const roll = Math.random();
            const kind: Enemy['kind'] = roll < 0.56 ? 'scout' : roll < 0.86 ? 'striker' : 'cruiser';
            const baseHp = kind === 'scout' ? 2 + s.wave : kind === 'striker' ? 5 + s.wave * 1.5 : 10 + s.wave * 2.5;
            s.enemies.push({
              id: s.nextId++,
              kind,
              x: 38 + Math.random() * (W - 76),
              y: -30,
              vx: (Math.random() - 0.5) * 85,
              vy: kind === 'scout' ? 125 + s.wave * 8 : kind === 'striker' ? 88 + s.wave * 6 : 60 + s.wave * 4,
              hp: baseHp,
              maxHp: baseHp,
              r: kind === 'scout' ? 15 : kind === 'striker' ? 20 : 26,
              fireCd: 0.7 + Math.random() * 1.2,
              phase: Math.random() * Math.PI * 2,
              flash: 0,
              scoreVal: kind === 'scout' ? 35 : kind === 'striker' ? 65 : 110,
            });
            s.spawnTimer = Math.max(0.32, 0.92 - s.wave * 0.06);
          }
        }

        // Update Enemies
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const en = s.enemies[i];
          en.phase += dt * 3;
          en.flash = Math.max(0, en.flash - dt * 8);

          if (en.kind === 'boss') {
            if (en.y < 112) {
              en.y += en.vy * dt;
            } else {
              en.x += en.vx * dt;
              if (en.x < 68 || en.x > W - 68) en.vx *= -1;
            }
            en.fireCd -= dt;
            if (en.fireCd <= 0) {
              // Radial 7-way plasma fan
              const count = 7;
              for (let k = 0; k < count; k++) {
                const ang = Math.PI * 0.22 + (k / (count - 1)) * Math.PI * 0.56;
                s.bullets.push({
                  x: en.x,
                  y: en.y + 24,
                  vx: Math.cos(ang) * 210,
                  vy: Math.sin(ang) * 210,
                  dmg: 1,
                  color: '#FB7185',
                  r: 5,
                  fromEnemy: true,
                });
              }
              en.fireCd = Math.max(0.85, 1.45 - s.wave * 0.06);
            }
          } else {
            en.y += en.vy * dt;
            en.x += Math.sin(en.phase) * 58 * dt + en.vx * dt * 0.3;
            en.x = Math.max(en.r + 8, Math.min(W - en.r - 8, en.x));
            en.fireCd -= dt;
            if (en.fireCd <= 0 && en.y > 24 && en.y < H - 150) {
              const ang = Math.atan2(s.py - en.y, s.px - en.x);
              const bSpd = 215 + s.wave * 10;
              s.bullets.push({
                x: en.x,
                y: en.y + en.r * 0.6,
                vx: Math.cos(ang) * bSpd,
                vy: Math.sin(ang) * bSpd,
                dmg: 1,
                color: '#FB7185',
                r: 4.5,
                fromEnemy: true,
              });
              en.fireCd = en.kind === 'cruiser' ? 1.15 : 1.7;
            }
          }

          // Check enemy killed
          if (en.hp <= 0) {
            const isBoss = en.kind === 'boss';
            const pan = (en.x - W / 2) / (W / 2);
            s.score += en.scoreVal;
            s.nova = Math.min(100, s.nova + (isBoss ? 50 : 8));
            setScore(s.score);
            setNovaCharge(Math.round(s.nova));
            stereoArcadeAudio.astroExplode(pan, isBoss);
            spawnExplosion(en.x, en.y, isBoss ? '#F43F5E' : '#10B981', isBoss);
            s.shake = Math.max(s.shake, isBoss ? 14 : 4);
            s.popups.push({
              x: en.x,
              y: en.y,
              text: isBoss ? `BOSS DOWN! +${en.scoreVal}` : `+${en.scoreVal}`,
              color: isBoss ? '#FDE047' : '#34D399',
              life: isBoss ? 1.2 : 0.7,
            });

            // Drop powerups
            if (isBoss || Math.random() < 0.24) {
              const r = Math.random();
              const pKind: Pickup['kind'] =
                r < 0.36 ? 'weapon' : r < 0.56 ? 'shield' : r < 0.72 ? 'nova' : 'star';
              s.pickups.push({ x: en.x, y: en.y, vy: 105, kind: pKind });
            }

            s.enemies.splice(i, 1);

            if (isBoss) {
              s.bossActive = false;
              s.wave += 1;
              s.killsInWave = 0;
              setWave(s.wave);
              stereoArcadeAudio.setIntensity(0.45);
            } else {
              s.killsInWave += 1;
              if (s.killsInWave >= 9 + s.wave * 3) {
                if (s.wave % 2 === 0) {
                  spawnBoss(s.wave);
                } else {
                  s.wave += 1;
                  s.killsInWave = 0;
                  setWave(s.wave);
                  stereoArcadeAudio.setIntensity(Math.min(0.8, 0.25 + s.wave * 0.1));
                  s.popups.push({ x: W / 2, y: 200, text: `WAVE ${s.wave}`, color: '#FDE047', life: 1.1 });
                }
              }
            }
            continue;
          }

          // Enemy collides with player
          if (s.invuln <= 0 && Math.hypot(en.x - s.px, en.y - s.py) < en.r + 16) {
            if (s.shield > 0) {
              s.shield -= 1;
              s.invuln = 1.2;
              s.shake = 8;
              spawnExplosion(s.px, s.py, '#38BDF8', false);
              s.popups.push({ x: s.px, y: s.py - 26, text: 'SHIELD SAVED!', color: '#38BDF8', life: 0.9 });
            } else {
              s.hp = Math.max(0, s.hp - 1);
              s.invuln = 1.3;
              s.shake = 10;
              setHp(s.hp);
              stereoArcadeAudio.astroExplode(0, false);
              spawnExplosion(s.px, s.py, '#FB7185', false);
              if (s.hp <= 0) finishGame();
            }
          }

          if (en.y > H + 50 && en.kind !== 'boss') {
            s.enemies.splice(i, 1);
          }
        }

        // Update Bullets
        for (let i = s.bullets.length - 1; i >= 0; i--) {
          const b = s.bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -20 || b.x > W + 20 || b.y < -30 || b.y > H + 30) {
            s.bullets.splice(i, 1);
            continue;
          }
          if (b.fromEnemy) {
            if (s.invuln <= 0 && Math.hypot(b.x - s.px, b.y - s.py) < b.r + 13) {
              s.bullets.splice(i, 1);
              if (s.shield > 0) {
                s.shield -= 1;
                s.invuln = 1.1;
                s.shake = 6;
                spawnExplosion(s.px, s.py, '#38BDF8', false);
              } else {
                s.hp = Math.max(0, s.hp - 1);
                s.invuln = 1.25;
                s.shake = 9;
                setHp(s.hp);
                stereoArcadeAudio.astroExplode(0, false);
                spawnExplosion(s.px, s.py, '#FB7185', false);
                if (s.hp <= 0) finishGame();
              }
            }
          } else {
            let hit = false;
            for (const en of s.enemies) {
              if (Math.hypot(b.x - en.x, b.y - en.y) < en.r + b.r) {
                en.hp -= b.dmg;
                en.flash = 1;
                hit = true;
                stereoArcadeAudio.astroHit((en.x - W / 2) / (W / 2));
                s.particles.push({
                  x: b.x,
                  y: b.y,
                  vx: (Math.random() - 0.5) * 90,
                  vy: (Math.random() - 0.5) * 90,
                  color: b.color,
                  size: 2.2,
                  life: 0.2,
                  maxLife: 0.2,
                });
                break;
              }
            }
            if (hit) s.bullets.splice(i, 1);
          }
        }

        // Update Pickups
        for (let i = s.pickups.length - 1; i >= 0; i--) {
          const pk = s.pickups[i];
          pk.y += pk.vy * dt;
          if (Math.hypot(pk.x - s.px, pk.y - s.py) < 30) {
            const pan = (pk.x - W / 2) / (W / 2);
            stereoArcadeAudio.astroPowerup(pan);
            if (pk.kind === 'weapon') {
              s.weaponLvl = Math.min(4, s.weaponLvl + 1);
              setWeaponLvl(s.weaponLvl);
              s.score += 60;
              s.popups.push({ x: pk.x, y: pk.y - 16, text: `WEAPON LV.${s.weaponLvl}!`, color: '#FDE047', life: 0.9 });
            } else if (pk.kind === 'shield') {
              s.shield = Math.min(2, s.shield + 1);
              s.hp = Math.min(5, s.hp + 1);
              setHp(s.hp);
              s.popups.push({ x: pk.x, y: pk.y - 16, text: '+SHIELD & HP', color: '#38BDF8', life: 0.9 });
            } else if (pk.kind === 'nova') {
              s.nova = 100;
              setNovaCharge(100);
              s.popups.push({ x: pk.x, y: pk.y - 16, text: 'NOVA CHARGED!', color: '#C084FC', life: 0.9 });
            } else {
              s.score += 80;
              s.popups.push({ x: pk.x, y: pk.y - 16, text: '+80 STAR', color: '#FDE047', life: 0.85 });
            }
            setScore(s.score);
            s.pickups.splice(i, 1);
            continue;
          }
          if (pk.y > H + 30) s.pickups.splice(i, 1);
        }
      }

      // Decay VFX
      s.shake = Math.max(0, s.shake - dt * 28);
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const sw = s.shockwaves[i];
        sw.life -= dt;
        sw.r = sw.maxR * (1 - Math.max(0, sw.life / sw.maxLife));
        if (sw.life <= 0) s.shockwaves.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        const f = s.popups[i];
        f.y -= 38 * dt;
        f.life -= dt;
        if (f.life <= 0) s.popups.splice(i, 1);
      }

      // ===== RENDER =====
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Deep Space + Emerald-Gold Nebula
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#020812');
      bg.addColorStop(0.55, '#041816');
      bg.addColorStop(1, '#080D1A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Drifting Nebula Glow
      const nebY = (s.elapsed * 22) % (H + 220) - 110;
      const neb = ctx.createRadialGradient(W * 0.72, nebY, 10, W * 0.72, nebY, 175);
      neb.addColorStop(0, 'rgba(16,185,129,0.16)');
      neb.addColorStop(1, 'rgba(16,185,129,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, W, H);

      // Warp Stars
      for (const st of s.stars) {
        ctx.fillStyle = `rgba(255,255,255,${st.alpha})`;
        ctx.fillRect(st.x, st.y, st.r, st.r * (s.bossActive ? 4.5 : 2));
      }

      // Shockwaves
      for (const sw of s.shockwaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Pickups
      for (const pk of s.pickups) {
        const col = pk.kind === 'weapon' ? '#FDE047' : pk.kind === 'shield' ? '#38BDF8' : pk.kind === 'nova' ? '#C084FC' : '#34D399';
        const lbl = pk.kind === 'weapon' ? 'P' : pk.kind === 'shield' ? 'S' : pk.kind === 'nova' ? 'N' : '★';
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#09120E';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, pk.x, pk.y + 0.5);
        ctx.restore();
      }

      // Bullets
      for (const b of s.bullets) {
        ctx.save();
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        if (b.fromEnemy) {
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        } else {
          ctx.ellipse(b.x, b.y, b.r * 0.75, b.r * 2.2, 0, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }

      // Enemies & Dreadnought Boss
      for (const en of s.enemies) {
        ctx.save();
        ctx.translate(en.x, en.y);
        const isHit = en.flash > 0.25;
        if (en.kind === 'boss') {
          ctx.shadowColor = '#F43F5E';
          ctx.shadowBlur = 20;
          ctx.fillStyle = isHit ? '#FFFFFF' : '#1E1B2E';
          ctx.strokeStyle = '#F43F5E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, 38);
          ctx.lineTo(44, -8);
          ctx.lineTo(26, -34);
          ctx.lineTo(-26, -34);
          ctx.lineTo(-44, -8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing Core
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(0, 4, 11 + Math.sin(s.elapsed * 12) * 2, 0, Math.PI * 2);
          ctx.fill();

          // Boss HP Bar
          const bw = 96;
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(-bw / 2, -52, bw, 7);
          ctx.fillStyle = '#F43F5E';
          ctx.fillRect(-bw / 2, -52, bw * Math.max(0, en.hp / en.maxHp), 7);
        } else {
          const fill = isHit
            ? '#FFFFFF'
            : en.kind === 'scout'
              ? '#0F766E'
              : en.kind === 'striker'
                ? '#7C3AED'
                : '#B91C1C';
          ctx.fillStyle = fill;
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, en.r);
          ctx.lineTo(en.r, -en.r * 0.55);
          ctx.lineTo(0, -en.r * 0.9);
          ctx.lineTo(-en.r, -en.r * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // ROAR Golden Interceptor Starfighter
      if (s.phase !== 'gameover') {
        ctx.save();
        ctx.translate(s.px, s.py);
        if (s.invuln > 0 && Math.floor(s.elapsed * 16) % 2 === 0) {
          ctx.globalAlpha = 0.45;
        }
        // Shield Aura
        if (s.shield > 0) {
          ctx.strokeStyle = 'rgba(56,189,248,0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 28 + Math.sin(s.elapsed * 8) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Twin Ion Thruster Flames
        const flameH = 12 + Math.sin(s.elapsed * 40) * 5;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(-9, 14);
        ctx.lineTo(-4, 14);
        ctx.lineTo(-6.5, 14 + flameH);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(4, 14);
        ctx.lineTo(9, 14);
        ctx.lineTo(6.5, 14 + flameH);
        ctx.closePath();
        ctx.fill();

        // Ship Hull
        ctx.shadowColor = '#10B981';
        ctx.shadowBlur = 14;
        const hull = ctx.createLinearGradient(0, -24, 0, 18);
        hull.addColorStop(0, '#FEF08A');
        hull.addColorStop(0.5, '#C6A667');
        hull.addColorStop(1, '#00552B');
        ctx.fillStyle = hull;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(20, 12);
        ctx.lineTo(8, 16);
        ctx.lineTo(0, 10);
        ctx.lineTo(-8, 16);
        ctx.lineTo(-20, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cockpit Canopy
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(0, -4, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particles & Popups
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const f of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.3));
        ctx.font = '900 14px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishGame]);

  const handleSelectTrack = (tId: BgmTrackId) => {
    setBgmTrack(tId);
    stereoArcadeAudio.switchTrack(tId);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    stereoArcadeAudio.setMuted(next);
  };

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, score);
      setClaimed(true);
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoPrize = () => {
    if (!rewards.length) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const qualified = score >= minScoreToWin;

  return (
    <div className="relative flex flex-col items-center gap-2.5 w-full max-w-[460px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={handleSelectTrack}
        onToggleMute={handleToggleMute}
      />

      {/* HUD */}
      <div className="w-full grid grid-cols-4 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Đợt / Súng' : 'Wave / Gun'}</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">
            W{wave} · L{weaponLvl}
          </div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Giáp' : 'Hull'}</div>
          <div className="font-mono text-sm font-black text-rose-400 tabular-nums">{hp}/5 ♥</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Nova Pulse Energy Bar */}
      <div className="w-full flex items-center gap-2">
        <div className="flex-1 bg-[#041C12] border border-white/10 rounded-full h-3.5 overflow-hidden relative">
          <div
            className="h-full transition-all duration-150 rounded-full"
            style={{
              width: `${novaCharge}%`,
              background: novaCharge >= 100 ? 'linear-gradient(90deg,#38BDF8,#C084FC,#FDE047)' : '#334155',
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black tracking-wider text-white">
            NOVA PULSE {novaCharge}%
          </span>
        </div>
        <button
          type="button"
          onClick={fireNovaPulse}
          disabled={phase !== 'playing' || novaCharge < 100}
          className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-sky-400 to-amber-300 text-[#09120E] text-xs font-black inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Zap className="w-3.5 h-3.5" />
          NOVA
        </button>
      </div>

      {/* Starfield Canvas */}
      <div className="relative w-full aspect-[440/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#020812]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            stateRef.current.pointerDown = true;
            movePointer(e);
          }}
          onPointerMove={(e) => {
            if (stateRef.current.pointerDown || e.pointerType === 'mouse') movePointer(e);
          }}
          onPointerUp={() => {
            stateRef.current.pointerDown = false;
          }}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/84 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-[#C6A667] flex items-center justify-center shadow-lg mb-3">
              <Rocket className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-[#FDE68A]">ROAR ASTRO BLASTER</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[310px] leading-relaxed">
              {isVi
                ? `Lái Chiến Cơ Hoàng Kim tự động bắn Plasma, ăn lõi [P] nâng pháo 5 tia, [S] hồi khiên, nhấn NOVA (Space) quét sạch đạn & tiêu diệt Chiến Hạm BOSS! Đạt ${minScoreToWin} điểm nhận quà.`
                : `Pilot the ROAR Golden Interceptor with auto-fire plasma, collect [P] weapon upgrades & [S] shields, unleash NOVA Pulse (Space) & defeat Dreadnought Bosses!`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Xuất kích thiên hà' : 'Launch Mission'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'CHIẾN THẦN THIÊN HÀ!' : 'GALAXY ACE!') : (isVi ? 'CHIẾN CƠ HẠ CÁNH' : 'MISSION OVER')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi
                  ? `Chinh phục Wave ${wave} · Mở hộp quà ROAR ngay!`
                  : `Reached Wave ${wave} · Claim your ROAR prize!`
                : isVi
                  ? `Cần tối thiểu ${minScoreToWin} điểm để nhận quà thật.`
                  : `Reach at least ${minScoreToWin} pts to claim a real reward.`}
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
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={handleDemoPrize}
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
                {isVi ? 'Bay lại' : 'Fly Again'}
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

      {/* Quick Legend */}
      <div className="w-full flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
        <span className="inline-flex items-center gap-1">
          <Shield className="w-3.5 h-3.5 text-sky-500" />
          {isVi ? '[P] Pháo Lv.4 · [S] Khiên · [N] Nova Pulse' : '[P] Lv.4 Gun · [S] Shield · [N] Nova'}
        </span>
        <span>{isVi ? 'Chạm kéo hoặc WASD' : 'Drag or WASD'}</span>
      </div>
    </div>
  );
};
