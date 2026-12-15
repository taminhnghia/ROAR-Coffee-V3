import type {
  ErpDebtEntry,
  ErpRfqRecord,
  ErpSalesOrder,
} from '../types/erpTypes';
import {
  loadPrintBrandConfig,
  type ErpPrintBrandConfig,
} from './erpPrintConfig';

export interface ErpPortalLineItem {
  sku: string;
  name: string;
  unit: string;
  qty: number;
  bonusQty?: number;
  unitPriceVnd: number;
  discountPct?: number;
  lineTotalVnd: number;
}

export interface ErpPortalDocumentPayload {
  v: 1;
  docType: 'so' | 'po' | 'debt';
  code: string;
  title: string;
  partnerRoleLabel: string;
  partnerName: string;
  partnerPhone?: string;
  warehouseName?: string;
  ownerName?: string;
  date: string;
  dueDate?: string;
  stageIndex: number; // 0..3
  stageLabels: string[];
  statusLabel: string;
  lines: ErpPortalLineItem[];
  subtotalVnd: number;
  discountVnd: number;
  taxVnd: number;
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
  note?: string;
  sharedAt: string;
  brand: Pick<
    ErpPrintBrandConfig,
    | 'companyName'
    | 'companySubtitle'
    | 'taxCode'
    | 'address'
    | 'phone'
    | 'website'
    | 'bankBin'
    | 'bankName'
    | 'bankAccountNo'
    | 'bankAccountName'
    | 'showVietQr'
  >;
}

