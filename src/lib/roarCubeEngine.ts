// ROAR Cube 3D Enterprise Puzzle Engine — 240+ Solvable Levels, 8 3D Shapes & 6 Block Mechanics

export type CubeDir = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

export type CubeBlockType =
  | 'normal'
  | 'blocker'     // Chắn Đỏ: blocks other blocks until unlocked/adjacent clear or magic wand
  | 'redirector'  // Chuyển Hướng: rotates direction 90deg once tapped or guides outgoing ray
  | 'portal'      // Cổng Dịch Chuyển: paired portal (portalPair: 1 | 2) that teleports out cleanly
  | 'gold_rail'   // Thanh Ray Vàng: sweeps across full edge/face piercing 1 obstacle
  | 'ice';        // Băng / Khóa: hp = 2 (1st tap cracks ice, 2nd tap launches)

export type CubeShapeId =
  | 'cube'
  | 'pyramid'
  | 'cross'
  | 'arch'
  | 'tower'
  | 'diamond'
  | 'heart'
  | 'coffee_cup';

export type CubeGameMode = 'endless' | 'speedrun' | 'zen' | 'daily' | 'pvp' | 'studio';

export interface RoarCubeBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  dir: CubeDir;
  type: CubeBlockType;
  hp: number; // 2 for ice, 1 for others
  portalPair?: number; // 1 or 2 for paired portals
  paletteIndex: number; // 0..3 subtle ROAR frosted glass tint
}

export interface RoarCubeLevelSpec {
  level: number;
  shape: CubeShapeId;
  shapeLabelVi: string;
  shapeLabelEn: string;
  titleVi: string;
  titleEn: string;
  parMoves: number;
  rewardBeans: number;
  blocks: RoarCubeBlock[];
  mechanics: CubeBlockType[];
}

export interface CubeSkinSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  costBeans: number;
  colors: [string, string, string, string];
  arrowColor: string;
  bgDark: string;
  bgLight: string;
}

export const CUBE_SKINS: CubeSkinSpec[] = [
  {
    id: 'roar_frosted',
    nameVi: 'Kính Mờ ROAR Nguyên Bản',
    nameEn: 'ROAR Frosted Emerald',
    costBeans: 0,
    colors: ['#D6EFE1', '#E8DEC7', '#C3E3D2', '#F2E7CF'],
    arrowColor: '#004A26',
    bgDark: '#0A1611',
    bgLight: '#EFEAE0',
  },
  {
    id: 'golden_crema',
    nameVi: 'Crema Hoàng Kim',
    nameEn: 'Golden Crema Glass',
    costBeans: 350,
    colors: ['#F5E4BE', '#E5C687', '#F9EED4', '#D9B166'],
    arrowColor: '#3B250A',
    bgDark: '#16110A',
    bgLight: '#F4EDE1',
  },
  {
    id: 'obsidian_roast',
    nameVi: 'Hắc Diện Rang Mộc',
    nameEn: 'Obsidian Dark Roast',
    costBeans: 600,
    colors: ['#32443C', '#41574D', '#2A3933', '#52685D'],
    arrowColor: '#F3D792',
    bgDark: '#070C0A',
    bgLight: '#E3E7E4',
  },
  {
    id: 'highland_mist',
    nameVi: 'Sương Mù Cầu Đất',
    nameEn: 'Cau Dat Highland Mist',
    costBeans: 850,
    colors: ['#D8EEF0', '#C4E4E8', '#E2F3EE', '#CBE8DF'],
    arrowColor: '#0B4954',
    bgDark: '#091418',
    bgLight: '#E9F2F3',
  },
];

