import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  Gift,
  Heart,
  MapPin,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface PublicStoreInfo {
  storeCode: string;
  storeName: string;
  storeType: 'cafe' | 'cart' | 'kiosk';
  address: string;
}

interface PublicMenuItem {
  id: number;
  drink_code: string;
  name_vi: string;
  category: string;
  sell_price_vnd: number;
}

interface CartLine {
  key: string;
  recipeId: number;
  nameVi: string;
  unitPriceVnd: number;
  qty: number;
  iceLevel: string;
  sugarLevel: string;
}

interface ConfirmedOrder {
  id: number;
  orderCode: string;
  storeName: string;
  totalCups: number;
  totalVnd: number;
  memberDiscountPct?: number;
  memberDiscountVnd?: number;
  appliedPassLabel?: string;
  pickupSlot?: string;
  status?: string;
  paymentMethod: 'vietqr' | 'cash';
  items: Array<{
    recipeId: number;
    nameVi: string;
    qty: number;
    unitPriceVnd: number;
    lineTotalVnd: number;
    iceLevel: string;
    sugarLevel: string;
  }>;
}

const STORE_TYPE_LABEL: Record<string, string> = {
  cafe: 'Quán ROAR Café',
  cart: 'Xe Cà Phê Mang Đi',
  kiosk: 'ROAR Kiosk / Booth',
};

const ICE_OPTIONS = ['Đá vừa', 'Ít đá', 'Đá riêng', 'Không đá / Nóng'];
const SUGAR_OPTIONS = ['100% đường', '70% đường', '50% đường', 'Không đường'];

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

