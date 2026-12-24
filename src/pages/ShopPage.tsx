import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Compass, Copy, Eye, Gift, Heart, Layers, Printer, Scale, ScanBarcode, Search, Share2, SlidersHorizontal, Sparkles, Table2, Tag, Utensils, X } from 'lucide-react';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { Ean13BarcodeSvg } from '../components/Ean13BarcodeSvg';
import { GiftVoucherModal } from '../components/GiftVoucherModal';
import { copyShareText } from '../lib/socialShare';
import { MediaImage } from '../components/MediaImage';
import { RecentlyViewedStrip } from '../components/RecentlyViewedStrip';
import { QuickReorderRefillBar } from '../components/QuickReorderRefillBar';
import { RoastedCatalogGuideSection } from '../components/RoastedCatalogGuideSection';
import { RoarCubePromoSection } from '../components/roarcube/RoarCubePromoSection';
import { SmartBaristaStrip } from '../components/SmartBaristaStrip';
import { ScrollReveal } from '../components/ScrollReveal';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { parseCategoryBanners } from '../lib/categoryBanners';
import { useCompareProducts } from '../lib/compareStore';
import { localizeCoffeeType, localizeVariantLabel } from '../lib/i18nHelpers';
import { getProductGallery } from '../lib/media';
import { isProductTasteMatch, readTasteDna } from '../lib/memberPreferences';
import { applyRetailPackDiscount, getTierPriceRange, resolveVolumeTier } from '../lib/pricing';
import { printB2BQuoteSheet, printBrandCatalogue } from '../lib/printDocuments';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { prefetchRoute } from '../lib/routePrefetch';
import { isGiftOrVoucherOrMerchProduct } from '../lib/dossiers/merchandiseDossiers';
import { getProductCategoryLabel, resolveProductCategories } from '../lib/productCategories';
import { upsertJsonLd } from '../lib/routeSeo';

function deriveMiniSensory(p: Product): { body: number; aroma: number; sweet: number } {
  const txt = `${p.name_vi} ${p.coffee_type} ${p.roast_profile_vi} ${p.tasting_notes_vi} ${p.processing_method}`.toLowerCase();
  const isRobusta = txt.includes('robusta') || txt.includes('culi') || txt.includes('phin') || txt.includes('đậm');
  const isArabica = txt.includes('arabica') || txt.includes('cầu đất') || txt.includes('hoa');
  const isHoney = txt.includes('honey') || txt.includes('mật ong') || txt.includes('sữa') || txt.includes('caramel');
  return {
    body: isRobusta ? 92 : isArabica ? 62 : 78,
    aroma: isArabica ? 92 : isHoney ? 86 : 80,
    sweet: isHoney ? 90 : isArabica ? 84 : 74,
  };
}

interface ShopPageProps {
  defaultCategory?: 'all' | 'roasted' | 'roasted_beans' | 'drip_bag' | 'instant' | 'nuts_snacks_cacao' | 'pepper' | 'green_bean' | 'gift_voucher';
}

function normalizeCategoryParam(cat: string | null | undefined): string | null {
  if (!cat) return null;
  if (cat === 'ca-phe-phin-giay' || cat === 'drip-bag') return 'drip_bag';
  if (cat === 'hat-do-an-nhe-cacao' || cat === 'nuts-snacks-cacao') return 'nuts_snacks_cacao';
  return cat;
}

const NUTS_SUB_GROUP_OPTIONS = [
  { id: 'all', vi: 'Tất cả (22)', en: 'All (22)' },
  { id: 'Hạt', vi: 'Hạt', en: 'Nuts' },
  { id: 'Trái cây sấy', vi: 'Trái cây sấy', en: 'Dried Fruit' },
  { id: 'Granola & Bánh hạt', vi: 'Granola & Bánh hạt', en: 'Granola & Nut Snacks' },
  { id: 'Cacao pha chế', vi: 'Cacao pha chế', en: 'Cacao Powder' },
];

interface InlineCatalogBannerSpec {
  eyebrowVi: string;
  eyebrowEn: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  ctaVi: string;
  ctaEn: string;
  to: string;
  imageKey: string;
  tone: 'emerald' | 'espresso' | 'gold';
}

function getInlineCategoryBanner(category: string, slotIdx: number): InlineCatalogBannerSpec {
  const categoryPools: Record<string, InlineCatalogBannerSpec[]> = {
    nuts_snacks_cacao: [
      {
        eyebrowVi: 'ROAR COFFEE LAB · GHÉP CẶP -10% COMBO',
        eyebrowEn: 'ROAR COFFEE LAB · -10% PAIRING COMBO',
        titleVi: 'Ghép Cặp Cà Phê Rang Mộc × 22 Dòng Hạt & Cacao Cao Nguyên',
        titleEn: 'Pair Pure Roasted Coffee × 22 Highland Nuts & Pure Cacao',
        descVi: 'Chọn hạt điều rang muối, mắc ca nứt vỏ hoặc cacao nguyên chất ghép cùng gu cà phê của bạn — nhận ngay ưu đãi combo và công thức thưởng thức chuẩn chuyên gia.',
        descEn: 'Match salted cashews, cracked macadamia, or pure cacao with your coffee profile for instant pairing savings and tasting notes.',
        ctaVi: 'Mở Xưởng Ghép Cặp (-10%)',
        ctaEn: 'Open Pairing Studio (-10%)',
        to: '/coffee-lab?tool=pairing',
        imageKey: 'journal_caffeine_nut_pairing',
        tone: 'emerald',
      },
      {
        eyebrowVi: 'QUÀ TẶNG DOANH NGHIỆP & HỘP QUÀ SỨC KHỎE',
        eyebrowEn: 'CORPORATE & WELLNESS GIFT BOXES',
        titleVi: 'Tự Thiết Kế Hộp Quà Cà Phê & Hạt Dinh Dưỡng Theo Ngân Sách',
        titleEn: 'Build Custom Coffee & Highland Nut Gift Boxes to Your Budget',
        descVi: 'Cá nhân hóa hộp quà ROAR in logo doanh nghiệp, kèm thiệp chúc mừng và chiết khấu theo số lượng cho đối tác & sự kiện.',
        descEn: 'Curate bespoke ROAR gift sets with corporate branding, custom cards, and tiered volume savings.',
        ctaVi: 'Thiết kế hộp quà ngay',
        ctaEn: 'Design Your Gift Box',
        to: '/gift-boxes',
        imageKey: 'roar_walnut_macadamia_overhead',
        tone: 'espresso',
      },
    ],
    roasted: [
      {
        eyebrowVi: 'CẨM NANG PHA CHẾ ROAR · 50 CHUYÊN ĐỀ',
        eyebrowEn: 'ROAR BREWING HANDBOOK · 50 GUIDES',
        titleVi: 'Pha Phin, Espresso & Pour-Over Chuẩn Barista Ngay Tại Nhà',
        titleEn: 'Master Vietnamese Phin, Espresso & Pour-Over at Home',
        descVi: 'Khám phá 50 hướng dẫn chi tiết từng gam bột, nhiệt độ nước và đồng hồ đếm nhịp pha trực tiếp cho từng dòng cà phê rang xay ROAR.',
        descEn: 'Explore 50 step-by-step recipes with exact dose, temperature, grind size, and a live interactive brew timer.',
        ctaVi: 'Xem 50 Cẩm Nang Pha Chế',
        ctaEn: 'Explore 50 Brew Guides',
        to: '/brewing-handbook',
        imageKey: 'handbook_phin_honey_drip',
        tone: 'emerald',
      },
      {
        eyebrowVi: 'THƯỚC CỠ XAY & TỶ LỆ PHA CHUẨN XÁC',
        eyebrowEn: 'GRIND SIZE & BREW RATIO STUDIO',
        titleVi: 'Không Chắc Cỡ Xay Nào Hợp Dụng Cụ? Tra Cứu Trong 5 Giây',
        titleEn: 'Unsure Which Grind Fits Your Brewer? Dial It In 5 Seconds',
        descVi: 'Tính nhanh tỷ lệ cà phê/nước cho Phin, V60, Espresso, Cold Brew & AeroPress và nhận gợi ý dòng hạt ROAR chuẩn gu nhất.',
        descEn: 'Calculate exact coffee-to-water ratios for Phin, V60, Espresso, and Cold Brew with matched ROAR roast recommendations.',
        ctaVi: 'Mở Thước Cỡ Xay & Tỷ Lệ',
        ctaEn: 'Open Ratio & Grind Studio',
        to: '/thuoc-co-xay-ty-le-pha',
        imageKey: 'journal_roast_mastery',
        tone: 'gold',
      },
    ],
    roasted_beans: [
      {
        eyebrowVi: 'GIÁ SỈ 5 BẬC TỰ ĐỘNG · CHUYÊN CHO QUÁN & VĂN PHÒNG',
        eyebrowEn: '5-TIER WHOLESALE PRICING · CAFÉS & OFFICES',
        titleVi: 'Rang Mẻ Mới Mỗi Tuần — Bảng Giá Sỉ Minh Bạch Từ 1kg Đến ≥100kg',
        titleEn: 'Fresh Weekly Small-Batch Roasts — Transparent 5-Tier Kg Pricing',
        descVi: 'Ổn định crema và hương vị từng lô rang cho Robusta S18, Culi S18 và Arabica Cầu Đất CBU. Hỗ trợ test mẫu và tư vấn setup quầy bar.',
        descEn: 'Consistent crema and flavor across Robusta S18, Peaberry S18, and Cau Dat Arabica with sample support for cafés.',
        ctaVi: 'Nhận Báo Giá Sỉ & Mẫu Thử',
        ctaEn: 'Request B2B Quote & Sample',
        to: '/wholesale',
        imageKey: 'product_roasting_drum_clean',
        tone: 'espresso',
      },
      {
        eyebrowVi: 'CẨM NANG QUẦY BAR & ESPRESSO 9 BAR',
        eyebrowEn: 'ESPRESSO BAR & EXTRACTION HANDBOOK',
        titleVi: 'Tối Ưu Chiết Xuất 9 Bar, Microfoam 60°C & Kiểm Soát Cost COGS',
        titleEn: 'Dial In 9-Bar Espresso, 60°C Microfoam & Café COGS',
        descVi: 'Bộ tài liệu thực chiến dành cho chủ quán và barista giúp chuẩn hóa công thức, giảm hao hụt và nâng biên lợi nhuận mỗi ly.',
        descEn: 'Practical café-bar protocols designed to standardize espresso shots, cut waste, and lift per-cup margin.',
        ctaVi: 'Đọc Cẩm Nang Quầy Bar',
        ctaEn: 'Read Barista Guides',
        to: '/brewing-handbook',
        imageKey: 'handbook_naked_portafilter_shot',
        tone: 'emerald',
      },
    ],
    green_bean: [
      {
        eyebrowVi: 'ROAR GREEN COFFEE EXPORT · TRỰC TIẾP VÙNG NGUYÊN LIỆU',
        eyebrowEn: 'ROAR GREEN COFFEE EXPORT · DIRECT HIGHLAND ORIGIN',
        titleVi: 'Cung Ứng Nhân Xanh Chuẩn S14–S18 · Natural, Honey & Washed',
        titleEn: 'Export-Grade S14–S18 Green Coffee · Natural, Honey & Washed',
        descVi: 'Kiểm soát độ ẩm ≤12.5%, tỷ lệ lỗi chặt chẽ, đầy đủ chứng từ COA/FOB/CIF cho xưởng rang nội địa và đối tác xuất khẩu.',
        descEn: 'Moisture ≤12.5%, strict defect grading, and full COA/FOB/CIF documentation for roasteries and global buyers.',
        ctaVi: 'Gửi Yêu Cầu Báo Giá Lô / Container',
        ctaEn: 'Request Lot / Container Quote',
        to: '/wholesale',
        imageKey: 'product_green_coffee_beans',
        tone: 'emerald',
      },
      {
        eyebrowVi: 'HỒ SƠ VÙNG TRỒNG & TRUY XUẤT NGUỒN GỐC',
        eyebrowEn: 'ORIGIN TRANSPARENCY & LOT TRACEABILITY',
        titleVi: 'Khám Phá Hành Trình Hạt Cà Phê Từ Đắk Lắk Đến Cầu Đất 1.500m',
        titleEn: 'Trace Every Lot From Dak Lak Highlands to 1,500m Cau Dat',
        descVi: 'Đặt mẫu rang thử 1kg trực tiếp từ bảng ma trận 27 SKU hoặc liên hệ đội ngũ thu mua để kiểm định chất lượng đầu vụ.',
        descEn: 'Order 1kg sample lots directly or connect with our sourcing team for current-harvest cupping specs.',
        ctaVi: 'Khám Phá Câu Chuyện Vùng Trồng',
        ctaEn: 'Explore Our Origin Story',
        to: '/story',
        imageKey: 'hero_highland_harvest_banner',
        tone: 'espresso',
      },
    ],
  };

  const defaultPool: InlineCatalogBannerSpec[] = [
    {
      eyebrowVi: 'ƯU ĐÃI THÀNH VIÊN ROAR CLUB · ĐẶC QUYỀN ĐƠN HÀNG',
      eyebrowEn: 'ROAR CLUB PRIVILEGES · ORDER REWARDS',
      titleVi: 'Tích Điểm Đổi Quà, Freeship Toàn Quốc & Săn Voucher Đến 20%',
      titleEn: 'Earn Loyalty Points, Nationwide Freeship & Up to 20% Vouchers',
      descVi: 'Khám phá kho ưu đãi độc quyền và 95 Mini-Game săn cà phê miễn phí, mã giảm giá trực tiếp áp dụng ngay tại giỏ hàng.',
      descEn: 'Unlock member-only deals and play 95 interactive Mini-Games to win complimentary coffee bags and instant checkout vouchers.',
      ctaVi: 'Khám Phá Ưu Đãi & Mini-Game',
      ctaEn: 'Explore Deals & Mini-Games',
      to: '/promotions',
      imageKey: 'hero_signature_reserve_banner',
      tone: 'emerald',
    },
    {
      eyebrowVi: 'CẨM NANG PHA CHẾ · 50 BÀI HƯỚNG DẪN CHUYÊN SÂU',
      eyebrowEn: 'BREWING HANDBOOK · 50 IN-DEPTH GUIDES',
      titleVi: 'Nâng Tầm Ly Cà Phê Mỗi Sáng Với Công Thức Chuẩn ROAR Barista',
      titleEn: 'Elevate Every Morning Cup With ROAR Barista Protocols',
      descVi: 'Từ Phin truyền thống, Bạc Xỉu 3 tầng, Cold Brew cam sả đến Phin Giấy tiện lợi — đầy đủ hình ảnh minh họa và gợi ý sản phẩm chuẩn gu.',
      descEn: 'From traditional Phin and 3-layer Bac Xiu to Citrus Cold Brew and Drip Bags — illustrated step-by-step guides with ideal roast pairings.',
      ctaVi: 'Đọc 50 Cẩm Nang Pha Chế',
      ctaEn: 'Read 50 Brewing Guides',
      to: '/brewing-handbook',
      imageKey: 'handbook_drip_bag_pour',
      tone: 'espresso',
    },
    {
      eyebrowVi: 'ROAR COFFEE LAB · CÁ NHÂN HÓA GU THƯỞNG THỨC',
      eyebrowEn: 'ROAR COFFEE LAB · PERSONALIZED TASTE STUDIO',
      titleVi: 'Tìm Đúng Gu Cà Phê Trong 30 Giây & Ghép Cặp Hạt Cao Nguyên (-10%)',
      titleEn: 'Discover Your Taste DNA in 30s & Pair Highland Nuts (-10%)',
      descVi: 'Trải nghiệm 13 công cụ tương tác miễn phí: Trắc nghiệm gu cà phê, Phòng rang ảo, Lịch caffeine thông minh và Xưởng ghép cặp cà phê × hạt.',
      descEn: 'Try 13 interactive tools: 30s Taste Quiz, Virtual Roastery, Smart Caffeine Planner, and Coffee × Highland Nut Pairing Studio.',
      ctaVi: 'Vào ROAR Coffee Lab',
      ctaEn: 'Enter ROAR Coffee Lab',
      to: '/coffee-lab',
      imageKey: 'handbook_coldbrew_tonic_citrus',
      tone: 'gold',
    },
  ];

  const pool = categoryPools[category] || defaultPool;
  return pool[slotIdx % pool.length];
}

