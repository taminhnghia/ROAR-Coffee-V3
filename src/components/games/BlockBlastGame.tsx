import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bomb, Coins, Flame, Gift, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';

type BlockColor = 'cyan' | 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'purple' | 'pink';

interface GridCell {
  color: BlockColor;
  isBomb?: boolean;
}

interface PieceDef {
  id: string;
  cells: number[][];
  color: BlockColor;
  bombPos?: [number, number]; // optional embedded bomb inside piece!
}

interface TrayPiece extends PieceDef {
  uid: number;
}

interface CanvasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  life: number;
  decay: number;
  color: string;
  kind: 'shard' | 'spark' | 'ember' | 'star';
}

interface CanvasShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  color: string;
  lineWidth: number;
}

interface FloatingScorePop {
  id: number;
  leftPct: number;
  topPct: number;
  points: number;
  label?: string;
  isClear: boolean;
  isBomb?: boolean;
}

interface PraiseBanner {
  id: number;
  headline: string;
  subline?: string;
  tone: 'gold' | 'cyan' | 'fire' | 'rainbow' | 'bomb';
}

interface BlockBlastGameProps {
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

const GRID_SIZE = 8;
const FX_RES = 360;
const BEST_SCORE_STORAGE_KEY = 'roar_block_blast_best';
const LEVEL_STORAGE_KEY = 'roar_block_blast_progress_v1';
const COMBO_GRACE_MAX = 3;

function triggerHaptic(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported browsers
  }
}

function readLocalBlockBlastProgress(): { level: number; maxLevel: number; bestScore: number } {
  try {
    const raw = window.localStorage.getItem(LEVEL_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        level: Math.max(1, Number(p.level || 1)),
        maxLevel: Math.max(1, Number(p.maxLevel || p.level || 1)),
        bestScore: Math.max(0, Number(p.bestScore || window.localStorage.getItem(BEST_SCORE_STORAGE_KEY) || 0)),
      };
    }
  } catch {
    // ignore
  }
  return { level: 1, maxLevel: 1, bestScore: 0 };
}

const COLOR_STYLES: Record<
  BlockColor,
  { face: string; bevel: string; glow: string; hex: string; lightHex: string }
> = {
  cyan: {
    face: 'bg-gradient-to-br from-[#67E8F9] via-[#06B6D4] to-[#0284C7]',
    bevel: 'border-t-[#CFFAFE] border-l-[#A5F3FC] border-b-[#0E7490] border-r-[#0369A1]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.65),0_2px_6px_rgba(6,182,212,0.35)]',
    hex: '#22D3EE',
    lightHex: '#A5F3FC',
  },
  blue: {
    face: 'bg-gradient-to-br from-[#93C5FD] via-[#2563EB] to-[#1D4ED8]',
    bevel: 'border-t-[#DBEAFE] border-l-[#BFDBFE] border-b-[#1E3A8A] border-r-[#1E40AF]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.6),0_2px_6px_rgba(37,99,235,0.35)]',
    hex: '#3B82F6',
    lightHex: '#BFDBFE',
  },
  green: {
    face: 'bg-gradient-to-br from-[#86EFAC] via-[#22C55E] to-[#15803D]',
    bevel: 'border-t-[#DCFCE7] border-l-[#BBF7D0] border-b-[#166534] border-r-[#14532D]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.6),0_2px_6px_rgba(34,197,94,0.35)]',
    hex: '#4ADE80',
    lightHex: '#BBF7D0',
  },
  yellow: {
    face: 'bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#D97706]',
    bevel: 'border-t-[#FEFCE8] border-l-[#FEF9C3] border-b-[#92400E] border-r-[#B45309]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.75),0_2px_6px_rgba(250,204,21,0.4)]',
    hex: '#FACC15',
    lightHex: '#FEF08A',
  },
  orange: {
    face: 'bg-gradient-to-br from-[#FDBA74] via-[#F97316] to-[#C2410C]',
    bevel: 'border-t-[#FFEDD5] border-l-[#FED7AA] border-b-[#7C2D12] border-r-[#9A3412]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.6),0_2px_6px_rgba(249,115,22,0.4)]',
    hex: '#FB923C',
    lightHex: '#FED7AA',
  },
  red: {
    face: 'bg-gradient-to-br from-[#FCA5A5] via-[#EF4444] to-[#B91C1C]',
    bevel: 'border-t-[#FEE2E2] border-l-[#FECACA] border-b-[#7F1D1D] border-r-[#991B1B]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.6),0_2px_6px_rgba(239,68,68,0.4)]',
    hex: '#F87171',
    lightHex: '#FECACA',
  },
  purple: {
    face: 'bg-gradient-to-br from-[#D8B4FE] via-[#A855F7] to-[#7E22CE]',
    bevel: 'border-t-[#F3E8FF] border-l-[#E9D5FF] border-b-[#581C87] border-r-[#6B21A8]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.6),0_2px_6px_rgba(168,85,247,0.4)]',
    hex: '#C084FC',
    lightHex: '#E9D5FF',
  },
  pink: {
    face: 'bg-gradient-to-br from-[#F9A8D4] via-[#EC4899] to-[#BE185D]',
    bevel: 'border-t-[#FCE7F3] border-l-[#FBCFE8] border-b-[#831843] border-r-[#9D174D]',
    glow: 'shadow-[inset_0_2px_3px_rgba(255,255,255,0.6),0_2px_6px_rgba(236,72,153,0.4)]',
    hex: '#F472B6',
    lightHex: '#FBCFE8',
  },
};

const BLOCK_COLORS: BlockColor[] = ['cyan', 'blue', 'green', 'yellow', 'orange', 'red', 'purple', 'pink'];

const SHAPE_TEMPLATES: Array<{ id: string; cells: number[][] }> = [
  { id: 'dot', cells: [[1]] },
  { id: 'h2', cells: [[1, 1]] },
  { id: 'v2', cells: [[1], [1]] },
  { id: 'h3', cells: [[1, 1, 1]] },
  { id: 'v3', cells: [[1], [1], [1]] },
  { id: 'h4', cells: [[1, 1, 1, 1]] },
  { id: 'v4', cells: [[1], [1], [1], [1]] },
  { id: 'h5', cells: [[1, 1, 1, 1, 1]] },
  { id: 'v5', cells: [[1], [1], [1], [1], [1]] },
  { id: 'sq2', cells: [[1, 1], [1, 1]] },
  { id: 'sq3', cells: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
  { id: 'rect23', cells: [[1, 1, 1], [1, 1, 1]] },
  { id: 'rect32', cells: [[1, 1], [1, 1], [1, 1]] },
  { id: 'sl1', cells: [[1, 0], [1, 1]] },
  { id: 'sl2', cells: [[0, 1], [1, 1]] },
  { id: 'sl3', cells: [[1, 1], [1, 0]] },
  { id: 'sl4', cells: [[1, 1], [0, 1]] },
  { id: 'bl1', cells: [[1, 0, 0], [1, 0, 0], [1, 1, 1]] },
  { id: 'bl2', cells: [[0, 0, 1], [0, 0, 1], [1, 1, 1]] },
  { id: 'bl3', cells: [[1, 1, 1], [1, 0, 0], [1, 0, 0]] },
  { id: 'bl4', cells: [[1, 1, 1], [0, 0, 1], [0, 0, 1]] },
  { id: 't1', cells: [[1, 1, 1], [0, 1, 0]] },
  { id: 't2', cells: [[0, 1, 0], [1, 1, 1]] },
  { id: 's1', cells: [[0, 1, 1], [1, 1, 0]] },
  { id: 'z1', cells: [[1, 1, 0], [0, 1, 1]] },
];

function createEmptyGrid(): (GridCell | null)[][] {
  return Array.from({ length: GRID_SIZE }, () => Array<GridCell | null>(GRID_SIZE).fill(null));
}

function cloneGrid(grid: (GridCell | null)[][]): (GridCell | null)[][] {
  return grid.map((row) => row.map((c) => (c ? { ...c } : null)));
}

function canPlacePiece(grid: (GridCell | null)[][], cells: number[][], row: number, col: number): boolean {
  const h = cells.length;
  const w = cells[0].length;
  if (row < 0 || col < 0 || row + h > GRID_SIZE || col + w > GRID_SIZE) return false;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (cells[r][c] && grid[row + r][col + c] !== null) return false;
    }
  }
  return true;
}

function canPieceFitAnywhere(grid: (GridCell | null)[][], cells: number[][]): boolean {
  const h = cells.length;
  const w = cells[0].length;
  for (let r = 0; r <= GRID_SIZE - h; r++) {
    for (let c = 0; c <= GRID_SIZE - w; c++) {
      if (canPlacePiece(grid, cells, r, c)) return true;
    }
  }
  return false;
}

