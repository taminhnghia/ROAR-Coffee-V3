import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Coins,
  Factory,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Workflow,
} from 'lucide-react';
import type { NexoTier1State } from '../../types/nexoTier1';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { CompactTabBar } from '../ui/CompactTabBar';
import {
  Tier1BudgetAssetFxTab,
  Tier1NoCodeStudioTab,
  Tier1ProcurementTab,
} from './NexoTier1Group1Tabs';
import {
  Tier1EcommerceApiTab,
  Tier1RecurringProjectsTab,
  Tier1ShopFloorMrpTab,
} from './NexoTier1Group2Tabs';

type Tier1TabId =
  | 'procurement_3way'
  | 'budget_asset_fx'
  | 'nocode_studio'
  | 'shopfloor_mrp'
  | 'ecommerce_api'
  | 'recurring_projects';

const fmtShortVnd = (n: number) => {
  if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (Math.abs(n) >= 1_000_000) return `${Math.round(n / 1_000_000)} tr`;
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
};

export const ErpNexoTier1SuitePanel: React.FC = () => {
  const [tab, setTab] = useState<Tier1TabId>('procurement_3way');
  const [state, setState] = useState<NexoTier1State | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/nexo-tier1/state');
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        state?: NexoTier1State;
        error?: string;
      }>(res);
      if (res.ok && data?.state) {
        setState(data.state);
      } else {
        setNotice({
          type: 'err',
          text: data?.error || errorText || 'Không thể tải dữ liệu NEXO Tier-1 ERP.',
        });
      }
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ NEXO Tier-1 ERP.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleApiPost = useCallback(
    async (
      url: string,
      payload?: Record<string, unknown>,
      method: 'POST' | 'PATCH' | 'DELETE' = 'POST',
      okMsg?: string
    ): Promise<Record<string, unknown> | void> => {
      setBusy(true);
      setNotice(null);
      try {
        const res = await memberAuthFetch(url, {
          method,
          ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
        });
        const { data, errorText } = await safeReadApiJson<
          { ok?: boolean; state?: NexoTier1State; error?: string } & Record<string, unknown>
        >(res);
        if (!res.ok || !data?.state) {
          setNotice({ type: 'err', text: data?.error || errorText || 'Thao tác không thành công.' });
          return;
        }
        setState(data.state);
        if (okMsg) setNotice({ type: 'ok', text: okMsg });
        return data;
      } catch {
        setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ.' });
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const kpis = useMemo(() => {
    if (!state) return null;
    const blocked3Way = state.threeWayMatches.filter((m) => m.status === 'blocked_variance').length;
    const avgOee =
      state.workCenters.length > 0
        ? (state.workCenters.reduce((s, w) => s + w.oeePct, 0) / state.workCenters.length).toFixed(1)
        : '0';
    const pendingSettleVnd = state.marketplaceSettlements
      .filter((s) => s.status !== 'reconciled')
      .reduce((sum, s) => sum + s.netPayoutVnd, 0);
    const activeMrrVnd = state.recurringContracts.reduce((sum, c) => {
      if (c.billingCycle === 'monthly') return sum + c.amountVnd;
      if (c.billingCycle === 'quarterly') return sum + c.amountVnd / 3;
      return sum + c.amountVnd / 12;
    }, 0);
    return { blocked3Way, avgOee, pendingSettleVnd, activeMrrVnd };
  }, [state]);

  if (loading || !state || !kpis) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
        <span>Đang tải 6 phân hệ NEXO Tier-1 Enterprise ERP...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold text-slate-500">3-Way Match đang khóa chi</div>
          <div className="mt-1 font-display font-mono-num tabular-nums text-2xl font-extrabold text-rose-600 dark:text-rose-400">
            {kpis.blocked3Way} hồ sơ
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Chống thất thoát mua hàng</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Hiệu suất Xưởng OEE TB</div>
          <div className="mt-1 font-display font-mono-num tabular-nums text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {kpis.avgOee}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{state.workCenters.length} dây chuyền sản xuất</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Tiền sàn TMĐT chờ khớp</div>
          <div className="mt-1 font-display font-mono-num tabular-nums text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {fmtShortVnd(kpis.pendingSettleVnd)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Shopee · TikTok · COD</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold text-slate-500">Doanh thu Định kỳ (MRR)</div>
          <div className="mt-1 font-display font-mono-num tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            {fmtShortVnd(kpis.activeMrrVnd)}/th
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{state.recurringContracts.length} hợp đồng đang chạy</div>
        </div>
      </div>

      {/* Feedback Banner */}
      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* 6 Tier-1 Module Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CompactTabBar<Tier1TabId>
          variant="underline"
          activeId={tab}
          onChange={setTab}
          items={[
            {
              id: 'procurement_3way',
              label: '3-Way Match, RFQ & OTIF',
              shortLabel: '3-Way & RFQ',
              icon: ShieldCheck,
              count: state.threeWayMatches.filter((m) => m.status === 'blocked_variance').length,
            },
            {
              id: 'budget_asset_fx',
              label: 'Ngân sách, TSCĐ & Tỷ giá FX',
              shortLabel: 'Ngân sách & FX',
              icon: Coins,
            },
            {
              id: 'nocode_studio',
              label: 'No-Code Rules & Custom Fields',
              shortLabel: 'No-Code Studio',
              icon: Workflow,
              count: state.workflowRules.filter((w) => w.active).length,
            },
            {
              id: 'shopfloor_mrp',
              label: 'Xưởng MRP II & OEE',
              shortLabel: 'Xưởng & OEE',
              icon: Factory,
              count: state.shopFloorOps.filter((o) => o.status === 'running').length,
            },
            {
              id: 'ecommerce_api',
              label: 'Sàn TMĐT/COD & Open API',
              shortLabel: 'TMĐT & API',
              icon: ShoppingBag,
              count: state.marketplaceSettlements.filter((s) => s.status !== 'reconciled').length,
            },
            {
              id: 'recurring_projects',
              label: 'Hợp đồng Định kỳ & Dự án P&L',
              shortLabel: 'Định kỳ & Dự án',
              icon: Briefcase,
            },
          ]}
        />
        <button
          type="button"
          onClick={loadState}
          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {/* Active Tier-1 Tab */}
      {tab === 'procurement_3way' && (
        <Tier1ProcurementTab state={state} busy={busy} onApiPost={handleApiPost} />
      )}
      {tab === 'budget_asset_fx' && (
        <Tier1BudgetAssetFxTab state={state} busy={busy} onApiPost={handleApiPost} />
      )}
      {tab === 'nocode_studio' && (
        <Tier1NoCodeStudioTab state={state} busy={busy} onApiPost={handleApiPost} />
      )}
      {tab === 'shopfloor_mrp' && (
        <Tier1ShopFloorMrpTab state={state} busy={busy} onApiPost={handleApiPost} />
      )}
      {tab === 'ecommerce_api' && (
        <Tier1EcommerceApiTab state={state} busy={busy} onApiPost={handleApiPost} />
      )}
      {tab === 'recurring_projects' && (
        <Tier1RecurringProjectsTab state={state} busy={busy} onApiPost={handleApiPost} />
      )}
    </div>
  );
};

export default ErpNexoTier1SuitePanel;
