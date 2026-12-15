import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Calculator,
  Calendar,
  Check,
  Coffee,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import { SmartRestockBirthdayHub } from '../components/SmartRestockBirthdayHub';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

interface SubscriptionRow {
  id: number;
  product_slug: string;
  product_name_vi: string;
  product_name_en: string;
  variant_label: string;
  grind_type: string;
  quantity: number;
  frequency_days: number;
  unit_price_vnd: number;
  discount_pct: number;
  status: 'active' | 'paused' | 'cancelled';
  shipping_address: string;
  notes: string;
  next_delivery_date: string;
  total_deliveries: number;
  image_key?: string;
}

const GRIND_OPTIONS = [
  { id: 'whole_bean', vi: 'Nguyên hạt (Giữ hương lâu nhất)', en: 'Whole Bean (Peak freshness)' },
  { id: 'phin', vi: 'Xay Phin Truyền Thống (Vừa)', en: 'Vietnamese Phin Grind (Medium)' },
  { id: 'espresso', vi: 'Xay Máy Espresso (Mịn)', en: 'Espresso Machine (Fine)' },
  { id: 'pourover', vi: 'Xay Pour-Over / V60 (Trung bình thô)', en: 'Pour-Over / V60 (Medium-Coarse)' },
  { id: 'coldbrew', vi: 'Xay Cold Brew (Thô)', en: 'Cold Brew (Coarse)' },
  { id: 'standard_pack', vi: 'Nguyên bản đóng túi zip / Hộp tiêu chuẩn ROAR', en: 'Original Sealed ROAR Pack / Box' },
];

const SUB_CATEGORY_TABS = [
  { id: 'all', vi: 'Tất cả SP', en: 'All' },
  { id: 'roasted', vi: 'Cà phê Rang', en: 'Roasted' },
  { id: 'drip_bag', vi: 'Phin giấy', en: 'Drip Bag' },
  { id: 'instant', vi: 'Hòa tan', en: 'Instant' },
  { id: 'nuts_snacks_cacao', vi: 'Hạt & Cacao', en: 'Nuts & Cacao' },
  { id: 'pepper', vi: 'Tiêu Tây Nguyên', en: 'Pepper' },
];

const FREQUENCY_OPTIONS = [
  { days: 14, discountPct: 15, vi: 'Mỗi 14 ngày', en: 'Every 14 Days', noteVi: 'Tiết kiệm cao nhất · Uống & ăn hạt mỗi ngày', noteEn: 'Highest savings · Daily ritual' },
  { days: 15, discountPct: 13, vi: 'Mỗi 15 ngày', en: 'Every 15 Days', noteVi: 'Giao 2 kỳ/tháng (mùng 1 & ngày 15)', noteEn: 'Twice monthly (1st & 15th)' },
  { days: 30, discountPct: 12, vi: 'Mỗi 30 ngày', en: 'Every 30 Days', noteVi: 'Phổ biến nhất · Giao định kỳ hàng tháng', noteEn: 'Most popular · Monthly fresh drop' },
  { days: 45, discountPct: 10, vi: 'Mỗi 45 ngày', en: 'Every 45 Days', noteVi: 'Thong thả · Thưởng thức cuối tuần', noteEn: 'Relaxed pace · Weekend ritual' },
];

