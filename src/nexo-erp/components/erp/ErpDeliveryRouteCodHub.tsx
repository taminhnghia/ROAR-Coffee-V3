import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  Banknote,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileSpreadsheet,
  MapPin,
  Navigation,
  Plus,
  Printer,
  Route,
  Send,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  ErpCashVault,
  ErpDeliveryTrip,
  ErpDeliveryTripStop,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { ErpDocLink } from '../../utils/erpDirectLink';
import {
  DELIVERY_VEHICLE_PROFILES,
  optimizeDeliveryRouteFree,
  resolveVnGeoPoint,
  VN_DELIVERY_GEO_HUBS,
  type DeliveryVehicleType,
  type RouteOptimizationResult,
} from '../../data/vnDeliveryGeoCatalog';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { CompactTabBar } from '../ui/CompactTabBar';
import {
  printBranchCashChainReport,
  printDeliveryTripManifest,
} from '../../utils/erpPrintDocuments';

interface ErpDeliveryRouteCodHubProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager?: boolean;
}

type HubTab = 'route_planner' | 'delivery_status' | 'admin_remit' | 'debt_and_vaults';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const STOP_STATUS_META: Record<
  ErpDeliveryTripStop['status'],
  { label: string; textCls: string }
> = {
  queued: { label: 'Chờ xuất phát', textCls: 'text-slate-600 dark:text-slate-400' },
  in_transit: { label: 'Đang giao hàng', textCls: 'text-sky-700 dark:text-sky-400' },
  delivered: { label: 'Đã giao đủ (POD)', textCls: 'text-emerald-700 dark:text-emerald-400' },
  partial: { label: 'Giao 1 phần', textCls: 'text-amber-700 dark:text-amber-400' },
  rescheduled: { label: 'Khách hẹn lại', textCls: 'text-orange-700 dark:text-orange-400' },
  failed: { label: 'Thất bại / Hoàn', textCls: 'text-rose-700 dark:text-rose-400' },
};

const BRANCH_TYPE_LABELS: Record<ErpCashVault['branchType'], string> = {
  hq_safe: 'Két Tổng Công ty (Admin)',
  retail_drawer: 'Chuỗi Cửa hàng Bán lẻ',
  fnb_drawer: 'Chi nhánh F&B / Cafe',
  bank_account: 'Tài khoản Ngân hàng',
};

interface DraftStop {
  id: string;
  orderId?: string;
  orderCode?: string;
  customerName: string;
  customerPhone: string;
  address: string;
  codExpectedVnd: number;
}

