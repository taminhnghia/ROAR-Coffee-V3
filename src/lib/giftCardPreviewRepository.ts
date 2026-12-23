/**
 * ROAR DOS 4.0 Beta 2 — Digital Gift Card Preview Repository (B03)
 *
 * Security & Reliability Principles:
 * - Strictly separates display code (`ROAR-GC-XXXX-XXXX`) from 128-bit CSPRNG access token.
 * - Never stores raw access tokens; persists SHA-256 hash only.
 * - Never treats matching email/phone alone as authentication proof.
 * - Enforces expiry, revocation, max message length, and max voice note size (512 KB).
 * - Explicitly discloses non-payment Preview/Demo nature (`hasPaymentValue: false`).
 * - Never weakens Firestore Security Rules (`firestore.rules` stays default-deny).
 */

export interface GiftCardPreviewRecord {
  cardCode: string;
  accessTokenHash: string;
  senderName: string;
  recipientName: string;
  message: string;
  theme: 'emerald_gold' | 'cream_gold' | 'obsidian_gold';
  nominalDisplayVnd: number;
  status: 'active' | 'expired' | 'revoked';
  hasVoiceNote: boolean;
  hasPaymentValue: false;
  commercialTransaction: false;
  previewOnly: true;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface IssueGiftPreviewInput {
  senderName: string;
  recipientName: string;
  message: string;
  theme?: 'emerald_gold' | 'cream_gold' | 'obsidian_gold';
  nominalDisplayVnd?: number;
  expiresInDays?: number;
  voiceNoteByteLength?: number;
}

export interface IssueGiftPreviewResult {
  record: GiftCardPreviewRecord;
  accessToken: string; // returned once at creation; never stored in plaintext
  storageMode: 'demo_isolated' | 'firebase_preview' | 'sqlite';
  persistentAcrossInstances: boolean;
  noticeVi: string;
}

export const GIFT_CARD_PREVIEW_LIMITS = {
  maxMessageLength: 320,
  maxNameLength: 80,
  maxVoiceNoteBytes: 520_000,
  maxRetentionDays: 90,
  defaultRetentionDays: 30,
  tokenEntropyBits: 128,
} as const;

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback pure-safe hash impossible for browser production (Web Crypto is always present in Node 22 & browsers)
  throw new Error('Web Crypto API is required to hash Gift Card access tokens safely.');
}

