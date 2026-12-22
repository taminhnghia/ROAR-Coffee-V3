import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Consolidated Vercel Serverless Function: /api/gift/digital-cards
 * Supports:
 * - POST /api/gift/digital-cards?action=issue   (aliased from /api/gift/digital-cards/issue)
 * - POST /api/gift/digital-cards?action=lookup  (aliased from /api/gift/digital-cards/lookup)
 * - POST /api/gift/digital-cards?action=revoke  (aliased from /api/gift/digital-cards/revoke)
 *
 * Security & Honesty Posture (ROAR DOS 4.0 Beta 2 — B03):
 * - Separates human-readable display code (`ROAR-GC-XXXX-XXXX`) from a 128-bit CSPRNG access token.
 * - Only stores SHA-256 hash of the access token; verifies via `crypto.timingSafeEqual`.
 * - NEVER treats matching email/phone alone as authentication for PII or voice notes.
 * - Enforces expiry, token revocation, payload bounds (<= 512 KB voice note), and retention cap.
 * - Explicitly discloses non-payment Preview/Demo status (`hasPaymentValue: false, persistent: false`).
 * - Firestore direct writes remain default-deny unless authenticated under owner/creator rules.
 */

export interface StoredPreviewGiftCard {
  id: number;
  card_code: string;
  access_token_hash: string;
  buyer_name: string;
  sender_name: string;
  recipient_name: string;
  recipient_email: string;
  recipient_contact: string;
  skin: string;
  theme: string;
  message: string;
  amount_vnd: number;
  initial_balance_vnd: number;
  remaining_balance_vnd: number;
  status: 'active' | 'expired' | 'revoked';
  expires_at: string;
  created_at: string;
  revoked_at?: string;
  voice_note_data?: string;
  voice_duration_sec?: number;
  transactions: Array<{
    txn_type: string;
    amount_vnd: number;
    note: string;
    created_at: string;
  }>;
}

declare global {
  // eslint-disable-next-line no-var
  var __ROAR_VERCEL_GIFT_CARDS_V2__: Map<string, StoredPreviewGiftCard> | undefined;
}

const MAX_STORE_ITEMS = 300;
const MAX_VOICE_DATA_BYTES = 520_000;
const DEFAULT_RETENTION_DAYS = 30;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const ISSUE_MAX_REQ = 15;
const LOOKUP_MAX_REQ = 30;

const rateBuckets = new Map<string, number[]>();

