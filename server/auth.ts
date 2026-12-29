import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const IS_PROD_ENV = process.env.NODE_ENV === 'production';
const RAW_AUTH_SECRET = String(process.env.AUTH_SECRET || '').trim();
const RAW_AUTH_SECRET_PREV = String(process.env.AUTH_SECRET_PREVIOUS || '').trim();

export const IS_AUTH_SECRET_CONFIGURED = RAW_AUTH_SECRET.length >= 32;
export const IS_AUTH_SECRET_STRONG = IS_AUTH_SECRET_CONFIGURED;
export const AUTH_SECRET_MISSING_IN_PROD = IS_PROD_ENV && !IS_AUTH_SECRET_CONFIGURED;

const AUTH_SECRET = IS_AUTH_SECRET_CONFIGURED
  ? RAW_AUTH_SECRET
  : RAW_AUTH_SECRET.length >= 16 && !IS_PROD_ENV
    ? RAW_AUTH_SECRET
    : IS_PROD_ENV
      ? ''
      : crypto.randomBytes(32).toString('hex');

const AUTH_SECRET_PREVIOUS = RAW_AUTH_SECRET_PREV.length >= 16 ? RAW_AUTH_SECRET_PREV : '';

export const SESSION_COOKIE_NAME = 'roar_session';

export const ALL_ADMIN_PERMISSIONS = [
  'overview',
  'pages',
  'posts',
  'publish_posts',
  'media',
  'products',
  'orders',
  'customers',
  'promotions',
  'b2b',
  'brand',
  'settings',
  'team',
] as const;

export type AdminPermission = (typeof ALL_ADMIN_PERMISSIONS)[number];

export const SCOPED_PERMISSION_REGISTRY = [
  'sales.order.read.company',
  'sales.order.approve.branch',
  'sales.order.approve.company',
  'inventory.stock.read.company',
  'inventory.adjustment.approve.company',
  'finance.payment.approve.company',
  'finance.period.close.company',
  'procurement.po.approve.company',
  'production.roast.manage.branch',
  'crm.customer.read.company',
  'admin.rbac.manage.tenant',
] as const;

export type ScopedPermissionKey = (typeof SCOPED_PERMISSION_REGISTRY)[number];

export const ADMIN_ROLE_PRESETS: Record<string, AdminPermission[]> = {
  super_admin: [...ALL_ADMIN_PERMISSIONS],
  order_manager: ['overview', 'orders', 'customers', 'promotions'],
  content_editor: ['overview', 'pages', 'posts', 'media', 'brand'],
  product_manager: ['overview', 'products', 'media', 'brand'],
  cs_b2b: ['overview', 'orders', 'customers', 'b2b'],
  custom_staff: ['overview'],
};

/**
 * Deny-by-default, least-privilege admin permission resolver.
 * - Disabled, banned, or non-admin accounts receive zero permissions.
 * - Missing, empty, 'none', or unknown admin_role NEVER escalates to super_admin.
 * - Explicit empty permissions ('[]') are respected and never overwritten by presets.
 * - Malformed JSON fails closed to [].
 */
export function resolveEffectiveAdminPermissions(userRow: any): {
  adminRole: string;
  adminPermissions: string[];
} {
  if (!userRow || userRow.role !== 'admin') {
    return { adminRole: 'none', adminPermissions: [] };
  }
  const status = String(userRow.account_status || userRow.status || '').trim().toLowerCase();
  if (
    status === 'disabled' ||
    status === 'banned' ||
    status === 'suspended' ||
    status === 'revoked' ||
    userRow.disabled === 1 ||
    userRow.disabled === true ||
    userRow.is_active === 0 ||
    userRow.active === false
  ) {
    return { adminRole: 'revoked', adminPermissions: [] };
  }

  const rawRole = typeof userRow.admin_role === 'string' ? userRow.admin_role.trim() : '';
  if (!rawRole || rawRole === 'none') {
    return { adminRole: 'unassigned', adminPermissions: [] };
  }
  if (rawRole === 'super_admin') {
    return { adminRole: 'super_admin', adminPermissions: [...ALL_ADMIN_PERMISSIONS] };
  }

  const hasExplicitJson =
    userRow.admin_permissions_json !== undefined &&
    userRow.admin_permissions_json !== null &&
    String(userRow.admin_permissions_json).trim() !== '';

  if (hasExplicitJson) {
    try {
      const raw = JSON.parse(String(userRow.admin_permissions_json));
      if (!Array.isArray(raw)) {
        return { adminRole: rawRole, adminPermissions: [] };
      }
      const valid = raw.filter(
        (p): p is string =>
          typeof p === 'string' && (ALL_ADMIN_PERMISSIONS as readonly string[]).includes(p)
      );
      return { adminRole: rawRole, adminPermissions: Array.from(new Set(valid)) };
    } catch {
      return { adminRole: rawRole, adminPermissions: [] };
    }
  }

  if (Object.prototype.hasOwnProperty.call(ADMIN_ROLE_PRESETS, rawRole)) {
    return { adminRole: rawRole, adminPermissions: [...ADMIN_ROLE_PRESETS[rawRole]] };
  }
  return { adminRole: rawRole, adminPermissions: [] };
}

