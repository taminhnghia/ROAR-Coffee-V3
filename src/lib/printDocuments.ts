import type { Lang } from '../i18n/I18nContext';
import type { Product } from '../context/StoreContext';
import { formatVndNumber } from './currencyFormat';
import { OFFICIAL_LOGOS } from './media';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveBrandLogoUrl(variant: 'horizontal' | 'vertical' = 'horizontal'): string {
  const path = OFFICIAL_LOGOS[variant];
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`;
  }
  return path;
}

function renderBrandLogoHeaderHtml(opts: {
  docBadge: string;
  subtitle?: string;
  contactLine?: string;
  rightMetaLines: string[];
  isVi: boolean;
}): string {
  const logoUrl = resolveBrandLogoUrl('horizontal');
  const tagline = opts.isVi
    ? 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG'
    : 'IGNITING COURAGE · DEFINING CHARACTER';
  return `
    <div class="roar-letterhead">
      <div class="roar-lh-left">
        <div class="roar-logo-row">
          <img
            src="${escapeHtml(logoUrl)}"
            alt="ROAR COFFEE®"
            class="roar-logo-img"
            onerror="this.style.display='none';var fb=this.nextElementSibling;if(fb)fb.style.display='inline-block';"
          />
          <span class="roar-logo-fallback" style="display:none;">ROAR COFFEE®</span>
        </div>
        <div class="roar-tagline">${escapeHtml(tagline)}</div>
        ${opts.subtitle ? `<div class="roar-subline">${escapeHtml(opts.subtitle)}</div>` : ''}
        ${opts.contactLine ? `<div class="roar-contact-line">${escapeHtml(opts.contactLine)}</div>` : ''}
      </div>
      <div class="roar-lh-right">
        <div class="roar-doc-badge">${escapeHtml(opts.docBadge)}</div>
        ${opts.rightMetaLines.map((line) => `<div class="roar-meta-line">${line}</div>`).join('')}
      </div>
    </div>
  `;
}

const SHARED_LETTERHEAD_CSS = `
  .roar-letterhead {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    border-bottom: 2.5px solid #00552B;
    padding-bottom: 14px;
    margin-bottom: 16px;
    position: relative;
  }
  .roar-letterhead::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: -5px;
    height: 1.5px;
    background: #C6A667;
  }
  .roar-logo-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .roar-logo-img {
    height: 44px;
    width: auto;
    max-width: 220px;
    object-fit: contain;
    display: block;
  }
  .roar-logo-fallback {
    color: #00552B;
    font-size: 21px;
    font-weight: 800;
    letter-spacing: 0.06em;
  }
  .roar-tagline {
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    color: #8c6d2c;
    margin-top: 5px;
  }
  .roar-subline {
    font-size: 13px;
    font-weight: 700;
    color: #141414;
    margin-top: 5px;
  }
  .roar-contact-line {
    font-size: 10.5px;
    color: #525252;
    margin-top: 4px;
  }
  .roar-lh-right {
    text-align: right;
    flex-shrink: 0;
  }
  .roar-doc-badge {
    display: inline-block;
    background: #003D25;
    color: #F3D99B;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 5px 11px;
    border-radius: 6px;
    border: 1px solid #C6A667;
    margin-bottom: 6px;
  }
  .roar-meta-line {
    font-size: 11px;
    color: #3f3f46;
    line-height: 1.45;
  }
`;

// Zero external blocking stylesheets inside printable iframe HTML so print preview never stalls offline/PWA
const PRINT_FONT_LINK = '';

const PDF_REGULAR_FONT_URL = '/assets/fonts/roar-sans-regular.ttf';
const PDF_BOLD_FONT_URL = '/assets/fonts/roar-sans-bold.ttf';
const PDF_FONT_FAMILY = 'RoarSans';

const cachedLogoDataUrls = new Map<string, string | null>();
const cachedFontBase64 = new Map<string, string>();
let cachedPdfLogoDims: { w: number; h: number } | null = null;

function formatSafePrice(
  formatPrice: (vnd: number, usd?: number) => string,
  vnd: unknown,
  usd: unknown,
  isVi: boolean
): string {
  const numVnd = Number(vnd);
  if (!Number.isFinite(numVnd) || numVnd <= 0) {
    return isVi ? 'Liên hệ' : 'Contact';
  }
  const numUsd = Number(usd);
  return formatPrice(numVnd, Number.isFinite(numUsd) && numUsd > 0 ? numUsd : undefined);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

async function fetchFontBase64(url: string): Promise<string> {
  const cached = cachedFontBase64.get(url);
  if (cached) return cached;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 6000) : undefined;
  try {
    const resp = await fetch(url, { credentials: 'omit', signal: controller?.signal });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} loading font`);
    }
    const buf = await resp.arrayBuffer();
    if (!buf || buf.byteLength < 1000) {
      throw new Error('Invalid font payload');
    }
    const b64 = arrayBufferToBase64(buf);
    cachedFontBase64.set(url, b64);
    return b64;
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

async function resolveInlineLogoDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  if (cachedLogoDataUrls.has(url)) return cachedLogoDataUrls.get(url) ?? null;

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 2000) : undefined;
    const resp = await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      signal: controller?.signal,
    });
    if (timer !== undefined) window.clearTimeout(timer);
    if (!resp.ok) {
      cachedLogoDataUrls.set(url, null);
      return null;
    }
    const blob = await resp.blob();
    if (!blob || !blob.type.startsWith('image/')) {
      cachedLogoDataUrls.set(url, null);
      return null;
    }
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    let finalDataUrl: string | null = null;
    if (dataUrl && typeof Image !== 'undefined') {
      finalDataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        const t = window.setTimeout(() => resolve(null), 1200);
        img.onload = () => {
          window.clearTimeout(t);
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            cachedPdfLogoDims = { w: img.naturalWidth, h: img.naturalHeight };
            try {
              const maxW = 480;
              const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
              const cw = Math.max(1, Math.round(img.naturalWidth * scale));
              const ch = Math.max(1, Math.round(img.naturalHeight * scale));
              const canvas = document.createElement('canvas');
              canvas.width = cw;
              canvas.height = ch;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, cw, ch);
                ctx.drawImage(img, 0, 0, cw, ch);
                const jpegUrl = canvas.toDataURL('image/jpeg', 0.92);
                canvas.width = 0;
                canvas.height = 0;
                resolve(jpegUrl);
                return;
              }
            } catch {
              // Fall through to text letterhead if canvas conversion fails
            }
          }
          resolve(null);
        };
        img.onerror = () => {
          window.clearTimeout(t);
          resolve(null);
        };
        img.src = dataUrl;
      });
    }
    cachedLogoDataUrls.set(url, finalDataUrl);
    return finalDataUrl;
  } catch {
    cachedLogoDataUrls.set(url, null);
    return null;
  }
}

export interface StructuredPdfSection {
  title?: string;
  description?: string;
  columns: Array<{
    header: string;
    widthMm: number;
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
    color?: [number, number, number];
  }>;
  rows: string[][];
}

export interface StructuredPdfSpec {
  docBadge: string;
  subtitle?: string;
  contactLine?: string;
  rightMetaLines: string[];
  pillars?: Array<{ code: string; sub: string }>;
  infoBoxes?: Array<{ title: string; lines: string[] }>;
  kpis?: Array<{ label: string; value: string; sub?: string; dark?: boolean }>;
  sections: StructuredPdfSection[];
  totals?: Array<{ label: string; value: string; final?: boolean }>;
  noteBox?: { title: string; body: string; variant?: 'cream' | 'dark'; rightLine1?: string; rightLine2?: string };
  signatures?: Array<{ title: string; subtitle: string }>;
  isVi: boolean;
}

