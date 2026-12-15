import * as XLSX from 'xlsx';
import type { ErpSuiteState, ErpVatInvoice } from '../types/erpTypes';
import { loadPrintBrandConfig } from './erpPrintConfig';

function escXml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates and downloads a Vietnamese E-Invoice XML document compliant with
 * Decree 123/2020/ND-CP & Circular 78/2021/TT-BTC structure (<HDon><DLHDon>).
 */
export function downloadVatInvoiceXmlNd123(inv: ErpVatInvoice): void {
  const brand = loadPrintBrandConfig();
  const serial = inv.serialNo || '1C26TNX';
  const formNo = '1';
  const invoiceNo =
    inv.invoiceNumber || inv.id.replace(/[^0-9]/g, '').slice(-7).padStart(7, '0');
  const issueDate = (inv.issueDate || inv.createdAt || new Date().toISOString()).slice(0, 10);
  const vatRate = inv.vatRatePct ?? 8;

  const linesXml =
    inv.lines && inv.lines.length > 0
      ? inv.lines
          .map(
            (l, idx) => `        <HHDVu>
          <TChat>1</TChat>
          <STT>${idx + 1}</STT>
          <MHHDVu>${escXml(l.sku || `SP-${idx + 1}`)}</MHHDVu>
          <THHDVu>${escXml(l.description)}</THHDVu>
          <DVTinh>${escXml(l.unit || 'Cái')}</DVTinh>
          <SLuong>${l.qty}</SLuong>
          <DGia>${Math.round(l.unitPriceVnd || 0)}</DGia>
          <ThTien>${Math.round(l.subtotalVnd || 0)}</ThTien>
          <TSuat>${vatRate}%</TSuat>
        </HHDVu>`
          )
          .join('\n')
      : `        <HHDVu>
          <TChat>1</TChat>
          <STT>1</STT>
          <MHHDVu>${escXml(inv.sourceDocCode || invoiceNo)}</MHHDVu>
          <THHDVu>Hàng hóa / Dịch vụ theo chứng từ ${escXml(inv.sourceDocCode || invoiceNo)}</THHDVu>
          <DVTinh>Gói</DVTinh>
          <SLuong>1</SLuong>
          <DGia>${Math.round(inv.subtotalVnd || 0)}</DGia>
          <ThTien>${Math.round(inv.subtotalVnd || 0)}</ThTien>
          <TSuat>${vatRate}%</TSuat>
        </HHDVu>`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<HDon>
  <DLHDon Id="ID-${escXml(serial)}-${escXml(invoiceNo)}">
    <TTChung>
      <PBan>2.0.1</PBan>
      <THDon>HÓA ĐƠN GIÁ TRỊ GIA TĂNG</THDon>
      <KHMSHDon>${escXml(formNo)}</KHMSHDon>
      <KHHDon>${escXml(serial)}</KHHDon>
      <SHDon>${escXml(invoiceNo)}</SHDon>
      <NLap>${escXml(issueDate)}</NLap>
      <DVTTe>VND</DVTTe>
      <TGia>1</TGia>
      <HTTToan>TM/CK</HTTToan>
      <MSTTCGP>${escXml(brand.taxCode || '0316889922')}</MSTTCGP>
    </TTChung>
    <NDHDon>
      <NBan>
        <Ten>${escXml(brand.companyName || 'NEXO ENTERPRISE JSC')}</Ten>
        <MST>${escXml(brand.taxCode || '0316889922')}</MST>
        <DChi>${escXml(brand.address || 'TP. Hồ Chí Minh, Việt Nam')}</DChi>
        <SDThoai>${escXml(brand.phone || '')}</SDThoai>
      </NBan>
      <NMua>
        <Ten>${escXml(inv.buyerName)}</Ten>
        <MST>${escXml(inv.buyerTaxCode || '')}</MST>
        <DChi>${escXml(inv.buyerAddress || '')}</DChi>
        <DCTDTu>${escXml(inv.buyerEmail || '')}</DCTDTu>
      </NMua>
      <DSHHDVu>
${linesXml}
      </DSHHDVu>
      <TToan>
        <THTTLTSuat>
          <LTSuat>
            <TSuat>${vatRate}%</TSuat>
            <ThTien>${Math.round(inv.subtotalVnd || 0)}</ThTien>
            <TThue>${Math.round(inv.vatAmountVnd || 0)}</TThue>
          </LTSuat>
        </THTTLTSuat>
        <TgTCThue>${Math.round(inv.subtotalVnd || 0)}</TgTCThue>
        <TgTThue>${Math.round(inv.vatAmountVnd || 0)}</TgTThue>
        <TgTTTBSo>${Math.round(inv.totalVnd || 0)}</TgTTTBSo>
      </TToan>
    </NDHDon>
  </DLHDon>
  <MCCQT>${escXml(inv.cqtCode || `M1-26-${invoiceNo}`)}</MCCQT>
</HDon>`;

  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HDDT_ND123_${serial}_${invoiceNo}_${issueDate}.xml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports VAT Declaration Form 01/GTGT (Circular 80/2021/TT-BTC) + Output (01-1) & Input (01-2)
 * Schedules as a multi-sheet Excel workbook ready for HTKK import.
 */
export function exportVatDeclaration01GtgtExcel(state: ErpSuiteState, period?: string): void {
  const activePeriod = period || new Date().toISOString().slice(0, 7);
  const brand = loadPrintBrandConfig();

  const outputRows: Array<Record<string, unknown>> = [];
  let outputBaseVnd = 0;
  let outputVatVnd = 0;

  for (const inv of state.vatInvoices || []) {
    if (inv.status === 'cancelled') continue;
    outputBaseVnd += inv.subtotalVnd || 0;
    outputVatVnd += inv.vatAmountVnd || 0;
    outputRows.push({
      'Ký hiệu': inv.serialNo || '1C26TNX',
      'Số HĐ': inv.invoiceNumber,
      'Ngày lập': (inv.issueDate || inv.createdAt || '').slice(0, 10),
      'Tên người mua': inv.buyerName,
      'MST người mua': inv.buyerTaxCode || '',
      'Doanh số chưa thuế (VNĐ)': Math.round(inv.subtotalVnd || 0),
      'Thuế suất (%)': inv.vatRatePct ?? 8,
      'Thuế GTGT đầu ra (TK 3331)': Math.round(inv.vatAmountVnd || 0),
      'Tổng thanh toán': Math.round(inv.totalVnd || 0),
      'Mã CQT (NĐ123)': inv.cqtCode || 'Chờ cấp mã',
    });
  }

  for (const so of state.salesOrders || []) {
    if (so.status === 'draft' || so.status === 'cancelled') continue;
    const hasVatInv = (state.vatInvoices || []).some((v) => v.sourceDocCode === so.code);
    if (hasVatInv) continue;
    const base = Math.max(0, so.subtotalVnd - so.discountVnd);
    const vat = so.taxVnd || Math.round(base * 0.08);
    outputBaseVnd += base;
    outputVatVnd += vat;
    outputRows.push({
      'Ký hiệu': 'CHUA-PHAT-HANH',
      'Số HĐ': so.code,
      'Ngày lập': so.createdAt.slice(0, 10),
      'Tên người mua': so.customerName,
      'MST người mua': '',
      'Doanh số chưa thuế (VNĐ)': Math.round(base),
      'Thuế suất (%)': base > 0 ? Math.round((vat / base) * 100) : 8,
      'Thuế GTGT đầu ra (TK 3331)': Math.round(vat),
      'Tổng thanh toán': Math.round(so.totalVnd),
      'Mã CQT (NĐ123)': 'Cần xuất HĐĐT',
    });
  }

  const inputRows: Array<Record<string, unknown>> = [];
  let inputBaseVnd = 0;
  let inputVatVnd = 0;
  for (const po of state.rfqs || []) {
    if (po.status !== 'received' && po.status !== 'matched_paid') continue;
    const base = po.poQty * po.poUnitPriceVnd;
    const vatRate = 8;
    const vat = Math.round(base * (vatRate / 100));
    inputBaseVnd += base;
    inputVatVnd += vat;
    inputRows.push({
      'Số PO / Chứng từ': po.code,
      'Ngày nhập': (po.expectedDate || po.createdAt || '').slice(0, 10),
      'Nhà cung cấp': po.vendorName || 'Nhà cung cấp',
      'Giá trị HHDV mua vào chưa thuế': Math.round(base),
      'Thuế suất (%)': vatRate,
      'Thuế GTGT đầu vào được khấu trừ (TK 1331)': Math.round(vat),
      'Tổng tiền thanh toán': Math.round(base + vat),
    });
  }

  const netPayableVat = Math.max(0, outputVatVnd - inputVatVnd);
  const carryForwardVat = Math.max(0, inputVatVnd - outputVatVnd);

  const summarySheetRows = [
    {
      'Mã chỉ tiêu': 'THÔNG TIN',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': `Người nộp thuế: ${brand.companyName || 'NEXO ENTERPRISE'} · MST: ${brand.taxCode || '0316889922'} · Kỳ: ${activePeriod}`,
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': '',
    },
    {
      'Mã chỉ tiêu': '[23]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Giá trị và thuế GTGT của hàng hóa, dịch vụ mua vào',
      'Giá trị HHDV (VNĐ)': Math.round(inputBaseVnd),
      'Thuế GTGT (VNĐ)': Math.round(inputVatVnd),
    },
    {
      'Mã chỉ tiêu': '[25]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Tổng số thuế GTGT được khấu trừ kỳ này (TK 1331)',
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': Math.round(inputVatVnd),
    },
    {
      'Mã chỉ tiêu': '[34]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Tổng doanh thu và thuế GTGT của HHDV bán ra (TK 3331)',
      'Giá trị HHDV (VNĐ)': Math.round(outputBaseVnd),
      'Thuế GTGT (VNĐ)': Math.round(outputVatVnd),
    },
    {
      'Mã chỉ tiêu': '[40]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Thuế GTGT còn phải nộp trong kỳ ([34] - [25])',
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': Math.round(netPayableVat),
    },
    {
      'Mã chỉ tiêu': '[43]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Thuế GTGT còn được khấu trừ chuyển kỳ sau',
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': Math.round(carryForwardVat),
    },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summarySheetRows), 'ToKhai_01_GTGT');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(outputRows.length > 0 ? outputRows : [{ 'Ghi chú': 'Chưa có hóa đơn bán ra' }]),
    'BangKe_BanRa_3331'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(inputRows.length > 0 ? inputRows : [{ 'Ghi chú': 'Chưa có hóa đơn mua vào' }]),
    'BangKe_MuaVao_1331'
  );
  XLSX.writeFile(wb, `NEXO_ToKhai_01GTGT_${activePeriod}.xlsx`);
}
