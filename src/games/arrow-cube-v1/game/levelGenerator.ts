import {
  ArrowBranchSegment,
  ArrowHeadSpec,
  ArrowKind,
  CustomLevelConfig,
  CustomShapeId,
  DifficultyTier,
  EdgeRail,
  PuzzleLevel,
  SurfaceArrowData,
  SurfaceCell,
  SurfaceObstacle,
  Vec3Int,
} from '../types/game';

const AXES: Vec3Int[] = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
];

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function voxelKey(v: Vec3Int): string {
  return `${v.x},${v.y},${v.z}`;
}

export function cellKey(c: SurfaceCell): string {
  return `${c.voxel.x},${c.voxel.y},${c.voxel.z}|${c.normal.x},${c.normal.y},${c.normal.z}`;
}

function dirKey(d: Vec3Int): string {
  return `${d.x},${d.y},${d.z}`;
}

/** Symmetric canonical key for a convex 90° edge shared by normalA and normalB on voxel v */
export function edgeRailKey(v: Vec3Int, nA: Vec3Int, nB: Vec3Int): string {
  const a = dirKey(nA);
  const b = dirKey(nB);
  return a < b ? `${voxelKey(v)}|${a}|${b}` : `${voxelKey(v)}|${b}|${a}`;
}

function addV(a: Vec3Int, b: Vec3Int): Vec3Int {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scaleV(a: Vec3Int, s: number): Vec3Int {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function negV(a: Vec3Int): Vec3Int {
  return { x: -a.x, y: -a.y, z: -a.z };
}

function dotV(a: Vec3Int, b: Vec3Int): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function crossV(a: Vec3Int, b: Vec3Int): Vec3Int {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/** Rotates a unit tangent direction 90° clockwise around the outward face normal */
export function rotateDirOnFace(normal: Vec3Int, dir: Vec3Int): Vec3Int {
  return crossV(dir, normal);
}

/** Returns the 4 tangent unit directions perpendicular to a face normal */
export function getTangentDirs(normal: Vec3Int): Vec3Int[] {
  return AXES.filter((a) => dotV(a, normal) === 0);
}

/**
 * Exact 3-case surface step on ANY 3D polycube:
 * 1. Concave inner wall wrap (stepping onto a raised adjacent wall)
 * 2. Flat coplanar step (same face)
 * 3. Convex outer corner wrap (wrapping 90° around the cube edge onto the side face)
 */
function stepOnSurface(
  cell: SurfaceCell,
  dir: Vec3Int,
  voxelSet: Set<string>
): { next: SurfaceCell; exitDir: Vec3Int; foldType: 'concave' | 'flat' | 'convex' } {
  const raisedWall = addV(addV(cell.voxel, cell.normal), dir);
  if (voxelSet.has(voxelKey(raisedWall))) {
    return {
      next: { voxel: raisedWall, normal: negV(dir) },
      exitDir: cell.normal,
      foldType: 'concave',
    };
  }
  const flatNext = addV(cell.voxel, dir);
  if (voxelSet.has(voxelKey(flatNext))) {
    return {
      next: { voxel: flatNext, normal: cell.normal },
      exitDir: dir,
      foldType: 'flat',
    };
  }
  return {
    next: { voxel: cell.voxel, normal: dir },
    exitDir: negV(cell.normal),
    foldType: 'convex',
  };
}

export interface EscapeTraceResult {
  clear: boolean;
  blockerId: string | null;
  hitObstacleId?: string | null;
  hitWall: boolean;
  distanceSteps: number;
  /** Surface cells traversed after headCell (including redirects, spinners, reflectors, portals & golden rails) */
  pathCells: SurfaceCell[];
  /** Final surface cell right before exiting into open space */
  exitCell: SurfaceCell;
  /** Final unit launch direction into open space */
  exitDir: Vec3Int;
  /** Set of traversed surface cell keys (used during constructive generation) */
  rayKeys: Set<string>;
  /** Number of edge wraps + redirect/spinner/reflect/portal/rail bends encountered */
  turnsCount: number;
  /** True if the path passed through at least one Stop barrier (when ignored during generation) */
  crossedStop?: boolean;
  /** IDs of rotating 'spinner' pads traversed (each rotates 90° CW after the arrow launches!) */
  crossedSpinnerIds: string[];
  /** IDs of portal obstacles entered/exited during this escape trace */
  crossedPortalIds: string[];
  /** Indices into `pathCells` where `pathCells[idx] -> pathCells[idx + 1]` is a wormhole portal jump */
  portalJumpIndices: number[];
  /** All obstacle IDs genuinely traversed on this path (used to guarantee 100% active mechanics!) */
  touchedObstacleIds: string[];
  /** All rail IDs / edge keys genuinely traversed on this path */
  touchedRailKeys: string[];
}

/**
 * Unified path tracer for a single arrowhead along `headDir`.
 * Supports:
 * - Other arrows (blocking; allows gliding back over own cells after hitting a 180° 'reflect' pad)
 * - Solid overhanging polycube walls (blocking)
 * - Red Stop Barriers (`obstacle.type === 'stop'` — blocks on 1st hit, unlocks for next move!)
 * - Cyan 90° Redirect Chevrons (`obstacle.type === 'redirect'`)
 * - Magenta 90° Rotating Spinner Turntables (`obstacle.type === 'spinner'` — rotates 90° CW on every pass!)
 * - Coral-Orange 180° Rebound Reflectors (`obstacle.type === 'reflect'`)
 * - Golden 2-Face Edge Wrap Rails (`EdgeRail` mode === 'edge')
 * - Golden 1-Face Bidirectional Track Rails (`EdgeRail` mode === 'face' — allows 2-way gliding & channels perpendicular arrows!)
 */
export function traceHeadEscapePath(
  headCell: SurfaceCell,
  headDir: Vec3Int,
  voxelSet: Set<string>,
  occupiedBy: Map<string, string>,
  obstacleMap: Map<string, SurfaceObstacle>,
  railSet: Set<string>,
  maxSpan = 32,
  disabledObstacleIds?: Set<string>,
  faceRailMap?: Map<string, EdgeRail>,
  obstacleDirOverrides?: Map<string, Vec3Int>,
  selfArrowId?: string
): EscapeTraceResult {
  const pathCells: SurfaceCell[] = [];
  const rayKeys = new Set<string>();
  const visitedStates = new Set<string>();
  const crossedSpinnerIds: string[] = [];
  const crossedPortalIds: string[] = [];
  const portalJumpIndices: number[] = [];
  const touchedObstacleIds: string[] = [];
  const touchedRailKeys: string[] = [];
  const usedPortalPairs = new Set<string>();

  // Build quick portal pair lookup from obstacleMap
  const findPortalPartner = (portal: SurfaceObstacle): SurfaceObstacle | undefined => {
    if (!portal.portalPairId) return undefined;
    for (const candidate of obstacleMap.values()) {
      if (
        candidate.type === 'portal' &&
        candidate.id !== portal.id &&
        candidate.portalPairId === portal.portalPairId
      ) {
        return candidate;
      }
    }
    return undefined;
  };

  let curCell: SurfaceCell = headCell;
  let curDir: Vec3Int = headDir;
  let turnsCount = 0;
  let crossedStop = false;
  let hasReflected = false;

  const isCellImmediatelyClear = (fromCell: SurfaceCell, testDir: Vec3Int): boolean => {
    const wv = addV(addV(fromCell.voxel, fromCell.normal), testDir);
    if (voxelSet.has(voxelKey(wv))) return false;
    const nv = addV(fromCell.voxel, testDir);
    if (!voxelSet.has(voxelKey(nv))) return true; // exits into open air
    const nk = cellKey({ voxel: nv, normal: fromCell.normal });
    const occ = occupiedBy.get(nk);
    if (occ && !(hasReflected && selfArrowId && occ === selfArrowId)) return false;
    const obs = obstacleMap.get(nk);
    if (obs && obs.type === 'stop' && !disabledObstacleIds?.has(obs.id)) return false;
    return true;
  };

  const makeBlockedResult = (
    blockerId: string | null,
    hitWall: boolean,
    distanceSteps: number,
    hitObstacleId: string | null = null,
    stopHit = false
  ): EscapeTraceResult => ({
    clear: false,
    blockerId,
    hitObstacleId,
    hitWall,
    distanceSteps,
    pathCells,
    exitCell: curCell,
    exitDir: curDir,
    rayKeys,
    turnsCount,
    crossedStop: crossedStop || stopHit,
    crossedSpinnerIds,
    crossedPortalIds,
    portalJumpIndices,
    touchedObstacleIds,
    touchedRailKeys,
  });

  for (let step = 1; step <= 64; step++) {
    const stateKey = `${cellKey(curCell)}>${dirKey(curDir)}`;
    if (visitedStates.has(stateKey)) {
      return makeBlockedResult(null, true, Math.max(0.3, step - 1));
    }
    visitedStates.add(stateKey);

    // 1. Check overhanging concave solid wall directly ahead
    const wallVoxel = addV(addV(curCell.voxel, curCell.normal), curDir);
    if (voxelSet.has(voxelKey(wallVoxel))) {
      const wallCellKey = cellKey({ voxel: wallVoxel, normal: negV(curDir) });
      return makeBlockedResult(occupiedBy.get(wallCellKey) ?? null, true, step - 0.35);
    }

    // 2. Check next flat surface cell along curDir
    const nextVoxel = addV(curCell.voxel, curDir);
    if (voxelSet.has(voxelKey(nextVoxel))) {
      const nextCell: SurfaceCell = { voxel: nextVoxel, normal: curCell.normal };
      const nk = cellKey(nextCell);

      const occ = occupiedBy.get(nk);
      if (occ && !(hasReflected && selfArrowId && occ === selfArrowId)) {
        return makeBlockedResult(occ, false, step - 0.25);
      }

      const obs = obstacleMap.get(nk);
      if (obs) {
        if (obs.type === 'stop') {
          touchedObstacleIds.push(obs.id);
          if (!disabledObstacleIds?.has(obs.id)) {
            return makeBlockedResult(null, true, step - 0.32, obs.id, true);
          }
          crossedStop = true;
        }
        if (obs.type === 'portal' && obs.portalPairId && !usedPortalPairs.has(obs.portalPairId)) {
          const partner = findPortalPartner(obs);
          if (partner && partner.dir) {
            const pk = cellKey(partner.cell);
            const partnerOcc = occupiedBy.get(pk);
            if (partnerOcc && !(hasReflected && selfArrowId && partnerOcc === selfArrowId)) {
              return makeBlockedResult(partnerOcc, false, step - 0.2);
            }
            usedPortalPairs.add(obs.portalPairId);
            touchedObstacleIds.push(obs.id, partner.id);
            crossedPortalIds.push(obs.id, partner.id);
            pathCells.push(nextCell);
            rayKeys.add(nk);
            portalJumpIndices.push(pathCells.length - 1);
            pathCells.push(partner.cell);
            rayKeys.add(pk);
            curCell = partner.cell;
            curDir = partner.dir;
            turnsCount++;
            continue;
          }
        }
        if ((obs.type === 'redirect' || obs.type === 'spinner') && obs.dir) {
          touchedObstacleIds.push(obs.id);
          const activeDir =
            obs.type === 'spinner' ? (obstacleDirOverrides?.get(obs.id) ?? obs.dir) : obs.dir;
          if (obs.type === 'spinner') {
            crossedSpinnerIds.push(obs.id);
          }
          if (dotV(activeDir, negV(curDir)) === 1) {
            if (!selfArrowId) {
              return makeBlockedResult(null, true, step - 0.25);
            }
            hasReflected = true;
          }
          pathCells.push(nextCell);
          rayKeys.add(nk);
          curCell = nextCell;
          if (dotV(activeDir, curDir) !== 1) {
            curDir = activeDir;
            turnsCount++;
          }
          continue;
        }
        if (obs.type === 'reflect') {
          touchedObstacleIds.push(obs.id);
          hasReflected = true;
          pathCells.push(nextCell);
          rayKeys.add(nk);
          curCell = nextCell;
          curDir = negV(curDir);
          turnsCount++;
          continue;
        }
      }

      // Check 1-Face Golden Bidirectional Track Rail on this cell!
      const faceRail = faceRailMap?.get(nk);
      if (faceRail && faceRail.axisDir) {
        touchedRailKeys.push(faceRail.id);
        const ax = faceRail.axisDir;
        pathCells.push(nextCell);
        rayKeys.add(nk);
        curCell = nextCell;
        if (dotV(curDir, ax) === 0) {
          const plusOpen = isCellImmediatelyClear(nextCell, ax);
          const minusOpen = isCellImmediatelyClear(nextCell, negV(ax));
          curDir = plusOpen || !minusOpen ? ax : negV(ax);
          turnsCount++;
        }
        continue;
      }

      pathCells.push(nextCell);
      rayKeys.add(nk);
      curCell = nextCell;
      continue;
    }

    // 3. Reached outer convex 90° edge — check for Golden 2-Face Edge Wrap Rail!
    const rKey = edgeRailKey(curCell.voxel, curCell.normal, curDir);
    if (railSet.has(rKey)) {
      touchedRailKeys.push(rKey);
      const wrappedCell: SurfaceCell = { voxel: curCell.voxel, normal: curDir };
      const wk = cellKey(wrappedCell);
      let wrappedDir = negV(curCell.normal);

      const occ = occupiedBy.get(wk);
      if (occ && !(hasReflected && selfArrowId && occ === selfArrowId)) {
        return makeBlockedResult(occ, false, step - 0.1);
      }

      const obs = obstacleMap.get(wk);
      if (obs) {
        if (obs.type === 'stop') {
          touchedObstacleIds.push(obs.id);
          if (!disabledObstacleIds?.has(obs.id)) {
            return makeBlockedResult(null, true, step - 0.15, obs.id, true);
          }
          crossedStop = true;
        }
        if (obs.type === 'portal' && obs.portalPairId && !usedPortalPairs.has(obs.portalPairId)) {
          const partner = findPortalPartner(obs);
          if (partner && partner.dir) {
            usedPortalPairs.add(obs.portalPairId);
            touchedObstacleIds.push(obs.id, partner.id);
            crossedPortalIds.push(obs.id, partner.id);
            pathCells.push(wrappedCell);
            rayKeys.add(wk);
            portalJumpIndices.push(pathCells.length - 1);
            pathCells.push(partner.cell);
            rayKeys.add(cellKey(partner.cell));
            curCell = partner.cell;
            curDir = partner.dir;
            turnsCount += 2;
            continue;
          }
        }
        if ((obs.type === 'redirect' || obs.type === 'spinner') && obs.dir) {
          touchedObstacleIds.push(obs.id);
          const activeDir =
            obs.type === 'spinner' ? (obstacleDirOverrides?.get(obs.id) ?? obs.dir) : obs.dir;
          if (obs.type === 'spinner') crossedSpinnerIds.push(obs.id);
          if (dotV(activeDir, negV(wrappedDir)) === 1 && !selfArrowId) {
            return makeBlockedResult(null, true, step - 0.15);
          }
          if (dotV(activeDir, negV(wrappedDir)) === 1) hasReflected = true;
          wrappedDir = activeDir;
        }
        if (obs.type === 'reflect') {
          touchedObstacleIds.push(obs.id);
          hasReflected = true;
          wrappedDir = negV(wrappedDir);
        }
      }

      pathCells.push(wrappedCell);
      rayKeys.add(wk);
      curCell = wrappedCell;
      curDir = wrappedDir;
      turnsCount++;
      continue;
    }

    // 4. Sailed off the convex outer edge into open space — verify no overhanging block lies ahead
    for (let air = 1; air <= maxSpan; air++) {
      const airPos = addV(addV(curCell.voxel, curCell.normal), scaleV(curDir, air));
      if (voxelSet.has(voxelKey(airPos))) {
        return makeBlockedResult(null, true, step + air - 1);
      }
    }

    return {
      clear: true,
      blockerId: null,
      hitObstacleId: null,
      hitWall: false,
      distanceSteps: 0,
      pathCells,
      exitCell: curCell,
      exitDir: curDir,
      rayKeys,
      turnsCount,
      crossedStop,
      crossedSpinnerIds,
      crossedPortalIds,
      portalJumpIndices,
      touchedObstacleIds,
      touchedRailKeys,
    };
  }

  return makeBlockedResult(null, true, 1);
}

export function buildObstacleMap(obstacles: SurfaceObstacle[] = []): Map<string, SurfaceObstacle> {
  const m = new Map<string, SurfaceObstacle>();
  for (const o of obstacles) {
    m.set(cellKey(o.cell), o);
  }
  return m;
}

export function buildRailSet(rails: EdgeRail[] = []): Set<string> {
  const s = new Set<string>();
  for (const r of rails) {
    if (r.mode === 'face') continue;
    s.add(edgeRailKey(r.voxel, r.normalA, r.normalB));
  }
  return s;
}

export function buildFaceRailMap(rails: EdgeRail[] = []): Map<string, EdgeRail> {
  const m = new Map<string, EdgeRail>();
  for (const r of rails) {
    if (r.mode !== 'face') continue;
    m.set(cellKey({ voxel: r.voxel, normal: r.normalA }), r);
  }
  return m;
}

/** Checks a specific head index on an arrow (supports single, 2-head dual, and 3-head triple arrows) */
export function checkArrowHeadPath(
  arrow: SurfaceArrowData,
  headIndex: number,
  activeArrows: SurfaceArrowData[],
  voxelSet: Set<string>,
  obstacles: SurfaceObstacle[] = [],
  edgeRails: EdgeRail[] = [],
  maxSpan = 32,
  disabledObstacleIds?: Set<string>,
  obstacleDirOverrides?: Map<string, Vec3Int>
): EscapeTraceResult {
  const occupiedBy = new Map<string, string>();
  for (const other of activeArrows) {
    for (const c of other.cells) {
      occupiedBy.set(cellKey(c), other.id);
    }
  }
  const head = arrow.heads[headIndex] ?? arrow.heads[0] ?? {
    cell: arrow.cells[arrow.cells.length - 1],
    dir: arrow.headDir,
  };
  return traceHeadEscapePath(
    head.cell,
    head.dir,
    voxelSet,
    occupiedBy,
    buildObstacleMap(obstacles),
    buildRailSet(edgeRails),
    maxSpan,
    disabledObstacleIds,
    buildFaceRailMap(edgeRails),
    obstacleDirOverrides,
    arrow.id
  );
}

/**
 * Evaluates arrow launch path:
 * - On 1-head ('single'): checks the single head.
 * - On 2-head ('dual'): launches strictly in the CHOSEN head direction (`preferredHeadIndex` — Yellow head 0 OR Aqua-Blue head 1)!
 * - On 3-head ('triple'): requires ALL 3 fork directions to be clear!
 */
export function checkArrowPath(
  arrow: SurfaceArrowData,
  activeArrows: SurfaceArrowData[],
  voxelSet: Set<string>,
  obstacles: SurfaceObstacle[] = [],
  edgeRails: EdgeRail[] = [],
  preferredHeadIndex = 0,
  maxSpan = 32,
  disabledObstacleIds?: Set<string>,
  obstacleDirOverrides?: Map<string, Vec3Int>
): EscapeTraceResult & { headIndex: number; allTraces: EscapeTraceResult[] } {
  const occupiedBy = new Map<string, string>();
  for (const other of activeArrows) {
    for (const c of other.cells) {
      occupiedBy.set(cellKey(c), other.id);
    }
  }
  const obsMap = buildObstacleMap(obstacles);
  const rSet = buildRailSet(edgeRails);
  const fMap = buildFaceRailMap(edgeRails);

  const heads = arrow.heads && arrow.heads.length > 0
    ? arrow.heads
    : [{ cell: arrow.cells[arrow.cells.length - 1], dir: arrow.headDir }];

  const safePref = Math.max(0, Math.min(heads.length - 1, preferredHeadIndex));
  const allTraces: EscapeTraceResult[] = heads.map((h) =>
    traceHeadEscapePath(
      h.cell,
      h.dir,
      voxelSet,
      occupiedBy,
      obsMap,
      rSet,
      maxSpan,
      disabledObstacleIds,
      fMap,
      obstacleDirOverrides,
      arrow.id
    )
  );

  // 2-Head Dual Arrows: follow whichever head the player chooses/taps/drags!
  if (arrow.kind === 'dual') {
    return { ...allTraces[safePref], headIndex: safePref, allTraces };
  }

  // If the preferred head itself is blocked, report it immediately
  if (!allTraces[safePref].clear) {
    return { ...allTraces[safePref], headIndex: safePref, allTraces };
  }

  // On 3-head forks, all 3 directions must be clear
  for (let i = 0; i < allTraces.length; i++) {
    if (!allTraces[i].clear) {
      return { ...allTraces[i], headIndex: i, allTraces };
    }
  }

  return { ...allTraces[safePref], headIndex: safePref, allTraces };
}

/** Returns the first clearable head index (0 or 1 for dual arrows, 0 for single/triple), or -1 if blocked */
export function findClearHeadIndex(
  arrow: SurfaceArrowData,
  activeArrows: SurfaceArrowData[],
  voxelSet: Set<string>,
  obstacles: SurfaceObstacle[] = [],
  edgeRails: EdgeRail[] = [],
  disabledObstacleIds?: Set<string>,
  obstacleDirOverrides?: Map<string, Vec3Int>
): number {
  if (arrow.kind === 'dual' && arrow.heads.length >= 2) {
    const t0 = checkArrowPath(arrow, activeArrows, voxelSet, obstacles, edgeRails, 0, 32, disabledObstacleIds, obstacleDirOverrides);
    if (t0.clear) return 0;
    const t1 = checkArrowPath(arrow, activeArrows, voxelSet, obstacles, edgeRails, 1, 32, disabledObstacleIds, obstacleDirOverrides);
    if (t1.clear) return 1;
    return -1;
  }
  const t = checkArrowPath(arrow, activeArrows, voxelSet, obstacles, edgeRails, 0, 32, disabledObstacleIds, obstacleDirOverrides);
  return t.clear ? t.headIndex : -1;
}

/** Returns all currently clearable arrows on the 3D polycube (respecting active frozen layers, golden locks, raised Stop Barriers & spinner angles) */
export function getFreeArrows(
  activeArrows: SurfaceArrowData[],
  voxels: Vec3Int[],
  obstacles: SurfaceObstacle[] = [],
  edgeRails: EdgeRail[] = [],
  frozenMap?: Map<string, number>,
  locksActive = false,
  disabledObstacleIds?: Set<string>,
  obstacleDirOverrides?: Map<string, Vec3Int>
): SurfaceArrowData[] {
  const voxelSet = new Set(voxels.map(voxelKey));
  return activeArrows.filter((a) => {
    if (frozenMap && (frozenMap.get(a.id) ?? 0) > 0) return false;
    if (locksActive && a.keyRole === 'locked') return false;
    return findClearHeadIndex(a, activeArrows, voxelSet, obstacles, edgeRails, disabledObstacleIds, obstacleDirOverrides) >= 0;
  });
}

/** Finds the highest-value hint arrow (prioritizing Golden Key if free, else unlocking the most trapped arrows) */
export function findBestHintArrow(
  activeArrows: SurfaceArrowData[],
  voxels: Vec3Int[],
  obstacles: SurfaceObstacle[] = [],
  edgeRails: EdgeRail[] = [],
  frozenMap?: Map<string, number>,
  locksActive = false,
  disabledObstacleIds?: Set<string>,
  obstacleDirOverrides?: Map<string, Vec3Int>
): SurfaceArrowData | null {
  const voxelSet = new Set(voxels.map(voxelKey));
  let free = getFreeArrows(
    activeArrows,
    voxels,
    obstacles,
    edgeRails,
    frozenMap,
    locksActive,
    disabledObstacleIds,
    obstacleDirOverrides
  );

  // If all remaining moves are currently guarded by a raised Stop Barrier, reveal the best arrow once Stop is lowered
  if (free.length === 0 && obstacles.some((o) => o.type === 'stop')) {
    const allStopIds = new Set(obstacles.filter((o) => o.type === 'stop').map((o) => o.id));
    free = getFreeArrows(
      activeArrows,
      voxels,
      obstacles,
      edgeRails,
      frozenMap,
      locksActive,
      allStopIds,
      obstacleDirOverrides
    );
  }
  if (free.length === 0) return null;

  // Prioritize the Golden Key arrow if it is free and locks are still active!
  if (locksActive) {
    const freeKey = free.find((a) => a.keyRole === 'key');
    if (freeKey) return freeKey;
  }

  const sample = free.length > 24 ? free.slice(0, 24) : free;
  let best = sample[0];
  let bestScore = -1;
  for (const cand of sample) {
    const remaining = activeArrows.filter((a) => a.id !== cand.id);
    let unlocked = 0;
    for (const r of remaining) {
      if (frozenMap && (frozenMap.get(r.id) ?? 0) > 1) continue;
      if (locksActive && cand.keyRole !== 'key' && r.keyRole === 'locked') continue;
      if (
        findClearHeadIndex(r, remaining, voxelSet, obstacles, edgeRails, disabledObstacleIds, obstacleDirOverrides) >= 0
      ) {
        unlocked++;
      }
    }
    if (unlocked > bestScore) {
      bestScore = unlocked;
      best = cand;
    }
  }
  return best;
}

export interface ArenaTierSpec {
  id: 'bronze' | 'silver' | 'gold' | 'legend';
  level: number;
  difficulty: DifficultyTier;
  rewardCoins: number;
  lossCoins: number;
  ghostPaceMs: number;
}

export const ARENA_TIERS: ArenaTierSpec[] = [
  { id: 'bronze', level: 3, difficulty: 'Easy', rewardCoins: 120, lossCoins: 25, ghostPaceMs: 1850 },
  { id: 'silver', level: 7, difficulty: 'Hard', rewardCoins: 220, lossCoins: 40, ghostPaceMs: 1450 },
  { id: 'gold', level: 11, difficulty: 'Master', rewardCoins: 380, lossCoins: 65, ghostPaceMs: 1180 },
  { id: 'legend', level: 15, difficulty: 'Legend', rewardCoins: 600, lossCoins: 95, ghostPaceMs: 960 },
];

export function getArenaTierByLevel(levelDifficulty: number): ArenaTierSpec {
  for (let i = ARENA_TIERS.length - 1; i >= 0; i--) {
    if (levelDifficulty >= ARENA_TIERS[i].level) return ARENA_TIERS[i];
  }
  return ARENA_TIERS[0];
}

export interface LevelPreviewMeta {
  level: number;
  shapeName: string;
  difficulty: DifficultyTier;
  gridSummary: string;
  unlockCost: number;
}

/** Fast metadata lookup for Level Select UI & Pre-Level Briefing */
export function getLevelMeta(level: number): LevelPreviewMeta {
  const lv = Math.max(1, Math.floor(level));
  const unlockCost = Math.min(300, 60 + Math.floor((lv - 1) * 15));

  if (lv === 1) return { level: lv, shapeName: 'Mini Cube', difficulty: 'Easy', gridSummary: '3×3×3', unlockCost };
  if (lv === 2) return { level: lv, shapeName: 'Glass Prism', difficulty: 'Easy', gridSummary: '4×3×3', unlockCost };
  if (lv === 3) return { level: lv, shapeName: 'Crystal Cube', difficulty: 'Easy', gridSummary: '4×4×4', unlockCost };
  if (lv === 4) return { level: lv, shapeName: 'L-Monolith', difficulty: 'Normal', gridSummary: '5×5×3', unlockCost };
  if (lv === 5) return { level: lv, shapeName: 'T-Bridge Arch', difficulty: 'Normal', gridSummary: '6×5×4', unlockCost };
  if (lv === 6) return { level: lv, shapeName: 'Dense Cube 5×5', difficulty: 'Normal', gridSummary: '5×5×5', unlockCost };
  if (lv === 7) return { level: lv, shapeName: 'Hollow Frame', difficulty: 'Hard', gridSummary: '6×6×3', unlockCost };
  if (lv === 8) return { level: lv, shapeName: 'Cross Vault', difficulty: 'Hard', gridSummary: '7×7×4', unlockCost };
  if (lv === 9) return { level: lv, shapeName: 'Step Ziggurat', difficulty: 'Hard', gridSummary: '7×5×7', unlockCost };
  if (lv === 10) return { level: lv, shapeName: 'Twin Cubes', difficulty: 'Hard', gridSummary: 'Twin 5×5', unlockCost };
  if (lv === 11) return { level: lv, shapeName: 'Crown Lantern', difficulty: 'Master', gridSummary: '8×8×8', unlockCost };
  if (lv === 12) return { level: lv, shapeName: 'U-Canyon Gate', difficulty: 'Master', gridSummary: '8×7×6', unlockCost };
  if (lv === 13) return { level: lv, shapeName: 'Master Cube 9×9', difficulty: 'Master', gridSummary: '9×9×9', unlockCost };
  if (lv === 14) return { level: lv, shapeName: '3-Axis Octa-Star', difficulty: 'Master', gridSummary: '9×9×9', unlockCost };
  if (lv === 15) return { level: lv, shapeName: 'Grand Cube 10×10', difficulty: 'Legend', gridSummary: '10×10×10', unlockCost };
  if (lv === 16) return { level: lv, shapeName: 'Spiral Citadel', difficulty: 'Legend', gridSummary: '10×9×10', unlockCost };
  if (lv === 17) return { level: lv, shapeName: 'Ultra Cube 11×11', difficulty: 'Legend', gridSummary: '11×11×11', unlockCost };
  if (lv === 18) return { level: lv, shapeName: 'Mega Donut Ring', difficulty: 'Legend', gridSummary: '11×11×5', unlockCost };
  if (lv === 19) return { level: lv, shapeName: 'Twin Sky Towers', difficulty: 'Legend', gridSummary: '10×11×6', unlockCost };
  if (lv === 20) return { level: lv, shapeName: 'Diamond Prism', difficulty: 'Legend', gridSummary: '11×11×11', unlockCost };
  if (lv === 21) return { level: lv, shapeName: 'Fortress Bastion', difficulty: 'Legend', gridSummary: '12×9×12', unlockCost };
  if (lv === 22) return { level: lv, shapeName: 'Spiral Staircase', difficulty: 'Legend', gridSummary: '10×12×10', unlockCost };
  if (lv === 23) return { level: lv, shapeName: 'Orbital Nexus', difficulty: 'Legend', gridSummary: '12×12×7', unlockCost };
  if (lv === 24) return { level: lv, shapeName: 'Colossal Rubik 15×15', difficulty: 'Legend', gridSummary: '15×15×15', unlockCost };

  const pattern = (lv - 25) % 8;
  const mega = lv >= 29;
  const diff: DifficultyTier = 'Legend';
  switch (pattern) {
    case 0:
      return {
        level: lv,
        shapeName: mega ? 'Mythic Colossus 15×15' : 'Hyper Cube 12×12',
        difficulty: diff,
        gridSummary: mega ? '15×15×15' : '12×12×12',
        unlockCost,
      };
    case 1:
      return {
        level: lv,
        shapeName: mega ? 'Titan 3D Star' : 'Hyper Cross',
        difficulty: diff,
        gridSummary: mega ? '12×12×12' : '11×11×7',
        unlockCost,
      };
    case 2:
      return {
        level: lv,
        shapeName: 'Apex Cube 13×13',
        difficulty: diff,
        gridSummary: '13×13×13',
        unlockCost,
      };
    case 3:
      return {
        level: lv,
        shapeName: mega ? 'Emperor Lantern' : 'Royal Lantern',
        difficulty: diff,
        gridSummary: mega ? '13×12×13' : '11×11×11',
        unlockCost,
      };
    case 4:
      return {
        level: lv,
        shapeName: mega ? 'Grand Orbital Ring' : 'Twin Sky Towers',
        difficulty: diff,
        gridSummary: mega ? '12×12×6' : '10×11×6',
        unlockCost,
      };
    case 5:
      return {
        level: lv,
        shapeName: 'Imperial Diamond',
        difficulty: diff,
        gridSummary: '11×11×11',
        unlockCost,
      };
    case 6:
      return {
        level: lv,
        shapeName: 'Citadel Fortress',
        difficulty: diff,
        gridSummary: '12×10×12',
        unlockCost,
      };
    default:
      return {
        level: lv,
        shapeName: mega ? 'Supreme Rubik 14×14' : 'Grand Citadel 12×12',
        difficulty: diff,
        gridSummary: mega ? '14×14×14' : '12×12×12',
        unlockCost,
      };
  }
}

interface PolycubeSpec {
  voxels: Vec3Int[];
  shapeName: string;
  difficulty: DifficultyTier;
  gridSummary: string;
  minLen: number;
  maxLen: number;
  redirectCount: number;
  stopCount: number;
  railCount: number;
  dualChance: number;
  tripleChance: number;
}

/**
 * Diverse polycube library scaling proportionally from compact 3×3×3 Easy cubes (~15 arrows)
 * up to colossal 14×14×14 Legend cubes (~270+ arrows), plus L-shapes, T-Arches, Hollow Frames,
 * 3D Crosses, 3-Axis Stars, Staircase Ziggurats, Crown Lanterns, U-Canyons, and Spiral Citadels.
 */
function buildPolycubeSpec(level: number): PolycubeSpec {
  const voxels: Vec3Int[] = [];
  const added = new Set<string>();

  const addBox = (x0: number, y0: number, z0: number, sx: number, sy: number, sz: number) => {
    for (let x = x0; x < x0 + sx; x++) {
      for (let y = y0; y < y0 + sy; y++) {
        for (let z = z0; z < z0 + sz; z++) {
          const v = { x, y, z };
          const k = voxelKey(v);
          if (!added.has(k)) {
            added.add(k);
            voxels.push(v);
          }
        }
      }
    }
  };

  const removeBox = (x0: number, y0: number, z0: number, sx: number, sy: number, sz: number) => {
    const toRemove = new Set<string>();
    for (let x = x0; x < x0 + sx; x++) {
      for (let y = y0; y < y0 + sy; y++) {
        for (let z = z0; z < z0 + sz; z++) {
          toRemove.add(`${x},${y},${z}`);
        }
      }
    }
    for (let i = voxels.length - 1; i >= 0; i--) {
      const k = voxelKey(voxels[i]);
      if (toRemove.has(k)) {
        voxels.splice(i, 1);
        added.delete(k);
      }
    }
  };

  /** Symmetrical 2-axis 3D Plus / Cross */
  const addCross3D = (span: number, arm: number, depth: number) => {
    const pad = Math.floor((span - arm) / 2);
    addBox(0, pad, 0, span, arm, depth);
    addBox(pad, 0, 0, arm, span, depth);
  };

  /** 3-Axis Octa-Star (beams along X, Y, AND Z) */
  const addStar3Axis = (span: number, arm: number) => {
    const pad = Math.floor((span - arm) / 2);
    addBox(0, pad, pad, span, arm, arm);
    addBox(pad, 0, pad, arm, span, arm);
    addBox(pad, pad, 0, arm, arm, span);
  };

  /** Tiered Crown Lantern (wide center cube + centered top & bottom caps) */
  const addLantern = (wide: number, coreH: number, capW: number, capH: number) => {
    const pad = Math.floor((wide - capW) / 2);
    addBox(pad, 0, pad, capW, capH, capW);
    addBox(0, capH, 0, wide, coreH, wide);
    addBox(pad, capH + coreH, pad, capW, capH, capW);
  };

  /** Hollow Picture Frame / Donut Ring with a clear through-tunnel */
  const addHollowFrame = (span: number, thickness: number, depth: number) => {
    addBox(0, 0, 0, span, span, depth);
    removeBox(thickness, thickness, 0, span - thickness * 2, span - thickness * 2, depth);
  };

  const meta = getLevelMeta(level);
  const base = {
    voxels,
    shapeName: meta.shapeName,
    difficulty: meta.difficulty,
    gridSummary: meta.gridSummary,
  };

  if (level === 1) {
    addBox(0, 0, 0, 3, 3, 3);
    return { ...base, minLen: 2, maxLen: 4, redirectCount: 0, stopCount: 0, railCount: 0, dualChance: 0, tripleChance: 0 };
  }
  if (level === 2) {
    addBox(0, 0, 0, 4, 3, 3);
    return { ...base, minLen: 2, maxLen: 4, redirectCount: 0, stopCount: 0, railCount: 0, dualChance: 0, tripleChance: 0 };
  }
  if (level === 3) {
    addBox(0, 0, 0, 4, 4, 4);
    return { ...base, minLen: 2, maxLen: 5, redirectCount: 0, stopCount: 0, railCount: 2, dualChance: 0.1, tripleChance: 0 };
  }
  if (level === 4) {
    // L-Monolith (introduces 90° Redirect Chevrons!)
    addBox(0, 0, 0, 5, 2, 3);
    addBox(0, 2, 0, 2, 3, 3);
    return { ...base, minLen: 2, maxLen: 5, redirectCount: 2, stopCount: 0, railCount: 2, dualChance: 0.14, tripleChance: 0 };
  }
  if (level === 5) {
    // T-Bridge Arch (introduces 2-Head Dual Arrows!)
    addBox(0, 3, 0, 6, 2, 4);
    addBox(2, 0, 0, 2, 3, 4);
    return { ...base, minLen: 2, maxLen: 5, redirectCount: 2, stopCount: 1, railCount: 3, dualChance: 0.22, tripleChance: 0 };
  }
  if (level === 6) {
    // 5×5×5 Dense Cube with Edge Wrap Rails + Dual Arrows
    addBox(0, 0, 0, 5, 5, 5);
    return { ...base, minLen: 2, maxLen: 5, redirectCount: 2, stopCount: 1, railCount: 4, dualChance: 0.22, tripleChance: 0.08 };
  }
  if (level === 7) {
    // Hollow Frame / Donut Ring (introduces 3-Head Fork Arrows & Stop Barriers!)
    addHollowFrame(6, 2, 3);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 3, stopCount: 2, railCount: 4, dualChance: 0.2, tripleChance: 0.12 };
  }
  if (level === 8) {
    addCross3D(7, 3, 4);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 3, stopCount: 2, railCount: 5, dualChance: 0.2, tripleChance: 0.12 };
  }
  if (level === 9) {
    // Stepped Ziggurat Pyramid
    addBox(0, 0, 0, 7, 2, 7);
    addBox(1, 2, 1, 5, 2, 5);
    addBox(2, 4, 2, 3, 1, 3);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 4, stopCount: 2, railCount: 5, dualChance: 0.2, tripleChance: 0.12 };
  }
  if (level === 10) {
    // Twin Interlocking Cubes
    addBox(0, 0, 0, 5, 5, 5);
    addBox(3, 1, -2, 5, 5, 5);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 4, stopCount: 2, railCount: 6, dualChance: 0.2, tripleChance: 0.14 };
  }
  if (level === 11) {
    addLantern(8, 4, 4, 2);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 5, stopCount: 3, railCount: 6, dualChance: 0.2, tripleChance: 0.14 };
  }
  if (level === 12) {
    // U-Canyon Monumental Gate
    addBox(0, 0, 0, 8, 2, 6);
    addBox(0, 2, 0, 2, 5, 6);
    addBox(6, 2, 0, 2, 5, 6);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 5, stopCount: 3, railCount: 6, dualChance: 0.2, tripleChance: 0.14 };
  }
  if (level === 13) {
    addBox(0, 0, 0, 9, 9, 9);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 6, stopCount: 3, railCount: 8, dualChance: 0.18, tripleChance: 0.13 };
  }
  if (level === 14) {
    addStar3Axis(9, 3);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 6, stopCount: 3, railCount: 8, dualChance: 0.18, tripleChance: 0.14 };
  }
  if (level === 15) {
    addBox(0, 0, 0, 10, 10, 10);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 7, stopCount: 4, railCount: 9, dualChance: 0.18, tripleChance: 0.13 };
  }
  if (level === 16) {
    // Asymmetric Spiral Citadel
    addBox(0, 0, 0, 10, 3, 10);
    addBox(0, 3, 0, 6, 3, 6);
    addBox(5, 3, 5, 5, 4, 5);
    addBox(0, 6, 0, 4, 3, 4);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 7, stopCount: 4, railCount: 9, dualChance: 0.18, tripleChance: 0.13 };
  }
  if (level === 17) {
    addBox(0, 0, 0, 11, 11, 11);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 8, stopCount: 5, railCount: 10, dualChance: 0.18, tripleChance: 0.12 };
  }
  if (level === 18) {
    addHollowFrame(11, 3, 5);
    return { ...base, minLen: 2, maxLen: 6, redirectCount: 8, stopCount: 5, railCount: 10, dualChance: 0.18, tripleChance: 0.12 };
  }

  /** Stepped Diamond Prism (tiered octahedral silhouette) */
  const addDiamondPrism = () => {
    addBox(3, 0, 3, 5, 2, 5);
    addBox(1, 2, 1, 9, 2, 9);
    addBox(0, 4, 0, 11, 3, 11);
    addBox(1, 7, 1, 9, 2, 9);
    addBox(3, 9, 3, 5, 2, 5);
  };

  /** Fortress Bastion with 4 Corner Turrets + Open Courtyard */
  const addFortressBastion = (h = 9) => {
    addBox(0, 0, 0, 12, 3, 12);
    removeBox(4, 0, 4, 4, 3, 4);
    addBox(0, 3, 0, 4, h - 3, 4);
    addBox(8, 3, 0, 4, h - 3, 4);
    addBox(0, 3, 8, 4, h - 3, 4);
    addBox(8, 3, 8, 4, h - 3, 4);
    addBox(4, 3, 0, 4, 3, 3);
    addBox(4, 3, 9, 4, 3, 3);
  };

  /** Twin Sky Towers joined by a Suspended Skybridge */
  const addTwinTowers = () => {
    addBox(0, 0, 0, 4, 11, 6);
    addBox(6, 0, 0, 4, 11, 6);
    addBox(4, 5, 1, 2, 3, 4);
    addBox(4, 0, 0, 2, 2, 6);
  };

  if (level === 19) {
    addTwinTowers();
    return { ...base, minLen: 2, maxLen: 10, redirectCount: 8, stopCount: 5, railCount: 10, dualChance: 0.2, tripleChance: 0.13 };
  }
  if (level === 20) {
    addDiamondPrism();
    return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 5, railCount: 11, dualChance: 0.2, tripleChance: 0.13 };
  }
  if (level === 21) {
    addFortressBastion(9);
    return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 6, railCount: 12, dualChance: 0.2, tripleChance: 0.13 };
  }
  if (level === 22) {
    // Ascending 3D Spiral Staircase
    addBox(0, 0, 0, 10, 3, 10);
    addBox(0, 3, 0, 6, 3, 6);
    addBox(4, 6, 0, 6, 3, 6);
    addBox(4, 9, 4, 6, 3, 6);
    return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 6, railCount: 11, dualChance: 0.2, tripleChance: 0.14 };
  }
  if (level === 23) {
    // Orbital Nexus: Double-deck hollow ring + central core bridge
    addHollowFrame(12, 3, 7);
    addBox(4, 4, 2, 4, 4, 3);
    return { ...base, minLen: 2, maxLen: 12, redirectCount: 10, stopCount: 6, railCount: 12, dualChance: 0.2, tripleChance: 0.13 };
  }
  if (level === 24) {
    addBox(0, 0, 0, 15, 15, 15);
    return { ...base, minLen: 2, maxLen: 12, redirectCount: 11, stopCount: 7, railCount: 14, dualChance: 0.18, tripleChance: 0.13 };
  }

  // Unlimited Colossal Legend Progression (Levels 25..∞ -> 12×12×12 up to 15×15×15!)
  const pattern = (level - 25) % 8;
  const mega = level >= 29;

  switch (pattern) {
    case 0: {
      const n = mega ? 15 : 12;
      addBox(0, 0, 0, n, n, n);
      return { ...base, minLen: 2, maxLen: 12, redirectCount: mega ? 11 : 8, stopCount: mega ? 7 : 5, railCount: mega ? 14 : 10, dualChance: 0.18, tripleChance: 0.12 };
    }
    case 1: {
      if (mega) addStar3Axis(12, 4);
      else addCross3D(11, 5, 7);
      return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 5, railCount: 11, dualChance: 0.18, tripleChance: 0.13 };
    }
    case 2: {
      addBox(0, 0, 0, 13, 13, 13);
      return { ...base, minLen: 2, maxLen: 12, redirectCount: 9, stopCount: 6, railCount: 11, dualChance: 0.18, tripleChance: 0.12 };
    }
    case 3: {
      if (mega) addLantern(13, 6, 7, 3);
      else addLantern(11, 5, 7, 3);
      return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 5, railCount: 10, dualChance: 0.18, tripleChance: 0.12 };
    }
    case 4: {
      if (mega) {
        addHollowFrame(12, 3, 6);
      } else {
        addTwinTowers();
      }
      return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 5, railCount: 11, dualChance: 0.18, tripleChance: 0.13 };
    }
    case 5: {
      addDiamondPrism();
      return { ...base, minLen: 2, maxLen: 11, redirectCount: 9, stopCount: 6, railCount: 11, dualChance: 0.2, tripleChance: 0.13 };
    }
    case 6: {
      addFortressBastion(10);
      return { ...base, minLen: 2, maxLen: 12, redirectCount: 10, stopCount: 6, railCount: 12, dualChance: 0.18, tripleChance: 0.13 };
    }
    default: {
      const n = mega ? 14 : 12;
      addBox(0, 0, 0, n, n, n);
      return { ...base, minLen: 2, maxLen: 12, redirectCount: mega ? 10 : 8, stopCount: mega ? 6 : 5, railCount: mega ? 12 : 10, dualChance: 0.18, tripleChance: 0.12 };
    }
  }
}

