import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  Car,
  ChefHat,
  Clock,
  CreditCard,
  Minus,
  Plus,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type {
  ErpFleetLog,
  ErpRentalBooking,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface ErpIndustryModulesPanelProps {
  activeSubModule: Extract<
    ErpSubModuleId,
    'pos_restaurant' | 'rental' | 'fleet' | 'timesheet_budget'
  >;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;

const daysUntil = (dateStr: string): number => {
  const target = new Date(dateStr).getTime();
  if (!Number.isFinite(target)) return 999;
  return Math.ceil((target - Date.now()) / 86400_000);
};

export const ErpIndustryModulesPanel: React.FC<ErpIndustryModulesPanelProps> = ({
  activeSubModule,
  state,
  onStateChange,
  isManager,
}) => {
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // --- B5: POS Restaurant ---
  const [selectedTableId, setSelectedTableId] = useState<string>(
    state.restaurantTables[0]?.id || ''
  );
  const [transferTargetId, setTransferTargetId] = useState<string>('');
  const [payMethod, setPayMethod] = useState<'cash' | 'bank'>('bank');
  const [showAddTable, setShowAddTable] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newTableZone, setNewTableZone] = useState('Tầng 1');
  const [newTableSeats, setNewTableSeats] = useState(4);

  // --- B6: Rental ---
  const [rentAssetName, setRentAssetName] = useState('');
  const [rentAssetCode, setRentAssetCode] = useState('TS-ESP-02');
  const [rentCust, setRentCust] = useState('');
  const [rentPhone, setRentPhone] = useState('');
  const [rentStart, setRentStart] = useState(new Date().toISOString().slice(0, 10));
  const [rentEnd, setRentEnd] = useState(
    new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10)
  );
  const [rentRate, setRentRate] = useState(300000);
  const [rentDeposit, setRentDeposit] = useState(2_000_000);
  const [rentNote, setRentNote] = useState('');

  // --- B7: Fleet ---
  const [vehPlate, setVehPlate] = useState('');
  const [vehModel, setVehModel] = useState('');
  const [vehDriver, setVehDriver] = useState('');
  const [vehOdo, setVehOdo] = useState(10000);
  const [vehInspect, setVehInspect] = useState(
    new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10)
  );
  const [vehInsure, setVehInsure] = useState(
    new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10)
  );
  const [logVehicleId, setLogVehicleId] = useState(state.fleetVehicles[0]?.id || '');
  const [logType, setLogType] = useState<ErpFleetLog['type']>('fuel');
  const [logAmount, setLogAmount] = useState(800000);
  const [logOdo, setLogOdo] = useState(0);
  const [logNote, setLogNote] = useState('');

  // --- B8: Timesheet & Budgets ---
  const [tsProject, setTsProject] = useState('');
  const [tsTask, setTsTask] = useState('');
  const [tsHours, setTsHours] = useState(4);
  const [tsCost, setTsCost] = useState(150000);
  const [tsBillableRate, setTsBillableRate] = useState(400000);
  const [tsBillable, setTsBillable] = useState(true);

  const [bdgDept, setBdgDept] = useState('Kinh doanh');
  const [bdgCategory, setBdgCategory] = useState('');
  const [bdgPlanned, setBdgPlanned] = useState(20_000_000);
  const [bdgActual, setBdgActual] = useState(0);

  const runMutation = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: successMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP. Vui lòng kiểm tra mạng và thử lại.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const renderNotice = () =>
    notice ? (
      <div
        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
          notice.type === 'ok'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
        }`}
      >
        <span>{notice.text}</span>
        <button
          type="button"
          onClick={() => setNotice(null)}
          className="ml-3 text-[11px] underline opacity-75 hover:opacity-100"
        >
          Đóng
        </button>
      </div>
    ) : null;

  // =========================================================================
  // B5: POS Restaurant / F&B
  // =========================================================================
  if (activeSubModule === 'pos_restaurant') {
    const activeTable =
      state.restaurantTables.find((t) => t.id === selectedTableId) || state.restaurantTables[0];
    const tableTotal = activeTable
      ? activeTable.items.reduce((s, i) => s + i.qty * i.unitPriceVnd, 0)
      : 0;
    const unsentCount = activeTable
      ? activeTable.items.filter((i) => !i.kitchenSent).length
      : 0;

    return (
      <div className="space-y-5">
        {renderNotice()}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Floor & Table map */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sơ đồ Bàn & Khu vực Phục vụ
              </h3>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xs text-slate-500">
                  Đang dùng: {state.restaurantTables.filter((t) => t.status !== 'available').length}/
                  {state.restaurantTables.length}
                </span>
                {isManager && (
                  <button
                    type="button"
                    onClick={() => setShowAddTable((v) => !v)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Plus className="h-3 w-3" />
                    Thêm bàn
                  </button>
                )}
              </div>
            </div>

            {showAddTable && isManager && (
              <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Tạo bàn mới trên sơ đồ phục vụ
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={newTableName}
                    onChange={(e) => setNewTableName(e.target.value)}
                    placeholder="Tên bàn (VD: Bàn VIP 02)"
                    className="h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={newTableZone}
                    onChange={(e) => setNewTableZone(e.target.value)}
                    placeholder="Khu vực (VD: Tầng 2)"
                    className="h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newTableSeats}
                    onChange={(e) => setNewTableSeats(Number(e.target.value) || 4)}
                    placeholder="Số chỗ"
                    className="h-8 rounded border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddTable(false)}
                    className="h-7 rounded px-2.5 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={busy || !newTableName.trim()}
                    onClick={async () => {
                      const ok = await runMutation(
                        '/api/erp/restaurant/tables',
                        'POST',
                        {
                          name: newTableName.trim(),
                          zone: newTableZone.trim() || 'Tầng 1',
                          seats: newTableSeats,
                        },
                        `Đã thêm ${newTableName.trim()} vào sơ đồ bàn phục vụ.`
                      );
                      if (ok) {
                        setNewTableName('');
                        setShowAddTable(false);
                      }
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded bg-slate-900 px-3 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    Lưu bàn mới
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {state.restaurantTables.map((tb) => {
                const selected = activeTable?.id === tb.id;
                const sum = tb.items.reduce((s, i) => s + i.qty * i.unitPriceVnd, 0);
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setSelectedTableId(tb.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold">{tb.code}</span>
                      <span
                        className={`text-[11px] font-medium ${
                          selected
                            ? 'opacity-90'
                            : tb.status === 'billing'
                              ? 'text-amber-700 dark:text-amber-400'
                              : tb.status === 'occupied'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400'
                        }`}
                      >
                        {tb.status === 'billing'
                          ? 'Chờ thanh toán'
                          : tb.status === 'occupied'
                            ? 'Đang phục vụ'
                            : 'Bàn trống'}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-medium">{tb.name}</div>
                    <div
                      className={`mt-1 flex items-center justify-between text-[11px] ${
                        selected ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500'
                      }`}
                    >
                      <span>
                        {tb.zone} · {tb.seats} chỗ
                      </span>
                      <span className="font-mono-num font-semibold tabular-nums">
                        {sum > 0 ? fmtVnd(sum) : '—'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Menu (Merged: Restaurant Menu + Master Setup POS F&B Products) */}
            {(() => {
              const syncedFnbFromCatalog = (state.productCatalog || [])
                .filter(
                  (p) =>
                    p.active &&
                    Array.isArray(p.salesChannels) &&
                    p.salesChannels.includes('pos_fnb')
                )
                .map((p) => ({
                  id: `fnb_cat_${p.id}`,
                  name: p.name,
                  category: p.posFnbCategory || p.catalogGroup || p.category || 'Đồ uống F&B',
                  priceVnd:
                    p.posFnbPriceVnd && p.posFnbPriceVnd > 0
                      ? p.posFnbPriceVnd
                      : p.baseListPriceVnd,
                  isLinked3:
                    p.salesChannels?.includes('erp_fmcg') &&
                    p.salesChannels?.includes('pos_fnb') &&
                    p.salesChannels?.includes('pos_retail'),
                  station: p.posFnbStation || 'bar',
                }));
              const mergedMenu = [
                ...syncedFnbFromCatalog,
                ...(state.restaurantMenu || []).map((m) => ({
                  id: m.id,
                  name: m.name,
                  category: m.category,
                  priceVnd: m.priceVnd,
                  isLinked3: false,
                  station: 'bar' as const,
                })),
              ];
              return (
                <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <span className="flex items-center gap-2">
                      <UtensilsCrossed className="h-3.5 w-3.5 text-slate-500" />
                      Thực đơn gọi món POS F&B ({mergedMenu.length} món · {activeTable?.code || 'Chưa chọn bàn'})
                    </span>
                    <span className="text-[11px] font-normal text-emerald-700 dark:text-emerald-400">
                      Đồng bộ từ Master Setup ({syncedFnbFromCatalog.length} SP)
                    </span>
                  </div>
                  {mergedMenu.length === 0 ? (
                    <div className="mt-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                      Chưa có món nào bật kênh <strong>POS F&B</strong>. Vào{' '}
                      <strong>Master Setup → Sản phẩm & SKU</strong> để bật POS F&B hoặc{' '}
                      <strong>Liên kết bán 3 nơi</strong>.
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-72 overflow-y-auto pr-0.5">
                      {mergedMenu.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={busy || !activeTable}
                          onClick={() =>
                            activeTable &&
                            runMutation(
                              `/api/erp/restaurant/tables/${activeTable.id}`,
                              'PATCH',
                              { action: 'add_item', name: item.name, priceVnd: item.priceVnd },
                              `Đã thêm "${item.name}" vào ${activeTable.name}.`
                            )
                          }
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-1">
                              <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                                {item.name}
                              </span>
                              {item.isLinked3 && (
                                <span className="shrink-0 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                  · 3 Kênh
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">{item.category}</div>
                          </div>
                          <span className="shrink-0 font-mono-num font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                            {fmtVnd(item.priceVnd)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Active Table Bill & Actions */}
          <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            {activeTable ? (
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {activeTable.name} ({activeTable.code})
                      </h3>
                      <p className="text-xs text-slate-500">
                        {activeTable.zone} · {activeTable.guestCount || 0} khách đang ngồi
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">Tạm tính bàn</div>
                      <div className="font-mono-num text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {fmtVnd(tableTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Order lines */}
                  <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
                    {activeTable.items.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        Bàn đang trống. Bấm chọn món từ thực đơn bên trái để mở bàn.
                      </div>
                    ) : (
                      activeTable.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              <span className="font-mono-num tabular-nums">{fmtVnd(item.unitPriceVnd)}</span>
                              {' · '}
                              <span
                                className={
                                  item.kitchenSent
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }
                              >
                                {item.kitchenSent ? 'Đã báo bếp' : 'Chưa gửi bếp'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runMutation(
                                  `/api/erp/restaurant/tables/${activeTable.id}`,
                                  'PATCH',
                                  { action: 'update_qty', itemId: item.id, delta: -1 },
                                  'Đã giảm số lượng món.'
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                              aria-label="Giảm số lượng"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-mono-num font-semibold tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runMutation(
                                  `/api/erp/restaurant/tables/${activeTable.id}`,
                                  'PATCH',
                                  { action: 'update_qty', itemId: item.id, delta: 1 },
                                  'Đã tăng số lượng món.'
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                              aria-label="Tăng số lượng"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <span className="w-24 text-right font-mono-num font-semibold tabular-nums">
                              {fmtVnd(item.qty * item.unitPriceVnd)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Controls: Kitchen, Transfer/Merge, Checkout */}
                <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || activeTable.items.length === 0}
                      onClick={() =>
                        runMutation(
                          `/api/erp/restaurant/tables/${activeTable.id}`,
                          'PATCH',
                          { action: 'send_kitchen' },
                          `Đã in phiếu báo bếp cho ${activeTable.name}.`
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <ChefHat className="h-3.5 w-3.5" />
                      Gửi phiếu bếp {unsentCount > 0 ? `(${unsentCount} món mới)` : ''}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={transferTargetId}
                        onChange={(e) => setTransferTargetId(e.target.value)}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="">Chọn bàn chuyển / gộp...</option>
                        {state.restaurantTables
                          .filter((t) => t.id !== activeTable.id)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.code} — {t.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy || !transferTargetId || activeTable.items.length === 0}
                        onClick={async () => {
                          const ok = await runMutation(
                            `/api/erp/restaurant/tables/${activeTable.id}`,
                            'PATCH',
                            { action: 'transfer', targetTableId: transferTargetId },
                            'Đã chuyển / gộp bàn thành công.'
                          );
                          if (ok) {
                            setSelectedTableId(transferTargetId);
                            setTransferTargetId('');
                          }
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-950"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        Chuyển / Gộp
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">Hình thức thu:</span>
                      <button
                        type="button"
                        onClick={() => setPayMethod('bank')}
                        className={`rounded px-2.5 py-1 text-xs font-medium ${
                          payMethod === 'bank'
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        Chuyển khoản / VietQR (TK 112)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayMethod('cash')}
                        className={`rounded px-2.5 py-1 text-xs font-medium ${
                          payMethod === 'cash'
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        Tiền mặt (TK 111)
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={busy || tableTotal <= 0}
                      onClick={() =>
                        runMutation(
                          `/api/erp/restaurant/tables/${activeTable.id}`,
                          'PATCH',
                          { action: 'checkout', paymentMethod: payMethod },
                          `Đã thanh toán ${fmtVnd(tableTotal)} cho ${activeTable.name}, tự động trừ kho nguyên liệu theo định mức FEFO và ghi sổ Doanh thu (TK 511) + Giá vốn (TK 632/156).`
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-45"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Thanh toán & Ghi sổ ({fmtVnd(tableTotal)})
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // B6: Rental Management
  // =========================================================================
  if (activeSubModule === 'rental') {
    const statusLabel: Record<ErpRentalBooking['status'], string> = {
      reserved: 'Đã đặt lịch',
      checked_out: 'Đang giao khách thuê',
      returned: 'Đã thu hồi & tất toán',
      cancelled: 'Đã hủy',
    };

    return (
      <div className="space-y-5">
        {renderNotice()}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-semibold">Tạo Hợp đồng Cho thuê (Chống trùng lịch)</h3>
            </div>
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={rentAssetName}
                onChange={(e) => setRentAssetName(e.target.value)}
                placeholder="Tên máy móc / tài sản cho thuê"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={rentAssetCode}
                  onChange={(e) => setRentAssetCode(e.target.value)}
                  placeholder="Mã tài sản (VD: TS-ESP-02)"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={rentCust}
                  onChange={(e) => setRentCust(e.target.value)}
                  placeholder="Khách hàng thuê"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                value={rentPhone}
                onChange={(e) => setRentPhone(e.target.value)}
                placeholder="Số điện thoại liên hệ"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500">Ngày nhận</label>
                  <input
                    type="date"
                    value={rentStart}
                    onChange={(e) => setRentStart(e.target.value)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Ngày trả</label>
                  <input
                    type="date"
                    value={rentEnd}
                    onChange={(e) => setRentEnd(e.target.value)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500">Giá thuê/ngày (đ)</label>
                  <input
                    type="number"
                    value={rentRate}
                    onChange={(e) => setRentRate(Number(e.target.value) || 0)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Tiền đặt cọc (đ)</label>
                  <input
                    type="number"
                    value={rentDeposit}
                    onChange={(e) => setRentDeposit(Number(e.target.value) || 0)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <input
                type="text"
                value={rentNote}
                onChange={(e) => setRentNote(e.target.value)}
                placeholder="Ghi chú bàn giao, tình trạng thiết bị..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const ok = await runMutation(
                    '/api/erp/rentals',
                    'POST',
                    {
                      assetName: rentAssetName,
                      assetCode: rentAssetCode,
                      customerName: rentCust,
                      customerPhone: rentPhone,
                      startDate: rentStart,
                      endDate: rentEnd,
                      ratePerDayVnd: rentRate,
                      depositVnd: rentDeposit,
                      conditionNote: rentNote,
                    },
                    'Đã tạo hợp đồng cho thuê mới (đã kiểm tra không trùng lịch).'
                  );
                  if (ok) {
                    setRentAssetName('');
                    setRentCust('');
                    setRentNote('');
                  }
                }}
                className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                Đặt lịch Cho thuê
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Mã / Tài sản / Khách</th>
                  <th className="px-3.5 py-2.5 font-semibold">Thời gian</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Tiền thuê / Cọc</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {state.rentals.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3.5 py-3">
                      <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                        {r.code} · {r.assetCode}
                      </div>
                      <div className="text-slate-700 dark:text-slate-300">{r.assetName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.customerName} · {r.customerPhone}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 font-mono-num text-[11px] text-slate-600 dark:text-slate-400">
                      {r.startDate} → {r.endDate}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono-num tabular-nums">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {fmtVnd(r.totalRentalVnd)}
                      </div>
                      <div className="text-[11px] text-slate-500">Cọc: {fmtVnd(r.depositVnd)}</div>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <div className="font-medium text-slate-700 dark:text-slate-300">
                        {statusLabel[r.status]}
                      </div>
                      <div className="mt-1 flex justify-end gap-1">
                        {r.status === 'reserved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runMutation(
                                `/api/erp/rentals/${r.id}`,
                                'PATCH',
                                { status: 'checked_out' },
                                `Đã bàn giao thiết bị cho hợp đồng ${r.code}.`
                              )
                            }
                            className="rounded border border-slate-300 px-2 py-0.5 text-[11px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Bàn giao
                          </button>
                        )}
                        {r.status === 'checked_out' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runMutation(
                                `/api/erp/rentals/${r.id}`,
                                'PATCH',
                                { status: 'returned' },
                                `Đã thu hồi thiết bị và hoàn tất hợp đồng ${r.code}.`
                              )
                            }
                            className="rounded bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white"
                          >
                            Thu hồi trả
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
      </div>
    );
  }

  // =========================================================================
  // B7: Fleet Management
  // =========================================================================
  if (activeSubModule === 'fleet') {
    const totalFuel = state.fleetVehicles.reduce((s, v) => s + v.fuelCostMonthVnd, 0);
    const totalMaint = state.fleetVehicles.reduce((s, v) => s + v.maintenanceCostMonthVnd, 0);

    return (
      <div className="space-y-5">
        {renderNotice()}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Tổng số phương tiện</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums">
              {state.fleetVehicles.length} xe
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Chi phí nhiên liệu tháng</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums">
              {fmtVnd(totalFuel)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Chi phí bảo dưỡng & đăng kiểm</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums">
              {fmtVnd(totalMaint)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 text-slate-500" />
                <h3 className="text-sm font-semibold">Ghi nhật ký Xăng dầu / Bảo dưỡng</h3>
              </div>
              <div className="mt-3 space-y-2.5">
                <select
                  value={logVehicleId || state.fleetVehicles[0]?.id || ''}
                  onChange={(e) => setLogVehicleId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {state.fleetVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plateNumber} — {v.model}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={logType}
                    onChange={(e) => setLogType(e.target.value as ErpFleetLog['type'])}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="fuel">Nhiên liệu (Xăng/Dầu)</option>
                    <option value="maintenance">Bảo dưỡng / Sửa chữa</option>
                    <option value="toll_parking">Cầu đường / Gửi xe</option>
                    <option value="inspection">Đăng kiểm / Bảo hiểm</option>
                  </select>
                  <input
                    type="number"
                    value={logAmount}
                    onChange={(e) => setLogAmount(Number(e.target.value) || 0)}
                    placeholder="Số tiền (đ)"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <input
                  type="number"
                  value={logOdo}
                  onChange={(e) => setLogOdo(Number(e.target.value) || 0)}
                  placeholder="Số công-tơ-mét hiện tại (km)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="Ghi chú tuyến giao hàng hoặc hạng mục bảo dưỡng"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/fleet/logs',
                      'POST',
                      {
                        vehicleId: logVehicleId || state.fleetVehicles[0]?.id,
                        type: logType,
                        amountVnd: logAmount,
                        odometerKm: logOdo,
                        note: logNote,
                      },
                      'Đã ghi nhận chi phí vận hành đội xe.'
                    );
                    if (ok) setLogNote('');
                  }}
                  className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Lưu Chi phí Xe
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Đăng ký Xe mới vào Đội xe</h3>
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={vehPlate}
                    onChange={(e) => setVehPlate(e.target.value)}
                    placeholder="Biển số (VD: 51D-772.10)"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={vehDriver}
                    onChange={(e) => setVehDriver(e.target.value)}
                    placeholder="Tài xế phụ trách"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <input
                  type="text"
                  value={vehModel}
                  onChange={(e) => setVehModel(e.target.value)}
                  placeholder="Dòng xe / tải trọng"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-500">Hạn đăng kiểm</label>
                    <input
                      type="date"
                      value={vehInspect}
                      onChange={(e) => setVehInspect(e.target.value)}
                      className="mt-0.5 h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Hạn bảo hiểm</label>
                    <input
                      type="date"
                      value={vehInsure}
                      onChange={(e) => setVehInsure(e.target.value)}
                      className="mt-0.5 h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/fleet/vehicles',
                      'POST',
                      {
                        plateNumber: vehPlate,
                        model: vehModel,
                        driverName: vehDriver,
                        odometerKm: vehOdo,
                        inspectionDueDate: vehInspect,
                        insuranceDueDate: vehInsure,
                      },
                      'Đã thêm xe vào danh sách Đội xe.'
                    );
                    if (ok) {
                      setVehPlate('');
                      setVehModel('');
                      setVehDriver('');
                      setVehOdo(0);
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Thêm Xe
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Biển số & Dòng xe</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">Odo (km)</th>
                    <th className="px-3.5 py-2.5 font-semibold">Hạn Đăng kiểm & Bảo hiểm</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">Nhiên liệu / Bảo dưỡng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {state.fleetVehicles.map((v) => {
                    const inspDays = daysUntil(v.inspectionDueDate);
                    const insDays = daysUntil(v.insuranceDueDate);
                    return (
                      <tr key={v.id}>
                        <td className="px-3.5 py-3">
                          <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                            {v.plateNumber}
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">{v.model}</div>
                          <div className="text-[11px] text-slate-500">Tài xế: {v.driverName}</div>
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono-num tabular-nums">
                          {v.odometerKm.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3.5 py-3 text-[11px]">
                          <div className={inspDays <= 30 ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-slate-600 dark:text-slate-400'}>
                            Đăng kiểm: {v.inspectionDueDate} {inspDays <= 30 ? `(còn ${inspDays} ngày)` : ''}
                          </div>
                          <div className={insDays <= 30 ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'}>
                            Bảo hiểm: {v.insuranceDueDate} {insDays <= 30 ? `(còn ${insDays} ngày)` : ''}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono-num tabular-nums">
                          <div>{fmtVnd(v.fuelCostMonthVnd)}</div>
                          <div className="text-[11px] text-slate-500">{fmtVnd(v.maintenanceCostMonthVnd)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Nhật ký chi phí gần đây
              </h4>
              <div className="mt-2 divide-y divide-slate-200 text-xs dark:divide-slate-800">
                {state.fleetLogs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between py-2">
                    <div>
                      <span className="font-mono-num font-semibold">{l.plateNumber}</span>
                      <span className="ml-2 text-slate-500">
                        {l.date} · {l.odometerKm.toLocaleString('vi-VN')} km · {l.note}
                      </span>
                    </div>
                    <span className="font-mono-num font-semibold tabular-nums">{fmtVnd(l.amountVnd)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // B8: Timesheets & Department Budgets (Budget vs Actual)
  // =========================================================================
  const totalHours = state.timesheets.reduce((s, t) => s + t.hours, 0);
  const totalTsCost = state.timesheets.reduce((s, t) => s + t.hours * t.hourlyCostVnd, 0);
  const totalBillable = state.timesheets.reduce(
    (s, t) => s + (t.billable ? t.hours * t.billableRateVnd : 0),
    0
  );

  return (
    <div className="space-y-6">
      {renderNotice()}

      {/* Department Budgets vs Actual */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Kiểm soát Ngân sách Phòng ban (Kế hoạch vs Thực chi)
            </h3>
          </div>
          <span className="text-xs text-slate-500">Cảnh báo tự động khi vượt ngưỡng 80% và 100%</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {state.budgets.map((b) => {
            const pct = b.plannedVnd > 0 ? Math.round((b.actualVnd / b.plannedVnd) * 100) : 0;
            const barWidth = Math.min(100, pct);
            const over = pct >= 100;
            const warn = pct >= 80 && pct < 100;
            return (
              <div
                key={b.id}
                className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {b.department}
                  </div>
                  <span
                    className={`font-mono-num text-xs font-bold tabular-nums ${
                      over
                        ? 'text-rose-600 dark:text-rose-400'
                        : warn
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {pct}%
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {b.category} · {b.period}
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      over ? 'bg-rose-600' : warn ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between font-mono-num text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                  <span>Thực chi: {fmtVnd(b.actualVnd)}</span>
                  <span>KH: {fmtVnd(b.plannedVnd)}</span>
                </div>
                {(over || warn) && (
                  <div
                    className={`mt-1.5 flex items-center gap-1 text-[11px] font-medium ${
                      over ? 'text-rose-600 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {over ? 'Đã vượt ngân sách kế hoạch!' : 'Sắp chạm trần ngân sách (≥ 80%)'}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isManager && (
          <div className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <input
              type="text"
              value={bdgDept}
              onChange={(e) => setBdgDept(e.target.value)}
              placeholder="Phòng ban"
              className="h-9 w-40 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={bdgCategory}
              onChange={(e) => setBdgCategory(e.target.value)}
              placeholder="Hạng mục ngân sách"
              className="h-9 flex-1 min-w-[160px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              value={bdgPlanned}
              onChange={(e) => setBdgPlanned(Number(e.target.value) || 0)}
              placeholder="Ngân sách KH (đ)"
              className="h-9 w-36 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              value={bdgActual}
              onChange={(e) => setBdgActual(Number(e.target.value) || 0)}
              placeholder="Thực chi (đ)"
              className="h-9 w-36 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await runMutation(
                  '/api/erp/budgets',
                  'POST',
                  { department: bdgDept, category: bdgCategory, plannedVnd: bdgPlanned, actualVnd: bdgActual },
                  'Đã thêm hạn mức ngân sách phòng ban.'
                );
                if (ok) setBdgCategory('');
              }}
              className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
            >
              Thêm Ngân sách
            </button>
          </div>
        )}
      </div>

      {/* Project Timesheets */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold">Ghi giờ công Dự án (Timesheet)</h3>
          </div>
          <div className="mt-3 space-y-2.5">
            <input
              type="text"
              value={tsProject}
              onChange={(e) => setTsProject(e.target.value)}
              placeholder="Tên dự án / hợp đồng dịch vụ"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={tsTask}
              onChange={(e) => setTsTask(e.target.value)}
              placeholder="Hạng mục công việc thực hiện"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-slate-500">Số giờ</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.25}
                  value={tsHours}
                  onChange={(e) => setTsHours(Number(e.target.value) || 1)}
                  className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Chi phí/giờ</label>
                <input
                  type="number"
                  value={tsCost}
                  onChange={(e) => setTsCost(Number(e.target.value) || 0)}
                  className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Giá tính KH</label>
                <input
                  type="number"
                  value={tsBillableRate}
                  onChange={(e) => setTsBillableRate(Number(e.target.value) || 0)}
                  className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={tsBillable}
                onChange={(e) => setTsBillable(e.target.checked)}
                className="rounded border-slate-300"
              />
              Tính doanh thu khách hàng (Billable)
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await runMutation(
                  '/api/erp/timesheets',
                  'POST',
                  {
                    projectName: tsProject,
                    taskTitle: tsTask,
                    hours: tsHours,
                    hourlyCostVnd: tsCost,
                    billableRateVnd: tsBillable ? tsBillableRate : 0,
                    billable: tsBillable,
                  },
                  'Đã ghi nhận bảng chấm công dự án.'
                );
                if (ok) {
                  setTsTask('');
                }
              }}
              className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
            >
              Lưu Giờ công
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Tổng giờ ghi nhận</div>
              <div className="mt-0.5 font-mono-num text-base font-semibold tabular-nums">
                {totalHours} giờ
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Tổng chi phí giờ công</div>
              <div className="mt-0.5 font-mono-num text-base font-semibold tabular-nums">
                {fmtVnd(totalTsCost)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Doanh thu Billable</div>
              <div className="mt-0.5 font-mono-num text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {fmtVnd(totalBillable)}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Dự án / Công việc</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Giờ</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Chi phí</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Billable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {state.timesheets.map((ts) => (
                  <tr key={ts.id}>
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{ts.projectName}</div>
                      <div className="text-slate-600 dark:text-slate-400">{ts.taskTitle}</div>
                      <div className="text-[11px] text-slate-500">
                        {ts.employeeName} · {ts.date}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono-num tabular-nums">{ts.hours}h</td>
                    <td className="px-3.5 py-2.5 text-right font-mono-num tabular-nums">
                      {fmtVnd(ts.hours * ts.hourlyCostVnd)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400">
                      {ts.billable ? fmtVnd(ts.hours * ts.billableRateVnd) : 'Nội bộ'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
