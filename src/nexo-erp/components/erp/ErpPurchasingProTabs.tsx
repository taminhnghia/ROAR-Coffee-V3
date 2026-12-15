import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  FileText,
  Layers,
  Plus,
  RotateCcw,
  Truck,
  XCircle,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

export type PurchasingProTabId = 'prs' | 'pricelists' | 'returns_landed' | 'scorecard';

interface ErpPurchasingProTabsProps {
  subTab: PurchasingProTabId;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpPurchasingProTabs: React.FC<ErpPurchasingProTabsProps> = ({
  subTab,
  state,
  onStateChange,
  isManager,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const prs = state.purchaseRequisitions || [];
  const pricelists = state.vendorPricelists || [];
  const returns = state.purchaseReturns || [];
  const landedCosts = state.landedCosts || [];
  const warehouses = state.warehouses || [];
  const stockLots = (state.stockLots || []).filter((l) => l.qtyOnHand > 0);
  const rfqs = state.rfqs || [];

  // PR creation form
  const [prBranch, setPrBranch] = useState(warehouses[0]?.id || 'wh_store_q1');
  const [prSku, setPrSku] = useState('FMCG-TRA-DAO-24');
  const [prName, setPrName] = useState('Thùng Trà Đào Cam Sả Đóng lon (24 lon)');
  const [prUnit, setPrUnit] = useState('thùng');
  const [prQty, setPrQty] = useState(25);
  const [prPrice, setPrPrice] = useState(185000);
  const [prUrgency, setPrUrgency] = useState<'normal' | 'urgent'>('normal');
  const [prNote, setPrNote] = useState('');

  // PR consolidation state
  const [selectedPrIds, setSelectedPrIds] = useState<string[]>([]);
  const [consolidateVendor, setConsolidateVendor] = useState('Nhà máy Đồ uống Tân Hiệp Xanh');
  const [consolidatePrice, setConsolidatePrice] = useState(182000);

  // Vendor Pricelist form
  const [vpVendor, setVpVendor] = useState('');
  const [vpSku, setVpSku] = useState('FMCG-TRA-DAO-24');
  const [vpProduct, setVpProduct] = useState('Thùng Trà Đào Cam Sả Đóng lon (24 lon)');
  const [vpMinQty, setVpMinQty] = useState(50);
  const [vpPrice, setVpPrice] = useState(180000);
  const [vpLead, setVpLead] = useState(3);

  // Purchase Return form
  const [retPo, setRetPo] = useState(rfqs[0]?.code || 'RFQ-2026-001');
  const [retVendor, setRetVendor] = useState('Công ty TNHH Nông sản Cầu Đất');
  const [retWh, setRetWh] = useState('wh_dc_hcm');
  const [retSku, setRetSku] = useState('NEXO-ARA-500');
  const [retName, setRetName] = useState('Cà phê Arabica Đặc sản 500g');
  const [retQty, setRetQty] = useState(5);
  const [retCost, setRetCost] = useState(135000);
  const [retVat, setRetVat] = useState<0 | 5 | 8 | 10>(8);
  const [retReason, setRetReason] = useState<'quality_defect' | 'short_expiry' | 'wrong_item' | 'damaged_transit'>('quality_defect');

  // Landed Cost form
  const [lcVendor, setLcVendor] = useState('Vận tải Bắc Nam Logistics');
  const [lcType, setLcType] = useState<'freight' | 'handling' | 'inspection' | 'import_duty'>('freight');
  const [lcSplit, setLcSplit] = useState<'by_value' | 'by_qty'>('by_value');
  const [lcTotal, setLcTotal] = useState(1800000);
  const [lcLotIds, setLcLotIds] = useState<string[]>(stockLots[0] ? [stockLots[0].id] : []);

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
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        priceWarning?: string;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setFeedback({ kind: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      const text = data?.priceWarning ? `${successMsg} — ${data.priceWarning}` : successMsg;
      setFeedback({ kind: 'ok', text });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Vendor Scorecard computed live from RFQs + Purchase Returns + Vendor Pricelists
  const vendorScores = useMemo(() => {
    const map = new Map<
      string,
      {
        vendorName: string;
        poCount: number;
        totalSpendVnd: number;
        matchedCount: number;
        returnCount: number;
        returnValueVnd: number;
        avgLeadDays: number;
        leadSamples: number;
        hasContract: boolean;
      }
    >();

    for (const r of rfqs) {
      const chosen = r.quotes.find((q) => q.selected) || r.quotes[0];
      if (!chosen) continue;
      const key = chosen.vendorName;
      const cur = map.get(key) || {
        vendorName: key,
        poCount: 0,
        totalSpendVnd: 0,
        matchedCount: 0,
        returnCount: 0,
        returnValueVnd: 0,
        avgLeadDays: 0,
        leadSamples: 0,
        hasContract: false,
      };
      cur.poCount += 1;
      cur.totalSpendVnd += r.poQty * r.poUnitPriceVnd;
      if (r.threeWayStatus === 'matched' || r.status === 'matched_paid') cur.matchedCount += 1;
      cur.avgLeadDays += chosen.leadTimeDays || 3;
      cur.leadSamples += 1;
      map.set(key, cur);
    }

    for (const ret of returns) {
      const cur = map.get(ret.vendorName) || {
        vendorName: ret.vendorName,
        poCount: 0,
        totalSpendVnd: 0,
        matchedCount: 0,
        returnCount: 0,
        returnValueVnd: 0,
        avgLeadDays: 3,
        leadSamples: 1,
        hasContract: false,
      };
      cur.returnCount += 1;
      cur.returnValueVnd += ret.totalDebitNoteVnd;
      map.set(ret.vendorName, cur);
    }

    for (const vp of pricelists) {
      const cur = map.get(vp.vendorName);
      if (cur) cur.hasContract = true;
    }

    return Array.from(map.values())
      .map((v) => {
        const otifPct = v.poCount > 0 ? Math.round((v.matchedCount / v.poCount) * 100) : 85;
        const defectPenalty = Math.min(35, v.returnCount * 10);
        const contractBonus = v.hasContract ? 5 : 0;
        const score = Math.max(40, Math.min(100, Math.round(otifPct * 0.7 + 30 - defectPenalty + contractBonus)));
        const avgLead = v.leadSamples > 0 ? Math.round((v.avgLeadDays / v.leadSamples) * 10) / 10 : 3;
        const grade = score >= 85 ? 'Hạng A (Ưu tiên)' : score >= 70 ? 'Hạng B (Đạt chuẩn)' : 'Hạng C (Cần rà soát)';
        return { ...v, otifPct, avgLead, score, grade };
      })
      .sort((a, b) => b.score - a.score);
  }, [rfqs, returns, pricelists]);

  const togglePr = (id: string) => {
    setSelectedPrIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleLot = (id: string) => {
    setLcLotIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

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

      {subTab === 'prs' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                '/api/erp/purchasing/prs',
                'POST',
                {
                  branchId: prBranch,
                  sku: prSku,
                  productName: prName,
                  unit: prUnit,
                  qty: prQty,
                  estimatedUnitPriceVnd: prPrice,
                  urgency: prUrgency,
                  note: prNote,
                },
                `Đã gửi Đề nghị mua hàng (PR) mã ${prSku}.`
              );
              if (ok) setPrNote('');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ClipboardList className="h-4 w-4 text-slate-500" />
              Lập Đề nghị mua hàng nội bộ (PR)
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Chi nhánh / Cửa hàng đề xuất</label>
                <select
                  value={prBranch}
                  onChange={(e) => setPrBranch(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Mã SKU</label>
                  <input
                    value={prSku}
                    onChange={(e) => setPrSku(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Mức độ</label>
                  <select
                    value={prUrgency}
                    onChange={(e) => setPrUrgency(e.target.value as 'normal' | 'urgent')}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="normal">Bình thường</option>
                    <option value="urgent">Khẩn cấp</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Tên hàng hóa / Nguyên liệu</label>
                <input
                  value={prName}
                  onChange={(e) => setPrName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Số lượng</label>
                  <input
                    type="number"
                    min={1}
                    value={prQty}
                    onChange={(e) => setPrQty(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">ĐVT</label>
                  <input
                    value={prUnit}
                    onChange={(e) => setPrUnit(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Giá dự kiến</label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={prPrice}
                    onChange={(e) => setPrPrice(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Ghi chú nhu cầu</label>
                <input
                  value={prNote}
                  onChange={(e) => setPrNote(e.target.value)}
                  placeholder="Lý do đặt hàng bổ sung..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Gửi đề nghị mua hàng
            </button>
          </form>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Danh sách PR đa chi nhánh & Gom đơn PO tổng
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tick chọn nhiều PR đã duyệt cùng mã SKU để gom thành 1 đơn PO tổng ép giá sỉ (tự kiểm tra Hợp đồng khung).
                </p>
              </div>
              {isManager && selectedPrIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={consolidateVendor}
                    onChange={(e) => setConsolidateVendor(e.target.value)}
                    placeholder="Tên NCC chốt PO"
                    className="h-8 w-44 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    value={consolidatePrice}
                    onChange={(e) => setConsolidatePrice(Number(e.target.value))}
                    className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const ok = await callApi(
                        '/api/erp/purchasing/prs/consolidate',
                        'POST',
                        {
                          prIds: selectedPrIds,
                          vendorName: consolidateVendor,
                          unitPriceVnd: consolidatePrice,
                        },
                        `Đã gom ${selectedPrIds.length} PR thành đơn PO tổng & đẩy Kho/AP 331.`
                      );
                      if (ok) setSelectedPrIds([]);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Gom {selectedPrIds.length} PR → PO tổng
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Chọn</th>
                    <th className="py-2 px-2 font-medium">Mã PR / Chi nhánh</th>
                    <th className="py-2 px-2 font-medium">Sản phẩm</th>
                    <th className="py-2 px-2 text-right font-medium">SL & Giá dự kiến</th>
                    <th className="py-2 px-2 font-medium">Trạng thái</th>
                    <th className="py-2 pl-2 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {prs.map((pr) => (
                    <tr key={pr.id}>
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          disabled={pr.status !== 'approved' || !isManager}
                          checked={selectedPrIds.includes(pr.id)}
                          onChange={() => togglePr(pr.id)}
                          className="h-4 w-4 accent-slate-900"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">
                          {pr.code} {pr.urgency === 'urgent' ? '· Khẩn' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">{pr.branchName} · {pr.requesterName}</div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-medium text-slate-900 dark:text-white">{pr.productName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{pr.sku} · Cần trước {pr.neededByDate}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 dark:text-white">{pr.qty} {pr.unit}</div>
                        <div className="text-[11px] text-slate-500">{fmtVnd(pr.estimatedUnitPriceVnd)}</div>
                      </td>
                      <td className="py-2.5 px-2 text-[11px]">
                        <span
                          className={
                            pr.status === 'consolidated'
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : pr.status === 'approved'
                                ? 'font-semibold text-blue-700 dark:text-blue-400'
                                : pr.status === 'rejected'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'font-semibold text-amber-700 dark:text-amber-400'
                          }
                        >
                          {pr.status === 'consolidated'
                            ? `Đã gom → ${pr.consolidatedPoCode}`
                            : pr.status === 'approved'
                              ? 'Đã duyệt (Chờ gom)'
                              : pr.status === 'rejected'
                                ? 'Từ chối'
                                : 'Chờ duyệt'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        {pr.status === 'pending' && isManager ? (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                callApi(
                                  `/api/erp/purchasing/prs/${pr.id}/approve`,
                                  'PATCH',
                                  { decision: 'approved' },
                                  `Đã duyệt PR ${pr.code}.`
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Duyệt
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                callApi(
                                  `/api/erp/purchasing/prs/${pr.id}/approve`,
                                  'PATCH',
                                  { decision: 'rejected' },
                                  `Đã từ chối PR ${pr.code}.`
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <XCircle className="h-3 w-3" /> Hủy
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'pricelists' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                '/api/erp/purchasing/vendor-pricelists',
                'POST',
                {
                  vendorName: vpVendor,
                  sku: vpSku,
                  productName: vpProduct,
                  minQty: vpMinQty,
                  contractPriceVnd: vpPrice,
                  leadTimeDays: vpLead,
                },
                'Đã lưu Hợp đồng khung & Bảng giá nhà cung cấp.'
              );
              if (ok) setVpVendor('');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 text-slate-500" />
              Thêm Hợp đồng khung & Bảng giá NCC
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Nhà cung cấp</label>
                <input
                  value={vpVendor}
                  onChange={(e) => setVpVendor(e.target.value)}
                  placeholder="VD: Công ty Thực phẩm Đồng Tâm"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Mã SKU</label>
                  <input
                    value={vpSku}
                    onChange={(e) => setVpSku(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">SL tối thiểu</label>
                  <input
                    type="number"
                    min={1}
                    value={vpMinQty}
                    onChange={(e) => setVpMinQty(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Tên sản phẩm</label>
                <input
                  value={vpProduct}
                  onChange={(e) => setVpProduct(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Giá cam kết (đ)</label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={vpPrice}
                    onChange={(e) => setVpPrice(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Thời gian giao (ngày)</label>
                  <input
                    type="number"
                    min={1}
                    value={vpLead}
                    onChange={(e) => setVpLead(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || !isManager}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Lưu Hợp đồng khung {!isManager ? '(Cần Quản lý)' : ''}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Hợp đồng khung & Bảng giá cam kết NCC ({pricelists.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Mã HĐ / NCC</th>
                    <th className="py-2 px-2 font-medium">SKU / Mặt hàng</th>
                    <th className="py-2 px-2 text-right font-medium">Bậc SL</th>
                    <th className="py-2 px-2 text-right font-medium">Giá cam kết</th>
                    <th className="py-2 pl-2 text-right font-medium">Hiệu lực</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {pricelists.map((vp) => (
                    <tr key={vp.id}>
                      <td className="py-2.5 pr-2">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">{vp.code}</div>
                        <div className="text-[11px] text-slate-500">{vp.vendorName}</div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-medium text-slate-900 dark:text-white">{vp.productName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{vp.sku} · Giao {vp.leadTimeDays} ngày</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">≥ {vp.minQty} {vp.unit}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {fmtVnd(vp.contractPriceVnd)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-[11px] text-slate-500">
                        {vp.validFrom} → {vp.validTo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'returns_landed' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Purchase Return / Debit Note */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <RotateCcw className="h-4 w-4 text-rose-500" />
              Trả hàng NCC (Debit Note · Giảm AP 331 & Trừ kho FEFO)
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await callApi(
                  '/api/erp/purchasing/returns',
                  'POST',
                  {
                    poCode: retPo,
                    vendorName: retVendor,
                    warehouseId: retWh,
                    sku: retSku,
                    productName: retName,
                    returnQty: retQty,
                    unitCostVnd: retCost,
                    vatRatePct: retVat,
                    reason: retReason,
                  },
                  'Đã lập phiếu xuất trả NCC, trừ kho FEFO & định khoản giảm công nợ 331.'
                );
              }}
              className="grid grid-cols-2 gap-2.5 text-xs"
            >
              <div>
                <label className="mb-1 block text-slate-500">Số PO gốc</label>
                <input value={retPo} onChange={(e) => setRetPo(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Nhà cung cấp</label>
                <input value={retVendor} onChange={(e) => setRetVendor(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Kho xuất trả</label>
                <select value={retWh} onChange={(e) => setRetWh(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Mã SKU</label>
                <input value={retSku} onChange={(e) => setRetSku(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-slate-500">Tên sản phẩm trả</label>
                <input value={retName} onChange={(e) => setRetName(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">SL trả / Giá vốn</label>
                <div className="flex gap-1.5">
                  <input type="number" min={1} value={retQty} onChange={(e) => setRetQty(Number(e.target.value))} className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                  <input type="number" min={1000} step={1000} value={retCost} onChange={(e) => setRetCost(Number(e.target.value))} className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">VAT & Lý do</label>
                <div className="flex gap-1.5">
                  <select value={retVat} onChange={(e) => setRetVat(Number(e.target.value) as 0 | 5 | 8 | 10)} className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-1.5 font-mono dark:border-slate-700 dark:bg-slate-950">
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={8}>8%</option>
                    <option value={10}>10%</option>
                  </select>
                  <select value={retReason} onChange={(e) => setRetReason(e.target.value as typeof retReason)} className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-1.5 dark:border-slate-700 dark:bg-slate-950">
                    <option value="quality_defect">Lỗi chất lượng</option>
                    <option value="short_expiry">Date ngắn</option>
                    <option value="damaged_transit">Hư hỏng vận chuyển</option>
                    <option value="wrong_item">Giao sai mã</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy || !isManager}
                className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                Xuất trả NCC & Định khoản 331/156/1331
              </button>
            </form>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="mb-2 text-[11px] font-semibold text-slate-500">Lịch sử phiếu trả hàng NCC ({returns.length})</div>
              <div className="space-y-1.5">
                {returns.slice(0, 6).map((r) => (
                  <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-xs dark:border-slate-800/70">
                    <div>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">{r.code}</span>
                      <span className="text-slate-500"> · {r.vendorName} · {r.sku} x{r.returnQty}</span>
                    </div>
                    <div className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                      -{fmtVnd(r.totalDebitNoteVnd)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Landed Costs 1562 -> 1561 */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Truck className="h-4 w-4 text-blue-600" />
              Phân bổ Chi phí mua hàng (Landed Costs · TK 1562 → 1561)
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await callApi(
                  '/api/erp/purchasing/landed-costs',
                  'POST',
                  {
                    vendorName: lcVendor,
                    costType: lcType,
                    splitMethod: lcSplit,
                    totalCostVnd: lcTotal,
                    lotIds: lcLotIds,
                  },
                  'Đã phân bổ chi phí mua hàng vào giá vốn các lô đã chọn & hạch toán 1562 → 1561.'
                );
              }}
              className="space-y-2.5 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Đơn vị vận tải / dịch vụ</label>
                  <input value={lcVendor} onChange={(e) => setLcVendor(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Tổng phí phân bổ (đ)</label>
                  <input type="number" min={10000} step={50000} value={lcTotal} onChange={(e) => setLcTotal(Number(e.target.value))} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Loại chi phí</label>
                  <select value={lcType} onChange={(e) => setLcType(e.target.value as typeof lcType)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                    <option value="freight">Cước vận chuyển</option>
                    <option value="handling">Bốc xếp & lưu kho bãi</option>
                    <option value="inspection">Kiểm dịch / Công bố</option>
                    <option value="import_duty">Thuế & thủ tục hải quan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Tiêu thức phân bổ</label>
                  <select value={lcSplit} onChange={(e) => setLcSplit(e.target.value as typeof lcSplit)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                    <option value="by_value">Theo giá trị lô hàng</option>
                    <option value="by_qty">Theo số lượng tồn</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Chọn lô tồn kho nhận phân bổ giá vốn ({lcLotIds.length} lô)</label>
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                  {stockLots.slice(0, 10).map((l) => (
                    <label key={l.id} className="flex items-center justify-between text-[11px] cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={lcLotIds.includes(l.id)}
                          onChange={() => toggleLot(l.id)}
                          className="h-3.5 w-3.5 accent-slate-900"
                        />
                        <span className="font-mono font-medium">{l.lotNumber}</span>
                        <span className="text-slate-500">{l.productName}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {l.qtyOnHand} {l.unit} · {fmtVnd(l.unitCostVnd)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={busy || !isManager || lcLotIds.length === 0}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                Phân bổ vào giá vốn lô & Định khoản 1562 → 1561
              </button>
            </form>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="mb-2 text-[11px] font-semibold text-slate-500">Chứng từ phân bổ gần đây ({landedCosts.length})</div>
              <div className="space-y-1.5">
                {landedCosts.slice(0, 5).map((lc) => (
                  <div key={lc.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-xs dark:border-slate-800/70">
                    <div>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">{lc.code}</span>
                      <span className="text-slate-500"> · {lc.vendorName} · {lc.allocations.length} lô</span>
                    </div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      +{fmtVnd(lc.totalCostVnd)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'scorecard' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Award className="h-4 w-4 text-amber-500" />
                Bảng Chấm điểm & Xếp hạng Nhà cung cấp (Vendor Scorecard)
              </h3>
              <p className="text-[11px] text-slate-500">
                Tự động tổng hợp từ tỷ lệ khớp 3 chiều (OTIF), số lần trả hàng lỗi, thời gian giao trung bình & cam kết Hợp đồng khung.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-2 font-medium">Nhà cung cấp</th>
                  <th className="py-2.5 px-2 text-right font-medium">Số PO</th>
                  <th className="py-2.5 px-2 text-right font-medium">Giá trị mua</th>
                  <th className="py-2.5 px-2 text-right font-medium">Khớp 3 chiều</th>
                  <th className="py-2.5 px-2 text-right font-medium">Trả lỗi</th>
                  <th className="py-2.5 px-2 text-right font-medium">Lead-time</th>
                  <th className="py-2.5 pl-2 text-right font-medium">Điểm & Hạng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {vendorScores.map((v) => (
                  <tr key={v.vendorName}>
                    <td className="py-2.5 pr-2">
                      <div className="font-semibold text-slate-900 dark:text-white">{v.vendorName}</div>
                      <div className="text-[11px] text-slate-500">
                        {v.hasContract ? 'Có Hợp đồng khung cam kết giá' : 'Mua theo báo giá từng đợt'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{v.poCount}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtVnd(v.totalSpendVnd)}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{v.otifPct}%</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {v.returnCount} lần
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{v.avgLead} ngày</td>
                    <td className="py-2.5 pl-2 text-right">
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          v.score >= 85
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : v.score >= 70
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {v.score}/100 · {v.grade}
                      </span>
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
