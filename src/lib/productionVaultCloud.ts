import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
  testFirestoreConnection,
} from './firebaseClient';
import { hydrateAdminDataFromFirestore, type AdminCloudHydrationData } from './vercelCloudStore';

export interface ProductionVaultCounts {
  users: number;
  orders: number;
  orderItems: number;
  walletTransactions: number;
  walletTopupRequests: number;
  pendingTopups: number;
  totalWalletBalanceVnd: number;
  pointsLedger: number;
  dailyCheckins: number;
  gameProgressRows: number;
  uniqueGamesTracked: number;
  gamePlays: number;
  gameRewardClaims: number;
  cubeawayProfiles: number;
  sagaProfiles: number;
  promotions: number;
  giftVoucherDispatches: number;
  coffeeSubscriptions: number;
  referrals: number;
  notifications: number;
  b2bInquiries: number;
  newsletterSubscribers: number;
  savedRecipes?: number;
  savedGames?: number;
}

export interface ProductionVaultSummary {
  schemaVersion: number;
  storageMode: 'external_volume' | 'local_workspace';
  exportedAt: string;
  counts: ProductionVaultCounts;
  migrations: Array<{ id: string; version: number; description: string; applied_at: string }>;
}

export interface ProductionVaultDomains {
  users: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
  order_items: Array<Record<string, unknown>>;
  wallet_transactions: Array<Record<string, unknown>>;
  wallet_topup_requests: Array<Record<string, unknown>>;
  points_ledger: Array<Record<string, unknown>>;
  daily_checkins: Array<Record<string, unknown>>;
  user_game_progress: Array<Record<string, unknown>>;
  cubeaway_profiles: Array<Record<string, unknown>>;
  saga_profiles: Array<Record<string, unknown>>;
  game_plays: Array<Record<string, unknown>>;
  game_reward_claims: Array<Record<string, unknown>>;
  promotions: Array<Record<string, unknown>>;
  gift_voucher_dispatches: Array<Record<string, unknown>>;
  coffee_subscriptions: Array<Record<string, unknown>>;
  referrals: Array<Record<string, unknown>>;
  user_notifications: Array<Record<string, unknown>>;
  b2b_inquiries: Array<Record<string, unknown>>;
  newsletter_subscribers: Array<Record<string, unknown>>;
  user_saved_recipes?: Array<Record<string, unknown>>;
  user_game_saves?: Array<Record<string, unknown>>;
}

export interface ProductionVaultPayload {
  format: 'roar_production_vault_v1';
  schemaVersion: number;
  exportedAt: string;
  counts: ProductionVaultCounts;
  domains: ProductionVaultDomains;
}

export interface ProductionVaultMergeStats {
  usersInserted: number;
  usersUpdated: number;
  ordersMerged: number;
  walletTransactionsMerged: number;
  walletTopupRequestsMerged: number;
  pointsEntriesMerged: number;
  gameProgressMerged: number;
  gameClaimsMerged: number;
  promotionsMerged: number;
  otherRecordsMerged: number;
  mergedAt: string;
}

export type VaultDomainKey = 'users' | 'orders' | 'wallet' | 'points' | 'games' | 'loyalty' | 'ops';

export interface VaultShardManifestEntry {
  shardId: string;
  domain: VaultDomainKey;
  chunkIndex: number;
  recordCount: number;
}

export interface ProductionVaultCloudMeta {
  exists: boolean;
  schemaVersion: number;
  exportedAt: string;
  totalShards: number;
  totalRecords: number;
  counts: ProductionVaultCounts | null;
  shards: VaultShardManifestEntry[];
  updatedBy: string;
}

const VAULT_COLLECTION = 'production_vault';
const MAX_RECORDS_PER_SHARD = 100;

/**
 * Recursively sanitizes plain records so every value is valid in Firestore
 * (replaces undefined/NaN/Infinity with null, flattens nested arrays safely).
 */
function sanitizeFirestoreValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    // Cap oversized strings defensively so a single shard stays safely under 1MB
    return value.length > 32000 ? value.slice(0, 32000) : value;
  }
  if (depth >= 4) return String(value);

  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => {
      if (Array.isArray(item)) {
        // Firestore does not allow nested arrays directly inside arrays
        return JSON.stringify(item);
      }
      return sanitizeFirestoreValue(item, depth + 1);
    });
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!k || k.startsWith('__')) continue;
      if (v === undefined) {
        out[k] = null;
      } else {
        out[k] = sanitizeFirestoreValue(v, depth + 1);
      }
    }
    return out;
  }

  return String(value);
}

function sanitizeRecordMap(row: Record<string, unknown>, tableName?: string): Record<string, unknown> {
  const clean = sanitizeFirestoreValue(row, 0) as Record<string, unknown>;
  if (tableName) {
    clean._table = tableName;
  }
  return clean;
}

