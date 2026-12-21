import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Download,
  Landmark,
  Plus,
  Printer,
  Scale,
  Search,
  Send,
  Store,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  ErpCashTransaction,
  ErpCashVault,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  printCashVoucherDocument,
  printStoreRemittanceDocument,
} from '../../utils/erpPrintDocuments';
import { CompactTabBar } from '../ui/CompactTabBar';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import { resolveTargetByCode } from './erpOrderLinkResolver';
import { ErpDocLink } from '../../utils/erpDirectLink';

interface ErpCashTreasuryPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  currentUserName?: string;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const VND_DENOMINATIONS = [
  500_000,
  200_000,
  100_000,
  50_000,
  20_000,
  10_000,
  5_000,
  2_000,
  1_000,
];

const BRANCH_TYPE_LABELS: Record<ErpCashVault['branchType'], string> = {
  hq_safe: 'Két Tổng Công ty',
  retail_drawer: 'Cửa hàng Bán lẻ',
  fnb_drawer: 'Chi nhánh F&B',
  bank_account: 'Tài khoản Ngân hàng',
};

const CATEGORY_LABELS: Record<ErpCashTransaction['category'], string> = {
  receipt_sales: 'Thu bán hàng POS / Quầy',
  receipt_ar: 'Thu công nợ Phải thu (131)',
  payment_ap: 'Chi trả NCC Phải trả (331)',
  payment_expense: 'Chi phí vận hành cửa hàng',
  remittance_out: 'Xuất két nộp Tổng Cty / NH',
  remittance_in: 'Nhận tiền nộp từ cửa hàng',
  shift_float: 'Gối đầu ca / Hoàn quỹ',
  variance_adj: 'Điều chỉnh kiểm kê chốt ca',
};

type CashTab = 'cashbook' | 'remittances' | 'shifts' | 'debts_cash';

