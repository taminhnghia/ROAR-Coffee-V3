import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Boxes,
  Building2,
  Calculator,
  CheckCircle2,
  Database,
  DollarSign,
  HeartPulse,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { COMMERCIAL_CHANNELS } from '../lib/commercialManagement';
import {
  ROAR_AI_COMMAND_MODES,
  SOCIAL_OS_CHANNELS,
  SOCIAL_OS_SERIES,
  VERIFIED_DAM_CATALOG,
} from '../lib/digitalEcosystemRegistry';

interface UnifiedOperationsPanelProps {
  open: boolean;
  onClose: () => void;
}

type TabId = 'cockpit' | 'orders' | 'inventory' | 'master' | 'b2b' | 'health' | 'copilot';

function formatVnd(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${Math.round(value).toLocaleString('vi-VN')}₫`;
}

async function fetchJsonSafe(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: any; error?: string }> {
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
      ...init,
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: 'Backend Express không phản hồi JSON (có thể đang chạy bản static preview).',
      };
    }
    const json = await res.json();
    if (!res.ok) {
      return { ok: false, status: res.status, data: json, error: json?.error || `HTTP ${res.status}` };
    }
    return { ok: true, status: res.status, data: json };
  } catch (err: any) {
    return { ok: false, status: 0, data: null, error: err?.message || 'Mất kết nối tới backend.' };
  }
}

export const UnifiedOperationsPanel: React.FC<UnifiedOperationsPanelProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<TabId>('cockpit');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Data states
  const [opMode, setOpMode] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [healthErr, setHealthErr] = useState<string | null>(null);
  const [cockpit, setCockpit] = useState<any>(null);
  const [cockpitErr, setCockpitErr] = useState<string | null>(null);

  const [orders, setOrders] = useState<any[]>([]);
  const [ordersErr, setOrdersErr] = useState<string | null>(null);
  const [selectedOrderCode, setSelectedOrderCode] = useState<string>('');
  const [lifecycle, setLifecycle] = useState<any>(null);
  const [workflowAmount, setWorkflowAmount] = useState('');
  const [workflowMethod, setWorkflowMethod] = useState('bank_transfer');
  const [workflowQc, setWorkflowQc] = useState<'restock' | 'quarantine' | 'damaged'>('restock');
  const [workflowReturnQty, setWorkflowReturnQty] = useState('1');
  const [workflowReason, setWorkflowReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [positions, setPositions] = useState<any[]>([]);
  const [posErr, setPosErr] = useState<string | null>(null);
  const [costing, setCosting] = useState<any>(null);
  const [costErr, setCostErr] = useState<string | null>(null);
  const [adjForm, setAdjForm] = useState({ sku: '', bucket: 'physical', delta: '1', voucherRef: '', reason: '' });
  const [costForm, setCostForm] = useState({ sku: '', unitCostVnd: '', batchCode: '', evidenceNote: '' });

  const [masterSummary, setMasterSummary] = useState<any>(null);
  const [consistency, setConsistency] = useState<any>(null);
  const [masterErr, setMasterErr] = useState<string | null>(null);
  const [quoteSku, setQuoteSku] = useState('');
  const [quoteQty, setQuoteQty] = useState('2');
  const [quoteChannel, setQuoteChannel] = useState('web_shop');
  const [quoteVoucher, setQuoteVoucher] = useState('');
  const [quoteResult, setQuoteResult] = useState<any>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);

  const [creditAccounts, setCreditAccounts] = useState<any[]>([]);
  const [b2bErr, setB2bErr] = useState<string | null>(null);
  const [b2bForm, setB2bForm] = useState({ companyName: '', taxId: '', creditLimitVnd: '50000000', paymentTermsDays: '30' });

  const [healthCenter, setHealthCenter] = useState<any>(null);
  const [healthCenterErr, setHealthCenterErr] = useState<string | null>(null);

  const [intelligence, setIntelligence] = useState<any>(null);
  const [intelErr, setIntelErr] = useState<string | null>(null);
  const [copilotQuestion, setCopilotQuestion] = useState('');
  const [copilotReply, setCopilotReply] = useState<any>(null);
  const [copilotBusy, setCopilotBusy] = useState(false);

  const loadCockpit = useCallback(async () => {
    setLoading(true);
    setHealthErr(null);
    setCockpitErr(null);
    const [mRes, hRes, cRes] = await Promise.all([
      fetchJsonSafe('/api/system/operating-mode'),
      fetchJsonSafe('/api/system/health-deep'),
      fetchJsonSafe('/api/erp/cockpit/summary'),
    ]);
    if (mRes.ok) setOpMode(mRes.data);
    if (hRes.ok) setHealth(hRes.data);
    else setHealthErr(hRes.error || 'Không tải được trạng thái hệ thống.');
    if (cRes.ok) setCockpit(cRes.data);
    else setCockpitErr(cRes.error || 'Không tải được báo cáo quản trị.');
    setLoading(false);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setOrdersErr(null);
    const res = await fetchJsonSafe('/api/erp/orders/unified');
    if (res.ok) {
      const list = Array.isArray(res.data?.orders) ? res.data.orders : [];
      setOrders(list);
      if (list.length > 0 && !selectedOrderCode) {
        setSelectedOrderCode(String(list[0].order_number));
      }
    } else {
      setOrdersErr(res.error || 'Không tải được danh sách đơn hàng.');
    }
    setLoading(false);
  }, [selectedOrderCode]);

  const loadOrderLifecycle = useCallback(async (code: string) => {
    if (!code) return;
    const res = await fetchJsonSafe(`/api/erp/orders/${encodeURIComponent(code)}/lifecycle`);
    if (res.ok) setLifecycle(res.data);
    else setNotice({ kind: 'err', text: res.error || 'Không tải được vòng đời đơn hàng.' });
  }, []);

  const loadInventoryAndCosting = useCallback(async () => {
    setLoading(true);
    setPosErr(null);
    setCostErr(null);
    const [pRes, cRes] = await Promise.all([
      fetchJsonSafe('/api/erp/inventory/positions'),
      fetchJsonSafe('/api/erp/costing/skus'),
    ]);
    if (pRes.ok) setPositions(Array.isArray(pRes.data?.positions) ? pRes.data.positions : []);
    else setPosErr(pRes.error || 'Không tải được tồn kho WMS.');
    if (cRes.ok) setCosting(cRes.data);
    else setCostErr(cRes.error || 'Không tải được dữ liệu giá vốn.');
    setLoading(false);
  }, []);

  const loadMasterData = useCallback(async () => {
    setLoading(true);
    setMasterErr(null);
    const [mRes, conRes] = await Promise.all([
      fetchJsonSafe('/api/master-data/summary'),
      fetchJsonSafe('/api/master-data/consistency'),
    ]);
    if (mRes.ok) setMasterSummary(mRes.data);
    else setMasterErr(mRes.error || 'Không tải được dữ liệu gốc.');
    if (conRes.ok) setConsistency(conRes.data);
    setLoading(false);
  }, []);

  const loadB2b = useCallback(async () => {
    setLoading(true);
    setB2bErr(null);
    const res = await fetchJsonSafe('/api/erp/b2b/credit-accounts');
    if (res.ok) setCreditAccounts(Array.isArray(res.data?.accounts) ? res.data.accounts : []);
    else setB2bErr(res.error || 'Không tải được tài khoản công nợ B2B.');
    setLoading(false);
  }, []);

  const loadHealthCenter = useCallback(async () => {
    setLoading(true);
    setHealthCenterErr(null);
    const res = await fetchJsonSafe('/api/system/health-center');
    if (res.ok) setHealthCenter(res.data);
    else setHealthCenterErr(res.error || 'Không tải được trung tâm sức khỏe hệ thống.');
    setLoading(false);
  }, []);

  const loadIntelligence = useCallback(async () => {
    setLoading(true);
    setIntelErr(null);
    const res = await fetchJsonSafe('/api/erp/intelligence/summary');
    if (res.ok) setIntelligence(res.data);
    else setIntelErr(res.error || 'Không tải được dữ liệu trí tuệ điều hành.');
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    setNotice(null);
    if (tab === 'cockpit') void loadCockpit();
    else if (tab === 'orders') void loadOrders();
    else if (tab === 'inventory') void loadInventoryAndCosting();
    else if (tab === 'master') void loadMasterData();
    else if (tab === 'b2b') void loadB2b();
    else if (tab === 'health') void loadHealthCenter();
    else if (tab === 'copilot') void loadIntelligence();
  }, [open, tab, loadCockpit, loadOrders, loadInventoryAndCosting, loadMasterData, loadB2b, loadHealthCenter, loadIntelligence]);

  useEffect(() => {
    if (open && tab === 'orders' && selectedOrderCode) {
      void loadOrderLifecycle(selectedOrderCode);
    }
  }, [open, tab, selectedOrderCode, loadOrderLifecycle]);

  if (!open) return null;

  const triggerRefresh = () => {
    setNotice(null);
    if (tab === 'cockpit') void loadCockpit();
    else if (tab === 'orders') {
      void loadOrders();
      if (selectedOrderCode) void loadOrderLifecycle(selectedOrderCode);
    } else if (tab === 'inventory') void loadInventoryAndCosting();
    else if (tab === 'master') void loadMasterData();
    else if (tab === 'b2b') void loadB2b();
    else if (tab === 'health') void loadHealthCenter();
    else if (tab === 'copilot') void loadIntelligence();
  };

  const askCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copilotQuestion.trim()) return;
    setCopilotBusy(true);
    setCopilotReply(null);
    const res = await fetchJsonSafe('/api/erp/intelligence/copilot', {
      method: 'POST',
      body: JSON.stringify({ question: copilotQuestion.trim() }),
    });
    setCopilotBusy(false);
    if (res.ok) setCopilotReply(res.data);
    else setNotice({ kind: 'err', text: `[HTTP ${res.status}] ${res.error}` });
  };

  const runWorkflowAction = async (action: string) => {
    if (!selectedOrderCode) return;
    setActionBusy(true);
    setNotice(null);
    const body: Record<string, unknown> = { action, reason: workflowReason || `UI:${action}` };
    if (action === 'record_payment' || action === 'approve_refund') {
      body.amountVnd = Number(workflowAmount || 0);
      body.method = workflowMethod;
      body.idempotencyKey = `${action}:${selectedOrderCode}:${Date.now()}`;
    }
    if (action === 'return' || action === 'partial_return') {
      body.qcDisposition = workflowQc;
      if (action === 'partial_return') body.returnQuantity = Number(workflowReturnQty || 1);
    }
    const res = await fetchJsonSafe(`/api/erp/orders/${encodeURIComponent(selectedOrderCode)}/workflow`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    setActionBusy(false);
    if (res.ok) {
      setNotice({ kind: 'ok', text: `Đã thực thi '${action}' cho đơn ${selectedOrderCode}.` });
      await Promise.all([loadOrders(), loadOrderLifecycle(selectedOrderCode)]);
    } else {
      setNotice({ kind: 'err', text: `[HTTP ${res.status}] ${res.error}` });
    }
  };

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setNotice(null);
    const res = await fetchJsonSafe('/api/erp/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({
        sku: adjForm.sku.trim(),
        bucket: adjForm.bucket,
        delta: Number(adjForm.delta),
        voucherRef: adjForm.voucherRef.trim(),
        reason: adjForm.reason.trim(),
      }),
    });
    setActionBusy(false);
    if (res.ok) {
      setNotice({ kind: 'ok', text: `Đã điều chỉnh kho SKU ${adjForm.sku} (${adjForm.bucket}: ${adjForm.delta}).` });
      setAdjForm({ sku: '', bucket: 'physical', delta: '1', voucherRef: '', reason: '' });
      void loadInventoryAndCosting();
    } else {
      setNotice({ kind: 'err', text: `[HTTP ${res.status}] ${res.error}` });
    }
  };

  const submitVerifiedCost = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setNotice(null);
    const res = await fetchJsonSafe('/api/erp/costing/skus', {
      method: 'POST',
      body: JSON.stringify({
        sku: costForm.sku.trim(),
        unitCostVnd: Number(costForm.unitCostVnd),
        batchCode: costForm.batchCode.trim(),
        evidenceNote: costForm.evidenceNote.trim(),
      }),
    });
    setActionBusy(false);
    if (res.ok) {
      setNotice({ kind: 'ok', text: `Đã lưu lịch sử giá vốn xác minh cho SKU ${costForm.sku}.` });
      setCostForm({ sku: '', unitCostVnd: '', batchCode: '', evidenceNote: '' });
      void loadInventoryAndCosting();
    } else {
      setNotice({ kind: 'err', text: `[HTTP ${res.status}] ${res.error}` });
    }
  };

  const runPricingQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteErr(null);
    setQuoteResult(null);
    const res = await fetchJsonSafe('/api/pricing/calculate', {
      method: 'POST',
      body: JSON.stringify({
        channel: quoteChannel,
        voucherCode: quoteVoucher.trim() || undefined,
        items: [{ sku: quoteSku.trim(), quantity: Math.max(1, Number(quoteQty || 1)) }],
      }),
    });
    if (res.ok) setQuoteResult(res.data?.quote);
    else setQuoteErr(res.error || 'Không tính được báo giá.');
  };

  const submitB2bAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setNotice(null);
    const res = await fetchJsonSafe('/api/erp/b2b/credit-accounts', {
      method: 'POST',
      body: JSON.stringify({
        companyName: b2bForm.companyName.trim(),
        taxId: b2bForm.taxId.trim(),
        creditLimitVnd: Number(b2bForm.creditLimitVnd || 0),
        paymentTermsDays: Number(b2bForm.paymentTermsDays || 30),
      }),
    });
    setActionBusy(false);
    if (res.ok) {
      setNotice({ kind: 'ok', text: `Đã phê duyệt tài khoản công nợ B2B: ${b2bForm.companyName}.` });
      setB2bForm({ companyName: '', taxId: '', creditLimitVnd: '50000000', paymentTermsDays: '30' });
      void loadB2b();
    } else {
      setNotice({ kind: 'err', text: `[HTTP ${res.status}] ${res.error}` });
    }
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'cockpit', label: 'Cockpit & Tài chính', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'orders', label: 'Đơn hàng & State Machine', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'inventory', label: 'Kho WMS & Giá vốn', icon: <Boxes className="w-3.5 h-3.5" /> },
    { id: 'master', label: 'Master Data & Báo giá', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'b2b', label: 'Công nợ B2B', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'health', label: 'Sức khỏe hệ thống', icon: <HeartPulse className="w-3.5 h-3.5" /> },
    { id: 'copilot', label: 'ROAR AI Copilot', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const fin = cockpit?.financials;
  const groups = cockpit?.groups;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-2 sm:p-4">
      <div className="flex h-[min(92vh,860px)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-[#FAF8F4] dark:bg-[#0F1915] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-[#003D25] px-4 py-3 text-white">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold truncate flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C6A667] shrink-0" />
              <span>Trung tâm Vận hành Hợp nhất — ROAR DOS 4.0 Beta 1 Pilot</span>
            </h2>
            <p className="text-[11px] text-emerald-100/80 truncate">
              Dữ liệu SQLite thời gian thực · Tách bạch nhiệm vụ RBAC · Không suy diễn giá vốn
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={triggerRefresh}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="rounded-lg bg-white/10 hover:bg-rose-500/80 p-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-[#243830] bg-white dark:bg-[#13201B] px-3 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#00552B] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E3029]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Safety Notice for Vercel First / Preview / Demo modes */}
        {opMode && opMode.commercialTransactionsAllowed !== true && (
          <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-700/60 dark:bg-amber-950/40 px-3 py-2 text-[11px] leading-relaxed text-amber-950 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <div>
              <strong>{opMode.labelVi || 'Preview / Demo Mode'}:</strong>{' '}
              Không ghi nhận giao dịch thương mại thật vào filesystem tạm, mock database hoặc localStorage.
              {opMode.deploymentPlatform === 'vercel'
                ? ' Các endpoint ERP/SQLite cần backend Node.js có ổ đĩa bền vững khi chuyển sang Commercial Production.'
                : ' Vui lòng xác minh ổ đĩa bền vững, AUTH_SECRET và khóa demo switch trước khi vận hành thật.'}
            </div>
          </div>
        )}

        {/* Notice banner */}
        {notice && (
          <div
            className={`mx-4 mt-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              notice.kind === 'ok'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {notice.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              {notice.text}
            </span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs underline cursor-pointer">
              Ẩn
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-slate-800 dark:text-slate-100">
          {loading && !cockpit && tab === 'cockpit' && (
            <div className="flex items-center justify-center py-12 text-xs text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Đang tải dữ liệu trực tiếp từ SQLite...
            </div>
          )}

          {/* TAB 1: COCKPIT */}
          {tab === 'cockpit' && (
            <div className="space-y-4">
              {healthErr ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  Không tải được `/api/system/health-deep`: {healthErr}
                </div>
              ) : health ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Chế độ vận hành</div>
                    <div className="mt-1 text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
                      {health.operatingMode?.labelVi}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Lưu trữ ghi được: {health.operatingMode?.storageVerifiedWritable ? 'Có' : 'Chưa xác minh (tạm/preview)'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Toàn vẹn SQLite</div>
                    <div className="mt-1 text-sm font-bold flex items-center gap-1.5">
                      {health.integrity === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                      )}
                      <span>{String(health.integrity || 'unknown').toUpperCase()} · {health.tableCount} bảng</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      SKU trùng: {health.consistency?.duplicateSkuCount} · Tồn âm: {health.consistency?.negativeInventoryProducts}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Độ phủ giá vốn xác minh</div>
                    <div className="mt-1 text-sm font-bold">
                      {health.consistency?.verifiedCogsSkuCount} / {health.consistency?.activeProductCount} SKU
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">{health.consistency?.cogsCoverageNote}</div>
                  </div>
                </div>
              ) : null}

              {cockpitErr ? (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-900 dark:text-rose-200">
                  Không tải được Cockpit tài chính (`/api/erp/cockpit/summary`): {cockpitErr}
                </div>
              ) : fin ? (
                <>
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5" /> Tách bạch chỉ số tài chính (Không gộp doanh số đơn hàng thành doanh thu)
                    </h3>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        { k: 'Tổng giá trị đơn (không hủy)', v: formatVnd(fin.grossOrderValueVnd), sub: 'Chưa phải doanh thu' },
                        { k: 'Doanh thu ghi nhận (Completed)', v: formatVnd(fin.recognizedRevenueVnd), sub: `${fin.completedOrdersCount} đơn hoàn tất` },
                        { k: 'Tiền thực thu ròng (Ledger)', v: formatVnd(fin.cashCollectedNetVnd), sub: `Hoàn tiền: ${formatVnd(fin.refundedVnd)}` },
                        { k: 'Công nợ phải thu B2B (AR)', v: formatVnd(fin.accountsReceivableVnd), sub: 'Tín dụng đang sử dụng' },
                        { k: 'Giá vốn xác minh (COGS)', v: fin.cogsDisplayLabel, sub: fin.verifiedCogsVnd === null ? 'Không suy diễn %' : 'Từ lịch sử giá vốn' },
                        { k: 'Lợi nhuận gộp', v: fin.grossProfitVnd === null ? 'Chưa có dữ liệu giá vốn' : formatVnd(fin.grossProfitVnd), sub: 'Chỉ tính khi đủ COGS' },
                        { k: 'Chi phí vận hành (OPEX)', v: formatVnd(fin.operatingExpenseVnd), sub: 'Từ sổ chi phí vận hành' },
                        { k: 'Lợi nhuận ròng', v: fin.netProfitVnd === null ? 'Chưa có dữ liệu giá vốn' : formatVnd(fin.netProfitVnd), sub: 'Chỉ tính khi đủ COGS' },
                      ].map((card) => (
                        <div key={card.k} className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3">
                          <div className="text-[11px] font-medium text-slate-500">{card.k}</div>
                          <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white break-words">{card.v}</div>
                          <div className="mt-0.5 text-[10px] text-slate-400">{card.sub}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {groups && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                        10 nhóm điều hành doanh nghiệp
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">1. Bán hàng</div>
                          <div>{groups.sales.totalOrders} đơn · {groups.sales.cancelledOrReturned} hủy/hoàn</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">2. Khách hàng</div>
                          <div>{groups.customers.totalUsers} TK · {groups.customers.loyaltyNetPoints} điểm</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">3. Marketing</div>
                          <div>{groups.marketing.activePromotions} KM · {groups.marketing.socialflowChannels} kênh</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">4. Kho WMS</div>
                          <div>{groups.inventory.activeSkus} SKU · {groups.inventory.activeReservations} giữ chỗ</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">5. Sản xuất</div>
                          <div>{groups.production.roastBatches} mẻ · {groups.production.qcSheets} QC</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">6. Thu mua</div>
                          <div>{groups.procurement.suppliers} NCC · {groups.procurement.purchaseOrders} PO</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">7. Tài chính</div>
                          <div>Thu: {formatVnd(groups.finance.netCashCollectedVnd)}</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">8. Nhân sự</div>
                          <div>{groups.hr.erpStaffAccounts} tài khoản</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">9. Hệ sinh thái</div>
                          <div>{groups.digitalEcosystem.journalArticles} bài · {groups.digitalEcosystem.outboxPending} outbox</div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-2.5">
                          <div className="font-bold text-[#00552B] dark:text-[#C6A667]">10. Sức khỏe</div>
                          <div>{groups.systemHealth.ok ? 'Ổn định' : 'Cần kiểm tra'}</div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}

          {/* TAB 2: ORDERS & LIFECYCLE */}
          {tab === 'orders' && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] overflow-hidden">
                <div className="border-b border-slate-200 dark:border-[#243830] px-3 py-2 text-xs font-bold">
                  Đơn hàng hợp nhất ({orders.length})
                </div>
                {ordersErr ? (
                  <div className="p-3 text-xs text-rose-600">{ordersErr}</div>
                ) : orders.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">Chưa có đơn hàng nào.</div>
                ) : (
                  <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#20332B]">
                    {orders.map((o) => {
                      const active = selectedOrderCode === o.order_number;
                      return (
                        <button
                          key={o.order_number}
                          type="button"
                          onClick={() => setSelectedOrderCode(String(o.order_number))}
                          className={`w-full text-left px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                            active ? 'bg-[#00552B]/10 dark:bg-[#00552B]/30' : 'hover:bg-slate-50 dark:hover:bg-[#1B2C24]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-bold">
                            <span className="truncate font-mono">{o.order_number}</span>
                            <span className="text-[#00552B] dark:text-[#C6A667] shrink-0">{formatVnd(o.total)}</span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                            <span className="truncate">{o.customer_name} · {o.source_channel}</span>
                            <span className="font-semibold">{o.canonical_status}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-3 space-y-3">
                {lifecycle ? (
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono text-sm font-bold">{lifecycle.lifecycle?.orderNumber}</div>
                        <div className="text-xs text-slate-500">
                          Kênh: {lifecycle.lifecycle?.sourceChannel} · Kho: {lifecycle.lifecycle?.warehouseId} · Chính sách: {lifecycle.lifecycle?.paymentPolicy}
                        </div>
                      </div>
                      <span className="rounded-lg bg-[#00552B] px-2.5 py-1 text-xs font-bold text-white">
                        {lifecycle.lifecycle?.canonicalStatus}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-50 dark:bg-[#0F1915] p-2">
                        <div className="text-slate-500 text-[10px]">Tổng đơn</div>
                        <div className="font-bold">{formatVnd(lifecycle.payment?.orderTotalVnd)}</div>
                      </div>
                      <div className="rounded-lg bg-slate-50 dark:bg-[#0F1915] p-2">
                        <div className="text-slate-500 text-[10px]">Thực thu ròng</div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">{formatVnd(lifecycle.payment?.netPaidVnd)}</div>
                      </div>
                      <div className="rounded-lg bg-slate-50 dark:bg-[#0F1915] p-2">
                        <div className="text-slate-500 text-[10px]">Còn phải thu</div>
                        <div className="font-bold text-amber-700 dark:text-amber-400">{formatVnd(lifecycle.payment?.balanceDueVnd)}</div>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-100 dark:border-[#20332B] pt-3">
                      <div className="text-[11px] font-bold uppercase text-slate-500">Chuyển trạng thái hợp lệ (State Machine)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {['confirm', 'reserve_stock', 'issue_stock', 'ship', 'deliver', 'complete', 'cancel'].map((act) => (
                          <button
                            key={act}
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void runWorkflowAction(act)}
                            className="rounded-lg border border-slate-300 dark:border-[#304A3F] bg-white dark:bg-[#192822] hover:border-[#00552B] px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {act}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                        <input
                          type="number"
                          placeholder="Số tiền (VND)"
                          value={workflowAmount}
                          onChange={(e) => setWorkflowAmount(e.target.value)}
                          className="rounded-lg border border-slate-300 dark:border-[#304A3F] bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value={workflowMethod}
                          onChange={(e) => setWorkflowMethod(e.target.value)}
                          className="rounded-lg border border-slate-300 dark:border-[#304A3F] bg-white dark:bg-[#14221C] px-2 py-1.5 text-xs"
                        >
                          <option value="bank_transfer">Chuyển khoản</option>
                          <option value="vietqr">VietQR</option>
                          <option value="cash">Tiền mặt</option>
                          <option value="cod">COD</option>
                          <option value="wallet">Ví</option>
                        </select>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void runWorkflowAction('record_payment')}
                          className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Ghi nhận thu tiền
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void runWorkflowAction('approve_refund')}
                          className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Duyệt hoàn tiền
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                        <select
                          value={workflowQc}
                          onChange={(e) => setWorkflowQc(e.target.value as 'restock' | 'quarantine' | 'damaged')}
                          className="rounded-lg border border-slate-300 dark:border-[#304A3F] bg-white dark:bg-[#14221C] px-2 py-1.5 text-xs"
                        >
                          <option value="restock">QC: Nhập lại bán</option>
                          <option value="quarantine">QC: Cách ly</option>
                          <option value="damaged">QC: Hư hỏng</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          value={workflowReturnQty}
                          onChange={(e) => setWorkflowReturnQty(e.target.value)}
                          placeholder="SL hoàn"
                          className="rounded-lg border border-slate-300 dark:border-[#304A3F] bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={workflowReason}
                          onChange={(e) => setWorkflowReason(e.target.value)}
                          placeholder="Lý do / ghi chú"
                          className="rounded-lg border border-slate-300 dark:border-[#304A3F] bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void runWorkflowAction('partial_return')}
                          className="rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Hoàn một phần
                        </button>
                      </div>
                    </div>

                    {Array.isArray(lifecycle.events) && lifecycle.events.length > 0 && (
                      <div className="border-t border-slate-100 dark:border-[#20332B] pt-2">
                        <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Nhật ký sự kiện đơn hàng</div>
                        <div className="max-h-36 overflow-y-auto space-y-1 text-[11px]">
                          {lifecycle.events.map((ev: any) => (
                            <div key={ev.id} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                              <span>{ev.action}: {ev.from_status} → <strong>{ev.to_status}</strong></span>
                              <span className="text-slate-400 shrink-0">{ev.actor_email}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                    Chọn một đơn hàng bên trái để xem vòng đời & thao tác nghiệp vụ.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY & COSTING */}
          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <form onSubmit={submitAdjustment} className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-2">
                  <div className="text-xs font-bold">Điều chỉnh kho có chứng từ (yêu cầu quyền adjust_stock)</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input required placeholder="SKU" value={adjForm.sku} onChange={(e) => setAdjForm({ ...adjForm, sku: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                    <select value={adjForm.bucket} onChange={(e) => setAdjForm({ ...adjForm, bucket: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-white dark:bg-[#14221C] px-2 py-1.5 text-xs">
                      <option value="physical">physical (thực tế)</option>
                      <option value="in_transit">in_transit</option>
                      <option value="quarantine">quarantine</option>
                      <option value="damaged">damaged</option>
                      <option value="returned">returned</option>
                    </select>
                    <input required type="number" placeholder="Delta (+/-)" value={adjForm.delta} onChange={(e) => setAdjForm({ ...adjForm, delta: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                    <input required placeholder="Số chứng từ" value={adjForm.voucherRef} onChange={(e) => setAdjForm({ ...adjForm, voucherRef: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  </div>
                  <input placeholder="Lý do điều chỉnh" value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} className="w-full rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <button type="submit" disabled={actionBusy} className="rounded-lg bg-[#00552B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer">
                    Ghi nhận điều chỉnh kho
                  </button>
                </form>

                <form onSubmit={submitVerifiedCost} className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-2">
                  <div className="text-xs font-bold">Ghi lịch sử giá vốn xác minh (Append-only COGS)</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input required placeholder="SKU" value={costForm.sku} onChange={(e) => setCostForm({ ...costForm, sku: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                    <input required type="number" min="0" placeholder="Giá vốn / đơn vị (VND)" value={costForm.unitCostVnd} onChange={(e) => setCostForm({ ...costForm, unitCostVnd: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                    <input placeholder="Mã mẻ / lô" value={costForm.batchCode} onChange={(e) => setCostForm({ ...costForm, batchCode: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                    <input required placeholder="Nguồn chứng từ xác minh" value={costForm.evidenceNote} onChange={(e) => setCostForm({ ...costForm, evidenceNote: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  </div>
                  <button type="submit" disabled={actionBusy} className="rounded-lg bg-[#00552B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer">
                    Lưu giá vốn xác minh
                  </button>
                </form>
              </div>

              {posErr ? (
                <div className="text-xs text-rose-600">{posErr}</div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-[#101C17] text-left text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">SKU</th>
                        <th className="px-3 py-2">Tên sản phẩm</th>
                        <th className="px-3 py-2 text-right">Thực tế</th>
                        <th className="px-3 py-2 text-right">Giữ chỗ</th>
                        <th className="px-3 py-2 text-right">Khả dụng</th>
                        <th className="px-3 py-2 text-right">Cách ly</th>
                        <th className="px-3 py-2 text-right">Hư hỏng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#20332B]">
                      {positions.slice(0, 40).map((p) => (
                        <tr key={p.sku}>
                          <td className="px-3 py-2 font-mono">{p.sku}</td>
                          <td className="px-3 py-2">{p.nameVi}</td>
                          <td className="px-3 py-2 text-right font-semibold">{p.physicalStock}</td>
                          <td className="px-3 py-2 text-right">{p.reservedStock}</td>
                          <td className="px-3 py-2 text-right font-bold text-emerald-700 dark:text-emerald-400">{p.availableStock}</td>
                          <td className="px-3 py-2 text-right">{p.quarantineStock}</td>
                          <td className="px-3 py-2 text-right">{p.damagedStock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {costErr ? (
                <div className="text-xs text-rose-600">{costErr}</div>
              ) : costing?.skuCosting ? (
                <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] overflow-x-auto">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-[#20332B] text-xs font-bold">
                    Bảng giá vốn SKU xác minh ({costing.batchesCount} mẻ rang · {costing.qcSheetsCount} phiếu QC · {costing.fefoLotsCount} lô FEFO)
                  </div>
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-[#101C17] text-left text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">SKU</th>
                        <th className="px-3 py-2 text-right">Giá bán</th>
                        <th className="px-3 py-2 text-right">Giá vốn xác minh</th>
                        <th className="px-3 py-2 text-right">Biên gộp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#20332B]">
                      {costing.skuCosting.slice(0, 30).map((c: any) => (
                        <tr key={c.sku}>
                          <td className="px-3 py-2 font-mono">{c.sku}</td>
                          <td className="px-3 py-2 text-right">{formatVnd(c.retailPriceVnd)}</td>
                          <td className="px-3 py-2 text-right">{c.cogsLabel}</td>
                          <td className="px-3 py-2 text-right">{c.grossMarginPct === null ? '—' : `${c.grossMarginPct}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 4: MASTER DATA & PRICING */}
          {tab === 'master' && (
            <div className="space-y-4">
              <form onSubmit={runPricingQuote} className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-2">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#00552B]" /> Công cụ tính giá thống nhất (Unified Pricing Service)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input required placeholder="SKU (vd: ROAR-...)" value={quoteSku} onChange={(e) => setQuoteSku(e.target.value)} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <input required type="number" min="1" value={quoteQty} onChange={(e) => setQuoteQty(e.target.value)} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <select value={quoteChannel} onChange={(e) => setQuoteChannel(e.target.value)} className="rounded border border-slate-300 dark:border-[#304A3F] bg-white dark:bg-[#14221C] px-2 py-1.5 text-xs">
                    <option value="web_shop">web_shop</option>
                    <option value="pos">pos</option>
                    <option value="b2b">b2b (theo bảng giá/chính sách đã duyệt)</option>
                    <option value="distributor">distributor (theo chính sách đã duyệt)</option>
                  </select>
                  <input placeholder="Mã voucher (tùy chọn)" value={quoteVoucher} onChange={(e) => setQuoteVoucher(e.target.value)} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <button type="submit" className="rounded-lg bg-[#00552B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer">
                    Tính giá
                  </button>
                </div>
                {quoteErr && <div className="text-xs text-rose-600">{quoteErr}</div>}
                {quoteResult && (
                  <div className="mt-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs flex flex-wrap gap-4">
                    <span>Tạm tính: <strong>{formatVnd(quoteResult.subtotalVnd)}</strong></span>
                    <span>Giảm giá: <strong>-{formatVnd(quoteResult.discountVnd)}</strong></span>
                    <span>Phí ship: <strong>{formatVnd(quoteResult.shippingFeeVnd)}</strong></span>
                    <span>Tổng thanh toán: <strong className="text-[#00552B] dark:text-[#C6A667]">{formatVnd(quoteResult.totalVnd)}</strong></span>
                    <span>Nguồn giá: <strong>{quoteResult.pricingSource || 'base_catalog'}</strong></span>
                  </div>
                )}
              </form>

              {masterErr ? (
                <div className="text-xs text-rose-600">{masterErr}</div>
              ) : masterSummary?.groups ? (
                <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] overflow-x-auto">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-[#20332B] text-xs font-bold flex justify-between">
                    <span>19 nhóm dữ liệu gốc ngành cà phê ({masterSummary.totalGroups})</span>
                    {consistency && (
                      <span className={consistency.ok ? 'text-emerald-600' : 'text-rose-600'}>
                        Kiểm định: {consistency.ok ? 'Đạt' : 'Cần xử lý'}
                      </span>
                    )}
                  </div>
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-[#101C17] text-left text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Nhóm</th>
                        <th className="px-3 py-2">Bảng nguồn</th>
                        <th className="px-3 py-2 text-right">Bản ghi</th>
                        <th className="px-3 py-2">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#20332B]">
                      {masterSummary.groups.map((g: any) => (
                        <tr key={g.group}>
                          <td className="px-3 py-2 font-semibold">{g.group}</td>
                          <td className="px-3 py-2 font-mono text-[11px]">{g.primaryTable}</td>
                          <td className="px-3 py-2 text-right font-bold">{g.recordCount}</td>
                          <td className="px-3 py-2 text-slate-500">{g.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 5: B2B CREDIT */}
          {tab === 'b2b' && (
            <div className="space-y-4">
              <form onSubmit={submitB2bAccount} className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-2">
                <div className="text-xs font-bold">Phê duyệt tài khoản công nợ B2B mới</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input required placeholder="Tên công ty / Đại lý" value={b2bForm.companyName} onChange={(e) => setB2bForm({ ...b2bForm, companyName: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <input placeholder="Mã số thuế" value={b2bForm.taxId} onChange={(e) => setB2bForm({ ...b2bForm, taxId: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <input required type="number" min="0" placeholder="Hạn mức (VND)" value={b2bForm.creditLimitVnd} onChange={(e) => setB2bForm({ ...b2bForm, creditLimitVnd: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                  <input required type="number" min="0" placeholder="Số ngày nợ" value={b2bForm.paymentTermsDays} onChange={(e) => setB2bForm({ ...b2bForm, paymentTermsDays: e.target.value })} className="rounded border border-slate-300 dark:border-[#304A3F] bg-transparent px-2 py-1.5 text-xs" />
                </div>
                <button type="submit" disabled={actionBusy} className="rounded-lg bg-[#00552B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer">
                  Tạo & Phê duyệt hạn mức
                </button>
              </form>

              {b2bErr ? (
                <div className="text-xs text-rose-600">{b2bErr}</div>
              ) : creditAccounts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                  Chưa có tài khoản công nợ B2B nào được duyệt.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-[#101C17] text-left text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Doanh nghiệp</th>
                        <th className="px-3 py-2">MST</th>
                        <th className="px-3 py-2 text-right">Hạn mức</th>
                        <th className="px-3 py-2 text-right">Đã dùng</th>
                        <th className="px-3 py-2 text-right">Còn lại</th>
                        <th className="px-3 py-2">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#20332B]">
                      {creditAccounts.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-semibold">{a.company_name}</td>
                          <td className="px-3 py-2 font-mono">{a.tax_id || '—'}</td>
                          <td className="px-3 py-2 text-right">{formatVnd(a.credit_limit_vnd)}</td>
                          <td className="px-3 py-2 text-right">{formatVnd(a.used_credit_vnd)}</td>
                          <td className="px-3 py-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                            {formatVnd(Number(a.credit_limit_vnd) - Number(a.used_credit_vnd))}
                          </td>
                          <td className="px-3 py-2">{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SYSTEM HEALTH CENTER (C06) */}
          {tab === 'health' && (
            <div className="space-y-4">
              {healthCenterErr ? (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-900 dark:text-rose-200">
                  {healthCenterErr}
                </div>
              ) : !healthCenter ? (
                <div className="p-8 text-center text-xs text-slate-500">Đang kiểm tra sức khỏe hệ thống...</div>
              ) : (
                <>
                  <div className="rounded-xl border border-emerald-300 dark:border-emerald-700/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-emerald-950 dark:text-emerald-200">
                        Production Activation Center — Đang khóa mặc định (Read-Only)
                      </div>
                      <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                        Không cho phép kích hoạt giao dịch thương mại thật chỉ bằng thao tác client-side. Git commit:{' '}
                        <span className="font-mono">{String(healthCenter.gitCommit || 'unavailable')}</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-emerald-900 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                      Locked · RC1
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Phiên bản &amp; Nền tảng</div>
                      <div className="mt-1 text-sm font-bold text-[#00552B] dark:text-[#C6A667]">{healthCenter.version}</div>
                      <div className="mt-1 text-slate-500">Platform: {healthCenter.platform} · Chế độ: {healthCenter.dataMode}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Giao dịch thương mại</div>
                      <div className="mt-1 text-sm font-bold">{healthCenter.commercialTransactionsAllowed ? 'Đã mở khóa' : 'Đã khóa (Preview/Demo)'}</div>
                      <div className="mt-1 text-slate-500">Bản sao lưu DB tìm thấy: {healthCenter.backupStatus?.backupFilesFound ?? 0}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Trạng thái thành phần</div>
                      <div className="mt-1 space-y-0.5 text-[11px]">
                        <div>SQLite: <strong>{String(healthCenter.statusMatrix?.sqliteIntegrity).toUpperCase()}</strong> ({healthCenter.statusMatrix?.sqliteTables} bảng)</div>
                        <div>Firebase: <strong>{healthCenter.statusMatrix?.firebaseConfigured ? 'Đã cấu hình' : 'Chưa cấu hình biến môi trường'}</strong></div>
                        <div>Gemini AI: <strong>{healthCenter.statusMatrix?.aiGeminiConfigured ? 'Đã cấu hình (Read/Propose)' : 'Chưa có key (Fallback)'}</strong></div>
                        <div>Vercel Functions: <strong>11 / 12 (Hobby Cap)</strong></div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3">
                      <div className="text-[10px] uppercase text-slate-500">Kênh thương mại</div>
                      <div className="mt-0.5 text-lg font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">{COMMERCIAL_CHANNELS.length}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3">
                      <div className="text-[10px] uppercase text-slate-500">Social OS</div>
                      <div className="mt-0.5 text-lg font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">{SOCIAL_OS_CHANNELS.length} kênh · {SOCIAL_OS_SERIES.length} series</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3">
                      <div className="text-[10px] uppercase text-slate-500">DAM đã duyệt</div>
                      <div className="mt-0.5 text-lg font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">{VERIFIED_DAM_CATALOG.length} asset</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3">
                      <div className="text-[10px] uppercase text-slate-500">AI Command Center</div>
                      <div className="mt-0.5 text-lg font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">{ROAR_AI_COMMAND_MODES.length} chế độ (RO)</div>
                    </div>
                  </div>

                  {Array.isArray(healthCenter.missingConfig) && healthCenter.missingConfig.length > 0 && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-950 dark:text-amber-200">
                      <div className="font-bold mb-1">Cấu hình còn thiếu trước khi vận hành thương mại:</div>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {healthCenter.missingConfig.map((m: string) => <li key={m}>{m}</li>)}
                      </ul>
                    </div>
                  )}

                  {Array.isArray(healthCenter.deferredServices) && healthCenter.deferredServices.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 text-xs">
                      <div className="font-bold mb-1.5">Dịch vụ hạ tầng đang hoãn triển khai (Deferred — Chi phí 0):</div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                        {healthCenter.deferredServices.map((svc: string) => (
                          <span key={svc} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#0F1915]">{svc}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 text-xs">
                    <div className="font-bold mb-2">Khả năng tính năng theo môi trường hiện tại</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.entries(healthCenter.featureAvailability || {}).map(([k, v]) => (
                        <div key={k} className="flex justify-between rounded bg-slate-50 dark:bg-[#0F1915] px-2.5 py-1.5">
                          <span className="font-mono text-[11px]">{k}</span>
                          <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 7: ROAR AI COPILOT & INTELLIGENCE (D01–D04) */}
          {tab === 'copilot' && (
            <div className="space-y-4">
              {intelErr ? (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-900 dark:text-rose-200">
                  {intelErr}
                </div>
              ) : intelligence ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-1">
                    <div className="font-bold text-[#00552B] dark:text-[#C6A667]">Executive AOP ({intelligence.periodMonth})</div>
                    {intelligence.executive?.access === 'granted' ? (
                      <>
                        <div>Trạng thái: <strong>{intelligence.executive.aopStatusLabel}</strong></div>
                        <div>Doanh thu thực tế: <strong>{formatVnd(intelligence.executive.actualRecognizedRevenueVnd)}</strong></div>
                        <div>Giá vốn (COGS): <strong>{intelligence.executive.cogsLabel}</strong></div>
                        <div className="text-[10px] text-slate-500">{intelligence.executive.forecastNote}</div>
                      </>
                    ) : (
                      <div className="text-slate-500">{intelligence.executive?.note}</div>
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-1">
                    <div className="font-bold text-[#00552B] dark:text-[#C6A667]">Coffee Intelligence</div>
                    <div>Mẻ rang: <strong>{intelligence.coffeeIntelligence?.roastBatchesCount}</strong> · Phiếu QC: <strong>{intelligence.coffeeIntelligence?.qcSheetsCount}</strong></div>
                    <div>Lô FEFO: <strong>{intelligence.coffeeIntelligence?.fefoLotsCount}</strong> · BOM/Công thức: <strong>{intelligence.coffeeIntelligence?.recipesAndBomCount}</strong></div>
                    <div className="text-[10px] text-slate-500">{intelligence.coffeeIntelligence?.greenBeanForecastNote}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-3.5 space-y-1">
                    <div className="font-bold text-[#00552B] dark:text-[#C6A667]">Marketing Intelligence</div>
                    <div>Khuyến mãi: <strong>{intelligence.marketingIntelligence?.promotionsCount}</strong> · Bài Journal: <strong>{intelligence.marketingIntelligence?.journalArticlesCount}</strong></div>
                    <div>Tự động đăng bài: <strong>Tắt</strong> · Chạy quảng cáo trả phí: <strong>Tắt</strong></div>
                    <div className="text-[10px] text-slate-500">{intelligence.marketingIntelligence?.policyNote}</div>
                  </div>
                </div>
              ) : null}

              <form onSubmit={askCopilot} className="rounded-xl border border-slate-200 dark:border-[#243830] bg-white dark:bg-[#14221C] p-4 space-y-3">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C6A667]" />
                  <span>ROAR AI Copilot (Chế độ Chỉ đọc &amp; Đề xuất — không tự ghi dữ liệu)</span>
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    value={copilotQuestion}
                    onChange={(e) => setCopilotQuestion(e.target.value)}
                    placeholder="Hỏi về tình hình vận hành, dữ liệu còn thiếu, hoặc đề xuất tối ưu..."
                    className="flex-1 rounded-lg border border-slate-300 dark:border-[#304A3F] bg-transparent px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={copilotBusy}
                    className="rounded-lg bg-[#00552B] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {copilotBusy ? 'Đang hỏi...' : 'Hỏi Copilot'}
                  </button>
                </div>
                {copilotReply && (
                  <div className="rounded-lg border border-slate-200 dark:border-[#2B4339] bg-slate-50 dark:bg-[#0F1915] p-3 text-xs space-y-2">
                    <div className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {copilotReply.aiConfigured ? 'Phản hồi Gemini AI (Read/Propose Only)' : 'Thông báo cấu hình AI (Không giả lập)'}
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{copilotReply.answer}</p>
                    {Array.isArray(copilotReply.proposals) && copilotReply.proposals.length > 0 && (
                      <ul className="list-disc pl-5 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                        {copilotReply.proposals.map((p: string) => <li key={p}>{p}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
