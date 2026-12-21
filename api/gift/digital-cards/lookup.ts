import type { IncomingMessage, ServerResponse } from 'http';

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const anyReq = req as IncomingMessage & { body?: any };
    if (anyReq.body && typeof anyReq.body === 'object') {
      resolve(anyReq.body);
      return;
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) reject(new Error('PAYLOAD_TOO_LARGE'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

const lookupRateBucket = new Map<string, number[]>();
const LOOKUP_WINDOW_MS = 10 * 60 * 1000;
const LOOKUP_MAX_REQ = 30;

function isLookupRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (lookupRateBucket.get(ip) || []).filter((ts) => now - ts < LOOKUP_WINDOW_MS);
  if (prev.length >= LOOKUP_MAX_REQ) {
    lookupRateBucket.set(ip, prev);
    return true;
  }
  prev.push(now);
  lookupRateBucket.set(ip, prev);
  if (lookupRateBucket.size > 500) {
    const oldest = lookupRateBucket.keys().next().value;
    if (oldest) lookupRateBucket.delete(oldest);
  }
  return false;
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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  if (isLookupRateLimited(ip)) {
    sendJson(res, 429, { error: 'Quá nhiều yêu cầu tra cứu. Vui lòng thử lại sau ít phút.' });
    return;
  }

  let body: any;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Yêu cầu không hợp lệ.' });
    return;
  }

  const code = String(body?.cardCode || '').trim().toUpperCase().slice(0, 40);
  if (!code) {
    sendJson(res, 400, { error: 'Vui lòng nhập mã thẻ quà tặng.' });
    return;
  }

  const store = globalThis.__ROAR_VERCEL_GIFT_CARDS__;
  const card = store?.get(code);
  if (!card) {
    sendJson(res, 404, { error: 'Không tìm thấy mã Thẻ Quà Tặng ROAR này trên phiên hiện tại.' });
    return;
  }

  // Privacy guard (C04): only expose recipient email/contact & voice note when caller proves contact match
  const verifyContact = String(body?.verifyContact || body?.recipientContact || body?.recipientEmail || '')
    .trim()
    .toLowerCase();
  const storedContact = String(card.recipient_contact || card.recipient_email || '').trim().toLowerCase();
  const isContactVerified = Boolean(verifyContact && storedContact && verifyContact === storedContact);

  const safeCard = isContactVerified
    ? card
    : {
        id: card.id,
        card_code: card.card_code,
        sender_name: card.sender_name,
        recipient_name: card.recipient_name,
        recipient_email: maskContact(card.recipient_email),
        recipient_contact: maskContact(card.recipient_contact),
        skin: card.skin,
        theme: card.theme,
        message: card.message,
        amount_vnd: card.amount_vnd,
        remaining_balance_vnd: card.remaining_balance_vnd,
        status: card.status,
        expires_at: card.expires_at,
        created_at: card.created_at,
        has_voice_note: Boolean(card.voice_note_data),
        privacyRedacted: true,
      };

  sendJson(res, 200, {
    ok: true,
    card: safeCard,
    contactVerified: isContactVerified,
    previewMode: true,
    persistent: false,
    firestoreStatus: 'deferred_default_deny_rules',
    noticeVi:
      'Dữ liệu thẻ quà tặng đang ở chế độ Preview/Demo tạm thời trên bộ nhớ serverless (không ghi Firestore mở). Thông tin liên hệ và lời nhắn thoại được ẩn khi chưa xác minh người nhận.',
  });
}
