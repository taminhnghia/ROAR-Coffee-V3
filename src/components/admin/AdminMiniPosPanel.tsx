import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Camera,
  CheckCircle2,
  Clock,
  Coins,
  History,
  Minus,
  PauseCircle,
  Percent,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { BarcodeScannerModal } from '../BarcodeScannerModal';
import { AdminOrderReceiptModal, type PrintableOrder } from './AdminOrderReceiptModal';
import { buildDynamicVietQrUrl, getRoarBankConfig } from '../../lib/vietqr';

export interface PosProductVariant {
  label: string;
  priceVnd: number;
  sku?: string;
  barcode?: string;
  stock?: number;
}

export interface PosProduct {
  id: number;
  sku: string;
  barcode?: string;
  name_vi: string;
  name_en: string;
  category: string;
  price_vnd: number;
  inventory?: number;
  stock_qty?: number;
  status?: string;
  variants?: PosProductVariant[];
  variants_json?: string;
}

interface PosCartItem {
  productId: number;
  sku: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

interface PosMember {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  memberCode: string;
  tier: string;
  walletBalanceVnd: number;
  availablePoints: number;
}

interface HeldBill {
  id: string;
  label: string;
  savedAt: string;
  cart: PosCartItem[];
  member: PosMember | null;
  customerName: string;
  customerPhone: string;
  voucherCode: string;
  discountMode: 'vnd' | 'pct';
  discountInput: string;
  notes: string;
}

interface ShiftSummary {
  billCount: number;
  totalRevenueVnd: number;
  cashVnd: number;
  vietqrVnd: number;
  walletVnd: number;
  pointsDiscountVnd: number;
}

const POS_CATEGORIES = [
  { id: 'all', vi: 'Tất cả SP', en: 'All' },
  { id: 'roasted', vi: 'Cà phê Rang', en: 'Roasted' },
  { id: 'drip_bag', vi: 'Phin giấy', en: 'Drip Bag' },
  { id: 'instant', vi: 'Hòa tan', en: 'Instant' },
  { id: 'nuts_snacks_cacao', vi: 'Hạt & Cacao', en: 'Nuts & Cacao' },
  { id: 'pepper', vi: 'Tiêu Tây Nguyên', en: 'Pepper' },
  { id: 'green_bean', vi: 'Nhân xanh', en: 'Green Bean' },
  { id: 'voucher', vi: 'Quà & Voucher', en: 'Gifts' },
] as const;

function resolveProductVariants(p: PosProduct): PosProductVariant[] {
  if (Array.isArray(p.variants) && p.variants.length > 0) return p.variants;
  if (typeof p.variants_json === 'string' && p.variants_json.trim()) {
    try {
      const parsed = JSON.parse(p.variants_json);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
}

function normalizePosCategory(cat: string): string {
  const c = String(cat || '').toLowerCase();
  if (c === 'roasted_beans' || c === 'roasted' || c === 'roasted_coffee') return 'roasted';
  if (c === 'drip' || c === 'drip_bag') return 'drip_bag';
  if (c === 'instant' || c === 'instant_coffee') return 'instant';
  if (c === 'nuts_snacks_cacao') return 'nuts_snacks_cacao';
  if (c === 'pepper') return 'pepper';
  if (c === 'green_bean' || c === 'green_beans') return 'green_bean';
  if (c.includes('gift') || c.includes('voucher') || c.includes('combo')) return 'voucher';
  return c;
}

export const AdminMiniPosPanel: React.FC<{
  products: PosProduct[];
  onOrderCompleted?: () => void;
}> = ({ products, onOrderCompleted }) => {
  const { t, lang } = useI18n();
  const { apiFetch, showToast, settings } = useStore();

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [memberQuery, setMemberQuery] = useState('');
  const [member, setMember] = useState<PosMember | null>(null);
  const [lookingUpMember, setLookingUpMember] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'vietqr' | 'wallet' | 'points'>('cash');
  const [voucherCode, setVoucherCode] = useState('');
  const [discountMode, setDiscountMode] = useState<'vnd' | 'pct'>('vnd');
  const [discountInput, setDiscountInput] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [notes, setNotes] = useState('');

  const [scannerMode, setScannerMode] = useState<'product' | 'member' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastOrder, setLastOrder] = useState<PrintableOrder | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<PrintableOrder[]>([]);
  const [showRecentDrawer, setShowRecentDrawer] = useState(false);
  const [loadingRecent, setLoadingRecent] = useState(false);

  const fetchShiftHistory = useCallback(async () => {
    setLoadingRecent(true);
    try {
      const res = await apiFetch('/api/admin/pos/recent');
      if (res.ok) {
        const d = await res.json();
        setShiftSummary(d.shiftSummary || null);
        setRecentOrders(Array.isArray(d.recentOrders) ? d.recentOrders : []);
      }
    } finally {
      setLoadingRecent(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void fetchShiftHistory();
  }, [fetchShiftHistory]);

  const activeProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.status === 'draft') return false;
      const vars = resolveProductVariants(p);
      const hasVarPrice = vars.some((v) => Number(v?.priceVnd || 0) > 0);
      return Number(p.price_vnd || 0) > 0 || hasVarPrice;
    });
  }, [products]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: activeProducts.length };
    for (const p of activeProducts) {
      const cat = normalizePosCategory(p.category);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [activeProducts]);

  const sellableProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (activeCategory !== 'all' && normalizePosCategory(p.category) !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const vars = resolveProductVariants(p);
      const matchVar = vars.some(
        (v) =>
          String(v?.sku || '').toLowerCase().includes(q) ||
          String(v?.barcode || '').toLowerCase().includes(q) ||
          String(v?.label || '').toLowerCase().includes(q)
      );
      return (
        matchVar ||
        String(p.name_vi || '').toLowerCase().includes(q) ||
        String(p.name_en || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.barcode || '').toLowerCase().includes(q)
      );
    });
  }, [activeProducts, activeCategory, search]);

  const addProductVariantToCart = (prod: PosProduct, chosenVariant?: PosProductVariant | null) => {
    const variants = resolveProductVariants(prod);
    const v = chosenVariant || (variants.length > 0 ? variants[0] : null);
    const variantLabel = v?.label || 'Tiêu chuẩn';
    const unitPrice = Number(v?.priceVnd || prod.price_vnd || 0);
    const sku = String(v?.sku || prod.sku || '');
    const maxStock =
      typeof v?.stock === 'number' && Number.isFinite(v.stock)
        ? v.stock
        : Number(prod.inventory ?? prod.stock_qty ?? 999);

    if (maxStock <= 0) {
      showToast(t(`${prod.name_vi} (${variantLabel}) đã hết hàng.`, `${prod.name_en} (${variantLabel}) is out of stock.`));
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.id && i.sku === sku && i.variantLabel === variantLabel);
      if (idx >= 0) {
        const nextQty = prev[idx].quantity + 1;
        if (nextQty > maxStock) {
          showToast(t(`Chỉ còn ${maxStock} sản phẩm trong kho.`, `Only ${maxStock} left in stock.`));
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: nextQty, maxStock };
        return next;
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku,
          name: lang === 'en' ? prod.name_en || prod.name_vi : prod.name_vi,
          variantLabel,
          unitPrice,
          quantity: 1,
          maxStock,
        },
      ];
    });
  };

  const updateQty = (index: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((it, idx) => {
          if (idx !== index) return it;
          const next = it.quantity + delta;
          if (next > it.maxStock) {
            showToast(t(`Tồn kho tối đa: ${it.maxStock}`, `Max stock available: ${it.maxStock}`));
            return it;
          }
          return { ...it, quantity: next };
        })
        .filter((it) => it.quantity > 0)
    );
  };

  const holdCurrentBill = () => {
    if (cart.length === 0) return;
    const billLabel =
      member?.fullName ||
      customerName.trim() ||
      t(`Khách chờ #${heldBills.length + 1}`, `Held #${heldBills.length + 1}`);
    const saved: HeldBill = {
      id: `${Date.now()}`,
      label: billLabel,
      savedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      cart,
      member,
      customerName,
      customerPhone,
      voucherCode,
      discountMode,
      discountInput,
      notes,
    };
    setHeldBills((prev) => [saved, ...prev].slice(0, 6));
    setCart([]);
    setMember(null);
    setMemberQuery('');
    setCustomerName('');
    setCustomerPhone('');
    setVoucherCode('');
    setDiscountInput('');
    setCashReceived('');
    setNotes('');
    showToast(t(`Đã lưu tạm bill "${billLabel}"`, `Held bill "${billLabel}"`));
  };

  const recallHeldBill = (billId: string) => {
    const target = heldBills.find((b) => b.id === billId);
    if (!target) return;
    setHeldBills((prev) => prev.filter((b) => b.id !== billId));
    setCart(target.cart);
    setMember(target.member);
    setMemberQuery(target.member?.memberCode || '');
    setCustomerName(target.customerName);
    setCustomerPhone(target.customerPhone);
    setVoucherCode(target.voucherCode);
    setDiscountMode(target.discountMode);
    setDiscountInput(target.discountInput);
    setNotes(target.notes);
    showToast(t(`Đã khôi phục bill "${target.label}"`, `Recalled bill "${target.label}"`));
  };

  const lookupMember = async (queryOverride?: string) => {
    const q = (queryOverride ?? memberQuery).trim();
    if (!q) return;
    setLookingUpMember(true);
    try {
      const res = await apiFetch(`/api/admin/pos/member-lookup?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const d = await res.json();
        if (d.member) {
          setMember(d.member);
          setMemberQuery(d.member.memberCode);
          showToast(t(`Đã nhận diện hội viên ${d.member.fullName}`, `Matched member ${d.member.fullName}`));
        } else {
          setMember(null);
          showToast(t('Không tìm thấy hội viên với mã/SĐT/email này.', 'Member not found.'));
        }
      }
    } finally {
      setLookingUpMember(false);
    }
  };

  const handleBarcodeDetected = (rawCode: string) => {
    const clean = rawCode.trim();
    const mode = scannerMode;
    setScannerMode(null);
    if (!clean) return;

    if (mode === 'member') {
      const extracted = clean.replace(/^.*member=/i, '').replace(/^ROAR-MEM:/i, '').trim();
      setMemberQuery(extracted);
      void lookupMember(extracted);
      return;
    }

    const cleanNoSpace = clean.replace(/\s+/g, '');
    const upper = clean.toUpperCase();
    for (const p of activeProducts) {
      const vars = resolveProductVariants(p);
      const exactVar = vars.find(
        (v) =>
          String(v?.barcode || '').replace(/\s+/g, '') === cleanNoSpace ||
          String(v?.sku || '').trim().toUpperCase() === upper
      );
      if (exactVar) {
        addProductVariantToCart(p, exactVar);
        showToast(t(`Đã quét: ${p.name_vi} (${exactVar.label})`, `Scanned: ${p.name_en} (${exactVar.label})`));
        return;
      }
      if (
        String(p.barcode || '').replace(/\s+/g, '') === cleanNoSpace ||
        String(p.sku || '').trim().toUpperCase() === upper
      ) {
        addProductVariantToCart(p, vars[0] || null);
        showToast(t(`Đã thêm: ${p.name_vi}`, `Added: ${p.name_en}`));
        return;
      }
    }
    showToast(t(`Không tìm thấy sản phẩm khớp mã "${clean}".`, `No product matches code "${clean}".`));
  };

  const subtotal = useMemo(() => cart.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0), [cart]);
  const manualDiscountVnd = useMemo(() => {
    const raw = Number(discountInput || 0);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    if (discountMode === 'pct') {
      return Math.min(subtotal, Math.round((subtotal * Math.min(100, raw)) / 100));
    }
    return Math.min(subtotal, Math.round(raw));
  }, [discountInput, discountMode, subtotal]);

  const payableTotal = Math.max(0, subtotal - manualDiscountVnd);
  const cashNum = Math.max(0, Number(cashReceived || 0));
  const changeVnd = paymentMethod === 'cash' && cashNum > payableTotal ? cashNum - payableTotal : 0;

  const vietQrConfig = useMemo(() => getRoarBankConfig(settings), [settings]);
  const vietQrUrl = useMemo(() => {
    if (paymentMethod !== 'vietqr' || payableTotal <= 0) return '';
    return buildDynamicVietQrUrl({
      bankCode: vietQrConfig.bankCode,
      accountNumber: vietQrConfig.accountNumber,
      accountName: vietQrConfig.accountName,
      amountVnd: payableTotal,
      addInfo: `ROAR POS ${member?.memberCode || customerPhone || 'SHOWROOM'}`,
      template: 'compact2',
    });
  }, [paymentMethod, payableTotal, vietQrConfig, member, customerPhone]);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      showToast(t('Vui lòng thêm ít nhất 1 sản phẩm vào đơn POS.', 'Please add at least one item to POS cart.'));
      return;
    }
    if ((paymentMethod === 'wallet' || paymentMethod === 'points') && !member) {
      showToast(t('Cần chọn Hội viên ROAR để thanh toán Ví hoặc Điểm.', 'Please select a ROAR member for Wallet or Points payment.'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/admin/pos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((i) => ({
            productId: i.productId,
            variantSku: i.sku,
            variantLabel: i.variantLabel,
            quantity: i.quantity,
          })),
          memberId: member?.id || null,
          customerName: member?.fullName || customerName || 'Khách mua tại Showroom',
          customerPhone: member?.phone || customerPhone,
          paymentMethod,
          voucherCode: voucherCode.trim().toUpperCase(),
          manualDiscountVnd,
          cashReceivedVnd: cashNum,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || t('Không thể thanh toán POS.', 'POS checkout failed.'));
        return;
      }

      setLastOrder(data.order as PrintableOrder);
      setShowReceiptModal(true);
      if (data.member) setMember(data.member);
      setCart([]);
      setVoucherCode('');
      setDiscountInput('');
      setCashReceived('');
      setNotes('');
      showToast(
        t(
          `Hoàn tất hóa đơn ${data.order.order_number}! Đã trừ kho từng biến thể & ghi log.${data.pointsEarned > 0 ? ` +${data.pointsEarned} điểm.` : ''}`,
          `Completed receipt ${data.order.order_number}! Variant inventory synced.`
        )
      );
      onOrderCompleted?.();
      void fetchShiftHistory();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Shift Summary & Held Bills Top Strip */}
      <div className="bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#003D25] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C6A667]">
              ROAR COFFEE® SHOWROOM MINI POS PRO
            </span>
            <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-semibold">
              {activeProducts.length} {t('sản phẩm mở bán', 'active SKUs')}
            </span>
          </div>
          <p className="text-xs text-white/80">
            {t(
              'Bán toàn bộ danh mục (Cà phê · Phin giấy · Hòa tan · Hạt & Cacao · Tiêu · Nhân xanh · Voucher), trừ kho chuẩn từng biến thể SKU.',
              'Sell across all categories with exact variant stock deduction, held bills, manual discount & live VietQR.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shiftSummary && (
            <div className="flex flex-wrap items-center gap-2 bg-black/20 border border-white/15 rounded-xl px-3 py-2 text-xs tabular-nums">
              <div>
                <p className="text-[10px] text-white/65 uppercase">{t('Ca hôm nay', 'Today Shift')}</p>
                <p className="font-bold text-[#F3DFB1]">
                  {shiftSummary.billCount} bill · {shiftSummary.totalRevenueVnd.toLocaleString('vi-VN')}₫
                </p>
              </div>
              <div className="h-6 w-px bg-white/15 hidden sm:block" />
              <div className="hidden sm:block text-[11px] text-white/80">
                <span>TM: {shiftSummary.cashVnd.toLocaleString('vi-VN')}₫</span>
                <span className="mx-1.5 opacity-40">|</span>
                <span>QR: {shiftSummary.vietqrVnd.toLocaleString('vi-VN')}₫</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowRecentDrawer((v) => !v)}
            className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 border border-white/15"
          >
            <History className="w-4 h-4 text-[#C6A667]" />
            <span>{t('Bill gần đây', 'Recent Bills')}</span>
            {recentOrders.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#C6A667] text-[#111915] text-[10px] font-bold">
                {recentOrders.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Recent POS Bills Drawer */}
      {showRecentDrawer && (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-2">
              <Clock className="w-4 h-4" />
              {t('20 Hóa đơn POS gần nhất (In lại nhanh 80mm)', 'Last 20 POS Receipts (Instant 80mm Reprint)')}
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchShiftHistory()}
                className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRecent ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setShowRecentDrawer(false)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-xs opacity-65 py-4 text-center">
              {t('Chưa có hóa đơn POS nào được tạo.', 'No POS receipts recorded yet.')}
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
              {recentOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF9F6] dark:bg-[#0F1713] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] truncate">
                      {ord.order_number}
                    </p>
                    <p className="text-[11px] font-medium truncate">{ord.customer_name}</p>
                    <p className="text-[10px] opacity-65 tabular-nums">
                      {Number(ord.total || 0).toLocaleString('vi-VN')}₫ · {String(ord.payment_method || 'cash').toUpperCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLastOrder(ord);
                      setShowReceiptModal(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t('In lại', 'Print')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Held Bills Bar */}
      {heldBills.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300/60 dark:border-amber-500/30">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5 px-1">
            <PauseCircle className="w-3.5 h-3.5" />
            {t('Bill đang lưu tạm:', 'Held bills:')}
          </span>
          {heldBills.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => recallHeldBill(b.id)}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#16221C] border border-amber-400/50 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] flex items-center gap-1.5"
            >
              <PlayCircle className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{b.label}</span>
              <span className="text-[10px] opacity-65">
                ({b.cart.reduce((s, i) => s + i.quantity, 0)} SP · {b.savedAt})
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 7 COLS: Full Product Catalog + Category Tabs + Variant Selector */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-base text-[#00552B] dark:text-[#C6A667] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" />
                {t('Danh mục Bán Quầy Toàn Hệ Thống', 'Full-Catalog Counter Selector')}
              </h3>
              <p className="text-xs opacity-70">
                {t(
                  'Chọn trực tiếp quy cách/biến thể trên thẻ sản phẩm hoặc quét mã vạch/SKU.',
                  'Tap any variant chip on a product card or scan barcode/variant SKU.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScannerMode('product')}
              className="px-3 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              {t('Quét Barcode / SKU', 'Scan Barcode / SKU')}
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'Tìm tên sản phẩm, mã SKU (VD: ROAR-HT-DM-250G), barcode...',
                'Search product name, SKU, variant SKU, or barcode...'
              )}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0F1713] text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {POS_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat.id] || 0;
              if (cat.id !== 'all' && count === 0) return null;
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#FAF9F6] dark:bg-[#0F1713] border border-[#202020]/10 dark:border-white/10 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]'
                  }`}
                >
                  <span>{t(cat.vi, cat.en)}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-black/5 dark:bg-white/10'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Product Grid with Inline Variant Chips */}
          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[560px] overflow-y-auto pr-1">
            {sellableProducts.map((p) => {
              const variants = resolveProductVariants(p);
              const totalInv = Number(p.inventory ?? p.stock_qty ?? 0);
              const hasVariants = variants.length > 0;

              return (
                <div
                  key={p.id}
                  className="p-3 rounded-xl border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/60 bg-[#FAF9F6] dark:bg-[#0F1713] transition-all flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-xs leading-snug text-[#202020] dark:text-[#F1EFEA]">
                        {lang === 'en' ? p.name_en || p.name_vi : p.name_vi}
                      </p>
                      <p className="text-[10px] font-mono opacity-60 mt-0.5 truncate">{p.sku}</p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 tabular-nums ${
                        totalInv <= 0
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                          : totalInv <= 8
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                      }`}
                    >
                      {t('Kho', 'Stk')}: {totalInv}
                    </span>
                  </div>

                  {hasVariants ? (
                    <div className="flex flex-wrap gap-1.5">
                      {variants.map((v, idx) => {
                        const vStock =
                          typeof v.stock === 'number' && Number.isFinite(v.stock) ? v.stock : totalInv;
                        const out = vStock <= 0;
                        return (
                          <button
                            key={`${p.id}-${v.sku || v.label || idx}`}
                            type="button"
                            disabled={out}
                            onClick={() => addProductVariantToCart(p, v)}
                            className={`flex-1 min-w-[110px] text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-all ${
                              out
                                ? 'opacity-45 cursor-not-allowed border-red-200 dark:border-red-900/40 bg-red-50/40 dark:bg-red-950/20'
                                : 'border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] hover:border-[#00552B] hover:bg-[#00552B]/5 active:scale-[0.98]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold truncate">{v.label}</span>
                              <span className="text-[10px] opacity-65 tabular-nums">({vStock})</span>
                            </div>
                            <p className="font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                              {Number(v.priceVnd || p.price_vnd).toLocaleString('vi-VN')}₫
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={totalInv <= 0}
                      onClick={() => addProductVariantToCart(p, null)}
                      className="w-full py-1.5 px-3 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] disabled:opacity-45 flex items-center justify-between text-xs font-bold text-[#00552B] dark:text-[#C6A667]"
                    >
                      <span>{t('+ Thêm vào hóa đơn', '+ Add to bill')}</span>
                      <span className="tabular-nums">{Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫</span>
                    </button>
                  )}
                </div>
              );
            })}
            {sellableProducts.length === 0 && (
              <p className="col-span-2 text-center py-10 text-xs opacity-60">
                {t('Không có sản phẩm phù hợp bộ lọc hiện tại.', 'No products match the current filter.')}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT 5 COLS: Member Lookup + Cart + Discount + Payment + VietQR */}
        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
          {/* Member Lookup */}
          <div className="p-3.5 rounded-xl bg-[#00552B]/5 dark:bg-[#C6A667]/10 border border-[#00552B]/20 dark:border-[#C6A667]/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" />
                {t('Nhận diện Hội viên ROAR', 'ROAR Member Recognition')}
              </span>
              <button
                type="button"
                onClick={() => setScannerMode('member')}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-[#16221C] border border-[#00552B]/30 text-[#00552B] dark:text-[#C6A667] flex items-center gap-1"
              >
                <QrCode className="w-3.5 h-3.5" />
                {t('Quét QR Thẻ', 'Scan Member QR')}
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void lookupMember()}
                placeholder={t('Nhập mã ROAR-MEM, SĐT hoặc email...', 'Enter ROAR-MEM, phone or email...')}
                className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0F1713] text-xs"
              />
              <button
                type="button"
                onClick={() => void lookupMember()}
                disabled={lookingUpMember}
                className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25]"
              >
                {lookingUpMember ? '...' : t('Tìm', 'Find')}
              </button>
            </div>

            {member ? (
              <div className="p-2.5 rounded-lg bg-white dark:bg-[#111915] border border-[#00552B]/20 flex items-center justify-between gap-2">
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                    {member.fullName} · <span className="font-mono">{member.memberCode}</span>
                  </p>
                  <p className="text-[11px] opacity-75 tabular-nums">
                    {t('Ví', 'Wallet')}: <b>{member.walletBalanceVnd.toLocaleString('vi-VN')}₫</b> · {t('Điểm', 'Pts')}:{' '}
                    <b>{member.availablePoints.toLocaleString('vi-VN')}</b>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMember(null);
                    setMemberQuery('');
                  }}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t('Tên khách lẻ (tùy chọn)', 'Walk-in name')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0F1713] text-xs"
                />
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t('SĐT khách lẻ', 'Phone')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0F1713] text-xs"
                />
              </div>
            )}
          </div>

          {/* Cart Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider opacity-70">
                {t('Giỏ hàng quầy', 'Counter Cart')} ({cart.reduce((s, i) => s + i.quantity, 0)})
              </span>
              {cart.length > 0 && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={holdCurrentBill}
                    className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    {t('Lưu tạm', 'Hold Bill')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-[11px] text-red-600 hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> {t('Xóa', 'Clear')}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <p className="text-xs opacity-60 text-center py-6 border border-dashed border-[#202020]/15 dark:border-white/15 rounded-xl">
                  {t('Chưa có sản phẩm. Chạm biến thể bên trái để thêm.', 'Cart empty. Tap any product variant on the left.')}
                </p>
              ) : (
                cart.map((it, idx) => (
                  <div
                    key={`${it.productId}-${it.sku}-${it.variantLabel}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0F1713] border border-[#202020]/10 dark:border-white/10"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{it.name}</p>
                      <p className="text-[11px] opacity-65 tabular-nums">
                        {it.variantLabel} · {it.unitPrice.toLocaleString('vi-VN')}₫
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(idx, -1)}
                        className="w-6 h-6 rounded-lg border border-[#202020]/15 dark:border-white/15 flex items-center justify-center hover:bg-black/5"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">{it.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(idx, 1)}
                        className="w-6 h-6 rounded-lg border border-[#202020]/15 dark:border-white/15 flex items-center justify-center hover:bg-black/5"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Voucher + Manual Counter Discount */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
              placeholder={t('Mã voucher (tùy chọn)', 'Voucher code')}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono uppercase"
            />
            <div className="flex rounded-lg border border-[#202020]/15 dark:border-white/15 overflow-hidden">
              <button
                type="button"
                onClick={() => setDiscountMode((m) => (m === 'vnd' ? 'pct' : 'vnd'))}
                className="px-2 bg-[#FAF9F6] dark:bg-[#0F1713] border-r border-[#202020]/15 dark:border-white/15 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-0.5"
                title={t('Đổi chiết khấu % hoặc VNĐ', 'Toggle % / VND discount')}
              >
                {discountMode === 'pct' ? <Percent className="w-3 h-3" /> : '₫'}
              </button>
              <input
                type="number"
                min={0}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder={discountMode === 'pct' ? t('Giảm %', 'Disc %') : t('Giảm VNĐ', 'Disc VND')}
                className="w-full px-2 py-2 bg-transparent text-xs tabular-nums"
              />
            </div>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('Ghi chú (xay phin/máy, túi quà...)', 'Notes (grind, gift wrap...)')}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />

          {/* Payment Methods */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'cash', vi: 'Tiền mặt', en: 'Cash', icon: Banknote },
              { id: 'vietqr', vi: 'VietQR Quầy', en: 'VietQR', icon: QrCode },
              { id: 'wallet', vi: 'Ví ROAR', en: 'ROAR Wallet', icon: Wallet },
              { id: 'points', vi: 'Đổi Điểm', en: 'Pay w/ Points', icon: Coins },
            ].map((m) => {
              const Icon = m.icon;
              const active = paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id as 'cash' | 'vietqr' | 'wallet' | 'points')}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                    active
                      ? 'border-[#00552B] bg-[#00552B] text-white'
                      : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t(m.vi, m.en)}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Cash Input + Denominations */}
          {paymentMethod === 'cash' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashReceived(String(payableTotal))}
                  className="px-2.5 py-1 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] text-[11px] font-bold"
                >
                  {t('Đủ tiền', 'Exact')}
                </button>
                {[50000, 100000, 200000, 500000, 1000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashReceived(String(amt))}
                    className="px-2 py-1 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold hover:border-[#00552B] tabular-nums"
                  >
                    {amt >= 1000000 ? '1M' : `${amt / 1000}K`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={t('Tiền khách đưa (VNĐ)', 'Cash received (VND)')}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs tabular-nums"
                />
                {changeVnd > 0 && (
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                    {t('Thối:', 'Change:')} {changeVnd.toLocaleString('vi-VN')}₫
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Live VietQR Preview at Counter */}
          {paymentMethod === 'vietqr' && payableTotal > 0 && vietQrUrl && (
            <div className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-[#0F1713] border border-[#00552B]/25 flex items-center gap-3">
              <img
                src={vietQrUrl}
                alt="VietQR POS"
                className="w-24 h-24 rounded-lg bg-white p-1 border border-black/10 shrink-0 object-contain"
              />
              <div className="text-[11px] space-y-0.5 min-w-0">
                <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('Quét VietQR thanh toán ngay', 'Scan VietQR to Pay')}
                </p>
                <p className="truncate font-semibold">{lang === 'en' ? vietQrConfig.bankNameEn : vietQrConfig.bankNameVi}</p>
                <p className="font-mono truncate">{vietQrConfig.accountNumberFormatted}</p>
                <p className="truncate opacity-75">{vietQrConfig.accountName}</p>
                <p className="font-bold text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {payableTotal.toLocaleString('vi-VN')}₫
                </p>
              </div>
            </div>
          )}

          {/* Total & Submit */}
          <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
            {manualDiscountVnd > 0 && (
              <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                <span>{t('Chiết khấu quầy', 'Counter discount')}</span>
                <span>-{manualDiscountVnd.toLocaleString('vi-VN')}₫</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider opacity-70 font-semibold">
                {t('Khách cần thanh toán', 'Payable Total')}
              </span>
              <span className="text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {payableTotal.toLocaleString('vi-VN')}₫
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={submitting || cart.length === 0}
              className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting
                ? t('Đang trừ kho & tạo hóa đơn...', 'Processing & syncing stock...')
                : t('Thu tiền & In Hóa Đơn 80mm', 'Complete Sale & Print 80mm Receipt')}
            </button>

            {lastOrder && (
              <button
                type="button"
                onClick={() => setShowReceiptModal(true)}
                className="w-full py-2 rounded-xl border border-[#00552B]/30 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {t(`In lại hóa đơn gần nhất (${lastOrder.order_number})`, `Reprint last receipt (${lastOrder.order_number})`)}
              </button>
            )}
          </div>
        </div>
      </div>

      <BarcodeScannerModal
        open={!!scannerMode}
        onClose={() => setScannerMode(null)}
        onDetected={handleBarcodeDetected}
      />

      {showReceiptModal && lastOrder && (
        <AdminOrderReceiptModal order={lastOrder} onClose={() => setShowReceiptModal(false)} />
      )}
    </div>
  );
};
