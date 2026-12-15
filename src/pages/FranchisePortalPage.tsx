import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Coffee,
  Send,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

type PackageTierId = 'cart' | 'kiosk' | 'standard';

interface FranchisePackage {
  id: PackageTierId;
  name: string;
  subtitle: string;
  investmentVnd: number;
  spaceReq: string;
  defaultDailyCups: number;
  defaultAvgPrice: number;
  defaultMonthlyRent: number;
  defaultMonthlyStaff: number;
  highlights: string[];
}

const PACKAGES: FranchisePackage[] = [
  {
    id: 'cart',
    name: 'Xe Cà Phê Takeaway',
    subtitle: 'Vốn gọn · Hoàn vốn nhanh tại mặt tiền văn phòng & cổng trường',
    investmentVnd: 39_000_000,
    spaceReq: '2 – 4 m² · 1 Barista',
    defaultDailyCups: 95,
    defaultAvgPrice: 25_000,
    defaultMonthlyRent: 4_500_000,
    defaultMonthlyStaff: 7_500_000,
    highlights: [
      'Xe quầy inox bọc gỗ nhận diện ROAR Café + bảng menu LED',
      'Máy pha Espresso 1 group + máy xay + bộ dụng cụ pha chế',
      'Tặng 10 kg hạt ROAR Signature + 1.000 ly in logo & đào tạo 3 ngày',
      'Tích hợp sẵn phần mềm kho BOM & đặt nguyên liệu về công ty',
    ],
  },
  {
    id: 'kiosk',
    name: 'Kiosk Văn Phòng & TTTM',
    subtitle: 'Mô hình tối ưu sảnh tòa nhà, bệnh viện, khu công nghệ cao',
    investmentVnd: 95_000_000,
    spaceReq: '8 – 15 m² · 2 Barista',
    defaultDailyCups: 180,
    defaultAvgPrice: 32_000,
    defaultMonthlyRent: 14_000_000,
    defaultMonthlyStaff: 16_000_000,
    highlights: [
      'Quầy Kiosk trọn gói + máy pha 2 group công suất cao + tủ mát trưng bày',
      'Hệ thống QR Self-Order tại quầy tự động trừ kho BOM từng ly',
      'Chuyển giao 22 công thức đồ uống chuẩn ROAR + kiểm soát giá vốn ≤ 32%',
      'Hỗ trợ khai trương, bảng hiệu & cung ứng hạt rang tươi hàng tuần',
    ],
  },
  {
    id: 'standard',
    name: 'Quán ROAR Standard',
    subtitle: 'Không gian trải nghiệm cà phê đặc sản & tiếp khách doanh nghiệp',
    investmentVnd: 280_000_000,
    spaceReq: '45 – 90 m² · 3 – 4 Nhân sự',
    defaultDailyCups: 310,
    defaultAvgPrice: 42_000,
    defaultMonthlyRent: 38_000_000,
    defaultMonthlyStaff: 34_000_000,
    highlights: [
      'Thiết kế 3D & thi công nhận diện ROAR Emerald – Đồng Thau hoàn chỉnh',
      'Quầy Espresso bar + khu Pour-Over + kệ bán lẻ cà phê hạt/phin giấy',
      'Trọn bộ ERP chuỗi ROAR Café: kho BOM, đối soát hao hụt & báo cáo P&L',
      'Miễn phí bản quyền thương hiệu năm đầu + hỗ trợ Marketing khu vực',
    ],
  },
];

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

