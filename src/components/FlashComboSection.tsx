import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Flame, Gift, PackageCheck, ShoppingBag, Sparkles, Tag, Wand2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from './MediaImage';
import { ScrollReveal } from './ScrollReveal';
import { createWaxSealGiftCard } from '../lib/growthCloudService';

interface FlashComboSectionProps {
  products: Product[];
}

interface CmsComboDto {
  id: number | string;
  slug: string;
  title_vi: string;
  title_en: string;
  desc_vi: string;
  desc_en: string;
  badge_text: string;
  discount_pct: number;
  promo_code: string;
  productSlugs: string[];
  season_tag?: string;
  starts_at?: string;
  ends_at?: string;
  gift_note_vi?: string;
  gift_note_en?: string;
}

const SEASON_FILTERS = [
  { id: 'all', vi: 'Tất cả Combo', en: 'All Combos' },
  { id: 'autumn_harvest', vi: 'Mùa Thu Hoạch', en: 'Harvest Season' },
  { id: 'summer_coldbrew', vi: 'Mùa Hè Cold Brew', en: 'Summer Cold Brew' },
  { id: 'winter_festive', vi: 'Lễ Hội & Quà Biếu', en: 'Festive & Gifting' },
] as const;

const SEASON_LABELS: Record<string, { vi: string; en: string }> = {
  autumn_harvest: { vi: 'Mùa Thu Hoạch', en: 'Harvest Edition' },
  summer_coldbrew: { vi: 'Mùa Hè Cold Brew', en: 'Summer Edition' },
  winter_festive: { vi: 'Lễ Hội & Quà Biếu', en: 'Festive Edition' },
  harvest: { vi: 'Mùa Thu Hoạch', en: 'Harvest Edition' },
  summer: { vi: 'Mùa Hè Cold Brew', en: 'Summer Edition' },
  festive: { vi: 'Lễ Hội & Quà Biếu', en: 'Festive Edition' },
};

