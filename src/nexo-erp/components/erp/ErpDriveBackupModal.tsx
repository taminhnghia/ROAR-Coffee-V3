import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  FileJson,
  FolderOpen,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';
import {
  connectGoogleWorkspace,
  subscribeWorkspaceToken,
} from '../../firebase';
import {
  formatDriveFileSize,
  listDriveBackups,
  uploadErpJsonBackupToDrive,
  type DriveBackupFileItem,
} from '../../services/erpGoogleDriveBackup';

interface ErpDriveBackupModalProps {
  open: boolean;
  onClose: () => void;
  state: ErpSuiteState;
  actorName: string;
}

export const ErpDriveBackupModal: React.FC<ErpDriveBackupModalProps> = ({
  open,
  onClose,
  state,
  actorName,
}) => {
  const [token, setToken] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmUpload, setConfirmUpload] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [files, setFiles] = useState<DriveBackupFileItem[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    return subscribeWorkspaceToken((tk) => {
      setToken(tk);
    });
  }, []);

  const refreshBackups = async (activeToken: string) => {
    setLoadingList(true);
    setNotice(null);
    try {
      const res = await listDriveBackups(activeToken);
      setFolderId(res.folderId);
      setFiles(res.files);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không tải được danh sách bản sao lưu Drive.',
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!open) {
      setConfirmUpload(false);
      setNotice(null);
      return;
    }
    if (token) {
      void refreshBackups(token);
    }
  }, [open, token]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleConnectDrive = async () => {
    setConnecting(true);
    setNotice(null);
    try {
      const tk = await connectGoogleWorkspace();
      await refreshBackups(tk);
      setNotice({
        type: 'ok',
        text: 'Đã kết nối Google Drive thành công (lưu token an toàn trong bộ nhớ phiên).',
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể kết nối Google Drive.',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleConfirmUploadBackup = async () => {
    setUploading(true);
    setNotice(null);
    try {
      const activeToken = token || (await connectGoogleWorkspace());
      const uploaded = await uploadErpJsonBackupToDrive(activeToken, state, actorName);
      setConfirmUpload(false);
      setNotice({
        type: 'ok',
        text: `Đã sao lưu toàn bộ dữ liệu ERP thành công: ${uploaded.name}`,
      });
      await refreshBackups(activeToken);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Sao lưu lên Google Drive thất bại.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadLocalJson = () => {
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    const payload = {
      schemaVersion: 'nexo-erp-backup-v1',
      exportedAt: new Date().toISOString(),
      exportedBy: actorName,
      state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEXO_ERP_Backup_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const stats = {
    so: (state.salesOrders || []).length,
    po: (state.rfqs || []).length,
    transfers: (state.warehouseTransfers || []).length,
    debts: (state.debtEntries || []).length,
    journals: (state.journalEntries || []).length,
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <HardDrive className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Sao lưu & Lưu trữ Chứng từ Google Drive
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Thư mục đích: <strong className="text-slate-700 dark:text-slate-300">NEXO ERP Backup</strong> (quyền drive.file an toàn)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng sao lưu Drive"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Current ERP Data Scope Summary */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[10px] text-slate-500">Đơn bán SO</div>
              <div className="mt-0.5 font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {stats.so}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[10px] text-slate-500">Đơn mua PO</div>
              <div className="mt-0.5 font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {stats.po}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[10px] text-slate-500">Phiếu kho</div>
              <div className="mt-0.5 font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {stats.transfers}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[10px] text-slate-500">Công nợ 131/331</div>
              <div className="mt-0.5 font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {stats.debts}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[10px] text-slate-500">Bút toán GL</div>
              <div className="mt-0.5 font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {stats.journals}
              </div>
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                notice.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Connection & Action Area */}
          {!token ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Kết nối tài khoản Google Drive của bạn
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    NEXO chỉ xin quyền truy cập thư mục do ứng dụng tạo (<span className="font-mono-num">drive.file</span>), không đọc hay chỉnh sửa các tệp riêng tư khác trên Drive của bạn.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={connecting}
                  onClick={handleConnectDrive}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                  )}
                  {connecting ? 'Đang kết nối Google...' : 'Kết nối Google Drive'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadLocalJson}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải bản sao lưu về máy (JSON)
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="font-semibold">Google Drive đã sẵn sàng sao lưu</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmUpload(true)}
                    disabled={uploading}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    Sao lưu toàn bộ ERP lên Drive
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadLocalJson}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải JSON
                  </button>
                  <button
                    type="button"
                    disabled={loadingList}
                    onClick={() => void refreshBackups(token)}
                    title="Làm mới danh sách Drive"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Mandatory Explicit Confirmation before Writing to Google Drive */}
              {confirmUpload && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2.5 dark:border-amber-800 dark:bg-amber-950/40">
                  <div className="font-semibold text-amber-950 dark:text-amber-200">
                    Xác nhận tải bản sao lưu dữ liệu ERP lên Google Drive
                  </div>
                  <p className="text-[11px] text-amber-900/90 dark:text-amber-300/90">
                    Hệ thống sẽ tạo tệp JSON mới trong thư mục <strong>NEXO ERP Backup</strong> chứa toàn bộ đơn bán ({stats.so}), đơn mua ({stats.po}), phiếu kho ({stats.transfers}), công nợ ({stats.debts}) và bút toán sổ cái ({stats.journals}).
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={handleConfirmUploadBackup}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                    >
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CloudUpload className="h-3.5 w-3.5" />
                      )}
                      {uploading ? 'Đang tải lên Drive...' : 'Xác nhận sao lưu ngay'}
                    </button>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => setConfirmUpload(false)}
                      className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
                    >
                      Hủy bỏ
                    </button>
                  </div>
                </div>
              )}

              {/* Saved Files List */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <FolderOpen className="h-3.5 w-3.5 text-sky-600" />
                    Tệp đã lưu trong NEXO ERP Backup ({files.length})
                  </div>
                  {folderId && (
                    <a
                      href={`https://drive.google.com/drive/folders/${folderId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-400"
                    >
                      Mở thư mục Drive
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {loadingList ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang đọc danh sách bản sao lưu...
                  </div>
                ) : files.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    Chưa có tệp sao lưu nào trong thư mục NEXO ERP Backup. Bấm &quot;Sao lưu toàn bộ ERP lên Drive&quot; để tạo bản đầu tiên.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto dark:divide-slate-800">
                    {files.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileJson className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                              {f.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono-num">
                              {formatDriveFileSize(f.size)} ·{' '}
                              {f.modifiedTime
                                ? new Date(f.modifiedTime).toLocaleString('vi-VN')
                                : '—'}
                            </div>
                          </div>
                        </div>
                        {f.webViewLink && (
                          <a
                            href={f.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            Mở Drive
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
