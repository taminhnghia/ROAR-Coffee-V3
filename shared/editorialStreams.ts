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
