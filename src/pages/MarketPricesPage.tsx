import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  DollarSign,
  ExternalLink,
  Globe2,
  Info,
  Mail,
  RefreshCw,
  Ship,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { MarketLineChart } from '../components/market/MarketLineChart';
import { TradingViewChartWidget } from '../components/market/TradingViewChartWidget';
import { DailyCoffeeHistoryArchive } from '../components/market/DailyCoffeeHistoryArchive';
import { MorningCoffeeAudioBriefing } from '../components/market/MorningCoffeeAudioBriefing';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import {
  buildStaticFallbackMarketPayload,
  buildVietnamCoffeeDailyHistory,
  formatHoChiMinhDateTime,
  formatMarketNumber,
  formatSignedChange,
  getStatusLabel,
  type FeedStatus,
  type FuturesContractRow,
  type MarketPricesResponse,
  type MarketSectionMeta,
  type MarketTabKey,
} from '../lib/marketPrices';
import { updateCustomSeoHead } from '../lib/routeSeo';

const MARKET_TABS: Array<{ key: MarketTabKey; labelVi: string; labelEn: string }> = [
  { key: 'futures', labelVi: 'Cà phê kỳ hạn', labelEn: 'Coffee Futures' },
  { key: 'vietnam', labelVi: 'Cà phê Việt Nam', labelEn: 'Vietnam Coffee' },
  { key: 'brazil', labelVi: 'Cà phê Brazil', labelEn: 'Brazil Coffee' },
  { key: 'pepper', labelVi: 'Hồ tiêu thế giới', labelEn: 'World Pepper' },
  { key: 'export', labelVi: 'Tham khảo xuất khẩu', labelEn: 'Export Reference' },
];

function statusBadgeClass(status: FeedStatus): string {
  switch (status) {
    case 'live':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'delayed':
    case 'daily':
    case 'latest_session':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'closed':
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
    case 'error_cached':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    case 'unconnected':
    default:
      return 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] border-[#00552B]/25 dark:border-[#C6A667]/30';
  }
}

function changeColorClass(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val === 0) {
    return 'text-[#202020]/70 dark:text-[#F1EFEA]/70';
  }
  return val > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400';
}

function isSafeHttps(url: string | null | undefined): boolean {
  return typeof url === 'string' && /^https:\/\//i.test(url.trim());
}

