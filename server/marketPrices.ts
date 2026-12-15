import type Database from 'better-sqlite3';
import type express from 'express';
import {
  buildStaticFallbackMarketPayload,
  computeSafePercentChange,
  type BrazilDomesticRow,
  type DomesticPepperReferenceRow,
  type ExchangeRateInfo,
  type ExportReferenceRow,
  type FeedStatus,
  type FuturesContractRow,
  type IndiaPepperRow,
  type MarketHistorySeries,
  type MarketPricesResponse,
  type MarketSectionMeta,
  type VietnamAverageSummary,
  type VietnamRegionRow,
  type WorldPepperRow,
} from '../src/lib/marketPrices.ts';
import { getVietcombankUsdRate } from './vietcombank.ts';
import {
  fetchLiveBrazilData,
  fetchLiveFuturesData,
  fetchLivePepperData,
  fetchLiveVietnamData,
} from './marketPublicSync.ts';

type SourceKey = 'futures' | 'vietnam' | 'brazil' | 'pepper' | 'export';

interface FeedSourceConfig {
  key: SourceKey;
  urlEnv: string;
  apiKeyEnv: string;
  cadenceMs: number;
  sourceName: string;
  sourceUrl: string;
}

const FEED_CONFIGS: Record<SourceKey, FeedSourceConfig> = {
  futures: {
    key: 'futures',
    urlEnv: 'MARKET_FEED_FUTURES_URL',
    apiKeyEnv: 'MARKET_FEED_FUTURES_API_KEY',
    cadenceMs: 5 * 60 * 1000,
    sourceName: 'ICE Futures Europe · ICE Futures US · B3 Brazil',
    sourceUrl: '',
  },
  vietnam: {
    key: 'vietnam',
    urlEnv: 'MARKET_FEED_VIETNAM_URL',
    apiKeyEnv: 'MARKET_FEED_VIETNAM_API_KEY',
    cadenceMs: 15 * 60 * 1000,
    sourceName: 'Tổng hợp thị trường Tây Nguyên · ROAR Coffee',
    sourceUrl: '',
  },
  brazil: {
    key: 'brazil',
    urlEnv: 'MARKET_FEED_BRAZIL_URL',
    apiKeyEnv: 'MARKET_FEED_BRAZIL_API_KEY',
    cadenceMs: 30 * 60 * 1000,
    sourceName: 'CEPEA/Esalq · Thị trường nội địa Brazil',
    sourceUrl: '',
  },
  pepper: {
    key: 'pepper',
    urlEnv: 'MARKET_FEED_PEPPER_URL',
    apiKeyEnv: 'MARKET_FEED_PEPPER_API_KEY',
    cadenceMs: 30 * 60 * 1000,
    sourceName: 'Hiệp hội Hồ tiêu Quốc tế (IPC) · Tham chiếu thị trường',
    sourceUrl: '',
  },
  export: {
    key: 'export',
    urlEnv: 'MARKET_FEED_EXPORT_URL',
    apiKeyEnv: 'MARKET_FEED_EXPORT_API_KEY',
    cadenceMs: 60 * 60 * 1000,
    sourceName: 'Bộ phận Xuất khẩu ROAR Coffee',
    sourceUrl: '',
  },
};

function isBlockedAttribution(val: string | null | undefined): boolean {
  if (!val) return false;
  return /giacaphe|vietthien|việt\s*thiên|viet\s*thien/i.test(val);
}

function sanitizeSourceName(val: string | null | undefined, fallback: string): string {
  const trimmed = String(val || '').trim();
  if (!trimmed || isBlockedAttribution(trimmed)) return fallback;
  return trimmed;
}

function sanitizeSourceUrl(val: string | null | undefined): string {
  const trimmed = String(val || '').trim();
  if (!trimmed || isBlockedAttribution(trimmed)) return '';
  return isSafeExternalHttpsUrl(trimmed) ? trimmed : '';
}

const lastSyncAttemptMs: Record<SourceKey, number> = {
  futures: 0,
  vietnam: 0,
  brazil: 0,
  pepper: 0,
  export: 0,
};

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function safeNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function safeStatus(val: unknown, fallback: FeedStatus): FeedStatus {
  const allowed: FeedStatus[] = [
    'live',
    'delayed',
    'daily',
    'closed',
    'latest_session',
    'unconnected',
    'error_cached',
  ];
  return typeof val === 'string' && allowed.includes(val as FeedStatus)
    ? (val as FeedStatus)
    : fallback;
}

export function initMarketPricesTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS market_source_states (
      source_key TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'unconnected',
      delay_minutes INTEGER,
      data_timestamp TEXT,
      synced_at TEXT,
      source_name TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      last_valid_payload_json TEXT,
      last_error TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS market_price_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_key TEXT NOT NULL,
      group_key TEXT NOT NULL,
      item_key TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT '',
      currency TEXT NOT NULL DEFAULT '',
      price REAL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      data_timestamp TEXT,
      synced_at TEXT,
      UNIQUE(source_key, group_key, item_key)
    );

    CREATE TABLE IF NOT EXISTS market_price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_key TEXT NOT NULL,
      series_id TEXT NOT NULL,
      label_vi TEXT NOT NULL DEFAULT '',
      label_en TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT '',
      point_date TEXT NOT NULL,
      value REAL,
      UNIQUE(series_id, point_date)
    );

    CREATE TABLE IF NOT EXISTS market_export_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_vi TEXT NOT NULL,
      product_en TEXT NOT NULL,
      spec_vi TEXT NOT NULL DEFAULT '',
      spec_en TEXT NOT NULL DEFAULT '',
      price REAL,
      unit TEXT NOT NULL DEFAULT 'MT',
      currency TEXT NOT NULL DEFAULT 'USD',
      incoterm TEXT NOT NULL DEFAULT 'FOB Ho Chi Minh',
      quoted_at TEXT NOT NULL,
      source_name TEXT NOT NULL DEFAULT 'ROAR Coffee Export Desk',
      source_url TEXT NOT NULL DEFAULT '',
      verified_by TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Clean any legacy blocked attribution rows if previously stored
  try {
    db.prepare(
      `UPDATE market_source_states SET source_url = '', source_name = '' WHERE LOWER(source_url) LIKE '%giacaphe%' OR LOWER(source_url) LIKE '%vietthien%' OR LOWER(source_name) LIKE '%giacaphe%' OR LOWER(source_name) LIKE '%việt thiên%' OR LOWER(source_name) LIKE '%viet thien%'`
    ).run();
    db.prepare(
      `UPDATE market_export_quotes SET source_url = '', source_name = 'ROAR Coffee Export Desk' WHERE LOWER(source_url) LIKE '%vietthien%' OR LOWER(source_name) LIKE '%việt thiên%' OR LOWER(source_name) LIKE '%viet thien%'`
    ).run();
  } catch {
    // ignore cleanup errors on fresh DB
  }
}

