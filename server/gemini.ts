import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { detectSpeechLanguageDetailed } from '../src/lib/speechLanguage.ts';

export interface ProductTranslationRequest {
  name_vi?: string;
  subtitle_vi?: string;
  description_vi?: string;
  roast_profile_vi?: string;
  tasting_notes_vi?: string;
  blend_summary_vi?: string;
  gallery_captions_vi?: string[];
  variant_labels_vi?: string[];
}

export interface ProductTranslationResponse {
  name_en?: string;
  subtitle_en?: string;
  description_en?: string;
  roast_profile_en?: string;
  tasting_notes_en?: string;
  blend_summary_en?: string;
  gallery_captions_en?: string[];
  variant_labels_en?: string[];
}

export class GeminiTranslationError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'GEMINI_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiTranslationError(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ để tự động dịch AI.',
      503,
      'MISSING_API_KEY'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function translateProductViToEn(
  input: ProductTranslationRequest
): Promise<ProductTranslationResponse> {
  const payload: ProductTranslationRequest = {};
  if (input.name_vi?.trim()) payload.name_vi = input.name_vi.trim();
  if (input.subtitle_vi?.trim()) payload.subtitle_vi = input.subtitle_vi.trim();
  if (input.description_vi?.trim()) payload.description_vi = input.description_vi.trim();
  if (input.roast_profile_vi?.trim()) payload.roast_profile_vi = input.roast_profile_vi.trim();
  if (input.tasting_notes_vi?.trim()) payload.tasting_notes_vi = input.tasting_notes_vi.trim();
  if (input.blend_summary_vi?.trim()) payload.blend_summary_vi = input.blend_summary_vi.trim();
  if (Array.isArray(input.gallery_captions_vi) && input.gallery_captions_vi.length > 0) {
    payload.gallery_captions_vi = input.gallery_captions_vi.map((s) => String(s || '').trim());
  }
  if (Array.isArray(input.variant_labels_vi) && input.variant_labels_vi.length > 0) {
    payload.variant_labels_vi = input.variant_labels_vi.map((s) => String(s || '').trim());
  }

  if (Object.keys(payload).length === 0) {
    return {};
  }

  const ai = getGeminiClient();
  const maxAttempts = 3;
  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents:
          'Translate the following Vietnamese ROAR COFFEE specialty coffee product fields into natural, accurate, premium English. ' +
          'Preserve brand names (ROAR COFFEE, Signature Reserve), SKUs, technical coffee grading terms (S14, S16, S18, Natural, Honey, CBU Washed, Arabica, Robusta, Phin, Espresso, Crema, COA, MOQ, HORECA), and exact array lengths/order for gallery_captions_vi and variant_labels_vi.\n\n' +
          JSON.stringify(payload, null, 2),
        config: {
          systemInstruction:
            'You are the senior bilingual specialty coffee copywriter for ROAR COFFEE Vietnam. ' +
            'Return ONLY valid JSON matching the schema. Only translate fields present in the input JSON. Keep empty arrays empty.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name_en: { type: Type.STRING, description: 'English translation of name_vi' },
              subtitle_en: { type: Type.STRING, description: 'English translation of subtitle_vi' },
              description_en: { type: Type.STRING, description: 'English translation of description_vi' },
              roast_profile_en: { type: Type.STRING, description: 'English translation of roast_profile_vi' },
              tasting_notes_en: { type: Type.STRING, description: 'English translation of tasting_notes_vi' },
              blend_summary_en: { type: Type.STRING, description: 'English translation of blend_summary_vi' },
              gallery_captions_en: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'English translations matching gallery_captions_vi in the same order',
              },
              variant_labels_en: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'English translations matching variant_labels_vi in the same order',
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as ProductTranslationResponse;
      return parsed;
    } catch (err: any) {
      lastErr = err;
      const status = typeof err?.status === 'number' ? err.status : 502;
      const isTransient = status === 503 || status === 429 || status === 500 || status === 502;
      if (isTransient && attempt < maxAttempts) {
        const delayMs = attempt === 1 ? 600 : 1600;
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      break;
    }
  }

  if (lastErr instanceof GeminiTranslationError) throw lastErr;
  const status = typeof lastErr?.status === 'number' ? lastErr.status : 502;
  let friendlyMsg = 'Không thể kết nối dịch vụ dịch tự động Gemini lúc này. Bạn có thể nhập/sửa Tiếng Anh thủ công.';
  if (status === 400 || status === 403) {
    friendlyMsg = 'API Key Gemini chưa hợp lệ hoặc chưa được cấp quyền (kiểm tra Settings > Secrets).';
  } else if (status === 503 || status === 429) {
    friendlyMsg = 'Hệ thống dịch AI đang tạm thời quá tải, vui lòng thử lại sau vài giây hoặc nhập Tiếng Anh thủ công.';
  }
  throw new GeminiTranslationError(friendlyMsg, status, 'UPSTREAM_ERROR');
}

export interface BaristaChatResponse {
  reply: string;
  recommendedSlugs: string[];
  quickLinks: Array<{ label: string; to: string }>;
  followUpPrompts: string[];
}

