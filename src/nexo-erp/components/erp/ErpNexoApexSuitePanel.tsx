import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Mic,
  RefreshCw,
  Shield,
  Sparkles,
  Tag,
  Truck,
  XCircle,
} from 'lucide-react';
import type { NexoApexState } from '../../types/nexoApex';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  ApexDynamicPricingTab,
  ApexVisionIotTab,
  ApexVoiceMultiAgentTab,
} from './NexoApexGroup1Tabs';
import { ApexAbacSandboxTab, ApexEdiContractTab } from './NexoApexGroup2Tabs';

type ApexTabId = 'voice_agents' | 'dynamic_pricing' | 'vision_iot' | 'edi_contracts' | 'abac_sandbox';

const APEX_TABS: Array<{
  id: ApexTabId;
  code: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'voice_agents', code: 'A1', label: 'Phòng Giọng nói & Multi-Agent', icon: Mic },
  { id: 'dynamic_pricing', code: 'A2', label: 'Định giá Động AI & FEFO', icon: Tag },
  { id: 'vision_iot', code: 'A3', label: 'AI Chấm Kệ DMS & IoT', icon: Camera },
  { id: 'edi_contracts', code: 'A4', label: 'EDI / ASN & Đàm phán HĐ', icon: Truck },
  { id: 'abac_sandbox', code: 'A5', label: 'Zero-Trust ABAC & Sandbox', icon: Shield },
];

export const ErpNexoApexSuitePanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ApexTabId>('voice_agents');
  const [state, setState] = useState<NexoApexState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/nexo-apex/state');
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: NexoApexState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setNotice({ type: 'error', text: data?.error || errorText || 'Không tải được dữ liệu NEXO Apex 2027+.' });
      } else {
        setState(data.state);
      }
    } catch {
      setNotice({ type: 'error', text: 'Lỗi kết nối máy chủ khi tải NEXO Apex 2027+.' });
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
          state?: NexoApexState;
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
        <span>Đang khởi tạo 5 Hệ thống NEXO Apex 2027+...</span>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-6 flex items-center justify-between gap-4">
        <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {notice?.text || 'Chưa tải được dữ liệu NEXO Apex.'}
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

  const pendingVoice = state.voiceSessions.filter((v) => v.status === 'awaiting_confirmation').length;
  const iotAlerts = state.iotAssets.filter((a) => a.status === 'critical' || a.status === 'warning').length;
  const inboundAsns = state.ediShipments.filter((s) => s.status !== 'received_wms').length;
  const activeSandboxes = state.sandboxBranches.filter((b) => b.status === 'active_testing').length;

  return (
    <div className="space-y-5">
      {/* Executive Obsidian Header */}
      <div className="rounded-2xl border border-slate-900 bg-[#060B14] text-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-cyan-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>NEXO APEX 2027+ · BEYOND-FRONTIER AUTONOMOUS ERP</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              5 Hệ thống Đột phá Thế hệ Mới: Voice Multi-Agent, AI Pricing, Vision/IoT, EDI &amp; Zero-Trust Sandbox
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Lớp tự động hóa thông minh NEXO Apex Enterprise: điều hành bằng giọng nói,
              tối ưu giá bán theo co giãn cầu &amp; FEFO, AI Camera chấm kệ DMS, cảm biến IoT dự báo hỏng máy, cổng ASN mã kiện
              và phân quyền động Zero-Trust ABAC kèm bản sao Sandbox 1 chạm.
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
            <div className="text-[11px] text-slate-400">Chuỗi Multi-Agent chờ duyệt</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-cyan-400">{pendingVoice} phiên</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Cảnh báo Thiết bị IoT</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-rose-400">{iotAlerts} thiết bị</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Phiếu ASN NCC đang về kho</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-400">{inboundAsns} chuyến</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Nhánh Sandbox thử nghiệm</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-violet-400">{activeSandboxes} nhánh</div>
          </div>
        </div>

        {/* 5-Module Tab Bar */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {APEX_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-900/80 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span className="font-mono opacity-75">{tab.code}</span>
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
      {activeTab === 'voice_agents' && (
        <ApexVoiceMultiAgentTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'dynamic_pricing' && (
        <ApexDynamicPricingTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'vision_iot' && (
        <ApexVisionIotTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'edi_contracts' && (
        <ApexEdiContractTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'abac_sandbox' && (
        <ApexAbacSandboxTab
          state={state}
          busyKey={busyKey}
          onApiCall={handleApiCall}
          onStatePatch={setState}
        />
      )}
    </div>
  );
};
