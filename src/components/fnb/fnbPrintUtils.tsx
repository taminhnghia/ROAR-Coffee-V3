import React, { useEffect, useState } from 'react';

export type ThermalPaperFormat = 'a4' | 'k80' | 'k58';

/**
 * Formats a numeric value using Vietnamese `.` thousand separators (e.g. 150000000 -> "150.000.000").
 */
export function formatDotNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Math.round(val).toLocaleString('vi-VN');
}

/**
 * Parses a Vietnamese formatted numeric string ("150.000.000") back to a clean integer.
 */
export function parseDotNumber(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number(digits) || 0;
}

interface VndNumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChangeValue: (next: number) => void;
  min?: number;
  max?: number;
}

/**
 * Clean VND / integer numeric input displaying `.` thousand separators (e.g. 45.000, 150.000.000)
 * while allowing smooth keyboard editing on both desktop and mobile.
 */
export const VndNumberInput: React.FC<VndNumberInputProps> = ({
  value,
  onChangeValue,
  min = 0,
  max,
  className = '',
  ...rest
}) => {
  const [text, setText] = useState<string>(() => formatDotNumber(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(formatDotNumber(value));
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw.trim()) {
      setText('');
      onChangeValue(min);
      return;
    }
    let num = parseDotNumber(raw);
    if (typeof max === 'number' && num > max) num = max;
    setText(formatDotNumber(num));
    onChangeValue(num);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    let num = parseDotNumber(text);
    if (num < min) num = min;
    if (typeof max === 'number' && num > max) num = max;
    setText(formatDotNumber(num));
    onChangeValue(num);
    rest.onBlur?.(e);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      value={text}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onBlur={handleBlur}
      onChange={handleChange}
      className={className}
    />
  );
};

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Prints self-contained HTML inside a hidden iframe (safe inside AI Studio iframes — never calls window.open).
 */
