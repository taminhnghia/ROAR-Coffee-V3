import { useEffect, useRef, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
  subscribeFirebaseAuth,
} from './firebaseClient';

export type UserToolSyncKey = 'tvMenu' | 'habit7' | 'voiceReminders' | 'equipmentCare';
export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

interface CachedUserDoc {
  uid: string;
  exists: boolean;
  data: Record<string, any>;
}

const sessionCache = new Map<string, CachedUserDoc>();
const pendingFetch = new Map<string, Promise<CachedUserDoc | null>>();

function clampStr(v: unknown, maxLen: number): string {
  return String(v ?? '').slice(0, maxLen);
}

function sanitizeToolPayload(key: UserToolSyncKey, raw: any): Record<string, any> {
  if (key === 'tvMenu') {
    const allowedThemes = ['heritage_forest', 'espresso_noir', 'specialty_parchment'];
    const items = Array.isArray(raw?.items)
      ? raw.items.slice(0, 40).map((it: any) => ({
          id: clampStr(it?.id, 40),
          section: ['phin', 'espresso', 'signature'].includes(it?.section) ? it.section : 'signature',
          name: clampStr(it?.name, 80),
          note: clampStr(it?.note, 140),
          priceK: Math.max(0, Math.min(9999, Math.round(Number(it?.priceK) || 0))),
          featured: Boolean(it?.featured),
          soldOut: Boolean(it?.soldOut),
        }))
      : [];
    return {
      shopName: clampStr(raw?.shopName, 120),
      slogan: clampStr(raw?.slogan, 200),
      hotline: clampStr(raw?.hotline, 40),
      wifiSsid: clampStr(raw?.wifiSsid, 80),
      wifiPass: clampStr(raw?.wifiPass, 80),
      promoBanner: clampStr(raw?.promoBanner, 240),
      theme: allowedThemes.includes(raw?.theme) ? raw.theme : 'heritage_forest',
      items,
    };
  }

  if (key === 'habit7') {
    const completedDays = Array.isArray(raw?.completedDays)
      ? Array.from(
          new Set(
            raw.completedDays
              .map((d: any) => Math.round(Number(d)))
              .filter((d: number) => Number.isInteger(d) && d >= 1 && d <= 7)
          )
        )
          .sort((a: any, b: any) => a - b)
          .slice(0, 7)
      : [];
    return {
      completedDays,
      waterGlasses: Math.max(0, Math.min(50, Math.round(Number(raw?.waterGlasses) || 0))),
      caffeineMg: Math.max(0, Math.min(1500, Math.round(Number(raw?.caffeineMg) || 0))),
      holderName: clampStr(raw?.holderName, 80),
    };
  }

  if (key === 'equipmentCare') {
    return {
      mode: raw?.mode === 'home' ? 'home' : 'cafe',
      waterHardness: ['soft', 'medium', 'hard'].includes(raw?.waterHardness) ? raw.waterHardness : 'medium',
      machineModel: clampStr(raw?.machineModel, 120),
      grinderModel: clampStr(raw?.grinderModel, 120),
      filterModel: clampStr(raw?.filterModel, 120),
      dailyCups: Math.max(1, Math.min(2000, Math.round(Number(raw?.dailyCups) || 1))),
      lastBackflushDate: clampStr(raw?.lastBackflushDate, 16),
      lastGasketDate: clampStr(raw?.lastGasketDate, 16),
      lastBurrDate: clampStr(raw?.lastBurrDate, 16),
      lastFilterDate: clampStr(raw?.lastFilterDate, 16),
    };
  }

  // voiceReminders
  const settingsRaw = raw?.voice || raw?.settings || {};
  const remindersRaw = Array.isArray(raw?.reminders) ? raw.reminders.slice(0, 30) : [];
  return {
    settings: {
      masterEnabled: Boolean(settingsRaw.masterEnabled),
      voiceUri: clampStr(settingsRaw.voiceUri, 120),
      studioVoiceId: clampStr(settingsRaw.studioVoiceId, 40),
      langMode: ['auto', 'vi', 'en'].includes(settingsRaw.langMode) ? settingsRaw.langMode : 'auto',
      tone: ['warm_barista', 'bright_morning', 'calm_chill'].includes(settingsRaw.tone)
        ? settingsRaw.tone
        : 'warm_barista',
      rate: Number(settingsRaw.rate) || 1,
      pitch: Number(settingsRaw.pitch) || 1,
      volume: Number(settingsRaw.volume) || 0.9,
      chimeBeforeSpeech: Boolean(settingsRaw.chimeBeforeSpeech),
    },
    reminders: remindersRaw.map((r: any) => ({
      id: clampStr(r?.id, 48),
      titleVi: clampStr(r?.titleVi, 100),
      titleEn: clampStr(r?.titleEn, 100),
      voiceScriptVi: clampStr(r?.voiceScriptVi, 320),
      voiceScriptEn: clampStr(r?.voiceScriptEn, 320),
      time: clampStr(r?.time, 10),
      days: Array.isArray(r?.days) ? r.days.slice(0, 7).map((d: any) => Number(d) || 0) : [0, 1, 2, 3, 4, 5, 6],
      category: clampStr(r?.category, 32),
      enabled: Boolean(r?.enabled),
      voiceEnabled: Boolean(r?.voiceEnabled),
      chimeEnabled: Boolean(r?.chimeEnabled),
      action: clampStr(r?.action, 32),
    })),
  };
}

