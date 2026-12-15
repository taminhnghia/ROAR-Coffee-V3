import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import type { B2BCreditAccountRecord, B2BVatRequestRecord } from '../lib/staticProSuiteRuntime';

export const B2BCreditVatPortal: React.FC = () => {
  const { t } = useI18n();
  const { apiFetch, formatPrice, user, showToast } = useStore();
  const isAdmin = user?.role === 'admin';

  const [accounts, setAccounts] = useState<B2BCreditAccountRecord[]>([]);
  const [vatRequests, setVatRequests] = useState<B2BVatRequestRecord[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'credit' | 'vat'>('credit');
  const [loading, setLoading] = useState(true);

  // VAT Request Form
  const [vatForm, setVatForm] = useState({
    orderNumber: '',
    companyName: '',
    taxId: '',
    companyAddress: '',
    recipientEmail: user?.email || '',
    amountVnd: '',
    notes: '',
  });

  // Admin quick entry states
  const [showNewAccount, setShowNewAccount] = useState(false);
  const [newAcc, setNewAcc] = useState({
    companyName: '',
    taxId: '',
    contactName: '',
    contactEmail: '',
    phone: '',
    paymentTerms: 'Net 30',
    creditLimitVnd: '50000000',
  });
  const [ledgerAmt, setLedgerAmt] = useState('');
  const [ledgerRef, setLedgerRef] = useState('');
  const [ledgerNote, setLedgerNote] = useState('');
  const [ledgerType, setLedgerType] = useState<'payment' | 'invoice'>('payment');
  const [showVietQrPay, setShowVietQrPay] = useState(false);
  const [vietQrDataUrl, setVietQrDataUrl] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/b2b-credit');
      const data = await res.json();
      const accs: B2BCreditAccountRecord[] = Array.isArray(data.accounts) ? data.accounts : [];
      setAccounts(accs);
      setVatRequests(Array.isArray(data.vatRequests) ? data.vatRequests : []);
      if (accs.length > 0) {
        setSelectedAccountId((prev) => (prev && accs.some((a) => a.id === prev) ? prev : accs[0].id));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null,
    [accounts, selectedAccountId]
  );

  useEffect(() => {
    if (!showVietQrPay || !activeAccount || activeAccount.used_credit_vnd <= 0) {
      setVietQrDataUrl('');
      return;
    }
    const memo = `TT CONG NO ${activeAccount.account_code} MST ${activeAccount.tax_id || 'ROAR'}`.trim();
    const payload = `ROAR-B2B-VIETQR|VCB|${activeAccount.used_credit_vnd}VND|${memo}`;
    QRCode.toDataURL(payload, { width: 220, margin: 1 })
      .then((url) => setVietQrDataUrl(url))
      .catch(() => setVietQrDataUrl(''));
  }, [showVietQrPay, activeAccount]);

  const handleExportLedgerCsv = () => {
    if (!activeAccount) return;
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Tài khoản công nợ', activeAccount.account_code, 'Công ty', activeAccount.company_name],
      ['Mã số thuế', activeAccount.tax_id || '', 'Điều khoản', activeAccount.payment_terms],
      ['Hạn mức (VND)', activeAccount.credit_limit_vnd, 'Công nợ hiện tại (VND)', activeAccount.used_credit_vnd],
      [],
      ['Ngày', 'Số chứng từ', 'Diễn giải', 'Phát sinh (VND)'],
      ...activeAccount.ledger.map((r) => [r.date, r.ref, r.note, r.amountVnd]),
    ];
    const csv = '\uFEFF' + rows.map((line) => line.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-CongNo-${activeAccount.account_code}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t(`Đã xuất sổ công nợ ${activeAccount.account_code} (.CSV cho Excel/Kế toán).`, `Exported ${activeAccount.account_code} ledger CSV.`));
  };

  const handleAutoFillVatFromAccount = () => {
    if (!activeAccount) return;
    setVatForm((prev) => ({
      ...prev,
      companyName: activeAccount.company_name || prev.companyName,
      taxId: activeAccount.tax_id || prev.taxId,
      recipientEmail: activeAccount.contact_email || prev.recipientEmail,
      amountVnd: activeAccount.used_credit_vnd > 0 ? String(activeAccount.used_credit_vnd) : prev.amountVnd,
      orderNumber: activeAccount.ledger?.[0]?.ref || prev.orderNumber,
    }));
    showToast(t(`Đã điền nhanh thông tin pháp nhân từ ${activeAccount.account_code}.`, `Auto-filled legal info from ${activeAccount.account_code}.`));
  };

  const handleSubmitVat = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/b2b-credit/vat-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...vatForm,
        amountVnd: Number(String(vatForm.amountVnd).replace(/[^0-9]/g, '') || 0),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || t('Không thể gửi yêu cầu xuất hóa đơn VAT.', 'Failed to submit VAT request.'));
      return;
    }
    showToast(t(`Đã tiếp nhận yêu cầu VAT ${data.vatRequest.request_code}`, `Submitted VAT request ${data.vatRequest.request_code}`));
    setVatForm({ orderNumber: '', companyName: '', taxId: '', companyAddress: '', recipientEmail: user?.email || '', amountVnd: '', notes: '' });
    await loadData();
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/b2b-credit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newAcc,
        creditLimitVnd: Number(newAcc.creditLimitVnd || 50000000),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || 'Error');
      return;
    }
    showToast(t(`Đã mở tài khoản công nợ ${data.account.account_code}`, `Opened credit line ${data.account.account_code}`));
    setShowNewAccount(false);
    setNewAcc({ companyName: '', taxId: '', contactName: '', contactEmail: '', phone: '', paymentTerms: 'Net 30', creditLimitVnd: '50000000' });
    await loadData();
  };

  const handleLedgerPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    const amt = Number(String(ledgerAmt).replace(/[^0-9]/g, '') || 0);
    if (amt <= 0) {
      showToast(t('Nhập số tiền hợp lệ lớn hơn 0.', 'Enter a valid amount > 0.'));
      return;
    }
    const res = await apiFetch(`/api/admin/b2b-credit/${activeAccount.id}/payment`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: ledgerType,
        amountVnd: amt,
        ref: ledgerRef || (ledgerType === 'payment' ? 'CK-VIETQR' : 'INV-B2B'),
        note: ledgerNote,
      }),
    });
    if (res.ok) {
      showToast(t('Đã cập nhật sổ công nợ B2B.', 'Updated B2B credit ledger.'));
      setLedgerAmt('');
      setLedgerRef('');
      setLedgerNote('');
      await loadData();
    }
  };

  const handleIssueVat = async (reqItem: B2BVatRequestRecord) => {
    const invNo = `000${Math.floor(1900 + Math.random() * 8000)} · 1C26TAA`;
    const res = await apiFetch(`/api/admin/b2b-credit/vat/${reqItem.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'issued', invoiceNumber: invNo }),
    });
    if (res.ok) {
      showToast(t(`Đã đánh dấu phát hành HĐĐT ${invNo}`, `Issued VAT invoice ${invNo}`));
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFEAE0] dark:bg-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('credit')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'credit'
                ? 'bg-white dark:bg-[#16241D] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                : 'text-[#202020]/70 dark:text-white/70'
            }`}
          >
            {t('Hạn mức & Sổ Công Nợ B2B', 'Credit Limits & Ledger')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vat')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'vat'
                ? 'bg-white dark:bg-[#16241D] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                : 'text-[#202020]/70 dark:text-white/70'
            }`}
          >
            {t(`Yêu Cầu Hóa Đơn VAT (${vatRequests.length})`, `VAT E-Invoice Requests (${vatRequests.length})`)}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && activeTab === 'credit' && (
            <button
              type="button"
              onClick={() => setShowNewAccount((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Mở hạn mức công nợ mới', 'New Credit Line')}</span>
            </button>
          )}
          {activeTab === 'credit' && activeAccount && (
            <button
              type="button"
              onClick={handleExportLedgerCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-[#111111] dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Xuất Sổ Kế Toán (.CSV)', 'Export Ledger (.CSV)')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] dark:bg-[#C6A667] text-white dark:text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('In Đối Chiếu / Biên Bản', 'Print Statement')}</span>
          </button>
        </div>
      </div>

      {/* Admin Add Credit Account */}
      {isAdmin && showNewAccount && (
        <form
          onSubmit={handleCreateAccount}
          className="rounded-2xl border border-[#00552B]/30 bg-white dark:bg-[#14201A] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden"
        >
          <input
            required
            placeholder={t('Tên công ty / Chuỗi quán *', 'Company Name *')}
            value={newAcc.companyName}
            onChange={(e) => setNewAcc({ ...newAcc, companyName: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
          <input
            placeholder={t('Mã số thuế (MST)', 'Tax ID')}
            value={newAcc.taxId}
            onChange={(e) => setNewAcc({ ...newAcc, taxId: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
          />
          <input
            placeholder={t('Người liên hệ', 'Contact Person')}
            value={newAcc.contactName}
            onChange={(e) => setNewAcc({ ...newAcc, contactName: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
          <select
            value={newAcc.paymentTerms}
            onChange={(e) => setNewAcc({ ...newAcc, paymentTerms: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs"
          >
            <option value="Net 15">Net 15 (15 ngày)</option>
            <option value="Net 30">Net 30 (30 ngày)</option>
            <option value="Net 45">Net 45 (45 ngày)</option>
          </select>
          <input
            type="number"
            placeholder={t('Hạn mức VND', 'Credit Limit VND')}
            value={newAcc.creditLimitVnd}
            onChange={(e) => setNewAcc({ ...newAcc, creditLimitVnd: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
          >
            {t('Lưu hạn mức B2B', 'Save Credit Account')}
          </button>
        </form>
      )}

      {activeTab === 'credit' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Account List */}
          <div className="lg:col-span-4 space-y-2.5 print:hidden">
            {loading ? (
              <p className="text-xs text-[#202020]/60">{t('Đang tải công nợ...', 'Loading credit accounts...')}</p>
            ) : (
              accounts.map((acc) => {
                const pct = acc.credit_limit_vnd > 0 ? Math.min(100, Math.round((acc.used_credit_vnd / acc.credit_limit_vnd) * 100)) : 0;
                const selected = activeAccount?.id === acc.id;
                return (
                  <div
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#00552B] bg-[#00552B]/6 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                        : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A]'
                    }`}
                  >
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                      {acc.account_code} · {acc.payment_terms} · MST {acc.tax_id || '—'}
                    </p>
                    <h3 className="text-sm font-bold text-[#111111] dark:text-white mt-0.5">{acc.company_name}</h3>
                    <div className="mt-2.5 space-y-1">
                      <div className="flex justify-between text-xs font-mono tabular-nums">
                        <span className="text-[#202020]/65 dark:text-white/65">{t('Đang sử dụng', 'Used')}</span>
                        <span className="font-bold">{formatPrice(acc.used_credit_vnd)} / {formatPrice(acc.credit_limit_vnd)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct > 80 ? 'bg-amber-600' : 'bg-[#00552B] dark:bg-[#C6A667]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Account Statement Detail */}
          <div className="lg:col-span-8">
            {activeAccount && (
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#202020]/10 dark:border-white/10">
                  <div>
                    <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667]">
                      {activeAccount.account_code} · {activeAccount.payment_terms} · MST: {activeAccount.tax_id}
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-[#111111] dark:text-white mt-0.5">
                      {activeAccount.company_name}
                    </h2>
                    <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-1">
                      {activeAccount.contact_name} · {activeAccount.phone} · {activeAccount.contact_email}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Hạn thanh toán kỳ tới', 'Next Payment Due')}</p>
                    <p className="text-sm font-bold font-mono text-amber-700 dark:text-amber-400 flex sm:justify-end items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{activeAccount.next_due_date}</span>
                    </p>
                  </div>
                </div>

                {/* 3 KPI Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-[#202020]/10 dark:border-white/10">
                  <div>
                    <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Hạn mức tín dụng', 'Credit Limit')}</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-[#111111] dark:text-white mt-0.5">
                      {formatPrice(activeAccount.credit_limit_vnd)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Công nợ hiện tại', 'Current Balance Due')}</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                      {formatPrice(activeAccount.used_credit_vnd)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Hạn mức còn lại', 'Available Credit')}</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] mt-0.5">
                      {formatPrice(Math.max(0, activeAccount.credit_limit_vnd - activeAccount.used_credit_vnd))}
                    </p>
                  </div>
                </div>

                {/* Instant VietQR Debt Settlement Drawer */}
                {activeAccount.used_credit_vnd > 0 && (
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1712] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 space-y-3 print:hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                          <QrCode className="w-3.5 h-3.5" />
                          <span>{t('Tất toán Công Nợ nhanh qua VietQR (Tự động đối soát)', 'Quick VietQR Balance Settlement')}</span>
                        </p>
                        <p className="text-[11px] text-[#202020]/65 dark:text-white/65 mt-0.5">
                          {t('Tạo mã chuyển khoản chính xác theo dư nợ hiện tại kèm nội dung MST để kế toán gạch nợ ngay.', 'Generate exact VietQR transfer with Tax ID memo for instant reconciliation.')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowVietQrPay((v) => !v)}
                        className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {showVietQrPay ? t('Ẩn mã VietQR', 'Hide VietQR') : t('Tạo mã VietQR thanh toán', 'Generate VietQR')}
                      </button>
                    </div>

                    {showVietQrPay && (
                      <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 flex flex-col sm:flex-row items-center gap-4">
                        {vietQrDataUrl && (
                          <img
                            src={vietQrDataUrl}
                            alt={`VietQR ${activeAccount.account_code}`}
                            className="w-36 h-36 rounded-lg bg-white p-2 border border-[#202020]/10 shrink-0"
                          />
                        )}
                        <div className="space-y-1.5 text-xs flex-1 min-w-0">
                          <p className="text-[#202020]/70 dark:text-white/70">
                            {t('Số tiền tất toán:', 'Amount Due:')}{' '}
                            <strong className="font-mono text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                              {formatPrice(activeAccount.used_credit_vnd)}
                            </strong>
                          </p>
                          <p className="text-[#202020]/70 dark:text-white/70">
                            {t('Nội dung chuyển khoản:', 'Transfer Memo:')}{' '}
                            <code className="font-mono font-bold text-[#111111] dark:text-white">
                              TT CONG NO {activeAccount.account_code} MST {activeAccount.tax_id || 'ROAR'}
                            </code>
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const memo = `TT CONG NO ${activeAccount.account_code} MST ${activeAccount.tax_id || 'ROAR'}`;
                              navigator.clipboard?.writeText(memo).catch(() => {});
                              showToast(t('Đã sao chép nội dung chuyển khoản công nợ.', 'Copied transfer memo.'));
                            }}
                            className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] font-semibold cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{t('Sao chép nội dung CK', 'Copy Transfer Memo')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Admin Record Payment / Invoice */}
                {isAdmin && (
                  <form onSubmit={handleLedgerPost} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 print:hidden">
                    <select
                      value={ledgerType}
                      onChange={(e) => setLedgerType(e.target.value as 'payment' | 'invoice')}
                      className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs"
                    >
                      <option value="payment">{t('Ghi nhận thanh toán (-)', 'Record Payment (-)')}</option>
                      <option value="invoice">{t('Ghi tăng công nợ (+)', 'Post B2B Invoice (+)')}</option>
                    </select>
                    <input
                      type="number"
                      placeholder={t('Số tiền VND', 'Amount VND')}
                      value={ledgerAmt}
                      onChange={(e) => setLedgerAmt(e.target.value)}
                      className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
                    />
                    <input
                      placeholder={t('Mã chứng từ / Ghi chú', 'Reference / Note')}
                      value={ledgerNote}
                      onChange={(e) => setLedgerNote(e.target.value)}
                      className="sm:col-span-4 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {t('Ghi sổ', 'Post')}
                    </button>
                  </form>
                )}

                {/* Ledger Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-[#202020]/10 dark:border-white/10 text-[#202020]/60 dark:text-white/60">
                        <th className="py-2 pr-3 font-semibold">{t('Ngày', 'Date')}</th>
                        <th className="py-2 pr-3 font-semibold">{t('Chứng từ', 'Ref')}</th>
                        <th className="py-2 pr-3 font-semibold">{t('Diễn giải', 'Description')}</th>
                        <th className="py-2 text-right font-semibold">{t('Phát sinh', 'Amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                      {activeAccount.ledger.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">{row.date}</td>
                          <td className="py-2.5 pr-3 font-mono font-semibold whitespace-nowrap">{row.ref}</td>
                          <td className="py-2.5 pr-3 text-[#202020]/80 dark:text-white/80">{row.note}</td>
                          <td
                            className={`py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                              row.amountVnd < 0 ? 'text-[#00552B] dark:text-emerald-400' : 'text-[#111111] dark:text-white'
                            }`}
                          >
                            {row.amountVnd < 0 ? `-${formatPrice(Math.abs(row.amountVnd))}` : `+${formatPrice(row.amountVnd)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* VAT E-Invoice Request Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitVat}
            className="lg:col-span-5 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 space-y-3.5 print:hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <h3 className="text-sm font-bold text-[#111111] dark:text-white">
                  {t('Đề Nghị Xuất Hóa Đơn VAT Điện Tử', 'Request VAT E-Invoice')}
                </h3>
              </div>
              {activeAccount && (
                <button
                  type="button"
                  onClick={handleAutoFillVatFromAccount}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{t(`Điền từ ${activeAccount.account_code}`, `Fill from ${activeAccount.account_code}`)}</span>
                </button>
              )}
            </div>
            <input
              required
              placeholder={t('Tên pháp nhân / Công ty *', 'Legal Company Name *')}
              value={vatForm.companyName}
              onChange={(e) => setVatForm({ ...vatForm, companyName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                placeholder={t('Mã số thuế (MST) *', 'Tax ID *')}
                value={vatForm.taxId}
                onChange={(e) => setVatForm({ ...vatForm, taxId: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
              />
              <input
                placeholder={t('Mã đơn hàng ROAR', 'ROAR Order #')}
                value={vatForm.orderNumber}
                onChange={(e) => setVatForm({ ...vatForm, orderNumber: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
              />
            </div>
            <input
              placeholder={t('Địa chỉ xuất hóa đơn theo ĐKKD', 'Registered Business Address')}
              value={vatForm.companyAddress}
              onChange={(e) => setVatForm({ ...vatForm, companyAddress: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="email"
                placeholder={t('Email nhận HĐĐT *', 'Invoice Email *')}
                value={vatForm.recipientEmail}
                onChange={(e) => setVatForm({ ...vatForm, recipientEmail: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
              />
              <input
                type="number"
                placeholder={t('Giá trị đơn (VND)', 'Order Amount (VND)')}
                value={vatForm.amountVnd}
                onChange={(e) => setVatForm({ ...vatForm, amountVnd: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
              />
            </div>
            <textarea
              rows={2}
              placeholder={t('Ghi chú kế toán (vd: gửi kèm biên bản giao nhận)...', 'Accounting notes...')}
              value={vatForm.notes}
              onChange={(e) => setVatForm({ ...vatForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
            >
              {t('Gửi Yêu Cầu Xuất Hóa Đơn VAT', 'Submit VAT Invoice Request')}
            </button>
          </form>

          {/* VAT Requests Queue */}
          <div className="lg:col-span-7 space-y-3">
            {vatRequests.map((reqItem) => (
              <div
                key={reqItem.id}
                className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                    {reqItem.request_code} · MST {reqItem.tax_id} {reqItem.order_number ? `· Đơn ${reqItem.order_number}` : ''}
                  </p>
                  <h4 className="text-sm font-bold text-[#111111] dark:text-white">{reqItem.company_name}</h4>
                  <p className="text-xs text-[#202020]/65 dark:text-white/65">
                    {reqItem.recipient_email} · <span className="font-mono font-semibold">{formatPrice(reqItem.amount_vnd)}</span>
                  </p>
                  {reqItem.invoice_number && (
                    <p className="text-xs font-mono text-[#00552B] dark:text-emerald-400">
                      <FileText className="w-3.5 h-3.5 inline mr-1" />
                      {t('Số HĐĐT:', 'Invoice #:')} {reqItem.invoice_number}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-semibold ${
                      reqItem.status === 'issued'
                        ? 'text-[#00552B] dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {reqItem.status === 'issued' ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('Đã xuất HĐĐT', 'Issued')}
                      </span>
                    ) : (
                      t('Đang xử lý', 'Pending')
                    )}
                  </span>
                  {isAdmin && reqItem.status !== 'issued' && (
                    <button
                      type="button"
                      onClick={() => handleIssueVat(reqItem)}
                      className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {t('Cấp số HĐ VAT', 'Issue VAT')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
