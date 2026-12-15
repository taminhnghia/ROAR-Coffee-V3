export type ErpPaperSizeId = 'A4' | 'A5' | 'A6' | 'K110' | 'K80' | 'K58' | 'K50';
export type ErpPrintOrientation = 'portrait' | 'landscape';
export type ErpPrintMarginMode = 'narrow' | 'standard' | 'wide';

export type ErpPrintDocType =
  | 'sales_order'
  | 'purchase_order'
  | 'warehouse_transfer'
  | 'quotation'
  | 'debt'
  | 'cash'
  | 'pos_receipt'
  | 'vat_invoice'
  | 'label'
  | 'cup_label'
  | 'journal'
  | 'approval'
  | 'esign'
  | 'manufacturing'
  | 'report';

export const ERP_PRINT_DOC_TYPE_LABELS: Record<ErpPrintDocType, string> = {
  sales_order: 'Đơn Bán hàng (SO)',
  purchase_order: 'Đơn Mua hàng (PO)',
  warehouse_transfer: 'Phiếu Kho Nhập/Xuất',
  quotation: 'Báo giá Bán hàng',
  debt: 'Phiếu Công nợ 131/331',
  cash: 'Phiếu Thu/Chi & Nộp tiền',
  pos_receipt: 'Hóa đơn POS bán lẻ',
  vat_invoice: 'Hóa đơn GTGT (VAT)',
  label: 'Tem mã vạch / Cận date',
  cup_label: 'Tem dán ly F&B',
  journal: 'Chứng từ Ghi sổ GL',
  approval: 'Phiếu Phê duyệt',
  esign: 'Chứng từ Ký số',
  manufacturing: 'Lệnh Sản xuất (MO)',
  report: 'Báo cáo Quản trị',
};

export interface VietQrBankOption {
  bin: string;
  shortName: string;
  fullName: string;
}

