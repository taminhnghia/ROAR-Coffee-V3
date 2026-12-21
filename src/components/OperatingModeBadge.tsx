import React, { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, FlaskConical } from 'lucide-react';

interface OperatingModeData {
  mode: 'preview' | 'demo' | 'operating';
  labelVi: string;
  descriptionVi: string;
  serverlessEphemeralWarning: boolean;
}

/**
 * Lightweight, non-intrusive indicator for Admin CMS & ERP Workspaces
 * so operators always distinguish Preview Mode, Demo Mode, and Operating Mode.
 */
export const OperatingModeBadge: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [info, setInfo] = useState<OperatingModeData | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/system/operating-mode', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.mode) setInfo(data as OperatingModeData);
      })
      .catch(() => {
        // silent fallback if offline/static preview
      });
    return () => {
      active = false;
    };
  }, []);

  if (!info) return null;

  const isOperating = info.mode === 'operating';
  const isDemo = info.mode === 'demo';
  const toneClasses = isOperating
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : isDemo
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-sky-50 text-sky-800 border-sky-200';

  const Icon = isOperating ? ShieldCheck : isDemo ? FlaskConical : ShieldAlert;

  return (
    <span
      title={info.descriptionVi}
      aria-label={info.labelVi}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${toneClasses} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{isOperating ? 'Operating' : isDemo ? 'Demo Mode' : 'Preview Mode'}</span>
    </span>
  );
};
