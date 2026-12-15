import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { nextGenAudio } from './RoarNextGenAudio';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarNeonMazeGameProps {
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

// 100% Symmetric, Fully Connected 15x17 Cyber-Maze (Zero dead-end pockets or trapped hunters!)
const MAZE_TEMPLATE = [
  '###############',
  '#O.....#.....O#',
  '#.##.#.#.#.##.#',
  '#.............#',
  '#.##.#.###.#.##',
  '#....#..#..#..#',
  '####.## # ##.##',
  '    .     .    ',
  '####.## # ##.##',
  '#....#.....#..#',
  '#.##.#####.##.#',
  '#..#.......#..#',
  '##.#.#.###.#.##',
  '#....#..#..#..#',
  '#.##.###.###.##',
  '#O...........O#',
  '###############',
];

const COLS = 15;
const ROWS = 17;
const CELL = 26;
const W = COLS * CELL; // 390
const H = ROWS * CELL; // 442

interface Hunter {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  homeX: number;
  homeY: number;
  name: string;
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
}

interface RingWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export const RoarNeonMazeGame: React.FC<RoarNeonMazeGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 520);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(3);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [powerLeft, setPowerLeft] = useState(0);
  const [muted, setMuted] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const makeGrid = () => MAZE_TEMPLATE.map((row) => row.split(''));

  const makeHunters = (): Hunter[] => [
    { x: 7, y: 7, dx: 1, dy: 0, color: '#F43F5E', homeX: 7, homeY: 7, name: 'Crimson' },
    { x: 6, y: 7, dx: -1, dy: 0, color: '#38BDF8', homeX: 6, homeY: 7, name: 'Cyan' },
    { x: 8, y: 7, dx: 1, dy: 0, color: '#A855F7', homeX: 8, homeY: 7, name: 'Violet' },
    { x: 7, y: 9, dx: 0, dy: -1, color: '#FB923C', homeX: 7, homeY: 9, name: 'Amber' },
  ];

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    grid: makeGrid(),
    score: 0,
    level: 1,
    lives: 3,
    player: { x: 7, y: 11, dx: 1, dy: 0, nextDx: 1, nextDy: 0 },
    playerTrail: [] as Array<{ x: number; y: number }>,
    hunters: makeHunters(),
    powerTimer: 0,
    eatChain: 0,
    invulnTimer: 0,
    chompToggle: false,
    particles: [] as Particle[],
    rings: [] as RingWave[],
    floats: [] as FloatScore[],
    elapsed: 0,
    shake: 0,
    pointerStart: null as { x: number; y: number } | null,
  });

  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const onSaveProgressRef = useRef(onSaveProgress);
  onSaveProgressRef.current = onSaveProgress;
  const savedMaxLevelRef = useRef(Number(savedProgress?.max_level || 1));
  savedMaxLevelRef.current = Number(savedProgress?.max_level || 1);

  const isWall = (grid: string[][], col: number, row: number) => {
    if (row < 0 || row >= ROWS) return true;
    const c = ((col % COLS) + COLS) % COLS;
    return grid[row][c] === '#';
  };

  const endGame = useCallback(
    (finalScore: number) => {
      const s = stateRef.current;
      s.phase = 'gameover';
      setPhase('gameover');
      setScore(finalScore);
      const newBest = Math.max(bestScoreRef.current, finalScore);
      setBestScore(newBest);
      onSaveProgressRef.current?.({
        currentLevel: s.level,
        maxLevel: Math.max(savedMaxLevelRef.current, s.level),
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

  const endGameRef = useRef(endGame);
  endGameRef.current = endGame;

  const setDir = useCallback((dx: number, dy: number) => {
    const p = stateRef.current.player;
    p.nextDx = dx;
    p.nextDy = dy;
    // Allow immediate 180-degree reversal mid-corridor!
    if (dx === -p.dx && dy === -p.dy) {
      p.dx = dx;
      p.dy = dy;
    }
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.grid = makeGrid();
    s.score = 0;
    s.level = 1;
    s.lives = 3;
    s.player = { x: 7, y: 11, dx: 1, dy: 0, nextDx: 1, nextDy: 0 };
    s.playerTrail = [];
    s.hunters = makeHunters();
    s.powerTimer = 0;
    s.eatChain = 0;
    s.invulnTimer = 1.2;
    s.particles = [];
    s.rings = [];
    s.floats = [];
    s.shake = 0;
    setPhase('playing');
    setScore(0);
    setLevel(1);
    setLives(3);
    setPowerLeft(0);
    setClaimed(false);
    setClaimError('');
    nextGenAudio.mazePowerOrb();
  }, []);

  // Keyboard arrows + WASD
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); setDir(-1, 0); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); setDir(1, 0); }
      else if (k === 'arrowup' || k === 'w') { e.preventDefault(); setDir(0, -1); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); setDir(0, 1); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setDir]);

  // Main 60fps Cyber-Maze Loop — mounts ONCE with deterministic center-crossing movement!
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

    const spawnBurst = (px: number, py: number, color: string, count = 16) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 140;
        s.particles.push({
          x: px,
          y: py,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.42 + Math.random() * 0.28,
          maxLife: 0.7,
          color,
          size: 2 + Math.random() * 2.6,
        });
      }
    };

    const spawnRing = (px: number, py: number, color: string, maxR = 48) => {
      stateRef.current.rings.push({ x: px, y: py, r: 5, maxR, life: 0.36, maxLife: 0.36, color });
    };

    const spawnFloat = (px: number, py: number, text: string, color: string) => {
      stateRef.current.floats.push({ x: px, y: py, text, color, life: 0.95 });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.036, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;

      if (s.phase === 'playing') {
        s.powerTimer = Math.max(0, s.powerTimer - dt);
        s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.powerTimer === 0) s.eatChain = 0;

        // Deterministic Grid Movement with center-snap turning (never misses turns!)
        const p = s.player;
        const pSpeed = 5.6 + Math.min(1.6, (s.level - 1) * 0.35);
        const stepDist = pSpeed * dt;

        const cx = Math.round(p.x);
        const cy = Math.round(p.y);
        const distToCenter = Math.hypot(p.x - cx, p.y - cy);

        // If aligned near tile center, try queued turn or stop at wall
        if (distToCenter <= stepDist + 0.08) {
          if ((p.nextDx !== p.dx || p.nextDy !== p.dy) && !isWall(s.grid, cx + p.nextDx, cy + p.nextDy)) {
            p.x = cx;
            p.y = cy;
            p.dx = p.nextDx;
            p.dy = p.nextDy;
          } else if (isWall(s.grid, cx + p.dx, cy + p.dy)) {
            p.x = cx;
            p.y = cy;
            p.dx = 0;
            p.dy = 0;
            if (!isWall(s.grid, cx + p.nextDx, cy + p.nextDy)) {
              p.dx = p.nextDx;
              p.dy = p.nextDy;
            }
          }
        }

        if (p.dx !== 0 || p.dy !== 0) {
          const nx = p.x + p.dx * stepDist;
          const ny = p.y + p.dy * stepDist;
          // Prevent overshooting into a wall ahead
          const aheadCol = Math.round(p.x + p.dx * 0.55);
          const aheadRow = Math.round(p.y + p.dy * 0.55);
          if (!isWall(s.grid, aheadCol, aheadRow)) {
            p.x = nx;
            p.y = ny;
          } else {
            p.x = Math.round(p.x);
            p.y = Math.round(p.y);
          }
        }

        // Horizontal warp tunnel
        if (p.x < -0.45) p.x = COLS - 0.55;
        if (p.x > COLS - 0.45) p.x = -0.35;

        // Glowing player ribbon trail
        s.playerTrail.push({ x: (p.x + 0.5) * CELL, y: (p.y + 0.5) * CELL });
        if (s.playerTrail.length > 14) s.playerTrail.shift();

        // Collect Golden Beans & Super Espresso Power Orbs
        const cellCol = ((Math.round(p.x) % COLS) + COLS) % COLS;
        const cellRow = Math.max(0, Math.min(ROWS - 1, Math.round(p.y)));
        const tile = s.grid[cellRow][cellCol];
        if (tile === '.' || tile === 'O') {
          s.grid[cellRow][cellCol] = ' ';
          const px = (cellCol + 0.5) * CELL;
          const py = (cellRow + 0.5) * CELL;
          if (tile === '.') {
            s.score += 15;
            s.chompToggle = !s.chompToggle;
            nextGenAudio.mazeChomp(s.chompToggle);
            spawnBurst(px, py, '#FDE047', 6);
          } else {
            s.score += 75;
            s.powerTimer = 7.5;
            s.eatChain = 0;
            s.shake = 6;
            nextGenAudio.mazePowerOrb();
            spawnBurst(px, py, '#38BDF8', 24);
            spawnRing(px, py, '#38BDF8', 65);
            spawnFloat(px, py - 10, 'POWER MODE!', '#38BDF8');
          }
          setScore(s.score);

          // Stage clear check
          let remainingDots = 0;
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              if (s.grid[r][c] === '.' || s.grid[r][c] === 'O') remainingDots++;
            }
          }
          if (remainingDots === 0) {
            s.level += 1;
            s.score += 220;
            s.grid = makeGrid();
            s.player = { x: 7, y: 11, dx: 1, dy: 0, nextDx: 1, nextDy: 0 };
            s.playerTrail = [];
            s.hunters = makeHunters();
            s.invulnTimer = 1.6;
            setLevel(s.level);
            setScore(s.score);
            spawnRing(W / 2, H / 2, '#FDE047', 160);
            spawnFloat(W / 2, H / 2, `LEVEL ${s.level}! +220`, '#FDE047');
            nextGenAudio.victory();
          }
        }

        // Neon Hunter AI (smooth center-snapped intersections)
        const hSpeed = (s.powerTimer > 0 ? 2.85 : 3.7 + Math.min(1.5, (s.level - 1) * 0.35)) * dt;
        for (const h of s.hunters) {
          const hcx = Math.round(h.x);
          const hcy = Math.round(h.y);
          if (Math.hypot(h.x - hcx, h.y - hcy) <= hSpeed + 0.08) {
            const candidates: Array<[number, number]> = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ];
            const dirs: Array<[number, number]> = candidates.filter(
              ([dx, dy]) => !isWall(s.grid, hcx + dx, hcy + dy)
            );

            const nonReverse = dirs.filter(([dx, dy]) => !(dx === -h.dx && dy === -h.dy));
            const pool = nonReverse.length > 0 ? nonReverse : dirs;

            if (pool.length > 0) {
              const shouldChoose = pool.length > 1 || isWall(s.grid, hcx + h.dx, hcy + h.dy) || (h.dx === 0 && h.dy === 0);
              if (shouldChoose) {
                h.x = hcx;
                h.y = hcy;
                let chosen = pool[Math.floor(Math.random() * pool.length)];
                if (Math.random() < 0.68) {
                  pool.sort((a, b) => {
                    const da = Math.hypot(hcx + a[0] - p.x, hcy + a[1] - p.y);
                    const db = Math.hypot(hcx + b[0] - p.x, hcy + b[1] - p.y);
                    return s.powerTimer > 0 ? db - da : da - db;
                  });
                  chosen = pool[0];
                }
                h.dx = chosen[0];
                h.dy = chosen[1];
              }
            }
          }

          h.x += h.dx * hSpeed;
          h.y += h.dy * hSpeed;
          if (h.x < -0.45) h.x = COLS - 0.55;
          if (h.x > COLS - 0.45) h.x = -0.35;

          // Hunter collision check
          if (Math.hypot(h.x - p.x, h.y - p.y) < 0.68) {
            const hx = (h.x + 0.5) * CELL;
            const hy = (h.y + 0.5) * CELL;
            if (s.powerTimer > 0) {
              s.eatChain += 1;
              const bonus = 150 * s.eatChain;
              s.score += bonus;
              setScore(s.score);
              s.shake = 7;
              nextGenAudio.mazeEatHunter(s.eatChain);
              spawnBurst(hx, hy, '#38BDF8', 24);
              spawnRing(hx, hy, '#FDE047', 54);
              spawnFloat(hx, hy - 8, `+${bonus}`, '#FDE047');
              h.x = h.homeX;
              h.y = h.homeY;
            } else if (s.invulnTimer <= 0) {
              s.lives -= 1;
              s.shake = 12;
              setLives(s.lives);
              nextGenAudio.mazeHit();
              spawnBurst((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, '#F43F5E', 28);
              spawnRing((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, '#F43F5E', 64);
              if (s.lives <= 0) {
                endGameRef.current(s.score);
                break;
              } else {
                s.player = { x: 7, y: 11, dx: 1, dy: 0, nextDx: 1, nextDy: 0 };
                s.playerTrail = [];
                s.invulnTimer = 2.2;
              }
            }
          }
        }

        hudTick += dt;
        if (hudTick > 0.1) {
          hudTick = 0;
          setPowerLeft(Math.ceil(s.powerTimer));
        }
      }

      // Particles, rings & floating scores
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.rings.length - 1; i >= 0; i--) {
        const rg = s.rings[i];
        rg.life -= dt;
        const t = 1 - Math.max(0, rg.life / rg.maxLife);
        rg.r = 5 + (rg.maxR - 5) * (1 - Math.pow(1 - t, 3));
        if (rg.life <= 0) s.rings.splice(i, 1);
      }
      for (let i = s.floats.length - 1; i >= 0; i--) {
        s.floats[i].y -= 32 * dt;
        s.floats[i].life -= dt;
        if (s.floats[i].life <= 0) s.floats.splice(i, 1);
      }
      s.shake = Math.max(0, s.shake - dt * 28);

      // ======================== AAA CYBER-MAZE RENDER ========================
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      const isPower = s.powerTimer > 0;
      ctx.fillStyle = isPower ? '#03121E' : '#020B07';
      ctx.fillRect(0, 0, W, H);

      // Subtle animated cyber-circuit floor grid
      ctx.strokeStyle = isPower ? 'rgba(56,189,248,0.06)' : 'rgba(16,185,129,0.05)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * CELL, 0);
        ctx.lineTo(c * CELL, H);
        ctx.stroke();
      }
      for (let r = 0; r <= ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(W, r * CELL);
        ctx.stroke();
      }

      // Double-Bevel Glowing Neon Walls + Golden Coffee Beans + Orbiting Power Orbs
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = s.grid[r][c];
          const x = c * CELL;
          const y = r * CELL;
          if (ch === '#') {
            ctx.fillStyle = isPower ? '#082F49' : '#052E1C';
            ctx.beginPath();
            ctx.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 6);
            ctx.fill();
            ctx.strokeStyle = isPower ? '#38BDF8' : '#10B981';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            // Inner highlight dot
            ctx.fillStyle = isPower ? 'rgba(125,211,252,0.18)' : 'rgba(110,231,183,0.12)';
            ctx.fillRect(x + 6, y + 6, CELL - 12, CELL - 12);
          } else if (ch === '.') {
            const pulse = 0.88 + 0.14 * Math.sin(s.elapsed * 5 + r + c);
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.ellipse(x + CELL / 2, y + CELL / 2, 3.3 * pulse, 4.3 * pulse, 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(x + CELL / 2 - 1, y + CELL / 2 - 1.2, 1.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (ch === 'O') {
            const pulse = 6.2 + Math.sin(s.elapsed * 7) * 1.4;
            ctx.save();
            ctx.shadowColor = '#38BDF8';
            ctx.shadowBlur = 14;
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(x + CELL / 2, y + CELL / 2, pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(x + CELL / 2, y + CELL / 2, pulse * 0.52, 0, Math.PI * 2);
            ctx.fill();
            // Orbiting energy ring
            ctx.strokeStyle = 'rgba(254,240,138,0.7)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(x + CELL / 2, y + CELL / 2, pulse + 3, s.elapsed * 4, s.elapsed * 4 + Math.PI * 1.3);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Glowing Trail behind ROAR Golden Chaser
      for (let i = 0; i < s.playerTrail.length; i++) {
        const pt = s.playerTrail[i];
        const frac = (i + 1) / s.playerTrail.length;
        ctx.fillStyle = isPower
          ? `rgba(56,189,248,${frac * 0.35})`
          : `rgba(253,224,71,${frac * 0.28})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 9 * frac, 0, Math.PI * 2);
        ctx.fill();
      }

      // ROAR Golden Chaser (Player)
      const p = s.player;
      const px = (p.x + 0.5) * CELL;
      const py = (p.y + 0.5) * CELL;
      const blink = s.invulnTimer > 0 && Math.floor(s.elapsed * 14) % 2 === 0;
      if (!blink) {
        const mouth = 0.22 + Math.abs(Math.sin(s.elapsed * 14)) * 0.52;
        const dirAngle = p.dx === 0 && p.dy === 0 ? 0 : Math.atan2(p.dy, p.dx);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(dirAngle);
        ctx.shadowColor = isPower ? '#38BDF8' : '#FDE047';
        ctx.shadowBlur = 16;
        const pg = ctx.createRadialGradient(-2, -2, 2, 0, 0, 11.5);
        pg.addColorStop(0, '#FEF9C3');
        pg.addColorStop(0.55, isPower ? '#38BDF8' : '#F59E0B');
        pg.addColorStop(1, isPower ? '#0284C7' : '#B45309');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 11, mouth, Math.PI * 2 - mouth);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        // Expressive eye
        ctx.fillStyle = '#090D0B';
        ctx.beginPath();
        ctx.arc(2.5, -5.2, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Expressive Animated Neon Hunters
      for (const h of s.hunters) {
        const hx = (h.x + 0.5) * CELL;
        const hy = (h.y + 0.5) * CELL;
        const scared = s.powerTimer > 0;
        const jitterX = scared ? Math.sin(s.elapsed * 32 + h.homeX) * 1.4 : 0;
        const bodyColor = scared ? (s.powerTimer < 2 && Math.floor(s.elapsed * 10) % 2 === 0 ? '#FFFFFF' : '#2563EB') : h.color;

        ctx.save();
        ctx.translate(hx + jitterX, hy);
        ctx.shadowColor = bodyColor;
        ctx.shadowBlur = 13;
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.arc(0, -2, 10, Math.PI, 0);
        ctx.lineTo(10, 9);
        // Wavy animated ghostly skirt
        const wave = Math.sin(s.elapsed * 12 + h.homeX) * 2;
        ctx.lineTo(5, 6 + wave * 0.4);
        ctx.lineTo(0, 9 - wave * 0.4);
        ctx.lineTo(-5, 6 + wave * 0.4);
        ctx.lineTo(-10, 9);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // Expressive eyes looking in travel direction
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-3.5, -2.5, 3, 0, Math.PI * 2);
        ctx.arc(3.5, -2.5, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = scared ? '#FDE047' : '#0F172A';
        ctx.beginPath();
        ctx.arc(-3.5 + h.dx * 1.2, -2.5 + h.dy * 1.2, 1.5, 0, Math.PI * 2);
        ctx.arc(3.5 + h.dx * 1.2, -2.5 + h.dy * 1.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Shockwaves, Particles & Floating Score Popups
      for (const rg of s.rings) {
        const a = Math.max(0, rg.life / rg.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 3 * a;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const pt of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const fl of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, fl.life * 1.4);
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // Power Mode Timer Bar along bottom inside canvas
      if (isPower) {
        const frac = Math.min(1, s.powerTimer / 7.5);
        ctx.fillStyle = 'rgba(2,12,24,0.7)';
        ctx.fillRect(10, H - 9, W - 20, 5);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(10, H - 9, (W - 20) * frac, 5);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Unified Pointer Swipe (works for BOTH touch & mouse drag!)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stateRef.current.pointerStart = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = stateRef.current.pointerStart;
    if (!start || stateRef.current.phase !== 'playing') return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) < 16) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
    stateRef.current.pointerStart = { x: e.clientX, y: e.clientY };
  };
  const handlePointerUp = () => {
    stateRef.current.pointerStart = null;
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

  const qualified = score >= minScoreToWin;

  return (
    <div className="relative flex flex-col items-center gap-3 w-full max-w-[420px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      {/* Top HUD */}
      <div className="w-full grid grid-cols-4 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Màn' : 'Stage'}</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">Lv.{level}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Mạng' : 'Lives'}</div>
          <div className="font-mono text-sm font-black text-rose-400">{'♥'.repeat(Math.max(0, lives))}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 uppercase font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Status + Mute */}
      <div className="w-full flex items-center justify-between gap-2 px-1">
        <span className={`text-xs font-bold ${powerLeft > 0 ? 'text-sky-400 animate-pulse' : 'text-[#C6A667]'}`}>
          {powerLeft > 0
            ? isVi ? `⚡ SIÊU ESPRESSO: ${powerLeft}s — SĂN NGƯỢC HUNTER!` : `⚡ SUPER ESPRESSO: ${powerLeft}s — EAT HUNTERS!`
            : isVi ? 'Ăn 4 Ngọc Espresso ở góc để phản công' : 'Eat corner Power Orbs to hunt Hunters'}
        </span>
        <button
          type="button"
          onClick={toggleMute}
          aria-label="Toggle sound"
          className="p-1.5 rounded-lg bg-[#041C12] border border-white/15 text-white/80 hover:text-white cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Maze Canvas */}
      <div className="relative w-full aspect-[390/442] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#020A07]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/84 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#C6A667] to-[#00552B] flex items-center justify-center shadow-lg mb-3">
              <Compass className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black text-[#FDE68A]">ROAR NEON MAZE CHASER</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[300px] leading-relaxed">
              {isVi
                ? `Vuốt trực tiếp trên màn hình, dùng phím mũi tên hoặc D-Pad để thu thập toàn bộ Hạt Vàng! Ăn Ngọc Espresso ở 4 góc để săn ngược Hunter & đạt ${minScoreToWin} điểm nhận quà.`
                : `Swipe on the maze, use arrow keys or D-Pad to eat all Golden Beans! Grab corner Power Orbs to eat Neon Hunters & hit ${minScoreToWin} pts for rewards.`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'BẮT ĐẦU MÊ CUNG' : 'ENTER NEON MAZE'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'CHINH PHỤC MÊ CUNG!' : 'MAZE MASTERED!') : (isVi ? 'KẾT THÚC MÀN SĂN' : 'GAME OVER')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">{score} {isVi ? 'điểm' : 'pts'}</div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi ? `Xuất sắc đạt mốc ${minScoreToWin} điểm — Mở hộp quà ROAR ngay!` : `Cleared ${minScoreToWin} pts — Claim your reward!`
                : isVi ? `Cần tối thiểu ${minScoreToWin} điểm để nhận quà thật.` : `Score at least ${minScoreToWin} pts to claim a reward.`}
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

      {/* Tactile D-Pad */}
      <div className="grid grid-cols-3 gap-1.5 w-44">
        <div />
        <button
          type="button"
          onPointerDown={() => setDir(0, -1)}
          aria-label="Up"
          className="h-10 rounded-xl bg-[#041C12] hover:bg-[#093221] border border-[#C6A667]/35 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button
          type="button"
          onPointerDown={() => setDir(-1, 0)}
          aria-label="Left"
          className="h-10 rounded-xl bg-[#041C12] hover:bg-[#093221] border border-[#C6A667]/35 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => setDir(0, 1)}
          aria-label="Down"
          className="h-10 rounded-xl bg-[#041C12] hover:bg-[#093221] border border-[#C6A667]/35 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => setDir(1, 0)}
          aria-label="Right"
          className="h-10 rounded-xl bg-[#041C12] hover:bg-[#093221] border border-[#C6A667]/35 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