export async function chatWithRoarBarista(params: {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  lang?: 'vi' | 'en';
  catalogSummary?: string;
  currentPath?: string;
}): Promise<BaristaChatResponse> {
  const ai = getGeminiClient();
  const isEn = params.lang === 'en';
  const historyText = (params.history || [])
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'ROAR AI'}: ${m.text}`)
    .join('\n');

  const prompt = `${historyText ? `Conversation history so far:\n${historyText}\n\n` : ''}${
    params.currentPath ? `[Current page: ${params.currentPath}]\n` : ''
  }User message: ${params.message}`;

  const trimmedCatalog = (params.catalogSummary || '').slice(0, 6500);
  const systemInstruction =
    `You are ROAR AI — a warm, intelligent, natural conversational chatbot and coffee/business advisor built for ROAR COFFEE® Vietnam.\n` +
    `Language: Always reply in the SAME language the user writes in (default ${isEn ? 'English' : 'Vietnamese'}). In Vietnamese, use a friendly, natural, respectful tone ("mình / bạn" or matching the user's vibe).\n\n` +
    `HOW TO BEHAVE LIKE A REAL CHATBOT:\n` +
    `1. Answer ANY question naturally and thoughtfully — casual greetings, coffee taste & health/caffeine advice, brewing science, café/F&B business consulting, gifting ideas, general questions, OR any detail about ROAR COFFEE® products, pricing, vouchers, games, brewing handbook, B2B/export, or ROAR ERP.\n` +
    `2. NEVER sound like a rigid database dump, sales brochure, or keyword matcher. Directly address the user's real need first, explain clearly why, and offer practical advice (e.g., if they feel sleepy but fear caffeine jitters, explain Arabica vs Robusta caffeine, suggest gentle Arabica/Cold Brew/eating first, and recommend 1–2 matching ROAR products).\n` +
    `3. Keep replies conversational, concise (~100–220 words unless a detailed quote/recipe is requested), well-structured, and easy to skim (short paragraphs, **bold** key points, clean bullet points). If a question is open-ended, answer helpfully and ask 1 gentle clarifying question.\n` +
    `4. Ground EVERY ROAR COFFEE® price, SKU, wholesale kg tier (always calculate exact totals when asked for kg quantities!), voucher code, and route strictly in the Live Site Context below. Never invent fake prices, fake voucher codes, or non-existent routes.\n` +
    `5. Product detail links MUST use singular "/product/<slug>" (NEVER "/products/...").\n` +
    `6. Context awareness: If "ACTIVE PRODUCT USER IS CURRENTLY VIEWING" is present and the user refers to "loại này / sản phẩm này / this one", answer directly about that exact product. If "LOGGED-IN MEMBER PROFILE" is present, warmly use their name/tier/recent orders when relevant (without sounding creepy).\n\n` +
    `OUTPUT JSON FIELDS:\n` +
    `- "reply": Natural, helpful conversational answer in ${isEn ? 'English' : 'Vietnamese'}.\n` +
    `- "recommendedSlugs": 0 to 3 exact product slugs from the Live Site Context ONLY when recommending specific ROAR products genuinely helps the user (use [] for casual greetings, general chat, ERP/contact/policy questions, or non-product questions).\n` +
    `- "quickLinks": 0 to 2 exact internal routes starting with "/" (e.g. "/shop", "/product/<slug>", "/brewing-handbook", "/partners", "/erp") ONLY when helpful.\n` +
    `- "followUpPrompts": 2 to 3 short, natural next questions the user might want to ask next.` +
    (trimmedCatalog ? `\n\n${trimmedCatalog}` : '');

  const timeoutMs = 30000;
  const interaction = await Promise.race([
    ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Natural, friendly, helpful conversational answer addressing the user directly',
            },
            recommendedSlugs: {
              type: 'array',
              items: { type: 'string' },
              description: '0 to 3 exact product slugs from the context only when relevant, otherwise empty array',
            },
            quickLinks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  to: { type: 'string' },
                },
                required: ['label', 'to'],
              },
            },
            followUpPrompts: {
              type: 'array',
              items: { type: 'string' },
              description: '2 to 3 short natural follow-up questions the user can tap next',
            },
          },
          required: ['reply', 'recommendedSlugs', 'quickLinks', 'followUpPrompts'],
        },
      },
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_CHAT_TIMEOUT')), timeoutMs)
    ),
  ]);

  const rawText = String(interaction.output_text || '{}').trim();
  const normalizeRoute = (to: string) => {
    const clean = String(to || '').trim();
    if (clean.startsWith('/products/')) return clean.replace('/products/', '/product/');
    return clean;
  };
  try {
    const parsed = JSON.parse(rawText);
    return {
      reply: String(parsed.reply || '').trim() || rawText,
      recommendedSlugs: Array.isArray(parsed.recommendedSlugs)
        ? parsed.recommendedSlugs.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 3)
        : [],
      quickLinks: Array.isArray(parsed.quickLinks)
        ? parsed.quickLinks
            .map((l: any) => ({ label: String(l?.label || '').trim(), to: normalizeRoute(l?.to) }))
            .filter((l: any) => l.label && l.to.startsWith('/'))
            .slice(0, 2)
        : [],
      followUpPrompts: Array.isArray(parsed.followUpPrompts)
        ? parsed.followUpPrompts.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 3)
        : [],
    };
  } catch {
    return { reply: rawText, recommendedSlugs: [], quickLinks: [], followUpPrompts: [] };
  }
}

