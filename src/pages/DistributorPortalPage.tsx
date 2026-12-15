import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  MapPin,
  Package,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { printDistributorPriceSheet } from '../lib/printDocuments';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';

interface DistributorRecord {
  refCode: string;
  fullName: string;
  companyName: string;
  phone: string;
  email: string;
  province: string;
  tierKey: 'district' | 'provincial' | 'regional';
  tierNameVi: string;
  tierNameEn: string;
  monthlyKg: number;
  salesChannel: string;
  status: 'new' | 'contacted' | 'quoted' | 'won' | 'closed';
  createdAt: string;
}

interface EditableWholesaleRow {
  id: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  retailVnd: number;
  unit: string;
}

const DEMO_DISTRIBUTOR: DistributorRecord = {
  refCode: 'DL-ROAR01',
  fullName: 'Nguyễn Minh Quân',
  companyName: 'NPP Cà Phê Cao Nguyên Đắk Lắk',
  phone: '0901234567',
  email: 'npp.daklak@roarcoffee.vn',
  province: 'Đắk Lắk · Tây Nguyên',
  tierKey: 'provincial',
  tierNameVi: 'Đại Lý Tỉnh / Thành Phố',
  tierNameEn: 'Provincial Distributor',
  monthlyKg: 180,
  salesChannel: 'Kênh quán HORECA & Đại lý bán lẻ',
  status: 'won',
  createdAt: '2026-10-12T08:30:00.000Z',
};

const TIERS = [
  { key: 'district', minKg: 50, discountPct: 25, labelVi: 'Đại Lý Huyện / Khu Vực', labelEn: 'District Agency' },
  { key: 'provincial', minKg: 150, discountPct: 33, labelVi: 'Đại Lý Tỉnh / Thành Phố', labelEn: 'Provincial Distributor' },
  { key: 'regional', minKg: 500, discountPct: 41, labelVi: 'Tổng Đại Lý Vùng', labelEn: 'Regional Master' },
] as const;

const DEFAULT_WHOLESALE_ROWS: EditableWholesaleRow[] = [
  { id: 'def-1', sku: 'RC-RST-RHB', nameVi: 'Robusta House Blend (Rang Mộc Phin)', nameEn: 'Robusta House Blend', retailVnd: 185000, unit: '500g' },
  { id: 'def-2', sku: 'RC-RST-ESP', nameVi: 'Espresso Barista Crema (Pha Máy)', nameEn: 'Espresso Barista Crema', retailVnd: 225000, unit: '500g' },
  { id: 'def-3', sku: 'RC-RST-ARS', nameVi: 'Arabica Cầu Đất Selection 1500m', nameEn: 'Cau Dat Arabica Selection', retailVnd: 295000, unit: '500g' },
  { id: 'def-4', sku: 'RC-DRP-GV10', nameVi: 'Cà Phê Phin Giấy Gu Việt (Hộp 10 gói)', nameEn: 'Gu Viet Drip Bag (10 sachets)', retailVnd: 135000, unit: 'Hộp 10' },
  { id: 'def-5', sku: 'RC-INS-3IN1', nameVi: 'Cà Phê Hòa Tan 3in1 Tây Nguyên', nameEn: 'Highland 3in1 Instant Box', retailVnd: 98000, unit: 'Hộp 18' },
  { id: 'def-6', sku: 'RC-MRC-PHIN', nameVi: 'Phin Nhôm Khắc Logo ROAR COFFEE®', nameEn: 'ROAR Branded Aluminum Phin', retailVnd: 145000, unit: 'Bộ' },
  { id: 'def-7', sku: 'RC-MRC-MUG', nameVi: 'Ly Sứ Hoàng Kim ROAR COFFEE® 350ml', nameEn: 'ROAR Ceramic Mug 350ml', retailVnd: 220000, unit: 'Ly' },
];

function normalizePhone(v: string): string {
  return v.replace(/\D/g, '').replace(/^84/, '0');
}

