import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Coins,
  Lock,
  MapPin,
  Plus,
  ShoppingBag,
  Unlock,
} from 'lucide-react';
import type {
  ErpDmsRoute,
  ErpFranchiseContract,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ErpDmsFranchisePanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

type DmsTab = 'dms_routes' | 'franchise_credit';

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

export const ErpDmsFranchisePanel: React.FC<ErpDmsFranchisePanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
}) => {
  const [activeTab, setActiveTab] = useState<DmsTab>('dms_routes');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const routes = state.dmsRoutes || [];
  const contracts = state.franchiseContracts || [];
  const debts = state.debtEntries || [];

  // Create Route form
  const [routeName, setRouteName] = useState('');
  const [routeDay, setRouteDay] = useState<ErpDmsRoute['dayOfWeek']>('T4');
  const [routeRep, setRouteRep] = useState('');
  const [outletName, setOutletName] = useState('');
  const [outletChannel, setOutletChannel] = useState<'GT' | 'MT' | 'HORECA'>('GT');
  const [outletAddress, setOutletAddress] = useState('');

  // Active check-in modal / inline form
  const [checkinTarget, setCheckinTarget] = useState<{ routeId: string; visitId: string; outletName: string } | null>(
    null
  );
  const [shelfQty, setShelfQty] = useState(10);
  const [visitNote, setVisitNote] = useState('');
  const [placeOrder, setPlaceOrder] = useState(true);
  const [orderSku, setOrderSku] = useState('NEXO-ARA-500');
  const [orderProductName, setOrderProductName] = useState('Cà phê Arabica Đặc sản 500g');
  const [orderQty, setOrderQty] = useState(20);
  const [orderUnitPrice, setOrderUnitPrice] = useState(185_000);

  // Create Franchise / Distributor contract form
  const [fPartnerName, setFPartnerName] = useState('');
  const [fType, setFType] = useState<ErpFranchiseContract['partnerType']>('franchise');
  const [fTaxCode, setFTaxCode] = useState('');
  const [fRegion, setFRegion] = useState('');
  const [fCreditLimit, setFCreditLimit] = useState(60_000_000);
  const [fRoyaltyPct, setFRoyaltyPct] = useState(5);
  const [fRebateTarget, setFRebateTarget] = useState(180_000_000);
  const [fRebatePct, setFRebatePct] = useState(2);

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

  // Live DMS KPI calculations
  const dmsKpis = useMemo(() => {
    const allVisits = routes.flatMap((r) => r.visits);
    const total = allVisits.length;
    const visited = allVisits.filter((v) => v.status === 'checked_in' || v.status === 'ordered').length;
    const ordered = allVisits.filter((v) => v.status === 'ordered');
    const totalOrderVal = ordered.reduce((s, v) => s + (v.orderTotalVnd || 0), 0);
    const strikeRate = visited > 0 ? Math.round((ordered.length / visited) * 100) : 0;
    const dropSize = ordered.length > 0 ? Math.round(totalOrderVal / ordered.length) : 0;
    const coveragePct = total > 0 ? Math.round((visited / total) * 100) : 0;
    return { total, visited, orderedCount: ordered.length, strikeRate, dropSize, coveragePct };
  }, [routes]);

  // Live AR 131 debt per franchise/distributor partner
  const partnerDebtMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const fc of contracts) {
      const needle = fc.partnerName.trim().toLowerCase().slice(0, 16);
      const outstanding = debts
        .filter(
          (d) =>
            d.type === 'receivable' &&
            d.status !== 'paid' &&
            d.partnerName.trim().toLowerCase().includes(needle)
        )
        .reduce((s, d) => s + Math.max(0, d.remainingAmountVnd), 0);
      map.set(fc.id, outstanding);
    }
    return map;
  }, [contracts, debts]);

  const lockedCount = contracts.filter((c) => c.creditLocked).length;

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim() || !outletName.trim()) return;
    const ok = await callApi(
      '/api/erp/dms/routes',
      'POST',
      {
        routeName,
        dayOfWeek: routeDay,
        salesRepName: routeRep || undefined,
        visits: [
          {
            outletName,
            channel: outletChannel,
            address: outletAddress || 'TP. Hồ Chí Minh',
          },
        ],
      },
      `Đã tạo tuyến bán hàng ${routeName} (${routeDay}).`
    );
    if (ok) {
      setRouteName('');
      setOutletName('');
      setOutletAddress('');
    }
  };

  const handleSubmitCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkinTarget) return;
    const ok = await callApi(
      `/api/erp/dms/routes/${checkinTarget.routeId}/visits/${checkinTarget.visitId}/checkin`,
      'POST',
      {
        shelfStockQty: shelfQty,
        note: visitNote,
        createOrder: placeOrder,
        sku: orderSku,
        productName: orderProductName,
        qty: orderQty,
        unitPriceVnd: orderUnitPrice,
      },
      placeOrder
        ? `Đã check-in & chốt đơn DMS cho ${checkinTarget.outletName} → đẩy thẳng Công nợ 131 & Phiếu xuất kho.`
        : `Đã check-in và ghi nhận tồn kệ tại ${checkinTarget.outletName}.`
    );
    if (ok) {
      setCheckinTarget(null);
      setVisitNote('');
    }
  };

  const handleCreateFranchise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fPartnerName.trim()) return;
    const ok = await callApi(
      '/api/erp/dms/franchises',
      'POST',
      {
        partnerName: fPartnerName,
        partnerType: fType,
        taxCode: fTaxCode || '0310000000',
        branchOrRegion: fRegion || 'TP. Hồ Chí Minh',
        creditLimitVnd: fCreditLimit,
        royaltyPct: fRoyaltyPct,
        rebateTargetVnd: fRebateTarget,
        rebatePct: fRebatePct,
      },
      `Đã tạo hợp đồng đại lý / nhượng quyền cho ${fPartnerName}.`
    );
    if (ok) {
      setFPartnerName('');
      setFTaxCode('');
      setFRegion('');
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Độ phủ tuyến DMS (Coverage)</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {dmsKpis.coveragePct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Đã viếng thăm {dmsKpis.visited}/{dmsKpis.total} điểm bán
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tỷ lệ chốt đơn (Strike Rate)</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {dmsKpis.strikeRate}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Drop Size TB: {fmtVnd(dmsKpis.dropSize)} / đơn
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Hợp đồng Nhượng quyền & NPP</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {contracts.length} đối tác
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tự động đối chiếu công nợ 131 theo trần tín dụng
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Đang khóa hạn mức công nợ</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              lockedCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
            }`}
          >
            {lockedCount} đối tác
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Chặn tự động xuất kho/lên đơn khi vượt trần nợ
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<DmsTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'dms_routes', label: 'Tuyến Bán hàng Thị trường (FMCG DMS)', shortLabel: 'Tuyến DMS', count: routes.length },
          { id: 'franchise_credit', label: 'Nhượng quyền, Hạn mức Nợ & Royalty/Rebate', shortLabel: 'Nhượng quyền', count: contracts.length },
        ]}
      />

      {/* TAB 1: DMS ROUTES */}
      {activeTab === 'dms_routes' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateRoute}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-slate-500">Tên tuyến bán hàng *</label>
              <input
                type="text"
                required
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="VD: Tuyến GT Bình Thạnh – Gò Vấp"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-1">
              <label className="mb-1 block text-[11px] text-slate-500">Thứ</label>
              <select
                value={routeDay}
                onChange={(e) => setRouteDay(e.target.value as ErpDmsRoute['dayOfWeek'])}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(['T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Sales phụ trách</label>
              <input
                type="text"
                value={routeRep}
                onChange={(e) => setRouteRep(e.target.value)}
                placeholder="Nguyễn Minh Anh"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-slate-500">Điểm bán đầu tiên *</label>
              <input
                type="text"
                required
                value={outletName}
                onChange={(e) => setOutletName(e.target.value)}
                placeholder="VD: Siêu thị Mini Thảo Điền"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-1">
              <label className="mb-1 block text-[11px] text-slate-500">Kênh</label>
              <select
                value={outletChannel}
                onChange={(e) => setOutletChannel(e.target.value as 'GT' | 'MT' | 'HORECA')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="GT">GT</option>
                <option value="MT">MT</option>
                <option value="HORECA">HORECA</option>
              </select>
            </div>
            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo tuyến DMS
              </button>
            </div>
          </form>

          {/* Inline Check-in & Field Order Panel */}
          {checkinTarget && (
            <form
              onSubmit={handleSubmitCheckin}
              className="space-y-3 rounded-xl border border-slate-300 bg-white p-4 shadow-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Check-in & Kiểm tồn điểm bán: {checkinTarget.outletName}
                </div>
                <button
                  type="button"
                  onClick={() => setCheckinTarget(null)}
                  className="text-[11px] text-slate-500 hover:underline cursor-pointer"
                >
                  Đóng
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                <div className="md:col-span-3">
                  <label className="mb-1 block text-[11px] text-slate-500">Tồn kệ thực tế tại điểm bán</label>
                  <input
                    type="number"
                    min={0}
                    value={shelfQty}
                    onChange={(e) => setShelfQty(Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="md:col-span-6">
                  <label className="mb-1 block text-[11px] text-slate-500">Ghi chú thị trường / trưng bày POSM</label>
                  <input
                    type="text"
                    value={visitNote}
                    onChange={(e) => setVisitNote(e.target.value)}
                    placeholder="Kệ sạch đẹp, sắp hết hàng nhóm Arabica 500g..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-end md:col-span-3">
                  <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={placeOrder}
                      onChange={(e) => setPlaceOrder(e.target.checked)}
                    />
                    Chốt đơn SO ngay
                  </label>
                </div>
              </div>

              {placeOrder && (
                <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-3 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="md:col-span-3">
                    <label className="mb-1 block text-[11px] text-slate-500">Mã SKU</label>
                    <input
                      type="text"
                      value={orderSku}
                      onChange={(e) => setOrderSku(e.target.value)}
                      className="h-8 w-full rounded border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="mb-1 block text-[11px] text-slate-500">Tên sản phẩm</label>
                    <input
                      type="text"
                      value={orderProductName}
                      onChange={(e) => setOrderProductName(e.target.value)}
                      className="h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500">Số lượng</label>
                    <input
                      type="number"
                      min={1}
                      value={orderQty}
                      onChange={(e) => setOrderQty(Number(e.target.value) || 1)}
                      className="h-8 w-full rounded border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="mb-1 block text-[11px] text-slate-500">Đơn giá bán sỉ</label>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={orderUnitPrice}
                      onChange={(e) => setOrderUnitPrice(Number(e.target.value) || 0)}
                      className="h-8 w-full rounded border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {placeOrder
                    ? `Check-in & Chốt đơn ${fmtVnd(orderQty * orderUnitPrice)}`
                    : 'Lưu Check-in điểm bán'}
                </button>
              </div>
            </form>
          )}

          {/* Routes list */}
          <div className="space-y-4">
            {routes.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.dayOfWeek} · {r.routeName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Mã tuyến: {r.code} · Sales: {r.salesRepName} · Ngày {r.date}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateModule('sales_fmcg')}
                    className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Xem Đơn SO đã chốt
                  </button>
                </div>

                <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/70">
                  {r.visits.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono text-slate-500">{v.outletCode}</span>
                          <span>{v.outletName}</span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-normal text-slate-500">Kênh {v.channel}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {v.address} · SĐT: {v.phone}
                          {v.shelfStockQty !== undefined ? ` · Tồn kệ: ${v.shelfStockQty}` : ''}
                          {v.orderCode ? ` · Đã chốt ${v.orderCode} (${fmtVnd(v.orderTotalVnd || 0)})` : ''}
                        </div>
                        {v.note && <div className="mt-0.5 text-[11px] text-slate-500 italic">{v.note}</div>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-medium ${
                            v.status === 'ordered'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : v.status === 'checked_in'
                                ? 'text-sky-600 dark:text-sky-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {v.status === 'ordered'
                            ? 'Đã chốt đơn SO'
                            : v.status === 'checked_in'
                              ? 'Đã check-in'
                              : 'Chưa ghé thăm'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckinTarget({
                              routeId: r.id,
                              visitId: v.id,
                              outletName: v.outletName,
                            })
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
                        >
                          {v.status === 'ordered' ? <ShoppingBag className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                          {v.status === 'ordered' ? 'Lên thêm đơn' : 'Check-in / Lên đơn'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: FRANCHISE & CREDIT LIMIT LOCK */}
      {activeTab === 'franchise_credit' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateFranchise}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-slate-500">Tên đối tác Nhượng quyền / NPP *</label>
              <input
                type="text"
                required
                value={fPartnerName}
                onChange={(e) => setFPartnerName(e.target.value)}
                placeholder="VD: NEXO Coffee Nhượng quyền Đà Nẵng"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Loại hợp đồng</label>
              <select
                value={fType}
                onChange={(e) => setFType(e.target.value as ErpFranchiseContract['partnerType'])}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="franchise">Nhượng quyền (Franchise)</option>
                <option value="distributor_gt">Nhà Phân Phối GT</option>
                <option value="key_account_mt">Chuỗi Siêu thị MT</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Trần công nợ (VNĐ)</label>
              <input
                type="number"
                min={0}
                step={5_000_000}
                value={fCreditLimit}
                onChange={(e) => setFCreditLimit(Number(e.target.value) || 0)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-1">
              <label className="mb-1 block text-[11px] text-slate-500">Royalty %</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={fRoyaltyPct}
                onChange={(e) => setFRoyaltyPct(Number(e.target.value) || 0)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Mốc Rebate (VNĐ) / %</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  min={0}
                  step={10_000_000}
                  value={fRebateTarget}
                  onChange={(e) => setFRebateTarget(Number(e.target.value) || 0)}
                  className="h-9 w-2/3 rounded-lg border border-slate-200 bg-white px-1.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={fRebatePct}
                  onChange={(e) => setFRebatePct(Number(e.target.value) || 0)}
                  className="h-9 w-1/3 rounded-lg border border-slate-200 bg-white px-1.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <Building2 className="h-3.5 w-3.5" />
                Thêm đối tác
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {contracts.map((fc) => {
              const debtNow = partnerDebtMap.get(fc.id) || 0;
              const usagePct =
                fc.creditLimitVnd > 0 ? Math.min(100, Math.round((debtNow / fc.creditLimitVnd) * 100)) : 0;
              const estRoyalty = Math.round((fc.monthlyReportedRevenueVnd * fc.royaltyPct) / 100);
              const eligibleRebate = fc.monthlyReportedRevenueVnd >= fc.rebateTargetVnd && fc.rebatePct > 0;
              const estRebate = eligibleRebate
                ? Math.round((fc.monthlyReportedRevenueVnd * fc.rebatePct) / 100)
                : 0;

              return (
                <div
                  key={fc.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {fc.code} · {fc.partnerName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {fc.partnerType === 'franchise'
                          ? 'Nhượng quyền'
                          : fc.partnerType === 'distributor_gt'
                            ? 'Nhà Phân Phối GT'
                            : 'Key Account MT'}{' '}
                        · {fc.branchOrRegion} · MST {fc.taxCode}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        fc.creditLocked
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {fc.creditLocked ? 'Đang KHÓA tín dụng' : 'Đang hoạt động'}
                    </span>
                  </div>

                  {/* Credit limit progress bar */}
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Công nợ 131 hiện tại / Trần tín dụng</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {fmtVnd(debtNow)} / {fmtVnd(fc.creditLimitVnd)} ({usagePct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full transition-all ${
                          usagePct >= 90 || fc.creditLocked
                            ? 'bg-rose-500'
                            : usagePct >= 70
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div>
                      <div className="text-[11px] text-slate-500">Doanh thu kỳ báo cáo</div>
                      <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {fmtVnd(fc.monthlyReportedRevenueVnd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Phí Royalty ({fc.royaltyPct}%)</div>
                      <div className="font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                        {fmtVnd(estRoyalty)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Thưởng Rebate ({fc.rebatePct}%)</div>
                      <div className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {eligibleRebate ? fmtVnd(estRebate) : 'Chưa đạt mốc'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500">
                      {fc.lastSettledPeriod ? `Đã chốt kỳ: ${fc.lastSettledPeriod}` : 'Chưa chốt Royalty/Rebate kỳ này'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/erp/dms/franchises/${fc.id}/credit-lock`,
                            'PATCH',
                            { creditLocked: !fc.creditLocked },
                            fc.creditLocked
                              ? `Đã mở khóa hạn mức công nợ cho ${fc.partnerName}.`
                              : `Đã KHÓA hạn mức công nợ — chặn lên đơn mới với ${fc.partnerName}.`
                          )
                        }
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          fc.creditLocked
                            ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400'
                            : 'border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400'
                        }`}
                      >
                        {fc.creditLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {fc.creditLocked ? 'Mở khóa nợ' : 'Khóa hạn mức nợ'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || (estRoyalty <= 0 && estRebate <= 0)}
                        onClick={() =>
                          callApi(
                            `/api/erp/dms/franchises/${fc.id}/settle`,
                            'POST',
                            {},
                            `Đã hạch toán chốt Royalty/Rebate cho ${fc.partnerName} vào Sổ cái & Công nợ 131/331.`
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-45 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        Chốt Royalty / Rebate
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