export const SubscriptionPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const navigate = useNavigate();
  const { user, apiFetch, addToCart, setPendingVoucherCode, formatPrice, showToast, refreshUser } = useStore();
  const [searchParams] = useSearchParams();
  const requestedProduct = searchParams.get('product') || '';

  const [products, setProducts] = useState<Product[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [selectedSlug, setSelectedSlug] = useState(requestedProduct);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [grindType, setGrindType] = useState('whole_bean');
  const [quantity, setQuantity] = useState(1);
  const [frequencyDays, setFrequencyDays] = useState(30);
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [subCategoryFilter, setSubCategoryFilter] = useState('all');
  const [subSearch, setSubSearch] = useState('');
  const [autoReminder, setAutoReminder] = useState(true);

  // Auto-Pilot Smart Cadence Calculator state
  const [calcPeople, setCalcPeople] = useState(2);
  const [calcCupsPerDay, setCalcCupsPerDay] = useState(1);

  const retailCoffees = useMemo(
    () =>
      products.filter(
        (p) =>
          (p.category === 'roasted' ||
            p.category === 'roasted_beans' ||
            p.category === 'drip_bag' ||
            p.category === 'instant' ||
            p.category === 'nuts_snacks_cacao' ||
            p.category === 'pepper') &&
          p.status === 'active'
      ),
    [products]
  );

  const filteredSubProducts = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return retailCoffees.filter((p) => {
      if (subCategoryFilter !== 'all') {
        if (subCategoryFilter === 'roasted') {
          if (p.category !== 'roasted' && p.category !== 'roasted_beans') return false;
        } else if (p.category !== subCategoryFilter) {
          return false;
        }
      }
      if (!q) return true;
      return `${p.name_vi} ${p.name_en} ${p.sku}`.toLowerCase().includes(q);
    });
  }, [retailCoffees, subCategoryFilter, subSearch]);

  const selectedProduct = useMemo(
    () => retailCoffees.find((p) => p.slug === selectedSlug) || retailCoffees[0] || null,
    [retailCoffees, selectedSlug]
  );

  const isBeanProduct =
    selectedProduct?.category === 'roasted' || selectedProduct?.category === 'roasted_beans';

  useEffect(() => {
    setLoading(true);
    apiFetch('/api/products?limit=200')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: Product[] = Array.isArray(d?.products) ? d.products : [];
        setProducts(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const loadSubscriptions = async () => {
    if (!user) {
      setSubscriptions([]);
      return;
    }
    try {
      const res = await apiFetch('/api/subscriptions');
      if (res.ok) {
        const d = await res.json();
        setSubscriptions(Array.isArray(d?.subscriptions) ? d.subscriptions : []);
      }
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadSubscriptions();
  }, [user]);

  useEffect(() => {
    if (retailCoffees.length === 0) return;
    const match = requestedProduct ? retailCoffees.find((p) => p.slug === requestedProduct) : null;
    if (match) {
      setSelectedSlug(match.slug);
    } else if (!selectedSlug) {
      setSelectedSlug(retailCoffees[0].slug);
    }
  }, [retailCoffees, requestedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const variants = Array.isArray(selectedProduct.variants) ? selectedProduct.variants : [];
    if (variants.length > 0 && !variants.some((v) => v.label === selectedVariant)) {
      setSelectedVariant(variants[0].label);
    }
    const needsGrind =
      selectedProduct.category === 'roasted' || selectedProduct.category === 'roasted_beans';
    if (!needsGrind) {
      setGrindType('standard_pack');
    } else if (grindType === 'standard_pack') {
      setGrindType('whole_bean');
    }
  }, [selectedProduct]);

  useEffect(() => {
    if (user?.addresses && user.addresses.length > 0 && !shippingAddress) {
      const first = user.addresses[0];
      const composed = [first.street, first.ward, first.district, first.city].filter(Boolean).join(', ');
      if (composed) setShippingAddress(composed);
    }
  }, [user]);

  const selectedFreqObj = FREQUENCY_OPTIONS.find((f) => f.days === frequencyDays) || FREQUENCY_OPTIONS[1];
  const matchedVariantObj = selectedProduct?.variants?.find((v) => v.label === selectedVariant) || selectedProduct?.variants?.[0];
  const unitPriceVnd = Number(matchedVariantObj?.priceVnd || selectedProduct?.price_vnd || 0);
  const regularSubtotal = unitPriceVnd * quantity;
  const discountedSubtotal = Math.round(regularSubtotal * (1 - selectedFreqObj.discountPct / 100));
  const perDeliverySaving = regularSubtotal - discountedSubtotal;
  const deliveriesPerYear = Math.round(365 / frequencyDays);
  const annualSaving = perDeliverySaving * deliveriesPerYear + 30000 * deliveriesPerYear;

  const autoPilotRec = useMemo(() => {
    const dailyCups = calcPeople * calcCupsPerDay;
    const monthlyGrams = dailyCups * 18 * 30;
    const cafeYearCost = dailyCups * 45000 * 365;
    const roarCupCost = 7500;
    const roarYearCost = dailyCups * roarCupCost * 365;
    const vsCafeAnnualSaving = Math.max(0, cafeYearCost - roarYearCost);

    if (monthlyGrams <= 550) {
      return {
        packLabelVi: '1 gói 250g / kỳ',
        packLabelEn: '1 × 250g pack',
        freqDays: 14,
        qty: 1,
        monthlyGrams,
        vsCafeAnnualSaving,
      };
    }
    if (monthlyGrams <= 1200) {
      return {
        packLabelVi: '1 gói 500g (hoặc 2 × 250g) / kỳ',
        packLabelEn: '1 × 500g (or 2 × 250g)',
        freqDays: 15,
        qty: 2,
        monthlyGrams,
        vsCafeAnnualSaving,
      };
    }
    const kgBags = Math.max(2, Math.min(8, Math.ceil(monthlyGrams / 500)));
    return {
      packLabelVi: `${kgBags} gói / tháng (Tiết kiệm Văn Phòng)`,
      packLabelEn: `${kgBags} packs / month (Office Tier)`,
      freqDays: 30,
      qty: kgBags,
      monthlyGrams,
      vsCafeAnnualSaving,
    };
  }, [calcPeople, calcCupsPerDay]);

  const nextThreeRoastDates = useMemo(() => {
    const out: Array<{ cycle: number; roastDate: string; doorDate: string }> = [];
    const base = new Date();
    for (let i = 0; i < 3; i++) {
      const roast = new Date(base.getTime() + (i * frequencyDays + 1) * 86400000);
      const door = new Date(roast.getTime() + 2 * 86400000);
      const fmt = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      out.push({ cycle: i + 1, roastDate: fmt(roast), doorDate: fmt(door) });
    }
    return out;
  }, [frequencyDays]);

  const applyPresetPlan = (preset: 'personal' | 'family' | 'office') => {
    if (preset === 'personal') {
      setCalcPeople(1);
      setCalcCupsPerDay(1);
      setQuantity(1);
      setFrequencyDays(14);
      showToast(t('Đã chọn Gói Cá Nhân (250g · 14 ngày · -15%)', 'Applied Personal Plan (250g · 14d · -15%)'));
    } else if (preset === 'family') {
      setCalcPeople(2);
      setCalcCupsPerDay(2);
      setQuantity(2);
      setFrequencyDays(15);
      showToast(t('Đã chọn Gói Gia Đình (500g · 15 ngày · -13%)', 'Applied Family Plan (500g · 15d · -13%)'));
    } else {
      setCalcPeople(8);
      setCalcCupsPerDay(2);
      setQuantity(4);
      setFrequencyDays(30);
      showToast(t('Đã chọn Gói Văn Phòng (2kg · 30 ngày · -12%)', 'Applied Office Plan (2kg · 30d · -12%)'));
    }
  };

  const handleGuestCycle1Checkout = () => {
    if (!selectedProduct) return;
    addToCart({
      productId: selectedProduct.id,
      slug: selectedProduct.slug,
      sku: selectedProduct.sku,
      nameVi: `${selectedProduct.name_vi} (Kỳ 1 Định Kỳ · ${frequencyDays} ngày)`,
      nameEn: `${selectedProduct.name_en} (Cycle 1 · Every ${frequencyDays}d)`,
      variantLabel: `${selectedVariant || matchedVariantObj?.label || '250g'} · ${isBeanProduct ? grindLabel(grindType) : 'Standard'}`,
      unitPriceVnd: unitPriceVnd || selectedProduct.price_vnd,
      unitPriceUsd: Number(matchedVariantObj?.priceUsd || selectedProduct.price_usd),
      quantity,
      imageKey: selectedProduct.image_key,
    });
    setPendingVoucherCode('ROARCOMBO15');
    showToast(
      t(
        'Đã thêm Kỳ 1 Gói Định Kỳ vào giỏ hàng + tự động áp mã -15% ROARCOMBO15 (không cần đăng nhập)!',
        'Cycle 1 added to cart + auto-applied -15% ROARCOMBO15 (no login required)!'
      )
    );
    navigate(localePath('/checkout'));
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedProduct) return;
    if (!shippingAddress.trim()) {
      showToast(t('Vui lòng nhập địa chỉ giao hàng định kỳ.', 'Please enter your delivery address.'));
      return;
    }
    setSubmitting(true);
    try {
      const composedNote = [
        notes.trim(),
        autoReminder ? '[Nhắc gia hạn trước 2 ngày qua Email/Zalo]' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const res = await apiFetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productSlug: selectedProduct.slug,
          variantLabel: selectedVariant || matchedVariantObj?.label || '250g',
          grindType: isBeanProduct ? grindType : 'standard_pack',
          quantity,
          frequencyDays,
          shippingAddress: shippingAddress.trim(),
          notes: composedNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data?.error || t('Không thể tạo gói giao định kỳ.', 'Could not activate subscription.'));
        return;
      }
      showToast(
        t(
          `Kích hoạt gói giao định kỳ -${selectedFreqObj.discountPct}% thành công (+25 điểm ROAR)!`,
          `ROAR Subscription (-${selectedFreqObj.discountPct}%) activated (+25 ROAR pts)!`
        )
      );
      setNotes('');
      await Promise.all([loadSubscriptions(), refreshUser()]);
    } finally {
      setSubmitting(false);
    }
  };

  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [swapSlug, setSwapSlug] = useState<string>('');
  const [swapGrind, setSwapGrind] = useState<string>('phin');
  const [swapFreq, setSwapFreq] = useState<number>(30);

  const handleSubAction = async (
    id: number,
    payload: {
      status?: string;
      action?: 'skip_cycle' | 'deliver_now';
      productSlug?: string;
      grindType?: string;
      frequencyDays?: number;
    },
    successMsg: string
  ) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        showToast(successMsg);
        setEditingSubId(null);
        await loadSubscriptions();
      }
    } finally {
      setBusyId(null);
    }
  };

  const grindLabel = (code: string) => {
    const found = GRIND_OPTIONS.find((g) => g.id === code);
    return found ? (lang === 'vi' ? found.vi : found.en) : code;
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1512] pb-20">
      {/* Editorial Hero */}
      <section className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="max-w-3xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              {t('ROAR SUBSCRIBE & SAVE · CÀ PHÊ · HẠT DINH DƯỠNG · CACAO ĐỊNH KỲ', 'ROAR SUBSCRIBE & SAVE · COFFEE · NUTS · CACAO ON YOUR SCHEDULE')}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-serif font-semibold tracking-tight text-white leading-tight">
              {t('Giao Định Kỳ Cà Phê Rang Mới, Hạt Dinh Dưỡng & Cacao — Giảm Đến 15%.', 'Fresh Roasted Coffee, Nuts & Cacao Delivered Automatically — Save up to 15%.')}
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed max-w-2xl">
              {t(
                'Chọn bất kỳ sản phẩm nào từ Cà phê rang, Phin giấy, Hòa tan đến Hạt điều, Mắc ca, Granola & Cacao. Chu kỳ linh hoạt 14/15/30/45 ngày kèm Freeship toàn quốc.',
                'Subscribe to Roasted Coffee, Drip Bags, Instant, Cashews, Macadamias, Granola & Cacao. Flexible 14/15/30/45-day cadences with Free Nationwide Shipping.'
              )}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-4 border-t border-white/15">
            {[
              { icon: Sparkles, title: t('Giảm cố định 10–15%', 'Save 10–15% Always'), sub: t('Trừ trực tiếp mọi kỳ giao', 'Applied automatically every cycle') },
              { icon: Truck, title: t('Freeship Toàn Quốc', 'Free Nationwide Shipping'), sub: t('Không giới hạn giá trị đơn', 'No minimum order threshold') },
              { icon: Coffee, title: t('Rang Mới Trước 48h', 'Roasted Within 48h'), sub: t('Kèm mã lô truy xuất mẻ rang', 'Includes traceable roast batch code') },
              { icon: ShieldCheck, title: t('Linh Hoạt 100%', 'Full Control Anytime'), sub: t('Bỏ qua kỳ, tạm dừng hoặc hủy 1 chạm', 'Skip, pause, or cancel in one tap') },
            ].map((item) => (
              <div key={item.title} className="bg-white/5 border border-white/10 rounded-lg p-3">
                <div className="flex items-center gap-1.5">
                  <item.icon className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                  <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                </div>
                <p className="text-[11px] text-white/65 mt-0.5 line-clamp-1">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Configurator */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
        {/* AUTO-PILOT SMART CADENCE CALCULATOR & 3 ONE-TAP PRESETS */}
        <div className="bg-white dark:bg-[#131D19] border border-[#00552B]/20 dark:border-[#C6A667]/25 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5" />
                {t('ROAR AUTO-PILOT · TÍNH NHANH CHU KỲ & TIẾT KIỆM SO VỚI QUÁN', 'ROAR AUTO-PILOT · SMART CADENCE & SAVINGS CALCULATOR')}
              </p>
              <h2 className="text-lg sm:text-xl font-serif font-semibold text-[#202020] dark:text-white mt-0.5">
                {t('Chọn 1 chạm gói chuẩn hoặc tính theo số ly uống mỗi ngày', 'Pick a 1-tap preset plan or calculate by daily cups')}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPresetPlan('personal')}
                className="px-3 py-1.5 rounded-lg border border-[#00552B]/25 bg-[#00552B]/5 hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <User className="w-3.5 h-3.5" />
                <span>{t('Cá Nhân · 250g/14d (-15%)', 'Personal · 250g/14d')}</span>
              </button>
              <button
                type="button"
                onClick={() => applyPresetPlan('family')}
                className="px-3 py-1.5 rounded-lg border border-[#00552B]/25 bg-[#00552B]/5 hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t('Gia Đình · 500g/15d (-13%)', 'Family · 500g/15d')}</span>
              </button>
              <button
                type="button"
                onClick={() => applyPresetPlan('office')}
                className="px-3 py-1.5 rounded-lg border border-[#C6A667]/45 bg-[#C6A667]/12 hover:bg-[#C6A667] hover:text-[#0E1512] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{t('Văn Phòng · 2kg/30d (-12%)', 'Office · 2kg/30d')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-2 border-t border-[#202020]/10 dark:border-white/10">
            <div className="md:col-span-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#202020]/70 dark:text-white/70">{t('Số người uống', 'People')}</span>
                  <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{calcPeople}</strong>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={calcPeople}
                  onChange={(e) => setCalcPeople(Number(e.target.value))}
                  className="w-full accent-[#00552B] cursor-pointer"
                />
              </div>
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#202020]/70 dark:text-white/70">{t('Ly / người / ngày', 'Cups / day')}</span>
                  <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{calcCupsPerDay}</strong>
                </div>
                <input
                  type="range"
                  min={1}
                  max={4}
                  value={calcCupsPerDay}
                  onChange={(e) => setCalcCupsPerDay(Number(e.target.value))}
                  className="w-full accent-[#00552B] cursor-pointer"
                />
              </div>
            </div>

            <div className="md:col-span-7 rounded-xl bg-[#003D25] text-white p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] text-white/75">
                  {t(
                    `Gợi ý chuẩn (~${autoPilotRec.monthlyGrams.toLocaleString('vi-VN')}g/tháng):`,
                    `Recommended (~${autoPilotRec.monthlyGrams.toLocaleString()}g/mo):`
                  )}{' '}
                  <strong className="text-[#E6CC93]">
                    {lang === 'vi' ? autoPilotRec.packLabelVi : autoPilotRec.packLabelEn} · {autoPilotRec.freqDays}d
                  </strong>
                </p>
                <p className="text-xs text-[#7CE0A8] font-semibold tabular-nums">
                  {t(
                    `Tiết kiệm ~${formatPrice(autoPilotRec.vsCafeAnnualSaving)}/năm so với mua ly quán 45.000₫`,
                    `Save ~${formatPrice(autoPilotRec.vsCafeAnnualSaving)}/year vs 45K VND café cups`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuantity(autoPilotRec.qty);
                  setFrequencyDays(autoPilotRec.freqDays);
                  showToast(t('Đã áp dụng chu kỳ Auto-Pilot tối ưu!', 'Applied optimal Auto-Pilot cadence!'));
                }}
                className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] text-xs font-bold cursor-pointer shrink-0"
              >
                {t('Áp dụng gợi ý', 'Apply Recommendation')}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Step-by-step configurator */}
          <form onSubmit={handleSubscribe} className="lg:col-span-7 space-y-4">
            {/* Step 1: Select Coffee */}
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/10 dark:border-white/10 rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                    {t('Bước 01', 'Step 01')}
                  </span>
                  <h2 className="text-lg font-serif font-semibold text-[#202020] dark:text-white">
                    {t('Chọn sản phẩm giao định kỳ (Cà phê, Hạt & Cacao)', 'Choose your recurring product (Coffee, Nuts & Cacao)')}
                  </h2>
                </div>
                <Link
                  to={localePath('/trace')}
                  className="text-xs font-medium text-[#00552B] dark:text-[#C6A667] hover:underline"
                >
                  {t('Xem lịch rang mới nhất →', 'View fresh roast schedule →')}
                </Link>
              </div>

              {/* Category Tabs & Quick Search */}
              <div className="space-y-2.5 mb-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {SUB_CATEGORY_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSubCategoryFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        subCategoryFilter === tab.id
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-white/75 hover:bg-[#00552B]/10'
                      }`}
                    >
                      {lang === 'vi' ? tab.vi : tab.en}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder={t('Tìm nhanh cà phê, điều, mắc ca, granola, cacao...', 'Search coffee, cashews, macadamia, granola, cacao...')}
                  className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-3 py-2 text-xs"
                />
              </div>

              {loading ? (
                <div className="py-10 text-center text-sm text-[#202020]/60 dark:text-white/60">
                  {t('Đang tải toàn bộ danh mục ROAR...', 'Loading ROAR catalog...')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                  {filteredSubProducts.map((p) => {
                    const active = selectedProduct?.slug === p.slug;
                    return (
                      <button
                        type="button"
                        key={p.slug}
                        onClick={() => setSelectedSlug(p.slug)}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#C6A667]/10'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                        }`}
                      >
                        <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F3EFE6] dark:bg-white/5 shrink-0">
                          <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#202020] dark:text-white truncate">
                            {lang === 'vi' ? p.name_vi : p.name_en}
                          </p>
                          <p className="text-xs text-[#202020]/60 dark:text-white/60 truncate">
                            {lang === 'vi' ? p.tasting_notes_vi || p.subtitle_vi : p.tasting_notes_en || p.subtitle_en}
                          </p>
                          <p className="text-xs font-mono font-semibold text-[#00552B] dark:text-[#C6A667] mt-1 tabular-nums">
                            {formatPrice(p.price_vnd, p.price_usd)}
                          </p>
                        </div>
                        {active && <Check className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                      </button>
                    );
                  })}
                  {filteredSubProducts.length === 0 && (
                    <p className="col-span-2 text-center py-6 text-xs opacity-60">
                      {t('Không có sản phẩm phù hợp từ khóa tìm kiếm.', 'No products match your search.')}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Weight, Grind & Quantity */}
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                  {t('Bước 02', 'Step 02')}
                </span>
                <h2 className="text-lg font-serif font-semibold text-[#202020] dark:text-white">
                  {t('Tùy chỉnh quy cách & độ xay chuẩn dụng cụ', 'Customize weight, grind & quantity')}
                </h2>
              </div>

              {selectedProduct && selectedProduct.variants && selectedProduct.variants.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-white/70 mb-2">
                    {t('Quy cách đóng gói', 'Pack Size')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.variants.map((v) => (
                      <button
                        type="button"
                        key={v.label}
                        onClick={() => setSelectedVariant(v.label)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition cursor-pointer tabular-nums ${
                          selectedVariant === v.label
                            ? 'bg-[#00552B] text-white border-[#00552B]'
                            : 'bg-transparent text-[#202020] dark:text-white border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                        }`}
                      >
                        {v.label} · {formatPrice(v.priceVnd, v.priceUsd)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-white/70 mb-2">
                    {isBeanProduct
                      ? t('Độ xay hạt (Xay ngay trước khi đóng gói)', 'Grind Setting (Ground fresh before sealing)')
                      : t('Quy cách chế biến / đóng gói', 'Preparation / Packaging')}
                  </label>
                  {isBeanProduct ? (
                    <select
                      value={grindType}
                      onChange={(e) => setGrindType(e.target.value)}
                      className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:border-[#00552B]"
                    >
                      {GRIND_OPTIONS.filter((g) => g.id !== 'standard_pack').map((g) => (
                        <option key={g.id} value={g.id}>
                          {lang === 'vi' ? g.vi : g.en}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="w-full rounded-xl border border-[#00552B]/25 bg-[#00552B]/5 dark:bg-[#C6A667]/10 px-3.5 py-2.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {t('Nguyên bản đóng túi zip / Hộp tiêu chuẩn ROAR (Hàng lô mới nhất)', 'Original Sealed ROAR Pouch / Box (Freshest Production Lot)')}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-white/70 mb-2">
                    {t('Số lượng mỗi kỳ', 'Qty per Delivery')}
                  </label>
                  <div className="flex items-center border border-[#202020]/15 dark:border-white/15 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-10 h-10 text-base font-semibold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="flex-1 text-center text-sm font-mono font-semibold tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                      className="w-10 h-10 text-base font-semibold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Cadence & Address */}
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                  {t('Bước 03', 'Step 03')}
                </span>
                <h2 className="text-lg font-serif font-semibold text-[#202020] dark:text-white">
                  {t('Chọn chu kỳ giao & địa chỉ nhận', 'Select delivery cadence & address')}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FREQUENCY_OPTIONS.map((opt) => {
                  const active = frequencyDays === opt.days;
                  return (
                    <button
                      type="button"
                      key={opt.days}
                      onClick={() => setFrequencyDays(opt.days)}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#C6A667]/10'
                          : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#202020] dark:text-white">
                          {lang === 'vi' ? opt.vi : opt.en}
                        </span>
                        <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                          -{opt.discountPct}%
                        </span>
                      </div>
                      <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-1 leading-snug">
                        {lang === 'vi' ? opt.noteVi : opt.noteEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-white/70 mb-1.5">
                    {t('Địa chỉ giao định kỳ *', 'Delivery Address *')}
                  </label>
                  <input
                    type="text"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder={t('Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố...', 'Street address, district, city...')}
                    className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:border-[#00552B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]/70 dark:text-white/70 mb-1.5">
                    {t('Ghi chú rang / giờ giao ưa thích (tuỳ chọn)', 'Roast / delivery time note (optional)')}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t('Ví dụ: Giao giờ hành chính, gửi kèm phiếu thông số mẻ rang...', 'e.g., Deliver weekday mornings, include brew card...')}
                    className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-3.5 py-2.5 text-sm text-[#202020] dark:text-white focus:outline-none focus:border-[#00552B]"
                  />
                </div>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 cursor-pointer">
                  <div className="text-xs">
                    <p className="font-semibold text-[#202020] dark:text-white">
                      {t('Nhắc gia hạn tự động trước 2 ngày (Email / Zalo)', '2-Day Advance Renewal Reminder (Email / Zalo)')}
                    </p>
                    <p className="text-[11px] opacity-65">
                      {t('Giúp bạn dễ dàng đổi món hoặc bỏ qua kỳ trước khi xưởng đóng gói.', 'Easily swap products or skip a drop before packing.')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoReminder}
                    onChange={(e) => setAutoReminder(e.target.checked)}
                    className="accent-[#00552B] w-4 h-4 shrink-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </form>

          {/* Right 5 cols: Sticky Summary */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-2xl p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#202020]/10 dark:border-white/10 pb-4">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-widest text-[#C6A667]">
                    {t('Tóm tắt gói định kỳ', 'Subscription Summary')}
                  </p>
                  <h3 className="text-lg font-serif font-semibold text-[#202020] dark:text-white mt-0.5">
                    {selectedProduct ? (lang === 'vi' ? selectedProduct.name_vi : selectedProduct.name_en) : '—'}
                  </h3>
                </div>
                {selectedProduct && (
                  <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#202020]/10 dark:border-white/10 shrink-0">
                    <MediaImage imageKey={selectedProduct.image_key} alt={selectedProduct.name_vi} className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#202020]/65 dark:text-white/65">{t('Quy cách × Số lượng', 'Pack × Qty')}</dt>
                  <dd className="font-medium text-[#202020] dark:text-white tabular-nums">
                    {selectedVariant || '250g'} × {quantity}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#202020]/65 dark:text-white/65">{t('Độ xay', 'Grind')}</dt>
                  <dd className="font-medium text-[#202020] dark:text-white text-right">{grindLabel(grindType)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#202020]/65 dark:text-white/65">{t('Chu kỳ giao', 'Cadence')}</dt>
                  <dd className="font-medium text-[#00552B] dark:text-[#C6A667]">
                    {lang === 'vi' ? selectedFreqObj.vi : selectedFreqObj.en} (-{selectedFreqObj.discountPct}%)
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#202020]/65 dark:text-white/65">{t('Vận chuyển', 'Shipping')}</dt>
                  <dd className="font-semibold text-[#00552B] dark:text-[#7CE0A8]">{t('Miễn phí (0 ₫)', 'Free (0 ₫)')}</dd>
                </div>
              </dl>

              <div className="border-t border-[#202020]/10 dark:border-white/10 pt-4 space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#202020]/60 dark:text-white/60">{t('Giá niêm yết mỗi kỳ', 'Regular price')}</span>
                  <span className="text-sm line-through text-[#202020]/45 dark:text-white/45 tabular-nums">
                    {formatPrice(regularSubtotal)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[#202020] dark:text-white">
                    {t('Giá gói định kỳ mỗi kỳ', 'Subscriber price')}
                  </span>
                  <span className="text-2xl font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {formatPrice(discountedSubtotal)}
                  </span>
                </div>
                <p className="text-xs text-[#00552B] dark:text-[#7CE0A8] font-medium tabular-nums">
                  {t(
                    `Tiết kiệm ước tính ~${formatPrice(annualSaving)}/năm + Tặng ngay +25 điểm ROAR`,
                    `Estimated savings ~${formatPrice(annualSaving)}/year + Instant +25 ROAR points`
                  )}
                </p>
              </div>

              {/* Next 3 Roast-to-Door Dates Preview */}
              <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-2">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                  {t('Lịch Rang → Giao tận cửa 3 kỳ đầu dự kiến', 'Next 3 Roast-to-Door Estimated Drops')}
                </p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {nextThreeRoastDates.map((d) => (
                    <div key={d.cycle} className="rounded-lg bg-white dark:bg-[#131D19] border border-[#202020]/10 dark:border-white/10 py-1.5 px-1">
                      <p className="text-[10px] font-mono text-[#202020]/55 dark:text-white/55">
                        {t(`Kỳ ${d.cycle}`, `Drop ${d.cycle}`)}
                      </p>
                      <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#7CE0A8] tabular-nums">
                        {d.doorDate}
                      </p>
                      <p className="text-[9px] text-[#202020]/55 dark:text-white/50">
                        {t(`Rang ${d.roastDate}`, `Roast ${d.roastDate}`)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={!selectedProduct}
                  onClick={handleGuestCycle1Checkout}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] disabled:opacity-50 text-[#0E1512] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {t('Đặt ngay Kỳ 1 (-15% ROARCOMBO15 · Không cần đăng nhập)', '1-Tap Checkout Cycle 1 (-15% · No Login)')}
                  </span>
                </button>

                {user ? (
                  <button
                    type="button"
                    disabled={submitting || !selectedProduct}
                    onClick={handleSubscribe}
                    className="w-full py-3 px-5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
                    {submitting
                      ? t('Đang kích hoạt gói...', 'Activating plan...')
                      : t(`Lưu lịch Tự Động Định Kỳ vào Tài khoản (-${selectedFreqObj.discountPct}%)`, `Save Auto-Schedule to Account (-${selectedFreqObj.discountPct}%)`)}
                  </button>
                ) : (
                  <Link
                    to={localePath('/account')}
                    className="w-full py-2.5 px-4 rounded-xl border border-[#00552B]/30 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 font-semibold text-xs flex items-center justify-center gap-2 transition"
                  >
                    {t('Hoặc đăng nhập để lưu lịch tự giao + nhận +25 điểm →', 'Or sign in to save auto-schedule + earn +25 pts →')}
                  </Link>
                )}
              </div>

              <p className="text-[11px] text-[#202020]/55 dark:text-white/55 text-center leading-relaxed">
                {t(
                  'Thanh toán linh hoạt COD hoặc Chuyển khoản khi mẻ rang xuất kho. Có thể tạm dừng, đổi hạt hoặc hủy bất cứ lúc nào trong Tài khoản.',
                  'Pay flexibly on dispatch (COD or Bank Transfer). Pause, swap roasts, or cancel anytime from your Account.'
                )}
              </p>
            </div>
          </aside>
        </div>

        {/* Logged-in User's Active Subscriptions */}
        {user && (
          <div className="mt-14 pt-10 border-t border-[#202020]/10 dark:border-white/10">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                  {t('Quản lý gói của bạn', 'Your Active Plans')}
                </p>
                <h2 className="text-2xl font-serif font-semibold text-[#202020] dark:text-white mt-1">
                  {t('Lịch giao cà phê định kỳ của', 'Subscriptions for')} {user.fullName}
                </h2>
              </div>
              <span className="text-xs font-mono text-[#202020]/60 dark:text-white/60 tabular-nums">
                {subscriptions.filter((s) => s.status === 'active').length} {t('gói đang hoạt động', 'active plans')}
              </span>
            </div>

            {subscriptions.length === 0 ? (
              <div className="bg-white dark:bg-[#131D19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-8 text-center">
                <Calendar className="w-8 h-8 text-[#C6A667] mx-auto mb-2" />
                <p className="text-sm text-[#202020]/70 dark:text-white/70">
                  {t(
                    'Bạn chưa có gói giao định kỳ nào. Hãy chọn hạt ở trên để nhận ưu đãi -15% & Freeship trọn đời!',
                    'No active subscriptions yet. Configure your first plan above for up to 15% off & Free Shipping!'
                  )}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {subscriptions.map((sub) => {
                  const netPerDelivery = Math.round(sub.unit_price_vnd * sub.quantity * (1 - sub.discount_pct / 100));
                  const isBusy = busyId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {sub.image_key && (
                            <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#202020]/10 dark:border-white/10 shrink-0">
                              <MediaImage imageKey={sub.image_key} alt={sub.product_name_vi} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold text-[#202020] dark:text-white truncate">
                              {lang === 'vi' ? sub.product_name_vi : sub.product_name_en}
                            </h3>
                            <p className="text-xs text-[#202020]/65 dark:text-white/65">
                              {sub.variant_label} × {sub.quantity} · {grindLabel(sub.grind_type)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono uppercase tracking-wider px-2.5 py-1 rounded border shrink-0 ${
                            sub.status === 'active'
                              ? 'border-[#00552B]/30 text-[#00552B] dark:border-[#7CE0A8]/30 dark:text-[#7CE0A8]'
                              : sub.status === 'paused'
                              ? 'border-[#C6A667]/40 text-[#9B7830] dark:text-[#C6A667]'
                              : 'border-red-500/30 text-red-600 dark:text-red-400'
                          }`}
                        >
                          {sub.status === 'active'
                            ? t('Đang chạy', 'Active')
                            : sub.status === 'paused'
                            ? t('Tạm dừng', 'Paused')
                            : t('Đã hủy', 'Cancelled')}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs bg-[#F8F5EF] dark:bg-[#0E1512] rounded-xl p-3">
                        <div>
                          <p className="text-[#202020]/55 dark:text-white/55">{t('Kỳ tiếp theo', 'Next drop')}</p>
                          <p className="font-mono font-semibold text-[#202020] dark:text-white tabular-nums mt-0.5">
                            {sub.next_delivery_date}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#202020]/55 dark:text-white/55">{t('Chu kỳ / Giảm', 'Cadence')}</p>
                          <p className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                            {sub.frequency_days}d · -{sub.discount_pct}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[#202020]/55 dark:text-white/55">{t('Mỗi kỳ', 'Per drop')}</p>
                          <p className="font-mono font-semibold text-[#202020] dark:text-white tabular-nums mt-0.5">
                            {formatPrice(netPerDelivery)}
                          </p>
                        </div>
                      </div>

                      {sub.status !== 'cancelled' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSubAction(
                                sub.id,
                                { action: 'deliver_now' },
                                t('Đã đặt lệnh rang giao sớm ngay cho kỳ này!', 'Immediate roast & dispatch scheduled!')
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-medium hover:bg-[#003D25] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            {t('Giao sớm ngay', 'Deliver Now')}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSubAction(
                                sub.id,
                                { action: 'skip_cycle' },
                                t('Đã dời kỳ giao kế tiếp thêm 1 chu kỳ.', 'Skipped one delivery cycle.')
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium hover:border-[#00552B] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <FastForward className="w-3.5 h-3.5" />
                            {t('Bỏ qua kỳ này', 'Skip Cycle')}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSubAction(
                                sub.id,
                                { status: sub.status === 'active' ? 'paused' : 'active' },
                                sub.status === 'active'
                                  ? t('Đã tạm dừng gói giao định kỳ.', 'Subscription paused.')
                                  : t('Đã kích hoạt lại gói giao định kỳ.', 'Subscription resumed.')
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium hover:border-[#C6A667] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {sub.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            {sub.status === 'active' ? t('Tạm dừng', 'Pause') : t('Tiếp tục', 'Resume')}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (editingSubId === sub.id) {
                                setEditingSubId(null);
                              } else {
                                setEditingSubId(sub.id);
                                setSwapSlug(sub.product_slug);
                                setSwapGrind(sub.grind_type || 'phin');
                                setSwapFreq(sub.frequency_days || 30);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/35 bg-[#00552B]/6 dark:bg-[#C6A667]/10 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold hover:bg-[#00552B]/12 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Coffee className="w-3.5 h-3.5" />
                            {editingSubId === sub.id
                              ? t('Đóng đổi gu', 'Close Swap')
                              : t('Đổi gu hạt / Chu kỳ', 'Swap Bean / Cadence')}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSubAction(
                                sub.id,
                                { status: 'cancelled' },
                                t('Đã hủy gói giao định kỳ.', 'Subscription cancelled.')
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/5 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {t('Hủy gói', 'Cancel')}
                          </button>
                        </div>
                      )}

                      {editingSubId === sub.id && sub.status !== 'cancelled' && (
                        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-3.5 space-y-3">
                          <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                            {t('Tùy chỉnh nhanh cho kỳ giao kế tiếp (giữ nguyên Freeship)', 'Quick Swap for Next Delivery (Keeps Free Shipping)')}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                            <label className="space-y-1">
                              <span className="text-[#202020]/70 dark:text-white/70 font-semibold">
                                {t('Đổi sản phẩm / Gu hạt', 'Swap Product / Roast')}
                              </span>
                              <select
                                value={swapSlug}
                                onChange={(e) => setSwapSlug(e.target.value)}
                                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131D19] px-2.5 py-2 text-xs text-[#202020] dark:text-white"
                              >
                                {products.slice(0, 30).map((p) => (
                                  <option key={p.slug} value={p.slug}>
                                    {lang === 'vi' ? p.name_vi : p.name_en}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#202020]/70 dark:text-white/70 font-semibold">
                                {t('Cỡ xay', 'Grind Size')}
                              </span>
                              <select
                                value={swapGrind}
                                onChange={(e) => setSwapGrind(e.target.value)}
                                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131D19] px-2.5 py-2 text-xs text-[#202020] dark:text-white"
                              >
                                {GRIND_OPTIONS.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {lang === 'vi' ? g.vi : g.en}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#202020]/70 dark:text-white/70 font-semibold">
                                {t('Chu kỳ giao', 'Cadence')}
                              </span>
                              <select
                                value={swapFreq}
                                onChange={(e) => setSwapFreq(Number(e.target.value))}
                                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131D19] px-2.5 py-2 text-xs text-[#202020] dark:text-white"
                              >
                                <option value={14}>{t('14 ngày (-15%)', '14 days (-15%)')}</option>
                                <option value={15}>{t('15 ngày (-15%)', '15 days (-15%)')}</option>
                                <option value={30}>{t('30 ngày (-12%)', '30 days (-12%)')}</option>
                                <option value={45}>{t('45 ngày (-10%)', '45 days (-10%)')}</option>
                              </select>
                            </label>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingSubId(null)}
                              className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                            >
                              {t('Hủy', 'Cancel')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleSubAction(
                                  sub.id,
                                  {
                                    productSlug: swapSlug,
                                    grindType: swapGrind,
                                    frequencyDays: swapFreq,
                                  },
                                  t('Đã cập nhật gu hạt, cỡ xay & chu kỳ cho kỳ giao kế tiếp!', 'Updated roast, grind & cadence for your next drop!')
                                )
                              }
                              className="px-4 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {t('Lưu thay đổi ngay', 'Save Changes')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Smart Bean Restock & Birthday Club */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <SmartRestockBirthdayHub />
      </section>
    </div>
  );
};
