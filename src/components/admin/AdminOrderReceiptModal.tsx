import React, { useMemo, useState } from 'react';
import { Printer, Receipt, FileText, X, QrCode, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

export interface PrintableOrderItem {
  product_name_vi?: string;
  product_name_en?: string;
  product_name?: string;
  sku?: string;
  product_sku?: string;
  variant_label?: string;
  quantity: number;
  unit_price_vnd?: number;
  unit_price?: number;
  line_total_vnd?: number;
  line_total?: number;
}

export interface PrintableOrder {
  id?: number;
  order_number?: string;
  orderNumber?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  shipping_address?: string;
  subtotal?: number;
  discount_amount?: number;
  points_discount?: number;
  shipping_fee?: number;
  total?: number;
  voucher_code?: string | null;
  payment_method?: string;
  payment_status?: string;
  order_status?: string;
  tracking_code?: string;
  notes?: string;
  created_at?: string;
  items?: PrintableOrderItem[];
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtVnd(n: unknown): string {
  return `${Math.round(Number(n || 0)).toLocaleString('vi-VN')}₫`;
}

export const AdminOrderReceiptModal: React.FC<{
  order: PrintableOrder;
  onClose: () => void;
}> = ({ order, onClose }) => {
  const { t } = useI18n();
  const [paperMode, setPaperMode] = useState<'thermal80' | 'a5'>('thermal80');
  const [printing, setPrinting] = useState(false);

  const orderNo = String(order.order_number || order.orderNumber || 'RC-ORDER');
  const createdStr = String(order.created_at || new Date().toISOString()).slice(0, 19).replace('T', ' ');
  const items = useMemo(() => (Array.isArray(order.items) ? order.items : []), [order.items]);
  const totalQty = items.reduce((s, it) => s + Number(it.quantity || 1), 0);

  const trackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/orders/track?order=${encodeURIComponent(orderNo)}`
      : `https://roarcoffee.vn/orders/track?order=${encodeURIComponent(orderNo)}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(trackUrl)}`;

  const paymentMethodLabel = (() => {
    const pm = String(order.payment_method || 'cod').toLowerCase();
    if (pm === 'cash') return 'Tiền mặt (POS)';
    if (pm === 'vietqr' || pm === 'bank_transfer') return 'Chuyển khoản VietQR';
    if (pm === 'wallet') return 'Ví ROAR';
    if (pm === 'points') return 'Điểm thưởng ROAR';
    return 'Thu hộ COD';
  })();

  const isPaid = String(order.payment_status || '') === 'paid';
  const codCollectAmount = isPaid ? 0 : Math.max(0, Number(order.total || 0));

  const buildPrintableHtml = (mode: 'thermal80' | 'a5'): string => {
    const rowsHtml = items
      .map((it) => {
        const name = escapeHtml(it.product_name_vi || it.product_name || it.product_name_en || 'Sản phẩm ROAR');
        const variant = escapeHtml(it.variant_label || '');
        const sku = escapeHtml(it.sku || it.product_sku || '');
        const qty = Number(it.quantity || 1);
        const unit = Number(it.unit_price_vnd ?? it.unit_price ?? 0);
        const line = Number(it.line_total_vnd ?? it.line_total ?? unit * qty);

        if (mode === 'thermal80') {
          return `
            <div class="item-row">
              <div class="item-title">${name}</div>
              <div class="item-meta">
                <span>${variant || sku} · ${qty} × ${fmtVnd(unit)}</span>
                <span class="mono bold">${fmtVnd(line)}</span>
              </div>
            </div>
          `;
        }
        return `
          <tr>
            <td>
              <div class="bold">${name}</div>
              <div class="muted">${[sku, variant].filter(Boolean).join(' · ')}</div>
            </td>
            <td class="num">${qty}</td>
            <td class="num">${fmtVnd(unit)}</td>
            <td class="num bold">${fmtVnd(line)}</td>
          </tr>
        `;
      })
      .join('');

    if (mode === 'thermal80') {
      return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa đơn ${escapeHtml(orderNo)}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 4mm 3mm;
      width: 74mm;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #111;
      font-size: 11px;
      line-height: 1.38;
      background: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
    .muted { color: #444; font-size: 10px; }
    .hr { border-top: 1px dashed #333; margin: 7px 0; }
    .brand { font-size: 15px; font-weight: 800; letter-spacing: 0.08em; }
    .meta-line { display: flex; justify-content: space-between; gap: 6px; font-size: 10.5px; margin: 2px 0; }
    .item-row { padding: 4px 0; border-bottom: 1px dotted #ccc; }
    .item-title { font-weight: 600; font-size: 11px; }
    .item-meta { display: flex; justify-content: space-between; font-size: 10.5px; margin-top: 2px; color: #222; }
    .total-line { display: flex; justify-content: space-between; font-size: 14px; font-weight: 800; margin-top: 4px; }
    .qr-box { margin-top: 8px; text-align: center; }
    .qr-box img { width: 96px; height: 96px; display: inline-block; }
  </style>
</head>
<body>
  <div class="center">
    <div class="brand">ROAR COFFEE®</div>
    <div class="muted">Khơi Bản Lĩnh · Đậm Chất Riêng</div>
    <div class="muted">Hotline: 0904 313 192 · roarcoffee.vn</div>
  </div>
  <div class="hr"></div>
  <div class="center bold" style="font-size:12px;">HÓA ĐƠN BÁN HÀNG</div>
  <div class="meta-line"><span>Số đơn:</span><span class="mono bold">${escapeHtml(orderNo)}</span></div>
  <div class="meta-line"><span>Ngày giờ:</span><span class="mono">${escapeHtml(createdStr)}</span></div>
  <div class="meta-line"><span>Khách hàng:</span><span>${escapeHtml(order.customer_name || 'Khách lẻ')}</span></div>
  ${order.customer_phone ? `<div class="meta-line"><span>Điện thoại:</span><span class="mono">${escapeHtml(order.customer_phone)}</span></div>` : ''}
  <div class="meta-line"><span>Thanh toán:</span><span>${escapeHtml(paymentMethodLabel)}</span></div>
  <div class="hr"></div>
  ${rowsHtml}
  <div class="hr"></div>
  <div class="meta-line"><span>Tạm tính (${totalQty} SP):</span><span class="mono">${fmtVnd(order.subtotal ?? order.total)}</span></div>
  ${Number(order.discount_amount || 0) > 0 ? `<div class="meta-line"><span>Giảm giá${order.voucher_code ? ` (${escapeHtml(order.voucher_code)})` : ''}:</span><span class="mono">-${fmtVnd(order.discount_amount)}</span></div>` : ''}
  ${Number(order.points_discount || 0) > 0 ? `<div class="meta-line"><span>Trừ điểm ROAR:</span><span class="mono">-${fmtVnd(order.points_discount)}</span></div>` : ''}
  ${Number(order.shipping_fee || 0) > 0 ? `<div class="meta-line"><span>Phí vận chuyển:</span><span class="mono">${fmtVnd(order.shipping_fee)}</span></div>` : ''}
  <div class="total-line"><span>TỔNG CỘNG:</span><span class="mono">${fmtVnd(order.total)}</span></div>
  <div class="meta-line" style="margin-top:4px;"><span>Trạng thái:</span><span class="bold">${isPaid ? 'ĐÃ THANH TOÁN' : `THU COD: ${fmtVnd(codCollectAmount)}`}</span></div>
  ${order.notes ? `<div class="hr"></div><div class="muted">Ghi chú: ${escapeHtml(order.notes)}</div>` : ''}
  <div class="hr"></div>
  <div class="qr-box">
    <img src="${qrImgUrl}" alt="QR Tra cứu" />
    <div class="muted" style="margin-top:3px;">Quét QR để tra cứu đơn & tích điểm</div>
    <div class="muted" style="margin-top:4px;">Cảm ơn bạn đã đồng hành cùng ROAR COFFEE®!</div>
  </div>
</body>
</html>`;
    }

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Phiếu giao hàng ${escapeHtml(orderNo)}</title>
  <style>
    @page { size: A5 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #161616;
      font-size: 11px;
      line-height: 1.42;
      background: #fff;
    }
    .sheet { border: 1.5px solid #1a1a1a; border-radius: 6px; padding: 12px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #1a1a1a; padding-bottom: 10px; margin-bottom: 10px; }
    .brand { font-size: 18px; font-weight: 800; color: #00552B; letter-spacing: 0.06em; }
    .muted { color: #555; font-size: 10px; }
    .bold { font-weight: 700; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
    .box { border: 1px solid #d4d4d4; border-radius: 5px; padding: 8px; }
    .box-label { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #00552B; font-weight: 700; margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; border-bottom: 1.5px solid #1a1a1a; padding: 5px 4px; color: #333; }
    td { padding: 6px 4px; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
    .num { text-align: right; font-family: 'JetBrains Mono', ui-monospace, monospace; white-space: nowrap; }
    .cod-box { background: #f8f5ef; border: 1.5px solid #00552B; border-radius: 6px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
    .cod-amount { font-size: 18px; font-weight: 800; color: #00552B; font-family: 'JetBrains Mono', ui-monospace, monospace; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 14px; text-align: center; font-size: 10px; color: #444; }
    .sign-line { border-top: 1px dotted #888; margin-top: 28px; padding-top: 4px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <div class="brand">ROAR COFFEE®</div>
        <div class="muted">Xưởng rang & Phân phối Cà phê Đặc sản Tây Nguyên</div>
        <div class="muted">Hotline: 0904 313 192 · Email: hello@roarcoffee.vn</div>
      </div>
      <div style="text-align:right;">
        <div class="bold" style="font-size:13px;">PHIẾU ĐÓNG GÓI & GIAO HÀNG</div>
        <div class="mono bold" style="font-size:13px;color:#00552B;">${escapeHtml(orderNo)}</div>
        ${order.tracking_code ? `<div class="mono muted">Vận đơn: ${escapeHtml(order.tracking_code)}</div>` : ''}
        <div class="muted">${escapeHtml(createdStr)}</div>
      </div>
    </div>

    <div class="grid2">
      <div class="box">
        <div class="box-label">Người nhận hàng</div>
        <div class="bold" style="font-size:12px;">${escapeHtml(order.customer_name || 'Khách hàng ROAR')}</div>
        <div class="mono">${escapeHtml(order.customer_phone || '—')}</div>
        <div style="margin-top:2px;">${escapeHtml(order.shipping_address || 'Nhận tại Showroom ROAR')}</div>
      </div>
      <div class="box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div>
          <div class="box-label">Thông tin kiện hàng</div>
          <div>Tổng số lượng: <strong class="mono">${totalQty} SP</strong></div>
          <div>Thanh toán: <strong>${escapeHtml(paymentMethodLabel)}</strong></div>
          <div>Trạng thái: <strong>${isPaid ? 'Đã thanh toán' : 'Thu hộ COD'}</strong></div>
        </div>
        <img src="${qrImgUrl}" width="72" height="72" alt="QR" />
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Sản phẩm / Quy cách</th>
          <th class="num">SL</th>
          <th class="num">Đơn giá</th>
          <th class="num">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="margin-left:auto;max-width:230px;font-size:11px;">
      <div style="display:flex;justify-content:space-between;padding:2px 0;"><span>Tạm tính:</span><span class="mono">${fmtVnd(order.subtotal ?? order.total)}</span></div>
      ${Number(order.discount_amount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;padding:2px 0;"><span>Giảm giá:</span><span class="mono">-${fmtVnd(order.discount_amount)}</span></div>` : ''}
      ${Number(order.points_discount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;padding:2px 0;"><span>Trừ điểm ROAR:</span><span class="mono">-${fmtVnd(order.points_discount)}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;padding:2px 0;"><span>Phí vận chuyển:</span><span class="mono">${fmtVnd(order.shipping_fee || 0)}</span></div>
    </div>

    <div class="cod-box">
      <div>
        <div class="bold" style="color:#00552B;">${isPaid ? 'TIỀN THU NGƯỜI NHẬN (ĐÃ THANH TOÁN TRƯỚC)' : 'TIỀN THU HỘ NGƯỜI NHẬN (COD)'}</div>
        <div class="muted">${order.notes ? `Ghi chú: ${escapeHtml(order.notes)}` : 'Kiểm tra nguyên vẹn niêm phong van 1 chiều trước khi nhận.'}</div>
      </div>
      <div class="cod-amount">${fmtVnd(codCollectAmount)}</div>
    </div>

    <div class="sign-grid">
      <div>
        <div class="bold">Nhân viên đóng gói / Xưởng rang</div>
        <div class="sign-line">Ký & ghi rõ họ tên</div>
      </div>
      <div>
        <div class="bold">Khách hàng xác nhận nhận đủ</div>
        <div class="sign-line">Ký & ghi rõ họ tên</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  };

  const handlePrint = () => {
    if (printing || typeof document === 'undefined') return;
    setPrinting(true);
    const html = buildPrintableHtml(paperMode);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      setPrinting(false);
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const trigger = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          setPrinting(false);
        }, 1200);
      }
    };

    const imgs = Array.from(doc.images);
    if (imgs.length === 0) {
      window.setTimeout(trigger, 120);
      return;
    }
    let done = false;
    let remaining = imgs.length;
    const onDone = () => {
      remaining -= 1;
      if (!done && remaining <= 0) {
        done = true;
        window.setTimeout(trigger, 120);
      }
    };
    imgs.forEach((img) => {
      if (img.complete) onDone();
      else {
        img.addEventListener('load', onDone, { once: true });
        img.addEventListener('error', onDone, { once: true });
      }
    });
    window.setTimeout(() => {
      if (!done) {
        done = true;
        trigger();
      }
    }, 1500);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#16221D] rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 dark:border-[#2C4238] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#2C4238] flex items-center justify-between gap-3 sticky top-0 bg-white dark:bg-[#16221D] z-10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#6EE7A8]">
              {t('Trạm In Hóa Đơn & Phiếu Đóng Gói', 'Receipt & Packing Slip Print Studio')}
            </p>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-mono">{orderNo}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#22342C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Paper Format Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2C4238] p-1 bg-slate-50 dark:bg-[#0E1512]">
              <button
                type="button"
                onClick={() => setPaperMode('thermal80')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  paperMode === 'thermal80'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                {t('Bill nhiệt K80 (80mm)', '80mm Thermal Bill')}
              </button>
              <button
                type="button"
                onClick={() => setPaperMode('a5')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  paperMode === 'a5'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                {t('Phiếu giao hàng A5', 'A5 Packing Slip')}
              </button>
            </div>

            <button
              type="button"
              disabled={printing}
              onClick={handlePrint}
              className="px-4 py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              {printing ? t('Đang mở hộp thoại in...', 'Preparing print...') : t('In / Lưu PDF ngay', 'Print / Save PDF')}
            </button>
          </div>

          {/* Live Preview Paper */}
          <div className="bg-slate-100 dark:bg-[#0E1512] rounded-xl p-4 sm:p-6 flex justify-center border border-slate-200 dark:border-[#2C4238]">
            <div
              className={`bg-white text-[#161616] shadow-md rounded-lg border border-slate-200 p-5 text-xs ${
                paperMode === 'thermal80' ? 'w-full max-w-[310px]' : 'w-full max-w-[540px]'
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-dashed border-slate-300 pb-3 mb-3">
                <div>
                  <p className="text-base font-extrabold tracking-wider text-[#00552B]">ROAR COFFEE®</p>
                  <p className="text-[10px] text-slate-500">Hotline: 0904 313 192 · roarcoffee.vn</p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold text-slate-900">{orderNo}</p>
                  <p className="text-[10px] text-slate-500">{createdStr}</p>
                </div>
              </div>

              <div className="space-y-1 text-[11px] mb-3 pb-3 border-b border-dashed border-slate-300">
                <p>
                  <span className="text-slate-500">{t('Khách hàng:', 'Customer:')}</span>{' '}
                  <strong>{order.customer_name || 'Khách lẻ'}</strong>
                </p>
                {order.customer_phone && (
                  <p>
                    <span className="text-slate-500">{t('Điện thoại:', 'Phone:')}</span>{' '}
                    <span className="font-mono">{order.customer_phone}</span>
                  </p>
                )}
                {order.shipping_address && (
                  <p>
                    <span className="text-slate-500">{t('Địa chỉ:', 'Address:')}</span> {order.shipping_address}
                  </p>
                )}
                <p className="flex items-center justify-between pt-1">
                  <span className="text-slate-500">{paymentMethodLabel}</span>
                  <span className={`font-bold inline-flex items-center gap-1 ${isPaid ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {isPaid && <CheckCircle2 className="w-3 h-3" />}
                    {isPaid ? t('ĐÃ THANH TOÁN', 'PAID') : `COD: ${fmtVnd(codCollectAmount)}`}
                  </span>
                </p>
              </div>

              <div className="space-y-2 mb-3 pb-3 border-b border-dashed border-slate-300">
                {items.map((it, idx) => {
                  const qty = Number(it.quantity || 1);
                  const unit = Number(it.unit_price_vnd ?? it.unit_price ?? 0);
                  const line = Number(it.line_total_vnd ?? it.line_total ?? unit * qty);
                  return (
                    <div key={idx} className="flex items-start justify-between gap-2 text-[11px]">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{it.product_name_vi || it.product_name || 'ROAR Coffee'}</p>
                        <p className="text-[10px] text-slate-500">
                          {it.variant_label || it.sku} · {qty} × {fmtVnd(unit)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold shrink-0">{fmtVnd(line)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Tạm tính:', 'Subtotal:')}</span>
                  <span className="font-mono">{fmtVnd(order.subtotal ?? order.total)}</span>
                </div>
                {Number(order.discount_amount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{t('Giảm giá:', 'Discount:')}</span>
                    <span className="font-mono">-{fmtVnd(order.discount_amount)}</span>
                  </div>
                )}
                {Number(order.points_discount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{t('Trừ điểm ROAR:', 'Points redeemed:')}</span>
                    <span className="font-mono">-{fmtVnd(order.points_discount)}</span>
                  </div>
                )}
                {Number(order.shipping_fee || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{t('Phí giao hàng:', 'Shipping:')}</span>
                    <span className="font-mono">{fmtVnd(order.shipping_fee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-[#00552B] pt-1.5 border-t border-slate-200">
                  <span>{t('TỔNG CỘNG:', 'TOTAL:')}</span>
                  <span className="font-mono">{fmtVnd(order.total)}</span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-dashed border-slate-300 flex items-center justify-center gap-2 text-[10px] text-slate-500">
                <QrCode className="w-4 h-4 text-[#00552B]" />
                <span>{t('Bản in sẽ tự động kèm mã QR tra cứu đơn hàng.', 'Printed sheet automatically embeds the order tracking QR code.')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