export function printIsolatedHtml(html: string) {
  if (typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const runPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  iframe.onload = () => setTimeout(runPrint, 180);
  setTimeout(runPrint, 600);
}

export interface ThermalReceiptItem {
  name: string;
  qtyText: string;
  priceText?: string;
  totalText?: string;
  note?: string;
}

/**
 * Prints an Order Slip / Purchase Order / Shift Handover in A4, K80 (80mm thermal), or K58 (58mm thermal).
 */
export function printThermalOrderReceipt(opts: {
  format: ThermalPaperFormat;
  shopName: string;
  docTitle: string;
  docCode?: string;
  metaLines?: Array<{ label: string; value: string }>;
  items: ThermalReceiptItem[];
  totalLabel?: string;
  totalValue?: string;
  footerNote?: string;
}) {
  const {
    format,
    shopName,
    docTitle,
    docCode = '',
    metaLines = [],
    items,
    totalLabel = 'TỔNG CỘNG',
    totalValue = '',
    footerNote = '',
  } = opts;

  const isThermal = format === 'k80' || format === 'k58';
  const pageWidthMm = format === 'k58' ? 58 : format === 'k80' ? 80 : 210;
  const contentWidthMm = format === 'k58' ? 52 : format === 'k80' ? 72 : 186;
  const baseFontPx = format === 'k58' ? 10 : format === 'k80' ? 11.5 : 13;
  const nowStr = new Date().toLocaleString('vi-VN');

  const rowsHtml = items
    .map(
      (it, idx) => `
      <tr>
        <td style="padding:${isThermal ? '4px 0' : '8px 6px'};border-bottom:1px dashed #ccc;vertical-align:top;">
          <div style="font-weight:700;">${isThermal ? '' : `${idx + 1}. `}${escapeHtml(it.name)}</div>
          ${it.note ? `<div style="font-size:${baseFontPx - 2}px;color:#555;">${escapeHtml(it.note)}</div>` : ''}
        </td>
        <td style="padding:${isThermal ? '4px 4px' : '8px 6px'};border-bottom:1px dashed #ccc;text-align:right;white-space:nowrap;vertical-align:top;font-family:monospace;font-weight:700;">
          ${escapeHtml(it.qtyText)}
        </td>
        ${
          it.totalText || it.priceText
            ? `<td style="padding:${isThermal ? '4px 0' : '8px 6px'};border-bottom:1px dashed #ccc;text-align:right;white-space:nowrap;vertical-align:top;font-family:monospace;font-weight:700;">
                ${escapeHtml(it.totalText || it.priceText || '')}
              </td>`
            : ''
        }
      </tr>`
    )
    .join('');

  const hasMoneyCol = items.some((i) => Boolean(i.totalText || i.priceText));

  const metaHtml = metaLines
    .map(
      (m) => `
      <div style="display:flex;justify-content:space-between;gap:8px;font-size:${baseFontPx - 1}px;margin-bottom:2px;">
        <span style="color:#555;">${escapeHtml(m.label)}:</span>
        <span style="font-weight:700;text-align:right;">${escapeHtml(m.value)}</span>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)} — ${escapeHtml(shopName)}</title>
  <style>
    @page {
      size: ${isThermal ? `${pageWidthMm}mm auto` : 'A4 portrait'};
      margin: ${isThermal ? '3mm' : '12mm'};
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Be Vietnam Pro", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: ${baseFontPx}px;
      color: #111;
      background: #fff;
    }
    .sheet {
      width: ${isThermal ? `${contentWidthMm}mm` : '100%'};
      max-width: ${contentWidthMm}mm;
      margin: 0 auto;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div style="text-align:center;border-bottom:${isThermal ? '1.5px dashed #111' : '2px solid #00552B'};padding-bottom:${isThermal ? '6px' : '12px'};margin-bottom:${isThermal ? '8px' : '14px'};">
      <div style="font-weight:800;font-size:${isThermal ? baseFontPx + 3 : 18}px;letter-spacing:0.04em;color:${isThermal ? '#000' : '#004A25'};text-transform:uppercase;">
        ${escapeHtml(shopName)}
      </div>
      <div style="font-weight:700;font-size:${isThermal ? baseFontPx + 1 : 15}px;margin-top:3px;">
        ${escapeHtml(docTitle)}
      </div>
      <div style="font-size:${baseFontPx - 2}px;color:#555;margin-top:2px;font-family:monospace;">
        ${docCode ? `${escapeHtml(docCode)} · ` : ''}${escapeHtml(nowStr)}
      </div>
    </div>

    ${metaHtml ? `<div style="margin-bottom:${isThermal ? '8px' : '14px'};padding-bottom:6px;border-bottom:1px dashed #bbb;">${metaHtml}</div>` : ''}

    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr style="border-bottom:1.5px solid #111;font-size:${baseFontPx - 1}px;text-transform:uppercase;">
          <th style="text-align:left;padding:4px 0;">Hạng mục</th>
          <th style="text-align:right;padding:4px 4px;">SL</th>
          ${hasMoneyCol ? '<th style="text-align:right;padding:4px 0;">Thành tiền</th>' : ''}
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${
      totalValue
        ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding-top:8px;border-top:1.5px solid #111;font-size:${baseFontPx + 2}px;font-weight:800;">
            <span>${escapeHtml(totalLabel)}</span>
            <span style="font-family:monospace;">${escapeHtml(totalValue)}</span>
          </div>`
        : ''
    }

    ${
      footerNote
        ? `<div style="margin-top:10px;padding:6px 8px;border:1px dashed #888;border-radius:4px;font-size:${baseFontPx - 1}px;color:#333;">
            ${escapeHtml(footerNote)}
          </div>`
        : ''
    }

    <div style="margin-top:${isThermal ? '12px' : '22px'};padding-top:8px;border-top:1px dashed #999;text-align:center;font-size:${baseFontPx - 2}px;color:#444;">
      <div style="font-weight:800;letter-spacing:0.06em;color:${isThermal ? '#000' : '#004A25'};">
        POWERED BY ROAR COFFEE®
      </div>
      <div>roarcoffee.vn · F&amp;B Partner Suite</div>
    </div>
  </div>
</body>
</html>`;

  printIsolatedHtml(html);
}

/**
 * Prints FIFO Bar Shelf-Life Labels on either A4 sheet or Thermal Sticker Printer (50x30mm).
 */
export function printThermalFifoLabels(opts: {
  format: 'a4' | 'label50x30';
  cafeName: string;
  labels: Array<{
    itemName: string;
    storage: string;
    openedText: string;
    expiryText: string;
    staff: string;
  }>;
}) {
  const { format, cafeName, labels } = opts;
  const isSticker = format === 'label50x30';

  const cardsHtml = labels
    .map(
      (l) => `
      <div class="lbl">
        <div class="top">
          <span class="shop">${escapeHtml(cafeName)}</span>
          <span class="tag">FIFO · ATTP</span>
        </div>
        <div class="name">${escapeHtml(l.itemName)}</div>
        <div class="meta">${escapeHtml(l.storage)} · NV: ${escapeHtml(l.staff)}</div>
        <div class="dates">
          <div><small>MỞ:</small> <strong>${escapeHtml(l.openedText)}</strong></div>
          <div class="exp"><small>HỦY:</small> <strong>${escapeHtml(l.expiryText)}</strong></div>
        </div>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Tem Hạn Dùng FIFO — ${escapeHtml(cafeName)}</title>
  <style>
    @page {
      size: ${isSticker ? '50mm 30mm' : 'A4 portrait'};
      margin: ${isSticker ? '1.5mm' : '10mm'};
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif;
      color: #111;
      background: #fff;
    }
    ${
      isSticker
        ? `.grid { display: block; }
           .lbl { width: 47mm; height: 27mm; border: 1px solid #111; border-radius: 2px; padding: 2mm; page-break-after: always; display: flex; flex-direction: column; justify-content: space-between; }
           .lbl:last-child { page-break-after: auto; }
           .top { display: flex; justify-content: space-between; font-size: 6.5px; font-weight: 800; border-bottom: 0.7px solid #111; padding-bottom: 1px; }
           .name { font-size: 9px; font-weight: 800; line-height: 1.15; margin-top: 1px; }
           .meta { font-size: 6.5px; color: #333; }
           .dates { font-size: 7.5px; font-family: monospace; border-top: 0.7px dashed #444; padding-top: 1.5px; }
           .exp { font-weight: 900; }`
        : `.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
           .lbl { border: 1.5px dashed #00552B; border-radius: 6px; padding: 3.5mm; break-inside: avoid; background: #FFFDF9; }
           .top { display: flex; justify-content: space-between; font-size: 9px; font-weight: 800; color: #00552B; border-bottom: 1px solid #ddd; padding-bottom: 3px; margin-bottom: 4px; }
           .name { font-size: 12px; font-weight: 800; margin-bottom: 2px; }
           .meta { font-size: 9.5px; color: #555; margin-bottom: 5px; }
           .dates { font-size: 10px; font-family: monospace; display: flex; flex-direction: column; gap: 2px; }
           .exp { color: #B91C1C; font-weight: 800; }`
    }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

  printIsolatedHtml(html);
}

/**
 * Prints Drink Cup Sticker Labels (50x30mm thermal sticker or A4 sheet) for café counter POS orders.
 */
export function printThermalCupStickers(opts: {
  format: 'label50x30' | 'a4';
  shopName: string;
  orderCode: string;
  cups: Array<{
    drinkName: string;
    size: string;
    sugar: string;
    ice: string;
    note?: string;
    priceText: string;
    cupIndex: number;
    totalCups: number;
  }>;
}) {
  const { format, shopName, orderCode, cups } = opts;
  const isSticker = format === 'label50x30';
  const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  const cardsHtml = cups
    .map(
      (c) => `
      <div class="cup">
        <div class="head">
          <span class="shop">${escapeHtml(shopName)}</span>
          <span class="idx">#${escapeHtml(orderCode)} · ${c.cupIndex}/${c.totalCups}</span>
        </div>
        <div class="drink">${escapeHtml(c.drinkName)} (${escapeHtml(c.size)})</div>
        <div class="opts">Đường: <strong>${escapeHtml(c.sugar)}</strong> · Đá: <strong>${escapeHtml(c.ice)}</strong></div>
        ${c.note ? `<div class="note">Ghi chú: ${escapeHtml(c.note)}</div>` : ''}
        <div class="foot">
          <span>${escapeHtml(timeStr)}</span>
          <span class="price">${escapeHtml(c.priceText)}</span>
        </div>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Tem Ly #${escapeHtml(orderCode)} — ${escapeHtml(shopName)}</title>
  <style>
    @page {
      size: ${isSticker ? '50mm 30mm' : 'A4 portrait'};
      margin: ${isSticker ? '1.5mm' : '10mm'};
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif;
      color: #111;
      background: #fff;
    }
    ${
      isSticker
        ? `.grid { display: block; }
           .cup { width: 47mm; height: 27mm; border: 1px solid #111; border-radius: 2px; padding: 1.8mm 2mm; page-break-after: always; display: flex; flex-direction: column; justify-content: space-between; }
           .cup:last-child { page-break-after: auto; }
           .head { display: flex; justify-content: space-between; font-size: 6.5px; font-weight: 800; border-bottom: 0.7px solid #111; padding-bottom: 1px; }
           .drink { font-size: 9.5px; font-weight: 900; line-height: 1.15; margin-top: 1px; }
           .opts { font-size: 7px; color: #111; }
           .note { font-size: 6.5px; font-style: italic; color: #333; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
           .foot { display: flex; justify-content: space-between; font-size: 7px; font-family: monospace; font-weight: 800; border-top: 0.7px dashed #444; padding-top: 1px; }`
        : `.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
           .cup { border: 1.5px dashed #00552B; border-radius: 6px; padding: 3.5mm; break-inside: avoid; background: #FFFDF9; }
           .head { display: flex; justify-content: space-between; font-size: 9px; font-weight: 800; color: #00552B; border-bottom: 1px solid #ddd; padding-bottom: 3px; margin-bottom: 4px; }
           .drink { font-size: 13px; font-weight: 800; margin-bottom: 3px; }
           .opts { font-size: 10px; margin-bottom: 2px; }
           .note { font-size: 9.5px; color: #555; font-style: italic; margin-bottom: 4px; }
           .foot { display: flex; justify-content: space-between; font-size: 10px; font-family: monospace; font-weight: 800; border-top: 1px dashed #ccc; padding-top: 4px; }`
    }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

  printIsolatedHtml(html);
}

