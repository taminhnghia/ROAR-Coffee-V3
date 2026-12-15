import type express from 'express';
import type Database from 'better-sqlite3';
import { GoogleGenAI, Type } from '@google/genai';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB decoded limit
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 20;

const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, prev);
    return false;
  }
  prev.push(now);
  ipHits.set(ip, prev);
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function registerBaristaLensRoutes(app: express.Express, db: Database.Database) {
  app.post('/api/ai/barista-lens', async (req, res) => {
    const clientIp =
      String(req.headers['x-forwarded-for'] || req.ip || 'unknown')
        .split(',')[0]
        .trim() || 'unknown';

    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Bạn đã quét quá giới hạn tạm thời. Vui lòng thử lại sau vài phút.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawDataUrl = String(body.imageDataUrl || '').trim();
    const scanMode = ['auto', 'crema', 'beans', 'grind'].includes(String(body.scanMode || ''))
      ? String(body.scanMode)
      : 'auto';
    const brewMethod = ['auto', 'phin', 'espresso', 'v60', 'cold_brew'].includes(
      String(body.brewMethod || '')
    )
      ? String(body.brewMethod)
      : 'auto';
    const lang = body.lang === 'en' ? 'en' : 'vi';
    const userNote = String(body.userNote || '').trim().slice(0, 300);

    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(rawDataUrl);
    if (!match) {
      res.status(400).json({
        error: 'Định dạng ảnh không hợp lệ. Vui lòng tải ảnh JPG, PNG hoặc WebP.',
      });
      return;
    }

    const mimeType = match[1];
    const base64Data = match[2];
    if (!ALLOWED_MIMES.has(mimeType)) {
      res.status(400).json({ error: 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.' });
      return;
    }

    const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
    if (estimatedBytes <= 0 || estimatedBytes > MAX_IMAGE_BYTES) {
      res.status(400).json({
        error: 'Dung lượng ảnh vượt quá 6MB. Vui lòng chọn ảnh nhẹ hơn.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          lang === 'en'
            ? 'AI Barista Lens is currently unavailable because the server Gemini key is not configured.'
            : 'ROAR AI Barista Lens chưa sẵn sàng vì máy chủ chưa được cấu hình khóa Gemini API.',
      });
      return;
    }

    // Load active ROAR coffee SKUs for authentic product matching
    const catalogRows = db
      .prepare(
        `SELECT slug, sku, name_vi, name_en, category, coffee_type, roast_profile_vi, tasting_notes_vi, price_vnd
         FROM products
         WHERE status = 'active' AND category IN ('roasted', 'roasted_beans', 'drip_bag')
         ORDER BY featured DESC, id ASC
         LIMIT 24`
      )
      .all() as Array<{
      slug: string;
      sku: string;
      name_vi: string;
      name_en: string;
      category: string;
      coffee_type: string;
      roast_profile_vi: string;
      tasting_notes_vi: string;
      price_vnd: number;
    }>;

    const catalogSummary = catalogRows
      .map(
        (p) =>
          `- slug="${p.slug}" | ${p.name_vi} (${p.category}, ${p.coffee_type || 'blend'}, roast: ${p.roast_profile_vi || 'medium'}, notes: ${p.tasting_notes_vi || 'rich highland'}, ${p.price_vnd} VND)`
      )
      .join('\n');

    const promptText = [
      lang === 'en'
        ? 'You are Head Roaster & Q-Grader at ROAR COFFEE Vietnam. Analyze this uploaded coffee image carefully.'
        : 'Bạn là Trưởng Xưởng Rang & chuyên gia Q-Grader tại ROAR COFFEE® Việt Nam. Hãy phân tích kỹ bức ảnh cà phê này bằng tiếng Việt tinh tế, chuyên môn và dễ áp dụng.',
      `Requested inspection focus: ${scanMode}. Preferred brew method: ${brewMethod}.`,
      userNote ? `Customer note: "${userNote}"` : '',
      'If the image does NOT show coffee (beans, ground coffee, espresso crema, brewed cup, phin, pour-over, or café equipment), set isCoffeeImage=false, qualityScore=0, and politely explain what was seen and ask the user to upload a clear coffee photo.',
      'When isCoffeeImage=true, evaluate roast uniformity/color, crema texture/tiger striping (if cup/espresso), grind particle distribution (if ground/bed), signs of channeling/over-extraction/scorching, give a calibrated qualityScore (45-98), 3-4 sharp observations, 3 actionable dial-in adjustments, and pick 2-3 EXACT slugs from the ROAR COFFEE catalog below that best fit or upgrade this drinker’s setup:',
      catalogSummary,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isCoffeeImage: { type: Type.BOOLEAN },
              detectedSubject: {
                type: Type.STRING,
                description: 'Short label of what is seen (e.g., Espresso Crema, Roasted Beans, Ground Coffee, Vietnamese Phin, Non-coffee)',
              },
              roastOrExtractionLevel: {
                type: Type.STRING,
                description: 'Estimated roast degree or extraction profile (e.g., Medium-Dark · Balanced Extraction)',
              },
              qualityScore: {
                type: Type.INTEGER,
                description: 'Visual quality/extraction score from 0 to 100',
              },
              headline: {
                type: Type.STRING,
                description: 'One refined editorial headline summarizing the visual inspection',
              },
              summary: {
                type: Type.STRING,
                description: 'Concise 2-sentence expert barista assessment',
              },
              observations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 4 crisp visual observations',
              },
              dialInFixes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    parameter: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                  },
                  required: ['parameter', 'recommendation'],
                },
                description: '3 concrete actionable barista adjustments (grind, temperature, ratio/time)',
              },
              recommendedProducts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    slug: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['slug', 'reason'],
                },
                description: '2 to 3 exact product slugs from the provided ROAR catalog',
              },
            },
            required: [
              'isCoffeeImage',
              'detectedSubject',
              'roastOrExtractionLevel',
              'qualityScore',
              'headline',
              'summary',
              'observations',
              'dialInFixes',
              'recommendedProducts',
            ],
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Hệ thống phân tích không trả về dữ liệu. Vui lòng thử lại với ảnh rõ nét hơn.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validSlugSet = new Set(catalogRows.map((c) => c.slug));
      const matchedRecs = Array.isArray(parsed.recommendedProducts)
        ? parsed.recommendedProducts
            .filter((r: any) => r && validSlugSet.has(String(r.slug || '')))
            .slice(0, 3)
        : [];

      res.json({
        ok: true,
        analysis: {
          ...parsed,
          qualityScore: Math.max(0, Math.min(100, Number(parsed.qualityScore || 0))),
          recommendedProducts: matchedRecs,
        },
      });
    } catch (err: any) {
      const status = Number(err?.status || err?.code || 500);
      const message = String(err?.message || 'AI analysis error');
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
        res.status(429).json({
          error: 'Hệ thống AI đang quá tải lượt phân tích. Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      if (status === 403 || status === 400 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
        res.status(503).json({
          error: 'Khóa AI trên máy chủ chưa hợp lệ. Vui lòng kiểm tra trong Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error:
          lang === 'en'
            ? 'Could not analyze the image right now. Please try a clearer photo.'
            : 'Không thể phân tích ảnh lúc này. Vui lòng thử lại với góc chụp rõ sáng hơn.',
      });
    }
  });
}
