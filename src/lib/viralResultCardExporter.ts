import QRCode from 'qrcode';

export interface ViralStoryMetricItem {
  label: string;
  value: string;
  accent?: 'emerald' | 'amber' | 'rose' | 'gold';
}

export interface ViralStoryCardOptions {
  kicker: string;
  title: string;
  heroValue: string;
  heroUnit: string;
  verdictBadge: string;
  verdictTone?: 'emerald' | 'amber' | 'rose';
  verdictSummary: string;
  metrics: ViralStoryMetricItem[];
  targetUrl: string;
  voucherCode: string;
  voucherSubtitle: string;
  ctaLine: string;
  fileSlug: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function exportViralStoryCardPng(opts: ViralStoryCardOptions): Promise<void> {
  const W = 1080;
  const H = 1920;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể khởi tạo bộ vẽ ảnh 9:16 trên trình duyệt này.');
  }

  // 1. Deep ROAR Obsidian-Emerald radial studio background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#04140D');
  bgGrad.addColorStop(0.45, '#072417');
  bgGrad.addColorStop(1, '#03100A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top editorial spotlight glow
  const glow = ctx.createRadialGradient(W * 0.5, 420, 40, W * 0.5, 420, 620);
  glow.addColorStop(0, 'rgba(198, 166, 103, 0.16)');
  glow.addColorStop(0.55, 'rgba(0, 107, 56, 0.14)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 1100);

  // Hairline editorial outer frame in brushed gold
  ctx.strokeStyle = 'rgba(198, 166, 103, 0.34)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.stroke();

  // Inner corner accents
  ctx.strokeStyle = 'rgba(198, 166, 103, 0.72)';
  ctx.lineWidth = 3;
  const mark = 26;
  // Top-left
  ctx.beginPath();
  ctx.moveTo(64, 94);
  ctx.lineTo(64, 64);
  ctx.lineTo(94, 64);
  // Top-right
  ctx.moveTo(W - 94, 64);
  ctx.lineTo(W - 64, 64);
  ctx.lineTo(W - 64, 94);
  // Bottom-left
  ctx.moveTo(64, H - 94);
  ctx.lineTo(64, H - 64);
  ctx.lineTo(94, H - 64);
  // Bottom-right
  ctx.moveTo(W - 94, H - 64);
  ctx.lineTo(W - 64, H - 64);
  ctx.lineTo(W - 64, H - 94);
  ctx.stroke();
  void mark;

  // 2. Top Brand Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#C6A667';
  ctx.font = '700 28px Georgia, "Times New Roman", serif';
  ctx.fillText('ROAR COFFEE®  ·  ROASTERY VIETNAM', W / 2, 134);

  ctx.fillStyle = 'rgba(248, 245, 239, 0.68)';
  ctx.font = '600 22px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(opts.kicker.toUpperCase(), W / 2, 182);

  // Horizontal hairline rule
  ctx.strokeStyle = 'rgba(198, 166, 103, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 214);
  ctx.lineTo(W - 140, 214);
  ctx.stroke();

  // 3. Card Title (Drink Name or Checked Label)
  ctx.fillStyle = '#F8F5EF';
  ctx.font = '700 44px Georgia, "Times New Roman", serif';
  const titleLines = wrapTextLines(ctx, opts.title, W - 180, 2);
  let cursorY = 286;
  for (const line of titleLines) {
    ctx.fillText(line, W / 2, cursorY);
    cursorY += 56;
  }

  // 4. Giant Hero Metric Block
  const heroBoxY = cursorY + 18;
  const heroBoxH = 318;
  drawRoundedRect(ctx, 88, heroBoxY, W - 176, heroBoxH, 32);
  const heroFill = ctx.createLinearGradient(88, heroBoxY, W - 88, heroBoxY + heroBoxH);
  heroFill.addColorStop(0, 'rgba(0, 85, 43, 0.56)');
  heroFill.addColorStop(1, 'rgba(7, 36, 23, 0.88)');
  ctx.fillStyle = heroFill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Giant primary figure
  ctx.fillStyle = '#F8F5EF';
  ctx.font = '800 132px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(opts.heroValue, W / 2, heroBoxY + 158);

  // Hero unit
  ctx.fillStyle = '#E5C98B';
  ctx.font = '700 30px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(opts.heroUnit.toUpperCase(), W / 2, heroBoxY + 212);

  // Verdict badge strip
  const tone = opts.verdictTone || 'emerald';
  const badgeBg =
    tone === 'rose'
      ? 'rgba(225, 29, 72, 0.22)'
      : tone === 'amber'
        ? 'rgba(217, 119, 6, 0.24)'
        : 'rgba(16, 185, 129, 0.22)';
  const badgeBorder =
    tone === 'rose'
      ? 'rgba(251, 113, 133, 0.65)'
      : tone === 'amber'
        ? 'rgba(251, 191, 36, 0.65)'
        : 'rgba(52, 211, 153, 0.65)';
  const badgeTextColor =
    tone === 'rose' ? '#FDA4AF' : tone === 'amber' ? '#FDE68A' : '#A7F3D0';

  ctx.font = '700 24px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const badgeTextW = Math.min(ctx.measureText(opts.verdictBadge).width + 64, W - 240);
  const badgeX = (W - badgeTextW) / 2;
  const badgeY = heroBoxY + 240;
  drawRoundedRect(ctx, badgeX, badgeY, badgeTextW, 52, 14);
  ctx.fillStyle = badgeBg;
  ctx.fill();
  ctx.strokeStyle = badgeBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = badgeTextColor;
  ctx.fillText(opts.verdictBadge, W / 2, badgeY + 34);

  // 5. Key Metrics Grid (3 clean rows)
  const metricsStartY = heroBoxY + heroBoxH + 34;
  const visibleMetrics = opts.metrics.slice(0, 3);
  const rowH = 104;
  const rowGap = 18;

  visibleMetrics.forEach((item, idx) => {
    const ry = metricsStartY + idx * (rowH + rowGap);
    drawRoundedRect(ctx, 88, ry, W - 176, rowH, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 245, 239, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(248, 245, 239, 0.72)';
    ctx.font = '600 24px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(item.label, 124, ry + 61);

    ctx.textAlign = 'right';
    const valColor =
      item.accent === 'rose'
        ? '#FDA4AF'
        : item.accent === 'amber'
          ? '#FCD34D'
          : item.accent === 'gold'
            ? '#E5C98B'
            : '#6EE7B7';
    ctx.fillStyle = valColor;
    ctx.font = '800 32px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(item.value, W - 124, ry + 63);
  });

  // 6. Verdict Editorial Takeaway
  const summaryY = metricsStartY + visibleMetrics.length * (rowH + rowGap) + 34;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(248, 245, 239, 0.88)';
  ctx.font = '500 27px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const summaryLines = wrapTextLines(ctx, opts.verdictSummary, W - 180, 3);
  summaryLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, summaryY + i * 38);
  });

