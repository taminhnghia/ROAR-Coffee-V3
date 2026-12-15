import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Building2,
  Check,
  CloudUpload,
  FileDown,
  ImagePlus,
  Landmark,
  Loader2,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Stamp,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildPrintableHtmlDocument,
  DEFAULT_NEXO_PRINT_BRAND,
  downloadPrintableHtmlFile,
  ERP_PAPER_PRESETS,
  ERP_PRINT_DOC_TYPE_LABELS,
  ERP_PRINT_MARGIN_OPTIONS,
  ERP_PRINT_PREVIEW_EVENT,
  executeIframePrint,
  exportPrintableIframeToPdf,
  isValidImageDataUrl,
  loadPrintBrandConfig,
  resolvePaperMarginsMm,
  savePrintBrandConfig,
  VIETQR_BANKS,
  type ErpPaperSizeId,
  type ErpPrintBrandConfig,
  type ErpPrintMarginMode,
  type ErpPrintOrientation,
  type ErpPrintPreviewPayload,
} from '../../utils/erpPrintConfig';
import {
  ensureDriveAccessToken,
  uploadPrintableDocumentToDrive,
} from '../../services/erpGoogleDriveBackup';

const WATERMARK_OPTIONS = [
  { value: '__AUTO__', label: 'Dấu chìm: Tự động' },
  { value: '', label: 'Tắt dấu chìm' },
  { value: 'BẢN NHÁP', label: 'BẢN NHÁP' },
  { value: 'CHỜ DUYỆT', label: 'CHỜ DUYỆT' },
  { value: 'ĐÃ DUYỆT', label: 'ĐÃ DUYỆT' },
  { value: 'ĐÃ THANH TOÁN', label: 'ĐÃ THANH TOÁN' },
  { value: 'ĐÃ HỦY', label: 'ĐÃ HỦY' },
];

