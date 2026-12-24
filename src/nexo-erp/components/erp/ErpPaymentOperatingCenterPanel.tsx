import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { sanitizeSpreadsheetCell } from '../../../lib/excelSecurity';

interface PaymentMetrics {
  orderValueVnd: number;
  cashReceivedVnd: number;
  revenueRecognizedVnd: number;
  receivableVnd: number;
  refundedVnd: number;
  netCashVnd: number;
  totalOrders: number;
}

interface PaymentDashboardData {
  metrics: PaymentMetrics;
  statusCounts: Array<{ status: string; cnt: number; amount_vnd: number }>;
  recentPayments: Array<Record<string, unknown>>;
  recentLedger: Array<Record<string, unknown>>;
  refundRequests: Array<Record<string, unknown>>;
  disputes: Array<Record<string, unknown>>;
  auditTrail: Array<Record<string, unknown>>;
}

type PaymentTab =
  | 'dashboard'
  | 'pending'
  | 'paid'
  | 'failed_expired'
  | 'ledger'
  | 'refunds'
  | 'disputes'
  | 'audit';

function formatVnd(val: unknown): string {
  return `${Math.round(Number(val || 0)).toLocaleString('vi-VN')} ₫`;
}

export const ErpPaymentOperatingCenterPanel: React.FC<{ isManager?: boolean }> = ({ isManager }) => {
  const [data, setData] = useState<PaymentDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<PaymentTab>('dashboard');
  const [search, setSearch] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/erp/payments/dashboard', { credentials: 'include' });
      const json = (await res.json()) as PaymentDashboardData & { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || `Không tải được dữ liệu thanh toán (HTTP ${res.status}).`);
        return;
      }
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const filteredPayments = useMemo(() => {
    const list = data?.recentPayments || [];
    const q = search.trim().toLowerCase();
    return list.filter((p) => {
      const status = String(p.status || '');
      if (activeTab === 'pending' && status !== 'pending' && status !== 'processing') return false;
      if (activeTab === 'paid' && status !== 'paid' && status !== 'partially_paid') return false;
      if (activeTab === 'failed_expired' && !['failed', 'expired', 'cancelled'].includes(status)) return false;
      if (!q) return true;
      return (
        String(p.id || '').toLowerCase().includes(q) ||
        String(p.order_number || '').toLowerCase().includes(q) ||
        String(p.customer_email || '').toLowerCase().includes(q) ||
        String(p.bank_reference || '').toLowerCase().includes(q)
      );
    });
  }, [data, activeTab, search]);

  const handleExportExcel = async () => {
    if (!data) return;
    try {
      const ExcelJS = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Payment Ledger');
      ws.addRow(['ID', 'Đơn hàng', 'Cổng', 'Trạng thái', 'Giá trị đơn (VND)', 'Yêu cầu thu (VND)', 'Đã thu (VND)', 'Mã tham chiếu']);
      for (const p of data.recentPayments) {
        ws.addRow([
          sanitizeSpreadsheetCell(p.id),
          sanitizeSpreadsheetCell(p.order_number),
          sanitizeSpreadsheetCell(p.provider),
          sanitizeSpreadsheetCell(p.status),
          Number(p.order_value_vnd || 0),
          Number(p.requested_amount_vnd || 0),
          Number(p.paid_amount_vnd || 0),
          sanitizeSpreadsheetCell(p.bank_reference || ''),
        ]);
      }
      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `roar-payment-reconciliation-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setActionMsg('Đã xuất Excel đối soát thanh toán an toàn.');
    } catch {
      setActionMsg('Không thể xuất Excel trong môi trường hiện tại.');
    }
  };

  const handleRefundDecision = async (refundId: string, approve: boolean) => {
    setActionMsg('');
    try {
      const res = await fetch(`/api/erp/payments/refunds/${encodeURIComponent(refundId)}/decision`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approve, note: approve ? 'Đã duyệt bởi Quản lý' : 'Từ chối' }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setActionMsg(json.error || 'Không thể xử lý yêu cầu hoàn tiền.');
        return;
      }
      setActionMsg(approve ? `Đã duyệt hoàn tiền ${refundId} (chờ chuyển khoản thủ công).` : `Đã từ chối ${refundId}.`);
      void loadDashboard();
    } catch {
      setActionMsg('Lỗi kết nối khi phê duyệt hoàn tiền.');
    }
  };

  const m = data?.metrics;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold text-[#003D25] dark:text-emerald-300">
            Trung tâm Vận hành Thanh toán (payOS VietQR & Đối soát)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Tách bạch rõ Giá trị đơn hàng, Tiền thực thu, Doanh thu ghi nhận, Công nợ phải thu và Hoàn tiền.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất Excel
          </button>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#003D25] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {actionMsg}
        </div>
      )}

      {error && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {error}
        </div>
      )}

      {m && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Giá trị đơn hàng', value: formatVnd(m.orderValueVnd), icon: ArrowUpRight, tone: 'text-slate-900 dark:text-white' },
            { label: 'Tiền thực thu (Cash)', value: formatVnd(m.cashReceivedVnd), icon: CheckCircle2, tone: 'text-emerald-700 dark:text-emerald-300' },
            { label: 'Doanh thu ghi nhận', value: formatVnd(m.revenueRecognizedVnd), icon: ShieldCheck, tone: 'text-[#00552B] dark:text-emerald-200' },
            { label: 'Công nợ phải thu', value: formatVnd(m.receivableVnd), icon: Clock, tone: 'text-amber-700 dark:text-amber-300' },
            { label: 'Đã hoàn tiền (Refund)', value: formatVnd(m.refundedVnd), icon: ArrowDownLeft, tone: 'text-rose-700 dark:text-rose-300' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{kpi.label}</span>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className={`mt-1 text-sm font-bold ${kpi.tone}`}>{kpi.value}</div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['dashboard', 'Tổng quan'],
              ['pending', 'Chờ thanh toán'],
              ['paid', 'Thành công'],
              ['failed_expired', 'Thất bại / Hết hạn'],
              ['ledger', 'Sổ cái thu chi'],
              ['refunds', 'Hoàn tiền'],
              ['disputes', 'Khiếu nại'],
              ['audit', 'Audit Trail'],
            ] as Array<[PaymentTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                activeTab === id
                  ? 'bg-[#003D25] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn, email, ref..."
            className="h-8 rounded-md border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {['dashboard', 'pending', 'paid', 'failed_expired'].includes(activeTab) && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">Mã TT</th>
                <th className="px-3 py-2">Đơn hàng</th>
                <th className="px-3 py-2">Phương thức</th>
                <th className="px-3 py-2">Yêu cầu thu</th>
                <th className="px-3 py-2">Đã thu</th>
                <th className="px-3 py-2">Trạng thái</th>
                <th className="px-3 py-2">Tham chiếu NH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                    Chưa có giao dịch phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="px-3 py-2 font-mono font-semibold">{String(p.id)}</td>
                    <td className="px-3 py-2 font-mono">{String(p.order_number)}</td>
                    <td className="px-3 py-2 uppercase">{String(p.provider)}</td>
                    <td className="px-3 py-2">{formatVnd(p.requested_amount_vnd)}</td>
                    <td className="px-3 py-2 font-semibold text-emerald-700 dark:text-emerald-300">{formatVnd(p.paid_amount_vnd)}</td>
                    <td className="px-3 py-2">{String(p.status)}</td>
                    <td className="px-3 py-2 font-mono text-slate-500">{String(p.bank_reference || '—')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'ledger' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">Đơn hàng</th>
                <th className="px-3 py-2">Chiều</th>
                <th className="px-3 py-2">Số tiền</th>
                <th className="px-3 py-2">Phương thức</th>
                <th className="px-3 py-2">Tham chiếu</th>
                <th className="px-3 py-2">Xác nhận bởi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.recentLedger || []).length === 0 ? (
                <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Sổ cái chưa có bút toán.</td></tr>
              ) : (
                (data?.recentLedger || []).map((row) => (
                  <tr key={String(row.id)}>
                    <td className="px-3 py-2 font-mono">{String(row.order_number)}</td>
                    <td className="px-3 py-2">{String(row.direction)}</td>
                    <td className="px-3 py-2 font-semibold">{formatVnd(row.amount_vnd)}</td>
                    <td className="px-3 py-2 uppercase">{String(row.method)}</td>
                    <td className="px-3 py-2 font-mono text-slate-500">{String(row.reference_code || '—')}</td>
                    <td className="px-3 py-2">{String(row.confirmed_by || row.actor_email || '—')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'refunds' && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            <span>Hoàn tiền không tự động gọi ngân hàng — bắt buộc có người duyệt khác người yêu cầu (Separation of Duties).</span>
          </div>
          {(data?.refundRequests || []).length === 0 ? (
            <div className="py-4 text-center text-slate-500">Chưa có yêu cầu hoàn tiền nào.</div>
          ) : (
            (data?.refundRequests || []).map((r) => (
              <div key={String(r.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <div className="font-mono font-semibold">{String(r.id)} · Đơn {String(r.order_number)}</div>
                  <div className="text-slate-600 dark:text-slate-400">
                    {formatVnd(r.amount_vnd)} · Trạng thái: {String(r.status)} · Yêu cầu bởi: {String(r.requested_by)}
                  </div>
                </div>
                {isManager && r.status === 'pending_approval' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRefundDecision(String(r.id), true)}
                      className="inline-flex h-7 items-center gap-1 rounded bg-emerald-700 px-2.5 text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Duyệt
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRefundDecision(String(r.id), false)}
                      className="inline-flex h-7 items-center gap-1 rounded bg-rose-700 px-2.5 text-white hover:bg-rose-800 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Từ chối
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'disputes' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {(data?.disputes || []).length === 0 ? 'Không có khiếu nại / tranh chấp thanh toán nào đang mở.' : `${data?.disputes.length} khiếu nại đang theo dõi.`}
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">Thời gian</th>
                <th className="px-3 py-2">Người thao tác</th>
                <th className="px-3 py-2">Hành động</th>
                <th className="px-3 py-2">Đối tượng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.auditTrail || []).length === 0 ? (
                <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">Chưa có nhật ký thay đổi thanh toán.</td></tr>
              ) : (
                (data?.auditTrail || []).map((a) => (
                  <tr key={String(a.id)}>
                    <td className="px-3 py-2 text-slate-500">{String(a.created_at)}</td>
                    <td className="px-3 py-2">{String(a.actor_email)}</td>
                    <td className="px-3 py-2 font-semibold">{String(a.action)}</td>
                    <td className="px-3 py-2 font-mono">{String(a.entity_type)}:{String(a.entity_id)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