  // 7. Bottom Ivory Scannable QR + Voucher Conversion Card
  const cardW = W - 152;
  const cardH = 386;
  const cardX = 76;
  const cardY = H - cardH - 118;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#F8F5EF';
  ctx.fill();
  ctx.strokeStyle = '#C6A667';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Generate crisp QR Code
  const qrDataUrl = await QRCode.toDataURL(opts.targetUrl, {
    width: 300,
    margin: 1,
    color: {
      dark: '#003D25',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
  const qrImg = await loadImage(qrDataUrl);

  const qrSize = 264;
  const qrX = cardX + 44;
  const qrY = cardY + (cardH - qrSize) / 2;

  drawRoundedRect(ctx, qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 61, 37, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Right side of bottom card: Voucher & CTA copy
  const textX = qrX + qrSize + 44;
  const textMaxW = cardX + cardW - textX - 36;
  ctx.textAlign = 'left';

  ctx.fillStyle = '#00552B';
  ctx.font = '700 22px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('QUÀ ĐỘC QUYỀN TỪ BẢNG KẾT QUẢ', textX, cardY + 76);

  // Voucher Pill Box
  const vBoxY = cardY + 100;
  drawRoundedRect(ctx, textX, vBoxY, textMaxW, 88, 18);
  ctx.fillStyle = '#003D25';
  ctx.fill();

  ctx.fillStyle = '#E5C98B';
  ctx.font = '800 44px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(opts.voucherCode, textX + 26, vBoxY + 59);

  ctx.fillStyle = '#1C241E';
  ctx.font = '700 26px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const vSubLines = wrapTextLines(ctx, opts.voucherSubtitle, textMaxW, 2);
  vSubLines.forEach((line, idx) => {
    ctx.fillText(line, textX, vBoxY + 132 + idx * 34);
  });

  ctx.fillStyle = '#526056';
  ctx.font = '600 21px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const ctaLines = wrapTextLines(ctx, opts.ctaLine, textMaxW, 2);
  ctaLines.forEach((line, idx) => {
    ctx.fillText(line, textX, cardY + cardH - 58 + idx * 28);
  });

  // Footer URL signature
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(198, 166, 103, 0.85)';
  ctx.font = '600 22px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('roarcoffee.vn  ·  100% Cà Phê Rang Mộc Nguyên Chất Không Tẩm Bơ Đậu Nành', W / 2, H - 72);

  // Trigger clean PNG download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  const safeSlug = opts.fileSlug.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
  link.download = `ROAR-Story-9x16-${safeSlug}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
