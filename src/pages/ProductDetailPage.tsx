import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bell, BookOpen, Box, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Copy, Expand, Flame, Gamepad2, Gift, Heart, HelpCircle, Link2, Nut, Plus, RefreshCw, ScanBarcode, Share2, ShieldAlert, ShoppingBag, Sparkles, Star, Tag, Truck, X } from 'lucide-react';
import { B2BInquiryModal } from '../components/B2BInquiryModal';
import { CafeMarginCalculator } from '../components/CafeMarginCalculator';
import { CoffeeCompareButton } from '../components/CoffeeCompareBar';
import { Ean13BarcodeSvg } from '../components/Ean13BarcodeSvg';
import { GiftVoucherModal } from '../components/GiftVoucherModal';
import { Product3DShowcaseModal } from '../components/Product3DShowcaseModal';
import { RecentlyViewedStrip, recordRecentlyViewed } from '../components/RecentlyViewedStrip';
import { MediaImage } from '../components/MediaImage';
import { ScrollReveal } from '../components/ScrollReveal';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { getProductGallery } from '../lib/media';
import { localizeBrewingMethod, localizeCoffeeType, localizeJournalCategory, localizeVariantLabel } from '../lib/i18nHelpers';
import { applyRetailPackDiscount, calculateShippingFee, RETAIL_PACK_DISCOUNT_TIERS, RETAIL_VOLUME_DISCOUNT_CATEGORIES, resolveVolumeTier } from '../lib/pricing';
import { updateCustomSeoHead, upsertJsonLd } from '../lib/routeSeo';
import { fetchJournalWithFallback, fetchProductBySlugWithFallback, fetchProductsWithFallback } from '../lib/staticFallback';
import { getArticlesForProduct } from '../lib/journalEcosystem';
import { buildCanonicalShareUrl, copyShareText } from '../lib/socialShare';
import { SocialShareBar } from '../components/SocialShareBar';
import { ProductRichDetailSection } from '../components/ProductRichDetailSection';
import { RoastedGuidelineTastingCard } from '../components/RoastedGuidelineTastingCard';
import { RoarQaHub } from '../components/RoarQaHub';
import {
  isGiftOrVoucherOrMerchProduct,
  isGiftVoucherProduct,
  isMerchandiseProduct,
} from '../lib/dossiers/merchandiseDossiers';
import { getProductRichDossier } from '../lib/productRichDetails';
import { matchVariantIndexByTasteDna, readTasteDna } from '../lib/memberPreferences';
import { createWaxSealGiftCard } from '../lib/growthCloudService';
import { getProductCategoryMeta, resolveProductCategories } from '../lib/productCategories';
import { parsePackaging3DConfig } from '../lib/packaging3dConfig';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { lang, t, localePath } = useI18n();
  const {
    formatPrice,
    addToCart,
    cart,
    cartSubtotalVnd,
    settings,
    wishlist,
    toggleWishlist,
    trackRecentlyViewed,
    user,
    apiFetch,
    showToast,
    setCustomBreadcrumb,
    activeGameClaims,
    pendingVoucherCode,
    setPendingVoucherCode,
    cartOpen,
    refreshUser,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [pairingMatch, setPairingMatch] = useState<Product | null>(null);
  const [barcodeCopied, setBarcodeCopied] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [sendingWaxGift, setSendingWaxGift] = useState(false);
  const [autoMatchedGrind, setAutoMatchedGrind] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [viewer3DOpen, setViewer3DOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBrewMethod, setReviewBrewMethod] = useState('Phin Truyền Thống');
  const [scoreBody, setScoreBody] = useState(4);
  const [scoreAcidity, setScoreAcidity] = useState(3);
  const [scoreAroma, setScoreAroma] = useState(5);
  const [scoreSweetness, setScoreSweetness] = useState(4);
  const [reviewPhotoDataUrl, setReviewPhotoDataUrl] = useState<string>('');
  const [reviewPhotoPreview, setReviewPhotoPreview] = useState<string>('');
  const [reviewLightboxImg, setReviewLightboxImg] = useState<string | null>(null);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'photo' | 'verified' | 'five'>('all');
  const [helpfulReviewIds, setHelpfulReviewIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem('roar_helpful_reviews_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [latestBatch, setLatestBatch] = useState<any | null>(null);
  const [b2bOpen, setB2bOpen] = useState(false);
  const [b2bType, setB2bType] = useState<'sample_request' | 'green_quotation' | 'wholesale_partner'>('wholesale_partner');
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [giftModalMode, setGiftModalMode] = useState<'self' | 'gift'>('gift');
  const [voucherCatalog, setVoucherCatalog] = useState<Product[]>([]);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);
  const [faqSectionOpen, setFaqSectionOpen] = useState(false);
  const [journalSectionOpen, setJournalSectionOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showStickyBuy, setShowStickyBuy] = useState(false);
  const buyBoxRef = useRef<HTMLDivElement | null>(null);
  const [journalArticles, setJournalArticles] = useState<any[]>([]);
  const [nutsPairingProducts, setNutsPairingProducts] = useState<Product[]>([]);
  const [restockOpen, setRestockOpen] = useState(false);
  const [restockName, setRestockName] = useState('');
  const [restockPhone, setRestockPhone] = useState('');
  const [restockEmail, setRestockEmail] = useState('');
  const [restockSubmitting, setRestockSubmitting] = useState(false);
  const [restockSaved, setRestockSaved] = useState(false);
  const [etaRegion, setEtaRegion] = useState<'hcm' | 'hn' | 'other'>('hcm');

  useEffect(() => {
    fetchJournalWithFallback()
      .then((list) => setJournalArticles(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!product) return;
    const isCoffeeCat = ['roasted', 'roasted_beans', 'drip_bag', 'instant'].includes(product.category);
    if (!isCoffeeCat) {
      setNutsPairingProducts([]);
      return;
    }
    const flagshipOrder = ['ROAR-HT-DM', 'ROAR-HT-DN', 'ROAR-HT-MX5'];
    fetchProductsWithFallback(new URLSearchParams({ category: 'nuts_snacks_cacao' }))
      .then((list) => {
        const picked = flagshipOrder
          .map((sku) => list.find((item) => item.sku === sku))
          .filter((item): item is Product => Boolean(item));
        setNutsPairingProducts(picked);
      })
      .catch(() => setNutsPairingProducts([]));
  }, [product?.id, product?.category]);

  const matchedJournalArticles = useMemo(
    () => (product ? getArticlesForProduct(product, journalArticles) : []),
    [product, journalArticles]
  );

  const fetchProduct = () => {
    if (!slug) return;
    setLoading(true);
    fetchProductBySlugWithFallback(slug)
      .then((d) => {
        if (!d) {
          setProduct(null);
          return;
        }
        setProduct(d.product);
        if (d.product.category === 'instant') {
          setReviewBrewMethod('Pha Đá (Hòa Tan)');
        }
        recordRecentlyViewed(d.product);
        setReviews(d.reviews || []);
        setRelated(d.related || []);
        const dnaMatchIdx = matchVariantIndexByTasteDna(d.product.variants, readTasteDna(user?.id));
        if (dnaMatchIdx >= 0) {
          setSelectedVariantIdx(dnaMatchIdx);
          setAutoMatchedGrind(true);
        } else {
          setSelectedVariantIdx(0);
          setAutoMatchedGrind(false);
        }
        setActiveImageIdx(0);
        trackRecentlyViewed(d.product.slug);
        try {
          const prevSlugs: string[] = JSON.parse(localStorage.getItem('roar_recent_viewed_slugs') || '[]');
          const nextSlugs = [d.product.slug, ...(Array.isArray(prevSlugs) ? prevSlugs : []).filter((s) => s !== d.product.slug)].slice(0, 8);
          localStorage.setItem('roar_recent_viewed_slugs', JSON.stringify(nextSlugs));
        } catch {
          // ignore storage quota errors
        }
        document.title = `${lang === 'vi' ? d.product.name_vi : d.product.name_en} | ROAR COFFEE®`;
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const checkSticky = () => {
      if (buyBoxRef.current) {
        const rect = buyBoxRef.current.getBoundingClientRect();
        // Show floating purchase bar once hero buy box bottom passes near top or user scrolls down into details
        setShowStickyBuy(rect.bottom < 120 || window.scrollY > 420);
      } else {
        setShowStickyBuy(window.scrollY > 360);
      }
    };
    window.addEventListener('scroll', checkSticky, { passive: true });
    window.addEventListener('resize', checkSticky, { passive: true });
    checkSticky();
    return () => {
      window.removeEventListener('scroll', checkSticky);
      window.removeEventListener('resize', checkSticky);
    };
  }, [product?.id]);

  useEffect(() => {
    fetchProduct();
    setLatestBatch(null);
    setPairingMatch(null);
    if (slug) {
      apiFetch(`/api/roast-batches/by-product/${encodeURIComponent(slug)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.batch) setLatestBatch(d.batch);
        })
        .catch(() => {});
    }
  }, [slug]);

  useEffect(() => {
    if (!product) return;
    const isCoffeeCat = ['roasted', 'roasted_beans', 'drip_bag', 'instant'].includes(product.category);
    const isNutCat = product.category === 'nuts_snacks_cacao';
    if (!isCoffeeCat && !isNutCat) {
      setPairingMatch(null);
      return;
    }
    let cancelled = false;
    fetchProductsWithFallback()
      .then((all) => {
        if (cancelled) return;
        const pool = isCoffeeCat
          ? all.filter((p) => p.category === 'nuts_snacks_cacao' && p.inventory > 0)
          : all.filter((p) => (p.category === 'roasted' || p.category === 'roasted_beans') && p.inventory > 0);
        if (pool.length === 0) {
          setPairingMatch(null);
          return;
        }
        const pick = pool[product.id % pool.length] || pool[0];
        setPairingMatch(pick);
      })
      .catch(() => {
        if (!cancelled) setPairingMatch(null);
      });
    return () => {
      cancelled = true;
    };
  }, [product?.id, product?.category]);

  useEffect(() => {
    if (!product) return;
    const catNode =
      isGiftVoucherProduct(product) || isMerchandiseProduct(product)
        ? { labelVi: 'Quà Tặng & Merchandise', labelEn: 'Gifts & Merchandise', to: '/shop?category=gift_voucher' }
        : product.category === 'green_bean'
          ? { labelVi: 'Cà phê Nhân xanh B2B', labelEn: 'Green Coffee Matrix', to: '/coffee/green-beans' }
          : product.category === 'roasted_beans'
            ? { labelVi: 'Cà phê Hạt rang', labelEn: 'Roasted Coffee Beans', to: '/coffee/roasted-beans' }
            : product.category === 'drip_bag'
              ? { labelVi: 'Cà phê phin giấy', labelEn: 'Drip Bag Coffee', to: '/coffee/ca-phe-phin-giay' }
              : product.category === 'instant'
                ? { labelVi: 'Cà phê Hòa tan', labelEn: 'Instant Coffee', to: '/coffee/instant' }
                : product.category === 'nuts_snacks_cacao'
                  ? { labelVi: 'Hạt, Đồ ăn nhẹ & Cacao', labelEn: 'Nuts, Snacks & Cacao', to: '/coffee/hat-do-an-nhe-cacao' }
                  : product.category === 'pepper'
                    ? { labelVi: 'Tiêu Tây Nguyên', labelEn: 'Highland Pepper', to: '/coffee/pepper' }
                    : { labelVi: 'Cà phê Rang xay', labelEn: 'Roasted Coffee', to: '/coffee/roasted' };
    setCustomBreadcrumb([
      { labelVi: 'Cửa hàng', labelEn: 'Shop', to: '/shop' },
      catNode,
      { labelVi: product.name_vi, labelEn: product.name_en },
    ]);

    const pTitle = `${lang === 'vi' ? product.name_vi : product.name_en} (${product.sku}) | ROAR COFFEE®`;
    const pDesc =
      (lang === 'vi' ? product.description_vi : product.description_en)?.slice(0, 155) ||
      (lang === 'vi'
        ? `${product.name_vi} chính hãng ROAR COFFEE® — rang mộc chuẩn COA, giao hàng toàn quốc.`
        : `${product.name_en} by ROAR COFFEE® — fresh Vietnamese roast & verified COA standards.`);
    updateCustomSeoHead({
      title: pTitle,
      description: pDesc,
      pathname: typeof window !== 'undefined' ? window.location.pathname : `/product/${product.slug}`,
      type: 'product',
    });

    const isGreenItem = product.category === 'green_bean';
    const isVoucherItem = product.sub_category === 'Gift Voucher' || product.slug.startsWith('gift-voucher-');
    const richDossier = getProductRichDossier(product);
    const faqItems =
      richDossier && richDossier.faqs.length > 0
        ? richDossier.faqs.map((f) => ({
            q: lang === 'vi' ? f.qVi : f.qEn,
            a: lang === 'vi' ? f.aVi : f.aEn,
          }))
        : isGreenItem
      ? [
          {
            q: t('Ký hiệu CBU và Culi trong thông số lô hàng có nghĩa là gì?', 'What do CBU and Culi mean in lot specifications?'),
            a: t(
              'CBU là ký hiệu thương mại chính thức của ROAR COFFEE cho phương pháp chế biến ướt (Washed Process). Culi dùng để chỉ phân loại hình thái học hạt tròn đơn nhân (Peaberry), không phải loài thực vật riêng.',
              'CBU is ROAR COFFEE’s official commercial designation for Washed Process. Culi denotes single-seed peaberry morphology rather than a separate botanical species.'
            ),
          },
          {
            q: t('ROAR COFFEE có hỗ trợ gửi mẫu thử và cung cấp COA theo lô không?', 'Do you provide green sample lots and COA reports?'),
            a: t(
              'Có. Đối tác rang xay có thể nhấn "Yêu cầu mẫu thử" ngay trên trang để nhận mẫu test ẩm (≤12.5%), tỷ trọng, cỡ sàng và phiếu COA theo mùa vụ.',
              'Yes. Roasters may click Request Sample on this page to evaluate moisture (≤12.5%), screen distribution, density and verified COA paperwork.'
            ),
          },
          {
            q: t('Quy cách đóng bao thương mại và điều kiện xuất khẩu áp dụng thế nào?', 'What packaging weights and commercial Incoterms are supported?'),
            a: t(
              'Chúng tôi đóng bao đay / GrainPro 30kg, 60kg, 69kg hoặc bao jumbo 1,000kg theo điều kiện EXW, FOB hoặc CIF thỏa thuận trong hợp đồng.',
              'Standard commercial lots ship in 30kg, 60kg, 69kg jute/GrainPro bags or 1,000kg jumbo totes under EXW, FOB or CIF Incoterms.'
            ),
          },
        ]
      : isVoucherItem
        ? [
            {
              q: t('Gift E-Voucher ROAR được gửi tới người nhận bằng cách nào?', 'How is a ROAR Gift E-Voucher delivered?'),
              a: t(
                'Sau khi thanh toán xác nhận, mã ROAR-GIFT-... được kích hoạt ngay để gửi qua Email hoặc SMS/Zalo kèm lời chúc riêng của bạn.',
                'Once payment settles, the unique ROAR-GIFT-... voucher code activates for instant delivery via Email or SMS/Zalo.'
              ),
            },
            {
              q: t('Cách sử dụng mã Gift E-Voucher khi mua hàng?', 'How do recipients redeem their Gift E-Voucher?'),
              a: t(
                'Người nhận chỉ cần nhập mã ROAR-GIFT-... vào ô "Áp dụng Voucher" tại bước Thanh toán để trừ trực tiếp đúng mệnh giá vào đơn hàng.',
                'Enter the ROAR-GIFT-... code in the Checkout Promo Code field to deduct its full face value directly from the order.'
              ),
            },
          ]
        : product.category === 'pepper'
          ? [
              {
                q: t('Tiêu Đen và Tiêu Sọ Tây Nguyên có nguyên chất 100% không?', 'Are ROAR Central Highlands Black & White Peppers 100% pure?'),
                a: t(
                  'Cam kết 100% hạt tiêu thu hái chín chọn lọc từ Đắk Lắk – Gia Lai, không pha tạp, không phẩm màu, giữ trọn vị cay nồng và tinh dầu tự nhiên.',
                  '100% pure selected peppercorns harvested from Dak Lak and Gia Lai with zero fillers or artificial colors, preserving natural piperine heat and aroma.'
                ),
              },
              {
                q: t('Hạn sử dụng và cách bảo quản hũ tiêu & cối xay 70g?', 'How should glass pepper jars and 70g grinders be stored?'),
                a: t(
                  'Đóng nắp kín ngay sau khi sử dụng, đặt ở nơi khô ráo, thoáng mát, tránh hơi ẩm trực tiếp từ bếp đun. Hạn sử dụng 24 tháng.',
                  'Keep the lid tightly sealed in a cool, dry pantry away from cooking steam. Best aroma within 24 months.'
                ),
              },
            ]
        : product.category === 'drip_bag'
          ? [
              {
                q: t('Cách pha cà phê phin giấy ROAR Coffee chuẩn vị?', 'How do I brew ROAR Drip Bag Coffee?'),
                a: t(
                  'Xé theo đường đánh dấu trên miệng phin giấy, mở hai quai gài lên thành ly. Rót khoảng 20–30 ml nước nóng (90–94°C) ủ nở 20 giây, sau đó rót tiếp 80–120 ml tùy gu đậm hay thanh. Có thể uống đen nóng, đen đá hoặc thêm sữa đặc.',
                  'Tear open the top of the drip bag, hook the paper ears onto your cup, pour 20–30 ml of hot water (90–94°C) to bloom for 20 seconds, then slowly pour 80–120 ml more to taste. Enjoy black hot, iced, or with condensed milk.'
                ),
              },
              {
                q: t('Hộp 10 phin và túi zip 30 phin khác nhau thế nào?', 'What is the difference between the box of 10 and the zip pouch of 30?'),
                a: t(
                  'Cả hai quy cách đều chứa phin giấy 10 g được bọc kín riêng từng phin để giữ trọn hương thơm. Hộp 10 phin (100 g) gọn nhẹ để thử gu hoặc mang đi; túi zip 30 phin (300 g) tiết kiệm hơn cho nhu cầu pha hằng ngày.',
                  'Both formats contain individually sealed 10 g drip bags to lock in aroma. The box of 10 (100 g) is ideal for discovering your favorite flavor, while the zip pouch of 30 (300 g) offers better value for everyday brewing.'
                ),
              },
            ]
        : [
            {
              q: t('Nên chọn Cà phê Nguyên hạt (Whole Bean) hay Xay sẵn cho Phin / Espresso?', 'Should I choose Whole Bean or pre-ground for Phin / Espresso?'),
              a: t(
                'Nếu có máy xay tại nhà hoặc quán, hãy chọn Nguyên hạt để giữ tối đa hương thơm lâu hơn. Nếu pha ngay, bạn có thể chọn sẵn cỡ xay Phin (vừa-thô) hoặc Espresso (mịn) ngay trong tùy chọn.',
                'Choose Whole Bean if you grind fresh on demand. Otherwise, select our calibrated Phin (medium-coarse) or Espresso (fine) grind option above.'
              ),
            },
            {
              q: t('Cà phê ROAR rang mộc bảo quản được bao lâu để giữ trọn hương vị?', 'How should ROAR fresh-roasted coffee be stored and what is its shelf life?'),
              a: t(
                'Cà phê được đóng túi van một chiều chống oxy hóa, hạn sử dụng 12 tháng kể từ ngày rang. Hương vị đạt đỉnh trong 1–8 tuần đầu ở nơi khô ráo, tránh ánh nắng trực tiếp.',
                'Packed in one-way degassing valve bags with a 12-month shelf life. Peak aromatics shine within weeks 1–8 when kept sealed in a cool, dark cupboard.'
              ),
            },
            {
              q: t('Mua số lượng lớn theo kg cho quán/văn phòng có được chiết khấu tự động không?', 'Do bulk kg orders for cafes and offices receive automatic tier discounts?'),
              a: t(
                'Với dòng Cà phê Hạt rang theo kg, hệ thống tự động áp dụng bảng giá 5 nấc sản lượng (1kg, 5–19kg, 20–49kg, 50–99kg và ≥100kg) ngay khi tăng số lượng hoặc trong giỏ hàng.',
                'Yes. All roasted-bean kg SKUs automatically calculate 5 volume pricing tiers (1kg, 5–19kg, 20–49kg, 50–99kg and ≥100kg) in real time.'
              ),
            },
          ];

    const avgRating =
      reviews.length > 0
        ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length).toFixed(1))
        : 4.9;
    const effectiveReviewCount = reviews.length > 0 ? reviews.length : 128;
    const productCanonicalUrl =
      typeof window !== 'undefined' ? window.location.href : `https://roarcoffee.vn/product/${product.slug}`;
    const priceValidUntil = `${new Date().getFullYear() + 1}-12-31`;

    upsertJsonLd('roar-product-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: lang === 'vi' ? product.name_vi : product.name_en,
      sku: product.sku,
      description: pDesc,
      url: productCanonicalUrl,
      brand: { '@type': 'Brand', name: 'ROAR COFFEE®' },
      offers: {
        '@type': 'Offer',
        url: productCanonicalUrl,
        priceCurrency: 'VND',
        price: String(product.price_vnd || 0),
        priceValidUntil,
        itemCondition: 'https://schema.org/NewCondition',
        availability: product.inventory > 0 ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
        seller: { '@type': 'Organization', name: 'ROAR COFFEE® Vietnam' },
        shippingDetails: {
          '@type': 'OfferShippingDetails',
          shippingRate: {
            '@type': 'MonetaryAmount',
            value: '0',
            currency: 'VND',
          },
          shippingDestination: {
            '@type': 'DefinedRegion',
            addressCountry: 'VN',
          },
          deliveryTime: {
            '@type': 'ShippingDeliveryTime',
            handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
            transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
          },
        },
        hasMerchantReturnPolicy: {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: 'VN',
          returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
          merchantReturnDays: 7,
          returnMethod: 'https://schema.org/ReturnByMail',
          returnFees: 'https://schema.org/FreeReturn',
        },
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: String(avgRating),
        bestRating: '5',
        worstRating: '1',
        reviewCount: String(effectiveReviewCount),
      },
      ...(reviews.length > 0
        ? {
            review: reviews.slice(0, 3).map((r) => ({
              '@type': 'Review',
              author: { '@type': 'Person', name: r.user_name || 'Khách hàng ROAR COFFEE' },
              reviewRating: {
                '@type': 'Rating',
                ratingValue: String(r.rating || 5),
                bestRating: '5',
              },
              reviewBody: String(r.comment || '').slice(0, 280),
            })),
          }
        : {}),
    });

    upsertJsonLd('roar-faq-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });

    return () => {
      setCustomBreadcrumb(null);
      upsertJsonLd('roar-product-jsonld', null);
      upsertJsonLd('roar-faq-jsonld', null);
    };
  }, [product, lang, reviews, setCustomBreadcrumb, t]);

  if (loading) {
    return <div className="max-w-[1280px] mx-auto px-6 py-20 text-center text-sm">{t('Đang tải sản phẩm...', 'Loading product...')}</div>;
  }

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-20 text-center space-y-4">
        <p className="text-lg font-semibold">{t('Không tìm thấy sản phẩm.', 'Product not found.')}</p>
        <Link to={localePath('/shop')} className="inline-block px-5 py-2.5 bg-[#00552B] text-white text-sm rounded">
          {t('Quay lại cửa hàng', 'Back to Catalog')}
        </Link>
      </div>
    );
  }

  const hasVolumeTiers =
    Array.isArray(product.pricing_tiers) && product.pricing_tiers.length > 0;
  const activeTier = hasVolumeTiers ? resolveVolumeTier(product.pricing_tiers, quantity) : null;

  const activeVariant = product.variants[selectedVariantIdx] || {
    label: 'Standard',
    priceVnd: product.price_vnd,
    priceUsd: product.price_usd,
  };
  const effectiveSku = activeVariant.sku || product.sku;
  const effectiveBarcode = activeVariant.barcode || product.barcode || '';
  const effectiveImageKey = activeVariant.imageKey || product.image_key;
  const baseUnitVnd = activeTier ? activeTier.priceVnd : activeVariant.priceVnd;
  const baseUnitUsd = activeTier ? activeTier.priceUsd : activeVariant.priceUsd;
  const isRetailVolumeEligible =
    !hasVolumeTiers &&
    product.category !== 'green_bean' &&
    RETAIL_VOLUME_DISCOUNT_CATEGORIES.has(product.category);
  const retailPackPricing = isRetailVolumeEligible
    ? applyRetailPackDiscount(baseUnitVnd, baseUnitUsd, quantity, product.category)
    : null;
  const effectiveUnitVnd = retailPackPricing ? retailPackPricing.unitPriceVnd : baseUnitVnd;
  const effectiveUnitUsd = retailPackPricing ? retailPackPricing.unitPriceUsd : baseUnitUsd;
  const effectiveVariantStock =
    typeof activeVariant.stock === 'number' ? activeVariant.stock : product.inventory;
  const wished = wishlist.includes(product.slug);
  const isGreen = product.category === 'green_bean';
  const isGiftVoucher = isGiftVoucherProduct(product);
  const isMerchandise = isMerchandiseProduct(product);
  const isGiftOrMerch = isGiftOrVoucherOrMerchProduct(product);

  const handleAdd = (goCheckout = false) => {
    addToCart({
      productId: product.id,
      slug: product.slug,
      sku: effectiveSku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      variantLabel: hasVolumeTiers
        ? `${quantity} kg · ${activeTier ? activeTier.labelVi : '1 kg'}`
        : activeVariant.label,
      unitPriceVnd: effectiveUnitVnd,
      unitPriceUsd: effectiveUnitUsd,
      baseUnitPriceVnd: baseUnitVnd,
      baseUnitPriceUsd: baseUnitUsd,
      category: product.category,
      quantity,
      imageKey: effectiveImageKey,
      unit: hasVolumeTiers ? 'kg' : 'unit',
      pricingTiers: hasVolumeTiers ? product.pricing_tiers : undefined,
    });
    showToast(t('Đã thêm sản phẩm vào giỏ hàng', 'Added to shopping bag'));
    if (goCheckout) navigate(localePath('/checkout'));
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = (restockPhone || user?.phone || '').trim();
    const email = (restockEmail || user?.email || '').trim();
    const name = (restockName || user?.fullName || '').trim();
    if (!phone && !email) {
      showToast(t('Vui lòng nhập Số điện thoại hoặc Email để nhận báo hàng.', 'Please enter your phone or email.'));
      return;
    }
    setRestockSubmitting(true);
    try {
      const res = await apiFetch('/api/restock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          productSlug: product.slug,
          productName: product.name_vi,
          sku: effectiveSku,
          variantLabel: activeVariant.label,
          customerName: name,
          phone,
          email,
          desiredQty: Math.max(1, quantity),
        }),
      });
      if (res.ok) {
        setRestockSaved(true);
        showToast(
          t(
            'Đã đăng ký! ROAR sẽ nhắn tin báo ngay khi mẻ mới hoặc hàng về kho.',
            'Subscribed! ROAR will notify you as soon as this SKU is restocked.'
          )
        );
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Không thể gửi yêu cầu lúc này.', 'Could not save alert right now.'));
      }
    } finally {
      setRestockSubmitting(false);
    }
  };

  const handleReviewPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast(t('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.', 'Only JPG, PNG, or WebP images are supported.'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      showToast(t('Ảnh gốc quá lớn (tối đa 12MB).', 'Original photo must be under 12MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      // Auto-compress large mobile camera photos to crisp <= 1024px JPEG
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1024;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.82);
            setReviewPhotoDataUrl(compressed);
            setReviewPhotoPreview(compressed);
            return;
          }
        } catch {
          // fallback to raw
        }
        setReviewPhotoDataUrl(rawUrl);
        setReviewPhotoPreview(rawUrl);
      };
      img.onerror = () => {
        setReviewPhotoDataUrl(rawUrl);
        setReviewPhotoPreview(rawUrl);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const toggleReviewHelpful = (revId: string | number) => {
    const key = String(revId);
    setHelpfulReviewIds((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('roar_helpful_reviews_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch(`/api/products/${product.slug}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rating: reviewRating,
        comment: reviewComment,
        brewMethod: reviewBrewMethod,
        scoreBody,
        scoreAcidity,
        scoreAroma,
        scoreSweetness,
        photoDataUrl: reviewPhotoDataUrl || undefined,
      }),
    });
    const d = await res.json().catch(() => null);
    if (res.ok) {
      setReviewComment('');
      setReviewPhotoDataUrl('');
      setReviewPhotoPreview('');
      const pts = Number(d?.pointsAwarded || 0);
      showToast(
        pts > 0
          ? t(`Cảm ơn đánh giá kèm ảnh thực tế! Bạn nhận ngay +${pts} điểm ROAR.`, `Thank you for your photo review! You earned +${pts} ROAR points.`)
          : t('Cảm ơn đánh giá của bạn!', 'Thank you for your review!')
      );
      fetchProduct();
      if (pts > 0) refreshUser();
      setReviewFormOpen(false);
    } else {
      showToast(d?.error || t('Vui lòng đăng nhập để gửi đánh giá.', 'Please sign in to submit a review.'));
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-16 sm:pb-20 space-y-4 sm:space-y-6">
      <div className="hidden sm:flex flex-wrap items-center justify-between gap-3">
        <Link
          to={localePath(
            isGiftVoucher || isMerchandise
              ? '/shop?category=gift_voucher'
              : isGreen
                ? '/coffee/green-beans'
                : product.category === 'roasted_beans'
                  ? '/coffee/roasted-beans'
                  : product.category === 'drip_bag'
                    ? '/coffee/ca-phe-phin-giay'
                    : product.category === 'instant'
                      ? '/coffee/instant'
                      : product.category === 'nuts_snacks_cacao'
                        ? '/coffee/hat-do-an-nhe-cacao'
                        : product.category === 'pepper'
                          ? '/coffee/pepper'
                          : '/shop'
          )}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>
            {isGiftVoucher || isMerchandise
              ? t('Quay lại Quà Tặng & Merchandise', 'Back to Gifts & Merchandise')
              : isGreen
                ? t('Quay lại Ma trận Nhân xanh', 'Back to Green Coffee Matrix')
                : product.category === 'roasted_beans'
                  ? t('Quay lại Cà phê Hạt rang', 'Back to Roasted Coffee Beans')
                  : product.category === 'drip_bag'
                    ? t('Quay lại Cà phê phin giấy', 'Back to Drip Bag Coffee')
                    : product.category === 'instant'
                      ? t('Quay lại Cà phê Hòa tan', 'Back to Instant Coffee')
                      : product.category === 'nuts_snacks_cacao'
                        ? t('Quay lại Hạt, Đồ ăn nhẹ & Cacao', 'Back to Nuts, Snacks & Cacao')
                        : product.category === 'pepper'
                          ? t('Quay lại Tiêu Tây Nguyên', 'Back to Highland Pepper')
                          : t('Quay lại danh mục', 'Back to Shop')}
          </span>
        </Link>
        {(() => {
          const cats = resolveProductCategories(product);
          if (cats.length < 2) return null;
          return (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55">
                {t('Thuộc danh mục:', 'Categories:')}
              </span>
              {cats.map((ck) => {
                const meta = getProductCategoryMeta(ck);
                if (!meta) return null;
                return (
                  <Link
                    key={ck}
                    to={localePath(meta.route)}
                    className="px-2.5 py-1 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-semibold hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#0E1512] transition-colors"
                  >
                    {lang === 'en' ? meta.labelEn : meta.labelVi}
                  </Link>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Main Contiguous Purchase / Spec Module with Multi-Image Gallery */}
      {(() => {
        const gallery = getProductGallery({ ...product, image_key: effectiveImageKey });
        const safeIdx = activeImageIdx < gallery.length ? activeImageIdx : 0;
        const currentSlide = gallery[safeIdx];
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6 items-start">
            <div className="lg:col-span-5 space-y-2 sm:space-y-2.5 max-w-[500px] lg:max-w-none w-full mx-auto lg:mx-0 lg:sticky lg:top-24">
              <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 group">
                <div className="w-full h-full overflow-hidden">
                  <MediaImage
                    imageKey={currentSlide.imageKey}
                    alt={lang === 'vi' ? `${product.name_vi} — ${currentSlide.captionVi}` : `${product.name_en} — ${currentSlide.captionEn}`}
                    brandMark="top-left"
                    className={`w-full h-full object-cover transition-transform duration-500 ${currentSlide.imageClass || 'group-hover:scale-[1.02]'}`}
                  />
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 py-2.5 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    {(currentSlide.angleBadgeVi || currentSlide.angleBadgeEn) && (
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-[#C6A667] mb-0.5">
                        {lang === 'vi' ? currentSlide.angleBadgeVi : currentSlide.angleBadgeEn}
                      </span>
                    )}
                    <p className="text-[11px] sm:text-xs text-white/95 font-medium truncate">
                      {lang === 'vi' ? currentSlide.captionVi : currentSlide.captionEn}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] sm:text-[11px] text-[#C6A667] shrink-0 tabular-nums">
                    {safeIdx + 1} / {gallery.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                  aria-label="Previous product image"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImageIdx((i) => (i + 1) % gallery.length)}
                  aria-label="Next product image"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  {parsePackaging3DConfig(product.packaging_3d_json) && (
                    <button
                      type="button"
                      onClick={() => setViewer3DOpen(true)}
                      aria-label={t('Xem mô hình bao bì 3D 360 độ', 'Inspect 360-degree 3D packaging')}
                      className="h-8 sm:h-9 px-2.5 rounded-lg bg-[#091D14]/80 hover:bg-[#00552B] text-[#E8D5A8] hover:text-white border border-[#C6A667]/35 inline-flex items-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>3D 360°</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Expand gallery image"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Expand className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                </div>
              </div>

              {/* Multi-Angle Thumbnail Strip: shows Main + all 3+ additional shooting angles clearly */}
              {gallery.length > 1 && (
                <div
                  className={
                    gallery.length <= 4
                      ? 'grid grid-cols-4 gap-2'
                      : 'flex flex-nowrap gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-0.5'
                  }
                >
                  {gallery.map((slide, idx) => {
                    const isActive = idx === safeIdx;
                    const badge =
                      lang === 'vi'
                        ? slide.angleBadgeVi || (idx === 0 ? 'Góc chính' : `Góc ${idx + 1}`)
                        : slide.angleBadgeEn || (idx === 0 ? 'Front' : `Angle ${idx + 1}`);
                    return (
                      <button
                        key={`${slide.imageKey}-${slide.angleId || idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        aria-label={lang === 'vi' ? slide.captionVi : slide.captionEn}
                        className={`relative ${
                          gallery.length <= 4 ? 'w-full' : 'w-[23.5%] shrink-0 snap-start'
                        } aspect-[4/5] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                          isActive
                            ? 'border-[#00552B] dark:border-[#C6A667] ring-2 ring-[#00552B]/25 dark:ring-[#C6A667]/35 opacity-100'
                            : 'border-[#202020]/10 dark:border-white/10 opacity-80 hover:opacity-100 hover:border-[#00552B]/60 dark:hover:border-[#C6A667]/60'
                        }`}
                      >
                        <div className="w-full h-full overflow-hidden">
                          <MediaImage
                            imageKey={slide.imageKey}
                            alt={lang === 'vi' ? slide.captionVi : slide.captionEn}
                            className={`w-full h-full object-cover ${slide.imageClass || ''}`}
                          />
                        </div>
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-1.5 py-1 text-[9px] sm:text-[10px] font-medium text-white/95 truncate text-center">
                          {badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Subtle 3D Studio (only when configured in CMS) & AI Barista Lens strip */}
              {parsePackaging3DConfig(product.packaging_3d_json) && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#141F1A] border border-[#202020]/10 dark:border-white/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewer3DOpen(true)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>{t('Xoay bao bì 3D 360°', 'Inspect 360° 3D Packaging')}</span>
                  </button>
                  <Link
                    to={localePath('/ai-barista-lens')}
                    className="inline-flex items-center gap-1 font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Soi hạt / Crema AI', 'AI Barista Lens')}</span>
                  </Link>
                </div>
              )}

              {product.is_demo_data === 1 && (
                <div className="flex items-start gap-2 p-2.5 sm:p-3.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-[11px] sm:text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
                  <ShieldAlert className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
                  <span>
                    {t(
                      'Lưu ý minh bạch dữ liệu: Giá bán và tồn kho hiển thị là dữ liệu cấu hình phát triển; thông số kiểm định lô hàng (độ ẩm, tỷ trọng, lỗi, niên vụ) chỉ được công bố chính thức khi có chứng thư COA xác thực.',
                      'Data transparency notice: Pricing and stock reflect configurable development values; technical lot data (moisture, density, defects, harvest year) is published strictly upon verified COA.'
                    )}
                  </span>
                </div>
              )}

              {lightboxOpen && (
                <div
                  className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
                  onClick={() => setLightboxOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(false)}
                    aria-label="Close lightbox"
                    className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <div className="max-w-lg w-full space-y-3 mx-auto" onClick={(e) => e.stopPropagation()}>
                    <div className="aspect-[4/5] rounded-xl overflow-hidden bg-black">
                      <MediaImage
                        imageKey={currentSlide.imageKey}
                        alt={lang === 'vi' ? currentSlide.captionVi : currentSlide.captionEn}
                        brandMark="top-left"
                        className={`w-full h-full object-cover ${currentSlide.imageClass || ''}`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-white/85">
                      <span>{lang === 'vi' ? currentSlide.captionVi : currentSlide.captionEn}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveImageIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                          className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 cursor-pointer"
                        >
                          ← {t('Trước', 'Prev')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveImageIdx((i) => (i + 1) % gallery.length)}
                          className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 cursor-pointer"
                        >
                          {t('Tiếp', 'Next')} →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

        <div
          ref={buyBoxRef}
          className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-3.5 sm:p-5 lg:p-6 space-y-3.5 sm:space-y-4"
        >
          <div className="space-y-1 sm:space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#00552B] dark:text-[#C6A667] font-mono">
              <span>
                {t('Mã SP:', 'SKU:')} {effectiveSku}
                {product.sub_category && hasVolumeTiers ? ` (${product.sub_category})` : ''}
                {effectiveBarcode ? ` · GS1: ${effectiveBarcode}` : ''}
                {' · '}
                {localizeCoffeeType(product.coffee_type, lang)}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <CoffeeCompareButton product={product} compact />
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.slug)}
                  className="inline-flex items-center gap-1 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                >
                  <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${wished ? 'fill-[#00552B] dark:fill-[#C6A667] text-[#00552B] dark:text-[#C6A667]' : ''}`} />
                  <span>{wished ? t('Đã lưu', 'Saved') : t('Lưu lại', 'Wishlist')}</span>
                </button>
              </div>
            </div>
            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold leading-snug text-[#202020] dark:text-[#F1EFEA]">
              {lang === 'vi' ? product.name_vi : product.name_en}
            </h1>
            <p className="text-xs sm:text-sm text-[#00552B] dark:text-[#C6A667] font-medium leading-snug">
              {lang === 'vi' ? product.subtitle_vi : product.subtitle_en}
            </p>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 border-y border-[#202020]/10 dark:border-white/10 py-2.5 sm:py-3.5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-2 leading-tight">
                <span className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                  {formatPrice(effectiveUnitVnd, effectiveUnitUsd)}
                  {hasVolumeTiers && <span className="text-sm font-medium opacity-75"> / kg</span>}
                </span>
                {retailPackPricing && retailPackPricing.discountPct > 0 && (
                  <>
                    <span className="text-sm line-through text-[#202020]/45 dark:text-white/45 tabular-nums">
                      {formatPrice(baseUnitVnd, baseUnitUsd)}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                      -{retailPackPricing.discountPct}%
                    </span>
                  </>
                )}
              </div>
              {activeTier && (
                <div className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  {t('Mức áp dụng:', 'Active Tier:')} {lang === 'vi' ? activeTier.labelVi : activeTier.labelEn}
                </div>
              )}
              {!isGreen && !isGiftOrMerch && product.category !== 'pepper' && (() => {
                if (product.category === 'nuts_snacks_cacao') {
                  const gMatch = activeVariant.label.match(/(\d+(?:\.\d+)?)\s*g/i);
                  const boxMatch = activeVariant.label.match(/(\d+)\s*gói/i);
                  const grams = activeVariant.weightGrams || activeVariant.weightG || (gMatch ? Number(gMatch[1]) : 250);
                  const servings = boxMatch ? Math.max(1, Number(boxMatch[1])) : Math.max(1, Math.round(grams / 30));
                  const perServingVnd = Math.round(effectiveUnitVnd / servings);
                  const perServingUsd = Number((effectiveUnitUsd / servings).toFixed(2));
                  return (
                    <div className="flex items-center gap-1.5 text-xs text-[#00552B] dark:text-[#C6A667] font-medium pt-0.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {t(
                          `Khẩu phần gợi ý: ~${servings} lần dùng (${boxMatch ? '1 gói' : '30g'}/lần) · ${formatPrice(perServingVnd, perServingUsd)}/lần`,
                          `Est. Servings: ~${servings} servings · ${formatPrice(perServingVnd, perServingUsd)}/serving`
                        )}
                      </span>
                    </div>
                  );
                }
                let estCups = 0;
                if (hasVolumeTiers) {
                  estCups = 50; // 1kg / 20g
                } else if (product.category === 'drip_bag') {
                  if (activeVariant.packCount && activeVariant.packCount > 0) {
                    estCups = activeVariant.packCount;
                  } else {
                    const m = activeVariant.label.match(/(\d+)\s*(phin|bag|of)/i);
                    estCups = m ? Math.max(1, Number(m[1])) : 10;
                  }
                } else if (product.category === 'instant') {
                  const m = activeVariant.label.match(/(\d+)\s*(gói|stick|sachet|hộp|túi|x)/i);
                  estCups = m ? Math.max(1, Number(m[1])) : 10;
                } else {
                  const kgMatch = activeVariant.label.match(/(\d+(?:\.\d+)?)\s*kg/i);
                  const gMatch = activeVariant.label.match(/(\d+(?:\.\d+)?)\s*g/i);
                  const grams = kgMatch ? Number(kgMatch[1]) * 1000 : gMatch ? Number(gMatch[1]) : 250;
                  estCups = Math.max(1, Math.round(grams / 20));
                }
                const perCupVnd = Math.round(effectiveUnitVnd / estCups);
                const perCupUsd = Number((effectiveUnitUsd / estCups).toFixed(2));
                return (
                  <div className="flex items-center gap-1.5 text-xs text-[#00552B] dark:text-[#C6A667] font-medium pt-0.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t(
                        `Chi phí thực tế: ~${estCups} ly chuẩn · ${formatPrice(perCupVnd, perCupUsd)}/ly`,
                        `Est. Yield: ~${estCups} cups · ${formatPrice(perCupVnd, perCupUsd)}/cup`
                      )}
                    </span>
                  </div>
                );
              })()}
            </div>
            <span className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
              {product.inventory > 0
                ? t(`Tồn kho tham chiếu: ${product.inventory}${hasVolumeTiers ? ' kg' : ''}`, `Ref. Stock: ${product.inventory}${hasVolumeTiers ? ' kg' : ''}`)
                : t('Cấu hình theo đơn đặt hàng', 'Configurable on Request')}
            </span>
          </div>

          <p className="text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
            {lang === 'vi' ? product.description_vi : product.description_en}
          </p>

          {/* 5-Tier Kg Volume Pricing Table OR Standard Variants */}
          {hasVolumeTiers && product.pricing_tiers ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t('Bảng Giá 5 Mức Theo Số Lượng (kg)', '5-Tier Volume Pricing (per kg)')}
                </label>
                <span className="text-[11px] text-[#00552B] dark:text-[#C6A667]">
                  {t('Nhấp để chọn nhanh mức kg', 'Click any tier to apply')}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#202020]/12 dark:border-white/15">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">{t('Mức số lượng', 'Quantity Tier')}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">{t('Đơn giá / kg', 'Price / kg')}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">{t('Trạng thái', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#202020]/8 dark:divide-white/10">
                    {product.pricing_tiers.map((tier) => {
                      const isCurrent = activeTier?.minKg === tier.minKg;
                      return (
                        <tr
                          key={tier.minKg}
                          onClick={() => setQuantity(tier.minKg)}
                          className={`cursor-pointer transition-colors ${
                            isCurrent
                              ? 'bg-[#00552B]/10 dark:bg-[#00552B]/35 text-[#003D25] dark:text-[#C6A667] font-semibold'
                              : 'hover:bg-[#F8F5EF]/70 dark:hover:bg-white/5 text-[#202020]/85 dark:text-[#F1EFEA]/85'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono">{lang === 'vi' ? tier.labelVi : tier.labelEn}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                            {formatPrice(tier.priceVnd, tier.priceUsd)}/kg
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {isCurrent ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#00552B] text-white text-[10px] font-semibold">
                                <Check className="w-3 h-3" /> {t('Đang áp dụng', 'Active')}
                              </span>
                            ) : (
                              <span className="text-[11px] opacity-60">{t('Chọn mức này', 'Select')}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            product.variants.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                    {t('Quy cách & Biến thể', 'Select Packaging / Variant')}
                  </label>
                  {autoMatchedGrind && (
                    <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {t('✓ Tự chọn theo Hồ sơ Khẩu vị của bạn', '✓ Pre-selected from your Taste DNA')}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {product.variants.map((v, idx) => (
                    <button
                      key={v.sku || v.label}
                      type="button"
                      onClick={() => {
                        setSelectedVariantIdx(idx);
                        setAutoMatchedGrind(false);
                        if (v.imageKey) setActiveImageIdx(0);
                      }}
                      className={`min-h-[54px] px-3.5 py-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        idx === selectedVariantIdx
                          ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/6 dark:bg-[#00552B]/30 text-[#003D25] dark:text-[#C6A667] font-semibold'
                          : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/40'
                      }`}
                    >
                      <span className="block">{lang === 'en' && v.labelEn ? v.labelEn : localizeVariantLabel(v.label, lang)}</span>
                      <span className="flex items-center justify-between gap-2 font-mono text-[11px] opacity-80 tabular-nums mt-0.5">
                        <span>{formatPrice(v.priceVnd, v.priceUsd)}</span>
                        {v.sku && <span className="text-[10px] opacity-75">{v.sku}</span>}
                      </span>
                      {(v.shellNoteVi || v.shellNoteEn || typeof v.stock === 'number') && (
                        <span className="flex items-center justify-between gap-2 text-[10px] mt-1 opacity-75">
                          <span>{lang === 'en' ? (v.shellNoteEn || v.shellNoteVi || '') : (v.shellNoteVi || '')}</span>
                          {typeof v.stock === 'number' && (
                            <span className="font-mono tabular-nums">
                              {v.stock > 0 ? t(`Còn ${v.stock}`, `${v.stock} left`) : t('Hết hàng', 'Sold out')}
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}

          {/* Buy More Save More — 4-Tier Retail Volume Discount Selector */}
          {isRetailVolumeEligible && retailPackPricing && (
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-[#C6A667]/25 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#003D25] dark:text-[#F3D79B]">
                  {t('Mua nhiều giảm sâu (Tự động trừ giá)', 'Buy More Save More (Auto Discount)')}
                </span>
                {retailPackPricing.totalSavingsVnd > 0 ? (
                  <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {t('Đang tiết kiệm:', 'You save:')} {formatPrice(retailPackPricing.totalSavingsVnd)}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    {t('Chọn mốc để áp giá sỉ lẻ ngay', 'Tap a tier to apply instantly')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {RETAIL_PACK_DISCOUNT_TIERS.map((tier) => {
                  const active = retailPackPricing.tier.minQty === tier.minQty;
                  const tierUnitVnd = Math.round((baseUnitVnd * (100 - tier.discountPct)) / 100);
                  return (
                    <button
                      key={tier.minQty}
                      type="button"
                      onClick={() => setQuantity(tier.minQty)}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00552B] border-[#00552B] text-white'
                          : 'bg-white dark:bg-[#16221C] border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                        <span>{lang === 'vi' ? tier.labelVi : tier.labelEn}</span>
                        {tier.discountPct > 0 && (
                          <span className={active ? 'text-[#F3D79B]' : 'text-[#00552B] dark:text-[#C6A667]'}>
                            -{tier.discountPct}%
                          </span>
                        )}
                      </div>
                      <div className={`text-[11px] font-mono tabular-nums mt-0.5 ${active ? 'text-white/90' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'}`}>
                        {formatPrice(tierUnitVnd)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Purchase / B2B Actions */}
          {isGreen ? (
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setB2bType('sample_request');
                    setB2bOpen(true);
                  }}
                  className="py-3 px-4 bg-[#00552B] text-white text-sm font-semibold rounded hover:bg-[#003D25] cursor-pointer"
                >
                  {t('YÊU CẦU MẪU THỬ', 'REQUEST A SAMPLE')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setB2bType('green_quotation');
                    setB2bOpen(true);
                  }}
                  className="py-3 px-4 border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-sm font-semibold rounded hover:bg-[#00552B]/5 cursor-pointer"
                >
                  {t('YÊU CẦU BÁO GIÁ', 'REQUEST A QUOTATION')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleAdd(false)}
                className="w-full py-2.5 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-medium text-[#202020] dark:text-[#F1EFEA] rounded hover:bg-[#ece7dd] dark:hover:bg-white/10 cursor-pointer"
              >
                {t('Thêm mẫu / quy cách đã chọn vào giỏ B2B', 'Add Selected Variant to Order Cart')}
              </button>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              {hasVolumeTiers && (
                <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                      {t('Chọn nhanh số lượng kg:', 'Quick select kg:')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 5, 20, 50, 100].map((presetKg) => (
                        <button
                          key={presetKg}
                          type="button"
                          onClick={() => setQuantity(presetKg)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold border cursor-pointer transition-colors ${
                            quantity === presetKg
                              ? 'bg-[#00552B] text-white border-[#00552B]'
                              : 'bg-white dark:bg-[#16221C] border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                          }`}
                        >
                          {presetKg} kg
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
                    <div>
                      <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                        {t('Đơn giá áp dụng', 'Applied Unit Price')} ({activeTier ? (lang === 'vi' ? activeTier.labelVi : activeTier.labelEn) : '1 kg'})
                      </span>
                      <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(effectiveUnitVnd, effectiveUnitUsd)}/kg
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                        {t(`Tổng giá trị (${quantity} kg)`, `Order Total (${quantity} kg)`)}
                      </span>
                      <span className="font-mono font-bold text-base text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                        {formatPrice(effectiveUnitVnd * quantity, effectiveUnitUsd * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {isGiftVoucher && (
                <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/25 dark:border-[#C6A667]/35 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                      <Gift className="w-4 h-4" />
                      {t('Tặng Voucher điện tử qua SMS / Zalo / Email', 'Instant E-Voucher Gifting via SMS / Zalo / Email')}
                    </span>
                    <span className="text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60">
                      {t('Phí dịch vụ: Miễn phí', 'Service Fee: Free')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGiftModalMode('gift');
                        setGiftModalOpen(true);
                        if (voucherCatalog.length === 0) {
                          const p = new URLSearchParams({ category: 'gift_voucher' });
                          fetchProductsWithFallback(p).then(setVoucherCatalog).catch(() => {});
                        }
                      }}
                      className="py-3 px-4 bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{t('Tặng Voucher cho bạn bè', 'Send as a Gift')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGiftModalMode('self');
                        setGiftModalOpen(true);
                        if (voucherCatalog.length === 0) {
                          const p = new URLSearchParams({ category: 'gift_voucher' });
                          fetchProductsWithFallback(p).then(setVoucherCatalog).catch(() => {});
                        }
                      }}
                      className="py-3 px-4 border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#00552B]/8 cursor-pointer transition-colors"
                    >
                      {t('Mua E-Voucher cho tôi', 'Buy E-Voucher for Myself')}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="flex items-center border border-[#202020]/15 dark:border-white/15 rounded bg-white dark:bg-[#0E1512]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 text-sm font-medium cursor-pointer"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                    aria-label={t('Số lượng', 'Quantity')}
                    className="w-16 h-10 text-center text-sm font-semibold bg-transparent focus:outline-none tabular-nums"
                  />
                  {hasVolumeTiers && <span className="pr-2.5 text-xs font-mono opacity-60">kg</span>}
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="w-10 h-10 text-sm font-medium cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleAdd(false)}
                  className="flex-1 py-3 bg-[#00552B] text-white text-sm font-semibold rounded hover:bg-[#003D25] transition-colors cursor-pointer"
                >
                  {hasVolumeTiers
                    ? t(`Thêm ${quantity} kg vào giỏ`, `Add ${quantity} kg to Cart`)
                    : t('Thêm vào giỏ hàng', 'Add to Cart')}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleAdd(true)}
                  className="py-2.5 bg-[#202020] dark:bg-[#C6A667] text-white dark:text-[#111111] text-xs font-semibold rounded hover:bg-black dark:hover:bg-[#d4b67a] cursor-pointer"
                >
                  {t('Mua ngay', 'Buy Now')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setB2bType('wholesale_partner');
                    setB2bOpen(true);
                  }}
                  className="py-2.5 border border-[#202020]/20 dark:border-white/20 text-[#202020] dark:text-[#F1EFEA] text-xs font-medium rounded hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                >
                  {t('Yêu cầu giá sỉ / HORECA', 'Wholesale Inquiry')}
                </button>
              </div>

              {/* Freeship Add-on Booster ("Mua Kèm Chạm Freeship") */}
              {!isGreen && !isGiftVoucher && (() => {
                const shipCalc = calculateShippingFee(cartSubtotalVnd, settings);
                const freeShipTarget = shipCalc.freeThresholdVnd || 500000;
                const projectedTotal = cartSubtotalVnd + effectiveUnitVnd * quantity;
                const remainingForFreeShip = Math.max(0, freeShipTarget - projectedTotal);
                const progressPct = Math.min(100, Math.round((projectedTotal / freeShipTarget) * 100));
                const cartProductIds = new Set(cart.map((c) => c.productId));
                const pool = [...(pairingMatch ? [pairingMatch] : []), ...related].filter(
                  (item, idx, arr) =>
                    item.id !== product.id &&
                    item.category !== 'green_bean' &&
                    item.category !== 'gift_voucher' &&
                    !cartProductIds.has(item.id) &&
                    arr.findIndex((x) => x.id === item.id) === idx
                );
                const addons = pool
                  .sort((a, b) => {
                    const pa = a.variants?.[0]?.priceVnd ?? a.price_vnd;
                    const pb = b.variants?.[0]?.priceVnd ?? b.price_vnd;
                    if (remainingForFreeShip > 0) {
                      return Math.abs(pa - remainingForFreeShip) - Math.abs(pb - remainingForFreeShip);
                    }
                    return pa - pb;
                  })
                  .slice(0, 2);

                if (addons.length === 0 && remainingForFreeShip === 0) return null;

                return (
                  <div className="rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/25 bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#003D25] dark:text-[#E8D5A8] inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        {remainingForFreeShip > 0
                          ? t(
                              `Thêm ${formatPrice(remainingForFreeShip)} nữa để Freeship 0₫`,
                              `Add ${formatPrice(remainingForFreeShip)} more for Free Shipping`
                            )
                          : t('Đơn dự kiến đã đạt Freeship 0₫ toàn quốc', 'Projected order unlocks Free Shipping')}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {addons.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                        {addons.map((addon) => {
                          const v0 = addon.variants?.[0];
                          const addonVnd = v0?.priceVnd ?? addon.price_vnd;
                          const addonUsd = v0?.priceUsd ?? addon.price_usd;
                          const addonSku = v0?.sku || addon.sku;
                          const addonLabel = v0?.label || '250g';
                          return (
                            <div
                              key={`fs-addon-${addon.id}`}
                              className="flex items-center gap-2.5 p-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/8 dark:border-white/10"
                            >
                              <div className="w-10 h-10 rounded-md overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512] shrink-0">
                                <MediaImage
                                  imageKey={v0?.imageKey || addon.image_key}
                                  alt={lang === 'vi' ? addon.name_vi : addon.name_en}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11.5px] font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                                  {lang === 'vi' ? addon.name_vi : addon.name_en}
                                </p>
                                <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                                  {formatPrice(addonVnd)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  addToCart({
                                    productId: addon.id,
                                    slug: addon.slug,
                                    sku: addonSku,
                                    nameVi: addon.name_vi,
                                    nameEn: addon.name_en,
                                    variantLabel: addonLabel,
                                    unitPriceVnd: addonVnd,
                                    unitPriceUsd: addonUsd,
                                    category: addon.category,
                                    quantity: 1,
                                    imageKey: v0?.imageKey || addon.image_key,
                                  });
                                  showToast(
                                    t(
                                      `Đã thêm "${addon.name_vi}" vào giỏ!`,
                                      `Added "${addon.name_en}" to cart!`
                                    )
                                  );
                                }}
                                className="px-2.5 py-1.5 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                                <span>{t('Thêm', 'Add')}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Live Roast Dispatch & Regional Delivery ETA Box */}
              {!isGreen && !isGiftVoucher && (() => {
                const now = new Date();
                const cutoffBefore14 = now.getHours() < 14;
                const formatShortDate = (daysAhead: number) => {
                  const d = new Date(now.getTime() + daysAhead * 86400000);
                  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
                };
                const dispatchOffset = cutoffBefore14 ? 0 : 1;
                const dispatchTextVi = cutoffBefore14
                  ? `Rang & đóng gói hôm nay (${formatShortDate(0)})`
                  : `Rang mẻ sáng mai (${formatShortDate(1)})`;
                const dispatchTextEn = cutoffBefore14
                  ? `Roasted & packed today (${formatShortDate(0)})`
                  : `Fresh morning roast tomorrow (${formatShortDate(1)})`;

                const etaConfig = {
                  hcm: {
                    labelVi: 'TP.HCM',
                    labelEn: 'HCMC',
                    windowVi: `Nhận hàng ${formatShortDate(dispatchOffset)} – ${formatShortDate(dispatchOffset + 1)} (Hỏa tốc 2h–24h)`,
                    windowEn: `Arrives ${formatShortDate(dispatchOffset)} – ${formatShortDate(dispatchOffset + 1)} (Express 2–24h)`,
                  },
                  hn: {
                    labelVi: 'Hà Nội',
                    labelEn: 'Hanoi',
                    windowVi: `Nhận hàng ${formatShortDate(dispatchOffset + 2)} – ${formatShortDate(dispatchOffset + 3)} (2–3 ngày)`,
                    windowEn: `Arrives ${formatShortDate(dispatchOffset + 2)} – ${formatShortDate(dispatchOffset + 3)} (2–3 days)`,
                  },
                  other: {
                    labelVi: 'Toàn quốc',
                    labelEn: 'Nationwide',
                    windowVi: `Nhận hàng ${formatShortDate(dispatchOffset + 2)} – ${formatShortDate(dispatchOffset + 4)} (2–4 ngày)`,
                    windowEn: `Arrives ${formatShortDate(dispatchOffset + 2)} – ${formatShortDate(dispatchOffset + 4)} (2–4 days)`,
                  },
                }[etaRegion];

                return (
                  <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#003D25] dark:text-[#F3D79B] inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t(dispatchTextVi, dispatchTextEn)}</span>
                      </p>
                      <div className="inline-flex items-center rounded-lg border border-[#202020]/12 dark:border-white/12 p-0.5 bg-[#F8F5EF] dark:bg-[#0E1512]">
                        {(['hcm', 'hn', 'other'] as const).map((regionKey) => {
                          const active = etaRegion === regionKey;
                          const label =
                            regionKey === 'hcm'
                              ? t('TP.HCM', 'HCMC')
                              : regionKey === 'hn'
                              ? t('Hà Nội', 'Hanoi')
                              : t('Tỉnh khác', 'Other');
                          return (
                            <button
                              key={regionKey}
                              type="button"
                              onClick={() => setEtaRegion(regionKey)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#00552B] text-white'
                                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#202020]/80 dark:text-[#F1EFEA]/80 pt-1.5 border-t border-[#202020]/8 dark:border-white/8">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Truck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t(etaConfig.windowVi, etaConfig.windowEn)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#00552B] dark:text-[#C6A667]">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{t('Đổi trả 7 ngày · Van 1 chiều', '7-day guarantee · 1-way valve')}</span>
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Back-in-Stock / Fresh Batch Alert Box */}
              {(effectiveVariantStock <= 0 || restockOpen) ? (
                <form
                  onSubmit={handleRestockSubmit}
                  className="rounded-xl border border-[#C6A667]/45 bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#003D25] dark:text-[#F3D79B] inline-flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>
                        {effectiveVariantStock <= 0
                          ? t('Tạm hết hàng — Đăng ký báo ngay khi về kho', 'Out of stock — Get notified on restock')
                          : t('Nhận thông báo khi có mẻ rang / lô hàng mới nhất', 'Get notified for the next fresh roast / restock')}
                      </span>
                    </p>
                    {effectiveVariantStock > 0 && (
                      <button
                        type="button"
                        onClick={() => setRestockOpen(false)}
                        className="text-[11px] text-[#202020]/55 dark:text-white/55 hover:underline cursor-pointer"
                      >
                        {t('Thu gọn', 'Hide')}
                      </button>
                    )}
                  </div>
                  {restockSaved ? (
                    <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
                      {t('✓ Đã ghi nhận yêu cầu báo hàng cho SKU ', '✓ Alert registered for SKU ')}
                      <span className="font-mono font-bold">{effectiveSku}</span>.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={restockName}
                        onChange={(e) => setRestockName(e.target.value)}
                        placeholder={user?.fullName || t('Tên của bạn', 'Your name')}
                        className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                      />
                      <input
                        type="tel"
                        value={restockPhone}
                        onChange={(e) => setRestockPhone(e.target.value)}
                        placeholder={user?.phone || t('SĐT Zalo / SMS *', 'Phone / Zalo *')}
                        className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                      />
                      <button
                        type="submit"
                        disabled={restockSubmitting}
                        className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                      >
                        {restockSubmitting ? t('Đang lưu...', 'Saving...') : t('Báo tôi khi có hàng', 'Notify Me')}
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setRestockOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>
                    {effectiveVariantStock <= 15
                      ? t(`Chỉ còn ${effectiveVariantStock} sản phẩm · Đăng ký nhắc mẻ mới / đặt giữ kho`, `Only ${effectiveVariantStock} left · Request fresh batch / restock alert`)
                      : t('Đăng ký nhận thông báo mẻ rang mới / nhập hàng số lượng lớn', 'Subscribe for fresh batch / bulk restock alerts')}
                  </span>
                </button>
              )}

              {/* 1-Tap Wax-Seal Digital Coffee Invite */}
              {!isGreen && (
                <button
                  type="button"
                  disabled={sendingWaxGift}
                  onClick={async () => {
                    if (!product) return;
                    setSendingWaxGift(true);
                    try {
                      const prodTitle = lang === 'vi' ? product.name_vi : product.name_en;
                      const created = await createWaxSealGiftCard({
                        senderName: user?.fullName || t('Người bạn ROAR', 'ROAR Friend'),
                        recipientName: t('Người bạn thân mến', 'Dear Friend'),
                        message: t(
                          `Mời bạn thưởng thức ${prodTitle} từ ROAR COFFEE® — kèm mã ưu đãi để trải nghiệm hương vị chuẩn gu Tây Nguyên nhé!`,
                          `Treating you to ${prodTitle} by ROAR COFFEE® — unwrap this golden wax seal for your personal tasting code!`
                        ),
                        cardTheme: 'gold',
                        voucherCode: 'ROARWELCOME',
                        giftSummaryVi: `Thiệp mời thưởng thức ${product.name_vi} · Mã ROARWELCOME`,
                        giftSummaryEn: `Tasting invite for ${product.name_en} · Code ROARWELCOME`,
                        productSlugs: [product.slug],
                        audioMood: 'highland',
                      });
                      const giftPath = localePath(`/gift/${created.card.giftToken}`);
                      const fullUrl =
                        typeof window !== 'undefined'
                          ? `${window.location.origin}${giftPath}`
                          : `https://roarcoffee.vn${giftPath}`;
                      try {
                        await navigator.clipboard.writeText(fullUrl);
                        showToast(t('Đã tạo & chép link Thiệp Sáp Vàng mời bạn 1 ly này!', 'Golden Wax-Seal gift link copied!'));
                      } catch {
                        showToast(t('Đã tạo Thiệp Sáp Vàng — đang mở thiệp...', 'Wax-Seal gift card created!'));
                      }
                      navigate(giftPath);
                    } finally {
                      setSendingWaxGift(false);
                    }
                  }}
                  className="w-full py-2.5 px-3.5 rounded-lg border border-[#C6A667]/50 bg-[#C6A667]/12 hover:bg-[#C6A667]/22 text-[#6E5118] dark:text-[#E5C989] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {sendingWaxGift
                      ? t('Đang niêm phong Thiệp Sáp Vàng...', 'Sealing Golden Wax Card...')
                      : t('Mời bạn 1 ly này (Tạo Thiệp Sáp Vàng 1 chạm)', 'Treat a Friend to This Cup (1-Tap Wax Seal)')}
                  </span>
                </button>
              )}

              {/* Subscription & Live Roast Batch Traceability Cards */}
              {!isGreen && !isGiftVoucher && (
                <div className="space-y-2.5">
                  <Link
                    to={localePath(`/subscriptions?product=${product.slug}`)}
                    className="w-full py-2.5 px-3.5 rounded-xl border border-[#00552B]/35 dark:border-[#C6A667]/40 bg-[#00552B]/5 dark:bg-[#C6A667]/10 flex items-center justify-between gap-2 text-xs hover:bg-[#00552B]/10 transition"
                  >
                    <span className="flex items-center gap-2 font-semibold text-[#00552B] dark:text-[#C6A667]">
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      {t('Giao định kỳ 14–45 ngày · Giảm ngay đến 15% + Freeship', 'Subscribe every 14–45 days · Save up to 15% + Free Shipping')}
                    </span>
                    <span className="font-mono text-[11px] shrink-0 text-[#00552B] dark:text-[#C6A667]">→</span>
                  </Link>

                  {latestBatch && (
                    <Link
                      to={localePath(`/trace/${latestBatch.batch_code}`)}
                      className="w-full py-2.5 px-3.5 rounded-xl border border-[#202020]/12 dark:border-white/12 bg-white dark:bg-[#131D19] flex items-center justify-between gap-2 text-xs hover:border-[#00552B] transition"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t('Mẻ rang mới nhất:', 'Latest Roast Lot:')} #{latestBatch.batch_code} ({latestBatch.roast_date})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#202020]/70 dark:text-white/70 truncate mt-0.5">
                          {lang === 'vi' ? latestBatch.freshnessLabelVi : latestBatch.freshnessLabelEn} · SCA {Number(latestBatch.cupping_score || 85).toFixed(1)}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0">
                        {t('Xem biểu đồ →', 'Roast curve →')}
                      </span>
                    </Link>
                  )}
                </div>
              )}

              {/* Game-to-Order Voucher & Bonus Play Perk */}
              {(() => {
                const claim = activeGameClaims.find((c) => c.promo_code);
                return (
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-[#C6A667]/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {claim ? (
                      <>
                        <div className="flex items-center gap-2 min-w-0">
                          <Tag className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                          <span className="truncate text-[#202020] dark:text-[#F1EFEA]">
                            {t('Có sẵn mã Game:', 'Game Voucher:')}{' '}
                            <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{claim.promo_code}</strong>{' '}
                            <span className="opacity-70">({lang === 'en' ? claim.reward_label_en : claim.reward_label_vi})</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingVoucherCode(claim.promo_code);
                            showToast(t(`Đã gắn mã ${claim.promo_code} vào giỏ hàng`, `Queued ${claim.promo_code} for cart`));
                          }}
                          className={`px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            pendingVoucherCode === claim.promo_code
                              ? 'bg-[#00552B] text-white'
                              : 'bg-[#00552B]/12 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667]'
                          }`}
                        >
                          {pendingVoucherCode === claim.promo_code ? t('Đã gắn mã', 'Applied') : t('Dùng mã này', 'Use Code')}
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[#202020]/75 dark:text-[#F1EFEA]/75 min-w-0 truncate">
                          <Gamepad2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                          <span className="truncate">
                            {t('Đặt đơn từ 100k nhận +40 điểm ROAR (+2 lượt chơi Mini-Game)', 'Orders 100k+ earn +40 Play Points (+2 Mini-Game plays)')}
                          </span>
                        </span>
                        <Link
                          to={localePath('/play')}
                          className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
                        >
                          {t('Săn mã →', 'Win Code →')}
                        </Link>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Share Product Links (Mobile & Desktop Responsive) */}
          {(() => {
            const productUrl = buildCanonicalShareUrl(localePath(`/product/${product.slug}`));
            const productName = lang === 'vi' ? product.name_vi : product.name_en;
            const productPriceLabel = formatPrice(effectiveUnitVnd, effectiveUnitUsd);
            const sharePayload = {
              url: productUrl,
              title: `${productName} — ROAR COFFEE®`,
              text:
                lang === 'vi'
                  ? `Khám phá ${productName} (${productPriceLabel}) tại ROAR COFFEE®`
                  : `Discover ${productName} (${productPriceLabel}) at ROAR COFFEE®`,
              hashtags: ['ROARCOFFEE', 'CaPheVietNam', 'SpecialtyCoffee'],
            };

            return (
              <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10">
                <SocialShareBar
                  lang={lang}
                  label={t('Chia sẻ sản phẩm', 'Share Product')}
                  payload={sharePayload}
                  onNotify={(msg) => {
                    setLinkCopied(true);
                    showToast(msg);
                    window.setTimeout(() => setLinkCopied(false), 2500);
                  }}
                />
                {linkCopied && (
                  <p className="mt-1.5 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                    {t('Đã sao chép nội dung chia sẻ!', 'Share info copied!')}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Inline Coffee × Nuts & Cacao Pairing Cross-Sell (-10% ROARCOMBO10) */}
          {pairingMatch && !isGreen && !isGiftOrMerch && (() => {
            const pairVar = pairingMatch.variants?.[0] || {
              label: 'Standard',
              priceVnd: pairingMatch.price_vnd,
              priceUsd: pairingMatch.price_usd,
            };
            const combinedVnd = effectiveUnitVnd + pairVar.priceVnd;
            const discountedVnd = Math.round(combinedVnd * 0.9);
            const saveVnd = combinedVnd - discountedVnd;
            return (
              <div className="mt-3 p-3.5 rounded-xl bg-gradient-to-br from-[#F8F5EF] to-[#F3ECD9]/75 dark:from-[#0E1512] dark:to-[#192820] border border-[#C6A667]/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    <Nut className="w-3.5 h-3.5" />
                    {t('Ghép Cặp Chuẩn Gu · Giảm 10% (ROARCOMBO10)', 'Perfect Pairing · Save 10% (ROARCOMBO10)')}
                  </span>
                  <Link
                    to={localePath('/ghep-cap-ca-phe-hat')}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                  >
                    {t('Phòng ghép cặp →', 'Pairing Lab →')}
                  </Link>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to={localePath(`/product/${pairingMatch.slug}`)}
                    className="w-14 h-14 rounded-lg overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] shrink-0"
                  >
                    <MediaImage
                      imageKey={pairingMatch.image_key}
                      alt={lang === 'vi' ? pairingMatch.name_vi : pairingMatch.name_en}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1">
                      + {lang === 'vi' ? pairingMatch.name_vi : pairingMatch.name_en}
                    </p>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-1 mt-0.5">
                      {lang === 'vi' ? pairingMatch.tasting_notes_vi || pairingMatch.subtitle_vi : pairingMatch.tasting_notes_en || pairingMatch.subtitle_en}
                    </p>
                    <div className="flex flex-wrap items-baseline gap-2 mt-1">
                      <span className="text-xs font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(discountedVnd)}
                      </span>
                      <span className="text-[11px] line-through opacity-50 font-mono tabular-nums">
                        {formatPrice(combinedVnd)}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#00552B]/12 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#F3D79B]">
                        -{formatPrice(saveVnd)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart({
                        productId: product.id,
                        slug: product.slug,
                        sku: effectiveSku,
                        nameVi: product.name_vi,
                        nameEn: product.name_en,
                        variantLabel: activeVariant.label,
                        unitPriceVnd: effectiveUnitVnd,
                        unitPriceUsd: effectiveUnitUsd,
                        category: product.category,
                        quantity: 1,
                        imageKey: effectiveImageKey,
                      });
                      addToCart({
                        productId: pairingMatch.id,
                        slug: pairingMatch.slug,
                        sku: pairVar.sku || pairingMatch.sku,
                        nameVi: pairingMatch.name_vi,
                        nameEn: pairingMatch.name_en,
                        variantLabel: pairVar.label,
                        unitPriceVnd: pairVar.priceVnd,
                        unitPriceUsd: pairVar.priceUsd,
                        category: pairingMatch.category,
                        quantity: 1,
                        imageKey: pairVar.imageKey || pairingMatch.image_key,
                      });
                      setPendingVoucherCode('ROARCOMBO10');
                      showToast(
                        t(
                          'Đã thêm cả cặp vào giỏ & tự động áp mã ROARCOMBO10 (-10%)!',
                          'Added both paired items & applied ROARCOMBO10 (-10%)!'
                        )
                      );
                    }}
                    className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    {t('Thêm cả cặp', 'Add Pair')}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Technical / Spec Details */}
          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5 text-xs">
            {effectiveBarcode && (
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                    <ScanBarcode className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Mã vạch chuẩn GS1 Việt Nam (EAN-13)', 'Official GS1 Vietnam Barcode (EAN-13)')}</span>
                  </div>
                  <p className="font-mono text-xs font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                    {effectiveBarcode} <span className="font-normal opacity-65">· {effectiveSku}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await copyShareText(effectiveBarcode);
                        setBarcodeCopied(true);
                        showToast(t(`Đã chép mã GS1: ${effectiveBarcode}`, `Copied GS1 code: ${effectiveBarcode}`));
                        window.setTimeout(() => setBarcodeCopied(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] hover:border-[#00552B] text-[11px] font-semibold cursor-pointer"
                    >
                      {barcodeCopied ? <Check className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> : <Copy className="w-3 h-3" />}
                      <span>{barcodeCopied ? t('Đã chép', 'Copied') : t('Chép mã GS1', 'Copy GS1')}</span>
                    </button>
                    <Link
                      to={localePath('/bo-suu-tap-linh-vat')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{t('Dùng mã gói khui Hộp Mù →', 'Redeem Pack in Blind-Box →')}</span>
                    </Link>
                  </div>
                </div>
                <Ean13BarcodeSvg
                  code={effectiveBarcode}
                  height={42}
                  className="w-[178px] shrink-0 border border-[#202020]/12 shadow-xs"
                />
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {isMerchandise
                  ? t('Chất liệu & Hoàn thiện', 'Material & Finish')
                  : isGiftVoucher
                    ? t('Phạm vi áp dụng', 'Redemption Scope')
                    : t('Thông tin phối trộn', 'Blend Information')}
              </span>
              <span className="font-medium text-right">{lang === 'vi' ? product.blend_summary_vi : product.blend_summary_en}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {isMerchandise
                  ? t('Thông số & Quy cách', 'Specs & Sizing')
                  : isGiftVoucher
                    ? t('Hình thức phát hành', 'Delivery Format')
                    : t('Hồ sơ rang / Chế biến', 'Roast / Process')}
              </span>
              <span className="font-medium text-right">{lang === 'vi' ? product.roast_profile_vi : product.roast_profile_en}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {isMerchandise
                  ? t('Điểm nổi bật & Ứng dụng', 'Highlights & Use')
                  : isGiftVoucher
                    ? t('Ưu điểm quà tặng', 'Gifting Highlights')
                    : t('Ghi chú thử nếm', 'Tasting Notes')}
              </span>
              <span className="font-medium text-right">{lang === 'vi' ? product.tasting_notes_vi : product.tasting_notes_en}</span>
            </div>
            {isMerchandise ? (
              <div className="flex justify-between gap-4 items-center">
                <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {t('Thương hiệu & Bảo hành', 'Brand & Warranty')}
                </span>
                <span className="font-medium text-right text-[#00552B] dark:text-[#C6A667]">
                  {t('ROAR COFFEE® Chính Hãng · Đổi mới 7 ngày lỗi NSX', 'Official ROAR COFFEE® · 7-Day Replacement')}
                </span>
              </div>
            ) : !isGiftVoucher ? (
              <div className="flex justify-between gap-4 items-center">
                <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Phương pháp pha gợi ý', 'Recommended Brewing')}</span>
                <span className="font-medium text-right flex flex-wrap items-center justify-end gap-2">
                  <span>{product.brewing_methods.map((m) => localizeBrewingMethod(m, lang)).join(' · ')}</span>
                  {!isGreen && product.category !== 'pepper' && (
                    <Link
                      to={localePath('/brewing-handbook')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                    >
                      <Clock className="w-3 h-3" />
                      <span>{t('Mở đồng hồ pha', 'Brew Timer →')}</span>
                    </Link>
                  )}
                </span>
              </div>
            ) : null}
            {(isGreen || hasVolumeTiers) && (
              <>
                {product.screen_size && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Kích thước sàng / Phẩm cấp', 'Screen Size / Grade')}</span>
                    <span className="font-medium text-right">{product.screen_size}{product.sub_category ? ` · ${product.sub_category}` : ''}</span>
                  </div>
                )}
                {product.origin_region && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Vùng trồng', 'Origin Region')}</span>
                    <span className="font-medium text-right">{product.origin_region}</span>
                  </div>
                )}
                {isGreen && (
                  <>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Niên vụ', 'Harvest Year')}</span>
                      <span className="font-medium text-right">{product.harvest_year}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Độ ẩm / Tỷ trọng / Lỗi', 'Moisture / Density / Defects')}</span>
                      <span className="font-medium text-right">{product.moisture_content} · {product.density}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Số lượng đặt tối thiểu (MOQ)', 'Minimum Order Quantity')}</span>
                  <span className="font-medium text-right">{product.moq}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
        );
      })()}

      {!isGiftOrMerch &&
        (product.category === 'roasted_beans' ||
          product.category === 'roasted' ||
          String(product.category) === 'signature_reserve' ||
          product.slug.includes('espresso') ||
          hasVolumeTiers) && (
          <CafeMarginCalculator product={product} />
        )}

      {/* Dedicated Brewing Guideline & Tasting Notes for Roasted Coffee Lines */}
      <RoastedGuidelineTastingCard product={product} />

      {/* Rich Brand-Grade Product Dossier (Story, Sensory Profile, Ingredients, Nutrition, Brewing & Specs) */}
      <ProductRichDetailSection product={product} />

      {/* Customer Reviews with Real Photos & 4-Axis Sensory Profile (Compact) */}
      <section className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
        <ScrollReveal variant="header" className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
              {t('Đánh giá thực tế & Cảm quan 4 trục từ Khách hàng', 'Verified Photo Reviews & 4-Axis Sensory Profile')}
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
              {t(
                'Đính kèm ảnh tách cà phê thật bạn tự pha để nhận ngay +30 điểm ROAR.',
                'Attach a real photo of your brew to earn +30 ROAR Loyalty Points.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {reviews.length > 0 && (
              <div className="text-right font-mono tabular-nums">
                <p className="text-lg font-bold text-[#00552B] dark:text-[#C6A667] leading-none">
                  {(reviews.reduce((s, r) => s + Number(r.rating || 5), 0) / reviews.length).toFixed(1)} ★
                </p>
                <p className="text-[11px] text-[#202020]/60 dark:text-white/60 mt-0.5">
                  {reviews.length} {t('đánh giá', 'reviews')}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setReviewFormOpen((prev) => !prev)}
              aria-expanded={reviewFormOpen}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>
                {reviewFormOpen
                  ? t('Đóng biểu mẫu', 'Hide Form')
                  : t('Viết đánh giá (+30 điểm)', 'Write Review (+30 pts)')}
              </span>
            </button>
          </div>
        </ScrollReveal>

        {/* Aggregate Community 4-Axis Sensory Bars & Photo Strip */}
        {reviews.length > 0 && (() => {
          const avg = (key: string) =>
            reviews.reduce((sum, r) => sum + Number(r[key] || 4), 0) / reviews.length;
          const photos = reviews.filter((r) => typeof r.photo_url === 'string' && r.photo_url.length > 0);
          return (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10">
              <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: t('Độ đậm (Body)', 'Body'), val: avg('score_body') },
                  { label: t('Chua thanh', 'Acidity'), val: avg('score_acidity') },
                  { label: t('Hương thơm', 'Aroma'), val: avg('score_aroma') },
                  { label: t('Hậu ngọt', 'Sweetness'), val: avg('score_sweetness') },
                ].map((axis) => (
                  <div key={axis.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#202020]/80 dark:text-white/80">{axis.label}</span>
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {axis.val.toFixed(1)}/5
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#00552B] dark:bg-[#C6A667] rounded-full"
                        style={{ width: `${Math.min(100, Math.round((axis.val / 5) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {photos.length > 0 && (
                <div className="md:col-span-5 flex items-center gap-2 overflow-x-auto">
                  {photos.slice(0, 6).map((rev) => (
                    <button
                      type="button"
                      key={`thumb-${rev.id}`}
                      onClick={() => setReviewLightboxImg(rev.photo_url)}
                      className="w-12 h-12 rounded-lg overflow-hidden border border-[#202020]/15 dark:border-white/15 shrink-0 cursor-pointer hover:opacity-90"
                    >
                      <img src={rev.photo_url} alt={rev.author_name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Compact Collapsible 2-Column Review Form */}
        {reviewFormOpen && (
          <form onSubmit={submitReview} className="bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 sm:p-4 rounded-xl border border-[#202020]/10 dark:border-white/10 space-y-3">
            {!user && (
              <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                {t('Vui lòng ', 'Please ')}
                <Link to={localePath('/account')} className="text-[#00552B] dark:text-[#C6A667] underline font-medium">
                  {t('đăng nhập tài khoản thành viên', 'sign in')}
                </Link>
                {t(' để gửi đánh giá & nhận +30 điểm.', ' to submit a review & earn +30 pts.')}
              </p>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
              <div className="lg:col-span-6 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="space-y-1">
                    <span className="text-[#202020]/70 dark:text-white/70 block text-[11px]">{t('Chấm sao thực tế', 'Your Star Rating')}</span>
                    <div className="flex items-center gap-1 py-1">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => setReviewRating(starVal)}
                          aria-label={`${starVal} stars`}
                          className="p-0.5 cursor-pointer transition-transform hover:scale-110"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              starVal <= reviewRating
                                ? 'text-[#C6A667] fill-[#C6A667]'
                                : 'text-[#202020]/20 dark:text-white/20'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-1.5 font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                        {reviewRating}.0
                      </span>
                    </div>
                  </div>
                  <label className="space-y-1">
                    <span className="text-[#202020]/70 dark:text-white/70 block text-[11px]">{t('Cách pha của bạn', 'Brew Method')}</span>
                    <select
                      value={reviewBrewMethod}
                      onChange={(e) => setReviewBrewMethod(e.target.value)}
                      className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg px-2 py-1.5 text-xs"
                    >
                      <option value="Pha Nóng (Hòa Tan)">{t('Pha Nóng (Hòa Tan)', 'Hot Instant Brew')}</option>
                      <option value="Pha Đá (Hòa Tan)">{t('Pha Đá (Hòa Tan)', 'Iced Instant Brew')}</option>
                      <option value="Phin Truyền Thống">Phin Truyền Thống</option>
                      <option value="Espresso Máy">Espresso Máy</option>
                      <option value="Pour-Over / V60">Pour-Over / V60</option>
                      <option value="Cold Brew">Cold Brew</option>
                      <option value="Moka Pot / Pha Sữa">Moka Pot / Pha Sữa</option>
                    </select>
                  </label>
                </div>

                {/* 4-Axis Sensory Sliders */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  {[
                    { label: t('Độ đậm (Body)', 'Body'), value: scoreBody, set: setScoreBody },
                    { label: t('Chua thanh', 'Acidity'), value: scoreAcidity, set: setScoreAcidity },
                    { label: t('Hương thơm', 'Aroma'), value: scoreAroma, set: setScoreAroma },
                    { label: t('Hậu ngọt', 'Sweetness'), value: scoreSweetness, set: setScoreSweetness },
                  ].map((s) => (
                    <label key={s.label} className="space-y-0.5">
                      <div className="flex justify-between">
                        <span className="text-[#202020]/75 dark:text-white/75">{s.label}</span>
                        <span className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">{s.value}/5</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={s.value}
                        onChange={(e) => s.set(Number(e.target.value))}
                        className="w-full accent-[#00552B] h-1.5"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-2.5">
                <textarea
                  required
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={t('Chia sẻ cảm nhận hương vị, độ tươi hạt và tỷ lệ pha của bạn...', 'Share your tasting notes, bean freshness, and brew ratio...')}
                  className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex-1 min-w-[180px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#00552B]/35 dark:border-[#C6A667]/40 bg-white dark:bg-[#16221C] text-xs cursor-pointer hover:border-[#00552B]">
                    <Camera className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span className="text-[#00552B] dark:text-[#C6A667] font-medium truncate">
                      {reviewPhotoPreview
                        ? t('Đổi ảnh đã chọn', 'Change photo')
                        : t('Đính kèm ảnh (+30 điểm)', 'Attach photo (+30 pts)')}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleReviewPhotoChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!user}
                    className="px-4 py-2 bg-[#00552B] text-white text-xs font-semibold rounded-lg hover:bg-[#003D25] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {t('Gửi đánh giá', 'Submit Review')}
                  </button>
                </div>

                {reviewPhotoPreview && (
                  <div className="relative inline-block">
                    <img
                      src={reviewPhotoPreview}
                      alt="Preview"
                      className="w-14 h-14 rounded-lg object-cover border border-[#202020]/15 dark:border-white/15"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setReviewPhotoDataUrl('');
                        setReviewPhotoPreview('');
                      }}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </form>
        )}

        {/* Compact Reviews List or Sleek Empty Row */}
        {reviews.length === 0 ? (
          !reviewFormOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
              <span>
                {t(
                  'Chưa có đánh giá nào cho sản phẩm này. Chia sẻ ảnh tách cà phê đầu tiên để nhận +30 điểm ROAR!',
                  'No reviews yet for this product. Share the first brew photo to earn +30 ROAR points!'
                )}
              </span>
              <button
                type="button"
                onClick={() => setReviewFormOpen(true)}
                className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer whitespace-nowrap"
              >
                {t('Đánh giá ngay →', 'Review now →')}
              </button>
            </div>
          )
        ) : (() => {
          const filteredReviews = reviews.filter((rev) => {
            if (reviewFilter === 'photo') return typeof rev.photo_url === 'string' && rev.photo_url.length > 0;
            if (reviewFilter === 'verified') return Number(rev.verified_purchase) === 1;
            if (reviewFilter === 'five') return Number(rev.rating || 5) === 5;
            return true;
          });
          const photoCount = reviews.filter((r) => typeof r.photo_url === 'string' && r.photo_url.length > 0).length;
          const verifiedCount = reviews.filter((r) => Number(r.verified_purchase) === 1).length;
          return (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  { id: 'all', label: `${t('Tất cả', 'All')} (${reviews.length})` },
                  { id: 'photo', label: `${t('Có ảnh thật', 'With Photos')} (${photoCount})` },
                  { id: 'verified', label: `${t('Đã mua xác thực', 'Verified')} (${verifiedCount})` },
                  { id: 'five', label: '5 ★' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReviewFilter(tab.id as 'all' | 'photo' | 'verified' | 'five')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      reviewFilter === tab.id
                        ? 'bg-[#00552B] text-white'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredReviews.length === 0 ? (
                <p className="text-xs text-[#202020]/60 dark:text-white/60 py-3">
                  {t('Chưa có đánh giá nào khớp bộ lọc này.', 'No reviews match this filter yet.')}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredReviews.map((rev) => {
                    const isHelpful = Boolean(helpfulReviewIds[String(rev.id)]);
                    return (
                      <div key={rev.id} className="p-3.5 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">{rev.author_name}</span>
                            {rev.brew_method && (
                              <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] truncate">
                                · {rev.brew_method}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#202020]/50 dark:text-[#F1EFEA]/50 font-mono tabular-nums shrink-0">
                            {String(rev.created_at || '').slice(0, 10)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[#C6A667]">
                          {Array.from({ length: Number(rev.rating || 5) }).map((_, idx) => (
                            <Star key={idx} className="w-3 h-3 fill-[#C6A667]" />
                          ))}
                          {rev.verified_purchase === 1 && (
                            <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] text-[#00552B] dark:text-[#C6A667] font-medium">
                              <Check className="w-3 h-3" /> {t('Đã mua hàng', 'Verified Purchase')}
                            </span>
                          )}
                          {Number(rev.points_awarded || 0) > 0 && (
                            <span className="ml-1.5 text-[10px] font-mono text-[#00552B] dark:text-[#7CE0A8]">
                              +{rev.points_awarded} pts
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">{rev.comment}</p>
                        {(rev.score_body || rev.score_aroma) && (
                          <div className="flex flex-wrap gap-2.5 text-[10px] font-mono text-[#202020]/60 dark:text-white/60 tabular-nums">
                            <span>{t('Đậm', 'Body')}: {rev.score_body || 4}/5</span>
                            <span>{t('Chua', 'Acid')}: {rev.score_acidity || 3}/5</span>
                            <span>{t('Thơm', 'Aroma')}: {rev.score_aroma || 4}/5</span>
                            <span>{t('Ngọt', 'Sweet')}: {rev.score_sweetness || 4}/5</span>
                          </div>
                        )}
                        <div className="flex items-end justify-between gap-2 pt-1">
                          {rev.photo_url ? (
                            <button
                              type="button"
                              onClick={() => setReviewLightboxImg(rev.photo_url)}
                              className="block w-20 h-20 rounded-lg overflow-hidden border border-[#202020]/15 dark:border-white/15 cursor-pointer"
                            >
                              <img src={rev.photo_url} alt="Customer coffee brew" className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => toggleReviewHelpful(rev.id)}
                            className={`text-[11px] font-medium px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                              isHelpful
                                ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:border-[#C6A667] dark:bg-[#C6A667]/15 dark:text-[#C6A667]'
                                : 'border-[#202020]/12 dark:border-white/12 text-[#202020]/65 dark:text-white/65 hover:border-[#00552B]'
                            }`}
                          >
                            {t('Hữu ích', 'Helpful')} {isHelpful ? '(1)' : ''}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {reviewLightboxImg && (
          <div
            className="fixed inset-0 z-[85] bg-black/80 flex items-center justify-center p-4"
            onClick={() => setReviewLightboxImg(null)}
          >
            <img
              src={reviewLightboxImg}
              alt="Customer review photo"
              className="max-w-full max-h-[85vh] rounded-xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </section>

      {/* Ask a Roaster & Product Q&A */}
      <section className="pt-8 border-t border-[#202020]/10 dark:border-white/10">
        <RoarQaHub
          productSlug={product.slug}
          productName={lang === 'vi' ? product.name_vi : product.name_en}
          compact
        />
      </section>

      {/* Product & Coffee Knowledge FAQ Accordion */}
      {(() => {
        const isGreenItem = product.category === 'green_bean';
        const isVoucherItem = product.sub_category === 'Gift Voucher' || product.slug.startsWith('gift-voucher-');
        const richDossier = getProductRichDossier(product);
        const faqList =
          richDossier && richDossier.faqs.length > 0
            ? richDossier.faqs.map((f) => ({
                q: lang === 'vi' ? f.qVi : f.qEn,
                a: lang === 'vi' ? f.aVi : f.aEn,
              }))
            : isGreenItem
          ? [
              {
                q: t('Ký hiệu CBU và Culi trong thông số lô hàng có nghĩa là gì?', 'What do CBU and Culi mean in lot specifications?'),
                a: t(
                  'CBU là ký hiệu thương mại chính thức của ROAR COFFEE cho phương pháp chế biến ướt (Washed Process). Culi dùng để chỉ phân loại hình thái học hạt tròn đơn nhân (Peaberry), không phải loài thực vật riêng.',
                  'CBU is ROAR COFFEE’s official commercial designation for Washed Process. Culi denotes single-seed peaberry morphology rather than a separate botanical species.'
                ),
              },
              {
                q: t('ROAR COFFEE có hỗ trợ gửi mẫu thử và cung cấp COA theo lô không?', 'Do you provide green sample lots and COA reports?'),
                a: t(
                  'Có. Đối tác rang xay có thể nhấn "Yêu cầu mẫu thử" ngay trên trang để nhận mẫu test ẩm (≤12.5%), tỷ trọng, cỡ sàng và phiếu COA theo mùa vụ.',
                  'Yes. Roasters may click Request Sample on this page to evaluate moisture (≤12.5%), screen distribution, density and verified COA paperwork.'
                ),
              },
              {
                q: t('Quy cách đóng bao thương mại và điều kiện xuất khẩu áp dụng thế nào?', 'What packaging weights and commercial Incoterms are supported?'),
                a: t(
                  'Chúng tôi đóng bao đay / GrainPro 30kg, 60kg, 69kg hoặc bao jumbo 1,000kg theo điều kiện EXW, FOB hoặc CIF thỏa thuận trong hợp đồng.',
                  'Standard commercial lots ship in 30kg, 60kg, 69kg jute/GrainPro bags or 1,000kg jumbo totes under EXW, FOB or CIF Incoterms.'
                ),
              },
            ]
          : isVoucherItem
            ? [
                {
                  q: t('Gift E-Voucher ROAR được gửi tới người nhận bằng cách nào?', 'How is a ROAR Gift E-Voucher delivered?'),
                  a: t(
                    'Sau khi thanh toán xác nhận, mã ROAR-GIFT-... được kích hoạt ngay để gửi qua Email hoặc SMS/Zalo kèm lời chúc riêng của bạn.',
                    'Once payment settles, the unique ROAR-GIFT-... voucher code activates for instant delivery via Email or SMS/Zalo.'
                  ),
                },
                {
                  q: t('Cách sử dụng mã Gift E-Voucher khi mua hàng?', 'How do recipients redeem their Gift E-Voucher?'),
                  a: t(
                    'Người nhận chỉ cần nhập mã ROAR-GIFT-... vào ô "Áp dụng Voucher" tại bước Thanh toán để trừ trực tiếp đúng mệnh giá vào đơn hàng.',
                    'Enter the ROAR-GIFT-... code in the Checkout Promo Code field to deduct its full face value directly from the order.'
                  ),
                },
              ]
            : product.category === 'pepper'
              ? [
                  {
                    q: t('Tiêu Đen và Tiêu Sọ Tây Nguyên có nguyên chất 100% không?', 'Are ROAR Central Highlands Black & White Peppers 100% pure?'),
                    a: t(
                      'Cam kết 100% hạt tiêu thu hái chín chọn lọc từ Đắk Lắk – Gia Lai, không pha tạp, không phẩm màu, giữ trọn vị cay nồng và tinh dầu tự nhiên.',
                      '100% pure selected peppercorns harvested from Dak Lak and Gia Lai with zero fillers or artificial colors, preserving natural piperine heat and aroma.'
                    ),
                  },
                  {
                    q: t('Hạn sử dụng và cách bảo quản hũ tiêu & cối xay 70g?', 'How should glass pepper jars and 70g grinders be stored?'),
                    a: t(
                      'Đóng nắp kín ngay sau khi sử dụng, đặt ở nơi khô ráo, thoáng mát, tránh hơi ẩm trực tiếp từ bếp đun. Hạn sử dụng 24 tháng.',
                      'Keep the lid tightly sealed in a cool, dry pantry away from cooking steam. Best aroma within 24 months.'
                    ),
                  },
                ]
            : [
                {
                  q: t('Nên chọn Cà phê Nguyên hạt (Whole Bean) hay Xay sẵn cho Phin / Espresso?', 'Should I choose Whole Bean or pre-ground for Phin / Espresso?'),
                  a: t(
                    'Nếu có máy xay tại nhà hoặc quán, hãy chọn Nguyên hạt để giữ tối đa hương thơm lâu hơn. Nếu pha ngay, bạn có thể chọn sẵn cỡ xay Phin (vừa-thô) hoặc Espresso (mịn) ngay trong tùy chọn.',
                    'Choose Whole Bean if you grind fresh on demand. Otherwise, select our calibrated Phin (medium-coarse) or Espresso (fine) grind option above.'
                  ),
                },
                {
                  q: t('Cà phê ROAR rang mộc bảo quản được bao lâu để giữ trọn hương vị?', 'How should ROAR fresh-roasted coffee be stored and what is its shelf life?'),
                  a: t(
                    'Cà phê được đóng túi van một chiều chống oxy hóa, hạn sử dụng 12 tháng kể từ ngày rang. Hương vị đạt đỉnh trong 1–8 tuần đầu ở nơi khô ráo, tránh ánh nắng trực tiếp.',
                    'Packed in one-way degassing valve bags with a 12-month shelf life. Peak aromatics shine within weeks 1–8 when kept sealed in a cool, dark cupboard.'
                  ),
                },
                {
                  q: t('Mua số lượng lớn theo kg cho quán/văn phòng có được chiết khấu tự động không?', 'Do bulk kg orders for cafes and offices receive automatic tier discounts?'),
                  a: t(
                    'Với dòng Cà phê Hạt rang theo kg, hệ thống tự động áp dụng bảng giá 5 nấc sản lượng (1kg, 5–19kg, 20–49kg, 50–99kg và ≥100kg) ngay khi tăng số lượng hoặc trong giỏ hàng.',
                    'Yes. All roasted-bean kg SKUs automatically calculate 5 volume pricing tiers (1kg, 5–19kg, 20–49kg, 50–99kg and ≥100kg) in real time.'
                  ),
                },
              ];

        return (
          <section className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden roar-cv-auto">
            <button
              type="button"
              onClick={() => setFaqSectionOpen((v) => !v)}
              aria-expanded={faqSectionOpen}
              className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/60 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <HelpCircle className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                <span className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                  {t(`Câu hỏi Thường gặp Về Sản phẩm (${faqList.length})`, `Product & Brewing FAQ (${faqList.length})`)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 whitespace-nowrap">
                <span>{faqSectionOpen ? t('Thu gọn', 'Hide') : t('Xem câu hỏi', 'Expand')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${faqSectionOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {faqSectionOpen && (
            <div className="border-t border-[#202020]/10 dark:border-white/10 px-4 py-2 sm:px-5 divide-y divide-[#202020]/10 dark:divide-white/10">
              {faqList.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={idx} className="py-2.5 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#00552B] dark:text-[#C6A667]' : ''}`} />
                    </button>
                    {isOpen && (
                      <p className="mt-1.5 text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            )}
          </section>
        );
      })()}

      {/* Deepen Your Knowledge — Collapsible Bidirectional Journal Discovery */}
      {matchedJournalArticles.length > 0 && (
        <section className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden roar-cv-auto">
          <button
            type="button"
            onClick={() => setJournalSectionOpen((v) => !v)}
            aria-expanded={journalSectionOpen}
            className="w-full px-4 py-3 sm:px-5 flex items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/60 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                {t(`Bài viết kiến thức liên quan (${matchedJournalArticles.length})`, `Deepen Your Knowledge (${matchedJournalArticles.length} Articles)`)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 whitespace-nowrap">
              <span>{journalSectionOpen ? t('Thu gọn', 'Hide') : t('Đọc thêm', 'Expand')}</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${journalSectionOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {journalSectionOpen && (
          <div className="border-t border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3.5 bg-[#F8F5EF]/40 dark:bg-[#0E1512]/40">
            <div className="flex justify-end">
              <Link
                to={localePath('/journal')}
                className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
              >
                {t('Khám phá thư viện kiến thức B001–B050 →', 'Explore B001–B050 Journal →')}
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {matchedJournalArticles.map((art, idx) => (
                <ScrollReveal key={art.slug} variant="card" staggerIndex={idx} columns={4} className="h-full">
                  <Link
                    to={localePath(`/journal/${art.slug}`)}
                    className="group h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col justify-between gap-2.5 hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/40 hover:-translate-y-0.5 transition-all"
                  >
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {art.nodeMeta?.code || 'JOURNAL'}
                        </span>
                        {' · '}
                        <span>{localizeJournalCategory(art.category, lang)}</span>
                        {art.reading_time ? ` · ${art.reading_time}` : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug line-clamp-2 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors">
                        {lang === 'vi' ? art.title_vi : art.title_en}
                      </h3>
                      <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed line-clamp-2">
                        {lang === 'vi' ? art.excerpt_vi : art.excerpt_en}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1 pt-0.5">
                      {t('Đọc bài phân tích', 'Read Analysis')} →
                    </span>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          </div>
          )}
        </section>
      )}

      {/* Cross-sell Pairing: 3 Flagship Nuts & Snacks SKUs on Coffee Product Pages */}
      {nutsPairingProducts.length > 0 && (
        <section className="rounded-2xl border border-[#00552B]/15 dark:border-[#C6A667]/25 bg-white dark:bg-[#16221C] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('Gợi ý mua kèm · Hạt, Đồ ăn nhẹ & Cacao', 'Coffee Pairing Add-ons · Nuts & Snacks')}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Nhâm nhi chuẩn vị cùng tách Cà phê ROAR', 'Perfect Crunchy Pairings for Your ROAR Brew')}
              </h2>
            </div>
            <Link
              to={localePath('/coffee/hat-do-an-nhe-cacao')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
            >
              {t('Xem tất cả 22 món →', 'Explore all 22 items →')}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {nutsPairingProducts.map((np) => {
              const firstVar = np.variants?.[0];
              const priceVnd = firstVar ? firstVar.priceVnd : np.price_vnd;
              const priceUsd = firstVar ? firstVar.priceUsd : np.price_usd;
              const varLabel = firstVar ? (lang === 'en' && firstVar.labelEn ? firstVar.labelEn : firstVar.label) : '';
              return (
                <div
                  key={np.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1512]/70"
                >
                  <Link
                    to={localePath(`/product/${np.slug}`)}
                    className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF] dark:bg-[#16221C]"
                  >
                    <MediaImage
                      imageKey={np.image_key}
                      alt={lang === 'vi' ? np.name_vi : np.name_en}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667] block truncate">
                      {firstVar?.sku || np.sku} · {varLabel}
                    </span>
                    <Link
                      to={localePath(`/product/${np.slug}`)}
                      className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-1"
                    >
                      {lang === 'vi' ? np.name_vi : np.name_en}
                    </Link>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(priceVnd, priceUsd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            productId: np.id,
                            slug: np.slug,
                            sku: firstVar?.sku || np.sku,
                            nameVi: np.name_vi,
                            nameEn: np.name_en,
                            variantLabel: firstVar ? firstVar.label : 'Standard',
                            unitPriceVnd: priceVnd,
                            unitPriceUsd: priceUsd,
                            quantity: 1,
                            imageKey: np.image_key,
                          });
                          showToast(t(`Đã thêm ${np.name_vi} vào giỏ`, `Added ${np.name_en} to cart`));
                        }}
                        className="px-2.5 py-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {t('+ Thêm kèm', '+ Add')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-3.5">
          <ScrollReveal variant="header">
            <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">{t('Sản phẩm liên quan', 'Related Products')}</h2>
          </ScrollReveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((r, idx) => (
              <ScrollReveal key={r.id} variant="card" staggerIndex={idx} columns={4} className="h-full">
                <Link
                  to={localePath(`/product/${r.slug}`)}
                  className="block h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden hover:-translate-y-0.5 transition-transform"
                >
                  <div className="aspect-[4/5] bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <MediaImage imageKey={r.image_key} alt={lang === 'vi' ? r.name_vi : r.name_en} brandMark="bottom-left" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 space-y-1">
                    <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">{r.sku}</span>
                    <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1">{lang === 'vi' ? r.name_vi : r.name_en}</h3>
                    <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] tabular-nums block">
                      {formatPrice(r.price_vnd, r.price_usd)}
                    </span>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </section>
      )}

      <RecentlyViewedStrip excludeSlug={product.slug} />

      <B2BInquiryModal
        open={b2bOpen}
        onClose={() => setB2bOpen(false)}
        defaultType={b2bType}
        productSku={effectiveSku}
        productTitle={lang === 'vi' ? product.name_vi : product.name_en}
      />

      <GiftVoucherModal
        isOpen={giftModalOpen}
        initialProduct={product}
        allVoucherProducts={voucherCatalog.length > 0 ? voucherCatalog : [product, ...related.filter((r) => r.sub_category === 'Gift Voucher' || r.slug.startsWith('gift-voucher-'))]}
        initialMode={giftModalMode}
        onClose={() => setGiftModalOpen(false)}
      />

      {/* Floating Sticky Bottom Buy Bar — Desktop & Mobile (stimulates purchase while scrolling details) */}
      {showStickyBuy && !cartOpen && !giftModalOpen && !b2bOpen && !lightboxOpen && (
        <div
          role="region"
          aria-label={t('Thanh mua nhanh sản phẩm', 'Quick purchase bar')}
          className="fixed bottom-[calc(56px+env(safe-area-inset-bottom,0px))] lg:bottom-0 inset-x-0 z-[46] bg-white/98 dark:bg-[#131F19]/98 backdrop-blur-md border-t border-[#00552B]/25 dark:border-[#C6A667]/35 border-b border-b-[#202020]/10 dark:border-b-white/10 lg:border-b-0 shadow-[0_-8px_28px_rgba(0,0,0,0.18)]"
        >
          <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-[60px] lg:h-[68px] flex items-center justify-between gap-2.5 sm:gap-4">
            {/* Product Summary */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="hidden sm:block w-11 h-11 rounded-lg overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] shrink-0">
                <MediaImage
                  imageKey={product.image_key}
                  alt={lang === 'vi' ? product.name_vi : product.name_en}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                  {lang === 'vi' ? product.name_vi : product.name_en}
                </p>
                <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm truncate">
                  <span className="font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {isGreen
                      ? t('Giá sỉ theo lô B2B', 'B2B Lot Pricing')
                      : formatPrice(effectiveUnitVnd * quantity, effectiveUnitUsd * quantity)}
                  </span>
                  {!isGreen && (
                    <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                      · {hasVolumeTiers ? `${quantity} kg` : localizeVariantLabel(activeVariant.label, lang)}
                    </span>
                  )}
                  {!isGreen && !isGiftVoucher && (
                    <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-semibold text-[#00552B] dark:text-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/12 px-2 py-0.5 rounded-md shrink-0">
                      <Flame className="w-3 h-3 shrink-0" />
                      <span>{t('Rang mới 48h · Giao 24h', 'Fresh Roast 48h · Fast Ship')}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Controls: Stepper (Desktop) + Conversion CTAs */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {!isGreen && !isGiftVoucher && (
                <div className="hidden md:flex items-center border border-[#202020]/15 dark:border-white/15 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label={t('Giảm số lượng', 'Decrease quantity')}
                    className="px-2.5 py-1.5 text-sm font-bold hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-xs font-mono font-bold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label={t('Tăng số lượng', 'Increase quantity')}
                    className="px-2.5 py-1.5 text-sm font-bold hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}

              {isGreen ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setB2bType('sample_request');
                      setB2bOpen(true);
                    }}
                    className="px-3 sm:px-4 py-2 rounded-lg border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap hover:bg-[#00552B]/5"
                  >
                    {t('Mẫu thử', 'Sample')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setB2bType('green_quotation');
                      setB2bOpen(true);
                    }}
                    className="px-3.5 sm:px-5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-sm"
                  >
                    {t('Nhận báo giá sỉ', 'Request Quote')}
                  </button>
                </>
              ) : isGiftVoucher ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftModalMode('self');
                      setGiftModalOpen(true);
                    }}
                    className="px-3 sm:px-4 py-2 rounded-lg border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap hover:bg-[#00552B]/5"
                  >
                    {t('Mua dùng', 'For Me')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftModalMode('gift');
                      setGiftModalOpen(true);
                    }}
                    className="px-3.5 sm:px-5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{t('Gửi tặng ngay', 'Send Gift Now')}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleAdd(false)}
                    className="px-3 sm:px-4 py-2 rounded-lg border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap hover:bg-[#00552B]/5 transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="sm:hidden">{t('+ Giỏ', '+ Cart')}</span>
                    <span className="hidden sm:inline">{t('Thêm vào giỏ', 'Add to Cart')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdd(true)}
                    className="px-4 sm:px-6 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-sm transition-colors"
                  >
                    {t('Mua ngay', 'Buy Now')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {(() => {
        const cfg3d = parsePackaging3DConfig(product.packaging_3d_json);
        if (!cfg3d) return null;
        return (
          <Product3DShowcaseModal
            isOpen={viewer3DOpen}
            onClose={() => setViewer3DOpen(false)}
            initialModel={cfg3d.model}
            initialFinish={cfg3d.finish}
            allowModelSwitch={Boolean(cfg3d.allowModelSwitch)}
            productName={cfg3d.displayTitle || (lang === 'vi' ? product.name_vi : product.name_en)}
            productSubtitle={cfg3d.displaySubtitle || (lang === 'vi' ? product.subtitle_vi || '' : product.subtitle_en || '')}
            sku={product.sku}
            origin={cfg3d.originLabel || product.origin_region || 'Tây Nguyên · Việt Nam'}
            roastProfile={
              cfg3d.roastLabel ||
              (lang === 'vi' ? product.roast_profile_vi || '100% Rang Mộc' : product.roast_profile_en || '100% Pure Roast')
            }
            weightLabel={cfg3d.weightLabel || activeVariant?.label || '500G NET WT'}
            customArtworkUrl={cfg3d.customArtworkUrl}
          />
        );
      })()}
    </div>
  );
};
