import crypto from 'crypto';
import type Database from 'better-sqlite3';

export type OtpPurpose = 'register' | 'forgot_password' | 'change_password';

export const OTP_TTL_SECONDS = 300; // 5 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const OTP_RATE_LIMIT_MAX_PER_WINDOW = 6;

const EPHEMERAL_OTP_SECRET = crypto.randomBytes(32).toString('hex');

function getOtpHmacSecret(): string {
  const configured = String(process.env.SESSION_SECRET || '').trim();
  return configured || EPHEMERAL_OTP_SECRET;
}

export function normalizeOtpEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  const clean = normalizeOtpEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) && clean.length <= 180;
}

export function maskEmailForDisplay(email: string): string {
  const clean = normalizeOtpEmail(email);
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, Math.min(5, local.length - visible.length)))}@${domain}`;
}

function hashOtpCode(challengeId: string, code: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(`${challengeId}:${code}`)
    .digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function initOtpTable(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_otp_challenges (
      id TEXT PRIMARY KEY,
      purpose TEXT NOT NULL,
      target_email TEXT NOT NULL,
      target_phone TEXT DEFAULT '',
      user_id INTEGER,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      verified_at INTEGER,
      consumed_at INTEGER,
      expires_at INTEGER NOT NULL,
      ip_address TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_auth_otp_lookup
      ON auth_otp_challenges(target_email, purpose, created_at DESC);
  `);
}

export interface IssueOtpResult {
  ok: true;
  challengeId: string;
  code: string;
  expiresAt: number;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  maskedTarget: string;
  deliveryChannel: 'in_app';
}

export interface IssueOtpError {
  ok: false;
  status: number;
  error: string;
  retryAfterSeconds?: number;
}

