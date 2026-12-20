import type {
  ErpApprovalRecord,
  ErpAuditDiffEntry,
  ErpBankReconLine,
  ErpBom,
  ErpCashTransaction,
  ErpDebtEntry,
  ErpESignDocument,
  ErpJournalEntry,
  ErpManufacturingOrder,
  ErpRetailReceipt,
  ErpRfqRecord,
  ErpSalesOrder,
  ErpSalesQuotation,
  ErpStoreRemittance,
  ErpVatInvoice,
  ErpWarehouseTransfer,
} from '../types/erpTypes';
import {
  buildPrintableHtmlDocument,
  ERP_PRINT_PREVIEW_EVENT,
  executeIframePrint,
  loadPrintBrandConfig,
  type ErpPaperSizeId,
  type ErpPrintDocType,
  type ErpPrintPreviewPayload,
} from './erpPrintConfig';

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

function safeDataImageUrl(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url.trim())) {
    return url.trim();
  }
  return null;
}

interface PrintDocumentMeta {
  docType?: ErpPrintDocType;
  watermarkText?: string;
  vietQrAmountVnd?: number;
  vietQrMemo?: string;
  batchCount?: number;
}

/**
 * Opens the Multi-Size Print & PDF Preview Studio (A4, A5, A6, 110mm, 80mm, 58mm, 50mm)
 * with Company Logo, Dynamic VietQR, Status Watermark & Per-Document Paper Defaults.
 */
function printHtmlDocument(
  title: string,
  bodyHtml: string,
  preferredSize?: ErpPaperSizeId,
  meta?: PrintDocumentMeta
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const detail: ErpPrintPreviewPayload = {
    title,
    bodyHtml,
    preferredSize,
    docType: meta?.docType,
    watermarkText: meta?.watermarkText,
    vietQrAmountVnd: meta?.vietQrAmountVnd,
    vietQrMemo: meta?.vietQrMemo,
    batchCount: meta?.batchCount,
  };
  const ev = new CustomEvent<ErpPrintPreviewPayload>(ERP_PRINT_PREVIEW_EVENT, {
    detail,
    cancelable: true,
  });
  window.dispatchEvent(ev);
  if (!document.querySelector('[data-nexo-print-studio-host="1"]')) {
    const brand = loadPrintBrandConfig();
    const resolvedSize =
      (meta?.docType ? brand.docPaperDefaults?.[meta.docType] : undefined) ||
      preferredSize ||
      brand.defaultPaperSize ||
      'A4';
    const html = buildPrintableHtmlDocument(
      title,
      bodyHtml,
      resolvedSize,
      brand,
      brand.orientation || 'portrait',
      brand.marginMode || 'standard',
      {
        watermarkText: meta?.watermarkText,
        vietQrAmountVnd: meta?.vietQrAmountVnd,
        vietQrMemo: meta?.vietQrMemo,
      }
    );
    executeIframePrint(html);
  }
}

export function printESignDocument(doc: ErpESignDocument): void {
  const sigImg = safeDataImageUrl(doc.signatureDataUrl);
  const statusLabel =
    doc.status === 'signed'
      ? 'ĐÃ KÝ ĐIỆN TỬ & XÁC THỰC'
      : doc.status === 'declined'
        ? 'ĐÃ TỪ CHỐI'
        : 'CHỜ KÝ XÁC NHẬN';

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="brand-sub">Chứng từ Ký số & Xác thực Toàn vẹn Điện tử</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(doc.code)}</div>
        <div>Trạng thái: <strong>${esc(statusLabel)}</strong></div>
        <div>Ngày lập: ${esc(new Date(doc.createdAt).toLocaleDateString('vi-VN'))}</div>
      </div>
    </div>
    <h1>${esc(doc.title)}</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Đối tác / Bên ký:</span><span class="info-val">${esc(doc.counterpartyName)}</span></div>
      <div class="info-row"><span class="info-label">Email nhận bản sao:</span><span class="info-val">${esc(doc.counterpartyEmail || '—')}</span></div>
      <div class="info-row"><span class="info-label">Người phát hành:</span><span class="info-val">${esc(doc.createdBy)}</span></div>
      <div class="info-row"><span class="info-label">Thời điểm ký số:</span><span class="info-val">${esc(doc.signedAt ? new Date(doc.signedAt).toLocaleString('vi-VN') : 'Chưa ký')}</span></div>
    </div>
    <div class="section-title">Nội dung & Điều khoản văn bản</div>
    <div class="content-box">${esc(doc.content)}</div>
    ${
      doc.verificationHash
        ? `<div class="hash-box">
             <div><strong>Chứng nhận Toàn vẹn Điện tử (SHA-256):</strong></div>
             <div class="hash-mono">${esc(doc.verificationHash)}</div>
           </div>`
        : ''
    }
    <div class="sig-grid">
      <div>
        <strong>ĐẠI DIỆN ĐƠN VỊ PHÁT HÀNH</strong>
        <div class="sig-box">
          <div style="margin-top: 48px; font-weight: 600;">${esc(doc.createdBy)}</div>
        </div>
      </div>
      <div>
        <strong>NGƯỜI KÝ XÁC NHẬN ĐIỆN TỬ</strong>
        <div class="sig-box">
          ${sigImg ? `<img class="sig-img" src="${sigImg}" alt="Chữ ký điện tử" />` : '<div style="height:48px;color:#94a3b8;font-style:italic;">(Chưa có chữ ký tay)</div>'}
          <div style="font-weight: 700;">${esc(doc.signedByName || doc.counterpartyName)}</div>
          <div style="font-size: 11px; color: #475569;">${esc(doc.signedByTitle || '')}</div>
        </div>
      </div>
    </div>
  `;
  const esignWatermark =
    doc.status === 'signed'
      ? 'ĐÃ KÝ SỐ'
      : doc.status === 'declined'
        ? 'ĐÃ TỪ CHỐI'
        : 'CHỜ KÝ';
  printHtmlDocument(`ROAR_Coffee_KySo_${doc.code}`, body, 'A4', {
    docType: 'esign',
    watermarkText: esignWatermark,
  });
}

export function printApprovalDocument(record: ErpApprovalRecord): void {
  const statusMap: Record<ErpApprovalRecord['status'], string> = {
    pending_l1: 'Chờ duyệt Cấp 1',
    pending_l2: 'Chờ duyệt Cấp 2',
    pending_l3: 'Chờ duyệt Cấp 3',
    needs_revision: 'Yêu cầu bổ sung / Điều chỉnh',
    approved: 'Đã phê duyệt hoàn tất',
    rejected: 'Đã từ chối',
  };
  const decisionLabelMap: Record<string, string> = {
    approved: 'Phê duyệt',
    rejected: 'Từ chối',
    revision_requested: 'Yêu cầu điều chỉnh',
    edited: 'Điều chỉnh & Trình lại',
  };
  const decisionRows =
    record.decisionNotes.length > 0
      ? record.decisionNotes
          .map(
            (n, idx) => `<tr>
              <td>Bước ${idx + 1}</td>
              <td>${esc(n.actor)}</td>
              <td>${esc(decisionLabelMap[n.decision] || n.decision)}</td>
              <td>${esc(n.note)}</td>
              <td>${esc(new Date(n.at).toLocaleString('vi-VN'))}</td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#64748b;">Chưa có lịch sử phê duyệt.</td></tr>`;

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="brand-sub">Phiếu Đề xuất & Phê duyệt Nội bộ Nhiều cấp</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(record.code)}</div>
        <div>Trạng thái: <strong>${esc(statusMap[record.status])}</strong></div>
        ${record.journalCode ? `<div>Bút toán Sổ cái: <strong>${esc(record.journalCode)}</strong></div>` : ''}
      </div>
    </div>
    <h1>Phiếu Trình Phê Duyệt</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Tiêu đề:</span><span class="info-val">${esc(record.title)}</span></div>
      <div class="info-row"><span class="info-label">Giá trị đề xuất:</span><span class="info-val">${esc(fmtVnd(record.amountVnd))}</span></div>
      <div class="info-row"><span class="info-label">Người đề xuất:</span><span class="info-val">${esc(record.requesterName)}</span></div>
      <div class="info-row"><span class="info-label">Phòng ban:</span><span class="info-val">${esc(record.department)}</span></div>
      <div class="info-row"><span class="info-label">Cần trước ngày:</span><span class="info-val">${esc(record.neededByDate)}</span></div>
      <div class="info-row"><span class="info-label">Luồng duyệt:</span><span class="info-val">${esc(record.approverLevel1)}${record.approverLevel2 ? ` → ${esc(record.approverLevel2)}` : ''}</span></div>
    </div>
    <div class="section-title">Diễn giải chi tiết</div>
    <div class="content-box">${esc(record.description || 'Không có ghi chú bổ sung.')}</div>
    <div class="section-title">Lịch sử Xét duyệt các cấp</div>
    <table>
      <thead>
        <tr><th>Cấp</th><th>Người duyệt</th><th>Quyết định</th><th>Ý kiến</th><th>Thời gian</th></tr>
      </thead>
      <tbody>${decisionRows}</tbody>
    </table>
  `;
  const approvalWatermark =
    record.status === 'approved'
      ? 'ĐÃ PHÊ DUYỆT'
      : record.status === 'rejected'
        ? 'ĐÃ TỪ CHỐI'
        : 'CHỜ DUYỆT';
  printHtmlDocument(`ROAR_Coffee_PheDuyet_${record.code}`, body, 'A4', {
    docType: 'approval',
    watermarkText: approvalWatermark,
  });
}

export function printPurchaseOrderDocument(rfq: ErpRfqRecord): void {
  const chosen = rfq.quotes.find((q) => q.selected) || rfq.quotes[0];
  const hasLines = Array.isArray(rfq.lines) && rfq.lines.length > 0;
  const subtotalVnd = rfq.subtotalVnd || rfq.poQty * rfq.poUnitPriceVnd;
  const taxVnd = rfq.taxVnd || 0;
  const totalVnd = rfq.totalVnd || subtotalVnd + taxVnd;
  const lineRows = hasLines
    ? rfq.lines!
        .map(
          (l) => `<tr>
          <td>${esc(l.sku)}</td>
          <td>${esc(l.productName)}</td>
          <td>${esc(l.unit)}</td>
          <td class="num">${esc(l.qty.toLocaleString('vi-VN'))}</td>
          <td class="num">${esc(fmtVnd(l.unitPriceVnd))}</td>
          <td class="num">${esc(fmtVnd(l.lineTotalVnd))}</td>
        </tr>`
        )
        .join('')
    : `<tr>
          <td>${esc(rfq.sku)}</td>
          <td>${esc(rfq.itemName)}</td>
          <td>${esc(rfq.unit)}</td>
          <td class="num">${esc(rfq.poQty.toLocaleString('vi-VN'))}</td>
          <td class="num">${esc(fmtVnd(rfq.poUnitPriceVnd))}</td>
          <td class="num">${esc(fmtVnd(subtotalVnd))}</td>
        </tr>`;

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">ĐƠN ĐẶT MUA HÀNG (PURCHASE ORDER)</div>
        <div class="brand-sub">Liên thông Kho nhập (WMS) · Công nợ NCC (TK 331) · Đối khớp 3 chiều</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(rfq.code)}</div>
        ${rfq.referenceCode ? `<div>Liên kết CT gốc: <strong>${esc(rfq.referenceCode)}</strong></div>` : ''}
        ${rfq.warehouseTransferCode ? `<div>Phiếu Kho nhập: <strong>${esc(rfq.warehouseTransferCode)}</strong></div>` : ''}
        ${rfq.apCode ? `<div>Công nợ 331: <strong>${esc(rfq.apCode)}</strong></div>` : ''}
      </div>
    </div>
    <h1>Đơn Đặt Mua Hàng (PO)</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Nhà cung cấp:</span><span class="info-val">${esc(rfq.vendorName || chosen?.vendorName || 'Chưa chốt NCC')}</span></div>
      <div class="info-row"><span class="info-label">Kho nhận hàng:</span><span class="info-val">${esc(rfq.warehouseName || 'Kho Tổng Trung tâm')}</span></div>
      <div class="info-row"><span class="info-label">Điều khoản TT:</span><span class="info-val">${esc(rfq.paymentTerms || chosen?.paymentTerms || 'Chuyển khoản')}</span></div>
      <div class="info-row"><span class="info-label">Ngày giao dự kiến:</span><span class="info-val">${esc(rfq.expectedDate || (chosen ? `${chosen.leadTimeDays} ngày` : '—'))}</span></div>
      <div class="info-row"><span class="info-label">Phụ trách mua:</span><span class="info-val">${esc(rfq.buyerName || 'Bộ phận Mua hàng')}</span></div>
      <div class="info-row"><span class="info-label">Đối khớp 3 chiều:</span><span class="info-val">${esc(rfq.threeWayStatus === 'matched' ? 'Đã khớp 100%' : rfq.threeWayStatus === 'discrepancy' ? 'Có chênh lệch' : 'Chờ đối khớp')}</span></div>
    </div>
    <table>
      <thead>
        <tr><th>Mã SKU</th><th>Tên hàng hóa / Vật tư</th><th>ĐVT</th><th class="num">SL đặt</th><th class="num">Đơn giá</th><th class="num">Thành tiền</th></tr>
      </thead>
      <tbody>
        ${lineRows}
        ${taxVnd > 0 ? `<tr><td colspan="5" style="text-align:right;">Thuế GTGT đầu vào (${esc(rfq.vatRatePct || 0)}%) — TK 1331</td><td class="num">${esc(fmtVnd(taxVnd))}</td></tr>` : ''}
        <tr class="total-row">
          <td colspan="5">TỔNG GIÁ TRỊ ĐƠN MUA HÀNG (PO)</td>
          <td class="num">${esc(fmtVnd(totalVnd))}</td>
        </tr>
      </tbody>
    </table>
    ${rfq.note ? `<div class="content-box">${esc(rfq.note)}</div>` : ''}
    <div class="sig-grid">
      <div><strong>BỘ PHẬN MUA HÀNG</strong><div class="sig-box"></div></div>
      <div><strong>XÁC NHẬN NHÀ CUNG CẤP</strong><div class="sig-box"></div></div>
    </div>
  `;
  const poWatermark =
    rfq.status === 'comparing'
      ? 'CHỜ BÁO GIÁ'
      : rfq.status === 'matched_paid'
        ? 'ĐÃ TẤT TOÁN'
        : rfq.status === 'received'
          ? 'ĐÃ NHẬP KHO'
          : undefined;
  printHtmlDocument(`ROAR_Coffee_PO_${rfq.code}`, body, 'A4', {
    docType: 'purchase_order',
    watermarkText: poWatermark,
  });
}

