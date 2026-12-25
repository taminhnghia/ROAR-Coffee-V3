/**
 * ROAR DOS 4.0 — Server-Side Firebase ID Token Verification & Security Guards
 *
 * Security guarantees:
 * - Preserves existing Firebase Auth (no auth provider migration).
 * - Verifies RS256 Firebase ID tokens server-side against Google's official JWKS endpoint
 *   using native Node `crypto` — requires ZERO IAM permissions and works on every project.
 * - Supports existing `roar_session` HMAC cookie/Bearer tokens seamlessly alongside Firebase.
 * - Provides strict `returnUrl` / `cancelUrl` allowlist validation (blocks open redirects).
 * - Provides tenant/company/department authorization and fixed-window rate limiting.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import { parseCookies, SESSION_COOKIE_NAME, verifySessionToken } from './auth.ts';

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface CachedJwks {
  keys: Map<string, crypto.KeyObject>;
  expiresAtMs: number;
}

let cachedJwks: CachedJwks | null = null;
let cachedProjectId: string | null = null;

export function resolveFirebaseProjectId(
  env: Record<string, string | undefined> = process.env
): string {
  const fromEnv = String(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) return fromEnv;
  if (cachedProjectId !== null) return cachedProjectId;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      cachedProjectId = String(cfg.projectId || '').trim();
      return cachedProjectId;
    }
  } catch {
    // ignore
  }
  cachedProjectId = '';
  return '';
}

async function fetchFirebaseJwks(fetchFn: typeof fetch = fetch): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAtMs > now) {
    return cachedJwks.keys;
  }
  const res = await fetchFn(FIREBASE_JWKS_URL, {
    method: 'GET',
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase JWKS (HTTP ${res.status})`);
  }
  const json = (await res.json()) as { keys?: Array<Record<string, unknown> & { kid?: string }> };
  const keys = new Map<string, crypto.KeyObject>();
  for (const jwk of json.keys || []) {
    if (jwk.kid) {
      keys.set(
        jwk.kid,
        crypto.createPublicKey({ key: jwk as unknown as crypto.JsonWebKey, format: 'jwk' })
      );
    }
  }
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(21_600, Math.max(300, Number(maxAgeMatch[1]))) : 3600;
  cachedJwks = { keys, expiresAtMs: now + ttlSec * 1000 };
  return keys;
}

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  role?: string;
  tenantId?: string;
  companyId?: string;
  issuedAt: number;
  expiresAt: number;
}

export async function verifyFirebaseIdToken(
  token: string,
  opts: {
    expectedProjectId?: string;
    fetchFn?: typeof fetch;
    jwksOverride?: Map<string, crypto.KeyObject>;
    nowSec?: number;
  } = {}
): Promise<VerifiedFirebaseIdentity | null> {
  const parts = String(token || '').trim().split('.');
  if (parts.length !== 3) return null;
  const projectId = opts.expectedProjectId ?? resolveFirebaseProjectId();
  if (!projectId) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      role?: string;
      tenantId?: string;
      companyId?: string;
    };

    const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) return null;
    if (!Number.isFinite(payload.exp) || Number(payload.exp) <= nowSec) return null;
    if (!Number.isFinite(payload.iat) || Number(payload.iat) > nowSec + 60) return null;

    const jwks = opts.jwksOverride ?? (await fetchFirebaseJwks(opts.fetchFn));
    const key = jwks.get(header.kid);
    if (!key) return null;

    const signedData = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = Buffer.from(parts[2], 'base64url');
    const valid = crypto.verify('RSA-SHA256', signedData, key, signature);
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: String(payload.email || '').trim().toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
      role: payload.role,
      tenantId: payload.tenantId,
      companyId: payload.companyId,
      issuedAt: Number(payload.iat),
      expiresAt: Number(payload.exp),
    };
  } catch {
    return null;
  }
}

export interface ServerCallerIdentity {
  source: 'roar_session' | 'firebase_id_token';
  userId?: number;
  firebaseUid?: string;
  email: string;
  role: 'customer' | 'b2b_partner' | 'admin';
  tenantId: string;
  companyId: string;
  emailVerified: boolean;
}

/**
 * Resolves caller identity from either the existing `roar_session` cookie/Bearer token
 * OR a cryptographically verified Firebase ID token in `Authorization: Bearer <token>`.
 */
