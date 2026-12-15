import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  Copy,
  FileText,
  Globe2,
  Mail,
  MapPin,
  Package,
  Phone,
  Printer,
  Send,
} from 'lucide-react';
import { AdminPageEditLink } from '../components/AdminPageEditBar';
import { B2BInquiryModal } from '../components/B2BInquiryModal';
import { CafeMarginCalculator } from '../components/CafeMarginCalculator';
import { MultiRecipientGiftingPanel } from '../components/MultiRecipientGiftingPanel';
import { CorporateGiftBoxesShowcase } from '../components/CorporateGiftBoxesShowcase';
import { OemBagMockupStudio } from '../components/OemBagMockupStudio';
import { VerifiedCafeBadgeStudio } from '../components/VerifiedCafeBadgeStudio';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { printB2BQuoteSheet, printBrandCatalogue } from '../lib/printDocuments';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { productHasCategory } from '../lib/productCategories';
import contactHeroChillImg from '../assets/images/contact_roastery_hero_chill_1796038261657.jpg';
import contactIconRetailImg from '../assets/images/contact_icon_retail_chill_1796038261902.jpg';
import contactIconHorecaImg from '../assets/images/contact_icon_horeca_chill_1796038263740.jpg';
import contactIconExportImg from '../assets/images/contact_icon_export_chill_1796038263499.jpg';

