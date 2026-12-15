import React, { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatHoChiMinhDateTime,
  formatMarketNumber,
  type MarketHistorySeries,
} from '../../lib/marketPrices';

interface MarketLineChartProps {
  titleVi: string;
  titleEn: string;
  series: MarketHistorySeries[];
  decimals?: number;
}

export const MarketLineChart: React.FC<MarketLineChartProps> = ({
  titleVi,
  titleEn,
  series,
  decimals = 0,
}) => {
  const { lang, t } = useI18n();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartData = useMemo(() => {
    const dateSet = new Set<string>();
    for (const s of series) {
      for (const pt of s.points) {
        if (pt.date) dateSet.add(pt.date);
      }
    }
    const dates = Array.from(dateSet).sort();
    const allNumericValues: number[] = [];
    for (const s of series) {
      for (const pt of s.points) {
        if (typeof pt.value === 'number' && Number.isFinite(pt.value)) {
          allNumericValues.push(pt.value);
        }
      }
    }
    if (dates.length === 0 || allNumericValues.length === 0) {
      return null;
    }
    const minRaw = Math.min(...allNumericValues);
    const maxRaw = Math.max(...allNumericValues);
    const pad = maxRaw === minRaw ? Math.max(1, Math.abs(minRaw) * 0.02) : (maxRaw - minRaw) * 0.12;
    return {
      dates,
      minVal: minRaw - pad,
      maxVal: maxRaw + pad,
    };
  }, [series]);

  if (!chartData) {
    return (
      <div className="rounded-xl border border-dashed border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/50 dark:bg-[#0E1512]/50 p-5 text-center space-y-1">
        <p className="text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
          {t(titleVi, titleEn)}
        </p>
        <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
          {t(
            'Chưa có chuỗi dữ liệu lịch sử đã công bố từ nguồn hợp lệ để vẽ biểu đồ đường.',
            'No published historical feed series available yet to plot the line chart.'
          )}
        </p>
      </div>
    );
  }

  const width = 760;
  const height = 240;
  const padL = 64;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const { dates, minVal, maxVal } = chartData;

  const xFor = (idx: number) =>
    dates.length <= 1 ? padL + plotW / 2 : padL + (idx / (dates.length - 1)) * plotW;
  const yFor = (v: number) => padT + plotH - ((v - minVal) / (maxVal - minVal || 1)) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = minVal + (maxVal - minVal) * ratio;
    return { val, y: yFor(val) };
  });

  return (
    <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            {t(titleVi, titleEn)}
          </h4>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t(
              'Chỉ vẽ các điểm giá đã công bố; giữ khoảng trống tại các ngày thiếu dữ liệu.',
              'Plots published price points only; gaps are preserved where data is missing.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {series.map((s) => (
            <span key={s.seriesId} className="inline-flex items-center gap-1.5 font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              <span>{t(s.labelVi, s.labelEn)}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[520px] h-auto select-none"
          role="img"
          aria-label={t(titleVi, titleEn)}
        >
          {/* Horizontal grid & Y labels */}
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                x2={width - padR}
                y1={tick.y}
                y2={tick.y}
                stroke="currentColor"
                strokeOpacity={0.1}
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-current opacity-60 text-[10px] font-mono"
              >
                {formatMarketNumber(tick.val, lang, decimals)}
              </text>
            </g>
          ))}

          {/* X-axis dates */}
          {dates.map((d, idx) => {
            const showLabel =
              dates.length <= 8 || idx === 0 || idx === dates.length - 1 || idx % Math.ceil(dates.length / 6) === 0;
            if (!showLabel) return null;
            return (
              <text
                key={d}
                x={xFor(idx)}
                y={height - 10}
                textAnchor="middle"
                className="fill-current opacity-60 text-[10px] font-mono"
              >
                {formatHoChiMinhDateTime(d, lang, true)}
              </text>
            );
          })}

          {/* Gap-preserving series segments */}
          {series.map((s) => {
            const valueByDate = new Map(s.points.map((pt) => [pt.date, pt.value]));
            const segments: string[] = [];
            let currentSeg: string[] = [];
            const validPoints: Array<{ x: number; y: number; date: string; val: number; idx: number }> = [];

            dates.forEach((d, idx) => {
              const v = valueByDate.get(d);
              if (typeof v === 'number' && Number.isFinite(v)) {
                const x = xFor(idx);
                const y = yFor(v);
                currentSeg.push(`${currentSeg.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
                validPoints.push({ x, y, date: d, val: v, idx });
              } else if (currentSeg.length > 0) {
                if (currentSeg.length > 1) segments.push(currentSeg.join(' '));
                currentSeg = [];
              }
            });
            if (currentSeg.length > 1) segments.push(currentSeg.join(' '));

            return (
              <g key={s.seriesId}>
                {segments.map((dPath, i) => (
                  <path
                    key={i}
                    d={dPath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {validPoints.map((pt) => (
                  <circle
                    key={`${s.seriesId}-${pt.date}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === pt.idx ? 5 : 3.2}
                    fill={s.color}
                    stroke="#FFFFFF"
                    strokeWidth={1.2}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(pt.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Hover readout */}
      {hoveredIdx !== null && dates[hoveredIdx] && (
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] text-xs border border-[#202020]/10 dark:border-white/10">
          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
            {formatHoChiMinhDateTime(dates[hoveredIdx], lang, true)}
          </span>
          {series.map((s) => {
            const pt = s.points.find((p) => p.date === dates[hoveredIdx]);
            return (
              <span key={s.seriesId} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{t(s.labelVi, s.labelEn)}:</span>
                <strong>
                  {pt && typeof pt.value === 'number'
                    ? `${formatMarketNumber(pt.value, lang, decimals)} ${s.unit}`
                    : '—'}
                </strong>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