export async function authenticateServerRequest(
  req: IncomingMessage,
  opts?: { firebaseAdminEmails?: string[]; jwksOverride?: Map<string, crypto.KeyObject>; expectedProjectId?: string }
): Promise<ServerCallerIdentity | null> {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  // 1. Existing ROAR HMAC session (cookie or Bearer)
  const sessionCandidate = cookies[SESSION_COOKIE_NAME] || bearerToken;
  if (sessionCandidate && sessionCandidate.split('.').length === 2) {
    const session = verifySessionToken(sessionCandidate);
    if (session) {
      return {
        source: 'roar_session',
        userId: session.userId,
        email: session.email.toLowerCase(),
        role: session.role,
        tenantId: session.tenantId || 'roar-vn',
        companyId: session.companyId || 'roar-hq',
        emailVerified: true,
      };
    }
  }

  // 2. Firebase RS256 ID token (3-segment JWT)
  if (bearerToken && bearerToken.split('.').length === 3) {
    const fb = await verifyFirebaseIdToken(bearerToken, {
      jwksOverride: opts?.jwksOverride,
      expectedProjectId: opts?.expectedProjectId,
    });
    if (fb) {
      const adminList = (
        opts?.firebaseAdminEmails ??
        String(process.env.ROAR_FIREBASE_ADMIN_EMAILS || 'roarcoffee.vn@gmail.com')
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );
      const isAdmin = fb.emailVerified && adminList.includes(fb.email);
      return {
        source: 'firebase_id_token',
        firebaseUid: fb.uid,
        email: fb.email,
        role: isAdmin ? 'admin' : fb.role === 'b2b_partner' ? 'b2b_partner' : 'customer',
        tenantId: fb.tenantId || 'roar-vn',
        companyId: fb.companyId || 'roar-hq',
        emailVerified: fb.emailVerified,
      };
    }
  }

  return null;
}

const ALLOWED_REDIRECT_HOSTS = new Set([
  'roarcoffee.vn',
  'www.roarcoffee.vn',
  'localhost',
  '127.0.0.1',
]);

/**
 * Validates payOS `returnUrl` and `cancelUrl` against a strict origin allowlist.
 * Blocks open redirects, `javascript:` URIs, and arbitrary third-party hosts.
 */
export function validateSafeRedirectUrl(
  rawUrl: string | undefined,
  fallbackUrl: string,
  extraAllowedHosts: string[] = []
): string {
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return fallbackUrl;
  try {
    const parsed = new URL(candidate);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
      return fallbackUrl;
    }
    const allowed = new Set([...ALLOWED_REDIRECT_HOSTS, ...extraAllowedHosts.map((h) => h.toLowerCase())]);
    const appUrlHost = process.env.APP_URL ? new URL(process.env.APP_URL).hostname.toLowerCase() : '';
    if (appUrlHost) allowed.add(appUrlHost);
    const host = parsed.hostname.toLowerCase();
    const isVercelPreview = host.endsWith('.vercel.app') && host.includes('roar');
    if (!allowed.has(host) && !isVercelPreview) {
      return fallbackUrl;
    }
    return parsed.toString();
  } catch {
    return fallbackUrl;
  }
}

