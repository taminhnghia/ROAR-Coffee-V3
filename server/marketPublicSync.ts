import {
  computeSafePercentChange,
  type BrazilDomesticRow,
  type DomesticPepperReferenceRow,
  type FeedStatus,
  type FuturesContractRow,
  type IndiaPepperRow,
  type MarketHistorySeries,
  type VietnamAverageSummary,
  type VietnamRegionRow,
  type WorldPepperRow,
} from '../src/lib/marketPrices.ts';

const REQUEST_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
  'Cache-Control': 'no-cache',
};

const UPSTREAM_DOMESTIC_URL = 'https://giacaphe.com/gia-ca-phe-noi-dia/';
const UPSTREAM_FUTURES_URL = 'https://giacaphe.com/gia-ca-phe-truc-tuyen/';
const UPSTREAM_BRAZIL_URL = 'https://giacaphe.com/gia-ca-phe-brazil/';
const UPSTREAM_PEPPER_URL = 'https://giacaphe.com/gia-tieu-truc-tuyen/';

const MONTH_CODES: Record<string, string> = {
  '01': 'F',
  '02': 'G',
  '03': 'H',
  '04': 'J',
  '05': 'K',
  '06': 'M',
  '07': 'N',
  '08': 'Q',
  '09': 'U',
  '10': 'V',
  '11': 'X',
  '12': 'Z',
};

async function fetchText(url: string, timeoutMs = 10000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: REQUEST_HEADERS });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCssAfterMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const styleBlocks = html.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
  const ruleRegex = /\.([a-zA-Z0-9_-]+)::after\s*\{\s*content:\s*['"]([^'"]*)['"]\s*;?\s*\}/g;
  for (const block of styleBlocks) {
    let match: RegExpExecArray | null;
    while ((match = ruleRegex.exec(block)) !== null) {
      map.set(match[1], match[2]);
    }
  }
  return map;
}

function extractCellText(cellHtml: string, cssMap?: Map<string, string>): string {
  let working = cellHtml;
  if (cssMap && cssMap.size > 0) {
    working = working.replace(
      /<span[^>]*class=["']([^"']+)["'][^>]*><\/span>/gi,
      (_full, clsList: string) => {
        const classes = clsList.trim().split(/\s+/);
        for (const cls of classes) {
          const val = cssMap.get(cls);
          if (val !== undefined) return val;
        }
        return '';
      }
    );
  }
  const stripped = working.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped);
}

function extractTables(html: string, cssMap?: Map<string, string>): Array<{ attrs: string; rows: string[][] }> {
  const tables: Array<{ attrs: string; rows: string[][] }> = [];
  const tableRegex = /<table([^>]*)>([\s\S]*?)<\/table>/gi;
  let tMatch: RegExpExecArray | null;
  while ((tMatch = tableRegex.exec(html)) !== null) {
    const attrs = tMatch[1] || '';
    const inner = tMatch[2] || '';
    const rows: string[][] = [];
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rMatch: RegExpExecArray | null;
    while ((rMatch = trRegex.exec(inner)) !== null) {
      const cells: string[] = [];
      const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let cMatch: RegExpExecArray | null;
      while ((cMatch = cellRegex.exec(rMatch[1])) !== null) {
        cells.push(extractCellText(cMatch[1], cssMap));
      }
      if (cells.length > 0) rows.push(cells);
    }
    tables.push({ attrs, rows });
  }
  return tables;
}

function parseLocaleNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  // Extract only the first numeric token so cells like "2.976 +119", "280.85 5.20", or "469 -1"
  // do not merge the trailing change value into the price.
  const tokenMatch = raw.trim().match(/[+\-]?\d[\d.,]*/);
  if (!tokenMatch) return null;
  let normalized = tokenMatch[0].replace(/[.,]+$/, '');
  if (!normalized || normalized === '-' || normalized === '+') return null;

  const hasComma = normalized.includes(',');
  const hasDot = normalized.includes('.');
  if (hasComma && hasDot) {
    // Whichever appears last is the decimal separator
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else if (hasComma) {
    // e.g. "72,700" or "2,946" (3 digits after comma -> thousands) vs "12,5" or "1.685,40"
    const parts = normalized.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && /^\d+$/.test(parts[1]))) {
      normalized = normalized.replace(/,/g, '');
    } else {
      normalized = normalized.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = normalized.split('.');
    const intPart = parts[0].replace(/^[+\-]/, '');
    if (
      parts.length > 2 ||
      (parts.length === 2 && parts[1].length === 3 && /^\d+$/.test(parts[1]) && Number(intPart) >= 1)
    ) {
      // e.g. "2.976" -> 2976, "2.807" -> 2807, "72.700" -> 72700, "1.669" -> 1669
      normalized = normalized.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function parseMaturityAndCode(rawLabel: string, rootSymbol: 'RC' | 'KC' | 'ICF'): {
  maturityLabel: string;
  contractCode: string;
} | null {
  const m = rawLabel.match(/(\d{1,2})\s*\/\s*(\d{2,4})/);
  if (!m) return null;
  const mm = m[1].padStart(2, '0');
  const yy = m[2].length === 4 ? m[2].slice(2) : m[2].padStart(2, '0');
  const yyyy = m[2].length === 4 ? m[2] : `20${yy}`;
  const monthCode = MONTH_CODES[mm];
  if (!monthCode) return null;
  return {
    maturityLabel: `${mm}/${yyyy}`,
    contractCode: `${rootSymbol}${monthCode}${yy}`,
  };
}

function parseChangeCell(raw: string): { changeAbs: number | null; changePct: number | null } {
  if (!raw) return { changeAbs: null, changePct: null };
  // Format examples: "+89 / +3.12%", "-0.75 / -0.15%", "+5.20 (1.89%)", "+89 3.12%"
  const pctMatch = raw.match(/([+\-]?\d+(?:[.,]\d+)?)\s*%/);
  const withoutPct = raw.replace(/([+\-]?\d+(?:[.,]\d+)?)\s*%/, '').trim();
  const absMatch = withoutPct.match(/[+\-]?\d+(?:[.,]\d+)?/);
  const changeAbs = absMatch ? parseLocaleNumber(absMatch[0]) : null;
  let changePct = pctMatch ? parseLocaleNumber(pctMatch[1]) : null;
  // Align sign of pct with abs if pct had no explicit sign
  if (changeAbs !== null && changePct !== null && changeAbs < 0 && changePct > 0 && !pctMatch?.[1].startsWith('+')) {
    changePct = -changePct;
  }
  return { changeAbs, changePct };
}

function parseFuturesTableRows(
  rows: string[][],
  rootSymbol: 'RC' | 'KC' | 'ICF',
  unit: string,
  currency: string,
  dataTimestamp: string
): FuturesContractRow[] {
  const result: FuturesContractRow[] = [];
  for (const cells of rows) {
    if (cells.length < 3) continue;
    const parsedMat = parseMaturityAndCode(cells[0], rootSymbol);
    if (!parsedMat) continue;

    // Typical column layout:
    // [0] Kỳ hạn | [1] Khớp lệnh/Giá | [2] Thay đổi (abs / %) | [3] Cao | [4] Thấp | [5] KL | [6] Mở cửa | [7] Trước | [8] Hợp đồng mở
    // Some tables split abs & % into 2 columns — detect dynamically!
    const price = parseLocaleNumber(cells[1]);
    let changeAbs: number | null = null;
    let changePct: number | null = null;
    let colOffset = 3;

    if (cells[2] && cells[2].includes('%')) {
      const parsed = parseChangeCell(cells[2]);
      changeAbs = parsed.changeAbs;
      changePct = parsed.changePct;
      colOffset = 3;
    } else if (cells[3] && cells[3].includes('%')) {
      changeAbs = parseLocaleNumber(cells[2]);
      changePct = parseLocaleNumber(cells[3]);
      colOffset = 4;
    } else {
      changeAbs = parseLocaleNumber(cells[2]);
      colOffset = 3;
    }

    const high = parseLocaleNumber(cells[colOffset]);
    const low = parseLocaleNumber(cells[colOffset + 1]);
    const volume = parseLocaleNumber(cells[colOffset + 2]);
    const open = parseLocaleNumber(cells[colOffset + 3]);
    const prev = parseLocaleNumber(cells[colOffset + 4]);
    const openInterest = parseLocaleNumber(cells[colOffset + 5]);

    const derivedPrev =
      prev ?? (price !== null && changeAbs !== null ? Math.round((price - changeAbs) * 100) / 100 : null);
    const safePct =
      changePct ??
      computeSafePercentChange({
        currentPrice: price,
        previousPrice: derivedPrev,
        currentSeriesId: parsedMat.contractCode,
        previousSeriesId: parsedMat.contractCode,
        currentUnit: unit,
        previousUnit: unit,
      });

    result.push({
      contractCode: parsedMat.contractCode,
      maturityLabel: parsedMat.maturityLabel,
      priceFieldType: 'last',
      price,
      previousPrice: derivedPrev,
      changeAbs,
      changePct: safePct,
      open,
      high,
      low,
      volume,
      openInterest,
      unit,
      currency,
      dataTimestamp,
    });
  }
  return result;
}

function parseVietnameseDateToIso(raw: string): string | null {
  const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function getTodayHoChiMinhDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function extractPublishedTimestampFromHtml(html: string): string {
  const isoMatch = html.match(/"dateModified"\s*:\s*"([^"]+)"/) || html.match(/"datePublished"\s*:\s*"([^"]+)"/);
  if (isoMatch?.[1]) {
    const parsed = new Date(isoMatch[1]);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const timeMatch = html.match(/(\d{1,2}:\d{2})\s+(?:ngày\s+)?(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  if (timeMatch) {
    const [hh, mm] = timeMatch[1].split(':');
    const dd = timeMatch[2].padStart(2, '0');
    const mo = timeMatch[3].padStart(2, '0');
    const yyyy = timeMatch[4];
    return `${yyyy}-${mo}-${dd}T${hh.padStart(2, '0')}:${mm}:00+07:00`;
  }
  return new Date().toISOString();
}

export interface LiveFuturesSyncResult {
  status: FeedStatus;
  delayMinutes: number | null;
  dataTimestamp: string;
  sourceName: string;
  sourceUrl: string;
  robustaLondon: FuturesContractRow[];
  arabicaNewYork: FuturesContractRow[];
  arabicaB3Brazil: FuturesContractRow[];
}

export async function fetchLiveFuturesData(): Promise<LiveFuturesSyncResult> {
  const [domesticHtmlRes, futuresHtmlRes] = await Promise.allSettled([
    fetchText(UPSTREAM_DOMESTIC_URL),
    fetchText(UPSTREAM_FUTURES_URL),
  ]);

  const nowIso = new Date().toISOString();
  let robustaLondon: FuturesContractRow[] = [];
  let arabicaNewYork: FuturesContractRow[] = [];
  let arabicaB3Brazil: FuturesContractRow[] = [];
  let dataTimestamp = nowIso;

  if (domesticHtmlRes.status === 'fulfilled') {
    const html = domesticHtmlRes.value;
    dataTimestamp = extractPublishedTimestampFromHtml(html);
    const tables = extractTables(html);
    for (const tbl of tables) {
      const joined = tbl.rows.map((r) => r.join(' ')).join(' ').toLowerCase();
      if (robustaLondon.length === 0 && (joined.includes('london') || joined.includes('robusta') || tbl.attrs.toLowerCase().includes('robusta'))) {
        const parsed = parseFuturesTableRows(tbl.rows, 'RC', 'USD/tấn', 'USD', dataTimestamp);
        if (parsed.length > 0) robustaLondon = parsed;
      } else if (arabicaNewYork.length === 0 && (joined.includes('new york') || joined.includes('arabica') || tbl.attrs.toLowerCase().includes('arabica'))) {
        const parsed = parseFuturesTableRows(tbl.rows, 'KC', 'US cent/lb', 'USX', dataTimestamp);
        if (parsed.length > 0) arabicaNewYork = parsed;
      }
    }
    // Positional fallback if headers are outside <table>
    if (robustaLondon.length === 0 && tables[1]) {
      robustaLondon = parseFuturesTableRows(tables[1].rows, 'RC', 'USD/tấn', 'USD', dataTimestamp);
    }
    if (arabicaNewYork.length === 0 && tables[2]) {
      arabicaNewYork = parseFuturesTableRows(tables[2].rows, 'KC', 'US cent/lb', 'USX', dataTimestamp);
    }
  }

  if (futuresHtmlRes.status === 'fulfilled') {
    const html = futuresHtmlRes.value;
    const fTs = extractPublishedTimestampFromHtml(html);
    const tables = extractTables(html);
    for (const tbl of tables) {
      const attrsLower = tbl.attrs.toLowerCase();
      const joined = tbl.rows.map((r) => r.join(' ')).join(' ').toLowerCase();
      if (robustaLondon.length === 0 && (attrsLower.includes('robusta') || joined.includes('robusta'))) {
        const parsed = parseFuturesTableRows(tbl.rows, 'RC', 'USD/tấn', 'USD', fTs);
        if (parsed.length > 0) robustaLondon = parsed;
      }
      if (arabicaNewYork.length === 0 && attrsLower.includes('arabica') && !attrsLower.includes('b3')) {
        const parsed = parseFuturesTableRows(tbl.rows, 'KC', 'US cent/lb', 'USX', fTs);
        if (parsed.length > 0) arabicaNewYork = parsed;
      }
      if (arabicaB3Brazil.length === 0 && (attrsLower.includes('b3') || joined.includes('brazil'))) {
        const parsed = parseFuturesTableRows(tbl.rows, 'ICF', 'USD/bao 60 kg', 'USD', fTs);
        if (parsed.length > 0) arabicaB3Brazil = parsed;
      }
    }
    if (arabicaB3Brazil.length === 0 && tables[2]) {
      arabicaB3Brazil = parseFuturesTableRows(tables[2].rows, 'ICF', 'USD/bao 60 kg', 'USD', fTs);
    }
  }

  if (robustaLondon.length === 0 && arabicaNewYork.length === 0 && arabicaB3Brazil.length === 0) {
    throw new Error('Unable to parse futures contract rows');
  }

  // Weekend check in UTC -> mark closed on Saturday/Sunday
  const utcDay = new Date().getUTCDay();
  const status: FeedStatus = utcDay === 0 || utcDay === 6 ? 'closed' : 'delayed';

  return {
    status,
    delayMinutes: status === 'delayed' ? 15 : null,
    dataTimestamp,
    sourceName: 'ICE Futures Europe · ICE Futures US · B3 Brazil',
    sourceUrl: '',
    robustaLondon,
    arabicaNewYork,
    arabicaB3Brazil,
  };
}

export interface LiveVietnamSyncResult {
  status: FeedStatus;
  dataTimestamp: string;
  sourceName: string;
  sourceUrl: string;
  regions: VietnamRegionRow[];
  average: VietnamAverageSummary | null;
  domesticPepper: DomesticPepperReferenceRow[];
}

const VN_REGION_MAP: Array<{ match: RegExp; key: string; vi: string; en: string }> = [
  { match: /đắk\s*lắk|dak\s*lak/i, key: 'dak_lak', vi: 'Đắk Lắk', en: 'Dak Lak' },
  { match: /lâm\s*đồng|lam\s*dong/i, key: 'lam_dong', vi: 'Lâm Đồng', en: 'Lam Dong' },
  { match: /gia\s*lai/i, key: 'gia_lai', vi: 'Gia Lai', en: 'Gia Lai' },
  { match: /đắk\s*nông|dak\s*nong/i, key: 'dak_nong', vi: 'Đắk Nông', en: 'Dak Nong' },
];

export async function fetchLiveVietnamData(): Promise<LiveVietnamSyncResult> {
  const html = await fetchText(UPSTREAM_DOMESTIC_URL);
  const cssMap = buildCssAfterMap(html);
  const dataTimestamp = extractPublishedTimestampFromHtml(html);
  const tables = extractTables(html, cssMap);

  const regions: VietnamRegionRow[] = [];
  const domesticPepper: DomesticPepperReferenceRow[] = [];

  const mainTable = tables[0];
  if (mainTable) {
    for (const cells of mainTable.rows) {
      if (cells.length < 2) continue;
      const label = cells[0].trim();
      const price = parseLocaleNumber(cells[1]);
      const change = cells[2] ? parseLocaleNumber(cells[2]) : null;
      if (price === null || price < 10000) continue;

      const regionDef = VN_REGION_MAP.find((r) => r.match.test(label));
      if (regionDef) {
        const prev = change !== null ? price - change : null;
        const changePct = computeSafePercentChange({
          currentPrice: price,
          previousPrice: prev,
          currentSeriesId: `vn_${regionDef.key}`,
          previousSeriesId: `vn_${regionDef.key}`,
          currentUnit: 'VND/kg',
          previousUnit: 'VND/kg',
        });
        regions.push({
          regionKey: regionDef.key,
          regionVi: regionDef.vi,
          regionEn: regionDef.en,
          priceVndPerKg: Math.round(price),
          previousPriceVndPerKg: prev !== null ? Math.round(prev) : null,
          changeVnd: change !== null ? Math.round(change) : null,
          changePct,
          publishedAt: dataTimestamp,
          unit: 'VND/kg',
        });
      } else if (/tiêu|pepper/i.test(label)) {
        domesticPepper.push({
          regionVi: 'Tây Nguyên & Đông Nam Bộ (Bình quân)',
          regionEn: 'Central Highlands & Southeast (Avg.)',
          priceVndPerKg: Math.round(price),
          changeVnd: change !== null ? Math.round(change) : null,
          publishedAt: dataTimestamp,
          unit: 'VND/kg',
        });
      }
    }
  }

  if (regions.length === 0) {
    throw new Error('Unable to parse Vietnam domestic coffee prices');
  }

  // Extract published average from page metadata if available, else compute weighted region average
  let avgPrice: number | null = null;
  let avgChange: number | null = null;
  const avgMatch = html.match(/trung\s*bình\s*([\d.,]+)\s*(?:vnđ|đ|vnd)/i);
  if (avgMatch?.[1]) {
    const parsed = parseLocaleNumber(avgMatch[1]);
    if (parsed && parsed >= 20000) avgPrice = Math.round(parsed);
  }
  const avgDeltaMatch = html.match(/(tăng|giảm)[^0-9]{0,20}([\d.,]+)\s*(?:đ|vnđ|vnd)/i);
  if (avgDeltaMatch?.[2]) {
    const parsedDelta = parseLocaleNumber(avgDeltaMatch[2]);
    if (parsedDelta !== null) {
      avgChange = /giảm/i.test(avgDeltaMatch[1]) ? -Math.round(parsedDelta) : Math.round(parsedDelta);
    }
  }

  if (avgPrice === null) {
    const validPrices = regions.map((r) => r.priceVndPerKg).filter((v): v is number => typeof v === 'number');
    if (validPrices.length > 0) {
      avgPrice = Math.round(validPrices.reduce((s, n) => s + n, 0) / validPrices.length / 100) * 100;
    }
  }
  if (avgChange === null) {
    const validChanges = regions.map((r) => r.changeVnd).filter((v): v is number => typeof v === 'number');
    if (validChanges.length > 0) {
      avgChange = Math.round(validChanges.reduce((s, n) => s + n, 0) / validChanges.length / 100) * 100;
    }
  }

  const prevAvg = avgPrice !== null && avgChange !== null ? avgPrice - avgChange : null;
  const average: VietnamAverageSummary | null =
    avgPrice !== null
      ? {
          priceVndPerKg: avgPrice,
          changeVnd: avgChange,
          changePct: computeSafePercentChange({
            currentPrice: avgPrice,
            previousPrice: prevAvg,
            currentSeriesId: 'vn_avg',
            previousSeriesId: 'vn_avg',
            currentUnit: 'VND/kg',
            previousUnit: 'VND/kg',
          }),
          publishedAt: dataTimestamp,
          sourceName: 'Tổng hợp thị trường Tây Nguyên · ROAR Coffee',
          sourceUrl: '',
        }
      : null;

  return {
    status: 'daily',
    dataTimestamp,
    sourceName: 'Tổng hợp thị trường Tây Nguyên · ROAR Coffee',
    sourceUrl: '',
    regions,
    average,
    domesticPepper,
  };
}

export interface LiveBrazilSyncResult {
  status: FeedStatus;
  dataTimestamp: string;
  sourceName: string;
  sourceUrl: string;
  robusta: BrazilDomesticRow[];
  arabica: BrazilDomesticRow[];
  robustaHistory: MarketHistorySeries[];
  arabicaHistory: MarketHistorySeries[];
}

function parseBrazilTable(rows: string[][], commodity: 'robusta' | 'arabica'): BrazilDomesticRow[] {
  const out: BrazilDomesticRow[] = [];
  for (const cells of rows) {
    if (cells.length < 3) continue;
    const isoDate = parseVietnameseDateToIso(cells[0]);
    if (!isoDate) continue;
    const brl = parseLocaleNumber(cells[1]);
    const usd = parseLocaleNumber(cells[2]);
    // Some tables have VND/kg in col 3 and 1m % in col 4
    let vnd: number | null = null;
    let pct1m: number | null = null;
    if (cells[3] && cells[3].includes('%')) {
      pct1m = parseLocaleNumber(cells[3]);
    } else {
      vnd = parseLocaleNumber(cells[3]);
      pct1m = parseLocaleNumber(cells[4]);
    }
    out.push({
      date: isoDate,
      commodity,
      priceBrlPer60kg: brl,
      priceUsdPer60kg: usd,
      priceVndPerKg: vnd !== null ? Math.round(vnd) : null,
      change1mPct: pct1m,
      isConvertedVnd: false,
    });
  }
  return out;
}

export async function fetchLiveBrazilData(): Promise<LiveBrazilSyncResult> {
  const html = await fetchText(UPSTREAM_BRAZIL_URL);
  const tables = extractTables(html);

  const robusta = tables[0] ? parseBrazilTable(tables[0].rows, 'robusta') : [];
  const arabica = tables[1] ? parseBrazilTable(tables[1].rows, 'arabica') : [];

  if (robusta.length === 0 && arabica.length === 0) {
    throw new Error('Unable to parse Brazil domestic coffee tables');
  }

  const latestDate = robusta[0]?.date || arabica[0]?.date || getTodayHoChiMinhDate();

  const buildSeries = (
    rows: BrazilDomesticRow[],
    seriesId: string,
    labelVi: string,
    labelEn: string,
    color: string
  ): MarketHistorySeries[] => {
    const chronological = [...rows].reverse();
    const points = chronological
      .filter((r) => r.date)
      .map((r) => ({ date: r.date, value: r.priceUsdPer60kg }));
    if (points.filter((p) => p.value !== null).length === 0) return [];
    return [{ seriesId, labelVi, labelEn, unit: 'USD/bao 60 kg', color, points }];
  };

  return {
    status: 'daily',
    dataTimestamp: latestDate,
    sourceName: 'CEPEA/Esalq · Thị trường nội địa Brazil',
    sourceUrl: '',
    robusta,
    arabica,
    robustaHistory: buildSeries(
      robusta,
      'br_dom_robusta',
      'Robusta nội địa Brazil (USD/bao 60 kg)',
      'Brazil Domestic Robusta (USD/60 kg bag)',
      '#00552B'
    ),
    arabicaHistory: buildSeries(
      arabica,
      'br_dom_arabica',
      'Arabica nội địa Brazil (USD/bao 60 kg)',
      'Brazil Domestic Arabica (USD/60 kg bag)',
      '#C6A667'
    ),
  };
}

export interface LivePepperSyncResult {
  status: FeedStatus;
  dataTimestamp: string;
  sourceName: string;
  sourceUrl: string;
  international: WorldPepperRow[];
  indiaDomestic: IndiaPepperRow[];
}

function classifyWorldPepperLabel(raw: string): {
  countryKey: string;
  countryVi: string;
  countryEn: string;
  grade: string;
} {
  const clean = raw.trim();
  const lower = clean.toLowerCase();
  const slug = lower.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'grade';

  if (lower.includes('việt nam') || lower.includes('vietnam') || lower.includes('viet nam')) {
    const grade = clean.replace(/việt nam|vietnam|viet nam/gi, '').replace(/^[\s\-–:]+/, '').trim() || clean;
    return { countryKey: `vn_${slug}`, countryVi: 'Việt Nam', countryEn: 'Vietnam', grade };
  }
  if (lower.includes('indonesia') || lower.includes('lampung') || lower.includes('muntok')) {
    const grade = clean.replace(/indonesia/gi, '').replace(/^[\s\-–:]+/, '').trim() || clean;
    return { countryKey: `id_${slug}`, countryVi: 'Indonesia', countryEn: 'Indonesia', grade };
  }
  if (lower.includes('brazil')) {
    const grade = clean.replace(/brazil/gi, '').replace(/^[\s\-–:]+/, '').trim() || clean;
    return { countryKey: `br_${slug}`, countryVi: 'Brazil', countryEn: 'Brazil', grade };
  }
  if (lower.includes('malaysia') || lower.includes('kuching')) {
    const grade = clean.replace(/malaysia/gi, '').replace(/^[\s\-–:]+/, '').trim() || clean;
    return { countryKey: `my_${slug}`, countryVi: 'Malaysia', countryEn: 'Malaysia', grade };
  }
  if (lower.includes('ấn độ') || lower.includes('india')) {
    const grade = clean.replace(/ấn độ|india/gi, '').replace(/^[\s\-–:]+/, '').trim() || clean;
    return { countryKey: `in_${slug}`, countryVi: 'Ấn Độ', countryEn: 'India', grade };
  }
  return { countryKey: `w_${slug}`, countryVi: 'Quốc tế', countryEn: 'International', grade: clean };
}

export async function fetchLivePepperData(): Promise<LivePepperSyncResult> {
  const html = await fetchText(UPSTREAM_PEPPER_URL);
  const tables = extractTables(html);
  const todayIso = getTodayHoChiMinhDate();

  const international: WorldPepperRow[] = [];
  const indiaDomestic: IndiaPepperRow[] = [];

  if (tables[0]) {
    for (const cells of tables[0].rows) {
      if (cells.length < 2) continue;
      // Skip header rows
      const price = parseLocaleNumber(cells[1]);
      if (price === null || price < 500) continue;

      const label = cells[0];
      const info = classifyWorldPepperLabel(label);
      const changeAbs = cells[2] ? parseLocaleNumber(cells[2]) : null;
      const explicitPct = cells[3] && cells[3].includes('%') ? parseLocaleNumber(cells[3]) : null;
      const dateStr =
        cells.map((c) => parseVietnameseDateToIso(c)).find((d): d is string => Boolean(d)) || todayIso;

      const prev = changeAbs !== null ? price - changeAbs : null;
      const changePct =
        explicitPct ??
        computeSafePercentChange({
          currentPrice: price,
          previousPrice: prev,
          currentSeriesId: info.countryKey,
          previousSeriesId: info.countryKey,
          currentUnit: 'USD/tấn',
          previousUnit: 'USD/tấn',
        });

      international.push({
        countryKey: info.countryKey,
        countryVi: info.countryVi,
        countryEn: info.countryEn,
        grade: info.grade,
        priceUsdPerTon: Math.round(price),
        priceVndPerKg: null,
        isConvertedVnd: false,
        changeAbs: changeAbs !== null ? Math.round(changeAbs * 100) / 100 : null,
        changePct,
        publishedAt: dateStr,
        unit: 'USD/tấn',
      });
    }
  }

  if (tables[1]) {
    for (const cells of tables[1].rows) {
      if (cells.length < 2) continue;
      const price = parseLocaleNumber(cells[1]);
      if (price === null || price < 1000) continue;
      const grade = cells[0].trim();
      const changeAbs = cells[2] ? parseLocaleNumber(cells[2]) : null;
      const dateStr =
        cells.map((c) => parseVietnameseDateToIso(c)).find((d): d is string => Boolean(d)) || todayIso;
      indiaDomestic.push({
        market: 'Kochi (Ấn Độ)',
        grade,
        priceOriginal: Math.round(price),
        unitOriginal: 'INR/tạ (100 kg)',
        changeAbs: changeAbs !== null ? Math.round(changeAbs * 100) / 100 : null,
        changePct: null,
        publishedAt: dateStr,
      });
    }
  }

  if (international.length === 0 && indiaDomestic.length === 0) {
    throw new Error('Unable to parse world pepper tables');
  }

  return {
    status: 'daily',
    dataTimestamp: international[0]?.publishedAt || indiaDomestic[0]?.publishedAt || todayIso,
    sourceName: 'Hiệp hội Hồ tiêu Quốc tế (IPC) · Tham chiếu thị trường',
    sourceUrl: '',
    international,
    indiaDomestic,
  };
}
