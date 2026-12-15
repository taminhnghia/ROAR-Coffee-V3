import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Camera,
  CheckCircle2,
  Cpu,
  Flame,
  Loader2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Tag,
  Thermometer,
  TrendingUp,
  Volume2,
  Wrench,
  XCircle,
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
import type { NexoApexState } from '../../types/nexoApex';
import { speakReminderDetailed } from '../../utils/voiceAndPush';

export type ApexApiCaller = (
  url: string,
  body?: Record<string, unknown>,
  method?: 'POST' | 'PATCH' | 'DELETE',
  successMessage?: string
) => Promise<boolean>;

interface ApexTabProps {
  state: NexoApexState;
  busyKey: string | null;
  onApiCall: ApexApiCaller;
}

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

const VOICE_PRESETS = [
  'Kiểm tra tồn kho cận date FEFO dưới 15 ngày, đề xuất combo khung giờ vàng và rà soát cảnh báo thiết bị IoT kho lạnh',
  'Phân tích biên lãi nhóm đồ uống trên GrabFood/ShopeeFood và lập chuỗi tác nhân tối ưu giá + giữ khách đại lý',
  'Tổng hợp các phiếu ASN nhà cung cấp sắp về cửa dock hôm nay và đối chiếu rủi ro trưng bày kệ DMS tại Thủ Đức',
];