export const CUBE_SHAPES_META: Record<CubeShapeId, { vi: string; en: string }> = {
  cube: { vi: 'Khối Lập Phương', en: 'Classic Cube' },
  pyramid: { vi: 'Kim Tự Tháp Cao Nguyên', en: 'Highland Pyramid' },
  cross: { vi: 'Thập Tự 3D', en: '3D Cross' },
  arch: { vi: 'Cổng Khải Hoàn', en: 'Grand Arch' },
  tower: { vi: 'Tháp Rang Xay', en: 'Roaster Tower' },
  diamond: { vi: 'Kim Cương Bazan', en: 'Basalt Diamond' },
  heart: { vi: 'Trái Tim Cà Phê', en: 'Coffee Heart' },
  coffee_cup: { vi: 'Tách Cà Phê ROAR', en: 'ROAR Coffee Cup' },
};

export const ALL_SHAPE_IDS: CubeShapeId[] = [
  'cube',
  'pyramid',
  'cross',
  'arch',
  'tower',
  'diamond',
  'heart',
  'coffee_cup',
];

export const DIR_VECTORS: Record<CubeDir, [number, number, number]> = {
  '+x': [1, 0, 0],
  '-x': [-1, 0, 0],
  '+y': [0, 1, 0],
  '-y': [0, -1, 0],
  '+z': [0, 0, 1],
  '-z': [0, 0, -1],
};

const ALL_DIRS: CubeDir[] = ['+x', '-x', '+y', '-y', '+z', '-z'];

export function rotateDir90(dir: CubeDir): CubeDir {
  const cycle: Record<CubeDir, CubeDir> = {
    '+x': '+z',
    '+z': '-x',
    '-x': '-z',
    '-z': '+y',
    '+y': '-y',
    '-y': '+x',
  };
  return cycle[dir];
}

function seededRandom(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function coordKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

function buildShapeCoords(shape: CubeShapeId, tier: number): Array<[number, number, number]> {
  const coords: Array<[number, number, number]> = [];
  const add = (x: number, y: number, z: number) => coords.push([x, y, z]);

  if (shape === 'cube') {
    const dim = tier <= 1 ? 2 : tier <= 4 ? 3 : 4;
    const min = -Math.floor((dim - 1) / 2);
    for (let x = 0; x < dim; x++) {
      for (let y = 0; y < dim; y++) {
        for (let z = 0; z < dim; z++) {
          // Hollow out very deep center on 4x4x4 for snappy pacing (~48 blocks)
          if (dim === 4 && x > 0 && x < 3 && y > 0 && y < 3 && z > 0 && z < 3) continue;
          add(min + x, min + y, min + z);
        }
      }
    }
    return coords;
  }

  if (shape === 'pyramid') {
    const base = tier <= 2 ? 3 : 4;
    for (let y = 0; y < base; y++) {
      const span = base - y;
      const offset = -Math.floor((span - 1) / 2);
      for (let x = 0; x < span; x++) {
        for (let z = 0; z < span; z++) {
          add(offset + x, y - 1, offset + z);
        }
      }
    }
    return coords;
  }

  if (shape === 'cross') {
    const arm = tier <= 2 ? 1 : 2;
    for (let i = -arm; i <= arm; i++) {
      add(i, 0, 0);
      if (i !== 0) add(0, i, 0);
      if (i !== 0) add(0, 0, i);
    }
    // thicken core
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        if (x !== 0 && z !== 0) add(x, 0, z);
      }
    }
    return coords;
  }

  if (shape === 'arch') {
    const height = tier <= 2 ? 3 : 4;
    for (let z = -1; z <= 0; z++) {
      for (let y = -1; y < -1 + height; y++) {
        add(-1, y, z);
        add(1, y, z);
      }
      add(0, -1 + height - 1, z);
      if (height >= 4) add(0, -1 + height - 2, z);
    }
    return coords;
  }

  if (shape === 'tower') {
    const h = tier <= 2 ? 4 : 5;
    for (let y = 0; y < h; y++) {
      const w = y === 0 || y === h - 1 ? 3 : 2;
      const off = -Math.floor((w - 1) / 2);
      for (let x = 0; x < w; x++) {
        for (let z = 0; z < w; z++) {
          add(off + x, y - Math.floor(h / 2), off + z);
        }
      }
    }
    return coords;
  }

  if (shape === 'diamond') {
    const r = tier <= 2 ? 2 : 2;
    for (let x = -r; x <= r; x++) {
      for (let y = -r; y <= r; y++) {
        for (let z = -r; z <= r; z++) {
          const d = Math.abs(x) + Math.abs(y) + Math.abs(z);
          if (d <= r && !(d === 0 && tier >= 3)) {
            add(x, y, z);
          }
        }
      }
    }
    return coords;
  }

  if (shape === 'heart') {
    const pattern = [
      [-1, 2], [1, 2],
      [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1],
      [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
      [-1, -1], [0, -1], [1, -1],
      [0, -2],
    ];
    const depth = tier <= 2 ? [0] : [-1, 0];
    for (const z of depth) {
      for (const [x, y] of pattern) {
        add(x, y, z);
      }
    }
    return coords;
  }

  // coffee_cup
  for (let y = -1; y <= 1; y++) {
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        if (y === 1 && x === 0 && z === 0) continue; // open cup rim
        add(x, y, z);
      }
    }
  }
  // Cup handle on +x side
  add(2, 1, 0);
  add(2, 0, 0);
  add(2, -1, 0);
  return coords;
}

