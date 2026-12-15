/**
 * Hybrid Media Library Persistence for ROAR COFFEE® (roarcoffee.vn & local preview).
 *
 * Layer 1: IndexedDB (`roar_media_library_db_v1`) — high-capacity browser storage (100MB+),
 *          never hits localStorage's 5MB QuotaExceededError and never corrupts app state.
 * Layer 2: Cloud Firestore (`cms_media_assets`) — persistent cross-device production storage
 *          when signed in as a verified ROAR Admin on roarcoffee.vn.
 * Layer 3: Lightweight localStorage fallback for private browsing modes where IndexedDB is blocked.
 */
import {
  collection,
  deleteDoc,
  doc,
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
  isFirebaseAdminUser,
  OperationType,
  testFirestoreConnection,
} from './firebaseClient';

export interface StoredMediaAsset {
  id: number;
  assetId?: string;
  filename: string;
  url: string;
  title: string;
  alt_text: string;
  mime_type: string;
  size_bytes: number;
  source_type: string;
  created_at: string;
  cloud_synced?: boolean;
}

const IDB_NAME = 'roar_media_library_db_v1';
const IDB_STORE = 'media_assets';
const LITE_LS_KEY = 'roar_media_library_fallback_v1';
const CLOUD_COLLECTION = 'cms_media_assets';
const MAX_FIRESTORE_URL_CHARS = 475_000;

let memoryCache: StoredMediaAsset[] | null = null;

function makeAssetId(numericId: number): string {
  return `media_${numericId}`;
}

