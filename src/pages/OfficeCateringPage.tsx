import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Coffee,
  FileText,
  Printer,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

type CateringMode = 'office_pantry' | 'event_break';
type BeanTier = 'signature' | 'specialty' | 'coldbrew_premium';

const BEAN_TIER_OPTIONS: Record<
  BeanTier,
  { label: string; desc: string; pricePerKg: number; machineSupportNote: string }
> = {
  signature: {
    label: 'ROAR Signature Office Blend (70R/30A)',
    desc: 'Đậm đà, tỉnh táo bền bỉ cho khối công nghệ & kinh doanh',
    pricePerKg: 285_000,
    machineSupportNote: 'Tài trợ mượn máy pha tự động khi đạt ≥ 15 kg/tháng',
  },
  specialty: {
    label: '100% Arabica Cầu Đất Specialty',
    desc: 'Hương hoa trái thanh lịch, hậu ngọt, ít caffeine gắt',
    pricePerKg: 395_000,
    machineSupportNote: 'Tài trợ máy pha tự động + bảo trì định kỳ hàng tháng',
  },
  coldbrew_premium: {
    label: 'Combo Espresso + Cold Brew Chai 1L',
    desc: 'Trọn gói hạt pha máy kèm Cold Brew ủ lạnh giao mỗi thứ 2 & thứ 5',
    pricePerKg: 460_000,
    machineSupportNote: 'Tài trợ máy pha + tủ mát mini trưng bày pantry',
  },
};

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

