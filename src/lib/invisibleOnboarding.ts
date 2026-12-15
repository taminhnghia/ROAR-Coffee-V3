import type { AuthUser } from '../context/StoreContext';
import type { IssuedMemberCardRecord } from '../components/RoarMemberCardVisual';

const DEVICE_KEY_STORAGE = 'roar_invisible_device_key_v1';
const LOCAL_CARDS_KEY = 'roar_issued_cards_cache_v1';
const MANUAL_LOGOUT_KEY = 'roar_invisible_manual_logout_v1';

export const INVISIBLE_MEMBER_EVENT = 'roar:invisible-member-activated';

export interface InvisibleOnboardingResponse {
  ok: boolean;
  isNewMember?: boolean;
  resumed?: boolean;
  alreadyMember?: boolean;
  token?: string;
  promoCode?: string;
  promotionsUrl?: string;
  card?: IssuedMemberCardRecord | null;
  inviter?: {
    fullName: string;
    referralCode: string;
    tier?: string;
  } | null;
  user?: AuthUser;
  error?: string;
}

export function getOrCreateInvisibleDeviceKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY_STORAGE);
    if (existing && /^[a-zA-Z0-9_-]{16,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(DEVICE_KEY_STORAGE, generated);
    return generated;
  } catch {
    return '';
  }
}

export function markInvisibleManualLogout(): void {
  try {
    window.sessionStorage.setItem(MANUAL_LOGOUT_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export function clearInvisibleManualLogout(): void {
  try {
    window.sessionStorage.removeItem(MANUAL_LOGOUT_KEY);
  } catch {
    // ignore
  }
}

export function hasManualLogoutInSession(): boolean {
  try {
    return Boolean(window.sessionStorage.getItem(MANUAL_LOGOUT_KEY));
  } catch {
    return false;
  }
}

export function isInvisibleAutoAccount(user: AuthUser | null | undefined): boolean {
  if (!user) return false;
  const email = String(user.email || '').toLowerCase();
  return email.startsWith('qr-') && email.endsWith('@member.roarcoffee.vn');
}

export function cacheIssuedMemberCard(card: IssuedMemberCardRecord | null | undefined): void {
  if (!card || typeof window === 'undefined') return;
  try {
    const existing = JSON.parse(window.localStorage.getItem(LOCAL_CARDS_KEY) || '[]');
    const next = [
      card,
      ...(Array.isArray(existing) ? existing.filter((c: any) => c?.card_number !== card.card_number) : []),
    ];
    window.localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(next.slice(0, 10)));
  } catch {
    // ignore
  }
}

export function sanitizeReferralCode(raw: string | null | undefined): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

/**
 * Recognizes ROAR invite / instant-join QR payloads from camera scanners:
 * - Full URLs like https://roarcoffee.vn/moi-ban?ref=ROAR-ABC123&qr=1
 * - Paths like /invite/ROAR-ABC123, /ref/ROAR-ABC123, /qr/ROAR-ABC123, /join
 * - Direct referral or member codes like ROAR-ABC123 or RC-MEM-123456
 */
export function parseRoarOnboardingQrPayload(raw: string): {
  isOnboardingQr: boolean;
  referralCode: string;
} {
  const clean = String(raw || '').trim();
  if (!clean) return { isOnboardingQr: false, referralCode: '' };

  // Direct referral code
  if (/^ROAR-[A-Z0-9]{4,12}$/i.test(clean) || /^RC-(?:MEM|B2B)-[0-9]{5,8}$/i.test(clean)) {
    return { isOnboardingQr: true, referralCode: sanitizeReferralCode(clean) };
  }

  // URL or relative path
  try {
    const parsed = /^https?:\/\//i.test(clean)
      ? new URL(clean)
      : clean.startsWith('/')
      ? new URL(clean, 'https://roarcoffee.vn')
      : null;
    if (parsed) {
      const path = parsed.pathname.toLowerCase();
      const refParam = sanitizeReferralCode(
        parsed.searchParams.get('ref') || parsed.searchParams.get('invite') || ''
      );
      const hasJoinFlag =
        parsed.searchParams.get('qr') === '1' ||
        parsed.searchParams.get('join') === '1' ||
        parsed.searchParams.get('autojoin') === '1';

      const pathCodeMatch = parsed.pathname.match(/\/(?:invite|ref|qr|join)\/([A-Za-z0-9_-]{4,32})/i);
      const pathCode = sanitizeReferralCode(pathCodeMatch?.[1] || '');

      const isOnboardingPath =
        /^\/(?:vi\/|en\/)?(?:moi-ban|invite|ref|qr|join|thanh-vien-nhanh)(?:\/|$)/i.test(path);

      if (isOnboardingPath || hasJoinFlag || pathCode) {
        return {
          isOnboardingQr: true,
          referralCode: pathCode || refParam,
        };
      }
    }
  } catch {
    // ignore invalid URL
  }

  return { isOnboardingQr: false, referralCode: '' };
}

export async function executeInvisibleOnboarding(
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  options: {
    referralCode?: string;
    sourceChannel?: string;
    preferredName?: string;
  } = {}
): Promise<InvisibleOnboardingResponse> {
  clearInvisibleManualLogout();
  const deviceKey = getOrCreateInvisibleDeviceKey();
  const referralCode = sanitizeReferralCode(options.referralCode);

  const res = await apiFetch('/api/onboarding/invisible', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      referralCode,
      deviceKey,
      sourceChannel: options.sourceChannel || 'one_click',
      preferredName: options.preferredName || '',
    }),
  });
  const data = (await res.json().catch(() => ({}))) as InvisibleOnboardingResponse;
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Không thể kích hoạt thành viên nhanh lúc này.' };
  }
  if (data.card) {
    cacheIssuedMemberCard(data.card);
  }
  return data;
}

export function emitInvisibleMemberActivated(detail: InvisibleOnboardingResponse): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(INVISIBLE_MEMBER_EVENT, { detail }));
}
