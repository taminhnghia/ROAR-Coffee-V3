import React, { useEffect, useRef, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Eraser,
  ExternalLink,
  FileSignature,
  GitBranch,
  Pencil,
  PenTool,
  Plus,
  Printer,
  RefreshCcw,
  Save,
  Send,
  ShieldCheck,
  Sliders,
  Stamp,
  XCircle,
} from 'lucide-react';
import type {
  ErpApprovalRecord,
  ErpApprovalWorkflowRule,
  ErpESignDocument,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { printApprovalDocument, printESignDocument } from '../../utils/erpPrintDocuments';
import { CompactTabBar, ErpStagePipeline } from '../ui/CompactTabBar';
import { ErpFilterToolbar, type ErpViewMode } from '../ui/ErpFilterToolbar';
import { ErpApprovalWorkflowBuilder } from './ErpApprovalWorkflowBuilder';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpGovernanceModulesPanelProps {
  activeSubModule: Extract<ErpSubModuleId, 'approvals' | 'esign'>;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
  currentUserName?: string;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const APPROVAL_CATEGORY_LABELS: Record<ErpApprovalRecord['category'], string> = {
  expense: 'Chi phí vận hành',
  purchase: 'Đề xuất mua sắm',
  payment: 'Đề nghị thanh toán',
  travel: 'Tạm ứng công tác',
  hr_promotion: 'Đề bạt / Nhân sự',
  contract: 'Phê duyệt hợp đồng',
  asset_borrow: 'Mượn thiết bị / Tài sản',
};

const ESIGN_TYPE_LABELS: Record<ErpESignDocument['docType'], string> = {
  contract: 'Hợp đồng Đại lý / Đối tác',
  proposal: 'Đề xuất thương mại',
  nda: 'Cam kết bảo mật (NDA)',
  hr_offer: 'Thư mời nhận việc / HĐLĐ',
  handover: 'Biên bản bàn giao',
};

function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

// --- HTML5 Canvas Hand-Drawn Signature Pad ---
const SignaturePadCanvas: React.FC<{
  onChangeDataUrl: (dataUrl: string) => void;
}> = ({ onChangeDataUrl }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasInkRef = useRef(false);

  const getCoords = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e, canvas);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.4;
    ctx.lineTo(x, y);
    ctx.stroke();
    hasInkRef.current = true;
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasInkRef.current) {
      onChangeDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    hasInkRef.current = false;
    onChangeDataUrl('');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1 font-medium">
          <PenTool className="h-3 w-3" />
          Ký trực tiếp bằng chuột hoặc cảm ứng vào khung bên dưới
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <Eraser className="h-3 w-3" />
          Xóa vẽ lại
        </button>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-700">
        <canvas
          ref={canvasRef}
          width={560}
          height={150}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-[140px] w-full cursor-crosshair touch-none block"
        />
      </div>
    </div>
  );
};

