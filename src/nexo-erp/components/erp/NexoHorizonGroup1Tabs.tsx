import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Fuel,
  Leaf,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  QrCode,
  Send,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { NexoHorizonState } from '../../types/nexoHorizon';

export type HorizonApiCaller = (
  url: string,
  body?: Record<string, unknown>,
  method?: 'POST' | 'PATCH' | 'DELETE',
  successMessage?: string
) => Promise<boolean>;

interface HorizonTabProps {
  state: NexoHorizonState;
  busyKey: string | null;
  onApiCall: HorizonApiCaller;
}

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

/* ============================================================================
 * TAB H1: SMART FRANCHISE REVENUE-SPLIT & AUTOMATED DAILY VIETQR ROYALTY
 * ============================================================================ */
export const HorizonFranchiseSplitTab: React.FC<HorizonTabProps> = ({ state, busyKey, onApiCall }) => {
  const [franchiseeName, setFranchiseeName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [city, setCity] = useState('TP.HCM');
  const [royaltyPct, setRoyaltyPct] = useState('5.5');
  const [marketingPct, setMarketingPct] = useState('2.0');
  const [dailyRev, setDailyRev] = useState('62000000');

  const totalDailyPos = state.franchiseContracts.reduce((s, c) => s + c.todayPosRevenueVnd, 0);
  const totalFeeDue = state.franchiseContracts.reduce((s, c) => s + c.calculatedFeeDueVnd, 0);
  const settledCount = state.franchiseContracts.filter((c) => c.status === 'settled').length;

  const busySettleAll = busyKey === '/api/nexo-horizon/franchise/settle-day';
  const busyAdd = busyKey === '/api/nexo-horizon/franchise/contracts';

  return (
    <div className="space-y-5">
      {/* Summary & Batch Action Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <Coins className="w-3.5 h-3.5" />
                <span>SMART FRANCHISE REVENUE-SPLIT ENGINE</span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                Chia Doanh thu Nhượng quyền &amp; Phát hành Lệnh VietQR Tự động Theo Ngày
              </h3>
            </div>
            <button
              type="button"
              disabled={busySettleAll}
              onClick={() =>
                void onApiCall(
                  '/api/nexo-horizon/franchise/settle-day',
                  {},
                  'POST',
                  'Đã tính tự động phí Royalty + Marketing theo doanh thu POS hôm nay và xuất lệnh VietQR!'
                )
              }
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {busySettleAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <QrCode className="w-3.5 h-3.5" />}
              <span>Chốt Split &amp; Xuất VietQR toàn chuỗi</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3">
              <div className="text-[11px] text-slate-500">Doanh thu POS Chuỗi hôm nay</div>
              <div className="text-sm sm:text-base font-mono font-extrabold text-slate-900 dark:text-white">
                {fmtVnd(totalDailyPos)}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 p-3">
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Phí Royalty + MKT phải thu</div>
              <div className="text-sm sm:text-base font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                {fmtVnd(totalFeeDue)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3">
              <div className="text-[11px] text-slate-500">Đã đối soát VietQR</div>
              <div className="text-sm sm:text-base font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                {settledCount}/{state.franchiseContracts.length} điểm bán
              </div>
            </div>
          </div>

          {/* Contracts List */}
          <div className="space-y-3">
            {state.franchiseContracts.map((c) => {
              const busyPay = busyKey === `/api/nexo-horizon/franchise/${c.id}/mark-paid`;
              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                        <span className="font-extrabold text-indigo-600 dark:text-indigo-400">{c.contractCode}</span>
                        <span className="text-slate-400">· {c.city}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                          Royalty {c.royaltyPct}% + MKT {c.marketingFundPct}%
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                        <Store className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{c.storeName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Đối tác: {c.franchiseeName} · Hash: <span className="font-mono">{c.smartContractHash}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-slate-400">POS hôm nay: {fmtVnd(c.todayPosRevenueVnd)}</div>
                      <div className="text-sm font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                        Thu Split: {fmtVnd(c.calculatedFeeDueVnd)}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-mono text-slate-500">
                      VietQR Ref: <span className="font-bold text-slate-700 dark:text-slate-200">{c.vietQrRef}</span>
                    </div>
                    {c.status === 'settled' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đã đối soát nhận tiền VietQR</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyPay}
                        onClick={() =>
                          void onApiCall(
                            `/api/nexo-horizon/franchise/${c.id}/mark-paid`,
                            {},
                            'POST',
                            `Đã ghi nhận khớp lệnh VietQR ${c.vietQrRef} cho ${c.storeName}!`
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Xác nhận đã thu VietQR
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 cols: Register New Smart Franchise + Settlement Ledger */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Ký Hợp đồng Chia Doanh thu Nhượng quyền Mới
            </h4>
            <div className="space-y-2.5">
              <input
                type="text"
                value={franchiseeName}
                onChange={(e) => setFranchiseeName(e.target.value)}
                placeholder="Tên chủ nhượng quyền / Công ty đối tác"
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Tên cửa hàng (VD: NEXO Thảo Điền)"
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Thành phố"
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.5"
                  value={royaltyPct}
                  onChange={(e) => setRoyaltyPct(e.target.value)}
                  placeholder="% Royalty"
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  step="0.5"
                  value={marketingPct}
                  onChange={(e) => setMarketingPct(e.target.value)}
                  placeholder="% MKT"
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  value={dailyRev}
                  onChange={(e) => setDailyRev(e.target.value)}
                  placeholder="DT POS/ngày"
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                disabled={busyAdd || !franchiseeName.trim() || !storeName.trim()}
                onClick={async () => {
                  const ok = await onApiCall(
                    '/api/nexo-horizon/franchise/contracts',
                    {
                      franchiseeName,
                      storeName,
                      city,
                      royaltyPct: Number(royaltyPct) || 5.5,
                      marketingFundPct: Number(marketingPct) || 2.0,
                      todayPosRevenueVnd: Number(dailyRev) || 45_000_000,
                    },
                    'POST',
                    'Đã khởi tạo hợp đồng Smart Split & cấp mã băm SHA-256!'
                  );
                  if (ok) {
                    setFranchiseeName('');
                    setStoreName('');
                  }
                }}
                className="w-full h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {busyAdd ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Kích hoạt Hợp đồng Nhượng quyền</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Nhật ký Đối soát Chia Doanh thu Tự động
            </h4>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {state.franchiseSettlements.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{log.storeName}</span>
                    <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      {fmtVnd(log.totalSplitVnd)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex justify-between">
                    <span>
                      Royalty {fmtVnd(log.royaltyVnd)} · MKT {fmtVnd(log.marketingVnd)}
                    </span>
                    <span className="font-mono">{log.status === 'settled' ? 'Đã thu' : 'Chờ QR'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB H2: AI FLEET VRP ROUTE OPTIMIZATION & LOAD CONSOLIDATION
 * ============================================================================ */
export const HorizonVrpFleetTab: React.FC<HorizonTabProps> = ({ state, busyKey, onApiCall }) => {
  const [goal, setGoal] = useState<'min_fuel' | 'fastest_sla' | 'max_load'>('min_fuel');

  const chartData = useMemo(
    () =>
      state.vrpRoutes.map((r) => ({
        route: r.routeCode.replace('VRP-HCM-', ''),
        naiveKm: r.naiveDistanceKm,
        optKm: r.optimizedDistanceKm,
      })),
    [state.vrpRoutes]
  );

  const avgFuelSaved =
    state.vrpRoutes.length > 0
      ? (state.vrpRoutes.reduce((acc, r) => acc + r.fuelSavedPct, 0) / state.vrpRoutes.length).toFixed(1)
      : '0';

  const busyOpt = busyKey === '/api/nexo-horizon/vrp/optimize';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <Navigation className="w-3.5 h-3.5" />
              <span>AI VEHICLE ROUTING PROBLEM (VRP)</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Ghép chuyến Đội xe &amp; Tối ưu Quãng đường Giao hàng AI
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự gom các đơn DMS/B2B theo tải trọng xe, khung giờ nhận và tọa độ GPS giúp giảm 18–28% chi phí nhiên liệu.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'min_fuel', label: 'Tiết kiệm xăng' },
              { id: 'fastest_sla', label: 'Đúng giờ gấp' },
              { id: 'max_load', label: 'Đầy tải trọng' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGoal(opt.id as 'min_fuel' | 'fastest_sla' | 'max_load')}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  goal === opt.id
                    ? 'bg-slate-900 dark:bg-sky-600 text-white border-transparent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <Fuel className="w-4 h-4" />
              <span>Tiết kiệm nhiên liệu trung bình</span>
            </div>
            <span className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              -{avgFuelSaved}% km
            </span>
          </div>

          <button
            type="button"
            disabled={busyOpt}
            onClick={() =>
              void onApiCall(
                '/api/nexo-horizon/vrp/optimize',
                { priorityGoal: goal },
                'POST',
                'AI VRP đã tối ưu lại lộ trình ghép chuyến & tiết kiệm quãng đường cho toàn đội xe!'
              )
            }
            className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busyOpt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{busyOpt ? 'AI đang giải bài toán định tuyến VRP...' : 'Chạy AI Tối ưu Định tuyến & Ghép chuyến'}</span>
          </button>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              So sánh Quãng đường Thủ công vs. Sau Tối ưu AI VRP (km)
            </h4>
            <span className="text-[11px] font-mono text-slate-400">GPS Load Consolidation</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis dataKey="route" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="naiveKm" name="Giao thủ công (km)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="optKm" name="Tối ưu AI VRP (km)" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Route Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.vrpRoutes.map((route) => {
          const loadPct = Math.min(100, Math.round((route.usedKg / route.capacityKg) * 100));
          const busyDispatch = busyKey === `/api/nexo-horizon/vrp/${route.id}/action`;
          return (
            <div
              key={route.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono">
                    <span className="font-extrabold text-sky-600 dark:text-sky-400">{route.routeCode}</span>
                    <span className="text-slate-400">· {route.driverName}</span>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-sky-500" />
                    <span>{route.vehiclePlate}</span>
                  </h4>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-extrabold">
                  -{route.fuelSavedPct}% xăng
                </span>
              </div>

              {/* Load bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>
                    Tải trọng: <strong className="text-slate-800 dark:text-slate-200">{route.usedKg}kg</strong> /{' '}
                    {route.capacityKg}kg ({loadPct}%)
                  </span>
                  <span className="font-mono">
                    {route.optimizedDistanceKm} km (giảm từ {route.naiveDistanceKm} km)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full bg-sky-500" style={{ width: `${loadPct}%` }} />
                </div>
              </div>

              {/* Ordered Stops */}
              <div className="space-y-2">
                {route.stops.map((stop, idx) => (
                  <div
                    key={stop.id}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-sky-600 text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">{stop.customerName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>
                            {stop.district} · {stop.timeWindow} · {stop.weightKg}kg
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">{stop.orderCode}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900 p-3 text-xs text-sky-900 dark:text-sky-200 leading-relaxed">
                {route.aiReasoning}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-[11px] text-slate-500 font-mono">
                  <span>Chi phí dầu: {fmtVnd(route.estimatedFuelCostVnd)}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Leaf className="w-3 h-3" /> -{route.co2SavedKg}kg CO₂
                  </span>
                </div>
                {route.status === 'planned' ? (
                  <button
                    type="button"
                    disabled={busyDispatch}
                    onClick={() =>
                      void onApiCall(
                        `/api/nexo-horizon/vrp/${route.id}/action`,
                        { action: 'dispatch' },
                        'POST',
                        `Đã phát lệnh xuất chuyến ${route.routeCode} xuống App Tài xế!`
                      )
                    }
                    className="h-8 px-3.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Phát lệnh xuống App Tài xế</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{route.status === 'completed' ? 'Đã hoàn tất giao hàng' : 'Đang vận chuyển trên tuyến'}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
