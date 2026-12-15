import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
  addDoc,
} from 'firebase/firestore';
import {
  consumeGoogleRedirectResult,
  getFirebaseDb,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
  signInWithGoogleSmart,
  signOutFirebase,
  subscribeFirebaseAuth,
  testFirestoreConnection,
} from './firebaseClient';
import {
  CHECKIN_7DAY_REWARDS,
  clearStoredReferralCode,
  CUBE_SKINS,
  DAILY_MILESTONES,
  DEFAULT_ROAR_VOUCHER_CATALOG,
  generateVoucherCode,
  getIsoWeekKey,
  getStoredReferralCode,
  getTodayDateKey,
  LUCKY_WHEEL_SLICES,
  SEASON_PASS_TIERS,
  type RoarVoucherCatalogItem,
} from './roarCubeEngine';

export interface RoarCubeProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  beans: number;
  totalBeansEarned: number;
  stars: number;
  level: number;
  clearedLevels: number;
  wands: number;
  hints: number;
  shuffles: number;
  activeSkin: string;
  unlockedSkins: string[];
  checkinStreak: number;
  lastCheckinDate: string;
  dailyClearsDate: string;
  dailyClears: number;
  claimedMilestones: number[];
  lastWheelDate: string;
  claimedPassTiers: number[];
  claimedAnnouncements: string[];
  referralCode: string;
  referredBy: string;
  notifyReminder: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface RoarPlayerVoucher {
  id: string;
  uid: string;
  code: string;
  templateId: string;
  titleVi: string;
  titleEn: string;
  discountType: 'fixed' | 'percent' | 'free_shipping' | 'product_gift';
  discountValue: number;
  minOrderVnd: number;
  maxDiscountVnd?: number;
  status: 'active' | 'used' | 'expired';
  expiresAt: string;
  usedOrderNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyLeaderEntry {
  uid: string;
  weekKey: string;
  displayName: string;
  avatar?: string;
  score: number;
  levelsCleared: number;
  bestSpeedMs?: number;
  updatedAt: string;
}

export interface CmsAnnouncementItem {
  id: string;
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  giftBeans: number;
  giftWands: number;
  active: boolean;
  createdAt: string;
}

export interface CmsGameConfig {
  doubleCoinsActive: boolean;
  doubleCoinsLabel: string;
  featuredGameUrl: string;
  maintenanceMode: boolean;
  updatedAt: string;
}

export interface PvpRoomItem {
  id: string;
  roomCode: string;
  hostUid: string;
  hostName: string;
  guestUid?: string;
  guestName?: string;
  levelSeed: number;
  status: 'waiting' | 'playing' | 'finished' | 'moderated';
  hostProgress: number;
  guestProgress: number;
  winnerUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomStudioLevel {
  id: string;
  authorUid: string;
  authorName: string;
  title: string;
  shapeName: string;
  blocksJson: string;
  playsCount: number;
  createdAt: string;
}

const PROFILE_STORAGE_KEY = 'roar_cube_profile_v2';
const VOUCHERS_STORAGE_KEY = 'roar_cube_vouchers_v2';
const LEADERBOARD_CACHE_KEY = 'roar_cube_lb_cache_v2';
const SYNC_EVENT_NAME = 'roar-cube-state-sync';

function randomReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'ROAR';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function createDefaultProfile(uid = 'guest', displayName = 'ROAR Barista', photoURL = ''): RoarCubeProfile {
  const now = new Date().toISOString();
  return {
    uid,
    displayName,
    photoURL,
    beans: 120,
    totalBeansEarned: 120,
    stars: 0,
    level: 1,
    clearedLevels: 0,
    wands: 2,
    hints: 3,
    shuffles: 2,
    activeSkin: 'roar_frosted',
    unlockedSkins: ['roar_frosted'],
    checkinStreak: 0,
    lastCheckinDate: '',
    dailyClearsDate: getTodayDateKey(),
    dailyClears: 0,
    claimedMilestones: [],
    lastWheelDate: '',
    claimedPassTiers: [],
    claimedAnnouncements: [],
    referralCode: randomReferralCode(),
    referredBy: '',
    notifyReminder: false,
    updatedAt: now,
    createdAt: now,
  };
}

export function readLocalProfile(): RoarCubeProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      const def = createDefaultProfile();
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<RoarCubeProfile>;
    return { ...createDefaultProfile(), ...parsed };
  } catch {
    return createDefaultProfile();
  }
}