function recordHistoryPoint(
  db: Database.Database,
  opts: {
    sourceKey: SourceKey;
    seriesId: string;
    labelVi: string;
    labelEn: string;
    unit: string;
    pointDate: string;
    value: number | null;
  }
): void {
  if (!opts.seriesId || !opts.pointDate || opts.value === null || !Number.isFinite(opts.value)) return;
  const isoDay = opts.pointDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) return;
  try {
    db.prepare(`
      INSERT INTO market_price_history (source_key, series_id, label_vi, label_en, unit, point_date, value)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(series_id, point_date) DO UPDATE SET
        label_vi = excluded.label_vi,
        label_en = excluded.label_en,
        unit = excluded.unit,
        value = excluded.value
    `).run(opts.sourceKey, opts.seriesId, opts.labelVi, opts.labelEn, opts.unit, isoDay, opts.value);
  } catch {
    // non-fatal history persistence
  }
}

const HISTORY_PALETTE = ['#00552B', '#C6A667', '#1E6F5C', '#9A6B2F', '#2B7A78', '#7A4928'];

function readHistorySeries(db: Database.Database, sourceKey: SourceKey, maxSeries = 4): MarketHistorySeries[] {
  try {
    const rows = db
      .prepare(
        `SELECT series_id, label_vi, label_en, unit, point_date, value
         FROM market_price_history
         WHERE source_key = ?
         ORDER BY point_date ASC`
      )
      .all(sourceKey) as Array<{
      series_id: string;
      label_vi: string;
      label_en: string;
      unit: string;
      point_date: string;
      value: number | null;
    }>;
    const grouped = new Map<string, MarketHistorySeries>();
    for (const r of rows) {
      let s = grouped.get(r.series_id);
      if (!s) {
        if (grouped.size >= maxSeries) continue;
        s = {
          seriesId: r.series_id,
          labelVi: r.label_vi,
          labelEn: r.label_en,
          unit: r.unit,
          color: HISTORY_PALETTE[grouped.size % HISTORY_PALETTE.length],
          points: [],
        };
        grouped.set(r.series_id, s);
      }
      s.points.push({ date: r.point_date, value: safeNum(r.value) });
    }
    return Array.from(grouped.values()).filter((s) => s.points.length >= 2);
  } catch {
    return [];
  }
}

function readSourceState(db: Database.Database, key: SourceKey) {
  return db
    .prepare('SELECT * FROM market_source_states WHERE source_key = ?')
    .get(key) as
    | {
        source_key: string;
        status: FeedStatus;
        delay_minutes: number | null;
        data_timestamp: string | null;
        synced_at: string | null;
        source_name: string;
        source_url: string;
        last_valid_payload_json: string | null;
        last_error: string | null;
      }
    | undefined;
}

function saveSourceState(
  db: Database.Database,
  opts: {
    sourceKey: SourceKey;
    status: FeedStatus;
    delayMinutes?: number | null;
    dataTimestamp?: string | null;
    syncedAt: string;
    sourceName: string;
    sourceUrl: string;
    validPayload?: unknown;
    lastError?: string | null;
  }
): void {
  const existing = readSourceState(db, opts.sourceKey);
  const payloadJson =
    opts.validPayload !== undefined
      ? JSON.stringify(opts.validPayload)
      : existing?.last_valid_payload_json || null;
  const effectiveDataTs =
    opts.validPayload !== undefined
      ? opts.dataTimestamp ?? null
      : existing?.data_timestamp ?? opts.dataTimestamp ?? null;

  db.prepare(`
    INSERT INTO market_source_states (
      source_key, status, delay_minutes, data_timestamp, synced_at,
      source_name, source_url, last_valid_payload_json, last_error, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(source_key) DO UPDATE SET
      status = excluded.status,
      delay_minutes = excluded.delay_minutes,
      data_timestamp = excluded.data_timestamp,
      synced_at = excluded.synced_at,
      source_name = excluded.source_name,
      source_url = excluded.source_url,
      last_valid_payload_json = excluded.last_valid_payload_json,
      last_error = excluded.last_error,
      updated_at = CURRENT_TIMESTAMP
  `).run(
    opts.sourceKey,
    opts.status,
    opts.delayMinutes ?? null,
    effectiveDataTs,
    opts.syncedAt,
    opts.sourceName,
    opts.sourceUrl,
    payloadJson,
    opts.lastError ?? null
  );
}

