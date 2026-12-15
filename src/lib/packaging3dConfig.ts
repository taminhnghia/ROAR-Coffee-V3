export type Packaging3DModelType = 'bag' | 'gift_box';
export type Packaging3DFinishKey = 'emerald' | 'obsidian' | 'kraft' | 'gold';

export interface ProductPackaging3DConfig {
  enabled: boolean;
  model: Packaging3DModelType;
  finish: Packaging3DFinishKey;
  allowModelSwitch?: boolean;
  displayTitle?: string;
  displaySubtitle?: string;
  originLabel?: string;
  roastLabel?: string;
  weightLabel?: string;
  customArtworkUrl?: string;
}

const VALID_MODELS: Packaging3DModelType[] = ['bag', 'gift_box'];
const VALID_FINISHES: Packaging3DFinishKey[] = ['emerald', 'obsidian', 'kraft', 'gold'];

function cleanText(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Validates custom label artwork URLs or media keys.
 * Allows only relative /uploads/ or /assets/ paths, safe media keys, or https:// URLs.
 * Rejects javascript:, data:, vbscript:, and SVG script vectors.
 */
export function sanitizeArtworkUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300) return '';
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
  if (/\.svg(\?.*)?$/i.test(trimmed)) return '';
  if (/^[a-zA-Z0-9_-]{2,80}$/.test(trimmed)) return trimmed;
  if (/^\/(uploads|assets|images|media)\/[a-zA-Z0-9/_\-.%]+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

/**
 * Parses a product's `packaging_3d_json` (or object) and returns the normalized
 * config ONLY when 3D showcase is explicitly enabled. Returns `null` when
 * unconfigured or disabled so storefronts completely hide 3D triggers.
 */
export function parsePackaging3DConfig(raw: unknown): ProductPackaging3DConfig | null {
  if (!raw) return null;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  } else if (typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }

  if (!obj || obj.enabled !== true) return null;

  const model: Packaging3DModelType = VALID_MODELS.includes(obj.model as Packaging3DModelType)
    ? (obj.model as Packaging3DModelType)
    : 'bag';
  const finish: Packaging3DFinishKey = VALID_FINISHES.includes(obj.finish as Packaging3DFinishKey)
    ? (obj.finish as Packaging3DFinishKey)
    : 'emerald';

  return {
    enabled: true,
    model,
    finish,
    allowModelSwitch: Boolean(obj.allowModelSwitch),
    displayTitle: cleanText(obj.displayTitle, 72) || undefined,
    displaySubtitle: cleanText(obj.displaySubtitle, 96) || undefined,
    originLabel: cleanText(obj.originLabel, 64) || undefined,
    roastLabel: cleanText(obj.roastLabel, 64) || undefined,
    weightLabel: cleanText(obj.weightLabel, 48) || undefined,
    customArtworkUrl: sanitizeArtworkUrl(obj.customArtworkUrl) || undefined,
  };
}

/**
 * Normalizes and validates incoming Admin CMS 3D packaging config for SQLite storage.
 * Returns empty string `''` when disabled or invalid so unconfigured products stay clean.
 */
export function sanitizePackaging3DConfigForDb(input: unknown): string {
  const parsed = parsePackaging3DConfig(input);
  if (!parsed) return '';
  return JSON.stringify(parsed);
}

export const PACKAGING_3D_FINISH_OPTIONS: Array<{
  key: Packaging3DFinishKey;
  labelVi: string;
  labelEn: string;
  swatch: string;
}> = [
  { key: 'emerald', labelVi: 'Lục Bảo ROAR', labelEn: 'ROAR Emerald', swatch: '#0D4A37' },
  { key: 'obsidian', labelVi: 'Đen Huyền Reserve', labelEn: 'Obsidian Matte', swatch: '#181A19' },
  { key: 'kraft', labelVi: 'Kraft Mộc Tự Nhiên', labelEn: 'Artisan Kraft', swatch: '#A47D55' },
  { key: 'gold', labelVi: 'Vàng Champagne', labelEn: 'Champagne Gold', swatch: '#C9A96E' },
];