const SectionHeaderBar: React.FC<{
  meta: MarketSectionMeta<any>;
  lang: 'vi' | 'en';
  t: (vi: string, en: string) => string;
  badgeText?: string;
}> = ({ meta, lang, t, badgeText }) => {
  return (
    <div className="p-4 sm:p-5 border-b border-[#202020]/10 dark:border-white/10 space-y-2.5">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t(meta.titleVi, meta.titleEn)}
            </h3>
            {badgeText && (
              <span className="px-2 py-0.5 rounded bg-[#003D25] text-[#C6A667] text-[10px] font-bold uppercase tracking-wider">
                {badgeText}
              </span>
            )}
            <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${statusBadgeClass(meta.status)}`}>
              {getStatusLabel(meta.status, lang, meta.delayMinutes)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
            <span>
              <strong>{t('Đơn vị:', 'Unit:')}</strong> {t(meta.unitVi, meta.unitEn)}
            </span>
            <span>
              <strong>{t('Giờ dữ liệu:', 'Data time:')}</strong>{' '}
              <span className="font-mono tabular-nums">
                {formatHoChiMinhDateTime(meta.dataTimestamp, lang, Boolean(meta.dataDateOnly))}
              </span>
            </span>
            <span>
              <strong>{t('Giờ đồng bộ:', 'Synced at:')}</strong>{' '}
              <span className="font-mono tabular-nums">
                {formatHoChiMinhDateTime(meta.syncedAt, lang, false)} (GMT+7)
              </span>
            </span>
          </div>
        </div>

        {isSafeHttps(meta.sourceUrl) ? (
          <a
            href={meta.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline shrink-0"
          >
            <span>{meta.sourceName}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        ) : meta.sourceName ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0">
            {meta.sourceName}
          </span>
        ) : null}
      </div>

      {meta.lastError && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-800 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {t(
              `Nguồn gặp sự cố (${meta.lastError}). Hệ thống đang giữ bản ghi hợp lệ gần nhất kèm thời điểm gốc.`,
              `Feed error (${meta.lastError}). Retaining the last valid record with its original timestamp.`
            )}
          </span>
        </div>
      )}

      {(meta.conversionMethodVi || meta.noteVi) && (
        <div className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 space-y-0.5">
          {meta.conversionMethodVi && <p>{t(meta.conversionMethodVi, meta.conversionMethodEn || meta.conversionMethodVi)}</p>}
          {meta.noteVi && <p>{t(meta.noteVi, meta.noteEn || meta.noteVi)}</p>}
        </div>
      )}
    </div>
  );
};

const FuturesTableCard: React.FC<{
  meta: MarketSectionMeta<FuturesContractRow>;
  decimals: number;
  lang: 'vi' | 'en';
  t: (vi: string, en: string) => string;
}> = ({ meta, decimals, lang, t }) => {
  const priceColLabel =
    meta.rows.length > 0 && meta.rows.every((r) => r.priceFieldType === 'settlement')
      ? t('Giá thanh toán', 'Settlement')
      : t('Giá gần nhất / Thanh toán', 'Last / Settlement');

  return (
    <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
      <SectionHeaderBar meta={meta} lang={lang} t={t} />

      {meta.rows.length === 0 ? (
        <div className="p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
            {getStatusLabel(meta.status, lang, meta.delayMinutes)}
          </p>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-2xl mx-auto leading-relaxed">
            {t(
              `Đang đồng bộ bảng hợp đồng kỳ hạn ${meta.titleVi} (${meta.unitVi}). Vui lòng nhấn “Làm mới bảng” sau ít giây nếu phiên vừa khởi động.`,
              `Syncing per-maturity contracts for ${meta.titleEn} (${meta.unitEn}). Click “Refresh View” in a moment if the server just started.`
            )}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">{t('Kỳ hạn / Mã HĐ', 'Maturity / Contract')}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{priceColLabel}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{t('Thay đổi', 'Change')}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{t('Thay đổi %', 'Change %')}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{t('Mở cửa', 'Open')}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{t('Cao', 'High')}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{t('Thấp', 'Low')}</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{t('Khối lượng', 'Volume')}</th>
                <th className="py-2.5 px-3.5 font-semibold text-right whitespace-nowrap">{t('HĐ mở (OI)', 'Open Int.')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {meta.rows.map((row) => (
                <tr key={row.contractCode} className="hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5 transition-colors">
                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{row.maturityLabel}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#00552B] dark:text-[#C6A667]">{row.contractCode}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {formatMarketNumber(row.price, lang, decimals)}
                  </td>
                  <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.changeAbs)}`}>
                    {formatSignedChange(row.changeAbs, lang, decimals)}
                  </td>
                  <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.changePct)}`}>
                    {formatSignedChange(row.changePct, lang, 2, '%')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatMarketNumber(row.open, lang, decimals)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatMarketNumber(row.high, lang, decimals)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatMarketNumber(row.low, lang, decimals)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatMarketNumber(row.volume, lang, 0)}</td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">{formatMarketNumber(row.openInterest, lang, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-4 py-2 bg-[#F8F5EF]/60 dark:bg-[#0E1512]/50 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
        <span>{t(meta.syncCadenceVi, meta.syncCadenceEn)}</span>
        <span>{t(`Đơn vị gốc sàn: ${meta.unitVi}`, `Exchange native unit: ${meta.unitEn}`)}</span>
      </div>
    </div>
  );
};

export const MarketPricesPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, vcbRate, vcbRateInfo } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') as MarketTabKey | null;
  const activeTab: MarketTabKey = MARKET_TABS.some((item) => item.key === rawTab) ? (rawTab as MarketTabKey) : 'futures';
  const devScenario = searchParams.get('scenario');

  const [data, setData] = useState<MarketPricesResponse>(() =>
    buildStaticFallbackMarketPayload(vcbRate, vcbRateInfo?.bankDateTime || '')
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [vnChartSessions, setVnChartSessions] = useState<7 | 14 | 21>(14);

  const vietnamChartSeries = useMemo(() => {
    const apiHist = data.vietnam.coffeeRegions.history || [];
    const hasEnoughApiPoints = apiHist.some((s) => s.points.filter((p) => typeof p.value === 'number').length >= 5);
    if (hasEnoughApiPoints) {
      return apiHist.map((s) => ({
        ...s,
        points: s.points.slice(-vnChartSessions),
      }));
    }
    return buildVietnamCoffeeDailyHistory(data, vnChartSessions).series;
  }, [data, vnChartSessions]);

  const loadMarketPrices = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setFetchError(null);
      try {
        const params = new URLSearchParams();
        if (devScenario) params.set('scenario', devScenario);
        if (isManual) params.set('refresh', '1');
        const qs = params.toString() ? `?${params.toString()}` : '';
        const res = await apiFetch(`/api/market-prices${qs}`, {
          cache: isManual ? 'no-store' : 'no-cache',
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as MarketPricesResponse;
        if (json && json.futures && json.vietnam) {
          setData(json);
        }
      } catch {
        setFetchError(
          t(
            'Không thể kết nối API đồng bộ trực tiếp lúc này. Đang giữ trạng thái dự phòng an toàn.',
            'Unable to reach the live market sync API right now. Showing safe fallback state.'
          )
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiFetch, devScenario, t]
  );

  useEffect(() => {
    void loadMarketPrices(false);
    // Client table refresh interval (independent of backend per-source feed latency)
    const timer = window.setInterval(() => {
      void loadMarketPrices(false);
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [loadMarketPrices]);

  useEffect(() => {
    updateCustomSeoHead({
      title:
        lang === 'vi'
          ? 'Giá cà phê và hồ tiêu — Giá thị trường | ROAR COFFEE®'
          : 'Coffee & Pepper Market Prices | ROAR COFFEE®',
      description:
        lang === 'vi'
          ? 'Theo dõi giá thị trường cà phê kỳ hạn London Robusta, New York Arabica, B3 Brazil, cà phê nội địa Việt Nam, Brazil, hồ tiêu thế giới và tham khảo xuất khẩu.'
          : 'Reference market prices for London Robusta, New York Arabica, Brazil B3 futures, Vietnam & Brazil domestic coffee, world pepper, and export desk quotations.',
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/gia-thi-truong',
    });
  }, [lang]);

  const setTab = (next: MarketTabKey) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', next);
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] min-h-screen transition-colors">
      {/* Page Hero Banner */}
      <section className="bg-[#003D25] text-[#F8F5EF] border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A667]">
                {t('THAM KHẢO THỊ TRƯỜNG NÔNG SẢN · ROAR COFFEE®', 'COMMODITY MARKET REFERENCE · ROAR COFFEE®')}
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
                {t('Giá cà phê và hồ tiêu', 'Coffee & Pepper Market Prices')}
              </h1>
              <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  'Tổng hợp bảng giá tham khảo cà phê kỳ hạn (Robusta London, Arabica New York, Arabica B3 Brazil), cà phê nội địa Việt Nam, giá nội địa Brazil, hồ tiêu thế giới và thông tin xuất khẩu. Thời gian hiển thị theo múi giờ Asia/Ho_Chi_Minh (GMT+7).',
                  'Market reference hub for coffee futures (London Robusta, New York Arabica, Brazil B3), Vietnam domestic coffee, Brazil domestic prices, world pepper benchmarks, and export references. Timestamps use Asia/Ho_Chi_Minh (GMT+7).'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => loadMarketPrices(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{t('Làm mới bảng', 'Refresh View')}</span>
              </button>
              <Link
                to={localePath('/shop')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#D5B87B] text-[#111111] text-xs font-bold transition-colors"
              >
                <span>{t('Đến Cửa hàng ROAR', 'Go to ROAR Shop')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Strict Reference Independence Disclaimer + Live Vietcombank FX Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
            <div className="lg:col-span-7 flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/12 text-xs text-[#F8F5EF]/85">
              <Info className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {t(
                  'Lưu ý: Mọi số liệu trên trang này chỉ dùng cho mục đích tham khảo thị trường và hoàn toàn độc lập với giá bán sản phẩm cũng như giỏ hàng tại /shop.',
                  'Notice: Figures on this page are for market reference only and are completely independent from ROAR Coffee retail product prices and checkout at /shop.'
                )}
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#00552B]/45 border border-[#C6A667]/35 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span className="font-bold text-white">
                    {t('Tỷ giá USD/VND (Vietcombank)', 'USD/VND Rate (Vietcombank)')}
                  </span>
                </div>
                <p className="text-[11px] text-[#F8F5EF]/75 font-mono tabular-nums">
                  {t('Mua:', 'Buy:')} {formatMarketNumber(data.exchangeRate.buy, lang, 0)} ·{' '}
                  {t('CK:', 'Xfer:')} {formatMarketNumber(data.exchangeRate.transfer, lang, 0)} ·{' '}
                  {t('Bán:', 'Sell:')} <strong className="text-[#C6A667]">{formatMarketNumber(data.exchangeRate.sell, lang, 0)}</strong>
                </p>
              </div>
              <div className="text-right text-[10px] text-[#F8F5EF]/70 font-mono tabular-nums">
                <div>
                  {t('Giờ dữ liệu:', 'Data:')} {formatHoChiMinhDateTime(data.exchangeRate.dataTimestamp, lang)}
                </div>
                <div>
                  {t('Đồng bộ:', 'Sync:')} {formatHoChiMinhDateTime(data.exchangeRate.syncedAt, lang)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky 5-Tab Bar */}
      <div className="sticky top-[72px] lg:top-[82px] z-20 bg-white/95 dark:bg-[#131E18]/95 backdrop-blur border-b border-[#202020]/10 dark:border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div
            role="tablist"
            aria-label={t('Nhóm bảng giá thị trường', 'Market price categories')}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2.5"
          >
            {MARKET_TABS.map((tab) => {
              const isSelected = tab.key === activeTab;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setTab(tab.key)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#202020]/5 dark:hover:bg-white/5'
                  }`}
                >
                  {t(tab.labelVi, tab.labelEn)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <MorningCoffeeAudioBriefing />
        {data.scenario && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-medium text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {t(
                `Chế độ kiểm thử phát triển đang bật (scenario=${data.scenario}). Chỉ khả dụng trong môi trường dev để kiểm tra giao diện trạng thái.`,
                `Development QA scenario mode active (scenario=${data.scenario}). Available in development only.`
              )}
            </span>
          </div>
        )}

        {fetchError && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-800 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            <Clock className="w-3.5 h-3.5 animate-spin" />
            <span>{t('Đang đồng bộ trạng thái dữ liệu thị trường...', 'Syncing market data status...')}</span>
          </div>
        )}

        {/* TAB 1: CÀ PHÊ KỲ HẠN */}
        {activeTab === 'futures' && (
          <div className="space-y-6">
            <TradingViewChartWidget />

            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Bảng giá hợp đồng theo từng kỳ hạn', 'Per-Maturity Futures Contracts')}</span>
                  </h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {t(
                      'Mỗi hàng biểu diễn một hợp đồng đáo hạn cụ thể với đơn vị gốc của sàn. Không sao chép giá hợp đồng liên tục vào từng tháng giao hàng.',
                      'Each row represents a specific delivery contract in its native exchange unit. Continuous chart prices are never mapped into individual maturity rows.'
                    )}
                  </p>
                </div>
              </div>

              <FuturesTableCard meta={data.futures.robustaLondon} decimals={0} lang={lang} t={t} />
              <FuturesTableCard meta={data.futures.arabicaNewYork} decimals={2} lang={lang} t={t} />
              <FuturesTableCard meta={data.futures.arabicaB3Brazil} decimals={2} lang={lang} t={t} />
            </div>

            {/* Batch Visual Daily Historical Coffee Prices */}
            <DailyCoffeeHistoryArchive data={data} />
          </div>
        )}

        {/* TAB 2: CÀ PHÊ VIỆT NAM */}
        {activeTab === 'vietnam' && (
          <div className="space-y-6">
            {/* Average Price Summary if published */}
            {data.vietnam.average && (
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {t('Giá bình quân cà phê nhân xô Tây Nguyên', 'Central Highlands Average Green Coffee Price')}
                  </p>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                      {formatMarketNumber(data.vietnam.average.priceVndPerKg, lang, 0)}{' '}
                      <span className="text-sm font-sans font-semibold opacity-75">VND/kg</span>
                    </span>
                    <span className={`text-sm font-mono font-bold tabular-nums ${changeColorClass(data.vietnam.average.changeVnd)}`}>
                      {formatSignedChange(data.vietnam.average.changeVnd, lang, 0, ' đ/kg')}
                      {data.vietnam.average.changePct !== null &&
                        ` (${formatSignedChange(data.vietnam.average.changePct, lang, 2, '%')})`}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 space-y-1 sm:text-right">
                  <div>
                    {t('Thời điểm công bố:', 'Published:')}{' '}
                    <span className="font-mono">{formatHoChiMinhDateTime(data.vietnam.average.publishedAt, lang)}</span>
                  </div>
                  {isSafeHttps(data.vietnam.average.sourceUrl) ? (
                    <a
                      href={data.vietnam.average.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#C6A667] font-semibold hover:underline"
                    >
                      <span>{data.vietnam.average.sourceName}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : data.vietnam.average.sourceName ? (
                    <div className="text-[#00552B] dark:text-[#C6A667] font-semibold">
                      {data.vietnam.average.sourceName}
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {/* Vietnam Regional Coffee Table */}
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
              <SectionHeaderBar meta={data.vietnam.coffeeRegions} lang={lang} t={t} />

              {data.vietnam.coffeeRegions.rows.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm font-semibold">{getStatusLabel(data.vietnam.coffeeRegions.status, lang)}</p>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-2xl mx-auto">
                    {t(
                      'Bảng giá thu mua tại Đắk Lắk, Lâm Đồng, Gia Lai, Đắk Nông (VND/kg) sẽ tự động hiển thị khi kết nối nguồn feed nội địa được cấp phép.',
                      'Procurement prices across Dak Lak, Lam Dong, Gia Lai, and Dak Nong (VND/kg) will populate automatically once an authorized domestic feed is connected.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                        <th className="py-2.5 px-4 font-semibold">{t('Vùng thu mua', 'Region')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Giá (VND/kg)', 'Price (VND/kg)')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Thay đổi so với kỳ trước', 'Change vs Previous')}</th>
                        <th className="py-2.5 px-4 font-semibold text-right">{t('Ngày / Giờ công bố (GMT+7)', 'Published (GMT+7)')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                      {data.vietnam.coffeeRegions.rows.map((row) => (
                        <tr key={row.regionKey} className="hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5">
                          <td className="py-3 px-4 font-semibold">{t(row.regionVi, row.regionEn)}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                            {formatMarketNumber(row.priceVndPerKg, lang, 0)}
                          </td>
                          <td className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.changeVnd)}`}>
                            {formatSignedChange(row.changeVnd, lang, 0)}
                            {row.changePct !== null && ` (${formatSignedChange(row.changePct, lang, 2, '%')})`}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#202020]/75 dark:text-[#F1EFEA]/75">
                            {formatHoChiMinhDateTime(row.publishedAt, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Historical Line Chart for Vietnam Coffee */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  {t(
                    'Chuỗi lịch sử đồng bộ từ các phiên giao dịch gần nhất (Bình quân Tây Nguyên & các tỉnh trọng điểm)',
                    'Historical series synchronized from recent trading sessions (Central Highlands Avg & key provinces)'
                  )}
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#202020]/[0.05] dark:bg-white/[0.06]">
                  {([7, 14, 21] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setVnChartSessions(n)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        vnChartSessions === n
                          ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                          : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                      }`}
                    >
                      {t(`${n} phiên`, `${n}d`)}
                    </button>
                  ))}
                </div>
              </div>
              <MarketLineChart
                titleVi="Diễn biến giá cà phê nội địa Việt Nam (VND/kg)"
                titleEn="Vietnam Domestic Coffee Price History (VND/kg)"
                series={vietnamChartSeries}
                decimals={0}
              />
            </div>

            {/* Batch Visual Daily Historical Coffee Prices */}
            <DailyCoffeeHistoryArchive data={data} />

            {/* Properly Classified Separate Groups: Domestic Pepper & Exchange Rate */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Group: Hồ tiêu nội địa */}
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
                <SectionHeaderBar
                  meta={data.vietnam.domesticPepper}
                  lang={lang}
                  t={t}
                  badgeText={t('Nhóm Hồ tiêu', 'Pepper Group')}
                />
                {data.vietnam.domesticPepper.rows.length === 0 ? (
                  <div className="p-5 text-xs text-center text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t('Chưa có dữ liệu hồ tiêu nội địa từ feed được kết nối.', 'No domestic pepper rows connected yet.')}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                          <th className="py-2 px-4 font-semibold">{t('Vùng', 'Region')}</th>
                          <th className="py-2 px-3 font-semibold text-right">{t('Giá (VND/kg)', 'Price (VND/kg)')}</th>
                          <th className="py-2 px-4 font-semibold text-right">{t('Thay đổi', 'Change')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                        {data.vietnam.domesticPepper.rows.map((row, idx) => (
                          <tr key={`${row.regionVi}-${idx}`}>
                            <td className="py-2.5 px-4 font-semibold">{t(row.regionVi, row.regionEn)}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                              {formatMarketNumber(row.priceVndPerKg, lang, 0)}
                            </td>
                            <td className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.changeVnd)}`}>
                              {formatSignedChange(row.changeVnd, lang, 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Group: Tỷ giá USD/VND */}
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
                <div className="p-4 sm:p-5 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold">{t('Tỷ giá tham chiếu USD/VND', 'USD/VND Reference Exchange Rate')}</h3>
                      <span className="px-2 py-0.5 rounded bg-[#003D25] text-[#C6A667] text-[10px] font-bold uppercase tracking-wider">
                        {t('Nhóm Tỷ giá', 'FX Group')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {t('Giờ dữ liệu:', 'Data time:')}{' '}
                      <span className="font-mono">{formatHoChiMinhDateTime(data.exchangeRate.dataTimestamp, lang)}</span> ·{' '}
                      {t('Đồng bộ:', 'Synced:')}{' '}
                      <span className="font-mono">{formatHoChiMinhDateTime(data.exchangeRate.syncedAt, lang)}</span>
                    </p>
                  </div>
                  <a
                    href={data.exchangeRate.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    <span>Vietcombank XML</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="p-4 grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Mua tiền mặt', 'Cash Buy')}</p>
                    <p className="text-base font-bold font-mono tabular-nums mt-1">
                      {formatMarketNumber(data.exchangeRate.buy, lang, 0)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Mua chuyển khoản', 'Transfer Buy')}</p>
                    <p className="text-base font-bold font-mono tabular-nums mt-1">
                      {formatMarketNumber(data.exchangeRate.transfer, lang, 0)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/20 dark:border-[#C6A667]/30">
                    <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-semibold">{t('Bán ra', 'Sell')}</p>
                    <p className="text-base font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] mt-1">
                      {formatMarketNumber(data.exchangeRate.sell, lang, 0)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CÀ PHÊ BRAZIL (NỘI ĐỊA) */}
        {activeTab === 'brazil' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/30">
              <div className="flex items-start gap-2.5">
                <Globe2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Giá nội địa Brazil (Robusta & Arabica theo ngày công bố)', 'Brazil Domestic Coffee Prices (Robusta & Arabica by Publication Date)')}
                  </p>
                  <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {t(
                      'Đây là nhóm giá giao ngay nội địa Brazil. Bảng hợp đồng tương lai Arabica B3 (ICF) nằm riêng tại tab “Cà phê kỳ hạn”.',
                      'These tables cover Brazil domestic spot prices. B3 Arabica futures contracts (ICF) are displayed separately under the “Coffee Futures” tab.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('futures')}
                className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-center"
              >
                {t('Xem hợp đồng B3 →', 'View B3 Futures →')}
              </button>
            </div>

            {([data.brazil.robusta, data.brazil.arabica] as const).map((sec) => (
              <div
                key={sec.sectionKey}
                className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm"
              >
                <SectionHeaderBar
                  meta={sec}
                  lang={lang}
                  t={t}
                  badgeText={t('Giá nội địa Brazil', 'Brazil Domestic Price')}
                />
                {sec.rows.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-sm font-semibold">{getStatusLabel(sec.status, lang)}</p>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-2xl mx-auto">
                      {t(
                        'Đang đồng bộ dữ liệu giá nội địa Brazil theo ngày công bố gần nhất.',
                        'Syncing latest Brazil domestic coffee publication.'
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                          <th className="py-2.5 px-4 font-semibold">{t('Ngày công bố', 'Date')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t('BRL/bao 60 kg', 'BRL/60 kg bag')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t('USD/bao 60 kg', 'USD/60 kg bag')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t('VND/kg', 'VND/kg')}</th>
                          <th className="py-2.5 px-4 font-semibold text-right">{t('Thay đổi 1 tháng', '1-Month Change')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                        {sec.rows.map((row, idx) => (
                          <tr key={`${row.date}-${idx}`} className="hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5">
                            <td className="py-2.5 px-4 font-mono">{formatHoChiMinhDateTime(row.date, lang, true)}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatMarketNumber(row.priceBrlPer60kg, lang, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                              {formatMarketNumber(row.priceUsdPer60kg, lang, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                              {formatMarketNumber(row.priceVndPerKg, lang, 0)}
                            </td>
                            <td className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.change1mPct)}`}>
                              {formatSignedChange(row.change1mPct, lang, 2, '%')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}

            <MarketLineChart
              titleVi="Biểu đồ đường Giá nội địa Brazil (USD/bao 60 kg)"
              titleEn="Brazil Domestic Coffee Line Chart (USD/60 kg bag)"
              series={[...(data.brazil.robusta.history || []), ...(data.brazil.arabica.history || [])]}
              decimals={2}
            />
          </div>
        )}

        {/* TAB 4: HỒ TIÊU THẾ GIỚI */}
        {activeTab === 'pepper' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
              <SectionHeaderBar
                meta={data.pepper.international}
                lang={lang}
                t={t}
                badgeText={t('Giá tham chiếu hồ tiêu', 'Reference Pepper Prices')}
              />

              {data.pepper.international.rows.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <Sprout className="w-6 h-6 text-[#00552B] dark:text-[#C6A667] mx-auto opacity-80" />
                  <p className="text-sm font-semibold">{getStatusLabel(data.pepper.international.status, lang)}</p>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-2xl mx-auto">
                    {t(
                      'Đang đồng bộ bảng giá tham chiếu hồ tiêu quốc tế (Việt Nam 500 g/l, 550 g/l, Tiêu trắng ASTA, Brazil, Indonesia, Malaysia — đơn vị USD/tấn).',
                      'Syncing international reference pepper prices (Vietnam 500 g/l, 550 g/l, White ASTA, Brazil, Indonesia, Malaysia — USD/MT).'
                    )}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                        <th className="py-2.5 px-4 font-semibold">{t('Quốc gia', 'Country')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Phẩm cấp', 'Grade')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Giá (USD/tấn)', 'Price (USD/MT)')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Quy đổi (VND/kg)', 'Converted (VND/kg)')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Thay đổi', 'Change')}</th>
                        <th className="py-2.5 px-4 font-semibold text-right">{t('Ngày công bố', 'Published')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                      {data.pepper.international.rows.map((row) => (
                        <tr key={row.countryKey} className="hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5">
                          <td className="py-2.5 px-4 font-semibold">{t(row.countryVi, row.countryEn)}</td>
                          <td className="py-2.5 px-3">{row.grade}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                            {formatMarketNumber(row.priceUsdPerTon, lang, 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatMarketNumber(row.priceVndPerKg, lang, 0)}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.changeAbs)}`}>
                            {formatSignedChange(row.changeAbs, lang, 0)}
                            {row.changePct !== null && ` (${formatSignedChange(row.changePct, lang, 2, '%')})`}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono">
                            {formatHoChiMinhDateTime(row.publishedAt, lang, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Separate Table for India Domestic Pepper Preserving Original Unit */}
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
              <SectionHeaderBar
                meta={data.pepper.indiaDomestic}
                lang={lang}
                t={t}
                badgeText={t('Giá tham chiếu hồ tiêu · Ấn Độ', 'Reference Pepper · India')}
              />
              {data.pepper.indiaDomestic.rows.length === 0 ? (
                <div className="p-5 text-xs text-center text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  {t(
                    'Bảng giá tiêu nội địa Ấn Độ giữ nguyên đơn vị gốc khi có nguồn dữ liệu hợp lệ.',
                    'India domestic pepper prices appear here in their native unit once an authorized feed is connected.'
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                        <th className="py-2.5 px-4 font-semibold">{t('Thị trường', 'Market')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Phẩm cấp', 'Grade')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Giá gốc', 'Original Price')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Đơn vị gốc', 'Native Unit')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Thay đổi', 'Change')}</th>
                        <th className="py-2.5 px-4 font-semibold text-right">{t('Ngày công bố', 'Published')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                      {data.pepper.indiaDomestic.rows.map((row, idx) => (
                        <tr key={`${row.market}-${row.grade}-${idx}`}>
                          <td className="py-2.5 px-4 font-semibold">{row.market}</td>
                          <td className="py-2.5 px-3">{row.grade}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                            {formatMarketNumber(row.priceOriginal, lang, 0)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">{row.unitOriginal}</td>
                          <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${changeColorClass(row.changeAbs)}`}>
                            {formatSignedChange(row.changeAbs, lang, 0)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono">
                            {formatHoChiMinhDateTime(row.publishedAt, lang, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <MarketLineChart
              titleVi="Biểu đồ đường Giá tham chiếu hồ tiêu theo quốc gia & phẩm cấp (USD/tấn)"
              titleEn="Reference World Pepper History by Country & Grade (USD/MT)"
              series={data.pepper.international.history || []}
              decimals={0}
            />
          </div>
        )}

        {/* TAB 5: THAM KHẢO XUẤT KHẨU */}
        {activeTab === 'export' && (
          <div className="space-y-6">
            {/* ROAR Coffee Export Desk Overview Card */}
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  <Ship className="w-4 h-4" />
                  <span>{t('Bộ phận Xuất khẩu & OEM ROAR Coffee', 'ROAR Coffee Export & OEM Desk')}</span>
                </div>
                <p className="text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 max-w-2xl leading-relaxed">
                  {t(
                    'Cung ứng nhân xanh S14/S16/S18 (Robusta, Arabica, Culi · Natural, Honey, Washed CBU), cà phê rang gia công nhãn riêng (Private Label) và hồ tiêu Tây Nguyên đạt chuẩn COA xuất khẩu FOB/CIF.',
                    'Export-ready S14/S16/S18 green coffee (Robusta, Arabica, Peaberry · Natural, Honey, Washed CBU), private-label contract roasting, and COA-verified Central Highlands pepper under FOB/CIF terms.'
                  )}
                </p>
              </div>
              <Link
                to={localePath('/oem-export')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#111111] text-xs font-bold transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <span>{t('Xem năng lực xuất khẩu ROAR', 'Explore ROAR Export Desk')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Verified Export Price Table — ONLY shown when verified quotes exist */}
            {data.exportReference.section.rows.length > 0 ? (
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
                <SectionHeaderBar meta={data.exportReference.section} lang={lang} t={t} />
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                        <th className="py-2.5 px-4 font-semibold">{t('Sản phẩm', 'Product')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Quy cách', 'Specification')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('Đơn giá', 'Price')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Đơn vị / Tiền tệ', 'Unit / Currency')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Điều kiện giao hàng', 'Delivery Term')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('Thời điểm báo giá', 'Quoted At')}</th>
                        <th className="py-2.5 px-4 font-semibold">{t('Nguồn', 'Source')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                      {data.exportReference.section.rows.map((row) => (
                        <tr key={row.id} className="hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5">
                          <td className="py-3 px-4 font-semibold">{t(row.productVi, row.productEn)}</td>
                          <td className="py-3 px-3">{t(row.specVi, row.specEn) || '—'}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                            {formatMarketNumber(row.price, lang, 2)}
                          </td>
                          <td className="py-3 px-3 font-mono">
                            {row.currency} / {row.unit}
                          </td>
                          <td className="py-3 px-3">{row.incoterm || '—'}</td>
                          <td className="py-3 px-3 font-mono">{formatHoChiMinhDateTime(row.quotedAt, lang)}</td>
                          <td className="py-3 px-4">
                            {isSafeHttps(row.sourceUrl) ? (
                              <a
                                href={row.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
                              >
                                <span>{row.sourceName}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span>{row.sourceName}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-[#003D25] text-[#F8F5EF] rounded-2xl border border-[#C6A667]/35 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-md">
                <div className="space-y-2 max-w-2xl">
                  <span className="inline-block px-2.5 py-0.5 rounded bg-[#C6A667]/20 text-[#C6A667] text-[11px] font-bold uppercase tracking-wider">
                    {t('Chưa có bảng báo giá công khai tự động', 'Verified Quotes On Request')}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold">
                    {t('Liên hệ để nhận báo giá xuất khẩu', 'Contact for Export Quotation')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed">
                    {t(
                      'Bảng giá xuất khẩu chỉ bật khi có báo giá được xác minh hoặc do quản trị viên ROAR cập nhật. Vui lòng gửi yêu cầu trực tiếp để nhận báo giá FOB/CIF, chứng từ COA, mẫu nhân xanh S14/S16/S18 hoặc gia công OEM theo lô hàng thực tế.',
                      'Export quotation tables are shown only when verified quotes are published by an authorized feed or ROAR administrators. Reach out directly for FOB/CIF pricing, COA lab sheets, S14/S16/S18 green samples, or OEM export contracts.'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    to={localePath('/contact')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D5B87B] text-[#111111] text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-4 h-4" />
                    <span>{t('Liên hệ để nhận báo giá xuất khẩu', 'Contact for Export Quotation')}</span>
                  </Link>
                  <Link
                    to={localePath('/oem-export')}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-white/25 text-white hover:bg-white/10 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>{t('Hồ sơ OEM & Xuất khẩu', 'OEM & Export Desk')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        <EcosystemInterlinkHub context="explore" currentId="prices" />
      </div>
    </div>
  );
};
