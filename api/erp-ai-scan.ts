import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';

type Req = IncomingMessage & { body?: unknown; method?: string };
type Res = ServerResponse & {
  status?: (code: number) => Res;
  json?: (payload: unknown) => void;
};

function sendJson(res: Res, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readBody(req: Req): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const scanRateBucket = new Map<string, number[]>();
const SCAN_RATE_WINDOW_MS = 10 * 60 * 1000;
const SCAN_RATE_MAX_REQ = 15;

function isScanRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (scanRateBucket.get(ip) || []).filter((ts) => now - ts < SCAN_RATE_WINDOW_MS);
  if (prev.length >= SCAN_RATE_MAX_REQ) {
    scanRateBucket.set(ip, prev);
    return true;
  }
  prev.push(now);
  scanRateBucket.set(ip, prev);
  if (scanRateBucket.size > 500) {
    const oldestKey = scanRateBucket.keys().next().value;
    if (oldestKey) scanRateBucket.delete(oldestKey);
  }
  return false;
}

function isAllowedOrigin(req: Req): boolean {
  const origin = String(req.headers.origin || '').trim();
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export default async function handler(req: Req, res: Res): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  if (!isAllowedOrigin(req)) {
    sendJson(res, 403, { error: 'Forbidden origin' });
    return;
  }

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  if (isScanRateLimited(ip)) {
    sendJson(res, 429, { error: 'Quá nhiều yêu cầu quét chứng từ. Vui lòng thử lại sau ít phút.' });
    return;
  }

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ. Vui lòng thiết lập trong Settings > Secrets.',
    });
    return;
  }

  try {
    const body = await readBody(req);
    const dataUrl = String(body.dataUrl || body.imageBase64 || '').trim();
    const docType = String(body.docType || 'invoice').trim();
    if (!dataUrl || dataUrl.length < 32) {
      sendJson(res, 400, { error: 'Vui lòng tải lên ảnh hóa đơn hoặc ủy nhiệm chi hợp lệ.' });
      return;
    }

    let mimeType = String(body.mimeType || 'image/jpeg').trim().toLowerCase();
    let base64Data = dataUrl;
    const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl);
    if (match) {
      mimeType = match[1].toLowerCase();
      base64Data = match[2];
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      sendJson(res, 400, { error: 'Định dạng tệp không hỗ trợ. Chỉ chấp nhận PNG, JPG, WEBP hoặc PDF.' });
      return;
    }

    if (base64Data.length > 10_000_000) {
      sendJson(res, 413, { error: 'Tệp quá lớn (tối đa 7MB).' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const isPdf = mimeType === 'application/pdf';
    const promptText =
      docType === 'payment_slip'
        ? 'Trích xuất chính xác thông tin từ ủy nhiệm chi / biên lai chuyển khoản ngân hàng Việt Nam này cho hệ thống kế toán ROAR COFFEE ERP. Trả về JSON thuần theo schema.'
        : 'Trích xuất chính xác thông tin từ hóa đơn VAT / phiếu nhập hàng nhà cung cấp Việt Nam này cho hệ thống kế toán ROAR COFFEE ERP. Trả về JSON thuần theo schema.';

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'Bạn là trợ lý kế toán trưởng chuyên bóc tách hóa đơn GTGT và chứng từ ngân hàng Việt Nam (VND). Mọi số tiền trả về dạng số nguyên VND (không dấu phẩy). Nếu trường nào không có trong ảnh, trả về chuỗi rỗng hoặc 0.',
      input: [
        {
          type: isPdf ? 'document' : 'image',
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            documentKind: { type: 'string', description: 'invoice hoặc payment_slip' },
            vendorOrSenderName: { type: 'string' },
            taxCode: { type: 'string' },
            documentNumber: { type: 'string' },
            documentDate: { type: 'string', description: 'YYYY-MM-DD' },
            bankName: { type: 'string' },
            bankReference: { type: 'string' },
            subtotalVnd: { type: 'number' },
            vatPct: { type: 'number' },
            vatAmountVnd: { type: 'number' },
            totalAmountVnd: { type: 'number' },
            memo: { type: 'string' },
            confidencePct: { type: 'number' },
            lineItems: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  description: { type: 'string' },
                  qty: { type: 'number' },
                  unitPriceVnd: { type: 'number' },
                  amountVnd: { type: 'number' },
                },
                required: ['description', 'qty', 'unitPriceVnd', 'amountVnd'],
              },
            },
          },
          required: [
            'documentKind',
            'vendorOrSenderName',
            'documentNumber',
            'totalAmountVnd',
            'memo',
          ],
        },
      },
    });

    const rawText = (interaction.output_text || '').trim();
    const extracted = JSON.parse(rawText || '{}');
    sendJson(res, 200, { ok: true, extracted });
  } catch {
    sendJson(res, 500, { error: 'Lỗi phân tích chứng từ bằng AI. Vui lòng thử lại sau ít phút.' });
  }
}
