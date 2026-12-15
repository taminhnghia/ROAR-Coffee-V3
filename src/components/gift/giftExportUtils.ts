import QRCode from 'qrcode';
import {
  getOccasionByCode,
  getPersonalityById,
  getSealFinishSpec,
  getTemplateByCode,
  type GiftTemplateItem,
} from '../../lib/roarGiftCatalog';

/**
 * Warm interactive Web Audio unseal & scratch sounds.
 * Strictly invoked ONLY from explicit user gestures (never auto-played).
 */
export function playGiftUnsealChime(mood: string = 'chime_warm'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const scales: Record<string, number[]> = {
      chime_warm: [392.0, 493.88, 587.33, 783.99, 987.77],
      oriental_silk: [329.63, 392.0, 440.0, 587.33, 659.25], // Vietnamese pentatonic warmth
      acoustic_cafe: [293.66, 369.99, 440.0, 587.33, 739.99],
      minimal_bell: [523.25, 659.25, 783.99, 1046.5],
    };
    const notes = scales[mood] || scales.chime_warm;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.085;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.075, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  } catch {
    // ignore Web Audio block
  }
}

export async function generateGiftQrDataUrl(url: string, width = 320): Promise<string> {
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    color: {
      dark: '#141B16',
      light: '#FBF8F1',
    },
    errorCorrectionLevel: 'M',
  });
}

export async function generateGiftQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 2,
    color: {
      dark: '#141B16',
      light: '#FBF8F1',
    },
    errorCorrectionLevel: 'M',
  });
}

export function triggerFileDownload(href: string, filename: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadSvgString(svgString: string, filename: string): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerFileDownload(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = String(text || '').split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines) break;
      }
    }
    lines.push(current);
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
}

export type ShareAspectRatio = '1:1' | '4:5' | '9:16' | '1.91:1';

const ASPECT_DIMS: Record<ShareAspectRatio, [number, number]> = {
  '1:1': [1080, 1080],
  '4:5': [1080, 1350],
  '9:16': [1080, 1920],
  '1.91:1': [1200, 630],
};

/**
 * Generates either:
 * - Privacy-safe Open Graph / Social Invitation card (never reveals private message, PIN, or voucher!)
 * - OR Personal Keepsake Card ("Save Your Message") with full greeting & optional scannable QR code.
 */