export function issueOtpChallenge(
  db: Database.Database,
  params: {
    purpose: OtpPurpose;
    email: string;
    phone?: string;
    userId?: number | null;
    ipAddress?: string;
  }
): IssueOtpResult | IssueOtpError {
  const email = normalizeOtpEmail(params.email);
  if (!isValidEmailAddress(email)) {
    return { ok: false, status: 400, error: 'Địa chỉ email không hợp lệ.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const ip = String(params.ipAddress || '').slice(0, 64);

  // Prune old expired challenges (> 24h)
  db.prepare('DELETE FROM auth_otp_challenges WHERE expires_at < ?').run(nowSec - 86400);

  // Resend cooldown check per email + purpose
  const latest = db
    .prepare(
      `SELECT created_at FROM auth_otp_challenges
       WHERE target_email = ? AND purpose = ?
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(email, params.purpose) as { created_at: number } | undefined;

  if (latest && nowSec - Number(latest.created_at) < OTP_RESEND_COOLDOWN_SECONDS) {
    const retryAfter = OTP_RESEND_COOLDOWN_SECONDS - (nowSec - Number(latest.created_at));
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: retryAfter,
      error: `Vui lòng đợi ${retryAfter} giây trước khi yêu cầu mã OTP mới.`,
    };
  }

  // Sliding-window rate limit check (15 min)
  const windowStartSec = nowSec - Math.floor(OTP_RATE_LIMIT_WINDOW_MS / 1000);
  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS c FROM auth_otp_challenges
       WHERE (target_email = ? OR (ip_address != '' AND ip_address = ?))
         AND created_at >= ?`
    )
    .get(email, ip, windowStartSec) as { c: number };

  if (Number(countRow?.c || 0) >= OTP_RATE_LIMIT_MAX_PER_WINDOW) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: 120,
      error: 'Bạn đã yêu cầu quá nhiều mã OTP. Vui lòng thử lại sau ít phút.',
    };
  }

  // Invalidate any previous unconsumed OTP for same email & purpose
  db.prepare(
    `UPDATE auth_otp_challenges
     SET consumed_at = ?
     WHERE target_email = ? AND purpose = ? AND consumed_at IS NULL`
  ).run(nowSec, email, params.purpose);

  const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtpCode(challengeId, code);
  const expiresAt = nowSec + OTP_TTL_SECONDS;

  db.prepare(
    `INSERT INTO auth_otp_challenges (
      id, purpose, target_email, target_phone, user_id, code_hash,
      attempts, max_attempts, expires_at, ip_address, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
  ).run(
    challengeId,
    params.purpose,
    email,
    String(params.phone || '').trim().slice(0, 32),
    params.userId ?? null,
    codeHash,
    OTP_MAX_ATTEMPTS,
    expiresAt,
    ip,
    nowSec
  );

  return {
    ok: true,
    challengeId,
    code,
    expiresAt,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    maskedTarget: maskEmailForDisplay(email),
    deliveryChannel: 'in_app',
  };
}

export interface VerifyOtpResult {
  ok: true;
  challengeId: string;
  email: string;
  userId: number | null;
}

export interface VerifyOtpError {
  ok: false;
  status: number;
  error: string;
  attemptsRemaining?: number;
}

export function verifyAndConsumeOtpChallenge(
  db: Database.Database,
  params: {
    challengeId: string;
    code: string;
    purpose: OtpPurpose;
    expectedEmail?: string;
    expectedUserId?: number;
    consume?: boolean;
  }
): VerifyOtpResult | VerifyOtpError {
  const challengeId = String(params.challengeId || '').trim();
  const cleanCode = String(params.code || '').replace(/\D/g, '');
  if (!challengeId || cleanCode.length !== 6) {
    return { ok: false, status: 400, error: 'Vui lòng nhập đầy đủ mã OTP 6 chữ số.' };
  }

  const row = db
    .prepare('SELECT * FROM auth_otp_challenges WHERE id = ? AND purpose = ?')
    .get(challengeId, params.purpose) as any;

  if (!row) {
    return { ok: false, status: 400, error: 'Phiên xác minh OTP không tồn tại. Vui lòng gửi lại mã.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (row.consumed_at) {
    return { ok: false, status: 400, error: 'Mã OTP này đã được sử dụng hoặc đã bị thay thế.' };
  }
  if (Number(row.expires_at) < nowSec) {
    return { ok: false, status: 400, error: 'Mã OTP đã hết hạn (5 phút). Vui lòng gửi lại mã mới.' };
  }
  if (Number(row.attempts) >= Number(row.max_attempts || OTP_MAX_ATTEMPTS)) {
    return { ok: false, status: 429, error: 'Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã OTP mới.' };
  }

  if (params.expectedEmail && normalizeOtpEmail(params.expectedEmail) !== String(row.target_email)) {
    return { ok: false, status: 400, error: 'Mã OTP không khớp với email đã nhập.' };
  }
  if (params.expectedUserId !== undefined && Number(row.user_id) !== Number(params.expectedUserId)) {
    return { ok: false, status: 403, error: 'Mã OTP không thuộc về tài khoản đang đăng nhập.' };
  }

  const candidateHash = hashOtpCode(challengeId, cleanCode);
  if (!constantTimeHexEqual(candidateHash, String(row.code_hash))) {
    const nextAttempts = Number(row.attempts) + 1;
    const maxAttempts = Number(row.max_attempts || OTP_MAX_ATTEMPTS);
    db.prepare('UPDATE auth_otp_challenges SET attempts = ? WHERE id = ?').run(nextAttempts, challengeId);
    const remaining = Math.max(0, maxAttempts - nextAttempts);
    return {
      ok: false,
      status: 400,
      attemptsRemaining: remaining,
      error:
        remaining > 0
          ? `Mã OTP không chính xác. Còn ${remaining} lần thử.`
          : 'Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã OTP mới.',
    };
  }

  if (params.consume !== false) {
    db.prepare('UPDATE auth_otp_challenges SET verified_at = ?, consumed_at = ? WHERE id = ?').run(
      nowSec,
      nowSec,
      challengeId
    );
  } else {
    db.prepare('UPDATE auth_otp_challenges SET verified_at = ? WHERE id = ?').run(nowSec, challengeId);
  }

  return {
    ok: true,
    challengeId,
    email: String(row.target_email),
    userId: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
  };
}