async function syncSingleAuthorizedSource(
  db: Database.Database,
  key: SourceKey,
  force = false
): Promise<void> {
  const cfg = FEED_CONFIGS[key];
  const rawUrl = (process.env[cfg.urlEnv] || '').trim();
  const apiKey = (process.env[cfg.apiKeyEnv] || '').trim();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!force && nowMs - lastSyncAttemptMs[key] < cfg.cadenceMs) {
    return;
  }
  lastSyncAttemptMs[key] = nowMs;

  // Fallback to built-in live public commodity sync when no private feed URL is set
  if (!rawUrl) {
    if (key === 'export') {
      return;
    }
    try {
      if (key === 'futures') {
        const live = await fetchLiveFuturesData();
        saveSourceState(db, {
          sourceKey: key,
          status: live.status,
          delayMinutes: live.delayMinutes,
          dataTimestamp: live.dataTimestamp,
          syncedAt: nowIso,
          sourceName: live.sourceName,
          sourceUrl: '',
          validPayload: {
            robustaLondon: live.robustaLondon,
            arabicaNewYork: live.arabicaNewYork,
            arabicaB3Brazil: live.arabicaB3Brazil,
          },
          lastError: null,
        });
      } else if (key === 'vietnam') {
        const live = await fetchLiveVietnamData();
        const todayDate = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Ho_Chi_Minh',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());
        for (const r of live.regions) {
          recordHistoryPoint(db, {
            sourceKey: 'vietnam',
            seriesId: `vn_${r.regionKey}`,
            labelVi: r.regionVi,
            labelEn: r.regionEn,
            unit: 'VND/kg',
            pointDate: todayDate,
            value: r.priceVndPerKg,
          });
        }
        saveSourceState(db, {
          sourceKey: key,
          status: live.status,
          delayMinutes: null,
          dataTimestamp: live.dataTimestamp,
          syncedAt: nowIso,
          sourceName: live.sourceName,
          sourceUrl: '',
          validPayload: {
            regions: live.regions,
            average: live.average,
            domesticPepper: live.domesticPepper,
          },
          lastError: null,
        });
      } else if (key === 'brazil') {
        const live = await fetchLiveBrazilData();
        saveSourceState(db, {
          sourceKey: key,
          status: live.status,
          delayMinutes: null,
          dataTimestamp: live.dataTimestamp,
          syncedAt: nowIso,
          sourceName: live.sourceName,
          sourceUrl: '',
          validPayload: {
            robusta: live.robusta,
            arabica: live.arabica,
            robustaHistory: live.robustaHistory,
            arabicaHistory: live.arabicaHistory,
          },
          lastError: null,
        });
      } else if (key === 'pepper') {
        const live = await fetchLivePepperData();
        for (const r of live.international.slice(0, 4)) {
          recordHistoryPoint(db, {
            sourceKey: 'pepper',
            seriesId: `pepper_${r.countryKey}`,
            labelVi: `${r.countryVi} — ${r.grade}`,
            labelEn: `${r.countryEn} — ${r.grade}`,
            unit: 'USD/tấn',
            pointDate: r.publishedAt || nowIso.slice(0, 10),
            value: r.priceUsdPerTon,
          });
        }
        saveSourceState(db, {
          sourceKey: key,
          status: live.status,
          delayMinutes: null,
          dataTimestamp: live.dataTimestamp,
          syncedAt: nowIso,
          sourceName: live.sourceName,
          sourceUrl: '',
          validPayload: {
            international: live.international,
            indiaDomestic: live.indiaDomestic,
          },
          lastError: null,
        });
      }
    } catch (err: any) {
      const existing = readSourceState(db, key);
      saveSourceState(db, {
        sourceKey: key,
        status: existing?.last_valid_payload_json ? 'error_cached' : 'unconnected',
        delayMinutes: existing?.delay_minutes ?? null,
        dataTimestamp: existing?.data_timestamp ?? null,
        syncedAt: nowIso,
        sourceName: sanitizeSourceName(existing?.source_name, cfg.sourceName),
        sourceUrl: '',
        lastError: String(err?.message || 'Live market sync failed').slice(0, 180),
      });
    }
    return;
  }

  if (!isSafeExternalHttpsUrl(rawUrl)) {
    saveSourceState(db, {
      sourceKey: key,
      status: readSourceState(db, key)?.last_valid_payload_json ? 'error_cached' : 'unconnected',
      syncedAt: nowIso,
      sourceName: cfg.sourceName,
      sourceUrl: '',
      lastError: 'Configured feed URL rejected (must be public HTTPS endpoint)',
    });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'ROAR-COFFEE-MarketSync/1.0',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
      headers['X-API-Key'] = apiKey;
    }
    const res = await fetch(rawUrl, { signal: controller.signal, headers });
    if (!res.ok) {
      throw new Error(`Feed HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!data || typeof data !== 'object') {
      throw new Error('Feed returned invalid JSON object');
    }
    saveSourceState(db, {
      sourceKey: key,
      status: safeStatus((data as any).status, key === 'futures' ? 'delayed' : 'daily'),
      delayMinutes: safeNum((data as any).delayMinutes),
      dataTimestamp: typeof (data as any).dataTimestamp === 'string' ? (data as any).dataTimestamp : nowIso,
      syncedAt: nowIso,
      sourceName: sanitizeSourceName((data as any).sourceName, cfg.sourceName),
      sourceUrl: sanitizeSourceUrl((data as any).sourceUrl),
      validPayload: data,
      lastError: null,
    });
  } catch (err: any) {
    const existing = readSourceState(db, key);
    saveSourceState(db, {
      sourceKey: key,
      status: existing?.last_valid_payload_json ? 'error_cached' : 'unconnected',
      delayMinutes: existing?.delay_minutes ?? null,
      dataTimestamp: existing?.data_timestamp ?? null,
      syncedAt: nowIso,
      sourceName: sanitizeSourceName(existing?.source_name, cfg.sourceName),
      sourceUrl: sanitizeSourceUrl(existing?.source_url),
      lastError: String(err?.message || 'Source sync failed').slice(0, 180),
    });
  } finally {
    clearTimeout(timer);
  }
}

function normalizeFuturesRows(rawList: unknown, unit: string, currency: string): FuturesContractRow[] {
  if (!Array.isArray(rawList)) return [];
  const rows: FuturesContractRow[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const contractCode = String(rec.contractCode || rec.symbol || '').trim();
    const maturityLabel = String(rec.maturityLabel || rec.maturity || contractCode).trim();
    if (!contractCode && !maturityLabel) continue;
    // Never accept continuous symbols as individual delivery month rows
    if (contractCode.endsWith('1!')) continue;

    const price = safeNum(rec.price ?? rec.last ?? rec.settlement);
    const previousPrice = safeNum(rec.previousPrice ?? rec.prevClose);
    const rowUnit = String(rec.unit || unit);
    const changeAbs =
      safeNum(rec.changeAbs) ??
      (price !== null && previousPrice !== null ? Math.round((price - previousPrice) * 100) / 100 : null);
    const changePct = computeSafePercentChange({
      currentPrice: price,
      previousPrice,
      currentSeriesId: contractCode || maturityLabel,
      previousSeriesId: contractCode || maturityLabel,
      currentUnit: rowUnit,
      previousUnit: rowUnit,
    });

    rows.push({
      contractCode: contractCode || maturityLabel,
      maturityLabel,
      priceFieldType: rec.priceFieldType === 'settlement' ? 'settlement' : 'last',
      price,
      previousPrice,
      changeAbs,
      changePct: safeNum(rec.changePct) ?? changePct,
      open: safeNum(rec.open),
      high: safeNum(rec.high),
      low: safeNum(rec.low),
      volume: safeNum(rec.volume),
      openInterest: safeNum(rec.openInterest),
      unit: rowUnit,
      currency: String(rec.currency || currency),
      dataTimestamp: typeof rec.dataTimestamp === 'string' ? rec.dataTimestamp : null,
    });
  }
  return rows;
}

function readAdminExportQuotes(db: Database.Database): ExportReferenceRow[] {
  const rows = db
    .prepare(
      'SELECT * FROM market_export_quotes WHERE active = 1 ORDER BY quoted_at DESC, id DESC LIMIT 100'
    )
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    productVi: r.product_vi,
    productEn: r.product_en,
    specVi: r.spec_vi || '',
    specEn: r.spec_en || '',
    price: safeNum(r.price),
    unit: r.unit || 'MT',
    currency: r.currency || 'USD',
    incoterm: r.incoterm || 'FOB',
    quotedAt: r.quoted_at || null,
    sourceName: sanitizeSourceName(r.source_name, 'ROAR Coffee Export Desk'),
    sourceUrl: sanitizeSourceUrl(r.source_url),
  }));
}

function buildDevScenarioPayload(
  scenario: string,
  fx: ExchangeRateInfo
): MarketPricesResponse {
  const base = buildStaticFallbackMarketPayload(fx.activeRate || 25930, fx.dataTimestamp || '');
  base.exchangeRate = fx;
  base.scenario = scenario;
  const nowIso = new Date().toISOString();
  const usdRate = fx.activeRate || 25930;

  if (scenario === 'unconnected') {
    return base;
  }

  const isClosed = scenario === 'closed';
  const isDelayed = scenario === 'delayed';
  const isError = scenario === 'error';
  const isEmpty = scenario === 'empty';

  const statusForFutures: FeedStatus = isClosed
    ? 'closed'
    : isError
      ? 'error_cached'
      : isDelayed
        ? 'delayed'
        : 'delayed';
  const statusForDaily: FeedStatus = isError ? 'error_cached' : 'daily';

  const sampleTimestamp = isClosed ? '2026-11-27T17:30:00Z' : '2026-11-28T09:15:00Z';

  // Futures — strict distinct contract rows per month (never continuous 1! symbol)
  const makeRow = (
    contractCode: string,
    maturityLabel: string,
    price: number | null,
    prev: number | null,
    open: number | null,
    high: number | null,
    low: number | null,
    volume: number | null,
    openInterest: number | null,
    unit: string,
    currency: string
  ): FuturesContractRow => {
    const changeAbs =
      price !== null && prev !== null ? Math.round((price - prev) * 100) / 100 : null;
    const changePct = computeSafePercentChange({
      currentPrice: price,
      previousPrice: prev,
      currentSeriesId: contractCode,
      previousSeriesId: contractCode,
      currentUnit: unit,
      previousUnit: unit,
    });
    return {
      contractCode,
      maturityLabel,
      priceFieldType: isClosed ? 'settlement' : 'last',
      price,
      previousPrice: prev,
      changeAbs,
      changePct,
      open,
      high,
      low,
      volume,
      openInterest,
      unit,
      currency,
      dataTimestamp: sampleTimestamp,
    };
  };

  base.futures.robustaLondon = {
    ...base.futures.robustaLondon,
    status: statusForFutures,
    delayMinutes: isDelayed ? 15 : isClosed ? null : 15,
    dataTimestamp: sampleTimestamp,
    syncedAt: nowIso,
    lastError: isError ? 'Upstream feed timeout (504) — displaying last valid session' : null,
    noteVi: 'Dữ liệu mẫu kiểm thử môi trường phát triển (dev scenario). Không phải báo giá thương mại.',
    noteEn: 'Development test scenario data only. Not for live trading decisions.',
    rows: isEmpty
      ? [
          makeRow('RCF27', '01/2027', null, null, null, null, null, null, null, 'USD/tấn', 'USD'),
          makeRow('RCH27', '03/2027', 4625, null, null, 4650, null, null, null, 'USD/tấn', 'USD'),
        ]
      : [
          makeRow('RCF27', '01/2027', 4780, 4712, 4725, 4815, 4700, 14820, 42150, 'USD/tấn', 'USD'),
          makeRow('RCH27', '03/2027', 4695, 4635, 4640, 4728, 4620, 9640, 31400, 'USD/tấn', 'USD'),
          makeRow('RCK27', '05/2027', 4610, 4562, 4568, 4632, 4555, 4120, 18920, 'USD/tấn', 'USD'),
        ],
  };

  base.futures.arabicaNewYork = {
    ...base.futures.arabicaNewYork,
    status: statusForFutures,
    delayMinutes: isDelayed ? 15 : isClosed ? null : 15,
    dataTimestamp: sampleTimestamp,
    syncedAt: nowIso,
    lastError: isError ? 'Upstream feed timeout (504) — displaying last valid session' : null,
    rows: isEmpty
      ? [makeRow('KCH27', '03/2027', null, null, null, null, null, null, null, 'US cent/lb', 'USX')]
      : [
          makeRow('KCH27', '03/2027', 296.45, 291.8, 292.1, 299.2, 290.5, 22410, 78320, 'US cent/lb', 'USX'),
          makeRow('KCK27', '05/2027', 293.1, 289.05, 289.4, 295.6, 287.9, 11380, 49210, 'US cent/lb', 'USX'),
          makeRow('KCN27', '07/2027', 288.75, 285.2, 285.5, 291.0, 284.1, 6190, 29450, 'US cent/lb', 'USX'),
        ],
  };

  base.futures.arabicaB3Brazil = {
    ...base.futures.arabicaB3Brazil,
    status: statusForFutures,
    delayMinutes: isDelayed ? 15 : isClosed ? null : 15,
    dataTimestamp: sampleTimestamp,
    syncedAt: nowIso,
    lastError: isError ? 'B3 feed unavailable — showing cached settlement' : null,
    rows: isEmpty
      ? [makeRow('ICFH27', '03/2027', null, null, null, null, null, null, null, 'USD/bao 60 kg', 'USD')]
      : [
          makeRow('ICFH27', '03/2027', 372.5, 368.1, 368.9, 375.0, 366.8, 3420, 14210, 'USD/bao 60 kg', 'USD'),
          makeRow('ICFK27', '05/2027', 369.2, 365.4, 366.0, 371.5, 364.2, 1890, 9680, 'USD/bao 60 kg', 'USD'),
        ],
  };

  // Vietnam domestic coffee
  const vnRows: VietnamRegionRow[] = isEmpty
    ? [
        { regionKey: 'dak_lak', regionVi: 'Đắk Lắk', regionEn: 'Dak Lak', priceVndPerKg: null, changeVnd: null, changePct: null, publishedAt: null, unit: 'VND/kg' },
        { regionKey: 'lam_dong', regionVi: 'Lâm Đồng', regionEn: 'Lam Dong', priceVndPerKg: null, changeVnd: null, changePct: null, publishedAt: null, unit: 'VND/kg' },
      ]
    : [
        { regionKey: 'dak_lak', regionVi: 'Đắk Lắk', regionEn: 'Dak Lak', priceVndPerKg: 118500, previousPriceVndPerKg: 117300, changeVnd: 1200, changePct: computeSafePercentChange({ currentPrice: 118500, previousPrice: 117300, currentSeriesId: 'vn_dak_lak', previousSeriesId: 'vn_dak_lak', currentUnit: 'VND/kg', previousUnit: 'VND/kg' }), publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
        { regionKey: 'lam_dong', regionVi: 'Lâm Đồng', regionEn: 'Lam Dong', priceVndPerKg: 117800, previousPriceVndPerKg: 116800, changeVnd: 1000, changePct: computeSafePercentChange({ currentPrice: 117800, previousPrice: 116800, currentSeriesId: 'vn_lam_dong', previousSeriesId: 'vn_lam_dong', currentUnit: 'VND/kg', previousUnit: 'VND/kg' }), publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
        { regionKey: 'gia_lai', regionVi: 'Gia Lai', regionEn: 'Gia Lai', priceVndPerKg: 118300, previousPriceVndPerKg: 117200, changeVnd: 1100, changePct: computeSafePercentChange({ currentPrice: 118300, previousPrice: 117200, currentSeriesId: 'vn_gia_lai', previousSeriesId: 'vn_gia_lai', currentUnit: 'VND/kg', previousUnit: 'VND/kg' }), publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
        { regionKey: 'dak_nong', regionVi: 'Đắk Nông', regionEn: 'Dak Nong', priceVndPerKg: 118600, previousPriceVndPerKg: 117400, changeVnd: 1200, changePct: computeSafePercentChange({ currentPrice: 118600, previousPrice: 117400, currentSeriesId: 'vn_dak_nong', previousSeriesId: 'vn_dak_nong', currentUnit: 'VND/kg', previousUnit: 'VND/kg' }), publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
      ];

  base.vietnam.coffeeRegions = {
    ...base.vietnam.coffeeRegions,
    status: statusForDaily,
    dataTimestamp: '2026-11-28T02:00:00Z',
    syncedAt: nowIso,
    rows: vnRows,
    history: isEmpty
      ? []
      : [
          {
            seriesId: 'vn_dak_lak',
            labelVi: 'Đắk Lắk',
            labelEn: 'Dak Lak',
            unit: 'VND/kg',
            color: '#00552B',
            points: [
              { date: '2026-11-21', value: 114200 },
              { date: '2026-11-22', value: null }, // Sunday gap preserved
              { date: '2026-11-23', value: 115400 },
              { date: '2026-11-24', value: 116100 },
              { date: '2026-11-25', value: 115900 },
              { date: '2026-11-26', value: 117300 },
              { date: '2026-11-27', value: 117300 },
              { date: '2026-11-28', value: 118500 },
            ],
          },
          {
            seriesId: 'vn_lam_dong',
            labelVi: 'Lâm Đồng',
            labelEn: 'Lam Dong',
            unit: 'VND/kg',
            color: '#C6A667',
            points: [
              { date: '2026-11-21', value: 113600 },
              { date: '2026-11-22', value: null },
              { date: '2026-11-23', value: 114800 },
              { date: '2026-11-24', value: 115400 },
              { date: '2026-11-25', value: 115300 },
              { date: '2026-11-26', value: 116800 },
              { date: '2026-11-27', value: 116800 },
              { date: '2026-11-28', value: 117800 },
            ],
          },
        ],
  };

  base.vietnam.average = isEmpty
    ? null
    : {
        priceVndPerKg: 118400,
        changeVnd: 1100,
        changePct: computeSafePercentChange({
          currentPrice: 118400,
          previousPrice: 117300,
          currentSeriesId: 'vn_avg',
          previousSeriesId: 'vn_avg',
          currentUnit: 'VND/kg',
          previousUnit: 'VND/kg',
        }),
        publishedAt: '2026-11-28T02:00:00Z',
        sourceName: 'Tổng hợp thị trường Tây Nguyên · ROAR Coffee (Dev Scenario)',
        sourceUrl: '',
      };

  base.vietnam.domesticPepper = {
    ...base.vietnam.domesticPepper,
    status: statusForDaily,
    dataTimestamp: '2026-11-28T02:00:00Z',
    syncedAt: nowIso,
    rows: isEmpty
      ? []
      : [
          { regionVi: 'Đắk Lắk', regionEn: 'Dak Lak', priceVndPerKg: 147500, changeVnd: 500, publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
          { regionVi: 'Đắk Nông', regionEn: 'Dak Nong', priceVndPerKg: 147500, changeVnd: 500, publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
          { regionVi: 'Gia Lai', regionEn: 'Gia Lai', priceVndPerKg: 146500, changeVnd: 0, publishedAt: '2026-11-28T02:00:00Z', unit: 'VND/kg' },
        ],
  };

  // Brazil Domestic Coffee (distinct from B3 Futures!)
  const calcVndPerKgFromUsd60 = (usdBag: number) => Math.round((usdBag * usdRate) / 60);
  base.brazil.robusta = {
    ...base.brazil.robusta,
    status: statusForDaily,
    dataTimestamp: '2026-11-27',
    dataDateOnly: true,
    syncedAt: nowIso,
    conversionMethodVi: `VND/kg được quy đổi từ USD/bao 60 kg × tỷ giá bán Vietcombank (${usdRate.toLocaleString('vi-VN')} ₫/USD) ÷ 60.`,
    conversionMethodEn: `VND/kg converted from USD/60 kg bag × Vietcombank sell rate (${usdRate.toLocaleString('en-US')} VND/USD) ÷ 60.`,
    rows: isEmpty
      ? [{ date: '2026-11-27', commodity: 'robusta', priceBrlPer60kg: null, priceUsdPer60kg: null, priceVndPerKg: null, change1mPct: null }]
      : [
          { date: '2026-11-27', commodity: 'robusta', priceBrlPer60kg: 1685.4, priceUsdPer60kg: 289.2, priceVndPerKg: calcVndPerKgFromUsd60(289.2), change1mPct: 4.35, isConvertedVnd: true },
          { date: '2026-11-26', commodity: 'robusta', priceBrlPer60kg: 1672.1, priceUsdPer60kg: 286.9, priceVndPerKg: calcVndPerKgFromUsd60(286.9), change1mPct: 3.82, isConvertedVnd: true },
        ],
    history: isEmpty
      ? []
      : [
          {
            seriesId: 'br_dom_robusta',
            labelVi: 'Robusta nội địa Brazil (USD/bao 60 kg)',
            labelEn: 'Brazil Domestic Robusta (USD/60 kg bag)',
            unit: 'USD/bao 60 kg',
            color: '#00552B',
            points: [
              { date: '2026-11-21', value: 281.4 },
              { date: '2026-11-22', value: null },
              { date: '2026-11-23', value: null },
              { date: '2026-11-24', value: 284.0 },
              { date: '2026-11-25', value: 285.6 },
              { date: '2026-11-26', value: 286.9 },
              { date: '2026-11-27', value: 289.2 },
            ],
          },
        ],
  };

  base.brazil.arabica = {
    ...base.brazil.arabica,
    status: statusForDaily,
    dataTimestamp: '2026-11-27',
    dataDateOnly: true,
    syncedAt: nowIso,
    conversionMethodVi: `VND/kg được quy đổi từ USD/bao 60 kg × tỷ giá bán Vietcombank (${usdRate.toLocaleString('vi-VN')} ₫/USD) ÷ 60.`,
    conversionMethodEn: `VND/kg converted from USD/60 kg bag × Vietcombank sell rate (${usdRate.toLocaleString('en-US')} VND/USD) ÷ 60.`,
    rows: isEmpty
      ? []
      : [
          { date: '2026-11-27', commodity: 'arabica', priceBrlPer60kg: 2140.8, priceUsdPer60kg: 367.4, priceVndPerKg: calcVndPerKgFromUsd60(367.4), change1mPct: 6.12, isConvertedVnd: true },
          { date: '2026-11-26', commodity: 'arabica', priceBrlPer60kg: 2118.5, priceUsdPer60kg: 363.5, priceVndPerKg: calcVndPerKgFromUsd60(363.5), change1mPct: 5.4, isConvertedVnd: true },
        ],
    history: isEmpty
      ? []
      : [
          {
            seriesId: 'br_dom_arabica',
            labelVi: 'Arabica nội địa Brazil (USD/bao 60 kg)',
            labelEn: 'Brazil Domestic Arabica (USD/60 kg bag)',
            unit: 'USD/bao 60 kg',
            color: '#C6A667',
            points: [
              { date: '2026-11-21', value: 356.2 },
              { date: '2026-11-22', value: null },
              { date: '2026-11-23', value: null },
              { date: '2026-11-24', value: 359.8 },
              { date: '2026-11-25', value: 361.0 },
              { date: '2026-11-26', value: 363.5 },
              { date: '2026-11-27', value: 367.4 },
            ],
          },
        ],
  };

  // World Pepper
  const calcVndPerKgFromUsdTon = (usdTon: number) => Math.round((usdTon * usdRate) / 1000);
  base.pepper.international = {
    ...base.pepper.international,
    status: statusForDaily,
    dataTimestamp: '2026-11-27',
    dataDateOnly: true,
    syncedAt: nowIso,
    conversionMethodVi: `Cột VND/kg quy đổi tham khảo từ USD/tấn × tỷ giá Vietcombank (${usdRate.toLocaleString('vi-VN')} ₫/USD) ÷ 1.000.`,
    conversionMethodEn: `VND/kg column converted for reference from USD/MT × Vietcombank rate (${usdRate.toLocaleString('en-US')} VND/USD) ÷ 1,000.`,
    rows: isEmpty
      ? []
      : [
          { countryKey: 'vn_500', countryVi: 'Việt Nam', countryEn: 'Vietnam', grade: 'Tiêu đen 500 g/l', priceUsdPerTon: 6200, priceVndPerKg: calcVndPerKgFromUsdTon(6200), isConvertedVnd: true, changeAbs: 0, changePct: 0, publishedAt: '2026-11-27', unit: 'USD/tấn' },
          { countryKey: 'vn_550', countryVi: 'Việt Nam', countryEn: 'Vietnam', grade: 'Tiêu đen 550 g/l', priceUsdPerTon: 6500, priceVndPerKg: calcVndPerKgFromUsdTon(6500), isConvertedVnd: true, changeAbs: 50, changePct: 0.78, publishedAt: '2026-11-27', unit: 'USD/tấn' },
          { countryKey: 'vn_white', countryVi: 'Việt Nam', countryEn: 'Vietnam', grade: 'Tiêu trắng ASTA', priceUsdPerTon: 9400, priceVndPerKg: calcVndPerKgFromUsdTon(9400), isConvertedVnd: true, changeAbs: 100, changePct: 1.08, publishedAt: '2026-11-27', unit: 'USD/tấn' },
          { countryKey: 'br_570', countryVi: 'Brazil', countryEn: 'Brazil', grade: 'ASTA 570', priceUsdPerTon: 6150, priceVndPerKg: calcVndPerKgFromUsdTon(6150), isConvertedVnd: true, changeAbs: -50, changePct: -0.81, publishedAt: '2026-11-27', unit: 'USD/tấn' },
          { countryKey: 'id_lampung', countryVi: 'Indonesia', countryEn: 'Indonesia', grade: 'Lampung Black', priceUsdPerTon: 6620, priceVndPerKg: calcVndPerKgFromUsdTon(6620), isConvertedVnd: true, changeAbs: 25, changePct: 0.38, publishedAt: '2026-11-27', unit: 'USD/tấn' },
          { countryKey: 'my_kuching', countryVi: 'Malaysia', countryEn: 'Malaysia', grade: 'Kuching ASTA Black', priceUsdPerTon: 8400, priceVndPerKg: calcVndPerKgFromUsdTon(8400), isConvertedVnd: true, changeAbs: 0, changePct: 0, publishedAt: '2026-11-27', unit: 'USD/tấn' },
        ],
    history: isEmpty
      ? []
      : [
          {
            seriesId: 'pepper_vn_550',
            labelVi: 'Việt Nam — Tiêu đen 550 g/l',
            labelEn: 'Vietnam — Black Pepper 550 g/l',
            unit: 'USD/tấn',
            color: '#00552B',
            points: [
              { date: '2026-11-21', value: 6400 },
              { date: '2026-11-22', value: null },
              { date: '2026-11-24', value: 6450 },
              { date: '2026-11-26', value: 6450 },
              { date: '2026-11-27', value: 6500 },
            ],
          },
          {
            seriesId: 'pepper_id_lampung',
            labelVi: 'Indonesia — Lampung Black',
            labelEn: 'Indonesia — Lampung Black',
            unit: 'USD/tấn',
            color: '#C6A667',
            points: [
              { date: '2026-11-21', value: 6580 },
              { date: '2026-11-22', value: null },
              { date: '2026-11-24', value: 6595 },
              { date: '2026-11-26', value: 6595 },
              { date: '2026-11-27', value: 6620 },
            ],
          },
        ],
  };

  base.pepper.indiaDomestic = {
    ...base.pepper.indiaDomestic,
    status: statusForDaily,
    dataTimestamp: '2026-11-27',
    dataDateOnly: true,
    syncedAt: nowIso,
    rows: isEmpty
      ? []
      : [
          { market: 'Kochi (Ấn Độ)', grade: 'Garbled Black Pepper', priceOriginal: 66800, unitOriginal: 'INR/tạ (100 kg)', changeAbs: 200, changePct: 0.3, publishedAt: '2026-11-27' },
          { market: 'Kochi (Ấn Độ)', grade: 'Ungarbled Black Pepper', priceOriginal: 64800, unitOriginal: 'INR/tạ (100 kg)', changeAbs: 200, changePct: 0.31, publishedAt: '2026-11-27' },
        ],
  };

  return base;
}

export async function getMarketPricesPayload(
  db: Database.Database,
  opts?: { forceSync?: boolean; devScenario?: string | null; isProd?: boolean }
): Promise<MarketPricesResponse> {
  const nowIso = new Date().toISOString();

  // 1. Live official Vietcombank USD/VND exchange rate (always synced with 5-min TTL)
  let fx: ExchangeRateInfo;
  try {
    const vcb = await getVietcombankUsdRate(db, { force: opts?.forceSync });
    fx = {
      pair: 'USD/VND',
      buy: vcb.buy || null,
      transfer: vcb.transfer || null,
      sell: vcb.sell || null,
      activeRate: vcb.activeRate || null,
      rateMode: vcb.rateMode,
      sourceName: vcb.source || 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)',
      sourceUrl: 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=10',
      status: vcb.isLive ? 'daily' : vcb.bankDateTime ? 'latest_session' : 'unconnected',
      dataTimestamp: vcb.bankDateTime || null,
      syncedAt: vcb.fetchedAt || nowIso,
    };
  } catch {
    fx = {
      pair: 'USD/VND',
      buy: null,
      transfer: null,
      sell: null,
      activeRate: null,
      rateMode: 'sell',
      sourceName: 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)',
      sourceUrl: 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=10',
      status: 'error_cached',
      dataTimestamp: null,
      syncedAt: nowIso,
    };
  }

  // Dev/QA testing scenarios (strictly disabled in production)
  if (!opts?.isProd && opts?.devScenario) {
    const allowedScenarios = new Set(['sample', 'closed', 'delayed', 'error', 'empty', 'unconnected']);
    if (allowedScenarios.has(opts.devScenario)) {
      return buildDevScenarioPayload(opts.devScenario, fx);
    }
  }

  // 2. Independently sync each configured authorized source (errors never block other tabs)
  await Promise.allSettled(
    (['futures', 'vietnam', 'brazil', 'pepper', 'export'] as SourceKey[]).map((k) =>
      syncSingleAuthorizedSource(db, k, Boolean(opts?.forceSync))
    )
  );

  const response = buildStaticFallbackMarketPayload(fx.activeRate || 0, fx.dataTimestamp || '');
  response.generatedAt = nowIso;
  response.exchangeRate = fx;

  // 3. Hydrate Futures from persisted feed
  const futuresState = readSourceState(db, 'futures');
  if (futuresState?.last_valid_payload_json) {
    try {
      const p = JSON.parse(futuresState.last_valid_payload_json) as any;
      const safeFuturesUrl = sanitizeSourceUrl(futuresState.source_url);
      response.futures.robustaLondon = {
        ...response.futures.robustaLondon,
        status: futuresState.status,
        delayMinutes: futuresState.delay_minutes,
        dataTimestamp: futuresState.data_timestamp,
        syncedAt: futuresState.synced_at,
        sourceName: 'ICE Futures Europe (London)',
        sourceUrl: safeFuturesUrl,
        lastError: futuresState.last_error,
        noteVi: 'Số liệu hợp đồng theo từng kỳ hạn đáo hạn, đơn vị gốc USD/tấn.',
        noteEn: 'Per-maturity futures contracts in native USD/MT exchange units.',
        rows: normalizeFuturesRows(p.robustaLondon, 'USD/tấn', 'USD'),
      };
      response.futures.arabicaNewYork = {
        ...response.futures.arabicaNewYork,
        status: futuresState.status,
        delayMinutes: futuresState.delay_minutes,
        dataTimestamp: futuresState.data_timestamp,
        syncedAt: futuresState.synced_at,
        sourceName: 'ICE Futures US (New York)',
        sourceUrl: safeFuturesUrl,
        lastError: futuresState.last_error,
        noteVi: 'Số liệu hợp đồng Coffee C theo từng kỳ hạn đáo hạn, đơn vị gốc US cent/lb.',
        noteEn: 'Per-maturity Coffee C futures contracts in native US cent/lb units.',
        rows: normalizeFuturesRows(p.arabicaNewYork, 'US cent/lb', 'USX'),
      };
      response.futures.arabicaB3Brazil = {
        ...response.futures.arabicaB3Brazil,
        status: futuresState.status,
        delayMinutes: futuresState.delay_minutes,
        dataTimestamp: futuresState.data_timestamp,
        syncedAt: futuresState.synced_at,
        sourceName: 'B3 (Brasil Bolsa Balcão)',
        sourceUrl: safeFuturesUrl,
        lastError: futuresState.last_error,
        noteVi: 'Đơn vị hợp đồng B3 Arabica 4/5 (ICF): USD/bao 60 kg. Bảng giá nội địa Brazil hiển thị riêng tại tab “Cà phê Brazil”.',
        noteEn: 'B3 4/5 Arabica (ICF) contract unit: USD/60 kg bag. Brazil domestic prices are displayed separately under “Brazil Coffee”.',
        rows: normalizeFuturesRows(p.arabicaB3Brazil, 'USD/bao 60 kg', 'USD'),
      };
    } catch {
      // keep isolated fallback
    }
  } else if (futuresState?.last_error) {
    response.futures.robustaLondon.lastError = futuresState.last_error;
  }

  // 4. Hydrate Vietnam Domestic from persisted feed
  const vnState = readSourceState(db, 'vietnam');
  if (vnState?.last_valid_payload_json) {
    try {
      const p = JSON.parse(vnState.last_valid_payload_json) as any;
      const persistedHistory = readHistorySeries(db, 'vietnam', 4);
      const vnSourceName = sanitizeSourceName(vnState.source_name, response.vietnam.coffeeRegions.sourceName);
      const vnSourceUrl = sanitizeSourceUrl(vnState.source_url);
      if (Array.isArray(p.regions)) {
        response.vietnam.coffeeRegions = {
          ...response.vietnam.coffeeRegions,
          status: vnState.status,
          dataTimestamp: vnState.data_timestamp,
          syncedAt: vnState.synced_at,
          sourceName: vnSourceName,
          sourceUrl: vnSourceUrl,
          lastError: vnState.last_error,
          noteVi: 'Giá thu mua cà phê nhân xô tham khảo tại các tỉnh trọng điểm Tây Nguyên.',
          noteEn: 'Reference farmgate green coffee procurement prices across Central Highlands provinces.',
          rows: p.regions,
          history: Array.isArray(p.history) && p.history.length > 0 ? p.history : persistedHistory,
        };
      }
      if (p.average && typeof p.average === 'object') {
        response.vietnam.average = {
          ...(p.average as VietnamAverageSummary),
          sourceName: sanitizeSourceName((p.average as any).sourceName, vnSourceName),
          sourceUrl: sanitizeSourceUrl((p.average as any).sourceUrl),
        };
      }
      if (Array.isArray(p.domesticPepper)) {
        response.vietnam.domesticPepper = {
          ...response.vietnam.domesticPepper,
          status: vnState.status,
          dataTimestamp: vnState.data_timestamp,
          syncedAt: vnState.synced_at,
          sourceName: vnSourceName,
          sourceUrl: vnSourceUrl,
          rows: p.domesticPepper,
        };
      }
    } catch {
      // keep isolated fallback
    }
  }

  // 5. Hydrate Brazil Domestic from persisted feed
  const brState = readSourceState(db, 'brazil');
  if (brState?.last_valid_payload_json) {
    try {
      const p = JSON.parse(brState.last_valid_payload_json) as any;
      const usdRate = fx.activeRate;
      const hydrateBrazilRows = (raw: unknown, commodity: 'robusta' | 'arabica'): BrazilDomesticRow[] => {
        if (!Array.isArray(raw)) return [];
        return raw.map((r: any) => {
          const usdBag = safeNum(r.priceUsdPer60kg);
          const directVnd = safeNum(r.priceVndPerKg);
          const convertedVnd =
            directVnd === null && usdBag !== null && usdRate && usdRate > 0
              ? Math.round((usdBag * usdRate) / 60)
              : directVnd;
          return {
            date: String(r.date || ''),
            commodity,
            priceBrlPer60kg: safeNum(r.priceBrlPer60kg),
            priceUsdPer60kg: usdBag,
            priceVndPerKg: convertedVnd,
            change1mPct: safeNum(r.change1mPct),
            isConvertedVnd: directVnd === null && convertedVnd !== null,
          };
        });
      };
      const brSourceName = sanitizeSourceName(brState.source_name, response.brazil.robusta.sourceName);
      const brSourceUrl = sanitizeSourceUrl(brState.source_url);
      const convNoteVi =
        usdRate && usdRate > 0
          ? `VND/kg tham khảo theo nguồn công bố hoặc quy đổi từ USD/bao 60 kg × tỷ giá Vietcombank (${usdRate.toLocaleString('vi-VN')} ₫/USD) ÷ 60.`
          : null;
      const convNoteEn =
        usdRate && usdRate > 0
          ? `VND/kg published or converted from USD/60 kg bag × Vietcombank rate (${usdRate.toLocaleString('en-US')} VND/USD) ÷ 60.`
          : null;
      response.brazil.robusta = {
        ...response.brazil.robusta,
        status: brState.status,
        dataTimestamp: brState.data_timestamp,
        syncedAt: brState.synced_at,
        sourceName: brSourceName,
        sourceUrl: brSourceUrl,
        lastError: brState.last_error,
        conversionMethodVi: convNoteVi,
        conversionMethodEn: convNoteEn,
        rows: hydrateBrazilRows(p.robusta, 'robusta'),
        history: Array.isArray(p.robustaHistory) ? p.robustaHistory : [],
      };
      response.brazil.arabica = {
        ...response.brazil.arabica,
        status: brState.status,
        dataTimestamp: brState.data_timestamp,
        syncedAt: brState.synced_at,
        sourceName: brSourceName,
        sourceUrl: brSourceUrl,
        lastError: brState.last_error,
        conversionMethodVi: convNoteVi,
        conversionMethodEn: convNoteEn,
        rows: hydrateBrazilRows(p.arabica, 'arabica'),
        history: Array.isArray(p.arabicaHistory) ? p.arabicaHistory : [],
      };
    } catch {
      // keep isolated fallback
    }
  }

  // 6. Hydrate World Pepper from persisted feed
  const pepState = readSourceState(db, 'pepper');
  if (pepState?.last_valid_payload_json) {
    try {
      const p = JSON.parse(pepState.last_valid_payload_json) as any;
      const usdRate = fx.activeRate;
      const pepSourceName = sanitizeSourceName(pepState.source_name, response.pepper.international.sourceName);
      const pepSourceUrl = sanitizeSourceUrl(pepState.source_url);
      const persistedPepperHistory = readHistorySeries(db, 'pepper', 4);
      if (Array.isArray(p.international)) {
        response.pepper.international = {
          ...response.pepper.international,
          status: pepState.status,
          dataTimestamp: pepState.data_timestamp,
          syncedAt: pepState.synced_at,
          sourceName: pepSourceName,
          sourceUrl: pepSourceUrl,
          lastError: pepState.last_error,
          conversionMethodVi:
            usdRate && usdRate > 0
              ? `VND/kg quy đổi từ USD/tấn × tỷ giá Vietcombank (${usdRate.toLocaleString('vi-VN')} ₫/USD) ÷ 1.000.`
              : null,
          conversionMethodEn:
            usdRate && usdRate > 0
              ? `VND/kg converted from USD/MT × Vietcombank rate (${usdRate.toLocaleString('en-US')} VND/USD) ÷ 1,000.`
              : null,
          rows: p.international.map((r: any) => {
            const usdTon = safeNum(r.priceUsdPerTon);
            const directVnd = safeNum(r.priceVndPerKg);
            const convertedVnd =
              directVnd === null && usdTon !== null && usdRate && usdRate > 0
                ? Math.round((usdTon * usdRate) / 1000)
                : directVnd;
            return {
              ...r,
              priceUsdPerTon: usdTon,
              priceVndPerKg: convertedVnd,
              isConvertedVnd: directVnd === null && convertedVnd !== null,
            };
          }),
          history: Array.isArray(p.history) && p.history.length > 0 ? p.history : persistedPepperHistory,
        };
      }
      if (Array.isArray(p.indiaDomestic)) {
        response.pepper.indiaDomestic = {
          ...response.pepper.indiaDomestic,
          status: pepState.status,
          dataTimestamp: pepState.data_timestamp,
          syncedAt: pepState.synced_at,
          sourceName: 'Thị trường nội địa Ấn Độ (Kochi)',
          sourceUrl: '',
          rows: p.indiaDomestic,
        };
      }
    } catch {
      // keep isolated fallback
    }
  }

  // 7. Hydrate Export Reference Quotes (Admin-entered OR authorized export feed)
  const adminExportQuotes = readAdminExportQuotes(db);
  const exportState = readSourceState(db, 'export');
  let feedExportQuotes: ExportReferenceRow[] = [];
  if (exportState?.last_valid_payload_json) {
    try {
      const p = JSON.parse(exportState.last_valid_payload_json) as any;
      if (Array.isArray(p.quotes)) {
        feedExportQuotes = p.quotes;
      }
    } catch {
      feedExportQuotes = [];
    }
  }
  const combinedExportQuotes = [...adminExportQuotes, ...feedExportQuotes];
  if (combinedExportQuotes.length > 0) {
    response.exportReference.section = {
      ...response.exportReference.section,
      status: adminExportQuotes.length > 0 ? 'daily' : exportState?.status || 'daily',
      dataTimestamp: combinedExportQuotes[0]?.quotedAt || exportState?.data_timestamp || nowIso,
      syncedAt: nowIso,
      rows: combinedExportQuotes,
    };
  }

  return response;
}

export function registerMarketPricesRoutes(
  app: express.Application,
  db: Database.Database,
  opts: {
    isProd: boolean;
    requirePermission: (...perms: string[]) => express.RequestHandler;
  }
): void {
  initMarketPricesTables(db);

  // Periodic background sync obeying per-source cadence
  setInterval(() => {
    void Promise.allSettled(
      (['futures', 'vietnam', 'brazil', 'pepper', 'export'] as SourceKey[]).map((k) =>
        syncSingleAuthorizedSource(db, k, false)
      )
    );
  }, 5 * 60 * 1000).unref();

  let lastPublicManualRefreshMs = 0;

  app.get('/api/market-prices', async (req, res) => {
    try {
      const rawScenario = typeof req.query.scenario === 'string' ? req.query.scenario.trim().toLowerCase() : null;
      const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const now = Date.now();
      const allowForce = wantsRefresh && now - lastPublicManualRefreshMs >= 30 * 1000;
      if (allowForce) {
        lastPublicManualRefreshMs = now;
      }
      const payload = await getMarketPricesPayload(db, {
        forceSync: allowForce,
        devScenario: opts.isProd ? null : rawScenario,
        isProd: opts.isProd,
      });
      res.setHeader('Cache-Control', 'no-cache');
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'Unable to load market prices data' });
    }
  });

  app.post('/api/admin/market-prices/sync', opts.requirePermission('products'), async (_req, res) => {
    try {
      const payload = await getMarketPricesPayload(db, { forceSync: true, isProd: opts.isProd });
      res.json({ ok: true, data: payload });
    } catch {
      res.status(500).json({ error: 'Unable to trigger market data sync' });
    }
  });

  app.post('/api/admin/market-prices/export-quotes', opts.requirePermission('products'), (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const productVi = String(body.productVi || '').trim().slice(0, 140);
    const productEn = String(body.productEn || productVi).trim().slice(0, 140);
    const specVi = String(body.specVi || '').trim().slice(0, 180);
    const specEn = String(body.specEn || specVi).trim().slice(0, 180);
    const price = safeNum(body.price);
    const unit = String(body.unit || 'MT').trim().slice(0, 32);
    const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 12);
    const incoterm = String(body.incoterm || 'FOB Ho Chi Minh').trim().slice(0, 64);
    const quotedAt =
      typeof body.quotedAt === 'string' && body.quotedAt.trim()
        ? body.quotedAt.trim().slice(0, 40)
        : new Date().toISOString();
    const sourceName = sanitizeSourceName(body.sourceName, 'ROAR Coffee Export Desk').slice(0, 120);
    const sourceUrl = sanitizeSourceUrl(body.sourceUrl);

    if (!productVi) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const info = db
      .prepare(`
        INSERT INTO market_export_quotes (
          product_vi, product_en, spec_vi, spec_en, price, unit, currency,
          incoterm, quoted_at, source_name, source_url, active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `)
      .run(productVi, productEn, specVi, specEn, price, unit, currency, incoterm, quotedAt, sourceName, sourceUrl);

    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
  });

  app.delete('/api/admin/market-prices/export-quotes/:id', opts.requirePermission('products'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid quote ID' });
      return;
    }
    db.prepare('DELETE FROM market_export_quotes WHERE id = ?').run(id);
    res.json({ ok: true });
  });
}