export const ErpPrintPreviewModal: React.FC = () => {
  const [payload, setPayload] = useState<ErpPrintPreviewPayload | null>(null);
  const [brand, setBrand] = useState<ErpPrintBrandConfig>(() => loadPrintBrandConfig());
  const [paperSize, setPaperSize] = useState<ErpPaperSizeId>('A4');
  const [orientation, setOrientation] = useState<ErpPrintOrientation>('portrait');
  const [marginMode, setMarginMode] = useState<ErpPrintMarginMode>('standard');
  const [watermarkMode, setWatermarkMode] = useState<string>('__AUTO__');
  const [showBrandPanel, setShowBrandPanel] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [docDefaultNotice, setDocDefaultNotice] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Explicit Google Drive archive confirmation state
  const [confirmDriveUpload, setConfirmDriveUpload] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveResult, setDriveResult] = useState<{
    type: 'ok' | 'err';
    text: string;
    link?: string;
  } | null>(null);

  const [pdfBusy, setPdfBusy] = useState(false);
  const [printNotice, setPrintNotice] = useState<{
    type: 'ok' | 'info' | 'err';
    text: string;
    showHtmlFallback?: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<ErpPrintPreviewPayload>).detail;
      if (!detail || !detail.bodyHtml) return;
      const latestBrand = loadPrintBrandConfig();
      setBrand(latestBrand);
      const docDefaultPaper = detail.docType
        ? latestBrand.docPaperDefaults?.[detail.docType]
        : undefined;
      setPaperSize(
        docDefaultPaper || detail.preferredSize || latestBrand.defaultPaperSize || 'A4'
      );
      setOrientation(latestBrand.orientation || 'portrait');
      setMarginMode(latestBrand.marginMode || 'standard');
      setWatermarkMode('__AUTO__');
      setLogoError(null);
      setSavedNotice(false);
      setDocDefaultNotice(false);
      setConfirmDriveUpload(false);
      setDriveResult(null);
      setPrintNotice(null);
      setPayload(detail);
    };
    window.addEventListener(ERP_PRINT_PREVIEW_EVENT, handler as EventListener);
    return () => window.removeEventListener(ERP_PRINT_PREVIEW_EVENT, handler as EventListener);
  }, []);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPayload(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload]);

  const activePreset = useMemo(
    () => ERP_PAPER_PRESETS.find((p) => p.id === paperSize) || ERP_PAPER_PRESETS[0],
    [paperSize]
  );

  const activeMargins = useMemo(
    () => resolvePaperMarginsMm(paperSize, marginMode),
    [paperSize, marginMode]
  );

  const effectiveWatermark = useMemo(() => {
    if (!payload) return '';
    if (watermarkMode === '__AUTO__') return payload.watermarkText || '';
    return watermarkMode;
  }, [payload, watermarkMode]);

  const fullHtml = useMemo(() => {
    if (!payload) return '';
    return buildPrintableHtmlDocument(
      payload.title,
      payload.bodyHtml,
      paperSize,
      brand,
      activePreset.category === 'sheet' ? orientation : 'portrait',
      marginMode,
      {
        watermarkText: effectiveWatermark,
        vietQrAmountVnd: payload.vietQrAmountVnd,
        vietQrMemo: payload.vietQrMemo,
      }
    );
  }, [
    payload,
    paperSize,
    brand,
    orientation,
    marginMode,
    activePreset.category,
    effectiveWatermark,
  ]);

  if (!payload) {
    return <span data-nexo-print-studio-host="1" className="hidden" aria-hidden="true" />;
  }

  const docTypeLabel = payload.docType
    ? ERP_PRINT_DOC_TYPE_LABELS[payload.docType]
    : undefined;

  const handleSaveBrand = () => {
    const next: ErpPrintBrandConfig = {
      ...brand,
      defaultPaperSize: paperSize,
      orientation,
      marginMode,
    };
    setBrand(next);
    savePrintBrandConfig(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleSaveDocPaperDefault = () => {
    if (!payload.docType) return;
    const next: ErpPrintBrandConfig = {
      ...brand,
      docPaperDefaults: {
        ...(brand.docPaperDefaults || {}),
        [payload.docType]: paperSize,
      },
    };
    setBrand(next);
    savePrintBrandConfig(next);
    setDocDefaultNotice(true);
    window.setTimeout(() => setDocDefaultNotice(false), 2400);
  };

  const handleConfirmArchiveToDrive = async () => {
    setDriveBusy(true);
    setDriveResult(null);
    try {
      const token = await ensureDriveAccessToken(true);
      const uploaded = await uploadPrintableDocumentToDrive(token, payload.title, fullHtml);
      setConfirmDriveUpload(false);
      setDriveResult({
        type: 'ok',
        text: `Đã lưu tệp "${uploaded.name}" vào thư mục ROAR Coffee ERP Backup trên Google Drive.`,
        link: uploaded.webViewLink,
      });
    } catch (err) {
      setDriveResult({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu chứng từ lên Google Drive.',
      });
    } finally {
      setDriveBusy(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      setLogoError('Ảnh logo tối đa 1.2MB (PNG / JPG / WebP / SVG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!isValidImageDataUrl(result)) {
        setLogoError('Định dạng ảnh chưa hỗ trợ. Vui lòng chọn PNG, JPG, WebP hoặc SVG.');
        return;
      }
      const next = { ...brand, logoDataUrl: result, showLogo: true };
      setBrand(next);
      savePrintBrandConfig(next);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportPdf = async (fromSandboxPrintFallback = false) => {
    if (!payload || pdfBusy) return;
    setPdfBusy(true);
    if (!fromSandboxPrintFallback) {
      setPrintNotice(null);
    }
    try {
      const fileName = await exportPrintableIframeToPdf(
        previewIframeRef.current,
        payload.title,
        paperSize,
        activePreset.category === 'sheet' ? orientation : 'portrait',
        marginMode
      );
      setPrintNotice({
        type: 'ok',
        text: fromSandboxPrintFallback
          ? `Khung xem trước nhúng chặn lệnh in trực tiếp — đã tự động xuất file PDF "${fileName}" (Khổ ${activePreset.shortLabel} · Lề ${activeMargins.verticalMm}×${activeMargins.horizontalMm}mm) để bạn mở và in ngay.`
          : `Đã xuất và tải xuống file PDF: ${fileName} (Khổ ${activePreset.shortLabel} · Lề ${activeMargins.verticalMm}×${activeMargins.horizontalMm}mm).`,
        showHtmlFallback: fromSandboxPrintFallback,
      });
    } catch (err) {
      setPrintNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tạo file PDF trực tiếp. Hãy dùng nút Tải tệp HTML tự bật In bên cạnh.',
        showHtmlFallback: true,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadPrintableHtml = (autoPrint = true) => {
    if (!payload) return;
    const fileName = downloadPrintableHtmlFile(fullHtml, payload.title, paperSize, autoPrint);
    setPrintNotice({
      type: 'ok',
      text: `Đã tải tệp in trực tiếp ${fileName}. Mở tệp này trên máy để hộp thoại in bật tự động với đúng khổ ${activePreset.shortLabel}.`,
    });
  };

  const handlePrintNow = () => {
    setPrintNotice(null);
    const result = executeIframePrint(fullHtml, previewIframeRef.current);
    if (result === 'sandbox_blocked') {
      setPrintNotice({
        type: 'info',
        text: 'Khung xem trước nhúng đang chặn hộp thoại in trực tiếp — đang tự động tạo file PDF để bạn mở và in ngay...',
        showHtmlFallback: true,
      });
      void handleExportPdf(true);
    }
  };

  const previewWidthPx =
    activePreset.category === 'sheet' && orientation === 'landscape'
      ? Math.min(920, Math.round(activePreset.previewPxWidth * 1.32))
      : activePreset.previewPxWidth;

  return (
    <div
      data-nexo-print-studio-host="1"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-2 sm:p-4 backdrop-blur-[2px]"
      onClick={() => setPayload(null)}
    >
      <div
        className="flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Printer className="h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" />
              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                Trình In & Xuất PDF — {payload.title}
                {payload.batchCount && payload.batchCount > 1
                  ? ` (${payload.batchCount} phiếu)`
                  : ''}
              </h3>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Khổ đang chọn:{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activePreset.label} ({activePreset.dimensionsLabel})
              </span>
              {activePreset.category === 'sheet' && (
                <span> · {orientation === 'landscape' ? 'Khổ ngang' : 'Khổ dọc'}</span>
              )}
              <span className="font-mono-num">
                {' '}
                · Lề {activeMargins.verticalMm}×{activeMargins.horizontalMm}mm
              </span>
              {effectiveWatermark && brand.showWatermark && (
                <span> · Dấu chìm: {effectiveWatermark}</span>
              )}
              {payload.vietQrAmountVnd && payload.vietQrAmountVnd > 0 && brand.showVietQr && (
                <span className="text-sky-700 dark:text-sky-400">
                  {' '}
                  · VietQR {brand.bankName}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowBrandPanel((v) => !v)}
              className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                showBrandPanel
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Logo & VietQR
            </button>
            <button
              type="button"
              onClick={() => {
                setDriveResult(null);
                setConfirmDriveUpload((v) => !v);
              }}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50/80 px-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 whitespace-nowrap cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Lưu Drive
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleExportPdf()}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {pdfBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              {pdfBusy ? 'Đang xuất PDF...' : 'Xuất PDF'}
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handlePrintNow}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Printer className="h-3.5 w-3.5" />
              In ngay ({activePreset.shortLabel})
            </button>
            <button
              type="button"
              onClick={() => setPayload(null)}
              aria-label="Đóng trình in"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Explicit Confirmation Banner before Uploading Document to Google Drive */}
        {confirmDriveUpload && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 bg-sky-50/90 px-4 py-2 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-100">
            <div className="min-w-0 flex-1">
              Xác nhận tải bản lưu chứng từ <strong>{payload.title}</strong> (khổ{' '}
              <strong>{activePreset.shortLabel}</strong>) lên thư mục{' '}
              <strong>ROAR Coffee ERP Backup</strong> trên Google Drive của bạn?
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={driveBusy}
                onClick={handleConfirmArchiveToDrive}
                className="inline-flex h-7.5 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
              >
                {driveBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="h-3.5 w-3.5" />
                )}
                {driveBusy ? 'Đang tải lên...' : 'Xác nhận lưu Drive'}
              </button>
              <button
                type="button"
                disabled={driveBusy}
                onClick={() => setConfirmDriveUpload(false)}
                className="inline-flex h-7.5 items-center rounded-lg border border-sky-300 bg-white px-2.5 text-xs font-medium text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {driveResult && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs ${
              driveResult.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            <span>{driveResult.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {driveResult.link && (
                <a
                  href={driveResult.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline"
                >
                  Mở trên Drive
                </a>
              )}
              <button
                type="button"
                onClick={() => setDriveResult(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {printNotice && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs ${
              printNotice.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                : printNotice.type === 'info'
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            <span className="min-w-0 flex-1">{printNotice.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {printNotice.showHtmlFallback && (
                <button
                  type="button"
                  onClick={() => handleDownloadPrintableHtml(true)}
                  className="rounded-md border border-current/25 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-900 hover:bg-white cursor-pointer dark:bg-slate-900 dark:text-white"
                >
                  Tải tệp HTML tự bật In
                </button>
              )}
              <button
                type="button"
                onClick={() => setPrintNotice(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {/* Paper Size & Quick Options Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <span className="mr-1 text-[11px] font-medium text-slate-500 whitespace-nowrap">
              Khổ giấy:
            </span>
            {ERP_PAPER_PRESETS.map((preset) => {
              const active = preset.id === paperSize;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPaperSize(preset.id)}
                  title={`${preset.label} — ${preset.dimensionsLabel}`}
                  className={`inline-flex h-7.5 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{preset.shortLabel}</span>
                  {preset.category === 'thermal' && (
                    <span
                      className={`text-[10px] font-normal ${
                        active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      Nhiệt
                    </span>
                  )}
                </button>
              );
            })}
            {payload.docType && (
              <button
                type="button"
                onClick={handleSaveDocPaperDefault}
                title={`Đặt khổ ${activePreset.shortLabel} làm mặc định mỗi khi in ${docTypeLabel}`}
                className="ml-1 inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <BookmarkCheck className="h-3.5 w-3.5 text-emerald-600" />
                {docDefaultNotice ? `Đã nhớ ${activePreset.shortLabel}` : 'Nhớ khổ cho phiếu này'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <span className="px-1.5 text-[10px] font-medium text-slate-500 whitespace-nowrap">
                Lề:
              </span>
              {ERP_PRINT_MARGIN_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMarginMode(opt.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    marginMode === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {activePreset.category === 'sheet' && (
              <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    orientation === 'portrait'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Dọc
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Ngang
                </button>
              </div>
            )}

            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 dark:border-slate-700 dark:bg-slate-900">
              <Stamp className="h-3 w-3 text-slate-400 shrink-0" />
              <select
                value={watermarkMode}
                onChange={(e) => {
                  const val = e.target.value;
                  setWatermarkMode(val);
                  if (val !== '') {
                    setBrand((prev) => ({ ...prev, showWatermark: true }));
                  }
                }}
                className="bg-transparent text-[11px] font-medium text-slate-700 focus:outline-none dark:text-slate-200 cursor-pointer"
              >
                {WATERMARK_OPTIONS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={brand.showLogo}
                onChange={(e) => setBrand((prev) => ({ ...prev, showLogo: e.target.checked }))}
                className="rounded border-slate-300"
              />
              Logo
            </label>
            {payload.vietQrAmountVnd && payload.vietQrAmountVnd > 0 ? (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={brand.showVietQr}
                  onChange={(e) => setBrand((prev) => ({ ...prev, showVietQr: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                VietQR
              </label>
            ) : null}
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={brand.showQr}
                onChange={(e) => setBrand((prev) => ({ ...prev, showQr: e.target.checked }))}
                className="rounded border-slate-300"
              />
              QR chứng từ
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={brand.showSignatures}
                onChange={(e) =>
                  setBrand((prev) => ({ ...prev, showSignatures: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              Ô chữ ký
            </label>
          </div>
        </div>

        {/* Main Workspace: Optional Left Brand & VietQR Editor + Live Paper Preview */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {showBrandPanel && (
            <aside className="w-full max-w-xs shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50/70 p-4 space-y-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/70">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Building2 className="h-3.5 w-3.5" />
                  Logo & Tiêu đề Doanh nghiệp
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBrand(DEFAULT_NEXO_PRINT_BRAND);
                    savePrintBrandConfig(DEFAULT_NEXO_PRINT_BRAND);
                  }}
                  title="Khôi phục mặc định ROAR Coffee"
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer dark:hover:text-slate-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  Mặc định
                </button>
              </div>

              {/* Logo Upload Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-emerald-900/20 bg-[#00552B] text-[#C6A667]">
                    {brand.logoDataUrl ? (
                      <img
                        src={brand.logoDataUrl}
                        alt="Logo ROAR Coffee"
                        className="h-full w-full object-contain bg-white p-1"
                      />
                    ) : (
                      <span className="font-bold tracking-tight text-xs">ROAR</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                      {brand.logoDataUrl ? 'Logo công ty đã tải lên' : 'Logo mặc định ROAR Coffee'}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <ImagePlus className="h-3 w-3" />
                        Tải logo mới
                      </button>
                      {brand.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...brand, logoDataUrl: '' };
                            setBrand(next);
                            savePrintBrandConfig(next);
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 px-2 text-[11px] text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-rose-900 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                {logoError && (
                  <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    {logoError}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Tên Công ty / Thương hiệu
                  </span>
                  <input
                    type="text"
                    value={brand.companyName}
                    onChange={(e) => setBrand((p) => ({ ...p, companyName: e.target.value }))}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Mô tả ngắn / Ngành hàng
                  </span>
                  <input
                    type="text"
                    value={brand.companySubtitle}
                    onChange={(e) => setBrand((p) => ({ ...p, companySubtitle: e.target.value }))}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Mã số thuế
                    </span>
                    <input
                      type="text"
                      value={brand.taxCode}
                      onChange={(e) => setBrand((p) => ({ ...p, taxCode: e.target.value }))}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Website
                    </span>
                    <input
                      type="text"
                      value={brand.website}
                      onChange={(e) => setBrand((p) => ({ ...p, website: e.target.value }))}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Hotline / Email
                  </span>
                  <input
                    type="text"
                    value={brand.phone}
                    onChange={(e) => setBrand((p) => ({ ...p, phone: e.target.value }))}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Địa chỉ trụ sở / chi nhánh
                  </span>
                  <input
                    type="text"
                    value={brand.address}
                    onChange={(e) => setBrand((p) => ({ ...p, address: e.target.value }))}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
              </div>

              {/* VietQR Bank Transfer Settings */}
              <div className="rounded-xl border border-sky-200/80 bg-white p-3 space-y-2 dark:border-sky-900/60 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <Landmark className="h-3.5 w-3.5 text-sky-600" />
                    Tài khoản VietQR Động
                  </div>
                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={brand.showVietQr}
                      onChange={(e) =>
                        setBrand((p) => ({ ...p, showVietQr: e.target.checked }))
                      }
                      className="rounded border-slate-300"
                    />
                    Bật
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Ngân hàng nhận chuyển khoản
                  </span>
                  <select
                    value={brand.bankBin}
                    onChange={(e) => {
                      const bank = VIETQR_BANKS.find((b) => b.bin === e.target.value);
                      setBrand((p) => ({
                        ...p,
                        bankBin: e.target.value,
                        bankName: bank ? bank.shortName : p.bankName,
                      }));
                    }}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {VIETQR_BANKS.map((b) => (
                      <option key={b.bin} value={b.bin}>
                        {b.shortName} — {b.bin}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Số tài khoản
                  </span>
                  <input
                    type="text"
                    value={brand.bankAccountNo}
                    onChange={(e) => setBrand((p) => ({ ...p, bankAccountNo: e.target.value }))}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Tên chủ tài khoản (không dấu)
                  </span>
                  <input
                    type="text"
                    value={brand.bankAccountName}
                    onChange={(e) => setBrand((p) => ({ ...p, bankAccountName: e.target.value }))}
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs uppercase dark:border-slate-700 dark:bg-slate-950"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={handleSaveBrand}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                {savedNotice ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Đã lưu mẫu in, Logo & VietQR
                  </>
                ) : (
                  'Lưu Logo, VietQR & Khổ giấy mặc định'
                )}
              </button>
            </aside>
          )}

          {/* Live Paper Stage */}
          <div className="flex-1 overflow-auto bg-slate-100/90 p-4 sm:p-6 dark:bg-slate-950">
            <div className="mx-auto flex flex-col items-center">
              <div className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                Xem trước khổ {activePreset.label} ({activePreset.dimensionsLabel}) — bấm{' '}
                <strong className="text-slate-700 dark:text-slate-200">Xuất PDF</strong> để tải file PDF trực tiếp hoặc{' '}
                <strong className="text-slate-700 dark:text-slate-200">In ngay</strong> để gửi ra máy in
              </div>
              <div
                style={{ width: `${previewWidthPx}px`, maxWidth: '100%' }}
                className={`overflow-hidden bg-white shadow-lg ring-1 ring-slate-300/80 transition-[width] duration-200 ${
                  activePreset.category === 'thermal'
                    ? 'rounded-sm border-y-4 border-dashed border-slate-300'
                    : 'rounded-md'
                }`}
              >
                <iframe
                  ref={previewIframeRef}
                  title={`Xem trước bản in ${payload.title}`}
                  srcDoc={fullHtml}
                  className="w-full border-0 bg-white"
                  style={{
                    height: activePreset.category === 'thermal' ? '640px' : '760px',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