function generateRandomHex(byteLength: number): string {
  const buf = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  let diff = 0;
  for (let i = 0; i < aHex.length; i++) {
    diff |= aHex.charCodeAt(i) ^ bHex.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeText(raw: string, maxLen: number): string {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export interface GiftCardPreviewRepository {
  readonly mode: 'demo_isolated' | 'firebase_preview' | 'sqlite';
  issue(input: IssueGiftPreviewInput): Promise<IssueGiftPreviewResult>;
  lookup(cardCode: string, accessToken?: string): Promise<{
    found: boolean;
    record: Omit<GiftCardPreviewRecord, 'accessTokenHash'> | null;
    tokenAuthorized: boolean;
    effectiveStatus: 'active' | 'expired' | 'revoked' | 'not_found';
  }>;
  revoke(cardCode: string, accessToken: string): Promise<{ ok: boolean; reason?: string }>;
}

export function createIsolatedDemoGiftCardRepository(): GiftCardPreviewRepository {
  const store = new Map<string, GiftCardPreviewRecord>();

  return {
    mode: 'demo_isolated',
    async issue(input) {
      if ((input.voiceNoteByteLength || 0) > GIFT_CARD_PREVIEW_LIMITS.maxVoiceNoteBytes) {
        throw new Error('Lời nhắn thoại vượt quá giới hạn 512 KB.');
      }
      const partA = generateRandomHex(2).toUpperCase();
      const partB = generateRandomHex(2).toUpperCase();
      const cardCode = `ROAR-GC-${partA}-${partB}`;
      const accessToken = generateRandomHex(16); // 128-bit entropy
      const accessTokenHash = await sha256Hex(accessToken);

      const now = new Date();
      const days = Math.min(
        GIFT_CARD_PREVIEW_LIMITS.maxRetentionDays,
        Math.max(1, Math.floor(input.expiresInDays || GIFT_CARD_PREVIEW_LIMITS.defaultRetentionDays))
      );
      const expiresAt = new Date(now.getTime() + days * 86400_000).toISOString();

      const record: GiftCardPreviewRecord = {
        cardCode,
        accessTokenHash,
        senderName: sanitizeText(input.senderName, GIFT_CARD_PREVIEW_LIMITS.maxNameLength) || 'ROAR Guest',
        recipientName:
          sanitizeText(input.recipientName, GIFT_CARD_PREVIEW_LIMITS.maxNameLength) || 'Người nhận ROAR',
        message:
          sanitizeText(input.message, GIFT_CARD_PREVIEW_LIMITS.maxMessageLength) ||
          'Chúc bạn những tách cà phê đậm bản lĩnh cùng ROAR.',
        theme: input.theme || 'emerald_gold',
        nominalDisplayVnd: Math.min(10_000_000, Math.max(50_000, Math.round(input.nominalDisplayVnd || 200_000))),
        status: 'active',
        hasVoiceNote: Boolean(input.voiceNoteByteLength && input.voiceNoteByteLength > 0),
        hasPaymentValue: false,
        commercialTransaction: false,
        previewOnly: true,
        createdAt: now.toISOString(),
        expiresAt,
      };
      if (store.size >= 200) {
        const oldest = store.keys().next().value;
        if (oldest) store.delete(oldest);
      }
      store.set(cardCode, record);
      return {
        record,
        accessToken,
        storageMode: 'demo_isolated',
        persistentAcrossInstances: false,
        noticeVi:
          'Thẻ quà tặng Demo cô lập (không có giá trị thanh toán, không thu thập dữ liệu cá nhân thật, chỉ lưu tạm trong phiên hiện tại).',
      };
    },

    async lookup(cardCode, accessToken) {
      const normalized = cardCode.trim().toUpperCase();
      const found = store.get(normalized);
      if (!found) {
        return { found: false, record: null, tokenAuthorized: false, effectiveStatus: 'not_found' };
      }
      const isExpired = new Date(found.expiresAt).getTime() < Date.now();
      const effectiveStatus: 'active' | 'expired' | 'revoked' =
        found.status === 'revoked' ? 'revoked' : isExpired ? 'expired' : 'active';
      const tokenHash = accessToken ? await sha256Hex(accessToken.trim()) : '';
      const tokenAuthorized =
        effectiveStatus === 'active' &&
        Boolean(accessToken && accessToken.trim().length >= 32) &&
        timingSafeHexEqual(tokenHash, found.accessTokenHash);

      const { accessTokenHash: _omit, ...publicFields } = found;
      if (!tokenAuthorized) {
        return {
          found: true,
          record: {
            cardCode: publicFields.cardCode,
            senderName: '',
            recipientName: '',
            message: '',
            theme: publicFields.theme,
            nominalDisplayVnd: effectiveStatus === 'revoked' ? 0 : publicFields.nominalDisplayVnd,
            status: effectiveStatus,
            hasVoiceNote: false,
            hasPaymentValue: false,
            commercialTransaction: false,
            previewOnly: true,
            createdAt: publicFields.createdAt,
            expiresAt: publicFields.expiresAt,
            ...(publicFields.revokedAt ? { revokedAt: publicFields.revokedAt } : {}),
          },
          tokenAuthorized: false,
          effectiveStatus,
        };
      }
      return {
        found: true,
        record: {
          ...publicFields,
          status: effectiveStatus,
          message: publicFields.message,
          hasVoiceNote: publicFields.hasVoiceNote,
        },
        tokenAuthorized: true,
        effectiveStatus,
      };
    },

    async revoke(cardCode, accessToken) {
      const normalized = cardCode.trim().toUpperCase();
      const found = store.get(normalized);
      if (!found) return { ok: false, reason: 'Không tìm thấy thẻ.' };
      if (!accessToken || accessToken.trim().length < 32) {
        return { ok: false, reason: 'Thiếu accessToken 128-bit hợp lệ.' };
      }
      const hash = await sha256Hex(accessToken.trim());
      if (!timingSafeHexEqual(hash, found.accessTokenHash)) {
        return { ok: false, reason: 'accessToken không khớp.' };
      }
      found.status = 'revoked';
      found.revokedAt = new Date().toISOString();
      found.hasVoiceNote = false;
      found.message = '';
      return { ok: true };
    },
  };
}
