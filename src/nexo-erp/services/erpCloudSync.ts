import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { ErpSuiteState } from '../types/erpTypes';

const ERP_SHARDS_COLLECTION = 'erp_shards';

type ShardName =
  | 'core_ops'
  | 'supply_chain'
  | 'cash_treasury'
  | 'chain_retail'
  | 'chain_finance'
  | 'store_omni'
  | 'dms_gov'
  | 'proc_sales_pro'
  | 'wms_acct_pro'
  | 'governance'
  | 'industry'
  | 'collab'
  | 'catalog_master'
  | 'inventory_lots';

const SHARD_KEYS: Record<ShardName, Array<keyof ErpSuiteState>> = {
  core_ops: ['boms', 'manufacturingOrders', 'qcChecks', 'glAccounts', 'journalEntries', 'rfqs'],
  supply_chain: [
    'warehouses',
    'stockRoutes',
    'stockMoves',
    'warehouseTransfers',
    'salesOrders',
    'debtEntries',
    'fnbRecipes',
    'deliveryTrips',
  ],
  cash_treasury: [
    'cashVaults',
    'cashTransactions',
    'cashShifts',
    'storeRemittances',
    'adminCodRemittances',
    'debtReminders',
    'branchCashAudits',
  ],
  chain_retail: [
    'kdsTickets',
    'branchTransfers',
    'wastageRecords',
    'loyaltyMembers',
    'giftVouchers',
    'promoRules',
    'retailReceipts',
  ],
  chain_finance: [
    'reorderRules',
    'fixedAssets',
    'bankReconciliations',
    'automationRules',
  ],
  store_omni: [
    'stocktakes',
    'sopChecklists',
    'deliveryOrders',
    'vatInvoices',
    'purchaseVatInvoices',
    'vatSettlements',
    'accountingPeriods',
  ],
  dms_gov: [
    'dmsRoutes',
    'franchiseContracts',
    'branchScopes',
  ],
  proc_sales_pro: [
    'purchaseRequisitions',
    'vendorPricelists',
    'purchaseReturns',
    'landedCosts',
    'salesQuotations',
    'salesPricelists',
    'salesReturns',
    'salesCommissionRules',
    'channelPriceConfigs',
    'orderTemplates',
    'orderDeposits',
    'costAllocationPools',
    'marginTargetRules',
  ],
  wms_acct_pro: [
    'warehouseBins',
    'uomConversions',
    'stockReservations',
    'wavePicks',
    'paymentRuns',
    'prepaidExpenses',
    'employeeAdvances',
    'periodClosings',
  ],
  governance: [
    'approvals',
    'approvalWorkflows',
    'esignDocs',
    'maintenanceEquipment',
    'maintenanceRequests',
    'shiftPlans',
    'referrals',
    'activityLogs',
    'recordNotes',
    'scheduledActivities',
    'rebatePrograms',
    'guardrailRules',
    'lotRecalls',
    'budgetControlPlans',
    'auditDiffLogs',
    'rolePermissions',
  ],
  industry: [
    'leaveRequests',
    'employeeContracts',
    'employeeProfiles',
    'candidates',
    'appraisals',
    'restaurantTables',
    'rentals',
    'fleetVehicles',
    'fleetLogs',
    'timesheets',
    'budgets',
  ],
  collab: [
    'discussChannels',
    'discussMessages',
    'knowledgeArticles',
    'lmsCourses',
    'events',
    'surveys',
    'workspaceDocs',
    'spreadsheets',
    'esgMetrics',
    'studioApps',
  ],
  catalog_master: ['productCatalog'],
  inventory_lots: ['stockLots'],
};

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'uid';
}

/**
 * Strips undefined values, large base64 data URLs, and encodes nested arrays
 * (which Firestore strictly forbids, e.g. `spreadsheets[].rows: string[][]`)
 * as plain map wrappers `{ __nexoNestedArray: true, items: [...] }` so every
 * shard stays strictly Firestore-valid and compact.
 */
