import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BlockInteractionResult,
  CubeOpacityMode,
  CubeSkinId,
  DifficultyTier,
  EdgeRail,
  PuzzleLevel,
  SurfaceArrowData,
  SurfaceCell,
  SurfaceObstacle,
  ThemeMode,
  Vec3Int,
} from '../types/game';
import {
  checkArrowPath,
  EscapeTraceResult,
  findClearHeadIndex,
  getFreeArrows,
  rotateDirOnFace,
  voxelKey,
} from './levelGenerator';

export interface BoardUndoSnapshot {
  remainingIds: string[];
  frozenEntries: [string, number][];
  locksActive: boolean;
  stopStates?: [string, number][];
  spinnerDirs?: [string, Vec3Int][];
}

// Pre-allocated math & color helpers — zero GC inside animation loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cC = new THREE.Color();
const _cTarget = new THREE.Color();
const _zeroScaleMat = new THREE.Matrix4().makeScale(0, 0, 0);

// Sleek, ultra-smooth fine-line ribbon arrow proportions crisp from 3x3x3 mini cubes to 14x14x14 mega-cubes
const SURFACE_OFFSET = 0.036;
const TUBE_RADIUS = 0.052;
const HEAD_INSET = 0.14;
const FILLET_RADIUS = 0.21;

// Distinct high-contrast luminous arrow palette legible across all 6 colored Rubik faces
const COLOR_SINGLE = new THREE.Color(0xf8fbff); // 1-head: Luminous Pure White
const COLOR_DUAL = new THREE.Color(0x2ef2ff); // 2-head fallback
const COLOR_DUAL_BLUE = new THREE.Color(0x22d3ee); // 2-head gradient start: Chill Aqua-Blue
const COLOR_DUAL_MID = new THREE.Color(0x5eead4); // 2-head gradient mid: Silky Mint-Teal
const COLOR_DUAL_YELLOW = new THREE.Color(0xfde047); // 2-head gradient end: Warm Chill Sun-Yellow
const COLOR_DUAL_INK_BLUE = new THREE.Color(0x0284c7); // Ink skin dual gradient start
const COLOR_DUAL_INK_MID = new THREE.Color(0x14b8a6); // Ink skin dual gradient mid
const COLOR_DUAL_INK_YELLOW = new THREE.Color(0xf59e0b); // Ink skin dual gradient end
const COLOR_TRIPLE = new THREE.Color(0xffd23f); // 3-head (3 hướng): Radiant Solar Gold
const COLOR_YELLOW = new THREE.Color(1.45, 1.32, 0.22); // Hover / Drag
const COLOR_YELLOW_FLY = new THREE.Color(1.75, 1.55, 0.28); // Flying launch
const COLOR_GREEN = new THREE.Color(0.28, 1.38, 0.65); // Hint / X-Ray
const COLOR_RED = new THREE.Color(1.5, 0.24, 0.36); // Blocked collision flash
const COLOR_ORANGE_BOMB = new THREE.Color(1.65, 0.56, 0.14); // Bomb hover
const COLOR_CYAN_PARTICLE = new THREE.Color(0x38e8ff);
const COLOR_ICE_TINT = new THREE.Color(0x7dd3fc);
const COLOR_GOLD_KEY = new THREE.Color(0xfacc15);
const COLOR_STOP_ACTIVE = new THREE.Color(0xff244e);
const COLOR_STOP_ACTIVE_EMISSIVE = new THREE.Color(0xd9143b);
const COLOR_STOP_OPEN = new THREE.Color(0x10b981);
const COLOR_STOP_OPEN_EMISSIVE = new THREE.Color(0x059669);
const COLOR_STOP_FLASH = new THREE.Color(0xff9bb0);

interface SkinPalette {
  single: THREE.Color;
  dual: THREE.Color;
  triple: THREE.Color;
  hover: THREE.Color;
  fly: THREE.Color;
  bodyEmissive: number;
  headEmissive: number;
  crystalDark?: number;
  crystalLight?: number;
  crystalEmissive?: number;
  crystalOpacity?: number;
  edgeColor?: number;
  gridColor?: number;
  bgDark?: number;
  bgLight?: number;
}

const SKIN_PALETTES: Record<CubeSkinId, SkinPalette> = {
  neon: {
    single: COLOR_SINGLE,
    dual: COLOR_DUAL,
    triple: COLOR_TRIPLE,
    hover: COLOR_YELLOW,
    fly: COLOR_YELLOW_FLY,
    bodyEmissive: 0.56,
    headEmissive: 0.68,
  },
  ink: {
    single: new THREE.Color(0x111827),
    dual: new THREE.Color(0x0284c7),
    triple: new THREE.Color(0xd97706),
    hover: new THREE.Color(0x2563eb),
    fly: new THREE.Color(0x06b6d4),
    bodyEmissive: 0.08,
    headEmissive: 0.12,
    crystalDark: 0xeaf2fc,
    crystalLight: 0xf6faff,
    crystalEmissive: 0xbfd4ee,
    crystalOpacity: 0.95,
    edgeColor: 0x64748b,
    gridColor: 0x94a3b8,
    bgDark: 0xdbeafe,
    bgLight: 0xeef5ff,
  },
  arctic: {
    single: new THREE.Color(0x38bdf8),
    dual: new THREE.Color(0x2dd4bf),
    triple: new THREE.Color(0xf0f9ff),
    hover: new THREE.Color(0xfef08a),
    fly: new THREE.Color(0xa5f3fc),
    bodyEmissive: 0.58,
    headEmissive: 0.72,
    crystalDark: 0x164e63,
    crystalLight: 0x0e7490,
    crystalEmissive: 0x083344,
    crystalOpacity: 0.92,
    edgeColor: 0xbae6fd,
    gridColor: 0x38bdf8,
    bgDark: 0x071a29,
    bgLight: 0xe0f7ff,
  },
  luxury: {
    single: new THREE.Color(0xfbbf24),
    dual: new THREE.Color(0xfef3c7),
    triple: new THREE.Color(0xfb7185),
    hover: new THREE.Color(1.6, 1.38, 0.45),
    fly: new THREE.Color(1.8, 1.55, 0.55),
    bodyEmissive: 0.52,
    headEmissive: 0.66,
    crystalDark: 0x15151a,
    crystalLight: 0x22222b,
    crystalEmissive: 0x09090d,
    crystalOpacity: 0.95,
    edgeColor: 0xf59e0b,
    gridColor: 0x78350f,
    bgDark: 0x09090d,
    bgLight: 0x181820,
  },
  legendary: {
    single: new THREE.Color(0xfde047), // Radiant 24K Solar Gold
    dual: new THREE.Color(0x22f5ff), // Celestial Aurora Cyan
    triple: new THREE.Color(0xff5ec4), // Mythic Prism Rose-Gold
    hover: new THREE.Color(1.85, 1.55, 0.45),
    fly: new THREE.Color(2.0, 1.75, 0.55),
    bodyEmissive: 0.72,
    headEmissive: 0.88,
    crystalDark: 0x1a1033,
    crystalLight: 0x26174a,
    crystalEmissive: 0x2a144d,
    crystalOpacity: 0.94,
    edgeColor: 0xfde047,
    gridColor: 0xa855f7,
    bgDark: 0x0b0718,
    bgLight: 0x1e1338,
  },
};

interface TierAtmosphere {
  crystalDark: number;
  crystalEmissive: number;
  crystalLight: number;
  edge: number;
  ambientStops: [number, number, number];
  hemiSkyStops: [number, number, number];
  hemiGroundStops: [number, number, number];
  fillStops: [number, number, number];
  rimStops: [number, number, number];
  bgDarkStops: [number, number, number];
  bgLightStops: [number, number, number];
  starColor: number;
  glowTint: number;
}

const TIER_ATMOSPHERE: Record<DifficultyTier, TierAtmosphere> = {
  Easy: {
    crystalDark: 0x262163,
    crystalEmissive: 0x151042,
    crystalLight: 0x393488,
    edge: 0xb79cff,
    ambientStops: [0x7c8cf8, 0xa78bfa, 0x60a5fa],
    hemiSkyStops: [0xdbeafe, 0xe9d5ff, 0xcffafe],
    hemiGroundStops: [0x1b1546, 0x251754, 0x14224a],
    fillStops: [0x818cf8, 0x67e8f9, 0xa855f7],
    rimStops: [0xc084fc, 0x60a5fa, 0xf472b6],
    bgDarkStops: [0x0d1228, 0x141130, 0x0b172c],
    bgLightStops: [0xeef2ff, 0xf3efff, 0xebf5ff],
    starColor: 0xc4b5fd,
    glowTint: 0x8b5cf6,
  },
  Normal: {
    crystalDark: 0x1c2d6e,
    crystalEmissive: 0x0e1945,
    crystalLight: 0x2c4294,
    edge: 0x93c5fd,
    ambientStops: [0x38bdf8, 0x6366f1, 0x2dd4bf],
    hemiSkyStops: [0xe0f2fe, 0xdbeafe, 0xccfbf1],
    hemiGroundStops: [0x0f1f48, 0x171c4f, 0x0c2b3d],
    fillStops: [0x38bdf8, 0x818cf8, 0x34d399],
    rimStops: [0x60a5fa, 0xa78bfa, 0x22d3ee],
    bgDarkStops: [0x09162b, 0x0f1530, 0x081e2a],
    bgLightStops: [0xeaf4ff, 0xedf1ff, 0xe8faf7],
    starColor: 0x7dd3fc,
    glowTint: 0x3b82f6,
  },
  Hard: {
    crystalDark: 0x3b1e68,
    crystalEmissive: 0x200e40,
    crystalLight: 0x4f2b8a,
    edge: 0xd8b4fe,
    ambientStops: [0xc084fc, 0xf472b6, 0x818cf8],
    hemiSkyStops: [0xf3e8ff, 0xfce7f3, 0xe0e7ff],
    hemiGroundStops: [0x29114a, 0x38123c, 0x1c144a],
    fillStops: [0xa855f7, 0xf43f5e, 0x6366f1],
    rimStops: [0xf472b6, 0xc084fc, 0x38bdf8],
    bgDarkStops: [0x150e2b, 0x1f0e2c, 0x10132e],
    bgLightStops: [0xf5eeff, 0xfef0f7, 0xeeefff],
    starColor: 0xe879f9,
    glowTint: 0xc026d3,
  },
  Master: {
    crystalDark: 0x46195c,
    crystalEmissive: 0x260c38,
    crystalLight: 0x5f267f,
    edge: 0xf0abfc,
    ambientStops: [0xe879f9, 0xfb923c, 0xa855f7],
    hemiSkyStops: [0xfae8ff, 0xffedd5, 0xede9fe],
    hemiGroundStops: [0x310f42, 0x3b172c, 0x1f1145],
    fillStops: [0xd946ef, 0xf59e0b, 0x8b5cf6],
    rimStops: [0xfbbf24, 0xf472b6, 0xc084fc],
    bgDarkStops: [0x190d2a, 0x221126, 0x140e2d],
    bgLightStops: [0xf9efff, 0xfff3eb, 0xf2edff],
    starColor: 0xf5d0fe,
    glowTint: 0xe879f9,
  },
  Legend: {
    crystalDark: 0x14335e,
    crystalEmissive: 0x0a1c38,
    crystalLight: 0x1d487e,
    edge: 0x67e8f9,
    ambientStops: [0x22d3ee, 0x34d399, 0xa78bfa],
    hemiSkyStops: [0xcffafe, 0xd1fae5, 0xede9fe],
    hemiGroundStops: [0x09243b, 0x0a2e2c, 0x1a1545],
    fillStops: [0x06b6d4, 0x10b981, 0x8b5cf6],
    rimStops: [0x34d399, 0x38bdf8, 0xf472b6],
    bgDarkStops: [0x071829, 0x072025, 0x10132c],
    bgLightStops: [0xe8f9ff, 0xe8fcf5, 0xf0efff],
    starColor: 0x67e8f9,
    glowTint: 0x06b6d4,
  },
};

interface RubikLevelPalette {
  /** 6 face colors ordered: [+X, -X, +Y, -Y, +Z, -Z] */
  darkFaces: [number, number, number, number, number, number];
  lightFaces: [number, number, number, number, number, number];
  edgeDark: number;
  edgeLight: number;
  gridDark: number;
  gridLight: number;
  ambientStops: [number, number, number];
  hemiSkyStops: [number, number, number];
  hemiGroundStops: [number, number, number];
  fillStops: [number, number, number];
  rimStops: [number, number, number];
  bgDarkStops: [number, number, number];
  bgLightStops: [number, number, number];
  starColor: number;
}

/** 5 rich 6-face Jewel Rubik palettes rotating every level so cubes are vividly colorful instead of monochrome purple */
const RUBIK_LEVEL_PALETTES: RubikLevelPalette[] = [
  // 0: Classic Prism Rubik (Sapphire, Emerald, Amber, Ruby, Ocean Teal, Royal Indigo)
  {
    darkFaces: [0x1d4ed8, 0x059669, 0xd97706, 0xbe123c, 0x0f766e, 0x4338ca],
    lightFaces: [0x2563eb, 0x10b981, 0xf59e0b, 0xe11d48, 0x0d9488, 0x4f46e5],
    edgeDark: 0xe2e8f0,
    edgeLight: 0x1e293b,
    gridDark: 0x94a3b8,
    gridLight: 0x475569,
    ambientStops: [0x60a5fa, 0x34d399, 0xfbbf24],
    hemiSkyStops: [0xe0f2fe, 0xd1fae5, 0xfef3c7],
    hemiGroundStops: [0x0f1f3d, 0x0a2e2a, 0x2c1b12],
    fillStops: [0x38bdf8, 0x10b981, 0xf59e0b],
    rimStops: [0x60a5fa, 0xfb7185, 0x2dd4bf],
    bgDarkStops: [0x091526, 0x081e24, 0x141726],
    bgLightStops: [0xedf5ff, 0xeafbf4, 0xfff8eb],
    starColor: 0xbae6fd,
  },
  // 1: Tropical Coral & Lagoon (Turquoise, Coral Red, Sunset Gold, Cobalt, Jade, Tangerine)
  {
    darkFaces: [0x0284c7, 0xe11d48, 0xea580c, 0x0d9488, 0x15803d, 0x1d4ed8],
    lightFaces: [0x0ea5e9, 0xf43f5e, 0xf97316, 0x14b8a6, 0x22c55e, 0x2563eb],
    edgeDark: 0xfef3c7,
    edgeLight: 0x0f172a,
    gridDark: 0x7dd3fc,
    gridLight: 0x334155,
    ambientStops: [0x22d3ee, 0xfb923c, 0x34d399],
    hemiSkyStops: [0xcffafe, 0xffedd5, 0xd1fae5],
    hemiGroundStops: [0x0b2638, 0x331912, 0x0b2c26],
    fillStops: [0x06b6d4, 0xf97316, 0x22c55e],
    rimStops: [0xfb7185, 0x38bdf8, 0xfbbf24],
    bgDarkStops: [0x071a26, 0x1b121c, 0x08211f],
    bgLightStops: [0xe6f9ff, 0xfff3ec, 0xe9fcf3],
    starColor: 0x67e8f9,
  },
  // 2: Botanical Forest & Amber (Forest Emerald, Warm Terracotta, Golden Ochre, Deep Marine, Moss, Crimson)
  {
    darkFaces: [0x047857, 0xc2410c, 0xb45309, 0x0369a1, 0x3f6212, 0x9f1239],
    lightFaces: [0x059669, 0xea580c, 0xd97706, 0x0284c7, 0x4d7c0f, 0xbe123c],
    edgeDark: 0xd1fae5,
    edgeLight: 0x1e293b,
    gridDark: 0x6ee7b7,
    gridLight: 0x475569,
    ambientStops: [0x34d399, 0xfbbf24, 0x38bdf8],
    hemiSkyStops: [0xd1fae5, 0xfef3c7, 0xe0f2fe],
    hemiGroundStops: [0x0a2920, 0x2c1b0e, 0x0c2138],
    fillStops: [0x10b981, 0xf59e0b, 0x0ea5e9],
    rimStops: [0x4ade80, 0xfb923c, 0x38bdf8],
    bgDarkStops: [0x071f1a, 0x1a1710, 0x081929],
    bgLightStops: [0xebfdf5, 0xfffbeb, 0xedf6ff],
    starColor: 0x6ee7b7,
  },
  // 3: Cobalt, Citrus & Berry (Deep Cobalt, Citrus Lime, Raspberry Rose, Cerulean, Marigold, Teal)
  {
    darkFaces: [0x1e40af, 0x4d7c0f, 0xbe185d, 0x0284c7, 0xca8a04, 0x0f766e],
    lightFaces: [0x2563eb, 0x65a30d, 0xdb2777, 0x0ea5e9, 0xeab308, 0x14b8a6],
    edgeDark: 0xe0f2fe,
    edgeLight: 0x0f172a,
    gridDark: 0x93c5fd,
    gridLight: 0x334155,
    ambientStops: [0x3b82f6, 0x84cc16, 0xf472b6],
    hemiSkyStops: [0xdbeafe, 0xecfccb, 0xfce7f3],
    hemiGroundStops: [0x0f1c40, 0x1a2b0d, 0x331028],
    fillStops: [0x60a5fa, 0xa3e635, 0xec4899],
    rimStops: [0x22d3ee, 0xfacc15, 0xf43f5e],
    bgDarkStops: [0x0a142b, 0x101d15, 0x1c0f22],
    bgLightStops: [0xeff6ff, 0xf4fce9, 0xfdf2f8],
    starColor: 0x93c5fd,
  },
  // 4: Sunset Ruby & Glacier (Glacier Cyan, Ruby Red, Royal Teal, Warm Copper, Navy Blue, Mint)
  {
    darkFaces: [0x0891b2, 0xb91c1c, 0x0f766e, 0xc2410c, 0x1d4ed8, 0x047857],
    lightFaces: [0x06b6d4, 0xdc2626, 0x14b8a6, 0xea580c, 0x2563eb, 0x10b981],
    edgeDark: 0xf1f5f9,
    edgeLight: 0x1e293b,
    gridDark: 0x67e8f9,
    gridLight: 0x475569,
    ambientStops: [0x06b6d4, 0xf87171, 0x34d399],
    hemiSkyStops: [0xcffafe, 0xfee2e2, 0xd1fae5],
    hemiGroundStops: [0x0a2533, 0x331318, 0x0a2b24],
    fillStops: [0x22d3ee, 0xef4444, 0x10b981],
    rimStops: [0x38bdf8, 0xfb923c, 0x2dd4bf],
    bgDarkStops: [0x071a26, 0x1f1018, 0x08201e],
    bgLightStops: [0xe8f9ff, 0xfff1f2, 0xecfdf5],
    starColor: 0xa5f3fc,
  },
];

function faceIndexFromNormal(nx: number, ny: number, nz: number): number {
  if (nx > 0.5) return 0; // +X
  if (nx < -0.5) return 1; // -X
  if (ny > 0.5) return 2; // +Y
  if (ny < -0.5) return 3; // -Y
  if (nz > 0.5) return 4; // +Z
  return 5; // -Z
}

interface SpinePoint {
  pos: THREE.Vector3;
  normal: THREE.Vector3;
  arc: number;
  jump?: boolean;
}

interface StaticSegTransform {
  a: THREE.Vector3;
  b: THREE.Vector3;
}

interface StaticHeadTransform {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  normal: THREE.Vector3;
}

interface ArrowEntity {
  data: SurfaceArrowData;
  // Base idle spine (for single & dual linear ribbons)
  baseSpine: SpinePoint[];
  bodyLen: number;
  // Active runtime spine (switches dynamically to curved redirect/rail runway on launch or reversed dual launch!)
  activeSpine: SpinePoint[];
  activeBodyLen: number;
  activeHeadIndex: number;
  // Static geometry for branched 3-head fork arrows (rendered crisp when idle/bouncing)
  staticSegs: StaticSegTransform[];
  staticJoints: THREE.Vector3[];
  staticHeads: StaticHeadTransform[];
  headWorldPositions: THREE.Vector3[];
  headDirVecs: THREE.Vector3[];
  headNormalVecs: THREE.Vector3[];
  // Contiguous slot ranges inside the 4 pooled InstancedMeshes
  segStart: number;
  segCap: number;
  activeSegCount: number;
  jointStart: number;
  jointCap: number;
  activeJointCount: number;
  headStart: number;
  headCount: number;
  hitStart: number;
  hitCount: number;
  // Dynamic physics & visual state
  state: 'idle' | 'dragging' | 'flying' | 'bouncing' | 'exploding';
  offset: number;
  lastRenderedOffset: number;
  lastRenderedScale: number;
  lastRenderedHover: number;
  lastColorKey: number;
  velocity: number;
  flyTime: number;
  bouncePhase: number;
  bounceDist: number;
  bounceDirVec: THREE.Vector3;
  flashTimer: number;
  xrayGlow: number;
  entranceScale: number;
  hoverBoost: number;
  removed: boolean;
  // Advanced status mechanics (Frozen ice layers & Golden Key/Lock)
  frozenRemaining: number;
  iceShellGroup: THREE.Group | null;
  keyBadgeGroup: THREE.Group | null;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  age: number;
  maxAge: number;
  color: THREE.Color;
}

interface Shockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface StopEntity {
  id: string;
  obstacle: SurfaceObstacle;
  group: THREE.Group;
  capGroup: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
  /** 0 = raised RED STOP blocking arrows; >0 = lowered GREEN open for N arrow clears */
  openMovesLeft: number;
  liftY: number;
  flashTimer: number;
}

interface SpinnerEntity {
  id: string;
  obstacle: SurfaceObstacle;
  group: THREE.Group;
  dialGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  initialDir: Vec3Int;
  currentDir: Vec3Int;
  spinAngle: number;
  targetSpinAngle: number;
  flashTimer: number;
}

interface PortalEntity {
  id: string;
  pairId: string;
  colorIdx: number;
  group: THREE.Group;
  vortexMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  pos: THREE.Vector3;
}

