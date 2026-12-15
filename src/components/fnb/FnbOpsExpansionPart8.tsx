import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coffee,
  Download,
  FileText,
  Monitor,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Truck,
  Volume2,
  Zap,
} from 'lucide-react';
import { escapeHtml, formatDotNumber, printIsolatedHtml, VndNumberInput } from './fnbPrintUtils';

export const FNB_KDS_STORAGE_KEY = 'roar_fnb_kds_queue_v1';
export const FNB_POS_DAILY_SYNC_KEY = 'roar_fnb_pos_daily_sync_v1';
export const FNB_UTILITY_SYNC_KEY = 'roar_fnb_utility_sync_v1';

export interface KdsTicketLine {
  name: string;
  size: string;
  qty: number;
  sugar: string;
  ice: string;
  note?: string;
}

export interface KdsTicket {
  id: string;
  code: string;
  createdAt: string;
  payment: 'cash' | 'vietqr';
  totalCups: number;
  totalVnd: number;
  status: 'pending' | 'preparing' | 'ready' | 'served';
  lines: KdsTicketLine[];
}

export interface PosDailySyncPayload {
  date: string;
  cashTotal: number;
  vietqrTotal: number;
  totalRevenue: number;
  orderCount: number;
  cupsCount: number;
  updatedAt: string;
}

export interface UtilitySyncPayload {
  monthlyElectricityVnd: number;
  monthlyWaterIceVnd: number;
  monthlyDepreciationVnd: number;
  totalHiddenOverheadVnd: number;
  updatedAt: string;
}

function buildLocalizedPath(pathname: string, targetPath: string): string {
  if (pathname.startsWith('/en/') || pathname === '/en') return `/en${targetPath}`;
  if (pathname.startsWith('/vi/') || pathname === '/vi') return `/vi${targetPath}`;
  return targetPath;
}

function playBarBellDing() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.58);
  } catch {
    // ignore audio block
  }
}

// ============================================================================
// TOOL 19: MINI KDS BAR QUEUE & CUSTOMER PICKUP BOARD (LINKED LIVE TO MINI POS)
// ============================================================================
const SEED_KDS_TICKETS: KdsTicket[] = [
  {
    id: 'kds-demo-1',
    code: 'OD001',
    createdAt: new Date(Date.now() - 3 * 60000).toISOString(),
    payment: 'vietqr',
    totalCups: 2,
    totalVnd: 74000,
    status: 'preparing',
    lines: [
      { name: 'Cà phê Sữa Đá ROAR', size: 'L', qty: 1, sugar: '70%', ice: 'Vừa' },
      { name: 'Cà phê Kem Muối', size: 'M', qty: 1, sugar: '50%', ice: 'Ít đá', note: 'Tách kem riêng' },
    ],
  },
  {
    id: 'kds-demo-2',
    code: 'OD002',
    createdAt: new Date(Date.now() - 60000).toISOString(),
    payment: 'cash',
    totalCups: 1,
    totalVnd: 45000,
    status: 'pending',
    lines: [{ name: 'Cold Brew Cam Sả', size: 'L', qty: 1, sugar: '50%', ice: 'Vừa' }],
  },
];

