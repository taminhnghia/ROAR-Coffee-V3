import * as XLSX from '../../lib/spreadsheetService';
import type {
  ErpPurchaseVatInvoice,
  ErpSuiteState,
  ErpVatInvoice,
} from '../types/erpTypes';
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
      <MSTTCGP>${escXml(brand.taxCode || '0318889990')}</MSTTCGP>
    </TTChung>
    <NDHDon>
      <NBan>
        <Ten>${escXml(brand.companyName || 'CÔNG TY TNHH ROAR COFFEE VIỆT NAM')}</Ten>
        <MST>${escXml(brand.taxCode || '0318889990')}</MST>
        <DChi>${escXml(brand.address || 'Số 88 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh')}</DChi>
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
 * Parses a Vietnamese NĐ123/TT78 e-Invoice XML file received from a vendor
 * into a Purchase VAT Invoice payload ready for bulk import.
 */
export function parseNd123PurchaseInvoiceXml(
  xmlText: string,
  fileName?: string
): Partial<ErpPurchaseVatInvoice> | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror')) return null;

    const readTag = (parent: ParentNode | null, tag: string): string => {
      if (!parent) return '';
      const el = parent.querySelector(tag);
      return el?.textContent?.trim() || '';
    };

    const ttChung = doc.querySelector('TTChung') || doc;
    const nBan = doc.querySelector('NBan');
    const tToan = doc.querySelector('TToan') || doc;

    const serialNo = readTag(ttChung, 'KHHDon') || '1C26TAA';
    const invoiceNumber =
      readTag(ttChung, 'SHDon') ||
      (fileName || '').replace(/[^0-9]/g, '').slice(-7).padStart(7, '0') ||
      '0000001';
    const rawDate = readTag(ttChung, 'NLap');
    const issueDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate)
      ? rawDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const vendorName =
      readTag(nBan, 'Ten') ||
      readTag(doc, 'Ten') ||
      `NCC từ XML ${fileName || invoiceNumber}`;
    const vendorTaxCode = readTag(nBan, 'MST') || '';
    const vendorAddress = readTag(nBan, 'DChi') || '';
    const cqtCode = readTag(doc, 'MCCQT') || undefined;

    const subtotalVnd = Math.round(
      Number(readTag(tToan, 'TgTCThue').replace(/[^0-9.-]/g, '')) || 0
    );
    const vatAmountVnd = Math.round(
      Number(readTag(tToan, 'TgTThue').replace(/[^0-9.-]/g, '')) || 0
    );
    const rawRate = readTag(tToan, 'TSuat') || readTag(doc, 'TSuat');
    const parsedRate = Number(rawRate.replace(/[^0-9.]/g, ''));
    const inferredRate =
      parsedRate === 0 || parsedRate === 5 || parsedRate === 8 || parsedRate === 10
        ? (parsedRate as 0 | 5 | 8 | 10)
        : subtotalVnd > 0
          ? ((Math.round((vatAmountVnd / subtotalVnd) * 100) <= 2
              ? 0
              : Math.round((vatAmountVnd / subtotalVnd) * 100) <= 6
                ? 5
                : Math.round((vatAmountVnd / subtotalVnd) * 100) <= 9
                  ? 8
                  : 10) as 0 | 5 | 8 | 10)
          : 8;

    const firstDesc = readTag(doc.querySelector('HHDVu'), 'THHDVu');

    return {
      serialNo,
      invoiceNumber,
      invoiceDate: issueDate,
      period: issueDate.slice(0, 7),
      vendorName,
      vendorTaxCode,
      vendorAddress,
      cqtCode,
      description: firstDesc || `Hàng hóa dịch vụ từ XML ${fileName || invoiceNumber}`,
      subtotalVnd,
      vatRatePct: inferredRate,
      vatAmountVnd: vatAmountVnd || Math.round(subtotalVnd * (inferredRate / 100)),
      totalVnd: subtotalVnd + (vatAmountVnd || Math.round(subtotalVnd * (inferredRate / 100))),
      deductible: true,
      status: 'pending_match',
      importSource: 'xml_nd123',
      note: firstDesc ? `XML NĐ123: ${firstDesc}` : `Nhập từ file ${fileName || 'XML NĐ123'}`,
    };
  } catch {
    return null;
  }
}

