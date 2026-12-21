import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';

interface StoredGiftCard {
  id: number;
  card_code: string;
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
  status: string;
  expires_at: string;
  created_at: string;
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
  var __ROAR_VERCEL_GIFT_CARDS__: Map<string, StoredGiftCard> | undefined;
}

function getGiftStore(): Map<string, StoredGiftCard> {
  if (!globalThis.__ROAR_VERCEL_GIFT_CARDS__) {
    globalThis.__ROAR_VERCEL_GIFT_CARDS__ = new Map<string, StoredGiftCard>();
  }
  return globalThis.__ROAR_VERCEL_GIFT_CARDS__;
}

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
      if (raw.length > 1_200_000) reject(new Error('PAYLOAD_TOO_LARGE'));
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

function cleanText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const issueRateBucket = new Map<string, number[]>();
const ISSUE_WINDOW_MS = 10 * 60 * 1000;
const ISSUE_MAX_REQ = 15;

function isIssueRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (issueRateBucket.get(ip) || []).filter((ts) => now - ts < ISSUE_WINDOW_MS);
  if (prev.length >= ISSUE_MAX_REQ) {
    issueRateBucket.set(ip, prev);
    return true;
  }
  prev.push(now);
  issueRateBucket.set(ip, prev);
  if (issueRateBucket.size > 500) {
    const oldest = issueRateBucket.keys().next().value;
    if (oldest) issueRateBucket.delete(oldest);
  }
  return false;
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
  if (isIssueRateLimited(ip)) {
    sendJson(res, 429, { error: 'Quá nhiều yêu cầu phát hành thẻ quà tặng mẫu. Vui lòng thử lại sau.' });
    return;
  }

  let body: any;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 413, { error: 'Dữ liệu thẻ quà tặng vượt quá giới hạn cho phép.' });
    return;
  }

  const recipientName = cleanText(body?.recipientName, 80) || 'Người nhận ROAR';
  const senderName = cleanText(body?.senderName || body?.buyerName, 80) || 'ROAR Member';
  const recipientContact = cleanText(body?.recipientContact || body?.recipientEmail, 120);
  const amountVnd = Math.min(10_000_000, Math.max(50_000, Math.round(Number(body?.amountVnd || 200_000) / 1000) * 1000));
  const theme = cleanText(body?.theme || body?.skin, 40) || 'emerald_gold';
  const message =
    cleanText(body?.message, 320) || 'Chúc bạn những tách cà phê Cao Nguyên trọn vị cùng ROAR!';

  const rawVoice = typeof body?.voiceNoteData === 'string' && body.voiceNoteData.startsWith('data:audio/')
    ? body.voiceNoteData.slice(0, 520_000)
    : undefined;
  const voiceDurationSec = rawVoice ? Math.min(30, Math.max(1, Number(body?.voiceDurationSec || 5))) : 0;

  const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
  const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
  const cardCode = `ROAR-GC-${partA}-${partB}`;
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10);

  const card: StoredGiftCard = {
    id: Date.now(),
    card_code: cardCode,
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
        txn_type: 'issue',
        amount_vnd: amountVnd,
        note: `Phát hành bởi ${senderName} cho ${recipientName}`,
        created_at: nowIso,
      },
    ],
  };

  const store = getGiftStore();
  if (store.size > 300) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(cardCode, card);

  sendJson(res, 201, {
    ok: true,
    card,
    linkedGiftId: `GIFT-${partA}${partB}`,
    previewMode: true,
    persistent: false,
    commercialTransaction: false,
    noticeVi:
      'Chế độ Preview/Demo trên Vercel: thẻ quà tặng số lưu tạm trong bộ nhớ serverless và sẽ mất khi instance khởi động lại. Không dùng cho giao dịch thương mại thật.',
  });
}