function getRemainingTimeToday() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const diffSec = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const FlashComboSection: React.FC<FlashComboSectionProps> = ({ products }) => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, setPendingVoucherCode, showToast, apiFetch } = useStore();
  const [countdown, setCountdown] = useState(getRemainingTimeToday);
  const [cmsCombos, setCmsCombos] = useState<CmsComboDto[]>([]);
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [showAllCombos, setShowAllCombos] = useState(false);

  // Custom 3-Step Mix & Match + Gift Card State
  const [pick1Slug, setPick1Slug] = useState('');
  const [pick2Slug, setPick2Slug] = useState('');
  const [cardTheme, setCardTheme] = useState<'gold' | 'emerald' | 'cream'>('gold');
  const [recipientName, setRecipientName] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [creatingGiftLink, setCreatingGiftLink] = useState(false);
  const [giftSharePath, setGiftSharePath] = useState('');

  const handleGenerateGiftUnboxingLink = async () => {
    const cleanRecipient = recipientName.trim() || t('Người bạn trân quý', 'Someone Special');
    const cleanMsg =
      giftNote.trim() ||
      t(
        'Chúc bạn mỗi sáng luôn tràn đầy năng lượng cùng hương vị cà phê Cao nguyên Việt Nam.',
        'Wishing you energized mornings with authentic Vietnamese Highland coffee.'
      );
    setCreatingGiftLink(true);
    try {
      const created = await createWaxSealGiftCard({
        senderName: t('Người bạn từ ROAR COFFEE', 'Your ROAR COFFEE Friend'),
        recipientName: cleanRecipient,
        message: cleanMsg,
        cardTheme,
        voucherCode: 'ROARCOMBO12',
        giftSummaryVi: 'Bộ Quà Tặng Tự Mix ROAR COFFEE',
        giftSummaryEn: 'Custom Mixed ROAR COFFEE Gift Set',
        productSlugs: [pick1Slug, pick2Slug].filter(Boolean),
        audioMood: 'cafe',
      });
      setGiftSharePath(created.sharePath);
      const fullUrl = `${window.location.origin}${localePath(created.sharePath)}`;
      navigator.clipboard?.writeText(fullUrl).catch(() => {});
      showToast(t('Đã tạo & sao chép link thiệp mở quà sáp vàng!', 'Wax-seal gift unboxing link created & copied!'));
    } catch {
      showToast(t('Không thể tạo link thiệp mở quà.', 'Could not generate gift link.'));
    } finally {
      setCreatingGiftLink(false);
    }
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getRemainingTimeToday());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    apiFetch('/api/combos')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.combos) && d.combos.length > 0) {
          setCmsCombos(d.combos);
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  const retailProducts = useMemo(
    () => products.filter((p) => p.category !== 'green_bean' && p.status === 'active' && !p.slug.startsWith('gift-voucher-')),
    [products]
  );

  useEffect(() => {
    if (retailProducts.length >= 2 && !pick1Slug && !pick2Slug) {
      setPick1Slug(retailProducts[0].slug);
      setPick2Slug(retailProducts[1].slug);
    }
  }, [retailProducts, pick1Slug, pick2Slug]);

  const productBySlug = useMemo(() => {
    const map: Record<string, Product> = {};
    for (const p of products) map[p.slug] = p;
    return map;
  }, [products]);

  // Pick 2 Fresh Roast highlights with clear stock visibility
  const freshRoastPicks = useMemo(() => {
    const preferred = ['signature-reserve', 'roar-phin-heritage', 'instant-gold-collection', 'roar-dam-bold'];
    const found: Product[] = [];
    for (const slug of preferred) {
      const match = retailProducts.find((p) => p.slug === slug);
      if (match) found.push(match);
      if (found.length >= 2) break;
    }
    if (found.length < 2) {
      for (const p of retailProducts) {
        if (!found.some((f) => f.id === p.id)) found.push(p);
        if (found.length >= 2) break;
      }
    }
    return found;
  }, [retailProducts]);

  // Resolve CMS combos against live products and backfill up to 9 curated combos
  const curatedCombos = useMemo(() => {
    if (retailProducts.length < 2) return [];

    const findByCategories = (cats: string[], fallbackIdx: number) =>
      retailProducts.find((p) => cats.some((c) => `${p.slug} ${p.category}`.toLowerCase().includes(c))) ||
      retailProducts[fallbackIdx % retailProducts.length];

    const phin = findByCategories(['roar-phin-heritage', 'phin'], 0);
    const instantGold = findByCategories(['instant-gold-collection', 'instant-gold'], 1);
    const instantSilver = findByCategories(['instant-silver-collection', 'instant-silver'], 2);
    const espressoGold = findByCategories(['roar-espresso-gold', 'espresso-gold'], 3);
    const arabica = findByCategories(['arabica-selection', 'arabica'], 4);
    const damBold = findByCategories(['roar-dam-bold', 'dam-bold'], 5);
    const robustaHouse = findByCategories(['robusta-house-blend', 'robusta'], 6);
    const reserve = findByCategories(['signature-reserve', 'reserve'], 7);
    const blackPepper = findByCategories(['tieu-den-hat-coi-xay-70g', 'tieu-den'], 8);
    const whitePepper = findByCategories(['tieu-so-hat-coi-xay-70g', 'tieu-so'], 9);
    const saltedCoffee = findByCategories(['ca-phe-muoi-hop-10-goi', 'muoi'], 10);
    const instant3in1 = findByCategories(['ca-phe-hoa-tan-3in1-hop-10-goi', '3in1'], 11);
    const beanRobusta = findByCategories(['ca-phe-hat-robusta-200g', 'roasted-beans-robusta'], 12);
    const beanArabica = findByCategories(['ca-phe-hat-arabica-200g', 'roasted-beans-arabica'], 13);
    const beanCuli = findByCategories(['ca-phe-hat-culi-200g', 'roasted-beans-culi'], 14);
    const groundDam500 = findByCategories(['ca-phe-rang-xay-dam-500g', 'rang-xay-dam'], 15);
    const groundHaiHoa500 = findByCategories(['ca-phe-rang-xay-hai-hoa-500g', 'hai-hoa'], 16);

    const makeBundle = (cfg: {
      id: string;
      titleVi: string;
      titleEn: string;
      descVi: string;
      descEn: string;
      badgeText: string;
      promoCode: string;
      discountPct: number;
      seasonTag: string;
      startsAt?: string;
      endsAt?: string;
      giftNoteVi?: string;
      giftNoteEn?: string;
      items: Product[];
    }) => {
      const unique = cfg.items.filter((item, idx, arr) => Boolean(item) && arr.findIndex((x) => x.id === item.id) === idx);
      const rawTotalVnd = unique.reduce((s, p) => s + (p.variants?.[0]?.priceVnd || p.price_vnd), 0);
      const discountedVnd = Math.round(rawTotalVnd * (1 - cfg.discountPct / 100));
      return {
        id: cfg.id,
        titleVi: cfg.titleVi,
        titleEn: cfg.titleEn,
        descVi: cfg.descVi,
        descEn: cfg.descEn,
        badgeText: cfg.badgeText,
        promoCode: cfg.promoCode,
        discountPct: cfg.discountPct,
        seasonTag: cfg.seasonTag,
        startsAt: cfg.startsAt || '',
        endsAt: cfg.endsAt || '',
        giftNoteVi: cfg.giftNoteVi || '',
        giftNoteEn: cfg.giftNoteEn || '',
        items: unique,
        rawTotalVnd,
        discountedVnd,
      };
    };

    const defaultNineCombos = [
      makeBundle({
        id: 'combo-morning',
        titleVi: 'Combo Sáng Bản Lĩnh',
        titleEn: 'Bold Morning Ritual Duo',
        descVi: 'Rang xay Phin đậm đà + Hòa tan Gold tiện lợi cho cả ngày năng lượng.',
        descEn: 'Traditional Phin roast paired with Gold Freeze-Dried Instant.',
        badgeText: 'ROARCOMBO12 · -12%',
        promoCode: 'ROARCOMBO12',
        discountPct: 12,
        seasonTag: 'all',
        items: [phin, instantGold],
      }),
      makeBundle({
        id: 'combo-chill',
        titleVi: 'Combo Chill Cuối Tuần',
        titleEn: 'Weekend Slow Chill Set',
        descVi: 'Espresso Gold pha máy chuẩn quán kết hợp Arabica Selection cân bằng.',
        descEn: 'Artisan Espresso Gold paired with aromatic Arabica balance.',
        badgeText: 'ROARCOMBO12 · -12%',
        promoCode: 'ROARCOMBO12',
        discountPct: 12,
        seasonTag: 'all',
        items: [espressoGold, arabica],
      }),
      makeBundle({
        id: 'combo-highland',
        titleVi: 'Combo Quà Cao Nguyên',
        titleEn: 'Highland Reserve Gift Set',
        descVi: 'Bộ đôi Signature Reserve & Tiêu đen Cối xay Tây Nguyên biếu tặng chuẩn sang.',
        descEn: 'Signature Highland Reserve & Black Pepper Grinder ready for gifting.',
        badgeText: 'ROARCOMBO12 · -12%',
        promoCode: 'ROARCOMBO12',
        discountPct: 12,
        seasonTag: 'all',
        items: [reserve, blackPepper],
      }),
      makeBundle({
        id: 'combo-harvest-autumn',
        titleVi: 'Combo Mùa Thu Hoạch Tây Nguyên',
        titleEn: 'Highland Harvest Season Trio',
        descVi: 'Bộ 3 hạt rang mùa vụ mới: Robusta Đậm, Arabica Cầu Đất và Phin Truyền Thống — ưu đãi mùa thu hoạch -15%.',
        descEn: 'Fresh harvest trio: Bold Robusta, Cau Dat Arabica & Traditional Phin — seasonal 15% off.',
        badgeText: 'MÙA THU HOẠCH · -15%',
        promoCode: 'ROARSEASON15',
        discountPct: 15,
        seasonTag: 'autumn_harvest',
        startsAt: '2026-09-01',
        endsAt: '2026-12-31',
        giftNoteVi: 'Tặng kèm 01 Phin nhôm nguyên khối ROAR & Thiệp vụ mùa',
        giftNoteEn: 'Includes 1 complimentary ROAR aluminum Phin & harvest card',
        items: [phin, arabica, damBold],
      }),
      makeBundle({
        id: 'combo-summer-coldbrew',
        titleVi: 'Combo Mùa Hè Cold Brew Sảng Khoái',
        titleEn: 'Summer Cold Brew Refresh Pack',
        descVi: 'Arabica hương trái cây kết hợp Hòa Tan Gold — pha lạnh ủ 16 giờ cực mượt cho ngày nắng nóng.',
        descEn: 'Fruity Arabica paired with Freeze-Dried Gold for crisp 16-hour cold brews.',
        badgeText: 'MÙA HÈ CHILL · -18%',
        promoCode: 'ROARSUMMER18',
        discountPct: 18,
        seasonTag: 'summer_coldbrew',
        startsAt: '2026-04-01',
        endsAt: '2026-12-31',
        giftNoteVi: 'Tặng kèm công thức 5 món Cold Brew Cam Sả & Bạc Xỉu Lạnh',
        giftNoteEn: 'Includes 5 signature Cold Brew & Iced Latte recipe cards',
        items: [arabica, instantGold],
      }),
      makeBundle({
        id: 'combo-festive-tet',
        titleVi: 'Combo Quà Biếu Lễ Hội & Tết Thượng Hạng',
        titleEn: 'Festive & Tet Reserve Gift Hamper',
        descVi: 'Hộp quà biếu sang trọng gồm Signature Reserve, Espresso Gold và Tiêu Sọ Cối Xay Tây Nguyên — giảm ngay 20%.',
        descEn: 'Luxury gifting set with Signature Reserve, Espresso Gold & Highland White Pepper Grinder — 20% off.',
        badgeText: 'LỄ HỘI & TẾT · -20%',
        promoCode: 'ROARFESTIVE20',
        discountPct: 20,
        seasonTag: 'winter_festive',
        startsAt: '2026-11-01',
        endsAt: '2027-02-28',
        giftNoteVi: 'Kèm hộp quà ép kim vàng đồng & túi xách sang trọng miễn phí',
        giftNoteEn: 'Includes gold-foil gift box & complimentary luxury carrier bag',
        items: [reserve, espressoGold, whitePepper],
      }),
      makeBundle({
        id: 'combo-office-energize',
        titleVi: 'Combo Văn Phòng Tỉnh Táo',
        titleEn: 'Office Energy & Focus Pack',
        descVi: 'Cà Phê Muối béo mặn tinh tế kết hợp Hòa Tan Silver & 3in1 tiện lợi cho team công sở.',
        descEn: 'Salted Coffee paired with Silver Instant & 3in1 sachets for effortless office energy.',
        badgeText: 'VĂN PHÒNG · -14%',
        promoCode: 'ROAROFFICE14',
        discountPct: 14,
        seasonTag: 'all',
        giftNoteVi: 'Tặng kèm 02 gói Cà Phê Muối thử vị cho đồng nghiệp',
        giftNoteEn: 'Includes 2 bonus Salted Coffee sachets for teammates',
        items: [saltedCoffee, instantSilver, instant3in1],
      }),
      makeBundle({
        id: 'combo-barista-home',
        titleVi: 'Combo Barista Tại Gia — Bộ 3 Hạt Nguyên Bản',
        titleEn: 'Home Barista 3-Bean Craft Set',
        descVi: 'Trọn bộ 3 túi hạt rang mộc Robusta · Arabica · Culi 200g để tự tay phối vị và xay mới mỗi sáng.',
        descEn: 'Complete 200g whole-bean trio of Robusta, Arabica & Culi for custom home blending and grinding.',
        badgeText: 'BARISTA HOME · -16%',
        promoCode: 'ROARBARISTA16',
        discountPct: 16,
        seasonTag: 'autumn_harvest',
        giftNoteVi: 'Tặng kèm thẻ tỷ lệ phối trộn Robusta · Arabica · Culi chuẩn ROAR',
        giftNoteEn: 'Includes ROAR 3-bean ratio blending guide card',
        items: [beanRobusta, beanArabica, beanCuli],
      }),
      makeBundle({
        id: 'combo-phin-heritage-family',
        titleVi: 'Combo Phin Truyền Thống Gia Đình',
        titleEn: 'Vietnamese Phin Heritage Family Pack',
        descVi: 'Cà phê Rang Xay Đậm 500g, Hài Hòa 500g và Robusta House Blend đậm vị cho gia đình yêu Phin Việt.',
        descEn: 'Bold 500g, Balanced 500g & Robusta House Blend crafted for traditional family Phin mornings.',
        badgeText: 'GIA ĐÌNH VIỆT · -15%',
        promoCode: 'ROARPHIN15',
        discountPct: 15,
        seasonTag: 'winter_festive',
        giftNoteVi: 'Tặng kèm hướng dẫn ủ Phin chuẩn vị truyền thống Việt Nam',
        giftNoteEn: 'Includes traditional Vietnamese Phin extraction guide',
        items: [groundDam500, groundHaiHoa500, robustaHouse],
      }),
    ];

    const resolvedCms = cmsCombos
      .map((c) => {
        const items = (c.productSlugs || []).map((s) => productBySlug[s]).filter(Boolean);
        if (items.length === 0) return null;
        const rawTotalVnd = items.reduce((s, p) => s + (p.variants?.[0]?.priceVnd || p.price_vnd), 0);
        const pct = Math.max(0, Math.min(50, Number(c.discount_pct ?? 12)));
        const discountedVnd = Math.round(rawTotalVnd * (1 - pct / 100));
        return {
          id: String(c.slug || c.id),
          titleVi: c.title_vi,
          titleEn: c.title_en,
          descVi: c.desc_vi,
          descEn: c.desc_en,
          badgeText: c.badge_text || `${c.promo_code || 'ROARCOMBO12'} · -${pct}%`,
          promoCode: c.promo_code || 'ROARCOMBO12',
          discountPct: pct,
          seasonTag: c.season_tag || 'all',
          startsAt: c.starts_at || '',
          endsAt: c.ends_at || '',
          giftNoteVi: c.gift_note_vi || '',
          giftNoteEn: c.gift_note_en || '',
          items,
          rawTotalVnd,
          discountedVnd,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (resolvedCms.length === 0) {
      return defaultNineCombos.slice(0, 9);
    }

    const seenKeys = new Set(resolvedCms.map((c) => c.id.toLowerCase()));
    const seenTitles = new Set(resolvedCms.map((c) => c.titleVi.trim().toLowerCase()));
    const merged = [...resolvedCms];
    for (const fallbackCombo of defaultNineCombos) {
      if (merged.length >= 9) break;
      if (seenKeys.has(fallbackCombo.id.toLowerCase()) || seenTitles.has(fallbackCombo.titleVi.trim().toLowerCase())) {
        continue;
      }
      merged.push(fallbackCombo);
      seenKeys.add(fallbackCombo.id.toLowerCase());
      seenTitles.add(fallbackCombo.titleVi.trim().toLowerCase());
    }
    return merged.slice(0, 9);
  }, [retailProducts, cmsCombos, productBySlug]);

  if (retailProducts.length === 0) return null;

  const pushProductToCart = (p: Product) => {
    const isKg = p.category === 'roasted_beans' && (p.pricing_tiers?.length || 0) > 0;
    const firstVar = p.variants?.[0];
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      variantLabel: isKg ? '1 kg' : firstVar?.label || 'Standard',
      unitPriceVnd: isKg ? p.pricing_tiers?.[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd,
      unitPriceUsd: isKg ? p.pricing_tiers?.[0]?.priceUsd || p.price_usd : firstVar?.priceUsd || p.price_usd,
      quantity: 1,
      imageKey: p.image_key,
      unit: isKg ? 'kg' : 'unit',
      pricingTiers: isKg ? p.pricing_tiers : undefined,
    });
  };

  const addSingleRoast = (p: Product) => {
    pushProductToCart(p);
    showToast(t(`Đã thêm mẻ rang mới ${p.name_vi} vào giỏ`, `Added fresh batch ${p.name_en} to cart`));
  };

  const addBundle = (combo: (typeof curatedCombos)[number]) => {
    for (const p of combo.items) {
      pushProductToCart(p);
    }
    if (combo.promoCode) setPendingVoucherCode(combo.promoCode);
    showToast(
      t(
        `Đã thêm ${combo.titleVi}${combo.promoCode ? ` & gắn mã ${combo.promoCode} (-${combo.discountPct}%)` : ''}`,
        `Added ${combo.titleEn}${combo.promoCode ? ` & applied ${combo.promoCode} (-${combo.discountPct}%)` : ''}`
      )
    );
  };

  const pick1Product = productBySlug[pick1Slug] || retailProducts[0];
  const pick2Product = productBySlug[pick2Slug] || retailProducts[1] || retailProducts[0];
  const customRawVnd =
    (pick1Product ? pick1Product.variants?.[0]?.priceVnd || pick1Product.price_vnd : 0) +
    (pick2Product ? pick2Product.variants?.[0]?.priceVnd || pick2Product.price_vnd : 0);
  const customFinalVnd = Math.round(customRawVnd * 0.88);

  const addCustomMixBundle = () => {
    if (pick1Product) pushProductToCart(pick1Product);
    if (pick2Product) pushProductToCart(pick2Product);
    setPendingVoucherCode('ROARCOMBO12');
    const noteText = [
      recipientName.trim() ? `Gửi: ${recipientName.trim()}` : '',
      giftNote.trim() || '',
    ]
      .filter(Boolean)
      .join(' — ');
    if (noteText) {
      try {
        window.sessionStorage.setItem('roar_gift_card_note', `[Thiệp quà tặng ROAR] ${noteText}`);
      } catch {
        // ignore storage restrictions
      }
    }
    showToast(
      t(
        'Đã thêm Combo Tự Mix + Thiệp quà tặng & áp dụng mã ROARCOMBO12 (-12%)!',
        'Added Custom Combo + Gift Card & applied ROARCOMBO12 (-12%)!'
      )
    );
    setBuilderOpen(false);
  };

  return (
    <section id="combos" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 sm:py-4 space-y-2.5">
      <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-2.5">
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            <span>{t('Mẻ Rang Trong Ngày & Combo Theo Mùa', 'Fresh Batch & Seasonal Combos')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {t('Combo Ưu Đãi Đặc Biệt & Khuyến Mãi Theo Mùa', 'Special Combos & Seasonal Promotions')}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBuilderOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d7b87a] text-[#111111] text-xs font-bold cursor-pointer transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{builderOpen ? t('Đóng Tự Mix', 'Close Mixer') : t('Tự Mix Combo (-12%)', 'Custom Mix (-12%)')}</span>
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-[#C6A667]/25">
            <Clock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {countdown}
            </span>
          </div>
        </div>
      </ScrollReveal>

      {/* Compact Seasonal Filter Tabs + Fresh Roast Inline Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {SEASON_FILTERS.map((sf) => {
            const count =
              sf.id === 'all'
                ? curatedCombos.length
                : curatedCombos.filter((c) => c.seasonTag === sf.id).length;
            const active = seasonFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => {
                  setSeasonFilter(sf.id);
                  setShowAllCombos(false);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  active
                    ? 'bg-[#00552B] text-white border-[#00552B] dark:bg-[#C6A667] dark:text-[#111111] dark:border-[#C6A667]'
                    : 'bg-white dark:bg-[#16221C] text-[#202020]/75 dark:text-[#F1EFEA]/80 border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                }`}
              >
                <span>{t(sf.vi, sf.en)}</span>
                <span className="font-mono text-[10px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
        <Link
          to={localePath('/promotions')}
          className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
        >
          {t('Kho Voucher & Ưu đãi →', 'All Vouchers & Deals →')}
        </Link>
      </div>

      {/* Interactive 3-Step Mix & Match Combo + Greeting Card Studio */}
      {builderOpen && (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border-2 border-[#C6A667]/60 p-5 sm:p-7 space-y-6 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Tự Mix Combo Quà Tặng 3 Bước · Giảm Ngay 12%', '3-Step Custom Gift Combo · Instant -12%')}
                </h3>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  {t(
                    'Chọn 2 sản phẩm yêu thích + viết thiệp chúc ROAR ép kim miễn phí.',
                    'Pair any 2 items and include a complimentary bespoke ROAR greeting card.'
                  )}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
              ROARCOMBO12 · -12%
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Steps 1 & 2 */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] block">
                  {t('Bước 1 · Chọn Cà phê Chính', 'Step 1 · Primary Coffee')}
                </span>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {retailProducts.slice(0, 8).map((p) => {
                    const selected = pick1Slug === p.slug;
                    return (
                      <button
                        key={p.slug}
                        type="button"
                        onClick={() => setPick1Slug(p.slug)}
                        className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                        }`}
                      >
                        <div className="w-9 h-10 rounded overflow-hidden shrink-0 bg-[#F8F5EF]">
                          <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{lang === 'vi' ? p.name_vi : p.name_en}</p>
                          <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {formatPrice(p.variants?.[0]?.priceVnd || p.price_vnd)}
                          </p>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] block">
                  {t('Bước 2 · Chọn Món Ghép Cặp', 'Step 2 · Companion Pairing')}
                </span>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {retailProducts.slice(0, 10).map((p) => {
                    const selected = pick2Slug === p.slug;
                    return (
                      <button
                        key={p.slug}
                        type="button"
                        onClick={() => setPick2Slug(p.slug)}
                        className={`w-full flex items-center gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                        }`}
                      >
                        <div className="w-9 h-10 rounded overflow-hidden shrink-0 bg-[#F8F5EF]">
                          <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{lang === 'vi' ? p.name_vi : p.name_en}</p>
                          <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {formatPrice(p.variants?.[0]?.priceVnd || p.price_vnd)}
                          </p>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Step 3: Live Gift Card Preview + Add */}
            <div className="lg:col-span-5 space-y-3">
              <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] block">
                {t('Bước 3 · Thiết Kế Thiệp Quà ROAR Miễn Phí', 'Step 3 · Custom Complimentary Gift Card')}
              </span>

              <div className="flex items-center gap-2 text-[11px]">
                {(
                  [
                    { id: 'gold', vi: 'Vàng Kim', en: 'Gold Foil' },
                    { id: 'emerald', vi: 'Xanh Rừng', en: 'Forest Emerald' },
                    { id: 'cream', vi: 'Kem Mộc', en: 'Warm Ivory' },
                  ] as const
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setCardTheme(th.id)}
                    className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                      cardTheme === th.id
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#202020]/15 dark:border-white/15'
                    }`}
                  >
                    {t(th.vi, th.en)}
                  </button>
                ))}
              </div>

              {/* Live Card Preview */}
              <div
                className={`rounded-xl p-4 border transition-colors space-y-2 ${
                  cardTheme === 'emerald'
                    ? 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667]/50'
                    : cardTheme === 'gold'
                    ? 'bg-gradient-to-br from-[#231C10] to-[#3B2E17] text-[#F8F5EF] border-[#C6A667]'
                    : 'bg-[#F8F5EF] text-[#202020] border-[#C6A667]/60'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest opacity-80">
                  <span>ROAR COFFEE® RESERVE CARD</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                </div>
                <p className="text-xs font-semibold">
                  {recipientName.trim()
                    ? t(`Gửi tới: ${recipientName.trim()}`, `To: ${recipientName.trim()}`)
                    : t('Gửi tới: Người bạn trân quý', 'To: Someone Special')}
                </p>
                <p className="text-xs italic opacity-85 min-h-[2.25rem]">
                  “
                  {giftNote.trim() ||
                    t(
                      'Chúc bạn mỗi sáng luôn tràn đầy năng lượng cùng hương vị cà phê Cao nguyên Việt Nam.',
                      'Wishing you energized mornings with authentic Vietnamese Highland coffee.'
                    )}
                  ”
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder={t('Tên người nhận (tuỳ chọn)', 'Recipient name (optional)')}
                  className="bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2"
                />
                <input
                  type="text"
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder={t('Lời chúc in lên thiệp...', 'Personal card message...')}
                  className="bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                <div className="font-mono tabular-nums">
                  <span className="text-xs line-through text-[#202020]/45 dark:text-[#F1EFEA]/45 block">
                    {formatPrice(customRawVnd)}
                  </span>
                  <span className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                    {formatPrice(customFinalVnd)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={creatingGiftLink}
                    onClick={handleGenerateGiftUnboxingLink}
                    className="px-3.5 py-2.5 rounded-lg border border-[#C6A667] text-[#8C6D32] dark:text-[#C6A667] hover:bg-[#C6A667]/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Gift className="w-4 h-4" />
                    <span>
                      {creatingGiftLink
                        ? t('Đang đóng sáp...', 'Sealing...')
                        : t('Tạo Link Mở Quà Sáp Vàng', 'Create Wax-Seal Link')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={addCustomMixBundle}
                    className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>{t('Thêm Combo Tự Mix vào giỏ', 'Add Custom Combo')}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                {giftSharePath ? (
                  <Link
                    to={localePath(giftSharePath)}
                    className="text-[#00552B] dark:text-[#7CE0A8] font-semibold underline"
                  >
                    {t('Mở xem ngay thiệp sáp vàng vừa tạo →', 'Preview your newly sealed gift card →')}
                  </Link>
                ) : (
                  <Link
                    to={localePath('/gift/roar-reserve-gift-demo')}
                    className="text-[#8C6D32] dark:text-[#C6A667] hover:underline font-medium"
                  >
                    {t('Trải nghiệm thử thiệp bóc sáp vàng mẫu →', 'Try interactive wax-seal unboxing demo →')}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Fresh Roast Batches + Sleek 4-Column Curated Combos */}
      <div className="space-y-3">
        {/* Slim 2-Up Today's Fresh Roast Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {freshRoastPicks.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 px-3 py-2.5 flex items-center gap-3"
            >
              <Link to={localePath(`/product/${p.slug}`)} className="w-12 h-14 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF]">
                <MediaImage
                  imageKey={p.image_key}
                  alt={lang === 'vi' ? p.name_vi : p.name_en}
                  className="w-full h-full object-cover"
                />
              </Link>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667] truncate">
                  {t('Rang mới <24h', 'Roasted <24h')} · {t(`Còn ${Math.max(8, Math.min(48, p.inventory || 18))} túi`, `${Math.max(8, Math.min(48, p.inventory || 18))} left`)}
                </p>
                <Link
                  to={localePath(`/product/${p.slug}`)}
                  className="block text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] truncate"
                >
                  {lang === 'vi' ? p.name_vi : p.name_en}
                </Link>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                  {formatPrice(p.price_vnd, p.price_usd)}
                </span>
                <button
                  type="button"
                  onClick={() => addSingleRoast(p)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <ShoppingBag className="w-3 h-3" />
                  <span>{t('Đặt ngay', 'Order')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Compact 4-Col Curated & Seasonal 1-Click Combos */}
        {(() => {
          const visibleCombos =
            seasonFilter === 'all'
              ? curatedCombos
              : curatedCombos.filter((c) => c.seasonTag === seasonFilter);
          const allMatching = visibleCombos.length > 0 ? visibleCombos : curatedCombos;
          const displayedCombos = showAllCombos ? allMatching : allMatching.slice(0, 4);
          const hiddenCount = Math.max(0, allMatching.length - displayedCombos.length);

          return (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {displayedCombos.map((combo, idx) => {
                  const seasonLabel = SEASON_LABELS[combo.seasonTag || ''];
                  return (
                    <ScrollReveal key={combo.id} variant="card" staggerIndex={idx} columns={4} className="h-full">
                      <div className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-[#C6A667]/25 p-3 flex flex-col justify-between gap-2.5">
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-1.5">
                            {combo.items.slice(0, 2).map((item) => (
                              <Link
                                key={item.id}
                                to={localePath(`/product/${item.slug}`)}
                                className="aspect-[4/3] rounded-lg overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10"
                              >
                                <MediaImage
                                  imageKey={item.image_key}
                                  alt={lang === 'vi' ? item.name_vi : item.name_en}
                                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                />
                              </Link>
                            ))}
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1 text-[10px]">
                              <span className="font-mono text-[#00552B] dark:text-[#C6A667] font-bold inline-flex items-center gap-1 truncate">
                                <Tag className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{combo.badgeText}</span>
                              </span>
                              {seasonLabel && (
                                <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8C6D32] dark:text-[#C6A667] shrink-0">
                                  {t(seasonLabel.vi, seasonLabel.en)}
                                </span>
                              )}
                            </div>
                            <h3 className="text-xs sm:text-[13px] font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug line-clamp-1">
                              {t(combo.titleVi, combo.titleEn)}
                            </h3>
                            <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-1">
                              {t(combo.descVi, combo.descEn)}
                            </p>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block text-[10px] line-through text-[#202020]/45 dark:text-[#F1EFEA]/45 tabular-nums leading-tight">
                              {formatPrice(combo.rawTotalVnd)}
                            </span>
                            <span className="block text-xs sm:text-sm font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums leading-tight">
                              {formatPrice(combo.discountedVnd)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => addBundle(combo)}
                            className="py-1.5 px-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors shrink-0"
                          >
                            <PackageCheck className="w-3 h-3 shrink-0" />
                            <span>{t('Chọn Combo', 'Add')}</span>
                          </button>
                        </div>
                      </div>
                    </ScrollReveal>
                  );
                })}
              </div>

              {allMatching.length > 4 && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllCombos((v) => !v)}
                    className="px-4 py-1.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-white dark:bg-[#16221C] hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold text-[#00552B] dark:text-[#C6A667] cursor-pointer transition-colors"
                  >
                    {showAllCombos
                      ? t('Thu gọn danh sách Combo', 'Show fewer combos')
                      : t(`Xem thêm ${hiddenCount} Combo ưu đãi theo mùa`, `View ${hiddenCount} more seasonal combos`)}
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </section>
  );
};