/**
 * Downloads a sample Excel workbook for bulk importing Purchase VAT Invoices (TK 1331).
 */
export function downloadPurchaseVatExcelTemplate(): void {
  const sampleRows = [
    {
      'Ký hiệu': '1C26TNM',
      'Số HĐ': '0001825',
      'Ngày lập (YYYY-MM-DD)': new Date().toISOString().slice(0, 10),
      'Nhà cung cấp': 'Công ty TNHH Nông sản Cao Nguyên',
      'MST NCC': '0315228899',
      'Mã PO đối chiếu': 'RFQ-2026-001',
      'Tiền hàng chưa thuế (VNĐ)': 25000000,
      'Thuế suất (%)': 8,
      'Thuế GTGT 1331 (VNĐ)': 2000000,
      'Được khấu trừ (Co/Khong)': 'Co',
      'Mã CQT': 'M1-26-0001825',
      'Ghi chú': 'Hạt cà phê rang xay nguyên liệu',
    },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRows), 'HoaDon_MuaVao_1331');
  XLSX.writeFile(wb, 'ROAR_Coffee_Mau_Nhap_HoaDon_MuaHang_VAT_1331.xlsx');
}

/**
 * Exports VAT Declaration Form 01/GTGT (Circular 80/2021/TT-BTC) + Output (01-1) & Input (01-2)
 * Schedules as a multi-sheet Excel workbook ready for HTKK import.
 */
