import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Flame,
  PackageCheck,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Store,
  Truck,
  Wrench,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

function fmtNum(v: number): string {
  return Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

export function AdminChainOpsPanel() {
  const { apiFetch, showToast } = useStore();
  const [tab, setTab] = useState<
    | 'hq_orders'
    | 'branch_pos'
    | 'roast_preorders'
    | 'roastery_board'
    | 'equipment_fleet'
    | 'waitlist'
    | 'franchise'
    | 'office_catering'
  >('hq_orders');
  const [loading, setLoading] = useState(true);

  const [hqOrders, setHqOrders] = useState<any[]>([]);
  const [branchOrders, setBranchOrders] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalStores: 0,
    pendingHqOrders: 0,
    hqRevenueVnd: 0,
    pendingBranchPos: 0,
  });

  const [roastPreorders, setRoastPreorders] = useState<any[]>([]);
  const [waitlistRows, setWaitlistRows] = useState<any[]>([]);
  const [franchiseApps, setFranchiseApps] = useState<any[]>([]);
  const [cateringInquiries, setCateringInquiries] = useState<any[]>([]);
  const [batchNotifying, setBatchNotifying] = useState(false);

  // Roastery Production Board state
  const [drumSizeKg, setDrumSizeKg] = useState<number>(15);
  const [roasteryBoard, setRoasteryBoard] = useState<any | null>(null);

  // Equipment QR Service Fleet state
  const [equipmentUnits, setEquipmentUnits] = useState<any[]>([]);
  const [equipmentLogs, setEquipmentLogs] = useState<any[]>([]);
  const [newEquipModel, setNewEquipModel] = useState('');
  const [newEquipClient, setNewEquipClient] = useState('');
  const [newEquipSerial, setNewEquipSerial] = useState('');
  const [newEquipAddress, setNewEquipAddress] = useState('');
  const [newEquipType, setNewEquipType] = useState('loaner');
  const [creatingEquip, setCreatingEquip] = useState(false);

  const [serviceUnitId, setServiceUnitId] = useState<number | null>(null);
  const [serviceSummary, setServiceSummary] = useState('');
  const [serviceParts, setServiceParts] = useState('');
  const [serviceTech, setServiceTech] = useState('ROAR Tech Team');
  const [savingService, setSavingService] = useState(false);
  const [qrPrintUnit, setQrPrintUnit] = useState<{ unit: any; dataUrl: string } | null>(null);

  const loadRoasteryBoard = useCallback(
    async (drumKg: number) => {
      try {
        const res = await apiFetch(`/api/admin/roastery-production-board?drumKg=${drumKg}`);
        if (res.ok) {
          setRoasteryBoard(await res.json());
        }
      } catch {
        // ignore
      }
    },
    [apiFetch]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [chainRes, roastRes, waitRes, leadsRes, boardRes, equipRes] = await Promise.all([
        apiFetch('/api/admin/chain-ops/overview'),
        apiFetch('/api/admin/roast-schedule/overview'),
        apiFetch('/api/admin/restock-alerts'),
        apiFetch('/api/admin/expansion-leads'),
        apiFetch(`/api/admin/roastery-production-board?drumKg=${drumSizeKg}`),
        apiFetch('/api/admin/equipment'),
      ]);
      if (chainRes.ok) {
        const d = await chainRes.json();
        setHqOrders(d.hqOrders || []);
        setBranchOrders(d.branchOrders || []);
        if (d.stats) setStats(d.stats);
      }
      if (roastRes.ok) {
        const d = await roastRes.json();
        setRoastPreorders(d.preorders || []);
      }
      if (waitRes.ok) {
        const d = await waitRes.json();
        setWaitlistRows(d.alerts || d || []);
      }
      if (leadsRes.ok) {
        const d = await leadsRes.json();
        setFranchiseApps(d.franchiseApps || []);
        setCateringInquiries(d.cateringInquiries || []);
      }
      if (boardRes.ok) {
        setRoasteryBoard(await boardRes.json());
      }
      if (equipRes.ok) {
        const d = await equipRes.json();
        setEquipmentUnits(d.units || []);
        setEquipmentLogs(d.recentLogs || []);
      }
    } catch {
      showToast('Không thể tải dữ liệu Trung tâm Chuỗi & Cung ứng.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, showToast, drumSizeKg]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateHqOrderStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/chain-ops/hq-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || 'Lỗi cập nhật trạng thái đơn cung ứng.');
      return;
    }
    showToast(
      d.inventoryCredited
        ? 'Đã đánh dấu Đã giao & tự động quy đổi cộng tồn kho BOM vào điểm bán!'
        : `Đã cập nhật đơn HQ sang trạng thái: ${status}`
    );
    await loadAll();
  };

  const updateBranchPoStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/chain-ops/branch-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật PO chi nhánh → ${status}`);
      await loadAll();
    }
  };

  const updateRoastPreorderStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/roast-schedule/preorders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật đặt trước mẻ rang → ${status}`);
      await loadAll();
    }
  };

  const updateFranchiseStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/franchise/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật hồ sơ nhượng quyền → ${status}`);
      await loadAll();
    }
  };

  const updateCateringStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/office-catering/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật yêu cầu Văn phòng / Sự kiện → ${status}`);
      await loadAll();
    }
  };

  const handleBatchNotifyWaitlist = async (sku?: string) => {
    setBatchNotifying(true);
    try {
      const res = await apiFetch('/api/admin/restock-alerts/notify-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sku: sku || '' }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Đã báo hàng về cho ${d.notifiedCount || 0} khách chờ (Zalo ZNS: ${d.znsSentCount || 0}).`);
        await loadAll();
      } else {
        showToast(d.error || 'Không thể gửi thông báo hàng loạt.');
      }
    } finally {
      setBatchNotifying(false);
    }
  };

  const handleCreateEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEquipModel.trim() || !newEquipClient.trim()) return;
    setCreatingEquip(true);
    try {
      const res = await apiFetch('/api/admin/equipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelName: newEquipModel.trim(),
          clientName: newEquipClient.trim(),
          serialNumber: newEquipSerial.trim(),
          locationAddress: newEquipAddress.trim(),
          ownershipType: newEquipType,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || 'Không thể đăng ký thiết bị mới.');
        return;
      }
      showToast(`Đã đăng ký máy pha mã QR ${d.unitCode}.`);
      setNewEquipModel('');
      setNewEquipClient('');
      setNewEquipSerial('');
      setNewEquipAddress('');
      await loadAll();
    } finally {
      setCreatingEquip(false);
    }
  };

  const handleSaveServiceLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceUnitId || !serviceSummary.trim()) return;
    setSavingService(true);
    try {
      const res = await apiFetch(`/api/admin/equipment/${serviceUnitId}/service-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: serviceSummary.trim(),
          partsReplaced: serviceParts.trim(),
          technicianName: serviceTech.trim() || 'ROAR Tech Team',
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || 'Không thể lưu nhật ký bảo trì.');
        return;
      }
      showToast('Đã ghi nhận bảo trì & chuyển máy về trạng thái Ổn định!');
      setServiceUnitId(null);
      setServiceSummary('');
      setServiceParts('');
      await loadAll();
    } finally {
      setSavingService(false);
    }
  };

  const handleOpenQrPrint = async (unit: any) => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/bao-tri-thiet-bi/${encodeURIComponent(unit.unit_code)}`
        : `/bao-tri-thiet-bi/${unit.unit_code}`;
    try {
      const dataUrl = await QRCode.toDataURL(url, { width: 220, margin: 1 });
      setQrPrintUnit({ unit, dataUrl });
    } catch {
      showToast('Không thể tạo mã QR.');
    }
  };

  const pendingWaitlist = waitlistRows.filter((w) => w.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
            Trung Tâm Chuỗi Quán ROAR Café (BOM/HQ), PO Chi Nhánh &amp; Mẻ Rang
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
            Duyệt đơn cung ứng nguyên vật liệu từ Quán / Xe / Kiosk (tự cộng kho BOM khi giao), duyệt PO đại lý chuỗi, quản lý đặt trước lịch rang và báo hàng về 1 chạm.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Làm mới
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Điểm bán ROAR Café</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{stats.totalStores}</p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Đơn HQ BOM chờ xử lý</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {stats.pendingHqOrders}
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Doanh số cung ứng chuỗi</p>
          <p className="text-xl font-bold tabular-nums mt-1 text-[#00552B] dark:text-[#C6A667]">
            {fmtVnd(stats.hqRevenueVnd)}
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Khách chờ hàng về (Pending)</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{pendingWaitlist.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/6 w-fit max-w-full">
        {[
          { id: 'hq_orders', label: `Đơn NVL Chuỗi ROAR Café (${hqOrders.length})`, icon: Store },
          { id: 'roastery_board', label: `Điều Phối Mẻ Rang (${roasteryBoard?.totalKg || 0} kg)`, icon: ClipboardList },
          { id: 'equipment_fleet', label: `Bảo Trì Máy Pha QR (${equipmentUnits.length})`, icon: Wrench },
          { id: 'branch_pos', label: `PO Chi Nhánh B2B (${branchOrders.length})`, icon: Truck },
          { id: 'roast_preorders', label: `Đặt Trước Lịch Rang (${roastPreorders.length})`, icon: Flame },
          { id: 'waitlist', label: `Chờ Hàng Về (${pendingWaitlist.length})`, icon: Bell },
          { id: 'franchise', label: `Hồ Sơ Nhượng Quyền (${franchiseApps.length})`, icon: Building2 },
          { id: 'office_catering', label: `Văn Phòng & Sự Kiện (${cateringInquiries.length})`, icon: Briefcase },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white dark:bg-[#0D1511] text-[#00552B] dark:text-[#C6A667] shadow-sm'
                  : 'text-[#202020]/70 dark:text-white/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-[#202020]/10 dark:border-white/10 animate-pulse bg-[#202020]/5" />
      ) : (
        <>
          {/* TAB 1: ROAR CAFÉ CHAIN HQ ORDERS */}
          {tab === 'hq_orders' && (
            <div className="space-y-3">
              {hqOrders.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có đơn cung ứng nguyên vật liệu nào từ chuỗi Quán / Xe / Kiosk ROAR Café.
                </div>
              ) : (
                hqOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {ord.order_code} · {ord.store_name} ({ord.store_code})
                        </p>
                        <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
                          Chủ chuỗi: {ord.owner_name || ord.owner_email || '—'} · Quản lý: {ord.manager_name || '—'}{' '}
                          {ord.manager_phone ? `(${ord.manager_phone})` : ''}
                        </p>
                        {ord.store_address && (
                          <p className="text-xs text-[#202020]/55 dark:text-white/55">Giao tới: {ord.store_address}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold tabular-nums">{fmtVnd(ord.total_vnd)}</span>
                        <select
                          value={ord.status}
                          onChange={(e) => updateHqOrderStatus(ord.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                        >
                          <option value="submitted">Chờ duyệt</option>
                          <option value="approved">Đã duyệt</option>
                          <option value="preparing">Đang soạn hàng</option>
                          <option value="shipped">Đang giao</option>
                          <option value="delivered">Đã giao (Tự cộng kho BOM)</option>
                          <option value="cancelled">Hủy đơn</option>
                        </select>
                        {ord.inventory_credited ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#7CE0AD]">
                            <PackageCheck className="w-3.5 h-3.5" />
                            Đã cộng kho BOM
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {(ord.items || []).map((it: any, i: number) => (
                        <div
                          key={i}
                          className="px-3 py-2 rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] flex justify-between gap-2 tabular-nums"
                        >
                          <span className="truncate">{it.nameVi}</span>
                          <span className="font-mono text-[#00552B] dark:text-[#C6A667] shrink-0">
                            {it.packQty} {it.packLabel} (+{fmtNum(it.totalBaseQty)}{it.baseUnit})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: MULTI-BRANCH B2B POS */}
          {tab === 'branch_pos' && (
            <div className="space-y-3">
              {branchOrders.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có PO chi nhánh B2B nào từ cổng /chuoi-quan-chi-nhanh.
                </div>
              ) : (
                branchOrders.map((po) => (
                  <div
                    key={po.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {po.po_number} · {po.branch_name} ({po.branch_code})
                      </p>
                      <p className="text-[#202020]/65 dark:text-white/65 tabular-nums">
                        {po.total_kg} kg · {fmtVnd(po.total_vnd)} · Chủ tài khoản: {po.owner_name || po.owner_email}
                      </p>
                    </div>
                    <select
                      value={po.status}
                      onChange={(e) => updateBranchPoStatus(po.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="submitted">Đã tiếp nhận</option>
                      <option value="roasting">Đang rang</option>
                      <option value="shipped">Đang giao hàng</option>
                      <option value="completed">Hoàn tất</option>
                      <option value="cancelled">Đã hủy</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: ROAST SCHEDULE PRE-ORDERS */}
          {tab === 'roast_preorders' && (
            <div className="space-y-3">
              {roastPreorders.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có khách đặt trước mẻ rang tuần này.
                </div>
              ) : (
                roastPreorders.map((rp) => (
                  <div
                    key={rp.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {rp.preorder_code} · {rp.product_name_vi}
                      </p>
                      <p className="text-[#202020]/70 dark:text-white/70 tabular-nums">
                        {rp.customer_name} ({rp.customer_phone}) · {rp.quantity_kg} kg · {rp.grind_option} · {fmtVnd(rp.total_vnd)}
                      </p>
                    </div>
                    <select
                      value={rp.status}
                      onChange={(e) => updateRoastPreorderStatus(rp.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="reserved">Đã giữ suất</option>
                      <option value="roasting">Đang rang</option>
                      <option value="shipped">Đã gửi ĐVVC</option>
                      <option value="completed">Hoàn tất</option>
                      <option value="cancelled">Đã hủy</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: BACK-IN-STOCK WAITLIST 1-CLICK BATCH NOTIFY */}
          {tab === 'waitlist' && (
            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Danh Sách Khách Chờ Hàng Về / Mẻ Rang Mới ({pendingWaitlist.length} đang chờ)
                  </h3>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">
                    Bấm 1 lần để gửi thông báo hàng loạt qua Zalo ZNS cho toàn bộ khách đang chờ.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={batchNotifying || pendingWaitlist.length === 0}
                  onClick={() => handleBatchNotifyWaitlist()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {batchNotifying ? 'Đang gửi hàng loạt...' : `Báo hàng loạt (${pendingWaitlist.length} khách)`}
                </button>
              </div>
              {waitlistRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#202020]/60">Chưa có đăng ký chờ hàng về nào.</div>
              ) : (
                <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
                  {waitlistRows.slice(0, 50).map((w: any) => (
                    <div key={w.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                          {w.product_name || w.sku} <span className="font-mono text-[#202020]/55">({w.sku})</span>
                        </p>
                        <p className="text-[#202020]/65 dark:text-white/65">
                          SĐT: {w.contact_phone || '—'} · Email: {w.contact_email || '—'}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          w.status === 'notified' ? 'text-[#00552B] dark:text-[#7CE0AD]' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {w.status === 'notified' ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                        {w.status === 'notified' ? 'Đã báo khách' : 'Đang chờ hàng'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: FRANCHISE APPLICATIONS */}
          {tab === 'franchise' && (
            <div className="space-y-3">
              {franchiseApps.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có hồ sơ đăng ký nhượng quyền ROAR Café nào.
                </div>
              ) : (
                franchiseApps.map((fa) => (
                  <div
                    key={fa.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {fa.application_code} · Gói {String(fa.package_tier || '').toUpperCase()} · {fa.city || '—'}
                      </p>
                      <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                        {fa.full_name} · {fa.phone} {fa.email ? `· ${fa.email}` : ''}
                      </p>
                      <p className="text-[#202020]/65 dark:text-white/65 tabular-nums">
                        Ngân sách: {fmtVnd(fa.expected_budget_vnd)} · Dự kiến {fa.est_daily_cups} ly/ngày · Hoàn vốn ~{fa.est_payback_months} tháng
                      </p>
                      {fa.notes && <p className="text-[#202020]/60 dark:text-white/60">Ghi chú: {fa.notes}</p>}
                    </div>
                    <select
                      value={fa.status}
                      onChange={(e) => updateFranchiseStatus(fa.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="new">Hồ sơ mới</option>
                      <option value="consulting">Đang tư vấn</option>
                      <option value="site_survey">Đang khảo sát mặt bằng</option>
                      <option value="signed">Đã ký hợp đồng</option>
                      <option value="archived">Lưu trữ</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 6: OFFICE PANTRY & COFFEE BREAK INQUIRIES */}
          {tab === 'office_catering' && (
            <div className="space-y-3">
              {cateringInquiries.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có yêu cầu báo giá Cà phê Văn phòng / Tiệc Coffee Break nào.
                </div>
              ) : (
                cateringInquiries.map((ci) => (
                  <div
                    key={ci.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {ci.inquiry_code} · {ci.service_mode === 'event_break' ? 'Tiệc Coffee Break' : 'Pantry Văn Phòng'}
                      </p>
                      <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                        {ci.company_name} — {ci.contact_name} ({ci.phone}) {ci.email ? `· ${ci.email}` : ''}
                      </p>
                      <p className="text-[#202020]/65 dark:text-white/65 tabular-nums">
                        Quy mô: {ci.headcount} người · {ci.estimated_monthly_kg} kg · Dự toán: <strong>{fmtVnd(ci.estimated_total_vnd)}</strong>
                        {ci.event_date ? ` · Ngày: ${ci.event_date}` : ''}
                      </p>
                      {ci.notes && <p className="text-[#202020]/60 dark:text-white/60">Ghi chú: {ci.notes}</p>}
                    </div>
                    <select
                      value={ci.status}
                      onChange={(e) => updateCateringStatus(ci.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="new">Yêu cầu mới</option>
                      <option value="quoted">Đã gửi báo giá</option>
                      <option value="tasting">Đang hẹn Tasting</option>
                      <option value="confirmed">Đã chốt hợp đồng</option>
                      <option value="completed">Đã hoàn tất</option>
                      <option value="archived">Lưu trữ</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}
          {/* TAB 7: ROASTERY PRODUCTION BOARD (AGGREGATED DEMAND IN KG & DRUM BATCHES) */}
          {tab === 'roastery_board' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    Bảng Điều Phối Mẻ Rang Xưởng ROAR (Tổng hợp 4 kênh đơn chờ)
                  </h3>
                  <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
                    Tự động cộng dồn số kg cần rang từ Đơn lẻ Shop + Đơn NVL Chuỗi ROAR Café + PO Chi nhánh B2B + Đặt trước Lịch rang tuần.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <span className="text-xs font-medium text-[#202020]/65 dark:text-white/65">Cỡ trống rang:</span>
                  {[10, 15, 30].map((kg) => (
                    <button
                      key={kg}
                      type="button"
                      onClick={() => {
                        setDrumSizeKg(kg);
                        void loadRoasteryBoard(kg);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        drumSizeKg === kg
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {kg} kg/mẻ
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    In Lệnh Rang
                  </button>
                </div>
              </div>

              {roasteryBoard && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
                    <p className="text-[#202020]/60 dark:text-white/60">Tổng sản lượng cần rang</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] mt-1">
                      {fmtNum(roasteryBoard.totalKg)} kg
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
                    <p className="text-[#202020]/60 dark:text-white/60">Tổng số mẻ ({roasteryBoard.drumSizeKg}kg/mẻ)</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1">{roasteryBoard.totalBatches} mẻ</p>
                  </div>
                  <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
                    <p className="text-[#202020]/60 dark:text-white/60">Đơn Shop + Lịch Rang</p>
                    <p className="text-lg font-bold font-mono tabular-nums mt-1">
                      {roasteryBoard.counts?.retailOrdersCount || 0} + {roasteryBoard.counts?.roastPreordersCount || 0} đơn
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
                    <p className="text-[#202020]/60 dark:text-white/60">Đơn Chuỗi Café + B2B PO</p>
                    <p className="text-lg font-bold font-mono tabular-nums mt-1">
                      {roasteryBoard.counts?.chainHqOrdersCount || 0} + {roasteryBoard.counts?.branchPosCount || 0} đơn
                    </p>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
                {!roasteryBoard || (roasteryBoard.lines || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#202020]/60 dark:text-white/60">
                    Hiện không có đơn hạt rang nào đang chờ xử lý. Khi có đơn Shop, đơn chuỗi ROAR Café hoặc đặt trước mẻ rang, hệ thống sẽ tự tổng hợp số mẻ cần rang tại đây.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[#202020]/10 dark:border-white/10 text-[11px] uppercase tracking-wider text-[#202020]/55 dark:text-white/55">
                          <th className="py-3 px-4">Dòng cà phê / Hạt rang</th>
                          <th className="py-3 px-3 text-right">Shop lẻ (kg)</th>
                          <th className="py-3 px-3 text-right">Chuỗi Café (kg)</th>
                          <th className="py-3 px-3 text-right">PO B2B (kg)</th>
                          <th className="py-3 px-3 text-right">Đặt trước (kg)</th>
                          <th className="py-3 px-3 text-right">Tổng cần rang</th>
                          <th className="py-3 px-4 text-right">Số mẻ ({roasteryBoard.drumSizeKg}kg)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8 tabular-nums">
                        {roasteryBoard.lines.map((ln: any, idx: number) => (
                          <tr key={idx}>
                            <td className="py-3 px-4 font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                              {ln.coffeeLine}
                            </td>
                            <td className="py-3 px-3 text-right">{fmtNum(ln.retailKg)}</td>
                            <td className="py-3 px-3 text-right">{fmtNum(ln.chainHqKg)}</td>
                            <td className="py-3 px-3 text-right">{fmtNum(ln.branchPoKg)}</td>
                            <td className="py-3 px-3 text-right">{fmtNum(ln.roastPreorderKg)}</td>
                            <td className="py-3 px-3 text-right font-bold text-[#00552B] dark:text-[#C6A667]">
                              {fmtNum(ln.totalKg)} kg
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold">{ln.batchesNeeded} mẻ</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: EQUIPMENT QR MAINTENANCE & SERVICE FLEET */}
          {tab === 'equipment_fleet' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Left: Register New Machine */}
                <form
                  onSubmit={handleCreateEquipment}
                  className="xl:col-span-4 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3 text-xs"
                >
                  <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    Đăng Ký Máy Pha Mới &amp; Cấp Mã QR
                  </h3>
                  <input
                    required
                    value={newEquipModel}
                    onChange={(e) => setNewEquipModel(e.target.value)}
                    placeholder="Tên dòng máy (VD: Nuova Simonelli Appia Life) *"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                  <input
                    required
                    value={newEquipClient}
                    onChange={(e) => setNewEquipClient(e.target.value)}
                    placeholder="Tên quán / Văn phòng lắp đặt *"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                  <input
                    value={newEquipSerial}
                    onChange={(e) => setNewEquipSerial(e.target.value)}
                    placeholder="Số Serial máy"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
                  />
                  <input
                    value={newEquipAddress}
                    onChange={(e) => setNewEquipAddress(e.target.value)}
                    placeholder="Địa chỉ lắp đặt"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                  <select
                    value={newEquipType}
                    onChange={(e) => setNewEquipType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  >
                    <option value="loaner">Máy cho mượn văn phòng / B2B</option>
                    <option value="franchise">Máy nhượng quyền ROAR Café</option>
                    <option value="chain_owned">Máy nội bộ chuỗi ROAR</option>
                    <option value="sold">Máy đã bán (Bảo hành)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creatingEquip}
                    className="w-full py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white font-semibold cursor-pointer"
                  >
                    {creatingEquip ? 'Đang tạo mã QR...' : 'Cấp Mã QR Quản Lý Thiết Bị'}
                  </button>
                </form>

                {/* Right: Active Equipment Fleet List */}
                <div className="xl:col-span-8 space-y-3">
                  {equipmentUnits.map((u) => (
                    <div
                      key={u.id}
                      className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{u.unit_code}</span>
                            <span
                              className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                                u.status === 'needs_service'
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : u.status === 'due_soon'
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {u.status === 'needs_service'
                                ? 'Cần xử lý gấp'
                                : u.status === 'due_soon'
                                ? 'Sắp đến kỳ bảo trì'
                                : 'Ổn định'}
                            </span>
                          </div>
                          <p className="font-bold text-sm text-[#1A1F1C] dark:text-[#F4F1EA]">{u.model_name}</p>
                          <p className="text-[#202020]/65 dark:text-white/65">
                            {u.client_name} {u.location_address ? `· ${u.location_address}` : ''} · Hạn bảo trì tới:{' '}
                            <strong className="font-mono">{u.next_service_due}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/bao-tri-thiet-bi/${encodeURIComponent(u.unit_code)}`}
                            className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold"
                          >
                            Mở hộ chiếu QR
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleOpenQrPrint(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            In QR
                          </button>
                          <button
                            type="button"
                            onClick={() => setServiceUnitId(serviceUnitId === u.id ? null : u.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold cursor-pointer"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            Ghi nhận bảo trì
                          </button>
                        </div>
                      </div>

                      {serviceUnitId === u.id && (
                        <form
                          onSubmit={handleSaveServiceLog}
                          className="rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] p-3.5 space-y-2.5 border border-[#00552B]/20"
                        >
                          <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                            Cập nhật nhật ký bảo trì / đóng sự cố cho {u.unit_code}
                          </p>
                          <input
                            required
                            value={serviceSummary}
                            onChange={(e) => setServiceSummary(e.target.value)}
                            placeholder="Nội dung thực hiện (VD: Tẩy cặn nồi hơi, thay gioăng 8mm, kiểm tra áp suất 9 bar) *"
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#141E19] border border-[#202020]/15 dark:border-white/15"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              value={serviceParts}
                              onChange={(e) => setServiceParts(e.target.value)}
                              placeholder="Linh kiện đã thay (tùy chọn)"
                              className="px-3 py-2 rounded-lg bg-white dark:bg-[#141E19] border border-[#202020]/15 dark:border-white/15"
                            />
                            <input
                              value={serviceTech}
                              onChange={(e) => setServiceTech(e.target.value)}
                              placeholder="Tên kỹ thuật viên"
                              className="px-3 py-2 rounded-lg bg-white dark:bg-[#141E19] border border-[#202020]/15 dark:border-white/15"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setServiceUnitId(null)}
                              className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="submit"
                              disabled={savingService}
                              className="px-4 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold cursor-pointer"
                            >
                              {savingService ? 'Đang lưu...' : 'Lưu & Chuyển máy về Ổn định'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Equipment Service / Issue Logs */}
              {equipmentLogs.length > 0 && (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Nhật Ký Kỹ Thuật &amp; Báo Lỗi Mới Nhất Toàn Đội Máy
                  </h3>
                  <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
                    {equipmentLogs.slice(0, 12).map((lg: any) => (
                      <div key={lg.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] mr-2">
                            {lg.unit_code}
                          </span>
                          <span className="text-[#1A1F1C] dark:text-[#F4F1EA]">{lg.summary}</span>
                          {lg.reporter_phone && (
                            <span className="ml-2 text-amber-700 dark:text-amber-400 font-mono">
                              (LH: {lg.reporter_phone})
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-[#202020]/55 dark:text-white/55">
                          {lg.created_at?.slice(0, 16)} · {lg.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline Printable QR Sticker Modal for Equipment */}
          {qrPrintUnit && (
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="w-full max-w-xs rounded-2xl bg-white text-[#111111] p-6 text-center space-y-3 border border-black/15">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#00552B]">
                  ROAR TECHNICAL CARE · QR
                </p>
                <p className="text-sm font-bold">{qrPrintUnit.unit.model_name}</p>
                <img
                  src={qrPrintUnit.dataUrl}
                  alt={qrPrintUnit.unit.unit_code}
                  className="w-44 h-44 mx-auto border border-black/10 rounded-lg p-1.5"
                />
                <p className="font-mono text-sm font-bold text-[#00552B]">{qrPrintUnit.unit.unit_code}</p>
                <p className="text-[11px] text-black/65">{qrPrintUnit.unit.client_name}</p>
                <div className="flex justify-center gap-2 pt-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => setQrPrintUnit(null)}
                    className="px-3.5 py-2 rounded-lg border border-black/20 text-xs font-semibold cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    In Tem QR
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
