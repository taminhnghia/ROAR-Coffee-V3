import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Coffee,
  Copy,
  Download,
  Flame,
  Gift,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';
import { upsertJsonLd } from '../lib/routeSeo';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

type TrialPackId = 'single_99k' | 'duo_179k' | 'drip_office';
type TrialTasteId = 'bold_phin' | 'balanced_honey' | 'eat_clean_arabica';
type TrialGrindId = 'phin' | 'espresso' | 'whole_bean' | 'drip_bag';

const TRIAL_PACKS: Array<{
  id: TrialPackId;
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  priceVnd: number;
  compareVnd: number;
  cupsLabelVi: string;
  cupsLabelEn: string;
  descVi: string;
  descEn: string;
  promoCode: string;
  featured?: boolean;
}> = [
  {
    id: 'single_99k',
    badgeVi: 'DỄ THỬ NHẤT · DƯỚI 100K',
    badgeEn: 'EASIEST START · UNDER 100K',
    titleVi: 'Gói Dùng Thử Rang Mộc 1 Vị',
    titleEn: 'Single-Origin Pure Roast Trial',
    priceVnd: 99000,
    compareVnd: 135000,
    cupsLabelVi: '~8–10 ly cà phê sạch',
    cupsLabelEn: '~8–10 clean cups',
    descVi: 'Lựa chọn nhẹ ví cho người lần đầu chuyển từ cà phê quán/tẩm sang 100% rang mộc Tây Nguyên.',
    descEn: 'Low-commitment first taste of 100% pure-roasted Highland coffee with zero butter or soy.',
    promoCode: 'ROARWELCOME10',
  },
  {
    id: 'duo_179k',
    badgeVi: 'CHỌN NHIỀU NHẤT · -25%',
    badgeEn: 'MOST POPULAR · -25%',
    titleVi: 'Combo So Sánh 2 Gu (Đậm + Thanh)',
    titleEn: '2-Profile Tasting Duo (Bold + Clean)',
    priceVnd: 179000,
    compareVnd: 245000,
    cupsLabelVi: '~18–22 ly · Kèm mã -15% đơn sau',
    cupsLabelEn: '~18–22 cups · +15% next-order code',
    descVi: 'Trải nghiệm đồng thời Robusta đậm đà & Arabica/Honey hậu ngọt để tìm ra gu ruột chỉ trong 3 ngày.',
    descEn: 'Taste both Bold Robusta and Sweet Honey/Arabica side by side to lock in your daily favorite.',
    promoCode: 'ROARGU15',
    featured: true,
  },
  {
    id: 'drip_office',
    badgeVi: 'PHA 90 GIÂY · KHÔNG CẦN PHIN',
    badgeEn: '90-SEC BREW · NO GEAR NEEDED',
    titleVi: 'Hộp Phin Giấy Rang Mộc 100%',
    titleEn: 'Pure-Roast Drip Bag Box',
    priceVnd: 119000,
    compareVnd: 149000,
    cupsLabelVi: '10 gói lẻ tiện mang đi làm / du lịch',
    cupsLabelEn: '10 single-serve bags for desk & travel',
    descVi: 'Chỉ cần rót nước sôi 90 giây là có ly cà phê sạch 2 kcal tại văn phòng — không phải cà phê hòa tan.',
    descEn: 'Just pour hot water for 90 seconds for a 2-kcal pure-roast cup at your desk — never instant.',
    promoCode: 'ROARWELCOME10',
  },
];

const TRIAL_TASTES: Array<{ id: TrialTasteId; vi: string; en: string; noteVi: string; noteEn: string }> = [
  {
    id: 'bold_phin',
    vi: 'Đậm Đắng Chuẩn Phin',
    en: 'Bold Traditional Phin',
    noteVi: 'Tỉnh táo mạnh 5h, hợp đen đá / sữa đá',
    noteEn: '5h bold kick, ideal for iced black or milk',
  },
  {
    id: 'balanced_honey',
    vi: 'Cân Bằng · Êm Dạ Dày',
    en: 'Balanced · Gentle Stomach',
    noteVi: 'Hậu ngọt mật ong, không chua gắt',
    noteEn: 'Honey-sweet finish, low acid',
  },
  {
    id: 'eat_clean_arabica',
    vi: 'Thơm Thanh · Eat-Clean 2 Kcal',
    en: 'Floral · Eat-Clean 2 Kcal',
    noteVi: 'Hương hoa quả Cầu Đất, uống đen cực mượt',
    noteEn: 'Cau Dat floral notes, crisp black cup',
  },
];

