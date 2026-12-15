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
  onProgress?: (progressText: string) => void
): Promise<{ ok: boolean; shardCount: number; recordCount: number; error?: string }> {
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
      ],
    },
  ];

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
        if (validTables.has(tableKey)) {
          domains[tableKey].push(row);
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