export const ErpGovernanceModulesPanel: React.FC<ErpGovernanceModulesPanelProps> = ({
  activeSubModule,
  state,
  onStateChange,
  isManager,
  currentUserName = 'Thành viên NEXO',
  onOpenDetail,
}) => {
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // --- D12: Approvals State ---
  const [aprTab, setAprTab] = useState<'requests' | 'workflows' | 'guide'>('requests');
  const [aprFilter, setAprFilter] = useState<string>('all');
  const [aprSearch, setAprSearch] = useState('');
  const [aprGroupBy, setAprGroupBy] = useState<string>('none');
  const [aprView, setAprView] = useState<ErpViewMode>('list');
  const [selectedAprIds, setSelectedAprIds] = useState<string[]>([]);
  const [aprCategory, setAprCategory] = useState<ErpApprovalRecord['category']>('expense');
  const [aprWorkflowId, setAprWorkflowId] = useState<string>('');
  const [aprTitle, setAprTitle] = useState('');
  const [aprDept, setAprDept] = useState('Kinh doanh');
  const [aprAmount, setAprAmount] = useState<string>('2500000');
  const [aprNeededDate, setAprNeededDate] = useState(
    new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10)
  );
  const [aprApprover1, setAprApprover1] = useState('');
  const [aprApprover2, setAprApprover2] = useState('');
  const [aprApprover3, setAprApprover3] = useState('');
  const [aprDesc, setAprDesc] = useState('');
  const [decisionNotesDraft, setDecisionNotesDraft] = useState<Record<string, string>>({});

  // Inline edit/adjust approval ticket state
  const [editingAprId, setEditingAprId] = useState<string | null>(null);
  const [editAprTitle, setEditAprTitle] = useState('');
  const [editAprCategory, setEditAprCategory] = useState<ErpApprovalRecord['category']>('expense');
  const [editAprDept, setEditAprDept] = useState('');
  const [editAprAmount, setEditAprAmount] = useState('');
  const [editAprNeededDate, setEditAprNeededDate] = useState('');
  const [editAprWorkflowId, setEditAprWorkflowId] = useState('');
  const [editAprDesc, setEditAprDesc] = useState('');
  const [editAprReason, setEditAprReason] = useState('');

  // --- D13: E-Sign State ---
  const [docType, setDocType] = useState<ErpESignDocument['docType']>('contract');
  const [docTitle, setDocTitle] = useState('');
  const [docCounterparty, setDocCounterparty] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docContent, setDocContent] = useState('');
  const [activeSignDocId, setActiveSignDocId] = useState<string | null>(null);
  const [signerName, setSignerName] = useState(currentUserName);
  const [signerTitle, setSignerTitle] = useState('Đại diện NEXO');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');

  const runMutation = async (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'DELETE' ? undefined : JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: successMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP. Vui lòng kiểm tra mạng và thử lại.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const renderNotice = () =>
    notice ? (
      <div
        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
          notice.type === 'ok'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
        }`}
      >
        <span>{notice.text}</span>
        <button
          type="button"
          onClick={() => setNotice(null)}
          className="ml-3 text-[11px] underline opacity-75 hover:opacity-100"
        >
          Đóng
        </button>
      </div>
    ) : null;

  // =========================================================================
  // D12: Multi-Level Approvals + Customizable Workflow Builder & Revision Loop
  // =========================================================================
  if (activeSubModule === 'approvals') {
    const approvals = state.approvals || [];
    const workflows: ErpApprovalWorkflowRule[] = state.approvalWorkflows || [];
    const activeWorkflows = workflows.filter((w) => w.active);

    const pendingCount = approvals.filter(
      (a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3'
    ).length;
    const revisionCount = approvals.filter((a) => a.status === 'needs_revision').length;
    const approvedCount = approvals.filter((a) => a.status === 'approved').length;
    const rejectedCount = approvals.filter((a) => a.status === 'rejected').length;
    const approvedSum = approvals
      .filter((a) => a.status === 'approved')
      .reduce((s, a) => s + a.amountVnd, 0);

    const parsedAmount = Number(aprAmount) || 0;

    // Live preview of which workflow & steps will trigger for the new request form
    const previewWorkflow = (() => {
      if (aprWorkflowId) {
        const picked = workflows.find((w) => w.id === aprWorkflowId);
        if (picked) return picked;
      }
      return (
        activeWorkflows.find(
          (w) =>
            w.category === aprCategory &&
            parsedAmount >= w.minAmountVnd &&
            (w.maxAmountVnd === undefined || parsedAmount <= w.maxAmountVnd)
        ) ||
        activeWorkflows.find(
          (w) =>
            w.category === 'all' &&
            parsedAmount >= w.minAmountVnd &&
            (w.maxAmountVnd === undefined || parsedAmount <= w.maxAmountVnd)
        ) ||
        activeWorkflows[0]
      );
    })();

    const previewSteps = previewWorkflow
      ? previewWorkflow.steps.filter((st, idx) => idx === 0 || parsedAmount >= (st.conditionMinVnd ?? 0))
      : [
          { level: 1, stepName: 'Duyệt Cấp 1', approverRole: 'Trưởng bộ phận', slaHours: 12, conditionMinVnd: 0 },
          ...(parsedAmount >= 5_000_000
            ? [{ level: 2, stepName: 'Duyệt Cấp 2', approverRole: 'Ban Giám đốc', slaHours: 24, conditionMinVnd: 5_000_000 }]
            : []),
        ];

    const filtered = approvals.filter((a) => {
      if (
        aprFilter === 'pending' &&
        !(a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3')
      ) {
        return false;
      }
      if (aprFilter === 'needs_revision' && a.status !== 'needs_revision') return false;
      if (aprFilter === 'approved' && a.status !== 'approved') return false;
      if (aprFilter === 'rejected' && a.status !== 'rejected') return false;
      if (aprFilter === 'high_value' && a.amountVnd < 5_000_000) return false;
      const q = aprSearch.trim().toLowerCase();
      if (
        q &&
        !a.code.toLowerCase().includes(q) &&
        !a.title.toLowerCase().includes(q) &&
        !a.department.toLowerCase().includes(q) &&
        !a.requesterName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const groupedApprovals: Array<{ key: string; label: string; items: ErpApprovalRecord[] }> =
      (() => {
        if (aprGroupBy === 'none') {
          return [{ key: 'all', label: '', items: filtered }];
        }
        const map = new Map<string, ErpApprovalRecord[]>();
        const statusLabel: Record<ErpApprovalRecord['status'], string> = {
          pending_l1: 'Chờ duyệt Cấp 1',
          pending_l2: 'Chờ duyệt Cấp 2',
          pending_l3: 'Chờ duyệt Cấp 3',
          needs_revision: 'Cần điều chỉnh',
          approved: 'Đã phê duyệt',
          rejected: 'Đã từ chối',
        };
        for (const item of filtered) {
          const gKey = aprGroupBy === 'department' ? item.department : statusLabel[item.status];
          const bucket = map.get(gKey) || [];
          bucket.push(item);
          map.set(gKey, bucket);
        }
        return Array.from(map.entries()).map(([key, items]) => ({ key, label: key, items }));
      })();

    const toggleSelectApr = (id: string) => {
      setSelectedAprIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    };

    const startEditApproval = (item: ErpApprovalRecord) => {
      setEditingAprId(item.id);
      setEditAprTitle(item.title);
      setEditAprCategory(item.category);
      setEditAprDept(item.department);
      setEditAprAmount(String(item.amountVnd));
      setEditAprNeededDate(item.neededByDate);
      setEditAprWorkflowId(item.workflowId || '');
      setEditAprDesc(item.description || '');
      setEditAprReason('');
    };

    const exportSelectedApprovalsExcel = () => {
      const targetRows =
        selectedAprIds.length > 0
          ? approvals.filter((a) => selectedAprIds.includes(a.id))
          : filtered;
      const rows = targetRows.map((a) => ({
        'Mã phiếu': a.code,
        'Quy trình': a.workflowName || 'Chuẩn',
        'Loại đề xuất': APPROVAL_CATEGORY_LABELS[a.category],
        'Tiêu đề': a.title,
        'Người đề xuất': a.requesterName,
        'Phòng ban': a.department,
        'Giá trị (VNĐ)': a.amountVnd,
        'Số lần điều chỉnh': a.revisionCount || 0,
        'Hạn cần': a.neededByDate,
        'Trạng thái': a.status,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'PheDuyet');
      XLSX.writeFile(wb, `ROAR_Coffee_PheDuyet_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    return (
      <div className="space-y-4">
        {renderNotice()}

        {/* Color-Coded Approvals Sub-Navigation Tabs */}
        <CompactTabBar<'requests' | 'workflows' | 'guide'>
          activeId={aprTab}
          onChange={setAprTab}
          items={[
            {
              id: 'requests',
              label: 'Phiếu yêu cầu phê duyệt',
              shortLabel: 'Phiếu duyệt',
              icon: Stamp,
              count: pendingCount + revisionCount,
              tone: 'blue',
            },
            {
              id: 'workflows',
              label: 'Thiết lập & Điều chỉnh Quy trình',
              shortLabel: 'Quy trình duyệt',
              icon: Sliders,
              count: workflows.length,
              tone: 'indigo',
            },
            {
              id: 'guide',
              label: 'Lưu đồ & Ma trận Hạn mức',
              shortLabel: 'Lưu đồ & Hạn mức',
              icon: GitBranch,
              tone: 'emerald',
            },
          ]}
        />

        {(aprTab === 'workflows' || aprTab === 'guide') ? (
          <ErpApprovalWorkflowBuilder
            mode={aprTab}
            workflows={workflows}
            isManager={isManager}
            busy={busy}
            onRunMutation={runMutation}
          />
        ) : (
          <div className="space-y-5">
            {/* KPI Row */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-[11px] font-medium text-slate-500">Đang chờ phê duyệt</div>
                <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {pendingCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-[11px] font-medium text-slate-500">Cần điều chỉnh</div>
                <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-orange-600 dark:text-orange-400">
                  {revisionCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-[11px] font-medium text-slate-500">Đã phê duyệt</div>
                <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {approvedCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-[11px] font-medium text-slate-500">Đã từ chối</div>
                <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {rejectedCount}
                </div>
              </div>
              <div className="col-span-2 lg:col-span-1 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-[11px] font-medium text-slate-500">Tổng giá trị đã duyệt</div>
                <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatVnd(approvedSum)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Create Request Form */}
              <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Stamp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Gửi Yêu cầu Phê duyệt mới
                </div>

                {/* 1-Click Approval Proposal Templates */}
                <div className="mt-2.5">
                  <div className="mb-1.5 text-[11px] font-medium text-slate-500">
                    Chọn nhanh mẫu đề xuất:
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      {
                        label: 'Mua thiết bị',
                        category: 'purchase' as const,
                        title: 'Đề xuất mua máy in mã vạch & thiết bị quét kho',
                        dept: 'Vận hành & Kho',
                        amount: '8500000',
                        desc: 'Phục vụ kiểm kê xuất nhập kho và dán tem lô hàng theo quy chuẩn.',
                      },
                      {
                        label: 'Tạm ứng công tác',
                        category: 'travel' as const,
                        title: 'Tạm ứng chi phí công tác gặp đại lý khu vực miền Trung',
                        dept: 'Kinh doanh B2B',
                        amount: '4500000',
                        desc: 'Bao gồm vé di chuyển, lưu trú 3 ngày và tiếp khách đại lý mới.',
                      },
                      {
                        label: 'Thanh toán NCC',
                        category: 'payment' as const,
                        title: 'Đề nghị thanh toán công nợ đợt 2 nhà cung cấp bao bì',
                        dept: 'Mua hàng',
                        amount: '18500000',
                        desc: 'Đã kiểm nhận đủ hàng tại kho và đối khớp hóa đơn GTGT hợp lệ.',
                      },
                      {
                        label: 'Hợp đồng đại lý',
                        category: 'contract' as const,
                        title: 'Phê duyệt chính sách chiết khấu Hợp đồng Đại lý cấp 1',
                        dept: 'Kinh doanh',
                        amount: '50000000',
                        desc: 'Cam kết sản lượng quý và điều khoản thanh toán công nợ 15 ngày.',
                      },
                    ].map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setAprCategory(tpl.category);
                          setAprTitle(tpl.title);
                          setAprDept(tpl.dept);
                          setAprAmount(tpl.amount);
                          setAprDesc(tpl.desc);
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50/60 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        Loại đề xuất
                      </label>
                      <select
                        value={aprCategory}
                        onChange={(e) =>
                          setAprCategory(e.target.value as ErpApprovalRecord['category'])
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        {(Object.keys(APPROVAL_CATEGORY_LABELS) as ErpApprovalRecord['category'][]).map(
                          (cat) => (
                            <option key={cat} value={cat}>
                              {APPROVAL_CATEGORY_LABELS[cat]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        Quy trình áp dụng
                      </label>
                      <select
                        value={aprWorkflowId}
                        onChange={(e) => setAprWorkflowId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="">Tự động theo hạn mức & loại đề xuất</option>
                        {activeWorkflows.map((wf) => (
                          <option key={wf.id} value={wf.id}>
                            {wf.code} — {wf.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={aprTitle}
                    onChange={(e) => setAprTitle(e.target.value)}
                    placeholder="Tiêu đề đề xuất (VD: Tạm ứng chi phí hội chợ...)"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={aprDept}
                      onChange={(e) => setAprDept(e.target.value)}
                      placeholder="Phòng ban"
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="date"
                      value={aprNeededDate}
                      onChange={(e) => setAprNeededDate(e.target.value)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Giá trị đề xuất (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={aprAmount}
                      onChange={(e) => setAprAmount(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  {/* Live Routing Preview Strip */}
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-2.5 space-y-1.5 dark:border-indigo-900/80 dark:bg-indigo-950/40">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-indigo-800 dark:text-indigo-300">
                        Luồng dự kiến ({previewSteps.length} cấp)
                      </span>
                      <span className="font-mono-num text-[10px] text-indigo-700 dark:text-indigo-400">
                        {previewWorkflow?.code || 'CHUẨN'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                      {previewSteps.map((st, idx) => (
                        <React.Fragment key={st.level}>
                          <span className="font-medium">
                            C{st.level}: {st.approverRole} ({st.slaHours}h)
                          </span>
                          {idx < previewSteps.length - 1 && (
                            <ArrowRight className="h-3 w-3 text-indigo-400 shrink-0" />
                          )}
                        </React.Fragment>
                      ))}
                      {previewWorkflow?.autoPostJournal && (
                        <>
                          <ArrowRight className="h-3 w-3 text-emerald-500 shrink-0" />
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Tự ghi Sổ cái
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Optional Custom Approver Overrides */}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={aprApprover1}
                      onChange={(e) => setAprApprover1(e.target.value)}
                      placeholder={`C1: ${previewSteps[0]?.approverRole || 'Trưởng bộ phận'}`}
                      className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={aprApprover2}
                      onChange={(e) => setAprApprover2(e.target.value)}
                      placeholder={
                        previewSteps[1]
                          ? `C2: ${previewSteps[1].approverRole}`
                          : 'C2 (nếu vượt ngưỡng)'
                      }
                      disabled={previewSteps.length < 2}
                      className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-45 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  {previewSteps.length >= 3 && (
                    <input
                      type="text"
                      value={aprApprover3}
                      onChange={(e) => setAprApprover3(e.target.value)}
                      placeholder={`C3: ${previewSteps[2]?.approverRole || 'Ban Giám đốc'}`}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  )}

                  <textarea
                    rows={3}
                    value={aprDesc}
                    onChange={(e) => setAprDesc(e.target.value)}
                    placeholder="Diễn giải mục đích, chứng từ đính kèm hoặc nhà cung cấp..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const ok = await runMutation(
                        '/api/erp/approvals',
                        'POST',
                        {
                          category: aprCategory,
                          workflowId: aprWorkflowId || undefined,
                          title: aprTitle,
                          department: aprDept,
                          amountVnd: parsedAmount,
                          neededByDate: aprNeededDate,
                          approverLevel1: aprApprover1 || undefined,
                          approverLevel2: previewSteps.length >= 2 ? aprApprover2 || undefined : undefined,
                          approverLevel3: previewSteps.length >= 3 ? aprApprover3 || undefined : undefined,
                          description: aprDesc,
                        },
                        'Đã gửi phiếu yêu cầu phê duyệt vào luồng xử lý.'
                      );
                      if (ok) {
                        setAprTitle('');
                        setAprDesc('');
                        setAprApprover1('');
                        setAprApprover2('');
                        setAprApprover3('');
                      }
                    }}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Trình Phê duyệt ({previewSteps.length} cấp)
                  </button>
                </div>
              </div>

              {/* Approval Queue */}
              <div className="lg:col-span-8 space-y-3">
                <ErpFilterToolbar
                  searchQuery={aprSearch}
                  onSearchChange={setAprSearch}
                  searchPlaceholder="Tìm mã phiếu, tiêu đề, phòng ban, người trình..."
                  filters={[
                    { id: 'all', label: 'Tất cả', count: approvals.length },
                    { id: 'pending', label: 'Chờ duyệt', count: pendingCount },
                    { id: 'needs_revision', label: 'Cần điều chỉnh', count: revisionCount },
                    { id: 'approved', label: 'Đã duyệt', count: approvedCount },
                    { id: 'rejected', label: 'Từ chối', count: rejectedCount },
                    {
                      id: 'high_value',
                      label: 'Từ 5 triệu',
                      count: approvals.filter((a) => a.amountVnd >= 5_000_000).length,
                    },
                  ]}
                  activeFilter={aprFilter}
                  onFilterChange={setAprFilter}
                  groupOptions={[
                    { id: 'none', label: 'Không nhóm' },
                    { id: 'department', label: 'Theo phòng ban' },
                    { id: 'status', label: 'Theo trạng thái' },
                  ]}
                  activeGroupBy={aprGroupBy}
                  onGroupByChange={setAprGroupBy}
                  viewModes={['list', 'kanban']}
                  activeView={aprView}
                  onViewChange={setAprView}
                  rightSlot={
                    <button
                      type="button"
                      onClick={exportSelectedApprovalsExcel}
                      title="Xuất Excel danh sách phiếu duyệt"
                      className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Excel</span>
                    </button>
                  }
                />

                {/* Bulk Selection Action Strip */}
                {selectedAprIds.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900">
                    <span className="font-semibold">
                      Đã chọn {selectedAprIds.length} phiếu đề xuất
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isManager && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              const ok = await runMutation(
                                '/api/erp/approvals/bulk-decide',
                                'POST',
                                { ids: selectedAprIds, decision: 'approved' },
                                `Đã phê duyệt hàng loạt ${selectedAprIds.length} phiếu đề xuất.`
                              );
                              if (ok) setSelectedAprIds([]);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Duyệt hàng loạt
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              const ok = await runMutation(
                                '/api/erp/approvals/bulk-decide',
                                'POST',
                                { ids: selectedAprIds, decision: 'rejected' },
                                `Đã từ chối hàng loạt ${selectedAprIds.length} phiếu.`
                              );
                              if (ok) setSelectedAprIds([]);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-rose-600 px-2.5 text-[11px] font-semibold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Từ chối hàng loạt
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={exportSelectedApprovalsExcel}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-white/25 px-2.5 text-[11px] font-medium hover:bg-white/10 cursor-pointer dark:border-slate-900/25"
                      >
                        <Download className="h-3 w-3" />
                        Xuất Excel chọn
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedAprIds([])}
                        className="h-7 px-2 text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        Bỏ chọn
                      </button>
                    </div>
                  </div>
                )}

                {filtered.length === 0 ? (
                  <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                    Chưa có phiếu đề xuất nào khớp điều kiện lọc.
                  </div>
                ) : aprView === 'kanban' ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                    {[
                      {
                        key: 'needs_revision',
                        title: 'Cần điều chỉnh',
                        items: filtered.filter((a) => a.status === 'needs_revision'),
                      },
                      {
                        key: 'pending_l1',
                        title: 'Chờ duyệt Cấp 1',
                        items: filtered.filter((a) => a.status === 'pending_l1'),
                      },
                      {
                        key: 'pending_l23',
                        title: 'Chờ duyệt Cấp 2/3',
                        items: filtered.filter(
                          (a) => a.status === 'pending_l2' || a.status === 'pending_l3'
                        ),
                      },
                      {
                        key: 'done',
                        title: 'Đã duyệt / Từ chối',
                        items: filtered.filter(
                          (a) => a.status === 'approved' || a.status === 'rejected'
                        ),
                      },
                    ].map((col) => (
                      <div
                        key={col.key}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                          <span>{col.title}</span>
                          <span className="font-mono-num text-[11px] text-slate-500">
                            {col.items.length}
                          </span>
                        </div>
                        {col.items.length === 0 ? (
                          <div className="py-6 text-center text-[11px] text-slate-400">Trống</div>
                        ) : (
                          col.items.map((item) => (
                            <div
                              key={item.id}
                              onClick={() => onOpenDetail?.({ type: 'approval', id: item.id })}
                              className="rounded-lg border border-slate-200 bg-white p-3 text-xs hover:border-slate-400 transition-colors cursor-pointer dark:border-slate-800 dark:bg-slate-900"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono-num font-semibold text-slate-600 dark:text-slate-300">
                                  {item.code}
                                </span>
                                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                                  {formatVnd(item.amountVnd)}
                                </span>
                              </div>
                              <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                                {item.title}
                              </div>
                              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                                <span className="truncate">{item.department}</span>
                                <span className="font-mono-num shrink-0">{item.neededByDate}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  groupedApprovals.map((group) => (
                    <div key={group.key} className="space-y-3">
                      {group.label && (
                        <div className="flex items-center justify-between rounded-lg bg-slate-100/90 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                          <span>
                            {group.label} ({group.items.length})
                          </span>
                          <span className="font-mono-num tabular-nums">
                            {formatVnd(group.items.reduce((s, x) => s + x.amountVnd, 0))}
                          </span>
                        </div>
                      )}
                      {group.items.map((item) => {
                        const isPending =
                          item.status === 'pending_l1' ||
                          item.status === 'pending_l2' ||
                          item.status === 'pending_l3';
                        const canEditTicket = item.status !== 'approved' && !item.journalPosted;
                        const isEditingThis = editingAprId === item.id;
                        const checked = selectedAprIds.includes(item.id);
                        const stepList =
                          item.steps && item.steps.length > 0
                            ? item.steps
                            : [
                                {
                                  level: 1,
                                  stepName: 'Duyệt Cấp 1',
                                  approverRole: item.approverLevel1,
                                  slaHours: 12,
                                  status:
                                    item.status === 'pending_l1'
                                      ? ('pending' as const)
                                      : item.status === 'needs_revision'
                                        ? ('revision_requested' as const)
                                        : item.status === 'rejected'
                                          ? ('rejected' as const)
                                          : ('approved' as const),
                                },
                                ...(item.approverLevel2
                                  ? [
                                      {
                                        level: 2,
                                        stepName: 'Duyệt Cấp 2',
                                        approverRole: item.approverLevel2,
                                        slaHours: 24,
                                        status:
                                          item.status === 'pending_l2'
                                            ? ('pending' as const)
                                            : item.status === 'approved' || item.status === 'pending_l3'
                                              ? ('approved' as const)
                                              : ('waiting' as const),
                                      },
                                    ]
                                  : []),
                                ...(item.approverLevel3
                                  ? [
                                      {
                                        level: 3,
                                        stepName: 'Duyệt Cấp 3',
                                        approverRole: item.approverLevel3,
                                        slaHours: 24,
                                        status:
                                          item.status === 'pending_l3'
                                            ? ('pending' as const)
                                            : item.status === 'approved'
                                              ? ('approved' as const)
                                              : ('waiting' as const),
                                      },
                                    ]
                                  : []),
                              ];

                        const approveBtnLabel =
                          item.status === 'pending_l1' && stepList.length >= 2
                            ? 'Duyệt Cấp 1'
                            : item.status === 'pending_l2' && stepList.length >= 3
                              ? 'Duyệt Cấp 2'
                              : 'Phê duyệt Hoàn tất';

                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border bg-white p-4 transition-colors dark:bg-slate-900 ${
                              checked
                                ? 'border-blue-600 dark:border-blue-400'
                                : item.status === 'needs_revision'
                                  ? 'border-orange-300 dark:border-orange-800'
                                  : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectApr(item.id)}
                                  aria-label={`Chọn phiếu ${item.code}`}
                                  className="mt-1 h-4 w-4 rounded border-slate-300 cursor-pointer accent-blue-600"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                    <button
                                      type="button"
                                      onClick={() => onOpenDetail?.({ type: 'approval', id: item.id })}
                                      className="inline-flex items-center gap-1 font-mono-num font-semibold text-slate-800 hover:underline cursor-pointer dark:text-slate-200"
                                    >
                                      {item.code}
                                      <ExternalLink className="h-3 w-3 opacity-60" />
                                    </button>
                                    <span>· {APPROVAL_CATEGORY_LABELS[item.category]}</span>
                                    {item.workflowName && (
                                      <span className="font-medium text-indigo-700 dark:text-indigo-400">
                                        · {item.workflowName}
                                      </span>
                                    )}
                                    {(item.revisionCount || 0) > 0 && (
                                      <span className="font-mono-num font-semibold text-blue-700 dark:text-blue-400">
                                        · Điều chỉnh lần {item.revisionCount}
                                      </span>
                                    )}
                                    <span>
                                      · {item.requesterName} ({item.department})
                                    </span>
                                    <span className="font-mono-num">· Hạn: {item.neededByDate}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onOpenDetail?.({ type: 'approval', id: item.id })}
                                    className="mt-1 text-left text-sm font-semibold text-slate-900 hover:underline cursor-pointer dark:text-slate-100"
                                  >
                                    {item.title}
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-start gap-2">
                                <div className="text-right">
                                  <div className="font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                                    {formatVnd(item.amountVnd)}
                                  </div>
                                  <div className="mt-0.5 text-[11px] font-semibold">
                                    {item.status === 'pending_l1' && (
                                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                        <Clock className="h-3 w-3" />
                                        Chờ duyệt Cấp 1 ({item.approverLevel1})
                                      </span>
                                    )}
                                    {item.status === 'pending_l2' && (
                                      <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                                        <Clock className="h-3 w-3" />
                                        Chờ duyệt Cấp 2 ({item.approverLevel2})
                                      </span>
                                    )}
                                    {item.status === 'pending_l3' && (
                                      <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                                        <Clock className="h-3 w-3" />
                                        Chờ duyệt Cấp 3 ({item.approverLevel3})
                                      </span>
                                    )}
                                    {item.status === 'needs_revision' && (
                                      <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                                        <RefreshCcw className="h-3 w-3" />
                                        Yêu cầu điều chỉnh & gửi lại
                                      </span>
                                    )}
                                    {item.status === 'approved' && (
                                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 className="h-3 w-3" />
                                        Đã phê duyệt hoàn tất
                                      </span>
                                    )}
                                    {item.status === 'rejected' && (
                                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                                        <XCircle className="h-3 w-3" />
                                        Đã từ chối
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {canEditTicket && (
                                  <button
                                    type="button"
                                    title="Điều chỉnh nội dung phiếu & gửi duyệt lại"
                                    onClick={() =>
                                      isEditingThis ? setEditingAprId(null) : startEditApproval(item)
                                    }
                                    className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold cursor-pointer ${
                                      isEditingThis
                                        ? 'border-blue-600 bg-blue-600 text-white'
                                        : 'border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                    }`}
                                  >
                                    <Pencil className="h-3 w-3" />
                                    <span className="hidden sm:inline">Điều chỉnh</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title={`In / Xuất PDF phiếu ${item.code}`}
                                  onClick={() => printApprovalDocument(item)}
                                  className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {item.description && !isEditingThis && (
                              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                {item.description}
                              </p>
                            )}

                            {/* Visual Step-by-Step Approval Progress Strip */}
                            <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                              <div className="overflow-x-auto pb-0.5">
                                <div className="flex min-w-[460px] items-center gap-1.5 text-[11px]">
                                  {stepList.map((st, idx) => {
                                    const boxCls =
                                      st.status === 'approved'
                                        ? 'border-emerald-300 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : st.status === 'pending'
                                          ? 'border-blue-400 bg-blue-50/90 text-blue-900 dark:border-blue-700 dark:bg-blue-950/50 dark:text-blue-200'
                                          : st.status === 'revision_requested'
                                            ? 'border-orange-400 bg-orange-50/90 text-orange-900 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                                            : st.status === 'rejected'
                                              ? 'border-rose-300 bg-rose-50/80 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                                              : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400';
                                    return (
                                      <React.Fragment key={st.level}>
                                        <div className={`rounded-md border px-2.5 py-1.5 ${boxCls}`}>
                                          <div className="font-semibold">
                                            B{st.level}: {st.stepName}
                                          </div>
                                          <div className="flex items-center gap-1.5 text-[10px] opacity-80">
                                            <span>{st.approverRole}</span>
                                            <span className="font-mono-num">· {st.slaHours}h</span>
                                          </div>
                                        </div>
                                        {idx < stepList.length - 1 && (
                                          <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                        )}
                                      </React.Fragment>
                                    );
                                  })}
                                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <div
                                    className={`rounded-md border px-2.5 py-1.5 font-semibold ${
                                      item.journalPosted
                                        ? 'border-emerald-300 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                                    }`}
                                  >
                                    {item.journalPosted ? `Sổ cái (${item.journalCode})` : 'Hạch toán Sổ cái'}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Inline Edit & Resubmit Form */}
                            {isEditingThis && canEditTicket && (
                              <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2.5 text-xs dark:border-blue-900 dark:bg-blue-950/30">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-blue-900 dark:text-blue-200">
                                    Điều chỉnh phiếu {item.code} & Gửi duyệt lại từ Bước 1
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingAprId(null)}
                                    className="text-[11px] text-slate-500 underline cursor-pointer"
                                  >
                                    Đóng
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={editAprTitle}
                                    onChange={(e) => setEditAprTitle(e.target.value)}
                                    placeholder="Tiêu đề đề xuất"
                                    className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                  />
                                  <select
                                    value={editAprCategory}
                                    onChange={(e) =>
                                      setEditAprCategory(
                                        e.target.value as ErpApprovalRecord['category']
                                      )
                                    }
                                    className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                  >
                                    {(
                                      Object.keys(
                                        APPROVAL_CATEGORY_LABELS
                                      ) as ErpApprovalRecord['category'][]
                                    ).map((cat) => (
                                      <option key={cat} value={cat}>
                                        {APPROVAL_CATEGORY_LABELS[cat]}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    min={0}
                                    step={100000}
                                    value={editAprAmount}
                                    onChange={(e) => setEditAprAmount(e.target.value)}
                                    placeholder="Giá trị đề xuất (VNĐ)"
                                    className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                                  />
                                  <input
                                    type="text"
                                    value={editAprDept}
                                    onChange={(e) => setEditAprDept(e.target.value)}
                                    placeholder="Phòng ban"
                                    className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                  />
                                  <input
                                    type="date"
                                    value={editAprNeededDate}
                                    onChange={(e) => setEditAprNeededDate(e.target.value)}
                                    className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                  />
                                  <select
                                    value={editAprWorkflowId}
                                    onChange={(e) => setEditAprWorkflowId(e.target.value)}
                                    className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                  >
                                    <option value="">Tự định tuyến lại theo quy trình chuẩn</option>
                                    {activeWorkflows.map((wf) => (
                                      <option key={wf.id} value={wf.id}>
                                        {wf.code} — {wf.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <textarea
                                  rows={2}
                                  value={editAprDesc}
                                  onChange={(e) => setEditAprDesc(e.target.value)}
                                  placeholder="Diễn giải chi tiết sau điều chỉnh..."
                                  className="w-full rounded-md border border-slate-200 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                                <input
                                  type="text"
                                  value={editAprReason}
                                  onChange={(e) => setEditAprReason(e.target.value)}
                                  placeholder="Lý do điều chỉnh (VD: Đã cập nhật báo giá NCC mới, giảm 15% chi phí...)"
                                  className="h-8.5 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingAprId(null)}
                                    className="h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                                  >
                                    Hủy
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={async () => {
                                      const ok = await runMutation(
                                        `/api/erp/approvals/${item.id}`,
                                        'PATCH',
                                        {
                                          title: editAprTitle,
                                          category: editAprCategory,
                                          department: editAprDept,
                                          amountVnd: Number(editAprAmount) || 0,
                                          neededByDate: editAprNeededDate,
                                          workflowId: editAprWorkflowId || undefined,
                                          description: editAprDesc,
                                          editReason: editAprReason,
                                          resubmit: true,
                                        },
                                        `Đã lưu điều chỉnh phiếu ${item.code} và gửi duyệt lại từ Bước 1.`
                                      );
                                      if (ok) setEditingAprId(null);
                                    }}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Save className="h-3.5 w-3.5" />
                                    Lưu điều chỉnh & Gửi duyệt lại
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Decision Audit Trail */}
                            {item.decisionNotes.length > 0 && (
                              <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                                {item.decisionNotes.map((dn, idx) => {
                                  const labelMap: Record<string, { text: string; cls: string }> = {
                                    approved: {
                                      text: 'Đã duyệt',
                                      cls: 'font-semibold text-emerald-700 dark:text-emerald-400',
                                    },
                                    revision_requested: {
                                      text: 'Yêu cầu điều chỉnh',
                                      cls: 'font-semibold text-orange-600 dark:text-orange-400',
                                    },
                                    edited: {
                                      text: 'Đã điều chỉnh & gửi lại',
                                      cls: 'font-semibold text-blue-700 dark:text-blue-400',
                                    },
                                    rejected: {
                                      text: 'Từ chối',
                                      cls: 'font-semibold text-rose-600 dark:text-rose-400',
                                    },
                                  };
                                  const meta = labelMap[dn.decision] || labelMap.rejected;
                                  return (
                                    <div
                                      key={idx}
                                      className="flex flex-wrap items-baseline justify-between gap-2 text-[11px]"
                                    >
                                      <div>
                                        <span className={meta.cls}>
                                          {meta.text} — {dn.actor}:
                                        </span>{' '}
                                        <span className="text-slate-600 dark:text-slate-400">
                                          {dn.note}
                                        </span>
                                      </div>
                                      <span className="font-mono-num text-slate-400">
                                        {new Date(dn.at).toLocaleString('vi-VN')}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Manager Approve / Request Revision / Reject Bar */}
                            {isPending && isManager && (
                              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                                <input
                                  type="text"
                                  value={decisionNotesDraft[item.id] || ''}
                                  onChange={(e) =>
                                    setDecisionNotesDraft((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Ghi chú duyệt / nội dung cần điều chỉnh / lý do từ chối..."
                                  className="h-8.5 flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    const ok = await runMutation(
                                      `/api/erp/approvals/${item.id}/decide`,
                                      'PATCH',
                                      {
                                        decision: 'approved',
                                        note: decisionNotesDraft[item.id] || '',
                                      },
                                      `Đã ghi nhận phê duyệt phiếu ${item.code}.`
                                    );
                                    if (ok) {
                                      setDecisionNotesDraft((prev) => ({ ...prev, [item.id]: '' }));
                                    }
                                  }}
                                  className="inline-flex h-8.5 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {approveBtnLabel}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    const ok = await runMutation(
                                      `/api/erp/approvals/${item.id}/decide`,
                                      'PATCH',
                                      {
                                        decision: 'revision_requested',
                                        note:
                                          decisionNotesDraft[item.id] ||
                                          'Đề nghị rà soát lại hạn mức và bổ sung chứng từ giải trình.',
                                      },
                                      `Đã trả phiếu ${item.code} về trạng thái Cần điều chỉnh.`
                                    );
                                    if (ok) {
                                      setDecisionNotesDraft((prev) => ({ ...prev, [item.id]: '' }));
                                    }
                                  }}
                                  className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                                >
                                  <RefreshCcw className="h-3.5 w-3.5" />
                                  Yêu cầu điều chỉnh
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    const ok = await runMutation(
                                      `/api/erp/approvals/${item.id}/decide`,
                                      'PATCH',
                                      {
                                        decision: 'rejected',
                                        note: decisionNotesDraft[item.id] || '',
                                      },
                                      `Đã từ chối phiếu ${item.code}.`
                                    );
                                    if (ok) {
                                      setDecisionNotesDraft((prev) => ({ ...prev, [item.id]: '' }));
                                    }
                                  }}
                                  className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer dark:border-rose-800 dark:bg-slate-950 dark:text-rose-400"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Từ chối
                                </button>
                              </div>
                            )}

                            {/* Cross-module link: Auto-post Approved Request to Accounting GL */}
                            {item.status === 'approved' && item.amountVnd > 0 && (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                                {item.journalPosted ? (
                                  <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Đã tự động hạch toán Sổ cái Kế toán ({item.journalCode})
                                  </span>
                                ) : (
                                  <>
                                    <span className="text-[11px] text-slate-500">
                                      Liên kết Kế toán: Ghi nhận tự động bút toán kép Nợ/Có theo TT200
                                    </span>
                                    {isManager && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          runMutation(
                                            `/api/erp/approvals/${item.id}/post-journal`,
                                            'POST',
                                            {},
                                            `Đã tự động ghi bút toán kép từ phiếu ${item.code} sang Kế toán Sổ cái.`
                                          )
                                        }
                                        className="inline-flex h-7.5 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                                      >
                                        Hạch toán vào Sổ cái (Nợ/Có)
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // D13: Electronic Signature (E-Sign with Canvas Pad & SHA-256 Hash)
  // =========================================================================
  const docs = state.esignDocs || [];
  const pendingDocs = docs.filter((d) => d.status === 'pending').length;
  const signedDocs = docs.filter((d) => d.status === 'signed').length;
  const activeSignDoc = docs.find((d) => d.id === activeSignDocId) || null;

  return (
    <div className="space-y-5">
      {renderNotice()}

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500">Tổng hồ sơ ký điện tử</div>
          <div className="mt-1 font-mono-num text-xl font-bold tabular-nums">{docs.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500">Đang chờ ký</div>
          <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {pendingDocs}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500">Đã ký & xác thực SHA-256</div>
          <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {signedDocs}
          </div>
        </div>
      </div>

      {/* Active Signing Workspace */}
      {activeSignDoc && (
        <div className="rounded-xl border border-slate-300 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <div className="font-mono-num text-[11px] text-slate-500">
                {activeSignDoc.code} · {ESIGN_TYPE_LABELS[activeSignDoc.docType]} · Đối tác:{' '}
                {activeSignDoc.counterpartyName}
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {activeSignDoc.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSignDocId(null);
                setSignatureDataUrl('');
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Đóng khung ký
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nội dung văn bản xác nhận
              </div>
              <div className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                {activeSignDoc.content}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Họ tên người ký
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Chức danh / Đại diện
                  </label>
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <SignaturePadCanvas onChangeDataUrl={setSignatureDataUrl} />

              <button
                type="button"
                disabled={busy || !signerName.trim()}
                onClick={async () => {
                  const ok = await runMutation(
                    `/api/erp/esign/${activeSignDoc.id}/sign`,
                    'POST',
                    {
                      signedByName: signerName,
                      signedByTitle: signerTitle,
                      signatureDataUrl,
                    },
                    `Đã ký điện tử văn bản ${activeSignDoc.code} và tạo mã xác thực SHA-256.`
                  );
                  if (ok) {
                    setActiveSignDocId(null);
                    setSignatureDataUrl('');
                  }
                }}
                className="inline-flex h-9.5 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
              >
                <ShieldCheck className="h-4 w-4" />
                Xác nhận Ký điện tử & Cấp mã SHA-256
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Create New E-Sign Document */}
        <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <FileSignature className="h-4 w-4 text-slate-500" />
            Tạo Văn bản cần Ký điện tử
          </div>
          {/* 1-Click Legal Clause Templates */}
          <div className="mt-2.5">
            <div className="mb-1.5 text-[11px] font-medium text-slate-500">
              Chọn nhanh mẫu điều khoản văn bản:
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                {
                  label: 'HĐ Đại lý',
                  type: 'contract' as const,
                  title: 'Hợp đồng Phân phối Sản phẩm năm 2026',
                  content:
                    'Điều 1: Bên A đồng ý cung cấp hàng hóa đúng tiêu chuẩn chất lượng, quy cách bao bì đã công bố.\nĐiều 2: Bên B được hưởng mức chiết khấu đại lý và thanh toán chuyển khoản trong vòng 15 ngày kể từ ngày nhận hóa đơn.\nĐiều 3: Hai bên cam kết bảo mật giá nhập và tuân thủ chính sách bán lẻ thống nhất.',
                },
                {
                  label: 'BB Bàn giao',
                  type: 'handover' as const,
                  title: 'Biên bản Bàn giao Thiết bị & Công cụ làm việc',
                  content:
                    'Hôm nay hai bên tiến hành bàn giao tài sản/thiết bị trong tình trạng hoạt động ổn định, đầy đủ phụ kiện đi kèm.\nBên nhận cam kết sử dụng đúng mục đích công việc, bảo quản tài sản và hoàn trả đầy đủ khi kết thúc nhiệm vụ.',
                },
                {
                  label: 'Cam kết NDA',
                  type: 'nda' as const,
                  title: 'Thỏa thuận Bảo mật Thông tin Kinh doanh (NDA)',
                  content:
                    'Các bên cam kết không tiết lộ, sao chép hoặc chuyển giao cho bên thứ ba danh sách khách hàng, bảng giá nội bộ, công thức sản phẩm và dữ liệu vận hành trong suốt quá trình hợp tác và tối thiểu 24 tháng sau khi chấm dứt hợp đồng.',
                },
              ].map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setDocType(tpl.type);
                    setDocTitle(tpl.title);
                    setDocContent(tpl.content);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as ErpESignDocument['docType'])}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {(Object.keys(ESIGN_TYPE_LABELS) as ErpESignDocument['docType'][]).map((t) => (
                <option key={t} value={t}>
                  {ESIGN_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Tên hợp đồng / biên bản / đề xuất"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={docCounterparty}
              onChange={(e) => setDocCounterparty(e.target.value)}
              placeholder="Tên đối tác / Khách hàng / Nhân sự"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="email"
              value={docEmail}
              onChange={(e) => setDocEmail(e.target.value)}
              placeholder="Email nhận bản sao (tùy chọn)"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={5}
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              placeholder="Nhập điều khoản chính của văn bản..."
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await runMutation(
                  '/api/erp/esign',
                  'POST',
                  {
                    docType,
                    title: docTitle,
                    counterpartyName: docCounterparty,
                    counterpartyEmail: docEmail,
                    content: docContent,
                  },
                  'Đã tạo hồ sơ ký điện tử mới.'
                );
                if (ok) {
                  setDocTitle('');
                  setDocCounterparty('');
                  setDocEmail('');
                  setDocContent('');
                }
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              Phát hành Văn bản Ký số
            </button>
          </div>
        </div>

        {/* Document List */}
        <div className="lg:col-span-8 space-y-3">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => onOpenDetail?.({ type: 'esign', id: doc.id })}
                      className="inline-flex items-center gap-1 font-mono-num font-semibold text-slate-800 hover:underline cursor-pointer dark:text-slate-200"
                    >
                      {doc.code}
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </button>
                    <span>
                      · {ESIGN_TYPE_LABELS[doc.docType]} · Đối tác: {doc.counterpartyName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDetail?.({ type: 'esign', id: doc.id })}
                    className="mt-1 text-left text-sm font-semibold text-slate-900 hover:underline cursor-pointer dark:text-slate-100"
                  >
                    {doc.title}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    title={`In / Xuất PDF văn bản ${doc.code}`}
                    onClick={() => printESignDocument(doc)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    In PDF
                  </button>
                  {doc.status === 'signed' ? (
                    <span className="inline-flex items-center gap-1 px-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="h-4 w-4" />
                      Đã ký xác thực
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runMutation(
                            `/api/erp/esign/${doc.id}/send-approval`,
                            'POST',
                            {},
                            `Đã chuyển văn bản ${doc.code} sang luồng Phê duyệt trước khi ký.`
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Trình Phê duyệt
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSignDocId(doc.id);
                          setSignerName(currentUserName);
                          setSignatureDataUrl('');
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        <PenTool className="h-3.5 w-3.5" />
                        Mở & Ký điện tử
                      </button>
                    </>
                  )}
                </div>
              </div>

              <p className="mt-2 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {doc.content}
              </p>

              {doc.status === 'signed' && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <div className="space-y-0.5 text-xs">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      Người ký: {doc.signedByName}{' '}
                      {doc.signedByTitle ? `(${doc.signedByTitle})` : ''}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-600 dark:text-slate-400">
                      Thời gian ký:{' '}
                      {doc.signedAt ? new Date(doc.signedAt).toLocaleString('vi-VN') : '—'}
                    </div>
                    {doc.verificationHash && (
                      <div className="font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        SHA-256: {doc.verificationHash}
                      </div>
                    )}
                  </div>

                  {doc.signatureDataUrl && (
                    <img
                      src={doc.signatureDataUrl}
                      alt={`Chữ ký của ${doc.signedByName}`}
                      className="h-14 max-w-[180px] rounded border border-slate-200 bg-white object-contain p-1"
                    />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ErpGovernanceModulesPanel;
