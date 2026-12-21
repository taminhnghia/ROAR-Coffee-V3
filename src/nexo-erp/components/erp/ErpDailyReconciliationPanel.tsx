import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, FileSpreadsheet, FileText, Loader2, RefreshCw } from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface ReconciliationSummary {
  webDayOrders: number;
  webDayPaidOrders: number;
  webDayRevenueVnd: number;
  webAllOrders: number;
  webAllPaidOrders: number;
  webAllRevenueVnd: number;
  erpDaySalesOrders: number;
  erpDayRevenueVnd: number;
  erpAllSalesOrders: number;
  erpAllRevenueVnd: number;
  arRemainingVnd: number;
  apRemainingVnd: number;
  cashBalanceVnd: number;
  stockMismatchCount: number;
  activeWebSkus: number;
}

interface StockDiscrepancyRow {
  sku: string;
  name: string;
  webQty: number;
  erpQty: number;
  diff: number;
  unitPriceVnd: number;
}

interface WebDayOrderRow {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalVnd: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
}

interface ReconciliationResponse extends Record<string, unknown> {
  ok?: boolean;
  date?: string;
  generatedAt?: string;
  summary?: ReconciliationSummary;
  stockDiscrepancies?: StockDiscrepancyRow[];
  webOrdersOnDate?: WebDayOrderRow[];
  error?: string;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

function stripViForPdf(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export const ErpDailyReconciliationPanel: React.FC = () => {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);
  const [report, setReport] = useState<ReconciliationResponse | null>(null);
  const [showVariance, setShowVariance] = useState(false);

  const loadReport = useCallback(async (targetDate: string) => {
    setLoading(true);
    try {
      const res = await memberAuthFetch(
        `/api/erp/daily-reconciliation?date=${encodeURIComponent(targetDate)}`
      );
      const { data } = await safeReadApiJson<ReconciliationResponse>(res);
      if (data?.ok) setReport(data);
    } catch {
      // ignore transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport(date);
  }, [date, loadReport]);

  const handleExportExcel = async () => {
    if (!report?.summary || exporting) return;
    setExporting('xlsx');
    try {
      const XLSX = await import('../../../lib/spreadsheetService');
      const s = report.summary;
      const wb = XLSX.utils.book_new();

      const summarySheet = XLSX.utils.json_to_sheet([
        { 'Hạng mục': 'Ngày đối soát', 'Giá trị': report.date || date },
        { 'Hạng mục': 'Đơn Web trong ngày', 'Giá trị': s.webDayOrders },
        { 'Hạng mục': 'Doanh thu Web trong ngày (VNĐ)', 'Giá trị': s.webDayRevenueVnd },
        { 'Hạng mục': 'Tổng đơn Web lũy kế', 'Giá trị': s.webAllOrders },
        { 'Hạng mục': 'Tổng doanh thu Web lũy kế (VNĐ)', 'Giá trị': s.webAllRevenueVnd },
        { 'Hạng mục': 'Đơn Bán ERP (SO) trong ngày', 'Giá trị': s.erpDaySalesOrders },
        { 'Hạng mục': 'Doanh thu ERP (SO) trong ngày (VNĐ)', 'Giá trị': s.erpDayRevenueVnd },
        { 'Hạng mục': 'Tổng đơn Bán ERP (SO) lũy kế', 'Giá trị': s.erpAllSalesOrders },
        { 'Hạng mục': 'Tổng doanh thu ERP (SO) lũy kế (VNĐ)', 'Giá trị': s.erpAllRevenueVnd },
        { 'Hạng mục': 'Công nợ Phải thu AR 131 (VNĐ)', 'Giá trị': s.arRemainingVnd },
        { 'Hạng mục': 'Công nợ Phải trả AP 331 (VNĐ)', 'Giá trị': s.apRemainingVnd },
        { 'Hạng mục': 'Tồn quỹ Tiền mặt & NH (VNĐ)', 'Giá trị': s.cashBalanceVnd },
        { 'Hạng mục': 'Số SKU chênh lệch tồn Web ↔ ERP', 'Giá trị': s.stockMismatchCount },
      ]);
      XLSX.utils.book_append_sheet(wb, summarySheet, 'Tong_Quan_Doi_Soat');

      const discSheet = XLSX.utils.json_to_sheet(
        (report.stockDiscrepancies || []).map((r) => ({
          SKU: r.sku,
          'Tên sản phẩm': r.name,
          'Tồn Website': r.webQty,
          'Tồn ERP WMS': r.erpQty,
          'Chênh lệch (ERP - Web)': r.diff,
          'Đơn giá (VNĐ)': r.unitPriceVnd,
        }))
      );
      XLSX.utils.book_append_sheet(wb, discSheet, 'Lech_Ton_Kho_SKU');

      const ordersSheet = XLSX.utils.json_to_sheet(
        (report.webOrdersOnDate || []).map((o) => ({
          'Mã đơn': o.orderNumber,
          'Khách hàng': o.customerName,
          SĐT: o.customerPhone,
          'Tổng tiền (VNĐ)': o.totalVnd,
          'Thanh toán': o.paymentMethod,
          'TT Thanh toán': o.paymentStatus,
          'Trạng thái đơn': o.orderStatus,
          'Thời gian': o.createdAt,
        }))
      );
      XLSX.utils.book_append_sheet(wb, ordersSheet, 'Don_Hang_Web_Ngay');

      XLSX.writeFile(wb, `ROAR-Doi-Soat-Web-ERP-${report.date || date}.xlsx`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    if (!report?.summary || exporting) return;
    setExporting('pdf');
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      const s = report.summary;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

      doc.setFillColor(0, 61, 37);
      doc.rect(0, 0, 595, 64, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.text('ROAR COFFEE - BAO CAO DOI SOAT CUOI NGAY WEB <-> ERP', 36, 30);
      doc.setFontSize(10);
      doc.setTextColor(198, 166, 103);
      doc.text(`Ngay doi soat: ${report.date || date}   |   Xuat luc: ${new Date().toLocaleString('vi-VN')}`, 36, 48);

      autoTable(doc, {
        startY: 82,
        head: [['Chi tieu doi soat', 'Gia tri']],
        body: [
          ['Don Web trong ngay / Da thanh toan', `${s.webDayOrders} don (${s.webDayPaidOrders} da TT)`],
          ['Doanh thu Web trong ngay', `${Math.round(s.webDayRevenueVnd).toLocaleString('en-US')} VND`],
          ['Tong doanh thu Web luy ke', `${Math.round(s.webAllRevenueVnd).toLocaleString('en-US')} VND (${s.webAllOrders} don)`],
          ['Don Ban ERP (SO) trong ngay', `${s.erpDaySalesOrders} don (${Math.round(s.erpDayRevenueVnd).toLocaleString('en-US')} VND)`],
          ['Tong doanh thu ERP (SO) luy ke', `${Math.round(s.erpAllRevenueVnd).toLocaleString('en-US')} VND (${s.erpAllSalesOrders} don)`],
          ['Cong no Phai thu (AR 131)', `${Math.round(s.arRemainingVnd).toLocaleString('en-US')} VND`],
          ['Cong no Phai tra (AP 331)', `${Math.round(s.apRemainingVnd).toLocaleString('en-US')} VND`],
          ['Ton quy Tien mat & Ngan hang', `${Math.round(s.cashBalanceVnd).toLocaleString('en-US')} VND`],
          ['So SKU lech ton kho Web <-> ERP', `${s.stockMismatchCount} / ${s.activeWebSkus} SKU`],
        ],
        headStyles: { fillColor: [0, 85, 43] },
        styles: { fontSize: 9 },
      });

      const discs = (report.stockDiscrepancies || []).slice(0, 20);
      if (discs.length > 0) {
        const nextY = ((doc as any).lastAutoTable?.finalY || 320) + 20;
        doc.setTextColor(0, 61, 37);
        doc.setFontSize(11);
        doc.text('Top SKU chenh lech ton kho (ERP WMS vs Website)', 36, nextY);
        autoTable(doc, {
          startY: nextY + 8,
          head: [['SKU', 'San pham', 'Ton Web', 'Ton ERP', 'Chenh lech']],
          body: discs.map((r) => [
            r.sku,
            stripViForPdf(r.name).slice(0, 42),
            String(r.webQty),
            String(r.erpQty),
            r.diff > 0 ? `+${r.diff}` : String(r.diff),
          ]),
          headStyles: { fillColor: [0, 61, 37] },
          styles: { fontSize: 8 },
        });
      }

      doc.save(`ROAR-Doi-Soat-Web-ERP-${report.date || date}.pdf`);
    } finally {
      setExporting(null);
    }
  };

  const s = report?.summary;
  const discrepancies = report?.stockDiscrepancies || [];

  return (
    <div className="mt-3 pt-3 border-t border-[#00552B]/15 dark:border-[#C6A667]/20 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
            Đối soát cuối ngày Web ↔ ERP
          </span>
          <label className="inline-flex items-center gap-1 rounded-md border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-white dark:bg-[#0D1612] px-2 py-1 text-[11px]">
            <Calendar className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent text-[11px] font-mono focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => void loadReport(date)}
            disabled={loading}
            className="p-1 rounded-md text-slate-500 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
            title="Làm mới báo cáo đối soát"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {discrepancies.length > 0 && (
            <button
              type="button"
              onClick={() => setShowVariance((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg border border-amber-400/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-semibold cursor-pointer"
            >
              {showVariance ? 'Ẩn bảng lệch kho' : `Xem ${discrepancies.length} SKU lệch kho`}
            </button>
          )}
          <button
            type="button"
            disabled={!s || exporting !== null}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
          >
            {exporting === 'xlsx' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            <span>Xuất Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            disabled={!s || exporting !== null}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B] dark:border-[#C6A667] bg-white dark:bg-slate-900 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>Xuất PDF</span>
          </button>
        </div>
      </div>

      {s && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
          <div className="rounded-lg bg-white dark:bg-[#131E19] border border-[#00552B]/12 dark:border-white/10 px-3 py-2">
            <div className="text-slate-500">Web ngày {report?.date}</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">{fmtVnd(s.webDayRevenueVnd)}</div>
            <div className="text-[10px] text-slate-500">{s.webDayOrders} đơn ({s.webDayPaidOrders} đã TT)</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#131E19] border border-[#00552B]/12 dark:border-white/10 px-3 py-2">
            <div className="text-slate-500">ERP SO ngày {report?.date}</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">{fmtVnd(s.erpDayRevenueVnd)}</div>
            <div className="text-[10px] text-slate-500">{s.erpDaySalesOrders} đơn · Lũy kế {s.erpAllSalesOrders} SO</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#131E19] border border-[#00552B]/12 dark:border-white/10 px-3 py-2">
            <div className="text-slate-500">Công nợ AR / AP</div>
            <div className="font-bold text-[#00552B] dark:text-[#C6A667] mt-0.5">Thu {fmtVnd(s.arRemainingVnd)}</div>
            <div className="text-[10px] text-slate-500">Trả {fmtVnd(s.apRemainingVnd)}</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#131E19] border border-[#00552B]/12 dark:border-white/10 px-3 py-2">
            <div className="text-slate-500">Chênh lệch tồn SKU</div>
            <div className={`font-bold mt-0.5 ${s.stockMismatchCount > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
              {s.stockMismatchCount} / {s.activeWebSkus} SKU
            </div>
            <div className="text-[10px] text-slate-500">Quỹ: {fmtVnd(s.cashBalanceVnd)}</div>
          </div>
        </div>
      )}

      {showVariance && discrepancies.length > 0 && (
        <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131E19]">
          <table className="w-full text-[11px] text-left">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-slate-500">
              <tr>
                <th className="px-2.5 py-1.5 font-semibold">SKU</th>
                <th className="px-2.5 py-1.5 font-semibold">Sản phẩm</th>
                <th className="px-2.5 py-1.5 font-semibold text-right">Tồn Web</th>
                <th className="px-2.5 py-1.5 font-semibold text-right">Tồn ERP</th>
                <th className="px-2.5 py-1.5 font-semibold text-right">Chênh lệch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {discrepancies.slice(0, 15).map((r) => (
                <tr key={r.sku}>
                  <td className="px-2.5 py-1.5 font-mono text-[10px] text-slate-600 dark:text-slate-300">{r.sku}</td>
                  <td className="px-2.5 py-1.5 text-slate-900 dark:text-slate-100 truncate max-w-[220px]">{r.name}</td>
                  <td className="px-2.5 py-1.5 text-right">{r.webQty}</td>
                  <td className="px-2.5 py-1.5 text-right">{r.erpQty}</td>
                  <td
                    className={`px-2.5 py-1.5 text-right font-semibold ${
                      r.diff > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {r.diff > 0 ? `+${r.diff}` : r.diff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
