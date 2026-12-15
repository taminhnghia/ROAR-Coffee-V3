import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Flame,
  Gift,
  Lightbulb,
  Music,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar, getDifficultyTier } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';

interface RoarMahjongGameProps {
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

interface TileSymbol {
  kind: string;
  emoji: string;
  labelVi: string;
  labelEn: string;
  accent: string;
  bg: string;
  suit: string;
}

const SYMBOLS: TileSymbol[] = [
  { kind: 'robusta', emoji: '🫘', labelVi: 'Robusta', labelEn: 'Robusta', accent: '#78350F', bg: '#FEF3C7', suit: 'HẠT' },
  { kind: 'phin', emoji: '☕', labelVi: 'Phin Đồng', labelEn: 'Phin', accent: '#065F46', bg: '#D1FAE5', suit: 'PHA' },
  { kind: 'blossom', emoji: '🌸', labelVi: 'Hoa Cà Phê', labelEn: 'Blossom', accent: '#9D174D', bg: '#FCE7F3', suit: 'HOA' },
  { kind: 'leaf', emoji: '🌿', labelVi: 'Lá Xanh', labelEn: 'Leaf', accent: '#166534', bg: '#DCFCE7', suit: 'LÁ' },
  { kind: 'matcha', emoji: '🍵', labelVi: 'Matcha', labelEn: 'Matcha', accent: '#15803D', bg: '#ECFCCB', suit: 'TRÀ' },
  { kind: 'honey', emoji: '🍯', labelVi: 'Mật Ong', labelEn: 'Honey', accent: '#B45309', bg: '#FEF9C3', suit: 'MẬT' },
  { kind: 'ice', emoji: '🧊', labelVi: 'Cold Brew', labelEn: 'Cold Brew', accent: '#0369A1', bg: '#E0F2FE', suit: 'ĐÁ' },
  { kind: 'gold', emoji: '🪙', labelVi: 'Xu ROAR', labelEn: 'Gold Coin', accent: '#92400E', bg: '#FDE68A', suit: 'XU' },
  { kind: 'pepper', emoji: '🌶️', labelVi: 'Tiêu Đỏ', labelEn: 'Pepper', accent: '#B91C1C', bg: '#FEE2E2', suit: 'TIÊU' },
  { kind: 'sun', emoji: '☀️', labelVi: 'Nắng Ban Mê', labelEn: 'Sun', accent: '#C2410C', bg: '#FFEDD5', suit: 'NẮNG' },
  { kind: 'cloud', emoji: '☁️', labelVi: 'Mây Đà Lạt', labelEn: 'Cloud', accent: '#334155', bg: '#F1F5F9', suit: 'MÂY' },
  { kind: 'crown', emoji: '👑', labelVi: 'Hảo Hạng', labelEn: 'Royal', accent: '#6D28D9', bg: '#EDE9FE', suit: 'VIP' },
  { kind: 'cacao', emoji: '🍫', labelVi: 'Cacao Đắk', labelEn: 'Cacao', accent: '#581C87', bg: '#F3E8FF', suit: 'CA' },
  { kind: 'star', emoji: '⭐', labelVi: 'Tinh Tuyển', labelEn: 'Reserve', accent: '#A16207', bg: '#FEF08A', suit: 'SAO' },
];

interface StageSpec {
  nameVi: string;
  nameEn: string;
  symbolCount: number;
  timeLimitSec: number;
  goldenPairs: number;
  hints: number;
  shuffles: number;
  undos: number;
  layoutId: number;
}

const STAGE_SPECS: StageSpec[] = [
  { nameVi: 'Sân Vườn Ban Mê', nameEn: 'Ban Me Garden', symbolCount: 6, timeLimitSec: 170, goldenPairs: 1, hints: 4, shuffles: 3, undos: 3, layoutId: 0 },
  { nameVi: 'Đồi Chè Bình Minh', nameEn: 'Dawn Tea Terrace', symbolCount: 7, timeLimitSec: 180, goldenPairs: 1, hints: 4, shuffles: 3, undos: 3, layoutId: 1 },
  { nameVi: 'Tháp Đôi Cao Nguyên', nameEn: 'Twin Pagodas', symbolCount: 8, timeLimitSec: 190, goldenPairs: 2, hints: 3, shuffles: 3, undos: 3, layoutId: 2 },
  { nameVi: 'Cầu Tre Suối Đá', nameEn: 'Bamboo Bridge', symbolCount: 9, timeLimitSec: 195, goldenPairs: 2, hints: 3, shuffles: 3, undos: 3, layoutId: 3 },
  { nameVi: 'Đóa Sen Đà Lạt', nameEn: 'Da Lat Lotus', symbolCount: 9, timeLimitSec: 205, goldenPairs: 2, hints: 3, shuffles: 3, undos: 2, layoutId: 4 },
  { nameVi: 'Vương Miện Robusta', nameEn: 'Robusta Crown', symbolCount: 10, timeLimitSec: 210, goldenPairs: 2, hints: 3, shuffles: 2, undos: 2, layoutId: 5 },
  { nameVi: 'Thành Cổ Bazan', nameEn: 'Basalt Fortress', symbolCount: 10, timeLimitSec: 215, goldenPairs: 2, hints: 3, shuffles: 2, undos: 2, layoutId: 6 },
  { nameVi: 'Lá Cà Phê Vàng', nameEn: 'Golden Coffee Leaf', symbolCount: 11, timeLimitSec: 220, goldenPairs: 3, hints: 2, shuffles: 2, undos: 2, layoutId: 7 },
  { nameVi: 'Kim Tự Tháp Phin', nameEn: 'Phin Pyramid', symbolCount: 11, timeLimitSec: 225, goldenPairs: 3, hints: 2, shuffles: 2, undos: 2, layoutId: 8 },
  { nameVi: 'Rồng Xanh Tây Nguyên', nameEn: 'Highland Dragon', symbolCount: 12, timeLimitSec: 225, goldenPairs: 3, hints: 2, shuffles: 2, undos: 2, layoutId: 9 },
  { nameVi: 'Mê Cung Sương Mù', nameEn: 'Mist Labyrinth', symbolCount: 13, timeLimitSec: 220, goldenPairs: 3, hints: 2, shuffles: 2, undos: 1, layoutId: 10 },
  { nameVi: 'Đại Điện ROAR Reserve', nameEn: 'ROAR Reserve Palace', symbolCount: 14, timeLimitSec: 215, goldenPairs: 4, hints: 2, shuffles: 2, undos: 1, layoutId: 11 },
];

function getStageSpec(stage: number): StageSpec {
  if (stage <= STAGE_SPECS.length) return STAGE_SPECS[stage - 1];
  const base = STAGE_SPECS[(stage - 1) % STAGE_SPECS.length];
  const extraTier = stage - STAGE_SPECS.length;
  return {
    ...base,
    nameVi: `${base.nameVi} +${extraTier}`,
    nameEn: `${base.nameEn} +${extraTier}`,
    symbolCount: SYMBOLS.length,
    timeLimitSec: Math.max(150, 210 - extraTier * 6),
    goldenPairs: 3,
    hints: 2,
    shuffles: 2,
    undos: 1,
    layoutId: 6 + ((stage - 1) % 6),
  };
}

interface Coord {
  x: number;
  y: number;
  z: number;
}

interface MahjongTile extends Coord {
  id: number;
  kind: string;
  golden: boolean;
  removed: boolean;
}

function addRect(coords: Coord[], x0: number, y0: number, cols: number, rows: number, z: number, skip?: (c: number, r: number) => boolean) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (skip && skip(c, r)) continue;
      coords.push({ x: x0 + c * 2, y: y0 + r * 2, z });
    }
  }
}

