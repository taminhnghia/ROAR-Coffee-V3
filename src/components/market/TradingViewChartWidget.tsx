import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CandlestickChart, ExternalLink, LineChart, RefreshCw } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import {
  TRADINGVIEW_COFFEE_SYMBOLS,
  type TradingViewSymbolMeta,
} from '../../lib/marketPrices';

type ChartViewMode = 'candlestick' | 'mini';
type CandleInterval = '60' | '240' | 'D' | 'W';
type MiniDateRange = '1D' | '1M' | '3M' | '12M';

const CANDLE_INTERVALS: Array<{ value: CandleInterval; labelVi: string; labelEn: string }> = [
  { value: '60', labelVi: '1 Giờ', labelEn: '1H' },
  { value: '240', labelVi: '4 Giờ', labelEn: '4H' },
  { value: 'D', labelVi: '1 Ngày (1D)', labelEn: '1D' },
  { value: 'W', labelVi: '1 Tuần (1W)', labelEn: '1W' },
];

const MINI_DATE_RANGES: Array<{ value: MiniDateRange; labelVi: string; labelEn: string }> = [
  { value: '1D', labelVi: 'Hôm nay', labelEn: '1D' },
  { value: '1M', labelVi: '1 tháng', labelEn: '1M' },
  { value: '3M', labelVi: '3 tháng', labelEn: '3M' },
  { value: '12M', labelVi: '1 năm', labelEn: '1Y' },
];

interface ChartCardProps {
  meta: TradingViewSymbolMeta;
  viewMode: ChartViewMode;
  interval: CandleInterval;
  dateRange: MiniDateRange;
}

