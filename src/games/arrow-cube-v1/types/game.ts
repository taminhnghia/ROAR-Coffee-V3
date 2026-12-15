export type GameMode = 'endless' | 'zen' | 'timed' | 'daily' | 'pvp';

export type Language = 'vi' | 'en' | 'ja' | 'ko';

export type ThemeMode = 'light' | 'dark';

export type CubeSkinId = 'neon' | 'ink' | 'arctic' | 'luxury' | 'legendary';

export type HapticIntensity = 'weak' | 'medium' | 'strong';

export type CubeOpacityMode = 'frosted' | 'solid' | 'crystal';

export type MechanicTutorialId =
  | 'dual'
  | 'triple'
  | 'redirect'
  | 'spinner'
  | 'reflect'
  | 'portal'
  | 'stop'
  | 'edgeRail'
  | 'faceRail'
  | 'frozen'
  | 'keyLock';

export type DifficultyTier = 'Easy' | 'Normal' | 'Hard' | 'Master' | 'Legend';

export type MusicStyle = 'upbeat' | 'chill' | 'off';

export type ArrowKind = 'single' | 'dual' | 'triple';

export interface Vec3Int {
  x: number;
  y: number;
  z: number;
}

/** A single square cell on the exterior surface of a 3D polycube */
export interface SurfaceCell {
  voxel: Vec3Int;
  normal: Vec3Int; // unit axis vector pointing outward from voxel
}

export interface ArrowHeadSpec {
  cell: SurfaceCell;
  dir: Vec3Int;
}

export interface ArrowBranchSegment {
  from: SurfaceCell;
  to: SurfaceCell;
}

/** A winding 1-head, 2-head (2-direction), or 3-head (3-direction fork) 3D arrow on the polycube surface */
export interface SurfaceArrowData {
  id: string;
  kind: ArrowKind;
  /** All surface cells occupied by this arrow (for single/dual: ordered tail -> headA; for triple: hub + arm cells) */
  cells: SurfaceCell[];
  /** Explicit graph segments for branched (triple) arrows */
  edges?: ArrowBranchSegment[];
  /** Primary launch head direction */
  headDir: Vec3Int;
  /** All arrowheads & launch directions (1 for single, 2 for dual, 3 for triple) */
  heads: ArrowHeadSpec[];
  /** Number of arrow clears needed to thaw this frozen arrow (undefined or 0 = unfrozen) */
  frozenLayers?: number;
  /** Special golden key/lock relationship on Master+ puzzles */
  keyRole?: 'key' | 'locked';
}

/** Surface directional pad (90° redirect, rotating 90° spinner, 180° reflect, bidirectional portal) or stop gate */
export interface SurfaceObstacle {
  id: string;
  type: 'stop' | 'redirect' | 'spinner' | 'reflect' | 'portal';
  cell: SurfaceCell;
  /** For 'redirect', 'spinner', & 'portal' exit: unit tangent direction on this face */
  dir?: Vec3Int;
  /** For 'portal': shared pair ID linking Portal A <-> Portal B on different faces */
  portalPairId?: string;
  /** For 'portal': color pair index (0 = Cyan-Violet, 1 = Emerald-Lime) */
  portalColorIdx?: number;
}

export type CustomShapeId =
  | 'cube3'
  | 'cube4'
  | 'cube5'
  | 'cube6'
  | 'lshape'
  | 'tarch'
  | 'frame'
  | 'cross';

export interface CustomLevelConfig {
  id: string;
  name: string;
  shape: CustomShapeId;
  seed: number;
  stopCount: number;
  redirectCount: number;
  portalPairs: number;
  railCount: number;
  multiHeadDensity: 'low' | 'medium' | 'high';
  createdAt?: number;
}

/**
 * Physical golden guide rail:
 * - mode === 'edge' (default): clamped on a 90° convex corner forcing arrows to wrap onto the adjacent 2nd face
 * - mode === 'face': inlaid flat on a single surface cell creating a gleaming 2-way bidirectional golden track
 */
export interface EdgeRail {
  id: string;
  mode?: 'edge' | 'face';
  voxel: Vec3Int;
  normalA: Vec3Int;
  normalB: Vec3Int;
  /** For mode === 'face': unit tangent axis along which arrows travel bidirectionally (±axisDir) */
  axisDir?: Vec3Int;
  /** Shared identifier linking all edge segments of a continuous full-face or full-edge golden rail */
  spanGroup?: string;
  /** Visual & gameplay span scope for golden edge rails */
  spanKind?: 'single' | 'full_edge' | 'full_face';
}

export interface PuzzleLevel {
  level: number;
  seed: number;
  shapeName: string;
  difficulty: DifficultyTier;
  gridSummary: string;
  timeLimitSec: number;
  voxels: Vec3Int[];
  arrows: SurfaceArrowData[];
  obstacles: SurfaceObstacle[];
  edgeRails: EdgeRail[];
  isDaily?: boolean;
  dailyDateKey?: string;
}

export interface DailyMission {
  id: string;
  type: 'clear_blocks' | 'complete_levels' | 'combo_streak' | 'timed_or_pvp';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardHints: number;
  claimed: boolean;
}

export interface ActivePuzzleSnapshot {
  level: number;
  mode: 'endless' | 'timed';
  remainingIds: string[];
  score: number;
  combo: number;
  elapsedSec: number;
}

