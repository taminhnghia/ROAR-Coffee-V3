import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, LifeBuoy, RefreshCw } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import type { CuppingBookingRecord, RmaTicketRecord } from '../../lib/staticProSuiteRuntime';

export const AdminRmaBookingsManager: React.FC = () => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [subTab, setSubTab] = useState<'rma' | 'bookings'>('rma');
  const [tickets, setTickets] = useState<RmaTicketRecord[]>([]);
  const [bookings, setBookings] = useState<CuppingBookingRecord[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [r1, r2] = await Promise.all([apiFetch('/api/rma-tickets'), apiFetch('/api/cupping-bookings')]);
      const d1 = await r1.json();
      const d2 = await r2.json();
      setTickets(Array.isArray(d1.tickets) ? d1.tickets : []);
      setBookings(Array.isArray(d2.bookings) ? d2.bookings : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateRma = async (tk: RmaTicketRecord, nextStatus: 'reviewing' | 'resolved' | 'rejected') => {
    const reply = (replyDrafts[tk.id] ?? tk.admin_reply ?? '').trim();
    const res = await apiFetch(`/api/admin/rma-tickets/${tk.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus, adminReply: reply }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật phiếu ${tk.ticket_code} → ${nextStatus}`, `Updated ticket ${tk.ticket_code}`));
      await loadAll();
    }
  };

  const updateBooking = async (b: CuppingBookingRecord, status: 'checked_in' | 'completed' | 'cancelled') => {
    const res = await apiFetch(`/api/admin/cupping-bookings/${b.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật vé ${b.booking_code} → ${status}`, `Updated booking ${b.booking_code}`));
      await loadAll();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFEAE0] dark:bg-white/10">
          <button
            type="button"
            onClick={() => setSubTab('rma')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'rma'
                ? 'bg-white dark:bg-[#17261F] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                : 'text-[#202020]/70 dark:text-white/70'
            }`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>{t(`Phiếu RMA / Đổi trả (${tickets.length})`, `RMA Tickets (${tickets.length})`)}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bookings')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'bookings'
                ? 'bg-white dark:bg-[#17261F] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                : 'text-[#202020]/70 dark:text-white/70'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{t(`Lịch Cupping & Tour (${bookings.length})`, `Cupping Bookings (${bookings.length})`)}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('Tải lại', 'Reload')}</span>
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-[#202020]/60">{t('Đang tải dữ liệu...', 'Loading...')}</p>
      ) : subTab === 'rma' ? (
        <div className="space-y-3">
          {tickets.map((tk) => (
            <div
              key={tk.id}
              className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                  {tk.ticket_code} · Đơn {tk.order_number} · {tk.customer_name} ({tk.customer_phone || tk.customer_email})
                </p>
                <span className="text-xs font-semibold uppercase">{tk.status}</span>
              </div>
              <p className="text-sm text-[#111111] dark:text-white">{tk.description}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={replyDrafts[tk.id] ?? tk.admin_reply ?? ''}
                  onChange={(e) => setReplyDrafts({ ...replyDrafts, [tk.id]: e.target.value })}
                  placeholder={t('Nhập phản hồi xử lý cho khách hàng...', 'Enter resolution note for customer...')}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateRma(tk, 'reviewing')}
                    className="px-3 py-2 rounded-lg border border-amber-600/40 text-amber-700 dark:text-amber-400 text-xs font-semibold cursor-pointer"
                  >
                    {t('Đang xử lý', 'Reviewing')}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRma(tk, 'resolved')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('Hoàn tất', 'Resolve')}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                  {b.booking_code} · {b.session_date} · {b.time_slot} · {b.guest_count} {t('khách', 'guests')}
                </p>
                <h4 className="text-sm font-bold text-[#111111] dark:text-white">
                  {b.full_name} {b.company_name ? `— ${b.company_name}` : ''}
                </h4>
                <p className="text-xs text-[#202020]/65 dark:text-white/65">
                  {b.phone} {b.email ? `· ${b.email}` : ''} {b.tasting_focus ? `· ${b.tasting_focus}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono font-semibold uppercase text-[#202020]/70 dark:text-white/70">
                  {b.status}
                </span>
                {b.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => updateBooking(b, 'checked_in')}
                    className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Check-in QR
                  </button>
                )}
                {b.status === 'checked_in' && (
                  <button
                    type="button"
                    onClick={() => updateBooking(b, 'completed')}
                    className="px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#C6A667] text-white dark:text-[#111111] text-xs font-semibold cursor-pointer"
                  >
                    {t('Hoàn thành', 'Complete')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
