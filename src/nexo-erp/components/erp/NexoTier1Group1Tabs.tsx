import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  Lock,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Unlock,
  Workflow,
} from 'lucide-react';
import type { NexoTier1State } from '../../types/nexoTier1';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

interface Tier1TabProps {
  state: NexoTier1State;
  busy: boolean;
  onApiPost: (
    url: string,
    payload?: Record<string, unknown>,
    method?: 'POST' | 'PATCH' | 'DELETE',
    okMsg?: string
  ) => Promise<Record<string, unknown> | void>;
}

export const Tier1ProcurementTab: React.FC<Tier1TabProps> = ({ state, busy, onApiPost }) => {
  return (
    <div className="space-y-6">
      {/* 3-Way Match Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Đối chiếu 3 Chiều Tự động (PO ↔ Phiếu Nhập kho ↔ Hóa đơn VAT)
            </h3>
            <p className="text-xs text-slate-500">
              Tự động khóa giải ngân nếu hóa đơn đầu vào chênh lệch vượt ngưỡng dung sai 2% so với thực nhập.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Mã 3-Way / Chứng từ</th>
                <th className="px-4 py-2.5 font-semibold">Nhà cung cấp</th>
                <th className="px-4 py-2.5 text-right font-semibold">Giá trị PO</th>
                <th className="px-4 py-2.5 text-right font-semibold">Thực nhập (GRN)</th>
                <th className="px-4 py-2.5 text-right font-semibold">Hóa đơn VAT</th>
                <th className="px-4 py-2.5 text-right font-semibold">Lệch %</th>
                <th className="px-4 py-2.5 font-semibold">Trạng thái & Xử lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {state.threeWayMatches.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono-num">
                    <div className="font-bold text-slate-900 dark:text-white">{m.code}</div>
                    <div className="text-[11px] text-slate-500">
                      {m.poCode} · {m.grnCode} · {m.invoiceCode}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800 dark:text-slate-100">{m.vendorName}</div>
                    <div className="text-[11px] text-slate-500 max-w-xs">{m.note}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums">{fmtVnd(m.poAmountVnd)}</td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums">{fmtVnd(m.grnAmountVnd)}</td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums font-semibold text-slate-900 dark:text-white">
                    {fmtVnd(m.invoiceAmountVnd)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums">
                    <span
                      className={`font-bold ${
                        m.variancePct > 2
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {m.variancePct > 0 ? `+${m.variancePct}%` : '0%'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {m.status === 'blocked_variance' && (
                        <>
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 font-bold text-[11px]">
                            Khóa chi
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onApiPost(
                                `/api/nexo-tier1/three-way/${m.id}/action`,
                                { action: 'approve_override' },
                                'POST',
                                `Đã duyệt ngoại lệ cho ${m.code}.`
                              )
                            }
                            className="h-7 px-2.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                          >
                            Duyệt ngoại lệ
                          </button>
                        </>
                      )}
                      {(m.status === 'matched' || m.status === 'approved_override') && (
                        <>
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-[11px]">
                            {m.status === 'matched' ? 'Khớp 3 chiều' : 'Đã duyệt ngoại lệ'}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onApiPost(
                                `/api/nexo-tier1/three-way/${m.id}/action`,
                                { action: 'mark_paid' },
                                'POST',
                                `Đã ghi nhận thanh toán NCC cho ${m.code}.`
                              )
                            }
                            className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                          >
                            Giải ngân chi
                          </button>
                        </>
                      )}
                      {m.status === 'paid' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-semibold text-[11px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Đã thanh toán
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RFQ 3-Quote Matrix & Vendor OTIF Scorecard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            So sánh 3 Báo giá Đấu thầu (RFQ Matrix) & Chốt NCC 1 chạm
          </div>
          {state.rfqComparisons.map((rfq) => {
            const bestPrice = Math.min(...rfq.quotes.map((q) => q.unitPriceVnd));
            return (
              <div
                key={rfq.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {rfq.code}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{rfq.itemName}</h4>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
                    SL: {rfq.qty.toLocaleString('vi-VN')} {rfq.unit}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {rfq.quotes.map((q) => {
                    const isLowest = q.unitPriceVnd === bestPrice;
                    const isAwarded = rfq.selectedVendor === q.vendorName;
                    return (
                      <div
                        key={q.vendorName}
                        className={`rounded-lg border p-3 text-xs space-y-2 ${
                          isAwarded
                            ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950'
                        }`}
                      >
                        <div className="font-bold text-slate-900 dark:text-white">{q.vendorName}</div>
                        <div className="font-mono-num tabular-nums text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                          {fmtVnd(q.unitPriceVnd)}/{rfq.unit}
                        </div>
                        <div className="text-[11px] text-slate-500 space-y-0.5">
                          <div>Giao hàng: {q.leadDays} ngày · BH {q.warrantyMonths} tháng</div>
                          <div>Điểm OTIF: <strong className="text-slate-800 dark:text-slate-200">{q.otifScore}/100</strong></div>
                          {isLowest && (
                            <div className="text-emerald-600 dark:text-emerald-400 font-semibold">Giá tốt nhất</div>
                          )}
                        </div>
                        {rfq.status === 'open' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onApiPost(
                                `/api/nexo-tier1/rfqs/${rfq.id}/award`,
                                { vendorName: q.vendorName },
                                'POST',
                                `Đã chốt thầu ${q.vendorName} và sinh PO + hồ sơ 3-Way Match.`
                              )
                            }
                            className="w-full h-8 rounded-md bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white font-semibold cursor-pointer"
                          >
                            Chốt NCC & Tạo PO
                          </button>
                        ) : isAwarded ? (
                          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Đã trúng thầu
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Vendor OTIF Scorecard */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Award className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Bảng Chấm điểm Nhà cung cấp (OTIF Scorecard)</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.vendorScorecards.map((v) => (
              <div key={v.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{v.vendorName}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono-num">
                    Đúng hạn {v.onTimePct}% · Đủ SL {v.inFullPct}% · Lỗi QC {v.defectPct}%
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-num">
                    Tổng mua YTD: {fmtVnd(v.totalSpendVnd)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-display font-mono-num text-lg font-extrabold ${
                      v.otifScore >= 95
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : v.otifScore >= 85
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {v.otifScore}
                  </div>
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    {v.tier === 'strategic' ? 'Chiến lược' : v.tier === 'preferred' ? 'Ưu tiên' : 'Cảnh báo'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const Tier1BudgetAssetFxTab: React.FC<Tier1TabProps> = ({ state, busy, onApiPost }) => {
  const [spendDrafts, setSpendDrafts] = useState<Record<string, string>>({});
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      {/* 1. Department Budget Guard */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Kiểm soát Ngân sách Phòng ban (Budget vs. Actual · Hard-Block Guard)
          </h3>
          <p className="text-xs text-slate-500">
            Tự động chặn lệnh chi / PO khi vượt hạn mức ngân sách tháng của phòng ban (bật/tắt chế độ Khóa cứng).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.budgets.map((b) => {
            const used = b.actualVnd + b.committedVnd;
            const pct = Math.min(120, Math.round((used / Math.max(1, b.budgetVnd)) * 100));
            const remaining = b.budgetVnd - used;
            return (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">{b.department}</div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      {b.costCenter} · Kỳ {b.period}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onApiPost(
                        `/api/nexo-tier1/budgets/${b.id}/guard`,
                        {},
                        'PATCH',
                        `Đã cập nhật chế độ khóa ngân sách cho ${b.department}.`
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      b.hardBlockOnExceed
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {b.hardBlockOnExceed ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {b.hardBlockOnExceed ? 'Khóa cứng vượt mức' : 'Chỉ cảnh báo'}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono-num text-[11px]">
                    <span>Đã dùng + Cam kết: <strong>{fmtVnd(used)}</strong></span>
                    <span>Hạn mức: <strong>{fmtVnd(b.budgetVnd)}</strong> ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 95 ? 'bg-rose-500' : pct >= 85 ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-num">
                    Còn lại khả dụng:{' '}
                    <strong className={remaining < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                      {fmtVnd(remaining)}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={1000000}
                    step={5000000}
                    value={spendDrafts[b.id] ?? '25000000'}
                    onChange={(e) => setSpendDrafts({ ...spendDrafts, [b.id]: e.target.value })}
                    className="h-8 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono-num text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onApiPost(
                        `/api/nexo-tier1/budgets/${b.id}/spend`,
                        { amountVnd: Number(spendDrafts[b.id] ?? 25_000_000) },
                        'POST',
                        `Đã ghi nhận chi ngân sách cho ${b.department}.`
                      )
                    }
                    className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Thử duyệt chi
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Fixed Asset Depreciation & 3. Multi-Currency FX Revaluation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Khấu hao Tài sản Cố định & CCDC Tự động (TK 211 / 214 / 242)
              </h3>
              <p className="text-xs text-slate-500">Chạy bút toán khấu hao hàng loạt cuối tháng chỉ với 1 chạm.</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onApiPost(
                  '/api/nexo-tier1/assets/run-depreciation',
                  {},
                  'POST',
                  'Đã chạy bút toán khấu hao TSCĐ & phân bổ CCDC cho toàn bộ tài sản đang hoạt động.'
                )
              }
              className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Chạy khấu hao tháng này</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[540px]">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Tài sản</th>
                  <th className="px-3 py-2 text-right font-semibold">Nguyên giá</th>
                  <th className="px-3 py-2 text-right font-semibold">Lũy kế KH</th>
                  <th className="px-3 py-2 text-right font-semibold">KH / tháng</th>
                  <th className="px-3 py-2 text-right font-semibold">Kỳ gần nhất</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {state.fixedAssets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-slate-900 dark:text-white">{a.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {a.code} · {a.category}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(a.acquisitionCostVnd)}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-amber-600 dark:text-amber-400">
                      {fmtVnd(a.accumulatedDepVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums font-semibold">
                      {fmtVnd(a.monthlyDepVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-500">{a.lastDepMonth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Multi-Currency FX Revaluation */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Đa tiền tệ & Đánh giá Tỷ giá (TK 413)
              </h3>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const rates: Record<string, number> = {};
                state.fxPositions.forEach((p) => {
                  rates[p.currency] = Number(rateDrafts[p.currency] ?? p.marketRateVnd);
                });
                onApiPost(
                  '/api/nexo-tier1/fx/revalue',
                  { rates },
                  'POST',
                  'Đã đánh giá lại chênh lệch tỷ giá hối đoái cuối kỳ (TK 413).'
                );
              }}
              className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Đánh giá lại</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {state.fxPositions.map((fx) => (
              <div
                key={fx.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
                    {fx.currency} · {fx.balanceForeign.toLocaleString('vi-VN')}
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      fx.unrealizedGainLossVnd >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {fx.unrealizedGainLossVnd >= 0 ? '+' : ''}
                    {fmtVnd(fx.unrealizedGainLossVnd)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Ghi sổ: {fx.bookRateVnd.toLocaleString('vi-VN')} đ</span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>Tỷ giá thị trường:</span>
                    <input
                      type="number"
                      value={rateDrafts[fx.currency] ?? String(fx.marketRateVnd)}
                      onChange={(e) => setRateDrafts({ ...rateDrafts, [fx.currency]: e.target.value })}
                      className="w-24 h-7 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-mono-num text-right text-slate-900 dark:text-white"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const Tier1NoCodeStudioTab: React.FC<Tier1TabProps> = ({ state, busy, onApiPost }) => {
  const [wfName, setWfName] = useState('');
  const [wfEntity, setWfEntity] = useState<'sales_order' | 'purchase_order' | 'expense' | 'inventory_lot'>('sales_order');
  const [wfCond, setWfCond] = useState('');
  const [wfAct, setWfAct] = useState('');
  const [wfHours, setWfHours] = useState('4');

  const [cfEntity, setCfEntity] = useState<'customer' | 'product' | 'sales_order' | 'vendor'>('customer');
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<'text' | 'number' | 'select' | 'date' | 'boolean'>('text');
  const [cfOptions, setCfOptions] = useState('');

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await onApiPost(
      '/api/nexo-tier1/workflows',
      {
        name: wfName,
        triggerEntity: wfEntity,
        conditionSummary: wfCond,
        actionSummary: wfAct,
        escalationHours: Number(wfHours) || 4,
      },
      'POST',
      'Đã tạo quy tắc tự động No-Code mới.'
    );
    setWfName('');
    setWfCond('');
    setWfAct('');
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    await onApiPost(
      '/api/nexo-tier1/custom-fields',
      {
        entity: cfEntity,
        label: cfLabel,
        fieldType: cfType,
        optionsCsv: cfOptions,
        required: false,
      },
      'POST',
      'Đã thêm trường dữ liệu tùy chỉnh (Custom Field).'
    );
    setCfLabel('');
    setCfOptions('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: No-Code Workflow Rules */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Workflow className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Trình dựng Quy tắc Tự động & Leo thang Phê duyệt (No-Code Rules)</span>
          </div>

          <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
            <input
              required
              value={wfName}
              onChange={(e) => setWfName(e.target.value)}
              placeholder="Tên quy tắc (VD: Duyệt chiết khấu > 15%)"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3"
            />
            <div className="flex gap-2">
              <select
                value={wfEntity}
                onChange={(e) => setWfEntity(e.target.value as typeof wfEntity)}
                className="h-9 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5"
              >
                <option value="sales_order">Đơn bán hàng (SO)</option>
                <option value="purchase_order">Đơn mua hàng (PO)</option>
                <option value="expense">Đề nghị Chi tiền</option>
                <option value="inventory_lot">Lô tồn kho FEFO</option>
              </select>
              <input
                type="number"
                min={1}
                max={72}
                value={wfHours}
                onChange={(e) => setWfHours(e.target.value)}
                title="Giờ leo thang"
                className="h-9 w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 font-mono-num"
              />
            </div>
            <input
              required
              value={wfCond}
              onChange={(e) => setWfCond(e.target.value)}
              placeholder="NẾU (Điều kiện): VD: Tổng đơn > 150tr hoặc Chiết khấu > 15%"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 sm:col-span-2"
            />
            <input
              required
              value={wfAct}
              onChange={(e) => setWfAct(e.target.value)}
              placeholder="THÌ (Hành động): VD: Chuyển duyệt GĐ Kinh doanh & báo Zalo"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 sm:col-span-2"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer sm:col-span-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Quy tắc Tự động</span>
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
            {state.workflowRules.map((rule) => (
              <div key={rule.id} className="py-3 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{rule.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono-num text-slate-600 dark:text-slate-300">
                      SLA {rule.escalationHours}h · {rule.runsCount} lượt chạy
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onApiPost(
                          `/api/nexo-tier1/workflows/${rule.id}/toggle`,
                          { mode: 'simulate' },
                          'PATCH',
                          `Đã chạy thử quy tắc "${rule.name}" thành công.`
                        )
                      }
                      className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Chạy thử
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onApiPost(
                          `/api/nexo-tier1/workflows/${rule.id}/toggle`,
                          { mode: 'toggle' },
                          'PATCH',
                          `Đã ${rule.active ? 'tạm tắt' : 'bật'} quy tắc "${rule.name}".`
                        )
                      }
                      className={`h-7 px-2.5 rounded-md font-bold cursor-pointer ${
                        rule.active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                    >
                      {rule.active ? 'Đang bật' : 'Đang tắt'}
                    </button>
                  </div>
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  <strong className="text-indigo-600 dark:text-indigo-400">NẾU:</strong> {rule.conditionSummary}
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  <strong className="text-emerald-600 dark:text-emerald-400">THÌ:</strong> {rule.actionSummary}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Custom Fields Studio */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 h-fit">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Trường Dữ liệu Tùy chỉnh (Custom Fields)</span>
        </div>

        <form onSubmit={handleAddField} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <select
              value={cfEntity}
              onChange={(e) => setCfEntity(e.target.value as typeof cfEntity)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5"
            >
              <option value="customer">Khách hàng</option>
              <option value="product">Sản phẩm / SKU</option>
              <option value="sales_order">Đơn bán hàng</option>
              <option value="vendor">Nhà cung cấp</option>
            </select>
            <select
              value={cfType}
              onChange={(e) => setCfType(e.target.value as typeof cfType)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5"
            >
              <option value="text">Văn bản (Text)</option>
              <option value="number">Số (Number)</option>
              <option value="select">Danh sách chọn</option>
              <option value="date">Ngày tháng</option>
              <option value="boolean">Có / Không</option>
            </select>
          </div>
          <input
            required
            value={cfLabel}
            onChange={(e) => setCfLabel(e.target.value)}
            placeholder="Tên trường mới (VD: Hạng đại lý miền Nam)"
            className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3"
          />
          {cfType === 'select' && (
            <input
              value={cfOptions}
              onChange={(e) => setCfOptions(e.target.value)}
              placeholder="Các lựa chọn cách nhau dấu phẩy (VD: Hạng A, Hạng B, Hạng C)"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3"
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full h-9 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-bold cursor-pointer"
          >
            + Thêm Custom Field vào Biểu mẫu ERP
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {state.customFields.map((f) => (
            <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">{f.label}</div>
                <div className="font-mono-num text-[11px] text-slate-500">
                  {f.entity}.{f.fieldKey} · {f.fieldType}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onApiPost(
                    `/api/nexo-tier1/custom-fields/${f.id}`,
                    undefined,
                    'DELETE',
                    `Đã xóa trường ${f.label}.`
                  )
                }
                className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                aria-label={`Xóa ${f.label}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
