import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckSquare,
  Download,
  FileText,
  Printer,
  QrCode,
  Receipt,
  Wallet,
  X,
} from 'lucide-react';
import type { ErpSalesOrder, ErpSuiteState } from '../../types/erpTypes';
import {
  getDefaultCompanyLogoDataUri,
  resolveCompanyVariables,
} from '../../utils/erpCorporateReportExport';

interface ErpFmcg3CopyPrintModalProps {
  order: ErpSalesOrder | null;
  state: ErpSuiteState | null;
  onClose: () => void;
}

type CopyMode = 'all' | 'copy1' | 'copy2' | 'copy3';

const CHANNEL_VN: Record<ErpSalesOrder['channel'], string> = {
  distributor_gt: 'Kênh GT / Nhà phân phối',
  supermarket_mt: 'Kênh Siêu thị (MT)',
  retail_store: 'Bán lẻ / Đại lý',
  fnb_b2b: 'Kênh HORECA / B2B',
};

const TERMS_VN: Record<ErpSalesOrder['paymentTerms'], string> = {
  immediate: 'Thanh toán ngay (COD)',
  net_7: 'Công nợ 7 ngày',
  net_15: 'Công nợ 15 ngày',
  net_30: 'Công nợ 30 ngày',
};

const DENOMINATIONS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000];

const fmtVnd = (n: number | undefined) => `${Math.round(Number(n || 0)).toLocaleString('vi-VN')} đ`;

/**
 * Zero-dependency Code 128B crisp SVG generator so every copy has a real,
 * scanner-readable 1D barcode for USB/Bluetooth barcode guns & phones.
 */
const CODE128_PATTERNS: string[] = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
];

function encodeCode128B(rawText: string): number[] {
  const sanitized = rawText.replace(/[^\x20-\x7e]/g, '').slice(0, 32) || 'SO-0001';
  const values: number[] = [104]; // Start Code B
  let checksum = 104;
  for (let i = 0; i < sanitized.length; i++) {
    const v = sanitized.charCodeAt(i) - 32;
    if (v >= 0 && v <= 95) {
      values.push(v);
      checksum += v * (i + 1);
    }
  }
  values.push(checksum % 103);
  values.push(106); // Stop
  const widths: number[] = [];
  for (const val of values) {
    const pat = CODE128_PATTERNS[val] || CODE128_PATTERNS[0];
    for (let j = 0; j < pat.length; j++) {
      widths.push(Number(pat[j]));
    }
  }
  return widths;
}

const Code128BarcodeSvg: React.FC<{ value: string; height?: number }> = ({
  value,
  height = 38,
}) => {
  const widths = useMemo(() => encodeCode128B(value), [value]);
  const totalModules = useMemo(() => widths.reduce((a, b) => a + b, 0), [widths]);
  const quietZone = 10;
  let x = quietZone;
  const rects: Array<{ x: number; w: number }> = [];
  widths.forEach((w, idx) => {
    if (idx % 2 === 0) {
      rects.push({ x, w });
    }
    x += w;
  });

  return (
    <div className="inline-flex flex-col items-center">
      <svg
        viewBox={`0 0 ${totalModules + quietZone * 2} ${height}`}
        className="h-10 w-44 bg-white"
        preserveAspectRatio="none"
        aria-label={`Barcode ${value}`}
      >
        <rect x="0" y="0" width={totalModules + quietZone * 2} height={height} fill="#ffffff" />
        {rects.map((r, i) => (
          <rect key={i} x={r.x} y={0} width={r.w} height={height} fill="#0f172a" />
        ))}
      </svg>
      <span className="mt-0.5 font-mono text-[10px] font-bold tracking-wider text-slate-900">
        {value}
      </span>
    </div>
  );
};