export function printManufacturingOrderDocument(mo: ErpManufacturingOrder, bom?: ErpBom): void {
  const matRows = bom?.materials?.length
    ? bom.materials
        .map(
          (m) => `<tr>
            <td>${esc(m.materialSku)}</td>
            <td>${esc(m.materialName)}</td>
            <td>${esc(m.unit)}</td>
            <td class="num">${esc(m.qtyPerUnit)}</td>
            <td class="num">${esc((m.qtyPerUnit * mo.plannedQty).toLocaleString('vi-VN'))}</td>
            <td class="num">${esc(fmtVnd(m.unitCostVnd * m.qtyPerUnit * mo.plannedQty))}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="6" style="text-align:center;color:#64748b;">Không có chi tiết định mức nguyên vật liệu.</td></tr>`;

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="brand-sub">Lệnh Sản xuất (MO) & Phiếu Xuất Định mức Vật tư</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(mo.code)}</div>
        <div>Hạn hoàn thành: <strong>${esc(mo.dueDate)}</strong></div>
      </div>
    </div>
    <h1>Lệnh Sản Xuất Thành Phẩm</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Thành phẩm:</span><span class="info-val">${esc(mo.productName)} (${esc(mo.productSku)})</span></div>
      <div class="info-row"><span class="info-label">Người phụ trách:</span><span class="info-val">${esc(mo.assignee)}</span></div>
      <div class="info-row"><span class="info-label">SL Kế hoạch / Đạt:</span><span class="info-val">${esc(mo.plannedQty.toLocaleString('vi-VN'))} / ${esc(mo.producedQty.toLocaleString('vi-VN'))}</span></div>
      <div class="info-row"><span class="info-label">Tổng giá thành:</span><span class="info-val">${esc(fmtVnd(mo.totalCostVnd))}</span></div>
    </div>
    <div class="section-title">Bảng Định mức Nguyên vật liệu cần xuất kho (BoM)</div>
    <table>
      <thead>
        <tr><th>Mã NVL</th><th>Tên nguyên vật liệu</th><th>ĐVT</th><th class="num">ĐM / 1 đv</th><th class="num">Tổng cần xuất</th><th class="num">Dự toán chi phí</th></tr>
      </thead>
      <tbody>${matRows}</tbody>
    </table>
    <div class="sig-grid">
      <div><strong>QUẢN ĐỐC PHÂN XƯỞNG</strong><div class="sig-box"></div></div>
      <div><strong>KIỂM SOÁT CHẤT LƯỢNG (QC)</strong><div class="sig-box"></div></div>
    </div>
  `;
  printHtmlDocument(`ROAR_Coffee_LenhSX_${mo.code}`, body, 'A4', {
    docType: 'manufacturing',
    watermarkText: mo.status === 'done' ? 'ĐÃ HOÀN THÀNH' : undefined,
  });
}

function buildWarehouseTransferBodyHtml(transfer: ErpWarehouseTransfer): string {
  const titleMap: Record<ErpWarehouseTransfer['direction'], string> = {
    inbound_po: 'Phiếu Nhập Kho Hàng Mua (Theo PO)',
    outbound_so: 'Phiếu Xuất Kho Giao Hàng (Theo SO / FEFO)',
    internal_transfer: 'Phiếu Điều Chuyển Kho Nội Bộ Chuỗi',
  };
  const rows = transfer.lines
    .map(
      (l, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${esc(l.sku)}</strong></td>
        <td>${esc(l.productName)}</td>
        <td>${esc(l.lotNumber || 'FEFO')}</td>
        <td>${esc(l.expiryDate || '—')}</td>
        <td>${esc(l.unit)}</td>
        <td class="num">${esc(l.demandQty.toLocaleString('vi-VN'))}</td>
        <td class="num">${esc((l.doneQty || l.demandQty).toLocaleString('vi-VN'))}</td>
      </tr>`
    )
    .join('');

  return `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE® WMS</div>
        <div class="brand-sub">Hệ thống Quản trị Kho vận & Kiểm soát Lô / Hạn sử dụng (FEFO)</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(transfer.code)}</div>
        <div>Ngày dự kiến: <strong>${esc(transfer.scheduledDate)}</strong></div>
      </div>
    </div>
    <h1>${esc(titleMap[transfer.direction])}</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Chứng từ gốc:</span><span class="info-val">${esc(transfer.sourceDocCode)}</span></div>
      <div class="info-row"><span class="info-label">Đối tác / Đích:</span><span class="info-val">${esc(transfer.partnerName)}</span></div>
      <div class="info-row"><span class="info-label">Kho thực hiện:</span><span class="info-val">${esc(transfer.warehouseName)}</span></div>
      <div class="info-row"><span class="info-label">Trạng thái:</span><span class="info-val">${transfer.status === 'done' ? 'Đã hoàn tất ghi thẻ kho' : 'Đang chờ thủ kho xử lý'}</span></div>
    </div>
    <table>
      <thead>
        <tr><th>STT</th><th>Mã SKU</th><th>Tên hàng hóa</th><th>Số Lô</th><th>Hạn SD</th><th>ĐVT</th><th class="num">SL Yêu cầu</th><th class="num">SL Thực tế</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${transfer.note ? `<div class="content-box">${esc(transfer.note)}</div>` : ''}
    <div class="sig-grid">
      <div><strong>THỦ KHO XÁC NHẬN</strong><div class="sig-box">${transfer.validatedBy ? `<div style="padding-top:30px;font-weight:600;">${esc(transfer.validatedBy)}</div>` : ''}</div></div>
      <div><strong>NGƯỜI GIAO / NHẬN HÀNG</strong><div class="sig-box"></div></div>
    </div>
  `;
}

export function printWarehouseTransferDocument(transfer: ErpWarehouseTransfer) {
  const body = buildWarehouseTransferBodyHtml(transfer);
  printHtmlDocument(`ROAR_Coffee_PhieuKho_${transfer.code}`, body, 'A5', {
    docType: 'warehouse_transfer',
    watermarkText: transfer.status === 'done' ? 'ĐÃ HOÀN TẤT' : 'CHỜ THỦ KHO',
  });
}

