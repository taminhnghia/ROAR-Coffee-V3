import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Hammer, Layers, Play, RefreshCw, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarHexaSortGameProps {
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
const H = 540;
const HEX_R = 34;
const BOARD_CX = W / 2;
const BOARD_CY = 212;
const CLEAR_THRESHOLD = 8;

const FLAVOR_COLORS = [
  { id: 0, nameVi: 'Espresso Vàng', fill: '#EAB308', top: '#FEF08A', side: '#A16207' },
  { id: 1, nameVi: 'Matcha Ngọc', fill: '#10B981', top: '#6EE7B7', side: '#047857' },
  { id: 2, nameVi: 'Berry Đỏ', fill: '#F43F5E', top: '#FDA4AF', side: '#BE123C' },
  { id: 3, nameVi: 'Bạc Hà Xanh', fill: '#0EA5E9', top: '#7DD3FC', side: '#0369A1' },
  { id: 4, nameVi: 'Mocha Tím', fill: '#8B5CF6', top: '#C4B5FD', side: '#5B21B6' },
  { id: 5, nameVi: 'Caramel Cam', fill: '#F97316', top: '#FDBA74', side: '#C2410C' },
];

interface AxialCell {
  key: string;
  q: number;
  r: number;
  x: number;
  y: number;
  stack: number[]; // color IDs bottom -> top
}

interface FlyingTile {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  colorId: number;
  t: number; // 0..1
  delay: number;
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

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const HEX_DIRS: Array<[number, number]> = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

function axialToPixel(q: number, r: number): { x: number; y: number } {
  // Flat-top / pointy-top squashed 2.5D isometric board
  const x = BOARD_CX + HEX_R * Math.sqrt(3) * (q + r / 2);
  const y = BOARD_CY + HEX_R * 1.46 * r * 0.88;
  return { x, y };
}

function buildEmptyBoard(): AxialCell[] {
  const cells: AxialCell[] = [];
  for (let q = -2; q <= 2; q++) {
    const r1 = Math.max(-2, -q - 2);
    const r2 = Math.min(2, -q + 2);
    for (let r = r1; r <= r2; r++) {
      const pos = axialToPixel(q, r);
      cells.push({ key: `${q},${r}`, q, r, x: pos.x, y: pos.y, stack: [] });
    }
  }
  return cells;
}

function generateTrayStack(numColors: number): number[] {
  const total = 3 + Math.floor(Math.random() * 4); // 3..6 tiles
  const layers = Math.random() < 0.35 ? 1 : Math.random() < 0.82 ? 2 : 3;
  const chosen: number[] = [];
  while (chosen.length < layers) {
    const c = Math.floor(Math.random() * numColors);
    if (!chosen.includes(c)) chosen.push(c);
  }
  const stack: number[] = [];
  for (let i = 0; i < total; i++) {
    const layerIdx = Math.min(layers - 1, Math.floor((i / total) * layers));
    stack.push(chosen[layerIdx]);
  }
  return stack;
}

function topColor(stack: number[]): number {
  return stack.length > 0 ? stack[stack.length - 1] : -1;
}

function topRunLength(stack: number[]): number {
  if (stack.length === 0) return 0;
  const tc = stack[stack.length - 1];
  let cnt = 0;
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i] === tc) cnt++;
    else break;
  }
  return cnt;
}