export const MiniKdsBarQueueTool: React.FC = () => {
  const { pathname } = useLocation();
  const [tickets, setTickets] = useState<KdsTicket[]>([]);
  const [pickupBoardMode, setPickupBoardMode] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());
  const [quickDrink, setQuickDrink] = useState('Phin Sữa Đá ROAR');
  const [quickNote, setQuickNote] = useState('Ít đường · Đá vừa');

  const loadTickets = () => {
    try {
      const raw = window.localStorage.getItem(FNB_KDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setTickets(parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    setTickets(SEED_KDS_TICKETS);
  };

  useEffect(() => {
    loadTickets();
    const onStorage = (e: StorageEvent) => {
      if (e.key === FNB_KDS_STORAGE_KEY) loadTickets();
    };
    const onCustom = () => loadTickets();
    window.addEventListener('storage', onStorage);
    window.addEventListener('roar:kds-updated', onCustom);
    const tick = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('roar:kds-updated', onCustom);
      window.clearInterval(tick);
    };
  }, []);

  const persist = (next: KdsTicket[]) => {
    setTickets(next);
    try {
      window.localStorage.setItem(FNB_KDS_STORAGE_KEY, JSON.stringify(next.slice(0, 60)));
    } catch {
      // ignore
    }
  };

  const advanceTicket = (id: string, nextStatus: KdsTicket['status']) => {
    if (nextStatus === 'ready' && soundOn) playBarBellDing();
    persist(tickets.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
  };

  const addQuickTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDrink.trim()) return;
    const seq = tickets.length + 1;
    const ticket: KdsTicket = {
      id: `kds-${Date.now()}`,
      code: `BAR${String(seq).padStart(2, '0')}`,
      createdAt: new Date().toISOString(),
      payment: 'cash',
      totalCups: 1,
      totalVnd: 35000,
      status: 'pending',
      lines: [{ name: quickDrink.trim(), size: 'M', qty: 1, sugar: '70%', ice: 'Vừa', note: quickNote.trim() }],
    };
    persist([ticket, ...tickets]);
  };

  const pendingList = tickets.filter((t) => t.status === 'pending');
  const preparingList = tickets.filter((t) => t.status === 'preparing');
  const readyList = tickets.filter((t) => t.status === 'ready');
  const servedCount = tickets.filter((t) => t.status === 'served').length;

  const elapsedMins = (iso: string) => Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link
            to={buildLocalizedPath(pathname, '/mini-pos-quay-bar')}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Coffee className="w-3.5 h-3.5" /> Mở Mini POS Quầy Bar
          </Link>
          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
            Chờ: {pendingList.length} · Đang pha: {preparingList.length} · Gọi số: {readyList.length} · Đã giao: {servedCount}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className={`px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              soundOn ? 'border-[#00552B] text-[#00552B] dark:text-[#C6A667]' : 'border-[#202020]/20 text-[#202020]/50'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" /> {soundOn ? 'Chuông gọi: BẬT' : 'Chuông: TẮT'}
          </button>
          <button
            type="button"
            onClick={() => setPickupBoardMode((m) => !m)}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              pickupBoardMode
                ? 'bg-[#C6A667] text-[#111111]'
                : 'bg-[#003D25] text-[#C6A667] hover:bg-[#00552B]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" /> {pickupBoardMode ? 'Về màn hình Barista' : 'Chế độ Bảng Gọi Số Khách'}
          </button>
          <button
            type="button"
            onClick={() => persist(tickets.filter((t) => t.status !== 'served'))}
            className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-red-500 text-xs font-semibold cursor-pointer"
          >
            Dọn đơn đã giao
          </button>
        </div>
      </div>

      {pickupBoardMode ? (
        /* Customer-Facing Pickup Number TV / iPad Board */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-[#111B16] border border-white/15 p-6 text-white space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/70 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C6A667]" /> Đang pha chế ({pendingList.length + preparingList.length})
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {[...preparingList, ...pendingList].map((t) => (
                <div key={t.id} className="p-4 rounded-xl bg-white/8 border border-white/10 text-center">
                  <div className="text-2xl font-mono font-bold text-white">{t.code}</div>
                  <div className="text-[11px] text-white/60 mt-0.5">{t.totalCups} ly</div>
                </div>
              ))}
              {pendingList.length + preparingList.length === 0 && (
                <p className="col-span-full text-sm text-white/50 py-8 text-center">Hiện không có đơn chờ.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#003D25] to-[#00552B] border border-[#C6A667]/40 p-6 text-white space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-[#C6A667] flex items-center gap-2">
              <Bell className="w-4 h-4" /> Mời Quý khách nhận đồ ({readyList.length})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {readyList.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => advanceTicket(t.id, 'served')}
                  className="p-5 rounded-xl bg-[#C6A667] text-[#111111] text-center shadow-lg hover:bg-[#d5b578] cursor-pointer"
                >
                  <div className="text-3xl font-mono font-black">{t.code}</div>
                  <div className="text-[11px] font-bold mt-1">Chạm khi đã giao</div>
                </button>
              ))}
              {readyList.length === 0 && (
                <p className="col-span-full text-sm text-white/70 py-8 text-center">Chưa có đơn chờ nhận tại quầy.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* 3-Column Barista KDS Board */
        <>
          <form onSubmit={addQuickTicket} className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667]">Thêm nhanh phiếu Bar:</span>
            <input
              type="text"
              value={quickDrink}
              onChange={(e) => setQuickDrink(e.target.value)}
              placeholder="Tên món..."
              className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131F19] border border-[#202020]/15 dark:border-white/15"
            />
            <input
              type="text"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="Ghi chú đường/đá..."
              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131F19] border border-[#202020]/15 dark:border-white/15"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Đẩy vào hàng chờ
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              {
                key: 'pending' as const,
                title: `1. Chờ pha (${pendingList.length})`,
                badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
                items: pendingList,
                ctaLabel: 'Bắt đầu pha →',
                nextStatus: 'preparing' as const,
              },
              {
                key: 'preparing' as const,
                title: `2. Đang pha chế (${preparingList.length})`,
                badgeClass: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
                items: preparingList,
                ctaLabel: 'Xong · Gọi số khách',
                nextStatus: 'ready' as const,
              },
              {
                key: 'ready' as const,
                title: `3. Sẵn sàng nhận món (${readyList.length})`,
                badgeClass: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
                items: readyList,
                ctaLabel: 'Đã trao khách ✓',
                nextStatus: 'served' as const,
              },
            ].map((col) => (
              <div key={col.key} className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${col.badgeClass}`}>{col.title}</span>
                </div>

                {col.items.length === 0 ? (
                  <p className="text-xs text-[#202020]/50 dark:text-[#F1EFEA]/50 py-10 text-center">Trống</p>
                ) : (
                  <div className="space-y-3">
                    {col.items.map((t) => {
                      const mins = elapsedMins(t.createdAt);
                      const isLate = mins >= 5 && col.key !== 'ready';
                      return (
                        <div
                          key={t.id}
                          className={`rounded-xl border p-3.5 space-y-2.5 ${
                            isLate
                              ? 'border-red-400 bg-red-50/60 dark:bg-red-950/25'
                              : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF]/70 dark:bg-[#0E1512]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-base font-black text-[#00552B] dark:text-[#C6A667]">
                              #{t.code}
                            </span>
                            <span className={`text-[11px] font-mono font-bold ${isLate ? 'text-red-600' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                              {mins} phút trước · {t.totalCups} ly
                            </span>
                          </div>
                          <ul className="space-y-1.5 text-xs">
                            {t.lines.map((ln, idx) => (
                              <li key={idx} className="border-l-2 border-[#00552B] dark:border-[#C6A667] pl-2">
                                <div className="font-bold">
                                  {ln.qty}x {ln.name} ({ln.size})
                                </div>
                                <div className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                                  Đường {ln.sugar} · Đá {ln.ice}
                                  {ln.note ? ` · ${ln.note}` : ''}
                                </div>
                              </li>
                            ))}
                          </ul>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => advanceTicket(t.id, col.nextStatus)}
                              className="flex-1 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                            >
                              {col.ctaLabel}
                            </button>
                            <button
                              type="button"
                              onClick={() => persist(tickets.filter((x) => x.id !== t.id))}
                              aria-label="Xóa phiếu"
                              className="p-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-red-500 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// TOOL 20: SUPPLIER PO & PAYABLES TRACKER
// ============================================================================
interface SupplierInvoice {
  id: string;
  supplier: string;
  category: 'Cà phê hạt' | 'Sữa & Kem' | 'Ly & Bao bì' | 'Đá viên' | 'Syrup & Trà' | 'Khác';
  itemsSummary: string;
  amountVnd: number;
  invoiceDate: string;
  dueDate: string;
  paid: boolean;
}

const SUPPLIER_STORAGE_KEY = 'roar_fnb_supplier_payables_v1';

const DEFAULT_INVOICES: SupplierInvoice[] = [
  {
    id: 'inv-1',
    supplier: 'ROAR COFFEE® Roastery',
    category: 'Cà phê hạt',
    itemsSummary: '15kg Espresso Gold + 5kg Phin Sư Tử',
    amountVnd: 5600000,
    invoiceDate: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    paid: false,
  },
  {
    id: 'inv-2',
    supplier: 'Đại lý Sữa Dalatmilk & Rich’s',
    category: 'Sữa & Kem',
    itemsSummary: '4 thùng sữa tươi không đường + 6 hộp kem béo',
    amountVnd: 2480000,
    invoiceDate: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10),
    dueDate: new Date(Date.now() - 1 * 86400000).toISOString().slice(0, 10),
    paid: false,
  },
  {
    id: 'inv-3',
    supplier: 'Xưởng In Ly Nhựa & Ống Hút',
    category: 'Ly & Bao bì',
    itemsSummary: '1.000 ly PP 500ml + 1.000 nắp cầu + túi chữ T',
    amountVnd: 1650000,
    invoiceDate: new Date(Date.now() - 8 * 86400000).toISOString().slice(0, 10),
    dueDate: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
    paid: true,
  },
];

export const SupplierPayablesTool: React.FC = () => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [invoices, setInvoices] = useState<SupplierInvoice[]>(DEFAULT_INVOICES);
  const [filterStatus, setFilterStatus] = useState<'all' | 'unpaid' | 'overdue' | 'paid'>('all');
  const [supplier, setSupplier] = useState('');
  const [category, setCategory] = useState<SupplierInvoice['category']>('Cà phê hạt');
  const [itemsSummary, setItemsSummary] = useState('');
  const [amountVnd, setAmountVnd] = useState(1500000);
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SUPPLIER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) setInvoices(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SUPPLIER_STORAGE_KEY, JSON.stringify(invoices));
    } catch {
      // ignore
    }
  }, [invoices]);

  const stats = useMemo(() => {
    const unpaid = invoices.filter((i) => !i.paid);
    const overdue = unpaid.filter((i) => i.dueDate < todayStr);
    const paid = invoices.filter((i) => i.paid);
    return {
      unpaidTotal: unpaid.reduce((s, i) => s + i.amountVnd, 0),
      overdueTotal: overdue.reduce((s, i) => s + i.amountVnd, 0),
      overdueCount: overdue.length,
      paidTotal: paid.reduce((s, i) => s + i.amountVnd, 0),
    };
  }, [invoices, todayStr]);

  const filtered = useMemo(() => {
    if (filterStatus === 'unpaid') return invoices.filter((i) => !i.paid);
    if (filterStatus === 'overdue') return invoices.filter((i) => !i.paid && i.dueDate < todayStr);
    if (filterStatus === 'paid') return invoices.filter((i) => i.paid);
    return invoices;
  }, [invoices, filterStatus, todayStr]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier.trim()) return;
    setInvoices((prev) => [
      {
        id: `inv-${Date.now()}`,
        supplier: supplier.trim(),
        category,
        itemsSummary: itemsSummary.trim() || 'Đơn nhập nguyên liệu định kỳ',
        amountVnd: Math.max(0, amountVnd),
        invoiceDate: todayStr,
        dueDate,
        paid: false,
      },
      ...prev,
    ]);
    setSupplier('');
    setItemsSummary('');
  };

  const handlePrintStatement = () => {
    const rows = filtered
      .map(
        (i, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(i.supplier)}</strong><br/><span style="font-size:11px;color:#555">${escapeHtml(i.category)} · ${escapeHtml(i.itemsSummary)}</span></td>
        <td>${escapeHtml(i.dueDate)}</td>
        <td style="text-align:right;font-weight:700">${formatDotNumber(i.amountVnd)}đ</td>
        <td>${i.paid ? 'Đã thanh toán' : i.dueDate < todayStr ? 'QUÁ HẠN' : 'Chưa trả'}</td>
      </tr>`
      )
      .join('');
    printIsolatedHtml(
      `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Bảng Theo Dõi Công Nợ Nhà Cung Cấp</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #ccc;padding:8px;font-size:12px;text-align:left}th{background:#f3f4f6}</style></head><body><h2>BẢNG KÊ CÔNG NỢ NHÀ CUNG CẤP QUÁN CÀ PHÊ</h2><p>Ngày in: ${todayStr} · Tổng chưa thanh toán: <strong>${formatDotNumber(stats.unpaidTotal)}đ</strong></p><table><thead><tr><th>#</th><th>Nhà cung cấp & Hàng hóa</th><th>Hạn trả</th><th style="text-align:right">Số tiền</th><th>Trạng thái</th></tr></thead><tbody>${rows}</tbody></table></body></html>`
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">Tổng công nợ chưa trả</p>
          <p className="text-2xl font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-1">{formatDotNumber(stats.unpaidTotal)}đ</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-red-300 dark:border-red-800/60 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">Quá hạn thanh toán ({stats.overdueCount} đơn)</p>
          <p className="text-2xl font-mono font-bold text-red-600 dark:text-red-400 tabular-nums mt-1">{formatDotNumber(stats.overdueTotal)}đ</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">Đã thanh toán</p>
          <p className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">{formatDotNumber(stats.paidTotal)}đ</p>
        </div>
      </div>

      {/* Add PO Form */}
      <form onSubmit={handleAdd} className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" /> Ghi nhận hóa đơn nhập hàng mới
          </h3>
          <button
            type="button"
            onClick={handlePrintStatement}
            className="px-3 py-1.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/30 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> In bảng công nợ A4
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <input
            type="text"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            placeholder="Tên Nhà cung cấp *"
            className="lg:col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SupplierInvoice['category'])}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          >
            {(['Cà phê hạt', 'Sữa & Kem', 'Ly & Bao bì', 'Đá viên', 'Syrup & Trà', 'Khác'] as const).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <VndNumberInput
            value={amountVnd}
            onChangeValue={setAmountVnd}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Lưu đơn nợ
          </button>
        </div>
        <input
          type="text"
          value={itemsSummary}
          onChange={(e) => setItemsSummary(e.target.value)}
          placeholder="Chi tiết hàng nhập (VD: 10kg hạt Robusta Honey + 2 thùng sữa tươi)..."
          className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
        />
      </form>

      {/* Filter + List */}
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all' as const, label: `Tất cả (${invoices.length})` },
            { id: 'unpaid' as const, label: 'Chưa thanh toán' },
            { id: 'overdue' as const, label: `Quá hạn (${stats.overdueCount})` },
            { id: 'paid' as const, label: 'Đã trả' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterStatus(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                filterStatus === f.id ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-white/8'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
          {filtered.map((inv) => {
            const isOverdue = !inv.paid && inv.dueDate < todayStr;
            return (
              <div key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{inv.supplier}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667]">
                      {inv.category}
                    </span>
                    {isOverdue && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700 inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Quá hạn
                      </span>
                    )}
                  </div>
                  <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{inv.itemsSummary}</p>
                  <p className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    Ngày nhập: {inv.invoiceDate} · Hạn thanh toán: {inv.dueDate}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-sm font-bold tabular-nums">{formatDotNumber(inv.amountVnd)}đ</span>
                  <button
                    type="button"
                    onClick={() => setInvoices((prev) => prev.map((x) => (x.id === inv.id ? { ...x, paid: !x.paid } : x)))}
                    className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                      inv.paid
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                    }`}
                  >
                    {inv.paid ? 'Đã trả ✓' : 'Đánh dấu đã trả'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoices((prev) => prev.filter((x) => x.id !== inv.id))}
                    aria-label="Xóa"
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 21: BARISTA ONBOARDING QUIZ (15 SCA/ATTP QUESTIONS) & PRACTICAL RUBRIC
// ============================================================================
const BARISTA_QUIZ = [
  { q: 'Tỷ lệ chiết xuất tiêu chuẩn (Brew Ratio) của Double Espresso hiện đại thường nằm trong khoảng nào?', opts: ['1:1 (18g → 18g)', '1:2 (18g → 36g)', '1:5 (18g → 90g)'], ans: 1 },
  { q: 'Thời gian chiết xuất chuẩn của một shot Double Espresso (từ lúc bấm nút) là bao nhiêu giây?', opts: ['10 – 15 giây', '25 – 32 giây', '50 – 65 giây'], ans: 1 },
  { q: 'Nếu shot Espresso chảy quá nhanh (<18s) và vị chua gắt loãng, Barista cần chỉnh máy xay theo hướng nào?', opts: ['Xay mịn hơn (Finer)', 'Xay thô hơn (Coarser)', 'Giảm lượng bột cà phê'], ans: 0 },
  { q: 'Nhiệt độ đánh sữa tươi chuẩn để giữ độ ngọt tự nhiên (không cháy khét protein sữa) là:', opts: ['40 – 45°C', '55 – 65°C', '80 – 90°C'], ans: 1 },
  { q: 'Khi pha Phin truyền thống 25g, bước ủ nở (Bloom) ban đầu nên rót khoảng bao nhiêu ml nước và chờ bao lâu?', opts: ['30–35ml nước, ủ 40–60 giây', '100ml nước ngay lập tức', 'Không cần ủ nở'], ans: 0 },
  { q: 'Nhiệt độ nước lý tưởng để pha Phin Việt Nam không làm cháy bột cà phê là:', opts: ['70°C', '92 – 94°C', '100°C sôi sùng sục'], ans: 1 },
  { q: 'Nguyên tắc FIFO trong quầy bar có nghĩa là gì?', opts: ['Nhập sau dùng trước', 'Nhập trước – Hết hạn trước dùng trước', 'Trộn lẫn nguyên liệu cũ và mới'], ans: 1 },
  { q: 'Sữa tươi thanh trùng sau khi mở nắp hộp bảo quản ngăn mát (2–4°C) nên dùng tối đa trong:', opts: ['24 – 48 giờ', '7 ngày', '14 ngày'], ans: 0 },
  { q: 'Sau khi đánh sữa xong, thao tác bắt buộc ngay lập tức với vòi hơi (Steam Wand) là:', opts: ['Để nguội rồi cuối ca lau', 'Lau bằng khăn riêng & xả hơi (Purge) 2 giây', 'Nhúng vòi hơi vào ca nước đá'], ans: 1 },
  { q: 'Vệ sinh họng pha máy Espresso cuối ca bằng bột vệ sinh chuyên dụng gọi là quy trình gì?', opts: ['Backflush (Xả ngược bằng phin mù)', 'Descaling', 'Seasoning'], ans: 0 },
  { q: 'Hạt cà phê mới rang xong cần nghỉ (Degas) bao nhiêu ngày trước khi pha Espresso ngon nhất?', opts: ['Pha ngay sau 1 giờ', '7 – 14 ngày', '6 tháng'], ans: 1 },
  { q: 'Cold Brew ủ lạnh tiêu chuẩn thường ủ trong khoảng thời gian bao lâu?', opts: ['30 phút', '12 – 18 giờ', '5 ngày'], ans: 1 },
  { q: 'Khi bảo quản hạt cà phê đã mở túi ở quầy bar, điều nào ĐÚNG?', opts: ['Cất vào tủ lạnh ngăn mát', 'Đựng trong túi van 1 chiều hoặc hũ kín tránh nắng/ẩm', 'Mở miệng túi cho thoáng khí'], ans: 1 },
  { q: 'Cà phê Espresso bị đắng khét, chát khô và chảy nhỏ giọt quá chậm (>42s) thường do:', opts: ['Xay quá mịn hoặc nén quá chặt (Over-extracted)', 'Xay quá thô', 'Thiếu nước'], ans: 0 },
  { q: 'Khi khách báo đồ uống quá ngọt hoặc sai món, thái độ chuẩn mực của Barista là:', opts: ['Giải thích khách tự gọi sai', 'Xin lỗi chân thành, làm lại ly mới nhanh chóng và ghi nhận sổ hủy', 'Thêm nước lọc vào ly cũ'], ans: 1 },
];

const PRACTICAL_SKILLS = [
  'Kiểm tra máy pha, xả nước nóng & cân chỉnh Dial-in đầu ca',
  'Định lượng gram bột chính xác (±0.2g) & nén phẳng (Level Tamping)',
  'Chiết xuất Double Espresso chuẩn 25–32s, crema mịn đều',
  'Kỹ thuật đánh sữa Microfoam mượt, nhiệt độ 55–65°C, xả hơi sạch',
  'Pha Phin truyền thống & Cà phê Sữa Đá đúng định lượng SOP',
  'Pha chế món Signature (Kem Muối / Cold Brew / Trà trái cây)',
  'Tốc độ ra món giờ cao điểm (dưới 3 phút/đơn 2 ly)',
  'Tuân thủ FIFO, dán tem hạn dùng & vệ sinh khu vực quầy bar',
  'Thao tác thu ngân POS, kiểm tiền & giao tiếp chào khách thân thiện',
  'Quy trình Backflush vệ sinh máy pha & bàn giao két cuối ca',
];

export const BaristaOnboardingQuizTool: React.FC = () => {
  const [subTab, setSubTab] = useState<'quiz' | 'rubric'>('quiz');
  const [candidateName, setCandidateName] = useState('Trần Bảo Long');
  const [storeName, setStoreName] = useState('ROAR Café Flagship');
  const [evaluatorName, setEvaluatorName] = useState('Quản lý Quầy Bar');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);
  const [scores, setScores] = useState<number[]>(PRACTICAL_SKILLS.map(() => 4));
  const [certQrUrl, setCertQrUrl] = useState('');

  const quizScore = useMemo(
    () => BARISTA_QUIZ.reduce((s, item, idx) => s + (answers[idx] === item.ans ? 1 : 0), 0),
    [answers]
  );
  const practicalTotal = useMemo(() => scores.reduce((s, v) => s + v, 0), [scores]);
  const practicalPct = Math.round((practicalTotal / (PRACTICAL_SKILLS.length * 5)) * 100);
  const isCertified = (submittedQuiz && quizScore >= 11) || practicalPct >= 80;

  const certCode = useMemo(() => {
    const clean = candidateName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'BARI';
    return `ROAR-BAR-26-${clean}${String(quizScore).padStart(2, '0')}`;
  }, [candidateName, quizScore]);

  useEffect(() => {
    if (!isCertified) {
      setCertQrUrl('');
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const verifyUrl = `${origin}/kiem-tra-thu-viec-barista?cert=${encodeURIComponent(certCode)}&name=${encodeURIComponent(candidateName)}`;
    QRCode.toDataURL(verifyUrl, { width: 220, margin: 1 })
      .then((url) => setCertQrUrl(url))
      .catch(() => setCertQrUrl(''));
  }, [isCertified, certCode, candidateName]);

  const downloadBaristaCertificatePng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1600, 1120);
    grad.addColorStop(0, '#071710');
    grad.addColorStop(0.55, '#003D25');
    grad.addColorStop(1, '#12100A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1600, 1120);

    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, 1504, 1024);
    ctx.strokeStyle = 'rgba(198,166,103,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 72, 1456, 976);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C6A667';
    ctx.font = '600 26px monospace';
    ctx.fillText('ROAR COFFEE ACADEMY · VERIFIED BARISTA CERTIFICATION', 800, 170);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('CHỨNG CHỈ BARISTA CHUẨN QUẦY', 800, 275);

    ctx.fillStyle = 'rgba(248,245,239,0.78)';
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillText(`Chứng nhận nhân sự đạt chuẩn pha chế & ATTP tại ${storeName || 'ROAR Café'}`, 800, 345);

    ctx.fillStyle = '#E6CC93';
    ctx.font = 'bold 62px Georgia, serif';
    ctx.fillText((candidateName || 'BARISTA ROAR').toUpperCase(), 800, 490);

    ctx.strokeStyle = 'rgba(198,166,103,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(420, 530);
    ctx.lineTo(1180, 530);
    ctx.stroke();

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '500 28px sans-serif';
    ctx.fillText(
      `Lý thuyết SCA/ATTP: ${quizScore}/15 câu · Thực hành quầy Bar: ${practicalTotal}/${PRACTICAL_SKILLS.length * 5} (${practicalPct}%)`,
      800,
      620
    );

    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`MÃ XÁC THỰC: ${certCode} · NGƯỜI CHẤM: ${evaluatorName.toUpperCase()}`, 800, 695);

    ctx.fillStyle = 'rgba(248,245,239,0.65)';
    ctx.font = '500 22px monospace';
    ctx.fillText(`CẤP NGÀY ${new Date().toISOString().slice(0, 10)} · ROARCOFFEE.VN`, 800, 965);

    const finalize = () => {
      const a = document.createElement('a');
      a.download = `ROAR-Barista-Certificate-${certCode}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };

    if (certQrUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(710, 740, 180, 180);
        ctx.drawImage(img, 720, 750, 160, 160);
        finalize();
      };
      img.onerror = finalize;
      img.src = certQrUrl;
    } else {
      finalize();
    }
  };

  const printEvaluationSheet = () => {
    const rows = PRACTICAL_SKILLS.map(
      (sk, idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(sk)}</td><td style="text-align:center;font-weight:700">${scores[idx]} / 5</td></tr>`
    ).join('');
    printIsolatedHtml(
      `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Phiếu Đánh Giá Barista - ${escapeHtml(candidateName)}</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#111}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #bbb;padding:8px;font-size:12px}th{background:#f3f4f6;text-align:left}</style></head><body><h2>PHIẾU ĐÁNH GIÁ THỬ VIỆC BARISTA QUẦY BAR</h2><p>Ứng viên: <strong>${escapeHtml(candidateName)}</strong> · Quán: <strong>${escapeHtml(storeName)}</strong> · Người chấm: <strong>${escapeHtml(evaluatorName)}</strong> · Mã xác thực: <strong>${escapeHtml(certCode)}</strong> · Ngày: ${new Date().toLocaleDateString('vi-VN')}</p><p>Điểm lý thuyết (15 câu SCA/ATTP): <strong>${quizScore}/15</strong> · Điểm thực hành: <strong>${practicalTotal}/${PRACTICAL_SKILLS.length * 5} (${practicalPct}%)</strong> · Kết luận: <strong>${practicalPct >= 80 ? 'ĐẠT CHUẨN ĐỨNG CA CHÍNH' : 'CẦN ĐÀO TẠO BỔ SUNG'}</strong></p><table><thead><tr><th>#</th><th>Hạng mục kỹ năng thực hành</th><th style="text-align:center">Điểm (1–5)</th></tr></thead><tbody>${rows}</tbody></table><div style="margin-top:36px;display:flex;justify-content:space-between;font-size:12px"><div>Chữ ký Ứng viên</div><div>Chữ ký Quản lý / Chủ quán</div></div></body></html>`
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('quiz')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              subTab === 'quiz' ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-white/8'
            }`}
          >
            1. Đề Test Kiến Thức (15 câu)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rubric')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              subTab === 'rubric' ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-white/8'
            }`}
          >
            2. Phiếu Chấm Thực Hành & In A4
          </button>
        </div>
        <button
          type="button"
          onClick={printEvaluationSheet}
          className="px-3.5 py-2 rounded-lg bg-[#003D25] text-[#C6A667] hover:bg-[#00552B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> In Phiếu Đánh Giá A4
        </button>
      </div>

      {subTab === 'quiz' ? (
        <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#202020]/10 dark:border-white/10">
            <div>
              <h3 className="text-sm font-bold">Bộ 15 Câu Kiểm Tra Barista Chuẩn Quầy Bar & ATTP</h3>
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Đạt từ 12/15 câu trở lên đủ chuẩn kiến thức đứng quầy.</p>
            </div>
            {submittedQuiz && (
              <div className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${quizScore >= 12 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                Kết quả: {quizScore}/15 ({quizScore >= 12 ? 'ĐẠT CHUẨN' : 'CẦN ÔN LẠI'})
              </div>
            )}
          </div>

          <div className="space-y-4">
            {BARISTA_QUIZ.map((item, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-[#F8F5EF]/70 dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 space-y-2">
                <p className="text-xs sm:text-sm font-bold">
                  Câu {idx + 1}: {item.q}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {item.opts.map((opt, oi) => {
                    const selected = answers[idx] === oi;
                    const isCorrect = submittedQuiz && oi === item.ans;
                    const isWrongSel = submittedQuiz && selected && oi !== item.ans;
                    return (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [idx]: oi }))}
                        className={`text-left px-3 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                          isCorrect
                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                            : isWrongSel
                              ? 'bg-red-600 text-white border-red-600'
                              : selected
                                ? 'bg-[#00552B] text-white border-[#00552B] font-semibold'
                                : 'bg-white dark:bg-[#131F19] border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSubmittedQuiz(true)}
              className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Chấm điểm bài test
            </button>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setSubmittedQuiz(false);
              }}
              className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Làm lại
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold">Tên nhân viên thử việc</span>
              <input
                type="text"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Người đánh giá</span>
              <input
                type="text"
                value={evaluatorName}
                onChange={(e) => setEvaluatorName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
            </label>
            <div className="p-3 rounded-xl bg-[#003D25] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#C6A667]">Tổng điểm thực hành</p>
                <p className="text-lg font-mono font-bold">
                  {practicalTotal}/{PRACTICAL_SKILLS.length * 5} ({practicalPct}%)
                </p>
              </div>
              <ClipboardCheck className="w-6 h-6 text-[#C6A667]" />
            </div>
          </div>

          <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
            {PRACTICAL_SKILLS.map((sk, idx) => (
              <div key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium flex-1 min-w-[220px]">
                  {idx + 1}. {sk}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setScores((prev) => prev.map((v, i) => (i === idx ? n : v)))}
                      className={`w-7 h-7 rounded-lg font-mono font-bold cursor-pointer ${
                        scores[idx] === n
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#F8F5EF] dark:bg-white/8 text-[#202020]/70 dark:text-[#F1EFEA]/70'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verified Barista ROAR Certificate Panel with Scannable QR & PNG Export */}
      <div className="rounded-2xl bg-[#0B2217] text-[#F8F5EF] border border-[#C6A667]/40 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2 flex-1 min-w-0">
          <p className="text-xs font-mono text-[#C6A667] flex items-center gap-1.5">
            <Award className="w-4 h-4" />
            <span>CHỨNG CHỈ BARISTA ROAR CÓ MÃ QR XÁC THỰC · {certCode}</span>
          </p>
          <h3 className="text-lg font-bold text-white">
            {isCertified
              ? `Đủ chuẩn cấp Chứng Nhận cho ${candidateName}`
              : 'Hoàn thành bài Test (≥11/15) hoặc Thực hành (≥80%) để mở Chứng Nhận'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-w-lg text-xs">
            <input
              type="text"
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="Tên Barista trên chứng chỉ"
              className="px-3 py-2 rounded-lg bg-white/10 border border-white/15 text-white placeholder:text-white/50"
            />
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="Tên quán / Điểm bán"
              className="px-3 py-2 rounded-lg bg-white/10 border border-white/15 text-white placeholder:text-white/50"
            />
          </div>
          <div className="pt-1 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!isCertified}
              onClick={downloadBaristaCertificatePng}
              className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] disabled:opacity-45 text-[#0E1512] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Tải Chứng Chỉ Barista (PNG kèm QR)</span>
            </button>
            <span className="text-xs text-white/70 font-mono tabular-nums">
              Lý thuyết: {quizScore}/15 · Thực hành: {practicalPct}%
            </span>
          </div>
        </div>

        {certQrUrl && (
          <div className="shrink-0 bg-white rounded-xl p-2.5 text-center space-y-1 self-start md:self-center">
            <img src={certQrUrl} alt={`QR Chứng chỉ ${certCode}`} className="w-28 h-28 mx-auto" />
            <p className="text-[10px] font-mono font-bold text-[#111111]">{certCode}</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 22: ELECTRICITY, WATER, ICE & EQUIPMENT DEPRECIATION ESTIMATOR
// ============================================================================
interface ApplianceRow {
  id: string;
  name: string;
  watts: number;
  hoursPerDay: number;
  dutyCycle: number; // 0.3..1 (compressor/boiler duty factor)
  qty: number;
}

const DEFAULT_APPLIANCES: ApplianceRow[] = [
  { id: 'ap-1', name: 'Máy pha Espresso 2 Group (3500W)', watts: 3500, hoursPerDay: 12, dutyCycle: 0.4, qty: 1 },
  { id: 'ap-2', name: 'Máy xay cà phê công nghiệp', watts: 450, hoursPerDay: 2, dutyCycle: 1, qty: 2 },
  { id: 'ap-3', name: 'Máy làm đá viên 60kg/ngày', watts: 520, hoursPerDay: 14, dutyCycle: 0.65, qty: 1 },
  { id: 'ap-4', name: 'Tủ mát trưng bày & bảo quản sữa', watts: 320, hoursPerDay: 24, dutyCycle: 0.5, qty: 2 },
  { id: 'ap-5', name: 'Điều hòa không khí 2HP', watts: 1800, hoursPerDay: 10, dutyCycle: 0.65, qty: 2 },
  { id: 'ap-6', name: 'Hệ thống đèn LED, quạt, POS & Loa', watts: 400, hoursPerDay: 14, dutyCycle: 1, qty: 1 },
];

export const UtilityEquipmentCostTool: React.FC = () => {
  const { pathname } = useLocation();
  const [appliances, setAppliances] = useState<ApplianceRow[]>(DEFAULT_APPLIANCES);
  const [kwhRateVnd, setKwhRateVnd] = useState(3400); // Commercial electricity average VND/kWh
  const [openDaysMonth, setOpenDaysMonth] = useState(30);
  const [waterM3Month, setWaterM3Month] = useState(25);
  const [waterRateVnd, setWaterRateVnd] = useState(22000);
  const [extraIceKgDay, setExtraIceKgDay] = useState(15);
  const [icePricePerKg, setIcePricePerKg] = useState(2000);
  const [equipmentCapexVnd, setEquipmentCapexVnd] = useState(180000000);
  const [lifespanMonths, setLifespanMonths] = useState(48);
  const [avgCupsPerDay, setAvgCupsPerDay] = useState(140);
  const [syncedNotice, setSyncedNotice] = useState(false);

  const calc = useMemo(() => {
    const dailyKwh = appliances.reduce(
      (s, a) => s + (a.watts / 1000) * a.hoursPerDay * a.dutyCycle * a.qty,
      0
    );
    const monthlyKwh = dailyKwh * openDaysMonth;
    const monthlyElecVnd = Math.round(monthlyKwh * kwhRateVnd);
    const monthlyWaterVnd = Math.round(waterM3Month * waterRateVnd);
    const monthlyIceVnd = Math.round(extraIceKgDay * icePricePerKg * openDaysMonth);
    const monthlyDepVnd = Math.round(equipmentCapexVnd / Math.max(12, lifespanMonths));
    const totalHiddenMonth = monthlyElecVnd + monthlyWaterVnd + monthlyIceVnd + monthlyDepVnd;
    const monthlyCups = Math.max(1, avgCupsPerDay * openDaysMonth);
    const hiddenPerCup = Math.round(totalHiddenMonth / monthlyCups);
    return {
      dailyKwh,
      monthlyKwh,
      monthlyElecVnd,
      monthlyWaterVnd,
      monthlyIceVnd,
      monthlyDepVnd,
      totalHiddenMonth,
      hiddenPerCup,
    };
  }, [appliances, kwhRateVnd, openDaysMonth, waterM3Month, waterRateVnd, extraIceKgDay, icePricePerKg, equipmentCapexVnd, lifespanMonths, avgCupsPerDay]);

  const handleSyncToPnl = () => {
    const payload: UtilitySyncPayload = {
      monthlyElectricityVnd: calc.monthlyElecVnd,
      monthlyWaterIceVnd: calc.monthlyWaterVnd + calc.monthlyIceVnd,
      monthlyDepreciationVnd: calc.monthlyDepVnd,
      totalHiddenOverheadVnd: calc.totalHiddenMonth,
      updatedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(FNB_UTILITY_SYNC_KEY, JSON.stringify(payload));
      setSyncedNotice(true);
      window.setTimeout(() => setSyncedNotice(false), 3500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">Tiền điện tháng ({Math.round(calc.monthlyKwh)} kWh)</p>
          <p className="text-xl font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums mt-1">{formatDotNumber(calc.monthlyElecVnd)}đ</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">Nước & Đá viên / tháng</p>
          <p className="text-xl font-mono font-bold tabular-nums mt-1">{formatDotNumber(calc.monthlyWaterVnd + calc.monthlyIceVnd)}đ</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">Khấu hao máy / tháng</p>
          <p className="text-xl font-mono font-bold tabular-nums mt-1">{formatDotNumber(calc.monthlyDepVnd)}đ</p>
        </div>
        <div className="rounded-xl bg-gradient-to-br from-[#003D25] to-[#00552B] text-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C6A667]">Định phí ẩn / 1 ly bán ra</p>
          <p className="text-2xl font-mono font-bold tabular-nums mt-1">+{formatDotNumber(calc.hiddenPerCup)}đ/ly</p>
          <p className="text-[11px] text-white/75 mt-0.5">Tổng: {formatDotNumber(calc.totalHiddenMonth)}đ/tháng</p>
        </div>
      </div>

      {/* Sync Bar */}
      <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <span>
            {syncedNotice
              ? 'Đã lưu số liệu Điện · Nước · Khấu hao để tự điền sang Báo cáo Mini P&L!'
              : 'Đồng bộ thẳng chi phí Điện/Nước/Khấu hao này sang Báo cáo Lãi/Lỗ (Mini P&L) để tránh tính lãi ảo.'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSyncToPnl}
            className="px-3.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer"
          >
            Lưu đồng bộ sang Mini P&L
          </button>
          <Link
            to={buildLocalizedPath(pathname, '/bao-cao-lai-lo-quan')}
            className="px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/35 font-semibold inline-flex items-center gap-1"
          >
            Mở Mini P&L <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Equipment Table & Parameters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3 overflow-x-auto">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" /> Danh mục thiết bị tiêu thụ điện tại quán
          </h3>
          <table className="w-full text-xs min-w-[560px]">
            <thead>
              <tr className="border-b border-[#202020]/10 dark:border-white/10 text-left text-[#202020]/60 dark:text-[#F1EFEA]/60">
                <th className="py-2 pr-2">Thiết bị</th>
                <th className="py-2 px-1">Công suất (W)</th>
                <th className="py-2 px-1">Giờ/ngày</th>
                <th className="py-2 px-1">SL</th>
                <th className="py-2 pl-2 text-right">Tiền/tháng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {appliances.map((ap) => {
                const mCost = Math.round((ap.watts / 1000) * ap.hoursPerDay * ap.dutyCycle * ap.qty * openDaysMonth * kwhRateVnd);
                return (
                  <tr key={ap.id}>
                    <td className="py-2 pr-2 font-medium">{ap.name}</td>
                    <td className="py-2 px-1">
                      <input
                        type="number"
                        value={ap.watts}
                        onChange={(e) => setAppliances((prev) => prev.map((x) => (x.id === ap.id ? { ...x, watts: Math.max(0, Number(e.target.value)) } : x)))}
                        className="w-20 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
                      />
                    </td>
                    <td className="py-2 px-1">
                      <input
                        type="number"
                        value={ap.hoursPerDay}
                        onChange={(e) => setAppliances((prev) => prev.map((x) => (x.id === ap.id ? { ...x, hoursPerDay: Math.min(24, Math.max(0, Number(e.target.value))) } : x)))}
                        className="w-16 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
                      />
                    </td>
                    <td className="py-2 px-1">
                      <input
                        type="number"
                        value={ap.qty}
                        onChange={(e) => setAppliances((prev) => prev.map((x) => (x.id === ap.id ? { ...x, qty: Math.max(0, Number(e.target.value)) } : x)))}
                        className="w-14 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
                      />
                    </td>
                    <td className="py-2 pl-2 text-right font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatDotNumber(mCost)}đ
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold">Đơn giá & Khấu hao</h3>
          <label className="block space-y-1">
            <span>Giá điện kinh doanh (đ/kWh)</span>
            <VndNumberInput value={kwhRateVnd} onChangeValue={setKwhRateVnd} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span>Nước (m³/tháng)</span>
              <input type="number" value={waterM3Month} onChange={(e) => setWaterM3Month(Math.max(0, Number(e.target.value)))} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </label>
            <label className="block space-y-1">
              <span>Đá mua thêm (kg/ng)</span>
              <input type="number" value={extraIceKgDay} onChange={(e) => setExtraIceKgDay(Math.max(0, Number(e.target.value)))} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </label>
          </div>
          <label className="block space-y-1">
            <span>Tổng giá trị máy móc quầy bar (VNĐ)</span>
            <VndNumberInput value={equipmentCapexVnd} onChangeValue={setEquipmentCapexVnd} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span>Khấu hao (tháng)</span>
              <input type="number" value={lifespanMonths} onChange={(e) => setLifespanMonths(Math.max(12, Number(e.target.value)))} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </label>
            <label className="block space-y-1">
              <span>Sản lượng (ly/ngày)</span>
              <input type="number" value={avgCupsPerDay} onChange={(e) => setAvgCupsPerDay(Math.max(1, Number(e.target.value)))} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </label>
          </div>
          <label className="block space-y-1">
            <span>Số ngày mở cửa / tháng</span>
            <input type="number" value={openDaysMonth} onChange={(e) => setOpenDaysMonth(Math.min(31, Math.max(1, Number(e.target.value))))} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
          </label>
        </div>
      </div>
    </div>
  );
};
