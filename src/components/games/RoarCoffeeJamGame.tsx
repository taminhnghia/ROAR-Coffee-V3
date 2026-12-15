import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Gift,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface RoarCoffeeJamGameProps {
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

type RoastColor = 'robusta' | 'arabica' | 'reserve' | 'culi';
type Dir = 'up' | 'down' | 'left' | 'right';

interface VanSpec {
  id: string;
  r: number; // top-left row
  c: number; // top-left col
  dir: Dir; // up/down => 2 rows x 1 col; left/right => 1 row x 2 cols
  color: RoastColor;
}

interface ActiveVan extends VanSpec {
  state: 'parked' | 'driving_out' | 'in_bay' | 'departing' | 'gone';
  bayIndex: number;
  passengers: number; // 0..3
  // Visual pixel coordinates for smooth 60fps top-down driving
  x: number;
  y: number;
  angle: number;
  bumpOffset: number;
  hornFlash: number;
  waypoints: Array<{ x: number; y: number }>;
}

interface LevelDef {
  level: number;
  titleVi: string;
  titleEn: string;
  gridSize: number;
  vans: VanSpec[];
  queue: RoastColor[];
}

const ROAST_STYLE: Record<
  RoastColor,
  { nameVi: string; nameEn: string; body: string; roof: string; accent: string; badge: string }
> = {
  robusta: {
    nameVi: 'Robusta',
    nameEn: 'Robusta',
    body: '#047857',
    roof: '#10B981',
    accent: '#A7F3D0',
    badge: 'RO',
  },
  arabica: {
    nameVi: 'Arabica',
    nameEn: 'Arabica',
    body: '#B45309',
    roof: '#F59E0B',
    accent: '#FEF3C7',
    badge: 'AR',
  },
  reserve: {
    nameVi: 'Reserve',
    nameEn: 'Reserve',
    body: '#18181B',
    roof: '#3F3F46',
    accent: '#FDE68A',
    badge: 'SR',
  },
  culi: {
    nameVi: 'Culi',
    nameEn: 'Culi',
    body: '#B91C1C',
    roof: '#EF4444',
    accent: '#FECACA',
    badge: 'CU',
  },
};

function expandQueue(groups: Array<[RoastColor, number]>): RoastColor[] {
  const out: RoastColor[] = [];
  for (const [col, count] of groups) {
    for (let i = 0; i < count; i++) out.push(col);
  }
  return out;
}

const LEVELS: LevelDef[] = [
  {
    level: 1,
    titleVi: 'Bãi Rang Buôn Ma Thuột',
    titleEn: 'Buon Ma Thuot Roastery',
    gridSize: 5,
    vans: [
      { id: 'l1-1', r: 0, c: 1, dir: 'up', color: 'robusta' },
      { id: 'l1-2', r: 1, c: 2, dir: 'left', color: 'arabica' },
      { id: 'l1-3', r: 0, c: 3, dir: 'right', color: 'reserve' },
      { id: 'l1-4', r: 2, c: 2, dir: 'up', color: 'robusta' },
      { id: 'l1-5', r: 2, c: 0, dir: 'left', color: 'culi' },
      { id: 'l1-6', r: 3, c: 3, dir: 'down', color: 'arabica' },
    ],
    queue: expandQueue([
      ['robusta', 3],
      ['reserve', 3],
      ['arabica', 3],
      ['culi', 3],
      ['robusta', 3],
      ['arabica', 3],
    ]),
  },
  {
    level: 2,
    titleVi: 'Trạm Đèo Cầu Đất',
    titleEn: 'Cau Dat Highland Station',
    gridSize: 5,
    vans: [
      { id: 'l2-1', r: 0, c: 0, dir: 'left', color: 'arabica' },
      { id: 'l2-2', r: 0, c: 2, dir: 'up', color: 'robusta' },
      { id: 'l2-3', r: 1, c: 0, dir: 'up', color: 'reserve' },
      { id: 'l2-4', r: 1, c: 3, dir: 'right', color: 'culi' },
      { id: 'l2-5', r: 2, c: 1, dir: 'right', color: 'robusta' },
      { id: 'l2-6', r: 2, c: 3, dir: 'up', color: 'arabica' },
      { id: 'l2-7', r: 3, c: 0, dir: 'left', color: 'culi' },
      { id: 'l2-8', r: 4, c: 2, dir: 'right', color: 'reserve' },
    ],
    queue: expandQueue([
      ['arabica', 3],
      ['robusta', 3],
      ['culi', 3],
      ['reserve', 3],
      ['robusta', 3],
      ['arabica', 3],
      ['culi', 3],
      ['reserve', 3],
    ]),
  },
  {
    level: 3,
    titleVi: 'Cảng Giao Hàng Sài Gòn',
    titleEn: 'Saigon Dispatch Terminal',
    gridSize: 6,
    vans: [
      { id: 'l3-1', r: 0, c: 1, dir: 'left', color: 'reserve' },
      { id: 'l3-2', r: 0, c: 3, dir: 'up', color: 'robusta' },
      { id: 'l3-3', r: 1, c: 1, dir: 'up', color: 'arabica' },
      { id: 'l3-4', r: 1, c: 4, dir: 'right', color: 'culi' },
      { id: 'l3-5', r: 2, c: 2, dir: 'right', color: 'robusta' },
      { id: 'l3-6', r: 2, c: 4, dir: 'up', color: 'arabica' },
      { id: 'l3-7', r: 3, c: 0, dir: 'left', color: 'culi' },
      { id: 'l3-8', r: 3, c: 2, dir: 'down', color: 'reserve' },
      { id: 'l3-9', r: 4, c: 0, dir: 'down', color: 'robusta' },
      { id: 'l3-10', r: 4, c: 3, dir: 'right', color: 'arabica' },
    ],
    queue: expandQueue([
      ['reserve', 3],
      ['robusta', 3],
      ['culi', 3],
      ['arabica', 3],
      ['robusta', 3],
      ['arabica', 3],
      ['culi', 3],
      ['reserve', 3],
      ['robusta', 3],
      ['arabica', 3],
    ]),
  },
];

const PROCEDURAL_TITLES: Array<[string, string]> = [
  ['Trạm Cao Nguyên Đắk Nông', 'Dak Nong Highland Depot'],
  ['Bãi Rang Bảo Lộc', 'Bao Loc Roastery Yard'],
  ['Ngã Tư Gia Lai', 'Gia Lai Coffee Junction'],
  ['Cảng Đà Nẵng', 'Da Nang Express Pier'],
  ['Đại Lộ Espresso Hà Nội', 'Hanoi Espresso Avenue'],
  ['Trung Tâm ROAR Reserve', 'ROAR Reserve Hub'],
];

const ALL_ROAST_COLORS: RoastColor[] = ['robusta', 'arabica', 'reserve', 'culi'];
const ALL_DIRS: Dir[] = ['up', 'down', 'left', 'right'];

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Guaranteed-solvable deterministic procedural generator for levels 4..∞
// Places vans in reverse peel order: each newly placed van has a clear exit ray
// past all previously placed vans, so peeling from last-placed to first-placed is 100% solvable!
function getCoffeeJamLevel(levelNum: number): LevelDef {
  const safeNum = Math.max(1, levelNum);
  if (safeNum <= LEVELS.length) {
    return LEVELS[safeNum - 1];
  }

  const rand = seededRand(safeNum * 7919 + 1337);
  const gridSize = safeNum <= 6 ? 6 : 7;
  const targetVans = Math.min(gridSize === 6 ? 13 : 18, 9 + safeNum);
  const occupied = new Set<string>();
  const placed: VanSpec[] = [];

  const isCellOccupied = (r: number, c: number) => occupied.has(`${r}-${c}`);

  const canExitPastExisting = (r: number, c: number, dir: Dir): boolean => {
    const cells = getVanCells({ r, c, dir });
    for (const [cr, cc] of cells) {
      if (cr < 0 || cr >= gridSize || cc < 0 || cc >= gridSize || isCellOccupied(cr, cc)) {
        return false;
      }
    }
    const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    let fr = dir === 'down' ? Math.max(cells[0][0], cells[1][0]) : Math.min(cells[0][0], cells[1][0]);
    let fc = dir === 'right' ? Math.max(cells[0][1], cells[1][1]) : Math.min(cells[0][1], cells[1][1]);
    fr += dr;
    fc += dc;
    while (fr >= 0 && fr < gridSize && fc >= 0 && fc < gridSize) {
      if (isCellOccupied(fr, fc)) return false;
      fr += dr;
      fc += dc;
    }
    return true;
  };

  // Generate candidate placements & greedily pick valid ones
  for (let attempt = 0; attempt < 420 && placed.length < targetVans; attempt++) {
    const dir = ALL_DIRS[Math.floor(rand() * ALL_DIRS.length)];
    const maxR = dir === 'up' || dir === 'down' ? gridSize - 1 : gridSize;
    const maxC = dir === 'left' || dir === 'right' ? gridSize - 1 : gridSize;
    const r = Math.floor(rand() * maxR);
    const c = Math.floor(rand() * maxC);
    if (!canExitPastExisting(r, c, dir)) continue;

    const color = ALL_ROAST_COLORS[(placed.length + Math.floor(rand() * 2)) % ALL_ROAST_COLORS.length];
    const spec: VanSpec = { id: `l${safeNum}-${placed.length + 1}`, r, c, dir, color };
    placed.push(spec);
    for (const [cr, cc] of getVanCells(spec)) {
      occupied.add(`${cr}-${cc}`);
    }
  }

  // Peel order is reverse of placement order; locally mix within window of 2-3 (always fits 4 bays!)
  const peelColors = [...placed].reverse().map((v) => v.color);
  const mixPasses = Math.min(4, Math.floor((safeNum - 2) / 2));
  for (let p = 0; p < mixPasses; p++) {
    for (let i = 0; i < peelColors.length - 2; i += 2) {
      if (rand() < 0.55) {
        const tmp = peelColors[i];
        peelColors[i] = peelColors[i + 1];
        peelColors[i + 1] = tmp;
      }
    }
  }

  const queue: RoastColor[] = [];
  for (const col of peelColors) {
    queue.push(col, col, col);
  }
  // Subtle passenger interleave inside adjacent pairs on harder levels (still solvable with 4 bays)
  if (safeNum >= 5) {
    for (let i = 2; i < queue.length - 2; i += 6) {
      const tmp = queue[i];
      queue[i] = queue[i + 1];
      queue[i + 1] = tmp;
    }
  }

  const [titleVi, titleEn] = PROCEDURAL_TITLES[(safeNum - 4) % PROCEDURAL_TITLES.length];
  return {
    level: safeNum,
    titleVi,
    titleEn,
    gridSize,
    vans: placed,
    queue,
  };
}

const CANVAS_W = 480;
const CANVAS_H = 510;
const MAX_BAYS = 4;
const VAN_CAPACITY = 3;

const BAY_Y = 104;
const BAY_XS = [110, 196, 282, 368];
const LOT_TOP = 192;
const LOT_SIZE = 286;
const LOT_LEFT = (CANVAS_W - LOT_SIZE) / 2;

function getVanCells(v: { r: number; c: number; dir: Dir }): Array<[number, number]> {
  if (v.dir === 'up' || v.dir === 'down') {
    return [
      [v.r, v.c],
      [v.r + 1, v.c],
    ];
  }
  return [
    [v.r, v.c],
    [v.r, v.c + 1],
  ];
}

function getVanAngle(dir: Dir): number {
  if (dir === 'right') return 0;
  if (dir === 'down') return Math.PI / 2;
  if (dir === 'left') return Math.PI;
  return -Math.PI / 2;
}

function getVanCenterPx(v: { r: number; c: number; dir: Dir }, gridSize: number): { x: number; y: number } {
  const cell = LOT_SIZE / gridSize;
  const cells = getVanCells(v);
  const avgR = (cells[0][0] + cells[1][0]) / 2 + 0.5;
  const avgC = (cells[0][1] + cells[1][1]) / 2 + 0.5;
  return {
    x: LOT_LEFT + avgC * cell,
    y: LOT_TOP + avgR * cell,
  };
}

function isVanPathClear(van: ActiveVan, allVans: ActiveVan[], gridSize: number): boolean {
  const occupied = new Set<string>();
  for (const other of allVans) {
    if (other.id === van.id || other.state !== 'parked') continue;
    for (const [r, c] of getVanCells(other)) {
      occupied.add(`${r}-${c}`);
    }
  }
  const cells = getVanCells(van);
  const dr = van.dir === 'up' ? -1 : van.dir === 'down' ? 1 : 0;
  const dc = van.dir === 'left' ? -1 : van.dir === 'right' ? 1 : 0;

  let frontR = van.dir === 'down' ? Math.max(cells[0][0], cells[1][0]) : Math.min(cells[0][0], cells[1][0]);
  let frontC = van.dir === 'right' ? Math.max(cells[0][1], cells[1][1]) : Math.min(cells[0][1], cells[1][1]);
  frontR += dr;
  frontC += dc;

  while (frontR >= 0 && frontR < gridSize && frontC >= 0 && frontC < gridSize) {
    if (occupied.has(`${frontR}-${frontC}`)) return false;
    frontR += dr;
    frontC += dc;
  }
  return true;
}

function createLevelVans(lv: LevelDef): ActiveVan[] {
  return lv.vans.map((spec) => {
    const pos = getVanCenterPx(spec, lv.gridSize);
    return {
      ...spec,
      state: 'parked',
      bayIndex: -1,
      passengers: 0,
      x: pos.x,
      y: pos.y,
      angle: getVanAngle(spec.dir),
      bumpOffset: 0,
      hornFlash: 0,
      waypoints: [],
    };
  });
}

export const RoarCoffeeJamGame: React.FC<RoarCoffeeJamGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 250;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const initLv = Math.max(1, Number(savedProgress?.current_level || 1));
  const initLevelDef = getCoffeeJamLevel(initLv);
  const [levelIdx, setLevelIdx] = useState<number>(initLv - 1);
  const [maxLevel, setMaxLevel] = useState<number>(Math.max(initLv, Number(savedProgress?.max_level || 1)));
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [remainingQueueCount, setRemainingQueueCount] = useState<number>(initLevelDef.queue.length);
  const [shufflesLeft, setShufflesLeft] = useState<number>(2);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimedRun, setClaimedRun] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelDefRef = useRef<LevelDef>(initLevelDef);
  const vansRef = useRef<ActiveVan[]>(createLevelVans(initLevelDef));
  const queueRef = useRef<RoastColor[]>([...initLevelDef.queue]);
  const levelIdxRef = useRef<number>(initLv - 1);
  const statusRef = useRef<'playing' | 'won' | 'lost'>('playing');
  const scoreRef = useRef<number>(0);
  const soundRef = useRef<boolean>(true);
  const hintIdRef = useRef<string | null>(null);
  const boardCooldownRef = useRef<number>(0);
  const hopParticlesRef = useRef<Array<{ x: number; y: number; tx: number; ty: number; t: number; color: string }>>([]);

  const level = getCoffeeJamLevel(levelIdx + 1);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const onSaveProgressRef = useRef(onSaveProgress);
  const lastSavedKeyRef = useRef('');
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);

  useEffect(() => {
    const resolvedBest = Math.max(bestScore, score);
    const resolvedMax = Math.max(maxLevel, levelIdx + 1);
    if (resolvedBest <= 0 && resolvedMax <= 1) return;
    const key = `${levelIdx + 1}:${resolvedMax}:${resolvedBest}`;
    if (lastSavedKeyRef.current === key) return;
    lastSavedKeyRef.current = key;
    onSaveProgressRef.current?.({
      currentLevel: levelIdx + 1,
      maxLevel: resolvedMax,
      bestScore: resolvedBest,
      stateJson: { level: levelIdx + 1, bestScore: resolvedBest },
    });
  }, [levelIdx, maxLevel, bestScore, score]);

  const loadLevel = useCallback((idx: number, resetScore = false) => {
    const safeIdx = Math.max(0, idx);
    const lv = getCoffeeJamLevel(safeIdx + 1);
    levelIdxRef.current = safeIdx;
    levelDefRef.current = lv;
    vansRef.current = createLevelVans(lv);
    queueRef.current = [...lv.queue];
    hopParticlesRef.current = [];
    hintIdRef.current = null;
    statusRef.current = 'playing';
    setLevelIdx(safeIdx);
    setRemainingQueueCount(lv.queue.length);
    setShufflesLeft(2);
    setStatus('playing');
    setShowFireworks(false);
    if (resetScore) {
      scoreRef.current = 0;
      setScore(0);
      setClaimedRun(false);
    }
  }, []);

  const handleHint = () => {
    if (statusRef.current !== 'playing') return;
    const lv = levelDefRef.current;
    const clearVans = vansRef.current.filter((v) => v.state === 'parked' && isVanPathClear(v, vansRef.current, lv.gridSize));
    const frontColor = queueRef.current[0];
    const best = clearVans.find((v) => v.color === frontColor) || clearVans[0];
    if (best) {
      hintIdRef.current = best.id;
      if (soundRef.current) gameSound.hintChime();
    }
  };

  // Authentic Bus Jam Shuffle Booster: brings customers matching currently parked bays to the front!
  const handleShuffleQueue = () => {
    if (statusRef.current !== 'playing' || shufflesLeft <= 0 || queueRef.current.length <= 1) return;
    const bayColors = new Set(
      vansRef.current.filter((v) => v.state === 'in_bay' || v.state === 'driving_out').map((v) => v.color)
    );
    if (bayColors.size > 0) {
      const matching = queueRef.current.filter((c) => bayColors.has(c));
      const rest = queueRef.current.filter((c) => !bayColors.has(c));
      queueRef.current = [...matching, ...rest];
    } else {
      queueRef.current = [...queueRef.current].sort(() => Math.random() - 0.5);
    }
    setShufflesLeft((s) => s - 1);
    if (soundRef.current) gameSound.cubeShuffle();
  };

  // Tap/Click directly on a top-down van on the asphalt parking lot
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (statusRef.current !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const py = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    const lv = levelDefRef.current;
    const cell = LOT_SIZE / lv.gridSize;

    // Find clicked parked van
    let clicked: ActiveVan | null = null;
    for (const v of vansRef.current) {
      if (v.state !== 'parked') continue;
      const w = v.dir === 'left' || v.dir === 'right' ? cell * 1.9 : cell * 0.92;
      const h = v.dir === 'up' || v.dir === 'down' ? cell * 1.9 : cell * 0.92;
      if (Math.abs(px - v.x) <= w / 2 && Math.abs(py - v.y) <= h / 2) {
        clicked = v;
        break;
      }
    }
    if (!clicked) return;
    hintIdRef.current = null;

    if (!isVanPathClear(clicked, vansRef.current, lv.gridSize)) {
      clicked.bumpOffset = 1;
      clicked.hornFlash = 1;
      if (soundRef.current) gameSound.truckHorn();
      return;
    }

    // Find first free Drive-Thru Pickup Bay (0..3)
    const occupiedBays = new Set(
      vansRef.current.filter((v) => v.state === 'driving_out' || v.state === 'in_bay').map((v) => v.bayIndex)
    );
    let freeBay = -1;
    for (let i = 0; i < MAX_BAYS; i++) {
      if (!occupiedBays.has(i)) {
        freeBay = i;
        break;
      }
    }
    if (freeBay === -1) {
      clicked.hornFlash = 1;
      if (soundRef.current) gameSound.truckHorn();
      return;
    }

    // Build authentic perimeter road waypoints from parking spot -> highway -> pickup bay!
    const roadTopY = LOT_TOP - 24;
    const roadBotY = LOT_TOP + LOT_SIZE + 20;
    const roadLeftX = LOT_LEFT - 26;
    const roadRightX = LOT_LEFT + LOT_SIZE + 26;
    const bayTargetX = BAY_XS[freeBay];
    const wp: Array<{ x: number; y: number }> = [];

    if (clicked.dir === 'up') {
      wp.push({ x: clicked.x, y: roadTopY });
      wp.push({ x: bayTargetX, y: roadTopY });
      wp.push({ x: bayTargetX, y: BAY_Y });
    } else if (clicked.dir === 'left') {
      wp.push({ x: roadLeftX, y: clicked.y });
      wp.push({ x: roadLeftX, y: roadTopY });
      wp.push({ x: bayTargetX, y: roadTopY });
      wp.push({ x: bayTargetX, y: BAY_Y });
    } else if (clicked.dir === 'right') {
      wp.push({ x: roadRightX, y: clicked.y });
      wp.push({ x: roadRightX, y: roadTopY });
      wp.push({ x: bayTargetX, y: roadTopY });
      wp.push({ x: bayTargetX, y: BAY_Y });
    } else {
      // down -> loop neatly around closest side road up to pickup lane
      const sideX = clicked.x < CANVAS_W / 2 ? roadLeftX : roadRightX;
      wp.push({ x: clicked.x, y: roadBotY });
      wp.push({ x: sideX, y: roadBotY });
      wp.push({ x: sideX, y: roadTopY });
      wp.push({ x: bayTargetX, y: roadTopY });
      wp.push({ x: bayTargetX, y: BAY_Y });
    }

    clicked.state = 'driving_out';
    clicked.bayIndex = freeBay;
    clicked.waypoints = wp;
    if (soundRef.current) gameSound.truckDrive();
  };

  // Main 60fps Top-Down Bus Jam Simulation & Renderer
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;

    const tick = () => {
      frameCount += 1;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
        canvas.width = CANVAS_W * dpr;
        canvas.height = CANVAS_H * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const lv = levelDefRef.current;
      const cell = LOT_SIZE / lv.gridSize;

      // 1. Update vans driving animations & bump decays
      for (const v of vansRef.current) {
        if (v.bumpOffset > 0) v.bumpOffset = Math.max(0, v.bumpOffset - 0.11);
        if (v.hornFlash > 0) v.hornFlash = Math.max(0, v.hornFlash - 0.06);

        if ((v.state === 'driving_out' || v.state === 'departing') && v.waypoints.length > 0) {
          const target = v.waypoints[0];
          const dx = target.x - v.x;
          const dy = target.y - v.y;
          const dist = Math.hypot(dx, dy);
          const speed = v.state === 'departing' ? 9.5 : 8.2;
          if (dist <= speed) {
            v.x = target.x;
            v.y = target.y;
            v.waypoints.shift();
            if (v.waypoints.length === 0) {
              if (v.state === 'driving_out') {
                v.state = 'in_bay';
                v.angle = -Math.PI / 2; // nose pointing toward sidewalk customers!
              } else {
                v.state = 'gone';
              }
            }
          } else {
            v.x += (dx / dist) * speed;
            v.y += (dy / dist) * speed;
            v.angle = Math.atan2(dy, dx);
          }
        }
      }

      // 2. Customer Boarding Logic (authentic Bus Jam queue boarding!)
      if (statusRef.current === 'playing') {
        if (boardCooldownRef.current > 0) {
          boardCooldownRef.current -= 1;
        } else if (queueRef.current.length > 0) {
          const frontCustomer = queueRef.current[0];
          const matchingVan = vansRef.current.find(
            (v) => v.state === 'in_bay' && v.color === frontCustomer && v.passengers < VAN_CAPACITY
          );
          if (matchingVan) {
            queueRef.current.shift();
            setRemainingQueueCount(queueRef.current.length);
            matchingVan.passengers += 1;
            boardCooldownRef.current = 11;

            // Animate customer hopping into the van
            hopParticlesRef.current.push({
              x: 84,
              y: 44,
              tx: matchingVan.x,
              ty: matchingVan.y,
              t: 0,
              color: ROAST_STYLE[frontCustomer].roof,
            });

            scoreRef.current += 25;
            setScore(scoreRef.current);
            setBestScore((b) => Math.max(b, scoreRef.current));
            if (soundRef.current) gameSound.passengerHop(matchingVan.passengers - 1);

            if (matchingVan.passengers >= VAN_CAPACITY) {
              // Van is full -> zoom off to deliver coffee!
              matchingVan.state = 'departing';
              matchingVan.waypoints = [
                { x: matchingVan.x, y: BAY_Y - 12 },
                { x: CANVAS_W + 70, y: BAY_Y - 12 },
              ];
              scoreRef.current += 45;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              if (soundRef.current) gameSound.baristaServe(2);
            }
          } else {
            // Check deadlock: all 4 bays full AND none driving/departing AND no bay matches front customer
            const inBayVans = vansRef.current.filter((v) => v.state === 'in_bay');
            const anyMoving = vansRef.current.some((v) => v.state === 'driving_out' || v.state === 'departing');
            if (inBayVans.length >= MAX_BAYS && !anyMoving) {
              statusRef.current = 'lost';
              setStatus('lost');
              if (soundRef.current) gameSound.gameOver();
            }
          }
        } else if (queueRef.current.length === 0) {
          const anyStillActive = vansRef.current.some((v) => v.state === 'driving_out' || v.state === 'departing');
          if (!anyStillActive) {
            const stageBonus = 100 + (levelIdxRef.current + 1) * 35;
            scoreRef.current += stageBonus;
            setScore(scoreRef.current);
            setBestScore((b) => Math.max(b, scoreRef.current));
            setMaxLevel((m) => Math.max(m, levelIdxRef.current + 2));
            statusRef.current = 'won';
            setStatus('won');
            setShowFireworks(true);
            if (soundRef.current) gameSound.victoryFanfare();
          }
        }
      }

      // Update hopping customer arcs
      for (const h of hopParticlesRef.current) {
        h.t += 0.12;
      }
      hopParticlesRef.current = hopParticlesRef.current.filter((h) => h.t < 1);

      // --- RENDER TOP-DOWN ASPHALT PARKING LOT & DRIVE-THRU SCENE ---
      ctx.save();
      ctx.scale(dpr, dpr);

      // Highland turf / stone border background
      ctx.fillStyle = '#0B2C1D';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Top Sidewalk Plaza + ROAR Coffee Kiosk Queue Zone
      ctx.fillStyle = '#1E3A2C';
      ctx.fillRect(0, 0, CANVAS_W, 74);
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(0, 72, CANVAS_W, 3);

      // Sidewalk tiles pattern
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let sx = 0; sx < CANVAS_W; sx += 32) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, 72);
        ctx.stroke();
      }

      // Cozy ROAR Kiosk Stall on top-left
      ctx.fillStyle = '#062015';
      ctx.beginPath();
      ctx.roundRect(10, 10, 60, 54, 8);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.font = '900 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR', 40, 34);
      ctx.font = '700 8px ui-sans-serif, sans-serif';
      ctx.fillStyle = '#A7F3D0';
      ctx.fillText('DRIVE', 40, 48);

      // Draw Waiting Customer Queue (colorful chibi top-down customers lined up!)
      const visibleQueue = queueRef.current.slice(0, 14);
      visibleQueue.forEach((col, i) => {
        const st = ROAST_STYLE[col];
        const cx = 92 + i * 26;
        const cy = 42 + (i === 0 ? Math.sin(frameCount * 0.16) * 2.5 : 0);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 10, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Shoulders (roast jersey color)
        ctx.fillStyle = st.roof;
        ctx.beginPath();
        ctx.roundRect(cx - 9, cy - 3, 18, 12, 6);
        ctx.fill();
        ctx.strokeStyle = i === 0 ? '#FEF08A' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = i === 0 ? 2 : 1;
        ctx.stroke();

        // Head
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = st.body;
        ctx.beginPath();
        ctx.arc(cx, cy - 8, 5, Math.PI, Math.PI * 2);
        ctx.fill();

        if (i === 0) {
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 8px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('NEXT', cx, 17);
        }
      });

      // Upper Pickup Lane Asphalt Road
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(0, 75, CANVAS_W, 82);
      // Dashed yellow lane divider
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.setLineDash([12, 10]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 146);
      ctx.lineTo(CANVAS_W, 146);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 Painted Drive-Thru Pickup Bays
      BAY_XS.forEach((bx, idx) => {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.beginPath();
        ctx.roundRect(bx - 30, BAY_Y - 26, 60, 52, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.font = '800 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`BAY ${idx + 1}`, bx, BAY_Y + 4);
      });

      // Perimeter Road around the Parking Lot
      ctx.fillStyle = '#27303F';
      ctx.beginPath();
      ctx.roundRect(LOT_LEFT - 44, LOT_TOP - 36, LOT_SIZE + 88, LOT_SIZE + 72, 22);
      ctx.fill();

      // Inner Asphalt Parking Lot Pad
      ctx.fillStyle = '#19212C';
      ctx.beginPath();
      ctx.roundRect(LOT_LEFT - 6, LOT_TOP - 6, LOT_SIZE + 12, LOT_SIZE + 12, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Painted parking grid lines inside the lot
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < lv.gridSize; i++) {
        ctx.beginPath();
        ctx.moveTo(LOT_LEFT + i * cell, LOT_TOP);
        ctx.lineTo(LOT_LEFT + i * cell, LOT_TOP + LOT_SIZE);
        ctx.moveTo(LOT_LEFT, LOT_TOP + i * cell);
        ctx.lineTo(LOT_LEFT + LOT_SIZE, LOT_TOP + i * cell);
        ctx.stroke();
      }

      // Draw Top-Down Coffee Delivery Vans (realistic windshield, wheels, headlights, 3 passenger slots, roof arrow!)
      const drawVan = (v: ActiveVan) => {
        if (v.state === 'gone') return;
        const st = ROAST_STYLE[v.color];
        const isHint = hintIdRef.current === v.id;
        const clear = v.state === 'parked' && isVanPathClear(v, vansRef.current, lv.gridSize);

        // Compute bump displacement along heading
        const bumpPx = Math.sin(v.bumpOffset * Math.PI) * 9;
        const drawX = v.x + Math.cos(v.angle) * bumpPx;
        const drawY = v.y + Math.sin(v.angle) * bumpPx;

        const vanLen = v.state === 'in_bay' ? 46 : cell * 1.72;
        const vanWid = v.state === 'in_bay' ? 34 : cell * 0.78;

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(v.angle);

        // Cast asphalt shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(-vanLen / 2 + 2, -vanWid / 2 + 4, vanLen, vanWid, 9);
        ctx.fill();

        // 4 rubber tires
        ctx.fillStyle = '#09090B';
        ctx.fillRect(-vanLen * 0.34, -vanWid / 2 - 2.5, 11, 4);
        ctx.fillRect(vanLen * 0.16, -vanWid / 2 - 2.5, 11, 4);
        ctx.fillRect(-vanLen * 0.34, vanWid / 2 - 1.5, 11, 4);
        ctx.fillRect(vanLen * 0.16, vanWid / 2 - 1.5, 11, 4);

        // Main Van Body
        ctx.fillStyle = st.body;
        ctx.beginPath();
        ctx.roundRect(-vanLen / 2, -vanWid / 2, vanLen, vanWid, 8);
        ctx.fill();

        // Roof panel
        ctx.fillStyle = st.roof;
        ctx.beginPath();
        ctx.roundRect(-vanLen / 2 + 4, -vanWid / 2 + 4, vanLen - 16, vanWid - 8, 5);
        ctx.fill();

        // Front windshield glass (nose is +X)
        ctx.fillStyle = '#93C5FD';
        ctx.beginPath();
        ctx.roundRect(vanLen / 2 - 14, -vanWid / 2 + 5, 8, vanWid - 10, 3);
        ctx.fill();

        // Headlights (glow bright when clear or driving!)
        ctx.fillStyle = clear || v.state === 'driving_out' ? '#FEF08A' : 'rgba(254,240,138,0.45)';
        ctx.fillRect(vanLen / 2 - 2.5, -vanWid / 2 + 4, 3, 6);
        ctx.fillRect(vanLen / 2 - 2.5, vanWid / 2 - 10, 3, 6);

        // Brake lights (flash red if blocked!)
        if (v.hornFlash > 0) {
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(-vanLen / 2 - 1, -vanWid / 2 + 4, 3.5, 7);
          ctx.fillRect(-vanLen / 2 - 1, vanWid / 2 - 11, 3.5, 7);
        }

        // Border highlight for hint / blocked
        ctx.strokeStyle =
          v.hornFlash > 0.1
            ? '#F87171'
            : isHint
              ? '#FEF08A'
              : clear
                ? 'rgba(255,255,255,0.75)'
                : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = isHint || v.hornFlash > 0.1 ? 2.6 : 1.3;
        ctx.beginPath();
        ctx.roundRect(-vanLen / 2, -vanWid / 2, vanLen, vanWid, 8);
        ctx.stroke();

        // Either 3 Boarding Seat Circles (when in bay) OR Bold Directional Roof Arrow (when parked)
        if (v.state === 'in_bay' || v.state === 'departing') {
          for (let s = 0; s < VAN_CAPACITY; s++) {
            const sy = -vanWid * 0.28 + s * (vanWid * 0.28);
            const filled = s < v.passengers;
            ctx.beginPath();
            ctx.arc(-4, sy, 4.3, 0, Math.PI * 2);
            ctx.fillStyle = filled ? '#FEF08A' : 'rgba(0,0,0,0.45)';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        } else {
          // Crisp roof directional chevron arrow
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(4, 0);
          ctx.moveTo(-1, -5.5);
          ctx.lineTo(5, 0);
          ctx.lineTo(-1, 5.5);
          ctx.stroke();
        }

        ctx.restore();
      };

      // Draw parked vans first, then moving/in-bay vans on top
      for (const v of vansRef.current) {
        if (v.state === 'parked') drawVan(v);
      }
      for (const v of vansRef.current) {
        if (v.state !== 'parked') drawVan(v);
      }

      // Draw hopping customer animations
      for (const h of hopParticlesRef.current) {
        const cx = h.x + (h.tx - h.x) * h.t;
        const cy = h.y + (h.ty - h.y) * h.t - Math.sin(h.t * Math.PI) * 26;
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fillStyle = h.color;
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleClaimPrize = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScoreToWin));
      if (res?.ok) setClaimedRun(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoClaim = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
    setClaimedRun(true);
  };

  const canWinPrize = score >= minScoreToWin;

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/35 p-3 sm:p-4 space-y-3 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-mono font-bold text-[#C6A667]">
            {isVi ? `Màn ${level.level}` : `Stage ${level.level}`}
          </span>
          <span className="text-white/25">·</span>
          <span className="font-semibold text-white/90">{isVi ? level.titleVi : level.titleEn}</span>
          <span className="text-white/25">·</span>
          <span className="font-mono font-extrabold text-[#FDE68A] tabular-nums">{score} pts</span>
        </div>
        <div className="flex items-center gap-1.5">
          {canWinPrize && !claimedRun && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => (isSignedIn ? handleClaimPrize(remainingFreeToday <= 0) : onRequireLogin())}
              className="px-2.5 h-8 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isVi ? 'Nhận Quà' : 'Claim'}</span>
            </button>
          )}
          <span className="font-mono text-xs text-emerald-300 tabular-nums mr-1">
            {isVi ? `${remainingQueueCount} khách` : `${remainingQueueCount} left`}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[#C6A667]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
          </button>
        </div>
      </div>

      {/* Stage Progress & Level Switcher */}
      <StageProgressBar
        stage={level.level}
        maxStage={maxLevel}
        progressCurrent={Math.max(0, level.queue.length - remainingQueueCount)}
        progressTarget={level.queue.length}
        unitLabel={isVi ? 'khách' : 'served'}
        challengeNote={isVi ? `${level.gridSize}×${level.gridSize} · ${level.vans.length} xe` : `${level.gridSize}×${level.gridSize} · ${level.vans.length} vans`}
        isVi={isVi}
        onSelectStage={(nextStage) => loadLevel(nextStage - 1, false)}
      />

      {/* Color Legend Strip */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-white/75">
        {(['robusta', 'arabica', 'reserve', 'culi'] as RoastColor[]).map((col) => (
          <div key={col} className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-sm border border-white/40 inline-block"
              style={{ backgroundColor: ROAST_STYLE[col].roof }}
            />
            <span>{isVi ? ROAST_STYLE[col].nameVi : ROAST_STYLE[col].nameEn}</span>
          </div>
        ))}
      </div>

      {/* Top-Down Interactive Asphalt Parking Lot Canvas */}
      <div className="flex flex-col items-center gap-2.5">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          className="w-full max-w-[480px] aspect-[480/510] rounded-xl border-2 border-[#C6A667]/40 bg-[#0B2C1D] shadow-2xl cursor-pointer touch-none"
        />

        {/* Bus Jam Booster Toolbar */}
        <div className="w-full max-w-[480px] grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleHint}
            disabled={status !== 'playing'}
            className="h-11 rounded-xl bg-[#C6A667]/20 hover:bg-[#C6A667]/30 disabled:opacity-40 border border-[#C6A667]/40 text-[#FDE68A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Lightbulb className="w-4 h-4" />
            <span>{isVi ? 'Gợi ý xe' : 'Hint'}</span>
          </button>
          <button
            type="button"
            onClick={handleShuffleQueue}
            disabled={status !== 'playing' || shufflesLeft <= 0}
            className="h-11 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-40 border border-emerald-400/40 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>{isVi ? `Đảo khách (${shufflesLeft})` : `Sort (${shufflesLeft})`}</span>
          </button>
          <button
            type="button"
            onClick={() => loadLevel(levelIdx, false)}
            className="h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isVi ? 'Chơi lại' : 'Reset'}</span>
          </button>
        </div>

        <p className="text-[11px] text-white/60 text-center">
          {isVi
            ? 'Chạm vào xe giao cà phê có đường mũi tên thông thoáng để xe chạy lên 4 bến đón đúng 3 khách cùng màu!'
            : 'Tap any unobstructed coffee van to drive it to the 4 pickup bays and board 3 matching customers!'}
        </p>

        {/* Loss Strip */}
        {status === 'lost' && (
          <div className="w-full max-w-[480px] rounded-xl bg-[#0D2E20] border border-[#C6A667]/40 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#FDE68A] shrink-0" />
              <span className="text-sm font-bold">
                {isVi
                  ? '4 bến đón đã kín xe khác màu! Hãy dùng Đảo khách hoặc thử thứ tự mới nhé.'
                  : 'All 4 pickup bays are blocked! Try a fresh dispatch order.'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => loadLevel(levelIdx, true)}
                className="h-10 px-4 rounded-lg bg-white/12 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chơi lại màn này' : 'Replay Level'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stage Clear Celebration Modal */}
      {status === 'won' && (
        <StageClearModal
          stage={level.level}
          score={score}
          stars={shufflesLeft === 2 ? 3 : shufflesLeft === 1 ? 2 : 1}
          bonusText={`+${100 + level.level * 35} pts`}
          nextPreview={
            isVi
              ? `${getCoffeeJamLevel(level.level + 1).gridSize}×${getCoffeeJamLevel(level.level + 1).gridSize} · ${getCoffeeJamLevel(level.level + 1).vans.length} xe`
              : `${getCoffeeJamLevel(level.level + 1).gridSize}×${getCoffeeJamLevel(level.level + 1).gridSize} · ${getCoffeeJamLevel(level.level + 1).vans.length} vans`
          }
          isVi={isVi}
          onNextStage={() => loadLevel(levelIdx + 1, false)}
          onReplayStage={() => loadLevel(levelIdx, false)}
        />
      )}
    </div>
  );
};
