import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  ArrowLeftRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Download,
  Lock,
  Plus,
  Scale,
  Wallet,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

export type AccountingProTabId =
  | 'aging_offset'
  | 'payment_runs'
  | 'prepaid_advances'
  | 'closing_bctc';

interface ErpAccountingProTabsProps {
  subTab: AccountingProTabId;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

function overdueDays(dueDate: string): number {
  if (!dueDate) return 0;
  const due = new Date(dueDate + 'T00:00:00');
  if (Number.isNaN(due.getTime())) return 0;
  return Math.floor((Date.now() - due.getTime()) / 86400_000);
}

export const ErpAccountingProTabs: React.FC<ErpAccountingProTabsProps> = ({
  subTab,
  state,
  onStateChange,
  isManager,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const debts = state.debtEntries || [];
  const rfqs = state.rfqs || [];
  const vaults = state.cashVaults || [];
  const warehouses = state.warehouses || [];
  const paymentRuns = state.paymentRuns || [];
  const prepaids = state.prepaidExpenses || [];
  const advances = state.employeeAdvances || [];
  const periodClosings = state.periodClosings || [];

  const openAr = debts.filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0);
  const openAp = debts.filter((d) => d.type === 'payable' && d.remainingAmountVnd > 0);

  // 2-Way Debt Offset form
  const [offsetArId, setOffsetArId] = useState(openAr[0]?.id || '');
  const [offsetApId, setOffsetApId] = useState(openAp[0]?.id || '');
  const [offsetAmount, setOffsetAmount] = useState('');

  // Payment Run builder
  const [selectedApIds, setSelectedApIds] = useState<string[]>([]);
  const [runVaultId, setRunVaultId] = useState(vaults.find((v) => v.accountCode === '112')?.id || vaults[0]?.id || 'vault_bank_hq');
  const [runNote, setRunNote] = useState('');

  // Prepaid 242 form
  const [prepTitle, setPrepTitle] = useState('');
  const [prepBranch, setPrepBranch] = useState('wh_store_q1');
  const [prepAcc, setPrepAcc] = useState<'641' | '642'>('641');
  const [prepTotal, setPrepTotal] = useState(60_000_000);
  const [prepMonths, setPrepMonths] = useState(6);

  // Employee Advance 141 form
  const [advEmp, setAdvEmp] = useState('');
  const [advDept, setAdvDept] = useState('Vận hành Chuỗi');
  const [advPurpose, setAdvPurpose] = useState('');
  const [advAmount, setAdvAmount] = useState(3_000_000);
  const [settleDraft, setSettleDraft] = useState<Record<string, string>>({});

  // Month-End Closing
  const currentYm = new Date().toISOString().slice(0, 7);
  const [closePeriod, setClosePeriod] = useState(currentYm);
  const [lockAfterClose, setLockAfterClose] = useState(false);

  const callApi = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setFeedback({ kind: 'err', text: errorText || 'Thao tác kế toán không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setFeedback({ kind: 'ok', text: successMsg });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // AR/AP Aging Report Computation
  const agingReport = useMemo(() => {
    const computeBuckets = (list: typeof debts) => {
      const b = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0, total: 0 };
      const items = list.map((d) => {
        const od = overdueDays(d.dueDate);
        const rem = d.remainingAmountVnd;
        b.total += rem;
        let bucket = 'Chưa đến hạn';
        if (od <= 0) b.current += rem;
        else if (od <= 30) {
          b.d1_30 += rem;
          bucket = 'Quá hạn 1–30 ngày';
        } else if (od <= 60) {
          b.d31_60 += rem;
          bucket = 'Quá hạn 31–60 ngày';
        } else if (od <= 90) {
          b.d61_90 += rem;
          bucket = 'Quá hạn 61–90 ngày';
        } else {
          b.d90_plus += rem;
          bucket = 'Nợ xấu >90 ngày';
        }
        return { ...d, od, bucket };
      });
      return { buckets: b, items };
    };
    return {
      ar: computeBuckets(openAr),
      ap: computeBuckets(openAp),
    };
  }, [openAr, openAp]);

  // Balance Sheet & Cash Flow computed live from GL Accounts + Journals
  const financialStatements = useMemo(() => {
    const bal = new Map<string, number>();
    for (const acc of state.glAccounts) {
      bal.set(acc.code, (acc.openingDebitVnd || 0) - (acc.openingCreditVnd || 0));
    }
    let cashInOperating = 0;
    let cashOutOperating = 0;
    let cashInvesting = 0;

    for (const je of state.journalEntries) {
      for (const l of je.lines) {
        bal.set(l.accountCode, (bal.get(l.accountCode) || 0) + l.debitVnd - l.creditVnd);
        if (l.accountCode === '111' || l.accountCode === '112') {
          if (je.source === 'manual' && je.description.toLowerCase().includes('tscđ')) {
            cashInvesting += l.debitVnd - l.creditVnd;
          } else {
            cashInOperating += l.debitVnd;
            cashOutOperating += l.creditVnd;
          }
        }
      }
    }

    const sumPrefix = (prefixes: string[], flip = false) => {
      let total = 0;
      for (const [code, val] of bal.entries()) {
        if (prefixes.some((p) => code.startsWith(p))) {
          total += flip ? -val : val;
        }
      }
      return total;
    };

    const cashAndBank = sumPrefix(['111', '112']);
    const receivables = sumPrefix(['131', '133', '138', '141']);
    const inventory = sumPrefix(['152', '154', '155', '156']);
    const fixedAndPrepaid = sumPrefix(['211', '214', '242']);
    const totalAssets = cashAndBank + receivables + inventory + fixedAndPrepaid;

    const payablesAndTax = sumPrefix(['331', '333', '334', '338'], true);
    const equityCapital = sumPrefix(['411', '421'], true);
    const currentNetProfit =
      sumPrefix(['511', '515', '711'], true) - sumPrefix(['521', '632', '635', '641', '642', '811']);
    const totalLiabilitiesAndEquity = payablesAndTax + equityCapital + currentNetProfit;

    return {
      cashAndBank,
      receivables,
      inventory,
      fixedAndPrepaid,
      totalAssets,
      payablesAndTax,
      equityCapital,
      currentNetProfit,
      totalLiabilitiesAndEquity,
      cashInOperating,
      cashOutOperating,
      netOperatingCash: cashInOperating - cashOutOperating,
      cashInvesting,
    };
  }, [state.glAccounts, state.journalEntries]);

  const handleExportBctcExcel = () => {
    const wb = XLSX.utils.book_new();
    const bsRows = [
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'A. TÀI SẢN NGẮN HẠN', 'Số tiền (VNĐ)': '' },
      { 'Chỉ tiêu Bảng Cân đối kế toán': '1. Tiền mặt & Tiền gửi ngân hàng (111, 112)', 'Số tiền (VNĐ)': financialStatements.cashAndBank },
      { 'Chỉ tiêu Bảng Cân đối kế toán': '2. Các khoản phải thu & Tạm ứng (131, 133, 141)', 'Số tiền (VNĐ)': financialStatements.receivables },
      { 'Chỉ tiêu Bảng Cân đối kế toán': '3. Hàng tồn kho (152, 155, 156)', 'Số tiền (VNĐ)': financialStatements.inventory },
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'B. TÀI SẢN DÀI HẠN (TSCĐ 211/214 & Trả trước 242)', 'Số tiền (VNĐ)': financialStatements.fixedAndPrepaid },
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'TỔNG CỘNG TÀI SẢN', 'Số tiền (VNĐ)': financialStatements.totalAssets },
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'C. NỢ PHẢI TRẢ (331, 333, 338)', 'Số tiền (VNĐ)': financialStatements.payablesAndTax },
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'D. VỐN CHỦ SỞ HỮU (411, 421)', 'Số tiền (VNĐ)': financialStatements.equityCapital },
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'Lợi nhuận chưa kết chuyển trong kỳ', 'Số tiền (VNĐ)': financialStatements.currentNetProfit },
      { 'Chỉ tiêu Bảng Cân đối kế toán': 'TỔNG NGUỒN VỐN', 'Số tiền (VNĐ)': financialStatements.totalLiabilitiesAndEquity },
    ];
    const cfRows = [
      { 'Dòng tiền (Cash Flow)': 'Tiền thu từ hoạt động kinh doanh', 'Số tiền (VNĐ)': financialStatements.cashInOperating },
      { 'Dòng tiền (Cash Flow)': 'Tiền chi hoạt động kinh doanh', 'Số tiền (VNĐ)': -financialStatements.cashOutOperating },
      { 'Dòng tiền (Cash Flow)': 'Lưu chuyển tiền thuần từ HĐKD', 'Số tiền (VNĐ)': financialStatements.netOperatingCash },
      { 'Dòng tiền (Cash Flow)': 'Lưu chuyển tiền từ HĐ Đầu tư TSCĐ', 'Số tiền (VNĐ)': financialStatements.cashInvesting },
      { 'Dòng tiền (Cash Flow)': 'Tiền và tương đương tiền cuối kỳ (111 + 112)', 'Số tiền (VNĐ)': financialStatements.cashAndBank },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bsRows), 'CanDoiKeToan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cfRows), 'LuuChuyenTienTe');
    XLSX.writeFile(wb, `ROAR_Coffee_BCTC_${closePeriod}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] font-medium underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {subTab === 'aging_offset' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* AR Aging 131 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Tuổi nợ Phải thu Khách hàng (AR 131)
                </h3>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {fmtVnd(agingReport.ar.buckets.total)}
                </span>
              </div>
              <div className="mb-3 grid grid-cols-4 gap-2 border-y border-slate-100 py-2 font-mono text-[11px] tabular-nums dark:border-slate-800">
                <div><div className="text-slate-500">Trong hạn</div><div className="font-semibold text-emerald-700 dark:text-emerald-400">{fmtVnd(agingReport.ar.buckets.current)}</div></div>
                <div><div className="text-slate-500">1–30 ngày</div><div className="font-semibold text-amber-700 dark:text-amber-400">{fmtVnd(agingReport.ar.buckets.d1_30)}</div></div>
                <div><div className="text-slate-500">31–90 ngày</div><div className="font-semibold text-orange-700 dark:text-orange-400">{fmtVnd(agingReport.ar.buckets.d31_60 + agingReport.ar.buckets.d61_90)}</div></div>
                <div><div className="text-slate-500">&gt;90 ngày</div><div className="font-semibold text-rose-600 dark:text-rose-400">{fmtVnd(agingReport.ar.buckets.d90_plus)}</div></div>
              </div>
              <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800/70">
                {agingReport.ar.items.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-1.5">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">{d.partnerName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{d.code} · Hạn {d.dueDate} · {d.bucket}</div>
                    </div>
                    <div className="font-mono font-semibold tabular-nums">{fmtVnd(d.remainingAmountVnd)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* AP Aging 331 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Tuổi nợ Phải trả Nhà cung cấp (AP 331)
                </h3>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {fmtVnd(agingReport.ap.buckets.total)}
                </span>
              </div>
              <div className="mb-3 grid grid-cols-4 gap-2 border-y border-slate-100 py-2 font-mono text-[11px] tabular-nums dark:border-slate-800">
                <div><div className="text-slate-500">Trong hạn</div><div className="font-semibold text-emerald-700 dark:text-emerald-400">{fmtVnd(agingReport.ap.buckets.current)}</div></div>
                <div><div className="text-slate-500">1–30 ngày</div><div className="font-semibold text-amber-700 dark:text-amber-400">{fmtVnd(agingReport.ap.buckets.d1_30)}</div></div>
                <div><div className="text-slate-500">31–90 ngày</div><div className="font-semibold text-orange-700 dark:text-orange-400">{fmtVnd(agingReport.ap.buckets.d31_60 + agingReport.ap.buckets.d61_90)}</div></div>
                <div><div className="text-slate-500">&gt;90 ngày</div><div className="font-semibold text-rose-600 dark:text-rose-400">{fmtVnd(agingReport.ap.buckets.d90_plus)}</div></div>
              </div>
              <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800/70">
                {agingReport.ap.items.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-1.5">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">{d.partnerName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{d.code} · Hạn {d.dueDate} · {d.bucket}</div>
                    </div>
                    <div className="font-mono font-semibold tabular-nums">{fmtVnd(d.remainingAmountVnd)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2-Way Debt Offset */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await callApi(
                '/api/erp/accounting/debt-offset',
                'POST',
                {
                  arId: offsetArId || openAr[0]?.id,
                  apId: offsetApId || openAp[0]?.id,
                  amountVnd: offsetAmount ? Number(offsetAmount) : undefined,
                },
                'Đã thực hiện bù trừ công nợ 2 chiều & sinh bút toán Nợ 331 / Có 131.'
              );
              setOffsetAmount('');
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ArrowLeftRight className="h-4 w-4 text-blue-600" />
              Bù trừ Công nợ 2 chiều (Nợ TK 331 / Có TK 131)
            </div>
            <div className="grid grid-cols-1 gap-2.5 text-xs md:grid-cols-4">
              <select value={offsetArId || openAr[0]?.id || ''} onChange={(e) => setOffsetArId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                {openAr.map((d) => (
                  <option key={d.id} value={d.id}>131: {d.code} — {d.partnerName} ({fmtVnd(d.remainingAmountVnd)})</option>
                ))}
              </select>
              <select value={offsetApId || openAp[0]?.id || ''} onChange={(e) => setOffsetApId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                {openAp.map((d) => (
                  <option key={d.id} value={d.id}>331: {d.code} — {d.partnerName} ({fmtVnd(d.remainingAmountVnd)})</option>
                ))}
              </select>
              <input
                type="number"
                value={offsetAmount}
                onChange={(e) => setOffsetAmount(e.target.value)}
                placeholder="Số tiền bù trừ (để trống = tối đa)"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy || !isManager || openAr.length === 0 || openAp.length === 0}
                className="h-9 rounded-lg bg-slate-900 font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                Thực hiện bù trừ 331/131
              </button>
            </div>
          </form>
        </div>
      )}

      {subTab === 'payment_runs' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Kiểm soát 3 chiều (PO ↔ Nhập kho ↔ Hóa đơn) & Chọn hóa đơn lập Bảng kê chi
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Chọn</th>
                    <th className="py-2 px-2 font-medium">Mã AP / NCC</th>
                    <th className="py-2 px-2 font-medium">Trạng thái 3-Way Match</th>
                    <th className="py-2 pl-2 text-right font-medium">Còn phải trả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {openAp.map((d) => {
                    const linkedRfq = rfqs.find((r) => r.code === d.sourceDocCode || r.apCode === d.code);
                    const matchText =
                      linkedRfq?.threeWayStatus === 'matched'
                        ? 'Đã khớp 3 chiều'
                        : linkedRfq?.threeWayStatus === 'discrepancy'
                          ? 'Lệch SL/Giá (Cần rà soát)'
                          : 'Chờ đối chiếu đủ GRN/HĐ';
                    return (
                      <tr key={d.id}>
                        <td className="py-2 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedApIds.includes(d.id)}
                            onChange={() =>
                              setSelectedApIds((prev) =>
                                prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                              )
                            }
                            className="h-4 w-4 accent-slate-900"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <div className="font-mono font-semibold text-slate-900 dark:text-white">{d.code} · {d.sourceDocCode}</div>
                          <div className="text-[11px] text-slate-500">{d.partnerName} · Hạn {d.dueDate}</div>
                        </td>
                        <td className="py-2 px-2 text-[11px]">
                          <span
                            className={
                              linkedRfq?.threeWayStatus === 'matched'
                                ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                : linkedRfq?.threeWayStatus === 'discrepancy'
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {matchText}
                          </span>
                        </td>
                        <td className="py-2 pl-2 text-right font-mono font-semibold tabular-nums">
                          {fmtVnd(d.remainingAmountVnd)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <select value={runVaultId} onChange={(e) => setRunVaultId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                {vaults.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} ({fmtVnd(v.currentBalanceVnd)})</option>
                ))}
              </select>
              <input value={runNote} onChange={(e) => setRunNote(e.target.value)} placeholder="Ghi chú đợt chi..." className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" />
              <button
                type="button"
                disabled={busy || selectedApIds.length === 0}
                onClick={async () => {
                  const ok = await callApi(
                    '/api/erp/accounting/payment-runs',
                    'POST',
                    { debtIds: selectedApIds, vaultId: runVaultId, note: runNote },
                    `Đã lập Bảng kê chi tiền gồm ${selectedApIds.length} khoản AP 331.`
                  );
                  if (ok) {
                    setSelectedApIds([]);
                    setRunNote('');
                  }
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                <Banknote className="h-3.5 w-3.5" /> Lập Bảng kê chi ({selectedApIds.length})
              </button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Bảng kê Đề nghị Thanh toán (Payment Runs · {paymentRuns.length})
            </h3>
            <div className="space-y-2.5">
              {paymentRuns.map((pr) => (
                <div key={pr.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{pr.code}</span>
                    <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{fmtVnd(pr.totalAmountVnd)}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {pr.vaultName} · {pr.debtCodes.join(', ')}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className={`text-[11px] font-semibold ${pr.status === 'executed' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                      {pr.status === 'executed' ? `Đã duyệt chi (${pr.journalCode})` : 'Chờ Giám đốc duyệt chi'}
                    </span>
                    {pr.status === 'draft' && isManager && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/erp/accounting/payment-runs/${pr.id}/execute`,
                            'POST',
                            {},
                            `Đã duyệt chi Bảng kê ${pr.code}, tất toán AP 331 & trừ quỹ ${pr.vaultName}.`
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Duyệt chi hàng loạt
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'prepaid_advances' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Prepaid Expenses TK 242 */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <CalendarClock className="h-4 w-4 text-blue-600" />
              Chi phí trả trước & Phân bổ định kỳ (TK 242)
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callApi(
                  '/api/erp/accounting/prepaid-expenses',
                  'POST',
                  {
                    title: prepTitle,
                    branchId: prepBranch,
                    expenseAccountCode: prepAcc,
                    totalAmountVnd: prepTotal,
                    totalMonths: prepMonths,
                  },
                  'Đã ghi nhận Chi phí trả trước TK 242.'
                );
                if (ok) setPrepTitle('');
              }}
              className="grid grid-cols-2 gap-2 text-xs"
            >
              <input value={prepTitle} onChange={(e) => setPrepTitle(e.target.value)} placeholder="Tên khoản trả trước (VD: Thuê mặt bằng 6 tháng)" className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              <select value={prepBranch} onChange={(e) => setPrepBranch(e.target.value)} className="h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <select value={prepAcc} onChange={(e) => setPrepAcc(e.target.value as '641' | '642')} className="h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                <option value="641">TK 641 (Chi phí bán hàng)</option>
                <option value="642">TK 642 (Chi phí QLDN)</option>
              </select>
              <input type="number" min={100000} step={1000000} value={prepTotal} onChange={(e) => setPrepTotal(Number(e.target.value))} placeholder="Tổng tiền" className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              <div className="flex gap-1.5">
                <input type="number" min={2} max={120} value={prepMonths} onChange={(e) => setPrepMonths(Number(e.target.value))} className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                <button type="submit" disabled={busy || !isManager} className="h-8 flex-1 rounded-lg bg-slate-900 font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900 cursor-pointer">
                  + Thêm TK 242
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs dark:divide-slate-800/70 dark:border-slate-800">
              {prepaids.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{p.title}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {p.code} · {p.branchName} · Đã PB {p.monthsAmortized}/{p.totalMonths} kỳ · Còn {fmtVnd(p.remainingAmountVnd)}
                    </div>
                  </div>
                  {p.status === 'active' && isManager ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/erp/accounting/prepaid-expenses/${p.id}/amortize`,
                          'POST',
                          { period: currentYm },
                          `Đã phân bổ kỳ ${currentYm}: Nợ ${p.expenseAccountCode} / Có 242 (${fmtVnd(p.monthlyAmountVnd)}).`
                        )
                      }
                      className="h-7 shrink-0 rounded bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                    >
                      Phân bổ {fmtVnd(p.monthlyAmountVnd)}
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Hoàn tất</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Employee Advances TK 141 */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Wallet className="h-4 w-4 text-amber-600" />
              Tạm ứng & Quyết toán Hoàn ứng Nhân viên (TK 141)
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callApi(
                  '/api/erp/accounting/advances',
                  'POST',
                  { employeeName: advEmp, department: advDept, purpose: advPurpose, advanceAmountVnd: advAmount },
                  `Đã lập phiếu tạm ứng TK 141 cho ${advEmp} (Nợ 141 / Có 111).`
                );
                if (ok) {
                  setAdvEmp('');
                  setAdvPurpose('');
                }
              }}
              className="grid grid-cols-2 gap-2 text-xs"
            >
              <input value={advEmp} onChange={(e) => setAdvEmp(e.target.value)} placeholder="Tên nhân viên tạm ứng" className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              <input value={advDept} onChange={(e) => setAdvDept(e.target.value)} placeholder="Bộ phận / Cửa hàng" className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" />
              <input value={advPurpose} onChange={(e) => setAdvPurpose(e.target.value)} placeholder="Nội dung (VD: Đi chợ mua nguyên liệu tươi)" className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              <input type="number" min={50000} step={100000} value={advAmount} onChange={(e) => setAdvAmount(Number(e.target.value))} className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              <button type="submit" disabled={busy} className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-slate-900 font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer">
                <Plus className="h-3.5 w-3.5" /> Cấp tạm ứng 141
              </button>
            </form>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs dark:divide-slate-800/70 dark:border-slate-800">
              {advances.map((a) => (
                <div key={a.id} className="space-y-1.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{a.code}</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200"> · {a.employeeName}</span>
                      <div className="text-[11px] text-slate-500">{a.purpose}</div>
                    </div>
                    <div className="text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {fmtVnd(a.advanceAmountVnd)}
                    </div>
                  </div>
                  {a.status === 'open' && isManager ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={settleDraft[a.id] ?? String(a.advanceAmountVnd)}
                        onChange={(e) => setSettleDraft((p) => ({ ...p, [a.id]: e.target.value }))}
                        placeholder="Thực chi theo chứng từ"
                        className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/erp/accounting/advances/${a.id}/settle`,
                            'POST',
                            { actualSpentVnd: Number(settleDraft[a.id] ?? a.advanceAmountVnd) },
                            `Đã quyết toán hoàn ứng ${a.code} & tất toán TK 141.`
                          )
                        }
                        className="h-7 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Quyết toán hoàn ứng
                      </button>
                    </div>
                  ) : (
                    <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      Đã quyết toán · Thực chi {fmtVnd(a.actualSpentVnd || 0)} ·{' '}
                      {(a.refundOrTopupVnd || 0) >= 0
                        ? `Thu hoàn ${fmtVnd(a.refundOrTopupVnd || 0)}`
                        : `Chi bổ sung ${fmtVnd(Math.abs(a.refundOrTopupVnd || 0))}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'closing_bctc' && (
        <div className="space-y-4">
          {/* Month-End Closing Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Scale className="h-4 w-4 text-emerald-600" />
                Kết chuyển Lãi / Lỗ cuối kỳ tự động (511/521/632/641/642 → 911 → 421)
              </h3>
              <p className="text-[11px] text-slate-500">
                Tự động sinh bút toán kết chuyển chuẩn TT200/TT133 và cập nhật Bảng Cân đối kế toán & Lưu chuyển tiền tệ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="month"
                value={closePeriod}
                onChange={(e) => setClosePeriod(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockAfterClose}
                  onChange={(e) => setLockAfterClose(e.target.checked)}
                  className="h-3.5 w-3.5 accent-slate-900"
                />
                <Lock className="h-3 w-3" /> Khóa sổ kỳ sau khi chạy
              </label>
              <button
                type="button"
                disabled={busy || !isManager}
                onClick={() =>
                  callApi(
                    '/api/erp/accounting/month-end-close',
                    'POST',
                    { period: closePeriod, lockAfterClose },
                    `Đã chạy kết chuyển cuối kỳ ${closePeriod} sang TK 911 → 421.`
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                Chạy kết chuyển kỳ {closePeriod}
              </button>
              <button
                type="button"
                onClick={handleExportBctcExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Xuất Excel BCTC
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Balance Sheet */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                Bảng Cân đối Kế toán rút gọn (Balance Sheet)
              </h4>
              <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800/70">
                <div className="flex justify-between py-2">
                  <span>Tiền mặt & Tiền gửi ngân hàng (111, 112)</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.cashAndBank)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>Phải thu, Thuế khấu trừ & Tạm ứng (131, 133, 141)</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.receivables)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>Hàng tồn kho & NVL (152, 155, 156)</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.inventory)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>TSCĐ (211/214) & Chi phí trả trước (242)</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.fixedAndPrepaid)}</span>
                </div>
                <div className="flex justify-between bg-slate-50 px-2 py-2 font-bold dark:bg-slate-800/50">
                  <span>TỔNG CỘNG TÀI SẢN</span>
                  <span className="font-mono tabular-nums">{fmtVnd(financialStatements.totalAssets)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>Nợ phải trả & Thuế (331, 333, 338)</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.payablesAndTax)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>Vốn chủ sở hữu & LN sau thuế (411, 421)</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.equityCapital)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>Lãi/Lỗ hoạt động chưa kết chuyển</span>
                  <span className="font-mono font-semibold tabular-nums">{fmtVnd(financialStatements.currentNetProfit)}</span>
                </div>
                <div className="flex justify-between bg-slate-50 px-2 py-2 font-bold dark:bg-slate-800/50">
                  <span>TỔNG NGUỒN VỐN</span>
                  <span className="font-mono tabular-nums">{fmtVnd(financialStatements.totalLiabilitiesAndEquity)}</span>
                </div>
              </div>
            </div>

            {/* Cash Flow & Closing History */}
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h4 className="mb-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                  Báo cáo Lưu chuyển Tiền tệ (Cash Flow Statement)
                </h4>
                <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800/70">
                  <div className="flex justify-between py-2">
                    <span>Tổng tiền thu hoạt động kinh doanh</span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      +{fmtVnd(financialStatements.cashInOperating)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span>Tổng tiền chi hoạt động kinh doanh</span>
                    <span className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                      -{fmtVnd(financialStatements.cashOutOperating)}
                    </span>
                  </div>
                  <div className="flex justify-between bg-slate-50 px-2 py-2 font-bold dark:bg-slate-800/50">
                    <span>Lưu chuyển tiền thuần từ HĐKD</span>
                    <span className="font-mono tabular-nums">{fmtVnd(financialStatements.netOperatingCash)}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span>Số dư Tiền & Tương đương tiền (111 + 112)</span>
                    <span className="font-mono font-bold tabular-nums">{fmtVnd(financialStatements.cashAndBank)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
                  Lịch sử Kỳ đã chạy Kết chuyển ({periodClosings.length})
                </h4>
                {periodClosings.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa có kỳ nào chạy kết chuyển tự động. Bấm nút ở trên để kết chuyển kỳ hiện tại.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800/70">
                    {periodClosings.map((pc) => (
                      <div key={pc.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-mono font-semibold text-slate-900 dark:text-white">
                            Kỳ {pc.period} · {pc.closingJournalCode}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            DT: {fmtVnd(pc.totalRevenueVnd)} · GV: {fmtVnd(pc.totalCogsVnd)} · {pc.lockedPeriod ? 'Đã khóa sổ' : 'Đang mở'}
                          </div>
                        </div>
                        <div className={`font-mono font-bold tabular-nums ${pc.netProfitVnd >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {fmtVnd(pc.netProfitVnd)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