function sanitizeSummaryMap(counts: ProductionVaultCounts): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(counts)) {
    out[k] = Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : 0;
  }
  return out;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function canSyncProductionVaultToFirestore(): boolean {
  const user = getFirebaseAuth().currentUser;
  return isFirebaseAdminUser(user);
}

/**
 * Normalizes both flat (staticRuntime) and wrapped ({ ok, summary } / { ok, vault })
 * responses from /api/admin/production-vault/* endpoints.
 */
export function unwrapVaultSummary(raw: unknown): ProductionVaultSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const candidate = (obj.summary && typeof obj.summary === 'object' ? obj.summary : obj) as Partial<ProductionVaultSummary>;
  if (!candidate || !candidate.counts || typeof candidate.counts !== 'object') return null;
  return candidate as ProductionVaultSummary;
}

export function unwrapVaultPayload(raw: unknown): ProductionVaultPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const candidate = (obj.vault && typeof obj.vault === 'object' ? obj.vault : obj) as Partial<ProductionVaultPayload>;
  if (!candidate || candidate.format !== 'roar_production_vault_v1' || !candidate.domains) return null;
  return candidate as ProductionVaultPayload;
}

async function writeVaultShard(params: {
  shardId: string;
  domain: 'meta' | VaultDomainKey;
  chunkIndex: number;
  totalChunks: number;
  schemaVersion: number;
  recordCount: number;
  exportedAt: string;
  summary: Record<string, number>;
  records: Array<Record<string, unknown>>;
  uid: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const ref = doc(db, VAULT_COLLECTION, params.shardId);

  let existingCreatedAt: Timestamp | null = null;
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if (existingData?.createdAt) {
        existingCreatedAt = existingData.createdAt as Timestamp;
      }
    }
  } catch {
    existingCreatedAt = null;
  }

  const payload = {
    shardId: params.shardId,
    domain: params.domain,
    chunkIndex: params.chunkIndex,
    totalChunks: Math.max(1, params.totalChunks),
    schemaVersion: params.schemaVersion,
    recordCount: params.recordCount,
    exportedAt: params.exportedAt,
    summary: params.summary,
    records: params.records,
    updatedBy: params.uid,
    createdAt: existingCreatedAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, payload);
}

