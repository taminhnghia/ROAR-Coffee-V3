import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Flame,
  Package,
  PhoneCall,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';
import { MarketComparisonMatrix } from '../components/MarketComparisonMatrix';
import landingHeroImg from '../assets/images/landing_hero_roar_coffee.webp';
import landingRoasteryImg from '../assets/images/landing_roastery_craft.webp';
import landingBundleImg from '../assets/images/landing_tasting_bundle.webp';

type GrindChoice = 'whole_bean' | 'phin' | 'espresso' | 'pour_over';
type QuickFilter = 'all' | 'roasted' | 'roasted_beans' | 'drip_bag' | 'nuts_snacks_cacao';

interface CuratedPack {
  id: 'starter' | 'signature_trio' | 'office_b2b';
  indexLabel: string;
  tagVi: string;
  tagEn: string;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  discountPct: number;
  promoCode: string;
  freeship: boolean;
  featured?: boolean;
  bulletsVi: string[];
  bulletsEn: string[];
  fallbackCompareVnd: number;
  fallbackSaleVnd: number;
}

const GRIND_OPTIONS: Array<{ id: GrindChoice; vi: string; en: string }> = [
  { id: 'phin', vi: 'Xay pha Phin truyền thống', en: 'Traditional Phin Grind' },
  { id: 'espresso', vi: 'Xay pha Máy Espresso', en: 'Espresso Machine Grind' },
  { id: 'whole_bean', vi: 'Nguyên hạt (Whole Bean)', en: 'Whole Bean' },
  { id: 'pour_over', vi: 'Xay Pour-Over / Cold Brew', en: 'Pour-Over / Cold Brew' },
];

const CURATED_PACKS: CuratedPack[] = [
  {
    id: 'starter',
    indexLabel: '01',
    tagVi: 'Dành cho người mới thử gu',
    tagEn: 'For First-Time Tasters',
    nameVi: 'Bộ Đôi Khởi Đầu Rang Mộc (2 × 250g)',
    nameEn: 'Pure Roast Starter Duo (2 × 250g)',
    subtitleVi: '1 gói Robusta Honey đậm vị + 1 gói Arabica Cầu Đất thơm thanh — đủ uống 25–30 ly tại nhà.',
    subtitleEn: '1 Bold Robusta Honey + 1 Aromatic Cau Dat Arabica — brews 25–30 cups at home.',
    discountPct: 10,
    promoCode: 'ROARCOMBO10',
    freeship: false,
    bulletsVi: [
      'Rang mới trong tuần, in rõ ngày rang & mã QR mẻ rang',
      'Tặng kèm hướng dẫn công thức pha Phin & Sữa đá chuẩn gu',
      'Đổi miễn phí sang dòng khác nếu chưa hợp khẩu vị',
    ],
    bulletsEn: [
      'Roasted fresh weekly with batch date & QR traceability',
      'Includes Phin & Iced Milk Coffee brew ratio card',
      'Free flavor exchange if the roast does not match your palate',
    ],
    fallbackCompareVnd: 350000,
    fallbackSaleVnd: 315000,
  },
  {
    id: 'signature_trio',
    indexLabel: '02',
    tagVi: 'Được chọn nhiều nhất · Freeship 0₫',
    tagEn: 'Most Popular · Free Shipping',
    nameVi: 'Bộ Ba Chinh Phục Gu Việt (3 gói + Hạt Dinh Dưỡng)',
    nameEn: 'Signature Vietnam Trio (3 Packs + Highland Nuts)',
    subtitleVi: 'Trọn bộ Phin đậm + Espresso cân bằng + Phin Giấy tiện lợi hoặc Hạt Macca Tây Nguyên — đủ dùng trọn tháng.',
    subtitleEn: 'Complete daily ritual: Bold Phin + Balanced Espresso + Drip Bags or Highland Macadamia.',
    discountPct: 15,
    promoCode: 'ROARCOMBO15',
    freeship: true,
    featured: true,
    bulletsVi: [
      'Miễn phí vận chuyển toàn quốc (Freeship 0₫)',
      'Giảm trực tiếp 15% kèm tích điểm ROAR Club',
      'Tùy chọn xay riêng từng gói theo đúng dụng cụ pha của bạn',
    ],
    bulletsEn: [
      'Free nationwide shipping included',
      '15% bundle savings plus ROAR Club points',
      'Custom grind available per bag for Phin, Espresso, or V60',
    ],
    fallbackCompareVnd: 680000,
    fallbackSaleVnd: 578000,
  },
  {
    id: 'office_b2b',
    indexLabel: '03',
    tagVi: 'Văn phòng 10–30 người & Chủ quán',
    tagEn: 'Offices & Café Owners',
    nameVi: 'Gói Xưởng Tiết Kiệm 3kg – 5kg (Giá Sỉ)',
    nameEn: 'Roastery Direct 3kg–5kg Wholesale Pack',
    subtitleVi: 'Chi phí chỉ từ ~4.800₫/ly cà phê nguyên chất 100%, hỗ trợ xuất hóa đơn VAT & tư vấn dial-in.',
    subtitleEn: 'From ~4,800 VND/cup for 100% pure roast beans with VAT invoice & dial-in support.',
    discountPct: 22,
    promoCode: 'ROARB2B',
    freeship: true,
    bulletsVi: [
      'Rang theo gu riêng của quán / văn phòng (Light, Medium, Dark)',
      'Hỗ trợ xuất hóa đơn VAT điện tử & chứng thư COA khi cần',
      'Miễn phí giao hàng nhanh & khóa giá ổn định theo tháng',
    ],
    bulletsEn: [
      'Tailored roast curve for your espresso machine or office brewer',
      'Full VAT e-invoicing and COA documentation available',
      'Free express delivery with monthly price-lock option',
    ],
    fallbackCompareVnd: 1550000,
    fallbackSaleVnd: 1209000,
  },
];