export function exportVatDeclaration01GtgtExcel(
  state: ErpSuiteState,
  period?: string,
  priorCarryForwardVnd = 0
): void {
  const activePeriod = period || new Date().toISOString().slice(0, 7);
  const brand = loadPrintBrandConfig();

  const outputRows: Array<Record<string, unknown>> = [];
  let outputBaseVnd = 0;
  let outputVatVnd = 0;

  const periodIssuedVat = (state.vatInvoices || []).filter(
    (inv) => inv.status === 'issued' && (inv.period || inv.issueDate.slice(0, 7)) === activePeriod
  );

  for (const inv of periodIssuedVat) {
    outputBaseVnd += inv.subtotalVnd || 0;
    outputVatVnd += inv.vatAmountVnd || 0;
    outputRows.push({
      'Ký hiệu': inv.serialNo || '1C26TNX',
      'Số HĐ': inv.invoiceNumber,
      'Ngày lập': (inv.issueDate || inv.createdAt || '').slice(0, 10),
      'Chứng từ gốc': inv.sourceDocCode || '',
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
    if (so.createdAt.slice(0, 7) !== activePeriod) continue;
    const hasVatInv = (state.vatInvoices || []).some(
      (v) => v.status === 'issued' && v.sourceDocCode === so.code
    );
    if (hasVatInv) continue;
    const base = Math.max(0, so.subtotalVnd - so.discountVnd);
    const vat = so.taxVnd || Math.round(base * 0.08);
    outputRows.push({
      'Ký hiệu': 'CHUA-PHAT-HANH',
      'Số HĐ': so.code,
      'Ngày lập': so.createdAt.slice(0, 10),
      'Chứng từ gốc': so.code,
      'Tên người mua': so.customerName,
      'MST người mua': so.customerCode || '',
      'Doanh số chưa thuế (VNĐ)': Math.round(base),
      'Thuế suất (%)': base > 0 ? Math.round((vat / base) * 100) : 8,
      'Thuế GTGT đầu ra (TK 3331)': Math.round(vat),
      'Tổng thanh toán': Math.round(so.totalVnd),
      'Mã CQT (NĐ123)': 'Chưa xuất HĐĐT (cảnh báo)',
    });
  }

  const inputRows: Array<Record<string, unknown>> = [];
  let inputBaseVnd = 0;
  let totalInputVatVnd = 0;
  let deductibleInputVatVnd = 0;

  const periodPurchaseVats = (state.purchaseVatInvoices || []).filter(
    (p) => p.status !== 'rejected' && p.status !== 'cancelled' && (p.period || p.invoiceDate.slice(0, 7)) === activePeriod
  );

  for (const pv of periodPurchaseVats) {
    inputBaseVnd += pv.subtotalVnd || 0;
    totalInputVatVnd += pv.vatAmountVnd || 0;
    if (pv.deductible) {
      deductibleInputVatVnd += pv.vatAmountVnd || 0;
    }
    inputRows.push({
      'Ký hiệu': pv.serialNo,
      'Số HĐ': pv.invoiceNumber,
      'Ngày lập': pv.invoiceDate,
      'Nhà cung cấp': pv.vendorName,
      'MST NCC': pv.vendorTaxCode || '',
      'Mã PO đối chiếu': pv.sourcePoCode || '',
      'Giá trị HHDV mua vào chưa thuế': Math.round(pv.subtotalVnd || 0),
      'Thuế suất (%)': pv.vatRatePct ?? 8,
      'Thuế GTGT đầu vào (TK 1331)': Math.round(pv.vatAmountVnd || 0),
      'Được khấu trừ': pv.deductible ? 'Có' : 'Không',
      'Tổng tiền thanh toán': Math.round(pv.totalVnd || 0),
      'Nguồn nhập':
        pv.importSource === 'xml_nd123'
          ? 'XML NĐ123'
          : pv.importSource === 'excel'
            ? 'Excel'
            : 'Thủ công / PO',
      'Trạng thái đối chiếu': pv.status === 'verified' ? 'Đã khớp PO' : 'Chờ đối chiếu',
    });
  }

  const priorCarry = Math.max(0, Math.round(priorCarryForwardVnd || 0));
  const totalDeductible = priorCarry + deductibleInputVatVnd;
  const netPayableVat = Math.max(0, outputVatVnd - totalDeductible);
  const carryForwardVat = Math.max(0, totalDeductible - outputVatVnd);

  const summarySheetRows = [
    {
      'Mã chỉ tiêu': 'THÔNG TIN',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': `Người nộp thuế: ${brand.companyName || 'CÔNG TY TNHH ROAR COFFEE VIỆT NAM'} · MST: ${brand.taxCode || '0318889990'} · Kỳ tính thuế: ${activePeriod}`,
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': '',
    },
    {
      'Mã chỉ tiêu': '[22]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Thuế GTGT còn được khấu trừ kỳ trước chuyển sang',
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': priorCarry,
    },
    {
      'Mã chỉ tiêu': '[23]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Giá trị và thuế GTGT của hàng hóa, dịch vụ mua vào trong kỳ',
      'Giá trị HHDV (VNĐ)': Math.round(inputBaseVnd),
      'Thuế GTGT (VNĐ)': Math.round(totalInputVatVnd),
    },
    {
      'Mã chỉ tiêu': '[25]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Tổng số thuế GTGT được khấu trừ kỳ này (TK 1331 hợp lệ)',
      'Giá trị HHDV (VNĐ)': '',
      'Thuế GTGT (VNĐ)': Math.round(deductibleInputVatVnd),
    },
    {
      'Mã chỉ tiêu': '[34]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Tổng doanh thu và thuế GTGT của HHDV bán ra (TK 3331 đã phát hành)',
      'Giá trị HHDV (VNĐ)': Math.round(outputBaseVnd),
      'Thuế GTGT (VNĐ)': Math.round(outputVatVnd),
    },
    {
      'Mã chỉ tiêu': '[40]',
      'Nội dung chỉ tiêu (Mẫu 01/GTGT - TT80/2021)': 'Thuế GTGT còn phải nộp trong kỳ ([34] - [22] - [25])',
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
    XLSX.utils.json_to_sheet(outputRows.length > 0 ? outputRows : [{ 'Ghi chú': 'Chưa có hóa đơn bán ra trong kỳ' }]),
    'BangKe_BanRa_3331'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(inputRows.length > 0 ? inputRows : [{ 'Ghi chú': 'Chưa có hóa đơn mua vào trong kỳ' }]),
    'BangKe_MuaVao_1331'
  );
  XLSX.writeFile(wb, `ROAR_Coffee_QuyetToan_01GTGT_${activePeriod}.xlsx`);
}