export interface ArrowEngineCallbacks {
  onBlockResult: (result: BlockInteractionResult) => void;
  onHoverArrow?: () => void;
  onDragTick?: () => void;
  onToggleStop?: (disarmed: boolean) => void;
  onRotateSpinner?: () => void;
  onWebGLContextLost?: () => void;
  onWebGLContextRestored?: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createGlowPlaneTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.13)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function cellWorldCenter(c: SurfaceCell, offset = SURFACE_OFFSET): THREE.Vector3 {
  return new THREE.Vector3(
    c.voxel.x + c.normal.x * (0.5 + offset),
    c.voxel.y + c.normal.y * (0.5 + offset),
    c.voxel.z + c.normal.z * (0.5 + offset)
  );
}

function sampleTriCycle(stops: [number, number, number], phase: number, out: THREE.Color): THREE.Color {
  const norm = ((phase % 3) + 3) % 3;
  const idx = Math.floor(norm);
  const frac = norm - idx;
  const smooth = frac * frac * (3 - 2 * frac);
  _cA.setHex(stops[idx % 3]);
  _cB.setHex(stops[(idx + 1) % 3]);
  return out.copy(_cA).lerp(_cB, smooth);
}

/** Inserts convex/concave corner intermediate point between two adjacent surface cells on different faces */
function pushTransitionPoint(
  controlPts: { pos: THREE.Vector3; normal: THREE.Vector3 }[],
  prev: SurfaceCell,
  curr: SurfaceCell
): void {
  const sameNormal =
    prev.normal.x === curr.normal.x &&
    prev.normal.y === curr.normal.y &&
    prev.normal.z === curr.normal.z;
  if (sameNormal) return;

  const sameVoxel =
    prev.voxel.x === curr.voxel.x &&
    prev.voxel.y === curr.voxel.y &&
    prev.voxel.z === curr.voxel.z;
  const avgNorm = new THREE.Vector3(
    prev.normal.x + curr.normal.x,
    prev.normal.y + curr.normal.y,
    prev.normal.z + curr.normal.z
  ).normalize();

  if (sameVoxel) {
    const corner = new THREE.Vector3(
      curr.voxel.x + (prev.normal.x + curr.normal.x) * (0.5 + SURFACE_OFFSET),
      curr.voxel.y + (prev.normal.y + curr.normal.y) * (0.5 + SURFACE_OFFSET),
      curr.voxel.z + (prev.normal.z + curr.normal.z) * (0.5 + SURFACE_OFFSET)
    );
    controlPts.push({ pos: corner, normal: avgNorm });
  } else {
    const crease = new THREE.Vector3(
      prev.voxel.x + prev.normal.x * (0.5 + SURFACE_OFFSET) - curr.normal.x * (0.5 - SURFACE_OFFSET),
      prev.voxel.y + prev.normal.y * (0.5 + SURFACE_OFFSET) - curr.normal.y * (0.5 - SURFACE_OFFSET),
      prev.voxel.z + prev.normal.z * (0.5 + SURFACE_OFFSET) - curr.normal.z * (0.5 - SURFACE_OFFSET)
    );
    controlPts.push({ pos: crease, normal: avgNorm });
  }
}

/** Converts raw control points into a corner-filleted cumulative-arc SpinePoint array (respecting zero-bridge portal jumps) */
function filletControlPoints(
  controlPts: { pos: THREE.Vector3; normal: THREE.Vector3; jump?: boolean }[]
): SpinePoint[] {
  const smoothPts: { pos: THREE.Vector3; normal: THREE.Vector3; jump?: boolean }[] = [];
  if (controlPts.length <= 2) {
    smoothPts.push(...controlPts);
  } else {
    smoothPts.push(controlPts[0]);
    for (let i = 1; i < controlPts.length - 1; i++) {
      const prev = controlPts[i - 1];
      const curr = controlPts[i];
      const next = controlPts[i + 1];

      if (curr.jump || next.jump) {
        smoothPts.push(curr);
        continue;
      }

      const inVec = curr.pos.clone().sub(prev.pos);
      const outVec = next.pos.clone().sub(curr.pos);
      const inLen = inVec.length();
      const outLen = outVec.length();

      if (inLen > 0.05 && outLen > 0.05 && inLen < 1.35 && outLen < 1.35) {
        const inDir = inVec.clone().divideScalar(inLen);
        const outDir = outVec.clone().divideScalar(outLen);
        const dot = inDir.dot(outDir);

        if (dot < 0.92) {
          const r = Math.min(FILLET_RADIUS, inLen * 0.4, outLen * 0.4);
          const pA = curr.pos.clone().addScaledVector(inDir, -r);
          const pB = curr.pos.clone().addScaledVector(outDir, r);
          // 5-point smooth quadratic Bezier corner arc for silky fluid arrow bends
          for (let step = 0; step <= 4; step++) {
            const t = step / 4;
            const omt = 1 - t;
            const pt = pA
              .clone()
              .multiplyScalar(omt * omt)
              .addScaledVector(curr.pos, 2 * omt * t)
              .addScaledVector(pB, t * t);
            smoothPts.push({ pos: pt, normal: curr.normal.clone() });
          }
          continue;
        }
      }
      smoothPts.push(curr);
    }
    smoothPts.push(controlPts[controlPts.length - 1]);
  }

  const spine: SpinePoint[] = [];
  let acc = 0;
  for (let i = 0; i < smoothPts.length; i++) {
    if (i > 0) {
      if (smoothPts[i].jump) {
        acc += 0.008;
      } else {
        const d = smoothPts[i].pos.distanceTo(smoothPts[i - 1].pos);
        if (d < 0.002) continue;
        acc += d;
      }
    }
    spine.push({
      pos: smoothPts[i].pos,
      normal: smoothPts[i].normal,
      arc: acc,
      jump: smoothPts[i].jump,
    });
  }
  return spine;
}

/**
 * Builds a smooth filleted spine for an ordered cell chain + optional curved escape path
 * (following 90° redirect pads, spinners, 180° reflectors, portals AND golden rails before shooting 24u into space!)
 */
function buildLinearSpineWithRunway(
  orderedCells: SurfaceCell[],
  headDir: Vec3Int,
  tailExtendDir: Vec3Int | null,
  escapeTrace?: EscapeTraceResult
): { spine: SpinePoint[]; bodyLen: number } {
  const bodyCtrl: { pos: THREE.Vector3; normal: THREE.Vector3; jump?: boolean }[] = [];

  for (let i = 0; i < orderedCells.length; i++) {
    const c = orderedCells[i];
    const p = cellWorldCenter(c);
    const n = new THREE.Vector3(c.normal.x, c.normal.y, c.normal.z);

    if (i === 0) {
      if (tailExtendDir) {
        const td = new THREE.Vector3(tailExtendDir.x, tailExtendDir.y, tailExtendDir.z).normalize();
        bodyCtrl.push({ pos: p.clone().addScaledVector(td, 0.22), normal: n });
        bodyCtrl.push({ pos: p, normal: n });
      } else if (orderedCells.length >= 2) {
        const nextP = cellWorldCenter(orderedCells[1]);
        const sameNormal =
          c.normal.x === orderedCells[1].normal.x &&
          c.normal.y === orderedCells[1].normal.y &&
          c.normal.z === orderedCells[1].normal.z;
        if (sameNormal) {
          const back = p.clone().sub(nextP).normalize();
          bodyCtrl.push({ pos: p.clone().addScaledVector(back, 0.14), normal: n });
        } else {
          bodyCtrl.push({ pos: p, normal: n });
        }
      } else {
        bodyCtrl.push({ pos: p, normal: n });
      }
    } else {
      pushTransitionPoint(bodyCtrl, orderedCells[i - 1], c);
      bodyCtrl.push({ pos: p, normal: n });
    }
  }

  const headCell = orderedCells[orderedCells.length - 1];
  const headDirVec = new THREE.Vector3(headDir.x, headDir.y, headDir.z).normalize();
  const headNormVec = new THREE.Vector3(headCell.normal.x, headCell.normal.y, headCell.normal.z).normalize();
  const headBase = bodyCtrl[bodyCtrl.length - 1].pos.clone().addScaledVector(headDirVec, 0.22);
  bodyCtrl.push({ pos: headBase, normal: headNormVec });

  const bodySpine = filletControlPoints(bodyCtrl);
  const bodyLen = Math.max(0.35, bodySpine[bodySpine.length - 1]?.arc ?? 0.35);

  // Build escape runway continuation (curved through redirects/rails & instant jump across portal pairs!)
  const runwayCtrl: { pos: THREE.Vector3; normal: THREE.Vector3; jump?: boolean }[] = [
    { pos: headBase.clone(), normal: headNormVec.clone() },
  ];

  let prevCell = headCell;
  let exitDirVec = headDirVec.clone();
  let exitNormVec = headNormVec.clone();
  const portalJumpSet = new Set(escapeTrace?.portalJumpIndices ?? []);

  if (escapeTrace && escapeTrace.pathCells.length > 0) {
    for (let i = 0; i < escapeTrace.pathCells.length; i++) {
      const pc = escapeTrace.pathCells[i];
      const isJump = i > 0 && portalJumpSet.has(i - 1);
      if (!isJump) {
        pushTransitionPoint(runwayCtrl, prevCell, pc);
      }
      runwayCtrl.push({
        pos: cellWorldCenter(pc),
        normal: new THREE.Vector3(pc.normal.x, pc.normal.y, pc.normal.z),
        jump: isJump || undefined,
      });
      prevCell = pc;
    }
    exitDirVec.set(escapeTrace.exitDir.x, escapeTrace.exitDir.y, escapeTrace.exitDir.z).normalize();
    exitNormVec.set(escapeTrace.exitCell.normal.x, escapeTrace.exitCell.normal.y, escapeTrace.exitCell.normal.z).normalize();
  }

  const lastPos = runwayCtrl[runwayCtrl.length - 1].pos;
  runwayCtrl.push({
    pos: lastPos.clone().addScaledVector(exitDirVec, 24.0),
    normal: exitNormVec,
  });

  const runwaySpine = filletControlPoints(runwayCtrl);
  const combined: SpinePoint[] = [...bodySpine];
  for (let i = 1; i < runwaySpine.length; i++) {
    combined.push({
      pos: runwaySpine[i].pos,
      normal: runwaySpine[i].normal,
      arc: bodyLen + runwaySpine[i].arc,
      jump: runwaySpine[i].jump,
    });
  }

  return { spine: combined, bodyLen };
}

/** Builds static segments, joints, and arrowheads for a 3-head branched fork arrow */
function buildTripleForkVisuals(arrow: SurfaceArrowData): {
  segs: StaticSegTransform[];
  joints: THREE.Vector3[];
  heads: StaticHeadTransform[];
} {
  const segs: StaticSegTransform[] = [];
  const joints: THREE.Vector3[] = [];
  const jointSet = new Set<string>();

  const addJoint = (p: THREE.Vector3) => {
    const k = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
    if (!jointSet.has(k)) {
      jointSet.add(k);
      joints.push(p.clone());
    }
  };

  const edgeList = arrow.edges ?? [];
  for (const e of edgeList) {
    const ctrl: { pos: THREE.Vector3; normal: THREE.Vector3 }[] = [
      { pos: cellWorldCenter(e.from), normal: new THREE.Vector3(e.from.normal.x, e.from.normal.y, e.from.normal.z) },
    ];
    pushTransitionPoint(ctrl, e.from, e.to);
    ctrl.push({
      pos: cellWorldCenter(e.to),
      normal: new THREE.Vector3(e.to.normal.x, e.to.normal.y, e.to.normal.z),
    });

    for (let i = 0; i < ctrl.length - 1; i++) {
      segs.push({ a: ctrl[i].pos, b: ctrl[i + 1].pos });
      addJoint(ctrl[i].pos);
      addJoint(ctrl[i + 1].pos);
    }
  }

  const heads: StaticHeadTransform[] = arrow.heads.map((h) => {
    const dir = new THREE.Vector3(h.dir.x, h.dir.y, h.dir.z).normalize();
    const normal = new THREE.Vector3(h.cell.normal.x, h.cell.normal.y, h.cell.normal.z).normalize();
    const base = cellWorldCenter(h.cell);
    const tip = base.clone().addScaledVector(dir, 0.24);
    segs.push({ a: base, b: base.clone().addScaledVector(dir, 0.14) });
    addJoint(base);
    return { pos: tip, dir, normal };
  });

  return { segs, joints, heads };
}

function sampleSpine(
  spine: SpinePoint[],
  s: number,
  outPos: THREE.Vector3,
  outTangent: THREE.Vector3,
  outNormal: THREE.Vector3
): void {
  const maxArc = spine[spine.length - 1].arc;
  const clamped = Math.max(0, Math.min(maxArc, s));

  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[i];
    const b = spine[i + 1];
    if (clamped <= b.arc || i === spine.length - 2) {
      if (b.jump) {
        const nextIdx = Math.min(spine.length - 1, i + 2);
        outPos.copy(b.pos);
        outNormal.copy(b.normal);
        if (nextIdx > i + 1) {
          outTangent.subVectors(spine[nextIdx].pos, b.pos).normalize();
        } else {
          outTangent.set(1, 0, 0);
        }
        return;
      }
      const span = Math.max(0.0001, b.arc - a.arc);
      const t = THREE.MathUtils.clamp((clamped - a.arc) / span, 0, 1);
      outPos.lerpVectors(a.pos, b.pos, t);
      outTangent.subVectors(b.pos, a.pos).normalize();
      outNormal.lerpVectors(a.normal, b.normal, t).normalize();
      return;
    }
  }
}

function buildPolycubeExteriorGeometry(voxels: Vec3Int[]): {
  shellGeo: THREE.BufferGeometry;
  gridLineGeo: THREE.BufferGeometry;
} {
  const voxelSet = new Set(voxels.map(voxelKey));
  const positions: number[] = [];
  const normals: number[] = [];
  const gridPts: number[] = [];

  const faces: { n: Vec3Int; corners: [number, number, number][] }[] = [
    { n: { x: 1, y: 0, z: 0 }, corners: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
    { n: { x: -1, y: 0, z: 0 }, corners: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
    { n: { x: 0, y: 1, z: 0 }, corners: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
    { n: { x: 0, y: -1, z: 0 }, corners: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
    { n: { x: 0, y: 0, z: 1 }, corners: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
    { n: { x: 0, y: 0, z: -1 }, corners: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
  ];

  for (const v of voxels) {
    for (const f of faces) {
      const nb = { x: v.x + f.n.x, y: v.y + f.n.y, z: v.z + f.n.z };
      if (voxelSet.has(voxelKey(nb))) continue;

      const c = f.corners.map(([dx, dy, dz]) => [v.x + dx, v.y + dy, v.z + dz]);
      const triIndices = [0, 1, 2, 0, 2, 3];
      for (const idx of triIndices) {
        positions.push(c[idx][0], c[idx][1], c[idx][2]);
        normals.push(f.n.x, f.n.y, f.n.z);
      }

      const gOff = 0.004;
      const gc = c.map(([x, y, z]) => [x + f.n.x * gOff, y + f.n.y * gOff, z + f.n.z * gOff]);
      for (let e = 0; e < 4; e++) {
        const a = gc[e];
        const b = gc[(e + 1) % 4];
        gridPts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      }
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shellGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  const vertexColors = new Float32Array(positions.length);
  vertexColors.fill(1);
  shellGeo.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));

  const gridLineGeo = new THREE.BufferGeometry();
  gridLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));

  return { shellGeo, gridLineGeo };
}

/** Sleek, refined 3D dart arrowhead pointing along +Z, flat on XZ plane (+Y = surface normal) */
function createArrowheadGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.235);
  shape.lineTo(0.132, -0.118);
  shape.lineTo(0, -0.044);
  shape.lineTo(-0.132, -0.118);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 5,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** Crisp double-chevron 3D geometry (>>) pointing along +Z for 90° Redirect Pads */
function createChevronGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.19);
  shape.lineTo(0.22, -0.04);
  shape.lineTo(0.14, -0.11);
  shape.lineTo(0, 0.04);
  shape.lineTo(-0.14, -0.11);
  shape.lineTo(-0.22, -0.04);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.046,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createInstancedNeonMaterial(emissiveIntensity: number, roughness: number, metalness: number): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity,
    roughness,
    metalness,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      #ifdef USE_INSTANCING_COLOR
        totalEmissiveRadiance *= vColor.rgb;
      #endif`
    );
  };
  mat.customProgramCacheKey = () => `instanced-neon-v2-${emissiveIntensity}`;
  return mat;
}

export class ArrowSceneEngine {
  private container: HTMLElement;
  private callbacks: ArrowEngineCallbacks;
  private isSoftwareGl: boolean;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private envTexture: THREE.Texture;

  // Dynamic atmospheric lighting rig (slowly shifts color per level theme)
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private levelPhaseOffset = 0;

  private puzzleGroup: THREE.Group;
  private crystalGroup: THREE.Group;
  private mechanicsGroup: THREE.Group;
  private statusGroup: THREE.Group;
  private crystalShellMesh: THREE.Mesh | null = null;
  private cubeOpacityMode: CubeOpacityMode = 'frosted';
  private currentDifficulty: DifficultyTier = 'Easy';
  private currentLevelNum = 1;
  private starField: THREE.Points;
  private glowPlane: THREE.Mesh;
  private glowTex: THREE.CanvasTexture;

  // Live Path Preview Laser Sight (curves through 90° redirects, portals & rails without cutting across cube!)
  private previewLine: THREE.LineSegments;
  private previewLineMat: THREE.LineBasicMaterial;
  private previewBeacon: THREE.Mesh;
  private previewBeaconMat: THREE.MeshBasicMaterial;
  private previewPositions: Float32Array;
  private lastPreviewKey = '';

  // Shared arrow & obstacle geometries / PBR materials
  private segGeo: THREE.CylinderGeometry;
  private jointGeo: THREE.SphereGeometry;
  private headGeo: THREE.ExtrudeGeometry;
  private hitGeo: THREE.BoxGeometry;
  private chevronGeo: THREE.ExtrudeGeometry;
  private stopBaseGeo: THREE.CylinderGeometry;
  private stopBarGeo: THREE.BoxGeometry;
  private stopHitGeo: THREE.CylinderGeometry;
  private railBarGeo: THREE.BoxGeometry;
  private railWingGeo: THREE.BoxGeometry;
  private padFrameGeo: THREE.BoxGeometry;
  private spinnerDiscGeo: THREE.CylinderGeometry;
  private spinnerRingGeo: THREE.TorusGeometry;
  private portalOuterRingGeo: THREE.TorusGeometry;
  private portalInnerRingGeo: THREE.TorusGeometry;
  private portalCoreGeo: THREE.CylinderGeometry;
  private faceRailTrackGeo: THREE.BoxGeometry;
  private faceRailBaseGeo: THREE.BoxGeometry;
  private iceCrystalGeo: THREE.OctahedronGeometry;
  private keyRingGeo: THREE.TorusGeometry;
  private keyShaftGeo: THREE.BoxGeometry;
  private lockBodyGeo: THREE.BoxGeometry;
  private lockShackleGeo: THREE.TorusGeometry;

  private arrowBodyMat: THREE.MeshStandardMaterial;
  private arrowHeadMat: THREE.MeshStandardMaterial;
  private hitMat: THREE.MeshBasicMaterial;
  private stopRedMat: THREE.MeshStandardMaterial;
  private stopWhiteMat: THREE.MeshStandardMaterial;
  private redirectCyanMat: THREE.MeshStandardMaterial;
  private spinnerMagentaMat: THREE.MeshStandardMaterial;
  private spinnerRingMat: THREE.MeshStandardMaterial;
  private reflectCoralMat: THREE.MeshStandardMaterial;
  private portalMatA: THREE.MeshStandardMaterial;
  private portalCoreMatA: THREE.MeshStandardMaterial;
  private portalMatB: THREE.MeshStandardMaterial;
  private portalCoreMatB: THREE.MeshStandardMaterial;
  private padBaseMat: THREE.MeshStandardMaterial;
  private railGoldMat: THREE.MeshStandardMaterial;
  private railGlowMat: THREE.MeshStandardMaterial;
  private iceMat: THREE.MeshPhysicalMaterial;
  private keyGoldMat: THREE.MeshStandardMaterial;

  // Pooled 4-InstancedMesh arrow pipeline (3 draw calls total!)
  private segInstanced: THREE.InstancedMesh | null = null;
  private jointInstanced: THREE.InstancedMesh | null = null;
  private headInstanced: THREE.InstancedMesh | null = null;
  private hitInstanced: THREE.InstancedMesh | null = null;
  private hitInstanceToArrowId: string[] = [];

  private scratchPtsX: number[] = [];
  private scratchPtsY: number[] = [];
  private scratchPtsZ: number[] = [];
  private scratchPtsJump: boolean[] = [];

  // Active puzzle state
  private currentVoxels: Vec3Int[] = [];
  private currentObstacles: SurfaceObstacle[] = [];
  private currentEdgeRails: EdgeRail[] = [];
  private voxelSet = new Set<string>();
  private entities = new Map<string, ArrowEntity>();
  private stopEntities = new Map<string, StopEntity>();
  private stopHitMeshes: THREE.Mesh[] = [];
  private disabledStopIds = new Set<string>();
  private stopVersion = 0;
  private spinnerEntities = new Map<string, SpinnerEntity>();
  private spinnerDirOverrides = new Map<string, Vec3Int>();
  private spinnerHitMeshes: THREE.Mesh[] = [];
  private spinnerVersion = 0;
  private portalEntities = new Map<string, PortalEntity>();
  private locksActive = false;
  private hoveredHeadIndex = 0;
  private skin: CubeSkinId = 'neon';
  private wandTimers: number[] = [];

  // Particle InstancedMesh pool (240 crisp glowing shards)
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private shockGeo: THREE.TorusGeometry;

  // Interaction & Drag state
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private hoveredId: string | null = null;
  private hoveredStopId: string | null = null;
  private hoveredSpinnerId: string | null = null;
  private lastHoverRaycast = 0;