/**
 * Generates a 100% mathematically solvable 3D Polycube Surface Arrow Maze with:
 * - Proportional grid sizing (small cubes for easy/few arrows -> dense 14×14×14 mega-cubes)
 * - Diverse polycube shapes (Cubes, Prisms, L, T-Arch, Hollow Frames, 3D Crosses, 3-Axis Stars, Lanterns, U-Canyons)
 * - Directional 90° Redirect Pads & Red Stop Barriers
 * - Golden 2-Face Edge Wrap Rails (forcing arrows to glide across 2 faces!)
 * - 1-Head, 2-Head (2-direction), and 3-Head (3-direction fork) arrows!
 */
export function generatePuzzleLevel(level: number, customSeed?: number): PuzzleLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  const seed = customSeed ?? (((safeLevel * 2654435761) % 2147483647) || 1337);
  const spec = buildPolycubeSpec(safeLevel);
  const portalPairs = safeLevel >= 9 ? 2 : safeLevel >= 4 ? 1 : 0;
  return buildPuzzleFromSpec(spec, safeLevel, seed, portalPairs);
}

/** Shared constructive solver-verified builder used by both Campaign levels and Custom Cube Editor levels */
function buildPuzzleFromSpec(
  spec: PolycubeSpec,
  safeLevel: number,
  seed: number,
  targetPortalPairs: number
): PuzzleLevel {
  const rng = createSeededRng(seed);

  // Center voxels around (0, 0, 0)
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const v of spec.voxels) {
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z;
    if (v.z > maxZ) maxZ = v.z;
  }
  const ox = Math.floor((minX + maxX) / 2);
  const oy = Math.floor((minY + maxY) / 2);
  const oz = Math.floor((minZ + maxZ) / 2);

  const voxels = spec.voxels.map((v) => ({ x: v.x - ox, y: v.y - oy, z: v.z - oz }));
  const voxelSet = new Set(voxels.map(voxelKey));
  const maxSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ) + 6;

  const shuffle = <T,>(arr: T[]): T[] => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Enumerate all exterior surface cells
  const allCells: SurfaceCell[] = [];
  for (const v of voxels) {
    for (const n of AXES) {
      if (!voxelSet.has(voxelKey(addV(v, n)))) {
        allCells.push({ voxel: v, normal: n });
      }
    }
  }

  // 1. Place Golden 2-Face Edge Wrap Rails on convex 90° exterior edges
  // Periodically apply Golden Rails across an ENTIRE FACE (every 3rd level from Lv3+: Lv3, 6, 9, 12...)
  // or along FULL CONTINUOUS CUBE EDGES (Lv4, 7, 10...) instead of only scattered single-arrow stubs!
  const edgeRails: EdgeRail[] = [];
  const railSet = new Set<string>();
  const shouldUseFullFaceRail =
    spec.railCount > 0 && (safeLevel >= 3 && safeLevel % 3 === 0);
  const shouldUseFullEdgeRail =
    !shouldUseFullFaceRail && spec.railCount > 0 && safeLevel >= 4 && safeLevel % 3 === 1;

  if (spec.railCount > 0) {
    const candidateEdges: { voxel: Vec3Int; normalA: Vec3Int; normalB: Vec3Int }[] = [];
    const seenEdge = new Set<string>();
    for (const v of voxels) {
      for (let i = 0; i < AXES.length; i++) {
        const nA = AXES[i];
        if (voxelSet.has(voxelKey(addV(v, nA)))) continue;
        for (let j = i + 1; j < AXES.length; j++) {
          const nB = AXES[j];
          if (dotV(nA, nB) !== 0) continue;
          if (voxelSet.has(voxelKey(addV(v, nB)))) continue;
          const k = edgeRailKey(v, nA, nB);
          if (!seenEdge.has(k)) {
            seenEdge.add(k);
            candidateEdges.push({ voxel: v, normalA: nA, normalB: nB });
          }
        }
      }
    }

    if (shouldUseFullFaceRail) {
      // Group convex perimeter edges by exterior face (all 4 borders framing an entire face!)
      const facePerimeterMap = new Map<
        string,
        { normal: Vec3Int; edges: { voxel: Vec3Int; normalA: Vec3Int; normalB: Vec3Int }[] }
      >();
      for (const nFace of AXES) {
        const fk = dirKey(nFace);
        const faceEdges = candidateEdges.filter(
          (e) =>
            (e.normalA.x === nFace.x && e.normalA.y === nFace.y && e.normalA.z === nFace.z) ||
            (e.normalB.x === nFace.x && e.normalB.y === nFace.y && e.normalB.z === nFace.z)
        );
        if (faceEdges.length >= 4) {
          facePerimeterMap.set(fk, { normal: nFace, edges: faceEdges });
        }
      }

      const rankedFaces = shuffle(Array.from(facePerimeterMap.entries())).sort(
        (a, b) => b[1].edges.length - a[1].edges.length
      );
      // Apply to 1 full face on standard showcase rounds, or 2 opposite faces on high Master/Legend rounds (Lv12+)
      const targetFullFaces = safeLevel >= 12 && safeLevel % 6 === 0 ? 2 : 1;
      const pickedFaces: Vec3Int[] = [];

      for (const [fk, entry] of rankedFaces) {
        if (pickedFaces.length >= targetFullFaces) break;
        // If picking a 2nd full face, prefer the opposite face so the two golden frames don't collide on shared edges
        if (
          pickedFaces.length > 0 &&
          pickedFaces.some((pf) => dotV(pf, entry.normal) === 0)
        ) {
          continue;
        }
        pickedFaces.push(entry.normal);
        const groupId = `fullface_${fk}`;
        for (const cand of entry.edges) {
          const rk = edgeRailKey(cand.voxel, cand.normalA, cand.normalB);
          if (railSet.has(rk)) continue;
          railSet.add(rk);
          edgeRails.push({
            id: `rail_${edgeRails.length}`,
            mode: 'edge',
            voxel: cand.voxel,
            normalA: cand.normalA,
            normalB: cand.normalB,
            spanGroup: groupId,
            spanKind: 'full_face',
          });
        }
      }
    } else if (shouldUseFullEdgeRail) {
      // Group convex edges into complete continuous cube edge lines (like classic full-edge golden rails)
      const edgeLineMap = new Map<
        string,
        { voxel: Vec3Int; normalA: Vec3Int; normalB: Vec3Int }[]
      >();
      for (const cand of candidateEdges) {
        const ax = crossV(cand.normalA, cand.normalB);
        // Project voxel onto the two planes perpendicular to the edge axis to uniquely identify the line
        const pA = dotV(cand.voxel, cand.normalA);
        const pB = dotV(cand.voxel, cand.normalB);
        const nKey = [dirKey(cand.normalA), dirKey(cand.normalB)].sort().join('|');
        const lineKey = `${nKey}:${pA}:${pB}:${Math.abs(ax.x)}${Math.abs(ax.y)}${Math.abs(ax.z)}`;
        const arr = edgeLineMap.get(lineKey) ?? [];
        arr.push(cand);
        edgeLineMap.set(lineKey, arr);
      }

      const fullLines = shuffle(
        Array.from(edgeLineMap.entries()).filter(([, segs]) => segs.length >= 2)
      );
      const targetLines = Math.min(2, Math.max(1, Math.floor(spec.railCount / 3)));
      let placedLines = 0;
      for (const [lineKey, segs] of fullLines) {
        if (placedLines >= targetLines) break;
        const groupId = `fulledge_${placedLines}_${lineKey}`;
        for (const cand of segs) {
          const rk = edgeRailKey(cand.voxel, cand.normalA, cand.normalB);
          if (railSet.has(rk)) continue;
          railSet.add(rk);
          edgeRails.push({
            id: `rail_${edgeRails.length}`,
            mode: 'edge',
            voxel: cand.voxel,
            normalA: cand.normalA,
            normalB: cand.normalB,
            spanGroup: groupId,
            spanKind: 'full_edge',
          });
        }
        placedLines++;
      }
    } else {
      const pickedEdgeVoxels = new Set<string>();
      for (const cand of shuffle(candidateEdges)) {
        if (edgeRails.length >= spec.railCount) break;
        // Keep single rails nicely spaced across distinct voxels so they read crisply
        const vk = voxelKey(cand.voxel);
        if (pickedEdgeVoxels.has(vk)) continue;
        pickedEdgeVoxels.add(vk);
        const rk = edgeRailKey(cand.voxel, cand.normalA, cand.normalB);
        railSet.add(rk);
        edgeRails.push({
          id: `rail_${edgeRails.length}`,
          mode: 'edge',
          voxel: cand.voxel,
          normalA: cand.normalA,
          normalB: cand.normalB,
          spanKind: 'single',
        });
      }
    }
  }

  // O(1) swap-pop free cell pool
  const freePool: SurfaceCell[] = allCells.slice();
  const freePos = new Map<string, number>();
  for (let i = 0; i < freePool.length; i++) {
    freePos.set(cellKey(freePool[i]), i);
  }

  const occupied = new Set<string>();
  const occupiedBy = new Map<string, string>();
  const obstacles: SurfaceObstacle[] = [];
  const obstacleMap = new Map<string, SurfaceObstacle>();
  const faceRailMap = new Map<string, EdgeRail>();

  function markBlockedFromArrows(c: SurfaceCell): void {
    const k = cellKey(c);
    if (occupied.has(k)) return;
    occupied.add(k);
    const idx = freePos.get(k);
    if (idx !== undefined) {
      const last = freePool[freePool.length - 1];
      freePool[idx] = last;
      freePos.set(cellKey(last), idx);
      freePool.pop();
      freePos.delete(k);
    }
  }

  function markArrowCell(c: SurfaceCell, arrowId: string): void {
    markBlockedFromArrows(c);
    occupiedBy.set(cellKey(c), arrowId);
  }

  // 2. Place Directional Pads (Redirect, Rotating Spinner, 180° Reflector), 1-Face Golden Rails & Red Stop Gates BEFORE arrows
  const interiorCells = shuffle(
    allCells.filter((c) => {
      // Prefer cells that have at least 3 flat neighbors on the same face so pads sit cleanly inside faces
      let flatNeighbors = 0;
      for (const d of getTangentDirs(c.normal)) {
        const nb = addV(c.voxel, d);
        const wall = addV(addV(c.voxel, c.normal), d);
        if (voxelSet.has(voxelKey(nb)) && !voxelSet.has(voxelKey(wall))) {
          flatNeighbors++;
        }
      }
      return flatNeighbors >= 3;
    })
  );

  const usedObstacleNeighbors = new Set<string>();
  const markObsSpacing = (c: SurfaceCell) => {
    usedObstacleNeighbors.add(cellKey(c));
    for (const d of getTangentDirs(c.normal)) {
      const st = stepOnSurface(c, d, voxelSet);
      usedObstacleNeighbors.add(cellKey(st.next));
    }
  };

  // 2a. Place 1-Face Golden Bidirectional Track Rails (mode: 'face') from Level 3+!
  const targetFaceRails = safeLevel >= 3 ? Math.min(6, Math.max(1, Math.floor(spec.railCount * 0.5))) : 0;
  let placedFaceRails = 0;
  for (const c of interiorCells) {
    if (placedFaceRails >= targetFaceRails) break;
    const ck = cellKey(c);
    if (usedObstacleNeighbors.has(ck) || occupied.has(ck)) continue;
    const tangents = shuffle(getTangentDirs(c.normal));
    const axis = tangents.find((d) => {
      const trA = traceHeadEscapePath(c, d, voxelSet, occupiedBy, obstacleMap, railSet, maxSpan, undefined, faceRailMap);
      const trB = traceHeadEscapePath(c, negV(d), voxelSet, occupiedBy, obstacleMap, railSet, maxSpan, undefined, faceRailMap);
      return trA.clear && trB.clear;
    });
    if (!axis) continue;
    const fRail: EdgeRail = {
      id: `frail_${edgeRails.length}`,
      mode: 'face',
      voxel: c.voxel,
      normalA: c.normal,
      normalB: c.normal,
      axisDir: axis,
    };
    edgeRails.push(fRail);
    faceRailMap.set(ck, fRail);
    markBlockedFromArrows(c);
    markObsSpacing(c);
    placedFaceRails++;
  }

  // 2b. Place Diverse Direction-Change Pads: Fixed 90° Redirect, Rotating 90° Spinner (Level 5+), 180° Reflector (Level 6+)!
  const targetSpinners = safeLevel >= 5 ? Math.max(1, Math.floor(spec.redirectCount * 0.35)) : 0;
  const targetReflects = safeLevel >= 6 ? Math.max(1, Math.floor(spec.redirectCount * 0.25)) : 0;
  const targetRedirects = Math.max(0, spec.redirectCount - targetSpinners - targetReflects);

  let placedRedirects = 0;
  let placedSpinners = 0;
  let placedReflects = 0;

  for (const c of interiorCells) {
    if (placedRedirects >= targetRedirects && placedSpinners >= targetSpinners && placedReflects >= targetReflects) {
      break;
    }
    const ck = cellKey(c);
    if (usedObstacleNeighbors.has(ck) || occupied.has(ck)) continue;

    if (placedSpinners < targetSpinners) {
      const validDirs = shuffle(getTangentDirs(c.normal)).filter((d) =>
        traceHeadEscapePath(c, d, voxelSet, occupiedBy, obstacleMap, railSet, maxSpan, undefined, faceRailMap).clear
      );
      if (validDirs.length === 0) continue;
      const obs: SurfaceObstacle = {
        id: `obs_${obstacles.length}`,
        type: 'spinner',
        cell: c,
        dir: validDirs[0],
      };
      obstacles.push(obs);
      obstacleMap.set(ck, obs);
      markBlockedFromArrows(c);
      markObsSpacing(c);
      placedSpinners++;
    } else if (placedReflects < targetReflects) {
      // Reflector works nicely anywhere on an open face cell
      const obs: SurfaceObstacle = {
        id: `obs_${obstacles.length}`,
        type: 'reflect',
        cell: c,
      };
      obstacles.push(obs);
      obstacleMap.set(ck, obs);
      markBlockedFromArrows(c);
      markObsSpacing(c);
      placedReflects++;
    } else if (placedRedirects < targetRedirects) {
      const validDirs = shuffle(getTangentDirs(c.normal)).filter((d) =>
        traceHeadEscapePath(c, d, voxelSet, occupiedBy, obstacleMap, railSet, maxSpan, undefined, faceRailMap).clear
      );
      if (validDirs.length === 0) continue;
      const obs: SurfaceObstacle = {
        id: `obs_${obstacles.length}`,
        type: 'redirect',
        cell: c,
        dir: validDirs[0],
      };
      obstacles.push(obs);
      obstacleMap.set(ck, obs);
      markBlockedFromArrows(c);
      markObsSpacing(c);
      placedRedirects++;
    }
  }

  // 2c. Place Red Stop Barriers (1st hit stops & unlocks it, next tap sails straight through!)
  const allStopIds = new Set<string>();
  for (const c of interiorCells) {
    if (obstacles.filter((o) => o.type === 'stop').length >= spec.stopCount) break;
    const ck = cellKey(c);
    if (usedObstacleNeighbors.has(ck) || occupied.has(ck)) continue;
    const obs: SurfaceObstacle = {
      id: `obs_${obstacles.length}`,
      type: 'stop',
      cell: c,
    };
    obstacles.push(obs);
    obstacleMap.set(ck, obs);
    allStopIds.add(obs.id);
    markBlockedFromArrows(c);
    markObsSpacing(c);
  }

  // 2d. Place Bidirectional Portal Pairs (Cổng dịch chuyển 2 chiều on 2 DIFFERENT faces!)
  let placedPortalPairs = 0;
  for (let pairIdx = 0; pairIdx < targetPortalPairs; pairIdx++) {
    let cellA: SurfaceCell | null = null;
    let dirA: Vec3Int | null = null;
    let cellB: SurfaceCell | null = null;
    let dirB: Vec3Int | null = null;

    for (const cA of interiorCells) {
      const ckA = cellKey(cA);
      if (usedObstacleNeighbors.has(ckA) || occupied.has(ckA)) continue;
      const dirsA = shuffle(getTangentDirs(cA.normal)).filter(
        (d) =>
          traceHeadEscapePath(cA, d, voxelSet, occupiedBy, obstacleMap, railSet, maxSpan, allStopIds, faceRailMap).clear
      );
      if (dirsA.length === 0) continue;

      // Find partner Portal B on a DIFFERENT face (preferably opposite face!)
      const cBCandidates = interiorCells.filter((cB) => {
        const ckB = cellKey(cB);
        if (ckB === ckA || usedObstacleNeighbors.has(ckB) || occupied.has(ckB)) return false;
        return dotV(cB.normal, cA.normal) !== 1; // strictly different face!
      });
      // Prefer opposite face first
      cBCandidates.sort((a, b) => dotV(a.normal, cA.normal) - dotV(b.normal, cA.normal));

      for (const cB of cBCandidates) {
        const dirsB = shuffle(getTangentDirs(cB.normal)).filter(
          (d) =>
            traceHeadEscapePath(cB, d, voxelSet, occupiedBy, obstacleMap, railSet, maxSpan, allStopIds, faceRailMap).clear
        );
        if (dirsB.length === 0) continue;
        cellA = cA;
        dirA = dirsA[0];
        cellB = cB;
        dirB = dirsB[0];
        break;
      }
      if (cellA && cellB) break;
    }

    if (cellA && dirA && cellB && dirB) {
      const pairId = `portal_pair_${placedPortalPairs}`;
      const obsA: SurfaceObstacle = {
        id: `obs_${obstacles.length}`,
        type: 'portal',
        cell: cellA,
        dir: dirA,
        portalPairId: pairId,
        portalColorIdx: placedPortalPairs % 2,
      };
      obstacles.push(obsA);
      obstacleMap.set(cellKey(cellA), obsA);
      markBlockedFromArrows(cellA);
      markObsSpacing(cellA);

      const obsB: SurfaceObstacle = {
        id: `obs_${obstacles.length}`,
        type: 'portal',
        cell: cellB,
        dir: dirB,
        portalPairId: pairId,
        portalColorIdx: placedPortalPairs % 2,
      };
      obstacles.push(obsB);
      obstacleMap.set(cellKey(cellB), obsB);
      markBlockedFromArrows(cellB);
      markObsSpacing(cellB);
      placedPortalPairs++;
    }
  }

  // Helper to verify ALL heads of a 3-head fork arrow are 100% clear of existing arrows & own body
  const areAllHeadsSolvable = (
    candidateCells: SurfaceCell[],
    candidateHeads: ArrowHeadSpec[]
  ): boolean => {
    const tempOcc = new Map(occupiedBy);
    for (const c of candidateCells) {
      tempOcc.set(cellKey(c), '__self__');
    }
    for (const h of candidateHeads) {
      const tr = traceHeadEscapePath(
        h.cell,
        h.dir,
        voxelSet,
        tempOcc,
        obstacleMap,
        railSet,
        maxSpan,
        allStopIds,
        faceRailMap,
        undefined,
        '__self__'
      );
      if (!tr.clear) return false;
    }
    return true;
  };

  // 3. Constructive Reverse-Order Placement of 1-Head, 2-Head (Dual), and 3-Head (Triple Fork) Arrows!
  const arrows: SurfaceArrowData[] = [];
  let arrowCounter = 0;
  const MAX_ARROWS = 420;

  // 3a. GUARANTEED ACTIVE-INTEGRATION SEEDING:
  // Actively place 1–2 arrows pointing DIRECTLY INTO every Stop, Redirect, Spinner, Reflect, Portal & 1-Face Golden Rail!
  // This guarantees every single obstacle on the cube genuinely impacts gameplay instead of sitting idle as decoration!
  const seedArrowTowardTarget = (
    targetCell: SurfaceCell,
    mustTouchId: string,
    isFaceRail = false
  ): boolean => {
    const incomingDirs = shuffle(getTangentDirs(targetCell.normal));
    for (const inDir of incomingDirs) {
      // Walk 1..3 flat cells upstream opposite to inDir to find a clean headCell aimed straight into targetCell
      let probeCell = targetCell;
      for (let dist = 1; dist <= 3; dist++) {
        const backStep = stepOnSurface(probeCell, negV(inDir), voxelSet);
        if (backStep.foldType !== 'flat') break;
        probeCell = backStep.next;
        const pk = cellKey(probeCell);
        if (occupied.has(pk)) break;

        const tr = traceHeadEscapePath(
          probeCell,
          inDir,
          voxelSet,
          occupiedBy,
          obstacleMap,
          railSet,
          maxSpan,
          allStopIds,
          faceRailMap,
          undefined,
          '__seed__'
        );
        if (!tr.clear) continue;
        const touchesTarget = isFaceRail
          ? tr.touchedRailKeys.includes(mustTouchId)
          : tr.touchedObstacleIds.includes(mustTouchId);
        if (!touchesTarget) continue;

        // Grow a sleek 2..5 cell body behind probeCell without stepping into its own escape ray
        const targetLen = 2 + Math.floor(rng() * 4);
        const walk: SurfaceCell[] = [probeCell];
        const inWalk = new Set<string>([pk]);
        let cur = probeCell;
        let prevStepDir: Vec3Int | null = null;

        for (let s = 1; s < targetLen; s++) {
          const cands: { next: SurfaceCell; stepDir: Vec3Int; w: number }[] = [];
          for (const d of getTangentDirs(cur.normal)) {
            if (s === 1 && dotV(d, inDir) === 1) continue;
            const st = stepOnSurface(cur, d, voxelSet);
            const nk = cellKey(st.next);
            if (occupied.has(nk) || inWalk.has(nk) || tr.rayKeys.has(nk)) continue;
            const w = s === 1 && dotV(d, negV(inDir)) === 1 ? 4.2 : prevStepDir && dotV(d, prevStepDir) !== 1 ? 2.6 : 1.1;
            cands.push({ next: st.next, stepDir: st.exitDir, w });
          }
          if (cands.length === 0) break;
          const sumW = cands.reduce((acc, c) => acc + c.w, 0);
          let r = rng() * sumW;
          let picked = cands[0];
          for (const c of cands) {
            r -= c.w;
            if (r <= 0) {
              picked = c;
              break;
            }
          }
          walk.push(picked.next);
          inWalk.add(cellKey(picked.next));
          cur = picked.next;
          prevStepDir = picked.stepDir;
        }

        if (walk.length < 2) continue;
        const orderedCells = walk.reverse();
        const arrowId = `a_${arrowCounter++}`;
        for (const c of orderedCells) markArrowCell(c, arrowId);
        arrows.push({
          id: arrowId,
          kind: 'single',
          cells: orderedCells,
          headDir: inDir,
          heads: [{ cell: probeCell, dir: inDir }],
        });
        return true;
      }
    }
    return false;
  };

  for (const obs of shuffle(obstacles)) {
    seedArrowTowardTarget(obs.cell, obs.id, false);
  }
  for (const fr of edgeRails) {
    if (fr.mode === 'face') {
      seedArrowTowardTarget({ voxel: fr.voxel, normal: fr.normalA }, fr.id, true);
    }
  }

  const maxAttempts = Math.min(allCells.length * 2, 540);

  for (let attempt = 0; attempt < maxAttempts && arrows.length < MAX_ARROWS; attempt++) {
    if (freePool.length < 2) break;

    let chosenHead: SurfaceCell | null = null;
    let chosenDir: Vec3Int | null = null;
    let chosenRayKeys: Set<string> | null = null;

    const poolLen = freePool.length;
    const tryCell = (cand: SurfaceCell): boolean => {
      const dirs = shuffle(getTangentDirs(cand.normal));
      // Prefer heads whose escape path engages a Stop Gate, Redirect/Spinner/Reflect Pad, or Golden Rail!
      let bestDir: Vec3Int | null = null;
      let bestRay: Set<string> | null = null;
      let bestPriority = -1;

      for (const d of dirs) {
        const res = traceHeadEscapePath(
          cand,
          d,
          voxelSet,
          occupiedBy,
          obstacleMap,
          railSet,
          maxSpan,
          allStopIds,
          faceRailMap
        );
        if (!res.clear) continue;
        const hasBack = getTangentDirs(cand.normal).some((bd) => {
          if (dotV(bd, d) === 1) return false;
          const st = stepOnSurface(cand, bd, voxelSet);
          const bk = cellKey(st.next);
          return !occupied.has(bk) && !res.rayKeys.has(bk) && bk !== cellKey(cand);
        });
        const priority = res.turnsCount * 2 + (res.crossedStop ? 3 : 0);
        if (hasBack && priority > bestPriority) {
          bestDir = d;
          bestRay = res.rayKeys;
          bestPriority = priority;
          if (bestPriority >= 3) break;
        }
      }
      if (bestDir && bestRay) {
        chosenHead = cand;
        chosenDir = bestDir;
        chosenRayKeys = bestRay;
        return true;
      }
      return false;
    };

    const probeCount = Math.min(poolLen, 44);
    for (let p = 0; p < probeCount; p++) {
      const idx = Math.floor(rng() * poolLen);
      if (tryCell(freePool[idx])) break;
    }

    if (!chosenHead) {
      const start = Math.floor(rng() * poolLen);
      for (let i = 0; i < poolLen; i++) {
        if (tryCell(freePool[(start + i) % poolLen])) break;
      }
    }

    if (!chosenHead || !chosenDir || !chosenRayKeys) {
      break;
    }

    const headCell: SurfaceCell = chosenHead;
    const headDir: Vec3Int = chosenDir;
    const rayKeys: Set<string> = chosenRayKeys;

    // Decide whether to attempt a 3-Head Fork ('triple'), 2-Head Bidirectional ('dual'), or Standard ('single')
    const roll = rng();
    const wantTriple = roll < spec.tripleChance && freePool.length >= 6;
    const wantDual = !wantTriple && roll < spec.tripleChance + spec.dualChance && freePool.length >= 3;

    // --- Branch A: Attempt 3-Head / 3-Direction Fork Arrow (T / Y shape) ---
    if (wantTriple) {
      const backStep = stepOnSurface(headCell, negV(headDir), voxelSet);
      const hub = backStep.next;
      const hubK = cellKey(hub);
      if (!occupied.has(hubK) && !rayKeys.has(hubK) && hubK !== cellKey(headCell)) {
        // From hub, find 2 distinct OTHER tangent directions to grow arm2 and arm3
        const usedKeys = new Set<string>([cellKey(headCell), hubK]);
        const armDirs = shuffle(getTangentDirs(hub.normal)).filter((d) => {
          const st = stepOnSurface(hub, d, voxelSet);
          const k = cellKey(st.next);
          return !occupied.has(k) && !usedKeys.has(k) && !rayKeys.has(k);
        });

        if (armDirs.length >= 2) {
          const branchCells: SurfaceCell[] = [headCell, hub];
          const edges: ArrowBranchSegment[] = [{ from: hub, to: headCell }];
          const heads: ArrowHeadSpec[] = [{ cell: headCell, dir: headDir }];

          let armsBuilt = 0;
          for (const d of armDirs) {
            if (armsBuilt >= 2) break;
            const st1 = stepOnSurface(hub, d, voxelSet);
            const k1 = cellKey(st1.next);
            if (occupied.has(k1) || usedKeys.has(k1) || rayKeys.has(k1)) continue;
            usedKeys.add(k1);
            branchCells.push(st1.next);
            edges.push({ from: hub, to: st1.next });

            // Optionally extend branch by 1 more cell for a sleek sweeping fork
            let tipCell = st1.next;
            let tipDir = st1.exitDir;
            if (rng() < 0.45) {
              const st2 = stepOnSurface(st1.next, st1.exitDir, voxelSet);
              const k2 = cellKey(st2.next);
              if (!occupied.has(k2) && !usedKeys.has(k2) && !rayKeys.has(k2)) {
                usedKeys.add(k2);
                branchCells.push(st2.next);
                edges.push({ from: st1.next, to: st2.next });
                tipCell = st2.next;
                tipDir = st2.exitDir;
              }
            }

            heads.push({ cell: tipCell, dir: tipDir });
            armsBuilt++;
          }

          if (armsBuilt === 2 && areAllHeadsSolvable(branchCells, heads)) {
            const arrowId = `a_${arrowCounter++}`;
            for (const c of branchCells) markArrowCell(c, arrowId);
            arrows.push({
              id: arrowId,
              kind: 'triple',
              cells: branchCells,
              edges,
              headDir,
              heads,
            });
            continue;
          }
        }
      }
    }

    // --- Branch B: Irregular Long & Short Tangled Snake (1-Head or 2-Head Dual) ---
    // Creates a dramatic mix of short 2-3 cell blockers, medium 4-6 cell connectors, and long 7-12 cell multi-face serpents!
    const minL = Math.max(2, spec.minLen);
    const dynamicLongCap =
      allCells.length >= 480
        ? Math.max(spec.maxLen, 12)
        : allCells.length >= 180
        ? Math.max(spec.maxLen, 10)
        : allCells.length >= 96
        ? Math.max(spec.maxLen, 8)
        : Math.max(spec.maxLen, 6);

    const lenRoll = rng();
    let targetLen: number;
    let isLongSerpent = false;
    if (wantDual) {
      // Mix short 3-4 cell bridges & sweeping 5-8 cell gradient dual serpents
      const dualMax = Math.min(8, Math.max(4, dynamicLongCap - 2));
      targetLen = lenRoll < 0.45 ? 3 + Math.floor(rng() * 2) : 5 + Math.floor(rng() * Math.max(1, dualMax - 4));
      isLongSerpent = targetLen >= 6;
    } else if (lenRoll < 0.36) {
      // Punchy short 2-3 cell interlocking darts
      targetLen = minL + Math.floor(rng() * 2);
    } else if (lenRoll < 0.68) {
      // Tactical medium 4-6 cell winding arrows
      targetLen = Math.min(dynamicLongCap, 4 + Math.floor(rng() * 3));
    } else {
      // Sweeping tangled 7-12 cell mega-serpents wrapping across corners & faces!
      const longMin = Math.min(dynamicLongCap, 7);
      targetLen = longMin + Math.floor(rng() * Math.max(1, dynamicLongCap - longMin + 1));
      isLongSerpent = true;
    }

    const walk: SurfaceCell[] = [headCell];
    const walkStepDirs: Vec3Int[] = []; // exitDir of each backward step
    const inWalk = new Set<string>([cellKey(headCell)]);

    let curCell: SurfaceCell = headCell;
    let prevStepDir: Vec3Int | null = null;

    for (let step = 1; step < targetLen; step++) {
      const tangentDirs = getTangentDirs(curCell.normal);
      const candidates: { next: SurfaceCell; stepDir: Vec3Int; weight: number }[] = [];

      for (const d of tangentDirs) {
        const stepped = stepOnSurface(curCell, d, voxelSet);
        const nk = cellKey(stepped.next);
        if (occupied.has(nk) || inWalk.has(nk) || rayKeys.has(nk)) continue;

        let weight = 1.0;
        if (step === 1) {
          if (dotV(d, negV(headDir)) === 1) weight = 4.8;
          else if (dotV(d, headDir) === 1) weight = 0.0;
        } else if (prevStepDir) {
          const aligned = dotV(d, prevStepDir) === 1;
          // Long serpents & higher levels bend sharply to weave tightly around short darts!
          weight = aligned ? (isLongSerpent ? 0.95 : 1.15) : isLongSerpent ? 3.85 : 3.2;
        }
        if (stepped.foldType === 'convex') weight *= isLongSerpent ? 1.48 : 1.22;
        if (stepped.foldType === 'concave') weight *= isLongSerpent ? 1.08 : 0.88;

        if (weight > 0) {
          candidates.push({ next: stepped.next, stepDir: stepped.exitDir, weight });
        }
      }

      if (candidates.length === 0) break;

      const totalW = candidates.reduce((s, c) => s + c.weight, 0);
      let r = rng() * totalW;
      let picked = candidates[0];
      for (const c of candidates) {
        r -= c.weight;
        if (r <= 0) {
          picked = c;
          break;
        }
      }

      walk.push(picked.next);
      walkStepDirs.push(picked.stepDir);
      inWalk.add(cellKey(picked.next));
      curCell = picked.next;
      prevStepDir = picked.stepDir;
    }

    if (walk.length < 2) continue;

    const orderedCells = walk.reverse(); // [tail, ..., headCell]
    const arrowId = `a_${arrowCounter++}`;
    for (const c of orderedCells) {
      markArrowCell(c, arrowId);
    }

    let kind: ArrowKind = 'single';
    const heads: ArrowHeadSpec[] = [{ cell: headCell, dir: headDir }];

    // Upgrade to 2-Head Dual Arrow: head 0 is guaranteed clear by construction; player can choose EITHER head to launch!
    if (wantDual && orderedCells.length >= 3 && walkStepDirs.length > 0) {
      const tailCell = orderedCells[0];
      const tailOutDir = walkStepDirs[walkStepDirs.length - 1];
      if (dotV(tailOutDir, tailCell.normal) === 0) {
        kind = 'dual';
        heads.push({ cell: tailCell, dir: tailOutDir });
      }
    }

    arrows.push({
      id: arrowId,
      kind,
      cells: orderedCells,
      headDir,
      heads,
    });
  }

  // Phase 2: Pack any remaining 2-cell straight or bent pockets so every cube is densely woven
  const leftovers = shuffle(freePool);
  for (const c of leftovers) {
    if (arrows.length >= MAX_ARROWS) break;
    const ck = cellKey(c);
    if (occupied.has(ck)) continue;
    let placed = false;
    for (const d of shuffle(getTangentDirs(c.normal))) {
      const res = traceHeadEscapePath(
        c,
        d,
        voxelSet,
        occupiedBy,
        obstacleMap,
        railSet,
        maxSpan,
        allStopIds,
        faceRailMap
      );
      if (!res.clear) continue;
      const backDirs = [
        negV(d),
        ...getTangentDirs(c.normal).filter((bd) => dotV(bd, d) === 0),
      ];
      for (const bd of backDirs) {
        const back = stepOnSurface(c, bd, voxelSet);
        const bk = cellKey(back.next);
        if (!occupied.has(bk) && !res.rayKeys.has(bk) && bk !== ck) {
          const arrowId = `a_${arrowCounter++}`;
          markArrowCell(c, arrowId);
          markArrowCell(back.next, arrowId);
          arrows.push({
            id: arrowId,
            kind: 'single',
            cells: [back.next, c],
            headDir: d,
            heads: [{ cell: c, dir: d }],
          });
          placed = true;
          break;
        }
      }
      if (placed) break;
    }
  }

  // Phase 3: Guarantee-Solvable Advanced Mechanics (Frozen Arrows & Golden Key/Lock Pairs!)
  // Because `arrows` were built in REVERSE peel order (`arrows[N-1]` peels FIRST, `arrows[0]` peels LAST):
  // - Marking arrows in the inner peel slice (`0 .. 0.42*N`) as Frozen or Locked guarantees that
  //   outer arrows peel first without ever deadlocking!
  // - Marking a Golden Key arrow in the outer peel slice (`0.72*N .. N-1`) guarantees it can ALWAYS
  //   be launched before any Locked arrow is needed!
  const totalArrows = arrows.length;
  const reservedIds = new Set<string>();

  if (safeLevel >= 8 && totalArrows >= 18) {
    // Pick 1 outer Key arrow (cannot depend on inner locked arrows!)
    const keyMin = Math.floor(totalArrows * 0.74);
    const keyCandidates = arrows.slice(keyMin).filter((a) => a.kind !== 'triple');
    const lockMax = Math.floor(totalArrows * 0.34);
    const lockCandidates = arrows.slice(0, lockMax).filter((a) => a.kind !== 'triple');

    if (keyCandidates.length > 0 && lockCandidates.length > 0) {
      const keyArrow = keyCandidates[Math.floor(rng() * keyCandidates.length)];
      keyArrow.keyRole = 'key';
      reservedIds.add(keyArrow.id);

      const lockTargetCount = safeLevel >= 13 ? 3 : safeLevel >= 10 ? 2 : 1;
      const pickedLocks = shuffle(lockCandidates).slice(0, Math.min(lockTargetCount, lockCandidates.length));
      for (const lk of pickedLocks) {
        lk.keyRole = 'locked';
        reservedIds.add(lk.id);
      }
    }
  }

  if (safeLevel >= 6 && totalArrows >= 16) {
    const frozenMaxIdx = Math.floor(totalArrows * 0.44);
    const frozenTarget = Math.min(
      8,
      Math.max(2, Math.floor((safeLevel - 4) * 0.55))
    );
    const frozenPool = shuffle(
      arrows.slice(0, frozenMaxIdx).filter((a) => !reservedIds.has(a.id))
    );
    const maxSafeLayers = Math.max(1, Math.min(3, Math.floor(totalArrows * 0.25)));
    let placedFrozen = 0;
    for (const fa of frozenPool) {
      if (placedFrozen >= frozenTarget) break;
      const layers = safeLevel >= 12 ? Math.min(3, maxSafeLayers) : Math.min(2, maxSafeLayers);
      fa.frozenLayers = layers;
      placedFrozen++;
    }
  }

  // Phase 4: Strict Active-Usage Pruning Pass — ZERO dead decorative Stops/Redirects/Spinners/Reflects/Portals/Rails!
  // Trace every arrow's ultimate trajectory (once upstream arrows clear) and prune any obstacle or rail NEVER touched!
  const emptyOcc = new Map<string, string>();
  const usedObstacleIds = new Set<string>();
  const usedPortalPairIds = new Set<string>();
  const usedRailKeys = new Set<string>();

  for (const arrow of arrows) {
    const heads = arrow.heads && arrow.heads.length > 0 ? arrow.heads : [{ cell: arrow.cells[arrow.cells.length - 1], dir: arrow.headDir }];
    for (const h of heads) {
      const tr = traceHeadEscapePath(
        h.cell,
        h.dir,
        voxelSet,
        emptyOcc,
        obstacleMap,
        railSet,
        maxSpan,
        allStopIds,
        faceRailMap,
        undefined,
        arrow.id
      );
      for (const oid of tr.touchedObstacleIds) {
        usedObstacleIds.add(oid);
      }
      for (const rk of tr.touchedRailKeys) {
        usedRailKeys.add(rk);
      }
    }
  }
  for (const o of obstacles) {
    if (o.type === 'portal' && o.portalPairId && usedObstacleIds.has(o.id)) {
      usedPortalPairIds.add(o.portalPairId);
    }
  }

  const activeObstacles = obstacles.filter((o) => {
    if (o.type === 'portal') {
      return Boolean(o.portalPairId && usedPortalPairIds.has(o.portalPairId));
    }
    return usedObstacleIds.has(o.id);
  });

  // Preserve entire continuous Full-Face / Full-Edge golden spans unbroken whenever any arrow uses them!
  const activeSpanGroups = new Set<string>();
  for (const r of edgeRails) {
    if (r.mode !== 'face' && r.spanGroup) {
      if (usedRailKeys.has(edgeRailKey(r.voxel, r.normalA, r.normalB))) {
        activeSpanGroups.add(r.spanGroup);
      }
    }
  }

  const activeEdgeRails = edgeRails.filter((r) => {
    if (r.mode === 'face') {
      return usedRailKeys.has(r.id);
    }
    if (r.spanGroup && activeSpanGroups.has(r.spanGroup)) {
      return true;
    }
    return usedRailKeys.has(edgeRailKey(r.voxel, r.normalA, r.normalB));
  });

  const secondsPerArrow = Math.max(1.6, 4.0 - safeLevel * 0.05);
  const timeLimitSec = Math.max(30, Math.round(arrows.length * secondsPerArrow + 18));

  return {
    level: safeLevel,
    seed,
    shapeName: spec.shapeName,
    difficulty: spec.difficulty,
    gridSummary: spec.gridSummary,
    timeLimitSec,
    voxels,
    arrows,
    obstacles: activeObstacles,
    edgeRails: activeEdgeRails,
  };
}

