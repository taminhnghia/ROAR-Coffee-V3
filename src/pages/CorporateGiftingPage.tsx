import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Box,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Gift,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Product3DShowcaseModal } from '../components/Product3DShowcaseModal';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { upsertJsonLd } from '../lib/routeSeo';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

interface GiftPackagePreset {
  id: string;
  tierVi: string;
  tierEn: string;
  nameVi: string;
  nameEn: string;
  budgetPerBox: number;
  itemsVi: string[];
  itemsEn: string[];
  highlightVi: string;
  highlightEn: string;
}

const GIFT_PRESETS: GiftPackagePreset[] = [
  {
    id: 'tri-an-249k',
    tierVi: 'Dòng Tri Ân · Ngân Sách Tối Ưu',
    tierEn: 'Smart Event & Team Box',
    nameVi: 'Hộp Quà ROAR Tri Ân Tinh Gọn',
    nameEn: 'ROAR Essential Team Appreciation Box',
    budgetPerBox: 249000,
    itemsVi: [
      '01 Cà phê rang xay ROAR Robusta Honey (250g)',
      '01 Hộp Phin Giấy ROAR rang mộc (5 gói tiện lợi)',
      '01 Thiệp chúc mừng in logo doanh nghiệp miễn phí',
      'Hộp quà Kraft mỹ thuật ép dây ruy băng xanh lục',
    ],
    itemsEn: [
      '01 ROAR Robusta Honey Ground Coffee (250g)',
      '01 ROAR Pure-Roast Drip Bag Pack (5 sachets)',
      '01 Complimentary company-logo greeting card',
      'Artisanal kraft gift box with emerald ribbon',
    ],
    highlightVi: 'Tối ưu ngân sách 200K–300K cho quà sự kiện, onboarding nhân sự & tặng số lượng lớn (20–500 hộp).',
    highlightEn: 'Ideal 200K–300K budget tier for events, employee onboarding & high-volume gifting.',
  },
  {
    id: 'khoi-nguyen',
    tierVi: 'Dòng Khởi Nguyên · Tiêu Chuẩn',
    tierEn: 'Essential Heritage Box',
    nameVi: 'Hộp Quà ROAR Khởi Nguyên',
    nameEn: 'ROAR Origin Starter Gift Box',
    budgetPerBox: 420000,
    itemsVi: [
      '01 Cà phê rang xay ROAR Phin (250g)',
      '01 Cà phê túi lọc ROAR Drip Bag hộp 10 gói',
      '01 Phin nhôm khắc logo ROAR / logo doanh nghiệp',
      'Thiệp chúc mừng & hộp giấy mỹ thuật ép kim xanh lục',
    ],
    itemsEn: [
      '01 ROAR Phin Ground Coffee (250g)',
      '01 ROAR Drip Bag Box (10 sachets)',
      '01 Custom Laser-Engraved Aluminum Phin',
      'Greeting card & emerald foil-stamped rigid gift box',
    ],
    highlightVi: 'Phù hợp quà tặng nhân sự, sự kiện hội nghị & khách hàng phổ thông.',
    highlightEn: 'Ideal for team gifting, conferences & broad client appreciation.',
  },
  {
    id: 'di-san-phin-hat',
    tierVi: 'Dòng Di Sản · Bán Chạy Nhất',
    tierEn: 'Bestseller · Heritage Executive',
    nameVi: 'Hộp Quà ROAR Di Sản Phin & Hạt',
    nameEn: 'ROAR Heritage Coffee & Highland Nuts Set',
    budgetPerBox: 680000,
    itemsVi: [
      '01 Cà phê rang xay ROAR Đậm (500g)',
      '01 Cà phê rang hạt ROAR Arabica Cầu Đất (250g)',
      '01 Hũ Hạt Macca Đắk Lắk nứt vỏ rang mộc (250g)',
      '01 Ly Sứ ROAR Heritage in logo doanh nghiệp',
      'Hộp cứng nam châm bọc vải Linen & túi giấy đồng bộ',
    ],
    itemsEn: [
      '01 ROAR Dam Bold Ground Coffee (500g)',
      '01 ROAR Cau Dat Arabica Whole Bean (250g)',
      '01 Dak Lak Roasted Macadamia Jar (250g)',
      '01 Custom-Branded ROAR Heritage Ceramic Mug',
      'Magnetic linen-wrapped gift box & matching carry bag',
    ],
    highlightVi: 'Lựa chọn hàng đầu cho đối tác chiến lược, quà Tết & tri ân khách hàng doanh nghiệp.',
    highlightEn: 'Top choice for strategic partners, Tet hampers & corporate milestones.',
  },
  {
    id: 'reserve-vip',
    tierVi: 'Dòng Thượng Hạng · VIP Reserve',
    tierEn: 'VIP Reserve Collection',
    nameVi: 'Hộp Quà ROAR Reserve Thượng Hạng',
    nameEn: 'ROAR Reserve Presidential Box',
    budgetPerBox: 1250000,
    itemsVi: [
      '01 Cà phê rang hạt ROAR Fine Robusta Honey Limited (250g)',
      '01 Cà phê rang hạt ROAR Arabica Cầu Đất Washed (250g)',
      '01 Bộ Hạt Dinh Dưỡng Tây Nguyên (Macca + Hạt Điều Rang Củi)',
      '01 Bình Giữ Nhiệt ROAR Khắc Tên Riêng từng lãnh đạo',
      '01 Thẻ Đặc Quyền ROAR Club Gold & Giấy Chứng Nhận Lô Rang',
    ],
    itemsEn: [
      '01 ROAR Fine Robusta Honey Limited Whole Bean (250g)',
      '01 ROAR Cau Dat Washed Arabica Whole Bean (250g)',
      '01 Central Highlands Gourmet Nut Duo (Macadamia & Cashew)',
      '01 Individually Engraved ROAR Insulated Tumbler',
      '01 ROAR Club Gold Privilege Card & Roast Lot Certificate',
    ],
    highlightVi: 'Thiết kế riêng cho Ban Lãnh Đạo, VIP Banking, Bất Động Sản & Đối tác Quốc tế.',
    highlightEn: 'Tailored for C-suite executives, private banking, real estate & global VIPs.',
  },
];

