import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

// ============================================================================
// 1. WAX-SEAL GIFT CARDS (Production-ready: Firestore + URL-token + LocalStorage)
// ============================================================================

export interface CloudGiftCardRecord {
  giftToken: string;
  creatorId?: string;
  senderName: string;
  recipientName: string;
  message: string;
  cardTheme: 'gold' | 'emerald' | 'cream';
  voucherCode: string;
  giftSummaryVi: string;
  giftSummaryEn: string;
  productSlugs: string[];
  audioMood: string;
  openedCount: number;
  claimedAt?: string | null;
}

const LOCAL_GIFTS_KEY = 'roar_wax_gift_cards_v1';

export const DEMO_WAX_GIFT_CARD: CloudGiftCardRecord = {
  giftToken: 'roar-reserve-gift-demo',
  senderName: 'ROAR COFFEE Roastery',
  recipientName: 'Người Bạn Trân Quý',
  message:
    'Chúc bạn mỗi buổi sáng đều tràn đầy bản lĩnh và cảm hứng cùng hương vị cà phê đặc sản Cao Nguyên Việt Nam. Mở hộp quà này để nhận ngay mã ưu đãi độc quyền dành riêng cho bạn!',
  cardTheme: 'gold',
  voucherCode: 'ROARCOMBO12',
  giftSummaryVi: 'Tuyển Phẩm Signature Reserve · Quà Tặng Sáp Vàng',
  giftSummaryEn: 'Signature Reserve Curation · Wax-Seal Gift Box',
  productSlugs: ['signature-reserve', 'arabica-selection'],
  audioMood: 'cafe',
  openedCount: 1,
  claimedAt: null,
};

