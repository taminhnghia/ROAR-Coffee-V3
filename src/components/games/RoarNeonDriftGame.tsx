import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { nextGenAudio } from './RoarNextGenAudio';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarNeonDriftGameProps {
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
const HORIZON_Y = 178;
const LANES = [-0.72, 0, 0.72];

interface TrafficCar {
  id: number;
  lane: number;
  z: number;
  speed: number;
  color: string;
  accent: string;
  type: 'sedan' | 'truck' | 'turbo';
  passed: boolean;
}

interface RoadPickup {
  id: number;
  lane: number;
  z: number;
  kind: 'bean' | 'nitro' | 'shield';
  collected: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  glow?: boolean;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  scale?: number;
}

interface SkidPoint {
  x: number;
  y: number;
  alpha: number;
  nitro: boolean;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

const STARS: Star[] = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 97 + 23) % (W - 12)) + 6,
  y: ((i * 53 + 11) % (HORIZON_Y - 38)) + 8,
  r: (i % 3) * 0.65 + 0.65,
  phase: i * 0.73,
  speed: 1.5 + (i % 4) * 0.6,
}));

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export const RoarNeonDriftGame: React.FC<RoarNeonDriftGameProps> = ({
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
  const [speedKmh, setSpeedKmh] = useState(140);
  const [nitroPct, setNitroPct] = useState(40);
  const [combo, setCombo] = useState(0);
  const [shieldActive, setShieldActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    playerX: 0,
    targetX: 0,
    steerVel: 0,
    tilt: 0,
    distance: 0,
    score: 0,
    baseSpeed: 0.74,
    nitro: 40,
    nitroTimer: 0,
    shield: false,
    combo: 0,
    nearMisses: 0,
    roadOffset: 0,
    curvePhase: 0,
    shake: 0,
    flash: 0,
    hitstop: 0,
    spawnCarTimer: 0.7,
    spawnItemTimer: 0.45,
    nextId: 1,
    traffic: [] as TrafficCar[],
    pickups: [] as RoadPickup[],
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    floats: [] as FloatText[],
    skids: [] as SkidPoint[],
    keys: { left: false, right: false },
    pointerActive: false,
    pointerStartX: 0,
    playerStartX: 0,
    elapsed: 0,
  });

  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const isViRef = useRef(isVi);
  isViRef.current = isVi;
  const onSaveProgressRef = useRef(onSaveProgress);
  onSaveProgressRef.current = onSaveProgress;
  const savedMaxLevelRef = useRef(Number(savedProgress?.max_level || 1));
  savedMaxLevelRef.current = Number(savedProgress?.max_level || 1);

  useEffect(() => {
    if (savedProgress?.best_score && savedProgress.best_score > bestScoreRef.current) {
      setBestScore(savedProgress.best_score);
    }
  }, [savedProgress?.best_score]);

  const project = (lane: number, z: number, curveOffset: number) => {
    const p = Math.pow(1 - z, 1.85);
    const y = HORIZON_Y + p * (H - HORIZON_Y);
    const halfRoadW = 28 + p * 184;
    const curveShift = curveOffset * z * z * 115;
    const x = W / 2 + curveShift + lane * halfRoadW;
    const scale = 0.16 + p * 0.94;
    return { x, y, scale, halfRoadW, p };
  };

  const spawnBurst = (x: number, y: number, color: string, count = 18, speedMul = 1) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = (55 + Math.random() * 195) * speedMul;
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        size: 2.2 + Math.random() * 3.8,
        glow: true,
      });
    }
  };

  const spawnShockwave = (x: number, y: number, color: string, maxR = 88) => {
    stateRef.current.shockwaves.push({
      x,
      y,
      r: 8,
      maxR,
      life: 0.36,
      maxLife: 0.36,
      color,
    });
  };

  const spawnFloat = (x: number, y: number, text: string, color: string, scale = 1) => {
    stateRef.current.floats.push({ x, y, text, color, life: 1.05, scale });
  };

  const finishGame = useCallback((finalScore: number) => {
    const s = stateRef.current;
    s.phase = 'gameover';
    setPhase('gameover');
    setScore(finalScore);
    const newBest = Math.max(bestScoreRef.current, finalScore);
    setBestScore(newBest);
    onSaveProgressRef.current?.({
      currentLevel: Math.max(1, Math.floor(finalScore / 500) + 1),
      maxLevel: Math.max(savedMaxLevelRef.current, Math.floor(finalScore / 500) + 1),
      bestScore: newBest,
    });
    if (finalScore >= minScoreToWin) {
      nextGenAudio.victory();
      setShowFx(true);
      window.setTimeout(() => setShowFx(false), 3200);
    }
  }, [minScoreToWin]);

  const finishGameRef = useRef(finishGame);
  finishGameRef.current = finishGame;

  const activateNitro = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    if (s.nitro >= 30 && s.nitroTimer <= 0) {
      s.nitroTimer = 3.2;
      s.nitro = Math.max(0, s.nitro - 32);
      s.shake = Math.max(s.shake, 7);
      s.flash = 0.22;
      nextGenAudio.driftNitro();
      const px = W / 2 + s.playerX * 150;
      spawnBurst(px, H - 70, '#FDE047', 26, 1.25);
      spawnShockwave(px, H - 82, '#F59E0B', 110);
      spawnFloat(px, H - 142, 'NITRO OVERDRIVE x2!', '#FDE047', 1.15);
      setNitroPct(Math.round(s.nitro));
    }
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.playerX = 0;
    s.targetX = 0;
    s.steerVel = 0;
    s.tilt = 0;
    s.distance = 0;
    s.score = 0;
    s.baseSpeed = 0.74;
    s.nitro = 45;
    s.nitroTimer = 0;
    s.shield = false;
    s.combo = 0;
    s.nearMisses = 0;
    s.roadOffset = 0;
    s.curvePhase = 0;
    s.shake = 0;
    s.flash = 0;
    s.hitstop = 0;
    s.spawnCarTimer = 0.75;
    s.spawnItemTimer = 0.35;
    s.traffic = [];
    s.pickups = [];
    s.particles = [];
    s.shockwaves = [];
    s.floats = [];
    s.skids = [];
    s.elapsed = 0;
    setPhase('playing');
    setScore(0);
    setSpeedKmh(150);
    setNitroPct(45);
    setCombo(0);
    setShieldActive(false);
    setClaimed(false);
    setClaimError('');
    nextGenAudio.driftNitro();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        s.keys.left = true;
        if (s.phase === 'playing') e.preventDefault();
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        s.keys.right = true;
        if (s.phase === 'playing') e.preventDefault();
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        if (s.phase === 'playing') {
          e.preventDefault();
          activateNitro();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') s.keys.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') s.keys.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activateNitro]);

  // Main 60fps loop — mounts ONCE (zero flicker/restart)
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
    let hudTick = 0;

    const tick = (now: number) => {
      const rawDt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;

      if (s.hitstop > 0) {
        s.hitstop = Math.max(0, s.hitstop - rawDt);
      }
      const dt = s.hitstop > 0 ? rawDt * 0.14 : rawDt;
      s.elapsed += dt;

      const isNitro = s.nitroTimer > 0;
      const effSpeed =
        s.phase === 'playing'
          ? (s.baseSpeed + Math.min(0.95, s.elapsed * 0.017)) * (isNitro ? 1.65 : 1)
          : 0.28;

      s.roadOffset = (s.roadOffset + dt * effSpeed * 4.4) % 1;
      s.curvePhase += dt * (s.phase === 'playing' ? 0.58 : 0.24);
      const curve = Math.sin(s.curvePhase) * 0.62 + Math.sin(s.curvePhase * 0.42) * 0.25;

      if (s.phase === 'playing') {
        // Steering physics
        if (s.keys.left) s.targetX = Math.max(-0.88, s.targetX - dt * 2.5);
        if (s.keys.right) s.targetX = Math.min(0.88, s.targetX + dt * 2.5);
        const diff = s.targetX - s.playerX;
        s.playerX += diff * Math.min(1, dt * 13);
        s.tilt = Math.max(-0.26, Math.min(0.26, diff * 1.15));

        // Distance & passive score
        s.distance += dt * effSpeed * 125;
        s.score += dt * (isNitro ? 72 : 34);
        if (isNitro) {
          s.nitroTimer = Math.max(0, s.nitroTimer - dt);
        } else {
          s.nitro = Math.min(100, s.nitro + dt * 4.6);
        }

        // Tire skid & cornering sparks
        const pCarX = W / 2 + s.playerX * 152;
        if (Math.abs(diff) > 0.07 || isNitro) {
          s.skids.push({ x: pCarX - 20, y: H - 56, alpha: 0.72, nitro: isNitro });
          s.skids.push({ x: pCarX + 20, y: H - 56, alpha: 0.72, nitro: isNitro });
          if (Math.random() < (isNitro ? 0.9 : 0.55)) {
            s.particles.push({
              x: pCarX + (Math.random() > 0.5 ? 20 : -20),
              y: H - 52,
              vx: -diff * 95 + (Math.random() - 0.5) * 40,
              vy: 75 + Math.random() * 90,
              life: 0.28 + Math.random() * 0.16,
              maxLife: 0.44,
              color: isNitro ? '#38BDF8' : '#FDE047',
              size: isNitro ? 3.2 : 2.3,
              glow: true,
            });
          }
        }
        for (let i = s.skids.length - 1; i >= 0; i--) {
          s.skids[i].y += dt * effSpeed * 420;
          s.skids[i].alpha -= dt * 1.45;
          if (s.skids[i].alpha <= 0 || s.skids[i].y > H + 20) s.skids.splice(i, 1);
        }

        // Fair Traffic Spawning (never blocks all 3 lanes & avoids overlapping)
        s.spawnCarTimer -= dt;
        if (s.spawnCarTimer <= 0) {
          const nearHorizonCars = s.traffic.filter((c) => c.z > 0.72);
          const occupiedLanes = new Set(nearHorizonCars.map((c) => c.lane));
          const freeLanes = LANES.filter((l) => !occupiedLanes.has(l));
          if (freeLanes.length >= 2 || (freeLanes.length === 1 && nearHorizonCars.length < 2)) {
            const lane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
            const palette = [
              { color: '#EF4444', accent: '#FCA5A5', type: 'sedan' as const },
              { color: '#3B82F6', accent: '#93C5FD', type: 'turbo' as const },
              { color: '#A855F7', accent: '#E9D5FF', type: 'sedan' as const },
              { color: '#F97316', accent: '#FED7AA', type: 'truck' as const },
            ];
            const pick = palette[Math.floor(Math.random() * palette.length)];
            s.traffic.push({
              id: s.nextId++,
              lane,
              z: 0.99,
              speed: 0.25 + Math.random() * 0.22,
              color: pick.color,
              accent: pick.accent,
              type: pick.type,
              passed: false,
            });
          }
          s.spawnCarTimer = Math.max(0.42, 1.05 - s.elapsed * 0.011) * (0.82 + Math.random() * 0.36);
        }

        // Spawn collectibles in clear lanes
        s.spawnItemTimer -= dt;
        if (s.spawnItemTimer <= 0) {
          const lane = LANES[Math.floor(Math.random() * LANES.length)];
          const roll = Math.random();
          const kind: RoadPickup['kind'] = roll < 0.72 ? 'bean' : roll < 0.9 ? 'nitro' : 'shield';
          s.pickups.push({ id: s.nextId++, lane, z: 0.99, kind, collected: false });
          s.spawnItemTimer = 0.56 + Math.random() * 0.42;
        }

        // Update pickups
        for (let i = s.pickups.length - 1; i >= 0; i--) {
          const item = s.pickups[i];
          item.z -= dt * effSpeed * 0.74;
          if (!item.collected && item.z < 0.16 && item.z > -0.02 && Math.abs(item.lane - s.playerX) < 0.36) {
            item.collected = true;
            const proj = project(item.lane, Math.max(0.04, item.z), curve);
            if (item.kind === 'bean') {
              s.combo += 1;
              const pts = 35 + Math.min(s.combo, 12) * 8;
              s.score += pts;
              s.nitro = Math.min(100, s.nitro + 8);
              nextGenAudio.coin(s.combo);
              spawnBurst(proj.x, proj.y, '#FDE047', 14);
              spawnFloat(proj.x, proj.y - 16, `+${pts}`, '#FDE047');
            } else if (item.kind === 'nitro') {
              s.nitro = Math.min(100, s.nitro + 36);
              s.score += 65;
              nextGenAudio.driftNitro();
              spawnBurst(proj.x, proj.y, '#38BDF8', 22);
              spawnShockwave(proj.x, proj.y, '#38BDF8', 68);
              spawnFloat(proj.x, proj.y - 18, 'NITRO +36%', '#38BDF8', 1.08);
            } else {
              s.shield = true;
              setShieldActive(true);
              s.score += 90;
              nextGenAudio.mazePowerOrb();
              spawnBurst(proj.x, proj.y, '#34D399', 24);
              spawnShockwave(proj.x, proj.y, '#34D399', 76);
              spawnFloat(proj.x, proj.y - 18, isViRef.current ? 'KHIÊN ROAR!' : 'ROAR SHIELD!', '#34D399', 1.1);
            }
          }
          if (item.z < -0.08 || item.collected) s.pickups.splice(i, 1);
        }

        // Update traffic & collision / near-miss
        for (let i = s.traffic.length - 1; i >= 0; i--) {
          const car = s.traffic[i];
          car.z -= dt * Math.max(0.24, effSpeed - car.speed) * 0.74;

          if (car.z < 0.145 && car.z > 0.015) {
            const dx = Math.abs(car.lane - s.playerX);
            if (dx < 0.3) {
              const proj = project(car.lane, car.z, curve);
              if (isNitro) {
                s.traffic.splice(i, 1);
                s.score += 150;
                s.shake = 10;
                s.hitstop = 0.055;
                s.flash = 0.25;
                nextGenAudio.driftNearMiss(s.combo + 3);
                spawnBurst(proj.x, proj.y, '#F59E0B', 32, 1.35);
                spawnShockwave(proj.x, proj.y, '#FDE047', 105);
                spawnFloat(proj.x, proj.y - 26, 'NITRO SMASH +150!', '#FDE047', 1.2);
                continue;
              } else if (s.shield) {
                s.shield = false;
                setShieldActive(false);
                s.traffic.splice(i, 1);
                s.shake = 10;
                s.hitstop = 0.06;
                s.flash = 0.22;
                nextGenAudio.driftCrash();
                spawnBurst(proj.x, proj.y, '#34D399', 30, 1.25);
                spawnShockwave(proj.x, proj.y, '#34D399', 100);
                spawnFloat(proj.x, proj.y - 24, isViRef.current ? 'KHIÊN ĐỠ ĐÒN!' : 'SHIELD SAVED!', '#34D399', 1.15);
                continue;
              } else {
                s.shake = 18;
                s.flash = 0.45;
                nextGenAudio.driftCrash();
                spawnBurst(proj.x, proj.y, '#EF4444', 36, 1.4);
                spawnShockwave(proj.x, proj.y, '#EF4444', 115);
                finishGameRef.current(Math.round(s.score));
                break;
              }
            } else if (!car.passed && dx < 0.56) {
              car.passed = true;
              s.nearMisses += 1;
              s.combo += 1;
              const bonus = 80 + Math.min(s.combo, 10) * 18;
              s.score += bonus;
              s.nitro = Math.min(100, s.nitro + 16);
              s.shake = Math.max(s.shake, 4);
              nextGenAudio.driftNearMiss(s.combo);
              const proj = project(s.playerX, 0.08, curve);
              spawnBurst(proj.x, proj.y - 18, '#38BDF8', 16);
              spawnShockwave(proj.x, proj.y - 14, '#38BDF8', 60);
              spawnFloat(
                proj.x,
                proj.y - 46,
                `${isViRef.current ? 'LÁCH SÁT' : 'NEAR MISS'} x${s.combo} +${bonus}`,
                '#38BDF8',
                1.08
              );
            }
          }
          if (car.z < -0.1) s.traffic.splice(i, 1);
        }

        // HUD throttle
        hudTick += dt;
        if (hudTick > 0.08) {
          hudTick = 0;
          setScore(Math.round(s.score));
          setSpeedKmh(Math.round(135 + effSpeed * 165));
          setNitroPct(Math.round(s.nitro));
          setCombo(s.combo);
        }
      }

      // Particles, shockwaves & floats
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const sw = s.shockwaves[i];
        sw.life -= dt;
        const t = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.r = 8 + (sw.maxR - 8) * (1 - Math.pow(1 - t, 3));
        if (sw.life <= 0) s.shockwaves.splice(i, 1);
      }
      for (let i = s.floats.length - 1; i >= 0; i--) {
        s.floats[i].y -= 48 * dt;
        s.floats[i].life -= dt;
        if (s.floats[i].life <= 0) s.floats.splice(i, 1);
      }
      s.shake = Math.max(0, s.shake - dt * 32);
      s.flash = Math.max(0, s.flash - dt * 1.9);

      // ======================== AAA RENDER ========================
      ctx.save();
      if (s.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake * 0.7);
      }

      // 1. Deep Synthwave Highland Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 12);
      skyGrad.addColorStop(0, '#020B07');
      skyGrad.addColorStop(0.42, '#042317');
      skyGrad.addColorStop(0.78, '#08412A');
      skyGrad.addColorStop(1, isNitro ? '#7C2D12' : '#42290A');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, HORIZON_Y + 12);

      // Twinkling Starfield
      for (const st of STARS) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(s.elapsed * st.speed + st.phase));
        ctx.fillStyle = `rgba(254, 243, 199, ${tw * 0.85})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Retro Scanlined Highland Golden Sun + Atmospheric Halo
      const sunX = W / 2 + curve * 36;
      const sunY = HORIZON_Y - 12;
      const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 130);
      halo.addColorStop(0, isNitro ? 'rgba(251,146,60,0.48)' : 'rgba(245,158,11,0.34)');
      halo.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, 54, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const sunGrad = ctx.createLinearGradient(sunX, sunY - 54, sunX, sunY);
      sunGrad.addColorStop(0, '#FEF08A');
      sunGrad.addColorStop(0.55, '#F59E0B');
      sunGrad.addColorStop(1, '#EA580C');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(sunX - 60, sunY - 60, 120, 65);
      // Scanline cuts
      ctx.fillStyle = 'rgba(4, 35, 23, 0.55)';
      for (let sy = sunY - 8; sy > sunY - 46; sy -= 7) {
        ctx.fillRect(sunX - 60, sy, 120, 2.2);
      }
      ctx.restore();

      // 3. Dual Parallax Highland Mountain Ranges
      ctx.fillStyle = '#031C12';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y);
      for (let mx = 0; mx <= W + 40; mx += 36) {
        const mh = 18 + Math.sin(mx * 0.02 + curve * 1.1) * 16 + Math.cos(mx * 0.045) * 11;
        ctx.lineTo(mx, HORIZON_Y - Math.max(4, mh));
      }
      ctx.lineTo(W, HORIZON_Y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#052B1B';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y);
      for (let mx = 0; mx <= W + 30; mx += 28) {
        const mh = 8 + Math.sin(mx * 0.032 + curve * 2.1 + 1.4) * 10 + Math.cos(mx * 0.07) * 6;
        ctx.lineTo(mx, HORIZON_Y - Math.max(2, mh));
      }
      ctx.lineTo(W, HORIZON_Y);
      ctx.closePath();
      ctx.fill();

      // Distant city skyline lights on horizon
      for (let cx = 20; cx < W - 20; cx += 18) {
        const bh = 4 + ((cx * 17) % 12);
        ctx.fillStyle = 'rgba(198,166,103,0.16)';
        ctx.fillRect(cx + curve * 16, HORIZON_Y - bh, 8, bh);
      }

      // 4. Ground & Perspective Highway
      const groundGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
      groundGrad.addColorStop(0, '#02160E');
      groundGrad.addColorStop(1, '#010A06');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

      const segs = 34;
      for (let i = segs - 1; i >= 0; i--) {
        const z1 = (i + 1) / segs;
        const z0 = i / segs;
        const a = project(0, z1, curve);
        const b = project(0, z0, curve);
        const stripe = Math.floor((z0 * 14 + s.roadOffset * 2) % 2) === 0;

        // Subtle desert/terrain perspective grid bands
        if (stripe) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.05)';
          ctx.fillRect(0, a.y, W, Math.max(1, b.y - a.y));
        }

        // Asphalt polygon
        ctx.fillStyle = stripe ? '#0C1613' : '#111E1A';
        ctx.beginPath();
        ctx.moveTo(a.x - a.halfRoadW, a.y);
        ctx.lineTo(a.x + a.halfRoadW, a.y);
        ctx.lineTo(b.x + b.halfRoadW, b.y + 1);
        ctx.lineTo(b.x - b.halfRoadW, b.y + 1);
        ctx.closePath();
        ctx.fill();

        // Wet-asphalt sunset specular reflection strip down center
        ctx.fillStyle = isNitro ? 'rgba(56, 189, 248, 0.07)' : 'rgba(245, 158, 11, 0.045)';
        ctx.beginPath();
        ctx.moveTo(a.x - a.halfRoadW * 0.25, a.y);
        ctx.lineTo(a.x + a.halfRoadW * 0.25, a.y);
        ctx.lineTo(b.x + b.halfRoadW * 0.25, b.y + 1);
        ctx.lineTo(b.x - b.halfRoadW * 0.25, b.y + 1);
        ctx.closePath();
        ctx.fill();

        // Neon Emerald & Gold Curbs
        const curbW1 = Math.max(2, a.halfRoadW * 0.068);
        const curbW2 = Math.max(2, b.halfRoadW * 0.068);
        ctx.fillStyle = stripe ? (isNitro ? '#38BDF8' : '#10B981') : '#C6A667';
        ctx.beginPath();
        ctx.moveTo(a.x - a.halfRoadW - curbW1, a.y);
        ctx.lineTo(a.x - a.halfRoadW, a.y);
        ctx.lineTo(b.x - b.halfRoadW, b.y + 1);
        ctx.lineTo(b.x - b.halfRoadW - curbW2, b.y + 1);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(a.x + a.halfRoadW, a.y);
        ctx.lineTo(a.x + a.halfRoadW + curbW1, a.y);
        ctx.lineTo(b.x + b.halfRoadW + curbW2, b.y + 1);
        ctx.lineTo(b.x + b.halfRoadW, b.y + 1);
        ctx.closePath();
        ctx.fill();

        // Lane Dividers
        if (stripe) {
          ctx.strokeStyle = isNitro ? 'rgba(56,189,248,0.65)' : 'rgba(253,224,71,0.5)';
          ctx.lineWidth = Math.max(1, b.scale * 2.6);
          for (const div of [-0.36, 0.36]) {
            const p1 = project(div, z1, curve);
            const p2 = project(div, z0, curve);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }

      // 5. Roadside Neon Lamp-Posts & Glowing ROAR Gantry Arches
      for (let i = 5; i >= 0; i--) {
        const z = ((i + (1 - s.roadOffset)) / 6) % 1;
        if (z < 0.04 || z > 0.96) continue;
        const leftPost = project(-1.26, z, curve);
        const rightPost = project(1.26, z, curve);
        const hPost = leftPost.scale * 118;
        const alpha = Math.min(1, (1 - z) * 1.4);

        ctx.strokeStyle = `rgba(16, 185, 129, ${alpha * 0.65})`;
        ctx.lineWidth = Math.max(1.2, leftPost.scale * 3.2);
        // Left & right poles
        ctx.beginPath();
        ctx.moveTo(leftPost.x, leftPost.y);
        ctx.lineTo(leftPost.x, leftPost.y - hPost);
        ctx.moveTo(rightPost.x, rightPost.y);
        ctx.lineTo(rightPost.x, rightPost.y - hPost);
        ctx.stroke();

        // Overhead glowing arch every alternate pair
        if (i % 2 === 0) {
          ctx.strokeStyle = isNitro
            ? `rgba(56, 189, 248, ${alpha * 0.5})`
            : `rgba(198, 166, 103, ${alpha * 0.42})`;
          ctx.lineWidth = Math.max(1, leftPost.scale * 2.5);
          ctx.beginPath();
          ctx.moveTo(leftPost.x, leftPost.y - hPost);
          ctx.quadraticCurveTo(
            (leftPost.x + rightPost.x) / 2,
            leftPost.y - hPost - leftPost.scale * 22,
            rightPost.x,
            rightPost.y - hPost
          );
          ctx.stroke();
        }

        // Lamp glow orbs
        const lampColor = isNitro ? `rgba(56,189,248,${alpha})` : `rgba(253,224,71,${alpha})`;
        ctx.fillStyle = lampColor;
        for (const lx of [leftPost.x, rightPost.x]) {
          ctx.beginPath();
          ctx.arc(lx, leftPost.y - hPost, Math.max(1.5, leftPost.scale * 4.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Tire Skid Trails
      for (const sk of s.skids) {
        ctx.fillStyle = sk.nitro
          ? `rgba(56, 189, 248, ${sk.alpha * 0.55})`
          : `rgba(253, 224, 71, ${sk.alpha * 0.35})`;
        ctx.fillRect(sk.x - 2, sk.y, 4, 10);
      }

      // 7. Depth-Sorted Pickups & Traffic Cars
      const renderList: Array<{ z: number; draw: () => void }> = [];

      for (const item of s.pickups) {
        if (item.z < 0 || item.z > 0.98) continue;
        renderList.push({
          z: item.z,
          draw: () => {
            const p = project(item.lane, item.z, curve);
            const r = Math.max(5, 16 * p.scale);
            const bob = Math.sin(s.elapsed * 7 + item.id) * 5 * p.scale;

            // Ground glow reflection
            ctx.fillStyle =
              item.kind === 'bean'
                ? 'rgba(253,224,71,0.22)'
                : item.kind === 'nitro'
                  ? 'rgba(56,189,248,0.25)'
                  : 'rgba(52,211,153,0.25)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 2, r * 1.15, r * 0.38, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(p.x, p.y - r * 1.15 + bob);
            ctx.shadowColor = item.kind === 'bean' ? '#FDE047' : item.kind === 'nitro' ? '#38BDF8' : '#34D399';
            ctx.shadowBlur = 14;
            if (item.kind === 'bean') {
              const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
              g.addColorStop(0, '#FEF08A');
              g.addColorStop(0.55, '#F59E0B');
              g.addColorStop(1, '#92400E');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.ellipse(0, 0, r * 0.85, r * 1.08, 0.28, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#451A03';
              ctx.lineWidth = Math.max(1, 2 * p.scale);
              ctx.beginPath();
              ctx.moveTo(0, -r * 0.8);
              ctx.quadraticCurveTo(r * 0.28, 0, 0, r * 0.8);
              ctx.stroke();
            } else if (item.kind === 'nitro') {
              ctx.fillStyle = '#0EA5E9';
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#E0F2FE';
              ctx.lineWidth = Math.max(1, 1.8 * p.scale);
              ctx.stroke();
              ctx.fillStyle = '#FEF08A';
              ctx.font = `bold ${Math.max(8, Math.round(r * 1.15))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('⚡', 0, 1);
            } else {
              ctx.fillStyle = '#10B981';
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#D1FAE5';
              ctx.lineWidth = Math.max(1, 2 * p.scale);
              ctx.stroke();
              ctx.fillStyle = '#FFFFFF';
              ctx.font = `bold ${Math.max(8, Math.round(r * 1.05))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('★', 0, 1);
            }
            ctx.restore();
          },
        });
      }

      for (const car of s.traffic) {
        if (car.z < 0 || car.z > 0.98) continue;
        renderList.push({
          z: car.z,
          draw: () => {
            const p = project(car.lane, car.z, curve);
            const cw = (car.type === 'truck' ? 76 : 64) * p.scale;
            const ch = (car.type === 'truck' ? 56 : 42) * p.scale;
            ctx.save();
            ctx.translate(p.x, p.y);

            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.beginPath();
            ctx.ellipse(0, 2, cw * 0.62, ch * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();

            // Rear wheels
            ctx.fillStyle = '#090D0B';
            ctx.fillRect(-cw * 0.5, -ch * 0.28, cw * 0.16, ch * 0.32);
            ctx.fillRect(cw * 0.34, -ch * 0.28, cw * 0.16, ch * 0.32);

            // Body with metallic gradient
            const cg = ctx.createLinearGradient(0, -ch, 0, 0);
            cg.addColorStop(0, car.accent);
            cg.addColorStop(0.45, car.color);
            cg.addColorStop(1, '#111827');
            ctx.fillStyle = cg;
            drawRoundedRect(ctx, -cw / 2, -ch, cw, ch * 0.9, 6 * p.scale);
            ctx.fill();

            // Cabin windshield
            ctx.fillStyle = '#09111A';
            drawRoundedRect(ctx, -cw * 0.34, -ch * 0.88, cw * 0.68, ch * 0.34, 4 * p.scale);
            ctx.fill();

            // Glowing crimson taillights + brake reflection
            ctx.shadowColor = '#EF4444';
            ctx.shadowBlur = 12 * p.scale;
            ctx.fillStyle = '#FF4D4F';
            ctx.fillRect(-cw * 0.44, -ch * 0.4, cw * 0.22, ch * 0.15);
            ctx.fillRect(cw * 0.22, -ch * 0.4, cw * 0.22, ch * 0.15);
            ctx.restore();
          },
        });
      }

      renderList.sort((a, b) => b.z - a.z);
      for (const r of renderList) r.draw();

      // 8. ROAR GT Supercar (Player) + Volumetric Headlights + Metallic Clearcoat
      const playerProj = project(s.playerX, 0.06, curve);
      ctx.save();
      ctx.translate(playerProj.x, H - 64);
      ctx.rotate(s.tilt);

      // Volumetric twin headlight cones
      const beamGrad = ctx.createLinearGradient(0, -48, 0, -210);
      beamGrad.addColorStop(0, isNitro ? 'rgba(56,189,248,0.34)' : 'rgba(254,240,138,0.26)');
      beamGrad.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(-68, -210);
      ctx.lineTo(68, -210);
      ctx.lineTo(26, -42);
      ctx.closePath();
      ctx.fill();

      // Underglow & contact shadow
      ctx.shadowColor = isNitro ? '#38BDF8' : '#10B981';
      ctx.shadowBlur = isNitro ? 30 : 18;
      ctx.fillStyle = isNitro ? 'rgba(56,189,248,0.38)' : 'rgba(16,185,129,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 46, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Wide racing tires
      ctx.fillStyle = '#070A09';
      drawRoundedRect(ctx, -40, -18, 12, 24, 3);
      ctx.fill();
      drawRoundedRect(ctx, 28, -18, 12, 24, 3);
      ctx.fill();

      // Supercar sculpted chassis
      const bodyGrad = ctx.createLinearGradient(-34, -56, 34, 8);
      bodyGrad.addColorStop(0, '#047857');
      bodyGrad.addColorStop(0.5, '#00552B');
      bodyGrad.addColorStop(1, '#022C19');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.lineTo(-32, -26);
      ctx.lineTo(-22, -48);
      ctx.lineTo(22, -48);
      ctx.lineTo(32, -26);
      ctx.lineTo(36, 4);
      ctx.closePath();
      ctx.fill();

      // Gold metallic trim & center racing stripe
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(-4, -47, 8, 49);

      // Glossy tinted canopy
      const glassGrad = ctx.createLinearGradient(0, -40, 0, -16);
      glassGrad.addColorStop(0, '#1E293B');
      glassGrad.addColorStop(1, '#020617');
      ctx.fillStyle = glassGrad;
      drawRoundedRect(ctx, -20, -39, 40, 20, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-14, -35);
      ctx.lineTo(10, -35);
      ctx.stroke();

      // Rear Carbon Wing Spoiler
      ctx.fillStyle = '#0B1310';
      drawRoundedRect(ctx, -37, -14, 74, 8, 3);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // LED Tail Light Bar
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 16;
      ctx.fillStyle = isNitro ? '#38BDF8' : '#FDE047';
      ctx.fillRect(-30, -3, 20, 5.5);
      ctx.fillRect(10, -3, 20, 5.5);
      ctx.shadowBlur = 0;

      // Twin Exhaust Flames
      const flameH = isNitro ? 28 + Math.random() * 20 : 8 + Math.random() * 6;
      const flameGrad = ctx.createLinearGradient(0, 4, 0, 4 + flameH);
      flameGrad.addColorStop(0, '#FFFFFF');
      flameGrad.addColorStop(0.4, isNitro ? '#38BDF8' : '#FDE047');
      flameGrad.addColorStop(1, isNitro ? 'rgba(14,165,233,0)' : 'rgba(234,88,12,0)');
      ctx.fillStyle = flameGrad;
      for (const ex of [-16, 16]) {
        ctx.beginPath();
        ctx.moveTo(ex - 6, 4);
        ctx.lineTo(ex + 6, 4);
        ctx.lineTo(ex, 4 + flameH);
        ctx.closePath();
        ctx.fill();
      }

      // Shield Hexagonal Energy Aura
      if (s.shield) {
        const pulse = 0.72 + 0.28 * Math.sin(s.elapsed * 9);
        ctx.strokeStyle = `rgba(52, 211, 153, ${pulse})`;
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#34D399';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.ellipse(0, -18, 48, 38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.restore();

      // 9. Nitro Warp-Speed Radial Tunnel Streaks
      if (isNitro) {
        ctx.strokeStyle = 'rgba(56,189,248,0.42)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 18; k++) {
          const ang = (k / 18) * Math.PI * 2 + s.elapsed * 2.2;
          const r1 = 120 + ((s.elapsed * 320 + k * 41) % 140);
          const r2 = r1 + 64;
          ctx.beginPath();
          ctx.moveTo(W / 2 + Math.cos(ang) * r1, H * 0.45 + Math.sin(ang) * r1);
          ctx.lineTo(W / 2 + Math.cos(ang) * r2, H * 0.45 + Math.sin(ang) * r2);
          ctx.stroke();
        }
      }

      // 10. Shockwaves, Glowing Particles & Floating Popups
      for (const sw of s.shockwaves) {
        const a = Math.max(0, sw.life / sw.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3.5 * a;
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of s.particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.glow) {
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const fl of s.floats) {
        ctx.save();
        const alpha = Math.min(1, fl.life * 1.4);
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${Math.round(14 * (fl.scale || 1))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3.5;
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // Impact / Nitro Screen Flash
      if (s.flash > 0.01) {
        ctx.fillStyle = isNitro ? `rgba(56,189,248,${s.flash})` : `rgba(255,255,255,${s.flash})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xNorm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    s.pointerActive = true;
    s.pointerStartX = xNorm;
    s.playerStartX = s.targetX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.pointerActive || s.phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xNorm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    s.targetX = Math.max(-0.88, Math.min(0.88, s.playerStartX + (xNorm - s.pointerStartX) * 1.45));
  };

  const handlePointerUp = () => {
    stateRef.current.pointerActive = false;
  };

  const handleClaim = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.ok !== false) {
        setClaimed(true);
      }
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Could not claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoPrize = () => {
    if (!rewards.length) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const toggleMute = () => {
    nextGenAudio.muted = !muted;
    setMuted(!muted);
  };

  const qualified = score >= minScoreToWin;

  return (
    <div className="relative flex flex-col items-center gap-3 w-full max-w-[460px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      {/* Telemetry HUD */}
      <div className="w-full grid grid-cols-4 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Tốc độ' : 'Speed'}</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">{speedKmh}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">Combo</div>
          <div className="font-mono text-sm font-black text-sky-400 tabular-nums">x{Math.max(1, combo)}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Nitro Bar & Controls */}
      <div className="w-full flex items-center gap-2 px-1">
        <div className="flex-1 bg-[#041C12] border border-white/10 rounded-full h-3.5 overflow-hidden relative">
          <div
            className="h-full transition-all duration-150 rounded-full"
            style={{
              width: `${Math.min(100, nitroPct)}%`,
              background: nitroPct >= 30 ? 'linear-gradient(90deg,#0EA5E9,#38BDF8,#FDE047)' : '#475569',
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black tracking-wider text-white drop-shadow">
            NITRO {nitroPct}% {shieldActive ? '• SHIELD ON' : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={activateNitro}
          disabled={phase !== 'playing' || nitroPct < 30}
          className="px-3 py-1 rounded-lg bg-gradient-to-r from-sky-500 to-amber-400 text-[#09120E] text-xs font-black inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shadow-sm"
        >
          <Zap className="w-3.5 h-3.5" />
          NITRO
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label="Toggle sound"
          className="p-1.5 rounded-lg bg-[#041C12] border border-white/15 text-white/80 hover:text-white cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* 3D Perspective Highway Canvas */}
      <div className="relative w-full aspect-[440/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#020C08]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/80 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#C6A667] to-[#00552B] flex items-center justify-center shadow-lg mb-3">
              <Flame className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-[#FDE68A]">ROAR NEON DRIFT TURBO</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[310px] leading-relaxed">
              {isVi
                ? `Vuốt ngang hoặc phím ← → để lách siêu xe, gom Hạt Vàng & nhấn NITRO húc văng xe cản! Đạt ${minScoreToWin} điểm để mở kho quà.`
                : `Swipe or press ← → to weave through traffic, collect Golden Beans & trigger NITRO to smash rivals! Reach ${minScoreToWin} pts to claim rewards.`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'BẮT ĐẦU ĐUA NGAY' : 'START DRIFT RACE'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'VỀ ĐÍCH ẤN TƯỢNG!' : 'TURBO VICTORY!') : (isVi ? 'KẾT THÚC CHẶNG ĐUA' : 'RACE OVER')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">{score} {isVi ? 'điểm' : 'pts'}</div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi
                  ? `Đạt mốc ${minScoreToWin} điểm — Mở hộp quà ROAR ngay!`
                  : `Cleared ${minScoreToWin} pts — Claim your ROAR prize!`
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
                {isVi ? 'Đua lại' : 'Race Again'}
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

      {/* Quick Mobile Steering Buttons */}
      <div className="w-full grid grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={() => { stateRef.current.keys.left = true; }}
          onPointerUp={() => { stateRef.current.keys.left = false; }}
          onPointerLeave={() => { stateRef.current.keys.left = false; }}
          className="py-2.5 rounded-xl bg-[#041C12] hover:bg-[#08301F] border border-[#C6A667]/30 text-white font-black text-xs cursor-pointer active:scale-95 transition-transform"
        >
          ◀ {isVi ? 'LÁI TRÁI' : 'LEFT'}
        </button>
        <button
          type="button"
          onClick={activateNitro}
          className="py-2.5 rounded-xl bg-gradient-to-r from-sky-500/90 to-amber-400/90 text-[#09120E] font-black text-xs cursor-pointer active:scale-95 transition-transform"
        >
          ⚡ NITRO
        </button>
        <button
          type="button"
          onPointerDown={() => { stateRef.current.keys.right = true; }}
          onPointerUp={() => { stateRef.current.keys.right = false; }}
          onPointerLeave={() => { stateRef.current.keys.right = false; }}
          className="py-2.5 rounded-xl bg-[#041C12] hover:bg-[#08301F] border border-[#C6A667]/30 text-white font-black text-xs cursor-pointer active:scale-95 transition-transform"
        >
          {isVi ? 'LÁI PHẢI' : 'RIGHT'} ▶
        </button>
      </div>
    </div>
  );
};
