export interface ReelsStatItem {
  label: string;
  value: string;
}

export interface ReelsVideoSpec {
  eyebrow: string;
  headline: string;
  subtitle: string;
  stats: ReelsStatItem[];
  footerNote?: string;
  bgStart?: string;
  bgEnd?: string;
  accentColor?: string;
  durationSec?: number;
  fileName?: string;
  onProgress?: (pct: number) => void;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function pickSupportedMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Generates a 720x1280 (9:16 vertical Reels / TikTok / Shorts) animated luxury video
 * with warm synthesized lo-fi coffee chords and drifting golden aroma bokeh.
 */
export async function exportAnimatedReelsVideo(spec: ReelsVideoSpec): Promise<{ ext: string }> {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('Trình duyệt hiện tại chưa hỗ trợ xuất video MediaRecorder.');
  }

  const width = 720;
  const height = 1280;
  const durationMs = Math.max(4000, Math.min(10000, Math.round((spec.durationSec || 6) * 1000)));
  const accent = spec.accentColor || '#C9A96E';
  const bgStart = spec.bgStart || '#09261C';
  const bgEnd = spec.bgEnd || '#0F1815';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể khởi tạo canvas đồ họa.');

  // Seed deterministic warm aroma particles
  const particles = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 197) % width),
    y: ((i * 313) % height),
    r: 2 + (i % 5) * 2.2,
    vy: 18 + (i % 6) * 9,
    vx: Math.sin(i) * 12,
    alpha: 0.12 + (i % 4) * 0.08,
  }));

  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream();
  videoStream.getVideoTracks().forEach((track) => combinedStream.addTrack(track));

  // Optional warm synthesized lo-fi café chord track
  let audioCtx: AudioContext | null = null;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => undefined);
      }
      const dest = audioCtx.createMediaStreamDestination();
      const masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.11, audioCtx.currentTime + 0.8);
      masterGain.gain.linearRampToValueAtTime(0.09, audioCtx.currentTime + durationMs / 1000 - 0.9);
      masterGain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
      masterGain.connect(dest);

      // Warm Maj9 coffee chord progression (C - G - E - B - D)
      const chordFreqs = [261.63, 329.63, 392.0, 493.88, 587.33];
      chordFreqs.forEach((freq, idx) => {
        const osc = audioCtx!.createOscillator();
        const noteGain = audioCtx!.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * 0.5, audioCtx!.currentTime);
        osc.frequency.setValueAtTime(freq * 0.5 * 1.122, audioCtx!.currentTime + durationMs / 2000);
        noteGain.gain.setValueAtTime(0.18 / chordFreqs.length, audioCtx!.currentTime);
        osc.connect(noteGain);
        noteGain.connect(masterGain);
        osc.start();
        osc.stop(audioCtx!.currentTime + durationMs / 1000 + 0.1);
      });

      dest.stream.getAudioTracks().forEach((track) => combinedStream.addTrack(track));
    }
  } catch {
    // Graceful silent fallback when browser blocks audio context
  }

  const { mimeType, ext } = pickSupportedMimeType();
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType ? { mimeType, videoBitsPerSecond: 3_500_000 } : undefined
  );
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    recorder.onerror = () => reject(new Error('Lỗi khi ghi video Reels.'));
  });

  recorder.start(100);

  const startTime = performance.now();

  const renderFrame = (elapsedMs: number) => {
    const progress = Math.min(1, elapsedMs / durationMs);
    const tSec = elapsedMs / 1000;

    // 1. Animated deep luxury background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width * 0.4, height);
    bgGrad.addColorStop(0, bgStart);
    bgGrad.addColorStop(1, bgEnd);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle moving golden radial aura
    const auraX = width * (0.5 + Math.sin(tSec * 0.6) * 0.18);
    const auraY = height * (0.28 + Math.cos(tSec * 0.45) * 0.08);
    const aura = ctx.createRadialGradient(auraX, auraY, 20, auraX, auraY, 460);
    aura.addColorStop(0, 'rgba(201, 169, 110, 0.24)');
    aura.addColorStop(1, 'rgba(201, 169, 110, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    // 2. Drifting golden aroma particles
    for (const p of particles) {
      const py = (p.y - tSec * p.vy + height * 4) % height;
      const px = (p.x + Math.sin(tSec + p.r) * 18 + width) % width;
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(tSec * 2 + p.x));
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Editorial gold frame lines
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, width - 84, height - 84);
    ctx.globalAlpha = 1;

    // 4. Top Brand Mark & Eyebrow (fade-in 0.0 - 0.15)
    const introP = easeOutCubic(progress / 0.16);
    ctx.globalAlpha = introP;
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(spec.eyebrow.toUpperCase(), width / 2, 138 + (1 - introP) * 18);

    // Hairline divider
    ctx.strokeStyle = accent;
    ctx.globalAlpha = introP * 0.45;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 64, 166);
    ctx.lineTo(width / 2 + 64, 166);
    ctx.stroke();

    // 5. Kinetic Serif Headline (0.08 - 0.28)
    const headP = easeOutCubic((progress - 0.08) / 0.2);
    ctx.globalAlpha = headP;
    ctx.fillStyle = '#F7F3EC';
    ctx.font = '600 52px Georgia, serif';
    const headLines = wrapTextLines(ctx, spec.headline, width - 130, 3);
    headLines.forEach((ln, idx) => {
      ctx.fillText(ln, width / 2, 265 + idx * 66 + (1 - headP) * 26);
    });

    // Subtitle
    const subP = easeOutCubic((progress - 0.16) / 0.2);
    ctx.globalAlpha = subP * 0.82;
    ctx.fillStyle = '#DCE4DF';
    ctx.font = '400 22px system-ui, sans-serif';
    const subLines = wrapTextLines(ctx, spec.subtitle, width - 150, 2);
    subLines.forEach((ln, idx) => {
      ctx.fillText(ln, width / 2, 470 + idx * 34 + (1 - subP) * 16);
    });

    // 6. Staggered Luxury Stat Rows (0.24 - 0.72)
    const visibleStats = spec.stats.slice(0, 4);
    visibleStats.forEach((st, idx) => {
      const startAt = 0.24 + idx * 0.1;
      const cardP = easeOutCubic((progress - startAt) / 0.18);
      if (cardP <= 0.01) return;

      const cardY = 580 + idx * 124 + (1 - cardP) * 24;
      const cardX = 82;
      const cardW = width - 164;
      const cardH = 102;

      ctx.globalAlpha = cardP;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(201, 169, 110, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#A8B8B0';
      ctx.font = '500 18px system-ui, sans-serif';
      ctx.fillText(st.label, cardX + 26, cardY + 42);

      ctx.fillStyle = '#F7F3EC';
      ctx.font = '600 32px Georgia, serif';
      ctx.fillText(st.value, cardX + 26, cardY + 82);
    });

    // 7. Bottom Brand Signature & Progress Hairline
    const footP = easeOutCubic((progress - 0.15) / 0.2);
    ctx.globalAlpha = footP;
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '600 24px Georgia, serif';
    ctx.fillText('ROAR COFFEE®', width / 2, height - 126);

    ctx.fillStyle = '#B8C4BE';
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText(
      spec.footerNote || 'roarcoffee.vn · Khơi Bản Lĩnh. Đậm Chất Riêng.',
      width / 2,
      height - 92
    );

    // Subtle bottom timeline bar
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(82, height - 62, width - 164, 3);
    ctx.fillStyle = accent;
    ctx.fillRect(82, height - 62, (width - 164) * progress, 3);
    ctx.globalAlpha = 1;
  };

  await new Promise<void>((resolve) => {
    const step = () => {
      const elapsed = performance.now() - startTime;
      renderFrame(elapsed);
      spec.onProgress?.(Math.min(99, Math.round((elapsed / durationMs) * 100)));
      if (elapsed < durationMs) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });

  recorder.stop();
  const blob = await stopPromise;
  audioCtx?.close().catch(() => undefined);
  spec.onProgress?.(100);

  const safeBase = (spec.fileName || 'roar-coffee-reel-9x16').replace(/[^a-zA-Z0-9_-]/g, '-');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeBase}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { ext };
}
