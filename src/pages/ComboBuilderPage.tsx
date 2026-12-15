import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Coffee,
  Copy,
  Gift,
  Layers,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from '../components/MediaImage';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { localizeVariantLabel } from '../lib/i18nHelpers';
import { applyRetailPackDiscount } from '../lib/pricing';
import { productHasCategory, resolveProductCategories } from '../lib/productCategories';

interface BundleSlot {
  product: Product;
  variantIdx: number;
  qty: number;
}

interface ComboPreset {
  id: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  targetCode: 'ROARCOMBO10' | 'ROARCOMBO15';
  skus: string[];
  fallbackCategories: Product['category'][];
}

const COMBO_PRESETS: ComboPreset[] = [
  {
    id: 'office-focus',
    titleVi: 'Combo Văn Phòng Tỉnh Táo (3 món)',
    titleEn: 'Office Focus Trio (3 items)',
    subtitleVi: 'Phin giấy pha nhanh + Điều rang muối + Xoài sấy dẻo tiếp năng lượng cả ngày',
    subtitleEn: 'Quick drip coffee + Salted skin-on cashews + Soft dried mango for workday energy',
    targetCode: 'ROARCOMBO10',
    skus: ['ROAR-HT-DM', 'ROAR-TS-XD'],
    fallbackCategories: ['drip_bag', 'nuts_snacks_cacao', 'nuts_snacks_cacao'],
  },
  {
    id: 'eat-clean-5',
    titleVi: 'Combo Eat Clean Hạt & Arabica (5 món)',
    titleEn: 'Eat Clean Nuts & Arabica (5 items)',
    subtitleVi: 'Mở khóa tối đa -15% với Arabica thơm thanh, Granola, Hạnh nhân, Óc chó & Nho vàng',
    subtitleEn: 'Unlock max -15% off with Floral Arabica, Granola, Almonds, Walnuts & Golden Raisins',
    targetCode: 'ROARCOMBO15',
    skus: ['ROAR-HT-HS', 'ROAR-GR-M4', 'ROAR-HT-ONV', 'ROAR-TS-NV'],
    fallbackCategories: ['roasted', 'nuts_snacks_cacao', 'nuts_snacks_cacao', 'nuts_snacks_cacao', 'nuts_snacks_cacao'],
  },
  {
    id: 'highland-gift-5',
    titleVi: 'Combo Quà Biếu Tây Nguyên (5 món)',
    titleEn: 'Central Highlands Gift Set (5 items)',
    subtitleVi: 'Đặc sản Đắk Lắk – Lâm Đồng: Cà phê rang mộc, Mắc ca, Điều nhân, Hạt 5 loại & Tiêu',
    subtitleEn: 'Signature Highlands pairing: Roasted coffee, Macadamias, Cashews, 5-Nut Mix & Pepper',
    targetCode: 'ROARCOMBO15',
    skus: ['ROAR-HT-MV23', 'ROAR-HT-DN', 'ROAR-HT-MX5'],
    fallbackCategories: ['roasted', 'pepper', 'nuts_snacks_cacao', 'nuts_snacks_cacao', 'nuts_snacks_cacao'],
  },
  {
    id: 'mocha-cacao-3',
    titleVi: 'Combo Barista Mocha & Cacao (3 món)',
    titleEn: 'Barista Mocha & Cacao Trio (3 items)',
    subtitleVi: 'Pha Mocha chuẩn quán tại nhà với Bột Cacao nguyên chất, Cà phê đậm & Bánh hạt',
    subtitleEn: 'Craft cafe-style Mocha at home with Pure Cacao, bold coffee & Nut Biscotti bars',
    targetCode: 'ROARCOMBO10',
    skus: ['ROAR-CC-NC', 'ROAR-GR-BH'],
    fallbackCategories: ['roasted', 'nuts_snacks_cacao', 'nuts_snacks_cacao'],
  },
];

