import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  CheckCircle2,
  Coffee,
  Filter,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

export interface EquipmentListing {
  id: number;
  listing_code: string;
  category: 'espresso' | 'grinder' | 'roaster' | 'combo';
  brand: string;
  model_name: string;
  manufacture_year: number;
  shot_or_batch_count: number;
  condition_grade: string;
  price_vnd: number;
  original_price_vnd: number;
  city: string;
  verified_by_roar: number;
  warranty_months: number;
  seller_name: string;
  notes_vi: string;
  notes_en: string;
  status: string;
}

const FALLBACK_LISTINGS: EquipmentListing[] = [
  {
    id: 1,
    listing_code: 'ROAR-EQ-101',
    category: 'espresso',
    brand: 'Nuova Simonelli',
    model_name: 'Appia Life 2 Group Volumetric',
    manufacture_year: 2023,
    shot_or_batch_count: 42000,
    condition_grade: '92% · Đã bảo dưỡng nồi hơi',
    price_vnd: 68500000,
    original_price_vnd: 118000000,
    city: 'TP. Hồ Chí Minh',
    verified_by_roar: 1,
    warranty_months: 6,
    seller_name: 'Ký gửi ROAR HCM Hub',
    notes_vi: 'Đã kiểm định áp suất 9 bar, thay gioăng group mới, tặng kèm lọc nước DVA.',
    notes_en: '9-bar pressure certified, fresh group gaskets, includes DVA water softener.',
    status: 'available',
  },
  {
    id: 2,
    listing_code: 'ROAR-EQ-102',
    category: 'grinder',
    brand: 'Mahlkönig',
    model_name: 'E65S GbW (Grind-by-Weight)',
    manufacture_year: 2024,
    shot_or_batch_count: 18500,
    condition_grade: '96% · Lưỡi dao zin 65mm',
    price_vnd: 42000000,
    original_price_vnd: 64000000,
    city: 'Hà Nội',
    verified_by_roar: 1,
    warranty_months: 6,
    seller_name: 'Ký gửi ROAR Hà Nội',
    notes_vi: 'Cân tích hợp chuẩn sai số ±0.1g, phù hợp quán Specialty 150–300 ly/ngày.',
    notes_en: 'Integrated ±0.1g load cell, ideal for 150–300 cups/day specialty bars.',
    status: 'available',
  },
  {
    id: 3,
    listing_code: 'ROAR-EQ-103',
    category: 'roaster',
    brand: 'Aillio',
    model_name: 'Bullet R1 V2 (1kg Induction Roaster)',
    manufacture_year: 2023,
    shot_or_batch_count: 340,
    condition_grade: '94% · Nguyên bản đầy đủ phụ kiện',
    price_vnd: 66000000,
    original_price_vnd: 92000000,
    city: 'Đà Lạt',
    verified_by_roar: 1,
    warranty_months: 6,
    seller_name: 'Xưởng thử mẫu Cầu Đất',
    notes_vi: 'Kết nối USB RoasTime đầy đủ, phù hợp R&D profile hoặc quán tự rang tại chỗ.',
    notes_en: 'Full RoasTime USB logging, ideal for sample R&D or micro-roastery cafes.',
    status: 'available',
  },
  {
    id: 4,
    listing_code: 'ROAR-EQ-104',
    category: 'espresso',
    brand: 'Casadio',
    model_name: 'Undici A1 (1 Group Compact)',
    manufacture_year: 2022,
    shot_or_batch_count: 29000,
    condition_grade: '89% · Bền bỉ quán take-away',
    price_vnd: 29500000,
    original_price_vnd: 52000000,
    city: 'Đà Nẵng',
    verified_by_roar: 1,
    warranty_months: 6,
    seller_name: 'Đối tác nâng cấp lên 2 Group',
    notes_vi: 'Nồi hơi 5 lít mạnh mẽ, ổn định nhiệt tốt cho mô hình take-away 80–120 ly/ngày.',
    notes_en: '5L boiler stability suited for 80–120 cups/day takeaway kiosks.',
    status: 'available',
  },
  {
    id: 5,
    listing_code: 'ROAR-EQ-105',
    category: 'combo',
    brand: 'Lelit + Eureka',
    model_name: 'Combo Bianca V3 + Eureka Mignon Specialita',
    manufacture_year: 2024,
    shot_or_batch_count: 950,
    condition_grade: '98% · Dùng gia đình cực ít',
    price_vnd: 59000000,
    original_price_vnd: 81000000,
    city: 'TP. Hồ Chí Minh',
    verified_by_roar: 1,
    warranty_months: 12,
    seller_name: 'Thành viên ROAR Home Barista',
    notes_vi: 'Dual boiler có flow control paddle gỗ óc chó, tặng kèm tamper lực & WDT.',
    notes_en: 'Dual boiler with walnut flow-control paddle, includes calibrated tamper & WDT.',
    status: 'available',
  },
];

