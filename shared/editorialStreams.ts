/**
 * Shared Editorial Stream, Workflow & Market Bulletin Helpers
 * Pure TypeScript (zero Node/DOM imports) so frontend, Express, and Vercel serverless share identical rules.
 */

export type EditorialStream = 'journal' | 'roar_journey' | 'market_news';
export type EditorialWorkflowStatus = 'draft' | 'qc_pending' | 'published' | 'archived';

export const EDITORIAL_STREAMS: readonly EditorialStream[] = [
  'journal',
  'roar_journey',
  'market_news',
] as const;

export const EDITORIAL_WORKFLOW_STATES: ReadonlySet<string> = new Set([
  'draft',
  'qc_pending',
  'published',
  'archived',
]);

export const EDITORIAL_WORKFLOW_TRANSITIONS: Record<string, ReadonlySet<string>> = {
  draft: new Set(['qc_pending', 'archived']),
  qc_pending: new Set(['draft', 'published', 'archived']),
  published: new Set(['draft', 'archived']),
  archived: new Set(['draft']),
};

export function normalizeEditorialStream(raw: unknown): EditorialStream {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  if (
    s === 'market-news' ||
    s === 'market-bulletin' ||
    s === 'ban-tin-thi-truong' ||
    s === 'market'
  ) {
    return 'market_news';
  }
  if (s === 'roar-journey' || s === 'journey' || s === 'cj-journey') {
    return 'roar_journey';
  }
  return 'journal';
}

export function isExplicitMarketNewsStream(raw: unknown): boolean {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  return (
    s === 'market-news' ||
    s === 'market-bulletin' ||
    s === 'ban-tin-thi-truong'
  );
}

/**
 * Strict editorial stream classifier.
 * Market Bulletin ONLY accepts articles explicitly assigned to `stream = 'market_news'`
 * (or legacy `series` explicitly equal to `market-news` / `market_news` / `ban-tin-thi-truong`).
 * NEVER pulls generic Journal (B001–B080) or ROAR Journey (CJ000–CJ150) articles by regex heuristics.
 */
export function resolveArticleStream(article: {
  stream?: unknown;
  series?: unknown;
}): EditorialStream {
  if (article?.stream !== undefined && String(article.stream).trim() !== '') {
    return normalizeEditorialStream(article.stream);
  }
  if (isExplicitMarketNewsStream(article?.series)) {
    return 'market_news';
  }
  const ser = String(article?.series || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  if (ser === 'roar-journey') {
    return 'roar_journey';
  }
  return 'journal';
}

export function isMarketNewsArticle(article: {
  stream?: unknown;
  series?: unknown;
}): boolean {
  return resolveArticleStream(article) === 'market_news';
}

export function isPublishedArticleRecord(article: {
  published?: unknown;
  workflow_status?: unknown;
}): boolean {
  const pubFlag = article?.published === 1 || article?.published === true;
  if (!pubFlag) return false;
  const wf = String(article?.workflow_status || '').trim().toLowerCase();
  if (!wf) return true;
  return wf === 'published';
}

export function normalizeBulletinDate(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return '';
  }
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function normalizeOrdinal(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(999, n);
}

export function normalizeContractMonth(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 1 || n > 12) return null;
  return n;
}

export function normalizeContractYear(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 2000 || n > 2100) return null;
  return n;
}

export function normalizePriceValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const cleaned = String(raw).replace(/,/g, '').trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export type MarketInstrumentType =
  | 'arabica_futures'
  | 'robusta_futures'
  | 'vietnam_domestic'
  | 'culi'
  | 'other';

export const MARKET_INSTRUMENT_TYPES: ReadonlySet<MarketInstrumentType> = new Set([
  'arabica_futures',
  'robusta_futures',
  'vietnam_domestic',
  'culi',
  'other',
]);

export interface MarketObservation {
  id?: string;
  instrument_type: MarketInstrumentType;
  label: string;
  contract_month: number | null;
  contract_year: number | null;
  observation_date: string;
  session_status: string;
  currency: string;
  unit: string;
  price_value: number | null;
  price_min: number | null;
  price_max: number | null;
  price_change: number | null;
  price_change_pct: number | null;
  source_label: string;
  source_url: string;
  data_cutoff_at: string;
}

function normalizeSignedNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const cleaned = String(raw).replace(/,/g, '').trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return n;
}

function normalizeIsoTimestampOrEmpty(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return '';
  const ts = Date.parse(s);
  if (Number.isNaN(ts)) return '';
  return s.slice(0, 40);
}

/**
 * Normalizes an array of independent market observations for one bulletin.
 * Preserves explicit nulls/empty strings when data is unavailable — NEVER fabricates missing values.
 */
export function normalizeMarketObservations(raw: unknown): MarketObservation[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return [];
    }
  } else {
    return [];
  }

  return list
    .slice(0, 20)
    .map((entry): MarketObservation | null => {
      if (!entry || typeof entry !== 'object') return null;
      const e = entry as Record<string, unknown>;
      const rawInst = String(e.instrument_type || 'other').trim().toLowerCase() as MarketInstrumentType;
      const instrument_type: MarketInstrumentType = MARKET_INSTRUMENT_TYPES.has(rawInst)
        ? rawInst
        : 'other';
      const label = String(e.label || '').trim().slice(0, 120);
      const price_value = normalizePriceValue(e.price_value);
      const price_min = normalizePriceValue(e.price_min);
      const price_max = normalizePriceValue(e.price_max);
      const observation_date = normalizeBulletinDate(e.observation_date);
      const source_label = String(e.source_label || '').trim().slice(0, 160);
      const source_url = isSafeHttpReferenceUrl(e.source_url);
      // Skip completely blank placeholder rows
      if (!label && price_value === null && price_min === null && price_max === null && !observation_date && !source_label && !source_url) {
        return null;
      }
      // Enforce valid range ordering when both min and max are supplied
      let safeMin = price_min;
      let safeMax = price_max;
      if (safeMin !== null && safeMax !== null && safeMin > safeMax) {
        safeMin = price_max;
        safeMax = price_min;
      }
      const rawId = String(e.id || '').trim().slice(0, 64);
      return {
        ...(rawId ? { id: rawId } : {}),
        instrument_type,
        label,
        contract_month: normalizeContractMonth(e.contract_month),
        contract_year: normalizeContractYear(e.contract_year),
        observation_date,
        session_status: String(e.session_status || '').trim().slice(0, 80),
        currency: String(e.currency || '').trim().toUpperCase().slice(0, 10),
        unit: String(e.unit || '').trim().slice(0, 40),
        price_value,
        price_min: safeMin,
        price_max: safeMax,
        price_change: normalizeSignedNumber(e.price_change),
        price_change_pct: normalizeSignedNumber(e.price_change_pct),
        source_label,
        source_url,
        data_cutoff_at: normalizeIsoTimestampOrEmpty(e.data_cutoff_at),
      };
    })
    .filter((item): item is MarketObservation => item !== null);
}

