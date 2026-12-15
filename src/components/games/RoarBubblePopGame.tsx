import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Music,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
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

interface RoarBubblePopGameProps {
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
const COLS_EVEN = 9;
const COLS_ODD = 8;
const MAX_ROWS = 12;
const R = 21.5;
const ROW_H = R * Math.sqrt(3);
const LEFT_PAD = (W - COLS_EVEN * R * 2) / 2;
const TOP_BASE = 34;
const LAUNCH_X = W / 2;
const LAUNCH_Y = H - 46;
const SHOT_SPEED = 13.5;

interface OrbColor {
  id: number;
  fill: string;
  light: string;
  dark: string;
  label: string;
  glyph: string;
}

const ORB_COLORS: OrbColor[] = [
  { id: 0, fill: '#DC2626', light: '#FCA5A5', dark: '#7F1D1D', label: 'Robusta', glyph: 'R' },
  { id: 1, fill: '#10B981', light: '#A7F3D0', dark: '#065F46', label: 'Arabica', glyph: 'A' },
  { id: 2, fill: '#F59E0B', light: '#FDE68A', dark: '#92400E', label: 'Culi', glyph: 'C' },
  { id: 3, fill: '#0EA5E9', light: '#BAE6FD', dark: '#075985', label: 'ColdBrew', glyph: 'B' },
  { id: 4, fill: '#9333EA', light: '#E9D5FF', dark: '#581C87', label: 'Reserve', glyph: '★' },
];

const BOMB_COLOR = 99;

interface FlyingOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  trail: Array<{ x: number; y: number }>;
}

interface FallingOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  alpha: number;
}

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  big?: boolean;
}

function colsForRow(row: number, parityOffset: number): number {
  return (row + parityOffset) % 2 === 0 ? COLS_EVEN : COLS_ODD;
}

function cellToXY(row: number, col: number, parityOffset: number, ceilingY: number): { x: number; y: number } {
  const isOdd = (row + parityOffset) % 2 === 1;
  const x = LEFT_PAD + R + col * R * 2 + (isOdd ? R : 0);
  const y = ceilingY + row * ROW_H;
  return { x, y };
}

function getNeighbors(row: number, col: number, parityOffset: number): Array<[number, number]> {
  const isOdd = (row + parityOffset) % 2 === 1;
  const deltas: Array<[number, number]> = isOdd
    ? [
        [0, -1],
        [0, 1],
        [-1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 0],
        [1, -1],
        [1, 0],
      ];
  const out: Array<[number, number]> = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < MAX_ROWS) {
      const maxC = colsForRow(nr, parityOffset);
      if (nc >= 0 && nc < maxC) out.push([nr, nc]);
    }
  }
  return out;
}

function buildStageGrid(stage: number): number[][] {
  const rowsToFill = Math.min(6, 4 + Math.floor((stage - 1) / 2));
  const colorCount = Math.min(ORB_COLORS.length, stage === 1 ? 4 : 5);
  const grid: number[][] = [];
  for (let r = 0; r < MAX_ROWS; r++) {
    const cLen = colsForRow(r, 0);
    const rowArr = new Array<number>(cLen).fill(-1);
    if (r < rowsToFill) {
      for (let c = 0; c < cLen; c++) {
        // Cluster adjacent colors slightly so satisfying pops are immediately available
        const prev = c > 0 ? rowArr[c - 1] : -1;
        if (prev >= 0 && Math.random() < 0.38) {
          rowArr[c] = prev;
        } else {
          rowArr[c] = Math.floor(Math.random() * colorCount);
        }
      }
    }
    grid.push(rowArr);
  }
  return grid;
}

