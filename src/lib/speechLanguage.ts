export type SpeechLang = 'vi' | 'en';
export type SpeechLangMode = 'auto' | 'vi' | 'en';

// Characters unique to Vietnamese orthography (strongly diagnostic of Vietnamese)
const VI_UNIQUE_CHARS_RE =
  /[ăâđêôơưằắặẳẵầấậẩẫềếệểễồốộổỗờớợởỡừứựửữàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/gi;

// Strictly Vietnamese-only characters that almost never appear in English or French loanwords like "café"
const VI_STRICT_CHARS_RE =
  /[ăđơưằắặẳẵầấậẩẫệểễồốộổỗờớợởỡừứựửữạảãẹẻẽịỉĩọỏõụủũỳýỵỷỹ]/gi;

const VI_SIGNAL_WORDS = new Set([
  'cua', 'va', 'la', 'trong', 'voi', 'cho', 'duoc', 'nguoi', 'khong', 'nhung',
  'cac', 'mot', 'nay', 'khi', 'tai', 'tu', 'den', 'theo', 'cung', 'nhu',
  'hoac', 'de', 'co', 'se', 'da', 'dang', 'ra', 'vao', 'len', 'xuong',
  'ca', 'phe', 'hat', 'rang', 'xay', 'pha', 'huong', 'vi', 'nuoc', 'nhiet',
  'do', 'tach', 'phin', 'quan', 'gia', 'thi', 'truong', 'viet', 'nam', 'tay',
  'nguyen', 'buoc', 'luu', 'y', 'giup', 'tao', 'nen', 'dam', 'da', 'ngot',
  'chua', 'dang', 'thom', 'moi', 'ngay', 'bai', 'viet', 'ban', 'tin', 'sang',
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
]);

function stripVietnameseTones(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export interface SpeechLangDetectionResult {
  lang: SpeechLang;
  confidence: 'high' | 'medium' | 'low';
  viScore: number;
  enScore: number;
}

/**
 * Deterministic, fast Vietnamese vs English language detector tuned for coffee editorial,
 * technical brewing guides, and bilingual text containing loanwords (e.g., "café", "Đắk Lắk",
 * "Espresso", "Pour-Over").
 */
export function detectSpeechLanguageDetailed(
  text: string,
  fallback: SpeechLang = 'vi'
): SpeechLangDetectionResult {
  const clean = String(text || '').trim();
  if (!clean) {
    return { lang: fallback, confidence: 'low', viScore: 0, enScore: 0 };
  }

  // Ignore common loanword "café" when counting Vietnamese diacritics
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
      if (VI_SIGNAL_WORDS.has(ascii)) {
        viScore += 2.6;
      } else {
        viScore += hasStrict ? 1.25 : 0.9;
      }
    } else {
      if (EN_FUNCTION_WORDS.has(ascii)) {
        enFunctionHits += 1;
        enScore += 2.4;
      } else if (EN_SIGNAL_WORDS.has(ascii)) {
        enScore += 1.6;
      } else if (VI_SIGNAL_WORDS.has(ascii)) {
        // Unaccented Vietnamese words get smaller weight so English text isn't misread
        viScore += 0.35;
      }
    }
  }

  // Ratio of tokens containing Vietnamese diacritics (prevents 1-2 Vietnamese place names in
  // an otherwise English sentence from overriding strong English grammar).
  const diacriticTokenRatio = viDiacriticTokens / wordCount;
  if (diacriticTokenRatio >= 0.4) {
    viScore += viStrictTokens * 0.6;
  }

  if (diacriticTokenRatio >= 0.32 && viScore > enScore * 1.25) {
    return { lang: 'vi', confidence: 'high', viScore, enScore };
  }
  if ((enFunctionHits >= 2 || enScore >= 4.0) && enScore > viScore * 1.25) {
    return { lang: 'en', confidence: 'high', viScore, enScore };
  }
  if (viScore > enScore * 1.2 && (viStrictTokens >= 2 || viScore >= 2.5)) {
    return { lang: 'vi', confidence: 'medium', viScore, enScore };
  }
  if (enScore > viScore * 1.15 && enScore >= 2.0) {
    return { lang: 'en', confidence: 'medium', viScore, enScore };
  }
  if (viStrictTokens >= 2 && enFunctionHits === 0) {
    return { lang: 'vi', confidence: 'medium', viScore, enScore };
  }
  if (viScore > enScore) {
    return { lang: 'vi', confidence: 'low', viScore, enScore };
  }
  if (enScore > viScore) {
    return { lang: 'en', confidence: 'low', viScore, enScore };
  }

  return { lang: fallback, confidence: 'low', viScore, enScore };
}

export function detectSpeechLanguage(
  text: string,
  fallback: SpeechLang = 'vi'
): SpeechLang {
  return detectSpeechLanguageDetailed(text, fallback).lang;
}
