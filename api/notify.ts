import type { IncomingMessage, ServerResponse } from 'http';

type NotifyEventType = 'order' | 'wallet_topup' | 'wallet_withdraw' | 'inquiry' | 'payment_confirmed';

interface NotifyPayload {
  eventType: NotifyEventType;
  reference?: string;
  title?: string;
  customerName?: string;
  contact?: string;
  amountVnd?: number;
  summary?: string;
}

const ALLOWED_EVENTS = new Set<NotifyEventType>([
  'order',
  'wallet_topup',
  'wallet_withdraw',
  'inquiry',
  'payment_confirmed',
]);

// Best-effort in-memory sliding window rate limiter per warm serverless instance
const rateBucket = new Map<string, number[]>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQ = 20;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (rateBucket.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQ) {
    rateBucket.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBucket.set(ip, prev);
  if (rateBucket.size > 500) {
    const oldestKey = rateBucket.keys().next().value;
    if (oldestKey) rateBucket.delete(oldestKey);
  }
  return false;
}

function escapeHtml(raw: unknown, maxLen = 400): string {
  return String(raw ?? '')
    .trim()
    .slice(0, maxLen)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVnd(amount: unknown): string {
  const n = Math.round(Number(amount || 0));
  if (!Number.isFinite(n) || n <= 0) return '';
  return `${n.toLocaleString('vi-VN')}₫`;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const alreadyParsed = (req as unknown as { body?: unknown }).body;
  if (alreadyParsed && typeof alreadyParsed === 'object') {
    return alreadyParsed as Record<string, unknown>;
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 16 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function buildNotificationCopy(body: NotifyPayload) {
  const badgeMap: Record<NotifyEventType, string> = {
    order: 'ĐƠN HÀNG MỚI',
    wallet_topup: 'YÊU CẦU NẠP VÍ ROAR',
    wallet_withdraw: 'YÊU CẦU RÚT VÍ ROAR',
    inquiry: 'LIÊN HỆ / B2B MỚI',
    payment_confirmed: 'KHÁCH BÁO ĐÃ CHUYỂN KHOẢN',
  };

  const badge = badgeMap[body.eventType];
  const ref = escapeHtml(body.reference || 'N/A', 64);
  const title = escapeHtml(body.title || badge, 140);
  const customer = escapeHtml(body.customerName || 'Khách hàng ROAR', 120);
  const contact = escapeHtml(body.contact || '—', 140);
  const amount = formatVnd(body.amountVnd);
  const summary = escapeHtml(body.summary || '', 600);
  const timeVn = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

  const telegramLines = [
    `<b>ROAR COFFEE® · ${badge}</b>`,
    `<b>Tiêu đề:</b> ${title}`,
    `<b>Mã tham chiếu:</b> <code>${ref}</code>`,
    `<b>Khách hàng:</b> ${customer}`,
    `<b>Liên hệ:</b> ${contact}`,
    amount ? `<b>Số tiền:</b> <b>${amount}</b>` : '',
    summary ? `<b>Chi tiết:</b> ${summary}` : '',
    `<i>Thời gian: ${timeVn} · Mở /admin để xử lý</i>`,
  ].filter(Boolean);

  const emailSubject = `[ROAR COFFEE] ${badge} · ${String(body.reference || '').slice(0, 48)}`;
  const emailHtml = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F8F5EF;padding:20px;border-radius:12px;border:1px solid #d9d3c7;">
      <div style="background:#003D25;color:#F8F5EF;padding:14px 18px;border-radius:8px;">
        <div style="font-size:11px;letter-spacing:1.4px;color:#C6A667;font-weight:700;">ROAR COFFEE® PRODUCTION ALERT</div>
        <h2 style="margin:6px 0 0;font-size:18px;">${badge}</h2>
      </div>
      <div style="background:#FFFFFF;padding:16px 18px;border-radius:8px;margin-top:12px;font-size:14px;line-height:1.6;color:#202020;">
        <p style="margin:4px 0;"><strong>Tiêu đề:</strong> ${title}</p>
        <p style="margin:4px 0;"><strong>Mã tham chiếu:</strong> <code>${ref}</code></p>
        <p style="margin:4px 0;"><strong>Khách hàng:</strong> ${customer}</p>
        <p style="margin:4px 0;"><strong>Liên hệ:</strong> ${contact}</p>
        ${amount ? `<p style="margin:4px 0;"><strong>Số tiền:</strong> <span style="color:#00552B;font-weight:700;">${amount}</span></p>` : ''}
        ${summary ? `<p style="margin:8px 0 0;padding:10px;background:#F8F5EF;border-radius:6px;">${summary}</p>` : ''}
        <p style="margin:12px 0 0;font-size:12px;color:#666;">Thời gian: ${timeVn} — Mở trang quản trị https://roarcoffee.vn/admin để duyệt và xử lý.</p>
      </div>
    </div>
  `;

  return { telegramText: telegramLines.join('\n'), emailSubject, emailHtml };
}

export async function dispatchAdminNotification(rawBody: Record<string, unknown>) {
  const eventType = String(rawBody.eventType || '') as NotifyEventType;
  if (!ALLOWED_EVENTS.has(eventType)) {
    return { status: 400, payload: { ok: false, error: 'Invalid eventType' } };
  }

  const parsed: NotifyPayload = {
    eventType,
    reference: String(rawBody.reference || '').slice(0, 64),
    title: String(rawBody.title || '').slice(0, 140),
    customerName: String(rawBody.customerName || '').slice(0, 120),
    contact: String(rawBody.contact || '').slice(0, 140),
    amountVnd: Number(rawBody.amountVnd || 0),
    summary: String(rawBody.summary || '').slice(0, 600),
  };

  const { telegramText, emailSubject, emailHtml } = buildNotificationCopy(parsed);
  const delivered = { telegram: false, email: false };

  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (tgToken && tgChatId) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: telegramText,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });
      delivered.telegram = res.ok;
    } catch {
      delivered.telegram = false;
    }
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const defaultSyncEmails = ['roarcoffee.vn@gmail.com', 'taminhnghia.com@gmail.com'];
  const envEmails = `${process.env.ADMIN_NOTIFY_EMAIL || ''},${process.env.B2B_NOTIFY_EMAIL || ''}`
    .split(/[;,\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  const adminEmails = Array.from(new Set([...defaultSyncEmails, ...envEmails]));
  const emailFrom = (process.env.EMAIL_FROM || 'ROAR COFFEE <orders@roarcoffee.vn>').trim();
  if (resendKey && adminEmails.length > 0) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: emailFrom,
          to: adminEmails,
          subject: emailSubject,
          html: emailHtml,
        }),
      });
      delivered.email = res.ok;
    } catch {
      delivered.email = false;
    }
  }

  return { status: 200, payload: { ok: true, delivered, recipients: adminEmails.length } };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(ip)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ ok: false, error: 'Too many requests' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await dispatchAdminNotification(body);
    res.statusCode = result.status;
    res.end(JSON.stringify(result.payload));
  } catch {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Invalid request payload' }));
  }
}
