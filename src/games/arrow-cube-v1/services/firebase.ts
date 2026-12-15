import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  isRestrictedWebView,
  ROAR_ADMIN_EMAILS,
  testFirestoreConnection,
} from '../../../lib/firebaseClient';
import {
  AccountStatus,
  AdminRoleRecord,
  AdminUserRecord,
  CmsAnnouncement,
  CmsAnnouncementCategory,
  CmsBannerTone,
  CmsFeaturedCube,
  CmsGameConfig,
  CmsVoucherOffer,
  CubeSkinId,
  CustomShapeId,
  LeaderboardEntry,
  PlayerState,
  PvPMatch,
  RedeemedVoucher,
  UserRole,
} from '../types/game';
import { getCurrentWeekKey } from '../game/rewardsConfig';

export const BOOTSTRAP_ADMIN_EMAIL = 'roarcoffee.vn@gmail.com';
export const BOOTSTRAP_ADMIN_EMAILS = ROAR_ADMIN_EMAILS;

export const db = getFirebaseDb();
export const auth = getFirebaseAuth();
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
// Complete any pending redirect sign-in on standalone Vercel / mobile browsers
void getRedirectResult(auth).catch(() => {});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  diagnostics?: Record<string, unknown>
): never {
  const errInfo: FirestoreErrorInfo & { diagnostics?: Record<string, unknown> } = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
    ...(diagnostics ? { diagnostics } : {}),
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/** Startup Firestore connection test delegated to shared firebaseClient helper */
export async function testConnection(): Promise<void> {
  await testFirestoreConnection();
}
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User | null> {
  if (isRestrictedWebView()) {
    await signInWithRedirect(auth, googleProvider);
    return null;
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const isStandaloneWindow =
      typeof window !== 'undefined' && window.self === window.top;
    if (
      isStandaloneWindow &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeDisplayName(name: string): string {
  const trimmed = (name || 'Player').trim().slice(0, 40);
  return trimmed.length > 0 ? trimmed : 'Player';
}

function getInitials(name: string): string {
  const parts = sanitizeDisplayName(name).split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase().slice(0, 4);
  return sanitizeDisplayName(name).slice(0, 2).toUpperCase();
}

function sanitizeInt(n: number, min: number, max: number): number {
  const val = Math.floor(Number.isFinite(n) ? n : min);
  return Math.max(min, Math.min(max, val));
}

function sanitizeIdList(ids: string[], maxItems: number): string[] {
  const validPattern = /^[a-zA-Z0-9_-]{1,128}$/;
  return ids.filter((id) => validPattern.test(id)).slice(0, maxItems);
}

/** Loads private user profile from Firestore (including optional admin-managed moderation fields) */
export async function loadCloudProfile(
  uid: string
): Promise<(Partial<PlayerState> & {
  role?: UserRole;
  accountStatus?: AccountStatus;
  banReason?: string;
  adminNote?: string;
}) | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<PlayerState> & {
      role?: UserRole;
      accountStatus?: AccountStatus;
      banReason?: string;
      adminNote?: string;
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/** Saves private user profile AND updates public PII-free leaderboard entry */
export async function syncCloudProfile(uid: string, state: PlayerState): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;

  const displayName = sanitizeDisplayName(state.displayName);
  const safeActive = state.activePuzzle
    ? {
        level: sanitizeInt(state.activePuzzle.level, 1, 100000),
        mode: state.activePuzzle.mode === 'timed' ? 'timed' : 'endless',
        remainingIds: (Array.isArray(state.activePuzzle.remainingIds)
          ? state.activePuzzle.remainingIds
          : []
        )
          .slice(0, 500)
          .map((s) => String(s).slice(0, 32)),
        score: sanitizeInt(state.activePuzzle.score, 0, 100000000),
        combo: sanitizeInt(state.activePuzzle.combo, 0, 1000),
        elapsedSec: sanitizeInt(state.activePuzzle.elapsedSec, 0, 86400),
      }
    : null;

  const validSkins: CubeSkinId[] = ['neon', 'ink', 'arctic', 'luxury', 'legendary'];
  const safeUnlockedSkins: CubeSkinId[] = Array.from(
    new Set<CubeSkinId>([
      'neon',
      ...(state.unlockedSkins || []).filter((s): s is CubeSkinId => validSkins.includes(s)),
    ])
  ).slice(0, 10);
  const safeActiveSkin: CubeSkinId =
    validSkins.includes(state.activeSkin) && safeUnlockedSkins.includes(state.activeSkin)
      ? state.activeSkin
      : 'neon';
  const safeLanguage = (['vi', 'en', 'ja', 'ko'] as const).includes(state.language)
    ? state.language
    : 'vi';
  const safeTheme = state.theme === 'light' || state.theme === 'dark' ? state.theme : 'dark';

  const baseProfile = {
    uid,
    displayName,
    currentLevel: sanitizeInt(state.currentLevel, 1, 100000),
    highestLevel: sanitizeInt(state.highestLevel, 1, 100000),
    coins: sanitizeInt(state.coins, 0, 100000000),
    hearts: sanitizeInt(state.hearts, 0, 20),
    maxHearts: sanitizeInt(state.maxHearts, 3, 10),
    regenLevel: sanitizeInt(state.regenLevel, 0, 5),
    lastHeartRegenAt: sanitizeInt(state.lastHeartRegenAt, 0, 9999999999999),
    hints: sanitizeInt(state.hints, 0, 10000),
    bombs: sanitizeInt(state.bombs, 0, 10000),
    scans: sanitizeInt(state.scans, 0, 10000),
    wands: sanitizeInt(state.wands, 0, 10000),
    activeSkin: safeActiveSkin,
    unlockedSkins: safeUnlockedSkins,
    dailyCubeCompletedDate: String(state.dailyCubeCompletedDate || '').slice(0, 16),
    dailyCubeBestTimeSec: sanitizeInt(state.dailyCubeBestTimeSec, 0, 86400),
    winStreak: sanitizeInt(state.winStreak, 0, 10000),
    bestWinStreak: sanitizeInt(state.bestWinStreak, 0, 10000),
    totalStars: sanitizeInt(state.totalStars, 0, 1000000),
    loginStreakDay: sanitizeInt(state.loginStreakDay, 0, 7),
    lastLoginClaimDate: String(state.lastLoginClaimDate || '').slice(0, 16),
    claimedPassTiers: Array.from(
      new Set<number>(
        (state.claimedPassTiers || [])
          .filter((n) => typeof n === 'number' && Number.isFinite(n))
          .map((n) => sanitizeInt(n, 1, 20))
      )
    ).slice(0, 20),
    claimedCmsPostIds: sanitizeIdList(state.claimedCmsPostIds || [], 100),
    unlockedLevels: Array.from(
      new Set<number>(
        (state.unlockedLevels || [1])
          .filter((n) => typeof n === 'number' && Number.isFinite(n))
          .map((n) => sanitizeInt(n, 1, 100000))
      )
    )
      .sort((a, b) => a - b)
      .slice(0, 300),
    completedLevels: Array.from(
      new Set<number>(
        (state.completedLevels || [])
          .filter((n) => typeof n === 'number' && Number.isFinite(n))
          .map((n) => sanitizeInt(n, 1, 100000))
      )
    )
      .sort((a, b) => a - b)
      .slice(0, 300),
    levelStars: Object.fromEntries(
      Object.entries(state.levelStars || {})
        .filter(([k, v]) => /^\d{1,6}$/.test(k) && typeof v === 'number' && Number.isFinite(v))
        .slice(0, 300)
        .map(([k, v]) => [k, sanitizeInt(v, 1, 3)])
    ),
    totalCheckInDays: sanitizeInt(state.totalCheckInDays ?? 0, 0, 100000),
    totalCheckInCoins: sanitizeInt(state.totalCheckInCoins ?? 0, 0, 100000000),
    dailyIncomeDate: String(state.dailyIncomeDate || '').slice(0, 16),
    dailyLevelsClearedToday: sanitizeInt(state.dailyLevelsClearedToday ?? 0, 0, 1000),
    claimedIncomeMilestones: Array.from(
      new Set<number>(
        (state.claimedIncomeMilestones || [])
          .filter((n) => typeof n === 'number' && Number.isFinite(n))
          .map((n) => sanitizeInt(n, 1, 50))
      )
    ).slice(0, 10),
    lastLuckySpinDate: String(state.lastLuckySpinDate || '').slice(0, 16),
    remindersEnabled: Boolean(state.remindersEnabled),
    reminderHour: sanitizeInt(state.reminderHour ?? 19, 0, 23),
    heartFullNotify: Boolean(state.heartFullNotify ?? true),
    lastActivePlatform: String(state.lastActivePlatform || 'Web').trim().slice(0, 32),
    lastSyncedAtMs: sanitizeInt(Date.now(), 0, 9999999999999),
    totalScore: sanitizeInt(state.totalScore, 0, 1000000000),
    bestTimedScore: sanitizeInt(state.bestTimedScore, 0, 100000000),
    pvpWins: sanitizeInt(state.pvpWins, 0, 1000000),
    blocksClearedTotal: sanitizeInt(state.blocksClearedTotal, 0, 100000000),
    language: safeLanguage,
    theme: safeTheme,
    friendIds: sanitizeIdList(state.friendIds || [], 50),
    dailyMissionDate: String(state.dailyMissionDate || '').slice(0, 16),
    dailyMissions: (Array.isArray(state.dailyMissions) ? state.dailyMissions : []).slice(0, 5),
    activePuzzle: safeActive,
    redeemedVouchers: (Array.isArray(state.redeemedVouchers) ? state.redeemedVouchers : [])
      .filter((v): v is RedeemedVoucher => Boolean(v && typeof v.code === 'string'))
      .slice(0, 50)
      .map((v) => ({
        code: String(v.code).slice(0, 32),
        voucherId: String(v.voucherId || '').slice(0, 64),
        title: String(v.title || '').slice(0, 80),
        discountBadge: String(v.discountBadge || '').slice(0, 24),
        redeemedAt: sanitizeInt(v.redeemedAt ?? Date.now(), 0, 9999999999999),
        expiresAt: sanitizeInt(v.expiresAt ?? Date.now(), 0, 9999999999999),
        used: Boolean(v.used),
      })),
    referralCode: String(state.referralCode || '').slice(0, 20),
    claimedReferralCode: String(state.claimedReferralCode || '').slice(0, 20),
    weeklyScore: sanitizeInt(state.weeklyScore ?? 0, 0, 1000000000),
    weeklyKey: String(state.weeklyKey || getCurrentWeekKey()).slice(0, 16),
  };

  const userPath = `users/${uid}`;
  let diagInfo: Record<string, unknown> = {};
  try {
    const userRef = doc(db, 'users', uid);
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      const existingData = existing.data() as Record<string, unknown>;
      const hasValidCreatedAt =
        existingData.createdAt != null &&
        typeof (existingData.createdAt as { toMillis?: unknown }).toMillis === 'function';
      const allowedKeys = new Set([
        ...Object.keys(baseProfile),
        'role',
        'accountStatus',
        'banReason',
        'adminNote',
        'createdAt',
        'updatedAt',
      ]);
      const extraKeys = Object.keys(existingData).filter((k) => !allowedKeys.has(k));
      const needsRewrite =
        extraKeys.length > 0 || !hasValidCreatedAt || existingData.uid !== uid;

      diagInfo = {
        mode: needsRewrite ? 'setDoc-heal' : 'updateDoc',
        hasValidCreatedAt,
        existingUidMatches: existingData.uid === uid,
        extraKeys,
        existingKeysCount: Object.keys(existingData).length,
        hasActivePuzzle: baseProfile.activePuzzle != null,
        levelStarsCount: Object.keys(baseProfile.levelStars).length,
      };

      if (needsRewrite) {
        const preserved: Record<string, unknown> = {
          createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        };
        for (const k of ['role', 'accountStatus', 'banReason', 'adminNote'] as const) {
          if (k in existingData && existingData[k] !== undefined) preserved[k] = existingData[k];
        }
        await setDoc(userRef, {
          ...baseProfile,
          ...preserved,
          updatedAt: serverTimestamp(),
        });
      } else {
        const { uid: _u, ...updatable } = baseProfile;
        await updateDoc(userRef, {
          ...updatable,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      diagInfo = { mode: 'setDoc-create', payloadKeysCount: Object.keys(baseProfile).length };
      await setDoc(userRef, {
        ...baseProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath, diagInfo);
  }

  // Sync PII-free public leaderboard entry
  const lbPath = `leaderboard/${uid}`;
  const lbPayload = {
    uid,
    displayName,
    avatarInitials: getInitials(displayName),
    highestLevel: baseProfile.highestLevel,
    totalScore: baseProfile.totalScore,
    bestTimedScore: baseProfile.bestTimedScore,
    pvpWins: baseProfile.pvpWins,
    weeklyScore: baseProfile.weeklyScore,
    weeklyKey: baseProfile.weeklyKey,
    isPublic: true,
  };

  try {
    const lbRef = doc(db, 'leaderboard', uid);
    const existingLb = await getDoc(lbRef);
    if (existingLb.exists()) {
      const lbData = existingLb.data() as Record<string, unknown>;
      const hasValidLbCreatedAt =
        lbData.createdAt != null &&
        typeof (lbData.createdAt as { toMillis?: unknown }).toMillis === 'function';
      if (hasValidLbCreatedAt && lbData.uid === uid && lbData.isPublic === true) {
        await updateDoc(lbRef, {
          displayName: lbPayload.displayName,
          avatarInitials: lbPayload.avatarInitials,
          highestLevel: lbPayload.highestLevel,
          totalScore: lbPayload.totalScore,
          bestTimedScore: lbPayload.bestTimedScore,
          pvpWins: lbPayload.pvpWins,
          weeklyScore: lbPayload.weeklyScore,
          weeklyKey: lbPayload.weeklyKey,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(lbRef, {
          ...lbPayload,
          createdAt: hasValidLbCreatedAt ? lbData.createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(lbRef, {
        ...lbPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export type LeaderboardSortField =
  | 'weeklyScore'
  | 'highestLevel'
  | 'totalScore'
  | 'bestTimedScore'
  | 'pvpWins';

export async function fetchLeaderboard(sortField: LeaderboardSortField): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  const currentWeek = getCurrentWeekKey();
  const sortEntries = (list: LeaderboardEntry[]) => {
    list.sort((a, b) => {
      if (sortField === 'weeklyScore') {
        const aVal = a.weeklyKey === currentWeek ? a.weeklyScore || 0 : 0;
        const bVal = b.weeklyKey === currentWeek ? b.weeklyScore || 0 : 0;
        return bVal - aVal;
      }
      return (b[sortField] || 0) - (a[sortField] || 0);
    });
    return list.slice(0, 40);
  };
  try {
    if (sortField === 'weeklyScore') {
      const q = query(collection(db, 'leaderboard'), where('isPublic', '==', true), limit(80));
      const snap = await getDocs(q);
      return sortEntries(snap.docs.map((d) => d.data() as LeaderboardEntry));
    }
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      orderBy(sortField, 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (error) {
    // Fallback without composite index if Firestore index is still building: fetch public docs & sort client-side
    try {
      const fallbackQ = query(collection(db, 'leaderboard'), where('isPublic', '==', true), limit(80));
      const snap = await getDocs(fallbackQ);
      return sortEntries(snap.docs.map((d) => d.data() as LeaderboardEntry));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

// --- Real-Time Online 1v1 PvP Match APIs ---

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createPvPMatch(
  uid: string,
  hostName: string,
  levelDifficulty: number,
  seed: number,
  totalBlocks: number,
  wagerCoins = 0
): Promise<PvPMatch> {
  const matchId = generateRoomCode();
  const path = `matches/${matchId}`;
  const docData: PvPMatch = {
    matchId,
    seed: sanitizeInt(seed, 1, 2147483647),
    levelDifficulty: sanitizeInt(levelDifficulty, 1, 100),
    totalBlocks: sanitizeInt(totalBlocks, 1, 500),
    status: 'waiting' as const,
    hostId: uid,
    hostName: sanitizeDisplayName(hostName),
    hostProgress: 0,
    hostScore: 0,
    guestId: '',
    guestName: '',
    guestProgress: 0,
    guestScore: 0,
    winnerId: '',
    startedAt: 0,
    wagerCoins: sanitizeInt(wagerCoins, 0, 5000),
  };

  try {
    await setDoc(doc(db, 'matches', matchId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinPvPMatch(
  matchId: string,
  uid: string,
  guestName: string
): Promise<PvPMatch | null> {
  const cleanId = matchId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (cleanId.length < 4) return null;
  const path = `matches/${cleanId}`;
  try {
    const ref = doc(db, 'matches', cleanId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as PvPMatch;
    if (data.status !== 'waiting' || data.hostId === uid || data.guestId !== '') {
      return null;
    }
    const startedAt = Date.now();
    await updateDoc(ref, {
      guestId: uid,
      guestName: sanitizeDisplayName(guestName),
      status: 'playing',
      startedAt,
      updatedAt: serverTimestamp(),
    });
    return {
      ...data,
      guestId: uid,
      guestName: sanitizeDisplayName(guestName),
      status: 'playing',
      startedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOpenPvPRooms(): Promise<PvPMatch[]> {
  if (!auth.currentUser) return [];
  const path = 'matches';
  try {
    const q = query(collection(db, 'matches'), where('status', '==', 'waiting'), limit(15));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PvPMatch)
      .filter((m) => m.hostId !== auth.currentUser?.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePvPMatch(
  matchId: string,
  onUpdate: (match: PvPMatch | null) => void
): Unsubscribe {
  const path = `matches/${matchId}`;
  return onSnapshot(
    doc(db, 'matches', matchId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
      } else {
        onUpdate(snap.data() as PvPMatch);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function updatePvPProgress(
  match: PvPMatch,
  uid: string,
  clearedCount: number,
  score: number
): Promise<void> {
  const path = `matches/${match.matchId}`;
  const isHost = match.hostId === uid;
  const clampedProgress = sanitizeInt(clearedCount, 0, match.totalBlocks);
  const clampedScore = sanitizeInt(score, 0, 10000000);
  const finished = clampedProgress >= match.totalBlocks;

  try {
    const ref = doc(db, 'matches', match.matchId);
    if (isHost) {
      await updateDoc(ref, {
        hostProgress: clampedProgress,
        hostScore: clampedScore,
        status: finished ? 'finished' : 'playing',
        winnerId: finished ? uid : '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        guestProgress: clampedProgress,
        guestScore: clampedScore,
        status: finished ? 'finished' : 'playing',
        winnerId: finished ? uid : '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingPvPMatch(matchId: string): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// ADMIN RBAC, USER MANAGEMENT & LIVE CMS APIs
// ============================================================================

export const DEFAULT_CMS_CONFIG: CmsGameConfig = {
  configId: 'global',
  maintenanceMode: false,
  maintenanceMessage: 'Hệ thống đang bảo trì nâng cấp máy chủ. Vui lòng quay lại sau ít phút!',
  bannerEnabled: false,
  bannerText: '',
  bannerTone: 'event',
  coinRewardMultiplier: 1,
  startingCoins: 250,
  dailyRewardBonusCoins: 0,
  featuredEventTitle: '',
  isPublic: true,
  updatedBy: 'system',
};

/** Checks whether the signed-in user is Bootstrapped Super Admin or listed in /admins/{uid} */
export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email && BOOTSTRAP_ADMIN_EMAILS.includes(user.email.toLowerCase())) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/** Live public subscription to global CMS configuration (/cms_config/global) */
export function subscribeCmsConfig(onUpdate: (cfg: CmsGameConfig) => void): Unsubscribe {
  const path = 'cms_config/global';
  return onSnapshot(
    doc(db, 'cms_config', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_CMS_CONFIG);
      } else {
        onUpdate({ ...DEFAULT_CMS_CONFIG, ...(snap.data() as Partial<CmsGameConfig>) });
      }
    },
    (error) => {
      console.warn('CMS config subscription fallback:', error.message, path);
      onUpdate(DEFAULT_CMS_CONFIG);
    }
  );
}

/** Live public subscription to published CMS announcements & gift posts */
export function subscribePublishedAnnouncements(
  onUpdate: (posts: CmsAnnouncement[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'cms_announcements'),
    where('isPublished', '==', true),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CmsAnnouncement);
      list.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0);
      });
      onUpdate(list);
    },
    (error) => {
      console.warn('CMS announcements subscription fallback:', error.message);
      onUpdate([]);
    }
  );
}

/** Live public subscription to published Admin-curated Featured 3D Cubes */
export function subscribePublishedFeaturedCubes(
  onUpdate: (cubes: CmsFeaturedCube[]) => void
): Unsubscribe {
  const q = query(collection(db, 'cms_levels'), where('isPublished', '==', true), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CmsFeaturedCube);
      list.sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
      onUpdate(list);
    },
    (error) => {
      console.warn('CMS featured cubes subscription fallback:', error.message);
      onUpdate([]);
    }
  );
}

/** Admin: Fetch all registered user profiles from /users */
export async function adminFetchAllUsers(maxRows = 150): Promise<AdminUserRecord[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(maxRows));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as AdminUserRecord);
    list.sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** Admin: Fetch all delegated admin records from /admins */
export async function adminFetchAdminRegistry(): Promise<AdminRoleRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, 'admins'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminRoleRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface AdminUserUpdatePatch {
  displayName?: string;
  role?: UserRole;
  accountStatus?: AccountStatus;
  banReason?: string;
  adminNote?: string;
  currentLevel?: number;
  highestLevel?: number;
  coins?: number;
  hearts?: number;
  maxHearts?: number;
  hints?: number;
  bombs?: number;
  scans?: number;
  wands?: number;
  unlockedSkins?: CubeSkinId[];
}

/** Admin: Update a player's inventory, level, role, or ban status (+ sync /admins & /leaderboard) */
export async function adminUpdateUser(
  targetUid: string,
  patch: AdminUserUpdatePatch
): Promise<void> {
  const adminUid = auth.currentUser?.uid;
  if (!adminUid) throw new Error('Not authenticated');
  const cleanUid = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${cleanUid}`;

  const validRoles: UserRole[] = ['player', 'vip', 'moderator', 'admin'];
  const validSkins: CubeSkinId[] = ['neon', 'ink', 'arctic', 'luxury'];

  const safePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.displayName !== undefined) {
    safePayload.displayName = sanitizeDisplayName(patch.displayName);
  }
  if (patch.role !== undefined && validRoles.includes(patch.role)) {
    safePayload.role = patch.role;
  }
  if (patch.accountStatus === 'active' || patch.accountStatus === 'banned') {
    safePayload.accountStatus = patch.accountStatus;
  }
  if (patch.banReason !== undefined) {
    safePayload.banReason = String(patch.banReason).trim().slice(0, 160);
  }
  if (patch.adminNote !== undefined) {
    safePayload.adminNote = String(patch.adminNote).trim().slice(0, 200);
  }
  if (patch.currentLevel !== undefined) {
    safePayload.currentLevel = sanitizeInt(patch.currentLevel, 1, 100000);
  }
  if (patch.highestLevel !== undefined) {
    safePayload.highestLevel = sanitizeInt(patch.highestLevel, 1, 100000);
  }
  if (patch.coins !== undefined) {
    safePayload.coins = sanitizeInt(patch.coins, 0, 100000000);
  }
  if (patch.hearts !== undefined) {
    safePayload.hearts = sanitizeInt(patch.hearts, 0, 20);
  }
  if (patch.maxHearts !== undefined) {
    safePayload.maxHearts = sanitizeInt(patch.maxHearts, 3, 10);
  }
  if (patch.hints !== undefined) {
    safePayload.hints = sanitizeInt(patch.hints, 0, 10000);
  }
  if (patch.bombs !== undefined) {
    safePayload.bombs = sanitizeInt(patch.bombs, 0, 10000);
  }
  if (patch.scans !== undefined) {
    safePayload.scans = sanitizeInt(patch.scans, 0, 10000);
  }
  if (patch.wands !== undefined) {
    safePayload.wands = sanitizeInt(patch.wands, 0, 10000);
  }
  if (patch.unlockedSkins !== undefined) {
    safePayload.unlockedSkins = Array.from(
      new Set<CubeSkinId>([
        'neon',
        ...patch.unlockedSkins.filter((s): s is CubeSkinId => validSkins.includes(s)),
      ])
    ).slice(0, 10);
  }

  try {
    await updateDoc(doc(db, 'users', cleanUid), safePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  // Synchronize /admins/{uid} RBAC registry whenever role changes
  if (patch.role !== undefined) {
    const adminRef = doc(db, 'admins', cleanUid);
    const adminPath = `admins/${cleanUid}`;
    try {
      if (patch.role === 'admin' || patch.role === 'moderator') {
        const existingAdm = await getDoc(adminRef);
        const safeName = sanitizeDisplayName(patch.displayName || 'Admin');
        if (existingAdm.exists()) {
          await updateDoc(adminRef, {
            displayName: safeName,
            role: patch.role,
            grantedBy: adminUid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(adminRef, {
            uid: cleanUid,
            displayName: safeName,
            role: patch.role,
            grantedBy: adminUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const existingAdm = await getDoc(adminRef);
        if (existingAdm.exists()) {
          await deleteDoc(adminRef);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, adminPath);
    }
  }

  // Synchronize displayName / highestLevel on public leaderboard if it exists
  if (patch.displayName !== undefined || patch.highestLevel !== undefined) {
    try {
      const lbRef = doc(db, 'leaderboard', cleanUid);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        const lbUpdate: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.displayName !== undefined) {
          const cleanName = sanitizeDisplayName(patch.displayName);
          lbUpdate.displayName = cleanName;
          lbUpdate.avatarInitials = getInitials(cleanName);
        }
        if (patch.highestLevel !== undefined) {
          lbUpdate.highestLevel = sanitizeInt(patch.highestLevel, 1, 100000);
        }
        await updateDoc(lbRef, lbUpdate);
      }
    } catch {
      // Non-critical leaderboard sync fallback
    }
  }
}

/** Admin: Delete a user's cloud profile, leaderboard entry, and delegated admin grant */
export async function adminDeleteUser(targetUid: string): Promise<void> {
  const cleanUid = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${cleanUid}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  try {
    await deleteDoc(doc(db, 'leaderboard', cleanUid));
  } catch {
    // Ignore if leaderboard entry does not exist
  }
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch {
    // Ignore if admin grant does not exist
  }
}

/** Admin: Save Global CMS Live-Ops Configuration (/cms_config/global) */
export async function adminSaveCmsConfig(
  input: Omit<CmsGameConfig, 'configId' | 'isPublic' | 'updatedBy'>
): Promise<void> {
  const adminUid = auth.currentUser?.uid;
  if (!adminUid) throw new Error('Not authenticated');
  const path = 'cms_config/global';
  const validTones: CmsBannerTone[] = ['info', 'promo', 'warning', 'event'];
  const safeTone: CmsBannerTone = validTones.includes(input.bannerTone) ? input.bannerTone : 'event';

  const fields = {
    maintenanceMode: Boolean(input.maintenanceMode),
    maintenanceMessage: String(input.maintenanceMessage || '').trim().slice(0, 240),
    bannerEnabled: Boolean(input.bannerEnabled),
    bannerText: String(input.bannerText || '').trim().slice(0, 180),
    bannerTone: safeTone,
    coinRewardMultiplier: sanitizeInt(input.coinRewardMultiplier, 1, 5),
    startingCoins: sanitizeInt(input.startingCoins, 0, 100000),
    dailyRewardBonusCoins: sanitizeInt(input.dailyRewardBonusCoins, 0, 10000),
    featuredEventTitle: String(input.featuredEventTitle || '').trim().slice(0, 80),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'cms_config', 'global');
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        configId: 'global',
        isPublic: true,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/** Admin: Fetch ALL CMS announcements (including drafts) */
export async function adminFetchAllAnnouncements(): Promise<CmsAnnouncement[]> {
  const path = 'cms_announcements';
  try {
    const q = query(collection(db, 'cms_announcements'), limit(80));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as CmsAnnouncement);
    list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** Admin: Create or update a CMS announcement / live gift post */
export async function adminSaveAnnouncement(
  input: {
    postId?: string;
    title: string;
    body: string;
    category: CmsAnnouncementCategory;
    giftCoins: number;
    giftWands: number;
    isPublished: boolean;
    pinned: boolean;
    authorName: string;
  },
  isNew: boolean
): Promise<string> {
  const adminUid = auth.currentUser?.uid;
  if (!adminUid) throw new Error('Not authenticated');
  const postId = isNew
    ? `post_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    : String(input.postId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `cms_announcements/${postId}`;

  const validCats: CmsAnnouncementCategory[] = ['event', 'update', 'notice', 'gift'];
  const safeCat: CmsAnnouncementCategory = validCats.includes(input.category)
    ? input.category
    : 'notice';
  const safeTitle = String(input.title || '').trim().slice(0, 100) || 'Thông báo';
  const safeBody = String(input.body || '').trim().slice(0, 1000) || '...';
  const safeAuthorName = sanitizeDisplayName(input.authorName || 'Admin');

  try {
    const ref = doc(db, 'cms_announcements', postId);
    if (isNew) {
      await setDoc(ref, {
        postId,
        title: safeTitle,
        body: safeBody,
        category: safeCat,
        giftCoins: sanitizeInt(input.giftCoins, 0, 50000),
        giftWands: sanitizeInt(input.giftWands, 0, 50),
        isPublished: Boolean(input.isPublished),
        pinned: Boolean(input.pinned),
        authorId: adminUid,
        authorName: safeAuthorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: safeTitle,
        body: safeBody,
        category: safeCat,
        giftCoins: sanitizeInt(input.giftCoins, 0, 50000),
        giftWands: sanitizeInt(input.giftWands, 0, 50),
        isPublished: Boolean(input.isPublished),
        pinned: Boolean(input.pinned),
        authorName: safeAuthorName,
        updatedAt: serverTimestamp(),
      });
    }
    return postId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

/** Admin: Delete a CMS announcement */
export async function adminDeleteAnnouncement(postId: string): Promise<void> {
  const cleanId = postId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `cms_announcements/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'cms_announcements', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Admin: Fetch ALL CMS curated featured 3D cubes (including drafts) */
export async function adminFetchAllFeaturedCubes(): Promise<CmsFeaturedCube[]> {
  const path = 'cms_levels';
  try {
    const q = query(collection(db, 'cms_levels'), limit(60));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as CmsFeaturedCube);
    list.sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** Admin: Create or update an official Featured 3D Cube */
export async function adminSaveFeaturedCube(
  input: {
    levelId?: string;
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
  },
  isNew: boolean
): Promise<string> {
  const adminUid = auth.currentUser?.uid;
  if (!adminUid) throw new Error('Not authenticated');
  const levelId = isNew
    ? `cube_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    : String(input.levelId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `cms_levels/${levelId}`;

  const validShapes: CustomShapeId[] = [
    'cube3',
    'cube4',
    'cube5',
    'cube6',
    'lshape',
    'tarch',
    'frame',
    'cross',
  ];
  const safeShape: CustomShapeId = validShapes.includes(input.shape) ? input.shape : 'cube4';
  const safeDensity: 'low' | 'medium' | 'high' =
    input.multiHeadDensity === 'low' || input.multiHeadDensity === 'high'
      ? input.multiHeadDensity
      : 'medium';
  const safeName = sanitizeDisplayName(input.name || 'Official Cube');

  const fields = {
    name: safeName,
    shape: safeShape,
    seed: sanitizeInt(input.seed, 1, 2147483647),
    stopCount: sanitizeInt(input.stopCount, 0, 12),
    redirectCount: sanitizeInt(input.redirectCount, 0, 12),
    portalPairs: sanitizeInt(input.portalPairs, 0, 4),
    railCount: sanitizeInt(input.railCount, 0, 12),
    multiHeadDensity: safeDensity,
    rewardCoins: sanitizeInt(input.rewardCoins, 0, 10000),
    isPublished: Boolean(input.isPublished),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'cms_levels', levelId);
    if (isNew) {
      await setDoc(ref, {
        levelId,
        ...fields,
        authorId: adminUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, fields);
    }
    return levelId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

/** Admin: Delete a curated Featured 3D Cube */
export async function adminDeleteFeaturedCube(levelId: string): Promise<void> {
  const cleanId = levelId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `cms_levels/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'cms_levels', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Admin: Fetch PvP rooms for moderation */
export async function adminFetchAllMatches(maxRows = 50): Promise<PvPMatch[]> {
  const path = 'matches';
  try {
    const q = query(collection(db, 'matches'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PvPMatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** Admin: Force-close an active/waiting PvP room */
export async function adminForceCloseMatch(matchId: string): Promise<void> {
  const cleanId = matchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const path = `matches/${cleanId}`;
  try {
    await updateDoc(doc(db, 'matches', cleanId), {
      status: 'finished',
      winnerId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Admin: Delete any PvP room */
export async function adminDeleteMatch(matchId: string): Promise<void> {
  const cleanId = matchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const path = `matches/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'matches', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Live public subscription to published ROAR Coffee CMS vouchers */
export function subscribePublishedVouchers(
  onUpdate: (vouchers: CmsVoucherOffer[]) => void
): Unsubscribe {
  const q = query(collection(db, 'cms_vouchers'), where('isPublished', '==', true), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CmsVoucherOffer);
      list.sort((a, b) => a.costCoins - b.costCoins);
      onUpdate(list);
    },
    (error) => {
      console.warn('CMS vouchers subscription fallback:', error.message);
      onUpdate([]);
    }
  );
}

/** Admin: Fetch ALL CMS vouchers (including drafts) */
export async function adminFetchAllVouchers(): Promise<CmsVoucherOffer[]> {
  const path = 'cms_vouchers';
  try {
    const q = query(collection(db, 'cms_vouchers'), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as CmsVoucherOffer);
    list.sort((a, b) => a.costCoins - b.costCoins);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** Admin: Create or update a ROAR Coffee Voucher offer */
export async function adminSaveVoucher(
  input: {
    voucherId?: string;
    title: string;
    subtitle: string;
    discountBadge: string;
    costCoins: number;
    validDays: number;
    codePrefix: string;
    isPublished: boolean;
  },
  isNew: boolean
): Promise<string> {
  const adminUid = auth.currentUser?.uid;
  if (!adminUid) throw new Error('Not authenticated');
  const voucherId = isNew
    ? `vch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    : String(input.voucherId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `cms_vouchers/${voucherId}`;

  const safePrefix =
    String(input.codePrefix || 'ROAR')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 16) || 'ROAR';
  const fields = {
    title: String(input.title || '').trim().slice(0, 80) || 'Voucher ROAR Coffee',
    subtitle: String(input.subtitle || '').trim().slice(0, 180),
    discountBadge: String(input.discountBadge || '-10%').trim().slice(0, 24) || '-10%',
    costCoins: sanitizeInt(input.costCoins, 50, 1000000),
    validDays: sanitizeInt(input.validDays, 1, 365),
    codePrefix: safePrefix.length >= 2 ? safePrefix : 'ROAR',
    isPublished: Boolean(input.isPublished),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'cms_vouchers', voucherId);
    if (isNew) {
      await setDoc(ref, {
        voucherId,
        ...fields,
        authorId: adminUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, fields);
    }
    return voucherId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

/** Admin: Delete a CMS voucher offer */
export async function adminDeleteVoucher(voucherId: string): Promise<void> {
  const cleanId = voucherId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `cms_vouchers/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'cms_vouchers', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
