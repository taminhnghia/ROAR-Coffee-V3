import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Banknote,
  CheckCircle2,
  Coffee,
  CreditCard,
  Minus,
  Monitor,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  formatDotNumber,
  printThermalCupStickers,
  printThermalOrderReceipt,
  type ThermalPaperFormat,
  VndNumberInput,
} from './fnbPrintUtils';
import {
  FNB_KDS_STORAGE_KEY,
  FNB_POS_DAILY_SYNC_KEY,
  type KdsTicket,
  type PosDailySyncPayload,
} from './FnbOpsExpansionPart8';

const VIETQR_BANKS = [
  { bin: 'VCB', name: 'Vietcombank' },
  { bin: 'TCB', name: 'Techcombank' },
  { bin: 'MB', name: 'MB Bank' },
  { bin: 'ACB', name: 'ACB' },
  { bin: 'BIDV', name: 'BIDV' },
  { bin: 'ICB', name: 'VietinBank' },
  { bin: 'VPB', name: 'VPBank' },
  { bin: 'TPB', name: 'TPBank' },
  { bin: 'VBA', name: 'Agribank' },
  { bin: 'STB', name: 'Sacombank' },
];

// ============================================================================
// TOOL 15: MINI BAR COUNTER POS + DYNAMIC VIETQR + THERMAL BILL & CUP STICKERS
// ============================================================================
interface PosMenuItem {
  id: string;
  name: string;
  category: 'Cà phê' | 'Trà' | 'Đá xay' | 'Khác';
  priceM: number;
  priceL: number;
}

interface PosCartLine {
  lineId: string;
  itemId: string;
  name: string;
  size: 'M' | 'L';
  unitPrice: number;
  qty: number;
  sugar: '0%' | '30%' | '50%' | '70%' | '100%';
  ice: 'Không đá' | 'Ít đá' | 'Vừa' | 'Nhiều đá';
  note: string;
}

interface PosOrderHistory {
  id: string;
  code: string;
  createdAt: string;
  cups: number;
  total: number;
  payment: 'cash' | 'vietqr';
}

const DEFAULT_POS_MENU: PosMenuItem[] = [
  { id: 'pm-1', name: 'Cà Phê Đen Đá Phin', category: 'Cà phê', priceM: 25000, priceL: 32000 },
  { id: 'pm-2', name: 'Cà Phê Sữa Đá ROAR', category: 'Cà phê', priceM: 29000, priceL: 36000 },
  { id: 'pm-3', name: 'Bạc Xỉu 3 Tầng', category: 'Cà phê', priceM: 35000, priceL: 42000 },
  { id: 'pm-4', name: 'Cà Phê Kem Muối', category: 'Cà phê', priceM: 39000, priceL: 46000 },
  { id: 'pm-5', name: 'Americano Đá', category: 'Cà phê', priceM: 32000, priceL: 39000 },
  { id: 'pm-6', name: 'Latte Nóng / Đá', category: 'Cà phê', priceM: 42000, priceL: 49000 },
  { id: 'pm-7', name: 'Cold Brew Cam Sả', category: 'Cà phê', priceM: 45000, priceL: 52000 },
  { id: 'pm-8', name: 'Trà Đào Cam Sả', category: 'Trà', priceM: 39000, priceL: 46000 },
  { id: 'pm-9', name: 'Trà Vải Nhài Mật Ong', category: 'Trà', priceM: 39000, priceL: 46000 },
  { id: 'pm-10', name: 'Cacao Đắk Lắk Đá', category: 'Đá xay', priceM: 42000, priceL: 49000 },
  { id: 'pm-11', name: 'Matcha Latte Kem Muối', category: 'Đá xay', priceM: 45000, priceL: 52000 },
  { id: 'pm-12', name: 'Croissant Bơ Pháp', category: 'Khác', priceM: 35000, priceL: 35000 },
];

const POS_STORAGE_KEY = 'roar_fnb_mini_pos_v1';