/** Builds a custom polycube spec from user Cube Editor configuration */
export function generateCustomPuzzle(config: CustomLevelConfig): PuzzleLevel {
  const voxels: Vec3Int[] = [];
  const added = new Set<string>();
  const addBox = (x0: number, y0: number, z0: number, sx: number, sy: number, sz: number) => {
    for (let x = x0; x < x0 + sx; x++) {
      for (let y = y0; y < y0 + sy; y++) {
        for (let z = z0; z < z0 + sz; z++) {
          const v = { x, y, z };
          const k = voxelKey(v);
          if (!added.has(k)) {
            added.add(k);
            voxels.push(v);
          }
        }
      }
    }
  };
  const removeBox = (x0: number, y0: number, z0: number, sx: number, sy: number, sz: number) => {
    const rm = new Set<string>();
    for (let x = x0; x < x0 + sx; x++)
      for (let y = y0; y < y0 + sy; y++)
        for (let z = z0; z < z0 + sz; z++) rm.add(`${x},${y},${z}`);
    for (let i = voxels.length - 1; i >= 0; i--) {
      if (rm.has(voxelKey(voxels[i]))) {
        added.delete(voxelKey(voxels[i]));
        voxels.splice(i, 1);
      }
    }
  };

  let gridSummary = '4×4×4';
  let difficulty: DifficultyTier = 'Normal';
  switch (config.shape) {
    case 'cube3':
      addBox(0, 0, 0, 3, 3, 3);
      gridSummary = '3×3×3';
      difficulty = 'Easy';
      break;
    case 'cube4':
      addBox(0, 0, 0, 4, 4, 4);
      gridSummary = '4×4×4';
      difficulty = 'Normal';
      break;
    case 'cube5':
      addBox(0, 0, 0, 5, 5, 5);
      gridSummary = '5×5×5';
      difficulty = 'Hard';
      break;
    case 'cube6':
      addBox(0, 0, 0, 6, 6, 6);
      gridSummary = '6×6×6';
      difficulty = 'Master';
      break;
    case 'lshape':
      addBox(0, 0, 0, 5, 2, 3);
      addBox(0, 2, 0, 2, 3, 3);
      gridSummary = 'L-5×5×3';
      difficulty = 'Normal';
      break;
    case 'tarch':
      addBox(0, 3, 0, 6, 2, 4);
      addBox(2, 0, 0, 2, 3, 4);
      gridSummary = 'T-6×5×4';
      difficulty = 'Hard';
      break;
    case 'frame':
      addBox(0, 0, 0, 6, 6, 3);
      removeBox(2, 2, 0, 2, 2, 3);
      gridSummary = 'Frame 6×6';
      difficulty = 'Hard';
      break;
    case 'cross':
    default:
      addBox(0, 2, 0, 7, 3, 4);
      addBox(2, 0, 0, 3, 7, 4);
      gridSummary = 'Cross 7×7';
      difficulty = 'Master';
      break;
  }

  const dualChance =
    config.multiHeadDensity === 'high' ? 0.28 : config.multiHeadDensity === 'medium' ? 0.16 : 0.05;
  const tripleChance =
    config.multiHeadDensity === 'high' ? 0.14 : config.multiHeadDensity === 'medium' ? 0.07 : 0;

  // Use effective level >= 6 when redirects/portals are requested so Spinners & Reflectors unlock too!
  const syntheticLevel = Math.max(
    6,
    config.stopCount + config.redirectCount + config.portalPairs * 2 + 2
  );

  const spec: PolycubeSpec = {
    voxels,
    shapeName: config.name.trim() || 'Custom Cube',
    difficulty,
    gridSummary,
    minLen: 2,
    maxLen: 6,
    redirectCount: Math.max(0, Math.min(8, config.redirectCount)),
    stopCount: Math.max(0, Math.min(6, config.stopCount)),
    railCount: Math.max(0, Math.min(8, config.railCount)),
    dualChance,
    tripleChance,
  };

  const puzzle = buildPuzzleFromSpec(
    spec,
    syntheticLevel,
    Math.max(1, Math.floor(config.seed)),
    Math.max(0, Math.min(2, config.portalPairs))
  );

  return {
    ...puzzle,
    level: 0,
    shapeName: config.name.trim() || 'Custom Cube',
  };
}

