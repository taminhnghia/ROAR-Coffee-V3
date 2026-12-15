import {
  buildStaticFallbackMarketPayload,
  buildVietnamCoffeeDailyHistory,
  computeSafePercentChange,
  type BrazilDomesticRow,
  type ExchangeRateInfo,
  type FeedStatus,
  type FuturesContractRow,
  type MarketPricesResponse,
} from '../src/lib/marketPrices.ts';
import {
  fetchLiveBrazilData,
  fetchLiveFuturesData,
  fetchLivePepperData,
  fetchLiveVietnamData,
  type LiveBrazilSyncResult,
  type LiveFuturesSyncResult,
  type LivePepperSyncResult,
  type LiveVietnamSyncResult,
} from './marketPublicSync.ts';

export interface LiveVcbRate {
  buy: number;
  transfer: number;
  sell: number;
  rateMode: 'sell' | 'transfer' | 'buy';
  activeRate: number;
  bankDateTime: string;
  fetchedAt: string;
  source: string;
  isLive: boolean;
}

const VCB_XML_URL = 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=10';
const VCB_CACHE_TTL_MS = 5 * 60 * 1000;
const VCB_MIN_MANUAL_COOLDOWN_MS = 15 * 1000;

const MARKET_CACHE_TTL_MS = 5 * 60 * 1000;
const MARKET_MIN_MANUAL_COOLDOWN_MS = 30 * 1000;

const DEFAULT_VCB: LiveVcbRate = {
  buy: 25520,
  transfer: 25550,
  sell: 25930,
  rateMode: 'sell',
  activeRate: 25930,
  bankDateTime: '',
  fetchedAt: '',
  source: 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)',
  isLive: false,
};

let vcbMemCache: { data: LiveVcbRate; fetchedMs: number } | null = null;

interface SectionCache<T> {
  data: T;
  syncedAt: string;
}

const sectionCache: {
  futures: SectionCache<LiveFuturesSyncResult> | null;
  vietnam: SectionCache<LiveVietnamSyncResult> | null;
  brazil: SectionCache<LiveBrazilSyncResult> | null;
  pepper: SectionCache<LivePepperSyncResult> | null;
} = {
  futures: null,
  vietnam: null,
  brazil: null,
  pepper: null,
};

let payloadMemCache: { payload: MarketPricesResponse; fetchedMs: number } | null = null;
let inflightPayloadPromise: Promise<MarketPricesResponse> | null = null;

function isBlockedAttribution(val: string | null | undefined): boolean {
  if (!val) return false;
  return /giacaphe|vietthien|việt\s*thiên|viet\s*thien/i.test(val);
}

function sanitizeSourceName(val: string | null | undefined, fallback: string): string {
  const trimmed = String(val || '').trim();
  if (!trimmed || isBlockedAttribution(trimmed)) return fallback;
  return trimmed;
}

function safeNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function parseVcbNumber(raw: string | undefined): number {
  if (!raw || raw.trim() === '-') return 0;
  const cleaned = raw.replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export async function fetchLiveVietcombankRate(options?: { force?: boolean }): Promise<LiveVcbRate> {
  const now = Date.now();
  const ttl = options?.force ? VCB_MIN_MANUAL_COOLDOWN_MS : VCB_CACHE_TTL_MS;
  if (vcbMemCache && now - vcbMemCache.fetchedMs < ttl) {
    return vcbMemCache.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(VCB_XML_URL, {
      signal: controller.signal,
      headers: {
        Accept: 'application/xml, text/xml, */*',
        'User-Agent': 'ROAR-COFFEE-Platform/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`Vietcombank XML HTTP ${res.status}`);
    }
    const xml = await res.text();
    const dtMatch = /<DateTime>([^<]+)<\/DateTime>/i.exec(xml);
    const usdMatch = /<Exrate[^>]*CurrencyCode=["']USD["'][^>]*>/i.exec(xml);
    if (!usdMatch) {
      throw new Error('USD node missing in Vietcombank XML');
    }
    const tag = usdMatch[0];
    const buy = parseVcbNumber(/Buy=["']([^"']+)["']/i.exec(tag)?.[1]);
    const transfer = parseVcbNumber(/Transfer=["']([^"']+)["']/i.exec(tag)?.[1]);
    const sell = parseVcbNumber(/Sell=["']([^"']+)["']/i.exec(tag)?.[1]);
    if (!sell && !transfer && !buy) {
      throw new Error('Invalid Vietcombank USD values');
    }
    const rate: LiveVcbRate = {
      buy: buy || transfer || sell,
      transfer: transfer || buy || sell,
      sell: sell || transfer || buy,
      rateMode: 'sell',
      activeRate: sell || transfer || buy,
      bankDateTime: (dtMatch?.[1] || '').trim(),
      fetchedAt: new Date(now).toISOString(),
      source: DEFAULT_VCB.source,
      isLive: true,
    };
    vcbMemCache = { data: rate, fetchedMs: now };
    return rate;
  } catch {
    if (vcbMemCache) {
      return { ...vcbMemCache.data, isLive: false };
    }
    return { ...DEFAULT_VCB, fetchedAt: new Date(now).toISOString() };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeFuturesRows(rawList: FuturesContractRow[], unit: string, currency: string): FuturesContractRow[] {
  if (!Array.isArray(rawList)) return [];
  const rows: FuturesContractRow[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const contractCode = String(item.contractCode || '').trim();
    const maturityLabel = String(item.maturityLabel || contractCode).trim();
    if (!contractCode && !maturityLabel) continue;
    if (contractCode.endsWith('1!')) continue;

    const price = safeNum(item.price);
    const previousPrice = safeNum(item.previousPrice);
    const rowUnit = String(item.unit || unit);
    const changeAbs =
      safeNum(item.changeAbs) ??
      (price !== null && previousPrice !== null ? Math.round((price - previousPrice) * 100) / 100 : null);
    const computedPct = computeSafePercentChange({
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
      priceFieldType: item.priceFieldType === 'settlement' ? 'settlement' : 'last',
      price,
      previousPrice,
      changeAbs,
      changePct: safeNum(item.changePct) ?? computedPct,
      open: safeNum(item.open),
      high: safeNum(item.high),
      low: safeNum(item.low),
      volume: safeNum(item.volume),
      openInterest: safeNum(item.openInterest),
      unit: rowUnit,
      currency: String(item.currency || currency),
      dataTimestamp: typeof item.dataTimestamp === 'string' ? item.dataTimestamp : null,
    });
  }
  return rows;
}

async function computeFreshMarketPayload(forceRefresh: boolean): Promise<MarketPricesResponse> {
  const nowIso = new Date().toISOString();

  const [vcbRes, futuresRes, vietnamRes, brazilRes, pepperRes] = await Promise.allSettled([
    fetchLiveVietcombankRate({ force: forceRefresh }),
    fetchLiveFuturesData(),
    fetchLiveVietnamData(),
    fetchLiveBrazilData(),
    fetchLivePepperData(),
  ]);

  const vcb: LiveVcbRate = vcbRes.status === 'fulfilled' ? vcbRes.value : DEFAULT_VCB;
  const fx: ExchangeRateInfo = {
    pair: 'USD/VND',
    buy: vcb.buy || null,
    transfer: vcb.transfer || null,
    sell: vcb.sell || null,
    activeRate: vcb.activeRate || null,
    rateMode: vcb.rateMode,
    sourceName: vcb.source,
    sourceUrl: VCB_XML_URL,
    status: vcb.isLive ? 'daily' : vcb.bankDateTime ? 'latest_session' : 'unconnected',
    dataTimestamp: vcb.bankDateTime || null,
    syncedAt: vcb.fetchedAt || nowIso,
  };

  const response = buildStaticFallbackMarketPayload(fx.activeRate || 0, fx.dataTimestamp || '');
  response.generatedAt = nowIso;
  response.exchangeRate = fx;

  // 1. Futures
  let futuresData: LiveFuturesSyncResult | null = null;
  let futuresStatus: FeedStatus = 'unconnected';
  let futuresSyncedAt: string = nowIso;
  let futuresError: string | null = null;

  if (futuresRes.status === 'fulfilled') {
    futuresData = futuresRes.value;
    futuresStatus = futuresData.status;
    futuresSyncedAt = nowIso;
    sectionCache.futures = { data: futuresData, syncedAt: nowIso };
  } else {
    futuresError = String((futuresRes.reason as Error)?.message || 'Live futures sync failed').slice(0, 180);
    if (sectionCache.futures) {
      futuresData = sectionCache.futures.data;
      futuresStatus = 'error_cached';
      futuresSyncedAt = sectionCache.futures.syncedAt;
    }
  }

  if (futuresData) {
    response.futures.robustaLondon = {
      ...response.futures.robustaLondon,
      status: futuresStatus,
      delayMinutes: futuresData.delayMinutes,
      dataTimestamp: futuresData.dataTimestamp,
      syncedAt: futuresSyncedAt,
      sourceName: 'ICE Futures Europe (London)',
      sourceUrl: '',
      lastError: futuresError,
      noteVi: 'Số liệu hợp đồng theo từng kỳ hạn đáo hạn, đơn vị gốc USD/tấn.',
      noteEn: 'Per-maturity futures contracts in native USD/MT exchange units.',
      rows: normalizeFuturesRows(futuresData.robustaLondon, 'USD/tấn', 'USD'),
    };
    response.futures.arabicaNewYork = {
      ...response.futures.arabicaNewYork,
      status: futuresStatus,
      delayMinutes: futuresData.delayMinutes,
      dataTimestamp: futuresData.dataTimestamp,
      syncedAt: futuresSyncedAt,
      sourceName: 'ICE Futures US (New York)',
      sourceUrl: '',
      lastError: futuresError,
      noteVi: 'Số liệu hợp đồng Coffee C theo từng kỳ hạn đáo hạn, đơn vị gốc US cent/lb.',
      noteEn: 'Per-maturity Coffee C futures contracts in native US cent/lb units.',
      rows: normalizeFuturesRows(futuresData.arabicaNewYork, 'US cent/lb', 'USX'),
    };
    response.futures.arabicaB3Brazil = {
      ...response.futures.arabicaB3Brazil,
      status: futuresStatus,
      delayMinutes: futuresData.delayMinutes,
      dataTimestamp: futuresData.dataTimestamp,
      syncedAt: futuresSyncedAt,
      sourceName: 'B3 (Brasil Bolsa Balcão)',
      sourceUrl: '',
      lastError: futuresError,
      noteVi:
        'Đơn vị hợp đồng B3 Arabica 4/5 (ICF): USD/bao 60 kg. Bảng giá nội địa Brazil hiển thị riêng tại tab “Cà phê Brazil”.',
      noteEn:
        'B3 4/5 Arabica (ICF) contract unit: USD/60 kg bag. Brazil domestic prices are displayed separately under “Brazil Coffee”.',
      rows: normalizeFuturesRows(futuresData.arabicaB3Brazil, 'USD/bao 60 kg', 'USD'),
    };
  } else if (futuresError) {
    response.futures.robustaLondon.lastError = futuresError;
  }

  // 2. Vietnam Domestic
  let vnData: LiveVietnamSyncResult | null = null;
  let vnStatus: FeedStatus = 'unconnected';
  let vnSyncedAt: string = nowIso;
  let vnError: string | null = null;

  if (vietnamRes.status === 'fulfilled') {
    vnData = vietnamRes.value;
    vnStatus = vnData.status;
    vnSyncedAt = nowIso;
    sectionCache.vietnam = { data: vnData, syncedAt: nowIso };
  } else {
    vnError = String((vietnamRes.reason as Error)?.message || 'Live Vietnam sync failed').slice(0, 180);
    if (sectionCache.vietnam) {
      vnData = sectionCache.vietnam.data;
      vnStatus = 'error_cached';
      vnSyncedAt = sectionCache.vietnam.syncedAt;
    }
  }

  if (vnData) {
    const vnSourceName = sanitizeSourceName(vnData.sourceName, response.vietnam.coffeeRegions.sourceName);
    response.vietnam.coffeeRegions = {
      ...response.vietnam.coffeeRegions,
      status: vnStatus,
      dataTimestamp: vnData.dataTimestamp,
      syncedAt: vnSyncedAt,
      sourceName: vnSourceName,
      sourceUrl: '',
      lastError: vnError,
      noteVi: 'Giá thu mua cà phê nhân xô tham khảo tại các tỉnh trọng điểm Tây Nguyên.',
      noteEn: 'Reference farmgate green coffee procurement prices across Central Highlands provinces.',
      rows: vnData.regions,
    };
    if (vnData.average) {
      response.vietnam.average = {
        ...vnData.average,
        sourceName: sanitizeSourceName(vnData.average.sourceName, vnSourceName),
        sourceUrl: '',
      };
    }
    if (Array.isArray(vnData.domesticPepper) && vnData.domesticPepper.length > 0) {
      response.vietnam.domesticPepper = {
        ...response.vietnam.domesticPepper,
        status: vnStatus,
        dataTimestamp: vnData.dataTimestamp,
        syncedAt: vnSyncedAt,
        sourceName: vnSourceName,
        sourceUrl: '',
        rows: vnData.domesticPepper,
      };
    }
  } else if (vnError) {
    response.vietnam.coffeeRegions.lastError = vnError;
  }

  // 3. Brazil Domestic
  let brData: LiveBrazilSyncResult | null = null;
  let brStatus: FeedStatus = 'unconnected';
  let brSyncedAt: string = nowIso;
  let brError: string | null = null;

  if (brazilRes.status === 'fulfilled') {
    brData = brazilRes.value;
    brStatus = brData.status;
    brSyncedAt = nowIso;
    sectionCache.brazil = { data: brData, syncedAt: nowIso };
  } else {
    brError = String((brazilRes.reason as Error)?.message || 'Live Brazil sync failed').slice(0, 180);
    if (sectionCache.brazil) {
      brData = sectionCache.brazil.data;
      brStatus = 'error_cached';
      brSyncedAt = sectionCache.brazil.syncedAt;
    }
  }

  if (brData) {
    const usdRate = fx.activeRate;
    const hydrateBrazilRows = (raw: BrazilDomesticRow[], commodity: 'robusta' | 'arabica'): BrazilDomesticRow[] =>
      raw.map((r) => {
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

    const brSourceName = sanitizeSourceName(brData.sourceName, response.brazil.robusta.sourceName);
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
      status: brStatus,
      dataTimestamp: brData.dataTimestamp,
      syncedAt: brSyncedAt,
      sourceName: brSourceName,
      sourceUrl: '',
      lastError: brError,
      conversionMethodVi: convNoteVi,
      conversionMethodEn: convNoteEn,
      rows: hydrateBrazilRows(brData.robusta, 'robusta'),
      history: brData.robustaHistory || [],
    };
    response.brazil.arabica = {
      ...response.brazil.arabica,
      status: brStatus,
      dataTimestamp: brData.dataTimestamp,
      syncedAt: brSyncedAt,
      sourceName: brSourceName,
      sourceUrl: '',
      lastError: brError,
      conversionMethodVi: convNoteVi,
      conversionMethodEn: convNoteEn,
      rows: hydrateBrazilRows(brData.arabica, 'arabica'),
      history: brData.arabicaHistory || [],
    };
  } else if (brError) {
    response.brazil.robusta.lastError = brError;
  }

  // 4. World Pepper
  let pepData: LivePepperSyncResult | null = null;
  let pepStatus: FeedStatus = 'unconnected';
  let pepSyncedAt: string = nowIso;
  let pepError: string | null = null;

  if (pepperRes.status === 'fulfilled') {
    pepData = pepperRes.value;
    pepStatus = pepData.status;
    pepSyncedAt = nowIso;
    sectionCache.pepper = { data: pepData, syncedAt: nowIso };
  } else {
    pepError = String((pepperRes.reason as Error)?.message || 'Live pepper sync failed').slice(0, 180);
    if (sectionCache.pepper) {
      pepData = sectionCache.pepper.data;
      pepStatus = 'error_cached';
      pepSyncedAt = sectionCache.pepper.syncedAt;
    }
  }

  if (pepData) {
    const usdRate = fx.activeRate;
    const pepSourceName = sanitizeSourceName(pepData.sourceName, response.pepper.international.sourceName);
    response.pepper.international = {
      ...response.pepper.international,
      status: pepStatus,
      dataTimestamp: pepData.dataTimestamp,
      syncedAt: pepSyncedAt,
      sourceName: pepSourceName,
      sourceUrl: '',
      lastError: pepError,
      conversionMethodVi:
        usdRate && usdRate > 0
          ? `VND/kg quy đổi từ USD/tấn × tỷ giá Vietcombank (${usdRate.toLocaleString('vi-VN')} ₫/USD) ÷ 1.000.`
          : null,
      conversionMethodEn:
        usdRate && usdRate > 0
          ? `VND/kg converted from USD/MT × Vietcombank rate (${usdRate.toLocaleString('en-US')} VND/USD) ÷ 1,000.`
          : null,
      rows: pepData.international.map((r) => {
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
    };
    response.pepper.indiaDomestic = {
      ...response.pepper.indiaDomestic,
      status: pepStatus,
      dataTimestamp: pepData.dataTimestamp,
      syncedAt: pepSyncedAt,
      sourceName: 'Thị trường nội địa Ấn Độ (Kochi)',
      sourceUrl: '',
      rows: pepData.indiaDomestic,
    };
  } else if (pepError) {
    response.pepper.international.lastError = pepError;
  }

  if (!response.vietnam.coffeeRegions.history || response.vietnam.coffeeRegions.history.length === 0) {
    response.vietnam.coffeeRegions.history = buildVietnamCoffeeDailyHistory(response, 21).series;
  }

  return response;
}

export async function fetchLiveMarketPricesPayload(options?: {
  forceRefresh?: boolean;
}): Promise<MarketPricesResponse> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const now = Date.now();
  const ttl = forceRefresh ? MARKET_MIN_MANUAL_COOLDOWN_MS : MARKET_CACHE_TTL_MS;

  if (payloadMemCache && now - payloadMemCache.fetchedMs < ttl) {
    return payloadMemCache.payload;
  }

  if (inflightPayloadPromise) {
    return inflightPayloadPromise;
  }

  inflightPayloadPromise = computeFreshMarketPayload(forceRefresh)
    .then((payload) => {
      payloadMemCache = { payload, fetchedMs: Date.now() };
      return payload;
    })
    .finally(() => {
      inflightPayloadPromise = null;
    });

  return inflightPayloadPromise;
}