export const RoarBubblePopGame: React.FC<RoarBubblePopGameProps> = ({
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
  const gridRef = useRef<number[][]>(buildStageGrid(1));
  const parityRef = useRef<number>(0);
  const ceilingYRef = useRef<number>(TOP_BASE);
  const aimAngleRef = useRef<number>(-Math.PI / 2);
  const flyingRef = useRef<FlyingOrb | null>(null);
  const fallingRef = useRef<FallingOrb[]>([]);
  const particlesRef = useRef<PopParticle[]>([]);
  const floatsRef = useRef<FloatText[]>([]);
  const juiceRef = useRef(createJuiceState(W, H, 26));
  const [lofiOn, setLofiOn] = useState<boolean>(gameSound.lofiActive);

  const [stage, setStage] = useState<number>(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState<number>(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [combo, setCombo] = useState<number>(0);
  const [bombCharge, setBombCharge] = useState<number>(0);
  const [shotsUntilDrop, setShotsUntilDrop] = useState<number>(6);
  const [currentColor, setCurrentColor] = useState<number>(0);
  const [nextColor, setNextColor] = useState<number>(1);
  const [phase, setPhase] = useState<'playing' | 'cleared' | 'gameover'>('playing');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef(stage);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const bombChargeRef = useRef(0);
  const shotsDropRef = useRef(6);
  const curColorRef = useRef(0);
  const nextColorRef = useRef(1);
  const phaseRef = useRef<'playing' | 'cleared' | 'gameover'>('playing');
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

  const pickAvailableColor = useCallback((exclude?: number): number => {
    const present = new Set<number>();
    for (const row of gridRef.current) {
      for (const c of row) {
        if (c >= 0 && c < ORB_COLORS.length) present.add(c);
      }
    }
    const pool = present.size > 0 ? Array.from(present) : [0, 1, 2, 3];
    if (exclude !== undefined && pool.length > 1) {
      const filtered = pool.filter((x) => x !== exclude);
      if (filtered.length > 0) return filtered[Math.floor(Math.random() * filtered.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }, []);

  const initStage = useCallback(
    (nextStageNum: number, resetScore = false) => {
      gridRef.current = buildStageGrid(nextStageNum);
      parityRef.current = 0;
      ceilingYRef.current = TOP_BASE;
      flyingRef.current = null;
      fallingRef.current = [];
      particlesRef.current = [];
      floatsRef.current = [];
      stageRef.current = nextStageNum;
      setStage(nextStageNum);
      setMaxStage((m) => Math.max(m, nextStageNum));
      if (resetScore) {
        scoreRef.current = 0;
        setScore(0);
        setClaimed(false);
      }
      comboRef.current = 0;
      setCombo(0);
      bombChargeRef.current = 0;
      setBombCharge(0);
      const dropEvery = Math.max(4, 7 - Math.floor(nextStageNum / 2));
      shotsDropRef.current = dropEvery;
      setShotsUntilDrop(dropEvery);
      const c1 = pickAvailableColor();
      const c2 = pickAvailableColor(c1);
      curColorRef.current = c1;
      nextColorRef.current = c2;
      setCurrentColor(c1);
      setNextColor(c2);
      phaseRef.current = 'playing';
      setPhase('playing');
      setShowFireworks(false);
    },
    [pickAvailableColor]
  );

  useEffect(() => {
    initStage(stageRef.current, true);
  }, [initStage]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 2.2 + Math.random() * 4.5;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.2,
        size: 3 + Math.random() * 3.5,
        color,
        life: 1,
      });
    }
  }, []);

  const addCeilingRow = useCallback(() => {
    const colorCount = Math.min(ORB_COLORS.length, stageRef.current === 1 ? 4 : 5);
    parityRef.current = (parityRef.current + 1) % 2;
    const newRowLen = colsForRow(0, parityRef.current);
    const newRow: number[] = [];
    for (let c = 0; c < newRowLen; c++) {
      newRow.push(Math.floor(Math.random() * colorCount));
    }
    gridRef.current.unshift(newRow);
    // Keep exact MAX_ROWS
    if (gridRef.current.length > MAX_ROWS) {
      gridRef.current.pop();
    }
    // Check danger line
    for (let r = MAX_ROWS - 1; r >= 0; r--) {
      for (let c = 0; c < gridRef.current[r].length; c++) {
        if (gridRef.current[r][c] >= 0) {
          const { y } = cellToXY(r, c, parityRef.current, ceilingYRef.current);
          if (y + R >= LAUNCH_Y - 56) {
            phaseRef.current = 'gameover';
            setPhase('gameover');
            if (soundRef.current) gameSound.gameOver();
            return;
          }
        }
      }
    }
  }, []);

  const settleOrb = useCallback(
    (orb: FlyingOrb) => {
      // Find nearest empty grid cell to orb (x, y)
      let bestR = 0;
      let bestC = 0;
      let bestDist = Infinity;
      const grid = gridRef.current;

      for (let r = 0; r < MAX_ROWS; r++) {
        const len = colsForRow(r, parityRef.current);
        if (!grid[r] || grid[r].length !== len) {
          grid[r] = new Array<number>(len).fill(-1);
        }
        for (let c = 0; c < len; c++) {
          if (grid[r][c] >= 0) continue;
          const pos = cellToXY(r, c, parityRef.current, ceilingYRef.current);
          const d = Math.hypot(pos.x - orb.x, pos.y - orb.y);
          if (d < bestDist) {
            bestDist = d;
            bestR = r;
            bestC = c;
          }
        }
      }

      const snapPos = cellToXY(bestR, bestC, parityRef.current, ceilingYRef.current);
      let clearedCells: Array<[number, number]> = [];

      if (orb.color === BOMB_COLOR) {
        // Golden Bomb blasts radius-2 with Mega Explosion + Forked Lightning + Praise!
        triggerBombExplosion(juiceRef.current, snapPos.x, snapPos.y, 'mega', '#FACC15');
        triggerLightning(juiceRef.current, snapPos.x, 12, snapPos.x, snapPos.y, '#FEF08A', true);
        triggerPraise(
          juiceRef.current,
          isVi ? 'BÙM! BOM VÀNG NỔ TUNG!' : 'BOOM! GOLDEN BLAST!',
          W / 2,
          Math.max(120, snapPos.y - 34),
          'fire'
        );
        if (soundRef.current) {
          gameSound.megaBombBlast();
          gameSound.lightningStrike();
        }
        spawnBurst(snapPos.x, snapPos.y, '#FACC15', 28);
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] >= 0) {
              const p = cellToXY(r, c, parityRef.current, ceilingYRef.current);
              if (Math.hypot(p.x - snapPos.x, p.y - snapPos.y) <= R * 4.4) {
                clearedCells.push([r, c]);
              }
            }
          }
        }
      } else {
        grid[bestR][bestC] = orb.color;
        // BFS connected same-color cluster
        const visited = new Set<string>([`${bestR},${bestC}`]);
        const queue: Array<[number, number]> = [[bestR, bestC]];
        const cluster: Array<[number, number]> = [[bestR, bestC]];
        while (queue.length > 0) {
          const [cr, cc] = queue.shift()!;
          for (const [nr, nc] of getNeighbors(cr, cc, parityRef.current)) {
            const k = `${nr},${nc}`;
            if (!visited.has(k) && grid[nr][nc] === orb.color) {
              visited.add(k);
              queue.push([nr, nc]);
              cluster.push([nr, nc]);
            }
          }
        }
        if (cluster.length >= 3) {
          clearedCells = cluster;
        }
      }

      let gained = 0;
      if (clearedCells.length > 0) {
        comboRef.current += 1;
        setCombo(comboRef.current);
        for (const [r, c] of clearedCells) {
          const colId = grid[r][c];
          const p = cellToXY(r, c, parityRef.current, ceilingYRef.current);
          const hex = ORB_COLORS[colId]?.fill || '#FACC15';
          spawnBurst(p.x, p.y, hex, 10);
          grid[r][c] = -1;
        }

        // BFS from top row (row 0) to detect floating disconnected orbs!
        const anchored = new Set<string>();
        const aQueue: Array<[number, number]> = [];
        for (let c = 0; c < grid[0].length; c++) {
          if (grid[0][c] >= 0) {
            anchored.add(`0,${c}`);
            aQueue.push([0, c]);
          }
        }
        while (aQueue.length > 0) {
          const [cr, cc] = aQueue.shift()!;
          for (const [nr, nc] of getNeighbors(cr, cc, parityRef.current)) {
            const k = `${nr},${nc}`;
            if (!anchored.has(k) && grid[nr][nc] >= 0) {
              anchored.add(k);
              aQueue.push([nr, nc]);
            }
          }
        }

        let droppedCount = 0;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] >= 0 && !anchored.has(`${r},${c}`)) {
              const p = cellToXY(r, c, parityRef.current, ceilingYRef.current);
              fallingRef.current.push({
                x: p.x,
                y: p.y,
                vx: (Math.random() - 0.5) * 3.2,
                vy: -2.2 - Math.random() * 2,
                color: grid[r][c],
                alpha: 1,
              });
              grid[r][c] = -1;
              droppedCount += 1;
            }
          }
        }

        const popPts = clearedCells.length * 15 * Math.min(4, comboRef.current);
        const dropPts = droppedCount * 35;
        gained = popPts + dropPts;
        scoreRef.current += gained;
        setScore(scoreRef.current);
        setBestScore((b) => Math.max(b, scoreRef.current));
        juiceRef.current.shakeTrauma = Math.min(16, juiceRef.current.shakeTrauma + 3 + Math.floor((clearedCells.length + droppedCount) / 2));

        if (orb.color !== BOMB_COLOR) {
          triggerBombExplosion(
            juiceRef.current,
            snapPos.x,
            snapPos.y,
            clearedCells.length >= 5 || droppedCount >= 3 ? 'mega' : 'medium',
            ORB_COLORS[orb.color]?.light || '#FACC15'
          );
        }

        if (soundRef.current && orb.color !== BOMB_COLOR) {
          gameSound.bubblePop(comboRef.current);
        }

        // Forked lightning strike on combo >= 2 or avalanche drops!
        if (droppedCount >= 2 || comboRef.current >= 2 || clearedCells.length >= 5) {
          const strikeX = Math.max(60, Math.min(W - 60, snapPos.x));
          triggerLightning(
            juiceRef.current,
            strikeX + (Math.random() - 0.5) * 90,
            10,
            snapPos.x,
            snapPos.y,
            droppedCount >= 2 ? '#FEF08A' : '#7DD3FC',
            true
          );
          if (soundRef.current) {
            if (droppedCount >= 2 || comboRef.current >= 3) gameSound.lightningStrike();
            gameSound.praiseChime(Math.min(5, comboRef.current + (droppedCount > 0 ? 1 : 0)));
          }
          const pr = droppedCount >= 3
            ? { text: isVi ? 'SẤM SÉT SỤP DÂY CHUYỀN!' : 'LIGHTNING AVALANCHE!', tone: 'lightning' as const }
            : getPraiseByTier(comboRef.current, isVi);
          triggerPraise(
            juiceRef.current,
            pr.text,
            W / 2,
            Math.max(110, Math.min(H - 180, snapPos.y)),
            pr.tone,
            `+${gained} PTS · COMBO x${comboRef.current}`
          );
        }

        floatsRef.current.push({
          x: snapPos.x,
          y: snapPos.y - 10,
          text: droppedCount > 0 ? `+${gained} AVALANCHE!` : `+${gained}${comboRef.current > 1 ? ` x${comboRef.current}` : ''}`,
          color: droppedCount > 0 ? '#FEF08A' : '#A7F3D0',
          life: 1,
          big: droppedCount >= 3 || comboRef.current >= 3,
        });

        // Charge Golden Bomb
        if (orb.color !== BOMB_COLOR) {
          bombChargeRef.current = Math.min(100, bombChargeRef.current + 22);
          setBombCharge(bombChargeRef.current);
          if (bombChargeRef.current >= 100 && nextColorRef.current !== BOMB_COLOR) {
            nextColorRef.current = BOMB_COLOR;
            setNextColor(BOMB_COLOR);
            bombChargeRef.current = 0;
            setBombCharge(0);
            if (soundRef.current) gameSound.blockBombReady();
          }
        }
      } else {
        comboRef.current = 0;
        setCombo(0);
        if (soundRef.current) gameSound.blockSnap();
        shotsDropRef.current -= 1;
        if (shotsDropRef.current <= 0) {
          const resetEvery = Math.max(4, 7 - Math.floor(stageRef.current / 2));
          shotsDropRef.current = resetEvery;
          addCeilingRow();
        }
        setShotsUntilDrop(shotsDropRef.current);
      }

      // Check board clear
      let remaining = 0;
      let lowestY = 0;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] >= 0) {
            remaining += 1;
            const p = cellToXY(r, c, parityRef.current, ceilingYRef.current);
            if (p.y > lowestY) lowestY = p.y;
          }
        }
      }

      if (remaining === 0) {
        const clearBonus = 250 + stageRef.current * 50;
        scoreRef.current += clearBonus;
        setScore(scoreRef.current);
        setBestScore((b) => Math.max(b, scoreRef.current));
        phaseRef.current = 'cleared';
        setPhase('cleared');
        setShowFireworks(true);
        if (soundRef.current) gameSound.victoryFanfare();
        return;
      }

      if (lowestY + R >= LAUNCH_Y - 56) {
        phaseRef.current = 'gameover';
        setPhase('gameover');
        if (soundRef.current) gameSound.gameOver();
        return;
      }

      // Advance orb queue
      const upcoming = nextColorRef.current;
      curColorRef.current = upcoming;
      setCurrentColor(upcoming);
      const freshNext = pickAvailableColor(upcoming === BOMB_COLOR ? undefined : upcoming);
      nextColorRef.current = freshNext;
      setNextColor(freshNext);
    },
    [addCeilingRow, pickAvailableColor, spawnBurst]
  );

  const fireOrb = useCallback(() => {
    if (phaseRef.current !== 'playing' || flyingRef.current) return;
    const angle = aimAngleRef.current;
    flyingRef.current = {
      x: LAUNCH_X,
      y: LAUNCH_Y,
      vx: Math.cos(angle) * SHOT_SPEED,
      vy: Math.sin(angle) * SHOT_SPEED,
      color: curColorRef.current,
      trail: [],
    };
    if (soundRef.current) gameSound.bubbleShoot();
  }, []);

  const swapOrbs = useCallback(() => {
    if (phaseRef.current !== 'playing' || flyingRef.current) return;
    const tmp = curColorRef.current;
    curColorRef.current = nextColorRef.current;
    nextColorRef.current = tmp;
    setCurrentColor(curColorRef.current);
    setNextColor(nextColorRef.current);
    if (soundRef.current) gameSound.flip();
  }, []);

  const updateAimFromClient = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const dx = x - LAUNCH_X;
    const dy = Math.min(-24, y - LAUNCH_Y);
    const raw = Math.atan2(dy, dx);
    aimAngleRef.current = Math.max(-Math.PI + 0.16, Math.min(-0.16, raw));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        swapOrbs();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [swapOrbs]);

  // Main 60fps Canvas Loop
  useEffect(() => {
    let rafId = 0;

    const drawOrb = (ctx: CanvasRenderingContext2D, x: number, y: number, colorId: number, radius = R - 1) => {
      ctx.save();
      if (colorId === BOMB_COLOR) {
        const g = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 2, x, y, radius);
        g.addColorStop(0, '#FEF9C3');
        g.addColorStop(0.55, '#F59E0B');
        g.addColorStop(1, '#78350F');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#071E14';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💣', x, y + 1);
      } else {
        const pal = ORB_COLORS[colorId] || ORB_COLORS[0];
        const g = ctx.createRadialGradient(x - radius * 0.32, y - radius * 0.32, 2, x, y, radius);
        g.addColorStop(0, pal.light);
        g.addColorStop(0.45, pal.fill);
        g.addColorStop(1, pal.dark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        // Gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.ellipse(x - radius * 0.28, y - radius * 0.3, radius * 0.28, radius * 0.16, -0.5, 0, Math.PI * 2);
        ctx.fill();
        // Letter mark for color-blind accessibility
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pal.glyph, x, y + 2);
      }
      ctx.restore();
    };

    const tick = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Physics step for flying orb (sub-stepped for razor-sharp collisions)
          const fly = flyingRef.current;
          if (fly) {
            const subSteps = 3;
            let collided = false;
            for (let s = 0; s < subSteps && !collided; s++) {
              fly.x += fly.vx / subSteps;
              fly.y += fly.vy / subSteps;
              if (fly.x <= R + 4) {
                fly.x = R + 4;
                fly.vx = Math.abs(fly.vx);
                if (soundRef.current) gameSound.bubbleWallBounce();
              } else if (fly.x >= W - R - 4) {
                fly.x = W - R - 4;
                fly.vx = -Math.abs(fly.vx);
                if (soundRef.current) gameSound.bubbleWallBounce();
              }
              if (fly.y <= ceilingYRef.current) {
                collided = true;
                break;
              }
              const grid = gridRef.current;
              for (let r = 0; r < MAX_ROWS && !collided; r++) {
                for (let c = 0; c < grid[r].length; c++) {
                  if (grid[r][c] >= 0) {
                    const p = cellToXY(r, c, parityRef.current, ceilingYRef.current);
                    if (Math.hypot(p.x - fly.x, p.y - fly.y) <= R * 1.86) {
                      collided = true;
                      break;
                    }
                  }
                }
              }
            }
            fly.trail.push({ x: fly.x, y: fly.y });
            if (fly.trail.length > 10) fly.trail.shift();
            if (collided) {
              flyingRef.current = null;
              settleOrb(fly);
            }
          }

          // Update falling avalanche orbs
          for (const f of fallingRef.current) {
            f.x += f.vx;
            f.y += f.vy;
            f.vy += 0.45;
            if (f.y > H - 20) f.alpha -= 0.14;
          }
          fallingRef.current = fallingRef.current.filter((f) => f.alpha > 0 && f.y < H + 40);

          // Particles & floats
          for (const p of particlesRef.current) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.18;
            p.life -= 0.032;
          }
          particlesRef.current = particlesRef.current.filter((p) => p.life > 0);

          for (const ft of floatsRef.current) {
            ft.y -= 1.2;
            ft.life -= 0.022;
          }
          floatsRef.current = floatsRef.current.filter((ft) => ft.life > 0);
          stepJuice(juiceRef.current, W, H);

          // --- RENDER ---
          ctx.save();
          applyJuiceShake(ctx, juiceRef.current, W, H);

          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#04140D');
          bg.addColorStop(0.55, '#0B2B1E');
          bg.addColorStop(1, '#051810');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, W, H);
          drawChillAtmosphere(ctx, juiceRef.current, W, H);

          // Danger horizon line
          const dangerY = LAUNCH_Y - 56;
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
          ctx.setLineDash([7, 7]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(14, dangerY);
          ctx.lineTo(W - 14, dangerY);
          ctx.stroke();
          ctx.restore();

          // Reflective Dotted Laser Trajectory Preview
          if (phaseRef.current === 'playing' && !flyingRef.current) {
            let rx = LAUNCH_X;
            let ry = LAUNCH_Y;
            let rvx = Math.cos(aimAngleRef.current) * 8;
            let rvy = Math.sin(aimAngleRef.current) * 8;
            const aimColor = curColorRef.current === BOMB_COLOR ? '#FEF08A' : ORB_COLORS[curColorRef.current]?.light || '#FDE68A';
            ctx.save();
            for (let step = 0; step < 52; step++) {
              rx += rvx;
              ry += rvy;
              if (rx <= R + 4) {
                rx = R + 4;
                rvx = Math.abs(rvx);
              } else if (rx >= W - R - 4) {
                rx = W - R - 4;
                rvx = -Math.abs(rvx);
              }
              if (ry <= ceilingYRef.current) break;
              let hit = false;
              const grid = gridRef.current;
              for (let r = 0; r < MAX_ROWS && !hit; r++) {
                for (let c = 0; c < grid[r].length; c++) {
                  if (grid[r][c] >= 0) {
                    const p = cellToXY(r, c, parityRef.current, ceilingYRef.current);
                    if (Math.hypot(p.x - rx, p.y - ry) <= R * 1.85) hit = true;
                  }
                }
              }
              if (step % 2 === 0) {
                ctx.fillStyle = aimColor;
                ctx.globalAlpha = Math.max(0.15, 0.85 - step * 0.014);
                ctx.beginPath();
                ctx.arc(rx, ry, step === 0 ? 0 : 3.2, 0, Math.PI * 2);
                ctx.fill();
              }
              if (hit) break;
            }
            ctx.restore();
          }

          // Grid orbs
          const grid = gridRef.current;
          for (let r = 0; r < MAX_ROWS; r++) {
            for (let c = 0; c < grid[r].length; c++) {
              const cid = grid[r][c];
              if (cid >= 0) {
                const pos = cellToXY(r, c, parityRef.current, ceilingYRef.current);
                drawOrb(ctx, pos.x, pos.y, cid);
              }
            }
          }

          // Falling orbs
          for (const f of fallingRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, f.alpha);
            drawOrb(ctx, f.x, f.y, f.color, R - 2);
            ctx.restore();
          }

          // Flying orb + trail
          if (flyingRef.current) {
            const f = flyingRef.current;
            const trColor = f.color === BOMB_COLOR ? '#FACC15' : ORB_COLORS[f.color]?.light || '#FDE68A';
            f.trail.forEach((pt, idx) => {
              ctx.save();
              ctx.globalAlpha = ((idx + 1) / f.trail.length) * 0.35;
              ctx.fillStyle = trColor;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, (idx + 1) * 1.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
            drawOrb(ctx, f.x, f.y, f.color);
          }

          // Cannon pedestal + current & next orb
          ctx.save();
          ctx.translate(LAUNCH_X, LAUNCH_Y);
          ctx.rotate(aimAngleRef.current + Math.PI / 2);
          ctx.fillStyle = '#C6A667';
          ctx.beginPath();
          ctx.roundRect(-8, -38, 16, 26, 6);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = '#123A27';
          ctx.strokeStyle = '#C6A667';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(LAUNCH_X, LAUNCH_Y, 27, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (!flyingRef.current) {
            drawOrb(ctx, LAUNCH_X, LAUNCH_Y, curColorRef.current, 18);
          }

          // Next orb preview badge on left of cannon
          ctx.fillStyle = 'rgba(7,30,20,0.85)';
          ctx.strokeStyle = 'rgba(198,166,103,0.5)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(LAUNCH_X - 66, LAUNCH_Y + 4, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawOrb(ctx, LAUNCH_X - 66, LAUNCH_Y + 4, nextColorRef.current, 13);

          // Particles
          for (const p of particlesRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Floating texts
          for (const ft of floatsRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.fillStyle = ft.color;
            ctx.font = ft.big ? '800 18px sans-serif' : '700 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
          }

          drawJuiceOverlay(ctx, juiceRef.current, W, H);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [settleOrb]);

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

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#05160E] border-b border-white/10">
        <div className="flex items-center gap-4 text-xs sm:text-sm font-mono tabular-nums">
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Màn' : 'Stage'}</span>
            <span className="font-bold text-white">{stage}</span>
          </div>
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Điểm' : 'Score'}</span>
            <span className="font-bold text-[#FEF08A]">{score}</span>
          </div>
          <div>
            <span className="text-white/50 mr-1.5">{isVi ? 'Kỷ lục' : 'Best'}</span>
            <span className="font-semibold text-white/90">{bestScore}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={swapOrbs}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#FDE68A] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isVi ? 'Đổi bi' : 'Swap'}
          </button>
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
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80 transition-colors"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => initStage(1, true)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80 transition-colors"
            aria-label="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bomb Charge & Ceiling Drop Status */}
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-[#0A2519] border-b border-white/5 text-xs">
        <div className="flex items-center gap-2 flex-1">
          <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-white/75 whitespace-nowrap">
            {isVi ? 'Bom Vàng' : 'Gold Bomb'}
          </span>
          <div className="flex-1 max-w-[130px] h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-200"
              style={{ width: `${Math.min(100, bombCharge)}%` }}
            />
          </div>
          {combo > 1 && (
            <span className="font-mono font-bold text-amber-300">x{combo}</span>
          )}
        </div>
        <div className="text-white/70 font-mono tabular-nums whitespace-nowrap">
          {isVi ? `Tụt trần sau: ${shotsUntilDrop}` : `Drop in: ${shotsUntilDrop}`}
        </div>
      </div>

      {/* Interactive Canvas */}
      <div className="relative flex justify-center bg-[#04140D] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={(e) => updateAimFromClient(e.clientX, e.clientY)}
          onPointerDown={(e) => {
            updateAimFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            updateAimFromClient(e.clientX, e.clientY);
            fireOrb();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            swapOrbs();
          }}
          className="w-full max-w-[440px] aspect-[440/560] rounded-xl border border-[#C6A667]/25 cursor-crosshair touch-none select-none shadow-inner"
        />

        {/* Stage Clear / Game Over Modal */}
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#092318] border border-[#C6A667]/40 p-5 text-center shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#C6A667]/20 text-[#FDE68A] flex items-center justify-center">
                {phase === 'cleared' ? <Trophy className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
              </div>
              <h3 className="text-xl font-bold text-white">
                {phase === 'cleared'
                  ? isVi
                    ? `Sạch Bàn Màn ${stage}!`
                    : `Stage ${stage} Cleared!`
                  : isVi
                  ? 'Hết Lượt Bắn Bóng!'
                  : 'Round Complete!'}
              </h3>
              <p className="mt-1 text-sm text-white/70 font-mono tabular-nums">
                {isVi ? 'Điểm đạt được:' : 'Score:'}{' '}
                <span className="text-[#FEF08A] font-bold">{score}</span> ·{' '}
                {isVi ? `Mốc nhận quà: ${minScoreToWin}` : `Goal: ${minScoreToWin}`}
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {phase === 'cleared' && (
                  <button
                    type="button"
                    onClick={() => initStage(stage + 1, false)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#071E14] font-bold text-sm transition-colors"
                  >
                    {isVi ? `Chơi tiếp Màn ${stage + 1}` : `Next Stage ${stage + 1}`}
                  </button>
                )}

                {canWin && !claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(remainingFreeToday <= 0)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <Gift className="w-4 h-4" />
                    {claiming
                      ? isVi
                        ? 'Đang mở quà...'
                        : 'Claiming...'
                      : !isSignedIn
                      ? isVi
                        ? 'Nhận Quà Dùng Thử'
                        : 'Claim Demo Prize'
                      : remainingFreeToday > 0
                      ? isVi
                        ? 'Nhận Quà Thật ROAR'
                        : 'Claim Real ROAR Gift'
                      : isVi
                      ? `Đổi ${extraCost}đ Nhận Quà (${userPoints}đ)`
                      : `Use ${extraCost} pts to Claim`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => initStage(1, true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-colors"
                >
                  {isVi ? 'Chơi Lại Từ Đầu' : 'Play Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Hint & Quick Claim */}
      <div className="px-4 py-3 bg-[#05160E] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
        <span>
          {isVi
            ? 'Kéo ngắm tường phản xạ · Thả để bắn · Phím Space đổi bi'
            : 'Drag to bounce-aim off walls · Release to shoot · Space to swap'}
        </span>
        {canWin && !claimed && phase === 'playing' && (
          <button
            type="button"
            disabled={claiming}
            onClick={() => handleClaim(remainingFreeToday <= 0)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#071E14] font-bold hover:bg-[#d4b679] transition-colors whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5" />
            {isVi ? 'Đủ điểm · Nhận Quà!' : 'Goal Met · Claim!'}
          </button>
        )}
      </div>
    </div>
  );
};
