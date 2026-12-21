import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Plus,
  Printer,
  Receipt,
  Scale,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  ErpPurchaseVatInvoice,
  ErpSubModuleId,
  ErpSuiteState,
  ErpVatInvoiceLine,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { printVatInvoiceDocument } from '../../utils/erpPrintDocuments';
import {
  downloadPurchaseVatExcelTemplate,
  downloadVatInvoiceXmlNd123,
  exportVatDeclaration01GtgtExcel,
  parseNd123PurchaseInvoiceXml,
} from '../../utils/erpTaxXmlExport';
import { openErpRecordDirect } from '../../utils/erpDirectLink';

interface ErpVatTaxSettlementSectionProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  vatPeriodFilter: string;
  onPeriodChange: (nextPeriod: string) => void;
  onFeedback: (fb: { kind: 'ok' | 'err'; text: string } | null) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpVatTaxSettlementSection: React.FC<ErpVatTaxSettlementSectionProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  vatPeriodFilter,
  onPeriodChange,
  onFeedback,
}) => {
  const [subTab, setSubTab] = useState<'output_vat' | 'input_vat' | 'settlement'>('output_vat');
  const [busy, setBusy] = useState(false);
  const [showAllPeriods, setShowAllPeriods] = useState(false);

  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);
  const excelFileInputRef = useRef<HTMLInputElement | null>(null);

  const vatInvoices = state.vatInvoices || [];
  const purchaseVatInvoices = state.purchaseVatInvoices || [];
  const vatSettlements = state.vatSettlements || [];
  const salesOrders = state.salesOrders || [];
  const rfqs = state.rfqs || [];

  // Output VAT form state
  const [vatSourceCode, setVatSourceCode] = useState('');
  const [vatBuyerName, setVatBuyerName] = useState('');
  const [vatTaxCode, setVatTaxCode] = useState('');
  const [vatAddress, setVatAddress] = useState('');
  const [vatDesc, setVatDesc] = useState('Cung ứng cà phê & nguyên liệu pha chế chuỗi');
  const [vatQty, setVatQty] = useState(10);
  const [vatUnitPrice, setVatUnitPrice] = useState(185_000);
  const [vatRatePct, setVatRatePct] = useState<0 | 5 | 8 | 10>(8);
  const [loadedSoLines, setLoadedSoLines] = useState<ErpVatInvoiceLine[] | null>(null);

  // Input Purchase VAT (TK 1331) form state
  const [pvPoCode, setPvPoCode] = useState('');
  const [pvSerial, setPvSerial] = useState('1C26TNM');
  const [pvNumber, setPvNumber] = useState('');
  const [pvIssueDate, setPvIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [pvVendorName, setPvVendorName] = useState('');
  const [pvVendorTaxCode, setPvVendorTaxCode] = useState('');
  const [pvSubtotal, setPvSubtotal] = useState(15_000_000);
  const [pvVatRate, setPvVatRate] = useState<0 | 5 | 8 | 10>(8);
  const [pvVatAmountOverride, setPvVatAmountOverride] = useState<string>('');
  const [pvDeductible, setPvDeductible] = useState(true);
  const [pvCqtCode, setPvCqtCode] = useState('');
  const [pvNote, setPvNote] = useState('');

  // Settlement [22] Prior Carry Forward input
  const previousSettlement = useMemo(() => {
    const sorted = [...vatSettlements]
      .filter((s) => s.period < vatPeriodFilter)
      .sort((a, b) => b.period.localeCompare(a.period));
    return sorted[0] || null;
  }, [vatSettlements, vatPeriodFilter]);

  const [priorCarryInput, setPriorCarryInput] = useState<number>(
    previousSettlement?.nextCarryForwardVnd || 0
  );
  const [settlementNote, setSettlementNote] = useState('');

  const callApi = async (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    payload: unknown,
    okMsg: string
  ) => {
    setBusy(true);
    onFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: payload !== null ? { 'Content-Type': 'application/json' } : undefined,
        body: payload !== null ? JSON.stringify(payload) : undefined,
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        message?: string;
        importedCount?: number;
        skippedCount?: number;
        error?: string;
      }>(res);
      if (!res.ok || !data?.state) {
        onFeedback({
          kind: 'err',
          text: data?.error || errorText || 'Không thể thực hiện thao tác thuế GTGT.',
        });
        return null;
      }
      onStateChange(data.state);
      onFeedback({ kind: 'ok', text: data.message || okMsg });
      return data;
    } catch {
      onFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  // Un-invoiced active Sales Orders ready for VAT output issuance
  const uninvoicedSos = useMemo(() => {
    const invoicedCodes = new Set(
      vatInvoices.filter((v) => v.status === 'issued' && v.sourceDocCode).map((v) => v.sourceDocCode)
    );
    return salesOrders.filter(
      (so) => so.status !== 'draft' && so.status !== 'cancelled' && !invoicedCodes.has(so.code)
    );
  }, [salesOrders, vatInvoices]);

  // Period-filtered calculations for Tờ khai 01/GTGT
  const periodReport = useMemo(() => {
    const issuedOutput = vatInvoices.filter(
      (v) => v.status === 'issued' && (v.period || v.issueDate.slice(0, 7)) === vatPeriodFilter
    );
    const outputBaseVnd = issuedOutput.reduce((s, v) => s + (v.subtotalVnd || 0), 0);
    const outputVat3331 = issuedOutput.reduce((s, v) => s + (v.vatAmountVnd || 0), 0);

    const periodPurchaseAll = purchaseVatInvoices.filter(
      (p) =>
        p.status !== 'rejected' &&
        p.status !== 'cancelled' &&
        (p.period || p.invoiceDate.slice(0, 7)) === vatPeriodFilter
    );
    const inputBaseVnd = periodPurchaseAll.reduce((s, p) => s + (p.subtotalVnd || 0), 0);
    const inputVatTotal = periodPurchaseAll.reduce((s, p) => s + (p.vatAmountVnd || 0), 0);
    const deductibleList = periodPurchaseAll.filter((p) => p.deductible);
    const nonDeductibleCount = periodPurchaseAll.length - deductibleList.length;
    const inputVat1331Deductible = deductibleList.reduce((s, p) => s + (p.vatAmountVnd || 0), 0);

    const priorCarry = Math.max(0, Math.round(priorCarryInput || 0));
    const totalCredit = priorCarry + inputVat1331Deductible;
    const offsetAmountVnd = Math.min(outputVat3331, totalCredit);
    const netPayableVnd = Math.max(0, outputVat3331 - totalCredit);
    const nextCarryForwardVnd = Math.max(0, totalCredit - outputVat3331);
    const existingSettlement = vatSettlements.find((s) => s.period === vatPeriodFilter) || null;

    return {
      issuedOutput,
      outputBaseVnd,
      outputVat3331,
      periodPurchaseAll,
      inputBaseVnd,
      inputVatTotal,
      deductibleCount: deductibleList.length,
      nonDeductibleCount,
      inputVat1331Deductible,
      priorCarry,
      offsetAmountVnd,
      netPayableVnd,
      nextCarryForwardVnd,
      existingSettlement,
    };
  }, [vatInvoices, purchaseVatInvoices, vatPeriodFilter, priorCarryInput, vatSettlements]);

  // Output VAT: load all lines from selected SO (respecting actual delivered qty if already delivered)
  const handleLoadFromSo = (soCode: string) => {
    setVatSourceCode(soCode);
    const so = salesOrders.find((s) => s.code === soCode);
    if (!so) {
      setLoadedSoLines(null);
      return;
    }
    setVatBuyerName(so.customerName);
    setVatTaxCode(so.customerCode && /^\d{10,14}/.test(so.customerCode) ? so.customerCode : '0316889911');
    setVatAddress(so.deliveryAddress || 'TP. Hồ Chí Minh');
    const netBase = Math.max(1, so.subtotalVnd - so.discountVnd);
    const soTax = so.taxVnd ?? 0;
    const inferredRate =
      typeof so.vatRatePct === 'number'
        ? so.vatRatePct
        : soTax > 0
          ? Math.round((soTax / netBase) * 100)
          : 8;
    setVatRatePct(
      inferredRate === 0 || inferredRate === 5 || inferredRate === 8 || inferredRate === 10
        ? (inferredRate as 0 | 5 | 8 | 10)
        : 8
    );

    const deliveryRatio =
      so.deliveredQtyTotal &&
      so.deliveredQtyTotal > 0 &&
      so.orderedQtyTotal &&
      so.orderedQtyTotal > 0 &&
      so.deliveredQtyTotal < so.orderedQtyTotal
        ? so.deliveredQtyTotal / so.orderedQtyTotal
        : 1;

    const lines: ErpVatInvoiceLine[] = so.lines
      .filter((l) => l.qty > 0)
      .map((l) => {
        const billQty =
          deliveryRatio < 1 ? Math.max(1, Math.round(l.qty * deliveryRatio)) : l.qty;
        const netUnit = Math.round(l.unitPriceVnd * (1 - (l.discountPct || 0) / 100));
        return {
          sku: l.sku,
          description: l.productName,
          unit: l.unit,
          qty: billQty,
          unitPriceVnd: netUnit,
          subtotalVnd: Math.round(billQty * netUnit),
        };
      });
    setLoadedSoLines(lines.length > 0 ? lines : null);
    if (lines[0]) {
      setVatDesc(lines[0].description);
      setVatQty(lines[0].qty);
      setVatUnitPrice(lines[0].unitPriceVnd);
    }
  };

  const handleIssueVat = async (e: React.FormEvent) => {
    e.preventDefault();
    const payloadLines =
      loadedSoLines && loadedSoLines.length > 0
        ? loadedSoLines
        : [
            {
              sku: vatSourceCode || 'NEXO-VAT',
              description: vatDesc,
              unit: 'đơn vị',
              qty: vatQty,
              unitPriceVnd: vatUnitPrice,
            },
          ];

    const data = await callApi(
      '/api/erp/omni/vat-invoices',
      'POST',
      {
        sourceDocCode: vatSourceCode || undefined,
        sourceType: vatSourceCode ? 'sales_order' : 'manual',
        buyerName: vatBuyerName,
        buyerTaxCode: vatTaxCode,
        buyerAddress: vatAddress || 'TP. Hồ Chí Minh',
        vatRatePct,
        lines: payloadLines,
      },
      'Đã phát hành Hóa đơn Điện tử VAT đầu ra, cấp mã CQT và liên kết Sổ cái TK 3331.'
    );
    if (data) {
      setVatBuyerName('');
      setVatTaxCode('');
      setVatAddress('');
      setVatSourceCode('');
      setLoadedSoLines(null);
    }
  };

  // Input VAT: Quick-load from PO (RFQ)
  const handleLoadFromPo = (poCode: string) => {
    setPvPoCode(poCode);
    const po = rfqs.find((r) => r.code === poCode);
    if (!po) return;
    setPvVendorName(po.vendorName || '');
    const qtyForBill = po.receivedQty && po.receivedQty > 0 ? po.receivedQty : po.poQty;
    const base = Math.round(qtyForBill * po.poUnitPriceVnd);
    setPvSubtotal(base);
    setPvVatRate(8);
    setPvVatAmountOverride('');
    setPvNote(`HĐ VAT đầu vào đối chiếu đơn mua ${po.code} (${po.itemName})`);
  };

  const computedPvVat =
    pvVatAmountOverride.trim() !== ''
      ? Math.max(0, Math.round(Number(pvVatAmountOverride) || 0))
      : Math.round(pvSubtotal * (pvVatRate / 100));

  const handleAddPurchaseVat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pvVendorName.trim() || !pvNumber.trim()) return;
    const data = await callApi(
      '/api/erp/omni/purchase-vat-invoices',
      'POST',
      {
        serialNo: pvSerial.trim() || '1C26TNM',
        invoiceNumber: pvNumber.trim(),
        invoiceDate: pvIssueDate,
        period: pvIssueDate.slice(0, 7),
        vendorName: pvVendorName.trim(),
        vendorTaxCode: pvVendorTaxCode.trim() || '0000000000',
        sourcePoCode: pvPoCode || undefined,
        description: pvNote.trim() || `Hàng hóa, dịch vụ mua từ ${pvVendorName.trim()}`,
        subtotalVnd: pvSubtotal,
        vatRatePct: pvVatRate,
        vatAmountVnd: computedPvVat,
        deductible: pvDeductible,
        cqtCode: pvCqtCode.trim() || undefined,
        importSource: 'manual',
        note: pvNote.trim() || undefined,
      },
      `Đã nhập Hóa đơn Mua hàng VAT ${pvSerial}/${pvNumber} và ghi nhận thuế đầu vào TK 1331.`
    );
    if (data) {
      setPvNumber('');
      setPvPoCode('');
      setPvVendorName('');
      setPvVendorTaxCode('');
      setPvCqtCode('');
      setPvNote('');
      setPvVatAmountOverride('');
    }
  };

  // Bulk import from XML NĐ123 files
  const handleImportXmlFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const parsedItems: Array<Partial<ErpPurchaseVatInvoice>> = [];
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      const text = await f.text();
      const parsed = parseNd123PurchaseInvoiceXml(text, f.name);
      if (parsed) parsedItems.push(parsed);
    }
    e.target.value = '';
    if (parsedItems.length === 0) {
      onFeedback({
        kind: 'err',
        text: 'Không đọc được định dạng XML Hóa đơn NĐ123 hợp lệ từ file đã chọn.',
      });
      return;
    }
    await callApi(
      '/api/erp/omni/purchase-vat-invoices/bulk-import',
      'POST',
      { items: parsedItems, importSource: 'xml_nd123' },
      `Đã nhập tự động ${parsedItems.length} hóa đơn mua vào từ file XML NĐ123.`
    );
  };

  // Bulk import from Excel (.xlsx)
  const handleImportExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.parseSpreadsheetBuffer(buf);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
      e.target.value = '';
      if (rows.length === 0) {
        onFeedback({ kind: 'err', text: 'File Excel không có dòng dữ liệu nào.' });
        return;
      }
      const items = rows
        .map((r) => {
          const serialNo = String(r['Ký hiệu'] || r['serialNo'] || '1C26TNM').trim();
          const invoiceNumber = String(r['Số HĐ'] || r['Số hóa đơn'] || r['invoiceNumber'] || '').trim();
          const issueDateRaw = String(
            r['Ngày lập (YYYY-MM-DD)'] || r['Ngày lập'] || r['issueDate'] || new Date().toISOString().slice(0, 10)
          ).slice(0, 10);
          const vendorName = String(r['Nhà cung cấp'] || r['Tên NCC'] || r['vendorName'] || '').trim();
          const vendorTaxCode = String(r['MST NCC'] || r['MST'] || r['vendorTaxCode'] || '').trim();
          const sourcePoCode = String(r['Mã PO đối chiếu'] || r['Mã PO'] || r['sourcePoCode'] || '').trim();
          const subtotalVnd = Number(
            String(r['Tiền hàng chưa thuế (VNĐ)'] || r['Tiền hàng'] || r['subtotalVnd'] || 0).replace(/[^0-9.-]/g, '')
          );
          const vatRatePct = Number(r['Thuế suất (%)'] || r['vatRatePct'] || 8);
          const vatAmountRaw = Number(
            String(r['Thuế GTGT 1331 (VNĐ)'] || r['VAT'] || r['vatAmountVnd'] || 0).replace(/[^0-9.-]/g, '')
          );
          const dedRaw = String(r['Được khấu trừ (Co/Khong)'] || r['Khấu trừ'] || 'Co').toLowerCase();
          const deductible = !['khong', 'không', 'no', 'false', '0'].includes(dedRaw);
          return {
            serialNo,
            invoiceNumber,
            invoiceDate: /^\d{4}-\d{2}-\d{2}$/.test(issueDateRaw)
              ? issueDateRaw
              : new Date().toISOString().slice(0, 10),
            vendorName,
            vendorTaxCode,
            sourcePoCode: sourcePoCode || undefined,
            subtotalVnd: Math.max(0, Math.round(subtotalVnd || 0)),
            vatRatePct: [0, 5, 8, 10].includes(vatRatePct) ? vatRatePct : 8,
            vatAmountVnd: vatAmountRaw > 0 ? Math.round(vatAmountRaw) : undefined,
            deductible,
            cqtCode: String(r['Mã CQT'] || '').trim() || undefined,
            note: String(r['Ghi chú'] || '').trim() || undefined,
          };
        })
        .filter((it) => it.vendorName && it.invoiceNumber);

      if (items.length === 0) {
        onFeedback({
          kind: 'err',
          text: 'Không tìm thấy dòng hợp lệ (cần có cột "Số HĐ" và "Nhà cung cấp"). Hãy tải file mẫu Excel 1331.',
        });
        return;
      }
      await callApi(
        '/api/erp/omni/purchase-vat-invoices/bulk-import',
        'POST',
        { items, importSource: 'excel' },
        `Đã nhập bảng kê ${items.length} hóa đơn mua vào từ Excel vào sổ TK 1331.`
      );
    } catch {
      onFeedback({ kind: 'err', text: 'Không đọc được file Excel. Vui lòng kiểm tra định dạng .xlsx.' });
    }
  };

  const visibleOutputInvoices = showAllPeriods
    ? vatInvoices
    : vatInvoices.filter((v) => (v.period || v.issueDate.slice(0, 7)) === vatPeriodFilter);

  const visiblePurchaseInvoices = showAllPeriods
    ? purchaseVatInvoices
    : purchaseVatInvoices.filter((p) => (p.period || p.invoiceDate.slice(0, 7)) === vatPeriodFilter);

  return (
    <div className="space-y-4">
      {/* Shared Tax Period + Sub-Tab Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('output_vat')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              subTab === 'output_vat'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            1. Xuất HĐĐT Bán ra (3331) · {periodReport.issuedOutput.length}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('input_vat')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              subTab === 'input_vat'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            2. Nhập HĐ Mua hàng VAT (1331) · {periodReport.periodPurchaseAll.length}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settlement')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              subTab === 'settlement'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            3. Báo cáo & Quyết toán 01/GTGT
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-400">Kỳ tính thuế:</span>
          <input
            type="month"
            value={vatPeriodFilter}
            onChange={(e) => onPeriodChange(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAllPeriods}
              onChange={(e) => setShowAllPeriods(e.target.checked)}
              className="rounded border-slate-300"
            />
            Xem tất cả kỳ
          </label>
        </div>
      </div>

      {/* =================================================================== */}
      {/* SUB-TAB 1: OUTPUT VAT E-INVOICE (TK 3331)                           */}
      {/* =================================================================== */}
      {subTab === 'output_vat' && (
        <div className="space-y-4">
          {/* Un-invoiced Sales Orders Queue Banner */}
          {uninvoicedSos.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Có {uninvoicedSos.length} Đơn Bán hàng (SO) đã xác nhận / đã xuất kho chưa phát hành HĐĐT VAT:
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {uninvoicedSos.map((so) => (
                  <button
                    key={so.id}
                    type="button"
                    onClick={() => handleLoadFromSo(so.code)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      vatSourceCode === so.code
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                        : 'border-amber-300 bg-white text-slate-800 hover:bg-amber-100/70 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <span className="font-mono font-bold">{so.code}</span>
                    <span>· {so.customerName}</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                      ({fmtVnd(so.totalVnd)})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Output VAT Issuance Form */}
          <form
            onSubmit={handleIssueVat}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Phát hành Hóa đơn Điện tử VAT đầu ra (NĐ123 · Tự cấp mã CQT & liên thông TK 3331)
              </div>
              <select
                value={vatSourceCode}
                onChange={(e) => handleLoadFromSo(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">-- Nhập lẻ / Chọn từ Đơn hàng SO --</option>
                {salesOrders
                  .filter((so) => so.status !== 'cancelled')
                  .map((so) => (
                    <option key={so.id} value={so.code}>
                      {so.code} — {so.customerName} ({fmtVnd(so.totalVnd)})
                    </option>
                  ))}
              </select>
            </div>

            {loadedSoLines && loadedSoLines.length > 0 && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    Đã nạp đủ {loadedSoLines.length} dòng hàng từ đơn {vatSourceCode} (tính theo SL thực xuất/đặt, tự chống hạch toán trùng TK 3331):
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadedSoLines(null);
                      setVatSourceCode('');
                    }}
                    className="underline cursor-pointer"
                  >
                    Bỏ liên kết SO
                  </button>
                </div>
                <div className="mt-1 space-y-0.5 font-mono">
                  {loadedSoLines.map((l, i) => (
                    <div key={`${l.sku}-${i}`}>
                      {i + 1}. {l.sku} — {l.description}: {l.qty} {l.unit} × {fmtVnd(l.unitPriceVnd)} ={' '}
                      <strong>{fmtVnd(l.subtotalVnd)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1 block text-[11px] text-slate-500">Đơn vị mua hàng *</label>
                <input
                  type="text"
                  required
                  value={vatBuyerName}
                  onChange={(e) => setVatBuyerName(e.target.value)}
                  placeholder="Công ty TNHH Thương mại ABC"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-[11px] text-slate-500">Mã số thuế (MST) *</label>
                <input
                  type="text"
                  required
                  value={vatTaxCode}
                  onChange={(e) => setVatTaxCode(e.target.value)}
                  placeholder="0316889911"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-5">
                <label className="mb-1 block text-[11px] text-slate-500">Địa chỉ xuất hóa đơn</label>
                <input
                  type="text"
                  value={vatAddress}
                  onChange={(e) => setVatAddress(e.target.value)}
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              {!loadedSoLines && (
                <>
                  <div className="md:col-span-4">
                    <label className="mb-1 block text-[11px] text-slate-500">Nội dung hàng hóa / dịch vụ</label>
                    <input
                      type="text"
                      value={vatDesc}
                      onChange={(e) => setVatDesc(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500">Số lượng</label>
                    <input
                      type="number"
                      min={1}
                      value={vatQty}
                      onChange={(e) => setVatQty(Number(e.target.value) || 1)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500">Đơn giá chưa VAT</label>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={vatUnitPrice}
                      onChange={(e) => setVatUnitPrice(Number(e.target.value) || 0)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </>
              )}
              <div className={loadedSoLines ? 'md:col-span-3' : 'md:col-span-2'}>
                <label className="mb-1 block text-[11px] text-slate-500">Thuế suất GTGT</label>
                <select
                  value={vatRatePct}
                  onChange={(e) => setVatRatePct(Number(e.target.value) as 0 | 5 | 8 | 10)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={0}>0% (KCT/XK)</option>
                  <option value={5}>5%</option>
                  <option value={8}>8% (Giảm thuế)</option>
                  <option value={10}>10% (Chuẩn)</option>
                </select>
              </div>
              <div className={`flex items-end ${loadedSoLines ? 'md:col-span-3' : 'md:col-span-2'}`}>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Phát hành HĐĐT
                </button>
              </div>
            </div>
          </form>

          {/* Output VAT Invoices Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pl-3.5 font-medium">Ký hiệu / Số HĐ</th>
                  <th className="py-2.5 px-2 font-medium">Đơn vị mua / MST / CT gốc</th>
                  <th className="py-2.5 px-2 font-medium">Mã CQT & Sổ cái</th>
                  <th className="py-2.5 px-2 text-right font-medium">Trước thuế</th>
                  <th className="py-2.5 px-2 text-right font-medium">VAT (3331)</th>
                  <th className="py-2.5 px-2 text-right font-medium">Tổng cộng</th>
                  <th className="py-2.5 pr-3.5 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {visibleOutputInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-xs text-slate-400">
                      Chưa có Hóa đơn VAT đầu ra nào trong kỳ {vatPeriodFilter}.
                    </td>
                  </tr>
                ) : (
                  visibleOutputInvoices.map((inv) => {
                    const linkedSo = salesOrders.find((s) => s.code === inv.sourceDocCode);
                    return (
                      <tr key={inv.id} className={inv.status === 'cancelled' ? 'opacity-55' : ''}>
                        <td className="py-2.5 pl-3.5 font-mono">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {inv.serialNo} / {inv.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">{inv.issueDate}</div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-medium text-slate-900 dark:text-white">{inv.buyerName}</div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-500">
                            <span>MST: {inv.buyerTaxCode}</span>
                            {inv.sourceDocCode && (
                              <button
                                type="button"
                                onClick={() =>
                                  linkedSo
                                    ? openErpRecordDirect({ target: { type: 'so', id: linkedSo.id } })
                                    : onNavigateModule('sales_fmcg')
                                }
                                className="font-semibold text-sky-700 underline hover:text-sky-900 cursor-pointer dark:text-sky-400"
                              >
                                · {inv.sourceDocCode}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          <div>{inv.cqtCode}</div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={inv.status === 'cancelled' ? 'text-rose-600' : 'text-emerald-600'}
                            >
                              {inv.status === 'cancelled' ? 'Đã hủy' : 'Đã cấp mã CQT'}
                            </span>
                            {inv.journalCode && (
                              <button
                                type="button"
                                onClick={() => onNavigateModule('accounting_gl')}
                                className="text-slate-500 underline hover:text-slate-900 cursor-pointer"
                              >
                                · {inv.journalCode}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {fmtVnd(inv.subtotalVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {fmtVnd(inv.vatAmountVnd)} ({inv.vatRatePct}%)
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {fmtVnd(inv.totalVnd)}
                        </td>
                        <td className="py-2.5 pr-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => printVatInvoiceDocument(inv)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                            >
                              <Printer className="h-3 w-3" />
                              In
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadVatInvoiceXmlNd123(inv)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300 cursor-pointer whitespace-nowrap"
                            >
                              XML
                            </button>
                            {inv.status === 'issued' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  callApi(
                                    `/api/erp/omni/vat-invoices/${inv.id}/cancel`,
                                    'POST',
                                    {},
                                    `Đã hủy Hóa đơn VAT ${inv.serialNo}/${inv.invoiceNumber}.`
                                  )
                                }
                                className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 px-2 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 cursor-pointer"
                              >
                                <XCircle className="h-3 w-3" />
                                Hủy
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 2: INPUT PURCHASE VAT INVOICES (TK 1331)                    */}
      {/* =================================================================== */}
      {subTab === 'input_vat' && (
        <div className="space-y-4">
          {/* Bulk Import Bar: XML NĐ123 & Excel */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Nhập hàng loạt Hóa đơn Mua hàng VAT đầu vào (TK 1331)
              </div>
              <div className="text-[11px] text-slate-500">
                Hỗ trợ đọc trực tiếp file XML Hóa đơn điện tử NĐ123 từ Nhà cung cấp hoặc bảng kê Excel đầu vào để đưa ngay vào Quyết toán thuế.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={xmlFileInputRef}
                type="file"
                accept=".xml,application/xml,text/xml"
                multiple
                onChange={handleImportXmlFiles}
                className="hidden"
              />
              <input
                ref={excelFileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportExcelFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => xmlFileInputRef.current?.click()}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Nhập file XML NĐ123 (.xml)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => excelFileInputRef.current?.click()}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Nhập Bảng kê Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={downloadPurchaseVatExcelTemplate}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                File mẫu Excel
              </button>
            </div>
          </div>

          {/* Manual / PO-Linked Purchase VAT Form */}
          <form
            onSubmit={handleAddPurchaseVat}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Ghi nhận Hóa đơn Mua hàng VAT Đầu vào (Đối chiếu PO & Khấu trừ TK 1331)
              </div>
              <select
                value={pvPoCode}
                onChange={(e) => handleLoadFromPo(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">-- Nạp nhanh từ Đơn Mua hàng (PO) --</option>
                {rfqs.map((po) => (
                  <option key={po.id} value={po.code}>
                    {po.code} — {po.vendorName} ({po.itemName} ·{' '}
                    {fmtVnd((po.receivedQty || po.poQty) * po.poUnitPriceVnd)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12 text-xs">
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Ký hiệu HĐ *</label>
                <input
                  type="text"
                  required
                  value={pvSerial}
                  onChange={(e) => setPvSerial(e.target.value.toUpperCase())}
                  placeholder="1C26TNM"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Số Hóa đơn *</label>
                <input
                  type="text"
                  required
                  value={pvNumber}
                  onChange={(e) => setPvNumber(e.target.value)}
                  placeholder="0001825"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Ngày hóa đơn *</label>
                <input
                  type="date"
                  required
                  value={pvIssueDate}
                  onChange={(e) => setPvIssueDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="lg:col-span-4">
                <label className="mb-1 block text-[11px] text-slate-500">Nhà cung cấp *</label>
                <input
                  type="text"
                  required
                  value={pvVendorName}
                  onChange={(e) => setPvVendorName(e.target.value)}
                  placeholder="Công ty TNHH Nông sản..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">MST NCC</label>
                <input
                  type="text"
                  value={pvVendorTaxCode}
                  onChange={(e) => setPvVendorTaxCode(e.target.value)}
                  placeholder="0315228899"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="mb-1 block text-[11px] text-slate-500">Tiền hàng chưa thuế (VNĐ) *</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={pvSubtotal}
                  onChange={(e) => setPvSubtotal(Math.max(0, Number(e.target.value) || 0))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Thuế suất</label>
                <select
                  value={pvVatRate}
                  onChange={(e) => {
                    setPvVatRate(Number(e.target.value) as 0 | 5 | 8 | 10);
                    setPvVatAmountOverride('');
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={8}>8%</option>
                  <option value={10}>10%</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Tiền thuế VAT 1331</label>
                <input
                  type="number"
                  min={0}
                  value={pvVatAmountOverride !== '' ? pvVatAmountOverride : computedPvVat}
                  onChange={(e) => setPvVatAmountOverride(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs font-semibold text-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-400"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Mã CQT (nếu có)</label>
                <input
                  type="text"
                  value={pvCqtCode}
                  onChange={(e) => setPvCqtCode(e.target.value)}
                  placeholder="M1-26-..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-end lg:col-span-3">
                <button
                  type="submit"
                  disabled={busy || !pvVendorName.trim() || !pvNumber.trim()}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-white dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Lưu HĐ Đầu vào ({fmtVnd(pvSubtotal + computedPvVat)})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pvDeductible}
                  onChange={(e) => setPvDeductible(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Đủ điều kiện khấu trừ thuế GTGT đầu vào (TK 1331 · Chuyển khoản không dùng tiền mặt / đúng MST)
              </label>
              <input
                type="text"
                value={pvNote}
                onChange={(e) => setPvNote(e.target.value)}
                placeholder="Ghi chú nội dung hàng hóa mua vào..."
                className="h-8 w-64 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </form>

          {/* Input Purchase VAT Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pl-3.5 font-medium">Ký hiệu / Số HĐ</th>
                  <th className="py-2.5 px-2 font-medium">Nhà cung cấp / MST</th>
                  <th className="py-2.5 px-2 font-medium">PO & Nguồn nhập</th>
                  <th className="py-2.5 px-2 text-right font-medium">Tiền hàng</th>
                  <th className="py-2.5 px-2 text-right font-medium">VAT (1331)</th>
                  <th className="py-2.5 px-2 text-center font-medium">Khấu trừ</th>
                  <th className="py-2.5 px-2 text-center font-medium">Đối chiếu</th>
                  <th className="py-2.5 pr-3.5 text-right font-medium">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {visiblePurchaseInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-xs text-slate-400">
                      Chưa có Hóa đơn Mua hàng VAT đầu vào nào trong kỳ {vatPeriodFilter}.
                    </td>
                  </tr>
                ) : (
                  visiblePurchaseInvoices.map((pv) => {
                    const linkedPo = rfqs.find((r) => r.code === pv.sourcePoCode);
                    return (
                      <tr
                        key={pv.id}
                        className={pv.status === 'rejected' ? 'opacity-50' : ''}
                      >
                        <td className="py-2.5 pl-3.5 font-mono">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {pv.serialNo} / {pv.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">{pv.invoiceDate}</div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-medium text-slate-900 dark:text-white">{pv.vendorName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            MST: {pv.vendorTaxCode || 'Chưa nhập'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {pv.sourcePoCode ? (
                              <button
                                type="button"
                                onClick={() =>
                                  linkedPo
                                    ? openErpRecordDirect({ target: { type: 'rfq', id: linkedPo.id } })
                                    : onNavigateModule('procurement_rfq')
                                }
                                className="font-mono font-semibold text-sky-700 underline cursor-pointer dark:text-sky-400"
                              >
                                {pv.sourcePoCode}
                              </button>
                            ) : (
                              <span className="text-slate-400">HĐ Chi phí / Ngoài PO</span>
                            )}
                            <span className="text-slate-400">
                              ·{' '}
                              {pv.importSource === 'xml_nd123'
                                ? 'XML NĐ123'
                                : pv.importSource === 'excel'
                                  ? 'Excel'
                                  : 'Thủ công'}
                            </span>
                          </div>
                          {pv.journalCode && (
                            <button
                              type="button"
                              onClick={() => onNavigateModule('accounting_gl')}
                              className="font-mono text-[10.5px] text-emerald-700 underline cursor-pointer dark:text-emerald-400"
                            >
                              Sổ cái: {pv.journalCode}
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {fmtVnd(pv.subtotalVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmtVnd(pv.vatAmountVnd)} ({pv.vatRatePct}%)
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/erp/omni/purchase-vat-invoices/${pv.id}`,
                                'PATCH',
                                { deductible: !pv.deductible },
                                !pv.deductible
                                  ? `Đã bật khấu trừ TK 1331 cho HĐ ${pv.invoiceNumber}.`
                                  : `Đã chuyển HĐ ${pv.invoiceNumber} sang Không khấu trừ.`
                              )
                            }
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                              pv.deductible
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {pv.deductible ? 'Khấu trừ 1331' : 'Không KT'}
                          </button>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const nextStatus =
                                pv.status === 'verified' ? 'pending_match' : 'verified';
                              callApi(
                                `/api/erp/omni/purchase-vat-invoices/${pv.id}`,
                                'PATCH',
                                { status: nextStatus },
                                nextStatus === 'verified'
                                  ? `Đã xác nhận khớp hóa đơn đầu vào ${pv.invoiceNumber}.`
                                  : `Đã chuyển HĐ ${pv.invoiceNumber} về Chờ đối chiếu.`
                              );
                            }}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                              pv.status === 'verified'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {pv.status === 'verified' ? 'Đã khớp' : 'Chờ đối chiếu'}
                          </button>
                        </td>
                        <td className="py-2.5 pr-3.5 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/erp/omni/purchase-vat-invoices/${pv.id}`,
                                'DELETE',
                                null,
                                `Đã xóa Hóa đơn mua vào ${pv.serialNo}/${pv.invoiceNumber}.`
                              )
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-slate-700 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 3: VAT TAX DECLARATION (01/GTGT) & PERIOD SETTLEMENT        */}
      {/* =================================================================== */}
      {subTab === 'settlement' && (
        <div className="space-y-4">
          {/* Official 01/GTGT Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Landmark className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                  Tờ khai & Quyết toán Thuế GTGT Kỳ {vatPeriodFilter} (Mẫu 01/GTGT · TT80/2021)
                </div>
                <div className="text-[11px] text-slate-500">
                  Tổng hợp tự động từ {periodReport.issuedOutput.length} HĐĐT Bán ra (TK 3331) và{' '}
                  {periodReport.deductibleCount} HĐ Mua vào được khấu trừ (TK 1331).
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportVatDeclaration01GtgtExcel(state, vatPeriodFilter, periodReport.priorCarry)
                  }
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Xuất Excel 01/GTGT (3 Sheet)
                </button>
                {periodReport.existingSettlement ? (
                  <span className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đã chốt kỳ · {periodReport.existingSettlement.journalCode || 'Đã khóa sổ'}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi(
                        '/api/erp/omni/vat-settlements',
                        'POST',
                        {
                          period: vatPeriodFilter,
                          priorCarryForwardVnd: periodReport.priorCarry,
                          note: settlementNote.trim() || undefined,
                        },
                        `Đã chốt Quyết toán Thuế GTGT kỳ ${vatPeriodFilter} và hạch toán kết chuyển khấu trừ Nợ 3331 / Có 1331.`
                      )
                    }
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-white dark:text-slate-900 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Chốt Quyết toán & Kết chuyển (Nợ 3331 / Có 1331)
                  </button>
                )}
              </div>
            </div>

            {/* Prior Carry-Forward [22] Input Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5 text-xs dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Chỉ tiêu [22] Thuế GTGT còn được khấu trừ kỳ trước chuyển sang:
                </span>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  disabled={Boolean(periodReport.existingSettlement)}
                  value={priorCarryInput}
                  onChange={(e) => setPriorCarryInput(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 w-40 rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                />
                {previousSettlement && previousSettlement.nextCarryForwardVnd > 0 && (
                  <button
                    type="button"
                    onClick={() => setPriorCarryInput(previousSettlement.nextCarryForwardVnd)}
                    className="text-[11px] font-medium text-sky-700 underline cursor-pointer dark:text-sky-400"
                  >
                    Lấy từ kỳ {previousSettlement.period} ({fmtVnd(previousSettlement.nextCarryForwardVnd)})
                  </button>
                )}
              </div>
              <input
                type="text"
                value={settlementNote}
                onChange={(e) => setSettlementNote(e.target.value)}
                placeholder="Ghi chú quyết toán (tùy chọn)..."
                className="h-8 w-60 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {/* Official 01/GTGT Indicators Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/40">
                    <th className="w-20 py-2.5 pl-4 font-medium">Chỉ tiêu</th>
                    <th className="py-2.5 px-2 font-medium">Nội dung kê khai theo Thông tư 80/2021/TT-BTC</th>
                    <th className="py-2.5 px-3 text-right font-medium">Giá trị HHDV chưa thuế</th>
                    <th className="py-2.5 pr-4 text-right font-medium">Thuế GTGT (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 pl-4 font-mono font-semibold text-slate-600">[22]</td>
                    <td className="py-2.5 px-2 text-slate-800 dark:text-slate-200">
                      Thuế GTGT còn được khấu trừ kỳ trước chuyển sang
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-400">—</td>
                    <td className="py-2.5 pr-4 text-right font-mono font-semibold tabular-nums">
                      {fmtVnd(periodReport.priorCarry)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pl-4 font-mono font-semibold text-slate-600">[23]</td>
                    <td className="py-2.5 px-2 text-slate-800 dark:text-slate-200">
                      Giá trị và thuế GTGT của HHDV mua vào trong kỳ ({periodReport.periodPurchaseAll.length} hóa đơn)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {fmtVnd(periodReport.inputBaseVnd)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {fmtVnd(periodReport.inputVatTotal)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50/40 dark:bg-emerald-950/20">
                    <td className="py-2.5 pl-4 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      [25]
                    </td>
                    <td className="py-2.5 px-2 font-medium text-slate-900 dark:text-white">
                      Tổng số thuế GTGT đầu vào được khấu trừ kỳ này (TK 1331 · {periodReport.deductibleCount} HĐ hợp lệ
                      {periodReport.nonDeductibleCount > 0
                        ? `, loại trừ ${periodReport.nonDeductibleCount} HĐ không KT`
                        : ''}
                      )
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-400">—</td>
                    <td className="py-2.5 pr-4 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(periodReport.inputVat1331Deductible)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pl-4 font-mono font-semibold text-sky-700 dark:text-sky-400">[34]</td>
                    <td className="py-2.5 px-2 font-medium text-slate-900 dark:text-white">
                      Tổng doanh thu và thuế GTGT của HHDV bán ra (TK 3331 · {periodReport.issuedOutput.length} HĐĐT đã cấp mã)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {fmtVnd(periodReport.outputBaseVnd)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400">
                      {fmtVnd(periodReport.outputVat3331)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                    <td className="py-3 pl-4 font-mono font-bold text-rose-600 dark:text-rose-400">[40]</td>
                    <td className="py-3 px-2 font-semibold text-slate-900 dark:text-white">
                      Thuế GTGT còn phải nộp Ngân sách Nhà nước trong kỳ (max(0, [34] - [22] - [25]))
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[11px] text-slate-500">
                      Kết chuyển Nợ 3331 / Có 1331: {fmtVnd(periodReport.offsetAmountVnd)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {fmtVnd(periodReport.netPayableVnd)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pl-4 font-mono font-bold text-emerald-700 dark:text-emerald-400">[43]</td>
                    <td className="py-3 px-2 font-semibold text-slate-900 dark:text-white">
                      Thuế GTGT chưa khấu trừ hết chuyển sang kỳ sau
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-400">—</td>
                    <td className="py-3 pr-4 text-right font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(periodReport.nextCarryForwardVnd)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Historical Settled Periods */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
              Lịch sử Các kỳ đã Chốt Quyết toán Thuế GTGT ({vatSettlements.length} kỳ)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pl-4 font-medium">Kỳ thuế</th>
                    <th className="py-2 px-2 text-right font-medium">Kỳ trước [22]</th>
                    <th className="py-2 px-2 text-right font-medium">Khấu trừ [25]</th>
                    <th className="py-2 px-2 text-right font-medium">Đầu ra [34]</th>
                    <th className="py-2 px-2 text-right font-medium">Kết chuyển 3331/1331</th>
                    <th className="py-2 px-2 text-right font-medium">Phải nộp [40]</th>
                    <th className="py-2 px-2 text-right font-medium">Chuyển sau [43]</th>
                    <th className="py-2 pr-4 text-right font-medium">Bút toán Sổ cái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {vatSettlements.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-5 text-center text-xs text-slate-400">
                        Chưa có kỳ nào được chốt quyết toán. Bấm "Chốt Quyết toán & Kết chuyển" ở trên để ghi nhận bút toán Nợ 3331 / Có 1331.
                      </td>
                    </tr>
                  ) : (
                    vatSettlements.map((st) => (
                      <tr key={st.id}>
                        <td className="py-2.5 pl-4 font-mono font-semibold text-slate-900 dark:text-white">
                          {st.period}
                          <div className="font-sans text-[10.5px] font-normal text-slate-500">
                            {st.settledBy} · {st.settledAt.slice(0, 10)}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {fmtVnd(st.priorCarryForwardVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmtVnd(st.inputVat1331Vnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                          {fmtVnd(st.outputVat3331Vnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {fmtVnd(st.deductibleOffsetVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          {fmtVnd(st.netPayableVatVnd)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmtVnd(st.nextCarryForwardVnd)}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono">
                          {st.journalCode ? (
                            <button
                              type="button"
                              onClick={() => onNavigateModule('accounting_gl')}
                              className="font-semibold text-sky-700 underline cursor-pointer dark:text-sky-400"
                            >
                              {st.journalCode}
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
