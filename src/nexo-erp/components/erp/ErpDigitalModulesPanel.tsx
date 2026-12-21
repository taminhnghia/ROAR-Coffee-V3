import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  Blocks,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Leaf,
  Plus,
  Save,
  Table as TableIcon,
  Trash2,
} from 'lucide-react';
import type {
  ErpEsgMetric,
  ErpStudioField,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWorkspaceDocItem,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ErpDigitalModulesPanelProps {
  activeSubModule: Extract<ErpSubModuleId, 'docs_sheets_esg' | 'studio'>;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
}

const FOLDER_LABELS: Record<ErpWorkspaceDocItem['folder'], string> = {
  contracts: 'Hợp đồng & Pháp lý',
  finance: 'Tài chính & Kế toán',
  hr: 'Nhân sự & Chính sách',
  operations: 'Vận hành & POSM',
};

const PILLAR_LABELS: Record<ErpEsgMetric['pillar'], { label: string; colorClass: string }> = {
  E: { label: 'E — Môi trường (Environment)', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  S: { label: 'S — Xã hội & Nhân sự (Social)', colorClass: 'text-sky-700 dark:text-sky-400' },
  G: { label: 'G — Quản trị Minh bạch (Governance)', colorClass: 'text-indigo-700 dark:text-indigo-400' },
};

function sanitizeSafeUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return null;
  }
  return null;
}

