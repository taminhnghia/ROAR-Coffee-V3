export type StaticOtpPurpose = 'register' | 'forgot_password' | 'change_password';

interface StaticOtpRecord {
  id: string;
  purpose: StaticOtpPurpose;
  email: string;
  userId: number | null;
  code: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: number;
  consumedAt: number | null;
  createdAt: number;
}

const STATIC_OTP_TTL_SECONDS = 300;
const STATIC_OTP_COOLDOWN_SECONDS = 30;
const STATIC_OTP_MAX_ATTEMPTS = 5;

// Kept strictly in JS memory (never written to localStorage/sessionStorage)
const inMemoryOtpStore = new Map<string, StaticOtpRecord>();

export function normalizeStaticOtpEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidStaticOtpEmail(email: string): boolean {
  const clean = normalizeStaticOtpEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) && clean.length <= 180;
}

export function maskStaticEmail(email: string): string {
  const clean = normalizeStaticOtpEmail(email);
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, Math.min(5, local.length - visible.length)))}@${domain}`;
}

function generateSixDigitCode(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateChallengeId(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(10);
    window.crypto.getRandomValues(bytes);
    return `otp_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  }
  return `otp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function issueStaticOtpChallenge(params: {
  purpose: StaticOtpPurpose;
  email: string;
  userId?: number | null;
}):
  | {
      ok: true;
      challengeId: string;
      code: string;
      expiresAt: number;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      maskedTarget: string;
    }
  | {
      ok: false;
      status: number;
      error: string;
      retryAfterSeconds?: number;
    } {
  const email = normalizeStaticOtpEmail(params.email);
  if (!isValidStaticOtpEmail(email)) {
    return { ok: false, status: 400, error: 'Địa chỉ email không hợp lệ.' };
  }
  const nowSec = Math.floor(Date.now() / 1000);

  // Check resend cooldown
  let latestCreated = 0;
  for (const rec of inMemoryOtpStore.values()) {
    if (rec.email === email && rec.purpose === params.purpose && rec.createdAt > latestCreated) {
      latestCreated = rec.createdAt;
    }
  }
  if (latestCreated > 0 && nowSec - latestCreated < STATIC_OTP_COOLDOWN_SECONDS) {
    const retryAfter = STATIC_OTP_COOLDOWN_SECONDS - (nowSec - latestCreated);
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: retryAfter,
      error: `Vui lòng đợi ${retryAfter} giây trước khi gửi lại mã OTP.`,
    };
  }

  // Invalidate previous unconsumed codes for same email + purpose
  for (const rec of inMemoryOtpStore.values()) {
    if (rec.email === email && rec.purpose === params.purpose && !rec.consumedAt) {
      rec.consumedAt = nowSec;
    }
  }

  const id = generateChallengeId();
  const code = generateSixDigitCode();
  const expiresAt = nowSec + STATIC_OTP_TTL_SECONDS;
  inMemoryOtpStore.set(id, {
    id,
    purpose: params.purpose,
    email,
    userId: params.userId ?? null,
    code,
    attempts: 0,
    maxAttempts: STATIC_OTP_MAX_ATTEMPTS,
    expiresAt,
    consumedAt: null,
    createdAt: nowSec,
  });

  return {
    ok: true,
    challengeId: id,
    code,
    expiresAt,
    expiresInSeconds: STATIC_OTP_TTL_SECONDS,
    resendCooldownSeconds: STATIC_OTP_COOLDOWN_SECONDS,
    maskedTarget: maskStaticEmail(email),
  };
}

export function verifyStaticOtpChallenge(params: {
  challengeId: string;
  code: string;
  purpose: StaticOtpPurpose;
  expectedEmail?: string;
  expectedUserId?: number;
  consume?: boolean;
}):
  | { ok: true; challengeId: string; email: string }
  | { ok: false; status: number; error: string; attemptsRemaining?: number } {
  const challengeId = String(params.challengeId || '').trim();
  const cleanCode = String(params.code || '').replace(/\D/g, '');
  if (!challengeId || cleanCode.length !== 6) {
    return { ok: false, status: 400, error: 'Vui lòng nhập đầy đủ mã OTP 6 chữ số.' };
  }

  const rec = inMemoryOtpStore.get(challengeId);
  if (!rec || rec.purpose !== params.purpose) {
    return { ok: false, status: 400, error: 'Phiên xác minh OTP không tồn tại. Vui lòng gửi lại mã.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (rec.consumedAt) {
    return { ok: false, status: 400, error: 'Mã OTP này đã được sử dụng hoặc đã bị thay thế.' };
  }
  if (rec.expiresAt < nowSec) {
    return { ok: false, status: 400, error: 'Mã OTP đã hết hạn (5 phút). Vui lòng gửi lại mã mới.' };
  }
  if (rec.attempts >= rec.maxAttempts) {
    return { ok: false, status: 429, error: 'Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã OTP mới.' };
  }

  if (params.expectedEmail && normalizeStaticOtpEmail(params.expectedEmail) !== rec.email) {
    return { ok: false, status: 400, error: 'Mã OTP không khớp với email đã nhập.' };
  }
  if (params.expectedUserId !== undefined && Number(rec.userId) !== Number(params.expectedUserId)) {
    return { ok: false, status: 403, error: 'Mã OTP không thuộc về tài khoản đang đăng nhập.' };
  }

  if (rec.code !== cleanCode) {
    rec.attempts += 1;
    const remaining = Math.max(0, rec.maxAttempts - rec.attempts);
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
    rec.consumedAt = nowSec;
  }

  return { ok: true, challengeId: rec.id, email: rec.email };
}