function getGiftStore(): Map<string, StoredPreviewGiftCard> {
  if (!globalThis.__ROAR_VERCEL_GIFT_CARDS_V2__) {
    globalThis.__ROAR_VERCEL_GIFT_CARDS_V2__ = new Map<string, StoredPreviewGiftCard>();
  }
  return globalThis.__ROAR_VERCEL_GIFT_CARDS_V2__;
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

function verifyTokenHash(rawToken: string, storedHash: string): boolean {
  const clean = rawToken.trim();
  if (!clean || clean.length < 32 || !storedHash) return false;
  const computed = hashToken(clean);
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function isRateLimited(bucketKey: string, maxReq: number): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= maxReq) {
    rateBuckets.set(bucketKey, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(bucketKey, prev);
  if (rateBuckets.size > 1000) {
    const oldest = rateBuckets.keys().next().value;
    if (oldest) rateBuckets.delete(oldest);
  }
  return false;
}

function readJsonBody(req: IncomingMessage, maxBytes: number): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const anyReq = req as IncomingMessage & { body?: unknown };
    if (anyReq.body && typeof anyReq.body === 'object') {
      resolve(anyReq.body as Record<string, unknown>);
      return;
    }
    let raw = '';
    req.on('data', (chunk: Buffer | string) => {
      raw += chunk;
      if (raw.length > maxBytes) reject(new Error('PAYLOAD_TOO_LARGE'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function cleanText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function maskContact(value: string): string {
  const v = String(value || '').trim();
  if (!v) return '';
  if (v.includes('@')) {
    const [name, domain] = v.split('@');
    return `${name.slice(0, 2)}***@${domain}`;
  }
  return v.length <= 4 ? '***' : `${v.slice(0, 2)}***${v.slice(-2)}`;
}

function resolveAction(req: IncomingMessage): 'issue' | 'lookup' | 'revoke' | 'invalid' {
  const rawUrl = String(req.url || '/api/gift/digital-cards');
  try {
    const parsed = new URL(rawUrl, 'https://roarcoffee.vn');
    const qAction = String(parsed.searchParams.get('action') || '').trim().toLowerCase();
    if (qAction === 'issue' || qAction === 'lookup' || qAction === 'revoke') {
      return qAction;
    }
    const p = parsed.pathname.toLowerCase();
    if (p.endsWith('/issue')) return 'issue';
    if (p.endsWith('/lookup')) return 'lookup';
    if (p.endsWith('/revoke')) return 'revoke';
  } catch {
    return 'invalid';
  }
  return 'invalid';
}

function getClientIp(req: IncomingMessage): string {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      endpoint: '/api/gift/digital-cards',
      actions: ['issue', 'lookup', 'revoke'],
      previewMode: true,
      persistent: false,
      hasPaymentValue: false,
      firestoreStatus: 'default_deny_owner_auth_required',
    });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const action = resolveAction(req);
  const ip = getClientIp(req);

  if (action === 'issue') {
    if (isRateLimited(`issue:${ip}`, ISSUE_MAX_REQ)) {
      sendJson(res, 429, { error: 'Quá nhiều yêu cầu phát hành thẻ quà tặng mẫu. Vui lòng thử lại sau.' });
      return;
    }
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req, 1_200_000);
    } catch {
      sendJson(res, 413, { error: 'Dữ liệu thẻ quà tặng vượt quá giới hạn cho phép.' });
      return;
    }

    const recipientName = cleanText(body.recipientName, 80) || 'Người nhận ROAR';
    const senderName = cleanText(body.senderName || body.buyerName, 80) || 'ROAR Member';
    const recipientContact = cleanText(body.recipientContact || body.recipientEmail, 120);
    const amountVnd = Math.min(
      10_000_000,
      Math.max(50_000, Math.round(Number(body.amountVnd || 200_000) / 1000) * 1000)
    );
    const theme = cleanText(body.theme || body.skin, 40) || 'emerald_gold';
    const message =
      cleanText(body.message, 320) || 'Chúc bạn những tách cà phê Cao Nguyên trọn vị cùng ROAR!';

    const rawVoice =
      typeof body.voiceNoteData === 'string' &&
      body.voiceNoteData.startsWith('data:audio/') &&
      body.voiceNoteData.length <= MAX_VOICE_DATA_BYTES
        ? body.voiceNoteData
        : undefined;
    const voiceDurationSec = rawVoice ? Math.min(30, Math.max(1, Number(body.voiceDurationSec || 5))) : 0;

    // Separate display code from high-entropy 128-bit access token (SHA-256 hashed at rest)
    const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
    const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
    const cardCode = `ROAR-GC-${partA}-${partB}`;
    const accessToken = crypto.randomBytes(16).toString('hex'); // 128-bit entropy
    const accessTokenHash = hashToken(accessToken);

    const nowIso = new Date().toISOString();
    const expiresDays = Math.min(90, Math.max(1, Math.floor(Number(body.expiresInDays || DEFAULT_RETENTION_DAYS))));
    const expiresAt = new Date(Date.now() + expiresDays * 86400_000).toISOString();

    const card: StoredPreviewGiftCard = {
      id: Date.now(),
      card_code: cardCode,
      access_token_hash: accessTokenHash,
      buyer_name: senderName,
      sender_name: senderName,
      recipient_name: recipientName,
      recipient_email: recipientContact,
      recipient_contact: recipientContact,
      skin: theme,
      theme,
      message,
      amount_vnd: amountVnd,
      initial_balance_vnd: amountVnd,
      remaining_balance_vnd: amountVnd,
      status: 'active',
      expires_at: expiresAt,
      created_at: nowIso,
      ...(rawVoice ? { voice_note_data: rawVoice, voice_duration_sec: voiceDurationSec } : {}),
      transactions: [
        {
          txn_type: 'issue_demo_preview',
          amount_vnd: amountVnd,
          note: `Phát hành mẫu (không giá trị thanh toán) bởi ${senderName} cho ${recipientName}`,
          created_at: nowIso,
        },
      ],
    };

    const store = getGiftStore();
    if (store.size >= MAX_STORE_ITEMS) {
      const oldestKey = store.keys().next().value;
      if (oldestKey) store.delete(oldestKey);
    }
    store.set(cardCode, card);

    const { access_token_hash: _omitHash, ...publicCard } = card;
    sendJson(res, 201, {
      ok: true,
      card: publicCard,
      accessToken, // returned once on issue — store securely, never derivable from card_code
      tokenEntropyBits: 128,
      linkedGiftId: `GIFT-${partA}${partB}`,
      hasPaymentValue: false,
      previewMode: true,
      persistent: false,
      commercialTransaction: false,
      retentionDays: expiresDays,
      noticeVi:
        'Chế độ Preview/Demo trên Vercel: thẻ quà tặng số chỉ lưu tạm tối đa 30 ngày trong bộ nhớ phiên, không có giá trị thanh toán và sẽ mất khi instance khởi động lại. Mã hiển thị tách biệt với accessToken 128-bit.',
    });
    return;
  }

  if (action === 'lookup') {
    if (isRateLimited(`lookup:${ip}`, LOOKUP_MAX_REQ)) {
      sendJson(res, 429, { error: 'Quá nhiều yêu cầu tra cứu. Vui lòng thử lại sau ít phút.' });
      return;
    }
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req, 100_000);
    } catch {
      sendJson(res, 400, { error: 'Yêu cầu không hợp lệ.' });
      return;
    }

    const code = String(body.cardCode || '').trim().toUpperCase().slice(0, 40);
    if (!code) {
      sendJson(res, 400, { error: 'Vui lòng nhập mã thẻ quà tặng.' });
      return;
    }

    const store = getGiftStore();
    const card = store.get(code);
    if (!card) {
      sendJson(res, 404, { error: 'Không tìm thấy mã Thẻ Quà Tặng ROAR này trên phiên hiện tại.' });
      return;
    }

    const isExpired = new Date(card.expires_at).getTime() < Date.now();
    const effectiveStatus = card.status === 'revoked' ? 'revoked' : isExpired ? 'expired' : 'active';

    // B03 strict auth: ONLY a valid 128-bit accessToken unlocks contact info & voice notes.
    // Matching email or phone alone is explicitly NOT accepted as proof of identity.
    const suppliedToken = String(
      body.accessToken || req.headers['x-gift-token'] || ''
    ).trim();
    const isTokenAuthorized =
      effectiveStatus === 'active' && verifyTokenHash(suppliedToken, card.access_token_hash);

    if (isTokenAuthorized) {
      const { access_token_hash: _omitHash, ...fullCard } = card;
      sendJson(res, 200, {
        ok: true,
        card: { ...fullCard, status: effectiveStatus },
        tokenAuthorized: true,
        hasPaymentValue: false,
        previewMode: true,
        persistent: false,
        commercialTransaction: false,
        firestoreStatus: 'default_deny_owner_auth_required',
        noticeVi:
          'Xác thực accessToken 128-bit thành công. Đây là thẻ Demo/Preview tạm thời, không có giá trị thanh toán.',
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      card: {
        id: card.id,
        card_code: card.card_code,
        sender_name: card.sender_name,
        recipient_name: card.recipient_name,
        recipient_email: maskContact(card.recipient_email),
        recipient_contact: maskContact(card.recipient_contact),
        skin: card.skin,
        theme: card.theme,
        message: effectiveStatus === 'revoked' ? 'Thẻ quà tặng này đã bị thu hồi.' : card.message,
        amount_vnd: card.amount_vnd,
        remaining_balance_vnd: effectiveStatus === 'revoked' ? 0 : card.remaining_balance_vnd,
        status: effectiveStatus,
        expires_at: card.expires_at,
        created_at: card.created_at,
        has_voice_note: Boolean(card.voice_note_data) && effectiveStatus === 'active',
        privacyRedacted: true,
      },
      tokenAuthorized: false,
      hasPaymentValue: false,
      previewMode: true,
      persistent: false,
      commercialTransaction: false,
      firestoreStatus: 'default_deny_owner_auth_required',
      noticeVi:
        'Email/SĐT trùng khớp không được dùng làm bằng chứng xác thực. Cần accessToken 128-bit hợp lệ để xem lời nhắn thoại và thông tin liên hệ.',
    });
    return;
  }

  if (action === 'revoke') {
    if (isRateLimited(`revoke:${ip}`, LOOKUP_MAX_REQ)) {
      sendJson(res, 429, { error: 'Quá nhiều yêu cầu thu hồi thẻ. Vui lòng thử lại sau ít phút.' });
      return;
    }
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req, 50_000);
    } catch {
      sendJson(res, 400, { error: 'Yêu cầu thu hồi không hợp lệ.' });
      return;
    }
    const code = String(body.cardCode || '').trim().toUpperCase().slice(0, 40);
    const suppliedToken = String(body.accessToken || req.headers['x-gift-token'] || '').trim();
    const card = getGiftStore().get(code);
    if (!card) {
      sendJson(res, 404, { error: 'Không tìm thấy mã thẻ.' });
      return;
    }
    if (!verifyTokenHash(suppliedToken, card.access_token_hash)) {
      sendJson(res, 403, { error: 'Forbidden: accessToken 128-bit không hợp lệ để thu hồi thẻ.' });
      return;
    }
    card.status = 'revoked';
    card.revoked_at = new Date().toISOString();
    card.remaining_balance_vnd = 0;
    card.voice_note_data = undefined;
    card.recipient_email = '';
    card.recipient_contact = '';
    card.transactions.push({
      txn_type: 'revoke',
      amount_vnd: 0,
      note: 'Đã thu hồi thẻ quà tặng & xóa dữ liệu cá nhân/thoại liên quan.',
      created_at: card.revoked_at,
    });
    sendJson(res, 200, {
      ok: true,
      cardCode: code,
      status: 'revoked',
      revokedAt: card.revoked_at,
      previewMode: true,
    });
    return;
  }

  sendJson(res, 400, { error: 'Action không hợp lệ. Hỗ trợ: issue, lookup, revoke.' });
}