export interface RoarGreetingAiRequest {
  occasionLabel: string;
  relationship: string;
  style: string;
  length: 'short' | 'medium' | 'long';
  language: 'vi' | 'en' | 'bilingual';
  personalityLabel?: string;
  personalitySpirit?: string;
  recipientFirstName?: string;
  senderFirstName?: string;
  existingDraft?: string;
  action?:
    | 'generate'
    | 'rewrite'
    | 'shorter'
    | 'emotional'
    | 'formal'
    | 'humorous'
    | 'translate_en'
    | 'bilingual'
    | 'personality';
}

export interface RoarGreetingOption {
  title: string;
  message: string;
  signature: string;
  toneTag: string;
}

function stripSensitivePii(raw: string): string {
  return String(raw || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
    .replace(/\b(?:\+?84|0)\d{8,10}\b/g, '[redacted]')
    .replace(/\b\d{9,16}\b/g, '[redacted]')
    .trim();
}

export async function generateRoarGiftGreetings(
  params: RoarGreetingAiRequest
): Promise<RoarGreetingOption[]> {
  const ai = getGeminiClient();

  // Only send non-sensitive context (first name / occasion / tone / draft stripped of PII)
  const safeRecipient = stripSensitivePii(params.recipientFirstName || '').slice(0, 40);
  const safeSender = stripSensitivePii(params.senderFirstName || '').slice(0, 40);
  const safeDraft = stripSensitivePii(params.existingDraft || '').slice(0, 480);

  const lengthGuide =
    params.length === 'short'
      ? 'concise (25-45 words per message)'
      : params.length === 'long'
        ? 'rich & heartfelt (75-115 words per message)'
        : 'balanced (45-75 words per message)';

  const languageGuide =
    params.action === 'translate_en' || params.language === 'en'
      ? 'natural, refined English'
      : params.action === 'bilingual' || params.language === 'bilingual'
        ? 'bilingual Vietnamese followed by a refined English translation separated by a blank line'
        : 'natural, emotionally resonant Vietnamese (authentic modern Vietnamese, never stiff machine translation)';

  const actionGuideMap: Record<NonNullable<RoarGreetingAiRequest['action']>, string> = {
    generate: 'Create 3 distinct, fresh greeting card options.',
    rewrite: 'Rewrite the existing draft into 3 fresh, elevated variations preserving the core sentiment.',
    shorter: 'Condense and tighten the existing draft into 3 crisp, memorable shorter options.',
    emotional: 'Elevate the warmth and emotional depth of the existing draft into 3 touching options.',
    formal: 'Elevate the tone into 3 gracious, dignified, formal options suitable for VIPs, mentors, or partners.',
    humorous: 'Infuse tasteful, charming coffee-inspired wit into 3 warm humorous options.',
    translate_en: 'Translate and culturally adapt the existing draft into 3 natural English variations.',
    bilingual: 'Transform the greeting into 3 refined bilingual Vietnamese + English variations.',
    personality: `Infuse the distinct spirit of ROAR Personality (${params.personalityLabel || 'ROAR Spirit'}: ${params.personalitySpirit || 'Igniting Courage. Defining Character.'}) into 3 bespoke variations.`,
  };

  const userPrompt = [
    `Occasion: ${params.occasionLabel}`,
    `Relationship: ${params.relationship}`,
    `Style: ${params.style}`,
    `Length: ${lengthGuide}`,
    `Output language: ${languageGuide}`,
    params.personalityLabel ? `ROAR Personality inspiration: ${params.personalityLabel} (${params.personalitySpirit || ''})` : '',
    safeRecipient ? `Recipient display name: ${safeRecipient}` : '',
    safeSender ? `Sender display name: ${safeSender}` : '',
    safeDraft ? `Existing draft to refine:\n"${safeDraft}"` : '',
    `Task: ${actionGuideMap[params.action || 'generate']}`,
  ]
    .filter(Boolean)
    .join('\n');

  const timeoutMs = 11000;
  const response = await Promise.race([
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction:
          'You are ROAR Greeting AI for ROAR COFFEE® Vietnam ("Trao hương vị. Gửi tâm ý." / "Give Coffee. Share Meaning.", "Khơi bản lĩnh. Đậm chất riêng."). ' +
          'Craft tasteful, human, warm, non-cliché coffee gift greetings with Vietnamese hospitality and understated luxury. ' +
          'If THE DRAGON (Rồng) personality is referenced, evoke dignified Vietnamese Eastern heritage ("Vượt giới hạn. Kiến tạo di sản."), never Western fantasy dragons. ' +
          'Return EXACTLY 3 distinct options in strict JSON.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Short elegant card heading' },
                  message: { type: Type.STRING, description: 'Main greeting message body' },
                  signature: { type: Type.STRING, description: 'Warm closing sign-off line without sender name' },
                  toneTag: { type: Type.STRING, description: 'Short 2-3 word label describing this variation' },
                },
                required: ['title', 'message', 'signature', 'toneTag'],
              },
            },
          },
          required: ['options'],
        },
      },
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_GREETING_TIMEOUT')), timeoutMs)
    ),
  ]);

  const rawText = (response.text || '{}').trim();
  const parsed = JSON.parse(rawText);
  const list = Array.isArray(parsed?.options) ? parsed.options : [];
  return list
    .slice(0, 3)
    .map((item: any) => ({
      title: String(item?.title || '').trim().slice(0, 120),
      message: String(item?.message || '').trim().slice(0, 800),
      signature: String(item?.signature || '').trim().slice(0, 80),
      toneTag: String(item?.toneTag || '').trim().slice(0, 40),
    }))
    .filter((o: RoarGreetingOption) => o.message.length > 0);
}

