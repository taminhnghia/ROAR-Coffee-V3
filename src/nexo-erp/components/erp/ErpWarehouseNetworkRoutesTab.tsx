import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Edit3,
  GitBranch,
  MapPin,
  PauseCircle,
  Play,
  PlayCircle,
  Plus,
  Save,
  Store,
  Trash2,
  Warehouse,
  X,
} from 'lucide-react';
import type {
  ErpStockRoute,
  ErpSuiteState,
  ErpWarehouseLocation,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { canRbacAction, resolveEffectiveErpRbac } from '../../utils/erpRbacContext';

interface ErpWarehouseNetworkRoutesTabProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onSwitchToTransfers?: () => void;
  isManager?: boolean;
}

const BIZ_LOC_TYPE_LABELS: Record<
  NonNullable<ErpWarehouseLocation['businessLocationType']>,
  string
> = {
  headquarters: 'Trụ sở chính',
  branch: 'Chi nhánh trực thuộc',
  store: 'Cửa hàng / Điểm bán lẻ',
  warehouse: 'Kho vận / Trung tâm phân phối',
  business_point: 'Địa điểm kinh doanh',
};

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const WH_TYPE_LABELS: Record<ErpWarehouseLocation['type'], string> = {
  central_dc: 'Kho Tổng (DC)',
  retail_store: 'Cửa hàng Bán lẻ',
  fnb_outlet: 'Chi nhánh F&B',
  branch: 'Chi nhánh Vùng',
  cold_storage: 'Kho Lạnh / Mát',
  transit_hub: 'Kho Trung chuyển',
};

const INBOUND_STEP_LABELS: Record<1 | 2 | 3, string> = {
  1: '1 bước: Nhập thẳng Tồn kho (STOCK)',
  2: '2 bước: Tiếp nhận (INPUT) → Cất kệ (STOCK)',
  3: '3 bước: Tiếp nhận → Kiểm QC → Cất kệ',
};

const OUTBOUND_STEP_LABELS: Record<1 | 2 | 3, string> = {
  1: '1 bước: Xuất thẳng từ Tồn kho (STOCK)',
  2: '2 bước: Nhặt hàng (PICK) → Giao hàng (OUTPUT)',
  3: '3 bước: Nhặt hàng → Đóng gói → Giao hàng',
};

const RESUPPLY_LABELS: Record<NonNullable<ErpWarehouseLocation['resupplyMode']>, string> = {
  buy: 'Mua thẳng từ Nhà cung cấp (PO)',
  resupply_from_warehouse: 'Cấp bù từ Kho Tổng / Kho cấp trên',
  manufacture: 'Sản xuất / Pha chế nội bộ',
  buy_and_resupply: 'Kết hợp Mua NCC & Cấp bù nội bộ',
};

const ROUTE_TYPE_LABELS: Record<ErpStockRoute['routeType'], string> = {
  buy_to_wh: 'Mua hàng NCC → Kho',
  wh_to_branch: 'Điều chuyển cấp bù Kho → Chi nhánh / CH',
  branch_to_customer: 'Xuất bán Kho / CH → Khách hàng',
  mto_manufacture: 'Sản xuất / Pha chế theo đơn (MTO)',
  return_to_dc: 'Thu hồi / Trả hàng về Kho Tổng',
};

const TRIGGER_LABELS: Record<ErpStockRoute['triggerMode'], string> = {
  manual: 'Kích hoạt thủ công',
  min_stock_reorder: 'Tự động cấp bù dưới định mức',
  on_sales_order: 'Tự tạo khi xác nhận Đơn bán (SO)',
};

const SUB_LOC_USAGE_LABEL: Record<string, string> = {
  input: 'Tiếp nhận',
  qc: 'Kiểm QC',
  internal: 'Lưu trữ',
  output: 'Xuất hàng',
  scrap: 'Hàng hủy',
  transit: 'Trung chuyển',
};