export function hasScopedPermission(
  ctx: { role: string; adminRole?: string; permissions?: string[]; tenantId?: string; companyId?: string },
  required: ScopedPermissionKey,
  target?: { tenantId?: string; companyId?: string }
): boolean {
  if (target?.tenantId && ctx.tenantId && target.tenantId !== ctx.tenantId) {
    return false;
  }
  if (target?.companyId && ctx.companyId && target.companyId !== ctx.companyId && ctx.adminRole !== 'super_admin') {
    return false;
  }
  if (ctx.role !== 'admin') return false;
  if (ctx.adminRole === 'super_admin') return true;
  if (ctx.adminRole === 'revoked' || ctx.adminRole === 'unassigned' || ctx.adminRole === 'none') {
    return false;
  }
  const perms = new Set(ctx.permissions || []);
  if (perms.has(required)) return true;
  if (required.startsWith('sales.order.') && perms.has('orders')) return true;
  if (required.startsWith('inventory.') && perms.has('products')) return true;
  if (required.startsWith('crm.') && perms.has('customers')) return true;
  if (required.startsWith('admin.rbac.') && perms.has('team')) return true;
  return false;
}

export interface SessionPayload {
  userId: number;
  email: string;
  role: 'customer' | 'b2b_partner' | 'admin';
  exp: number;
  jti?: string;
  tenantId?: string;
  companyId?: string;
}

export interface AuthedRequest extends Request {
  authUser?: SessionPayload;
}

type RevocationCheckFn = (jti: string, userId: number) => boolean;
let sessionRevocationChecker: RevocationCheckFn | null = null;

export function registerSessionRevocationChecker(fn: RevocationCheckFn): void {
  sessionRevocationChecker = fn;
}

export function getAuthSecurityPosture() {
  return {
    secretConfigured: IS_AUTH_SECRET_CONFIGURED,
    secretMissingInProd: AUTH_SECRET_MISSING_IN_PROD,
    rotationPreviousKeyLoaded: Boolean(AUTH_SECRET_PREVIOUS),
    revocationHookRegistered: Boolean(sessionRevocationChecker),
    isProduction: IS_PROD_ENV,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex || originalHex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(originalHex)) {
    return false;
  }
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function validateSigningSecretStrength(secret: string): { ok: boolean; reason?: string } {
  if (!secret || secret.trim().length < 32) {
    return { ok: false, reason: 'AUTH_SECRET must be at least 32 characters in production' };
  }
  if (/^(change[-_]?me|secret|default|password|test)/i.test(secret.trim())) {
    return { ok: false, reason: 'AUTH_SECRET appears to be a weak placeholder' };
  }
  return { ok: true };
}

function hmacSign(encoded: string, key: string): string {
  return crypto.createHmac('sha256', key).update(encoded).digest('base64url');
}

export function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7,
  secretOverride?: string
): string {
  const signingKey = secretOverride ?? AUTH_SECRET;
  if (!signingKey) {
    throw new Error('AUTH_SECRET is required in production before signing sessions.');
  }
  const fullPayload: SessionPayload = {
    ...payload,
    jti: payload.jti || crypto.randomBytes(12).toString('hex'),
    tenantId: payload.tenantId || 'roar_default',
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = hmacSign(encoded, signingKey);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined,
  opts?: { currentSecret?: string; previousSecret?: string; skipRevocation?: boolean }
): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const candidateSecrets = [
    opts?.currentSecret ?? AUTH_SECRET,
    opts?.previousSecret ?? AUTH_SECRET_PREVIOUS,
  ].filter((s): s is string => Boolean(s));

  if (candidateSecrets.length === 0) return null;

  const sigBuf = Buffer.from(signature);
  let matched = false;
  for (const key of candidateSecrets) {
    const expectedBuf = Buffer.from(hmacSign(encoded, key));
    if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      matched = true;
      break;
    }
  }
  if (!matched) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!opts?.skipRevocation && sessionRevocationChecker && parsed.jti) {
      if (sessionRevocationChecker(parsed.jti, parsed.userId)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    try {
      result[key] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      result[key] = part.slice(idx + 1).trim();
    }
  }
  return result;
}

export function attachAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = req.headers.authorization;
  let token = cookies[SESSION_COOKIE_NAME];
  if (!token && authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  const payload = verifySessionToken(token);
  if (payload) {
    req.authUser = payload;
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Administrator authentication required' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Administrator role required' });
    return;
  }
  next();
}