function pickDistinctColors(count: number): BlockColor[] {
  const pool = [...BLOCK_COLORS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function attachBombToPiece(cells: number[][]): [number, number] | undefined {
  const filled: Array<[number, number]> = [];
  for (let r = 0; r < cells.length; r++) {
    for (let c = 0; c < cells[0].length; c++) {
      if (cells[r][c]) filled.push([r, c]);
    }
  }
  if (filled.length === 0) return undefined;
  return filled[Math.floor(Math.random() * filled.length)];
}

function dealTray(grid: (GridCell | null)[][], uidCounter: React.MutableRefObject<number>): (TrayPiece | null)[] {
  const colors = pickDistinctColors(3);
  const existingBombs = grid.flat().filter((c) => c?.isBomb).length;

  const makeRandomPiece = (color: BlockColor, allowBomb: boolean): TrayPiece => {
    const tpl = SHAPE_TEMPLATES[Math.floor(Math.random() * SHAPE_TEMPLATES.length)];
    uidCounter.current += 1;
    const bombPos = allowBomb && existingBombs < 2 && Math.random() < 0.32 ? attachBombToPiece(tpl.cells) : undefined;
    return { ...tpl, color, bombPos, uid: uidCounter.current };
  };

  const hand: TrayPiece[] = [
    makeRandomPiece(colors[0], false),
    makeRandomPiece(colors[1], true),
    makeRandomPiece(colors[2], false),
  ];

  if (hand.some((p) => canPieceFitAnywhere(grid, p.cells))) {
    return hand;
  }
  const fitting = SHAPE_TEMPLATES.filter((t) => canPieceFitAnywhere(grid, t.cells));
  if (fitting.length > 0) {
    const chosen = fitting[Math.floor(Math.random() * fitting.length)];
    uidCounter.current += 1;
    hand[1] = { ...chosen, color: colors[1], bombPos: attachBombToPiece(chosen.cells), uid: uidCounter.current };
  }
  return hand;
}

function findLinesToClear(grid: (GridCell | null)[][]) {
  const fullRows: number[] = [];
  const fullCols: number[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every((cell) => cell !== null)) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let colFull = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (grid[r][c] === null) {
        colFull = false;
        break;
      }
    }
    if (colFull) fullCols.push(c);
  }
  return { fullRows, fullCols };
}

function collectBombChainBlast(
  grid: (GridCell | null)[][],
  initialBombCoords: Array<[number, number]>
): { blastedKeys: Set<string>; bombCenters: Array<[number, number]> } {
  const blastedKeys = new Set<string>();
  const bombCenters: Array<[number, number]> = [];
  const visitedBombs = new Set<string>();
  const queue: Array<[number, number]> = [...initialBombCoords];

  while (queue.length > 0) {
    const [br, bc] = queue.shift()!;
    const bKey = `${br}-${bc}`;
    if (visitedBombs.has(bKey)) continue;
    visitedBombs.add(bKey);
    bombCenters.push([br, bc]);

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = br + dr;
        const nc = bc + dc;
        if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
          blastedKeys.add(`${nr}-${nc}`);
          if (grid[nr][nc]?.isBomb && !visitedBombs.has(`${nr}-${nc}`)) {
            queue.push([nr, nc]);
          }
        }
      }
    }
  }
  return { blastedKeys, bombCenters };
}

function getPraiseCallout(
  lineCount: number,
  combo: number,
  bombCount: number,
  allClear: boolean
): { headline: string; tone: PraiseBanner['tone'] } {
  if (allClear) return { headline: 'ALL CLEAR!!', tone: 'rainbow' };
  if (bombCount >= 2) return { headline: 'MEGA BOMB CHAIN!', tone: 'bomb' };
  if (bombCount === 1) return { headline: 'BOOM! BOMB BLAST!', tone: 'bomb' };
  if (lineCount >= 4 || combo >= 5) return { headline: 'UNBELIEVABLE!', tone: 'rainbow' };
  if (lineCount === 3 || combo === 4) return { headline: 'AMAZING!', tone: 'fire' };
  if (lineCount === 2 || combo === 3) return { headline: 'EXCELLENT!', tone: 'gold' };
  if (combo === 2) return { headline: 'GREAT!', tone: 'cyan' };
  return { headline: 'GOOD!', tone: 'gold' };
}

