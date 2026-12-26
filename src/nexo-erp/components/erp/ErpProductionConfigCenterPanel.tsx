import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { ProductionServiceStatus, ProductionStatusReport } from '../../../lib/productionGates';

const STATUS_BADGE: Record<ProductionServiceStatus, { label: string; cls: string }> = {
  verified: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' },
  configured: { label: 'Configured', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200' },
  missing_configuration: { label: 'Missing Config', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200' },
  failed: { label: 'Failed', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' },
  disabled: { label: 'Disabled', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

interface WizardStepDef {
  step: number;
  title: string;
  dashboardLabel: string;
  dashboardUrl: string;
  envNames: string[];
  copyValues: Array<{ label: string; value: string }>;
  ownerActionVi: string;
  checkKeys: string[];
}

const WIZARD_STEPS: readonly WizardStepDef[] = [
  {
    step: 1,
    title: 'Supabase PostgreSQL & Storage',
    dashboardLabel: 'Supabase Dashboard',
    dashboardUrl: 'https://supabase.com/dashboard',
    envNames: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DB_URL', 'SUPABASE_STORAGE_BUCKET'],
    copyValues: [
      { label: 'Storage Bucket (private)', value: 'roar-production' },
      { label: 'Primary DB Mode', value: 'postgresql' },
    ],
    ownerActionVi: 'Tạo project Supabase, chạy lần lượt migration 001, 002 & 003 trong SQL Editor, tạo private bucket roar-production và dán SUPABASE_DB_URL vào Vercel Env.',
    checkKeys: ['pg_connected', 'pg_schema_migrated', 'db_tx_verified', 'storage_verified'],
  },
  {
    step: 2,
    title: 'Firebase Auth (RS256 & UID)',
    dashboardLabel: 'Firebase Console',
    dashboardUrl: 'https://console.firebase.google.com',
    envNames: ['VITE_FIREBASE_PROJECT_ID', 'ROAR_FIREBASE_ADMIN_EMAILS', 'ROAR_AUTH_VERIFIED'],
    copyValues: [
      { label: 'Authorized Domain', value: 'roarcoffee.vn' },
      { label: 'Admin Email List', value: 'roarcoffee.vn@gmail.com' },
    ],
    ownerActionVi: 'Giữ nguyên Firebase Auth hiện có, kiểm tra Authorized Domain roarcoffee.vn và xác minh token RS256 + liên kết UID.',
    checkKeys: ['env_configured'],
  },
  {
    step: 3,
    title: 'payOS Payment Gateway',
    dashboardLabel: 'payOS Dashboard',
    dashboardUrl: 'https://my.payos.vn',
    envNames: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYOS_RETURN_URL', 'PAYOS_CANCEL_URL'],
    copyValues: [
      { label: 'Webhook URL', value: 'https://roarcoffee.vn/api/payment/webhook' },
      { label: 'Return URL', value: 'https://roarcoffee.vn/order-lookup' },
    ],
    ownerActionVi: 'Tạo kênh thanh toán payOS, dán 3 khóa server-side vào Vercel (không có tiền tố VITE_) và đăng ký webhook URL ở trên.',
    checkKeys: ['payment_connected', 'payment_webhook_verified', 'payment_reconciliation_verified'],
  },
  {
    step: 4,
    title: 'Resend Outbound & Inbound Email',
    dashboardLabel: 'Resend Dashboard',
    dashboardUrl: 'https://resend.com',
    envNames: ['RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET', 'EMAIL_FROM', 'EMAIL_REPLY_TO', 'CRON_SECRET'],
    copyValues: [
      { label: 'Inbound Webhook URL', value: 'https://roarcoffee.vn/api/email/webhook' },
      { label: 'Outbox Drain URL', value: 'https://roarcoffee.vn/api/email/drain' },
      { label: 'Suggested From', value: 'ROAR COFFEE <orders@mail.roarcoffee.vn>' },
    ],
    ownerActionVi: 'Tạo API key Resend, cấu hình webhook nhận svix raw-body và tạo CRON_SECRET (>= 16 ký tự ngẫu nhiên).',
    checkKeys: ['email_sending_verified', 'email_receiving_verified'],
  },
  {
    step: 5,
    title: 'DNS (SPF, DKIM, DMARC & MX phụ)',
    dashboardLabel: 'DNS Provider',
    dashboardUrl: 'https://roarcoffee.vn',
    envNames: ['EMAIL_SENDING_DOMAIN', 'EMAIL_INBOUND_DOMAIN', 'ROAR_EMAIL_DNS_VERIFIED'],
    copyValues: [
      { label: 'Sending Subdomain', value: 'mail.roarcoffee.vn' },
      { label: 'Receiving Subdomain', value: 'inbox.roarcoffee.vn' },
    ],
    ownerActionVi: 'Thêm bản ghi SPF/DKIM/DMARC cho mail.roarcoffee.vn và MX cho inbox.roarcoffee.vn — KHÔNG thay đổi MX tên miền gốc roarcoffee.vn.',
    checkKeys: ['email_domain_verified'],
  },
  {
    step: 6,
    title: 'Vercel Environment Variables',
    dashboardLabel: 'Vercel Project Settings',
    dashboardUrl: 'https://vercel.com/dashboard',
    envNames: ['AUTH_SECRET', 'PGSSL_REJECT_UNAUTHORIZED', 'ROAR_PRIMARY_DB', 'VERCEL'],
    copyValues: [
      { label: 'Production Domain', value: 'https://roarcoffee.vn' },
      { label: 'Cron Schedule (Hobby)', value: '0 2 * * *' },
    ],
    ownerActionVi: 'Thiết lập toàn bộ biến Production trên Vercel, redeploy và xác nhận build sạch không lộ bí mật xuống client.',
    checkKeys: ['vercel_deployment_verified'],
  },
  {
    step: 7,
    title: 'Security & Advisory Review',
    dashboardLabel: 'GitHub Security Advisories',
    dashboardUrl: 'https://github.com/taminhnghia/ROAR-Coffee-V3/security',
    envNames: ['AUTH_SECRET', 'ROAR_SECURITY_AUDIT_VERIFIED'],
    copyValues: [
      { label: 'Security Report File', value: 'ROAR_PRODUCTION_SECURITY_REPORT.md' },
    ],
    ownerActionVi: 'Rà soát báo cáo 13 advisory (1 Critical Windows-only, 7 High transitive), ký duyệt giảm thiểu rủi ro trước khi đặt ROAR_SECURITY_AUDIT_VERIFIED=true.',
    checkKeys: ['security_verified'],
  },
  {
    step: 8,
    title: 'Backup & Restore Drill',
    dashboardLabel: 'Supabase Backups',
    dashboardUrl: 'https://supabase.com/dashboard',
    envNames: ['ROAR_BACKUP_RESTORE_VERIFIED'],
    copyValues: [
      { label: 'Backup CLI', value: 'npm run pg:backup' },
      { label: 'Reconcile CLI', value: 'npm run pg:reconcile' },
    ],
    ownerActionVi: 'Thực hiện diễn tập sao lưu & khôi phục dữ liệu trên staging, đối chiếu số lượng bản ghi và tổng tiền trước khi xác nhận.',
    checkKeys: ['backup_verified'],
  },
  {
    step: 9,
    title: 'End-to-End Business Acceptance (UAT)',
    dashboardLabel: 'ROAR Live UAT Guide',
    dashboardUrl: 'https://roarcoffee.vn/order-lookup',
    envNames: ['ROAR_PRICING_VERIFIED', 'ROAR_REFUND_CONTROLS_VERIFIED', 'ROAR_E2E_VERIFIED'],
    copyValues: [
      { label: 'UAT Checklist', value: 'ROAR_PRODUCTION_LIVE_UAT.md' },
      { label: 'Test Suite Command', value: 'npm test' },
    ],
    ownerActionVi: 'Chạy quy trình mua hàng thử nghiệm kiểm soát (có hoàn đối soát), xác minh đơn hàng, tồn kho, sổ cái và email EM004/EM006 khớp nhau.',
    checkKeys: ['payment_reconciliation_verified'],
  },
  {
    step: 10,
    title: 'Commercial Activation Sign-Off',
    dashboardLabel: 'ROAR Go-Live Runbook',
    dashboardUrl: 'https://roarcoffee.vn',
    envNames: ['COMMERCIAL_TRANSACTIONS_ENABLED', 'PAYMENT_ENABLED', 'EMAIL_ENABLED', 'EMAIL_INBOUND_ENABLED', 'ROAR_OWNER_PRODUCTION_APPROVED'],
    copyValues: [
      { label: 'Owner Sign-Off Flag', value: 'ROAR_OWNER_PRODUCTION_APPROVED=true' },
    ],
    ownerActionVi: 'Chỉ sau khi 9 bước trước đều Verified và có chữ ký nghiệm thu của chủ dự án mới bật 4 cờ kích hoạt thương mại.',
    checkKeys: ['owner_approval'],
  },
];

export const ErpProductionConfigCenterPanel: React.FC = () => {
  const [report, setReport] = useState<ProductionStatusReport | null>(null);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [probing, setProbing] = useState(false);
  const [msg, setMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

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

  const copyText = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 1500);
  };

  const checksByKey = useMemo(() => {
    const map = new Map<string, ProductionStatusReport['verificationChecks'][number]>();
    for (const c of report?.verificationChecks || []) map.set(c.key, c);
    return map;
  }, [report]);

  const currentStepDef = WIZARD_STEPS.find((s) => s.step === activeStep) ?? WIZARD_STEPS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#003D25] dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Wizard Cấu hình Production 10 Bước · 15 Trạng thái Xác minh & 14 Cổng Thương mại
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Không lưu bí mật trên trình duyệt và không bao giờ trả khóa API đầy đủ. Chỉ sao chép tên biến và giá trị công khai không nhạy cảm.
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
            Kiểm tra SQL & Storage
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

      {/* 10-Step Guided Setup Wizard */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {WIZARD_STEPS.map((st) => {
            const stepVerified = st.checkKeys.length > 0 && st.checkKeys.every((k) => checksByKey.get(k)?.verified);
            return (
              <button
                key={st.step}
                type="button"
                onClick={() => setActiveStep(st.step)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                  activeStep === st.step
                    ? 'bg-[#003D25] text-white'
                    : stepVerified
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span className="font-mono font-bold">{st.step}</span>
                <span className="hidden sm:inline">{st.title.split(' ')[0]}</span>
                {stepVerified && <CheckCircle2 className="h-3 w-3" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                Bước {currentStepDef.step} / 10
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{currentStepDef.title}</h4>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{currentStepDef.ownerActionVi}</p>
            </div>
            <a
              href={currentStepDef.dashboardUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ExternalLink className="h-3.5 w-3.5" /> {currentStepDef.dashboardLabel}
            </a>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5 rounded border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="font-semibold text-slate-800 dark:text-slate-200">Tên biến môi trường bắt buộc (copyable):</div>
              <div className="flex flex-wrap gap-1.5">
                {currentStepDef.envNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => copyText(`env-${name}`, name)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="h-2.5 w-2.5 text-slate-400" />
                    {copiedKey === `env-${name}` ? 'Đã sao chép!' : name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 rounded border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="font-semibold text-slate-800 dark:text-slate-200">Giá trị công khai không nhạy cảm:</div>
              <div className="space-y-1.5">
                {currentStepDef.copyValues.map((cv) => (
                  <div key={cv.label} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500">{cv.label}</span>
                    <button
                      type="button"
                      onClick={() => copyText(`val-${cv.label}`, cv.value)}
                      className="inline-flex max-w-[260px] items-center gap-1 truncate rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] hover:bg-slate-200 dark:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                      <span className="truncate">{copiedKey === `val-${cv.label}` ? 'Đã sao chép!' : cv.value}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {report && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500 dark:border-slate-800">
              <span>Lần kiểm tra gần nhất: {new Date(report.generatedAt).toLocaleString('vi-VN')}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={activeStep <= 1}
                  onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
                  className="rounded border border-slate-200 bg-white px-2.5 py-1 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                >
                  ← Bước trước
                </button>
                <button
                  type="button"
                  disabled={activeStep >= 10}
                  onClick={() => setActiveStep((s) => Math.min(10, s + 1))}
                  className="rounded bg-[#003D25] px-2.5 py-1 font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  Bước tiếp →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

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
                    <th className="py-2 font-semibold">Bằng chứng / Hành động tiếp theo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.verificationChecks.map((chk) => (
                    <tr key={chk.key}>
                      <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{chk.labelVi}</td>
                      <td className="py-2 pr-3">
                        {chk.configured ? <span className="font-semibold text-sky-700 dark:text-sky-300">Yes</span> : <span className="text-slate-400">No</span>}
                      </td>
                      <td className="py-2 pr-3">
                        {chk.verified ? <span className="font-semibold text-emerald-700 dark:text-emerald-300">Yes</span> : <span className="text-amber-700 dark:text-amber-400">No</span>}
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