function readLocalGifts(): Record<string, CloudGiftCardRecord> {
  try {
    const raw = window.localStorage.getItem(LOCAL_GIFTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalGift(rec: CloudGiftCardRecord): void {
  try {
    const all = readLocalGifts();
    all[rec.giftToken] = rec;
    window.localStorage.setItem(LOCAL_GIFTS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage limits
  }
}

export function encodeGiftQueryPayload(card: CloudGiftCardRecord): string {
  try {
    const compact = {
      t: card.giftToken,
      s: card.senderName.slice(0, 50),
      r: card.recipientName.slice(0, 50),
      m: card.message.slice(0, 320),
      th: card.cardTheme,
      v: card.voucherCode.slice(0, 28),
      gv: card.giftSummaryVi.slice(0, 90),
      ge: card.giftSummaryEn.slice(0, 90),
      p: (card.productSlugs || []).slice(0, 4),
    };
    const bytes = new TextEncoder().encode(JSON.stringify(compact));
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeGiftQueryPayload(rawParam: string): CloudGiftCardRecord | null {
  try {
    const b64 = rawParam.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== 'object') return null;
    const theme = parsed.th === 'emerald' || parsed.th === 'cream' ? parsed.th : 'gold';
    return {
      giftToken: String(parsed.t || 'roar-shared-gift').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'roar-shared-gift',
      senderName: String(parsed.s || 'ROAR COFFEE Friend').slice(0, 60),
      recipientName: String(parsed.r || 'Bạn Thân Mến').slice(0, 60),
      message: String(parsed.m || DEMO_WAX_GIFT_CARD.message).slice(0, 500),
      cardTheme: theme,
      voucherCode: String(parsed.v || 'ROARCOMBO12').toUpperCase().slice(0, 32),
      giftSummaryVi: String(parsed.gv || 'Thiệp Mở Quà Sáp Vàng ROAR COFFEE').slice(0, 120),
      giftSummaryEn: String(parsed.ge || 'ROAR COFFEE Wax-Seal Gift Card').slice(0, 120),
      productSlugs: Array.isArray(parsed.p) ? parsed.p.map(String).slice(0, 6) : [],
      audioMood: 'cafe',
      openedCount: 1,
      claimedAt: null,
    };
  } catch {
    return null;
  }
}

export function generateGiftToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  return `roar-gift-${suffix.toLowerCase()}`;
}

export async function createWaxSealGiftCard(input: {
  senderName: string;
  recipientName: string;
  message: string;
  cardTheme: 'gold' | 'emerald' | 'cream';
  voucherCode: string;
  giftSummaryVi: string;
  giftSummaryEn: string;
  productSlugs: string[];
  audioMood?: string;
}): Promise<{ card: CloudGiftCardRecord; sharePath: string; syncedToCloud: boolean }> {
  const giftToken = generateGiftToken();
  const card: CloudGiftCardRecord = {
    giftToken,
    senderName: (input.senderName || 'ROAR COFFEE Member').trim().slice(0, 60),
    recipientName: (input.recipientName || 'Người bạn trân quý').trim().slice(0, 60),
    message: (input.message || DEMO_WAX_GIFT_CARD.message).trim().slice(0, 500),
    cardTheme: input.cardTheme === 'emerald' || input.cardTheme === 'cream' ? input.cardTheme : 'gold',
    voucherCode: (input.voucherCode || 'ROARCOMBO12').trim().toUpperCase().slice(0, 32),
    giftSummaryVi: (input.giftSummaryVi || 'Bộ Quà Tặng Sáp Vàng ROAR COFFEE').trim().slice(0, 120),
    giftSummaryEn: (input.giftSummaryEn || 'ROAR COFFEE Wax-Seal Gift Box').trim().slice(0, 120),
    productSlugs: (input.productSlugs || []).filter(Boolean).slice(0, 6),
    audioMood: (input.audioMood || 'cafe').slice(0, 24),
    openedCount: 0,
    claimedAt: null,
  };

  writeLocalGift(card);
  let syncedToCloud = false;

  try {
    const auth = getFirebaseAuth();
    const uid = auth.currentUser?.uid;
    if (uid) {
      const db = getFirebaseDb();
      await setDoc(doc(db, 'gift_cards', giftToken), {
        giftToken: card.giftToken,
        creatorId: uid,
        senderName: card.senderName,
        recipientName: card.recipientName,
        message: card.message,
        cardTheme: card.cardTheme,
        voucherCode: card.voucherCode,
        giftSummaryVi: card.giftSummaryVi,
        giftSummaryEn: card.giftSummaryEn,
        productSlugs: card.productSlugs,
        audioMood: card.audioMood,
        openedCount: 0,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedToCloud = true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `gift_cards/${giftToken}`);
  }

  // Always attach compact URL payload fallback so link works on ANY device even without cloud write
  const encoded = encodeGiftQueryPayload(card);
  const sharePath = syncedToCloud
    ? `/gift/${encodeURIComponent(giftToken)}`
    : encoded
    ? `/gift/${encodeURIComponent(giftToken)}?g=${encodeURIComponent(encoded)}`
    : `/gift/${encodeURIComponent(giftToken)}`;

  return { card, sharePath, syncedToCloud };
}

export async function loadWaxSealGiftCard(
  giftToken: string,
  encodedQueryParam?: string | null
): Promise<CloudGiftCardRecord | null> {
  const cleanToken = (giftToken || '').trim();
  if (!cleanToken) return null;

  // 1. Built-in demo gift card always works instantaneously
  if (cleanToken.toLowerCase() === 'roar-reserve-gift-demo') {
    const localOverride = readLocalGifts()[DEMO_WAX_GIFT_CARD.giftToken];
    return localOverride ? { ...DEMO_WAX_GIFT_CARD, ...localOverride } : { ...DEMO_WAX_GIFT_CARD };
  }

  // 2. Try Firestore first for live shared links
  if (/^[a-zA-Z0-9_-]{6,64}$/.test(cleanToken)) {
    try {
      const db = getFirebaseDb();
      const snap = await getDoc(doc(db, 'gift_cards', cleanToken));
      if (snap.exists()) {
        const d = snap.data() as CloudGiftCardRecord;
        writeLocalGift(d);
        return d;
      }
    } catch {
      // fall through to URL payload or localStorage
    }
  }

  // 3. Decode self-contained ?g= URL payload if provided
  if (encodedQueryParam) {
    const decoded = decodeGiftQueryPayload(encodedQueryParam);
    if (decoded) {
      writeLocalGift(decoded);
      return decoded;
    }
  }

  // 4. Local browser storage lookup
  const local = readLocalGifts()[cleanToken];
  if (local) return local;

  return null;
}

export async function markWaxSealGiftClaimed(giftToken: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const localAll = readLocalGifts();
  if (localAll[giftToken]) {
    localAll[giftToken] = {
      ...localAll[giftToken],
      openedCount: (localAll[giftToken].openedCount || 0) + 1,
      claimedAt: nowIso,
    };
    writeLocalGift(localAll[giftToken]);
  }
  if (/^[a-zA-Z0-9_-]{6,64}$/.test(giftToken) && giftToken !== 'roar-reserve-gift-demo') {
    try {
      const db = getFirebaseDb();
      const ref = doc(db, 'gift_cards', giftToken);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const prev = snap.data() as CloudGiftCardRecord;
        await updateDoc(ref, {
          openedCount: Math.min(100000, Number(prev.openedCount || 0) + 1),
          claimedAt: nowIso,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // non-fatal on guest / offline
    }
  }
}

// ============================================================================
// 2. REAL-TIME OFFICE GROUP ORDERS (Firestore live sync + local/URL fallback)
// ============================================================================

export interface CloudGroupOrderEntry {
  id: string;
  memberName: string;
  productId: number;
  slug: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  unitPriceVnd: number;
  unitPriceUsd: number;
  quantity: number;
  weightKg: number;
  imageKey: string;
  note?: string;
}

export interface CloudGroupOrderRoom {
  roomCode: string;
  roomName: string;
  hostUid: string;
  hostName: string;
  status: 'open' | 'locked';
  entries: CloudGroupOrderEntry[];
  isPublic?: boolean;
}

export async function createCloudGroupOrderRoom(
  room: Omit<CloudGroupOrderRoom, 'hostUid' | 'isPublic'>
): Promise<boolean> {
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const cleanCode = room.roomCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (cleanCode.length < 4) return false;
  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'group_orders', cleanCode), {
      roomCode: cleanCode,
      roomName: room.roomName.trim().slice(0, 80) || 'Nhóm Mua Chung ROAR',
      hostUid: uid,
      hostName: room.hostName.trim().slice(0, 60) || 'Trưởng nhóm',
      status: 'open',
      entries: room.entries.slice(0, 40),
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `group_orders/${cleanCode}`);
    return false;
  }
}

export async function syncCloudGroupOrderEntries(
  roomCode: string,
  entries: CloudGroupOrderEntry[],
  status?: 'open' | 'locked'
): Promise<boolean> {
  const auth = getFirebaseAuth();
  if (!auth.currentUser) return false;
  const cleanCode = roomCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (cleanCode.length < 4) return false;
  try {
    const db = getFirebaseDb();
    const payload: Record<string, unknown> = {
      entries: entries.slice(0, 40),
      updatedAt: serverTimestamp(),
    };
    if (status) payload.status = status;
    await updateDoc(doc(db, 'group_orders', cleanCode), payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `group_orders/${cleanCode}`);
    return false;
  }
}

export function subscribeCloudGroupOrderRoom(
  roomCode: string,
  onUpdate: (room: CloudGroupOrderRoom | null) => void
): Unsubscribe {
  const cleanCode = roomCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (cleanCode.length < 4) return () => {};
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'group_orders', cleanCode),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
      } else {
        onUpdate(snap.data() as CloudGroupOrderRoom);
      }
    },
    () => {
      // silent fallback to local/URL mode if unavailable
    }
  );
}

// ============================================================================
// 3. COFFEE TASTING PASSPORT + SMART RESTOCK + BIRTHDAY CLUB
// ============================================================================

export interface CoffeePassportState {
  stampedRegions: string[];
  tastingNotes: Record<string, { rating: number; note: string; stampedAt: string }>;
  claimedMilestones: string[];
  birthdayMonth: number | null;
  birthdayDay: number | null;
  birthdayVoucherCode: string;
  restockBagGrams: number;
  restockCupsPerDay: number;
  restockMethod: 'phin' | 'espresso' | 'pourover' | 'coldbrew';
  restockStartDate: string;
  restockProductSlug: string;
}

const LOCAL_PASSPORT_KEY = 'roar_coffee_passport_v1';

export function getDefaultPassportState(): CoffeePassportState {
  return {
    stampedRegions: [],
    tastingNotes: {},
    claimedMilestones: [],
    birthdayMonth: null,
    birthdayDay: null,
    birthdayVoucherCode: '',
    restockBagGrams: 500,
    restockCupsPerDay: 2,
    restockMethod: 'phin',
    restockStartDate: new Date().toISOString().slice(0, 10),
    restockProductSlug: 'robusta-house-blend',
  };
}

export function loadLocalPassport(): CoffeePassportState {
  try {
    const raw = window.localStorage.getItem(LOCAL_PASSPORT_KEY);
    if (!raw) return getDefaultPassportState();
    const parsed = JSON.parse(raw);
    return { ...getDefaultPassportState(), ...(parsed || {}) };
  } catch {
    return getDefaultPassportState();
  }
}

export function saveLocalPassport(state: CoffeePassportState): void {
  try {
    window.localStorage.setItem(LOCAL_PASSPORT_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function loadCloudPassport(): Promise<CoffeePassportState | null> {
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'coffee_passports', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<CoffeePassportState>;
    const merged: CoffeePassportState = {
      ...getDefaultPassportState(),
      ...d,
      stampedRegions: Array.isArray(d.stampedRegions) ? d.stampedRegions.slice(0, 12) : [],
      claimedMilestones: Array.isArray(d.claimedMilestones) ? d.claimedMilestones.slice(0, 6) : [],
      tastingNotes: d.tastingNotes && typeof d.tastingNotes === 'object' ? d.tastingNotes : {},
    };
    saveLocalPassport(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function saveCloudPassport(state: CoffeePassportState): Promise<void> {
  saveLocalPassport(state);
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'coffee_passports', uid);
    const snap = await getDoc(ref);
    const safePayload = {
      uid,
      stampedRegions: Array.from(new Set(state.stampedRegions)).slice(0, 12),
      tastingNotes: state.tastingNotes || {},
      claimedMilestones: Array.from(new Set(state.claimedMilestones)).slice(0, 6),
      birthdayMonth: state.birthdayMonth,
      birthdayDay: state.birthdayDay,
      birthdayVoucherCode: (state.birthdayVoucherCode || '').slice(0, 32),
      restockBagGrams: Math.max(50, Math.min(10000, Math.round(state.restockBagGrams || 500))),
      restockCupsPerDay: Math.max(1, Math.min(20, Math.round(state.restockCupsPerDay || 2))),
      restockMethod: (state.restockMethod || 'phin').slice(0, 24),
      restockStartDate: (state.restockStartDate || new Date().toISOString().slice(0, 10)).slice(0, 16),
      restockProductSlug: (state.restockProductSlug || 'robusta-house-blend').slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...safePayload, createdAt: serverTimestamp() });
    } else {
      const { uid: _u, ...updateFields } = safePayload;
      await updateDoc(ref, updateFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `coffee_passports/${uid}`);
  }
}

// ============================================================================
// 4. UNIFIED 22-GAME SAVE & RESUME PROGRESS HUB (LocalStorage + Firestore)
// ============================================================================

export interface SavedGameProgressEntry {
  current_level: number;
  max_level: number;
  best_score: number;
  plays_count?: number;
  last_played_at?: number;
  state_json?: unknown;
}

export interface UnifiedGameProgressHub {
  lastPlayedGame: string;
  progressByGame: Record<string, SavedGameProgressEntry>;
}

const LOCAL_GAMES_PROGRESS_KEY = 'roar_all_22_games_progress_v2';

export function loadLocalGameProgressHub(): UnifiedGameProgressHub {
  try {
    const raw = window.localStorage.getItem(LOCAL_GAMES_PROGRESS_KEY);
    if (!raw) return { lastPlayedGame: '', progressByGame: {} };
    const parsed = JSON.parse(raw);
    return {
      lastPlayedGame: typeof parsed?.lastPlayedGame === 'string' ? parsed.lastPlayedGame : '',
      progressByGame:
        parsed?.progressByGame && typeof parsed.progressByGame === 'object'
          ? parsed.progressByGame
          : {},
    };
  } catch {
    return { lastPlayedGame: '', progressByGame: {} };
  }
}

export function saveLocalGameProgressHub(hub: UnifiedGameProgressHub): void {
  try {
    window.localStorage.setItem(LOCAL_GAMES_PROGRESS_KEY, JSON.stringify(hub));
  } catch {
    // ignore storage quota
  }
}

export function mergeGameProgressMaps(
  a: Record<string, SavedGameProgressEntry>,
  b: Record<string, SavedGameProgressEntry>
): Record<string, SavedGameProgressEntry> {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  const out: Record<string, SavedGameProgressEntry> = {};
  for (const k of keys) {
    const x = a?.[k];
    const y = b?.[k];
    if (!x && y) {
      out[k] = { ...y };
    } else if (x && !y) {
      out[k] = { ...x };
    } else if (x && y) {
      const latestIsY = (y.last_played_at || 0) >= (x.last_played_at || 0);
      out[k] = {
        current_level: Math.max(
          1,
          latestIsY ? y.current_level || x.current_level || 1 : x.current_level || y.current_level || 1
        ),
        max_level: Math.max(1, x.max_level || 1, y.max_level || 1),
        best_score: Math.max(0, x.best_score || 0, y.best_score || 0),
        plays_count: Math.max(x.plays_count || 0, y.plays_count || 0),
        last_played_at: Math.max(x.last_played_at || 0, y.last_played_at || 0),
        state_json: latestIsY ? y.state_json ?? x.state_json : x.state_json ?? y.state_json,
      };
    }
  }
  return out;
}

export async function loadCloudGameProgressHub(): Promise<UnifiedGameProgressHub | null> {
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'game_progress', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<UnifiedGameProgressHub>;
    const local = loadLocalGameProgressHub();
    const merged: UnifiedGameProgressHub = {
      lastPlayedGame: d.lastPlayedGame || local.lastPlayedGame || '',
      progressByGame: mergeGameProgressMaps(
        local.progressByGame,
        (d.progressByGame as Record<string, SavedGameProgressEntry>) || {}
      ),
    };
    saveLocalGameProgressHub(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function syncCloudGameProgressHub(hub: UnifiedGameProgressHub): Promise<void> {
  saveLocalGameProgressHub(hub);
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'game_progress', uid);
    // Strip overly large nested state_json before writing to Firestore (keep clean compact fields)
    const compactMap: Record<string, SavedGameProgressEntry> = {};
    for (const [k, v] of Object.entries(hub.progressByGame || {}).slice(0, 60)) {
      compactMap[k.slice(0, 32)] = {
        current_level: Math.max(1, Math.floor(Number(v.current_level || 1))),
        max_level: Math.max(1, Math.floor(Number(v.max_level || 1))),
        best_score: Math.max(0, Math.floor(Number(v.best_score || 0))),
        plays_count: Math.max(0, Math.floor(Number(v.plays_count || 0))),
        last_played_at: Math.max(0, Math.floor(Number(v.last_played_at || Date.now()))),
      };
    }
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        lastPlayedGame: (hub.lastPlayedGame || '').slice(0, 40),
        progressByGame: compactMap,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        lastPlayedGame: (hub.lastPlayedGame || '').slice(0, 40),
        progressByGame: compactMap,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `game_progress/${uid}`);
  }
}

// ============================================================================
// 5. ROAR GAME ARMORY & TIỀN ROAR CLOUD SYNC (LocalStorage + Cloud Firestore)
// ============================================================================

export interface CloudArmoryPayload {
  roarCoins: number;
  guestPoints: number;
  pointsSpentLocal: number;
  ownedIds: string[];
  equipped: {
    weapon: string;
    armor: string | null;
    relic: string | null;
  };
  consumables: Record<string, number>;
  armedConsumables: string[];
  redeemedVouchers: string[];
  totalBattlesBoosted: number;
}

export function mergeArmoryCloudState<T extends CloudArmoryPayload>(
  local: T,
  cloud: Partial<CloudArmoryPayload> | null | undefined
): T {
  if (!cloud) return local;
  const ownedSet = new Set<string>([
    'wpn_ebony_cue',
    ...(Array.isArray(local.ownedIds) ? local.ownedIds : []),
    ...(Array.isArray(cloud.ownedIds) ? cloud.ownedIds : []),
  ]);
  const voucherSet = new Set<string>([
    ...(Array.isArray(local.redeemedVouchers) ? local.redeemedVouchers : []),
    ...(Array.isArray(cloud.redeemedVouchers) ? cloud.redeemedVouchers : []),
  ]);
  const mergedConsumables: Record<string, number> = { ...(local.consumables || {}) };
  if (cloud.consumables && typeof cloud.consumables === 'object') {
    for (const [k, v] of Object.entries(cloud.consumables)) {
      const n = Math.max(0, Math.floor(Number(v) || 0));
      mergedConsumables[k] = Math.max(mergedConsumables[k] || 0, n);
    }
  }
  const cloudEq = cloud.equipped;
  return {
    ...local,
    roarCoins: Math.max(
      Math.floor(Number(local.roarCoins || 0)),
      Math.floor(Number(cloud.roarCoins || 0))
    ),
    guestPoints: Math.max(
      Math.floor(Number(local.guestPoints || 0)),
      Math.floor(Number(cloud.guestPoints || 0))
    ),
    pointsSpentLocal: Math.max(
      Math.floor(Number(local.pointsSpentLocal || 0)),
      Math.floor(Number(cloud.pointsSpentLocal || 0))
    ),
    ownedIds: Array.from(ownedSet).slice(0, 40),
    equipped: {
      weapon:
        cloudEq?.weapon && ownedSet.has(cloudEq.weapon)
          ? cloudEq.weapon
          : local.equipped.weapon || 'wpn_ebony_cue',
      armor:
        cloudEq?.armor && ownedSet.has(cloudEq.armor)
          ? cloudEq.armor
          : local.equipped.armor,
      relic:
        cloudEq?.relic && ownedSet.has(cloudEq.relic)
          ? cloudEq.relic
          : local.equipped.relic,
    },
    consumables: mergedConsumables,
    armedConsumables: Array.from(
      new Set([
        ...(Array.isArray(local.armedConsumables) ? local.armedConsumables : []),
        ...(Array.isArray(cloud.armedConsumables) ? cloud.armedConsumables : []),
      ])
    ).slice(0, 10),
    redeemedVouchers: Array.from(voucherSet).slice(0, 50),
    totalBattlesBoosted: Math.max(
      Math.floor(Number(local.totalBattlesBoosted || 0)),
      Math.floor(Number(cloud.totalBattlesBoosted || 0))
    ),
  };
}

export async function loadCloudArmoryState(): Promise<Partial<CloudArmoryPayload> | null> {
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'game_armory', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<CloudArmoryPayload>;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `game_armory/${uid}`);
    return null;
  }
}

export async function syncCloudArmoryState(state: CloudArmoryPayload): Promise<boolean> {
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'game_armory', uid);
    const cleanConsumables: Record<string, number> = {};
    for (const [k, v] of Object.entries(state.consumables || {}).slice(0, 20)) {
      cleanConsumables[k.slice(0, 40)] = Math.max(0, Math.min(9999, Math.floor(Number(v) || 0)));
    }
    const payload = {
      roarCoins: Math.max(0, Math.min(50000000, Math.floor(Number(state.roarCoins) || 0))),
      guestPoints: Math.max(0, Math.min(5000000, Math.floor(Number(state.guestPoints) || 0))),
      pointsSpentLocal: Math.max(0, Math.min(5000000, Math.floor(Number(state.pointsSpentLocal) || 0))),
      ownedIds: Array.from(new Set(['wpn_ebony_cue', ...(state.ownedIds || [])]))
        .map((s) => String(s).slice(0, 48))
        .slice(0, 40),
      equipped: {
        weapon: String(state.equipped?.weapon || 'wpn_ebony_cue').slice(0, 48),
        armor: state.equipped?.armor ? String(state.equipped.armor).slice(0, 48) : null,
        relic: state.equipped?.relic ? String(state.equipped.relic).slice(0, 48) : null,
      },
      consumables: cleanConsumables,
      armedConsumables: (state.armedConsumables || []).map((s) => String(s).slice(0, 48)).slice(0, 10),
      redeemedVouchers: (state.redeemedVouchers || []).map((s) => String(s).slice(0, 48)).slice(0, 50),
      totalBattlesBoosted: Math.max(0, Math.min(1000000, Math.floor(Number(state.totalBattlesBoosted) || 0))),
    };
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `game_armory/${uid}`);
    return false;
  }
}

