import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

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
      if (raw.length > 500_000) reject(new Error('PAYLOAD_TOO_LARGE'));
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

const ROAR_KNOWLEDGE_SUMMARY = `
Brand: ROAR COFFEE® Vietnam (roarcoffee.vn) — Specialty & Commercial Coffee Roaster, B2B Green Coffee Supplier & Café Solutions.
Operating Hours: 08:00 – 17:30 (Monday – Saturday, Vietnam time). AI Barista & Zalo available 24/7.
Hotline / Zalo: 0904313192 | Retail Email: hello@roarcoffee.vn | B2B Email: b2b@roarcoffee.vn.
Address: TP. Hồ Chí Minh & Xưởng rang Tây Nguyên (Đắk Lắk / Lâm Đồng), Việt Nam.
Growing Regions: Cầu Đất (Đà Lạt 1500m+ Arabica), Buôn Ma Thuột / Đắk Lắk (Fine Robusta), Gia Nghĩa (Đắk Nông), Pleiku (Gia Lai), Măng Đen (Kon Tum), Mộc Châu (Sơn La).
Key Pages & Tools:
- Shop all coffee: /shop
- Roasted Coffee: /coffee/roasted | Whole Beans: /coffee/roasted-beans | Drip Bag: /coffee/ca-phe-phin-giay | Green Beans B2B: /green-coffee
- Coffee Lab & Taste Quiz: /coffee-lab | AI Barista Vision (Photo Diagnosis): /chan-doan-anh-pha-che
- Guided Brew Timer: /dong-ho-pha-che | Barista Troubleshooter: /bac-si-pha-che | Flavor Wheel: /banh-xe-huong-vi
- Vietnam Harvest Satellite Map: /ban-do-mua-vu-ca-phe | ROAR Morning Radio: /radio-sang-roar
- Café TV Menu Kiosk: /menu-tv-quan | Office Coffee Pool Bill Splitter: /chia-bill-van-phong
- 7-Day Scientific Coffee Challenge: /thu-thach-khoa-hoc-7-ngay | OEM Roasting Cost Estimator: /dinh-gia-oem
- Digital e-Gift Card (Voice Greeting): /the-qua-tang | Corporate Gifting: /qua-tang-doanh-nghiep
- Café F&B 22+ Tools: /cong-cu-quan-fnb | B2B & Wholesale: /partners | Track Order: /tra-cuu-don-hang
`;

function buildFallbackReply(cleanMsg: string, isEn: boolean) {
  const q = cleanMsg.toLowerCase();
  if (q.includes('giờ') || q.includes('mở cửa') || q.includes('hour') || q.includes('open')) {
    return {
      reply: isEn
        ? 'ROAR COFFEE® Office & Roastery hours: 08:00 – 17:30 (Mon – Sat, Vietnam time). Hotline/Zalo: 0904313192.'
        : 'Giờ làm việc ROAR COFFEE®: 08:00 – 17:30 (Thứ 2 – Thứ 7). Hotline/Zalo: 0904313192 — AI Barista hỗ trợ 24/7.',
      quickLinks: [{ label: isEn ? 'Contact Us' : 'Trang Liên hệ', to: '/lien-he' }],
    };
  }
  if (q.includes('b2b') || q.includes('oem') || q.includes('sỉ') || q.includes('nhân xanh') || q.includes('wholesale')) {
    return {
      reply: isEn
        ? 'ROAR COFFEE® supplies 27 B2B Green Coffee SKUs, HORECA wholesale roasted beans, and Private Label OEM roasting. Email b2b@roarcoffee.vn or call 0904313192.'
        : 'ROAR COFFEE® cung ứng sỉ hạt rang mộc cho quán HORECA, 27 mã nhân xanh xuất khẩu và rang gia công OEM theo thương hiệu riêng. Liên hệ b2b@roarcoffee.vn hoặc Zalo 0904313192.',
      quickLinks: [
        { label: isEn ? 'OEM Cost Estimator' : 'Định giá rang OEM', to: '/dinh-gia-oem' },
        { label: isEn ? 'B2B Partners' : 'Cổng Đối tác B2B', to: '/partners' },
      ],
    };
  }
  if (q.includes('pha') || q.includes('phin') || q.includes('espresso') || q.includes('v60') || q.includes('brew')) {
    return {
      reply: isEn
        ? 'ROAR Brew Ratios:\n• Phin: 25g coffee + 25ml bloom (30s) + 65ml water at 92–95°C.\n• Espresso: 18g in → 36g out in 27–30s at 93°C.\n• V60: 15g coffee + 240ml water at 92°C (2m30s).'
        : 'Công thức chuẩn ROAR COFFEE®:\n• Pha Phin: 25g bột + ủ 25ml (30s) + rót 65ml nước 92–95°C.\n• Espresso: 18g → chiết 36g trong 27–30 giây ở 93°C.\n• V60 Pour-Over: 15g + 240ml nước 92°C (2p30s).',
      quickLinks: [
        { label: isEn ? 'Guided Brew Timer' : 'Đồng hồ pha chế', to: '/dong-ho-pha-che' },
        { label: isEn ? 'AI Barista Vision' : 'AI Soi ảnh pha chế', to: '/chan-doan-anh-pha-che' },
      ],
    };
  }
  if (q.includes('quà') || q.includes('gift') || q.includes('thẻ')) {
    return {
      reply: isEn
        ? 'Explore ROAR Digital e-Gift Cards with Studio AI voice greetings or custom corporate coffee gift sets.'
        : 'Bạn có thể tạo Thẻ Quà Tặng điện tử ROAR-GC kèm lời chúc giọng nói AI hoặc đặt hộp quà doanh nghiệp in logo.',
      quickLinks: [
        { label: isEn ? 'Digital e-Gift Card' : 'Thẻ Quà Tặng Điện Tử', to: '/the-qua-tang' },
        { label: isEn ? 'Corporate Gifts' : 'Quà Tặng Doanh Nghiệp', to: '/qua-tang-doanh-nghiep' },
      ],
    };
  }
  return {
    reply: isEn
      ? 'Welcome to ROAR COFFEE® Vietnam! I can help you choose roasted beans, dial in your brew, estimate OEM/B2B pricing, or open any tool in our Coffee Lab. Hotline/Zalo: 0904313192.'
      : 'Chào bạn đến với ROAR COFFEE® Việt Nam! Mình có thể tư vấn chọn dòng hạt chuẩn gu, hướng dẫn pha Phin/Espresso/V60, tính giá OEM/sỉ quán hoặc mở nhanh các tiện ích trong Coffee Lab. Hotline/Zalo: 0904313192.',
    quickLinks: [
      { label: isEn ? 'Explore Coffee Shop' : 'Xem Cửa hàng Cà phê', to: '/shop' },
      { label: isEn ? 'All Tools Hub' : 'Trung tâm Tiện ích', to: '/tien-ich' },
    ],
  };
}