  private isPointerDown = false;
  private pointerId = -1;
  private downX = 0;
  private downY = 0;
  private lastX = 0;
  private lastY = 0;
  private grabbedEntity: ArrowEntity | null = null;
  private grabbedHeadIndex = 0;
  private grabbedStopId: string | null = null;
  private grabbedSpinnerId: string | null = null;
  private dragMode: 'none' | 'arrow' | 'orbit' | 'pinch' = 'none';
  private screenArrowDirs: THREE.Vector2[] = [];
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartCamDist = 0;

  // Dynamic kinetic shake, directional recoil & FOV punch
  private bombArmed = false;
  private comboCount = 0;
  private shakeIntensity = 0;
  private rotShakeIntensity = 0;
  private recoilPos = new THREE.Vector3();
  private recoilVel = new THREE.Vector3();
  private fovBase = 39;
  private fovOffset = 0;
  private victoryPulse = 0;
  private victoryOrbitTimer = 0;

  private targetCamPos: THREE.Vector3 | null = null;
  private defaultCamDistance = 9.2;
  private lastMaxRadius = 1.9;
  private hintTargetId: string | null = null;
  private lastPreMoveSnapshot: BoardUndoSnapshot | null = null;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private theme: ThemeMode = 'dark';

  constructor(
    container: HTMLElement,
    callbacks: ArrowEngineCallbacks,
    initialTheme: ThemeMode = 'dark',
    initialSkin: CubeSkinId = 'neon'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.theme = initialTheme;
    this.skin = initialSkin;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialTheme === 'dark' ? 0x0d1228 : 0xeef2ff);
    this.scene.fog = new THREE.Fog(initialTheme === 'dark' ? 0x0d1228 : 0xeef2ff, 44, 145);

