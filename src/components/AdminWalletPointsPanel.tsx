import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Coins, PlusCircle, RefreshCw, Wallet, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { getTierDisplayName } from '../lib/membershipTiers';
import { VndInput } from './VndInput';
import { formatVndNumber } from '../lib/currencyFormat';

export const AdminWalletPointsPanel: React.FC<{ onGoProducts?: () => void }> = ({ onGoProducts }) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast, refreshUser } = useStore();
  const [members, setMembers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [topupRequests, setTopupRequests] = useState<any[]>([]);
  const [withdrawRequests, setWithdrawRequests] = useState<any[]>([]);
  const [approvalMode, setApprovalMode] = useState<'manual' | 'auto'>('manual');
  const [processingReqId, setProcessingReqId] = useState<number | null>(null);
  const [processingWdrId, setProcessingWdrId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState<number>(0);
  const [amountVnd, setAmountVnd] = useState<string>('500000');
  const [pointsDelta, setPointsDelta] = useState<string>('0');
  const [applyBonus, setApplyBonus] = useState<boolean>(true);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const loadWallets = async () => {
    setLoading(true);
    try {
      const [res, reqRes, wdrRes] = await Promise.all([
        apiFetch('/api/admin/wallets'),
        apiFetch('/api/admin/wallet/requests'),
        apiFetch('/api/admin/wallet/withdrawals'),
      ]);
      if (res.ok) {
        const d = await res.json();
        const list = Array.isArray(d.members) ? d.members : Array.isArray(d.users) ? d.users : [];
        setMembers(list);
        setTransactions(Array.isArray(d.transactions) ? d.transactions : []);
        if (!selectedUserId && list.length > 0) {
          setSelectedUserId(list[0].id);
        }
      }
      if (reqRes.ok) {
        const rd = await reqRes.json();
        setApprovalMode(rd.approvalMode === 'auto' ? 'auto' : 'manual');
        setTopupRequests(Array.isArray(rd.requests) ? rd.requests : []);
      } else {
        const err = await reqRes.json().catch(() => ({}));
        if (err.error) showToast(err.error);
      }
      if (wdrRes.ok) {
        const wd = await wdrRes.json();
        setWithdrawRequests(Array.isArray(wd.withdrawals) ? wd.withdrawals : []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChangeApprovalMode = async (mode: 'manual' | 'auto') => {
    const res = await apiFetch('/api/admin/wallet/approval-mode', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    if (res.ok) {
      setApprovalMode(mode);
      showToast(
        mode === 'manual'
          ? t('Đã chuyển sang chế độ Duyệt thủ công khi công ty nhận chuyển khoản', 'Switched to Manual bank verification mode')
          : t('Đã chuyển sang chế độ Tự động duyệt nạp ví', 'Switched to Auto-approve mode')
      );
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || t('Không thể đổi chế độ duyệt', 'Failed to change approval mode'));
    }
  };

  const handleReviewRequest = async (id: number, action: 'approve' | 'reject') => {
    setProcessingReqId(id);
    try {
      const res = await apiFetch(`/api/admin/wallet/requests/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(
          action === 'approve'
            ? t('Đã xác nhận nhận tiền, cộng Ví ROAR & gửi thông báo thành công cho thành viên!', 'Approved top-up, credited wallet & notified member!')
            : t('Đã từ chối yêu cầu nạp tiền & thông báo cho thành viên.', 'Rejected top-up request & notified member.')
        );
        await Promise.all([loadWallets(), refreshUser()]);
      } else {
        showToast(d.error || t('Không thể xử lý yêu cầu', 'Unable to process request'));
      }
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleReviewWithdrawal = async (id: number, action: 'approve' | 'reject') => {
    setProcessingWdrId(id);
    try {
      const res = await apiFetch(`/api/admin/wallet/withdrawals/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(
          action === 'approve'
            ? t('Đã xác nhận chuyển khoản rút Ví thành công & báo thành viên!', 'Withdrawal approved & member notified!')
            : t('Đã từ chối yêu cầu rút & hoàn tiền 100% lại vào Ví thành viên.', 'Withdrawal declined & full balance refunded to member wallet.')
        );
        await Promise.all([loadWallets(), refreshUser()]);
      } else {
        showToast(d.error || t('Không thể xử lý yêu cầu rút tiền', 'Unable to process withdrawal request'));
      }
    } finally {
      setProcessingWdrId(null);
    }
  };

  useEffect(() => {
    loadWallets();
    const onRefresh = () => {
      loadWallets();
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'roar_static_runtime_v1') loadWallets();
    };
    window.addEventListener('roar:runtime-updated', onRefresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('roar:runtime-updated', onRefresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/admin/wallets/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedUserId,
          amountVnd: Number(amountVnd || 0),
          pointsDelta: Number(pointsDelta || 0),
          applyBonus,
          note,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(t('Đã cập nhật Ví & Điểm thành viên thành công!', 'Updated member wallet & points!'));
        setNote('');
        setPointsDelta('0');
        await Promise.all([loadWallets(), refreshUser()]);
      } else {
        showToast(d.error || t('Không thể cập nhật Ví', 'Failed to update wallet'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 sm:p-6 space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
            <span>{t('Quản lý Ví Thành Viên, Nạp Tiền (+10%–30%) & Điểm Thưởng', 'Member Wallet, Top-up (+10%–30%) & Points Manager')}</span>
          </h3>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            {t(
              'Nạp tiền vào Ví ROAR cho khách hàng, cộng/trừ điểm thưởng quy đổi mua hàng và theo dõi toàn bộ giao dịch Ví.',
              'Top up ROAR member wallets, adjust redeemable reward points, and audit all wallet transactions.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onGoProducts && (
            <button
              type="button"
              onClick={onGoProducts}
              className="px-3 py-1.5 rounded-lg bg-[#C6A667]/20 text-[#00552B] dark:text-[#6EE7A8] font-semibold hover:bg-[#C6A667]/30 cursor-pointer"
            >
              {t('Sửa 4 sản phẩm Gift Voucher (50.000đ – 1.000.000đ)', 'Edit Gift Voucher Products (50.000 – 1.000.000₫)')}
            </button>
          )}
          <button
            type="button"
            onClick={loadWallets}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('Làm mới', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* Approval Mode Switcher (Manual vs Auto) */}
      <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#1D2D26] border border-[#C6A667]/35 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-slate-900 dark:text-slate-50">
            {t('Chế độ duyệt yêu cầu nạp tiền Ví ROAR', 'ROAR Wallet Top-Up Approval Mode')}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
            {approvalMode === 'manual'
              ? t(
                  'Đang áp dụng Duyệt thủ công: Thành viên chuyển khoản → Báo về Admin → Kế toán kiểm tra tài khoản công ty đã nhận tiền rồi bấm Duyệt cộng ví & báo thành viên.',
                  'Manual mode active: Member transfers → Admin verifies company bank receipt → Approves to credit wallet & notify member.'
                )
              : t(
                  'Đang áp dụng Tự động duyệt: Hệ thống tự cộng tiền vào Ví ROAR ngay khi thành viên bấm xác nhận nạp.',
                  'Auto mode active: Wallet is credited immediately upon member top-up submission.'
                )}
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] p-1 gap-1">
          <button
            type="button"
            onClick={() => handleChangeApprovalMode('manual')}
            className={`px-3 py-1.5 rounded-md font-semibold text-xs cursor-pointer transition-colors ${
              approvalMode === 'manual' ? 'bg-[#00552B] text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C]'
            }`}
          >
            {t('Duyệt thủ công', 'Manual Approval')}
          </button>
          <button
            type="button"
            onClick={() => handleChangeApprovalMode('auto')}
            className={`px-3 py-1.5 rounded-md font-semibold text-xs cursor-pointer transition-colors ${
              approvalMode === 'auto' ? 'bg-[#00552B] text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C]'
            }`}
          >
            {t('Tự động duyệt', 'Auto Approval')}
          </button>
        </div>
      </div>

      {/* Pending & Recent Top-Up Requests */}
      <div className="rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] flex items-center justify-between">
          <h4 className="font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>{t('Yêu cầu nạp tiền từ Thành viên', 'Member Top-Up Requests')}</span>
            {topupRequests.filter((r) => r.status === 'pending').length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                {topupRequests.filter((r) => r.status === 'pending').length} {t('chờ duyệt', 'pending')}
              </span>
            )}
          </h4>
        </div>
        {topupRequests.length === 0 ? (
          <p className="p-4 text-slate-500 dark:text-slate-400 text-xs">
            {t('Chưa có yêu cầu nạp tiền nào từ thành viên.', 'No member top-up requests yet.')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#263A31] max-h-72 overflow-y-auto">
            {topupRequests.map((req) => (
              <div key={req.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-50">{req.full_name || req.email}</span>
                    {req.member_code && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300">
                        {req.member_code}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-[#00552B] dark:text-[#6EE7A8] font-semibold">{req.reference_code}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        req.status === 'pending'
                          ? 'bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300'
                          : req.status === 'approved'
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-900/45 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {req.status === 'pending'
                        ? t('Chờ xác nhận tiền về', 'Pending')
                        : req.status === 'approved'
                        ? t('Đã duyệt & cộng ví', 'Approved')
                        : t('Đã từ chối', 'Rejected')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t('Chuyển khoản:', 'Transfer:')}{' '}
                    <strong className="font-mono text-slate-900 dark:text-slate-50">{Number(req.amount_vnd || 0).toLocaleString('vi-VN')}₫</strong>
                    {' · '}
                    {t('Cộng ví:', 'Credit:')}{' '}
                    <strong className="font-mono text-[#00552B] dark:text-[#6EE7A8]">
                      +{Number(req.total_credit_vnd || 0).toLocaleString('vi-VN')}₫ (+{req.bonus_pct}%)
                    </strong>
                    {' · '}
                    +{req.points_delta || 0} {t('điểm', 'pts')}
                  </p>
                </div>

                {req.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={processingReqId === req.id}
                      onClick={() => handleReviewRequest(req.id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold hover:bg-[#004422] disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('Đã nhận tiền — Duyệt', 'Approve')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingReqId === req.id}
                      onClick={() => handleReviewRequest(req.id, 'reject')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-700/60 text-red-600 dark:text-red-400 font-semibold hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t('Từ chối', 'Reject')}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending & Recent Withdrawal Requests */}
      <div className="rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] flex items-center justify-between">
          <h4 className="font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
            <span>{t('Yêu cầu Rút tiền Ví ROAR về Ngân hàng', 'Member Wallet Withdrawal Requests')}</span>
            {withdrawRequests.filter((w) => w.status === 'pending').length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/45 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                {withdrawRequests.filter((w) => w.status === 'pending').length} {t('chờ chi', 'pending')}
              </span>
            )}
          </h4>
        </div>
        {withdrawRequests.length === 0 ? (
          <p className="p-4 text-slate-500 dark:text-slate-400 text-xs">
            {t('Chưa có yêu cầu rút tiền nào từ thành viên.', 'No member withdrawal requests yet.')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#263A31] max-h-72 overflow-y-auto">
            {withdrawRequests.map((w) => (
              <div key={w.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-50">{w.full_name || w.email}</span>
                    {w.member_code && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300">
                        {w.member_code}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-[#00552B] dark:text-[#6EE7A8] font-semibold">{w.reference_code}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        w.status === 'pending'
                          ? 'bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300'
                          : w.status === 'approved'
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-900/45 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {w.status === 'pending'
                        ? t('Chờ chuyển khoản', 'Pending Payout')
                        : w.status === 'approved'
                        ? t('Đã chuyển khoản', 'Paid')
                        : t('Đã từ chối & hoàn Ví', 'Refunded')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t('Số tiền rút:', 'Amount:')}{' '}
                    <strong className="font-mono text-rose-600 dark:text-rose-400">
                      {Number(w.amount_vnd || 0).toLocaleString('vi-VN')}₫
                    </strong>
                    {' · '}
                    <strong className="text-slate-900 dark:text-slate-100">{w.bank_name}</strong>
                    {' · '}
                    <span className="font-mono">{w.bank_account_number}</span>
                    {' · '}
                    <span>{w.bank_account_name}</span>
                  </p>
                  {w.note && <p className="text-[10.5px] text-slate-500 dark:text-slate-400">{t('Ghi chú:', 'Note:')} {w.note}</p>}
                </div>

                {w.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={processingWdrId === w.id}
                      onClick={() => handleReviewWithdrawal(w.id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold hover:bg-[#004422] disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('Đã chuyển khoản — Duyệt', 'Mark Paid')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingWdrId === w.id}
                      onClick={() => handleReviewWithdrawal(w.id, 'reject')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-700/60 text-red-600 dark:text-red-400 font-semibold hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t('Từ chối & Hoàn Ví', 'Reject & Refund')}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Admin Top-up / Points Adjust Form */}
      <form onSubmit={handleAdjust} className="p-4 rounded-xl bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div className="lg:col-span-2">
          <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Chọn thành viên', 'Select Member')}</label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(Number(e.target.value))}
            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 bg-white dark:bg-[#23362E] dark:text-slate-50"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} ({m.email}) — Ví: {Number(m.wallet_balance_vnd || 0).toLocaleString('vi-VN')}₫ · {m.points?.available || 0} điểm
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Nạp / Trừ Ví (VNĐ)', 'Wallet Amount (VND)')}</label>
          <VndInput
            allowNegative
            allowEmpty
            suffix="₫"
            value={amountVnd}
            onValueChange={(val) => setAmountVnd(val === null ? '' : String(val))}
            placeholder="500.000"
            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 bg-white dark:bg-[#16221D] font-mono font-semibold tabular-nums"
          />
          <div className="flex flex-wrap gap-1 mt-1">
            {[100000, 500000, 1000000, 2000000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountVnd(String(preset))}
                className="px-1.5 py-0.5 rounded bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-[10px] font-mono text-slate-700 dark:text-slate-200 cursor-pointer tabular-nums"
              >
                {formatVndNumber(preset)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Cộng / Trừ Điểm', 'Points Delta')}</label>
          <input
            type="number"
            value={pointsDelta}
            onChange={(e) => setPointsDelta(e.target.value)}
            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 bg-white dark:bg-[#23362E] font-mono dark:text-slate-50"
          />
        </div>
        <div>
          <button
            type="submit"
            disabled={submitting || !selectedUserId}
            className="w-full py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{submitting ? t('Đang lưu...', 'Saving...') : t('Nạp Ví / Cộng Điểm', 'Apply Adjustment')}</span>
          </button>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('Ghi chú giao dịch (vd: Nạp gói Gold +20% tại quầy / Chuyển khoản)', 'Transaction note (e.g. Gold pack top-up)')}
            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] dark:text-slate-50"
          />
        </div>
        <label className="sm:col-span-2 flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={applyBonus}
            onChange={(e) => setApplyBonus(e.target.checked)}
            className="rounded border-slate-300 dark:border-[#3E5C4E] dark:bg-[#23362E] dark:text-slate-50"
          />
          <span>{t('Tự động cộng thưởng +10% đến +30% & tích điểm theo gói nạp', 'Auto-apply +10% to +30% bonus & points')}</span>
        </label>
      </form>

      {/* Members Balance Table + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-slate-200 dark:border-[#2C4238] rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
            <span>{t(`Số dư Ví & Điểm (${members.length} thành viên)`, `Member Balances (${members.length})`)}</span>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-[#263A31]">
            {members.map((m) => (
              <div key={m.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-50 truncate">{m.full_name} <span className="font-mono text-[10px] text-slate-400">({m.member_code})</span></p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{m.email} · {getTierDisplayName(m.tier, lang)}</p>
                </div>
                <div className="text-right font-mono shrink-0">
                  <p className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{Number(m.wallet_balance_vnd || 0).toLocaleString('vi-VN')}₫</p>
                  <p className="text-[10px] text-amber-600 font-semibold">{(m.points?.available || 0).toLocaleString('vi-VN')} {t('điểm', 'pts')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 dark:border-[#2C4238] rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] font-bold text-slate-800 dark:text-slate-100">
            {t(`Lịch sử Nạp tiền & Giao dịch Ví (${transactions.length})`, `Wallet Transaction Log (${transactions.length})`)}
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-[#263A31]">
            {transactions.length === 0 ? (
              <p className="p-4 text-slate-400 text-center">{t('Chưa có giao dịch Ví nào.', 'No wallet transactions yet.')}</p>
            ) : (
              transactions.map((tx) => (
                <div key={tx.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{tx.full_name} — {tx.note}</p>
                    <p className="text-[10px] text-slate-400 font-mono">{tx.reference_code} · {tx.created_at}</p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <p className={`font-bold ${tx.tx_type === 'spend' ? 'text-rose-600' : 'text-[#00552B] dark:text-[#6EE7A8]'}`}>
                      {tx.tx_type === 'spend'
                        ? `-${Math.abs(Number(tx.amount_vnd || 0)).toLocaleString('vi-VN')}₫`
                        : `+${(Number(tx.amount_vnd || 0) + Number(tx.bonus_vnd || 0)).toLocaleString('vi-VN')}₫`}
                    </p>
                    {tx.points_delta > 0 && <p className="text-[10px] text-amber-600">+{tx.points_delta} {t('điểm', 'pts')}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