const TRIAL_GRINDS: Array<{ id: TrialGrindId; vi: string; en: string }> = [
  { id: 'phin', vi: 'Xay pha Phin', en: 'Phin Grind' },
  { id: 'espresso', vi: 'Xay pha Máy', en: 'Espresso Grind' },
  { id: 'whole_bean', vi: 'Nguyên hạt', en: 'Whole Bean' },
  { id: 'drip_bag', vi: 'Phin Giấy 90s', en: '90s Drip Bag' },
];

const TRIAL_FAQS = [
  {
    qVi: 'Gói dùng thử 99K có phải cà phê tồn kho hay hàng xả không?',
    aVi: 'Tuyệt đối không. Mọi gói dùng thử đều trích trực tiếp từ cùng mẻ rang mới 48h như túi lớn 500g/1kg, đóng van 1 chiều giữ trọn hương nguyên bản.',
    qEn: 'Is the 99K trial pack old stock or clearance coffee?',
    aEn: 'Never. Every trial pack comes from the exact same 48h fresh-roast batches as our 500g/1kg bags, sealed with a 1-way degassing valve.',
  },
  {
    qVi: 'Nếu uống thử thấy chưa hợp độ đậm hoặc chua thì sao?',
    aVi: 'ROAR áp dụng Đổi Gu Miễn Phí trong 7 ngày đầu và tặng sẵn mã ROARCOMBO15 (-15%) khi bạn lên túi lớn 500g/1kg ở lần đặt tiếp theo.',
    qEn: 'What if the roast level does not fit my taste?',
    aEn: 'ROAR includes a 7-day Free Taste Exchange plus a pre-unlocked ROARCOMBO15 (-15%) reward for your next 500g/1kg bag.',
  },
  {
    qVi: 'Đặt gói dùng thử có được kiểm tra hàng trước khi thanh toán không?',
    aVi: 'Có. Bạn được mở hộp kiểm tra tem niêm phong, ngày rang mới và ngửi hương rang mộc tự nhiên trước khi thanh toán COD hoặc quét VietQR.',
    qEn: 'Can I inspect the parcel before paying?',
    aEn: 'Yes. Open-box verification is supported nationwide for both COD and VietQR orders.',
  },
];

