import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Info,
  Package,
  RefreshCw,
  Rocket,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useI18n } from '../../i18n/I18nContext';

interface ReadinessCheckItem {
  id: string;
  category: string;
  critical: boolean;
  status: 'pass' | 'warn' | 'info';
  labelVi: string;
  labelEn: string;
  detailVi: string;
  detailEn: string;
}

interface ReadinessPayload {
  ok: boolean;
  env: string;
  scorePct: number;
  uptimeSec: number;
  metrics: {
    activeProducts: number;
    outOfStockProducts: number;
    missingImageProducts: number;
    totalOrders: number;
    totalUsers: number;
    activePromos: number;
    dbSizeMb: number;
    snapshotUpdatedAt: string | null;
  };
  checks: ReadinessCheckItem[];
  checkedAt: string;
}

interface AdminProductionReadinessPanelProps {
  onNavigate?: (section: 'products' | 'settings') => void;
}

function formatUptime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 60) return `${Math.max(0, Math.round(sec))}s`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  }
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

export const AdminProductionReadinessPanel: React.FC<AdminProductionReadinessPanelProps> = ({
  onNavigate,
}) => {
  const { apiFetch } = useStore();
  const { lang, t } = useI18n();
  const [data, setData] = useState<ReadinessPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [healthLatencyMs, setHealthLatencyMs] = useState<number | null>(null);
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const runPreflight = useCallback(
    async (withHealthPing = false) => {
      setLoading(true);
      setErrorMsg('');
      try {
        const started = performance.now();
        const [readinessRes, healthRes] = await Promise.all([
          apiFetch('/api/admin/production-readiness'),
          withHealthPing ? fetch('/api/health', { cache: 'no-store' }) : Promise.resolve(null),
        ]);
        if (healthRes) {
          setHealthLatencyMs(Math.max(1, Math.round(performance.now() - started)));
          setHealthOk(healthRes.ok);
        }
        if (!readinessRes.ok) {
          setErrorMsg(t('Không thể tải báo cáo kiểm tra Production.', 'Unable to load production readiness report.'));
          return;
        }
        const json = (await readinessRes.json()) as ReadinessPayload;
        setData(json);
      } catch {
        setErrorMsg(t('Mất kết nối tạm thời tới máy chủ kiểm tra.', 'Temporary connection issue during preflight check.'));
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, t]
  );

  useEffect(() => {
    runPreflight(false);
  }, [runPreflight]);

  const warnCount = (data?.checks || []).filter((c) => c.status === 'warn').length;
  const passCount = (data?.checks || []).filter((c) => c.status === 'pass').length;
  const totalCount = data?.checks?.length || 0;
  const score = data?.scorePct ?? 0;

  const scoreTone =
    score >= 85
      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60'
      : score >= 65
        ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60'
        : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60';

  return (
    <section className="rounded-xl border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] shadow-xs overflow-hidden">
      <div className="px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center shrink-0">
            <Rocket className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                {t('Kiểm tra Sẵn sàng Go-Live Production', 'Production Go-Live Preflight')}
              </h2>
              {data && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${scoreTone}`}>
                  <ShieldCheck className="w-3 h-3" />
                  {score}%
                </span>
              )}
              {data && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {data.env}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {data
                ? t(
                    `${passCount}/${totalCount} hạng mục đạt chuẩn · ${warnCount} lưu ý · DB ${data.metrics.dbSizeMb} MB · Uptime ${formatUptime(data.uptimeSec)}`,
                    `${passCount}/${totalCount} checks passed · ${warnCount} notices · DB ${data.metrics.dbSizeMb} MB · Uptime ${formatUptime(data.uptimeSec)}`
                  )
                : errorMsg || t('Đang quét cấu hình bảo mật, dữ liệu & vận hành...', 'Scanning security, database & operations readiness...')}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {healthOk !== null && healthLatencyMs !== null && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border ${
                healthOk
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/50'
              }`}
            >
              <Activity className="w-3 h-3" />
              {healthOk ? `OK · ${healthLatencyMs}ms` : 'ERR'}
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => runPreflight(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#101A16] hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t('Kiểm tra lại', 'Re-check')}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>{expanded ? t('Thu gọn', 'Hide') : t('Chi tiết', 'Details')}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && data && (
        <div className="border-t border-slate-200 dark:border-[#2C4238] px-4 py-4 sm:px-5 space-y-4 bg-slate-50/60 dark:bg-[#101A16]/60">
          {/* Key Infrastructure Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Sản phẩm đang bán', 'Active Products')}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {data.metrics.activeProducts}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Tổng đơn & thành viên', 'Orders & Members')}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {data.metrics.totalOrders} / {data.metrics.totalUsers}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Database className="w-3 h-3" /> SQLite DB
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {data.metrics.dbSizeMb} MB
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Khuyến mãi đang chạy', 'Active Promos')}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {data.metrics.activePromos}
              </p>
            </div>
          </div>

          {/* Checklist Items */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.checks.map((check) => {
              const isPass = check.status === 'pass';
              const isWarn = check.status === 'warn';
              const Icon = isPass ? CheckCircle2 : isWarn ? AlertTriangle : Info;
              const toneClass = isPass
                ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-[#16221D]'
                : isWarn
                  ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20'
                  : 'border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D]';
              const iconClass = isPass
                ? 'text-emerald-600 dark:text-emerald-400'
                : isWarn
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-sky-600 dark:text-sky-400';

              return (
                <div key={check.id} className={`rounded-lg border p-3 flex items-start gap-2.5 ${toneClass}`}>
                  <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconClass}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {lang === 'vi' ? check.labelVi : check.labelEn}
                      </p>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                          isPass
                            ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                            : isWarn
                              ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                              : 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {isPass
                          ? t('Đạt', 'Pass')
                          : isWarn
                            ? t('Lưu ý', 'Warn')
                            : t('Tùy chọn', 'Optional')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {lang === 'vi' ? check.detailVi : check.detailEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Remediation Actions */}
          {onNavigate && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-[#2C4238]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  'Chỉ hiển thị trạng thái cấu hình (không lộ giá trị khóa bí mật).',
                  'Displays readiness status only — secret values are never exposed.'
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {(data.metrics.outOfStockProducts > 0 || data.metrics.missingImageProducts > 0) && (
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5" />
                    {t('Kiểm tra danh mục sản phẩm', 'Audit Products')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  {t('Mở Cloud Vault & Cài đặt', 'Open Cloud Vault & Settings')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
