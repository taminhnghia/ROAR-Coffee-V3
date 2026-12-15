import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarNeonSaberGameProps {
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
const HORIZON_Y = 126;
const STRIKE_Z = 0.88;

type SlashDir = 'left' | 'right' | 'up' | 'down';

interface BeatCube {
  id: number;
  lane: number; // 0..3
  z: number; // 0 (horizon) -> 1.05 (past player)
  kind: 'emerald' | 'gold' | 'bomb';
  dir: SlashDir;
  sliced: boolean;
  missed: boolean;
}

interface SplitHalf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
  life: number;
}

interface SlashTrail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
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

interface FloatPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const LANE_KEYS = ['A', 'S', 'D', 'F'];

function projectLane(lane: number, z: number): { x: number; y: number; size: number } {
  const eased = Math.pow(Math.max(0, z), 1.68);
  const spreadTop = 26;
  const spreadBot = 92;
  const laneNorm = lane - 1.5; // -1.5, -0.5, 0.5, 1.5
  const x = W / 2 + laneNorm * (spreadTop + (spreadBot - spreadTop) * eased);
  const y = HORIZON_Y + eased * (472 - HORIZON_Y);
  const size = 14 + eased * 48;
  return { x, y, size };
}

export const RoarNeonSaberGame: React.FC<RoarNeonSaberGameProps> = ({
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
  const [combo, setCombo] = useState(0);
  const [shieldHp, setShieldHp] = useState(5);
  const [wave, setWave] = useState(1);
  const [speedPreset, setSpeedPreset] = useState<0.8 | 1.0 | 1.25>(1.0);
  const [timeLeft, setTimeLeft] = useState(55);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('synthwave');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const speedPresetRef = useRef<0.8 | 1.0 | 1.25>(speedPreset);
  speedPresetRef.current = speedPreset;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    score: 0,
    combo: 0,
    maxCombo: 0,
    hp: 5,
    wave: 1,
    waveElapsed: 0,
    timeLeft: 55,
    spawnTimer: 0.35,
    nextId: 1,
    elapsed: 0,
    shake: 0,
    feverFlash: 0,
    laneFlash: [0, 0, 0, 0],
    cubes: [] as BeatCube[],
    halves: [] as SplitHalf[],
    trails: [] as SlashTrail[],
    particles: [] as Particle[],
    popups: [] as FloatPopup[],
    // Pointer swipe tracking
    swiping: false,
    lastPx: 0,
    lastPy: 0,
  });

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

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
        currentLevel: Math.max(1, Math.floor(s.score / 400) + 1),
        maxLevel: Math.max(1, Math.floor(s.score / 400) + 1),
        bestScore: s.score,
      });
    }
  }, [minScoreToWin]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.score = 0;
    s.combo = 0;
    s.maxCombo = 0;
    s.hp = 5;
    s.wave = 1;
    s.waveElapsed = 0;
    s.timeLeft = 55;
    s.spawnTimer = 0.35;
    s.shake = 0;
    s.feverFlash = 0;
    s.laneFlash = [0, 0, 0, 0];
    s.cubes = [];
    s.halves = [];
    s.trails = [];
    s.particles = [];
    s.popups = [];

    setPhase('playing');
    setScore(0);
    setCombo(0);
    setShieldHp(5);
    setWave(1);
    setTimeLeft(55);
    setClaimed(false);
    setClaimError('');
    setShowFx(false);

    stereoArcadeAudio.setIntensity(0.2);
    stereoArcadeAudio.startBgm(bgmTrack);
  }, [bgmTrack]);

  const sliceLane = useCallback(
    (lane: number, swipeVec?: { dx: number; dy: number }) => {
      const s = stateRef.current;
      if (s.phase !== 'playing') return;
      s.laneFlash[lane] = 1;
      const pan = (lane - 1.5) * 0.55;

      // Find nearest unsliced cube in this lane near strike zone
      let bestCube: BeatCube | null = null;
      let bestDist = Infinity;
      for (const c of s.cubes) {
        if (c.lane !== lane || c.sliced || c.missed) continue;
        const dist = Math.abs(c.z - STRIKE_Z);
        if (dist < 0.24 && dist < bestDist) {
          bestDist = dist;
          bestCube = c;
        }
      }

      if (!bestCube) {
        // Subtle air-slash trail
        const p = projectLane(lane, STRIKE_Z);
        s.trails.push({
          x1: p.x - 28,
          y1: p.y + 18,
          x2: p.x + 28,
          y2: p.y - 18,
          color: lane < 2 ? '#10B981' : '#FDE047',
          life: 0.22,
        });
        return;
      }

      bestCube.sliced = true;
      const pos = projectLane(bestCube.lane, bestCube.z);

      if (bestCube.kind === 'bomb') {
        s.hp = Math.max(0, s.hp - 1);
        s.combo = 0;
        s.shake = 12;
        setShieldHp(s.hp);
        setCombo(0);
        stereoArcadeAudio.saberBomb(pan);
        stereoArcadeAudio.setIntensity(0.15);
        for (let i = 0; i < 24; i++) {
          const a = (Math.PI * 2 * i) / 24;
          s.particles.push({
            x: pos.x,
            y: pos.y,
            vx: Math.cos(a) * (120 + Math.random() * 180),
            vy: Math.sin(a) * (120 + Math.random() * 180),
            color: i % 2 === 0 ? '#F43F5E' : '#FB923C',
            size: 4,
            life: 0.55,
            maxLife: 0.55,
          });
        }
        s.popups.push({ x: pos.x, y: pos.y - 18, text: 'BOMB -1 HP!', color: '#FB7185', life: 0.9 });
        if (s.hp <= 0) finishGame();
        return;
      }

      // Check timing & optional directional bonus
      const isPerfect = bestDist < 0.095;
      let dirBonus = 1;
      if (swipeVec && Math.hypot(swipeVec.dx, swipeVec.dy) > 10) {
        const swipeDir: SlashDir =
          Math.abs(swipeVec.dx) > Math.abs(swipeVec.dy)
            ? swipeVec.dx > 0
              ? 'right'
              : 'left'
            : swipeVec.dy > 0
              ? 'down'
              : 'up';
        if (swipeDir === bestCube.dir) dirBonus = 1.25;
      }

      s.combo += 1;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;
      const feverMult = s.combo >= 12 ? 4 : s.combo >= 6 ? 2 : 1;
      const pts = Math.round((isPerfect ? 35 : 22) * feverMult * dirBonus);
      s.score += pts;
      if (s.combo >= 8) s.feverFlash = 1;
      s.shake = isPerfect ? 5.5 : 3;

      setScore(s.score);
      setCombo(s.combo);

      stereoArcadeAudio.saberSlice(pan, s.combo, isPerfect);
      stereoArcadeAudio.setIntensity(Math.min(1, 0.25 + s.combo * 0.07));

      const color = bestCube.kind === 'emerald' ? '#10B981' : '#FDE047';
      // Dual laser slash trail
      s.trails.push({
        x1: pos.x - 42,
        y1: pos.y + 24,
        x2: pos.x + 42,
        y2: pos.y - 24,
        color,
        life: 0.3,
      });
      // Split cube into twin flying halves!
      s.halves.push(
        { x: pos.x - 6, y: pos.y, vx: -135 - Math.random() * 60, vy: -90, rot: -0.2, vrot: -6.5, size: pos.size * 0.55, color, life: 0.55 },
        { x: pos.x + 6, y: pos.y, vx: 135 + Math.random() * 60, vy: -75, rot: 0.2, vrot: 6.5, size: pos.size * 0.55, color, life: 0.55 }
      );
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 210;
        s.particles.push({
          x: pos.x,
          y: pos.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: i % 3 === 0 ? '#FFFFFF' : color,
          size: 2.5 + Math.random() * 3,
          life: 0.42,
          maxLife: 0.42,
        });
      }
      s.popups.push({
        x: pos.x,
        y: pos.y - 24,
        text: isPerfect ? `PERFECT +${pts}` : `GOOD +${pts}`,
        color: isPerfect ? '#FDE047' : '#34D399',
        life: 0.72,
      });
    },
    [finishGame]
  );

  // Keyboard support (A/S/D/F or 1/2/3/4 or Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      const map: Record<string, number> = {
        KeyA: 0,
        Digit1: 0,
        ArrowLeft: 0,
        KeyS: 1,
        Digit2: 1,
        ArrowDown: 1,
        KeyD: 2,
        Digit3: 2,
        ArrowUp: 2,
        KeyF: 3,
        Digit4: 3,
        ArrowRight: 3,
      };
      if (e.code in map) {
        e.preventDefault();
        sliceLane(map[e.code]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sliceLane]);

  const toCanvasPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    const pt = toCanvasPt(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    s.swiping = true;
    s.lastPx = pt.x;
    s.lastPy = pt.y;
    // Instant tap slice on the tapped lane!
    const lane = Math.max(0, Math.min(3, Math.floor((pt.x / W) * 4)));
    sliceLane(lane);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.swiping || s.phase !== 'playing') return;
    const pt = toCanvasPt(e);
    const dx = pt.x - s.lastPx;
    const dy = pt.y - s.lastPy;
    if (Math.hypot(dx, dy) > 16) {
      s.trails.push({
        x1: s.lastPx,
        y1: s.lastPy,
        x2: pt.x,
        y2: pt.y,
        color: pt.x < W / 2 ? '#10B981' : '#FDE047',
        life: 0.2,
      });
      // Check if swipe crossed any active cube
      for (const c of s.cubes) {
        if (c.sliced || c.missed || c.z < 0.62 || c.z > 1.04) continue;
        const pos = projectLane(c.lane, c.z);
        if (Math.hypot(pt.x - pos.x, pt.y - pos.y) < pos.size * 0.95) {
          sliceLane(c.lane, { dx, dy });
        }
      }
      s.lastPx = pt.x;
      s.lastPy = pt.y;
    }
  };

  const handlePointerUp = () => {
    stateRef.current.swiping = false;
  };

  // Main 60fps loop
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
    let hudAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;

      if (s.phase === 'playing') {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        s.waveElapsed += dt;
        if (s.waveElapsed >= 12) {
          s.waveElapsed = 0;
          s.wave += 1;
          const waveBonus = 100 * s.wave;
          s.score += waveBonus;
          s.hp = Math.min(5, s.hp + 1);
          setWave(s.wave);
          setScore(s.score);
          setShieldHp(s.hp);
          stereoArcadeAudio.victoryFanfare();
          s.popups.push({
            x: W / 2,
            y: 220,
            text: `WAVE ${s.wave} · +${waveBonus} · +1♥`,
            color: '#FDE047',
            life: 1.3,
          });
        }
        if (s.timeLeft <= 0) {
          finishGame();
        }

        // Spawn rhythm cubes scaled cleanly by player speed preset & wave
        s.spawnTimer -= dt;
        const speedMult = speedPresetRef.current * (0.95 + (s.wave - 1) * 0.08);
        if (s.spawnTimer <= 0) {
          const lane = Math.floor(Math.random() * 4);
          const isBomb = s.elapsed > 4 && Math.random() < 0.11;
          const dirs: SlashDir[] = ['left', 'right', 'up', 'down'];
          s.cubes.push({
            id: s.nextId++,
            lane,
            z: 0.02,
            kind: isBomb ? 'bomb' : lane < 2 ? 'emerald' : 'gold',
            dir: dirs[Math.floor(Math.random() * dirs.length)],
            sliced: false,
            missed: false,
          });
          // Occasional double-note harmony chord!
          if (!isBomb && Math.random() < 0.2) {
            const lane2 = (lane + 2) % 4;
            s.cubes.push({
              id: s.nextId++,
              lane: lane2,
              z: 0.02,
              kind: lane2 < 2 ? 'emerald' : 'gold',
              dir: dirs[Math.floor(Math.random() * dirs.length)],
              sliced: false,
              missed: false,
            });
          }
          s.spawnTimer = Math.max(0.36, (0.64 - (s.wave - 1) * 0.04) / speedPresetRef.current);
        }

        // Advance cubes
        for (let i = s.cubes.length - 1; i >= 0; i--) {
          const c = s.cubes[i];
          c.z += dt * 0.5 * speedMult;
          if (!c.sliced && !c.missed && c.z > 1.03) {
            c.missed = true;
            if (c.kind !== 'bomb') {
              s.combo = 0;
              s.hp = Math.max(0, s.hp - 1);
              setCombo(0);
              setShieldHp(s.hp);
              stereoArcadeAudio.saberMiss((c.lane - 1.5) * 0.5);
              stereoArcadeAudio.setIntensity(0.15);
              if (s.hp <= 0) finishGame();
            }
          }
          if (c.z > 1.15 || c.sliced) {
            s.cubes.splice(i, 1);
          }
        }

        hudAccum += dt;
        if (hudAccum >= 0.15) {
          hudAccum = 0;
          setTimeLeft(Math.ceil(s.timeLeft));
        }
      }

      // Update VFX
      s.shake = Math.max(0, s.shake - dt * 26);
      s.feverFlash = Math.max(0, s.feverFlash - dt * 1.6);
      for (let l = 0; l < 4; l++) s.laneFlash[l] = Math.max(0, s.laneFlash[l] - dt * 4.5);

      for (let i = s.halves.length - 1; i >= 0; i--) {
        const h = s.halves[i];
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.vy += 420 * dt;
        h.rot += h.vrot * dt;
        h.life -= dt;
        if (h.life <= 0) s.halves.splice(i, 1);
      }
      for (let i = s.trails.length - 1; i >= 0; i--) {
        s.trails[i].life -= dt;
        if (s.trails[i].life <= 0) s.trails.splice(i, 1);
      }
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        const f = s.popups[i];
        f.y -= 48 * dt;
        f.life -= dt;
        if (f.life <= 0) s.popups.splice(i, 1);
      }

      // ===== RENDER =====
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Deep Cyber Emerald Tunnel Backdrop
      const pulse = 0.5 + 0.5 * Math.sin(s.elapsed * 8.4);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#020B08');
      bg.addColorStop(0.28, s.combo >= 8 ? '#0B3022' : '#051C14');
      bg.addColorStop(1, '#030B08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Pulsing Horizon Ring
      ctx.save();
      ctx.strokeStyle = s.combo >= 8 ? `rgba(253,224,71,${0.32 + pulse * 0.25})` : `rgba(16,185,129,${0.25 + pulse * 0.2})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, HORIZON_Y, 44 + pulse * 10, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3D Highway Grid Lines
      for (let i = 0; i <= 4; i++) {
        const laneNorm = i - 2;
        const tx = W / 2 + laneNorm * 26;
        const bx = W / 2 + laneNorm * 92;
        ctx.strokeStyle = 'rgba(198,166,103,0.32)';
        ctx.lineWidth = i === 0 || i === 4 ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, HORIZON_Y);
        ctx.lineTo(bx, 505);
        ctx.stroke();
      }

      // Scrolling horizontal beat bars
      const beatOffset = (s.elapsed * 1.4) % 1;
      for (let b = 0; b < 7; b++) {
        const z = ((b / 7) + beatOffset * (1 / 7)) % 1;
        const eased = Math.pow(z, 1.68);
        const y = HORIZON_Y + eased * (472 - HORIZON_Y);
        const halfW = 52 + (184 - 52) * eased;
        ctx.strokeStyle = `rgba(16,185,129,${0.08 + eased * 0.22})`;
        ctx.lineWidth = 1 + eased;
        ctx.beginPath();
        ctx.moveTo(W / 2 - halfW, y);
        ctx.lineTo(W / 2 + halfW, y);
        ctx.stroke();
      }

      // Strike Plane Pads (4 Interactive Targets)
      const strikeY = projectLane(0, STRIKE_Z).y;
      for (let lane = 0; lane < 4; lane++) {
        const p = projectLane(lane, STRIKE_Z);
        const isLeft = lane < 2;
        const flash = s.laneFlash[lane];
        ctx.save();
        ctx.fillStyle = isLeft
          ? `rgba(16,185,129,${0.16 + flash * 0.45})`
          : `rgba(253,224,71,${0.16 + flash * 0.45})`;
        ctx.strokeStyle = isLeft ? '#10B981' : '#FDE047';
        ctx.lineWidth = 2 + flash * 2;
        ctx.beginPath();
        ctx.roundRect(p.x - 32, strikeY - 18, 64, 36, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_KEYS[lane], p.x, strikeY);
        ctx.restore();
      }

      // Draw Incoming Cubes (sorted far to near)
      const sorted = [...s.cubes].sort((a, b) => a.z - b.z);
      for (const c of sorted) {
        const p = projectLane(c.lane, c.z);
        const half = p.size / 2;
        ctx.save();
        ctx.translate(p.x, p.y);

        if (c.kind === 'bomb') {
          ctx.shadowColor = '#F43F5E';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#1E1B24';
          ctx.strokeStyle = '#F43F5E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, half * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FB7185';
          ctx.font = `900 ${Math.max(10, Math.round(half * 0.9))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', 0, 1);
        } else {
          const isEm = c.kind === 'emerald';
          const mainCol = isEm ? '#10B981' : '#FACC15';
          const lightCol = isEm ? '#6EE7B7' : '#FEF08A';
          ctx.shadowColor = mainCol;
          ctx.shadowBlur = Math.abs(c.z - STRIKE_Z) < 0.1 ? 22 : 12;

          // 3D Beveled Neon Cube
          const grad = ctx.createLinearGradient(-half, -half, half, half);
          grad.addColorStop(0, lightCol);
          grad.addColorStop(0.5, mainCol);
          grad.addColorStop(1, isEm ? '#047857' : '#A16207');
          ctx.fillStyle = grad;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-half, -half, p.size, p.size, Math.max(4, p.size * 0.16));
          ctx.fill();
          ctx.stroke();

          // White Direction Arrow
          ctx.fillStyle = '#041A12';
          ctx.beginPath();
          const a = half * 0.45;
          if (c.dir === 'up') {
            ctx.moveTo(0, -a);
            ctx.lineTo(a, a * 0.7);
            ctx.lineTo(-a, a * 0.7);
          } else if (c.dir === 'down') {
            ctx.moveTo(0, a);
            ctx.lineTo(a, -a * 0.7);
            ctx.lineTo(-a, -a * 0.7);
          } else if (c.dir === 'left') {
            ctx.moveTo(-a, 0);
            ctx.lineTo(a * 0.7, -a);
            ctx.lineTo(a * 0.7, a);
          } else {
            ctx.moveTo(a, 0);
            ctx.lineTo(-a * 0.7, -a);
            ctx.lineTo(-a * 0.7, a);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Split Halves Flying Apart
      for (const h of s.halves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, h.life * 1.8);
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);
        ctx.fillStyle = h.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-h.size / 2, -h.size / 2, h.size, h.size * 0.65);
        ctx.strokeRect(-h.size / 2, -h.size / 2, h.size, h.size * 0.65);
        ctx.restore();
      }

      // Laser Slash Trails
      for (const tr of s.trails) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, tr.life * 3.2);
        ctx.strokeStyle = tr.color;
        ctx.shadowColor = tr.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // Sparks
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Score Popups
      for (const f of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
        ctx.font = '900 15px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // Fever Banner
      if (s.phase === 'playing' && s.combo >= 6) {
        const mult = s.combo >= 12 ? '4X OVERDRIVE' : '2X FEVER';
        ctx.fillStyle = 'rgba(250,204,21,0.18)';
        ctx.fillRect(0, 0, W, 28);
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.fillStyle = '#FDE047';
        ctx.textAlign = 'center';
        ctx.fillText(`⚡ ${mult} · COMBO x${s.combo}`, W / 2, 18);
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

      {/* Speed Selector & Wave HUD */}
      <div className="w-full flex items-center justify-between gap-2 bg-[#041C12] border border-[#C6A667]/25 rounded-xl px-2.5 py-1.5 text-[11px] text-white">
        <span className="font-mono font-bold text-emerald-300">
          {isVi ? `Vòng ${wave}` : `Wave ${wave}`}
        </span>
        <div className="flex items-center gap-1">
          {([
            { v: 0.8 as const, l: isVi ? '0.8× Êm' : '0.8× Chill' },
            { v: 1.0 as const, l: isVi ? '1.0× Chuẩn' : '1.0× Pro' },
            { v: 1.25 as const, l: '1.25× Turbo' },
          ]).map((opt) => (
            <button
              key={opt.v}
              type="button"
              disabled={phase === 'playing'}
              onClick={() => setSpeedPreset(opt.v)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer disabled:opacity-50 ${
                speedPreset === opt.v ? 'bg-[#C6A667] text-[#111111]' : 'bg-white/10 text-white/75'
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      {/* HUD */}
      <div className="w-full grid grid-cols-4 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">Combo</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">x{combo}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Giáp / Giờ' : 'HP / Time'}</div>
          <div className="font-mono text-sm font-black text-sky-400 tabular-nums">
            {shieldHp}♥ · {timeLeft}s
          </div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Saber Tunnel Canvas */}
      <div className="relative w-full aspect-[440/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#020B08]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/84 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-[#C6A667] flex items-center justify-center shadow-lg mb-3">
              <Zap className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-[#FDE68A]">ROAR NEON SABER</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[310px] leading-relaxed">
              {isVi
                ? `Vuốt chém trực tiếp các khối Neon hoặc bấm 4 phím A · S · D · F đúng nhịp nhạc Stereo! Né Bom đỏ, giữ Combo 12+ bật OVERDRIVE 4X. Đạt ${minScoreToWin} điểm nhận quà!`
                : `Slash incoming Neon Cubes or tap A · S · D · F on the Stereo beat! Dodge red Bombs, hit Combo 12+ for 4X OVERDRIVE. Reach ${minScoreToWin} pts to claim prizes!`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu chém nhịp' : 'Start Saber Run'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'BẬC THẦY KIẾM ÁNH SÁNG!' : 'SABER MASTER!') : (isVi ? 'KẾT THÚC BẢN NHẠC' : 'TRACK FINISHED')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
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

      {/* 4 Tactile Lane Slash Pads */}
      <div className="w-full grid grid-cols-4 gap-2">
        {LANE_KEYS.map((k, idx) => (
          <button
            key={k}
            type="button"
            disabled={phase !== 'playing'}
            onPointerDown={(e) => {
              e.preventDefault();
              sliceLane(idx);
            }}
            className={`py-3 rounded-xl border font-mono font-black text-sm cursor-pointer active:scale-95 transition-transform disabled:opacity-40 ${
              idx < 2
                ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-300 hover:bg-emerald-900'
                : 'bg-amber-950/80 border-amber-400/50 text-amber-300 hover:bg-amber-900'
            }`}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
};