export const PartnersPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { cmsPages, formatPrice, settings } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'wholesale_partner' | 'green_quotation' | 'sample_request'>('wholesale_partner');
  const [selectedCorpBoxId, setSelectedCorpBoxId] = useState<string | undefined>(undefined);
  const [allCatalogProducts, setAllCatalogProducts] = useState<Product[]>([]);
  const [b2bProducts, setB2bProducts] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const items = Array.isArray(list) ? list : [];
        setAllCatalogProducts(items);
        setB2bProducts(items.filter((p) => productHasCategory(p, 'roasted_beans')));
      })
      .catch(() => {});
  }, []);

  const page = cmsPages['partners'];
  const j1 = page?.sections?.[0];
  const j2 = page?.sections?.[1];

  const j1Bullets = ((lang === 'vi' ? j1?.tag_vi : j1?.tag_en) || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const j2Bullets = ((lang === 'vi' ? j2?.tag_vi : j2?.tag_en) || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Cổng Thương Mại B2B & Phân Phối', 'B2B Wholesale & Distribution Portal');
  const title =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('Hợp Tác Kinh Doanh Cùng ROAR COFFEE', 'Partner with ROAR COFFEE');
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Thiết kế hai hành trình thương mại chuyên biệt cho đối tác Cà phê Rang xay (HORECA, Quán cà phê, Nhà phân phối, Siêu thị) và đối tác Cà phê Nhân xanh (Nhà rang, Nhà sản xuất, Đơn vị xuất nhập khẩu).',
      'Two distinct commercial pathways tailored separately for Roasted Coffee buyers (HORECA, cafes, retailers, distributors) and Green Coffee buyers (roasters, manufacturers, importers, and traders).'
    );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {eyebrow}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {title}
          </h1>
          <p className="text-base text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
            {body}
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-2.5">
            <Link
              to={localePath('/dai-ly')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold transition-colors"
            >
              <span>{t('Đăng ký trở thành Đại lý Phân phối (Chiết khấu 22%–45%)', 'Apply as an Official Distributor (22%–45% Margin)')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C6A667]" />
            </Link>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {allCatalogProducts.length > 0 && (
            <button
              type="button"
              onClick={() =>
                printBrandCatalogue({
                  products: allCatalogProducts,
                  lang,
                  formatPrice,
                  companySettings: settings,
                  editionLabelVi: 'CATALOGUE HỒ SƠ NĂNG LỰC B2B',
                  editionLabelEn: 'B2B COMMERCIAL CATALOGUE',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#003D25] text-[#C6A667] hover:bg-[#00552B] text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t('Xuất Catalogue ROAR (PDF)', 'Export Brand Catalogue (PDF)')}</span>
            </button>
          )}
          <AdminPageEditLink slug="partners" />
        </div>
      </div>

      {/* Two Distinct Commercial Sales Journeys */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <Coffee className="w-7 h-7 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {(lang === 'vi' ? j1?.title_vi : j1?.title_en) ||
                t('Hành trình 01 · Bán sỉ Cà phê Rang xay & HORECA', 'Journey 01 · Roasted Coffee Wholesale & HORECA')}
            </h2>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {(lang === 'vi' ? j1?.body_vi : j1?.body_en) ||
                t(
                  'Dành cho chuỗi quán cà phê, nhà hàng, khách sạn, văn phòng và nhà bán lẻ tìm nguồn cung Robusta House Blend, Arabica Selection, Đậm, Phin, Espresso Gold và Signature Reserve.',
                  'Built for coffee shops, hotels, restaurants, supermarkets, and distributors seeking Robusta House Blend, Arabica Selection, Espresso Gold, or Signature Reserve.'
                )}
            </p>
            <ul className="space-y-2 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80">
              {(j1Bullets.length
                ? j1Bullets
                : [
                    t('Đăng ký tài khoản đối tác & xác minh doanh nghiệp', 'Partner registration & business verification'),
                    t('Bảng giá sỉ theo sản lượng định kỳ', 'Volume-based partner pricing tiers'),
                    t('Gửi mẫu thử rang xay & hỗ trợ công thức pha chế', 'Sample kits & barista recipe calibration'),
                  ]
              ).map((bullet) => (
                <li key={bullet} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" /> {bullet}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setModalType('wholesale_partner');
                setModalOpen(true);
              }}
              className="px-5 py-2.5 bg-[#00552B] text-white text-xs font-semibold rounded hover:bg-[#003D25] cursor-pointer"
            >
              {t('Đăng ký Đối tác Bán sỉ / HORECA', 'Register Wholesale / HORECA')}
            </button>
            <Link to={localePath('/coffee/roasted')} className="px-5 py-2.5 border border-[#202020]/20 dark:border-white/20 text-xs font-medium rounded">
              {t('Xem danh mục Rang xay', 'View Roasted Catalog')}
            </Link>
            {b2bProducts.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  printB2BQuoteSheet({
                    titleVi: 'Bảng Báo Giá Sỉ Hạt Rang S18 · HORECA & Quán Cà Phê',
                    titleEn: 'Wholesale Grade S18 Roasted Beans · HORECA Schedule',
                    subtitleVi: 'Bảng giá 5 bậc sản lượng dành cho Quán Cà Phê, Nhà Hàng, Khách Sạn & Đại Lý',
                    subtitleEn: '5-Tier volume pricing for Cafes, Hotels, Offices & Distributors',
                    products: b2bProducts,
                    lang,
                    mode: 'roasted_beans',
                    formatPrice,
                    companySettings: settings,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold rounded hover:bg-[#00552B]/8 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('In Báo Giá Hạt Rang PDF', 'Export Roasted Quote PDF')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-[#003D25] text-white rounded-2xl p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <Package className="w-7 h-7 text-[#C6A667]" />
            <h2 className="text-2xl font-bold">
              {(lang === 'vi' ? j2?.title_vi : j2?.title_en) ||
                t('Hành trình 02 · Thương mại Cà phê Nhân xanh B2B', 'Journey 02 · Commercial Green Coffee Trading')}
            </h2>
            <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
              {(lang === 'vi' ? j2?.body_vi : j2?.body_en) ||
                t(
                  'Dành cho xưởng rang, nhà sản xuất cà phê hòa tan và đơn vị thương mại cần Robusta, Arabica, Culi cỡ sàng S14/S16/S18 (Natural, Honey, CBU) đóng bao 30kg, 60kg, 69kg hoặc Big Bag 1.000kg.',
                  'Engineered for commercial roasters, industrial buyers, and importers sourcing Robusta, Arabica, and Culi across S14/S16/S18 (Natural, Honey, CBU) in 30kg, 60kg, 69kg, or 1,000kg Big Bags.'
                )}
            </p>
            <ul className="space-y-2 text-xs text-[#F8F5EF]/85">
              {(j2Bullets.length
                ? j2Bullets
                : [
                    t('27 tổ hợp cấu hình chuẩn hóa theo mã SKU', '27-SKU standardized grading architecture'),
                    t('Yêu cầu mẫu xanh đánh giá thử nếm trước hợp đồng', 'Pre-contract green sample evaluation'),
                    t('Đơn hàng số lượng lớn, Container & Hợp đồng dài hạn', 'Bulk, container-load, and contract quotations'),
                  ]
              ).map((bullet) => (
                <li key={bullet} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#C6A667]" /> {bullet}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={localePath('/coffee/green-beans')} className="px-5 py-2.5 bg-[#C6A667] text-[#111111] text-xs font-semibold rounded hover:bg-[#d4b67a]">
              {t('Mở Ma trận Nhân xanh 27 SKUs', 'Open Green Bean Matrix')}
            </Link>
            <button
              type="button"
              onClick={() => {
                setModalType('green_quotation');
                setModalOpen(true);
              }}
              className="px-5 py-2.5 border border-white/30 text-white text-xs font-medium rounded hover:bg-white/10 cursor-pointer"
            >
              {t('Yêu cầu Báo giá Nhân xanh', 'Request Green Quote')}
            </button>
          </div>
        </div>
      </div>

      {(allCatalogProducts.length > 0 || b2bProducts.length > 0) && (
        <CafeMarginCalculator products={allCatalogProducts.length > 0 ? allCatalogProducts : b2bProducts} />
      )}

      <VerifiedCafeBadgeStudio />

      <CorporateGiftBoxesShowcase
        onSelectForMultiAddress={(boxId) => {
          setSelectedCorpBoxId(boxId);
          document.getElementById('qua-tang-nhieu-dia-chi')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      <MultiRecipientGiftingPanel selectedBoxId={selectedCorpBoxId} />

      <B2BInquiryModal open={modalOpen} onClose={() => setModalOpen(false)} defaultType={modalType} />
    </div>
  );
};

export const OemExportPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { cmsPages, showToast, apiFetch, formatPrice, settings } = useStore();
  const [exportProducts, setExportProducts] = useState<Product[]>([]);
  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setExportProducts(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [serviceType, setServiceType] = useState<'oem_private_label' | 'export_inquiry'>('oem_private_label');
  const [volume, setVolume] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const page = cmsPages['oem-export'];
  const defaultCaps = [
    { icon: Globe2, title_vi: 'Tìm nguồn Nhân xanh', title_en: 'Green Coffee Sourcing', body_vi: 'Triển khai linh hoạt theo MOQ và thông số kỹ thuật đã thống nhất.', body_en: 'Configured per agreed MOQ and verified project specifications.' },
    { icon: Coffee, title_vi: 'Gia công Rang chuẩn hóa', title_en: 'Contract Roasting', body_vi: 'Triển khai linh hoạt theo MOQ và thông số kỹ thuật đã thống nhất.', body_en: 'Configured per agreed MOQ and verified project specifications.' },
    { icon: Package, title_vi: 'Đóng gói Private Label', title_en: 'Private Label Packaging', body_vi: 'Triển khai linh hoạt theo MOQ và thông số kỹ thuật đã thống nhất.', body_en: 'Configured per agreed MOQ and verified project specifications.' },
    { icon: Building2, title_vi: 'Hỗ trợ Chứng từ Xuất khẩu', title_en: 'Export Documentation Support', body_vi: 'Triển khai linh hoạt theo MOQ và thông số kỹ thuật đã thống nhất.', body_en: 'Configured per agreed MOQ and verified project specifications.' },
  ];
  const icons = [Globe2, Coffee, Package, Building2];
  const capCards = page?.sections?.length
    ? page.sections.map((s, idx) => ({ ...s, icon: icons[idx % icons.length] }))
    : defaultCaps;

  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Gia công OEM · Nhãn hiệu riêng · Xuất khẩu', 'OEM · Private Label · Export');
  const title =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('Dịch Vụ Gia Công OEM, Nhãn Hiệu Riêng & Xuất Khẩu', 'OEM, Private Label & International Export');
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Hỗ trợ đối tác quốc tế và thương hiệu nội địa từ khâu tìm nguồn nhân xanh, phát triển hồ sơ rang, đóng gói theo yêu cầu đến phối hợp chứng từ xuất khẩu khi được xác thực.',
      'Supporting international importers and private-label brands across green sourcing, roast profiling, custom packaging, MOQ planning, and verified export documentation support.'
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/b2b/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inquiryType: serviceType,
        companyName,
        contactName,
        email,
        phone,
        country,
        estimatedVolume: volume,
        message,
      }),
    });
    if (res.ok) {
      setSent(true);
      showToast(t('Đã gửi hồ sơ yêu cầu OEM / Xuất khẩu.', 'OEM / Export inquiry submitted.'));
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {eyebrow}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {title}
          </h1>
          <p className="text-base text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
            {body}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {exportProducts.length > 0 && (
            <button
              type="button"
              onClick={() =>
                printBrandCatalogue({
                  products: exportProducts,
                  lang,
                  formatPrice,
                  companySettings: settings,
                  editionLabelVi: 'HỒ SƠ OEM & XUẤT KHẨU QUỐC TẾ',
                  editionLabelEn: 'OEM & INTERNATIONAL EXPORT CATALOGUE',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#003D25] text-[#C6A667] hover:bg-[#00552B] text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('Xuất Catalogue OEM / Xuất Khẩu (PDF)', 'Export OEM / Export Catalogue (PDF)')}</span>
            </button>
          )}
          <AdminPageEditLink slug="oem-export" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        {capCards.map((s, idx) => {
          const IconComp = s.icon;
          return (
            <div key={`${s.title_en}-${idx}`} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2">
              <IconComp className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
              <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">{lang === 'vi' ? s.title_vi : s.title_en}</h2>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {lang === 'vi' ? s.body_vi : s.body_en}
              </p>
            </div>
          );
        })}
      </div>

      <OemBagMockupStudio />

      <section id="export" className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8">
        <h2 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] mb-6">{t('Gửi Yêu Cầu Dự Án OEM / Xuất Khẩu', 'Submit Business & Export Inquiry')}</h2>
        {sent ? (
          <div className="p-6 bg-[#00552B]/8 dark:bg-[#00552B]/30 rounded-xl text-sm text-[#003D25] dark:text-[#C6A667]">
            {t('Cảm ơn Quý đối tác. Yêu cầu đã được lưu vào hệ thống CRM nội bộ của ROAR COFFEE.', 'Thank you. Your inquiry has been recorded in our B2B portal.')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Nhu cầu hợp tác', 'Service Category')}</label>
              <select value={serviceType} onChange={(e) => setServiceType(e.target.value as any)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2">
                <option value="oem_private_label">{t('Gia công OEM / Nhãn hiệu riêng', 'OEM / Private Label')}</option>
                <option value="export_inquiry">{t('Xuất khẩu cà phê (Nhân xanh / Rang xay / Hòa tan)', 'International Export Inquiry')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Thị trường / Quốc gia *', 'Destination Country *')}</label>
              <input type="text" required value={country} onChange={(e) => setCountry(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Tên công ty *', 'Company Name *')}</label>
              <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Người liên hệ *', 'Contact Name *')}</label>
              <input type="text" required value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">Email *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Số điện thoại / WhatsApp *', 'Phone / WhatsApp *')}</label>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Sản lượng dự kiến / MOQ', 'Estimated MOQ / Volume')}</label>
              <input type="text" value={volume} onChange={(e) => setVolume(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Mô tả thông số sản phẩm & đóng gói *', 'Product & Packaging Specifications *')}</label>
              <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="px-6 py-3 bg-[#00552B] text-white text-sm font-semibold rounded hover:bg-[#003D25] cursor-pointer">
                {t('Gửi Yêu Cầu Dự Án', 'Submit Inquiry')}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

type ContactTopicKey = 'contact' | 'horeca' | 'green_quotation' | 'oem_private_label' | 'corporate_gifting';

export const ContactPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { settings, cmsPages, showToast, apiFetch, formatPrice } = useStore();

  const [topic, setTopic] = useState<ContactTopicKey>('contact');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [estimatedVolume, setEstimatedVolume] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentRef, setSentRef] = useState<{ topicLabel: string; contactName: string; email: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setCatalogProducts(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const page = cmsPages['contact'];
  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Kết nối thương mại & chăm sóc khách hàng', 'Commercial & Customer Concierge');
  const title =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('Kết Nối Với ROAR COFFEE', 'Connect with ROAR COFFEE');
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Từ đơn rang mộc giao tận tay, thiết lập thực đơn cà phê cho quán HORECA đến hợp đồng nhân xanh xuất khẩu và gia công OEM — đội ngũ chuyên trách của ROAR COFFEE luôn phản hồi trực tiếp với dữ liệu rõ ràng.',
      'From fresh retail roasts and HORECA espresso programs to export green coffee contracts and private-label OEM — our specialist desks respond directly with clear specifications.'
    );

  const retailEmail = settings.contact_email || 'hello@roarcoffee.vn';
  const b2bEmail = settings.b2b_email || 'b2b@roarcoffee.vn';
  const hotline = settings.hotline || '0901 234 567';
  const hotlineHref = `tel:${String(hotline).replace(/\s+/g, '')}`;
  const officeAddress =
    (lang === 'vi' ? settings.office_address_vi : settings.office_address_en) ||
    t('TP. Hồ Chí Minh, Việt Nam · Xưởng rang & kiểm định Đắk Lắk / Cầu Đất', 'Ho Chi Minh City, Vietnam · Dak Lak & Cau Dat Roastery');

  const topics: Array<{
    key: ContactTopicKey;
    labelVi: string;
    labelEn: string;
    placeholderVi: string;
    placeholderEn: string;
    showBusinessFields: boolean;
  }> = [
    {
      key: 'contact',
      labelVi: 'Khách hàng lẻ & ROAR CLUB',
      labelEn: 'Retail & ROAR CLUB',
      placeholderVi: 'Ví dụ: Tư vấn chọn gu rang Phin/Espresso, hỗ trợ đơn hàng, điểm thưởng hoặc Ví ROAR...',
      placeholderEn: 'E.g. Bean selection for Phin/Espresso, order support, loyalty points, or ROAR Wallet...',
      showBusinessFields: false,
    },
    {
      key: 'horeca',
      labelVi: 'Mở quán & Sỉ HORECA',
      labelEn: 'Cafes & HORECA',
      placeholderVi: 'Ví dụ: Nhận bộ Sample 3 gu rang thử, bảng giá sỉ 5 mức kg và tư vấn máy pha cho quán...',
      placeholderEn: 'E.g. Request 3-profile tasting kit, 5-tier kg wholesale pricing, and espresso calibration...',
      showBusinessFields: true,
    },
    {
      key: 'green_quotation',
      labelVi: 'Nhân xanh & Xuất khẩu',
      labelEn: 'Green Coffee & Export',
      placeholderVi: 'Ví dụ: Báo giá Robusta S18 / Arabica Cầu Đất / Honey / CBU Washed, COA mùa vụ, EXW/FOB/CIF...',
      placeholderEn: 'E.g. S18 Robusta / Cau Dat Arabica / Honey / CBU Washed quote, seasonal COA, EXW/FOB/CIF...',
      showBusinessFields: true,
    },
    {
      key: 'oem_private_label',
      labelVi: 'Gia công OEM / Nhãn riêng',
      labelEn: 'OEM / Private Label',
      placeholderVi: 'Ví dụ: Gia công rang xay đóng túi 250g/500g/1kg, phin giấy hộp thương hiệu riêng, MOQ dự kiến...',
      placeholderEn: 'E.g. Custom roast & pack 250g/500g/1kg bags, branded drip boxes, target MOQ...',
      showBusinessFields: true,
    },
    {
      key: 'corporate_gifting',
      labelVi: 'Quà tặng Doanh nghiệp',
      labelEn: 'Corporate Gifting',
      placeholderVi: 'Ví dụ: Đặt hộp quà cà phê 8 Linh Vật hoặc Thẻ Quà Tặng ROAR Gift Voucher xuất hóa đơn VAT...',
      placeholderEn: 'E.g. Corporate gift sets or ROAR Gift Vouchers with VAT invoicing...',
      showBusinessFields: true,
    },
  ];

  const activeTopic = topics.find((item) => item.key === topic) || topics[0];

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(t(`Đã sao chép: ${value}`, `Copied: ${value}`));
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      showToast(value);
    }
  };

  const handleExportCatalogue = () => {
    if (catalogProducts.length === 0) {
      showToast(t('Đang tải danh mục sản phẩm, vui lòng thử lại sau giây lát.', 'Loading product catalogue, please try again shortly.'));
      return;
    }
    printBrandCatalogue({
      products: catalogProducts,
      lang,
      formatPrice,
      companySettings: settings,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError(t('Vui lòng nhập địa chỉ email hợp lệ.', 'Please enter a valid email address.'));
      return;
    }
    if (trimmedPhone.replace(/[^0-9+]/g, '').length < 8) {
      setFormError(t('Vui lòng nhập số điện thoại hợp lệ (tối thiểu 8 chữ số).', 'Please enter a valid phone number (at least 8 digits).'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/b2b/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryType: topic,
          companyName: activeTopic.showBusinessFields ? companyName.trim() : '',
          contactName: name.trim(),
          email: trimmedEmail,
          phone: trimmedPhone,
          estimatedVolume: activeTopic.showBusinessFields ? estimatedVolume : '',
          businessType: lang === 'vi' ? activeTopic.labelVi : activeTopic.labelEn,
          message: message.trim(),
        }),
      });
      if (res.ok) {
        setSentRef({
          topicLabel: lang === 'vi' ? activeTopic.labelVi : activeTopic.labelEn,
          contactName: name.trim(),
          email: trimmedEmail,
        });
        showToast(t('Đã gửi yêu cầu kết nối thành công.', 'Inquiry submitted successfully.'));
      } else {
        const errBody = await res.json().catch(() => null);
        setFormError(errBody?.error || t('Không thể gửi yêu cầu lúc này. Vui lòng thử lại.', 'Unable to submit inquiry right now.'));
      }
    } catch {
      setFormError(t('Lỗi kết nối mạng. Vui lòng thử lại hoặc gọi trực tiếp Hotline.', 'Network error. Please retry or call our Hotline directly.'));
    } finally {
      setSubmitting(false);
    }
  };

  const faqs = [
    {
      qVi: 'Làm sao để nhận Bộ Sample 3 gu rang thử cho quán cà phê?',
      qEn: 'How can my cafe request the complimentary 3-profile tasting kit?',
      aVi: 'Chọn mục "Mở quán & Sỉ HORECA" ở biểu mẫu bên trên, ghi chú loại máy pha hoặc gu Phin bạn đang phục vụ. Bộ phận B2B gửi mẫu trong vòng 24 giờ làm việc cùng bảng giá sỉ 5 mức sản lượng.',
      aEn: 'Select "Cafes & HORECA" in the form above and note your espresso or Phin profile. Our B2B desk dispatches sample kits within 24 business hours along with our 5-tier kg schedule.',
    },
    {
      qVi: 'Đơn hàng bán lẻ được miễn phí giao hàng và đổi trả như thế nào?',
      qEn: 'What are the retail free-shipping and 7-day return conditions?',
      aVi: `Đơn từ ${Number(settings.free_shipping_threshold_vnd || 500000).toLocaleString('vi-VN')}₫ được miễn phí giao chuẩn toàn quốc (thành viên Silver+ miễn phí từ 300.000₫). Hỗ trợ đổi mới 100% trong 7 ngày nếu bao bì lỗi van hoặc sai cỡ xay.`,
      aEn: `Orders from ${Number(settings.free_shipping_threshold_vnd || 500000).toLocaleString('en-US')} VND qualify for free standard shipping (Silver+ members from 300,000 VND), backed by a 7-day 100% replacement guarantee.`,
    },
    {
      qVi: 'Sản lượng tối thiểu (MOQ) cho gia công OEM & nhân xanh xuất khẩu là bao nhiêu?',
      qEn: 'What are the MOQs for private-label OEM and export green coffee?',
      aVi: 'Gia công rang xay nhãn riêng khởi điểm từ 50 kg/mẻ rang theo hồ sơ riêng. Cà phê nhân xanh đóng bao 30kg / 60kg / 69kg GrainPro hoặc Big Bag 1.000kg kèm hồ sơ COA chi tiết từng lô.',
      aEn: 'Private-label OEM roasting starts from 50 kg per custom profile batch. Green coffee ships in 30kg / 60kg / 69kg GrainPro bags or 1,000kg Big Bags with full lot COA.',
    },
    {
      qVi: 'Doanh nghiệp đặt Thẻ Quà Tặng ROAR Gift Voucher có xuất hóa đơn VAT không?',
      qEn: 'Do corporate ROAR Gift Voucher orders include VAT invoicing?',
      aVi: 'Có. ROAR COFFEE hỗ trợ xuất hóa đơn VAT đầy đủ cho cả E-Voucher gửi mã tức thì lẫn Thẻ cứng ép kim theo mệnh giá 50.000₫ – 1.000.000₫ kèm chiết khấu số lượng cho doanh nghiệp.',
      aEn: 'Yes. Full VAT invoicing is available for both instant digital E-Vouchers and foil-stamped physical gift cards across 50k–1M VND tiers with corporate volume discounts.',
    },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-6">
      {/* 1. Chill Editorial Roastery Hero Banner + Translucent SLA Commitment Panel */}
      <section className="relative overflow-hidden rounded-3xl border border-[#202020]/10 dark:border-white/10 bg-[#0D2118]">
        <img
          src={contactHeroChillImg}
          alt={t('Không gian thưởng trà & xưởng rang mộc ROAR COFFEE giữa đồi sương Tây Nguyên', 'ROAR COFFEE highland roastery & tasting lounge overlooking misty morning hills')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071811]/92 via-[#0A2017]/80 to-[#0A2017]/55"
        />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-[0.14em] text-[#E5C989]">
                  {eyebrow}
                </p>
                <AdminPageEditLink slug="contact" />
              </div>

              <h1
                className="font-bold tracking-tight text-white leading-[1.12]"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3.15rem)', textWrap: 'balance' }}
              >
                {title}
              </h1>

              <p className="text-[15px] sm:text-base text-[#F8F5EF]/85 leading-relaxed max-w-[60ch]">
                {body}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#contact-inquiry-form"
                className="px-5 py-2.5 bg-[#C6A667] hover:bg-[#D5B77B] text-[#111A15] text-sm font-bold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{t('Gửi yêu cầu trực tuyến', 'Send an Inquiry')}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={hotlineHref}
                className="px-4 py-2.5 border border-white/25 hover:border-[#E5C989] bg-black/30 backdrop-blur-sm text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4 text-[#E5C989]" />
                <span className="font-mono tabular-nums">{hotline}</span>
              </a>
              <button
                type="button"
                onClick={handleExportCatalogue}
                className="px-4 py-2.5 text-sm font-semibold text-[#F3D99B] hover:text-white hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4" />
                <span>{t('Tải Catalogue PDF', 'Download Catalogue PDF')}</span>
              </button>
            </div>
          </div>

          {/* Right Commitment & Response SLA Card */}
          <div className="lg:col-span-5 bg-[#081A12]/78 backdrop-blur-md text-[#F8F5EF] rounded-2xl border border-[#C6A667]/35 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#E5C989]">
                {t('Cam kết phản hồi trực tiếp', 'Direct Response Standards')}
              </p>
              <h2 className="text-lg font-bold tracking-tight text-white">
                {t('Bàn điều phối Thương mại & Xưởng rang', 'Commercial & Roastery Concierge')}
              </h2>
            </div>

            <dl className="divide-y divide-white/14 text-sm">
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-white/80">{t('Báo giá B2B / HORECA & OEM', 'B2B / HORECA & OEM Quotes')}</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#F3D99B] whitespace-nowrap">
                  {t('< 4 giờ làm việc', '< 4 business hrs')}
                </dd>
              </div>
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-white/80">{t('Gửi Bộ Sample 3 gu rang thử', '3-Profile Sample Kit Dispatch')}</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#F3D99B] whitespace-nowrap">
                  {t('Trong 24 giờ', 'Within 24 hrs')}
                </dd>
              </div>
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-white/80">{t('Hỗ trợ đơn lẻ & Gift Voucher', 'Retail & Gift Voucher Desk')}</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#F3D99B] whitespace-nowrap">
                  08:00 – 20:00
                </dd>
              </div>
              <div className="pt-3 flex items-baseline justify-between gap-4">
                <dt className="text-white/80">{t('Truy xuất vùng trồng & COA', 'Origin & COA Verification')}</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#F3D99B] whitespace-nowrap">
                  {t('Đắk Lắk · Cầu Đất', 'Dak Lak · Cau Dat')}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-white/75 leading-relaxed">
              {t(
                'Mọi yêu cầu được phân tuyến thẳng đến chuyên viên phụ trách đúng mảng — không qua tổng đài tự động.',
                'Every inquiry routes straight to a dedicated specialist — never an automated call tree.'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Three Dedicated Routing Channels with Bespoke Chill Still-Life Icons */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[#202020]/10 dark:border-white/10">
          <div>
            <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
              {t('Phân tuyến theo nhu cầu · Phản hồi đúng chuyên môn', 'Direct Desk Routing · Specialist Support')}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1A1A1A] dark:text-[#F1EFEA] mt-0.5">
              {t('Chọn đúng đầu mối kết nối', 'Reach the Right Desk Directly')}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 01 Retail */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-[#202020]/10 dark:border-white/10 bg-[#F3EFE6] dark:bg-[#0E1814] flex items-center justify-center">
                  <img
                    src={contactIconRetailImg}
                    alt={t('Phin đồng và tách cà phê gốm xanh ấm áp ROAR COFFEE', 'Vietnamese brass Phin and ceramic coffee cup')}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="text-xs font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] font-semibold">
                    01. {t('Khách hàng Cá nhân', 'Retail & ROAR CLUB')}
                  </div>
                  <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F1EFEA] mt-0.5 leading-snug">
                    {t('Gu rang, Đơn hàng & Ví ROAR', 'Roast Advice & ROAR Wallet')}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                {t(
                  'Hỗ trợ chọn cỡ xay Phin / Espresso / Pour-Over, kiểm tra vận đơn, kích hoạt E-Voucher và giải đáp điểm thưởng thành viên.',
                  'Grind guidance for Phin / Espresso / Pour-Over, live order tracking, E-Voucher redemption, and ROAR CLUB loyalty support.'
                )}
              </p>
            </div>
            <div className="space-y-2.5 pt-3 border-t border-[#202020]/8 dark:border-white/10 text-xs">
              <div className="flex items-center justify-between gap-2">
                <a href={`mailto:${retailEmail}`} className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline truncate">
                  {retailEmail}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('retail_email', retailEmail)}
                  className="inline-flex items-center gap-1 text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'retail_email' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'retail_email' ? t('Đã chép', 'Copied') : t('Sao chép', 'Copy')}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Link to={localePath('/track-order')} className="font-semibold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] inline-flex items-center gap-1">
                  <span>{t('Tra cứu đơn hàng nhanh', 'Track an Order')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* 02 HORECA */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-[#202020]/10 dark:border-white/10 bg-[#F3EFE6] dark:bg-[#0E1814] flex items-center justify-center">
                  <img
                    src={contactIconHorecaImg}
                    alt={t('Tay pha Espresso gỗ óc chó và hạt cà phê rang mộc HORECA', 'Walnut espresso portafilter and freshly roasted beans')}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="text-xs font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] font-semibold">
                    02. {t('Quán Cà phê & HORECA', 'Cafes & HORECA')}
                  </div>
                  <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F1EFEA] mt-0.5 leading-snug">
                    {t('Hạt rang sỉ 5 mức & Sample', 'Wholesale Beans & Tasting Kit')}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                {t(
                  'Cung ứng hạt rang S18 ổn định theo tuần/tháng, tặng bộ Sample 3 gu test máy pha và hỗ trợ tính giá vốn mỗi ly cà phê.',
                  'Consistent weekly S18 roasted supply, complimentary 3-profile tasting kits, and per-cup margin planning for cafe owners.'
                )}
              </p>
            </div>
            <div className="space-y-2.5 pt-3 border-t border-[#202020]/8 dark:border-white/10 text-xs">
              <div className="flex items-center justify-between gap-2">
                <a href={`mailto:${b2bEmail}`} className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline truncate">
                  {b2bEmail}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('horeca_email', b2bEmail)}
                  className="inline-flex items-center gap-1 text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'horeca_email' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'horeca_email' ? t('Đã chép', 'Copied') : t('Sao chép', 'Copy')}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Link to={localePath('/partners')} className="font-semibold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] inline-flex items-center gap-1">
                  <span>{t('Cổng B2B & Dự toán mở quán', 'B2B Portal & Margin Tool')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* 03 Green & OEM */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-[#202020]/10 dark:border-white/10 bg-[#F3EFE6] dark:bg-[#0E1814] flex items-center justify-center">
                  <img
                    src={contactIconExportImg}
                    alt={t('Cà phê nhân xanh chuẩn sàng xuất khẩu và muỗng thử mẫu đồng thau', 'Graded specialty green coffee beans and brass tasting scoop')}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="text-xs font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] font-semibold">
                    03. {t('Nhân xanh & OEM', 'Green Export & OEM')}
                  </div>
                  <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F1EFEA] mt-0.5 leading-snug">
                    {t('Lô S14–S18 & Nhãn riêng', 'Export Lots & Private Label')}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                {t(
                  'Hợp đồng nhân xanh Natural, Honey, CBU Washed kèm COA và chứng từ xuất khẩu; gia công rang xay đóng gói theo thương hiệu riêng.',
                  'Natural, Honey, and CBU Washed green lots with seasonal COA and export documentation, plus turnkey private-label OEM roasting.'
                )}
              </p>
            </div>
            <div className="space-y-2.5 pt-3 border-t border-[#202020]/8 dark:border-white/10 text-xs">
              <div className="flex items-center justify-between gap-2">
                <a href={hotlineHref} className="font-mono tabular-nums font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
                  {hotline}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('hotline', hotline)}
                  className="inline-flex items-center gap-1 text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'hotline' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'hotline' ? t('Đã chép', 'Copied') : t('Sao chép', 'Copy')}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Link to={localePath('/oem-export')} className="font-semibold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] inline-flex items-center gap-1">
                  <span>{t('Hồ sơ Gia công OEM & Xuất khẩu', 'OEM & Export Desk')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Inquiry Workspace + Office & Quick Utilities */}
      <section id="contact-inquiry-form" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-24">
        {/* Left: Smart Adaptive Inquiry Form */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-[#1A1A1A] dark:text-[#F1EFEA]">
              {t('Gửi Yêu Cầu Kết Nối', 'Send a Direct Inquiry')}
            </h2>
            <p className="text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t(
                'Chọn nhóm nhu cầu để hệ thống chuyển thông tin trực tiếp tới đúng bộ phận phụ trách.',
                'Select a topic below so your message routes directly to the specialist team.'
              )}
            </p>
          </div>

          {/* Interactive Topic Selector Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-[#F5F2EB] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8">
            {topics.map((item) => {
              const active = item.key === topic;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTopic(item.key);
                    setFormError(null);
                  }}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#00552B] text-white shadow-xs'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#1A1A1A] dark:hover:text-white'
                  }`}
                >
                  {lang === 'vi' ? item.labelVi : item.labelEn}
                </button>
              );
            })}
          </div>

          {sentRef ? (
            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-[#00552B] text-white flex items-center justify-center shrink-0">
                  <Check className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#003D25] dark:text-emerald-200">
                    {t('ROAR COFFEE đã tiếp nhận yêu cầu của bạn', 'Your inquiry has been received')}
                  </h3>
                  <p className="text-sm text-[#202020]/75 dark:text-emerald-100/80 leading-relaxed">
                    {t(
                      `Cảm ơn ${sentRef.contactName}. Yêu cầu thuộc mảng "${sentRef.topicLabel}" đã được chuyển tới bộ phận phụ trách và sẽ phản hồi qua ${sentRef.email} hoặc số điện thoại bạn cung cấp.`,
                      `Thank you, ${sentRef.contactName}. Your "${sentRef.topicLabel}" inquiry has been routed to our team and we will follow up at ${sentRef.email}.`
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSentRef(null);
                    setMessage('');
                  }}
                  className="px-4 py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {t('Gửi thêm yêu cầu khác', 'Submit Another Inquiry')}
                </button>
                <a
                  href={hotlineHref}
                  className="px-4 py-2 border border-[#00552B]/25 dark:border-emerald-700 text-[#00552B] dark:text-emerald-200 text-xs font-semibold rounded-lg hover:bg-white/60 dark:hover:bg-white/5"
                >
                  {t(`Cần gấp? Gọi ${hotline}`, `Urgent? Call ${hotline}`)}
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                    {t('Họ và tên *', 'Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('Nguyễn Minh Anh', 'Full name')}
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 focus:border-[#00552B] dark:focus:border-[#C6A667] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                    {t('Số điện thoại / Zalo *', 'Phone / Zalo *')}
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="090x xxx xxx"
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 focus:border-[#00552B] dark:focus:border-[#C6A667] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className={`grid grid-cols-1 ${activeTopic.showBusinessFields ? 'sm:grid-cols-2' : ''} gap-4`}>
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.vn"
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 focus:border-[#00552B] dark:focus:border-[#C6A667] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>

                {activeTopic.showBusinessFields && (
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                      {t('Tên quán / Doanh nghiệp', 'Cafe / Company Name')}
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={t('Tên thương hiệu hoặc công ty (nếu có)', 'Brand or company name (optional)')}
                      className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 focus:border-[#00552B] dark:focus:border-[#C6A667] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}
              </div>

              {activeTopic.showBusinessFields && (
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                    {t('Sản lượng dự kiến / tháng', 'Estimated Monthly Volume')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      t('< 20 kg', '< 20 kg'),
                      t('20 – 100 kg', '20 – 100 kg'),
                      t('100 – 500 kg', '100 – 500 kg'),
                      t('> 500 kg / Cont', '> 500 kg / Cont'),
                    ].map((vol) => {
                      const selected = estimatedVolume === vol;
                      return (
                        <button
                          key={vol}
                          type="button"
                          onClick={() => setEstimatedVolume(selected ? '' : vol)}
                          className={`px-3 py-2 rounded-lg text-xs font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:border-[#C6A667] dark:bg-[#C6A667]/15 dark:text-[#F3D99B]'
                              : 'border-[#202020]/12 dark:border-white/12 text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]/40'
                          }`}
                        >
                          {vol}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                  {t('Nội dung chi tiết *', 'Message Details *')}
                </label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={lang === 'vi' ? activeTopic.placeholderVi : activeTopic.placeholderEn}
                  className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 focus:border-[#00552B] dark:focus:border-[#C6A667] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm leading-relaxed"
                />
              </div>

              {formError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-200">
                  {formError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Thông tin của bạn được bảo mật theo chính sách ROAR COFFEE.', 'Protected under ROAR COFFEE privacy standards.')}
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-[#00552B] hover:bg-[#003D25] disabled:opacity-55 text-white font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? t('Đang gửi...', 'Sending...') : t('Gửi yêu cầu ngay', 'Submit Inquiry')}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right: Office, Hours & Self-Service Utility Links */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-5">
            <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F1EFEA]">
              {t('Văn Phòng & Bàn Thử Nếm (Tasting Desk)', 'Office & Tasting Desk')}
            </h3>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {t('Địa chỉ giao dịch & tiếp đón đối tác', 'Head Office & Roastery Network')}
                  </p>
                  <p className="text-[#202020] dark:text-[#F1EFEA] mt-0.5 leading-relaxed">{officeAddress}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <div className="w-full">
                  <p className="text-xs font-semibold text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {t('Khung giờ làm việc', 'Operating Hours')}
                  </p>
                  <div className="mt-1 space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75">{t('Thứ 2 – Thứ 6 (B2B & Bán lẻ)', 'Mon – Fri (B2B & Retail)')}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#1A1A1A] dark:text-[#F1EFEA]">08:00 – 20:00</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75">{t('Thứ 7 – Chủ nhật (Đơn lẻ & Zalo)', 'Sat – Sun (Retail & Zalo)')}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#1A1A1A] dark:text-[#F1EFEA]">08:30 – 18:00</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <div className="flex-1 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      {t('Hotline / Zalo trực tiếp', 'Direct Hotline / Zalo')}
                    </p>
                    <a href={hotlineHref} className="font-mono tabular-nums font-bold text-[#00552B] dark:text-[#C6A667] hover:underline">
                      {hotline}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('sidebar_hotline', hotline)}
                    className="px-2.5 py-1 rounded-md border border-[#202020]/12 dark:border-white/12 text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B] cursor-pointer"
                  >
                    {copiedKey === 'sidebar_hotline' ? t('Đã chép', 'Copied') : t('Chép số', 'Copy')}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-[#202020]/55 dark:text-[#F1EFEA]/55">Email</p>
                  <p>
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Bán lẻ:', 'Retail:')}</span>{' '}
                    <a href={`mailto:${retailEmail}`} className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
                      {retailEmail}
                    </a>
                  </p>
                  <p>
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Thương mại B2B:', 'B2B & Export:')}</span>{' '}
                    <a href={`mailto:${b2bEmail}`} className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
                      {b2bEmail}
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Self-Service Links */}
          <div className="bg-[#F8F5EF] dark:bg-[#131E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-3">
            <h3 className="text-sm font-bold text-[#1A1A1A] dark:text-[#F1EFEA]">
              {t('Tiện ích tự tra cứu nhanh', 'Quick Self-Service')}
            </h3>
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-sm">
              <Link
                to={localePath('/track-order')}
                className="py-2.5 flex items-center justify-between text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors"
              >
                <span>{t('Tra cứu trạng thái đơn hàng & vận đơn', 'Live Order & Shipment Tracking')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to={localePath('/coffee/green-beans')}
                className="py-2.5 flex items-center justify-between text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors"
              >
                <span>{t('Xem ma trận Cà phê Nhân xanh & COA', 'Green Coffee Matrix & Lot COA')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to={localePath('/origins')}
                className="py-2.5 flex items-center justify-between text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors"
              >
                <span>{t('10 Vùng trồng & Chuẩn rang mộc ROAR', '10 Growing Regions & Roast Standards')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <button
                type="button"
                onClick={handleExportCatalogue}
                className="w-full py-2.5 flex items-center justify-between text-left text-[#00552B] dark:text-[#C6A667] font-semibold hover:underline cursor-pointer"
              >
                <span>{t('Xuất Catalogue Sản Phẩm Chính Thức (PDF)', 'Export Official Product Catalogue (PDF)')}</span>
                <Printer className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Practical Pre-Contact FAQ Accordion */}
      <section className="space-y-4">
        <div className="pb-3 border-b border-[#202020]/10 dark:border-white/10">
          <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
            {t('Giải đáp nhanh trước khi gửi yêu cầu', 'Common Questions')}
          </p>
          <h2 className="text-xl font-bold text-[#1A1A1A] dark:text-[#F1EFEA] mt-0.5">
            {t('Câu Hỏi Thường Gặp', 'Frequently Asked Questions')}
          </h2>
        </div>

        <div className="divide-y divide-[#202020]/10 dark:divide-white/10 border-b border-[#202020]/10 dark:border-white/10">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <span className="text-sm sm:text-[15px] font-semibold text-[#1A1A1A] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                    {lang === 'vi' ? item.qVi : item.qEn}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#202020]/50 dark:text-[#F1EFEA]/50 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#00552B] dark:text-[#C6A667]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed max-w-[75ch]">
                    {lang === 'vi' ? item.aVi : item.aEn}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const LegalPage: React.FC<{ doc: 'privacy' | 'terms' | 'shipping' }> = ({ doc }) => {
  const { lang, t } = useI18n();
  const { cmsPages, settings } = useStore();
  const page = cmsPages[doc];

  const fallbackTitles = {
    privacy: t('Chính sách Bảo mật Thông tin', 'Privacy & Data Protection Policy'),
    terms: t('Điều khoản Sử dụng & Giao dịch', 'Terms & Commercial Conditions'),
    shipping: t('Chính sách Giao hàng, Freeship & Đổi trả', 'Shipping, Delivery & Returns Policy'),
  };

  const title = (lang === 'vi' ? page?.title_vi : page?.title_en) || fallbackTitles[doc];
  const subtitle = lang === 'vi' ? page?.subtitle_vi : page?.subtitle_en;
  const cmsOverrideBody = lang === 'vi' ? page?.body_vi : page?.body_en;

  const structuredSections: Record<
    'privacy' | 'terms' | 'shipping',
    Array<{ headingVi: string; headingEn: string; itemsVi: string[]; itemsEn: string[] }>
  > = {
    privacy: [
      {
        headingVi: '1. Phạm vi thu thập dữ liệu khách hàng & đối tác B2B',
        headingEn: '1. Scope of Customer & B2B Data Collection',
        itemsVi: [
          'Thông tin định danh khi đăng ký ROAR CLUB hoặc đặt hàng: Họ tên, Email, Số điện thoại, địa chỉ giao nhận và lịch sử giao dịch.',
          'Thông tin doanh nghiệp B2B / HORECA khi gửi yêu cầu mẫu thử hoặc báo giá: Tên đơn vị, quốc gia, sản lượng dự kiến và cấu hình hạt quan tâm.',
        ],
        itemsEn: [
          'Identity & fulfillment details collected upon ROAR CLUB registration or checkout: Full name, email, phone number, shipping address and order ledger.',
          'B2B & HORECA inquiry context: Company name, destination market, estimated order volume and selected green/roasted specifications.',
        ],
      },
      {
        headingVi: '2. Mục đích sử dụng & bảo vệ mật khẩu',
        headingEn: '2. Purpose of Processing & Credential Security',
        itemsVi: [
          'Xử lý đơn hàng bán lẻ, kích hoạt E-Voucher, ghi nhận điểm thưởng hạng thành viên (Bronze / Silver / Gold / Platinum) và cập nhật vận chuyển.',
          'Mật khẩu tài khoản được băm (hash) trước khi lưu trữ. ROAR COFFEE tuyệt đối không bán, cho thuê hoặc chia sẻ thông tin khách hàng cho bên thứ ba ngoài đơn vị vận chuyển.',
        ],
        itemsEn: [
          'Order fulfillment, E-Voucher activation, ROAR CLUB tier & point accrual (Bronze / Silver / Gold / Platinum) and live courier updates.',
          'Account passwords are cryptographically hashed before storage. We never sell or rent customer data to unrelated third parties.',
        ],
      },
      {
        headingVi: '3. Quyền kiểm soát dữ liệu của Thành viên',
        headingEn: '3. Member Rights & Account Controls',
        itemsVi: [
          'Thành viên có toàn quyền cập nhật hồ sơ, sổ địa chỉ và hủy đăng ký nhận bản tin bất cứ lúc nào tại trang Tài khoản cá nhân.',
          `Mọi yêu cầu trích xuất hoặc xóa vĩnh viễn dữ liệu vui lòng liên hệ ${settings.contact_email || 'hello@roarcoffee.vn'}.`,
        ],
        itemsEn: [
          'Members may review, update shipping addresses, or adjust communication preferences directly inside the Account portal.',
          `For formal data export or deletion requests, contact ${settings.contact_email || 'hello@roarcoffee.vn'}.`,
        ],
      },
    ],
    shipping: [
      {
        headingVi: '1. Biểu phí & Chính sách Freeship đơn bán lẻ',
        headingEn: '1. Retail Shipping Rates & Free Delivery Threshold',
        itemsVi: [
          `Đơn hàng từ ${Number(settings.free_shipping_threshold_vnd || 500000).toLocaleString('vi-VN')} ₫ trở lên được Miễn phí vận chuyển tiêu chuẩn toàn quốc.`,
          `Đơn dưới ngưỡng áp dụng đồng giá ${Number(settings.standard_shipping_fee_vnd || 35000).toLocaleString('vi-VN')} ₫; Thành viên hạng Silver trở lên hưởng đặc quyền Freeship từ 300.000 ₫.`,
        ],
        itemsEn: [
          `Orders of ${Number(settings.free_shipping_threshold_vnd || 500000).toLocaleString('en-US')} VND or above qualify for complimentary standard nationwide shipping.`,
          `Orders below threshold carry a flat ${Number(settings.standard_shipping_fee_vnd || 35000).toLocaleString('en-US')} VND delivery fee; Silver+ members enjoy free shipping from 300k VND.`,
        ],
      },
      {
        headingVi: '2. Thời gian giao hàng dự kiến & Theo dõi vận đơn',
        headingEn: '2. Estimated Transit Times & Live Tracking',
        itemsVi: [
          'Nội thành TP. Hồ Chí Minh & Hà Nội: 1–2 ngày làm việc kể từ khi rang/đóng gói.',
          'Các tỉnh thành khác trên toàn quốc: 2–4 ngày làm việc. Khách hàng có thể theo dõi trạng thái thời gian thực tại mục Tra cứu đơn hàng.',
        ],
        itemsEn: [
          'Metro Ho Chi Minh City & Hanoi: 1–2 business days after fresh roast packing.',
          'Nationwide provincial destinations: 2–4 business days with real-time milestone updates via our Order Tracking page.',
        ],
      },
      {
        headingVi: '3. Đổi trả 7 ngày & Giao nhận B2B Nhân xanh',
        headingEn: '3. 7-Day Returns & B2B Commercial Freight',
        itemsVi: [
          'Hỗ trợ đổi mới 100% trong vòng 7 ngày nếu bao bì rách, van một chiều lỗi, sai cỡ xay hoặc sai SKU so với đơn xác nhận.',
          'Đơn hàng cà phê nhân xanh & xuất khẩu đóng bao 30kg / 60kg / 69kg / 1,000kg giao nhận theo điều kiện EXW / FOB / CIF cùng hồ sơ COA kèm theo.',
        ],
        itemsEn: [
          'Eligible for 100% replacement within 7 days for damaged packaging, faulty degassing valves, incorrect grind size or SKU mismatch.',
          'Commercial green coffee (30kg / 60kg / 69kg / 1,000kg) ships under agreed EXW / FOB / CIF Incoterms accompanied by lot COA.',
        ],
      },
    ],
    terms: [
      {
        headingVi: '1. Nguyên tắc đặt hàng, giá tham chiếu & xác thực COA',
        headingEn: '1. Orders, Pricing Schedules & COA Integrity',
        itemsVi: [
          'Các sản phẩm cà phê hạt rang theo kg áp dụng bảng giá 5 mức sản lượng tự động (1kg, 5–19kg, 20–49kg, 50–99kg, ≥100kg) ngay tại giỏ hàng.',
          'Mọi chỉ số kỹ thuật của cà phê nhân xanh (ẩm ≤12.5%, sàng S14/S16/S18, tỷ lệ hạt lỗi) được đối chiếu và xác thực theo COA từng lô mùa vụ.',
        ],
        itemsEn: [
          'Roasted bean kg orders automatically calculate tier discounts across 5 volume brackets (1kg, 5–19kg, 20–49kg, 50–99kg, ≥100kg).',
          'Green coffee lot specifications (moisture ≤12.5%, screen S14/S16/S18, defect tolerances) are backed by official seasonal COA documentation.',
        ],
      },
      {
        headingVi: '2. Quy định Ví ROAR, Điểm thưởng & Gift E-Voucher',
        headingEn: '2. ROAR Wallet, Loyalty Points & Gift E-Vouchers',
        itemsVi: [
          'Số dư Ví ROAR và tiền thưởng nạp ví (+10% đến +30%) được dùng để thanh toán sản phẩm trên toàn hệ thống, không quy đổi thành tiền mặt.',
          'Điểm thưởng được cộng sau khi đơn hàng hoàn tất (Completed) và cho phép quy đổi tối đa 30% giá trị đơn hàng tiếp theo.',
          'Gift E-Voucher (ROAR-GIFT-...) có giá trị sử dụng một lần theo đúng mệnh giá trong thời hạn hiệu lực ghi trên thẻ.',
        ],
        itemsEn: [
          'ROAR Wallet balances and top-up bonuses (+10% to +30%) are redeemable across all eligible store purchases and cannot be cashed out.',
          'Loyalty points credit permanently once orders reach Completed status and may offset up to 30% of future retail checkouts.',
          'Digital Gift E-Vouchers (ROAR-GIFT-...) are valid for single-order face-value redemption prior to their stated expiration date.',
        ],
      },
      {
        headingVi: '3. Ký hiệu chuyên môn & Hợp đồng OEM / Xuất khẩu',
        headingEn: '3. Commercial Designations & OEM Contracts',
        itemsVi: [
          'Trên toàn hệ thống ROAR COFFEE, ký hiệu CBU biểu thị phương pháp chế biến ướt (Washed Process); Culi biểu thị phân loại hình thái học hạt tròn (Peaberry).',
          `Mọi hợp đồng gia công OEM, nhãn riêng hoặc xuất khẩu chính ngạch được xác lập bằng văn bản thương mại thông qua ${settings.b2b_email || 'b2b@roarcoffee.vn'}.`,
        ],
        itemsEn: [
          'Across ROAR COFFEE, CBU designates our official Washed Process lot standard and Culi denotes morphological single-seed peaberry classification.',
          `All OEM roasting, private label and export orders are formalized via written commercial agreement through ${settings.b2b_email || 'b2b@roarcoffee.vn'}.`,
        ],
      },
    ],
  };

  const hasCustomCms = Boolean(cmsOverrideBody && cmsOverrideBody.trim().length > 0);
  const paragraphs = hasCustomCms ? String(cmsOverrideBody).split(/\n{2,}/).filter((p) => p.trim()) : [];

  return (
    <div className="max-w-[860px] mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {(lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) || t('Pháp lý & Quy chuẩn Thương mại', 'Legal & Commercial Standards')}
          </p>
          <h1 className="text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">{title}</h1>
          {subtitle && <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">{subtitle}</p>}
        </div>
        <AdminPageEditLink slug={doc} />
      </div>

      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6 text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
        {hasCustomCms
          ? paragraphs.map((p, idx) => (
              <p key={idx} className="whitespace-pre-line">{p}</p>
            ))
          : structuredSections[doc].map((sec, idx) => (
              <section
                key={idx}
                className={idx > 0 ? 'pt-5 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5' : 'space-y-2.5'}
              >
                <h2 className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                  {lang === 'vi' ? sec.headingVi : sec.headingEn}
                </h2>
                <ul className="space-y-2 list-disc pl-5">
                  {(lang === 'vi' ? sec.itemsVi : sec.itemsEn).map((line, lineIdx) => (
                    <li key={lineIdx}>{line}</li>
                  ))}
                </ul>
              </section>
            ))}

        {page?.sections && page.sections.length > 0 && (
          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-4">
            {page.sections.map((sec, idx) => (
              <div key={idx} className="space-y-1">
                <h2 className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">{lang === 'vi' ? sec.title_vi : sec.title_en}</h2>
                <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 whitespace-pre-line">
                  {lang === 'vi' ? sec.body_vi : sec.body_en}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