export const VIETQR_BANKS: VietQrBankOption[] = [
  { bin: '970422', shortName: 'MB Bank', fullName: 'Ngân hàng TMCP Quân Đội (MB)' },
  { bin: '970436', shortName: 'Vietcombank', fullName: 'Ngân hàng TMCP Ngoại Thương VN (VCB)' },
  { bin: '970407', shortName: 'Techcombank', fullName: 'Ngân hàng TMCP Kỹ Thương VN (TCB)' },
  { bin: '970416', shortName: 'ACB', fullName: 'Ngân hàng TMCP Á Châu (ACB)' },
  { bin: '970418', shortName: 'BIDV', fullName: 'Ngân hàng TMCP Đầu tư & PT VN (BIDV)' },
  { bin: '970415', shortName: 'VietinBank', fullName: 'Ngân hàng TMCP Công Thương VN (CTG)' },
  { bin: '970432', shortName: 'VPBank', fullName: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', shortName: 'TPBank', fullName: 'Ngân hàng TMCP Tiên Phong (TPB)' },
  { bin: '970403', shortName: 'Sacombank', fullName: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970405', shortName: 'Agribank', fullName: 'Ngân hàng NN & PTNT Việt Nam' },
  { bin: '970441', shortName: 'VIB', fullName: 'Ngân hàng TMCP Quốc Tế (VIB)' },
];

export const DEFAULT_DOC_PAPER_DEFAULTS: Partial<Record<ErpPrintDocType, ErpPaperSizeId>> = {
  sales_order: 'A4',
  purchase_order: 'A4',
  quotation: 'A4',
  vat_invoice: 'A4',
  warehouse_transfer: 'A5',
  debt: 'A5',
  cash: 'A5',
  journal: 'A5',
  pos_receipt: 'K80',
  label: 'K110',
  cup_label: 'K50',
  approval: 'A4',
  esign: 'A4',
  manufacturing: 'A4',
  report: 'A4',
};

export interface ErpPaperPreset {
  id: ErpPaperSizeId;
  label: string;
  shortLabel: string;
  category: 'sheet' | 'thermal';
  dimensionsLabel: string;
  widthMm: number;
  heightMm?: number; // undefined = continuous roll (thermal)
  previewPxWidth: number;
  pageCssSize: string;
  marginMm: string;
  marginsByMode: Record<ErpPrintMarginMode, { verticalMm: number; horizontalMm: number }>;
}

export const ERP_PAPER_PRESETS: ErpPaperPreset[] = [
  {
    id: 'A4',
    label: 'Khổ A4 Chuẩn',
    shortLabel: 'A4',
    category: 'sheet',
    dimensionsLabel: '210 × 297 mm',
    widthMm: 210,
    heightMm: 297,
    previewPxWidth: 740,
    pageCssSize: 'A4',
    marginMm: '15mm',
    marginsByMode: {
      narrow: { verticalMm: 10, horizontalMm: 10 },
      standard: { verticalMm: 14, horizontalMm: 15 },
      wide: { verticalMm: 20, horizontalMm: 22 },
    },
  },
  {
    id: 'A5',
    label: 'Khổ A5 Gọn',
    shortLabel: 'A5',
    category: 'sheet',
    dimensionsLabel: '148 × 210 mm',
    widthMm: 148,
    heightMm: 210,
    previewPxWidth: 540,
    pageCssSize: 'A5',
    marginMm: '12mm',
    marginsByMode: {
      narrow: { verticalMm: 8, horizontalMm: 8 },
      standard: { verticalMm: 11, horizontalMm: 12 },
      wide: { verticalMm: 15, horizontalMm: 16 },
    },
  },
  {
    id: 'A6',
    label: 'Khổ A6 Vận đơn',
    shortLabel: 'A6',
    category: 'sheet',
    dimensionsLabel: '105 × 148 mm',
    widthMm: 105,
    heightMm: 148,
    previewPxWidth: 410,
    pageCssSize: 'A6',
    marginMm: '9mm',
    marginsByMode: {
      narrow: { verticalMm: 6, horizontalMm: 6 },
      standard: { verticalMm: 8, horizontalMm: 9 },
      wide: { verticalMm: 11, horizontalMm: 12 },
    },
  },
  {
    id: 'K110',
    label: 'Nhiệt 110mm',
    shortLabel: '110mm',
    category: 'thermal',
    dimensionsLabel: 'Cuộn nhiệt 110 mm',
    widthMm: 110,
    previewPxWidth: 420,
    pageCssSize: '110mm auto',
    marginMm: '6mm',
    marginsByMode: {
      narrow: { verticalMm: 4, horizontalMm: 4 },
      standard: { verticalMm: 6, horizontalMm: 6 },
      wide: { verticalMm: 8, horizontalMm: 8 },
    },
  },
  {
    id: 'K80',
    label: 'Nhiệt K80',
    shortLabel: '80mm',
    category: 'thermal',
    dimensionsLabel: 'Cuộn bill 80 mm',
    widthMm: 80,
    previewPxWidth: 330,
    pageCssSize: '80mm auto',
    marginMm: '5mm',
    marginsByMode: {
      narrow: { verticalMm: 3, horizontalMm: 3.5 },
      standard: { verticalMm: 5, horizontalMm: 5 },
      wide: { verticalMm: 7, horizontalMm: 6.5 },
    },
  },
  {
    id: 'K58',
    label: 'Nhiệt K58',
    shortLabel: '58mm',
    category: 'thermal',
    dimensionsLabel: 'Cuộn bill 58 mm',
    widthMm: 58,
    previewPxWidth: 264,
    pageCssSize: '58mm auto',
    marginMm: '4mm',
    marginsByMode: {
      narrow: { verticalMm: 2.5, horizontalMm: 2.5 },
      standard: { verticalMm: 4, horizontalMm: 4 },
      wide: { verticalMm: 5.5, horizontalMm: 5.5 },
    },
  },
  {
    id: 'K50',
    label: 'Nhiệt 50mm',
    shortLabel: '50mm',
    category: 'thermal',
    dimensionsLabel: 'Tem / Bill 50 mm',
    widthMm: 50,
    previewPxWidth: 236,
    pageCssSize: '50mm auto',
    marginMm: '3.5mm',
    marginsByMode: {
      narrow: { verticalMm: 2, horizontalMm: 2 },
      standard: { verticalMm: 3.5, horizontalMm: 3.5 },
      wide: { verticalMm: 5, horizontalMm: 4.5 },
    },
  },
];

export const ERP_PRINT_MARGIN_OPTIONS: Array<{ id: ErpPrintMarginMode; label: string }> = [
  { id: 'narrow', label: 'Hẹp' },
  { id: 'standard', label: 'Chuẩn' },
  { id: 'wide', label: 'Rộng' },
];

export function resolvePaperMarginsMm(
  paperSize: ErpPaperSizeId,
  marginMode: ErpPrintMarginMode = 'standard'
): { verticalMm: number; horizontalMm: number } {
  const preset =
    ERP_PAPER_PRESETS.find((p) => p.id === paperSize) || ERP_PAPER_PRESETS[0];
  return preset.marginsByMode[marginMode] || preset.marginsByMode.standard;
}

export interface ErpPrintBrandConfig {
  companyName: string;
  companySubtitle: string;
  taxCode: string;
  address: string;
  phone: string;
  website: string;
  logoDataUrl: string;
  showLogo: boolean;
  showQr: boolean;
  showSignatures: boolean;
  defaultPaperSize: ErpPaperSizeId;
  orientation: ErpPrintOrientation;
  marginMode: ErpPrintMarginMode;
  // VietQR payment configuration
  bankBin: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  showVietQr: boolean;
  // Watermark & per-doc paper defaults
  showWatermark: boolean;
  docPaperDefaults: Partial<Record<ErpPrintDocType, ErpPaperSizeId>>;
}

const STORAGE_KEY = 'nexo_erp_print_brand_v1';

export const DEFAULT_NEXO_PRINT_BRAND: ErpPrintBrandConfig = {
  companyName: 'CÔNG TY TNHH ROAR COFFEE VIỆT NAM',
  companySubtitle: 'Hệ thống Quản trị Doanh nghiệp & Chuỗi Cà phê ROAR COFFEE®',
  taxCode: '0318889990',
  address: 'Số 88 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
  phone: '1900 8866 · hello@roarcoffee.vn',
  website: 'roarcoffee.vn',
  logoDataUrl: '',
  showLogo: true,
  showQr: true,
  showSignatures: true,
  defaultPaperSize: 'A4',
  orientation: 'portrait',
  marginMode: 'standard',
  bankBin: '970422',
  bankName: 'MB Bank',
  bankAccountNo: '0988668899',
  bankAccountName: 'CONG TY TNHH ROAR COFFEE VIET NAM',
  showVietQr: true,
  showWatermark: true,
  docPaperDefaults: { ...DEFAULT_DOC_PAPER_DEFAULTS },
};

export const DEFAULT_NEXO_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44" width="42" height="42">
  <defs>
    <linearGradient id="roarLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00552B"/>
      <stop offset="100%" stop-color="#00381C"/>
    </linearGradient>
  </defs>
  <rect width="44" height="44" rx="10" fill="url(#roarLogoGrad)"/>
  <circle cx="22" cy="22" r="14" fill="none" stroke="#C6A667" stroke-width="1.6"/>
  <text x="22" y="27" text-anchor="middle" fill="#FFFFFF" font-family="Georgia,serif" font-size="16" font-weight="700" letter-spacing="1">R</text>
</svg>`;

export function isValidImageDataUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(raw.trim());
}

export function loadPrintBrandConfig(): ErpPrintBrandConfig {
  if (typeof window === 'undefined') return DEFAULT_NEXO_PRINT_BRAND;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NEXO_PRINT_BRAND;
    const parsed = JSON.parse(raw) as Partial<ErpPrintBrandConfig>;
    const isLegacyNexoDefault =
      !parsed.companyName ||
      parsed.companyName.toUpperCase().includes('NEXO ENTERPRISE');
    return {
      ...DEFAULT_NEXO_PRINT_BRAND,
      ...parsed,
      ...(isLegacyNexoDefault
        ? {
            companyName: DEFAULT_NEXO_PRINT_BRAND.companyName,
            companySubtitle: DEFAULT_NEXO_PRINT_BRAND.companySubtitle,
            taxCode: DEFAULT_NEXO_PRINT_BRAND.taxCode,
            address: DEFAULT_NEXO_PRINT_BRAND.address,
            phone: DEFAULT_NEXO_PRINT_BRAND.phone,
            website: DEFAULT_NEXO_PRINT_BRAND.website,
            bankAccountName: DEFAULT_NEXO_PRINT_BRAND.bankAccountName,
          }
        : {}),
      logoDataUrl: isValidImageDataUrl(parsed.logoDataUrl) ? parsed.logoDataUrl! : '',
      docPaperDefaults: {
        ...DEFAULT_DOC_PAPER_DEFAULTS,
        ...(parsed.docPaperDefaults || {}),
      },
    };
  } catch {
    return DEFAULT_NEXO_PRINT_BRAND;
  }
}

export function savePrintBrandConfig(cfg: ErpPrintBrandConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

export interface ErpPrintPreviewPayload {
  title: string;
  docCode?: string;
  docType?: ErpPrintDocType;
  bodyHtml: string;
  preferredSize?: ErpPaperSizeId;
  watermarkText?: string;
  vietQrAmountVnd?: number;
  vietQrMemo?: string;
  batchCount?: number;
}

export const ERP_PRINT_PREVIEW_EVENT = 'nexo:erp-print-preview';

function escHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCompactQrSvg(payload: string, size = 56): string {
  const str = String(payload || 'ROAR-COFFEE-ERP');
  const grid = 17;
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rects: string[] = [];
  const inFinder = (r: number, c: number) =>
    (r < 5 && c < 5) || (r < 5 && c >= grid - 5) || (r >= grid - 5 && c < 5);
  const isFinderBlack = (r: number, c: number) => {
    const lr = r < 5 ? r : r - (grid - 5);
    const lc = c < 5 ? c : c - (grid - 5);
    if (lr === 0 || lr === 4 || lc === 0 || lc === 4) return true;
    return lr === 2 && lc === 2;
  };
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      let dark = false;
      if (inFinder(r, c)) {
        dark = isFinderBlack(r, c);
      } else {
        const seed = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
        dark = (seed & 3) === 0 || (r + c + (str.charCodeAt((r + c) % str.length) || 0)) % 3 === 0;
      }
      if (dark) rects.push(`<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#0f172a"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid + 2} ${grid + 2}" width="${size}" height="${size}"><rect width="${grid + 2}" height="${grid + 2}" fill="#ffffff"/>${rects.join('')}</svg>`;
}

/**
 * Generates an official VietQR QuickLink image URL (NAPAS 247 standard)
 * ready for banking apps in Vietnam.
 */
export function buildVietQrImageUrl(
  brand: Pick<ErpPrintBrandConfig, 'bankBin' | 'bankAccountNo' | 'bankAccountName'>,
  amountVnd?: number,
  memo?: string
): string {
  const bin = encodeURIComponent((brand.bankBin || '970422').trim());
  const acc = encodeURIComponent((brand.bankAccountNo || '').replace(/\s+/g, ''));
  if (!bin || !acc) return '';
  const params = new URLSearchParams();
  if (amountVnd && amountVnd > 0) {
    params.set('amount', String(Math.round(amountVnd)));
  }
  if (memo) {
    params.set('addInfo', memo.slice(0, 60));
  }
  if (brand.bankAccountName) {
    params.set('accountName', brand.bankAccountName.slice(0, 60));
  }
  return `https://img.vietqr.io/image/${bin}-${acc}-compact2.png?${params.toString()}`;
}

export interface PrintableDocumentRenderOptions {
  watermarkText?: string;
  vietQrAmountVnd?: number;
  vietQrMemo?: string;
}

export function buildPrintableHtmlDocument(
  title: string,
  bodyHtml: string,
  paperSize: ErpPaperSizeId,
  brand: ErpPrintBrandConfig,
  orientation: ErpPrintOrientation = 'portrait',
  marginMode: ErpPrintMarginMode = brand.marginMode || 'standard',
  options?: PrintableDocumentRenderOptions
): string {
  const preset =
    ERP_PAPER_PRESETS.find((p) => p.id === paperSize) || ERP_PAPER_PRESETS[0];
  const isThermal = preset.category === 'thermal';
  const isNarrowThermal = paperSize === 'K58' || paperSize === 'K50';
  const isCompactSheet = paperSize === 'A5' || paperSize === 'A6';
  const { verticalMm, horizontalMm } = resolvePaperMarginsMm(paperSize, marginMode);
  const previewScale = preset.previewPxWidth / preset.widthMm;
  const screenPadV = Math.max(8, Math.round(verticalMm * previewScale));
  const screenPadH = Math.max(8, Math.round(horizontalMm * previewScale));

  const pageSizeRule = isThermal
    ? preset.pageCssSize
    : `${preset.pageCssSize} ${orientation}`;

  const baseFontPx =
    paperSize === 'K50'
      ? 9
      : paperSize === 'K58'
        ? 9.5
        : paperSize === 'K80'
          ? 10.5
          : paperSize === 'K110'
            ? 11
            : paperSize === 'A6'
              ? 10
              : paperSize === 'A5'
                ? 11.2
                : 12.2;

  const logoSizePx =
    paperSize === 'K50'
      ? 28
      : paperSize === 'K58'
        ? 32
        : paperSize === 'K80'
          ? 36
          : isCompactSheet
            ? 38
            : 44;

  const logoMarkup = brand.showLogo
    ? brand.logoDataUrl && isValidImageDataUrl(brand.logoDataUrl)
      ? `<img class="nexo-co-logo-img" src="${brand.logoDataUrl}" alt="Logo công ty" style="max-height:${logoSizePx}px;max-width:${isThermal ? 110 : 140}px;object-fit:contain;" />`
      : `<div class="nexo-co-logo-svg" style="width:${logoSizePx}px;height:${logoSizePx}px;">${DEFAULT_NEXO_LOGO_SVG.replace(/width="42" height="42"/, `width="${logoSizePx}" height="${logoSizePx}"`)}</div>`
    : '';

  const companyBannerHtml = `
    <div class="nexo-brand-banner ${isThermal ? 'is-thermal' : ''}">
      <div class="nexo-brand-left">
        ${logoMarkup}
        <div class="nexo-brand-meta">
          <div class="nexo-co-name">${escHtml(brand.companyName)}</div>
          ${!isNarrowThermal && brand.companySubtitle ? `<div class="nexo-co-sub">${escHtml(brand.companySubtitle)}</div>` : ''}
          <div class="nexo-co-line">
            ${brand.taxCode ? `MST: <strong>${escHtml(brand.taxCode)}</strong>` : ''}
            ${brand.phone ? `${brand.taxCode ? ' · ' : ''}${escHtml(brand.phone)}` : ''}
          </div>
          ${brand.address ? `<div class="nexo-co-line">${escHtml(brand.address)}</div>` : ''}
        </div>
      </div>
      ${
        brand.showQr && !isNarrowThermal
          ? `<div class="nexo-brand-qr">
               ${buildCompactQrSvg(`${brand.companyName}|${title}|${new Date().toISOString().slice(0, 10)}`, isThermal ? 42 : 52)}
             </div>`
          : ''
      }
    </div>`;

  // Dynamic VietQR Payment Block
  const amountForQr = options?.vietQrAmountVnd ?? 0;
  const memoForQr = options?.vietQrMemo || title;
  const vietQrImgUrl =
    brand.showVietQr && amountForQr > 0 && brand.bankAccountNo
      ? buildVietQrImageUrl(brand, amountForQr, memoForQr)
      : '';

  const vietQrHtml =
    vietQrImgUrl
      ? `
    <div class="nexo-vietqr-box ${isThermal ? 'is-thermal' : ''}">
      <div class="nexo-vietqr-qr">
        <img
          src="${escHtml(vietQrImgUrl)}"
          alt="VietQR Thanh toán"
          style="width:${isNarrowThermal ? 92 : isThermal ? 108 : 116}px;height:${isNarrowThermal ? 92 : isThermal ? 108 : 116}px;object-fit:contain;display:block;border-radius:4px;"
          onerror="this.style.display='none';this.nextElementSibling.style.display='block';"
        />
        <div style="display:none;">
          ${buildCompactQrSvg(`VIETQR|${brand.bankBin}|${brand.bankAccountNo}|${Math.round(amountForQr)}|${memoForQr}`, isThermal ? 92 : 108)}
        </div>
      </div>
      <div class="nexo-vietqr-info">
        <div class="nexo-vietqr-title">QUÉT MÃ VIETQR THANH TOÁN 24/7</div>
        <div class="nexo-vietqr-line">Ngân hàng: <strong>${escHtml(brand.bankName)}</strong></div>
        <div class="nexo-vietqr-line">Số TK: <strong style="font-family:ui-monospace,monospace;">${escHtml(brand.bankAccountNo)}</strong></div>
        <div class="nexo-vietqr-line">Chủ TK: <strong>${escHtml(brand.bankAccountName)}</strong></div>
        <div class="nexo-vietqr-line">Số tiền: <strong style="color:#0f172a;">${escHtml(Math.round(amountForQr).toLocaleString('vi-VN'))} đ</strong></div>
        <div class="nexo-vietqr-line">Nội dung CK: <strong style="font-family:ui-monospace,monospace;">${escHtml(memoForQr)}</strong></div>
      </div>
    </div>`
      : '';

  // Automatic or custom diagonal status watermark
  const watermarkText = (brand.showWatermark && options?.watermarkText
    ? options.watermarkText.trim()
    : '');
  const watermarkTone =
    watermarkText.includes('HỦY') || watermarkText.includes('TỪ CHỐI')
      ? 'rgba(225, 29, 72, 0.11)'
      : watermarkText.includes('THANH TOÁN') ||
          watermarkText.includes('TẤT TOÁN') ||
          watermarkText.includes('PHÊ DUYỆT') ||
          watermarkText.includes('ĐÃ KÝ')
        ? 'rgba(5, 150, 105, 0.095)'
        : 'rgba(15, 23, 42, 0.08)';
  const watermarkHtml = watermarkText
    ? `<div class="nexo-watermark" aria-hidden="true">${escHtml(watermarkText)}</div>`
    : '';

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(title)}</title>
  <style>
    @page {
      size: ${pageSizeRule};
      margin: ${isThermal ? '0mm' : `${verticalMm}mm ${horizontalMm}mm`};
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      font-size: ${baseFontPx}px;
      line-height: ${isThermal ? 1.38 : 1.5};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      position: relative;
      width: 100%;
      padding: ${screenPadV}px ${screenPadH}px;
    }
    .nexo-watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      font-size: ${isNarrowThermal ? '20px' : isThermal ? '28px' : isCompactSheet ? '42px' : '56px'};
      font-weight: 900;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: ${watermarkTone};
      border: ${isThermal ? '2px' : '4px'} solid ${watermarkTone};
      padding: ${isThermal ? '4px 10px' : '8px 22px'};
      border-radius: 10px;
      white-space: nowrap;
      pointer-events: none;
      user-select: none;
      z-index: 999;
    }
    .nexo-batch-item {
      position: relative;
    }
    .nexo-batch-break {
      page-break-after: always;
      break-after: page;
      border-top: 2px dashed #cbd5e1;
      margin: 18px 0;
      padding-top: 12px;
    }
    .nexo-brand-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      border-bottom: ${isThermal ? '1.5px dashed #334155' : '2px solid #0f172a'};
      padding-bottom: ${isThermal ? '6px' : '10px'};
      margin-bottom: ${isThermal ? '8px' : '12px'};
    }
    .nexo-brand-banner.is-thermal {
      flex-direction: column;
      text-align: center;
      gap: 5px;
    }
    .nexo-brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .nexo-brand-banner.is-thermal .nexo-brand-left {
      flex-direction: column;
      gap: 4px;
    }
    .nexo-co-logo-svg {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .nexo-brand-meta { min-width: 0; }
    .nexo-co-name {
      font-size: ${isNarrowThermal ? '11px' : isThermal ? '12.5px' : isCompactSheet ? '13.5px' : '15px'};
      font-weight: 800;
      letter-spacing: 0.02em;
      color: #0f172a;
      line-height: 1.25;
    }
    .nexo-co-sub {
      font-size: ${isThermal ? '9.5px' : '10.5px'};
      color: #475569;
      margin-top: 1px;
    }
    .nexo-co-line {
      font-size: ${isNarrowThermal ? '8.5px' : isThermal ? '9.5px' : '10.5px'};
      color: #334155;
      margin-top: 1px;
    }
    .nexo-brand-qr {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 3px;
      background: #fff;
      flex-shrink: 0;
    }
    .nexo-vietqr-box {
      margin-top: ${isThermal ? '10px' : '14px'};
      display: flex;
      align-items: center;
      gap: ${isThermal ? '6px' : '14px'};
      border: ${isThermal ? '1px dashed #334155' : '1px solid #cbd5e1'};
      border-radius: 8px;
      padding: ${isThermal ? '7px' : '10px 12px'};
      background: ${isThermal ? '#ffffff' : '#f8fafc'};
      page-break-inside: avoid;
    }
    .nexo-vietqr-box.is-thermal {
      flex-direction: column;
      text-align: center;
    }
    .nexo-vietqr-qr {
      flex-shrink: 0;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 4px;
    }
    .nexo-vietqr-info {
      min-width: 0;
      flex: 1;
    }
    .nexo-vietqr-title {
      font-size: ${isNarrowThermal ? '9px' : isThermal ? '10px' : '11px'};
      font-weight: 800;
      letter-spacing: 0.03em;
      color: #1e3a8a;
      margin-bottom: 3px;
    }
    .nexo-vietqr-line {
      font-size: ${isNarrowThermal ? '8.5px' : isThermal ? '9.5px' : '11px'};
      color: #334155;
      line-height: 1.4;
    }

    /* Core document primitives */
    .doc-header, .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      border-bottom: ${isThermal ? '1px dashed #94a3b8' : '1px solid #cbd5e1'};
      padding-bottom: ${isThermal ? '6px' : '8px'};
      margin-bottom: ${isThermal ? '8px' : '12px'};
      ${isThermal ? 'flex-direction: column; text-align: center; align-items: center;' : ''}
    }
    .brand {
      font-size: ${isNarrowThermal ? '10.5px' : isThermal ? '12px' : '14px'};
      font-weight: 800;
      letter-spacing: 0.02em;
    }
    .brand-sub, .meta {
      font-size: ${isNarrowThermal ? '8.5px' : isThermal ? '9.5px' : '10.5px'};
      color: #475569;
      margin-top: 2px;
    }
    .meta-right {
      text-align: ${isThermal ? 'center' : 'right'};
      font-size: ${isNarrowThermal ? '8.5px' : '11px'};
      color: #334155;
    }
    .code-badge, .doc-title {
      font-family: ui-monospace, monospace;
      font-weight: 700;
      font-size: ${isNarrowThermal ? '10.5px' : '12.5px'};
      color: #0f172a;
    }
    h1 {
      font-size: ${isNarrowThermal ? '11.5px' : isThermal ? '13px' : isCompactSheet ? '14.5px' : '16.5px'};
      text-transform: uppercase;
      letter-spacing: 0.02em;
      margin: 0 0 ${isThermal ? '8px' : '12px'};
      text-align: center;
      line-height: 1.3;
    }
    .info-grid {
      display: grid;
      grid-template-columns: ${isThermal || paperSize === 'A6' ? '1fr' : '1fr 1fr'};
      gap: ${isThermal ? '3px' : '6px 14px'};
      border: ${isThermal ? 'none' : '1px solid #cbd5e1'};
      ${isThermal ? 'border-bottom: 1px dashed #94a3b8; padding: 0 0 6px; background: transparent;' : 'border-radius: 6px; padding: 9px 12px; background: #f8fafc;'}
      margin-bottom: ${isThermal ? '8px' : '12px'};
    }
    .info-row {
      font-size: ${isNarrowThermal ? '8.8px' : isThermal ? '9.8px' : '11.5px'};
      display: ${isThermal ? 'flex' : 'block'};
      justify-content: space-between;
      gap: 6px;
    }
    .info-label {
      color: #64748b;
      display: inline-block;
      min-width: ${isThermal ? 'auto' : '108px'};
      flex-shrink: 0;
    }
    .info-val {
      font-weight: 600;
      color: #0f172a;
      ${isThermal ? 'text-align: right;' : ''}
    }
    .section-title {
      font-size: ${isThermal ? '10px' : '11.5px'};
      font-weight: 700;
      margin: ${isThermal ? '8px 0 4px' : '14px 0 6px'};
      text-transform: uppercase;
      color: #1e293b;
    }
    .content-box {
      border: ${isThermal ? '1px dashed #cbd5e1' : '1px solid #e2e8f0'};
      border-radius: 5px;
      padding: ${isThermal ? '6px 7px' : '10px 12px'};
      white-space: pre-line;
      background: #ffffff;
      margin-top: 6px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      font-size: ${isNarrowThermal ? '8.2px' : isThermal ? '9.4px' : isCompactSheet ? '10.5px' : '11.5px'};
      table-layout: auto;
    }
    th, td {
      border: ${isThermal ? 'none' : '1px solid #cbd5e1'};
      ${isThermal ? 'border-bottom: 1px dashed #cbd5e1;' : ''}
      padding: ${isNarrowThermal ? '3px 2px' : isThermal ? '4px 3px' : isCompactSheet ? '5px 6px' : '6px 8px'};
      text-align: left;
      word-break: break-word;
    }
    th {
      background: ${isThermal ? 'transparent' : '#f1f5f9'};
      ${isThermal ? 'border-top: 1px solid #0f172a; border-bottom: 1px solid #0f172a;' : ''}
      font-weight: 700;
      color: #0f172a;
    }
    .num {
      text-align: right;
      font-family: ui-monospace, monospace;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .total-row td {
      font-weight: 700;
      background: ${isThermal ? 'transparent' : '#f8fafc'};
      ${isThermal ? 'border-top: 1px solid #0f172a; border-bottom: 1.5px double #0f172a;' : ''}
    }
    .hash-box {
      margin-top: 10px;
      border: 1px solid #10b981;
      background: #ecfdf5;
      border-radius: 6px;
      padding: 8px 10px;
      font-size: ${isThermal ? '8.5px' : '11px'};
    }
    .hash-mono {
      font-family: ui-monospace, monospace;
      word-break: break-all;
      font-weight: 700;
      color: #065f46;
    }
    .sig-grid, .sigs {
      display: ${brand.showSignatures ? 'grid' : 'none'};
      grid-template-columns: ${isNarrowThermal ? '1fr' : '1fr 1fr'};
      gap: ${isThermal ? '10px' : '22px'};
      margin-top: ${isThermal ? '12px' : '24px'};
      text-align: center;
      font-size: ${isThermal ? '9.5px' : '11.5px'};
      page-break-inside: avoid;
    }
    .sig-box {
      min-height: ${isThermal ? '42px' : '78px'};
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .sig-img {
      max-height: ${isThermal ? '44px' : '72px'};
      max-width: 190px;
      object-fit: contain;
      margin: 4px 0;
    }
    .footer-note {
      margin-top: ${isThermal ? '12px' : '22px'};
      border-top: ${isThermal ? '1px dashed #94a3b8' : '1px solid #e2e8f0'};
      padding-top: 6px;
      font-size: ${isNarrowThermal ? '8px' : '10px'};
      color: #64748b;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 4px;
      ${isThermal ? 'justify-content: center; text-align: center;' : ''}
    }
    @media print {
      body {
        margin: 0;
        padding: ${isThermal ? `${verticalMm}mm ${horizontalMm}mm` : '0'};
      }
      .nexo-batch-break {
        border-top: none;
        margin: 0;
        padding-top: 0;
      }
    }
  </style>
</head>
<body>
  ${watermarkHtml}
  ${companyBannerHtml}
  ${bodyHtml}
  ${vietQrHtml}
  <div class="footer-note">
    <span>${escHtml(brand.companyName)}${brand.website ? ` · ${escHtml(brand.website)}` : ''}</span>
    <span>Khổ ${escHtml(preset.shortLabel)} (Lề ${verticalMm}×${horizontalMm}mm) · In lúc ${escHtml(new Date().toLocaleString('vi-VN'))}</span>
  </div>
</body>
</html>`;
}

function sanitizePdfFileName(rawTitle: string, paperSize: ErpPaperSizeId, ext: 'pdf' | 'html'): string {
  const base = String(rawTitle || 'ROAR_Coffee_ChungTu')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 72) || 'ROAR_Coffee_ChungTu';
  return `${base}_${paperSize}.${ext}`;
}

/**
 * Generates and directly downloads a real, crisp multi-page PDF file (with proper paper size,
 * orientation, margins, Vietnamese typography, logo, QR, tables & watermark).
 * Works 100% reliably inside sandboxed iframes without relying on browser print dialogs.
 */
export async function exportPrintableIframeToPdf(
  iframeEl: HTMLIFrameElement | null,
  title: string,
  paperSize: ErpPaperSizeId,
  orientation: ErpPrintOrientation = 'portrait',
  marginMode: ErpPrintMarginMode = 'standard'
): Promise<string> {
  if (!iframeEl?.contentDocument?.body) {
    throw new Error('Khung xem trước bản in chưa sẵn sàng. Vui lòng thử lại sau 1 giây.');
  }

  const [h2cMod, jspdfMod] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const html2canvas =
    (h2cMod as unknown as { default?: typeof import('html2canvas')['default'] })?.default ??
    (h2cMod as unknown as typeof import('html2canvas')['default']) ??
    (window as unknown as { html2canvas?: typeof import('html2canvas')['default'] }).html2canvas;
  const jsPDF =
    (jspdfMod as unknown as { jsPDF?: typeof import('jspdf')['jsPDF']; default?: typeof import('jspdf')['jsPDF'] })?.jsPDF ??
    (jspdfMod as unknown as { default?: typeof import('jspdf')['jsPDF'] })?.default;
  if (typeof html2canvas !== 'function' || typeof jsPDF !== 'function') {
    throw new Error('Không thể nạp bộ xuất PDF (html2canvas/jsPDF).');
  }

  const preset = ERP_PAPER_PRESETS.find((p) => p.id === paperSize) || ERP_PAPER_PRESETS[0];
  const isThermal = preset.category === 'thermal';
  const { verticalMm, horizontalMm } = resolvePaperMarginsMm(paperSize, marginMode);
  const bodyEl = iframeEl.contentDocument.body;

  const renderCanvas = async (skipExternalImages: boolean) => {
    const canvas = await html2canvas(bodyEl, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: Math.max(bodyEl.scrollWidth, preset.previewPxWidth),
      windowHeight: bodyEl.scrollHeight,
      ignoreElements: skipExternalImages
        ? (el) => {
            if (el.tagName === 'IMG') {
              const src = (el as HTMLImageElement).getAttribute('src') || '';
              return /^https?:\/\//i.test(src);
            }
            return false;
          }
        : undefined,
      onclone: (clonedDoc) => {
        clonedDoc.documentElement.style.background = '#ffffff';
        clonedDoc.body.style.padding = '0px';
        clonedDoc.body.style.margin = '0px';
        clonedDoc.body.style.width = `${Math.max(bodyEl.scrollWidth, preset.previewPxWidth)}px`;
        const wm = clonedDoc.querySelector('.nexo-watermark') as HTMLElement | null;
        if (wm) {
          wm.style.position = 'absolute';
          wm.style.top = '320px';
        }
      },
    });
    // Validate canvas is untainted before building PDF
    canvas.toDataURL('image/png');
    return canvas;
  };

  let fullCanvas: HTMLCanvasElement;
  try {
    fullCanvas = await renderCanvas(false);
  } catch {
    // Retry excluding remote cross-origin images (e.g. VietQR PNG without CORS) while preserving all inline logos/SVGs
    fullCanvas = await renderCanvas(true);
  }

  const pageWidthMm =
    !isThermal && orientation === 'landscape' && preset.heightMm
      ? preset.heightMm
      : preset.widthMm;
  const innerWidthMm = Math.max(20, pageWidthMm - horizontalMm * 2);
  const totalRenderedHeightMm = (fullCanvas.height / fullCanvas.width) * innerWidthMm;

  const fileName = sanitizePdfFileName(title, paperSize, 'pdf');

  if (isThermal || !preset.heightMm) {
    const rollHeightMm = Math.max(80, Math.ceil(totalRenderedHeightMm + verticalMm * 2));
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pageWidthMm, rollHeightMm],
      compress: true,
    });
    const imgData = fullCanvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', horizontalMm, verticalMm, innerWidthMm, totalRenderedHeightMm, undefined, 'FAST');
    pdf.save(fileName);
    return fileName;
  }

  const pageHeightMm = orientation === 'landscape' ? preset.widthMm : preset.heightMm;
  const innerHeightMm = Math.max(40, pageHeightMm - verticalMm * 2);
  const pxPerMm = fullCanvas.width / innerWidthMm;
  const sliceHeightPx = Math.max(100, Math.floor(innerHeightMm * pxPerMm));

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });

  let offsetY = 0;
  let pageIndex = 0;
  while (offsetY < fullCanvas.height) {
    const currentSliceH = Math.min(sliceHeightPx, fullCanvas.height - offsetY);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = fullCanvas.width;
    sliceCanvas.height = currentSliceH;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        fullCanvas,
        0,
        offsetY,
        fullCanvas.width,
        currentSliceH,
        0,
        0,
        fullCanvas.width,
        currentSliceH
      );
      if (pageIndex > 0) pdf.addPage([pageWidthMm, pageHeightMm], orientation);
      const sliceHeightMm = currentSliceH / pxPerMm;
      pdf.addImage(
        sliceCanvas.toDataURL('image/jpeg', 0.94),
        'JPEG',
        horizontalMm,
        verticalMm,
        innerWidthMm,
        sliceHeightMm,
        undefined,
        'FAST'
      );
    }
    offsetY += currentSliceH;
    pageIndex += 1;
  }

  pdf.save(fileName);
  return fileName;
}

/**
 * Downloads a self-contained printable HTML document (optionally auto-triggering browser print when opened).
 */
export function downloadPrintableHtmlFile(
  fullHtml: string,
  title: string,
  paperSize: ErpPaperSizeId,
  autoPrint = false
): string {
  const fileName = sanitizePdfFileName(title, paperSize, 'html');
  const htmlWithAutoPrint = autoPrint
    ? fullHtml.replace(
        '</body>',
        '<script>window.addEventListener("load",function(){setTimeout(function(){window.print();},260);});</script></body>'
      )
    : fullHtml;
  const blob = new Blob([htmlWithAutoPrint], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
  return fileName;
}

/**
 * Prints synchronously inside the user's click gesture using the already-rendered preview iframe
 * (falling back to a hidden iframe if none is passed). Returns 'sandbox_blocked' when an embedded
 * preview sandbox suppresses native `window.print()`.
 */
export function executeIframePrint(
  fullHtml: string,
  existingIframe?: HTMLIFrameElement | null
): 'printed' | 'sandbox_blocked' {
  if (typeof document === 'undefined') return 'sandbox_blocked';

  if (existingIframe?.contentWindow) {
    const win = existingIframe.contentWindow;
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    try {
      win.addEventListener('beforeprint', onBeforePrint, { once: true });
      const started = performance.now();
      win.focus();
      win.print();
      const elapsed = performance.now() - started;
      win.removeEventListener('beforeprint', onBeforePrint);
      if (!beforePrintFired && elapsed < 60) {
        return 'sandbox_blocked';
      }
      return 'printed';
    } catch {
      return 'sandbox_blocked';
    }
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  if (!win) {
    document.body.removeChild(iframe);
    return 'sandbox_blocked';
  }
  win.document.open();
  win.document.write(fullHtml);
  win.document.close();

  try {
    win.focus();
    win.print();
  } catch {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    return 'sandbox_blocked';
  }
  window.setTimeout(() => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  }, 2000);
  return 'printed';
}
