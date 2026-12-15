/**
 * Client-side image optimization helper for CMS Media Library & Product Image Picker.
 * Automatically resizes oversized camera/desktop photos and adaptively compresses
 * to WebP/JPEG so uploads stay crisp, fast, and safely fit inside Express servers,
 * browser IndexedDB, and Cloud Firestore documents (< 450KB base64).
 */
export async function readAndOptimizeImageFile(
  file: File,
  options?: { maxDim?: number; quality?: number; maxDataUrlChars?: number }
): Promise<{ dataUrl: string; sizeBytes: number; mimeType: string }> {
  const initialMaxDim = options?.maxDim ?? 1280;
  const initialQuality = options?.quality ?? 0.84;
  const maxDataUrlChars = options?.maxDataUrlChars ?? 440_000;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.readAsDataURL(file);
  });

  // Preserve small animated GIFs or already-tiny images (< 180KB) as-is
  if (file.type === 'image/gif' && rawDataUrl.length <= maxDataUrlChars) {
    return {
      dataUrl: rawDataUrl,
      sizeBytes: file.size,
      mimeType: file.type,
    };
  }
  if (file.size <= 160 * 1024 && rawDataUrl.length <= maxDataUrlChars) {
    return {
      dataUrl: rawDataUrl,
      sizeBytes: file.size,
      mimeType: file.type || 'image/jpeg',
    };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể giải mã hình ảnh'));
      el.src = rawDataUrl;
    });

    const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
    const attempts: Array<{ dim: number; q: number; forceJpeg?: boolean }> = [
      { dim: initialMaxDim, q: initialQuality },
      { dim: Math.min(initialMaxDim, 1080), q: 0.74 },
      { dim: 900, q: 0.66 },
      { dim: 760, q: 0.6, forceJpeg: true },
      { dim: 640, q: 0.54, forceJpeg: true },
    ];

    let bestDataUrl = rawDataUrl;
    let bestBytes = file.size;
    let bestMime = file.type || 'image/jpeg';

    for (const step of attempts) {
      const ratio = Math.min(1, step.dim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const width = Math.max(1, Math.round((img.naturalWidth || step.dim) * ratio));
      const height = Math.max(1, Math.round((img.naturalHeight || step.dim) * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;

      const useAlpha = keepAlpha && !step.forceJpeg;
      if (!useAlpha) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);

      const targetMime = useAlpha ? 'image/webp' : 'image/jpeg';
      let compressed = canvas.toDataURL(targetMime, step.q);
      if (!compressed.startsWith(`data:${targetMime}`)) {
        compressed = canvas.toDataURL('image/jpeg', step.q);
      }

      const base64Part = compressed.split(',')[1] || '';
      const approxBytes = Math.round((base64Part.length * 3) / 4);
      const outMime = compressed.slice(5, compressed.indexOf(';')) || targetMime;

      if (compressed.length < bestDataUrl.length || bestDataUrl === rawDataUrl) {
        bestDataUrl = compressed;
        bestBytes = approxBytes;
        bestMime = outMime;
      }

      if (compressed.length <= maxDataUrlChars) {
        return { dataUrl: compressed, sizeBytes: approxBytes, mimeType: outMime };
      }
    }

    return { dataUrl: bestDataUrl, sizeBytes: bestBytes, mimeType: bestMime };
  } catch {
    // Fallback to raw dataUrl if canvas fails
  }

  return {
    dataUrl: rawDataUrl,
    sizeBytes: file.size,
    mimeType: file.type || 'image/jpeg',
  };
}