export function writeLocalProfile(profile: RoarCubeProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME));
  } catch {
    // ignore quota errors
  }
}

export function readLocalVouchers(): RoarPlayerVoucher[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VOUCHERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalVouchers(vouchers: RoarPlayerVoucher[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOUCHERS_STORAGE_KEY, JSON.stringify(vouchers));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME));
  } catch {
    // ignore
  }
}

export function hasPendingDailyRewards(): boolean {
  const today = getTodayDateKey();
  if (typeof window !== 'undefined') {
    try {
      const rawV2 = window.localStorage.getItem('arrow_puzzle_3d_player_v2');
      if (rawV2) {
        const parsed = JSON.parse(rawV2) as {
          lastLoginClaimDate?: string;
          lastLuckySpinDate?: string;
        };
        return parsed.lastLoginClaimDate !== today || parsed.lastLuckySpinDate !== today;
      }
    } catch {
      // fallback below
    }
  }
  const p = readLocalProfile();
  return p.lastCheckinDate !== today || p.lastWheelDate !== today;
}

/**
 * Validates a ROAR Cube 3D voucher code (ROAR-TOP-*, ROAR-10P-*, ROAR-UP-*, ROAR-25K-*, ROAR-VIP-*, etc.)
 * against the player's local wallet AND Firestore (if authenticated).
 */
export async function validateRoarCubeVoucher(
  codeRaw: string,
  subtotalVnd: number
): Promise<{
  found: boolean;
  valid: boolean;
  error?: string;
  discountAmount: number;
  voucher?: RoarPlayerVoucher;
}> {
  const code = String(codeRaw || '').trim().toUpperCase();
  if (!code) return { found: false, valid: false, discountAmount: 0 };

  const localList = readLocalVouchers();
  let voucher = localList.find((v) => v.code.toUpperCase() === code) || null;

  // Also check Firestore if signed in to verify server-side status & prevent double-spend
  try {
    const db = getFirebaseDb();
    const q = query(collection(db, 'user_vouchers'), where('code', '==', code), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      voucher = { id: d.id, ...(d.data() as Omit<RoarPlayerVoucher, 'id'>) };
    }
  } catch {
    // Guest or offline: rely on local wallet
  }

  if (!voucher) {
    return { found: false, valid: false, discountAmount: 0 };
  }

  if (voucher.status === 'used') {
    return {
      found: true,
      valid: false,
      discountAmount: 0,
      voucher,
      error: 'Mã Voucher ROAR Cube 3D này đã được sử dụng.',
    };
  }

  if (voucher.status === 'expired' || new Date(voucher.expiresAt).getTime() < Date.now()) {
    return {
      found: true,
      valid: false,
      discountAmount: 0,
      voucher,
      error: 'Mã Voucher ROAR Cube 3D này đã hết hạn sử dụng.',
    };
  }

  if (subtotalVnd < Number(voucher.minOrderVnd || 0)) {
    return {
      found: true,
      valid: false,
      discountAmount: 0,
      voucher,
      error: `Voucher áp dụng cho đơn từ ${Number(voucher.minOrderVnd).toLocaleString('vi-VN')} ₫ trở lên.`,
    };
  }

  let discountAmount = 0;
  if (voucher.discountType === 'percent') {
    discountAmount = Math.round((subtotalVnd * voucher.discountValue) / 100);
    if (voucher.maxDiscountVnd && voucher.maxDiscountVnd > 0) {
      discountAmount = Math.min(discountAmount, voucher.maxDiscountVnd);
    }
  } else if (voucher.discountType === 'fixed') {
    discountAmount = Math.min(subtotalVnd, voucher.discountValue);
  } else if (voucher.discountType === 'free_shipping') {
    discountAmount = voucher.discountValue || 35000;
  }

  return {
    found: true,
    valid: true,
    discountAmount,
    voucher,
  };
}

/**
 * Marks a ROAR Cube 3D voucher as `used` after successful ROAR Coffee order placement
 * (updates both local wallet and Firestore).
 */
