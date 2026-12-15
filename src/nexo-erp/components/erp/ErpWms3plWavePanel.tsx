import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Barcode,
  Boxes,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  Loader2,
  PackagePlus,
  Plus,
  RefreshCw,
  ShoppingCart,
  Truck,
  X,
} from 'lucide-react';
import type { Wms3plClientStock, Wms3plState } from '../../types/wms3pl';
import { memberAuthFetch } from '../../utils/memberAuth';

type Wms3plSubTab = 'wave_picking' | '3pl_owners' | 'days_of_cover';

function fmtVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export const ErpWms3plWavePanel: React.FC = () => {
  const [state, setState] = useState<Wms3plState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [subTab, setSubTab] = useState<Wms3plSubTab>('wave_picking');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Wave picking scanner
  const [activeWaveId, setActiveWaveId] = useState('');
  const [scanInput, setScanInput] = useState('');

  // 3PL Owner filter & forms
  const [selectedOwnerFilter, setSelectedOwnerFilter] = useState<string>('all');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newOwnerTax, setNewOwnerTax] = useState('');
  const [newOwnerRate, setNewOwnerRate] = useState(24000);

  // Inbound Putaway form
  const [inOwnerId, setInOwnerId] = useState('own_3pl_a');
  const [inSku, setInSku] = useState('');
  const [inName, setInName] = useState('');
  const [inZone, setInZone] = useState<Wms3plClientStock['zone']>('Kệ Nhanh A');
  const [inCases, setInCases] = useState(40);
  const [inExpiry, setInExpiry] = useState(
    new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10)
  );

  const loadState = async () => {
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/wms-3pl/state');
      if (res.ok) {
        const data = await res.json();
        if (data.state) {
          setState(data.state);
          if (!activeWaveId && data.state.waves?.[0]?.id) {
            setActiveWaveId(data.state.waves[0].id);
          }
        }
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể tải dữ liệu Kho 3PL & Wave Picking.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadState();
  }, []);

  const callApi = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    okText?: string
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
      if (data.state) setState(data.state);
      if (okText) setFeedback({ kind: 'ok', text: okText });
      return data;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ.' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const activeWave = useMemo(() => {
    if (!state) return undefined;
    return state.waves.find((w) => w.id === activeWaveId) || state.waves[0];
  }, [state, activeWaveId]);

  const criticalCoverCount = useMemo(
    () => state?.daysOfCoverAlerts.filter((a) => a.daysLeft <= 3.5).length || 0,
    [state]
  );

  if (loading && !state) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
        <span>Đang tải phân hệ Kho 3PL, Wave Picking &amp; Days-of-Cover...</span>
      </div>
    );
  }

  if (!state) return null;

  const waveProgressPct = activeWave
    ? Math.round(
        (activeWave.lines.filter((l) => l.scannedConfirmed).length /
          Math.max(1, activeWave.lines.length)) *
          100
      )
    : 0;

  const filteredStocks =
    selectedOwnerFilter === 'all'
      ? state.stocks
      : state.stocks.filter((s) => s.ownerId === selectedOwnerFilter);

  return (
    <div className="space-y-4">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] text-slate-500">Chủ hàng 3PL &amp; Tự doanh</div>
          <div className="mt-1 font-mono-num text-xl font-extrabold text-slate-900 dark:text-white">
            {state.clients.length}
          </div>
          <div className="text-[11px] text-slate-500">
            {state.clients.reduce((s, c) => s + c.palletsOccupied, 0)} pallet đang lưu kho
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] text-slate-500">Độ chính xác Wave Picking</div>
          <div className="mt-1 font-mono-num text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {activeWave?.accuracyPct ?? 99.6}%
          </div>
          <div className="text-[11px] text-slate-500">
            Quét xác nhận từng Bin &amp; Lô FEFO
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3.5">
          <div className="text-[11px] text-amber-700 dark:text-amber-400">
            SKU sắp đứt hàng (≤ 3.5 ngày)
          </div>
          <div className="mt-1 font-mono-num text-xl font-extrabold text-amber-700 dark:text-amber-300">
            {criticalCoverCount}
          </div>
          <div className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
            Có nút 1 chạm tạo PO / Điều chuyển
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5">
          <div className="text-[11px] text-indigo-700 dark:text-indigo-400">
            Doanh thu Phí lưu kho 3PL
          </div>
          <div className="mt-1 font-mono-num text-xl font-extrabold text-indigo-700 dark:text-indigo-300">
            {fmtVnd(state.invoices.reduce((s, inv) => s + inv.totalVnd, 0))}
          </div>
          <div className="text-[11px] text-indigo-700/80 dark:text-indigo-400/80">
            {state.invoices.length} bảng kê tự động theo chủ hàng
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950">
          {(
            [
              {
                id: 'wave_picking',
                icon: Layers,
                label: `Wave Picking & Lộ trình FEFO (${state.waves.length})`,
              },
              {
                id: '3pl_owners',
                icon: Building2,
                label: `Kho 3PL Đa chủ hàng & Cất hàng Bin (${state.clients.length})`,
              },
              {
                id: 'days_of_cover',
                icon: AlertTriangle,
                label: `Cảnh báo Đứt hàng · Days of Cover (${criticalCoverCount})`,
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
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadState()}
          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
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

      {/* TAB 1: WAVE PICKING & FEFO SCAN-TO-CONFIRM */}
      {subTab === 'wave_picking' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Danh sách Đợt soạn (Waves)
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const data = await callApi(
                    '/api/wms-3pl/waves',
                    'POST',
                    { orderCount: 64 },
                    'Đã tạo Wave mới tự động sắp xếp lộ trình Ô kệ ngắn nhất + ưu tiên FEFO!'
                  );
                  if (data?.wave?.id) setActiveWaveId(data.wave.id);
                }}
                className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Gom Wave mới
              </button>
            </div>

            <div className="space-y-2">
              {state.waves.map((w) => {
                const done = w.lines.filter((l) => l.scannedConfirmed).length;
                const pct = Math.round((done / Math.max(1, w.lines.length)) * 100);
                const selected = activeWave?.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setActiveWaveId(w.id)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
                        Wave {w.waveCode}
                      </span>
                      <span
                        className={`font-semibold ${
                          w.status === 'dispatched'
                            ? 'text-emerald-600'
                            : w.status === 'packing'
                            ? 'text-indigo-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {w.status === 'dispatched'
                          ? 'Đã xuất xe'
                          : w.status === 'packing'
                          ? 'Chờ đóng gói'
                          : `Đang nhặt ${pct}%`}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {w.orderCount} đơn hàng · {w.warehouseName}
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            {activeWave && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Lộ trình Nhặt hàng Wave {activeWave.waveCode} — {activeWave.warehouseName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Thứ tự tối ưu theo Ô kệ (A → B → C) &amp; Lô cận date trước (FEFO). Quét SKU hoặc mã Bin để xác nhận không xuất nhầm hàng.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {waveProgressPct}%
                    </span>
                    {activeWave.status === 'packing' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/wms-3pl/waves/${activeWave.id}/dispatch`,
                            'PATCH',
                            {},
                            `Wave ${activeWave.waveCode} đã đóng gói & xuất lên xe giao hàng!`
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" /> Xác nhận Xuất xe
                      </button>
                    )}
                  </div>
                </div>

                {/* Barcode scan confirm bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!scanInput.trim()) return;
                    void callApi(
                      `/api/wms-3pl/waves/${activeWave.id}/scan-line`,
                      'POST',
                      { scanCode: scanInput.trim() },
                      `Đã quét xác nhận mã ${scanInput.trim().toUpperCase()}!`
                    ).then((ok) => {
                      if (ok) setScanInput('');
                    });
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Barcode className="w-4 h-4 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      placeholder="Quét mã Ô kệ (vd: B-01-04) hoặc mã SKU / Số Lô để xác nhận nhặt..."
                      className="w-full h-9 pl-9 pr-3 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-slate-950 text-xs font-mono-num"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !scanInput.trim()}
                    className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    Quét xác nhận
                  </button>
                </form>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs min-w-[620px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 px-3 font-semibold">Ô kệ (Bin)</th>
                        <th className="py-2 px-3 font-semibold">Hàng hóa &amp; Chủ hàng</th>
                        <th className="py-2 px-3 font-semibold">Lô / HSD (FEFO)</th>
                        <th className="py-2 px-3 font-semibold text-right">SL Nhặt</th>
                        <th className="py-2 px-3 font-semibold text-right">Xác nhận</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeWave.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-2.5 px-3 font-mono-num font-extrabold text-indigo-600 dark:text-indigo-400">
                            {line.binCode}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {line.productName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {line.sku} · {line.ownerName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono-num text-[11px]">
                            <div>{line.lotNo}</div>
                            <div className="text-amber-600 dark:text-amber-400">HSD: {line.expiryDate}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                            {line.qtyPicked} / {line.qtyRequired}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {line.scannedConfirmed ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Đã quét
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  callApi(
                                    `/api/wms-3pl/waves/${activeWave.id}/scan-line`,
                                    'POST',
                                    { lineId: line.id },
                                    `Đã xác nhận nhặt đủ ${line.qtyRequired} thùng tại kệ ${line.binCode}!`
                                  )
                                }
                                className="h-7 px-2.5 rounded-md bg-slate-900 dark:bg-indigo-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Quét &amp; Xong
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 3PL MULTI-OWNER ISOLATED STOCK, PUTAWAY BIN & AUTO BILLING */}
      {subTab === '3pl_owners' && (
        <div className="space-y-4">
          {/* Client Cards + 1-Tap Month-End Billing */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {state.clients.map((c) => {
              const estStorage = c.palletsOccupied * 30 * c.storageRatePerPalletDayVnd;
              const estHandling =
                c.inboundCasesMonth * c.inboundHandlingVnd +
                c.outboundCasesMonth * c.outboundHandlingVnd;
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        {c.code}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.contactName} · {c.contactPhone}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-[10px] text-slate-400">Pallet lưu</div>
                      <div className="font-mono-num font-bold">{c.palletsOccupied}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Nhập tháng</div>
                      <div className="font-mono-num font-bold">{c.inboundCasesMonth}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Xuất tháng</div>
                      <div className="font-mono-num font-bold">{c.outboundCasesMonth}</div>
                    </div>
                  </div>
                  {c.storageRatePerPalletDayVnd > 0 ? (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="text-[11px]">
                        <div className="text-slate-400">Tạm tính cước 3PL tháng</div>
                        <div className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                          {fmtVnd(estStorage + estHandling)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/wms-3pl/clients/${c.id}/generate-invoice`,
                            'POST',
                            { daysBilled: 30 },
                            `Đã chốt bảng kê & xuất hóa đơn cước 3PL tự động cho ${c.name}!`
                          )
                        }
                        className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất cước 3PL
                      </button>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                      Hàng nội bộ công ty — tách biệt hoàn toàn với chủ hàng 3PL.
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Inbound Putaway with Auto-Suggested Bin + Add 3PL Owner */}
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const data = await callApi(
                    '/api/wms-3pl/inbound',
                    'POST',
                    {
                      ownerId: inOwnerId,
                      sku: inSku,
                      productName: inName,
                      zone: inZone,
                      qtyCases: inCases,
                      expiryDate: inExpiry,
                    }
                  );
                  if (data) {
                    setInSku('');
                    setInName('');
                    setFeedback({
                      kind: 'ok',
                      text: `Đã nhập kho & gợi ý cất hàng tự động vào Ô kệ ${data.suggestedBin} (tách riêng tồn chủ hàng)!`,
                    });
                  }
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs"
              >
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <PackagePlus className="w-4 h-4 text-indigo-600" />
                  <span>Nhập kho &amp; Tự động gợi ý Ô kệ Cất hàng (Putaway Bin)</span>
                </div>
                <select
                  value={inOwnerId}
                  onChange={(e) => setInOwnerId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                >
                  {state.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={inSku}
                    onChange={(e) => setInSku(e.target.value)}
                    placeholder="Mã SKU (vd: AP-MILK-01)"
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num uppercase"
                  />
                  <select
                    value={inZone}
                    onChange={(e) => setInZone(e.target.value as Wms3plClientStock['zone'])}
                    className="h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="Kệ Nhanh A">Kệ Nhanh A</option>
                    <option value="Kệ Chính B">Kệ Chính B</option>
                    <option value="Kho Lạnh C">Kho Lạnh C</option>
                    <option value="Khu 3PL D">Khu 3PL D</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={inName}
                  onChange={(e) => setInName(e.target.value)}
                  placeholder="Tên hàng hóa nhập kho"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={inCases}
                    onChange={(e) => setInCases(Math.max(1, Number(e.target.value) || 1))}
                    placeholder="Số thùng"
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                  />
                  <input
                    type="date"
                    value={inExpiry}
                    onChange={(e) => setInExpiry(e.target.value)}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  Nhập kho &amp; Cấp Ô kệ Tự động
                </button>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await callApi(
                    '/api/wms-3pl/clients',
                    'POST',
                    {
                      name: newOwnerName,
                      taxCode: newOwnerTax,
                      storageRatePerPalletDayVnd: newOwnerRate,
                    },
                    `Đã thêm chủ hàng 3PL "${newOwnerName}" với biểu phí lưu kho riêng.`
                  );
                  if (ok) {
                    setNewOwnerName('');
                    setNewOwnerTax('');
                  }
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs"
              >
                <div className="font-bold text-slate-900 dark:text-white">
                  Thêm Khách hàng Ký gửi 3PL mới
                </div>
                <input
                  type="text"
                  required
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  placeholder="Tên công ty chủ hàng 3PL..."
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newOwnerTax}
                    onChange={(e) => setNewOwnerTax(e.target.value)}
                    placeholder="Mã số thuế"
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={newOwnerRate}
                    onChange={(e) => setNewOwnerRate(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Giá/Pallet/Ngày"
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  + Đăng ký Chủ hàng 3PL
                </button>
              </form>
            </div>

            {/* Isolated Owner Inventory & Billing History */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Boxes className="w-4 h-4 text-indigo-600" />
                    <span>Tồn kho tách biệt theo Chủ hàng &amp; Ô kệ ({filteredStocks.length})</span>
                  </div>
                  <select
                    value={selectedOwnerFilter}
                    onChange={(e) => setSelectedOwnerFilter(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    <option value="all">Tất cả chủ hàng</option>
                    {state.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs min-w-[560px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 px-3 font-semibold">Ô kệ</th>
                        <th className="py-2 px-3 font-semibold">Hàng hóa / Chủ sở hữu</th>
                        <th className="py-2 px-3 font-semibold">Lô &amp; HSD</th>
                        <th className="py-2 px-3 font-semibold text-right">Tồn (Thùng / Pallet)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredStocks.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 px-3 font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                            {s.binCode}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {s.productName}
                            </div>
                            <div className="text-[11px] text-slate-500">{s.ownerName}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono-num text-[11px]">
                            <div>{s.lotNo}</div>
                            <div
                              className={
                                s.status === 'near_expiry'
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-500'
                              }
                            >
                              {s.expiryDate} {s.status === 'near_expiry' ? '(Cận date)' : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                            {s.qtyCases} thùng · {s.pallets} PLT
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3PL Invoices */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Bảng kê Cước Lưu kho &amp; Bốc xếp 3PL cuối tháng ({state.invoices.length})
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-mono-num font-bold text-slate-900 dark:text-white">
                          {inv.code} · {inv.ownerName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {inv.periodLabel} · Lưu kho {fmtVnd(inv.storageFeeVnd)} + Nhập/Xuất{' '}
                          {fmtVnd(inv.inboundFeeVnd + inv.outboundFeeVnd)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-extrabold text-indigo-600 dark:text-indigo-400">
                          {fmtVnd(inv.totalVnd)}
                        </span>
                        {inv.status !== 'paid' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/wms-3pl/invoices/${inv.id}/status`,
                                'PATCH',
                                { status: 'paid' },
                                `Đã xác nhận thu tiền cước 3PL ${inv.code}!`
                              )
                            }
                            className="h-7 px-2.5 rounded-md bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Xác nhận đã thu
                          </button>
                        ) : (
                          <span className="font-semibold text-emerald-600">Đã thu</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DAYS OF COVER STOCKOUT ALERTS + 1-TAP PO / TRANSFER */}
      {subTab === 'days_of_cover' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Cảnh báo Đứt hàng theo Số ngày Tồn kho (Days of Cover) &amp; Tạo đơn 1 chạm
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động đo tốc độ xuất bán bình quân từng kho để cảnh báo trước khi hết hàng — bấm 1 chạm tạo ngay Đơn đặt mua (PO) hoặc Phiếu điều chuyển.
            </p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 px-3 font-semibold">Kho &amp; Sản phẩm</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Tồn hiện tại</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Bán/ngày</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Đủ bán (Ngày)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Gợi ý nhập</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Hành động 1 chạm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.daysOfCoverAlerts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {a.productName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {a.sku} · {a.warehouseName} · NCC: {a.preferredVendor}
                      </div>
                      {a.lastActionCode && (
                        <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                          Đã tạo {a.lastActionType === 'transfer' ? 'Phiếu điều chuyển' : 'Đơn mua PO'}{' '}
                          {a.lastActionCode}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold">{a.onHandQty}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-600 dark:text-slate-300">
                      {a.avgDailySales}/ngày
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-extrabold">
                      <span
                        className={
                          a.daysLeft <= 3
                            ? 'text-rose-600 dark:text-rose-400'
                            : a.daysLeft <= 5
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {a.daysLeft} ngày
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold">
                      +{a.suggestedOrderQty}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const data = await callApi(
                              `/api/wms-3pl/days-of-cover/${a.id}/action`,
                              'POST',
                              { actionType: 'po' }
                            );
                            if (data?.documentCode) {
                              setFeedback({
                                kind: 'ok',
                                text: `Đã tạo Đơn đặt mua ${data.documentCode} (+${a.suggestedOrderQty} ${a.productName}) gửi ${a.preferredVendor}!`,
                              });
                            }
                          }}
                          className="h-7.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShoppingCart className="w-3 h-3" /> Tạo PO
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const data = await callApi(
                              `/api/wms-3pl/days-of-cover/${a.id}/action`,
                              'POST',
                              { actionType: 'transfer' }
                            );
                            if (data?.documentCode) {
                              setFeedback({
                                kind: 'ok',
                                text: `Đã tạo Phiếu điều chuyển ${data.documentCode} bổ sung tồn cho ${a.warehouseName}!`,
                              });
                            }
                          }}
                          className="h-7.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowRightLeft className="w-3 h-3" /> Điều chuyển
                        </button>
                      </div>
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

export default ErpWms3plWavePanel;
