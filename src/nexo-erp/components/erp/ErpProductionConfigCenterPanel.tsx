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
import type {
  EditorialReadinessState,
  ProductionServiceStatus,
  ProductionStatusReport,
} from '../../../lib/productionGates';

const STATUS_BADGE: Record<ProductionServiceStatus, { label: string; cls: string }> = {
  verified: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' },
  configured: { label: 'Verification Pending', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200' },
  missing_configuration: { label: 'Not Configured', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200' },
  failed: { label: 'Failed', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' },
  disabled: { label: 'Disabled', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

const EDITORIAL_STATE_BADGE: Record<EditorialReadinessState, { cls: string }> = {
  VERIFIED: { cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' },
  CONFIGURED: { cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200' },
  'NOT CONFIGURED': { cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200' },
  'NOT VERIFIED': { cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
  BLOCKED: { cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' },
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
    title: 'Database & Migration',
    dashboardLabel: 'Supabase SQL Editor',
    dashboardUrl: 'https://supabase.com/dashboard',
    envNames: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DB_URL', 'ROAR_PRIMARY_DB', 'PGSSL_REJECT_UNAUTHORIZED'],
    copyValues: [
      { label: 'Migration Order', value: '001 -> 002 -> 003 -> 004' },
      { label: 'Primary DB Mode', value: 'postgresql' },
    ],
    ownerActionVi: 'Kiểm tra và tái sử dụng project Supabase PostgreSQL hiện hữu trước khi đề xuất tạo mới. Chạy lần lượt migration 001, 002, 003 (CSDL lõi) và 004_roar_market_bulletin.sql (Editorial, khóa bảng gốc + public view roar_editorial_articles_public), rồi cấu hình SUPABASE_DB_URL và ROAR_PRIMARY_DB=postgresql trên Vercel.',
    checkKeys: ['pg_connected', 'pg_schema_migrated', 'db_tx_verified'],
  },
  {
    step: 2,
    title: 'Storage (Private)',
    dashboardLabel: 'Supabase Storage',
    dashboardUrl: 'https://supabase.com/dashboard',
    envNames: ['SUPABASE_STORAGE_BUCKET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
    copyValues: [
      { label: 'Storage Bucket (private)', value: 'roar-production' },
      { label: 'Editorial Media Prefix', value: 'editorial/' },
    ],
    ownerActionVi: 'Tạo bucket roar-production và giữ chế độ PRIVATE (tuyệt đối không bật Public) để lưu tệp đính kèm email inbound, tài liệu nội bộ và ảnh bìa biên tập dưới tiền tố editorial/.',
    checkKeys: ['storage_verified'],
  },
  {
    step: 3,
    title: 'Firebase Authentication',
    dashboardLabel: 'Firebase Console',
    dashboardUrl: 'https://console.firebase.google.com',
    envNames: ['VITE_FIREBASE_PROJECT_ID', 'ROAR_FIREBASE_ADMIN_EMAILS', 'ROAR_EDITORIAL_EDITORS', 'ROAR_EDITORIAL_PUBLISHERS', 'ROAR_AUTH_VERIFIED'],
    copyValues: [
      { label: 'Authorized Domain', value: 'roarcoffee.vn' },
      { label: 'Admin Email List', value: 'roarcoffee.vn@gmail.com' },
    ],
    ownerActionVi: 'Giữ nguyên Firebase Auth hiện có, kiểm tra Authorized Domain roarcoffee.vn, xác minh token RS256 + liên kết Firebase UID và cấu hình riêng danh sách biên tập/xuất bản (ROAR_EDITORIAL_EDITORS, ROAR_EDITORIAL_PUBLISHERS) nếu cần.',
    checkKeys: ['env_configured'],
  },
  {
    step: 4,
    title: 'payOS Payment Gateway',
    dashboardLabel: 'payOS Dashboard',
    dashboardUrl: 'https://my.payos.vn',
    envNames: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYOS_RETURN_URL', 'PAYOS_CANCEL_URL'],
    copyValues: [
      { label: 'Webhook URL', value: 'https://roarcoffee.vn/api/payment/webhook' },
      { label: 'Reconcile URL (Admin)', value: 'https://roarcoffee.vn/api/payment/reconcile' },
      { label: 'Return URL', value: 'https://roarcoffee.vn/order-lookup' },
    ],
    ownerActionVi: 'Tạo kênh thanh toán payOS, dán 3 khóa server-side vào Vercel (không có tiền tố VITE_), đăng ký webhook và kiểm tra đối soát provider_unknown.',
    checkKeys: ['payment_connected', 'payment_webhook_verified', 'payment_reconciliation_verified'],
  },
  {
    step: 5,
    title: 'Resend Email OS',
    dashboardLabel: 'Resend Dashboard',
    dashboardUrl: 'https://resend.com',
    envNames: ['RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET', 'EMAIL_FROM', 'EMAIL_REPLY_TO', 'ROAR_ADMIN_DEPARTMENTS_JSON'],
    copyValues: [
      { label: 'Inbound Webhook URL', value: 'https://roarcoffee.vn/api/email/webhook' },
      { label: 'Reply URL (Admin)', value: 'https://roarcoffee.vn/api/email/reply' },
      { label: 'Suggested From', value: 'ROAR COFFEE <orders@mail.roarcoffee.vn>' },
    ],
    ownerActionVi: 'Tạo API key Resend, cấu hình webhook nhận svix raw-body, phân quyền 11 hộp thư phòng ban và xác minh gửi/nhận/reply/EM004/EM006.',
    checkKeys: ['email_sending_verified', 'email_receiving_verified'],
  },
  {
    step: 6,
    title: 'DNS Configuration',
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
    step: 7,
    title: 'Cron & Scheduling',
    dashboardLabel: 'GitHub Actions',
    dashboardUrl: 'https://github.com/taminhnghia/ROAR-Coffee-V3/actions',
    envNames: ['CRON_SECRET', 'ROAR_EMAIL_CRON_ENABLED'],
    copyValues: [
      { label: 'Drain Endpoint', value: 'https://roarcoffee.vn/api/email/drain' },
      { label: 'Vercel Hobby Cron', value: '0 2 * * * (1/day fallback)' },
      { label: 'Free External Cron', value: '.github/workflows/roar-email-drain.yml' },
    ],
    ownerActionVi: 'Tạo CRON_SECRET (>= 16 ký tự) trên Vercel và GitHub Secret ROAR_CRON_SECRET, sau đó bật biến ROAR_EMAIL_CRON_ENABLED=true để chạy retry mỗi 15 phút miễn phí.',
    checkKeys: ['vercel_deployment_verified'],
  },
  {
    step: 8,
    title: 'Backup & Restoration',
    dashboardLabel: 'Supabase Backups',
    dashboardUrl: 'https://supabase.com/dashboard',
    envNames: ['ROAR_BACKUP_RESTORE_VERIFIED'],
    copyValues: [
      { label: 'Backup CLI', value: 'npm run pg:backup' },
      { label: 'Reconcile CLI', value: 'npm run pg:reconcile' },
      { label: 'PG Integration CLI', value: 'npm run pg:integration' },
    ],
    ownerActionVi: 'Thực hiện diễn tập sao lưu & khôi phục dữ liệu trên staging, đối chiếu số lượng bản ghi và tổng tiền trước khi đặt ROAR_BACKUP_RESTORE_VERIFIED=true.',
    checkKeys: ['backup_verified'],
  },
  {
    step: 9,
    title: 'Security & Advisories',
    dashboardLabel: 'GitHub Security',
    dashboardUrl: 'https://github.com/taminhnghia/ROAR-Coffee-V3/security',
    envNames: ['AUTH_SECRET', 'ROAR_SECURITY_AUDIT_VERIFIED'],
    copyValues: [
      { label: 'Secret Scanner CLI', value: 'npm run security:scan' },
      { label: 'Security Report', value: 'ROAR_RC8_SECURITY_REPORT.md' },
    ],
    ownerActionVi: 'Rà soát ROAR_RC8_SECURITY_REPORT.md (0 Critical, 7 advisory còn lại đã giảm thiểu), xử lý lịch sử Git công khai nếu cần và ký duyệt trước khi bật cờ xác minh.',
    checkKeys: ['security_verified'],
  },
  {
    step: 10,
    title: 'Live UAT',
    dashboardLabel: 'ROAR Live UAT Guide',
    dashboardUrl: 'https://roarcoffee.vn/order-lookup',
    envNames: ['ROAR_PRICING_VERIFIED', 'ROAR_REFUND_CONTROLS_VERIFIED', 'ROAR_E2E_VERIFIED'],
    copyValues: [
      { label: 'UAT Checklist', value: 'ROAR_PRODUCTION_LIVE_UAT.md' },
      { label: 'Test Suite Command', value: 'npm test' },
    ],
    ownerActionVi: 'Chạy mua hàng kiểm soát trên staging/production (có đối soát & hoàn tiền thử nghiệm), xác nhận đơn hàng, tồn kho, sổ cái và email EM004/EM006 khớp hoàn toàn.',
    checkKeys: ['payment_reconciliation_verified'],
  },
  {
    step: 11,
    title: 'Owner Approval',
    dashboardLabel: 'ROAR Release Freeze',
    dashboardUrl: 'https://roarcoffee.vn',
    envNames: ['ROAR_OWNER_PRODUCTION_APPROVED'],
    copyValues: [
      { label: 'RC8 Acceptance Report', value: 'ROAR_RC8_ACCEPTANCE_REPORT.md' },
      { label: 'Blocker Register', value: 'ROAR_RC8_BLOCKER_REGISTER.md' },
      { label: 'One-Time Setup Guide', value: 'ROAR_ONE_TIME_PRODUCTION_SETUP.md' },
    ],
    ownerActionVi: 'Chủ dự án kiểm tra toàn bộ 10 bước trước đã ở trạng thái Verified và ký phê duyệt ROAR_OWNER_PRODUCTION_APPROVED=true.',
    checkKeys: ['owner_approval'],
  },
  {
    step: 12,
    title: 'Commercial Activation',
    dashboardLabel: 'Vercel Project Settings',
    dashboardUrl: 'https://vercel.com/dashboard',
    envNames: ['COMMERCIAL_TRANSACTIONS_ENABLED', 'PAYMENT_ENABLED', 'EMAIL_ENABLED', 'EMAIL_INBOUND_ENABLED'],
    copyValues: [
      { label: 'Activation Guard', value: 'Only after steps 1–11 Verified' },
    ],
    ownerActionVi: 'Chỉ sau khi 11 bước trước hoàn tất Verified mới chủ động bật 4 cờ kích hoạt thương mại trên Vercel. Nếu cần tạm dừng, đặt PAYMENT_ENABLED=false (webhook recovery vẫn hoạt động).',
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
            Wizard Cấu hình Production 12 Bước · 15 Trạng thái Xác minh & 14 Cổng Thương mại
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

      {/* 12-Step Guided Setup Wizard */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {WIZARD_STEPS.map((st) => {
            const stepVerified =
              st.step === 12
                ? Boolean(report && !report.productionActivationLocked && st.checkKeys.every((k) => checksByKey.get(k)?.verified))
                : st.checkKeys.length > 0 && st.checkKeys.every((k) => checksByKey.get(k)?.verified);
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
                Bước {currentStepDef.step} / 12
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
                  disabled={activeStep >= 12}
                  onClick={() => setActiveStep((s) => Math.min(12, s + 1))}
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

          {report.editorialReadiness && report.editorialReadiness.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Sẵn sàng Editorial &amp; Bản tin Thị trường (Migration 004 · Tách biệt cổng thương mại)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Hiển thị trạng thái cấu hình/xác minh thực tế — tuyệt đối không lộ khóa bí mật. Không tự động mở khóa giao dịch thương mại.
                  </p>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {report.editorialReadiness.filter((e) => e.state === 'VERIFIED').length}/{report.editorialReadiness.length} VERIFIED
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3 font-semibold">Hạng mục Editorial</th>
                      <th className="py-2 pr-3 font-semibold">Trạng thái</th>
                      <th className="py-2 pr-3 font-semibold">Biến môi trường</th>
                      <th className="py-2 font-semibold">Ghi chú xác minh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.editorialReadiness.map((item) => (
                      <tr key={item.key}>
                        <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{item.labelVi}</td>
                        <td className="py-2 pr-3">
                          <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${EDITORIAL_STATE_BADGE[item.state].cls}`}>
                            {item.state}
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-mono text-[10px] text-slate-500">
                          {item.envNames.join(', ')}
                        </td>
                        <td className="py-2 text-[11px] text-slate-500">{item.detailVi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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
