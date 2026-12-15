import React, { useMemo, useRef, useState } from 'react';
import {
  Ban,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Flame,
  IceCream,
  LayoutGrid,
  Move,
  Plus,
  Receipt,
  RefreshCw,
  Send,
  ShoppingBag,
  Split,
  Tablet,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import type {
  FloorTableRecord,
  FnbCourseId,
  FnbMenuItemPro,
  FnbStationId,
  PosChainProState,
} from '../types/posChainPro';
import { memberAuthFetch } from '../utils/memberAuth';

interface PosFnbChainProPanelProps {
  lang: Language;
  state: PosChainProState;
  onStateChange: (next: PosChainProState) => void;
  onRefresh: () => void;
}

type FnbSubTab = 'floor' | 'kds_86' | 'reservations' | 'kiosk';

const COURSE_LABELS: Record<FnbCourseId, { vi: string; en: string }> = {
  appetizer: { vi: 'Đợt 1 · Khai vị / Nước', en: 'Course 1 · Appetizer / Drinks' },
  main: { vi: 'Đợt 2 · Món chính', en: 'Course 2 · Mains' },
  dessert: { vi: 'Đợt 3 · Tráng miệng', en: 'Course 3 · Dessert' },
};

const STATION_META: Record<
  FnbStationId,
  { vi: string; en: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  hot_kitchen: {
    vi: 'Trạm Bếp Nóng',
    en: 'Hot Kitchen Station',
    icon: Flame,
    tone: 'text-orange-600 dark:text-orange-400',
  },
  bar: {
    vi: 'Trạm Quầy Bar / Pha chế',
    en: 'Bar & Beverage Station',
    icon: Coffee,
    tone: 'text-sky-600 dark:text-sky-400',
  },
  dessert: {
    vi: 'Trạm Bánh & Tráng miệng',
    en: 'Dessert & Pastry Station',
    icon: IceCream,
    tone: 'text-rose-600 dark:text-rose-400',
  },
};

function fmtVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

function minutesSince(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 60_000));
}

