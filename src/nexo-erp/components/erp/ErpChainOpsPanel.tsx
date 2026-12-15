import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  PackageCheck,
  Plus,
  Split,
  Trash2,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  ErpKdsTicket,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWastageRecord,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ErpChainOpsPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  currentUserName?: string;
}

type ChainOpsTab = 'kds' | 'recipes' | 'transfers' | 'wastage';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const STATION_LABEL: Record<'hot_kitchen' | 'bar' | 'bakery', string> = {
  hot_kitchen: 'Bếp nóng',
  bar: 'Quầy Bar',
  bakery: 'Bánh & Tráng miệng',
};

const WASTAGE_REASON_LABEL: Record<ErpWastageRecord['reason'], string> = {
  expired: 'Quá hạn sử dụng (VSATTP)',
  damaged: 'Rơi vỡ / Móp bao bì',
  kitchen_error: 'Bếp chế biến lỗi',
  end_of_day_discard: 'Hủy cuối ngày (Bánh/Đồ tươi)',
  inventory_shortage: 'Thiếu hụt kiểm kê',
};

export const ErpChainOpsPanel: React.FC<ErpChainOpsPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager,
}) => {
  const [activeTab, setActiveTab] = useState<ChainOpsTab>('kds');
  const [stationFilter, setStationFilter] = useState<'all' | 'hot_kitchen' | 'bar' | 'bakery'>('all');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Split Checkout Modal State for KDS ticket
  const [splitTarget, setSplitTarget] = useState<ErpKdsTicket | null>(null);
  const [splitCash, setSplitCash] = useState('0');
  const [splitBank, setSplitBank] = useState('0');
  const [splitVoucher, setSplitVoucher] = useState('0');

  // New KDS Ticket Form
  const [showNewKds, setShowNewKds] = useState(false);
  const [kdsTableLabel, setKdsTableLabel] = useState('Bàn 05 — Sân vườn');
  const [kdsChannel, setKdsChannel] = useState<'dine_in' | 'takeaway' | 'delivery'>('dine_in');
  const [kdsDishName, setKdsDishName] = useState('Cà phê Sữa Đá NEXO');
  const [kdsDishQty, setKdsDishQty] = useState('2');
  const [kdsDishPrice, setKdsDishPrice] = useState('45000');
  const [kdsDishStation, setKdsDishStation] = useState<'bar' | 'hot_kitchen' | 'bakery'>('bar');
  const [kdsDishNote, setKdsDishNote] = useState('');

  // Recipe Upsert Form
  const [showNewRecipe, setShowNewRecipe] = useState(false);
  const [recMenuName, setRecMenuName] = useState('');
  const [recPrice, setRecPrice] = useState('55000');
  const [recStation, setRecStation] = useState<'bar' | 'hot_kitchen' | 'bakery'>('bar');
  const [recSku, setRecSku] = useState('NEXO-ARA-500');
  const [recQty, setRecQty] = useState('0.05');

  // Inter-Branch Transfer Form
  const [showNewTransfer, setShowNewTransfer] = useState(false);
  const [trFromWh, setTrFromWh] = useState('wh_dc_hcm');
  const [trToWh, setTrToWh] = useState('wh_fnb_td');
  const [trSku, setTrSku] = useState('NEXO-ARA-500');
  const [trQty, setTrQty] = useState('15');
  const [trNote, setTrNote] = useState('');
  const [receiveInputs, setReceiveInputs] = useState<Record<string, string>>({});

  // Wastage Form
  const [showNewWastage, setShowNewWastage] = useState(false);
  const [wstWh, setWstWh] = useState('wh_fnb_td');
  const [wstSku, setWstSku] = useState('FNB-SUA-TUOI-1L');
  const [wstQty, setWstQty] = useState('2');
  const [wstReason, setWstReason] = useState<ErpWastageRecord['reason']>('expired');
  const [wstNote, setWstNote] = useState('');

  const warehouses = state.warehouses || [];
  const stockLots = state.stockLots || [];
  const kdsTickets = state.kdsTickets || [];
  const recipes = state.fnbRecipes || [];
  const branchTransfers = state.branchTransfers || [];
  const wastageRecords = state.wastageRecords || [];

  // Unique SKU catalog derived from stockLots
  const skuCatalog = useMemo(() => {
    const map = new Map<string, { sku: string; productName: string; unit: string; unitCostVnd: number }>();
    for (const lot of stockLots) {
      if (!map.has(lot.sku)) {
        map.set(lot.sku, {
          sku: lot.sku,
          productName: lot.productName,
          unit: lot.unit,
          unitCostVnd: lot.unitCostVnd,
        });
      }
    }
    return Array.from(map.values());
  }, [stockLots]);

  // Recipe Food Cost % calculation
  const recipeAnalytics = useMemo(() => {
    const costMap = new Map<string, number>();
    for (const lot of stockLots) {
      if (!costMap.has(lot.sku)) costMap.set(lot.sku, lot.unitCostVnd);
    }
    const priceMap = new Map<string, number>();
    for (const m of state.restaurantMenu || []) {
      priceMap.set(m.name.toLowerCase(), m.priceVnd);
    }
    return recipes.map((r) => {
      const sellingPriceVnd = r.sellingPriceVnd || priceMap.get(r.menuItemName.toLowerCase()) || 55_000;
      const ingredientCostVnd = r.ingredients.reduce((sum, ing) => {
        const unitCost = costMap.get(ing.sku) ?? 45_000;
        return sum + Math.round(ing.qtyPerServing * unitCost);
      }, 0);
      const foodCostPct = sellingPriceVnd > 0 ? (ingredientCostVnd / sellingPriceVnd) * 100 : 0;
      const grossMarginVnd = sellingPriceVnd - ingredientCostVnd;
      return {
        ...r,
        sellingPriceVnd,
        ingredientCostVnd,
        foodCostPct,
        grossMarginVnd,
      };
    });
  }, [recipes, stockLots, state.restaurantMenu]);

  const activeKdsCount = useMemo(
    () => kdsTickets.filter((t) => t.status !== 'served').length,
    [kdsTickets]
  );
  const inTransitCount = useMemo(
    () => branchTransfers.filter((t) => t.status === 'in_transit' || t.status === 'requested').length,
    [branchTransfers]
  );
  const totalWastageVnd = useMemo(
    () => wastageRecords.reduce((s, w) => s + w.totalLossVnd, 0),
    [wastageRecords]
  );
  const avgFoodCostPct = useMemo(() => {
    if (recipeAnalytics.length === 0) return 0;
    return recipeAnalytics.reduce((s, r) => s + r.foodCostPct, 0) / recipeAnalytics.length;
  }, [recipeAnalytics]);

  const callApi = async (url: string, method: string, payload: unknown, okMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể thực hiện thao tác.' });
        return false;
      }
      onStateChange(data.state);
      setFeedback({ kind: 'ok', text: okMsg });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateKds = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/chain/kds',
      'POST',
      {
        branchId: 'wh_fnb_td',
        tableLabel: kdsTableLabel,
        channel: kdsChannel,
        items: [
          {
            name: kdsDishName,
            qty: Number(kdsDishQty) || 1,
            unitPriceVnd: Number(kdsDishPrice) || 45_000,
            station: kdsDishStation,
            note: kdsDishNote,
          },
        ],
      },
      'Đã đẩy phiếu món mới sang màn hình Bếp / Bar (KDS).'
    );
    if (ok) {
      setShowNewKds(false);
      setKdsDishNote('');
    }
  };

  const handleOpenSplit = (ticket: ErpKdsTicket) => {
    setSplitTarget(ticket);
    const half = Math.floor(ticket.totalVnd / 2);
    setSplitCash(String(half));
    setSplitBank(String(ticket.totalVnd - half));
    setSplitVoucher('0');
  };

  const handleConfirmSplitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splitTarget) return;
    const ok = await callApi(
      `/api/erp/chain/kds/${splitTarget.id}`,
      'PATCH',
      {
        action: 'split_checkout',
        cashVnd: Number(splitCash) || 0,
        bankVnd: Number(splitBank) || 0,
        voucherVnd: Number(splitVoucher) || 0,
      },
      `Đã thanh toán hỗn hợp phiếu ${splitTarget.code}, cộng Két tiền mặt/TK Ngân hàng và trừ kho nguyên liệu FEFO.`
    );
    if (ok) setSplitTarget(null);
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemMeta = skuCatalog.find((s) => s.sku === recSku);
    const ok = await callApi(
      '/api/erp/chain/recipes',
      'POST',
      {
        menuItemName: recMenuName,
        sellingPriceVnd: Number(recPrice) || 55_000,
        station: recStation,
        ingredients: [
          {
            sku: recSku,
            materialName: itemMeta?.productName || recSku,
            qtyPerServing: Number(recQty) || 0.05,
            unit: itemMeta?.unit || 'gói',
          },
        ],
      },
      `Đã lưu công thức định lượng & tính Food Cost cho món "${recMenuName}".`
    );
    if (ok) {
      setShowNewRecipe(false);
      setRecMenuName('');
    }
  };

  const handleCreateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemMeta = skuCatalog.find((s) => s.sku === trSku);
    const ok = await callApi(
      '/api/erp/chain/transfers',
      'POST',
      {
        fromWarehouseId: trFromWh,
        toWarehouseId: trToWh,
        note: trNote,
        lines: [
          {
            sku: trSku,
            productName: itemMeta?.productName || trSku,
            unit: itemMeta?.unit || 'đv',
            requestedQty: Number(trQty) || 10,
            unitCostVnd: itemMeta?.unitCostVnd || 50_000,
          },
        ],
      },
      'Đã tạo phiếu yêu cầu điều chuyển Kho tổng → Chi nhánh.'
    );
    if (ok) {
      setShowNewTransfer(false);
      setTrNote('');
    }
  };

  const handleCreateWastage = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemMeta = skuCatalog.find((s) => s.sku === wstSku);
    const ok = await callApi(
      '/api/erp/chain/wastage',
      'POST',
      {
        warehouseId: wstWh,
        sku: wstSku,
        productName: itemMeta?.productName || wstSku,
        unit: itemMeta?.unit || 'đv',
        unitCostVnd: itemMeta?.unitCostVnd || 45_000,
        qty: Number(wstQty) || 1,
        reason: wstReason,
        note: wstNote,
      },
      'Đã ghi nhận phiếu Hủy hàng / Hao hụt, trừ kho FEFO và hạch toán TK 811.'
    );
    if (ok) {
      setShowNewWastage(false);
      setWstNote('');
    }
  };

  const getWaitMinutes = (iso: string) =>
    Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));

  return (
    <div className="space-y-4">
      {/* Top 4 KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Phiếu Bếp / Bar đang chạy</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activeKdsCount} phiếu
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Đồng bộ KDS & Tách bill két
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Food Cost % trung bình</div>
          <div
            className={`mt-1 text-xl font-bold tabular-nums ${
              avgFoodCostPct > 40
                ? 'text-rose-600 dark:text-rose-400'
                : avgFoodCostPct > 32
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {avgFoodCostPct.toFixed(1)}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {recipeAnalytics.length} món có định lượng BoM
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Điều chuyển nội bộ mở</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {inTransitCount} lệnh
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Kho tổng ↔ Chi nhánh bán lẻ/F&B
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Giá trị Hủy hàng & Hao hụt</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {fmtVnd(totalWastageVnd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {wastageRecords.length} phiếu đã hạch toán TK 811
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-3 text-[11px] font-medium underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<ChainOpsTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'kds', label: 'Màn hình Bếp KDS & Tách Bill', shortLabel: 'Bếp KDS', count: activeKdsCount || undefined },
          { id: 'recipes', label: 'Định lượng BoM & Food Cost %', shortLabel: 'Định lượng', count: recipeAnalytics.length },
          { id: 'transfers', label: 'Điều chuyển Kho tổng ↔ Chi nhánh', shortLabel: 'Điều chuyển', count: inTransitCount || undefined },
          { id: 'wastage', label: 'Hủy hàng & Hao hụt Bếp/Cửa hàng', shortLabel: 'Hủy hàng', count: wastageRecords.length },
        ]}
      />

      {/* TAB 1: KDS & SPLIT BILL */}
      {activeTab === 'kds' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {(['all', 'bar', 'hot_kitchen', 'bakery'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStationFilter(st)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    stationFilter === st
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {st === 'all' ? 'Tất cả trạm' : STATION_LABEL[st]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateModule('pos_restaurant')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Mở Sơ đồ bàn F&B
              </button>
              <button
                type="button"
                onClick={() => setShowNewKds((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo Phiếu Bếp KDS
              </button>
            </div>
          </div>

          {showNewKds && (
            <form
              onSubmit={handleCreateKds}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Bàn / Mã đơn
                </label>
                <input
                  value={kdsTableLabel}
                  onChange={(e) => setKdsTableLabel(e.target.value)}
                  required
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Kênh phục vụ
                </label>
                <select
                  value={kdsChannel}
                  onChange={(e) => setKdsChannel(e.target.value as 'dine_in' | 'takeaway' | 'delivery')}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="dine_in">Tại quán</option>
                  <option value="takeaway">Mang đi</option>
                  <option value="delivery">Giao hàng</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Tên món
                </label>
                <input
                  value={kdsDishName}
                  onChange={(e) => setKdsDishName(e.target.value)}
                  required
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Trạm bếp / SL
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={kdsDishStation}
                    onChange={(e) => setKdsDishStation(e.target.value as 'bar' | 'hot_kitchen' | 'bakery')}
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="bar">Quầy Bar</option>
                    <option value="hot_kitchen">Bếp nóng</option>
                    <option value="bakery">Bánh</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={kdsDishQty}
                    onChange={(e) => setKdsDishQty(e.target.value)}
                    className="h-9 w-14 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Đơn giá (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  value={kdsDishPrice}
                  onChange={(e) => setKdsDishPrice(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 flex-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Đẩy xuống Bếp
                </button>
              </div>
            </form>
          )}

          {/* KDS Live Board */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {kdsTickets
              .filter((t) =>
                stationFilter === 'all' ? true : t.items.some((i) => i.station === stationFilter)
              )
              .map((ticket) => {
                const mins = getWaitMinutes(ticket.createdAt);
                const overdue = ticket.status !== 'served' && mins >= 15;
                return (
                  <div
                    key={ticket.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {ticket.tableLabel}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                              {ticket.code}
                            </span>
                            <span>·</span>
                            <span>
                              {ticket.channel === 'dine_in'
                                ? 'Tại quán'
                                : ticket.channel === 'takeaway'
                                  ? 'Mang đi'
                                  : 'Giao hàng'}
                            </span>
                            <span>·</span>
                            <span
                              className={
                                ticket.status === 'ready'
                                  ? 'font-medium text-emerald-600 dark:text-emerald-400'
                                  : ticket.status === 'served'
                                    ? 'text-slate-400'
                                    : 'font-medium text-amber-600 dark:text-amber-400'
                              }
                            >
                              {ticket.status === 'queued'
                                ? 'Chờ làm'
                                : ticket.status === 'preparing'
                                  ? 'Đang chế biến'
                                  : ticket.status === 'ready'
                                    ? 'Sẵn sàng ra món'
                                    : 'Đã phục vụ'}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums ${
                            overdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {mins} phút
                        </div>
                      </div>

                      <div className="mt-3 space-y-2">
                        {ticket.items.map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            disabled={busy || ticket.status === 'served'}
                            onClick={() =>
                              callApi(
                                `/api/erp/chain/kds/${ticket.id}`,
                                'PATCH',
                                { action: 'toggle_item', itemId: it.id },
                                `Đã cập nhật món "${it.name}".`
                              )
                            }
                            className="flex w-full items-start justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-2 text-left transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-800/80 dark:hover:bg-slate-800/50"
                          >
                            <div className="min-w-0">
                              <div
                                className={`text-xs font-medium ${
                                  it.done
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {it.qty}× {it.name}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {STATION_LABEL[it.station]}
                                {it.note ? ` · ${it.note}` : ''}
                              </div>
                            </div>
                            <span
                              className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                                it.done
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {it.done && <Check className="h-3 w-3" />}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div>
                        <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {fmtVnd(ticket.totalVnd)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ticket.paymentStatus === 'paid'
                            ? `Đã thu (TM ${fmtVnd(ticket.paidSplitCashVnd || 0)} · CK ${fmtVnd(ticket.paidSplitBankVnd || 0)})`
                            : 'Chưa thanh toán'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {ticket.status !== 'served' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/erp/chain/kds/${ticket.id}`,
                                'PATCH',
                                { action: 'advance_status' },
                                `Đã chuyển trạng thái phiếu bếp ${ticket.code}.`
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <ChefHat className="h-3.5 w-3.5" />
                            {ticket.status === 'queued'
                              ? 'Nhận làm'
                              : ticket.status === 'preparing'
                                ? 'Xong món'
                                : 'Đã bưng'}
                          </button>
                        )}
                        {ticket.paymentStatus !== 'paid' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOpenSplit(ticket)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                          >
                            <Split className="h-3.5 w-3.5" />
                            Tách bill / Thu
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Split Payment Modal */}
          {splitTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
              <form
                onSubmit={handleConfirmSplitCheckout}
                className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Thanh toán hỗn hợp / Tách phương thức — {splitTarget.code}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {splitTarget.tableLabel} · Cần thu:{' '}
                    <strong className="tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(splitTarget.totalVnd)}
                    </strong>
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Tiền mặt (vào Két Chi nhánh F&B)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Chuyển khoản VietQR / Thẻ (vào TK Ngân hàng 1121)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={splitBank}
                      onChange={(e) => setSplitBank(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Voucher / Thẻ quà tặng (TK 3387)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={splitVoucher}
                      onChange={(e) => setSplitVoucher(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950">
                  <span className="text-slate-500">Tổng đã nhập:</span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtVnd((Number(splitCash) || 0) + (Number(splitBank) || 0) + (Number(splitVoucher) || 0))}
                  </span>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSplitTarget(null)}
                    className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    Xác nhận thu & Trừ kho định lượng
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: F&B RECIPES & FOOD COST % */}
      {activeTab === 'recipes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Khi POS / KDS thanh toán món, hệ thống tự trừ nguyên liệu kho chi nhánh theo FEFO và tính tỷ lệ Food Cost % thực tế.
            </div>
            {isManager && (
              <button
                type="button"
                onClick={() => setShowNewRecipe((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm / Sửa Định lượng Món
              </button>
            )}
          </div>

          {showNewRecipe && isManager && (
            <form
              onSubmit={handleSaveRecipe}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Tên món trên thực đơn POS
                </label>
                <input
                  value={recMenuName}
                  onChange={(e) => setRecMenuName(e.target.value)}
                  placeholder="VD: Bạc Xỉu Kem Muối"
                  required
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Giá bán (VNĐ)
                </label>
                <input
                  type="number"
                  min={1000}
                  value={recPrice}
                  onChange={(e) => setRecPrice(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Nguyên liệu kho (SKU)
                </label>
                <select
                  value={recSku}
                  onChange={(e) => setRecSku(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {skuCatalog.map((s) => (
                    <option key={s.sku} value={s.sku}>
                      {s.sku} — {s.productName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Định mức / 1 phần
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={recQty}
                  onChange={(e) => setRecQty(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-end gap-2">
                <select
                  value={recStation}
                  onChange={(e) => setRecStation(e.target.value as 'bar' | 'hot_kitchen' | 'bakery')}
                  className="h-9 w-24 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="bar">Bar</option>
                  <option value="hot_kitchen">Bếp</option>
                  <option value="bakery">Bánh</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 flex-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Lưu BoM
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Món ăn / Thức uống</th>
                  <th className="px-4 py-2.5">Định lượng Nguyên liệu (BoM)</th>
                  <th className="px-4 py-2.5 text-right">Giá bán</th>
                  <th className="px-4 py-2.5 text-right">Giá vốn NL</th>
                  <th className="px-4 py-2.5 text-right">Food Cost %</th>
                  <th className="px-4 py-2.5 text-right">Lãi gộp / món</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recipeAnalytics.map((r) => (
                  <tr key={r.menuItemName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      <div>{r.menuItemName}</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {STATION_LABEL[r.station || 'bar']}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {r.ingredients.map((ing, i) => (
                        <div key={`${ing.sku}_${i}`} className="tabular-nums">
                          {ing.materialName} ({ing.sku}):{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {ing.qtyPerServing} {ing.unit}
                          </strong>
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(r.sellingPriceVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {fmtVnd(r.ingredientCostVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      <span
                        className={
                          r.foodCostPct > 42
                            ? 'text-rose-600 dark:text-rose-400'
                            : r.foodCostPct > 33
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {r.foodCostPct.toFixed(1)}%
                        {r.foodCostPct > 42 && ' (Cảnh báo cao)'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(r.grossMarginVnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INTER-BRANCH TRANSFERS */}
      {activeTab === 'transfers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Luồng chuẩn chuỗi: Cửa hàng yêu cầu → Kho tổng duyệt & Xuất (Đang vận chuyển) → Cửa hàng xác nhận thực nhận (tự phát hiện thiếu hụt dọc đường hạch toán TK 1381).
            </div>
            <button
              type="button"
              onClick={() => setShowNewTransfer((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo Yêu cầu Điều chuyển
            </button>
          </div>

          {showNewTransfer && (
            <form
              onSubmit={handleCreateTransfer}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Kho xuất (Kho tổng)
                </label>
                <select
                  value={trFromWh}
                  onChange={(e) => setTrFromWh(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Chi nhánh nhận
                </label>
                <select
                  value={trToWh}
                  onChange={(e) => setTrToWh(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Mặt hàng / Nguyên liệu
                </label>
                <select
                  value={trSku}
                  onChange={(e) => setTrSku(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {skuCatalog.map((s) => (
                    <option key={s.sku} value={s.sku}>
                      {s.sku} — {s.productName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Số lượng & Ghi chú
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={trQty}
                    onChange={(e) => setTrQty(e.target.value)}
                    className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={trNote}
                    onChange={(e) => setTrNote(e.target.value)}
                    placeholder="Ghi chú..."
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 w-full rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Gửi yêu cầu cấp hàng
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {branchTransfers.map((tr) => (
              <div
                key={tr.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="font-mono">{tr.code}</span>
                      <span>{tr.fromWarehouseName}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      <span>{tr.toWarehouseName}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Ngày {tr.date} · Người yêu cầu: {tr.requestedBy} · Trạng thái:{' '}
                      <strong
                        className={
                          tr.status === 'received'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tr.status === 'in_transit'
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {tr.status === 'requested'
                          ? 'Chờ Kho tổng xuất'
                          : tr.status === 'in_transit'
                            ? 'Đang vận chuyển (Transit)'
                            : 'Đã nhận đủ / Đối soát xong'}
                      </strong>
                      {tr.transitLossQty ? (
                        <span className="ml-2 font-semibold text-rose-600 dark:text-rose-400">
                          · Thiếu hụt vận chuyển: {tr.transitLossQty} đv ({fmtVnd(tr.transitLossVnd || 0)})
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {tr.status === 'requested' && isManager && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/erp/chain/transfers/${tr.id}/dispatch`,
                            'POST',
                            {},
                            `Kho tổng đã xuất hàng phiếu ${tr.code} sang trạng thái Đang vận chuyển.`
                          )
                        }
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        Duyệt & Xuất Kho tổng
                      </button>
                    )}
                    {tr.status === 'in_transit' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          const map: Record<string, number> = {};
                          for (const l of tr.lines) {
                            const key = `${tr.id}_${l.id}`;
                            map[l.id] =
                              receiveInputs[key] !== undefined
                                ? Number(receiveInputs[key])
                                : l.dispatchedQty;
                          }
                          callApi(
                            `/api/erp/chain/transfers/${tr.id}/receive`,
                            'POST',
                            { receivedByLineId: map },
                            `Đã xác nhận thực nhận hàng điều chuyển ${tr.code} vào kho chi nhánh.`
                          );
                        }}
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        Xác nhận Thực nhận
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  {tr.lines.map((l) => {
                    const inputKey = `${tr.id}_${l.id}`;
                    return (
                      <div
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <div>
                          <span className="font-mono text-[11px] text-slate-500">{l.sku}</span> ·{' '}
                          <span className="font-medium text-slate-900 dark:text-slate-100">{l.productName}</span>
                        </div>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span>Yêu cầu: {l.requestedQty} {l.unit}</span>
                          {tr.status !== 'requested' && <span>Đã xuất: {l.dispatchedQty}</span>}
                          {tr.status === 'in_transit' ? (
                            <label className="inline-flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-500">Thực nhận:</span>
                              <input
                                type="number"
                                min={0}
                                max={l.dispatchedQty}
                                value={receiveInputs[inputKey] ?? String(l.dispatchedQty)}
                                onChange={(e) =>
                                  setReceiveInputs((prev) => ({ ...prev, [inputKey]: e.target.value }))
                                }
                                className="h-7 w-16 rounded border border-slate-300 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                              />
                            </label>
                          ) : tr.status === 'received' ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              Thực nhận: {l.receivedQty} {l.unit}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: WASTAGE & SCRAP */}
      {activeTab === 'wastage' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Ghi nhận nguyên liệu hết hạn, rơi vỡ, hủy cuối ngày để trừ kho chi nhánh FEFO và tự định khoản Nợ 811 / Có 156 vào P&L chi nhánh.
            </div>
            <button
              type="button"
              onClick={() => setShowNewWastage((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Lập Phiếu Hủy / Hao hụt
            </button>
          </div>

          {showNewWastage && (
            <form
              onSubmit={handleCreateWastage}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Chi nhánh phát sinh
                </label>
                <select
                  value={wstWh}
                  onChange={(e) => setWstWh(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Sản phẩm / Nguyên liệu
                </label>
                <select
                  value={wstSku}
                  onChange={(e) => setWstSku(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {skuCatalog.map((s) => (
                    <option key={s.sku} value={s.sku}>
                      {s.sku} — {s.productName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Lý do hủy / hao hụt
                </label>
                <select
                  value={wstReason}
                  onChange={(e) => setWstReason(e.target.value as ErpWastageRecord['reason'])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(Object.keys(WASTAGE_REASON_LABEL) as ErpWastageRecord['reason'][]).map((r) => (
                    <option key={r} value={r}>{WASTAGE_REASON_LABEL[r]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  SL & Ghi chú
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min={0.1}
                    value={wstQty}
                    onChange={(e) => setWstQty(e.target.value)}
                    className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={wstNote}
                    onChange={(e) => setWstNote(e.target.value)}
                    placeholder="Chi tiết biên bản..."
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 w-full rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Xác nhận Hủy & Ghi sổ
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Mã phiếu / Ngày</th>
                  <th className="px-4 py-2.5">Chi nhánh</th>
                  <th className="px-4 py-2.5">Sản phẩm / Lô</th>
                  <th className="px-4 py-2.5">Lý do</th>
                  <th className="px-4 py-2.5 text-right">SL Hủy</th>
                  <th className="px-4 py-2.5 text-right">Giá trị thiệt hại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {wastageRecords.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{w.code}</div>
                      <div className="text-[11px] text-slate-500">
                        {w.date} · {w.journalCode || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{w.warehouseName}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{w.productName}</div>
                      <div className="text-[11px] text-slate-500">
                        {w.sku} · {w.lotNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      <div>{WASTAGE_REASON_LABEL[w.reason]}</div>
                      {w.note && <div className="text-[11px] text-slate-400">{w.note}</div>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                      {w.qty} {w.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                      -{fmtVnd(w.totalLossVnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
