import type { MemberSessionUser } from '../types';
import { auth } from '../firebase';
import { getActiveDemoRoleId } from './erpRbacContext';
import { erpResilientFetch } from './erpResilientFetch';

let memberToken: string | null = null;
let bridgeManagerToken: string | null = null;
let currentMemberUser: MemberSessionUser | null = null;
let pendingBridgePromise: Promise<boolean> | null = null;
const workspaceRefreshListeners = new Set<() => void>();

export function getMemberToken(): string | null {
  return memberToken || bridgeManagerToken;
}

export function isMemberOnlyMode(): boolean {
  return Boolean(memberToken);
}

export function getActiveMemberUser(): MemberSessionUser | null {
  return currentMemberUser;
}

export function setMemberSession(token: string, member: MemberSessionUser): void {
  memberToken = token;
  bridgeManagerToken = null;
  currentMemberUser = member;
}

export function updateActiveMemberUser(partial: Partial<MemberSessionUser>): void {
  if (!currentMemberUser) return;
  currentMemberUser = { ...currentMemberUser, ...partial };
}

export function setBridgeManagerToken(token: string | null): void {
  bridgeManagerToken = token;
}

export async function bridgeFirebaseManagerToken(idToken: string): Promise<boolean> {
  try {
    const res = await erpResilientFetch('/api/erp/auth/firebase-bridge', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      bridgeManagerToken = null;
      return false;
    }
    const data = (await res.json()) as { token?: string };
    if (data.token) {
      bridgeManagerToken = data.token;
      return true;
    }
    return false;
  } catch {
    bridgeManagerToken = null;
    return false;
  }
}

async function ensureFirebaseBridgeToken(forceRefresh = false): Promise<boolean> {
  if (isMemberOnlyMode()) return true;
  if (!forceRefresh && bridgeManagerToken) return true;
  const fbUser = auth.currentUser;
  if (!fbUser) return false;
  if (!pendingBridgePromise || forceRefresh) {
    pendingBridgePromise = fbUser
      .getIdToken(forceRefresh)
      .then((idToken) => bridgeFirebaseManagerToken(idToken))
      .catch(() => false)
      .finally(() => {
        pendingBridgePromise = null;
      });
  }
  return pendingBridgePromise;
}

export async function clearMemberSession(): Promise<void> {
  const tokenToRevoke = memberToken || bridgeManagerToken;
  memberToken = null;
  bridgeManagerToken = null;
  currentMemberUser = null;
  if (tokenToRevoke) {
    try {
      await erpResilientFetch('/api/erp/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      });
    } catch {
      // ignore network errors on logout
    }
  }
}

export async function memberAuthFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const runFetch = () => {
    const token = getMemberToken();
    const headers = new Headers(init.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const demoRole = getActiveDemoRoleId();
    if (demoRole && !headers.has('X-Erp-Active-Role')) {
      headers.set('X-Erp-Active-Role', demoRole);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return erpResilientFetch(input, { ...init, credentials: 'include', headers });
  };

  let res = await runFetch();
  if (res.status === 401 && !isMemberOnlyMode() && auth.currentUser) {
    const refreshed = await ensureFirebaseBridgeToken(true);
    if (refreshed) {
      res = await runFetch();
    }
  }
  return res;
}

export function notifyWorkspaceCrmChanged(): void {
  workspaceRefreshListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeWorkspaceCrmRefresh(listener: () => void): () => void {
  workspaceRefreshListeners.add(listener);
  return () => {
    workspaceRefreshListeners.delete(listener);
  };
}