export const ErpCashTreasuryPanel: React.FC<ErpCashTreasuryPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager,
  currentUserName = 'Thu ngân NEXO',
  onOpenDetail,
}) => {
  const [activeTab, setActiveTab] = useState<CashTab>('cashbook');
  const [selectedVaultId, setSelectedVaultId] = useState<string>('all');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add new store vault form (manager only)
  const [showAddVault, setShowAddVault] = useState(false);
  const [newVaultName, setNewVaultName] = useState('');
  const [newVaultType, setNewVaultType] = useState<ErpCashVault['branchType']>('retail_drawer');
  const [newVaultCustodian, setNewVaultCustodian] = useState('');
  const [newVaultOpening, setNewVaultOpening] = useState('2000000');
  const [newVaultFloat, setNewVaultFloat] = useState('2000000');

  // Cashbook quick receipt / payment form
  const [txDirection, setTxDirection] = useState<'in' | 'out'>('in');
  const [txVaultId, setTxVaultId] = useState<string>(state.cashVaults?.[1]?.id || state.cashVaults?.[0]?.id || 'vault_retail_q1');
  const [txCategory, setTxCategory] = useState<ErpCashTransaction['category']>('receipt_sales');
  const [txLinkedDebtId, setTxLinkedDebtId] = useState<string>('');
  const [txCounterparty, setTxCounterparty] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txFilterDir, setTxFilterDir] = useState<'all' | 'in' | 'out'>('all');
  const [txSearch, setTxSearch] = useState('');

  // Store remittance form
  const [remFromVaultId, setRemFromVaultId] = useState<string>('vault_retail_q1');
  const [remToVaultId, setRemToVaultId] = useState<string>('vault_hq');
  const [remChannel, setRemChannel] = useState<'hq_handover' | 'bank_deposit_cdm'>('hq_handover');
  const [remAmount, setRemAmount] = useState('');
  const [remBankRef, setRemBankRef] = useState('');
  const [remNote, setRemNote] = useState('');

  // Shift open / close & VND denomination counter
  const [openShiftVaultId, setOpenShiftVaultId] = useState<string>('vault_retail_q1');
  const [openShiftFloat, setOpenShiftFloat] = useState('2000000');
  const [closingShiftId, setClosingShiftId] = useState<string | null>(null);
  const [denomCounts, setDenomCounts] = useState<Record<number, number>>({});
  const [closeShiftNote, setCloseShiftNote] = useState('');

  // AR/AP inline cash settlement
  const [debtSettleVaultId, setDebtSettleVaultId] = useState<string>('vault_hq');
  const [debtCustomAmounts, setDebtCustomAmounts] = useState<Record<string, string>>({});

  const vaults = state.cashVaults || [];
  const transactions = state.cashTransactions || [];
  const shifts = state.cashShifts || [];
  const remittances = state.storeRemittances || [];
  const debts = state.debtEntries || [];

  const openDebtsAr = useMemo(
    () => debts.filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0),
    [debts]
  );
  const openDebtsAp = useMemo(
    () => debts.filter((d) => d.type === 'payable' && d.remainingAmountVnd > 0),
    [debts]
  );

  // KPI Aggregates
  const kpis = useMemo(() => {
    const cashOnHandTotal = vaults
      .filter((v) => v.accountCode === '111')
      .reduce((s, v) => s + v.currentBalanceVnd, 0);
    const storeDrawerCash = vaults
      .filter((v) => v.branchType === 'retail_drawer' || v.branchType === 'fnb_drawer')
      .reduce((s, v) => s + v.currentBalanceVnd, 0);
    const bankTotal = vaults
      .filter((v) => v.accountCode === '112')
      .reduce((s, v) => s + v.currentBalanceVnd, 0);
    const pendingRemList = remittances.filter((r) => r.status === 'pending_confirm');
    const pendingRemVnd = pendingRemList.reduce((s, r) => s + r.amountVnd, 0);
    const arTotal = openDebtsAr.reduce((s, d) => s + d.remainingAmountVnd, 0);
    const apTotal = openDebtsAp.reduce((s, d) => s + d.remainingAmountVnd, 0);
    return {
      cashOnHandTotal,
      storeDrawerCash,
      bankTotal,
      pendingRemCount: pendingRemList.length,
      pendingRemVnd,
      arTotal,
      apTotal,
    };
  }, [vaults, remittances, openDebtsAr, openDebtsAp]);

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (selectedVaultId !== 'all' && tx.vaultId !== selectedVaultId) return false;
      if (txFilterDir !== 'all' && tx.direction !== txFilterDir) return false;
      if (
        q &&
        !tx.code.toLowerCase().includes(q) &&
        !tx.counterpartyName.toLowerCase().includes(q) &&
        !tx.description.toLowerCase().includes(q) &&
        !(tx.linkedDebtCode || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, selectedVaultId, txFilterDir, txSearch]);

  const cashbookTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of filteredTx) {
      if (tx.direction === 'in') totalIn += tx.amountVnd;
      else totalOut += tx.amountVnd;
    }
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [filteredTx]);

  const openShifts = useMemo(() => shifts.filter((s) => s.status === 'open'), [shifts]);
  const closedShifts = useMemo(() => shifts.filter((s) => s.status === 'closed'), [shifts]);

  const countedDenomTotal = useMemo(
    () =>
      VND_DENOMINATIONS.reduce(
        (sum, denom) => sum + denom * Math.max(0, Number(denomCounts[denom]) || 0),
        0
      ),
    [denomCounts]
  );

  const runApi = async (
    url: string,
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không thể thực hiện thao tác quỹ.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: successMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP. Vui lòng thử lại.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await runApi(
      '/api/erp/cash/vaults',
      {
        name: newVaultName,
        branchType: newVaultType,
        custodianName: newVaultCustodian || currentUserName,
        openingBalanceVnd: Number(newVaultOpening) || 0,
        floatLimitVnd: Number(newVaultFloat) || 0,
      },
      `Đã tạo két quỹ mới "${newVaultName}".`
    );
    if (ok) {
      setNewVaultName('');
      setNewVaultCustodian('');
      setShowAddVault(false);
    }
  };

  const handleSelectLinkedDebt = (debtId: string) => {
    setTxLinkedDebtId(debtId);
    const found = debts.find((d) => d.id === debtId);
    if (found) {
      setTxCounterparty(found.partnerName);
      setTxAmount(String(found.remainingAmountVnd));
      setTxDescription(
        found.type === 'receivable'
          ? `Thu công nợ ${found.code} (${found.sourceDocCode})`
          : `Chi trả công nợ NCC ${found.code} (${found.sourceDocCode})`
      );
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount) || 0;
    if (amt <= 0) {
      setNotice({ type: 'err', text: 'Vui lòng nhập số tiền hợp lệ lớn hơn 0.' });
      return;
    }
    const ok = await runApi(
      '/api/erp/cash/transactions',
      {
        vaultId: txVaultId,
        direction: txDirection,
        category: txCategory,
        linkedDebtId: txLinkedDebtId || undefined,
        counterpartyName: txCounterparty,
        amountVnd: amt,
        description: txDescription,
      },
      `Đã lập ${txDirection === 'in' ? 'Phiếu Thu' : 'Phiếu Chi'} ${fmtVnd(amt)} và tự động ghi sổ Kế toán.`
    );
    if (ok) {
      setTxAmount('');
      setTxCounterparty('');
      setTxDescription('');
      setTxLinkedDebtId('');
    }
  };

  const handleSubmitRemittance = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(remAmount) || 0;
    if (amt <= 0) {
      setNotice({ type: 'err', text: 'Vui lòng nhập số tiền cửa hàng nộp về.' });
      return;
    }
    const ok = await runApi(
      '/api/erp/cash/remittances',
      {
        fromVaultId: remFromVaultId,
        toVaultId: remToVaultId,
        channel: remChannel,
        bankRefCode: remBankRef,
        amountVnd: amt,
        note: remNote,
      },
      `Đã lập Phiếu Nộp tiền ${fmtVnd(amt)} — đang chờ Thủ quỹ Tổng công ty xác nhận.`
    );
    if (ok) {
      setRemAmount('');
      setRemBankRef('');
      setRemNote('');
    }
  };

  const handleFillExcessCash = () => {
    const src = vaults.find((v) => v.id === remFromVaultId);
    if (!src) return;
    const excess = Math.max(0, src.currentBalanceVnd - src.floatLimitVnd);
    if (excess <= 0) {
      setNotice({
        type: 'err',
        text: `${src.name} hiện không có phần dư vượt định mức gối đầu (${fmtVnd(src.floatLimitVnd)}).`,
      });
      return;
    }
    setRemAmount(String(excess));
    setRemNote(
      `Nộp phần doanh thu vượt định mức gối đầu (${fmtVnd(src.floatLimitVnd)}) từ ${src.name}`
    );
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    await runApi(
      '/api/erp/cash/shifts/open',
      {
        vaultId: openShiftVaultId,
        openingFloatVnd: Number(openShiftFloat) || 0,
        cashierName: currentUserName,
      },
      'Đã mở ca thu ngân mới và ghi nhận tiền gối đầu két.'
    );
  };

  const handleCloseShift = async (shiftId: string, expectedCashVnd: number) => {
    const denoms = VND_DENOMINATIONS.map((d) => ({
      denomination: d,
      qty: Math.max(0, Number(denomCounts[d]) || 0),
    })).filter((x) => x.qty > 0);
    const counted = denoms.length > 0 ? countedDenomTotal : expectedCashVnd;
    const ok = await runApi(
      `/api/erp/cash/shifts/${shiftId}/close`,
      {
        denominations: denoms,
        countedCashVnd: counted,
        note: closeShiftNote,
      },
      `Đã chốt ca thu ngân — Thực đếm ${fmtVnd(counted)} (chênh lệch ${counted - expectedCashVnd >= 0 ? '+' : ''}${fmtVnd(counted - expectedCashVnd)}).`
    );
    if (ok) {
      setClosingShiftId(null);
      setDenomCounts({});
      setCloseShiftNote('');
    }
  };

  const handleExportCashbookExcel = () => {
    const rows = filteredTx.map((tx) => ({
      'Ngày': tx.date,
      'Mã Phiếu': tx.code,
      'Quỹ / Két chi nhánh': tx.vaultName,
      'Loại nghiệp vụ': CATEGORY_LABELS[tx.category],
      'Đối tượng Thu / Chi': tx.counterpartyName,
      'Chứng từ / Công nợ': tx.linkedDebtCode || tx.linkedDocCode || '',
      'Bút toán GL': tx.journalCode || '',
      'Tiền Thu (VNĐ)': tx.direction === 'in' ? tx.amountVnd : 0,
      'Tiền Chi (VNĐ)': tx.direction === 'out' ? tx.amountVnd : 0,
      'Số dư sau GD (VNĐ)': tx.balanceAfterVnd,
      'Diễn giải': tx.description,
      'Người lập': tx.actorName,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SoQuy_NEXO');
    XLSX.writeFile(wb, `ROAR_Coffee_SoQuy_ThuChi_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const storeDrawers = vaults.filter(
    (v) => v.branchType === 'retail_drawer' || v.branchType === 'fnb_drawer'
  );
  const hqAndBanks = vaults.filter(
    (v) => v.branchType === 'hq_safe' || v.branchType === 'bank_account'
  );

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* 4 Executive Treasury KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tổng Tồn Két Tiền mặt (TK 111)
          </div>
          <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {fmtVnd(kpis.cashOnHandTotal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Tại các cửa hàng: <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">{fmtVnd(kpis.storeDrawerCash)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tiền gửi Ngân hàng (TK 112)
          </div>
          <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {fmtVnd(kpis.bankTotal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Nhận VietQR & nộp tiền CDM
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tiền cửa hàng chờ Tổng Cty nhận
          </div>
          <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {fmtVnd(kpis.pendingRemVnd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {kpis.pendingRemCount > 0
              ? `${kpis.pendingRemCount} phiếu nộp chờ xác nhận`
              : 'Không có phiếu nộp tồn đọng'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Công nợ Phải thu (131) / Phải trả (331)
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono-num text-sm font-bold tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400">+{fmtVnd(kpis.arTotal)}</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-rose-600 dark:text-rose-400">-{fmtVnd(kpis.apTotal)}</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('debts_cash')}
            className="mt-1 text-[11px] font-medium text-slate-600 underline decoration-slate-300 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:text-white"
          >
            Thu – Chi công nợ ngay →
          </button>
        </div>
      </div>

      {/* Multi-Branch Cash Vaults Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Hệ thống Két Tiền mặt & Quỹ Tài khoản Chuỗi Chi nhánh
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn từng két để lọc sổ quỹ hoặc theo dõi cảnh báo cửa hàng vượt định mức tiền gối đầu
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateModule('accounting_gl')}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Scale className="h-3.5 w-3.5" />
              Sổ cái Kế toán
            </button>
            {isManager && (
              <button
                type="button"
                onClick={() => setShowAddVault((v) => !v)}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm Két chi nhánh
              </button>
            )}
          </div>
        </div>

        {showAddVault && isManager && (
          <form
            onSubmit={handleCreateVault}
            className="mt-3 grid grid-cols-1 gap-2.5 border-b border-slate-100 pb-3.5 sm:grid-cols-6 dark:border-slate-800"
          >
            <input
              type="text"
              required
              value={newVaultName}
              onChange={(e) => setNewVaultName(e.target.value)}
              placeholder="Tên két (VD: Két CH Bán lẻ Q7)"
              className="sm:col-span-2 h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={newVaultType}
              onChange={(e) => setNewVaultType(e.target.value as ErpCashVault['branchType'])}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="retail_drawer">Két Cửa hàng Bán lẻ</option>
              <option value="fnb_drawer">Két Chi nhánh F&B</option>
              <option value="hq_safe">Két Tổng Công ty</option>
              <option value="bank_account">Tài khoản Ngân hàng</option>
            </select>
            <input
              type="text"
              value={newVaultCustodian}
              onChange={(e) => setNewVaultCustodian(e.target.value)}
              placeholder="Thủ quỹ / CHT phụ trách"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              min={0}
              value={newVaultOpening}
              onChange={(e) => {
                setNewVaultOpening(e.target.value);
                setNewVaultFloat(e.target.value);
              }}
              placeholder="Gối đầu (đ)"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              Lưu két mới
            </button>
          </form>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setSelectedVaultId('all')}
            className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors cursor-pointer ${
              selectedVaultId === 'all'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-slate-50/50 text-slate-800 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Wallet className="h-3.5 w-3.5" />
              Tất cả Quỹ ({vaults.length})
            </div>
            <div className="mt-1.5 font-mono-num text-sm font-bold tabular-nums">
              {fmtVnd(kpis.cashOnHandTotal + kpis.bankTotal)}
            </div>
            <div
              className={`mt-0.5 text-[11px] ${
                selectedVaultId === 'all' ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500'
              }`}
            >
              Tiền mặt + Ngân hàng
            </div>
          </button>

          {vaults.map((v) => {
            const active = selectedVaultId === v.id;
            const isBranch = v.branchType === 'retail_drawer' || v.branchType === 'fnb_drawer';
            const excessVnd = isBranch ? Math.max(0, v.currentBalanceVnd - v.floatLimitVnd) : 0;
            const Icon =
              v.branchType === 'bank_account'
                ? Landmark
                : v.branchType === 'hq_safe'
                  ? Building2
                  : Store;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVaultId(v.id)}
                className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-100'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold truncate">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{v.name}</span>
                  </span>
                </div>
                <div className="mt-1.5 font-mono-num text-sm font-bold tabular-nums">
                  {fmtVnd(v.currentBalanceVnd)}
                </div>
                <div
                  className={`mt-0.5 text-[11px] truncate w-full ${
                    active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  TK {v.accountCode} · {BRANCH_TYPE_LABELS[v.branchType]}
                </div>
                {excessVnd > 0 && (
                  <div
                    className={`mt-1 text-[11px] font-medium ${
                      active ? 'text-amber-300 dark:text-amber-700' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    Dư nộp: {fmtVnd(excessVnd)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workspace Tabs */}
      <CompactTabBar<CashTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: 'cashbook',
            label: 'Sổ quỹ Thu – Chi',
            count: filteredTx.length,
            icon: Banknote,
          },
          {
            id: 'remittances',
            label: 'Nộp tiền Cửa hàng',
            count: kpis.pendingRemCount,
            icon: Send,
          },
          {
            id: 'shifts',
            label: 'Chốt ca & Kiểm đếm tiền',
            count: openShifts.length,
            icon: Calculator,
          },
          {
            id: 'debts_cash',
            label: 'Thu – Chi Công nợ (131/331)',
            count: openDebtsAr.length + openDebtsAp.length,
            icon: Scale,
          },
        ]}
      />

      {/* ================================================================= */}
      {/* TAB 1: SỔ QUỸ THU - CHI (CASHBOOK & RECEIPT/PAYMENT VOUCHER)      */}
      {/* ================================================================= */}
      {activeTab === 'cashbook' && (
        <div className="space-y-4">
          {/* Quick Receipt / Payment Form */}
          <form
            onSubmit={handleCreateTransaction}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Lập Phiếu Thu / Phiếu Chi nhanh (Tự cập nhật Két & Sổ cái Kế toán)
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setTxDirection('in');
                    setTxCategory('receipt_sales');
                    setTxLinkedDebtId('');
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    txDirection === 'in'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                  Phiếu Thu (Tiền vào)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxDirection('out');
                    setTxCategory('payment_expense');
                    setTxLinkedDebtId('');
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    txDirection === 'out'
                      ? 'bg-rose-700 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  Phiếu Chi (Tiền ra)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Két / Tài khoản thực hiện
                </label>
                <select
                  value={txVaultId}
                  onChange={(e) => setTxVaultId(e.target.value)}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {vaults.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({fmtVnd(v.currentBalanceVnd)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Loại nghiệp vụ quỹ
                </label>
                <select
                  value={txCategory}
                  onChange={(e) => {
                    setTxCategory(e.target.value as ErpCashTransaction['category']);
                    setTxLinkedDebtId('');
                  }}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {txDirection === 'in' ? (
                    <>
                      <option value="receipt_sales">Thu bán hàng tại cửa hàng / F&B (TK 511)</option>
                      <option value="receipt_ar">Thu công nợ Phải thu Khách hàng (TK 131)</option>
                      <option value="shift_float">Cấp bổ sung tiền gối đầu két</option>
                    </>
                  ) : (
                    <>
                      <option value="payment_expense">Chi phí vận hành cửa hàng (đá, chợ, điện, ship)</option>
                      <option value="payment_ap">Chi trả công nợ Phải trả NCC (TK 331)</option>
                    </>
                  )}
                </select>
              </div>

              {(txCategory === 'receipt_ar' || txCategory === 'payment_ap') ? (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    {txCategory === 'receipt_ar'
                      ? 'Chọn khoản Công nợ Phải thu (TK 131) cần trừ'
                      : 'Chọn khoản Công nợ Phải trả NCC (TK 331) cần chi'}
                  </label>
                  <select
                    value={txLinkedDebtId}
                    onChange={(e) => handleSelectLinkedDebt(e.target.value)}
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">-- Không liên kết / Nhập tự do --</option>
                    {(txCategory === 'receipt_ar' ? openDebtsAr : openDebtsAp).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} · {d.partnerName} · Còn lại {fmtVnd(d.remainingAmountVnd)} ({d.sourceDocCode})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      {txDirection === 'in' ? 'Người nộp / Khách hàng' : 'Người nhận / Đơn vị chi'}
                    </label>
                    <input
                      type="text"
                      required
                      value={txCounterparty}
                      onChange={(e) => setTxCounterparty(e.target.value)}
                      placeholder={
                        txDirection === 'in' ? 'VD: Khách lẻ ca chiều CH Q1' : 'VD: Chợ đầu mối / Điện lực'
                      }
                      className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Số tiền (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="VD: 1500000"
                      className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              {(txCategory === 'receipt_ar' || txCategory === 'payment_ap') && (
                <div>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="Số tiền thu/chi (VNĐ)"
                    className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
              <input
                type="text"
                required
                value={txDescription}
                onChange={(e) => setTxDescription(e.target.value)}
                placeholder="Diễn giải chi tiết lý do thu / chi..."
                className={`${
                  txCategory === 'receipt_ar' || txCategory === 'payment_ap'
                    ? 'sm:col-span-2'
                    : 'sm:col-span-3'
                } h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950`}
              />
              <button
                type="submit"
                disabled={busy}
                className={`inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap cursor-pointer ${
                  txDirection === 'in'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {busy
                  ? 'Đang ghi sổ...'
                  : txDirection === 'in'
                    ? 'Lập Phiếu Thu & Ghi sổ'
                    : 'Lập Phiếu Chi & Ghi sổ'}
              </button>
            </div>
          </form>

          {/* Cashbook Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 p-3.5 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Sổ quỹ chi tiết ({filteredTx.length})
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500">
                  Tổng Thu:{' '}
                  <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
                    +{fmtVnd(cashbookTotals.totalIn)}
                  </strong>
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500">
                  Tổng Chi:{' '}
                  <strong className="font-mono-num text-rose-600 dark:text-rose-400">
                    -{fmtVnd(cashbookTotals.totalOut)}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
                  {(['all', 'in', 'out'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setTxFilterDir(dir)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        txFilterDir === dir
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {dir === 'all' ? 'Tất cả' : dir === 'in' ? 'Phiếu Thu' : 'Phiếu Chi'}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Tìm mã phiếu, đối tác..."
                    className="h-8.5 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportCashbookExcel}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Xuất Excel
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5">Ngày / Mã phiếu</th>
                    <th className="px-3.5 py-2.5">Két / Quỹ chi nhánh</th>
                    <th className="px-3.5 py-2.5">Đối tác & Diễn giải</th>
                    <th className="px-3.5 py-2.5 text-right">Thu (+)</th>
                    <th className="px-3.5 py-2.5 text-right">Chi (-)</th>
                    <th className="px-3.5 py-2.5 text-right">Tồn sau GD</th>
                    <th className="px-3.5 py-2.5 text-right">In A4</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredTx.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        Chưa có phát sinh thu chi nào phù hợp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredTx.map((tx) => (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-3.5 py-2.5 align-top">
                          <button
                            type="button"
                            onClick={() => onOpenDetail?.({ type: 'cash', id: tx.id })}
                            className="font-mono-num font-bold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-sky-700 cursor-pointer dark:text-white dark:hover:text-sky-400"
                          >
                            {tx.code}
                          </button>
                          <div className="font-mono-num text-[11px] text-slate-500">
                            {tx.date}
                            {tx.journalCode && (() => {
                              const je = (state.journalEntries || []).find(
                                (j) => j.code === tx.journalCode
                              );
                              return je && onOpenDetail ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenDetail({ type: 'journal', id: je.id })}
                                  className="ml-1 font-semibold text-emerald-700 hover:underline cursor-pointer dark:text-emerald-400"
                                >
                                  · {tx.journalCode}
                                </button>
                              ) : (
                                ` · ${tx.journalCode}`
                              );
                            })()}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-top">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {tx.vaultName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {CATEGORY_LABELS[tx.category]}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-top max-w-xs">
                          <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                            <span>{tx.counterpartyName}</span>
                            {tx.linkedDebtCode && (() => {
                              const linkedDebt = (state.debtEntries || []).find(
                                (d) => d.code === tx.linkedDebtCode
                              );
                              const originOrder = linkedDebt?.sourceDocCode
                                ? resolveTargetByCode(state, linkedDebt.sourceDocCode)
                                : null;
                              return (
                                <>
                                  {linkedDebt && onOpenDetail ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenDetail({ type: 'debt', id: linkedDebt.id })}
                                      className="font-mono-num text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                                    >
                                      ({tx.linkedDebtCode})
                                    </button>
                                  ) : (
                                    <span className="font-mono-num text-[11px] text-sky-700 dark:text-sky-400">
                                      ({tx.linkedDebtCode})
                                    </span>
                                  )}
                                  {originOrder && onOpenDetail && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenDetail(originOrder.target)}
                                      className="font-mono-num text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer dark:text-indigo-400"
                                    >
                                      ← {originOrder.code}
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                          <div className="text-[11px] text-slate-500 line-clamp-2">
                            {tx.description} · {tx.actorName}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-top text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {tx.direction === 'in' ? `+${fmtVnd(tx.amountVnd)}` : '—'}
                        </td>
                        <td className="px-3.5 py-2.5 align-top text-right font-mono-num font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          {tx.direction === 'out' ? `-${fmtVnd(tx.amountVnd)}` : '—'}
                        </td>
                        <td className="px-3.5 py-2.5 align-top text-right font-mono-num font-medium tabular-nums text-slate-700 dark:text-slate-300">
                          {fmtVnd(tx.balanceAfterVnd)}
                        </td>
                        <td className="px-3.5 py-2.5 align-top text-right">
                          <button
                            type="button"
                            onClick={() => printCashVoucherDocument(tx)}
                            title="In Phiếu Thu / Chi chuẩn A4"
                            className="inline-flex h-7.5 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            <Printer className="h-3 w-3" />
                            In
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: NỘP TIỀN CỬA HÀNG VỀ TỔNG CÔNG TY / NGÂN HÀNG              */}
      {/* ================================================================= */}
      {activeTab === 'remittances' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSubmitRemittance}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Lập Phiếu Nộp tiền Doanh thu Cửa hàng về Tổng công ty / Ngân hàng
                </h4>
                <p className="text-[11px] text-slate-500">
                  Tiền sẽ trừ ngay khỏi két cửa hàng và chuyển sang trạng thái chờ Thủ quỹ Tổng xác nhận nhập quỹ (TK 111 / 112)
                </p>
              </div>
              <button
                type="button"
                onClick={handleFillExcessCash}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap cursor-pointer dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
              >
                <Banknote className="h-3.5 w-3.5" />
                Điền nhanh phần dư vượt gối đầu
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Từ Két cửa hàng
                </label>
                <select
                  value={remFromVaultId}
                  onChange={(e) => setRemFromVaultId(e.target.value)}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(storeDrawers.length > 0 ? storeDrawers : vaults).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (Tồn: {fmtVnd(v.currentBalanceVnd)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Nộp về Quỹ / Tài khoản đích
                </label>
                <select
                  value={remToVaultId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setRemToVaultId(nextId);
                    const target = vaults.find((v) => v.id === nextId);
                    if (target?.branchType === 'bank_account') setRemChannel('bank_deposit_cdm');
                    else setRemChannel('hq_handover');
                  }}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(hqAndBanks.length > 0 ? hqAndBanks : vaults).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (TK {v.accountCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Hình thức bàn giao
                </label>
                <select
                  value={remChannel}
                  onChange={(e) =>
                    setRemChannel(e.target.value as 'hq_handover' | 'bank_deposit_cdm')
                  }
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="hq_handover">Bàn giao tiền mặt Thủ quỹ Tổng</option>
                  <option value="bank_deposit_cdm">Nộp tiền mặt quầy / CDM Ngân hàng</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Số tiền nộp (VNĐ)
                </label>
                <input
                  type="number"
                  min={1000}
                  required
                  value={remAmount}
                  onChange={(e) => setRemAmount(e.target.value)}
                  placeholder="VD: 10000000"
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <input
                type="text"
                value={remBankRef}
                onChange={(e) => setRemBankRef(e.target.value)}
                placeholder="Mã giao dịch CDM / Số biên lai NH (nếu có)"
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={remNote}
                onChange={(e) => setRemNote(e.target.value)}
                placeholder="Ghi chú bàn giao (VD: Doanh thu ca sáng + tối ngày...)"
                className="sm:col-span-2 h-9.5 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Send className="h-3.5 w-3.5" />
                {busy ? 'Đang gửi...' : 'Gửi Phiếu Nộp tiền'}
              </button>
            </div>
          </form>

          {/* Store Remittance Approval Queue */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
              Danh sách Phiếu Nộp tiền Cửa hàng ({remittances.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {remittances.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Chưa có phiếu nộp tiền nào từ các chi nhánh.
                </div>
              ) : (
                remittances.map((rem) => {
                  const statusText =
                    rem.status === 'confirmed'
                      ? 'Đã xác nhận nhập quỹ'
                      : rem.status === 'rejected'
                        ? 'Đã từ chối — Hoàn két'
                        : 'Chờ Thủ quỹ Tổng xác nhận';
                  const statusTone =
                    rem.status === 'confirmed'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : rem.status === 'rejected'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400';

                  return (
                    <div
                      key={rem.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                            {rem.code}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className={`font-semibold ${statusTone}`}>{statusText}</span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono-num text-slate-500">{rem.date}</span>
                          {rem.journalCode && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono-num text-slate-600 dark:text-slate-300">
                                {rem.journalCode}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-slate-800 dark:text-slate-200 font-medium">
                          {rem.fromVaultName} → {rem.toVaultName}
                          <span className="ml-2 text-slate-500 font-normal">
                            ({rem.channel === 'bank_deposit_cdm' ? 'Nộp Ngân hàng / CDM' : 'Bàn giao trực tiếp'})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Người nộp: {rem.submittedBy}
                          {rem.bankRefCode ? ` · Mã NH: ${rem.bankRefCode}` : ''}
                          {rem.note ? ` · ${rem.note}` : ''}
                          {rem.confirmedBy ? ` · Xử lý bởi: ${rem.confirmedBy}` : ''}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="font-mono-num text-base font-bold tabular-nums text-slate-900 dark:text-white mr-2">
                          {fmtVnd(rem.amountVnd)}
                        </div>

                        {rem.status === 'pending_confirm' && isManager && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runApi(
                                  `/api/erp/cash/remittances/${rem.id}/confirm`,
                                  {},
                                  `Đã xác nhận nhận đủ ${fmtVnd(rem.amountVnd)} từ ${rem.fromVaultName} và ghi sổ Kế toán.`
                                )
                              }
                              className="inline-flex h-8.5 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Xác nhận đã nhận tiền
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runApi(
                                  `/api/erp/cash/remittances/${rem.id}/reject`,
                                  { reason: 'Kiểm đếm không khớp, hoàn trả két cửa hàng kiểm tra lại' },
                                  `Đã từ chối ${rem.code} và hoàn trả ${fmtVnd(rem.amountVnd)} về ${rem.fromVaultName}.`
                                )
                              }
                              className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Hoàn két
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => printStoreRemittanceDocument(rem)}
                          className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          In Biên bản
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CHỐT CA THU NGÂN & KIỂM ĐẾM MỆNH GIÁ TIỀN MẶT              */}
      {/* ================================================================= */}
      {activeTab === 'shifts' && (
        <div className="space-y-4">
          {/* Open New Shift Bar */}
          <form
            onSubmit={handleOpenShift}
            className="flex flex-wrap items-end gap-2.5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Mở ca thu ngân mới cho Két cửa hàng
              </label>
              <select
                value={openShiftVaultId}
                onChange={(e) => {
                  setOpenShiftVaultId(e.target.value);
                  const found = vaults.find((v) => v.id === e.target.value);
                  if (found) setOpenShiftFloat(String(found.floatLimitVnd || found.currentBalanceVnd));
                }}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {vaults
                  .filter((v) => v.accountCode === '111')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (Hiện tồn: {fmtVnd(v.currentBalanceVnd)})
                    </option>
                  ))}
              </select>
            </div>
            <div className="w-44">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Tiền gối đầu đầu ca (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                value={openShiftFloat}
                onChange={(e) => setOpenShiftFloat(e.target.value)}
                className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <Clock className="h-3.5 w-3.5" />
              Mở ca thu ngân
            </button>
          </form>

          {/* Active Open Shifts + VND Denomination Cash Counter */}
          <div className="space-y-3">
            {openShifts.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                Hiện không có ca thu ngân nào đang mở. Hãy chọn két cửa hàng phía trên để mở ca mới.
              </div>
            ) : (
              openShifts.map((shift) => {
                const vault = vaults.find((v) => v.id === shift.vaultId);
                const liveExpected = vault ? vault.currentBalanceVnd : shift.expectedCashVnd;
                const isCounting = closingShiftId === shift.id;
                const liveVariance = countedDenomTotal - liveExpected;

                return (
                  <div
                    key={shift.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                            {shift.code}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Đang mở ca
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {shift.vaultName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Thu ngân: {shift.cashierName} · Mở ca lúc{' '}
                          {new Date(shift.openedAt).toLocaleString('vi-VN')}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (isCounting) {
                            setClosingShiftId(null);
                          } else {
                            setClosingShiftId(shift.id);
                            setDenomCounts({});
                            setCloseShiftNote('');
                          }
                        }}
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        {isCounting ? 'Ẩn bảng kiểm đếm' : 'Kiểm đếm mệnh giá & Chốt ca'}
                      </button>
                    </div>

                    {/* Shift Formula Breakdown */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">Tiền đầu ca</div>
                        <div className="font-mono-num font-semibold tabular-nums text-slate-900 dark:text-white">
                          {fmtVnd(shift.openingFloatVnd)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Thu bán hàng & Nợ (+)</div>
                        <div className="font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          +{fmtVnd(shift.cashSalesInVnd + shift.arCollectedVnd)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Chi tại quầy (-)</div>
                        <div className="font-mono-num font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          -{fmtVnd(shift.cashOutExpenseVnd)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Đã nộp trong ca (-)</div>
                        <div className="font-mono-num font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                          -{fmtVnd(shift.remittedInShiftVnd)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Tồn két lý thuyết</div>
                        <div className="font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {fmtVnd(liveExpected)}
                        </div>
                      </div>
                    </div>

                    {/* Interactive VND Denomination Counting Matrix */}
                    {isCounting && (
                      <div className="border-t border-slate-100 pt-3.5 space-y-3 dark:border-slate-800">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          Bảng kiểm đếm tiền mặt thực tế trong két theo mệnh giá VNĐ
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                          {VND_DENOMINATIONS.map((denom) => {
                            const qty = denomCounts[denom] || 0;
                            return (
                              <div
                                key={denom}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono-num text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                                    {denom.toLocaleString('vi-VN')}đ
                                  </div>
                                  <div className="font-mono-num text-[10px] tabular-nums text-slate-500">
                                    = {fmtVnd(denom * qty)}
                                  </div>
                                </div>
                                <input
                                  type="number"
                                  min={0}
                                  value={qty || ''}
                                  onChange={(e) =>
                                    setDenomCounts((prev) => ({
                                      ...prev,
                                      [denom]: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  placeholder="0 tờ"
                                  className="h-8 w-16 rounded-md border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">
                          <div className="flex flex-wrap items-center gap-4">
                            <div>
                              <span className="text-slate-500">Thực đếm theo mệnh giá: </span>
                              <strong className="font-mono-num text-sm tabular-nums text-slate-900 dark:text-white">
                                {fmtVnd(countedDenomTotal)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Chênh lệch với lý thuyết: </span>
                              <strong
                                className={`font-mono-num text-sm tabular-nums ${
                                  countedDenomTotal === 0
                                    ? 'text-slate-500'
                                    : liveVariance === 0
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : liveVariance < 0
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {countedDenomTotal === 0
                                  ? 'Chưa nhập số tờ (sẽ chốt khớp 100%)'
                                  : liveVariance === 0
                                    ? 'Khớp quỹ 100% (0 đ)'
                                    : liveVariance < 0
                                      ? `Thiếu két ${fmtVnd(Math.abs(liveVariance))} (Nợ 1381/Có 111)`
                                      : `Thừa két +${fmtVnd(liveVariance)} (Nợ 111/Có 3381)`}
                              </strong>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={closeShiftNote}
                              onChange={(e) => setCloseShiftNote(e.target.value)}
                              placeholder="Ghi chú bàn giao ca..."
                              className="h-8.5 w-52 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCloseShift(shift.id, liveExpected)}
                              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Xác nhận Chốt ca
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Closed Shift Archive */}
          {closedShifts.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
                Lịch sử Chốt ca Thu ngân ({closedShifts.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {closedShifts.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <div>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                        {s.code}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {s.vaultName}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-slate-500">{s.cashierName}</span>
                      {s.varianceJournalCode && (
                        <span className="ml-2 font-mono-num text-[11px] text-amber-700 dark:text-amber-400">
                          ({s.varianceJournalCode})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono-num tabular-nums">
                      <span className="text-slate-500">
                        Thực đếm: <strong className="text-slate-900 dark:text-white">{fmtVnd(s.countedCashVnd || 0)}</strong>
                      </span>
                      <span
                        className={
                          (s.varianceVnd || 0) === 0
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-rose-600 dark:text-rose-400 font-semibold'
                        }
                      >
                        Lệch: {(s.varianceVnd || 0) >= 0 ? '+' : ''}
                        {fmtVnd(s.varianceVnd || 0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: THU - CHI CÔNG NỢ PHẢI THU (131) & PHẢI TRẢ (331)          */}
      {/* ================================================================= */}
      {activeTab === 'debts_cash' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Chọn quỹ thực hiện thu / chi công nợ trực tiếp (tự động trừ Sổ công nợ 131/331, cập nhật đơn SO/PO & ghi Sổ quỹ):
            </div>
            <select
              value={debtSettleVaultId}
              onChange={(e) => setDebtSettleVaultId(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
            >
              {vaults.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — Tồn: {fmtVnd(v.currentBalanceVnd)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Receivable AR TK 131 */}
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Công nợ Phải thu Khách hàng (TK 131) · {openDebtsAr.length} khoản
                </div>
                <div className="font-mono-num text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  +{fmtVnd(kpis.arTotal)}
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {openDebtsAr.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Không còn khoản công nợ phải thu nào tồn đọng.
                  </div>
                ) : (
                  openDebtsAr.map((d) => {
                    const customVal = debtCustomAmounts[d.id] ?? String(d.remainingAmountVnd);
                    return (
                      <div key={d.id} className="p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {d.partnerName}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 font-mono-num text-[11px] text-slate-500">
                              <ErpDocLink
                                code={d.code}
                                target={{ type: 'debt', id: d.id }}
                                fallbackModule="accounting_gl"
                                className="text-[11px]"
                              />
                              <span>·</span>
                              <ErpDocLink code={d.sourceDocCode} fallbackModule="sales_fmcg" className="text-[11px]" />
                              <span>· Hạn: {d.dueDate}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                              {fmtVnd(d.remainingAmountVnd)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Đã thu {fmtVnd(d.paidAmountVnd)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1000}
                            max={d.remainingAmountVnd}
                            value={customVal}
                            onChange={(e) =>
                              setDebtCustomAmounts((prev) => ({ ...prev, [d.id]: e.target.value }))
                            }
                            className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runApi(
                                '/api/erp/cash/transactions',
                                {
                                  vaultId: debtSettleVaultId,
                                  direction: 'in',
                                  category: 'receipt_ar',
                                  linkedDebtId: d.id,
                                  amountVnd: Number(customVal) || d.remainingAmountVnd,
                                },
                                `Đã thu ${fmtVnd(Number(customVal) || d.remainingAmountVnd)} công nợ ${d.code} vào quỹ.`
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                            Thu tiền vào két
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Payable AP TK 331 */}
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Công nợ Phải trả Nhà cung cấp (TK 331) · {openDebtsAp.length} khoản
                </div>
                <div className="font-mono-num text-xs font-bold text-rose-600 dark:text-rose-400">
                  -{fmtVnd(kpis.apTotal)}
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {openDebtsAp.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Không còn khoản công nợ phải trả nhà cung cấp nào.
                  </div>
                ) : (
                  openDebtsAp.map((d) => {
                    const customVal = debtCustomAmounts[d.id] ?? String(d.remainingAmountVnd);
                    return (
                      <div key={d.id} className="p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {d.partnerName}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 font-mono-num text-[11px] text-slate-500">
                              <ErpDocLink
                                code={d.code}
                                target={{ type: 'debt', id: d.id }}
                                fallbackModule="accounting_gl"
                                className="text-[11px]"
                              />
                              <span>·</span>
                              <ErpDocLink code={d.sourceDocCode} fallbackModule="procurement_rfq" className="text-[11px]" />
                              <span>· Hạn: {d.dueDate}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                              {fmtVnd(d.remainingAmountVnd)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Đã trả {fmtVnd(d.paidAmountVnd)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1000}
                            max={d.remainingAmountVnd}
                            value={customVal}
                            onChange={(e) =>
                              setDebtCustomAmounts((prev) => ({ ...prev, [d.id]: e.target.value }))
                            }
                            className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runApi(
                                '/api/erp/cash/transactions',
                                {
                                  vaultId: debtSettleVaultId,
                                  direction: 'out',
                                  category: 'payment_ap',
                                  linkedDebtId: d.id,
                                  amountVnd: Number(customVal) || d.remainingAmountVnd,
                                },
                                `Đã chi trả ${fmtVnd(Number(customVal) || d.remainingAmountVnd)} công nợ NCC ${d.code}.`
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            Chi trả từ quỹ
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