export const ErpDigitalModulesPanel: React.FC<ErpDigitalModulesPanelProps> = ({
  activeSubModule,
  state,
  onStateChange,
  isManager,
}) => {
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // --- D16: Docs / Sheets / ESG ---
  const [dseTab, setDseTab] = useState<'docs' | 'sheets' | 'esg'>('docs');
  const [folderFilter, setFolderFilter] = useState<'all' | ErpWorkspaceDocItem['folder']>('all');
  const [docFolder, setDocFolder] = useState<ErpWorkspaceDocItem['folder']>('operations');
  const [docTitle, setDocTitle] = useState('');
  const [docFileType, setDocFileType] = useState<ErpWorkspaceDocItem['fileType']>('doc');
  const [docSummary, setDocSummary] = useState('');
  const [docUrl, setDocUrl] = useState('');

  // Interactive Spreadsheet draft
  const spreadsheets = state.spreadsheets || [];
  const [selectedSheetId, setSelectedSheetId] = useState<string>(spreadsheets[0]?.id || '');
  const [newSheetTitle, setNewSheetTitle] = useState<string>('');
  const [newSheetTemplate, setNewSheetTemplate] = useState<'budget' | 'pricing' | 'kpi'>('budget');
  const activeSheet =
    spreadsheets.find((s) => s.id === selectedSheetId) || spreadsheets[0] || null;
  const [sheetTitleDraft, setSheetTitleDraft] = useState(activeSheet?.title || '');
  const [sheetRowsDraft, setSheetRowsDraft] = useState<Array<Array<string | number>>>(
    activeSheet?.rows || []
  );

  useEffect(() => {
    if (activeSheet) {
      setSheetTitleDraft(activeSheet.title);
      setSheetRowsDraft(activeSheet.rows.map((r) => [...r]));
    }
  }, [activeSheet]);

  // ESG draft
  const [esgPillar, setEsgPillar] = useState<ErpEsgMetric['pillar']>('E');
  const [esgName, setEsgName] = useState('');
  const [esgUnit, setEsgUnit] = useState('%');
  const [esgTarget, setEsgTarget] = useState<string>('100');
  const [esgActual, setEsgActual] = useState<string>('80');
  const [esgNote, setEsgNote] = useState('');

  // --- D17: NEXO Studio ---
  const studioApps = state.studioApps || [];
  const [selectedAppId, setSelectedAppId] = useState<string>(studioApps[0]?.id || '');
  const [showBuilder, setShowBuilder] = useState<boolean>(false);
  const [newAppName, setNewAppName] = useState('');
  const [newAppDesc, setNewAppDesc] = useState('');
  const [draftFields, setDraftFields] = useState<
    Array<{ label: string; type: ErpStudioField['type']; optionsText: string; required: boolean }>
  >([
    { label: 'Tiêu đề bản ghi', type: 'text', optionsText: '', required: true },
    { label: 'Ngày thực hiện', type: 'date', optionsText: '', required: false },
  ]);
  const [recordDraftValues, setRecordDraftValues] = useState<
    Record<string, string | number | boolean>
  >({});

  const runMutation = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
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

  const sheetColumnTotals = useMemo(() => {
    if (!activeSheet) return [];
    return activeSheet.columns.map((_, colIdx) => {
      let hasNumber = false;
      let sum = 0;
      for (const row of sheetRowsDraft) {
        const raw = row[colIdx];
        const num = typeof raw === 'number' ? raw : raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : NaN;
        if (Number.isFinite(num)) {
          hasNumber = true;
          sum += num;
        }
      }
      return hasNumber ? sum : null;
    });
  }, [activeSheet, sheetRowsDraft]);

  // =========================================================================
  // D16: Workspace Documents, Interactive Spreadsheet & ESG
  // =========================================================================
  if (activeSubModule === 'docs_sheets_esg') {
    const docs = state.workspaceDocs || [];
    const filteredDocs =
      folderFilter === 'all' ? docs : docs.filter((d) => d.folder === folderFilter);
    const esgMetrics = state.esgMetrics || [];

    const handleExportSheetXlsx = () => {
      if (!activeSheet) return;
      const aoa: Array<Array<string | number>> = [
        activeSheet.columns,
        ...sheetRowsDraft,
        activeSheet.columns.map((_, i) =>
          i === 0 ? 'TỔNG CỘNG' : sheetColumnTotals[i] !== null ? sheetColumnTotals[i]! : ''
        ),
      ];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'BangTinh');
      XLSX.writeFile(wb, `ROAR_Coffee_BangTinh_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    return (
      <div className="space-y-5">
        {renderNotice()}

        <CompactTabBar
          variant="underline"
          activeId={dseTab}
          onChange={setDseTab}
          items={[
            {
              id: 'docs',
              label: 'Kho Tài liệu Không gian số',
              shortLabel: 'Kho Tài liệu',
              count: docs.length,
              icon: FolderOpen,
            },
            {
              id: 'sheets',
              label: 'Bảng tính Tương tác',
              shortLabel: 'Bảng tính',
              icon: FileSpreadsheet,
            },
            {
              id: 'esg',
              label: 'Báo cáo Phát triển Bền vững ESG',
              shortLabel: 'Báo cáo ESG',
              count: esgMetrics.length,
              icon: Leaf,
            },
          ]}
        />

        {/* Tab 1: Workspace Docs */}
        {dseTab === 'docs' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Lưu Tài liệu / Hồ sơ vào Thư mục</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={docFolder}
                    onChange={(e) =>
                      setDocFolder(e.target.value as ErpWorkspaceDocItem['folder'])
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(Object.keys(FOLDER_LABELS) as ErpWorkspaceDocItem['folder'][]).map((f) => (
                      <option key={f} value={f}>
                        {FOLDER_LABELS[f]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={docFileType}
                    onChange={(e) =>
                      setDocFileType(e.target.value as ErpWorkspaceDocItem['fileType'])
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="doc">Văn bản / Mẫu</option>
                    <option value="pdf">Hồ sơ PDF</option>
                    <option value="spec">Spec Sheet / POSM</option>
                    <option value="sheet">Bảng tính</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Tên tài liệu"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  placeholder="Đường dẫn mở tài liệu (VD: /?doc=... hoặc https://...)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={3}
                  value={docSummary}
                  onChange={(e) => setDocSummary(e.target.value)}
                  placeholder="Tóm tắt nội dung tài liệu..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/docs',
                      'POST',
                      {
                        folder: docFolder,
                        fileType: docFileType,
                        title: docTitle,
                        summary: docSummary,
                        externalUrl: docUrl,
                      },
                      'Đã lưu tài liệu vào Không gian làm việc.'
                    );
                    if (ok) {
                      setDocTitle('');
                      setDocSummary('');
                      setDocUrl('');
                    }
                  }}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Lưu vào Kho Tài liệu
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <CompactTabBar
                variant="segmented"
                activeId={folderFilter}
                onChange={setFolderFilter}
                items={[
                  { id: 'all' as const, label: 'Tất cả', count: docs.length },
                  ...(Object.keys(FOLDER_LABELS) as ErpWorkspaceDocItem['folder'][]).map((f) => ({
                    id: f,
                    label: FOLDER_LABELS[f],
                  })),
                ]}
              />

              <div className="space-y-2.5">
                {filteredDocs.map((doc) => {
                  const safeHref = sanitizeSafeUrl(doc.externalUrl);
                  return (
                    <div
                      key={doc.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-slate-500">
                          {FOLDER_LABELS[doc.folder]} · Định dạng: {doc.fileType.toUpperCase()} · Phụ
                          trách: {doc.ownerName}
                        </div>
                        <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {doc.title}
                        </h4>
                        {doc.summary && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                            {doc.summary}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runMutation(
                              `/api/erp/docs/${doc.id}/send-esign`,
                              'POST',
                              {},
                              `Đã chuyển tài liệu "${doc.title}" sang phân hệ Ký tên điện tử.`
                            )
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          Chuyển Ký số
                        </button>
                        {safeHref && (
                          <a
                            href={safeHref}
                            target={safeHref.startsWith('/') ? '_self' : '_blank'}
                            rel="noopener noreferrer"
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Mở tài liệu
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Interactive Spreadsheet */}
        {dseTab === 'sheets' && (
          <div className="space-y-4">
            {/* Multi-sheet switcher + New sheet bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-1.5">
                {spreadsheets.map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => setSelectedSheetId(sh.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      activeSheet?.id === sh.id
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    {sh.title}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  placeholder="Tên bảng tính mới..."
                  className="h-8 w-44 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={newSheetTemplate}
                  onChange={(e) =>
                    setNewSheetTemplate(e.target.value as 'budget' | 'pricing' | 'kpi')
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="budget">Mẫu Dự toán Ngân sách</option>
                  <option value="pricing">Mẫu Bảng giá Đại lý</option>
                  <option value="kpi">Mẫu Chỉ tiêu KPI</option>
                </select>
                <button
                  type="button"
                  disabled={busy || !newSheetTitle.trim()}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/spreadsheets',
                      'POST',
                      { title: newSheetTitle, template: newSheetTemplate },
                      'Đã tạo bảng tính mới.'
                    );
                    if (ok) {
                      setNewSheetTitle('');
                    }
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tạo bảng mới
                </button>
              </div>
            </div>

            {activeSheet && (
              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex-1 min-w-[220px]">
                <input
                  type="text"
                  value={sheetTitleDraft}
                  onChange={(e) => setSheetTitleDraft(e.target.value)}
                  className="w-full rounded-md border border-transparent bg-transparent text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-slate-400 focus:bg-white focus:px-2 focus:py-1 focus:outline-none dark:text-slate-100 dark:focus:bg-slate-950"
                />
                <div className="text-[11px] text-slate-500">
                  Chỉnh sửa trực tiếp từng ô, tự động tính tổng các cột số liệu · Cập nhật:{' '}
                  {new Date(activeSheet.updatedAt).toLocaleString('vi-VN')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSheetRowsDraft((prev) => [
                      ...prev,
                      activeSheet.columns.map((_, i) => (i === 0 ? 'Hạng mục mới' : i === 1 || i === 2 ? 0 : '')),
                    ])
                  }
                  className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm dòng
                </button>
                <button
                  type="button"
                  onClick={handleExportSheetXlsx}
                  className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Xuất Excel (.xlsx)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runMutation(
                      `/api/erp/spreadsheets/${activeSheet.id}/save`,
                      'POST',
                      { title: sheetTitleDraft, rows: sheetRowsDraft },
                      'Đã lưu thay đổi bảng tính trực tuyến.'
                    )
                  }
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu Bảng tính
                </button>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="w-10 border border-slate-200 px-2 py-2 text-center dark:border-slate-800">
                      #
                    </th>
                    {activeSheet.columns.map((col, i) => (
                      <th
                        key={i}
                        className="border border-slate-200 px-2.5 py-2 text-left dark:border-slate-800"
                      >
                        {col}
                      </th>
                    ))}
                    <th className="w-10 border border-slate-200 px-2 py-2 dark:border-slate-800" />
                  </tr>
                </thead>
                <tbody>
                  {sheetRowsDraft.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono-num text-[11px] text-slate-400 dark:border-slate-800">
                        {rIdx + 1}
                      </td>
                      {activeSheet.columns.map((_, cIdx) => {
                        const cellVal = row[cIdx] ?? '';
                        const isNumeric = typeof cellVal === 'number';
                        return (
                          <td
                            key={cIdx}
                            className="border border-slate-200 p-0 dark:border-slate-800"
                          >
                            <input
                              type="text"
                              value={String(cellVal)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSheetRowsDraft((prev) =>
                                  prev.map((r, idx) =>
                                    idx === rIdx
                                      ? r.map((c, ci) => (ci === cIdx ? val : c))
                                      : r
                                  )
                                );
                              }}
                              className={`h-8.5 w-full bg-transparent px-2.5 text-xs focus:bg-sky-50/60 focus:outline-none dark:focus:bg-sky-950/30 ${
                                isNumeric ? 'font-mono-num text-right tabular-nums' : ''
                              }`}
                            />
                          </td>
                        );
                      })}
                      <td className="border border-slate-200 px-1.5 text-center dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() =>
                            setSheetRowsDraft((prev) => prev.filter((_, idx) => idx !== rIdx))
                          }
                          className="text-slate-400 hover:text-rose-600"
                          title="Xóa dòng"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {/* Auto-Sum Totals Row */}
                  <tr className="bg-slate-50 font-semibold dark:bg-slate-950">
                    <td className="border border-slate-200 px-2 py-2 text-center text-[11px] text-slate-500 dark:border-slate-800">
                      Σ
                    </td>
                    {activeSheet.columns.map((_, cIdx) => (
                      <td
                        key={cIdx}
                        className={`border border-slate-200 px-2.5 py-2 dark:border-slate-800 ${
                          sheetColumnTotals[cIdx] !== null
                            ? 'font-mono-num text-right tabular-nums text-slate-900 dark:text-slate-100'
                            : 'text-slate-500'
                        }`}
                      >
                        {cIdx === 0
                          ? 'Tổng cộng tự động'
                          : sheetColumnTotals[cIdx] !== null
                            ? Math.round(sheetColumnTotals[cIdx]!).toLocaleString('vi-VN')
                            : '—'}
                      </td>
                    ))}
                    <td className="border border-slate-200 dark:border-slate-800" />
                  </tr>
                </tbody>
              </table>
            </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: ESG Metrics */}
        {dseTab === 'esg' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Ghi nhận Chỉ số Bền vững ESG</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <select
                  value={esgPillar}
                  onChange={(e) => setEsgPillar(e.target.value as ErpEsgMetric['pillar'])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="E">E — Môi trường (Environment)</option>
                  <option value="S">S — Xã hội & Nhân sự (Social)</option>
                  <option value="G">G — Quản trị Minh bạch (Governance)</option>
                </select>
                <input
                  type="text"
                  value={esgName}
                  onChange={(e) => setEsgName(e.target.value)}
                  placeholder="Tên chỉ tiêu (VD: Tỷ lệ tái chế bao bì)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    value={esgTarget}
                    onChange={(e) => setEsgTarget(e.target.value)}
                    placeholder="Mục tiêu"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    value={esgActual}
                    onChange={(e) => setEsgActual(e.target.value)}
                    placeholder="Thực đạt"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={esgUnit}
                    onChange={(e) => setEsgUnit(e.target.value)}
                    placeholder="Đơn vị"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <textarea
                  rows={2}
                  value={esgNote}
                  onChange={(e) => setEsgNote(e.target.value)}
                  placeholder="Ghi chú biện pháp triển khai..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/esg',
                      'POST',
                      {
                        pillar: esgPillar,
                        metricName: esgName,
                        unit: esgUnit,
                        targetValue: Number(esgTarget) || 0,
                        actualValue: Number(esgActual) || 0,
                        note: esgNote,
                      },
                      'Đã thêm chỉ số phát triển bền vững ESG.'
                    );
                    if (ok) {
                      setEsgName('');
                      setEsgNote('');
                    }
                  }}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm Chỉ số ESG
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {esgMetrics.map((m) => {
                const ratio =
                  m.targetValue > 0 ? Math.min(100, Math.round((m.actualValue / m.targetValue) * 100)) : 0;
                const pillarMeta = PILLAR_LABELS[m.pillar];
                return (
                  <div
                    key={m.id}
                    className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <div className={`text-[11px] font-semibold ${pillarMeta.colorClass}`}>
                          {pillarMeta.label} · Kỳ {m.period}
                        </div>
                        <h4 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {m.metricName}
                        </h4>
                      </div>
                      <div className="font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {m.actualValue} / {m.targetValue} {m.unit} ({ratio}%)
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                    {m.note && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{m.note}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // D17: NEXO Studio (No-Code Custom App & Form Builder)
  // =========================================================================
  const activeStudioApp =
    studioApps.find((a) => a.id === selectedAppId) || studioApps[0] || null;

  return (
    <div className="space-y-5">
      {renderNotice()}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <CompactTabBar
          variant="segmented"
          activeId={showBuilder ? '' : activeStudioApp?.id || ''}
          onChange={(id) => {
            setSelectedAppId(id);
            setShowBuilder(false);
            setRecordDraftValues({});
          }}
          items={studioApps.map((app) => ({
            id: app.id,
            label: app.name,
            count: app.records.length,
            icon: TableIcon,
          }))}
          className="min-w-0 flex-1"
        />

        {isManager && (
          <button
            type="button"
            onClick={() => setShowBuilder((v) => !v)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Blocks className="h-3.5 w-3.5" />
            {showBuilder ? 'Quay lại Ứng dụng' : 'Thiết kế Ứng dụng mới'}
          </button>
        )}
      </div>

      {showBuilder && isManager ? (
        <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            NEXO Studio — Tự thiết kế Biểu mẫu & Bảng quản lý không cần lập trình
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Định nghĩa các cột dữ liệu phù hợp với quy trình riêng của công ty, cả đội ngũ có thể nhập
            liệu và theo dõi ngay lập tức.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              placeholder="Tên ứng dụng / biểu mẫu (VD: Nhật ký Giao nhận Mẫu thử)"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={newAppDesc}
              onChange={(e) => setNewAppDesc(e.target.value)}
              placeholder="Mô tả mục đích sử dụng"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Danh sách trường dữ liệu ({draftFields.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraftFields((prev) => [
                    ...prev,
                    { label: '', type: 'text', optionsText: '', required: false },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm trường
              </button>
            </div>

            {draftFields.map((f, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950"
              >
                <input
                  type="text"
                  value={f.label}
                  onChange={(e) =>
                    setDraftFields((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  placeholder="Tên cột / Trường dữ liệu"
                  className="sm:col-span-4 h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={f.type}
                  onChange={(e) =>
                    setDraftFields((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, type: e.target.value as ErpStudioField['type'] }
                          : item
                      )
                    )
                  }
                  className="sm:col-span-3 h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="text">Văn bản</option>
                  <option value="number">Số liệu</option>
                  <option value="date">Ngày tháng</option>
                  <option value="select">Danh sách chọn</option>
                  <option value="checkbox">Ô đánh dấu (Có/Không)</option>
                </select>
                <input
                  type="text"
                  value={f.optionsText}
                  disabled={f.type !== 'select'}
                  onChange={(e) =>
                    setDraftFields((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, optionsText: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Các lựa chọn ngăn cách bởi dấu phẩy"
                  className="sm:col-span-4 h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="sm:col-span-1 flex items-center justify-end">
                  <button
                    type="button"
                    disabled={draftFields.length <= 1}
                    onClick={() =>
                      setDraftFields((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBuilder(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const payloadFields = draftFields
                  .filter((f) => f.label.trim())
                  .map((f) => ({
                    label: f.label.trim(),
                    type: f.type,
                    options:
                      f.type === 'select'
                        ? f.optionsText
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        : undefined,
                    required: f.required,
                  }));
                const ok = await runMutation(
                  '/api/erp/studio/apps',
                  'POST',
                  { name: newAppName, description: newAppDesc, fields: payloadFields },
                  'Đã xuất bản ứng dụng tùy chỉnh mới trên NEXO Studio.'
                );
                if (ok) {
                  setNewAppName('');
                  setNewAppDesc('');
                  setShowBuilder(false);
                }
              }}
              className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
            >
              Xuất bản Ứng dụng
            </button>
          </div>
        </div>
      ) : activeStudioApp ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Dynamic Record Entry Form */}
          <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Nhập bản ghi: {activeStudioApp.name}
            </h3>
            {activeStudioApp.description && (
              <p className="mt-0.5 text-[11px] text-slate-500">{activeStudioApp.description}</p>
            )}
            <div className="mt-3 space-y-2.5 text-xs">
              {activeStudioApp.fields.map((field) => {
                const val = recordDraftValues[field.id];
                if (field.type === 'checkbox') {
                  return (
                    <label
                      key={field.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 dark:border-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          setRecordDraftValues((prev) => ({
                            ...prev,
                            [field.id]: e.target.checked,
                          }))
                        }
                      />
                      <span>{field.label}</span>
                    </label>
                  );
                }
                if (field.type === 'select') {
                  return (
                    <div key={field.id}>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        {field.label}
                      </label>
                      <select
                        value={String(val || field.options?.[0] || '')}
                        onChange={(e) =>
                          setRecordDraftValues((prev) => ({
                            ...prev,
                            [field.id]: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }
                return (
                  <div key={field.id}>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      {field.label}
                    </label>
                    <input
                      type={
                        field.type === 'number'
                          ? 'number'
                          : field.type === 'date'
                            ? 'date'
                            : 'text'
                      }
                      value={String(val ?? '')}
                      onChange={(e) =>
                        setRecordDraftValues((prev) => ({
                          ...prev,
                          [field.id]:
                            field.type === 'number' ? Number(e.target.value) : e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                );
              })}
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const values: Record<string, string | number | boolean> = {
                    ...recordDraftValues,
                  };
                  for (const f of activeStudioApp.fields) {
                    if (f.type === 'select' && !values[f.id] && f.options?.[0]) {
                      values[f.id] = f.options[0];
                    }
                  }
                  const ok = await runMutation(
                    `/api/erp/studio/apps/${activeStudioApp.id}/records`,
                    'POST',
                    { values },
                    'Đã lưu bản ghi mới vào ứng dụng Studio.'
                  );
                  if (ok) setRecordDraftValues({});
                }}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Lưu Bản ghi
              </button>
            </div>
          </div>

          {/* Records Table */}
          <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Dữ liệu đã ghi nhận ({activeStudioApp.records.length})
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    {activeStudioApp.fields.map((f) => (
                      <th key={f.id} className="py-2 pr-3 font-medium">
                        {f.label}
                      </th>
                    ))}
                    <th className="py-2 font-medium text-right">Người tạo / Lúc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeStudioApp.records.length === 0 ? (
                    <tr>
                      <td
                        colSpan={activeStudioApp.fields.length + 1}
                        className="py-8 text-center text-slate-400"
                      >
                        Chưa có bản ghi nào.
                      </td>
                    </tr>
                  ) : (
                    activeStudioApp.records.map((rec) => (
                      <tr key={rec.id}>
                        {activeStudioApp.fields.map((f) => {
                          const v = rec.values[f.id];
                          return (
                            <td
                              key={f.id}
                              className={`py-2.5 pr-3 ${
                                f.type === 'number' || f.type === 'date' ? 'font-mono-num' : ''
                              }`}
                            >
                              {f.type === 'checkbox'
                                ? v
                                  ? 'Đã hoàn tất'
                                  : 'Chưa'
                                : String(v ?? '—')}
                            </td>
                          );
                        })}
                        <td className="py-2.5 text-right text-[11px] text-slate-500">
                          <div>{rec.createdBy}</div>
                          <div className="font-mono-num text-[10px]">
                            {new Date(rec.createdAt).toLocaleDateString('vi-VN')}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ErpDigitalModulesPanel;
