import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Building2,
  Calculator,
  CheckCircle2,
  MapPin,
  Package,
  Send,
  ShieldCheck,
  Store,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { fireAdminNotify } from '../lib/vietqr';

interface DistributorTier {
  id: string;
  badgeVi: string;
  badgeEn: string;
  nameVi: string;
  nameEn: string;
  volumeVi: string;
  volumeEn: string;
  discountVi: string;
  discountEn: string;
  marginPct: number;
  perksVi: string[];
  perksEn: string[];
}

const DISTRIBUTOR_TIERS: DistributorTier[] = [
  {
    id: 'shop_agency',
    badgeVi: 'CẤP 1 · KHỞI ĐẦU',
    badgeEn: 'TIER 1 · RETAIL',
    nameVi: 'Đại Lý Cửa Hàng & Quán Cà Phê',
    nameEn: 'Retail & Coffee Shop Agent',
    volumeVi: 'Từ 20 – 100 kg / tháng',
    volumeEn: '20 – 100 kg / month',
    discountVi: 'Chiết khấu 22% – 28%',
    discountEn: '22% – 28% Wholesale Discount',
    marginPct: 25,
    perksVi: [
      'Giao hàng toàn quốc, miễn phí vận chuyển từ 20 kg',
      'Tặng bộ kệ trưng bày mini, bảng giá & túi thử mẫu',
      'Xuất hóa đơn VAT & hồ sơ ATVSTP đầy đủ từng lô rang',
      'Hỗ trợ đào tạo pha Phin / Espresso chuẩn gu ROAR',
    ],
    perksEn: [
      'Nationwide shipping, free freight from 20 kg',
      'Complimentary mini display rack & tasting samples',
      'Full VAT invoices & food safety batch documentation',
      'Barista Phin & Espresso calibration support',
    ],
  },
  {
    id: 'province_distributor',
    badgeVi: 'CẤP 2 · PHỔ BIẾN NHẤT',
    badgeEn: 'TIER 2 · PROVINCIAL',
    nameVi: 'Đại Lý Phân Phối Tỉnh / Thành Phố',
    nameEn: 'Provincial / City Distributor',
    volumeVi: 'Từ 150 – 450 kg / tháng',
    volumeEn: '150 – 450 kg / month',
    discountVi: 'Chiết khấu 30% – 36% + Thưởng Quý',
    discountEn: '30% – 36% Discount + Quarterly Rebate',
    marginPct: 33,
    perksVi: [
      'Ưu tiên bảo hộ đại bàn quận/tỉnh & chuyển giao khách sỉ khu vực',
      'Hỗ trợ biển hiệu POSM, standee, đồng phục & tài liệu bán hàng',
      'Chính sách đổi trả hàng cận date linh hoạt theo quý',
      'Tặng thưởng doanh số cuối quý lên đến +4%',
    ],
    perksEn: [
      'Protected district/city territory & regional lead handoffs',
      'Full POSM signage, standees, and sales collateral',
      'Flexible quarterly freshness rotation policy',
      'Up to +4% quarterly volume achievement rebate',
    ],
  },
  {
    id: 'regional_master',
    badgeVi: 'CẤP 3 · ĐỘC QUYỀN',
    badgeEn: 'TIER 3 · MASTER',
    nameVi: 'Nhà Phân Phối Độc Quyền Khu Vực',
    nameEn: 'Exclusive Regional Master Distributor',
    volumeVi: 'Từ 500 kg+ / tháng',
    volumeEn: '500 kg+ / month',
    discountVi: 'Chiết khấu 38% – 45% + Công Nợ',
    discountEn: '38% – 45% Discount + Credit Terms',
    marginPct: 41,
    perksVi: [
      'Độc quyền phân phối toàn tỉnh/vùng & hỗ trợ ngân sách marketing',
      'Công nợ thương mại linh hoạt 15–30 ngày cho đối tác ký hợp đồng năm',
      'Hỗ trợ xe tải giao tận kho & rang riêng profile theo gu địa phương',
      'Đồng hành tổ chức sự kiện thử nếm, hội chợ & mở điểm bán mới',
    ],
    perksEn: [
      'Exclusive regional distribution rights & co-op marketing budget',
      'Flexible 15–30 day trade credit for annual partners',
      'Direct freight to warehouse & custom regional roast profiles',
      'Joint tasting events, trade shows & showroom launch support',
    ],
  },
];

