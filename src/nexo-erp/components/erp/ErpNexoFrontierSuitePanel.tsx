import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Flame,
  GitBranch,
  Landmark,
  Leaf,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { NexoFrontierState } from '../../types/nexoFrontier';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  FrontierConsolidationWhatIfTab,
  FrontierCopilotOcrTab,
  FrontierDemandHeatmapTab,
  FrontierProcessMiningTab,
} from './NexoFrontierGroup1Tabs';
import {
  FrontierFraudMobileTab,
  FrontierSmartBankTab,
  FrontierTraceabilityEsgTab,
} from './NexoFrontierGroup2Tabs';

type FrontierTabId =
  | 'copilot_ocr'
  | 'process_mining'
  | 'consolidation_whatif'
  | 'demand_heatmap'
  | 'traceability_esg'
  | 'smart_bank'
  | 'fraud_mobile';

const FRONTIER_TABS: Array<{
  id: FrontierTabId;
  code: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'copilot_ocr', code: '01', label: 'AI Copilot & OCR', icon: Sparkles },
  { id: 'process_mining', code: '02', label: 'Process Mining', icon: GitBranch },
  { id: 'consolidation_whatif', code: '03', label: 'Hợp nhất & What-If', icon: Building2 },
  { id: 'demand_heatmap', code: '04', label: 'Dự báo & Bản đồ Kho', icon: Flame },
  { id: 'traceability_esg', code: '05', label: 'QR Passport & ESG', icon: Leaf },
  { id: 'smart_bank', code: '06', label: 'Ngân hàng & Chiết khấu', icon: Landmark },
  { id: 'fraud_mobile', code: '07', label: 'Chống Gian lận & Duyệt Mobile', icon: ShieldAlert },
];

export const ErpNexoFrontierSuitePanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<FrontierTabId>('copilot_ocr');
  const [state, setState] = useState<NexoFrontierState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/nexo-frontier/state');
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: NexoFrontierState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setNotice({ type: 'error', text: data?.error || errorText || 'Không tải được dữ liệu NEXO Frontier.' });
      } else {
        setState(data.state);
      }
    } catch {
      setNotice({ type: 'error', text: 'Lỗi kết nối máy chủ khi tải NEXO Frontier.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleApiCall = useCallback(
    async (
      url: string,
      body?: Record<string, unknown>,
      method: 'POST' | 'PATCH' | 'DELETE' = 'POST',
      successMessage?: string
    ): Promise<boolean> => {
      setBusyKey(url);
      setNotice(null);
      try {
        const res = await memberAuthFetch(url, {
          method,
          headers: body ? { 'Content-Type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        const { data, errorText } = await safeReadApiJson<{
          ok?: boolean;
          state?: NexoFrontierState;
          error?: string;
        }>(res);
        if (!res.ok || !data?.ok) {
          setNotice({
            type: 'error',
            text: data?.error || errorText || 'Thao tác chưa hoàn tất. Vui lòng thử lại.',
          });
          return false;
        }
        if (data.state) setState(data.state);
        if (successMessage) setNotice({ type: 'ok', text: successMessage });
        return true;
      } catch {
        setNotice({ type: 'error', text: 'Không thể kết nối máy chủ NEXO.' });
        return false;
      } finally {
        setBusyKey(null);
      }
    },
    []
  );

  if (loading && !state) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 flex items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
        <span>Đang khởi tạo Trung tâm Trí tuệ NEXO Frontier 2026+...</span>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-6 flex items-center justify-between gap-4">
        <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {notice?.text || 'Chưa tải được dữ liệu NEXO Frontier.'}
        </div>
        <button
          type="button"
          onClick={() => void loadState()}
          className="h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const openFraudCount = state.fraudAlerts.filter((f) => f.status === 'open').length;
  const openBottlenecks = state.processBottlenecks.filter((b) => b.status === 'open').length;
  const pendingDrafts = state.copilotDrafts.filter((d) => d.status === 'draft_waiting_approval').length;
  const pendingBank = state.bankReconciliations.filter((b) => b.status === 'suggested').length;

  return (
    <div className="space-y-5">
      {/* Executive Obsidian Header */}
      <div className="rounded-2xl border border-slate-900 bg-[#060B14] text-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>NEXO FRONTIER 2026+ · NEXT-GEN AUTONOMOUS ERP</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              7 Hệ thống Quản trị Tối tân: AI Copilot, Process Mining, Digital Twin &amp; Fraud Shield
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Vượt chuẩn ERP truyền thống với tác nhân AI thực thi Human-in-the-Loop, X-quang điểm nghẽn quy trình,
              hợp nhất đa pháp nhân, bản đồ nhiệt kho, QR Passport ESG và lá chắn chống gian lận thời gian thực.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadState()}
            className="h-9 px-3.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới dữ liệu</span>
          </button>
        </div>

        {/* Live Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Bản nháp AI Copilot chờ duyệt</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-indigo-400">{pendingDrafts} bản nháp</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Điểm nghẽn O2C / P2P</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-400">{openBottlenecks} đang mở</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Lệnh Sao kê Ngân hàng chờ khớp</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-400">{pendingBank} giao dịch</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Cảnh báo Fraud Shield</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-rose-400">{openFraudCount} rủi ro mở</div>
          </div>
        </div>

        {/* 7-Module Tab Bar */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {FRONTIER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-900/80 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span className="font-mono opacity-70">{tab.code}</span>
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status Notice Banner */}
      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Active Tab Body */}
      {activeTab === 'copilot_ocr' && (
        <FrontierCopilotOcrTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'process_mining' && (
        <FrontierProcessMiningTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'consolidation_whatif' && (
        <FrontierConsolidationWhatIfTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'demand_heatmap' && (
        <FrontierDemandHeatmapTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'traceability_esg' && (
        <FrontierTraceabilityEsgTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'smart_bank' && (
        <FrontierSmartBankTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'fraud_mobile' && (
        <FrontierFraudMobileTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
    </div>
  );
};