function stripTagsText(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getElementMultilineText(el: Element | null | undefined): string {
  if (!el) return '';
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  clone.querySelectorAll('div, p, li').forEach((blk) => {
    if (blk.nextSibling) blk.after('\n');
  });
  return (clone.textContent || '')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function parseHtmlToStructuredPdf(htmlDocument: string, isVi: boolean): StructuredPdfSpec {
  const doc = new DOMParser().parseFromString(htmlDocument, 'text/html');
  const docBadge =
    stripTagsText(doc.querySelector('.roar-doc-badge')?.textContent) ||
    (isVi ? 'TÀI LIỆU ROAR COFFEE®' : 'ROAR COFFEE® DOCUMENT');
  const subtitle = stripTagsText(doc.querySelector('.roar-subline')?.textContent) || undefined;
  const contactLine = stripTagsText(doc.querySelector('.roar-contact-line')?.textContent) || undefined;
  const rightMetaLines = Array.from(doc.querySelectorAll('.roar-meta-line'))
    .map((el) => stripTagsText(el.textContent))
    .filter(Boolean);

  const pillars = Array.from(doc.querySelectorAll('.cover-strip .pillar'))
    .map((el) => ({
      code: stripTagsText(el.querySelector('.pillar-code')?.textContent),
      sub: stripTagsText(el.querySelector('.pillar-sub')?.textContent),
    }))
    .filter((p) => p.code);

  const kpis = Array.from(doc.querySelectorAll('.kpi-grid .kpi, .kpi-grid .kpi-card'))
    .map((el) => ({
      label: stripTagsText(el.querySelector('.kpi-label')?.textContent),
      value: stripTagsText(el.querySelector('.kpi-val')?.textContent),
      sub: stripTagsText(el.querySelector('.kpi-sub')?.textContent) || undefined,
      dark: el.classList.contains('kpi-dark'),
    }))
    .filter((k) => k.label || k.value);

  const infoBoxes = Array.from(doc.querySelectorAll('.meta-box > div')).map((col) => {
    const lines = getElementMultilineText(col).split('\n').filter(Boolean);
    return {
      title: lines[0] || '',
      lines: lines.slice(1),
    };
  });

  const contentWidthMm = 186;
  const sections: StructuredPdfSection[] = [];

  const parseTableSection = (table: HTMLTableElement, title?: string, description?: string) => {
    const headerCells = Array.from(table.querySelectorAll('thead th'));
    const headers = headerCells.map((th) => stripTagsText(th.textContent));
    const colCount = Math.max(
      headers.length,
      table.querySelector('tbody tr')?.querySelectorAll('td, th').length || 0
    );
    if (colCount === 0) return;

    const aligns = Array.from({ length: colCount }, (_, i) => {
      const th = headerCells[i] as HTMLElement | undefined;
      const cls = th?.className || '';
      const sty = th?.getAttribute('style') || '';
      if (/text-align\s*:\s*right/i.test(sty) || /\bnum\b/.test(cls)) return 'right' as const;
      if (/text-align\s*:\s*center/i.test(sty)) return 'center' as const;
      return 'left' as const;
    });

    const colEls = Array.from(table.querySelectorAll('colgroup col'));
    let widthsMm: number[];
    if (colEls.length === colCount) {
      const pcts = colEls.map((c) => {
        const m = (c.getAttribute('style') || '').match(/width\s*:\s*([\d.]+)%/i);
        return m ? Number(m[1]) : 100 / colCount;
      });
      const sum = pcts.reduce((a, b) => a + b, 0) || 100;
      widthsMm = pcts.map((p) => (p / sum) * contentWidthMm);
    } else if (colCount === 5) {
      widthsMm = [9, 30, 74, 41, 32];
    } else if (colCount === 4) {
      widthsMm = [10, 32, 62, 82];
    } else if (colCount === 3) {
      widthsMm = [68, 78, 40];
    } else if (colCount === 7) {
      widthsMm = [8, 28, 46, 32, 24, 16, 32];
    } else if (colCount === 8) {
      widthsMm = [8, 24, 52, 16, 16, 20, 25, 25];
    } else {
      widthsMm = Array.from({ length: colCount }, () => contentWidthMm / colCount);
    }

    const bodyRows = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td, th')).map((cell) => getElementMultilineText(cell))
    );

    if (bodyRows.length === 0) return;

    sections.push({
      title: title || undefined,
      description: description || undefined,
      columns: Array.from({ length: colCount }, (_, i) => ({
        header: headers[i] || '',
        widthMm: widthsMm[i],
        align: aligns[i],
      })),
      rows: bodyRows,
    });
  };

  let pendingTitle = '';
  Array.from(doc.body.children).forEach((child) => {
    if (child.classList.contains('section-title')) {
      pendingTitle = stripTagsText(child.textContent);
      return;
    }
    if (child.classList.contains('cat-section')) {
      const t = stripTagsText(child.querySelector('.cat-head h2')?.textContent);
      const d = stripTagsText(child.querySelector('.cat-head p')?.textContent);
      const tbl = child.querySelector('table') as HTMLTableElement | null;
      if (tbl) parseTableSection(tbl, t, d);
      pendingTitle = '';
      return;
    }
    if (child.tagName === 'TABLE') {
      parseTableSection(child as HTMLTableElement, pendingTitle || undefined);
      pendingTitle = '';
    }
  });

  const totals = Array.from(doc.querySelectorAll('.totals .totals-row, .total-box .total-row'))
    .map((row) => {
      const spans = row.querySelectorAll('span, strong');
      return {
        label: stripTagsText(spans[0]?.textContent),
        value: stripTagsText(spans[1]?.textContent),
        final: row.classList.contains('totals-final') || row.classList.contains('total-grand'),
      };
    })
    .filter((t) => t.label || t.value);

  const oemEl = doc.querySelector('.oem-box');
  const noteEl = doc.querySelector('.note, .note-box, .cta-box');
  let noteBox: StructuredPdfSpec['noteBox'];
  if (oemEl) {
    const blocks = oemEl.querySelectorAll(':scope > div');
    const leftText = getElementMultilineText(blocks[0]);
    const [firstLine, ...rest] = leftText.split('\n');
    const rightLines = getElementMultilineText(blocks[1]).split('\n').filter(Boolean);
    noteBox = {
      title: firstLine || '',
      body: rest.join(' '),
      variant: 'dark',
      rightLine1: rightLines[0],
      rightLine2: rightLines[1],
    };
  } else if (noteEl) {
    const full = getElementMultilineText(noteEl);
    const [firstLine, ...rest] = full.split('\n');
    noteBox = {
      title: firstLine || '',
      body: rest.join('\n'),
      variant: 'cream',
    };
  }

  const signatures = Array.from(doc.querySelectorAll('.sign-grid > div, .footer-sign > div'))
    .map((el) => ({
      title: stripTagsText(el.querySelector('strong')?.textContent),
      subtitle: stripTagsText(el.querySelector('.sign-line')?.textContent),
    }))
    .filter((s) => s.title || s.subtitle);

  return {
    docBadge,
    subtitle,
    contactLine,
    rightMetaLines,
    pillars: pillars.length > 0 ? pillars : undefined,
    infoBoxes: infoBoxes.length > 0 ? infoBoxes : undefined,
    kpis: kpis.length > 0 ? kpis : undefined,
    sections,
    totals: totals.length > 0 ? totals : undefined,
    noteBox,
    signatures: signatures.length > 0 ? signatures : undefined,
    isVi,
  };
}

async function exportStructuredVectorPdf(opts: {
  spec: StructuredPdfSpec;
  filenameBase: string;
  onProgress?: (msg: string) => void;
  isCancelled?: () => boolean;
}): Promise<{ fileName: string; blob: Blob; pageCount: number }> {
  const { spec, filenameBase, onProgress, isCancelled } = opts;
  const isVi = spec.isVi;

  onProgress?.(isVi ? 'Đang nạp bộ xuất PDF & font tiếng Việt...' : 'Loading PDF engine & fonts...');

  const [jspdfMod, autoTableMod, regularB64, boldB64, logoDataUrl] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    fetchFontBase64(PDF_REGULAR_FONT_URL),
    fetchFontBase64(PDF_BOLD_FONT_URL),
    resolveInlineLogoDataUrl(resolveBrandLogoUrl('horizontal')),
  ]);

  if (isCancelled?.()) throw new Error('CANCELLED');

  const JsPdfCtor =
    (jspdfMod as unknown as { jsPDF?: typeof import('jspdf')['jsPDF']; default?: typeof import('jspdf')['jsPDF'] })
      ?.jsPDF ?? (jspdfMod as unknown as { default?: typeof import('jspdf')['jsPDF'] })?.default;
  const autoTableFn =
    (autoTableMod as unknown as { default?: typeof import('jspdf-autotable')['default']; autoTable?: typeof import('jspdf-autotable')['default'] })
      ?.default ?? (autoTableMod as unknown as { autoTable?: typeof import('jspdf-autotable')['default'] })?.autoTable;

  if (typeof JsPdfCtor !== 'function' || typeof autoTableFn !== 'function') {
    throw new Error(isVi ? 'Không thể nạp bộ xuất PDF (jsPDF).' : 'Failed to load PDF engine (jsPDF).');
  }

  onProgress?.(isVi ? 'Đang dựng PDF chuẩn A4...' : 'Building vector A4 PDF...');

  const pdf = new JsPdfCtor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.addFileToVFS('roar-sans-regular.ttf', regularB64);
  pdf.addFont('roar-sans-regular.ttf', PDF_FONT_FAMILY, 'normal');
  pdf.addFileToVFS('roar-sans-bold.ttf', boldB64);
  pdf.addFont('roar-sans-bold.ttf', PDF_FONT_FAMILY, 'bold');
  pdf.setFont(PDF_FONT_FAMILY, 'normal');

  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const contentW = pageW - marginX * 2; // 186mm
  const bottomLimit = pageH - 14;
  let y = 12;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      pdf.addPage('a4', 'portrait');
      y = 12;
    }
  };

  // --- Official ROAR COFFEE® Vector Letterhead ---
  const rightBoxW = 72;
  const leftMaxW = contentW - rightBoxW - 6;
  let leftY = y;

  if (logoDataUrl) {
    const ratio = cachedPdfLogoDims ? cachedPdfLogoDims.w / cachedPdfLogoDims.h : 4.2;
    const targetH = 12.5;
    const targetW = Math.min(54, targetH * ratio);
    try {
      const imgFmt = logoDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      pdf.addImage(logoDataUrl, imgFmt, marginX, leftY, targetW, targetW / ratio, undefined, 'FAST');
      leftY += targetW / ratio + 2.5;
    } catch {
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(0, 85, 43);
      pdf.text('ROAR COFFEE®', marginX, leftY + 5);
      leftY += 8;
    }
  } else {
    pdf.setFont(PDF_FONT_FAMILY, 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(0, 85, 43);
    pdf.text('ROAR COFFEE®', marginX, leftY + 5);
    leftY += 8;
  }

  pdf.setFont(PDF_FONT_FAMILY, 'bold');
  pdf.setFontSize(6.5);
  pdf.setTextColor(140, 109, 44);
  pdf.text(
    isVi ? 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG' : 'IGNITING COURAGE · DEFINING CHARACTER',
    marginX,
    leftY + 2
  );
  leftY += 5.5;

  if (spec.subtitle) {
    pdf.setFont(PDF_FONT_FAMILY, 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(20, 20, 20);
    const subLines = pdf.splitTextToSize(spec.subtitle, leftMaxW);
    pdf.text(subLines, marginX, leftY + 2);
    leftY += subLines.length * 4.2 + 1;
  }

  if (spec.contactLine) {
    pdf.setFont(PDF_FONT_FAMILY, 'normal');
    pdf.setFontSize(7.2);
    pdf.setTextColor(82, 82, 82);
    const contactLines = pdf.splitTextToSize(spec.contactLine, leftMaxW);
    pdf.text(contactLines, marginX, leftY + 1.5);
    leftY += contactLines.length * 3.3;
  }

  // Right badge + metadata
  let rightY = y;
  pdf.setFont(PDF_FONT_FAMILY, 'bold');
  pdf.setFontSize(7.2);
  const badgeText = spec.docBadge.toUpperCase();
  const badgeLines = pdf.splitTextToSize(badgeText, rightBoxW - 6);
  const maxBadgeLineW = Math.max(...badgeLines.map((l: string) => pdf.getTextWidth(l)), 36);
  const badgeW = Math.min(rightBoxW, maxBadgeLineW + 7);
  const badgeH = badgeLines.length * 3.5 + 3.4;
  pdf.setFillColor(0, 61, 37);
  pdf.setDrawColor(198, 166, 103);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(pageW - marginX - badgeW, rightY, badgeW, badgeH, 1.5, 1.5, 'FD');
  pdf.setTextColor(243, 217, 155);
  pdf.text(badgeLines, pageW - marginX - badgeW / 2, rightY + 4, { align: 'center' });
  rightY += badgeH + 3.8;

  pdf.setFont(PDF_FONT_FAMILY, 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(63, 63, 70);
  for (const meta of spec.rightMetaLines) {
    const ml = pdf.splitTextToSize(meta, rightBoxW);
    pdf.text(ml, pageW - marginX, rightY, { align: 'right' });
    rightY += ml.length * 3.4;
  }

  y = Math.max(leftY, rightY) + 3.5;
  // Double brand rule (green + gold)
  pdf.setDrawColor(0, 85, 43);
  pdf.setLineWidth(0.75);
  pdf.line(marginX, y, pageW - marginX, y);
  pdf.setDrawColor(198, 166, 103);
  pdf.setLineWidth(0.4);
  pdf.line(marginX, y + 1.2, pageW - marginX, y + 1.2);
  y += 5;

  // --- Optional 4-Pillar Cover Strip ---
  if (spec.pillars && spec.pillars.length > 0) {
    const gap = 3;
    const count = spec.pillars.length;
    const boxW = (contentW - gap * (count - 1)) / count;
    const boxH = 14.5;
    ensureSpace(boxH + 3);
    spec.pillars.forEach((p, idx) => {
      const bx = marginX + idx * (boxW + gap);
      pdf.setFillColor(248, 245, 239);
      pdf.setDrawColor(226, 221, 210);
      pdf.setLineWidth(0.25);
      pdf.roundedRect(bx, y, boxW, boxH, 1.2, 1.2, 'FD');
      pdf.setFillColor(0, 85, 43);
      pdf.rect(bx, y, boxW, 0.9, 'F');
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(0, 85, 43);
      pdf.text(p.code, bx + 2.5, y + 4.8);
      pdf.setFont(PDF_FONT_FAMILY, 'normal');
      pdf.setFontSize(6.2);
      pdf.setTextColor(85, 85, 85);
      const sl = pdf.splitTextToSize(p.sub, boxW - 5);
      pdf.text(sl.slice(0, 2), bx + 2.5, y + 8.3);
    });
    y += boxH + 5;
  }

  // --- Optional Customer/Meta Info Boxes ---
  if (spec.infoBoxes && spec.infoBoxes.length > 0) {
    const gap = 4;
    const cols = Math.min(2, spec.infoBoxes.length);
    const boxW = (contentW - gap * (cols - 1)) / cols;
    const boxLines = spec.infoBoxes.map((b) => ({
      title: b.title,
      wrapped: b.lines.flatMap((line) => pdf.splitTextToSize(line, boxW - 6) as string[]),
    }));
    const maxLines = Math.max(...boxLines.map((b) => b.wrapped.length), 1);
    const boxH = 8 + maxLines * 3.6;
    ensureSpace(boxH + 4);
    boxLines.forEach((b, idx) => {
      const bx = marginX + (idx % cols) * (boxW + gap);
      pdf.setFillColor(248, 245, 239);
      pdf.setDrawColor(226, 221, 210);
      pdf.roundedRect(bx, y, boxW, boxH, 1.5, 1.5, 'FD');
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(7.8);
      pdf.setTextColor(0, 61, 37);
      pdf.text(b.title, bx + 3, y + 5);
      pdf.setFont(PDF_FONT_FAMILY, 'normal');
      pdf.setFontSize(7.1);
      pdf.setTextColor(40, 40, 40);
      pdf.text(b.wrapped, bx + 3, y + 9);
    });
    y += boxH + 5;
  }

  // --- Optional KPI Strip ---
  if (spec.kpis && spec.kpis.length > 0) {
    const cols = Math.min(spec.kpis.length >= 4 ? 4 : 3, spec.kpis.length);
    const gap = 3;
    const boxW = (contentW - gap * (cols - 1)) / cols;
    const boxH = 16;
    for (let i = 0; i < spec.kpis.length; i += cols) {
      ensureSpace(boxH + 3);
      const rowItems = spec.kpis.slice(i, i + cols);
      rowItems.forEach((k, cIdx) => {
        const bx = marginX + cIdx * (boxW + gap);
        if (k.dark) {
          pdf.setFillColor(0, 61, 37);
          pdf.setDrawColor(0, 61, 37);
        } else {
          pdf.setFillColor(248, 245, 239);
          pdf.setDrawColor(226, 221, 210);
        }
        pdf.roundedRect(bx, y, boxW, boxH, 1.2, 1.2, 'FD');
        pdf.setFont(PDF_FONT_FAMILY, 'bold');
        pdf.setFontSize(6.2);
        pdf.setTextColor(k.dark ? 198 : 82, k.dark ? 166 : 82, k.dark ? 103 : 82);
        pdf.text(pdf.splitTextToSize(k.label.toUpperCase(), boxW - 5)[0] || '', bx + 2.5, y + 4.8);
        pdf.setFont(PDF_FONT_FAMILY, 'bold');
        pdf.setFontSize(8.8);
        pdf.setTextColor(k.dark ? 255 : 0, k.dark ? 255 : 85, k.dark ? 255 : 43);
        pdf.text(pdf.splitTextToSize(k.value, boxW - 5)[0] || '', bx + 2.5, y + 10);
        if (k.sub) {
          pdf.setFont(PDF_FONT_FAMILY, 'normal');
          pdf.setFontSize(6.2);
          pdf.setTextColor(k.dark ? 243 : 90, k.dark ? 217 : 90, k.dark ? 155 : 90);
          pdf.text(pdf.splitTextToSize(k.sub, boxW - 5)[0] || '', bx + 2.5, y + 13.7);
        }
      });
      y += boxH + 3.5;
    }
    y += 1.5;
  }

  // --- Data Table Sections (autoTable with repeating headers) ---
  for (const section of spec.sections) {
    if (isCancelled?.()) throw new Error('CANCELLED');
    const headerNeeded = (section.title ? 12 : 0) + (section.description ? 5 : 0) + 16;
    ensureSpace(headerNeeded);

    if (section.title) {
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(8.8);
      pdf.setTextColor(0, 61, 37);
      const tLines = pdf.splitTextToSize(section.title.toUpperCase(), contentW);
      pdf.text(tLines, marginX, y + 3.5);
      y += tLines.length * 4 + 0.8;
    }
    if (section.description) {
      pdf.setFont(PDF_FONT_FAMILY, 'normal');
      pdf.setFontSize(7.1);
      pdf.setTextColor(87, 83, 78);
      const dLines = pdf.splitTextToSize(section.description, contentW);
      pdf.text(dLines, marginX, y + 2.5);
      y += dLines.length * 3.2 + 1.5;
    }

    const colStyles: Record<number, Record<string, unknown>> = {};
    section.columns.forEach((col, i) => {
      colStyles[i] = {
        cellWidth: col.widthMm,
        halign: col.align || 'left',
        fontStyle: col.bold ? 'bold' : 'normal',
        textColor: col.color || [27, 27, 27],
      };
    });

    autoTableFn(pdf, {
      startY: y,
      margin: { left: marginX, right: marginX, top: 12, bottom: 13 },
      head: [section.columns.map((c) => c.header)],
      body: section.rows,
      theme: 'grid',
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      styles: {
        font: PDF_FONT_FAMILY,
        fontSize: 7.2,
        cellPadding: { top: 2.1, right: 2.1, bottom: 2.1, left: 2.1 },
        lineColor: [232, 227, 217],
        lineWidth: 0.2,
        textColor: [27, 27, 27],
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        font: PDF_FONT_FAMILY,
        fontStyle: 'bold',
        fontSize: 6.9,
        fillColor: [0, 61, 37],
        textColor: [248, 245, 239],
        cellPadding: { top: 2.3, right: 2.1, bottom: 2.3, left: 2.1 },
      },
      alternateRowStyles: {
        fillColor: [252, 251, 248],
      },
      columnStyles: colStyles as never,
    });

    const lastAuto = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
    y = (lastAuto?.finalY ?? y + 10) + 5;
  }

  // --- Optional Totals Block ---
  if (spec.totals && spec.totals.length > 0) {
    const totalsW = 78;
    const totalsX = pageW - marginX - totalsW;
    const totalH = spec.totals.length * 5.6 + 6;
    ensureSpace(totalH + 4);
    spec.totals.forEach((tr) => {
      if (tr.final) {
        pdf.setDrawColor(0, 85, 43);
        pdf.setLineWidth(0.5);
        pdf.line(totalsX, y - 0.5, pageW - marginX, y - 0.5);
        pdf.setFont(PDF_FONT_FAMILY, 'bold');
        pdf.setFontSize(9.2);
        pdf.setTextColor(0, 85, 43);
        y += 3.6;
      } else {
        pdf.setFont(PDF_FONT_FAMILY, 'normal');
        pdf.setFontSize(7.8);
        pdf.setTextColor(40, 40, 40);
        y += 2.6;
      }
      pdf.text(tr.label, totalsX, y);
      pdf.text(tr.value, pageW - marginX, y, { align: 'right' });
      y += 2.6;
    });
    y += 4;
  }

  // --- Optional Note / OEM Footer Box ---
  if (spec.noteBox) {
    const isDark = spec.noteBox.variant === 'dark';
    const textW = isDark && spec.noteBox.rightLine1 ? contentW - 38 : contentW - 10;
    pdf.setFont(PDF_FONT_FAMILY, 'bold');
    pdf.setFontSize(7.6);
    const titleLines = pdf.splitTextToSize(spec.noteBox.title, textW);
    pdf.setFont(PDF_FONT_FAMILY, 'normal');
    pdf.setFontSize(7.1);
    const bodyLines = spec.noteBox.body ? pdf.splitTextToSize(spec.noteBox.body, textW) : [];
    const boxH = Math.max(15, titleLines.length * 3.8 + bodyLines.length * 3.4 + 7);
    ensureSpace(boxH + 4);

    if (isDark) {
      pdf.setFillColor(0, 61, 37);
      pdf.setDrawColor(198, 166, 103);
      pdf.setLineWidth(0.4);
      pdf.roundedRect(marginX, y, contentW, boxH, 1.8, 1.8, 'FD');
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(243, 217, 155);
      pdf.text(titleLines, marginX + 4, y + 5.2);
      pdf.setFont(PDF_FONT_FAMILY, 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(248, 245, 239);
      if (bodyLines.length > 0) {
        pdf.text(bodyLines, marginX + 4, y + 5.2 + titleLines.length * 3.8 + 0.5);
      }
      if (spec.noteBox.rightLine1) {
        pdf.setFont(PDF_FONT_FAMILY, 'bold');
        pdf.setFontSize(7.8);
        pdf.setTextColor(243, 217, 155);
        pdf.text(spec.noteBox.rightLine1, pageW - marginX - 4, y + boxH / 2 - 0.5, { align: 'right' });
      }
      if (spec.noteBox.rightLine2) {
        pdf.setFont(PDF_FONT_FAMILY, 'normal');
        pdf.setFontSize(7);
        pdf.setTextColor(230, 230, 220);
        pdf.text(spec.noteBox.rightLine2, pageW - marginX - 4, y + boxH / 2 + 3.4, { align: 'right' });
      }
    } else {
      pdf.setFillColor(248, 245, 239);
      pdf.setDrawColor(198, 166, 103);
      pdf.setLineWidth(0.3);
      pdf.roundedRect(marginX, y, contentW, boxH, 1.5, 1.5, 'FD');
      pdf.setFillColor(0, 85, 43);
      pdf.rect(marginX, y, 1.4, boxH, 'F');
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(0, 61, 37);
      pdf.text(titleLines, marginX + 4.5, y + 5);
      pdf.setFont(PDF_FONT_FAMILY, 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(51, 51, 51);
      if (bodyLines.length > 0) {
        pdf.text(bodyLines, marginX + 4.5, y + 5 + titleLines.length * 3.8 + 0.5);
      }
    }
    y += boxH + 5;
  }

  // --- Optional Signatures Grid ---
  if (spec.signatures && spec.signatures.length > 0) {
    ensureSpace(26);
    const cols = spec.signatures.length;
    const colW = contentW / cols;
    spec.signatures.forEach((sig, i) => {
      const cx = marginX + colW * i + colW / 2;
      pdf.setFont(PDF_FONT_FAMILY, 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(27, 27, 27);
      pdf.text(sig.title, cx, y + 4, { align: 'center' });
      pdf.setDrawColor(161, 161, 170);
      pdf.setLineWidth(0.25);
      pdf.line(cx - 28, y + 19, cx + 28, y + 19);
      pdf.setFont(PDF_FONT_FAMILY, 'normal');
      pdf.setFontSize(6.9);
      pdf.setTextColor(82, 82, 91);
      pdf.text(sig.subtitle, cx, y + 23, { align: 'center' });
    });
  }

  // --- Page Footers ---
  const pageCount = pdf.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    pdf.setPage(i);
    pdf.setDrawColor(225, 220, 210);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, pageH - 9.5, pageW - marginX, pageH - 9.5);
    pdf.setFont(PDF_FONT_FAMILY, 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(115, 115, 115);
    pdf.text('ROAR COFFEE® · roarcoffee.vn', marginX, pageH - 5.5);
    pdf.text(
      `${isVi ? 'Trang' : 'Page'} ${i} / ${pageCount}`,
      pageW - marginX,
      pageH - 5.5,
      { align: 'right' }
    );
  }

  const cleanName = `${filenameBase.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-')}.pdf`;
  const blob = pdf.output('blob');
  return { fileName: cleanName, blob, pageCount };
}

function triggerBlobDownload(blob: Blob, fileName: string): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return url;
}

function triggerHiddenIframePrint(
  htmlDocument: string,
  isVi = true,
  filenameBase = 'ROAR-Document',
  structuredPdfSpec?: StructuredPdfSpec
): boolean {
  if (typeof document === 'undefined') return false;
  const existing = document.getElementById('roar-print-overlay');
  if (existing) existing.remove();

  // Clean up any legacy direct-print class/sheet from older builds so React SPA never gets stuck hidden/frozen
  document.body.classList.remove('roar-direct-print-active');
  document.getElementById('roar-print-direct-sheet')?.remove();

  const objectUrlsToRevoke: string[] = [];
  let cancelled = false;
  let exporting = false;

  const overlay = document.createElement('div');
  overlay.id = 'roar-print-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:99999;background:rgba(10,16,13,0.84);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;';

  const card = document.createElement('div');
  card.style.cssText =
    'width:100%;max-width:920px;height:min(92vh,900px);background:#fff;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.45);border:1px solid rgba(198,166,103,0.45);';

  const toolbar = document.createElement('div');
  toolbar.style.cssText =
    'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;background:#003D25;color:#F8F5EF;border-bottom:1px solid rgba(198,166,103,0.3);';

  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'font-weight:700;font-size:13.5px;display:flex;align-items:center;gap:10px;';
  const logoBadge = document.createElement('img');
  logoBadge.src = resolveBrandLogoUrl('horizontal');
  logoBadge.alt = 'ROAR COFFEE®';
  logoBadge.style.cssText = 'height:24px;width:auto;filter:brightness(0) invert(1);object-fit:contain;';
  logoBadge.onerror = () => {
    logoBadge.style.display = 'none';
  };
  const titleText = document.createElement('span');
  titleText.textContent = isVi ? 'Xem trước & Tải PDF / In Chính Thức' : 'Official Print Preview & PDF Export';
  titleEl.appendChild(logoBadge);
  titleEl.appendChild(titleText);

  const btnGroup = document.createElement('div');
  btnGroup.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;';

  const statusBar = document.createElement('div');
  statusBar.style.cssText =
    'display:none;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px 16px;font-size:12px;font-weight:600;border-bottom:1px solid rgba(0,0,0,0.08);background:#F8F5EF;color:#003D25;';
  const setStatus = (
    msg: string,
    tone: 'info' | 'ok' | 'error' = 'info',
    link?: { href: string; download: string; label: string }
  ) => {
    statusBar.replaceChildren();
    statusBar.style.display = msg ? 'flex' : 'none';
    const textSpan = document.createElement('span');
    textSpan.textContent = msg;
    statusBar.appendChild(textSpan);
    if (link) {
      const a = document.createElement('a');
      a.href = link.href;
      a.download = link.download;
      a.textContent = link.label;
      a.style.cssText = 'color:#00552B;text-decoration:underline;font-weight:800;white-space:nowrap;';
      statusBar.appendChild(a);
    }
    if (tone === 'error') {
      statusBar.style.background = '#FEF2F2';
      statusBar.style.color = '#991B1B';
    } else if (tone === 'ok') {
      statusBar.style.background = '#ECFDF5';
      statusBar.style.color = '#065F46';
    } else {
      statusBar.style.background = '#F8F5EF';
      statusBar.style.color = '#003D25';
    }
  };

  const iframe = document.createElement('iframe');
  iframe.id = 'roar-print-frame';
  iframe.title = titleText.textContent;
  iframe.style.cssText = 'flex:1;width:100%;border:0;background:#fff;';
  iframe.srcdoc = htmlDocument;

  const pdfBtn = document.createElement('button');
  pdfBtn.type = 'button';
  pdfBtn.textContent = isVi ? 'Tải PDF (.pdf)' : 'Download PDF';
  pdfBtn.style.cssText =
    'padding:8px 14px;border-radius:8px;border:0;background:#C6A667;color:#111111;font-weight:800;font-size:12px;cursor:pointer;';
  pdfBtn.onclick = async () => {
    if (exporting) return;
    exporting = true;
    cancelled = false;
    pdfBtn.disabled = true;
    pdfBtn.style.opacity = '0.75';
    const origLabel = pdfBtn.textContent;
    pdfBtn.textContent = isVi ? 'Đang tạo PDF...' : 'Generating PDF...';
    setStatus(isVi ? 'Đang tạo file PDF vector chuẩn A4...' : 'Generating vector A4 PDF...', 'info');
    try {
      const spec = structuredPdfSpec ?? parseHtmlToStructuredPdf(htmlDocument, isVi);
      const { fileName, blob, pageCount } = await exportStructuredVectorPdf({
        spec,
        filenameBase,
        onProgress: (msg) => setStatus(msg, 'info'),
        isCancelled: () => cancelled,
      });
      const blobUrl = triggerBlobDownload(blob, fileName);
      objectUrlsToRevoke.push(blobUrl);
      setStatus(
        isVi
          ? `Đã tạo PDF (${pageCount} trang): ${fileName}`
          : `PDF ready (${pageCount} pages): ${fileName}`,
        'ok',
        {
          href: blobUrl,
          download: fileName,
          label: isVi ? 'Tải lại file' : 'Download again',
        }
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        setStatus(isVi ? 'Đã hủy tạo PDF.' : 'PDF export cancelled.', 'info');
      } else {
        const detail = err instanceof Error ? err.message : '';
        setStatus(
          isVi
            ? `Không thể tạo PDF${detail ? ` (${detail})` : ''}. Vui lòng bấm "In trực tiếp" hoặc "Tải (.html)".`
            : `Could not generate PDF${detail ? ` (${detail})` : ''}. Please use "Print" or "Save (.html)".`,
          'error'
        );
      }
    } finally {
      exporting = false;
      pdfBtn.disabled = false;
      pdfBtn.style.opacity = '1';
      pdfBtn.textContent = origLabel;
    }
  };

  const printBtn = document.createElement('button');
  printBtn.type = 'button';
  printBtn.textContent = isVi ? 'In trực tiếp' : 'Print';
  printBtn.style.cssText =
    'padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.34);background:rgba(255,255,255,0.12);color:#fff;font-weight:700;font-size:12px;cursor:pointer;';
  printBtn.onclick = () => {
    // Print strictly inside the lightweight isolated pure-HTML iframe — NEVER calls window.print() on the heavy React SPA.
    try {
      const win = iframe.contentWindow;
      if (!win) throw new Error('No iframe window');
      win.focus();
      win.print();
    } catch {
      setStatus(
        isVi
          ? 'Trình duyệt đang chặn hộp thoại in — hãy bấm "Tải PDF (.pdf)" (xuất nhanh không treo máy) hoặc "Tải (.html)".'
          : 'Print dialog is blocked in this browser — click "Download PDF" or "Save (.html)".',
        'info'
      );
    }
  };

  const downloadBtn = document.createElement('button');
  downloadBtn.type = 'button';
  downloadBtn.textContent = isVi ? 'Tải (.html)' : 'Save (.html)';
  downloadBtn.style.cssText =
    'padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.08);color:#fff;font-weight:600;font-size:12px;cursor:pointer;';
  downloadBtn.onclick = () => {
    const fileName = `${filenameBase.replace(/[^a-zA-Z0-9_-]/g, '-')}.html`;
    const blob = new Blob([htmlDocument], { type: 'text/html;charset=utf-8' });
    const url = triggerBlobDownload(blob, fileName);
    objectUrlsToRevoke.push(url);
    setStatus(
      isVi ? 'Đã tải bản lưu HTML — mở bằng trình duyệt để xem hoặc lưu PDF nhanh.' : 'Saved HTML copy.',
      'ok',
      { href: url, download: fileName, label: isVi ? 'Tải lại' : 'Download again' }
    );
  };

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = isVi ? 'Đóng' : 'Close';
  closeBtn.style.cssText =
    'padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:transparent;color:#F8F5EF;font-weight:600;font-size:12px;cursor:pointer;';

  const cleanup = () => {
    cancelled = true;
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    for (const u of objectUrlsToRevoke) {
      window.setTimeout(() => URL.revokeObjectURL(u), 2000);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') cleanup();
  };
  window.addEventListener('keydown', onKeyDown);

  closeBtn.onclick = cleanup;
  overlay.onclick = (e) => {
    if (e.target === overlay) cleanup();
  };

  btnGroup.appendChild(pdfBtn);
  btnGroup.appendChild(printBtn);
  btnGroup.appendChild(downloadBtn);
  btnGroup.appendChild(closeBtn);
  toolbar.appendChild(titleEl);
  toolbar.appendChild(btnGroup);
  card.appendChild(toolbar);
  card.appendChild(statusBar);
  card.appendChild(iframe);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  return true;
}

export interface PrintableOrderItem {
  sku?: string;
  product_name_vi?: string;
  product_name_en?: string;
  variant_label?: string;
  quantity: number;
  unit_price_vnd?: number;
  line_total_vnd?: number;
}

export interface PrintableOrderData {
  orderNumber: string;
  createdAt?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  orderStatus?: string;
  deliveryPlanLabel?: string;
  subscriptionDiscount?: number;
  subtotal?: number;
  discountAmount?: number;
  pointsDiscount?: number;
  shippingFee?: number;
  total: number;
  items?: PrintableOrderItem[];
  invoiceInfo?: {
    required?: boolean;
    companyName?: string;
    taxId?: string;
    companyAddress?: string;
    invoiceEmail?: string;
  };
}

export function printOrderInvoice(
  order: PrintableOrderData,
  lang: Lang,
  formatPrice: (vnd: number, usd?: number) => string,
  companySettings?: Record<string, string>
): boolean {
  const isVi = lang === 'vi';
  const rows = (order.items || [])
    .map((it, idx) => {
      const name = isVi
        ? it.product_name_vi || it.product_name_en || it.sku || `Item ${idx + 1}`
        : it.product_name_en || it.product_name_vi || it.sku || `Item ${idx + 1}`;
      const lineTotal =
        Number(it.line_total_vnd ?? 0) ||
        Number(it.unit_price_vnd ?? 0) * Number(it.quantity || 1);
      const unitPrice =
        Number(it.unit_price_vnd ?? 0) ||
        Math.round(lineTotal / Math.max(1, Number(it.quantity || 1)));
      return `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e5e5;">${idx + 1}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e5e5;">
            <strong>${escapeHtml(name)}</strong>
            ${it.variant_label ? `<div style="font-size:11px;color:#555;">${escapeHtml(it.variant_label)}</div>` : ''}
            ${it.sku ? `<div style="font-size:10px;font-family:monospace;color:#00552B;">SKU: ${escapeHtml(it.sku)}</div>` : ''}
          </td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e5e5;text-align:center;">${Number(it.quantity || 1)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e5e5;text-align:right;">${escapeHtml(formatPrice(unitPrice))}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e5e5;text-align:right;font-weight:600;">${escapeHtml(formatPrice(lineTotal))}</td>
        </tr>
      `;
    })
    .join('');

  const subtotal = Number(order.subtotal ?? order.total);
  const discount = Number(order.discountAmount ?? 0);
  const subDisc = Number(order.subscriptionDiscount ?? 0);
  const ptsDisc = Number(order.pointsDiscount ?? 0);
  const shipping = Number(order.shippingFee ?? 0);
  const contactEmail = companySettings?.contact_email || 'hello@roarcoffee.vn';
  const hotline = companySettings?.hotline || companySettings?.zalo_phone || '0904 313 192';
  const office = isVi
    ? companySettings?.office_address_vi || 'TP. Hồ Chí Minh, Việt Nam'
    : companySettings?.office_address_en || 'Ho Chi Minh City, Vietnam';

  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi ? 'PHIẾU XÁC NHẬN & HÓA ĐƠN' : 'ORDER RECEIPT & INVOICE',
    contactLine: `${office} · ${contactEmail} · Hotline: ${hotline}`,
    rightMetaLines: [
      `<span style="font-family:monospace;font-size:13.5px;font-weight:800;color:#003D25;">${escapeHtml(order.orderNumber)}</span>`,
      `${isVi ? 'Ngày lập:' : 'Date:'} ${escapeHtml(order.createdAt || new Date().toISOString().slice(0, 16).replace('T', ' '))}`,
      `roarcoffee.vn`,
    ],
    isVi,
  });

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${isVi ? 'Hóa đơn ROAR COFFEE' : 'ROAR COFFEE Receipt'} — ${escapeHtml(order.orderNumber)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Plus Jakarta Sans', 'Be Vietnam Pro', Arial, sans-serif; color: #1b1b1b; font-size: 13px; line-height: 1.5; margin: 0; padding: 18px 22px; min-width: 720px; }
    @media print { body { min-width: 0 !important; width: auto !important; padding: 0 !important; } }
    ${SHARED_LETTERHEAD_CSS}
    .meta-box { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; background: #F8F5EF; border: 1px solid #e2ddd2; border-radius: 8px; padding: 14px; margin-bottom: 18px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12.5px; }
    th { background: #003D25; color: #F8F5EF; text-align: left; padding: 9px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
    .totals { max-width: 340px; margin-left: auto; font-size: 12.5px; }
    .totals-row { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid #eee; }
    .totals-final { font-size: 15px; font-weight: 800; color: #00552B; border-top: 2px solid #00552B; border-bottom: none; padding-top: 8px; margin-top: 4px; }
    .sub-pill { display:inline-block;margin-top:4px;padding:3px 8px;border-radius:4px;background:#00552B;color:#F3D99B;font-size:11px;font-weight:700; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #ddd; font-size: 11px; color: #666; text-align: center; }
  </style>
</head>
<body>
  ${letterheadHtml}

  <div class="meta-box">
    <div>
      <div style="font-weight:700;color:#003D25;margin-bottom:4px;">${isVi ? 'Thông tin Khách hàng' : 'Customer Details'}</div>
      <div><strong>${escapeHtml(order.customerName || 'ROAR Customer')}</strong></div>
      ${order.customerEmail ? `<div>Email: ${escapeHtml(order.customerEmail)}</div>` : ''}
      ${order.customerPhone ? `<div>${isVi ? 'SĐT' : 'Phone'}: ${escapeHtml(order.customerPhone)}</div>` : ''}
      ${order.shippingAddress ? `<div>${isVi ? 'Giao tới' : 'Address'}: ${escapeHtml(order.shippingAddress)}</div>` : ''}
    </div>
    <div>
      <div style="font-weight:700;color:#003D25;margin-bottom:4px;">${isVi ? 'Thanh toán & Xử lý' : 'Payment & Status'}</div>
      <div>${isVi ? 'Phương thức' : 'Method'}: <strong>${escapeHtml((order.paymentMethod || 'cod').toUpperCase())}</strong></div>
      ${order.paymentStatus ? `<div>${isVi ? 'Thanh toán' : 'Payment'}: ${escapeHtml(order.paymentStatus)}</div>` : ''}
      ${order.orderStatus ? `<div>${isVi ? 'Trạng thái đơn' : 'Order Status'}: ${escapeHtml(order.orderStatus)}</div>` : ''}
      ${order.deliveryPlanLabel ? `<div class="sub-pill">${escapeHtml(order.deliveryPlanLabel)}</div>` : ''}
    </div>
  </div>

  ${
    order.invoiceInfo?.required
      ? `<div style="background:#FFFBF2;border:1px solid #C6A667;border-radius:8px;padding:12px 14px;margin-bottom:16px;font-size:12px;">
    <div style="font-weight:700;color:#003D25;margin-bottom:4px;">${isVi ? 'THÔNG TIN XUẤT HÓA ĐƠN VAT CÔNG TY' : 'COMPANY VAT INVOICE DETAILS'}</div>
    <div><strong>${isVi ? 'Tên công ty:' : 'Company:'}</strong> ${escapeHtml(order.invoiceInfo.companyName || '')}</div>
    <div><strong>${isVi ? 'Mã số thuế (MST):' : 'Tax ID:'}</strong> <span style="font-family:monospace;">${escapeHtml(order.invoiceInfo.taxId || '')}</span></div>
    <div><strong>${isVi ? 'Địa chỉ GPKD:' : 'Registered Address:'}</strong> ${escapeHtml(order.invoiceInfo.companyAddress || '')}</div>
    <div><strong>${isVi ? 'Email nhận hóa đơn:' : 'E-Invoice Email:'}</strong> ${escapeHtml(order.invoiceInfo.invoiceEmail || order.customerEmail || '')}</div>
  </div>`
      : ''
  }

  ${
    rows
      ? `<table>
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>${isVi ? 'Sản phẩm' : 'Product'}</th>
        <th style="text-align:center;width:64px;">${isVi ? 'SL' : 'Qty'}</th>
        <th style="text-align:right;width:120px;">${isVi ? 'Đơn giá' : 'Unit'}</th>
        <th style="text-align:right;width:130px;">${isVi ? 'Thành tiền' : 'Subtotal'}</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`
      : ''
  }

  <div class="totals">
    <div class="totals-row">
      <span>${isVi ? 'Tạm tính' : 'Subtotal'}</span>
      <span>${escapeHtml(formatPrice(subtotal))}</span>
    </div>
    ${
      subDisc > 0
        ? `<div class="totals-row" style="color:#00552B;font-weight:600;"><span>${isVi ? 'Ưu đãi Giao Định Kỳ (-10%)' : 'Auto-Delivery Savings (-10%)'}</span><span>-${escapeHtml(formatPrice(subDisc))}</span></div>`
        : ''
    }
    ${
      discount > 0
        ? `<div class="totals-row"><span>${isVi ? 'Giảm giá Voucher' : 'Voucher Discount'}</span><span>-${escapeHtml(formatPrice(discount))}</span></div>`
        : ''
    }
    ${
      ptsDisc > 0
        ? `<div class="totals-row"><span>${isVi ? 'Quy đổi điểm thưởng' : 'Points Redeemed'}</span><span>-${escapeHtml(formatPrice(ptsDisc))}</span></div>`
        : ''
    }
    <div class="totals-row">
      <span>${isVi ? 'Phí vận chuyển' : 'Shipping Fee'}</span>
      <span>${shipping === 0 ? (isVi ? 'Miễn phí' : 'Free') : escapeHtml(formatPrice(shipping))}</span>
    </div>
    <div class="totals-row totals-final">
      <span>${isVi ? 'Tổng thanh toán' : 'Total Due'}</span>
      <span>${escapeHtml(formatPrice(order.total))}</span>
    </div>
  </div>

  <div class="footer">
    ${
      isVi
        ? 'Cảm ơn Quý khách đã đồng hành cùng ROAR COFFEE®. Phiếu được xuất trực tiếp từ hệ thống xác thực đơn hàng roarcoffee.vn.'
        : 'Thank you for choosing ROAR COFFEE®. This receipt is generated directly from our verified order ledger at roarcoffee.vn.'
    }
  </div>
</body>
</html>`;

  return triggerHiddenIframePrint(html, isVi, `ROAR-Invoice-${order.orderNumber || 'Order'}`);
}

export function buildB2BQuoteSheetHtml(opts: {
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  products: Product[];
  lang: Lang;
  mode: 'green_bean' | 'roasted_beans';
  formatPrice: (vnd: number, usd?: number) => string;
  companySettings?: Record<string, string>;
}): string {
  const { lang, mode, products, formatPrice, companySettings } = opts;
  const isVi = lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const b2bEmail = companySettings?.b2b_email || 'b2b@roarcoffee.vn';
  const hotline = companySettings?.hotline || companySettings?.zalo_phone || '0904 313 192';

  const bodyRows = products
    .map((p, idx) => {
      const name = isVi ? p.name_vi : p.name_en;
      const gs1Code = p.variants?.[0]?.barcode || p.barcode || '';
      if (mode === 'green_bean') {
        return `
          <tr>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;">${idx + 1}</td>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;font-family:monospace;font-weight:700;color:#00552B;">
              ${escapeHtml(p.sku)}
              ${gs1Code ? `<div style="font-size:9.5px;font-weight:500;color:#555;margin-top:2px;">GS1: ${escapeHtml(gs1Code)}</div>` : ''}
            </td>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;"><strong>${escapeHtml(name)}</strong><div style="font-size:10.5px;color:#555;">${escapeHtml(p.origin_region)}</div></td>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;">${escapeHtml(p.screen_size)} · ${escapeHtml(p.processing_method)}</td>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;font-size:11px;">${escapeHtml(p.moisture_content)}</td>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;">${escapeHtml(p.moq || '30 kg')}</td>
            <td style="padding:7px 8px;border-bottom:1px solid #e5e5e5;text-align:right;font-weight:700;white-space:nowrap;">${escapeHtml(formatSafePrice(formatPrice, p.price_vnd, p.price_usd, isVi))}/kg</td>
          </tr>
        `;
      }

      const tiers = Array.isArray(p.pricing_tiers) ? p.pricing_tiers : [];
      const variants = Array.isArray(p.variants) ? p.variants : [];
      const tierSummary =
        tiers.length > 0
          ? tiers
              .map(
                (tr) =>
                  `${escapeHtml(isVi ? tr.labelVi : tr.labelEn)}: <strong>${escapeHtml(formatSafePrice(formatPrice, tr.priceVnd, tr.priceUsd, isVi))}</strong>`
              )
              .join(' &nbsp;|&nbsp; ')
          : variants.length > 0
            ? variants
                .map(
                  (v) =>
                    `${escapeHtml(v.label)}: <strong>${escapeHtml(formatSafePrice(formatPrice, v.priceVnd, v.priceUsd, isVi))}</strong>`
                )
                .join(' &nbsp;|&nbsp; ')
            : `<strong>${escapeHtml(formatSafePrice(formatPrice, p.price_vnd, p.price_usd, isVi))}</strong>`;

      return `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #e5e5e5;">${idx + 1}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e5e5;font-family:monospace;font-weight:700;color:#00552B;">
            ${escapeHtml(p.sku)}
            ${gs1Code ? `<div style="font-size:9.5px;font-weight:500;color:#555;margin-top:2px;">GS1: ${escapeHtml(gs1Code)}</div>` : ''}
          </td>
          <td style="padding:8px;border-bottom:1px solid #e5e5e5;"><strong>${escapeHtml(name)}</strong><div style="font-size:10.5px;color:#555;">${escapeHtml([p.coffee_type, p.screen_size].filter(Boolean).join(' · '))}</div></td>
          <td style="padding:8px;border-bottom:1px solid #e5e5e5;font-size:11.5px;line-height:1.5;">${tierSummary}</td>
        </tr>
      `;
    })
    .join('');

  const tableHeader =
    mode === 'green_bean'
      ? `<tr>
          <th>#</th>
          <th>SKU</th>
          <th>${isVi ? 'Tên lô & Vùng trồng' : 'Lot & Origin'}</th>
          <th>${isVi ? 'Sàng & Chế biến' : 'Screen / Proc'}</th>
          <th>${isVi ? 'Độ ẩm / Tỷ trọng' : 'Moisture'}</th>
          <th>MOQ</th>
          <th style="text-align:right;">${isVi ? 'Giá tham chiếu' : 'Ref. Price'}</th>
        </tr>`
      : `<tr>
          <th>#</th>
          <th>SKU</th>
          <th>${isVi ? 'Dòng Hạt Rang / Espresso' : 'Roasted Bean / Espresso Line'}</th>
          <th>${isVi ? 'Bảng giá theo sản lượng / quy cách' : 'Volume Tier / Pack Pricing'}</th>
        </tr>`;

  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi ? 'BẢNG BÁO GIÁ THƯƠNG MẠI B2B' : 'B2B COMMERCIAL QUOTATION',
    subtitle: isVi ? opts.titleVi : opts.titleEn,
    contactLine: isVi ? opts.subtitleVi : opts.subtitleEn,
    rightMetaLines: [
      `<strong>${isVi ? 'Ngày xuất:' : 'Issued:'}</strong> ${today}`,
      `<strong>B2B Desk:</strong> ${escapeHtml(b2bEmail)}`,
      `<strong>Hotline:</strong> ${escapeHtml(hotline)}`,
      `<strong>${isVi ? 'Số dòng:' : 'SKUs:'}</strong> ${products.length}`,
    ],
    isVi,
  });

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(isVi ? opts.titleVi : opts.titleEn)} — ${today}</title>
  ${PRINT_FONT_LINK}
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body { font-family: 'Be Vietnam Pro', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #1b1b1b; background: #ffffff; font-size: 12px; line-height: 1.45; margin: 0; padding: 16px 20px; }
    @media screen { body { min-width: 720px; } }
    @media print { html, body { min-width: 0 !important; width: auto !important; padding: 0 !important; } }
    ${SHARED_LETTERHEAD_CSS}
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11.5px; }
    th { background: #003D25; color: #F8F5EF; text-align: left; padding: 8px; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    .note { margin-top: 16px; background: #F8F5EF; border: 1px solid #C6A667; border-left: 4px solid #00552B; border-radius: 6px; padding: 10px 12px; font-size: 11px; color: #333; break-inside: avoid; }
  </style>
</head>
<body>
  ${letterheadHtml}

  <table>
    <thead>${tableHeader}</thead>
    <tbody>${bodyRows}</tbody>
  </table>

  <div class="note">
    <strong>${isVi ? 'Ghi chú Thương mại & COA:' : 'Commercial & COA Terms:'}</strong>
    ${
      isVi
        ? 'Giá trên là giá tham chiếu tại thời điểm xuất bảng báo giá. Bao bì tiêu chuẩn 30kg / 60kg / 69kg / 1,000kg hoặc đóng gói theo hợp đồng OEM. Vui lòng liên hệ ' +
          escapeHtml(b2bEmail) +
          ' để chốt sản lượng và COA lô hàng.'
        : 'Prices shown reflect current reference schedules. Standard commercial bags (30/60/69/1,000kg) or OEM private-label packing available. Contact ' +
          escapeHtml(b2bEmail) +
          ' to lock volume allocations and lot COA.'
    }
  </div>
</body>
</html>`;
}

export function buildB2BQuoteSheetSpec(opts: {
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  products: Product[];
  lang: Lang;
  mode: 'green_bean' | 'roasted_beans';
  formatPrice: (vnd: number, usd?: number) => string;
  companySettings?: Record<string, string>;
}): StructuredPdfSpec {
  const { lang, mode, products, formatPrice, companySettings } = opts;
  const isVi = lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const b2bEmail = companySettings?.b2b_email || 'b2b@roarcoffee.vn';
  const hotline = companySettings?.hotline || companySettings?.zalo_phone || '0904 313 192';

  const section: StructuredPdfSection =
    mode === 'green_bean'
      ? {
          columns: [
            { header: '#', widthMm: 8, align: 'center' },
            { header: 'SKU', widthMm: 29, bold: true, color: [0, 85, 43] },
            { header: isVi ? 'Tên lô & Vùng trồng' : 'Lot & Origin', widthMm: 47 },
            { header: isVi ? 'Sàng & Chế biến' : 'Screen / Proc', widthMm: 30 },
            { header: isVi ? 'Độ ẩm / Tỷ trọng' : 'Moisture', widthMm: 24 },
            { header: 'MOQ', widthMm: 16 },
            { header: isVi ? 'Giá tham chiếu' : 'Ref. Price', widthMm: 32, align: 'right', bold: true, color: [0, 61, 37] },
          ],
          rows: products.map((p, idx) => {
            const gs1Code = p.variants?.[0]?.barcode || p.barcode || '';
            const name = isVi ? p.name_vi : p.name_en;
            return [
              String(idx + 1),
              [p.sku || '—', gs1Code ? `GS1: ${gs1Code}` : ''].filter(Boolean).join('\n'),
              [name, p.origin_region || ''].filter(Boolean).join('\n'),
              [p.screen_size, p.processing_method].filter(Boolean).join(' · '),
              p.moisture_content || '—',
              p.moq || '30 kg',
              `${formatSafePrice(formatPrice, p.price_vnd, p.price_usd, isVi)}/kg`,
            ];
          }),
        }
      : {
          columns: [
            { header: '#', widthMm: 9, align: 'center' },
            { header: 'SKU', widthMm: 34, bold: true, color: [0, 85, 43] },
            { header: isVi ? 'Dòng Hạt Rang / Espresso' : 'Roasted Bean / Espresso Line', widthMm: 61 },
            { header: isVi ? 'Bảng giá theo sản lượng / quy cách' : 'Volume Tier / Pack Pricing', widthMm: 82 },
          ],
          rows: products.map((p, idx) => {
            const gs1Code = p.variants?.[0]?.barcode || p.barcode || '';
            const name = isVi ? p.name_vi : p.name_en;
            const tiers = Array.isArray(p.pricing_tiers) ? p.pricing_tiers : [];
            const variants = Array.isArray(p.variants) ? p.variants : [];
            const tierSummary =
              tiers.length > 0
                ? tiers
                    .map(
                      (tr) =>
                        `${isVi ? tr.labelVi : tr.labelEn}: ${formatSafePrice(formatPrice, tr.priceVnd, tr.priceUsd, isVi)}`
                    )
                    .join('  |  ')
                : variants.length > 0
                  ? variants
                      .map((v) => `${v.label}: ${formatSafePrice(formatPrice, v.priceVnd, v.priceUsd, isVi)}`)
                      .join('  |  ')
                  : formatSafePrice(formatPrice, p.price_vnd, p.price_usd, isVi);
            return [
              String(idx + 1),
              [p.sku || '—', gs1Code ? `GS1: ${gs1Code}` : ''].filter(Boolean).join('\n'),
              [name, [p.coffee_type, p.screen_size].filter(Boolean).join(' · ')].filter(Boolean).join('\n'),
              tierSummary,
            ];
          }),
        };

  return {
    docBadge: isVi ? 'BẢNG BÁO GIÁ THƯƠNG MẠI B2B' : 'B2B COMMERCIAL QUOTATION',
    subtitle: isVi ? opts.titleVi : opts.titleEn,
    contactLine: isVi ? opts.subtitleVi : opts.subtitleEn,
    rightMetaLines: [
      `${isVi ? 'Ngày xuất:' : 'Issued:'} ${today}`,
      `B2B Desk: ${b2bEmail}`,
      `Hotline: ${hotline}`,
      `${isVi ? 'Số dòng:' : 'SKUs:'} ${products.length}`,
    ],
    sections: section.rows.length > 0 ? [section] : [],
    noteBox: {
      title: isVi ? 'Ghi chú Thương mại & COA:' : 'Commercial & COA Terms:',
      body: isVi
        ? `Giá trên là giá tham chiếu tại thời điểm xuất bảng báo giá. Bao bì tiêu chuẩn 30kg / 60kg / 69kg / 1.000kg hoặc đóng gói theo hợp đồng OEM. Vui lòng liên hệ ${b2bEmail} để chốt sản lượng và COA lô hàng.`
        : `Prices shown reflect current reference schedules. Standard commercial bags (30/60/69/1,000kg) or OEM private-label packing available. Contact ${b2bEmail} to lock volume allocations and lot COA.`,
      variant: 'cream',
    },
    isVi,
  };
}

export function printB2BQuoteSheet(opts: {
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  products: Product[];
  lang: Lang;
  mode: 'green_bean' | 'roasted_beans';
  formatPrice: (vnd: number, usd?: number) => string;
  companySettings?: Record<string, string>;
}): boolean {
  const isVi = opts.lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const html = buildB2BQuoteSheetHtml(opts);
  const spec = buildB2BQuoteSheetSpec(opts);
  return triggerHiddenIframePrint(html, isVi, `ROAR-B2B-Quote-${opts.mode}-${today}`, spec);
}

export interface CafeProfitPlanInput {
  cafeName: string;
  productName: string;
  sku: string;
  tierLabel: string;
  pricePerKgVnd: number;
  cupsPerDay: number;
  doseG: number;
  menuPriceVnd: number;
  extraCostPerCupVnd: number;
  monthlyFixedCostVnd: number;
  monthlyKg: number;
  beanCostPerCupVnd: number;
  monthlyRevenueVnd: number;
  monthlyBeanSpendVnd: number;
  monthlyExtraSpendVnd: number;
  monthlyNetProfitVnd: number;
  breakEvenCupsPerDay: number;
  settings?: Record<string, string>;
}

export function printCafeProfitPlan(input: CafeProfitPlanInput, lang: Lang): boolean {
  const isVi = lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const b2bEmail = input.settings?.b2b_email || 'b2b@roarcoffee.vn';
  const hotline = input.settings?.hotline || input.settings?.contact_hotline || input.settings?.zalo_phone || '0904 313 192';
  const cafeTitle = input.cafeName.trim() || (isVi ? 'Mô Hình Quán Cà Phê Đối Tác' : 'Partner Café Financial Model');

  const totalCogsPerCup = input.beanCostPerCupVnd + input.extraCostPerCupVnd;
  const grossMarginPerCup = Math.max(0, input.menuPriceVnd - totalCogsPerCup);
  const beanPct = input.menuPriceVnd > 0 ? ((input.beanCostPerCupVnd / input.menuPriceVnd) * 100).toFixed(1) : '0';
  const totalCogsPct = input.menuPriceVnd > 0 ? ((totalCogsPerCup / input.menuPriceVnd) * 100).toFixed(1) : '0';
  const netMarginPct = input.monthlyRevenueVnd > 0 ? ((input.monthlyNetProfitVnd / input.monthlyRevenueVnd) * 100).toFixed(1) : '0';
  const annualRevenue = input.monthlyRevenueVnd * 12;
  const annualBeanKg = input.monthlyKg * 12;
  const annualNetProfit = input.monthlyNetProfitVnd * 12;
  const fmt = (n: number) => `${formatVndNumber(Math.round(n))} ₫`;

  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi ? 'DỰ TOÁN LỢI NHUẬN HORECA' : 'HORECA PROFITABILITY PLAN',
    subtitle: isVi ? `Bản Dự Toán Chi Phí Ly & Lợi Nhuận: ${cafeTitle}` : `Cup COGS & Monthly Profit Projection: ${cafeTitle}`,
    contactLine: `${input.productName} (${input.sku}) · ${input.tierLabel}`,
    rightMetaLines: [
      `<strong>${isVi ? 'Ngày lập:' : 'Date:'}</strong> ${today}`,
      `<strong>B2B Desk:</strong> ${escapeHtml(b2bEmail)}`,
      `<strong>Hotline:</strong> ${escapeHtml(hotline)}`,
    ],
    isVi,
  });

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(isVi ? `Dự Toán Lợi Nhuận Quán — ${cafeTitle}` : `Café Profit Plan — ${cafeTitle}`)} (${today})</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Plus Jakarta Sans', 'Be Vietnam Pro', Arial, sans-serif; color: #1b1b1b; font-size: 12px; line-height: 1.5; margin: 0; padding: 16px 20px; min-width: 720px; }
    @media print { body { min-width: 0 !important; width: auto !important; padding: 0 !important; } }
    ${SHARED_LETTERHEAD_CSS}
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi { background: #F8F5EF; border: 1px solid #e2ddd2; border-radius: 8px; padding: 10px 12px; }
    .kpi-dark { background: #003D25; color: #F8F5EF; border-color: #003D25; }
    .kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.72; }
    .kpi-val { font-size: 15px; font-weight: 800; font-family: 'JetBrains Mono', monospace; margin-top: 4px; }
    .kpi-sub { font-size: 10px; opacity: 0.75; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 14px; font-size: 11.5px; }
    th { background: #003D25; color: #F8F5EF; text-align: left; padding: 8px 10px; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 8px 10px; border-bottom: 1px solid #e7e3da; }
    .num { text-align: right; font-family: 'JetBrains Mono', monospace; font-weight: 600; }
    .total-row td { background: #F8F5EF; font-weight: 800; border-top: 2px solid #00552B; }
    .cta-box { margin-top: 16px; background: #F8F5EF; border: 1px solid #C6A667; border-left: 4px solid #00552B; border-radius: 6px; padding: 12px 14px; font-size: 11px; color: #2d2d2d; }
    .section-title { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #00552B; margin: 14px 0 6px; }
  </style>
</head>
<body>
  ${letterheadHtml}

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-label">${isVi ? 'Cost hạt / 1 ly' : 'Bean COGS / Cup'}</div>
      <div class="kpi-val">${fmt(input.beanCostPerCupVnd)}</div>
      <div class="kpi-sub">${beanPct}% ${isVi ? 'giá bán menu' : 'of menu price'} (${input.doseG}g)</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${isVi ? 'Tổng Cost / 1 ly' : 'Total COGS / Cup'}</div>
      <div class="kpi-val">${fmt(totalCogsPerCup)}</div>
      <div class="kpi-sub">${totalCogsPct}% ${isVi ? 'gồm ly/đá/sữa' : 'incl. cup/ice/milk'}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${isVi ? 'Điểm hòa vốn' : 'Break-even Point'}</div>
      <div class="kpi-val">${input.breakEvenCupsPerDay} ${isVi ? 'ly/ngày' : 'cups/d'}</div>
      <div class="kpi-sub">${isVi ? 'Mục tiêu hiện tại:' : 'Current volume:'} ${input.cupsPerDay}</div>
    </div>
    <div class="kpi kpi-dark">
      <div class="kpi-label" style="color:#C6A667;opacity:1;">${isVi ? 'Lợi nhuận ròng / tháng' : 'Est. Net Profit / Mo'}</div>
      <div class="kpi-val" style="color:#fff;">${fmt(input.monthlyNetProfitVnd)}</div>
      <div class="kpi-sub" style="color:#C6A667;opacity:1;">${isVi ? 'Biên ròng:' : 'Net margin:'} ${netMarginPct}%</div>
    </div>
  </div>

  <div class="section-title">${isVi ? '1. Cấu Trúc Giá Vốn Trên 1 Ly Cà Phê' : '1. Unit Economics Per Cup'}</div>
  <table>
    <thead>
      <tr>
        <th>${isVi ? 'Hạng mục cấu thành' : 'Line Item'}</th>
        <th>${isVi ? 'Định mức / Ghi chú' : 'Specification'}</th>
        <th class="num">${isVi ? 'Giá trị (VNĐ)' : 'Amount (VND)'}</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${isVi ? 'Giá bán trung bình menu' : 'Average Menu Selling Price'}</td>
        <td>${isVi ? 'Áp dụng bình quân các món cà phê' : 'Blended espresso / phin / milk coffee price'}</td>
        <td class="num">${fmt(input.menuPriceVnd)}</td>
      </tr>
      <tr>
        <td>${isVi ? 'Giá vốn hạt cà phê ROAR' : 'ROAR Roasted Bean Cost'}</td>
        <td>${input.doseG}g / ${isVi ? 'ly' : 'cup'} · ${fmt(input.pricePerKgVnd)}/kg (${escapeHtml(input.tierLabel)})</td>
        <td class="num">-${fmt(input.beanCostPerCupVnd)}</td>
      </tr>
      <tr>
        <td>${isVi ? 'Vật tư phụ (ly, nắp, đá, sữa, đường)' : 'Consumables (cup, lid, ice, milk, syrup)'}</td>
        <td>${isVi ? 'Chi phí biến đổi bình quân / ly' : 'Variable non-bean cost per cup'}</td>
        <td class="num">-${fmt(input.extraCostPerCupVnd)}</td>
      </tr>
      <tr class="total-row">
        <td>${isVi ? 'Lợi nhuận gộp / 1 ly' : 'Contribution Margin / Cup'}</td>
        <td>${isVi ? 'Sẵn sàng bù chi phí cố định & sinh lời' : 'Available to cover fixed costs & profit'}</td>
        <td class="num" style="color:#00552B;">${fmt(grossMarginPerCup)}</td>
      </tr>
    </tbody>
  </table>

  <div class="section-title">${isVi ? '2. Dự Phóng Doanh Thu & Lợi Nhuận (Tháng & 12 Tháng)' : '2. Monthly & 12-Month P&L Projection'}</div>
  <table>
    <thead>
      <tr>
        <th>${isVi ? 'Chỉ tiêu tài chính' : 'Financial Metric'}</th>
        <th class="num">${isVi ? 'Ước tính 1 Tháng (30 ngày)' : '1 Month (30 days)'}</th>
        <th class="num">${isVi ? 'Ước tính 12 Tháng' : '12 Months'}</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${isVi ? 'Tổng sản lượng bán ra' : 'Total Cups Served'}</td>
        <td class="num">${formatVndNumber(input.cupsPerDay * 30)} ${isVi ? 'ly' : 'cups'}</td>
        <td class="num">${formatVndNumber(input.cupsPerDay * 360)} ${isVi ? 'ly' : 'cups'}</td>
      </tr>
      <tr>
        <td>${isVi ? 'Sản lượng hạt rang cần nhập' : 'Roasted Coffee Requirement'}</td>
        <td class="num">${formatVndNumber(input.monthlyKg)} kg</td>
        <td class="num">${formatVndNumber(annualBeanKg)} kg</td>
      </tr>
      <tr>
        <td>${isVi ? 'Doanh thu ước tính' : 'Projected Revenue'}</td>
        <td class="num">${fmt(input.monthlyRevenueVnd)}</td>
        <td class="num">${fmt(annualRevenue)}</td>
      </tr>
      <tr>
        <td>${isVi ? 'Chi phí hạt cà phê ROAR' : 'ROAR Coffee Bean Spend'}</td>
        <td class="num">-${fmt(input.monthlyBeanSpendVnd)}</td>
        <td class="num">-${fmt(input.monthlyBeanSpendVnd * 12)}</td>
      </tr>
      <tr>
        <td>${isVi ? 'Chi phí vật tư phụ (ly/sữa/đá)' : 'Consumables Spend'}</td>
        <td class="num">-${fmt(input.monthlyExtraSpendVnd)}</td>
        <td class="num">-${fmt(input.monthlyExtraSpendVnd * 12)}</td>
      </tr>
      <tr>
        <td>${isVi ? 'Chi phí cố định (mặt bằng, nhân sự, điện nước)' : 'Fixed Operating Costs (rent, staff, utilities)'}</td>
        <td class="num">-${fmt(input.monthlyFixedCostVnd)}</td>
        <td class="num">-${fmt(input.monthlyFixedCostVnd * 12)}</td>
      </tr>
      <tr class="total-row">
        <td>${isVi ? 'Lợi nhuận ròng dự kiến (EBITDA)' : 'Estimated Net Profit (EBITDA)'}</td>
        <td class="num" style="color:${input.monthlyNetProfitVnd >= 0 ? '#00552B' : '#B91C1C'};">${fmt(input.monthlyNetProfitVnd)}</td>
        <td class="num" style="color:${annualNetProfit >= 0 ? '#00552B' : '#B91C1C'};">${fmt(annualNetProfit)}</td>
      </tr>
    </tbody>
  </table>

  <div class="cta-box">
    <strong>${isVi ? 'Ưu đãi dành riêng cho Chủ Quán nhận bản dự toán này:' : 'Exclusive HORECA Tasting Offer:'}</strong><br />
    ${
      isVi
        ? `Liên hệ B2B Desk (${escapeHtml(b2bEmail)} · ${escapeHtml(hotline)}) để nhận <strong>Bộ Sample Test 3 gu rang mẫu miễn phí</strong>, hỗ trợ setup máy pha và khóa bảng giá sỉ ổn định theo hợp đồng quý.`
        : `Contact our B2B Desk (${escapeHtml(b2bEmail)} · ${escapeHtml(hotline)}) to claim a <strong>Complimentary 3-Profile Sample Tasting Kit</strong>, espresso calibration support, and quarterly wholesale price locking.`
    }
  </div>
</body>
</html>`;

  return triggerHiddenIframePrint(html, isVi, `ROAR-Cafe-Profit-Plan-${today}`);
}

export function buildBrandCatalogueHtml(opts: {
  products: Product[];
  lang: Lang;
  formatPrice: (vnd: number, usd?: number) => string;
  companySettings?: Record<string, string>;
  editionLabelVi?: string;
  editionLabelEn?: string;
}): string {
  const { products, lang, formatPrice, companySettings } = opts;
  const isVi = lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const contactEmail = companySettings?.contact_email || 'hello@roarcoffee.vn';
  const b2bEmail = companySettings?.b2b_email || 'b2b@roarcoffee.vn';
  const hotline = companySettings?.hotline || companySettings?.zalo_phone || '0904 313 192';
  const office = isVi
    ? companySettings?.office_address_vi || 'TP. Hồ Chí Minh, Việt Nam'
    : companySettings?.office_address_en || 'Ho Chi Minh City, Vietnam';

  const groups: Array<{
    key: string;
    titleVi: string;
    titleEn: string;
    descVi: string;
    descEn: string;
    filter: (p: Product) => boolean;
  }> = [
    {
      key: 'roasted',
      titleVi: '1. Cà Phê Rang Xay · Bộ Sưu Tập 8 Linh Vật ROAR',
      titleEn: '1. Roasted Coffee · 8 ROAR Mascot Collections',
      descVi: '100% rang mộc thuần khiết, đóng gói túi van 1 chiều bảo toàn hương vị nguyên bản.',
      descEn: '100% pure roast, packed in one-way aroma valve bags for peak freshness.',
      filter: (p) => p.category === 'roasted' || String(p.category) === 'signature_reserve',
    },
    {
      key: 'roasted_beans',
      titleVi: '2. Cà Phê Hạt Rang Chuẩn Sàng S18 & HORECA',
      titleEn: '2. Grade S18 Whole Roasted Beans & HORECA',
      descVi: 'Tối ưu cho quán Espresso, cà phê Phin chuyên nghiệp, văn phòng và đối tác phân phối.',
      descEn: 'Tailored for Espresso bars, specialty Phin cafes, offices, and regional distributors.',
      filter: (p) => p.category === 'roasted_beans',
    },
    {
      key: 'drip_instant',
      titleVi: '3. Phin Giấy Đặc Sản & Cà Phê Hòa Tan Silver / Gold',
      titleEn: '3. Specialty Drip Bags & Instant Silver / Gold',
      descVi: 'Pha nhanh 60 giây chuẩn vị cao nguyên cho văn phòng, du lịch và quà tặng.',
      descEn: '60-second convenience crafted for modern workspaces, travel, and gifting.',
      filter: (p) => p.category === 'drip_bag' || p.category === 'instant',
    },
    {
      key: 'nuts_snacks_cacao',
      titleVi: '4. Hạt, Đồ Ăn Nhẹ & Cacao Pha Chế',
      titleEn: '4. Nuts, Snacks & Cacao Powder',
      descVi: 'Hạt điều, mắc ca, hạnh nhân, óc chó, trái cây sấy, granola và bột cacao nguyên chất ăn kèm cà phê.',
      descEn: 'Dry-roasted cashews, macadamias, almonds, walnuts, dried fruit, granola, and pure barista cacao.',
      filter: (p) => p.category === 'nuts_snacks_cacao',
    },
    {
      key: 'pepper_gifts',
      titleVi: '5. Hồ Tiêu Tây Nguyên & Thẻ Quà Tặng ROAR Gift Voucher',
      titleEn: '5. Highland Pepper & ROAR Gift Vouchers',
      descVi: 'Đặc sản nông sản vùng bazan và bộ E-Voucher / Thẻ cứng ép kim doanh nghiệp.',
      descEn: 'Basalt highland spices and corporate foil-stamped / instant E-Voucher gifting.',
      filter: (p) => p.category === 'pepper' || p.sub_category === 'Gift Voucher' || String(p.category) === 'gift_voucher',
    },
    {
      key: 'green_bean',
      titleVi: '6. Ma Trận Cà Phê Nhân Xanh B2B & Xuất Khẩu (S14 · S16 · S18)',
      titleEn: '6. B2B & Export Green Coffee Matrix (S14 · S16 · S18)',
      descVi: 'Chuẩn Natural, Honey và CBU Washed — cung ứng bao 30kg / 60kg / 69kg / Big Bag 1.000kg kèm COA.',
      descEn: 'Standardized Natural, Honey, and CBU Washed lots — 30/60/69kg & 1,000kg Big Bags with COA.',
      filter: (p) => p.category === 'green_bean',
    },
  ];

  const assignedSkus = new Set<Product>();
  const matchedGroups = groups.map((group) => {
    const items = products.filter((p) => {
      if (assignedSkus.has(p)) return false;
      if (group.filter(p)) {
        assignedSkus.add(p);
        return true;
      }
      return false;
    });
    return { group, items };
  });

  const unmatchedItems = products.filter((p) => !assignedSkus.has(p));
  if (unmatchedItems.length > 0) {
    matchedGroups.push({
      group: {
        key: 'other',
        titleVi: '7. Sản Phẩm Khác',
        titleEn: '7. Additional Products',
        descVi: 'Các dòng sản phẩm và quy cách bổ sung thuộc danh mục hiện tại.',
        descEn: 'Additional SKUs and pack formats in the active catalogue.',
        filter: () => true,
      },
      items: unmatchedItems,
    });
  }

  let sectionOrder = 0;
  const sectionsHtml = matchedGroups
    .filter(({ items }) => items.length > 0)
    .map(({ group, items }) => {
      sectionOrder += 1;
      const baseTitle = isVi ? group.titleVi : group.titleEn;
      const cleanHeading = `${sectionOrder}. ${baseTitle.replace(/^\d+\.\s*/, '')} (${items.length} SKU)`;

      const rows = items
        .map((p, idx) => {
          const name = isVi ? p.name_vi : p.name_en;
          const originOrType = [p.coffee_type, p.screen_size, p.processing_method || p.origin_region]
            .filter(Boolean)
            .slice(0, 3)
            .join(' · ');
          const priceStr =
            p.category === 'roasted_beans' && Array.isArray(p.pricing_tiers) && p.pricing_tiers.length > 0
              ? `${formatSafePrice(formatPrice, p.pricing_tiers[p.pricing_tiers.length - 1].priceVnd, p.pricing_tiers[p.pricing_tiers.length - 1].priceUsd, isVi)} – ${formatSafePrice(formatPrice, p.pricing_tiers[0].priceVnd, p.pricing_tiers[0].priceUsd, isVi)}/kg`
              : p.category === 'green_bean'
                ? `${formatSafePrice(formatPrice, p.price_vnd, p.price_usd, isVi)}/kg`
                : formatSafePrice(
                    formatPrice,
                    p.variants?.[0]?.priceVnd || p.price_vnd,
                    p.variants?.[0]?.priceUsd || p.price_usd,
                    isVi
                  );

          const packInfo =
            p.variants && p.variants.length > 0
              ? p.variants
                  .map((v) => v.label)
                  .filter(Boolean)
                  .slice(0, 3)
                  .join(' / ')
              : p.moq || (p.packaging_options || []).filter(Boolean).slice(0, 2).join(' / ') || 'Standard';

          const gs1Code = p.variants?.[0]?.barcode || p.barcode || '';
          return `
            <tr>
              <td class="col-num">${idx + 1}</td>
              <td class="col-sku">
                ${escapeHtml(p.sku || '—')}
                ${gs1Code ? `<div style="font-size:9px;color:#555;font-weight:500;margin-top:2px;">GS1: ${escapeHtml(gs1Code)}</div>` : ''}
              </td>
              <td class="col-name">
                <strong>${escapeHtml(name)}</strong>
                ${originOrType ? `<div class="prod-meta">${escapeHtml(originOrType)}</div>` : ''}
              </td>
              <td class="col-pack">${escapeHtml(packInfo)}</td>
              <td class="col-price">${escapeHtml(priceStr)}</td>
            </tr>
          `;
        })
        .join('');

      return `
        <section class="cat-section">
          <div class="cat-head">
            <h2>${escapeHtml(cleanHeading)}</h2>
            <p>${escapeHtml(isVi ? group.descVi : group.descEn)}</p>
          </div>
          <table class="cat-table">
            <colgroup>
              <col style="width:4%;" />
              <col style="width:16%;" />
              <col style="width:39%;" />
              <col style="width:23%;" />
              <col style="width:18%;" />
            </colgroup>
            <thead>
              <tr>
                <th>#</th>
                <th>SKU</th>
                <th>${isVi ? 'Sản phẩm & Hồ sơ hạt' : 'Product & Specification'}</th>
                <th>${isVi ? 'Quy cách / MOQ' : 'Pack / MOQ'}</th>
                <th style="text-align:right;white-space:nowrap;">${isVi ? 'Giá tham chiếu' : 'Ref. Price'}</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </section>
      `;
    })
    .join('');

  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi
      ? opts.editionLabelVi || 'OFFICIAL PRODUCT CATALOGUE'
      : opts.editionLabelEn || 'OFFICIAL PRODUCT CATALOGUE',
    subtitle: isVi
      ? 'Hồ Sơ Năng Lực & Danh Mục Sản Phẩm Chính Thức ROAR COFFEE®'
      : 'ROAR COFFEE® Official Brand & Commercial Product Catalogue',
    contactLine: `${office} · Retail: ${contactEmail} · B2B: ${b2bEmail} · Hotline: ${hotline}`,
    rightMetaLines: [
      `<strong>${isVi ? 'Phiên bản:' : 'Edition:'}</strong> ${today}`,
      `<strong>${isVi ? 'Tổng danh mục:' : 'Catalog SKUs:'}</strong> ${products.length} SKUs`,
      `<strong>Website:</strong> roarcoffee.vn`,
    ],
    isVi,
  });

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>ROAR COFFEE® Official Catalogue — ${today}</title>
  ${PRINT_FONT_LINK}
  <style>
    @page { size: A4 portrait; margin: 11mm 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body {
      font-family: 'Be Vietnam Pro', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      color: #1b1b1b;
      font-size: 11px;
      line-height: 1.42;
      margin: 0;
      padding: 14px 18px;
      background: #ffffff;
    }
    @media screen {
      body {
        min-width: 740px;
      }
    }
    @media print {
      html, body {
        min-width: 0 !important;
        width: auto !important;
        padding: 0 !important;
      }
    }
    ${SHARED_LETTERHEAD_CSS}
    .roar-letterhead {
      padding-bottom: 11px;
      margin-bottom: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .cover-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .pillar {
      background: #F8F5EF;
      border: 1px solid #e2ddd2;
      border-top: 3px solid #00552B;
      border-radius: 6px;
      padding: 7px 9px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .pillar-code { font-size: 11px; font-weight: 800; color: #00552B; letter-spacing: 0.05em; }
    .pillar-sub { font-size: 9.5px; color: #555; margin-top: 2px; line-height: 1.35; }
    .cat-section {
      margin-bottom: 16px;
      break-inside: auto;
      page-break-inside: auto;
    }
    .cat-head {
      margin-bottom: 6px;
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: avoid;
      page-break-after: avoid;
    }
    .cat-head h2 { font-size: 12px; font-weight: 800; color: #003D25; margin: 0; text-transform: uppercase; letter-spacing: 0.04em; }
    .cat-head p { font-size: 10px; color: #57534e; margin: 2px 0 0; }
    table.cat-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 10.5px;
      break-inside: auto;
      page-break-inside: auto;
    }
    table.cat-table thead {
      display: table-header-group;
    }
    table.cat-table tfoot {
      display: table-footer-group;
    }
    table.cat-table tbody tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table.cat-table th {
      background: #003D25;
      color: #F8F5EF;
      text-align: left;
      padding: 6px 7px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    table.cat-table td {
      padding: 5.5px 7px;
      border-bottom: 1px solid #ece8df;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    table.cat-table tbody tr:nth-child(even) td {
      background: #fcfbf8;
    }
    .col-num { color: #666; font-variant-numeric: tabular-nums; text-align: center; }
    .col-sku { font-family: monospace; font-size: 9.8px; font-weight: 700; color: #00552B; word-break: break-word; }
    .col-name { min-width: 0; }
    .col-name strong { color: #141414; font-weight: 700; display: block; line-height: 1.35; }
    .prod-meta { font-size: 9.5px; color: #57534e; margin-top: 2px; line-height: 1.35; }
    .col-pack { font-size: 9.8px; color: #444; line-height: 1.35; }
    .col-price { text-align: right; font-weight: 700; color: #003D25; font-size: 10px; font-variant-numeric: tabular-nums; line-height: 1.35; }
    .oem-box {
      margin-top: 14px;
      background: #003D25;
      color: #F8F5EF;
      border-radius: 8px;
      padding: 11px 14px;
      border: 1px solid #C6A667;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .oem-box strong { color: #F3D99B; }
  </style>
</head>
<body>
  ${letterheadHtml}

  <div class="cover-strip">
    <div class="pillar">
      <div class="pillar-code">R · ROOTS</div>
      <div class="pillar-sub">${isVi ? 'Rễ từ đất đỏ bazan Tây Nguyên & Cầu Đất' : 'Rooted in Central Highlands basalt & Cau Dat'}</div>
    </div>
    <div class="pillar">
      <div class="pillar-code">O · ORIGINALITY</div>
      <div class="pillar-sub">${isVi ? '8 Linh Vật cá tính · 100% rang mộc nguyên bản' : '8 Mascot archetypes · 100% pure roasting'}</div>
    </div>
    <div class="pillar">
      <div class="pillar-code">A · ARTISTRY</div>
      <div class="pillar-sub">${isVi ? 'Hồ sơ rang chuẩn hóa · Sàng S14/S16/S18' : 'Calibrated roast curves · Grade S14/S16/S18'}</div>
    </div>
    <div class="pillar">
      <div class="pillar-code">R · REFINEMENT</div>
      <div class="pillar-sub">${isVi ? 'Kiểm soát Aw < 0.60 · COA & truy xuất lô' : 'Controlled Aw < 0.60 · Lot COA traceability'}</div>
    </div>
  </div>

  ${sectionsHtml}

  <div class="oem-box">
    <div style="font-size:11px;line-height:1.5;">
      <strong>${isVi ? 'HỢP TÁC BÁN SỈ HORECA · GIA CÔNG OEM / PRIVATE LABEL · XUẤT KHẨU' : 'HORECA WHOLESALE · OEM / PRIVATE LABEL · EXPORT DESK'}</strong><br />
      ${
        isVi
          ? `Gửi yêu cầu mẫu thử rang xay, báo giá container nhân xanh hoặc tư vấn mở quán tại <strong>${escapeHtml(b2bEmail)}</strong> · Hotline/Zalo: <strong>${escapeHtml(hotline)}</strong>.`
          : `Request roasted sample kits, green container quotations, or private-label MOQ schedules at <strong>${escapeHtml(b2bEmail)}</strong> · Hotline: <strong>${escapeHtml(hotline)}</strong>.`
      }
    </div>
    <div style="text-align:right;font-family:monospace;font-size:11px;white-space:nowrap;">
      <div style="color:#F3D99B;font-weight:800;">roarcoffee.vn</div>
      <div style="opacity:0.8;">${today}</div>
    </div>
  </div>
</body>
</html>`;
}

export function buildBrandCatalogueSpec(opts: {
  products: Product[];
  lang: Lang;
  formatPrice: (vnd: number, usd?: number) => string;
  companySettings?: Record<string, string>;
  editionLabelVi?: string;
  editionLabelEn?: string;
}): StructuredPdfSpec {
  const { products, lang, formatPrice, companySettings } = opts;
  const isVi = lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const contactEmail = companySettings?.contact_email || 'hello@roarcoffee.vn';
  const b2bEmail = companySettings?.b2b_email || 'b2b@roarcoffee.vn';
  const hotline = companySettings?.hotline || companySettings?.zalo_phone || '0904 313 192';
  const office = isVi
    ? companySettings?.office_address_vi || 'TP. Hồ Chí Minh, Việt Nam'
    : companySettings?.office_address_en || 'Ho Chi Minh City, Vietnam';

  const groups: Array<{
    key: string;
    titleVi: string;
    titleEn: string;
    descVi: string;
    descEn: string;
    filter: (p: Product) => boolean;
  }> = [
    {
      key: 'roasted',
      titleVi: '1. Cà Phê Rang Xay · Bộ Sưu Tập 8 Linh Vật ROAR',
      titleEn: '1. Roasted Coffee · 8 ROAR Mascot Collections',
      descVi: '100% rang mộc thuần khiết, đóng gói túi van 1 chiều bảo toàn hương vị nguyên bản.',
      descEn: '100% pure roast, packed in one-way aroma valve bags for peak freshness.',
      filter: (p) => p.category === 'roasted' || String(p.category) === 'signature_reserve',
    },
    {
      key: 'roasted_beans',
      titleVi: '2. Cà Phê Hạt Rang Chuẩn Sàng S18 & HORECA',
      titleEn: '2. Grade S18 Whole Roasted Beans & HORECA',
      descVi: 'Tối ưu cho quán Espresso, cà phê Phin chuyên nghiệp, văn phòng và đối tác phân phối.',
      descEn: 'Tailored for Espresso bars, specialty Phin cafes, offices, and regional distributors.',
      filter: (p) => p.category === 'roasted_beans',
    },
    {
      key: 'drip_instant',
      titleVi: '3. Phin Giấy Đặc Sản & Cà Phê Hòa Tan Silver / Gold',
      titleEn: '3. Specialty Drip Bags & Instant Silver / Gold',
      descVi: 'Pha nhanh 60 giây chuẩn vị cao nguyên cho văn phòng, du lịch và quà tặng.',
      descEn: '60-second convenience crafted for modern workspaces, travel, and gifting.',
      filter: (p) => p.category === 'drip_bag' || p.category === 'instant',
    },
    {
      key: 'nuts_snacks_cacao',
      titleVi: '4. Hạt, Đồ Ăn Nhẹ & Cacao Pha Chế',
      titleEn: '4. Nuts, Snacks & Cacao Powder',
      descVi: 'Hạt điều, mắc ca, hạnh nhân, óc chó, trái cây sấy, granola và bột cacao nguyên chất ăn kèm cà phê.',
      descEn: 'Dry-roasted cashews, macadamias, almonds, walnuts, dried fruit, granola, and pure barista cacao.',
      filter: (p) => p.category === 'nuts_snacks_cacao',
    },
    {
      key: 'pepper_gifts',
      titleVi: '5. Hồ Tiêu Tây Nguyên & Thẻ Quà Tặng ROAR Gift Voucher',
      titleEn: '5. Highland Pepper & ROAR Gift Vouchers',
      descVi: 'Đặc sản nông sản vùng bazan và bộ E-Voucher / Thẻ cứng ép kim doanh nghiệp.',
      descEn: 'Basalt highland spices and corporate foil-stamped / instant E-Voucher gifting.',
      filter: (p) => p.category === 'pepper' || p.sub_category === 'Gift Voucher' || String(p.category) === 'gift_voucher',
    },
    {
      key: 'green_bean',
      titleVi: '6. Ma Trận Cà Phê Nhân Xanh B2B & Xuất Khẩu (S14 · S16 · S18)',
      titleEn: '6. B2B & Export Green Coffee Matrix (S14 · S16 · S18)',
      descVi: 'Chuẩn Natural, Honey và CBU Washed — cung ứng bao 30kg / 60kg / 69kg / Big Bag 1.000kg kèm COA.',
      descEn: 'Standardized Natural, Honey, and CBU Washed lots — 30/60/69kg & 1,000kg Big Bags with COA.',
      filter: (p) => p.category === 'green_bean',
    },
  ];

  const assignedSkus = new Set<Product>();
  const matchedGroups = groups.map((group) => {
    const items = products.filter((p) => {
      if (assignedSkus.has(p)) return false;
      if (group.filter(p)) {
        assignedSkus.add(p);
        return true;
      }
      return false;
    });
    return { group, items };
  });

  const unmatchedItems = products.filter((p) => !assignedSkus.has(p));
  if (unmatchedItems.length > 0) {
    matchedGroups.push({
      group: {
        key: 'other',
        titleVi: '7. Sản Phẩm Khác',
        titleEn: '7. Additional Products',
        descVi: 'Các dòng sản phẩm và quy cách bổ sung thuộc danh mục hiện tại.',
        descEn: 'Additional SKUs and pack formats in the active catalogue.',
        filter: () => true,
      },
      items: unmatchedItems,
    });
  }

  let sectionOrder = 0;
  const sections: StructuredPdfSection[] = matchedGroups
    .filter(({ items }) => items.length > 0)
    .map(({ group, items }) => {
      sectionOrder += 1;
      const baseTitle = isVi ? group.titleVi : group.titleEn;
      return {
        title: `${sectionOrder}. ${baseTitle.replace(/^\d+\.\s*/, '')} (${items.length} SKU)`,
        description: isVi ? group.descVi : group.descEn,
        columns: [
          { header: '#', widthMm: 8, align: 'center' },
          { header: 'SKU', widthMm: 30, bold: true, color: [0, 85, 43] },
          { header: isVi ? 'Sản phẩm & Hồ sơ hạt' : 'Product & Specification', widthMm: 73 },
          { header: isVi ? 'Quy cách / MOQ' : 'Pack / MOQ', widthMm: 42 },
          { header: isVi ? 'Giá tham chiếu' : 'Ref. Price', widthMm: 33, align: 'right', bold: true, color: [0, 61, 37] },
        ],
        rows: items.map((p, idx) => {
          const name = isVi ? p.name_vi : p.name_en;
          const originOrType = [p.coffee_type, p.screen_size, p.processing_method || p.origin_region]
            .filter(Boolean)
            .slice(0, 3)
            .join(' · ');
          const priceStr =
            p.category === 'roasted_beans' && Array.isArray(p.pricing_tiers) && p.pricing_tiers.length > 0
              ? `${formatSafePrice(formatPrice, p.pricing_tiers[p.pricing_tiers.length - 1].priceVnd, p.pricing_tiers[p.pricing_tiers.length - 1].priceUsd, isVi)} – ${formatSafePrice(formatPrice, p.pricing_tiers[0].priceVnd, p.pricing_tiers[0].priceUsd, isVi)}/kg`
              : p.category === 'green_bean'
                ? `${formatSafePrice(formatPrice, p.price_vnd, p.price_usd, isVi)}/kg`
                : formatSafePrice(
                    formatPrice,
                    p.variants?.[0]?.priceVnd || p.price_vnd,
                    p.variants?.[0]?.priceUsd || p.price_usd,
                    isVi
                  );
          const packInfo =
            p.variants && p.variants.length > 0
              ? p.variants
                  .map((v) => v.label)
                  .filter(Boolean)
                  .slice(0, 3)
                  .join(' / ')
              : p.moq || (p.packaging_options || []).filter(Boolean).slice(0, 2).join(' / ') || 'Standard';
          const gs1Code = p.variants?.[0]?.barcode || p.barcode || '';
          return [
            String(idx + 1),
            [p.sku || '—', gs1Code ? `GS1: ${gs1Code}` : ''].filter(Boolean).join('\n'),
            [name, originOrType].filter(Boolean).join('\n'),
            packInfo,
            priceStr,
          ];
        }),
      };
    });

  return {
    docBadge: isVi
      ? opts.editionLabelVi || 'OFFICIAL PRODUCT CATALOGUE'
      : opts.editionLabelEn || 'OFFICIAL PRODUCT CATALOGUE',
    subtitle: isVi
      ? 'Hồ Sơ Năng Lực & Danh Mục Sản Phẩm Chính Thức ROAR COFFEE®'
      : 'ROAR COFFEE® Official Brand & Commercial Product Catalogue',
    contactLine: `${office} · Retail: ${contactEmail} · B2B: ${b2bEmail} · Hotline: ${hotline}`,
    rightMetaLines: [
      `${isVi ? 'Phiên bản:' : 'Edition:'} ${today}`,
      `${isVi ? 'Tổng danh mục:' : 'Catalog SKUs:'} ${products.length} SKUs`,
      `Website: roarcoffee.vn`,
    ],
    pillars: [
      { code: 'R · ROOTS', sub: isVi ? 'Rễ từ đất đỏ bazan Tây Nguyên & Cầu Đất' : 'Rooted in Central Highlands basalt & Cau Dat' },
      { code: 'O · ORIGINALITY', sub: isVi ? '8 Linh Vật cá tính · 100% rang mộc' : '8 Mascot archetypes · 100% pure roasting' },
      { code: 'A · ARTISTRY', sub: isVi ? 'Hồ sơ rang chuẩn hóa · Sàng S14/S16/S18' : 'Calibrated roast curves · Grade S14/S16/S18' },
      { code: 'R · REFINEMENT', sub: isVi ? 'Kiểm soát Aw < 0.60 · COA truy xuất lô' : 'Controlled Aw < 0.60 · Lot COA traceability' },
    ],
    sections,
    noteBox: {
      title: isVi
        ? 'HỢP TÁC BÁN SỈ HORECA · GIA CÔNG OEM / PRIVATE LABEL · XUẤT KHẨU'
        : 'HORECA WHOLESALE · OEM / PRIVATE LABEL · EXPORT DESK',
      body: isVi
        ? `Gửi yêu cầu mẫu thử rang xay, báo giá container nhân xanh hoặc tư vấn mở quán tại ${b2bEmail} · Hotline/Zalo: ${hotline}.`
        : `Request roasted sample kits, green container quotations, or private-label MOQ schedules at ${b2bEmail} · Hotline: ${hotline}.`,
      variant: 'dark',
      rightLine1: 'roarcoffee.vn',
      rightLine2: today,
    },
    isVi,
  };
}

export function printBrandCatalogue(opts: {
  products: Product[];
  lang: Lang;
  formatPrice: (vnd: number, usd?: number) => string;
  companySettings?: Record<string, string>;
  editionLabelVi?: string;
  editionLabelEn?: string;
}): boolean {
  const isVi = opts.lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const html = buildBrandCatalogueHtml(opts);
  const spec = buildBrandCatalogueSpec(opts);
  const safeSlug =
    (opts.editionLabelEn || opts.editionLabelVi || 'Catalogue')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'Catalogue';
  return triggerHiddenIframePrint(html, isVi, `ROAR-COFFEE-${safeSlug}-${today}`, spec);
}

export interface DistributorPriceSheetRow {
  sku: string;
  nameVi: string;
  nameEn: string;
  unit: string;
  retailVnd: number;
  wholesaleVnd: number;
}

export function printDistributorPriceSheet(opts: {
  lang: Lang;
  agencyBrand: string;
  agencyHotline: string;
  agencyArea: string;
  tierLabel: string;
  discountPct: number;
  monthlyKg: number;
  rows: DistributorPriceSheetRow[];
}): boolean {
  const isVi = opts.lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi ? 'BẢNG GIÁ PHÂN PHỐI ĐẠI LÝ' : 'WHOLESALE PRICE SHEET',
    subtitle: opts.agencyBrand || (isVi ? 'Đại Lý Ủy Quyền ROAR COFFEE®' : 'Authorized ROAR COFFEE® Distributor'),
    contactLine: `${isVi ? 'Hotline Đại Lý' : 'Agency Hotline'}: ${opts.agencyHotline || '0901 234 567'} · ${opts.agencyArea || (isVi ? 'Phân phối toàn quốc' : 'Nationwide')}`,
    rightMetaLines: [
      `${isVi ? 'Hạng chiết khấu' : 'Tier'}: <strong>${escapeHtml(opts.tierLabel)} (-${opts.discountPct}%)</strong>`,
      `${isVi ? 'Sản lượng áp dụng' : 'Monthly Volume'}: <strong>${opts.monthlyKg} kg/tháng</strong>`,
      `${isVi ? 'Ngày phát hành' : 'Issued'}: ${today}`,
    ],
    isVi,
  });

  const rowsHtml = opts.rows
    .map(
      (r) => `
      <tr>
        <td style="font-family:monospace;color:#52525b;">${escapeHtml(r.sku)}</td>
        <td style="font-weight:700;color:#111111;">${escapeHtml(isVi ? r.nameVi : r.nameEn)}</td>
        <td style="color:#3f3f46;">${escapeHtml(r.unit)}</td>
        <td style="text-align:right;font-family:monospace;color:#52525b;">${formatVndNumber(r.retailVnd)}₫</td>
        <td style="text-align:right;font-family:monospace;font-weight:800;color:#00552B;">${formatVndNumber(r.wholesaleVnd)}₫</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${isVi ? 'vi' : 'en'}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(opts.agencyBrand || 'ROAR COFFEE')} — ${isVi ? 'Bảng Giá Đại Lý' : 'Wholesale Price Sheet'}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 18px; font-family: "Be Vietnam Pro", "Plus Jakarta Sans", -apple-system, sans-serif; color: #111111; background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    ${SHARED_LETTERHEAD_CSS}
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
    th { text-align: left; padding: 9px 8px; background: #F8F5EF; border-bottom: 1.5px solid #00552B; color: #003D25; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 9px 8px; border-bottom: 1px solid #e5e7eb; }
    .note-box { margin-top: 18px; padding: 12px 14px; border-radius: 8px; background: #F8F5EF; border: 1px solid #C6A667; font-size: 11px; color: #27272a; line-height: 1.55; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 26px; text-align: center; font-size: 11px; }
    .sign-box { padding-top: 8px; }
    .sign-line { margin-top: 52px; border-top: 1px dashed #a1a1aa; padding-top: 6px; color: #52525b; }
  </style>
</head>
<body>
  ${letterheadHtml}
  <table>
    <thead>
      <tr>
        <th>SKU</th>
        <th>${isVi ? 'Sản phẩm ROAR COFFEE®' : 'ROAR COFFEE® Product'}</th>
        <th>${isVi ? 'Quy cách' : 'Unit'}</th>
        <th style="text-align:right;">${isVi ? 'Giá niêm yết' : 'Retail'}</th>
        <th style="text-align:right;">${isVi ? `Giá Đại Lý (-${opts.discountPct}%)` : `Wholesale (-${opts.discountPct}%)`}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="note-box">
    <strong>${isVi ? 'Chính sách áp dụng cho Đại Lý & Nhà Phân Phối:' : 'Distributor Terms & Conditions:'}</strong><br />
    ${
      isVi
        ? '• 100% cà phê rang mộc nguyên chất trong vòng 24 giờ tại xưởng rang ROAR Coffee · Hỗ trợ xuất hóa đơn VAT, chứng thư COA lô rang và hồ sơ công bố ATVSTP.<br />• Hỗ trợ thiết kế bao bì Private Label / OEM và mẫu thử miễn phí cho đối tác ký hợp đồng định kỳ.'
        : '• 100% pure roasted fresh within 24 hours at ROAR Coffee Roastery · Full VAT invoicing, Digital COA per roast lot, and food-safety certificates included.<br />• Private Label / OEM pouch customization and sample kits available for recurring partners.'
    }
  </div>

  <div class="sign-grid">
    <div class="sign-box">
      <strong>${isVi ? 'ĐẠI DIỆN ĐẠI LÝ / NHÀ PHÂN PHỐI' : 'DISTRIBUTOR REPRESENTATIVE'}</strong>
      <div class="sign-line">${escapeHtml(opts.agencyBrand || (isVi ? 'Ký & ghi rõ họ tên' : 'Signature & Full Name'))}</div>
    </div>
    <div class="sign-box">
      <strong>ROAR COFFEE® VIETNAM</strong>
      <div class="sign-line">${isVi ? 'Phòng Kinh Doanh B2B · roarcoffee.vn' : 'B2B Commercial Desk · roarcoffee.vn'}</div>
    </div>
  </div>
</body>
</html>`;

  return triggerHiddenIframePrint(html, isVi, `ROAR-Bang-Gia-Dai-Ly-${today}`);
}

export interface OpsReportPdfInput {
  lang: Lang;
  periodLabel: string;
  fromDate: string;
  toDate: string;
  kpis: {
    periodRevenue: number;
    periodOrders: number;
    periodAov: number;
    totalStockUnits: number;
    totalStockValueVnd: number;
    totalTrackedSkus: number;
    healthySkus: number;
    lowStockSkus: number;
    outOfStockSkus: number;
  };
  timeSeries: Array<{ label: string; revenue: number; orders: number }>;
  categoryBreakdown: Array<{ category: string; label: string; revenue: number; units: number; orders: number }>;
  topProducts: Array<{ sku: string; nameVi: string; nameEn: string; category: string; units: number; revenue: number }>;
  lowStockAlerts: Array<{
    sku: string;
    productNameVi: string;
    productNameEn: string;
    variantLabel?: string;
    category: string;
    stock: number;
    lowStockThreshold: number;
    unitPriceVnd: number;
    stockState: 'out' | 'low' | 'healthy';
  }>;
  companySettings?: Record<string, string>;
}

export function printOpsRevenueInventoryReport(input: OpsReportPdfInput): boolean {
  const isVi = input.lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const fmtVnd = (n: number) => `${formatVndNumber(Math.round(n || 0))} ₫`;
  const contactEmail = input.companySettings?.contact_email || 'hello@roarcoffee.vn';
  const hotline = input.companySettings?.hotline || input.companySettings?.zalo_phone || '0904 313 192';

  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi ? 'BÁO CÁO VẬN HÀNH KHO & DOANH THU' : 'INVENTORY & REVENUE OPS REPORT',
    subtitle: isVi
      ? `Kỳ báo cáo: ${input.periodLabel} (${input.fromDate} → ${input.toDate})`
      : `Reporting Period: ${input.periodLabel} (${input.fromDate} → ${input.toDate})`,
    contactLine: `ROAR COFFEE® Vietnam · Hotline: ${hotline} · ${contactEmail} · roarcoffee.vn`,
    rightMetaLines: [
      `<strong>${isVi ? 'Ngày xuất:' : 'Exported:'}</strong> ${escapeHtml(today)}`,
      `<strong>${isVi ? 'Tổng SKU theo dõi:' : 'Tracked SKUs:'}</strong> ${input.kpis.totalTrackedSkus}`,
      `<strong>${isVi ? 'Cảnh báo kho:' : 'Stock Alerts:'}</strong> ${input.kpis.lowStockSkus + input.kpis.outOfStockSkus} SKU`,
    ],
    isVi,
  });

  const totalCatRev = input.categoryBreakdown.reduce((s, r) => s + Number(r.revenue || 0), 0);

  const timeRowsHtml =
    input.timeSeries.length > 0
      ? input.timeSeries
          .map(
            (r) => `
          <tr>
            <td style="font-family:monospace;">${escapeHtml(r.label)}</td>
            <td class="num">${formatVndNumber(r.orders)}</td>
            <td class="num"><strong>${escapeHtml(fmtVnd(r.revenue))}</strong></td>
            <td class="num">${escapeHtml(fmtVnd(r.orders > 0 ? Math.round(r.revenue / r.orders) : 0))}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="4" style="text-align:center;color:#666;">${isVi ? 'Chưa có đơn hàng trong kỳ báo cáo.' : 'No orders recorded in this period.'}</td></tr>`;

  const catRowsHtml =
    input.categoryBreakdown.length > 0
      ? input.categoryBreakdown
          .map((r) => {
            const pct = totalCatRev > 0 ? ((r.revenue / totalCatRev) * 100).toFixed(1) : '0.0';
            return `
              <tr>
                <td><strong>${escapeHtml(r.label)}</strong></td>
                <td class="num">${formatVndNumber(r.units)}</td>
                <td class="num">${escapeHtml(fmtVnd(r.revenue))}</td>
                <td class="num">${pct}%</td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="4" style="text-align:center;color:#666;">${isVi ? 'Chưa có doanh thu danh mục trong kỳ.' : 'No category revenue recorded in this period.'}</td></tr>`;

  const alertRowsHtml =
    input.lowStockAlerts.length > 0
      ? input.lowStockAlerts
          .slice(0, 40)
          .map((a) => {
            const name = isVi ? a.productNameVi : a.productNameEn;
            const badge =
              a.stockState === 'out'
                ? `<span style="color:#B91C1C;font-weight:700;">${isVi ? 'HẾT HÀNG' : 'OUT'}</span>`
                : `<span style="color:#B45309;font-weight:700;">${isVi ? 'SẮP HẾT' : 'LOW'}</span>`;
            return `
              <tr>
                <td style="font-family:monospace;font-size:10px;">${escapeHtml(a.sku)}</td>
                <td>
                  <strong>${escapeHtml(name)}</strong>
                  ${a.variantLabel ? `<span style="color:#555;"> · ${escapeHtml(a.variantLabel)}</span>` : ''}
                </td>
                <td class="num"><strong>${formatVndNumber(a.stock)}</strong></td>
                <td class="num">${formatVndNumber(a.lowStockThreshold)}</td>
                <td>${badge}</td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#00552B;font-weight:600;">${isVi ? 'Tất cả SKU đều ở mức tồn kho an toàn.' : 'All tracked SKUs are above safety thresholds.'}</td></tr>`;

  const html = `<!doctype html>
<html lang="${input.lang}">
<head>
  <meta charset="utf-8" />
  <title>ROAR COFFEE® Ops Report — ${escapeHtml(input.fromDate)} to ${escapeHtml(input.toDate)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 16px 18px;
      font-family: "Be Vietnam Pro", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      color: #161616;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.45;
    }
    ${SHARED_LETTERHEAD_CSS}
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin: 14px 0 18px;
    }
    .kpi-card {
      border: 1px solid #d9d2c3;
      border-radius: 8px;
      padding: 10px 12px;
      background: #F8F5EF;
    }
    .kpi-label {
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #525252;
      font-weight: 700;
    }
    .kpi-val {
      font-size: 16px;
      font-weight: 800;
      color: #00552B;
      margin-top: 4px;
      font-variant-numeric: tabular-nums;
    }
    .kpi-val.warn { color: #B45309; }
    .kpi-val.danger { color: #B91C1C; }
    .section-title {
      font-size: 12px;
      font-weight: 800;
      color: #003D25;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin: 16px 0 8px;
      padding-bottom: 4px;
      border-bottom: 1.5px solid #C6A667;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 10.5px;
    }
    th {
      text-align: left;
      padding: 7px 8px;
      background: #F8F5EF;
      border-bottom: 1.5px solid #00552B;
      color: #003D25;
      font-size: 10px;
      text-transform: uppercase;
    }
    td {
      padding: 6.5px 8px;
      border-bottom: 1px solid #e5e7eb;
    }
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .footer-sign {
      margin-top: 22px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      font-size: 10.5px;
      text-align: center;
    }
    .sign-line {
      margin-top: 42px;
      border-top: 1px dashed #a1a1aa;
      padding-top: 5px;
      color: #525252;
    }
  </style>
</head>
<body>
  ${letterheadHtml}

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">${isVi ? 'Doanh thu kỳ báo cáo' : 'Period Revenue'}</div>
      <div class="kpi-val">${escapeHtml(fmtVnd(input.kpis.periodRevenue))}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${isVi ? 'Số đơn hàng · Giá trị TB (AOV)' : 'Orders · Average Order Value'}</div>
      <div class="kpi-val">${formatVndNumber(input.kpis.periodOrders)} ${isVi ? 'đơn' : 'orders'} · ${escapeHtml(fmtVnd(input.kpis.periodAov))}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${isVi ? 'Tổng giá trị tồn kho' : 'Total Inventory Valuation'}</div>
      <div class="kpi-val">${escapeHtml(fmtVnd(input.kpis.totalStockValueVnd))}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${isVi ? 'Tổng đơn vị tồn kho' : 'Total Stock Units'}</div>
      <div class="kpi-val">${formatVndNumber(input.kpis.totalStockUnits)} ${isVi ? 'đơn vị' : 'units'}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${isVi ? 'SKU Sắp hết hàng' : 'Low-Stock SKUs'}</div>
      <div class="kpi-val warn">${formatVndNumber(input.kpis.lowStockSkus)} SKU</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">${isVi ? 'SKU Đã hết hàng' : 'Out-of-Stock SKUs'}</div>
      <div class="kpi-val danger">${formatVndNumber(input.kpis.outOfStockSkus)} SKU</div>
    </div>
  </div>

  <div class="section-title">${isVi ? '1. Doanh thu theo kỳ thời gian' : '1. Revenue by Period'}</div>
  <table>
    <thead>
      <tr>
        <th>${isVi ? 'Mốc thời gian' : 'Period'}</th>
        <th class="num">${isVi ? 'Số đơn' : 'Orders'}</th>
        <th class="num">${isVi ? 'Doanh thu' : 'Revenue'}</th>
        <th class="num">${isVi ? 'AOV' : 'AOV'}</th>
      </tr>
    </thead>
    <tbody>${timeRowsHtml}</tbody>
  </table>

  <div class="section-title">${isVi ? '2. Doanh thu theo danh mục sản phẩm' : '2. Revenue by Product Category'}</div>
  <table>
    <thead>
      <tr>
        <th>${isVi ? 'Danh mục' : 'Category'}</th>
        <th class="num">${isVi ? 'SL bán ra' : 'Units Sold'}</th>
        <th class="num">${isVi ? 'Doanh thu' : 'Revenue'}</th>
        <th class="num">${isVi ? 'Tỷ trọng' : 'Share'}</th>
      </tr>
    </thead>
    <tbody>${catRowsHtml}</tbody>
  </table>

  <div class="section-title">${isVi ? '3. Danh sách SKU cảnh báo tồn kho (Sắp hết / Hết hàng)' : '3. Inventory Alert List (Low / Out of Stock)'}</div>
  <table>
    <thead>
      <tr>
        <th>SKU</th>
        <th>${isVi ? 'Sản phẩm & Biến thể' : 'Product & Variant'}</th>
        <th class="num">${isVi ? 'Tồn hiện tại' : 'Current Stock'}</th>
        <th class="num">${isVi ? 'Ngưỡng tối thiểu' : 'Threshold'}</th>
        <th>${isVi ? 'Trạng thái' : 'Status'}</th>
      </tr>
    </thead>
    <tbody>${alertRowsHtml}</tbody>
  </table>

  <div class="footer-sign">
    <div>
      <strong>${isVi ? 'NGƯỜI LẬP BÁO CÁO' : 'PREPARED BY'}</strong>
      <div class="sign-line">${isVi ? 'Bộ phận Vận hành & Kho ROAR COFFEE®' : 'ROAR COFFEE® Operations & Inventory'}</div>
    </div>
    <div>
      <strong>${isVi ? 'PHÊ DUYỆT QUẢN TRỊ' : 'APPROVED BY'}</strong>
      <div class="sign-line">ROAR COFFEE® Vietnam · roarcoffee.vn</div>
    </div>
  </div>
</body>
</html>`;

  return triggerHiddenIframePrint(html, isVi, `ROAR-Ops-Report-${input.fromDate}-${input.toDate}`);
}

export interface SupplierPurchaseOrderItem {
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  currentStock: number;
  dailyVelocity: number;
  daysOfSupply: number;
  orderQty: number;
  estUnitCostVnd: number;
}

export function printSupplierPurchaseOrderPdf(opts: {
  lang: Lang;
  supplierName?: string;
  poNumber?: string;
  items: SupplierPurchaseOrderItem[];
  companySettings?: Record<string, string>;
}): boolean {
  const isVi = opts.lang === 'vi';
  const today = new Date().toISOString().slice(0, 10);
  const poNo = opts.poNumber || `PO-ROAR-${today.replace(/-/g, '')}-${String(Math.floor(100 + Math.random() * 900))}`;
  const supplier = opts.supplierName?.trim() || (isVi ? 'Xưởng Rang & Nông Sản Tây Nguyên ROAR' : 'ROAR Highland Roastery & Agri Supplier');
  const hotline = opts.companySettings?.hotline || opts.companySettings?.zalo_phone || '0904 313 192';
  const email = opts.companySettings?.b2b_email || opts.companySettings?.contact_email || 'b2b@roarcoffee.vn';
  const fmtVnd = (n: number) => `${formatVndNumber(Math.round(n || 0))} ₫`;

  const validItems = opts.items.filter((i) => i.orderQty > 0);
  const totalUnits = validItems.reduce((s, i) => s + i.orderQty, 0);
  const totalEstCost = validItems.reduce((s, i) => s + i.orderQty * i.estUnitCostVnd, 0);

  const letterheadHtml = renderBrandLogoHeaderHtml({
    docBadge: isVi ? 'PHIẾU ĐẶT HÀNG NHÀ CUNG CẤP (PO)' : 'SUPPLIER PURCHASE ORDER (PO)',
    subtitle: `${isVi ? 'Đơn vị cung ứng' : 'Supplier'}: ${supplier}`,
    contactLine: `ROAR COFFEE® Vietnam · Hotline: ${hotline} · ${email} · roarcoffee.vn`,
    rightMetaLines: [
      `<strong>${isVi ? 'Mã PO:' : 'PO Number:'}</strong> ${escapeHtml(poNo)}`,
      `<strong>${isVi ? 'Ngày lập:' : 'Issue Date:'}</strong> ${escapeHtml(today)}`,
      `<strong>${isVi ? 'Tổng SL đặt:' : 'Total Qty:'}</strong> ${formatVndNumber(totalUnits)} ${isVi ? 'đơn vị' : 'units'}`,
    ],
    isVi,
  });

  const rowsHtml = validItems
    .map((it, idx) => {
      const lineTotal = it.orderQty * it.estUnitCostVnd;
      const dosLabel = it.daysOfSupply >= 999 ? '—' : `${it.daysOfSupply} ${isVi ? 'ngày' : 'd'}`;
      return `
        <tr>
          <td class="num" style="text-align:center;">${idx + 1}</td>
          <td style="font-family:monospace;font-weight:700;color:#00552B;">${escapeHtml(it.sku)}</td>
          <td>
            <strong>${escapeHtml(isVi ? it.nameVi : it.nameEn)}</strong>
            ${it.variantLabel ? `<div style="font-size:10px;color:#555;">${escapeHtml(it.variantLabel)}</div>` : ''}
          </td>
          <td class="num">${formatVndNumber(it.currentStock)}</td>
          <td class="num">${escapeHtml(dosLabel)}</td>
          <td class="num" style="font-weight:800;color:#003D25;">${formatVndNumber(it.orderQty)}</td>
          <td class="num">${escapeHtml(fmtVnd(it.estUnitCostVnd))}</td>
          <td class="num" style="font-weight:700;">${escapeHtml(fmtVnd(lineTotal))}</td>
        </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="${opts.lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(poNo)} — ROAR COFFEE®</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 16px 18px;
      font-family: "Be Vietnam Pro", "Plus Jakarta Sans", -apple-system, sans-serif;
      color: #161616;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.45;
    }
    ${SHARED_LETTERHEAD_CSS}
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 10.5px; }
    th { text-align: left; padding: 7px 8px; background: #003D25; color: #F8F5EF; font-size: 9.8px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 6.5px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .total-bar {
      margin-top: 14px;
      display: flex;
      justify-content: flex-end;
    }
    .total-box {
      min-width: 280px;
      background: #F8F5EF;
      border: 1.5px solid #00552B;
      border-radius: 8px;
      padding: 10px 14px;
    }
    .total-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .total-grand { font-size: 14px; font-weight: 800; color: #00552B; border-top: 1px dashed #C6A667; padding-top: 6px; margin-top: 6px; }
    .note-box { margin-top: 14px; padding: 10px 12px; border-radius: 6px; background: #F8F5EF; border-left: 4px solid #C6A667; font-size: 10.5px; }
    .sign-grid { margin-top: 26px; display: grid; grid-template-columns: 1fr 1fr; gap: 28px; text-align: center; font-size: 10.5px; }
    .sign-line { margin-top: 44px; border-top: 1px dashed #a1a1aa; padding-top: 6px; color: #525252; }
  </style>
</head>
<body>
  ${letterheadHtml}
  <table>
    <thead>
      <tr>
        <th style="text-align:center;">#</th>
        <th>SKU</th>
        <th>${isVi ? 'Sản phẩm & Quy cách nhập' : 'Product & Pack Spec'}</th>
        <th class="num">${isVi ? 'Tồn kho' : 'Stock'}</th>
        <th class="num">${isVi ? 'Còn đủ bán' : 'DOS'}</th>
        <th class="num">${isVi ? 'SL Đặt nhập' : 'Order Qty'}</th>
        <th class="num">${isVi ? 'Đơn giá dự kiến' : 'Est. Unit Cost'}</th>
        <th class="num">${isVi ? 'Thành tiền' : 'Subtotal'}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="total-bar">
    <div class="total-box">
      <div class="total-row">
        <span>${isVi ? 'Tổng số dòng SKU:' : 'Total SKU Lines:'}</span>
        <strong>${validItems.length}</strong>
      </div>
      <div class="total-row">
        <span>${isVi ? 'Tổng số lượng đặt:' : 'Total Order Units:'}</span>
        <strong>${formatVndNumber(totalUnits)}</strong>
      </div>
      <div class="total-row total-grand">
        <span>${isVi ? 'Tổng giá trị dự kiến:' : 'Estimated PO Value:'}</span>
        <span>${escapeHtml(fmtVnd(totalEstCost))}</span>
      </div>
    </div>
  </div>

  <div class="note-box">
    <strong>${isVi ? 'Yêu cầu chất lượng & giao nhận ROAR COFFEE®:' : 'ROAR COFFEE® Quality & Delivery Terms:'}</strong><br />
    ${
      isVi
        ? '• Hàng giao phải là lô sản xuất / rang mới nhất, nguyên tem niêm phong, độ ẩm và hạn sử dụng đạt chuẩn công bố.<br />• Vui lòng đối chiếu mã SKU biến thể trên phiếu PO và đính kèm biên bản giao nhận khi nhập kho.'
        : '• Deliver freshest roast/production lots with intact seals and full shelf-life compliance.<br />• Verify each variant SKU against this PO and attach signed delivery notes upon warehouse receipt.'
    }
  </div>

  <div class="sign-grid">
    <div>
      <strong>${isVi ? 'NGƯỜI LẬP PHIẾU ĐẶT HÀNG' : 'PURCHASING OFFICER'}</strong>
      <div class="sign-line">${isVi ? 'Phòng Cung ứng & Kho ROAR COFFEE®' : 'ROAR COFFEE® Procurement & Ops'}</div>
    </div>
    <div>
      <strong>${isVi ? 'XÁC NHẬN NHÀ CUNG CẤP' : 'SUPPLIER CONFIRMATION'}</strong>
      <div class="sign-line">${escapeHtml(supplier)}</div>
    </div>
  </div>
</body>
</html>`;

  return triggerHiddenIframePrint(html, isVi, `${poNo}`);
}



