import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRightLeft,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Coffee,
  PackageCheck,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import {
  ChainRankingTab,
  QrCounterTab,
  QrOrderRow,
  ShiftReportRow,
  ShiftZReportAndLoyaltyTab,
  StampCardRow,
  StoreRankingRow,
  TransferAndAuditTab,
  TransferRow,
  WastageAuditRow,
} from '../components/roar-cafe/RoarCafeErpAdvancedTabs';

interface MaterialRow {
  id: number;
  material_code: string;
  name_vi: string;
  category: string;
  base_unit: string;
  pack_label: string;
  conversion_factor: number;
  pack_price_vnd: number;
  default_min_stock_base: number;
}

interface StoreInventoryItem {
  id: number;
  storeId: number;
  materialId: number;
  materialCode: string;
  nameVi: string;
  category: string;
  baseUnit: string;
  packLabel: string;
  conversionFactor: number;
  packPriceVnd: number;
  stockBaseQty: number;
  minStockBase: number;
  packsEquivalent: number;
  isLowStock: boolean;
  suggestedOrderPacks: number;
  dailyBurnBase?: number;
  daysOfCover?: number;
  forecast7dPacks?: number;
  updatedAt: string;
}

interface CafeStore {
  id: number;
  store_code: string;
  store_name: string;
  store_type: 'cafe' | 'cart' | 'kiosk';
  manager_name: string;
  manager_phone: string;
  address: string;
  daily_cup_target: number;
  inventory: StoreInventoryItem[];
  lowStockCount: number;
}

interface BomComponent {
  materialId: number;
  materialCode: string;
  nameVi: string;
  baseUnit: string;
  qtyBase: number;
  lineCostVnd: number;
}

interface DrinkRecipe {
  id: number;
  drinkCode: string;
  nameVi: string;
  category: string;
  sellPriceVnd: number;
  cogsVnd: number;
  marginPct: number;
  bom: BomComponent[];
}

interface SalesLog {
  id: number;
  store_id: number;
  store_name: string;
  shift_label: string;
  total_cups: number;
  total_revenue_vnd: number;
  total_cogs_vnd: number;
  drinks: Array<{ recipeId: number; nameVi: string; qty: number; revenueVnd: number }>;
  deductedBom: Array<{ materialId: number; nameVi: string; baseUnit: string; consumedBase: number; remainingBase: number }>;
  created_at: string;
}

interface HqOrder {
  id: number;
  order_code: string;
  store_id: number;
  store_code: string;
  store_name: string;
  store_type: string;
  total_packs: number;
  total_vnd: number;
  requested_delivery_date: string;
  notes: string;
  status: string;
  inventory_credited: number;
  tracking_code: string;
  created_at: string;
  items: Array<{
    materialId: number;
    materialCode: string;
    nameVi: string;
    packLabel: string;
    baseUnit: string;
    conversionFactor: number;
    packQty: number;
    totalBaseQty: number;
    packPriceVnd: number;
    lineTotalVnd: number;
  }>;
}

const STORE_TYPE_LABEL: Record<string, string> = {
  cafe: 'Quán Café',
  cart: 'Xe Cà Phê',
  kiosk: 'Kiosk / Booth',
};

const HQ_STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  submitted: { label: 'Chờ công ty duyệt', tone: 'text-amber-700 dark:text-amber-300' },
  approved: { label: 'Đã duyệt đơn', tone: 'text-sky-700 dark:text-sky-300' },
  preparing: { label: 'Đang soạn hàng', tone: 'text-indigo-700 dark:text-indigo-300' },
  shipped: { label: 'Đang vận chuyển', tone: 'text-emerald-700 dark:text-emerald-300' },
  delivered: { label: 'Đã giao · Đã nhập kho', tone: 'text-[#00552B] dark:text-[#7CE0AD]' },
  cancelled: { label: 'Đã hủy', tone: 'text-red-600 dark:text-red-400' },
};

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

