import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
} from './firebaseClient';
import type { SocialFlowOverviewPayload } from './socialflowShared';

const SOCIALFLOW_CLOUD_COLLECTION = 'socialflow_cloud';
const PRIMARY_SHARD_ID = 'primary';
const SWIPE_STORAGE_KEY = 'roar_socialflow_swipe_v11';
const LAST_SYNC_META_KEY = 'roar_socialflow_cloud_sync_meta_v1';

export interface SocialFlowCloudSnapshotPayload {
  overview: SocialFlowOverviewPayload;
  swipeVault?: unknown[];
  savedAtIso: string;
}

export interface SocialFlowCloudMeta {
  version: number;
  updatedByEmail: string;
  syncedAtIso: string;
  channelsCount: number;
  postsCount: number;
  campaignsCount: number;
}

export function readLocalSocialFlowCloudMeta(): SocialFlowCloudMeta | null {
  try {
    const raw = window.localStorage.getItem(LAST_SYNC_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SocialFlowCloudMeta;
    return parsed && typeof parsed.version === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function saveLocalSocialFlowCloudMeta(meta: SocialFlowCloudMeta): void {
  try {
    window.localStorage.setItem(LAST_SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function readLocalSwipeVault(): unknown[] {
  try {
    const raw = window.localStorage.getItem(SWIPE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function pushSocialFlowCloudBackup(
  overview: SocialFlowOverviewPayload
): Promise<{ ok: boolean; meta?: SocialFlowCloudMeta; error?: string }> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseAdminUser(currentUser)) {
    return {
      ok: false,
      error: 'Vui lòng đăng nhập tài khoản Google Admin (đã xác thực) để đồng bộ SocialFlow lên Cloud Firestore.',
    };
  }

  const db = getFirebaseDb();
  const docPath = `${SOCIALFLOW_CLOUD_COLLECTION}/${PRIMARY_SHARD_ID}`;
  const docRef = doc(db, SOCIALFLOW_CLOUD_COLLECTION, PRIMARY_SHARD_ID);

  try {
    const existingSnap = await getDoc(docRef);
    const prevVersion =
      existingSnap.exists() && typeof existingSnap.data()?.version === 'number'
        ? Number(existingSnap.data().version)
        : 0;
    const nextVersion = Math.min(100000, prevVersion + 1);
    const nowIso = new Date().toISOString();

    const bundle: SocialFlowCloudSnapshotPayload = {
      overview,
      swipeVault: readLocalSwipeVault(),
      savedAtIso: nowIso,
    };
    const payloadJson = JSON.stringify(bundle);
    if (payloadJson.length > 840000) {
      return {
        ok: false,
        error: 'Gói dữ liệu SocialFlow vượt giới hạn 840KB của Firestore shard. Hãy dọn bớt bài cũ trước khi sao lưu.',
      };
    }

    const basePayload = {
      shardId: PRIMARY_SHARD_ID,
      updatedByUid: currentUser.uid,
      updatedByEmail: (currentUser.email || 'admin@roarcoffee.vn').slice(0, 160),
      version: nextVersion,
      channelsCount: Math.min(500, Array.isArray(overview.channels) ? overview.channels.length : 0),
      postsCount: Math.min(2000, Array.isArray(overview.posts) ? overview.posts.length : 0),
      campaignsCount: Math.min(500, Array.isArray(overview.campaigns) ? overview.campaigns.length : 0),
      payloadJson,
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(docRef, basePayload);

    const meta: SocialFlowCloudMeta = {
      version: nextVersion,
      updatedByEmail: basePayload.updatedByEmail,
      syncedAtIso: nowIso,
      channelsCount: basePayload.channelsCount,
      postsCount: basePayload.postsCount,
      campaignsCount: basePayload.campaignsCount,
    };
    saveLocalSocialFlowCloudMeta(meta);
    return { ok: true, meta };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể ghi bản sao lưu SocialFlow lên Firestore.',
    };
  }
}

export async function pullSocialFlowCloudBackup(): Promise<{
  ok: boolean;
  snapshot?: SocialFlowCloudSnapshotPayload;
  meta?: SocialFlowCloudMeta;
  error?: string;
}> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseAdminUser(currentUser)) {
    return {
      ok: false,
      error: 'Vui lòng đăng nhập Google Admin đã xác thực để tải bản sao lưu SocialFlow từ Cloud.',
    };
  }

  const db = getFirebaseDb();
  const docPath = `${SOCIALFLOW_CLOUD_COLLECTION}/${PRIMARY_SHARD_ID}`;
  const docRef = doc(db, SOCIALFLOW_CLOUD_COLLECTION, PRIMARY_SHARD_ID);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return { ok: false, error: 'Chưa có bản sao lưu SocialFlow nào trên Cloud Firestore.' };
    }
    const raw = snap.data();
    const parsed = JSON.parse(String(raw.payloadJson || '{}')) as SocialFlowCloudSnapshotPayload;
    if (!parsed?.overview) {
      return { ok: false, error: 'Bản sao lưu Cloud không hợp lệ.' };
    }

    if (Array.isArray(parsed.swipeVault) && parsed.swipeVault.length > 0) {
      try {
        window.localStorage.setItem(SWIPE_STORAGE_KEY, JSON.stringify(parsed.swipeVault));
      } catch {
        // ignore storage quota errors
      }
    }

    const meta: SocialFlowCloudMeta = {
      version: Number(raw.version || 1),
      updatedByEmail: String(raw.updatedByEmail || ''),
      syncedAtIso: String(parsed.savedAtIso || new Date().toISOString()),
      channelsCount: Number(raw.channelsCount || 0),
      postsCount: Number(raw.postsCount || 0),
      campaignsCount: Number(raw.campaignsCount || 0),
    };
    saveLocalSocialFlowCloudMeta(meta);
    return { ok: true, snapshot: parsed, meta };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể đọc bản sao lưu SocialFlow từ Firestore.',
    };
  }
}
