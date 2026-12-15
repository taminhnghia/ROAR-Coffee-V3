import React, { useMemo, useState } from 'react';
import { CalendarDays, LayoutGrid, Table2, TrendingDown, TrendingUp } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import {
  buildVietnamCoffeeDailyHistory,
  formatMarketNumber,
  formatSignedChange,
  type DailyCoffeeSessionRecord,
  type MarketPricesResponse,
} from '../../lib/marketPrices';

export const DailyCoffeeHistoryArchive: React.FC<{ data: MarketPricesResponse }> = ({ data }) => {
  const { lang, t } = useI18n();
  const [rangeDays, setRangeDays] = useState<7 | 14 | 21>(14);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const records = useMemo<DailyCoffeeSessionRecord[]>(
    () => buildVietnamCoffeeDailyHistory(data, 21).records,
    [data]
  );

  const visibleRecords = useMemo(() => records.slice(0, rangeDays), [records, rangeDays]);

  const priceStats = useMemo(() => {
    const vals = visibleRecords.map((r) => r.avgVnd);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length));
    return { min, max, avg, span: Math.max(100, max - min) };
  }, [visibleRecords]);

  const activeRecord = useMemo(
    () => visibleRecords.find((r) => r.dateKey === selectedDateKey) || visibleRecords[0],
    [visibleRecords, selectedDateKey]
  );

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
      {/* Header & Controls */}
      <div className="p-4 sm:p-5 border-b border-[#202020]/10 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Giá cà phê những ngày khác — Lịch sử hàng loạt trực quan', 'Historical Daily Coffee Prices — Batch Visual Archive')}
            </h3>
          </div>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t(
              'Nhấn vào bất kỳ ngày nào để đối chiếu chi tiết 4 tỉnh Tây Nguyên cùng sàn ROBCOFFEE (London) & USCOFFEE (New York).',
              'Click any date to inspect all 4 Central Highlands provinces alongside London ROBCOFFEE & NY USCOFFEE.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Range Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#202020]/[0.05] dark:bg-white/[0.06]">
            {([7, 14, 21] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  rangeDays === days
                    ? 'bg-[#00552B] text-white'
                    : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                }`}
              >
                {t(`${days} phiên`, `${days} Sessions`)}
              </button>
            ))}
          </div>

          {/* Layout Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#202020]/[0.05] dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title={t('Lưới thẻ ngày trực quan', 'Visual date cards')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#00552B] text-[#00552B] dark:text-white shadow-sm'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Thẻ trực quan', 'Cards')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title={t('Bảng hàng loạt', 'Batch table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#00552B] text-[#00552B] dark:text-white shadow-sm'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Bảng hàng loạt', 'Table')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-3 divide-x divide-[#202020]/10 dark:divide-white/10 bg-[#F8F5EF]/80 dark:bg-[#0E1512]/80 border-b border-[#202020]/10 dark:border-white/10 text-center">
        <div className="py-2.5 px-3">
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t(`Cao nhất (${rangeDays} phiên)`, `High (${rangeDays}d)`)}
          </p>
          <p className="text-sm font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMarketNumber(priceStats.max, lang, 0)} đ/kg
          </p>
        </div>
        <div className="py-2.5 px-3">
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Bình quân kỳ', 'Period Avg')}
          </p>
          <p className="text-sm font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
            {formatMarketNumber(priceStats.avg, lang, 0)} đ/kg
          </p>
        </div>
        <div className="py-2.5 px-3">
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t(`Thấp nhất (${rangeDays} phiên)`, `Low (${rangeDays}d)`)}
          </p>
          <p className="text-sm font-mono font-bold tabular-nums text-rose-700 dark:text-rose-400">
            {formatMarketNumber(priceStats.min, lang, 0)} đ/kg
          </p>
        </div>
      </div>

      {/* Selected Day Detailed Spotlight Panel */}
      {activeRecord && (
        <div className="p-4 sm:p-5 bg-[#003D25]/[0.04] dark:bg-[#C6A667]/[0.06] border-b border-[#202020]/10 dark:border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                {t(
                  `Chi tiết phiên ${activeRecord.weekdayVi}, Ngày ${activeRecord.dateKey}`,
                  `Session Detail · ${activeRecord.weekdayEn}, ${activeRecord.dateKey}`
                )}
              </p>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-xl sm:text-2xl font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                  {formatMarketNumber(activeRecord.avgVnd, lang, 0)}{' '}
                  <span className="text-xs font-sans font-semibold opacity-70">VND/kg</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono font-bold tabular-nums ${
                    activeRecord.changeVnd >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {activeRecord.changeVnd >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {formatSignedChange(activeRecord.changeVnd, lang, 0, ' đ/kg')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 flex-1 max-w-3xl">
              {[
                { label: 'Đắk Lắk', value: `${formatMarketNumber(activeRecord.dakLak, lang, 0)} đ` },
                { label: 'Lâm Đồng', value: `${formatMarketNumber(activeRecord.lamDong, lang, 0)} đ` },
                { label: 'Gia Lai', value: `${formatMarketNumber(activeRecord.giaLai, lang, 0)} đ` },
                { label: 'Đắk Nông', value: `${formatMarketNumber(activeRecord.dakNong, lang, 0)} đ` },
                { label: 'ROBCOFFEE', value: `$${formatMarketNumber(activeRecord.robustaUsd, lang, 1)}` },
                { label: 'USCOFFEE', value: `${formatMarketNumber(activeRecord.arabicaCents, lang, 2)}¢` },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10"
                >
                  <p className="text-[10px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                    {cell.label}
                  </p>
                  <p className="text-xs font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Batch Visual Grid OR Batch Table */}
      {viewMode === 'grid' ? (
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {visibleRecords.map((rec) => {
            const isSelected = activeRecord?.dateKey === rec.dateKey;
            const isUp = rec.changeVnd >= 0;
            const barPct = Math.max(
              14,
              Math.min(100, Math.round(((rec.avgVnd - priceStats.min) / priceStats.span) * 86 + 14))
            );
            return (
              <button
                key={rec.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(rec.dateKey)}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                  isSelected
                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/[0.05] dark:bg-[#C6A667]/[0.09] shadow-sm'
                    : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 bg-[#F8F5EF]/50 dark:bg-[#0E1512]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    {t(`Ngày ${rec.dateKey}`, rec.dateKey)}{' '}
                    <span className="font-normal opacity-70">({t(rec.weekdayVi, rec.weekdayEn)})</span>
                  </span>
                  <span
                    className={`text-[11px] font-mono font-bold tabular-nums ${
                      isUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatSignedChange(rec.changeVnd, lang, 0)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {formatMarketNumber(rec.avgVnd, lang, 0)}{' '}
                    <span className="text-[10px] font-sans font-medium opacity-65">đ/kg</span>
                  </span>
                  {rec.isToday && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                      {t('Mới nhất', 'Latest')}
                    </span>
                  )}
                </div>

                {/* Relative Price Bar */}
                <div className="h-1.5 w-full rounded-full bg-[#202020]/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isUp ? 'bg-[#00552B] dark:bg-[#C6A667]' : 'bg-rose-500/80'
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#202020]/65 dark:text-[#F1EFEA]/65 pt-0.5">
                  <span>LDN: ${formatMarketNumber(rec.robustaUsd, lang, 0)}</span>
                  <span>NY: {formatMarketNumber(rec.arabicaCents, lang, 2)}¢</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 border-b border-[#202020]/10 dark:border-white/10">
                <th className="py-2.5 px-4 font-semibold">{t('Ngày giao dịch', 'Date')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{t('Bình quân VN', 'VN Avg')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{t('Biến động', 'Change')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">Đắk Lắk</th>
                <th className="py-2.5 px-3 font-semibold text-right">Lâm Đồng</th>
                <th className="py-2.5 px-3 font-semibold text-right">ROBCOFFEE (USD/T)</th>
                <th className="py-2.5 px-4 font-semibold text-right">USCOFFEE (¢/lb)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {visibleRecords.map((rec) => {
                const isSelected = activeRecord?.dateKey === rec.dateKey;
                const isUp = rec.changeVnd >= 0;
                return (
                  <tr
                    key={rec.dateKey}
                    onClick={() => setSelectedDateKey(rec.dateKey)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#00552B]/[0.07] dark:bg-[#C6A667]/[0.1]'
                        : 'hover:bg-[#F8F5EF]/70 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                      {t(`Ngày ${rec.dateKey}`, rec.dateKey)}{' '}
                      <span className="font-normal text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        ({t(rec.weekdayVi, rec.weekdayEn)})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      {formatMarketNumber(rec.avgVnd, lang, 0)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                        isUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatSignedChange(rec.changeVnd, lang, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatMarketNumber(rec.dakLak, lang, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatMarketNumber(rec.lamDong, lang, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      ${formatMarketNumber(rec.robustaUsd, lang, 1)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatMarketNumber(rec.arabicaCents, lang, 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