function clampStr(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readAllFromIdb(): Promise<StoredMediaAsset[] | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as StoredMediaAsset[]) : [];
        rows.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        resolve(rows);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putInIdb(asset: StoredMediaAsset): Promise<boolean> {
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(asset);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function deleteFromIdb(id: number): Promise<boolean> {
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function readLiteLocalFallback(): StoredMediaAsset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LITE_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLiteLocalFallback(items: StoredMediaAsset[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Store up to the newest 12 compact assets as fallback when IndexedDB is unavailable
    const capped = items.slice(0, 12);
    window.localStorage.setItem(LITE_LS_KEY, JSON.stringify(capped));
  } catch {
    try {
      const ultraCapped = items.slice(0, 4);
      window.localStorage.setItem(LITE_LS_KEY, JSON.stringify(ultraCapped));
    } catch {
      // ignore quota error on fallback mirror; IndexedDB holds the full library
    }
  }
}

function updateMemoryCache(items: StoredMediaAsset[]): StoredMediaAsset[] {
  const dedup = new Map<number, StoredMediaAsset>();
  for (const item of items) {
    if (!item || !item.id || !item.url) continue;
    const prev = dedup.get(item.id);
    if (!prev || (item.cloud_synced && !prev.cloud_synced)) {
      dedup.set(item.id, item);
    }
  }
  const sorted = Array.from(dedup.values()).sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  memoryCache = sorted;
  return sorted;
}

export async function pushMediaAssetToCloud(asset: StoredMediaAsset): Promise<boolean> {
  const auth = getFirebaseAuth();
  const fbUser = auth.currentUser;
  if (!fbUser || !isFirebaseAdminUser(fbUser)) {
    return false;
  }
  if (!asset.url || asset.url.length > MAX_FIRESTORE_URL_CHARS) {
    return false;
  }
  const online = await testFirestoreConnection();
  if (!online) return false;

  const assetId = asset.assetId || makeAssetId(asset.id);
  const validMime = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(asset.mime_type)
    ? asset.mime_type
    : 'image/webp';

  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, CLOUD_COLLECTION, assetId), {
      assetId,
      numericId: Math.max(1, Math.round(Number(asset.id) || Date.now())),
      filename: clampStr(asset.filename || 'roar-media.webp', 120),
      url: asset.url,
      title: clampStr(asset.title || asset.filename || 'ROAR Media', 140),
      altText: clampStr(asset.alt_text || asset.title || 'ROAR Media', 200),
      mimeType: validMime,
      sizeBytes: Math.max(1, Math.min(6 * 1024 * 1024, Math.round(Number(asset.size_bytes) || 1024))),
      sourceType: asset.source_type === 'external_url' ? 'external_url' : 'uploaded',
      isPublic: true,
      uploadedBy: fbUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${CLOUD_COLLECTION}/${assetId}`);
    return false;
  }
}

export async function fetchCloudMediaAssets(): Promise<StoredMediaAsset[]> {
  const online = await testFirestoreConnection();
  if (!online) return [];

  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, CLOUD_COLLECTION),
      where('isPublic', '==', true),
      orderBy('numericId', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    const results: StoredMediaAsset[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.url !== 'string' || !d.url) return;
      const numericId = Number(d.numericId) || Date.now();
      const createdAtStr =
        typeof d.createdAt?.toDate === 'function'
          ? d.createdAt.toDate().toISOString().slice(0, 19).replace('T', ' ')
          : new Date(numericId).toISOString().slice(0, 19).replace('T', ' ');
      results.push({
        id: numericId,
        assetId: String(d.assetId || docSnap.id),
        filename: String(d.filename || 'roar-media.webp'),
        url: String(d.url),
        title: String(d.title || d.filename || 'ROAR Media'),
        alt_text: String(d.altText || d.title || ''),
        mime_type: String(d.mimeType || 'image/webp'),
        size_bytes: Number(d.sizeBytes) || 0,
        source_type: String(d.sourceType || 'uploaded'),
        created_at: createdAtStr,
        cloud_synced: true,
      });
    });
    return results;
  } catch (error) {
    // Fallback query without composite index requirement if index is still building
    try {
      const db = getFirebaseDb();
      const qSimple = query(
        collection(db, CLOUD_COLLECTION),
        where('isPublic', '==', true),
        limit(60)
      );
      const snap = await getDocs(qSimple);
      const results: StoredMediaAsset[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d || typeof d.url !== 'string' || !d.url) return;
        const numericId = Number(d.numericId) || Date.now();
        results.push({
          id: numericId,
          assetId: String(d.assetId || docSnap.id),
          filename: String(d.filename || 'roar-media.webp'),
          url: String(d.url),
          title: String(d.title || d.filename || 'ROAR Media'),
          alt_text: String(d.altText || d.title || ''),
          mime_type: String(d.mimeType || 'image/webp'),
          size_bytes: Number(d.sizeBytes) || 0,
          source_type: String(d.sourceType || 'uploaded'),
          created_at: new Date(numericId).toISOString().slice(0, 19).replace('T', ' '),
          cloud_synced: true,
        });
      });
      return results.sort((a, b) => b.id - a.id);
    } catch {
      handleFirestoreError(error, OperationType.LIST, CLOUD_COLLECTION);
      return [];
    }
  }
}

export async function loadUploadedMediaLibrary(legacyItems: StoredMediaAsset[] = []): Promise<StoredMediaAsset[]> {
  const idbItems = await readAllFromIdb();
  const localItems = idbItems !== null ? idbItems : readLiteLocalFallback();

  // Migrate any legacy items found in staticRuntime state into IndexedDB
  if (legacyItems.length > 0 && idbItems !== null) {
    const existingIds = new Set(localItems.map((x) => x.id));
    for (const item of legacyItems) {
      if (item && item.id && item.url && !existingIds.has(item.id)) {
        await putInIdb(item);
        localItems.push(item);
      }
    }
  }

  // Merge Cloud Firestore assets so uploads persist across browsers/devices on roarcoffee.vn
  const cloudItems = await fetchCloudMediaAssets();
  if (cloudItems.length > 0 && idbItems !== null) {
    const localMap = new Map(localItems.map((x) => [x.id, x]));
    for (const c of cloudItems) {
      const existing = localMap.get(c.id);
      if (!existing || !existing.cloud_synced) {
        await putInIdb(c);
      }
    }
  }

  const merged = updateMemoryCache([...cloudItems, ...localItems, ...legacyItems]);
  return merged;
}

export async function saveUploadedMediaAsset(asset: StoredMediaAsset): Promise<StoredMediaAsset> {
  const normalized: StoredMediaAsset = {
    ...asset,
    assetId: asset.assetId || makeAssetId(asset.id),
    cloud_synced: false,
  };

  // 1. Always save locally first (IndexedDB -> localStorage fallback) so saving NEVER fails
  const savedIdb = await putInIdb(normalized);
  const current = memoryCache ? [normalized, ...memoryCache.filter((x) => x.id !== normalized.id)] : [normalized];
  updateMemoryCache(current);
  if (!savedIdb) {
    writeLiteLocalFallback(current);
  }

  // 2. Also push to Cloud Firestore if authenticated as verified ROAR Admin
  const syncedCloud = await pushMediaAssetToCloud(normalized);
  if (syncedCloud) {
    normalized.cloud_synced = true;
    await putInIdb(normalized);
    updateMemoryCache([normalized, ...(memoryCache || []).filter((x) => x.id !== normalized.id)]);
  }

  return normalized;
}

export async function updateUploadedMediaAsset(
  id: number,
  patch: { title?: string; alt_text?: string }
): Promise<boolean> {
  const current = memoryCache || (await readAllFromIdb()) || readLiteLocalFallback();
  const target = current.find((a) => a.id === id);
  if (!target) return false;

  const updated: StoredMediaAsset = {
    ...target,
    title: patch.title !== undefined ? clampStr(patch.title, 140) : target.title,
    alt_text: patch.alt_text !== undefined ? clampStr(patch.alt_text, 200) : target.alt_text,
  };

  const savedIdb = await putInIdb(updated);
  const nextList = current.map((a) => (a.id === id ? updated : a));
  updateMemoryCache(nextList);
  if (!savedIdb) {
    writeLiteLocalFallback(nextList);
  }

  const auth = getFirebaseAuth();
  if (auth.currentUser && isFirebaseAdminUser(auth.currentUser)) {
    const assetId = updated.assetId || makeAssetId(id);
    try {
      const db = getFirebaseDb();
      await updateDoc(doc(db, CLOUD_COLLECTION, assetId), {
        title: updated.title,
        altText: updated.alt_text,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // If doc did not exist in cloud yet, push full doc
      await pushMediaAssetToCloud(updated);
    }
  }
  return true;
}

export async function deleteUploadedMediaAsset(id: number): Promise<boolean> {
  await deleteFromIdb(id);
  const current = (memoryCache || readLiteLocalFallback()).filter((a) => a.id !== id);
  updateMemoryCache(current);
  writeLiteLocalFallback(current);

  const auth = getFirebaseAuth();
  if (auth.currentUser && isFirebaseAdminUser(auth.currentUser)) {
    const assetId = makeAssetId(id);
    try {
      const db = getFirebaseDb();
      await deleteDoc(doc(db, CLOUD_COLLECTION, assetId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${CLOUD_COLLECTION}/${assetId}`);
    }
  }
  return true;
}

export async function syncLocalMediaToCloud(): Promise<{ synced: number; totalLocal: number }> {
  const items = memoryCache || (await readAllFromIdb()) || readLiteLocalFallback();
  const pending = items.filter((a) => !a.cloud_synced);
  let synced = 0;
  for (const item of pending) {
    const ok = await pushMediaAssetToCloud(item);
    if (ok) {
      synced += 1;
      const updated = { ...item, cloud_synced: true };
      await putInIdb(updated);
    }
  }
  if (synced > 0) {
    const refreshed = (await readAllFromIdb()) || items;
    updateMemoryCache(refreshed);
  }
  return { synced, totalLocal: pending.length };
}