export function checkBlockRay(
  block: RoarCubeBlock,
  allBlocks: RoarCubeBlock[]
): {
  canClear: boolean;
  hitBlock: RoarCubeBlock | null;
  pierceGoldRail: boolean;
  portalExitBlock: RoarCubeBlock | null;
  requiresCrack: boolean;
} {
  // Ice block requires cracking first
  if (block.type === 'ice' && block.hp > 1) {
    return { canClear: false, hitBlock: null, pierceGoldRail: false, portalExitBlock: null, requiresCrack: true };
  }

  const byCoord = new Map<string, RoarCubeBlock>();
  for (const b of allBlocks) {
    byCoord.set(coordKey(b.x, b.y, b.z), b);
  }

  const [dx, dy, dz] = DIR_VECTORS[block.dir];

  // Portal block: if paired portal exists and has a clear exit in its own direction, warps out!
  if (block.type === 'portal' && block.portalPair) {
    const partner = allBlocks.find(
      (b) => b.id !== block.id && b.type === 'portal' && b.portalPair === block.portalPair
    );
    if (partner) {
      const [pdx, pdy, pdz] = DIR_VECTORS[partner.dir];
      let blockedPartner = false;
      for (let step = 1; step <= 8; step++) {
        const hit = byCoord.get(coordKey(partner.x + pdx * step, partner.y + pdy * step, partner.z + pdz * step));
        if (hit && hit.id !== block.id) {
          blockedPartner = true;
          break;
        }
      }
      if (!blockedPartner) {
        return { canClear: true, hitBlock: null, pierceGoldRail: false, portalExitBlock: partner, requiresCrack: false };
      }
    }
  }

  // Gold Rail block: can pierce through 1 normal/blocker obstacle along its full rail edge/face
  if (block.type === 'gold_rail') {
    let obstacles = 0;
    let firstHit: RoarCubeBlock | null = null;
    for (let step = 1; step <= 8; step++) {
      const hit = byCoord.get(coordKey(block.x + dx * step, block.y + dy * step, block.z + dz * step));
      if (hit) {
        obstacles++;
        if (!firstHit) firstHit = hit;
      }
    }
    if (obstacles <= 1) {
      return { canClear: true, hitBlock: null, pierceGoldRail: obstacles === 1, portalExitBlock: null, requiresCrack: false };
    }
    return { canClear: false, hitBlock: firstHit, pierceGoldRail: false, portalExitBlock: null, requiresCrack: false };
  }

  // Standard raycast
  for (let step = 1; step <= 8; step++) {
    const hit = byCoord.get(coordKey(block.x + dx * step, block.y + dy * step, block.z + dz * step));
    if (hit) {
      return { canClear: false, hitBlock: hit, pierceGoldRail: false, portalExitBlock: null, requiresCrack: false };
    }
  }

  return { canClear: true, hitBlock: null, pierceGoldRail: false, portalExitBlock: null, requiresCrack: false };
}