export const BlockBlastGame: React.FC<BlockBlastGameProps> = ({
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
  const baseGoal = config?.min_score_to_win || 300;
  const costPts = config?.extra_play_cost_points || 20;

  const pieceSeqRef = useRef(1);
  const fxIdRef = useRef(1);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<CanvasParticle[]>([]);
  const shockwavesRef = useRef<CanvasShockwave[]>([]);
  const lastSnapKeyRef = useRef<string>('');

  const clearTimerRef = useRef<number | null>(null);
  const placeTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const initialLocal = readLocalBlockBlastProgress();
  const [level, setLevel] = useState<number>(() => Math.max(1, savedProgress?.current_level || initialLocal.level));
  const [maxLevel, setMaxLevel] = useState<number>(() => Math.max(1, savedProgress?.max_level || initialLocal.maxLevel));
  const [stageScore, setStageScore] = useState(0);
  const [stageCleared, setStageCleared] = useState(false);

  const targetScore = baseGoal + (level - 1) * 180;

  const [grid, setGrid] = useState<(GridCell | null)[][]>(() => createEmptyGrid());
  const [tray, setTray] = useState<(TrayPiece | null)[]>(() => dealTray(createEmptyGrid(), pieceSeqRef));
  const [trayDealKey, setTrayDealKey] = useState(1);
  const [score, setScore] = useState(0);
  const [displayScore, setDisplayScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Math.max(
        Number(savedProgress?.best_score || 0),
        Number(window.localStorage.getItem(BEST_SCORE_STORAGE_KEY) || 0),
        initialLocal.bestScore
      );
    } catch {
      return Number(savedProgress?.best_score || 0);
    }
  });
  const [newBestFlash, setNewBestFlash] = useState(false);
  const [combo, setCombo] = useState(0);
  const [comboGrace, setComboGrace] = useState(0);
  const [bombCount, setBombCount] = useState<number>(1);
  const [bombCharge, setBombCharge] = useState<number>(25); // 0..100 -> +1 bomb!
  const [bombMode, setBombMode] = useState<boolean>(false);
  const [bombHoverCell, setBombHoverCell] = useState<[number, number] | null>(null);

  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [placedFlashSet, setPlacedFlashSet] = useState<Set<string>>(() => new Set());
  const [clearingSet, setClearingSet] = useState<Set<string>>(() => new Set());
  const [clearingLines, setClearingLines] = useState<{ rows: number[]; cols: number[]; hex: string } | null>(null);
  const [floatingScores, setFloatingScores] = useState<FloatingScorePop[]>([]);
  const [praiseBanner, setPraiseBanner] = useState<PraiseBanner | null>(null);
  const [boardShake, setBoardShake] = useState<'light' | 'heavy' | 'mega' | null>(null);
  const [blastFlash, setBlastFlash] = useState<'gold' | 'bomb' | 'rainbow' | null>(null);
  const [allClearFireworks, setAllClearFireworks] = useState<boolean>(false);
  const [claimed, setClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [muted, setMuted] = useState(gameSound.muted);

  const comboRef = useRef(0);
  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);

  useEffect(() => {
    if (savedProgress && savedProgress.current_level > level) {
      setLevel(savedProgress.current_level);
      setMaxLevel(Math.max(savedProgress.max_level || 1, savedProgress.current_level));
    }
    if (savedProgress && savedProgress.best_score > bestScore) {
      setBestScore(savedProgress.best_score);
    }
  }, [savedProgress]);

  const persistProgress = useCallback(
    (nextLevel: number, nextMaxLevel: number, nextBest: number) => {
      try {
        window.localStorage.setItem(
          LEVEL_STORAGE_KEY,
          JSON.stringify({ level: nextLevel, maxLevel: nextMaxLevel, bestScore: nextBest })
        );
        window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(nextBest));
      } catch {
        // ignore
      }
      onSaveProgress?.({ currentLevel: nextLevel, maxLevel: nextMaxLevel, bestScore: nextBest });
    },
    [onSaveProgress]
  );

  // 60fps Transparent HiDPI Canvas FX Engine (Shockwaves, Luminous Shards, Fire Embers, Starbursts!)
  const spawnCellExplosionFX = useCallback((r: number, c: number, hex: string, intense = false) => {
    const cx = ((c + 0.5) / GRID_SIZE) * FX_RES;
    const cy = ((r + 0.5) / GRID_SIZE) * FX_RES;
    const shardCount = intense ? 8 : 5;
    for (let i = 0; i < shardCount; i++) {
      const ang = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.6;
      const spd = (intense ? 3.4 : 2.2) + Math.random() * (intense ? 5.2 : 3.4);
      particlesRef.current.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (intense ? 2.4 : 1.4),
        size: (intense ? 5.5 : 4) + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.34,
        life: 1,
        decay: 0.024 + Math.random() * 0.015,
        color: i % 3 === 0 ? '#FEF08A' : hex,
        kind: i % 2 === 0 ? 'shard' : 'spark',
      });
    }
  }, []);

  const spawnBombShockwaveFX = useCallback((r: number, c: number) => {
    const cx = ((c + 0.5) / GRID_SIZE) * FX_RES;
    const cy = ((r + 0.5) / GRID_SIZE) * FX_RES;
    shockwavesRef.current.push(
      { x: cx, y: cy, radius: 10, maxRadius: 155, life: 1, color: '#FEF08A', lineWidth: 9 },
      { x: cx, y: cy, radius: 4, maxRadius: 115, life: 1, color: '#FB923C', lineWidth: 5 }
    );
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 7.5;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        size: 3.5 + Math.random() * 5.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.4,
        life: 1,
        decay: 0.02 + Math.random() * 0.018,
        color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#FACC15' : '#F97316',
        kind: i % 4 === 0 ? 'star' : 'spark',
      });
    }
  }, []);

  const spawnLineIntersectionFX = useCallback((r: number, c: number, hex: string) => {
    const cx = ((c + 0.5) / GRID_SIZE) * FX_RES;
    const cy = ((r + 0.5) / GRID_SIZE) * FX_RES;
    shockwavesRef.current.push({ x: cx, y: cy, radius: 8, maxRadius: 110, life: 1, color: hex, lineWidth: 6 });
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * (3.5 + Math.random() * 3.5),
        vy: Math.sin(ang) * (3.5 + Math.random() * 3.5),
        size: 4 + Math.random() * 3,
        rot: 0,
        vRot: 0.2,
        life: 1,
        decay: 0.03,
        color: i % 2 === 0 ? '#FFFFFF' : hex,
        kind: 'star',
      });
    }
  }, []);

  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;
    const loop = () => {
      frameCount += 1;
      const canvas = fxCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== FX_RES * dpr || canvas.height !== FX_RES * dpr) {
          canvas.width = FX_RES * dpr;
          canvas.height = FX_RES * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, FX_RES, FX_RES);

          // Ambient glowing combo embers rising along board edges when combo >= 2!
          if (comboRef.current >= 2 && frameCount % (comboRef.current >= 4 ? 3 : 7) === 0) {
            const onEdge = Math.random() < 0.7;
            const ex = onEdge ? (Math.random() < 0.5 ? 6 + Math.random() * 16 : FX_RES - 6 - Math.random() * 16) : Math.random() * FX_RES;
            particlesRef.current.push({
              x: ex,
              y: FX_RES - 4,
              vx: (Math.random() - 0.5) * 0.8,
              vy: -(1.2 + Math.random() * 1.8),
              size: 2.2 + Math.random() * 2.5,
              rot: 0,
              vRot: 0,
              life: 0.9,
              decay: 0.015,
              color: comboRef.current >= 4 ? '#FDE047' : comboRef.current >= 3 ? '#FB923C' : '#38BDF8',
              kind: 'ember',
            });
          }

          // Additive luminous blending so flashes & sparks genuinely GLOW!
          ctx.globalCompositeOperation = 'lighter';

          // Expanding shockwave rings
          for (const sw of shockwavesRef.current) {
            sw.radius += (sw.maxRadius - sw.radius) * 0.22;
            sw.life -= 0.055;
            if (sw.life > 0) {
              ctx.save();
              ctx.globalAlpha = Math.max(0, sw.life);
              ctx.strokeStyle = sw.color;
              ctx.lineWidth = Math.max(1, sw.lineWidth * sw.life);
              ctx.beginPath();
              ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }
          shockwavesRef.current = shockwavesRef.current.filter((sw) => sw.life > 0);

          // Luminous shards, sparks, stars & combo embers
          for (const p of particlesRef.current) {
            p.x += p.vx;
            p.y += p.vy;
            if (p.kind !== 'ember') {
              p.vy += 0.22;
              p.vx *= 0.97;
            }
            p.rot += p.vRot;
            p.life -= p.decay;

            if (p.life > 0) {
              ctx.save();
              ctx.globalAlpha = Math.max(0, p.life);
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rot);
              ctx.fillStyle = p.color;
              if (p.kind === 'shard') {
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size * 0.45, p.size * 0.45);
              } else if (p.kind === 'star') {
                const s = p.size * 1.4;
                ctx.beginPath();
                ctx.moveTo(0, -s);
                ctx.lineTo(s * 0.28, -s * 0.28);
                ctx.lineTo(s, 0);
                ctx.lineTo(s * 0.28, s * 0.28);
                ctx.lineTo(0, s);
                ctx.lineTo(-s * 0.28, s * 0.28);
                ctx.lineTo(-s, 0);
                ctx.lineTo(-s * 0.28, -s * 0.28);
                ctx.closePath();
                ctx.fill();
              } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }
          }
          particlesRef.current = particlesRef.current.filter((p) => p.life > 0);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const [dragState, setDragState] = useState<{
    slotIndex: number;
    piece: TrayPiece;
    pointerId: number;
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
    isTouch: boolean;
    activeDrag: boolean;
    cellSize: number;
  } | null>(null);

  const [hoverPlacement, setHoverPlacement] = useState<{
    row: number;
    col: number;
    valid: boolean;
  } | null>(null);

  // Smooth Block Blast rolling score counter
  useEffect(() => {
    if (displayScore === score) return;
    let raf = 0;
    const startVal = displayScore;
    const diff = score - startVal;
    const duration = Math.min(320, Math.max(120, Math.abs(diff) * 3.5));
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(startVal + diff * eased));
      if (progress < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [score, displayScore]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback((tier: 'light' | 'heavy' | 'mega') => {
    setBoardShake(null);
    window.requestAnimationFrame(() => {
      setBoardShake(tier);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(
        () => setBoardShake(null),
        tier === 'mega' ? 450 : tier === 'heavy' ? 320 : 220
      );
    });
  }, []);

  const triggerFlash = useCallback((tone: 'gold' | 'bomb' | 'rainbow') => {
    setBlastFlash(tone);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setBlastFlash(null), 320);
  }, []);

  const updateBestScore = useCallback((nextScore: number) => {
    setBestScore((prev) => {
      if (nextScore > prev) {
        if (prev > 0) setNewBestFlash(true);
        try {
          window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(nextScore));
        } catch {
          // ignore
        }
        return nextScore;
      }
      return prev;
    });
  }, []);

  const spawnFloatingScore = useCallback(
    (leftPct: number, topPct: number, points: number, isClear: boolean, label?: string, isBomb?: boolean) => {
      fxIdRef.current += 1;
      const id = fxIdRef.current;
      setFloatingScores((prev) => [...prev.slice(-5), { id, leftPct, topPct, points, label, isClear, isBomb }]);
      window.setTimeout(() => {
        setFloatingScores((prev) => prev.filter((item) => item.id !== id));
      }, 950);
    },
    []
  );

  const addBombCharge = useCallback((delta: number) => {
    setBombCharge((prev) => {
      const next = prev + delta;
      if (next >= 100) {
        setBombCount((b) => Math.min(3, b + 1));
        gameSound.blockBombReady();
        return next - 100;
      }
      return next;
    });
  }, []);

  const resetGame = useCallback(() => {
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);

    particlesRef.current = [];
    shockwavesRef.current = [];
    const freshGrid = createEmptyGrid();
    setGrid(freshGrid);
    setTray(dealTray(freshGrid, pieceSeqRef));
    setTrayDealKey((k) => k + 1);
    setScore(0);
    setStageScore(0);
    setStageCleared(false);
    setDisplayScore(0);
    setNewBestFlash(false);
    setCombo(0);
    setComboGrace(0);
    setBombCount(1);
    setBombCharge(25);
    setBombMode(false);
    setBombHoverCell(null);
    setPhase('playing');
    setSelectedSlot(null);
    setPlacedFlashSet(new Set());
    setClearingSet(new Set());
    setClearingLines(null);
    setFloatingScores([]);
    setPraiseBanner(null);
    setBoardShake(null);
    setBlastFlash(null);
    setAllClearFireworks(false);
    setClaimed(false);
    setDragState(null);
    setHoverPlacement(null);
  }, []);

  const advanceToNextLevel = useCallback(() => {
    const nextLvl = level + 1;
    const nextMax = Math.max(maxLevel, nextLvl);
    setLevel(nextLvl);
    setMaxLevel(nextMax);
    setStageScore(0);
    setStageCleared(false);
    setBombCount((b) => Math.min(3, Math.max(1, b)));
    setBombMode(false);
    const freshGrid = createEmptyGrid();
    setGrid(freshGrid);
    setTray(dealTray(freshGrid, pieceSeqRef));
    setTrayDealKey((k) => k + 1);
    setPhase('playing');
    setSelectedSlot(null);
    setClaimed(false);
    persistProgress(nextLvl, nextMax, bestScore);
  }, [bestScore, level, maxLevel, persistProgress]);

  // Deployable 3x3 ROAR Bomb Booster detonation!
  const detonateManualBomb = useCallback(
    (centerR: number, centerC: number) => {
      if (phase !== 'playing' || clearingSet.size > 0 || bombCount <= 0) return;

      const { blastedKeys, bombCenters } = collectBombChainBlast(grid, [[centerR, centerC]]);
      const toClear = new Set<string>();
      let destroyedCount = 0;

      for (const key of blastedKeys) {
        const [rr, cc] = key.split('-').map(Number);
        if (grid[rr][cc] !== null) {
          toClear.add(key);
          destroyedCount += 1;
          spawnCellExplosionFX(rr, cc, COLOR_STYLES[grid[rr][cc]!.color].hex, true);
        }
      }

      if (destroyedCount === 0) {
        // Still allow blasting an empty spot visually? No — remind user to tap blocks!
        gameSound.wordWrong();
        return;
      }

      for (const [br, bc] of bombCenters) {
        spawnBombShockwaveFX(br, bc);
      }

      gameSound.blockBombBlast();
      triggerHaptic([55, 25, 80]);
      triggerShake('mega');
      triggerFlash('bomb');

      setBombCount((b) => Math.max(0, b - 1));
      setBombMode(false);
      setBombHoverCell(null);
      setClearingSet(toClear);

      const clearedGrid = cloneGrid(grid);
      for (const key of toClear) {
        const [rr, cc] = key.split('-').map(Number);
        clearedGrid[rr][cc] = null;
      }
      const isAllClear = clearedGrid.every((row) => row.every((c) => c === null));
      const gained = 60 + destroyedCount * 15 + (isAllClear ? 400 : 0);
      const nextScore = score + gained;
      const nextStageScore = stageScore + gained;

      setScore(nextScore);
      setStageScore(nextStageScore);
      updateBestScore(nextScore);
      if (nextScore > bestScore) persistProgress(level, maxLevel, nextScore);

      spawnFloatingScore(
        ((centerC + 0.5) / GRID_SIZE) * 100,
        ((centerR + 0.5) / GRID_SIZE) * 100,
        gained,
        true,
        isAllClear ? 'ALL CLEAR!' : 'BOMB!',
        true
      );

      fxIdRef.current += 1;
      setPraiseBanner({
        id: fxIdRef.current,
        headline: isAllClear ? 'ALL CLEAR!!' : bombCenters.length > 1 ? 'MEGA BOMB CHAIN!' : 'BOOM! 3×3 BLAST!',
        subline: `+${gained} PTS`,
        tone: isAllClear ? 'rainbow' : 'bomb',
      });
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setPraiseBanner(null), 1200);

      if (isAllClear) {
        gameSound.blockAllClear();
        setAllClearFireworks(true);
        window.setTimeout(() => setAllClearFireworks(false), 1800);
      }

      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        setGrid(clearedGrid);
        setClearingSet(new Set());
      }, 270);

      if (!stageCleared && nextStageScore >= targetScore) {
        setStageCleared(true);
        gameSound.victoryFanfare();
        const unlockedMax = Math.max(maxLevel, level + 1);
        setMaxLevel(unlockedMax);
        persistProgress(level + 1, unlockedMax, Math.max(bestScore, nextScore));
      }
    },
    [
      bestScore,
      bombCount,
      clearingSet.size,
      grid,
      level,
      maxLevel,
      persistProgress,
      phase,
      score,
      spawnBombShockwaveFX,
      spawnCellExplosionFX,
      spawnFloatingScore,
      stageCleared,
      stageScore,
      targetScore,
      triggerFlash,
      triggerShake,
      updateBestScore,
    ]
  );

  const commitPlacePiece = useCallback(
    (slotIndex: number, targetRow: number, targetCol: number) => {
      if (phase !== 'playing' || clearingSet.size > 0) return false;
      const piece = tray[slotIndex];
      if (!piece || !canPlacePiece(grid, piece.cells, targetRow, targetCol)) return false;

      const nextGrid = cloneGrid(grid);
      const justPlaced = new Set<string>();
      let placedCellCount = 0;
      let sumR = 0;
      let sumC = 0;

      for (let r = 0; r < piece.cells.length; r++) {
        for (let c = 0; c < piece.cells[0].length; c++) {
          if (piece.cells[r][c]) {
            const gr = targetRow + r;
            const gc = targetCol + c;
            const isBombCell = piece.bombPos ? piece.bombPos[0] === r && piece.bombPos[1] === c : false;
            nextGrid[gr][gc] = { color: piece.color, isBomb: isBombCell };
            justPlaced.add(`${gr}-${gc}`);
            sumR += gr;
            sumC += gc;
            placedCellCount += 1;
          }
        }
      }

      const centroidLeftPct = ((sumC / Math.max(1, placedCellCount) + 0.5) / GRID_SIZE) * 100;
      const centroidTopPct = ((sumR / Math.max(1, placedCellCount) + 0.5) / GRID_SIZE) * 100;

      setPlacedFlashSet(justPlaced);
      if (placeTimerRef.current) window.clearTimeout(placeTimerRef.current);
      placeTimerRef.current = window.setTimeout(() => setPlacedFlashSet(new Set()), 220);

      const { fullRows, fullCols } = findLinesToClear(nextGrid);
      const lineCount = fullRows.length + fullCols.length;

      // Official Block Blast 3-move combo streak window
      let nextCombo = combo;
      let nextGrace = comboGrace;
      if (lineCount > 0) {
        nextCombo = combo + 1;
        nextGrace = COMBO_GRACE_MAX;
      } else if (comboGrace > 0) {
        nextGrace = comboGrace - 1;
        if (nextGrace === 0) nextCombo = 0;
      } else {
        nextCombo = 0;
      }

      let nextTray = tray.map((item, idx) => (idx === slotIndex ? null : item));
      const allPlaced = nextTray.every((item) => item === null);

      if (lineCount > 0) {
        // Detect any Bomb blocks caught inside cleared rows/cols -> CHAIN 3x3 EXPLOSIONS!
        const toFlash = new Set<string>();
        const triggeredBombs: Array<[number, number]> = [];

        for (const r of fullRows) {
          for (let c = 0; c < GRID_SIZE; c++) {
            toFlash.add(`${r}-${c}`);
            if (nextGrid[r][c]?.isBomb) triggeredBombs.push([r, c]);
          }
        }
        for (const c of fullCols) {
          for (let r = 0; r < GRID_SIZE; r++) {
            toFlash.add(`${r}-${c}`);
            if (nextGrid[r][c]?.isBomb) triggeredBombs.push([r, c]);
          }
        }

        let bombCenters: Array<[number, number]> = [];
        let extraBombCells = 0;
        if (triggeredBombs.length > 0) {
          const chain = collectBombChainBlast(nextGrid, triggeredBombs);
          bombCenters = chain.bombCenters;
          for (const key of chain.blastedKeys) {
            if (!toFlash.has(key)) {
              const [rr, cc] = key.split('-').map(Number);
              if (nextGrid[rr][cc] !== null) extraBombCells += 1;
              toFlash.add(key);
            }
          }
        }

        // Compute cleared grid and check ALL CLEAR!
        const clearedGrid = cloneGrid(nextGrid);
        for (const key of toFlash) {
          const [rr, cc] = key.split('-').map(Number);
          clearedGrid[rr][cc] = null;
        }
        const isAllClear = clearedGrid.every((row) => row.every((c) => c === null));

        const basePts = placedCellCount * 5;
        const clearPts = Math.round(
          lineCount * 45 * (1 + (nextCombo - 1) * 0.55) +
            (lineCount >= 2 ? (lineCount - 1) * 35 : 0) +
            bombCenters.length * 100 +
            extraBombCells * 15 +
            (isAllClear ? 500 : 0)
        );
        const gainedPts = basePts + clearPts;
        const nextScore = score + gainedPts;
        const nextStageScore = stageScore + gainedPts;

        // Vivid layered audio + haptics + luminous canvas FX!
        if (isAllClear) {
          gameSound.blockAllClear();
          triggerHaptic([45, 25, 45, 25, 90]);
          setAllClearFireworks(true);
          window.setTimeout(() => setAllClearFireworks(false), 1800);
        } else if (bombCenters.length > 0) {
          gameSound.blockBombBlast();
          triggerHaptic([55, 25, 80]);
        } else {
          gameSound.clearLine(nextCombo, lineCount);
          triggerHaptic(lineCount >= 2 || nextCombo >= 3 ? [25, 18, 45] : 18);
        }

        // Spawn luminous canvas shards on every cleared block
        for (const key of toFlash) {
          const [rr, cc] = key.split('-').map(Number);
          const cellObj = nextGrid[rr][cc];
          const hex = cellObj ? COLOR_STYLES[cellObj.color].hex : COLOR_STYLES[piece.color].hex;
          spawnCellExplosionFX(rr, cc, hex, bombCenters.length > 0 || lineCount >= 2);
        }

        // Spawn starbursts at row × col intersections
        for (const fr of fullRows) {
          for (const fc of fullCols) {
            spawnLineIntersectionFX(fr, fc, COLOR_STYLES[piece.color].hex);
          }
        }
        // Spawn huge plasma shockwaves at every bomb detonation center!
        for (const [br, bc] of bombCenters) {
          spawnBombShockwaveFX(br, bc);
        }

        // Multi-tier screen shake & radiant light flash
        const shakeTier: 'light' | 'heavy' | 'mega' =
          bombCenters.length > 0 || isAllClear || lineCount >= 3 || nextCombo >= 5
            ? 'mega'
            : lineCount >= 2 || nextCombo >= 3
              ? 'heavy'
              : 'light';
        triggerShake(shakeTier);
        if (isAllClear) triggerFlash('rainbow');
        else if (bombCenters.length > 0) triggerFlash('bomb');
        else if (lineCount >= 2 || nextCombo >= 3) triggerFlash('gold');

        // Charge deployable 3x3 Bomb booster!
        addBombCharge(lineCount * 22 + (nextCombo >= 2 ? 12 : 0));

        setScore(nextScore);
        setStageScore(nextStageScore);
        setCombo(nextCombo);
        setComboGrace(nextGrace);
        updateBestScore(nextScore);
        if (nextScore > bestScore) persistProgress(level, maxLevel, nextScore);
        setSelectedSlot(null);
        setHoverPlacement(null);

        spawnFloatingScore(
          centroidLeftPct,
          centroidTopPct,
          gainedPts,
          true,
          bombCenters.length > 0 ? 'BOOM!' : nextCombo >= 2 ? `x${nextCombo}` : undefined,
          bombCenters.length > 0
        );

        setGrid(nextGrid);
        setClearingSet(toFlash);
        setClearingLines({ rows: fullRows, cols: fullCols, hex: COLOR_STYLES[piece.color].hex });

        const praise = getPraiseCallout(lineCount, nextCombo, bombCenters.length, isAllClear);
        fxIdRef.current += 1;
        setPraiseBanner({
          id: fxIdRef.current,
          headline: praise.headline,
          subline: isAllClear
            ? `+500 ALL CLEAR BONUS · +${gainedPts}`
            : bombCenters.length > 0
              ? `3×3 EXPLOSION · +${gainedPts}`
              : nextCombo > 1
                ? `COMBO x${nextCombo} · +${gainedPts}`
                : lineCount >= 2
                  ? `${lineCount} LINES · +${gainedPts}`
                  : `+${gainedPts} PTS`,
          tone: praise.tone,
        });
        if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = window.setTimeout(() => setPraiseBanner(null), 1200);

        if (allPlaced) {
          nextTray = dealTray(clearedGrid, pieceSeqRef);
          setTrayDealKey((k) => k + 1);
        }
        setTray(nextTray);

        if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
        clearTimerRef.current = window.setTimeout(() => {
          setGrid(clearedGrid);
          setClearingSet(new Set());
          setClearingLines(null);
          const canContinue = nextTray.some((p) => p !== null && canPieceFitAnywhere(clearedGrid, p.cells));
          if (!canContinue && bombCount <= 0) {
            gameSound.gameOver();
            setPhase('ended');
          } else if (!canContinue && bombCount > 0) {
            // Player still has a Bomb to save themselves — prompt them instead of instant Game Over!
            fxIdRef.current += 1;
            setPraiseBanner({
              id: fxIdRef.current,
              headline: isVi ? 'DÙNG BOM 3×3 CỨU BÀN!' : 'USE 3×3 BOMB TO SURVIVE!',
              tone: 'bomb',
            });
          }
        }, 280);

        if (!stageCleared && nextStageScore >= targetScore) {
          setStageCleared(true);
          gameSound.victoryFanfare();
          const unlockedMax = Math.max(maxLevel, level + 1);
          setMaxLevel(unlockedMax);
          persistProgress(level + 1, unlockedMax, Math.max(bestScore, nextScore));
        }
      } else {
        const gainedPts = placedCellCount * 5;
        const nextScore = score + gainedPts;
        const nextStageScore = stageScore + gainedPts;

        gameSound.placeBlock(placedCellCount);
        triggerHaptic(10);
        setScore(nextScore);
        setStageScore(nextStageScore);
        setCombo(nextCombo);
        setComboGrace(nextGrace);
        updateBestScore(nextScore);
        if (nextScore > bestScore) persistProgress(level, maxLevel, nextScore);
        setSelectedSlot(null);
        setHoverPlacement(null);
        spawnFloatingScore(centroidLeftPct, centroidTopPct, gainedPts, false);

        setGrid(nextGrid);
        if (allPlaced) {
          nextTray = dealTray(nextGrid, pieceSeqRef);
          setTrayDealKey((k) => k + 1);
        }
        setTray(nextTray);

        const canContinue = nextTray.some((p) => p !== null && canPieceFitAnywhere(nextGrid, p.cells));
        if (!canContinue && bombCount <= 0) {
          gameSound.gameOver();
          setPhase('ended');
        } else if (!canContinue && bombCount > 0) {
          fxIdRef.current += 1;
          setPraiseBanner({
            id: fxIdRef.current,
            headline: isVi ? 'KẸT KHỐI! DÙNG BOM 3×3!' : 'STUCK! USE 3×3 BOMB!',
            tone: 'bomb',
          });
        }

        if (!stageCleared && nextStageScore >= targetScore) {
          setStageCleared(true);
          gameSound.victoryFanfare();
          const unlockedMax = Math.max(maxLevel, level + 1);
          setMaxLevel(unlockedMax);
          persistProgress(level + 1, unlockedMax, Math.max(bestScore, nextScore));
        }
      }
      return true;
    },
    [
      addBombCharge,
      bestScore,
      bombCount,
      clearingSet.size,
      combo,
      comboGrace,
      grid,
      isVi,
      level,
      maxLevel,
      persistProgress,
      phase,
      score,
      spawnBombShockwaveFX,
      spawnCellExplosionFX,
      spawnFloatingScore,
      spawnLineIntersectionFX,
      stageCleared,
      stageScore,
      targetScore,
      tray,
      triggerFlash,
      triggerShake,
      updateBestScore,
    ]
  );

  const computeGridTargetFromPointer = useCallback(
    (clientX: number, clientY: number, isTouch: boolean, piece: TrayPiece) => {
      const boardEl = boardRef.current;
      if (!boardEl) return null;
      const rect = boardEl.getBoundingClientRect();
      const cellSize = rect.width / GRID_SIZE;
      const liftY = isTouch ? 58 : 0;
      const centerX = clientX;
      const centerY = clientY - liftY;
      const pieceW = piece.cells[0].length * cellSize;
      const pieceH = piece.cells.length * cellSize;
      const topLeftX = centerX - pieceW / 2;
      const topLeftY = centerY - pieceH / 2;

      const col = Math.round((topLeftX - rect.left) / cellSize);
      const row = Math.round((topLeftY - rect.top) / cellSize);
      const nearBoard =
        centerX >= rect.left - cellSize &&
        centerX <= rect.right + cellSize &&
        centerY >= rect.top - cellSize &&
        centerY <= rect.bottom + cellSize;

      if (!nearBoard) return null;
      return {
        row,
        col,
        valid: canPlacePiece(grid, piece.cells, row, col),
      };
    },
    [grid]
  );

  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
      const becameActive = !dragState.activeDrag && dist > 6;
      const activeDrag = dragState.activeDrag || dist > 6;
      if (becameActive) {
        gameSound.pickupBlock();
      }
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              activeDrag,
            }
          : null
      );
      if (activeDrag) {
        const target = computeGridTargetFromPointer(e.clientX, e.clientY, dragState.isTouch, dragState.piece);
        setHoverPlacement(target);
        if (target?.valid) {
          const snapKey = `${target.row}-${target.col}`;
          if (lastSnapKeyRef.current !== snapKey) {
            lastSnapKeyRef.current = snapKey;
            gameSound.blockSnap();
          }
        } else {
          lastSnapKeyRef.current = '';
        }
      }
    };

    const handleUp = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      lastSnapKeyRef.current = '';
      if (dragState.activeDrag) {
        const target = computeGridTargetFromPointer(e.clientX, e.clientY, dragState.isTouch, dragState.piece);
        if (target?.valid) {
          commitPlacePiece(dragState.slotIndex, target.row, target.col);
        } else {
          setHoverPlacement(null);
        }
      } else {
        gameSound.pickupBlock();
        setBombMode(false);
        setSelectedSlot((prev) => (prev === dragState.slotIndex ? null : dragState.slotIndex));
        setHoverPlacement(null);
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [commitPlacePiece, computeGridTargetFromPointer, dragState]);

  const handleBoardCellTap = (r: number, c: number) => {
    if (phase !== 'playing') return;
    if (bombMode) {
      detonateManualBomb(r, c);
      return;
    }
    if (selectedSlot === null) return;
    const piece = tray[selectedSlot];
    if (!piece) return;
    const h = piece.cells.length;
    const w = piece.cells[0].length;
    const centerR = r - Math.floor(h / 2);
    const centerC = c - Math.floor(w / 2);
    const candidates: Array<[number, number]> = [
      [centerR, centerC],
      [r, c],
      [centerR, Math.max(0, Math.min(GRID_SIZE - w, centerC))],
      [Math.max(0, Math.min(GRID_SIZE - h, centerR)), Math.max(0, Math.min(GRID_SIZE - w, centerC))],
    ];
    for (const [cr, cc] of candidates) {
      if (canPlacePiece(grid, piece.cells, cr, cc)) {
        commitPlacePiece(selectedSlot, cr, cc);
        return;
      }
    }
  };

  const activeDraggedPiece = dragState?.activeDrag ? dragState.piece : null;
  const previewMeta = useMemo(() => {
    const ghostKeys = new Set<string>();
    const clearHighlightKeys = new Set<string>();
    const bombPreviewKeys = new Set<string>();
    const previewRows: number[] = [];
    const previewCols: number[] = [];
    if (!activeDraggedPiece || !hoverPlacement) {
      return {
        ghostKeys,
        clearHighlightKeys,
        bombPreviewKeys,
        previewRows,
        previewCols,
        valid: false,
        color: null as BlockColor | null,
      };
    }
    const { row, col, valid } = hoverPlacement;
    for (let pr = 0; pr < activeDraggedPiece.cells.length; pr++) {
      for (let pc = 0; pc < activeDraggedPiece.cells[0].length; pc++) {
        if (!activeDraggedPiece.cells[pr][pc]) continue;
        const gr = row + pr;
        const gc = col + pc;
        if (gr >= 0 && gr < GRID_SIZE && gc >= 0 && gc < GRID_SIZE) {
          ghostKeys.add(`${gr}-${gc}`);
        }
      }
    }
    if (valid) {
      const sim = cloneGrid(grid);
      for (let pr = 0; pr < activeDraggedPiece.cells.length; pr++) {
        for (let pc = 0; pc < activeDraggedPiece.cells[0].length; pc++) {
          if (activeDraggedPiece.cells[pr][pc]) {
            const isBombCell = activeDraggedPiece.bombPos
              ? activeDraggedPiece.bombPos[0] === pr && activeDraggedPiece.bombPos[1] === pc
              : false;
            sim[row + pr][col + pc] = { color: activeDraggedPiece.color, isBomb: isBombCell };
          }
        }
      }
      const { fullRows, fullCols } = findLinesToClear(sim);
      previewRows.push(...fullRows);
      previewCols.push(...fullCols);
      const hitBombs: Array<[number, number]> = [];
      for (const fr of fullRows) {
        for (let cc = 0; cc < GRID_SIZE; cc++) {
          clearHighlightKeys.add(`${fr}-${cc}`);
          if (sim[fr][cc]?.isBomb) hitBombs.push([fr, cc]);
        }
      }
      for (const fc of fullCols) {
        for (let rr = 0; rr < GRID_SIZE; rr++) {
          clearHighlightKeys.add(`${rr}-${fc}`);
          if (sim[rr][fc]?.isBomb) hitBombs.push([rr, fc]);
        }
      }
      if (hitBombs.length > 0) {
        const chain = collectBombChainBlast(sim, hitBombs);
        for (const k of chain.blastedKeys) bombPreviewKeys.add(k);
      }
    }
    return {
      ghostKeys,
      clearHighlightKeys,
      bombPreviewKeys,
      previewRows,
      previewCols,
      valid,
      color: activeDraggedPiece.color,
    };
  }, [activeDraggedPiece, grid, hoverPlacement]);

  const handleClaim = async (useExtraPoints = false) => {
    if (claimed || claiming || score < targetScore) return;
    if (!isSignedIn) {
      const pool = rewards.filter((r) => r.active);
      if (pool.length > 0) {
        onDemoResult(pool[Math.floor(Math.random() * pool.length)]);
        setClaimed(true);
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtraPoints, score);
      if (res?.won) {
        gameSound.win();
        setClaimed(true);
      }
    } finally {
      setClaiming(false);
    }
  };

  const canFree = remainingFreeToday > 0;
  const reachedGoal = stageScore >= targetScore || score >= targetScore;
  const progressPct = Math.min(100, Math.round((stageScore / Math.max(1, targetScore)) * 100));

  const bannerColors: Record<PraiseBanner['tone'], string> = {
    gold: 'from-[#FDE047] via-[#FACC15] to-[#F97316] text-[#111111]',
    cyan: 'from-[#38BDF8] via-[#22D3EE] to-[#818CF8] text-[#081226]',
    fire: 'from-[#FB923C] via-[#F43F5E] to-[#EC4899] text-white',
    rainbow: 'from-[#FDE047] via-[#34D399] to-[#38BDF8] text-[#0B1020]',
    bomb: 'from-[#FEF08A] via-[#F97316] to-[#DC2626] text-white',
  };

  return (
    <div className="space-y-2.5 sm:space-y-3 w-full min-w-0 select-none">
      {/* Compact Score & Controls HUD */}
      <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
        <div className="flex items-center gap-1.5 sm:gap-3 text-[11px] sm:text-xs font-bold tabular-nums min-w-0 flex-1 overflow-x-auto no-scrollbar">
          <AdaptiveLogo variant="horizontal" surface="auto" darkTone="gold" size="2xs" className="hidden sm:inline-flex shrink-0" />
          <span className="px-1.5 py-0.5 rounded bg-[#00552B] text-[#F8F5EF] text-[10px] font-extrabold shrink-0 whitespace-nowrap">
            {isVi ? `Màn ${level}` : `Lv.${level}`}
          </span>
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
            <span className="hidden sm:inline text-[#202020]/65 dark:text-[#F1EFEA]/65">{isVi ? 'Điểm' : 'Score'}:</span>
            <span
              className={`text-xs sm:text-base font-extrabold transition-colors ${
                reachedGoal ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#111111] dark:text-white'
              }`}
            >
              {displayScore}
            </span>
            <span className="text-[10px] text-[#202020]/50 dark:text-[#F1EFEA]/50">/{targetScore}</span>
          </div>

          <div
            className={`flex items-center gap-0.5 sm:gap-1 whitespace-nowrap shrink-0 transition-transform ${
              newBestFlash ? 'scale-110 text-amber-500' : 'text-[#8C6D32] dark:text-[#C6A667]'
            }`}
          >
            <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>{bestScore}</span>
          </div>

          {combo > 0 && (
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10px] font-extrabold shrink-0 whitespace-nowrap ${
                combo >= 4
                  ? 'bg-gradient-to-r from-amber-500/30 to-rose-500/30 border-amber-400 text-amber-600 dark:text-amber-300 shadow-[0_0_10px_rgba(251,146,60,0.45)]'
                  : 'bg-gradient-to-r from-amber-500/20 to-orange-500/20 border-amber-500/35 text-amber-700 dark:text-amber-300'
              }`}
            >
              <Flame className="w-3 h-3 text-orange-500" />
              <span>x{combo}</span>
              <span className="hidden sm:inline-flex items-center gap-0.5 ml-0.5" aria-hidden="true">
                {[0, 1, 2].map((pip) => (
                  <span
                    key={pip}
                    className={`w-1 h-1 rounded-full transition-opacity ${
                      pip < comboGrace ? 'bg-orange-500 opacity-100' : 'bg-orange-500/25 opacity-60'
                    }`}
                  />
                ))}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(gameSound.muted);
            }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-[#202020]/15 dark:border-white/15 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={resetGame}
            aria-label={isVi ? 'Chơi lại' : 'Restart'}
            title={isVi ? 'Chơi lại' : 'Restart'}
            className="w-7 h-7 sm:w-auto sm:px-2.5 sm:h-8 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-bold inline-flex items-center justify-center gap-1 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Chơi lại' : 'Restart'}</span>
          </button>
        </div>
      </div>

      {/* Slim Goal Progress + Chargeable 3x3 Bomb Booster Strip */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              reachedGoal ? 'bg-gradient-to-r from-[#22C55E] via-[#FACC15] to-[#06B6D4]' : 'bg-[#00552B] dark:bg-[#C6A667]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Interactive 3x3 ROAR Bomb Booster Button */}
        <button
          type="button"
          disabled={phase !== 'playing' || bombCount <= 0}
          onClick={() => {
            setSelectedSlot(null);
            setBombMode((m) => !m);
            gameSound.pickupBlock();
          }}
          className={`relative px-2.5 py-1 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-all disabled:opacity-45 ${
            bombMode
              ? 'bg-gradient-to-r from-orange-500 to-red-600 text-white border-yellow-300 shadow-[0_0_14px_rgba(249,115,22,0.75)] scale-105'
              : bombCount > 0
                ? 'bg-[#161F36] text-[#FDE047] border-orange-400/60 hover:border-yellow-300 shadow-sm'
                : 'bg-[#161F36]/60 text-white/50 border-white/15'
          }`}
          title={isVi ? 'Kích hoạt Bom 3×3 nổ tung cụm khối!' : 'Activate 3×3 Bomb Blast!'}
        >
          <Bomb className={`w-3.5 h-3.5 ${bombMode ? 'animate-bounce' : bombCount > 0 ? 'text-orange-400' : ''}`} />
          <span>{bombMode ? (isVi ? 'Chọn ô nổ!' : 'Tap Grid!') : `Bom ×${bombCount}`}</span>
          {bombCount < 3 && (
            <span className="font-mono text-[9px] opacity-75 tabular-nums">({bombCharge}%)</span>
          )}
        </button>

        {reachedGoal && !claimed && phase === 'playing' && (
          !isSignedIn ? (
            <button
              type="button"
              onClick={() => handleClaim(false)}
              className="px-2.5 py-1 rounded-lg bg-[#C6A667] text-[#111111] text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3" />
              <span>{isVi ? 'Nhận Thử Quà' : 'Preview Prize'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={claiming || (!canFree && userPoints < costPts)}
              onClick={() => handleClaim(!canFree)}
              className="px-2.5 py-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-50"
            >
              <Gift className="w-3 h-3 text-[#C6A667]" />
              <span>
                {claiming
                  ? '...'
                  : canFree
                    ? isVi
                      ? 'Nhận Quà!'
                      : 'Claim!'
                    : isVi
                      ? `Quà (-${costPts}đ)`
                      : `Claim (-${costPts})`}
              </span>
            </button>
          )
        )}
      </div>

      {/* Classic Block Blast 8x8 Luminous Navy Board with Multi-Tier Shake + 60fps Particle Canvas */}
      <div
        className={`relative w-full max-w-[min(86vw,312px)] sm:max-w-[360px] aspect-square mx-auto ${
          boardShake === 'mega'
            ? 'animate-bb-shake-mega'
            : boardShake === 'heavy'
              ? 'animate-bb-shake-heavy'
              : boardShake === 'light'
                ? 'animate-bb-shake-light'
                : ''
        }`}
      >
        <div
          ref={boardRef}
          onPointerLeave={() => setBombHoverCell(null)}
          className={`relative w-full h-full rounded-2xl bg-[#11192E] p-1.5 sm:p-2 grid grid-cols-8 grid-rows-8 gap-1 touch-none overflow-hidden transition-all duration-200 ${
            bombMode
              ? 'border-[3px] border-orange-400 shadow-[0_0_28px_rgba(249,115,22,0.55)] cursor-crosshair'
              : combo >= 4
                ? 'border-[3px] border-[#FDE047] shadow-[0_0_32px_rgba(250,204,21,0.55),inset_0_0_20px_rgba(249,115,22,0.22)]'
                : combo >= 2
                  ? 'border-[3px] border-[#38BDF8] shadow-[0_0_22px_rgba(56,189,248,0.42)]'
                  : 'border-[3px] border-[#2C3A61] shadow-2xl'
          }`}
        >
          {/* Subtle Official ROAR COFFEE Crest inside Board */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.07]">
            <AdaptiveLogo variant="vertical" surface="dark" darkTone="gold" size="lg" />
          </div>

          {grid.map((rowArr, r) =>
            rowArr.map((cellObj, c) => {
              const key = `${r}-${c}`;
              const isClearing = clearingSet.has(key);
              const isJustPlaced = placedFlashSet.has(key);
              const isGhost = previewMeta.ghostKeys.has(key);
              const isClearPreview = previewMeta.clearHighlightKeys.has(key);
              const isBombPreview = previewMeta.bombPreviewKeys.has(key);
              const isManualBombTarget =
                bombMode &&
                bombHoverCell !== null &&
                Math.abs(bombHoverCell[0] - r) <= 1 &&
                Math.abs(bombHoverCell[1] - c) <= 1;

              // Authentic Block Blast signature: impending cleared blocks light up in dragged piece's color!
              const displayColor =
                isClearPreview && previewMeta.valid && previewMeta.color
                  ? previewMeta.color
                  : cellObj?.color || null;

              const activeStyle = displayColor ? COLOR_STYLES[displayColor] : null;
              const ghostStyle = previewMeta.color ? COLOR_STYLES[previewMeta.color] : null;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleBoardCellTap(r, c)}
                  onPointerEnter={() => {
                    if (bombMode) setBombHoverCell([r, c]);
                  }}
                  aria-label={`Row ${r + 1} Column ${c + 1}`}
                  className={`relative rounded-[6px] transition-all duration-100 overflow-hidden ${
                    bombMode
                      ? 'cursor-crosshair'
                      : selectedSlot !== null && !cellObj
                        ? 'cursor-pointer hover:ring-1 hover:ring-[#38BDF8]/80'
                        : 'cursor-default'
                  } ${
                    isClearing && activeStyle
                      ? `${activeStyle.face} border-2 ${activeStyle.bevel} animate-bb-blast`
                      : isClearing
                        ? 'bg-white animate-bb-blast'
                        : activeStyle
                          ? `${activeStyle.face} border-2 ${activeStyle.bevel} ${activeStyle.glow} ${
                              isJustPlaced ? 'animate-bb-place' : ''
                            }`
                          : isGhost
                            ? previewMeta.valid && ghostStyle
                              ? `${ghostStyle.face} border-2 ${ghostStyle.bevel} opacity-65 scale-[0.96]`
                              : 'bg-red-500/40 ring-1 ring-red-400/80'
                            : 'bg-[#0B1120] border border-[#1E2B4A] shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)]'
                  } ${
                    isManualBombTarget || isBombPreview
                      ? 'ring-2 ring-orange-400 brightness-125 shadow-[0_0_14px_rgba(249,115,22,0.9)]'
                      : isClearPreview
                        ? 'ring-2 ring-white brightness-125 shadow-[0_0_14px_rgba(255,255,255,0.85)]'
                        : ''
                  }`}
                >
                  {/* 3D Glossy Specular Jewel Inner Facet */}
                  {(activeStyle || (isGhost && previewMeta.valid)) && !isClearing && (
                    <>
                      <span className="absolute inset-x-[12%] top-[10%] h-[28%] rounded-sm bg-white/30 pointer-events-none" />
                      <span className="absolute inset-[18%] rounded-[2px] bg-white/10 pointer-events-none" />
                    </>
                  )}

                  {/* Embedded Pulsing Bomb Core Icon */}
                  {cellObj?.isBomb && !isClearing && (
                    <span className="absolute inset-0 flex items-center justify-center pointer-events-none animate-bb-bomb-pulse">
                      <span className="w-[78%] h-[78%] rounded-full bg-gradient-to-br from-[#27272A] to-[#09090B] border border-amber-300 flex items-center justify-center shadow-md">
                        <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 fill-orange-500" />
                      </span>
                    </span>
                  )}

                  {/* Impending clear radiant shimmer */}
                  {isClearPreview && !isClearing && previewMeta.color && (
                    <span
                      className="absolute inset-0 opacity-35 pointer-events-none animate-pulse"
                      style={{ backgroundColor: COLOR_STYLES[previewMeta.color].lightHex }}
                    />
                  )}
                </button>
              );
            })
          )}

          {/* Luminous Anticipation Laser Frame on Impending Clear Lines */}
          {previewMeta.valid &&
            (previewMeta.previewRows.length > 0 || previewMeta.previewCols.length > 0) &&
            previewMeta.color && (
              <div className="pointer-events-none absolute inset-1.5 sm:inset-2 z-10">
                {previewMeta.previewRows.map((r) => (
                  <div
                    key={`pr-row-${r}`}
                    className="absolute left-0 right-0 rounded-md border-2 border-white/90 animate-pulse"
                    style={{
                      top: `${(r / GRID_SIZE) * 100}%`,
                      height: `${100 / GRID_SIZE}%`,
                      boxShadow: `0 0 22px ${COLOR_STYLES[previewMeta.color!].hex}, inset 0 0 12px rgba(255,255,255,0.45)`,
                    }}
                  />
                ))}
                {previewMeta.previewCols.map((c) => (
                  <div
                    key={`pr-col-${c}`}
                    className="absolute top-0 bottom-0 rounded-md border-2 border-white/90 animate-pulse"
                    style={{
                      left: `${(c / GRID_SIZE) * 100}%`,
                      width: `${100 / GRID_SIZE}%`,
                      boxShadow: `0 0 22px ${COLOR_STYLES[previewMeta.color!].hex}, inset 0 0 12px rgba(255,255,255,0.45)`,
                    }}
                  />
                ))}
              </div>
            )}

          {/* Radiant Laser Sweep Beams on Clear */}
          {clearingLines && (
            <div className="pointer-events-none absolute inset-1.5 sm:inset-2 z-20 overflow-hidden">
              {clearingLines.rows.map((r) => (
                <div
                  key={`sweep-r-${r}`}
                  className="absolute left-0 right-0 rounded-full animate-bb-row-sweep"
                  style={{
                    top: `${((r + 0.05) / GRID_SIZE) * 100}%`,
                    height: `${(0.9 / GRID_SIZE) * 100}%`,
                    background: `linear-gradient(90deg, transparent, #FFFFFF 18%, ${clearingLines.hex} 50%, #FFFFFF 82%, transparent)`,
                    boxShadow: `0 0 28px #FFFFFF, 0 0 42px ${clearingLines.hex}`,
                  }}
                />
              ))}
              {clearingLines.cols.map((c) => (
                <div
                  key={`sweep-c-${c}`}
                  className="absolute top-0 bottom-0 rounded-full animate-bb-col-sweep"
                  style={{
                    left: `${((c + 0.05) / GRID_SIZE) * 100}%`,
                    width: `${(0.9 / GRID_SIZE) * 100}%`,
                    background: `linear-gradient(180deg, transparent, #FFFFFF 18%, ${clearingLines.hex} 50%, #FFFFFF 82%, transparent)`,
                    boxShadow: `0 0 28px #FFFFFF, 0 0 42px ${clearingLines.hex}`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Radiant Blast Flash Veil (Gold / Fiery Bomb / Rainbow) */}
          {blastFlash && (
            <div
              className="pointer-events-none absolute inset-0 z-20 animate-bb-blast-flash"
              style={{
                background:
                  blastFlash === 'bomb'
                    ? 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(251,146,60,0.45) 48%, transparent 80%)'
                    : blastFlash === 'rainbow'
                      ? 'radial-gradient(circle, rgba(254,240,138,0.8) 0%, rgba(56,189,248,0.45) 55%, transparent 85%)'
                      : 'radial-gradient(circle, rgba(254,240,138,0.65) 0%, rgba(250,204,21,0.22) 55%, transparent 80%)',
              }}
            />
          )}

          {/* 60fps Additive Luminous Particle, Shockwave & Starburst Canvas */}
          <canvas
            ref={fxCanvasRef}
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
          />

          {/* Floating +Score & Bomb Popups */}
          {floatingScores.map((pop) => (
            <div
              key={pop.id}
              className={`pointer-events-none absolute z-30 font-display font-black tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-bb-float-score whitespace-nowrap ${
                pop.isBomb
                  ? 'text-lg sm:text-xl text-[#FEF08A]'
                  : pop.isClear
                    ? 'text-base sm:text-lg text-[#FDE047]'
                    : 'text-xs sm:text-sm text-white'
              }`}
              style={{
                left: `${Math.max(18, Math.min(82, pop.leftPct))}%`,
                top: `${Math.max(18, Math.min(82, pop.topPct))}%`,
              }}
            >
              {pop.label ? `${pop.label} ` : ''}+{pop.points}
            </div>
          ))}

          {allClearFireworks && <FireworksOverlay active={true} />}
        </div>

        {/* Official Block Blast Combo / Bomb Praise Banner */}
        {praiseBanner && (
          <div
            key={praiseBanner.id}
            className="pointer-events-none absolute top-4 left-1/2 z-30 flex flex-col items-center animate-bb-banner"
          >
            <div
              className={`px-4 py-1 rounded-full bg-gradient-to-r ${bannerColors[praiseBanner.tone]} text-sm sm:text-base font-black tracking-wider shadow-[0_6px_24px_rgba(0,0,0,0.55)] border border-white/75 whitespace-nowrap inline-flex items-center gap-1.5`}
            >
              {praiseBanner.tone === 'bomb' && <Zap className="w-4 h-4 fill-current" />}
              <span>{praiseBanner.headline}</span>
            </div>
            {praiseBanner.subline && (
              <span className="mt-1 px-2.5 py-0.5 rounded bg-[#0B1020]/90 text-[#FDE047] text-[10px] font-extrabold tracking-widest shadow whitespace-nowrap">
                {praiseBanner.subline}
              </span>
            )}
          </div>
        )}

        {/* Celebratory Stage Clear Fireworks + Next Level Overlay */}
        {stageCleared && phase === 'playing' && (
          <div className="absolute inset-0 z-30 rounded-2xl bg-[#07110C]/80 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center text-white overflow-hidden">
            <FireworksOverlay active={true} />
            <div className="relative z-30 space-y-2.5 max-w-[260px]">
              <div className="flex justify-center">
                <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F97316] text-[#111111] text-[10px] font-black uppercase tracking-widest shadow-lg">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isVi ? `HOÀN THÀNH MÀN ${level}!` : `LEVEL ${level} CLEARED!`}</span>
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#FDE047] tabular-nums drop-shadow">
                {stageScore} pts
              </div>
              <p className="text-[11px] sm:text-xs text-white/85">
                {isVi
                  ? 'Tuyệt vời! Bạn đã mở khóa Màn tiếp theo và đủ điều kiện nhận quà ROAR.'
                  : 'Dazzling victory! Advance to the next stage or claim your ROAR gift now.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={advanceToNextLevel}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] hover:brightness-110 text-white text-xs font-extrabold shadow-lg cursor-pointer"
                >
                  {isVi ? `Chơi Màn ${level + 1} →` : `Next: Level ${level + 1} →`}
                </button>
                {!claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => (isSignedIn ? handleClaim(!canFree) : handleClaim(false))}
                    className="px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#111111] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Nhận Quà' : 'Claim Gift'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'ended' && (
          <div className="absolute inset-0 z-30 rounded-2xl bg-[#0B1020]/84 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center text-white">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" className="mb-2" />
            <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.18em] text-[#FACC15] mb-1">
              {reachedGoal
                ? isVi
                  ? 'VƯỢT MỐC NHẬN THƯỞNG!'
                  : 'PUZZLE GOAL CLEARED!'
                : isVi
                  ? 'HẾT NƯỚC ĐI · KẾT THÚC'
                  : 'NO MORE MOVES · GAME OVER'}
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums mb-1">{score} pts</div>
            <p className="text-[11px] sm:text-xs text-white/80 max-w-[240px] mb-3">
              {reachedGoal
                ? claimed
                  ? isVi
                    ? 'Đã ghi nhận quà! Chơi ván mới để phá kỷ lục ngay.'
                    : 'Reward claimed! Play another round to beat your high score.'
                  : isVi
                    ? `Đạt ${targetScore}+ điểm! Nhận quà ROAR thật ngay nhé.`
                    : `You reached ${targetScore}+ pts! Claim your ROAR gift now.`
                : isVi
                  ? `Cần ${targetScore}+ điểm để mở khóa quà. Thử lại nhé!`
                  : `Need ${targetScore} pts to unlock a reward. Try again!`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {reachedGoal && !claimed && (
                !isSignedIn ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleClaim(false)}
                      className="px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Xem Thử Quà' : 'Preview Prize'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                    >
                      {isVi ? 'Đăng nhập' : 'Sign In'}
                    </button>
                  </>
                ) : canFree ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    <span>{claiming ? '...' : isVi ? 'Nhận Quà Ngay' : 'Claim Reward'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < costPts}
                    onClick={() => handleClaim(true)}
                    className="px-4 py-2 rounded-xl bg-[#FACC15] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Coins className="w-4 h-4" />
                    <span>{isVi ? `Nhận Quà (-${costPts}đ)` : `Claim (-${costPts} pts)`}</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={resetGame}
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chơi Lại' : 'Play Again'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3-Piece Polyomino Dock */}
      <div className="w-full max-w-[360px] mx-auto grid grid-cols-3 gap-2">
        {tray.map((piece, idx) => {
          const isBeingDragged = dragState?.activeDrag && dragState.slotIndex === idx;
          const isSelected = selectedSlot === idx;
          const fits = piece ? canPieceFitAnywhere(grid, piece.cells) : false;

          return (
            <div
              key={`${trayDealKey}-${idx}`}
              onPointerDown={(e) => {
                if (!piece || phase !== 'playing') return;
                e.preventDefault();
                setBombMode(false);
                const boardWidth = boardRef.current?.getBoundingClientRect().width || 312;
                setDragState({
                  slotIndex: idx,
                  piece,
                  pointerId: e.pointerId,
                  clientX: e.clientX,
                  clientY: e.clientY,
                  startX: e.clientX,
                  startY: e.clientY,
                  isTouch: e.pointerType === 'touch',
                  activeDrag: false,
                  cellSize: boardWidth / GRID_SIZE,
                });
              }}
              className={`h-[78px] sm:h-[90px] rounded-xl border flex items-center justify-center p-2 transition-all touch-none select-none ${
                !piece
                  ? 'bg-[#11192E]/45 border-dashed border-[#2C3A61]/45'
                  : isSelected
                    ? 'bg-[#1B2A4A] border-2 border-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.4)] cursor-grab scale-[1.03]'
                    : fits
                      ? 'bg-[#11192E] border-[#2C3A61] hover:border-[#38BDF8]/70 cursor-grab active:cursor-grabbing'
                      : 'bg-[#11192E]/55 border-[#2C3A61]/40 opacity-45'
              }`}
            >
              {piece && !isBeingDragged && (
                <div
                  className="grid gap-[2px] pointer-events-none animate-bb-tray-deal"
                  style={{
                    gridTemplateColumns: `repeat(${piece.cells[0].length}, minmax(0, 1fr))`,
                    animationDelay: `${idx * 55}ms`,
                  }}
                >
                  {piece.cells.map((rowArr, r) =>
                    rowArr.map((filled, c) => {
                      const isBombCell = piece.bombPos ? piece.bombPos[0] === r && piece.bombPos[1] === c : false;
                      return (
                        <div
                          key={`${r}-${c}`}
                          className={`relative w-[14px] h-[14px] sm:w-[16px] sm:h-[16px] rounded-[3px] flex items-center justify-center ${
                            filled
                              ? `${COLOR_STYLES[piece.color].face} border ${COLOR_STYLES[piece.color].bevel} ${COLOR_STYLES[piece.color].glow}`
                              : 'bg-transparent'
                          }`}
                        >
                          {filled && !isBombCell && <span className="absolute inset-x-[15%] top-[12%] h-[28%] rounded-[1px] bg-white/30" />}
                          {filled && isBombCell && (
                            <Flame className="w-3 h-3 text-amber-200 fill-orange-500 animate-bb-bomb-pulse" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle instruction line */}
      <p className="text-center text-[10px] sm:text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-tight">
        {bombMode
          ? isVi
            ? 'Chạm vào bất kỳ cụm khối nào trên bảng để kích nổ Bom 3×3!'
            : 'Tap any block cluster on the board to detonate the 3×3 Bomb!'
          : isVi
            ? 'Xếp hàng ăn Combo phát sáng, phá khối có ngọn lửa để kích nổ chuỗi Bom 3×3 hoặc bấm nút Bom!'
            : 'Clear lines for glowing Combos, clear Flame blocks for chain 3×3 Bomb blasts, or trigger your Bomb booster!'}
      </p>

      {/* Floating Dragged Polyomino Overlay */}
      {dragState?.activeDrag && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: dragState.clientX,
            top: dragState.clientY - (dragState.isTouch ? 58 : 0),
            transform: 'translate(-50%, -50%) scale(1.07)',
          }}
        >
          <div
            className="grid gap-[3px] drop-shadow-[0_16px_24px_rgba(0,0,0,0.65)]"
            style={{
              gridTemplateColumns: `repeat(${dragState.piece.cells[0].length}, ${Math.max(25, dragState.cellSize - 4)}px)`,
            }}
          >
            {dragState.piece.cells.map((rowArr, r) =>
              rowArr.map((filled, c) => {
                const sz = Math.max(25, dragState.cellSize - 4);
                const isBombCell = dragState.piece.bombPos
                  ? dragState.piece.bombPos[0] === r && dragState.piece.bombPos[1] === c
                  : false;
                return (
                  <div
                    key={`${r}-${c}`}
                    style={{ width: sz, height: sz }}
                    className={`relative rounded-[6px] flex items-center justify-center ${
                      filled
                        ? `${COLOR_STYLES[dragState.piece.color].face} border-2 ${COLOR_STYLES[dragState.piece.color].bevel} ${COLOR_STYLES[dragState.piece.color].glow}`
                        : 'bg-transparent'
                    }`}
                  >
                    {filled && !isBombCell && (
                      <span className="absolute inset-x-[12%] top-[10%] h-[28%] rounded-sm bg-white/30" />
                    )}
                    {filled && isBombCell && (
                      <span className="w-[74%] h-[74%] rounded-full bg-black/80 border border-amber-300 flex items-center justify-center">
                        <Flame className="w-4 h-4 text-amber-300 fill-orange-500" />
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