// ============================================================================
// Studio Neural Text-to-Speech (Gemini 3.8 Flash Lite TTS — v1beta)
// ============================================================================

export type StudioTtsVoiceId =
  | 'kore_north'
  | 'zephyr_south'
  | 'charon_warm'
  | 'charon_south'
  | 'puck_bright'
  | 'fenrir_deep';

interface StudioTtsVoiceSpec {
  prebuiltVoice: 'Kore' | 'Zephyr' | 'Charon' | 'Puck' | 'Fenrir';
  styleVi: string;
  styleEn: string;
  azureVi: string;
  azureEn: string;
  azurePitch?: string;
  azureRate?: string;
  googleVi: string;
  googleEn: string;
  googlePitch?: number;
  googleRate?: number;
}

export function resolveTtsLanguage(
  text: string,
  requestedLang?: string,
  forceLang = false
): 'vi' | 'en' {
  const normalizedReq = requestedLang === 'en' ? 'en' : requestedLang === 'vi' ? 'vi' : 'auto';
  if (forceLang && (normalizedReq === 'vi' || normalizedReq === 'en')) {
    return normalizedReq;
  }
  const fallback: 'vi' | 'en' = normalizedReq === 'en' ? 'en' : 'vi';
  const detected = detectSpeechLanguageDetailed(text, fallback);
  if (normalizedReq === 'auto') {
    return detected.lang;
  }
  // Auto-correct mismatched UI language whenever text clearly belongs to Vietnamese or English
  if (detected.confidence === 'high' || detected.confidence === 'medium') {
    return detected.lang;
  }
  return fallback;
}

function ensureValidWavBuffer(rawBuf: Buffer, sampleRate = 24000): Buffer {
  if (rawBuf.length >= 12 && rawBuf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return rawBuf;
  }
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawBuf.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, rawBuf]);
}

export const STUDIO_TTS_VOICES: Record<StudioTtsVoiceId, StudioTtsVoiceSpec> = {
  kore_north: {
    prebuiltVoice: 'Kore',
    styleVi:
      'Speak strictly in natural standard Northern Vietnamese (vi-VN). Warm, smooth, articulate Vietnamese female editorial news anchor with gentle breathing, fluid phrasing, and calm radio studio clarity',
    styleEn:
      'Speak strictly in natural fluent English (en-US). Warm, smooth, articulate female editorial news anchor with natural conversational phrasing, gentle breathing, and refined studio broadcast clarity',
    azureVi: 'vi-VN-HoaiMyNeural',
    azureEn: 'en-US-JennyNeural',
    googleVi: 'vi-VN-Neural2-A',
    googleEn: 'en-US-Neural2-F',
    googlePitch: 0,
    googleRate: 1.0,
  },
  zephyr_south: {
    prebuiltVoice: 'Zephyr',
    styleVi:
      'Speak strictly in natural Southern Saigon Vietnamese (vi-VN). Gentle, expressive, melodic Vietnamese female coffee podcast narrator with natural pauses and intimate studio microphone presence',
    styleEn:
      'Speak strictly in natural fluent English (en-US). Gentle, melodic, expressive female lifestyle and coffee podcast narrator with effortless natural cadence and warm studio presence',
    azureVi: 'vi-VN-HoaiMyNeural',
    azureEn: 'en-US-AriaNeural',
    azurePitch: '-2%',
    azureRate: '-3%',
    googleVi: 'vi-VN-Neural2-A',
    googleEn: 'en-US-Neural2-C',
    googlePitch: -1.2,
    googleRate: 0.96,
  },
  charon_warm: {
    prebuiltVoice: 'Charon',
    styleVi:
      'Speak strictly in natural standard Northern Vietnamese (vi-VN). Deep, calm, dignified Vietnamese male news broadcaster with rich studio warmth, steady unhurried cadence, and crystal-clear pronunciation',
    styleEn:
      'Speak strictly in natural fluent English (en-US). Deep, calm, authoritative male editorial narrator with rich documentary warmth, balanced pacing, and effortless studio diction',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-GuyNeural',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-D',
    googlePitch: 0,
    googleRate: 0.98,
  },
  charon_south: {
    prebuiltVoice: 'Charon',
    styleVi:
      'Speak strictly in natural Southern Saigon Vietnamese (vi-VN). Warm, friendly, mellow Vietnamese male coffee podcast host with relaxed breathing, gentle warmth, and clear studio resonance',
    styleEn:
      'Speak strictly in natural fluent English (en-US). Warm, friendly, relaxed male coffee podcast host with inviting acoustic warmth and natural studio phrasing',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-AndrewNeural',
    azurePitch: '-3%',
    azureRate: '-2%',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-A',
    googlePitch: -1.5,
    googleRate: 0.96,
  },
  puck_bright: {
    prebuiltVoice: 'Puck',
    styleVi:
      'Speak strictly in natural fluent Vietnamese (vi-VN). Clear, engaging Vietnamese male storyteller and cultural host with lively warmth and smooth transitions',
    styleEn:
      'Speak strictly in natural fluent English (en-US). Clear, engaging, conversational male documentary host with crisp articulation, lively warmth, and natural storytelling flow',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-ChristopherNeural',
    azurePitch: '+2%',
    azureRate: '+3%',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-J',
    googlePitch: 1.0,
    googleRate: 1.03,
  },
  fenrir_deep: {
    prebuiltVoice: 'Fenrir',
    styleVi:
      'Speak strictly in natural fluent Vietnamese (vi-VN). Rich, resonant, relaxing late-night Vietnamese male storytelling voice, unhurried, soothing, and deeply natural like an audio book studio recording',
    styleEn:
      'Speak strictly in natural fluent English (en-US). Rich, resonant, relaxing male audiobook narrator, unhurried and velvety with natural studio intimacy',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-DavisNeural',
    azurePitch: '-6%',
    azureRate: '-5%',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-D',
    googlePitch: -3.0,
    googleRate: 0.93,
  },
};

function escapeSsmlXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function synthesizeViaAzureSpeech(
  text: string,
  voiceSpec: StudioTtsVoiceSpec,
  lang: 'vi' | 'en'
): Promise<Buffer | null> {
  const key = process.env.AZURE_SPEECH_KEY?.trim() || '';
  const region = process.env.AZURE_SPEECH_REGION?.trim() || '';
  if (!key || !region) return null;

  const voiceName = lang === 'en' ? voiceSpec.azureEn : voiceSpec.azureVi;
  const xmlLang = lang === 'en' ? 'en-US' : 'vi-VN';
  const prosodyAttrs = [
    voiceSpec.azureRate ? `rate="${voiceSpec.azureRate}"` : '',
    voiceSpec.azurePitch ? `pitch="${voiceSpec.azurePitch}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const inner = prosodyAttrs
    ? `<prosody ${prosodyAttrs}>${escapeSsmlXml(text)}</prosody>`
    : escapeSsmlXml(text);
  const ssml = `<speak version="1.0" xml:lang="${xmlLang}"><voice name="${voiceName}">${inner}</voice></speak>`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      `https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
          'User-Agent': 'roar-coffee-studio-tts',
        },
        body: ssml,
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 256) return null;
    return Buffer.from(arr);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeViaGoogleCloudTts(
  text: string,
  voiceSpec: StudioTtsVoiceSpec,
  lang: 'vi' | 'en'
): Promise<Buffer | null> {
  const apiKey = process.env.GOOGLE_TTS_API_KEY?.trim() || '';
  if (!apiKey) return null;

  const voiceName = lang === 'en' ? voiceSpec.googleEn : voiceSpec.googleVi;
  const languageCode = lang === 'en' ? 'en-US' : 'vi-VN';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text },
          voice: { languageCode, name: voiceName },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: voiceSpec.googleRate ?? 1.0,
            pitch: voiceSpec.googlePitch ?? 0,
          },
        }),
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as { audioContent?: string };
    if (!payload?.audioContent) return null;
    const buf = Buffer.from(payload.audioContent, 'base64');
    return buf.length >= 256 ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let cachedTtsClient: GoogleGenAI | null = null;
let cachedTtsKey = '';

function getTtsGeminiClient(): GoogleGenAI | null {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
  if (!apiKey) return null;
  if (!cachedTtsClient || cachedTtsKey !== apiKey) {
    // Dedicated v1beta client required for speechMetadata & speechConfig in @google/genai 3.x
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedTtsKey = apiKey;
  }
  return cachedTtsClient;
}

