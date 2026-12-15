import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

type SpeechLang = 'vi' | 'en';
type StudioTtsVoiceId =
  | 'kore_north'
  | 'zephyr_south'
  | 'charon_warm'
  | 'charon_south'
  | 'puck_bright'
  | 'fenrir_deep';

interface VoiceSpec {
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

const VOICE_SPECS: Record<StudioTtsVoiceId, VoiceSpec> = {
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

const VOICE_ID_ALIASES: Record<string, StudioTtsVoiceId> = {
  aoede_south: 'zephyr_south',
  zephyr_light: 'zephyr_south',
  puck_barista: 'puck_bright',
  charon_male: 'charon_warm',
};

function normalizeVoiceId(raw: string): StudioTtsVoiceId {
  const key = String(raw || '').trim();
  if (Object.prototype.hasOwnProperty.call(VOICE_SPECS, key)) {
    return key as StudioTtsVoiceId;
  }
  if (Object.prototype.hasOwnProperty.call(VOICE_ID_ALIASES, key)) {
    return VOICE_ID_ALIASES[key];
  }
  return 'kore_north';
}

// Self-contained deterministic VI/EN language detection (mirrors src/lib/speechLanguage.ts)
const VI_UNIQUE_CHARS_RE =
  /[ăâđêôơưằắặẳẵầấậẩẫềếệểễồốộổỗờớợởỡừứựửữàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/gi;
const VI_STRICT_CHARS_RE =
  /[ăđơưằắặẳẵầấậẩẫệểễồốộổỗờớợởỡừứựửữạảãẹẻẽịỉĩọỏõụủũỳýỵỷỹ]/gi;

const VI_SIGNAL_WORDS = new Set([
  'cua', 'va', 'la', 'trong', 'voi', 'cho', 'duoc', 'nguoi', 'khong', 'nhung',
  'cac', 'mot', 'nay', 'khi', 'tai', 'tu', 'den', 'theo', 'cung', 'nhu',
  'hoac', 'de', 'co', 'se', 'da', 'dang', 'ra', 'vao', 'len', 'xuong',
  'ca', 'phe', 'hat', 'rang', 'xay', 'pha', 'huong', 'vi', 'nuoc', 'nhiet',
  'do', 'tach', 'phin', 'quan', 'gia', 'thi', 'truong', 'viet', 'nam', 'tay',
  'nguyen', 'buoc', 'luu', 'y', 'giup', 'tao', 'nen', 'dam', 'ngot', 'chua',
  'dang', 'thom', 'moi', 'ngay', 'bai', 'viet', 'ban', 'tin', 'sang', 'chao',
  'nhac', 'nho', 'gio', 'uong', 'nghi', 'ngu', 'nhe',
]);

const EN_FUNCTION_WORDS = new Set([
  'the', 'and', 'is', 'are', 'was', 'were', 'of', 'to', 'in', 'with',
  'for', 'that', 'this', 'from', 'by', 'on', 'at', 'as', 'an', 'be',
  'or', 'not', 'but', 'have', 'has', 'had', 'will', 'can', 'should', 'would',
  'your', 'our', 'their', 'which', 'when', 'where', 'how', 'what', 'more', 'most',
  'it', 'its', 'into', 'over', 'about', 'after', 'before', 'between', 'through',
]);

const EN_SIGNAL_WORDS = new Set([
  ...EN_FUNCTION_WORDS,
  'coffee', 'roast', 'roasted', 'roasting', 'beans', 'bean', 'brew', 'brewing', 'water',
  'flavor', 'flavour', 'notes', 'aroma', 'aromatics', 'temperature', 'extraction', 'cup',
  'pour', 'taste', 'guide', 'step', 'market', 'price', 'prices', 'morning', 'medium',
  'highlands', 'specialty', 'espresso', 'grind', 'ratio', 'sweetness', 'body', 'balance',
  'acidity', 'aftertaste', 'profile', 'origin', 'harvest', 'process', 'quality', 'delivers',
  'reminder', 'gentle', 'hello', 'good', 'time', 'focus', 'sleep', 'caffeine', 'hydrate',
]);

function stripVietnameseTones(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function detectSpeechLanguageDetailed(
  text: string,
  fallback: SpeechLang = 'vi'
): { lang: SpeechLang; confidence: 'high' | 'medium' | 'low' } {
  const clean = String(text || '').trim();
  if (!clean) return { lang: fallback, confidence: 'low' };

  const withoutCafe = clean.replace(/\bcaf[eé]\b/gi, 'cafe');
  const tokens = withoutCafe
    .toLowerCase()
    .split(/[^a-zàáạảãăằắặẳẵâầấậẩẫèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/i)
    .filter((w) => w.length >= 2);

  const wordCount = Math.max(1, tokens.length);
  let viScore = 0;
  let enScore = 0;
  let viDiacriticTokens = 0;
  let viStrictTokens = 0;
  let enFunctionHits = 0;

  for (const tok of tokens) {
    const hasDiacritic = VI_UNIQUE_CHARS_RE.test(tok);
    VI_UNIQUE_CHARS_RE.lastIndex = 0;
    const hasStrict = VI_STRICT_CHARS_RE.test(tok);
    VI_STRICT_CHARS_RE.lastIndex = 0;
    const ascii = stripVietnameseTones(tok);

    if (hasDiacritic) {
      viDiacriticTokens += 1;
      if (hasStrict) viStrictTokens += 1;
      viScore += VI_SIGNAL_WORDS.has(ascii) ? 2.6 : hasStrict ? 1.25 : 0.9;
    } else if (EN_FUNCTION_WORDS.has(ascii)) {
      enFunctionHits += 1;
      enScore += 2.4;
    } else if (EN_SIGNAL_WORDS.has(ascii)) {
      enScore += 1.6;
    } else if (VI_SIGNAL_WORDS.has(ascii)) {
      viScore += 0.35;
    }
  }

  const diacriticTokenRatio = viDiacriticTokens / wordCount;
  if (diacriticTokenRatio >= 0.4) {
    viScore += viStrictTokens * 0.6;
  }

  if (diacriticTokenRatio >= 0.32 && viScore > enScore * 1.25) {
    return { lang: 'vi', confidence: 'high' };
  }
  if ((enFunctionHits >= 2 || enScore >= 4.0) && enScore > viScore * 1.25) {
    return { lang: 'en', confidence: 'high' };
  }
  if (viScore > enScore * 1.2 && (viStrictTokens >= 2 || viScore >= 2.5)) {
    return { lang: 'vi', confidence: 'medium' };
  }
  if (enScore > viScore * 1.15 && enScore >= 2.0) {
    return { lang: 'en', confidence: 'medium' };
  }
  if (viStrictTokens >= 2 && enFunctionHits === 0) {
    return { lang: 'vi', confidence: 'medium' };
  }
  if (viScore > enScore) return { lang: 'vi', confidence: 'low' };
  if (enScore > viScore) return { lang: 'en', confidence: 'low' };
  return { lang: fallback, confidence: 'low' };
}

function resolveTtsLanguage(
  text: string,
  requestedLang?: unknown,
  forceLang = false
): SpeechLang {
  const req = String(requestedLang || 'auto').toLowerCase();
  const explicit: SpeechLang | null = req === 'en' ? 'en' : req === 'vi' ? 'vi' : null;
  if (forceLang && explicit) return explicit;
  const detected = detectSpeechLanguageDetailed(text, explicit || 'vi');
  if (!explicit || req === 'auto') return detected.lang;
  if (detected.confidence === 'high' || detected.confidence === 'medium') {
    return detected.lang;
  }
  return explicit;
}

function ensureValidWavBuffer(rawBuf: Buffer, sampleRate = 24000): Buffer {
  if (
    rawBuf.length >= 44 &&
    rawBuf.toString('ascii', 0, 4) === 'RIFF' &&
    rawBuf.toString('ascii', 8, 12) === 'WAVE'
  ) {
    return rawBuf;
  }
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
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

interface CachedClip {
  buffer: Buffer;
  contentType: 'audio/mpeg' | 'audio/wav';
  provider: 'azure' | 'google_neural' | 'gemini' | 'google_tts';
}

const clipCache = new Map<string, CachedClip>();
const MAX_CACHE_ITEMS = 64;
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 60;

let cachedTtsAi: GoogleGenAI | null = null;
let cachedKey = '';

function getTtsAi(): GoogleGenAI | null {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
  if (!apiKey) return null;
  if (!cachedTtsAi || cachedKey !== apiKey) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }
  return cachedTtsAi;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function synthesizeViaAzure(
  text: string,
  voiceSpec: VoiceSpec,
  lang: SpeechLang
): Promise<Buffer | null> {
  const key = (process.env.AZURE_SPEECH_KEY || '').trim();
  const region = (process.env.AZURE_SPEECH_REGION || '').trim();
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
    ? `<prosody ${prosodyAttrs}>${escapeXml(text)}</prosody>`
    : escapeXml(text);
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

async function synthesizeViaGoogleCloud(
  text: string,
  voiceSpec: VoiceSpec,
  lang: SpeechLang
): Promise<Buffer | null> {
  const apiKey = (process.env.GOOGLE_TTS_API_KEY || '').trim();
  if (!apiKey) return null;

  const voiceName = lang === 'en' ? voiceSpec.googleEn : voiceSpec.googleVi;
  const languageCode = lang === 'en' ? 'en-US' : 'vi-VN';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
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

async function synthesizeViaGemini(
  text: string,
  voiceSpec: VoiceSpec,
  lang: SpeechLang
): Promise<Buffer | null> {
  const ttsAi = getTtsAi();
  if (!ttsAi) return null;

  const stylePrompt = lang === 'en' ? voiceSpec.styleEn : voiceSpec.styleVi;
  const attempts: Array<{ model: string; useSpeechMetadata: boolean }> = [
    { model: 'gemini-3.8-flash-lite-tts', useSpeechMetadata: true },
    { model: 'gemini-2.5-flash-preview-tts', useSpeechMetadata: false },
    { model: 'gemini-3.8-flash-tts', useSpeechMetadata: true },
  ];

  for (let i = 0; i < attempts.length; i += 1) {
    const step = attempts[i];
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 350));
    }
    try {
      const part: any = step.useSpeechMetadata
        ? {
            text,
            speechMetadata: { style: stylePrompt },
          }
        : {
            text: `${stylePrompt}:\n\n${text}`,
          };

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
          setTimeout(() => reject(new Error('GEMINI_TTS_TIMEOUT')), 16000)
        ),
      ]);

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) continue;
      const rawBuf = Buffer.from(base64Audio, 'base64');
      if (rawBuf.length < 256) continue;
      return ensureValidWavBuffer(rawBuf, 24000);
    } catch {
      // Try next Gemini TTS model before falling through to zero-key cloud TTS
    }
  }

  return null;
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

    // Split long sentence cleanly by commas or words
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
  lang: SpeechLang
): Promise<Buffer | null> {
  const chunks = splitForPublicTts(text, 180).slice(0, 14);
  const tl = lang === 'en' ? 'en' : 'vi';
  const buffers: Buffer[] = [];

  for (const chunk of chunks) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(
        chunk
      )}`;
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
      if (total > 32 * 1024) {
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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQ) {
    res.statusCode = 429;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Retry-After', '3');
    res.end(
      JSON.stringify({
        error: 'Bạn đang gửi yêu cầu đọc audio quá nhanh, vui lòng thử lại sau vài giây.',
        code: 'RATE_LIMITED',
      })
    );
    return;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Yêu cầu không hợp lệ.' }));
    return;
  }

  const rawText = typeof body.text === 'string' ? body.text : '';
  const cleanText = rawText.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanText || cleanText.length < 2) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Nội dung cần đọc không hợp lệ.', code: 'INVALID_TEXT' }));
    return;
  }
  if (cleanText.length > 1800) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Đoạn văn bản vượt quá 1800 ký tự.', code: 'TEXT_TOO_LONG' }));
    return;
  }

  const resolvedLang = resolveTtsLanguage(cleanText, body.lang, body.forceLang === true);
  const voiceId = normalizeVoiceId(String(body.voiceId || 'kore_north'));
  const voiceSpec = VOICE_SPECS[voiceId];

  const cacheKey = crypto
    .createHash('sha256')
    .update(`v3|${resolvedLang}|${voiceId}|${cleanText}`)
    .digest('hex');

  const sendClip = (clip: CachedClip, cacheStatus: 'HIT' | 'MISS') => {
    res.statusCode = 200;
    res.setHeader('Content-Type', clip.contentType);
    res.setHeader('Content-Length', String(clip.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.setHeader('X-TTS-Cache', cacheStatus);
    res.setHeader('X-TTS-Provider', clip.provider);
    res.setHeader('X-TTS-Detected-Lang', resolvedLang);
    res.setHeader(
      'Access-Control-Expose-Headers',
      'X-TTS-Detected-Lang, X-TTS-Provider, X-TTS-Cache'
    );
    res.end(clip.buffer);
  };

  const cached = clipCache.get(cacheKey);
  if (cached) {
    clipCache.delete(cacheKey);
    clipCache.set(cacheKey, cached);
    sendClip(cached, 'HIT');
    return;
  }

  try {
    let clip: CachedClip | null = null;

    // 1. Optional ultra-fast Microsoft Azure Neural TTS fast-lane
    const azureMp3 = await synthesizeViaAzure(cleanText, voiceSpec, resolvedLang);
    if (azureMp3) {
      clip = { buffer: azureMp3, contentType: 'audio/mpeg', provider: 'azure' };
    }

    // 2. Optional Google Cloud Neural2 TTS fast-lane
    if (!clip) {
      const googleMp3 = await synthesizeViaGoogleCloud(cleanText, voiceSpec, resolvedLang);
      if (googleMp3) {
        clip = { buffer: googleMp3, contentType: 'audio/mpeg', provider: 'google_neural' };
      }
    }

    // 3. Gemini Studio Neural TTS (supports both 3.8 preview and public 2.5-flash-preview-tts)
    if (!clip) {
      const geminiWav = await synthesizeViaGemini(cleanText, voiceSpec, resolvedLang);
      if (geminiWav) {
        clip = { buffer: geminiWav, contentType: 'audio/wav', provider: 'gemini' };
      }
    }

    // 4. Zero-key Native Vietnamese/English Cloud MP3 fallback so Vercel never returns 503
    if (!clip) {
      const publicMp3 = await synthesizeViaGooglePublicTts(cleanText, resolvedLang);
      if (publicMp3) {
        clip = { buffer: publicMp3, contentType: 'audio/mpeg', provider: 'google_tts' };
      }
    }

    if (!clip) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Retry-After', '3');
      res.end(
        JSON.stringify({
          error: 'Hệ thống tạo giọng đọc AI tạm thời bận, vui lòng thử lại sau ít giây.',
          code: 'TTS_UPSTREAM_ERROR',
        })
      );
      return;
    }

    clipCache.set(cacheKey, clip);
    while (clipCache.size > MAX_CACHE_ITEMS) {
      const oldest = clipCache.keys().next().value;
      if (!oldest) break;
      clipCache.delete(oldest);
    }

    sendClip(clip, 'MISS');
  } catch {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Dịch vụ giọng đọc studio AI tạm thời bận, vui lòng thử lại sau vài giây.',
        code: 'TTS_UPSTREAM_ERROR',
      })
    );
  }
}