export interface PlayerState {
  uid: string;
  displayName: string;
  currentLevel: number;
  highestLevel: number;
  coins: number;
  hearts: number;
  maxHearts: number;
  regenLevel: number; // 0..5 -> faster heart recovery
  lastHeartRegenAt: number;
  hints: number;
  bombs: number;
  scans: number;
  wands: number;
  activeSkin: CubeSkinId;
  unlockedSkins: CubeSkinId[];
  dailyCubeCompletedDate: string;
  dailyCubeBestTimeSec: number;
  seenMechanics: MechanicTutorialId[];
  winStreak: number;
  bestWinStreak: number;
  totalStars: number;
  levelStars: Record<string, number>;
  loginStreakDay: number;
  lastLoginClaimDate: string;
  claimedPassTiers: number[];
  claimedCmsPostIds: string[];
  totalCheckInDays: number;
  totalCheckInCoins: number;
  dailyIncomeDate: string;
  dailyLevelsClearedToday: number;
  claimedIncomeMilestones: number[];
  lastLuckySpinDate: string;
  totalScore: number;
  bestTimedScore: number;
  pvpWins: number;
  blocksClearedTotal: number;
  language: Language;
  theme: ThemeMode;
  cubeOpacityMode: CubeOpacityMode;
  soundEnabled: boolean;
  musicEnabled: boolean;
  musicStyle: MusicStyle;
  hapticsEnabled: boolean;
  hapticIntensity: HapticIntensity;
  remindersEnabled: boolean;
  reminderHour: number;
  heartFullNotify: boolean;
  lastActivePlatform: string;
  lastSyncedAtMs: number;
  friendIds: string[];
  unlockedLevels: number[];
  completedLevels: number[];
  dailyMissionDate: string;
  dailyMissions: DailyMission[];
  activePuzzle: ActivePuzzleSnapshot | null;
  redeemedVouchers: RedeemedVoucher[];
  referralCode: string;
  claimedReferralCode: string;
  weeklyScore: number;
  weeklyKey: string;
  localUpdatedAt: number;
}

export interface RedeemedVoucher {
  code: string;
  voucherId: string;
  title: string;
  discountBadge: string;
  redeemedAt: number;
  expiresAt: number;
  used: boolean;
}

export interface CmsVoucherOffer {
  voucherId: string;
  title: string;
  subtitle: string;
  discountBadge: string;
  costCoins: number;
  validDays: number;
  codePrefix: string;
  isPublished: boolean;
  authorId: string;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export type UserRole = 'player' | 'vip' | 'moderator' | 'admin';
export type AccountStatus = 'active' | 'banned';

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  role?: UserRole;
  accountStatus?: AccountStatus;
  banReason?: string;
  adminNote?: string;
  currentLevel: number;
  highestLevel: number;
  coins: number;
  hearts: number;
  maxHearts: number;
  regenLevel: number;
  hints: number;
  bombs: number;
  scans: number;
  wands?: number;
  activeSkin?: CubeSkinId;
  unlockedSkins?: CubeSkinId[];
  totalScore: number;
  bestTimedScore: number;
  pvpWins: number;
  blocksClearedTotal: number;
  language: Language;
  theme: ThemeMode;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface AdminRoleRecord {
  uid: string;
  displayName: string;
  role: 'admin' | 'moderator';
  grantedBy: string;
}

export type CmsBannerTone = 'info' | 'promo' | 'warning' | 'event';

export interface CmsGameConfig {
  configId: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  bannerEnabled: boolean;
  bannerText: string;
  bannerTone: CmsBannerTone;
  coinRewardMultiplier: number;
  startingCoins: number;
  dailyRewardBonusCoins: number;
  featuredEventTitle: string;
  isPublic: boolean;
  updatedBy: string;
}

export type CmsAnnouncementCategory = 'event' | 'update' | 'notice' | 'gift';

export interface CmsAnnouncement {
  postId: string;
  title: string;
  body: string;
  category: CmsAnnouncementCategory;
  giftCoins: number;
  giftWands: number;
  isPublished: boolean;
  pinned: boolean;
  authorId: string;
  authorName: string;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface CmsFeaturedCube {
  levelId: string;
  name: string;
  shape: CustomShapeId;
  seed: number;
  stopCount: number;
  redirectCount: number;
  portalPairs: number;
  railCount: number;
  multiHeadDensity: 'low' | 'medium' | 'high';
  rewardCoins: number;
  isPublished: boolean;
  authorId: string;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  avatarInitials: string;
  highestLevel: number;
  totalScore: number;
  bestTimedScore: number;
  pvpWins: number;
  weeklyScore?: number;
  weeklyKey?: string;
  isPublic: boolean;
}

export interface PvPMatch {
  matchId: string;
  seed: number;
  levelDifficulty: number;
  totalBlocks: number;
  status: 'waiting' | 'playing' | 'finished';
  hostId: string;
  hostName: string;
  hostProgress: number;
  hostScore: number;
  guestId: string;
  guestName: string;
  guestProgress: number;
  guestScore: number;
  winnerId: string;
  startedAt: number;
  wagerCoins?: number;
}

export interface BlockInteractionResult {
  blockId: string;
  cleared: boolean;
  blockedById: string | null;
  usedBomb?: boolean;
  usedWand?: boolean;
  usedMagnet?: boolean;
  usedPortal?: boolean;
  arrowKind?: ArrowKind;
  blockedReason?: 'arrow' | 'wall' | 'frozen' | 'locked' | 'stop_unlocked';
  thawedAny?: boolean;
  unlockedLocks?: boolean;
  rotatedSpinners?: number;
}

