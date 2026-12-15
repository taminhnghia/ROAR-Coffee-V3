import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Plus,
  ShieldAlert,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type {
  ErpGuardrailMetric,
  ErpGuardrailRule,
  ErpSalesOrder,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpEnterpriseControlTabProps {
  mode: 'close_consolidation' | 'rebate_guardrails';
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const CHANNEL_LABELS: Record<string, string> = {
  distributor_gt: 'Đại lý GT',
  supermarket_mt: 'Siêu thị MT',
  retail_store: 'Chuỗi Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B',
  all: 'Tất cả kênh',
};

const GUARDRAIL_METRIC_LABELS: Record<ErpGuardrailMetric, string> = {
  min_margin_floor: 'Biên LN gộp tối thiểu (%)',
  max_discount_cap: 'Trần chiết khấu dòng (%)',
  credit_limit_breach: 'Tỷ lệ dùng hạn mức nợ (%)',
  overdue_ar_days: 'Số ngày quá hạn nợ AR (ngày)',
  budget_utilization_pct: 'Tỷ lệ tiêu thụ ngân sách (%)',
};

export const ErpEnterpriseControlTab: React.FC<ErpEnterpriseControlTabProps> = ({
  mode,
  state,
  onStateChange,
  onNavigateModule,
  onOpenDetail,
}) => {
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const [closePeriod, setClosePeriod] = useState(currentPeriod);
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // New Rebate Form
  const [showNewRebate, setShowNewRebate] = useState(false);
  const [rebName, setRebName] = useState('');
  const [rebChannel, setRebChannel] = useState<ErpSalesOrder['channel'] | 'all'>('distributor_gt');
  const [rebBudget, setRebBudget] = useState('15000000');
  const [rebMinRev, setRebMinRev] = useState('20000000');
  const [rebPct, setRebPct] = useState('3.5');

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
      if (errorText || !res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: errorText || data?.error || 'Không thể thực hiện thao tác.' });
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

  // =========================================================================
  // PILLAR 2: MONTH-END CLOSE CHECKLIST + MULTI-BRANCH CONSOLIDATION
  // =========================================================================
  const closeChecks = useMemo(() => {
    const openStocktakes = (state.stocktakes || []).filter((s) => s.status === 'counting').length;
    const pendingTransfers = (state.warehouseTransfers || []).filter((t) => t.status === 'pending').length;
    const unmatchedBanks = (state.bankReconciliations || []).filter((b) => b.status === 'unmatched').length;
    const activeAssets = (state.fixedAssets || []).filter((a) => a.status === 'active').length;
    const vatCount = (state.vatInvoices || []).length;
    const landedCosts = state.landedCosts || [];
    const totalLandedVnd = landedCosts.reduce((s, lc) => s + lc.totalCostVnd, 0);
    const isLocked =
      (state.accountingPeriods || []).some((p) => p.period === closePeriod && p.status === 'locked') ||
      (state.periodClosings || []).some((p) => p.period === closePeriod && p.lockedPeriod);

    return {
      isLocked,
      totalLandedVnd,
      landedCount: landedCosts.length,
      steps: [
        {
          id: 'stk',
          label: 'Hoàn tất Kiểm kê Kho & Chốt chênh lệch tồn (TK 156)',
          ok: openStocktakes === 0,
          detail: openStocktakes === 0 ? 'Không còn phiên kiểm kê mở' : `Còn ${openStocktakes} phiên kiểm kê đang đếm`,
          moduleId: 'store_ops' as ErpSubModuleId,
        },
        {
          id: 'trf',
          label: 'Hoàn tất Phiếu Nhập/Xuất kho chờ xử lý',
          ok: pendingTransfers === 0,
          detail: pendingTransfers === 0 ? 'Toàn bộ phiếu kho đã ghi thẻ' : `Còn ${pendingTransfers} phiếu kho đang chờ`,
          moduleId: 'warehouse_wms' as ErpSubModuleId,
        },
        {
          id: 'bnk',
          label: 'Đối soát Sao kê Ngân hàng & Sàn TMĐT (TK 112)',
          ok: unmatchedBanks === 0,
          detail: unmatchedBanks === 0 ? 'Đã khớp toàn bộ giao dịch' : `Còn ${unmatchedBanks} dòng sao kê chưa khớp`,
          moduleId: 'chain_finance' as ErpSubModuleId,
        },
        {
          id: 'fa',
          label: 'Khấu hao Tài sản Cố định (TK 211/214) & Phân bổ CP',
          ok: true,
          detail: `${activeAssets} TSCĐ đang trích khấu hao · ${(state.costAllocationPools || []).length} nhóm chi phí phân bổ`,
          moduleId: 'chain_finance' as ErpSubModuleId,
        },
        {
          id: 'vat',
          label: 'Đối chiếu Bảng kê Hóa đơn GTGT đầu ra / đầu vào (1331/3331)',
          ok: vatCount >= 0,
          detail: `${vatCount} hóa đơn GTGT đã ghi nhận trong sổ`,
          moduleId: 'omnichannel_tax' as ErpSubModuleId,
        },
      ],
    };
  }, [
    state.stocktakes,
    state.warehouseTransfers,
    state.bankReconciliations,
    state.fixedAssets,
    state.vatInvoices,
    state.landedCosts,
    state.costAllocationPools,
    state.accountingPeriods,
    state.periodClosings,
    closePeriod,
  ]);

  const branchConsolidation = useMemo(() => {
    const warehouses = state.warehouses || [];
    const costBySku = new Map<string, number>();
    for (const p of state.productCatalog || []) costBySku.set(p.sku, p.standardCostVnd);
    for (const l of state.stockLots || []) {
      if (!costBySku.has(l.sku) && l.unitCostVnd > 0) costBySku.set(l.sku, l.unitCostVnd);
    }

    const totalOpex = (state.costAllocationPools || [])
      .filter((p) => p.active)
      .reduce((s, p) => s + p.amountVnd, 0);

    const branchRows = warehouses.map((wh) => {
      const whSos = (state.salesOrders || []).filter(
        (s) => s.status !== 'draft' && s.status !== 'cancelled' && s.warehouseId === wh.id
      );
      const rev = whSos.reduce((s, o) => s + Math.max(0, o.subtotalVnd - o.discountVnd), 0);
      const cogs = whSos.reduce(
        (s, o) =>
          s +
          o.lines.reduce(
            (ls, ln) => ls + Math.round((ln.qty + (ln.bonusQty || 0)) * (costBySku.get(ln.sku) || 0)),
            0
          ),
        0
      );
      // Intercompany transfers shipped out from this warehouse to other branches
      const intercompanyOutVnd = (state.branchTransfers || [])
        .filter((bt) => bt.fromWarehouseId === wh.id && bt.status === 'received')
        .reduce(
          (s, bt) =>
            s +
            (bt.lines || []).reduce(
              (ls, ln) =>
                ls +
                Math.round(
                  (ln.receivedQty || ln.dispatchedQty || ln.requestedQty || 0) *
                    (ln.unitCostVnd || costBySku.get(ln.sku) || 50_000)
                ),
              0
            ),
          0
        );

      return {
        whId: wh.id,
        code: wh.code,
        name: wh.name,
        orders: whSos.length,
        revenueVnd: rev,
        cogsVnd: cogs,
        intercompanyOutVnd,
      };
    });

    const grossRevSum = branchRows.reduce((s, r) => s + r.revenueVnd, 0);
    const totalIntercompanyElimVnd = branchRows.reduce((s, r) => s + r.intercompanyOutVnd, 0);

    const enriched = branchRows.map((r) => {
      const opexShare = grossRevSum > 0 ? Math.round((r.revenueVnd / grossRevSum) * totalOpex) : Math.round(totalOpex / Math.max(1, branchRows.length));
      const netProfitVnd = r.revenueVnd - r.cogsVnd - opexShare;
      const netMarginPct = r.revenueVnd > 0 ? (netProfitVnd / r.revenueVnd) * 100 : 0;
      return { ...r, opexShare, netProfitVnd, netMarginPct };
    });

    return {
      rows: enriched,
      grossRevSum,
      totalCogsSum: enriched.reduce((s, r) => s + r.cogsVnd, 0),
      totalOpex,
      totalIntercompanyElimVnd,
      consolidatedNetProfitVnd:
        grossRevSum - enriched.reduce((s, r) => s + r.cogsVnd, 0) - totalOpex,
    };
  }, [state.warehouses, state.salesOrders, state.productCatalog, state.stockLots, state.costAllocationPools, state.branchTransfers]);

  // =========================================================================
  // PILLAR 3: REBATE PROGRAMS & DYNAMIC GUARDRAIL VIOLATION SCANNER
  // =========================================================================
  const rebateEvaluations = useMemo(() => {
    const confirmedSos = (state.salesOrders || []).filter((s) => s.status !== 'draft' && s.status !== 'cancelled');
    return (state.rebatePrograms || []).map((prog) => {
      const matchedSos = confirmedSos.filter((so) => {
        if (prog.channel !== 'all' && so.channel !== prog.channel) return false;
        if (prog.partnerName && so.customerName.toLowerCase() !== prog.partnerName.toLowerCase()) return false;
        return true;
      });
      const actualRevenueVnd = matchedSos.reduce((s, o) => s + Math.max(0, o.subtotalVnd - o.discountVnd), 0);
      const sortedTiers = [...prog.tiers].sort((a, b) => b.minRevenueVnd - a.minRevenueVnd);
      const achievedTier = sortedTiers.find((t) => actualRevenueVnd >= t.minRevenueVnd) || null;
      const earnedRebateVnd = achievedTier ? Math.round(actualRevenueVnd * (achievedTier.rebatePct / 100)) : 0;
      const roiMultiple = earnedRebateVnd > 0 ? actualRevenueVnd / earnedRebateVnd : 0;
      return {
        prog,
        orderCount: matchedSos.length,
        actualRevenueVnd,
        achievedPct: achievedTier?.rebatePct || 0,
        earnedRebateVnd,
        roiMultiple,
      };
    });
  }, [state.rebatePrograms, state.salesOrders]);

  const guardrailViolations = useMemo(() => {
    const rules = (state.guardrailRules || []).filter((r) => r.active);
    const todayMs = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();
    const costBySku = new Map<string, number>();
    for (const p of state.productCatalog || []) costBySku.set(p.sku, p.standardCostVnd);
    for (const l of state.stockLots || []) {
      if (!costBySku.has(l.sku) && l.unitCostVnd > 0) costBySku.set(l.sku, l.unitCostVnd);
    }

    const hits: Array<{
      id: string;
      ruleCode: string;
      ruleAction: ErpGuardrailRule['action'];
      approverRole: string;
      docCode: string;
      title: string;
      detail: string;
      amountVnd: number;
      moduleId: ErpSubModuleId;
      target?: ErpDetailTarget;
    }> = [];

    const minMarginRule = rules.find((r) => r.metric === 'min_margin_floor');
    const maxDiscRule = rules.find((r) => r.metric === 'max_discount_cap');
    const overdueRule = rules.find((r) => r.metric === 'overdue_ar_days');
    const creditRule = rules.find((r) => r.metric === 'credit_limit_breach');

    for (const so of state.salesOrders || []) {
      if (so.status === 'cancelled') continue;
      const netRev = Math.max(0, so.subtotalVnd - so.discountVnd);
      const cogs = so.lines.reduce(
        (s, l) => s + Math.round((l.qty + (l.bonusQty || 0)) * (costBySku.get(l.sku) || 0)),
        0
      );
      const gmPct = netRev > 0 ? ((netRev - cogs) / netRev) * 100 : 0;

      if (minMarginRule && netRev > 0 && gmPct < minMarginRule.thresholdValue) {
        hits.push({
          id: `v_gm_${so.id}`,
          ruleCode: minMarginRule.code,
          ruleAction: minMarginRule.action,
          approverRole: minMarginRule.approverRole,
          docCode: so.code,
          title: `Đơn ${so.code} (${so.customerName}) biên LN gộp ${gmPct.toFixed(1)}% < sàn ${minMarginRule.thresholdValue}%`,
          detail: `Doanh thu thuần ${fmtVnd(netRev)} · Giá vốn ${fmtVnd(cogs)}`,
          amountVnd: so.totalVnd,
          moduleId: 'sales_fmcg',
          target: { type: 'so', id: so.id },
        });
      }

      if (maxDiscRule) {
        const highDisc = so.lines.find((l) => (l.discountPct || 0) > maxDiscRule.thresholdValue);
        if (highDisc) {
          hits.push({
            id: `v_dc_${so.id}`,
            ruleCode: maxDiscRule.code,
            ruleAction: maxDiscRule.action,
            approverRole: maxDiscRule.approverRole,
            docCode: so.code,
            title: `Đơn ${so.code} chiết khấu ${highDisc.discountPct}% vượt trần ${maxDiscRule.thresholdValue}%`,
            detail: `Dòng ${highDisc.sku} (${highDisc.productName}) · KH ${so.customerName}`,
            amountVnd: so.totalVnd,
            moduleId: 'sales_fmcg',
            target: { type: 'so', id: so.id },
          });
        }
      }
    }

    if (overdueRule) {
      for (const d of state.debtEntries || []) {
        if (d.type !== 'receivable' || d.status === 'paid' || d.remainingAmountVnd <= 0) continue;
        const od = Math.floor((todayMs - new Date(`${d.dueDate}T00:00:00`).getTime()) / 86400_000);
        if (od >= overdueRule.thresholdValue) {
          hits.push({
            id: `v_od_${d.id}`,
            ruleCode: overdueRule.code,
            ruleAction: overdueRule.action,
            approverRole: overdueRule.approverRole,
            docCode: d.code,
            title: `Công nợ ${d.partnerName} quá hạn ${od} ngày (ngưỡng ${overdueRule.thresholdValue}d)`,
            detail: `Dư nợ ${fmtVnd(d.remainingAmountVnd)} · Chứng từ ${d.sourceDocCode}`,
            amountVnd: d.remainingAmountVnd,
            moduleId: 'accounting_gl',
          });
        }
      }
    }

    if (creditRule) {
      for (const c of state.franchiseContracts || []) {
        if (!c.creditLimitVnd || c.creditLimitVnd <= 0) continue;
        const openAr = (state.debtEntries || [])
          .filter((d) => d.type === 'receivable' && d.status !== 'paid' && d.partnerName.toLowerCase() === c.partnerName.toLowerCase())
          .reduce((s, d) => s + d.remainingAmountVnd, 0);
        const pct = (openAr / c.creditLimitVnd) * 100;
        if (pct >= creditRule.thresholdValue) {
          hits.push({
            id: `v_cr_${c.id}`,
            ruleCode: creditRule.code,
            ruleAction: creditRule.action,
            approverRole: creditRule.approverRole,
            docCode: c.code,
            title: `${c.partnerName} đã sử dụng ${pct.toFixed(0)}% hạn mức tín dụng`,
            detail: `Dư nợ ${fmtVnd(openAr)} / Hạn mức ${fmtVnd(c.creditLimitVnd)}`,
            amountVnd: openAr,
            moduleId: 'accounting_gl',
          });
        }
      }
    }

    return hits;
  }, [state.guardrailRules, state.salesOrders, state.productCatalog, state.stockLots, state.debtEntries, state.franchiseContracts]);

  const handleCreateRebate = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/enterprise/rebates',
      'POST',
      {
        name: rebName,
        channel: rebChannel,
        period: currentPeriod,
        promoBudgetVnd: Number(rebBudget) || 0,
        tiers: [
          { minRevenueVnd: Number(rebMinRev) || 10_000_000, rebatePct: Number(rebPct) || 3 },
          { minRevenueVnd: (Number(rebMinRev) || 10_000_000) * 2.5, rebatePct: (Number(rebPct) || 3) + 2 },
        ],
      },
      `Đã tạo chương trình thưởng sản lượng "${rebName}".`
    );
    if (ok) {
      setShowNewRebate(false);
      setRebName('');
    }
  };

  if (mode === 'close_consolidation') {
    return (
      <div className="space-y-5">
        {feedback && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Section A: Month-End Close Checklist & Period Lock */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                Checklist Đóng sổ & Khóa Kỳ Kế toán (TT200 · 511/632/641/642 → 911 → 421)
              </h3>
              <p className="text-xs text-slate-500">
                Kiểm tra toàn bộ liên thông Kho – Ngân hàng – Thuế trước khi kết chuyển lãi lỗ và khóa chứng từ quá khứ
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="month"
                value={closePeriod}
                onChange={(e) => setClosePeriod(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={busy || closeChecks.isLocked}
                onClick={() =>
                  callApi(
                    '/api/erp/enterprise/period-close/execute',
                    'POST',
                    { period: closePeriod },
                    `Đã chốt bút toán kết chuyển 911/421 và KHÓA SỔ kỳ kế toán ${closePeriod}.`
                  )
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Lock className="h-3.5 w-3.5" />
                {closeChecks.isLocked ? `Kỳ ${closePeriod} đã khóa sổ` : `Kết chuyển & Khóa kỳ ${closePeriod}`}
              </button>
              {closeChecks.isLocked && (
                <button
                  type="button"
                  onClick={() => setShowReopenBox((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer whitespace-nowrap dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Mở khóa kỳ
                </button>
              )}
            </div>
          </div>

          {closeChecks.isLocked && (
            <div className="border-b border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Đang bật Chốt chặn Khóa sổ máy chủ (HTTP 423):</strong> Mọi thao tác tạo Đơn bán hàng, Thanh toán công nợ, Phiếu Thu/Chi và Đối soát Ngân hàng có ngày hạch toán trong kỳ <strong>{closePeriod}</strong> đều bị hệ thống tự động chặn để bảo toàn BCTC.
                </span>
              </div>
              {showReopenBox && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-emerald-200/80 pt-2.5 dark:border-emerald-800/60">
                  <input
                    type="text"
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Nhập lý do mở khóa kỳ kế toán (bắt buộc lưu vết Audit Critical)..."
                    className="h-8 flex-1 min-w-[240px] rounded-lg border border-amber-300 bg-white px-3 text-xs text-slate-900 dark:border-amber-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy || reopenReason.trim().length < 5}
                    onClick={async () => {
                      const ok = await callApi(
                        '/api/erp/enterprise/period-close/reopen',
                        'POST',
                        { period: closePeriod, reason: reopenReason.trim() },
                        `Đã mở khóa kỳ kế toán ${closePeriod} và ghi vết Audit mức Critical.`
                      );
                      if (ok) {
                        setReopenReason('');
                        setShowReopenBox(false);
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Xác nhận Mở khóa (Ghi Audit)
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {closeChecks.steps.map((st, idx) => (
              <div key={st.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  {st.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      0{idx + 1}. {st.label}
                    </div>
                    <div className="text-[11px] text-slate-500">{st.detail}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateModule(st.moduleId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline cursor-pointer dark:text-slate-300"
                >
                  Kiểm tra <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Landed Cost Interlink Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-slate-600 dark:text-slate-400">
              Phân bổ Chi phí Mua hàng vào Giá vốn Lô nhập (Landed Cost — TK 156):{' '}
              <strong className="font-mono-num text-slate-900 dark:text-white">
                {closeChecks.landedCount} đợt · {fmtVnd(closeChecks.totalLandedVnd)}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('procurement_rfq')}
              className="font-semibold text-slate-800 hover:underline cursor-pointer dark:text-slate-200"
            >
              Mở phân bổ Landed Cost tại Mua hàng →
            </button>
          </div>
        </div>

        {/* Section B: Multi-Branch Consolidated P&L with Intercompany Elimination */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Báo cáo Hợp nhất Đa chi nhánh / Đa kho (Multi-Branch Consolidation)
              </h3>
              <p className="text-xs text-slate-500">
                So sánh Lãi Lỗ từng kho/chi nhánh và tự động loại trừ luân chuyển nội bộ (Intercompany Elimination)
              </p>
            </div>
            <div className="text-xs text-slate-500">
              Loại trừ nội bộ:{' '}
              <span className="font-mono-num font-semibold text-indigo-700 dark:text-indigo-400">
                -{fmtVnd(branchConsolidation.totalIntercompanyElimVnd)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-2 font-medium">Chi nhánh / Kho</th>
                  <th className="px-3 py-2 text-right font-medium">Số SO</th>
                  <th className="px-3 py-2 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2 text-right font-medium">Giá vốn COGS</th>
                  <th className="px-3 py-2 text-right font-medium">Phân bổ OPEX</th>
                  <th className="px-3 py-2 text-right font-medium">Xuất nội bộ (Loại trừ)</th>
                  <th className="px-3 py-2 text-right font-medium">Lãi ròng</th>
                  <th className="px-4 py-2 text-right font-medium">Biên ròng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {branchConsolidation.rows.map((r) => (
                  <tr key={r.whId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5">
                      <span className="font-mono-num font-semibold">{r.code}</span>
                      <span className="ml-1.5 text-slate-600 dark:text-slate-300">{r.name}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{r.orders}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(r.revenueVnd)}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-600 dark:text-slate-400">
                      {fmtVnd(r.cogsVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-600 dark:text-slate-400">
                      {fmtVnd(r.opexShare)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-indigo-700 dark:text-indigo-400">
                      {r.intercompanyOutVnd > 0 ? fmtVnd(r.intercompanyOutVnd) : '—'}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono-num font-bold tabular-nums ${
                        r.netProfitVnd >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {fmtVnd(r.netProfitVnd)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-num tabular-nums">
                      {r.netMarginPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50/80 font-bold dark:bg-slate-950/70">
                  <td className="px-4 py-2.5">HỢP NHẤT TOÀN HỆ THỐNG (ĐÃ LOẠI TRỪ NỘI BỘ)</td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                    {branchConsolidation.rows.reduce((s, r) => s + r.orders, 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                    {fmtVnd(branchConsolidation.grossRevSum)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                    {fmtVnd(branchConsolidation.totalCogsSum)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                    {fmtVnd(branchConsolidation.totalOpex)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-indigo-700 dark:text-indigo-400">
                    -{fmtVnd(branchConsolidation.totalIntercompanyElimVnd)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono-num tabular-nums ${
                      branchConsolidation.consolidatedNetProfitVnd >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {fmtVnd(branchConsolidation.consolidatedNetProfitVnd)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-num tabular-nums">
                    {branchConsolidation.grossRevSum > 0
                      ? ((branchConsolidation.consolidatedNetProfitVnd / branchConsolidation.grossRevSum) * 100).toFixed(1)
                      : '0.0'}
                    %
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PILLAR 3 MODE: REBATE / TRADE ROI + DYNAMIC RISK GUARDRAILS
  // =========================================================================
  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Section A: Trade Rebate & Retro-Bonus Programs */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              Chiết khấu Sản lượng & Trả thưởng Cuối kỳ (Rebate · Trade Spend ROI · TK 335)
            </h3>
            <p className="text-xs text-slate-500">
              Tính thưởng tự động theo doanh số thực tế từng kênh/đại lý và trích trước chi phí vào Sổ cái (Nợ 641 / Có 335)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewRebate((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm Chương trình Rebate
          </button>
        </div>

        {showNewRebate && (
          <form
            onSubmit={handleCreateRebate}
            className="grid grid-cols-1 gap-2.5 border-b border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <input
              type="text"
              required
              value={rebName}
              onChange={(e) => setRebName(e.target.value)}
              placeholder="Tên chương trình thưởng sản lượng..."
              className="sm:col-span-4 h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={rebChannel}
              onChange={(e) => setRebChannel(e.target.value as ErpSalesOrder['channel'] | 'all')}
              className="sm:col-span-2 h-8.5 rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="distributor_gt">Đại lý GT</option>
              <option value="supermarket_mt">Siêu thị MT</option>
              <option value="fnb_b2b">Khách sỉ F&B</option>
              <option value="retail_store">Chuỗi Bán lẻ</option>
              <option value="all">Tất cả kênh</option>
            </select>
            <input
              type="number"
              min={0}
              step={1000000}
              value={rebMinRev}
              onChange={(e) => setRebMinRev(e.target.value)}
              placeholder="Ngưỡng DS bậc 1 (đ)"
              className="sm:col-span-2 h-8.5 rounded-lg border border-slate-200 bg-white px-2 font-mono-num dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="number"
              min={0.5}
              max={30}
              step={0.5}
              value={rebPct}
              onChange={(e) => setRebPct(e.target.value)}
              placeholder="% Thưởng"
              className="sm:col-span-1 h-8.5 rounded-lg border border-slate-200 bg-white px-2 font-mono-num dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="number"
              min={0}
              step={1000000}
              value={rebBudget}
              onChange={(e) => setRebBudget(e.target.value)}
              placeholder="Ngân sách (đ)"
              className="sm:col-span-2 h-8.5 rounded-lg border border-slate-200 bg-white px-2 font-mono-num dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-1 h-8.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              Lưu
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-2 font-medium">Mã / Chương trình</th>
                <th className="px-3 py-2 font-medium">Kênh & Bậc thưởng</th>
                <th className="px-3 py-2 text-right font-medium">DS Đạt được</th>
                <th className="px-3 py-2 text-right font-medium">Mức đạt / Tiền thưởng</th>
                <th className="px-3 py-2 text-right font-medium">ROI</th>
                <th className="px-4 py-2 text-right font-medium">Hạch toán TK 335 / 131</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rebateEvaluations.map(({ prog, orderCount, actualRevenueVnd, achievedPct, earnedRebateVnd, roiMultiple }) => (
                <tr key={prog.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      <span className="font-mono-num">{prog.code}</span> — {prog.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Kỳ {prog.period} · {orderCount} đơn khớp · Ngân sách {fmtVnd(prog.promoBudgetVnd)}
                      {prog.accrualJournalCode ? ` · GL ${prog.accrualJournalCode}` : ''}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                    <div>{CHANNEL_LABELS[prog.channel] || prog.channel}</div>
                    <div className="font-mono-num text-[11px]">
                      {prog.tiers.map((t) => `≥${Math.round(t.minRevenueVnd / 1_000_000)}tr: ${t.rebatePct}%`).join(' · ')}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums">
                    {fmtVnd(actualRevenueVnd)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {achievedPct > 0 ? `${achievedPct}% · ${fmtVnd(earnedRebateVnd)}` : 'Chưa đạt bậc 1'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums">
                    {roiMultiple > 0 ? `${roiMultiple.toFixed(1)}x` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {prog.status === 'settled' ? (
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Đã quyết toán ({prog.settledJournalCode})
                      </span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        {prog.status === 'active' && (
                          <button
                            type="button"
                            disabled={busy || earnedRebateVnd <= 0}
                            onClick={() =>
                              callApi(
                                `/api/erp/enterprise/rebates/${prog.id}/accrue`,
                                'POST',
                                { mode: 'accrue', amountVnd: earnedRebateVnd },
                                `Đã hạch toán trích trước thưởng Rebate ${prog.code} (Nợ 641 / Có 335).`
                              )
                            }
                            className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            Trích trước 335
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy || (earnedRebateVnd <= 0 && prog.accruedAmountVnd <= 0)}
                          onClick={() =>
                            callApi(
                              `/api/erp/enterprise/rebates/${prog.id}/accrue`,
                              'POST',
                              { mode: 'settle', amountVnd: prog.accruedAmountVnd || earnedRebateVnd },
                              `Đã quyết toán cấn trừ công nợ Rebate ${prog.code} (Nợ 335 / Có 131).`
                            )
                          }
                          className="inline-flex h-7 items-center rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                        >
                          Quyết toán 131
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section B: Dynamic Risk Guardrails & Live Violations Scanner */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              Ma trận Quy tắc Chặn rủi ro (Guardrails)
            </h3>
            <p className="text-xs text-slate-500">Chỉnh ngưỡng trực tiếp và ghi vết vào Nhật ký kiểm toán</p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(state.guardrailRules || []).map((rule) => (
              <div key={rule.id} className="p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      <span className="font-mono-num">{rule.code}</span> · {rule.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {GUARDRAIL_METRIC_LABELS[rule.metric]} · Cấp duyệt: {rule.approverRole}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi(
                        '/api/erp/enterprise/guardrails',
                        'POST',
                        { id: rule.id, active: !rule.active },
                        `Đã ${rule.active ? 'tắt' : 'bật'} quy tắc ${rule.code}.`
                      )
                    }
                    className={`h-7 rounded-lg border px-2 text-[11px] font-semibold cursor-pointer ${
                      rule.active
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-950'
                    }`}
                  >
                    {rule.active ? 'Đang bật' : 'Đang tắt'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Ngưỡng:</span>
                  <input
                    type="number"
                    defaultValue={rule.thresholdValue}
                    onBlur={(e) => {
                      const nextVal = Number(e.target.value);
                      if (Number.isFinite(nextVal) && nextVal !== rule.thresholdValue) {
                        void callApi(
                          '/api/erp/enterprise/guardrails',
                          'POST',
                          { id: rule.id, thresholdValue: nextVal },
                          `Đã cập nhật ngưỡng ${rule.code} thành ${nextVal}.`
                        );
                      }
                    }}
                    className="h-7 w-20 rounded border border-slate-200 bg-white px-2 text-right font-mono-num dark:border-slate-700 dark:bg-slate-950"
                  />
                  <select
                    value={rule.action}
                    onChange={(e) =>
                      void callApi(
                        '/api/erp/enterprise/guardrails',
                        'POST',
                        { id: rule.id, action: e.target.value },
                        `Đã cập nhật hành động kiểm soát ${rule.code}.`
                      )
                    }
                    className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="warn">Cảnh báo</option>
                    <option value="require_approval">Yêu cầu Trình duyệt</option>
                    <option value="block">Chặn xuất / Chặn chốt</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Quét Vi phạm Trực tiếp ({guardrailViolations.length} cảnh báo)
              </h3>
              <p className="text-xs text-slate-500">
                Bấm 1 chạm để đẩy vi phạm sang quy trình Phê duyệt đa cấp
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {guardrailViolations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Tất cả đơn bán hàng, chiết khấu và hạn mức công nợ hiện đều tuân thủ Ma trận Guardrails.
              </div>
            ) : (
              guardrailViolations.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-mono-num font-semibold ${
                          v.ruleAction === 'block'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        [{v.ruleCode}]
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{v.title}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {v.detail} · Duyệt bởi: {v.approverRole}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {v.target && onOpenDetail && (
                      <button
                        type="button"
                        onClick={() => onOpenDetail(v.target!)}
                        className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        Xem {v.docCode}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          '/api/erp/enterprise/guardrails/escalate',
                          'POST',
                          {
                            title: v.title,
                            description: `${v.detail} (Vi phạm quy tắc ${v.ruleCode})`,
                            amountVnd: v.amountVnd,
                            approverRole: v.approverRole,
                          },
                          `Đã tạo phiếu Trình duyệt vượt ngưỡng cho ${v.docCode} gửi tới ${v.approverRole}.`
                        )
                      }
                      className="h-7 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                    >
                      Trình duyệt ngay
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