const CATEGORY_TABS: Array<{ id: string; vi: string; en: string }> = [
  { id: 'all', vi: 'Tất cả', en: 'All' },
  { id: 'roasted', vi: 'Cà phê Rang xay', en: 'Roasted Coffee' },
  { id: 'roasted_beans', vi: 'Cà phê Hạt rang', en: 'Whole Beans' },
  { id: 'drip_bag', vi: 'Phin giấy', en: 'Drip Bag' },
  { id: 'instant', vi: 'Hòa tan', en: 'Instant' },
  { id: 'nuts_snacks_cacao', vi: 'Hạt, Đồ ăn nhẹ & Cacao', en: 'Nuts, Snacks & Cacao' },
  { id: 'pepper', vi: 'Tiêu Tây Nguyên', en: 'Pepper' },
];

const ELIGIBLE_CATEGORIES = new Set<Product['category']>([
  'roasted',
  'roasted_beans',
  'drip_bag',
  'instant',
  'nuts_snacks_cacao',
  'pepper',
]);

export const ComboBuilderPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { formatPrice, addToCart, setPendingVoucherCode, setCartOpen, showToast } = useStore();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [bundle, setBundle] = useState<BundleSlot[]>([]);
  const [variantChoiceByProduct, setVariantChoiceByProduct] = useState<Record<number, number>>({});

  // Personalized Gift Box & Digital Greeting Card Studio
  const [enableGiftBox, setEnableGiftBox] = useState(false);
  const [giftOccasion, setGiftOccasion] = useState<'birthday' | 'corporate' | 'tet' | 'thanks'>('thanks');
  const [giftRecipient, setGiftRecipient] = useState('');
  const [giftSender, setGiftSender] = useState('');
  const [giftMessage, setGiftMessage] = useState('');

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        const active = (list || []).filter(
          (p) =>
            p.status === 'active' &&
            p.inventory > 0 &&
            resolveProductCategories(p).some((c) => ELIGIBLE_CATEGORIES.has(c))
        );
        setCatalog(active);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((p) => {
      if (activeCategory !== 'all' && !productHasCategory(p, activeCategory)) return false;
      if (!q) return true;
      const hay = `${p.name_vi} ${p.name_en} ${p.sku} ${p.sub_category || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [catalog, activeCategory, search]);

  const totalItemsCount = useMemo(
    () => bundle.reduce((sum, slot) => sum + slot.qty, 0),
    [bundle]
  );

  const subtotalVnd = useMemo(
    () =>
      bundle.reduce((sum, slot) => {
        const v = slot.product.variants?.[slot.variantIdx] || slot.product.variants?.[0];
        const baseVnd = v?.priceVnd || slot.product.price_vnd;
        const baseUsd = v?.priceUsd || slot.product.price_usd;
        const priced = applyRetailPackDiscount(baseVnd, baseUsd, slot.qty, slot.product.category);
        return sum + priced.unitPriceVnd * slot.qty;
      }, 0),
    [bundle]
  );

  const unlockedTier = useMemo(() => {
    if (totalItemsCount >= 5 && subtotalVnd >= 450000) {
      return {
        pct: 15,
        code: 'ROARCOMBO15' as const,
        maxDiscount: 250000,
        labelVi: 'Combo 5+ món (-15%)',
        labelEn: '5+ Items Bundle (-15%)',
      };
    }
    if (totalItemsCount >= 3 && subtotalVnd >= 250000) {
      return {
        pct: 10,
        code: 'ROARCOMBO10' as const,
        maxDiscount: 120000,
        labelVi: 'Combo 3+ món (-10%)',
        labelEn: '3+ Items Bundle (-10%)',
      };
    }
    return null;
  }, [totalItemsCount, subtotalVnd]);

  const estimatedComboDiscountVnd = useMemo(() => {
    if (!unlockedTier) return 0;
    const raw = Math.round((subtotalVnd * unlockedTier.pct) / 100);
    return Math.min(raw, unlockedTier.maxDiscount);
  }, [unlockedTier, subtotalVnd]);

  const finalEstimateVnd = Math.max(0, subtotalVnd - estimatedComboDiscountVnd);
  const progressPct = Math.min(100, Math.round((totalItemsCount / 5) * 100));

  // Smart Coffee × Nuts & Cacao Pairing Advisor
  const smartPairings = useMemo(() => {
    if (catalog.length === 0) return [];
    const selectedIds = new Set(bundle.map((b) => b.product.id));
    const selectedCoffees = bundle.filter((b) =>
      b.product.category === 'roasted' || b.product.category === 'drip_bag' || b.product.category === 'instant'
    );
    const hasFloralArabica = selectedCoffees.some((c) =>
      `${c.product.name_vi} ${c.product.name_en} ${c.product.tasting_notes_vi || ''}`.toLowerCase().includes('arabica')
    );

    const prioritySkus = hasFloralArabica
      ? [
          { sku: 'ROAR-HT-DN', noteVi: 'Điều tách vỏ ngọt béo thanh — tôn hậu vị hoa quả Arabica', noteEn: 'Sweet plain cashews — elevates floral Arabica notes' },
          { sku: 'ROAR-HT-HS', noteVi: 'Hạnh nhân sấy mộc giòn nhẹ — cân bằng độ chua thanh', noteEn: 'Dry-roasted almonds — balances bright acidity' },
          { sku: 'ROAR-TS-XD', noteVi: 'Xoài sấy dẻo nhiệt đới — bùng hương Pour-over / Cold Brew', noteEn: 'Soft dried mango — tropical lift for Pour-over' },
        ]
      : [
          { sku: 'ROAR-HT-DM', noteVi: 'Điều rang muối vỏ lụa — mặn nhẹ tôn vị đậm socola Robusta', noteEn: 'Salted skin-on cashews — amplifies dark chocolate Robusta' },
          { sku: 'ROAR-HT-MV23', noteVi: 'Mắc ca nứt vỏ béo ngậy — hợp gu Phin & Espresso đậm', noteEn: 'Creamy macadamias — classic Phin & Espresso companion' },
          { sku: 'ROAR-CC-NC', noteVi: 'Bột Cacao nguyên chất — pha Mocha nóng/đá chuẩn quán', noteEn: 'Pure cacao powder — craft barista Mocha at home' },
        ];

    const out: Array<{ product: Product; noteVi: string; noteEn: string }> = [];
    for (const item of prioritySkus) {
      const prod = catalog.find((p) => p.sku === item.sku && !selectedIds.has(p.id));
      if (prod) out.push({ product: prod, noteVi: item.noteVi, noteEn: item.noteEn });
    }
    if (out.length < 3) {
      for (const p of catalog) {
        if (out.length >= 3) break;
        if (p.category === 'nuts_snacks_cacao' && !selectedIds.has(p.id) && !out.some((o) => o.product.id === p.id)) {
          out.push({
            product: p,
            noteVi: 'Ăn nhẹ lành mạnh ghép chuẩn vị cà phê Tây Nguyên',
            noteEn: 'Wholesome highland pairing for any ROAR roast',
          });
        }
      }
    }
    return out;
  }, [catalog, bundle]);

  const GIFT_OCCASIONS = [
    { id: 'thanks' as const, vi: 'Cảm ơn', en: 'Thank You', defaultVi: 'Gửi tặng hương vị Tây Nguyên đậm bản lĩnh — chúc mỗi ngày tràn đầy năng lượng tích cực!' },
    { id: 'birthday' as const, vi: 'Sinh nhật', en: 'Birthday', defaultVi: 'Chúc mừng sinh nhật rực rỡ! Mong món quà cà phê & hạt dinh dưỡng ROAR mang đến nhiều khoảnh khắc ngọt ngào.' },
    { id: 'corporate' as const, vi: 'Tri ân Đối tác', en: 'Corporate', defaultVi: 'Kính chúc Quý Đối tác hợp tác bền vững, thịnh vượng và luôn giữ trọn năng lượng dẫn đầu.' },
    { id: 'tet' as const, vi: 'Chúc Tết / Lễ', en: 'Festive', defaultVi: 'Kính chúc An Khang Thịnh Vượng — thưởng trà, nhâm nhi cà phê & hạt Tây Nguyên đầm ấm bên gia đình.' },
  ];
  const activeOccasionMeta = GIFT_OCCASIONS.find((o) => o.id === giftOccasion) || GIFT_OCCASIONS[0];
  const resolvedGiftText = giftMessage.trim() || activeOccasionMeta.defaultVi;

  const addProductToBundle = (product: Product, variantIdxOverride?: number) => {
    const vIdx = variantIdxOverride ?? (variantChoiceByProduct[product.id] || 0);
    setBundle((prev) => {
      const idx = prev.findIndex((s) => s.product.id === product.id && s.variantIdx === vIdx);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { product, variantIdx: vIdx, qty: 1 }];
    });
  };

  const updateSlotQty = (productId: number, variantIdx: number, nextQty: number) => {
    setBundle((prev) => {
      if (nextQty <= 0) {
        return prev.filter((s) => !(s.product.id === productId && s.variantIdx === variantIdx));
      }
      return prev.map((s) =>
        s.product.id === productId && s.variantIdx === variantIdx ? { ...s, qty: nextQty } : s
      );
    });
  };

  const applyPreset = (preset: ComboPreset) => {
    if (catalog.length === 0) return;
    const picked: Product[] = [];
    const usedIds = new Set<number>();

    for (const sku of preset.skus) {
      const match = catalog.find((p) => p.sku === sku && !usedIds.has(p.id));
      if (match) {
        picked.push(match);
        usedIds.add(match.id);
      }
    }

    const targetLen = preset.targetCode === 'ROARCOMBO15' ? 5 : 3;
    for (const cat of preset.fallbackCategories) {
      if (picked.length >= targetLen) break;
      const match = catalog.find((p) => p.category === cat && !usedIds.has(p.id));
      if (match) {
        picked.push(match);
        usedIds.add(match.id);
      }
    }

    if (picked.length === 0) return;
    setBundle(picked.map((product) => ({ product, variantIdx: 0, qty: 1 })));
    showToast(
      t(
        `Đã nạp ${lang === 'vi' ? preset.titleVi : preset.titleEn} vào khay phối Combo!`,
        `Loaded ${preset.titleEn} into your combo tray!`
      )
    );
  };

  const handleCheckoutBundle = () => {
    if (bundle.length === 0) return;
    for (const slot of bundle) {
      const v = slot.product.variants?.[slot.variantIdx] || slot.product.variants?.[0];
      const baseVnd = v?.priceVnd || slot.product.price_vnd;
      const baseUsd = v?.priceUsd || slot.product.price_usd;
      addToCart({
        productId: slot.product.id,
        slug: slot.product.slug,
        sku: v?.sku || slot.product.sku,
        nameVi: slot.product.name_vi,
        nameEn: slot.product.name_en,
        variantLabel: v?.label || 'Standard',
        unitPriceVnd: baseVnd,
        unitPriceUsd: baseUsd,
        baseUnitPriceVnd: baseVnd,
        baseUnitPriceUsd: baseUsd,
        category: slot.product.category,
        quantity: slot.qty,
        imageKey: v?.imageKey || slot.product.image_key,
      });
    }
    if (enableGiftBox) {
      try {
        const giftSummary = `[HỘP QUÀ ROAR + THIỆP ĐIỆN TỬ · ${activeOccasionMeta.vi}] Người nhận: ${giftRecipient.trim() || 'Quý khách'} | Người gửi: ${giftSender.trim() || 'ROAR Friend'} | Lời chúc: "${resolvedGiftText}"`;
        localStorage.setItem('roar_pending_gift_note', giftSummary);
      } catch {
        // ignore storage restrictions
      }
    }
    if (unlockedTier) {
      setPendingVoucherCode(unlockedTier.code);
      showToast(
        t(
          `Đã thêm ${totalItemsCount} sản phẩm vào giỏ${enableGiftBox ? ' kèm Hộp Quà & Thiệp ROAR' : ''} & tự áp mã ${unlockedTier.code} (-${unlockedTier.pct}%)!`,
          `Added ${totalItemsCount} items${enableGiftBox ? ' + ROAR Gift Box' : ''} & applied ${unlockedTier.code} (-${unlockedTier.pct}%)!`
        )
      );
    } else {
      showToast(
        t(
          `Đã thêm ${totalItemsCount} sản phẩm vào giỏ hàng${enableGiftBox ? ' kèm ghi chú Hộp Quà & Thiệp ROAR' : ''}!`,
          `Added ${totalItemsCount} items to cart${enableGiftBox ? ' with ROAR Gift Card' : ''}!`
        )
      );
    }
    setCartOpen(true);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-28 lg:pb-12 space-y-6">
      {/* Editorial Header */}
      <header className="border-b border-[#202020]/10 dark:border-white/10 pb-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>{t('Tự Chọn Combo Tiết Kiệm ROAR COFFEE®', 'ROAR COFFEE® Mix & Match Bundle Builder')}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-tight">
            {t('Tự Phối Cà Phê, Hạt Dinh Dưỡng & Cacao — Giảm Ngay 10%–15%', 'Build Your Own Coffee, Nuts & Cacao Bundle — Save 10%–15%')}
          </h1>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              'Chọn từ 3 món (đơn ≥ 250.000₫) nhận ngay mã ROARCOMBO10 (-10%) · Chọn từ 5 món (đơn ≥ 450.000₫) mở khóa ROARCOMBO15 (-15%).',
              'Pick 3+ items (≥ 250,000₫) for ROARCOMBO10 (-10%) · Pick 5+ items (≥ 450,000₫) to unlock ROARCOMBO15 (-15%).'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={localePath('/dinh-duong-7-ngay')}
            className="px-3.5 py-2 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/8 transition-colors"
          >
            {t('Lịch Dinh Dưỡng 7 Ngày →', '7-Day Nutrition Plan →')}
          </Link>
        </div>
      </header>

      {/* 4 Curated 1-Click Presets */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#C6A667]" />
            <span>{t('Gợi ý Combo chuẩn gu (Nạp nhanh 1 chạm)', 'Curated Presets (1-Tap Load)')}</span>
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {COMBO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-left p-3.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-all cursor-pointer flex flex-col justify-between gap-2.5 group"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                  <span>{preset.targetCode}</span>
                  <span>{preset.targetCode === 'ROARCOMBO15' ? '-15%' : '-10%'}</span>
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]">
                  {lang === 'vi' ? preset.titleVi : preset.titleEn}
                </h3>
                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed">
                  {lang === 'vi' ? preset.subtitleVi : preset.subtitleEn}
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Chọn nhanh bộ này →', 'Load this preset →')}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Smart Coffee × Nuts & Cacao Pairing Advisor */}
      {smartPairings.length > 0 && (
        <section className="rounded-2xl bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#003D25] text-white p-4 sm:p-5 space-y-3 border border-[#C6A667]/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C6A667]">
                {t('ROAR TASTING PAIRING ADVISOR', 'ROAR TASTING PAIRING ADVISOR')}
              </p>
              <h2 className="text-sm sm:text-base font-bold">
                {t('Gợi ý Ghép Cặp Cà Phê × Hạt & Cacao Chuẩn Vị Barista', 'Smart Coffee × Nuts & Cacao Pairing Suggestions')}
              </h2>
            </div>
            <span className="text-[11px] text-white/75">
              {t('Thêm 1 chạm để nhanh đạt mốc -10% / -15%', '1-tap add to reach -10% / -15% faster')}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {smartPairings.map(({ product, noteVi, noteEn }) => {
              const firstVar = product.variants?.[0];
              return (
                <div
                  key={product.id}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-white shrink-0">
                    <MediaImage
                      imageKey={firstVar?.imageKey || product.image_key}
                      alt={product.name_vi}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate">{lang === 'vi' ? product.name_vi : product.name_en}</p>
                    <p className="text-[11px] text-white/80 line-clamp-2 leading-snug">{lang === 'vi' ? noteVi : noteEn}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addProductToBundle(product, 0)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111915] text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    + {t('Ghép vị', 'Pair')}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Catalog Grid (8 cols) + Live Bundle Tray (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Category Filter Tabs + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-[#16221C] p-3 rounded-xl border border-[#202020]/10 dark:border-white/10">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeCategory === tab.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:bg-[#00552B]/10'
                  }`}
                >
                  {lang === 'vi' ? tab.vi : tab.en}
                </button>
              ))}
            </div>
            <div className="relative sm:w-56 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Tìm tên, SKU...', 'Search name, SKU...')}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-xs focus:outline-none focus:border-[#00552B]"
              />
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="py-12 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Đang tải danh mục sản phẩm ROAR...', 'Loading ROAR catalog...')}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-12 text-center space-y-2 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10">
              <Coffee className="w-7 h-7 mx-auto text-[#202020]/25 dark:text-white/25" />
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Không tìm thấy sản phẩm khớp bộ lọc.', 'No products match your filter.')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredProducts.map((p) => {
                const vIdx = variantChoiceByProduct[p.id] || 0;
                const activeVar = p.variants?.[vIdx] || p.variants?.[0];
                const priceVnd = activeVar?.priceVnd || p.price_vnd;
                const priceUsd = activeVar?.priceUsd || p.price_usd;
                const inBundle = bundle.find((s) => s.product.id === p.id && s.variantIdx === vIdx);

                return (
                  <div
                    key={p.id}
                    className={`rounded-xl bg-white dark:bg-[#16221C] border overflow-hidden flex flex-col justify-between transition-all ${
                      inBundle
                        ? 'border-[#00552B] dark:border-[#C6A667] ring-1 ring-[#00552B]/20 dark:ring-[#C6A667]/25'
                        : 'border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    <div>
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className="block relative aspect-[4/4] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden"
                      >
                        <MediaImage
                          imageKey={activeVar?.imageKey || p.image_key}
                          alt={lang === 'vi' ? p.name_vi : p.name_en}
                          className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                        />
                        {inBundle && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#00552B] text-white text-[10px] font-mono font-bold shadow">
                            ×{inBundle.qty}
                          </span>
                        )}
                      </Link>
                      <div className="p-2.5 sm:p-3 space-y-1.5">
                        <p className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667] truncate">
                          {activeVar?.sku || p.sku}
                        </p>
                        <h3 className="text-xs sm:text-[13px] font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">
                          {lang === 'vi' ? p.name_vi : p.name_en}
                        </h3>
                        {p.variants && p.variants.length > 1 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {p.variants.slice(0, 2).map((v, idx) => (
                              <button
                                key={v.sku || v.label}
                                type="button"
                                onClick={() => setVariantChoiceByProduct((prev) => ({ ...prev, [p.id]: idx }))}
                                className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                                  vIdx === idx
                                    ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/20 border-[#00552B] dark:border-[#C6A667] text-[#003D25] dark:text-[#F3D79B] font-semibold'
                                    : 'border-[#202020]/12 dark:border-white/15 text-[#202020]/65 dark:text-white/65'
                                }`}
                              >
                                {lang === 'en' && v.labelEn ? v.labelEn : localizeVariantLabel(v.label, lang)}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-2.5 sm:px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(priceVnd, priceUsd)}
                      </span>
                      {inBundle ? (
                        <div className="inline-flex items-center border border-[#00552B] dark:border-[#C6A667] rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateSlotQty(p.id, vIdx, inBundle.qty - 1)}
                            className="w-7 h-7 flex items-center justify-center hover:bg-[#00552B]/10 cursor-pointer"
                            aria-label="Decrease"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-mono font-bold tabular-nums">{inBundle.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateSlotQty(p.id, vIdx, inBundle.qty + 1)}
                            className="w-7 h-7 flex items-center justify-center hover:bg-[#00552B]/10 cursor-pointer"
                            aria-label="Increase"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addProductToBundle(p, vIdx)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{t('Chọn', 'Add')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Live Bundle Tray Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/30 p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Khay Phối Combo Của Bạn', 'Your Custom Combo Tray')}</span>
              </h2>
              <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5 tabular-nums">
                {totalItemsCount} {t('sản phẩm đã chọn', 'items selected')}
              </p>
            </div>
            {bundle.length > 0 && (
              <button
                type="button"
                onClick={() => setBundle([])}
                className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
              >
                {t('Làm mới', 'Clear')}
              </button>
            )}
          </div>

          {/* 2-Step Savings Progress */}
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 space-y-2 border border-[#00552B]/12 dark:border-white/10">
            <div className="flex items-center justify-between text-xs font-semibold text-[#003D25] dark:text-[#F3D79B]">
              <span>
                {totalItemsCount < 3
                  ? t(`Thêm ${3 - totalItemsCount} món để giảm 10%`, `Add ${3 - totalItemsCount} more for -10%`)
                  : totalItemsCount < 5
                    ? t(`Đã đạt -10%! Thêm ${5 - totalItemsCount} món mở -15%`, `-10% unlocked! Add ${5 - totalItemsCount} more for -15%`)
                    : t('Đã mở khóa mức giảm tối đa -15%!', 'Max -15% tier unlocked!')}
              </span>
              <span className="font-mono tabular-nums">{totalItemsCount}/5</span>
            </div>
            <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/15 overflow-hidden relative">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
              <span className="absolute top-0 bottom-0 left-[60%] w-0.5 bg-white/80" />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60">
              <span>0</span>
              <span className={totalItemsCount >= 3 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}>
                3 {t('món (-10%)', 'items (-10%)')}
              </span>
              <span className={totalItemsCount >= 5 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}>
                5 {t('món (-15%)', 'items (-15%)')}
              </span>
            </div>
          </div>

          {/* Selected Items List */}
          {bundle.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
              {t(
                'Bấm "+ Chọn" sản phẩm bên trái hoặc chọn 1 trong 4 bộ gợi ý phía trên để bắt đầu.',
                'Tap "+ Add" on any item or pick one of the 4 curated presets above to start.'
              )}
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-2 pr-0.5">
              {bundle.map((slot) => {
                const v = slot.product.variants?.[slot.variantIdx] || slot.product.variants?.[0];
                const baseVnd = v?.priceVnd || slot.product.price_vnd;
                const baseUsd = v?.priceUsd || slot.product.price_usd;
                const priced = applyRetailPackDiscount(baseVnd, baseUsd, slot.qty, slot.product.category);
                return (
                  <div
                    key={`${slot.product.id}-${slot.variantIdx}`}
                    className="flex items-center gap-2.5 p-2 rounded-lg bg-[#F8F5EF]/70 dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10"
                  >
                    <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 bg-white">
                      <MediaImage
                        imageKey={v?.imageKey || slot.product.image_key}
                        alt={slot.product.name_vi}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                        {lang === 'vi' ? slot.product.name_vi : slot.product.name_en}
                      </p>
                      <p className="text-[10px] text-[#202020]/60 dark:text-white/60 truncate">
                        {v ? (lang === 'en' && v.labelEn ? v.labelEn : localizeVariantLabel(v.label, lang)) : 'Standard'} · {formatPrice(priced.unitPriceVnd * slot.qty)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateSlotQty(slot.product.id, slot.variantIdx, slot.qty - 1)}
                        className="w-6 h-6 rounded border border-[#202020]/15 dark:border-white/15 flex items-center justify-center text-xs cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-5 text-center text-xs font-mono font-bold tabular-nums">{slot.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateSlotQty(slot.product.id, slot.variantIdx, slot.qty + 1)}
                        className="w-6 h-6 rounded border border-[#202020]/15 dark:border-white/15 flex items-center justify-center text-xs cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSlotQty(slot.product.id, slot.variantIdx, 0)}
                        aria-label="Remove"
                        className="p-1 text-[#202020]/40 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Personalized Gift Box & Digital Greeting Card Studio */}
          <div className="rounded-xl border border-[#C6A667]/40 bg-[#FAF7F0] dark:bg-[#101A15] p-3 space-y-2.5">
            <label className="flex items-start justify-between gap-2 cursor-pointer">
              <div className="flex items-start gap-2">
                <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-[#003D25] dark:text-[#F3DFB1]">
                    {t('Đóng Hộp Quà Ép Kim + Thiệp Điện Tử', 'Luxury Gift Box + Digital Greeting Card')}
                  </p>
                  <p className="text-[10px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {totalItemsCount >= 3
                      ? t('Miễn phí cho Combo từ 3 món!', 'Complimentary for 3+ item bundles!')
                      : t('Chọn từ 3 món để được tặng hộp quà & thiệp miễn phí.', 'Add 3+ items to unlock complimentary gift wrap.')}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={enableGiftBox}
                onChange={(e) => setEnableGiftBox(e.target.checked)}
                className="mt-0.5 accent-[#00552B] w-4 h-4 cursor-pointer"
              />
            </label>

            {enableGiftBox && (
              <div className="space-y-2.5 pt-2 border-t border-[#C6A667]/25">
                <div className="flex flex-wrap gap-1">
                  {GIFT_OCCASIONS.map((occ) => (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => setGiftOccasion(occ.id)}
                      className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                        giftOccasion === occ.id
                          ? 'bg-[#00552B] text-white'
                          : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10'
                      }`}
                    >
                      {lang === 'vi' ? occ.vi : occ.en}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={giftRecipient}
                    onChange={(e) => setGiftRecipient(e.target.value)}
                    placeholder={t('Tên người nhận', 'Recipient name')}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[11px]"
                  />
                  <input
                    type="text"
                    value={giftSender}
                    onChange={(e) => setGiftSender(e.target.value)}
                    placeholder={t('Tên người gửi', 'From (Your name)')}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[11px]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder={activeOccasionMeta.defaultVi}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[11px] resize-none"
                />
                {/* Live Luxury ROAR Digital Card Preview */}
                <div className="rounded-xl bg-gradient-to-br from-[#003D25] via-[#00552B] to-[#002818] text-[#F8F5EF] p-3.5 border border-[#C6A667]/60 space-y-1.5 relative overflow-hidden">
                  <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.18em] text-[#C6A667]">
                    <span>ROAR COFFEE® GIFT CARD</span>
                    <span>{lang === 'vi' ? activeOccasionMeta.vi : activeOccasionMeta.en}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-[#F3DFB1]">
                    {t('Kính gửi:', 'Dear')} {giftRecipient.trim() || t('Người trân quý', 'Dearest Friend')},
                  </p>
                  <p className="text-[11px] italic text-white/90 leading-relaxed">“{resolvedGiftText}”</p>
                  <div className="flex items-center justify-between pt-1 text-[10px] text-[#C6A667]">
                    <span>— {giftSender.trim() || 'ROAR COFFEE®'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const text = `🎁 ROAR COFFEE® (${activeOccasionMeta.vi})\nGửi: ${giftRecipient.trim() || 'Bạn'}\n"${resolvedGiftText}"\n— ${giftSender.trim() || 'ROAR COFFEE®'}`;
                        void navigator.clipboard?.writeText(text);
                        showToast(t('Đã sao chép thiệp chúc mừng điện tử!', 'Copied digital greeting card!'));
                      }}
                      className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {t('Chép thiệp', 'Copy')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Price Summary */}
          <div className="space-y-1.5 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-xs">
            <div className="flex items-center justify-between text-[#202020]/70 dark:text-[#F1EFEA]/70">
              <span>{t('Tạm tính sản phẩm', 'Items Subtotal')}</span>
              <span className="font-mono tabular-nums">{formatPrice(subtotalVnd)}</span>
            </div>
            <div className="flex items-center justify-between text-[#00552B] dark:text-[#C6A667] font-semibold">
              <span className="inline-flex items-center gap-1">
                <Tag className="w-3.5 h-3.5" />
                <span>
                  {unlockedTier
                    ? `${unlockedTier.code} (-${unlockedTier.pct}%)`
                    : t('Ưu đãi Combo', 'Combo Savings')}
                </span>
              </span>
              <span className="font-mono tabular-nums">
                {estimatedComboDiscountVnd > 0 ? `-${formatPrice(estimatedComboDiscountVnd)}` : '0 ₫'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm font-bold pt-1 text-[#202020] dark:text-[#F1EFEA]">
              <span>{t('Ước tính sau giảm', 'Estimated Bundle Total')}</span>
              <span className="text-base font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {formatPrice(finalEstimateVnd)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={bundle.length === 0}
            onClick={handleCheckoutBundle}
            className="w-full py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Check className="w-4 h-4" />
            <span>
              {unlockedTier
                ? t(`Thêm Combo vào giỏ + Áp mã ${unlockedTier.code}`, `Add Combo + Apply ${unlockedTier.code}`)
                : t('Thêm toàn bộ vào giỏ hàng', 'Add All to Cart')}
            </span>
          </button>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      {bundle.length > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#131F19] border-t border-[#202020]/15 dark:border-[#C6A667]/30 px-4 py-3 flex items-center justify-between gap-3 shadow-2xl">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] truncate">
              {totalItemsCount} {t('món', 'items')}
              {unlockedTier ? ` · ${unlockedTier.code} (-${unlockedTier.pct}%)` : ''}
            </p>
            <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] font-mono tabular-nums">
              {formatPrice(finalEstimateVnd)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCheckoutBundle}
            className="px-4 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            {t('Thêm Combo vào giỏ', 'Add Combo')}
          </button>
        </div>
      )}
    </div>
  );
};