export async function getProductionVaultCloudMeta(): Promise<ProductionVaultCloudMeta | null> {
  const user = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(user)) return null;

  const online = await testFirestoreConnection();
  if (!online) return null;

  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, VAULT_COLLECTION, 'meta'));
    if (!snap.exists()) {
      return {
        exists: false,
        schemaVersion: 0,
        exportedAt: '',
        totalShards: 0,
        totalRecords: 0,
        counts: null,
        shards: [],
        updatedBy: '',
      };
    }

    const data = snap.data();
    const shards: VaultShardManifestEntry[] = Array.isArray(data.records)
      ? data.records
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            shardId: String(item.shardId || ''),
            domain: String(item.domain || 'ops') as VaultDomainKey,
            chunkIndex: Number(item.chunkIndex || 0),
            recordCount: Number(item.recordCount || 0),
          }))
          .filter((s) => Boolean(s.shardId))
      : [];

    const summaryRaw = (data.summary && typeof data.summary === 'object' ? data.summary : null) as
      | Partial<ProductionVaultCounts>
      | null;

    const counts: ProductionVaultCounts | null = summaryRaw
      ? {
          users: Number(summaryRaw.users || 0),
          orders: Number(summaryRaw.orders || 0),
          orderItems: Number(summaryRaw.orderItems || 0),
          walletTransactions: Number(summaryRaw.walletTransactions || 0),
          walletTopupRequests: Number(summaryRaw.walletTopupRequests || 0),
          pendingTopups: Number(summaryRaw.pendingTopups || 0),
          totalWalletBalanceVnd: Number(summaryRaw.totalWalletBalanceVnd || 0),
          pointsLedger: Number(summaryRaw.pointsLedger || 0),
          dailyCheckins: Number(summaryRaw.dailyCheckins || 0),
          gameProgressRows: Number(summaryRaw.gameProgressRows || 0),
          uniqueGamesTracked: Number(summaryRaw.uniqueGamesTracked || 0),
          gamePlays: Number(summaryRaw.gamePlays || 0),
          gameRewardClaims: Number(summaryRaw.gameRewardClaims || 0),
          cubeawayProfiles: Number(summaryRaw.cubeawayProfiles || 0),
          sagaProfiles: Number(summaryRaw.sagaProfiles || 0),
          promotions: Number(summaryRaw.promotions || 0),
          giftVoucherDispatches: Number(summaryRaw.giftVoucherDispatches || 0),
          coffeeSubscriptions: Number(summaryRaw.coffeeSubscriptions || 0),
          referrals: Number(summaryRaw.referrals || 0),
          notifications: Number(summaryRaw.notifications || 0),
          b2bInquiries: Number(summaryRaw.b2bInquiries || 0),
          newsletterSubscribers: Number(summaryRaw.newsletterSubscribers || 0),
          savedRecipes: Number(summaryRaw.savedRecipes || 0),
          savedGames: Number(summaryRaw.savedGames || 0),
        }
      : null;

    return {
      exists: true,
      schemaVersion: Number(data.schemaVersion || 0),
      exportedAt: String(data.exportedAt || ''),
      totalShards: shards.length,
      totalRecords: Number(data.recordCount || 0),
      counts,
      shards,
      updatedBy: String(data.updatedBy || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${VAULT_COLLECTION}/meta`);
    return null;
  }
}

export async function pushProductionVaultToFirestore(
  vault: ProductionVaultPayload,
  onProgress?: (progressText: string) => void,
  options?: { allowSmallerOverwrite?: boolean }
): Promise<{
  ok: boolean;
  shardCount: number;
  recordCount: number;
  blockedByNewerCloudData?: boolean;
  cloudMeta?: ProductionVaultCloudMeta | null;
  error?: string;
}> {
  const user = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(user) || !user) {
    return {
      ok: false,
      shardCount: 0,
      recordCount: 0,
      error: 'Cần xác thực tài khoản Quản trị viên Google trước khi đồng bộ lên Cloud Vault.',
    };
  }

  const online = await testFirestoreConnection();
  if (!online) {
    return {
      ok: false,
      shardCount: 0,
      recordCount: 0,
      error: 'Không thể kết nối Cloud Firestore. Vui lòng kiểm tra mạng.',
    };
  }

  const d = vault.domains;
  const domainGroups: Array<{ domain: VaultDomainKey; rows: Array<Record<string, unknown>> }> = [
    {
      domain: 'users',
      rows: (d.users || []).map((r) => sanitizeRecordMap(r, 'users')),
    },
    {
      domain: 'orders',
      rows: [
        ...(d.orders || []).map((r) => sanitizeRecordMap(r, 'orders')),
        ...(d.order_items || []).map((r) => sanitizeRecordMap(r, 'order_items')),
      ],
    },
    {
      domain: 'wallet',
      rows: [
        ...(d.wallet_transactions || []).map((r) => sanitizeRecordMap(r, 'wallet_transactions')),
        ...(d.wallet_topup_requests || []).map((r) => sanitizeRecordMap(r, 'wallet_topup_requests')),
      ],
    },
    {
      domain: 'points',
      rows: [
        ...(d.points_ledger || []).map((r) => sanitizeRecordMap(r, 'points_ledger')),
        ...(d.daily_checkins || []).map((r) => sanitizeRecordMap(r, 'daily_checkins')),
      ],
    },
    {
      domain: 'games',
      rows: [
        ...(d.user_game_progress || []).map((r) => sanitizeRecordMap(r, 'user_game_progress')),
        ...(d.user_game_saves || []).map((r) => sanitizeRecordMap(r, 'user_game_saves')),
        ...(d.cubeaway_profiles || []).map((r) => sanitizeRecordMap(r, 'cubeaway_profiles')),
        ...(d.saga_profiles || []).map((r) => sanitizeRecordMap(r, 'saga_profiles')),
        ...(d.game_plays || []).map((r) => sanitizeRecordMap(r, 'game_plays')),
        ...(d.game_reward_claims || []).map((r) => sanitizeRecordMap(r, 'game_reward_claims')),
      ],
    },
    {
      domain: 'loyalty',
      rows: [
        ...(d.promotions || []).map((r) => sanitizeRecordMap(r, 'promotions')),
        ...(d.gift_voucher_dispatches || []).map((r) => sanitizeRecordMap(r, 'gift_voucher_dispatches')),
        ...(d.coffee_subscriptions || []).map((r) => sanitizeRecordMap(r, 'coffee_subscriptions')),
      ],
    },
    {
      domain: 'ops',
      rows: [
        ...(d.referrals || []).map((r) => sanitizeRecordMap(r, 'referrals')),
        ...(d.user_notifications || []).map((r) => sanitizeRecordMap(r, 'user_notifications')),
        ...(d.b2b_inquiries || []).map((r) => sanitizeRecordMap(r, 'b2b_inquiries')),
        ...(d.newsletter_subscribers || []).map((r) => sanitizeRecordMap(r, 'newsletter_subscribers')),
        ...(d.user_saved_recipes || []).map((r) => sanitizeRecordMap(r, 'user_saved_recipes')),
      ],
    },
  ];

  // IRONCLAD ANTI-OVERWRITE GUARD:
  // Never let a freshly deployed instance with fewer records accidentally wipe existing Cloud production data.
  const localTotalRecords = domainGroups.reduce((sum, g) => sum + g.rows.length, 0);
  if (!options?.allowSmallerOverwrite) {
    onProgress?.('Đang kiểm tra an toàn chống ghi đè dữ liệu Cloud cũ...');
    const existingCloud = await getProductionVaultCloudMeta();
    if (existingCloud?.exists && existingCloud.counts) {
      const cc = existingCloud.counts;
      const lc = vault.counts;
      const cloudHasMoreData =
        cc.users > (lc.users || 0) ||
        cc.orders > (lc.orders || 0) ||
        cc.walletTransactions > (lc.walletTransactions || 0) ||
        cc.gameProgressRows > (lc.gameProgressRows || 0) ||
        cc.totalWalletBalanceVnd > (lc.totalWalletBalanceVnd || 0) ||
        existingCloud.totalRecords > localTotalRecords;

      if (cloudHasMoreData) {
        return {
          ok: false,
          shardCount: 0,
          recordCount: 0,
          blockedByNewerCloudData: true,
          cloudMeta: existingCloud,
          error: `Đã tự động chặn ghi đè để bảo vệ data cũ trên Cloud (${cc.users} TV, ${cc.orders} đơn, ${cc.walletTransactions} GD ví, ${existingCloud.totalRecords} bản ghi). Hãy bấm "Khôi phục & Gộp từ Cloud" trước để gộp data cũ về máy chủ mới rồi mới đẩy lên!`,
        };
      }
    }
  }

  const manifestShards: VaultShardManifestEntry[] = [];
  let totalRecords = 0;

  try {
    for (const group of domainGroups) {
      const chunks = chunkArray(group.rows, MAX_RECORDS_PER_SHARD);
      if (chunks.length === 0) continue;

      for (let idx = 0; idx < chunks.length; idx++) {
        const chunk = chunks[idx];
        const shardId = `${group.domain}_${idx}`;
        onProgress?.(`Đang đồng bộ gói ${shardId} (${chunk.length} bản ghi)...`);

        await writeVaultShard({
          shardId,
          domain: group.domain,
          chunkIndex: idx,
          totalChunks: chunks.length,
          schemaVersion: vault.schemaVersion,
          recordCount: chunk.length,
          exportedAt: vault.exportedAt,
          summary: { count: chunk.length },
          records: chunk,
          uid: user.uid,
        });

        manifestShards.push({
          shardId,
          domain: group.domain,
          chunkIndex: idx,
          recordCount: chunk.length,
        });
        totalRecords += chunk.length;
      }
    }

    onProgress?.('Đang chốt mục lục Production Vault trên Cloud...');
    await writeVaultShard({
      shardId: 'meta',
      domain: 'meta',
      chunkIndex: 0,
      totalChunks: Math.max(1, manifestShards.length),
      schemaVersion: vault.schemaVersion,
      recordCount: totalRecords,
      exportedAt: vault.exportedAt,
      summary: sanitizeSummaryMap(vault.counts),
      records: manifestShards.slice(0, 150).map((m) => ({
        shardId: m.shardId,
        domain: m.domain,
        chunkIndex: m.chunkIndex,
        recordCount: m.recordCount,
      })),
      uid: user.uid,
    });

    return {
      ok: true,
      shardCount: manifestShards.length,
      recordCount: totalRecords,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${VAULT_COLLECTION}/meta`);
    return {
      ok: false,
      shardCount: manifestShards.length,
      recordCount: totalRecords,
      error: error instanceof Error ? error.message : 'Đồng bộ Cloud Vault thất bại.',
    };
  }
}