export const ShopPage: React.FC<ShopPageProps> = ({ defaultCategory = 'all' }) => {
  const { lang, t, localePath } = useI18n();
  const { user, settings, formatPrice, currency, setCurrency, addToCart, wishlist, toggleWishlist, showToast, activeGameClaims, pendingVoucherCode, setPendingVoucherCode } = useStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const urlCat = normalizeCategoryParam(searchParams.get('category'));
  const [category, setCategory] = useState<string>(urlCat || defaultCategory);
  const [subGroupFilter, setSubGroupFilter] = useState<string>(searchParams.get('sub_group') || 'all');
  const [search, setSearch] = useState<string>(searchParams.get('q') || '');
  const [mascotFilter, setMascotFilter] = useState<string>('');
  const [gcTypeFilter, setGcTypeFilter] = useState<string>(searchParams.get('type') || 'all');
  const [gcScreenFilter, setGcScreenFilter] = useState<string>(searchParams.get('screen') || 'all');
  const [gcProcFilter, setGcProcFilter] = useState<string>(searchParams.get('proc') || 'all');
  const [kgByProduct, setKgByProduct] = useState<Record<number, number>>({});
  const [variantByProduct, setVariantByProduct] = useState<Record<number, number>>({});
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [giftModalProduct, setGiftModalProduct] = useState<Product | null>(null);
  const [giftModalMode, setGiftModalMode] = useState<'self' | 'gift'>('gift');
  const [catBannerIdx, setCatBannerIdx] = useState(0);
  const { isCompared, toggle: toggleCompareItem } = useCompareProducts();
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [qvGrind, setQvGrind] = useState<'default' | 'whole' | 'phin' | 'espresso' | 'pourover'>('default');
  const [qvVariantIdx, setQvVariantIdx] = useState(0);
  const [qvQty, setQvQty] = useState(1);
  const [qvImageIdx, setQvImageIdx] = useState(0);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [tasteMatchOnly, setTasteMatchOnly] = useState(false);
  const [tasteQuickFilter, setTasteQuickFilter] = useState<'all' | 'bold' | 'balanced' | 'floral' | 'caffeine_free'>('all');
  const [brewQuickFilter, setBrewQuickFilter] = useState<'all' | 'phin' | 'espresso' | 'pourover' | 'coldbrew' | 'instant'>('all');
  const [intentQuickFilter, setIntentQuickFilter] = useState<'all' | 'eat_clean' | 'under_200k' | 'low_acid' | 'gift'>('all');
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [extrasExpanded, setExtrasExpanded] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [tasteDna, setTasteDna] = useState(() => readTasteDna(user?.id));

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [toolsMenuOpen]);
  const sharedWishlistSlugs = useMemo(() => {
    const raw = searchParams.get('wishlist');
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [searchParams]);

  useEffect(() => {
    setTasteDna(readTasteDna(user?.id));
    const onDnaUpdate = () => setTasteDna(readTasteDna(user?.id));
    window.addEventListener('roar:taste-dna-updated', onDnaUpdate);
    return () => window.removeEventListener('roar:taste-dna-updated', onDnaUpdate);
  }, [user?.id]);

  useEffect(() => {
    setQvImageIdx(0);
  }, [quickViewProduct?.id, qvVariantIdx]);

  const displayedProducts = useMemo(() => {
    let list = products;
    if (sharedWishlistSlugs.length > 0) {
      const slugSet = new Set(sharedWishlistSlugs);
      list = list.filter((p) => slugSet.has(p.slug));
    }
    if (tasteMatchOnly && tasteDna) {
      list = list.filter((p) => isProductTasteMatch(p, tasteDna));
    }
    if (tasteQuickFilter !== 'all') {
      list = list.filter((p) => {
        const hay = `${p.name_vi} ${p.name_en} ${p.subtitle_vi} ${p.coffee_type} ${p.roast_profile_vi} ${p.tasting_notes_vi} ${p.tasting_notes_en} ${p.mascot_slug || ''} ${p.category}`.toLowerCase();
        if (tasteQuickFilter === 'bold') {
          return /robusta|culi|đậm|mạnh|dark|phin|tiger|lion|panther/.test(hay);
        }
        if (tasteQuickFilter === 'balanced') {
          return /blend|cân bằng|honey|mật ong|caramel|sữa|sô-cô-la|chocolate|cacao|wolf|fox|eagle/.test(hay);
        }
        if (tasteQuickFilter === 'floral') {
          return /arabica|cầu đất|hoa|trái cây|chua thanh|floral|citrus|specialty|owl|dragon|washed/.test(hay);
        }
        if (tasteQuickFilter === 'caffeine_free') {
          return p.category === 'nuts_snacks_cacao' || p.category === 'pepper' || /cacao|macca|điều|hạnh nhân|óc chó|trà|mật ong|tiêu/.test(hay);
        }
        return true;
      });
    }
    if (brewQuickFilter !== 'all') {
      list = list.filter((p) => {
        const methods = Array.isArray(p.brewing_methods) ? p.brewing_methods.join(' ') : '';
        const hay = `${methods} ${p.name_vi} ${p.name_en} ${p.subtitle_vi} ${p.category}`.toLowerCase();
        if (brewQuickFilter === 'phin') return /phin|truyền thống/.test(hay);
        if (brewQuickFilter === 'espresso') return /espresso|máy pha|moka|latte|cappuccino/.test(hay);
        if (brewQuickFilter === 'pourover') return p.category === 'drip_bag' || /pour|v60|drip|phin giấy|chemex|filter|kalita/.test(hay);
        if (brewQuickFilter === 'coldbrew') return /cold\s?brew|ủ lạnh/.test(hay);
        if (brewQuickFilter === 'instant') return p.category === 'instant' || /hòa tan|instant|3in1|4in1/.test(hay);
        return true;
      });
    }
    if (intentQuickFilter !== 'all') {
      list = list.filter((p) => {
        const hay = `${p.name_vi} ${p.name_en} ${p.subtitle_vi} ${p.coffee_type} ${p.tasting_notes_vi} ${p.category} ${p.sub_category || ''}`.toLowerCase();
        const lowestPrice = p.variants?.[0]?.priceVnd || p.price_vnd || 0;
        if (intentQuickFilter === 'eat_clean') {
          return (
            p.category === 'roasted' ||
            p.category === 'drip_bag' ||
            p.category === 'nuts_snacks_cacao' ||
            /rang mộc|nguyên chất|eat|cacao|macca|điều|hạnh nhân/.test(hay)
          );
        }
        if (intentQuickFilter === 'under_200k') {
          return lowestPrice > 0 && lowestPrice <= 200000;
        }
        if (intentQuickFilter === 'low_acid') {
          return /robusta|culi|honey|đậm|caramel|sô-cô-la|cân bằng|phin/.test(hay) && !/chua sáng|citric/.test(hay);
        }
        if (intentQuickFilter === 'gift') {
          return (
            p.category === 'gift_voucher' ||
            p.category === 'drip_bag' ||
            p.category === 'nuts_snacks_cacao' ||
            /quà|gift|reserve|signature|hộp|set|voucher/.test(hay)
          );
        }
        return true;
      });
    }
    return list;
  }, [products, sharedWishlistSlugs, tasteMatchOnly, tasteDna, tasteQuickFilter, brewQuickFilter, intentQuickFilter]);

  useEffect(() => {
    if (displayedProducts.length === 0) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    upsertJsonLd('roar-shop-itemlist-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: t('Danh mục Cà Phê Rang Mộc & Hạt Tây Nguyên ROAR COFFEE', 'ROAR COFFEE Pure-Roasted & Highland Catalog'),
      numberOfItems: Math.min(displayedProducts.length, 24),
      itemListElement: displayedProducts.slice(0, 24).map((p, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${origin}${localePath(`/product/${p.slug}`)}`,
        name: lang === 'vi' ? p.name_vi : p.name_en,
      })),
    });
    return () => {
      upsertJsonLd('roar-shop-itemlist-jsonld', null);
    };
  }, [displayedProducts, lang, localePath, t]);

  const handleToggleCompare = (product: Product) => {
    const res = toggleCompareItem(product);
    if (res.full) {
      showToast(t('Chỉ so sánh tối đa 3 sản phẩm cùng lúc', 'Compare up to 3 products at once'));
    } else if (res.added) {
      showToast(t('Đã thêm vào bảng so sánh cà phê', 'Added to coffee comparison'));
    }
  };

  const matchingCategoryBanners = useMemo(
    () =>
      parseCategoryBanners(settings?.cms_category_banners_json).filter(
        (b) => b.categoryKey === category && b.visible
      ),
    [settings?.cms_category_banners_json, category]
  );

  useEffect(() => {
    setCategory(urlCat || defaultCategory);
    setCatBannerIdx(0);
  }, [defaultCategory, urlCat]);

  useEffect(() => {
    if (matchingCategoryBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setCatBannerIdx((prev) => (prev + 1) % matchingCategoryBanners.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [matchingCategoryBanners.length]);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
    setSubGroupFilter(searchParams.get('sub_group') || 'all');
    setGcTypeFilter(searchParams.get('type') || 'all');
    setGcScreenFilter(searchParams.get('screen') || 'all');
    setGcProcFilter(searchParams.get('proc') || 'all');
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (category === 'nuts_snacks_cacao' && subGroupFilter !== 'all') {
      params.set('sub_group', subGroupFilter);
    }
    if (search.trim()) params.set('search', search.trim());
    if (mascotFilter && category !== 'nuts_snacks_cacao') params.set('mascot', mascotFilter);
    if (category === 'green_bean') {
      if (gcTypeFilter !== 'all') params.set('coffee_type', gcTypeFilter);
      if (gcScreenFilter !== 'all') params.set('screen', gcScreenFilter);
      if (gcProcFilter !== 'all') params.set('processing', gcProcFilter);
    }

    fetchProductsWithFallback(params)
      .then((list) => setProducts(list))
      .finally(() => setLoading(false));
  }, [category, subGroupFilter, search, mascotFilter, gcTypeFilter, gcScreenFilter, gcProcFilter]);

  const categoryTabsRef = useRef<HTMLDivElement | null>(null);
  const scrollCategoryTabs = (dir: 'left' | 'right') => {
    const el = categoryTabsRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -220 : 220, behavior: 'smooth' });
  };

  const activeExtraFilterCount =
    (mascotFilter && category !== 'green_bean' && category !== 'nuts_snacks_cacao' ? 1 : 0) +
    (tasteQuickFilter !== 'all' ? 1 : 0) +
    (brewQuickFilter !== 'all' ? 1 : 0) +
    (intentQuickFilter !== 'all' ? 1 : 0) +
    (tasteMatchOnly ? 1 : 0);

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-2 sm:py-3.5 flex flex-col gap-2 sm:gap-2.5">
      {/* Row 1: Ultra-compact Catalog Title + Primary Quick Tools + Utility Dropdown + Currency */}
      <ScrollReveal variant="header" className="order-1 border-b border-[#202020]/10 dark:border-white/10 pb-2">
        <div className="flex items-center justify-between gap-2 sm:gap-3 flex-nowrap">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-base sm:text-xl lg:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-tight truncate">
              {category === 'roasted'
                ? t('Cà Phê Rang Xay', 'Roasted Coffee')
                : category === 'roasted_beans'
                ? t('Cà Phê Hạt Rang (kg)', 'Roasted Beans (kg)')
                : category === 'drip_bag'
                ? t('Cà phê phin giấy', 'Drip Bag Coffee')
                : category === 'instant'
                ? t('Cà Phê Hòa Tan', 'Instant Coffee')
                : category === 'nuts_snacks_cacao'
                ? t('Hạt, Đồ ăn nhẹ & Cacao', 'Nuts, Snacks & Cacao')
                : category === 'pepper'
                ? t('Tiêu Tây Nguyên', 'Highland Pepper')
                : category === 'green_bean'
                ? t('Cà Phê Nhân Xanh (kg)', 'Green Coffee Beans')
                : category === 'gift_voucher'
                ? t('Quà Tặng & Voucher', 'Gifts & Vouchers')
                : t('Danh Mục Sản Phẩm', 'All Coffee Products')}
            </h1>
            {!loading && (
              <span className="hidden sm:inline font-mono text-xs text-[#202020]/50 dark:text-[#F1EFEA]/50 tabular-nums shrink-0">
                {displayedProducts.length} {t('sản phẩm', 'items')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to={localePath('/dat-nhanh')}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold rounded-md hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors whitespace-nowrap"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>{t('Đặt nhanh', 'Quick Order')}</span>
            </Link>

            <Link
              to={localePath('/combo-tiet-kiem')}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#00552B]/30 dark:border-[#C6A667]/40 bg-[#00552B]/8 dark:bg-[#C6A667]/12 text-[#003D25] dark:text-[#F3D79B] text-xs font-semibold rounded-md hover:bg-[#00552B] hover:text-white transition-colors whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t('Combo -15%', 'Combo -15%')}</span>
            </Link>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] text-xs font-semibold rounded-md hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ScanBarcode className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Quét mã', 'Scan')}</span>
            </button>

            {/* Compact Utilities Dropdown (houses PDF, 7-day plan, Taste DNA, Quiz, Flavor Wheel, 27-SKU Matrix) */}
            <div ref={toolsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setToolsMenuOpen((v) => !v)}
                aria-expanded={toolsMenuOpen}
                className={`inline-flex items-center gap-1 px-2.5 py-1 sm:py-1.5 border rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  toolsMenuOpen
                    ? 'border-[#00552B] bg-[#00552B] text-white'
                    : 'border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('Tiện ích', 'Tools')}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${toolsMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {toolsMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 rounded-lg border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#16221C] shadow-lg p-1.5 z-40 space-y-0.5 text-xs">
                  {(displayedProducts.length > 0 || products.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        const exportItems = displayedProducts.length > 0 ? displayedProducts : products;
                        if (exportItems.length === 0) {
                          showToast(
                            t(
                              'Không có sản phẩm nào trong danh mục hiện tại để xuất PDF.',
                              'No products in the current category to export.'
                            )
                          );
                          return;
                        }
                        try {
                          if (category === 'roasted_beans') {
                            printB2BQuoteSheet({
                              titleVi: 'Bảng Báo Giá Cà Phê Hạt Rang & Espresso (kg / quy cách)',
                              titleEn: 'Roasted Coffee Beans & Espresso Quotation',
                              subtitleVi: 'Áp dụng cho Quán Cà Phê, HORECA, Văn Phòng & Khách Sỉ ROAR COFFEE',
                              subtitleEn: 'Commercial wholesale schedule for Cafes, HORECA & Offices',
                              products: exportItems,
                              lang,
                              mode: 'roasted_beans',
                              formatPrice,
                              companySettings: settings,
                            });
                            return;
                          }
                          const catLabels: Record<string, { vi: string; en: string }> = {
                            roasted: { vi: 'CATALOGUE CÀ PHÊ RANG XAY', en: 'ROASTED COFFEE CATALOGUE' },
                            drip_bag: { vi: 'CATALOGUE PHIN GIẤY ĐẶC SẢN', en: 'DRIP BAG CATALOGUE' },
                            instant: { vi: 'CATALOGUE CÀ PHÊ HÒA TAN', en: 'INSTANT COFFEE CATALOGUE' },
                            nuts_snacks_cacao: {
                              vi: 'CATALOGUE HẠT, ĐỒ ĂN NHẸ & CACAO',
                              en: 'NUTS, SNACKS & CACAO CATALOGUE',
                            },
                            pepper: { vi: 'CATALOGUE TIÊU TÂY NGUYÊN', en: 'HIGHLAND PEPPER CATALOGUE' },
                            green_bean: { vi: 'CATALOGUE CÀ PHÊ NHÂN XANH', en: 'GREEN COFFEE CATALOGUE' },
                            gift_voucher: { vi: 'CATALOGUE QUÀ TẶNG & VOUCHER', en: 'GIFTS & VOUCHERS CATALOGUE' },
                          };
                          const label = catLabels[category];
                          printBrandCatalogue({
                            products: exportItems,
                            lang,
                            formatPrice,
                            companySettings: settings,
                            editionLabelVi: label?.vi,
                            editionLabelEn: label?.en,
                          });
                        } catch {
                          showToast(
                            t(
                              'Không thể mở khung xuất PDF lúc này. Vui lòng thử lại.',
                              'Could not open PDF preview right now. Please try again.'
                            )
                          );
                        }
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                      <span>
                        {category === 'roasted_beans'
                          ? t('In Báo Giá Kg (PDF)', 'Export Kg Quote (PDF)')
                          : t('Xuất Catalogue PDF', 'Export Catalogue PDF')}
                      </span>
                    </button>
                  )}

                  <Link
                    to={localePath('/dat-nhanh')}
                    onClick={() => setToolsMenuOpen(false)}
                    className="md:hidden w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5"
                  >
                    <Table2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{t('Đặt nhanh 1 trang', 'Quick Order Sheet')}</span>
                  </Link>

                  <Link
                    to={localePath('/combo-tiet-kiem')}
                    onClick={() => setToolsMenuOpen(false)}
                    className="lg:hidden w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{t('Tự Chọn Combo (-15%)', 'Mix & Match (-15%)')}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setToolsMenuOpen(false);
                      setScannerOpen(true);
                    }}
                    className="xl:hidden w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5 cursor-pointer"
                  >
                    <ScanBarcode className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{t('Quét mã bao bì', 'Scan Bag Barcode')}</span>
                  </button>

                  <Link
                    to={localePath('/dinh-duong-7-ngay')}
                    onClick={() => setToolsMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5"
                  >
                    <Utensils className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{t('Thực đơn dinh dưỡng 7 ngày', '7-Day Nutrition Plan')}</span>
                  </Link>

                  {category !== 'green_bean' && (
                    tasteDna ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTasteMatchOnly((v) => !v);
                          setToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-left text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                          <span>{t('Lọc hợp gu của tôi', 'Filter My Taste DNA')}</span>
                        </span>
                        {tasteMatchOnly && <Check className="w-3.5 h-3.5 text-[#00552B]" />}
                      </button>
                    ) : (
                      <Link
                        to={localePath('/account')}
                        onClick={() => setToolsMenuOpen(false)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                        <span>{t('Lưu gu thưởng thức (Taste DNA)', 'Save Your Taste DNA')}</span>
                      </Link>
                    )
                  )}

                  <Link
                    to={localePath('/coffee-lab?tab=quiz')}
                    onClick={() => setToolsMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{t('Trắc nghiệm tìm gu 30s', '30s Taste Quiz')}</span>
                  </Link>

                  <Link
                    to={localePath('/coffee-lab?tab=wheel')}
                    onClick={() => setToolsMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{t('Bánh xe hương vị (Flavor Wheel)', 'Flavor Wheel')}</span>
                  </Link>

                  <div className="my-1 border-t border-[#202020]/10 dark:border-white/10" />

                  <Link
                    to={localePath('/coffee/green-beans')}
                    onClick={() => setToolsMenuOpen(false)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-[#003D25] text-[#C6A667] font-semibold hover:bg-[#00552B] transition-colors"
                  >
                    <span>{t('Ma Trận Nhân Xanh (27 SKUs)', 'B2B Green Beans (27 SKUs)')}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </Link>
                </div>
              )}
            </div>

            <div className="flex items-center border border-[#202020]/15 dark:border-white/15 rounded-md overflow-hidden text-[10.5px] sm:text-xs font-mono shrink-0">
              <button
                type="button"
                onClick={() => setCurrency('VND')}
                className={`px-2 py-1 sm:px-2.5 sm:py-1.5 cursor-pointer ${currency === 'VND' ? 'bg-[#00552B] text-white' : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA]'}`}
              >
                VND
              </button>
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`px-2 py-1 sm:px-2.5 sm:py-1.5 cursor-pointer ${currency === 'USD' ? 'bg-[#00552B] text-white' : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA]'}`}
              >
                USD
              </button>
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* Row 2: Single-Row Category Tabs (with Left/Right Scroll Arrows) + Search + Collapsible Advanced Filter Toggle */}
      <div className="order-2 space-y-1.5">
        <QuickReorderRefillBar />
        <div className="flex flex-col lg:flex-row gap-1.5 sm:gap-2 items-stretch lg:items-center justify-between">
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 rounded-lg min-w-0 flex-1">
            <button
              type="button"
              onClick={() => scrollCategoryTabs('left')}
              aria-label={t('Cuộn danh mục sang trái', 'Scroll categories left')}
              className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div
              ref={categoryTabsRef}
              className="flex items-center flex-nowrap overflow-x-auto no-scrollbar gap-0.5 min-w-0 flex-1 scroll-smooth"
            >
              {[
                { id: 'all', vi: 'Tất cả', en: 'All', to: '/shop' },
                { id: 'roasted', vi: 'Rang Xay', en: 'Roasted', to: '/coffee/roasted' },
                { id: 'roasted_beans', vi: 'Hạt Rang (kg)', en: 'Beans (kg)', to: '/coffee/roasted-beans' },
                { id: 'drip_bag', vi: 'Phin giấy', en: 'Drip Bag', to: '/coffee/ca-phe-phin-giay' },
                { id: 'green_bean', vi: 'Nhân Xanh', en: 'Green Coffee', to: '/coffee/green-coffee' },
                { id: 'instant', vi: 'Hòa Tan', en: 'Instant', to: '/coffee/instant' },
                { id: 'nuts_snacks_cacao', vi: 'Hạt & Cacao', en: 'Nuts & Cacao', to: '/coffee/hat-do-an-nhe-cacao' },
                { id: 'pepper', vi: 'Tiêu', en: 'Pepper', to: '/coffee/pepper' },
                { id: 'gift_voucher', vi: 'Quà & Voucher', en: 'Gifts', to: '/coffee/gift-vouchers' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategory(tab.id);
                    setSubGroupFilter('all');
                    navigate(localePath(tab.to));
                  }}
                  className={`px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    category === tab.id
                      ? 'bg-[#00552B] text-white shadow-xs'
                      : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#F8F5EF] dark:hover:bg-white/5 hover:text-[#202020] dark:hover:text-white'
                  }`}
                >
                  {t(tab.vi, tab.en)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollCategoryTabs('right')}
              aria-label={t('Cuộn danh mục sang phải', 'Scroll categories right')}
              className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative flex-1 min-w-0 lg:flex-none lg:w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Tìm sản phẩm, SKU...', 'Search product, SKU...')}
                className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
              />
            </div>

            {category !== 'green_bean' && category !== 'pepper' && category !== 'gift_voucher' && category !== 'nuts_snacks_cacao' && (
              <button
                type="button"
                onClick={() => setFiltersExpanded((v) => !v)}
                aria-expanded={filtersExpanded}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filtersExpanded || activeExtraFilterCount > 0
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-white dark:bg-[#16221C] border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t('Lọc gu', 'Filter')}</span>
                {activeExtraFilterCount > 0 && (
                  <span className="font-mono text-[10px] px-1 rounded bg-white/20 tabular-nums">
                    {activeExtraFilterCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 4 Sub-group Filters for Hạt, Đồ ăn nhẹ & Cacao */}
        {category === 'nuts_snacks_cacao' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 py-0.5">
            {NUTS_SUB_GROUP_OPTIONS.map((grp) => {
              const active = subGroupFilter === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSubGroupFilter(grp.id)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-white dark:bg-[#16221C] text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                  }`}
                >
                  {t(grp.vi, grp.en)}
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible Smart Filter Panel (Cá tính + Gu vị + Pha + Nhu cầu) */}
        {(filtersExpanded || activeExtraFilterCount > 0) &&
          category !== 'green_bean' &&
          category !== 'pepper' &&
          category !== 'gift_voucher' &&
          category !== 'nuts_snacks_cacao' && (
            <div className="rounded-lg border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px]">
              <select
                value={mascotFilter}
                onChange={(e) => setMascotFilter(e.target.value)}
                aria-label={t('Lọc theo cá tính', 'Filter by personality')}
                className="bg-[#F8F5EF] dark:bg-[#0D1612] border border-[#202020]/12 dark:border-white/12 rounded-md px-2 py-1 text-[11px] text-[#202020] dark:text-[#F1EFEA] shrink-0"
              >
                <option value="">{t('Tất cả 8 Cá tính', 'All 8 Personalities')}</option>
                <option value="tiger">{t('Hổ (Vị đậm bản lĩnh)', 'Tiger (Bold)')}</option>
                <option value="lion">{t('Sư tử (Chuẩn Phin)', 'Lion (Phin)')}</option>
                <option value="fox">{t('Cáo (Espresso)', 'Fox (Espresso)')}</option>
                <option value="eagle">{t('Đại bàng (Espresso Gold)', 'Eagle (Espresso Gold)')}</option>
                <option value="wolf">{t('Sói (Rang xay Bền bỉ)', 'Wolf (Endurance)')}</option>
                <option value="owl">{t('Cú Mèo (Pour-Over & Cold Brew)', 'Owl (Filter & Cold Brew)')}</option>
                <option value="black-panther">{t('Báo đen (Signature Reserve)', 'Black Panther (Reserve)')}</option>
                <option value="dragon">{t('Rồng Thăng Long (Tuyển Chọn)', 'Imperial Dragon (Heritage)')}</option>
              </select>

              <span className="h-3.5 w-px bg-[#202020]/12 dark:bg-white/12 shrink-0" />

              <span className="text-[10px] font-semibold text-[#202020]/50 dark:text-[#F1EFEA]/50 shrink-0">
                {t('Gu:', 'Taste:')}
              </span>
              {(
                [
                  { id: 'bold', vi: 'Đậm đắng', en: 'Bold' },
                  { id: 'balanced', vi: 'Cân bằng', en: 'Balanced' },
                  { id: 'floral', vi: 'Thơm thanh', en: 'Floral' },
                  { id: 'caffeine_free', vi: 'Hạt & Cacao', en: 'Nuts & Cacao' },
                ] as const
              ).map((item) => {
                const active = tasteQuickFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTasteQuickFilter(active ? 'all' : item.id)}
                    className={`px-2 py-0.5 rounded border font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#F8F5EF]/60 dark:bg-white/5 text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
                    }`}
                  >
                    {t(item.vi, item.en)}
                  </button>
                );
              })}

              <span className="h-3.5 w-px bg-[#202020]/12 dark:bg-white/12 shrink-0" />

              <span className="text-[10px] font-semibold text-[#202020]/50 dark:text-[#F1EFEA]/50 shrink-0">
                {t('Pha:', 'Brew:')}
              </span>
              {(
                [
                  { id: 'phin', vi: 'Phin', en: 'Phin' },
                  { id: 'espresso', vi: 'Espresso', en: 'Espresso' },
                  { id: 'pourover', vi: 'Pour-Over / Giấy', en: 'Pour-Over' },
                  { id: 'coldbrew', vi: 'Cold Brew', en: 'Cold Brew' },
                  { id: 'instant', vi: 'Hòa tan', en: 'Instant' },
                ] as const
              ).map((item) => {
                const active = brewQuickFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setBrewQuickFilter(active ? 'all' : item.id)}
                    className={`px-2 py-0.5 rounded border font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#C6A667] text-[#111111] border-[#C6A667] font-semibold'
                        : 'bg-[#F8F5EF]/60 dark:bg-white/5 text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/12 dark:border-white/12 hover:border-[#C6A667]'
                    }`}
                  >
                    {t(item.vi, item.en)}
                  </button>
                );
              })}

              <span className="h-3.5 w-px bg-[#202020]/12 dark:bg-white/12 shrink-0" />

              {(
                [
                  { id: 'eat_clean', vi: 'Eat-Clean 2 Kcal', en: 'Eat-Clean 2 Kcal' },
                  { id: 'low_acid', vi: 'Ít chua', en: 'Low Acid' },
                  { id: 'under_200k', vi: 'Dưới 200K', en: 'Under 200K' },
                  { id: 'gift', vi: 'Biếu tặng', en: 'Gifting' },
                ] as const
              ).map((item) => {
                const active = intentQuickFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setIntentQuickFilter(active ? 'all' : item.id)}
                    className={`px-2 py-0.5 rounded border font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#003D25] text-[#F3D79B] border-[#C6A667] font-semibold'
                        : 'bg-[#F8F5EF]/60 dark:bg-white/5 text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
                    }`}
                  >
                    {t(item.vi, item.en)}
                  </button>
                );
              })}

              {activeExtraFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMascotFilter('');
                    setTasteQuickFilter('all');
                    setBrewQuickFilter('all');
                    setIntentQuickFilter('all');
                    setTasteMatchOnly(false);
                  }}
                  className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3 h-3" />
                  <span>{t('Xóa lọc', 'Reset')}</span>
                </button>
              )}
            </div>
          )}
      </div>

      {/* Active Won Mini-Game Voucher Strip (ONLY shown when user actually has a won voucher to apply) */}
      {(() => {
        const usableClaim = activeGameClaims.find((c) => c.promo_code);
        if (!usableClaim) return null;
        return (
          <div className="order-3 rounded-lg border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221C] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <Tag className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span className="truncate text-[#202020] dark:text-[#F1EFEA]">
                {t('Mã game của bạn:', 'Active reward:')}{' '}
                <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{usableClaim.promo_code}</strong>{' '}
                <span className="hidden sm:inline opacity-70">
                  ({lang === 'en' ? usableClaim.reward_label_en : usableClaim.reward_label_vi})
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingVoucherCode(usableClaim.promo_code);
                showToast(t(`Đã chọn mã ${usableClaim.promo_code} cho giỏ hàng!`, `Queued ${usableClaim.promo_code} for checkout!`));
              }}
              className={`px-2.5 py-0.5 rounded font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                pendingVoucherCode === usableClaim.promo_code
                  ? 'bg-[#00552B] text-white'
                  : 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white'
              }`}
            >
              {pendingVoucherCode === usableClaim.promo_code ? t('Đã gắn', 'Queued') : t('Gắn vào giỏ', 'Apply')}
            </button>
          </div>
        );
      })()}

      {/* Slim Single-Line Category Showcase Strip (compact ~54px height, no duplicated paragraph above it) */}
      {(() => {
        if (matchingCategoryBanners.length === 0) return null;
        const safeIdx = catBannerIdx % matchingCategoryBanners.length;
        const activeBanner = matchingCategoryBanners[safeIdx];
        const eyebrow = lang === 'en' ? activeBanner.eyebrowEn : activeBanner.eyebrowVi;
        const title = lang === 'en' ? activeBanner.titleEn : activeBanner.titleVi;
        const subtitle = lang === 'en' ? activeBanner.subtitleEn : activeBanner.subtitleVi;
        const ctaLabel = lang === 'en' ? activeBanner.ctaLabelEn : activeBanner.ctaLabelVi;

        return (
          <section className="order-3 relative rounded-lg overflow-hidden bg-[#0D1B14] border border-[#00552B]/25 dark:border-[#C6A667]/25 grid grid-cols-12 items-stretch min-h-[48px] sm:h-[56px]">
            <div className="col-span-9 sm:col-span-10 px-3 py-1.5 sm:px-4 flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0 flex items-center gap-2.5 truncate">
                {eyebrow && (
                  <span className="hidden md:inline text-[10px] font-semibold uppercase tracking-[0.12em] text-[#C6A667] shrink-0">
                    {eyebrow}
                  </span>
                )}
                {eyebrow && <span className="hidden md:inline text-white/25 shrink-0">·</span>}
                <p className="text-xs text-[#F1EFEA]/90 leading-snug truncate">
                  <strong className="font-semibold text-white mr-1.5">{title}</strong>
                  {subtitle && <span className="hidden sm:inline text-[#F1EFEA]/70">{subtitle}</span>}
                </p>
              </div>

              {ctaLabel && activeBanner.ctaPath && (
                <Link
                  to={localePath(activeBanner.ctaPath)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-[10.5px] sm:text-xs font-bold rounded transition-colors whitespace-nowrap"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>

            <div className="col-span-3 sm:col-span-2 relative bg-[#09120D] overflow-hidden">
              <MediaImage
                imageKey={activeBanner.imageUrl}
                alt={title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0D1B14] via-[#0D1B14]/35 to-transparent pointer-events-none" />
              {matchingCategoryBanners.length > 1 && (
                <div className="absolute bottom-1 right-1 z-10 flex items-center gap-0.5 bg-black/60 border border-white/20 rounded-full px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCatBannerIdx((prev) => (prev - 1 + matchingCategoryBanners.length) % matchingCategoryBanners.length)
                    }
                    aria-label={t('Banner trước', 'Previous banner')}
                    className="p-0.5 text-white hover:text-[#C6A667] cursor-pointer"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <span className="font-mono text-[9px] text-white/90 px-0.5 tabular-nums">
                    {safeIdx + 1}/{matchingCategoryBanners.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCatBannerIdx((prev) => (prev + 1) % matchingCategoryBanners.length)}
                    aria-label={t('Banner tiếp', 'Next banner')}
                    className="p-0.5 text-white hover:text-[#C6A667] cursor-pointer"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {/* Collapsible Promo, Discovery & Catalog Guide Bar (collapsed by default to keep Shop ultra-compact & fast) */}
      <div className="order-5 pt-2">
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] overflow-hidden">
          <button
            type="button"
            onClick={() => setExtrasExpanded((v) => !v)}
            aria-expanded={extrasExpanded}
            className="w-full px-3.5 py-2.5 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                {t(
                  'Khám phá thêm: Sảnh Game · Gợi ý Barista · Hướng dẫn chọn gu & Đã xem',
                  'Explore More: Arcade · Smart Barista · Buying Guide & Recently Viewed'
                )}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 whitespace-nowrap">
              <span>{extrasExpanded ? t('Thu gọn', 'Collapse') : t('Mở rộng', 'Expand')}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${extrasExpanded ? 'rotate-180' : ''}`} />
            </span>
          </button>

          {extrasExpanded && (
            <div className="border-t border-[#202020]/10 dark:border-white/10 p-3 sm:p-4 space-y-3 bg-[#F8F5EF]/45 dark:bg-[#0E1512]/50">
              <RoarCubePromoSection compact />

              {products.length > 0 && category !== 'green_bean' && (
                <SmartBaristaStrip
                  products={products}
                  onQuickCategory={(cat) => {
                    setCategory(cat);
                    setMascotFilter('');
                  }}
                />
              )}

              {(category === 'roasted' || category === 'roasted_beans') && (
                <RoastedCatalogGuideSection />
              )}

              <RecentlyViewedStrip />
            </div>
          )}
        </div>
      </div>

      {/* Inline Green Coffee Technical Sub-Filters (always right above products on Mobile & Desktop) */}
      {category === 'green_bean' && (
        <div className="order-3">
          <div className="grid grid-cols-3 gap-1.5 md:hidden">
            <select
              value={gcTypeFilter}
              onChange={(e) => setGcTypeFilter(e.target.value)}
              aria-label={t('Dòng hạt', 'Bean Type')}
              className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg px-2 py-1.5 text-[11px] font-medium text-[#202020] dark:text-[#F1EFEA]"
            >
              <option value="all">{t('Hạt: Tất cả', 'Type: All')}</option>
              <option value="Robusta">Robusta</option>
              <option value="Arabica">Arabica</option>
              <option value="Culi">Culi</option>
            </select>

            <select
              value={gcScreenFilter}
              onChange={(e) => setGcScreenFilter(e.target.value)}
              aria-label={t('Cỡ sàng', 'Screen Size')}
              className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg px-2 py-1.5 text-[11px] font-medium text-[#202020] dark:text-[#F1EFEA]"
            >
              <option value="all">{t('Sàng: Tất cả', 'Screen: All')}</option>
              <option value="S14">S14</option>
              <option value="S16">S16</option>
              <option value="S18">S18</option>
            </select>

            <select
              value={gcProcFilter}
              onChange={(e) => setGcProcFilter(e.target.value)}
              aria-label={t('Chế biến', 'Processing')}
              className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg px-2 py-1.5 text-[11px] font-medium text-[#202020] dark:text-[#F1EFEA]"
            >
              <option value="all">{t('Chế biến: Tất cả', 'Proc: All')}</option>
              <option value="NAT">Natural (NAT)</option>
              <option value="HON">Honey (HON)</option>
              <option value="CBU">Washed (CBU)</option>
            </select>
          </div>

          <div className="hidden md:flex bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 px-3 py-2 items-center justify-between gap-3 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-3 text-[11px] shrink-0">
              <div className="flex items-center gap-1 shrink-0">
                <span className="font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 mr-0.5">{t('Hạt:', 'Type:')}</span>
                {[
                  { id: 'all', label: t('Tất cả', 'All') },
                  { id: 'Robusta', label: 'Robusta' },
                  { id: 'Arabica', label: 'Arabica' },
                  { id: 'Culi', label: 'Culi' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGcTypeFilter(opt.id)}
                    className={`px-2 py-1 rounded border cursor-pointer transition-colors whitespace-nowrap ${
                      gcTypeFilter === opt.id
                        ? 'bg-[#00552B] text-white border-[#00552B] font-semibold'
                        : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 mr-0.5">{t('Sàng:', 'Screen:')}</span>
                {['all', 'S14', 'S16', 'S18'].map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setGcScreenFilter(sc)}
                    className={`px-2 py-1 rounded border cursor-pointer transition-colors whitespace-nowrap ${
                      gcScreenFilter === sc
                        ? 'bg-[#00552B] text-white border-[#00552B] font-semibold'
                        : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                    }`}
                  >
                    {sc === 'all' ? t('Tất cả', 'All') : sc}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 mr-0.5">{t('Sơ chế:', 'Proc:')}</span>
                {[
                  { id: 'all', label: t('Tất cả', 'All') },
                  { id: 'NAT', label: 'Natural' },
                  { id: 'HON', label: 'Honey' },
                  { id: 'CBU', label: 'Washed' },
                ].map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setGcProcFilter(pr.id)}
                    className={`px-2 py-1 rounded border cursor-pointer transition-colors whitespace-nowrap ${
                      gcProcFilter === pr.id
                        ? 'bg-[#00552B] text-white border-[#00552B] font-semibold'
                        : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <Link
              to={localePath('/coffee/green-beans')}
              className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
            >
              {t('Chuyển sang Bảng Ma trận 27 SKU →', 'Switch to 27-SKU Matrix View →')}
            </Link>
          </div>
        </div>
      )}

      {/* Product Grid — Immediately visible above the fold on BOTH Mobile & Desktop */}
      <div className="order-4">
      {(() => {
        const isAllGrid = category === 'all';
        const gridClass = isAllGrid
          ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4'
          : 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5';

        if (loading) {
          return (
            <div className={gridClass}>
              {(isAllGrid ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [1, 2, 3, 4, 5, 6, 7, 8]).map((n) => (
                <div key={n} className="h-64 sm:h-80 rounded-xl bg-white/70 dark:bg-[#16221C]/70 animate-pulse border border-[#202020]/5 dark:border-white/10" />
              ))}
            </div>
          );
        }

        if (displayedProducts.length === 0) {
          return (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-12 text-center space-y-3">
              <p className="text-base font-medium text-[#202020] dark:text-[#F1EFEA]">
                {t('Không tìm thấy sản phẩm phù hợp với bộ lọc.', 'No products matched your current filter.')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearch('');
                  setMascotFilter('');
                  setTasteMatchOnly(false);
                  setGcTypeFilter('all');
                  setGcScreenFilter('all');
                  setGcProcFilter('all');
                }}
                className="px-4 py-2 bg-[#00552B] text-white text-xs font-medium rounded cursor-pointer"
              >
                {t('Xóa bộ lọc', 'Reset Filters')}
              </button>
            </div>
          );
        }

        return (
          <div className={gridClass}>
            {displayedProducts.map((p, idx) => {
              const wished = wishlist.includes(p.slug);
              const tasteMatched = isProductTasteMatch(p, tasteDna);
              const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
              const isDripBag = p.category === 'drip_bag' && hasVariants;
              const selectedVarIdx = hasVariants ? Math.min(variantByProduct[p.id] ?? 0, p.variants.length - 1) : 0;
              const selectedDripIdx = isDripBag ? selectedVarIdx : 0;
              const activeVar = hasVariants ? p.variants[selectedVarIdx] : null;
              const activeDripVar = isDripBag ? activeVar : null;
              const cardImageKey = activeVar?.imageKey || p.image_key;
              const cardSku = activeVar?.sku || p.sku;
              const showSensoryMini =
                !isAllGrid &&
                p.category !== 'green_bean' &&
                p.category !== 'pepper' &&
                p.category !== 'instant' &&
                p.category !== 'nuts_snacks_cacao' &&
                !isGiftOrVoucherOrMerchProduct(p);
              const miniSensory = showSensoryMini ? deriveMiniSensory(p) : null;
              const shellTransparencyNote =
                p.category === 'nuts_snacks_cacao'
                  ? (lang === 'en'
                      ? activeVar?.shellNoteEn || p.roast_profile_en
                      : activeVar?.shellNoteVi || p.roast_profile_vi)
                  : '';
              const inlineBannerEvery = isAllGrid ? 15 : 8;
              const showInlineBannerAfter =
                displayedProducts.length > inlineBannerEvery &&
                (idx + 1) % inlineBannerEvery === 0 &&
                idx < displayedProducts.length - 1;
              const inlineBannerSlot = Math.floor((idx + 1) / inlineBannerEvery) - 1;
              const cmsInlineBanner = showInlineBannerAfter
                ? matchingCategoryBanners[inlineBannerSlot + 1]
                : undefined;
              const editorialBanner = showInlineBannerAfter
                ? getInlineCategoryBanner(category, inlineBannerSlot)
                : null;

              return (
                <React.Fragment key={p.id}>
                <ScrollReveal
                  variant="card"
                  staggerIndex={idx}
                  columns={isAllGrid ? 5 : 4}
                  className={`h-full ${idx >= 8 ? 'roar-cv-auto' : ''}`}
                >
                <div
                  onMouseEnter={() => prefetchRoute(`/product/${p.slug}`)}
                  className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/8 dark:border-white/10 overflow-hidden flex flex-col group hover:-translate-y-0.5 hover:shadow-lg hover:border-[#00552B]/25 dark:hover:border-[#C6A667]/30 transition-all duration-200"
                >
                  <div className="flex-1 flex flex-col">
                    <div className="relative aspect-[1/1] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden">
                      <Link to={localePath(`/product/${p.slug}`)} className="block w-full h-full">
                        <MediaImage
                          imageKey={cardImageKey}
                          alt={lang === 'vi' ? p.name_vi : p.name_en}
                          brandMark="bottom-left"
                          priority={idx < 4}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </Link>
                      <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 flex items-center gap-1 sm:gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setQuickViewProduct(p);
                            setQvVariantIdx(selectedDripIdx);
                            setQvQty(1);
                          }}
                          aria-label={t('Xem nhanh', 'Quick View')}
                          title={t('Xem nhanh & chọn quy cách', 'Quick View')}
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 dark:bg-[#16221C]/90 flex items-center justify-center text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer shadow-sm"
                        >
                          <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleCompare(p)}
                          aria-label={t('So sánh sản phẩm', 'Compare product')}
                          title={t('So sánh (tối đa 3)', 'Compare (up to 3)')}
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center cursor-pointer shadow-sm transition-colors ${
                            isCompared(p.slug)
                              ? 'bg-[#00552B] text-white'
                              : 'bg-white/90 dark:bg-[#16221C]/90 text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667]'
                          }`}
                        >
                          <Scale className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(p.slug)}
                        aria-label={t('Yêu thích', 'Toggle wishlist')}
                        className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 dark:bg-[#16221C]/90 flex items-center justify-center text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer shadow-sm"
                      >
                        <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${wished ? 'fill-[#00552B] dark:fill-[#C6A667] text-[#00552B] dark:text-[#C6A667]' : ''}`} />
                      </button>
                    </div>

                    <div className={isAllGrid ? 'p-2 sm:p-3 space-y-0.5 sm:space-y-1 flex-1' : 'p-2 sm:p-4 space-y-0.5 sm:space-y-1 flex-1'}>
                      <div className={`flex flex-wrap items-center gap-1 text-[#202020]/60 dark:text-[#F1EFEA]/60 font-mono ${isAllGrid ? 'text-[9.5px] sm:text-[10px]' : 'text-[9.5px] sm:text-[11px]'}`}>
                        <span className="text-[#00552B] dark:text-[#C6A667] font-semibold truncate">
                          {p.category === 'roasted_beans' && p.pricing_tiers && p.pricing_tiers.length > 0 && p.sub_category ? p.sub_category : cardSku}
                        </span>
                        <span className="hidden sm:inline">·</span>
                        <span className="hidden sm:inline truncate">{localizeCoffeeType(p.coffee_type, lang)}</span>
                        {tasteMatched && (
                          <span className="ml-auto text-[9.5px] sm:text-[10px] font-sans font-bold text-[#00552B] dark:text-[#C6A667]">
                            ★ {t('Chuẩn gu', 'Match')}
                          </span>
                        )}
                        {!isAllGrid && p.status === 'configurable_on_request' && (
                          <span className="hidden sm:inline">· {t('Cấu hình theo đơn', 'Configurable')}</span>
                        )}
                      </div>
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className={`block font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] leading-snug ${
                          isAllGrid ? 'text-[12.5px] sm:text-sm line-clamp-2' : 'text-[12.5px] sm:text-[15px] line-clamp-2'
                        }`}
                      >
                        {lang === 'vi' ? p.name_vi : p.name_en}
                      </Link>
                      {(() => {
                        const cats = resolveProductCategories(p);
                        if (cats.length < 2) return null;
                        return (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {cats.map((ck) => (
                              <span
                                key={ck}
                                className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] text-[9.5px] font-semibold tracking-tight"
                              >
                                {getProductCategoryLabel(ck, lang, true)}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                      <p className={`text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-1 sm:line-clamp-2 leading-snug ${isAllGrid ? 'text-[10.5px] sm:text-[11px]' : 'text-[10.5px] sm:text-xs'}`}>
                        {isDripBag
                          ? (lang === 'vi' ? p.description_vi : p.description_en)
                          : (lang === 'vi' ? p.subtitle_vi : p.subtitle_en)}
                      </p>
                      {!isDripBag && p.barcode && (
                        <p className="hidden sm:block text-[10px] font-mono text-[#202020]/45 dark:text-[#F1EFEA]/45 truncate">
                          EAN-13: {p.barcode}
                        </p>
                      )}
                      {shellTransparencyNote && (
                        <p className="hidden sm:block text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] truncate">
                          {shellTransparencyNote}
                          {typeof activeVar?.stock === 'number' && (
                            <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55 font-mono font-normal">
                              {' · '}
                              {t(`Sẵn ${activeVar.stock}`, `${activeVar.stock} in stock`)}
                            </span>
                          )}
                        </p>
                      )}
                      {miniSensory && (
                        <div className="hidden sm:grid pt-1 grid-cols-3 gap-2">
                          {[
                            { label: t('Đậm', 'Body'), val: miniSensory.body },
                            { label: t('Hương', 'Aroma'), val: miniSensory.aroma },
                            { label: t('Ngọt', 'Sweet'), val: miniSensory.sweet },
                          ].map((bar) => (
                            <div key={bar.label} className="space-y-0.5">
                              <div className="flex items-center justify-between text-[9px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                                <span>{bar.label}</span>
                                <span className="tabular-nums">{Math.round(bar.val / 10)}</span>
                              </div>
                              <div className="h-1 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667]"
                                  style={{ width: `${bar.val}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {p.category === 'roasted_beans' && p.pricing_tiers && p.pricing_tiers.length > 0 ? (
                    (() => {
                      const selectedKg = Math.max(1, kgByProduct[p.id] ?? 1);
                      const activeTier = resolveVolumeTier(p.pricing_tiers, selectedKg);
                      const range = getTierPriceRange(p.pricing_tiers);
                      const unitVnd = activeTier ? activeTier.priceVnd : p.price_vnd;
                      const unitUsd = activeTier ? activeTier.priceUsd : p.price_usd;
                      return (
                        <div className={`${isAllGrid ? 'px-2 sm:px-3 pb-2.5 sm:pb-3 pt-1.5 sm:pt-2 space-y-1.5' : 'px-2 sm:px-4 pb-2.5 sm:pb-3.5 pt-1.5 sm:pt-2.5 space-y-1.5 sm:space-y-2'} border-t border-[#202020]/8 dark:border-white/10`}>
                          <div className="flex items-baseline justify-between gap-1">
                            <div className="min-w-0">
                              <span className={`${isAllGrid ? 'text-[13px] sm:text-sm' : 'text-[13px] sm:text-base'} font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums`}>
                                {formatPrice(unitVnd, unitUsd)}
                                <span className="text-[10px] sm:text-[11px] font-normal opacity-75">/kg</span>
                              </span>
                              {!isAllGrid && range && (
                                <span className="hidden sm:block text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                                  {t(
                                    `5 mức giá: ${formatPrice(range.minVnd, range.minUsd)} – ${formatPrice(range.maxVnd, range.maxUsd)}/kg`,
                                    `5 tiers: ${formatPrice(range.minVnd, range.minUsd)} – ${formatPrice(range.maxVnd, range.maxUsd)}/kg`
                                  )}
                                </span>
                              )}
                            </div>
                            {activeTier && (
                              <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] font-semibold shrink-0">
                                {lang === 'vi' ? activeTier.labelVi : activeTier.labelEn}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 sm:gap-1.5">
                            <div className="flex items-center border border-[#202020]/15 dark:border-white/15 rounded bg-[#F8F5EF] dark:bg-[#0E1512] shrink-0">
                              <input
                                type="number"
                                min={1}
                                max={50000}
                                value={selectedKg}
                                onChange={(e) =>
                                  setKgByProduct((prev) => ({
                                    ...prev,
                                    [p.id]: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                                  }))
                                }
                                aria-label={t('Số lượng (kg)', 'Quantity (kg)')}
                                className={`${isAllGrid ? 'w-9 sm:w-11 px-1 py-1 text-[11px]' : 'w-9 sm:w-16 px-1 sm:px-2 py-1 sm:py-1.5 text-[11px] sm:text-xs'} font-semibold text-center bg-transparent focus:outline-none tabular-nums`}
                              />
                              <span className="pr-1 sm:pr-1.5 text-[9.5px] sm:text-[10px] font-mono opacity-60">kg</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart({
                                  productId: p.id,
                                  slug: p.slug,
                                  sku: p.sku,
                                  nameVi: p.name_vi,
                                  nameEn: p.name_en,
                                  variantLabel: activeTier ? `${selectedKg} kg · ${activeTier.labelVi}` : `${selectedKg} kg`,
                                  unitPriceVnd: unitVnd,
                                  unitPriceUsd: unitUsd,
                                  quantity: selectedKg,
                                  imageKey: p.image_key,
                                  unit: 'kg',
                                  pricingTiers: p.pricing_tiers,
                                });
                                showToast(
                                  t(
                                    `Đã thêm ${selectedKg} kg (${formatPrice(unitVnd * selectedKg, unitUsd * selectedKg)}) vào giỏ`,
                                    `Added ${selectedKg} kg to cart`
                                  )
                                );
                              }}
                              className={`flex-1 min-w-0 truncate bg-[#00552B] text-white font-semibold rounded hover:bg-[#003D25] cursor-pointer text-center ${
                                isAllGrid ? 'px-1.5 sm:px-2 py-1.5 text-[11px]' : 'px-1.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs'
                              }`}
                            >
                              {isAllGrid ? (
                                t('Thêm', 'Add')
                              ) : (
                                <>
                                  <span className="sm:hidden">{t('Thêm', 'Add')}</span>
                                  <span className="hidden sm:inline">
                                    {t(
                                      `Thêm · ${formatPrice(unitVnd * selectedKg, unitUsd * selectedKg)}`,
                                      `Add · ${formatPrice(unitVnd * selectedKg, unitUsd * selectedKg)}`
                                    )}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>

                          <Link
                            to={localePath(`/product/${p.slug}`)}
                            className="block text-center text-[10px] sm:text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] hover:underline truncate"
                          >
                            <span className="sm:hidden">{t('Bảng giá 5 mức →', '5-tier pricing →')}</span>
                            <span className="hidden sm:inline">
                              {isAllGrid ? t('Bảng giá 5 mức →', '5-tier pricing →') : t('Xem bảng giá 5 mức chi tiết →', 'View full 5-tier price table →')}
                            </span>
                          </Link>
                        </div>
                      );
                    })()
                  ) : p.category === 'green_bean' ? (
                    (() => {
                      const selectedKg = Math.max(1, kgByProduct[p.id] ?? 1);
                      const unitVnd = p.price_vnd;
                      const unitUsd = p.price_usd;
                      return (
                        <div className={`${isAllGrid ? 'px-2 sm:px-3 pb-2.5 sm:pb-3 pt-1.5 sm:pt-2 space-y-1.5' : 'px-2 sm:px-4 pb-2.5 sm:pb-3.5 pt-1.5 sm:pt-2.5 space-y-1.5 sm:space-y-2'} border-t border-[#202020]/8 dark:border-white/10`}>
                          <div className="flex items-baseline justify-between gap-1">
                            <div className="min-w-0">
                              <span className={`${isAllGrid ? 'text-[13px] sm:text-sm' : 'text-[13px] sm:text-base'} font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums`}>
                                {formatPrice(unitVnd, unitUsd)}
                                <span className="text-[10px] sm:text-[11px] font-normal opacity-75">/kg</span>
                              </span>
                              {!isAllGrid && (
                                <span className="hidden sm:block text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                                  {t(
                                    'Quy cách: Mẫu 1kg · Bao 30 / 60 / 69 / 1.000kg',
                                    'Pack: Sample 1kg · Bags 30 / 60 / 69 / 1,000kg'
                                  )}
                                </span>
                              )}
                            </div>
                            <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] font-semibold shrink-0">
                              {p.screen_size} · {p.processing_method}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 sm:gap-1.5">
                            <div className="flex items-center border border-[#202020]/15 dark:border-white/15 rounded bg-[#F8F5EF] dark:bg-[#0E1512] shrink-0">
                              <input
                                type="number"
                                min={1}
                                max={50000}
                                value={selectedKg}
                                onChange={(e) =>
                                  setKgByProduct((prev) => ({
                                    ...prev,
                                    [p.id]: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                                  }))
                                }
                                aria-label={t('Số lượng (kg)', 'Quantity (kg)')}
                                className={`${isAllGrid ? 'w-9 sm:w-11 px-1 py-1 text-[11px]' : 'w-9 sm:w-16 px-1 sm:px-2 py-1 sm:py-1.5 text-[11px] sm:text-xs'} font-semibold text-center bg-transparent focus:outline-none tabular-nums`}
                              />
                              <span className="pr-1 sm:pr-1.5 text-[9.5px] sm:text-[10px] font-mono opacity-60">kg</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart({
                                  productId: p.id,
                                  slug: p.slug,
                                  sku: p.sku,
                                  nameVi: p.name_vi,
                                  nameEn: p.name_en,
                                  variantLabel: `${selectedKg} kg · ${p.screen_size} ${p.processing_method}`,
                                  unitPriceVnd: unitVnd,
                                  unitPriceUsd: unitUsd,
                                  quantity: selectedKg,
                                  imageKey: p.image_key,
                                  unit: 'kg',
                                });
                                showToast(
                                  t(
                                    `Đã thêm ${selectedKg} kg (${formatPrice(unitVnd * selectedKg, unitUsd * selectedKg)}) vào giỏ`,
                                    `Added ${selectedKg} kg to cart`
                                  )
                                );
                              }}
                              className={`flex-1 min-w-0 truncate bg-[#00552B] text-white font-semibold rounded hover:bg-[#003D25] cursor-pointer text-center ${
                                isAllGrid ? 'px-1.5 sm:px-2 py-1.5 text-[11px]' : 'px-1.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs'
                              }`}
                            >
                              {isAllGrid ? (
                                t('Thêm', 'Add')
                              ) : (
                                <>
                                  <span className="sm:hidden">{t('Thêm', 'Add')}</span>
                                  <span className="hidden sm:inline">
                                    {t(
                                      `Thêm · ${formatPrice(unitVnd * selectedKg, unitUsd * selectedKg)}`,
                                      `Add · ${formatPrice(unitVnd * selectedKg, unitUsd * selectedKg)}`
                                    )}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>

                          <Link
                            to={localePath(`/product/${p.slug}`)}
                            className="block text-center text-[10px] sm:text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] hover:underline truncate"
                          >
                            <span className="sm:hidden">{t('Thông số & Báo giá →', 'Specs & Quote →')}</span>
                            <span className="hidden sm:inline">
                              {isAllGrid ? t('Thông số & Báo giá →', 'Specs & Quote →') : t('Xem thông số & Yêu cầu mẫu / báo giá →', 'View specs & Request sample / quote →')}
                            </span>
                          </Link>
                        </div>
                      );
                    })()
                  ) : p.sub_category === 'Gift Voucher' || p.slug.startsWith('gift-voucher-') ? (
                    <div className={`${isAllGrid ? 'px-2 sm:px-3 pb-2.5 sm:pb-3 pt-1.5 sm:pt-2 space-y-1.5' : 'px-2 sm:px-4 pb-2.5 sm:pb-3.5 pt-1.5 sm:pt-2.5 space-y-1.5 sm:space-y-2'} border-t border-[#202020]/8 dark:border-white/10`}>
                      <div className="flex items-baseline justify-between gap-1.5">
                        <span className={`${isAllGrid ? 'text-[13px] sm:text-sm' : 'text-[13px] sm:text-base'} font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums`}>
                          {formatPrice(p.price_vnd, p.price_usd)}
                        </span>
                        {!isAllGrid && (
                          <span className="hidden sm:inline text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                            {t('SMS / Zalo · Email', 'SMS / Zalo · Email')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setGiftModalMode('gift');
                            setGiftModalProduct(p);
                          }}
                          className={`flex-1 inline-flex items-center justify-center gap-1 sm:gap-1.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded cursor-pointer whitespace-nowrap ${
                            isAllGrid ? 'px-1.5 sm:px-2 py-1.5 text-[11px]' : 'px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs'
                          }`}
                        >
                          <Gift className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          <span className="sm:hidden">{t('Tặng', 'Gift')}</span>
                          <span className="hidden sm:inline">{isAllGrid ? t('Tặng', 'Gift') : t('Tặng ngay', 'Send Gift')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const firstVar = p.variants[0];
                            addToCart({
                              productId: p.id,
                              slug: p.slug,
                              sku: p.sku,
                              nameVi: p.name_vi,
                              nameEn: p.name_en,
                              variantLabel: firstVar ? firstVar.label : 'Standard',
                              unitPriceVnd: firstVar ? firstVar.priceVnd : p.price_vnd,
                              unitPriceUsd: firstVar ? firstVar.priceUsd : p.price_usd,
                              quantity: 1,
                              imageKey: p.image_key,
                            });
                            showToast(t('Đã thêm vào giỏ hàng', 'Added to cart'));
                          }}
                          className={`border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] font-semibold rounded hover:bg-[#00552B]/8 cursor-pointer shrink-0 whitespace-nowrap ${
                            isAllGrid ? 'px-1.5 sm:px-2 py-1.5 text-[11px]' : 'px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs'
                          }`}
                        >
                          {t('+ Giỏ', '+ Cart')}
                        </button>
                      </div>
                    </div>
                  ) : isDripBag && activeDripVar ? (
                    (() => {
                      const minVar = p.variants.reduce((min, v) => (v.priceVnd < min.priceVnd ? v : min), p.variants[0]);
                      return (
                        <div className={`${isAllGrid ? 'px-2 sm:px-3 pb-2.5 sm:pb-3 pt-1.5 sm:pt-2 space-y-1.5' : 'px-2 sm:px-4 pb-2.5 sm:pb-3.5 pt-1.5 sm:pt-2.5 space-y-1.5 sm:space-y-2'} border-t border-[#202020]/8 dark:border-white/10`}>
                          <div className="flex items-baseline justify-between gap-1.5">
                            <div className="min-w-0">
                              <span className="hidden sm:block text-[11px] font-medium text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                                {t(`Từ ${formatPrice(minVar.priceVnd, minVar.priceUsd)}`, `From ${formatPrice(minVar.priceVnd, minVar.priceUsd)}`)}
                              </span>
                              <span className={`${isAllGrid ? 'text-[13px] sm:text-sm' : 'text-[13px] sm:text-base'} font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums block`}>
                                {formatPrice(activeDripVar.priceVnd, activeDripVar.priceUsd)}
                              </span>
                            </div>
                            <span className="hidden sm:inline text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55 shrink-0">
                              {activeDripVar.sku || p.sku}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-1 sm:gap-1.5" role="radiogroup" aria-label={t('Chọn quy cách', 'Select pack size')}>
                            {p.variants.map((v, vIdx) => {
                              const isSelected = vIdx === selectedDripIdx;
                              const labelText = lang === 'en' && v.labelEn ? v.labelEn : localizeVariantLabel(v.label, lang);
                              return (
                                <button
                                  key={v.sku || v.label}
                                  type="button"
                                  role="radio"
                                  aria-checked={isSelected}
                                  onClick={() => setVariantByProduct((prev) => ({ ...prev, [p.id]: vIdx }))}
                                  className={`w-full sm:min-h-[38px] px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-md sm:rounded-lg border text-left flex items-center justify-between gap-1 sm:gap-2 transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#00552B]/30 text-[#003D25] dark:text-[#C6A667] font-semibold'
                                      : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/45'
                                  }`}
                                >
                                  <span className="text-[10px] sm:text-xs leading-tight truncate">
                                    {labelText}
                                  </span>
                                  <span className="hidden sm:inline text-[11px] font-mono tabular-nums shrink-0 opacity-90">
                                    {formatPrice(v.priceVnd, v.priceUsd)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              addToCart({
                                productId: p.id,
                                slug: p.slug,
                                sku: activeDripVar.sku || p.sku,
                                nameVi: p.name_vi,
                                nameEn: p.name_en,
                                variantLabel: activeDripVar.label,
                                unitPriceVnd: activeDripVar.priceVnd,
                                unitPriceUsd: activeDripVar.priceUsd,
                                quantity: 1,
                                imageKey: activeDripVar.imageKey || p.image_key,
                              });
                              showToast(
                                t(
                                  `Đã thêm ${p.name_vi} (${activeDripVar.label}) vào giỏ`,
                                  `Added ${p.name_en} (${activeDripVar.labelEn || localizeVariantLabel(activeDripVar.label, 'en')}) to cart`
                                )
                              );
                            }}
                            className={`w-full sm:min-h-[40px] bg-[#00552B] text-white font-semibold rounded-lg hover:bg-[#003D25] transition-colors cursor-pointer truncate ${
                              isAllGrid ? 'px-2 py-1.5 sm:py-2 text-[11px]' : 'px-2 sm:px-3.5 py-1.5 sm:py-2.5 text-[11px] sm:text-xs'
                            }`}
                          >
                            <span className="sm:hidden">{t('Thêm vào giỏ', 'Add')}</span>
                            <span className="hidden sm:inline">{t('Thêm vào giỏ', 'Add to Cart')} · {formatPrice(activeDripVar.priceVnd, activeDripVar.priceUsd)}</span>
                          </button>
                        </div>
                      );
                    })()
                  ) : (
                    <div className={`${isAllGrid ? 'px-2 sm:px-3 pb-2.5 sm:pb-3 pt-1.5 sm:pt-2 space-y-1.5' : 'px-2 sm:px-4 pb-2.5 sm:pb-3.5 pt-1.5 sm:pt-2.5 space-y-1.5 sm:space-y-2'} border-t border-[#202020]/8 dark:border-white/10`}>
                      {p.variants && p.variants.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={t('Chọn quy cách nhanh', 'Quick select size')}>
                          {p.variants.slice(0, 4).map((v, vIdx) => {
                            const isSelected = vIdx === selectedVarIdx;
                            const shortLabel = lang === 'en' && v.labelEn ? v.labelEn : localizeVariantLabel(v.label, lang);
                            return (
                              <button
                                key={v.sku || `${p.id}-v-${vIdx}`}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() => setVariantByProduct((prev) => ({ ...prev, [p.id]: vIdx }))}
                                className={`px-1.5 sm:px-2 py-0.5 rounded-md border text-[9.5px] sm:text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                  isSelected
                                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#003D25] dark:text-[#F3D79B]'
                                    : 'border-[#202020]/12 dark:border-white/12 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:border-[#00552B]/40'
                                }`}
                              >
                                {shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                        <div className="min-w-0">
                          <span className={`${isAllGrid ? 'text-[13px] sm:text-sm' : 'text-[13px] sm:text-base'} font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums block truncate`}>
                            {formatPrice(activeVar ? activeVar.priceVnd : p.price_vnd, activeVar ? activeVar.priceUsd : p.price_usd)}
                          </span>
                          {!isAllGrid && p.is_demo_data === 1 && (
                            <span className="hidden sm:block text-[10px] text-[#202020]/50 dark:text-[#F1EFEA]/50">
                              {t('Giá tham khảo phát triển', 'Reference Demo Price')}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const chosenVar = activeVar || p.variants[0];
                            addToCart({
                              productId: p.id,
                              slug: p.slug,
                              sku: chosenVar?.sku || p.sku,
                              nameVi: p.name_vi,
                              nameEn: p.name_en,
                              variantLabel: chosenVar ? chosenVar.label : 'Standard',
                              unitPriceVnd: chosenVar ? chosenVar.priceVnd : p.price_vnd,
                              unitPriceUsd: chosenVar ? chosenVar.priceUsd : p.price_usd,
                              baseUnitPriceVnd: chosenVar ? chosenVar.priceVnd : p.price_vnd,
                              baseUnitPriceUsd: chosenVar ? chosenVar.priceUsd : p.price_usd,
                              category: p.category,
                              quantity: 1,
                              imageKey: chosenVar?.imageKey || p.image_key,
                            });
                            showToast(
                              chosenVar
                                ? t(`Đã thêm ${p.name_vi} (${chosenVar.label})`, `Added ${p.name_en} (${localizeVariantLabel(chosenVar.label, 'en')})`)
                                : t('Đã thêm vào giỏ hàng', 'Added to cart')
                            );
                          }}
                          className={`bg-[#00552B] text-white font-medium rounded-lg hover:bg-[#003D25] cursor-pointer shrink-0 transition-colors ${
                            isAllGrid ? 'px-2 sm:px-2.5 py-1.5 text-[11px]' : 'px-2 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs'
                          }`}
                        >
                          <span className="sm:hidden">{t('Mua', 'Add')}</span>
                          <span className="hidden sm:inline">{isAllGrid ? t('Mua', 'Add') : t('Thêm vào giỏ', 'Add to Cart')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                </ScrollReveal>

                {showInlineBannerAfter && editorialBanner && (
                  <div className="col-span-full my-1 sm:my-1.5">
                    {cmsInlineBanner ? (
                      <Link
                        to={localePath(cmsInlineBanner.ctaPath || '/promotions')}
                        className="group relative block rounded-xl overflow-hidden border border-[#C6A667]/35 bg-[#003D25] shadow-sm hover:shadow-md transition-all"
                      >
                        <div className="grid grid-cols-12 items-stretch min-h-[72px] sm:h-[86px]">
                          <div className="col-span-9 sm:col-span-9 md:col-span-9 px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-[#F8F5EF] min-w-0">
                            <div className="min-w-0 space-y-0.5">
                              {(cmsInlineBanner.eyebrowVi || cmsInlineBanner.eyebrowEn) && (
                                <span className="inline-flex items-center gap-1 text-[9.5px] font-mono font-bold uppercase tracking-[0.16em] text-[#C6A667]">
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{lang === 'vi' ? cmsInlineBanner.eyebrowVi : cmsInlineBanner.eyebrowEn}</span>
                                </span>
                              )}
                              <h3 className="text-sm sm:text-base font-bold leading-snug truncate">
                                {lang === 'vi' ? cmsInlineBanner.titleVi : cmsInlineBanner.titleEn}
                              </h3>
                              {(cmsInlineBanner.subtitleVi || cmsInlineBanner.subtitleEn) && (
                                <p className="hidden sm:block text-xs text-[#F8F5EF]/75 leading-snug truncate max-w-2xl">
                                  {lang === 'vi' ? cmsInlineBanner.subtitleVi : cmsInlineBanner.subtitleEn}
                                </p>
                              )}
                            </div>
                            <span className="self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-[11px] sm:text-xs font-bold group-hover:bg-[#d8bb7f] transition-colors whitespace-nowrap">
                              <span>{lang === 'vi' ? cmsInlineBanner.ctaLabelVi || 'Khám phá' : cmsInlineBanner.ctaLabelEn || 'Explore'}</span>
                              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                            </span>
                          </div>
                          <div className="col-span-3 sm:col-span-3 md:col-span-3 relative overflow-hidden bg-[#0E1512]">
                            <MediaImage
                              imageKey={cmsInlineBanner.imageUrl}
                              alt={lang === 'vi' ? cmsInlineBanner.titleVi : cmsInlineBanner.titleEn}
                              className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                            />
                            <div className="absolute inset-y-0 left-0 w-10 sm:w-14 bg-gradient-to-r from-[#003D25] to-transparent pointer-events-none" />
                          </div>
                        </div>
                      </Link>
                    ) : (
                      <div
                        className={`relative rounded-xl overflow-hidden border shadow-sm transition-all ${
                          editorialBanner.tone === 'espresso'
                            ? 'bg-gradient-to-r from-[#1A1612] via-[#241E18] to-[#14110E] border-[#C6A667]/35 text-[#F8F5EF]'
                            : editorialBanner.tone === 'gold'
                              ? 'bg-gradient-to-r from-[#FAF6EC] via-[#F4EBDA] to-[#EFE2C8] dark:from-[#1B2620] dark:via-[#15201A] dark:to-[#101814] border-[#C6A667]/45 text-[#202020] dark:text-[#F8F5EF]'
                              : 'bg-gradient-to-r from-[#003D25] via-[#004D2B] to-[#002D1B] border-[#C6A667]/35 text-[#F8F5EF]'
                        }`}
                      >
                        <div className="grid grid-cols-12 items-stretch min-h-[72px] sm:h-[86px]">
                          <div className="col-span-9 px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 min-w-0">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`inline-flex items-center gap-1 text-[9.5px] font-mono font-bold uppercase tracking-[0.16em] truncate ${
                                    editorialBanner.tone === 'gold'
                                      ? 'text-[#00552B] dark:text-[#C6A667]'
                                      : 'text-[#C6A667]'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{lang === 'vi' ? editorialBanner.eyebrowVi : editorialBanner.eyebrowEn}</span>
                                </span>
                                <span
                                  className={`hidden lg:inline text-[10px] font-mono opacity-65 tabular-nums shrink-0 ${
                                    editorialBanner.tone === 'gold' ? 'text-[#202020] dark:text-[#F8F5EF]' : 'text-[#F8F5EF]'
                                  }`}
                                >
                                  · {idx + 1}/{displayedProducts.length}
                                </span>
                              </div>
                              <h3 className="text-sm sm:text-base font-bold leading-snug truncate">
                                {lang === 'vi' ? editorialBanner.titleVi : editorialBanner.titleEn}
                              </h3>
                              <p
                                className={`hidden sm:block text-xs leading-snug truncate max-w-2xl ${
                                  editorialBanner.tone === 'gold'
                                    ? 'text-[#202020]/75 dark:text-[#F8F5EF]/80'
                                    : 'text-[#F8F5EF]/80'
                                }`}
                              >
                                {lang === 'vi' ? editorialBanner.descVi : editorialBanner.descEn}
                              </p>
                            </div>
                            <Link
                              to={localePath(editorialBanner.to)}
                              className={`self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
                                editorialBanner.tone === 'gold'
                                  ? 'bg-[#00552B] text-white hover:bg-[#003D25]'
                                  : 'bg-[#C6A667] text-[#111111] hover:bg-[#d8bb7f]'
                              }`}
                            >
                              <span>{lang === 'vi' ? editorialBanner.ctaVi : editorialBanner.ctaEn}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>

                          <div className="col-span-3 relative overflow-hidden">
                            <MediaImage
                              imageKey={editorialBanner.imageKey}
                              alt={lang === 'vi' ? editorialBanner.titleVi : editorialBanner.titleEn}
                              className="w-full h-full object-cover"
                            />
                            <div
                              className={`absolute inset-y-0 left-0 w-10 sm:w-14 pointer-events-none ${
                                editorialBanner.tone === 'espresso'
                                  ? 'bg-gradient-to-r from-[#241E18] to-transparent'
                                  : editorialBanner.tone === 'gold'
                                    ? 'bg-gradient-to-r from-[#F4EBDA] dark:from-[#15201A] to-transparent'
                                    : 'bg-gradient-to-r from-[#004D2B] to-transparent'
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                </React.Fragment>
              );
            })}
          </div>
        );
      })()}
      </div>

      {/* Shared Wishlist Banner (if opened via ?wishlist=slug1,slug2) */}
      {sharedWishlistSlugs.length > 0 && (
        <div className="fixed bottom-16 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl bg-[#003D25] text-white rounded-2xl border border-[#C6A667]/45 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#C6A667] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">
                {t(
                  `Danh sách Yêu Thích được chia sẻ (${displayedProducts.length} món)`,
                  `Shared Wishlist (${displayedProducts.length} items)`
                )}
              </p>
              <p className="text-[11px] text-white/75 truncate">
                {t('Thêm nhanh toàn bộ hoặc lưu về danh sách cá nhân của bạn', 'Add all items to cart or save to your own wishlist')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {displayedProducts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  displayedProducts.forEach((p) => {
                    const v = p.variants?.[0];
                    addToCart({
                      productId: p.id,
                      slug: p.slug,
                      sku: v?.sku || p.sku,
                      nameVi: p.name_vi,
                      nameEn: p.name_en,
                      variantLabel: v?.label || 'Standard',
                      unitPriceVnd: v?.priceVnd || p.price_vnd,
                      unitPriceUsd: v?.priceUsd || p.price_usd,
                      baseUnitPriceVnd: v?.priceVnd || p.price_vnd,
                      baseUnitPriceUsd: v?.priceUsd || p.price_usd,
                      category: p.category,
                      quantity: 1,
                      imageKey: v?.imageKey || p.image_key,
                    });
                  });
                  showToast(t(`Đã thêm ${displayedProducts.length} sản phẩm vào giỏ`, `Added ${displayedProducts.length} items to cart`));
                }}
                className="px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold cursor-pointer hover:bg-[#d5b97d]"
              >
                {t('Thêm hết vào giỏ', 'Add All')}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(localePath('/shop'))}
              className="px-2.5 py-1.5 rounded-lg border border-white/25 text-xs font-semibold text-white/90 hover:bg-white/10 cursor-pointer"
            >
              {t('Xem tất cả', 'Show All')}
            </button>
          </div>
        </div>
      )}

      {/* Quick View Modal with 4 Shooting Angles + Live Volume Savings */}
      {quickViewProduct && (() => {
        const chosenVar = quickViewProduct.variants?.[qvVariantIdx];
        const isKg = quickViewProduct.category === 'roasted_beans' && (quickViewProduct.pricing_tiers?.length || 0) > 0;
        const activeTier = isKg ? resolveVolumeTier(quickViewProduct.pricing_tiers!, qvQty) : null;
        const baseVnd = activeTier ? activeTier.priceVnd : chosenVar?.priceVnd || quickViewProduct.price_vnd;
        const baseUsd = activeTier ? activeTier.priceUsd : chosenVar?.priceUsd || quickViewProduct.price_usd;
        const retailDisc = !isKg
          ? applyRetailPackDiscount(baseVnd, baseUsd, qvQty, quickViewProduct.category)
          : null;
        const unitVnd = retailDisc ? retailDisc.unitPriceVnd : baseVnd;
        const unitUsd = retailDisc ? retailDisc.unitPriceUsd : baseUsd;
        const activeSku = chosenVar?.sku || quickViewProduct.sku;
        const activeBarcode = chosenVar?.barcode || quickViewProduct.barcode || '';
        const activeImg = chosenVar?.imageKey || quickViewProduct.image_key;
        const qvGallery = getProductGallery({ ...quickViewProduct, image_key: activeImg });
        const safeQvIdx = qvImageIdx < qvGallery.length ? qvImageIdx : 0;
        const activeSlide = qvGallery[safeQvIdx];

        return (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4" onClick={() => setQuickViewProduct(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/15 dark:border-white/15 max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl grid grid-cols-1 sm:grid-cols-12"
          >
            <div className="sm:col-span-5 bg-[#F8F5EF] dark:bg-[#0E1512] p-3 flex flex-col gap-2">
              <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10">
                <MediaImage
                  imageKey={activeSlide.imageKey}
                  alt={lang === 'vi' ? `${quickViewProduct.name_vi} — ${activeSlide.captionVi}` : `${quickViewProduct.name_en} — ${activeSlide.captionEn}`}
                  brandMark="bottom-left"
                  className={`w-full h-full object-cover transition-transform duration-300 ${activeSlide.imageClass || ''}`}
                />
                {(activeSlide.angleBadgeVi || activeSlide.angleBadgeEn) && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold backdrop-blur-xs">
                    {lang === 'vi' ? activeSlide.angleBadgeVi : activeSlide.angleBadgeEn}
                  </span>
                )}
              </div>
              {qvGallery.length > 1 && (
                <div className="grid grid-cols-4 gap-1.5">
                  {qvGallery.slice(0, 4).map((slide, idx) => (
                    <button
                      key={`${slide.imageKey}-${idx}`}
                      type="button"
                      onClick={() => setQvImageIdx(idx)}
                      className={`relative aspect-square rounded-lg overflow-hidden border transition-all cursor-pointer ${
                        idx === safeQvIdx
                          ? 'border-[#00552B] dark:border-[#C6A667] ring-2 ring-[#00552B]/25 dark:ring-[#C6A667]/30'
                          : 'border-[#202020]/12 dark:border-white/15 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <MediaImage
                        imageKey={slide.imageKey}
                        alt={lang === 'vi' ? slide.captionVi : slide.captionEn}
                        className={`w-full h-full object-cover ${slide.imageClass || ''}`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="sm:col-span-7 p-4 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                      {activeSku}
                      {activeBarcode ? ` · GS1: ${activeBarcode}` : ''}
                      {' · '}
                      {localizeCoffeeType(quickViewProduct.coffee_type, lang)}
                    </p>
                    <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                      {lang === 'vi' ? quickViewProduct.name_vi : quickViewProduct.name_en}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    className="p-1.5 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-3">
                  {lang === 'vi' ? quickViewProduct.description_vi : quickViewProduct.description_en}
                </p>

                {quickViewProduct.variants && quickViewProduct.variants.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                      {t('Chọn quy cách:', 'Select Variant:')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {quickViewProduct.variants.map((v, idx) => (
                        <button
                          key={v.sku || v.label}
                          type="button"
                          onClick={() => setQvVariantIdx(idx)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            qvVariantIdx === idx
                              ? 'border-[#00552B] bg-[#00552B] text-white'
                              : 'border-[#202020]/15 dark:border-white/15'
                          }`}
                        >
                          {lang === 'en' && v.labelEn ? v.labelEn : localizeVariantLabel(v.label, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(quickViewProduct.category === 'roasted' || quickViewProduct.category === 'roasted_beans') && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                      {t('Yêu cầu cỡ xay miễn phí:', 'Complimentary Grind Preference:')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'default', vi: 'Theo quy cách gốc', en: 'Standard' },
                          { id: 'whole', vi: 'Nguyên hạt', en: 'Whole Bean' },
                          { id: 'phin', vi: 'Xay Pha Phin', en: 'Phin Grind' },
                          { id: 'espresso', vi: 'Xay Espresso', en: 'Espresso Fine' },
                          { id: 'pourover', vi: 'Xay Pour-over / V60', en: 'Pour-over / V60' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setQvGrind(g.id)}
                          className={`px-2 py-1 rounded-md border text-[10.5px] font-semibold cursor-pointer transition-colors ${
                            qvGrind === g.id
                              ? 'border-[#C6A667] bg-[#C6A667]/20 text-[#00552B] dark:text-[#F3D79B]'
                              : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]/40'
                          }`}
                        >
                          {lang === 'vi' ? g.vi : g.en}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeBarcode && (
                  <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[10.5px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        GS1 EAN-13: {activeBarcode}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await copyShareText(activeBarcode);
                            showToast(t(`Đã chép mã GS1: ${activeBarcode}`, `Copied GS1: ${activeBarcode}`));
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[10.5px] font-semibold cursor-pointer hover:border-[#00552B]"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{t('Chép GS1', 'Copy GS1')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const url = `${window.location.origin}${localePath(`/product/${quickViewProduct.slug}`)}`;
                            const title = lang === 'vi' ? quickViewProduct.name_vi : quickViewProduct.name_en;
                            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                              try {
                                await navigator.share({
                                  title: `${title} — ROAR COFFEE®`,
                                  text: `${title} (${formatPrice(unitVnd, unitUsd)})`,
                                  url,
                                });
                                return;
                              } catch {
                                // fallback to copy
                              }
                            }
                            await copyShareText(url);
                            showToast(t('Đã chép link sản phẩm!', 'Product link copied!'));
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[10.5px] font-semibold cursor-pointer hover:border-[#00552B]"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>{t('Chia sẻ', 'Share')}</span>
                        </button>
                      </div>
                    </div>
                    <Ean13BarcodeSvg
                      code={activeBarcode}
                      height={30}
                      className="w-[140px] border border-[#202020]/10 shrink-0"
                    />
                  </div>
                )}

                {!isKg && retailDisc && (
                  <div className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-[#C6A667]/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80">
                      {t('Mua nhiều giảm sâu: 3+ (-5%) · 5+ (-10%) · 10+ (-15%)', 'Volume savings: 3+ (-5%) · 5+ (-10%) · 10+ (-15%)')}
                    </span>
                    {retailDisc.discountPct > 0 ? (
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        -{retailDisc.discountPct}% ({t('Tiết kiệm', 'Save')} {formatPrice(retailDisc.totalSavingsVnd)})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setQvQty(3)}
                        className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                      >
                        {t('Chọn 3 gói (-5%) →', 'Try 3 packs (-5%) →')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-[#202020]/10 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(unitVnd * qvQty, unitUsd * qvQty)}
                    </span>
                    {retailDisc && retailDisc.discountPct > 0 && (
                      <span className="text-xs line-through text-[#202020]/45 dark:text-white/45 tabular-nums">
                        {formatPrice(baseVnd * qvQty, baseUsd * qvQty)}
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center border border-[#202020]/15 dark:border-white/15 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setQvQty((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-2.5 text-xs font-mono font-bold tabular-nums">{qvQty}</span>
                    <button
                      type="button"
                      onClick={() => setQvQty((q) => q + 1)}
                      className="w-8 h-8 font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const grindLabels: Record<string, string> = {
                        whole: 'Nguyên hạt',
                        phin: 'Xay Pha Phin',
                        espresso: 'Xay Espresso',
                        pourover: 'Xay Pour-over / V60',
                      };
                      const baseLabel = isKg
                        ? `${qvQty} kg${activeTier ? ` · ${activeTier.labelVi}` : ''}`
                        : chosenVar?.label || 'Standard';
                      const finalLabel =
                        qvGrind !== 'default' &&
                        (quickViewProduct.category === 'roasted' || quickViewProduct.category === 'roasted_beans')
                          ? `${baseLabel} · ${grindLabels[qvGrind]}`
                          : baseLabel;
                      addToCart({
                        productId: quickViewProduct.id,
                        slug: quickViewProduct.slug,
                        sku: activeSku,
                        nameVi: quickViewProduct.name_vi,
                        nameEn: quickViewProduct.name_en,
                        variantLabel: finalLabel,
                        unitPriceVnd: unitVnd,
                        unitPriceUsd: unitUsd,
                        baseUnitPriceVnd: baseVnd,
                        baseUnitPriceUsd: baseUsd,
                        category: quickViewProduct.category,
                        quantity: qvQty,
                        imageKey: activeImg,
                        unit: isKg ? 'kg' : 'unit',
                        pricingTiers: isKg ? quickViewProduct.pricing_tiers : undefined,
                      });
                      showToast(t('Đã thêm vào giỏ hàng', 'Added to cart'));
                      setQvGrind('default');
                      setQuickViewProduct(null);
                    }}
                    className="flex-1 py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('Thêm vào giỏ hàng', 'Add to Cart')}</span>
                  </button>
                  <Link
                    to={localePath(`/product/${quickViewProduct.slug}`)}
                    onClick={() => setQuickViewProduct(null)}
                    className="px-3.5 py-2.5 border border-[#202020]/20 dark:border-white/20 text-xs font-semibold rounded-lg whitespace-nowrap"
                  >
                    {t('Chi tiết →', 'Details →')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      <GiftVoucherModal
        isOpen={Boolean(giftModalProduct)}
        initialProduct={giftModalProduct}
        allVoucherProducts={products.filter((item) => item.sub_category === 'Gift Voucher' || item.slug.startsWith('gift-voucher-'))}
        initialMode={giftModalMode}
        onClose={() => setGiftModalProduct(null)}
      />

      <BarcodeScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
