import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Play,
  Plus,
  Power,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  ErpAutomationActionType,
  ErpAutomationRule,
  ErpAutomationTriggerType,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface ErpWorkflowAutomationTabProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

interface WorkflowEvalItem {
  ruleId: string;
  ruleName: string;
  triggerType: ErpAutomationTriggerType;
  actionType: ErpAutomationActionType;
  matchedCount: number;
  createdActions: string[];
  samples: Array<{ refCode: string; label: string; metricText: string }>;
}

const TRIGGER_META: Record<
  ErpAutomationTriggerType,
  { label: string; unit: string; defaultThreshold: number; module: ErpSubModuleId }
> = {
  so_amount_over: {
    label: 'Đơn hàng bán (SO) có tổng giá trị ≥',
    unit: 'VNĐ',
    defaultThreshold: 50_000_000,
    module: 'sales_fmcg',
  },
  so_discount_over: {
    label: 'Chiết khấu dòng hàng trên SO vượt quá >',
    unit: '%',
    defaultThreshold: 12,
    module: 'sales_fmcg',
  },
  overdue_ar_days: {
    label: 'Công nợ phải thu (AR 131) quá hạn ≥',
    unit: 'ngày',
    defaultThreshold: 15,
    module: 'accounting_gl',
  },
  near_expiry_days: {
    label: 'Lô hàng trong kho còn hạn sử dụng ≤',
    unit: 'ngày',
    defaultThreshold: 30,
    module: 'warehouse_wms',
  },
  low_stock_minmax: {
    label: 'Tồn kho SKU giảm xuống dưới định mức',
    unit: 'đơn vị',
    defaultThreshold: 20,
    module: 'procurement_rfq',
  },
  cash_over_float: {
    label: 'Số dư két tiền mặt chi nhánh vượt quá',
    unit: 'VNĐ',
    defaultThreshold: 30_000_000,
    module: 'cash_treasury',
  },
  high_food_cost: {
    label: 'Tỷ trọng giá vốn F&B vượt ngưỡng',
    unit: '%',
    defaultThreshold: 35,
    module: 'pos_restaurant',
  },
};

const ACTION_META: Record<ErpAutomationActionType, { label: string; targetModule: ErpSubModuleId }> = {
  create_l2_approval: {
    label: 'Tự động tạo Phiếu Phê duyệt Cấp 2 (CFO / Giám đốc)',
    targetModule: 'approvals',
  },
  create_followup_task: {
    label: 'Tự động giao Lịch nhắc / Cuộc gọi đòi nợ cho NV phụ trách',
    targetModule: 'accounting_gl',
  },
  create_clearance_approval: {
    label: 'Tự động lập Đề xuất Xả hàng Khuyến mãi lô cận date',
    targetModule: 'approvals',
  },
  create_draft_rfq: {
    label: 'Tự động tạo Yêu cầu Báo giá (RFQ nháp) gửi NCC',
    targetModule: 'procurement_rfq',
  },
  notify_remit: {
    label: 'Cảnh báo nộp tiền két về Quỹ Tổng',
    targetModule: 'cash_treasury',
  },
  flag_reorder: {
    label: 'Đánh dấu SKU cần đặt hàng bổ sung ngay',
    targetModule: 'procurement_rfq',
  },
  alert_manager: {
    label: 'Ghi cảnh báo & Tạo công việc cho Quản lý',
    targetModule: 'enterprise_suite',
  },
};

const QUICK_TEMPLATES: Array<{
  name: string;
  triggerType: ErpAutomationTriggerType;
  thresholdValue: number;
  actionType: ErpAutomationActionType;
  description: string;
}> = [
  {
    name: 'Đơn bán hàng lớn ≥ 30 triệu trình duyệt cấp 2',
    triggerType: 'so_amount_over',
    thresholdValue: 30_000_000,
    actionType: 'create_l2_approval',
    description: 'Kiểm soát rủi ro công nợ & giá bán cho các đơn B2B/đại lý giá trị cao',
  },
  {
    name: 'Công nợ AR 131 quá hạn ≥ 7 ngày tự lập lịch gọi đòi nợ',
    triggerType: 'overdue_ar_days',
    thresholdValue: 7,
    actionType: 'create_followup_task',
    description: 'Giảm số ngày thu tiền bình quân (DSO) bằng nhắc nhở thu hồi tự động',
  },
  {
    name: 'Lô hàng còn HSD ≤ 45 ngày tự lập đề xuất xả hàng KM',
    triggerType: 'near_expiry_days',
    thresholdValue: 45,
    actionType: 'create_clearance_approval',
    description: 'Phòng ngừa rủi ro hủy hàng hết hạn theo nguyên tắc FEFO',
  },
  {
    name: 'Tồn kho xuống dưới ngưỡng an toàn tự tạo RFQ nháp',
    triggerType: 'low_stock_minmax',
    thresholdValue: 25,
    actionType: 'create_draft_rfq',
    description: 'Tự động khởi tạo đề nghị mua hàng gửi nhà cung cấp khi hụt tồn',
  },
];

