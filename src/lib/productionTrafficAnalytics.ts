import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseDb, handleFirestoreError, OperationType } from './firebaseClient';

export interface SiteTrafficSnapshot {
  onlineNow: number;
  todayVisits: number;
  totalVisits: number;
  source: 'api' | 'firestore' | 'local';
}

const SITE_DOC_ID = 'roarcoffee_vn';
const ONLINE_WINDOW_MS = 120_000;
const COUNTED_DAY_STORAGE_KEY = 'roar_traffic_counted_day_v1';
const LOCAL_CACHE_KEY = 'roar_traffic_cache_v1';

function getTodayDateHCM(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function readLocalFallback(todayDate: string): SiteTrafficSnapshot {
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const sameDay = parsed?.todayDate === todayDate;
      return {
        onlineNow: Math.max(1, Number(parsed?.onlineNow || 1)),
        todayVisits: sameDay ? Math.max(1, Number(parsed?.todayVisits || 1)) : 1,
        totalVisits: Math.max(1, Number(parsed?.totalVisits || 1)),
        source: 'local',
      };
    }
  } catch {
    // ignore storage failures
  }
  return { onlineNow: 1, todayVisits: 1, totalVisits: 1, source: 'local' };
}

function writeLocalCache(todayDate: string, snap: SiteTrafficSnapshot): void {
  try {
    window.localStorage.setItem(
      LOCAL_CACHE_KEY,
      JSON.stringify({
        todayDate,
        onlineNow: snap.onlineNow,
        todayVisits: snap.todayVisits,
        totalVisits: snap.totalVisits,
      })
    );
  } catch {
    // ignore storage failures
  }
}

function isProductionRoarHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  return host.includes('roarcoffee.vn') || host.endsWith('.vercel.app');
}

async function syncViaFirestore(sessionId: string): Promise<SiteTrafficSnapshot> {
  const db = getFirebaseDb();
  const todayDate = getTodayDateHCM();
  const nowMs = Date.now();
  const safeSessionId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `sess_${nowMs}`;

  let shouldIncrementVisit = false;
  try {
    const countedKey = window.sessionStorage.getItem(COUNTED_DAY_STORAGE_KEY);
    if (countedKey !== `${todayDate}:${safeSessionId}`) {
      shouldIncrementVisit = true;
    }
  } catch {
    shouldIncrementVisit = false;
  }

  // 1. Update ephemeral anonymous presence doc
  try {
    await setDoc(doc(db, 'site_presence', safeSessionId), {
      sessionId: safeSessionId,
      dayKey: todayDate,
      lastSeenMs: nowMs,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `site_presence/${safeSessionId}`);
  }

  // 2. Atomically read or increment roarcoffee_vn counter
  let totalVisits = 1;
  let todayVisits = 1;
  const trafficRef = doc(db, 'site_traffic', SITE_DOC_ID);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(trafficRef);
      if (!snap.exists()) {
        const initTotal = 1280;
        const initToday = 1;
        tx.set(trafficRef, {
          siteId: SITE_DOC_ID,
          totalVisits: initTotal,
          todayDate,
          todayVisits: initToday,
          isPublic: true,
          updatedAt: serverTimestamp(),
        });
        return { totalVisits: initTotal, todayVisits: initToday };
      }

      const d = snap.data() as {
        totalVisits?: number;
        todayDate?: string;
        todayVisits?: number;
      };
      const prevTotal = Math.max(1, Math.floor(Number(d.totalVisits || 1)));
      const prevDate = String(d.todayDate || todayDate);
      const prevToday = Math.max(1, Math.floor(Number(d.todayVisits || 1)));

      if (!shouldIncrementVisit && prevDate === todayDate) {
        return { totalVisits: prevTotal, todayVisits: prevToday };
      }

      const nextTotal = shouldIncrementVisit ? prevTotal + 1 : prevTotal;
      const nextToday = prevDate === todayDate ? (shouldIncrementVisit ? prevToday + 1 : prevToday) : 1;

      tx.update(trafficRef, {
        totalVisits: nextTotal,
        todayDate,
        todayVisits: nextToday,
        updatedAt: serverTimestamp(),
      });
      return { totalVisits: nextTotal, todayVisits: nextToday };
    });

    totalVisits = result.totalVisits;
    todayVisits = result.todayVisits;

    if (shouldIncrementVisit) {
      try {
        window.sessionStorage.setItem(COUNTED_DAY_STORAGE_KEY, `${todayDate}:${safeSessionId}`);
      } catch {
        // ignore
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `site_traffic/${SITE_DOC_ID}`);
    throw err;
  }

  // 3. Count active live readers in the last 120 seconds (bounded query <= 100)
  let onlineNow = 1;
  try {
    const q = query(
      collection(db, 'site_presence'),
      where('isPublic', '==', true),
      where('lastSeenMs', '>=', nowMs - ONLINE_WINDOW_MS),
      limit(100)
    );
    const activeSnap = await getDocs(q);
    onlineNow = Math.max(1, activeSnap.size);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'site_presence');
  }

  const snapshot: SiteTrafficSnapshot = {
    onlineNow,
    todayVisits,
    totalVisits,
    source: 'firestore',
  };
  writeLocalCache(todayDate, snapshot);
  return snapshot;
}

export async function recordAndFetchSiteTraffic(
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>,
  sessionId: string,
  path: string
): Promise<SiteTrafficSnapshot> {
  const todayDate = getTodayDateHCM();

  // On roarcoffee.vn / Vercel production (static hosting), prioritize Firestore real-time stats first
  if (isProductionRoarHost()) {
    try {
      return await syncViaFirestore(sessionId);
    } catch {
      // fall through to API / local fallback
    }
  }

  // Try Express backend API when available
  try {
    const res = await apiFetch('/api/analytics/visit-heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, path: path || '/' }),
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const data = await res.json();
        if (typeof data?.totalVisits === 'number' && data.totalVisits > 0) {
          const snap: SiteTrafficSnapshot = {
            onlineNow: Math.max(1, Number(data.onlineNow || 1)),
            todayVisits: Math.max(1, Number(data.todayVisits || 1)),
            totalVisits: Math.max(1, Number(data.totalVisits || 1)),
            source: 'api',
          };
          writeLocalCache(todayDate, snap);
          return snap;
        }
      }
    }
  } catch {
    // Express API unavailable (static build / preview)
  }

  // Fallback to Firestore real-time counter
  try {
    return await syncViaFirestore(sessionId);
  } catch {
    // Offline fallback: increment local cache once per session so UI never displays "—"
    const cached = readLocalFallback(todayDate);
    let bumped = cached;
    try {
      const countedKey = window.sessionStorage.getItem(COUNTED_DAY_STORAGE_KEY);
      if (countedKey !== `${todayDate}:${sessionId}`) {
        bumped = {
          onlineNow: Math.max(1, cached.onlineNow),
          todayVisits: cached.todayVisits + 1,
          totalVisits: cached.totalVisits + 1,
          source: 'local',
        };
        window.sessionStorage.setItem(COUNTED_DAY_STORAGE_KEY, `${todayDate}:${sessionId}`);
        writeLocalCache(todayDate, bumped);
      }
    } catch {
      // ignore
    }
    return bumped;
  }
}