function buildStageLayout(layoutId: number): Coord[] {
  const coords: Coord[] = [];
  switch (layoutId % 12) {
    case 0: // 24 tiles - Warmup Garden
      addRect(coords, 0, 0, 5, 3, 0, (c, r) => r === 1 && c === 2); // 14
      addRect(coords, 2, 0, 3, 3, 1, (c, r) => (c === 0 || c === 2) && r === 2); // 7 -> adjust
      coords.push({ x: 4, y: 2, z: 2 }, { x: 4, y: 0, z: 2 }, { x: 4, y: 4, z: 2 });
      break;
    case 1: // 28 tiles - Dawn Terrace
      addRect(coords, 0, 0, 6, 3, 0); // 18
      addRect(coords, 2, 1, 4, 2, 1); // 8
      coords.push({ x: 4, y: 2, z: 2 }, { x: 6, y: 2, z: 2 }); // 2
      break;
    case 2: // 34 tiles - Twin Pagodas
      addRect(coords, 0, 0, 6, 4, 0, (c, r) => (r === 0 || r === 3) && (c === 2 || c === 3)); // 20
      addRect(coords, 0, 1, 2, 2, 1); // 4
      addRect(coords, 8, 1, 2, 2, 1); // 4
      coords.push({ x: 1, y: 2, z: 2 }, { x: 9, y: 2, z: 2 }, { x: 4, y: 2, z: 1 }, { x: 6, y: 2, z: 1 }, { x: 4, y: 4, z: 1 }, { x: 6, y: 4, z: 1 });
      break;
    case 3: // 38 tiles - Bamboo Bridge
      addRect(coords, 0, 0, 7, 4, 0, (c, r) => (r === 0 || r === 3) && c >= 2 && c <= 4); // 22
      addRect(coords, 2, 2, 5, 2, 1); // 10
      addRect(coords, 4, 3, 3, 1, 2); // 3 -> push 3 more
      coords.push({ x: 4, y: 1, z: 1 }, { x: 8, y: 1, z: 1 }, { x: 6, y: 3, z: 3 });
      break;
    case 4: // 42 tiles - Da Lat Lotus
      addRect(coords, 0, 0, 6, 5, 0, (c, r) => (r === 0 || r === 4) && (c === 0 || c === 5)); // 26
      addRect(coords, 2, 2, 4, 3, 1); // 12
      coords.push({ x: 4, y: 4, z: 2 }, { x: 6, y: 4, z: 2 }, { x: 4, y: 2, z: 2 }, { x: 6, y: 2, z: 2 }); // 4
      break;
    case 5: // 46 tiles - Robusta Crown
      addRect(coords, 0, 0, 7, 4, 0); // 28
      addRect(coords, 2, 1, 5, 2, 1); // 10
      addRect(coords, 2, 3, 5, 1, 1); // 5 -> actually overlaps? Let's keep clean non-overlapping y:
      coords.length = 0;
      addRect(coords, 0, 0, 7, 4, 0); // 28
      addRect(coords, 1, 1, 6, 2, 1); // 12
      addRect(coords, 3, 2, 4, 1, 2); // 4
      coords.push({ x: 5, y: 2, z: 3 }, { x: 7, y: 2, z: 3 }); // 2 -> 46
      break;
    case 6: // 50 tiles - Basalt Fortress (4 layers)
      addRect(coords, 0, 0, 7, 5, 0, (c, r) => r === 2 && c === 3); // 34
      addRect(coords, 2, 2, 5, 2, 1); // 10
      coords.push({ x: 4, y: 2, z: 2 }, { x: 6, y: 2, z: 2 }, { x: 8, y: 2, z: 2 }, { x: 6, y: 4, z: 2 }, { x: 6, y: 3, z: 3 }, { x: 4, y: 4, z: 2 }); // 6 -> 50
      break;
    case 7: // 52 tiles - Golden Coffee Leaf
      addRect(coords, 0, 0, 7, 5, 0, (c, r) => (r === 0 && (c < 2 || c > 4)) || (r === 4 && (c < 2 || c > 4))); // 27 -> keep even
      addRect(coords, 2, 1, 5, 3, 1, (c, r) => r === 1 && (c === 0 || c === 4)); // 13
      addRect(coords, 4, 2, 3, 2, 2); // 6
      coords.push({ x: 5, y: 3, z: 3 }, { x: 7, y: 3, z: 3 }, { x: 0, y: 4, z: 1 }, { x: 12, y: 4, z: 1 }, { x: 6, y: 0, z: 1 }, { x: 6, y: 8, z: 1 });
      break;
    case 8: // 56 tiles - Phin Pyramid
      addRect(coords, 0, 0, 7, 5, 0); // 35
      addRect(coords, 2, 2, 5, 3, 1); // 15
      addRect(coords, 4, 4, 3, 1, 2); // 3
      coords.push({ x: 4, y: 2, z: 2 }, { x: 6, y: 2, z: 2 }, { x: 6, y: 3, z: 3 }); // 3 -> 56
      break;
    case 9: // 58 tiles - Highland Dragon
      addRect(coords, 0, 0, 8, 5, 0, (c, r) => (r === 0 && c > 5) || (r === 4 && c < 2)); // 36
      addRect(coords, 2, 2, 6, 3, 1, (c, r) => r === 1 && (c === 2 || c === 3)); // 16
      addRect(coords, 4, 3, 4, 1, 2); // 4
      coords.push({ x: 6, y: 3, z: 3 }, { x: 8, y: 3, z: 3 }); // 2 -> 58
      break;
    case 10: // 60 tiles - Mist Labyrinth
      addRect(coords, 0, 0, 8, 5, 0, (c, r) => r === 2 && (c === 3 || c === 4)); // 38
      addRect(coords, 2, 2, 6, 3, 1, (c, r) => (c === 0 || c === 5) && r === 1); // 16
      addRect(coords, 4, 2, 4, 1, 2); // 4
      coords.push({ x: 6, y: 2, z: 3 }, { x: 8, y: 2, z: 3 }); // 2 -> 60
      break;
    default: // 64 tiles - ROAR Reserve Palace
      addRect(coords, 0, 0, 8, 5, 0); // 40
      addRect(coords, 2, 2, 6, 3, 1); // 18
      addRect(coords, 4, 3, 4, 1, 2); // 4
      coords.push({ x: 6, y: 3, z: 3 }, { x: 8, y: 3, z: 3 }); // 2 -> 64
      break;
  }

  // Deduplicate exact same x,y,z just in case
  const seen = new Set<string>();
  const unique = coords.filter((c) => {
    const k = `${c.x},${c.y},${c.z}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (unique.length % 2 !== 0) unique.pop();
  return unique;
}

function isCoordFree(tile: { id: number; x: number; y: number; z: number; removed: boolean }, all: Array<{ id: number; x: number; y: number; z: number; removed: boolean }>): boolean {
  if (tile.removed) return false;
  let blockedLeft = false;
  let blockedRight = false;

  for (const other of all) {
    if (other.removed || other.id === tile.id) continue;
    if (other.z > tile.z && Math.abs(other.x - tile.x) < 1.9 && Math.abs(other.y - tile.y) < 1.9) {
      return false;
    }
    if (other.z === tile.z && Math.abs(other.y - tile.y) < 1.6) {
      if (other.x < tile.x && tile.x - other.x <= 2.05) blockedLeft = true;
      if (other.x > tile.x && other.x - tile.x <= 2.05) blockedRight = true;
    }
  }
  return !(blockedLeft && blockedRight);
}

/**
 * Reverse-peeling guaranteed-solvable board generator.
 * Iteratively picks 2 currently-free slots, assigns them an identical symbol, and removes them.
 */
function generateSolvableBoard(stage: number): MahjongTile[] {
  const spec = getStageSpec(stage);
  const layout = buildStageLayout(spec.layoutId);
  const pairCount = Math.floor(layout.length / 2);
  const pool = SYMBOLS.slice(0, Math.min(SYMBOLS.length, spec.symbolCount));

  // Build shuffled list of pair kinds
  const pairKinds: string[] = [];
  for (let i = 0; i < pairCount; i++) {
    pairKinds.push(pool[i % pool.length].kind);
  }
  for (let i = pairKinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairKinds[i], pairKinds[j]] = [pairKinds[j], pairKinds[i]];
  }

  // Pick which pair indices are golden bonus pairs
  const goldenSet = new Set<number>();
  while (goldenSet.size < Math.min(spec.goldenPairs, pairCount)) {
    goldenSet.add(Math.floor(Math.random() * pairCount));
  }

  // Attempt reverse peel up to 6 times to guarantee a clean solvable deal
  for (let attempt = 0; attempt < 6; attempt++) {
    const working = layout.slice(0, pairCount * 2).map((pos, idx) => ({
      id: idx + 1,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      removed: false,
      kind: '',
      golden: false,
    }));

    let success = true;
    for (let p = 0; p < pairCount; p++) {
      const open = working.filter((t) => isCoordFree(t, working));
      if (open.length < 2) {
        success = false;
        break;
      }
      // Prefer picking from different heights or far apart for better puzzle feel
      const i1 = Math.floor(Math.random() * open.length);
      const t1 = open[i1];
      open.splice(i1, 1);
      const i2 = Math.floor(Math.random() * open.length);
      const t2 = open[i2];

      const kind = pairKinds[p];
      const isGolden = goldenSet.has(p);
      t1.kind = kind;
      t1.golden = isGolden;
      t1.removed = true;
      t2.kind = kind;
      t2.golden = isGolden;
      t2.removed = true;
    }

    if (success) {
      return working.map((t) => ({ ...t, removed: false }));
    }
  }

  // Fallback balanced random deal
  const flat: Array<{ kind: string; golden: boolean }> = [];
  pairKinds.forEach((k, idx) => {
    const g = goldenSet.has(idx);
    flat.push({ kind: k, golden: g }, { kind: k, golden: g });
  });
  for (let i = flat.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [flat[i], flat[j]] = [flat[j], flat[i]];
  }
  return layout.slice(0, pairCount * 2).map((pos, idx) => ({
    id: idx + 1,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    kind: flat[idx].kind,
    golden: flat[idx].golden,
    removed: false,
  }));
}

interface UndoEntry {
  ids: [number, number];
  scoreDelta: number;
  timeDelta: number;
}

export const RoarMahjongGame: React.FC<RoarMahjongGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 320);

  const initialStage = Math.max(1, savedProgress?.current_level || 1);
  const [stage, setStage] = useState<number>(initialStage);
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(initialStage, savedProgress?.max_level || 1));
  const [bestScore, setBestScore] = useState<number>(() => Math.max(0, savedProgress?.best_score || 0));
  const [tiles, setTiles] = useState<MahjongTile[]>(() => generateSolvableBoard(initialStage));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hintIds, setHintIds] = useState<[number, number] | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboPct, setComboPct] = useState(0);
  const [shufflesLeft, setShufflesLeft] = useState(() => getStageSpec(initialStage).shuffles);
  const [hintsLeft, setHintsLeft] = useState(() => getStageSpec(initialStage).hints);
  const [undosLeft, setUndosLeft] = useState(() => getStageSpec(initialStage).undos);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(() => getStageSpec(initialStage).timeLimitSec);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'cleared' | 'timeout'>('ready');
  const [clearStars, setClearStars] = useState<1 | 2 | 3>(3);
  const [clearBonus, setClearBonus] = useState(0);
  const [muted, setMuted] = useState(gameSound.muted);
  const [bgmOn, setBgmOn] = useState(false);
  const [floatingPraise, setFloatingPraise] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);

  const lastMatchTimeRef = useRef<number>(0);
  const stageSpec = useMemo(() => getStageSpec(stage), [stage]);
  const nextStageSpec = useMemo(() => getStageSpec(stage + 1), [stage]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'mahjong') {
        gameSound.stopGameBgm();
      }
    };
  }, []);

  // Countdown timer + combo decay bar
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('timeout');
          gameSound.gameOver();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing' || combo <= 0) {
      setComboPct(0);
      return;
    }
    const iv = window.setInterval(() => {
      const elapsed = Date.now() - lastMatchTimeRef.current;
      const pct = Math.max(0, Math.round(((4800 - elapsed) / 4800) * 100));
      setComboPct(pct);
      if (pct <= 0) setCombo(0);
    }, 100);
    return () => window.clearInterval(iv);
  }, [phase, combo]);

  const freeIds = useMemo(() => {
    const set = new Set<number>();
    for (const tile of tiles) {
      if (isCoordFree(tile, tiles)) set.add(tile.id);
    }
    return set;
  }, [tiles]);

  const availablePairs = useMemo(() => {
    const freeList = tiles.filter((t) => !t.removed && freeIds.has(t.id));
    const pairs: Array<[number, number]> = [];
    for (let i = 0; i < freeList.length; i++) {
      for (let j = i + 1; j < freeList.length; j++) {
        if (freeList[i].kind === freeList[j].kind) {
          pairs.push([freeList[i].id, freeList[j].id]);
        }
      }
    }
    return pairs;
  }, [tiles, freeIds]);

  const totalCount = tiles.length;
  const remainingCount = useMemo(() => tiles.filter((t) => !t.removed).length, [tiles]);
  const clearedCount = totalCount - remainingCount;

  // Dynamic responsive tile bounds so all 12 layouts center cleanly without clipping
  const layoutMetrics = useMemo(() => {
    if (!tiles.length) return { minX: 0, maxX: 12, minY: 0, maxY: 8, spanX: 14, spanY: 10 };
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const t of tiles) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
    }
    return {
      minX,
      maxX,
      minY,
      maxY,
      spanX: Math.max(10, maxX - minX + 2),
      spanY: Math.max(8, maxY - minY + 2),
    };
  }, [tiles]);

  const startStage = useCallback((targetStage: number, keepScore = false) => {
    const spec = getStageSpec(targetStage);
    const nextBoard = generateSolvableBoard(targetStage);
    setStage(targetStage);
    setTiles(nextBoard);
    setSelectedId(null);
    setHintIds(null);
    setUndoStack([]);
    if (!keepScore) setScore(0);
    setCombo(0);
    setComboPct(0);
    setShufflesLeft(spec.shuffles);
    setHintsLeft(spec.hints);
    setUndosLeft(spec.undos);
    setHintsUsed(0);
    setTimeLeft(spec.timeLimitSec);
    setPhase('playing');
    setClaimMessage(null);
    setShowFireworks(false);
    gameSound.mahjongSelect();
  }, []);

  const handleShuffle = useCallback(
    (freeAuto = false) => {
      if (!freeAuto && shufflesLeft <= 0) return;
      const active = tiles.filter((t) => !t.removed);
      const pairs: Array<{ kind: string; golden: boolean }> = active.map((t) => ({ kind: t.kind, golden: t.golden }));
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }
      let kIdx = 0;
      const nextTiles = tiles.map((t) =>
        t.removed ? t : { ...t, kind: pairs[kIdx].kind, golden: pairs[kIdx++].golden }
      );
      setTiles(nextTiles);
      setSelectedId(null);
      setHintIds(null);
      if (!freeAuto) setShufflesLeft((s) => Math.max(0, s - 1));
      gameSound.cubeShuffle();
      setFloatingPraise(
        freeAuto
          ? isVi
            ? 'Tự động xáo mở nước mới!'
            : 'Auto-shuffled open pairs!'
          : isVi
          ? 'Đã xáo lại bàn bài!'
          : 'Board Shuffled!'
      );
      window.setTimeout(() => setFloatingPraise(null), 1300);
    },
    [tiles, shufflesLeft, isVi]
  );

  useEffect(() => {
    if (phase === 'playing' && remainingCount > 0 && availablePairs.length === 0) {
      const timer = window.setTimeout(() => handleShuffle(true), 600);
      return () => window.clearTimeout(timer);
    }
  }, [phase, remainingCount, availablePairs.length, handleShuffle]);

  const handleUndo = () => {
    if (phase !== 'playing' || undosLeft <= 0 || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setTiles((prev) =>
      prev.map((t) => (t.id === last.ids[0] || t.id === last.ids[1] ? { ...t, removed: false } : t))
    );
    setScore((s) => Math.max(0, s - last.scoreDelta));
    if (last.timeDelta > 0) setTimeLeft((t) => Math.max(5, t - last.timeDelta));
    setUndoStack((st) => st.slice(0, -1));
    setUndosLeft((u) => Math.max(0, u - 1));
    setSelectedId(null);
    setCombo(0);
    gameSound.flip();
  };

  const handleTileClick = (tile: MahjongTile) => {
    if (phase === 'cleared' || phase === 'timeout') return;
    if (phase === 'ready') setPhase('playing');
    if (tile.removed) return;
    if (!freeIds.has(tile.id)) {
      gameSound.cubeBlocked();
      return;
    }

    if (selectedId === null) {
      setSelectedId(tile.id);
      setHintIds(null);
      gameSound.mahjongSelect();
      return;
    }

    if (selectedId === tile.id) {
      setSelectedId(null);
      return;
    }

    const first = tiles.find((t) => t.id === selectedId);
    if (!first || first.removed) {
      setSelectedId(tile.id);
      return;
    }

    if (first.kind === tile.kind) {
      const now = Date.now();
      const nextCombo = now - lastMatchTimeRef.current < 4800 ? combo + 1 : 1;
      lastMatchTimeRef.current = now;
      const isGoldenPair = first.golden || tile.golden;
      const baseGain = 40 + nextCombo * 15 + stage * 4;
      const gain = isGoldenPair ? baseGain * 2 : baseGain;
      const timeBonus = isGoldenPair ? 8 : 0;
      const nextScore = score + gain;
      const nextTiles = tiles.map((t) =>
        t.id === first.id || t.id === tile.id ? { ...t, removed: true } : t
      );

      setTiles(nextTiles);
      setSelectedId(null);
      setHintIds(null);
      setCombo(nextCombo);
      setComboPct(100);
      setScore(nextScore);
      setUndoStack((st) => [...st.slice(-5), { ids: [first.id, tile.id], scoreDelta: gain, timeDelta: timeBonus }]);
      if (timeBonus > 0) {
        setTimeLeft((t) => Math.min(stageSpec.timeLimitSec, t + timeBonus));
      }
      gameSound.mahjongMatch(isGoldenPair ? nextCombo + 2 : nextCombo);

      if (isGoldenPair) {
        setFloatingPraise(isVi ? `Cặp Vàng x2 · +${gain}đ & +8s!` : `Golden Pair x2 · +${gain} & +8s!`);
        window.setTimeout(() => setFloatingPraise(null), 1300);
      } else if (nextCombo >= 3) {
        setFloatingPraise(`Combo x${nextCombo} · +${gain}`);
        window.setTimeout(() => setFloatingPraise(null), 1100);
      }

      const left = nextTiles.filter((t) => !t.removed).length;
      if (left === 0) {
        const stageBonus = 120 + stage * 30 + timeLeft * 2;
        const finalScore = nextScore + stageBonus;
        const timeRatio = timeLeft / stageSpec.timeLimitSec;
        const stars: 1 | 2 | 3 = timeRatio >= 0.45 && hintsUsed <= 1 ? 3 : timeRatio >= 0.2 ? 2 : 1;
        setClearBonus(stageBonus);
        setClearStars(stars);
        setScore(finalScore);
        setPhase('cleared');
        setShowFireworks(true);
        gameSound.victoryFanfare();
        const nextMax = Math.max(maxStage, stage + 1);
        const nextBest = Math.max(bestScore, finalScore);
        setMaxStage(nextMax);
        setBestScore(nextBest);
        onSaveProgress?.({
          currentLevel: stage + 1,
          maxLevel: nextMax,
          bestScore: nextBest,
        });
      } else if (nextScore > bestScore) {
        setBestScore(nextScore);
        onSaveProgress?.({
          currentLevel: stage,
          maxLevel: maxStage,
          bestScore: nextScore,
        });
      }
    } else {
      setSelectedId(tile.id);
      setCombo(0);
      gameSound.mahjongSelect();
    }
  };

  const handleHint = () => {
    if (phase !== 'playing' || hintsLeft <= 0 || availablePairs.length === 0) return;
    setHintIds(availablePairs[0]);
    setHintsLeft((h) => Math.max(0, h - 1));
    setHintsUsed((u) => u + 1);
    gameSound.hintChime();
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimMessage(null);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScore));
      if (res?.won) {
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else if (res?.error) {
        setClaimMessage(res.error);
      }
    } catch (e: any) {
      setClaimMessage(e?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoSpin = () => {
    const activeRewards = rewards.filter((r) => r.active);
    if (!activeRewards.length) return;
    const pick = activeRewards[Math.floor(Math.random() * activeRewards.length)];
    gameSound.victoryFanfare();
    onDemoResult(pick);
  };

  const symbolMap = useMemo(() => {
    const map: Record<string, TileSymbol> = {};
    for (const s of SYMBOLS) map[s.kind] = s;
    return map;
  }, []);

  const sortedTiles = useMemo(
    () => [...tiles].sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x),
    [tiles]
  );

  const formatClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const tier = getDifficultyTier(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0C2B1D] via-[#123826] to-[#091E14] text-[#F8F5EF] border border-[#C6A667]/30 shadow-lg">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-black/30 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[#FDE68A]">
            <Trophy className="w-4 h-4" />
            <span className="font-mono tabular-nums">{score.toLocaleString()}</span>
            <span className="text-white/50 font-normal">/ {minScore}</span>
          </div>
          <div className={`flex items-center gap-1 font-mono font-bold tabular-nums ${timeLeft <= 25 ? 'text-rose-400 animate-pulse' : 'text-emerald-200'}`}>
            <Clock className="w-3.5 h-3.5" />
            <span>{formatClock(timeLeft)}</span>
          </div>
          {combo >= 2 && (
            <div className="flex items-center gap-1.5 text-amber-300 font-extrabold">
              <Flame className="w-3.5 h-3.5" />
              <span className="tabular-nums">x{combo}</span>
              <div className="w-10 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-amber-400 transition-all duration-100" style={{ width: `${comboPct}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {score >= minScore && phase === 'playing' && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaimReward(remainingFreeToday <= 0)}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#071E14] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isVi ? 'Nhận quà' : 'Claim'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const active = gameSound.toggleGameBgm('mahjong');
              setBgmOn(active);
              setMuted(gameSound.muted);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer transition ${
              bgmOn
                ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]'
                : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{bgmOn ? (isVi ? 'Nhạc Thiền' : 'Zen BGM') : (isVi ? 'Nhạc Thiền' : 'Zen BGM')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(!muted);
              if (!muted) {
                gameSound.stopGameBgm();
                setBgmOn(false);
              }
            }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="w-8 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="px-4 pt-2.5">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={clearedCount}
          progressTarget={totalCount}
          unitLabel={isVi ? 'quân' : 'tiles'}
          challengeNote={`${isVi ? stageSpec.nameVi : stageSpec.nameEn} · ${stageSpec.symbolCount} ${isVi ? 'mẫu' : 'types'}`}
          isVi={isVi}
          onSelectStage={(s) => startStage(s, false)}
        />
      </div>

      {/* Board Surface */}
      <div className="relative px-3 pb-4 pt-1 flex flex-col items-center justify-center select-none">
        {floatingPraise && (
          <div className="pointer-events-none absolute top-2 z-30 px-3.5 py-1 rounded-lg bg-[#C6A667] text-[#111111] font-extrabold text-xs shadow-lg">
            {floatingPraise}
          </div>
        )}

        {/* Stacked 3D Bamboo Mahjong Table */}
        <div className="relative w-full max-w-[500px] h-[350px] sm:h-[385px] rounded-2xl bg-[#082115] border border-[#C6A667]/30 shadow-inner overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(253,230,138,0.10),transparent_48%),radial-gradient(circle_at_80%_85%,rgba(52,211,153,0.10),transparent_48%)]" />

          {sortedTiles.map((tile) => {
            if (tile.removed) return null;
            const sym = symbolMap[tile.kind] || SYMBOLS[0];
            const free = freeIds.has(tile.id);
            const selected = selectedId === tile.id;
            const hinted = hintIds && (hintIds[0] === tile.id || hintIds[1] === tile.id);

            const tileW = Math.min(13.2, 86 / (layoutMetrics.spanX / 2));
            const tileH = Math.min(18.5, 84 / (layoutMetrics.spanY / 2));
            const usedW = (layoutMetrics.spanX / 2) * tileW;
            const usedH = (layoutMetrics.spanY / 2) * tileH;
            const padLeft = (100 - usedW) / 2;
            const padTop = (100 - usedH) / 2 + 2;

            const leftPct = padLeft + ((tile.x - layoutMetrics.minX) / 2) * tileW - tile.z * 0.75;
            const topPct = padTop + ((tile.y - layoutMetrics.minY) / 2) * tileH - tile.z * 1.35;

            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => handleTileClick(tile)}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${tileW * 0.96}%`,
                  height: `${tileH * 0.94}%`,
                  zIndex: 10 + tile.z * 15 + Math.round(tile.y),
                  backgroundColor: tile.golden ? '#FEF08A' : sym.bg,
                  boxShadow: selected
                    ? '0 0 0 2.5px #FACC15, 0 8px 18px rgba(0,0,0,0.5)'
                    : hinted
                    ? '0 0 0 2.5px #34D399, 0 8px 16px rgba(16,185,129,0.5)'
                    : tile.golden
                    ? '3px 4px 0px #92400E, 0 0 12px rgba(250,204,21,0.4)'
                    : '3px 4px 0px #064E3B, 5px 7px 10px rgba(0,0,0,0.42)',
                }}
                className={`absolute rounded-lg border-2 flex flex-col items-center justify-center transition-all duration-150 cursor-pointer ${
                  selected
                    ? 'border-amber-400 -translate-y-1.5 scale-105'
                    : hinted
                    ? 'border-emerald-400 -translate-y-1 animate-pulse'
                    : tile.golden
                    ? 'border-amber-500 hover:-translate-y-1'
                    : free
                    ? 'border-[#D6C7A3] hover:-translate-y-1 hover:brightness-105'
                    : 'border-[#64748B]/45 brightness-[0.64] cursor-not-allowed'
                }`}
              >
                <span className="text-[7px] sm:text-[8px] font-extrabold tracking-wider opacity-70 leading-none" style={{ color: sym.accent }}>
                  {tile.golden ? 'x2★' : sym.suit}
                </span>
                <span className="text-base sm:text-xl leading-none my-0.5">{sym.emoji}</span>
                <span className="text-[7px] sm:text-[8px] font-bold leading-none truncate max-w-[92%]" style={{ color: sym.accent }}>
                  {isVi ? sym.labelVi : sym.labelEn}
                </span>
              </button>
            );
          })}

          {phase === 'ready' && (
            <div className="absolute inset-0 z-40 bg-[#081C13]/86 backdrop-blur-[3px] flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#FDE68A]" />
              <div className="text-xs font-bold text-emerald-300">
                {isVi ? `Màn ${stage} · ${stageSpec.nameVi} (${tier.labelVi})` : `Stage ${stage} · ${stageSpec.nameEn} (${tier.labelEn})`}
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FDE68A]">
                {isVi ? 'ROAR Mạt Chược Chill · 12+ Màn Thử Thách' : 'ROAR Chill Mahjong · 12+ Stages'}
              </h3>
              <p className="text-xs sm:text-sm text-white/80 max-w-sm leading-relaxed">
                {isVi
                  ? 'Ghép đôi các quân cà phê đang mở (không bị đè & thoáng ít nhất 1 cạnh trái/phải). Ghép Quân Vàng x2 nhận điểm gấp đôi và +8 giây!'
                  : 'Match pairs of free open coffee tiles. Match Golden x2 tiles for double points and +8 seconds!'}
              </p>
              <button
                type="button"
                onClick={() => startStage(stage, false)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] font-extrabold text-sm shadow-lg cursor-pointer transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isVi ? `Vào Màn ${stage}` : `Play Stage ${stage}`}</span>
              </button>
            </div>
          )}

          {phase === 'timeout' && (
            <div className="absolute inset-0 z-40 bg-[#081C13]/92 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Clock className="w-9 h-9 text-rose-400" />
              <h3 className="font-serif text-2xl font-bold text-[#FDE68A]">
                {isVi ? `Hết giờ ở Màn ${stage}!` : `Time Up on Stage ${stage}!`}
              </h3>
              <p className="text-sm text-white/80">
                {isVi
                  ? `Còn lại ${remainingCount} quân · Điểm đạt: ${score.toLocaleString()}`
                  : `${remainingCount} tiles left · Score: ${score.toLocaleString()}`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startStage(stage, false)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] text-xs font-extrabold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thử lại màn này' : 'Retry Stage'}</span>
                </button>
                {score >= minScore && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 text-[#071E14] text-xs font-extrabold cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Nhận quà thật' : 'Claim Reward'}</span>
                  </button>
                )}
              </div>
              {claimMessage && <p className="text-xs text-amber-300">{claimMessage}</p>}
            </div>
          )}

          {phase === 'cleared' && (
            <StageClearModal
              stage={stage}
              score={score}
              stars={clearStars}
              bonusText={`+${clearBonus.toLocaleString()}đ`}
              nextPreview={`${isVi ? nextStageSpec.nameVi : nextStageSpec.nameEn} (${nextStageSpec.symbolCount} ${isVi ? 'mẫu' : 'types'})`}
              isVi={isVi}
              onNextStage={() => startStage(stage + 1, true)}
              onReplayStage={() => startStage(stage, false)}
            />
          )}
        </div>

        {/* Bottom Booster & Reward Bar */}
        <div className="mt-3 w-full max-w-[500px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={phase !== 'playing' || undosLeft <= 0 || undoStack.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5 text-sky-300" />
              <span>{isVi ? `Hoàn tác (${undosLeft})` : `Undo (${undosLeft})`}</span>
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={phase !== 'playing' || hintsLeft <= 0 || availablePairs.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#FDE68A]" />
              <span>{isVi ? `Gợi ý (${hintsLeft})` : `Hint (${hintsLeft})`}</span>
            </button>
            <button
              type="button"
              onClick={() => handleShuffle(false)}
              disabled={phase !== 'playing' || shufflesLeft <= 0 || remainingCount <= 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-emerald-300" />
              <span>{isVi ? `Xáo (${shufflesLeft})` : `Shuffle (${shufflesLeft})`}</span>
            </button>
            <button
              type="button"
              onClick={() => startStage(stage, false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
              aria-label={isVi ? 'Chơi lại' : 'Reset'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-white/75 tabular-nums">
            <span>{isVi ? `Mở: ${availablePairs.length} cặp` : `Open: ${availablePairs.length}`}</span>
            {score >= minScore && (
              <button
                type="button"
                onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                disabled={claiming}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 text-[#071E14] font-extrabold cursor-pointer"
              >
                {isSignedIn ? (isVi ? 'Đổi quà thật' : 'Claim') : isVi ? 'Đăng nhập' : 'Sign in'}
              </button>
            )}
            <button
              type="button"
              onClick={handleDemoSpin}
              className="px-2 py-1 rounded-lg border border-white/20 text-white/80 hover:bg-white/10 cursor-pointer"
            >
              {isVi ? 'Quà Demo' : 'Demo'}
            </button>
          </div>
        </div>
        {claimMessage && <p className="mt-1.5 text-xs text-amber-300">{claimMessage}</p>}
        {isSignedIn && (
          <div className="mt-1 w-full max-w-[500px] text-right text-[10px] text-white/50 tabular-nums">
            {isVi ? `Kỷ lục: ${bestScore.toLocaleString()}đ · Điểm ROAR: ${userPoints.toLocaleString()}` : `Best: ${bestScore.toLocaleString()} · ROAR pts: ${userPoints.toLocaleString()}`}
          </div>
        )}
      </div>
    </div>
  );
};