export function RoarCafeQrOrderPage() {
  const { storeCode = '' } = useParams<{ storeCode: string }>();
  const { user, showToast } = useStore();
  const canManageChain = user?.role === 'admin' || user?.role === 'b2b_partner';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [store, setStore] = useState<PublicStoreInfo | null>(null);
  const [menu, setMenu] = useState<PublicMenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');

  // Quick customization drawer per drink
  const [customizingDrink, setCustomizingDrink] = useState<PublicMenuItem | null>(null);
  const [iceLevel, setIceLevel] = useState<string>('Đá vừa');
  const [sugarLevel, setSugarLevel] = useState<string>('100% đường');
  const [customQty, setCustomQty] = useState<number>(1);

  // Cart & checkout
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [stampCard, setStampCard] = useState<{
    stamps_count: number;
    free_drinks_available: number;
    total_cups_lifetime: number;
  } | null>(null);
  const [redeemFreeDrink, setRedeemFreeDrink] = useState(false);
  const [memberPassCode, setMemberPassCode] = useState('');
  const [pickupSlot, setPickupSlot] = useState('Lấy ngay (3–5 phút)');
  const [customerNote, setCustomerNote] = useState('');
  const [treatEnabled, setTreatEnabled] = useState(false);
  const [treatTable, setTreatTable] = useState('Bàn 02');
  const [treatAnonymous, setTreatAnonymous] = useState(false);
  const [treatMessage, setTreatMessage] = useState('Chúc bạn một ngày nhiều năng lượng cùng ROAR!');
  const [confirmedTreat, setConfirmedTreat] = useState<{
    table: string;
    sender: string;
    message: string;
  } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'vietqr' | 'cash'>('vietqr');
  const [submitting, setSubmitting] = useState(false);
  const [lastOrderLines, setLastOrderLines] = useState<CartLine[]>([]);

  // Confirmation ticket + live status polling
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);
  const [liveStatus, setLiveStatus] = useState<string>('pending');
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await fetch(`/api/roar-cafe/public-store/${encodeURIComponent(storeCode)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.ok) {
          setErrorMsg(data.error || 'Không tìm thấy điểm bán ROAR Café cho mã QR này.');
          setStore(null);
          setMenu([]);
          return;
        }
        setStore(data.store);
        setMenu(data.menu || []);
      } catch {
        if (active) setErrorMsg('Không thể kết nối máy chủ điểm bán. Vui lòng thử lại.');
      } finally {
        if (active) setLoading(false);
      }
    };
    if (storeCode) load();
    else {
      setLoading(false);
      setErrorMsg('Thiếu mã điểm bán QR.');
    }
    return () => {
      active = false;
    };
  }, [storeCode]);

  useEffect(() => {
    if (!confirmedOrder || confirmedOrder.paymentMethod !== 'vietqr') {
      setPaymentQrDataUrl('');
      return;
    }
    const payload = `ROAR-VIETQR|${confirmedOrder.orderCode}|${confirmedOrder.totalVnd}VND|${confirmedOrder.storeName}`;
    QRCode.toDataURL(payload, { width: 220, margin: 1 })
      .then((url) => setPaymentQrDataUrl(url))
      .catch(() => setPaymentQrDataUrl(''));
  }, [confirmedOrder]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Tất cả']);
    for (const item of menu) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set);
  }, [menu]);

  const filteredMenu = useMemo(() => {
    if (selectedCategory === 'Tất cả') return menu;
    return menu.filter((m) => m.category === selectedCategory);
  }, [menu, selectedCategory]);

  useEffect(() => {
    if (!storeCode) return;
    try {
      const raw = window.localStorage.getItem(`roar_qr_last_order_${storeCode.toUpperCase()}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) setLastOrderLines(parsed);
      }
    } catch {
      // ignore
    }
  }, [storeCode]);

  const pollOrderStatus = async (silent = false) => {
    if (!confirmedOrder || !store) return;
    if (!silent) setRefreshingStatus(true);
    try {
      const res = await fetch(
        `/api/roar-cafe/public-store/${encodeURIComponent(store.storeCode)}/orders/${encodeURIComponent(confirmedOrder.orderCode)}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.status) {
        setLiveStatus(data.status);
      }
    } catch {
      // ignore
    } finally {
      if (!silent) setRefreshingStatus(false);
    }
  };

  useEffect(() => {
    if (!confirmedOrder || !store) return;
    setLiveStatus(confirmedOrder.status || 'pending');
    const id = window.setInterval(() => {
      void pollOrderStatus(true);
    }, 8000);
    return () => window.clearInterval(id);
  }, [confirmedOrder?.orderCode, store?.storeCode]);

  const pickupSlotOptions = useMemo(() => {
    const slots = ['Lấy ngay (3–5 phút)'];
    const base = new Date();
    const roundedMin = Math.ceil((base.getMinutes() + 10) / 15) * 15;
    base.setMinutes(roundedMin, 0, 0);
    for (let i = 0; i < 4; i++) {
      const d = new Date(base.getTime() + i * 15 * 60000);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      slots.push(`${hh}:${mm}`);
    }
    return slots;
  }, []);

  const passDiscountPct = useMemo(() => {
    const code = memberPassCode.trim().toUpperCase();
    if (code.startsWith('RN26') || code === 'ROARNEIGHBOR12') return 12;
    if (code.startsWith('RC26') || code === 'ROARCLUB10') return 10;
    return 0;
  }, [memberPassCode]);

  const cartSummary = useMemo(() => {
    let totalCups = 0;
    let subtotalVnd = 0;
    for (const line of cart) {
      totalCups += line.qty;
      subtotalVnd += line.unitPriceVnd * line.qty;
    }
    const passDiscountVnd = Math.round((subtotalVnd * passDiscountPct) / 100);
    const totalVnd = Math.max(0, subtotalVnd - passDiscountVnd);
    return { totalCups, subtotalVnd, passDiscountVnd, totalVnd };
  }, [cart, passDiscountPct]);

  const openCustomize = (item: PublicMenuItem) => {
    setCustomizingDrink(item);
    setIceLevel('Đá vừa');
    setSugarLevel('100% đường');
    setCustomQty(1);
  };

  const addToCart = (item: PublicMenuItem, ice: string, sugar: string, qty: number) => {
    const key = `${item.id}::${ice}::${sugar}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(30, next[idx].qty + qty) };
        return next;
      }
      return [
        ...prev,
        {
          key,
          recipeId: item.id,
          nameVi: item.name_vi,
          unitPriceVnd: item.sell_price_vnd,
          qty,
          iceLevel: ice,
          sugarLevel: sugar,
        },
      ];
    });
    setCustomizingDrink(null);
    showToast(`Đã thêm ${qty} × ${item.name_vi} vào khay đồ uống.`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => (line.key === key ? { ...line, qty: line.qty + delta } : line))
        .filter((line) => line.qty > 0)
    );
  };

  const lookupStampCard = async (rawPhone: string) => {
    const digits = rawPhone.replace(/[^\d]/g, '');
    if (!store || digits.length < 9) {
      setStampCard(null);
      setRedeemFreeDrink(false);
      return;
    }
    try {
      const res = await fetch(
        `/api/roar-cafe/public-store/${encodeURIComponent(store.storeCode)}/stamp-card?phone=${encodeURIComponent(digits)}`
      );
      const data = await res.json();
      if (res.ok && data.ok) {
        setStampCard(data.card);
        if ((data.card?.free_drinks_available || 0) <= 0) setRedeemFreeDrink(false);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || cart.length === 0) return;
    setSubmitting(true);
    try {
      const treatSenderLabel = treatAnonymous ? 'Người bí mật cùng quán' : customerName.trim() || 'Khách cùng quán';
      const treatNoteClean = treatMessage.trim() || 'Mời bạn một ly ROAR thật ngon!';
      const composedNote = treatEnabled
        ? `[MỜI LIÊN BÀN -> ${treatTable} (${treatSenderLabel}): "${treatNoteClean}"]${customerNote.trim() ? ` | ${customerNote.trim()}` : ''}`
        : customerNote.trim();

      const res = await fetch(`/api/roar-cafe/public-store/${encodeURIComponent(store.storeCode)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim() || 'Khách tại quầy',
          customerPhone: customerPhone.replace(/[^\d]/g, ''),
          redeemFreeDrink: redeemFreeDrink && Boolean(stampCard?.free_drinks_available),
          memberPassCode: memberPassCode.trim().toUpperCase(),
          pickupSlot,
          customerNote: composedNote,
          paymentMethod,
          items: cart.map((c) => ({
            recipeId: c.recipeId,
            qty: c.qty,
            iceLevel: c.iceLevel,
            sugarLevel: c.sugarLevel,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Không thể gửi đơn tại quầy.');
        return;
      }
      try {
        window.localStorage.setItem(`roar_qr_last_order_${store.storeCode.toUpperCase()}`, JSON.stringify(cart));
        setLastOrderLines(cart);
      } catch {
        // ignore
      }
      setConfirmedOrder(data.order);
      setConfirmedTreat(
        treatEnabled
          ? { table: treatTable, sender: treatSenderLabel, message: treatNoteClean }
          : null
      );
      setCart([]);
      setCustomerNote('');
      setTreatEnabled(false);
      showToast(
        treatEnabled
          ? `Đã gửi ly cà phê mời tới ${treatTable} (Phiếu #${data.order.orderCode})!`
          : `Đã gửi đơn ${data.order.orderCode} tới quầy pha chế.`
      );
    } catch {
      showToast('Lỗi kết nối khi gửi đơn. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <div className="h-24 rounded-xl bg-[#202020]/5 dark:bg-white/5 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-[#202020]/5 dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMsg || !store) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
          <QrCode className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
          Mã QR điểm bán không khả dụng
        </h1>
        <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">{errorMsg}</p>
        <div className="pt-2 flex justify-center gap-3">
          {canManageChain && (
            <Link
              to="/roar-cafe-chain"
              className="px-4 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold whitespace-nowrap"
            >
              Về quản lý chuỗi ROAR Café
            </Link>
          )}
          <Link
            to="/"
            className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold whitespace-nowrap"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10 space-y-6">
        <div className="rounded-2xl border border-[#00552B]/25 bg-white dark:bg-[#141E19] p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00552B]/10 text-[#00552B] dark:text-[#7CE0AD] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
                Đơn đã chuyển thẳng tới quầy pha chế
              </p>
              <h1 className="text-xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA] mt-0.5">
                Phiếu lấy nước #{confirmedOrder.orderCode}
              </h1>
              <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65 mt-1">
                {confirmedOrder.storeName} · {confirmedOrder.totalCups} ly ·{' '}
                {confirmedOrder.pickupSlot || 'Lấy ngay (3–5 phút)'} ·{' '}
                {confirmedOrder.paymentMethod === 'vietqr' ? 'Thanh toán VietQR' : 'Thanh toán tiền mặt tại quầy'}
              </p>
            </div>
          </div>

          {confirmedTreat && (
            <div className="rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/40 p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#00552B] text-[#E6C57F] flex items-center justify-center shrink-0">
                <Heart className="w-4 h-4" />
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                  Đơn Mời Cà Phê Liên Bàn → {confirmedTreat.table}
                </p>
                <p className="text-[#202020]/75 dark:text-[#F4F1EA]/75">
                  Từ: <strong>{confirmedTreat.sender}</strong> · Thiệp đính kèm: “{confirmedTreat.message}”
                </p>
                <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium">
                  Barista sẽ kẹp thiệp lời nhắn và phục vụ trực tiếp tới {confirmedTreat.table}.
                </p>
              </div>
            </div>
          )}

          {/* Live 3-Step Barista Prep Tracker */}
          <div className="rounded-xl bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {liveStatus === 'completed'
                    ? 'Nước đã pha xong — Mời nhận tại quầy!'
                    : 'Barista đang tiếp nhận & pha chế (dự kiến 3–5 phút)'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void pollOrderStatus(false)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#202020]/70 dark:text-[#F4F1EA]/70 hover:text-[#00552B] cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingStatus ? 'animate-spin' : ''}`} />
                <span>Cập nhật</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold text-center">
              <div className="py-1.5 rounded-lg bg-[#00552B] text-white">1. Đã gửi quầy</div>
              <div
                className={`py-1.5 rounded-lg ${
                  liveStatus === 'preparing' || liveStatus === 'completed'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#00552B]/15 text-[#00552B] dark:text-[#C6A667]'
                }`}
              >
                2. Đang pha chế
              </div>
              <div
                className={`py-1.5 rounded-lg ${
                  liveStatus === 'completed'
                    ? 'bg-[#C6A667] text-[#111111]'
                    : 'bg-[#202020]/8 dark:bg-white/8 text-[#202020]/50 dark:text-white/45'
                }`}
              >
                3. Sẵn sàng nhận
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#202020]/8 dark:divide-white/8 border-y border-[#202020]/10 dark:border-white/10 py-2">
            {confirmedOrder.items.map((it, idx) => (
              <div key={idx} className="py-2.5 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    {it.qty} × {it.nameVi}
                  </p>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    {it.iceLevel} · {it.sugarLevel}
                  </p>
                </div>
                <span className="font-semibold tabular-nums shrink-0">{fmtVnd(it.lineTotalVnd)}</span>
              </div>
            ))}
          </div>

          {confirmedOrder.appliedPassLabel && (confirmedOrder.memberDiscountVnd || 0) > 0 && (
            <div className="flex items-center justify-between text-xs text-[#00552B] dark:text-[#C6A667] font-semibold">
              <span>{confirmedOrder.appliedPassLabel}</span>
              <span className="tabular-nums">-{fmtVnd(confirmedOrder.memberDiscountVnd || 0)}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-base font-bold">
            <span>Tổng thanh toán</span>
            <span className="text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {fmtVnd(confirmedOrder.totalVnd)}
            </span>
          </div>

          {confirmedOrder.paymentMethod === 'vietqr' && paymentQrDataUrl && (
            <div className="rounded-xl bg-[#F8F6F0] dark:bg-[#0D1511] p-4 text-center space-y-2">
              <p className="text-xs font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                Quét mã thanh toán nhanh hoặc đưa mã đơn cho Barista
              </p>
              <img
                src={paymentQrDataUrl}
                alt={`Mã VietQR ${confirmedOrder.orderCode}`}
                className="w-44 h-44 mx-auto rounded-lg bg-white p-2 border border-[#202020]/10"
              />
              <p className="text-[11px] font-mono text-[#202020]/65 dark:text-[#F4F1EA]/65">
                Nội dung CK: {confirmedOrder.orderCode}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              className="flex-1 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Đặt thêm món mới
            </button>
            {canManageChain && (
              <Link
                to="/roar-cafe-chain"
                className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] whitespace-nowrap"
              >
                Mở màn hình Quầy Barista
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-24">
      {/* Store Banner */}
      <div className="rounded-2xl bg-[#0B2217] text-[#F4F1EA] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#C6A667] font-medium">
            <Store className="w-3.5 h-3.5" />
            <span>{STORE_TYPE_LABEL[store.storeType] || 'ROAR Café'}</span>
            <span>·</span>
            <span className="font-mono">{store.storeCode}</span>
            <span>·</span>
            <span>QR Self-Order</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{store.storeName}</h1>
          {store.address && (
            <p className="text-xs text-[#F4F1EA]/75 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#C6A667]" />
              <span>{store.address}</span>
            </p>
          )}
        </div>
        <div className="text-xs text-[#F4F1EA]/80 bg-white/8 rounded-xl px-3.5 py-2.5 shrink-0 space-y-0.5">
          <p className="font-semibold text-[#C6A667] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Pha chế tươi · Đồng bộ kho BOM
          </p>
          <p>Đặt trực tiếp trên điện thoại, nhận nước không cần xếp hàng.</p>
        </div>
      </div>

      {/* Category Filter + 1-Tap Repeat Last Order */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white dark:bg-[#141E19] border border-[#202020]/12 dark:border-white/12 text-[#1A1F1C] dark:text-[#F4F1EA]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {lastOrderLines.length > 0 && cart.length === 0 && (
          <button
            type="button"
            onClick={() => {
              setCart(lastOrderLines);
              showToast('Đã nạp lại đơn món quen thuộc gần nhất của bạn!');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Gọi lại đơn gần nhất ({lastOrderLines.reduce((s, l) => s + l.qty, 0)} ly)</span>
          </button>
        )}
      </div>

      {/* Main Split: Menu + Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredMenu.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <p className="text-[11px] text-[#202020]/55 dark:text-[#F4F1EA]/55">
                  {item.category} · {item.drink_code}
                </p>
                <h2 className="text-sm sm:text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] mt-0.5">
                  {item.name_vi}
                </h2>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#202020]/8 dark:border-white/8">
                <span className="text-sm font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {fmtVnd(item.sell_price_vnd)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openCustomize(item)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] hover:border-[#00552B] cursor-pointer whitespace-nowrap"
                  >
                    Tùy chọn đá/đường
                  </button>
                  <button
                    type="button"
                    onClick={() => addToCart(item, 'Đá vừa', '100% đường', 1)}
                    aria-label={`Thêm nhanh ${item.name_vi}`}
                    className="w-8 h-8 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Right Checkout Column */}
        <form
          onSubmit={handleSubmitOrder}
          className="lg:col-span-5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4 lg:sticky lg:top-20"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Khay đồ uống ({cartSummary.totalCups} ly)
            </h2>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Xóa khay
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="rounded-lg bg-[#F8F6F0] dark:bg-[#0E1612] p-5 text-center space-y-2">
              <Coffee className="w-6 h-6 mx-auto text-[#00552B]/60 dark:text-[#C6A667]/60" />
              <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
                Chọn món từ thực đơn bên trái để đặt trực tiếp tới quầy pha chế {store.storeName}.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {cart.map((line) => (
                <div
                  key={line.key}
                  className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#202020]/8 dark:border-white/8 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] truncate">{line.nameVi}</p>
                    <p className="text-[#202020]/60 dark:text-[#F4F1EA]/60">
                      {line.iceLevel} · {line.sugarLevel}
                    </p>
                    <p className="font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                      {fmtVnd(line.unitPriceVnd * line.qty)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.key, -1)}
                      className="w-6 h-6 rounded border border-[#202020]/15 dark:border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      {line.qty === 1 ? <Trash2 className="w-3 h-3 text-red-500" /> : <Minus className="w-3 h-3" />}
                    </button>
                    <span className="w-6 text-center font-mono font-bold tabular-nums">{line.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.key, 1)}
                      className="w-6 h-6 rounded border border-[#202020]/15 dark:border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  Tên gọi lấy nước
                </label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Anh Minh · Bàn 04"
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12"
                />
              </div>
              <div>
                <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                  SĐT tích điểm (Mua 9 tặng 1)
                </label>
                <input
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    void lookupStampCard(e.target.value);
                  }}
                  placeholder="0909 123 456"
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 font-mono"
                />
              </div>
            </div>

            {stampCard && (
              <div className="rounded-xl bg-[#00552B]/8 border border-[#00552B]/20 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#00552B] dark:text-[#7CE0AD] flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5" />
                    Thẻ Tích Điểm Chuỗi ROAR ({stampCard.stamps_count}/9 ly)
                  </span>
                  {stampCard.free_drinks_available > 0 && (
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      +{stampCard.free_drinks_available} ly 0₫
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-9 gap-1">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                        idx < stampCard.stamps_count
                          ? 'bg-[#00552B] text-white'
                          : 'bg-white/70 dark:bg-black/25 text-[#202020]/40 dark:text-white/35'
                      }`}
                    >
                      {idx + 1}
                    </div>
                  ))}
                </div>
                {stampCard.free_drinks_available > 0 && cart.length > 0 && (
                  <label className="flex items-center gap-2 font-semibold text-[#00552B] dark:text-[#C6A667] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={redeemFreeDrink}
                      onChange={(e) => setRedeemFreeDrink(e.target.checked)}
                    />
                    <span>Đổi ngay 1 ly miễn phí trong đơn này</span>
                  </label>
                )}
              </div>
            )}
            {/* Unified Member / Neighbor Pass Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>Mã Thẻ Hàng Xóm (-12%) / Thành Viên (-10%)</span>
                </label>
                {passDiscountPct > 0 && (
                  <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                    Đang giảm -{passDiscountPct}%
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  value={memberPassCode}
                  onChange={(e) => setMemberPassCode(e.target.value)}
                  placeholder="VD: RN26-8821 hoặc RC26-1029"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 font-mono uppercase"
                />
                <button
                  type="button"
                  onClick={() => setMemberPassCode(memberPassCode === 'ROARNEIGHBOR12' ? '' : 'ROARNEIGHBOR12')}
                  className="px-2.5 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] font-semibold cursor-pointer whitespace-nowrap"
                >
                  {memberPassCode === 'ROARNEIGHBOR12' ? 'Gỡ thẻ' : 'Áp Hàng Xóm'}
                </button>
              </div>
            </div>

            {/* Rush-Hour Pre-Order Pickup Slot Selector */}
            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                <span>Hẹn giờ ghé lấy (không phải xếp hàng giờ cao điểm)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {pickupSlotOptions.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setPickupSlot(slot)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      pickupSlot === slot
                        ? 'bg-[#00552B] text-white'
                        : 'bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 text-[#1A1F1C] dark:text-[#F4F1EA]'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {/* Table-to-Table Treat (Mời Cà Phê Liên Bàn) */}
            <div className="rounded-xl border border-[#C6A667]/35 bg-[#FAF7F0] dark:bg-[#101914] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                      Mời Cà Phê Liên Bàn (Table-to-Table Treat)
                    </p>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F4F1EA]/65">
                      Gửi ly nước &amp; thiệp bất ngờ sang một bàn khác trong quán
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTreatEnabled((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    treatEnabled
                      ? 'bg-[#00552B] text-white'
                      : 'border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667]'
                  }`}
                >
                  {treatEnabled ? 'Đang bật' : 'Bật mời bàn'}
                </button>
              </div>

              {treatEnabled && (
                <div className="space-y-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1 text-[#202020]/75 dark:text-[#F4F1EA]/75">
                        Bàn nhận đồ uống
                      </label>
                      <select
                        value={treatTable}
                        onChange={(e) => setTreatTable(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-xs font-mono"
                      >
                        {['Bàn 01', 'Bàn 02', 'Bàn 03', 'Bàn 04', 'Bàn 05', 'Bàn 06', 'Bàn 07', 'Bàn 08', 'Bàn 09', 'Bàn 10', 'Quầy Bar'].map(
                          (tb) => (
                            <option key={tb} value={tb}>
                              {tb}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2 text-[11px] font-semibold cursor-pointer py-1.5 text-[#1A1F1C] dark:text-[#F4F1EA]">
                        <input
                          type="checkbox"
                          checked={treatAnonymous}
                          onChange={(e) => setTreatAnonymous(e.target.checked)}
                          className="accent-[#00552B]"
                        />
                        <span>Gửi ẩn danh bí mật</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-[#202020]/75 dark:text-[#F4F1EA]/75">
                      Lời nhắn kẹp trên ly
                    </label>
                    <input
                      value={treatMessage}
                      onChange={(e) => setTreatMessage(e.target.value)}
                      maxLength={120}
                      placeholder="Nhập lời chúc ngắn..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {[
                        'Chúc bạn một ngày nhiều năng lượng!',
                        'Gửi chút cà phê ngon cho deadline nhẹ nhàng',
                        'Mời bàn kế bên làm quen nhé!',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setTreatMessage(chip)}
                          className="text-[10px] px-2 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-medium cursor-pointer hover:opacity-80"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1">
                Ghi chú cho Barista (tùy chọn)
              </label>
              <input
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="VD: Mang đi, tách riêng ống hút giấy"
                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12"
              />
            </div>
            <div>
              <span className="block font-medium text-[#202020]/75 dark:text-[#F4F1EA]/75 mb-1.5">
                Phương thức thanh toán
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('vietqr')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    paymentMethod === 'vietqr'
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/15 dark:border-white/15 text-[#1A1F1C] dark:text-[#F4F1EA]'
                  }`}
                >
                  VietQR chuyển khoản
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    paymentMethod === 'cash'
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/15 dark:border-white/15 text-[#1A1F1C] dark:text-[#F4F1EA]'
                  }`}
                >
                  Tiền mặt tại quầy
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
            {cartSummary.passDiscountVnd > 0 && (
              <div className="flex items-center justify-between text-xs text-[#00552B] dark:text-[#C6A667] font-semibold">
                <span>Ưu đãi Quy Chế Thẻ ROAR (-{passDiscountPct}%)</span>
                <span className="tabular-nums">-{fmtVnd(cartSummary.passDiscountVnd)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm font-bold">
              <span>Tổng cộng</span>
              <span className="text-base text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {fmtVnd(cartSummary.totalVnd)}
              </span>
            </div>
            <button
              type="submit"
              disabled={cart.length === 0 || submitting}
              className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
            >
              {submitting ? 'Đang gửi đơn về quầy...' : `Gửi đơn tới quầy (${cartSummary.totalCups} ly)`}
            </button>
          </div>
        </form>
      </div>

      {/* Inline Drink Customization Modal */}
      {customizingDrink && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141E19] border border-[#202020]/15 dark:border-white/15 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">{customizingDrink.category}</p>
                <h3 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                  {customizingDrink.name_vi}
                </h3>
              </div>
              <span className="text-sm font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {fmtVnd(customizingDrink.sell_price_vnd)}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="font-semibold mb-1.5">Mức đá</p>
                <div className="grid grid-cols-2 gap-2">
                  {ICE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setIceLevel(opt)}
                      className={`py-2 px-3 rounded-lg border font-medium cursor-pointer ${
                        iceLevel === opt
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-semibold mb-1.5">Mức đường / sữa</p>
                <div className="grid grid-cols-2 gap-2">
                  {SUGAR_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSugarLevel(opt)}
                      className={`py-2 px-3 rounded-lg border font-medium cursor-pointer ${
                        sugarLevel === opt
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-semibold">Số lượng ly</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 rounded-lg border border-[#202020]/15 dark:border-white/15 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-mono font-bold tabular-nums">{customQty}</span>
                  <button
                    type="button"
                    onClick={() => setCustomQty((q) => Math.min(30, q + 1))}
                    className="w-8 h-8 rounded-lg border border-[#202020]/15 dark:border-white/15 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCustomizingDrink(null)}
                className="flex-1 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => addToCart(customizingDrink, iceLevel, sugarLevel, customQty)}
                className="flex-1 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
              >
                Thêm ({fmtVnd(customizingDrink.sell_price_vnd * customQty)})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