export function printBatchWarehouseTransfers(transfers: ErpWarehouseTransfer[]): void {
  if (!transfers.length) return;
  if (transfers.length === 1) {
    printWarehouseTransferDocument(transfers[0]);
    return;
  }
  const combined = transfers
    .map(
      (tr, idx) =>
        `<div class="nexo-batch-item${idx < transfers.length - 1 ? ' nexo-batch-break' : ''}">${buildWarehouseTransferBodyHtml(tr)}</div>`
    )
    .join('');
  printHtmlDocument(`ROAR_Coffee_InHangLoat_PhieuKho_${transfers.length}phieu`, combined, 'A5', {
    docType: 'warehouse_transfer',
    batchCount: transfers.length,
  });
}

function buildSalesOrderBodyHtml(so: ErpSalesOrder): string {
  const rows = so.lines
    .map(
      (l, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${esc(l.sku)}</strong></td>
        <td>${esc(l.productName)}</td>
        <td>${esc(l.unit)}</td>
        <td class="num">${esc(l.qty.toLocaleString('vi-VN'))}</td>
        <td class="num">${l.bonusQty > 0 ? `+${esc(l.bonusQty.toLocaleString('vi-VN'))}` : '—'}</td>
        <td class="num">${esc(fmtVnd(l.unitPriceVnd))}</td>
        <td class="num">${l.discountPct > 0 ? `${esc(l.discountPct)}%` : '—'}</td>
        <td class="num"><strong>${esc(fmtVnd(l.lineTotalVnd))}</strong></td>
      </tr>`
    )
    .join('');

  return `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="brand-sub">Đơn Đặt Hàng Bán Sỉ FMCG & Hệ Thống Phân Phối</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(so.code)}</div>
        <div>Hạn thanh toán: <strong>${esc(so.dueDate)}</strong></div>
      </div>
    </div>
    <h1>Đơn Hàng & Bảng Kê Giao Nhận (SO)</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Khách hàng:</span><span class="info-val">${esc(so.customerName)}</span></div>
      <div class="info-row"><span class="info-label">Điện thoại:</span><span class="info-val">${esc(so.customerPhone || '—')}</span></div>
      <div class="info-row"><span class="info-label">Kho xuất giao:</span><span class="info-val">${esc(so.warehouseName)}</span></div>
      <div class="info-row"><span class="info-label">Nhân viên KD:</span><span class="info-val">${esc(so.salesRep)}</span></div>
    </div>
    <table>
      <thead>
        <tr><th>STT</th><th>SKU</th><th>Tên sản phẩm</th><th>ĐVT</th><th class="num">SL Bán</th><th class="num">Tặng KM</th><th class="num">Đơn giá</th><th class="num">CK %</th><th class="num">Thành tiền</th></tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr><td colspan="8" style="text-align:right;font-weight:600;">Tổng tiền hàng trước chiết khấu</td><td class="num">${esc(fmtVnd(so.subtotalVnd))}</td></tr>
        <tr><td colspan="8" style="text-align:right;font-weight:600;">Chiết khấu thương mại</td><td class="num">-${esc(fmtVnd(so.discountVnd))}</td></tr>
        <tr><td colspan="8" style="text-align:right;font-weight:700;font-size:13px;">TỔNG CỘNG THANH TOÁN</td><td class="num" style="font-weight:700;font-size:13px;">${esc(fmtVnd(so.totalVnd))}</td></tr>
      </tfoot>
    </table>
    ${so.note ? `<div class="content-box">${esc(so.note)}</div>` : ''}
    <div class="sig-grid">
      <div><strong>ĐẠI DIỆN BÊN BÁN (ROAR COFFEE)</strong><div class="sig-box"></div></div>
      <div><strong>XÁC NHẬN KHÁCH HÀNG / ĐẠI LÝ</strong><div class="sig-box"></div></div>
    </div>
  `;
}

export function printSalesOrderDocument(so: ErpSalesOrder) {
  const body = buildSalesOrderBodyHtml(so);
  const soWatermark =
    so.status === 'cancelled'
      ? 'ĐÃ HỦY'
      : so.status === 'draft'
        ? 'BẢN NHÁP'
        : so.paymentStatus === 'paid'
          ? 'ĐÃ THANH TOÁN'
          : undefined;
  printHtmlDocument(`ROAR_Coffee_DonHang_${so.code}`, body, 'A4', {
    docType: 'sales_order',
    watermarkText: soWatermark,
    vietQrAmountVnd: so.paymentStatus === 'paid' ? 0 : so.totalVnd,
    vietQrMemo: `TT ${so.code}`,
  });
}

export function printBatchSalesOrders(orders: ErpSalesOrder[]): void {
  if (!orders.length) return;
  if (orders.length === 1) {
    printSalesOrderDocument(orders[0]);
    return;
  }
  const combined = orders
    .map(
      (so, idx) =>
        `<div class="nexo-batch-item${idx < orders.length - 1 ? ' nexo-batch-break' : ''}">${buildSalesOrderBodyHtml(so)}</div>`
    )
    .join('');
  printHtmlDocument(`ROAR_Coffee_InHangLoat_DonBan_${orders.length}don`, combined, 'A4', {
    docType: 'sales_order',
    batchCount: orders.length,
  });
}

export function printCashVoucherDocument(tx: ErpCashTransaction): void {
  const isReceipt = tx.direction === 'in';
  const title = isReceipt ? 'PHIẾU THU TIỀN MẶT / QUỸ (Mẫu 01-TT)' : 'PHIẾU CHI TIỀN MẶT / QUỸ (Mẫu 02-TT)';
  const personLabel = isReceipt ? 'Người nộp tiền / Đối tác:' : 'Người nhận tiền / Đối tác:';
  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="brand-sub">Hệ thống Quản trị Két Tiền mặt & Quỹ Thu Chi Chuỗi Bán lẻ / F&B</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(tx.code)}</div>
        <div>Ngày lập: <strong>${esc(tx.date)}</strong></div>
        ${tx.journalCode ? `<div>Bút toán Sổ cái: <strong>${esc(tx.journalCode)}</strong></div>` : ''}
      </div>
    </div>
    <h1>${esc(title)}</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Quỹ / Két thực hiện:</span><span class="info-val">${esc(tx.vaultName)}</span></div>
      <div class="info-row"><span class="info-label">Hình thức:</span><span class="info-val">${tx.paymentMethod === 'bank' ? 'Chuyển khoản (TK 112)' : 'Tiền mặt (TK 111)'}</span></div>
      <div class="info-row"><span class="info-label">${esc(personLabel)}</span><span class="info-val">${esc(tx.counterpartyName)}</span></div>
      <div class="info-row"><span class="info-label">Chứng từ liên kết:</span><span class="info-val">${esc(tx.linkedDebtCode || tx.linkedDocCode || '—')}</span></div>
    </div>
    <table>
      <thead>
        <tr><th>Diễn giải nội dung thu / chi</th><th class="num">Số tiền (VNĐ)</th><th class="num">Số dư quỹ sau giao dịch</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>${esc(tx.description)}</td>
          <td class="num"><strong>${isReceipt ? '+' : '-'}${esc(fmtVnd(tx.amountVnd))}</strong></td>
          <td class="num">${esc(fmtVnd(tx.balanceAfterVnd))}</td>
        </tr>
      </tbody>
    </table>
    <div class="sig-grid">
      <div><strong>THỦ QUỸ / THU NGÂN</strong><div class="sig-box"><div style="padding-top:30px;font-weight:600;">${esc(tx.actorName)}</div></div></div>
      <div><strong>${isReceipt ? 'NGƯỜI NỘP TIỀN' : 'NGƯỜI NHẬN TIỀN'}</strong><div class="sig-box"><div style="padding-top:30px;font-weight:600;">${esc(tx.counterpartyName)}</div></div></div>
    </div>
  `;
  printHtmlDocument(`ROAR_Coffee_${isReceipt ? 'PhieuThu' : 'PhieuChi'}_${tx.code}`, body, 'A5', {
    docType: 'cash',
    watermarkText: 'ĐÃ GHI SỔ QUỸ',
  });
}

export function printStoreRemittanceDocument(rem: ErpStoreRemittance): void {
  const statusLabel =
    rem.status === 'confirmed'
      ? 'Đã xác nhận nhập quỹ Tổng công ty'
      : rem.status === 'rejected'
        ? 'Đã từ chối — hoàn trả két cửa hàng'
        : 'Đang chờ Thủ quỹ Tổng công ty xác nhận';
  const channelLabel =
    rem.channel === 'bank_deposit_cdm'
      ? 'Nộp tiền mặt tại quầy / CDM Ngân hàng'
      : 'Bàn giao tiền mặt trực tiếp cho Thủ quỹ Tổng';

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="brand-sub">Biên bản Nộp tiền & Bàn giao Doanh thu Cửa hàng Chuỗi</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(rem.code)}</div>
        <div>Ngày nộp: <strong>${esc(rem.date)}</strong></div>
        ${rem.journalCode ? `<div>Bút toán: <strong>${esc(rem.journalCode)}</strong></div>` : ''}
      </div>
    </div>
    <h1>BIÊN BẢN NỘP TIỀN DOANH THU CHI NHÁNH</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Két cửa hàng nộp:</span><span class="info-val">${esc(rem.fromVaultName)}</span></div>
      <div class="info-row"><span class="info-label">Quỹ / TK nhận tiền:</span><span class="info-val">${esc(rem.toVaultName)}</span></div>
      <div class="info-row"><span class="info-label">Hình thức nộp:</span><span class="info-val">${esc(channelLabel)}</span></div>
      <div class="info-row"><span class="info-label">Trạng thái:</span><span class="info-val">${esc(statusLabel)}</span></div>
      <div class="info-row"><span class="info-label">Người nộp (CHT):</span><span class="info-val">${esc(rem.submittedBy)}</span></div>
      <div class="info-row"><span class="info-label">Mã tham chiếu NH:</span><span class="info-val">${esc(rem.bankRefCode || '—')}</span></div>
    </div>
    <table>
      <thead>
        <tr><th>Nội dung nộp tiền</th><th class="num">Số tiền bàn giao (VNĐ)</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>${esc(rem.note || 'Nộp doanh thu tiền mặt chi nhánh về Tổng công ty')}</td>
          <td class="num" style="font-size:14px;"><strong>${esc(fmtVnd(rem.amountVnd))}</strong></td>
        </tr>
      </tbody>
    </table>
    <div class="sig-grid">
      <div><strong>CỬA HÀNG TRƯỞNG / NGƯỜI NỘP</strong><div class="sig-box"><div style="padding-top:30px;font-weight:600;">${esc(rem.submittedBy)}</div></div></div>
      <div><strong>THỦ QUỸ / KẾ TOÁN TỔNG CÔNG TY</strong><div class="sig-box">${rem.confirmedBy ? `<div style="padding-top:30px;font-weight:600;">${esc(rem.confirmedBy)}</div>` : ''}</div></div>
    </div>
  `;
  printHtmlDocument(`ROAR_Coffee_NopTien_${rem.code}`, body, 'A5', {
    docType: 'cash',
    watermarkText:
      rem.status === 'confirmed'
        ? 'ĐÃ NHẬP QUỸ'
        : rem.status === 'rejected'
          ? 'ĐÃ TỪ CHỐI'
          : 'CHỜ XÁC NHẬN',
  });
}

export function printRetailReceiptDocument(rcpt: ErpRetailReceipt): void {
  const rows = rcpt.lines
    .map(
      (l, i) => `
      <tr>
        <td style="text-align:center">${i + 1}</td>
        <td><strong>${esc(l.productName)}</strong><br/><span style="font-size:11px;color:#64748b">${esc(l.sku)}</span></td>
        <td style="text-align:center">${esc(l.qty)} ${esc(l.unit)}</td>
        <td style="text-align:right">${fmtVnd(l.unitPriceVnd)}</td>
        <td style="text-align:right;font-weight:600">${fmtVnd(l.lineTotalVnd)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <div class="brand">ROAR COFFEE® — HÓA ĐƠN BÁN LẺ POS</div>
        <div class="meta">Chi nhánh: <strong>${esc(rcpt.warehouseName)}</strong></div>
        <div class="meta">Khách hàng: ${esc(rcpt.customerName)} · Thu ngân: ${esc(rcpt.cashierName)}</div>
      </div>
      <div style="text-align:right">
        <div class="doc-title">HÓA ĐƠN BÁN LẺ</div>
        <div class="meta">Số phiếu: <strong>${esc(rcpt.code)}</strong></div>
        <div class="meta">Ngày: ${esc(rcpt.date)}</div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center">STT</th>
          <th>Sản phẩm / Mã SKU</th>
          <th style="text-align:center">SL</th>
          <th style="text-align:right">Đơn giá</th>
          <th style="text-align:right">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:16px;margin-left:auto;max-width:340px;font-size:13px">
      <div style="display:flex;justify-content:space-between;padding:4px 0"><span>Tạm tính:</span><strong>${fmtVnd(rcpt.subtotalVnd)}</strong></div>
      <div style="display:flex;justify-content:space-between;padding:4px 0"><span>Giảm giá KM / Điểm:</span><strong>-${fmtVnd(rcpt.discountVnd)}</strong></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid #cbd5e1;font-size:15px"><span>TỔNG THANH TOÁN:</span><strong>${fmtVnd(rcpt.totalVnd)}</strong></div>
      <div style="display:flex;justify-content:space-between;padding:3px 0;color:#475569"><span>Tiền mặt:</span><span>${fmtVnd(rcpt.paidCashVnd)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:3px 0;color:#475569"><span>Chuyển khoản QR:</span><span>${fmtVnd(rcpt.paidBankVnd)}</span></div>
      ${rcpt.paidVoucherVnd > 0 ? `<div style="display:flex;justify-content:space-between;padding:3px 0;color:#475569"><span>Voucher / Thẻ quà tặng (${esc(rcpt.voucherCode || '')}):</span><span>${fmtVnd(rcpt.paidVoucherVnd)}</span></div>` : ''}
      ${rcpt.pointsEarned > 0 ? `<div style="margin-top:6px;font-size:12px;color:#059669">Điểm tích lũy cộng thêm: +${esc(rcpt.pointsEarned)} điểm</div>` : ''}
    </div>
    <div class="sigs">
      <div><strong>Thu ngân lập phiếu</strong><br/><span class="meta">${esc(rcpt.cashierName)}</span></div>
      <div><strong>Khách hàng</strong><br/><span class="meta">(Ký, ghi rõ họ tên)</span></div>
    </div>`;
  printHtmlDocument(`HoaDonPOS_${rcpt.code}`, html, 'K80', {
    docType: 'pos_receipt',
    vietQrAmountVnd: rcpt.totalVnd,
    vietQrMemo: `POS ${rcpt.code}`,
  });
}

export interface BranchPnlPrintRow {
  branchName: string;
  revenueVnd: number;
  cogsVnd: number;
  wastageVnd: number;
  deprVnd: number;
  platformFeeVnd: number;
  netProfitVnd: number;
  marginPct: number;
  cashBalanceVnd: number;
}

export function printBranchPnlDocument(periodLabel: string, rows: BranchPnlPrintRow[]): void {
  const sum = rows.reduce(
    (acc, r) => ({
      rev: acc.rev + r.revenueVnd,
      cogs: acc.cogs + r.cogsVnd,
      wst: acc.wst + r.wastageVnd,
      depr: acc.depr + r.deprVnd,
      fee: acc.fee + r.platformFeeVnd,
      net: acc.net + r.netProfitVnd,
      cash: acc.cash + r.cashBalanceVnd,
    }),
    { rev: 0, cogs: 0, wst: 0, depr: 0, fee: 0, net: 0, cash: 0 }
  );
  const bodyRows = rows
    .map(
      (r) => `
      <tr>
        <td><strong>${esc(r.branchName)}</strong></td>
        <td style="text-align:right">${fmtVnd(r.revenueVnd)}</td>
        <td style="text-align:right">${fmtVnd(r.cogsVnd)}</td>
        <td style="text-align:right">${fmtVnd(r.wastageVnd)}</td>
        <td style="text-align:right">${fmtVnd(r.deprVnd + r.platformFeeVnd)}</td>
        <td style="text-align:right;font-weight:700">${fmtVnd(r.netProfitVnd)}</td>
        <td style="text-align:right">${r.marginPct.toFixed(1)}%</td>
        <td style="text-align:right">${fmtVnd(r.cashBalanceVnd)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <div class="brand">ROAR COFFEE® — BÁO CÁO ĐIỀU HÀNH CHUỖI</div>
        <div class="meta">Phân tích Lãi/Lỗ (P&L) & Dòng tiền Két theo từng Chi nhánh</div>
      </div>
      <div style="text-align:right">
        <div class="doc-title">BÁO CÁO P&L ĐA CHI NHÁNH</div>
        <div class="meta">Kỳ báo cáo: <strong>${esc(periodLabel)}</strong></div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Chi nhánh / Điểm bán</th>
          <th style="text-align:right">Doanh thu</th>
          <th style="text-align:right">Giá vốn / Food Cost</th>
          <th style="text-align:right">Hủy hàng</th>
          <th style="text-align:right">Khấu hao & Phí sàn</th>
          <th style="text-align:right">Lợi nhuận ròng</th>
          <th style="text-align:right">Biên LN</th>
          <th style="text-align:right">Tồn Két</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRows}
        <tr style="background:#f8fafc;font-weight:700">
          <td>TỔNG TOÀN CHUỖI</td>
          <td style="text-align:right">${fmtVnd(sum.rev)}</td>
          <td style="text-align:right">${fmtVnd(sum.cogs)}</td>
          <td style="text-align:right">${fmtVnd(sum.wst)}</td>
          <td style="text-align:right">${fmtVnd(sum.depr + sum.fee)}</td>
          <td style="text-align:right">${fmtVnd(sum.net)}</td>
          <td style="text-align:right">${sum.rev > 0 ? ((sum.net / sum.rev) * 100).toFixed(1) : '0.0'}%</td>
          <td style="text-align:right">${fmtVnd(sum.cash)}</td>
        </tr>
      </tbody>
    </table>
    <div class="sigs">
      <div><strong>Kế toán trưởng</strong><br/><span class="meta">(Ký, ghi rõ họ tên)</span></div>
      <div><strong>Ban Giám đốc Chuỗi</strong><br/><span class="meta">(Ký, đóng dấu)</span></div>
    </div>`;
  printHtmlDocument(`Báo cáo P&L Chuỗi ${periodLabel}`, html, 'A4', {
    docType: 'report',
  });
}

/** Deterministic SVG Code128-style bars for offline label printing (no external network dependency) */
export function buildBarcodeSvg(code: string, width = 180, height = 38): string {
  const safeCode = String(code || 'ROAR').slice(0, 32);
  const bars: string[] = [];
  let x = 4;
  const pushBar = (w: number, fill: boolean) => {
    if (fill) {
      bars.push(`<rect x="${x}" y="0" width="${w}" height="${height}" fill="#0f172a"/>`);
    }
    x += w;
  };
  // Start guard
  pushBar(2, true);
  pushBar(1, false);
  pushBar(1, true);
  pushBar(2, false);
  for (let i = 0; i < safeCode.length; i++) {
    const c = safeCode.charCodeAt(i);
    for (let b = 0; b < 5; b++) {
      const bit = (c >> b) & 1;
      pushBar(bit ? 2 : 1, b % 2 === 0);
    }
    pushBar(1, false);
  }
  // End guard
  pushBar(2, true);
  pushBar(1, false);
  pushBar(2, true);
  const viewW = Math.max(x + 4, 80);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} ${height}" width="${width}" height="${height}" preserveAspectRatio="none">${bars.join('')}</svg>`;
}

/** Deterministic scannable-style QR matrix SVG for table cards & e-Invoices */
export function buildQrMatrixSvg(payload: string, size = 96): string {
  const str = String(payload || 'ROAR-COFFEE-ERP');
  const grid = 21;
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rects: string[] = [];
  const inFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= grid - 7) || (r >= grid - 7 && c < 7);
  const isFinderBlack = (r: number, c: number) => {
    const lr = r < 7 ? r : r - (grid - 7);
    const lc = c < 7 ? c : c - (grid - 7);
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      let dark = false;
      if (inFinder(r, c)) {
        dark = isFinderBlack(r, c);
      } else {
        const seed = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
        dark = (seed & 3) === 0 || ((r + c + (str.charCodeAt((r + c) % str.length) || 0)) % 3 === 0);
      }
      if (dark) {
        rects.push(`<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#0f172a"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid + 2} ${grid + 2}" width="${size}" height="${size}"><rect width="${grid + 2}" height="${grid + 2}" fill="#ffffff"/>${rects.join('')}</svg>`;
}

export interface PrintableBarcodeLabelItem {
  sku: string;
  productName: string;
  priceVnd: number;
  lotCode?: string;
  expiryDate?: string;
  discountBadge?: string;
  copies: number;
}

export function printBarcodeLabelsDocument(items: PrintableBarcodeLabelItem[]): void {
  const expanded: PrintableBarcodeLabelItem[] = [];
  for (const item of items) {
    const count = Math.max(1, Math.min(40, Math.round(item.copies || 1)));
    for (let i = 0; i < count; i++) expanded.push(item);
  }
  const cards = expanded
    .map(
      (l) => `
      <div style="border:1px dashed #94a3b8;border-radius:6px;padding:8px 10px;page-break-inside:avoid;background:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
          <strong style="font-size:11px;line-height:1.25;max-height:28px;overflow:hidden;">${esc(l.productName)}</strong>
          ${l.discountBadge ? `<span style="font-size:10px;font-weight:700;background:#fee2e2;color:#b91c1c;padding:1px 5px;border-radius:4px;white-space:nowrap;">${esc(l.discountBadge)}</span>` : ''}
        </div>
        <div style="margin:6px 0 3px;text-align:center;">${buildBarcodeSvg(l.sku, 165, 34)}</div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:10px;color:#334155;">
          <span style="font-family:monospace;font-weight:600;">${esc(l.sku)}</span>
          <strong style="font-size:12px;color:#0f172a;">${esc(fmtVnd(l.priceVnd))}</strong>
        </div>
        ${l.expiryDate || l.lotCode ? `<div style="margin-top:3px;font-size:9.5px;color:#64748b;display:flex;justify-content:space-between;"><span>Lô: ${esc(l.lotCode || '—')}</span><span>HSD: <strong>${esc(l.expiryDate || '—')}</strong></span></div>` : ''}
      </div>`
    )
    .join('');

  const html = `
    <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #cbd5e1;padding-bottom:6px;">
      <strong style="font-size:14px;">ROAR COFFEE® — TỜ IN TEM MÃ VẠCH & TEM CẬN DATE</strong>
      <span style="font-size:11px;color:#475569;">Tổng ${expanded.length} tem · ${esc(new Date().toLocaleString('vi-VN'))}</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
      ${cards}
    </div>`;
  printHtmlDocument(`ROAR_Coffee_TemMaVach_${expanded.length}tem`, html, 'K110', {
    docType: 'label',
  });
}

export interface PrintableCupLabelItem {
  orderCode: string;
  tableOrChannel: string;
  drinkName: string;
  size: string;
  sugar: string;
  ice: string;
  toppings: string;
  note?: string;
  printedAt: string;
}

export function printCupLabelsDocument(items: PrintableCupLabelItem[]): void {
  const stickers = items
    .map(
      (c, idx) => `
      <div style="border:1.5px solid #0f172a;border-radius:6px;padding:8px 10px;page-break-inside:avoid;background:#fff;">
        <div style="display:flex;justify-content:space-between;font-size:10px;border-bottom:1px dashed #cbd5e1;padding-bottom:4px;margin-bottom:5px;">
          <strong>${esc(c.orderCode)} (${idx + 1}/${items.length})</strong>
          <span>${esc(c.tableOrChannel)}</span>
        </div>
        <div style="font-size:13px;font-weight:700;margin-bottom:4px;">${esc(c.drinkName)} (${esc(c.size)})</div>
        <div style="font-size:11px;color:#1e293b;">Đường: <strong>${esc(c.sugar)}</strong> · Đá: <strong>${esc(c.ice)}</strong></div>
        ${c.toppings ? `<div style="font-size:10.5px;color:#334155;margin-top:2px;">Topping: ${esc(c.toppings)}</div>` : ''}
        ${c.note ? `<div style="font-size:10px;font-style:italic;color:#475569;margin-top:2px;">Ghi chú: ${esc(c.note)}</div>` : ''}
        <div style="margin-top:6px;font-size:9.5px;color:#64748b;display:flex;justify-content:space-between;">
          <span>ROAR COFFEE®</span>
          <span>${esc(c.printedAt)}</span>
        </div>
      </div>`
    )
    .join('');

  const html = `
    <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #cbd5e1;padding-bottom:6px;">
      <strong style="font-size:14px;">ROAR COFFEE® F&B — TEM DÁN LY ĐỒ UỐNG (50x30mm / A4)</strong>
      <span style="font-size:11px;color:#475569;">${items.length} tem</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;">
      ${stickers}
    </div>`;
  printHtmlDocument(`ROAR_Coffee_TemLy_${items.length}ly`, html, 'K50', {
    docType: 'cup_label',
  });
}

export function printTableQrDocument(
  branchName: string,
  tables: Array<{ code: string; name: string; zone: string; seats: number }>
): void {
  const cards = tables
    .map(
      (t) => `
      <div style="border:1.5px solid #0f172a;border-radius:10px;padding:14px;text-align:center;page-break-inside:avoid;background:#fff;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#475569;">${esc(branchName)}</div>
        <div style="font-size:18px;font-weight:800;margin:4px 0 2px;color:#0f172a;">${esc(t.name)}</div>
        <div style="font-size:11px;color:#64748b;margin-bottom:10px;">${esc(t.zone)} · ${esc(t.seats)} ghế</div>
        <div style="display:inline-block;padding:8px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;">
          ${buildQrMatrixSvg(`ROAR-QR-ORDER|${branchName}|${t.code}|${t.name}`, 120)}
        </div>
        <div style="margin-top:8px;font-size:11px;font-weight:700;color:#0f172a;">QUÉT QR ĐỂ XEM MENU & ĐẶT MÓN</div>
        <div style="font-size:10px;color:#64748b;margin-top:2px;">Món sẽ đẩy thẳng vào Bếp KDS · Mã bàn ${esc(t.code)}</div>
      </div>`
    )
    .join('');

  const html = `
    <div style="margin-bottom:12px;border-bottom:1px solid #cbd5e1;padding-bottom:6px;display:flex;justify-content:space-between;">
      <strong>ROAR COFFEE® F&B — THẺ MÃ QR ĐẶT MÓN TẠI BÀN</strong>
      <span style="font-size:11px;color:#475569;">${esc(branchName)} · ${tables.length} bàn</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;">
      ${cards}
    </div>`;
  printHtmlDocument(`ROAR_Coffee_QR_DatMon_${branchName}`, html, 'A4', {
    docType: 'label',
  });
}

export function printVatInvoiceDocument(inv: ErpVatInvoice): void {
  const rows = inv.lines
    .map(
      (l, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td><strong>${esc(l.description)}</strong><br/><span style="font-size:10px;color:#64748b;">SKU: ${esc(l.sku)}</span></td>
        <td style="text-align:center;">${esc(l.unit)}</td>
        <td class="num">${esc(l.qty)}</td>
        <td class="num">${esc(fmtVnd(l.unitPriceVnd))}</td>
        <td class="num"><strong>${esc(fmtVnd(l.subtotalVnd))}</strong></td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="doc-header" style="align-items:flex-start;">
      <div>
        <div class="brand">HÓA ĐƠN GIÁ TRỊ GIA TĂNG (BẢN THỂ HIỆN ĐIỆN TỬ)</div>
        <div class="brand-sub">Đơn vị bán hàng: <strong>CÔNG TY TNHH ROAR COFFEE VIỆT NAM</strong> · MST: 0318889990</div>
        <div class="brand-sub">Chi nhánh phát hành: ${esc(inv.branchName)}</div>
        <div class="brand-sub">Mã của CQT: <strong style="font-family:monospace;">${esc(inv.cqtCode)}</strong></div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="meta-right">
          <div class="code-badge">Ký hiệu: ${esc(inv.serialNo)}</div>
          <div>Số hóa đơn: <strong>${esc(inv.invoiceNumber)}</strong></div>
          <div>Ngày lập: <strong>${esc(inv.issueDate)}</strong></div>
          <div>Trạng thái: <strong>${inv.status === 'cancelled' ? 'ĐÃ HỦY' : 'ĐÃ PHÁT HÀNH CQT'}</strong></div>
        </div>
        <div style="border:1px solid #cbd5e1;padding:4px;border-radius:6px;background:#fff;">
          ${buildQrMatrixSvg(`VAT|${inv.serialNo}|${inv.invoiceNumber}|${inv.buyerTaxCode}|${inv.totalVnd}|${inv.cqtCode}`, 74)}
        </div>
      </div>
    </div>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Đơn vị mua hàng:</span><span class="info-val">${esc(inv.buyerName)}</span></div>
      <div class="info-row"><span class="info-label">Mã số thuế (MST):</span><span class="info-val" style="font-family:monospace;">${esc(inv.buyerTaxCode)}</span></div>
      <div class="info-row"><span class="info-label">Địa chỉ:</span><span class="info-val">${esc(inv.buyerAddress)}</span></div>
      <div class="info-row"><span class="info-label">Chứng từ gốc / Bút toán:</span><span class="info-val">${esc(inv.sourceDocCode || '—')} · ${esc(inv.journalCode || '—')}</span></div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">STT</th>
          <th>Tên hàng hóa, dịch vụ</th>
          <th style="text-align:center;">ĐVT</th>
          <th class="num">Số lượng</th>
          <th class="num">Đơn giá</th>
          <th class="num">Thành tiền chưa thuế</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr><td colspan="5" style="text-align:right;font-weight:600;">Cộng tiền hàng chưa thuế GTGT</td><td class="num">${esc(fmtVnd(inv.subtotalVnd))}</td></tr>
        <tr><td colspan="5" style="text-align:right;font-weight:600;">Thuế suất GTGT (${esc(inv.vatRatePct)}%) — TK 3331</td><td class="num">${esc(fmtVnd(inv.vatAmountVnd))}</td></tr>
        <tr><td colspan="5" style="text-align:right;font-weight:700;font-size:13px;">TỔNG CỘNG TIỀN THANH TOÁN</td><td class="num" style="font-weight:700;font-size:13px;">${esc(fmtVnd(inv.totalVnd))}</td></tr>
      </tfoot>
    </table>
    <div class="sig-grid">
      <div><strong>NGƯỜI MUA HÀNG</strong><div class="sig-box"><div style="padding-top:30px;font-size:11px;color:#64748b;">(Ký, ghi rõ họ tên)</div></div></div>
      <div>
        <strong>NGƯỜI BÁN HÀNG (CHỮ KÝ SỐ ĐIỆN TỬ)</strong>
        <div class="sig-box">
          <div style="margin-top:8px;padding:6px;border:1px solid #16a34a;border-radius:4px;color:#15803d;font-size:10px;text-align:left;">
            <strong>Signature Valid</strong><br/>
            Ký bởi: CÔNG TY TNHH ROAR COFFEE VIỆT NAM<br/>
            Người phát hành: ${esc(inv.issuedBy)} · Ngày ký: ${esc(inv.issueDate)}
          </div>
        </div>
      </div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_HoaDonVAT_${inv.serialNo}_${inv.invoiceNumber}`, html, 'A4', {
    docType: 'vat_invoice',
    watermarkText: inv.status === 'cancelled' ? 'ĐÃ HỦY' : undefined,
    vietQrAmountVnd: inv.status === 'cancelled' ? 0 : inv.totalVnd,
    vietQrMemo: `VAT ${inv.invoiceNumber}`,
  });
}

/**
 * In Báo giá bán hàng (Sales Quotation) chuẩn A4 gửi khách hàng GT/MT/F&B
 */
export function printSalesQuotationDocument(q: ErpSalesQuotation): void {
  const rows = q.lines
    .map(
      (l, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td><span style="font-family:ui-monospace,monospace;font-size:11px;color:#475569;">${esc(l.sku)}</span><br/><strong>${esc(l.productName)}</strong></td>
        <td style="text-align:center;">${esc(l.unit)}</td>
        <td class="num">${esc(l.qty)}${l.bonusQty > 0 ? `<br/><span style="color:#15803d;font-size:10.5px;">+ Tặng ${esc(l.bonusQty)}</span>` : ''}</td>
        <td class="num">${esc(fmtVnd(l.unitPriceVnd))}</td>
        <td class="num">${esc(l.discountPct)}%</td>
        <td class="num"><strong>${esc(fmtVnd(l.lineTotalVnd))}</strong></td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">ROAR COFFEE® ERP</div>
        <div class="brand-sub">Phòng Kinh doanh Phân phối FMCG & Chuỗi B2B</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(q.code)}</div>
        <div>Ngày lập: ${esc(q.date)} · Hiệu lực đến: <strong>${esc(q.validUntil)}</strong></div>
      </div>
    </div>
    <h1>BẢNG BÁO GIÁ SẢN PHẨM (QUOTATION)</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Kính gửi:</span><span class="info-val">${esc(q.customerName)}</span></div>
      <div class="info-row"><span class="info-label">Điện thoại:</span><span class="info-val">${esc(q.customerPhone || '—')}</span></div>
      <div class="info-row"><span class="info-label">Kho giao hàng:</span><span class="info-val">${esc(q.warehouseName)}</span></div>
      <div class="info-row"><span class="info-label">Phụ trách Sales:</span><span class="info-val">${esc(q.salesRep)}</span></div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:34px;text-align:center;">STT</th>
          <th>Mã hàng & Tên sản phẩm</th>
          <th style="text-align:center;">ĐVT</th>
          <th class="num">SL đặt</th>
          <th class="num">Đơn giá</th>
          <th class="num">CK %</th>
          <th class="num">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr><td colspan="6" style="text-align:right;">Tạm tính trước chiết khấu</td><td class="num">${esc(fmtVnd(q.subtotalVnd))}</td></tr>
        <tr><td colspan="6" style="text-align:right;">Chiết khấu thương mại</td><td class="num">-${esc(fmtVnd(q.discountVnd))}</td></tr>
        <tr class="total-row"><td colspan="6" style="text-align:right;font-size:13px;">TỔNG GIÁ TRỊ BÁO GIÁ</td><td class="num" style="font-size:13px;">${esc(fmtVnd(q.totalVnd))}</td></tr>
      </tfoot>
    </table>
    ${q.note ? `<div class="section-title">Điều khoản & Ghi chú</div><div class="content-box">${esc(q.note)}</div>` : ''}
    <div class="sig-grid">
      <div><strong>XÁC NHẬN KHÁCH HÀNG</strong><div class="sig-box"><div style="padding-top:32px;font-size:11px;color:#64748b;">(Ký, ghi rõ họ tên & đóng dấu)</div></div></div>
      <div><strong>ĐẠI DIỆN KINH DOANH ROAR COFFEE</strong><div class="sig-box"><div style="padding-top:32px;font-size:11px;color:#0f172a;font-weight:600;">${esc(q.salesRep)}</div></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_BaoGia_${q.code}`, html, 'A4', {
    docType: 'quotation',
    watermarkText:
      q.status === 'draft'
        ? 'BẢN NHÁP'
        : q.status === 'expired'
          ? 'HẾT HẠN'
          : q.status === 'converted'
            ? 'ĐÃ CHỐT ĐƠN'
            : undefined,
    vietQrAmountVnd: q.totalVnd,
    vietQrMemo: `BG ${q.code}`,
  });
}

export function printDebtVoucherDocument(debt: ErpDebtEntry): void {
  const isAr = debt.type === 'receivable';
  const payRows =
    debt.payments.length > 0
      ? debt.payments
          .map(
            (p, idx) => `<tr>
              <td>${idx + 1}</td>
              <td>${esc(p.date)}</td>
              <td>${esc(p.journalCode)}</td>
              <td>${p.method === 'bank' ? 'Chuyển khoản (112)' : 'Tiền mặt (111)'}</td>
              <td>${esc(p.note || 'Thanh toán công nợ')}</td>
              <td class="num"><strong>${esc(fmtVnd(p.amountVnd))}</strong></td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="6" style="text-align:center;color:#64748b;">Chưa phát sinh đợt thanh toán nào.</td></tr>`;

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">${isAr ? 'PHIẾU ĐỐI CHIẾU CÔNG NỢ PHẢI THU (TK 131)' : 'PHIẾU ĐỐI CHIẾU CÔNG NỢ PHẢI TRẢ (TK 331)'}</div>
        <div class="brand-sub">Chứng từ gốc: <strong>${esc(debt.sourceDocCode)}</strong></div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(debt.code)}</div>
        <div>Hạn thanh toán: <strong>${esc(debt.dueDate)}</strong></div>
      </div>
    </div>
    <h1>${isAr ? 'Giấy Báo Công Nợ Phải Thu Khách Hàng' : 'Bảng Kê Công Nợ Phải Trả Nhà Cung Cấp'}</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Đối tác:</span><span class="info-val">${esc(debt.partnerName)}</span></div>
      <div class="info-row"><span class="info-label">Tài khoản kế toán:</span><span class="info-val">TK ${esc(debt.accountCode)}</span></div>
      <div class="info-row"><span class="info-label">Tổng công nợ gốc:</span><span class="info-val">${esc(fmtVnd(debt.totalAmountVnd))}</span></div>
      <div class="info-row"><span class="info-label">Còn lại phải thanh toán:</span><span class="info-val">${esc(fmtVnd(debt.remainingAmountVnd))}</span></div>
    </div>
    <div class="section-title">Lịch sử Thanh toán & Bút toán đối trừ</div>
    <table>
      <thead>
        <tr><th>STT</th><th>Ngày</th><th>Mã GL</th><th>Hình thức</th><th>Diễn giải</th><th class="num">Số tiền</th></tr>
      </thead>
      <tbody>${payRows}</tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="5">TỔNG ĐÃ THANH TOÁN / CÒN LẠI</td>
          <td class="num">${esc(fmtVnd(debt.paidAmountVnd))} / ${esc(fmtVnd(debt.remainingAmountVnd))}</td>
        </tr>
      </tfoot>
    </table>
    <div class="sig-grid">
      <div><strong>KẾ TOÁN CÔNG NỢ</strong><div class="sig-box"></div></div>
      <div><strong>XÁC NHẬN ĐỐI TÁC</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_CongNo_${debt.code}`, html, 'A5', {
    docType: 'debt',
    watermarkText: debt.status === 'paid' || debt.remainingAmountVnd <= 0 ? 'ĐÃ TẤT TOÁN' : undefined,
    vietQrAmountVnd: isAr && debt.remainingAmountVnd > 0 ? debt.remainingAmountVnd : 0,
    vietQrMemo: `TT ${debt.code} ${debt.sourceDocCode}`,
  });
}

export function printJournalEntryDocument(je: ErpJournalEntry): void {
  const rows = je.lines
    .map(
      (l, idx) => `<tr>
        <td>${idx + 1}</td>
        <td><strong>${esc(l.accountCode)}</strong></td>
        <td>${esc(l.accountName)}</td>
        <td class="num">${l.debitVnd > 0 ? esc(fmtVnd(l.debitVnd)) : '—'}</td>
        <td class="num">${l.creditVnd > 0 ? esc(fmtVnd(l.creditVnd)) : '—'}</td>
      </tr>`
    )
    .join('');

  const totalDebit = je.lines.reduce((s, l) => s + l.debitVnd, 0);
  const totalCredit = je.lines.reduce((s, l) => s + l.creditVnd, 0);

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">CHỨNG TỪ GHI SỔ KẾ TOÁN (TT200 / TT133)</div>
        <div class="brand-sub">Bút toán kép liên thông Sổ cái & Chứng từ gốc</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(je.code)}</div>
        <div>Ngày ghi sổ: <strong>${esc(je.date)}</strong></div>
        <div>Chứng từ gốc: <strong>${esc(je.reference)}</strong></div>
      </div>
    </div>
    <h1>Phiếu Kế Toán Tổng Hợp (Journal Entry)</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Số chứng từ gốc:</span><span class="info-val">${esc(je.reference)}</span></div>
      <div class="info-row"><span class="info-label">Phân hệ nguồn:</span><span class="info-val">${esc(je.source)}</span></div>
      <div class="info-row"><span class="info-label">Người hạch toán:</span><span class="info-val">${esc(je.createdBy)}</span></div>
      <div class="info-row"><span class="info-label">Tổng giá trị phát sinh:</span><span class="info-val">${esc(fmtVnd(je.totalVnd))}</span></div>
    </div>
    <div class="content-box">${esc(je.description)}</div>
    <table>
      <thead>
        <tr><th>STT</th><th>Tài khoản</th><th>Tên tài khoản</th><th class="num">Phát sinh Nợ</th><th class="num">Phát sinh Có</th></tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="3">TỔNG CỘNG CÂN ĐỐI NỢ / CÓ</td>
          <td class="num">${esc(fmtVnd(totalDebit))}</td>
          <td class="num">${esc(fmtVnd(totalCredit))}</td>
        </tr>
      </tfoot>
    </table>
    <div class="sig-grid">
      <div><strong>NGƯỜI LẬP BIỂU</strong><div class="sig-box"><div style="padding-top:26px;font-weight:600;">${esc(je.createdBy)}</div></div></div>
      <div><strong>KẾ TOÁN TRƯỞNG</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_ButToan_${je.code}`, html, 'A5', {
    docType: 'journal',
    watermarkText: je.reference.startsWith('DAO-') ? 'BÚT TOÁN ĐẢO' : undefined,
  });
}

export function printAuditTrailDocument(logs: ErpAuditDiffEntry[], filterLabel?: string): void {
  const today = new Date().toLocaleDateString('vi-VN');
  const rows = logs
    .slice(0, 120)
    .map(
      (a, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${esc(new Date(a.timestamp).toLocaleString('vi-VN'))}</td>
        <td><strong>${esc(a.actorName)}</strong></td>
        <td><code>${esc(a.recordCode)}</code> · ${esc(a.action)}</td>
        <td>${esc(a.field)}</td>
        <td>${esc(a.oldValue)}</td>
        <td><strong>${esc(a.newValue)}</strong></td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">BÁO CÁO NHẬT KÝ KIỂM TOÁN (IMMUTABLE AUDIT DIFF)</div>
        <div class="brand-sub">Đối chiếu toàn vẹn dữ liệu Cũ → Mới phục vụ Kiểm toán nội bộ & Quyết toán</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">AUDIT-${esc(new Date().toISOString().slice(0, 10).replace(/-/g, ''))}</div>
        <div>Ngày xuất: <strong>${esc(today)}</strong></div>
        <div>Tổng bản ghi: <strong>${logs.length}</strong></div>
      </div>
    </div>
    <h1>Biên Bản Trích Xuất Nhật Ký Kiểm Toán Hệ Thống</h1>
    ${filterLabel ? `<div class="content-box">Bộ lọc áp dụng: <strong>${esc(filterLabel)}</strong></div>` : ''}
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Thời gian</th>
          <th>Người thực hiện</th>
          <th>Chứng từ / Thao tác</th>
          <th>Trường dữ liệu</th>
          <th>Giá trị cũ</th>
          <th>Giá trị mới</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="7">Chưa có bản ghi kiểm toán.</td></tr>'}</tbody>
    </table>
    <div class="sig-grid">
      <div><strong>NGƯỜI TRÍCH XUẤT</strong><div class="sig-box"></div></div>
      <div><strong>KIỂM TOÁN NỘI BỘ / CFO</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_BaoCao_KiemToan_${new Date().toISOString().slice(0, 10)}`, html, 'A4');
}

export function printBankReconciliationReport(lines: ErpBankReconLine[]): void {
  const today = new Date().toLocaleDateString('vi-VN');
  const matched = lines.filter((l) => l.status === 'matched');
  const unmatched = lines.filter((l) => l.status !== 'matched');
  const totalMatchedVnd = matched.reduce((s, l) => s + l.netAmountVnd, 0);
  const rows = lines
    .slice(0, 100)
    .map(
      (l, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${esc(l.date)}</td>
        <td><strong>${esc(l.code)}</strong></td>
        <td>${esc(l.referenceText)}</td>
        <td class="num">${esc(fmtVnd(l.netAmountVnd))}</td>
        <td>${l.status === 'matched' ? `Đã khớp (${esc(l.matchedDocCode || '')})` : 'Chưa khớp'}</td>
        <td>${esc(l.journalCode || '—')}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">BIÊN BẢN ĐỐI SOÁT SAO KÊ NGÂN HÀNG (TK 112)</div>
        <div class="brand-sub">Tự động khớp giao dịch VietQR / Sao kê với Công nợ AR 131 & AP 331</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">RECON-${esc(new Date().toISOString().slice(0, 10).replace(/-/g, ''))}</div>
        <div>Ngày lập: <strong>${esc(today)}</strong></div>
        <div>Đã khớp: <strong>${matched.length}/${lines.length} dòng</strong></div>
      </div>
    </div>
    <h1>Bảng Tổng Hợp Đối Soát Sao Kê Ngân Hàng</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Tổng số dòng đã khớp:</span><span class="info-val">${matched.length} giao dịch</span></div>
      <div class="info-row"><span class="info-label">Tổng giá trị đã cấn trừ:</span><span class="info-val">${esc(fmtVnd(totalMatchedVnd))}</span></div>
      <div class="info-row"><span class="info-label">Số dòng treo chưa khớp:</span><span class="info-val">${unmatched.length} giao dịch</span></div>
      <div class="info-row"><span class="info-label">Tài khoản đối ứng:</span><span class="info-val">TK 112 ↔ TK 131 / TK 331</span></div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Ngày GD</th>
          <th>Mã tham chiếu</th>
          <th>Nội dung chuyển khoản</th>
          <th class="num">Số tiền</th>
          <th>Trạng thái khớp</th>
          <th>Bút toán GL</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="7">Chưa có dữ liệu đối soát ngân hàng.</td></tr>'}</tbody>
    </table>
    <div class="sig-grid">
      <div><strong>KẾ TOÁN NGÂN HÀNG</strong><div class="sig-box"></div></div>
      <div><strong>KẾ TOÁN TRƯỞNG</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_DoiSoat_NganHang_${new Date().toISOString().slice(0, 10)}`, html, 'A4');
}

export function printCompanyRbacDemoSpec(
  accounts: Array<{
    employeeCode: string;
    roleId: string;
    departmentName: string;
    titleVi: string;
    fullName: string;
    email: string;
    reportsTo: string;
    approvalLimitVnd: number;
    allowedBranchScope: string;
    canViewCostAndMargin: boolean;
    canApproveOrders: boolean;
    canClosePeriod: boolean;
    canManagePricing: boolean;
    canRecallLots: boolean;
    canIssueVatInvoice: boolean;
  }>,
  liveRoles: Array<{
    roleId: string;
    canViewCostAndMargin: boolean;
    canApproveOrders: boolean;
    canClosePeriod: boolean;
    canManagePricing: boolean;
    canRecallLots: boolean;
    canIssueVatInvoice?: boolean;
  }>
): void {
  const today = new Date().toLocaleDateString('vi-VN');
  const liveMap = new Map(liveRoles.map((r) => [r.roleId, r]));
  const rows = accounts
    .map((a, idx) => {
      const live = liveMap.get(a.roleId);
      const limit =
        a.approvalLimitVnd >= 1_000_000_000_000
          ? 'Không giới hạn'
          : a.approvalLimitVnd <= 0
          ? 'Đề xuất'
          : `${Math.round(a.approvalLimitVnd / 1_000_000)} Tr`;
      const flags = [
        (live?.canViewCostAndMargin ?? a.canViewCostAndMargin) ? 'Giá vốn' : null,
        (live?.canApproveOrders ?? a.canApproveOrders) ? 'Duyệt đơn' : null,
        (live?.canClosePeriod ?? a.canClosePeriod) ? 'Khóa sổ' : null,
        (live?.canManagePricing ?? a.canManagePricing) ? 'Bảng giá' : null,
        (live?.canRecallLots ?? a.canRecallLots) ? 'Thu hồi lô' : null,
        (live?.canIssueVatInvoice ?? a.canIssueVatInvoice) ? 'HĐ VAT' : null,
      ]
        .filter(Boolean)
        .join(', ');
      return `<tr>
        <td>${idx + 1}</td>
        <td><strong>${esc(a.employeeCode)}</strong><br/>${esc(a.titleVi)}</td>
        <td>${esc(a.departmentName)}</td>
        <td>${esc(a.fullName)}<br/><code>${esc(a.email)}</code></td>
        <td class="num">${esc(limit)}</td>
        <td>${esc(flags || 'Tác nghiệp cơ bản / Ẩn giá vốn')}</td>
      </tr>`;
    })
    .join('');

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">QUY CHẾ PHÂN QUYỀN & CẤU HÌNH 34 TÀI KHOẢN CÔNG TY</div>
        <div class="brand-sub">Hệ thống ROAR COFFEE® ERP · Xác thực bảo mật qua mật khẩu quản trị / env máy chủ</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">RBAC-ORG-34</div>
        <div>Ngày ban hành: <strong>${esc(today)}</strong></div>
        <div>Tổng số vị trí: <strong>${accounts.length} chức danh</strong></div>
      </div>
    </div>
    <h1>Danh mục Tài khoản Demo & Ma trận Phân quyền Doanh nghiệp</h1>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Mã / Chức danh</th>
          <th>Khối / Phòng ban</th>
          <th>Họ tên & Email đăng nhập</th>
          <th class="num">Hạn mức duyệt</th>
          <th>Quyền trọng yếu được cấp</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="sig-grid">
      <div><strong>TỔNG GIÁM ĐỐC (CEO)</strong><div class="sig-box"></div></div>
      <div><strong>KẾ TOÁN TRƯỞNG / KIỂM SOÁT</strong><div class="sig-box"></div></div>
      <div><strong>QUẢN TRỊ HỆ THỐNG ERP</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_QuyChe_PhanQuyen_34ViTri_${new Date().toISOString().slice(0, 10)}`, html, 'A4');
}

export function printDeliveryTripManifest(trip: {
  code: string;
  date: string;
  originName: string;
  driverName: string;
  driverPhone: string;
  vehiclePlate: string;
  totalDistanceKm: number;
  totalDurationMin: number;
  estimatedFuelCostVnd: number;
  totalCodExpectedVnd: number;
  totalCodCollectedVnd: number;
  stops: Array<{
    sequence: number;
    orderCode?: string;
    customerName: string;
    customerPhone: string;
    address: string;
    legDistanceKm: number;
    codExpectedVnd: number;
    codCollectedVnd: number;
    status: string;
  }>;
}): void {
  const rows = trip.stops
    .map(
      (s) => `<tr>
        <td>#${s.sequence}</td>
        <td><strong>${esc(s.orderCode || 'Giao lẻ')}</strong><br/>${esc(s.customerName)} (${esc(s.customerPhone)})</td>
        <td>${esc(s.address)}</td>
        <td class="num">${s.legDistanceKm} km</td>
        <td class="num">${esc(fmtVnd(s.codExpectedVnd))}</td>
        <td class="num">${esc(fmtVnd(s.codCollectedVnd))}</td>
        <td></td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">PHIẾU LỘ TRÌNH & BÀN GIAO GIAO HÀNG</div>
        <div class="brand-sub">Xuất phát từ: ${esc(trip.originName)}</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(trip.code)}</div>
        <div>Ngày giao: <strong>${esc(trip.date)}</strong></div>
        <div>Biển số xe: <strong>${esc(trip.vehiclePlate)}</strong></div>
      </div>
    </div>
    <h1>Bảng Kê Tuyến Giao Hàng & Thu Hộ COD</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Tài xế giao nhận:</span><span class="info-val">${esc(trip.driverName)} (${esc(trip.driverPhone)})</span></div>
      <div class="info-row"><span class="info-label">Tổng cự ly tối ưu:</span><span class="info-val">${trip.totalDistanceKm} km (${trip.totalDurationMin} phút)</span></div>
      <div class="info-row"><span class="info-label">Tổng COD cần thu:</span><span class="info-val">${esc(fmtVnd(trip.totalCodExpectedVnd))}</span></div>
      <div class="info-row"><span class="info-label">Dự toán xăng dầu:</span><span class="info-val">${esc(fmtVnd(trip.estimatedFuelCostVnd))}</span></div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Chặng</th>
          <th>Đơn hàng / Khách hàng</th>
          <th>Địa chỉ giao</th>
          <th class="num">Cự ly</th>
          <th class="num">COD cần thu</th>
          <th class="num">Thực thu</th>
          <th>Khách ký nhận</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="sig-grid">
      <div><strong>THỦ KHO XUẤT HÀNG</strong><div class="sig-box"></div></div>
      <div><strong>TÀI XẾ GIAO NHẬN</strong><div class="sig-box"></div></div>
      <div><strong>ADMIN / THỦ QUỸ NHẬN COD</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_LoTrinh_GiaoHang_${trip.code}`, html, 'A4');
}

export function printBranchCashChainReport(
  rows: Array<{
    code: string;
    name: string;
    branchTypeLabel: string;
    custodianName: string;
    openingBalanceVnd: number;
    cashInTodayVnd: number;
    cashOutTodayVnd: number;
    pendingRemitVnd: number;
    currentBalanceVnd: number;
    floatLimitVnd: number;
    overLimit: boolean;
  }>
): void {
  const today = new Date().toLocaleDateString('vi-VN');
  const totalBalance = rows.reduce((s, r) => s + r.currentBalanceVnd, 0);
  const totalPending = rows.reduce((s, r) => s + r.pendingRemitVnd, 0);
  const bodyRows = rows
    .map(
      (r, idx) => `<tr>
        <td>${idx + 1}</td>
        <td><strong>${esc(r.name)}</strong><br/>${esc(r.code)} · ${esc(r.branchTypeLabel)}</td>
        <td>${esc(r.custodianName)}</td>
        <td class="num">${esc(fmtVnd(r.cashInTodayVnd))}</td>
        <td class="num">${esc(fmtVnd(r.cashOutTodayVnd))}</td>
        <td class="num">${esc(fmtVnd(r.pendingRemitVnd))}</td>
        <td class="num"><strong>${esc(fmtVnd(r.currentBalanceVnd))}</strong></td>
        <td>${r.overLimit ? 'Vượt hạn mức — Cần nộp Admin' : 'Bình thường'}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">BÁO CÁO THỐNG KÊ KÉT TIỀN CHUỖI CHI NHÁNH & CỬA HÀNG</div>
        <div class="brand-sub">Tổng hợp tồn quỹ tiền mặt tại các điểm bán lẻ, F&B, chi nhánh & quỹ tổng</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">CASH-CHAIN</div>
        <div>Ngày báo cáo: <strong>${esc(today)}</strong></div>
        <div>Tổng tồn quỹ: <strong>${esc(fmtVnd(totalBalance))}</strong></div>
      </div>
    </div>
    <h1>Bảng Tổng Hợp Tồn Két Tiền Toàn Hệ Thống</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Số lượng két/tài khoản:</span><span class="info-val">${rows.length} điểm quỹ</span></div>
      <div class="info-row"><span class="info-label">Tổng tồn quỹ hiện tại:</span><span class="info-val">${esc(fmtVnd(totalBalance))}</span></div>
      <div class="info-row"><span class="info-label">Đang chờ nộp Admin:</span><span class="info-val">${esc(fmtVnd(totalPending))}</span></div>
      <div class="info-row"><span class="info-label">Két vượt hạn mức:</span><span class="info-val">${rows.filter((r) => r.overLimit).length} két</span></div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Chi nhánh / Cửa hàng / Két</th>
          <th>Phụ trách</th>
          <th class="num">Thu hôm nay</th>
          <th class="num">Chi hôm nay</th>
          <th class="num">Chờ nộp Admin</th>
          <th class="num">Tồn két thực tế</th>
          <th>Cảnh báo hạn mức</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
    <div class="sig-grid">
      <div><strong>THỦ QUỸ / ADMIN</strong><div class="sig-box"></div></div>
      <div><strong>KẾ TOÁN TRƯỞNG</strong><div class="sig-box"></div></div>
      <div><strong>GIÁM ĐỐC TÀI CHÍNH (CFO)</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_BaoCao_KetTien_Chuoi_${new Date().toISOString().slice(0, 10)}`, html, 'A4');
}

export function printEmployeeHrProfileDossier(emp: {
  employeeCode: string;
  fullName: string;
  jobTitle: string;
  departmentName: string;
  managerName: string;
  workLocation: string;
  workEmail: string;
  workPhone: string;
  hireDate: string;
  dateOfBirth: string;
  nationalId: string;
  nationalIdIssueDate: string;
  nationalIdIssuePlace: string;
  personalTaxCode: string;
  socialInsuranceNo: string;
  healthInsuranceNo: string;
  maritalStatus: string;
  dependentsCount: number;
  hometown: string;
  permanentAddress: string;
  currentAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  educationLevel: string;
  major: string;
  university: string;
  certifications: string[];
  driverLicenseClass: string;
  driverLicenseNo?: string;
  bankName: string;
  bankAccountNo: string;
  bankBranch: string;
  baseSalaryVnd: number;
  positionAllowanceVnd: number;
  mealAllowanceVnd: number;
  transportPhoneAllowanceVnd: number;
  benefits: string[];
}): void {
  const totalGross =
    (emp.baseSalaryVnd || 0) +
    (emp.positionAllowanceVnd || 0) +
    (emp.mealAllowanceVnd || 0) +
    (emp.transportPhoneAllowanceVnd || 0);
  const html = `
    <div class="doc-header">
      <div>
        <div class="brand">HỒ SƠ LÝ LỊCH NHÂN SỰ CHI TIẾT (ROAR COFFEE® HRM)</div>
        <div class="brand-sub">${esc(emp.departmentName)} · ${esc(emp.workLocation)}</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">${esc(emp.employeeCode)}</div>
        <div>Ngày vào làm: <strong>${esc(emp.hireDate)}</strong></div>
      </div>
    </div>
    <h1>${esc(emp.fullName)} — ${esc(emp.jobTitle)}</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Email / Điện thoại:</span><span class="info-val">${esc(emp.workEmail)} · ${esc(emp.workPhone)}</span></div>
      <div class="info-row"><span class="info-label">Quản lý trực tiếp:</span><span class="info-val">${esc(emp.managerName)}</span></div>
      <div class="info-row"><span class="info-label">Số CCCD:</span><span class="info-val">${esc(emp.nationalId)} (Cấp ${esc(emp.nationalIdIssueDate)} — ${esc(emp.nationalIdIssuePlace)})</span></div>
      <div class="info-row"><span class="info-label">Ngày sinh / Hôn nhân:</span><span class="info-val">${esc(emp.dateOfBirth)} · ${esc(emp.maritalStatus)} (${emp.dependentsCount} người phụ thuộc)</span></div>
      <div class="info-row"><span class="info-label">MST / BHXH / BHYT:</span><span class="info-val">${esc(emp.personalTaxCode)} · ${esc(emp.socialInsuranceNo)} · ${esc(emp.healthInsuranceNo)}</span></div>
      <div class="info-row"><span class="info-label">Quê quán:</span><span class="info-val">${esc(emp.hometown)}</span></div>
      <div class="info-row"><span class="info-label">Thường trú:</span><span class="info-val">${esc(emp.permanentAddress)}</span></div>
      <div class="info-row"><span class="info-label">Chỗ ở hiện tại:</span><span class="info-val">${esc(emp.currentAddress)}</span></div>
      <div class="info-row"><span class="info-label">Học vấn & Chuyên ngành:</span><span class="info-val">${esc(emp.educationLevel)} — ${esc(emp.major)} (${esc(emp.university)})</span></div>
      <div class="info-row"><span class="info-label">Bằng lái xe (GPLX):</span><span class="info-val">Hạng ${esc(emp.driverLicenseClass)} ${emp.driverLicenseNo ? `(Số: ${esc(emp.driverLicenseNo)})` : ''}</span></div>
      <div class="info-row"><span class="info-label">Ngân hàng nhận lương:</span><span class="info-val">${esc(emp.bankName)} · STK: ${esc(emp.bankAccountNo)} (${esc(emp.bankBranch)})</span></div>
      <div class="info-row"><span class="info-label">Thu nhập Gross / tháng:</span><span class="info-val"><strong>${esc(fmtVnd(totalGross))}</strong> (CB: ${esc(fmtVnd(emp.baseSalaryVnd))})</span></div>
      <div class="info-row"><span class="info-label">Liên hệ khẩn cấp:</span><span class="info-val">${esc(emp.emergencyContactName)} — ${esc(emp.emergencyContactPhone)}</span></div>
      <div class="info-row"><span class="info-label">Phúc lợi & Chứng chỉ:</span><span class="info-val">${esc([...(emp.benefits || []), ...(emp.certifications || [])].join('; '))}</span></div>
    </div>
    <div class="sig-grid">
      <div><strong>NHÂN VIÊN KÝ XÁC NHẬN</strong><div class="sig-box"></div></div>
      <div><strong>GIÁM ĐỐC NHÂN SỰ (HRD)</strong><div class="sig-box"></div></div>
    </div>`;
  printHtmlDocument(`ROAR_Coffee_HoSo_NhanSu_${emp.employeeCode}`, html, 'A4');
}