export const MiniBarPosTool: React.FC = () => {
  const [shopName, setShopName] = useState('ROAR COFFEE CORNER');
  const [bankBin, setBankBin] = useState('VCB');
  const [bankAccount, setBankAccount] = useState('1029384756');
  const [bankHolder, setBankHolder] = useState('NGUYEN VAN ROAR');
  const [menu, setMenu] = useState<PosMenuItem[]>(DEFAULT_POS_MENU);
  const [orders, setOrders] = useState<PosOrderHistory[]>([]);
  const [orderSeq, setOrderSeq] = useState(1);

  const [catFilter, setCatFilter] = useState<'Tất cả' | PosMenuItem['category']>('Tất cả');
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'vietqr'>('cash');
  const [cashReceived, setCashReceived] = useState(100000);
  const [receiptPaper, setReceiptPaper] = useState<ThermalPaperFormat>('k80');
  const [stickerPaper, setStickerPaper] = useState<'label50x30' | 'a4'>('label50x30');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState<PosMenuItem['category']>('Cà phê');
  const [newItemPriceM, setNewItemPriceM] = useState(35000);
  const [newItemPriceL, setNewItemPriceL] = useState(42000);
  const [lastOrderBanner, setLastOrderBanner] = useState<string>('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(POS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.shopName) setShopName(parsed.shopName);
      if (parsed.bankBin) setBankBin(parsed.bankBin);
      if (parsed.bankAccount) setBankAccount(parsed.bankAccount);
      if (parsed.bankHolder) setBankHolder(parsed.bankHolder);
      if (Array.isArray(parsed.menu) && parsed.menu.length > 0) setMenu(parsed.menu);
      if (Array.isArray(parsed.orders)) setOrders(parsed.orders);
      if (typeof parsed.orderSeq === 'number' && parsed.orderSeq > 0) setOrderSeq(parsed.orderSeq);
    } catch {
      // ignore storage read errors
    }
  }, []);

  const location = useLocation();
  const buildLocalPath = (target: string) => {
    if (location.pathname.startsWith('/en/') || location.pathname === '/en') return `/en${target}`;
    if (location.pathname.startsWith('/vi/') || location.pathname === '/vi') return `/vi${target}`;
    return target;
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(
        POS_STORAGE_KEY,
        JSON.stringify({ shopName, bankBin, bankAccount, bankHolder, menu, orders: orders.slice(0, 40), orderSeq })
      );
      const todayStr = new Date().toISOString().slice(0, 10);
      const todayList = orders.filter((o) => o.createdAt.startsWith(todayStr));
      const syncPayload: PosDailySyncPayload = {
        date: todayStr,
        orderCount: todayList.length,
        cupsCount: todayList.reduce((s, o) => s + o.cups, 0),
        cashTotal: todayList.filter((o) => o.payment === 'cash').reduce((s, o) => s + o.total, 0),
        vietqrTotal: todayList.filter((o) => o.payment === 'vietqr').reduce((s, o) => s + o.total, 0),
        totalRevenue: todayList.reduce((s, o) => s + o.total, 0),
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(FNB_POS_DAILY_SYNC_KEY, JSON.stringify(syncPayload));
    } catch {
      // ignore storage write errors
    }
  }, [shopName, bankBin, bankAccount, bankHolder, menu, orders, orderSeq]);

  const currentOrderCode = useMemo(() => `OD${String(orderSeq).padStart(3, '0')}`, [orderSeq]);
  const filteredMenu = useMemo(
    () => (catFilter === 'Tất cả' ? menu : menu.filter((m) => m.category === catFilter)),
    [menu, catFilter]
  );

  const subtotal = useMemo(() => cart.reduce((acc, l) => acc + l.unitPrice * l.qty, 0), [cart]);
  const totalPayable = Math.max(0, subtotal - discount);
  const totalCups = useMemo(() => cart.reduce((acc, l) => acc + l.qty, 0), [cart]);
  const changeDue = Math.max(0, cashReceived - totalPayable);

  const vietQrUrl = useMemo(() => {
    if (!bankAccount.trim() || totalPayable <= 0) return '';
    const info = encodeURIComponent(`${currentOrderCode} ${shopName}`.slice(0, 45));
    const accName = encodeURIComponent(bankHolder.trim() || shopName);
    return `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(bankAccount.trim())}-compact2.png?amount=${Math.round(totalPayable)}&addInfo=${info}&accountName=${accName}`;
  }, [bankBin, bankAccount, bankHolder, shopName, currentOrderCode, totalPayable]);

  const todayStats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayOrders = orders.filter((o) => o.createdAt.startsWith(todayStr));
    return {
      count: todayOrders.length,
      cups: todayOrders.reduce((s, o) => s + o.cups, 0),
      revenue: todayOrders.reduce((s, o) => s + o.total, 0),
    };
  }, [orders]);

  const addToOrder = (item: PosMenuItem, size: 'M' | 'L' = 'M') => {
    const unitPrice = size === 'L' ? item.priceL : item.priceM;
    setCart((prev) => [
      ...prev,
      {
        lineId: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: item.id,
        name: item.name,
        size,
        unitPrice,
        qty: 1,
        sugar: '70%',
        ice: 'Vừa',
        note: '',
      },
    ]);
  };

  const updateLine = (lineId: string, patch: Partial<PosCartLine>) => {
    setCart((prev) =>
      prev.map((l) => {
        if (l.lineId !== lineId) return l;
        const next = { ...l, ...patch };
        if (patch.size) {
          const src = menu.find((m) => m.id === l.itemId);
          if (src) next.unitPrice = patch.size === 'L' ? src.priceL : src.priceM;
        }
        return next;
      })
    );
  };

  const removeLine = (lineId: string) => setCart((prev) => prev.filter((l) => l.lineId !== lineId));

  const handlePrintReceipt = () => {
    if (cart.length === 0) return;
    printThermalOrderReceipt({
      format: receiptPaper,
      shopName: shopName.trim() || 'ROAR COFFEE',
      docTitle: 'HÓA ĐƠN BÁN HÀNG',
      docCode: currentOrderCode,
      metaLines: [
        { label: 'Thanh toán', value: paymentMode === 'vietqr' ? 'Chuyển khoản VietQR' : 'Tiền mặt' },
        { label: 'Số ly', value: `${totalCups} món` },
        ...(discount > 0 ? [{ label: 'Giảm giá', value: `-${formatDotNumber(discount)}đ` }] : []),
        ...(paymentMode === 'cash'
          ? [
              { label: 'Khách đưa', value: `${formatDotNumber(cashReceived)}đ` },
              { label: 'Tiền thối', value: `${formatDotNumber(changeDue)}đ` },
            ]
          : []),
      ],
      items: cart.map((l) => ({
        name: `${l.name} (${l.size})`,
        qtyText: `x${l.qty}`,
        totalText: `${formatDotNumber(l.unitPrice * l.qty)}đ`,
        note: `Đường ${l.sugar} · Đá ${l.ice}${l.note ? ` · ${l.note}` : ''}`,
      })),
      totalLabel: 'THANH TOÁN',
      totalValue: `${formatDotNumber(totalPayable)}đ`,
      footerNote: 'Cảm ơn Quý khách đã thưởng thức cà phê nguyên bản!',
    });
  };

  const handlePrintStickers = () => {
    if (cart.length === 0) return;
    const cups: Array<{
      drinkName: string;
      size: string;
      sugar: string;
      ice: string;
      note?: string;
      priceText: string;
      cupIndex: number;
      totalCups: number;
    }> = [];
    let idx = 0;
    cart.forEach((l) => {
      for (let i = 0; i < l.qty; i += 1) {
        idx += 1;
        cups.push({
          drinkName: l.name,
          size: l.size,
          sugar: l.sugar,
          ice: l.ice,
          note: l.note,
          priceText: `${formatDotNumber(l.unitPrice)}đ`,
          cupIndex: idx,
          totalCups,
        });
      }
    });
    printThermalCupStickers({
      format: stickerPaper,
      shopName: shopName.trim() || 'ROAR COFFEE',
      orderCode: currentOrderCode,
      cups,
    });
  };

  const handleCompleteOrder = (andPrint: boolean) => {
    if (cart.length === 0) return;
    if (andPrint) handlePrintReceipt();
    const record: PosOrderHistory = {
      id: `ord-${Date.now()}`,
      code: currentOrderCode,
      createdAt: new Date().toISOString(),
      cups: totalCups,
      total: totalPayable,
      payment: paymentMode,
    };

    // Auto-push ticket to Mini KDS Bar Queue for live bar preparation
    try {
      const kdsTicket: KdsTicket = {
        id: `kds-${Date.now()}`,
        code: currentOrderCode,
        createdAt: record.createdAt,
        payment: paymentMode,
        totalCups,
        totalVnd: totalPayable,
        status: 'pending',
        lines: cart.map((l) => ({
          name: l.name,
          size: l.size,
          qty: l.qty,
          sugar: l.sugar,
          ice: l.ice,
          note: l.note,
        })),
      };
      const existingRaw = window.localStorage.getItem(FNB_KDS_STORAGE_KEY);
      const existing: KdsTicket[] = existingRaw ? JSON.parse(existingRaw) : [];
      window.localStorage.setItem(
        FNB_KDS_STORAGE_KEY,
        JSON.stringify([kdsTicket, ...(Array.isArray(existing) ? existing : [])].slice(0, 50))
      );
      window.dispatchEvent(new CustomEvent('roar:kds-updated'));
    } catch {
      // ignore KDS push errors
    }

    setOrders((prev) => [record, ...prev]);
    setLastOrderBanner(
      `Đã chốt đơn #${currentOrderCode} (${totalCups} ly · ${formatDotNumber(totalPayable)}đ) & đẩy sang Màn hình Bar KDS`
    );
    setOrderSeq((n) => n + 1);
    setCart([]);
    setDiscount(0);
  };

  const handleAddCustomMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    setMenu((prev) => [
      {
        id: `pm-${Date.now()}`,
        name: newItemName.trim(),
        category: newItemCat,
        priceM: Math.max(5000, newItemPriceM),
        priceL: Math.max(newItemPriceM, newItemPriceL),
      },
      ...prev,
    ]);
    setNewItemName('');
    setShowAddMenu(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Shop + Today Summary Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
                <Receipt className="w-4 h-4" />
                Mini POS Quầy Bar &amp; In Tem Ly Nhiệt
              </h2>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                Chọn món nhanh cho xe take-away / quán mini, sinh VietQR động đúng tiền đơn, in bill K80/K58 và tem dán ly 50×30mm.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={buildLocalPath('/man-hinh-bar-kds')}
                className="px-3 py-1.5 rounded-lg border border-[#00552B]/25 bg-[#00552B]/8 text-[#00552B] dark:text-[#7CE0A3] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#00552B]/15 whitespace-nowrap"
              >
                <Monitor className="w-3.5 h-3.5" />
                Màn hình Bar KDS →
              </Link>
              <button
                type="button"
                onClick={() => setShowAddMenu((s) => !s)}
                className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#003D25] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddMenu ? 'Đóng thêm món' : 'Thêm món mới'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Tên quán trên hóa đơn"
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold"
            />
            <select
              value={bankBin}
              onChange={(e) => setBankBin(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {VIETQR_BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="Số tài khoản VietQR"
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
            />
            <input
              type="text"
              value={bankHolder}
              onChange={(e) => setBankHolder(e.target.value)}
              placeholder="Chủ tài khoản (không dấu)"
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] uppercase"
            />
          </div>

          {showAddMenu && (
            <form
              onSubmit={handleAddCustomMenuItem}
              className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs"
            >
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="Tên món mới..."
                className="sm:col-span-2 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19]"
              />
              <select
                value={newItemCat}
                onChange={(e) => setNewItemCat(e.target.value as PosMenuItem['category'])}
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19]"
              >
                <option value="Cà phê">Cà phê</option>
                <option value="Trà">Trà</option>
                <option value="Đá xay">Đá xay</option>
                <option value="Khác">Khác</option>
              </select>
              <VndNumberInput
                value={newItemPriceM}
                onChangeValue={setNewItemPriceM}
                placeholder="Giá size M"
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-[#00552B] text-white font-bold hover:bg-[#003D25] cursor-pointer"
              >
                Lưu món
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#003D25] text-white p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#E6C987] font-semibold">
            <span>DOANH THU QUẦY HÔM NAY</span>
            <span className="font-mono">Đơn tiếp: #{currentOrderCode}</span>
          </div>
          <div className="text-2xl font-mono font-bold tabular-nums text-white">
            {formatDotNumber(todayStats.revenue)} đ
          </div>
          <div className="flex items-center justify-between text-xs text-white/80 font-mono tabular-nums">
            <span>{todayStats.count} đơn đã chốt</span>
            <span>·</span>
            <span>{todayStats.cups} ly bán ra</span>
          </div>
        </div>
      </div>

      {lastOrderBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/30 border border-[#00552B]/25 text-xs font-semibold text-[#003D25] dark:text-[#6EE7A8] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {lastOrderBanner}
          </span>
          <button type="button" onClick={() => setLastOrderBanner('')} className="text-[11px] underline cursor-pointer">
            Ẩn
          </button>
        </div>
      )}

      {/* Main Split: Left Menu Grid | Right Active Order Ticket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Menu Selection Grid */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['Tất cả', 'Cà phê', 'Trà', 'Đá xay', 'Khác'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    catFilter === cat
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-white/8 text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#00552B]/10'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 font-mono tabular-nums">
              {filteredMenu.length} món
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filteredMenu.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF]/60 dark:bg-[#0E1512] p-3 flex flex-col justify-between gap-2 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
              >
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {item.category}
                  </div>
                  <div className="text-xs font-bold text-[#202020] dark:text-white leading-snug mt-0.5">
                    {item.name}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => addToOrder(item, 'M')}
                    className="py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/15 hover:bg-[#00552B] hover:text-white text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer"
                  >
                    M · {Math.round(item.priceM / 1000)}k
                  </button>
                  <button
                    type="button"
                    onClick={() => addToOrder(item, 'L')}
                    className="py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/15 hover:bg-[#C6A667] hover:text-[#111111] text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer"
                  >
                    L · {Math.round(item.priceL / 1000)}k
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active POS Order Ticket & Checkout */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[#202020]/10 dark:border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <h3 className="text-sm font-bold">Đơn hàng #{currentOrderCode}</h3>
              <span className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-bold">
                ({totalCups} ly)
              </span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Xóa đơn
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 space-y-1.5">
              <Coffee className="w-7 h-7 mx-auto opacity-40" />
              <p>Chạm vào Size M hoặc L bên trái để thêm món vào đơn.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {cart.map((line) => (
                <div
                  key={line.lineId}
                  className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {line.name} <span className="text-[#00552B] dark:text-[#C6A667]">({line.size})</span>
                      </p>
                      <p className="text-[11px] font-mono font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatDotNumber(line.unitPrice * line.qty)} đ
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          line.qty > 1 ? updateLine(line.lineId, { qty: line.qty - 1 }) : removeLine(line.lineId)
                        }
                        className="w-6 h-6 rounded-md bg-white dark:bg-[#16221C] border border-[#202020]/15 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-mono font-bold tabular-nums">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateLine(line.lineId, { qty: line.qty + 1 })}
                        className="w-6 h-6 rounded-md bg-white dark:bg-[#16221C] border border-[#202020]/15 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeLine(line.lineId)}
                        className="p-1 text-red-500/70 hover:text-red-600 cursor-pointer"
                        aria-label="Xóa món"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Cup Options (Sugar / Ice / Note) */}
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <select
                      value={line.sugar}
                      onChange={(e) => updateLine(line.lineId, { sugar: e.target.value as PosCartLine['sugar'] })}
                      className="px-1.5 py-1 rounded-md border border-[#202020]/12 dark:border-white/12 bg-white dark:bg-[#131F19]"
                    >
                      {(['0%', '30%', '50%', '70%', '100%'] as const).map((s) => (
                        <option key={s} value={s}>
                          Đường {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={line.ice}
                      onChange={(e) => updateLine(line.lineId, { ice: e.target.value as PosCartLine['ice'] })}
                      className="px-1.5 py-1 rounded-md border border-[#202020]/12 dark:border-white/12 bg-white dark:bg-[#131F19]"
                    >
                      {(['Không đá', 'Ít đá', 'Vừa', 'Nhiều đá'] as const).map((ic) => (
                        <option key={ic} value={ic}>
                          {ic}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={line.note}
                      onChange={(e) => updateLine(line.lineId, { note: e.target.value })}
                      placeholder="Ghi chú..."
                      className="px-2 py-1 rounded-md border border-[#202020]/12 dark:border-white/12 bg-white dark:bg-[#131F19]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Totals & Payment */}
          <div className="border-t border-[#202020]/10 dark:border-white/10 pt-3 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">Giảm giá đơn (đ)</span>
              <VndNumberInput
                value={discount}
                onChangeValue={setDiscount}
                className="w-32 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-right font-mono font-semibold"
              />
            </div>

            <div className="flex items-center justify-between text-base font-bold text-[#003D25] dark:text-[#E6C987]">
              <span>TỔNG THU</span>
              <span className="font-mono tabular-nums">{formatDotNumber(totalPayable)} đ</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMode('cash')}
                className={`py-2 px-3 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  paymentMode === 'cash'
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-[#F8F5EF] dark:bg-white/5 border-[#202020]/12 dark:border-white/12'
                }`}
              >
                <Banknote className="w-4 h-4" /> Tiền mặt
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('vietqr')}
                className={`py-2 px-3 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  paymentMode === 'vietqr'
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-[#F8F5EF] dark:bg-white/5 border-[#202020]/12 dark:border-white/12'
                }`}
              >
                <QrCode className="w-4 h-4" /> VietQR động
              </button>
            </div>

            {paymentMode === 'cash' ? (
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">Khách đưa</span>
                  <VndNumberInput
                    value={cashReceived}
                    onChangeValue={setCashReceived}
                    className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-right font-mono font-bold"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {[50000, 100000, 200000, 500000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setCashReceived(v)}
                      className="px-2 py-1 rounded-md bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 font-mono text-[11px] hover:border-[#00552B] cursor-pointer"
                    >
                      {formatDotNumber(v)}
                    </button>
                  ))}
                  {totalPayable > 0 && (
                    <button
                      type="button"
                      onClick={() => setCashReceived(totalPayable)}
                      className="px-2 py-1 rounded-md bg-[#C6A667]/20 text-[#003D25] dark:text-[#E6C987] font-semibold text-[11px] cursor-pointer"
                    >
                      Đưa đủ
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#202020]/10 dark:border-white/10 font-bold">
                  <span>Tiền thối lại</span>
                  <span className="font-mono text-sm text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                    {formatDotNumber(changeDue)} đ
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] text-center space-y-2">
                {vietQrUrl ? (
                  <>
                    <img
                      src={vietQrUrl}
                      alt="VietQR thanh toán đơn"
                      referrerPolicy="no-referrer"
                      className="w-44 h-44 mx-auto rounded-lg border border-[#202020]/10 bg-white object-contain"
                    />
                    <p className="text-[11px] font-mono text-[#202020]/70 dark:text-[#F1EFEA]/70">
                      Quét đúng {formatDotNumber(totalPayable)}đ · ND: {currentOrderCode}
                    </p>
                  </>
                ) : (
                  <p className="text-xs opacity-65 py-4">Thêm món và nhập STK phía trên để hiện mã VietQR động.</p>
                )}
              </div>
            )}

            {/* Thermal Printer Format Controls */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase opacity-65">Khổ in hóa đơn</label>
                <select
                  value={receiptPaper}
                  onChange={(e) => setReceiptPaper(e.target.value as ThermalPaperFormat)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                >
                  <option value="k80">Máy in nhiệt K80 (80mm)</option>
                  <option value="k58">Máy in nhiệt K58 (58mm)</option>
                  <option value="a4">Khổ A4 văn phòng</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase opacity-65">Khổ in tem dán ly</label>
                <select
                  value={stickerPaper}
                  onChange={(e) => setStickerPaper(e.target.value as 'label50x30' | 'a4')}
                  className="w-full px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                >
                  <option value="label50x30">Tem nhiệt 50×30mm</option>
                  <option value="a4">Tờ A4 cắt tem</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handlePrintStickers}
                className="py-2.5 px-3 rounded-xl border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#E6C987] font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#00552B]/8 disabled:opacity-40 cursor-pointer"
              >
                <Tag className="w-4 h-4" /> In Tem Ly
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => handleCompleteOrder(true)}
                className="py-2.5 px-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#E6C987]" /> Chốt &amp; In Bill
              </button>
            </div>
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => handleCompleteOrder(false)}
              className="w-full py-2 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] font-bold disabled:opacity-40 cursor-pointer"
            >
              Chốt đơn nhanh (không cần in)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 16: CASH DRAWER COUNT & END-OF-SHIFT RECONCILIATION
// ============================================================================
const VND_DENOMS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000] as const;
const CASH_STORAGE_KEY = 'roar_fnb_cash_drawer_v1';

interface CashHandoverRecord {
  id: string;
  dateTime: string;
  shiftName: string;
  cashier: string;
  actualCash: number;
  expectedCash: number;
  diff: number;
  totalShiftRevenue: number;
}

export const CashDrawerReconcileTool: React.FC = () => {
  const [shopName, setShopName] = useState('ROAR COFFEE CORNER');
  const [shiftName, setShiftName] = useState('Ca Sáng (06:30 – 14:30)');
  const [cashier, setCashier] = useState('Nguyễn Minh Anh');
  const [paper, setPaper] = useState<ThermalPaperFormat>('k80');

  const [counts, setCounts] = useState<Record<number, number>>({
    500000: 2,
    200000: 4,
    100000: 6,
    50000: 8,
    20000: 10,
    10000: 12,
    5000: 8,
    2000: 10,
    1000: 10,
  });

  const [openingFloat, setOpeningFloat] = useState(1000000);
  const [posCashSales, setPosCashSales] = useState(2350000);
  const [bankTransferSales, setBankTransferSales] = useState(1850000);
  const [deliveryAppSales, setDeliveryAppSales] = useState(920000);
  const [pettyCashOut, setPettyCashOut] = useState(180000);
  const [pettyNote, setPettyNote] = useState('Mua đá bi 60k, sữa tươi 120k');
  const [history, setHistory] = useState<CashHandoverRecord[]>([]);
  const [syncNotice, setSyncNotice] = useState<string>('');

  const handleSyncFromMiniPos = () => {
    try {
      const raw = window.localStorage.getItem(FNB_POS_DAILY_SYNC_KEY);
      if (!raw) {
        setSyncNotice('Chưa có dữ liệu đơn hàng Mini POS hôm nay. Hãy chốt ít nhất 1 đơn ở Mini POS trước.');
        return;
      }
      const payload = JSON.parse(raw) as PosDailySyncPayload;
      if (!payload || payload.orderCount <= 0) {
        setSyncNotice('Hôm nay chưa có đơn hàng nào được chốt trên Mini POS.');
        return;
      }
      setPosCashSales(payload.cashTotal);
      setBankTransferSales(payload.vietqrTotal);
      setSyncNotice(
        `Đã đồng bộ ${payload.orderCount} đơn (${payload.cupsCount} ly) từ Mini POS ngày ${payload.date}: Tiền mặt ${formatDotNumber(payload.cashTotal)}đ · VietQR ${formatDotNumber(payload.vietqrTotal)}đ.`
      );
    } catch {
      setSyncNotice('Không thể đọc dữ liệu đồng bộ Mini POS.');
    }
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CASH_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.shopName) setShopName(parsed.shopName);
      if (Array.isArray(parsed.history)) setHistory(parsed.history);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CASH_STORAGE_KEY, JSON.stringify({ shopName, history: history.slice(0, 30) }));
    } catch {
      // ignore
    }
  }, [shopName, history]);

  const actualCash = useMemo(
    () => VND_DENOMS.reduce((sum, d) => sum + d * (counts[d] || 0), 0),
    [counts]
  );
  const expectedCash = openingFloat + posCashSales - pettyCashOut;
  const diff = actualCash - expectedCash;
  const totalShiftRevenue = posCashSales + bankTransferSales + deliveryAppSales;

  const updateCount = (denom: number, next: number) => {
    setCounts((prev) => ({ ...prev, [denom]: Math.max(0, Math.floor(next || 0)) }));
  };

  const handleSaveAndPrint = (shouldPrint: boolean) => {
    const rec: CashHandoverRecord = {
      id: `cash-${Date.now()}`,
      dateTime: new Date().toLocaleString('vi-VN'),
      shiftName,
      cashier,
      actualCash,
      expectedCash,
      diff,
      totalShiftRevenue,
    };
    setHistory((prev) => [rec, ...prev]);

    if (shouldPrint) {
      const denomItems = VND_DENOMS.filter((d) => (counts[d] || 0) > 0).map((d) => ({
        name: `Tờ ${formatDotNumber(d)}đ`,
        qtyText: `x${counts[d]}`,
        totalText: `${formatDotNumber(d * (counts[d] || 0))}đ`,
      }));
      printThermalOrderReceipt({
        format: paper,
        shopName: shopName.trim() || 'ROAR COFFEE',
        docTitle: 'PHIẾU KIỂM KÉT & CHỐT CA',
        metaLines: [
          { label: 'Ca làm việc', value: shiftName },
          { label: 'Thu ngân', value: cashier },
          { label: 'Quỹ đầu ca', value: `${formatDotNumber(openingFloat)}đ` },
          { label: 'Doanh thu TM', value: `${formatDotNumber(posCashSales)}đ` },
          { label: 'Chi trong ca', value: `-${formatDotNumber(pettyCashOut)}đ` },
          { label: 'Chuyển khoản', value: `${formatDotNumber(bankTransferSales)}đ` },
          { label: 'App giao hàng', value: `${formatDotNumber(deliveryAppSales)}đ` },
          { label: 'Tiền mặt lý thuyết', value: `${formatDotNumber(expectedCash)}đ` },
          {
            label: 'Chênh lệch két',
            value: diff === 0 ? 'KHỚP 100%' : `${diff > 0 ? '+' : ''}${formatDotNumber(diff)}đ`,
          },
        ],
        items: denomItems,
        totalLabel: 'TIỀN MẶT THỰC ĐẾM',
        totalValue: `${formatDotNumber(actualCash)}đ`,
        footerNote: `Ghi chú chi: ${pettyNote || 'Không'} | Chữ ký Giao ca: ________  Nhận ca: ________`,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
              <Wallet className="w-4 h-4" />
              Kiểm Đếm Két Tiền &amp; Chốt Ca Cuối Ngày
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              Đếm nhanh từng mệnh giá tiền mặt trong két, đối soát lệch thừa/thiếu với POS và in phiếu chốt ca nhiệt K80/K58.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncFromMiniPos}
              className="px-3 py-2 rounded-xl border border-[#00552B]/25 bg-[#00552B]/8 hover:bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A3] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Lấy doanh thu từ Mini POS
            </button>
            <select
              value={paper}
              onChange={(e) => setPaper(e.target.value as ThermalPaperFormat)}
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
            >
              <option value="k80">In nhiệt K80</option>
              <option value="k58">In nhiệt K58</option>
              <option value="a4">In khung A4</option>
            </select>
            <button
              type="button"
              onClick={() => handleSaveAndPrint(true)}
              className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#E6C987]" /> Lưu &amp; In Phiếu Chốt Ca
            </button>
          </div>
        </div>

        {syncNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#00552B]/8 dark:bg-[#00552B]/20 border border-[#00552B]/20 text-xs text-[#003D25] dark:text-[#D9EFE2] flex items-center justify-between gap-2">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice('')}
              className="text-[11px] font-bold opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1 opacity-75">Tên quán</label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 opacity-75">Ca làm việc</label>
            <input
              type="text"
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 opacity-75">Thu ngân giao ca</label>
            <input
              type="text"
              value={cashier}
              onChange={(e) => setCashier(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
          {/* Denomination Counter */}
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                1. Đếm tờ tiền mặt trong két
              </h3>
              <button
                type="button"
                onClick={() => setCounts(Object.fromEntries(VND_DENOMS.map((d) => [d, 0])))}
                className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-red-500 cursor-pointer"
              >
                Đặt lại 0
              </button>
            </div>
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 rounded-xl border border-[#202020]/12 dark:border-white/12 overflow-hidden">
              {VND_DENOMS.map((d) => {
                const qty = counts[d] || 0;
                return (
                  <div
                    key={d}
                    className="px-3 py-2 bg-[#F8F5EF]/60 dark:bg-[#0E1512] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-mono font-bold tabular-nums w-24 text-[#003D25] dark:text-[#E6C987]">
                      {formatDotNumber(d)} đ
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCount(d, qty - 1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) => updateCount(d, Number(e.target.value))}
                        className="w-16 text-center py-1 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => updateCount(d, qty + 1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-right w-28">
                      {formatDotNumber(d * qty)} đ
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Shift Numbers & Reconciliation */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              2. Số liệu hệ thống &amp; Đối soát
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span>Tiền quỹ lẻ đầu ca (+)</span>
                <VndNumberInput
                  value={openingFloat}
                  onChangeValue={setOpeningFloat}
                  className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-right font-mono font-semibold"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Doanh thu tiền mặt POS (+)</span>
                <VndNumberInput
                  value={posCashSales}
                  onChangeValue={setPosCashSales}
                  className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-right font-mono font-semibold"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Chi tiền mặt trong ca (-)</span>
                <VndNumberInput
                  value={pettyCashOut}
                  onChangeValue={setPettyCashOut}
                  className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-right font-mono font-semibold"
                />
              </div>
              <input
                type="text"
                value={pettyNote}
                onChange={(e) => setPettyNote(e.target.value)}
                placeholder="Ghi chú khoản chi trong ca (mua đá, sữa...)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <div className="border-t border-[#202020]/10 dark:border-white/10 pt-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 opacity-60" /> Chuyển khoản / VietQR
                  </span>
                  <VndNumberInput
                    value={bankTransferSales}
                    onChangeValue={setBankTransferSales}
                    className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-right font-mono font-semibold"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>GrabFood / ShopeeFood</span>
                  <VndNumberInput
                    value={deliveryAppSales}
                    onChangeValue={setDeliveryAppSales}
                    className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-right font-mono font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Result Card */}
            <div className="rounded-xl p-4 bg-[#003D25] text-white space-y-2.5">
              <div className="flex justify-between text-xs text-white/80">
                <span>Tiền mặt thực đếm</span>
                <span className="font-mono font-bold tabular-nums text-white">{formatDotNumber(actualCash)} đ</span>
              </div>
              <div className="flex justify-between text-xs text-white/80">
                <span>Tiền mặt lý thuyết phải có</span>
                <span className="font-mono font-bold tabular-nums text-white">{formatDotNumber(expectedCash)} đ</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-white/15">
                <span className="text-xs font-semibold">CHÊNH LỆCH KÉT</span>
                <span
                  className={`font-mono text-base font-extrabold tabular-nums ${
                    diff === 0 ? 'text-[#6EE7A8]' : diff > 0 ? 'text-[#FDE047]' : 'text-red-300'
                  }`}
                >
                  {diff === 0
                    ? 'KHỚP 100% (0đ)'
                    : `${diff > 0 ? 'THỪA +' : 'THIẾU '}${formatDotNumber(diff)} đ`}
                </span>
              </div>
              <div className="flex justify-between text-xs text-[#E6C987] pt-1 border-t border-white/15">
                <span>Tổng doanh thu toàn ca (TM + CK + App)</span>
                <span className="font-mono font-bold tabular-nums">{formatDotNumber(totalShiftRevenue)} đ</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSaveAndPrint(false)}
              className="w-full py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] font-bold text-xs cursor-pointer"
            >
              Lưu lịch sử chốt ca vào sổ
            </button>
          </div>
        </div>
      </div>

      {/* Handover History */}
      {history.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            Lịch sử chốt két gần đây ({history.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#202020]/10 dark:border-white/10 text-left opacity-65">
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Ca / Thu ngân</th>
                  <th className="py-2 pr-3 text-right">Thực đếm</th>
                  <th className="py-2 pr-3 text-right">Chênh lệch</th>
                  <th className="py-2 text-right">Tổng DT ca</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                {history.slice(0, 8).map((h) => (
                  <tr key={h.id}>
                    <td className="py-2 pr-3 font-mono whitespace-nowrap">{h.dateTime}</td>
                    <td className="py-2 pr-3">
                      <span className="font-semibold">{h.shiftName}</span> · {h.cashier}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{formatDotNumber(h.actualCash)}đ</td>
                    <td
                      className={`py-2 pr-3 text-right font-mono font-bold tabular-nums ${
                        h.diff === 0 ? 'text-emerald-600 dark:text-emerald-400' : h.diff > 0 ? 'text-amber-600' : 'text-red-600'
                      }`}
                    >
                      {h.diff > 0 ? '+' : ''}
                      {formatDotNumber(h.diff)}đ
                    </td>
                    <td className="py-2 text-right font-mono font-semibold tabular-nums">
                      {formatDotNumber(h.totalShiftRevenue)}đ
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
