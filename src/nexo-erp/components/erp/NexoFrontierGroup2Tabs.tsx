import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertOctagon,
  Banknote,
  Check,
  CheckCircle2,
  Landmark,
  Leaf,
  Lock,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  WifiOff,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FrontierTraceabilityPassport } from '../../types/nexoFrontier';
import type { FrontierTabActionProps } from './NexoFrontierGroup1Tabs';

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

export const FrontierTraceabilityEsgTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const [selectedPassport, setSelectedPassport] = useState<FrontierTraceabilityPassport | null>(
    state.traceabilityPassports[0] || null
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [productName, setProductName] = useState('');
  const [customerDestination, setCustomerDestination] = useState('');

  useEffect(() => {
    const active = selectedPassport || state.traceabilityPassports[0];
    if (!active) return;
    QRCode.toDataURL(active.qrPayloadUrl, { width: 180, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [selectedPassport, state.traceabilityPassports]);

  const totalCo2 = state.esgEntries.reduce((s, e) => s + e.co2Kg, 0);
  const totalOffset = state.esgEntries.reduce((s, e) => s + e.offsetKg, 0);
  const netCo2 = Math.max(0, totalCo2 - totalOffset);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Traceability QR Passport */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                05A · End-to-End Lot Genealogy &amp; QR Passport
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Truy xuất Nguồn gốc 1 Chạm (Nguyên liệu → Sản xuất → Kho → Khách hàng)
              </h3>
            </div>
            <QrCode className="w-5 h-5 text-emerald-500 shrink-0" />
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!productName.trim()) return;
              const ok = await onApiCall(
                '/api/nexo-frontier/traceability/passports',
                {
                  productName: productName.trim(),
                  customerDestination: customerDestination.trim() || 'Đối tác Phân phối Xuất khẩu',
                },
                'POST',
                'Đã phát hành Hộ chiếu Truy xuất QR chuẩn EU CBAM / ISO 22000.'
              );
              if (ok) {
                setProductName('');
                setCustomerDestination('');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="Tên lô hàng xuất xưởng / xuất khẩu..."
              className="sm:col-span-5 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <input
              type="text"
              value={customerDestination}
              onChange={(e) => setCustomerDestination(e.target.value)}
              placeholder="Khách hàng / Thị trường đích..."
              className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <button
              type="submit"
              disabled={busyKey === '/api/nexo-frontier/traceability/passports' || !productName.trim()}
              className="sm:col-span-3 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              Cấp QR Passport
            </button>
          </form>

          <div className="space-y-2.5">
            {state.traceabilityPassports.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPassport(p)}
                className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  (selectedPassport?.id || state.traceabilityPassports[0]?.id) === p.id
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {p.passportCode} · {p.batchCode}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {p.co2KgPerUnit} kg CO₂/đv · {p.totalUnits.toLocaleString('vi-VN')} đv
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">{p.productName}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                  {p.rawMaterialLot} → {p.productionMoCode} → {p.warehouseBin} → {p.customerDestination}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Live QR Passport Preview Card */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-900 bg-[#060B14] text-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-emerald-400">
              NEXO DIGITAL PRODUCT PASSPORT
            </span>
            <Leaf className="w-4 h-4 text-emerald-400" />
          </div>
          {(selectedPassport || state.traceabilityPassports[0]) && (() => {
            const p = selectedPassport || state.traceabilityPassports[0];
            return (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-28 h-28 rounded-xl bg-white p-1.5 shrink-0 flex items-center justify-center">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt={p.passportCode} className="w-full h-full object-contain" />
                    ) : (
                      <QrCode className="w-12 h-12 text-slate-900" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="font-mono text-xs text-emerald-300">{p.passportCode}</div>
                    <div className="text-sm font-bold leading-snug">{p.productName}</div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {p.certifications.map((c) => (
                        <span
                          key={c}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs border-t border-slate-800 pt-3">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Lô nguyên liệu:</span>
                    <span className="font-mono text-right">{p.rawMaterialLot}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Nhà cung cấp:</span>
                    <span className="text-right">{p.supplierName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Lệnh sản xuất:</span>
                    <span className="font-mono text-right">{p.productionMoCode}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Vị trí kho:</span>
                    <span className="font-mono text-right">{p.warehouseBin}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Đích giao nhận:</span>
                    <span className="text-right font-semibold text-sky-300">{p.customerDestination}</span>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ESG Carbon Ledger */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              05B · ESG &amp; Carbon Footprint Ledger (Scope 1–2–3)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Sổ cái Phát thải Carbon sẵn sàng Báo cáo Xuất khẩu EU CBAM
            </h3>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span>Tổng phát thải: <strong>{totalCo2.toLocaleString('vi-VN')} kg</strong></span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Bù trừ: <strong>-{totalOffset.toLocaleString('vi-VN')} kg</strong>
            </span>
            <span className="text-indigo-600 dark:text-indigo-400">
              Net CO₂: <strong>{netCo2.toLocaleString('vi-VN')} kg</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={state.esgEntries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b825" />
                <XAxis dataKey="scope" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="co2Kg" name="Phát thải (kg CO₂)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="offsetKg" name="Tín chỉ bù trừ (kg)" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="lg:col-span-7 space-y-2.5">
            {state.esgEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-950/50"
              >
                <div>
                  <div className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {entry.scope} · {entry.referenceDoc}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{entry.source}</div>
                  <div className="text-xs text-slate-500 font-mono">
                    Phát thải {entry.co2Kg.toLocaleString('vi-VN')} kg · Đã bù trừ {entry.offsetKg.toLocaleString('vi-VN')} kg
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyKey === '/api/nexo-frontier/esg/offsets' || entry.offsetKg >= entry.co2Kg}
                  onClick={() =>
                    onApiCall(
                      '/api/nexo-frontier/esg/offsets',
                      { entryId: entry.id, offsetKg: 300 },
                      'POST',
                      `Đã ghi nhận +300 kg tín chỉ Carbon bù trừ cho ${entry.scope}.`
                    )
                  }
                  className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                >
                  +300kg Carbon Offset
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const FrontierSmartBankTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const capturedSavings = state.earlyPayOpportunities
    .filter((e) => e.status === 'captured')
    .reduce((s, e) => s + e.savingsVnd, 0);
  const availableSavings = state.earlyPayOpportunities
    .filter((e) => e.status === 'available')
    .reduce((s, e) => s + e.savingsVnd, 0);

  return (
    <div className="space-y-6">
      {/* Smart Bank Auto-Reconciliation */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              06A · Smart Bank &amp; VietQR Auto-Reconciliation
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Đối soát Sao kê Ngân hàng Thông minh — Khớp cả đơn gộp &amp; lệch phí chuyển khoản
            </h3>
          </div>
          <Landmark className="w-5 h-5 text-indigo-500 shrink-0" />
        </div>

        <div className="space-y-3">
          {state.bankReconciliations.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/60 dark:bg-slate-950/50"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{item.bankRef}</span>
                  <span className="text-slate-500">{item.bankName}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-semibold">
                    {item.matchType === 'exact_vietqr'
                      ? 'Khớp chuẩn VietQR'
                      : item.matchType === 'multi_invoice_bundle'
                      ? 'Khớp gộp nhiều hóa đơn'
                      : 'Khớp tự động lệch phí NH'}
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    Tin cậy {item.matchConfidencePct}%
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{item.counterparty}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                  Tiền về: <strong className="text-slate-900 dark:text-white">{fmtVnd(item.amountVnd)}</strong> · Khớp{' '}
                  {item.matchedInvoices.join(' + ')} ({fmtVnd(item.invoiceTotalVnd)})
                  {item.bankFeeDiffVnd > 0 ? ` · Phí NH tự hạch toán TK 642: ${fmtVnd(item.bankFeeDiffVnd)}` : ''}
                </div>
              </div>

              {item.status === 'reconciled' ? (
                <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Đã gạch nợ &amp; Hạch toán</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === `/api/nexo-frontier/bank/reconcile/${item.id}`}
                  onClick={() =>
                    onApiCall(
                      `/api/nexo-frontier/bank/reconcile/${item.id}`,
                      undefined,
                      'POST',
                      `Đã khớp lệnh ${item.bankRef} và gạch nợ hóa đơn ${item.matchedInvoices.join(', ')}.`
                    )
                  }
                  className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Xác nhận Gạch nợ
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Dynamic Early-Payment Discount */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              06B · Dynamic Early-Payment Discounting
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Biến dòng tiền nhàn rỗi thành Lợi nhuận — Chiết khấu thanh toán sớm NCC
            </h3>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span>Cơ hội đang mở: <strong className="text-emerald-600">{fmtVnd(availableSavings)}</strong></span>
            <span>Đã thu về: <strong className="text-indigo-600">{fmtVnd(capturedSavings)}</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {state.earlyPayOpportunities.map((op) => (
            <div
              key={op.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-slate-500">{op.invoiceCode}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
                    APR {op.annualizedAprPct}%/năm
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{op.vendorName}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Trả sớm {op.daysEarly} ngày (hạn gốc {op.dueDate}) để hưởng chiết khấu{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">{op.discountPct}%</strong>.
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Tiết kiệm ngay</span>
                  <span className="font-mono text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{fmtVnd(op.savingsVnd)}
                  </span>
                </div>
              </div>

              {op.status === 'captured' ? (
                <div className="h-9 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Đã chốt Lệnh Chi Sớm</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === `/api/nexo-frontier/bank/early-pay/${op.id}`}
                  onClick={() =>
                    onApiCall(
                      `/api/nexo-frontier/bank/early-pay/${op.id}`,
                      undefined,
                      'POST',
                      `Đã chốt thanh toán sớm cho ${op.vendorName}, tiết kiệm ${fmtVnd(op.savingsVnd)}.`
                    )
                  }
                  className="h-9 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Banknote className="w-4 h-4" />
                  <span>Trả sớm &amp; Ăn chiết khấu</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const FrontierFraudMobileTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const pendingCards = state.mobileApprovals.filter((c) => c.status === 'pending');
  const activeCard = pendingCards[0] || null;
  const queuedOffline = state.offlineQueue.filter((q) => q.status === 'queued_offline').length;

  return (
    <div className="space-y-6">
      {/* Real-Time Fraud & Anomaly Shield */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              07A · Enterprise Audit Vault &amp; Real-Time Fraud Shield
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Lá chắn Chống Gian lận Thời gian thực &amp; Nhật ký Bất biến (SHA-256)
            </h3>
          </div>
          <ShieldAlert className="w-5 h-5 text-rose-500" />
        </div>

        <div className="space-y-3">
          {state.fraudAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-xl border p-4 space-y-3 ${
                alert.severity === 'critical'
                  ? 'border-rose-300 bg-rose-50/50 dark:border-rose-900/70 dark:bg-rose-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{alert.code}</span>
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold uppercase text-[10px]">
                      {alert.severity}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Tác nhân: <strong className="font-mono">{alert.actor}</strong> ({alert.branch})
                    </span>
                    <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                      Rủi ro {fmtVnd(alert.amountAtRiskVnd)}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{alert.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{alert.evidenceSummary}</p>
                  <div className="text-[10px] font-mono text-slate-500">Audit Vault Hash: {alert.auditHash}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {alert.status === 'open' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyKey === `/api/nexo-frontier/fraud/${alert.id}/action`}
                        onClick={() =>
                          onApiCall(
                            `/api/nexo-frontier/fraud/${alert.id}/action`,
                            { action: 'freeze' },
                            'POST',
                            `Đã ĐÓNG BĂNG lệnh & khóa quyền tạm thời cho cảnh báo ${alert.code}.`
                          )
                        }
                        className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Đóng băng &amp; Chặn chi</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `/api/nexo-frontier/fraud/${alert.id}/action`}
                        onClick={() =>
                          onApiCall(
                            `/api/nexo-frontier/fraud/${alert.id}/action`,
                            { action: 'clear' },
                            'POST',
                            `Đã xác minh hợp lệ cho cảnh báo ${alert.code}.`
                          )
                        }
                        className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Xác minh Hợp lệ
                      </button>
                    </>
                  ) : (
                    <span
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                        alert.status === 'frozen_blocked'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {alert.status === 'frozen_blocked' ? (
                        <>
                          <AlertOctagon className="w-3.5 h-3.5" />
                          <span>Đã Đóng băng</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Đã Xác minh</span>
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Executive Swipe-to-Approve & Offline Field Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                07B · Executive Swipe-to-Approve
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Hộp thư Duyệt nhanh 1 Tay cho Lãnh đạo ({pendingCards.length} chờ)
              </h3>
            </div>
            <Smartphone className="w-5 h-5 text-indigo-500" />
          </div>

          {activeCard ? (
            <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-900 bg-[#060B14] text-white p-5 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="px-2.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold">
                  {activeCard.docType} · {activeCard.docCode}
                </span>
                <span className={activeCard.riskTag === 'attention' ? 'text-amber-400' : 'text-emerald-400'}>
                  SLA còn {activeCard.slaMinutesLeft} phút
                </span>
              </div>
              <div>
                <div className="text-2xl font-extrabold font-mono tabular-nums">{fmtVnd(activeCard.amountVnd)}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {activeCard.requester} · {activeCard.branch}
                </div>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{activeCard.summary}</p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={busyKey === `/api/nexo-frontier/mobile-approvals/${activeCard.id}/decide`}
                  onClick={() =>
                    onApiCall(
                      `/api/nexo-frontier/mobile-approvals/${activeCard.id}/decide`,
                      { decision: 'rejected' },
                      'POST',
                      `Đã từ chối chứng từ ${activeCard.docCode}.`
                    )
                  }
                  className="h-11 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Vuốt Trái · Từ chối</span>
                </button>
                <button
                  type="button"
                  disabled={busyKey === `/api/nexo-frontier/mobile-approvals/${activeCard.id}/decide`}
                  onClick={() =>
                    onApiCall(
                      `/api/nexo-frontier/mobile-approvals/${activeCard.id}/decide`,
                      { decision: 'approved' },
                      'POST',
                      `Đã duyệt nhanh chứng từ ${activeCard.docCode}.`
                    )
                  }
                  className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Vuốt Phải · Phê duyệt</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-6 text-center space-y-1">
              <Sparkles className="w-6 h-6 text-emerald-500 mx-auto" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Inbox Zero — Toàn bộ tờ trình đã được xử lý!
              </div>
            </div>
          )}
        </div>

        {/* Offline-First Field Sync Queue */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                07C · Offline-First Field PWA Sync
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Hàng đợi Quét mã &amp; Giao nhận GPS ngoại tuyến ({queuedOffline} chờ đồng bộ)
              </h3>
            </div>
            <button
              type="button"
              disabled={queuedOffline === 0 || busyKey === '/api/nexo-frontier/offline-queue/sync'}
              onClick={() =>
                onApiCall(
                  '/api/nexo-frontier/offline-queue/sync',
                  undefined,
                  'POST',
                  'Đã đồng bộ toàn bộ bản ghi ngoại tuyến từ PDA kho & App tài xế về máy chủ NEXO.'
                )
              }
              className="h-9 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Đồng bộ Ngay</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {state.offlineQueue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-950/50"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <WifiOff className="w-3.5 h-3.5 text-slate-400" />
                    <span>{item.deviceLabel}</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">{item.referenceCode}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {item.operator} · GPS {item.gpsCoords}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                    item.status === 'synced'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {item.status === 'synced' ? 'Đã đồng bộ Cloud' : 'Đang lưu Offline'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
