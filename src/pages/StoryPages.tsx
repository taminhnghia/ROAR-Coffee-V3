import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, Thermometer } from 'lucide-react';
import { AboutBrandContent } from '../components/AboutBrandContent';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { AdminPageEditLink } from '../components/AdminPageEditBar';
import { B2BInquiryModal } from '../components/B2BInquiryModal';
import { CorporateGiftBoxesShowcase } from '../components/CorporateGiftBoxesShowcase';
import { MultiRecipientGiftingPanel } from '../components/MultiRecipientGiftingPanel';
import { BaristaTroubleshooter } from '../components/BaristaTroubleshooter';
import { BrewTimerCalculator } from '../components/BrewTimerCalculator';
import { FarmToCupExperience } from '../components/FarmToCupExperience';
import { MediaImage } from '../components/MediaImage';
import { RoastedCatalogGuideSection } from '../components/RoastedCatalogGuideSection';
import { VietnamOriginMap } from '../components/VietnamOriginMap';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

export const OriginsPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { cmsPages } = useStore();
  const page = cmsPages['origins'];

  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('KHÁM PHÁ VÙNG NGUYÊN LIỆU CÀ PHÊ VIỆT NAM', 'DISCOVER THE ORIGINS OF VIETNAMESE COFFEE');
  const title =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('Bản Đồ Vùng Nguyên Liệu & Địa Lý Cà Phê Việt Nam', 'Vietnamese Coffee Origin Map');
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Bao phủ 10 vùng trồng cà phê tiêu biểu từ Tây Bắc (Sơn La, Điện Biên), Bắc Trung Bộ (Nghệ An Phủ Quỳ, Quảng Trị Khe Sanh), Tây Nguyên (Kon Tum, Gia Lai, Đắk Lắk, Đắk Nông, Lâm Đồng) đến Đông Nam Bộ (Đồng Nai) trên lớp ảnh vệ tinh và địa hình thực tế.',
      'Covering 10 authentic coffee regions from Northwest Vietnam (Sơn La, Điện Biên), North Central Highlands & Khe Sanh (Nghệ An Phủ Quỳ, Quảng Trị), the Central Highlands (Kon Tum, Gia Lai, Đắk Lắk, Đắk Nông, Lâm Đồng) to Đồng Nai on real satellite and topographic imagery.'
    );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {eyebrow}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed line-clamp-2">
            {body}
          </p>
        </div>
        <AdminPageEditLink slug="origins" />
      </div>
      <VietnamOriginMap />
      <EcosystemInterlinkHub context="explore" currentId="origins" />
    </div>
  );
};

export const FarmToCupPage: React.FC = () => {
  return <FarmToCupExperience />;
};