async function fetchUserToolDocOnce(uid: string): Promise<CachedUserDoc | null> {
  const cached = sessionCache.get(uid);
  if (cached) return cached;

  const inflight = pendingFetch.get(uid);
  if (inflight) return inflight;

  const db = getFirebaseDb();
  if (!db) return null;

  const path = `user_tool_sync/${uid}`;
  const promise = (async () => {
    try {
      const snap = await getDoc(doc(db, 'user_tool_sync', uid));
      const entry: CachedUserDoc = {
        uid,
        exists: snap.exists(),
        data: snap.exists() ? (snap.data() as Record<string, any>) : {},
      };
      sessionCache.set(uid, entry);
      return entry;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // non-fatal: fall back to localStorage cleanly
      }
      return null;
    } finally {
      pendingFetch.delete(uid);
    }
  })();

  pendingFetch.set(uid, promise);
  return promise;
}

async function persistUserToolField(uid: string, key: UserToolSyncKey, payload: Record<string, any>): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;

  const docRef = doc(db, 'user_tool_sync', uid);
  const path = `user_tool_sync/${uid}`;
  const cached = sessionCache.get(uid);

  try {
    if (cached?.exists) {
      await updateDoc(docRef, {
        [key]: payload,
        updatedAt: serverTimestamp(),
      });
      cached.data[key] = payload;
      return true;
    }

    await setDoc(docRef, {
      uid,
      [key]: payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    sessionCache.set(uid, {
      uid,
      exists: true,
      data: { ...(cached?.data || {}), uid, [key]: payload },
    });
    return true;
  } catch (err: any) {
    if (err?.code === 'not-found') {
      try {
        await setDoc(docRef, {
          uid,
          [key]: payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        sessionCache.set(uid, {
          uid,
          exists: true,
          data: { uid, [key]: payload },
        });
        return true;
      } catch {
        return false;
      }
    }
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // non-fatal fallback to localStorage
    }
    return false;
  }
}

export function useUserToolCloudSync<T>(
  toolKey: UserToolSyncKey,
  localValue: T,
  onCloudHydrate: (cloudValue: T) => void
): { status: CloudSyncStatus; signedIn: boolean } {
  const [uid, setUid] = useState<string | null>(() => getFirebaseAuth()?.currentUser?.uid || null);
  const [status, setStatus] = useState<CloudSyncStatus>(() => (uid ? 'syncing' : 'local'));

  const onHydrateRef = useRef(onCloudHydrate);
  onHydrateRef.current = onCloudHydrate;

  const hydratedForUidRef = useRef<string | null>(null);
  const lastPushedSigRef = useRef<string>('');
  const skipNextWriteRef = useRef<boolean>(false);

  // Track Firebase Auth sign-in/out
  useEffect(() => {
    const unsub = subscribeFirebaseAuth((fbUser) => {
      const nextUid = fbUser?.uid || null;
      setUid(nextUid);
      if (!nextUid) {
        hydratedForUidRef.current = null;
        setStatus('local');
      }
    });
    return unsub;
  }, []);

  // One-time getDoc hydration when signed in
  useEffect(() => {
    if (!uid) return;
    if (hydratedForUidRef.current === uid) return;

    let cancelled = false;
    setStatus('syncing');

    fetchUserToolDocOnce(uid).then((docEntry) => {
      if (cancelled) return;
      hydratedForUidRef.current = uid;
      if (!docEntry) {
        setStatus('offline');
        return;
      }
      const cloudField = docEntry.data?.[toolKey];
      if (cloudField && typeof cloudField === 'object') {
        skipNextWriteRef.current = true;
        lastPushedSigRef.current = JSON.stringify(sanitizeToolPayload(toolKey, cloudField));
        onHydrateRef.current(cloudField as T);
      }
      setStatus('synced');
    });

    return () => {
      cancelled = true;
    };
  }, [uid, toolKey]);

  // Debounced write on local edits (>= 1.6s)
  useEffect(() => {
    if (!uid) return;
    if (hydratedForUidRef.current !== uid) return;

    const sanitized = sanitizeToolPayload(toolKey, localValue);
    const sig = JSON.stringify(sanitized);

    if (skipNextWriteRef.current) {
      skipNextWriteRef.current = false;
      lastPushedSigRef.current = sig;
      return;
    }

    if (sig === lastPushedSigRef.current) return;

    setStatus('syncing');
    const timer = window.setTimeout(async () => {
      const ok = await persistUserToolField(uid, toolKey, sanitized);
      if (ok) {
        lastPushedSigRef.current = sig;
        setStatus('synced');
      } else {
        setStatus('offline');
      }
    }, 1600);

    return () => window.clearTimeout(timer);
  }, [uid, toolKey, localValue]);

  return { status, signedIn: Boolean(uid) };
}