const CUSTOMER_STORIES = [
  {
    name: 'Nguyễn Minh Quân',
    roleVi: 'Kiến trúc sư · Quận 3, TP.HCM',
    roleEn: 'Architect · District 3, HCMC',
    quoteVi:
      'Trước mình uống cà phê ngoài quán hay bị cồn ruột buổi sáng. Chuyển sang tự pha Phin Robusta Honey của ROAR 3 tháng nay, mỗi ly tốn chưa tới 7.000₫ mà vị đậm, thơm mộc và tỉnh táo cả buổi làm việc.',
    quoteEn:
      'Switching from street coffee to home-brewed ROAR Robusta Honey cut my morning cost under 7,000 VND per cup with a clean, rich finish and zero stomach discomfort.',
    metricVi: 'Tiết kiệm ~850.000₫ / tháng',
    metricEn: 'Saves ~850,000 VND / month',
  },
  {
    name: 'Trần Hoàng Yến',
    roleVi: 'Chủ quán Mộc Yên Espresso · Thủ Đức',
    roleEn: 'Owner, Moc Yen Espresso · Thu Duc',
    quoteVi:
      'Quán mình chạy 140 ly/ngày, đổi sang hạt rang mộc ROAR lô S18 khách khen lớp crema dày và hậu ngọt hẳn. Xưởng giao đều 2 ngày/lần nên hạt lúc nào cũng ở độ degas đẹp nhất.',
    quoteEn:
      'Serving 140 cups/day, switching to ROAR S18 beans noticeably improved our crema thickness and repeat customer rate thanks to consistent 48h fresh-roast deliveries.',
    metricVi: '+28% khách quay lại sau 6 tuần',
    metricEn: '+28% repeat guests in 6 weeks',
  },
  {
    name: 'Lê Quang Hải',
    roleVi: 'Quản lý Hành chính · Công ty Phần mềm, Cầu Giấy',
    roleEn: 'Operations Lead · Tech Firm, Hanoi',
    quoteVi:
      'Team 24 người dùng gói 3kg/tháng + phin giấy cho khách đến họp. Có hóa đơn VAT đầy đủ, anh em pha máy tự động rất đều vị và không còn cảnh phải đặt ship ngoài mỗi sáng.',
    quoteEn:
      'Our 24-person office subscribes to 3kg/month plus drip bags for client meetings — seamless VAT invoicing and consistent flavor every morning.',
    metricVi: '4.900₫ / ly tại văn phòng',
    metricEn: '4,900 VND / office cup',
  },
];

const LANDING_FAQS = [
  {
    qVi: 'Nếu mua về pha thử mà không hợp gu thì ROAR hỗ trợ thế nào?',
    qEn: 'What if the roast profile does not match my personal taste?',
    aVi: 'ROAR áp dụng chính sách Đổi Gu Miễn Phí trong 7 ngày đầu. Chỉ cần nhắn Zalo hoặc gửi yêu cầu tại mục Hỗ trợ đơn hàng, đội ngũ Barista sẽ đổi sang dòng hạt đúng độ đậm/chua bạn thích.',
    aEn: 'ROAR offers a 7-day Taste Match Exchange. Message our team and our baristas will swap your order to a roast level that fits your palate.',
  },
  {
    qVi: 'Cà phê có thật sự rang mới hay là hàng đóng sẵn lưu kho lâu?',
    qEn: 'Are the beans genuinely freshly roasted?',
    aVi: 'Mỗi túi đều in rõ Ngày Rang (NSX) và mã QR truy xuất mẻ rang thực tế tại xưởng. Hầu hết đơn hàng được đóng gói trong vòng 24–72 giờ sau khi hạ mẻ để đạt cửa sổ degas thơm nhất khi tới tay bạn.',
    aEn: 'Every bag prints the exact roast date and a scannable batch QR code. Orders are packed within 24–72 hours of roasting so they arrive right at peak flavor.',
  },
  {
    qVi: 'Giao hàng toàn quốc mất bao lâu và có được kiểm tra hàng không?',
    qEn: 'How fast is nationwide delivery and can I inspect on arrival?',
    aVi: 'Nội thành TP.HCM & Hà Nội giao 2–24 giờ; các tỉnh thành khác 2–3 ngày làm việc. Bạn được đồng kiểm bao bì nguyên vẹn, đúng cỡ xay và quét mã vạch GS1 trước khi thanh toán COD hoặc VietQR.',
    aEn: 'HCMC & Hanoi arrive in 2–24h; nationwide in 2–3 business days. You can inspect seal integrity, grind setting, and GS1 barcode before paying.',
  },
  {
    qVi: 'Tôi mua cho công ty hoặc quán café có giá sỉ và hóa đơn VAT không?',
    qEn: 'Do you offer wholesale pricing and VAT invoices for offices/cafés?',
    aVi: 'Có. Đơn từ 3kg trở lên tự động hưởng chiết khấu giá xưởng, hỗ trợ xuất hóa đơn VAT điện tử đầy đủ và gửi bộ mẫu thử 3 gu hạt trước khi chốt hợp đồng dài hạn.',
    aEn: 'Yes. Orders from 3kg unlock direct roastery pricing, full VAT e-invoices, and a 3-roast sample kit for cafés and corporate pantries.',
  },
];