export const DistributorPage: React.FC = () => {
  const { t, localePath } = useI18n();
  const { apiFetch, formatPrice, showToast } = useStore();

  const [selectedTier, setSelectedTier] = useState<string>('province_distributor');
  const [monthlyKg, setMonthlyKg] = useState<number>(180);

  // Registration form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [province, setProvince] = useState('');
  const [salesChannel, setSalesChannel] = useState('Cửa hàng đặc sản / Quán cà phê');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const avgRetailPerKg = 290000;
  const activeTierObj =
    monthlyKg >= 500
      ? DISTRIBUTOR_TIERS[2]
      : monthlyKg >= 150
        ? DISTRIBUTOR_TIERS[1]
        : DISTRIBUTOR_TIERS[0];
  const estimatedRevenue = monthlyKg * avgRetailPerKg;
  const estimatedProfit = Math.round(estimatedRevenue * (activeTierObj.marginPct / 100));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !province.trim()) {
      showToast(t('Vui lòng nhập Họ tên, Số điện thoại và Tỉnh/Thành phố.', 'Please enter your name, phone, and province.'));
      return;
    }
    setSubmitting(true);
    try {
      const tierObj = DISTRIBUTOR_TIERS.find((x) => x.id === selectedTier) || DISTRIBUTOR_TIERS[1];
      const message = [
        `[ĐĂNG KÝ ĐẠI LÝ PHÂN PHỐI]`,
        `Hạng đăng ký: ${tierObj.nameVi} (${tierObj.discountVi})`,
        `Tỉnh/TP: ${province.trim()}`,
        `Kênh phân phối: ${salesChannel}`,
        `Sản lượng dự kiến: ${monthlyKg} kg/tháng`,
        notes.trim() ? `Ghi chú: ${notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await apiFetch('/api/b2b/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryType: 'wholesale_partner',
          contactName: fullName.trim(),
          email: email.trim() || `daily.${phone.replace(/\D/g, '')}@roarcoffee.vn`,
          phone: phone.trim(),
          companyName: companyName.trim() || `${fullName.trim()} (${province.trim()})`,
          businessType: `Đại lý phân phối · ${tierObj.nameVi}`,
          estimatedVolume: `${monthlyKg} kg/tháng`,
          country: province.trim(),
          message,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể gửi hồ sơ đăng ký lúc này.', 'Could not submit application right now.'));
        return;
      }
      const refCode = `DL-${String(d.inquiryId || d.id || Date.now()).slice(-6)}`;
      setSubmittedRef(refCode);
      try {
        const cacheKey = 'roar_distributor_portal_cache_v1';
        const prev = JSON.parse(window.localStorage.getItem(cacheKey) || '[]');
        const list = Array.isArray(prev) ? prev : [];
        list.unshift({
          refCode,
          fullName: fullName.trim(),
          companyName: companyName.trim() || fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          province: province.trim(),
          tierKey: selectedTier,
          tierNameVi: tierObj.nameVi,
          tierNameEn: tierObj.nameEn,
          monthlyKg: Number(monthlyKg) || 50,
          salesChannel,
          status: 'new',
          createdAt: new Date().toISOString(),
        });
        window.localStorage.setItem(cacheKey, JSON.stringify(list.slice(0, 30)));
      } catch {
        // ignore storage quota errors
      }
      fireAdminNotify({
        eventType: 'inquiry',
        reference: refCode,
        title: `Đăng ký Đại Lý Phân Phối mới · ${province.trim()}`,
        customerName: fullName.trim(),
        contact: `${phone.trim()}${email.trim() ? ` · ${email.trim()}` : ''}`,
        summary: `${tierObj.nameVi} · ${monthlyKg} kg/tháng · ${salesChannel}`,
      });
      showToast(t('Đã gửi hồ sơ đăng ký Đại lý Phân phối thành công!', 'Distributor application submitted successfully!'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Editorial Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-[#062416] via-[#0B3521] to-[#111B16] text-[#F8F5EF] border border-[#C6A667]/35 p-6 sm:p-9 relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Store className="w-4 h-4" />
              <span>{t('HỆ THỐNG PHÂN PHỐI TOÀN QUỐC ROAR COFFEE®', 'ROAR COFFEE® NATIONWIDE DISTRIBUTION')}</span>
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold leading-tight text-balance">
              {t(
                'Đăng Ký Trở Thành Đại Lý Phân Phối Cà Phê ROAR COFFEE®',
                'Become an Official ROAR COFFEE® Distributor'
              )}
            </h1>
            <p className="text-sm text-[#F8F5EF]/80 max-w-2xl leading-relaxed">
              {t(
                'Hợp tác trực tiếp cùng xưởng rang ROAR Tây Nguyên: chiết khấu minh bạch 22%–45%, bảo hộ địa bàn, nguồn hàng rang mới mỗi ngày và đầy đủ hóa đơn VAT, chứng nhận ATVSTP.',
                'Partner directly with ROAR Highlands Roastery: 22%–45% wholesale margins, protected territories, daily fresh roasting, and full VAT & food-safety certification.'
              )}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#form-dang-ky-dai-ly"
                className="px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{t('Đăng ký mở Đại lý ngay', 'Apply as Distributor')}</span>
              </a>
              <Link
                to={localePath('/cong-dai-ly')}
                className="px-4 py-2.5 rounded-lg bg-white/12 hover:bg-white/22 border border-[#C6A667]/45 text-[#F8F5EF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Store className="w-4 h-4 text-[#C6A667]" />
                <span>{t('Cổng Đại Lý & Tra Cứu Hồ Sơ', 'Distributor Portal & Lookup')}</span>
              </Link>
              <Link
                to={localePath('/du-toan-quan-cafe')}
                className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[#F8F5EF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Calculator className="w-4 h-4 text-[#C6A667]" />
                <span>{t('Dự toán mở quán cà phê', 'Cafe Budget Calculator')}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-2.5 text-center">
            {[
              { val: '22–45%', labelVi: 'Chiết khấu trực tiếp', labelEn: 'Wholesale Margin' },
              { val: '24h', labelVi: 'Rang mới & xuất xưởng', labelEn: 'Fresh Roast Dispatch' },
              { val: '63', labelVi: 'Tỉnh thành giao hàng', labelEn: 'Provinces Covered' },
              { val: '100%', labelVi: 'Hóa đơn VAT & ATVSTP', labelEn: 'VAT & Certified' },
            ].map((s) => (
              <div key={s.val} className="rounded-xl bg-black/30 border border-white/10 p-3">
                <p className="text-xl sm:text-2xl font-mono font-extrabold text-[#C6A667] tabular-nums">{s.val}</p>
                <p className="text-[11px] text-[#F8F5EF]/75 mt-0.5">{t(s.labelVi, s.labelEn)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Distributor Tiers */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Chính Sách Chiết Khấu & Quyền Lợi', 'Tiers & Wholesale Benefits')}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('3 Cấp Độ Đại Lý & Nhà Phân Phối ROAR', '3 ROAR Distributor Partnership Tiers')}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {DISTRIBUTOR_TIERS.map((tier) => {
            const selected = selectedTier === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-all ${
                  selected
                    ? 'bg-[#00552B]/5 dark:bg-[#162820] border-2 border-[#00552B] dark:border-[#C6A667] shadow-md'
                    : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                      {t(tier.badgeVi, tier.badgeEn)}
                    </span>
                    <Award className="w-4 h-4 text-[#C6A667]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {t(tier.nameVi, tier.nameEn)}
                    </h3>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                      {t(tier.volumeVi, tier.volumeEn)}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-[#C6A667]/25">
                    <p className="text-sm font-extrabold text-[#00552B] dark:text-[#C6A667]">
                      {t(tier.discountVi, tier.discountEn)}
                    </p>
                  </div>
                  <ul className="space-y-2 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80">
                    {(t('vi', 'en') === 'vi' ? tier.perksVi : tier.perksEn).map((perk, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href="#form-dang-ky-dai-ly"
                  onClick={() => setSelectedTier(tier.id)}
                  className={`w-full py-2.5 rounded-lg text-center text-xs font-bold transition-colors ${
                    selected
                      ? 'bg-[#00552B] hover:bg-[#003D25] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {selected ? t('Đang chọn hạng này · Điền đơn ↓', 'Selected · Apply Below ↓') : t('Chọn hạng đại lý này', 'Select This Tier')}
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Profit Estimator + Registration Form */}
      <section id="form-dang-ky-dai-ly" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 cols: Margin Simulator & Support Guarantees */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
              <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Ước Tính Lợi Nhuận Đại Lý / Tháng', 'Monthly Distributor Margin Estimator')}
              </h3>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Sản lượng bán dự kiến', 'Estimated Monthly Volume')}</span>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] text-sm tabular-nums">
                  {monthlyKg} kg / {t('tháng', 'mo')}
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={1000}
                step={10}
                value={monthlyKg}
                onChange={(e) => setMonthlyKg(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50">
                <span>20 kg</span>
                <span>150 kg</span>
                <span>500 kg</span>
                <span>1.000 kg</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3">
                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Mức chiết khấu áp dụng', 'Qualifying Margin')}</p>
                <p className="text-lg font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                  ~{activeTierObj.marginPct}%
                </p>
              </div>
              <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/30 border border-[#00552B]/20 p-3">
                <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-semibold">{t('Lợi nhuận gộp dự kiến', 'Est. Monthly Profit')}</p>
                <p className="text-lg font-mono font-extrabold text-[#00552B] dark:text-[#FDE68A] tabular-nums mt-0.5">
                  {formatPrice(estimatedProfit)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3 text-xs">
            <h4 className="font-bold text-sm text-[#202020] dark:text-[#F1EFEA]">
              {t('Cam Kết Đồng Hành Từ Xưởng Rang ROAR', 'Roastery Partner Guarantees')}
            </h4>
            {[
              { icon: <Truck className="w-4 h-4" />, text: t('Giao nhanh 24–72h toàn quốc, đóng van 1 chiều chuẩn xuất khẩu.', '24–72h nationwide dispatch with export-grade one-way valves.') },
              { icon: <ShieldCheck className="w-4 h-4" />, text: t('100% rang mộc nguyên chất, hoàn tiền 200% nếu phát hiện pha trộn.', '100% pure roast, backed by batch traceability and lab reports.') },
              { icon: <Package className="w-4 h-4" />, text: t('Hỗ trợ đầy đủ dòng: Hạt rang, Rang xay Phin, Phin giấy, Hòa tan, Tiêu Tây Nguyên.', 'Full catalog: Whole Beans, Ground Phin, Drip Bag, Instant & Pepper.') },
              { icon: <Users className="w-4 h-4" />, text: t('Chuyên viên B2B phụ trách riêng, phản hồi báo giá trong 2 giờ làm việc.', 'Dedicated B2B specialist responding within 2 business hours.') },
            ].map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-[#202020]/80 dark:text-[#F1EFEA]/80">
                <span className="text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5">{item.icon}</span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right 7 cols: Application Form */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/30 p-5 sm:p-7 shadow-sm">
          {submittedRef ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#00552B]/15 text-[#00552B] dark:text-[#86EFAC] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('MÃ HỒ SƠ ĐẠI LÝ:', 'APPLICATION REF:')} {submittedRef}
                </p>
                <h3 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Đã Tiếp Nhận Hồ Sơ Đăng Ký Đại Lý Phân Phối!', 'Distributor Application Received!')}
                </h3>
                <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-md mx-auto">
                  {t(
                    'Phòng Kinh Doanh Phân Phối ROAR COFFEE® sẽ gửi Bảng Giá Sỉ Đại Lý & liên hệ qua Zalo/SĐT của bạn trong vòng 2 giờ làm việc.',
                    'Our Wholesale Distribution team will send the official price sheet and contact you within 2 business hours.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="px-4 py-2 rounded-lg border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667] text-xs font-bold cursor-pointer"
                >
                  {t('Gửi thêm hồ sơ khác', 'Submit Another Application')}
                </button>
                <Link
                  to={localePath('/coffee/roasted-beans')}
                  className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold"
                >
                  {t('Xem bảng giá Hạt Rang Sỉ →', 'View Roasted Bean Tiers →')}
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="border-b border-[#202020]/10 dark:border-white/10 pb-3">
                <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Đơn Đăng Ký Trở Thành Đại Lý Phân Phối', 'Distributor Partnership Application')}</span>
                </h3>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t(
                    'Điền thông tin để nhận Bảng Giá Đại Lý chi tiết + Bộ Mẫu Rang Thử miễn phí.',
                    'Complete your details to receive the wholesale distributor price list and complimentary roast sample kit.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Họ và tên người liên hệ *', 'Full Name *')}
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Số điện thoại / Zalo *', 'Phone / Zalo *')}
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901 234 567"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Email nhận bảng giá', 'Email Address')}
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="daily@congty.vn"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    {t('Tỉnh / Thành phố dự kiến phân phối *', 'Target Province / City *')}
                  </span>
                  <input
                    type="text"
                    required
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="TP.HCM, Hà Nội, Đà Nẵng, Đắk Lắk..."
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Tên cửa hàng / Công ty (nếu có)', 'Shop / Company Name')}
                  </span>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Cửa hàng Đặc Sản / Công ty TNHH..."
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Hạng Đại lý mong muốn', 'Desired Distributor Tier')}
                  </span>
                  <select
                    value={selectedTier}
                    onChange={(e) => setSelectedTier(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  >
                    {DISTRIBUTOR_TIERS.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {t(`${tier.nameVi} (${tier.discountVi})`, `${tier.nameEn} (${tier.discountEn})`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Kênh phân phối chính', 'Primary Distribution Channel')}
                  </span>
                  <select
                    value={salesChannel}
                    onChange={(e) => setSalesChannel(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  >
                    <option value="Cửa hàng đặc sản / Quán cà phê">{t('Cửa hàng đặc sản / Quán cà phê', 'Specialty Store / Coffee Shop')}</option>
                    <option value="Phân phối sỉ cho chuỗi quán HORECA">{t('Phân phối sỉ cho chuỗi quán HORECA', 'HORECA Cafe Wholesale Network')}</option>
                    <option value="Siêu thị mini / Cửa hàng tiện lợi">{t('Siêu thị mini / Cửa hàng tiện lợi', 'Mini-Mart / Retail Chain')}</option>
                    <option value="Thương mại điện tử / Livestream / Quà Tết">{t('Thương mại điện tử / Livestream / Quà Tết', 'E-Commerce / Livestream / Corporate Gifts')}</option>
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Nhu cầu mẫu thử & ghi chú thêm', 'Sample Request & Additional Notes')}
                  </span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t(
                      'Ví dụ: Cần nhận mẫu thử Robusta Hạt Rang + Phin Giấy + bảng giá chiết khấu 200kg/tháng...',
                      'E.g., Requesting roasted Robusta + Drip Bag samples & 200kg/mo wholesale sheet...'
                    )}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? t('Đang gửi hồ sơ...', 'Submitting Application...')
                    : t('Gửi Hồ Sơ Đăng Ký Đại Lý Phân Phối', 'Submit Distributor Application')}
                </span>
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
