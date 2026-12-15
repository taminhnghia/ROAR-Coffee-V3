import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return appInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
  }
  return authInstance;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    const app = getFirebaseApp();
    const dbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
    const firestoreSettings = {
      experimentalForceLongPolling: true,
    };
    try {
      dbInstance = dbId
        ? initializeFirestore(app, firestoreSettings, dbId)
        : initializeFirestore(app, firestoreSettings);
    } catch {
      dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
    }
  }
  return dbInstance;
}

export function getGoogleProvider(): GoogleAuthProvider {
  if (!googleProviderInstance) {
    googleProviderInstance = new GoogleAuthProvider();
    googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
  }
  return googleProviderInstance;
}

export const ROAR_ADMIN_EMAILS = ['roarcoffee.vn@gmail.com', 'taminhnghia.com@gmail.com'];

export function isFirebaseAdminUser(user: FirebaseUser | null): boolean {
  if (!user || !user.email) return false;
  return ROAR_ADMIN_EMAILS.includes(user.email.toLowerCase()) && user.emailVerified;
}

export function isRestrictedWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Zalo|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Messenger/i.test(ua);
}

/**
 * Google SSO with popup primary + graceful redirect fallback for Safari/Zalo/Messenger WebView
 */
export async function signInWithGoogleSmart(): Promise<{
  user: FirebaseUser | null;
  redirected: boolean;
  error?: string;
}> {
  const auth = getFirebaseAuth();
  const provider = getGoogleProvider();

  if (isRestrictedWebView()) {
    try {
      await signInWithRedirect(auth, provider);
      return { user: null, redirected: true };
    } catch (err) {
      return {
        user: null,
        redirected: false,
        error: err instanceof Error ? err.message : 'Redirect sign-in failed',
      };
    }
  }

  try {
    const cred = await signInWithPopup(auth, provider);
    return { user: cred.user, redirected: false };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/cancelled-popup-request'
    ) {
      try {
        await signInWithRedirect(auth, provider);
        return { user: null, redirected: true };
      } catch (redirErr) {
        return {
          user: null,
          redirected: false,
          error: redirErr instanceof Error ? redirErr.message : 'Redirect sign-in failed',
        };
      }
    }
    if (code === 'auth/popup-closed-by-user') {
      return { user: null, redirected: false };
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return {
        user: null,
        redirected: false,
        error: `Tên miền "${host}" chưa được thêm vào Authorized domains của Firebase Auth (project ${firebaseConfig.projectId}). Vui lòng mở Firebase Console → Authentication → Settings → Authorized domains và thêm "${host}".`,
      };
    }
    return {
      user: null,
      redirected: false,
      error: err instanceof Error ? err.message : 'Google Sign-In failed',
    };
  }
}

export async function consumeGoogleRedirectResult(): Promise<FirebaseUser | null> {
  try {
    const auth = getFirebaseAuth();
    const res = await getRedirectResult(auth);
    return res?.user || null;
  } catch {
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(getFirebaseAuth());
  } catch {
    // ignore signout errors
  }
}

export function subscribeFirebaseAuth(cb: (user: FirebaseUser | null) => void): () => void {
  try {
    return onAuthStateChanged(getFirebaseAuth(), cb);
  } catch {
    cb(null);
    return () => {};
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const auth = getFirebaseAuth();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

let connectionChecked = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionChecked) return true;
  connectionChecked = true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  const hasValidConfig = Boolean(firebaseConfig?.projectId && firebaseConfig?.apiKey);
  if (!hasValidConfig) {
    console.error('Please check your Firebase configuration.');
    return false;
  }
  try {
    const db = getFirebaseDb();
    await getDocFromServer(doc(db, 'cms_config', 'global'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore operating in offline fallback mode (transient network unavailable).');
      return false;
    }
    return true;
  }
}

export { firebaseConfig };