function splitForPublicTts(text: string, maxLen = 180): string[] {
  const sentences = text
    .split(/(?<=[.!?…;:\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const s of sentences) {
    if (s.length <= maxLen) {
      const prev = chunks[chunks.length - 1];
      if (prev && prev.length + 1 + s.length <= maxLen) {
        chunks[chunks.length - 1] = `${prev} ${s}`;
      } else {
        chunks.push(s);
      }
      continue;
    }
    const words = s.split(/\s+/);
    let cur = '';
    for (const w of words) {
      if (cur && cur.length + 1 + w.length > maxLen) {
        chunks.push(cur);
        cur = w;
      } else {
        cur = cur ? `${cur} ${w}` : w;
      }
    }
    if (cur) chunks.push(cur);
  }
  return chunks.length > 0 ? chunks : [text.slice(0, maxLen)];
}

async function synthesizeViaGooglePublicTts(
  text: string,
  lang: 'vi' | 'en'
): Promise<Buffer | null> {
  const chunks = splitForPublicTts(text, 180).slice(0, 14);
  const tl = lang === 'en' ? 'en' : 'vi';
  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      if (arr.byteLength < 128) return null;
      buffers.push(Buffer.from(arr));
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return buffers.length > 0 ? Buffer.concat(buffers) : null;
}

interface CachedTtsAudio {
  buffer: Buffer;
  contentType: 'audio/wav' | 'audio/mpeg';
  provider: 'azure' | 'google_neural' | 'gemini' | 'google_tts';
}

const TTS_CACHE_MAX_ITEMS = 120;
const TTS_DISK_CACHE_MAX_FILES = 250;
const TTS_DISK_CACHE_DIR = path.resolve(process.cwd(), 'data', 'tts-cache');
const HEX_SHA256_RE = /^[a-f0-9]{64}$/;

const ttsAudioCache = new Map<string, CachedTtsAudio>();
const ttsInFlight = new Map<string, Promise<CachedTtsAudio>>();

// Serialized upstream pacing queue so parallel prefetch/skip bursts never trip Gemini TTS RPM limits
let ttsQueueTail: Promise<void> = Promise.resolve();
let lastUpstreamTtsCallAt = 0;
const TTS_MIN_GAP_MS = 180;

function enqueueUpstreamTts<T>(task: () => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const waitMs = Math.max(0, lastUpstreamTtsCallAt + TTS_MIN_GAP_MS - Date.now());
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    lastUpstreamTtsCallAt = Date.now();
    try {
      return await task();
    } finally {
      lastUpstreamTtsCallAt = Date.now();
    }
  };
  const next = ttsQueueTail.then(run, run);
  ttsQueueTail = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function getSafeDiskCachePath(cacheKey: string, ext: 'wav' | 'mp3'): string | null {
  if (!HEX_SHA256_RE.test(cacheKey)) return null;
  const targetPath = path.resolve(TTS_DISK_CACHE_DIR, `${cacheKey}.${ext}`);
  if (!targetPath.startsWith(TTS_DISK_CACHE_DIR + path.sep)) return null;
  return targetPath;
}

function readDiskCachedAudio(cacheKey: string): CachedTtsAudio | null {
  try {
    const mp3Path = getSafeDiskCachePath(cacheKey, 'mp3');
    if (mp3Path && fs.existsSync(mp3Path)) {
      const buf = fs.readFileSync(mp3Path);
      if (buf.length >= 256) {
        const now = new Date();
        fs.utimesSync(mp3Path, now, now);
        return { buffer: buf, contentType: 'audio/mpeg', provider: 'azure' };
      }
    }
    const wavPath = getSafeDiskCachePath(cacheKey, 'wav');
    if (wavPath && fs.existsSync(wavPath)) {
      const buf = fs.readFileSync(wavPath);
      if (buf.length >= 44) {
        const now = new Date();
        fs.utimesSync(wavPath, now, now);
        return { buffer: buf, contentType: 'audio/wav', provider: 'gemini' };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeDiskCachedAudio(cacheKey: string, item: CachedTtsAudio): void {
  try {
    const ext = item.contentType === 'audio/mpeg' ? 'mp3' : 'wav';
    const filePath = getSafeDiskCachePath(cacheKey, ext);
    if (!filePath || item.buffer.length < 44) return;
    fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
    fs.writeFileSync(filePath, item.buffer);

    // Bounded disk cache eviction (keep newest TTS_DISK_CACHE_MAX_FILES audio files)
    const entries = fs
      .readdirSync(TTS_DISK_CACHE_DIR)
      .filter((name) => name.endsWith('.wav') || name.endsWith('.mp3'));
    if (entries.length > TTS_DISK_CACHE_MAX_FILES) {
      const stats = entries
        .map((name) => {
          const full = path.resolve(TTS_DISK_CACHE_DIR, name);
          if (!full.startsWith(TTS_DISK_CACHE_DIR + path.sep)) return null;
          try {
            return { full, mtimeMs: fs.statSync(full).mtimeMs };
          } catch {
            return null;
          }
        })
        .filter((x): x is { full: string; mtimeMs: number } => Boolean(x))
        .sort((a, b) => a.mtimeMs - b.mtimeMs);
      const excess = stats.length - TTS_DISK_CACHE_MAX_FILES;
      for (let i = 0; i < excess; i += 1) {
        try {
          fs.unlinkSync(stats[i].full);
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // Disk cache is best-effort; memory cache still works
  }
}

function setCachedAudio(key: string, item: CachedTtsAudio): void {
  if (ttsAudioCache.has(key)) {
    ttsAudioCache.delete(key);
  }
  ttsAudioCache.set(key, item);
  while (ttsAudioCache.size > TTS_CACHE_MAX_ITEMS) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (!oldestKey) break;
    ttsAudioCache.delete(oldestKey);
  }
  writeDiskCachedAudio(key, item);
}

function extractGeminiStatus(err: any): number {
  if (typeof err?.status === 'number') return err.status;
  if (typeof err?.statusCode === 'number') return err.statusCode;
  const msg = String(err?.message || '');
  if (/429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) return 429;
  if (/503|UNAVAILABLE|overloaded/i.test(msg)) return 503;
  if (/403|PERMISSION_DENIED/i.test(msg)) return 403;
  if (/400|INVALID_ARGUMENT/i.test(msg)) return 400;
  if (/GEMINI_TTS_TIMEOUT|ETIMEDOUT|timeout/i.test(msg)) return 504;
  return 502;
}

export async function synthesizeArticleSpeech(params: {
  text: string;
  voiceId: StudioTtsVoiceId;
  lang: 'vi' | 'en';
  cacheKey: string;
}): Promise<{
  audioBuffer: Buffer;
  wavBuffer: Buffer;
  contentType: 'audio/wav' | 'audio/mpeg';
  provider: 'azure' | 'google_neural' | 'gemini' | 'google_tts';
  cacheHit: boolean;
}> {
  const cached = ttsAudioCache.get(params.cacheKey);
  if (cached) {
    ttsAudioCache.delete(params.cacheKey);
    ttsAudioCache.set(params.cacheKey, cached);
    return {
      audioBuffer: cached.buffer,
      wavBuffer: cached.buffer,
      contentType: cached.contentType,
      provider: cached.provider,
      cacheHit: true,
    };
  }

  const diskCached = readDiskCachedAudio(params.cacheKey);
  if (diskCached) {
    ttsAudioCache.set(params.cacheKey, diskCached);
    return {
      audioBuffer: diskCached.buffer,
      wavBuffer: diskCached.buffer,
      contentType: diskCached.contentType,
      provider: diskCached.provider,
      cacheHit: true,
    };
  }

  const existingPromise = ttsInFlight.get(params.cacheKey);
  if (existingPromise) {
    const item = await existingPromise;
    return {
      audioBuffer: item.buffer,
      wavBuffer: item.buffer,
      contentType: item.contentType,
      provider: item.provider,
      cacheHit: true,
    };
  }

  const voiceSpec = STUDIO_TTS_VOICES[params.voiceId] || STUDIO_TTS_VOICES.kore_north;

  const runPromise = (async (): Promise<CachedTtsAudio> => {
    // 1. Optional ultra-fast Azure Neural TTS fast-lane (500k free chars/mo, ~0.4s MP3)
    const azureMp3 = await synthesizeViaAzureSpeech(params.text, voiceSpec, params.lang);
    if (azureMp3) {
      const item: CachedTtsAudio = {
        buffer: azureMp3,
        contentType: 'audio/mpeg',
        provider: 'azure',
      };
      setCachedAudio(params.cacheKey, item);
      return item;
    }

    // 2. Optional Google Cloud Text-to-Speech Neural2 fast-lane (1M free chars/mo, ~0.4s MP3)
    const googleMp3 = await synthesizeViaGoogleCloudTts(params.text, voiceSpec, params.lang);
    if (googleMp3) {
      const item: CachedTtsAudio = {
        buffer: googleMp3,
        contentType: 'audio/mpeg',
        provider: 'google_neural',
      };
      setCachedAudio(params.cacheKey, item);
      return item;
    }

    // 3. Built-in Gemini Studio TTS (Flash Lite -> 2.5 Flash Preview -> 3.8 Flash)
    const ttsAi = getTtsGeminiClient();
    const modelPlan = [
      { model: 'gemini-3.8-flash-lite-tts', backoffMs: 0, useSpeechMetadata: true },
      { model: 'gemini-2.5-flash-preview-tts', backoffMs: 400, useSpeechMetadata: false },
      { model: 'gemini-3.8-flash-tts', backoffMs: 800, useSpeechMetadata: true },
    ] as const;

    let lastErr: any = null;
    const stylePrompt = params.lang === 'en' ? voiceSpec.styleEn : voiceSpec.styleVi;

    if (ttsAi) {
      for (let i = 0; i < modelPlan.length; i += 1) {
        const step = modelPlan[i];
        if (step.backoffMs > 0) {
          const jitter = Math.floor(Math.random() * 200);
          await new Promise((r) => setTimeout(r, step.backoffMs + jitter));
        }

        try {
          const wavBuffer = await enqueueUpstreamTts(async () => {
            const part: any = step.useSpeechMetadata
              ? { text: params.text, speechMetadata: { style: stylePrompt } }
              : { text: `${stylePrompt}:\n\n${params.text}` };
            const response = await Promise.race([
              ttsAi.models.generateContent({
                model: step.model,
                contents: [{ role: 'user', parts: [part] }],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: {
                        voiceName: voiceSpec.prebuiltVoice,
                      },
                    },
                  },
                },
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('GEMINI_TTS_TIMEOUT')), 20000)
              ),
            ]);

            const base64Audio =
              response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!base64Audio) {
              throw new GeminiTranslationError(
                'Không nhận được dữ liệu âm thanh từ máy chủ giọng đọc AI.',
                502,
                'EMPTY_AUDIO'
              );
            }

            return ensureValidWavBuffer(Buffer.from(base64Audio, 'base64'));
          });

          const item: CachedTtsAudio = {
            buffer: wavBuffer,
            contentType: 'audio/wav',
            provider: 'gemini',
          };
          setCachedAudio(params.cacheKey, item);
          return item;
        } catch (err: any) {
          lastErr = err;
        }
      }
    }

    // 4. Zero-key Native Vietnamese/English Cloud MP3 safety net
    const publicMp3 = await synthesizeViaGooglePublicTts(params.text, params.lang);
    if (publicMp3) {
      const item: CachedTtsAudio = {
        buffer: publicMp3,
        contentType: 'audio/mpeg',
        provider: 'google_tts',
      };
      setCachedAudio(params.cacheKey, item);
      return item;
    }

    if (lastErr instanceof GeminiTranslationError) throw lastErr;
    const status = extractGeminiStatus(lastErr);
    let msg = 'Dịch vụ giọng đọc studio AI tạm thời bận, vui lòng thử lại sau vài giây.';
    if (status === 400 || status === 403) {
      msg = 'API Key Gemini chưa hợp lệ hoặc chưa cấp quyền tạo giọng nói (kiểm tra Settings > Secrets).';
    } else if (status === 429 || status === 503) {
      msg = 'Hệ thống tạo giọng đọc AI đang có nhiều lượt yêu cầu, vui lòng thử lại sau ít giây.';
    }
    throw new GeminiTranslationError(msg, status, 'TTS_UPSTREAM_ERROR');
  })();

  ttsInFlight.set(params.cacheKey, runPromise);
  try {
    const item = await runPromise;
    return {
      audioBuffer: item.buffer,
      wavBuffer: item.buffer,
      contentType: item.contentType,
      provider: item.provider,
      cacheHit: false,
    };
  } finally {
    ttsInFlight.delete(params.cacheKey);
  }
}

export interface BaristaVisionRequest {
  imageBase64: string;
  mimeType: string;
  focusMode: 'espresso_puck' | 'crema_cup' | 'v60_phin_bed' | 'grind_beans';
  notes?: string;
  lang?: 'vi' | 'en';
}

export interface BaristaVisionResult {
  subjectRecognized: string;
  extractionScore: number;
  verdictLabel: string;
  visualFindings: string[];
  priorityFix: string;
  adjustments: {
    grind: string;
    temperature: string;
    doseRatio: string;
    technique: string;
  };
  roarBeanPairing: string;
}

export async function analyzeBaristaBrewPhoto(
  input: BaristaVisionRequest
): Promise<BaristaVisionResult> {
  const ai = getGeminiClient();
  const isEn = input.lang === 'en';
  const focusMap: Record<BaristaVisionRequest['focusMode'], string> = {
    espresso_puck: 'Spent Espresso Puck (look for channeling pinholes, cracks, uneven tamp slant, wet/soupy surface, screen imprint)',
    crema_cup: 'Espresso Crema or Brewed Coffee Cup (look for hazelnut tiger-striping, pale blonde thin crema, dark burnt ring, bubbles)',
    v60_phin_bed: 'V60 Pour-Over or Vietnamese Phin Coffee Bed (look for flat bed vs crater/walls, excessive silty fines, uneven saturation)',
    grind_beans: 'Coffee Grounds or Roasted Beans / Coffee Bag (assess grind uniformity, boulders vs fines, roast color uniformity, surface oil, freshness)',
  };

  const prompt = isEn
    ? `Analyze this barista photo focused on: ${focusMap[input.focusMode]}. User context: "${input.notes || 'None'}". Provide an honest, practical, SCA-grounded visual extraction diagnosis in English. If the photo is not coffee-related, gently say so in subjectRecognized and give score 0.`
    : `Phân tích hình ảnh pha chế cà phê này với trọng tâm: ${focusMap[input.focusMode]}. Ghi chú người dùng: "${input.notes || 'Không có'}". Đưa ra chẩn đoán chiết xuất trực quan, thực tế, chuẩn SCA bằng Tiếng Việt tự nhiên, dễ áp dụng ngay cho ly tiếp theo. Nếu ảnh không liên quan đến cà phê/pha chế, hãy nêu rõ lịch sự trong subjectRecognized và chấm điểm 0.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: input.mimeType || 'image/jpeg',
            data: input.imageBase64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      systemInstruction:
        'You are the Head Q-Grader & Barista Trainer at ROAR COFFEE Vietnam. Return ONLY valid JSON matching the exact schema. Be specific, encouraging, and technically accurate.',
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subjectRecognized: { type: Type.STRING, description: 'What is clearly visible in the photo' },
          extractionScore: { type: Type.INTEGER, description: 'Visual quality score from 0 to 100' },
          verdictLabel: { type: Type.STRING, description: 'Short 3-6 word diagnosis verdict' },
          visualFindings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 4 concrete visual observations spotted in the image',
          },
          priorityFix: { type: Type.STRING, description: 'Single highest-impact fix for the next cup' },
          adjustments: {
            type: Type.OBJECT,
            properties: {
              grind: { type: Type.STRING, description: 'Specific grind size adjustment' },
              temperature: { type: Type.STRING, description: 'Specific brew water temperature recommendation' },
              doseRatio: { type: Type.STRING, description: 'Specific coffee dose or brew ratio adjustment' },
              technique: { type: Type.STRING, description: 'Specific distribution, tamp, bloom, or pour technique' },
            },
            required: ['grind', 'temperature', 'doseRatio', 'technique'],
          },
          roarBeanPairing: { type: Type.STRING, description: 'Suggested ROAR COFFEE roast style best suited for this brew setup' },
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

  const raw = (response.text || '{}').trim();
  const parsed = JSON.parse(raw) as BaristaVisionResult;
  return {
    subjectRecognized: parsed.subjectRecognized || (isEn ? 'Coffee brew sample' : 'Mẫu pha chế cà phê'),
    extractionScore: Math.max(0, Math.min(100, Number(parsed.extractionScore) || 0)),
    verdictLabel: parsed.verdictLabel || (isEn ? 'Visual Audit Ready' : 'Đã phân tích ảnh'),
    visualFindings: Array.isArray(parsed.visualFindings) ? parsed.visualFindings.slice(0, 5) : [],
    priorityFix: parsed.priorityFix || '',
    adjustments: {
      grind: parsed.adjustments?.grind || '-',
      temperature: parsed.adjustments?.temperature || '-',
      doseRatio: parsed.adjustments?.doseRatio || '-',
      technique: parsed.adjustments?.technique || '-',
    },
    roarBeanPairing: parsed.roarBeanPairing || 'ROAR Espresso Gold / Phin Heritage',
  };
}




