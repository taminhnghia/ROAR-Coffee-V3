import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebaseClient';
import type { ErpSuiteState } from '../types/erpTypes';

const SHARD_PREFIX = 'erp_core_';
const MAX_PAYLOAD_BYTES = 750_000;

export interface ErpCloudSyncStatus {
  connected: boolean;
  email: string | null;
  shardId: string | null;
  lastSyncedAt: string | null;
  revision: number;
  error: string | null;
}

let currentRevision = 1;
let lastSyncedAtIso: string | null = null;
let lastSyncError: string | null = null;
let pushTimer: number | null = null;

function sanitizeShardId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 52);
  return `${SHARD_PREFIX}${cleaned || 'default'}`;
}

export function getActiveErpShardId(): string | null {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  return sanitizeShardId(user.uid);
}

export function getErpCloudSyncStatus(): ErpCloudSyncStatus {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  const shardId = getActiveErpShardId();
  return {
    connected: Boolean(shardId),
    email: user?.email || null,
    shardId,
    lastSyncedAt: lastSyncedAtIso,
    revision: currentRevision,
    error: lastSyncError,
  };
}

function buildCompactErpPayload(state: ErpSuiteState): Record<string, unknown> {
  const compact: Record<string, unknown> = {
    stateVersion: state.stateVersion || 2,
    warehouses: (state.warehouses || []).slice(0, 40),
    stockRoutes: (state.stockRoutes || []).slice(0, 40),
    productCatalog: (state.productCatalog || []).slice(0, 180),
    salesOrders: (state.salesOrders || []).slice(0, 80),
    rfqs: (state.rfqs || []).slice(0, 60),
    debtEntries: (state.debtEntries || []).slice(0, 120),
    vatInvoices: (state.vatInvoices || []).slice(0, 80),
    purchaseVatInvoices: (state.purchaseVatInvoices || []).slice(0, 120),
    vatSettlements: (state.vatSettlements || []).slice(0, 36),
    cashVaults: (state.cashVaults || []).slice(0, 20),
    cashTransactions: (state.cashTransactions || []).slice(0, 120),
    stockLots: (state.stockLots || []).slice(0, 150),
    glAccounts: (state.glAccounts || []).slice(0, 60),
    journalEntries: (state.journalEntries || []).slice(0, 100),
    discussChannels: (state.discussChannels || []).slice(0, 30),
    discussMessages: (state.discussMessages || []).slice(-120),
    scheduledActivities: (state.scheduledActivities || []).slice(0, 120),
    masterSetup: (state as unknown as Record<string, unknown>).masterSetup || null,
  };

  let serialized = JSON.stringify(compact);
  if (serialized.length > MAX_PAYLOAD_BYTES) {
    const trimmed = {
      ...compact,
      productCatalog: (state.productCatalog || []).slice(0, 80),
      cashTransactions: (state.cashTransactions || []).slice(0, 60),
      stockLots: (state.stockLots || []).slice(0, 60),
      journalEntries: (state.journalEntries || []).slice(0, 40),
      discussMessages: (state.discussMessages || []).slice(-50),
      scheduledActivities: (state.scheduledActivities || []).slice(0, 60),
    };
    serialized = JSON.stringify(trimmed);
  }

  return {
    schemaVersion: 2,
    snapshotJson: serialized.slice(0, MAX_PAYLOAD_BYTES),
    savedAtIso: new Date().toISOString(),
  };
}

export async function pullErpCloudShard(): Promise<{
  state: Partial<ErpSuiteState> | null;
  revision: number;
  savedAtIso: string | null;
}> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  const shardId = getActiveErpShardId();
  if (!user || !shardId) {
    return { state: null, revision: 0, savedAtIso: null };
  }

  const db = getFirebaseDb();
  const ref = doc(db, 'erp_shards', shardId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { state: null, revision: 0, savedAtIso: null };
    }
    const data = snap.data() as {
      revision?: number;
      payload?: { snapshotJson?: string; savedAtIso?: string };
    };
    const rev = typeof data.revision === 'number' && data.revision >= 1 ? data.revision : 1;
    currentRevision = Math.max(currentRevision, rev);
    const savedAt = data.payload?.savedAtIso || null;
    if (savedAt) lastSyncedAtIso = savedAt;
    lastSyncError = null;

    if (typeof data.payload?.snapshotJson === 'string' && data.payload.snapshotJson.trim()) {
      const parsed = JSON.parse(data.payload.snapshotJson) as Partial<ErpSuiteState>;
      return { state: parsed, revision: rev, savedAtIso: savedAt };
    }
    return { state: null, revision: rev, savedAtIso: savedAt };
  } catch (err) {
    lastSyncError = err instanceof Error ? err.message : 'Không thể đọc dữ liệu cloud ERP.';
    handleFirestoreError(err, OperationType.GET, `erp_shards/${shardId}`);
    return { state: null, revision: 0, savedAtIso: null };
  }
}

export async function pushErpCloudShard(state: ErpSuiteState): Promise<boolean> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  const shardId = getActiveErpShardId();
  if (!user || !shardId) return false;

  const db = getFirebaseDb();
  const ref = doc(db, 'erp_shards', shardId);
  const displayName = (user.displayName || user.email || 'ROAR ERP User').slice(0, 120);
  const payload = buildCompactErpPayload(state);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const prevRev = Number((existing.data() as { revision?: number }).revision || 1);
      const nextRev = Math.min(10_000_000, Math.max(1, prevRev + 1));
      await updateDoc(ref, {
        updatedBy: user.uid,
        updatedByName: displayName,
        revision: nextRev,
        payload,
        updatedAt: serverTimestamp(),
      });
      currentRevision = nextRev;
    } else {
      await setDoc(ref, {
        shardId,
        ownerId: user.uid,
        updatedBy: user.uid,
        updatedByName: displayName,
        revision: 1,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      currentRevision = 1;
    }
    lastSyncedAtIso = String(payload.savedAtIso || new Date().toISOString());
    lastSyncError = null;
    return true;
  } catch (err) {
    lastSyncError = err instanceof Error ? err.message : 'Không thể đồng bộ cloud ERP.';
    handleFirestoreError(err, OperationType.WRITE, `erp_shards/${shardId}`);
    return false;
  }
}

export function scheduleErpCloudPush(state: ErpSuiteState, delayMs = 2500): void {
  if (typeof window === 'undefined') return;
  if (!getActiveErpShardId()) return;
  if (pushTimer !== null) {
    window.clearTimeout(pushTimer);
  }
  pushTimer = window.setTimeout(() => {
    pushTimer = null;
    void pushErpCloudShard(state);
  }, delayMs);
}
