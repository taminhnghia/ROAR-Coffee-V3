import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import type { ProductionStatusReport, ProductionServiceStatus } from '../../../lib/productionGates';

const STATUS_BADGE: Record<ProductionServiceStatus, { label: string; cls: string }> = {
  verified: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' },
  configured: { label: 'Configured', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200' },
  missing_configuration: { label: 'Missing Configuration', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200' },
  failed: { label: 'Failed', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' },
  disabled: { label: 'Disabled', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

export const ErpProductionConfigCenterPanel: React.FC = () => {
  const [report, setReport] = useState<ProductionStatusReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [probing, setProbing] = useState(false);
  const [msg, setMsg] = useState('');

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/production/status', { credentials: 'include' });
      const json = (await res.json()) as ProductionStatusReport & { ok?: boolean };
      if (res.ok && json.ok && json.services) {
        setReport(json);
      } else {
        setMsg('Cần đăng nhập quản trị để xem chi tiết cấu hình máy chủ (không hiển thị bí mật ra công khai).');
      }
    } catch {
      setMsg('Không thể kết nối /api/production/status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleProbe = async () => {
    setProbing(true);
    setMsg('');
    try {
      const res = await fetch('/api/production/probe', { method: 'POST', credentials: 'include' });
      const json = (await res.json()) as { ok?: boolean; status?: ProductionStatusReport; error?: string };
      if (res.ok && json.ok && json.status) {
        setReport(json.status);
        setMsg('Đã chạy probe SQL/Transaction/Storage an toàn (không kích hoạt giao dịch thật và không lộ khóa bí mật).');
      } else {
        setMsg(json.error || 'Không thể chạy kiểm tra kết nối.');
      }
    } catch {
      setMsg('Lỗi mạng khi chạy connectivity probe.');
    } finally {
      setProbing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#003D25] dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Trung tâm Cấu hình Production · 15 Trạng thái Xác minh Độc lập & 14 Cổng Thương mại
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Tách bạch rõ <strong>Configured</strong> (đã có biến môi trường) và <strong>Verified</strong> (đã xác minh vận hành thực tế). Không bao giờ trả secret đầy đủ ra trình duyệt.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleProbe()}
            disabled={probing}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
            Kiểm tra kết nối (SQL & Storage)
          </button>
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {msg}
        </div>
      )}

      {report && (
        <>
          <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs ${
            report.productionActivationLocked
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
              : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
          }`}>
            <div className="flex items-center gap-2 font-semibold">
              <Lock className="h-4 w-4" />
              {report.productionActivationLocked
                ? `Giao dịch thương mại ĐANG KHÓA AN TOÀN (${report.requiredGatePassedCount}/${report.requiredGateTotalCount} cổng bắt buộc đạt)`
                : 'Đã mở khóa giao dịch thương mại trên roarcoffee.vn'}
            </div>
            <div className="text-[11px]">
              Flags: COMMERCIAL={String(report.featureFlags.COMMERCIAL_TRANSACTIONS_ENABLED)} · PAYMENT={String(report.featureFlags.PAYMENT_ENABLED)} · EMAIL={String(report.featureFlags.EMAIL_ENABLED)} · INBOUND={String(report.featureFlags.EMAIL_INBOUND_ENABLED)}
            </div>
          </div>

          {Array.isArray(report.verificationChecks) && report.verificationChecks.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-3 text-xs font-bold text-slate-900 dark:text-white">
                Ma trận 15 Trạng thái Xác minh Độc lập (Configured ≠ Verified)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3 font-semibold">Hạng mục kiểm tra</th>
                      <th className="py-2 pr-3 font-semibold">Configured</th>
                      <th className="py-2 pr-3 font-semibold">Verified</th>
                      <th className="py-2 pr-3 font-semibold">Trạng thái</th>
                      <th className="py-2 font-semibold">Bằng chứng / Bước tiếp theo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.verificationChecks.map((chk) => (
                      <tr key={chk.key}>
                        <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{chk.labelVi}</td>
                        <td className="py-2 pr-3">
                          {chk.configured ? (
                            <span className="font-semibold text-sky-700 dark:text-sky-300">Yes</span>
                          ) : (
                            <span className="text-slate-400">No</span>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          {chk.verified ? (
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300">Yes</span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400">No</span>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[chk.status].cls}`}>
                            {STATUS_BADGE[chk.status].label}
                          </span>
                        </td>
                        <td className="py-2 text-[11px] text-slate-500">{chk.evidenceNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {report.services.map((svc) => {
              const badge = STATUS_BADGE[svc.status];
              return (
                <div key={svc.key} className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-white">{svc.labelVi}</div>
                    <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>{badge.label}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">{svc.summaryVi}</p>
                  {svc.envVars.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                      {svc.envVars.map((ev) => (
                        <div key={ev.name} className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="truncate text-slate-700 dark:text-slate-300">{ev.name}</span>
                          <span className={ev.configured ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-400'}>
                            {ev.maskedHint}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
              Bảng kiểm 14 Cổng Kích Hoạt Thương Mại ({report.passedGateCount}/{report.totalGateCount})
            </h4>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {report.gates.map((g) => (
                <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex items-center gap-2">
                    {g.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : g.requiredForRealPayment ? (
                      <XCircle className="h-4 w-4 shrink-0 text-amber-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div>
                      <div className="font-semibold">
                        {g.order}. {g.titleVi}
                        {g.requiredForRealPayment && <span className="ml-1.5 text-[10px] text-rose-600">(Bắt buộc)</span>}
                      </div>
                      <div className="text-[11px] text-slate-500">{g.evidenceNote}</div>
                    </div>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[g.status].cls}`}>
                    {STATUS_BADGE[g.status].label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