export const BrewingGuidePage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { cmsPages } = useStore();
  const [servings, setServings] = useState(1);
  const [methodIdx, setMethodIdx] = useState(0);
  const page = cmsPages['brewing'];

  const recipes = [
    {
      nameVi: 'Phin Việt Nam',
      nameEn: 'Vietnamese Phin',
      doseG: 20,
      waterMl: 85,
      temp: '92–95°C',
      time: t('4–5 phút', '4–5 min'),
      grindVi: 'Vừa-thô',
      grindEn: 'Medium-Coarse',
      equipVi: 'Phin nhôm hoặc đồng truyền thống, ly thủy tinh, ấm cổ ngỗng',
      equipEn: 'Traditional aluminum or brass Vietnamese Phin, glass, kettle',
      stepsVi: [
        'Tráng nóng phin và ly trước khi pha.',
        'Cho 20g cà phê vào phin, lắc nhẹ cho phẳng bề mặt và đặt nắp gài vừa tay.',
        'Rót 25–30ml nước nóng đầu tiên để ủ nở (bloom) trong 30 giây.',
        'Châm thêm 50–70ml nước nóng, đậy nắp và chờ chiết xuất hoàn tất trong 4–5 phút.',
      ],
      stepsEn: [
        'Pre-warm the brass or aluminum Phin and serving glass.',
        'Add 20g coffee, level gently, and rest the gravity press lightly on top.',
        'Pour 25–30ml hot water for a 30-second bloom.',
        'Add remaining 50–70ml hot water, cover, and allow 4–5 minutes total drawdown.',
      ],
      troubleVi: 'Chảy quá nhanh (<3 phút): chỉnh cỡ xay mịn hơn hoặc nén gài vừa phải hơn. Chảy nghẽn: xay thô hơn một chút.',
      troubleEn: 'Draws too fast (<3 min): grind slightly finer. Stalled drip: coarsen grind slightly and avoid over-pressing.',
    },
    {
      nameVi: 'Espresso',
      nameEn: 'Espresso',
      doseG: 18,
      waterMl: 36,
      temp: '90–94°C',
      time: '25–30s',
      grindVi: 'Mịn (Fine Espresso)',
      grindEn: 'Fine Espresso',
      equipVi: 'Máy pha Espresso 9 bar, cân điện tử 0.1g, tamper 58mm',
      equipEn: '9-bar Espresso machine, 0.1g scale, calibrated tamper',
      stepsVi: [
        'Xay 18g cà phê vào tay pha sạch và khô.',
        'Phân bổ đều bột cà phê và nén phẳng lực ổn định.',
        'Chiết xuất ở nhiệt độ 90–94°C trong 25–30 giây để thu về 36g nước cốt.',
      ],
      stepsEn: [
        'Dose 18g freshly ground coffee into a clean, dry portafilter.',
        'Distribute evenly and tamp level.',
        'Extract at 90–94°C for 25–30 seconds targeting 36g beverage output.',
      ],
      troubleVi: 'Vị chua gắt & chảy nhanh (<20s): xay mịn hơn. Vị đắng khét & nhỏ giọt chậm (>35s): xay thô hơn.',
      troubleEn: 'Sour & fast (<20s): grind finer. Bitter & choked (>35s): grind coarser.',
    },
    {
      nameVi: 'Pour-over (V60)',
      nameEn: 'Pour-over',
      doseG: 15,
      waterMl: 250,
      temp: '90–93°C',
      time: '2:30–3:00',
      grindVi: 'Vừa (Medium)',
      grindEn: 'Medium',
      equipVi: 'Phễu lọc V60, giấy lọc, bình rót cổ ngỗng, cân bấm giờ',
      equipEn: 'Pour-over dripper, paper filter, gooseneck kettle, timer scale',
      stepsVi: [
        'Tráng ướt giấy lọc để khử mùi giấy và làm ấm bình.',
        'Cho 15g cà phê, rót 45ml nước ủ nở trong 35–40 giây.',
        'Chia thành 2–3 lần rót xoắn ốc đều tay đến tổng 250ml nước.',
      ],
      stepsEn: [
        'Rinse paper filter thoroughly with hot water.',
        'Add 15g coffee and bloom with 45ml water for 35–40 seconds.',
        'Pour in concentric circles across 2–3 pulses up to 250ml total.',
      ],
      troubleVi: 'Nước rút chậm: giữ dòng rót nhẹ ở tâm, không khuấy quá mạnh.',
      troubleEn: 'Slow drawdown: keep pours gentle and centered without excessive agitation.',
    },
    {
      nameVi: 'French Press',
      nameEn: 'French Press',
      doseG: 18,
      waterMl: 270,
      temp: '92–94°C',
      time: '4:00',
      grindVi: 'Thô (Coarse)',
      grindEn: 'Coarse',
      equipVi: 'Bình ép French Press thủy tinh, thìa khuấy',
      equipEn: 'Glass French Press, stirring spoon',
      stepsVi: [
        'Cho 18g cà phê xay thô vào bình, rót 270ml nước nóng.',
        'Ủ đủ 4 phút, hớt nhẹ lớp bọt bề mặt rồi nhấn pít-tông từ từ.',
      ],
      stepsEn: [
        'Add 18g coarse coffee and pour 270ml hot water.',
        'Steep for 4 minutes, skim surface crust, and press plunger gently.',
      ],
      troubleVi: 'Nhiều cặn mịn: dùng cỡ xay thô đồng nhất hơn và không ép sát đáy quá mạnh.',
      troubleEn: 'Excess sediment: coarsen grind and press steadily without plunging aggressively.',
    },
    {
      nameVi: 'Cold Brew',
      nameEn: 'Cold Brew',
      doseG: 50,
      waterMl: 500,
      temp: t('4–20°C (Ủ lạnh)', '4–20°C (Cold)'),
      time: t('12–16 giờ', '12–16h'),
      grindVi: 'Thô',
      grindEn: 'Coarse',
      equipVi: 'Bình ủ thủy tinh có lõi lọc hoặc giấy lọc lạnh',
      equipEn: 'Cold brew carafe with mesh or paper filter',
      stepsVi: [
        'Ngâm 50g cà phê xay thô với 500ml nước lọc mát theo tỷ lệ 1:10.',
        'Đậy kín và ủ trong ngăn mát tủ lạnh từ 12–16 giờ rồi lọc sạch bã.',
      ],
      stepsEn: [
        'Combine 50g coarse ground coffee with 500ml filtered cold water (1:10 ratio).',
        'Cover and steep refrigerated for 12–16 hours before filtering clean.',
      ],
      troubleVi: 'Nếu muốn uống đậm pha thêm đá, dùng tỷ lệ 1:7 và pha loãng khi phục vụ.',
      troubleEn: 'For concentrate over ice, steep at 1:7 and dilute to taste when serving.',
    },
  ];

  const active = recipes[methodIdx];
  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Công thức tham chiếu Barista', 'Reference Brewing Recipes');
  const title =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('Hướng Dẫn Pha Chế ROAR COFFEE', 'ROAR COFFEE Brewing Guide');
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Các thông số dưới đây là công thức tham chiếu chuẩn mực, có thể tinh chỉnh theo khẩu vị và lô rang thực tế.',
      'Reference recipes engineered as reliable starting points — adjustable for your roast lot and personal palate.'
    );

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {eyebrow}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {title}
          </h1>
          <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75">
            {body}
          </p>
        </div>
        <AdminPageEditLink slug="brewing" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {recipes.map((r, i) => (
            <button
              key={r.nameEn}
              type="button"
              onClick={() => setMethodIdx(i)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                methodIdx === i ? 'bg-[#00552B] text-white' : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA]'
              }`}
            >
              {t(r.nameVi, r.nameEn)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-1.5">
          <span>{t('Số tách:', 'Servings:')}</span>
          {[1, 2, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setServings(n)}
              className={`px-2.5 py-1 rounded font-mono cursor-pointer ${
                servings === n ? 'bg-[#00552B] text-white' : 'hover:bg-[#F8F5EF] dark:hover:bg-white/10'
              }`}
            >
              {n}x
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-[#202020]/10 dark:border-white/10">
          <div>
            <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Lượng cà phê', 'Coffee Dose')}</span>
            <span className="text-xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">{active.doseG * servings}g</span>
          </div>
          <div>
            <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Lượng nước / Thành phẩm', 'Water / Output')}</span>
            <span className="text-xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">{active.waterMl * servings}ml/g</span>
          </div>
          <div>
            <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 block flex items-center gap-1"><Thermometer className="w-3.5 h-3.5" /> {t('Nhiệt độ', 'Temperature')}</span>
            <span className="text-xl font-bold font-mono text-[#202020] dark:text-[#F1EFEA] tabular-nums">{active.temp}</span>
          </div>
          <div>
            <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 block flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {t('Thời gian', 'Brew Time')}</span>
            <span className="text-xl font-bold font-mono text-[#202020] dark:text-[#F1EFEA] tabular-nums">{active.time}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#F8F5EF] dark:bg-[#0E1512] p-4 rounded-xl">
          <div>
            <strong className="text-[#00552B] dark:text-[#C6A667] block mb-0.5">{t('Dụng cụ chuẩn bị', 'Equipment')}</strong>
            <span>{t(active.equipVi, active.equipEn)}</span>
          </div>
          <div>
            <strong className="text-[#00552B] dark:text-[#C6A667] block mb-0.5">{t('Cỡ xay khuyến nghị', 'Grind Size')}</strong>
            <span>{t(active.grindVi, active.grindEn)}</span>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">{t('Các bước thực hiện', 'Brewing Instructions')}</h2>
          <ol className="space-y-2.5 text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 list-decimal pl-5">
            {(t(active.stepsVi.join('||'), active.stepsEn.join('||'))).split('||').map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="p-4 rounded-xl bg-[#00552B]/6 dark:bg-[#00552B]/25 border border-[#00552B]/15 dark:border-[#C6A667]/25 text-xs text-[#003D25] dark:text-[#F1EFEA]">
          <strong className="block mb-1 text-[#00552B] dark:text-[#C6A667]">{t('Khắc phục sự cố nhanh', 'Troubleshooting')}</strong>
          <span>{t(active.troubleVi, active.troubleEn)}</span>
        </div>
      </div>

      <BrewTimerCalculator />

      <RoastedCatalogGuideSection />

      <BaristaTroubleshooter />

      {page?.sections && page.sections.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {page.sections.map((sec, idx) => (
            <div key={idx} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2">
              <h3 className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">{lang === 'vi' ? sec.title_vi : sec.title_en}</h3>
              <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{lang === 'vi' ? sec.body_vi : sec.body_en}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-[#003D25] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C6A667]">
            {t('Khám phá · Thư viện chuyên sâu', 'Discover · In-Depth Library')}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Cẩm Nang Pha Chế ROAR COFFEE — 15 Bài Viết & Gợi Ý Sản Phẩm', 'ROAR Brewing Handbook — 15 Craft Guides & Coffee Pairings')}
          </h2>
          <p className="text-xs sm:text-sm text-[#F8F5EF]/80">
            {t(
              'Khám phá 15 hướng dẫn chi tiết từ Phin, Espresso, V60, Cold Brew, Chemex đến Moka Pot kèm dòng cà phê ROAR phù hợp nhất.',
              'Explore 15 step-by-step guides from Phin and Espresso to V60, Cold Brew, Chemex, and Moka Pot paired directly with ROAR coffees.'
            )}
          </p>
        </div>
        <Link
          to={localePath('/brewing-handbook')}
          className="px-5 py-3 bg-[#C6A667] text-[#111111] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#d4b67a] transition-colors whitespace-nowrap text-center"
        >
          {t('Mở 15 bài Cẩm nang →', 'Explore 15 Guides →')}
        </Link>
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  return <AboutBrandContent />;
};

export const SignatureReservePage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { cmsPages } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [bookletPage, setBookletPage] = useState(0);
  const [selectedCorpBoxId, setSelectedCorpBoxId] = useState<string | undefined>(undefined);
  const page = cmsPages['signature-reserve'];

  const fallbackSlides = [
    {
      title_vi: '01. Tuyển Ngôn Báo Đen',
      title_en: '01. The Black Panther Ethos',
      body_vi: 'Quý hiếm, bí ẩn, tinh tế và khác biệt. Signature Reserve ra đời cho những khoảnh khắc thưởng thức đòi hỏi chiều sâu và bản sắc riêng.',
      body_en: 'Exclusivity, mystery, sophistication, and distinction. Signature Reserve is conceived for moments that call for composed presence.',
    },
    {
      title_vi: '02. Cấu Trúc Phối Trộn Xác Thực',
      title_en: '02. Approved Blend Architecture',
      body_vi: '60% Robusta · 20% Culi · 20% Arabica kết hợp nguyên liệu nhân xanh CBU theo chỉ định kỹ thuật của ROAR COFFEE.',
      body_en: '60% Robusta · 20% Culi · 20% Arabica incorporating specified CBU washed green coffee ingredients.',
    },
    {
      title_vi: '03. Quà Tặng Doanh Nghiệp & Đóng Gói Cao Cấp',
      title_en: '03. Executive & Corporate Gifting',
      body_vi: 'Hộp thiếc đen nhám 250g, hộp quà cứng 500g và bộ quà tặng doanh nghiệp ánh vàng champagne tùy biến theo số lượng đặt hàng.',
      body_en: '250g matte obsidian canisters, 500g presentation boxes, and bespoke corporate gift sets finished in champagne gold.',
    },
  ];

  const bookletSlides = page?.sections?.length ? page.sections : fallbackSlides;
  const safeIdx = Math.min(bookletPage, bookletSlides.length - 1);

  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Phiên Bản Báo Đen · 60% Robusta · 20% Culi · 20% Arabica', 'Black Panther Edition · 60% Robusta · 20% Culi · 20% Arabica');
  const title = (lang === 'vi' ? page?.title_vi : page?.title_en) || 'ROAR COFFEE SIGNATURE RESERVE';
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Phiên bản đỉnh cao của ROAR COFFEE trong diện mạo đen huyền và vàng champagne. Kết hợp sức mạnh của 60% Robusta, độ đậm đặc của 20% Culi và nét thanh lịch của 20% Arabica với thành phần nhân xanh CBU chỉ định.',
      'The pinnacle of ROAR COFFEE in obsidian black and champagne gold — harmonizing 60% Robusta, 20% Culi, and 20% Arabica with specified CBU green coffee ingredients.'
    );

  return (
    <div className="bg-[#0B0B0B] text-[#F8F5EF]">
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 sm:py-9 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C6A667]">
              {eyebrow}
            </p>
            <AdminPageEditLink slug="signature-reserve" dark />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight">
            {title}
          </h1>
          <p className="text-base text-[#F8F5EF]/80 leading-relaxed whitespace-pre-line">
            {body}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to={localePath(page?.cta_url || '/product/signature-reserve')} className="px-6 py-3 bg-[#C6A667] text-[#111111] text-sm font-semibold rounded hover:bg-[#d4b67a]">
              {(lang === 'vi' ? page?.cta_label_vi : page?.cta_label_en) || t('Đặt mua Signature Reserve', 'Acquire Signature Reserve')}
            </Link>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-6 py-3 border border-[#C6A667]/50 text-[#C6A667] text-sm font-medium rounded hover:bg-[#C6A667]/10 cursor-pointer"
            >
              {t('Tư vấn Quà tặng Doanh nghiệp', 'Corporate Gifting Inquiry')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#C6A667]/30 col-span-2">
            <MediaImage imageKey={page?.hero_image_key || 'product_signature_reserve'} alt="Signature Reserve packaging" className="w-full h-full object-cover" />
          </div>
          <div className="aspect-square rounded-xl overflow-hidden border border-[#C6A667]/30">
            <MediaImage imageKey="mascot_panther" alt="Black Panther Emblem" className="w-full h-full object-cover" />
          </div>
          <div className="bg-[#141414] rounded-xl border border-[#C6A667]/30 p-5 flex flex-col justify-between">
            <span className="text-xs uppercase tracking-widest text-[#C6A667]">{t('Khuyến nghị pha', 'Recommended Brew')}</span>
            <div className="text-sm space-y-1 text-[#F8F5EF]/85">
              <p>• Espresso (18g → 36g)</p>
              <p>• {t('Phin Việt Nam (20g)', 'Vietnamese Phin (20g)')}</p>
              <p>• {t('Ghi chú thử nếm: Cập nhật theo lô xác thực', 'Tasting notes: Verified per batch')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Corporate Gift Boxes + Multi-Address Customizer */}
      <section id="gifting" className="border-t border-white/10 py-8 sm:py-10">
        <div className="max-w-[1200px] mx-auto px-6 space-y-8">
          <CorporateGiftBoxesShowcase
            darkSurface
            onSelectForMultiAddress={(boxId) => {
              setSelectedCorpBoxId(boxId);
              document.getElementById('qua-tang-nhieu-dia-chi')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />

          <div className="text-[#202020] dark:text-[#F1EFEA]">
            <MultiRecipientGiftingPanel selectedBoxId={selectedCorpBoxId} />
          </div>

          <div className="max-w-[960px] mx-auto space-y-5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#C6A667]">
                <BookOpen className="w-5 h-5" />
                <span className="text-xs font-semibold uppercase tracking-widest">{t('Sổ Tay Thử Nếm Số', 'Digital Tasting Booklet')}</span>
              </div>
              <div className="flex gap-2">
                {bookletSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setBookletPage(idx)}
                    className={`w-8 h-8 rounded text-xs font-mono cursor-pointer ${
                      safeIdx === idx ? 'bg-[#C6A667] text-[#111111] font-bold' : 'bg-white/10 text-white'
                    }`}
                  >
                    0{idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#141414] border border-[#C6A667]/25 rounded-2xl p-8 space-y-3">
              <h2 className="text-2xl font-bold text-white">
                {lang === 'vi' ? bookletSlides[safeIdx].title_vi : bookletSlides[safeIdx].title_en}
              </h2>
              <p className="text-base text-[#F8F5EF]/80 leading-relaxed">
                {lang === 'vi' ? bookletSlides[safeIdx].body_vi : bookletSlides[safeIdx].body_en}
              </p>
            </div>
          </div>
        </div>
      </section>

      <B2BInquiryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultType="corporate_gifting"
        productSku="RC-RST-SGR"
        productTitle="ROAR COFFEE SIGNATURE RESERVE — Corporate Gifting"
      />
    </div>
  );
};

export const FarmMembershipPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { cmsPages } = useStore();
  const page = cmsPages['farm-membership'];

  const fallbackItems = [
    {
      tag_vi: 'Sắp ra mắt / Đề xuất',
      tag_en: 'Proposed / Coming Soon',
      title_vi: 'Giáo dục Canh tác & Sơ chế',
      title_en: 'Cultivation & Processing Education',
      body_vi: 'Tìm hiểu vòng đời cây cà phê từ mùa hoa trắng Tây Nguyên đến thu hoạch và phơi Natural, Honey, CBU.',
      body_en: 'Follow the coffee lifecycle from Central Highlands blossom through selective harvest and Natural, Honey, and CBU drying.',
    },
    {
      tag_vi: 'Sắp ra mắt / Đề xuất',
      tag_en: 'Proposed / Coming Soon',
      title_vi: 'Nhật ký Mùa vụ (Đề xuất)',
      title_en: 'Seasonal Harvest Updates (Proposed)',
      body_vi: 'Cập nhật tiến độ thu hái theo từng vùng nguyên liệu hợp tác khi chương trình chính thức vận hành.',
      body_en: 'Scheduled harvest dispatches across verified partner localities once the program launches.',
    },
    {
      tag_vi: 'Sắp ra mắt / Đề xuất',
      tag_en: 'Proposed / Coming Soon',
      title_vi: 'Trải nghiệm Nông trại & Cupping',
      title_en: 'Farm Experiences & Cupping',
      body_vi: 'Lịch tham quan và thử nếm dành cho thành viên ROAR Gold & ROAR Reserve (Sắp ra mắt).',
      body_en: 'Curated origin visits and member cupping sessions planned for future ROAR Gold & Reserve cohorts.',
    },
  ];

  const items = page?.sections?.length ? page.sections : fallbackItems;
  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Định hướng tương lai · Đề xuất phát triển (Sắp ra mắt)', 'Future Concept · Proposed Community Program');
  const title =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('Trang Trại ROAR & Cộng Đồng Thành Viên', 'ROAR Coffee Farm & Membership Concept');
  const body =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Không gian kết nối giáo dục canh tác cà phê bền vững, cập nhật mùa vụ, trải nghiệm tham quan nông trại đối tác và câu chuyện người trồng cà phê. Chương trình này là định hướng cộng đồng trải nghiệm — không phải mô hình sở hữu trang trại, cam kết lợi nhuận hay chia sẻ cổ phần.',
      'A future-ready community concept dedicated to coffee cultivation education, seasonal harvest dispatches, curated farm visits, and grower storytelling. This initiative is strictly educational and experiential — it does not offer farm ownership, investment returns, or profit sharing.'
    );

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {eyebrow}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {title}
          </h1>
          <p className="text-base text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed whitespace-pre-line">
            {body}
          </p>
        </div>
        <AdminPageEditLink slug="farm-membership" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {items.map((item, idx) => (
          <div key={`${item.title_en}-${idx}`} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-2">
            <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
              {(lang === 'vi' ? item.tag_vi : item.tag_en) || t('Sắp ra mắt / Đề xuất', 'Proposed / Coming Soon')}
            </span>
            <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">{lang === 'vi' ? item.title_vi : item.title_en}</h2>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{lang === 'vi' ? item.body_vi : item.body_en}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