export const ErpWarehouseNetworkRoutesTab: React.FC<ErpWarehouseNetworkRoutesTabProps> = ({
  state,
  onStateChange,
  onSwitchToTransfers,
  isManager = false,
}) => {
  const rbac = useMemo(() => resolveEffectiveErpRbac(state, isManager), [state, isManager]);
  const canCreateBranch = canRbacAction(rbac, 'branches', 'create');
  const canEditBranch = canRbacAction(rbac, 'branches', 'edit');
  const canDeleteBranch = canRbacAction(rbac, 'branches', 'delete');

  const warehouses = state.warehouses || [];
  const routes = state.stockRoutes || [];
  const stockLots = state.stockLots || [];
  const channelConfigs = (state.channelPriceConfigs || []).filter((c) => c.active !== false);

  const [subView, setSubView] = useState<'warehouses' | 'routes'>('warehouses');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteWhId, setConfirmDeleteWhId] = useState<string | null>(null);

  // Add Warehouse / Branch / Business Location form
  const [showAddWh, setShowAddWh] = useState(false);
  const [whCode, setWhCode] = useState('');
  const [whName, setWhName] = useState('');
  const [whType, setWhType] = useState<ErpWarehouseLocation['type']>('retail_store');
  const [whBizLocType, setWhBizLocType] =
    useState<NonNullable<ErpWarehouseLocation['businessLocationType']>>('branch');
  const [whLegalEntity, setWhLegalEntity] = useState('');
  const [whTaxCode, setWhTaxCode] = useState('');
  const [whDefaultWhId, setWhDefaultWhId] = useState(warehouses[0]?.id || 'wh_dc_hcm');
  const [whAddress, setWhAddress] = useState('');
  const [whCity, setWhCity] = useState('TP. Hồ Chí Minh');
  const [whManager, setWhManager] = useState('');
  const [whPhone, setWhPhone] = useState('');
  const [whInboundSteps, setWhInboundSteps] = useState<1 | 2 | 3>(1);
  const [whOutboundSteps, setWhOutboundSteps] = useState<1 | 2 | 3>(1);
  const [whResupplyMode, setWhResupplyMode] =
    useState<NonNullable<ErpWarehouseLocation['resupplyMode']>>('resupply_from_warehouse');
  const [whParentId, setWhParentId] = useState(warehouses[0]?.id || 'wh_dc_hcm');
  const [whLinkedChannel, setWhLinkedChannel] = useState('');
  const [whAllowNegative, setWhAllowNegative] = useState(false);

  // Edit Warehouse inline state
  const [editingWhId, setEditingWhId] = useState<string | null>(null);
  const [editWhDraft, setEditWhDraft] = useState<{
    name: string;
    type: ErpWarehouseLocation['type'];
    businessLocationType: NonNullable<ErpWarehouseLocation['businessLocationType']>;
    legalEntityName: string;
    taxCode: string;
    defaultWarehouseId: string;
    address: string;
    city: string;
    managerName: string;
    phone: string;
    inboundSteps: 1 | 2 | 3;
    outboundSteps: 1 | 2 | 3;
    resupplyMode: NonNullable<ErpWarehouseLocation['resupplyMode']>;
    resupplyFromWarehouseId: string;
    linkedSalesChannel: string;
    allowNegativeStock: boolean;
  } | null>(null);

  // Add Stock Route form
  const [showAddRoute, setShowAddRoute] = useState(false);
  const [rtName, setRtName] = useState('');
  const [rtType, setRtType] = useState<ErpStockRoute['routeType']>('wh_to_branch');
  const [rtSrcWhId, setRtSrcWhId] = useState(warehouses[0]?.id || 'wh_dc_hcm');
  const [rtDestWhId, setRtDestWhId] = useState(warehouses[1]?.id || '');
  const [rtSteps, setRtSteps] = useState<1 | 2 | 3>(1);
  const [rtTrigger, setRtTrigger] = useState<ErpStockRoute['triggerMode']>('manual');
  const [rtLeadDays, setRtLeadDays] = useState(1);
  const [rtNote, setRtNote] = useState('');

  // Execute Route form state per routeId
  const [execDraftByRoute, setExecDraftByRoute] = useState<
    Record<string, { sku: string; qty: number }>
  >({});

  // Live stock stats per warehouse
  const whStatsMap = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const map = new Map<
      string,
      { skuSet: Set<string>; totalQty: number; validQty: number; totalValueVnd: number }
    >();
    for (const lot of stockLots) {
      if (lot.qtyOnHand <= 0) continue;
      const cur = map.get(lot.warehouseId) || {
        skuSet: new Set<string>(),
        totalQty: 0,
        validQty: 0,
        totalValueVnd: 0,
      };
      cur.skuSet.add(lot.sku);
      cur.totalQty += lot.qtyOnHand;
      if (!lot.expiryDate || lot.expiryDate >= today) {
        cur.validQty += lot.qtyOnHand;
      }
      cur.totalValueVnd += Math.round(lot.qtyOnHand * lot.unitCostVnd);
      map.set(lot.warehouseId, cur);
    }
    return map;
  }, [stockLots]);

  // Unique SKUs with stock per warehouse for route execution
  const skusByWarehouse = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const map = new Map<string, Array<{ sku: string; productName: string; unit: string; availQty: number }>>();
    const agg = new Map<string, { sku: string; productName: string; unit: string; availQty: number }>();
    for (const lot of stockLots) {
      if (lot.qtyOnHand <= 0) continue;
      if (lot.expiryDate && lot.expiryDate < today) continue;
      const k = `${lot.warehouseId}__${lot.sku}`;
      const cur = agg.get(k) || {
        sku: lot.sku,
        productName: lot.productName,
        unit: lot.unit,
        availQty: 0,
      };
      cur.availQty = Math.round((cur.availQty + lot.qtyOnHand) * 1000) / 1000;
      agg.set(k, cur);
    }
    for (const [k, v] of agg.entries()) {
      const whId = k.split('__')[0];
      const arr = map.get(whId) || [];
      arr.push(v);
      map.set(whId, arr);
    }
    return map;
  }, [stockLots]);

  const activeWarehouses = warehouses.filter((w) => w.active !== false);
  const dcCount = activeWarehouses.filter(
    (w) => w.type === 'central_dc' || w.type === 'cold_storage' || w.type === 'transit_hub'
  ).length;
  const branchStoreCount = activeWarehouses.filter(
    (w) => w.type === 'retail_store' || w.type === 'fnb_outlet' || w.type === 'branch'
  ).length;
  const activeRouteCount = routes.filter((r) => r.active).length;

  const callApi = async (
    key: string,
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body: Record<string, unknown> | null,
    successText: string
  ): Promise<boolean> => {
    setBusyKey(key);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        message?: string;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: data?.message || successText });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateBranch) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền tạo chi nhánh / địa điểm kinh doanh.' });
      return;
    }
    if (!whName.trim()) return;
    const ok = await callApi(
      'create_wh',
      '/api/erp/wms/warehouses',
      'POST',
      {
        code: whCode.trim() || undefined,
        name: whName.trim(),
        type: whType,
        businessLocationType: whBizLocType,
        legalEntityName: whLegalEntity.trim() || undefined,
        taxCode: whTaxCode.trim() || undefined,
        defaultWarehouseId: whDefaultWhId || undefined,
        address: whAddress.trim(),
        city: whCity.trim(),
        managerName: whManager.trim(),
        phone: whPhone.trim(),
        inboundSteps: whInboundSteps,
        outboundSteps: whOutboundSteps,
        resupplyMode: whResupplyMode,
        resupplyFromWarehouseId:
          whResupplyMode === 'resupply_from_warehouse' || whResupplyMode === 'buy_and_resupply'
            ? whParentId || undefined
            : undefined,
        linkedSalesChannel: whLinkedChannel || undefined,
        allowNegativeStock: whAllowNegative,
      },
      `Đã tạo mới "${whName.trim()}" cùng 5 vị trí kho nội bộ (INPUT / QC / STOCK / OUTPUT / SCRAP).`
    );
    if (ok) {
      setWhCode('');
      setWhName('');
      setWhLegalEntity('');
      setWhTaxCode('');
      setWhAddress('');
      setWhManager('');
      setWhPhone('');
      setShowAddWh(false);
    }
  };

  const startEditWh = (wh: ErpWarehouseLocation) => {
    if (!canEditBranch) return;
    setEditingWhId(wh.id);
    setConfirmDeleteWhId(null);
    setEditWhDraft({
      name: wh.name,
      type: wh.type,
      businessLocationType: wh.businessLocationType || (wh.type === 'branch' ? 'branch' : wh.type === 'retail_store' || wh.type === 'fnb_outlet' ? 'store' : 'warehouse'),
      legalEntityName: wh.legalEntityName || '',
      taxCode: wh.taxCode || '',
      defaultWarehouseId: wh.defaultWarehouseId || wh.resupplyFromWarehouseId || '',
      address: wh.address || '',
      city: wh.city || '',
      managerName: wh.managerName || '',
      phone: wh.phone || '',
      inboundSteps: wh.inboundSteps || 1,
      outboundSteps: wh.outboundSteps || 1,
      resupplyMode: wh.resupplyMode || 'buy',
      resupplyFromWarehouseId: wh.resupplyFromWarehouseId || '',
      linkedSalesChannel: wh.linkedSalesChannel || '',
      allowNegativeStock: Boolean(wh.allowNegativeStock),
    });
  };

  const handleSaveWhEdit = async (whId: string) => {
    if (!editWhDraft || !editWhDraft.name.trim()) return;
    const ok = await callApi(
      `edit_wh_${whId}`,
      `/api/erp/wms/warehouses/${whId}`,
      'PATCH',
      {
        ...editWhDraft,
        resupplyFromWarehouseId:
          editWhDraft.resupplyMode === 'resupply_from_warehouse' ||
          editWhDraft.resupplyMode === 'buy_and_resupply'
            ? editWhDraft.resupplyFromWarehouseId || undefined
            : undefined,
        linkedSalesChannel: editWhDraft.linkedSalesChannel || undefined,
      },
      `Đã cập nhật cấu hình cho "${editWhDraft.name.trim()}".`
    );
    if (ok) {
      setEditingWhId(null);
      setEditWhDraft(null);
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtName.trim()) return;
    const ok = await callApi(
      'create_rt',
      '/api/erp/wms/routes',
      'POST',
      {
        name: rtName.trim(),
        routeType: rtType,
        sourceWarehouseId:
          rtType === 'wh_to_branch' || rtType === 'branch_to_customer' || rtType === 'return_to_dc'
            ? rtSrcWhId || undefined
            : undefined,
        destWarehouseId:
          rtType === 'buy_to_wh' ||
          rtType === 'wh_to_branch' ||
          rtType === 'mto_manufacture' ||
          rtType === 'return_to_dc'
            ? rtDestWhId || undefined
            : undefined,
        steps: rtSteps,
        triggerMode: rtTrigger,
        leadTimeDays: rtLeadDays,
        note: rtNote.trim() || undefined,
      },
      `Đã tạo luồng kho "${rtName.trim()}".`
    );
    if (ok) {
      setRtName('');
      setRtNote('');
      setShowAddRoute(false);
    }
  };

  const handleExecuteRoute = async (rt: ErpStockRoute) => {
    const availSkus = rt.sourceWarehouseId ? skusByWarehouse.get(rt.sourceWarehouseId) || [] : [];
    const draft = execDraftByRoute[rt.id] || {
      sku: availSkus[0]?.sku || '',
      qty: 10,
    };
    if (!draft.sku || draft.qty <= 0) {
      setNotice({ type: 'err', text: 'Vui lòng chọn SKU có tồn kho khả dụng tại kho nguồn và nhập SL > 0.' });
      return;
    }
    await callApi(
      `exec_rt_${rt.id}`,
      `/api/erp/wms/routes/${rt.id}/execute`,
      'POST',
      { sku: draft.sku, qty: draft.qty },
      `Đã kích hoạt luồng ${rt.code} và tạo Phiếu Chuyển kho nội bộ sang ${rt.destLabel || 'kho đích'}.`
    );
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <span>{notice.text}</span>
            {notice.type === 'ok' && onSwitchToTransfers && notice.text.includes('Chuyển kho') && (
              <button
                type="button"
                onClick={onSwitchToTransfers}
                className="font-semibold underline cursor-pointer"
              >
                Mở Hàng chờ Nhập / Xuất →
              </button>
            )}
          </div>
          <button type="button" onClick={() => setNotice(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Network KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Tổng Kho & Điểm bán hoạt động</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-slate-900 dark:text-white">
            {activeWarehouses.length} / {warehouses.length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Kho Tổng, Kho Lạnh & Trung chuyển</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-sky-700 dark:text-sky-400">
            {dcCount} kho
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Cửa hàng Bán lẻ & Chi nhánh F&B</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-emerald-700 dark:text-emerald-400">
            {branchStoreCount} điểm
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Luồng kho (Stock Routes) đang bật</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-indigo-700 dark:text-indigo-400">
            {activeRouteCount} / {routes.length} luồng
          </div>
        </div>
      </div>

      {/* Sub-view switcher + Primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubView('warehouses')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              subView === 'warehouses'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Warehouse className="h-3.5 w-3.5" />
            Kho, Cửa hàng & Chi nhánh ({warehouses.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('routes')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              subView === 'routes'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Luồng kho & Quy tắc cấp bù ({routes.length})
          </button>
        </div>

        {subView === 'warehouses' ? (
          canCreateBranch && (
            <button
              type="button"
              onClick={() => setShowAddWh((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              {showAddWh ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showAddWh ? 'Đóng biểu mẫu' : 'Thêm Chi nhánh / Địa điểm KD / Kho'}
            </button>
          )
        ) : (
          canCreateBranch && (
            <button
              type="button"
              onClick={() => setShowAddRoute((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              {showAddRoute ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showAddRoute ? 'Đóng biểu mẫu' : 'Tạo Luồng kho mới'}
            </button>
          )
        )}
      </div>

      {/* VIEW 1: WAREHOUSES, STORES & BRANCHES */}
      {subView === 'warehouses' && (
        <div className="space-y-4">
          {showAddWh && (
            <form
              onSubmit={handleCreateWarehouse}
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3.5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Thiết lập Kho hàng, Cửa hàng Bán lẻ hoặc Chi nhánh mới
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Tên Kho / Cửa hàng / Chi nhánh *
                  </label>
                  <input
                    type="text"
                    required
                    value={whName}
                    onChange={(e) => setWhName(e.target.value)}
                    placeholder="VD: Cửa hàng ROAR Thảo Điền / Chi nhánh Đà Nẵng"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Mã kho ngắn (tự sinh nếu trống)
                  </label>
                  <input
                    type="text"
                    value={whCode}
                    onChange={(e) => setWhCode(e.target.value.toUpperCase())}
                    placeholder="VD: CH-TD02 / CN-DN"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Loại hình điểm kho
                  </label>
                  <select
                    value={whType}
                    onChange={(e) => setWhType(e.target.value as ErpWarehouseLocation['type'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(Object.keys(WH_TYPE_LABELS) as ErpWarehouseLocation['type'][]).map((t) => (
                      <option key={t} value={t}>
                        {WH_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Tỉnh / Thành phố
                  </label>
                  <input
                    type="text"
                    value={whCity}
                    onChange={(e) => setWhCity(e.target.value)}
                    placeholder="TP. Hồ Chí Minh / Hà Nội / Đà Nẵng"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Địa chỉ vận hành
                  </label>
                  <input
                    type="text"
                    value={whAddress}
                    onChange={(e) => setWhAddress(e.target.value)}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Quản lý Kho / Cửa hàng trưởng
                  </label>
                  <input
                    type="text"
                    value={whManager}
                    onChange={(e) => setWhManager(e.target.value)}
                    placeholder="Họ tên phụ trách"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Số điện thoại liên hệ
                  </label>
                  <input
                    type="text"
                    value={whPhone}
                    onChange={(e) => setWhPhone(e.target.value)}
                    placeholder="0909..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Phân loại địa điểm kinh doanh
                  </label>
                  <select
                    value={whBizLocType}
                    onChange={(e) =>
                      setWhBizLocType(
                        e.target.value as NonNullable<ErpWarehouseLocation['businessLocationType']>
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(Object.keys(BIZ_LOC_TYPE_LABELS) as Array<keyof typeof BIZ_LOC_TYPE_LABELS>).map((k) => (
                      <option key={k} value={k}>
                        {BIZ_LOC_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Pháp nhân trực thuộc
                  </label>
                  <input
                    type="text"
                    value={whLegalEntity}
                    onChange={(e) => setWhLegalEntity(e.target.value)}
                    placeholder="VD: CN Công ty TNHH NEXO — Q.7"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Mã số thuế (MST)
                  </label>
                  <input
                    type="text"
                    value={whTaxCode}
                    onChange={(e) => setWhTaxCode(e.target.value)}
                    placeholder="VD: 0316891245-003"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Kho xuất / nhập mặc định
                  </label>
                  <select
                    value={whDefaultWhId}
                    onChange={(e) => setWhDefaultWhId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">Chính điểm kho này</option>
                    {activeWarehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Luồng Nhập kho (Inbound)
                  </label>
                  <select
                    value={whInboundSteps}
                    onChange={(e) => setWhInboundSteps(Number(e.target.value) as 1 | 2 | 3)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value={1}>{INBOUND_STEP_LABELS[1]}</option>
                    <option value={2}>{INBOUND_STEP_LABELS[2]}</option>
                    <option value={3}>{INBOUND_STEP_LABELS[3]}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Luồng Xuất kho (Outbound)
                  </label>
                  <select
                    value={whOutboundSteps}
                    onChange={(e) => setWhOutboundSteps(Number(e.target.value) as 1 | 2 | 3)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value={1}>{OUTBOUND_STEP_LABELS[1]}</option>
                    <option value={2}>{OUTBOUND_STEP_LABELS[2]}</option>
                    <option value={3}>{OUTBOUND_STEP_LABELS[3]}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Cơ chế Bổ sung hàng (Resupply)
                  </label>
                  <select
                    value={whResupplyMode}
                    onChange={(e) =>
                      setWhResupplyMode(
                        e.target.value as NonNullable<ErpWarehouseLocation['resupplyMode']>
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(
                      Object.keys(RESUPPLY_LABELS) as NonNullable<
                        ErpWarehouseLocation['resupplyMode']
                      >[]
                    ).map((m) => (
                      <option key={m} value={m}>
                        {RESUPPLY_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Kho Tổng cấp bù (tự tạo Luồng kho)
                  </label>
                  <select
                    disabled={whResupplyMode === 'buy' || whResupplyMode === 'manufacture'}
                    value={whParentId}
                    onChange={(e) => setWhParentId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Không chọn --</option>
                    {activeWarehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">Gắn Kênh bán hàng:</span>
                    <select
                      value={whLinkedChannel}
                      onChange={(e) => setWhLinkedChannel(e.target.value)}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">Tất cả kênh</option>
                      {channelConfigs.map((c) => (
                        <option key={c.id} value={c.channel}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={whAllowNegative}
                      onChange={(e) => setWhAllowNegative(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Cho phép xuất âm tạm thời (POS F&B)
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busyKey === 'create_wh' || !whName.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Tạo Kho / Điểm bán & Sinh Vị trí nội bộ
                </button>
              </div>
            </form>
          )}

          {/* Warehouse Cards Grid */}
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {warehouses.map((wh) => {
              const stats = whStatsMap.get(wh.id);
              const isInactive = wh.active === false;
              const isEditing = editingWhId === wh.id && editWhDraft;
              const IconComp =
                wh.type === 'retail_store' || wh.type === 'fnb_outlet'
                  ? Store
                  : wh.type === 'branch'
                    ? Building2
                    : Warehouse;

              return (
                <div
                  key={wh.id}
                  className={`rounded-xl border bg-white p-4 dark:bg-slate-900 ${
                    isInactive
                      ? 'border-slate-200/70 opacity-60 dark:border-slate-800/70'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Điều chỉnh: {wh.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWhId(null);
                            setEditWhDraft(null);
                          }}
                          className="text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editWhDraft.name}
                          onChange={(e) => setEditWhDraft({ ...editWhDraft, name: e.target.value })}
                          placeholder="Tên Kho / Chi nhánh"
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
                        />
                        <select
                          value={editWhDraft.type}
                          onChange={(e) =>
                            setEditWhDraft({
                              ...editWhDraft,
                              type: e.target.value as ErpWarehouseLocation['type'],
                            })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          {(Object.keys(WH_TYPE_LABELS) as ErpWarehouseLocation['type'][]).map((t) => (
                            <option key={t} value={t}>
                              {WH_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editWhDraft.address}
                          onChange={(e) => setEditWhDraft({ ...editWhDraft, address: e.target.value })}
                          placeholder="Địa chỉ"
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          value={editWhDraft.managerName}
                          onChange={(e) => setEditWhDraft({ ...editWhDraft, managerName: e.target.value })}
                          placeholder="Quản lý phụ trách"
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          value={editWhDraft.legalEntityName}
                          onChange={(e) => setEditWhDraft({ ...editWhDraft, legalEntityName: e.target.value })}
                          placeholder="Pháp nhân trực thuộc"
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          value={editWhDraft.taxCode}
                          onChange={(e) => setEditWhDraft({ ...editWhDraft, taxCode: e.target.value })}
                          placeholder="Mã số thuế (MST)"
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <select
                          value={editWhDraft.businessLocationType}
                          onChange={(e) =>
                            setEditWhDraft({
                              ...editWhDraft,
                              businessLocationType: e.target.value as NonNullable<
                                ErpWarehouseLocation['businessLocationType']
                              >,
                            })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          {(Object.keys(BIZ_LOC_TYPE_LABELS) as Array<keyof typeof BIZ_LOC_TYPE_LABELS>).map((k) => (
                            <option key={k} value={k}>
                              {BIZ_LOC_TYPE_LABELS[k]}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editWhDraft.defaultWarehouseId}
                          onChange={(e) =>
                            setEditWhDraft({ ...editWhDraft, defaultWarehouseId: e.target.value })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="">Kho mặc định: Chính kho này</option>
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              Kho mặc định: {w.code} — {w.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editWhDraft.inboundSteps}
                          onChange={(e) =>
                            setEditWhDraft({
                              ...editWhDraft,
                              inboundSteps: Number(e.target.value) as 1 | 2 | 3,
                            })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value={1}>Nhập 1 bước</option>
                          <option value={2}>Nhập 2 bước (INPUT → STOCK)</option>
                          <option value={3}>Nhập 3 bước (INPUT → QC → STOCK)</option>
                        </select>
                        <select
                          value={editWhDraft.outboundSteps}
                          onChange={(e) =>
                            setEditWhDraft({
                              ...editWhDraft,
                              outboundSteps: Number(e.target.value) as 1 | 2 | 3,
                            })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value={1}>Xuất 1 bước</option>
                          <option value={2}>Xuất 2 bước (PICK → OUTPUT)</option>
                          <option value={3}>Xuất 3 bước (PICK → PACK → OUTPUT)</option>
                        </select>
                        <select
                          value={editWhDraft.resupplyMode}
                          onChange={(e) =>
                            setEditWhDraft({
                              ...editWhDraft,
                              resupplyMode: e.target.value as NonNullable<
                                ErpWarehouseLocation['resupplyMode']
                              >,
                            })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          {(
                            Object.keys(RESUPPLY_LABELS) as NonNullable<
                              ErpWarehouseLocation['resupplyMode']
                            >[]
                          ).map((m) => (
                            <option key={m} value={m}>
                              {RESUPPLY_LABELS[m]}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editWhDraft.resupplyFromWarehouseId}
                          onChange={(e) =>
                            setEditWhDraft({
                              ...editWhDraft,
                              resupplyFromWarehouseId: e.target.value,
                            })
                          }
                          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="">Không cấp bù từ kho khác</option>
                          {warehouses
                            .filter((w) => w.id !== wh.id)
                            .map((w) => (
                              <option key={w.id} value={w.id}>
                                Cấp từ: {w.code} — {w.name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWhId(null);
                            setEditWhDraft(null);
                          }}
                          className="h-8 rounded-lg border border-slate-200 px-3 text-xs text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `edit_wh_${wh.id}`}
                          onClick={() => handleSaveWhEdit(wh.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Lưu thay đổi
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            <IconComp className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                                {wh.code}
                              </span>
                              <span className="text-[11px] font-medium text-sky-700 dark:text-sky-400">
                                · {WH_TYPE_LABELS[wh.type] || wh.type}
                              </span>
                              {isInactive && (
                                <span className="text-[11px] font-semibold text-amber-600">
                                  · Đang tạm ngưng
                                </span>
                              )}
                            </div>
                            <h4 className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {wh.name}
                            </h4>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {wh.address || 'Chưa cập nhật địa chỉ'}
                                {wh.city ? ` (${wh.city})` : ''}
                              </span>
                              {wh.managerName && <span>· QL: {wh.managerName}</span>}
                            </div>
                            {(wh.legalEntityName || wh.taxCode || wh.defaultWarehouseId) && (
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                {wh.legalEntityName && <span>Pháp nhân: {wh.legalEntityName}</span>}
                                {wh.taxCode && (
                                  <span className="font-mono-num">
                                    {wh.legalEntityName ? '· ' : ''}MST: {wh.taxCode}
                                  </span>
                                )}
                                {wh.defaultWarehouseId && (
                                  <span>
                                    · Kho mặc định:{' '}
                                    {warehouses.find((x) => x.id === wh.defaultWarehouseId)?.code || wh.defaultWarehouseId}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {canEditBranch && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditWh(wh)}
                                title="Sửa cấu hình chi nhánh / kho"
                                className="flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `toggle_wh_${wh.id}`}
                                onClick={() =>
                                  callApi(
                                    `toggle_wh_${wh.id}`,
                                    `/api/erp/wms/warehouses/${wh.id}`,
                                    'PATCH',
                                    { active: isInactive },
                                    isInactive
                                      ? `Đã kích hoạt lại "${wh.name}".`
                                      : `Đã tạm ngưng "${wh.name}".`
                                  )
                                }
                                title={isInactive ? 'Kích hoạt lại' : 'Tạm ngưng kho'}
                                className="flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                              >
                                {isInactive ? (
                                  <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                                )}
                              </button>
                            </>
                          )}
                          {canDeleteBranch && (
                            confirmDeleteWhId === wh.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busyKey === `del_wh_${wh.id}`}
                                  onClick={async () => {
                                    await callApi(
                                      `del_wh_${wh.id}`,
                                      `/api/erp/wms/warehouses/${wh.id}`,
                                      'DELETE',
                                      null,
                                      `Đã xử lý xóa / lưu trữ kho "${wh.name}".`
                                    );
                                    setConfirmDeleteWhId(null);
                                  }}
                                  className="h-7.5 rounded-lg bg-rose-600 px-2 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                                >
                                  Xóa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteWhId(null)}
                                  className="h-7.5 rounded-lg border border-slate-200 px-1.5 text-[11px] text-slate-500 cursor-pointer dark:border-slate-700"
                                >
                                  Hủy
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busyKey === `del_wh_${wh.id}`}
                                onClick={() => setConfirmDeleteWhId(wh.id)}
                                title="Xóa hoặc lưu trữ"
                                className="flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-slate-700 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {/* Inventory & Routing Summary */}
                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                        <div>
                          <div className="text-[10.5px] text-slate-500">Số SKU đang tồn</div>
                          <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                            {stats?.skuSet.size || 0} SKU
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-slate-500">Tổng SL còn hạn</div>
                          <div className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                            {(stats?.validQty || 0).toLocaleString('vi-VN')}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10.5px] text-slate-500">Giá trị Tồn kho</div>
                          <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                            {fmtVnd(stats?.totalValueVnd || 0)}
                          </div>
                        </div>
                      </div>

                      {/* Step Flows & Resupply */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <span>
                          Nhập: <strong className="text-slate-900 dark:text-slate-200">{wh.inboundSteps || 1} bước</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Xuất: <strong className="text-slate-900 dark:text-slate-200">{wh.outboundSteps || 1} bước</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Bổ sung:{' '}
                          <strong className="text-slate-900 dark:text-slate-200">
                            {wh.resupplyFromWarehouseName
                              ? `Cấp từ ${wh.resupplyFromWarehouseName}`
                              : wh.resupplyMode === 'manufacture'
                                ? 'Sản xuất nội bộ'
                                : 'Mua NCC'}
                          </strong>
                        </span>
                      </div>

                      {/* Internal Sub-Locations */}
                      {wh.locations && wh.locations.length > 0 && (
                        <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                          <div className="mb-1 text-[10.5px] font-medium text-slate-400">
                            Vị trí nội bộ ({wh.locations.length} khu vực):
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {wh.locations.map((loc) => (
                              <span
                                key={loc.id}
                                className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono-num text-[10.5px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                                title={loc.name}
                              >
                                {loc.code}{' '}
                                <span className="font-sans text-slate-400">
                                  ({SUB_LOC_USAGE_LABEL[loc.usage] || loc.usage})
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: STOCK ROUTES & EXECUTION */}
      {subView === 'routes' && (
        <div className="space-y-4">
          {showAddRoute && (
            <form
              onSubmit={handleCreateRoute}
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Thiết lập Luồng kho mới (Quy tắc Luân chuyển Hàng hóa)
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Tên Luồng kho *
                  </label>
                  <input
                    type="text"
                    required
                    value={rtName}
                    onChange={(e) => setRtName(e.target.value)}
                    placeholder="VD: Cấp bù Kho Tổng HCM → Chi nhánh Thảo Điền (2 bước)"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Loại luồng vận hành
                  </label>
                  <select
                    value={rtType}
                    onChange={(e) => setRtType(e.target.value as ErpStockRoute['routeType'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(Object.keys(ROUTE_TYPE_LABELS) as ErpStockRoute['routeType'][]).map((k) => (
                      <option key={k} value={k}>
                        {ROUTE_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Số bước xử lý
                  </label>
                  <select
                    value={rtSteps}
                    onChange={(e) => setRtSteps(Number(e.target.value) as 1 | 2 | 3)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value={1}>1 bước (Chuyển thẳng)</option>
                    <option value={2}>2 bước (Nhặt hàng → Giao nhận)</option>
                    <option value={3}>3 bước (Nhặt → Kiểm QC / Đóng gói → Giao)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Kho Nguồn (Điểm xuất)
                  </label>
                  <select
                    disabled={rtType === 'buy_to_wh' || rtType === 'mto_manufacture'}
                    value={rtSrcWhId}
                    onChange={(e) => setRtSrcWhId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Chọn kho nguồn --</option>
                    {activeWarehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Kho Đích (Điểm nhận)
                  </label>
                  <select
                    disabled={rtType === 'branch_to_customer'}
                    value={rtDestWhId}
                    onChange={(e) => setRtDestWhId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Chọn kho đích --</option>
                    {activeWarehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Điều kiện kích hoạt
                  </label>
                  <select
                    value={rtTrigger}
                    onChange={(e) => setRtTrigger(e.target.value as ErpStockRoute['triggerMode'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(Object.keys(TRIGGER_LABELS) as ErpStockRoute['triggerMode'][]).map((k) => (
                      <option key={k} value={k}>
                        {TRIGGER_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Thời gian giao (Lead time - ngày)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={rtLeadDays}
                    onChange={(e) => setRtLeadDays(Math.max(0, Number(e.target.value) || 0))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <input
                  type="text"
                  value={rtNote}
                  onChange={(e) => setRtNote(e.target.value)}
                  placeholder="Ghi chú vận hành luồng kho (tùy chọn)..."
                  className="h-8.5 flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'create_rt' || !rtName.trim()}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Lưu Luồng kho mới
                </button>
              </div>
            </form>
          )}

          {/* Stock Route Cards */}
          <div className="space-y-3">
            {routes.map((rt) => {
              const canExecuteTransfer =
                rt.active &&
                Boolean(rt.sourceWarehouseId && rt.destWarehouseId && rt.sourceWarehouseId !== rt.destWarehouseId);
              const availSkus = rt.sourceWarehouseId ? skusByWarehouse.get(rt.sourceWarehouseId) || [] : [];
              const execDraft = execDraftByRoute[rt.id] || {
                sku: availSkus[0]?.sku || '',
                qty: 10,
              };

              return (
                <div
                  key={rt.id}
                  className={`rounded-xl border bg-white p-4 dark:bg-slate-900 ${
                    rt.active
                      ? 'border-slate-200 dark:border-slate-800'
                      : 'border-slate-200/70 opacity-60 dark:border-slate-800/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                          {rt.code}
                        </span>
                        <span className="text-sky-700 font-medium dark:text-sky-400">
                          · {ROUTE_TYPE_LABELS[rt.routeType]}
                        </span>
                        <span className="text-slate-500">· {TRIGGER_LABELS[rt.triggerMode]}</span>
                        <span className="font-mono-num text-slate-500">· {rt.leadTimeDays} ngày</span>
                      </div>
                      <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                        {rt.name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyKey === `toggle_rt_${rt.id}`}
                        onClick={() =>
                          callApi(
                            `toggle_rt_${rt.id}`,
                            `/api/erp/wms/routes/${rt.id}`,
                            'PATCH',
                            { active: !rt.active },
                            rt.active
                              ? `Đã tạm tắt luồng kho ${rt.code}.`
                              : `Đã kích hoạt luồng kho ${rt.code}.`
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200"
                      >
                        {rt.active ? (
                          <>
                            <PauseCircle className="h-3.5 w-3.5 text-amber-600" /> Tạm tắt
                          </>
                        ) : (
                          <>
                            <PlayCircle className="h-3.5 w-3.5 text-emerald-600" /> Bật luồng
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `del_rt_${rt.id}`}
                        onClick={() =>
                          callApi(
                            `del_rt_${rt.id}`,
                            `/api/erp/wms/routes/${rt.id}`,
                            'DELETE',
                            null,
                            `Đã xóa luồng kho ${rt.code}.`
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-slate-700 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Visual Route Flow */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/75 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {rt.sourceLabel || 'Nhà cung cấp / Sản xuất'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {rt.steps === 1
                        ? '1 bước (Chuyển thẳng)'
                        : rt.steps === 2
                          ? '2 bước (Pick → Giao)'
                          : '3 bước (Pick → QC/Đóng gói → Giao)'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {rt.destLabel || 'Khách hàng / Điểm bán'}
                    </span>
                  </div>

                  {rt.note && (
                    <p className="mt-2 text-[11px] text-slate-500">{rt.note}</p>
                  )}

                  {/* Inline Route Execution for Warehouse-to-Warehouse replenishment */}
                  {canExecuteTransfer && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      <span className="text-[11px] font-medium text-slate-500">
                        Chạy luồng cấp bù ngay:
                      </span>
                      <select
                        value={execDraft.sku}
                        onChange={(e) =>
                          setExecDraftByRoute((prev) => ({
                            ...prev,
                            [rt.id]: { ...execDraft, sku: e.target.value },
                          }))
                        }
                        className="h-8 min-w-[230px] flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        {availSkus.length === 0 ? (
                          <option value="">Kho nguồn chưa có tồn khả dụng</option>
                        ) : (
                          availSkus.map((s) => (
                            <option key={s.sku} value={s.sku}>
                              {s.sku} — {s.productName} (Tồn: {s.availQty} {s.unit})
                            </option>
                          ))
                        )}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={execDraft.qty}
                        onChange={(e) =>
                          setExecDraftByRoute((prev) => ({
                            ...prev,
                            [rt.id]: {
                              ...execDraft,
                              qty: Math.max(1, Number(e.target.value) || 1),
                            },
                          }))
                        }
                        className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        disabled={busyKey === `exec_rt_${rt.id}` || availSkus.length === 0}
                        onClick={() => handleExecuteRoute(rt)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        <Play className="h-3 w-3" />
                        Tạo Phiếu Chuyển kho
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
