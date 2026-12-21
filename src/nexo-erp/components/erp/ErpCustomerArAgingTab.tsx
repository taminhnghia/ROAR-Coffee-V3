import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  Banknote,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Download,
  Search,
} from 'lucide-react';
import type {
  ErpDebtEntry,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import { ErpDocLink } from '../../utils/erpDirectLink';

interface ErpCustomerArAgingTabProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

function calcOverdueDays(dueDate: string): number {
  if (!dueDate) return 0;
  const due = new Date(`${dueDate}T00:00:00`);
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((todayMid.getTime() - due.getTime()) / 86400_000);
}

export const ErpCustomerArAgingTab: React.FC<ErpCustomerArAgingTabProps> = ({
  state,
  onStateChange,
  onOpenDetail,
}) => {
  const [search, setSearch] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  const [payDebtId, setPayDebtId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'bank' | 'cash'>('bank');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const receivables = useMemo(
    () => (state.debtEntries || []).filter((d) => d.type === 'receivable'),
    [state.debtEntries]
  );

  const contracts = state.franchiseContracts || [];

  const customerGroups = useMemo(() => {
    type Bucket = {
      partnerName: string;
      channel: string;
      creditLimitVnd: number;
      creditLocked: boolean;
      notDueVnd: number;
      d1_30Vnd: number;
      d31_60Vnd: number;
      d61_90Vnd: number;
      d90PlusVnd: number;
      totalRemainingVnd: number;
      totalOverdueVnd: number;
      maxOverdueDays: number;
      entries: Array<ErpDebtEntry & { overdueDays: number }>;
    };
    const map = new Map<string, Bucket>();

    for (const d of receivables) {
      if (d.remainingAmountVnd <= 0) continue;
      const key = d.partnerName.trim().toLowerCase();
      const contract = contracts.find((c) => c.partnerName.trim().toLowerCase() === key);
      const cur = map.get(key) || {
        partnerName: d.partnerName,
        channel: d.partnerChannel || 'Khách hàng B2B',
        creditLimitVnd: contract?.creditLimitVnd || 0,
        creditLocked: contract?.creditLocked || false,
        notDueVnd: 0,
        d1_30Vnd: 0,
        d31_60Vnd: 0,
        d61_90Vnd: 0,
        d90PlusVnd: 0,
        totalRemainingVnd: 0,
        totalOverdueVnd: 0,
        maxOverdueDays: 0,
        entries: [],
      };
      const overdue = calcOverdueDays(d.dueDate);
      if (overdue <= 0) cur.notDueVnd += d.remainingAmountVnd;
      else if (overdue <= 30) cur.d1_30Vnd += d.remainingAmountVnd;
      else if (overdue <= 60) cur.d31_60Vnd += d.remainingAmountVnd;
      else if (overdue <= 90) cur.d61_90Vnd += d.remainingAmountVnd;
      else cur.d90PlusVnd += d.remainingAmountVnd;

      cur.totalRemainingVnd += d.remainingAmountVnd;
      if (overdue > 0) {
        cur.totalOverdueVnd += d.remainingAmountVnd;
        cur.maxOverdueDays = Math.max(cur.maxOverdueDays, overdue);
      }
      cur.entries.push({ ...d, overdueDays: overdue });
      map.set(key, cur);
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((g) => {
        if (onlyOverdue && g.totalOverdueVnd <= 0) return false;
        if (q && !g.partnerName.toLowerCase().includes(q) && !g.channel.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.totalOverdueVnd - a.totalOverdueVnd || b.totalRemainingVnd - a.totalRemainingVnd);
  }, [receivables, contracts, search, onlyOverdue]);

  const totals = useMemo(() => {
    let total = 0;
    let notDue = 0;
    let d1_30 = 0;
    let d31_60 = 0;
    let d61Plus = 0;
    for (const g of customerGroups) {
      total += g.totalRemainingVnd;
      notDue += g.notDueVnd;
      d1_30 += g.d1_30Vnd;
      d31_60 += g.d31_60Vnd;
      d61Plus += g.d61_90Vnd + g.d90PlusVnd;
    }
    return { total, notDue, d1_30, d31_60, d61Plus };
  }, [customerGroups]);

  const handleCollectPayment = async (debt: ErpDebtEntry) => {
    if (payAmount <= 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/debts/${debt.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountVnd: Math.min(payAmount, debt.remainingAmountVnd),
          method: payMethod,
          note: `Thu hồi công nợ từ Báo cáo Tuổi nợ KH (${debt.code})`,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không ghi nhận được thu tiền công nợ.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setPayDebtId(null);
      setNotice({
        type: 'ok',
        text: `Đã thu ${fmtVnd(Math.min(payAmount, debt.remainingAmountVnd))} cho chứng từ ${debt.code} — tự động định khoản Nợ ${payMethod === 'cash' ? '111' : '112'} / Có 131 & cập nhật Két tiền.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleFollowup = async (partnerName: string, amountVnd: number, refCode: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/chatter/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module: 'accounting_gl',
          recordId: refCode,
          recordCode: refCode,
          activityType: 'call',
          summary: `Nhắc thu hồi công nợ KH ${partnerName} — Còn phải thu ${fmtVnd(amountVnd)}`,
          dueDate: new Date().toISOString().slice(0, 10),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không tạo được lịch nhắc đòi nợ.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: `Đã tạo lịch gọi nhắc thu hồi công nợ cho ${partnerName}.` });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const exportAgingExcel = () => {
    const rows = customerGroups.map((g) => ({
      'Khách hàng': g.partnerName,
      'Kênh bán': g.channel,
      'Hạn mức tín dụng (VNĐ)': g.creditLimitVnd,
      'Tỷ lệ dùng hạn mức (%)':
        g.creditLimitVnd > 0 ? Number(((g.totalRemainingVnd / g.creditLimitVnd) * 100).toFixed(1)) : 0,
      'Chưa đến hạn (VNĐ)': g.notDueVnd,
      'Quá hạn 1-30 ngày (VNĐ)': g.d1_30Vnd,
      'Quá hạn 31-60 ngày (VNĐ)': g.d31_60Vnd,
      'Quá hạn 61-90 ngày (VNĐ)': g.d61_90Vnd,
      'Quá hạn >90 ngày (VNĐ)': g.d90PlusVnd,
      'Tổng còn phải thu (VNĐ)': g.totalRemainingVnd,
      'Số ngày quá hạn lớn nhất': g.maxOverdueDays,
      'Số chứng từ mở': g.entries.length,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TuoiNo_KhachHang_131');
    XLSX.writeFile(wb, `ROAR_Coffee_TuoiNo_KhachHang_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* AR Aging KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng Phải thu (TK 131)</div>
          <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtVnd(totals.total)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Chưa đến hạn</div>
          <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtVnd(totals.notDue)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Quá hạn 1–30 ngày</div>
          <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {fmtVnd(totals.d1_30)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Quá hạn 31–60 ngày</div>
          <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-orange-600 dark:text-orange-400">
            {fmtVnd(totals.d31_60)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Nợ xấu &gt;60 ngày</div>
          <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
            {fmtVnd(totals.d61Plus)}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên khách hàng / kênh..."
              className="h-9 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyOverdue((v) => !v)}
            className={`h-9 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
              onlyOverdue
                ? 'border-rose-600 bg-rose-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Chỉ hiện KH có nợ quá hạn
          </button>
        </div>

        <button
          type="button"
          onClick={exportAgingExcel}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5" />
          Xuất Excel Tuổi nợ KH
        </button>
      </div>

      {/* AR Aging Customer Matrix */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
              <th className="px-3.5 py-2.5 font-medium">Khách hàng & Hạn mức</th>
              <th className="px-2.5 py-2.5 text-right font-medium">Chưa đến hạn</th>
              <th className="px-2.5 py-2.5 text-right font-medium">1–30 ngày</th>
              <th className="px-2.5 py-2.5 text-right font-medium">31–60 ngày</th>
              <th className="px-2.5 py-2.5 text-right font-medium">61–90 ngày</th>
              <th className="px-2.5 py-2.5 text-right font-medium">&gt;90 ngày</th>
              <th className="px-3 py-2.5 text-right font-medium">Tổng phải thu</th>
              <th className="px-3 py-2.5 text-right font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {customerGroups.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  Không có khoản công nợ phải thu nào đang mở khớp bộ lọc.
                </td>
              </tr>
            ) : (
              customerGroups.map((g) => {
                const expanded = expandedCustomer === g.partnerName;
                const utilPct =
                  g.creditLimitVnd > 0 ? Math.round((g.totalRemainingVnd / g.creditLimitVnd) * 100) : 0;
                return (
                  <React.Fragment key={g.partnerName}>
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{g.partnerName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {g.channel} · {g.entries.length} hóa đơn mở
                          {g.creditLimitVnd > 0 && (
                            <span
                              className={`ml-1.5 font-mono-num ${
                                utilPct >= 90 ? 'font-semibold text-rose-600 dark:text-rose-400' : ''
                              }`}
                            >
                              · Dùng {utilPct}% hạn mức ({fmtVnd(g.creditLimitVnd)})
                            </span>
                          )}
                          {g.creditLocked && (
                            <span className="ml-1.5 font-semibold text-rose-600 dark:text-rose-400">
                              · Đang khóa nợ
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400">
                        {g.notDueVnd > 0 ? fmtVnd(g.notDueVnd) : '—'}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums text-amber-600 dark:text-amber-400">
                        {g.d1_30Vnd > 0 ? fmtVnd(g.d1_30Vnd) : '—'}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums text-orange-600 dark:text-orange-400">
                        {g.d31_60Vnd > 0 ? fmtVnd(g.d31_60Vnd) : '—'}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                        {g.d61_90Vnd > 0 ? fmtVnd(g.d61_90Vnd) : '—'}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                        {g.d90PlusVnd > 0 ? fmtVnd(g.d90PlusVnd) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {fmtVnd(g.totalRemainingVnd)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleScheduleFollowup(
                                g.partnerName,
                                g.totalRemainingVnd,
                                g.entries[0]?.code || g.partnerName
                              )
                            }
                            title="Tạo lịch gọi điện nhắc đòi nợ"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] text-slate-600 hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <CalendarClock className="h-3 w-3" />
                            Nhắc nợ
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedCustomer(expanded ? null : g.partnerName)}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[11px] font-medium text-white whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                          >
                            Chi tiết & Thu
                            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {expanded && (
                      <tr className="bg-slate-50/70 dark:bg-slate-950/50">
                        <td colSpan={8} className="px-4 py-3">
                          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800">
                                  <th className="px-3 py-2 font-medium">Mã AR</th>
                                  <th className="px-3 py-2 font-medium">Đơn gốc (Interlink)</th>
                                  <th className="px-3 py-2 font-medium">Ngày lập / Hạn TT</th>
                                  <th className="px-3 py-2 text-right font-medium">Tổng nợ</th>
                                  <th className="px-3 py-2 text-right font-medium">Đã thu</th>
                                  <th className="px-3 py-2 text-right font-medium">Còn phải thu</th>
                                  <th className="px-3 py-2 text-right font-medium">Thu tiền ngay</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {g.entries.map((d) => {
                                  const linkedSo = (state.salesOrders || []).find(
                                    (s) => s.code === d.sourceDocCode || s.arCode === d.code
                                  );
                                  const isPaying = payDebtId === d.id;
                                  return (
                                    <tr key={d.id}>
                                      <td className="px-3 py-2 font-mono-num font-semibold">
                                        <ErpDocLink
                                          code={d.code}
                                          target={{ type: 'debt', id: d.id }}
                                          fallbackModule="accounting_gl"
                                          className="text-[11px]"
                                        />
                                      </td>
                                      <td className="px-3 py-2">
                                        {linkedSo ? (
                                          <button
                                            type="button"
                                            onClick={() => onOpenDetail?.({ type: 'so', id: linkedSo.id })}
                                            className="font-mono-num font-semibold text-sky-700 underline decoration-sky-300 cursor-pointer dark:text-sky-400"
                                          >
                                            {d.sourceDocCode}
                                          </button>
                                        ) : (
                                          <ErpDocLink
                                            code={d.sourceDocCode}
                                            fallbackModule="sales_fmcg"
                                            className="text-[11px]"
                                          />
                                        )}
                                      </td>
                                      <td className="px-3 py-2 font-mono-num">
                                        {d.issueDate} →{' '}
                                        <span
                                          className={
                                            d.overdueDays > 0
                                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                                              : 'text-slate-700 dark:text-slate-300'
                                          }
                                        >
                                          {d.dueDate}
                                          {d.overdueDays > 0 ? ` (Trễ ${d.overdueDays}d)` : ''}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono-num tabular-nums">
                                        {fmtVnd(d.totalAmountVnd)}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400">
                                        {fmtVnd(d.paidAmountVnd)}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono-num font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                                        {fmtVnd(d.remainingAmountVnd)}
                                      </td>
                                      <td className="px-3 py-2 text-right">
                                        {isPaying ? (
                                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                            <input
                                              type="number"
                                              min={1000}
                                              max={d.remainingAmountVnd}
                                              step={10000}
                                              value={payAmount}
                                              onChange={(e) => setPayAmount(Number(e.target.value))}
                                              className="h-7 w-28 rounded border border-slate-300 bg-white px-2 text-right font-mono-num text-[11px] dark:border-slate-700 dark:bg-slate-950"
                                            />
                                            <select
                                              value={payMethod}
                                              onChange={(e) => setPayMethod(e.target.value as 'bank' | 'cash')}
                                              className="h-7 rounded border border-slate-300 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                                            >
                                              <option value="bank">Chuyển khoản</option>
                                              <option value="cash">Tiền mặt</option>
                                            </select>
                                            <button
                                              type="button"
                                              disabled={busy}
                                              onClick={() => handleCollectPayment(d)}
                                              className="h-7 rounded bg-emerald-700 px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                                            >
                                              Xác nhận thu
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setPayDebtId(null)}
                                              className="h-7 rounded border border-slate-200 px-2 text-[11px] text-slate-500 cursor-pointer"
                                            >
                                              Hủy
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setPayDebtId(d.id);
                                              setPayAmount(d.remainingAmountVnd);
                                            }}
                                            className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                                          >
                                            <Banknote className="h-3 w-3" />
                                            Thu tiền
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
