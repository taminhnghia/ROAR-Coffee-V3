import React, { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, FlaskConical, WifiOff, HelpCircle } from 'lucide-react';

interface OperatingModeData {
  mode: 'preview' | 'demo' | 'operating';
  deploymentPlatform?: 'node_express' | 'vercel';
  labelVi: string;
  descriptionVi: string;
  serverlessEphemeralWarning: boolean;
  storageVerifiedWritable?: boolean;
  commercialTransactionsAllowed?: boolean;
  backendReachable?: boolean;
}

type BadgeState =
  | { kind: 'loading' }
  | { kind: 'connected'; data: OperatingModeData }
  | { kind: 'offline' }
  | { kind: 'unknown' };

/**
 * Non-intrusive operating mode indicator for Admin CMS & ERP Workspaces.
 * Honestly distinguishes Preview, Demo, Operating, Offline, and Unknown
 * (e.g. when hosted as a static SPA rewrite without Express /api/* backend).
 */
export const OperatingModeBadge: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [state, setState] = useState<BadgeState>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    fetch('/api/system/operating-mode', {
      credentials: 'same-origin',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) {
          if (active) setState({ kind: 'offline' });
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          // e.g. Vercel SPA rewrite returning index.html instead of Express API
          if (active) setState({ kind: 'unknown' });
          return;
        }
        const data = (await res.json()) as Partial<OperatingModeData>;
        if (!active) return;
        if (data?.mode === 'preview' || data?.mode === 'demo' || data?.mode === 'operating') {
          setState({ kind: 'connected', data: data as OperatingModeData });
        } else {
          setState({ kind: 'unknown' });
        }
      })
      .catch(() => {
        if (active) setState({ kind: 'offline' });
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  if (state.kind === 'loading') return null;

  if (state.kind === 'offline') {
    return (
      <span
        title="Không kết nối được backend Express (/api/system/operating-mode). Các thao tác ghi dữ liệu có thể không khả dụng."
        aria-label="Offline - Mất kết nối backend"
        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-rose-800 ${className}`}
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Offline</span>
      </span>
    );
  }

  if (state.kind === 'unknown') {
    return (
      <span
        title="Chưa xác định được chế độ vận hành (phản hồi API không phải JSON hợp lệ — có thể đang chạy bản static preview)."
        aria-label="Unknown - Chưa xác định chế độ vận hành"
        className={`inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-700 ${className}`}
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unknown</span>
      </span>
    );
  }

  const info = state.data;
  const isOperating = info.mode === 'operating';
  const isDemo = info.mode === 'demo';
  const toneClasses = isOperating
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : isDemo
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-sky-50 text-sky-800 border-sky-200';

  const Icon = isOperating ? ShieldCheck : isDemo ? FlaskConical : ShieldAlert;

  const displayLabel = isOperating
    ? 'Operating'
    : isDemo
      ? 'Demo Mode'
      : info.deploymentPlatform === 'vercel'
        ? 'Vercel Preview'
        : 'Preview Mode';

  return (
    <span
      title={info.descriptionVi}
      aria-label={info.labelVi}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${toneClasses} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
};