function fmtMillion(v: number): string {
  return `${(v / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
}

export function FranchisePortalPage() {
  const { showToast } = useStore();
  const { t } = useI18n();

  const [selectedTier, setSelectedTier] = useState<PackageTierId>('kiosk');
  const activePkg = useMemo(() => PACKAGES.find((p) => p.id === selectedTier) || PACKAGES[1], [selectedTier]);

  // Interactive ROI inputs
  const [dailyCups, setDailyCups] = useState<number>(PACKAGES[1].defaultDailyCups);
  const [avgPrice, setAvgPrice] = useState<number>(PACKAGES[1].defaultAvgPrice);
  const [monthlyRent, setMonthlyRent] = useState<number>(PACKAGES[1].defaultMonthlyRent);
  const [monthlyStaff, setMonthlyStaff] = useState<number>(PACKAGES[1].defaultMonthlyStaff);

  // Application form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState('');

  const handleSelectPackage = (pkg: FranchisePackage) => {
    setSelectedTier(pkg.id);
    setDailyCups(pkg.defaultDailyCups);
    setAvgPrice(pkg.defaultAvgPrice);
    setMonthlyRent(pkg.defaultMonthlyRent);
    setMonthlyStaff(pkg.defaultMonthlyStaff);
  };

  const roi = useMemo(() => {
    const monthlyRevenue = dailyCups * avgPrice * 30;
    const bomCogs = Math.round(monthlyRevenue * 0.31); // ROAR BOM standard ~31%
    const utilitiesAndOps = Math.round(monthlyRevenue * 0.06);
    const totalMonthlyCost = bomCogs + monthlyRent + monthlyStaff + utilitiesAndOps;
    const monthlyNetProfit = monthlyRevenue - totalMonthlyCost;
    const paybackMonths =
      monthlyNetProfit > 0 ? Number((activePkg.investmentVnd / monthlyNetProfit).toFixed(1)) : 60;
    const annualRoiPct =
      activePkg.investmentVnd > 0 ? Math.round(((monthlyNetProfit * 12) / activePkg.investmentVnd) * 100) : 0;
    return {
      monthlyRevenue,
      bomCogs,
      utilitiesAndOps,
      monthlyNetProfit,
      paybackMonths,
      annualRoiPct,
    };
  }, [dailyCups, avgPrice, monthlyRent, monthlyStaff, activePkg.investmentVnd]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      showToast('Vui lòng nhập họ tên và số điện thoại liên hệ.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/franchise/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageTier: selectedTier,
          fullName,
          phone,
          email,
          city,
          expectedBudgetVnd: activePkg.investmentVnd,
          estDailyCups: dailyCups,
          estPaybackMonths: roi.paybackMonths,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Không thể gửi hồ sơ nhượng quyền.');
        return;
      }
      setSubmittedCode(data.applicationCode);
      showToast(`Đã tiếp nhận hồ sơ nhượng quyền ${data.applicationCode}.`);
      setNotes('');
    } catch {
      showToast('Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#202020]/10 dark:border-white/10 pb-8">
        <div className="space-y-3 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            ROAR CAFÉ FRANCHISE · 3 MÔ HÌNH ĐẦU TƯ CHUẨN HÓA BOM
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
            {t('Nhượng Quyền ROAR Café & Tính Hoàn Vốn ROI', 'ROAR Café Franchise & ROI Payback Estimator')}
          </h1>
          <p className="text-sm sm:text-base text-[#202020]/70 dark:text-[#F4F1EA]/70">
            Mô hình vận hành tinh gọn từ nguồn rang xay trực tiếp nhà máy ROAR — tích hợp sẵn phần mềm quản lý chuỗi, định mức kho BOM kiểm soát thất thoát và QR đặt món tại quầy.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/roar-cafe-chain"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] whitespace-nowrap"
          >
            <Store className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            Xem Demo ERP Chuỗi BOM
          </Link>
          <a
            href="#franchise-apply-form"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            Đăng ký khảo sát mặt bằng
          </a>
        </div>
      </div>

      {/* 3 Franchise Packages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {PACKAGES.map((pkg) => {
          const isSelected = pkg.id === selectedTier;
          return (
            <div
              key={pkg.id}
              onClick={() => handleSelectPackage(pkg)}
              className={`rounded-2xl border p-6 flex flex-col justify-between space-y-5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#00552B] bg-[#F7FAF8] dark:bg-[#11221A] ring-1 ring-[#00552B]'
                  : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] hover:border-[#00552B]/50'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">{pkg.spaceReq}</span>
                  {pkg.id === 'kiosk' && (
                    <span className="font-semibold text-[#8A6924] dark:text-[#E7C67D]">Phổ biến nhất</span>
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">{pkg.name}</h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65 mt-1">{pkg.subtitle}</p>
                </div>
                <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <p className="text-xs text-[#202020]/55 dark:text-white/55">Tổng mức đầu tư trọn gói từ</p>
                  <p className="text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                    {fmtMillion(pkg.investmentVnd)}
                  </p>
                </div>
                <ul className="space-y-2 pt-2 text-xs text-[#202020]/80 dark:text-[#F4F1EA]/80">
                  {pkg.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#7CE0AD] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPackage(pkg);
                }}
                className={`w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                  isSelected
                    ? 'bg-[#00552B] text-white'
                    : 'border border-[#202020]/15 dark:border-white/15 text-[#1A1F1C] dark:text-[#F4F1EA]'
                }`}
              >
                {isSelected ? 'Đang tính ROI cho gói này' : 'Chọn gói & tính ROI'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Interactive ROI & Payback Calculator + Franchise Application Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: ROI Calculator */}
        <div className="xl:col-span-7 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                Dự Toán Doanh Thu &amp; Thời Gian Hoàn Vốn — {activePkg.name}
              </h2>
              <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-1">
                Kéo thanh trượt theo thực tế mặt bằng dự kiến của bạn. Giá vốn nguyên liệu tính chuẩn 31% theo công thức BOM nhà máy ROAR.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="font-medium">Sản lượng bán trung bình / ngày</span>
                <strong className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">{dailyCups} ly/ngày</strong>
              </div>
              <input
                type="range"
                min={40}
                max={600}
                step={5}
                value={dailyCups}
                onChange={(e) => setDailyCups(Number(e.target.value))}
                className="w-full accent-[#00552B]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="font-medium">Giá bán trung bình / ly</span>
                <strong className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">{fmtVnd(avgPrice)}</strong>
              </div>
              <input
                type="range"
                min={18000}
                max={65000}
                step={1000}
                value={avgPrice}
                onChange={(e) => setAvgPrice(Number(e.target.value))}
                className="w-full accent-[#00552B]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="font-medium">Thuê mặt bằng / tháng</span>
                <strong className="font-mono tabular-nums">{fmtMillion(monthlyRent)}</strong>
              </div>
              <input
                type="range"
                min={2_000_000}
                max={80_000_000}
                step={500_000}
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Number(e.target.value))}
                className="w-full accent-[#00552B]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="font-medium">Nhân sự vận hành / tháng</span>
                <strong className="font-mono tabular-nums">{fmtMillion(monthlyStaff)}</strong>
              </div>
              <input
                type="range"
                min={5_000_000}
                max={70_000_000}
                step={500_000}
                value={monthlyStaff}
                onChange={(e) => setMonthlyStaff(Number(e.target.value))}
                className="w-full accent-[#00552B]"
              />
            </div>
          </div>

          {/* Result Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 pt-2">
            <div className="rounded-xl bg-[#0B2217] text-[#F4F1EA] p-4">
              <p className="text-[11px] text-[#C6A667]">Thời gian hoàn vốn dự kiến</p>
              <p className="text-2xl font-bold tabular-nums mt-1">
                {roi.monthlyNetProfit > 0 ? `${roi.paybackMonths} tháng` : 'Chưa hòa vốn'}
              </p>
              <p className="text-[11px] text-[#F4F1EA]/70 mt-1 tabular-nums">
                Vốn gốc: {fmtMillion(activePkg.investmentVnd)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F6F0] dark:bg-[#0E1612] p-4">
              <p className="text-[11px] text-[#202020]/60 dark:text-[#F4F1EA]/60">Lợi nhuận ròng / tháng</p>
              <p
                className={`text-xl font-bold tabular-nums mt-1 ${
                  roi.monthlyNetProfit > 0 ? 'text-[#00552B] dark:text-[#7CE0AD]' : 'text-red-600'
                }`}
              >
                {fmtVnd(roi.monthlyNetProfit)}
              </p>
              <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-1 tabular-nums">
                ROI năm đầu: {roi.annualRoiPct}%
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F6F0] dark:bg-[#0E1612] p-4 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[#202020]/60 dark:text-[#F4F1EA]/60">Doanh thu / tháng</p>
              <p className="text-xl font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA] mt-1">
                {fmtVnd(roi.monthlyRevenue)}
              </p>
              <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-1 tabular-nums">
                Giá vốn BOM (31%): {fmtMillion(roi.bomCogs)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="flex items-start gap-2">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
              <span>Hạt rang tươi giá gốc nhà máy, chiết khấu theo sản lượng chuỗi.</span>
            </div>
            <div className="flex items-start gap-2">
              <TrendingUp className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
              <span>Định mức BOM chuẩn từng gram giúp khóa chặt biên lãi 65–70%.</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
              <span>Cam kết bảo hộ khoảng cách bán kính 500m cho đối tác nhượng quyền.</span>
            </div>
          </div>
        </div>

        {/* Right: Franchise Application Form */}
        <form
          id="franchise-apply-form"
          onSubmit={handleApply}
          className="xl:col-span-5 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Hồ sơ đồng hành phát triển điểm bán
            </p>
            <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA] mt-0.5">
              Đăng Ký Tư Vấn &amp; Khảo Sát Mặt Bằng
            </h2>
            <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-1">
              Gói đang chọn: <strong>{activePkg.name}</strong> ({fmtMillion(activePkg.investmentVnd)}) · Hoàn vốn dự kiến{' '}
              <strong>{roi.paybackMonths} tháng</strong>.
            </p>
          </div>

          {submittedCode && (
            <div className="rounded-xl bg-[#00552B]/10 border border-[#00552B]/25 p-4 text-xs space-y-1">
              <p className="font-bold text-[#00552B] dark:text-[#7CE0AD]">
                Đã tiếp nhận hồ sơ nhượng quyền #{submittedCode}
              </p>
              <p className="text-[#202020]/75 dark:text-[#F4F1EA]/75">
                Đội ngũ phát triển chuỗi ROAR Café sẽ liên hệ trong vòng 4 giờ làm việc để gửi bộ hồ sơ pháp lý và lịch khảo sát mặt bằng.
              </p>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                Họ tên nhà đầu tư / Đối tác *
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Hoàng Nam"
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  Số điện thoại / Zalo *
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0909 888 777"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  Tỉnh / Thành phố dự kiến
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="TP. Hồ Chí Minh"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                Email nhận bộ Hồ sơ nhượng quyền &amp; Bảng tính P&amp;L
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@company.vn"
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                Hiện trạng mặt bằng / Ghi chú thêm
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Đã có mặt bằng 12m² sảnh cao ốc Quận 1, dự kiến khai trương tháng tới..."
                className="w-full px-3 py-2.5 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
          >
            {submitting ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ đăng ký nhượng quyền ROAR'}
          </button>
        </form>
      </div>
    </div>
  );
}