export const PosFnbChainProPanel: React.FC<PosFnbChainProPanelProps> = ({
  lang,
  state,
  onStateChange,
  onRefresh,
}) => {
  const isEn = lang === 'en';
  const [subTab, setSubTab] = useState<FnbSubTab>('floor');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [selectedTableId, setSelectedTableId] = useState<string>(state.floorTables[0]?.id || '');
  const [dragMode, setDragMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Dragging table on visual floor plan
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [localCoords, setLocalCoords] = useState<Record<string, { x: number; y: number }>>({});

  // Modifier composer modal state
  const [activeMenuForOrder, setActiveMenuForOrder] = useState<FnbMenuItemPro | null>(null);
  const [selectedMods, setSelectedMods] = useState<Record<string, string[]>>({});
  const [orderQty, setOrderQty] = useState(1);
  const [orderSeatNo, setOrderSeatNo] = useState(1);
  const [orderCourse, setOrderCourse] = useState<FnbCourseId>('main');
  const [orderNote, setOrderNote] = useState('');
  const [fireImmediately, setFireImmediately] = useState(true);

  // Transfer / Merge control
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferMode, setTransferMode] = useState<'transfer' | 'merge'>('transfer');

  // Reservations / Waitlist form
  const [resType, setResType] = useState<'reservation' | 'waitlist'>('reservation');
  const [resGuest, setResGuest] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resParty, setResParty] = useState(4);
  const [resTime, setResTime] = useState('19:30');
  const [resTableId, setResTableId] = useState('');
  const [resNote, setResNote] = useState('');

  // Self-Order Kiosk state
  const [kioskMode, setKioskMode] = useState<'dine_in' | 'takeaway'>('dine_in');
  const [kioskCategory, setKioskCategory] = useState<string>('all');
  const [kioskPayment, setKioskPayment] = useState<'vietqr' | 'card' | 'cash_counter'>('vietqr');
  const [kioskPhone, setKioskPhone] = useState('');
  const [kioskCart, setKioskCart] = useState<
    Array<{
      key: string;
      menuItemId: string;
      name: string;
      priceVnd: number;
      modifierExtraVnd: number;
      modifiers: string[];
      qty: number;
    }>
  >([]);

  const selectedTable: FloorTableRecord | undefined =
    state.floorTables.find((t) => t.id === selectedTableId) || state.floorTables[0];

  const filteredTables = useMemo(
    () =>
      zoneFilter === 'all'
        ? state.floorTables
        : state.floorTables.filter((t) => t.zone === zoneFilter),
    [state.floorTables, zoneFilter]
  );

  const activeKdsCount = useMemo(() => {
    let c = 0;
    for (const t of state.floorTables) {
      for (const o of t.orders) {
        if (o.courseFired && (o.status === 'cooking' || o.status === 'ready')) c += 1;
      }
    }
    return c + state.kioskOrders.filter((k) => k.status === 'in_kitchen').length;
  }, [state.floorTables, state.kioskOrders]);

  const count86d = useMemo(
    () => state.fnbMenu.filter((m) => m.is86d).length,
    [state.fnbMenu]
  );

  const callApi = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    okMsg?: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, { method, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Thao tác thất bại.' });
        return null;
      }
      if (data.state) onStateChange(data.state);
      if (okMsg) setFeedback({ kind: 'ok', text: okMsg });
      return data;
    } catch {
      setFeedback({ kind: 'err', text: 'Kết nối máy chủ bị gián đoạn.' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  // Dragging handlers for visual floor plan
  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragMode || !draggingId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(6, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(10, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100));
    setLocalCoords((prev) => ({ ...prev, [draggingId]: { x, y } }));
  };

  const handleCanvasPointerUp = async () => {
    if (!draggingId) return;
    const coords = localCoords[draggingId];
    const id = draggingId;
    setDraggingId(null);
    if (coords) {
      await callApi(
        '/api/pos-chain-pro/tables/layout',
        'POST',
        { tableId: id, x: Math.round(coords.x), y: Math.round(coords.y) },
        isEn ? 'Saved table floor coordinates.' : 'Đã lưu vị trí bàn mới trên sơ đồ.'
      );
    }
  };

  const openModifierModal = (item: FnbMenuItemPro) => {
    if (item.is86d) return;
    const defaults: Record<string, string[]> = {};
    for (const grp of item.modifierGroups) {
      if (!grp.multiSelect && grp.options.length > 0) {
        defaults[grp.id] = [grp.options[0].id];
      } else {
        defaults[grp.id] = [];
      }
    }
    setSelectedMods(defaults);
    setOrderQty(1);
    setOrderSeatNo(1);
    setOrderCourse(item.defaultCourse);
    setOrderNote('');
    setFireImmediately(item.defaultCourse === 'appetizer');
    setActiveMenuForOrder(item);
  };

  const toggleModifierOption = (groupId: string, optionId: string, multi: boolean) => {
    setSelectedMods((prev) => {
      const curr = prev[groupId] || [];
      if (!multi) return { ...prev, [groupId]: [optionId] };
      return {
        ...prev,
        [groupId]: curr.includes(optionId)
          ? curr.filter((x) => x !== optionId)
          : [...curr, optionId],
      };
    });
  };

  const computeSelectedModifiers = (item: FnbMenuItemPro) => {
    const labels: string[] = [];
    let extraVnd = 0;
    for (const grp of item.modifierGroups) {
      const pickedIds = selectedMods[grp.id] || [];
      for (const opt of grp.options) {
        if (pickedIds.includes(opt.id)) {
          labels.push(opt.label);
          extraVnd += opt.extraVnd;
        }
      }
    }
    return { labels, extraVnd };
  };

  const handleConfirmAddOrder = async () => {
    if (!activeMenuForOrder || !selectedTable) return;
    const { labels, extraVnd } = computeSelectedModifiers(activeMenuForOrder);
    const res = await callApi(
      `/api/pos-chain-pro/tables/${selectedTable.id}/order`,
      'POST',
      {
        menuItemId: activeMenuForOrder.id,
        qty: orderQty,
        seatNo: orderSeatNo,
        course: orderCourse,
        modifiers: labels,
        modifierExtraVnd: extraVnd,
        note: orderNote,
        fireImmediately,
      },
      isEn
        ? `Added ${orderQty}× ${activeMenuForOrder.name} to ${selectedTable.name}.`
        : `Đã thêm ${orderQty}× ${activeMenuForOrder.name} vào ${selectedTable.name}${
            fireImmediately ? ' và đẩy bếp KDS' : ' (chờ báo lên đợt)'
          }.`
    );
    if (res) setActiveMenuForOrder(null);
  };

  const handleAddKioskItem = (item: FnbMenuItemPro) => {
    if (item.is86d) return;
    setKioskCart((prev) => {
      const key = `${item.id}:default`;
      const idx = prev.findIndex((x) => x.key === key);
      if (idx !== -1) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          priceVnd: item.priceVnd,
          modifierExtraVnd: 0,
          modifiers: item.station === 'bar' ? ['Size M', '70% Đá', '70% Đường'] : [],
          qty: 1,
        },
      ];
    });
  };

  const handleSubmitKioskOrder = async () => {
    if (kioskCart.length === 0) return;
    const data = await callApi(
      '/api/pos-chain-pro/kiosk-order',
      'POST',
      {
        diningMode: kioskMode,
        customerPhone: kioskPhone,
        paymentMethod: kioskPayment,
        items: kioskCart,
      },
      isEn
        ? 'Kiosk ticket created and routed to Kitchen/Bar KDS!'
        : 'Đã phát số Kiosk và tự động định tuyến đơn tới trạm Bếp/Bar!'
    );
    if (data?.ticket) {
      setKioskCart([]);
      setKioskPhone('');
      setFeedback({
        kind: 'ok',
        text: isEn
          ? `Issued Kiosk Ticket #${data.ticket.ticketNo} (${fmtVnd(data.ticket.totalVnd)})`
          : `Đã in phiếu Kiosk số ${data.ticket.ticketNo} (${fmtVnd(
              data.ticket.totalVnd
            )}) — đang chuyển Bếp/Bar chế biến.`,
      });
    }
  };

  const handleAddReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resGuest.trim()) return;
    const ok = await callApi(
      '/api/pos-chain-pro/reservations',
      'POST',
      {
        type: resType,
        guestName: resGuest,
        phone: resPhone,
        partySize: resParty,
        scheduledTime: resTime,
        tableId: resTableId || undefined,
        note: resNote,
      },
      resType === 'reservation'
        ? `Đã giữ bàn đặt trước cho ${resGuest}.`
        : `Đã thêm ${resGuest} vào danh sách hàng chờ.`
    );
    if (ok) {
      setResGuest('');
      setResPhone('');
      setResNote('');
    }
  };

  const tableSubtotal = (t: FloorTableRecord) =>
    t.orders
      .filter((o) => o.status !== 'voided')
      .reduce((s, o) => s + (o.unitPriceVnd + o.modifierExtraVnd) * o.qty, 0);

  const selectedTableSeats = useMemo(() => {
    if (!selectedTable) return [];
    const set = new Set<number>();
    for (const o of selectedTable.orders) {
      if (o.status !== 'voided') set.add(o.seatNo);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [selectedTable]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
          {(
            [
              {
                id: 'floor',
                icon: LayoutGrid,
                label: isEn ? 'Visual Floor & Course Firing' : 'Sơ đồ Bàn & Lên món theo Đợt',
              },
              {
                id: 'kds_86',
                icon: ChefHat,
                label: isEn
                  ? `Multi-Station KDS & 86'd (${activeKdsCount})`
                  : `Đa trạm Bếp/Bar & Khóa món 86'd (${activeKdsCount})`,
              },
              {
                id: 'reservations',
                icon: CalendarClock,
                label: isEn
                  ? `Reservations & Waitlist (${state.reservationsWaitlist.filter((r) => r.status === 'waiting').length})`
                  : `Đặt bàn & Hàng chờ (${state.reservationsWaitlist.filter((r) => r.status === 'waiting').length})`,
              },
              {
                id: 'kiosk',
                icon: Tablet,
                label: isEn ? 'Self-Order Kiosk' : 'Chế độ Kiosk Tự gọi món',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {count86d > 0 && (
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              {count86d} {isEn ? 'item(s) 86d' : 'món đang khóa 86d'}
            </span>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Sync' : 'Đồng bộ'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SUB-TAB 1: VISUAL FLOOR PLAN + MODIFIERS + COURSE FIRING */}
      {subTab === 'floor' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left: Drag-and-drop Floor Plan Canvas */}
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'Sảnh chính', 'Sân vườn', 'Phòng VIP'] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneFilter(z)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      zoneFilter === z
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {z === 'all' ? (isEn ? 'All Zones' : 'Toàn bộ sơ đồ') : z}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setDragMode((v) => !v)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                  dragMode
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>
                  {dragMode
                    ? isEn
                      ? 'Dragging ON (Move tables)'
                      : 'Đang sửa Sơ đồ (Kéo thả bàn)'
                    : isEn
                    ? 'Edit Floor Layout'
                    : 'Kéo thả sắp xếp bàn'}
                </span>
              </button>
            </div>

            {/* Interactive Canvas */}
            <div
              ref={canvasRef}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              className="relative h-[380px] rounded-xl border border-slate-200 dark:border-slate-800 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px] bg-slate-50/70 dark:bg-slate-950 overflow-hidden select-none touch-none"
            >
              {filteredTables.map((t) => {
                const pos = localCoords[t.id] || { x: t.x, y: t.y };
                const isSelected = selectedTable?.id === t.id;
                const total = tableSubtotal(t);
                const mins = minutesSince(t.seatedAt);
                const unfiredCount = t.orders.filter(
                  (o) => !o.courseFired && o.status !== 'voided'
                ).length;

                const toneClass =
                  t.status === 'occupied'
                    ? 'border-amber-400 bg-amber-50/95 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100'
                    : t.status === 'billing'
                    ? 'border-indigo-500 bg-indigo-50/95 dark:bg-indigo-950/70 text-indigo-950 dark:text-indigo-100'
                    : t.status === 'reserved'
                    ? 'border-violet-400 bg-violet-50/95 dark:bg-violet-950/70 text-violet-950 dark:text-violet-100'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';

                return (
                  <button
                    key={t.id}
                    type="button"
                    onPointerDown={() => {
                      setSelectedTableId(t.id);
                      if (dragMode) setDraggingId(t.id);
                    }}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-32 rounded-xl border-2 p-2.5 text-left transition-shadow ${toneClass} ${
                      isSelected ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-950 shadow-md' : 'shadow-xs'
                    } ${dragMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-extrabold truncate">{t.name}</span>
                      <span className="font-mono-num text-[10px] opacity-75">
                        {t.guestCount || t.seats}g
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] font-semibold opacity-80">
                      {t.status === 'occupied'
                        ? `${mins}p · ${t.orders.length} món`
                        : t.status === 'billing'
                        ? isEn
                          ? 'Requesting bill'
                          : 'Chờ thanh toán'
                        : t.status === 'reserved'
                        ? `Đặt ${t.reservationTime || ''}`
                        : isEn
                        ? 'Available'
                        : 'Bàn trống'}
                    </div>
                    {total > 0 && (
                      <div className="mt-1 font-mono-num text-[11px] font-bold tabular-nums">
                        {fmtVnd(total)}
                      </div>
                    )}
                    {unfiredCount > 0 && (
                      <div className="mt-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        {unfiredCount} món chờ lên đợt
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Menu Grid to add to Selected Table */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {isEn
                    ? `Quick Add to ${selectedTable?.name || 'Table'} (${state.fnbMenu.length} items)`
                    : `Gọi nhanh cho ${selectedTable?.name || 'Bàn'} (${state.fnbMenu.length} món · Đồng bộ ERP)`}
                </span>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Đồng bộ thực đơn ERP
                </button>
              </div>
              {state.fnbMenu.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
                  Chưa có món nào trong thực đơn POS F&B. Vào <strong>ERP → Master Setup → Sản phẩm &amp; SKU</strong> bật kênh <strong>POS F&B</strong> hoặc <strong>Liên kết 3 nơi</strong> để tự động hiển thị tại đây.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {state.fnbMenu.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={m.is86d || !selectedTable}
                      onClick={() => openModifierModal(m)}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        m.is86d
                          ? 'border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 opacity-60 cursor-not-allowed'
                          : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400 bg-white dark:bg-slate-950 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                          {m.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className="font-mono-num font-semibold text-indigo-600 dark:text-indigo-400">
                          {fmtVnd(m.priceVnd)}
                        </span>
                        {m.is86d ? (
                          <span className="text-[10px] font-bold text-rose-600">Hết (86d)</span>
                        ) : (
                          <span className="text-[10px] text-slate-400">
                            {m.station === 'bar' ? 'Bar' : m.station === 'dessert' ? 'Bánh' : 'Bếp'}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Selected Table Operations, Course Firing, Transfer/Merge & Split by Seat */}
          <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            {selectedTable ? (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {selectedTable.name}
                      </h3>
                      <span className="text-xs text-slate-500">
                        {selectedTable.zone} · {selectedTable.seats} ghế
                      </span>
                    </div>
                    {selectedTable.reservationName && (
                      <div className="text-xs text-violet-600 dark:text-violet-400 mt-0.5">
                        Đặt trước: {selectedTable.reservationName} ({selectedTable.reservationTime})
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">Tạm tính bàn</div>
                    <div className="font-mono-num text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                      {fmtVnd(tableSubtotal(selectedTable))}
                    </div>
                  </div>
                </div>

                {/* Course Firing Bar */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-orange-500" />
                    <span>{isEn ? 'Course Firing (Send to Kitchen)' : 'Báo lên món theo đợt (Course Firing)'}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['appetizer', 'main', 'dessert'] as const).map((course) => {
                      const pendingCount = selectedTable.orders.filter(
                        (o) => o.course === course && !o.courseFired && o.status !== 'voided'
                      ).length;
                      return (
                        <button
                          key={course}
                          type="button"
                          disabled={busy || pendingCount === 0}
                          onClick={() =>
                            callApi(
                              `/api/pos-chain-pro/tables/${selectedTable.id}/fire-course`,
                              'POST',
                              { course },
                              `Đã báo bếp lên ${COURSE_LABELS[course].vi} cho ${selectedTable.name}!`
                            )
                          }
                          className={`rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                            pendingCount > 0
                              ? 'border-orange-400 bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-200 hover:bg-orange-100'
                              : 'border-slate-200 dark:border-slate-800 text-slate-400 opacity-60 cursor-not-allowed'
                          }`}
                        >
                          <div>
                            {course === 'appetizer'
                              ? 'Lên Đợt 1'
                              : course === 'main'
                              ? 'Lên Món chính'
                              : 'Lên Tráng miệng'}
                          </div>
                          <div className="font-mono-num text-[10px]">
                            {pendingCount > 0 ? `${pendingCount} món chờ` : 'Đã báo hết'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Table Order Lines */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 max-h-60 overflow-y-auto">
                  {selectedTable.orders.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Bàn đang trống. Chọn món bên trái để bắt đầu gọi món kèm Topping/Đợt lên món.
                    </div>
                  ) : (
                    selectedTable.orders.map((ord) => (
                      <div key={ord.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span className="font-mono-num text-indigo-600 dark:text-indigo-400">
                              {ord.qty}×
                            </span>
                            <span className="truncate">{ord.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Ghế #{ord.seatNo} ·{' '}
                            {ord.course === 'appetizer'
                              ? 'Khai vị'
                              : ord.course === 'main'
                              ? 'Món chính'
                              : 'Tráng miệng'}{' '}
                            ·{' '}
                            <span
                              className={
                                ord.courseFired
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : 'text-amber-600 dark:text-amber-400 font-semibold'
                              }
                            >
                              {ord.courseFired
                                ? ord.status === 'served'
                                  ? 'Đã lên bàn'
                                  : ord.status === 'ready'
                                  ? 'Bếp đã xong'
                                  : 'Đang chế biến'
                                : 'Chờ báo đợt'}
                            </span>
                          </div>
                          {ord.modifiers.length > 0 && (
                            <div className="text-[11px] text-slate-500 italic">
                              {ord.modifiers.join(', ')}
                            </div>
                          )}
                          {ord.note && (
                            <div className="text-[11px] text-orange-600 dark:text-orange-400">
                              Ghi chú bếp: {ord.note}
                            </div>
                          )}
                        </div>
                        <div className="font-mono-num font-bold text-slate-900 dark:text-white shrink-0">
                          {fmtVnd((ord.unitPriceVnd + ord.modifierExtraVnd) * ord.qty)}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Transfer / Merge Table */}
                {selectedTable.orders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <select
                      value={transferMode}
                      onChange={(e) => setTransferMode(e.target.value as 'transfer' | 'merge')}
                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                    >
                      <option value="transfer">Chuyển sang</option>
                      <option value="merge">Gộp vào</option>
                    </select>
                    <select
                      value={transferTargetId}
                      onChange={(e) => setTransferTargetId(e.target.value)}
                      className="flex-1 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      <option value="">Chọn bàn đích...</option>
                      {state.floorTables
                        .filter((t) => t.id !== selectedTable.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.status === 'available' ? 'Trống' : 'Có khách'})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !transferTargetId}
                      onClick={async () => {
                        const ok = await callApi(
                          '/api/pos-chain-pro/tables/transfer-merge',
                          'POST',
                          {
                            fromTableId: selectedTable.id,
                            toTableId: transferTargetId,
                            mode: transferMode,
                          },
                          transferMode === 'merge'
                            ? 'Đã gộp bàn thành công.'
                            : 'Đã chuyển bàn thành công.'
                        );
                        if (ok) {
                          setSelectedTableId(transferTargetId);
                          setTransferTargetId('');
                        }
                      }}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      Thực hiện
                    </button>
                  </div>
                )}

                {/* Split Bill by Seat + Full Settle */}
                {selectedTable.orders.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {selectedTableSeats.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                          <Split className="w-3 h-3" /> Tách thanh toán theo ghế:
                        </span>
                        {selectedTableSeats.map((seat) => {
                          const seatAmt = selectedTable.orders
                            .filter((o) => o.seatNo === seat && o.status !== 'voided')
                            .reduce((s, o) => s + (o.unitPriceVnd + o.modifierExtraVnd) * o.qty, 0);
                          return (
                            <button
                              key={seat}
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                callApi(
                                  `/api/pos-chain-pro/tables/${selectedTable.id}/settle`,
                                  'POST',
                                  { seatNo: seat },
                                  `Đã tách thanh toán riêng Ghế #${seat} (${fmtVnd(seatAmt)}).`
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                            >
                              Ghế #{seat} ({fmtVnd(seatAmt)})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/pos-chain-pro/tables/${selectedTable.id}/settle`,
                          'POST',
                          {},
                          `Đã thanh toán toàn bộ ${selectedTable.name} (${fmtVnd(
                            tableSubtotal(selectedTable)
                          )}) và giải phóng bàn!`
                        )
                      }
                      className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>
                        Thanh toán &amp; Trả bàn {selectedTable.name} ({fmtVnd(tableSubtotal(selectedTable))})
                      </span>
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: MULTI-STATION KDS & 86'D OUT-OF-STOCK SYNC */}
      {subTab === 'kds_86' && (
        <div className="space-y-4">
          {/* 3 Kitchen/Bar Stations */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(['hot_kitchen', 'bar', 'dessert'] as const).map((station) => {
              const meta = STATION_META[station];
              const Icon = meta.icon;
              const stationTickets = state.floorTables.flatMap((t) =>
                t.orders
                  .filter(
                    (o) =>
                      o.station === station &&
                      o.courseFired &&
                      o.status !== 'served' &&
                      o.status !== 'voided'
                  )
                  .map((o) => ({ tableId: t.id, tableName: t.name, item: o }))
              );
              const kioskTickets = state.kioskOrders.flatMap((k) =>
                k.status === 'in_kitchen'
                  ? k.items
                      .filter((it) => it.station === station)
                      .map((it, idx) => ({
                        key: `${k.id}_${idx}`,
                        ticketNo: k.ticketNo,
                        diningMode: k.diningMode,
                        item: it,
                        createdAt: k.createdAt,
                      }))
                  : []
              );

              return (
                <div
                  key={station}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${meta.tone}`} />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {isEn ? meta.en : meta.vi}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-slate-500">
                      {stationTickets.length + kioskTickets.length} đơn
                    </span>
                  </div>

                  {stationTickets.length === 0 && kioskTickets.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Trạm đang rảnh, chưa có món chờ chế biến.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {stationTickets.map(({ tableId, tableName, item }) => {
                        const elapsed = minutesSince(item.firedAt || item.createdAt);
                        return (
                          <div
                            key={item.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {tableName} · Ghế #{item.seatNo}
                              </span>
                              <span
                                className={`font-mono-num text-[11px] font-bold inline-flex items-center gap-1 ${
                                  elapsed >= 15 ? 'text-rose-600' : 'text-amber-600'
                                }`}
                              >
                                <Clock className="w-3 h-3" /> {elapsed}p
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              {item.qty}× {item.name}
                            </div>
                            {item.modifiers.length > 0 && (
                              <div className="text-[11px] text-slate-500">
                                {item.modifiers.join(' · ')}
                              </div>
                            )}
                            {item.note && (
                              <div className="text-[11px] font-medium text-orange-600 dark:text-orange-400">
                                Note: {item.note}
                              </div>
                            )}
                            <div className="flex items-center gap-1.5 pt-1">
                              {item.status === 'cooking' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    callApi(
                                      `/api/pos-chain-pro/tables/${tableId}/order/${item.id}`,
                                      'PATCH',
                                      { status: 'ready' },
                                      `Báo món ${item.name} (${tableName}) đã xong!`
                                    )
                                  }
                                  className="flex-1 h-7.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Xong món (Ready)
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  callApi(
                                    `/api/pos-chain-pro/tables/${tableId}/order/${item.id}`,
                                    'PATCH',
                                    { status: 'served' },
                                    `Đã ra món ${item.name} tại ${tableName}.`
                                  )
                                }
                                className="flex-1 h-7.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Đã ra bàn (Bump)
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {kioskTickets.map((kt) => (
                        <div
                          key={kt.key}
                          className="rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold text-indigo-700 dark:text-indigo-300">
                            <span>Kiosk #{kt.ticketNo}</span>
                            <span>{kt.diningMode === 'takeaway' ? 'Mang đi' : 'Tại chỗ'}</span>
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {kt.item.qty}× {kt.item.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 86'd Instant Out-of-Stock Sync Board */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Ban className="w-4 h-4 text-rose-600" />
                  <span>
                    Khóa món Hết nguyên liệu tức thời (86&apos;d Out-of-Stock Sync)
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bếp bấm 1 chạm để khóa món hết hàng — đồng bộ ẩn/khóa ngay lập tức trên POS Thu ngân, Menu QR tại bàn, Self-Order Kiosk và sàn giao đồ ăn.
                </p>
              </div>
            </div>

            {state.fnbMenu.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
                Chưa có món POS F&B nào để khóa 86&apos;d. Hãy bật kênh <strong>POS F&B</strong> cho sản phẩm trong <strong>ERP → Master Setup → Sản phẩm</strong>.
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
              {state.fnbMenu.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    callApi(
                      `/api/pos-chain-pro/menu/${m.id}/86`,
                      'PATCH',
                      { is86d: !m.is86d },
                      !m.is86d
                        ? `Đã KHÓA 86'd món "${m.name}" đồng bộ toàn bộ POS, QR & Kiosk!`
                        : `Đã MỞ BÁN LẠI món "${m.name}" trên tất cả kênh.`
                    )
                  }
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    m.is86d
                      ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/50'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-slate-50/50 dark:bg-slate-950'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                    {m.name}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-mono-num text-slate-500">{fmtVnd(m.priceVnd)}</span>
                    <span
                      className={`font-bold ${
                        m.is86d
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {m.is86d ? "ĐANG KHÓA 86'd" : 'Đang bán'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: RESERVATIONS & WAITLIST */}
      {subTab === 'reservations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleAddReservation}
            className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tạo Đặt bàn trước / Thêm Hàng chờ
            </h3>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs">
              <button
                type="button"
                onClick={() => setResType('reservation')}
                className={`py-1.5 rounded-md font-semibold cursor-pointer ${
                  resType === 'reservation'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Đặt bàn trước
              </button>
              <button
                type="button"
                onClick={() => setResType('waitlist')}
                className={`py-1.5 rounded-md font-semibold cursor-pointer ${
                  resType === 'waitlist'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Hàng chờ (Waitlist)
              </button>
            </div>
            <input
              type="text"
              required
              value={resGuest}
              onChange={(e) => setResGuest(e.target.value)}
              placeholder="Tên khách / Nhóm khách"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={resPhone}
                onChange={(e) => setResPhone(e.target.value)}
                placeholder="SĐT SMS/Zalo"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num"
              />
              <input
                type="number"
                min={1}
                max={30}
                value={resParty}
                onChange={(e) => setResParty(Number(e.target.value) || 2)}
                placeholder="Số khách"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={resTime}
                onChange={(e) => setResTime(e.target.value)}
                placeholder="Giờ đến (vd 19:30)"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <select
                value={resTableId}
                onChange={(e) => setResTableId(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="">Chọn bàn giữ chỗ...</option>
                {state.floorTables
                  .filter((t) => t.status === 'available')
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.seats} ghế)
                    </option>
                  ))}
              </select>
            </div>
            <input
              type="text"
              value={resNote}
              onChange={(e) => setResNote(e.target.value)}
              placeholder="Ghi chú (sinh nhật, ghế trẻ em, phòng lạnh...)"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{resType === 'reservation' ? 'Xác nhận Đặt bàn' : 'Thêm vào Hàng chờ'}</span>
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Danh sách Đặt bàn &amp; Hàng chờ Trực tiếp ({state.reservationsWaitlist.length})
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.reservationsWaitlist.map((r) => (
                <div
                  key={r.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {r.guestName}
                      </span>
                      <span className="text-slate-500">
                        {r.type === 'reservation' ? 'Đặt trước' : 'Hàng chờ'} · {r.partySize} khách ·{' '}
                        {r.scheduledTime}
                      </span>
                      {r.tableName && (
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {r.tableName}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {r.phone || 'Chưa có SĐT'}
                      {r.note ? ` · ${r.note}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {r.status === 'waiting' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callApi(
                              `/api/pos-chain-pro/reservations/${r.id}`,
                              'PATCH',
                              { status: 'notified' },
                              `Đã gửi tin nhắn gọi bàn tới ${r.guestName} (${r.phone}).`
                            )
                          }
                          className="h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Bell className="w-3 h-3" /> Gọi khách
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callApi(
                              `/api/pos-chain-pro/reservations/${r.id}`,
                              'PATCH',
                              { status: 'seated' },
                              `Đã xếp khách ${r.guestName} vào bàn!`
                            )
                          }
                          className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Vào bàn
                        </button>
                      </>
                    )}
                    {r.status === 'notified' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/pos-chain-pro/reservations/${r.id}`,
                            'PATCH',
                            { status: 'seated' },
                            `Khách ${r.guestName} đã vào bàn.`
                          )
                        }
                        className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        Đã vào bàn
                      </button>
                    )}
                    {r.status === 'seated' && (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Đã xếp bàn
                      </span>
                    )}
                    {r.status === 'cancelled' && (
                      <span className="text-slate-400">Đã hủy</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: SELF-ORDER KIOSK MODE */}
      {subTab === 'kiosk' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <UtensilsCrossed className="w-5 h-5 text-indigo-600" />
                  <span>NEXO Self-Order Kiosk — Chạm chọn món tự động</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Món bị khóa 86&apos;d sẽ tự động ẩn/khóa. Đơn hoàn tất phát số thứ tự và bắn thẳng tới Bếp/Quầy Bar.
                </p>
              </div>
              <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs">
                <button
                  type="button"
                  onClick={() => setKioskMode('dine_in')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                    kioskMode === 'dine_in'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Dùng tại quán
                </button>
                <button
                  type="button"
                  onClick={() => setKioskMode('takeaway')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                    kioskMode === 'takeaway'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Mang đi (Takeaway)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'Món chính', 'Khai vị', 'Đồ uống', 'Tráng miệng', 'Combo'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setKioskCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      kioskCategory === cat
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat === 'all' ? 'Tất cả món' : cat}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {state.fnbMenu
                .filter((m) => kioskCategory === 'all' || m.category === kioskCategory)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={m.is86d}
                    onClick={() => handleAddKioskItem(m)}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      m.is86d
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 opacity-50 cursor-not-allowed'
                        : 'border-slate-200 dark:border-slate-800 hover:border-indigo-500 hover:shadow-sm bg-white dark:bg-slate-950 cursor-pointer'
                    }`}
                  >
                    <div className="text-xs text-slate-400">{m.category}</div>
                    <div className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                      {m.name}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-mono-num text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                        {fmtVnd(m.priceVnd)}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {m.is86d ? 'Tạm hết' : '+ Chọn'}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-indigo-600" />
                  Đơn Kiosk ({kioskCart.reduce((s, x) => s + x.qty, 0)} món)
                </span>
                {kioskCart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setKioskCart([])}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Xóa hết
                  </button>
                )}
              </div>

              {kioskCart.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Khách chạm món bên trái để thêm vào đơn Kiosk.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {kioskCart.map((item) => (
                    <div key={item.key} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.qty}× {item.name}
                        </div>
                        {item.modifiers.length > 0 && (
                          <div className="text-[10px] text-slate-500">{item.modifiers.join(', ')}</div>
                        )}
                      </div>
                      <span className="font-mono-num font-bold shrink-0">
                        {fmtVnd((item.priceVnd + item.modifierExtraVnd) * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <input
                type="text"
                value={kioskPhone}
                onChange={(e) => setKioskPhone(e.target.value)}
                placeholder="SĐT tích điểm thành viên (không bắt buộc)"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-num"
              />
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                {(
                  [
                    { id: 'vietqr', label: 'VietQR' },
                    { id: 'card', label: 'Thẻ Tap' },
                    { id: 'cash_counter', label: 'Trả quầy' },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setKioskPayment(pm.id)}
                    className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                      kioskPayment === pm.id
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={busy || kioskCart.length === 0}
                onClick={handleSubmitKioskOrder}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
              >
                Xác nhận &amp; Lấy số (
                {fmtVnd(
                  kioskCart.reduce((s, x) => s + (x.priceVnd + x.modifierExtraVnd) * x.qty, 0)
                )}
                )
              </button>

              {state.kioskOrders.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500">Số Kiosk mới phát:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.kioskOrders.slice(0, 6).map((k) => (
                      <span
                        key={k.id}
                        className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 font-mono-num text-[11px] font-bold text-indigo-700 dark:text-indigo-300"
                      >
                        {k.ticketNo} · {fmtVnd(k.totalVnd)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODIFIER & TOPPING COMPOSER MODAL */}
      {activeMenuForOrder && selectedTable && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {activeMenuForOrder.name}
                </h4>
                <div className="text-xs text-slate-500">
                  {selectedTable.name} · Giá gốc {fmtVnd(activeMenuForOrder.priceVnd)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMenuForOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeMenuForOrder.modifierGroups.map((grp) => (
              <div key={grp.id} className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {grp.name} {grp.multiSelect ? '(Chọn nhiều)' : '(Chọn 1)'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {grp.options.map((opt) => {
                    const active = (selectedMods[grp.id] || []).includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleModifierOption(grp.id, opt.id, grp.multiSelect)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="text-[11px] text-slate-500">Số lượng</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={orderQty}
                  onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Ghế số (Split)</label>
                <input
                  type="number"
                  min={1}
                  max={selectedTable.seats}
                  value={orderSeatNo}
                  onChange={(e) => setOrderSeatNo(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Đợt lên món</label>
                <select
                  value={orderCourse}
                  onChange={(e) => setOrderCourse(e.target.value as FnbCourseId)}
                  className="mt-1 w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="appetizer">Đợt 1 · Khai vị</option>
                  <option value="main">Đợt 2 · Món chính</option>
                  <option value="dessert">Đợt 3 · Tráng miệng</option>
                </select>
              </div>
            </div>

            <input
              type="text"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Ghi chú riêng cho Bếp/Bar (vd: ít hành, chín tái...)"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={fireImmediately}
                onChange={(e) => setFireImmediately(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Báo bếp chế biến ngay (bỏ chọn để giữ chờ &ldquo;Course Firing&rdquo;)</span>
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmAddOrder}
              className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              Xác nhận thêm (
              {fmtVnd(
                (activeMenuForOrder.priceVnd +
                  computeSelectedModifiers(activeMenuForOrder).extraVnd) *
                  orderQty
              )}
              )
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PosFnbChainProPanel;
