import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Loader2, MapPin, QrCode, Ticket, Trophy, Users, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { MemberAvatar } from './MemberAvatar';
import { MediaImage } from './MediaImage';

interface CommunityEventItem {
  id: number;
  slug: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  eventType: string;
  eventDate: string;
  eventTime: string;
  locationVi: string;
  locationEn: string;
  hostName: string;
  imageUrl: string;
  capacity: number;
  rsvpCount: number;
  spotsLeft: number;
  pointsReward: number;
  arenaLink: string;
  myTicket: {
    ticketCode: string;
    attendeeName: string;
    note: string;
    createdAt: string;
  } | null;
  attendees: Array<{
    user_id: number;
    attendee_name: string;
    avatar_url: string;
  }>;
}

export const CommunityEventsHub: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast, refreshUser } = useStore();
  const [events, setEvents] = useState<CommunityEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [activeTicketEvent, setActiveTicketEvent] = useState<CommunityEventItem | null>(null);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/community/events');
      if (res.ok) {
        const data = await res.json();
        setEvents(Array.isArray(data.events) ? data.events : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [user?.id]);

  const handleRsvp = async (evt: CommunityEventItem) => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để giữ chỗ & nhận vé QR check-in sự kiện.', 'Please sign in to RSVP and receive your QR ticket.'));
      return;
    }
    setBusyId(evt.id);
    try {
      const res = await apiFetch(`/api/community/events/${evt.id}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendeeName: user.fullName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể giữ chỗ lúc này.', 'Could not reserve seat.'));
        return;
      }
      await loadEvents();
      if (data.pointsAwarded > 0) {
        refreshUser();
        showToast(
          t(
            `Giữ chỗ thành công! Mã vé ${data.ticket?.ticketCode} (+${data.pointsAwarded} điểm ROAR)`,
            `Seat confirmed! Ticket ${data.ticket?.ticketCode} (+${data.pointsAwarded} ROAR pts)`
          )
        );
      } else {
        showToast(t(`Vé QR của bạn: ${data.ticket?.ticketCode}`, `Your QR ticket: ${data.ticket?.ticketCode}`));
      }
      const updatedEvt = {
        ...evt,
        myTicket: data.ticket,
      };
      setActiveTicketEvent(updatedEvt);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelRsvp = async (evt: CommunityEventItem) => {
    setBusyId(evt.id);
    try {
      const res = await apiFetch(`/api/community/events/${evt.id}/rsvp`, { method: 'DELETE' });
      if (res.ok) {
        setActiveTicketEvent(null);
        await loadEvents();
        showToast(t('Đã hủy giữ chỗ sự kiện.', 'Cancelled event reservation.'));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('Lịch Cupping, Workshop Pha Chế & Đêm Đấu Trường Quán ROAR', 'ROAR Public Cupping, Workshops & Live Café Arena Nights')}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Sự Kiện Cộng Đồng & Vé QR Check-In Miễn Phí', 'Community Tasting Events & Free QR Check-In Passes')}
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed">
            {t(
              'Đăng ký 1 chạm để nhận mã QR Check-in ngay lập tức, cộng thêm điểm thưởng ROAR và gặp gỡ trực tiếp các Q-Grader & Barista tại quán.',
              'Reserve in one tap for an instant QR check-in ticket, bonus ROAR points, and live sessions with our Q-Graders.'
            )}
          </p>
        </div>

        <Link
          to={localePath('/cafe-arena')}
          className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Trophy className="w-4 h-4 text-[#C6A667]" />
          <span>{t('Mở Phòng Đấu Quán Live', 'Open Live Café Arena')}</span>
        </Link>
      </div>

      {/* Events Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
          {t('Đang tải lịch sự kiện ROAR...', 'Loading upcoming ROAR events...')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {events.map((evt) => {
            const isRegistered = Boolean(evt.myTicket);
            const isFull = evt.spotsLeft <= 0 && !isRegistered;
            return (
              <article
                key={evt.id}
                className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/9] bg-[#0B120E] overflow-hidden relative">
                    <MediaImage
                      imageKey={evt.imageUrl}
                      alt={lang === 'en' ? evt.titleEn : evt.titleVi}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                      <div className="text-xs font-mono font-semibold tabular-nums">
                        {evt.eventDate} · {evt.eventTime}
                      </div>
                      <span className="text-xs font-mono font-bold text-[#E6C987] tabular-nums">
                        +{evt.pointsReward} {t('điểm ROAR', 'pts')}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="text-xs text-[#00552B] dark:text-[#C6A667] font-semibold flex flex-wrap items-center gap-x-2">
                      <span>{evt.hostName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t(`Còn ${evt.spotsLeft}/${evt.capacity} chỗ`, `${evt.spotsLeft}/${evt.capacity} seats left`)}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                      {lang === 'en' ? evt.titleEn : evt.titleVi}
                    </h3>

                    <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                      {lang === 'en' ? evt.summaryEn : evt.summaryVi}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                        <span>{lang === 'en' ? evt.locationEn : evt.locationVi}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                        <span>
                          {evt.rsvpCount} {t('thành viên đã giữ chỗ', 'reserved')}
                        </span>
                      </span>
                    </div>

                    {Array.isArray(evt.attendees) && evt.attendees.length > 0 && (
                      <div className="flex items-center gap-2 pt-1">
                        <div className="flex -space-x-2">
                          {evt.attendees.map((a, idx) => (
                            <MemberAvatar
                              key={`${a.user_id || idx}`}
                              name={a.attendee_name || 'ROAR Member'}
                              avatarUrl={a.avatar_url || ''}
                              size="xs"
                              className="ring-2 ring-white dark:ring-[#16221C]"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          {t('cùng tham gia sự kiện này', 'joining this session')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-[#202020]/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                  {isRegistered ? (
                    <>
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t('Đã giữ chỗ ·', 'Confirmed ·')}</span>
                        <span className="font-mono">{evt.myTicket!.ticketCode}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTicketEvent(evt)}
                        className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>{t('Mở Vé QR Check-In', 'View QR Ticket')}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {evt.arenaLink ? (
                        <Link
                          to={localePath(evt.arenaLink)}
                          className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                        >
                          {t('Xem phòng đấu trực tiếp →', 'Preview Live Arena →')}
                        </Link>
                      ) : (
                        <span className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          {t('Miễn phí cho thành viên ROAR', 'Free for ROAR members')}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={isFull || busyId === evt.id}
                        onClick={() => handleRsvp(evt)}
                        className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {busyId === evt.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ticket className="w-3.5 h-3.5" />}
                        <span>
                          {isFull
                            ? t('Đã hết chỗ', 'Sold Out')
                            : t(`Giữ chỗ ngay (+${evt.pointsReward}đ)`, `Reserve Free (+${evt.pointsReward} pts)`)}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* QR Check-In Ticket Modal */}
      {activeTicketEvent && activeTicketEvent.myTicket && (
        <div
          className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActiveTicketEvent(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#131F19] rounded-2xl border border-[#C6A667]/40 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#003D25] to-[#00552B] p-5 text-white flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#E6C987] font-bold">
                  ROAR COFFEE® · EVENT PASS
                </p>
                <h3 className="text-base font-bold leading-snug">
                  {lang === 'en' ? activeTicketEvent.titleEn : activeTicketEvent.titleVi}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicketEvent(null)}
                aria-label={t('Đóng', 'Close')}
                className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-center space-y-4">
              <div className="inline-block p-3 rounded-xl bg-white border border-[#202020]/10 shadow-sm">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                    `ROAR-EVENT|${activeTicketEvent.slug}|${activeTicketEvent.myTicket.ticketCode}`
                  )}`}
                  alt={activeTicketEvent.myTicket.ticketCode}
                  referrerPolicy="no-referrer"
                  className="w-44 h-44 mx-auto"
                />
              </div>

              <div className="space-y-1">
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Mã Vé Check-In', 'Check-In Ticket Code')}</p>
                <p className="text-xl font-mono font-extrabold tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  {activeTicketEvent.myTicket.ticketCode}
                </p>
              </div>

              <div className="text-left p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span className="font-semibold">{activeTicketEvent.eventDate}</span>
                  <span aria-hidden="true">·</span>
                  <Clock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{activeTicketEvent.eventTime}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{lang === 'en' ? activeTicketEvent.locationEn : activeTicketEvent.locationVi}</span>
                </div>
                <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 pt-1">
                  {t('Khách tham dự:', 'Attendee:')} <strong>{activeTicketEvent.myTicket.attendeeName}</strong>
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={busyId === activeTicketEvent.id}
                  onClick={() => handleCancelRsvp(activeTicketEvent)}
                  className="px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-500/40 text-red-600 dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  {t('Hủy giữ chỗ', 'Cancel RSVP')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTicketEvent(null)}
                  className="px-5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                >
                  {t('Đóng vé', 'Done')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