export const SalesLandingPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { addToCart, formatPrice, setCartOpen, setPendingVoucherCode, showToast } = useStore();
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [grind, setGrind] = useState<GrindChoice>('phin');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Express Lead / Fast-Order Form State
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPack, setFormPack] = useState<CuratedPack['id']>('signature_trio');
  const [formAddress, setFormAddress] = useState('');
  const [formError, setFormError] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [copiedOrderText, setCopiedOrderText] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        setCatalog(list.filter((p) => p.category !== 'green_bean' && p.category !== 'gift_voucher'));
      })
      .catch(() => {});
  }, []);

  const grindLabel = useMemo(() => {
    const found = GRIND_OPTIONS.find((g) => g.id === grind);
    return found ? (lang === 'vi' ? found.vi : found.en) : 'Pha Phin';
  }, [grind, lang]);

  // Resolve real products from catalog for each curated bundle
  const bundleProductMap = useMemo(() => {
    const roasted = catalog.filter((p) => p.category === 'roasted' || p.category === 'roasted_beans');
    const dripOrNuts = catalog.filter((p) => p.category === 'drip_bag' || p.category === 'nuts_snacks_cacao');
    const beans = catalog.filter((p) => p.category === 'roasted_beans');

    const starterItems = roasted.slice(0, 2);
    const trioItems = [
      ...(roasted.slice(0, 2)),
      ...(dripOrNuts.slice(0, 1).length ? dripOrNuts.slice(0, 1) : roasted.slice(2, 3)),
    ].filter(Boolean);
    const officeItems = (beans.length ? beans : roasted).slice(0, 2);

    return {
      starter: starterItems,
      signature_trio: trioItems,
      office_b2b: officeItems,
    };
  }, [catalog]);

  const getPackPricing = (pack: CuratedPack) => {
    const items = bundleProductMap[pack.id];
    if (!items || items.length === 0) {
      return { compareVnd: pack.fallbackCompareVnd, saleVnd: pack.fallbackSaleVnd };
    }
    const mult = pack.id === 'office_b2b' ? 3 : 1;
    const rawTotal = items.reduce((sum, p) => sum + (p.variants?.[0]?.priceVnd ?? p.price_vnd) * mult, 0);
    const compareVnd = rawTotal > 0 ? rawTotal : pack.fallbackCompareVnd;
    const saleVnd = Math.round((compareVnd * (100 - pack.discountPct)) / 100 / 1000) * 1000;
    return { compareVnd, saleVnd };
  };

  const handleSelectPackToCart = (pack: CuratedPack) => {
    const items = bundleProductMap[pack.id];
    const qtyEach = pack.id === 'office_b2b' ? 3 : 1;
    if (items.length > 0) {
      items.forEach((prod) => {
        const v0 = prod.variants?.[0];
        addToCart({
          productId: prod.id,
          slug: prod.slug,
          sku: v0?.sku || prod.sku,
          nameVi: prod.name_vi,
          nameEn: prod.name_en,
          variantLabel: `${v0?.label || '250g'} · ${grindLabel}`,
          unitPriceVnd: v0?.priceVnd ?? prod.price_vnd,
          unitPriceUsd: v0?.priceUsd ?? prod.price_usd,
          category: prod.category,
          quantity: qtyEach,
          imageKey: v0?.imageKey || prod.image_key,
        });
      });
    }
    setPendingVoucherCode(pack.promoCode);
    showToast(
      t(
        `Đã thêm "${pack.nameVi}" vào giỏ & áp mã ${pack.promoCode} (-${pack.discountPct}%)!`,
        `Added "${pack.nameEn}" & applied ${pack.promoCode} (-${pack.discountPct}%)!`
      )
    );
    setCartOpen(true);
  };

  const bestSellers = useMemo(() => {
    const filtered =
      quickFilter === 'all' ? catalog : catalog.filter((p) => p.category === quickFilter);
    return filtered.slice(0, 4);
  }, [catalog, quickFilter]);

  const handleExpressOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = formPhone.replace(/[\s.-]/g, '');
    if (formName.trim().length < 2) {
      setFormError(t('Vui lòng nhập họ tên người nhận.', 'Please enter your name.'));
      return;
    }
    if (!/^(0|\+84)\d{8,10}$/.test(cleanPhone)) {
      setFormError(
        t('Số điện thoại chưa đúng định dạng Việt Nam (VD: 0912345678).', 'Please enter a valid Vietnam phone number.')
      );
      return;
    }
    setFormError('');

    const chosenPack = CURATED_PACKS.find((p) => p.id === formPack) || CURATED_PACKS[1];
    try {
      const existingRaw = window.localStorage.getItem('roar_landing_express_orders_v1');
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const next = [
        {
          id: `ROAR-LP-${Date.now().toString().slice(-6)}`,
          name: formName.trim(),
          phone: cleanPhone,
          packId: chosenPack.id,
          packName: chosenPack.nameVi,
          grind: grindLabel,
          address: formAddress.trim(),
          createdAt: new Date().toISOString(),
        },
        ...(Array.isArray(existing) ? existing : []),
      ].slice(0, 20);
      window.localStorage.setItem('roar_landing_express_orders_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    setFormSubmitted(true);
    showToast(
      t(
        'Đã ghi nhận đơn đặt nhanh! Đội ngũ ROAR sẽ gọi xác nhận & gửi mã vận đơn trong 15 phút.',
        'Express order received! Our team will confirm within 15 minutes.'
      )
    );
  };

  const handleCopyZaloOrder = () => {
    const chosenPack = CURATED_PACKS.find((p) => p.id === formPack) || CURATED_PACKS[1];
    const pricing = getPackPricing(chosenPack);
    const text = [
      'ĐƠN ĐẶT NHANH ROAR COFFEE®',
      `• Khách hàng: ${formName || '(Chưa nhập)'} — SĐT: ${formPhone || '(Chưa nhập)'}`,
      `• Gói ưu đãi: ${chosenPack.nameVi} (${formatPrice(pricing.saleVnd)} · Mã ${chosenPack.promoCode})`,
      `• Cỡ xay: ${grindLabel}`,
      `• Địa chỉ giao: ${formAddress || 'Liên hệ xác nhận'}`,
    ].join('\n');
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedOrderText(true);
      showToast(t('Đã chép đơn hàng — dán gửi Zalo ROAR ngay!', 'Order copied — paste into Zalo!'));
      window.setTimeout(() => setCopiedOrderText(false), 2000);
    });
  };

  const handleShareOffer = async () => {
    const shareUrl = 'https://roarcoffee.vn/mua-ngay?utm_source=user_share&utm_medium=viral_offer&ref=ROARCOMBO15';
    const shareText = t(
      'Cà phê rang mộc 100% hái chín Tây Nguyên ROAR COFFEE — giao tươi 48h, combo giảm đến 22% + Freeship 0₫ (mã ROARCOMBO15):',
      '100% pure-roasted Vietnam highland coffee from ROAR COFFEE — fresh within 48h, save up to 22% + free shipping:'
    );
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'ROAR COFFEE® — Cà Phê Rang Mộc 100%', text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast(t('Đã sao chép link ưu đãi — gửi bạn bè hoặc đồng nghiệp ngay!', 'Offer link copied — share with friends!'));
    } catch {
      // user dismissed native share
    }
  };

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA]">
      {/* =====================================================================
          1. HERO SECTION — Full-bleed editorial 16:9 focal anchor + Proof strip
      ===================================================================== */}
      <section className="relative overflow-hidden bg-[#071A12] text-[#F8F5EF]">
        <img
          src={landingHeroImg}
          alt={t('Cà phê rang mộc nguyên chất ROAR COFFEE® rót tách crema vàng óng', 'ROAR COFFEE® pure roasted coffee pouring golden crema')}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
          referrerPolicy="no-referrer"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071A12]/95 via-[#071A12]/78 to-[#071A12]/30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#071A12]/90 via-transparent to-[#071A12]/35"
        />

        <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 lg:pt-20 pb-12 sm:pb-16">
          <div className="max-w-2xl space-y-5">
            <p className="text-xs sm:text-[13px] font-medium text-[#E8D5A8] tracking-wide">
              {t(
                'ROAR COFFEE® Việt Nam · Xưởng Rang Mộc Tây Nguyên · Giao Trong 48H Sau Hạ Mẻ',
                'ROAR COFFEE® Vietnam · Central Highlands Roastery · Shipped Within 48H of Roast'
              )}
            </p>

            <h1
              className="font-bold tracking-tight text-white leading-[1.1] text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.75rem)' }}
            >
              {t(
                'Cà phê rang mộc hái chín 100% — đậm bản lĩnh, ngọt hậu tự nhiên.',
                '100% ripe-picked pure roast coffee — bold body, naturally sweet finish.'
              )}
            </h1>

            <p className="text-sm sm:text-base text-[#F8F5EF]/85 leading-relaxed max-w-xl">
              {t(
                'Không tẩm bơ, không độn đậu nành hay bắp cháy, không hương liệu. Chọn lọc hạt sàng S18 Cầu Đất và Buôn Ma Thuột, rang mới từng mẻ nhỏ mỗi tuần và xay đúng dụng cụ pha của bạn.',
                'Zero butter coating, zero soy or corn fillers, zero artificial flavoring. S18 screen beans from Cau Dat and Buon Ma Thuot, small-batch roasted weekly and ground to your exact brewer.'
              )}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#goi-uu-dai"
                className="px-6 py-3.5 rounded-lg bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t('Chọn Combo Thử Gu (-15%)', 'Explore Tasting Packs (-15%)')}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#dat-nhanh-landing"
                className="text-sm font-semibold text-[#F8F5EF] hover:text-[#E8D5A8] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t('Đặt nhanh trong 30 giây', 'Express 30-second order')}
              </a>
              <button
                type="button"
                onClick={handleShareOffer}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8D5A8] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{t('Chia sẻ ưu đãi', 'Share deal')}</span>
              </button>
            </div>
          </div>

          {/* Full-width 4-Column Quantitative Proof Strip */}
          <div className="mt-10 sm:mt-14 pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6 tabular-nums">
            {[
              { val: '100%', labelVi: 'Rang mộc nguyên chất', labelEn: 'Pure additive-free roast', subVi: 'Không bơ · Không tẩm độn', subEn: 'Zero butter or fillers' },
              { val: '≤ 72h', labelVi: 'Từ xưởng rang đến tách', labelEn: 'Roast-to-door freshness', subVi: 'In rõ NSX & mã QR mẻ rang', subEn: 'Stamped roast date & QR' },
              { val: 'S18 · 95%+', labelVi: 'Hạt chín đỏ tuyển chọn', labelEn: 'Ripe-cherry S18 grade', subVi: 'Cầu Đất & Buôn Ma Thuột', subEn: 'Cau Dat & Buon Ma Thuot' },
              { val: '7 ngày', labelVi: 'Đổi gu miễn phí 100%', labelEn: '7-day taste exchange', subVi: 'Không hợp gu đổi dòng khác', subEn: 'Risk-free flavor guarantee' },
            ].map((stat, idx) => (
              <div key={idx} className="space-y-1">
                <p className="text-2xl sm:text-3xl font-bold font-mono text-[#E8D5A8]">{stat.val}</p>
                <p className="text-xs sm:text-sm font-semibold text-white">
                  {lang === 'vi' ? stat.labelVi : stat.labelEn}
                </p>
                <p className="text-xs text-[#F8F5EF]/65">{lang === 'vi' ? stat.subVi : stat.subEn}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. MECHANISM & CRAFT — Asymmetric Split (7 cols visual + 5 cols prose)
      ===================================================================== */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="relative rounded-2xl overflow-hidden bg-[#14201A] aspect-[4/3] lg:h-full">
              <img
                src={landingRoasteryImg}
                alt={t('Xưởng rang mộc ROAR COFFEE® đang hạ mẻ hạt vàng nâu tự nhiên', 'ROAR COFFEE® highland roastery cooling tray fresh roast')}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5">
                <p className="text-xs font-mono text-[#E8D5A8]">
                  {t('Xưởng Rang ROAR · Kiểm soát đường nhiệt DTR 16–20%', 'ROAR Roastery · Controlled 16–20% DTR Curve')}
                </p>
                <p className="text-sm font-semibold text-white mt-0.5">
                  {t(
                    'Mỗi mẻ rang đều được đo màu hạt, tách đá tự động và đóng van một chiều ngay khi nguội.',
                    'Every batch is color-checked, destoned, and sealed in one-way valve bags right after cooling.'
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Tại sao 12.000+ người uống & chủ quán chuyển sang ROAR', 'Why 12,000+ coffee drinkers & cafés choose ROAR')}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                {t('4 bước chuẩn mực tạo nên ly cà phê sạch, đậm mà êm bụng.', '4 standards behind a bold, clean-finishing cup.')}
              </h2>
            </div>

            <div className="divide-y divide-[#202020]/10 dark:divide-white/10">
              {[
                {
                  num: '01.',
                  titleVi: 'Thu hái chọn lọc trên 95% trái chín đỏ',
                  titleEn: 'Over 95% ripe red cherry harvest',
                  descVi: 'Loại bỏ hoàn toàn hạt xanh non gây vị chát gắt; sơ chế Honey và Washed trên giàn phơi cao ráo giúp vị ngọt đường tự nhiên thấm sâu vào lõi hạt.',
                  descEn: 'Eliminates unripe astringency; raised-bed Honey & Washed processing preserves natural sweetness.',
                },
                {
                  num: '02.',
                  titleVi: 'Rang mộc 100% — Không bơ, không caramel, không độn',
                  titleEn: '100% pure roast — zero additives',
                  descVi: 'Giữ nguyên tinh dầu cà phê thật để nước pha có màu nâu cánh gián trong trẻo, crema mịn và không gây nóng cổ hay cồn cào dạ dày.',
                  descEn: 'Preserves authentic bean oils for clear amber clarity, smooth crema, and gentle digestion.',
                },
                {
                  num: '03.',
                  titleVi: 'Xay đúng cỡ hạt theo dụng cụ pha tại nhà',
                  titleEn: 'Ground precisely for your brewer',
                  descVi: 'Tùy chọn Nguyên hạt, Pha Phin (700–850µm), Máy Espresso (260–320µm) hoặc Pour-Over/Cold Brew ngay trước lúc niêm phong giao đi.',
                  descEn: 'Choose Whole Bean, Phin, Espresso, or Pour-Over grind milled right before sealing.',
                },
                {
                  num: '04.',
                  titleVi: 'Quét mã QR kiểm tra ngày rang & vùng trồng',
                  titleEn: 'Scan QR for roast date & origin',
                  descVi: 'Mỗi gói dán mã vạch GS1 chuẩn Việt Nam và mã QR lô rang để bạn kiểm chứng nguồn gốc trước khi thanh toán.',
                  descEn: 'Every pack carries a valid GS1 barcode and traceable batch QR code verifiable on arrival.',
                },
              ].map((step) => (
                <div key={step.num} className="py-4 first:pt-0 last:pb-0 space-y-1">
                  <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667] mr-1.5">{step.num}</span>
                    {lang === 'vi' ? step.titleVi : step.titleEn}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {lang === 'vi' ? step.descVi : step.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. INTERACTIVE OFFER & CURATED BUNDLES (#goi-uu-dai)
      ===================================================================== */}
      <section
        id="goi-uu-dai"
        className="bg-white dark:bg-[#131E18] border-y border-[#202020]/10 dark:border-white/10 py-14 sm:py-20"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
          {/* Header + Bundle Visual Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Ưu đãi đặt trực tiếp từ Xưởng Rang ROAR', 'Direct-From-Roastery Tasting Offers')}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance">
                {t('Chọn gói phù hợp nhu cầu uống — tự động giảm đến 22% & Freeship.', 'Pick your pack — automatic savings up to 22% & free shipping.')}
              </h2>
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed max-w-xl">
                {t(
                  'Chọn sẵn cỡ xay bạn đang dùng bên dưới, sau đó bấm thêm gói vào giỏ — hệ thống sẽ tự áp mã ưu đãi và giữ trọn chính sách đổi gu 7 ngày.',
                  'Pick your preferred grind setting below and add any pack to cart — discounts apply automatically with our 7-day taste exchange.'
                )}
              </p>

              {/* Grind Segmented Selector */}
              <div className="pt-2 space-y-2">
                <p className="text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
                  {t('Bước 1 · Chọn cỡ xay cho bộ sản phẩm của bạn:', 'Step 1 · Select grind setting for your pack:')}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {GRIND_OPTIONS.map((opt) => {
                    const active = grind === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGrind(opt.id)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 border border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
                        }`}
                      >
                        {lang === 'vi' ? opt.vi : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-[#EAE5DC] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
                <img
                  src={landingBundleImg}
                  alt={t('Bộ ba túi cà phê rang mộc ROAR COFFEE® cùng phin inox và hạt macca', 'ROAR COFFEE® tasting bundle with phin brewer and roasted macadamia')}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          {/* 3 Curated Sales Packs */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {CURATED_PACKS.map((pack) => {
              const { compareVnd, saleVnd } = getPackPricing(pack);
              const saveVnd = Math.max(0, compareVnd - saleVnd);
              return (
                <div
                  key={pack.id}
                  className={`rounded-2xl p-6 flex flex-col justify-between gap-6 transition-colors ${
                    pack.featured
                      ? 'bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/60'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/12 dark:border-white/12'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${pack.featured ? 'text-[#E8D5A8]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        {pack.indexLabel} · {lang === 'vi' ? pack.tagVi : pack.tagEn}
                      </span>
                      <span className={`font-mono font-bold ${pack.featured ? 'text-emerald-300' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        -{pack.discountPct}%
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-bold leading-snug">
                        {lang === 'vi' ? pack.nameVi : pack.nameEn}
                      </h3>
                      <p className={`text-xs leading-relaxed ${pack.featured ? 'text-[#F8F5EF]/80' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'}`}>
                        {lang === 'vi' ? pack.subtitleVi : pack.subtitleEn}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-current/10 flex items-baseline gap-2.5 tabular-nums">
                      <span className={`text-2xl sm:text-3xl font-bold font-mono ${pack.featured ? 'text-white' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        {formatPrice(saleVnd)}
                      </span>
                      <span className="text-xs font-mono line-through opacity-55">
                        {formatPrice(compareVnd)}
                      </span>
                    </div>
                    <p className={`text-[11.5px] font-medium -mt-2 tabular-nums ${pack.featured ? 'text-[#E8D5A8]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                      {t(`Tiết kiệm ${formatPrice(saveVnd)} · Mã ${pack.promoCode}`, `Save ${formatPrice(saveVnd)} · Code ${pack.promoCode}`)}
                    </p>

                    <ul className="space-y-2 pt-2 text-xs">
                      {(lang === 'vi' ? pack.bulletsVi : pack.bulletsEn).map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className={`w-4 h-4 shrink-0 mt-0.5 ${pack.featured ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`} />
                          <span className={pack.featured ? 'text-[#F8F5EF]/90' : 'text-[#202020]/80 dark:text-[#F1EFEA]/80'}>
                            {b}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectPackToCart(pack)}
                    className={`w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                      pack.featured
                        ? 'bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111]'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t('Chọn Gói Này & Nhận Ưu Đãi', 'Add Pack & Claim Offer')}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Live Best-Seller Single Packs */}
          {catalog.length > 0 && (
            <div className="pt-8 border-t border-[#202020]/10 dark:border-white/10 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Hoặc chọn lẻ từng dòng bán chạy nhất tại xưởng', 'Or pick individual best-selling single packs')}
                  </h3>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t('Cỡ xay mặc định đang chọn:', 'Active grind choice:')} <strong>{grindLabel}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'all', vi: 'Tất cả', en: 'All' },
                      { id: 'roasted', vi: 'Rang xay Phin', en: 'Phin Ground' },
                      { id: 'roasted_beans', vi: 'Hạt Espresso', en: 'Whole Bean' },
                      { id: 'drip_bag', vi: 'Phin giấy', en: 'Drip Bag' },
                      { id: 'nuts_snacks_cacao', vi: 'Hạt & Cacao', en: 'Nuts & Cacao' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setQuickFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        quickFilter === tab.id
                          ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                          : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                      }`}
                    >
                      {lang === 'vi' ? tab.vi : tab.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {bestSellers.map((item) => {
                  const v0 = item.variants?.[0];
                  const priceVnd = v0?.priceVnd ?? item.price_vnd;
                  const priceUsd = v0?.priceUsd ?? item.price_usd;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between group"
                    >
                      <div>
                        <Link to={localePath(`/product/${item.slug}`)} className="block aspect-[4/4] bg-white dark:bg-[#16221C] overflow-hidden">
                          <MediaImage
                            imageKey={v0?.imageKey || item.image_key}
                            alt={lang === 'vi' ? item.name_vi : item.name_en}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </Link>
                        <div className="p-3.5 space-y-1">
                          <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 truncate">
                            {item.origin_region || t('Tây Nguyên', 'Highlands')} · {v0?.label || '250g'}
                          </p>
                          <Link
                            to={localePath(`/product/${item.slug}`)}
                            className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-2 leading-snug"
                          >
                            {lang === 'vi' ? item.name_vi : item.name_en}
                          </Link>
                          <p className="text-sm font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums pt-0.5">
                            {formatPrice(priceVnd)}
                          </p>
                        </div>
                      </div>
                      <div className="px-3.5 pb-3.5">
                        <button
                          type="button"
                          onClick={() => {
                            addToCart({
                              productId: item.id,
                              slug: item.slug,
                              sku: v0?.sku || item.sku,
                              nameVi: item.name_vi,
                              nameEn: item.name_en,
                              variantLabel: `${v0?.label || '250g'} · ${grindLabel}`,
                              unitPriceVnd: priceVnd,
                              unitPriceUsd: priceUsd,
                              category: item.category,
                              quantity: 1,
                              imageKey: v0?.imageKey || item.image_key,
                            });
                            showToast(t(`Đã thêm "${item.name_vi}" vào giỏ!`, `Added "${item.name_en}" to cart!`));
                          }}
                          className="w-full py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer transition-colors"
                        >
                          {t('Thêm vào giỏ', 'Add to Cart')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          4. PROOF — Comparison Matrix + Attributable Customer Stories
      ===================================================================== */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-14">
        {/* Upgraded 3-Column Market Benchmark Matrix + 9:16 Infographic Export */}
        <MarketComparisonMatrix hideQuickBuyCta />

        {/* 3 Attributable Customer Stories */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {t('Trải nghiệm thực tế từ khách hàng & đối tác quán', 'Verified stories from drinkers & café owners')}
            </h2>
            <Link
              to={localePath('/anh-danh-gia')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('Xem thêm tường ảnh đánh giá thật', 'View photo review wall')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {CUSTOMER_STORIES.map((story, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-5"
              >
                <p className="text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                  “{lang === 'vi' ? story.quoteVi : story.quoteEn}”
                </p>
                <div className="pt-3 border-t border-[#202020]/8 dark:border-white/10 space-y-1">
                  <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {lang === 'vi' ? story.metricVi : story.metricEn}
                  </p>
                  <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">{story.name}</p>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    {lang === 'vi' ? story.roleVi : story.roleEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. EXPRESS 30-SECOND ORDER FORM + OBJECTION FAQ (#dat-nhanh-landing)
      ===================================================================== */}
      <section
        id="dat-nhanh-landing"
        className="bg-[#071A12] text-[#F8F5EF] py-14 sm:py-20"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Express Order Form (7 cols) */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Chốt đơn nhanh không cần tạo tài khoản · Kiểm tra hàng trước khi thanh toán', 'No account required · Inspect before paying')}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                {t('Đặt giữ suất mẻ rang mới nhất trong 30 giây', 'Reserve your fresh-roast pack in 30 seconds')}
              </h2>
            </div>

            {formSubmitted ? (
              <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/25 border border-[#00552B]/25 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-6 h-6 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-base font-bold text-[#003D25] dark:text-[#E8D5A8]">
                      {t('Đã giữ suất mẻ rang thành công!', 'Your fresh-roast reservation is confirmed!')}
                    </p>
                    <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/80 leading-relaxed">
                      {t(
                        `Cảm ơn ${formName}. Chuyên viên ROAR sẽ liên hệ số ${formPhone} trong 15 phút để xác nhận cỡ xay (${grindLabel}) và giao hàng.`,
                        `Thank you ${formName}. Our roastery team will reach out to ${formPhone} within 15 minutes to confirm grind (${grindLabel}) and dispatch.`
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyZaloOrder}
                    className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedOrderText ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedOrderText ? t('Đã chép đơn', 'Copied') : t('Chép đơn gửi Zalo ngay', 'Copy Order for Zalo')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = CURATED_PACKS.find((p) => p.id === formPack) || CURATED_PACKS[1];
                      handleSelectPackToCart(chosen);
                      navigate(localePath('/checkout'));
                    }}
                    className="px-4 py-2 rounded-lg border border-[#00552B]/30 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer hover:bg-[#00552B]/10"
                  >
                    {t('Thanh toán VietQR ngay →', 'Pay via VietQR now →')}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleExpressOrderSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      {t('Họ và tên *', 'Full Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder={t('Nguyễn Văn An', 'Your full name')}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      {t('Số điện thoại / Zalo *', 'Phone / Zalo *')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="0912 345 678"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm font-mono focus:outline-none focus:border-[#00552B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      {t('Chọn gói ưu đãi', 'Select Tasting Pack')}
                    </label>
                    <select
                      value={formPack}
                      onChange={(e) => setFormPack(e.target.value as CuratedPack['id'])}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                    >
                      {CURATED_PACKS.map((p) => {
                        const pr = getPackPricing(p);
                        return (
                          <option key={p.id} value={p.id}>
                            {lang === 'vi' ? p.nameVi : p.nameEn} ({formatPrice(pr.saleVnd)})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      {t('Cỡ xay mong muốn', 'Grind Setting')}
                    </label>
                    <select
                      value={grind}
                      onChange={(e) => setGrind(e.target.value as GrindChoice)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                    >
                      {GRIND_OPTIONS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {lang === 'vi' ? g.vi : g.en}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    {t('Địa chỉ giao hàng hoặc ghi chú thêm (không bắt buộc)', 'Delivery Address or Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder={t('Số nhà, đường, quận/huyện, tỉnh thành...', 'Street address, district, city...')}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                  />
                </div>

                {formError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 px-5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{t('Xác Nhận Đặt Nhanh & Giữ Giá Ưu Đãi', 'Confirm Express Order & Lock Discount')}</span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    {t('Giao nhanh toàn quốc · Đồng kiểm', 'Nationwide delivery · Open-box check')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    {t('Đổi gu miễn phí trong 7 ngày', '7-day taste guarantee')}
                  </span>
                </div>
              </form>
            )}
          </div>

          {/* Right FAQ Accordion (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#E8D5A8]">
                {t('Giải đáp nhanh trước khi đặt hàng', 'Quick Answers Before Ordering')}
              </p>
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                {t('Câu hỏi thường gặp', 'Frequently Asked Questions')}
              </h3>
            </div>

            <div className="divide-y divide-white/12 border-t border-b border-white/12">
              {LANDING_FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer"
                    >
                      <span>{lang === 'vi' ? item.qVi : item.qEn}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#C6A667] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 text-xs sm:text-[13px] text-[#F8F5EF]/75 leading-relaxed">
                        {lang === 'vi' ? item.aVi : item.aEn}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#E8D5A8]">
              <Link to={localePath('/shop')} className="hover:underline inline-flex items-center gap-1 font-semibold">
                <Flame className="w-3.5 h-3.5" />
                <span>{t('Xem toàn bộ cửa hàng ROAR →', 'Browse full ROAR catalog →')}</span>
              </Link>
              <Link to={localePath('/soi-nhan-ca-phe-sach')} className="hover:underline font-semibold text-[#F8F5EF]/80">
                {t('Thử công cụ Soi Cà Phê Sạch →', 'Try Clean Coffee Checker →')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
