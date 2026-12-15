import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

// ============================================================================
// SHARED HELPERS
// ============================================================================

export function getIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getNextSundayCountdown(): { days: number; hours: number; minutes: number } {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun
  const daysUntilSun = day === 0 ? 0 : 7 - day;
  const target = new Date(now);
  target.setDate(now.getDate() + daysUntilSun);
  target.setHours(23, 59, 59, 999);
  const diff = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  return { days, hours, minutes };
}

function makeShortId(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${s.toLowerCase()}`;
}

// ============================================================================
// 1. CHIA LỘC SAU ĐƠN HÀNG · ROAR LUCKY ENVELOPE (5-SLOT SHAREABLE ENVELOPES)
// ============================================================================

export interface LuckyEnvelopeClaim {
  claimerName: string;
  rewardLabelVi: string;
  rewardLabelEn: string;
  voucherCode: string;
  beansBonus: number;
  claimedAt: string;
  slotIndex: number;
}

export interface LuckyEnvelopeRecord {
  envelopeId: string;
  hostUid?: string;
  hostName: string;
  orderCode: string;
  message: string;
  maxSlots: number;
  claims: LuckyEnvelopeClaim[];
  isPublic?: boolean;
}

export interface LuckyRewardPoolItem {
  weight: number;
  labelVi: string;
  labelEn: string;
  voucherCode: string;
  beansBonus: number;
  tier: 'jackpot' | 'gold' | 'classic';
}

export const LUCKY_ENVELOPE_POOL: LuckyRewardPoolItem[] = [
  {
    weight: 10,
    labelVi: 'Lộc Đại Phát · Giảm 50.000đ đơn từ 350K',
    labelEn: 'Jackpot Luck · 50,000đ Off 350K+ Order',
    voucherCode: 'ROARLOC50K',
    beansBonus: 120,
    tier: 'jackpot',
  },
  {
    weight: 22,
    labelVi: 'Lộc Cà Phê · Giảm 25.000đ đơn từ 199K',
    labelEn: 'Coffee Fortune · 25,000đ Off 199K+ Order',
    voucherCode: 'ROARLOC25K',
    beansBonus: 60,
    tier: 'gold',
  },
  {
    weight: 34,
    labelVi: 'Lộc Khởi Sáng · Giảm 10% toàn đơn hàng',
    labelEn: 'Morning Luck · 10% Off Entire Order',
    voucherCode: 'ROARLOC10',
    beansBonus: 45,
    tier: 'classic',
  },
  {
    weight: 34,
    labelVi: 'Lộc Giao Nhanh · Freeship toàn quốc',
    labelEn: 'Express Luck · Free Nationwide Shipping',
    voucherCode: 'ROARLOCSHIP',
    beansBonus: 40,
    tier: 'classic',
  },
];

export function rollLuckyEnvelopeReward(): LuckyRewardPoolItem {
  const total = LUCKY_ENVELOPE_POOL.reduce((s, r) => s + r.weight, 0);
  let r = Math.random() * total;
  for (const item of LUCKY_ENVELOPE_POOL) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return LUCKY_ENVELOPE_POOL[2];
}

const LOCAL_ENVELOPES_KEY = 'roar_lucky_envelopes_v1';
const LOCAL_MY_CLAIMS_KEY = 'roar_lucky_envelope_my_claims_v1';

export const DEMO_LUCKY_ENVELOPE: LuckyEnvelopeRecord = {
  envelopeId: 'roar-loc-demo26',
  hostName: 'ROAR COFFEE Roastery',
  orderCode: 'ROAR-2026-8888',
  message:
    'Chúc hội mình một tuần mới bứt phá năng lượng cùng hương vị cà phê Cao Nguyên! Mở ngay 1 trong 5 bao lì xì bên dưới để nhận mã giảm giá tới 50K & Freeship nhé.',
  maxSlots: 5,
  claims: [
    {
      claimerName: 'Minh Khôi · Q.1',
      rewardLabelVi: 'Lộc Khởi Sáng · Giảm 10% toàn đơn hàng',
      rewardLabelEn: 'Morning Luck · 10% Off Entire Order',
      voucherCode: 'ROARLOC10',
      beansBonus: 45,
      claimedAt: new Date(Date.now() - 1800000).toISOString(),
      slotIndex: 0,
    },
  ],
  isPublic: true,
};

function readLocalEnvelopes(): Record<string, LuckyEnvelopeRecord> {
  try {
    const raw = window.localStorage.getItem(LOCAL_ENVELOPES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalEnvelope(env: LuckyEnvelopeRecord): void {
  try {
    const all = readLocalEnvelopes();
    all[env.envelopeId] = env;
    window.localStorage.setItem(LOCAL_ENVELOPES_KEY, JSON.stringify(all));
  } catch {
    // ignore quota
  }
}

export function getMyLocalEnvelopeClaim(envelopeId: string): LuckyEnvelopeClaim | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_MY_CLAIMS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    return map[envelopeId] || null;
  } catch {
    return null;
  }
}

function saveMyLocalEnvelopeClaim(envelopeId: string, claim: LuckyEnvelopeClaim): void {
  try {
    const raw = window.localStorage.getItem(LOCAL_MY_CLAIMS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[envelopeId] = claim;
    window.localStorage.setItem(LOCAL_MY_CLAIMS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function encodeEnvelopePayload(env: LuckyEnvelopeRecord): string {
  try {
    const compact = {
      id: env.envelopeId,
      h: env.hostName.slice(0, 50),
      o: env.orderCode.slice(0, 32),
      m: env.message.slice(0, 200),
      s: env.maxSlots,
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

export function decodeEnvelopePayload(raw: string): LuckyEnvelopeRecord | null {
  try {
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      envelopeId: String(parsed.id || 'roar-loc-shared').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60),
      hostName: String(parsed.h || 'Bạn ROAR Coffee').slice(0, 60),
      orderCode: String(parsed.o || '').slice(0, 40),
      message: String(parsed.m || DEMO_LUCKY_ENVELOPE.message).slice(0, 240),
      maxSlots: Math.max(2, Math.min(5, Number(parsed.s || 5))),
      claims: [],
      isPublic: true,
    };
  } catch {
    return null;
  }
}

export async function createLuckyEnvelope(input: {
  hostName: string;
  orderCode?: string;
  message: string;
  maxSlots?: number;
}): Promise<{ envelope: LuckyEnvelopeRecord; sharePath: string; syncedToCloud: boolean }> {
  const envelopeId = makeShortId('roar-loc');
  const envelope: LuckyEnvelopeRecord = {
    envelopeId,
    hostName: (input.hostName || 'Thành viên ROAR').trim().slice(0, 60),
    orderCode: (input.orderCode || '').trim().toUpperCase().slice(0, 40),
    message:
      (input.message || '').trim().slice(0, 240) ||
      'Vừa đặt mẻ rang mới tại ROAR COFFEE — gửi hội mình 5 bao lì xì uống cà phê cùng nhau nhé!',
    maxSlots: Math.max(2, Math.min(5, Math.round(input.maxSlots || 5))),
    claims: [],
    isPublic: true,
  };

  writeLocalEnvelope(envelope);
  let syncedToCloud = false;

  try {
    const auth = getFirebaseAuth();
    const uid = auth.currentUser?.uid;
    if (uid) {
      const db = getFirebaseDb();
      await setDoc(doc(db, 'lucky_envelopes', envelopeId), {
        envelopeId,
        hostUid: uid,
        hostName: envelope.hostName,
        orderCode: envelope.orderCode,
        message: envelope.message,
        maxSlots: envelope.maxSlots,
        claims: [],
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedToCloud = true;
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `lucky_envelopes/${envelopeId}`);
    } catch {
      // keep local + URL fallback smooth
    }
  }

  const encoded = encodeEnvelopePayload(envelope);
  const sharePath = encoded
    ? `/lucky-envelope/${encodeURIComponent(envelopeId)}?e=${encodeURIComponent(encoded)}`
    : `/lucky-envelope/${encodeURIComponent(envelopeId)}`;

  return { envelope, sharePath, syncedToCloud };
}

export async function loadLuckyEnvelope(
  envelopeId: string,
  encodedParam?: string | null
): Promise<LuckyEnvelopeRecord | null> {
  const cleanId = (envelopeId || '').trim();
  if (!cleanId || cleanId === DEMO_LUCKY_ENVELOPE.envelopeId) {
    const local = readLocalEnvelopes()[DEMO_LUCKY_ENVELOPE.envelopeId];
    return local || { ...DEMO_LUCKY_ENVELOPE };
  }

  if (/^[a-zA-Z0-9_-]{6,64}$/.test(cleanId)) {
    try {
      const db = getFirebaseDb();
      const snap = await getDoc(doc(db, 'lucky_envelopes', cleanId));
      if (snap.exists()) {
        const d = snap.data() as LuckyEnvelopeRecord;
        writeLocalEnvelope(d);
        return d;
      }
    } catch {
      // fall through
    }
  }

  const local = readLocalEnvelopes()[cleanId];
  if (local) return local;

  if (encodedParam) {
    const decoded = decodeEnvelopePayload(encodedParam);
    if (decoded) {
      writeLocalEnvelope(decoded);
      return decoded;
    }
  }
  return null;
}

export async function claimLuckyEnvelopeSlot(
  envelope: LuckyEnvelopeRecord,
  claimerName: string,
  slotIndex: number
): Promise<{ updated: LuckyEnvelopeRecord; claim: LuckyEnvelopeClaim }> {
  const existing = getMyLocalEnvelopeClaim(envelope.envelopeId);
  if (existing) return { updated: envelope, claim: existing };

  const rolled = rollLuckyEnvelopeReward();
  const claim: LuckyEnvelopeClaim = {
    claimerName: (claimerName || 'Bạn Yêu Cà Phê').trim().slice(0, 40),
    rewardLabelVi: rolled.labelVi,
    rewardLabelEn: rolled.labelEn,
    voucherCode: rolled.voucherCode,
    beansBonus: rolled.beansBonus,
    claimedAt: new Date().toISOString(),
    slotIndex,
  };

  const nextClaims = [...(envelope.claims || []), claim].slice(0, envelope.maxSlots);
  const updated: LuckyEnvelopeRecord = { ...envelope, claims: nextClaims };
  writeLocalEnvelope(updated);
  saveMyLocalEnvelopeClaim(envelope.envelopeId, claim);

  if (
    /^[a-zA-Z0-9_-]{6,64}$/.test(envelope.envelopeId) &&
    envelope.envelopeId !== DEMO_LUCKY_ENVELOPE.envelopeId
  ) {
    try {
      const db = getFirebaseDb();
      const ref = doc(db, 'lucky_envelopes', envelope.envelopeId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const serverEnv = snap.data() as LuckyEnvelopeRecord;
        if ((serverEnv.claims?.length || 0) < serverEnv.maxSlots) {
          await updateDoc(ref, {
            claims: [...(serverEnv.claims || []), claim].slice(0, serverEnv.maxSlots),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // non-fatal fallback to local
    }
  }

  return { updated, claim };
}

// ============================================================================
// 2. CUỘC THI & BÌNH CHỌN CÔNG THỨC PHA CHẾ TUẦN (WEEKLY BREW RECIPE CONTEST)
// ============================================================================

export type RecipeCategory = 'phin' | 'coldbrew' | 'salt' | 'espresso' | 'creative';

export interface BrewRecipeEntry {
  entryId: string;
  authorId?: string;
  authorName: string;
  title: string;
  category: RecipeCategory;
  productSlug: string;
  ratio: string;
  ingredients: string;
  steps: string;
  weekKey: string;
  votesCount: number;
  isPublic?: boolean;
  isSeeded?: boolean;
}

const LOCAL_RECIPES_KEY = 'roar_weekly_recipes_v1';
const LOCAL_VOTED_RECIPES_KEY = 'roar_weekly_recipes_voted_v1';

export function getSeededRecipes(weekKey = getIsoWeekKey()): BrewRecipeEntry[] {
  return [
    {
      entryId: 'seed-phin-muoi-hue',
      authorName: 'Barista Gia Huy · Đà Nẵng',
      title: 'Phin Kem Muối Mây Béo Chuẩn Cố Đô',
      category: 'salt',
      productSlug: 'robusta-house-blend',
      ratio: '25g bột · 85ml nước 92°C',
      ingredients: '25g ROAR Robusta House Blend, 25ml sữa đặc, 35ml kem béo thực vật, 1.5g muối hồng Himalaya, đá viên già.',
      steps: '1. Ủ bloom 25ml nước sôi 30 giây để bột nở đều.\n2. Châm tiếp 60ml nước, lấy 45ml cốt đậm.\n3. Đánh bông kem béo + muối hồng 40 giây tới độ sánh mịn rồi rót lên trên lớp cà phê sữa đá.',
      weekKey,
      votesCount: 84,
      isPublic: true,
      isSeeded: true,
    },
    {
      entryId: 'seed-coldbrew-cam-que',
      authorName: 'Lan Anh · Hà Nội',
      title: 'Cold Brew Arabica Cam Vàng & Quế Thanh',
      category: 'coldbrew',
      productSlug: 'arabica-selection',
      ratio: '1:10 · Ủ lạnh 16 giờ',
      ingredients: '50g ROAR Arabica Cầu Đất xay thô, 500ml nước lọc mát, 2 lát cam vàng Mỹ, 1 thanh quế nhỏ, 10ml mật ong hoa cà phê.',
      steps: '1. Ngâm bột cà phê xay thô với nước mát trong bình kín 16 giờ ở ngăn mát 4°C.\n2. Lọc qua giấy V60 để nước trong trẻo.\n3. Lắc nhẹ với mật ong, thêm đá viên lớn, trang trí cam vàng và thanh quế.',
      weekKey,
      votesCount: 71,
      isPublic: true,
      isSeeded: true,
    },
    {
      entryId: 'seed-bac-xiu-3-tang',
      authorName: 'Quốc Bảo · TP.HCM',
      title: 'Bạc Xỉu 3 Tầng Hậu Vị Socola Đen',
      category: 'phin',
      productSlug: 'signature-reserve',
      ratio: '22g bột · 70ml nước 93°C',
      ingredients: '22g ROAR Signature Reserve, 25ml sữa đặc, 80ml sữa tươi không đường thanh trùng, 10ml cốt dừa béo.',
      steps: '1. Rót sữa đặc xuống đáy ly, thêm đầy đá viên.\n2. Rót từ từ hỗn hợp sữa tươi + cốt dừa để phân tầng trắng đẹp.\n3. Đánh tạo bọt nhẹ 35ml cốt Phin nóng rồi rót chậm trên cùng.',
      weekKey,
      votesCount: 59,
      isPublic: true,
      isSeeded: true,
    },
    {
      entryId: 'seed-espresso-tonic',
      authorName: 'Thảo Vy · Đà Lạt',
      title: 'Espresso Tonic Chanh Dây Cao Nguyên',
      category: 'espresso',
      productSlug: 'roar-espresso-gold',
      ratio: '18g in · 36g out (28s)',
      ingredients: 'Double shot ROAR Espresso Gold, 120ml Tonic ướp lạnh, 15ml syrup chanh dây tươi, nhánh hương thảo.',
      steps: '1. Rót syrup chanh dây + đá viên trong suốt vào ly cao.\n2. Rót Tonic nhẹ tay dọc thành ly để giữ gas sủi bọt.\n3. Chiết xuất Espresso Gold lớp crema dày, rót nhẹ lên mặt đá để tạo 2 tầng tương phản.',
      weekKey,
      votesCount: 47,
      isPublic: true,
      isSeeded: true,
    },
  ];
}

function readLocalRecipes(): BrewRecipeEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_RECIPES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalRecipes(list: BrewRecipeEntry[]): void {
  try {
    window.localStorage.setItem(LOCAL_RECIPES_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore
  }
}

export function getVotedRecipeIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_VOTED_RECIPES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function markRecipeVotedLocal(entryId: string): string[] {
  const curr = new Set(getVotedRecipeIds());
  curr.add(entryId);
  const arr = Array.from(curr);
  try {
    window.localStorage.setItem(LOCAL_VOTED_RECIPES_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
  return arr;
}

export async function loadWeeklyRecipes(): Promise<BrewRecipeEntry[]> {
  const weekKey = getIsoWeekKey();
  const seeded = getSeededRecipes(weekKey);
  const local = readLocalRecipes();
  let cloud: BrewRecipeEntry[] = [];

  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, 'recipe_entries'),
      where('isPublic', '==', true),
      limit(60)
    );
    const snap = await getDocs(q);
    cloud = snap.docs.map((d) => d.data() as BrewRecipeEntry);
  } catch {
    // fallback to seeded + local seamlessly
  }

  const byId = new Map<string, BrewRecipeEntry>();
  for (const r of seeded) byId.set(r.entryId, r);
  for (const r of local) {
    const prev = byId.get(r.entryId);
    byId.set(r.entryId, prev ? { ...prev, votesCount: Math.max(prev.votesCount, r.votesCount) } : r);
  }
  for (const r of cloud) {
    const prev = byId.get(r.entryId);
    byId.set(r.entryId, prev ? { ...r, votesCount: Math.max(prev.votesCount, r.votesCount) } : r);
  }

  return Array.from(byId.values()).sort((a, b) => b.votesCount - a.votesCount);
}

export async function submitWeeklyRecipe(input: {
  authorName: string;
  title: string;
  category: RecipeCategory;
  productSlug: string;
  ratio: string;
  ingredients: string;
  steps: string;
}): Promise<{ entry: BrewRecipeEntry; syncedToCloud: boolean }> {
  const weekKey = getIsoWeekKey();
  const entryId = makeShortId('recipe');
  const entry: BrewRecipeEntry = {
    entryId,
    authorName: (input.authorName || 'Barista ROAR').trim().slice(0, 40),
    title: input.title.trim().slice(0, 80),
    category: input.category,
    productSlug: input.productSlug.trim().slice(0, 80) || 'robusta-house-blend',
    ratio: input.ratio.trim().slice(0, 40) || '25g · 85ml',
    ingredients: input.ingredients.trim().slice(0, 300),
    steps: input.steps.trim().slice(0, 600),
    weekKey,
    votesCount: 1,
    isPublic: true,
  };

  const local = [entry, ...readLocalRecipes()];
  saveLocalRecipes(local);
  markRecipeVotedLocal(entryId);

  let syncedToCloud = false;
  try {
    const auth = getFirebaseAuth();
    const uid = auth.currentUser?.uid;
    if (uid) {
      const db = getFirebaseDb();
      await setDoc(doc(db, 'recipe_entries', entryId), {
        ...entry,
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedToCloud = true;
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `recipe_entries/${entryId}`);
    } catch {
      // local already saved
    }
  }

  return { entry, syncedToCloud };
}

export async function voteForRecipe(entry: BrewRecipeEntry): Promise<number> {
  const voted = getVotedRecipeIds();
  if (voted.includes(entry.entryId)) return entry.votesCount;
  markRecipeVotedLocal(entry.entryId);
  const nextCount = entry.votesCount + 1;

  // Persist local override so vote survives reload even for seeded items
  const local = readLocalRecipes();
  const idx = local.findIndex((r) => r.entryId === entry.entryId);
  if (idx >= 0) {
    local[idx] = { ...local[idx], votesCount: nextCount };
  } else {
    local.unshift({ ...entry, votesCount: nextCount });
  }
  saveLocalRecipes(local);

  if (!entry.isSeeded && /^[a-zA-Z0-9_-]{6,64}$/.test(entry.entryId)) {
    try {
      const db = getFirebaseDb();
      const ref = doc(db, 'recipe_entries', entry.entryId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const curr = Number((snap.data() as BrewRecipeEntry).votesCount || 0);
        await updateDoc(ref, {
          votesCount: Math.min(100000, curr + 1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // non-fatal
    }
  }
  return nextCount;
}

// ============================================================================
// 3. BẢN ĐỒ "NGƯỜI UỐNG ROAR KHẮP VIỆT NAM" (VIETNAM COFFEE CHECK-IN MAP)
// ============================================================================

export interface VietnamCityPin {
  id: string;
  nameVi: string;
  nameEn: string;
  region: 'north' | 'central' | 'highlands' | 'south';
  latitude: number;
  longitude: number;
  x: number; // legacy SVG fallback
  y: number; // legacy SVG fallback
  baseCount: number;
  signatureDrink: string;
}

export const VIETNAM_COFFEE_CITIES: VietnamCityPin[] = [
  { id: 'hanoi', nameVi: 'Hà Nội', nameEn: 'Hanoi', region: 'north', latitude: 21.0285, longitude: 105.8542, x: 146, y: 112, baseCount: 342, signatureDrink: 'Cà Phê Trứng & Phin Sữa Nóng' },
  { id: 'haiphong', nameVi: 'Hải Phòng', nameEn: 'Hai Phong', region: 'north', latitude: 20.8449, longitude: 106.6881, x: 178, y: 126, baseCount: 128, signatureDrink: 'Cốt Dừa Cà Phê Đậm' },
  { id: 'hue', nameVi: 'Huế', nameEn: 'Hue', region: 'central', latitude: 16.4637, longitude: 107.5909, x: 175, y: 274, baseCount: 186, signatureDrink: 'Cà Phê Muối Kem Béo' },
  { id: 'danang', nameVi: 'Đà Nẵng', nameEn: 'Da Nang', region: 'central', latitude: 16.0544, longitude: 108.2022, x: 196, y: 300, baseCount: 264, signatureDrink: 'Phin Đá Robusta Đậm Vị' },
  { id: 'quynhon', nameVi: 'Quy Nhơn', nameEn: 'Quy Nhon', region: 'central', latitude: 13.7830, longitude: 109.2197, x: 222, y: 374, baseCount: 94, signatureDrink: 'Đen Đá Sáng Biển' },
  { id: 'bmt', nameVi: 'Buôn Ma Thuột', nameEn: 'Buon Ma Thuot', region: 'highlands', latitude: 12.6667, longitude: 108.0378, x: 196, y: 422, baseCount: 418, signatureDrink: 'Robusta Honey Cư M\'gar Nguyên Bản' },
  { id: 'dalat', nameVi: 'Đà Lạt', nameEn: 'Da Lat', region: 'highlands', latitude: 11.9404, longitude: 108.4583, x: 204, y: 468, baseCount: 289, signatureDrink: 'Arabica Cầu Đất Pour Over' },
  { id: 'nhatrang', nameVi: 'Nha Trang', nameEn: 'Nha Trang', region: 'central', latitude: 12.2388, longitude: 109.1967, x: 234, y: 446, baseCount: 132, signatureDrink: 'Cold Brew Cam Vàng' },
  { id: 'hcm', nameVi: 'TP. Hồ Chí Minh', nameEn: 'Ho Chi Minh City', region: 'south', latitude: 10.7769, longitude: 106.7009, x: 162, y: 516, baseCount: 526, signatureDrink: 'Bạc Xỉu & Phin Sữa Đá Sài Gòn' },
  { id: 'vungtau', nameVi: 'Vũng Tàu', nameEn: 'Vung Tau', region: 'south', latitude: 10.3460, longitude: 107.0843, x: 184, y: 534, baseCount: 112, signatureDrink: 'Espresso Đá Lạnh' },
  { id: 'cantho', nameVi: 'Cần Thơ', nameEn: 'Can Tho', region: 'south', latitude: 10.0452, longitude: 105.7469, x: 132, y: 556, baseCount: 145, signatureDrink: 'Phin Sữa Đá Hậu Ngọt' },
  { id: 'phuquoc', nameVi: 'Phú Quốc', nameEn: 'Phu Quoc', region: 'south', latitude: 10.2899, longitude: 103.9840, x: 82, y: 558, baseCount: 79, signatureDrink: 'Cold Brew Hoàng Hôn' },
];

export interface VietnamCheckinEntry {
  checkinId: string;
  uid?: string;
  displayName: string;
  cityId: string;
  cityName: string;
  drinkName: string;
  note: string;
  createdAtMs: number;
}

const LOCAL_CHECKINS_KEY = 'roar_vietnam_checkins_v1';

const SEEDED_CHECKINS: VietnamCheckinEntry[] = [
  {
    checkinId: 'seed-chk-1',
    displayName: 'Hoàng Nam',
    cityId: 'hcm',
    cityName: 'TP. Hồ Chí Minh',
    drinkName: 'Phin Sữa Đá Robusta Cư M\'gar',
    note: 'Mở đầu ngày mới ở Quận 1 với ly phin đậm không tưởng!',
    createdAtMs: Date.now() - 420000,
  },
  {
    checkinId: 'seed-chk-2',
    displayName: 'Khánh Linh',
    cityId: 'hanoi',
    cityName: 'Hà Nội',
    drinkName: 'Arabica Cầu Đất Pour Over',
    note: 'Trời se lạnh nhấp ngụm Arabica hương hoa thanh lắm luôn.',
    createdAtMs: Date.now() - 1250000,
  },
  {
    checkinId: 'seed-chk-3',
    displayName: 'Anh Tuấn',
    cityId: 'bmt',
    cityName: 'Buôn Ma Thuột',
    drinkName: 'Signature Reserve Rang Mộc',
    note: 'Uống cà phê ngay thủ phủ đất đỏ bazan — chuẩn vị!',
    createdAtMs: Date.now() - 2600000,
  },
  {
    checkinId: 'seed-chk-4',
    displayName: 'Ngọc Hân',
    cityId: 'danang',
    cityName: 'Đà Nẵng',
    drinkName: 'Cà Phê Muối Kem Béo',
    note: 'Pha nhanh trước giờ họp team, thơm nức cả phòng.',
    createdAtMs: Date.now() - 3900000,
  },
  {
    checkinId: 'seed-chk-5',
    displayName: 'Minh Triết',
    cityId: 'dalat',
    cityName: 'Đà Lạt',
    drinkName: 'ROAR Espresso Gold',
    note: 'Sương sớm Đà Lạt + Double Shot ấm người tuyệt vời.',
    createdAtMs: Date.now() - 5100000,
  },
];

function readLocalCheckins(): VietnamCheckinEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CHECKINS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalCheckins(list: VietnamCheckinEntry[]): void {
  try {
    window.localStorage.setItem(LOCAL_CHECKINS_KEY, JSON.stringify(list.slice(0, 80)));
  } catch {
    // ignore
  }
}

export async function loadVietnamCheckins(): Promise<VietnamCheckinEntry[]> {
  const local = readLocalCheckins();
  let cloud: VietnamCheckinEntry[] = [];
  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, 'vietnam_checkins'),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    cloud = snap.docs.map((d) => {
      const data = d.data() as any;
      const ms = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
      return {
        checkinId: data.checkinId || d.id,
        uid: data.uid,
        displayName: data.displayName || 'ROAR Member',
        cityId: data.cityId || 'hcm',
        cityName: data.cityName || 'TP. Hồ Chí Minh',
        drinkName: data.drinkName || 'Phin Sữa Đá ROAR',
        note: data.note || '',
        createdAtMs: ms,
      };
    });
  } catch {
    // gracefully merge local + seeded
  }

  const map = new Map<string, VietnamCheckinEntry>();
  for (const c of SEEDED_CHECKINS) map.set(c.checkinId, c);
  for (const c of local) map.set(c.checkinId, c);
  for (const c of cloud) map.set(c.checkinId, c);
  return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function submitVietnamCheckin(input: {
  displayName: string;
  cityId: string;
  cityName: string;
  drinkName: string;
  note: string;
}): Promise<{ entry: VietnamCheckinEntry; syncedToCloud: boolean }> {
  const checkinId = makeShortId('vnchk');
  const entry: VietnamCheckinEntry = {
    checkinId,
    displayName: (input.displayName || 'Người Yêu ROAR').trim().slice(0, 40),
    cityId: input.cityId.slice(0, 32),
    cityName: input.cityName.slice(0, 40),
    drinkName: input.drinkName.trim().slice(0, 60) || 'ROAR Phin Sữa Đá',
    note: input.note.trim().slice(0, 180),
    createdAtMs: Date.now(),
  };

  saveLocalCheckins([entry, ...readLocalCheckins()]);

  let syncedToCloud = false;
  try {
    const auth = getFirebaseAuth();
    const uid = auth.currentUser?.uid;
    if (uid) {
      const db = getFirebaseDb();
      await setDoc(doc(db, 'vietnam_checkins', checkinId), {
        checkinId,
        uid,
        displayName: entry.displayName,
        cityId: entry.cityId,
        cityName: entry.cityName,
        drinkName: entry.drinkName,
        note: entry.note,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
      syncedToCloud = true;
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `vietnam_checkins/${checkinId}`);
    } catch {
      // local persisted
    }
  }

  return { entry, syncedToCloud };
}

// ============================================================================
// 4. BỘ SƯU TẬP HUY HIỆU & KHUNG AVATAR 7 LINH VẬT (7-MASCOT BADGE VAULT)
// ============================================================================

export type MascotFrameId = 'none' | 'tiger' | 'lion' | 'fox' | 'eagle' | 'wolf' | 'owl' | 'panther' | 'dragon';

export interface UserBadgeVaultState {
  equippedFrame: MascotFrameId;
  unlockedBadges: string[];
  customTitle: string;
}

const LOCAL_BADGE_VAULT_KEY = 'roar_mascot_badge_vault_v1';

export function loadLocalBadgeVault(): UserBadgeVaultState {
  try {
    const raw = window.localStorage.getItem(LOCAL_BADGE_VAULT_KEY);
    if (!raw) return { equippedFrame: 'lion', unlockedBadges: ['lion'], customTitle: '' };
    const parsed = JSON.parse(raw);
    return {
      equippedFrame: parsed?.equippedFrame || 'lion',
      unlockedBadges: Array.isArray(parsed?.unlockedBadges) ? parsed.unlockedBadges : ['lion'],
      customTitle: typeof parsed?.customTitle === 'string' ? parsed.customTitle : '',
    };
  } catch {
    return { equippedFrame: 'lion', unlockedBadges: ['lion'], customTitle: '' };
  }
}

export function saveLocalBadgeVault(state: UserBadgeVaultState): void {
  try {
    window.localStorage.setItem(LOCAL_BADGE_VAULT_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function loadCloudBadgeVault(): Promise<UserBadgeVaultState | null> {
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'user_badges', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<UserBadgeVaultState>;
    const local = loadLocalBadgeVault();
    const merged: UserBadgeVaultState = {
      equippedFrame: (d.equippedFrame as MascotFrameId) || local.equippedFrame || 'lion',
      unlockedBadges: Array.from(new Set([...(local.unlockedBadges || []), ...(d.unlockedBadges || [])])).slice(0, 12),
      customTitle: d.customTitle || local.customTitle || '',
    };
    saveLocalBadgeVault(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function saveCloudBadgeVault(state: UserBadgeVaultState): Promise<void> {
  const clean: UserBadgeVaultState = {
    equippedFrame: state.equippedFrame,
    unlockedBadges: Array.from(new Set(state.unlockedBadges)).slice(0, 12),
    customTitle: (state.customTitle || '').slice(0, 40),
  };
  saveLocalBadgeVault(clean);
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'user_badges', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        equippedFrame: clean.equippedFrame,
        unlockedBadges: clean.unlockedBadges,
        customTitle: clean.customTitle,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        equippedFrame: clean.equippedFrame,
        unlockedBadges: clean.unlockedBadges,
        customTitle: clean.customTitle,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `user_badges/${uid}`);
    } catch {
      // local persisted
    }
  }
}