export const RoarHexaSortGame: React.FC<RoarHexaSortGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 380);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [clearedStacks, setClearedStacks] = useState(0);
  const [hammers, setHammers] = useState(2);
  const [refreshes, setRefreshes] = useState(2);
  const [hammerMode, setHammerMode] = useState(false);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('lofi');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;
  const hammerModeRef = useRef(hammerMode);
  hammerModeRef.current = hammerMode;

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    cells: buildEmptyBoard(),
    tray: [null, null, null] as Array<number[] | null>,
    selectedTray: -1,
    draggingTray: -1,
    dragX: 0,
    dragY: 0,
    hoverCellIdx: -1,
    score: 0,
    cleared: 0,
    combo: 0,
    hammers: 2,
    refreshes: 2,
    resolving: false,
    flying: [] as FlyingTile[],
    particles: [] as Particle[],
    floats: [] as FloatText[],
    elapsed: 0,
  });

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  const traySlotPos = (idx: number) => ({
    x: 88 + idx * 132,
    y: 468,
  });

  const emitBurst = (x: number, y: number, color: string, count = 18) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 75 + Math.random() * 145;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        color,
        size: 3 + Math.random() * 3,
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75,
      });
    }
  };

  const refillTray = useCallback(() => {
    const s = stateRef.current;
    const activeColors = Math.min(FLAVOR_COLORS.length, 4 + Math.floor(s.cleared / 4));
    s.tray = [generateTrayStack(activeColors), generateTrayStack(activeColors), generateTrayStack(activeColors)];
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
        currentLevel: Math.max(1, Math.floor(s.cleared / 3) + 1),
        maxLevel: Math.max(1, Math.floor(s.cleared / 3) + 1),
        bestScore: s.score,
      });
    }
  }, [minScoreToWin]);

  const resolveBoardCascades = useCallback(() => {
    const s = stateRef.current;
    const cellMap = new Map<string, AxialCell>();
    s.cells.forEach((c) => cellMap.set(c.key, c));

    let didWork = false;
    let totalFlipped = 0;
    let guard = 0;

    while (guard < 24) {
      guard++;
      let movedThisPass = false;

      // 1. Merge adjacent matching top colors (transfer smaller run or mixed stack onto taller pure run)
      for (const cell of s.cells) {
        if (cell.stack.length === 0) continue;
        const tc = topColor(cell.stack);
        for (const [dq, dr] of HEX_DIRS) {
          const nb = cellMap.get(`${cell.q + dq},${cell.r + dr}`);
          if (!nb || nb.stack.length === 0) continue;
          if (topColor(nb.stack) !== tc) continue;

          // Choose receiver: prefer cell with fewer distinct colors or larger top run
          const runA = topRunLength(cell.stack);
          const runB = topRunLength(nb.stack);
          const pureA = runA === cell.stack.length;
          const pureB = runB === nb.stack.length;

          let src = nb;
          let dst = cell;
          if ((pureB && !pureA) || (pureA === pureB && runB > runA)) {
            src = cell;
            dst = nb;
          }

          const moveCount = topRunLength(src.stack);
          const srcBaseY = src.y - src.stack.length * 4.5;
          const dstBaseY = dst.y - dst.stack.length * 4.5;

          for (let k = 0; k < moveCount; k++) {
            const tileColor = src.stack.pop()!;
            dst.stack.push(tileColor);
            s.flying.push({
              fromX: src.x,
              fromY: srcBaseY + k * 4.5,
              toX: dst.x,
              toY: dstBaseY - k * 4.5,
              colorId: tileColor,
              t: 0,
              delay: totalFlipped * 0.04,
            });
            const pan = (dst.x - W / 2) / (W / 2);
            const flipIdx = totalFlipped;
            window.setTimeout(() => {
              stereoArcadeAudio.hexFlip(pan, flipIdx);
            }, Math.min(500, flipIdx * 42));
            totalFlipped++;
          }
          movedThisPass = true;
          didWork = true;
          break;
        }
        if (movedThisPass) break;
      }

      // 2. Pop any stack whose top run >= CLEAR_THRESHOLD!
      for (const cell of s.cells) {
        const run = topRunLength(cell.stack);
        if (run >= CLEAR_THRESHOLD) {
          const cId = topColor(cell.stack);
          const colObj = FLAVOR_COLORS[cId] || FLAVOR_COLORS[0];
          cell.stack.splice(cell.stack.length - run, run);
          s.cleared += 1;
          s.combo += 1;
          const pts = run * 12 * Math.min(3, s.combo);
          s.score += pts;
          setScore(s.score);
          setClearedStacks(s.cleared);

          const pan = (cell.x - W / 2) / (W / 2);
          stereoArcadeAudio.hexClear(pan, s.combo);
          stereoArcadeAudio.setIntensity(Math.min(1, 0.25 + s.combo * 0.2));
          emitBurst(cell.x, cell.y - 14, colObj.top, 24);
          s.floats.push({
            x: cell.x,
            y: cell.y - 24,
            text: `${s.combo >= 2 ? `COMBO x${s.combo} ` : ''}+${pts}`,
            color: colObj.top,
            life: 1.05,
          });
          movedThisPass = true;
          didWork = true;
        }
      }

      if (!movedThisPass) break;
    }

    if (!didWork) {
      s.combo = 0;
      stereoArcadeAudio.setIntensity(0.15);
    }

    // Refill tray if all 3 placed
    if (s.tray.every((t) => t === null)) {
      refillTray();
    }

    // Check game over (no empty cell left & no hammers)
    const hasEmpty = s.cells.some((c) => c.stack.length === 0);
    if (!hasEmpty && s.hammers <= 0) {
      window.setTimeout(() => finishGame(), 480);
    }
  }, [finishGame, refillTray]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.cells = buildEmptyBoard();
    s.score = 0;
    s.cleared = 0;
    s.combo = 0;
    s.hammers = 2;
    s.refreshes = 2;
    s.selectedTray = -1;
    s.draggingTray = -1;
    s.hoverCellIdx = -1;
    s.flying = [];
    s.particles = [];
    s.floats = [];
    // Seed 3 starter stacks on outer hexes so board feels alive right away
    s.cells[0].stack = [0, 0, 0, 1, 1];
    s.cells[9].stack = [1, 1, 1];
    s.cells[18].stack = [2, 2, 2, 0, 0];
    refillTray();

    setPhase('playing');
    setScore(0);
    setClearedStacks(0);
    setHammers(2);
    setRefreshes(2);
    setHammerMode(false);
    setClaimed(false);
    setClaimError('');
    setShowFx(false);

    stereoArcadeAudio.setIntensity(0.15);
    stereoArcadeAudio.startBgm(bgmTrack);
  }, [bgmTrack, refillTray]);

  const placeStackOnCell = useCallback(
    (trayIdx: number, cellIdx: number) => {
      const s = stateRef.current;
      const stack = s.tray[trayIdx];
      const cell = s.cells[cellIdx];
      if (!stack || !cell || cell.stack.length > 0) return false;
      cell.stack = [...stack];
      s.tray[trayIdx] = null;
      s.selectedTray = -1;
      s.score += 10;
      setScore(s.score);
      stereoArcadeAudio.hexPlace((cell.x - W / 2) / (W / 2));
      resolveBoardCascades();
      return true;
    },
    [resolveBoardCascades]
  );

  const findNearestEmptyCell = (x: number, y: number): number => {
    const s = stateRef.current;
    let best = -1;
    let bestD = HEX_R * 1.15;
    s.cells.forEach((c, idx) => {
      if (c.stack.length > 0) return;
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    });
    return best;
  };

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

    // Hammer tool mode: smash any occupied cell!
    if (hammerModeRef.current && s.hammers > 0) {
      const hitIdx = s.cells.findIndex((c) => c.stack.length > 0 && Math.hypot(pt.x - c.x, pt.y - c.y) < HEX_R * 1.05);
      if (hitIdx >= 0) {
        const cell = s.cells[hitIdx];
        cell.stack = [];
        s.hammers -= 1;
        setHammers(s.hammers);
        setHammerMode(false);
        stereoArcadeAudio.hexClear((cell.x - W / 2) / (W / 2), 2);
        emitBurst(cell.x, cell.y, '#FDE047', 22);
        s.floats.push({ x: cell.x, y: cell.y - 16, text: isVi ? 'ĐẬP SẠCH!' : 'SMASHED!', color: '#FDE047', life: 0.9 });
      }
      return;
    }

    // Check tray hit
    for (let i = 0; i < 3; i++) {
      if (!s.tray[i]) continue;
      const slot = traySlotPos(i);
      if (Math.hypot(pt.x - slot.x, pt.y - slot.y) < 48) {
        e.currentTarget.setPointerCapture(e.pointerId);
        s.draggingTray = i;
        s.selectedTray = i;
        s.dragX = pt.x;
        s.dragY = pt.y - 26;
        s.hoverCellIdx = findNearestEmptyCell(s.dragX, s.dragY);
        stereoArcadeAudio.uiClick();
        return;
      }
    }

    // Or tap empty cell if a tray stack is already selected
    if (s.selectedTray >= 0 && s.tray[s.selectedTray]) {
      const idx = findNearestEmptyCell(pt.x, pt.y);
      if (idx >= 0) {
        placeStackOnCell(s.selectedTray, idx);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.draggingTray < 0) return;
    const pt = toCanvasPt(e);
    s.dragX = pt.x;
    s.dragY = pt.y - 28;
    s.hoverCellIdx = findNearestEmptyCell(s.dragX, s.dragY);
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (s.draggingTray < 0) return;
    const trayIdx = s.draggingTray;
    const targetIdx = s.hoverCellIdx;
    s.draggingTray = -1;
    s.hoverCellIdx = -1;
    if (targetIdx >= 0) {
      placeStackOnCell(trayIdx, targetIdx);
    }
  };

  const useRefreshTray = () => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.refreshes <= 0) return;
    s.refreshes -= 1;
    setRefreshes(s.refreshes);
    refillTray();
    stereoArcadeAudio.uiClick();
  };

  // Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const drawHexPoly = (cx: number, cy: number, r: number, ySquash = 0.86) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * ySquash;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const drawHexTile = (cx: number, cy: number, r: number, colorId: number, showCount?: number) => {
      const col = FLAVOR_COLORS[colorId] || FLAVOR_COLORS[0];
      // Side extrusion
      drawHexPoly(cx, cy + 4.5, r, 0.84);
      ctx.fillStyle = col.side;
      ctx.fill();

      // Top glossy face
      drawHexPoly(cx, cy, r, 0.84);
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, col.top);
      grad.addColorStop(0.55, col.fill);
      grad.addColorStop(1, col.side);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (showCount && showCount >= 2) {
        ctx.fillStyle = '#09120E';
        ctx.font = '900 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(showCount), cx, cy);
      }
    };

    const drawStack = (cx: number, cy: number, stack: number[], r: number, highlight = false) => {
      const visible = stack.slice(-14);
      const topRun = topRunLength(stack);
      visible.forEach((cId, i) => {
        const yOff = cy - i * 4.5;
        const isTop = i === visible.length - 1;
        drawHexTile(cx, yOff, r, cId, isTop ? topRun : undefined);
      });
      if (highlight && visible.length > 0) {
        drawHexPoly(cx, cy - (visible.length - 1) * 4.5, r + 3, 0.84);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    };

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;

      // Update flying tiles
      for (let i = s.flying.length - 1; i >= 0; i--) {
        const fl = s.flying[i];
        if (fl.delay > 0) {
          fl.delay -= dt;
        } else {
          fl.t += dt * 4.2;
          if (fl.t >= 1) s.flying.splice(i, 1);
        }
      }
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.floats.length - 1; i >= 0; i--) {
        const f = s.floats[i];
        f.y -= 34 * dt;
        f.life -= dt;
        if (f.life <= 0) s.floats.splice(i, 1);
      }

      // ===== RENDER =====
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#072218');
      bg.addColorStop(0.7, '#0D3526');
      bg.addColorStop(1, '#041610');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle board halo
      const halo = ctx.createRadialGradient(BOARD_CX, BOARD_CY, 30, BOARD_CX, BOARD_CY, 195);
      halo.addColorStop(0, 'rgba(198,166,103,0.16)');
      halo.addColorStop(1, 'rgba(198,166,103,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      // Draw Board Base Slots (sorted top-to-bottom by Y for clean 2.5D overlap)
      const sortedCells = [...s.cells].sort((a, b) => a.y - b.y);
      for (const cell of sortedCells) {
        const idx = s.cells.indexOf(cell);
        const isHover = idx === s.hoverCellIdx;
        drawHexPoly(cell.x, cell.y + 4, HEX_R - 2, 0.84);
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fill();

        drawHexPoly(cell.x, cell.y, HEX_R - 2, 0.84);
        ctx.fillStyle = isHover ? 'rgba(253,224,71,0.28)' : 'rgba(255,255,255,0.08)';
        ctx.strokeStyle = isHover
          ? '#FDE047'
          : hammerModeRef.current && cell.stack.length > 0
            ? '#FB7185'
            : 'rgba(198,166,103,0.34)';
        ctx.lineWidth = isHover ? 2.5 : 1.4;
        ctx.fill();
        ctx.stroke();

        if (cell.stack.length > 0) {
          drawStack(cell.x, cell.y, cell.stack, HEX_R - 5, hammerModeRef.current);
        }
      }

      // Flying Domino Tiles (parabolic 3D flip arcs!)
      for (const fl of s.flying) {
        if (fl.delay > 0) continue;
        const t = Math.min(1, fl.t);
        const x = fl.fromX + (fl.toX - fl.fromX) * t;
        const arcH = Math.sin(t * Math.PI) * 58;
        const y = fl.fromY + (fl.toY - fl.fromY) * t - arcH;
        drawHexTile(x, y, HEX_R - 6, fl.colorId);
      }

      // Bottom Tray Dock
      ctx.fillStyle = 'rgba(2,18,12,0.72)';
      ctx.strokeStyle = 'rgba(198,166,103,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(18, 404, W - 36, 118, 18);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const slot = traySlotPos(i);
        const st = s.tray[i];
        drawHexPoly(slot.x, slot.y + 4, 30, 0.84);
        ctx.fillStyle = s.selectedTray === i ? 'rgba(253,224,71,0.2)' : 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = s.selectedTray === i ? '#FDE047' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();

        if (st && s.draggingTray !== i) {
          drawStack(slot.x, slot.y, st, 27, s.selectedTray === i);
        }
      }

      // Actively Dragged Stack
      if (s.draggingTray >= 0 && s.tray[s.draggingTray]) {
        drawStack(s.dragX, s.dragY, s.tray[s.draggingTray]!, HEX_R - 4, true);
      }

      // Particles & Floating Popups
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const f of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.2));
        ctx.font = '900 16px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#041A12';
        ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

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
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Đã nổ' : 'Clears'}</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">{clearedStacks}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Mục tiêu' : 'Goal'}</div>
          <div className="font-mono text-sm font-black text-sky-400 tabular-nums">{minScoreToWin}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Board Canvas */}
      <div className="relative w-full aspect-[440/540] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#072218]">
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
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#C6A667] to-emerald-600 flex items-center justify-center shadow-lg mb-3">
              <Layers className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-[#FDE68A]">ROAR HEXA SORT 3D</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[310px] leading-relaxed">
              {isVi
                ? `Kéo hoặc chạm thả chồng lục giác hương vị lên bàn! Các ô cùng màu cạnh nhau tự lật sóng 3D gộp lại — đủ ${CLEAR_THRESHOLD} tầng cùng màu sẽ nổ tung ăn Combo cực đã.`
                : `Drag or tap flavor hex stacks onto empty cells! Matching adjacent colors domino-flip together — stack ${CLEAR_THRESHOLD}+ of one color to burst for huge combos.`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu xếp lục giác' : 'Start Sorting'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'BẬC THẦY HEXA SORT!' : 'HEXA MASTER!') : (isVi ? 'HẾT Ô TRỐNG TRÊN BÀN' : 'BOARD FULL')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi
                  ? `Phá nổ ${clearedStacks} chồng lục giác · Mở quà ROAR ngay!`
                  : `Cleared ${clearedStacks} hex stacks · Claim your ROAR prize!`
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

      {/* Power-Up Tool Bar */}
      <div className="w-full grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={phase !== 'playing' || hammers <= 0}
          onClick={() => setHammerMode((v) => !v)}
          className={`py-2.5 px-3 rounded-xl border font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 ${
            hammerMode
              ? 'bg-rose-600 border-rose-300 text-white'
              : 'bg-[#041C12] hover:bg-[#08301F] border-[#C6A667]/30 text-white'
          }`}
        >
          <Hammer className="w-3.5 h-3.5" />
          {hammerMode
            ? isVi ? 'Chạm 1 chồng để đập!' : 'Tap a stack to smash!'
            : `${isVi ? 'Búa Phá Ô' : 'Hammer'} (${hammers})`}
        </button>
        <button
          type="button"
          disabled={phase !== 'playing' || refreshes <= 0}
          onClick={useRefreshTray}
          className="py-2.5 px-3 rounded-xl bg-[#041C12] hover:bg-[#08301F] border border-[#C6A667]/30 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#C6A667]" />
          {isVi ? `Đổi Khay (${refreshes})` : `Refresh (${refreshes})`}
        </button>
      </div>
    </div>
  );
};
