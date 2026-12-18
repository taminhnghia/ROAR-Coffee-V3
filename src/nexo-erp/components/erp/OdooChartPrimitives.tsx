import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

export const ODOO_PALETTE = [
  '#00552B', // ROAR Forest Green
  '#C6A667', // ROAR Champagne Gold
  '#1E7E4D', // ROAR Botanical Emerald
  '#8C6D32', // ROAR Bronze Roast
  '#003D25', // ROAR Deep Forest
  '#D9BC7E', // ROAR Warm Sand Gold
  '#4D8C6A', // ROAR Highland Leaf
];

export interface OdooKpiCardProps {
  label: string;
  value: string;
  deltaText?: string;
  deltaPositive?: boolean | null;
  valueTone?: 'emerald' | 'slate' | 'rose' | 'amber' | 'sky';
  subValue?: string;
  onClick?: () => void;
  linkHint?: string;
}

export const OdooKpiCard: React.FC<OdooKpiCardProps> = ({
  label,
  value,
  deltaText,
  deltaPositive = null,
  valueTone = 'emerald',
  subValue,
  onClick,
  linkHint,
}) => {
  const toneCls =
    valueTone === 'emerald'
      ? 'text-[#00552B] dark:text-[#6EE7A8]'
      : valueTone === 'rose'
        ? 'text-rose-600 dark:text-rose-400'
        : valueTone === 'amber'
          ? 'text-[#8C6D32] dark:text-[#E5C67E]'
          : valueTone === 'sky'
            ? 'text-[#003D25] dark:text-[#C6A667]'
            : 'text-[#202020] dark:text-[#F1EFEA]';

  const interactiveCls = onClick
    ? 'cursor-pointer hover:border-[#00552B] dark:hover:border-[#C6A667] hover:shadow-[0_4px_12px_rgba(0,85,43,0.12)] transition-all group'
    : '';

  const content = (
    <>
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-left">
          {label}
        </span>
        {onClick && (
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-[#00552B] transition-colors dark:text-slate-600 dark:group-hover:text-[#C6A667]" />
        )}
      </div>
      <div className={`mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums ${toneCls}`}>
        {value}
      </div>
      {subValue && (
        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
          {subValue}
        </div>
      )}
      {deltaText && (
        <div
          className={`mt-1 text-[10px] font-medium tabular-nums truncate ${
            deltaPositive === true
              ? 'text-[#00552B] dark:text-[#6EE7A8]'
              : deltaPositive === false
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-400'
          }`}
        >
          {deltaText}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={linkHint || `Mở phân hệ liên quan — ${label}`}
        className={`w-full rounded-lg border border-[#00552B]/15 bg-white px-4 py-3 text-center shadow-[0_1px_2px_rgba(0,61,37,0.04)] dark:border-[#C6A667]/20 dark:bg-[#131E19] ${interactiveCls}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-[#00552B]/15 bg-white px-4 py-3 text-center shadow-[0_1px_2px_rgba(0,61,37,0.04)] dark:border-[#C6A667]/20 dark:bg-[#131E19]">
      {content}
    </div>
  );
};

const CardLinkAction: React.FC<{ label?: string; onClick?: () => void }> = ({ label, onClick }) => {
  if (!onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#00552B] hover:bg-[#00552B]/10 cursor-pointer whitespace-nowrap dark:text-[#C6A667] dark:hover:bg-[#C6A667]/15"
    >
      <span>{label || 'Mở phân hệ'}</span>
      <ArrowUpRight className="h-3 w-3" />
    </button>
  );
};

const EmptyChartPlaceholder: React.FC<{ message?: string; ctaLabel?: string; onCta?: () => void }> = ({
  message = 'Chưa có phát sinh dữ liệu thực trong kỳ này.',
  ctaLabel,
  onCta,
}) => (
  <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center dark:border-slate-800 dark:bg-slate-950/40">
    <p className="text-xs text-slate-500 dark:text-slate-400">{message}</p>
    {onCta && (
      <button
        type="button"
        onClick={onCta}
        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
      >
        <span>{ctaLabel || 'Đi tới phân hệ tạo chứng từ'}</span>
        <ArrowUpRight className="h-3 w-3" />
      </button>
    )}
  </div>
);

export interface AreaPoint {
  label: string;
  value: number;
  value2?: number;
}

export const OdooAreaChart: React.FC<{
  title?: string;
  data: AreaPoint[];
  yLabel?: string;
  valueFormatter?: (v: number) => string;
  height?: number;
  color?: string;
  series1Name?: string;
  series2Name?: string;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
  emptyMessage?: string;
}> = ({
  title,
  data,
  yLabel,
  valueFormatter = (v) => v.toLocaleString('vi-VN'),
  height = 200,
  color = '#60A5FA',
  series1Name,
  series2Name,
  onHeaderAction,
  headerActionLabel,
  emptyMessage,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const hasRealData = data.length > 0 && data.some((d) => d.value !== 0 || (d.value2 || 0) !== 0);
  const hasSeries2 = data.some((d) => typeof d.value2 === 'number');
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.value, d.value2 || 0)));

  const w = 680;
  const h = height;
  const padL = 62;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const getX = (i: number) =>
    data.length <= 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const getY = (v: number) => padT + plotH - (Math.max(0, v) / maxVal) * plotH;

  const linePath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.value).toFixed(1)}`)
    .join(' ');
  const areaPath =
    data.length > 0
      ? `${linePath} L ${getX(data.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const line2Path = hasSeries2
    ? data
        .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.value2 || 0).toFixed(1)}`)
        .join(' ')
    : '';

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        {title && <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>}
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
          {series1Name && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: color }} />
              {series1Name}
            </span>
          )}
          {series2Name && hasSeries2 && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-[#F9A8B8]" />
              {series2Name}
            </span>
          )}
          {hoverIdx !== null && data[hoverIdx] && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100 tabular-nums">
              {data[hoverIdx].label}: {valueFormatter(data[hoverIdx].value)}
              {hasSeries2 && typeof data[hoverIdx].value2 === 'number'
                ? ` · ${valueFormatter(data[hoverIdx].value2 as number)}`
                : ''}
            </span>
          )}
          <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
        </div>
      </div>

      {!hasRealData ? (
        <EmptyChartPlaceholder
          message={emptyMessage}
          ctaLabel={headerActionLabel}
          onCta={onHeaderAction}
        />
      ) : (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[360px]" style={{ height }}>
            {ticks.map((t, idx) => {
              const y = padT + plotH * (1 - t);
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-100 dark:text-slate-800"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[9px] font-mono"
                  >
                    {valueFormatter(maxVal * t)}
                  </text>
                </g>
              );
            })}

            {yLabel && (
              <text
                x={11}
                y={padT + plotH / 2}
                transform={`rotate(-90 11 ${padT + plotH / 2})`}
                textAnchor="middle"
                className="fill-slate-400 text-[9px]"
              >
                {yLabel}
              </text>
            )}

            {data.length > 1 && <path d={areaPath} fill={color} fillOpacity={0.22} />}
            {data.length > 1 && <path d={linePath} fill="none" stroke={color} strokeWidth={2} />}
            {hasSeries2 && data.length > 1 && (
              <path d={line2Path} fill="none" stroke="#F9A8B8" strokeWidth={2} strokeDasharray="4 2" />
            )}

            {data.map((d, i) => {
              const x = getX(i);
              const y = getY(d.value);
              const showLabel =
                data.length <= 10 ||
                i === 0 ||
                i === data.length - 1 ||
                i % Math.ceil(data.length / 8) === 0;
              return (
                <g
                  key={i}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onClick={onHeaderAction}
                  className={onHeaderAction ? 'cursor-pointer' : undefined}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={hoverIdx === i ? 5 : 3}
                    fill={color}
                    className="transition-all"
                  />
                  {showLabel && (
                    <text x={x} y={h - 8} textAnchor="middle" className="fill-slate-400 text-[9px]">
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};

export interface BarDatum {
  label: string;
  value: number;
  value2?: number;
  value3?: number;
  lineValue?: number;
  onClick?: () => void;
}

export const OdooBarChart: React.FC<{
  title?: string;
  data: BarDatum[];
  seriesNames?: [string, string?, string?];
  lineName?: string;
  stacked?: boolean;
  valueFormatter?: (v: number) => string;
  height?: number;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
  emptyMessage?: string;
}> = ({
  title,
  data,
  seriesNames = ['Giá trị'],
  lineName,
  stacked = false,
  valueFormatter = (v) => v.toLocaleString('vi-VN'),
  height = 210,
  onHeaderAction,
  headerActionLabel,
  emptyMessage,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const hasRealData =
    data.length > 0 &&
    data.some((d) => d.value !== 0 || (d.value2 || 0) !== 0 || (d.value3 || 0) !== 0);
  const has2 = data.some((d) => typeof d.value2 === 'number');
  const has3 = data.some((d) => typeof d.value3 === 'number');
  const hasLine = data.some((d) => typeof d.lineValue === 'number');

  const maxPos = Math.max(
    1,
    ...data.map((d) => {
      if (stacked) {
        return Math.max(0, d.value) + Math.max(0, d.value2 || 0) + Math.max(0, d.value3 || 0);
      }
      return Math.max(d.value, d.value2 || 0, d.value3 || 0);
    })
  );
  const minNeg = Math.min(0, ...data.map((d) => Math.min(d.value, d.value2 || 0, d.value3 || 0)));
  const range = Math.max(1, maxPos - minNeg);
  const maxLine = hasLine ? Math.max(1, ...data.map((d) => d.lineValue || 0)) : 1;

  const w = 680;
  const h = height;
  const padL = 62;
  const padR = 20;
  const padT = 16;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const zeroY = padT + (maxPos / range) * plotH;

  const slotW = plotW / Math.max(1, data.length);
  const barW = Math.min(44, Math.max(8, slotW * (stacked || !has2 ? 0.56 : 0.34)));

  const linePath = hasLine
    ? data
        .map((d, i) => {
          const cx = padL + i * slotW + slotW / 2;
          const cy = padT + plotH - ((d.lineValue || 0) / maxLine) * plotH;
          return `${i === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
        })
        .join(' ')
    : '';

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        {title && <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>}
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-xs bg-[#00552B]" />
            {seriesNames[0]}
          </span>
          {has2 && seriesNames[1] && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-[#C6A667]" />
              {seriesNames[1]}
            </span>
          )}
          {has3 && seriesNames[2] && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-[#1E7E4D]" />
              {seriesNames[2]}
            </span>
          )}
          {hasLine && lineName && (
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3 bg-[#8C6D32]" />
              {lineName}
            </span>
          )}
          {hoverIdx !== null && data[hoverIdx] && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100 tabular-nums">
              {data[hoverIdx].label}: {valueFormatter(data[hoverIdx].value)}
              {has2 && typeof data[hoverIdx].value2 === 'number'
                ? ` / ${valueFormatter(data[hoverIdx].value2 as number)}`
                : ''}
            </span>
          )}
          <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
        </div>
      </div>

      {!hasRealData ? (
        <EmptyChartPlaceholder
          message={emptyMessage}
          ctaLabel={headerActionLabel}
          onCta={onHeaderAction}
        />
      ) : (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[360px]" style={{ height }}>
            {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
              const val = minNeg + range * t;
              const y = padT + plotH - t * plotH;
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-100 dark:text-slate-800"
                    strokeWidth={1}
                  />
                  <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
                    {valueFormatter(val)}
                  </text>
                </g>
              );
            })}

            <line
              x1={padL}
              y1={zeroY}
              x2={w - padR}
              y2={zeroY}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-700"
              strokeWidth={1}
            />

            {data.map((d, i) => {
              const cx = padL + i * slotW + slotW / 2;
              const h1 = (Math.abs(d.value) / range) * plotH;
              const y1 = d.value >= 0 ? zeroY - h1 : zeroY;
              const clickFn = d.onClick || onHeaderAction;

              if (stacked) {
                const v2 = d.value2 || 0;
                const h2 = (Math.abs(v2) / range) * plotH;
                const y2 = v2 >= 0 ? (d.value >= 0 ? y1 - h2 : zeroY - h2) : zeroY;
                const v3 = d.value3 || 0;
                const h3 = (Math.abs(v3) / range) * plotH;
                const y3 =
                  v3 >= 0
                    ? Math.min(y1, y2) - h3
                    : zeroY + (v2 < 0 ? h2 : 0) + (d.value < 0 ? h1 : 0);

                return (
                  <g
                    key={i}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    onClick={clickFn}
                    className={clickFn ? 'cursor-pointer' : undefined}
                  >
                    <rect x={cx - barW / 2} y={y1} width={barW} height={Math.max(1, h1)} fill="#00552B" rx={2} />
                    {has2 && h2 > 0 && (
                      <rect x={cx - barW / 2} y={y2} width={barW} height={Math.max(1, h2)} fill="#C6A667" rx={2} />
                    )}
                    {has3 && h3 > 0 && (
                      <rect x={cx - barW / 2} y={y3} width={barW} height={Math.max(1, h3)} fill="#1E7E4D" rx={2} />
                    )}
                    <text x={cx} y={h - 10} textAnchor="middle" className="fill-slate-500 text-[9px]">
                      {d.label.length > 10 ? `${d.label.slice(0, 9)}…` : d.label}
                    </text>
                  </g>
                );
              }

              const v2 = d.value2 || 0;
              const h2 = (Math.abs(v2) / range) * plotH;
              const y2 = v2 >= 0 ? zeroY - h2 : zeroY;

              return (
                <g
                  key={i}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onClick={clickFn}
                  className={clickFn ? 'cursor-pointer' : undefined}
                >
                  <rect
                    x={has2 ? cx - barW - 1 : cx - barW / 2}
                    y={y1}
                    width={barW}
                    height={Math.max(1, h1)}
                    fill="#00552B"
                    rx={2}
                  />
                  {has2 && (
                    <rect
                      x={cx + 1}
                      y={y2}
                      width={barW}
                      height={Math.max(1, h2)}
                      fill="#C6A667"
                      rx={2}
                    />
                  )}
                  <text x={cx} y={h - 10} textAnchor="middle" className="fill-slate-500 text-[9px]">
                    {d.label.length > 10 ? `${d.label.slice(0, 9)}…` : d.label}
                  </text>
                </g>
              );
            })}

            {hasLine && <path d={linePath} fill="none" stroke="#F472B6" strokeWidth={2} />}
          </svg>
        </div>
      )}
    </div>
  );
};

export interface DonutSlice {
  label: string;
  value: number;
  color?: string;
  onClick?: () => void;
}

export const OdooDonutChart: React.FC<{
  title?: string;
  slices: DonutSlice[];
  donut?: boolean;
  valueFormatter?: (v: number) => string;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
  emptyMessage?: string;
}> = ({
  title,
  slices,
  donut = true,
  valueFormatter = (v) => v.toLocaleString('vi-VN'),
  onHeaderAction,
  headerActionLabel,
  emptyMessage,
}) => {
  const clean = slices.filter((s) => s.value > 0);
  const total = clean.reduce((s, x) => s + x.value, 0);
  let accAngle = -Math.PI / 2;

  const r = 74;
  const cx = 92;
  const cy = 92;

  const paths = clean.map((s, idx) => {
    const pct = total > 0 ? s.value / total : 0;
    const angle = pct * Math.PI * 2;
    const start = accAngle;
    const end = accAngle + angle;
    accAngle = end;

    if (pct >= 0.999) {
      return {
        ...s,
        pct,
        color: s.color || ODOO_PALETTE[idx % ODOO_PALETTE.length],
        fullCircle: true,
        d: '',
      };
    }

    const x1 = cx + r * Math.cos(start);
    const y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(end);
    const y2 = cy + r * Math.sin(end);
    const largeArc = angle > Math.PI ? 1 : 0;
    const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;

    return {
      ...s,
      pct,
      color: s.color || ODOO_PALETTE[idx % ODOO_PALETTE.length],
      fullCircle: false,
      d,
    };
  });

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between gap-2">
        {title && <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>}
        <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
      </div>
      {clean.length === 0 ? (
        <EmptyChartPlaceholder
          message={emptyMessage}
          ctaLabel={headerActionLabel}
          onCta={onHeaderAction}
        />
      ) : (
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <svg viewBox="0 0 184 184" className="h-40 w-40 shrink-0">
            {paths.map((p, idx) =>
              p.fullCircle ? (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={p.color}
                  stroke="#fff"
                  strokeWidth={1.5}
                  onClick={p.onClick || onHeaderAction}
                  className={p.onClick || onHeaderAction ? 'cursor-pointer' : undefined}
                />
              ) : (
                <path
                  key={idx}
                  d={p.d}
                  fill={p.color}
                  stroke="#fff"
                  strokeWidth={1.5}
                  onClick={p.onClick || onHeaderAction}
                  className={p.onClick || onHeaderAction ? 'cursor-pointer hover:opacity-85 transition-opacity' : undefined}
                />
              )
            )}
            {donut && <circle cx={cx} cy={cy} r={28} className="fill-white dark:fill-slate-900" />}
          </svg>
          <div className="flex-1 space-y-1.5 text-xs min-w-0 w-full">
            {paths.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={p.onClick || onHeaderAction}
                className="flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-left hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800/50"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ backgroundColor: p.color }} />
                  <span className="truncate text-slate-700 dark:text-slate-300">{p.label}</span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                  {valueFormatter(p.value)} ({Math.round(p.pct * 100)}%)
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const OdooTreemap: React.FC<{
  title?: string;
  items: Array<{ label: string; value: number; formatted: string; onClick?: () => void }>;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
}> = ({ title, items, onHeaderAction, headerActionLabel }) => {
  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
  const total = sorted.reduce((s, i) => s + Math.max(0, i.value), 0) || 1;
  const primary = sorted[0];
  const rest = sorted.slice(1);

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between gap-2">
        {title && <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>}
        <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
      </div>
      {sorted.length === 0 ? (
        <EmptyChartPlaceholder ctaLabel={headerActionLabel} onCta={onHeaderAction} />
      ) : (
        <div className="grid h-48 grid-cols-12 gap-1 overflow-hidden rounded-md">
          {primary && (
            <button
              type="button"
              onClick={primary.onClick || onHeaderAction}
              className={`${rest.length > 0 ? 'col-span-7' : 'col-span-12'} flex flex-col justify-end p-2.5 text-left text-slate-900 hover:brightness-95 transition-all cursor-pointer`}
              style={{ backgroundColor: '#9ED2FA' }}
            >
              <div className="text-xs font-bold leading-tight truncate">{primary.label}</div>
              <div className="font-mono text-[11px] font-semibold tabular-nums">
                {primary.formatted} ({Math.round((primary.value / total) * 100)}%)
              </div>
            </button>
          )}
          {rest.length > 0 && (
            <div className="col-span-5 grid gap-1" style={{ gridTemplateRows: `repeat(${Math.min(3, rest.length)}, minmax(0, 1fr))` }}>
              {rest.slice(0, 3).map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick || onHeaderAction}
                  className="flex flex-col justify-end p-2 text-left text-slate-900 overflow-hidden hover:brightness-95 transition-all cursor-pointer"
                  style={{
                    backgroundColor: idx === 0 ? '#A5C8F7' : idx === 1 ? '#8EE0CE' : '#FCA5B8',
                  }}
                >
                  <div className="text-[11px] font-bold leading-tight truncate">{item.label}</div>
                  <div className="font-mono text-[10px] font-semibold tabular-nums truncate">
                    {item.formatted}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const OdooFunnelChart: React.FC<{
  title?: string;
  stages: Array<{ label: string; value: number; formatted: string; onClick?: () => void }>;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
}> = ({ title, stages, onHeaderAction, headerActionLabel }) => {
  const hasAny = stages.some((s) => s.value > 0);
  const maxVal = Math.max(1, ...stages.map((s) => s.value));
  const colors = ['#74B9F5', '#8EC7F7', '#A9D6FA', '#7BD8C2', '#6EE7B7'];
  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between gap-2">
        {title && <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>}
        <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
      </div>
      {!hasAny ? (
        <EmptyChartPlaceholder ctaLabel={headerActionLabel} onCta={onHeaderAction} />
      ) : (
        <div className="space-y-2">
          {stages.map((st, idx) => {
            const pct = Math.max(26, Math.round((st.value / maxVal) * 100));
            return (
              <div key={st.label} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={st.onClick || onHeaderAction}
                  className="flex items-center justify-between rounded px-3 py-1.5 text-xs font-semibold text-slate-900 hover:brightness-95 transition-all cursor-pointer"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: colors[idx % colors.length],
                  }}
                >
                  <span className="truncate">{st.label}</span>
                  <span className="font-mono text-[11px] font-bold tabular-nums ml-2 shrink-0">
                    {st.formatted}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const OdooBenchmarkGauge: React.FC<{
  title: string;
  valueText: string;
  pct: number;
  status: 'good' | 'warn' | 'bad';
  formula: string;
  benchmarkNote: string;
  onClick?: () => void;
}> = ({ title, valueText, pct, status, formula, benchmarkNote, onClick }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const strokeColor = status === 'good' ? '#34D399' : status === 'warn' ? '#FBBF24' : '#F87171';
  const arcLength = Math.PI * 56;
  const dashOffset = arcLength * (1 - clamped / 100);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-between rounded-lg border border-slate-200/90 bg-white p-3.5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900 ${
        onClick ? 'cursor-pointer hover:border-sky-400 transition-colors' : ''
      }`}
    >
      <div className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</div>
      <div className="relative mt-2 h-24 w-36">
        <svg viewBox="0 0 140 82" className="h-full w-full">
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke="currentColor"
            className="text-slate-100 dark:text-slate-800"
            strokeWidth={14}
            strokeLinecap="round"
          />
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke={strokeColor}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
          {valueText}
        </div>
      </div>
      <div className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">{formula}</div>
      <div className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">{benchmarkNote}</div>
    </button>
  );
};

export const OdooPyramidChart: React.FC<{
  title?: string;
  rows: Array<{ label: string; leftVal: number; rightVal: number }>;
  leftLabel?: string;
  rightLabel?: string;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
}> = ({ title, rows, leftLabel = 'Nam', rightLabel = 'Nữ', onHeaderAction, headerActionLabel }) => {
  const hasAny = rows.some((r) => r.leftVal > 0 || r.rightVal > 0);
  const maxV = Math.max(1, ...rows.flatMap((r) => [r.leftVal, r.rightVal]));
  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {title && <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>}
        <div className="flex items-center gap-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-xs bg-[#00552B]" />
            {leftLabel}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-xs bg-[#C6A667]" />
            {rightLabel}
          </span>
          <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
        </div>
      </div>
      {!hasAny ? (
        <EmptyChartPlaceholder ctaLabel={headerActionLabel} onCta={onHeaderAction} />
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-11 items-center gap-2 text-[11px]">
              <div className="col-span-4 flex items-center justify-end gap-1.5">
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">{r.leftVal}</span>
                <div className="flex h-4 w-full justify-end overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-[#00552B]"
                    style={{ width: `${Math.round((r.leftVal / maxV) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="col-span-3 text-center text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                {r.label}
              </div>
              <div className="col-span-4 flex items-center gap-1.5">
                <div className="flex h-4 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-[#C6A667]"
                    style={{ width: `${Math.round((r.rightVal / maxV) * 100)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">{r.rightVal}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export interface RankingRow {
  name: string;
  docCode?: string;
  col2?: string;
  col3: string;
  barValue: number;
  onClick?: () => void;
}

export const OdooRankingTable: React.FC<{
  title: string;
  headers: [string, string?, string?];
  rows: RankingRow[];
  onHeaderAction?: () => void;
  headerActionLabel?: string;
  emptyMessage?: string;
}> = ({ title, headers, rows, onHeaderAction, headerActionLabel, emptyMessage }) => {
  const maxBar = Math.max(1, ...rows.map((r) => Math.abs(r.barValue)));
  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>
        <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
      </div>
      {rows.length === 0 ? (
        <EmptyChartPlaceholder
          message={emptyMessage || 'Chưa có bản ghi thực tế nào trong kỳ.'}
          ctaLabel={headerActionLabel}
          onCta={onHeaderAction}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-slate-200 text-[10px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <tr>
                <th className="pb-1.5">{headers[0]}</th>
                {headers[1] && <th className="pb-1.5 text-right">{headers[1]}</th>}
                {headers[2] && <th className="pb-1.5 text-right">{headers[2]}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80 dark:divide-slate-800/80">
              {rows.map((row, idx) => {
                const barPct = Math.max(6, Math.min(100, Math.round((Math.abs(row.barValue) / maxBar) * 100)));
                const clickable = Boolean(row.onClick);
                return (
                  <tr
                    key={idx}
                    onClick={row.onClick}
                    title={clickable ? 'Bấm để mở chi tiết chứng từ / phân hệ liên quan' : undefined}
                    className={`${
                      clickable
                        ? 'cursor-pointer hover:bg-sky-50/70 dark:hover:bg-sky-950/30 group'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-1.5 pr-2">
                      <div className="relative flex items-center justify-between gap-1.5 overflow-hidden rounded-xs px-1.5 py-0.5">
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 bg-sky-100/80 dark:bg-sky-900/35"
                          style={{ width: `${barPct}%` }}
                        />
                        <span className="relative z-10 flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100 min-w-0">
                          {row.docCode && (
                            <span className="shrink-0 rounded bg-white/90 px-1 py-0.2 font-mono text-[9px] font-bold text-sky-700 border border-sky-200/80 dark:bg-slate-900 dark:border-sky-800 dark:text-sky-300">
                              {row.docCode}
                            </span>
                          )}
                          <span className="truncate group-hover:text-sky-700 dark:group-hover:text-sky-300">
                            {row.name}
                          </span>
                        </span>
                        {clickable && (
                          <ArrowUpRight className="relative z-10 h-3 w-3 shrink-0 text-slate-300 group-hover:text-sky-600 dark:text-slate-600 dark:group-hover:text-sky-400" />
                        )}
                      </div>
                    </td>
                    {headers[1] && (
                      <td className="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {row.col2 || '—'}
                      </td>
                    )}
                    {headers[2] && (
                      <td className="py-1.5 pl-2 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {row.col3}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const OdooFinancialSummaryCard: React.FC<{
  title: string;
  currentColLabel: string;
  priorColLabel: string;
  rows: Array<{ label: string; current: string; prior: string; bold?: boolean; onClick?: () => void }>;
  onHeaderAction?: () => void;
  headerActionLabel?: string;
}> = ({ title, currentColLabel, priorColLabel, rows, onHeaderAction, headerActionLabel }) => (
  <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
    <div className="mb-2 flex items-center justify-between gap-2">
      <h4 className="text-xs font-bold text-sky-700 dark:text-sky-400">{title}</h4>
      <CardLinkAction label={headerActionLabel} onClick={onHeaderAction} />
    </div>
    <table className="w-full text-[11px]">
      <thead className="border-b border-slate-200 text-[10px] font-semibold text-slate-500 dark:border-slate-800">
        <tr>
          <th className="pb-1.5 text-left">Chỉ tiêu</th>
          <th className="pb-1.5 text-right">{currentColLabel}</th>
          <th className="pb-1.5 text-right">{priorColLabel}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {rows.map((r) => (
          <tr
            key={r.label}
            onClick={r.onClick || onHeaderAction}
            className={`${r.bold ? 'font-bold bg-slate-50/70 dark:bg-slate-800/40' : ''} ${
              r.onClick || onHeaderAction ? 'cursor-pointer hover:bg-sky-50/50 dark:hover:bg-sky-950/25' : ''
            }`}
          >
            <td className="py-1.5 text-slate-700 dark:text-slate-200">{r.label}</td>
            <td className="py-1.5 text-right font-mono tabular-nums text-slate-900 dark:text-white">
              {r.current}
            </td>
            <td className="py-1.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {r.prior}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
