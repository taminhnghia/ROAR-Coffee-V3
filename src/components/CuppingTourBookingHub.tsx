import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  MapPin,
  Printer,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';
import type { CuppingBookingRecord } from '../lib/staticProSuiteRuntime';

const SESSION_TYPES = [
  {
    id: 'specialty_cupping',
    nameVi: 'Thử Nếm Specialty Cupping (60 phút)',
    nameEn: 'Specialty Cupping Session (60 min)',
    priceVi: 'Miễn phí thành viên ROAR',
    priceEn: 'Complimentary for ROAR members',
    descVi: 'Trải nghiệm 6 mẫu Arabica Cầu Đất & Fine Robusta Honey vừa rang theo chuẩn chấm điểm SCA.',
    descEn: 'Taste 6 freshly roasted Cau Dat Arabica & Fine Robusta Honey lots using SCA protocols.',
  },
  {
    id: 'b2b_roastery_tour',
    nameVi: 'Tham Quan Xưởng Rang & Test Mẫu B2B (90 phút)',
    nameEn: 'Roastery Tour & B2B Sample Test (90 min)',
    priceVi: 'Miễn phí đối tác quán / DN',
    priceEn: 'Free for Café & Corporate partners',
    descVi: 'Xem trực tiếp máy rang công nghiệp, quy trình kiểm định COA và cân chỉnh profile Espresso riêng cho quán.',
    descEn: 'Tour the roastery floor, inspect COA QA workflows, and dial in custom Espresso blends.',
  },
  {
    id: 'barista_workshop',
    nameVi: 'Workshop Pha Phin & Espresso Chuẩn Vị (75 phút)',
    nameEn: 'Phin & Espresso Brewing Workshop (75 min)',
    priceVi: '150.000đ / khách (tặng túi 250g)',
    priceEn: '150,000 VND / guest (includes 250g bag)',
    descVi: 'Thực hành chiết xuất Phin nhôm, V60 và Espresso trực tiếp cùng Head Barista ROAR Coffee.',
    descEn: 'Hands-on Phin, V60, and Espresso extraction coaching with ROAR Head Baristas.',
  },
];

const TIME_SLOTS = ['09:00 – 10:15', '10:30 – 12:00', '14:00 – 15:30', '16:00 – 17:30'];

function buildPassQr(seed: string): boolean[][] {
  const n = 19;
  const g: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const f = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        g[r0 + r][c0 + c] = r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2);
      }
    }
  };
  f(0, 0);
  f(0, n - 5);
  f(n - 5, 0);
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r < 6 && c < 6) || (r < 6 && c >= n - 6) || (r >= n - 6 && c < 6)) continue;
      h ^= r * 29 + c * 13 + 7;
      h = Math.imul(h, 16777619);
      g[r][c] = (h >>> 0) % 100 < 48;
    }
  }
  return g;
}