export const ErpWorkflowAutomationTab: React.FC<ErpWorkflowAutomationTabProps> = ({
  state,
  onStateChange,
  onNavigateModule,
}) => {
  const rules: ErpAutomationRule[] = state.automationRules || [];
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<ErpAutomationTriggerType>('so_amount_over');
  const [thresholdValue, setThresholdValue] = useState<number>(30_000_000);
  const [actionType, setActionType] = useState<ErpAutomationActionType>('create_l2_approval');
  const [description, setDescription] = useState('');

  const [evalResults, setEvalResults] = useState<{
    dryRun: boolean;
    totalMatched: number;
    totalActionsCreated: number;
    evaluations: WorkflowEvalItem[];
  } | null>(null);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/enterprise/workflows/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          triggerType,
          thresholdValue,
          actionType,
          description: description.trim() || undefined,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể tạo quy tắc tự động.' });
      } else {
        onStateChange(data.state);
        setName('');
        setDescription('');
        setFeedback({ kind: 'ok', text: `Đã lưu quy tắc tự động hóa "${name.trim()}".` });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    setName(tpl.name);
    setTriggerType(tpl.triggerType);
    setThresholdValue(tpl.thresholdValue);
    setActionType(tpl.actionType);
    setDescription(tpl.description);
  };

  const handleToggleRule = async (rule: ErpAutomationRule) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(`/api/erp/enterprise/workflows/rules/${rule.id}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !rule.active }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể đổi trạng thái quy tắc.' });
      } else {
        onStateChange(data.state);
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRule = async (rule: ErpAutomationRule) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(`/api/erp/enterprise/workflows/rules/${rule.id}`, {
        method: 'DELETE',
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể xóa quy tắc.' });
      } else {
        onStateChange(data.state);
        setFeedback({ kind: 'ok', text: `Đã xóa quy tắc "${rule.name}".` });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleEvaluate = async (dryRun: boolean, ruleId?: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/enterprise/workflows/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun, ruleId }),
      });
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        dryRun?: boolean;
        totalMatched?: number;
        totalActionsCreated?: number;
        evaluations?: WorkflowEvalItem[];
        state?: ErpSuiteState;
        error?: string;
      }>(res);
      if (!res.ok || !data?.ok) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể chạy kiểm tra quy tắc.' });
      } else {
        if (data.state) onStateChange(data.state);
        setEvalResults({
          dryRun: Boolean(data.dryRun),
          totalMatched: data.totalMatched || 0,
          totalActionsCreated: data.totalActionsCreated || 0,
          evaluations: data.evaluations || [],
        });
        setFeedback({
          kind: 'ok',
          text: dryRun
            ? `Mô phỏng Dry-Run hoàn tất: phát hiện ${data.totalMatched || 0} bản ghi thỏa điều kiện (chưa ghi dữ liệu).`
            : `Thực thi tự động hoàn tất: quét khớp ${data.totalMatched || 0} bản ghi · Đã tự động tạo ${data.totalActionsCreated || 0} hành động mới (Phiếu duyệt / Lịch nhắc / RFQ).`,
        });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const activeCount = rules.filter((r) => r.active).length;

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Header + Engine Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Zap className="h-4 w-4 text-amber-500" />
              No-Code Workflow Automation Studio (Khi… → Nếu… → Tự động làm…)
            </h3>
            <p className="text-xs text-slate-500">
              Tự thiết lập kịch bản kiểm soát & tự động hóa vận hành không cần viết code · Đang kích hoạt{' '}
              <strong className="font-mono-num text-slate-900 dark:text-white">
                {activeCount}/{rules.length}
              </strong>{' '}
              luật
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || activeCount === 0}
              onClick={() => void handleEvaluate(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <FlaskConical className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              Mô phỏng (Dry-Run)
            </button>
            <button
              type="button"
              disabled={busy || activeCount === 0}
              onClick={() => void handleEvaluate(false)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer whitespace-nowrap dark:bg-slate-100 dark:text-slate-900"
            >
              <Play className="h-3.5 w-3.5" />
              Chạy toàn bộ luật ngay
            </button>
          </div>
        </div>

        {/* Quick 1-click presets */}
        <div className="mt-3.5 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="mb-2 text-[11px] font-medium text-slate-500">
            Mẫu kịch bản chuẩn ERP (bấm để điền nhanh biểu mẫu bên dưới):
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-slate-400 hover:bg-slate-100/70 transition cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-600"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                  {tpl.name}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">{tpl.description}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Visual 3-Step Rule Builder */}
      <form
        onSubmit={handleCreateRule}
        className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          Tạo quy tắc tự động mới (When → If → Then)
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Tên quy tắc</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Đơn B2B ≥ 50 triệu tự trình duyệt CFO"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">1. KHI (Sự kiện & Điều kiện)</label>
            <select
              value={triggerType}
              onChange={(e) => {
                const next = e.target.value as ErpAutomationTriggerType;
                setTriggerType(next);
                setThresholdValue(TRIGGER_META[next].defaultThreshold);
              }}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {(Object.keys(TRIGGER_META) as ErpAutomationTriggerType[]).map((k) => (
                <option key={k} value={k}>
                  {TRIGGER_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              2. NGƯỠNG ({TRIGGER_META[triggerType].unit})
            </label>
            <input
              type="number"
              min={1}
              required
              value={thresholdValue}
              onChange={(e) => setThresholdValue(Math.max(1, Number(e.target.value) || 1))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">3. THÌ (Hành động tự động)</label>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as ErpAutomationActionType)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {(Object.keys(ACTION_META) as ErpAutomationActionType[]).map((k) => (
                <option key={k} value={k}>
                  {ACTION_META[k].label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ghi chú mục đích áp dụng (tùy chọn)..."
            className="h-8 flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Lưu quy tắc mới
          </button>
        </div>
      </form>

      {/* Dry-Run / Execution Result Preview */}
      {evalResults && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3 dark:border-indigo-900/60 dark:bg-indigo-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {evalResults.dryRun
                ? `Kết quả Mô phỏng (Dry-Run): ${evalResults.totalMatched} bản ghi chạm ngưỡng`
                : `Kết quả Thực thi Live: ${evalResults.totalMatched} bản ghi khớp · Đã tạo ${evalResults.totalActionsCreated} hành động mới`}
            </div>
            <button
              type="button"
              onClick={() => setEvalResults(null)}
              className="text-[11px] font-medium text-indigo-700 underline cursor-pointer dark:text-indigo-300"
            >
              Ẩn kết quả
            </button>
          </div>
          <div className="space-y-2">
            {evalResults.evaluations.map((ev) => (
              <div
                key={ev.ruleId}
                className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-slate-900 dark:text-white">{ev.ruleName}</div>
                  <span
                    className={`font-mono-num text-[11px] font-semibold ${
                      ev.matchedCount > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {ev.matchedCount} bản ghi khớp
                  </span>
                </div>
                {ev.samples.length > 0 && (
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {ev.samples.map((s) => (
                      <div
                        key={s.refCode}
                        className="flex items-center justify-between rounded border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-950"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{s.label}</span>
                        <span className="font-mono-num font-semibold text-slate-600 dark:text-slate-400 shrink-0 ml-2">
                          {s.metricText}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {ev.createdActions.length > 0 && (
                  <div className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    Đã tự động tạo: {ev.createdActions.join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Existing Rules Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            Danh sách Quy tắc Tự động hóa ({rules.length})
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <button
              type="button"
              onClick={() => onNavigateModule('approvals')}
              className="font-medium text-slate-600 hover:text-slate-900 hover:underline cursor-pointer dark:text-slate-400 dark:hover:text-white"
            >
              Xem Phiếu duyệt →
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('procurement_rfq')}
              className="font-medium text-slate-600 hover:text-slate-900 hover:underline cursor-pointer dark:text-slate-400 dark:hover:text-white"
            >
              Xem RFQ Mua hàng →
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {rules.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Chưa có quy tắc tự động hóa nào. Chọn một mẫu gợi ý ở trên để bắt đầu ngay.
            </div>
          ) : (
            rules.map((r) => {
              const tMeta = TRIGGER_META[r.triggerType];
              const aMeta = ACTION_META[r.actionType];
              return (
                <div
                  key={r.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs ${
                    r.active ? '' : 'opacity-60 bg-slate-50/60 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{r.name}</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          r.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {r.active ? 'Đang bật' : 'Tạm dừng'}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        · Đã kích hoạt {r.triggerCount} lần
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <span>
                        <strong>KHI:</strong> {tMeta?.label || r.triggerType}{' '}
                        <strong className="font-mono-num text-slate-900 dark:text-white">
                          {r.thresholdValue.toLocaleString('vi-VN')} {tMeta?.unit || ''}
                        </strong>
                      </span>
                      <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                      <span>
                        <strong>THÌ:</strong> {aMeta?.label || r.actionType}
                      </span>
                    </div>
                    {r.lastRunSummary && (
                      <div className="text-[11px] text-slate-500">
                        Lần chạy gần nhất:{' '}
                        {r.lastRunAt ? new Date(r.lastRunAt).toLocaleString('vi-VN') : '—'} — {r.lastRunSummary}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy || !r.active}
                      onClick={() => void handleEvaluate(false, r.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <Play className="h-3 w-3" />
                      Chạy
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleRule(r)}
                      title={r.active ? 'Tạm dừng luật' : 'Bật lại luật'}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteRule(r)}
                      title="Xóa quy tắc"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