function loadCachedDistributors(): DistributorRecord[] {
  try {
    const raw = window.localStorage.getItem('roar_distributor_portal_cache_v1');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const DistributorPortalPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();

  const [queryInput, setQueryInput] = useState('');
  const [activeRecord, setActiveRecord] = useState<DistributorRecord | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Interactive kg volume tier simulator
  const [simKg, setSimKg] = useState(150);

  // Co-Branded Wholesale Catalogue fields
  const [agencyBrand, setAgencyBrand] = useState('');
  const [agencyHotline, setAgencyHotline] = useState('');
  const [agencyArea, setAgencyArea] = useState('');

  // Customizable Price Sheet Rows + Full ROAR Catalog picker
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [sheetRows, setSheetRows] = useState<EditableWholesaleRow[]>(DEFAULT_WHOLESALE_ROWS);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [customSku, setCustomSku] = useState('');
  const [customName, setCustomName] = useState('');
  const [customUnit, setCustomUnit] = useState('500g');
  const [customRetail, setCustomRetail] = useState(220000);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        if (Array.isArray(list)) setCatalogProducts(list);
      })
      .catch(() => {});
  }, []);

  const handleLookup = (e?: React.FormEvent, presetQuery?: string) => {
    if (e) e.preventDefault();
    const raw = (presetQuery ?? queryInput).trim();
    if (!raw) return;
    setNotFound(false);

    const upper = raw.toUpperCase();
    const digits = normalizePhone(raw);
    const localList = loadCachedDistributors();

    const pool = [...localList, DEMO_DISTRIBUTOR];
    const match = pool.find(
      (rec) =>
        rec.refCode.toUpperCase() === upper ||
        (digits.length >= 8 && normalizePhone(rec.phone) === digits)
    );

    if (match) {
      setActiveRecord(match);
      setSimKg(match.monthlyKg || 150);
      setAgencyBrand(match.companyName || match.fullName);
      setAgencyHotline(match.phone);
      setAgencyArea(match.province);
      showToast(t(`Đã tìm thấy hồ sơ ${match.refCode}`, `Found distributor profile ${match.refCode}`));
    } else {
      setActiveRecord(null);
      setNotFound(true);
    }
  };

  const activeTier = useMemo(() => {
    if (simKg >= 500) return TIERS[2];
    if (simKg >= 150) return TIERS[1];
    return TIERS[0];
  }, [simKg]);

  const progressPct = Math.min(100, Math.round((simKg / 500) * 100));

  const pipelineStage = useMemo(() => {
    if (!activeRecord) return 0;
    if (activeRecord.status === 'won') return 3;
    if (activeRecord.status === 'contacted' || activeRecord.status === 'quoted') return 2;
    return 1;
  }, [activeRecord]);

  const handleAddFromCatalog = () => {
    const pid = Number(selectedCatalogId);
    const prod = catalogProducts.find((p) => p.id === pid);
    if (!prod) return;
    if (sheetRows.some((r) => r.sku === prod.sku)) {
      showToast(t(`Sản phẩm ${prod.sku} đã có trong bảng giá.`, `${prod.sku} is already in the price sheet.`));
      return;
    }
    const firstVariant = prod.variants?.[0];
    const resolvedUnit = firstVariant?.label
      || (firstVariant?.weightGrams ? `${firstVariant.weightGrams}g` : 'Gói / Hộp');
    const newRow: EditableWholesaleRow = {
      id: `cat-${prod.id}-${Date.now()}`,
      sku: prod.sku || `ROAR-${prod.id}`,
      nameVi: prod.name_vi,
      nameEn: prod.name_en || prod.name_vi,
      retailVnd: Math.max(10000, Number(prod.price_vnd) || 195000),
      unit: resolvedUnit,
    };
    setSheetRows((prev) => [...prev, newRow]);
    setSelectedCatalogId('');
    showToast(t(`Đã thêm ${prod.name_vi} vào bảng giá sỉ!`, `Added ${prod.name_en || prod.name_vi} to price sheet!`));
  };

  const handleAddCustomRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      showToast(t('Vui lòng nhập tên sản phẩm cần thêm.', 'Please enter a product name.'));
      return;
    }
    const skuCode = customSku.trim().toUpperCase() || `RC-CUS-${String(sheetRows.length + 1).padStart(2, '0')}`;
    setSheetRows((prev) => [
      ...prev,
      {
        id: `cus-${Date.now()}`,
        sku: skuCode,
        nameVi: customName.trim(),
        nameEn: customName.trim(),
        retailVnd: Math.max(1000, Number(customRetail) || 150000),
        unit: customUnit.trim() || 'Gói',
      },
    ]);
    setCustomSku('');
    setCustomName('');
    setCustomUnit('500g');
    setCustomRetail(220000);
    showToast(t('Đã thêm sản phẩm tùy chỉnh vào bảng giá!', 'Added custom SKU to price sheet!'));
  };

  const handleRemoveRow = (id: string) => {
    setSheetRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUpdateRow = (id: string, patch: Partial<EditableWholesaleRow>) => {
    setSheetRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleResetRows = () => {
    setSheetRows(DEFAULT_WHOLESALE_ROWS);
    showToast(t('Đã khôi phục 7 dòng sản phẩm mặc định.', 'Restored default 7 SKUs.'));
  };

  const handlePrintCatalogue = () => {
    if (sheetRows.length === 0) {
      showToast(t('Vui lòng chọn ít nhất 1 sản phẩm trước khi in bảng giá.', 'Please add at least 1 product before printing.'));
      return;
    }
    const rows = sheetRows.map((row) => ({
      ...row,
      wholesaleVnd: Math.round((row.retailVnd * (100 - activeTier.discountPct)) / 1000) * 1000,
    }));
    printDistributorPriceSheet({
      lang,
      agencyBrand: agencyBrand.trim(),
      agencyHotline: agencyHotline.trim(),
      agencyArea: agencyArea.trim(),
      tierLabel: t(activeTier.labelVi, activeTier.labelEn),
      discountPct: activeTier.discountPct,
      monthlyKg: simKg,
      rows,
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Compact Portal Header + Lookup Bar (hidden on print) */}
      <section className="print:hidden rounded-2xl bg-gradient-to-br from-[#062416] via-[#0B3521] to-[#111B16] text-[#F8F5EF] border border-[#C6A667]/35 p-5 sm:p-7 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" />
              <span>{t('CỔNG ĐẠI LÝ & NHÀ PHÂN PHỐI ROAR COFFEE®', 'ROAR COFFEE® DISTRIBUTOR PORTAL')}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
              {t('Tra Cứu Hồ Sơ, Theo Dõi Hạn Mức & In Catalogue Sỉ Đồng Thương Hiệu', 'Track Application, Volume Tiers & Print Co-Branded Catalogue')}
            </h1>
          </div>
          <Link
            to={localePath('/dai-ly')}
            className="self-start md:self-center px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold whitespace-nowrap transition-colors"
          >
            {t('+ Đăng ký Đại lý mới', '+ Apply as Distributor')}
          </Link>
        </div>

        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#F8F5EF]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={t('Nhập mã hồ sơ (VD: DL-ROAR01) hoặc Số điện thoại đăng ký...', 'Enter Ref Code (e.g. DL-ROAR01) or registered phone...')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/30 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#C6A667]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] border border-[#C6A667]/40 text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
          >
            {t('Tra cứu ngay', 'Look Up')}
          </button>
          <button
            type="button"
            onClick={() => {
              setQueryInput(DEMO_DISTRIBUTOR.refCode);
              handleLookup(undefined, DEMO_DISTRIBUTOR.refCode);
            }}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#F8F5EF] text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            {t('Xem mẫu DL-ROAR01', 'Try Demo DL-ROAR01')}
          </button>
        </form>

        {notFound && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              {t(
                'Không tìm thấy mã hồ sơ/SĐT trên thiết bị này. Nếu bạn vừa đăng ký trên thiết bị khác, vui lòng liên hệ Hotline B2B 0901 234 567 hoặc thử mã mẫu DL-ROAR01.',
                'No matching record found on this device. Contact B2B Hotline or try sample code DL-ROAR01.'
              )}
            </span>
          </div>
        )}
      </section>

      {/* Active Record Pipeline Card */}
      {activeRecord && (
        <section className="print:hidden rounded-2xl bg-white dark:bg-[#141F1A] border border-[#202020]/12 dark:border-white/12 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[#00552B]/12 text-[#00552B] dark:bg-[#C6A667]/20 dark:text-[#C6A667]">
                  {activeRecord.refCode}
                </span>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {activeRecord.status === 'won'
                    ? t('Đã duyệt Đại lý Chính thức', 'Approved Official Distributor')
                    : activeRecord.status === 'contacted' || activeRecord.status === 'quoted'
                    ? t('Đang thẩm định & Gửi mẫu', 'Under Review & Sample Sent')
                    : t('Đã tiếp nhận hồ sơ', 'Application Received')}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-1">
                {activeRecord.companyName}
              </h2>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {activeRecord.fullName}</span>
                <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {activeRecord.phone}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {activeRecord.province}</span>
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#202020]/55 dark:text-[#F1EFEA]/55">
                {t('Hạng đăng ký', 'Registered Tier')}
              </p>
              <p className="text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
                {lang === 'vi' ? activeRecord.tierNameVi : activeRecord.tierNameEn}
              </p>
            </div>
          </div>

          {/* 3-Stage Live Approval Pipeline */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { step: 1, icon: FileText, titleVi: '1. Tiếp nhận hồ sơ', titleEn: '1. Application Received', descVi: 'Hệ thống ghi nhận thông tin & phân bổ quản lý vùng', descEn: 'Profile logged & regional manager assigned' },
              { step: 2, icon: Package, titleVi: '2. Thẩm định & Gửi mẫu', titleEn: '2. Review & Sample Kit', descVi: 'Gửi bộ mẫu thử 3 dòng rang & bảng chiết khấu địa bàn', descEn: 'Roast sample kit & territory quote dispatched' },
              { step: 3, icon: CheckCircle2, titleVi: '3. Duyệt Đại lý Chính thức', titleEn: '3. Official Activation', descVi: 'Kích hoạt mã giá sỉ, hợp đồng bảo hộ & Catalogue riêng', descEn: 'Wholesale pricing, territory lock & co-branded kit live' },
            ].map((s) => {
              const Icon = s.icon;
              const done = pipelineStage >= s.step;
              return (
                <div
                  key={s.step}
                  className={`rounded-xl p-3.5 border ${
                    done
                      ? 'border-[#00552B]/40 bg-[#00552B]/8 dark:border-[#C6A667]/45 dark:bg-[#C6A667]/10'
                      : 'border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-white/[0.02] opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${done ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/40 dark:text-white/40'}`} />
                    <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">{t(s.titleVi, s.titleEn)}</p>
                  </div>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-1">{t(s.descVi, s.descEn)}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Monthly Volume & Wholesale Tier Progress Simulator (hidden on print) */}
      <section className="print:hidden rounded-2xl bg-white dark:bg-[#141F1A] border border-[#202020]/12 dark:border-white/12 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{t('TIẾN ĐỘ SẢN LƯỢNG & CHIẾT KHẤU THÁNG', 'MONTHLY VOLUME & TIER PROGRESS')}</span>
            </p>
            <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Mô Phỏng Hạng Chiết Khấu Theo Sản Lượng (kg/tháng)', 'Simulate Wholesale Margin by Monthly Volume (kg)')}
            </h2>
          </div>
          <div className="flex items-center gap-2 bg-[#00552B]/10 dark:bg-[#C6A667]/15 px-3.5 py-2 rounded-xl">
            <Award className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {t(activeTier.labelVi, activeTier.labelEn)} · -{activeTier.discountPct}%
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Sản lượng cam kết tháng:', 'Monthly Volume:')} <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{simKg} kg</strong>
            </span>
            <span className="font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60">50 kg → 150 kg → 500 kg</span>
          </div>
          <input
            type="range"
            min={30}
            max={600}
            step={10}
            value={simKg}
            onChange={(e) => setSimKg(Number(e.target.value))}
            aria-label={t('Sản lượng kg mỗi tháng', 'Monthly kg volume')}
            className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
          />
          <div className="w-full h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00552B] via-[#1B8A53] to-[#C6A667] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            {TIERS.map((tier) => {
              const unlocked = simKg >= tier.minKg;
              return (
                <button
                  key={tier.key}
                  type="button"
                  onClick={() => setSimKg(tier.minKg)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                    unlocked
                      ? 'border-[#00552B]/45 bg-[#00552B]/8 dark:border-[#C6A667]/50 dark:bg-[#C6A667]/12'
                      : 'border-[#202020]/10 dark:border-white/10 opacity-65 hover:opacity-100'
                  }`}
                >
                  <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">{t(tier.labelVi, tier.labelEn)}</p>
                  <p className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667] mt-0.5">
                    ≥ {tier.minKg} kg · -{tier.discountPct}%
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Co-Branded Wholesale Catalogue Builder & Printable Preview */}
      <section className="rounded-2xl bg-white dark:bg-[#141F1A] border border-[#202020]/12 dark:border-white/12 p-5 sm:p-6 space-y-5">
        <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('CATALOGUE GIÁ SỈ ĐỒNG THƯƠNG HIỆU', 'CO-BRANDED WHOLESALE CATALOGUE')}</span>
            </p>
            <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tạo & In Bảng Giá Sỉ Gắn Tên Đại Lý Của Bạn', 'Generate & Print Agency-Branded Price Sheet')}
            </h2>
          </div>
          <button
            type="button"
            onClick={handlePrintCatalogue}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold whitespace-nowrap cursor-pointer self-start sm:self-center"
          >
            <Printer className="w-4 h-4" />
            <span>{t('In / Xuất PDF Catalogue', 'Print / Save PDF')}</span>
          </button>
        </div>

        <div className="print:hidden grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
              {t('Tên Đại Lý / Nhà Phân Phối', 'Distributor Name')}
            </label>
            <input
              type="text"
              value={agencyBrand}
              onChange={(e) => setAgencyBrand(e.target.value)}
              placeholder={t('VD: NPP Cà Phê Tây Nguyên Phát', 'e.g. Highlands Coffee Distribution')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/50 dark:bg-[#0E1612] text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
              {t('Hotline đặt hàng Đại Lý', 'Agency Order Hotline')}
            </label>
            <input
              type="text"
              value={agencyHotline}
              onChange={(e) => setAgencyHotline(e.target.value)}
              placeholder="090x xxx xxx"
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/50 dark:bg-[#0E1612] text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
              {t('Khu vực phân phối', 'Territory / Province')}
            </label>
            <input
              type="text"
              value={agencyArea}
              onChange={(e) => setAgencyArea(e.target.value)}
              placeholder={t('VD: TP. Hồ Chí Minh & Miền Đông', 'e.g. Ho Chi Minh City')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/50 dark:bg-[#0E1612] text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>
        </div>

        {/* Add / Customize Products Toolbar */}
        <div className="print:hidden rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/70 dark:bg-[#0E1612] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-[#00552B] dark:text-[#C6A667] uppercase tracking-wider text-[11px]">
              {t(`Tùy chọn sản phẩm trong bảng giá (${sheetRows.length} dòng)`, `Customize Price Sheet Products (${sheetRows.length} rows)`)}
            </p>
            <button
              type="button"
              onClick={handleResetRows}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-semibold hover:bg-black/5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('Khôi phục mặc định', 'Reset Default')}</span>
            </button>
          </div>

          {/* Add from Full ROAR Catalog */}
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedCatalogId}
              onChange={(e) => setSelectedCatalogId(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA]"
            >
              <option value="">{t('-- Chọn thêm sản phẩm từ toàn bộ danh mục ROAR COFFEE --', '-- Pick additional product from full ROAR catalog --')}</option>
              {catalogProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {lang === 'vi' ? p.name_vi : p.name_en || p.name_vi} — {Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedCatalogId}
              onClick={handleAddFromCatalog}
              className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Thêm từ danh mục', 'Add From Catalog')}</span>
            </button>
          </div>

          {/* Add Custom SKU Row */}
          <form onSubmit={handleAddCustomRow} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1 border-t border-[#202020]/8 dark:border-white/10">
            <input
              type="text"
              value={customSku}
              onChange={(e) => setCustomSku(e.target.value)}
              placeholder={t('Mã SKU (tùy chọn)', 'SKU (optional)')}
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono"
            />
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={t('Tên sản phẩm / Combo riêng của đại lý...', 'Custom product / bundle name...')}
              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
            />
            <input
              type="text"
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value)}
              placeholder={t('Quy cách (500g, 1kg...)', 'Unit')}
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
            />
            <input
              type="number"
              min={1000}
              step={1000}
              value={customRetail}
              onChange={(e) => setCustomRetail(Math.max(1000, Number(e.target.value) || 0))}
              placeholder={t('Giá niêm yết (₫)', 'Retail VND')}
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b89552] text-[#111111] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Thêm dòng', 'Add Row')}</span>
            </button>
          </form>
        </div>

        {/* Printable Sheet Preview */}
        <div className="rounded-xl border border-[#C6A667]/45 bg-[#FCFBF8] dark:bg-[#0E1612] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#202020]/12 dark:border-white/12 pb-4">
            <div className="space-y-1">
              <AdaptiveLogo variant="horizontal" size="md" />
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('BẢNG GIÁ PHÂN PHỐI CHÍNH THỨC', 'OFFICIAL WHOLESALE PRICE SHEET')} · -{activeTier.discountPct}% ({t(activeTier.labelVi, activeTier.labelEn)})
              </p>
            </div>
            <div className="text-left sm:text-right text-xs space-y-0.5">
              <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                {agencyBrand.trim() || t('Đại Lý Ủy Quyền ROAR COFFEE®', 'Authorized ROAR COFFEE® Distributor')}
              </p>
              <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
                Hotline: {agencyHotline.trim() || '0901 234 567'}
              </p>
              <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {agencyArea.trim() || t('Phân phối toàn quốc', 'Nationwide Distribution')}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            {sheetRows.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Chưa có sản phẩm nào trong bảng giá. Hãy chọn từ danh mục ROAR hoặc bấm "Khôi phục mặc định".', 'No products in price sheet. Pick from catalog or click Reset Default.')}
              </div>
            ) : (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#202020]/15 dark:border-white/15 text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    <th className="py-2 pr-3 font-semibold">SKU</th>
                    <th className="py-2 pr-3 font-semibold">{t('Sản phẩm ROAR COFFEE®', 'ROAR COFFEE® Product')}</th>
                    <th className="py-2 pr-3 font-semibold">{t('Quy cách', 'Unit')}</th>
                    <th className="py-2 pr-3 font-semibold text-right">{t('Giá niêm yết', 'Retail')}</th>
                    <th className="py-2 pr-2 font-semibold text-right text-[#00552B] dark:text-[#C6A667]">
                      {t(`Giá Đại Lý (-${activeTier.discountPct}%)`, `Wholesale (-${activeTier.discountPct}%)`)}
                    </th>
                    <th className="print:hidden py-2 text-right font-semibold">{t('Xóa', 'Del')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                  {sheetRows.map((row) => {
                    const wholesaleVnd = Math.round((row.retailVnd * (100 - activeTier.discountPct)) / 1000) * 1000;
                    return (
                      <tr key={row.id}>
                        <td className="py-2 pr-3 font-mono text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 whitespace-nowrap">{row.sku}</td>
                        <td className="py-2 pr-3 font-semibold text-[#202020] dark:text-[#F1EFEA]">{lang === 'vi' ? row.nameVi : row.nameEn}</td>
                        <td className="py-2 pr-3">
                          <input
                            type="text"
                            value={row.unit}
                            onChange={(e) => handleUpdateRow(row.id, { unit: e.target.value })}
                            aria-label="Unit"
                            className="w-20 px-1.5 py-0.5 rounded border border-transparent hover:border-[#202020]/15 focus:border-[#00552B] bg-transparent text-[#202020]/80 dark:text-[#F1EFEA]/80"
                          />
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">
                          <input
                            type="number"
                            min={1000}
                            step={1000}
                            value={row.retailVnd}
                            onChange={(e) => handleUpdateRow(row.id, { retailVnd: Math.max(1000, Number(e.target.value) || 0) })}
                            aria-label="Retail VND"
                            className="w-24 text-right px-1.5 py-0.5 rounded border border-transparent hover:border-[#202020]/15 focus:border-[#00552B] bg-transparent text-[#202020]/70 dark:text-[#F1EFEA]/70"
                          />
                        </td>
                        <td className="py-2 pr-2 text-right font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                          {wholesaleVnd.toLocaleString('vi-VN')}₫
                        </td>
                        <td className="print:hidden py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            title={t('Bỏ khỏi bảng giá', 'Remove from price sheet')}
                            className="p-1 rounded-md text-[#202020]/45 hover:text-red-600 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {t('Rang mới 24h tại xưởng Đắk Lắk · Xuất hóa đơn VAT & hồ sơ ATVSTP đầy đủ.', 'Roasted fresh within 24h in Dak Lak · Full VAT invoice & food-safety certificates.')}
            </span>
            <span className="font-mono">roarcoffee.vn/cong-dai-ly</span>
          </div>
        </div>

        {/* Partner Ecosystem Quick Shortcuts */}
        <div className="print:hidden grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <Link
            to={localePath('/tai-lieu-doi-tac')}
            className="p-3.5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1612] hover:border-[#00552B]/40 transition-colors flex items-center gap-3"
          >
            <FolderOpen className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <div>
              <p className="text-xs font-bold">{t('Kho Tài Liệu & Media Kit Đối Tác', 'Partner Media Kit Vault')}</p>
              <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Spec Sheet, POSM & Kịch bản bán hàng', 'Spec sheets, POSM & playbooks')}</p>
            </div>
          </Link>
          <Link
            to={localePath('/hop-dong-khoa-gia')}
            className="p-3.5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1612] hover:border-[#00552B]/40 transition-colors flex items-center gap-3"
          >
            <ShieldCheck className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <div>
              <p className="text-xs font-bold">{t('Hợp Đồng Nguyên Tắc & Khóa Giá', 'Supply Contracts & Price Lock')}</p>
              <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Cam kết sản lượng 3–12 tháng', '3–12 month locked bean rates')}</p>
            </div>
          </Link>
          <Link
            to={localePath('/tao-menu-quan')}
            className="p-3.5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1612] hover:border-[#00552B]/40 transition-colors flex items-center gap-3"
          >
            <Sparkles className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <div>
              <p className="text-xs font-bold">{t('Tạo Menu Quán & QR Đặt Bàn', 'Cafe Menu & Table QR Builder')}</p>
              <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('In menu A4/A5 & QR Proudly Serving', 'Printable A4 menu & table QR')}</p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
};