export function findClearableBlock(blocks: RoarCubeBlock[]): RoarCubeBlock | null {
  for (const b of blocks) {
    const res = checkBlockRay(b, blocks);
    if (res.canClear) return b;
  }
  // If only ice blocks are on the outer shell, suggest cracking an ice block whose ray is clear
  for (const b of blocks) {
    if (b.type === 'ice' && b.hp > 1) {
      const res = checkBlockRay({ ...b, hp: 1 }, blocks);
      if (res.canClear) return b;
    }
  }
  // Or suggest a redirector that can rotate into a clear ray
  for (const b of blocks) {
    if (b.type === 'redirector') {
      const nextDir = rotateDir90(b.dir);
      const res = checkBlockRay({ ...b, dir: nextDir }, blocks);
      if (res.canClear) return b;
    }
  }
  return null;
}

/**
 * Guarantees solvability by iteratively peeling from outside in and assigning outward-clear directions
 * in reverse peel order (so every block is guaranteed to have a valid clearing sequence).
 */
function assignSolvableDirections(
  coords: Array<[number, number, number]>,
  rand: () => number
): Array<{ x: number; y: number; z: number; dir: CubeDir }> {
  const remaining = new Map<string, [number, number, number]>();
  for (const [x, y, z] of coords) {
    remaining.set(coordKey(x, y, z), [x, y, z]);
  }

  const assigned: Array<{ x: number; y: number; z: number; dir: CubeDir }> = [];
  let safety = 0;

  while (remaining.size > 0 && safety < 2000) {
    safety++;
    const candidates: Array<{ key: string; coord: [number, number, number]; dirs: CubeDir[] }> = [];

    for (const [key, [x, y, z]] of remaining.entries()) {
      const freeDirs: CubeDir[] = [];
      for (const dir of ALL_DIRS) {
        const [dx, dy, dz] = DIR_VECTORS[dir];
        let blocked = false;
        for (let step = 1; step <= 8; step++) {
          if (remaining.has(coordKey(x + dx * step, y + dy * step, z + dz * step))) {
            blocked = true;
            break;
          }
        }
        if (!blocked) freeDirs.push(dir);
      }
      if (freeDirs.length > 0) {
        candidates.push({ key, coord: [x, y, z], dirs: freeDirs });
      }
    }

    if (candidates.length === 0) {
      // Fallback: pick outermost block by Manhattan norm and give outward dir
      let bestKey = '';
      let bestCoord: [number, number, number] = [0, 0, 0];
      let bestNorm = -1;
      for (const [k, c] of remaining.entries()) {
        const n = Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2]);
        if (n > bestNorm) {
          bestNorm = n;
          bestKey = k;
          bestCoord = c;
        }
      }
      const dir: CubeDir =
        Math.abs(bestCoord[0]) >= Math.abs(bestCoord[1]) && Math.abs(bestCoord[0]) >= Math.abs(bestCoord[2])
          ? bestCoord[0] >= 0 ? '+x' : '-x'
          : Math.abs(bestCoord[1]) >= Math.abs(bestCoord[2])
          ? bestCoord[1] >= 0 ? '+y' : '-y'
          : bestCoord[2] >= 0 ? '+z' : '-z';
      assigned.push({ x: bestCoord[0], y: bestCoord[1], z: bestCoord[2], dir });
      remaining.delete(bestKey);
      continue;
    }

    const pick = candidates[Math.floor(rand() * candidates.length)];
    const chosenDir = pick.dirs[Math.floor(rand() * pick.dirs.length)];
    assigned.push({ x: pick.coord[0], y: pick.coord[1], z: pick.coord[2], dir: chosenDir });
    remaining.delete(pick.key);
  }

  return assigned;
}

