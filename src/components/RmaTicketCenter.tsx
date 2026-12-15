import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LifeBuoy,
  MessageSquare,
  Send,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import type { RmaTicketRecord } from '../lib/staticProSuiteRuntime';

const ISSUE_OPTIONS = [
  { value: 'wrong_grind', vi: 'Sai độ xay / quy cách hạt', en: 'Wrong grind or variant' },
  { value: 'damaged_package', vi: 'Móp hộp / rách túi khi vận chuyển', en: 'Damaged packaging in transit' },
  { value: 'missing_item', vi: 'Giao thiếu sản phẩm / quà tặng', en: 'Missing item or gift' },
  { value: 'quality_feedback', vi: 'Bảo hành chất lượng hạt rang', en: 'Roast quality warranty' },
  { value: 'vat_invoice', vi: 'Hỗ trợ xuất hóa đơn VAT', en: 'VAT invoice assistance' },
];

const RESOLUTION_OPTIONS = [
  { value: 'replace', vi: 'Đổi mới túi rang khác miễn phí', en: 'Free replacement bag' },
  { value: 'wallet_refund', vi: 'Hoàn tiền về Ví ROAR ngay', en: 'Instant ROAR Wallet refund' },
  { value: 'resend_missing', vi: 'Gửi bù sản phẩm còn thiếu', en: 'Ship missing item' },
  { value: 'consult', vi: 'Barista ROAR gọi tư vấn trực tiếp', en: 'Direct Barista consultation' },
];

interface RmaTicketCenterProps {
  defaultOrderNumber?: string;
}

export const RmaTicketCenter: React.FC<RmaTicketCenterProps> = ({ defaultOrderNumber = '' }) => {
  const { lang, t } = useI18n();
  const { apiFetch, user, showToast } = useStore();

  const [tickets, setTickets] = useState<RmaTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    orderNumber: defaultOrderNumber,
    customerName: user?.fullName || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    issueType: 'wrong_grind',
    desiredResolution: 'replace',
    description: '',
  });

  const loadTickets = async () => {
    setLoading(true);
    try {
      const q = user?.email ? `?email=${encodeURIComponent(user.email)}` : '';
      const res = await apiFetch(`/api/rma-tickets${q}`);
      const data = await res.json();
      setTickets(Array.isArray(data.tickets) ? data.tickets : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [user?.email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.orderNumber.trim() || !form.customerName.trim() || !form.description.trim()) {
      showToast(t('Vui lòng điền mã đơn hàng, họ tên và mô tả chi tiết.', 'Please fill order number, name, and details.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/rma-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể gửi phiếu hỗ trợ.', 'Could not submit ticket.'));
        return;
      }
      showToast(t(`Đã mở phiếu hỗ trợ ${data.ticket.ticket_code}`, `Opened support ticket ${data.ticket.ticket_code}`));
      setForm((prev) => ({ ...prev, orderNumber: '', description: '' }));
      await loadTickets();
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatus = (status: string) => {
    if (status === 'resolved') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" /> {t('Đã giải quyết', 'Resolved')}
        </span>
      );
    }
    if (status === 'reviewing') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
          <Clock className="w-3.5 h-3.5" /> {t('Đang xử lý', 'In Review')}
        </span>
      );
    }
    if (status === 'rejected') {
      return <span className="text-xs font-semibold text-red-600">{t('Đã đóng', 'Closed')}</span>;
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#202020]/70 dark:text-white/70">
        <Clock className="w-3.5 h-3.5" /> {t('Đã tiếp nhận', 'Submitted')}
      </span>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Submit Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 space-y-3.5"
      >
        <div className="flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <h3 className="text-sm font-bold text-[#111111] dark:text-white">
            {t('Mở Phiếu Hỗ Trợ & Bảo Hành Hạt (RMA)', 'Open Order Support & RMA Ticket')}
          </h3>
        </div>
        <p className="text-xs text-[#202020]/65 dark:text-white/65 leading-relaxed">
          {t(
            'ROAR Coffee cam kết đổi mới 1-1 miễn phí trong 7 ngày nếu sai độ xay, hư hại vận chuyển hoặc hạt không đạt chất lượng rang mộc.',
            'ROAR Coffee guarantees free 7-day 1-to-1 replacement for wrong grinds, shipping damage, or roast defects.'
          )}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
              {t('Mã đơn hàng *', 'Order Number *')}
            </label>
            <input
              required
              placeholder="VD: ROAR-88412"
              value={form.orderNumber}
              onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
              {t('Họ và tên *', 'Full Name *')}
            </label>
            <input
              required
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
              Email
            </label>
            <input
              type="email"
              value={form.customerEmail}
              onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
              {t('Số điện thoại', 'Phone')}
            </label>
            <input
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
              {t('Loại vấn đề', 'Issue Category')}
            </label>
            <select
              value={form.issueType}
              onChange={(e) => setForm({ ...form, issueType: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs"
            >
              {ISSUE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {lang === 'en' ? o.en : o.vi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
              {t('Phương án mong muốn', 'Desired Resolution')}
            </label>
            <select
              value={form.desiredResolution}
              onChange={(e) => setForm({ ...form, desiredResolution: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs"
            >
              {RESOLUTION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {lang === 'en' ? o.en : o.vi}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#202020]/70 dark:text-white/70 mb-1">
            {t('Mô tả chi tiết *', 'Detailed Description *')}
          </label>
          <textarea
            required
            rows={3}
            placeholder={t('Mô tả tình trạng gói hàng, độ xay hoặc yêu cầu cụ thể...', 'Describe the issue or request clearly...')}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{submitting ? t('Đang gửi...', 'Submitting...') : t('Gửi Phiếu Hỗ Trợ Ngay', 'Submit RMA Ticket')}</span>
        </button>
      </form>

      {/* Right Ticket Timeline List */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#111111] dark:text-white">
            {t(`Lịch sử phiếu hỗ trợ của bạn (${tickets.length})`, `Your Support Tickets (${tickets.length})`)}
          </h3>
        </div>

        {loading ? (
          <p className="text-xs text-[#202020]/60">{t('Đang tải phiếu hỗ trợ...', 'Loading tickets...')}</p>
        ) : tickets.length === 0 ? (
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-6 text-center text-xs text-[#202020]/65 dark:text-white/65">
            {t('Chưa có phiếu hỗ trợ nào. Nếu đơn hàng gặp vấn đề, bạn hãy điền biểu mẫu bên cạnh để đội ngũ ROAR xử lý trong 2 giờ.', 'No tickets yet. Submit the form if you need help with an order.')}
          </div>
        ) : (
          tickets.map((tk) => {
            const issueLabel = ISSUE_OPTIONS.find((o) => o.value === tk.issue_type);
            return (
              <article
                key={tk.id}
                className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 sm:p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                    {tk.ticket_code} · {t('Đơn', 'Order')} {tk.order_number}
                  </p>
                  {renderStatus(tk.status)}
                </div>

                <p className="text-xs text-[#202020]/65 dark:text-white/65">
                  {issueLabel ? (lang === 'en' ? issueLabel.en : issueLabel.vi) : tk.issue_type} · {tk.created_at}
                </p>
                <p className="text-sm text-[#111111] dark:text-white leading-relaxed">{tk.description}</p>

                {tk.admin_reply && (
                  <div className="pt-2.5 mt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs space-y-1">
                    <p className="font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t('Phản hồi từ ROAR Care:', 'ROAR Care Response:')}</span>
                    </p>
                    <p className="text-[#202020]/80 dark:text-white/80 leading-relaxed">{tk.admin_reply}</p>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