export const ErpFmcg3CopyPrintModal: React.FC<ErpFmcg3CopyPrintModalProps> = ({
  order,
  state,
  onClose,
}) => {
  const [copyMode, setCopyMode] = useState<CopyMode>('all');
  const [qrMap, setQrMap] = useState<{ l1: string; l2: string; l3: string }>({
    l1: '',
    l2: '',
    l3: '',
  });
  const [exportingPdf, setExportingPdf] = useState(false);
  const printRootRef = useRef<HTMLDivElement | null>(null);

  const companyVars = useMemo(() => resolveCompanyVariables(state), [state]);
  const logoSrc =
    companyVars.companyLogoUrl || getDefaultCompanyLogoDataUri(companyVars.companyShortName);

  const linkedBranch = useMemo(() => {
    const branches = state?.businessBranches || [];
    if (!order) return branches[0];
    return (
      branches.find((b) => b.linkedWarehouseId === order.warehouseId) ||
      branches.find((b) => b.id === state?.masterSetup?.moduleBindings?.sales_fmcg?.defaultBranchId) ||
      branches[0]
    );
  }, [state, order]);

  const depositPaid = Number(order?.depositPaidVnd || 0);
  const codReceivable = Math.max(0, Number(order?.totalVnd || 0) - depositPaid);
  const totalQty = useMemo(
    () => (order?.lines || []).reduce((s, l) => s + Number(l.qty || 0), 0),
    [order]
  );
  const totalBonus = useMemo(
    () => (order?.lines || []).reduce((s, l) => s + Number(l.bonusQty || 0), 0),
    [order]
  );

  useEffect(() => {
    if (!order) return;
    let cancelled = false;
    const payloads = {
      l1: `ROAR-SO|${order.code}|L1|${Math.round(order.totalVnd)}`,
      l2: `ROAR-DLV|${order.code}|L2|${order.warehouseId || 'WH'}`,
      l3: `ROAR-COD|${order.code}|L3|${Math.round(codReceivable)}`,
    };
    Promise.all([
      QRCode.toDataURL(payloads.l1, { width: 120, margin: 1 }),
      QRCode.toDataURL(payloads.l2, { width: 120, margin: 1 }),
      QRCode.toDataURL(payloads.l3, { width: 120, margin: 1 }),
    ])
      .then(([l1, l2, l3]) => {
        if (!cancelled) setQrMap({ l1, l2, l3 });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [order, codReceivable]);

  if (!order) return null;

  const handlePrint = () => {
    const root = printRootRef.current;
    if (!root) return;
    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>Đơn hàng FMCG 3 Liên - ${order.code}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #fff; font-size: 11px; }
  .fmcg-copy-page { page-break-after: always; padding: 4mm 2mm; border: 1px solid #cbd5e1; margin-bottom: 12px; }
  .fmcg-copy-page:last-child { page-break-after: auto; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #94a3b8; padding: 5px 6px; font-size: 10.5px; }
  th { background: #f1f5f9; font-weight: 700; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .ctr { text-align: center; }
  .hdr { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #065f46; padding-bottom: 8px; }
  .hdr-left { display: flex; gap: 10px; align-items: center; }
  .hdr-logo { width: 48px; height: 48px; object-fit: contain; border: 1px solid #e2e8f0; padding: 2px; border-radius: 6px; }
  .hdr-codes { display: flex; gap: 8px; align-items: center; }
  .qr-img { width: 64px; height: 64px; border: 1px solid #cbd5e1; padding: 2px; }
  .copy-badge { display: inline-block; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #065f46; border: 1px solid #065f46; padding: 2px 6px; border-radius: 4px; }
  .title { text-align: center; margin: 10px 0 6px; }
  .title h2 { margin: 0; font-size: 15px; text-transform: uppercase; letter-spacing: 0.03em; }
  .title p { margin: 2px 0 0; font-size: 10.5px; color: #475569; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 7px 10px; border-radius: 6px; margin-top: 6px; font-size: 11px; }
  .sig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 18px; text-align: center; }
  .sig-box { min-height: 70px; display: flex; flex-direction: column; justify-content: space-between; }
  .sig-title { font-weight: 700; font-size: 11px; }
  .sig-sub { font-size: 9.5px; color: #64748b; font-style: italic; }
  .stick-box { display: inline-block; width: 14px; height: 14px; border: 1.5px solid #0f172a; vertical-align: middle; }
  @media print { .fmcg-copy-page { border: none; margin: 0; } }
</style>
</head>
<body>${root.innerHTML}</body>
</html>`;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const cleanup = () => {
      window.setTimeout(() => iframe.remove(), 1200);
    };
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        cleanup();
      }
    };
    iframe.srcdoc = html;
  };

  const handleDownloadPdf = async () => {
    const root = printRootRef.current;
    if (!root) return;
    setExportingPdf(true);
    try {
      const [h2cMod, jspdfMod] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const html2canvasFn =
        (h2cMod as unknown as { default?: typeof import('html2canvas')['default'] })?.default ??
        (h2cMod as unknown as typeof import('html2canvas')['default']) ??
        (window as unknown as { html2canvas?: typeof import('html2canvas')['default'] }).html2canvas;
      const JsPdfCtor =
        (jspdfMod as unknown as { jsPDF?: typeof import('jspdf')['jsPDF']; default?: typeof import('jspdf')['jsPDF'] })?.jsPDF ??
        (jspdfMod as unknown as { default?: typeof import('jspdf')['jsPDF'] })?.default;
      if (typeof html2canvasFn !== 'function' || typeof JsPdfCtor !== 'function') {
        throw new Error('Không thể nạp bộ xuất PDF.');
      }
      const pages = Array.from(root.querySelectorAll<HTMLElement>('.fmcg-copy-page'));
      const pdf = new JsPdfCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvasFn(pages[i], {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        });
        const imgData = canvas.toDataURL('image/png');
        const pdfW = pdf.internal.pageSize.getWidth() - 14;
        const pdfH = (canvas.height * pdfW) / canvas.width;
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 7, 7, pdfW, Math.min(pdfH, 282));
      }
      pdf.save(`DonHang_FMCG_3Lien_${order.code}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const renderHeader = (
    copyBadge: string,
    barcodeValue: string,
    qrSrc: string,
    qrHint: string
  ) => (
    <div className="hdr flex flex-wrap items-start justify-between gap-3 border-b-2 border-emerald-800 pb-2.5">
      <div className="hdr-left flex items-center gap-3 min-w-0 flex-1">
        <img
          src={logoSrc}
          alt={companyVars.companyShortName}
          className="hdr-logo h-12 w-12 rounded-md border border-slate-200 object-contain p-1 bg-white shrink-0"
        />
        <div className="min-w-0">
          <div className="text-xs font-extrabold uppercase text-emerald-900">
            {companyVars.companyName}
          </div>
          <div className="text-[10.5px] text-slate-600">
            {linkedBranch
              ? `${linkedBranch.name} · ${linkedBranch.address || linkedBranch.province}`
              : companyVars.address}
          </div>
          <div className="text-[10px] text-slate-500">
            MST: {linkedBranch?.taxSubCode || companyVars.taxCode} · Hotline:{' '}
            {linkedBranch?.phone || companyVars.hotline}
          </div>
          <div className="mt-1">
            <span className="copy-badge inline-block rounded border border-emerald-700 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
              {copyBadge}
            </span>
          </div>
        </div>
      </div>

      <div className="hdr-codes flex items-center gap-2.5 shrink-0">
        <Code128BarcodeSvg value={barcodeValue} />
        <div className="flex flex-col items-center">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt={qrHint}
              className="qr-img h-16 w-16 rounded border border-slate-300 bg-white p-0.5"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded border border-slate-300 text-[9px] text-slate-400">
              QR
            </div>
          )}
          <span className="mt-0.5 text-[9px] font-semibold text-slate-500">{qrHint}</span>
        </div>
      </div>
    </div>
  );

  const showL1 = copyMode === 'all' || copyMode === 'copy1';
  const showL2 = copyMode === 'all' || copyMode === 'copy2';
  const showL3 = copyMode === 'all' || copyMode === 'copy3';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <QrCode className="h-4 w-4 text-emerald-600" />
              Bộ Chứng từ Đơn hàng FMCG 3 Liên · {order.code}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Gồm Mã vạch Code-128 & QR Code quét nhanh từng liên (Hóa đơn · Stick Giao hàng · Nộp tiền Sales Admin)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800">
              {[
                { id: 'all', label: 'Cả 3 Liên' },
                { id: 'copy1', label: 'Liên 1 · HĐ' },
                { id: 'copy2', label: 'Liên 2 · Stick Giao' },
                { id: 'copy3', label: 'Liên 3 · Nộp COD' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCopyMode(opt.id as CopyMode)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                    copyMode === opt.id
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              In 3 Liên (A4)
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {exportingPdf ? 'Đang xuất PDF...' : 'Tải PDF 3 Liên'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable 3-Copy Sheet Preview */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6 dark:bg-slate-950">
          <div ref={printRootRef} className="mx-auto max-w-[820px] space-y-6">
            {/* ==================== LIÊN 1: HÓA ĐƠN KIÊM ĐƠN ĐẶT HÀNG ==================== */}
            {showL1 && (
              <div className="fmcg-copy-page rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm">
                {renderHeader(
                  'LIÊN 1 · BẢN GIAO KHÁCH HÀNG',
                  `${order.code}-L1`,
                  qrMap.l1,
                  'QR Đơn hàng'
                )}

                <div className="title my-3 text-center">
                  <h2 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
                    HÓA ĐƠN BÁN HÀNG KIÊM ĐƠN ĐẶT HÀNG FMCG
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Số chứng từ: <strong className="text-slate-900">{order.code}</strong> · Ngày lập:{' '}
                    {new Date(order.createdAt).toLocaleDateString('vi-VN')} · Kênh:{' '}
                    {CHANNEL_VN[order.channel]}
                  </p>
                </div>

                <div className="meta-grid grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">Khách hàng / Điểm bán:</span>{' '}
                    <strong>{order.customerName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Điện thoại:</span>{' '}
                    <strong>{order.customerPhone || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Địa chỉ giao hàng:</span>{' '}
                    <strong>{order.deliveryAddress || 'Tại kho / theo tuyến DMS'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Điều khoản TT:</span>{' '}
                    <strong>
                      {TERMS_VN[order.paymentTerms]} (Hạn: {order.dueDate})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Kho xuất hàng:</span>{' '}
                    <strong>{order.warehouseName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">NV Kinh doanh:</span>{' '}
                    <strong>{order.salesRep}</strong>
                  </div>
                </div>

                <table className="mt-3 w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800">
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-9">STT</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Mã SKU</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Tên sản phẩm</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center">ĐVT</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">SL</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">KM</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Đơn giá</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">CK%</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((l, idx) => (
                      <tr key={l.id}>
                        <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold">
                          {l.sku}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5">{l.productName}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center">{l.unit}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums font-semibold">
                          {l.qty}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                          {l.bonusQty || 0}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                          {fmtVnd(l.unitPriceVnd)}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                          {l.discountPct || 0}%
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums font-bold">
                          {fmtVnd(l.lineTotalVnd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-semibold">
                      <td colSpan={4} className="border border-slate-300 px-2 py-1.5 text-right">
                        Tổng cộng SL hàng hóa
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {totalQty}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {totalBonus}
                      </td>
                      <td colSpan={2} className="border border-slate-300 px-2 py-1.5 text-right">
                        Tạm tính / Chiết khấu
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {fmtVnd(order.subtotalVnd)}
                      </td>
                    </tr>
                    <tr className="bg-emerald-50 font-extrabold text-emerald-950">
                      <td colSpan={8} className="border border-slate-300 px-2 py-2 text-right uppercase">
                        TỔNG THANH TOÁN (Gồm VAT {order.vatRatePct ?? 0}%)
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono text-sm">
                        {fmtVnd(order.totalVnd)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                <div className="sig-grid mt-6 grid grid-cols-3 gap-4 text-center text-xs">
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Người lập phiếu (Sales)</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký, ghi rõ họ tên)</div>
                    </div>
                    <div className="font-semibold">{order.salesRep}</div>
                  </div>
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Thủ kho / Giao nhận</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký, ghi rõ họ tên)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Khách hàng nhận hàng</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký xác nhận đủ hàng)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== LIÊN 2: PHIẾU KIỂM SOÁT STICK GIAO HÀNG ==================== */}
            {showL2 && (
              <div className="fmcg-copy-page rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm">
                {renderHeader(
                  'LIÊN 2 · BẢN KHO & TÀI XẾ GIAO HÀNG (PICKING / STICK)',
                  `${order.code}-L2`,
                  qrMap.l2,
                  'QR Giao hàng'
                )}

                <div className="title my-3 text-center">
                  <h2 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
                    PHIẾU KIỂM SOÁT STICK GIAO HÀNG & ĐỐI CHIẾU LÔ FEFO
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Đơn hàng: <strong className="text-slate-900">{order.code}</strong> · Kho xuất:{' '}
                    <strong>{order.warehouseName}</strong> · Quét mã vạch/QR để xác nhận xuất kho & giao hàng
                  </p>
                </div>

                <div className="meta-grid grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">Điểm giao / Khách hàng:</span>{' '}
                    <strong>{order.customerName}</strong> ({order.customerPhone || '—'})
                  </div>
                  <div>
                    <span className="text-slate-500">Địa chỉ giao:</span>{' '}
                    <strong>{order.deliveryAddress || 'Theo tuyến giao nhận'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tổng số kiện / thùng xuất:</span>{' '}
                    <strong>
                      {totalQty} bán + {totalBonus} KM = {totalQty + totalBonus} ĐV
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Ghi chú tuyến / NVKD:</span>{' '}
                    <strong>
                      {order.salesRep}
                      {order.note ? ` · ${order.note}` : ''}
                    </strong>
                  </div>
                </div>

                <table className="mt-3 w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-amber-50 text-slate-900">
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-8">STT</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">SKU / Sản phẩm</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center">SL Đặt + KM</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-24">Lô / HSD</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-20">
                        Stick Kho xuất
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-20">
                        Stick Khách nhận
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-20">
                        SL Thực giao
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">
                        Thiếu / Đổi trả / Ghi chú
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((l, idx) => (
                      <tr key={l.id}>
                        <td className="border border-slate-300 px-2 py-2 text-center">{idx + 1}</td>
                        <td className="border border-slate-300 px-2 py-2">
                          <div className="font-mono font-bold text-[11px]">{l.sku}</div>
                          <div>{l.productName}</div>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono font-bold">
                          {l.qty}
                          {l.bonusQty > 0 ? ` + ${l.bonusQty}` : ''} {l.unit}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-[10px] text-slate-400">
                          ..............
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          <span className="stick-box inline-block h-4 w-4 border-2 border-slate-800 rounded-[2px]" />
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          <span className="stick-box inline-block h-4 w-4 border-2 border-slate-800 rounded-[2px]" />
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-400">
                          ........
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-slate-400">
                          ........................
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] flex flex-wrap gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="stick-box inline-block h-3.5 w-3.5 border border-slate-800" />
                    Đã kiểm nguyên đai nguyên kiện
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="stick-box inline-block h-3.5 w-3.5 border border-slate-800" />
                    Đúng hạn sử dụng FEFO
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="stick-box inline-block h-3.5 w-3.5 border border-slate-800" />
                    Có hàng hoàn/thiếu (ghi rõ cột ghi chú)
                  </span>
                </div>

                <div className="sig-grid mt-6 grid grid-cols-3 gap-4 text-center text-xs">
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Thủ kho soạn & xuất hàng</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký xác nhận đủ kiện)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Tài xế / NV Giao hàng</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký nhận bàn giao)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Khách hàng kiểm nhận</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký, ghi rõ giờ nhận)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== LIÊN 3: PHIẾU NỘP TIỀN & ĐỐI SOÁT SALES ADMIN ==================== */}
            {showL3 && (
              <div className="fmcg-copy-page rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm">
                {renderHeader(
                  'LIÊN 3 · PHIẾU NỘP TIỀN COD & ĐỐI SOÁT SALES ADMIN',
                  `${order.code}-L3`,
                  qrMap.l3,
                  'QR Đối soát COD'
                )}

                <div className="title my-3 text-center">
                  <h2 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
                    PHIẾU NỘP TIỀN THU HỘ (COD) & ĐỐI SOÁT SALES ADMIN
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Mã đơn: <strong className="text-slate-900">{order.code}</strong> · Quét mã vạch/QR trên phiếu này tại bàn Sales Admin / Thủ quỹ để chốt nộp tiền ngay
                  </p>
                </div>

                <div className="meta-grid grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">Khách hàng:</span>{' '}
                    <strong>{order.customerName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">NVKD phụ trách:</span>{' '}
                    <strong>{order.salesRep}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tổng giá trị đơn hàng:</span>{' '}
                    <strong className="font-mono text-slate-900">{fmtVnd(order.totalVnd)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Đã cọc / Thanh toán trước:</span>{' '}
                    <strong className="font-mono text-emerald-800">{fmtVnd(depositPaid)}</strong>
                  </div>
                  <div className="sm:col-span-2 border-t border-slate-200 pt-1.5 flex items-center justify-between">
                    <span className="font-bold uppercase text-rose-800">
                      SỐ TIỀN PHẢI THU COD / ĐỐI SOÁT:
                    </span>
                    <strong className="font-mono text-base text-rose-700">
                      {fmtVnd(codReceivable)}
                    </strong>
                  </div>
                </div>

                {/* Reconciliation Summary + Cash Denomination Table */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-700 mb-1">
                      1. Phân tách Hình thức Thu tiền thực tế
                    </div>
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 px-2 py-1.5 text-left">Hạng mục</th>
                          <th className="border border-slate-300 px-2 py-1.5 text-right w-32">Số tiền (VNĐ)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-300 px-2 py-2">Tiền mặt tài xế thu (COD)</td>
                          <td className="border border-slate-300 px-2 py-2 text-right text-slate-400">
                            ........................
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-300 px-2 py-2">Khách CK VietQR / Ngân hàng</td>
                          <td className="border border-slate-300 px-2 py-2 text-right text-slate-400">
                            ........................
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-300 px-2 py-2">Giảm trừ hàng trả / thiếu</td>
                          <td className="border border-slate-300 px-2 py-2 text-right text-slate-400">
                            ........................
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-300 px-2 py-2 font-semibold">
                            Chuyển ghi Công nợ TK 131
                          </td>
                          <td className="border border-slate-300 px-2 py-2 text-right text-slate-400">
                            ........................
                          </td>
                        </tr>
                        <tr className="bg-emerald-50 font-bold">
                          <td className="border border-slate-300 px-2 py-2">Tổng cộng đối soát</td>
                          <td className="border border-slate-300 px-2 py-2 text-right font-mono">
                            {fmtVnd(codReceivable)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    <div className="mt-2.5 space-y-1 text-[11px]">
                      <div className="font-bold text-slate-700">Kết quả kiểm soát Sales Admin:</div>
                      <div className="flex items-center gap-2">
                        <span className="stick-box inline-block h-3.5 w-3.5 border border-slate-800" />
                        <span>Khớp 100% tiền & chứng từ ký nhận (Liên 2)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="stick-box inline-block h-3.5 w-3.5 border border-slate-800" />
                        <span>Có chênh lệch / ghi nợ lại (Lý do: ............................)</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-700 mb-1">
                      2. Bảng kê Mệnh giá Tiền mặt Nộp quỹ
                    </div>
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 px-2 py-1 text-right">Mệnh giá</th>
                          <th className="border border-slate-300 px-2 py-1 text-center w-16">Số tờ</th>
                          <th className="border border-slate-300 px-2 py-1 text-right w-28">Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody>
                        {DENOMINATIONS.map((d) => (
                          <tr key={d}>
                            <td className="border border-slate-300 px-2 py-1 text-right font-mono tabular-nums">
                              {d.toLocaleString('vi-VN')}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-center text-slate-400">
                              ......
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right text-slate-400">
                              ..............
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50 font-bold">
                          <td colSpan={2} className="border border-slate-300 px-2 py-1.5 text-right">
                            Tổng tiền mặt nộp
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-right text-slate-400">
                            ..............
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="sig-grid mt-6 grid grid-cols-3 gap-4 text-center text-xs">
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Tài xế / Người nộp tiền</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký, ghi rõ họ tên)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Sales Admin Đối soát</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký kiểm tra hóa đơn & COD)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                  <div className="sig-box min-h-[72px] flex flex-col justify-between">
                    <div>
                      <div className="sig-title font-bold">Thủ quỹ / Kế toán Nhận tiền</div>
                      <div className="sig-sub text-[10px] text-slate-500">(Ký nhận đủ tiền mặt)</div>
                    </div>
                    <div className="text-slate-400">................................</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3.5 w-3.5 text-emerald-600" />
              Liên 1: Hóa đơn kiêm Đơn hàng
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3.5 w-3.5 text-amber-600" />
              Liên 2: Stick Xuất & Giao hàng
            </span>
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5 text-rose-600" />
              Liên 3: Nộp tiền & Đối soát Sales Admin
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-slate-600 dark:text-slate-400">
            <Receipt className="h-3.5 w-3.5" />
            Code-128 + QR Ready
          </span>
        </div>
      </div>
    </div>
  );
};
