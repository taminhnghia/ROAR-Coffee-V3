import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

type FocusMode = 'espresso_puck' | 'crema_cup' | 'v60_phin_bed' | 'grind_beans';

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
      if (raw.length > 6_000_000) reject(new Error('PAYLOAD_TOO_LARGE'));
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

const ALLOWED_VISION_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const visionRateBucket = new Map<string, number[]>();
const VISION_RATE_WINDOW_MS = 10 * 60 * 1000;
const VISION_RATE_MAX_REQ = 25;

function isVisionRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (visionRateBucket.get(ip) || []).filter((ts) => now - ts < VISION_RATE_WINDOW_MS);
  if (prev.length >= VISION_RATE_MAX_REQ) {
    visionRateBucket.set(ip, prev);
    return true;
  }
  prev.push(now);
  visionRateBucket.set(ip, prev);
  if (visionRateBucket.size > 500) {
    const oldestKey = visionRateBucket.keys().next().value;
    if (oldestKey) visionRateBucket.delete(oldestKey);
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
  if (isVisionRateLimited(ip)) {
    sendJson(res, 429, { error: 'Quá nhiều yêu cầu phân tích ảnh. Vui lòng thử lại sau ít phút.', code: 'RATE_LIMITED' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ để phân tích hình ảnh AI.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  let body: any;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 413, { error: 'Ảnh tải lên quá lớn.' });
    return;
  }

  const imageBase64Raw = typeof body?.imageBase64 === 'string' ? body.imageBase64 : '';
  const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'image/jpeg';
  const mimeType = ALLOWED_VISION_MIME.has(rawMime) ? rawMime : '';
  if (!mimeType) {
    sendJson(res, 400, { error: 'Định dạng ảnh không hỗ trợ (chỉ chấp nhận JPG, PNG, WebP).', code: 'INVALID_MIME' });
    return;
  }
  const focusMode: FocusMode = ['espresso_puck', 'crema_cup', 'v60_phin_bed', 'grind_beans'].includes(body?.focusMode)
    ? body.focusMode
    : 'espresso_puck';
  const notes = typeof body?.notes === 'string' ? body.notes.slice(0, 300) : '';
  const isEn = body?.lang === 'en';

  const cleanBase64 = imageBase64Raw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length < 120 || cleanBase64.length > 5_500_000) {
    sendJson(res, 400, { error: 'Vui lòng tải lên hoặc chụp ảnh pha chế rõ nét (≤ 4MB).', code: 'INVALID_IMAGE' });
    return;
  }

  const focusMap: Record<FocusMode, string> = {
    espresso_puck: 'Spent Espresso Puck (channeling pinholes, cracks, uneven tamp, soupy surface)',
    crema_cup: 'Espresso Crema or Brewed Cup (tiger-striping, pale blonde under-extraction, dark burnt ring)',
    v60_phin_bed: 'V60 Pour-Over or Vietnamese Phin Coffee Bed (flat bed vs crater, silty fines, uneven saturation)',
    grind_beans: 'Coffee Grounds or Roasted Beans / Coffee Bag (grind uniformity, boulders vs fines, roast color, freshness)',
  };

  const prompt = isEn
    ? `Analyze this barista photo focused on: ${focusMap[focusMode]}. User note: "${notes || 'None'}". Provide an honest, practical SCA-grounded extraction diagnosis in English. If the photo is not coffee-related, politely state that in subjectRecognized and give score 0.`
    : `Phân tích hình ảnh pha chế cà phê này với trọng tâm: ${focusMap[focusMode]}. Ghi chú người dùng: "${notes || 'Không có'}". Đưa ra chẩn đoán chiết xuất trực quan, thực tế, chuẩn SCA bằng Tiếng Việt tự nhiên. Nếu ảnh không liên quan đến cà phê/pha chế, hãy nêu rõ lịch sự trong subjectRecognized và chấm điểm 0.`;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType, data: cleanBase64 } },
          { text: prompt },
        ],
      },
      config: {
        systemInstruction:
          'You are the Head Q-Grader & Barista Trainer at ROAR COFFEE Vietnam. Return ONLY valid JSON matching the schema.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subjectRecognized: { type: Type.STRING },
            extractionScore: { type: Type.INTEGER },
            verdictLabel: { type: Type.STRING },
            visualFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
            priorityFix: { type: Type.STRING },
            adjustments: {
              type: Type.OBJECT,
              properties: {
                grind: { type: Type.STRING },
                temperature: { type: Type.STRING },
                doseRatio: { type: Type.STRING },
                technique: { type: Type.STRING },
              },
              required: ['grind', 'temperature', 'doseRatio', 'technique'],
            },
            roarBeanPairing: { type: Type.STRING },
          },
          required: [
            'subjectRecognized',
            'extractionScore',
            'verdictLabel',
            'visualFindings',
            'priorityFix',
            'adjustments',
            'roarBeanPairing',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    sendJson(res, 200, { ok: true, diagnosis: parsed });
  } catch (err: any) {
    const status = Number(err?.status || err?.code) || 500;
    sendJson(res, status >= 400 && status < 600 ? status : 500, {
      error: isEn
        ? 'Could not analyze photo right now. Please try again in a few seconds.'
        : 'Không thể phân tích hình ảnh AI lúc này, vui lòng thử lại sau vài giây.',
      code: 'VISION_UPSTREAM_ERROR',
    });
  }
}
