import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Flame,
  GitBranch,
  Layers,
  Loader2,
  PackageCheck,
  RefreshCw,
  ScanLine,
  Send,
  Sliders,
  Sparkles,
  TrendingUp,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FrontierWarehouseBin, NexoFrontierState } from '../../types/nexoFrontier';

export interface FrontierTabActionProps {
  state: NexoFrontierState;
  busyKey: string | null;
  onApiCall: (
    url: string,
    body?: Record<string, unknown>,
    method?: 'POST' | 'PATCH' | 'DELETE',
    successMessage?: string
  ) => Promise<boolean>;
}

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;
const fmtBillion = (n: number) => `${(n / 1_000_000_000).toFixed(2)} tỷ`;

const COPILOT_PRESETS = [
  'Tạo PO bổ sung các SKU dưới tồn an toàn kho HCM từ NCC có OTIF > 95%',
  'Phân tích 5 SKU trượt biên lợi nhuận và đề xuất điều chỉnh giá bán chuỗi',
  'Đề xuất lệnh điều chuyển tồn kho dư thừa từ HCM ra Hà Nội để tránh đứt hàng',
  'Cảnh báo dòng tiền 30 ngày tới và đề xuất siết công nợ quá hạn',
];

export const FrontierCopilotOcrTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const [prompt, setPrompt] = useState('');
  const [rawInvoiceText, setRawInvoiceText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedBase64, setUploadedBase64] = useState('');
  const [uploadedMime, setUploadedMime] = useState('image/jpeg');

  const handleRunCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const ok = await onApiCall(
      '/api/nexo-frontier/copilot/run',
      { prompt: prompt.trim() },
      'POST',
      'NEXO AI Copilot đã lập bản nháp hành động — sẵn sàng duyệt 1 chạm.'
    );
    if (ok) setPrompt('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setUploadedMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setUploadedBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleRunOcr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedBase64 && !rawInvoiceText.trim()) return;
    const ok = await onApiCall(
      '/api/nexo-frontier/ocr/scan',
      {
        fileName: uploadedFileName || 'hoa-don-nhap-tay.txt',
        imageBase64: uploadedBase64 || undefined,
        mimeType: uploadedMime,
        rawText: rawInvoiceText.trim() || undefined,
      },
      'POST',
      'AI OCR đã bóc tách hóa đơn & gợi ý định khoản chuẩn TT200.'
    );
    if (ok) {
      setUploadedBase64('');
      setUploadedFileName('');
      setRawInvoiceText('');
    }
  };

  const isCopilotBusy = busyKey === '/api/nexo-frontier/copilot/run';
  const isOcrBusy = busyKey === '/api/nexo-frontier/ocr/scan';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* AI Action Copilot */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                01 · Autonomous Action Copilot (Human-in-the-Loop)
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Ra lệnh ERP bằng Tiếng Việt — Lập bản nháp &amp; Duyệt 1 chạm
              </h3>
            </div>
            <Sparkles className="w-5 h-5 text-indigo-500 shrink-0" />
          </div>

          <form onSubmit={handleRunCopilot} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="VD: Tạo PO bổ sung toàn bộ SKU dưới tồn an toàn kho HCM từ NCC có OTIF > 95%..."
                className="flex-1 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={isCopilotBusy || !prompt.trim()}
                className="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                {isCopilotBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Chạy AI Copilot</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COPILOT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPrompt(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer text-left"
                >
                  {preset}
                </button>
              ))}
            </div>
          </form>

          <div className="space-y-3 pt-1">
            {state.copilotDrafts.map((draft) => (
              <div
                key={draft.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        {draft.actionType.replace('_', ' ')}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">Độ tin cậy {draft.confidencePct}%</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        Tác động {fmtVnd(draft.estimatedImpactVnd)}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1">{draft.title}</h4>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                      draft.status === 'approved_executed'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : draft.status === 'dismissed'
                        ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                    }`}
                  >
                    {draft.status === 'approved_executed'
                      ? 'Đã duyệt & Thực thi'
                      : draft.status === 'dismissed'
                      ? 'Đã bỏ qua'
                      : 'Chờ duyệt 1 chạm'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{draft.summary}</p>

                <div className="overflow-x-auto rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                        <th className="py-1.5 px-2.5 font-semibold">Mã</th>
                        <th className="py-1.5 px-2.5 font-semibold">Hạng mục</th>
                        <th className="py-1.5 px-2.5 font-semibold">Chi tiết</th>
                        <th className="py-1.5 px-2.5 font-semibold text-right">Giá trị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {draft.lineItems.map((line, i) => (
                        <tr key={`${draft.id}_${i}`}>
                          <td className="py-1.5 px-2.5 font-mono text-slate-600 dark:text-slate-300">{line.code}</td>
                          <td className="py-1.5 px-2.5 font-medium text-slate-900 dark:text-white">{line.label}</td>
                          <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-400">{line.qty}</td>
                          <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-200">
                            {fmtVnd(line.valueVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {draft.status === 'draft_waiting_approval' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyKey === `/api/nexo-frontier/copilot/drafts/${draft.id}/action`}
                      onClick={() =>
                        onApiCall(
                          `/api/nexo-frontier/copilot/drafts/${draft.id}/action`,
                          { action: 'approve' },
                          'POST',
                          `Đã duyệt & đẩy chứng từ "${draft.title}" vào quy trình vận hành.`
                        )
                      }
                      className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Duyệt &amp; Tạo Chứng Từ</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `/api/nexo-frontier/copilot/drafts/${draft.id}/action`}
                      onClick={() =>
                        onApiCall(
                          `/api/nexo-frontier/copilot/drafts/${draft.id}/action`,
                          { action: 'dismiss' },
                          'POST',
                          'Đã bỏ qua bản nháp.'
                        )
                      }
                      className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Bỏ qua</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* AI Document Vision OCR */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                AI Vision Document OCR
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Quét Hóa đơn VAT &amp; Định khoản TT200 tự động
              </h3>
            </div>
            <ScanLine className="w-5 h-5 text-emerald-500 shrink-0" />
          </div>

          <form onSubmit={handleRunOcr} className="space-y-3">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-center cursor-pointer hover:border-emerald-500 transition-colors">
              <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {uploadedFileName || 'Tải ảnh hóa đơn VAT / Phiếu giao hàng (JPG, PNG, WebP)'}
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">
                AI tự bóc tách MST, dòng hàng, đối chiếu 3 chiều &amp; định khoản
              </span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>

            <textarea
              rows={2}
              value={rawInvoiceText}
              onChange={(e) => setRawInvoiceText(e.target.value)}
              placeholder="Hoặc dán nhanh nội dung hóa đơn XML/Email (VD: NCC Công ty ABC, MST 0312345678, HĐ 00125, Tổng 88.000.000đ VAT 8%)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <button
              type="submit"
              disabled={isOcrBusy || (!uploadedBase64 && !rawInvoiceText.trim())}
              className="w-full h-10 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isOcrBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
              <span>Quét AI OCR &amp; Đối chiếu 3 Chiều</span>
            </button>
          </form>

          <div className="space-y-3 pt-1">
            {state.ocrDocuments.map((doc) => (
              <div
                key={doc.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {doc.vendorName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        MST {doc.taxCode} · HĐ #{doc.invoiceNumber} · {doc.matchedPoCode}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      doc.threeWayStatus === 'matched'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : doc.threeWayStatus === 'variance_detected'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {doc.threeWayStatus === 'matched'
                      ? 'Khớp 3 Chiều'
                      : doc.threeWayStatus === 'variance_detected'
                      ? 'Lệch — Khóa chi'
                      : 'Chờ kiểm tra'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] pt-1">
                  <div>
                    <div className="text-slate-500">Trước thuế</div>
                    <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-200">
                      {fmtVnd(doc.subtotalVnd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">VAT</div>
                    <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-200">
                      {fmtVnd(doc.vatVnd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Tổng thanh toán</div>
                    <div className="font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                      {fmtVnd(doc.totalVnd)}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-2.5 py-1.5 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                  {doc.accountingEntry}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const FrontierProcessMiningTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const [flowFilter, setFlowFilter] = useState<'O2C' | 'P2P'>('O2C');
  const stages = state.processStages
    .filter((s) => s.flow === flowFilter)
    .sort((a, b) => a.stepOrder - b.stepOrder);
  const totalAvgHours = stages.reduce((acc, s) => acc + s.avgHours, 0);
  const avgConformance =
    stages.length > 0
      ? Math.round(stages.reduce((acc, s) => acc + s.conformancePct, 0) / stages.length)
      : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              02 · Process Mining &amp; Bottleneck X-Ray
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Bản đồ dòng chảy vận hành thực tế — Phát hiện khâu ùn tắc &amp; đi vòng quy trình
            </h3>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-950">
            {(['O2C', 'P2P'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFlowFilter(f)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  flowFilter === f
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {f === 'O2C' ? 'Order-to-Cash (O2C)' : 'Procure-to-Pay (P2P)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
            <div className="text-[11px] text-slate-500">Tổng thời gian chu trình {flowFilter}</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {totalAvgHours.toFixed(1)} giờ
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
            <div className="text-[11px] text-slate-500">Tỷ lệ tuân thủ quy trình chuẩn</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {avgConformance}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
            <div className="text-[11px] text-slate-500">Điểm nghẽn đang mở</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
              {state.processBottlenecks.filter((b) => b.status === 'open').length} điểm nghẽn
            </div>
          </div>
        </div>

        {/* Visual Pipeline */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {stages.map((st, idx) => (
            <div
              key={st.id}
              className={`relative rounded-xl border p-3.5 space-y-2 ${
                st.bottleneckSeverity === 'critical'
                  ? 'border-rose-400 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30'
                  : st.bottleneckSeverity === 'warning'
                  ? 'border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/25'
                  : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="font-bold text-slate-500">STEP 0{st.stepOrder}</span>
                <span
                  className={`font-bold ${
                    st.bottleneckSeverity === 'critical'
                      ? 'text-rose-600 dark:text-rose-400'
                      : st.bottleneckSeverity === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {st.conformancePct}% SLA
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{st.name}</div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="font-mono text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {st.avgHours}h
                </span>
                <span className="text-[11px] text-slate-500">SLA ≤ {st.slaHours}h</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    st.bottleneckSeverity === 'critical'
                      ? 'bg-rose-500'
                      : st.bottleneckSeverity === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.round((st.avgHours / Math.max(st.slaHours, 1)) * 65))}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {st.volumeCount.toLocaleString('vi-VN')} chứng từ/tháng
              </div>
              {idx < stages.length - 1 && (
                <ArrowRight className="hidden md:block w-4 h-4 text-slate-400 absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 bg-white dark:bg-slate-900 rounded-full" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottlenecks list */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-rose-500" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Danh sách điểm nghẽn &amp; Hành vi đi vòng quy trình (Bypass Alerts)
          </h4>
        </div>
        <div className="space-y-3">
          {state.processBottlenecks.map((bn) => (
            <div
              key={bn.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/60 dark:bg-slate-950/50"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                    {bn.flow}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{bn.branchOrTeam}</span>
                  <span className="text-rose-600 dark:text-rose-400 font-mono font-semibold">
                    Trễ {bn.delayHours}h · {bn.affectedDocs} chứng từ · {bn.bypassCount} lần đi vòng
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{bn.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Khuyến nghị tự động hóa:</strong>{' '}
                  {bn.recommendation}
                </p>
              </div>
              {bn.status === 'resolved' ? (
                <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold shrink-0 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Đã áp dụng quy tắc tối ưu</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === `/api/nexo-frontier/process-mining/bottlenecks/${bn.id}/resolve`}
                  onClick={() =>
                    onApiCall(
                      `/api/nexo-frontier/process-mining/bottlenecks/${bn.id}/resolve`,
                      undefined,
                      'POST',
                      `Đã kích hoạt quy tắc tháo gỡ điểm nghẽn "${bn.flow}" — thời gian xử lý giảm ~48%.`
                    )
                  }
                  className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Kích hoạt Tháo gỡ Tự động
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const FrontierConsolidationWhatIfTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const [usdDeltaPct, setUsdDeltaPct] = useState(2);
  const [cogsDeltaPct, setCogsDeltaPct] = useState(3);
  const [newStoresCount, setNewStoresCount] = useState(2);
  const [arDaysTarget, setArDaysTarget] = useState(30);
  const [scenarioName, setScenarioName] = useState('');

  const totals = useMemo(() => {
    const grossRev = state.entities.reduce((s, e) => s + e.revenueVnd, 0);
    const intercoSales = state.entities.reduce((s, e) => s + e.intercompanySalesVnd, 0);
    const grossCogs = state.entities.reduce((s, e) => s + e.cogsVnd, 0);
    const totalOpex = state.entities.reduce((s, e) => s + e.opexVnd, 0);
    const intercoAr = state.entities.reduce((s, e) => s + e.intercompanyArVnd, 0);
    const consolidatedRev = grossRev - intercoSales;
    const consolidatedCogs = grossCogs - intercoSales;
    const ebitda = consolidatedRev - consolidatedCogs - totalOpex;
    return { grossRev, intercoSales, intercoAr, consolidatedRev, consolidatedCogs, totalOpex, ebitda };
  }, [state.entities]);

  const simulation = useMemo(() => {
    const baseWeeklyCashIn = 920_000_000;
    const baseWeeklyCashOut = 740_000_000;
    let runningCash = 2_450_000_000;
    const series: Array<{ week: string; baselineTy: number; simulatedTy: number }> = [];
    let baseRunning = 2_450_000_000;

    for (let w = 1; w <= 13; w++) {
      const storeCapex = w <= 2 ? newStoresCount * 240_000_000 : 0;
      const storeRevRamp = w >= 4 ? newStoresCount * 85_000_000 * Math.min(1, (w - 3) / 4) : 0;
      const arCollectionBoost = (35 - arDaysTarget) * 14_000_000;
      const fxAndCogsDrag = (usdDeltaPct * 11_000_000) + (cogsDeltaPct * 22_000_000);

      baseRunning += baseWeeklyCashIn - baseWeeklyCashOut;
      runningCash += baseWeeklyCashIn + storeRevRamp + arCollectionBoost - baseWeeklyCashOut - storeCapex - fxAndCogsDrag;

      series.push({
        week: `W${w}`,
        baselineTy: Number((baseRunning / 1_000_000_000).toFixed(2)),
        simulatedTy: Number((runningCash / 1_000_000_000).toFixed(2)),
      });
    }

    const ebitdaMargin = Number(
      Math.max(4, 18.4 - cogsDeltaPct * 0.65 - usdDeltaPct * 0.25 + newStoresCount * 0.45 + (35 - arDaysTarget) * 0.04).toFixed(1)
    );
    const breakEvenWeek = Math.min(13, Math.max(2, 3 + newStoresCount));
    return { series, endCashVnd: runningCash, ebitdaMargin, breakEvenWeek };
  }, [usdDeltaPct, cogsDeltaPct, newStoresCount, arDaysTarget]);

  return (
    <div className="space-y-6">
      {/* Multi-Entity Consolidation */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              03A · Multi-Entity Consolidation &amp; Intercompany Elimination
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Hợp nhất BCTC Đa Pháp Nhân — Loại trừ doanh thu &amp; công nợ nội bộ tức thì
            </h3>
          </div>
          <button
            type="button"
            disabled={busyKey === '/api/nexo-frontier/consolidation/eliminate'}
            onClick={() =>
              onApiCall(
                '/api/nexo-frontier/consolidation/eliminate',
                undefined,
                'POST',
                'Đã chạy bút toán loại trừ giao dịch nội bộ & chốt BCTC Hợp nhất tập đoàn.'
              )
            }
            className="h-9 px-4 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            <span>
              {state.intercompanyEliminatedAt ? 'Cập nhật Bút toán Hợp nhất' : 'Chạy Loại trừ Nội bộ (Consolidate)'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
            <div className="text-[11px] text-slate-500">Tổng Doanh thu Cộng ngang</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {fmtBillion(totals.grossRev)}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-3.5">
            <div className="text-[11px] text-amber-700 dark:text-amber-400">Loại trừ Mua-Bán nội bộ</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">
              -{fmtBillion(totals.intercoSales)}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-3.5">
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400">Doanh thu Hợp nhất Thực</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {fmtBillion(totals.consolidatedRev)}
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/20 p-3.5">
            <div className="text-[11px] text-indigo-700 dark:text-indigo-400">EBITDA Hợp nhất</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
              {fmtBillion(totals.ebitda)}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                <th className="py-2.5 px-3 font-semibold">Pháp nhân</th>
                <th className="py-2.5 px-3 font-semibold text-right">Doanh thu</th>
                <th className="py-2.5 px-3 font-semibold text-right">Giá vốn</th>
                <th className="py-2.5 px-3 font-semibold text-right">Chi phí vận hành</th>
                <th className="py-2.5 px-3 font-semibold text-right">Giao dịch nội bộ</th>
                <th className="py-2.5 px-3 font-semibold text-right">Công nợ nội bộ (AR/AP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.entities.map((ent) => (
                <tr key={ent.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900 dark:text-white">{ent.entityName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{ent.entityCode}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtBillion(ent.revenueVnd)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtBillion(ent.cogsVnd)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtBillion(ent.opexVnd)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    -{fmtBillion(ent.intercompanySalesVnd)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {fmtBillion(ent.intercompanyArVnd)} / {fmtBillion(ent.intercompanyApVnd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 13-Week What-If Cashflow Simulator */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              03B · Financial Digital Twin — 13-Week What-If Simulator
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Giả lập kịch bản Dòng tiền 13 tuần &amp; Điểm hòa vốn
            </h3>
          </div>
          <Sliders className="w-5 h-5 text-emerald-500" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Biến động tỷ giá USD/VND</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {usdDeltaPct >= 0 ? `+${usdDeltaPct}%` : `${usdDeltaPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-5}
                max={10}
                value={usdDeltaPct}
                onChange={(e) => setUsdDeltaPct(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Biến động giá nguyên liệu (COGS)</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                  {cogsDeltaPct >= 0 ? `+${cogsDeltaPct}%` : `${cogsDeltaPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-8}
                max={15}
                value={cogsDeltaPct}
                onChange={(e) => setCogsDeltaPct(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Mở thêm điểm bán / cửa hàng</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">+{newStoresCount} điểm</span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                value={newStoresCount}
                onChange={(e) => setNewStoresCount(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Kỳ thu tiền công nợ mục tiêu (DSO)</span>
                <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{arDaysTarget} ngày</span>
              </div>
              <input
                type="range"
                min={15}
                max={60}
                step={5}
                value={arDaysTarget}
                onChange={(e) => setArDaysTarget(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Đặt tên kịch bản để lưu..."
                className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <button
                type="button"
                disabled={busyKey === '/api/nexo-frontier/cashflow/scenarios'}
                onClick={async () => {
                  const ok = await onApiCall(
                    '/api/nexo-frontier/cashflow/scenarios',
                    {
                      name: scenarioName.trim() || `Kịch bản USD ${usdDeltaPct}% · +${newStoresCount} CH`,
                      usdDeltaPct,
                      cogsDeltaPct,
                      newStoresCount,
                      arDaysTarget,
                      projectedEndCashVnd: simulation.endCashVnd,
                      projectedEbitdaMarginPct: simulation.ebitdaMargin,
                      breakEvenWeek: simulation.breakEvenWeek,
                    },
                    'POST',
                    'Đã lưu kịch bản dòng tiền 13 tuần vào kho phân tích CFO.'
                  );
                  if (ok) setScenarioName('');
                }}
                className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                Lưu Kịch bản
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500">Tiền mặt cuối tuần 13</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {fmtBillion(simulation.endCashVnd)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500">Biên EBITDA dự phóng</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                  {simulation.ebitdaMargin}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500">Điểm hòa vốn mở mới</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  Tuần {simulation.breakEvenWeek}
                </div>
              </div>
            </div>

            <div className="h-56 w-full rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/40 dark:bg-slate-950/40">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={simulation.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b825" />
                  <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" tỷ" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="baselineTy"
                    name="Cơ sở (tỷ đ)"
                    stroke="#64748b"
                    fill="#64748b20"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="simulatedTy"
                    name="Giả lập What-If (tỷ đ)"
                    stroke="#10b981"
                    fill="#10b98128"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const FrontierDemandHeatmapTab: React.FC<FrontierTabActionProps> = ({
  state,
  busyKey,
  onApiCall,
}) => {
  const [selectedBin, setSelectedBin] = useState<FrontierWarehouseBin | null>(
    state.warehouseBins[1] || null
  );
  const [heatMode, setHeatMode] = useState<'velocity' | 'fefo'>('velocity');

  const aisles: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

  const getBinColor = (bin: FrontierWarehouseBin) => {
    if (heatMode === 'fefo') {
      if (bin.fefoDaysLeft <= 15) return 'bg-rose-500/90 text-white border-rose-600';
      if (bin.fefoDaysLeft <= 45) return 'bg-amber-400/90 text-slate-950 border-amber-500';
      return 'bg-emerald-500/80 text-white border-emerald-600';
    }
    if (bin.velocity === 'fast') return 'bg-indigo-600 text-white border-indigo-500';
    if (bin.velocity === 'medium') return 'bg-sky-500/80 text-white border-sky-400';
    return 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  };

  return (
    <div className="space-y-6">
      {/* Demand Sensing Auto-Replenishment */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              04A · Demand Sensing &amp; Auto-Replenishment
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Dự báo Nhu cầu Động theo Mùa vụ &amp; Tự động Sinh PO / Điều chuyển Kho
            </h3>
          </div>
          <TrendingUp className="w-5 h-5 text-indigo-500" />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                <th className="py-2.5 px-3 font-semibold">SKU &amp; Sản phẩm</th>
                <th className="py-2.5 px-3 font-semibold">Kho</th>
                <th className="py-2.5 px-3 font-semibold text-right">Tồn / Safety Động</th>
                <th className="py-2.5 px-3 font-semibold text-right">Dự báo 30 ngày</th>
                <th className="py-2.5 px-3 font-semibold">Đề xuất &amp; Nguồn</th>
                <th className="py-2.5 px-3 font-semibold text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.demandRecommendations.map((d) => (
                <tr key={d.id}>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900 dark:text-white">{d.productName}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {d.sku} · Hệ số mùa vụ ×{d.seasonalityFactor} · Lead {d.leadTimeDays}d
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold">{d.warehouseCode}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    <span className="text-rose-600 dark:text-rose-400 font-bold">{d.currentStock}</span>
                    <span className="text-slate-400"> / </span>
                    <span>{d.dynamicSafetyStock}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                    {d.forecast30dDemand.toLocaleString('vi-VN')}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {d.suggestedAction === 'create_po' ? 'Tạo PO mua' : 'Điều chuyển nội bộ'}{' '}
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        +{d.suggestedQty.toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">{d.preferredVendorOrSource}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {d.status === 'converted' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
                        <PackageCheck className="w-3.5 h-3.5" />
                        {d.convertedDocCode}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey === `/api/nexo-frontier/demand/${d.id}/convert`}
                        onClick={() =>
                          onApiCall(
                            `/api/nexo-frontier/demand/${d.id}/convert`,
                            undefined,
                            'POST',
                            `Đã chuyển đề xuất ${d.sku} thành chứng từ vận hành.`
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                      >
                        Chuyển Chứng từ
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2D Warehouse Visual Heat-map */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              04B · Warehouse Visual Heat-map &amp; Slotting Optimization
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Bản đồ nhiệt Dãy kệ Kho (KHO-HCM-01) — Giảm {state.slottingPickDistanceSavedPct}% quãng đường nhặt hàng
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setHeatMode('velocity')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  heatMode === 'velocity' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Tần suất Xuất (Fast/Slow)
              </button>
              <button
                type="button"
                onClick={() => setHeatMode('fefo')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  heatMode === 'fefo' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Cảnh báo Hạn FEFO
              </button>
            </div>
            <button
              type="button"
              disabled={busyKey === '/api/nexo-frontier/warehouse/slotting-optimize'}
              onClick={() =>
                onApiCall(
                  '/api/nexo-frontier/warehouse/slotting-optimize',
                  undefined,
                  'POST',
                  'Đã tối ưu Slotting: dời hàng xuất nhanh (Fast Mover) về dãy A gần cửa xuất — giảm 36% bước chân Picker.'
                )
              }
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Tối ưu Slotting AI</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-2.5">
            {aisles.map((aisle) => {
              const bins = state.warehouseBins
                .filter((b) => b.aisle === aisle)
                .sort((a, b) => a.rack - b.rack);
              return (
                <div key={aisle} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-2 text-xs font-mono font-bold text-slate-500">
                    DÃY {aisle}
                    {aisle === 'A' ? ' (Gần cửa)' : ''}
                  </div>
                  <div className="col-span-10 grid grid-cols-4 gap-2">
                    {bins.map((bin) => (
                      <button
                        key={bin.id}
                        type="button"
                        onClick={() => setSelectedBin(bin)}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${getBinColor(
                          bin
                        )} ${selectedBin?.id === bin.id ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''}`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                          <span>{bin.binCode}</span>
                          {!bin.slottingOptimal && <AlertTriangle className="w-3 h-3" />}
                        </div>
                        <div className="text-[11px] font-semibold truncate mt-1">{bin.productName}</div>
                        <div className="text-[10px] opacity-85 font-mono mt-0.5 tabular-nums">
                          {heatMode === 'fefo' ? `HSD: ${bin.fefoDaysLeft}d` : `${bin.picksPerWeek} picks/tuần`}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
            {selectedBin ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                    BIN {selectedBin.binCode}
                  </span>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                    {selectedBin.velocity} mover
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{selectedBin.productName}</div>
                  <div className="text-xs font-mono text-slate-500">{selectedBin.sku}</div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                    <div className="text-slate-500">Tỷ lệ lấp đầy</div>
                    <div className="font-mono font-bold text-base tabular-nums">{selectedBin.occupancyPct}%</div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                    <div className="text-slate-500">Lượt nhặt/tuần</div>
                    <div className="font-mono font-bold text-base tabular-nums">{selectedBin.picksPerWeek}</div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                    <div className="text-slate-500">Hạn FEFO còn</div>
                    <div
                      className={`font-mono font-bold text-base tabular-nums ${
                        selectedBin.fefoDaysLeft <= 15 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {selectedBin.fefoDaysLeft} ngày
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                    <div className="text-slate-500">Vị trí Slotting</div>
                    <div className="font-bold text-xs mt-1">
                      {selectedBin.slottingOptimal ? 'Đã tối ưu' : 'Nên dời ra Dãy A'}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-500">Chọn một ô kệ trên bản đồ để xem chi tiết.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
