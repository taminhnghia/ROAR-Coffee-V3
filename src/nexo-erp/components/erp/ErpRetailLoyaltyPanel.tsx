import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Barcode,
  CloudOff,
  Gift,
  Minus,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  ShoppingBag,
  Tag,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  ErpPromoRule,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { printRetailReceiptDocument } from '../../utils/erpPrintDocuments';
import {
  enqueueOfflinePosReceipt,
  readOfflinePosQueue,
  readOfflineSimMode,
  subscribeOfflinePosQueue,
} from '../../utils/offlinePosQueue';
import { CompactTabBar } from '../ui/CompactTabBar';
import { ROAR_COFFEE_CATEGORIES } from '../../data/roarCoffeeCategories';
import { resolveErpProductImage } from '../../utils/erpProductImage';

interface ErpRetailLoyaltyPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  currentUserName?: string;
}

type RetailTab = 'pos_barcode' | 'loyalty_vouchers' | 'promos';

interface CartLine {
  sku: string;
  productName: string;
  unit: string;
  unitPriceVnd: number;
  unitCostVnd: number;
  qty: number;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const TIER_LABEL: Record<'silver' | 'gold' | 'diamond', string> = {
  silver: 'Hạng Bạc',
  gold: 'Hạng Vàng',
  diamond: 'Hạng Kim Cương',
};

export const ErpRetailLoyaltyPanel: React.FC<ErpRetailLoyaltyPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager,
}) => {
  const [activeTab, setActiveTab] = useState<RetailTab>('pos_barcode');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Barcode POS Cart State
  const [branchId, setBranchId] = useState('wh_store_q1');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [posGroupFilter, setPosGroupFilter] = useState<string>('all');
  const [posChannelFilter, setPosChannelFilter] = useState<'auto' | 'pos_retail' | 'linked3' | 'all'>('auto');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [pointsToRedeem, setPointsToRedeem] = useState('0');
  const [selectedPromoId, setSelectedPromoId] = useState('');
  const [voucherCodeInput, setVoucherCodeInput] = useState('');
  const [cashTenderVnd, setCashTenderVnd] = useState('');
  const [bankTenderVnd, setBankTenderVnd] = useState('0');

  // New Member Form
  const [showNewMember, setShowNewMember] = useState(false);
  const [memName, setMemName] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memInitPts, setMemInitPts] = useState('50');

  // New Voucher Form
  const [showNewVoucher, setShowNewVoucher] = useState(false);
  const [vchCode, setVchCode] = useState('');
  const [vchTitle, setVchTitle] = useState('');
  const [vchType, setVchType] = useState<'gift_card' | 'promo_voucher'>('gift_card');
  const [vchValue, setVchValue] = useState('200000');
  const [vchMinOrder, setVchMinOrder] = useState('0');
  const [vchIssuedTo, setVchIssuedTo] = useState('');

  // New Promo Form
  const [showNewPromo, setShowNewPromo] = useState(false);
  const [prmName, setPrmName] = useState('');
  const [prmBranchId, setPrmBranchId] = useState('all');
  const [prmType, setPrmType] = useState<ErpPromoRule['ruleType']>('happy_hour_pct');
  const [prmPct, setPrmPct] = useState('15');
  const [prmFixed, setPrmFixed] = useState('0');
  const [prmMinOrder, setPrmMinOrder] = useState('150000');
  const [prmWindow, setPrmWindow] = useState('14:00-17:00');

  const warehouses = state.warehouses || [];
  const stockLots = state.stockLots || [];
  const members = state.loyaltyMembers || [];
  const vouchers = state.giftVouchers || [];
  const promos = state.promoRules || [];
  const receipts = state.retailReceipts || [];

  // Sellable catalog built from Master productCatalog + live WMS stockLots (supports GS1-13 barcode scan)
  const retailCatalog = useMemo(() => {
    const stockBySku = new Map<string, { branchQty: number; totalQty: number; unitCostVnd: number; unit: string; productName: string }>();
    for (const lot of stockLots) {
      const key = lot.sku.toUpperCase();
      const prev = stockBySku.get(key) || {
        branchQty: 0,
        totalQty: 0,
        unitCostVnd: lot.unitCostVnd,
        unit: lot.unit,
        productName: lot.productName,
      };
      if (lot.warehouseId === branchId) prev.branchQty += lot.qtyOnHand;
      prev.totalQty += lot.qtyOnHand;
      stockBySku.set(key, prev);
    }

    const map = new Map<
      string,
      {
        sku: string;
        barcode: string;
        productName: string;
        unit: string;
        unitCostVnd: number;
        unitPriceVnd: number;
        qtyOnHand: number;
        totalQty: number;
        catalogGroup?: string;
        catalogGroupKey?: string;
        imageUrl?: string;
        isPosRetail: boolean;
        isLinked3: boolean;
        posRetailCategory?: string;
        posRetailShelfTag?: string;
      }
    >();

    for (const prod of state.productCatalog || []) {
      if (!prod.active) continue;
      const key = prod.sku.toUpperCase();
      const stk = stockBySku.get(key);
      const channels =
        Array.isArray(prod.salesChannels) && prod.salesChannels.length > 0
          ? prod.salesChannels
          : ['erp_fmcg'];
      const isPosRetail = channels.includes('pos_retail');
      const isLinked3 =
        channels.includes('erp_fmcg') &&
        channels.includes('pos_fnb') &&
        channels.includes('pos_retail');
      map.set(key, {
        sku: prod.sku,
        barcode: prod.barcode || '',
        productName: prod.name,
        unit: prod.unit,
        unitCostVnd: prod.standardCostVnd,
        unitPriceVnd:
          prod.posRetailPriceVnd && prod.posRetailPriceVnd > 0
            ? prod.posRetailPriceVnd
            : prod.baseListPriceVnd,
        qtyOnHand: stk?.branchQty || 0,
        totalQty: stk?.totalQty || 0,
        catalogGroup: prod.catalogGroup,
        catalogGroupKey: prod.catalogGroupKey,
        imageUrl: prod.imageUrl,
        isPosRetail,
        isLinked3,
        posRetailCategory: prod.posRetailCategory,
        posRetailShelfTag: prod.posRetailShelfTag,
      });
    }

    for (const [key, stk] of stockBySku.entries()) {
      if (map.has(key)) continue;
      const retailPrice = Math.max(25_000, Math.round((stk.unitCostVnd * 1.65) / 1000) * 1000);
      map.set(key, {
        sku: key,
        barcode: '',
        productName: stk.productName,
        unit: stk.unit,
        unitCostVnd: stk.unitCostVnd,
        unitPriceVnd: retailPrice,
        qtyOnHand: stk.branchQty,
        totalQty: stk.totalQty,
        isPosRetail: false,
        isLinked3: false,
      });
    }

    return Array.from(map.values());
  }, [state.productCatalog, stockLots, branchId]);

  const posRetailCount = useMemo(
    () => retailCatalog.filter((p) => p.isPosRetail).length,
    [retailCatalog]
  );
  const linked3Count = useMemo(
    () => retailCatalog.filter((p) => p.isLinked3).length,
    [retailCatalog]
  );
  const effectiveChannelFilter =
    posChannelFilter === 'auto'
      ? posRetailCount > 0
        ? 'pos_retail'
        : 'all'
      : posChannelFilter;

  const filteredRetailCatalog = useMemo(() => {
    const q = barcodeInput.trim().toLowerCase();
    return retailCatalog.filter((p) => {
      if (effectiveChannelFilter === 'pos_retail' && !p.isPosRetail) return false;
      if (effectiveChannelFilter === 'linked3' && !p.isLinked3) return false;
      if (posGroupFilter !== 'all' && p.catalogGroupKey !== posGroupFilter) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.productName.toLowerCase().includes(q) ||
        (p.posRetailCategory || '').toLowerCase().includes(q) ||
        (p.posRetailShelfTag || '').toLowerCase().includes(q)
      );
    });
  }, [retailCatalog, effectiveChannelFilter, posGroupFilter, barcodeInput]);

  const addSkuToCart = (queryRaw: string) => {
    const q = queryRaw.trim().toLowerCase();
    const prod =
      retailCatalog.find((p) => p.barcode && p.barcode.toLowerCase() === q) ||
      retailCatalog.find((p) => p.sku.toLowerCase() === q) ||
      retailCatalog.find((p) => p.productName.toLowerCase().includes(q));
    if (!prod) {
      setFeedback({ kind: 'err', text: `Không tìm thấy sản phẩm khớp mã vạch / SKU "${queryRaw}".` });
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.sku === prod.sku);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          sku: prod.sku,
          productName: prod.productName,
          unit: prod.unit,
          unitPriceVnd: prod.unitPriceVnd,
          unitCostVnd: prod.unitCostVnd,
          qty: 1,
        },
      ];
    });
    setBarcodeInput('');
    setFeedback(null);
  };

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId),
    [members, selectedMemberId]
  );

  const cartSummary = useMemo(() => {
    const subtotal = cart.reduce((s, c) => s + c.qty * c.unitPriceVnd, 0);
    let promoDisc = 0;
    const promo = promos.find((p) => p.id === selectedPromoId && p.active);
    if (promo && subtotal >= promo.minOrderVnd) {
      promoDisc =
        promo.discountPct > 0
          ? Math.round((subtotal * promo.discountPct) / 100)
          : promo.fixedDiscountVnd;
    }
    const ptsRequested = Math.max(0, Math.min(Number(pointsToRedeem) || 0, selectedMember?.pointsBalance || 0));
    const ptsDisc = Math.min(Math.max(0, subtotal - promoDisc), ptsRequested * 1_000);
    const totalAfterDisc = Math.max(0, subtotal - promoDisc - ptsDisc);
    const vch = vouchers.find(
      (v) =>
        v.code.toUpperCase() === voucherCodeInput.trim().toUpperCase() &&
        v.status === 'active' &&
        v.remainingValueVnd > 0 &&
        subtotal >= v.minOrderVnd
    );
    const vchApplied = vch ? Math.min(totalAfterDisc, vch.remainingValueVnd) : 0;
    const netDue = Math.max(0, totalAfterDisc - vchApplied);
    return {
      subtotal,
      promoDisc,
      ptsDisc,
      vchApplied,
      netDue,
      pointsEarned: selectedMember ? Math.floor(totalAfterDisc / 10_000) : 0,
    };
  }, [cart, promos, selectedPromoId, pointsToRedeem, selectedMember, vouchers, voucherCodeInput]);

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

  const [offlineCount, setOfflineCount] = useState<number>(() => readOfflinePosQueue().length);
  const [offlineModeActive, setOfflineModeActive] = useState<boolean>(
    () => (typeof navigator !== 'undefined' && !navigator.onLine) || readOfflineSimMode()
  );

  useEffect(() => {
    const sync = () => {
      setOfflineCount(readOfflinePosQueue().length);
      setOfflineModeActive((typeof navigator !== 'undefined' && !navigator.onLine) || readOfflineSimMode());
    };
    return subscribeOfflinePosQueue(sync);
  }, []);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    const bankAmt = Number(bankTenderVnd) || 0;
    const cashAmt =
      cashTenderVnd.trim() === ''
        ? Math.max(0, cartSummary.netDue - bankAmt)
        : Number(cashTenderVnd) || 0;

    const queueReceiptLocally = (reasonText: string) => {
      const whName = warehouses.find((w) => w.id === branchId)?.name || branchId;
      const queued = enqueueOfflinePosReceipt({
        warehouseId: branchId,
        warehouseName: whName,
        customerName: selectedMember?.fullName || 'Khách lẻ tại quầy',
        memberId: selectedMemberId || undefined,
        promoId: selectedPromoId || undefined,
        pointsToRedeem: Number(pointsToRedeem) || 0,
        voucherCode: voucherCodeInput.trim() || undefined,
        cashVnd: cashAmt,
        bankVnd: bankAmt,
        totalEstimateVnd: cartSummary.netDue,
        lines: cart.map((c) => ({
          sku: c.sku,
          productName: c.productName,
          unit: c.unit,
          qty: c.qty,
          unitPriceVnd: c.unitPriceVnd,
        })),
      });
      setCart([]);
      setPointsToRedeem('0');
      setVoucherCodeInput('');
      setCashTenderVnd('');
      setBankTenderVnd('0');
      setFeedback({
        kind: 'ok',
        text: `${reasonText} Đã lưu hóa đơn tạm ${queued.tempCode} vào Hàng đợi POS Ngoại tuyến — tự đồng bộ khi có mạng.`,
      });
    };

    if ((typeof navigator !== 'undefined' && !navigator.onLine) || readOfflineSimMode()) {
      queueReceiptLocally('Đang ở chế độ POS Ngoại tuyến.');
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/retail/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          warehouseId: branchId,
          lines: cart,
          memberId: selectedMemberId || undefined,
          pointsRedeemed: Number(pointsToRedeem) || 0,
          promoId: selectedPromoId || undefined,
          voucherCode: voucherCodeInput.trim() || undefined,
          paidCashVnd: cashAmt,
          paidBankVnd: bankAmt,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể thực hiện thanh toán.' });
        return;
      }
      onStateChange(data.state);
      setFeedback({
        kind: 'ok',
        text: 'Thanh toán POS Bán lẻ thành công — Đã trừ kho FEFO, cộng Két tiền mặt/TK Ngân hàng, tích điểm & ghi Sổ cái.',
      });
      setCart([]);
      setPointsToRedeem('0');
      setVoucherCodeInput('');
      setCashTenderVnd('');
      setBankTenderVnd('0');
    } catch {
      queueReceiptLocally('Mất kết nối tạm thời tới máy chủ.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/retail/loyalty/members',
      'POST',
      { fullName: memName, phone: memPhone, pointsBalance: Number(memInitPts) || 0 },
      `Đã đăng ký thành viên Loyalty "${memName}".`
    );
    if (ok) {
      setShowNewMember(false);
      setMemName('');
      setMemPhone('');
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/retail/vouchers',
      'POST',
      {
        code: vchCode,
        title: vchTitle,
        type: vchType,
        faceValueVnd: Number(vchValue) || 100_000,
        minOrderVnd: Number(vchMinOrder) || 0,
        issuedTo: vchIssuedTo,
      },
      `Đã phát hành ${vchType === 'gift_card' ? 'Thẻ Quà Tặng trả trước (TK 3387)' : 'Mã Voucher'} ${vchCode.toUpperCase()}.`
    );
    if (ok) {
      setShowNewVoucher(false);
      setVchCode('');
      setVchTitle('');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/retail/promos',
      'POST',
      {
        name: prmName,
        branchId: prmBranchId,
        ruleType: prmType,
        discountPct: Number(prmPct) || 0,
        fixedDiscountVnd: Number(prmFixed) || 0,
        minOrderVnd: Number(prmMinOrder) || 0,
        timeWindow: prmWindow,
      },
      `Đã kích hoạt chương trình khuyến mãi "${prmName}".`
    );
    if (ok) {
      setShowNewPromo(false);
      setPrmName('');
    }
  };

  const retailSalesTotal = useMemo(
    () => receipts.filter((r) => r.status === 'completed').reduce((s, r) => s + r.totalVnd, 0),
    [receipts]
  );
  const activeGiftLiability = useMemo(
    () => vouchers.filter((v) => v.type === 'gift_card' && v.status === 'active').reduce((s, v) => s + v.remainingValueVnd, 0),
    [vouchers]
  );

  return (
    <div className="space-y-4">
      {/* Top 4 KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Doanh thu POS Bán lẻ</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtVnd(retailSalesTotal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {receipts.filter((r) => r.status === 'completed').length} hóa đơn hoàn tất
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Thành viên Loyalty</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {members.length} khách
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Tổng điểm lưu hành: {members.reduce((s, m) => s + m.pointsBalance, 0).toLocaleString('vi-VN')} điểm
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Số dư Thẻ quà tặng (TK 3387)</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtVnd(activeGiftLiability)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {vouchers.filter((v) => v.status === 'active').length} mã đang hiệu lực
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Khuyến mãi & Bảng giá</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {promos.filter((p) => p.active).length} / {promos.length} bật
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Áp dụng tự động theo chi nhánh/giờ
          </div>
        </div>
      </div>

      {(offlineModeActive || offlineCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <CloudOff className="h-4 w-4 shrink-0" />
            <span>
              {offlineModeActive
                ? 'Chế độ POS Ngoại tuyến đang bật — Hóa đơn sẽ lưu vào hàng đợi cục bộ.'
                : `Đang có ${offlineCount} hóa đơn POS lưu ngoại tuyến chờ đồng bộ lên máy chủ.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule('power_governance')}
            className="rounded-lg bg-amber-700 px-3 py-1 text-[11px] font-medium text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap"
          >
            Đồng bộ hàng đợi ({offlineCount})
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<RetailTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'pos_barcode', label: 'POS Bán lẻ Mã vạch & Đổi/Trả', shortLabel: 'POS Mã vạch', count: cart.length || undefined },
          { id: 'loyalty_vouchers', label: 'Khách thân thiết & Thẻ Quà Tặng', shortLabel: 'Loyalty & Thẻ', count: members.length },
          { id: 'promos', label: 'Bảng giá Chi nhánh & Khuyến mãi', shortLabel: 'Khuyến mãi', count: promos.filter((p) => p.active).length },
        ]}
      />

      {/* TAB 1: BARCODE RETAIL POS & RETURNS */}
      {activeTab === 'pos_barcode' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Barcode Scanner + Quick Catalog */}
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (barcodeInput.trim()) addSkuToCart(barcodeInput);
                  }}
                  className="relative flex flex-1 gap-1.5"
                >
                  <Barcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="Quét mã GS1-13 (893531280...), SKU hoặc tên ROAR Coffee..."
                    className="h-10 flex-1 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    Quét / Thêm
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800">
                    {[
                      { id: 'pos_retail', label: `Kênh POS Bán lẻ (${posRetailCount})` },
                      { id: 'linked3', label: `Liên kết 3 nơi (${linked3Count})` },
                      { id: 'all', label: `Tất cả SKU (${retailCatalog.length})` },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setPosChannelFilter(opt.id as 'pos_retail' | 'linked3' | 'all')
                        }
                        className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                          effectiveChannelFilter === opt.id
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <select
                    value={posGroupFilter}
                    onChange={(e) => setPosGroupFilter(e.target.value)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="all">Mọi nhóm ROAR</option>
                    {ROAR_COFFEE_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        ROAR · {c.labelVi}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {Math.min(24, filteredRetailCatalog.length)} / {filteredRetailCatalog.length} SP
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateModule('system_setup')}
                    className="rounded-md border border-emerald-600 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 whitespace-nowrap cursor-pointer"
                  >
                    Setup SP & 3 Kênh
                  </button>
                </div>
              </div>

              {filteredRetailCatalog.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 space-y-2">
                  <div>
                    Chưa có sản phẩm nào khớp bộ lọc kênh <strong>POS Chuỗi Bán lẻ</strong>.
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateModule('system_setup')}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    Mở Master Setup → Sản phẩm để bật kênh POS Bán lẻ / 3 nơi
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredRetailCatalog.slice(0, 24).map((prod) => (
                    <button
                      key={prod.sku}
                      type="button"
                      onClick={() => addSkuToCart(prod.sku)}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition-colors hover:border-slate-400 hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={resolveErpProductImage(prod)}
                          alt={prod.productName}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover dark:border-slate-700 dark:bg-slate-800"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {prod.productName}
                            </span>
                            {prod.isLinked3 && (
                              <span className="shrink-0 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                · 3 Kênh
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500">
                            <span className="font-mono">{prod.sku}</span>
                            {prod.posRetailShelfTag ? ` · ${prod.posRetailShelfTag}` : ''}
                            {prod.barcode ? ` · ${prod.barcode}` : ''} · Kho: {prod.totalQty} {prod.unit}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {fmtVnd(prod.unitPriceVnd)}
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">+ Thêm giỏ</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Checkout Cart with Loyalty + Promo + Voucher + Split Payment */}
            <form
              onSubmit={handleCheckout}
              className="flex flex-col justify-between space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <ShoppingBag className="h-4 w-4" />
                    Giỏ thanh toán tại quầy ({cart.reduce((s, c) => s + c.qty, 0)})
                  </div>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                    >
                      Xóa giỏ
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Quét mã vạch hoặc chạm vào sản phẩm bên trái để thêm vào hóa đơn bán lẻ.
                  </div>
                ) : (
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                    {cart.map((c) => (
                      <div
                        key={c.sku}
                        className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs dark:border-slate-800"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-slate-900 dark:text-slate-100">{c.productName}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">{fmtVnd(c.unitPriceVnd)} / {c.unit}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) =>
                                prev
                                  .map((item) =>
                                    item.sku === c.sku ? { ...item, qty: item.qty - 1 } : item
                                  )
                                  .filter((item) => item.qty > 0)
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 cursor-pointer dark:border-slate-700"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center font-semibold tabular-nums">{c.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((item) =>
                                  item.sku === c.sku ? { ...item, qty: item.qty + 1 } : item
                                )
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 cursor-pointer dark:border-slate-700"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="w-24 text-right font-semibold tabular-nums">
                          {fmtVnd(c.qty * c.unitPriceVnd)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Member + Promo + Voucher */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Thành viên Loyalty
                    </label>
                    <select
                      value={selectedMemberId}
                      onChange={(e) => {
                        setSelectedMemberId(e.target.value);
                        setPointsToRedeem('0');
                      }}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">Khách lẻ vãng lai</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.pointsBalance} đ)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Khuyến mãi / Bảng giá
                    </label>
                    <select
                      value={selectedPromoId}
                      onChange={(e) => setSelectedPromoId(e.target.value)}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">Không áp dụng KM</option>
                      {promos
                        .filter((p) => p.active)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {p.discountPct > 0 ? `Giảm ${p.discountPct}%` : `Giảm ${fmtVnd(p.fixedDiscountVnd)}`}
                          </option>
                        ))}
                    </select>
                  </div>
                  {selectedMember && (
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Đổi điểm (Có {selectedMember.pointsBalance} điểm · 1đ = 1.000đ)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={selectedMember.pointsBalance}
                        value={pointsToRedeem}
                        onChange={(e) => setPointsToRedeem(e.target.value)}
                        className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  )}
                  <div className={selectedMember ? '' : 'sm:col-span-2'}>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Mã Voucher / Thẻ quà tặng
                    </label>
                    <input
                      value={voucherCodeInput}
                      onChange={(e) => setVoucherCodeInput(e.target.value)}
                      placeholder="VD: NEXO-VIP-200 hoặc WELCOME50K"
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs uppercase dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                {/* Split Cash + VietQR Payment */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Tiền mặt (Két cửa hàng)
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder={String(Math.max(0, cartSummary.netDue - (Number(bankTenderVnd) || 0)))}
                      value={cashTenderVnd}
                      onChange={(e) => setCashTenderVnd(e.target.value)}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Chuyển khoản VietQR
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={bankTenderVnd}
                      onChange={(e) => setBankTenderVnd(e.target.value)}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Tạm tính</span>
                    <span className="tabular-nums">{fmtVnd(cartSummary.subtotal)}</span>
                  </div>
                  {(cartSummary.promoDisc > 0 || cartSummary.ptsDisc > 0) && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Giảm giá KM & Đổi điểm</span>
                      <span className="tabular-nums">-{fmtVnd(cartSummary.promoDisc + cartSummary.ptsDisc)}</span>
                    </div>
                  )}
                  {cartSummary.vchApplied > 0 && (
                    <div className="flex justify-between text-sky-600 dark:text-sky-400">
                      <span>Khấu trừ Voucher / Gift Card</span>
                      <span className="tabular-nums">-{fmtVnd(cartSummary.vchApplied)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <span>Khách cần thanh toán</span>
                    <span className="tabular-nums">{fmtVnd(cartSummary.netDue)}</span>
                  </div>
                  {cartSummary.pointsEarned > 0 && (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      Tích lũy thêm: +{cartSummary.pointsEarned} điểm cho {selectedMember?.fullName}
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy || cart.length === 0}
                  className="h-10 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  {busy ? 'Đang ghi sổ...' : 'Thu tiền, Trừ kho FEFO & Xuất Hóa đơn'}
                </button>
              </div>
            </form>
          </div>

          {/* Receipt History & 1-Click Return/Refund */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
              Lịch sử Hóa đơn POS Bán lẻ & Xử lý Đổi/Trả hàng
            </div>
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Số HĐ / Ngày</th>
                  <th className="px-4 py-2.5">Chi nhánh · Khách hàng</th>
                  <th className="px-4 py-2.5">Thanh toán hỗn hợp</th>
                  <th className="px-4 py-2.5 text-right">Tổng tiền</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{r.code}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.date} · {r.status === 'returned' ? 'Đã hoàn trả' : 'Hoàn tất'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.warehouseName}
                        {r.promoCode ? ` · KM ${r.promoCode}` : ''}
                        {r.pointsEarned > 0 ? ` · +${r.pointsEarned} điểm` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
                      TM: {fmtVnd(r.paidCashVnd)} · CK: {fmtVnd(r.paidBankVnd)}
                      {r.paidVoucherVnd > 0 ? ` · Voucher: ${fmtVnd(r.paidVoucherVnd)}` : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(r.totalVnd)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => printRetailReceiptDocument(r)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200"
                        >
                          <Printer className="h-3 w-3" />
                          In HĐ
                        </button>
                        {r.status === 'completed' && isManager && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/erp/retail/receipts/${r.id}/return`,
                                'POST',
                                { reason: 'Khách đổi/trả hàng tại quầy' },
                                `Đã hoàn trả hóa đơn ${r.code}, nhập lại kho và chi hoàn tiền mặt từ két chi nhánh.`
                              )
                            }
                            className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 px-2 text-[11px] font-medium text-rose-700 hover:bg-rose-50 cursor-pointer dark:border-rose-900 dark:text-rose-400"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Trả hàng
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LOYALTY MEMBERS & GIFT VOUCHERS */}
      {activeTab === 'loyalty_vouchers' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Loyalty Members */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Award className="h-4 w-4 text-amber-600" />
                Thành viên Khách hàng thân thiết
              </div>
              <button
                type="button"
                onClick={() => setShowNewMember((v) => !v)}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Đăng ký mới
              </button>
            </div>

            {showNewMember && (
              <form onSubmit={handleCreateMember} className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-3 dark:bg-slate-950">
                <input
                  value={memName}
                  onChange={(e) => setMemName(e.target.value)}
                  placeholder="Họ tên khách hàng"
                  required
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  value={memPhone}
                  onChange={(e) => setMemPhone(e.target.value)}
                  placeholder="Số điện thoại"
                  required
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={memInitPts}
                    onChange={(e) => setMemInitPts(e.target.value)}
                    placeholder="Điểm tặng"
                    className="h-8.5 w-20 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-8.5 flex-1 rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    Lưu
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{m.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      <span className="font-mono">{m.code}</span> · {m.phone} ·{' '}
                      <span className="font-medium text-amber-600 dark:text-amber-400">{TIER_LABEL[m.tier]}</span>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">
                      {m.pointsBalance.toLocaleString('vi-VN')} điểm
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Chi tiêu: {fmtVnd(m.lifetimeSpendVnd)} ({m.visitCount} lượt)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Gift Cards & Promo Vouchers */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Gift className="h-4 w-4 text-rose-600" />
                Thẻ Quà Tặng (TK 3387) & Mã Voucher
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={() => setShowNewVoucher((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Phát hành mới
                </button>
              )}
            </div>

            {showNewVoucher && isManager && (
              <form onSubmit={handleCreateVoucher} className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 dark:bg-slate-950">
                <input
                  value={vchCode}
                  onChange={(e) => setVchCode(e.target.value)}
                  placeholder="Mã thẻ (VD: GIFT-500K)"
                  required
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs uppercase dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  value={vchTitle}
                  onChange={(e) => setVchTitle(e.target.value)}
                  placeholder="Tên hiển thị thẻ/voucher"
                  required
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={vchType}
                  onChange={(e) => setVchType(e.target.value as 'gift_card' | 'promo_voucher')}
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="gift_card">Thẻ quà tặng trả trước (Ghi TK 3387)</option>
                  <option value="promo_voucher">Mã Voucher khuyến mãi</option>
                </select>
                <input
                  type="number"
                  min={10000}
                  value={vchValue}
                  onChange={(e) => setVchValue(e.target.value)}
                  placeholder="Mệnh giá (VNĐ)"
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  value={vchIssuedTo}
                  onChange={(e) => setVchIssuedTo(e.target.value)}
                  placeholder="Khách mua / nhận (tùy chọn)"
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-8.5 rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Phát hành & Ghi sổ
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {vouchers.map((v) => (
                <div key={v.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {v.code} · <span className="font-sans font-medium">{v.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {v.type === 'gift_card' ? 'Thẻ trả trước 3387' : 'Voucher KM'} · HSD {v.expiryDate}
                      {v.issuedTo ? ` · ${v.issuedTo}` : ''}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      Còn {fmtVnd(v.remainingValueVnd)}
                    </div>
                    <div className={`text-[11px] ${v.status === 'active' ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {v.status === 'active' ? 'Đang hiệu lực' : 'Đã sử dụng'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BRANCH PRICELISTS & PROMOTIONS */}
      {activeTab === 'promos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Thiết lập Happy Hour theo khung giờ, giảm giá theo hóa đơn, Combo theo từng chi nhánh và tự động áp dụng ngay tại POS.
            </div>
            {isManager && (
              <button
                type="button"
                onClick={() => setShowNewPromo((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Percent className="h-3.5 w-3.5" />
                Tạo Quy tắc Khuyến mãi
              </button>
            )}
          </div>

          {showNewPromo && isManager && (
            <form
              onSubmit={handleCreatePromo}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Tên chương trình
                </label>
                <input
                  value={prmName}
                  onChange={(e) => setPrmName(e.target.value)}
                  placeholder="VD: Happy Hour Cà phê Chiều 20%"
                  required
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Chi nhánh áp dụng
                </label>
                <select
                  value={prmBranchId}
                  onChange={(e) => setPrmBranchId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">Toàn chuỗi</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Loại & % Giảm / Số tiền
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={prmType}
                    onChange={(e) => setPrmType(e.target.value as ErpPromoRule['ruleType'])}
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="happy_hour_pct">Happy Hour %</option>
                    <option value="order_discount_pct">Giảm % HĐ</option>
                    <option value="combo_fixed">Giảm tiền cố định</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={prmType === 'combo_fixed' ? prmFixed : prmPct}
                    onChange={(e) =>
                      prmType === 'combo_fixed' ? setPrmFixed(e.target.value) : setPrmPct(e.target.value)
                    }
                    className="h-9 w-16 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Khung giờ / Đơn tối thiểu
                </label>
                <input
                  value={prmWindow}
                  onChange={(e) => setPrmWindow(e.target.value)}
                  placeholder="14:00-17:00"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Kích hoạt ngay
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {promos.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">{p.code}</span>
                    <span className={`text-[11px] font-semibold ${p.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                      {p.active ? 'Đang chạy' : 'Tạm dừng'}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{p.name}</div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {p.branchName} · Đơn tối thiểu {fmtVnd(p.minOrderVnd)}
                    {p.timeWindow ? ` · Khung giờ ${p.timeWindow}` : ''}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                  <span className="tabular-nums text-slate-600 dark:text-slate-400">
                    Đã áp dụng: <strong className="text-slate-900 dark:text-slate-100">{p.usageCount} lượt</strong>
                  </span>
                  {isManager && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/erp/retail/promos/${p.id}/toggle`,
                          'PATCH',
                          {},
                          `Đã ${p.active ? 'tạm dừng' : 'kích hoạt lại'} chương trình ${p.code}.`
                        )
                      }
                      className="text-xs font-medium text-slate-700 underline cursor-pointer dark:text-slate-300"
                    >
                      {p.active ? 'Tạm dừng' : 'Bật lại'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
