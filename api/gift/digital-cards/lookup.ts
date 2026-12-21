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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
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

  sendJson(res, 200, {
    ok: true,
    card,
    previewMode: true,
    persistent: false,
    noticeVi: 'Dữ liệu thẻ quà tặng đang ở chế độ Preview/Demo tạm thời trên bộ nhớ serverless.',
  });
}