function sanitizeForFirestore(value: unknown, depth = 0, insideArray = false): unknown {
  if (depth > 8 || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) {
      return '';
    }
    return value.slice(0, 4000);
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    const items = value.slice(0, 600).map((item) => sanitizeForFirestore(item, depth + 1, true));
    if (insideArray) {
      return { __nexoNestedArray: true, items };
    }
    return items;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (k === 'signatureDataUrl' && typeof v === 'string' && v.length > 512) {
        continue;
      }
      out[k] = sanitizeForFirestore(v, depth + 1, false);
    }
    return out;
  }
  return null;
}

/**
 * Restores `{ __nexoNestedArray: true, items: [...] }` wrappers back to native JS arrays
 * when hydrating ERP shards from Firestore.
 */
function restoreFromFirestore(value: unknown, depth = 0): unknown {
  if (depth > 10 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => restoreFromFirestore(item, depth + 1));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (record.__nexoNestedArray === true && Array.isArray(record.items)) {
      return record.items.map((item) => restoreFromFirestore(item, depth + 1));
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      out[k] = restoreFromFirestore(v, depth + 1);
    }
    return out;
  }
  return value;
}

function getShardDocId(uid: string, shard: ShardName): string {
  const safeOwner = sanitizeId(uid).slice(0, 36);
  return `${shard}_${safeOwner}`;
}

let cloudSyncUnavailable = false;

function isPermissionDeniedError(err: unknown): boolean {
  const code = String((err as { code?: string } | null)?.code || '').toLowerCase();
  const msg = String((err as { message?: string } | null)?.message || '').toLowerCase();
  return code.includes('permission-denied') || msg.includes('missing or insufficient permissions');
}

export async function fetchErpCloudSnapshot(): Promise<Partial<ErpSuiteState> | null> {
  if (cloudSyncUnavailable) return null;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const merged: Partial<ErpSuiteState> = {};
  let foundAny = false;

  for (const shard of Object.keys(SHARD_KEYS) as ShardName[]) {
    const docId = getShardDocId(user.uid, shard);
    try {
      const snap = await getDoc(doc(db, ERP_SHARDS_COLLECTION, docId));
      if (snap.exists()) {
        const data = snap.data();
        if (data?.payload && typeof data.payload === 'object') {
          const restored = restoreFromFirestore(data.payload) as Partial<ErpSuiteState>;
          Object.assign(merged, restored);
          foundAny = true;
        }
      }
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        cloudSyncUnavailable = true;
        return null;
      }
      // Do not crash workspace on offline/permission miss during initial load
      console.warn(`ERP cloud read skipped for ${shard}:`, err);
    }
  }

  return foundAny ? merged : null;
}

export async function saveErpCloudSnapshot(
  state: ErpSuiteState,
  actorName: string
): Promise<boolean> {
  if (cloudSyncUnavailable) return false;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const uid = sanitizeId(user.uid);
  const safeActor = String(actorName || user.displayName || 'Thành viên NEXO')
    .trim()
    .slice(0, 120) || 'Thành viên NEXO';

  let savedCount = 0;

  for (const shard of Object.keys(SHARD_KEYS) as ShardName[]) {
    const shardId = getShardDocId(uid, shard);
    const payload: Record<string, unknown> = {};
    for (const key of SHARD_KEYS[shard]) {
      const val = state[key];
      if (Array.isArray(val)) {
        payload[key] = sanitizeForFirestore(val);
      }
    }

    const ref = doc(db, ERP_SHARDS_COLLECTION, shardId);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        const prevRev = Number(existing.data()?.revision) || 1;
        await updateDoc(ref, {
          updatedBy: uid,
          updatedByName: safeActor,
          revision: prevRev + 1,
          payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          shardId,
          ownerId: uid,
          updatedBy: uid,
          updatedByName: safeActor,
          revision: 1,
          payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      savedCount += 1;
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        cloudSyncUnavailable = true;
        return false;
      }
      try {
        handleFirestoreError(err, OperationType.WRITE, `${ERP_SHARDS_COLLECTION}/${shardId}`);
      } catch {
        // Logged via handleFirestoreError; continue remaining shards
      }
    }
  }

  return savedCount > 0;
}