export async function markRoarCubeVoucherUsed(codeRaw: string, orderNumber: string): Promise<void> {
  const code = String(codeRaw || '').trim().toUpperCase();
  if (!code) return;
  const now = new Date().toISOString();

  const localList = readLocalVouchers();
  let matchedDocId = '';
  const updatedLocal = localList.map((v) => {
    if (v.code.toUpperCase() === code) {
      matchedDocId = v.id;
      return { ...v, status: 'used' as const, usedOrderNumber: orderNumber, updatedAt: now };
    }
    return v;
  });
  writeLocalVouchers(updatedLocal);

  // Also mark used inside ARROW Cube Away V1.0 player wallet storage & live React state
  if (typeof window !== 'undefined') {
    try {
      const rawV2 = window.localStorage.getItem('arrow_puzzle_3d_player_v2');
      if (rawV2) {
        const parsed = JSON.parse(rawV2) as {
          redeemedVouchers?: Array<{ code: string; used?: boolean }>;
        };
        if (Array.isArray(parsed.redeemedVouchers)) {
          parsed.redeemedVouchers = parsed.redeemedVouchers.map((v) =>
            String(v.code || '').toUpperCase() === code ? { ...v, used: true } : v
          );
          window.localStorage.setItem('arrow_puzzle_3d_player_v2', JSON.stringify(parsed));
        }
      }
      window.dispatchEvent(new CustomEvent('roar-voucher-consumed', { detail: { code } }));
    } catch {
      // ignore storage errors
    }
  }

  try {
    const db = getFirebaseDb();
    if (matchedDocId && !matchedDocId.startsWith('local-')) {
      await updateDoc(doc(db, 'user_vouchers', matchedDocId), {
        status: 'used',
        usedOrderNumber: orderNumber,
        updatedAt: now,
      });
    }
  } catch {
    // Non-critical if voucher lives in /users/{uid}.redeemedVouchers instead of /user_vouchers
  }
}