const VALID_CUSTOM_SHAPES: CustomShapeId[] = [
  'cube3',
  'cube4',
  'cube5',
  'cube6',
  'lshape',
  'tarch',
  'frame',
  'cross',
];

/** Compact URL-safe share code encoder for Cube Editor levels */
export function encodeCustomLevelConfig(config: CustomLevelConfig): string {
  const payload = {
    n: config.name.slice(0, 28),
    s: config.shape,
    k: config.seed,
    st: config.stopCount,
    rd: config.redirectCount,
    pt: config.portalPairs,
    rl: config.railCount,
    mh: config.multiHeadDensity === 'high' ? 2 : config.multiHeadDensity === 'medium' ? 1 : 0,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decodes a Cube Editor share code back into a validated CustomLevelConfig */
export function decodeCustomLevelConfig(code: string): CustomLevelConfig | null {
  try {
    const trimmed = code.trim();
    if (!trimmed) return null;
    // Allow pasting full URL with ?custom=CODE
    let rawCode = trimmed;
    if (trimmed.includes('custom=')) {
      const m = trimmed.match(/custom=([A-Za-z0-9_-]+)/);
      if (m && m[1]) rawCode = m[1];
    }
    const b64 = rawCode.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    const shape = VALID_CUSTOM_SHAPES.includes(parsed.s as CustomShapeId)
      ? (parsed.s as CustomShapeId)
      : 'cube4';
    const mhNum = Number(parsed.mh ?? 1);
    return {
      id: `custom_${Date.now()}`,
      name: typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n.trim().slice(0, 28) : 'Custom Cube',
      shape,
      seed: Math.max(1, Math.floor(Number(parsed.k) || 1337)),
      stopCount: Math.max(0, Math.min(6, Math.floor(Number(parsed.st) || 0))),
      redirectCount: Math.max(0, Math.min(8, Math.floor(Number(parsed.rd) || 0))),
      portalPairs: Math.max(0, Math.min(2, Math.floor(Number(parsed.pt) || 0))),
      railCount: Math.max(0, Math.min(8, Math.floor(Number(parsed.rl) || 0))),
      multiHeadDensity: mhNum === 2 ? 'high' : mhNum === 0 ? 'low' : 'medium',
    };
  } catch {
    return null;
  }
}

/** Deterministic global Daily 3D Cube seeded from YYYY-MM-DD so every player faces the same daily challenge */
export function generateDailyPuzzle(dateKey: string): PuzzleLevel {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = ((hash >>> 0) % 2147483600) + 17;
  // Rotate across signature showcase polycubes (Hollow Frame, Cross Vault, Ziggurat, Twin Cubes, Crown Lantern, U-Canyon, 3-Axis Star)
  const showcaseLevels = [7, 8, 9, 10, 11, 12, 14];
  const chosenLevel = showcaseLevels[seed % showcaseLevels.length];
  const puzzle = generatePuzzleLevel(chosenLevel, seed);
  return {
    ...puzzle,
    isDaily: true,
    dailyDateKey: dateKey,
  };
}