const DOMAIN_BADGE: Record<string, { label: string; cls: string }> = {
  finance: { label: 'Finance Agent', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  inventory: { label: 'WMS / FEFO Agent', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  dms_sales: { label: 'DMS / CRM Agent', cls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' },
  risk_compliance: { label: 'Risk Shield Agent', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
};

/* ============================================================================
 * TAB 01: VOICE-FIRST EXECUTIVE LIVE ROOM & AUTONOMOUS MULTI-AGENT OPS
 * ============================================================================ */
export const ApexVoiceMultiAgentTab: React.FC<ApexTabProps> = ({ state, busyKey, onApiCall }) => {
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [micNote, setMicNote] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const speakVietnamese = (text: string) => {
    if (!text) return;
    void speakReminderDetailed(text, 'vi');
  };

  const toggleMicrophone = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRecCtor =
      typeof window !== 'undefined'
        ? (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
            .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition
        : undefined;

    if (!SpeechRecCtor) {
      setMicNote('Trình duyệt hiện tại chưa hỗ trợ Web Speech API. Bạn vẫn có thể gõ hoặc chọn lệnh mẫu bên dưới.');
      return;
    }

    setMicNote(null);
    const rec = new SpeechRecCtor() as {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.lang = 'vi-VN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const combined = Array.from(ev.results)
        .map((r) => r[0]?.transcript || '')
        .join(' ')
        .trim();
      if (combined) setTranscript(combined);
    };
    rec.onerror = () => {
      setListening(false);
      setMicNote('Không thu được micro — kiểm tra quyền micro trên trình duyệt hoặc nhập lệnh trực tiếp.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleRunOrchestrator = async (mode: 'voice' | 'text' = 'text') => {
    const clean = transcript.trim();
    if (!clean) return;
    const ok = await onApiCall(
      '/api/nexo-apex/voice-agent/run',
      { transcript: clean, inputMode: mode },
      'POST',
      'Multi-Agent Orchestrator đã phân tích dữ liệu thực tế & lập chuỗi tác vụ chờ xác nhận.'
    );
    if (ok) {
      setTranscript('');
    }
  };

  const running = busyKey === '/api/nexo-apex/voice-agent/run';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Voice Live Console */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Bot className="w-3.5 h-3.5" />
              <span>NEXO VOICE LIVE / MULTI-AGENT OPS</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Phòng Điều hành Giọng nói Trực tiếp
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAutoSpeak((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
              autoSpeak
                ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{autoSpeak ? 'Đọc báo cáo: Bật' : 'Đọc báo cáo: Tắt'}</span>
          </button>
        </div>

        {/* Big Mic Trigger */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 flex items-center gap-4">
          <button
            type="button"
            onClick={toggleMicrophone}
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-lg ${
              listening
                ? 'bg-rose-600 text-white animate-pulse shadow-rose-500/30'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/25'
            }`}
            aria-label="Bật/tắt micro giọng nói"
          >
            {listening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white">
              {listening ? 'Đang lắng nghe lệnh điều hành tiếng Việt...' : 'Nhấn Micro để nói lệnh trực tiếp'}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Hệ thống tự tách lệnh thành chuỗi tác nhân phối hợp: Tài chính · Kho FEFO · DMS · Chống rủi ro.
            </p>
          </div>
        </div>

        {micNote && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
            {micNote}
          </div>
        )}

        <textarea
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Ví dụ: Rà soát các lô sữa cận date FEFO, mở combo khung giờ vàng và khóa công nợ đại lý quá hạn >15 ngày..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Lệnh điều hành mẫu 1 chạm:</div>
          <div className="space-y-1.5">
            {VOICE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTranscript(preset)}
                className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                “{preset}”
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={running || !transcript.trim()}
          onClick={() => void handleRunOrchestrator(listening ? 'voice' : 'text')}
          className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{running ? 'Multi-Agent đang phối hợp phân tích...' : 'Kích hoạt Chuỗi Multi-Agent AI'}</span>
        </button>
      </div>

      {/* Right: Multi-Agent Execution Feed */}
      <div className="lg:col-span-7 space-y-4">
        {state.voiceSessions.map((session) => (
          <div
            key={session.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                  <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold">
                    {session.inputMode === 'voice' ? 'VOICE LIVE' : 'COMMAND'}
                  </span>
                  <span>Tin cậy {session.confidencePct}%</span>
                  <span>·</span>
                  <span>{session.createdBy}</span>
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  “{session.transcript}”
                </div>
              </div>
              <button
                type="button"
                onClick={() => speakVietnamese(session.spokenBriefing)}
                className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                <span>Nghe tóm tắt</span>
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {session.executiveReply}
            </div>

            {/* Sub-Agent Steps */}
            <div className="space-y-2">
              {session.steps.map((step, idx) => {
                const badge = DOMAIN_BADGE[step.domain] || DOMAIN_BADGE.inventory;
                return (
                  <div
                    key={step.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-mono font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                            {step.agentName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">→ {step.targetSystem}</span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300">{step.actionSummary}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                        {step.estimatedImpactVnd > 0 ? fmtVnd(step.estimatedImpactVnd) : 'Tự động hóa'}
                      </div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        {step.status === 'executed' ? 'Đã chạy' : step.status === 'cancelled' ? 'Đã hủy' : 'Chờ duyệt'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Action Bar */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Tổng tác động ước tính:{' '}
                <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                  {fmtVnd(session.totalImpactVnd)}
                </span>
              </div>
              {session.status === 'awaiting_confirmation' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `/api/nexo-apex/voice-agent/${session.id}/action`}
                    onClick={() =>
                      void onApiCall(
                        `/api/nexo-apex/voice-agent/${session.id}/action`,
                        { action: 'cancel' },
                        'POST',
                        'Đã hủy chuỗi tác nhân chờ duyệt.'
                      )
                    }
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Hủy</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `/api/nexo-apex/voice-agent/${session.id}/action`}
                    onClick={() => {
                      if (autoSpeak) speakVietnamese('Đã phê duyệt và kích hoạt toàn bộ chuỗi tác nhân AI.');
                      void onApiCall(
                        `/api/nexo-apex/voice-agent/${session.id}/action`,
                        { action: 'execute' },
                        'POST',
                        'Đã thực thi đồng bộ chuỗi Multi-Agent trên toàn hệ thống NEXO!'
                      );
                    }}
                    className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Phê duyệt &amp; Thực thi tất cả</span>
                  </button>
                </div>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${
                    session.status === 'executed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{session.status === 'executed' ? 'Đã thực thi tự động' : 'Đã hủy bỏ'}</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB 02: DYNAMIC AI PRICING & PROMOTION ELASTICITY ENGINE
 * ============================================================================ */
export const ApexDynamicPricingTab: React.FC<ApexTabProps> = ({ state, busyKey, onApiCall }) => {
  const [marginFloor, setMarginFloor] = useState(22);
  const [fefoMode, setFefoMode] = useState<'conservative' | 'balanced' | 'aggressive'>('balanced');

  const chartData = useMemo(
    () =>
      state.dynamicPrices.map((p) => ({
        sku: p.sku.replace('SKU-', ''),
        currentK: Math.round(p.currentPriceVnd / 1000),
        aiK: Math.round(p.recommendedPriceVnd / 1000),
        liftM: Number((p.projectedRevenueLiftVnd / 1_000_000).toFixed(1)),
      })),
    [state.dynamicPrices]
  );

  const totalLiftVnd = state.dynamicPrices.reduce((acc, p) => acc + p.projectedRevenueLiftVnd, 0);
  const busyRecalc = busyKey === '/api/nexo-apex/pricing/recalculate';

  return (
    <div className="space-y-5">
      {/* Control Strip + Elasticity Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Tag className="w-3.5 h-3.5" />
              <span>NEXO RETAIL / AI ELASTICITY ENGINE</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Tối ưu Giá Động &amp; Xả Lô Cận Date FEFO
            </h3>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-600 dark:text-slate-300">Sàn biên lợi nhuận tối thiểu</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">{marginFloor}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={45}
                value={marginFloor}
                onChange={(e) => setMarginFloor(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </label>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">Chiến lược đẩy lô FEFO cận date</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'conservative', label: 'Giữ biên' },
                  { id: 'balanced', label: 'Cân bằng' },
                  { id: 'aggressive', label: 'Xả nhanh' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFefoMode(opt.id as 'conservative' | 'balanced' | 'aggressive')}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      fefoMode === opt.id
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white border-transparent'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Tổng doanh thu tăng thêm dự kiến
            </span>
            <span className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              +{fmtVnd(totalLiftVnd)}
            </span>
          </div>

          <button
            type="button"
            disabled={busyRecalc}
            onClick={() =>
              void onApiCall(
                '/api/nexo-apex/pricing/recalculate',
                { targetMarginFloorPct: marginFloor, fefoAggressiveness: fefoMode },
                'POST',
                'AI Pricing Engine đã tính lại bảng giá động & combo khung giờ vàng theo co giãn cầu!'
              )
            }
            className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busyRecalc ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
            <span>{busyRecalc ? 'AI đang tính toán co giãn cầu...' : 'Chạy AI Tối ưu Giá & Khung Giờ Vàng'}</span>
          </button>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              So sánh Giá hiện tại vs. Giá AI Đề xuất (nghìn đồng)
            </h4>
            <span className="text-[11px] font-mono text-slate-400">Live Elasticity Matrix</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis dataKey="sku" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="currentK" name="Giá hiện tại (kđ)" fill="#64748b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="aiK" name="Giá AI đề xuất (kđ)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* SKU Dynamic Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.dynamicPrices.map((rule) => {
          const isDrop = rule.recommendedPriceVnd < rule.currentPriceVnd;
          const isBusy = busyKey === `/api/nexo-apex/pricing/${rule.id}/action`;
          return (
            <div
              key={rule.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">{rule.sku}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                        {rule.channel}
                      </span>
                      {rule.fefoDaysLeft <= 15 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold">
                          FEFO {rule.fefoDaysLeft} ngày
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                      {rule.productName}
                    </h4>
                    <div className="text-[11px] text-slate-500">{rule.branchScope}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-slate-400 line-through font-mono">
                      {fmtVnd(rule.currentPriceVnd)}
                    </div>
                    <div
                      className={`text-base font-mono font-extrabold ${
                        isDrop ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {fmtVnd(rule.recommendedPriceVnd)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                    <div className="text-[10px] text-slate-400">Co giãn cầu</div>
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                      {rule.elasticityScore}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                    <div className="text-[10px] text-slate-400">Biên lãi dự kiến</div>
                    <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      +{rule.projectedMarginDeltaPct}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                    <div className="text-[10px] text-slate-400">Khung giờ vàng</div>
                    <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 truncate">
                      {rule.goldenHourWindow}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900 px-3 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  Combo đề xuất: {rule.suggestedPromoTag}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{rule.rationale}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  +{fmtVnd(rule.projectedRevenueLiftVnd)} / tháng
                </span>
                {rule.status === 'published' ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void onApiCall(
                        `/api/nexo-apex/pricing/${rule.id}/action`,
                        { action: 'revert' },
                        'POST',
                        `Đã hoàn tác giá động cho ${rule.sku}.`
                      )
                    }
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Đã áp dụng · Hoàn tác</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void onApiCall(
                        `/api/nexo-apex/pricing/${rule.id}/action`,
                        { action: 'publish' },
                        'POST',
                        `Đã đẩy bảng giá động ${rule.sku} xuống toàn bộ POS / B2B / Sàn!`
                      )
                    }
                    className="h-8 px-3.5 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Áp dụng xuống POS &amp; Sàn
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB 03: COMPUTER VISION SHELF AUDIT (DMS) & IOT PREDICTIVE MAINTENANCE
 * ============================================================================ */
export const ApexVisionIotTab: React.FC<ApexTabProps> = ({ state, busyKey, onApiCall }) => {
  const [storeName, setStoreName] = useState('Cửa hàng Tiện lợi An Khang — Q. Bình Thạnh');
  const [routeCode, setRouteCode] = useState('T5-BT-03');
  const [fieldNotes, setFieldNotes] = useState(
    'Kệ trưng bày NEXO tầng 2 có 16 mặt hàng Arabica & Trà Ô Long, đang thiếu hộp Syrup Đường Đen 1L, bên cạnh đối thủ đang dán nhãn giảm giá 15%.'
  );
  const [photoPayload, setPhotoPayload] = useState<{ base64: string; mimeType: string; fileName: string } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (base64) {
        setPhotoPayload({
          base64,
          mimeType: file.type || 'image/jpeg',
          fileName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const busyVision = busyKey === '/api/nexo-apex/shelf-vision/audit';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left 6 cols: AI Vision Shelf Audit */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Camera className="w-3.5 h-3.5" />
              <span>COMPUTER VISION DMS PLANOGRAM AUDIT</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              AI Camera Chấm điểm Kệ Trưng bày DMS
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="Tên điểm bán / đại lý"
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={routeCode}
              onChange={(e) => setRouteCode(e.target.value)}
              placeholder="Mã tuyến DMS (VD: T5-BT-03)"
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <label className="block rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 text-center cursor-pointer hover:border-indigo-400 transition-colors">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {photoPayload ? `Đã chọn ảnh: ${photoPayload.fileName}` : 'Chụp / Tải ảnh kệ hàng thực tế (JPG, PNG, WebP)'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Gemini Vision tự đếm mặt hàng (Facings), phát hiện hết hàng OOS &amp; đo thị phần kệ
            </div>
          </label>

          <textarea
            rows={2}
            value={fieldNotes}
            onChange={(e) => setFieldNotes(e.target.value)}
            placeholder="Ghi chú hiện trường bổ sung (hoặc chạy chấm điểm trực tiếp từ mô tả)..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
          />

          <button
            type="button"
            disabled={busyVision}
            onClick={() =>
              void onApiCall(
                '/api/nexo-apex/shelf-vision/audit',
                {
                  storeName,
                  routeCode,
                  fieldNotes,
                  imageBase64: photoPayload?.base64 || '',
                  mimeType: photoPayload?.mimeType || 'image/jpeg',
                  fileName: photoPayload?.fileName || 'field-shelf-note.jpg',
                },
                'POST',
                'AI Vision đã hoàn tất chấm điểm Planogram & lập đề xuất bổ sung hàng cho tuyến DMS!'
              )
            }
            className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busyVision ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <span>{busyVision ? 'AI Vision đang đếm mặt kệ...' : 'Chấm điểm Kệ bằng AI Vision'}</span>
          </button>
        </div>

        {/* Recent Vision Shelf Audits */}
        <div className="space-y-3">
          {state.shelfAudits.map((audit) => (
            <div
              key={audit.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">{audit.storeName}</div>
                  <div className="text-[11px] text-slate-500">
                    Tuyến {audit.routeCode} · NV: {audit.dmsRepName}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-extrabold ${
                    audit.planogramScorePct >= 85
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {audit.planogramScorePct}/100 điểm
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                  <div className="text-slate-400">Số mặt (Facings)</div>
                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                    {audit.facingCount}/{audit.expectedFacings}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                  <div className="text-slate-400">Thị phần kệ (SOS)</div>
                  <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{audit.shareOfShelfPct}%</div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                  <div className="text-slate-400">Thiếu hàng (OOS)</div>
                  <div className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    {audit.outOfStockSkus.length} SKU
                  </div>
                </div>
              </div>

              {audit.outOfStockSkus.length > 0 && (
                <div className="text-[11px] text-rose-600 dark:text-rose-300 font-semibold">
                  Hết hàng trên kệ: {audit.outOfStockSkus.join(', ')}
                </div>
              )}
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <span className="font-bold">Hành động:</span> {audit.correctiveAction}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right 6 cols: IoT Predictive Maintenance Telemetry */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Cpu className="w-3.5 h-3.5" />
              <span>NEXO ASSET / IOT PREDICTIVE MAINTENANCE</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Giám sát Cảm biến IoT &amp; Dự báo Hỏng Thiết bị Trước Sự cố
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cảnh báo rung lắc, quá nhiệt kho lạnh, máy pha cà phê &amp; máy rang trước khi dừng dây chuyền.
            </p>
          </div>

          <div className="space-y-3">
            {state.iotAssets.map((asset) => {
              const isCritical = asset.status === 'critical';
              const isWarn = asset.status === 'warning';
              const busyDispatch = busyKey === `/api/nexo-apex/iot/${asset.id}/dispatch`;
              return (
                <div
                  key={asset.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isCritical
                      ? 'border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20'
                      : isWarn
                      ? 'border-amber-300 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        <span className="font-bold text-slate-700 dark:text-slate-200">{asset.assetCode}</span>
                        <span className="text-slate-400">· {asset.branchName}</span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {asset.assetName}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-mono font-extrabold ${
                          asset.healthScorePct < 65
                            ? 'text-rose-600 dark:text-rose-400'
                            : asset.healthScorePct < 82
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        Health {asset.healthScorePct}%
                      </div>
                      {asset.predictedFailureDays !== null && (
                        <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          Dự báo lỗi sau {asset.predictedFailureDays} ngày
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Live Sensor Row */}
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5">
                      <Thermometer className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{asset.temperatureC}°C</span>
                    </div>
                    <div className="rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{asset.vibrationMmS} mm/s</span>
                    </div>
                    <div className="rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{asset.powerKw} kW</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{asset.anomalyNote}</p>

                  {(isCritical || isWarn) && (
                    <button
                      type="button"
                      disabled={busyDispatch}
                      onClick={() =>
                        void onApiCall(
                          `/api/nexo-apex/iot/${asset.id}/dispatch`,
                          {},
                          'POST',
                          `Đã phát lệnh bảo trì phòng ngừa cho ${asset.assetName}!`
                        )
                      }
                      className="h-8 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Điều phối Lệnh Bảo trì Phòng ngừa ngay</span>
                    </button>
                  )}
                  {asset.lastTicketCode && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Phiếu kỹ thuật: {asset.lastTicketCode}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