export function toEditorialSlug(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function buildCanonicalEditorialSlug(opts: {
  stream: EditorialStream;
  bulletinDate?: string;
  ordinal?: number;
  slug?: string;
  title?: string;
}): string {
  const explicit = toEditorialSlug(opts.slug || '');
  if (explicit) return explicit;
  const date = normalizeBulletinDate(opts.bulletinDate);
  const ord = normalizeOrdinal(opts.ordinal);
  if (opts.stream === 'market_news' && date && ord > 0) {
    return `ban-tin-ca-phe-${date}-${String(ord).padStart(2, '0')}`;
  }
  return toEditorialSlug(opts.title || '') || `bai-viet-${Date.now()}`;
}

export function isSafeHttpReferenceUrl(raw: unknown): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export interface ParsedPastedArticle {
  titleVi: string;
  excerptVi: string;
  contentVi: string;
  bulletinDate: string;
  sourceUrl: string;
  sourceLabel: string;
}

/**
 * Safely parses pasted Markdown or plain Word text into structured draft fields.
 * Plain text only — zero HTML interpretation or injection.
 */
export function parsePastedMarkdownOrWordText(raw: string): ParsedPastedArticle {
  const normalized = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();

  if (!normalized) {
    return {
      titleVi: '',
      excerptVi: '',
      contentVi: '',
      bulletinDate: '',
      sourceUrl: '',
      sourceLabel: '',
    };
  }

  const lines = normalized.split('\n');
  let titleVi = '';
  const bodyLines: string[] = [];
  let sourceUrl = '';
  let sourceLabel = '';
  let bulletinDate = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!titleVi && line) {
      titleVi = line.replace(/^#{1,3}\s+/, '').replace(/^\*\*(.+)\*\*$/, '$1').trim();
      continue;
    }

    const srcMatch = line.match(/^(?:Nguồn|Source)\s*:\s*(.+)$/i);
    if (srcMatch) {
      const rest = srcMatch[1].trim();
      const urlMatch = rest.match(/https?:\/\/[^\s)]+/i);
      if (urlMatch) {
        sourceUrl = isSafeHttpReferenceUrl(urlMatch[0]);
        sourceLabel = rest.replace(urlMatch[0], '').replace(/[()|\-–]+$/g, '').trim() || sourceUrl;
      } else {
        sourceLabel = rest.slice(0, 120);
      }
      continue;
    }

    if (!bulletinDate) {
      const dateMatch = line.match(/(?:Ngày|Date)\s*:\s*(\d{4}-\d{2}-\d{2})/i);
      if (dateMatch) {
        bulletinDate = normalizeBulletinDate(dateMatch[1]);
      } else {
        const vnDate = line.match(/(?:Ngày|Date)\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
        if (vnDate) {
          bulletinDate = normalizeBulletinDate(`${vnDate[3]}-${vnDate[2]}-${vnDate[1]}`);
        }
      }
    }

    // Normalize Word bullet glyphs to Markdown list markers
    if (/^[•·▪◦]\s+/.test(line)) {
      bodyLines.push(`- ${line.replace(/^[•·▪◦]\s+/, '')}`);
    } else {
      bodyLines.push(rawLine.trimEnd());
    }
  }

  const contentVi = bodyLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const firstPara = contentVi
    .split(/\n{2,}/)
    .map((p) => p.replace(/^#+\s+/, '').trim())
    .find((p) => p.length > 0 && !p.startsWith('- '));
  const excerptVi = (firstPara || titleVi).slice(0, 220);

  return {
    titleVi: titleVi.slice(0, 220),
    excerptVi,
    contentVi,
    bulletinDate,
    sourceUrl,
    sourceLabel: sourceLabel.slice(0, 120),
  };
}

export const ROAR_PUBLIC_ORIGIN = 'https://roarcoffee.vn';
export const ROAR_FACEBOOK_PAGE_URL = 'https://www.facebook.com/RoArCoffee.vn/';

export interface EditorialSharePacket {
  canonicalPath: string;
  canonicalUrl: string;
  facebookPageUrl: string;
  captionVi: string;
  captionEn: string;
  readyToShare: boolean;
}

const SHARE_INSTRUMENT_LABEL: Record<MarketInstrumentType, { vi: string; en: string }> = {
  arabica_futures: { vi: 'Arabica kỳ hạn', en: 'Arabica Futures' },
  robusta_futures: { vi: 'Robusta kỳ hạn', en: 'Robusta Futures' },
  vietnam_domestic: { vi: 'Nội địa Việt Nam', en: 'Vietnam Domestic' },
  culi: { vi: 'Culi', en: 'Culi' },
  other: { vi: 'Chỉ tiêu khác', en: 'Other' },
};

/**
 * Prepares manual Facebook share copy and canonical URL strictly from verified fields.
 * Never fabricates missing prices or auto-publishes.
 */
export function buildEditorialSharePacket(input: {
  stream: EditorialStream;
  slug: string;
  titleVi: string;
  titleEn?: string;
  excerptVi?: string;
  excerptEn?: string;
  bulletinDate?: string;
  sourceLabel?: string;
  sourceUrl?: string;
  marketObservations?: unknown;
  published?: boolean;
  workflowStatus?: string;
}): EditorialSharePacket {
  const safeSlug = toEditorialSlug(input.slug || '') || 'chua-dat-slug';
  const canonicalPath =
    input.stream === 'market_news'
      ? `/ban-tin-thi-truong/${safeSlug}`
      : `/journal/${safeSlug}`;
  const canonicalUrl = `${ROAR_PUBLIC_ORIGIN}${canonicalPath}`;
  const readyToShare =
    Boolean(input.slug && input.slug.trim()) &&
    isPublishedArticleRecord({
      published: input.published,
      workflow_status: input.workflowStatus,
    });

  const obs = normalizeMarketObservations(input.marketObservations);
  const obsLinesVi: string[] = [];
  const obsLinesEn: string[] = [];
  for (const o of obs.slice(0, 6)) {
    const label = o.label || SHARE_INSTRUMENT_LABEL[o.instrument_type].vi;
    const labelEn = o.label || SHARE_INSTRUMENT_LABEL[o.instrument_type].en;
    const priceText =
      o.price_value !== null
        ? `${o.price_value}`
        : o.price_min !== null && o.price_max !== null
          ? `${o.price_min}–${o.price_max}`
          : '';
    if (!priceText) continue;
    const unit = [o.currency, o.unit].filter(Boolean).join(' ').trim();
    const contract =
      o.contract_month && o.contract_year
        ? ` (T${String(o.contract_month).padStart(2, '0')}/${o.contract_year})`
        : '';
    const obsDate = o.observation_date ? ` [${o.observation_date}]` : '';
    obsLinesVi.push(`• ${label}${contract}: ${priceText}${unit ? ` ${unit}` : ''}${obsDate}`);
    obsLinesEn.push(`• ${labelEn}${contract}: ${priceText}${unit ? ` ${unit}` : ''}${obsDate}`);
  }

  const safeSourceUrl = isSafeHttpReferenceUrl(input.sourceUrl);
  const safeSourceLabel = String(input.sourceLabel || '').trim();
  const dateTag = normalizeBulletinDate(input.bulletinDate);
  const headingVi = String(input.titleVi || '').trim();
  const headingEn = String(input.titleEn || headingVi).trim();

  const captionVi = [
    input.stream === 'market_news'
      ? `BẢN TIN THỊ TRƯỜNG CÀ PHÊ ROAR${dateTag ? ` (${dateTag})` : ''}`
      : 'ROAR COFFEE JOURNAL',
    headingVi,
    String(input.excerptVi || '').trim(),
    obsLinesVi.length > 0 ? obsLinesVi.join('\n') : '',
    safeSourceLabel || safeSourceUrl
      ? `Nguồn tham khảo: ${[safeSourceLabel, safeSourceUrl].filter(Boolean).join(' — ')}`
      : '',
    `Đọc bản đầy đủ: ${canonicalUrl}`,
    '#ROARCoffee #ThiTruongCaPhe #KhoiBanLinhDamChatRieng',
  ]
    .filter(Boolean)
    .join('\n\n');

  const captionEn = [
    input.stream === 'market_news'
      ? `ROAR COFFEE MARKET BULLETIN${dateTag ? ` (${dateTag})` : ''}`
      : 'ROAR COFFEE JOURNAL',
    headingEn,
    String(input.excerptEn || input.excerptVi || '').trim(),
    obsLinesEn.length > 0 ? obsLinesEn.join('\n') : '',
    safeSourceLabel || safeSourceUrl
      ? `Source: ${[safeSourceLabel, safeSourceUrl].filter(Boolean).join(' — ')}`
      : '',
    `Read full article: ${canonicalUrl}`,
    '#ROARCoffee #CoffeeMarket #IgnitingCourageDefiningCharacter',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    canonicalPath,
    canonicalUrl,
    facebookPageUrl: ROAR_FACEBOOK_PAGE_URL,
    captionVi,
    captionEn,
    readyToShare,
  };
}