export const DEFAULT_WEEKLY_FALLBACK_LEADERS: WeeklyLeaderEntry[] = [
  {
    uid: 'seed-1',
    weekKey: getIsoWeekKey(),
    displayName: 'Minh Khôi · Cầu Đất',
    score: 4820,
    levelsCleared: 28,
    bestSpeedMs: 18400,
    updatedAt: new Date().toISOString(),
  },
  {
    uid: 'seed-2',
    weekKey: getIsoWeekKey(),
    displayName: 'Thảo Vy · Robusta Q1',
    score: 4390,
    levelsCleared: 24,
    bestSpeedMs: 21200,
    updatedAt: new Date().toISOString(),
  },
  {
    uid: 'seed-3',
    weekKey: getIsoWeekKey(),
    displayName: 'Đức Anh · Espresso Lab',
    score: 3910,
    levelsCleared: 21,
    bestSpeedMs: 24100,
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_CMS_CONFIG: CmsGameConfig = {
  doubleCoinsActive: false,
  doubleCoinsLabel: 'Sự kiện x2 ROAR Beans Cuối Tuần',
  featuredGameUrl: '',
  maintenanceMode: false,
  updatedAt: new Date().toISOString(),
};

/**
 * Fetches Top Weekly Leaderboard entries for Homepage / Shop / Game UI.
 */
export function useWeeklyLeaderboard(topN = 10) {
  const weekKey = useMemo(() => getIsoWeekKey(), []);
  const [entries, setEntries] = useState<WeeklyLeaderEntry[]>(() => {
    try {
      const cached = window.localStorage.getItem(LEADERBOARD_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as { weekKey: string; entries: WeeklyLeaderEntry[] };
        if (parsed.weekKey === weekKey && parsed.entries.length > 0) return parsed.entries;
      }
    } catch {
      // ignore
    }
    return DEFAULT_WEEKLY_FALLBACK_LEADERS;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const db = getFirebaseDb();
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      limit(Math.min(100, Math.max(40, topN * 5)))
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rawList = snap.docs.map((d) => d.data() as {
          uid?: string;
          displayName?: string;
          highestLevel?: number;
          totalScore?: number;
          weeklyScore?: number;
          weeklyKey?: string;
        });
        const list: WeeklyLeaderEntry[] = rawList
          .map((item) => ({
            uid: String(item.uid || ''),
            weekKey,
            displayName: String(item.displayName || 'ROAR Player'),
            score:
              item.weeklyKey === weekKey && typeof item.weeklyScore === 'number'
                ? item.weeklyScore
                : typeof item.totalScore === 'number'
                ? item.totalScore
                : 0,
            levelsCleared: Math.max(1, Number(item.highestLevel || 1)),
            updatedAt: new Date().toISOString(),
          }))
          .filter((item) => item.uid && item.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, topN);

        if (list.length > 0) {
          setEntries(list);
          try {
            window.localStorage.setItem(LEADERBOARD_CACHE_KEY, JSON.stringify({ weekKey, entries: list }));
          } catch {
            // ignore
          }
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, [weekKey, topN]);

  return { weekKey, entries, loading };
}

/**
 * Main reactive hook for ROAR Cube 3D: Firebase SSO, Cloud Save, Voucher Wallet, CMS Catalog,
 * Weekly Tournament submission, Referral bonus, and PvP / Studio persistence.
 */
export function useRoarCubeStore(storeUser?: { fullName?: string; email?: string } | null) {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [profile, setProfile] = useState<RoarCubeProfile>(() => readLocalProfile());
  const [vouchers, setVouchers] = useState<RoarPlayerVoucher[]>(() => readLocalVouchers());
  const [cmsVouchers, setCmsVouchers] = useState<RoarVoucherCatalogItem[]>(DEFAULT_ROAR_VOUCHER_CATALOG);
  const [announcements, setAnnouncements] = useState<CmsAnnouncementItem[]>([]);
  const [cmsConfig, setCmsConfig] = useState<CmsGameConfig>(DEFAULT_CMS_CONFIG);
  const [pvpRooms, setPvpRooms] = useState<PvpRoomItem[]>([]);
  const [customLevels, setCustomLevels] = useState<CustomStudioLevel[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  // Sync local storage updates across tabs/components
  useEffect(() => {
    const handler = () => {
      setProfile(readLocalProfile());
      setVouchers(readLocalVouchers());
    };
    window.addEventListener(SYNC_EVENT_NAME, handler);
    return () => window.removeEventListener(SYNC_EVENT_NAME, handler);
  }, []);

  // Test connection + handle redirect result + listen to Firebase Auth
  useEffect(() => {
    testFirestoreConnection();
    consumeGoogleRedirectResult();
    const unsub = subscribeFirebaseAuth((user) => {
      setFbUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Check Admin status (bootstrap email OR /admins/{uid})
  useEffect(() => {
    if (!fbUser) {
      setIsAdmin(false);
      return;
    }
    if (isFirebaseAdminUser(fbUser)) {
      setIsAdmin(true);
      return;
    }
    const db = getFirebaseDb();
    getDoc(doc(db, 'admins', fbUser.uid))
      .then((snap) => setIsAdmin(snap.exists()))
      .catch(() => setIsAdmin(false));
  }, [fbUser]);

  // Listen to public CMS config, voucher templates, announcements, custom levels
  useEffect(() => {
    const db = getFirebaseDb();
    const unsubConfig = onSnapshot(
      doc(db, 'cms_config', 'global'),
      (snap) => {
        if (snap.exists()) {
          setCmsConfig({ ...DEFAULT_CMS_CONFIG, ...(snap.data() as Partial<CmsGameConfig>) });
        }
      },
      () => {}
    );

    const unsubVouchers = onSnapshot(
      query(collection(db, 'cms_vouchers'), limit(30)),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<RoarVoucherCatalogItem, 'id'>) }))
            .filter((v) => v.active);
          if (list.length > 0) setCmsVouchers(list);
        }
      },
      () => {}
    );

    const unsubAnnouncements = onSnapshot(
      query(collection(db, 'cms_announcements'), limit(20)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CmsAnnouncementItem, 'id'>) }))
          .filter((a) => a.active)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setAnnouncements(list);
      },
      () => {}
    );

    const unsubLevels = onSnapshot(
      query(collection(db, 'custom_levels'), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CustomStudioLevel, 'id'>) }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setCustomLevels(list);
      },
      () => {}
    );

    return () => {
      unsubConfig();
      unsubVouchers();
      unsubAnnouncements();
      unsubLevels();
    };
  }, []);

  // Listen to PvP rooms when signed in
  useEffect(() => {
    if (!fbUser) {
      setPvpRooms([]);
      return;
    }
    const db = getFirebaseDb();
    const unsub = onSnapshot(
      query(collection(db, 'pvp_rooms'), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PvpRoomItem, 'id'>) }))
          .filter((r) => r.status !== 'moderated')
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setPvpRooms(list);
      },
      () => {}
    );
    return () => unsub();
  }, [fbUser]);

  // Sync user profile & vouchers with Firestore when authenticated
  useEffect(() => {
    if (!fbUser) return;
    const db = getFirebaseDb();
    const userRef = doc(db, 'roar_cube_users', fbUser.uid);

    const unsubProfile = onSnapshot(
      userRef,
      (snap) => {
        const local = readLocalProfile();
        if (snap.exists()) {
          const remote = snap.data() as RoarCubeProfile;
          // Merge higher progress so guest progress isn't lost upon first sign-in
          const merged: RoarCubeProfile = {
            ...createDefaultProfile(fbUser.uid, fbUser.displayName || storeUser?.fullName || 'ROAR Member', fbUser.photoURL || ''),
            ...remote,
            uid: fbUser.uid,
            displayName: remote.displayName || fbUser.displayName || storeUser?.fullName || 'ROAR Member',
            photoURL: fbUser.photoURL || remote.photoURL || '',
            level: Math.max(remote.level || 1, local.uid === 'guest' ? local.level : 1),
          };
          setProfile(merged);
          writeLocalProfile(merged);
        } else {
          const initial: RoarCubeProfile = {
            ...local,
            uid: fbUser.uid,
            displayName: fbUser.displayName || storeUser?.fullName || local.displayName || 'ROAR Member',
            photoURL: fbUser.photoURL || '',
            updatedAt: new Date().toISOString(),
          };
          setProfile(initial);
          writeLocalProfile(initial);
          setDoc(userRef, initial).catch((err) =>
            handleFirestoreError(err, OperationType.CREATE, `roar_cube_users/${fbUser.uid}`)
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `roar_cube_users/${fbUser.uid}`)
    );

    const vQuery = query(
      collection(db, 'user_vouchers'),
      where('uid', '==', fbUser.uid),
      limit(50)
    );
    const unsubVouchers = onSnapshot(
      vQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<RoarPlayerVoucher, 'id'>) }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setVouchers(list);
        writeLocalVouchers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'user_vouchers')
    );

    return () => {
      unsubProfile();
      unsubVouchers();
    };
  }, [fbUser, storeUser?.fullName]);

  // Persist profile mutations to local + Firestore
  const saveProfile = useCallback(
    async (updater: (prev: RoarCubeProfile) => RoarCubeProfile): Promise<RoarCubeProfile> => {
      const current = readLocalProfile();
      const next = {
        ...updater(current),
        updatedAt: new Date().toISOString(),
      };
      setProfile(next);
      writeLocalProfile(next);

      if (fbUser) {
        try {
          const db = getFirebaseDb();
          await setDoc(doc(db, 'roar_cube_users', fbUser.uid), { ...next, uid: fbUser.uid }, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `roar_cube_users/${fbUser.uid}`);
        }
      }
      return next;
    },
    [fbUser]
  );

  // Auto-apply stored referral code (?ref=CODE) once -> +150 Xu & +2 Đũa phép
  const claimReferralIfPending = useCallback(async (): Promise<{
    claimed: boolean;
    code?: string;
  }> => {
    const pendingRef = getStoredReferralCode();
    if (!pendingRef) return { claimed: false };
    const current = readLocalProfile();
    if (current.referredBy || current.referralCode === pendingRef) {
      clearStoredReferralCode();
      return { claimed: false };
    }
    await saveProfile((p) => ({
      ...p,
      beans: p.beans + 150,
      totalBeansEarned: p.totalBeansEarned + 150,
      wands: p.wands + 2,
      referredBy: pendingRef,
    }));
    clearStoredReferralCode();
    return { claimed: true, code: pendingRef };
  }, [saveProfile]);

  // Record level completion + Weekly Tournament score submission
  const recordLevelWin = useCallback(
    async (opts: {
      level: number;
      baseBeans: number;
      starsEarned: number;
      durationMs: number;
      mode: string;
    }) => {
      const multiplier = cmsConfig.doubleCoinsActive ? 2 : 1;
      const earnedBeans = opts.baseBeans * multiplier;
      const today = getTodayDateKey();

      const updated = await saveProfile((p) => {
        const isSameDay = p.dailyClearsDate === today;
        return {
          ...p,
          beans: p.beans + earnedBeans,
          totalBeansEarned: p.totalBeansEarned + earnedBeans,
          stars: p.stars + opts.starsEarned,
          level: opts.mode === 'endless' ? Math.min(240, Math.max(p.level, opts.level + 1)) : p.level,
          clearedLevels: p.clearedLevels + 1,
          dailyClearsDate: today,
          dailyClears: isSameDay ? p.dailyClears + 1 : 1,
          claimedMilestones: isSameDay ? p.claimedMilestones : [],
        };
      });

      // Update Weekly Leaderboard in Firestore if authenticated
      if (fbUser) {
        const weekKey = getIsoWeekKey();
        const db = getFirebaseDb();
        const lbRef = doc(db, 'weekly_leaderboard', weekKey, 'entries', fbUser.uid);
        try {
          const existing = await getDoc(lbRef);
          const prevScore = existing.exists() ? Number(existing.data()?.score || 0) : 0;
          const prevClears = existing.exists() ? Number(existing.data()?.levelsCleared || 0) : 0;
          const prevSpeed = existing.exists() ? Number(existing.data()?.bestSpeedMs || 999999) : 999999;
          const speedBonus = Math.max(20, Math.round(180 - opts.durationMs / 400));
          const deltaScore = 100 + opts.starsEarned * 40 + speedBonus;
          await setDoc(lbRef, {
            uid: fbUser.uid,
            weekKey,
            displayName: updated.displayName || fbUser.displayName || 'ROAR Player',
            avatar: fbUser.photoURL || '',
            score: prevScore + deltaScore,
            levelsCleared: prevClears + 1,
            bestSpeedMs: Math.min(prevSpeed, Math.max(1000, opts.durationMs)),
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `weekly_leaderboard/${weekKey}/entries/${fbUser.uid}`);
        }
      }

      return { earnedBeans, multiplier, updated };
    },
    [cmsConfig.doubleCoinsActive, fbUser, saveProfile]
  );

  const claimDailyCheckin = useCallback(async () => {
    const today = getTodayDateKey();
    const p = readLocalProfile();
    if (p.lastCheckinDate === today) return null;
    const nextDay = (p.checkinStreak % 7) + 1;
    const reward = CHECKIN_7DAY_REWARDS[nextDay - 1] || CHECKIN_7DAY_REWARDS[0];
    const mult = cmsConfig.doubleCoinsActive ? 2 : 1;
    await saveProfile((prev) => ({
      ...prev,
      checkinStreak: nextDay,
      lastCheckinDate: today,
      beans: prev.beans + reward.beans * mult,
      totalBeansEarned: prev.totalBeansEarned + reward.beans * mult,
      wands: prev.wands + (reward.wands || 0),
      hints: prev.hints + (reward.hints || 0),
    }));
    return { ...reward, beans: reward.beans * mult };
  }, [cmsConfig.doubleCoinsActive, saveProfile]);

  const claimDailyMilestone = useCallback(
    async (clearsTarget: number) => {
      const today = getTodayDateKey();
      const p = readLocalProfile();
      const dailyClears = p.dailyClearsDate === today ? p.dailyClears : 0;
      const already = p.dailyClearsDate === today && p.claimedMilestones.includes(clearsTarget);
      if (dailyClears < clearsTarget || already) return null;
      const m = DAILY_MILESTONES.find((x) => x.clears === clearsTarget);
      if (!m) return null;
      await saveProfile((prev) => ({
        ...prev,
        beans: prev.beans + m.beans,
        totalBeansEarned: prev.totalBeansEarned + m.beans,
        wands: prev.wands + (m.wands || 0),
        claimedMilestones: [...(prev.dailyClearsDate === today ? prev.claimedMilestones : []), clearsTarget],
      }));
      return m;
    },
    [saveProfile]
  );

  const spinLuckyWheel = useCallback(async () => {
    const today = getTodayDateKey();
    const p = readLocalProfile();
    if (p.lastWheelDate === today) return null;
    const idx = Math.floor(Math.random() * LUCKY_WHEEL_SLICES.length);
    const slice = LUCKY_WHEEL_SLICES[idx];
    await saveProfile((prev) => ({
      ...prev,
      lastWheelDate: today,
      beans: prev.beans + slice.beans,
      totalBeansEarned: prev.totalBeansEarned + slice.beans,
      wands: prev.wands + (slice.wands || 0),
      hints: prev.hints + (slice.hints || 0),
    }));
    return { idx, slice };
  }, [saveProfile]);

  const claimSeasonPassTier = useCallback(
    async (tierNum: number) => {
      const p = readLocalProfile();
      const tier = SEASON_PASS_TIERS.find((t) => t.tier === tierNum);
      if (!tier || p.stars < tier.starsNeeded || p.claimedPassTiers.includes(tierNum)) return null;
      await saveProfile((prev) => ({
        ...prev,
        beans: prev.beans + tier.beans,
        totalBeansEarned: prev.totalBeansEarned + tier.beans,
        wands: prev.wands + (tier.wands || 0),
        hints: prev.hints + (tier.hints || 0),
        claimedPassTiers: [...prev.claimedPassTiers, tierNum],
      }));
      return tier;
    },
    [saveProfile]
  );

  const claimAnnouncementGift = useCallback(
    async (ann: CmsAnnouncementItem) => {
      const p = readLocalProfile();
      if (p.claimedAnnouncements.includes(ann.id)) return false;
      await saveProfile((prev) => ({
        ...prev,
        beans: prev.beans + (ann.giftBeans || 0),
        totalBeansEarned: prev.totalBeansEarned + (ann.giftBeans || 0),
        wands: prev.wands + (ann.giftWands || 0),
        claimedAnnouncements: [...prev.claimedAnnouncements, ann.id],
      }));
      return true;
    },
    [saveProfile]
  );

  const selectOrBuySkin = useCallback(
    async (skinId: string): Promise<{ ok: boolean; error?: string }> => {
      const skin = CUBE_SKINS.find((s) => s.id === skinId);
      if (!skin) return { ok: false, error: 'Skin not found' };
      const p = readLocalProfile();
      if (p.unlockedSkins.includes(skinId)) {
        await saveProfile((prev) => ({ ...prev, activeSkin: skinId }));
        return { ok: true };
      }
      if (p.beans < skin.costBeans) {
        return { ok: false, error: 'Chưa đủ ROAR Beans (Xu)' };
      }
      await saveProfile((prev) => ({
        ...prev,
        beans: prev.beans - skin.costBeans,
        activeSkin: skinId,
        unlockedSkins: [...prev.unlockedSkins, skinId],
      }));
      return { ok: true };
    },
    [saveProfile]
  );

  // Redeem ROAR Coffee Voucher into Gift Wallet
  const redeemVoucherTemplate = useCallback(
    async (tpl: RoarVoucherCatalogItem): Promise<{ ok: boolean; voucher?: RoarPlayerVoucher; error?: string }> => {
      const p = readLocalProfile();
      if (p.beans < tpl.costBeans) {
        return { ok: false, error: `Cần ${tpl.costBeans} ROAR Beans để đổi ưu đãi này.` };
      }

      const now = new Date();
      const expires = new Date(now.getTime() + (tpl.validDays || 14) * 86400000);
      const code = generateVoucherCode(tpl.codePrefix);
      const baseVoucher: Omit<RoarPlayerVoucher, 'id'> = {
        uid: fbUser?.uid || 'guest',
        code,
        templateId: tpl.id,
        titleVi: tpl.titleVi,
        titleEn: tpl.titleEn,
        discountType: tpl.discountType,
        discountValue: tpl.discountValue,
        minOrderVnd: tpl.minOrderVnd,
        maxDiscountVnd: tpl.maxDiscountVnd || 0,
        status: 'active',
        expiresAt: expires.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      let finalVoucher: RoarPlayerVoucher = {
        id: `local-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        ...baseVoucher,
      };

      if (fbUser) {
        try {
          const db = getFirebaseDb();
          const created = await addDoc(collection(db, 'user_vouchers'), baseVoucher);
          finalVoucher = { id: created.id, ...baseVoucher };
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'user_vouchers');
        }
      }

      await saveProfile((prev) => ({
        ...prev,
        beans: Math.max(0, prev.beans - tpl.costBeans),
      }));

      const nextList = [finalVoucher, ...readLocalVouchers()];
      setVouchers(nextList);
      writeLocalVouchers(nextList);

      return { ok: true, voucher: finalVoucher };
    },
    [fbUser, saveProfile]
  );

  // PvP Room helpers
  const createPvpRoom = useCallback(async (): Promise<{ ok: boolean; room?: PvpRoomItem; error?: string }> => {
    if (!fbUser) return { ok: false, error: 'Đăng nhập Tài khoản Thành viên ROAR để tạo phòng đấu 1v1 PvP.' };
    const db = getFirebaseDb();
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const now = new Date().toISOString();
    const payload = {
      roomCode: code,
      hostUid: fbUser.uid,
      hostName: profile.displayName || fbUser.displayName || 'ROAR Host',
      levelSeed: Math.floor(1000 + Math.random() * 90000),
      status: 'waiting' as const,
      hostProgress: 0,
      guestProgress: 0,
      createdAt: now,
      updatedAt: now,
    };
    try {
      const ref = await addDoc(collection(db, 'pvp_rooms'), payload);
      return { ok: true, room: { id: ref.id, ...payload } };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'pvp_rooms');
      return { ok: false, error: 'Không thể tạo phòng PvP lúc này.' };
    }
  }, [fbUser, profile.displayName]);

  const joinPvpRoom = useCallback(
    async (room: PvpRoomItem): Promise<{ ok: boolean; error?: string }> => {
      if (!fbUser) return { ok: false, error: 'Đăng nhập Tài khoản Thành viên ROAR để tham gia phòng PvP.' };
      const db = getFirebaseDb();
      try {
        await updateDoc(doc(db, 'pvp_rooms', room.id), {
          guestUid: fbUser.uid,
          guestName: profile.displayName || fbUser.displayName || 'ROAR Challenger',
          status: 'playing',
          updatedAt: new Date().toISOString(),
        });
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `pvp_rooms/${room.id}`);
        return { ok: false, error: 'Không thể vào phòng PvP.' };
      }
    },
    [fbUser, profile.displayName]
  );

  const updatePvpProgress = useCallback(
    async (room: PvpRoomItem, progressPct: number, finished = false) => {
      if (!fbUser) return;
      const db = getFirebaseDb();
      const isHost = room.hostUid === fbUser.uid;
      const patch: Record<string, unknown> = {
        [isHost ? 'hostProgress' : 'guestProgress']: Math.min(100, Math.round(progressPct)),
        updatedAt: new Date().toISOString(),
      };
      if (finished) {
        patch.status = 'finished';
        patch.winnerUid = fbUser.uid;
      }
      try {
        await updateDoc(doc(db, 'pvp_rooms', room.id), patch);
      } catch {
        // ignore race
      }
    },
    [fbUser]
  );

  // 3D Studio Custom Level Publisher
  const publishCustomLevel = useCallback(
    async (title: string, shapeName: string, blocksJson: string): Promise<{ ok: boolean; error?: string }> => {
      if (!fbUser) return { ok: false, error: 'Đăng nhập Tài khoản Thành viên ROAR để xuất bản màn 3D lên cộng đồng.' };
      const db = getFirebaseDb();
      try {
        await addDoc(collection(db, 'custom_levels'), {
          authorUid: fbUser.uid,
          authorName: profile.displayName || fbUser.displayName || 'ROAR Creator',
          title: title.trim().slice(0, 70),
          shapeName,
          blocksJson,
          playsCount: 1,
          createdAt: new Date().toISOString(),
        });
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'custom_levels');
        return { ok: false, error: 'Không thể lưu màn chơi 3D.' };
      }
    },
    [fbUser, profile.displayName]
  );

  const signInGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      return await signInWithGoogleSmart();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    await signOutFirebase();
  }, []);

  // Delete a PvP room if admin or host waiting
  const deletePvpRoom = useCallback(async (roomId: string) => {
    const db = getFirebaseDb();
    try {
      await deleteDoc(doc(db, 'pvp_rooms', roomId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `pvp_rooms/${roomId}`);
    }
  }, []);

  const activeVouchersCount = useMemo(
    () => vouchers.filter((v) => v.status === 'active' && new Date(v.expiresAt).getTime() >= Date.now()).length,
    [vouchers]
  );

  return {
    fbUser,
    authReady,
    authBusy,
    isAdmin,
    profile,
    vouchers,
    activeVouchersCount,
    cmsVouchers,
    announcements,
    cmsConfig,
    pvpRooms,
    customLevels,
    saveProfile,
    claimReferralIfPending,
    recordLevelWin,
    claimDailyCheckin,
    claimDailyMilestone,
    spinLuckyWheel,
    claimSeasonPassTier,
    claimAnnouncementGift,
    selectOrBuySkin,
    redeemVoucherTemplate,
    createPvpRoom,
    joinPvpRoom,
    updatePvpProgress,
    deletePvpRoom,
    publishCustomLevel,
    signInGoogle,
    signOutGoogle,
  };
}