export const ROAR_MAIL_DEPARTMENTS = [
  { key: 'hello', labelVi: 'Chào hỏi (hello@)', labelEn: 'Hello' },
  { key: 'sales', labelVi: 'Kinh doanh (sales@)', labelEn: 'Sales' },
  { key: 'b2b', labelVi: 'Khách hàng B2B (b2b@)', labelEn: 'B2B' },
  { key: 'support', labelVi: 'Chăm sóc KH (support@)', labelEn: 'Support' },
  { key: 'orders', labelVi: 'Đơn hàng (orders@)', labelEn: 'Orders' },
  { key: 'payment', labelVi: 'Thanh toán (payment@)', labelEn: 'Payment' },
  { key: 'accounting', labelVi: 'Kế toán (accounting@)', labelEn: 'Accounting' },
  { key: 'purchasing', labelVi: 'Thu mua (purchasing@)', labelEn: 'Purchasing' },
  { key: 'marketing', labelVi: 'Marketing (marketing@)', labelEn: 'Marketing' },
  { key: 'hr', labelVi: 'Nhân sự (hr@)', labelEn: 'HR' },
  { key: 'admin', labelVi: 'Quản trị (admin@)', labelEn: 'Admin' },
] as const;

export type RoarMailDepartmentKey = (typeof ROAR_MAIL_DEPARTMENTS)[number]['key'];

export function resolveDepartmentFromRecipient(toAddresses: string[]): RoarMailDepartmentKey {
  const joined = toAddresses.join(' ').toLowerCase();
  for (const dept of ROAR_MAIL_DEPARTMENTS) {
    if (joined.includes(`${dept.key}@`)) {
      return dept.key;
    }
  }
  return 'support';
}

/**
 * Verifies resource ownership using verified Firebase UID first (never email alone when UID is bound).
 * Falls back to verified email ONLY for legacy records created before UID binding.
 */
export function isResourceOwner(
  caller: ServerCallerIdentity,
  resource: { firebase_uid?: string | null; customer_email?: string | null; tenant_id?: string | null; company_id?: string | null }
): boolean {
  if (resource.tenant_id && resource.tenant_id !== caller.tenantId) return false;
  if (resource.company_id && resource.company_id !== caller.companyId) return false;
  if (caller.role === 'admin') return true;
  const boundUid = String(resource.firebase_uid || '').trim();
  if (boundUid) {
    return Boolean(caller.firebaseUid && caller.firebaseUid === boundUid);
  }
  if (!caller.emailVerified) return false;
  return Boolean(
    resource.customer_email &&
    caller.email &&
    resource.customer_email.toLowerCase() === caller.email.toLowerCase()
  );
}

/**
 * Resolves allowed mail center departments for an admin caller.
 * Empty array means unrestricted across all 11 departments (owner/super-admin).
 * Configured via `ROAR_ADMIN_DEPARTMENTS_JSON` or comma-separated `ROAR_ADMIN_DEPARTMENTS`.
 */
export function resolveAllowedDepartments(
  caller: ServerCallerIdentity,
  env: Record<string, string | undefined> = process.env
): RoarMailDepartmentKey[] {
  const raw = String(env.ROAR_ADMIN_DEPARTMENTS_JSON || '').trim();
  if (raw) {
    try {
      const map = JSON.parse(raw) as Record<string, string[]>;
      const list = map[caller.email.toLowerCase()];
      if (Array.isArray(list)) {
        return list.filter((d): d is RoarMailDepartmentKey =>
          ROAR_MAIL_DEPARTMENTS.some((m) => m.key === d)
        );
      }
    } catch {
      // ignore malformed JSON override
    }
  }
  return [];
}

export function canAccessDepartment(
  caller: ServerCallerIdentity,
  department: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (caller.role !== 'admin') return false;
  const allowed = resolveAllowedDepartments(caller, env);
  if (allowed.length === 0) return true;
  return allowed.includes(department as RoarMailDepartmentKey);
}


const RATE_LIMIT_MAP = new Map<string, { count: number; resetAtMs: number }>();

export function checkSimpleRateLimit(
  bucketKey: string,
  maxRequests = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const existing = RATE_LIMIT_MAP.get(bucketKey);
  if (!existing || existing.resetAtMs <= now) {
    RATE_LIMIT_MAP.set(bucketKey, { count: 1, resetAtMs: now + windowMs });
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, maxRequests - existing.count), retryAfterSec: 0 };
}