function computeDiscountPct(qty: number): number {
  if (qty >= 1000) return 22;
  if (qty >= 500) return 18;
  if (qty >= 200) return 14;
  if (qty >= 100) return 10;
  if (qty >= 50) return 7;
  return 5;
}

interface QuoteResult {
  id?: number;
  quote_code: string;
  company_name: string;
  contact_name: string;
  phone: string;
  email: string;
  budget_per_box: number;
  quantity: number;
  discount_pct: number;
  subtotal_vnd: number;
  final_total_vnd: number;
  greeting_note?: string;
  created_at?: string;
}

export const CorporateGiftingPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, formatPrice, showToast } = useStore();

  const [selectedPresetId, setSelectedPresetId] = useState<string>('di-san-phin-hat');
  const [quantity, setQuantity] = useState<number>(100);
  const [budgetPerBox, setBudgetPerBox] = useState<number>(680000);
  const [customLogoEmboss, setCustomLogoEmboss] = useState(true);
  const [needVatInvoice, setNeedVatInvoice] = useState(true);

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [greetingNote, setGreetingNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedQuote, setSubmittedQuote] = useState<QuoteResult | null>(null);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [copiedInstantBudget, setCopiedInstantBudget] = useState(false);
  const [exportingProposal, setExportingProposal] = useState(false);
  const [viewer3DOpen, setViewer3DOpen] = useState(false);

  const activePreset = useMemo(
    () => GIFT_PRESETS.find((p) => p.id === selectedPresetId) || GIFT_PRESETS[1],
    [selectedPresetId]
  );

  const discountPct = computeDiscountPct(quantity);
  const subtotalVnd = Math.max(10, quantity) * Math.max(100000, budgetPerBox);
  const discountVnd = Math.round((subtotalVnd * discountPct) / 100);
  const finalTotalVnd = Math.max(0, subtotalVnd - discountVnd);
  const discountedUnitVnd = Math.round(finalTotalVnd / Math.max(10, quantity));
  const vatAmountVnd = needVatInvoice ? Math.round(finalTotalVnd * 0.08) : 0;
  const grandTotalWithVatVnd = finalTotalVnd + vatAmountVnd;

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    upsertJsonLd('roar-corporate-gift-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'OfferCatalog',
      name: t('Quà Tặng Cà Phê Doanh Nghiệp In Logo — ROAR COFFEE®', 'ROAR COFFEE® Bespoke Corporate Coffee Gifting'),
      url: `${origin}${localePath('/qua-tang-doanh-nghiep')}`,
      itemListElement: GIFT_PRESETS.map((p) => ({
        '@type': 'Offer',
        name: lang === 'vi' ? p.nameVi : p.nameEn,
        priceCurrency: 'VND',
        price: String(p.budgetPerBox),
        availability: 'https://schema.org/InStock',
      })),
    });
    return () => {
      upsertJsonLd('roar-corporate-gift-jsonld', null);
    };
  }, [lang, localePath, t]);

  const handleCopyInstantBudgetZalo = async () => {
    const text = [
      `🎁 DỰ TOÁN QUÀ TẶNG DOANH NGHIỆP ROAR COFFEE®`,
      `• Gói đề xuất: ${activePreset.nameVi}`,
      `• Quy cách: ${quantity.toLocaleString('vi-VN')} hộp × ${budgetPerBox.toLocaleString('vi-VN')}₫/hộp`,
      `• Chiết khấu B2B (-${discountPct}%): chỉ còn ~${discountedUnitVnd.toLocaleString('vi-VN')}₫/hộp (tiết kiệm ${discountVnd.toLocaleString('vi-VN')}₫)`,
      `• Tổng chưa VAT: ${finalTotalVnd.toLocaleString('vi-VN')}₫`,
      needVatInvoice ? `• Tổng đã gồm VAT 8%: ${grandTotalWithVatVnd.toLocaleString('vi-VN')}₫` : '',
      customLogoEmboss ? `• Miễn phí ép kim logo doanh nghiệp trên hộp (từ 50 hộp)` : '',
      `🔗 Xem chi tiết & yêu cầu hộp mẫu thử: https://roarcoffee.vn/qua-tang-doanh-nghiep`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInstantBudget(true);
      showToast(t('Đã chép Dự Toán Ngân Sách — dán gửi Zalo Sếp / Phòng HR ngay!', 'Budget estimate copied for Zalo/HR!'));
      window.setTimeout(() => setCopiedInstantBudget(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  const handleExportProposalCard = async () => {
    setExportingProposal(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
      await exportViralStoryCardPng({
        kicker: 'ROAR COFFEE® · DỰ TOÁN QUÀ TẶNG DOANH NGHIỆP',
        title: `${activePreset.nameVi} (${quantity} Hộp)`,
        heroValue: `${discountedUnitVnd.toLocaleString('vi-VN')}₫`,
        heroUnit: `GIÁ SAU CHIẾT KHẤU -${discountPct}% / HỘP`,
        verdictBadge: customLogoEmboss ? 'MIỄN PHÍ ÉP KIM LOGO · XUẤT VAT ĐẦY ĐỦ' : '100% RANG MỘC TÂY NGUYÊN · XUẤT VAT',
        verdictTone: 'emerald',
        verdictSummary: `Dự toán cho ${quantity} hộp quà cà phê & hạt cao nguyên: tổng ${finalTotalVnd.toLocaleString('vi-VN')}₫ (tiết kiệm ${discountVnd.toLocaleString('vi-VN')}₫). Rang mới theo đơn 72h.`,
        metrics: [
          { label: 'Số lượng dự kiến', value: `${quantity} hộp`, accent: 'gold' },
          { label: 'Tiết kiệm B2B', value: `-${discountVnd.toLocaleString('vi-VN')}₫`, accent: 'emerald' },
          { label: 'Tổng dự toán', value: `${finalTotalVnd.toLocaleString('vi-VN')}₫`, accent: 'amber' },
        ],
        targetUrl: `${origin}/qua-tang-doanh-nghiep`,
        voucherCode: 'ROARB2BGIFT',
        voucherSubtitle: 'Tặng kèm hộp mẫu thử & thiết kế mockup logo 3D miễn phí',
        ctaLine: 'Quét QR xem hộp quà 3D 360° & nhận báo giá chính thức!',
        fileSlug: `roar-du-toan-qua-tang-${quantity}-hop`,
      });
      showToast(t('Đã tải Thẻ Dự Toán Proposal 9:16!', '9:16 Corporate Proposal card downloaded!'));
    } catch {
      showToast(t('Không thể xuất ảnh dự toán lúc này.', 'Unable to export proposal card.'));
    } finally {
      setExportingProposal(false);
    }
  };

  const handleSelectPreset = (preset: GiftPackagePreset) => {
    setSelectedPresetId(preset.id);
    setBudgetPerBox(preset.budgetPerBox);
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (companyName.trim().length < 2) {
      showToast(t('Vui lòng nhập tên doanh nghiệp / tổ chức.', 'Please enter your company name.'));
      return;
    }
    if (contactName.trim().length < 2 || phone.trim().length < 8) {
      showToast(t('Vui lòng nhập người liên hệ và số điện thoại hợp lệ.', 'Please enter contact name and valid phone.'));
      return;
    }

    setSubmitting(true);
    try {
      const items = [
        {
          presetId: activePreset.id,
          name: lang === 'vi' ? activePreset.nameVi : activePreset.nameEn,
          customLogoEmboss,
          needVatInvoice,
          contents: lang === 'vi' ? activePreset.itemsVi : activePreset.itemsEn,
        },
      ];
      const res = await apiFetch('/api/corporate-gifts/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          budgetPerBox,
          quantity,
          items,
          greetingNote: greetingNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.quote) {
        showToast(data?.error || t('Không thể tạo báo giá lúc này.', 'Could not generate quote right now.'));
        return;
      }
      setSubmittedQuote(data.quote);
      showToast(t(`Đã phát hành báo giá ${data.quote.quote_code}!`, `Quote ${data.quote.quote_code} generated!`));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyQuoteSummary = async () => {
    if (!submittedQuote) return;
    const text = [
      `BÁO GIÁ QUÀ TẶNG DOANH NGHIỆP ROAR COFFEE® — ${submittedQuote.quote_code}`,
      `Doanh nghiệp: ${submittedQuote.company_name}`,
      `Liên hệ: ${submittedQuote.contact_name} (${submittedQuote.phone})`,
      `Gói quà: ${activePreset.nameVi}`,
      `Số lượng: ${submittedQuote.quantity} hộp × ${submittedQuote.budget_per_box.toLocaleString('vi-VN')}₫`,
      `Chiết khấu B2B: -${submittedQuote.discount_pct}%`,
      `Tổng dự kiến (chưa VAT): ${submittedQuote.final_total_vnd.toLocaleString('vi-VN')}₫`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 1800);
      showToast(t('Đã sao chép bảng báo giá để gửi Zalo / Email!', 'Quote summary copied!'));
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020] dark:text-[#F1EFEA] pb-16">
      {/* Header Banner */}
      <section className="bg-gradient-to-br from-[#003D25] via-[#004F2D] to-[#002818] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A667] font-semibold">
                {t('ROAR CORPORATE GIFTING STUDIO · B2B BESPOKE', 'ROAR CORPORATE GIFTING STUDIO · B2B BESPOKE')}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                {t('Thiết Kế Hộp Quà Cà Phê Doanh Nghiệp & Báo Giá Tức Thì', 'Bespoke Corporate Coffee Gifting & Instant Quote')}
              </h1>
              <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  'Ép kim logo doanh nghiệp trên hộp cứng & phin/ly sứ, cá nhân hóa thiệp chúc mừng, chiết khấu bậc thang đến 22% và xuất đầy đủ hóa đơn VAT.',
                  'Foil-stamped company branding on boxes and glassware, custom greeting cards, tiered volume savings up to 22%, and full VAT invoicing.'
                )}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setViewer3DOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d4b678] text-[#111111] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  <span>{t('Xoay Hộp Quà 3D 360° & Mở Nắp Nam Châm', 'Inspect 360° 3D Luxury Gift Box')}</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center shrink-0">
              <div className="px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/12">
                <p className="font-mono text-lg font-bold text-[#C6A667]">22%</p>
                <p className="text-[10.5px] text-[#F8F5EF]/75">{t('Chiết khấu tối đa', 'Max B2B Off')}</p>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/12">
                <p className="font-mono text-lg font-bold text-[#C6A667]">72h</p>
                <p className="text-[10.5px] text-[#F8F5EF]/75">{t('Rang mới theo đơn', 'Fresh Roast')}</p>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/12">
                <p className="font-mono text-lg font-bold text-[#C6A667]">VAT</p>
                <p className="text-[10.5px] text-[#F8F5EF]/75">{t('Hóa đơn đầy đủ', 'Full Invoice')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* Step 1: Curated Gift Box Tiers */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] font-bold">
                {t('BƯỚC 1 · CHỌN BỘ SƯU TẬP HỘP QUÀ', 'STEP 1 · SELECT GIFT COLLECTION')}
              </p>
              <h2 className="font-serif text-2xl font-bold mt-0.5">
                {t('3 Phiên Bản Hộp Quà Tiêu Chuẩn ROAR', '3 Signature ROAR Gift Collections')}
              </h2>
            </div>
            <Link
              to={localePath('/partners')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>{t('Xem bảng giá sỉ B2B nguyên liệu →', 'View B2B Wholesale Beans →')}</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {GIFT_PRESETS.map((preset) => {
              const active = preset.id === selectedPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`text-left rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                    active
                      ? 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667] shadow-lg'
                      : 'bg-white dark:bg-[#141E19] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/45'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                          active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'
                        }`}
                      >
                        {lang === 'vi' ? preset.tierVi : preset.tierEn}
                      </span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#C6A667] shrink-0" />}
                    </div>

                    <div>
                      <h3 className="font-serif text-lg font-bold">{lang === 'vi' ? preset.nameVi : preset.nameEn}</h3>
                      <p className={`text-xl font-mono font-bold mt-1 tabular-nums ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        {formatPrice(preset.budgetPerBox)}
                        <span className={`text-xs font-normal ${active ? 'text-[#F8F5EF]/70' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'}`}>
                          {' '}/ {t('hộp', 'box')}
                        </span>
                      </p>
                    </div>

                    <ul className={`space-y-1.5 text-xs ${active ? 'text-[#F8F5EF]/85' : 'text-[#202020]/75 dark:text-[#F1EFEA]/75'}`}>
                      {(lang === 'vi' ? preset.itemsVi : preset.itemsEn).map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <Gift className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`} />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className={`text-[11px] pt-3 border-t ${active ? 'border-white/15 text-[#F8F5EF]/75' : 'border-[#202020]/8 dark:border-white/8 text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                    {lang === 'vi' ? preset.highlightVi : preset.highlightEn}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Interactive Quote Configurator + Form */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Calculator & Discount Ladder */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold">{t('Dự Toán Ngân Sách & Chiết Khấu', 'Budget & Tiered Savings')}</h3>
                <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">-{discountPct}% B2B</span>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span>{t('Số lượng hộp quà', 'Gift Box Quantity')}</span>
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">{quantity.toLocaleString('vi-VN')} {t('hộp', 'boxes')}</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={1200}
                    step={10}
                    value={Math.min(1200, quantity)}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full accent-[#00552B]"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[30, 50, 100, 200, 500, 1000].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuantity(q)}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold border cursor-pointer transition-colors ${
                          quantity === q
                            ? 'bg-[#00552B] border-[#00552B] text-white'
                            : 'bg-[#F8F5EF] dark:bg-[#0D1310] border-[#202020]/15 dark:border-white/15'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    {t('Ngân sách mục tiêu / hộp (VNĐ)', 'Target Budget / Box (VND)')}
                  </label>
                  <input
                    type="number"
                    min={150000}
                    max={10000000}
                    step={10000}
                    value={budgetPerBox}
                    onChange={(e) => setBudgetPerBox(Math.max(100000, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 font-mono text-sm tabular-nums focus:outline-none focus:border-[#00552B]"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customLogoEmboss}
                      onChange={(e) => setCustomLogoEmboss(e.target.checked)}
                      className="accent-[#00552B] w-4 h-4"
                    />
                    <span>{t('Miễn phí ép kim logo doanh nghiệp trên hộp (từ 50 hộp)', 'Complimentary foil-stamped company logo (50+ boxes)')}</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={needVatInvoice}
                      onChange={(e) => setNeedVatInvoice(e.target.checked)}
                      className="accent-[#00552B] w-4 h-4"
                    />
                    <span>{t('Xuất hóa đơn GTGT (VAT) & hợp đồng nguyên tắc B2B', 'Issue VAT invoice & B2B purchase contract')}</span>
                  </label>
                </div>
              </div>

              {/* Ladder Table */}
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0D1310] p-3.5 border border-[#202020]/8 dark:border-white/8 space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60 font-bold">
                  {t('Biểu chiết khấu bậc thang tự động', 'Automatic Volume Discount Ladder')}
                </p>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                  {[
                    { label: '10–49', pct: 5, active: quantity < 50 },
                    { label: '50–99', pct: 7, active: quantity >= 50 && quantity < 100 },
                    { label: '100–199', pct: 10, active: quantity >= 100 && quantity < 200 },
                    { label: '200–499', pct: 14, active: quantity >= 200 && quantity < 500 },
                    { label: '500–999', pct: 18, active: quantity >= 500 && quantity < 1000 },
                    { label: '1000+', pct: 22, active: quantity >= 1000 },
                  ].map((tier) => (
                    <div
                      key={tier.label}
                      className={`px-2 py-1.5 rounded border text-center ${
                        tier.active
                          ? 'bg-[#00552B] text-white border-[#00552B] font-bold'
                          : 'border-[#202020]/10 dark:border-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70'
                      }`}
                    >
                      <div>{tier.label}</div>
                      <div className={tier.active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}>-{tier.pct}%</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-1.5 text-sm">
                <div className="flex justify-between text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  <span>{t('Tạm tính niêm yết', 'List Subtotal')}</span>
                  <span className="font-mono tabular-nums">{formatPrice(subtotalVnd)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  <span>{t(`Chiết khấu số lượng (-${discountPct}%)`, `Volume Savings (-${discountPct}%)`)}</span>
                  <span className="font-mono tabular-nums">-{formatPrice(discountVnd)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  <span>{t('Đơn giá sau chiết khấu / hộp', 'Discounted Unit / Box')}</span>
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {formatPrice(discountedUnitVnd)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-[#202020]/8 dark:border-white/8">
                  <span className="font-bold">{t('Tổng dự toán (chưa VAT)', 'Estimated Total (ex. VAT)')}</span>
                  <span className="font-mono text-xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {formatPrice(finalTotalVnd)}
                  </span>
                </div>
                {needVatInvoice && (
                  <div className="flex justify-between text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    <span>{t('Gồm VAT 8% dự kiến', 'Incl. est. 8% VAT')}</span>
                    <span className="font-mono font-semibold tabular-nums">{formatPrice(grandTotalWithVatVnd)}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3">
                  <button
                    type="button"
                    onClick={handleCopyInstantBudgetZalo}
                    className="py-2.5 px-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedInstantBudget ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5 text-[#C6A667]" />}
                    <span>{copiedInstantBudget ? t('Đã chép gửi HR!', 'Copied!') : t('Chép báo giá Zalo', 'Copy Zalo Estimate')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingProposal}
                    onClick={handleExportProposalCard}
                    className="py-2.5 px-3 rounded-xl border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/6 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exportingProposal ? t('Đang xuất...', 'Rendering...') : t('Thẻ Proposal 9:16', '9:16 Proposal Card')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Quote Request Form OR Issued Quote Sheet */}
          <div className="lg:col-span-7">
            {submittedQuote ? (
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border-2 border-[#00552B] dark:border-[#C6A667] p-6 space-y-5 shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#202020]/10 dark:border-white/10">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] font-bold">
                      {t('BẢNG BÁO GIÁ CHÍNH THỨC ROAR COFFEE®', 'OFFICIAL ROAR COFFEE® B2B QUOTE')}
                    </p>
                    <h3 className="font-serif text-2xl font-bold mt-1">{submittedQuote.quote_code}</h3>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                      {t('Đội ngũ B2B ROAR đã ghi nhận và sẽ gửi mẫu hộp thử + file thiết kế logo trong vòng 2 giờ làm việc.', 'Our B2B team logged your request and will send mockup proofs & sample box options within 2 business hours.')}
                    </p>
                  </div>
                  <Award className="w-8 h-8 text-[#C6A667] shrink-0" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8F5EF] dark:bg-[#0D1310] p-4 rounded-xl">
                  <div>
                    <p className="text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Doanh nghiệp', 'Company')}</p>
                    <p className="font-bold text-sm mt-0.5">{submittedQuote.company_name}</p>
                  </div>
                  <div>
                    <p className="text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Người liên hệ', 'Contact')}</p>
                    <p className="font-bold text-sm mt-0.5">
                      {submittedQuote.contact_name} · {submittedQuote.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Bộ sưu tập & Quy cách', 'Collection & Qty')}</p>
                    <p className="font-semibold mt-0.5">
                      {lang === 'vi' ? activePreset.nameVi : activePreset.nameEn} × {submittedQuote.quantity} {t('hộp', 'boxes')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Tổng thanh toán ưu đãi', 'Discounted Total')}</p>
                    <p className="font-mono font-bold text-base text-[#00552B] dark:text-[#C6A667] mt-0.5 tabular-nums">
                      {formatPrice(submittedQuote.final_total_vnd)} (-{submittedQuote.discount_pct}%)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyQuoteSummary}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] cursor-pointer"
                  >
                    {copiedQuote ? <Check className="w-4 h-4 text-[#C6A667]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedQuote ? t('Đã chép báo giá', 'Copied Summary') : t('Chép báo giá gửi Sếp / Zalo', 'Copy Quote Summary')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:border-[#00552B] cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{t('In / Lưu PDF', 'Print / Save PDF')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedQuote(null)}
                    className="ml-auto text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    {t('Tạo báo giá mới', 'Create Another Quote')}
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitQuote}
                className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4"
              >
                <div className="flex items-center gap-2.5 pb-3 border-b border-[#202020]/8 dark:border-white/8">
                  <FileText className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  <div>
                    <h3 className="font-serif text-lg font-bold">
                      {t('Nhận Báo Giá Chi Tiết & Hộp Mẫu Thử Miễn Phí', 'Generate Instant Quote & Request Sample Box')}
                    </h3>
                    <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                      {t('Xuất mã báo giá ngay lập tức để trình duyệt nội bộ hoặc gửi qua Zalo.', 'Receive an official quote code instantly for internal approval.')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">
                      {t('Tên doanh nghiệp / Tổ chức *', 'Company / Organization Name *')}
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[#202020]/40 dark:text-[#F1EFEA]/40 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder={t('VD: Công ty TNHH ABC / Ngân hàng XYZ...', 'e.g. Acme Holdings Vietnam')}
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Người phụ trách *', 'Contact Person *')}</label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder={t('Họ và tên', 'Full name')}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Số điện thoại / Zalo *', 'Phone / Zalo *')}</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09xx xxx xxx"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">{t('Email nhận hồ sơ & mockup logo', 'Work Email (for mockup & PDF)')}</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="procurement@company.vn"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">
                      {t('Yêu cầu thiệp chúc mừng / Thời gian giao hàng mong muốn', 'Greeting card copy / Target delivery date')}
                    </label>
                    <textarea
                      rows={3}
                      value={greetingNote}
                      onChange={(e) => setGreetingNote(e.target.value)}
                      placeholder={t('VD: Cần giao trước ngày 15/01 tại Quận 1 & Hà Nội, in logo vàng kim trên nắp hộp...', 'e.g. Deliver by Jan 15 to HCMC & Hanoi, gold-foil logo on lid...')}
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Cam kết rang mộc 100%, chuẩn vệ sinh ATTP & GS1', '100% pure roast, food-safety & GS1 verified')}</span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00552B] text-white text-sm font-semibold hover:bg-[#003D25] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? t('Đang phát hành báo giá...', 'Generating Quote...') : t('Xuất Mã Báo Giá Ngay', 'Generate Instant Quote')}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="mt-4 rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/10 border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 flex items-start gap-3 text-xs">
              <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
              <p className="leading-relaxed text-[#202020]/80 dark:text-[#F1EFEA]/80">
                {t(
                  'Mỗi hộp quà doanh nghiệp từ 50 bộ trở lên được tặng kèm mã QR kích hoạt Thẻ Thành Viên ROAR Club cho người nhận — giúp đối tác tiếp tục hưởng ưu đãi riêng mỗi lần ghé quán hoặc đặt cà phê.',
                  'Every corporate gift order of 50+ boxes includes QR-activated ROAR Club membership cards for recipients, extending your brand gesture all year.'
                )}
              </p>
            </div>
          </div>
        </section>
      </div>
      <Product3DShowcaseModal
        isOpen={viewer3DOpen}
        onClose={() => setViewer3DOpen(false)}
        initialModel="gift_box"
        productName={lang === 'vi' ? activePreset.nameVi : activePreset.nameEn}
        productSubtitle={lang === 'vi' ? activePreset.tierVi : activePreset.tierEn}
        sku={`ROAR-GIFT-${activePreset.id.toUpperCase()}`}
        origin="Tây Nguyên · Việt Nam"
        roastProfile="Bespoke Corporate Edition"
        weightLabel={`${quantity} BOXES · ${customLogoEmboss ? 'LOGO FOIL' : 'STANDARD'}`}
        allowLogoUpload={true}
      />
    </div>
  );
};