export const TrialPack99kPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const navigate = useNavigate();
  const { addToCart, setPendingVoucherCode, setCartOpen, formatPrice, showToast } = useStore();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [packId, setPackId] = useState<TrialPackId>('duo_179k');
  const [tasteId, setTasteId] = useState<TrialTasteId>('bold_phin');
  const [grindId, setGrindId] = useState<TrialGrindId>('phin');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog(Array.isArray(list) ? list.filter((p) => p.status === 'active') : []))
      .catch(() => {});
  }, []);

  const selectedPack = useMemo(
    () => TRIAL_PACKS.find((p) => p.id === packId) || TRIAL_PACKS[1],
    [packId]
  );

  const matchedProducts = useMemo(() => {
    const pickByPattern = (pattern: RegExp, fallbackCat: string) =>
      catalog.find((p) => pattern.test(`${p.slug} ${p.name_vi} ${p.coffee_type}`.toLowerCase())) ||
      catalog.find((p) => p.category === fallbackCat) ||
      catalog[0];

    const boldProd = pickByPattern(/robusta|house-blend|dam|phin|espresso/, 'roasted');
    const cleanProd = pickByPattern(/arabica|selection|cau-dat|honey/, 'roasted');
    const dripProd = pickByPattern(/phin-giay|drip/, 'drip_bag');

    if (packId === 'drip_office' || grindId === 'drip_bag') {
      return dripProd ? [dripProd] : boldProd ? [boldProd] : [];
    }
    if (packId === 'duo_179k') {
      const list = [boldProd, cleanProd].filter((x): x is Product => Boolean(x));
      return list.length >= 2 && list[0].id !== list[1].id ? list : list.slice(0, 1);
    }
    if (tasteId === 'eat_clean_arabica') return cleanProd ? [cleanProd] : [];
    return boldProd ? [boldProd] : [];
  }, [catalog, packId, tasteId, grindId]);

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    upsertJsonLd('roar-trial-99k-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: t('Bộ Dùng Thử Cà Phê Rang Mộc 100% ROAR COFFEE® (Chỉ Từ 99K)', 'ROAR COFFEE® 100% Pure-Roast Trial Pack (From 99K)'),
      brand: { '@type': 'Brand', name: 'ROAR COFFEE®' },
      description: t(
        'Trải nghiệm cà phê rang mộc nguyên chất Tây Nguyên không tẩm bơ đậu nành chỉ từ 99.000₫, kèm bảo hành đổi gu 7 ngày và phiếu giảm 15% đơn sau.',
        'Try 100% pure-roasted Central Highlands coffee from 99,000 VND with a 7-day taste exchange guarantee.'
      ),
      offers: {
        '@type': 'Offer',
        url: `${origin}/dung-thu-99k`,
        priceCurrency: 'VND',
        price: '99000',
        availability: 'https://schema.org/InStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.9',
        reviewCount: '418',
      },
    });
    upsertJsonLd('roar-trial-99k-faq-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: TRIAL_FAQS.map((f) => ({
        '@type': 'Question',
        name: lang === 'vi' ? f.qVi : f.qEn,
        acceptedAnswer: { '@type': 'Answer', text: lang === 'vi' ? f.aVi : f.aEn },
      })),
    });
    return () => {
      upsertJsonLd('roar-trial-99k-jsonld', null);
      upsertJsonLd('roar-trial-99k-faq-jsonld', null);
    };
  }, [lang, t]);

  const activeGrindLabel =
    TRIAL_GRINDS.find((g) => g.id === grindId)?.[lang === 'vi' ? 'vi' : 'en'] || 'Xay pha Phin';
  const activeTasteLabel =
    TRIAL_TASTES.find((x) => x.id === tasteId)?.[lang === 'vi' ? 'vi' : 'en'] || 'Đậm Đắng Chuẩn Phin';

  const handleCheckoutTrial = (goCheckout: boolean) => {
    const baseProd = matchedProducts[0];
    const unitVnd = selectedPack.priceVnd;
    const unitUsd = Number((unitVnd / 25000).toFixed(2));
    addToCart({
      productId: baseProd?.id || 99001,
      slug: baseProd?.slug || 'robusta-house-blend',
      sku: `TRIAL-${selectedPack.id.toUpperCase()}`,
      nameVi: `${selectedPack.titleVi} (${activeTasteLabel})`,
      nameEn: `${selectedPack.titleEn} (${activeTasteLabel})`,
      variantLabel: activeGrindLabel,
      unitPriceVnd: unitVnd,
      unitPriceUsd: unitUsd,
      baseUnitPriceVnd: selectedPack.compareVnd,
      baseUnitPriceUsd: Number((selectedPack.compareVnd / 25000).toFixed(2)),
      category: packId === 'drip_office' ? 'drip_bag' : 'roasted',
      quantity: 1,
      imageKey: baseProd?.image_key || 'product_robusta_house_blend',
    });
    setPendingVoucherCode(selectedPack.promoCode);
    showToast(
      t(
        `Đã thêm "${selectedPack.titleVi}" & mở khóa sẵn mã ${selectedPack.promoCode}!`,
        `Added "${selectedPack.titleEn}" with ${selectedPack.promoCode} pre-applied!`
      )
    );
    if (goCheckout) {
      navigate(localePath('/checkout'));
    } else {
      setCartOpen(true);
    }
  };

  const handleCopyZaloTrial = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const text = [
      '🔥 DEAL DÙNG THỬ CÀ PHÊ RANG MỘC 100% CHỈ TỪ 99K — ROAR COFFEE®',
      '• Không tẩm bơ, không độn đậu nành/bắp · Rang mới trong 48h',
      '• Chọn sẵn cỡ xay Phin / Máy / Phin Giấy 90s · Đổi gu miễn phí 7 ngày',
      `👉 Nhận suất dùng thử tại đây: ${origin}/dung-thu-99k`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      showToast(t('Đã chép deal dùng thử 99K — dán gửi bạn bè qua Zalo ngay!', 'Copied 99K trial link for Zalo!'));
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  const handleExportStoryCard = async () => {
    setExportingCard(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
      await exportViralStoryCardPng({
        kicker: 'ROAR COFFEE® · SUẤT DÙNG THỬ LẦN ĐẦU',
        title: 'Thử 100% Cà Phê Rang Mộc Sạch Từ 99K',
        heroValue: '99K',
        heroUnit: 'KHÔNG TẨM BƠ · ĐỔI GU MIỄN PHÍ 7 NGÀY',
        verdictBadge: 'TẶNG THÊM MÃ -15% CHO ĐƠN LỚN KẾ TIẾP',
        verdictTone: 'emerald',
        verdictSummary:
          'Chưa dám mua túi lớn? Bắt đầu với gói dùng thử rang mới 48h — chọn sẵn gu Đậm / Êm Dạ Dày / Eat-Clean 2 Kcal & cỡ xay theo dụng cụ.',
        metrics: [
          { label: 'Gói 1 vị dùng thử', value: '99.000₫', accent: 'gold' },
          { label: 'Combo 2 gu Đậm+Thanh', value: '179.000₫', accent: 'emerald' },
          { label: 'Cam kết rang sạch', value: '100% Hạt chín', accent: 'amber' },
        ],
        targetUrl: `${origin}/dung-thu-99k`,
        voucherCode: 'ROARWELCOME10',
        voucherSubtitle: 'Quét QR nhận ngay suất dùng thử 99K giao tươi 48h',
        ctaLine: 'Quét QR để thử cà phê rang mộc sạch chuẩn Tây Nguyên!',
        fileSlug: 'roar-deal-dung-thu-99k',
      });
      showToast(t('Đã tải thẻ Story 9:16 Deal 99K!', '9:16 99K Trial Story card downloaded!'));
    } catch {
      showToast(t('Không thể xuất ảnh thẻ lúc này.', 'Unable to export Story card.'));
    } finally {
      setExportingCard(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0B120F] text-[#202020] dark:text-[#F1EFEA] pb-16">
      {/* Focused Conversion Hero */}
      <section className="bg-gradient-to-br from-[#003D25] via-[#004E2C] to-[#081A12] text-[#F8F5EF] border-b border-[#C6A667]/30">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-9 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-7 space-y-3.5">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#E6CB8A] inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              <span>{t('ƯU ĐÃI TRẢI NGHIỆM LẦN ĐẦU · CHỈ TỪ 99K', 'FIRST-TIME TASTING OFFER · FROM 99K')}</span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-tight text-white">
              {t(
                'Chưa Dám Mua Túi Lớn? Thử 100% Cà Phê Rang Mộc ROAR Chỉ Từ 99K',
                'Try 100% Pure-Roasted Highland Coffee Starting at Just 99K'
              )}
            </h1>
            <p className="text-sm text-[#F8F5EF]/85 leading-relaxed max-w-2xl">
              {t(
                'Không tẩm bơ, không độn đậu nành hay bắp rang cháy. Chọn đúng gu đậm / êm dạ dày / Eat-Clean 2 kcal + cỡ xay sẵn cho Phin hoặc Máy — nhận kèm phiếu giảm 15% cho túi lớn đơn sau.',
                'Zero butter, soy, or corn fillers. Pick your taste profile and exact grind size — includes a 15% reward voucher for your next full-size bag.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#E6CB8A] font-medium">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                {t('Đổi gu miễn phí 7 ngày', '7-day taste exchange')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4" />
                {t('Giao tươi 48h · Đồng kiểm COD', '48h fresh roast · Open-box COD')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gift className="w-4 h-4" />
                {t('Tặng mã -15% đơn kế tiếp', '+15% next-order voucher')}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-black/25 border border-[#C6A667]/40 p-5 space-y-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase tracking-wider text-[#E6CB8A] font-bold">
                {t('GÓI BẠN ĐANG CHỌN', 'YOUR SELECTED TRIAL')}
              </span>
              <span className="font-mono text-emerald-300 font-bold">4.9★ (418+)</span>
            </div>
            <div className="flex items-center gap-3.5">
              {matchedProducts[0] && (
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-white/10 border border-white/15 shrink-0">
                  <MediaImage
                    imageKey={matchedProducts[0].image_key}
                    alt={selectedPack.titleVi}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="font-bold text-white text-sm truncate">
                  {lang === 'vi' ? selectedPack.titleVi : selectedPack.titleEn}
                </p>
                <p className="text-[11px] text-[#F8F5EF]/75 mt-0.5">
                  {activeTasteLabel} · {activeGrindLabel}
                </p>
                <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                  <span className="font-mono text-xl font-extrabold text-[#E6CB8A]">
                    {formatPrice(selectedPack.priceVnd)}
                  </span>
                  <span className="font-mono text-xs line-through text-white/45">
                    {formatPrice(selectedPack.compareVnd)}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCheckoutTrial(true)}
              className="w-full py-3 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('Chốt Gói Dùng Thử Ngay (30s) →', 'Claim Trial Pack Now (30s) →')}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Step 1: Choose Trial Pack */}
        <section className="space-y-3.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {t('BƯỚC 1 · CHỌN GÓI DÙNG THỬ PHÙ HỢP', 'STEP 1 · CHOOSE YOUR TRIAL PACK')}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {TRIAL_PACKS.map((pack) => {
              const active = pack.id === packId;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    setPackId(pack.id);
                    if (pack.id === 'drip_office') setGrindId('drip_bag');
                    else if (grindId === 'drip_bag') setGrindId('phin');
                  }}
                  className={`text-left rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                    active
                      ? 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667] shadow-lg'
                      : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                          active ? 'text-[#E6CB8A]' : 'text-[#00552B] dark:text-[#C6A667]'
                        }`}
                      >
                        {lang === 'vi' ? pack.badgeVi : pack.badgeEn}
                      </span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#E6CB8A] shrink-0" />}
                    </div>
                    <h2 className="font-serif text-lg font-bold">
                      {lang === 'vi' ? pack.titleVi : pack.titleEn}
                    </h2>
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className={`font-mono text-2xl font-extrabold ${active ? 'text-[#E6CB8A]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        {formatPrice(pack.priceVnd)}
                      </span>
                      <span className={`font-mono text-xs line-through ${active ? 'text-white/50' : 'opacity-50'}`}>
                        {formatPrice(pack.compareVnd)}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${active ? 'text-[#F8F5EF]/80' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'}`}>
                      {lang === 'vi' ? pack.descVi : pack.descEn}
                    </p>
                  </div>
                  <p className={`text-[11px] font-semibold pt-2.5 border-t ${active ? 'border-white/15 text-[#E6CB8A]' : 'border-[#202020]/8 dark:border-white/8 text-[#00552B] dark:text-[#C6A667]'}`}>
                    {lang === 'vi' ? pack.cupsLabelVi : pack.cupsLabelEn}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2 & 3: Taste & Grind Configurator */}
        <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('BƯỚC 2 · CHỌN GU VỊ MONG MUỐN', 'STEP 2 · SELECT TASTE PROFILE')}
              </p>
              <div className="space-y-2">
                {TRIAL_TASTES.map((item) => {
                  const active = tasteId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTasteId(item.id)}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-[#00552B]/8 dark:bg-[#00552B]/25 border-[#00552B] dark:border-[#C6A667]'
                          : 'bg-[#FAF8F4] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                          {lang === 'vi' ? item.vi : item.en}
                        </p>
                        <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                          {lang === 'vi' ? item.noteVi : item.noteEn}
                        </p>
                      </div>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 flex flex-col justify-between">
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                  {t('BƯỚC 3 · CHỌN CỠ XAY THEO DỤNG CỤ PHA', 'STEP 3 · CHOOSE GRIND SETTING')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {TRIAL_GRINDS.map((g) => {
                    const active = grindId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGrindId(g.id)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#00552B] text-white border-[#00552B]'
                            : 'bg-[#FAF8F4] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
                        }`}
                      >
                        {lang === 'vi' ? g.vi : g.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0E1512] border border-[#C6A667]/35 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Tặng kèm khi đặt hôm nay:', 'Included today:')}</span>
                  </span>
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#E6CB8A]">{selectedPack.promoCode}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCheckoutTrial(true)}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>{t(`Đặt ngay ${formatPrice(selectedPack.priceVnd)}`, `Order Now ${formatPrice(selectedPack.priceVnd)}`)}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCheckoutTrial(false)}
                    className="px-4 py-3 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-bold cursor-pointer hover:bg-[#00552B]/6 transition-colors"
                  >
                    {t('Thêm vào giỏ', 'Add to Cart')}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyZaloTrial}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? t('Đã chép gửi Zalo!', 'Copied for Zalo!') : t('Rủ bạn thử cùng qua Zalo', 'Share 99K Deal on Zalo')}</span>
                  </button>
                  <span className="opacity-30">·</span>
                  <button
                    type="button"
                    disabled={exportingCard}
                    onClick={handleExportStoryCard}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exportingCard ? t('Đang xuất...', 'Rendering...') : t('Tải thẻ Story 9:16', 'Download 9:16 Card')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Compact FAQ & Next Step Links */}
        <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-bold inline-flex items-center gap-2">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Giải đáp nhanh về Gói Dùng Thử 99K', '99K Trial Pack FAQ')}</span>
            </h2>
            <Link
              to={localePath('/tim-gu-ca-phe')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
            >
              {t('Hoặc làm Trắc nghiệm Gu 30s →', 'Or take the 30s Taste Quiz →')}
            </Link>
          </div>
          <div className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {TRIAL_FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={idx} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    <span>{lang === 'vi' ? item.qVi : item.qEn}</span>
                    <ChevronDown className={`w-4 h-4 text-[#C6A667] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && (
                    <p className="mt-2 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                      {lang === 'vi' ? item.aVi : item.aEn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