export function OfficeCateringPage() {
  const { showToast } = useStore();
  const { t } = useI18n();

  const [mode, setMode] = useState<CateringMode>('office_pantry');

  // Mode 1: Office Pantry Monthly
  const [staffCount, setStaffCount] = useState<number>(80);
  const [cupsPerStaffDay, setCupsPerStaffDay] = useState<number>(1.3);
  const [beanTier, setBeanTier] = useState<BeanTier>('specialty');
  const [includeMachineLoan, setIncludeMachineLoan] = useState<boolean>(true);

  // Mode 2: Conference / Event Coffee Break
  const [guestCount, setGuestCount] = useState<number>(150);
  const [eventSessions, setEventSessions] = useState<1 | 2>(2);
  const [includeBaristaBooth, setIncludeBaristaBooth] = useState<boolean>(true);
  const [includePastries, setIncludePastries] = useState<boolean>(true);

  // Inquiry form
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState('');

  // Inline printable B2B quotation modal
  const [showQuoteModal, setShowQuoteModal] = useState(false);

  const estimate = useMemo(() => {
    if (mode === 'office_pantry') {
      const workDays = 22;
      const monthlyCups = Math.round(staffCount * cupsPerStaffDay * workDays);
      const monthlyKg = Math.max(5, Math.ceil((monthlyCups * 16) / 1000)); // 16g/cup
      const tier = BEAN_TIER_OPTIONS[beanTier];
      const beansCost = monthlyKg * tier.pricePerKg;
      const machineFee = includeMachineLoan ? (monthlyKg >= 15 ? 0 : 1_800_000) : 0;
      const subtotal = beansCost + machineFee;
      const vat = Math.round(subtotal * 0.08);
      const total = subtotal + vat;
      const costPerCup = monthlyCups > 0 ? Math.round(total / monthlyCups) : 0;
      return {
        headcount: staffCount,
        kg: monthlyKg,
        totalCups: monthlyCups,
        subtotal,
        vat,
        total,
        costPerUnit: costPerCup,
        unitLabel: 'VNĐ / ly pha tại văn phòng',
        lines: [
          {
            name: `${tier.label} (${monthlyKg} kg / tháng)`,
            qty: `${monthlyKg} kg`,
            unitPrice: tier.pricePerKg,
            total: beansCost,
          },
          ...(includeMachineLoan
            ? [
                {
                  name:
                    monthlyKg >= 15
                      ? 'Máy pha Espresso tự động + Bảo trì vệ sinh hàng tháng (Tài trợ 0đ)'
                      : 'Thuê máy pha Espresso tự động + Bảo trì định kỳ',
                  qty: '1 máy',
                  unitPrice: machineFee,
                  total: machineFee,
                },
              ]
            : []),
        ],
      };
    }

    // Event / Coffee Break mode
    const totalCups = guestCount * eventSessions;
    const coffeeKg = Math.max(2, Number(((totalCups * 18) / 1000).toFixed(1)));
    const beveragePerGuest = eventSessions === 2 ? 78_000 : 48_000;
    const beverageTotal = guestCount * beveragePerGuest;
    const pastryTotal = includePastries ? guestCount * (eventSessions === 2 ? 55_000 : 35_000) : 0;
    const baristaBoothFee = includeBaristaBooth ? 3_500_000 : 0;
    const subtotal = beverageTotal + pastryTotal + baristaBoothFee;
    const vat = Math.round(subtotal * 0.08);
    const total = subtotal + vat;
    return {
      headcount: guestCount,
      kg: coffeeKg,
      totalCups,
      subtotal,
      vat,
      total,
      costPerUnit: guestCount > 0 ? Math.round(total / guestCount) : 0,
      unitLabel: 'VNĐ / khách mời trọn gói',
      lines: [
        {
          name: `Quầy Cà Phê Pha Máy & Trà Specialty (${eventSessions === 2 ? '2 phiên Sáng + Chiều' : '1 phiên'})`,
          qty: `${guestCount} khách`,
          unitPrice: beveragePerGuest,
          total: beverageTotal,
        },
        ...(includePastries
          ? [
              {
                name: 'Bánh ngọt Pháp teabreak (Croissant, Tart, Trái cây tươi theo mùa)',
                qty: `${guestCount} phần`,
                unitPrice: eventSessions === 2 ? 55_000 : 35_000,
                total: pastryTotal,
              },
            ]
          : []),
        ...(includeBaristaBooth
          ? [
              {
                name: 'Quầy Barista ROAR di động + 2 Barista chuyên nghiệp & máy Espresso 2 group',
                qty: '1 gói',
                unitPrice: baristaBoothFee,
                total: baristaBoothFee,
              },
            ]
          : []),
      ],
    };
  }, [
    mode,
    staffCount,
    cupsPerStaffDay,
    beanTier,
    includeMachineLoan,
    guestCount,
    eventSessions,
    includeBaristaBooth,
    includePastries,
  ]);

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim() || !phone.trim()) {
      showToast('Vui lòng nhập tên công ty, người liên hệ và số điện thoại.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/office-catering/inquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceMode: mode,
          companyName,
          contactName,
          phone,
          email,
          headcount: estimate.headcount,
          estimatedMonthlyKg: estimate.kg,
          estimatedTotalVnd: estimate.total,
          eventDate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Không thể gửi yêu cầu báo giá.');
        return;
      }
      setSubmittedCode(data.inquiryCode);
      showToast(`Đã gửi yêu cầu báo giá doanh nghiệp ${data.inquiryCode}.`);
      setNotes('');
    } catch {
      showToast('Lỗi kết nối khi gửi yêu cầu báo giá.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#202020]/10 dark:border-white/10 pb-8">
        <div className="space-y-3 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            ROAR B2B CORPORATE · OFFICE PANTRY &amp; COFFEE BREAK CATERING
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
            {t('Cà Phê Văn Phòng Hàng Tháng & Tiệc Hội Nghị Coffee Break', 'Office Pantry Subscriptions & Event Coffee Break')}
          </h1>
          <p className="text-sm sm:text-base text-[#202020]/70 dark:text-[#F4F1EA]/70">
            Tính ngay định lượng kg cà phê, chi phí từng ly theo quy mô nhân sự hoặc khách mời sự kiện — xuất báo giá PDF chuẩn hóa đơn VAT doanh nghiệp trong 1 cú click.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/6 w-fit shrink-0">
          <button
            type="button"
            onClick={() => setMode('office_pantry')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              mode === 'office_pantry'
                ? 'bg-white dark:bg-[#0E1612] text-[#00552B] dark:text-[#C6A667] shadow-sm'
                : 'text-[#202020]/70 dark:text-[#F4F1EA]/70'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            Gói Cà Phê Văn Phòng
          </button>
          <button
            type="button"
            onClick={() => setMode('event_break')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              mode === 'event_break'
                ? 'bg-white dark:bg-[#0E1612] text-[#00552B] dark:text-[#C6A667] shadow-sm'
                : 'text-[#202020]/70 dark:text-[#F4F1EA]/70'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Tiệc Hội Nghị / Coffee Break
          </button>
        </div>
      </div>

      {/* Main Split: Estimator + B2B Inquiry Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Interactive Estimator */}
        <div className="xl:col-span-7 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-6">
          {mode === 'office_pantry' ? (
            <>
              <div>
                <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  Cấu Hình Gói Pantry Văn Phòng Hàng Tháng
                </h2>
                <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-1">
                  Tài trợ mượn máy pha Espresso tự động hoàn toàn miễn phí cho văn phòng sử dụng từ 15 kg/tháng.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="font-medium">Quy mô nhân sự văn phòng</span>
                    <strong className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {staffCount} nhân sự
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={500}
                    step={5}
                    value={staffCount}
                    onChange={(e) => setStaffCount(Number(e.target.value))}
                    className="w-full accent-[#00552B]"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="font-medium">Trung bình ly / nhân sự / ngày</span>
                    <strong className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {cupsPerStaffDay} ly
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.1}
                    value={cupsPerStaffDay}
                    onChange={(e) => setCupsPerStaffDay(Number(e.target.value))}
                    className="w-full accent-[#00552B]"
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">Chọn dòng cà phê rang tươi định kỳ</p>
                <div className="grid grid-cols-1 gap-2.5">
                  {(Object.keys(BEAN_TIER_OPTIONS) as BeanTier[]).map((key) => {
                    const opt = BEAN_TIER_OPTIONS[key];
                    const active = beanTier === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setBeanTier(key)}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#00552B] bg-[#F7FAF8] dark:bg-[#11221A]'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">{opt.label}</span>
                          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                            {fmtVnd(opt.pricePerKg)}/kg
                          </span>
                        </div>
                        <p className="text-[11px] text-[#202020]/65 dark:text-[#F4F1EA]/65 mt-0.5">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMachineLoan}
                  onChange={(e) => setIncludeMachineLoan(e.target.checked)}
                />
                <span>
                  Bao gồm máy pha Espresso tự động &amp; bảo trì vệ sinh định kỳ hàng tháng (
                  <strong>{estimate.kg >= 15 ? 'Miễn phí 0₫' : '1.800.000₫/tháng'}</strong>)
                </span>
              </label>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
                  <Coffee className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  Dự Toán Tiệc Hội Nghị / Coffee Break Doanh Nghiệp
                </h2>
                <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-1">
                  Phục vụ trọn gói quầy Espresso pha máy tươi tại hội trường, workshop, ra mắt sản phẩm từ 30 đến 1.000 khách.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="font-medium">Số lượng khách mời dự kiến</span>
                    <strong className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {guestCount} khách
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={1000}
                    step={10}
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="w-full accent-[#00552B]"
                  />
                </div>
                <div className="space-y-2">
                  <p className="font-medium">Thời lượng phục vụ</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEventSessions(1)}
                      className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                        eventSessions === 1
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      Nửa ngày (1 phiên)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventSessions(2)}
                      className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                        eventSessions === 2
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      Cả ngày (2 phiên)
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBaristaBooth}
                    onChange={(e) => setIncludeBaristaBooth(e.target.checked)}
                  />
                  <span>Setup quầy Barista ROAR di động + máy Espresso 2 group + 2 Barista pha chế tại chỗ (+3.500.000₫)</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePastries}
                    onChange={(e) => setIncludePastries(e.target.checked)}
                  />
                  <span>Kèm bánh ngọt Teabreak Pháp &amp; trái cây tươi theo mùa</span>
                </label>
              </div>
            </>
          )}

          {/* Summary Strip */}
          <div className="rounded-xl bg-[#0B2217] text-[#F4F1EA] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-[11px] text-[#C6A667]">
                  {mode === 'office_pantry' ? 'Sản lượng định kỳ' : 'Quy mô phục vụ'}
                </p>
                <p className="text-xl font-bold tabular-nums mt-0.5">
                  {estimate.kg} kg · {estimate.totalCups.toLocaleString('vi-VN')} ly
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#C6A667]">Đơn giá bình quân</p>
                <p className="text-xl font-bold tabular-nums mt-0.5">{fmtVnd(estimate.costPerUnit)}</p>
                <p className="text-[11px] text-[#F4F1EA]/70">{estimate.unitLabel}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#C6A667]">Tổng dự toán (đã gồm VAT 8%)</p>
                <p className="text-xl font-bold text-[#7CE0AD] tabular-nums mt-0.5">{fmtVnd(estimate.total)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
              <span className="text-xs text-[#F4F1EA]/75 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#C6A667]" />
                Xuất hóa đơn VAT điện tử đầy đủ · Tặng buổi thử nếm miễn phí tại văn phòng
              </span>
              <button
                type="button"
                onClick={() => setShowQuoteModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#0B2217] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                Xem &amp; In Báo Giá PDF
              </button>
            </div>
          </div>
        </div>

        {/* Right: B2B Inquiry Form */}
        <form
          onSubmit={handleSubmitInquiry}
          className="xl:col-span-5 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" />
              Đặt lịch Tasting &amp; Nhận Báo Giá Chính Thức
            </p>
            <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA] mt-0.5">
              Gửi Yêu Cầu Doanh Nghiệp
            </h2>
          </div>

          {submittedCode && (
            <div className="rounded-xl bg-[#00552B]/10 border border-[#00552B]/25 p-4 text-xs space-y-1">
              <p className="font-bold text-[#00552B] dark:text-[#7CE0AD]">
                Đã tiếp nhận yêu cầu #{submittedCode}
              </p>
              <p className="text-[#202020]/75 dark:text-[#F4F1EA]/75">
                Chuyên viên B2B ROAR sẽ liên hệ xác nhận báo giá chính thức và lịch mang mẫu thử tới văn phòng của quý công ty.
              </p>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                Tên Công Ty / Tổ Chức *
              </label>
              <input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Công ty TNHH Công Nghệ ABC"
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  Người phụ trách (HR / Admin) *
                </label>
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Chị Lan Anh"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  Số điện thoại / Zalo *
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0903 111 222"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  Email nhận báo giá
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.vn"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  {mode === 'office_pantry' ? 'Ngày dự kiến triển khai' : 'Ngày diễn ra sự kiện'}
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                Địa điểm văn phòng / Yêu cầu riêng
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Tầng 18 tòa nhà Bitexco Q1, cần xuất hóa đơn VAT và thử 2 gu hạt trước khi ký hợp đồng..."
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
          >
            {submitting ? 'Đang gửi yêu cầu...' : `Gửi yêu cầu báo giá (${fmtVnd(estimate.total)})`}
          </button>
        </form>
      </div>

      {/* Inline Iframe-Safe Printable B2B Quotation Modal */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white text-[#1A1F1C] p-6 sm:p-8 space-y-5 shadow-2xl my-6">
            <div className="flex items-start justify-between border-b border-black/10 pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#00552B] font-bold">
                  ROAR COFFEE ROASTERY VIETNAM · BẢNG BÁO GIÁ B2B
                </p>
                <h3 className="text-xl font-bold mt-1">
                  {mode === 'office_pantry'
                    ? 'Báo Giá Gói Cà Phê Văn Phòng Định Kỳ'
                    : 'Báo Giá Tiệc Hội Nghị / Coffee Break'}
                </h3>
                <p className="text-xs text-black/60 mt-1">
                  Đơn vị nhận: <strong>{companyName || 'Quý Doanh Nghiệp'}</strong> · Quy mô:{' '}
                  <strong>{estimate.headcount} người</strong> · Ngày lập: {new Date().toLocaleDateString('vi-VN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuoteModal(false)}
                className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer print:hidden"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-black/15 text-[11px] uppercase text-black/60">
                  <th className="py-2 pr-3">Hạng mục cung ứng</th>
                  <th className="py-2 px-2 text-right">Số lượng</th>
                  <th className="py-2 px-2 text-right">Đơn giá</th>
                  <th className="py-2 pl-2 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 tabular-nums">
                {estimate.lines.map((line, i) => (
                  <tr key={i}>
                    <td className="py-2.5 pr-3 font-medium">{line.name}</td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">{line.qty}</td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">{fmtVnd(line.unitPrice)}</td>
                    <td className="py-2.5 pl-2 text-right font-semibold whitespace-nowrap">{fmtVnd(line.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="rounded-xl bg-[#F8F6F0] p-4 space-y-1.5 text-xs sm:text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-black/65">Tạm tính trước thuế</span>
                <span className="font-semibold">{fmtVnd(estimate.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-black/65">Thuế GTGT (VAT 8%)</span>
                <span className="font-semibold">{fmtVnd(estimate.vat)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#00552B] pt-2 border-t border-black/10">
                <span>Tổng cộng thanh toán</span>
                <span>{fmtVnd(estimate.total)}</span>
              </div>
            </div>

            <p className="text-[11px] text-black/60">
              Báo giá có hiệu lực trong 15 ngày. Đã bao gồm chi phí vận chuyển nội thành TP.HCM &amp; Hà Nội, hỗ trợ xuất hóa đơn điện tử VAT trong ngày.
            </p>

            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setShowQuoteModal(false)}
                className="px-4 py-2 rounded-lg border border-black/15 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                In / Lưu Báo Giá PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