function fmtNum(v: number): string {
  return Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

export function RoarCafeChainPage() {
  const { user, apiFetch, showToast } = useStore();
  const { t } = useI18n();

  const [loading, setLoading] = useState(true);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [stores, setStores] = useState<CafeStore[]>([]);
  const [recipes, setRecipes] = useState<DrinkRecipe[]>([]);
  const [salesLogs, setSalesLogs] = useState<SalesLog[]>([]);
  const [hqOrders, setHqOrders] = useState<HqOrder[]>([]);
  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [wastageAudits, setWastageAudits] = useState<WastageAuditRow[]>([]);
  const [qrOrders, setQrOrders] = useState<QrOrderRow[]>([]);
  const [stampCards, setStampCards] = useState<StampCardRow[]>([]);
  const [shiftReports, setShiftReports] = useState<ShiftReportRow[]>([]);
  const [storeRanking, setStoreRanking] = useState<StoreRankingRow[]>([]);
  const [summary, setSummary] = useState({
    storeCount: 0,
    lowStockAlertsCount: 0,
    totalCupsLogged: 0,
    totalRevenueLoggedVnd: 0,
    pendingHqOrdersCount: 0,
    pendingQrOrdersCount: 0,
    totalWastageLossVnd: 0,
  });

  const [selectedStoreId, setSelectedStoreId] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<
    'inventory' | 'sales' | 'bom' | 'hq_orders' | 'transfers_audit' | 'qr_counter' | 'chain_ranking' | 'shift_loyalty'
  >('inventory');

  // Add Store form
  const [showAddStore, setShowAddStore] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCode, setNewStoreCode] = useState('');
  const [newStoreType, setNewStoreType] = useState<'cafe' | 'cart' | 'kiosk'>('cafe');
  const [newManagerName, setNewManagerName] = useState('');
  const [newManagerPhone, setNewManagerPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newDailyTarget, setNewDailyTarget] = useState(180);
  const [savingStore, setSavingStore] = useState(false);

  // Sales Entry state (recipeId -> qty sold)
  const [shiftLabel, setShiftLabel] = useState('Ca sáng / Trong ngày');
  const [salesQtyMap, setSalesQtyMap] = useState<Record<number, number>>({});
  const [submittingSales, setSubmittingSales] = useState(false);

  // HQ Converted Order draft (materialId -> packQty)
  const [hqOrderPackMap, setHqOrderPackMap] = useState<Record<number, number>>({});
  const [hqDeliveryDate, setHqDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [hqOrderNotes, setHqOrderNotes] = useState('');
  const [submittingHqOrder, setSubmittingHqOrder] = useState(false);

  // Add/Edit BOM recipe form
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [editingRecipeId, setEditingRecipeId] = useState<number | null>(null);
  const [recipeName, setRecipeName] = useState('');
  const [recipeCategory, setRecipeCategory] = useState('Cà phê Việt');
  const [recipePrice, setRecipePrice] = useState(35000);
  const [recipeBomRows, setRecipeBomRows] = useState<Array<{ materialId: number; qtyBase: number }>>([]);
  const [savingRecipe, setSavingRecipe] = useState(false);

  // Manual stocktake editing
  const [stockEditMatId, setStockEditMatId] = useState<number | null>(null);
  const [stockEditVal, setStockEditVal] = useState<number>(0);
  const [stockEditMin, setStockEditMin] = useState<number>(1000);

  const canManageChain = Boolean(user && (user.role === 'admin' || user.role === 'b2b_partner'));

  const loadOverview = useCallback(async () => {
    if (!canManageChain) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/api/roar-cafe/overview');
      const data = await res.json();
      if (res.ok && data.ok) {
        setMaterials(data.materials || []);
        setStores(data.stores || []);
        setRecipes(data.recipes || []);
        setSalesLogs(data.salesLogs || []);
        setHqOrders(data.hqOrders || []);
        setTransfers(data.transfers || []);
        setWastageAudits(data.wastageAudits || []);
        setQrOrders(data.qrOrders || []);
        setStampCards(data.stampCards || []);
        setShiftReports(data.shiftReports || []);
        setStoreRanking(data.storeRanking || []);
        if (data.summary) setSummary(data.summary);
        setSelectedStoreId((prev) => {
          if (prev && (data.stores || []).some((s: CafeStore) => s.id === prev)) return prev;
          return data.stores?.[0]?.id || 0;
        });
      }
    } catch {
      showToast('Không thể tải dữ liệu chuỗi ROAR Café.');
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const activeStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) || stores[0] || null,
    [stores, selectedStoreId]
  );

  // Live BOM deduction preview for current shift sales inputs
  const liveSalesPreview = useMemo(() => {
    let totalCups = 0;
    let totalRevenue = 0;
    let totalCogs = 0;
    const matNeed = new Map<number, { nameVi: string; baseUnit: string; qty: number }>();

    for (const r of recipes) {
      const qty = Number(salesQtyMap[r.id] || 0);
      if (qty <= 0) continue;
      totalCups += qty;
      totalRevenue += r.sellPriceVnd * qty;
      totalCogs += r.cogsVnd * qty;
      for (const b of r.bom) {
        const cur = matNeed.get(b.materialId) || { nameVi: b.nameVi, baseUnit: b.baseUnit, qty: 0 };
        cur.qty += b.qtyBase * qty;
        matNeed.set(b.materialId, cur);
      }
    }

    return {
      totalCups,
      totalRevenue,
      totalCogs,
      grossProfit: totalRevenue - totalCogs,
      deductions: Array.from(matNeed.entries()).map(([materialId, info]) => ({ materialId, ...info })),
    };
  }, [recipes, salesQtyMap]);

  // Live HQ Converted Order totals
  const hqDraftSummary = useMemo(() => {
    const lines: Array<{
      material: MaterialRow;
      packQty: number;
      totalBaseQty: number;
      lineTotalVnd: number;
    }> = [];
    let totalPacks = 0;
    let totalVnd = 0;
    for (const m of materials) {
      const packQty = Number(hqOrderPackMap[m.id] || 0);
      if (packQty <= 0) continue;
      totalPacks += packQty;
      const lineTotalVnd = packQty * m.pack_price_vnd;
      totalVnd += lineTotalVnd;
      lines.push({
        material: m,
        packQty,
        totalBaseQty: packQty * m.conversion_factor,
        lineTotalVnd,
      });
    }
    return { lines, totalPacks, totalVnd };
  }, [materials, hqOrderPackMap]);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    setSavingStore(true);
    try {
      const res = await apiFetch('/api/roar-cafe/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName: newStoreName,
          storeCode: newStoreCode,
          storeType: newStoreType,
          managerName: newManagerName,
          managerPhone: newManagerPhone,
          address: newAddress,
          dailyCupTarget: newDailyTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể tạo điểm bán.');
        return;
      }
      showToast('Đã tạo điểm bán & khởi tạo định mức kho BOM.');
      setNewStoreName('');
      setNewStoreCode('');
      setNewManagerName('');
      setNewManagerPhone('');
      setNewAddress('');
      setShowAddStore(false);
      await loadOverview();
      if (data.id) setSelectedStoreId(data.id);
    } finally {
      setSavingStore(false);
    }
  };

  const handleDeleteStore = async (storeId: number) => {
    const res = await apiFetch(`/api/roar-cafe/stores/${storeId}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Đã xóa điểm bán khỏi danh sách.');
      await loadOverview();
    }
  };

  const handleFillSuggestedHqOrder = () => {
    if (!activeStore) return;
    const next: Record<number, number> = {};
    let count = 0;
    for (const item of activeStore.inventory) {
      if (item.suggestedOrderPacks > 0) {
        next[item.materialId] = item.suggestedOrderPacks;
        count += 1;
      }
    }
    if (count === 0) {
      showToast('Kho điểm bán hiện đang đủ định mức an toàn. Bạn vẫn có thể chọn tay để đặt dự phòng.');
      return;
    }
    setHqOrderPackMap(next);
    showToast(`Đã tự động quy đổi ${count} nguyên vật liệu thiếu hụt sang số gói/thùng đặt công ty.`);
  };

  const handleFillForecast7dOrder = () => {
    if (!activeStore) return;
    const next: Record<number, number> = {};
    let count = 0;
    for (const item of activeStore.inventory) {
      const packs = Number(item.forecast7dPacks || 0);
      if (packs > 0) {
        next[item.materialId] = packs;
        count += 1;
      }
    }
    if (count === 0) {
      showToast('Kho hiện đủ dùng cho ít nhất 7 ngày tới theo tốc độ bán hiện tại.');
      return;
    }
    setHqOrderPackMap(next);
    showToast(`Đã tự điền dự báo nhập kho 7 ngày cho ${count} nguyên vật liệu.`);
  };

  const handleSubmitHqOrder = async () => {
    if (!activeStore || hqDraftSummary.lines.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 nguyên vật liệu để gửi đơn về công ty.');
      return;
    }
    setSubmittingHqOrder(true);
    try {
      const res = await apiFetch(`/api/roar-cafe/stores/${activeStore.id}/hq-orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: hqDraftSummary.lines.map((l) => ({ materialId: l.material.id, packQty: l.packQty })),
          requestedDeliveryDate: hqDeliveryDate,
          notes: hqOrderNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể gửi đơn cung ứng.');
        return;
      }
      showToast(`Đã gửi đơn cung ứng ${data.orderCode} về Admin Công Ty ROAR.`);
      setHqOrderPackMap({});
      setHqOrderNotes('');
      setActiveTab('hq_orders');
      await loadOverview();
    } finally {
      setSubmittingHqOrder(false);
    }
  };

  const handleSubmitShiftSales = async () => {
    if (!activeStore || liveSalesPreview.totalCups <= 0) {
      showToast('Nhập số ly bán ra ít nhất 1 món trước khi chốt ca.');
      return;
    }
    setSubmittingSales(true);
    try {
      const drinks = Object.entries(salesQtyMap)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([recipeId, qty]) => ({ recipeId: Number(recipeId), qty: Number(qty) }));
      const res = await apiFetch(`/api/roar-cafe/stores/${activeStore.id}/sales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shiftLabel, drinks }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể chốt ca trừ kho BOM.');
        return;
      }
      showToast(`Đã chốt ${data.totalCups} ly & tự động trừ tồn kho BOM tại ${activeStore.store_name}.`);
      setSalesQtyMap({});
      await loadOverview();
    } finally {
      setSubmittingSales(false);
    }
  };

  const handleSaveManualStock = async (materialId: number) => {
    if (!activeStore) return;
    const res = await apiFetch(`/api/roar-cafe/stores/${activeStore.id}/inventory`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ materialId, stockBaseQty: stockEditVal, minStockBase: stockEditMin }),
    });
    if (res.ok) {
      showToast('Đã cập nhật tồn kho kiểm kê.');
      setStockEditMatId(null);
      await loadOverview();
    }
  };

  const handleConfirmReceivedHqOrder = async (orderId: number) => {
    const res = await apiFetch(`/api/roar-cafe/hq-orders/${orderId}/confirm-received`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      showToast(
        data.credited
          ? 'Đã xác nhận nhận hàng & tự động quy đổi cộng tồn kho BOM vào điểm bán.'
          : 'Đơn đã được ghi nhận hoàn tất.'
      );
      await loadOverview();
    }
  };

  const openRecipeForm = (recipe?: DrinkRecipe) => {
    if (recipe) {
      setEditingRecipeId(recipe.id);
      setRecipeName(recipe.nameVi);
      setRecipeCategory(recipe.category);
      setRecipePrice(recipe.sellPriceVnd);
      setRecipeBomRows(recipe.bom.map((b) => ({ materialId: b.materialId, qtyBase: b.qtyBase })));
    } else {
      setEditingRecipeId(null);
      setRecipeName('');
      setRecipeCategory('Cà phê Việt');
      setRecipePrice(35000);
      setRecipeBomRows(materials[0] ? [{ materialId: materials[0].id, qtyBase: 20 }] : []);
    }
    setShowAddRecipe(true);
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipeName.trim() || recipeBomRows.length === 0) return;
    setSavingRecipe(true);
    try {
      const res = await apiFetch('/api/roar-cafe/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingRecipeId || undefined,
          nameVi: recipeName,
          category: recipeCategory,
          sellPriceVnd: recipePrice,
          bom: recipeBomRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu công thức BOM.');
        return;
      }
      showToast('Đã lưu công thức BOM & cập nhật giá vốn ly.');
      setShowAddRecipe(false);
      await loadOverview();
    } finally {
      setSavingRecipe(false);
    }
  };

  if (!canManageChain) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center">
          <Store className="w-6 h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
          {t('Quản Lý Chuỗi ROAR Café · Chỉ Dành Cho Quản Lý & Đối Tác', 'ROAR Café Chain Management · Managers & Partners Only')}
        </h1>
        <p className="text-sm sm:text-base text-[#202020]/70 dark:text-[#F4F1EA]/70 max-w-xl mx-auto">
          {user
            ? t(
                'Tài khoản khách hàng cá nhân không có quyền truy cập hệ thống quản trị kho BOM, chốt ca Z-Report và đặt hàng chuỗi. Vui lòng dùng tài khoản Quản trị viên hoặc Đối tác B2B được cấp quyền.',
                'Standard customer accounts cannot access the internal BOM inventory, Z-Report, and chain operations console. Please sign in with an authorized Admin or B2B Partner account.'
              )
            : t(
                'Đăng nhập tài khoản Quản trị viên hoặc Đối tác Chuỗi ROAR để quản lý điểm bán, kho nguyên vật liệu BOM và đặt hàng về công ty.',
                'Sign in with an authorized Admin or ROAR Chain Partner account to manage stores, BOM inventory, and HQ supply orders.'
              )}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          {!user ? (
            <Link
              to="/tai-khoan"
              className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
            >
              {t('Đăng nhập tài khoản quản lý', 'Sign In as Manager')}
            </Link>
          ) : (
            <Link
              to="/shop"
              className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
            >
              {t('Về Cửa hàng ROAR', 'Back to ROAR Shop')}
            </Link>
          )}
          <Link
            to="/tien-ich"
            className="px-5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-sm font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] whitespace-nowrap"
          >
            {t('Về Trung tâm Tiện ích', 'Back to Tools Hub')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            ROAR F&amp;B Operations · Quán Café / Xe Cà Phê / Kiosk
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
            {t('Quản Lý Chuỗi ROAR Café — Định Mức BOM & Cung Ứng Công Ty', 'ROAR Café Chain — BOM Inventory & HQ Supply')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
            {t(
              'Bán món tự động quy đổi BOM trừ từng gram hạt, ml sữa, chiếc ly tại từng điểm bán — tự động quy đổi ra gói/thùng đặt hàng về Admin Công Ty ROAR.',
              'Automatically deduct raw material stock per drink sold via BOM recipes and convert shortages into HQ supply packs.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] hover:bg-[#202020]/5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('Đồng bộ', 'Refresh')}
          </button>
          <button
            type="button"
            onClick={() => setShowAddStore((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('Thêm Quán / Xe / Kiosk', 'Add Store / Cart / Kiosk')}
          </button>
        </div>
      </div>

      {/* KPI Strip — Clean Single-Elevation Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">Điểm bán đang vận hành</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA]">
            {summary.storeCount}
          </p>
          <p className="mt-1 text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55">
            Quán café · Xe mang đi · Kiosk
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">Cảnh báo dưới định mức kho</p>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              summary.lowStockAlertsCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#00552B] dark:text-[#7CE0AD]'
            }`}
          >
            {summary.lowStockAlertsCount}
          </p>
          <p className="mt-1 text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55">
            {summary.lowStockAlertsCount > 0 ? 'Cần quy đổi đặt hàng về công ty' : 'Tất cả kho đều đủ định mức'}
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">Tổng ly đã chốt &amp; trừ BOM</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA]">
            {fmtNum(summary.totalCupsLogged)}
          </p>
          <p className="mt-1 text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55 tabular-nums">
            Doanh thu {fmtVnd(summary.totalRevenueLoggedVnd)}
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">Đơn nguyên vật liệu đang xử lý</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA]">
            {summary.pendingHqOrdersCount}
          </p>
          <p className="mt-1 text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55">
            Đơn QR chờ: <strong className="tabular-nums">{summary.pendingQrOrdersCount || 0}</strong> · Hao hụt:{' '}
            <strong className="tabular-nums">{fmtVnd(summary.totalWastageLossVnd || 0)}</strong>
          </p>
        </div>
      </div>

      {/* Add Store Inline Panel */}
      {showAddStore && (
        <form
          onSubmit={handleCreateStore}
          className="rounded-xl border border-[#00552B]/25 bg-[#F8F6F0] dark:bg-[#141E19] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              Đăng ký Điểm Bán Mới (Quán / Xe Cà Phê / Kiosk ROAR)
            </h2>
            <button
              type="button"
              onClick={() => setShowAddStore(false)}
              className="text-xs text-[#202020]/60 dark:text-white/60 hover:underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Tên điểm bán *
              </label>
              <input
                required
                value={newStoreName}
                onChange={(e) => setNewStoreName(e.target.value)}
                placeholder="VD: ROAR Kiosk Thảo Điền Q2"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Mô hình điểm bán
              </label>
              <select
                value={newStoreType}
                onChange={(e) => setNewStoreType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                <option value="cafe">Quán Café (Dine-in &amp; Takeaway)</option>
                <option value="cart">Xe Cà Phê Mang Đi (Coffee Cart)</option>
                <option value="kiosk">Kiosk / Booth Văn Phòng</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Mã điểm bán (tùy chọn)
              </label>
              <input
                value={newStoreCode}
                onChange={(e) => setNewStoreCode(e.target.value)}
                placeholder="VD: XE-Q1-01"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Mục tiêu ly / ngày
              </label>
              <input
                type="number"
                min={10}
                max={5000}
                value={newDailyTarget}
                onChange={(e) => setNewDailyTarget(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Quản lý / Cửa hàng trưởng
              </label>
              <input
                value={newManagerName}
                onChange={(e) => setNewManagerName(e.target.value)}
                placeholder="Nguyễn Minh Anh"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                SĐT quản lý
              </label>
              <input
                value={newManagerPhone}
                onChange={(e) => setNewManagerPhone(e.target.value)}
                placeholder="0909 123 456"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Địa chỉ giao nguyên vật liệu
              </label>
              <input
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Số nhà, đường, quận/huyện, TP.HCM"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddStore(false)}
              className="px-4 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingStore}
              className="px-5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {savingStore ? 'Đang khởi tạo...' : 'Tạo điểm bán & Kho BOM'}
            </button>
          </div>
        </form>
      )}

      {/* Store Selector Bar */}
      {loading ? (
        <div className="h-32 rounded-xl border border-[#202020]/10 dark:border-white/10 animate-pulse bg-[#202020]/5 dark:bg-white/5" />
      ) : stores.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#202020]/20 dark:border-white/20 p-10 text-center space-y-3 bg-white dark:bg-[#141E19]">
          <Coffee className="w-8 h-8 mx-auto text-[#00552B] dark:text-[#C6A667]" />
          <h2 className="text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
            Chưa có điểm bán nào trong chuỗi ROAR Café
          </h2>
          <p className="text-sm text-[#202020]/65 dark:text-[#F4F1EA]/65 max-w-lg mx-auto">
            Tạo điểm bán đầu tiên (Quán Café, Xe Cà Phê Mang Đi hoặc Kiosk) để hệ thống tự động nạp 9 nguyên vật liệu chuẩn công ty cùng 7 công thức BOM món nước phổ biến.
          </p>
          <button
            type="button"
            onClick={() => setShowAddStore(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tạo điểm bán đầu tiên
          </button>
        </div>
      ) : (
        <>
          {/* Active Store Switcher */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {stores.map((s) => {
                  const active = activeStore?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedStoreId(s.id);
                        setHqOrderPackMap({});
                        setSalesQtyMap({});
                      }}
                      className={`px-3.5 py-2 rounded-lg border text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'bg-white dark:bg-[#141E19] text-[#1A1F1C] dark:text-[#F4F1EA] border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
                      }`}
                    >
                      <span className="text-xs font-bold">{s.store_name}</span>
                      <span className={`ml-2 text-[11px] font-mono ${active ? 'text-white/80' : 'text-[#202020]/55 dark:text-white/55'}`}>
                        {STORE_TYPE_LABEL[s.store_type] || s.store_type} · {s.store_code}
                        {s.lowStockCount > 0 ? ` · ${s.lowStockCount} thiếu` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              {activeStore && (
                <div className="flex items-center gap-3 text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
                  <span>
                    Quản lý: <strong className="text-[#1A1F1C] dark:text-[#F4F1EA]">{activeStore.manager_name || 'Chưa cập nhật'}</strong>
                    {activeStore.manager_phone ? ` · ${activeStore.manager_phone}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteStore(activeStore.id)}
                    className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa điểm bán
                  </button>
                </div>
              )}
            </div>

            {/* Segmented Operation Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/6 w-fit max-w-full">
              {[
                { id: 'inventory', label: '1. Kho BOM & Đặt Công Ty', icon: ArrowRightLeft },
                { id: 'sales', label: '2. Chốt Ca (Trừ BOM)', icon: ShoppingBag },
                { id: 'bom', label: '3. Công Thức BOM', icon: UtensilsCrossed },
                { id: 'hq_orders', label: `4. Đơn Về Admin (${hqOrders.length})`, icon: Truck },
                { id: 'transfers_audit', label: '5. Điều Chuyển & Hao Hụt', icon: ArrowLeftRight },
                {
                  id: 'qr_counter',
                  label: `6. KDS & Đơn QR (${summary.pendingQrOrdersCount || 0})`,
                  icon: QrCode,
                },
                { id: 'chain_ranking', label: '7. Xếp Hạng Chuỗi P&L', icon: BarChart3 },
                { id: 'shift_loyalty', label: '8. Chốt Ca & Tích Điểm', icon: Receipt },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white dark:bg-[#0E1612] text-[#00552B] dark:text-[#C6A667] shadow-sm'
                        : 'text-[#202020]/70 dark:text-[#F4F1EA]/70 hover:text-[#1A1F1C] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ==================== TAB 1: STORE INVENTORY & CONVERTED HQ SUPPLY ORDER ==================== */}
          {activeTab === 'inventory' && activeStore && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-8 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#202020]/10 dark:border-white/10">
                  <div>
                    <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                      Tồn Kho Nguyên Vật Liệu — {activeStore.store_name}
                    </h2>
                    <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                      Theo dõi chính xác đến đơn vị BOM ({'g / ml / cái'}) và quy đổi sang gói/thùng đặt hàng về công ty.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleFillForecast7dOrder}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#00552B]/10 hover:bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0AD] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      Tự điền dự báo 7 ngày
                    </button>
                    <button
                      type="button"
                      onClick={handleFillSuggestedHqOrder}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/30 text-[#5C4312] dark:text-[#F3D79B] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Bù định mức thiếu
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#202020]/10 dark:border-white/10 text-[11px] uppercase tracking-wider text-[#202020]/55 dark:text-[#F4F1EA]/55">
                        <th className="py-3 px-4">Nguyên vật liệu &amp; Quy cách công ty</th>
                        <th className="py-3 px-3 text-right">Tồn thực tế (BOM)</th>
                        <th className="py-3 px-3 text-right">Phủ kho &amp; Dự báo 7d</th>
                        <th className="py-3 px-3">Trạng thái</th>
                        <th className="py-3 px-4 text-right">Đặt về Công Ty (Gói/Thùng)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                      {activeStore.inventory.map((inv) => {
                        const packOrderQty = Number(hqOrderPackMap[inv.materialId] || 0);
                        const isEditing = stockEditMatId === inv.materialId;
                        return (
                          <tr key={inv.materialId} className="hover:bg-[#202020]/[0.02] dark:hover:bg-white/[0.02]">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">{inv.nameVi}</p>
                              <p className="text-[11px] text-[#202020]/55 dark:text-[#F4F1EA]/55 tabular-nums">
                                {inv.materialCode} · 1 {inv.packLabel} = {fmtNum(inv.conversionFactor)} {inv.baseUnit} · {fmtVnd(inv.packPriceVnd)}
                              </p>
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              {isEditing ? (
                                <div className="flex items-center justify-end gap-1">
                                  <input
                                    type="number"
                                    value={stockEditVal}
                                    onChange={(e) => setStockEditVal(Number(e.target.value))}
                                    className="w-20 px-2 py-1 rounded border border-[#00552B] bg-white dark:bg-[#0D1511] text-right text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveManualStock(inv.materialId)}
                                    className="px-2 py-1 rounded bg-[#00552B] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Lưu
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStockEditMatId(inv.materialId);
                                    setStockEditVal(inv.stockBaseQty);
                                    setStockEditMin(inv.minStockBase);
                                  }}
                                  title="Nhấn để kiểm kê điều chỉnh tồn"
                                  className="text-right hover:underline cursor-pointer"
                                >
                                  <span className="font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                                    {fmtNum(inv.stockBaseQty)} {inv.baseUnit}
                                  </span>
                                  <span className="block text-[11px] text-[#202020]/50 dark:text-white/50">
                                    ≈ {inv.packsEquivalent} {inv.packLabel}
                                  </span>
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              <span
                                className={`font-semibold ${
                                  (inv.daysOfCover ?? 30) <= 3
                                    ? 'text-red-600 dark:text-red-400'
                                    : (inv.daysOfCover ?? 30) <= 6
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-[#00552B] dark:text-[#7CE0AD]'
                                }`}
                              >
                                Còn {inv.daysOfCover ?? 30} ngày
                              </span>
                              <span className="block text-[11px] text-[#202020]/55 dark:text-white/55">
                                {inv.forecast7dPacks && inv.forecast7dPacks > 0
                                  ? `Dự báo 7d: +${inv.forecast7dPacks} gói`
                                  : `Min: ${fmtNum(inv.minStockBase)} ${inv.baseUnit}`}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              {inv.isLowStock ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  Sắp hết · Gợi ý +{inv.suggestedOrderPacks}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#00552B] dark:text-[#7CE0AD]">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Đủ dùng
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHqOrderPackMap((prev) => ({
                                      ...prev,
                                      [inv.materialId]: Math.max(0, (prev[inv.materialId] || 0) - 1),
                                    }))
                                  }
                                  className="w-7 h-7 rounded border border-[#202020]/15 dark:border-white/15 font-bold cursor-pointer"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={packOrderQty}
                                  onChange={(e) =>
                                    setHqOrderPackMap((prev) => ({
                                      ...prev,
                                      [inv.materialId]: Math.max(0, Math.round(Number(e.target.value || 0))),
                                    }))
                                  }
                                  className="w-14 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-center font-mono text-xs tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHqOrderPackMap((prev) => ({
                                      ...prev,
                                      [inv.materialId]: (prev[inv.materialId] || 0) + 1,
                                    }))
                                  }
                                  className="w-7 h-7 rounded border border-[#202020]/15 dark:border-white/15 font-bold cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                              {packOrderQty > 0 && (
                                <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium mt-1 tabular-nums">
                                  +{fmtNum(packOrderQty * inv.conversionFactor)} {inv.baseUnit}
                                </p>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: HQ Converted Supply Order Summary */}
              <div className="xl:col-span-4 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Phiếu Đặt Nguyên Vật Liệu Về Công Ty
                  </h3>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-0.5">
                    Điểm nhận: <strong>{activeStore.store_name}</strong> ({activeStore.store_code})
                  </p>
                </div>

                {hqDraftSummary.lines.length === 0 ? (
                  <div className="rounded-lg bg-[#F7F5F0] dark:bg-[#0E1612] p-4 text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65 space-y-2">
                    <p>Chọn số gói/thùng ở bảng bên trái hoặc bấm <strong>"Tự điền số gói cần nhập"</strong> để hệ thống tự quy đổi tồn thiếu hụt.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {hqDraftSummary.lines.map((line) => (
                      <div
                        key={line.material.id}
                        className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#202020]/8 dark:border-white/8 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">{line.material.name_vi}</p>
                          <p className="text-[#202020]/60 dark:text-[#F4F1EA]/60 tabular-nums">
                            {line.packQty} × {line.material.pack_label} → +{fmtNum(line.totalBaseQty)} {line.material.base_unit}
                          </p>
                        </div>
                        <span className="font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA] shrink-0">
                          {fmtVnd(line.lineTotalVnd)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
                  <div>
                    <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Ngày mong muốn nhận hàng
                    </label>
                    <input
                      type="date"
                      value={hqDeliveryDate}
                      onChange={(e) => setHqDeliveryDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Ghi chú giao kho / xay hạt
                    </label>
                    <textarea
                      rows={2}
                      value={hqOrderNotes}
                      onChange={(e) => setHqOrderNotes(e.target.value)}
                      placeholder="VD: Giao trước 7h sáng cho xe cà phê, xay sẵn 2kg phin..."
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-1.5 text-sm">
                  <div className="flex justify-between text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
                    <span>Tổng số gói / thùng quy đổi</span>
                    <span className="font-semibold tabular-nums">{hqDraftSummary.totalPacks} đơn vị</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    <span>Tổng giá trị đơn cung ứng</span>
                    <span className="tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {fmtVnd(hqDraftSummary.totalVnd)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submittingHqOrder || hqDraftSummary.lines.length === 0}
                  onClick={handleSubmitHqOrder}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {submittingHqOrder ? 'Đang gửi về Admin Công Ty...' : 'Gửi Đơn Nguyên Vật Liệu Về Admin'}
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: SHIFT SALES LOGGING → AUTO BOM DEDUCTION ==================== */}
          {activeTab === 'sales' && activeStore && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7 space-y-4">
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                        Chốt Số Ly Bán Ra — {activeStore.store_name}
                      </h2>
                      <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                        Nhập sản lượng bán từng món trong ca, hệ thống tự bóc tách BOM và trừ tồn kho điểm bán.
                      </p>
                    </div>
                    <input
                      value={shiftLabel}
                      onChange={(e) => setShiftLabel(e.target.value)}
                      className="px-3 py-1.5 rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 text-xs font-medium"
                    />
                  </div>

                  <div className="divide-y divide-[#202020]/8 dark:divide-white/8">
                    {recipes.map((r) => {
                      const qty = Number(salesQtyMap[r.id] || 0);
                      return (
                        <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">{r.nameVi}</p>
                            <p className="text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55 tabular-nums">
                              {r.category} · Giá bán {fmtVnd(r.sellPriceVnd)} · Giá vốn BOM {fmtVnd(r.cogsVnd)} ({r.marginPct}% lãi gộp)
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSalesQtyMap((prev) => ({ ...prev, [r.id]: Math.max(0, (prev[r.id] || 0) - 1) }))
                              }
                              className="w-7 h-7 rounded border border-[#202020]/15 dark:border-white/15 text-xs font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={5000}
                              value={qty}
                              onChange={(e) =>
                                setSalesQtyMap((prev) => ({ ...prev, [r.id]: Math.max(0, Math.round(Number(e.target.value || 0))) }))
                              }
                              className="w-16 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-center font-mono text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => setSalesQtyMap((prev) => ({ ...prev, [r.id]: (prev[r.id] || 0) + 1 }))}
                              className="px-2 h-7 rounded border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              onClick={() => setSalesQtyMap((prev) => ({ ...prev, [r.id]: (prev[r.id] || 0) + 10 }))}
                              className="px-2 h-7 rounded bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer"
                            >
                              +10
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Sales BOM Logs */}
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Lịch Sử Chốt Ca &amp; Xuất Kho BOM Gần Đây
                  </h3>
                  {salesLogs.length === 0 ? (
                    <p className="text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55">Chưa có ca bán hàng nào được ghi nhận.</p>
                  ) : (
                    <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
                      {salesLogs.slice(0, 10).map((log) => (
                        <div key={log.id} className="py-3 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                              {log.store_name} · {log.shift_label}
                            </span>
                            <span className="tabular-nums text-[#00552B] dark:text-[#C6A667] font-semibold">
                              {log.total_cups} ly · {fmtVnd(log.total_revenue_vnd)} (COGS {fmtVnd(log.total_cogs_vnd)})
                            </span>
                          </div>
                          <p className="text-[#202020]/60 dark:text-[#F4F1EA]/60 tabular-nums">
                            Đã trừ BOM:{' '}
                            {log.deductedBom
                              .map((d) => `${d.nameVi} (-${fmtNum(d.consumedBase)}${d.baseUnit})`)
                              .join(' · ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Live BOM Deduction Preview */}
              <div className="xl:col-span-5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4">
                <h3 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                  Bảng Quy Đổi BOM Sẽ Trừ Kho
                </h3>
                <div className="grid grid-cols-3 gap-3 text-xs border-b border-[#202020]/10 dark:border-white/10 pb-4">
                  <div>
                    <p className="text-[#202020]/55 dark:text-white/55">Tổng số ly</p>
                    <p className="text-lg font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA]">
                      {liveSalesPreview.totalCups}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#202020]/55 dark:text-white/55">Doanh thu</p>
                    <p className="text-lg font-bold tabular-nums text-[#00552B] dark:text-[#7CE0AD]">
                      {fmtVnd(liveSalesPreview.totalRevenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#202020]/55 dark:text-white/55">Giá vốn BOM</p>
                    <p className="text-lg font-bold tabular-nums text-[#1A1F1C] dark:text-[#F4F1EA]">
                      {fmtVnd(liveSalesPreview.totalCogs)}
                    </p>
                  </div>
                </div>

                {liveSalesPreview.deductions.length === 0 ? (
                  <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    Nhập số ly bán ra ở danh sách món để xem lượng hạt cà phê, sữa, syrup, ly/nắp tự động quy đổi trừ kho.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {liveSalesPreview.deductions.map((d) => (
                      <div key={d.materialId} className="flex items-center justify-between py-1.5 border-b border-[#202020]/6 dark:border-white/6">
                        <span className="text-[#1A1F1C] dark:text-[#F4F1EA]">{d.nameVi}</span>
                        <span className="font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                          -{fmtNum(d.qty)} {d.baseUnit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingSales || liveSalesPreview.totalCups <= 0}
                  onClick={handleSubmitShiftSales}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {submittingSales ? 'Đang quy đổi & trừ tồn kho...' : 'Chốt Ca & Tự Động Trừ Kho BOM'}
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: BOM RECIPES & COGS ==================== */}
          {activeTab === 'bom' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Định Mức Công Thức BOM Toàn Chuỗi ({recipes.length} món)
                  </h2>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    Chỉnh sửa gram cà phê, ml sữa hoặc thêm món mới — giá vốn và công thức trừ tồn tự động đồng bộ toàn hệ thống.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openRecipeForm()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm món &amp; định mức BOM
                </button>
              </div>

              {showAddRecipe && (
                <form
                  onSubmit={handleSaveRecipe}
                  className="rounded-xl border border-[#00552B]/25 bg-[#F8F6F0] dark:bg-[#141E19] p-5 space-y-4"
                >
                  <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    {editingRecipeId ? 'Chỉnh sửa định mức BOM món nước' : 'Tạo món nước & BOM mới'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                    <div>
                      <label className="block text-xs font-medium mb-1">Tên món *</label>
                      <input
                        required
                        value={recipeName}
                        onChange={(e) => setRecipeName(e.target.value)}
                        placeholder="VD: Cà Phê Muối Kem Béo"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Nhóm menu</label>
                      <input
                        value={recipeCategory}
                        onChange={(e) => setRecipeCategory(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Giá bán (VNĐ)</label>
                      <input
                        type="number"
                        min={5000}
                        step={1000}
                        value={recipePrice}
                        onChange={(e) => setRecipePrice(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Thành phần nguyên vật liệu (BOM / 1 ly)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRecipeBomRows((prev) => [
                            ...prev,
                            { materialId: materials[0]?.id || 1, qtyBase: 10 },
                          ])
                        }
                        className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                      >
                        + Thêm nguyên vật liệu
                      </button>
                    </div>
                    {recipeBomRows.map((row, idx) => {
                      const mat = materials.find((m) => m.id === row.materialId);
                      return (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                          <select
                            value={row.materialId}
                            onChange={(e) =>
                              setRecipeBomRows((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, materialId: Number(e.target.value) } : it))
                              )
                            }
                            className="col-span-7 px-2.5 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                          >
                            {materials.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name_vi} ({m.base_unit})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            value={row.qtyBase}
                            onChange={(e) =>
                              setRecipeBomRows((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, qtyBase: Number(e.target.value) } : it))
                              )
                            }
                            className="col-span-3 px-2.5 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 tabular-nums"
                          />
                          <span className="col-span-1 text-[#202020]/60 dark:text-white/60">{mat?.base_unit || 'g'}</span>
                          <button
                            type="button"
                            onClick={() => setRecipeBomRows((prev) => prev.filter((_, i) => i !== idx))}
                            className="col-span-1 text-red-600 hover:underline cursor-pointer"
                          >
                            Xóa
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddRecipe(false)}
                      className="px-4 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={savingRecipe}
                      className="px-5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {savingRecipe ? 'Đang lưu...' : 'Lưu công thức BOM'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {recipes.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-[#202020]/55 dark:text-white/55">
                            {r.category} · {r.drinkCode}
                          </p>
                          <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">{r.nameVi}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => openRecipeForm(r)}
                          className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer shrink-0"
                        >
                          Sửa BOM
                        </button>
                      </div>
                      <div className="space-y-1 pt-2 border-t border-[#202020]/8 dark:border-white/8 text-xs">
                        {r.bom.map((b, i) => (
                          <div key={i} className="flex justify-between text-[#202020]/75 dark:text-[#F4F1EA]/75 tabular-nums">
                            <span className="truncate pr-2">{b.nameVi}</span>
                            <span className="font-mono shrink-0">
                              {fmtNum(b.qtyBase)} {b.baseUnit} ({fmtVnd(b.lineCostVnd)})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between text-xs tabular-nums">
                      <span>
                        Vốn: <strong>{fmtVnd(r.cogsVnd)}</strong> · Bán: <strong>{fmtVnd(r.sellPriceVnd)}</strong>
                      </span>
                      <span className="font-bold text-[#00552B] dark:text-[#7CE0AD]">Lãi {r.marginPct}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TAB 4: HQ SUPPLY ORDERS SENT TO ADMIN ==================== */}
          {activeTab === 'hq_orders' && (
            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Sổ Đơn Nguyên Vật Liệu Đặt Về Admin Công Ty
                  </h2>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    Khi Admin xác nhận giao hoặc cửa hàng bấm "Xác nhận đã nhận", tồn kho quy đổi BOM sẽ tự động cộng vào điểm bán.
                  </p>
                </div>
                <ClipboardList className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              </div>

              {hqOrders.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#202020]/60 dark:text-[#F4F1EA]/60">
                  Chưa có đơn cung ứng nào được gửi về công ty.
                </div>
              ) : (
                <div className="divide-y divide-[#202020]/8 dark:divide-white/8">
                  {hqOrders.map((ord) => {
                    const st = HQ_STATUS_LABEL[ord.status] || { label: ord.status, tone: 'text-[#202020]' };
                    return (
                      <div key={ord.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                                {ord.order_code}
                              </span>
                              <span>·</span>
                              <span className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                                {ord.store_name} ({STORE_TYPE_LABEL[ord.store_type] || ord.store_type})
                              </span>
                              <span>·</span>
                              <span className={`font-semibold ${st.tone}`}>{st.label}</span>
                            </div>
                            <p className="text-xs text-[#202020]/55 dark:text-[#F4F1EA]/55 mt-1 tabular-nums">
                              Ngày đặt: {ord.created_at?.slice(0, 16)}
                              {ord.requested_delivery_date ? ` · Hẹn giao: ${ord.requested_delivery_date}` : ''}
                              {ord.tracking_code ? ` · Vận đơn: ${ord.tracking_code}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right tabular-nums">
                              <p className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">{fmtVnd(ord.total_vnd)}</p>
                              <p className="text-[11px] text-[#202020]/55 dark:text-white/55">{ord.total_packs} gói/thùng</p>
                            </div>
                            {ord.status !== 'cancelled' && !ord.inventory_credited && (
                              <button
                                type="button"
                                onClick={() => handleConfirmReceivedHqOrder(ord.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                                Xác nhận nhận &amp; cộng kho BOM
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                          {ord.items.map((it, idx) => (
                            <div
                              key={idx}
                              className="px-3 py-2 rounded-lg bg-[#F7F5F0] dark:bg-[#0E1612] flex items-center justify-between gap-2 tabular-nums"
                            >
                              <span className="truncate text-[#1A1F1C] dark:text-[#F4F1EA]">{it.nameVi}</span>
                              <span className="font-mono text-[#00552B] dark:text-[#C6A667] shrink-0">
                                {it.packQty} {it.packLabel} (+{fmtNum(it.totalBaseQty)}{it.baseUnit})
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 5: INTER-STORE TRANSFERS & BOM WASTAGE AUDIT ==================== */}
          {activeTab === 'transfers_audit' && activeStore && (
            <TransferAndAuditTab
              stores={stores}
              activeStore={activeStore}
              materials={materials}
              transfers={transfers}
              wastageAudits={wastageAudits}
              apiFetch={apiFetch}
              showToast={showToast}
              onReload={loadOverview}
            />
          )}

          {/* ==================== TAB 6: QR SELF-ORDER COUNTER & STANDEE ==================== */}
          {activeTab === 'qr_counter' && activeStore && (
            <QrCounterTab
              activeStore={activeStore}
              qrOrders={qrOrders}
              apiFetch={apiFetch}
              showToast={showToast}
              onReload={loadOverview}
            />
          )}

          {/* ==================== TAB 7: CHAIN P&L STORE PERFORMANCE RANKING ==================== */}
          {activeTab === 'chain_ranking' && <ChainRankingTab storeRanking={storeRanking} />}

          {/* ==================== TAB 8: SHIFT Z-REPORT & STAMP CARD LOYALTY ==================== */}
          {activeTab === 'shift_loyalty' && activeStore && (
            <ShiftZReportAndLoyaltyTab
              activeStore={activeStore}
              shiftReports={shiftReports}
              stampCards={stampCards}
              apiFetch={apiFetch}
              showToast={showToast}
              onReload={loadOverview}
            />
          )}
        </>
      )}
    </div>
  );
}