export function shuffleSolvableBlocks(blocks: RoarCubeBlock[], seed = Date.now()): RoarCubeBlock[] {
  const rand = seededRandom(seed);
  const coords = blocks.map((b) => [b.x, b.y, b.z] as [number, number, number]);
  const dirs = assignSolvableDirections(coords, rand);
  const dirMap = new Map<string, CubeDir>();
  for (const d of dirs) {
    dirMap.set(coordKey(d.x, d.y, d.z), d.dir);
  }
  return blocks.map((b) => ({
    ...b,
    dir: dirMap.get(coordKey(b.x, b.y, b.z)) || b.dir,
  }));
}

export function generateRoarCubeLevel(levelNum: number, customSeed?: number): RoarCubeLevelSpec {
  const safeLevel = Math.max(1, Math.min(240, Math.floor(levelNum)));
  const shape = ALL_SHAPE_IDS[(safeLevel - 1) % ALL_SHAPE_IDS.length];
  const tier = Math.min(5, Math.floor((safeLevel - 1) / 8) + 1);
  const seed = customSeed ?? safeLevel * 7919 + 202607;
  const rand = seededRandom(seed);

  const coords = buildShapeCoords(shape, tier);
  const solved = assignSolvableDirections(coords, rand);

  const mechanicsSet = new Set<CubeBlockType>(['normal']);
  const blocks: RoarCubeBlock[] = solved.map((item, idx) => ({
    id: `b-${safeLevel}-${idx}`,
    x: item.x,
    y: item.y,
    z: item.z,
    dir: item.dir,
    type: 'normal',
    hp: 1,
    paletteIndex: (Math.abs(item.x) + Math.abs(item.y) + Math.abs(item.z) + idx) % 4,
  }));

  // Introduce rich special mechanics progressively across 240 levels
  if (safeLevel >= 2 && blocks.length >= 8) {
    // Ice / Lock blocks
    const iceCount = Math.min(4, 1 + Math.floor(safeLevel / 6));
    for (let i = 0; i < iceCount; i++) {
      const idx = Math.floor(rand() * blocks.length);
      if (blocks[idx].type === 'normal') {
        blocks[idx].type = 'ice';
        blocks[idx].hp = 2;
        mechanicsSet.add('ice');
      }
    }
  }

  if (safeLevel >= 3 && blocks.length >= 10) {
    // Gold Rail (Thanh Ray Vàng)
    const railCount = Math.min(3, 1 + Math.floor(safeLevel / 10));
    for (let i = 0; i < railCount; i++) {
      const idx = Math.floor(rand() * blocks.length);
      if (blocks[idx].type === 'normal') {
        blocks[idx].type = 'gold_rail';
        mechanicsSet.add('gold_rail');
      }
    }
  }

  if (safeLevel >= 4 && blocks.length >= 12) {
    // Red Blocker (Chắn Đỏ) — placed on peel-early outer blocks so puzzle remains 100% solvable
    const blockerCount = Math.min(3, 1 + Math.floor(safeLevel / 12));
    for (let i = 0; i < blockerCount; i++) {
      const idx = Math.min(blocks.length - 1, Math.floor(rand() * Math.min(6, blocks.length)));
      if (blocks[idx].type === 'normal') {
        blocks[idx].type = 'blocker';
        mechanicsSet.add('blocker');
      }
    }
  }

  if (safeLevel >= 5 && blocks.length >= 12) {
    // Redirector (Chuyển Hướng)
    const redirCount = Math.min(2, 1 + Math.floor(safeLevel / 18));
    for (let i = 0; i < redirCount; i++) {
      const idx = Math.floor(rand() * blocks.length);
      if (blocks[idx].type === 'normal') {
        blocks[idx].type = 'redirector';
        mechanicsSet.add('redirector');
      }
    }
  }

  if (safeLevel >= 6 && blocks.length >= 14) {
    // Portal pair (Cổng Dịch Chuyển)
    const freeIndices = blocks.map((b, i) => (b.type === 'normal' ? i : -1)).filter((i) => i >= 0);
    if (freeIndices.length >= 2) {
      const iA = freeIndices[0];
      const iB = freeIndices[freeIndices.length - 1];
      blocks[iA].type = 'portal';
      blocks[iA].portalPair = 1;
      blocks[iB].type = 'portal';
      blocks[iB].portalPair = 1;
      mechanicsSet.add('portal');
    }
  }

  const shapeMeta = CUBE_SHAPES_META[shape];
  const rewardBeans = 30 + Math.min(120, safeLevel * 3);

  return {
    level: safeLevel,
    shape,
    shapeLabelVi: shapeMeta.vi,
    shapeLabelEn: shapeMeta.en,
    titleVi: `Màn ${safeLevel} · ${shapeMeta.vi}`,
    titleEn: `Level ${safeLevel} · ${shapeMeta.en}`,
    parMoves: Math.ceil(blocks.length * 1.45) + 4,
    rewardBeans,
    blocks,
    mechanics: Array.from(mechanicsSet),
  };
}

