import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Gavel,
  Loader2,
  Lock,
  Navigation,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { NexoHorizonState } from '../../types/nexoHorizon';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { HorizonFranchiseSplitTab, HorizonVrpFleetTab } from './NexoHorizonGroup1Tabs';
import { HorizonInvestorAuditTab, HorizonReverseAuctionTab } from './NexoHorizonGroup2Tabs';

type HorizonTabId = 'franchise_split' | 'vrp_fleet' | 'reverse_auction' | 'investor_audit';

const HORIZON_TABS: Array<{
  id: HorizonTabId;
  code: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'franchise_split', code: 'H1', label: 'Chia Doanh thu Nhượng quyền', icon: Coins },
  { id: 'vrp_fleet', code: 'H2', label: 'Định tuyến VRP & Ghép chuyến', icon: Navigation },
  { id: 'reverse_auction', code: 'H3', label: 'Sàn Đấu giá Ngược NCC', icon: Gavel },
  { id: 'investor_audit', code: 'H4', label: 'Cổng Cổ đông & Kiểm toán', icon: Lock },
];

interface ErpNexoHorizonSuitePanelProps {
  onPreviewInvestorRoom?: (accessToken: string) => void;
}

export const ErpNexoHorizonSuitePanel: React.FC<ErpNexoHorizonSuitePanelProps> = ({
  onPreviewInvestorRoom,
}) => {
  const [activeTab, setActiveTab] = useState<HorizonTabId>('franchise_split');
  const [state, setState] = useState<NexoHorizonState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/nexo-horizon/state');
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: NexoHorizonState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setNotice({ type: 'error', text: data?.error || errorText || 'Không tải được dữ liệu NEXO Horizon.' });
      } else {
        setState(data.state);
      }
    } catch {
      setNotice({ type: 'error', text: 'Lỗi kết nối máy chủ khi tải NEXO Horizon.' });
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
          state?: NexoHorizonState;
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
        <span>Đang khởi tạo 4 Hệ thống Mở rộng Chuỗi &amp; Vốn NEXO Horizon...</span>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-6 flex items-center justify-between gap-4">
        <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {notice?.text || 'Chưa tải được dữ liệu NEXO Horizon.'}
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

  const pendingFranchise = state.franchiseContracts.filter((c) => c.status !== 'settled').length;
  const liveAuctions = state.reverseAuctions.filter((a) => a.status === 'live').length;
  const activeRooms = state.investorRooms.filter((r) => r.active).length;
  const avgFuelSave =
    state.vrpRoutes.length > 0
      ? (state.vrpRoutes.reduce((acc, r) => acc + r.fuelSavedPct, 0) / state.vrpRoutes.length).toFixed(1)
      : '0';

  return (
    <div className="space-y-5">
      {/* Executive Obsidian Header */}
      <div className="rounded-2xl border border-slate-900 bg-[#060B14] text-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-amber-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>NEXO HORIZON 2028+ · SCALE, FLEET, AUCTION &amp; CAPITAL ROOM</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              4 Hệ thống Mở rộng Chuỗi &amp; Vốn: Smart Nhượng quyền, AI VRP Đội xe, Đấu giá Ngược &amp; Cổng Cổ đông
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Tự động hóa chia doanh thu nhượng quyền &amp; đối soát VietQR theo ngày, ghép chuyến giao hàng VRP tiết kiệm
              nhiên liệu, tổ chức sàn đấu giá ngược chốt giá đáy nguyên liệu và chia sẻ cổng báo cáo kiểm toán có mật khẩu cho cổ đông &amp; ngân hàng.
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

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">HĐ Nhượng quyền chờ đối soát QR</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-400">{pendingFranchise} điểm bán</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">AI VRP Tiết kiệm Nhiên liệu</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-sky-400">-{avgFuelSave}% km</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Phiên Đấu giá Ngược đang mở</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-400">{liveAuctions} phiên</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-400">Cổng Cổ đông / Ngân hàng đang bật</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-violet-400">{activeRooms} liên kết</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {HORIZON_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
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

      {activeTab === 'franchise_split' && (
        <HorizonFranchiseSplitTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'vrp_fleet' && (
        <HorizonVrpFleetTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'reverse_auction' && (
        <HorizonReverseAuctionTab state={state} busyKey={busyKey} onApiCall={handleApiCall} />
      )}
      {activeTab === 'investor_audit' && (
        <HorizonInvestorAuditTab
          state={state}
          busyKey={busyKey}
          onApiCall={handleApiCall}
          onPreviewInvestorRoom={onPreviewInvestorRoom}
        />
      )}
    </div>
  );
};