export async function renderGiftCardImage(params: {
  mode: 'og_safe' | 'keepsake';
  ratio: ShareAspectRatio;
  format?: 'png' | 'jpeg';
  template?: GiftTemplateItem;
  templateCode?: string;
  occasionCode?: string;
  personalityId?: string | null;
  sealFinish?: string;
  senderName: string;
  recipientName: string;
  cardTitle?: string;
  message?: string;
  signature?: string;
  shareUrl?: string;
  lang?: 'vi' | 'en';
}): Promise<string> {
  const [w, h] = ASPECT_DIMS[params.ratio];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const tpl = params.template || getTemplateByCode(params.templateCode);
  const pers = getPersonalityById(params.personalityId);
  const occ = getOccasionByCode(params.occasionCode);
  const sealSpec = getSealFinishSpec(params.sealFinish || tpl.default_seal_finish);
  const isLight = tpl.text_color === '#202020' || tpl.text_color === '#1C1B19' || tpl.text_color === '#191919';

  // Background luxury gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (isLight) {
    grad.addColorStop(0, '#FBF8F1');
    grad.addColorStop(1, '#EFE7D6');
  } else if (tpl.code === 'imperial_red' || tpl.code === 'lunar_new_year' || tpl.code === 'personality_dragon') {
    grad.addColorStop(0, '#590F14');
    grad.addColorStop(0.6, '#3B080C');
    grad.addColorStop(1, '#1A0506');
  } else if (tpl.code === 'forest_green' || tpl.code === 'christmas_edition') {
    grad.addColorStop(0, '#004A27');
    grad.addColorStop(1, '#072013');
  } else if (tpl.code === 'midnight_blue' || tpl.code === 'personality_eagle') {
    grad.addColorStop(0, '#0F1E3A');
    grad.addColorStop(1, '#070D1A');
  } else {
    grad.addColorStop(0, '#121B16');
    grad.addColorStop(0.55, '#0B120E');
    grad.addColorStop(1, '#1C160C');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle gold frame
  const pad = Math.round(Math.min(w, h) * 0.055);
  ctx.strokeStyle = tpl.accent_color || '#C6A667';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 12, pad + 12, w - (pad + 12) * 2, h - (pad + 12) * 2);
  ctx.globalAlpha = 1;

  // Brand top mark
  ctx.fillStyle = tpl.accent_color || '#C6A667';
  ctx.font = `600 ${Math.round(w * 0.022)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ROAR COFFEE® · ROAR GIFT ECOSYSTEM', w / 2, pad + 56);

  // Occasion / Personality kicker
  ctx.fillStyle = tpl.subtext_color || '#D8D4CB';
  ctx.font = `500 ${Math.round(w * 0.02)}px sans-serif`;
  const kicker = pers
    ? `${pers.title_en} · ${pers.name_vi} · ${params.lang === 'en' ? occ.name_en : occ.name_vi}`
    : params.lang === 'en'
      ? occ.name_en
      : occ.name_vi;
  ctx.fillText(kicker.toUpperCase(), w / 2, pad + 92);

  // Embossed Wax Seal center emblem
  const sealR = Math.round(Math.min(w, h) * (params.mode === 'og_safe' ? 0.11 : 0.068));
  const sealY = params.mode === 'og_safe' ? Math.round(h * 0.36) : pad + 178;
  const sealGrad = ctx.createRadialGradient(w / 2 - sealR * 0.25, sealY - sealR * 0.25, sealR * 0.1, w / 2, sealY, sealR);
  sealGrad.addColorStop(0, '#F5DFA2');
  sealGrad.addColorStop(0.6, '#C6A667');
  sealGrad.addColorStop(1, '#7D5C1E');
  ctx.beginPath();
  ctx.arc(w / 2, sealY, sealR, 0, Math.PI * 2);
  ctx.fillStyle = sealGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = sealSpec.ringColor;
  ctx.stroke();

  ctx.fillStyle = '#201606';
  ctx.font = `bold ${Math.round(sealR * 0.44)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pers ? pers.id : 'ROAR', w / 2, sealY);
  ctx.textBaseline = 'alphabetic';

  if (params.mode === 'og_safe') {
    // Privacy-safe invitation (NO private message, NO PIN, NO voucher!)
    ctx.fillStyle = tpl.text_color;
    ctx.font = `bold ${Math.round(w * 0.044)}px Georgia, serif`;
    const inviteHeading =
      params.lang === 'en'
        ? 'A Wax-Sealed Note Awaits You'
        : 'Bạn vừa nhận được một tấm thiệp sáp vàng';
    ctx.fillText(inviteHeading, w / 2, sealY + sealR + Math.round(h * 0.095));

    ctx.fillStyle = tpl.accent_color;
    ctx.font = `600 ${Math.round(w * 0.028)}px sans-serif`;
    const fromTo =
      params.lang === 'en'
        ? `From ${params.senderName} · Tap to Unseal`
        : `Từ ${params.senderName} · Chạm dấu sáp để mở thiệp`;
    ctx.fillText(fromTo, w / 2, sealY + sealR + Math.round(h * 0.165));

    ctx.fillStyle = tpl.subtext_color;
    ctx.font = `500 ${Math.round(w * 0.02)}px sans-serif`;
    ctx.fillText('Trao hương vị. Gửi tâm ý. · Give Coffee. Share Meaning.', w / 2, h - pad - 44);
  } else {
    // Full Keepsake Greeting Card ("Save Your Message")
    const contentTop = sealY + sealR + 54;
    ctx.fillStyle = tpl.accent_color;
    ctx.font = `600 ${Math.round(w * 0.024)}px sans-serif`;
    ctx.fillText(
      params.lang === 'en' ? `Dear ${params.recipientName},` : `Thân gửi ${params.recipientName},`,
      w / 2,
      contentTop
    );

    if (params.cardTitle) {
      ctx.fillStyle = tpl.text_color;
      ctx.font = `bold ${Math.round(w * 0.036)}px Georgia, serif`;
      ctx.fillText(params.cardTitle.slice(0, 56), w / 2, contentTop + 54);
    }

    ctx.fillStyle = tpl.text_color;
    const bodyFontSize = Math.round(w * 0.027);
    ctx.font = `400 ${bodyFontSize}px Georgia, serif`;
    const lines = wrapCanvasText(ctx, `“${params.message || ''}”`, w - pad * 3.2, params.ratio === '1.91:1' ? 5 : 10);
    const lineHeight = Math.round(bodyFontSize * 1.55);
    const bodyStartY = contentTop + (params.cardTitle ? 112 : 64);
    lines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, bodyStartY + idx * lineHeight);
    });

    const sigY = Math.min(h - pad - 150, bodyStartY + lines.length * lineHeight + 48);
    ctx.fillStyle = tpl.accent_color;
    ctx.font = `600 ${Math.round(w * 0.024)}px Georgia, serif`;
    const signText = [params.signature, `— ${params.senderName}`].filter(Boolean).join('  ');
    ctx.fillText(signText, w / 2, sigY);

    ctx.fillStyle = tpl.subtext_color;
    ctx.font = `500 ${Math.round(w * 0.017)}px sans-serif`;
    ctx.fillText('ROAR COFFEE® · Khơi bản lĩnh. Đậm chất riêng. · roarcoffee.vn/gift', w / 2, h - pad - 34);
  }

  // Optional crisp QR code in bottom-right corner
  if (params.shareUrl) {
    try {
      const qrSize = Math.round(Math.min(w, h) * 0.14);
      const qrData = await generateGiftQrDataUrl(params.shareUrl, qrSize);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('QR load failed'));
        img.src = qrData;
      });
      const qx = w - pad - qrSize - 20;
      const qy = h - pad - qrSize - 20;
      ctx.fillStyle = '#FBF8F1';
      ctx.fillRect(qx - 6, qy - 6, qrSize + 12, qrSize + 12);
      ctx.drawImage(img, qx, qy, qrSize, qrSize);
    } catch {
      // non-fatal
    }
  }

  return canvas.toDataURL(params.format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92);
}
