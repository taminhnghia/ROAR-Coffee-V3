import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Grid2x2,
  Layers,
  Lock,
  Plus,
  Search,
  Unlock,
} from 'lucide-react';
import type { ErpSuiteState, ErpWarehouseBin } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

export type WmsProTabId = 'bins' | 'uom' | 'reserve_wave' | 'trace_aging';

interface ErpWmsProTabsProps {
  subTab: WmsProTabId;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const ZONE_LABELS: Record<ErpWarehouseBin['zoneType'], string> = {
  frozen_18: 'Kho đông (-18°C)',
  chilled_4: 'Kho mát (2–5°C)',
  ambient_rack: 'Kệ thường (Nhiệt độ phòng)',
  qc_hold: 'Khu chờ kiểm QC',
  damaged_scrap: 'Khu hàng lỗi / Chờ hủy',
};

function calcDaysSince(dateStr: string): number {
  if (!dateStr) return 0;
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400_000));
}

export const ErpWmsProTabs: React.FC<ErpWmsProTabsProps> = ({
  subTab,
  state,
  onStateChange,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const warehouses = state.warehouses || [];
  const bins = state.warehouseBins || [];
  const uoms = state.uomConversions || [];
  const reservations = state.stockReservations || [];
  const wavePicks = state.wavePicks || [];
  const stockLots = state.stockLots || [];
  const stockMoves = state.stockMoves || [];
  const pendingOutTransfers = (state.warehouseTransfers || []).filter(
    (t) => t.direction === 'outbound_so' && t.status === 'pending'
  );

  // Bin creation
  const [binCode, setBinCode] = useState('');
  const [binWh, setBinWh] = useState('wh_dc_hcm');
  const [binZone, setBinZone] = useState<ErpWarehouseBin['zoneType']>('ambient_rack');
  const [binCap, setBinCap] = useState(300);
  const [putawaySku, setPutawaySku] = useState<Record<string, string>>({});

  // UoM conversion & repack
  const [uSku, setUSku] = useState('');
  const [uName, setUName] = useState('');
  const [uParent, setUParent] = useState('thùng');
  const [uChild, setUChild] = useState('lon');
  const [uFactor, setUFactor] = useState(24);
  const [repackConvId, setRepackConvId] = useState(uoms[0]?.id || '');
  const [repackWh, setRepackWh] = useState('wh_dc_hcm');
  const [repackQty, setRepackQty] = useState(2);

  // Stock Reservation
  const [resWh, setResWh] = useState('wh_dc_hcm');
  const [resSku, setResSku] = useState('FMCG-TRA-DAO-24');
  const [resSo, setResSo] = useState('SO-2026-001');
  const [resCustomer, setResCustomer] = useState('Chuỗi Café Sài Gòn');
  const [resQty, setResQty] = useState(10);

  // Wave Pick selection
  const [selectedTransferIds, setSelectedTransferIds] = useState<string[]>([]);

  // Traceability search
  const [traceQuery, setTraceQuery] = useState(stockLots[0]?.lotNumber || '');

  const callApi = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setFeedback({ kind: 'err', text: errorText || 'Thao tác kho không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setFeedback({ kind: 'ok', text: successMsg });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Lot Traceability 2-Way Timeline
  const traceResult = useMemo(() => {
    const q = traceQuery.trim().toLowerCase();
    if (!q) return { lots: [], moves: [] };
    const matchedLots = stockLots.filter(
      (l) => l.lotNumber.toLowerCase().includes(q) || l.sku.toLowerCase().includes(q)
    );
    const lotNumbers = new Set(matchedLots.map((l) => l.lotNumber.toLowerCase()));
    const matchedMoves = stockMoves.filter(
      (m) =>
        m.lotNumber.toLowerCase().includes(q) ||
        lotNumbers.has(m.lotNumber.toLowerCase()) ||
        m.sku.toLowerCase().includes(q)
    );
    return { lots: matchedLots, moves: matchedMoves };
  }, [traceQuery, stockLots, stockMoves]);

  // Inventory Aging Buckets (0-30 / 31-60 / 61-90 / >90 days since mfgDate)
  const agingSummary = useMemo(() => {
    const buckets = { d0_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0 };
    const rows = stockLots
      .filter((l) => l.qtyOnHand > 0)
      .map((l) => {
        const ageDays = calcDaysSince(l.mfgDate);
        const valueVnd = Math.round(l.qtyOnHand * l.unitCostVnd);
        let bucket: '0-30 ngày' | '31-60 ngày' | '61-90 ngày' | '>90 ngày (Chậm)' = '0-30 ngày';
        if (ageDays > 90) {
          bucket = '>90 ngày (Chậm)';
          buckets.d90_plus += valueVnd;
        } else if (ageDays > 60) {
          bucket = '61-90 ngày';
          buckets.d61_90 += valueVnd;
        } else if (ageDays > 30) {
          bucket = '31-60 ngày';
          buckets.d31_60 += valueVnd;
        } else {
          buckets.d0_30 += valueVnd;
        }
        return { ...l, ageDays, valueVnd, bucket };
      })
      .sort((a, b) => b.ageDays - a.ageDays);
    return { buckets, rows };
  }, [stockLots]);

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] font-medium underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {subTab === 'bins' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                '/api/erp/wms/bins',
                'POST',
                { code: binCode, warehouseId: binWh, zoneType: binZone, capacityQty: binCap },
                `Đã thêm vị trí kệ ${binCode.toUpperCase()}.`
              );
              if (ok) setBinCode('');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Grid2x2 className="h-4 w-4 text-slate-500" />
              Thêm Vị trí Kệ / Bin / Zone Kho
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Kho trực thuộc</label>
                <select value={binWh} onChange={(e) => setBinWh(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Mã Kệ / Bin</label>
                  <input value={binCode} onChange={(e) => setBinCode(e.target.value)} placeholder="VD: DC-B2-04" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950" required />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Sức chứa tối đa</label>
                  <input type="number" min={10} value={binCap} onChange={(e) => setBinCap(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Khu vực / Điều kiện bảo quản</label>
                <select value={binZone} onChange={(e) => setBinZone(e.target.value as ErpWarehouseBin['zoneType'])} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                  <option value="ambient_rack">Kệ thường (20–26°C)</option>
                  <option value="chilled_4">Kho mát (2–5°C)</option>
                  <option value="frozen_18">Kho đông (-18°C)</option>
                  <option value="qc_hold">Khu chờ kiểm QC</option>
                  <option value="damaged_scrap">Khu hàng lỗi / Chờ hủy</option>
                </select>
              </div>
            </div>
            <button type="submit" disabled={busy} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Tạo vị trí kệ
            </button>
          </form>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Sơ đồ Kệ / Bin & Quy tắc cất hàng Putaway ({bins.length} vị trí)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {bins.map((b) => {
                const fillPct = b.capacityQty > 0 ? Math.min(100, Math.round((b.currentQty / b.capacityQty) * 100)) : 0;
                return (
                  <div key={b.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">{b.code}</span>
                      <span className="font-mono text-[11px] text-slate-500">{b.temperatureRange}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {b.warehouseName} · {ZONE_LABELS[b.zoneType]}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full ${fillPct > 85 ? 'bg-rose-500' : fillPct > 65 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                      <span>Lấp đầy: {b.currentQty}/{b.capacityQty} ({fillPct}%)</span>
                      <span>{b.assignedSkus.length} SKU</span>
                    </div>
                    <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      SKU trên kệ: {b.assignedSkus.length > 0 ? b.assignedSkus.join(', ') : 'Đang trống'}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <input
                        value={putawaySku[b.id] || ''}
                        onChange={(e) => setPutawaySku((p) => ({ ...p, [b.id]: e.target.value }))}
                        placeholder="Nhập SKU cất kệ..."
                        className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        disabled={busy || !(putawaySku[b.id] || '').trim()}
                        onClick={async () => {
                          const ok = await callApi(
                            `/api/erp/wms/bins/${b.id}/assign-lot`,
                            'PATCH',
                            { sku: putawaySku[b.id], qty: 20 },
                            `Đã Putaway mã ${putawaySku[b.id]} vào kệ ${b.code}.`
                          );
                          if (ok) setPutawaySku((p) => ({ ...p, [b.id]: '' }));
                        }}
                        className="h-7 rounded bg-slate-900 px-2.5 text-[11px] font-medium text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900 cursor-pointer"
                      >
                        Putaway
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'uom' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ArrowLeftRight className="h-4 w-4 text-blue-600" />
              Thực hiện Tách lẻ / Quy đổi Đơn vị tính (Repack / Unpack)
            </div>
            <p className="text-[11px] text-slate-500">
              Tự động trừ tồn kho đơn vị lớn (Thùng/Bao) và sinh lô đơn vị lẻ (Lon/Gói/Gram) chia đều giá vốn chính xác.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await callApi(
                  '/api/erp/wms/repack',
                  'POST',
                  {
                    conversionId: repackConvId || uoms[0]?.id,
                    warehouseId: repackWh,
                    parentQty: repackQty,
                  },
                  'Đã tách lẻ quy đổi ĐVT thành công & cập nhật 2 bút toán thẻ kho.'
                );
              }}
              className="space-y-2.5 text-xs"
            >
              <div>
                <label className="mb-1 block text-slate-500">Công thức quy đổi ĐVT</label>
                <select
                  value={repackConvId || uoms[0]?.id || ''}
                  onChange={(e) => setRepackConvId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  {uoms.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.sku} — 1 {u.parentUnit} = {u.factor} {u.childUnit} ({u.productName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Kho thực hiện tách</label>
                  <select value={repackWh} onChange={(e) => setRepackWh(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Số lượng ĐVT lớn tách</label>
                  <input type="number" min={1} value={repackQty} onChange={(e) => setRepackQty(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <button type="submit" disabled={busy || uoms.length === 0} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer">
                <ArrowLeftRight className="h-3.5 w-3.5" /> Chạy tách lẻ & Cập nhật Lô kho
              </button>
            </form>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Danh mục Quy đổi Đa Đơn vị tính ({uoms.length})
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await callApi(
                  '/api/erp/wms/uom-conversions',
                  'POST',
                  { sku: uSku, productName: uName, parentUnit: uParent, childUnit: uChild, factor: uFactor },
                  `Đã lưu quy đổi 1 ${uParent} = ${uFactor} ${uChild}.`
                );
                if (ok) {
                  setUSku('');
                  setUName('');
                }
              }}
              className="grid grid-cols-5 gap-2 text-xs"
            >
              <input value={uSku} onChange={(e) => setUSku(e.target.value)} placeholder="Mã SKU" className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
              <input value={uName} onChange={(e) => setUName(e.target.value)} placeholder="Tên sản phẩm" className="col-span-3 h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              <input value={uParent} onChange={(e) => setUParent(e.target.value)} placeholder="ĐVT lớn" className="h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              <input type="number" min={2} value={uFactor} onChange={(e) => setUFactor(Number(e.target.value))} placeholder="Hệ số" className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              <input value={uChild} onChange={(e) => setUChild(e.target.value)} placeholder="ĐVT lẻ" className="h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              <button type="submit" disabled={busy} className="col-span-2 h-8 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer">
                + Thêm công thức
              </button>
            </form>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs dark:divide-slate-800/70 dark:border-slate-800">
              {uoms.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{u.productName}</div>
                    <div className="font-mono text-[11px] text-slate-500">{u.sku} → {u.childSku}</div>
                  </div>
                  <div className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                    1 {u.parentUnit} = {u.factor} {u.childUnit}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'reserve_wave' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Stock Reservations */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-amber-600" />
              Đặt giữ chỗ tồn kho (Stock Reservation — Chống bán âm)
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await callApi(
                  '/api/erp/wms/reservations',
                  'POST',
                  { warehouseId: resWh, sku: resSku, soCode: resSo, customerName: resCustomer, reservedQty: resQty },
                  `Đã giữ chỗ ${resQty} đv mã ${resSku} cho đơn ${resSo}.`
                );
              }}
              className="grid grid-cols-2 gap-2 text-xs"
            >
              <select value={resWh} onChange={(e) => setResWh(e.target.value)} className="h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <input value={resSku} onChange={(e) => setResSku(e.target.value)} placeholder="Mã SKU" className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
              <input value={resSo} onChange={(e) => setResSo(e.target.value)} placeholder="Số đơn SO" className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
              <input value={resCustomer} onChange={(e) => setResCustomer(e.target.value)} placeholder="Khách hàng" className="h-8 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              <input type="number" min={1} value={resQty} onChange={(e) => setResQty(Number(e.target.value))} className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              <button type="submit" disabled={busy} className="h-8 rounded-lg bg-slate-900 font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer">
                Giữ chỗ tồn kho
              </button>
            </form>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs dark:divide-slate-800/70 dark:border-slate-800">
              {reservations.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white">
                      {r.code} · {r.sku} ({r.reservedQty} {r.unit})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {r.soCode} · {r.customerName} · {r.warehouseName}
                    </div>
                  </div>
                  {r.status === 'active' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/erp/wms/reservations/${r.id}/release`,
                          'PATCH',
                          { status: 'released' },
                          `Đã giải phóng giữ chỗ ${r.code}.`
                        )
                      }
                      className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Unlock className="h-3 w-3" /> Nhả giữ
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      {r.status === 'fulfilled' ? 'Đã xuất' : 'Đã giải phóng'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Wave / Batch Picking */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Layers className="h-4 w-4 text-emerald-600" />
                Gom nhặt hàng theo Sóng (Wave / Batch Picking)
              </div>
              <button
                type="button"
                disabled={busy || pendingOutTransfers.length === 0}
                onClick={async () => {
                  const ok = await callApi(
                    '/api/erp/wms/wave-picks',
                    'POST',
                    { transferIds: selectedTransferIds },
                    'Đã gom phiếu nhặt hàng theo sóng kèm vị trí kệ.'
                  );
                  if (ok) setSelectedTransferIds([]);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                Gom {selectedTransferIds.length || pendingOutTransfers.length} phiếu xuất
              </button>
            </div>

            {pendingOutTransfers.length > 0 && (
              <div className="space-y-1 rounded-lg border border-slate-200 p-2 text-[11px] dark:border-slate-800">
                <div className="font-medium text-slate-500">Phiếu xuất SO chờ nhặt hàng ({pendingOutTransfers.length}):</div>
                {pendingOutTransfers.slice(0, 6).map((t) => (
                  <label key={t.id} className="flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedTransferIds.includes(t.id)}
                        onChange={() =>
                          setSelectedTransferIds((prev) =>
                            prev.includes(t.id) ? prev.filter((x) => x !== t.id) : [...prev, t.id]
                          )
                        }
                        className="h-3.5 w-3.5 accent-slate-900"
                      />
                      <span className="font-mono font-semibold">{t.code}</span>
                      <span className="text-slate-500">{t.partnerName}</span>
                    </span>
                    <span className="font-mono text-slate-500">{t.lines.length} dòng</span>
                  </label>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {wavePicks.map((w) => (
                <div key={w.id} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{w.code}</span>
                      <span className="text-[11px] text-slate-500"> · {w.transferCodes.join(', ')} · {w.pickerName}</span>
                    </div>
                    {w.status === 'open' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi(
                            `/api/erp/wms/wave-picks/${w.id}/complete`,
                            'PATCH',
                            {},
                            `Hoàn tất nhặt hàng sóng ${w.code}.`
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Đã nhặt xong
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Hoàn tất</span>
                    )}
                  </div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {w.items.map((it, i) => (
                      <div key={i} className="flex items-center justify-between font-mono">
                        <span>[{it.binCode}] {it.sku} · {it.productName}</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {it.totalDemandQty} {it.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'trace_aging' && (
        <div className="space-y-4">
          {/* 2-Way Lot Traceability */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Search className="h-4 w-4 text-slate-500" />
                  Truy xuất nguồn gốc 2 chiều theo Mã Lô / SKU (Lot Traceability)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tra cứu ngược về NCC nhập hàng và xuôi đến từng chi nhánh / khách hàng đã nhận lô (phục vụ thu hồi khẩn cấp).
                </p>
              </div>
              <input
                value={traceQuery}
                onChange={(e) => setTraceQuery(e.target.value)}
                placeholder="Nhập mã Lô hoặc mã SKU..."
                className="h-9 w-64 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-5">
                <div className="text-[11px] font-semibold text-slate-500">Lô hàng khớp ({traceResult.lots.length})</div>
                {traceResult.lots.slice(0, 5).map((l) => (
                  <div key={l.id} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                    <div className="font-mono font-bold text-slate-900 dark:text-white">{l.lotNumber} · {l.sku}</div>
                    <div className="text-slate-600 dark:text-slate-300">{l.productName}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      Kho: {l.warehouseName} · NSX {l.mfgDate} · HSD {l.expiryDate} · Tồn {l.qtyOnHand} {l.unit}
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 lg:col-span-7">
                <div className="text-[11px] font-semibold text-slate-500">
                  Dòng lịch sử di chuyển 2 chiều ({traceResult.moves.length} chứng từ)
                </div>
                <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800/70">
                  {traceResult.moves.slice(0, 12).map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-2">
                      <div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">
                          {m.date} · {m.code} ({m.referenceCode})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {m.warehouseName} · Đối tác: {m.partnerName} · Lô {m.lotNumber}
                        </div>
                      </div>
                      <div className="font-mono font-semibold tabular-nums">
                        {m.qtyIn > 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400">+{m.qtyIn} {m.unit}</span>
                        ) : (
                          <span className="text-rose-600 dark:text-rose-400">-{m.qtyOut} {m.unit}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Inventory Aging & Dead Stock */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Clock className="h-4 w-4 text-amber-500" />
                Báo cáo Tuổi tồn kho & Hàng chậm luân chuyển (Inventory Aging)
              </h3>
              <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums">
                <span className="text-emerald-700 dark:text-emerald-400">0–30d: {fmtVnd(agingSummary.buckets.d0_30)}</span>
                <span className="text-slate-700 dark:text-slate-300">31–60d: {fmtVnd(agingSummary.buckets.d31_60)}</span>
                <span className="text-amber-700 dark:text-amber-400">61–90d: {fmtVnd(agingSummary.buckets.d61_90)}</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">&gt;90d: {fmtVnd(agingSummary.buckets.d90_plus)}</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Lô / SKU</th>
                    <th className="py-2 px-2 font-medium">Kho</th>
                    <th className="py-2 px-2 text-right font-medium">Tuổi lưu kho</th>
                    <th className="py-2 px-2 text-right font-medium">Tồn kho</th>
                    <th className="py-2 pl-2 text-right font-medium">Giá trị tồn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {agingSummary.rows.slice(0, 15).map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-2">
                        <div className="font-medium text-slate-900 dark:text-white">{r.productName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{r.lotNumber} · NSX {r.mfgDate}</div>
                      </td>
                      <td className="py-2 px-2 text-slate-600 dark:text-slate-400">{r.warehouseName}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        <span className={r.ageDays > 90 ? 'font-semibold text-rose-600 dark:text-rose-400' : r.ageDays > 60 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}>
                          {r.ageDays} ngày · {r.bucket}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.qtyOnHand} {r.unit}</td>
                      <td className="py-2 pl-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {fmtVnd(r.valueVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