    this.camera = new THREE.PerspectiveCamera(this.fovBase, width / height, 0.1, 260);
    this.camera.position.set(6.4, 5.0, 7.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2.2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = false;

    container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // Dynamic commercial-grade studio lighting rig
    this.ambientLight = new THREE.AmbientLight(0x8896ff, 0.52);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e144b, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff7e6, 1.68);
    this.keyLight.position.set(12, 18, 14);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0x60a5fa, 0.86);
    this.fillLight.position.set(-14, 5, 10);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xd946ef, 1.12);
    this.rimLight.position.set(-8, -10, -14);
    this.scene.add(this.rimLight);

    this.glowTex = createGlowPlaneTexture();
    const glowGeo = new THREE.PlaneGeometry(14, 14);
    const glowMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: 0x8b5cf6,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.glowPlane = new THREE.Mesh(glowGeo, glowMat);
    this.glowPlane.rotation.x = -Math.PI / 2;
    this.glowPlane.position.y = -4.2;
    this.scene.add(this.glowPlane);

    this.puzzleGroup = new THREE.Group();
    this.crystalGroup = new THREE.Group();
    this.mechanicsGroup = new THREE.Group();
    this.statusGroup = new THREE.Group();
    this.puzzleGroup.add(this.crystalGroup);
    this.puzzleGroup.add(this.mechanicsGroup);
    this.puzzleGroup.add(this.statusGroup);
    this.scene.add(this.puzzleGroup);

    // Live Path Preview Laser LineSegments & Endpoint Beacon
    this.previewPositions = new Float32Array(128 * 3);
    const previewGeo = new THREE.BufferGeometry();
    previewGeo.setAttribute('position', new THREE.BufferAttribute(this.previewPositions, 3));
    previewGeo.setDrawRange(0, 0);
    this.previewLineMat = new THREE.LineBasicMaterial({
      color: 0x22e8ff,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
      depthWrite: false,
    });
    this.previewLine = new THREE.LineSegments(previewGeo, this.previewLineMat);
    this.previewLine.frustumCulled = false;
    this.previewLine.renderOrder = 9;
    this.previewLine.visible = false;
    this.puzzleGroup.add(this.previewLine);

    const beaconGeo = new THREE.RingGeometry(0.11, 0.21, 24);
    this.previewBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x22e8ff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.previewBeacon = new THREE.Mesh(beaconGeo, this.previewBeaconMat);
    this.previewBeacon.visible = false;
    this.previewBeacon.renderOrder = 10;
    this.puzzleGroup.add(this.previewBeacon);

    // Shared high-smoothness fine geometries
    this.segGeo = new THREE.CylinderGeometry(TUBE_RADIUS, TUBE_RADIUS, 1, 22);
    this.jointGeo = new THREE.SphereGeometry(TUBE_RADIUS * 1.01, 20, 14);
    this.headGeo = createArrowheadGeometry();
    this.hitGeo = new THREE.BoxGeometry(0.94, 0.28, 0.94);

    // Obstacle, Portal, Edge Rail, Frozen Ice & Key/Lock shared geometries
    this.chevronGeo = createChevronGeometry();
    this.stopBaseGeo = new THREE.CylinderGeometry(0.31, 0.34, 0.085, 8);
    this.stopBarGeo = new THREE.BoxGeometry(0.32, 0.036, 0.1);
    this.stopHitGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 8);
    this.railBarGeo = new THREE.BoxGeometry(0.115, 0.115, 0.88);
    this.railWingGeo = new THREE.BoxGeometry(0.06, 0.035, 0.82);
    this.padFrameGeo = new THREE.BoxGeometry(0.76, 0.032, 0.76);
    this.spinnerDiscGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.036, 20);
    this.spinnerRingGeo = new THREE.TorusGeometry(0.36, 0.026, 10, 28);
    this.portalOuterRingGeo = new THREE.TorusGeometry(0.35, 0.044, 12, 32);
    this.portalInnerRingGeo = new THREE.TorusGeometry(0.21, 0.026, 10, 24);
    this.portalCoreGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.024, 24);
    this.faceRailTrackGeo = new THREE.BoxGeometry(0.075, 0.052, 0.92);
    this.faceRailBaseGeo = new THREE.BoxGeometry(0.56, 0.024, 0.88);
    this.iceCrystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.keyRingGeo = new THREE.TorusGeometry(0.12, 0.034, 10, 20);
    this.keyShaftGeo = new THREE.BoxGeometry(0.055, 0.24, 0.045);
    this.lockBodyGeo = new THREE.BoxGeometry(0.24, 0.2, 0.1);
    this.lockShackleGeo = new THREE.TorusGeometry(0.085, 0.028, 8, 16, Math.PI);

    // Shared PBR materials
    this.arrowBodyMat = createInstancedNeonMaterial(0.56, 0.16, 0.16);
    this.arrowHeadMat = createInstancedNeonMaterial(0.68, 0.14, 0.18);
    this.hitMat = new THREE.MeshBasicMaterial({ visible: false });

    this.stopRedMat = new THREE.MeshStandardMaterial({
      color: 0xff2b55,
      emissive: 0xd9143b,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.25,
    });
    this.stopWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe4e6,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.1,
    });
    this.redirectCyanMat = new THREE.MeshStandardMaterial({
      color: 0x22e8ff,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.95,
      roughness: 0.14,
      metalness: 0.25,
    });
    this.spinnerMagentaMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xd946ef,
      emissiveIntensity: 1.0,
      roughness: 0.14,
      metalness: 0.25,
    });
    this.spinnerRingMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.4,
    });
    this.reflectCoralMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.35,
    });
    this.portalMatA = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x6366f1,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.3,
    });
    this.portalCoreMatA = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.68,
      roughness: 0.2,
      metalness: 0.15,
    });
    this.portalMatB = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.3,
    });
    this.portalCoreMatB = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x84cc16,
      emissiveIntensity: 0.68,
      roughness: 0.2,
      metalness: 0.15,
    });
    this.padBaseMat = new THREE.MeshStandardMaterial({
      color: 0x0c2440,
      emissive: 0x082f49,
      emissiveIntensity: 0.4,
      roughness: 0.3,
      metalness: 0.35,
    });
    this.railGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.78,
    });
    this.railGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.3,
    });
    this.iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.1,
      metalness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    this.keyGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.16,
      metalness: 0.82,
    });

    // Particle pool
    const maxParticles = 240;
    const shardGeo = new THREE.OctahedronGeometry(0.095, 0);
    const shardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(shardGeo, shardMat, maxParticles);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < maxParticles; i++) {
      _dummy.position.set(0, -1000, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 1,
        age: 0,
        maxAge: 0.6,
        color: new THREE.Color(0xffffff),
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.shockGeo = new THREE.TorusGeometry(0.4, 0.034, 12, 36);

    // Ambient starlight dust
    const starCount = 180;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 22 + Math.random() * 34;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xc4b5fd,
      size: 0.18,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starField);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.058;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.95;
    this.controls.minDistance = 4.0;
    this.controls.maxDistance = 84;
    this.controls.minPolarAngle = 0.05;
    this.controls.maxPolarAngle = Math.PI - 0.05;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.addEventListener('start', () => {
      this.targetCamPos = null;
      this.victoryOrbitTimer = 0;
    });

    this.setTheme(initialTheme);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  public setCombo(combo: number): void {
    this.comboCount = combo;
  }

  public setSkin(skin: CubeSkinId): void {
    this.skin = skin;
    this.applySkinAndTheme();
    for (const ent of this.entities.values()) {
      ent.lastColorKey = -1;
    }
  }

  public setTheme(theme: ThemeMode): void {
    this.theme = theme;
    this.applySkinAndTheme();
  }

  public setCubeOpacityMode(opacityMode: CubeOpacityMode): void {
    this.cubeOpacityMode = opacityMode;
    this.applySkinAndTheme();
  }

  private getActiveRubikPalette(): RubikLevelPalette {
    const idx = Math.abs(this.currentLevelNum - 1) % RUBIK_LEVEL_PALETTES.length;
    return RUBIK_LEVEL_PALETTES[idx];
  }

  private updateCrystalFaceColors(): void {
    if (!this.crystalShellMesh) return;
    const geo = this.crystalShellMesh.geometry;
    const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const colAttr = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!normAttr || !colAttr) return;

    const isRubik = this.skin === 'neon';
    const rubik = this.getActiveRubikPalette();
    const faceHexes = this.theme === 'dark' ? rubik.darkFaces : rubik.lightFaces;

    for (let i = 0; i < normAttr.count; i++) {
      if (isRubik) {
        const fIdx = faceIndexFromNormal(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
        _color.setHex(faceHexes[fIdx]);
        colAttr.setXYZ(i, _color.r, _color.g, _color.b);
      } else {
        colAttr.setXYZ(i, 1, 1, 1);
      }
    }
    colAttr.needsUpdate = true;
  }

  private applySkinAndTheme(): void {
    const atmos = TIER_ATMOSPHERE[this.currentDifficulty] || TIER_ATMOSPHERE.Easy;
    const rubik = this.getActiveRubikPalette();
    const pal = SKIN_PALETTES[this.skin] || SKIN_PALETTES.neon;
    const isRubik = this.skin === 'neon';

    const bgHex =
      this.theme === 'dark'
        ? (pal.bgDark ?? (isRubik ? rubik.bgDarkStops[0] : atmos.bgDarkStops[0]))
        : (pal.bgLight ?? (isRubik ? rubik.bgLightStops[0] : atmos.bgLightStops[0]));

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(bgHex);
    } else {
      this.scene.background = new THREE.Color(bgHex);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(bgHex);
    }

    this.arrowBodyMat.emissiveIntensity = pal.bodyEmissive;
    this.arrowHeadMat.emissiveIntensity = pal.headEmissive;

    const isInk = this.skin === 'ink';
    (this.glowPlane.material as THREE.MeshBasicMaterial).opacity = isInk
      ? 0.16
      : this.theme === 'dark'
      ? 0.68
      : 0.28;
    const starMat = this.starField.material as THREE.PointsMaterial;
    starMat.opacity = isInk ? 0.08 : this.theme === 'dark' ? 0.48 : 0.16;

    const shellColor = isRubik
      ? 0xffffff
      : this.theme === 'dark'
      ? (pal.crystalDark ?? atmos.crystalDark)
      : (pal.crystalLight ?? atmos.crystalLight);
    const shellEmissive = isRubik
      ? (this.theme === 'dark' ? 0x0c1322 : 0x162238)
      : (pal.crystalEmissive ?? (this.theme === 'dark' ? atmos.crystalEmissive : 0x1b154c));
    const baseFrostedOpacity =
      pal.crystalOpacity ??
      (isRubik
        ? this.theme === 'dark'
          ? 0.94
          : 0.93
        : this.theme === 'dark'
        ? 0.93
        : 0.92);
    const shellOpacity =
      this.cubeOpacityMode === 'solid'
        ? 1.0
        : this.cubeOpacityMode === 'crystal'
        ? Math.max(0.76, baseFrostedOpacity - 0.14)
        : baseFrostedOpacity;
    const shellTransparent = this.cubeOpacityMode !== 'solid';
    const shellDepthWrite = this.cubeOpacityMode !== 'crystal';
    const innerEdgeOpacity =
      this.cubeOpacityMode === 'solid'
        ? 0
        : this.cubeOpacityMode === 'crystal'
        ? isInk
          ? 0.14
          : 0.18
        : isInk
        ? 0.1
        : this.theme === 'dark'
        ? 0.14
        : 0.11;
    const edgeHex =
      pal.edgeColor ??
      (isRubik
        ? (this.theme === 'dark' ? rubik.edgeDark : rubik.edgeLight)
        : (this.theme === 'dark' ? atmos.edge : 0x818cf8));
    const gridHex =
      pal.gridColor ??
      (isRubik
        ? (this.theme === 'dark' ? rubik.gridDark : rubik.gridLight)
        : (this.theme === 'dark' ? 0x7067d4 : 0x6366f1));

    this.updateCrystalFaceColors();

    this.crystalGroup.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.isCrystalShell) {
        const mat = child.material as THREE.MeshPhysicalMaterial;
        mat.color.setHex(shellColor);
        mat.emissive.setHex(shellEmissive);
        mat.emissiveIntensity = isInk ? 0.14 : isRubik ? 0.13 : 0.28;
        mat.transparent = shellTransparent;
        mat.opacity = shellOpacity;
        mat.depthWrite = shellDepthWrite;
        mat.needsUpdate = true;
      }
      if (child instanceof THREE.LineSegments && child.userData.isCrystalEdge) {
        const mat = child.material as THREE.LineBasicMaterial;
        mat.color.setHex(edgeHex);
        mat.opacity = isInk ? 0.68 : this.theme === 'dark' ? 0.88 : 0.72;
      }
      if (child instanceof THREE.LineSegments && child.userData.isCrystalInnerEdge) {
        const mat = child.material as THREE.LineBasicMaterial;
        mat.color.setHex(edgeHex);
        mat.opacity = innerEdgeOpacity;
        child.visible = innerEdgeOpacity > 0.005;
      }
      if (child instanceof THREE.LineSegments && child.userData.isCrystalGrid) {
        const mat = child.material as THREE.LineBasicMaterial;
        mat.color.setHex(gridHex);
        mat.opacity = isInk ? 0.22 : this.theme === 'dark' ? 0.2 : 0.18;
      }
    });
  }

  public setBombArmed(armed: boolean): void {
    this.bombArmed = armed;
    this.renderer.domElement.style.cursor = armed ? 'crosshair' : 'grab';
  }

  public triggerVictoryBurst(): void {
    this.victoryPulse = 1.2;
    this.victoryOrbitTimer = 3.2;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
    this.fovOffset = -3.0;
    const palette = [COLOR_YELLOW, COLOR_SINGLE, COLOR_GREEN, COLOR_CYAN_PARTICLE, COLOR_TRIPLE];

    // Wave 1: Immediate grand starburst + triple golden/aurora shockwaves
    for (let i = 0; i < 7; i++) {
      const origin = new THREE.Vector3(
        (Math.random() - 0.5) * 3.4,
        (Math.random() - 0.5) * 3.4,
        (Math.random() - 0.5) * 3.4
      );
      this.spawnParticles(origin, palette[i % palette.length], 24, 8.2);
    }
    this.spawnShockwave(new THREE.Vector3(0, 0, 0), 0xffe938, 6.2);
    this.spawnShockwave(new THREE.Vector3(0, 0, 0), 0xf452eb, 4.6);
    this.spawnShockwave(new THREE.Vector3(0, 0, 0), 0x22e8ff, 3.2);

    // Wave 2 & 3: Staggered commercial-grade aerial fireworks bursts
    window.setTimeout(() => {
      if (this.disposed) return;
      for (let i = 0; i < 4; i++) {
        const origin = new THREE.Vector3(
          (Math.random() - 0.5) * 4.4,
          0.6 + Math.random() * 2.2,
          (Math.random() - 0.5) * 4.4
        );
        this.spawnParticles(origin, palette[(i + 2) % palette.length], 22, 8.8);
      }
      this.spawnShockwave(new THREE.Vector3(0, 0.5, 0), 0xfacc15, 5.4);
    }, 240);

    window.setTimeout(() => {
      if (this.disposed) return;
      for (let i = 0; i < 4; i++) {
        const origin = new THREE.Vector3(
          (Math.random() - 0.5) * 4.8,
          -0.2 + Math.random() * 2.4,
          (Math.random() - 0.5) * 4.8
        );
        this.spawnParticles(origin, palette[(i + 4) % palette.length], 24, 9.2);
      }
      this.spawnShockwave(new THREE.Vector3(0, 0, 0), 0x38bdf8, 5.8);
    }, 520);
  }

  private clearCrystal(): void {
    this.crystalShellMesh = null;
    while (this.crystalGroup.children.length > 0) {
      const child = this.crystalGroup.children[0];
      this.crystalGroup.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  }

  private clearMechanics(): void {
    for (const stopEnt of this.stopEntities.values()) {
      stopEnt.redMat.dispose();
    }
    this.stopEntities.clear();
    this.stopHitMeshes = [];
    this.disabledStopIds.clear();
    this.hoveredStopId = null;
    this.grabbedStopId = null;
    this.stopVersion++;

    this.spinnerEntities.clear();
    this.spinnerDirOverrides.clear();
    this.spinnerHitMeshes = [];
    this.hoveredSpinnerId = null;
    this.grabbedSpinnerId = null;
    this.spinnerVersion++;
    this.portalEntities.clear();

    while (this.mechanicsGroup.children.length > 0) {
      this.mechanicsGroup.remove(this.mechanicsGroup.children[0]);
    }
  }

  private clearStatusGroup(): void {
    while (this.statusGroup.children.length > 0) {
      this.statusGroup.remove(this.statusGroup.children[0]);
    }
  }

  private clearWandTimers(): void {
    for (const id of this.wandTimers) {
      window.clearTimeout(id);
    }
    this.wandTimers = [];
  }

  private clearArrows(): void {
    this.clearWandTimers();
    this.clearStatusGroup();
    this.hidePathPreview();
    if (this.segInstanced) {
      this.puzzleGroup.remove(this.segInstanced);
      this.segInstanced.dispose();
      this.segInstanced = null;
    }
    if (this.jointInstanced) {
      this.puzzleGroup.remove(this.jointInstanced);
      this.jointInstanced.dispose();
      this.jointInstanced = null;
    }
    if (this.headInstanced) {
      this.puzzleGroup.remove(this.headInstanced);
      this.headInstanced.dispose();
      this.headInstanced = null;
    }
    if (this.hitInstanced) {
      this.puzzleGroup.remove(this.hitInstanced);
      this.hitInstanced.dispose();
      this.hitInstanced = null;
    }
    this.hitInstanceToArrowId = [];
    this.entities.clear();
    this.locksActive = false;
    this.hintTargetId = null;
    this.hoveredId = null;
  }

  /** Builds 3D procedural meshes for Stop Gates, 90° Redirects, Rotating Spinners, 180° Reflectors, and 1-Face & 2-Face Golden Rails */
  private buildMechanicsMeshes(obstacles: SurfaceObstacle[], rails: EdgeRail[]): void {
    // 1. Surface Obstacles (Stop Gates, Fixed 90° Redirect, Rotating 90° Spinner, 180° Reflector)
    for (const obs of obstacles) {
      const group = new THREE.Group();
      const pos = cellWorldCenter(obs.cell, 0.028);
      const normal = new THREE.Vector3(obs.cell.normal.x, obs.cell.normal.y, obs.cell.normal.z).normalize();

      if (obs.type === 'stop') {
        group.position.copy(pos);
        group.quaternion.setFromUnitVectors(_up, normal);

        const capGroup = new THREE.Group();
        const redMat = this.stopRedMat.clone();

        const oct = new THREE.Mesh(this.stopBaseGeo, redMat);
        oct.position.y = 0.036;
        oct.rotation.y = Math.PI / 8;
        oct.renderOrder = 3;
        capGroup.add(oct);

        const bar = new THREE.Mesh(this.stopBarGeo, this.stopWhiteMat);
        bar.position.y = 0.084;
        bar.renderOrder = 3;
        capGroup.add(bar);

        group.add(capGroup);

        const hitMesh = new THREE.Mesh(this.stopHitGeo, this.hitMat);
        hitMesh.position.y = 0.06;
        hitMesh.userData.stopObstacleId = obs.id;
        group.add(hitMesh);
        this.stopHitMeshes.push(hitMesh);

        this.stopEntities.set(obs.id, {
          id: obs.id,
          obstacle: obs,
          group,
          capGroup,
          redMat,
          hitMesh,
          openMovesLeft: 0,
          liftY: 0,
          flashTimer: 0,
        });
      } else if (obs.type === 'redirect' && obs.dir) {
        const dir = new THREE.Vector3(obs.dir.x, obs.dir.y, obs.dir.z).normalize();
        const right = new THREE.Vector3().crossVectors(normal, dir).normalize();
        _mat4.makeBasis(right, normal, dir);
        group.position.copy(pos);
        group.quaternion.setFromRotationMatrix(_mat4);

        const pad = new THREE.Mesh(this.padFrameGeo, this.padBaseMat);
        pad.position.y = 0.008;
        pad.renderOrder = 3;
        group.add(pad);

        // Crisp cyan double-chevron (>>) pointing clearly along +Z = obs.dir
        const chevFront = new THREE.Mesh(this.chevronGeo, this.redirectCyanMat);
        chevFront.position.set(0, 0.042, 0.14);
        chevFront.renderOrder = 3;
        group.add(chevFront);

        const chevBack = new THREE.Mesh(this.chevronGeo, this.redirectCyanMat);
        chevBack.position.set(0, 0.042, -0.14);
        chevBack.renderOrder = 3;
        group.add(chevBack);
      } else if (obs.type === 'spinner' && obs.dir) {
        // Rotating 90° Magenta-Violet Turntable (spins 90° CW every time an arrow passes through OR on tap!)
        const dir = new THREE.Vector3(obs.dir.x, obs.dir.y, obs.dir.z).normalize();
        const right = new THREE.Vector3().crossVectors(normal, dir).normalize();
        _mat4.makeBasis(right, normal, dir);
        group.position.copy(pos);
        group.quaternion.setFromRotationMatrix(_mat4);

        const baseDisc = new THREE.Mesh(this.spinnerDiscGeo, this.padBaseMat);
        baseDisc.position.y = 0.012;
        baseDisc.renderOrder = 3;
        group.add(baseDisc);

        const ring = new THREE.Mesh(this.spinnerRingGeo, this.spinnerRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.032;
        ring.renderOrder = 3;
        group.add(ring);

        const dialGroup = new THREE.Group();
        const chevMain = new THREE.Mesh(this.chevronGeo, this.spinnerMagentaMat);
        chevMain.position.set(0, 0.048, 0.09);
        chevMain.scale.set(1.08, 1.0, 1.08);
        chevMain.renderOrder = 3;
        dialGroup.add(chevMain);

        const chevTail = new THREE.Mesh(this.chevronGeo, this.spinnerMagentaMat);
        chevTail.position.set(0, 0.046, -0.13);
        chevTail.scale.set(0.75, 1.0, 0.75);
        chevTail.renderOrder = 3;
        dialGroup.add(chevTail);

        group.add(dialGroup);

        const hitMesh = new THREE.Mesh(this.stopHitGeo, this.hitMat);
        hitMesh.position.y = 0.05;
        hitMesh.userData.spinnerObstacleId = obs.id;
        group.add(hitMesh);
        this.spinnerHitMeshes.push(hitMesh);

        this.spinnerDirOverrides.set(obs.id, { ...obs.dir });
        this.spinnerEntities.set(obs.id, {
          id: obs.id,
          obstacle: obs,
          group,
          dialGroup,
          hitMesh,
          initialDir: { ...obs.dir },
          currentDir: { ...obs.dir },
          spinAngle: 0,
          targetSpinAngle: 0,
          flashTimer: 0,
        });
      } else if (obs.type === 'reflect') {
        // 180° Coral-Orange Mirror Rebound Pad (opposing chevrons ⇄)
        group.position.copy(pos);
        group.quaternion.setFromUnitVectors(_up, normal);

        const pad = new THREE.Mesh(this.padFrameGeo, this.padBaseMat);
        pad.position.y = 0.008;
        pad.renderOrder = 3;
        group.add(pad);

        const ring = new THREE.Mesh(this.spinnerRingGeo, this.reflectCoralMat);
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(0.92);
        ring.position.y = 0.03;
        ring.renderOrder = 3;
        group.add(ring);

        const chevA = new THREE.Mesh(this.chevronGeo, this.reflectCoralMat);
        chevA.position.set(0, 0.046, 0.14);
        chevA.scale.set(0.86, 1, 0.86);
        chevA.renderOrder = 3;
        group.add(chevA);

        const chevB = new THREE.Mesh(this.chevronGeo, this.reflectCoralMat);
        chevB.position.set(0, 0.046, -0.14);
        chevB.rotation.y = Math.PI;
        chevB.scale.set(0.86, 1, 0.86);
        chevB.renderOrder = 3;
        group.add(chevB);
      } else if (obs.type === 'portal' && obs.dir) {
        // Bidirectional Wormhole Portal Ring (Pair 0 = Cyan-Indigo, Pair 1 = Emerald-Lime)
        const dir = new THREE.Vector3(obs.dir.x, obs.dir.y, obs.dir.z).normalize();
        const right = new THREE.Vector3().crossVectors(normal, dir).normalize();
        _mat4.makeBasis(right, normal, dir);
        group.position.copy(pos);
        group.quaternion.setFromRotationMatrix(_mat4);

        const cIdx = obs.portalColorIdx ?? 0;
        const ringMat = cIdx === 0 ? this.portalMatA : this.portalMatB;
        const coreMat = cIdx === 0 ? this.portalCoreMatA : this.portalCoreMatB;

        const core = new THREE.Mesh(this.portalCoreGeo, coreMat);
        core.position.y = 0.015;
        core.renderOrder = 3;
        group.add(core);

        const outerRing = new THREE.Mesh(this.portalOuterRingGeo, ringMat);
        outerRing.rotation.x = Math.PI / 2;
        outerRing.position.y = 0.042;
        outerRing.renderOrder = 3;
        group.add(outerRing);

        const vortexGroup = new THREE.Mesh(this.portalInnerRingGeo, ringMat);
        vortexGroup.rotation.x = Math.PI / 2;
        vortexGroup.position.y = 0.056;
        vortexGroup.renderOrder = 3;
        group.add(vortexGroup);

        // Exit direction indicator chevron pointing along obs.dir (+Z)
        const exitChev = new THREE.Mesh(this.chevronGeo, ringMat);
        exitChev.position.set(0, 0.06, 0.16);
        exitChev.scale.set(0.7, 0.9, 0.7);
        exitChev.renderOrder = 3;
        group.add(exitChev);

        this.portalEntities.set(obs.id, {
          id: obs.id,
          pairId: obs.portalPairId ?? obs.id,
          colorIdx: cIdx,
          group,
          vortexMesh: vortexGroup,
          ringMesh: outerRing,
          pos: pos.clone(),
        });
      }

      this.mechanicsGroup.add(group);
    }

    // 2. Golden Rails: both 2-Face Corner Edge Wrap Rails AND 1-Face Bidirectional Golden Track Rails!
    for (const rail of rails) {
      if (rail.mode === 'face' && rail.axisDir) {
        const n = new THREE.Vector3(rail.normalA.x, rail.normalA.y, rail.normalA.z).normalize();
        const ax = new THREE.Vector3(rail.axisDir.x, rail.axisDir.y, rail.axisDir.z).normalize();
        const right = new THREE.Vector3().crossVectors(n, ax).normalize();

        const group = new THREE.Group();
        group.position.copy(cellWorldCenter({ voxel: rail.voxel, normal: rail.normalA }, 0.024));
        _mat4.makeBasis(right, n, ax);
        group.quaternion.setFromRotationMatrix(_mat4);

        // Dark metallic inlaid track bed
        const bed = new THREE.Mesh(this.faceRailBaseGeo, this.padBaseMat);
        bed.position.y = 0.006;
        bed.renderOrder = 3;
        group.add(bed);

        // Twin gleaming 24K Gold parallel rails along ±X
        const leftRail = new THREE.Mesh(this.faceRailTrackGeo, this.railGoldMat);
        leftRail.position.set(-0.24, 0.032, 0);
        leftRail.renderOrder = 3;
        group.add(leftRail);

        const rightRail = new THREE.Mesh(this.faceRailTrackGeo, this.railGoldMat);
        rightRail.position.set(0.24, 0.032, 0);
        rightRail.renderOrder = 3;
        group.add(rightRail);

        // Luminous bidirectional golden chevrons (◄══►) along +Z and -Z
        const chevPos = new THREE.Mesh(this.chevronGeo, this.railGlowMat);
        chevPos.position.set(0, 0.038, 0.16);
        chevPos.scale.set(0.76, 0.9, 0.76);
        chevPos.renderOrder = 3;
        group.add(chevPos);

        const chevNeg = new THREE.Mesh(this.chevronGeo, this.railGlowMat);
        chevNeg.position.set(0, 0.038, -0.16);
        chevNeg.rotation.y = Math.PI;
        chevNeg.scale.set(0.76, 0.9, 0.76);
        chevNeg.renderOrder = 3;
        group.add(chevNeg);

        this.mechanicsGroup.add(group);
        continue;
      }

      // 2-Face Corner Edge Wrap Rail (supports single-cell, continuous full-edge, and full-face golden frames!)
      const nA = new THREE.Vector3(rail.normalA.x, rail.normalA.y, rail.normalA.z).normalize();
      const nB = new THREE.Vector3(rail.normalB.x, rail.normalB.y, rail.normalB.z).normalize();
      const axis = new THREE.Vector3().crossVectors(nA, nB).normalize();
      const diag = new THREE.Vector3().addVectors(nA, nB).normalize();
      const side = new THREE.Vector3().crossVectors(diag, axis).normalize();
      const isContinuousSpan = rail.spanKind === 'full_face' || rail.spanKind === 'full_edge';

      const group = new THREE.Group();
      const edgeOffset = isContinuousSpan ? 0.525 : 0.54;
      group.position.set(
        rail.voxel.x + (rail.normalA.x + rail.normalB.x) * edgeOffset,
        rail.voxel.y + (rail.normalA.y + rail.normalB.y) * edgeOffset,
        rail.voxel.z + (rail.normalA.z + rail.normalB.z) * edgeOffset
      );
      _mat4.makeBasis(side, diag, axis);
      group.quaternion.setFromRotationMatrix(_mat4);

      const coreBar = new THREE.Mesh(this.railBarGeo, this.railGoldMat);
      coreBar.rotation.z = Math.PI / 4;
      if (isContinuousSpan) {
        // Sleek seamless continuous golden border strip fusing cleanly corner-to-corner across the whole face/edge
        coreBar.scale.set(0.82, 0.82, 1.18);
      } else {
        coreBar.scale.set(0.92, 0.92, 0.98);
      }
      coreBar.renderOrder = 5;
      group.add(coreBar);

      const glowRidge = new THREE.Mesh(this.railWingGeo, this.railGlowMat);
      glowRidge.position.y = isContinuousSpan ? 0.056 : 0.064;
      if (isContinuousSpan) {
        glowRidge.scale.set(0.85, 0.88, 1.25);
      }
      glowRidge.renderOrder = 5;
      group.add(glowRidge);

      this.mechanicsGroup.add(group);
    }
  }

  private getIdleColorForEntity(ent: ArrowEntity): THREE.Color {
    const pal = SKIN_PALETTES[this.skin] || SKIN_PALETTES.neon;
    if (ent.frozenRemaining > 0) return COLOR_ICE_TINT;
    if (ent.data.keyRole === 'key') return COLOR_GOLD_KEY;
    if (ent.data.kind === 'triple') return pal.triple;
    if (ent.data.kind === 'dual') return pal.dual;
    return pal.single;
  }

  /** Creates faceted crystalline frost prisms over a frozen arrow */
  private createIceShellForArrow(arrow: SurfaceArrowData): THREE.Group {
    const g = new THREE.Group();
    const step = arrow.cells.length > 4 ? 2 : 1;
    for (let i = 0; i < arrow.cells.length; i += step) {
      const c = arrow.cells[i];
      const crystal = new THREE.Mesh(this.iceCrystalGeo, this.iceMat);
      crystal.position.copy(cellWorldCenter(c, 0.085));
      _v1.set(c.normal.x, c.normal.y, c.normal.z).normalize();
      crystal.quaternion.setFromUnitVectors(_up, _v1);
      crystal.scale.set(1.1, 0.65, 1.1);
      crystal.renderOrder = 7;
      g.add(crystal);
    }
    return g;
  }

  /** Creates sculpted 3D Golden Key or Golden Padlock emblem floating cleanly on the arrow */
  private createKeyBadgeForArrow(arrow: SurfaceArrowData, role: 'key' | 'locked'): THREE.Group {
    const g = new THREE.Group();
    const midCell = arrow.cells[Math.floor(arrow.cells.length / 2)] ?? arrow.cells[0];
    const normal = new THREE.Vector3(midCell.normal.x, midCell.normal.y, midCell.normal.z).normalize();
    g.position.copy(cellWorldCenter(midCell, 0.2));
    g.quaternion.setFromUnitVectors(_up, normal);

    if (role === 'key') {
      const bow = new THREE.Mesh(this.keyRingGeo, this.keyGoldMat);
      bow.position.set(0, 0.14, 0);
      bow.renderOrder = 8;
      g.add(bow);

      const shaft = new THREE.Mesh(this.keyShaftGeo, this.keyGoldMat);
      shaft.position.set(0, -0.04, 0);
      shaft.renderOrder = 8;
      g.add(shaft);

      const tooth = new THREE.Mesh(this.keyShaftGeo, this.keyGoldMat);
      tooth.scale.set(1.5, 0.25, 0.9);
      tooth.position.set(0.05, -0.1, 0);
      tooth.renderOrder = 8;
      g.add(tooth);
    } else {
      const body = new THREE.Mesh(this.lockBodyGeo, this.keyGoldMat);
      body.position.set(0, 0.0, 0);
      body.renderOrder = 8;
      g.add(body);

      const shackle = new THREE.Mesh(this.lockShackleGeo, this.railGlowMat);
      shackle.position.set(0, 0.09, 0);
      shackle.renderOrder = 8;
      g.add(shackle);
    }

    return g;
  }

  /** Updates the 3D Live Path Preview laser line + beacon for hovered/grabbed arrow (strict ALL-heads-clear) */
  private updatePathPreview(ent: ArrowEntity | null, preferredHeadIdx = 0): void {
    if (!ent || ent.removed || ent.state === 'flying' || ent.state === 'exploding' || this.bombArmed) {
      this.hidePathPreview();
      return;
    }

    const previewKey = `${ent.data.id}:${preferredHeadIdx}:${ent.frozenRemaining}:${this.locksActive ? 1 : 0}:${this.entities.size}:${this.stopVersion}:${this.spinnerVersion}`;
    if (previewKey === this.lastPreviewKey && this.previewLine.visible) return;
    this.lastPreviewKey = previewKey;

    const fallbackPos = ent.headWorldPositions[preferredHeadIdx] ?? ent.headWorldPositions[0];
    const fallbackNorm = ent.headNormalVecs[preferredHeadIdx] ?? ent.headNormalVecs[0];

    // If arrow is currently Frozen or Padlocked, show a short glowing status ring on its head
    if (ent.frozenRemaining > 0 || (this.locksActive && ent.data.keyRole === 'locked')) {
      const tint = ent.frozenRemaining > 0 ? 0x7dd3fc : 0xfbbf24;
      this.previewLineMat.color.setHex(tint);
      this.previewBeaconMat.color.setHex(tint);
      this.previewLine.geometry.setDrawRange(0, 0);
      this.previewLine.visible = false;
      this.previewBeacon.position.copy(fallbackPos).addScaledVector(fallbackNorm, 0.09);
      this.previewBeacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fallbackNorm);
      this.previewBeacon.visible = true;
      return;
    }

    const activeData = this.getActiveArrowData();
    const check = checkArrowPath(
      ent.data,
      activeData,
      this.voxelSet,
      this.currentObstacles,
      this.currentEdgeRails,
      preferredHeadIdx,
      32,
      this.disabledStopIds,
      this.spinnerDirOverrides
    );

    const targetHeadIdx = check.headIndex;
    const headPos = ent.headWorldPositions[targetHeadIdx] ?? ent.headWorldPositions[0];
    const headNorm = ent.headNormalVecs[targetHeadIdx] ?? ent.headNormalVecs[0];
    const headSpec = ent.data.heads[targetHeadIdx] ?? ent.data.heads[0];

    const ctrlPts: { pos: THREE.Vector3; normal: THREE.Vector3; jump?: boolean }[] = [
      { pos: headPos.clone().addScaledVector(headNorm, 0.03), normal: headNorm.clone() },
    ];

    const portalJumpSet = new Set(check.portalJumpIndices ?? []);
    let prevCell = headSpec.cell;
    for (let i = 0; i < check.pathCells.length; i++) {
      const pc = check.pathCells[i];
      const isJump = i > 0 && portalJumpSet.has(i - 1);
      if (!isJump) {
        pushTransitionPoint(ctrlPts, prevCell, pc);
      }
      const pn = new THREE.Vector3(pc.normal.x, pc.normal.y, pc.normal.z).normalize();
      ctrlPts.push({ pos: cellWorldCenter(pc, SURFACE_OFFSET + 0.03), normal: pn, jump: isJump || undefined });
      prevCell = pc;
    }

    const exitDirVec = new THREE.Vector3(check.exitDir.x, check.exitDir.y, check.exitDir.z).normalize();
    const exitNormVec = new THREE.Vector3(
      check.exitCell.normal.x,
      check.exitCell.normal.y,
      check.exitCell.normal.z
    ).normalize();
    const lastPt = ctrlPts[ctrlPts.length - 1].pos;

    if (check.clear) {
      ctrlPts.push({
        pos: lastPt.clone().addScaledVector(exitDirVec, 2.3),
        normal: exitNormVec,
      });
      this.previewLineMat.color.setHex(
        check.crossedPortalIds.length > 0 ? 0x38bdf8 : this.skin === 'ink' ? 0x0284c7 : 0x22e8ff
      );
      this.previewBeaconMat.color.setHex(this.skin === 'ink' ? 0x0284c7 : 0x34d399);
    } else {
      const stopLen = check.pathCells.length === 0 ? Math.max(0.25, Math.min(check.distanceSteps, 1.0)) : 0.45;
      ctrlPts.push({
        pos: lastPt.clone().addScaledVector(exitDirVec, stopLen),
        normal: exitNormVec,
      });
      this.previewLineMat.color.setHex(0xff3d64);
      this.previewBeaconMat.color.setHex(0xff3d64);
    }

    // Write LineSegments pairs while skipping cross-cube portal jumps!
    let vertCount = 0;
    for (let i = 0; i < ctrlPts.length - 1 && vertCount + 2 <= 128; i++) {
      if (ctrlPts[i + 1].jump) continue;
      const a = ctrlPts[i].pos;
      const b = ctrlPts[i + 1].pos;
      this.previewPositions[vertCount * 3] = a.x;
      this.previewPositions[vertCount * 3 + 1] = a.y;
      this.previewPositions[vertCount * 3 + 2] = a.z;
      vertCount++;
      this.previewPositions[vertCount * 3] = b.x;
      this.previewPositions[vertCount * 3 + 1] = b.y;
      this.previewPositions[vertCount * 3 + 2] = b.z;
      vertCount++;
    }
    const attr = this.previewLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.previewLine.geometry.setDrawRange(0, vertCount);
    this.previewLine.visible = vertCount >= 2;

    const endPt = ctrlPts[ctrlPts.length - 1];
    this.previewBeacon.position.copy(endPt.pos);
    this.previewBeacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endPt.normal);
    this.previewBeacon.visible = true;
  }

  private hidePathPreview(): void {
    this.previewLine.visible = false;
    this.previewBeacon.visible = false;
    this.lastPreviewKey = '';
  }

  public loadPuzzle(puzzle: PuzzleLevel, remainingIdsFilter: string[] | null = null): void {
    this.clearCrystal();
    this.clearMechanics();
    this.clearArrows();
    this.activePointers.clear();
    this.isPointerDown = false;
    this.dragMode = 'none';
    this.controls.enabled = true;

    this.currentVoxels = puzzle.voxels;
    this.currentObstacles = puzzle.obstacles ?? [];
    this.currentEdgeRails = puzzle.edgeRails ?? [];
    this.currentDifficulty = puzzle.difficulty;
    this.currentLevelNum = puzzle.level;
    this.levelPhaseOffset = (puzzle.level * 0.73) % 3;
    this.voxelSet = new Set(puzzle.voxels.map(voxelKey));
    this.recoilPos.set(0, 0, 0);
    this.recoilVel.set(0, 0, 0);

    const atmos = TIER_ATMOSPHERE[puzzle.difficulty] || TIER_ATMOSPHERE.Easy;

    // 1. Semi-Opaque Frosted Rubik Shell (depthWrite: true blocks cluttered back-face arrows while faint inner edges show opposite contour)
    const { shellGeo, gridLineGeo } = buildPolycubeExteriorGeometry(puzzle.voxels);

    const frostedCrystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: this.theme === 'dark' ? atmos.crystalEmissive : 0x162238,
      emissiveIntensity: 0.13,
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
      transparent: this.cubeOpacityMode !== 'solid',
      opacity: this.cubeOpacityMode === 'solid' ? 1.0 : this.cubeOpacityMode === 'crystal' ? 0.8 : 0.94,
      depthTest: true,
      depthWrite: this.cubeOpacityMode !== 'crystal',
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      side: THREE.FrontSide,
    });
    const frostedShell = new THREE.Mesh(shellGeo, frostedCrystalMat);
    frostedShell.userData.isCrystalShell = true;
    frostedShell.renderOrder = 2;
    this.crystalShellMesh = frostedShell;
    this.crystalGroup.add(frostedShell);

    const edgesGeo = new THREE.EdgesGeometry(shellGeo, 25);
    const innerEdgesMat = new THREE.LineBasicMaterial({
      color: this.theme === 'dark' ? atmos.edge : 0x6366f1,
      transparent: true,
      opacity: this.cubeOpacityMode === 'solid' ? 0 : this.theme === 'dark' ? 0.14 : 0.11,
      depthTest: false,
      depthWrite: false,
    });
    const innerEdgeLines = new THREE.LineSegments(edgesGeo, innerEdgesMat);
    innerEdgeLines.userData.isCrystalInnerEdge = true;
    innerEdgeLines.renderOrder = 4;
    innerEdgeLines.visible = this.cubeOpacityMode !== 'solid';
    this.crystalGroup.add(innerEdgeLines);

    const edgesMat = new THREE.LineBasicMaterial({
      color: this.theme === 'dark' ? atmos.edge : 0x818cf8,
      transparent: true,
      opacity: this.theme === 'dark' ? 0.88 : 0.72,
      depthTest: true,
      depthWrite: false,
    });
    const edgeLines = new THREE.LineSegments(edgesGeo.clone(), edgesMat);
    edgeLines.userData.isCrystalEdge = true;
    edgeLines.renderOrder = 3;
    this.crystalGroup.add(edgeLines);

    const gridMat = new THREE.LineBasicMaterial({
      color: this.theme === 'dark' ? 0x7067d4 : 0x6366f1,
      transparent: true,
      opacity: this.theme === 'dark' ? 0.22 : 0.18,
      depthTest: true,
      depthWrite: false,
    });
    const gridLines = new THREE.LineSegments(gridLineGeo, gridMat);
    gridLines.userData.isCrystalGrid = true;
    gridLines.renderOrder = 3;
    this.crystalGroup.add(gridLines);

    // 2. Build 3D Obstacles & 2-Face Golden Edge Rails
    this.buildMechanicsMeshes(this.currentObstacles, this.currentEdgeRails);

    // Compute exact bounding sphere to frame compact 3x3x3 cubes AND colossal 14x14x14 cubes proportionally
    let minY = 0;
    let maxRadius = 1.9;
    for (const v of puzzle.voxels) {
      if (v.y - 0.5 < minY) minY = v.y - 0.5;
      const r = Math.hypot(v.x, v.y, v.z) + 0.75;
      if (r > maxRadius) maxRadius = r;
    }
    this.glowPlane.position.y = minY - 1.45;
    this.glowPlane.scale.setScalar(Math.max(0.85, maxRadius * 0.48));
    this.lastMaxRadius = maxRadius;
    this.updateCameraBoundsForViewport(false);

    // 3. Build pooled 3-draw-call InstancedMesh arrows (1-head, 2-head dual, and 3-head triple!)
    const arrowsToBuild = remainingIdsFilter
      ? puzzle.arrows.filter((a) => remainingIdsFilter.includes(a.id))
      : puzzle.arrows;
    const finalArrows = arrowsToBuild.length > 0 ? arrowsToBuild : puzzle.arrows;

    const prepared = finalArrows.map((arrow) => {
      const heads = arrow.heads && arrow.heads.length > 0
        ? arrow.heads
        : [{ cell: arrow.cells[arrow.cells.length - 1], dir: arrow.headDir }];

      let baseSpine: SpinePoint[] = [];
      let bodyLen = 1.0;
      let staticSegs: StaticSegTransform[] = [];
      let staticJoints: THREE.Vector3[] = [];
      let staticHeads: StaticHeadTransform[] = [];

      if (arrow.kind === 'triple') {
        const fork = buildTripleForkVisuals(arrow);
        staticSegs = fork.segs;
        staticJoints = fork.joints;
        staticHeads = fork.heads;
        // Fallback linear spine for launch animation (replaced dynamically on launch)
        const hub = arrow.cells[1] ?? arrow.cells[0];
        const built = buildLinearSpineWithRunway([hub, heads[0].cell], heads[0].dir, null);
        baseSpine = built.spine;
        bodyLen = built.bodyLen;
      } else {
        const tailDir = arrow.kind === 'dual' && heads[1] ? heads[1].dir : null;
        const built = buildLinearSpineWithRunway(arrow.cells, heads[0].dir, tailDir);
        baseSpine = built.spine;
        bodyLen = built.bodyLen;
      }

      // Reserve enough segment & joint capacity to handle 5-point Bezier fillets + curved redirect/rail runways smoothly!
      const segCap = Math.max(baseSpine.length + 28, staticSegs.length + 14);
      const jointCap = Math.max(segCap + 1, staticJoints.length + 14);
      const headCount = heads.length;

      return { arrow, heads, baseSpine, bodyLen, staticSegs, staticJoints, staticHeads, segCap, jointCap, headCount };
    });

    let totalSegs = 0;
    let totalJoints = 0;
    let totalHeads = 0;
    let totalHits = 0;

    for (const item of prepared) {
      totalSegs += item.segCap;
      totalJoints += item.jointCap;
      totalHeads += item.headCount;
      totalHits += item.arrow.cells.length;
    }

    const segInst = new THREE.InstancedMesh(this.segGeo, this.arrowBodyMat, Math.max(1, totalSegs));
    segInst.frustumCulled = false;
    segInst.renderOrder = 5;

    const jointInst = new THREE.InstancedMesh(this.jointGeo, this.arrowBodyMat, Math.max(1, totalJoints));
    jointInst.frustumCulled = false;
    jointInst.renderOrder = 5;

    const headInst = new THREE.InstancedMesh(this.headGeo, this.arrowHeadMat, Math.max(1, totalHeads));
    headInst.frustumCulled = false;
    headInst.renderOrder = 5;

    const hitInst = new THREE.InstancedMesh(this.hitGeo, this.hitMat, Math.max(1, totalHits));
    hitInst.frustumCulled = false;

    for (let i = 0; i < totalSegs; i++) {
      segInst.setMatrixAt(i, _zeroScaleMat);
      segInst.setColorAt(i, COLOR_SINGLE);
    }
    for (let i = 0; i < totalJoints; i++) {
      jointInst.setMatrixAt(i, _zeroScaleMat);
      jointInst.setColorAt(i, COLOR_SINGLE);
    }
    for (let i = 0; i < totalHeads; i++) {
      headInst.setMatrixAt(i, _zeroScaleMat);
      headInst.setColorAt(i, COLOR_SINGLE);
    }

    this.segInstanced = segInst;
    this.jointInstanced = jointInst;
    this.headInstanced = headInst;
    this.hitInstanced = hitInst;
    this.hitInstanceToArrowId = new Array<string>(totalHits);

    this.puzzleGroup.add(segInst);
    this.puzzleGroup.add(jointInst);
    this.puzzleGroup.add(headInst);
    this.puzzleGroup.add(hitInst);

    let segCursor = 0;
    let jointCursor = 0;
    let headCursor = 0;
    let hitCursor = 0;

    for (const item of prepared) {
      const { arrow, heads } = item;
      const hitStart = hitCursor;

      for (const c of arrow.cells) {
        _dummy.position.copy(cellWorldCenter(c, 0.045));
        _v1.set(c.normal.x, c.normal.y, c.normal.z).normalize();
        _dummy.quaternion.setFromUnitVectors(_up, _v1);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        hitInst.setMatrixAt(hitCursor, _dummy.matrix);
        this.hitInstanceToArrowId[hitCursor] = arrow.id;
        hitCursor++;
      }

      const headWorldPositions = heads.map((h) => {
        const d = new THREE.Vector3(h.dir.x, h.dir.y, h.dir.z).normalize();
        return cellWorldCenter(h.cell).addScaledVector(d, 0.22);
      });
      const headDirVecs = heads.map((h) => new THREE.Vector3(h.dir.x, h.dir.y, h.dir.z).normalize());
      const headNormalVecs = heads.map((h) => new THREE.Vector3(h.cell.normal.x, h.cell.normal.y, h.cell.normal.z).normalize());

      const frozenLayers = arrow.frozenLayers ?? 0;
      const iceShellGroup = frozenLayers > 0 ? this.createIceShellForArrow(arrow) : null;
      if (iceShellGroup) this.statusGroup.add(iceShellGroup);

      const keyBadgeGroup = arrow.keyRole ? this.createKeyBadgeForArrow(arrow, arrow.keyRole) : null;
      if (keyBadgeGroup) this.statusGroup.add(keyBadgeGroup);

      const entity: ArrowEntity = {
        data: arrow,
        baseSpine: item.baseSpine,
        bodyLen: item.bodyLen,
        activeSpine: item.baseSpine,
        activeBodyLen: item.bodyLen,
        activeHeadIndex: 0,
        staticSegs: item.staticSegs,
        staticJoints: item.staticJoints,
        staticHeads: item.staticHeads,
        headWorldPositions,
        headDirVecs,
        headNormalVecs,
        segStart: segCursor,
        segCap: item.segCap,
        activeSegCount: 0,
        jointStart: jointCursor,
        jointCap: item.jointCap,
        activeJointCount: 0,
        headStart: headCursor,
        headCount: item.headCount,
        hitStart,
        hitCount: arrow.cells.length,
        state: 'idle',
        offset: 0,
        lastRenderedOffset: -999,
        lastRenderedScale: -1,
        lastRenderedHover: -1,
        lastColorKey: -1,
        velocity: 0,
        flyTime: 0,
        bouncePhase: 0,
        bounceDist: 0,
        bounceDirVec: headDirVecs[0].clone(),
        flashTimer: 0,
        xrayGlow: 0,
        entranceScale: 0.05,
        hoverBoost: 1.0,
        removed: false,
        frozenRemaining: frozenLayers,
        iceShellGroup,
        keyBadgeGroup,
      };

      segCursor += item.segCap;
      jointCursor += item.jointCap;
      headCursor += item.headCount;

      this.writeArrowInstances(entity, 0, 0.05, 1.0);
      this.writeArrowIdleColor(entity);
      this.entities.set(arrow.id, entity);
    }

    this.locksActive = finalArrows.some((a) => a.keyRole === 'key');
    if (!this.locksActive) {
      for (const ent of this.entities.values()) {
        if (ent.data.keyRole === 'locked' && ent.keyBadgeGroup) {
          ent.keyBadgeGroup.visible = false;
        }
      }
    }

    segInst.instanceMatrix.needsUpdate = true;
    jointInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    hitInst.instanceMatrix.needsUpdate = true;
    hitInst.computeBoundingSphere();

    if (segInst.instanceColor) segInst.instanceColor.needsUpdate = true;
    if (jointInst.instanceColor) jointInst.instanceColor.needsUpdate = true;
    if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;

    this.applySkinAndTheme();
    this.resetCamera();
  }

  private writeArrowInstances(ent: ArrowEntity, offset: number, groupScale: number, hoverBoost: number): void {
    const segInst = this.segInstanced;
    const jointInst = this.jointInstanced;
    const headInst = this.headInstanced;
    if (!segInst || !jointInst || !headInst) return;

    if (ent.removed || groupScale <= 0.005) {
      for (let i = 0; i < ent.segCap; i++) segInst.setMatrixAt(ent.segStart + i, _zeroScaleMat);
      for (let i = 0; i < ent.jointCap; i++) jointInst.setMatrixAt(ent.jointStart + i, _zeroScaleMat);
      for (let i = 0; i < ent.headCount; i++) headInst.setMatrixAt(ent.headStart + i, _zeroScaleMat);
      ent.lastRenderedOffset = offset;
      ent.lastRenderedScale = groupScale;
      ent.lastRenderedHover = hoverBoost;
      return;
    }

    // --- Case 1: Branched 3-Head Fork Arrow while idle / dragging / bouncing ---
    if (ent.data.kind === 'triple' && ent.state !== 'flying') {
      const nudgeX = ent.bounceDirVec.x * offset;
      const nudgeY = ent.bounceDirVec.y * offset;
      const nudgeZ = ent.bounceDirVec.z * offset;

      for (let i = 0; i < ent.segCap; i++) {
        const idx = ent.segStart + i;
        if (i < ent.staticSegs.length) {
          const s = ent.staticSegs[i];
          _v1.set(s.a.x + nudgeX, s.a.y + nudgeY, s.a.z + nudgeZ);
          _v2.set(s.b.x + nudgeX, s.b.y + nudgeY, s.b.z + nudgeZ);
          _v3.subVectors(_v2, _v1);
          const len = _v3.length();
          if (len > 0.0015) {
            _dummy.position.addVectors(_v1, _v2).multiplyScalar(0.5 * groupScale);
            _v3.divideScalar(len);
            _dummy.quaternion.setFromUnitVectors(_up, _v3);
            _dummy.scale.set(groupScale, len * groupScale, groupScale);
            _dummy.updateMatrix();
            segInst.setMatrixAt(idx, _dummy.matrix);
          } else {
            segInst.setMatrixAt(idx, _zeroScaleMat);
          }
        } else {
          segInst.setMatrixAt(idx, _zeroScaleMat);
        }
      }

      for (let i = 0; i < ent.jointCap; i++) {
        const idx = ent.jointStart + i;
        if (i < ent.staticJoints.length) {
          const jp = ent.staticJoints[i];
          _dummy.position.set(
            (jp.x + nudgeX) * groupScale,
            (jp.y + nudgeY) * groupScale,
            (jp.z + nudgeZ) * groupScale
          );
          _dummy.quaternion.identity();
          _dummy.scale.setScalar(groupScale);
          _dummy.updateMatrix();
          jointInst.setMatrixAt(idx, _dummy.matrix);
        } else {
          jointInst.setMatrixAt(idx, _zeroScaleMat);
        }
      }

      for (let i = 0; i < ent.headCount; i++) {
        const idx = ent.headStart + i;
        const hd = ent.staticHeads[i];
        if (hd) {
          _dummy.position.set(
            (hd.pos.x + nudgeX) * groupScale,
            (hd.pos.y + nudgeY) * groupScale,
            (hd.pos.z + nudgeZ) * groupScale
          );
          _v4.crossVectors(hd.normal, hd.dir).normalize();
          if (_v4.lengthSq() < 0.001) _v4.set(1, 0, 0);
          _mat4.makeBasis(_v4, hd.normal, hd.dir);
          _dummy.quaternion.setFromRotationMatrix(_mat4);
          _dummy.scale.setScalar(groupScale * hoverBoost);
          _dummy.updateMatrix();
          headInst.setMatrixAt(idx, _dummy.matrix);
        } else {
          headInst.setMatrixAt(idx, _zeroScaleMat);
        }
      }

      ent.lastRenderedOffset = offset;
      ent.lastRenderedScale = groupScale;
      ent.lastRenderedHover = hoverBoost;
      return;
    }

    // --- Case 2: Spine-Following Ribbon (1-Head, 2-Head Dual, OR Flying 3-Head Launch Stream!) ---
    const spine = ent.activeSpine;
    const bodyLen = ent.activeBodyLen;
    const startArc = offset;
    const headArc = offset + bodyLen;
    const neckArc = Math.max(startArc + 0.04, headArc - HEAD_INSET);
    const tailInsetArc = ent.data.kind === 'dual' && ent.state !== 'flying' ? Math.min(neckArc - 0.04, startArc + HEAD_INSET) : startArc;

    const ptsX = this.scratchPtsX;
    const ptsY = this.scratchPtsY;
    const ptsZ = this.scratchPtsZ;
    const ptsJump = this.scratchPtsJump;
    ptsX.length = 0;
    ptsY.length = 0;
    ptsZ.length = 0;
    ptsJump.length = 0;

    sampleSpine(spine, tailInsetArc, _v1, _v2, _v3);
    ptsX.push(_v1.x);
    ptsY.push(_v1.y);
    ptsZ.push(_v1.z);
    ptsJump.push(false);

    for (let i = 0; i < spine.length; i++) {
      const sp = spine[i];
      if (sp.arc > tailInsetArc + 0.004 && sp.arc < neckArc - 0.004) {
        ptsX.push(sp.pos.x);
        ptsY.push(sp.pos.y);
        ptsZ.push(sp.pos.z);
        ptsJump.push(Boolean(sp.jump));
      }
    }

    sampleSpine(spine, neckArc, _v1, _v2, _v3);
    ptsX.push(_v1.x);
    ptsY.push(_v1.y);
    ptsZ.push(_v1.z);
    ptsJump.push(false);

    const numPts = ptsX.length;
    const numSegs = Math.max(0, numPts - 1);

    for (let i = 0; i < ent.segCap; i++) {
      const idx = ent.segStart + i;
      if (i < numSegs && !ptsJump[i + 1]) {
        _v1.set(ptsX[i], ptsY[i], ptsZ[i]);
        _v2.set(ptsX[i + 1], ptsY[i + 1], ptsZ[i + 1]);
        _v3.subVectors(_v2, _v1);
        const len = _v3.length();
        if (len > 0.0015) {
          _dummy.position.addVectors(_v1, _v2).multiplyScalar(0.5 * groupScale);
          _v3.divideScalar(len);
          _dummy.quaternion.setFromUnitVectors(_up, _v3);
          _dummy.scale.set(groupScale, len * groupScale, groupScale);
          _dummy.updateMatrix();
          segInst.setMatrixAt(idx, _dummy.matrix);
        } else {
          segInst.setMatrixAt(idx, _zeroScaleMat);
        }
      } else {
        segInst.setMatrixAt(idx, _zeroScaleMat);
      }
    }

    for (let i = 0; i < ent.jointCap; i++) {
      const idx = ent.jointStart + i;
      if (i < numPts) {
        _dummy.position.set(ptsX[i] * groupScale, ptsY[i] * groupScale, ptsZ[i] * groupScale);
        _dummy.quaternion.identity();
        _dummy.scale.setScalar(groupScale);
        _dummy.updateMatrix();
        jointInst.setMatrixAt(idx, _dummy.matrix);
      } else {
        jointInst.setMatrixAt(idx, _zeroScaleMat);
      }
    }

    // Lead arrowhead at headArc
    sampleSpine(spine, headArc, _v1, _v2, _v3);
    _dummy.position.copy(_v1).multiplyScalar(groupScale);
    _v4.crossVectors(_v3, _v2).normalize();
    if (_v4.lengthSq() < 0.001) _v4.set(1, 0, 0);
    _mat4.makeBasis(_v4, _v3, _v2);
    _dummy.quaternion.setFromRotationMatrix(_mat4);
    _dummy.scale.setScalar(groupScale * hoverBoost);
    _dummy.updateMatrix();
    headInst.setMatrixAt(ent.headStart, _dummy.matrix);

    // Optional 2nd arrowhead at tail end for 2-Head Dual arrows!
    for (let h = 1; h < ent.headCount; h++) {
      const hIdx = ent.headStart + h;
      if (ent.data.kind === 'dual' && h === 1 && ent.state !== 'flying') {
        sampleSpine(spine, startArc, _v1, _v2, _v3);
        _v2.negate(); // point backward out of tail end!
        _dummy.position.copy(_v1).multiplyScalar(groupScale);
        _v4.crossVectors(_v3, _v2).normalize();
        if (_v4.lengthSq() < 0.001) _v4.set(1, 0, 0);
        _mat4.makeBasis(_v4, _v3, _v2);
        _dummy.quaternion.setFromRotationMatrix(_mat4);
        _dummy.scale.setScalar(groupScale * hoverBoost);
        _dummy.updateMatrix();
        headInst.setMatrixAt(hIdx, _dummy.matrix);
      } else {
        headInst.setMatrixAt(hIdx, _zeroScaleMat);
      }
    }

    const prevActiveSegs = ent.activeSegCount;
    const prevActiveJoints = ent.activeJointCount;
    ent.activeSegCount = Math.min(numSegs, ent.segCap);
    ent.activeJointCount = Math.min(numPts, ent.jointCap);

    // Keep the chill Blue-to-Yellow gradient mapped cleanly across exact active segments if ribbon length changed!
    if (
      ent.data.kind === 'dual' &&
      ent.lastColorKey === 0 &&
      (ent.activeSegCount !== prevActiveSegs || ent.activeJointCount !== prevActiveJoints)
    ) {
      this.writeArrowIdleColor(ent);
    }

    ent.lastRenderedOffset = offset;
    ent.lastRenderedScale = groupScale;
    ent.lastRenderedHover = hoverBoost;
  }

  private sampleChillDualGradient(t: number, out: THREE.Color): THREE.Color {
    const cStart = this.skin === 'ink' ? COLOR_DUAL_INK_BLUE : COLOR_DUAL_BLUE;
    const cMid = this.skin === 'ink' ? COLOR_DUAL_INK_MID : COLOR_DUAL_MID;
    const cEnd = this.skin === 'ink' ? COLOR_DUAL_INK_YELLOW : COLOR_DUAL_YELLOW;
    const clamped = Math.max(0, Math.min(1, t));
    if (clamped < 0.5) {
      return out.copy(cStart).lerp(cMid, clamped * 2);
    }
    return out.copy(cMid).lerp(cEnd, (clamped - 0.5) * 2);
  }

  private writeArrowDualGradient(ent: ArrowEntity): void {
    const segInst = this.segInstanced;
    const jointInst = this.jointInstanced;
    const headInst = this.headInstanced;
    if (!segInst || !jointInst || !headInst) return;

    const segCount = Math.max(1, ent.activeSegCount || ent.segCap);
    const jointCount = Math.max(1, ent.activeJointCount || ent.jointCap);

    for (let i = 0; i < ent.segCap; i++) {
      const t = segCount > 1 ? Math.min(1, i / (segCount - 1)) : 0.5;
      this.sampleChillDualGradient(t, _color);
      segInst.setColorAt(ent.segStart + i, _color);
    }
    for (let i = 0; i < ent.jointCap; i++) {
      const t = jointCount > 1 ? Math.min(1, i / (jointCount - 1)) : 0.5;
      this.sampleChillDualGradient(t, _color);
      jointInst.setColorAt(ent.jointStart + i, _color);
    }

    // Head 0 (lead at headArc) = Warm Chill Sun-Yellow; Head 1 (tail at startArc) = Chill Ocean Aqua-Blue!
    const head0Color = this.skin === 'ink' ? COLOR_DUAL_INK_YELLOW : COLOR_DUAL_YELLOW;
    const head1Color = this.skin === 'ink' ? COLOR_DUAL_INK_BLUE : COLOR_DUAL_BLUE;
    for (let h = 0; h < ent.headCount; h++) {
      headInst.setColorAt(ent.headStart + h, h === 0 ? head0Color : head1Color);
    }
  }

  private writeArrowIdleColor(ent: ArrowEntity): void {
    if (ent.data.kind === 'dual' && ent.frozenRemaining === 0 && ent.data.keyRole !== 'key') {
      this.writeArrowDualGradient(ent);
      return;
    }
    this.writeArrowColor(ent, this.getIdleColorForEntity(ent));
  }

  private writeArrowColor(ent: ArrowEntity, color: THREE.Color): void {
    const segInst = this.segInstanced;
    const jointInst = this.jointInstanced;
    const headInst = this.headInstanced;
    if (!segInst || !jointInst || !headInst) return;

    for (let i = 0; i < ent.segCap; i++) segInst.setColorAt(ent.segStart + i, color);
    for (let i = 0; i < ent.jointCap; i++) jointInst.setColorAt(ent.jointStart + i, color);
    for (let i = 0; i < ent.headCount; i++) headInst.setColorAt(ent.headStart + i, color);
  }

  private disableArrowHitboxes(ent: ArrowEntity): void {
    const hitInst = this.hitInstanced;
    if (!hitInst) return;
    for (let i = 0; i < ent.hitCount; i++) {
      const idx = ent.hitStart + i;
      hitInst.setMatrixAt(idx, _zeroScaleMat);
      this.hitInstanceToArrowId[idx] = '';
    }
    hitInst.instanceMatrix.needsUpdate = true;
  }

  private updateCameraBoundsForViewport(preserveZoomRatio: boolean): void {
    const aspect = Math.max(0.35, this.camera.aspect);
    // Compensate vertical-FOV narrowing on portrait mobile viewports so the cube fits cleanly inside the frame
    const portraitBoost = aspect < 1 ? Math.min(1.92, 1 / Math.pow(aspect, 0.78)) : 1;
    const prevDefault = this.defaultCamDistance;
    this.defaultCamDistance = Math.max(7.2, this.lastMaxRadius * 2.5 + 2.3) * portraitBoost;
    this.controls.minDistance = Math.max(3.8, this.lastMaxRadius * 0.92);
    this.controls.maxDistance = Math.max(52, this.defaultCamDistance * 2.9);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = Math.max(36, this.defaultCamDistance * 2.2);
      this.scene.fog.far = Math.max(115, this.defaultCamDistance * 5.8);
    }
    if (preserveZoomRatio && prevDefault > 0.01) {
      const curDist = this.camera.position.length();
      const ratio = curDist / prevDefault;
      const nextDist = THREE.MathUtils.clamp(
        this.defaultCamDistance * ratio,
        this.controls.minDistance,
        this.controls.maxDistance
      );
      this.camera.position.setLength(nextDist);
      this.camera.lookAt(0, 0, 0);
    }
  }

  public resetCamera(): void {
    const dir = new THREE.Vector3(0.58, 0.44, 0.68).normalize();
    this.targetCamPos = dir.multiplyScalar(this.defaultCamDistance);
  }

  public zoomCamera(factor: number): void {
    const basePos = this.targetCamPos ?? this.camera.position;
    const curDist = Math.max(0.01, basePos.length());
    const nextDist = THREE.MathUtils.clamp(
      curDist * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    this.targetCamPos = basePos.clone().normalize().multiplyScalar(nextDist);
  }

  public highlightHint(arrowId: string): void {
    const ent = this.entities.get(arrowId);
    if (!ent || ent.state === 'flying' || ent.state === 'exploding' || ent.removed) return;

    this.hintTargetId = arrowId;

    // Find which head (for 2-head dual arrows, yellow 0 or blue 1) is clear right now, or guarded by a Stop Barrier!
    const activeData = this.getActiveArrowData();
    const clearHeadIdx = findClearHeadIndex(
      ent.data,
      activeData,
      this.voxelSet,
      this.currentObstacles,
      this.currentEdgeRails,
      this.disabledStopIds,
      this.spinnerDirOverrides
    );

    let focusHeadIdx = clearHeadIdx >= 0 ? clearHeadIdx : 0;

    if (clearHeadIdx < 0) {
      const checkCount = ent.data.kind === 'dual' ? ent.data.heads.length : 1;
      for (let hi = 0; hi < checkCount; hi++) {
        const check = checkArrowPath(
          ent.data,
          activeData,
          this.voxelSet,
          this.currentObstacles,
          this.currentEdgeRails,
          hi,
          32,
          this.disabledStopIds,
          this.spinnerDirOverrides
        );
        if (!check.clear && check.hitObstacleId) {
          const stopEnt = this.stopEntities.get(check.hitObstacleId);
          if (stopEnt) {
            stopEnt.flashTimer = 1.6;
            this.spawnShockwave(stopEnt.group.position, 0x10b981, 1.5);
            focusHeadIdx = check.headIndex;
            break;
          }
        }
      }
    }

    const focusPos = ent.headWorldPositions[focusHeadIdx] ?? ent.headWorldPositions[0];
    const focusNorm = ent.headNormalVecs[focusHeadIdx] ?? ent.headNormalVecs[0];
    const viewDir = focusPos.clone().addScaledVector(focusNorm, 2.5);
    if (viewDir.lengthSq() < 0.01) viewDir.set(1, 0.7, 1);
    viewDir.normalize();
    viewDir.y = THREE.MathUtils.clamp(viewDir.y + 0.25, -0.75, 0.85);
    viewDir.normalize();
    this.targetCamPos = viewDir.multiplyScalar(this.defaultCamDistance);
  }

  public triggerXRayScan(): number {
    const activeData = this.getActiveArrowData();
    const free = getFreeArrows(
      activeData,
      this.currentVoxels,
      this.currentObstacles,
      this.currentEdgeRails,
      this.getFrozenMap(),
      this.locksActive,
      this.disabledStopIds,
      this.spinnerDirOverrides
    );
    for (const a of free) {
      const ent = this.entities.get(a.id);
      if (ent) ent.xrayGlow = 4.0;
    }
    this.fovOffset = -1.2;
    return free.length;
  }

  public getDisabledStopIds(): Set<string> {
    return new Set(this.disabledStopIds);
  }

  public getSpinnerDirOverrides(): Map<string, Vec3Int> {
    const m = new Map<string, Vec3Int>();
    for (const [k, v] of this.spinnerDirOverrides.entries()) {
      m.set(k, { ...v });
    }
    return m;
  }

  public getFrozenMap(): Map<string, number> {
    const m = new Map<string, number>();
    for (const [id, ent] of this.entities.entries()) {
      if (!ent.removed && ent.state !== 'flying' && ent.state !== 'exploding' && ent.frozenRemaining > 0) {
        m.set(id, ent.frozenRemaining);
      }
    }
    return m;
  }

  public areLocksActive(): boolean {
    return this.locksActive;
  }

  public getLastPreMoveSnapshot(): BoardUndoSnapshot | null {
    return this.lastPreMoveSnapshot;
  }

  public getBoardStateSnapshot(): BoardUndoSnapshot {
    const remainingIds = this.getRemainingBlockIds();
    const frozenEntries: [string, number][] = [];
    for (const [id, ent] of this.entities.entries()) {
      if (!ent.removed && ent.state !== 'flying' && ent.state !== 'exploding' && ent.frozenRemaining > 0) {
        frozenEntries.push([id, ent.frozenRemaining]);
      }
    }
    const stopStates: [string, number][] = [];
    for (const [id, stopEnt] of this.stopEntities.entries()) {
      if (stopEnt.openMovesLeft > 0) {
        stopStates.push([id, stopEnt.openMovesLeft]);
      }
    }
    const spinnerDirs: [string, Vec3Int][] = [];
    for (const [id, dir] of this.spinnerDirOverrides.entries()) {
      spinnerDirs.push([id, { ...dir }]);
    }
    return { remainingIds, frozenEntries, locksActive: this.locksActive, stopStates, spinnerDirs };
  }

  /** Instant Undo: restores removed arrows, hitboxes, frozen layers, golden lock emblems, Stop Barriers & Spinner angles */
  public restoreBoardState(snapshot: BoardUndoSnapshot): void {
    this.clearWandTimers();
    this.hidePathPreview();
    const remSet = new Set(snapshot.remainingIds);
    const frozenLookup = new Map<string, number>(snapshot.frozenEntries);
    const stopLookup = new Map<string, number>(snapshot.stopStates ?? []);
    const spinnerLookup = new Map<string, Vec3Int>(snapshot.spinnerDirs ?? []);
    this.locksActive = snapshot.locksActive;

    this.disabledStopIds.clear();
    for (const [id, stopEnt] of this.stopEntities.entries()) {
      const rem = stopLookup.get(id) ?? 0;
      stopEnt.openMovesLeft = rem;
      if (rem > 0) this.disabledStopIds.add(id);
    }
    this.stopVersion++;

    for (const [id, sp] of this.spinnerEntities.entries()) {
      const savedDir = spinnerLookup.get(id) ?? sp.initialDir;
      sp.currentDir = { ...savedDir };
      this.spinnerDirOverrides.set(id, { ...savedDir });
      // Compute exact quarter-turn step count (0..3) from initialDir to savedDir
      let steps = 0;
      let probe = { ...sp.initialDir };
      for (let k = 0; k < 4; k++) {
        if (probe.x === savedDir.x && probe.y === savedDir.y && probe.z === savedDir.z) {
          steps = k;
          break;
        }
        probe = rotateDirOnFace(sp.obstacle.cell.normal, probe);
      }
      sp.targetSpinAngle = -steps * (Math.PI / 2);
      sp.spinAngle = sp.targetSpinAngle;
      sp.dialGroup.rotation.y = sp.spinAngle;
    }
    this.spinnerVersion++;

    const hitInst = this.hitInstanced;

    for (const [id, ent] of this.entities.entries()) {
      const shouldBeActive = remSet.has(id);
      if (shouldBeActive) {
        ent.removed = false;
        ent.state = 'idle';
        ent.offset = 0;
        ent.velocity = 0;
        ent.flyTime = 0;
        ent.activeSpine = ent.baseSpine;
        ent.activeBodyLen = ent.bodyLen;
        ent.entranceScale = 0.25;
        ent.lastRenderedOffset = -999;
        ent.lastColorKey = -1;
        ent.frozenRemaining = frozenLookup.get(id) ?? 0;

        if (ent.iceShellGroup) {
          ent.iceShellGroup.visible = ent.frozenRemaining > 0;
          ent.iceShellGroup.scale.setScalar(1);
        }
        if (ent.keyBadgeGroup) {
          ent.keyBadgeGroup.visible =
            ent.data.keyRole === 'key' || (ent.data.keyRole === 'locked' && this.locksActive);
        }

        if (hitInst) {
          for (let i = 0; i < ent.data.cells.length; i++) {
            const c = ent.data.cells[i];
            const idx = ent.hitStart + i;
            _dummy.position.copy(cellWorldCenter(c, 0.045));
            _v1.set(c.normal.x, c.normal.y, c.normal.z).normalize();
            _dummy.quaternion.setFromUnitVectors(_up, _v1);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            hitInst.setMatrixAt(idx, _dummy.matrix);
            this.hitInstanceToArrowId[idx] = id;
          }
        }
      }
    }

    if (hitInst) {
      hitInst.instanceMatrix.needsUpdate = true;
      hitInst.computeBoundingSphere();
    }
  }

  /** Toggle / disarm a Red Stop Barrier on direct tap (depresses flush in emerald green for 2 arrow clears) */
  private toggleStopObstacle(stopId: string): void {
    const stopEnt = this.stopEntities.get(stopId);
    if (!stopEnt) return;

    this.hidePathPreview();
    if (stopEnt.openMovesLeft > 0) {
      stopEnt.openMovesLeft = 0;
      this.disabledStopIds.delete(stopId);
      this.stopVersion++;
      this.spawnParticles(stopEnt.group.position, COLOR_STOP_ACTIVE, 10, 3.6);
      this.spawnShockwave(stopEnt.group.position, 0xff2b55, 1.15);
      this.callbacks.onToggleStop?.(false);
    } else {
      stopEnt.openMovesLeft = 2;
      this.disabledStopIds.add(stopId);
      this.stopVersion++;
      this.spawnParticles(stopEnt.group.position, COLOR_STOP_OPEN, 14, 4.2);
      this.spawnShockwave(stopEnt.group.position, 0x10b981, 1.35);
      this.callbacks.onToggleStop?.(true);
    }
  }

  /** Rotate a Magenta Spinner Turntable 90° clockwise (triggered automatically when an arrow crosses it, or via direct tap!) */
  private rotateSpinnerObstacle(spinnerId: string, manualTap = false): void {
    const sp = this.spinnerEntities.get(spinnerId);
    if (!sp) return;

    this.hidePathPreview();
    sp.currentDir = rotateDirOnFace(sp.obstacle.cell.normal, sp.currentDir);
    this.spinnerDirOverrides.set(spinnerId, { ...sp.currentDir });
    sp.targetSpinAngle -= Math.PI / 2;
    sp.flashTimer = 0.55;
    this.spinnerVersion++;

    this.spawnParticles(sp.group.position, _color.setHex(0xe879f9), 12, 4.0);
    this.spawnShockwave(sp.group.position, 0xd946ef, 1.3);
    if (manualTap) {
      this.callbacks.onRotateSpinner?.();
    }
  }

  /** Magic Wand: cascades and auto-launches up to `maxCount` clearable arrows (respecting 2-head choice, Stop Barriers & Spinners!) */
  public triggerMagicWand(maxCount = 4): number {
    this.hidePathPreview();
    let simActive = this.getActiveArrowData();
    const simFrozen = this.getFrozenMap();
    let simLocks = this.locksActive;
    const simDisabledStops = new Set<string>(this.disabledStopIds);
    const simSpinnerDirs = new Map<string, Vec3Int>();
    for (const [k, v] of this.spinnerDirOverrides.entries()) simSpinnerDirs.set(k, { ...v });
    const allStopIds = new Set<string>(this.stopEntities.keys());
    const planSteps: { id: string; headIdx: number; autoDisarmStops: string[] }[] = [];

    for (let step = 0; step < maxCount; step++) {
      let free = getFreeArrows(
        simActive,
        this.currentVoxels,
        this.currentObstacles,
        this.currentEdgeRails,
        simFrozen,
        simLocks,
        simDisabledStops,
        simSpinnerDirs
      );
      const autoDisarmStops: string[] = [];

      // If all currently solvable arrows are guarded by raised Stop Barriers, disarm them cleanly for the Wand!
      if (free.length === 0 && allStopIds.size > 0) {
        free = getFreeArrows(
          simActive,
          this.currentVoxels,
          this.currentObstacles,
          this.currentEdgeRails,
          simFrozen,
          simLocks,
          allStopIds,
          simSpinnerDirs
        );
        if (free.length > 0) {
          for (const sid of allStopIds) {
            if (!simDisabledStops.has(sid)) {
              simDisabledStops.add(sid);
              autoDisarmStops.push(sid);
            }
          }
        }
      }

      if (free.length === 0) break;
      const pick = (simLocks ? free.find((a) => a.keyRole === 'key') : null) ?? free[0];
      const clearHeadIdx = Math.max(
        0,
        findClearHeadIndex(
          pick,
          simActive,
          this.voxelSet,
          this.currentObstacles,
          this.currentEdgeRails,
          simDisabledStops,
          simSpinnerDirs
        )
      );

      // Advance simulated spinner directions if this arrow crosses any spinner pad
      const simCheck = checkArrowPath(
        pick,
        simActive,
        this.voxelSet,
        this.currentObstacles,
        this.currentEdgeRails,
        clearHeadIdx,
        32,
        simDisabledStops,
        simSpinnerDirs
      );
      for (const sid of new Set(simCheck.crossedSpinnerIds)) {
        const sp = this.spinnerEntities.get(sid);
        const curDir = simSpinnerDirs.get(sid) ?? sp?.currentDir;
        if (sp && curDir) {
          simSpinnerDirs.set(sid, rotateDirOnFace(sp.obstacle.cell.normal, curDir));
        }
      }

      planSteps.push({ id: pick.id, headIdx: clearHeadIdx, autoDisarmStops });
      simActive = simActive.filter((a) => a.id !== pick.id);
      if (pick.keyRole === 'key') simLocks = false;
      for (const [fid, fl] of simFrozen.entries()) {
        if (fl > 0) simFrozen.set(fid, fl - 1);
      }
    }

    if (planSteps.length === 0) return 0;

    planSteps.forEach((stepInfo, idx) => {
      const t = window.setTimeout(() => {
        if (this.disposed) return;
        for (const sid of stepInfo.autoDisarmStops) {
          const sEnt = this.stopEntities.get(sid);
          if (sEnt && sEnt.openMovesLeft <= 0) {
            sEnt.openMovesLeft = 2;
            this.disabledStopIds.add(sid);
            this.stopVersion++;
            this.spawnShockwave(sEnt.group.position, 0x10b981, 1.25);
          }
        }
        const ent = this.entities.get(stepInfo.id);
        if (ent && !ent.removed && ent.state === 'idle') {
          this.triggerArrow(ent, stepInfo.headIdx, true);
        }
      }, idx * 95);
      this.wandTimers.push(t);
    });

    return planSteps.length;
  }

  /** Chain-Reaction Super-Magnet: triggered every 5x combo to magnetically auto-pull 1 free arrow off the cube! */
  public triggerMagnetChain(): boolean {
    if (this.disposed) return false;
    const activeData = this.getActiveArrowData();
    if (activeData.length === 0) return false;
    const free = getFreeArrows(
      activeData,
      this.currentVoxels,
      this.currentObstacles,
      this.currentEdgeRails,
      this.getFrozenMap(),
      this.locksActive,
      this.disabledStopIds,
      this.spinnerDirOverrides
    );
    if (free.length === 0) return false;

    const pick = (this.locksActive ? free.find((a) => a.keyRole === 'key') : null) ?? free[0];
    const ent = this.entities.get(pick.id);
    if (!ent || ent.removed || ent.state !== 'idle') return false;

    const clearHeadIdx = Math.max(
      0,
      findClearHeadIndex(
        pick,
        activeData,
        this.voxelSet,
        this.currentObstacles,
        this.currentEdgeRails,
        this.disabledStopIds,
        this.spinnerDirOverrides
      )
    );
    const pos = ent.headWorldPositions[clearHeadIdx] ?? ent.headWorldPositions[0];
    this.spawnShockwave(pos, 0x22e8ff, 2.35);
    this.spawnShockwave(pos, 0xfacc15, 1.75);
    this.spawnParticles(pos, COLOR_CYAN_PARTICLE, 18, 6.8);
    this.triggerArrow(ent, clearHeadIdx, false, true);
    return true;
  }

  public getRemainingBlockIds(): string[] {
    const ids: string[] = [];
    for (const ent of this.entities.values()) {
      if (!ent.removed && ent.state !== 'flying' && ent.state !== 'exploding') {
        ids.push(ent.data.id);
      }
    }
    return ids;
  }

  private getActiveArrowData(): SurfaceArrowData[] {
    const list: SurfaceArrowData[] = [];
    for (const ent of this.entities.values()) {
      if (!ent.removed && ent.state !== 'flying' && ent.state !== 'exploding') {
        list.push(ent.data);
      }
    }
    return list;
  }

  /** Thaws 1 frost layer, unlocks golden padlocks on Key clear, and counts down disarmed Stop Barriers */
  private processStatusSideEffects(clearedEnt: ArrowEntity): { thawedAny: boolean; unlockedLocks: boolean } {
    let thawedAny = false;
    let unlockedLocks = false;

    if (clearedEnt.iceShellGroup) clearedEnt.iceShellGroup.visible = false;
    if (clearedEnt.keyBadgeGroup) clearedEnt.keyBadgeGroup.visible = false;

    if (clearedEnt.data.keyRole === 'key' && this.locksActive) {
      this.locksActive = false;
      unlockedLocks = true;
      for (const other of this.entities.values()) {
        if (other.data.keyRole === 'locked' && other.keyBadgeGroup && other.keyBadgeGroup.visible) {
          other.keyBadgeGroup.visible = false;
          this.spawnParticles(other.keyBadgeGroup.position, COLOR_GOLD_KEY, 16, 5.2);
          this.spawnShockwave(other.keyBadgeGroup.position, 0xfacc15, 1.5);
          other.lastColorKey = -1;
        }
      }
    }

    for (const other of this.entities.values()) {
      if (other.data.id === clearedEnt.data.id || other.removed || other.state === 'flying' || other.state === 'exploding') continue;
      if (other.frozenRemaining > 0) {
        other.frozenRemaining = Math.max(0, other.frozenRemaining - 1);
        if (other.frozenRemaining === 0) {
          thawedAny = true;
          if (other.iceShellGroup) {
            other.iceShellGroup.visible = false;
            this.spawnParticles(other.headWorldPositions[0], COLOR_ICE_TINT, 14, 4.8);
          }
          other.lastColorKey = -1;
        } else if (other.iceShellGroup) {
          other.iceShellGroup.scale.setScalar(0.7 + other.frozenRemaining * 0.14);
        }
      }
    }

    // Count down lowered Stop Barriers; pop back UP to active RED STOP once openMovesLeft hits 0
    for (const [sid, stopEnt] of this.stopEntities.entries()) {
      if (stopEnt.openMovesLeft > 0) {
        stopEnt.openMovesLeft = Math.max(0, stopEnt.openMovesLeft - 1);
        if (stopEnt.openMovesLeft === 0) {
          this.disabledStopIds.delete(sid);
          this.stopVersion++;
        }
      }
    }

    return { thawedAny, unlockedLocks };
  }

  private triggerArrow(
    ent: ArrowEntity,
    preferredHeadIdx = 0,
    usedWand = false,
    usedMagnet = false
  ): void {
    if (ent.removed || ent.state === 'flying' || ent.state === 'exploding' || ent.state === 'bouncing') return;

    this.hidePathPreview();
    if (this.hintTargetId === ent.data.id) {
      this.hintTargetId = null;
    }

    // Mega Bomb Blast
    if (this.bombArmed) {
      this.lastPreMoveSnapshot = this.getBoardStateSnapshot();
      this.bombArmed = false;
      this.renderer.domElement.style.cursor = 'grab';
      ent.state = 'exploding';
      ent.flyTime = 0;
      this.shakeIntensity = 0.48;
      this.rotShakeIntensity = 0.085;
      this.fovOffset = -2.6;
      for (const c of ent.data.cells) {
        this.spawnParticles(cellWorldCenter(c), COLOR_ORANGE_BOMB, 8, 7.6);
      }
      this.spawnShockwave(ent.headWorldPositions[0], 0xff9438, 2.8);
      this.spawnShockwave(ent.headWorldPositions[0], 0xffe938, 1.9);
      this.disableArrowHitboxes(ent);
      const { thawedAny, unlockedLocks } = this.processStatusSideEffects(ent);
      this.callbacks.onBlockResult({
        blockId: ent.data.id,
        cleared: true,
        blockedById: null,
        usedBomb: true,
        arrowKind: ent.data.kind,
        thawedAny,
        unlockedLocks,
      });
      return;
    }

    // Block launch if arrow is Frozen or Padlocked!
    if (ent.frozenRemaining > 0 || (this.locksActive && ent.data.keyRole === 'locked')) {
      const reason = ent.frozenRemaining > 0 ? 'frozen' : 'locked';
      ent.state = 'bouncing';
      ent.bouncePhase = 0;
      ent.bounceDist = 0.22;
      ent.bounceDirVec.copy(ent.headDirVecs[preferredHeadIdx] ?? ent.headDirVecs[0]);
      ent.flashTimer = 0.45;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
      this.spawnParticles(
        ent.headWorldPositions[0],
        reason === 'frozen' ? COLOR_ICE_TINT : COLOR_GOLD_KEY,
        10,
        3.6
      );
      this.callbacks.onBlockResult({
        blockId: ent.data.id,
        cleared: false,
        blockedById: null,
        arrowKind: ent.data.kind,
        blockedReason: reason,
      });
      return;
    }

    // Path check: 2-head dual arrows launch strictly toward whichever head you picked (Yellow 0 or Blue 1)!
    const activeData = this.getActiveArrowData();
    const check = checkArrowPath(
      ent.data,
      activeData,
      this.voxelSet,
      this.currentObstacles,
      this.currentEdgeRails,
      preferredHeadIdx,
      32,
      this.disabledStopIds,
      this.spinnerDirOverrides
    );

    const launchHeadIdx = check.headIndex;
    const launchHeadPos = ent.headWorldPositions[launchHeadIdx] ?? ent.headWorldPositions[0];
    const launchHeadDir = ent.headDirVecs[launchHeadIdx] ?? ent.headDirVecs[0];

    if (check.clear) {
      // Build exact curved escape spine through redirects, spinners, 180° reflectors, 1-face & 2-face golden rails!
      const chosenHead = ent.data.heads[launchHeadIdx] ?? ent.data.heads[0];
      let launchCells: SurfaceCell[];
      if (ent.data.kind === 'triple') {
        const hub = ent.data.cells[1] ?? ent.data.cells[0];
        launchCells = [hub, chosenHead.cell];
      } else if (ent.data.kind === 'dual' && launchHeadIdx === 1) {
        launchCells = ent.data.cells.slice().reverse();
      } else {
        launchCells = ent.data.cells;
      }

      const built = buildLinearSpineWithRunway(launchCells, chosenHead.dir, null, check);
      ent.activeSpine = built.spine;
      ent.activeBodyLen = built.bodyLen;
      ent.activeHeadIndex = launchHeadIdx;
      ent.offset = 0;
      ent.lastRenderedOffset = -999;

      if (!usedWand && !usedMagnet) {
        this.lastPreMoveSnapshot = this.getBoardStateSnapshot();
      }
      ent.state = 'flying';
      ent.velocity = 13.5 + check.turnsCount * 2.5 + (usedWand || usedMagnet ? 3.2 : 0);
      ent.flyTime = 0;

      const comboBoost = Math.min(this.comboCount, 10) * 0.008;
      this.recoilVel.addScaledVector(launchHeadDir, -(1.35 + comboBoost * 10));
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.065 + comboBoost);
      this.rotShakeIntensity = Math.max(this.rotShakeIntensity, 0.012 + comboBoost * 0.6);
      if (this.comboCount >= 3 || check.turnsCount > 0 || usedWand || usedMagnet) {
        this.fovOffset = Math.min(this.fovOffset, -1.1 - Math.min(this.comboCount, 8) * 0.14);
      }

      const usedPortal = check.crossedPortalIds.length > 0;
      if (usedPortal) {
        for (const pid of new Set(check.crossedPortalIds)) {
          const pEnt = this.portalEntities.get(pid);
          if (pEnt) {
            const pHex = pEnt.colorIdx === 0 ? 0x38bdf8 : 0x34d399;
            this.spawnShockwave(pEnt.pos, pHex, 1.9);
            this.spawnParticles(pEnt.pos, _color.setHex(pHex), 14, 5.4);
          }
        }
      }

      const burstCount = 15 + Math.min(this.comboCount, 8) * 2 + check.turnsCount * 5;
      const burstColor = usedMagnet
        ? COLOR_CYAN_PARTICLE
        : usedWand
        ? COLOR_GOLD_KEY
        : ent.data.kind === 'dual'
        ? launchHeadIdx === 0
          ? COLOR_DUAL_YELLOW
          : COLOR_DUAL_BLUE
        : ent.data.kind === 'triple'
        ? COLOR_TRIPLE
        : COLOR_YELLOW;
      this.spawnParticles(launchHeadPos, burstColor, burstCount, 6.2);
      this.spawnShockwave(
        launchHeadPos,
        usedMagnet
          ? 0x22e8ff
          : usedWand
          ? 0xfacc15
          : ent.data.kind === 'dual'
          ? launchHeadIdx === 0
            ? 0xfde047
            : 0x22d3ee
          : check.turnsCount > 0
          ? 0x22e8ff
          : 0xffe938,
        1.65
      );

      // Rotate every Magenta Spinner Turntable this escaping arrow passed through by 90° CW!
      const uniqueSpinners = Array.from(new Set(check.crossedSpinnerIds));
      for (const sid of uniqueSpinners) {
        this.rotateSpinnerObstacle(sid, false);
      }

      this.disableArrowHitboxes(ent);
      const { thawedAny, unlockedLocks } = this.processStatusSideEffects(ent);
      this.callbacks.onBlockResult({
        blockId: ent.data.id,
        cleared: true,
        blockedById: null,
        usedWand,
        usedMagnet,
        usedPortal,
        arrowKind: ent.data.kind,
        thawedAny,
        unlockedLocks,
        rotatedSpinners: uniqueSpinners.length,
      });
    } else {
      ent.state = 'bouncing';
      ent.bouncePhase = 0;
      ent.bounceDist = Math.max(0.24, Math.min(check.distanceSteps, 3.6));
      ent.bounceDirVec.copy(launchHeadDir);
      ent.flashTimer = 0.55;

      // Build recoil runway along the exact blocked head so collisions with Stop Barriers/neighbors visually impact!
      if (ent.data.kind === 'dual' && launchHeadIdx === 1) {
        const chosenHead = ent.data.heads[1];
        const built = buildLinearSpineWithRunway(
          ent.data.cells.slice().reverse(),
          chosenHead.dir,
          ent.data.heads[0].dir,
          check
        );
        ent.activeSpine = built.spine;
        ent.activeBodyLen = built.bodyLen;
      } else if (ent.data.kind !== 'triple' && check.pathCells.length > 0) {
        const chosenHead = ent.data.heads[0];
        const tailDir = ent.data.kind === 'dual' && ent.data.heads[1] ? ent.data.heads[1].dir : null;
        const built = buildLinearSpineWithRunway(ent.data.cells, chosenHead.dir, tailDir, check);
        ent.activeSpine = built.spine;
        ent.activeBodyLen = built.bodyLen;
      } else {
        ent.activeSpine = ent.baseSpine;
        ent.activeBodyLen = ent.bodyLen;
      }

      const hitStopEnt = check.hitObstacleId ? this.stopEntities.get(check.hitObstacleId) : undefined;
      if (hitStopEnt) {
        // 1ST HIT STOPS & UNLOCKS STOP BARRIER TO EMERALD GREEN -> NEXT TAP PASSES RIGHT THROUGH (no heart lost)!
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
        this.rotShakeIntensity = Math.max(this.rotShakeIntensity, 0.025);
        this.recoilVel.addScaledVector(launchHeadDir, 1.3);
        ent.flashTimer = 0.28;

        hitStopEnt.openMovesLeft = 2;
        this.disabledStopIds.add(hitStopEnt.id);
        this.stopVersion++;
        hitStopEnt.flashTimer = 0.65;
        this.spawnParticles(hitStopEnt.group.position, COLOR_STOP_OPEN, 16, 4.8);
        this.spawnShockwave(hitStopEnt.group.position, 0x10b981, 1.55);

        this.callbacks.onBlockResult({
          blockId: ent.data.id,
          cleared: false,
          blockedById: null,
          arrowKind: ent.data.kind,
          blockedReason: 'stop_unlocked',
        });
        return;
      }

      this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
      this.rotShakeIntensity = Math.max(this.rotShakeIntensity, 0.06);
      this.recoilVel.addScaledVector(launchHeadDir, 2.2);
      this.fovOffset = 1.45;

      if (check.blockerId) {
        const blockerEnt = this.entities.get(check.blockerId);
        if (blockerEnt) {
          blockerEnt.flashTimer = 0.65;
        }
      }

      _v1.copy(launchHeadPos).addScaledVector(launchHeadDir, Math.min(ent.bounceDist, 1.8));
      this.spawnParticles(_v1, COLOR_RED, 14, 4.6);
      this.spawnShockwave(_v1, 0xff4c6d, 1.35);

      this.callbacks.onBlockResult({
        blockId: ent.data.id,
        cleared: false,
        blockedById: check.blockerId,
        arrowKind: ent.data.kind,
        blockedReason: check.hitWall ? 'wall' : 'arrow',
      });
    }
  }

  private spawnParticles(origin: THREE.Vector3, color: THREE.Color, count: number, speed: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.age = 0;
        p.maxAge = 0.42 + Math.random() * 0.36;
        p.pos.copy(origin);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const spd = speed * (0.45 + Math.random() * 0.85);
        p.vel.set(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.cos(phi) * spd + 1.3,
          Math.sin(phi) * Math.sin(theta) * spd
        );
        p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        p.rotVel.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
        p.scale = 0.55 + Math.random() * 0.85;
        p.color.copy(color);
        if (Math.random() > 0.62) p.color.lerp(_color.setHex(0xffffff), 0.55);
        this.particleMesh.setColorAt(i, p.color);
        spawned++;
      }
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnShockwave(origin: THREE.Vector3, hexColor: number, maxScale: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockGeo, mat);
    mesh.position.copy(origin);
    mesh.lookAt(this.camera.position);
    mesh.scale.setScalar(0.18);
    mesh.renderOrder = 8;
    this.scene.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      age: 0,
      maxAge: 0.34,
      maxScale,
    });
  }

  private updatePointerNDC(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private raycastArrowWithPoint(clientX: number, clientY: number): { entity: ArrowEntity; point: THREE.Vector3; distance: number } | null {
    if (!this.hitInstanced) return null;
    this.updatePointerNDC(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObject(this.hitInstanced, false);
    if (hits.length === 0) return null;

    if (this.crystalShellMesh) {
      const shellHits = this.raycaster.intersectObject(this.crystalShellMesh, false);
      if (shellHits.length > 0 && shellHits[0].distance < hits[0].distance - 0.08) {
        return null;
      }
    }

    const instanceId = hits[0].instanceId;
    if (instanceId === undefined) return null;
    const arrowId = this.hitInstanceToArrowId[instanceId];
    if (!arrowId) return null;
    const ent = this.entities.get(arrowId);
    if (!ent || ent.removed) return null;
    return { entity: ent, point: hits[0].point, distance: hits[0].distance };
  }

  private raycastStopObstacle(clientX: number, clientY: number): { stopId: string; distance: number } | null {
    if (this.stopHitMeshes.length === 0) return null;
    this.updatePointerNDC(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.stopHitMeshes, false);
    if (hits.length === 0) return null;

    if (this.crystalShellMesh) {
      const shellHits = this.raycaster.intersectObject(this.crystalShellMesh, false);
      if (shellHits.length > 0 && shellHits[0].distance < hits[0].distance - 0.1) {
        return null;
      }
    }

    const stopId = hits[0].object.userData.stopObstacleId as string | undefined;
    if (!stopId || !this.stopEntities.has(stopId)) return null;
    return { stopId, distance: hits[0].distance };
  }

  private raycastSpinnerObstacle(clientX: number, clientY: number): { spinnerId: string; distance: number } | null {
    if (this.spinnerHitMeshes.length === 0) return null;
    this.updatePointerNDC(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.spinnerHitMeshes, false);
    if (hits.length === 0) return null;

    if (this.crystalShellMesh) {
      const shellHits = this.raycaster.intersectObject(this.crystalShellMesh, false);
      if (shellHits.length > 0 && shellHits[0].distance < hits[0].distance - 0.1) {
        return null;
      }
    }

    const spinnerId = hits[0].object.userData.spinnerObstacleId as string | undefined;
    if (!spinnerId || !this.spinnerEntities.has(spinnerId)) return null;
    return { spinnerId, distance: hits[0].distance };
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch 2-finger pinch-to-zoom works seamlessly even when fingers touch directly on top of the cube/arrows!
    if (this.activePointers.size >= 2) {
      const pts = Array.from(this.activePointers.values());
      const p1 = pts[0];
      const p2 = pts[1];
      this.pinchStartDist = Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y));
      this.pinchStartCamDist = this.camera.position.length();

      if (this.grabbedEntity) {
        this.grabbedEntity.state = 'idle';
        this.grabbedEntity.offset = 0;
        this.grabbedEntity = null;
      }
      this.grabbedStopId = null;
      this.grabbedSpinnerId = null;
      this.hidePathPreview();
      this.targetCamPos = null;
      this.dragMode = 'pinch';
      this.isPointerDown = true;
      this.controls.enabled = false;
      return;
    }

    this.isPointerDown = true;
    this.pointerId = e.pointerId;
    this.downX = e.clientX;
    this.downY = e.clientY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.dragMode = 'none';
    this.targetCamPos = null;
    this.grabbedStopId = null;
    this.grabbedSpinnerId = null;

    const hitRes = this.raycastArrowWithPoint(e.clientX, e.clientY);
    const stopHit = !this.bombArmed ? this.raycastStopObstacle(e.clientX, e.clientY) : null;
    const spinnerHit = !this.bombArmed ? this.raycastSpinnerObstacle(e.clientX, e.clientY) : null;

    // Prefer Stop Barrier click if hit directly (and closer than any arrow behind it)
    if (stopHit && (!hitRes || stopHit.distance <= hitRes.distance + 0.08)) {
      this.grabbedEntity = null;
      this.grabbedStopId = stopHit.stopId;
      this.hidePathPreview();
      this.controls.enabled = false;
      return;
    }

    // Prefer Spinner Turntable click if hit directly (manual 90° CW rotation!)
    if (spinnerHit && (!hitRes || spinnerHit.distance <= hitRes.distance + 0.08)) {
      this.grabbedEntity = null;
      this.grabbedSpinnerId = spinnerHit.spinnerId;
      this.hidePathPreview();
      this.controls.enabled = false;
      return;
    }

    if (hitRes && hitRes.entity.state === 'idle') {
      const hit = hitRes.entity;
      this.grabbedEntity = hit;
      this.controls.enabled = false;

      // Determine nearest head on multi-head arrows (2-head Yellow/Blue or 3-head)
      let nearestIdx = 0;
      let nearestDistSq = Infinity;
      for (let i = 0; i < hit.headWorldPositions.length; i++) {
        const dSq = hit.headWorldPositions[i].distanceToSquared(hitRes.point);
        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestIdx = i;
        }
      }
      this.grabbedHeadIndex = nearestIdx;
      this.updatePathPreview(hit, nearestIdx);

      // Project all head launch vectors to 2D screen space for multi-direction dragging
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.screenArrowDirs = hit.headWorldPositions.map((hPos, i) => {
        _v1.copy(hPos).project(this.camera);
        _v2.copy(hPos).add(hit.headDirVecs[i]).project(this.camera);
        const sx = ((_v2.x - _v1.x) * rect.width) / 2;
        const sy = -((_v2.y - _v1.y) * rect.height) / 2;
        const len = Math.hypot(sx, sy);
        return len > 0.001 ? new THREE.Vector2(sx / len, sy / len) : new THREE.Vector2(0, -1);
      });
    } else {
      this.grabbedEntity = null;
      this.hidePathPreview();
      this.controls.enabled = true;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.dragMode === 'pinch') {
      if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const curDist = Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const nextCamDist = THREE.MathUtils.clamp(
          this.pinchStartCamDist * (this.pinchStartDist / curDist),
          this.controls.minDistance,
          this.controls.maxDistance
        );
        this.camera.position.setLength(nextCamDist);
        this.camera.lookAt(0, 0, 0);
      }
      return;
    }

    if (!this.isPointerDown) {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - this.lastHoverRaycast > 40) {
        this.lastHoverRaycast = now;
        const hit = this.raycastArrowWithPoint(e.clientX, e.clientY);
        const stopHit = !this.bombArmed ? this.raycastStopObstacle(e.clientX, e.clientY) : null;
        const spinnerHit = !this.bombArmed ? this.raycastSpinnerObstacle(e.clientX, e.clientY) : null;
        const isStopCloser = Boolean(stopHit && (!hit || stopHit.distance <= hit.distance + 0.08));
        const isSpinnerCloser = Boolean(
          !isStopCloser && spinnerHit && (!hit || spinnerHit.distance <= hit.distance + 0.08)
        );

        if (isStopCloser && stopHit) {
          if (this.hoveredStopId !== stopHit.stopId) {
            this.callbacks.onHoverArrow?.();
          }
          this.hoveredStopId = stopHit.stopId;
          this.hoveredSpinnerId = null;
          this.hoveredId = null;
          this.hidePathPreview();
          if (!this.bombArmed) {
            this.renderer.domElement.style.cursor = 'pointer';
          }
        } else if (isSpinnerCloser && spinnerHit) {
          if (this.hoveredSpinnerId !== spinnerHit.spinnerId) {
            this.callbacks.onHoverArrow?.();
          }
          this.hoveredSpinnerId = spinnerHit.spinnerId;
          this.hoveredStopId = null;
          this.hoveredId = null;
          this.hidePathPreview();
          if (!this.bombArmed) {
            this.renderer.domElement.style.cursor = 'pointer';
          }
        } else {
          this.hoveredStopId = null;
          this.hoveredSpinnerId = null;
          const nextId = hit ? hit.entity.data.id : null;
          if (nextId && nextId !== this.hoveredId) {
            this.callbacks.onHoverArrow?.();
          }
          this.hoveredId = nextId;
          if (hit) {
            let nearIdx = 0;
            let nearDistSq = Infinity;
            for (let i = 0; i < hit.entity.headWorldPositions.length; i++) {
              const dSq = hit.entity.headWorldPositions[i].distanceToSquared(hit.point);
              if (dSq < nearDistSq) {
                nearDistSq = dSq;
                nearIdx = i;
              }
            }
            this.hoveredHeadIndex = nearIdx;
            this.updatePathPreview(hit.entity, nearIdx);
          } else {
            this.hidePathPreview();
          }
          if (!this.bombArmed) {
            this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
          }
        }
      }
      return;
    }

    if (e.pointerId !== this.pointerId) return;

    const dxTotal = e.clientX - this.downX;
    const dyTotal = e.clientY - this.downY;
    const dist = Math.hypot(dxTotal, dyTotal);

    // If user started pressing on a Stop Barrier or Spinner and drags instead of tapping, let them orbit smoothly!
    if ((this.grabbedStopId || this.grabbedSpinnerId) && !this.grabbedEntity) {
      if (this.dragMode === 'none' && dist > 9) {
        this.dragMode = 'orbit';
      }
      if (this.dragMode === 'orbit') {
        const ddx = e.clientX - this.lastX;
        const ddy = e.clientY - this.lastY;
        const spherical = new THREE.Spherical().setFromVector3(this.camera.position);
        spherical.theta -= ddx * 0.0072;
        spherical.phi = THREE.MathUtils.clamp(spherical.phi - ddy * 0.0072, 0.08, Math.PI - 0.08);
        this.camera.position.setFromSpherical(spherical);
        this.camera.lookAt(0, 0, 0);
      }
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      return;
    }

    if (!this.grabbedEntity) return;

    if (this.dragMode === 'none' && dist > 9) {
      // Find whichever head (out of 1, 2, or 3 heads!) best aligns with the player's drag vector
      let bestDot = -1;
      let bestIdx = this.grabbedHeadIndex;
      for (let i = 0; i < this.screenArrowDirs.length; i++) {
        const d = this.screenArrowDirs[i];
        const dot = (dxTotal * d.x + dyTotal * d.y) / dist;
        if (dot > bestDot) {
          bestDot = dot;
          bestIdx = i;
        }
      }
      if (bestDot > 0.45 && !this.bombArmed) {
        this.dragMode = 'arrow';
        this.grabbedHeadIndex = bestIdx;
        this.grabbedEntity.state = 'dragging';
        this.grabbedEntity.bounceDirVec.copy(this.grabbedEntity.headDirVecs[bestIdx]);
        this.updatePathPreview(this.grabbedEntity, bestIdx);
        this.callbacks.onDragTick?.();
      } else {
        this.dragMode = 'orbit';
        this.hidePathPreview();
      }
    }

    if (this.dragMode === 'arrow' && this.grabbedEntity) {
      const dir2 = this.screenArrowDirs[this.grabbedHeadIndex] ?? this.screenArrowDirs[0];
      const forwardPx = Math.max(0, dxTotal * dir2.x + dyTotal * dir2.y);
      const nextOff = Math.min(0.55, forwardPx * 0.0085);
      if (Math.abs(nextOff - this.grabbedEntity.offset) > 0.14) {
        this.callbacks.onDragTick?.();
      }
      this.grabbedEntity.offset = nextOff;
    } else if (this.dragMode === 'orbit') {
      const ddx = e.clientX - this.lastX;
      const ddy = e.clientY - this.lastY;
      const spherical = new THREE.Spherical().setFromVector3(this.camera.position);
      spherical.theta -= ddx * 0.0072;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi - ddy * 0.0072, 0.08, Math.PI - 0.08);
      this.camera.position.setFromSpherical(spherical);
      this.camera.lookAt(0, 0, 0);
    }

    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);

    if (this.dragMode === 'pinch') {
      if (this.activePointers.size === 0) {
        this.isPointerDown = false;
        this.dragMode = 'none';
        this.controls.enabled = true;
        this.controls.update();
      }
      return;
    }

    if (!this.isPointerDown || e.pointerId !== this.pointerId) return;
    this.isPointerDown = false;
    this.controls.enabled = true;

    const dxTotal = e.clientX - this.downX;
    const dyTotal = e.clientY - this.downY;
    const dist = Math.hypot(dxTotal, dyTotal);

    const stopId = this.grabbedStopId;
    this.grabbedStopId = null;
    if (stopId) {
      if (this.dragMode === 'none' && dist <= 11) {
        this.toggleStopObstacle(stopId);
      }
      this.dragMode = 'none';
      return;
    }

    const spinnerId = this.grabbedSpinnerId;
    this.grabbedSpinnerId = null;
    if (spinnerId) {
      if (this.dragMode === 'none' && dist <= 11) {
        this.rotateSpinnerObstacle(spinnerId, true);
      }
      this.dragMode = 'none';
      return;
    }

    const ent = this.grabbedEntity;
    const headIdx = this.grabbedHeadIndex;
    this.grabbedEntity = null;
    if (!ent) {
      this.dragMode = 'none';
      return;
    }

    if (this.dragMode === 'arrow') {
      const pull = ent.offset;
      ent.state = 'idle';
      if (pull > 0.14) {
        this.triggerArrow(ent, headIdx, false);
      }
    } else if (this.dragMode === 'none' && dist <= 11) {
      this.triggerArrow(ent, headIdx, false);
    }

    if (e.pointerType === 'touch') {
      this.hidePathPreview();
    }

    this.dragMode = 'none';
  };

  private onResize = () => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.updateCameraBoundsForViewport(true);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost?.();
  };

  private onContextRestored = () => {
    this.callbacks.onWebGLContextRestored?.();
  };

  private onWindowBlur = () => {
    this.activePointers.clear();
    this.isPointerDown = false;
    this.grabbedEntity = null;
    this.grabbedStopId = null;
    this.grabbedSpinnerId = null;
    this.dragMode = 'none';
    this.controls.enabled = true;
  };

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDynamicAtmosphere(elapsed: number, dt: number): void {
    const isRubik = this.skin === 'neon';
    const atmos = isRubik
      ? this.getActiveRubikPalette()
      : (TIER_ATMOSPHERE[this.currentDifficulty] || TIER_ATMOSPHERE.Easy);
    const phase = elapsed * 0.14 + this.levelPhaseOffset;
    const lerpAlpha = 1 - Math.exp(-2.4 * dt);

    sampleTriCycle(atmos.ambientStops, phase, _cTarget);
    this.ambientLight.color.lerp(_cTarget, lerpAlpha);
    const targetAmbInt =
      this.theme === 'dark'
        ? 0.54 + Math.sin(elapsed * 0.55) * 0.08
        : 0.65 + Math.sin(elapsed * 0.55) * 0.06;
    this.ambientLight.intensity = THREE.MathUtils.damp(this.ambientLight.intensity, targetAmbInt, 3, dt);

    sampleTriCycle(atmos.hemiSkyStops, phase + 0.45, _cTarget);
    this.hemiLight.color.lerp(_cTarget, lerpAlpha);
    sampleTriCycle(atmos.hemiGroundStops, phase + 1.1, _cTarget);
    this.hemiLight.groundColor.lerp(_cTarget, lerpAlpha);

    sampleTriCycle(atmos.fillStops, phase + 0.8, _cTarget);
    this.fillLight.color.lerp(_cTarget, lerpAlpha);
    const orbit = elapsed * 0.16;
    this.fillLight.position.set(Math.cos(orbit) * 15, 5 + Math.sin(orbit * 0.7) * 3.5, Math.sin(orbit) * 15);

    sampleTriCycle(atmos.rimStops, phase + 1.65, _cTarget);
    const isFever = this.comboCount >= 6;
    if (isFever) {
      _cC.setHex(0xfacc15);
      _cTarget.lerp(_cC, 0.45 + Math.sin(elapsed * 5.2) * 0.2);
    }
    this.rimLight.color.lerp(_cTarget, lerpAlpha);
    this.rimLight.intensity = THREE.MathUtils.damp(
      this.rimLight.intensity,
      isFever ? 1.48 : 0.96,
      5,
      dt
    );
    this.rimLight.position.set(
      Math.cos(orbit + Math.PI) * 15,
      -7 + Math.cos(orbit * 0.6) * 4,
      Math.sin(orbit + Math.PI) * 15
    );

    const pal = SKIN_PALETTES[this.skin] || SKIN_PALETTES.neon;
    if (pal.bgDark === undefined && pal.bgLight === undefined) {
      const bgStops = this.theme === 'dark' ? atmos.bgDarkStops : atmos.bgLightStops;
      sampleTriCycle(bgStops, phase * 0.75, _cTarget);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.lerp(_cTarget, lerpAlpha);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.lerp(_cTarget, lerpAlpha);
      }
    }

    const glowMat = this.glowPlane.material as THREE.MeshBasicMaterial;
    sampleTriCycle(atmos.fillStops, phase + 0.25, _cTarget);
    if (isFever) {
      _cC.setHex(0xf59e0b);
      _cTarget.lerp(_cC, 0.4);
    }
    glowMat.color.lerp(_cTarget, lerpAlpha);

    const starMat = this.starField.material as THREE.PointsMaterial;
    _cC.setHex(this.theme === 'dark' ? atmos.starColor : 0x64748b).lerp(_cTarget, 0.35);
    starMat.color.lerp(_cC, lerpAlpha);

    // Subtle shimmer on redirect chevrons, spinner turntables, reflectors, golden rails, ice crystals & key emblems
    this.redirectCyanMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 4.2) * 0.22;
    this.spinnerMagentaMat.emissiveIntensity = 0.88 + Math.sin(elapsed * 4.8) * 0.24;
    this.spinnerRingMat.emissiveIntensity = 0.65 + Math.cos(elapsed * 3.8) * 0.18;
    this.reflectCoralMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 5.0) * 0.22;
    this.portalMatA.emissiveIntensity = 1.05 + Math.sin(elapsed * 4.4) * 0.3;
    this.portalCoreMatA.emissiveIntensity = 0.62 + Math.cos(elapsed * 3.8) * 0.2;
    this.portalMatB.emissiveIntensity = 1.05 + Math.sin(elapsed * 4.4 + 1.4) * 0.3;
    this.portalCoreMatB.emissiveIntensity = 0.62 + Math.cos(elapsed * 3.8 + 1.4) * 0.2;
    this.railGlowMat.emissiveIntensity = 0.82 + Math.sin(elapsed * 3.0) * 0.2;
    this.iceMat.emissiveIntensity = 0.45 + Math.sin(elapsed * 2.6) * 0.16;
    this.keyGoldMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 4.0) * 0.22;
    if (this.previewBeacon.visible) {
      const s = 0.92 + Math.sin(elapsed * 8.0) * 0.14;
      this.previewBeacon.scale.setScalar(s);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.updateDynamicAtmosphere(elapsed, dt);

    if (this.targetCamPos) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, 6.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, 6.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, 6.0, dt);
      this.camera.lookAt(0, 0, 0);
      if (this.camera.position.distanceTo(this.targetCamPos) < 0.05) {
        this.targetCamPos = null;
      }
    }

    if (Math.abs(this.fovOffset) > 0.01) {
      this.fovOffset = THREE.MathUtils.damp(this.fovOffset, 0, 10, dt);
      this.camera.fov = this.fovBase + this.fovOffset;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== this.fovBase) {
      this.camera.fov = this.fovBase;
      this.camera.updateProjectionMatrix();
    }

    this.controls.update();

    const springK = 180;
    const damping = 16;
    this.recoilVel.x += (-springK * this.recoilPos.x - damping * this.recoilVel.x) * dt;
    this.recoilVel.y += (-springK * this.recoilPos.y - damping * this.recoilVel.y) * dt;
    this.recoilVel.z += (-springK * this.recoilPos.z - damping * this.recoilVel.z) * dt;
    this.recoilPos.addScaledVector(this.recoilVel, dt);

    let sx = 0,
      sy = 0,
      sz = 0;
    if (this.shakeIntensity > 0.002) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      sz = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    } else {
      this.shakeIntensity = 0;
    }

    if (this.rotShakeIntensity > 0.001) {
      this.puzzleGroup.rotation.set(
        (Math.random() - 0.5) * this.rotShakeIntensity,
        (Math.random() - 0.5) * this.rotShakeIntensity,
        (Math.random() - 0.5) * this.rotShakeIntensity
      );
      this.rotShakeIntensity = THREE.MathUtils.damp(this.rotShakeIntensity, 0, 13, dt);
    } else {
      this.puzzleGroup.rotation.set(0, 0, 0);
      this.rotShakeIntensity = 0;
    }

    if (this.victoryOrbitTimer > 0 && !this.targetCamPos) {
      this.victoryOrbitTimer = Math.max(0, this.victoryOrbitTimer - dt);
      const spinSpeed = 0.85 * Math.min(1, this.victoryOrbitTimer * 0.8);
      const angle = spinSpeed * dt;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;
      this.camera.position.x = cx * cosA - cz * sinA;
      this.camera.position.z = cx * sinA + cz * cosA;
      this.camera.lookAt(0, 0, 0);
    }

    const floatY = Math.sin(elapsed * 1.15) * 0.075;
    const starSpin = this.comboCount >= 6 ? 0.055 : 0.016;
    this.starField.rotation.y += starSpin * dt;
    this.starField.rotation.x = Math.sin(elapsed * 0.01) * 0.08;

    this.puzzleGroup.position.set(
      this.recoilPos.x + sx,
      this.recoilPos.y + sy + floatY,
      this.recoilPos.z + sz
    );

    if (this.victoryPulse > 0.002) {
      this.victoryPulse = THREE.MathUtils.damp(this.victoryPulse, 0, 5.5, dt);
      const s = 1 + Math.sin(this.victoryPulse * Math.PI) * 0.06;
      this.crystalGroup.scale.setScalar(s);
    } else if (this.crystalGroup.scale.x !== 1) {
      this.crystalGroup.scale.setScalar(1);
    }

    let matricesDirty = false;
    let colorsDirty = false;

    for (const [id, ent] of this.entities.entries()) {
      if (ent.removed) continue;

      if (ent.entranceScale < 0.999) {
        ent.entranceScale = THREE.MathUtils.damp(ent.entranceScale, 1.0, 11, dt);
        if (ent.entranceScale > 0.996) ent.entranceScale = 1.0;
      }

      const isHovered = this.hoveredId === id && ent.state === 'idle';
      const isHint = this.hintTargetId === id;

      let colorKey = 0;
      if (ent.flashTimer > 0) {
        ent.flashTimer = Math.max(0, ent.flashTimer - dt);
        colorKey = 1;
      } else if (ent.state === 'flying') {
        colorKey = 2;
      } else if (ent.state === 'dragging' || (isHovered && !this.bombArmed)) {
        colorKey = 3;
      } else if (isHovered && this.bombArmed) {
        colorKey = 4;
      } else if (isHint) {
        colorKey = 5;
      } else if (ent.xrayGlow > 0) {
        ent.xrayGlow = Math.max(0, ent.xrayGlow - dt);
        colorKey = 6;
      }

      if (colorKey === 5) {
        const pulse = 0.95 + Math.sin(elapsed * 7.0) * 0.35;
        _color.copy(COLOR_GREEN).multiplyScalar(pulse);
        this.writeArrowColor(ent, _color);
        ent.lastColorKey = 5;
        colorsDirty = true;
      } else if (colorKey !== ent.lastColorKey) {
        const pal = SKIN_PALETTES[this.skin] || SKIN_PALETTES.neon;
        switch (colorKey) {
          case 1:
            this.writeArrowColor(ent, COLOR_RED);
            break;
          case 2:
            this.writeArrowColor(ent, pal.fly);
            break;
          case 3:
            this.writeArrowColor(ent, pal.hover);
            break;
          case 4:
            this.writeArrowColor(ent, COLOR_ORANGE_BOMB);
            break;
          case 6:
            this.writeArrowColor(ent, COLOR_GREEN);
            break;
          default:
            this.writeArrowIdleColor(ent);
            break;
        }
        ent.lastColorKey = colorKey;
        colorsDirty = true;
      }

      const targetHover = isHovered ? 1.15 : 1.0;
      if (Math.abs(ent.hoverBoost - targetHover) > 0.002) {
        ent.hoverBoost = THREE.MathUtils.damp(ent.hoverBoost, targetHover, 16, dt);
        if (Math.abs(ent.hoverBoost - targetHover) < 0.003) ent.hoverBoost = targetHover;
      }

      let renderScale = ent.entranceScale;

      if (ent.state === 'idle') {
        if (Math.abs(ent.offset) > 0.001) {
          ent.offset = THREE.MathUtils.damp(ent.offset, 0, 18, dt);
          if (Math.abs(ent.offset) < 0.002) {
            ent.offset = 0;
            ent.activeSpine = ent.baseSpine;
            ent.activeBodyLen = ent.bodyLen;
          }
        }
      } else if (ent.state === 'flying') {
        ent.flyTime += dt;
        ent.velocity += 34 * dt;
        ent.offset += ent.velocity * dt;

        const spineMax = ent.activeSpine[ent.activeSpine.length - 1]?.arc ?? (ent.activeBodyLen + 14);
        const runwayLen = Math.max(6, spineMax - ent.activeBodyLen);
        const finishDist = Math.min(spineMax - 2.0, ent.activeBodyLen + runwayLen * 0.55);

        if (Math.random() < 0.42 && ent.flyTime < 0.55) {
          sampleSpine(ent.activeSpine, ent.offset + ent.activeBodyLen, _v1, _v2, _v3);
          this.spawnParticles(_v1, COLOR_YELLOW, 1, 2.4);
        }

        if (ent.offset > finishDist || ent.flyTime > 0.85) {
          ent.removed = true;
          renderScale = 0;
        } else if (ent.offset > finishDist - 3.6) {
          renderScale = Math.max(0.01, (finishDist - ent.offset) / 3.6);
        }
      } else if (ent.state === 'bouncing') {
        ent.bouncePhase += dt * 9.5;
        if (ent.bouncePhase >= Math.PI) {
          ent.state = 'idle';
          ent.offset = 0;
          ent.activeSpine = ent.baseSpine;
          ent.activeBodyLen = ent.bodyLen;
        } else {
          ent.offset = Math.sin(ent.bouncePhase) * ent.bounceDist;
        }
      } else if (ent.state === 'exploding') {
        ent.flyTime += dt;
        renderScale = Math.max(0.01, 1 - ent.flyTime * 7.5);
        if (ent.flyTime > 0.14) {
          ent.removed = true;
          renderScale = 0;
        }
      }

      if (
        ent.removed ||
        Math.abs(ent.offset - ent.lastRenderedOffset) > 0.0005 ||
        Math.abs(renderScale - ent.lastRenderedScale) > 0.0008 ||
        Math.abs(ent.hoverBoost - ent.lastRenderedHover) > 0.001
      ) {
        const prevSegs = ent.activeSegCount;
        this.writeArrowInstances(ent, ent.offset, renderScale, ent.hoverBoost);
        matricesDirty = true;
        if (ent.data.kind === 'dual' && ent.lastColorKey === 0 && ent.activeSegCount !== prevSegs) {
          colorsDirty = true;
        }
      }
    }

    if (matricesDirty && this.segInstanced && this.jointInstanced && this.headInstanced) {
      this.segInstanced.instanceMatrix.needsUpdate = true;
      this.jointInstanced.instanceMatrix.needsUpdate = true;
      this.headInstanced.instanceMatrix.needsUpdate = true;
    }
    if (colorsDirty && this.segInstanced && this.jointInstanced && this.headInstanced) {
      if (this.segInstanced.instanceColor) this.segInstanced.instanceColor.needsUpdate = true;
      if (this.jointInstanced.instanceColor) this.jointInstanced.instanceColor.needsUpdate = true;
      if (this.headInstanced.instanceColor) this.headInstanced.instanceColor.needsUpdate = true;
    }

    // Animate interactive Red Stop Barriers (depress flush in emerald green when disarmed, thump & flash on arrow collision!)
    for (const [sid, stopEnt] of this.stopEntities.entries()) {
      const isOpen = stopEnt.openMovesLeft > 0;
      const isHovered = this.hoveredStopId === sid;
      const targetLift = isOpen ? -0.056 : 0;
      stopEnt.liftY = THREE.MathUtils.damp(stopEnt.liftY, targetLift, 14, dt);
      stopEnt.capGroup.position.y = stopEnt.liftY;

      let scaleBoost = isHovered ? 1.12 : 1.0;
      if (stopEnt.flashTimer > 0) {
        stopEnt.flashTimer = Math.max(0, stopEnt.flashTimer - dt);
        const pulse = Math.sin(stopEnt.flashTimer * 26) * 0.5 + 0.5;
        scaleBoost = 1.08 + pulse * 0.18;
        stopEnt.redMat.color.copy(COLOR_STOP_ACTIVE).lerp(COLOR_STOP_FLASH, pulse);
        stopEnt.redMat.emissive.copy(COLOR_STOP_ACTIVE_EMISSIVE).lerp(COLOR_STOP_FLASH, pulse * 0.7);
        stopEnt.redMat.emissiveIntensity = 1.15 + pulse * 0.85;
      } else if (isOpen) {
        stopEnt.redMat.color.lerp(COLOR_STOP_OPEN, 1 - Math.exp(-12 * dt));
        stopEnt.redMat.emissive.lerp(COLOR_STOP_OPEN_EMISSIVE, 1 - Math.exp(-12 * dt));
        stopEnt.redMat.emissiveIntensity = isHovered ? 1.0 : 0.72;
      } else {
        stopEnt.redMat.color.lerp(COLOR_STOP_ACTIVE, 1 - Math.exp(-12 * dt));
        stopEnt.redMat.emissive.lerp(COLOR_STOP_ACTIVE_EMISSIVE, 1 - Math.exp(-12 * dt));
        stopEnt.redMat.emissiveIntensity = (isHovered ? 1.15 : 0.78) + Math.sin(elapsed * 4.5) * 0.14;
      }
      stopEnt.capGroup.scale.set(scaleBoost, isOpen ? 0.58 : scaleBoost, scaleBoost);
    }

    // Animate interactive Magenta Rotating Spinner Turntables (smooth 90° CW snap + hover & pass pulse!)
    for (const [sid, sp] of this.spinnerEntities.entries()) {
      const isHovered = this.hoveredSpinnerId === sid;
      sp.spinAngle = THREE.MathUtils.damp(sp.spinAngle, sp.targetSpinAngle, 14, dt);
      sp.dialGroup.rotation.y = sp.spinAngle;
      let scaleBoost = isHovered ? 1.14 : 1.0;
      if (sp.flashTimer > 0) {
        sp.flashTimer = Math.max(0, sp.flashTimer - dt);
        scaleBoost = 1.1 + Math.sin(sp.flashTimer * 18) * 0.12;
      }
      sp.dialGroup.scale.setScalar(scaleBoost);
    }

    // Animate glowing bidirectional Portal Wormhole rings (smooth continuous rotation & subtle breathing)
    for (const portal of this.portalEntities.values()) {
      portal.vortexMesh.rotation.z += dt * 2.8;
      const pScale = 1.0 + Math.sin(elapsed * 4.2 + portal.colorIdx * 1.6) * 0.06;
      portal.ringMesh.scale.setScalar(pScale);
    }

    let particlesDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dummy.position.set(0, -1000, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vel.y -= 11.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;
      const life = 1 - p.age / p.maxAge;
      _dummy.position.copy(p.pos);
      _dummy.rotation.copy(p.rot);
      _dummy.scale.setScalar(p.scale * life);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const t = sw.age / sw.maxAge;
        const easeOut = 1 - Math.pow(1 - t, 3);
        sw.mesh.scale.setScalar(0.2 + easeOut * sw.maxScale);
        sw.mesh.lookAt(this.camera.position);
        sw.mat.opacity = (1 - t) * 0.85;
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearCrystal();
    this.clearMechanics();
    this.clearArrows();

    for (const sw of this.shockwaves) {
      sw.mat.dispose();
    }
    this.shockwaves = [];

    this.segGeo.dispose();
    this.jointGeo.dispose();
    this.headGeo.dispose();
    this.hitGeo.dispose();
    this.chevronGeo.dispose();
    this.stopBaseGeo.dispose();
    this.stopBarGeo.dispose();
    this.stopHitGeo.dispose();
    this.railBarGeo.dispose();
    this.railWingGeo.dispose();
    this.padFrameGeo.dispose();
    this.spinnerDiscGeo.dispose();
    this.spinnerRingGeo.dispose();
    this.portalOuterRingGeo.dispose();
    this.portalInnerRingGeo.dispose();
    this.portalCoreGeo.dispose();
    this.faceRailTrackGeo.dispose();
    this.faceRailBaseGeo.dispose();
    this.iceCrystalGeo.dispose();
    this.keyRingGeo.dispose();
    this.keyShaftGeo.dispose();
    this.lockBodyGeo.dispose();
    this.lockShackleGeo.dispose();

    this.previewLine.geometry.dispose();
    this.previewLineMat.dispose();
    this.previewBeacon.geometry.dispose();
    this.previewBeaconMat.dispose();

    this.arrowBodyMat.dispose();
    this.arrowHeadMat.dispose();
    this.hitMat.dispose();
    this.stopRedMat.dispose();
    this.stopWhiteMat.dispose();
    this.redirectCyanMat.dispose();
    this.spinnerMagentaMat.dispose();
    this.spinnerRingMat.dispose();
    this.reflectCoralMat.dispose();
    this.portalMatA.dispose();
    this.portalCoreMatA.dispose();
    this.portalMatB.dispose();
    this.portalCoreMatB.dispose();
    this.padBaseMat.dispose();
    this.railGoldMat.dispose();
    this.railGlowMat.dispose();
    this.iceMat.dispose();
    this.keyGoldMat.dispose();

    this.glowTex.dispose();
    this.glowPlane.geometry.dispose();
    (this.glowPlane.material as THREE.Material).dispose();
    this.starField.geometry.dispose();
    (this.starField.material as THREE.Material).dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.shockGeo.dispose();
    this.envTexture.dispose();

    this.controls.dispose();
    this.renderer.dispose();
    if (el.parentElement) {
      el.parentElement.removeChild(el);
    }
  }
}