const CATEGORY_TABS: Array<{ id: 'all' | EquipmentListing['category']; labelVi: string; labelEn: string }> = [
  { id: 'all', labelVi: 'Tất cả thiết bị', labelEn: 'All Equipment' },
  { id: 'espresso', labelVi: 'Máy pha Espresso', labelEn: 'Espresso Machines' },
  { id: 'grinder', labelVi: 'Máy xay chuyên nghiệp', labelEn: 'Grinders' },
  { id: 'roaster', labelVi: 'Máy rang cà phê', labelEn: 'Roasters' },
  { id: 'combo', labelVi: 'Combo Quầy / Home Bar', labelEn: 'Bar Combos' },
];

export default function EquipmentExchangePage() {
  const { lang, localePath } = useI18n();
  const { user, apiFetch, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [listings, setListings] = useState<EquipmentListing[]>(FALLBACK_LISTINGS);
  const [category, setCategory] = useState<'all' | EquipmentListing['category']>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Depreciation Valuation Calculator state
  const [calcCategory, setCalcCategory] = useState<'espresso' | 'grinder' | 'roaster' | 'combo'>('espresso');
  const [calcOriginalVnd, setCalcOriginalVnd] = useState<number>(85000000);
  const [calcAgeYears, setCalcAgeYears] = useState<number>(2);
  const [calcCondition, setCalcCondition] = useState<'mint' | 'good' | 'fair'>('good');
  const [calcUsageLevel, setCalcUsageLevel] = useState<'light' | 'medium' | 'heavy'>('medium');

  // Modals
  const [inspectTarget, setInspectTarget] = useState<EquipmentListing | null>(null);
  const [inquiryForm, setInquiryForm] = useState({
    buyerName: user?.fullName || '',
    buyerPhone: user?.phone || '',
    buyerEmail: user?.email || '',
    preferredDate: '',
    message: '',
  });
  const [submittingInquiry, setSubmittingInquiry] = useState(false);

  const [showPostModal, setShowPostModal] = useState(false);
  const [postForm, setPostForm] = useState({
    category: 'espresso' as EquipmentListing['category'],
    brand: '',
    modelName: '',
    manufactureYear: 2023,
    shotOrBatchCount: 15000,
    conditionGrade: '92% · Hoạt động ổn định',
    priceVnd: 45000000,
    originalPriceVnd: 75000000,
    city: 'TP. Hồ Chí Minh',
    notesVi: '',
  });
  const [submittingPost, setSubmittingPost] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/equipment-exchange/listings');
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.listings) && data.listings.length > 0) {
          const normalized: EquipmentListing[] = data.listings.map((r: Record<string, unknown>, idx: number) => {
            const rawCat = String(r.category || 'espresso');
            const mappedCat: EquipmentListing['category'] =
              rawCat === 'grinder'
                ? 'grinder'
                : rawCat === 'roaster'
                  ? 'roaster'
                  : rawCat === 'home_combo' || rawCat === 'combo'
                    ? 'combo'
                    : 'espresso';
            return {
              id: Number(r.id || idx + 1),
              listing_code: String(r.listing_code || `ROAR-EQ-${idx + 1}`),
              category: mappedCat,
              brand: String(r.brand || 'ROAR Partner'),
              model_name: String(r.model_name || r.title || 'Coffee Equipment'),
              manufacture_year: Number(r.manufacture_year || r.model_year || 2023),
              shot_or_batch_count: Number(r.shot_or_batch_count || r.shots_count || 0),
              condition_grade: String(r.condition_grade || 'A'),
              price_vnd: Number(r.price_vnd || r.asking_price_vnd || 0),
              original_price_vnd: Number(r.original_price_vnd || 0),
              city: String(r.city || 'TP. Hồ Chí Minh'),
              verified_by_roar: Number(r.verified_by_roar ?? r.roar_inspected ?? 0),
              warranty_months: Number(r.warranty_months || 6),
              seller_name: String(r.seller_name || 'Ký gửi ROAR'),
              notes_vi: String(r.notes_vi || r.inspection_notes || ''),
              notes_en: String(r.notes_en || r.inspection_notes || ''),
              status: String(r.status || 'available'),
            };
          });
          setListings(normalized);
        }
      } catch {
        // fallback listings already displayed
      }
    })();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const valuation = useMemo(() => {
    const annualDepMap = { espresso: 0.14, grinder: 0.11, roaster: 0.09, combo: 0.13 };
    const condFactorMap = { mint: 1.04, good: 0.94, fair: 0.8 };
    const usageFactorMap = { light: 1.05, medium: 0.97, heavy: 0.85 };

    const annualRate = annualDepMap[calcCategory];
    const retainedAfterAge = Math.max(0.28, Math.pow(1 - annualRate, Math.max(0, calcAgeYears)));
    const mid = Math.round(
      (calcOriginalVnd * retainedAfterAge * condFactorMap[calcCondition] * usageFactorMap[calcUsageLevel]) / 500000
    ) * 500000;
    const low = Math.round((mid * 0.9) / 500000) * 500000;
    const high = Math.round((mid * 1.08) / 500000) * 500000;
    const tradeInBeanCredit = Math.round((mid * 0.06) / 100000) * 100000;
    return { low, mid, high, tradeInBeanCredit };
  }, [calcCategory, calcOriginalVnd, calcAgeYears, calcCondition, calcUsageLevel]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return `${item.brand} ${item.model_name} ${item.city} ${item.listing_code} ${item.notes_vi}`
        .toLowerCase()
        .includes(q);
    });
  }, [listings, category, searchQuery]);

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectTarget) return;
    if (!inquiryForm.buyerName.trim() || !inquiryForm.buyerPhone.trim()) {
      showToast(isVi ? 'Vui lòng nhập họ tên và số điện thoại liên hệ.' : 'Please enter your name and phone.');
      return;
    }
    setSubmittingInquiry(true);
    try {
      await apiFetch('/api/equipment-exchange/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: inspectTarget.id,
          listingCode: inspectTarget.listing_code,
          buyerName: inquiryForm.buyerName,
          buyerPhone: inquiryForm.buyerPhone,
          buyerEmail: inquiryForm.buyerEmail,
          preferredDate: inquiryForm.preferredDate,
          message: inquiryForm.message,
        }),
      }).catch(() => null);

      showToast(
        isVi
          ? `Đã đặt lịch kiểm định máy ${inspectTarget.brand} ${inspectTarget.model_name}. Kỹ thuật viên ROAR sẽ gọi xác nhận!`
          : `Inspection booked for ${inspectTarget.brand} ${inspectTarget.model_name}. Our technician will confirm shortly!`
      );
      setInspectTarget(null);
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const handleSubmitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postForm.brand.trim() || !postForm.modelName.trim()) {
      showToast(isVi ? 'Vui lòng nhập hãng và model thiết bị.' : 'Please enter brand and model name.');
      return;
    }
    setSubmittingPost(true);
    try {
      let created: EquipmentListing = {
        id: Date.now(),
        listing_code: `ROAR-EQ-${Math.floor(200 + Math.random() * 799)}`,
        category: postForm.category,
        brand: postForm.brand.trim(),
        model_name: postForm.modelName.trim(),
        manufacture_year: postForm.manufactureYear,
        shot_or_batch_count: postForm.shotOrBatchCount,
        condition_grade: postForm.conditionGrade,
        price_vnd: postForm.priceVnd,
        original_price_vnd: postForm.originalPriceVnd,
        city: postForm.city,
        verified_by_roar: 0,
        warranty_months: 3,
        seller_name: user?.fullName || 'Thành viên ROAR',
        notes_vi: postForm.notesVi || 'Chờ kỹ thuật viên ROAR kiểm định thực tế.',
        notes_en: postForm.notesVi || 'Pending ROAR technician verification.',
        status: 'available',
      };

      if (user) {
        try {
          const serverCat =
            postForm.category === 'espresso'
              ? 'espresso_machine'
              : postForm.category === 'combo'
                ? 'home_combo'
                : postForm.category;
          const res = await apiFetch('/api/equipment-exchange/listings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: `${postForm.brand.trim()} ${postForm.modelName.trim()}`,
              category: serverCat,
              brand: postForm.brand.trim(),
              modelYear: postForm.manufactureYear,
              city: postForm.city,
              conditionGrade: 'A',
              shotsCount: postForm.shotOrBatchCount,
              originalPriceVnd: postForm.originalPriceVnd,
              askingPriceVnd: postForm.priceVnd,
              inspectionNotes: postForm.notesVi,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.listing?.listing_code) {
              created = { ...created, listing_code: String(data.listing.listing_code), id: Number(data.listing.id || created.id) };
            }
          }
        } catch {
          // keep local entry
        }
      }

      setListings((prev) => [created, ...prev]);
      setShowPostModal(false);
      showToast(
        isVi
          ? `Đã đăng tin ký gửi ${created.listing_code}. Kỹ thuật viên sẽ liên hệ thẩm định áp suất & cấp dấu Kiểm Định.`
          : `Listing ${created.listing_code} posted! Our technician will arrange verification.`
      );
    } finally {
      setSubmittingPost(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] pb-16">
      {/* Header */}
      <div className="border-b border-[#E4DDD0] dark:border-[#243830] bg-white/90 dark:bg-[#131F1A]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
              ROAR EQUIPMENT EXCHANGE · VERIFIED PRE-OWNED & VALUATION
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-[#00552B] dark:text-[#E7F4EC]">
              {isVi ? 'Chợ Thiết Bị Cà Phê Cũ Kiểm Định & Định Giá Khấu Hao' : 'Verified Coffee Equipment Exchange & Valuation'}
            </h1>
            <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1 max-w-2xl">
              {isVi
                ? 'Mua bán & ký gửi máy pha Espresso, máy xay, máy rang qua sử dụng đã kiểm định kỹ thuật — tích hợp công cụ ước tính giá bán lại minh bạch.'
                : 'Buy, sell, and consign technician-verified espresso machines, grinders, and roasters with an instant depreciation valuation calculator.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPostModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {isVi ? 'Đăng Ký Gửi Máy Cũ' : 'Post Used Equipment'}
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Depreciation Valuation Calculator */}
        <section className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
              <h2 className="text-base sm:text-lg font-bold">
                {isVi ? 'Công Cụ Định Giá Khấu Hao Thiết Bị Tự Động' : 'Instant Equipment Depreciation Valuation'}
              </h2>
            </div>
            <span className="text-xs text-[#61756B] dark:text-[#96ACA1]">
              {isVi ? 'Tham chiếu thị trường F&B Việt Nam' : 'Vietnam F&B resale benchmark'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4A5E54] dark:text-[#A3B8AE] mb-1">
                  {isVi ? 'Loại thiết bị' : 'Category'}
                </label>
                <select
                  value={calcCategory}
                  onChange={(e) => setCalcCategory(e.target.value as typeof calcCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
                >
                  <option value="espresso">{isVi ? 'Máy pha Espresso' : 'Espresso Machine'}</option>
                  <option value="grinder">{isVi ? 'Máy xay lưỡi phẳng/nón' : 'Commercial Grinder'}</option>
                  <option value="roaster">{isVi ? 'Máy rang cà phê' : 'Coffee Roaster'}</option>
                  <option value="combo">{isVi ? 'Combo Máy Pha + Xay' : 'Espresso + Grinder Combo'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A5E54] dark:text-[#A3B8AE] mb-1">
                  {isVi ? 'Giá mua mới (VNĐ)' : 'Original Price (VND)'}
                </label>
                <input
                  type="number"
                  step={1000000}
                  min={5000000}
                  value={calcOriginalVnd}
                  onChange={(e) => setCalcOriginalVnd(Math.max(1000000, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A5E54] dark:text-[#A3B8AE] mb-1">
                  {isVi ? `Số năm sử dụng: ${calcAgeYears} năm` : `Age: ${calcAgeYears} yrs`}
                </label>
                <input
                  type="range"
                  min={0}
                  max={8}
                  value={calcAgeYears}
                  onChange={(e) => setCalcAgeYears(Number(e.target.value))}
                  className="w-full accent-[#00552B] mt-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A5E54] dark:text-[#A3B8AE] mb-1">
                  {isVi ? 'Tình trạng thực tế' : 'Condition'}
                </label>
                <select
                  value={calcCondition}
                  onChange={(e) => setCalcCondition(e.target.value as typeof calcCondition)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
                >
                  <option value="mint">{isVi ? '95–98% · Rất mới, bảo dưỡng đều' : 'Mint (95–98%)'}</option>
                  <option value="good">{isVi ? '88–94% · Vận hành ổn định' : 'Good (88–94%)'}</option>
                  <option value="fair">{isVi ? '78–87% · Cần thay gioăng/bảo trì nhẹ' : 'Fair (78–87%)'}</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A5E54] dark:text-[#A3B8AE] mb-1">
                  {isVi ? 'Cường độ vận hành tại quán' : 'Daily Workload'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light', vi: 'Gia đình / Nhẹ', en: 'Home / Light' },
                      { id: 'medium', vi: 'Quán vừa (80–150 ly)', en: 'Mid Cafe' },
                      { id: 'heavy', vi: 'Cao điểm (>200 ly)', en: 'Heavy Bar' },
                    ] as const
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setCalcUsageLevel(u.id)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold ${
                        calcUsageLevel === u.id
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#D4CBB9] dark:border-[#2C4238] hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26]'
                      }`}
                    >
                      {isVi ? u.vi : u.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Valuation Result Card */}
            <div className="lg:col-span-4 p-5 rounded-2xl bg-[#00552B] text-white space-y-2.5">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[#E5C98B]">
                {isVi ? 'GIÁ SANG NHƯỢNG ĐỀ XUẤT' : 'RECOMMENDED RESALE VALUE'}
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold tabular-nums">
                {formatPrice(valuation.mid)}
              </div>
              <div className="text-xs text-white/80 tabular-nums">
                {isVi ? 'Khoảng giao dịch nhanh' : 'Fast-sale range'}: {formatPrice(valuation.low)} –{' '}
                {formatPrice(valuation.high)}
              </div>
              <div className="pt-2.5 border-t border-white/15 text-xs text-[#E5C98B] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isVi
                    ? `Tặng thêm voucher hạt rang ROAR trị giá ${formatPrice(valuation.tradeInBeanCredit)} khi ký gửi!`
                    : `Includes ${formatPrice(valuation.tradeInBeanCredit)} roasted bean credit on consignment!`}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Filter className="w-4 h-4 text-[#61756B] mr-1" />
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                  category === tab.id
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-white dark:bg-[#16221D] border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#00552B]/60'
                }`}
              >
                {isVi ? tab.labelVi : tab.labelEn}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#61756B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isVi ? 'Tìm hãng, model, thành phố...' : 'Search brand, model, city...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm focus:outline-none focus:border-[#00552B]"
            />
          </div>
        </div>

        {/* Verified Equipment Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredListings.map((item) => {
            const savingsPct =
              item.original_price_vnd > item.price_vnd
                ? Math.round(((item.original_price_vnd - item.price_vnd) / item.original_price_vnd) * 100)
                : 0;
            return (
              <article
                key={item.listing_code}
                className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#8F6E2E] dark:text-[#C6A667]">
                      {item.listing_code} · {item.manufacture_year}
                    </span>
                    {item.verified_by_roar === 1 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#57D192]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {isVi ? 'ROAR Kiểm Định' : 'ROAR Verified'}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#61756B] dark:text-[#96ACA1]">
                      {item.brand}
                    </div>
                    <h3 className="text-base font-bold mt-0.5 leading-snug">{item.model_name}</h3>
                  </div>

                  <div className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-[#8F6E2E] shrink-0" />
                      <span>{item.condition_grade}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                      <span>
                        {item.city} · {isVi ? `Bảo hành ${item.warranty_months} tháng` : `${item.warranty_months}m warranty`}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#4A5E54] dark:text-[#B5C7BE] leading-relaxed pt-1 border-t border-[#EFEAE0] dark:border-[#243830]">
                    {isVi ? item.notes_vi : item.notes_en}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#243830] space-y-3">
                  <div className="flex items-baseline justify-between gap-2 tabular-nums">
                    <div>
                      <div className="text-lg font-extrabold text-[#00552B] dark:text-[#C6A667]">
                        {formatPrice(item.price_vnd)}
                      </div>
                      {item.original_price_vnd > item.price_vnd && (
                        <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1] line-through">
                          {formatPrice(item.original_price_vnd)}
                        </div>
                      )}
                    </div>
                    {savingsPct > 0 && (
                      <span className="text-xs font-bold text-[#00552B] dark:text-[#57D192]">
                        -{savingsPct}%
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectTarget(item)}
                    className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors"
                  >
                    {isVi ? 'Đặt Lịch Xem Máy & Test Áp Suất' : 'Book Inspection & Pressure Test'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Contextual Bean Combo Cross-Sell */}
        <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-2xl">
            <Coffee className="w-7 h-7 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-base">
                {isVi
                  ? 'Mua máy tại ROAR Exchange — Tặng kèm 2kg Hạt Espresso Dial-In + Setup Quầy Miễn Phí'
                  : 'Buy through ROAR Exchange — Get 2kg Dial-In Espresso Beans + Free Bar Calibration'}
              </h3>
              <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
                {isVi
                  ? 'Kết hợp ngay nguồn hạt rang tươi B2B giá sỉ xưởng để tối ưu giá vốn COGS dưới 28% ngay ngày khai trương.'
                  : 'Pair your machine with direct roastery wholesale beans to keep menu COGS under 28% from day one.'}
              </p>
            </div>
          </div>
          <Link
            to={localePath('/b2b-gia-si')}
            className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
          >
            {isVi ? 'Xem Chính Sách Hạt Sỉ B2B' : 'View B2B Bean Program'}
          </Link>
        </div>
      </div>

      {/* Inspection / Hold Booking Modal */}
      {inspectTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono font-bold text-[#8F6E2E] dark:text-[#C6A667]">
                  {inspectTarget.listing_code}
                </div>
                <h3 className="font-bold text-lg mt-0.5">
                  {inspectTarget.brand} {inspectTarget.model_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitInquiry} className="space-y-3">
              <input
                type="text"
                required
                value={inquiryForm.buyerName}
                onChange={(e) => setInquiryForm((p) => ({ ...p, buyerName: e.target.value }))}
                placeholder={isVi ? 'Họ và tên của bạn *' : 'Your full name *'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
              />
              <input
                type="tel"
                required
                value={inquiryForm.buyerPhone}
                onChange={(e) => setInquiryForm((p) => ({ ...p, buyerPhone: e.target.value }))}
                placeholder={isVi ? 'Số điện thoại / Zalo *' : 'Phone / Zalo *'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
              />
              <input
                type="date"
                value={inquiryForm.preferredDate}
                onChange={(e) => setInquiryForm((p) => ({ ...p, preferredDate: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
              />
              <textarea
                rows={3}
                value={inquiryForm.message}
                onChange={(e) => setInquiryForm((p) => ({ ...p, message: e.target.value }))}
                placeholder={isVi ? 'Ghi chú (ví dụ: muốn test trực tiếp tại HCM, cần hỗ trợ lắp đặt)...' : 'Notes (e.g., request live extraction test)...'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
              />
              <button
                type="submit"
                disabled={submittingInquiry}
                className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submittingInquiry
                  ? isVi ? 'Đang gửi...' : 'Submitting...'
                  : isVi ? 'Xác Nhận Đặt Lịch Kiểm Định' : 'Confirm Inspection Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Post Consignment Listing Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">
                {isVi ? 'Đăng Tin Ký Gửi Thiết Bị Cà Phê Cũ' : 'Post Pre-Owned Coffee Equipment'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitListing} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={postForm.category}
                  onChange={(e) => setPostForm((p) => ({ ...p, category: e.target.value as EquipmentListing['category'] }))}
                  className="px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
                >
                  <option value="espresso">{isVi ? 'Máy pha Espresso' : 'Espresso Machine'}</option>
                  <option value="grinder">{isVi ? 'Máy xay' : 'Grinder'}</option>
                  <option value="roaster">{isVi ? 'Máy rang' : 'Roaster'}</option>
                  <option value="combo">{isVi ? 'Combo Bar' : 'Combo'}</option>
                </select>
                <input
                  type="text"
                  required
                  value={postForm.city}
                  onChange={(e) => setPostForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder={isVi ? 'Thành phố' : 'City'}
                  className="px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={postForm.brand}
                  onChange={(e) => setPostForm((p) => ({ ...p, brand: e.target.value }))}
                  placeholder={isVi ? 'Thương hiệu (vd: La Marzocco) *' : 'Brand *'}
                  className="px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
                />
                <input
                  type="text"
                  required
                  value={postForm.modelName}
                  onChange={(e) => setPostForm((p) => ({ ...p, modelName: e.target.value }))}
                  placeholder={isVi ? 'Model (vd: Linea Micra) *' : 'Model *'}
                  className="px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#61756B]">
                    {isVi ? 'Giá mong muốn (VNĐ)' : 'Asking Price (VND)'}
                  </label>
                  <input
                    type="number"
                    min={1000000}
                    step={500000}
                    value={postForm.priceVnd}
                    onChange={(e) => setPostForm((p) => ({ ...p, priceVnd: Number(e.target.value) || 0 }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#61756B]">
                    {isVi ? 'Năm sản xuất' : 'Year'}
                  </label>
                  <input
                    type="number"
                    min={2012}
                    max={2026}
                    value={postForm.manufactureYear}
                    onChange={(e) => setPostForm((p) => ({ ...p, manufactureYear: Number(e.target.value) || 2023 }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm tabular-nums"
                  />
                </div>
              </div>

              <textarea
                rows={3}
                value={postForm.notesVi}
                onChange={(e) => setPostForm((p) => ({ ...p, notesVi: e.target.value }))}
                placeholder={isVi ? 'Mô tả tình trạng, phụ kiện kèm theo, lịch sử bảo dưỡng...' : 'Condition details, accessories, maintenance history...'}
                className="w-full px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm"
              />

              <button
                type="submit"
                disabled={submittingPost}
                className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold"
              >
                {submittingPost
                  ? isVi ? 'Đang đăng tin...' : 'Posting...'
                  : isVi ? 'Đăng Tin Ký Gửi Ngay' : 'Publish Consignment Listing'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