export function getDailyCubeLevel(): RoarCubeLevelSpec {
  const today = getTodayDateKey();
  let hash = 2166136261;
  for (let i = 0; i < today.length; i++) {
    hash ^= today.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const pseudoLevel = 12 + (Math.abs(hash) % 48);
  const spec = generateRoarCubeLevel(pseudoLevel, Math.abs(hash));
  return {
    ...spec,
    titleVi: `Khối Ngày ${today} · ${spec.shapeLabelVi}`,
    titleEn: `Daily Cube ${today} · ${spec.shapeLabelEn}`,
    rewardBeans: 120,
  };
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes ISO 8601 week key YYYY-Www (Monday -> Sunday 23:59)
 */
export function getIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Returns remaining days/hours/minutes/seconds until Sunday 23:59:59 local time
 */
export function getCountdownToSundayReset(now = new Date()): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const target = new Date(now);
  const day = target.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const daysUntilSunday = day === 0 ? 0 : 7 - day;
  target.setDate(target.getDate() + daysUntilSunday);
  target.setHours(23, 59, 59, 999);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    days,
    hours,
    minutes,
    seconds,
    formatted: `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
  };
}

// ---------- Retention Tables (7-Day Check-In, Milestones, Lucky Wheel, Season Pass, Vouchers) ----------

export interface CheckinReward {
  day: number;
  beans: number;
  wands?: number;
  hints?: number;
  labelVi: string;
  labelEn: string;
}

export const CHECKIN_7DAY_REWARDS: CheckinReward[] = [
  { day: 1, beans: 40, labelVi: '+40 Xu', labelEn: '+40 Beans' },
  { day: 2, beans: 60, hints: 1, labelVi: '+60 Xu · 1 Gợi ý', labelEn: '+60 Beans · 1 Hint' },
  { day: 3, beans: 90, labelVi: '+90 Xu', labelEn: '+90 Beans' },
  { day: 4, beans: 120, wands: 1, labelVi: '+120 Xu · 1 Đũa phép', labelEn: '+120 Beans · 1 Wand' },
  { day: 5, beans: 150, labelVi: '+150 Xu', labelEn: '+150 Beans' },
  { day: 6, beans: 200, hints: 2, labelVi: '+200 Xu · 2 Gợi ý', labelEn: '+200 Beans · 2 Hints' },
  { day: 7, beans: 350, wands: 2, labelVi: '+350 Xu · 2 Đũa phép', labelEn: '+350 Beans · 2 Wands' },
];

export const DAILY_MILESTONES = [
  { clears: 1, beans: 50, labelVi: 'Thắng 1 màn hôm nay', labelEn: 'Clear 1 level today' },
  { clears: 3, beans: 120, wands: 1, labelVi: 'Thắng 3 màn hôm nay', labelEn: 'Clear 3 levels today' },
  { clears: 5, beans: 250, wands: 1, labelVi: 'Thắng 5 màn hôm nay', labelEn: 'Clear 5 levels today' },
];

export interface WheelSlice {
  id: string;
  labelVi: string;
  labelEn: string;
  beans: number;
  wands?: number;
  hints?: number;
  color: string;
}

export const LUCKY_WHEEL_SLICES: WheelSlice[] = [
  { id: 'w1', labelVi: '+50 Xu', labelEn: '+50 Beans', beans: 50, color: '#00552B' },
  { id: 'w2', labelVi: '+1 Đũa phép', labelEn: '+1 Magic Wand', beans: 20, wands: 1, color: '#B48E43' },
  { id: 'w3', labelVi: '+100 Xu', labelEn: '+100 Beans', beans: 100, color: '#0B3D24' },
  { id: 'w4', labelVi: '+2 Gợi ý', labelEn: '+2 Hints', beans: 30, hints: 2, color: '#7A5C22' },
  { id: 'w5', labelVi: '+180 Xu', labelEn: '+180 Beans', beans: 180, color: '#064E3B' },
  { id: 'w6', labelVi: 'JACKPOT +300 Xu', labelEn: 'JACKPOT +300', beans: 300, wands: 1, color: '#C6A667' },
];

export const SEASON_PASS_TIERS = [
  { tier: 1, starsNeeded: 3, beans: 80, labelVi: 'Hộp Khởi Đầu · +80 Xu', labelEn: 'Starter Chest · +80 Beans' },
  { tier: 2, starsNeeded: 8, beans: 140, wands: 1, labelVi: 'Hương Cao Nguyên · +140 Xu & 1 Đũa', labelEn: 'Highland Tier · +140 Beans & 1 Wand' },
  { tier: 3, starsNeeded: 15, beans: 220, hints: 3, labelVi: 'Bậc Thầy Rang · +220 Xu & 3 Gợi ý', labelEn: 'Roast Master · +220 Beans & 3 Hints' },
  { tier: 4, starsNeeded: 25, beans: 380, wands: 2, labelVi: 'Huy Hiệu Crema · +380 Xu & 2 Đũa', labelEn: 'Crema Crest · +380 Beans & 2 Wands' },
  { tier: 5, starsNeeded: 40, beans: 600, wands: 3, labelVi: 'Đỉnh Cao ROAR · +600 Xu & 3 Đũa', labelEn: 'ROAR Apex · +600 Beans & 3 Wands' },
];

export interface RoarVoucherCatalogItem {
  id: string;
  codePrefix: string; // e.g., ROAR-TOP, ROAR-10P, ROAR-UP, ROAR-25K, ROAR-VIP
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  costBeans: number;
  discountType: 'fixed' | 'percent' | 'free_shipping' | 'product_gift';
  discountValue: number;
  minOrderVnd: number;
  maxDiscountVnd?: number;
  validDays: number;
  active: boolean;
  stock: number;
}

export const DEFAULT_ROAR_VOUCHER_CATALOG: RoarVoucherCatalogItem[] = [
  {
    id: 'tpl-roar-top',
    codePrefix: 'ROAR-TOP',
    titleVi: 'Miễn phí Topping / Phin Sữa Đá (-15.000₫)',
    titleEn: 'Free Topping / Ice Phin Perk (-15,000₫)',
    descVi: 'Áp dụng cho mọi đơn ROAR Coffee từ 99.000₫.',
    descEn: 'Valid on ROAR Coffee orders from 99,000 VND.',
    costBeans: 180,
    discountType: 'fixed',
    discountValue: 15000,
    minOrderVnd: 99000,
    validDays: 14,
    active: true,
    stock: 999,
  },
  {
    id: 'tpl-roar-10p',
    codePrefix: 'ROAR-10P',
    titleVi: 'Giảm 10% Toàn Bộ Đơn Cà Phê',
    titleEn: '10% OFF Entire Coffee Order',
    descVi: 'Giảm 10% (tối đa 60.000₫) cho đơn từ 199.000₫.',
    descEn: '10% off (max 60,000 VND) for orders from 199,000 VND.',
    costBeans: 320,
    discountType: 'percent',
    discountValue: 10,
    minOrderVnd: 199000,
    maxDiscountVnd: 60000,
    validDays: 21,
    active: true,
    stock: 999,
  },
  {
    id: 'tpl-roar-up',
    codePrefix: 'ROAR-UP',
    titleVi: 'Miễn Phí Vận Chuyển / Free Upsize',
    titleEn: 'Free Express Shipping / Free Upsize',
    descVi: 'Miễn phí giao hàng toàn quốc cho đơn cà phê bất kỳ từ 150.000₫.',
    descEn: 'Free nationwide shipping on any coffee order from 150,000 VND.',
    costBeans: 260,
    discountType: 'free_shipping',
    discountValue: 35000,
    minOrderVnd: 150000,
    validDays: 14,
    active: true,
    stock: 999,
  },
  {
    id: 'tpl-roar-25k',
    codePrefix: 'ROAR-25K',
    titleVi: 'Giảm Trực Tiếp 25.000₫',
    titleEn: '25,000₫ Instant Coffee Voucher',
    descVi: 'Trừ trực tiếp 25.000₫ vào đơn cà phê rang xay từ 220.000₫.',
    descEn: 'Instant 25,000 VND discount on orders from 220,000 VND.',
    costBeans: 420,
    discountType: 'fixed',
    discountValue: 25000,
    minOrderVnd: 220000,
    validDays: 30,
    active: true,
    stock: 999,
  },
  {
    id: 'tpl-roar-vip',
    codePrefix: 'ROAR-VIP',
    titleVi: 'Đặc Quyền ROAR VIP (-60.000₫)',
    titleEn: 'ROAR VIP Reserve Voucher (-60,000₫)',
    descVi: 'Giảm ngay 60.000₫ cho đơn Signature Reserve hoặc cà phê từ 450.000₫.',
    descEn: '60,000 VND off Signature Reserve or orders from 450,000 VND.',
    costBeans: 850,
    discountType: 'fixed',
    discountValue: 60000,
    minOrderVnd: 450000,
    validDays: 30,
    active: true,
    stock: 999,
  },
];

export const WEEKLY_TOURNAMENT_PRIZES = [
  { rank: 1, badge: 'TOP 1', titleVi: 'Free Ly Signature + 500 Xu', titleEn: 'Free Signature Cup + 500 Beans', accent: '#FACC15' },
  { rank: 2, badge: 'TOP 2', titleVi: 'Voucher Giảm -50% + 300 Xu', titleEn: '50% OFF Voucher + 300 Beans', accent: '#E2E8F0' },
  { rank: 3, badge: 'TOP 3', titleVi: 'Free Upsize / Ship + 200 Xu', titleEn: 'Free Upsize / Ship + 200 Beans', accent: '#F59E0B' },
];

export function generateVoucherCode(prefix: string): string {
  const clean = prefix.toUpperCase().replace(/[^A-Z0-9-]/g, '').replace(/-+$/, '');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${clean}-${suffix}`;
}

// ---------- Referral Capture (`?ref=CODE`) ----------
const REF_STORAGE_KEY = 'roar_cube_pending_ref_v1';

export function captureReferralFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (ref && ref.length >= 3 && ref.length <= 24) {
      window.localStorage.setItem(REF_STORAGE_KEY, ref);
      return ref;
    }
    return window.localStorage.getItem(REF_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getStoredReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(REF_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function clearStoredReferralCode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REF_STORAGE_KEY);
  } catch {
    // ignore
  }
}