export const ErpDeliveryRouteCodHub: React.FC<ErpDeliveryRouteCodHubProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager = true,
}) => {
  const [tab, setTab] = useState<HubTab>('route_planner');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // --- TAB 1: FREE ROUTE & DISTANCE PLANNER ---
  const [originHubId, setOriginHubId] = useState<string>('hub_hcm_td');
  const [vehicleType, setVehicleType] = useState<DeliveryVehicleType>('van_1_5t');
  const [driverName, setDriverName] = useState<string>('Đỗ Văn Hậu (Tài xế Giao nhận)');
  const [driverPhone, setDriverPhone] = useState<string>('0901 000 025');
  const [vehiclePlate, setVehiclePlate] = useState<string>('51D-682.45');
  const [useLiveOsrm, setUseLiveOsrm] = useState<boolean>(false);
  const [draftStops, setDraftStops] = useState<DraftStop[]>([
    {
      id: 'd1',
      orderCode: state.salesOrders?.[0]?.code || 'SO-2026-001',
      customerName: state.salesOrders?.[0]?.customerName || 'Siêu thị Mini Mart Quận 1',
      customerPhone: state.salesOrders?.[0]?.customerPhone || '0908 112 233',
      address: state.salesOrders?.[0]?.deliveryAddress || '128 Nguyễn Huệ, Quận 1, TP.HCM',
      codExpectedVnd: state.salesOrders?.[0]?.totalVnd || 18_500_000,
    },
    {
      id: 'd2',
      customerName: 'Đại lý Minh Phát — Bình Dương',
      customerPhone: '0912 445 678',
      address: 'KCN VSIP 1, Thuận An, Bình Dương',
      codExpectedVnd: 12_400_000,
    },
    {
      id: 'd3',
      customerName: 'Cửa hàng Chuỗi Quận 7 — Phú Mỹ Hưng',
      customerPhone: '0933 889 102',
      address: '45 Nguyễn Văn Linh, Quận 7, TP.HCM',
      codExpectedVnd: 9_600_000,
    },
  ]);
  const [newStopCustomer, setNewStopCustomer] = useState('');
  const [newStopPhone, setNewStopPhone] = useState('');
  const [newStopAddress, setNewStopAddress] = useState('');
  const [newStopCod, setNewStopCod] = useState('0');
  const [selectedOrderToAdd, setSelectedOrderToAdd] = useState('');
  const [serverRoutePreview, setServerRoutePreview] = useState<RouteOptimizationResult | null>(null);

  // Instant 0ms local preview (100% free)
  const routePreview = useMemo<RouteOptimizationResult>(() => {
    if (serverRoutePreview) return serverRoutePreview;
    const originPt = resolveVnGeoPoint(originHubId);
    return optimizeDeliveryRouteFree(
      { name: originPt.name, lat: originPt.lat, lng: originPt.lng },
      draftStops.map((s) => ({
        id: s.id,
        label: s.customerName,
        address: s.address,
        codAmountVnd: s.codExpectedVnd,
        orderCode: s.orderCode,
      })),
      vehicleType,
      true
    );
  }, [serverRoutePreview, originHubId, draftStops, vehicleType]);

  // --- TAB 2: DELIVERY STATUS & POD ---
  const [selectedTripId, setSelectedTripId] = useState<string>(state.deliveryTrips?.[0]?.id || '');
  const [podEdits, setPodEdits] = useState<
    Record<string, { recipientName: string; codCollectedVnd: string; note: string }>
  >({});

  // --- TAB 3: ADMIN REMITTANCE ---
  const [remSourceType, setRemSourceType] = useState<'shipper_cod' | 'store_cash' | 'branch_safe'>('shipper_cod');
  const [remSourceName, setRemSourceName] = useState('Đỗ Văn Hậu — Tuyến giao hàng');
  const [remFromVaultId, setRemFromVaultId] = useState('');
  const [remLinkedTripCode, setRemLinkedTripCode] = useState(state.deliveryTrips?.[0]?.code || '');
  const [remExpected, setRemExpected] = useState('18500000');
  const [remSubmitted, setRemSubmitted] = useState('18500000');
  const [remMethod, setRemMethod] = useState<'cash' | 'bank'>('cash');
  const [remBankRef, setRemBankRef] = useState('');
  const [remNote, setRemNote] = useState('');

  // --- TAB 4: DEBT REMINDERS & BRANCH CASH DRAWERS ---
  const [remChannel, setRemChannel] = useState<'zalo' | 'sms' | 'email' | 'phone'>('zalo');
  const [remLevel, setRemLevel] = useState<'gentle_1' | 'firm_2' | 'urgent_hold'>('gentle_1');
  const [promisedDate, setPromisedDate] = useState('');
  const [vaultFilterType, setVaultFilterType] = useState<'all' | ErpCashVault['branchType']>('all');
  const [auditVaultId, setAuditVaultId] = useState('');
  const [auditCounted, setAuditCounted] = useState('');
  const [auditNote, setAuditNote] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const trips = state.deliveryTrips || [];
  const activeTrip: ErpDeliveryTrip | undefined =
    trips.find((t) => t.id === selectedTripId) || trips[0];
  const remittances = state.adminCodRemittances || [];
  const debtReminders = state.debtReminders || [];

  // Open receivable debts (AR 131) sorted by most overdue first
  const openReceivables = useMemo(() => {
    const todayMs = new Date().setHours(0, 0, 0, 0);
    return (state.debtEntries || [])
      .filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0 && d.status !== 'paid')
      .map((d) => {
        const dueMs = new Date(d.dueDate).setHours(0, 0, 0, 0);
        const daysOverdue = Math.floor((todayMs - dueMs) / 86_400_000);
        return { ...d, daysOverdue };
      })
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
  }, [state.debtEntries]);

  // Multi-branch / Store / Retail Chain Cash Vault Live Statistics
  const branchCashStats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const vaults = state.cashVaults || [];
    const txs = state.cashTransactions || [];
    const shifts = state.cashShifts || [];
    const storeRems = state.storeRemittances || [];

    const rows = vaults.map((v) => {
      const todayTxs = txs.filter((t) => t.vaultId === v.id && t.date === today);
      const cashInToday = todayTxs
        .filter((t) => t.direction === 'in')
        .reduce((s, t) => s + t.amountVnd, 0);
      const cashOutToday = todayTxs
        .filter((t) => t.direction === 'out')
        .reduce((s, t) => s + t.amountVnd, 0);
      const pendingRemitVnd =
        storeRems
          .filter((r) => r.fromVaultId === v.id && r.status === 'pending_confirm')
          .reduce((s, r) => s + r.amountVnd, 0) +
        remittances
          .filter((r) => r.fromVaultId === v.id && r.status === 'pending_confirm')
          .reduce((s, r) => s + r.submittedAmountVnd, 0);
      const openShift = shifts.find((sh) => sh.vaultId === v.id && sh.status === 'open');
      const overFloatLimit =
        v.branchType !== 'hq_safe' &&
        v.branchType !== 'bank_account' &&
        v.floatLimitVnd > 0 &&
        v.currentBalanceVnd > v.floatLimitVnd;
      const excessCashToRemitVnd = overFloatLimit
        ? Math.max(0, v.currentBalanceVnd - v.floatLimitVnd)
        : 0;
      return {
        vault: v,
        cashInToday,
        cashOutToday,
        pendingRemitVnd,
        openShift,
        overFloatLimit,
        excessCashToRemitVnd,
      };
    });

    const totalAllVnd = rows.reduce((s, r) => s + r.vault.currentBalanceVnd, 0);
    const retailAndFnbVnd = rows
      .filter((r) => r.vault.branchType === 'retail_drawer' || r.vault.branchType === 'fnb_drawer')
      .reduce((s, r) => s + r.vault.currentBalanceVnd, 0);
    const hqAndBankVnd = rows
      .filter((r) => r.vault.branchType === 'hq_safe' || r.vault.branchType === 'bank_account')
      .reduce((s, r) => s + r.vault.currentBalanceVnd, 0);
    const overLimitCount = rows.filter((r) => r.overFloatLimit).length;
    const totalPendingAdminVnd = remittances
      .filter((r) => r.status === 'pending_confirm')
      .reduce((s, r) => s + r.submittedAmountVnd, 0);

    return {
      rows,
      totalAllVnd,
      retailAndFnbVnd,
      hqAndBankVnd,
      overLimitCount,
      totalPendingAdminVnd,
    };
  }, [state.cashVaults, state.cashTransactions, state.cashShifts, state.storeRemittances, remittances]);

  const deliveryKpis = useMemo(() => {
    const allStops = trips.flatMap((t) => t.stops);
    const delivered = allStops.filter((s) => s.status === 'delivered').length;
    const totalKm = trips.reduce((s, t) => s + (t.totalDistanceKm || 0), 0);
    const totalCodCollected = trips.reduce((s, t) => s + (t.totalCodCollectedVnd || 0), 0);
    const totalCodRemitted = trips.reduce((s, t) => s + (t.codRemittedToAdminVnd || 0), 0);
    const pendingRemitCount = remittances.filter((r) => r.status === 'pending_confirm').length;
    return {
      totalStops: allStops.length,
      delivered,
      otdPct: allStops.length > 0 ? Math.round((delivered / allStops.length) * 100) : 100,
      totalKm: Number(totalKm.toFixed(1)),
      totalCodCollected,
      unremittedCodVnd: Math.max(0, totalCodCollected - totalCodRemitted),
      pendingRemitCount,
    };
  }, [trips, remittances]);

  const handleAddOrderStop = (soId: string) => {
    setSelectedOrderToAdd('');
    const so = (state.salesOrders || []).find((o) => o.id === soId);
    if (!so) return;
    setServerRoutePreview(null);
    setDraftStops((prev) => [
      ...prev,
      {
        id: `d_${Date.now().toString(36)}`,
        orderId: so.id,
        orderCode: so.code,
        customerName: so.customerName,
        customerPhone: so.customerPhone || '',
        address: so.deliveryAddress || 'Quận 1, TP.HCM',
        codExpectedVnd: so.paymentStatus === 'paid' ? 0 : so.totalVnd,
      },
    ]);
  };

  const handleAddManualStop = () => {
    if (!newStopCustomer.trim() || !newStopAddress.trim()) {
      setNotice({ type: 'err', text: 'Vui lòng nhập Tên khách hàng và Địa chỉ điểm giao.' });
      return;
    }
    setServerRoutePreview(null);
    setDraftStops((prev) => [
      ...prev,
      {
        id: `d_${Date.now().toString(36)}`,
        customerName: newStopCustomer.trim(),
        customerPhone: newStopPhone.trim(),
        address: newStopAddress.trim(),
        codExpectedVnd: Math.max(0, Number(newStopCod) || 0),
      },
    ]);
    setNewStopCustomer('');
    setNewStopPhone('');
    setNewStopAddress('');
    setNewStopCod('0');
  };

  const handleCalculateServerRoute = async () => {
    if (draftStops.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const originPt = resolveVnGeoPoint(originHubId);
      const res = await memberAuthFetch('/api/erp/ops/delivery/calculate-route', {
        method: 'POST',
        body: JSON.stringify({
          originHubId,
          originName: originPt.name,
          vehicleType,
          optimize: true,
          useLiveOsrm,
          stops: draftStops.map((s) => ({
            id: s.id,
            label: s.customerName,
            address: s.address,
            codAmountVnd: s.codExpectedVnd,
            orderCode: s.orderCode,
          })),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; route?: RouteOptimizationResult; error?: string }>(res);
      if (!res.ok || !data?.route) throw new Error(data?.error || errorText || 'Không tính được cự ly tuyến.');
      setServerRoutePreview(data.route);
      setNotice({
        type: 'ok',
        text: `Đã tối ưu tuyến giao hàng (${data.route.engineLabel}): ${data.route.totalDistanceKm} km · tiết kiệm ${data.route.savedDistanceKm} km.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi tính tuyến.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDispatchTrip = async () => {
    if (draftStops.length === 0) {
      setNotice({ type: 'err', text: 'Vui lòng thêm ít nhất 1 điểm giao hàng.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const originPt = resolveVnGeoPoint(originHubId);
      const res = await memberAuthFetch('/api/erp/ops/delivery/trips', {
        method: 'POST',
        body: JSON.stringify({
          originHubId,
          originName: originPt.name,
          driverName,
          driverPhone,
          vehicleType,
          vehiclePlate,
          optimize: true,
          stops: draftStops,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; trip?: ErpDeliveryTrip; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không tạo được chuyến giao.');
      onStateChange(data.state);
      if (data.trip) setSelectedTripId(data.trip.id);
      setTab('delivery_status');
      setNotice({
        type: 'ok',
        text: `Đã điều phối chuyến ${data.trip?.code} (${data.trip?.totalDistanceKm} km · ${data.trip?.stops.length} điểm giao).`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi tạo chuyến.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStopStatus = async (
    tripId: string,
    stop: ErpDeliveryTripStop,
    nextStatus: ErpDeliveryTripStop['status']
  ) => {
    setBusy(true);
    setNotice(null);
    const edit = podEdits[stop.id];
    const collectedVnd =
      edit?.codCollectedVnd !== undefined
        ? Math.max(0, Number(edit.codCollectedVnd) || 0)
        : nextStatus === 'delivered'
        ? stop.codExpectedVnd
        : stop.codCollectedVnd;
    try {
      const res = await memberAuthFetch(`/api/erp/ops/delivery/trips/${tripId}/stops/${stop.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          codCollectedVnd: collectedVnd,
          recipientName: edit?.recipientName ?? stop.recipientName ?? stop.customerName,
          note: edit?.note ?? stop.note ?? (nextStatus === 'delivered' ? 'Đã hoàn tất giao hàng & ký nhận POD' : ''),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không cập nhật được trạng thái giao.');
      onStateChange(data.state);
      setNotice({
        type: 'ok',
        text:
          nextStatus === 'delivered'
            ? `Đã hoàn tất đơn ${stop.orderCode || stop.customerName} · COD thực thu ${fmtVnd(collectedVnd)}.`
            : `Đã cập nhật trạng thái điểm giao ${stop.customerName} → ${STOP_STATUS_META[nextStatus].label}.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi cập nhật giao hàng.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAdminRemittance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/ops/admin-remittances', {
        method: 'POST',
        body: JSON.stringify({
          sourceType: remSourceType,
          sourceName: remSourceName,
          fromVaultId: remFromVaultId || undefined,
          linkedTripCode: remLinkedTripCode || undefined,
          expectedAmountVnd: Number(remExpected) || 0,
          submittedAmountVnd: Number(remSubmitted) || 0,
          method: remMethod,
          bankRefCode: remBankRef || undefined,
          note: remNote || undefined,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không tạo được phiếu nộp tiền.');
      onStateChange(data.state);
      setRemBankRef('');
      setRemNote('');
      setNotice({ type: 'ok', text: 'Đã gửi phiếu nộp tiền về Admin / Thủ quỹ chờ xác nhận đối soát.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi nộp tiền Admin.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAdminRemit = async (id: string, action: 'confirm' | 'reject') => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/ops/admin-remittances/${id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không thể xác nhận phiếu nộp tiền.');
      onStateChange(data.state);
      setNotice({
        type: 'ok',
        text:
          action === 'confirm'
            ? 'Admin đã xác nhận thu tiền, tự động cập nhật Két tiền & hạch toán Sổ cái GL.'
            : 'Đã từ chối phiếu nộp tiền để đối soát lại.',
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi xác nhận nộp tiền.' });
    } finally {
      setBusy(false);
    }
  };

  const buildReminderMessage = (partnerName: string, debtCode: string, remainingVnd: number, dueDate: string, daysOverdue: number) => {
    if (remLevel === 'urgent_hold') {
      return `[KHẨN - NHẮC NỢ QUÁ HẠN] Kính gửi ${partnerName}, chứng từ ${debtCode} đã quá hạn ${Math.max(1, daysOverdue)} ngày (hạn ${dueDate}) với số tiền còn lại ${fmtVnd(remainingVnd)}. Đề nghị Quý khách thanh toán trong hôm nay để tránh tạm khóa hạn mức giao hàng.`;
    }
    if (remLevel === 'firm_2') {
      return `[Nhắc nợ lần 2] Kính gửi ${partnerName}, khoản công nợ ${debtCode} đến hạn ngày ${dueDate} hiện còn ${fmtVnd(remainingVnd)}. Kính mong Quý khách sắp xếp chuyển khoản thanh toán sớm giúp NEXO. Trân trọng!`;
    }
    return `Kính chào ${partnerName}, NEXO xin gửi thông báo đối chiếu công nợ chứng từ ${debtCode} (hạn thanh toán ${dueDate}) với số tiền ${fmtVnd(remainingVnd)}. Quý khách vui lòng phản hồi lịch thanh toán dự kiến. Xin cảm ơn!`;
  };

  const handleSendDebtReminder = async (
    debt: (typeof openReceivables)[number],
    copyOnly = false
  ) => {
    const msg = buildReminderMessage(
      debt.partnerName,
      debt.code,
      debt.remainingAmountVnd,
      debt.dueDate,
      debt.daysOverdue
    );
    try {
      await navigator.clipboard?.writeText(msg);
      setCopiedId(debt.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard permission
    }
    if (copyOnly) return;

    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/ops/debt-reminders', {
        method: 'POST',
        body: JSON.stringify({
          debtId: debt.id,
          debtCode: debt.code,
          partnerName: debt.partnerName,
          channel: remChannel,
          escalationLevel: remLevel,
          remainingAmountVnd: debt.remainingAmountVnd,
          promisedPayDate: promisedDate || undefined,
          messagePreview: msg,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không ghi nhận được lịch sử nhắc nợ.');
      onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã lưu nhật ký nhắc nợ ${debt.code} (${remChannel.toUpperCase()}) & sao chép mẫu tin nhắn vào bộ nhớ tạm.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi nhắc nợ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSettleDebt = async (debt: (typeof openReceivables)[number]) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/ops/debt-reminders/${debt.id}/quick-settle`, {
        method: 'POST',
        body: JSON.stringify({
          amountVnd: debt.remainingAmountVnd,
          method: 'bank',
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không tất toán được công nợ.');
      onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã ghi nhận thu đủ ${fmtVnd(debt.remainingAmountVnd)} cho ${debt.code} & hạch toán Nợ 112 / Có 131.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi thu nợ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRecordBranchAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditVaultId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/ops/branch-cash/audit', {
        method: 'POST',
        body: JSON.stringify({
          vaultId: auditVaultId,
          countedBalanceVnd: Number(auditCounted) || 0,
          note: auditNote,
          adjustSystemBalance: false,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Lỗi kiểm kê két.');
      onStateChange(data.state);
      setAuditCounted('');
      setAuditNote('');
      setNotice({ type: 'ok', text: 'Đã ghi nhận biên bản kiểm kê két tiền chi nhánh / cửa hàng.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi kiểm kê.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportBranchCashExcel = () => {
    const rows = branchCashStats.rows.map((r) => ({
      'Mã Két': r.vault.code,
      'Chi nhánh / Cửa hàng / Két': r.vault.name,
      'Phân loại Chuỗi': BRANCH_TYPE_LABELS[r.vault.branchType],
      'Thủ quỹ / Phụ trách': r.vault.custodianName,
      'Số dư đầu kỳ (VNĐ)': r.vault.openingBalanceVnd,
      'Thu trong ngày (VNĐ)': r.cashInToday,
      'Chi trong ngày (VNĐ)': r.cashOutToday,
      'Chờ nộp Admin (VNĐ)': r.pendingRemitVnd,
      'Tồn két thực tế (VNĐ)': r.vault.currentBalanceVnd,
      'Hạn mức giữ két (VNĐ)': r.vault.floatLimitVnd,
      'Cần nộp Admin ngay (VNĐ)': r.excessCashToRemitVnd,
      'Trạng thái Ca': r.openShift ? `Đang mở (${r.openShift.cashierName})` : 'Đã chốt ca',
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'ThongKe_KetTien_Chuoi');
    XLSX.writeFile(wb, `ROAR_Coffee_ThongKe_KetTien_ChiNhanh_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Build normalized SVG coordinates for the free route map
  const svgRouteData = useMemo(() => {
    const pts = [
      { label: 'KHO', name: routePreview.origin.name, lat: routePreview.origin.lat, lng: routePreview.origin.lng, isOrigin: true, km: 0 },
      ...routePreview.legs.map((l) => ({
        label: String(l.sequence),
        name: l.label,
        lat: l.lat,
        lng: l.lng,
        isOrigin: false,
        km: l.legDistanceKm,
      })),
    ];
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const padLat = Math.max(0.02, (maxLat - minLat) * 0.2);
    const padLng = Math.max(0.02, (maxLng - minLng) * 0.2);

    const W = 560;
    const H = 260;
    const mapped = pts.map((p) => {
      const x =
        44 +
        ((p.lng - (minLng - padLng)) / Math.max(0.0001, maxLng - minLng + padLng * 2)) * (W - 88);
      const y =
        H -
        36 -
        ((p.lat - (minLat - padLat)) / Math.max(0.0001, maxLat - minLat + padLat * 2)) * (H - 72);
      return { ...p, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });
    return { W, H, pts: mapped };
  }, [routePreview]);

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng cự ly tuyến hôm nay</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {deliveryKpis.totalKm} km
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            Miễn phí 0đ · {trips.length} chuyến giao
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tỉ lệ giao hoàn tất (OTD)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {deliveryKpis.otdPct}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {deliveryKpis.delivered}/{deliveryKpis.totalStops} điểm đã ký POD
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">COD chờ nộp Admin</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {fmtVnd(branchCashStats.totalPendingAdminVnd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {deliveryKpis.pendingRemitCount} phiếu chờ duyệt
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Công nợ cần nhắc thu</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
            {openReceivables.length} khoản
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {fmtVnd(openReceivables.reduce((s, d) => s + d.remainingAmountVnd, 0))}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng tồn Két Chuỗi / Cửa hàng</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
            {fmtVnd(branchCashStats.retailAndFnbVnd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {branchCashStats.overLimitCount > 0
              ? `${branchCashStats.overLimitCount} két vượt hạn mức`
              : 'Tất cả két trong hạn mức'}
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<HubTab>
        variant="underline"
        activeId={tab}
        onChange={setTab}
        items={[
          {
            id: 'route_planner',
            label: '1. Tính Cự ly & Tối ưu Tuyến (Miễn phí)',
            shortLabel: 'Cự ly & Tuyến',
            icon: Route,
          },
          {
            id: 'delivery_status',
            label: '2. Báo cáo Giao hàng & Hoàn tất Đơn',
            shortLabel: 'Giao hàng / POD',
            icon: Truck,
            count: trips.length,
          },
          {
            id: 'admin_remit',
            label: '3. Nộp tiền Admin & Đối soát COD',
            shortLabel: 'Nộp tiền Admin',
            icon: Banknote,
            count: deliveryKpis.pendingRemitCount || undefined,
          },
          {
            id: 'debt_and_vaults',
            label: '4. Nhắc nợ & Thống kê Két tiền Chuỗi',
            shortLabel: 'Nhắc nợ & Két Chuỗi',
            icon: Store,
            count: openReceivables.length || undefined,
          },
        ]}
      />

      {/* ================================================================= */}
      {/* TAB 1: FREE ROUTE & DISTANCE OPTIMIZER                            */}
      {/* ================================================================= */}
      {tab === 'route_planner' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Left: Configuration & Stops Builder */}
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 xl:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Lập tuyến & Tính cự ly Giao hàng (Miễn phí 100%)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Thuật toán Haversine hệ số đường thực tế + 2-Opt TSP không tốn phí API bản đồ
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useLiveOsrm}
                  onChange={(e) => setUseLiveOsrm(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Đo đường thực tế OSRM (Free)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Điểm xuất phát (Kho / Chi nhánh)
                </label>
                <select
                  value={originHubId}
                  onChange={(e) => {
                    setOriginHubId(e.target.value);
                    setServerRoutePreview(null);
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {VN_DELIVERY_GEO_HUBS.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Loại phương tiện & Định mức xăng dầu
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) => {
                    setVehicleType(e.target.value as DeliveryVehicleType);
                    setServerRoutePreview(null);
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {Object.values(DELIVERY_VEHICLE_PROFILES).map((vp) => (
                    <option key={vp.id} value={vp.id}>
                      {vp.label} ({fmtVnd(vp.fuelCostPerKmVnd)}/km)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tài xế / Giao nhận phụ trách
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Biển số xe
                  </label>
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    SĐT tài xế
                  </label>
                  <input
                    type="text"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Quick pick from ERP Sales Orders */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <select
                value={selectedOrderToAdd}
                onChange={(e) => handleAddOrderStop(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">+ Thêm nhanh điểm giao từ Đơn hàng Bán (SO)...</option>
                {(state.salesOrders || [])
                  .filter((o) => o.status !== 'cancelled')
                  .map((so) => (
                    <option key={so.id} value={so.id}>
                      {so.code} — {so.customerName} · {so.deliveryAddress || 'Nội thành'} · COD {fmtVnd(so.paymentStatus === 'paid' ? 0 : so.totalVnd)}
                    </option>
                  ))}
              </select>
            </div>

            {/* Manual Stop Add */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={newStopCustomer}
                onChange={(e) => setNewStopCustomer(e.target.value)}
                placeholder="Tên khách hàng / điểm giao..."
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={newStopAddress}
                onChange={(e) => setNewStopAddress(e.target.value)}
                placeholder="Địa chỉ (Quận/Huyện/Tỉnh TP)..."
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="number"
                value={newStopCod}
                onChange={(e) => setNewStopCod(e.target.value)}
                placeholder="COD (VNĐ)"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={handleAddManualStop}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-100 sm:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm
              </button>
            </div>

            {/* Draft Stops List */}
            <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {draftStops.map((s, idx) => (
                <div key={s.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1 font-medium text-slate-900 dark:text-white">
                      <span className="truncate">{idx + 1}. {s.customerName}</span>
                      {s.orderCode ? (
                        <>
                          <span className="text-slate-400">·</span>
                          <ErpDocLink code={s.orderCode} fallbackModule="sales_fmcg" className="text-[11px]" />
                        </>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {s.address} · COD: <span className="font-mono tabular-nums">{fmtVnd(s.codExpectedVnd)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setServerRoutePreview(null);
                      setDraftStops((prev) => prev.filter((x) => x.id !== s.id));
                    }}
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                    title="Xóa điểm giao"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                disabled={busy || draftStops.length === 0}
                onClick={handleCalculateServerRoute}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Navigation className="h-3.5 w-3.5 text-indigo-600" />
                Tối ưu Lộ trình (2-Opt / OSRM)
              </button>
              <button
                type="button"
                disabled={busy || draftStops.length === 0}
                onClick={handleDispatchTrip}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Truck className="h-3.5 w-3.5" />
                Điều phối Chuyến giao hàng
              </button>
            </div>
          </div>

          {/* Right: Live Interactive Route Topology SVG + Distance/Cost Breakdown */}
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 xl:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Sơ đồ Tuyến giao hàng Tối ưu & Dự toán Chi phí
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {routePreview.engineLabel}
                </p>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                <span className="font-bold text-indigo-700 dark:text-indigo-300">
                  {routePreview.totalDistanceKm} km
                </span>{' '}
                · <span>{routePreview.totalDurationMin} phút</span> ·{' '}
                <span className="text-emerald-700 dark:text-emerald-400">
                  Tiết kiệm {routePreview.savedDistanceKm} km
                </span>
              </div>
            </div>

            {/* Clean Enterprise SVG Route Map (Zero paid map tiles!) */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <svg
                viewBox={`0 0 ${svgRouteData.W} ${svgRouteData.H}`}
                className="h-[240px] w-full"
                role="img"
                aria-label="Bản đồ sơ đồ tuyến giao hàng tối ưu"
              >
                {/* Subtle coordinate grid */}
                {[60, 120, 180].map((y) => (
                  <line
                    key={y}
                    x1={0}
                    y1={y}
                    x2={svgRouteData.W}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray="3 4"
                  />
                ))}
                {/* Connecting route legs */}
                {svgRouteData.pts.slice(1).map((pt, i) => {
                  const prev = svgRouteData.pts[i];
                  const mx = (prev.x + pt.x) / 2;
                  const my = (prev.y + pt.y) / 2;
                  return (
                    <g key={`leg-${i}`}>
                      <line
                        x1={prev.x}
                        y1={prev.y}
                        x2={pt.x}
                        y2={pt.y}
                        stroke="#4f46e5"
                        strokeWidth={2.2}
                        strokeDasharray="6 3"
                      />
                      <rect
                        x={mx - 24}
                        y={my - 9}
                        width={48}
                        height={16}
                        rx={4}
                        className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700"
                        strokeWidth={1}
                      />
                      <text
                        x={mx}
                        y={my + 3}
                        textAnchor="middle"
                        className="fill-slate-700 dark:fill-slate-200 text-[9px] font-mono font-semibold"
                      >
                        {pt.km} km
                      </text>
                    </g>
                  );
                })}
                {/* Nodes */}
                {svgRouteData.pts.map((pt, i) => (
                  <g key={`node-${i}`}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.isOrigin ? 14 : 11}
                      fill={pt.isOrigin ? '#0f172a' : '#4f46e5'}
                    />
                    <text
                      x={pt.x}
                      y={pt.y + 3.5}
                      textAnchor="middle"
                      fill="#ffffff"
                      className="text-[9px] font-bold font-mono"
                    >
                      {pt.label}
                    </text>
                    <text
                      x={pt.x}
                      y={pt.y + 24}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-300 text-[9px] font-medium"
                    >
                      {pt.name.slice(0, 22)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Leg-by-leg Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Chặng</th>
                    <th className="py-2 px-2 font-medium">Điểm giao & Địa chỉ</th>
                    <th className="py-2 px-2 text-right font-medium">Cự ly</th>
                    <th className="py-2 px-2 text-right font-medium">ETA</th>
                    <th className="py-2 pl-2 text-right font-medium">Thu COD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {routePreview.legs.map((leg) => (
                    <tr key={leg.stopId}>
                      <td className="py-2 pr-2 font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                        #{leg.sequence}
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-medium text-slate-900 dark:text-white">{leg.label}</div>
                        <div className="text-[11px] text-slate-500">{leg.address}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {leg.legDistanceKm} km
                        <div className="text-[10px] text-slate-400">Lũy kế {leg.cumulativeDistanceKm} km</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        +{leg.cumulativeDurationMin}p
                      </td>
                      <td className="py-2 pl-2 text-right font-mono font-semibold tabular-nums">
                        {fmtVnd(leg.codAmountVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">
                Dự toán nhiên liệu & chuyến xe:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {fmtVnd(routePreview.estimatedFuelCostVnd)}
                </strong>
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                Tổng COD dự kiến thu:{' '}
                <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {fmtVnd(routePreview.totalCodVnd)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: DELIVERY STATUS REPORTING, POD & ORDER COMPLETION          */}
      {/* ================================================================= */}
      {tab === 'delivery_status' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Chọn chuyến giao:</span>
              <select
                value={activeTrip?.id || ''}
                onChange={(e) => setSelectedTripId(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} ({t.date}) — {t.driverName} · {t.vehiclePlate} · {t.totalDistanceKm} km
                  </option>
                ))}
              </select>
            </div>
            {activeTrip && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => printDeliveryTripManifest(activeTrip)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In Lộ trình & Bàn giao (A4/Nhiệt)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRemSourceType('shipper_cod');
                    setRemSourceName(`${activeTrip.driverName} — ${activeTrip.code}`);
                    setRemLinkedTripCode(activeTrip.code);
                    const due = Math.max(0, activeTrip.totalCodCollectedVnd - activeTrip.codRemittedToAdminVnd);
                    setRemExpected(String(due));
                    setRemSubmitted(String(due));
                    setTab('admin_remit');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Banknote className="h-3.5 w-3.5" />
                  Nộp tiền COD chuyến này về Admin
                </button>
              </div>
            )}
          </div>

          {activeTrip ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {activeTrip.code} · Xuất phát: {activeTrip.originName} · Xe {activeTrip.vehiclePlate}
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  <span>Cự ly: {activeTrip.totalDistanceKm} km</span>
                  <span>·</span>
                  <span>COD dự kiến: {fmtVnd(activeTrip.totalCodExpectedVnd)}</span>
                  <span>·</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Thực thu: {fmtVnd(activeTrip.totalCodCollectedVnd)}
                  </span>
                  <span>·</span>
                  <span>Đã nộp Admin: {fmtVnd(activeTrip.codRemittedToAdminVnd)}</span>
                </div>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pl-4 font-medium">Chặng / Đơn</th>
                    <th className="py-2.5 px-2 font-medium">Khách hàng & Địa chỉ</th>
                    <th className="py-2.5 px-2 text-right font-medium">Cự ly</th>
                    <th className="py-2.5 px-2 font-medium">Trạng thái Giao</th>
                    <th className="py-2.5 px-2 font-medium">Thông tin POD & COD thực thu</th>
                    <th className="py-2.5 pr-4 text-right font-medium">Hoàn tất / Báo cáo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {activeTrip.stops.map((stp) => {
                    const edit = podEdits[stp.id] || {
                      recipientName: stp.recipientName || stp.customerName,
                      codCollectedVnd: String(stp.codCollectedVnd || stp.codExpectedVnd),
                      note: stp.note || '',
                    };
                    const meta = STOP_STATUS_META[stp.status];
                    return (
                      <tr key={stp.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3 pl-4 font-mono">
                          <div className="font-semibold text-slate-900 dark:text-white">#{stp.sequence}</div>
                          <div className="text-[11px] text-indigo-700 dark:text-indigo-400">
                            {stp.orderCode ? (
                              <ErpDocLink code={stp.orderCode} fallbackModule="sales_fmcg" className="text-[11px]" />
                            ) : (
                              'Giao lẻ'
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="font-medium text-slate-900 dark:text-white">{stp.customerName}</div>
                          <div className="text-[11px] text-slate-500">{stp.address}</div>
                          {stp.customerPhone && (
                            <div className="font-mono text-[11px] text-slate-500">{stp.customerPhone}</div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">
                          <div>{stp.legDistanceKm} km</div>
                          <div className="text-[11px] text-slate-400">ETA {stp.etaMin}p</div>
                        </td>
                        <td className="py-3 px-2">
                          <div className={`font-semibold ${meta.textCls}`}>{meta.label}</div>
                          {stp.deliveredAt && (
                            <div className="font-mono text-[10px] text-slate-400">
                              {stp.deliveredAt.slice(11, 16)} · {stp.deliveredAt.slice(0, 10)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            <input
                              type="text"
                              value={edit.recipientName}
                              onChange={(e) =>
                                setPodEdits((prev) => ({
                                  ...prev,
                                  [stp.id]: { ...edit, recipientName: e.target.value },
                                }))
                              }
                              placeholder="Người ký nhận POD..."
                              className="h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                            <input
                              type="number"
                              value={edit.codCollectedVnd}
                              onChange={(e) =>
                                setPodEdits((prev) => ({
                                  ...prev,
                                  [stp.id]: { ...edit, codCollectedVnd: e.target.value },
                                }))
                              }
                              placeholder="COD thực thu"
                              className="h-8 rounded border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>
                          <input
                            type="text"
                            value={edit.note}
                            onChange={(e) =>
                              setPodEdits((prev) => ({
                                ...prev,
                                [stp.id]: { ...edit, note: e.target.value },
                              }))
                            }
                            placeholder="Ghi chú giao hàng / lý do hẹn lại..."
                            className="mt-1.5 h-7 w-full rounded border border-slate-200 bg-white px-2 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                          />
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <div className="flex flex-wrap justify-end gap-1">
                            {stp.status === 'queued' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateStopStatus(activeTrip.id, stp, 'in_transit')}
                                className="inline-flex h-7 items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 text-[11px] font-medium text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300 cursor-pointer whitespace-nowrap"
                              >
                                Đang giao
                              </button>
                            )}
                            {stp.status !== 'delivered' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateStopStatus(activeTrip.id, stp, 'delivered')}
                                className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Hoàn tất đơn
                              </button>
                            )}
                            {stp.status !== 'delivered' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleUpdateStopStatus(activeTrip.id, stp, 'rescheduled')}
                                  className="inline-flex h-7 items-center rounded border border-amber-200 px-2 text-[11px] font-medium text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 cursor-pointer whitespace-nowrap"
                                >
                                  Hẹn lại
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleUpdateStopStatus(activeTrip.id, stp, 'failed')}
                                  className="inline-flex h-7 items-center rounded border border-rose-200 px-2 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 cursor-pointer whitespace-nowrap"
                                >
                                  Thất bại
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              Chưa có chuyến giao hàng nào. Vào tab "Tính Cự ly & Tối ưu Tuyến" để điều phối chuyến đầu tiên.
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: ADMIN REMITTANCE & COD RECONCILIATION                      */}
      {/* ================================================================= */}
      {tab === 'admin_remit' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <form
            onSubmit={handleSubmitAdminRemittance}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 xl:col-span-4"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Tạo Phiếu Nộp tiền về Admin / Thủ quỹ
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dành cho Tài xế nộp COD giao hàng, Cửa hàng trưởng hoặc Chi nhánh nộp tiền két về Quỹ Tổng.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Nguồn nộp tiền</label>
              <select
                value={remSourceType}
                onChange={(e) => setRemSourceType(e.target.value as typeof remSourceType)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="shipper_cod">Tài xế / Giao nhận nộp COD đơn hàng</option>
                <option value="store_cash">Cửa hàng Bán lẻ / F&B nộp tiền két</option>
                <option value="branch_safe">Chi nhánh nộp doanh thu về Tổng Cty</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Người nộp / Tên Chi nhánh - Tuyến *
              </label>
              <input
                type="text"
                required
                value={remSourceName}
                onChange={(e) => setRemSourceName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            {remSourceType !== 'shipper_cod' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Xuất từ Két cửa hàng / Chi nhánh
                </label>
                <select
                  value={remFromVaultId}
                  onChange={(e) => setRemFromVaultId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">-- Chọn két chi nhánh --</option>
                  {(state.cashVaults || [])
                    .filter((v) => v.branchType !== 'hq_safe')
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} (Tồn {fmtVnd(v.currentBalanceVnd)})
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Phải nộp dự kiến (VNĐ)
                </label>
                <input
                  type="number"
                  value={remExpected}
                  onChange={(e) => setRemExpected(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Thực nộp Admin (VNĐ) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={remSubmitted}
                  onChange={(e) => setRemSubmitted(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Hình thức</label>
                <select
                  value={remMethod}
                  onChange={(e) => setRemMethod(e.target.value as 'cash' | 'bank')}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="cash">Tiền mặt tại VP Admin</option>
                  <option value="bank">Chuyển khoản Ngân hàng</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Mã giao dịch NH (nếu CK)
                </label>
                <input
                  type="text"
                  value={remBankRef}
                  onChange={(e) => setRemBankRef(e.target.value)}
                  placeholder="FT2612..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Ghi chú bàn giao</label>
              <input
                type="text"
                value={remNote}
                onChange={(e) => setRemNote(e.target.value)}
                placeholder="VD: Nộp đủ tiền COD 3 đơn tuyến sáng..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi Phiếu Nộp tiền cho Admin xác nhận
            </button>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 xl:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Danh sách Phiếu Nộp tiền về Admin & Đối soát Quỹ
              </h3>
              <button
                type="button"
                onClick={() => onNavigateModule('cash_treasury')}
                className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400 cursor-pointer"
              >
                Mở Sổ Quỹ Tổng →
              </button>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pl-4 font-medium">Mã phiếu / Ngày</th>
                  <th className="py-2.5 px-2 font-medium">Nguồn nộp</th>
                  <th className="py-2.5 px-2 text-right font-medium">Thực nộp</th>
                  <th className="py-2.5 px-2 text-right font-medium">Chênh lệch</th>
                  <th className="py-2.5 px-2 font-medium">Trạng thái / Bút toán</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Admin duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {remittances.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 pl-4 font-mono">
                      <div className="font-semibold text-slate-900 dark:text-white">{r.code}</div>
                      <div className="text-[11px] text-slate-500">{r.date}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="font-medium text-slate-900 dark:text-white">{r.sourceName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.method === 'bank' ? `Chuyển khoản ${r.bankRefCode || ''}` : 'Tiền mặt'}
                        {r.note ? ` · ${r.note}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {fmtVnd(r.submittedAmountVnd)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                        r.varianceVnd === 0
                          ? 'text-slate-500'
                          : r.varianceVnd < 0
                          ? 'font-semibold text-rose-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {r.varianceVnd === 0 ? 'Khớp 0 đ' : fmtVnd(r.varianceVnd)}
                    </td>
                    <td className="py-2.5 px-2">
                      <div
                        className={`font-semibold ${
                          r.status === 'confirmed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : r.status === 'rejected'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {r.status === 'confirmed'
                          ? 'Admin đã thu đủ'
                          : r.status === 'rejected'
                          ? 'Đã từ chối'
                          : 'Chờ Admin xác nhận'}
                      </div>
                      {r.journalCode && (
                        <div className="font-mono text-[10px] text-slate-500">GL: {r.journalCode}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-right">
                      {r.status === 'pending_confirm' && isManager ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConfirmAdminRemit(r.id, 'confirm')}
                            className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            Xác nhận thu
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConfirmAdminRemit(r.id, 'reject')}
                            className="inline-flex h-7 items-center rounded border border-rose-200 px-2 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 cursor-pointer"
                          >
                            <XCircle className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">{r.confirmedBy || '—'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: DEBT REMINDERS & MULTI-BRANCH / STORE / RETAIL CASH VAULTS */}
      {/* ================================================================= */}
      {tab === 'debt_and_vaults' && (
        <div className="space-y-5">
          {/* SECTION A: MULTI-BRANCH / STORE / RETAIL CHAIN CASH DRAWER ANALYTICS */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Thống kê Két tiền tại các Chi nhánh, Cửa hàng & Chuỗi Bán lẻ
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tổng quỹ toàn hệ thống:{' '}
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {fmtVnd(branchCashStats.totalAllVnd)}
                  </strong>{' '}
                  · Chuỗi cửa hàng/F&B:{' '}
                  <strong className="font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                    {fmtVnd(branchCashStats.retailAndFnbVnd)}
                  </strong>{' '}
                  · Quỹ Tổng & Ngân hàng:{' '}
                  <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fmtVnd(branchCashStats.hqAndBankVnd)}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportBranchCashExcel}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Xuất Excel Két Chuỗi
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printBranchCashChainReport(
                      branchCashStats.rows.map((r) => ({
                        code: r.vault.code,
                        name: r.vault.name,
                        branchTypeLabel: BRANCH_TYPE_LABELS[r.vault.branchType],
                        custodianName: r.vault.custodianName,
                        openingBalanceVnd: r.vault.openingBalanceVnd,
                        cashInTodayVnd: r.cashInToday,
                        cashOutTodayVnd: r.cashOutToday,
                        pendingRemitVnd: r.pendingRemitVnd,
                        currentBalanceVnd: r.vault.currentBalanceVnd,
                        floatLimitVnd: r.vault.floatLimitVnd,
                        overLimit: r.overFloatLimit,
                      }))
                    )
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In Báo cáo Két (A4)
                </button>
              </div>
            </div>

            {/* Interactive filter controls */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/70">
              {(
                [
                  { id: 'all', label: `Tất cả (${branchCashStats.rows.length})` },
                  { id: 'retail_drawer', label: 'Cửa hàng Bán lẻ' },
                  { id: 'fnb_drawer', label: 'Chi nhánh F&B' },
                  { id: 'hq_safe', label: 'Két Tổng Admin' },
                  { id: 'bank_account', label: 'Tài khoản NH' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVaultFilterType(opt.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    vaultFilterType === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Chi nhánh / Cửa hàng / Két</th>
                    <th className="py-2 px-2 font-medium">Phân loại & Ca</th>
                    <th className="py-2 px-2 text-right font-medium">Thu hôm nay</th>
                    <th className="py-2 px-2 text-right font-medium">Chi hôm nay</th>
                    <th className="py-2 px-2 text-right font-medium">Chờ nộp Admin</th>
                    <th className="py-2 px-2 text-right font-medium">Tồn két hiện tại</th>
                    <th className="py-2 px-2 text-right font-medium">Hạn mức két</th>
                    <th className="py-2 pl-2 text-right font-medium">Thao tác nhanh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {branchCashStats.rows
                    .filter((r) => vaultFilterType === 'all' || r.vault.branchType === vaultFilterType)
                    .map((r) => (
                      <tr key={r.vault.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 pr-2">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {r.vault.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {r.vault.code} · Phụ trách: {r.vault.custodianName}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="text-slate-700 dark:text-slate-300">
                            {BRANCH_TYPE_LABELS[r.vault.branchType]}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {r.openShift ? `Ca mở: ${r.openShift.cashierName}` : 'Chưa mở ca / Đã chốt'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          +{fmtVnd(r.cashInToday)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-700 dark:text-rose-400">
                          -{fmtVnd(r.cashOutToday)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {fmtVnd(r.pendingRemitVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {fmtVnd(r.vault.currentBalanceVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          <div>{r.vault.floatLimitVnd > 0 ? fmtVnd(r.vault.floatLimitVnd) : 'Không giới hạn'}</div>
                          {r.overFloatLimit && (
                            <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              Vượt {fmtVnd(r.excessCashToRemitVnd)} — Cần nộp
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {r.vault.branchType !== 'hq_safe' && r.vault.branchType !== 'bank_account' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setRemSourceType('store_cash');
                                setRemSourceName(`${r.vault.name} (${r.vault.custodianName})`);
                                setRemFromVaultId(r.vault.id);
                                const amt = r.excessCashToRemitVnd > 0 ? r.excessCashToRemitVnd : r.vault.currentBalanceVnd;
                                setRemExpected(String(amt));
                                setRemSubmitted(String(amt));
                                setTab('admin_remit');
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer whitespace-nowrap"
                            >
                              Nộp về Admin
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Quỹ đích</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Quick Branch Cash Drawer Physical Audit Bar */}
            <form
              onSubmit={handleRecordBranchAudit}
              className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-12 dark:border-slate-800"
            >
              <select
                value={auditVaultId}
                onChange={(e) => setAuditVaultId(e.target.value)}
                required
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">Chọn két chi nhánh/cửa hàng để kiểm kê đột xuất...</option>
                {(state.cashVaults || []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} (Sổ sách: {fmtVnd(v.currentBalanceVnd)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                value={auditCounted}
                onChange={(e) => setAuditCounted(e.target.value)}
                placeholder="Tiền đếm thực tế tại két (VNĐ)..."
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={auditNote}
                onChange={(e) => setAuditNote(e.target.value)}
                placeholder="Ghi chú kiểm kê két..."
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2 dark:bg-slate-100 dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Lưu kiểm kê
              </button>
            </form>
          </div>

          {/* SECTION B: AUTOMATED DEBT REMINDER & AR COLLECTION CENTER */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Trung tâm Nhắc nợ Tự động & Thu hồi Công nợ (AR 131)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tự động tạo nội dung nhắc nợ Zalo/SMS/Email theo mức độ quá hạn, lưu lịch hứa trả & tất toán 1 chạm.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={remChannel}
                  onChange={(e) => setRemChannel(e.target.value as typeof remChannel)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="zalo">Kênh: Zalo OA / Cá nhân</option>
                  <option value="sms">Kênh: Tin nhắn SMS</option>
                  <option value="email">Kênh: Email Công nợ</option>
                  <option value="phone">Kênh: Gọi điện trực tiếp</option>
                </select>
                <select
                  value={remLevel}
                  onChange={(e) => setRemLevel(e.target.value as typeof remLevel)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="gentle_1">Mức 1: Nhắc lịch sự</option>
                  <option value="firm_2">Mức 2: Đề nghị thanh toán sớm</option>
                  <option value="urgent_hold">Mức 3: Khẩn — Cảnh báo khóa hạn mức</option>
                </select>
                <input
                  type="date"
                  value={promisedDate}
                  onChange={(e) => setPromisedDate(e.target.value)}
                  title="Ngày khách hẹn thanh toán"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Chứng từ / Khách hàng</th>
                    <th className="py-2 px-2 font-medium">Hạn thanh toán / Quá hạn</th>
                    <th className="py-2 px-2 text-right font-medium">Còn phải thu</th>
                    <th className="py-2 px-2 font-medium">Lịch sử nhắc gần nhất</th>
                    <th className="py-2 pl-2 text-right font-medium">Nhắc nợ & Thu tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {openReceivables.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        Tuyệt vời — Hiện không có khoản công nợ Phải thu nào quá hạn hoặc chưa tất toán.
                      </td>
                    </tr>
                  ) : (
                    openReceivables.map((d) => {
                      const lastRem = debtReminders.find((r) => r.debtId === d.id || r.debtCode === d.code);
                      return (
                        <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 pr-2">
                            <div className="font-semibold text-slate-900 dark:text-white">{d.partnerName}</div>
                            <div className="flex flex-wrap items-center gap-1 font-mono text-[11px] text-slate-500">
                              <ErpDocLink
                                code={d.code}
                                target={{ type: 'debt', id: d.id }}
                                fallbackModule="accounting_gl"
                                className="text-[11px]"
                              />
                              <span>· Đơn gốc:</span>
                              <ErpDocLink code={d.sourceDocCode} fallbackModule="sales_fmcg" className="text-[11px]" />
                            </div>
                          </td>
                          <td className="py-2.5 px-2 font-mono">
                            <div>{d.dueDate}</div>
                            <div
                              className={`text-[11px] font-semibold ${
                                d.daysOverdue > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {d.daysOverdue > 0
                                ? `Quá hạn ${d.daysOverdue} ngày`
                                : `Còn ${Math.abs(d.daysOverdue)} ngày`}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-rose-700 dark:text-rose-400">
                            {fmtVnd(d.remainingAmountVnd)}
                          </td>
                          <td className="py-2.5 px-2 text-[11px] text-slate-600 dark:text-slate-400">
                            {lastRem ? (
                              <div>
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {lastRem.channel.toUpperCase()}
                                </span>{' '}
                                · {lastRem.sentAt.slice(0, 10)}
                                {lastRem.promisedPayDate ? ` · Hẹn trả: ${lastRem.promisedPayDate}` : ''}
                              </div>
                            ) : (
                              <span className="text-slate-400">Chưa gửi nhắc nợ</span>
                            )}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSendDebtReminder(d, false)}
                                className="inline-flex h-7 items-center gap-1 rounded bg-amber-600 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer whitespace-nowrap"
                              >
                                <Bell className="h-3 w-3" />
                                {copiedId === d.id ? 'Đã lưu & Copy!' : 'Gửi & Lưu nhắc nợ'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendDebtReminder(d, true)}
                                className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                                title="Sao chép mẫu tin nhắn nhắc nợ"
                              >
                                <Copy className="h-3 w-3" />
                                Copy mẫu
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleQuickSettleDebt(d)}
                                className="inline-flex h-7 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 cursor-pointer whitespace-nowrap"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Thu đủ
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