const TradingViewSymbolCard: React.FC<ChartCardProps> = ({
  meta,
  viewMode,
  interval,
  dateRange,
}) => {
  const { lang, t } = useI18n();
  const { theme } = useStore();
  const [widgetState, setWidgetState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    setWidgetState('loading');
    host.textContent = '';

    const widgetSlot = document.createElement('div');
    widgetSlot.className = 'tradingview-widget-container__widget w-full h-full';
    host.appendChild(widgetSlot);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;

    const isDark = theme === 'dark';

    if (viewMode === 'candlestick') {
      script.src =
        'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
      const config = {
        autosize: true,
        symbol: meta.symbol,
        interval,
        timezone: 'Asia/Ho_Chi_Minh',
        theme: isDark ? 'dark' : 'light',
        style: '1', // 1 = Candlesticks (matching user TradingView ROBCOFFEE / USCOFFEE screenshots)
        locale: lang === 'vi' ? 'vi_VN' : 'en',
        allow_symbol_change: false,
        calendar: false,
        hide_side_toolbar: true,
        hide_top_toolbar: false,
        withdateranges: true,
        details: false,
        hotlist: false,
        save_image: false,
        support_host: 'https://www.tradingview.com',
      };
      script.textContent = JSON.stringify(config);
    } else {
      script.src =
        'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js';
      const config = {
        symbol: meta.symbol,
        width: '100%',
        height: '100%',
        locale: lang === 'vi' ? 'vi_VN' : 'en',
        dateRange,
        colorTheme: isDark ? 'dark' : 'light',
        isTransparent: true,
        autosize: true,
        largeChartUrl: meta.tradingViewUrl,
        chartOnly: false,
        noTimeScale: false,
        trendLineColor: isDark ? 'rgba(198, 166, 103, 1)' : 'rgba(0, 122, 82, 1)',
        underLineColor: isDark ? 'rgba(198, 166, 103, 0.22)' : 'rgba(0, 122, 82, 0.14)',
        underLineBottomColor: isDark ? 'rgba(198, 166, 103, 0)' : 'rgba(0, 122, 82, 0)',
      };
      script.textContent = JSON.stringify(config);
    }

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        const hasIframe = host.querySelector('iframe');
        setWidgetState(hasIframe ? 'ready' : 'error');
        settled = true;
      }
    }, 9000);

    script.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        setWidgetState('ready');
      }
    };
    script.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        setWidgetState('error');
      }
    };

    host.appendChild(script);

    return () => {
      window.clearTimeout(timeoutId);
      host.textContent = '';
    };
  }, [meta.symbol, meta.tradingViewUrl, viewMode, interval, dateRange, theme, lang, reloadKey]);

  const shortSymbol = meta.symbol.split(':')[1] || meta.symbol;

  return (
    <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm flex flex-col">
      {/* Banner Header with direct TradingView chart symbol link */}
      <div className={`${meta.headerBgClass} px-4 py-3 flex items-center justify-between gap-2`}>
        <div className="min-w-0">
          <h3 className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-white leading-tight truncate">
            {t(meta.bannerVi, meta.bannerEn)}
          </h3>
          <p className="text-[11px] text-white/80 font-mono mt-0.5">
            {meta.symbol} · {t(meta.unitVi, meta.unitEn)}
          </p>
        </div>
        <a
          href={meta.tradingViewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{shortSymbol}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Live TradingView Viewport */}
      <div
        className={`relative w-full bg-white dark:bg-[#16221C] ${
          viewMode === 'candlestick' ? 'h-[400px] sm:h-[460px]' : 'h-[270px] sm:h-[290px]'
        }`}
      >
        <div ref={containerRef} className="tradingview-widget-container w-full h-full" />

        {widgetState === 'error' && (
          <div className="absolute inset-0 bg-white/95 dark:bg-[#16221C]/95 flex flex-col items-center justify-center p-5 text-center space-y-3">
            <AlertTriangle className="w-7 h-7 text-[#C6A667]" />
            <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 max-w-xs leading-relaxed">
              {t(
                `Không thể tải biểu đồ trực tiếp cho ${shortSymbol}. Bạn có thể mở trực tiếp trên TradingView.`,
                `Unable to load live chart for ${shortSymbol}. Open directly on TradingView.`
              )}
            </p>
            <div className="flex items-center gap-2">
              <a
                href={meta.tradingViewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25]"
              >
                <span>{t('Mở TradingView', 'Open TradingView')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('Thử lại', 'Retry')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const TradingViewChartWidget: React.FC = () => {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<ChartViewMode>('candlestick');
  const [interval, setInterval] = useState<CandleInterval>('D');
  const [dateRange, setDateRange] = useState<MiniDateRange>('1M');

  const londonMeta = TRADINGVIEW_COFFEE_SYMBOLS[0]; // CMCMARKETS:ROBCOFFEE
  const newYorkMeta = TRADINGVIEW_COFFEE_SYMBOLS[1]; // CMCMARKETS:USCOFFEE
  const b3Meta = TRADINGVIEW_COFFEE_SYMBOLS[2];

  return (
    <section className="space-y-4">
      {/* Header + Mode & Timeframe Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t(
              'Biểu đồ TradingView trực tiếp — ROBCOFFEE (London) & USCOFFEE (New York)',
              'Live TradingView Charts — ROBCOFFEE (London) & USCOFFEE (New York)'
            )}
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
            {t(
              'Mã CMCMARKETS:ROBCOFFEE & CMCMARKETS:USCOFFEE theo múi giờ GMT+7 — hỗ trợ biểu đồ nến chi tiết và chế độ thu gọn.',
              'Live CMCMARKETS:ROBCOFFEE & CMCMARKETS:USCOFFEE (GMT+7) — switch between full Candlestick and compact overview.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chart View Mode Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#202020]/[0.05] dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setViewMode('candlestick')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'candlestick'
                  ? 'bg-[#00552B] text-white shadow-sm'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
              }`}
            >
              <CandlestickChart className="w-3.5 h-3.5" />
              <span>{t('Biểu đồ Nến', 'Candlestick')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('mini')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'mini'
                  ? 'bg-[#00552B] text-white shadow-sm'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
              <span>{t('Thu gọn', 'Compact')}</span>
            </button>
          </div>

          {/* Timeframe Selector */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#202020]/[0.05] dark:bg-white/[0.06]"
            role="group"
            aria-label={t('Khung thời gian biểu đồ', 'Chart timeframe')}
          >
            {viewMode === 'candlestick'
              ? CANDLE_INTERVALS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setInterval(opt.value)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      interval === opt.value
                        ? 'bg-white dark:bg-[#00552B] text-[#00552B] dark:text-white shadow-sm'
                        : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                    }`}
                  >
                    {t(opt.labelVi, opt.labelEn)}
                  </button>
                ))
              : MINI_DATE_RANGES.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDateRange(opt.value)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      dateRange === opt.value
                        ? 'bg-white dark:bg-[#00552B] text-[#00552B] dark:text-white shadow-sm'
                        : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                    }`}
                  >
                    {t(opt.labelVi, opt.labelEn)}
                  </button>
                ))}
          </div>
        </div>
      </div>

      {/* Dual Side-by-Side Live TradingView Charts (ROBCOFFEE & USCOFFEE) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 sm:gap-6">
        <TradingViewSymbolCard
          meta={londonMeta}
          viewMode={viewMode}
          interval={interval}
          dateRange={dateRange}
        />
        <TradingViewSymbolCard
          meta={newYorkMeta}
          viewMode={viewMode}
          interval={interval}
          dateRange={dateRange}
        />
      </div>

      {/* Direct TradingView Chart Links */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 pt-0.5">
        <span>
          {t('Nguồn:', 'Source:')}{' '}
          <a
            href="https://www.tradingview.com/chart/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline"
          >
            tradingview.com/chart
          </a>
        </span>
        <span aria-hidden="true">·</span>
        <a
          href={londonMeta.tradingViewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline font-medium"
        >
          <span>ROBCOFFEE</span>
          <ExternalLink className="w-3 h-3" />
        </a>
        <span aria-hidden="true">·</span>
        <a
          href={newYorkMeta.tradingViewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline font-medium"
        >
          <span>USCOFFEE</span>
          <ExternalLink className="w-3 h-3" />
        </a>
        {b3Meta && (
          <>
            <span aria-hidden="true">·</span>
            <a
              href={b3Meta.tradingViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline"
            >
              <span>{t('Arabica B3 Brazil', 'Arabica B3 Brazil')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </>
        )}
      </div>
    </section>
  );
};