export async function pullProductionVaultFromFirestore(
  onProgress?: (progressText: string) => void
): Promise<{ ok: boolean; payload?: ProductionVaultPayload; error?: string }> {
  const user = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(user)) {
    return {
      ok: false,
      error: 'Cần xác thực tài khoản Quản trị viên Google trước khi tải từ Cloud Vault.',
    };
  }

  const meta = await getProductionVaultCloudMeta();
  if (!meta || !meta.exists) {
    return {
      ok: false,
      error: 'Chưa có bản sao lưu Production nào trên Cloud Vault.',
    };
  }

  const domains: ProductionVaultDomains = {
    users: [],
    orders: [],
    order_items: [],
    wallet_transactions: [],
    wallet_topup_requests: [],
    points_ledger: [],
    daily_checkins: [],
    user_game_progress: [],
    cubeaway_profiles: [],
    saga_profiles: [],
    game_plays: [],
    game_reward_claims: [],
    promotions: [],
    gift_voucher_dispatches: [],
    coffee_subscriptions: [],
    referrals: [],
    user_notifications: [],
    b2b_inquiries: [],
    newsletter_subscribers: [],
    user_saved_recipes: [],
    user_game_saves: [],
  };

  const validTables = new Set<keyof ProductionVaultDomains>(
    Object.keys(domains) as Array<keyof ProductionVaultDomains>
  );

  try {
    const db = getFirebaseDb();
    for (let i = 0; i < meta.shards.length; i++) {
      const shard = meta.shards[i];
      onProgress?.(`Đang tải gói ${shard.shardId} (${i + 1}/${meta.shards.length})...`);
      const snap = await getDoc(doc(db, VAULT_COLLECTION, shard.shardId));
      if (!snap.exists()) continue;

      const data = snap.data();
      const rows = Array.isArray(data.records) ? data.records : [];
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const row = { ...(raw as Record<string, unknown>) };
        const tableKey = String(row._table || (shard.domain === 'users' ? 'users' : '')) as keyof ProductionVaultDomains;
        delete row._table;
        if (validTables.has(tableKey) && Array.isArray(domains[tableKey])) {
          domains[tableKey]!.push(row);
        }
      }
    }

    const fallbackCounts: ProductionVaultCounts = meta.counts || {
      users: domains.users.length,
      orders: domains.orders.length,
      orderItems: domains.order_items.length,
      walletTransactions: domains.wallet_transactions.length,
      walletTopupRequests: domains.wallet_topup_requests.length,
      pendingTopups: 0,
      totalWalletBalanceVnd: 0,
      pointsLedger: domains.points_ledger.length,
      dailyCheckins: domains.daily_checkins.length,
      gameProgressRows: domains.user_game_progress.length,
      uniqueGamesTracked: 0,
      gamePlays: domains.game_plays.length,
      gameRewardClaims: domains.game_reward_claims.length,
      cubeawayProfiles: domains.cubeaway_profiles.length,
      sagaProfiles: domains.saga_profiles.length,
      promotions: domains.promotions.length,
      giftVoucherDispatches: domains.gift_voucher_dispatches.length,
      coffeeSubscriptions: domains.coffee_subscriptions.length,
      referrals: domains.referrals.length,
      notifications: domains.user_notifications.length,
      b2bInquiries: domains.b2b_inquiries.length,
      newsletterSubscribers: domains.newsletter_subscribers.length,
      savedRecipes: domains.user_saved_recipes?.length || 0,
      savedGames: domains.user_game_saves?.length || 0,
    };

    return {
      ok: true,
      payload: {
        format: 'roar_production_vault_v1',
        schemaVersion: meta.schemaVersion || 20261130,
        exportedAt: meta.exportedAt || new Date().toISOString(),
        counts: fallbackCounts,
        domains,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${VAULT_COLLECTION}/shards`);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Tải dữ liệu từ Cloud Vault thất bại.',
    };
  }
}

/* ==================== LIVE FIRESTORE COLLECTIONS -> ADDITIVE VAULT BRIDGE ==================== */

function toSafeIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null) {
    const obj = value as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      try {
        return obj.toDate().toISOString();
      } catch {
        // ignore
      }
    }
    if (typeof obj.seconds === 'number') {
      return new Date(obj.seconds * 1000).toISOString();
    }
  }
  return new Date().toISOString();
}

/**
 * Converts live Firestore collections (cloud_orders, cloud_member_signups, cloud_member_sync,
 * cloud_wallet_topups, cloud_inquiries, cloud_newsletter) synced by the old roarcoffee.vn site
 * into a standard roar_production_vault_v1 payload for non-destructive additive merge.
 */
export function buildVaultPayloadFromLiveCloudCollections(
  hydrated: AdminCloudHydrationData
): ProductionVaultPayload | null {
  const usersByEmail = new Map<string, Record<string, unknown>>();
  const memberSyncByCode = new Map<string, Record<string, unknown>>();
  for (const ms of hydrated.memberSyncs || []) {
    const code = String(ms.memberCode || ms._docId || '').trim().toUpperCase();
    if (code) memberSyncByCode.set(code, ms);
  }

  const userGameProgress: Array<Record<string, unknown>> = [];

  for (const m of hydrated.memberSignups || []) {
    const email = String(m.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) continue;
    const memberCode = String(m.memberCode || '').trim();
    const syncDoc = memberCode ? memberSyncByCode.get(memberCode.toUpperCase()) : undefined;
    const walletVnd = Math.max(0, Math.round(Number(syncDoc?.approvedWalletVnd || 0)));

    usersByEmail.set(email, {
      email,
      password_hash: '',
      full_name: String(m.fullName || email.split('@')[0]),
      phone: String(m.phone || ''),
      role: m.role === 'b2b_partner' ? 'b2b_partner' : 'customer',
      member_code: memberCode || `ROAR-${Date.now().toString(36).toUpperCase()}`,
      tier: String(syncDoc?.tier || m.tier || 'ROAR Member'),
      email_verified: 1,
      company_name: String(m.companyName || ''),
      wallet_balance_vnd: walletVnd,
      created_at: toSafeIso(m.createdAt),
    });

    const gpMap = syncDoc?.gameProgress;
    if (gpMap && typeof gpMap === 'object') {
      for (const [gameKey, rawEntry] of Object.entries(gpMap as Record<string, unknown>)) {
        if (!rawEntry || typeof rawEntry !== 'object') continue;
        const entry = rawEntry as Record<string, unknown>;
        userGameProgress.push({
          _user_email: email,
          game_key: gameKey,
          current_level: Math.max(1, Math.round(Number(entry.current_level || 1))),
          max_level: Math.max(1, Math.round(Number(entry.max_level || entry.current_level || 1))),
          best_score: Math.max(0, Math.round(Number(entry.best_score || 0))),
          play_count: Math.max(0, Math.round(Number(entry.play_count || 1))),
          updated_at: toSafeIso(syncDoc?.updatedAt),
        });
      }
    }
  }

  const orders: Array<Record<string, unknown>> = [];
  const orderItems: Array<Record<string, unknown>> = [];
  for (const o of hydrated.orders || []) {
    const orderNum = String(o.orderNumber || o._docId || '').trim();
    if (!orderNum) continue;
    const email = String(o.customerEmail || '').trim().toLowerCase();
    if (email && email.includes('@') && !usersByEmail.has(email) && email !== 'guest@roarcoffee.vn') {
      usersByEmail.set(email, {
        email,
        password_hash: '',
        full_name: String(o.customerName || email.split('@')[0]),
        phone: String(o.customerPhone || ''),
        role: 'customer',
        member_code: String(o.memberCode || `ROAR-${orderNum.slice(-6)}`),
        tier: 'ROAR Member',
        email_verified: 1,
        wallet_balance_vnd: 0,
        created_at: toSafeIso(o.createdAt),
      });
    }

    const createdAt = toSafeIso(o.createdAt);
    const updatedAt = toSafeIso(o.updatedAt || o.createdAt);
    orders.push({
      order_number: orderNum,
      _user_email: email,
      customer_name: String(o.customerName || 'Khách ROAR'),
      customer_email: email || 'guest@roarcoffee.vn',
      customer_phone: String(o.customerPhone || ''),
      shipping_address: String(o.shippingAddress || ''),
      currency: String(o.currency || 'VND'),
      subtotal: Math.max(0, Math.round(Number(o.subtotalVnd ?? o.totalVnd ?? 0))),
      discount_amount: Math.max(0, Math.round(Number(o.discountVnd ?? 0))),
      shipping_fee: Math.max(0, Math.round(Number(o.shippingFeeVnd ?? 0))),
      total: Math.max(0, Math.round(Number(o.totalVnd ?? 0))),
      voucher_code: String(o.voucherCode || ''),
      payment_method: String(o.paymentMethod || 'vietqr'),
      payment_status: String(o.paymentStatus || 'unpaid'),
      order_status: String(o.orderStatus || 'Pending'),
      tracking_code: String(o.trackingCode || ''),
      notes: String(o.notes || ''),
      created_at: createdAt,
      updated_at: updatedAt,
    });

    if (Array.isArray(o.items)) {
      for (const it of o.items as Array<Record<string, unknown>>) {
        orderItems.push({
          _order_number: orderNum,
          sku: String(it.sku || 'ROAR-ITEM'),
          product_name_vi: String(it.name || it.product_name_vi || 'ROAR Coffee'),
          product_name_en: String(it.name || it.product_name_en || 'ROAR Coffee'),
          variant_label: String(it.variant || it.variant_label || ''),
          quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
          unit_price_vnd: Math.max(0, Math.round(Number(it.unitPriceVnd ?? it.unit_price_vnd ?? 0))),
          line_total_vnd: Math.max(0, Math.round(Number(it.lineTotalVnd ?? it.line_total_vnd ?? 0))),
        });
      }
    }
  }

  const walletTopups: Array<Record<string, unknown>> = [];
  for (const wt of hydrated.walletTopups || []) {
    const refCode = String(wt.refCode || wt._docId || '').trim();
    const email = String(wt.email || '').trim().toLowerCase();
    if (!refCode || !email) continue;
    if (!usersByEmail.has(email) && email.includes('@')) {
      const mCode = String(wt.memberCode || '').trim();
      const syncDoc = mCode ? memberSyncByCode.get(mCode.toUpperCase()) : undefined;
      usersByEmail.set(email, {
        email,
        password_hash: '',
        full_name: String(wt.fullName || email.split('@')[0]),
        phone: '',
        role: 'customer',
        member_code: mCode || `ROAR-${refCode.slice(-6)}`,
        tier: String(syncDoc?.tier || 'ROAR Member'),
        email_verified: 1,
        wallet_balance_vnd: Math.max(0, Math.round(Number(syncDoc?.approvedWalletVnd || 0))),
        created_at: toSafeIso(wt.createdAt),
      });
    }
    walletTopups.push({
      _user_email: email,
      reference_code: refCode,
      amount_vnd: Math.max(0, Math.round(Number(wt.amountVnd || 0))),
      bonus_pct: Math.max(0, Math.round(Number(wt.bonusPct || 0))),
      bonus_vnd: Math.max(0, Math.round(Number(wt.bonusVnd || 0))),
      total_credit_vnd: Math.max(0, Math.round(Number(wt.totalCreditVnd || wt.amountVnd || 0))),
      points_delta: Math.max(0, Math.round(Number(wt.pointsDelta || 0))),
      status: String(wt.status || 'pending'),
      admin_note: String(wt.adminNote || ''),
      created_at: toSafeIso(wt.createdAt),
      updated_at: toSafeIso(wt.updatedAt || wt.createdAt),
    });
  }

  const b2bInquiries: Array<Record<string, unknown>> = (hydrated.inquiries || []).map((inq) => ({
    inquiry_type: String(inq.inquiryType || 'contact'),
    company_name: String(inq.companyName || ''),
    contact_name: String(inq.contactName || 'Khách ROAR'),
    email: String(inq.email || '').trim().toLowerCase(),
    phone: String(inq.phone || '00000000'),
    country: String(inq.country || 'Vietnam'),
    business_type: String(inq.businessType || ''),
    product_sku: String(inq.productSku || ''),
    packaging_option: String(inq.packagingOption || ''),
    estimated_volume: String(inq.estimatedVolume || ''),
    message: String(inq.message || ''),
    status: String(inq.status || 'new'),
    admin_notes: String(inq.adminNotes || ''),
    quoted_price: String(inq.quotedPrice || ''),
    created_at: toSafeIso(inq.createdAt),
  }));

  const newsletterSubscribers: Array<Record<string, unknown>> = (hydrated.newsletter || [])
    .map((ns) => ({
      email: String(ns.email || '').trim().toLowerCase(),
      language: ns.lang === 'en' ? 'en' : 'vi',
      created_at: toSafeIso(ns.createdAt),
    }))
    .filter((ns) => ns.email.includes('@'));

  const users = Array.from(usersByEmail.values());
  const totalRecords =
    users.length +
    orders.length +
    walletTopups.length +
    b2bInquiries.length +
    newsletterSubscribers.length +
    userGameProgress.length;

  if (totalRecords === 0) return null;

  return {
    format: 'roar_production_vault_v1',
    schemaVersion: 20261216,
    exportedAt: new Date().toISOString(),
    counts: {
      users: users.length,
      orders: orders.length,
      orderItems: orderItems.length,
      walletTransactions: 0,
      walletTopupRequests: walletTopups.length,
      pendingTopups: walletTopups.filter((w) => w.status === 'pending').length,
      totalWalletBalanceVnd: users.reduce((s, u) => s + Number(u.wallet_balance_vnd || 0), 0),
      pointsLedger: 0,
      dailyCheckins: 0,
      gameProgressRows: userGameProgress.length,
      uniqueGamesTracked: new Set(userGameProgress.map((g) => String(g.game_key || ''))).size,
      gamePlays: 0,
      gameRewardClaims: 0,
      cubeawayProfiles: 0,
      sagaProfiles: 0,
      promotions: 0,
      giftVoucherDispatches: 0,
      coffeeSubscriptions: 0,
      referrals: 0,
      notifications: 0,
      b2bInquiries: b2bInquiries.length,
      newsletterSubscribers: newsletterSubscribers.length,
      savedRecipes: 0,
      savedGames: 0,
    },
    domains: {
      users,
      orders,
      order_items: orderItems,
      wallet_transactions: [],
      wallet_topup_requests: walletTopups,
      points_ledger: [],
      daily_checkins: [],
      user_game_progress: userGameProgress,
      cubeaway_profiles: [],
      saga_profiles: [],
      game_plays: [],
      game_reward_claims: [],
      promotions: [],
      gift_voucher_dispatches: [],
      coffee_subscriptions: [],
      referrals: [],
      user_notifications: [],
      b2b_inquiries: b2bInquiries,
      newsletter_subscribers: newsletterSubscribers,
      user_saved_recipes: [],
      user_game_saves: [],
    },
  };
}

export interface FullCloudRestoreResult {
  ok: boolean;
  vaultMerged: boolean;
  liveCollectionsMerged: boolean;
  stats: ProductionVaultMergeStats;
  summary: ProductionVaultSummary | null;
  error?: string;
}

/**
 * Unified Zero-Loss Post-Deploy Recovery:
 * Pulls and non-destructively merges BOTH:
 *   1) Full Production Vault shards (production_vault/*)
 *   2) Live Firestore collections (cloud_orders, cloud_member_signups, cloud_member_sync,
 *      cloud_wallet_topups, cloud_inquiries, cloud_newsletter)
 * synced under roarcoffee.vn@gmail.com from the old roarcoffee.vn deployment.
 */
export async function syncAllOldCloudDataIntoLocalServer(
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  onProgress?: (progressText: string) => void
): Promise<FullCloudRestoreResult> {
  const combinedStats: ProductionVaultMergeStats = {
    usersInserted: 0,
    usersUpdated: 0,
    ordersMerged: 0,
    walletTransactionsMerged: 0,
    walletTopupRequestsMerged: 0,
    pointsEntriesMerged: 0,
    gameProgressMerged: 0,
    gameClaimsMerged: 0,
    promotionsMerged: 0,
    otherRecordsMerged: 0,
    mergedAt: new Date().toISOString(),
  };

  let latestSummary: ProductionVaultSummary | null = null;
  let vaultMerged = false;
  let liveCollectionsMerged = false;

  const accumulateStats = (s?: Partial<ProductionVaultMergeStats>) => {
    if (!s) return;
    combinedStats.usersInserted += Number(s.usersInserted || 0);
    combinedStats.usersUpdated += Number(s.usersUpdated || 0);
    combinedStats.ordersMerged += Number(s.ordersMerged || 0);
    combinedStats.walletTransactionsMerged += Number(s.walletTransactionsMerged || 0);
    combinedStats.walletTopupRequestsMerged += Number(s.walletTopupRequestsMerged || 0);
    combinedStats.pointsEntriesMerged += Number(s.pointsEntriesMerged || 0);
    combinedStats.gameProgressMerged += Number(s.gameProgressMerged || 0);
    combinedStats.gameClaimsMerged += Number(s.gameClaimsMerged || 0);
    combinedStats.promotionsMerged += Number(s.promotionsMerged || 0);
    combinedStats.otherRecordsMerged += Number(s.otherRecordsMerged || 0);
    if (s.mergedAt) combinedStats.mergedAt = s.mergedAt;
  };

  const postMerge = async (payload: ProductionVaultPayload) => {
    const res = await apiFetch('/api/admin/production-vault/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Gộp dữ liệu Cloud vào máy chủ thất bại.');
    }
    accumulateStats(data.stats as Partial<ProductionVaultMergeStats>);
    const unwrapped = unwrapVaultSummary(data);
    if (unwrapped) latestSummary = unwrapped;
  };

  try {
    // Source 1: Full Production Vault snapshot on Firestore (production_vault/*)
    onProgress?.('Đang kiểm tra Két Production Vault trên Cloud (roarcoffee.vn@gmail.com)...');
    const vaultPull = await pullProductionVaultFromFirestore(onProgress);
    if (vaultPull.ok && vaultPull.payload) {
      onProgress?.('Đang gộp không ghi đè bản sao lưu Production Vault...');
      await postMerge(vaultPull.payload);
      vaultMerged = true;
    }

    // Source 2: Live Firestore collections (cloud_orders, cloud_member_signups, cloud_wallet_topups, etc.)
    onProgress?.('Đang quét dữ liệu đơn hàng, thành viên, ví & liên hệ trực tuyến trên Cloud...');
    const hydrated = await hydrateAdminDataFromFirestore();
    if (hydrated) {
      const livePayload = buildVaultPayloadFromLiveCloudCollections(hydrated);
      if (livePayload) {
        onProgress?.('Đang gộp dữ liệu trực tuyến từ bản web cũ vào máy chủ mới...');
        await postMerge(livePayload);
        liveCollectionsMerged = true;
      }
    }

    if (!vaultMerged && !liveCollectionsMerged) {
      return {
        ok: false,
        vaultMerged: false,
        liveCollectionsMerged: false,
        stats: combinedStats,
        summary: latestSummary,
        error: 'Chưa tìm thấy dữ liệu sao lưu hoặc giao dịch cũ trên Cloud Firestore của tài khoản hiện tại.',
      };
    }

    return {
      ok: true,
      vaultMerged,
      liveCollectionsMerged,
      stats: combinedStats,
      summary: latestSummary,
    };
  } catch (err) {
    return {
      ok: false,
      vaultMerged,
      liveCollectionsMerged,
      stats: combinedStats,
      summary: latestSummary,
      error: err instanceof Error ? err.message : 'Khôi phục & gộp dữ liệu từ Cloud thất bại.',
    };
  }
}