export const CuppingTourBookingHub: React.FC = () => {
  const { lang, t } = useI18n();
  const { apiFetch, user, showToast } = useStore();

  const [sessionType, setSessionType] = useState(SESSION_TYPES[0].id);
  const [sessionDate, setSessionDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1]);
  const [guestCount, setGuestCount] = useState(2);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [companyName, setCompanyName] = useState('');
  const [tastingFocus, setTastingFocus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [issuedBooking, setIssuedBooking] = useState<CuppingBookingRecord | null>(null);

  const selectedSession = useMemo(
    () => SESSION_TYPES.find((s) => s.id === sessionType) || SESSION_TYPES[0],
    [sessionType]
  );

  const passQr = useMemo(
    () => (issuedBooking ? buildPassQr(`ROAR-PASS:${issuedBooking.booking_code}:${issuedBooking.session_date}`) : []),
    [issuedBooking]
  );

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      showToast(t('Vui lòng nhập Họ tên và Số điện thoại để nhận vé QR.', 'Please enter your name and phone number.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/cupping-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionType,
          sessionDate,
          timeSlot,
          guestCount,
          fullName,
          phone,
          email,
          companyName,
          tastingFocus,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể đặt lịch.', 'Could not create booking.'));
        return;
      }
      setIssuedBooking(data.booking);
      showToast(t(`Đã cấp vé QR check-in ${data.booking.booking_code}`, `Issued QR pass ${data.booking.booking_code}`));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Booking Flow */}
      <form
        onSubmit={handleBook}
        className="lg:col-span-7 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 sm:p-7 space-y-5 print:hidden"
      >
        <div>
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('Bước 1 · Chọn chương trình trải nghiệm', 'Step 1 · Select Experience')}
          </p>
          <div className="mt-2.5 space-y-2.5">
            {SESSION_TYPES.map((s) => {
              const active = s.id === sessionType;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSessionType(s.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#00552B] bg-[#00552B]/6 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                      : 'border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#111111] dark:text-white">
                      {lang === 'en' ? s.nameEn : s.nameVi}
                    </span>
                    <span className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {lang === 'en' ? s.priceEn : s.priceVi}
                    </span>
                  </div>
                  <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-1">
                    {lang === 'en' ? s.descEn : s.descVi}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date, Slot, Guests */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-1.5">
              {t('Bước 2 · Chọn ngày tham dự', 'Step 2 · Preferred Date')}
            </label>
            <input
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-1.5">
              {t('Số lượng khách (1–20 người)', 'Guests (1–20)')}
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={guestCount}
              onChange={(e) => setGuestCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-1.5">
            {t('Chọn khung giờ tại Xưởng Rang ROAR', 'Choose Time Slot')}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIME_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => setTimeSlot(slot)}
                className={`py-2 px-2.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  timeSlot === slot
                    ? 'border-[#00552B] bg-[#00552B] text-white'
                    : 'border-[#202020]/15 dark:border-white/15 text-[#111111] dark:text-white hover:border-[#00552B]'
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>

        {/* Guest Contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
          <input
            required
            placeholder={t('Họ và tên người đại diện *', 'Full Name *')}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
          <input
            required
            placeholder={t('Số điện thoại liên hệ *', 'Phone Number *')}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
          <input
            placeholder={t('Tên quán / Doanh nghiệp (nếu có)', 'Café / Company (optional)')}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
          <input
            placeholder={t('Gu cà phê hoặc mẫu hạt muốn thử nếm...', 'Target beans or brew methods to test...')}
            value={tastingFocus}
            onChange={(e) => setTastingFocus(e.target.value)}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold cursor-pointer"
        >
          {submitting
            ? t('Đang phát hành vé mời...', 'Issuing boarding pass...')
            : t('Xác Nhận Đặt Lịch & Nhận Vé QR Check-In', 'Confirm Booking & Issue QR Pass')}
        </button>
      </form>

      {/* Right Digital Pass / Location Preview */}
      <div className="lg:col-span-5 space-y-4">
        {issuedBooking ? (
          <div className="rounded-2xl border-2 border-[#C6A667] bg-[#0B2318] text-white p-6 space-y-5 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <AdaptiveLogo surface="dark" className="h-7 w-auto" />
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E6C987]">
                <CheckCircle2 className="w-4 h-4" />
                {t('Đã xác nhận chỗ', 'Confirmed Pass')}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-mono text-[#E6C987] tracking-widest">
                ROAR ROASTERY PASS · {issuedBooking.booking_code}
              </p>
              <h3 className="text-lg font-bold mt-1">
                {lang === 'en' ? selectedSession.nameEn : selectedSession.nameVi}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs border-y border-white/15 py-4">
              <div>
                <p className="text-white/55">{t('Khách mời', 'Guest')}</p>
                <p className="font-semibold mt-0.5">{issuedBooking.full_name}</p>
              </div>
              <div>
                <p className="text-white/55">{t('Số lượng', 'Party Size')}</p>
                <p className="font-semibold font-mono mt-0.5">{issuedBooking.guest_count} {t('khách', 'guests')}</p>
              </div>
              <div>
                <p className="text-white/55">{t('Ngày tham dự', 'Date')}</p>
                <p className="font-semibold font-mono mt-0.5">{issuedBooking.session_date}</p>
              </div>
              <div>
                <p className="text-white/55">{t('Khung giờ', 'Time Slot')}</p>
                <p className="font-semibold font-mono mt-0.5">{issuedBooking.time_slot}</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1 text-xs text-white/75">
                <p className="font-semibold text-white">ROAR Coffee Roastery Lab</p>
                <p>{t('Quét mã QR này tại quầy lễ tân khi check-in.', 'Present this QR code at reception upon arrival.')}</p>
              </div>
              <div className="p-2 bg-white rounded-xl shrink-0">
                <svg viewBox="0 0 19 19" className="w-20 h-20" shapeRendering="crispEdges">
                  {passQr.map((row, r) =>
                    row.map((on, c) =>
                      on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#111111" /> : null
                    )
                  )}
                </svg>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-bold cursor-pointer print:hidden"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('In / Lưu Vé QR Check-In', 'Print / Save QR Pass')}</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-[#0B2318] text-white p-6 space-y-4">
            <AdaptiveLogo surface="dark" className="h-7 w-auto" />
            <h3 className="text-lg font-bold">
              {t('Trải Nghiệm Không Gian Xưởng Rang & Phòng Cupping ROAR', 'Experience the ROAR Roastery & Cupping Room')}
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              {t(
                'Đặt lịch trước để Head Roaster chuẩn bị sẵn bàn thử nếm SCA, mẫu hạt rang mới trong ngày và không gian làm việc riêng cho đối tác.',
                'Book ahead so our Head Roaster can prepare fresh SCA cupping bowls and sample roasts tailored to your visit.'
              )}
            </p>
            <ul className="space-y-2.5 text-xs text-white/85 pt-2 border-t border-white/15">
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#C6A667] shrink-0" />
                <span>ROAR Roastery Flagship · TP. Hồ Chí Minh & Đà Lạt</span>
              </li>
              <li className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#C6A667] shrink-0" />
                <span>{t('Mở cửa Thứ 2 – Thứ 7 · 4 khung giờ mỗi ngày', 'Open Mon – Sat · 4 daily tasting slots')}</span>
              </li>
              <li className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#C6A667] shrink-0" />
                <span>{t('Nhận nhóm cá nhân, chủ quán cà phê & đoàn doanh nghiệp', 'Welcoming individuals, café owners & corporate teams')}</span>
              </li>
              <li className="flex items-center gap-2">
                <Coffee className="w-4 h-4 text-[#C6A667] shrink-0" />
                <span>{t('Tặng mẫu thử 100g mang về cho mọi lịch đặt B2B', 'Complimentary 100g sample packs for B2B bookings')}</span>
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