const chatRateBucket = new Map<string, number[]>();
const CHAT_RATE_WINDOW_MS = 10 * 60 * 1000;
const CHAT_RATE_MAX_REQ = 35;

function isChatRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (chatRateBucket.get(ip) || []).filter((ts) => now - ts < CHAT_RATE_WINDOW_MS);
  if (prev.length >= CHAT_RATE_MAX_REQ) {
    chatRateBucket.set(ip, prev);
    return true;
  }
  prev.push(now);
  chatRateBucket.set(ip, prev);
  if (chatRateBucket.size > 500) {
    const oldestKey = chatRateBucket.keys().next().value;
    if (oldestKey) chatRateBucket.delete(oldestKey);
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
  if (isChatRateLimited(ip)) {
    sendJson(res, 429, { error: 'Too many requests' });
    return;
  }

  let body: any;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 413, { error: 'Payload too large' });
    return;
  }

  const cleanMsg = String(body?.message || '').trim().slice(0, 1200);
  const isEn = body?.lang === 'en';
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

  if (!cleanMsg) {
    sendJson(res, 400, { error: 'Message is required' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const fallback = buildFallbackReply(cleanMsg, isEn);
    sendJson(res, 200, {
      ok: true,
      reply: fallback.reply,
      recommendedProducts: [],
      quickLinks: fallback.quickLinks,
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const historyText = history
      .map((item: any) => `${item?.role === 'user' ? 'User' : 'Barista'}: ${String(item?.text || item?.content || '').slice(0, 300)}`)
      .join('\n');

    const prompt = `${ROAR_KNOWLEDGE_SUMMARY}
${historyText ? `\nRecent conversation:\n${historyText}\n` : ''}
User (${isEn ? 'English' : 'Vietnamese'}): ${cleanMsg}

Respond concisely, warmly, and accurately in ${isEn ? 'English' : 'Vietnamese'} as ROAR COFFEE® Head Barista & Coffee Concierge. Include 1–3 relevant internal quickLinks using exact routes from the list above.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are ROAR COFFEE® Vietnam AI Barista Concierge. Return ONLY valid JSON matching the schema. Never invent external URLs; only use internal relative paths starting with /.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            quickLinks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  to: { type: Type.STRING },
                },
                required: ['label', 'to'],
              },
            },
          },
          required: ['reply', 'quickLinks'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    const safeLinks = Array.isArray(parsed.quickLinks)
      ? parsed.quickLinks
          .filter((l: any) => l && typeof l.label === 'string' && typeof l.to === 'string' && l.to.startsWith('/'))
          .slice(0, 3)
      : [];

    sendJson(res, 200, {
      ok: true,
      reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : buildFallbackReply(cleanMsg, isEn).reply,
      recommendedProducts: [],
      quickLinks: safeLinks,
    });
  } catch {
    const fallback = buildFallbackReply(cleanMsg, isEn);
    sendJson(res, 200, {
      ok: true,
      reply: fallback.reply,
      recommendedProducts: [],
      quickLinks: fallback.quickLinks,
    });
  }
}