function toBase64Url(utf8Text: string): string {
  const bytes = new TextEncoder().encode(utf8Text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(encoded.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodePortalPayload(payload: ErpPortalDocumentPayload): string {
  return toBase64Url(JSON.stringify(payload));
}

export function decodePortalPayload(encoded: string): ErpPortalDocumentPayload | null {
  try {
    if (!encoded || encoded.length > 24000) return null;
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<ErpPortalDocumentPayload>;
    if (!parsed || parsed.v !== 1 || !parsed.code || !parsed.partnerName) return null;
    return parsed as ErpPortalDocumentPayload;
  } catch {
    return null;
  }
}

export function buildPortalShareUrl(payload: ErpPortalDocumentPayload): string {
  const token = encodePortalPayload(payload);
  if (typeof window === 'undefined') return `?nexo_portal=${token}`;
  return `${window.location.origin}${window.location.pathname}?nexo_portal=${token}`;
}

function getBrandSnapshot(): ErpPortalDocumentPayload['brand'] {
  const b = loadPrintBrandConfig();
  return {
    companyName: b.companyName,
    companySubtitle: b.companySubtitle,
    taxCode: b.taxCode,
    address: b.address,
    phone: b.phone,
    website: b.website,
    bankBin: b.bankBin,
    bankName: b.bankName,
    bankAccountNo: b.bankAccountNo,
    bankAccountName: b.bankAccountName,
    showVietQr: b.showVietQr,
  };
}

export function createSalesOrderPortalPayload(
  so: ErpSalesOrder,
  linkedDebt?: ErpDebtEntry
): ErpPortalDocumentPayload {
  const effectiveTotalVnd =
    linkedDebt?.totalAmountVnd ?? so.actualDeliveredTotalVnd ?? so.totalVnd;
  const paidVnd =
    linkedDebt?.paidAmountVnd ??
    so.depositPaidVnd ??
    (so.paymentStatus === 'paid' ? effectiveTotalVnd : 0);
  const remainingVnd = linkedDebt
    ? linkedDebt.remainingAmountVnd
    : Math.max(0, effectiveTotalVnd - paidVnd);
  const stageIndex =
    so.paymentStatus === 'paid' && so.deliveryStatus === 'delivered'
      ? 3
      : so.deliveryStatus === 'delivered' || so.deliveryStatus === 'partial'
        ? 2
        : so.status === 'confirmed'
          ? 1
          : 0;
  const statusLabel =
    so.status === 'cancelled'
      ? 'Đã hủy'
      : so.paymentStatus === 'paid' && so.deliveryStatus === 'delivered'
        ? 'Đã hoàn tất & thanh toán 100%'
        : so.deliveryStatus === 'delivered'
          ? 'Đã giao hàng — chờ thanh toán theo thực xuất'
          : so.deliveryStatus === 'partial'
            ? 'Đã giao một phần — đối soát theo thực xuất'
            : so.status === 'confirmed'
              ? 'Đã xác nhận đơn — đang soạn kho'
              : 'Bản nháp / Chờ xác nhận';

  return {
    v: 1,
    docType: 'so',
    code: so.code,
    title: 'Đơn Đặt Hàng & Xác Nhận Thanh Toán (SO)',
    partnerRoleLabel: 'Khách hàng / Đại lý',
    partnerName: so.customerName,
    partnerPhone: so.customerPhone,
    warehouseName: so.warehouseName,
    ownerName: so.salesRep,
    date: so.createdAt.slice(0, 10),
    dueDate: so.dueDate,
    stageIndex,
    stageLabels: ['Tiếp nhận đơn', 'Xác nhận & Giữ kho', 'Xuất kho giao hàng', 'Hoàn tất thanh toán'],
    statusLabel,
    lines: so.lines.map((l) => ({
      sku: l.sku,
      name: l.productName,
      unit: l.unit,
      qty: l.qty,
      bonusQty: l.bonusQty || 0,
      unitPriceVnd: l.unitPriceVnd,
      discountPct: l.discountPct || 0,
      lineTotalVnd: l.lineTotalVnd,
    })),
    subtotalVnd: so.subtotalVnd,
    discountVnd: so.discountVnd,
    taxVnd: 0,
    totalVnd: so.totalVnd,
    paidVnd,
    remainingVnd,
    note: so.note,
    sharedAt: new Date().toISOString(),
    brand: getBrandSnapshot(),
  };
}

export function createPurchaseOrderPortalPayload(
  rfq: ErpRfqRecord,
  linkedDebt?: ErpDebtEntry
): ErpPortalDocumentPayload {
  const chosen = rfq.quotes.find((q) => q.selected) || rfq.quotes[0];
  const subtotalVnd = rfq.subtotalVnd || rfq.poQty * rfq.poUnitPriceVnd;
  const taxVnd = rfq.taxVnd || 0;
  const totalVnd = rfq.totalVnd || subtotalVnd + taxVnd;
  const paidVnd =
    linkedDebt?.paidAmountVnd ??
    (rfq.status === 'matched_paid' ? totalVnd : 0);
  const remainingVnd = Math.max(0, totalVnd - paidVnd);
  const stageIndex =
    rfq.status === 'matched_paid'
      ? 3
      : rfq.status === 'received'
        ? 2
        : rfq.status === 'po_issued'
          ? 1
          : 0;
  const lines: ErpPortalLineItem[] =
    rfq.lines && rfq.lines.length > 0
      ? rfq.lines.map((l) => ({
          sku: l.sku,
          name: l.productName,
          unit: l.unit,
          qty: l.qty,
          unitPriceVnd: l.unitPriceVnd,
          lineTotalVnd: l.lineTotalVnd,
        }))
      : [
          {
            sku: rfq.sku,
            name: rfq.itemName,
            unit: rfq.unit,
            qty: rfq.poQty,
            unitPriceVnd: rfq.poUnitPriceVnd,
            lineTotalVnd: subtotalVnd,
          },
        ];

  return {
    v: 1,
    docType: 'po',
    code: rfq.code,
    title: 'Đơn Đặt Mua Hàng Đối Tác (Purchase Order)',
    partnerRoleLabel: 'Nhà cung cấp',
    partnerName: rfq.vendorName || chosen?.vendorName || 'Nhà cung cấp',
    warehouseName: rfq.warehouseName || 'Kho Tổng Trung tâm',
    ownerName: rfq.buyerName || 'Bộ phận Mua hàng',
    date: (rfq.createdAt || new Date().toISOString()).slice(0, 10),
    dueDate: rfq.expectedDate,
    stageIndex,
    stageLabels: ['So sánh báo giá', 'Phát hành PO', 'Đã nhập kho', 'Đối khớp & Thanh toán'],
    statusLabel:
      rfq.status === 'matched_paid'
        ? 'Đã đối khớp 3 chiều & tất toán'
        : rfq.status === 'received'
          ? 'Đã nhập kho hoàn tất'
          : rfq.status === 'po_issued'
            ? 'Đã phát hành Đơn mua — Chờ giao hàng'
            : 'Đang so sánh báo giá (RFQ)',
    lines,
    subtotalVnd,
    discountVnd: 0,
    taxVnd,
    totalVnd,
    paidVnd,
    remainingVnd,
    note: rfq.note,
    sharedAt: new Date().toISOString(),
    brand: getBrandSnapshot(),
  };
}

export function createDebtPortalPayload(debt: ErpDebtEntry): ErpPortalDocumentPayload {
  const isAr = debt.type === 'receivable';
  const stageIndex =
    debt.status === 'paid' || debt.remainingAmountVnd <= 0
      ? 2
      : debt.paidAmountVnd > 0
        ? 1
        : 0;
  const lines: ErpPortalLineItem[] =
    debt.payments.length > 0
      ? debt.payments.map((p, idx) => ({
          sku: p.journalCode || `TT-${idx + 1}`,
          name: `${p.date} · ${p.note || 'Đợt thanh toán công nợ'} (${p.method === 'bank' ? 'Chuyển khoản' : 'Tiền mặt'})`,
          unit: 'Đợt',
          qty: 1,
          unitPriceVnd: p.amountVnd,
          lineTotalVnd: p.amountVnd,
        }))
      : [
          {
            sku: debt.sourceDocCode,
            name: `Công nợ phát sinh từ chứng từ ${debt.sourceDocCode} (TK ${debt.accountCode})`,
            unit: 'Khoản',
            qty: 1,
            unitPriceVnd: debt.totalAmountVnd,
            lineTotalVnd: debt.totalAmountVnd,
          },
        ];

  return {
    v: 1,
    docType: 'debt',
    code: debt.code,
    title: isAr
      ? 'Giấy Báo & Đối Chiếu Công Nợ Phải Thu (TK 131)'
      : 'Bảng Kê Đối Chiếu Công Nợ Phải Trả (TK 331)',
    partnerRoleLabel: isAr ? 'Khách hàng' : 'Nhà cung cấp',
    partnerName: debt.partnerName,
    date: (debt.createdAt || new Date().toISOString()).slice(0, 10),
    dueDate: debt.dueDate,
    stageIndex,
    stageLabels: ['Ghi nhận công nợ', 'Thanh toán từng phần', 'Tất toán 100%'],
    statusLabel:
      debt.status === 'paid' || debt.remainingAmountVnd <= 0
        ? 'Đã tất toán 100%'
        : debt.status === 'overdue'
          ? 'Quá hạn thanh toán'
          : debt.paidAmountVnd > 0
            ? 'Đang thanh toán một phần'
            : 'Chờ thanh toán',
    lines,
    subtotalVnd: debt.totalAmountVnd,
    discountVnd: 0,
    taxVnd: 0,
    totalVnd: debt.totalAmountVnd,
    paidVnd: debt.paidAmountVnd,
    remainingVnd: debt.remainingAmountVnd,
    sharedAt: new Date().toISOString(),
    brand: getBrandSnapshot(),
  };
}
