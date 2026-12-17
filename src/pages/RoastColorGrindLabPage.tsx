import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  Download,
  Flame,
  Info,
  Layers,
  RefreshCw,
  Sliders,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type AnalyzerMode = 'agtron' | 'grind';
type BrewTarget = 'espresso' | 'v60' | 'phin' | 'coldbrew';

interface AgtronResult {
  agtronGround: number;
  agtronWhole: number;
  labL: number;
  labA: number;
  labB: number;
  roastLevelVi: string;
  roastLevelEn: string;
  rgbHex: string;
  recommendationVi: string;
  recommendationEn: string;
}

interface GrindBin {
  label: string;
  minUm: number;
  maxUm: number;
  pct: number;
}

interface GrindResult {
  particleCount: number;
  finesPct: number;
  targetPct: number;
  bouldersPct: number;
  medianUm: number;
  uniformityScore: number;
  bins: GrindBin[];
  verdictVi: string;
  verdictEn: string;
}

const BREW_TARGET_RANGES: Record<
  BrewTarget,
  { labelVi: string; labelEn: string; minUm: number; maxUm: number; idealUm: number }
> = {
  espresso: { labelVi: 'Espresso (220–420µm)', labelEn: 'Espresso (220–420µm)', minUm: 220, maxUm: 420, idealUm: 310 },
  v60: { labelVi: 'V60 Pour-Over (500–850µm)', labelEn: 'V60 Pour-Over (500–850µm)', minUm: 500, maxUm: 850, idealUm: 680 },
  phin: { labelVi: 'Phin Việt Nam (600–950µm)', labelEn: 'Vietnamese Phin (600–950µm)', minUm: 600, maxUm: 950, idealUm: 780 },
  coldbrew: { labelVi: 'Cold Brew (900–1450µm)', labelEn: 'Cold Brew (900–1450µm)', minUm: 900, maxUm: 1450, idealUm: 1150 },
};

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbToLab(r: number, g: number, b: number): { L: number; a: number; b: number } {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);
  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

function classifyAgtron(agtronGround: number): {
  levelVi: string;
  levelEn: string;
  recVi: string;
  recEn: string;
} {
  if (agtronGround >= 75) {
    return {
      levelVi: 'Rang Sáng (Light / Cinnamon)',
      levelEn: 'Light / Cinnamon Roast',
      recVi: 'Lý tưởng cho V60, Kalita & Cupping. Dùng nước 93–95°C và xay mịn hơn một chút để khai thác trọn hương hoa quả.',
      recEn: 'Ideal for V60, Kalita & Cupping. Use 93–95°C water and slightly finer grind to unlock floral acidity.',
    };
  }
  if (agtronGround >= 62) {
    return {
      levelVi: 'Rang Vừa Sáng (City / Light-Medium)',
      levelEn: 'City / Light-Medium Roast',
      recVi: 'Cân bằng chua thanh và vị ngọt caramel. Phù hợp Omni-roast cho Pour-Over và Modern Espresso tỷ lệ 1:2.2.',
      recEn: 'Balanced bright acidity and caramel sweetness. Great for Pour-Over and Modern 1:2.2 Espresso.',
    };
  }
  if (agtronGround >= 50) {
    return {
      levelVi: 'Rang Vừa (Full City / Medium)',
      levelEn: 'Full City / Medium Roast',
      recVi: 'Ngọt hậu sâu, body tròn đầy. Chuẩn mực cho Espresso 9 bar, Phin Specialty và Cold Brew mật ong.',
      recEn: 'Deep sweetness and round body. Benchmark for 9-bar Espresso, Specialty Phin, and Cold Brew.',
    };
  }
  if (agtronGround >= 38) {
    return {
      levelVi: 'Rang Vừa Đậm (Full City+ / Medium-Dark)',
      levelEn: 'Full City+ / Medium-Dark Roast',
      recVi: 'Đậm vị cacao, hạnh nhân rang, crema dày. Rất hợp Cà phê Sữa Đá, Latte và Phin truyền thống Việt Nam.',
      recEn: 'Rich cacao, roasted almond, thick crema. Pairs naturally with Iced Milk Coffee, Latte, and Traditional Phin.',
    };
  }
  return {
    levelVi: 'Rang Đậm (Vienna / French Dark)',
    levelEn: 'Vienna / French Dark Roast',
    recVi: 'Hương khói nhẹ, đắng dịu sâu, gần như không chua. Hạ nhiệt nước xuống 88–90°C để tránh chiết xuất đắng gắt.',
    recEn: 'Smoky, bold bitterness with minimal acidity. Drop brew water to 88–90°C to avoid harsh over-extraction.',
  };
}

export function RoastColorGrindLabPage() {
  const { lang, localePath } = useI18n();
  const { showToast } = useStore();
  const isVi = lang === 'vi';

  const [mode, setMode] = useState<AnalyzerMode>('agtron');
  const [brewTarget, setBrewTarget] = useState<BrewTarget>('v60');
  const [frameWidthMm, setFrameWidthMm] = useState<number>(60);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imageLabel, setImageLabel] = useState<string>('');
  const [pickTarget, setPickTarget] = useState<'sample' | 'white'>('sample');
  const [samplePt, setSamplePt] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.55 });
  const [whitePt, setWhitePt] = useState<{ x: number; y: number }>({ x: 0.14, y: 0.16 });
  const [whiteBalanceEnabled, setWhiteBalanceEnabled] = useState<boolean>(true);
  const [agtronResult, setAgtronResult] = useState<AgtronResult | null>(null);
  const [grindResult, setGrindResult] = useState<GrindResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceImgRef = useRef<HTMLImageElement | HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const drawCanvasAndAnalyze = useCallback(() => {
    const canvas = canvasRef.current;
    const src = sourceImgRef.current;
    if (!canvas || !src) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const w = 640;
    const h = 420;
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    // Draw image fitted cleanly
    const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
    const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
    const scale = Math.min(w / Math.max(1, sw), h / Math.max(1, sh));
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.fillStyle = '#111916';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(src, dx, dy, dw, dh);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    const samplePatchRgb = (nx: number, ny: number, radius: number) => {
      const cx = Math.round(nx * w);
      const cy = Math.round(ny * h);
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let count = 0;
      for (let py = Math.max(0, cy - radius); py <= Math.min(h - 1, cy + radius); py++) {
        for (let px = Math.max(0, cx - radius); px <= Math.min(w - 1, cx + radius); px++) {
          const idx = (py * w + px) * 4;
          sr += data[idx];
          sg += data[idx + 1];
          sb += data[idx + 2];
          count++;
        }
      }
      if (count === 0) return { r: 120, g: 80, b: 50 };
      return { r: sr / count, g: sg / count, b: sb / count };
    };

    if (mode === 'agtron') {
      const wb = samplePatchRgb(whitePt.x, whitePt.y, 12);
      const raw = samplePatchRgb(samplePt.x, samplePt.y, 26);

      const gainR = whiteBalanceEnabled && wb.r > 60 ? 242 / wb.r : 1;
      const gainG = whiteBalanceEnabled && wb.g > 60 ? 242 / wb.g : 1;
      const gainB = whiteBalanceEnabled && wb.b > 60 ? 242 / wb.b : 1;

      const cr = Math.min(255, Math.max(0, raw.r * gainR));
      const cg = Math.min(255, Math.max(0, raw.g * gainG));
      const cb = Math.min(255, Math.max(0, raw.b * gainB));

      const lab = rgbToLab(cr, cg, cb);
      // Empirical coffee roast color calibration mapping CIELAB L* (14..48) to Agtron Gourmet Ground (25..95)
      const agtronGround = Math.round(Math.min(95, Math.max(25, 16 + (lab.L - 12) * 2.15)));
      const agtronWhole = Math.round(Math.min(92, Math.max(25, agtronGround - 8)));
      const cls = classifyAgtron(agtronGround);
      const rgbHex = `#${Math.round(cr).toString(16).padStart(2, '0')}${Math.round(cg).toString(16).padStart(2, '0')}${Math.round(cb).toString(16).padStart(2, '0')}`;

      setAgtronResult({
        agtronGround,
        agtronWhole,
        labL: Number(lab.L.toFixed(1)),
        labA: Number(lab.a.toFixed(1)),
        labB: Number(lab.b.toFixed(1)),
        roastLevelVi: cls.levelVi,
        roastLevelEn: cls.levelEn,
        rgbHex,
        recommendationVi: cls.recVi,
        recommendationEn: cls.recEn,
      });

      // Draw overlay reticles
      if (whiteBalanceEnabled) {
        const wx = whitePt.x * w;
        const wy = whitePt.y * h;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx - 14, wy - 14, 28, 28);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(wx - 28, wy - 34, 56, 16);
        ctx.fillStyle = '#E0F2FE';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('WHITE REF', wx, wy - 22);
      }

      const sx = samplePt.x * w;
      const sy = samplePt.y * h;
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0E1714';
      ctx.fillRect(sx - 44, sy - 48, 88, 17);
      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`AGTRON ~${agtronGround}`, sx, sy - 36);
    } else {
      // Grind Uniformity: connected-component particle size extraction on central region
      const rx0 = Math.round(w * 0.1);
      const ry0 = Math.round(h * 0.1);
      const rw = Math.round(w * 0.8);
      const rh = Math.round(h * 0.8);

      // Compute paper background luminance (85th percentile)
      const lumas: number[] = [];
      for (let y = ry0; y < ry0 + rh; y += 2) {
        for (let x = rx0; x < rx0 + rw; x += 2) {
          const idx = (y * w + x) * 4;
          lumas.push(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
        }
      }
      lumas.sort((a, b) => a - b);
      const bgLuma = lumas[Math.floor(lumas.length * 0.85)] || 225;
      const threshold = Math.max(45, bgLuma - 52);

      const visited = new Uint8Array(rw * rh);
      const umPerPx = (frameWidthMm * 1000) / Math.max(1, rw);
      const diameters: number[] = [];

      const queueX = new Int32Array(rw * rh);
      const queueY = new Int32Array(rw * rh);

      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          const flat = ly * rw + lx;
          if (visited[flat]) continue;
          const idx = ((ry0 + ly) * w + (rx0 + lx)) * 4;
          const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          if (luma >= threshold) continue;

          // Flood-fill dark coffee ground particle
          let head = 0;
          let tail = 0;
          visited[flat] = 1;
          queueX[tail] = lx;
          queueY[tail] = ly;
          tail++;
          let areaPx = 0;

          while (head < tail) {
            const cx = queueX[head];
            const cy = queueY[head];
            head++;
            areaPx++;
            const neighbors = [
              [cx + 1, cy],
              [cx - 1, cy],
              [cx, cy + 1],
              [cx, cy - 1],
            ];
            for (const [nx, ny] of neighbors) {
              if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
              const nFlat = ny * rw + nx;
              if (visited[nFlat]) continue;
              const nIdx = ((ry0 + ny) * w + (rx0 + nx)) * 4;
              const nLuma = 0.299 * data[nIdx] + 0.587 * data[nIdx + 1] + 0.114 * data[nIdx + 2];
              if (nLuma < threshold) {
                visited[nFlat] = 1;
                queueX[tail] = nx;
                queueY[tail] = ny;
                tail++;
              }
            }
          }

          if (areaPx >= 1 && areaPx <= 900) {
            const equivDiamPx = 2 * Math.sqrt(areaPx / Math.PI);
            const um = equivDiamPx * umPerPx;
            if (um >= 80 && um <= 2200) {
              diameters.push(um);
            }
          }
        }
      }

      // Draw analysis bounding box on canvas
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(rx0, ry0, rw, rh);
      ctx.setLineDash([]);

      const targetCfg = BREW_TARGET_RANGES[brewTarget];
      if (diameters.length < 5) {
        setGrindResult({
          particleCount: diameters.length,
          finesPct: 0,
          targetPct: 0,
          bouldersPct: 0,
          medianUm: 0,
          uniformityScore: 0,
          bins: [],
          verdictVi: 'Chưa nhận diện đủ hạt cà phê trên nền giấy trắng. Hãy rải mỏng bột cà phê lên giấy A4 trắng sáng và chụp thẳng góc.',
          verdictEn: 'Too few particles detected on white paper. Spread grounds thinly on bright white paper and shoot top-down.',
        });
        return;
      }

      diameters.sort((a, b) => a - b);
      const total = diameters.length;
      const medianUm = Math.round(diameters[Math.floor(total / 2)]);
      const fines = diameters.filter((d) => d < 250).length;
      const inTarget = diameters.filter((d) => d >= targetCfg.minUm && d <= targetCfg.maxUm).length;
      const boulders = diameters.filter((d) => d > 1050).length;

      const finesPct = Number(((fines / total) * 100).toFixed(1));
      const targetPct = Number(((inTarget / total) * 100).toFixed(1));
      const bouldersPct = Number(((boulders / total) * 100).toFixed(1));

      const q25 = diameters[Math.floor(total * 0.25)];
      const q75 = diameters[Math.floor(total * 0.75)];
      const iqrRatio = (q75 - q25) / Math.max(1, medianUm);
      const uniformityScore = Math.round(Math.min(99, Math.max(25, 100 - iqrRatio * 48 - finesPct * 0.45)));

      const binDefs: Array<{ label: string; minUm: number; maxUm: number }> = [
        { label: '<200', minUm: 0, maxUm: 200 },
        { label: '200–400', minUm: 200, maxUm: 400 },
        { label: '400–600', minUm: 400, maxUm: 600 },
        { label: '600–800', minUm: 600, maxUm: 800 },
        { label: '800–1000', minUm: 800, maxUm: 1000 },
        { label: '1000–1300', minUm: 1000, maxUm: 1300 },
        { label: '>1300', minUm: 1300, maxUm: 9999 },
      ];
      const bins: GrindBin[] = binDefs.map((b) => {
        const cnt = diameters.filter((d) => d >= b.minUm && d < b.maxUm).length;
        return { ...b, pct: Number(((cnt / total) * 100).toFixed(1)) };
      });

      const verdictVi =
        uniformityScore >= 78
          ? `Độ đồng đều tuyệt vời (${uniformityScore}/100). Lưỡi dao sắc, ít bụi mịn — chiết xuất rất sạch vị.`
          : finesPct > 22
            ? `Tỷ lệ bột mịn Fines cao (${finesPct}%) — dễ gây nghẽn dòng và đắng chát. Nên rây bớt mịn hoặc kiểm tra độ đồng tâm lưỡi dao.`
            : bouldersPct > 20
              ? `Hạt thô Boulders nhiều (${bouldersPct}%) — dễ gây chiết xuất thiếu (chua loãng). Nên chỉnh máy xay mịn hơn 1–2 nấc.`
              : `Phân bổ cỡ xay khá ổn định (Trung vị ${medianUm}µm). Tinh chỉnh ±1 nấc theo mục tiêu ${targetCfg.labelVi}.`;

      const verdictEn =
        uniformityScore >= 78
          ? `Excellent grind uniformity (${uniformityScore}/100). Sharp burrs and low fines yield a clean cup.`
          : finesPct > 22
            ? `High fines ratio (${finesPct}%) risks choking flow and bitterness. Consider sifting or checking burr alignment.`
            : bouldersPct > 20
              ? `Too many boulders (${bouldersPct}%) may cause under-extraction. Dial 1–2 clicks finer.`
              : `Solid distribution (Median ${medianUm}µm). Fine-tune ±1 click for ${targetCfg.labelEn}.`;

      setGrindResult({
        particleCount: total,
        finesPct,
        targetPct,
        bouldersPct,
        medianUm,
        uniformityScore,
        bins,
        verdictVi,
        verdictEn,
      });
    }
  }, [brewTarget, frameWidthMm, mode, samplePt, whiteBalanceEnabled, whitePt]);

  // Generate realistic synthetic calibration sample on canvas so users can test instantly
  const loadDemoSample = useCallback(
    (preset: 'medium_roast' | 'light_roast' | 'v60_grind') => {
      const off = document.createElement('canvas');
      off.width = 640;
      off.height = 420;
      const ctx = off.getContext('2d');
      if (!ctx) return;

      if (preset === 'v60_grind') {
        setMode('grind');
        setBrewTarget('v60');
        setFrameWidthMm(60);
        // Clean white calibration paper with realistic scattered coffee grounds
        ctx.fillStyle = '#F5F4F0';
        ctx.fillRect(0, 0, 640, 420);
        let seed = 4219;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 420; i++) {
          const px = 85 + rand() * 470;
          const py = 55 + rand() * 310;
          const bucket = rand();
          const radius = bucket < 0.14 ? 1.1 + rand() * 0.9 : bucket < 0.86 ? 2.4 + rand() * 2.1 : 4.8 + rand() * 2.5;
          ctx.fillStyle = `rgb(${55 + Math.floor(rand() * 35)}, ${34 + Math.floor(rand() * 22)}, ${20 + Math.floor(rand() * 14)})`;
          ctx.beginPath();
          ctx.ellipse(px, py, radius, radius * (0.7 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        setImageLabel(isVi ? 'Mẫu chuẩn: Bột xay V60 Medium-Fine trên giấy A4' : 'Sample: V60 Medium-Fine Grounds on A4');
      } else {
        setMode('agtron');
        // White paper background + roasted coffee bed
        ctx.fillStyle = '#EFECE6';
        ctx.fillRect(0, 0, 640, 420);
        const base = preset === 'light_roast' ? [116, 75, 48] : [76, 46, 30];
        ctx.fillStyle = `rgb(${base[0]}, ${base[1]}, ${base[2]})`;
        ctx.beginPath();
        ctx.arc(330, 225, 145, 0, Math.PI * 2);
        ctx.fill();
        let seed = preset === 'light_roast' ? 911 : 733;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 650; i++) {
          const ang = rand() * Math.PI * 2;
          const dist = Math.sqrt(rand()) * 138;
          const bx = 330 + Math.cos(ang) * dist;
          const by = 225 + Math.sin(ang) * dist;
          const delta = Math.floor((rand() - 0.5) * 24);
          ctx.fillStyle = `rgb(${Math.max(20, base[0] + delta)}, ${Math.max(12, base[1] + Math.floor(delta * 0.7))}, ${Math.max(8, base[2] + Math.floor(delta * 0.5))})`;
          ctx.beginPath();
          ctx.ellipse(bx, by, 7, 4.5, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        setSamplePt({ x: 0.52, y: 0.54 });
        setWhitePt({ x: 0.14, y: 0.18 });
        setImageLabel(
          preset === 'light_roast'
            ? isVi
              ? 'Mẫu chuẩn: Arabica Cầu Đất Rang Sáng (City Light)'
              : 'Sample: Cau Dat Arabica Light Roast'
            : isVi
              ? 'Mẫu chuẩn: ROAR Espresso Blend Rang Vừa (Full City)'
              : 'Sample: ROAR Espresso Medium Roast'
        );
      }

      sourceImgRef.current = off;
      setImageLoaded(true);
    },
    [isVi]
  );

  useEffect(() => {
    loadDemoSample('medium_roast');
  }, [loadDemoSample]);

  useEffect(() => {
    if (imageLoaded) {
      drawCanvasAndAnalyze();
    }
  }, [imageLoaded, drawCanvasAndAnalyze]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(isVi ? 'Vui lòng chọn tệp ảnh JPG/PNG.' : 'Please select an image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        sourceImgRef.current = img;
        setImageLabel(file.name);
        setImageLoaded(true);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'agtron' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = Math.min(0.95, Math.max(0.05, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.95, Math.max(0.05, (e.clientY - rect.top) / rect.height));
    if (pickTarget === 'white') {
      setWhitePt({ x: nx, y: ny });
    } else {
      setSamplePt({ x: nx, y: ny });
    }
  };

  const handleDownloadReport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement('canvas');
    out.width = 960;
    out.height = 680;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0E1714';
    ctx.fillRect(0, 0, 960, 680);
    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('ROAR COFFEE LAB · OPTICAL ROAST & GRIND REPORT', 36, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(
      mode === 'agtron'
        ? `Agtron Ground ~${agtronResult?.agtronGround ?? '--'} · ${agtronResult?.roastLevelVi ?? ''}`
        : `Độ đồng đều xay ${grindResult?.uniformityScore ?? '--'}/100 · Trung vị ${grindResult?.medianUm ?? '--'}µm`,
      36,
      82
    );

    ctx.drawImage(canvas, 36, 108, 600, 394);
    ctx.fillStyle = '#16221D';
    ctx.fillRect(660, 108, 264, 394);
    ctx.strokeStyle = '#2C4238';
    ctx.strokeRect(660, 108, 264, 394);

    ctx.fillStyle = '#E5E7EB';
    ctx.font = '14px sans-serif';
    if (mode === 'agtron' && agtronResult) {
      const lines = [
        `Agtron Ground: ${agtronResult.agtronGround}`,
        `Agtron Whole: ${agtronResult.agtronWhole}`,
        `CIELAB L*: ${agtronResult.labL}`,
        `CIELAB a*: ${agtronResult.labA}`,
        `CIELAB b*: ${agtronResult.labB}`,
        `White Balance: ${whiteBalanceEnabled ? 'Calibrated' : 'Raw'}`,
        `Sample: ${imageLabel.slice(0, 26)}`,
      ];
      lines.forEach((ln, i) => ctx.fillText(ln, 680, 152 + i * 34));
    } else if (grindResult) {
      const lines = [
        `Hạt phân tích: ${grindResult.particleCount}`,
        `Trung vị: ${grindResult.medianUm} µm`,
        `Fines (<250µm): ${grindResult.finesPct}%`,
        `Đạt chuẩn: ${grindResult.targetPct}%`,
        `Boulders (>1050µm): ${grindResult.bouldersPct}%`,
        `Uniformity: ${grindResult.uniformityScore}/100`,
        `Mục tiêu: ${BREW_TARGET_RANGES[brewTarget].labelVi}`,
      ];
      lines.forEach((ln, i) => ctx.fillText(ln, 680, 152 + i * 34));
    }

    ctx.fillStyle = '#9CA3AF';
    ctx.font = '13px sans-serif';
    ctx.fillText(`roarcoffee.vn/do-mau-hat-rang · ${new Date().toLocaleString('vi-VN')}`, 36, 646);

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `roar-${mode}-report-${Date.now().toString().slice(-5)}.png`;
    a.click();
    showToast(isVi ? 'Đã tải ảnh báo cáo Lab PNG!' : 'Lab PNG report downloaded!');
  };

  const maxBinPct = useMemo(
    () => Math.max(10, ...(grindResult?.bins.map((b) => b.pct) || [10])),
    [grindResult]
  );

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#1A1614] dark:text-[#F4EFE6] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4DDD0] dark:border-[#2C4238]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              ROAR OPTICAL COFFEE LAB · CIELAB & PARTICLE VISION
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              {isVi ? 'Đo Màu Hạt Rang Agtron & Độ Đồng Đều Cỡ Xay' : 'Agtron Roast Color & Grind Uniformity Lab'}
            </h1>
            <p className="mt-2 text-sm text-[#5A534B] dark:text-[#A9B8B0] max-w-2xl">
              {isVi
                ? 'Phân tích quang học trực tiếp ngay trên trình duyệt: hiệu chuẩn cân bằng trắng để đo chỉ số Agtron (25–95) hoặc rải bột lên giấy trắng để đo biểu đồ hạt mịn Fines / Boulders theo chuẩn micron.'
                : 'Client-side optical coffee analysis: white-balance calibrated Agtron roast score (25–95) and micron grind particle distribution histogram.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {isVi ? 'Tải ảnh hạt / bột' : 'Upload Photo'}
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm font-semibold whitespace-nowrap hover:border-[#00552B] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {isVi ? 'Xuất PNG Lab' : 'Export PNG'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-[#E4DDD0] dark:border-[#2C4238] bg-white dark:bg-[#16221D] p-1">
            <button
              type="button"
              onClick={() => setMode('agtron')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'agtron'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#5A534B] dark:text-[#A9B8B0] hover:text-[#1A1614] dark:hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              {isVi ? '1. Đo Màu Rang Agtron (25–95)' : '1. Agtron Roast Color'}
            </button>
            <button
              type="button"
              onClick={() => setMode('grind')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'grind'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#5A534B] dark:text-[#A9B8B0] hover:text-[#1A1614] dark:hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4" />
              {isVi ? '2. Phân Tích Độ Đồng Đều Cỡ Xay (µm)' : '2. Grind Uniformity (µm)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#6B6258] dark:text-[#9AA8A0] font-medium">
              {isVi ? 'Thử nhanh mẫu chuẩn:' : 'Quick test samples:'}
            </span>
            <button
              type="button"
              onClick={() => loadDemoSample('light_roast')}
              className="px-3 py-1.5 rounded-md border border-[#E4DDD0] dark:border-[#2C4238] bg-white dark:bg-[#16221D] hover:border-[#C6A667] font-medium whitespace-nowrap cursor-pointer"
            >
              {isVi ? 'Rang Sáng Cầu Đất' : 'Light Roast'}
            </button>
            <button
              type="button"
              onClick={() => loadDemoSample('medium_roast')}
              className="px-3 py-1.5 rounded-md border border-[#E4DDD0] dark:border-[#2C4238] bg-white dark:bg-[#16221D] hover:border-[#C6A667] font-medium whitespace-nowrap cursor-pointer"
            >
              {isVi ? 'Rang Vừa Espresso' : 'Medium Roast'}
            </button>
            <button
              type="button"
              onClick={() => loadDemoSample('v60_grind')}
              className="px-3 py-1.5 rounded-md border border-[#E4DDD0] dark:border-[#2C4238] bg-white dark:bg-[#16221D] hover:border-[#C6A667] font-medium whitespace-nowrap cursor-pointer"
            >
              {isVi ? 'Bột Xay V60 trên giấy A4' : 'V60 Grounds Sample'}
            </button>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Optical Canvas */}
          <div className="lg:col-span-7 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Camera className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{imageLabel || (isVi ? 'Khung phân tích quang học' : 'Optical Canvas')}</span>
              </div>
              {mode === 'agtron' ? (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPickTarget('sample')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer whitespace-nowrap ${
                      pickTarget === 'sample'
                        ? 'border-[#C6A667] bg-[#C6A667]/15 text-[#7A5B1F] dark:text-[#FDE68A] font-semibold'
                        : 'border-[#E4DDD0] dark:border-[#2C4238]'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {isVi ? 'Chấm điểm hạt rang' : 'Pick Roast Spot'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickTarget('white')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer whitespace-nowrap ${
                      pickTarget === 'white'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold'
                        : 'border-[#E4DDD0] dark:border-[#2C4238]'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    {isVi ? 'Chấm giấy trắng (WB)' : 'Pick White Ref'}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#6B6258] dark:text-[#9AA8A0]">{isVi ? 'Khổ vùng chụp (mm):' : 'Frame width (mm):'}</span>
                  <input
                    type="number"
                    min={20}
                    max={210}
                    value={frameWidthMm}
                    onChange={(e) => setFrameWidthMm(Math.max(20, Math.min(210, Number(e.target.value) || 60)))}
                    className="w-16 px-2 py-1 rounded border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent font-mono tabular-nums text-right"
                  />
                </div>
              )}
            </div>

            <div className="relative rounded-lg overflow-hidden border border-[#E4DDD0] dark:border-[#2C4238] bg-[#111916]">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className={`w-full h-auto block ${mode === 'agtron' ? 'cursor-crosshair' : 'cursor-default'}`}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B6258] dark:text-[#9AA8A0]">
              <div className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 text-[#00552B] dark:text-[#C6A667]" />
                <span>
                  {mode === 'agtron'
                    ? isVi
                      ? 'Mẹo chuẩn xác: Đặt hạt/bột rang lên tờ giấy A4 trắng dưới ánh sáng trắng đều, chấm điểm WHITE REF vào giấy rồi chấm điểm hạt rang.'
                      : 'Tip: Place roasted beans/grounds on white A4 paper under even light, tap WHITE REF on the paper, then tap the coffee bed.'
                    : isVi
                      ? 'Mẹo chuẩn xác: Rải 1 nhúm bột cà phê thưa (không chồng lớp) trên giấy trắng và đo chiều ngang khung hình (mm) để tính micron chính xác.'
                      : 'Tip: Spread a single sparse layer of coffee grounds on white paper and enter the horizontal frame width in mm.'}
                </span>
              </div>
              {mode === 'agtron' && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer shrink-0 font-medium text-[#1A1614] dark:text-[#F4EFE6]">
                  <input
                    type="checkbox"
                    checked={whiteBalanceEnabled}
                    onChange={(e) => setWhiteBalanceEnabled(e.target.checked)}
                    className="accent-[#00552B]"
                  />
                  {isVi ? 'Bật hiệu chuẩn White Balance' : 'Enable White Balance'}
                </label>
              )}
            </div>
          </div>

          {/* Right: Measurements & Lab Results */}
          <div className="lg:col-span-5 space-y-5">
            {mode === 'agtron' && agtronResult ? (
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#6B6258] dark:text-[#9AA8A0]">
                      {isVi ? 'CHỈ SỐ AGTRON GOURMET (BỘT XAY)' : 'AGTRON GOURMET SCALE (GROUND)'}
                    </p>
                    <div className="mt-1 flex items-baseline gap-3">
                      <span className="text-5xl font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                        {agtronResult.agtronGround}
                      </span>
                      <span className="text-sm text-[#6B6258] dark:text-[#9AA8A0] font-mono tabular-nums">
                        {isVi ? `Nguyên hạt ~${agtronResult.agtronWhole}` : `Whole ~${agtronResult.agtronWhole}`}
                      </span>
                    </div>
                    <p className="mt-1.5 text-base font-bold">
                      {isVi ? agtronResult.roastLevelVi : agtronResult.roastLevelEn}
                    </p>
                  </div>
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div
                      className="w-14 h-14 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238]"
                      style={{ backgroundColor: agtronResult.rgbHex }}
                    />
                    <span className="text-[11px] font-mono text-[#6B6258] dark:text-[#9AA8A0]">
                      {agtronResult.rgbHex.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Agtron Spectrum Scale */}
                <div>
                  <div className="flex justify-between text-[11px] font-mono text-[#6B6258] dark:text-[#9AA8A0] mb-1">
                    <span>25 Dark</span>
                    <span>45 Full City</span>
                    <span>65 Medium</span>
                    <span>95 Light</span>
                  </div>
                  <div className="relative h-4 rounded-md overflow-hidden bg-gradient-to-r from-[#23150E] via-[#59331E] to-[#B07A4A]">
                    <div
                      className="absolute top-0 bottom-0 w-1 bg-white shadow"
                      style={{ left: `${((agtronResult.agtronGround - 25) / 70) * 100}%` }}
                    />
                  </div>
                </div>

                {/* CIELAB Telemetry Row */}
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E4DDD0] dark:border-[#2C4238]">
                  <div>
                    <div className="text-[11px] text-[#6B6258] dark:text-[#9AA8A0]">CIELAB L*</div>
                    <div className="text-lg font-bold font-mono tabular-nums">{agtronResult.labL}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#6B6258] dark:text-[#9AA8A0]">CIELAB a*</div>
                    <div className="text-lg font-bold font-mono tabular-nums">{agtronResult.labA}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#6B6258] dark:text-[#9AA8A0]">CIELAB b*</div>
                    <div className="text-lg font-bold font-mono tabular-nums">{agtronResult.labB}</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238] text-sm leading-relaxed">
                  <div className="font-semibold text-[#00552B] dark:text-[#C6A667] mb-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {isVi ? 'Khuyến nghị pha chế & hiệu chỉnh rang' : 'Brewing & Roast Recommendation'}
                  </div>
                  <p className="text-[#4A433C] dark:text-[#C8D3CD]">
                    {isVi ? agtronResult.recommendationVi : agtronResult.recommendationEn}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  <Link
                    to={localePath('/phan-tich-bieu-do-rang')}
                    className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    {isVi ? 'Mở Phân tích biểu đồ RoR →' : 'Open RoR Curve Analyzer →'}
                  </Link>
                  <span className="text-[#C8BFA8]">·</span>
                  <Link
                    to={localePath('/dong-ho-pha-che')}
                    className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    {isVi ? 'Pha thử với Đồng Hồ Pha Chế →' : 'Test in Brew Timer →'}
                  </Link>
                </div>
              </div>
            ) : mode === 'grind' && grindResult ? (
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#6B6258] dark:text-[#9AA8A0]">
                      {isVi ? 'CHỈ SỐ ĐỒNG ĐỀU CỠ XAY' : 'GRIND UNIFORMITY INDEX'}
                    </p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-4xl font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                        {grindResult.uniformityScore}/100
                      </span>
                      <span className="text-sm font-mono tabular-nums text-[#6B6258] dark:text-[#9AA8A0]">
                        · {isVi ? 'Trung vị' : 'Median'} {grindResult.medianUm}µm
                      </span>
                    </div>
                  </div>
                  <select
                    value={brewTarget}
                    onChange={(e) => setBrewTarget(e.target.value as BrewTarget)}
                    className="px-3 py-1.5 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-[#F8F5EF] dark:bg-[#0E1714] text-xs font-semibold"
                  >
                    {(Object.keys(BREW_TARGET_RANGES) as BrewTarget[]).map((k) => (
                      <option key={k} value={k}>
                        {isVi ? BREW_TARGET_RANGES[k].labelVi : BREW_TARGET_RANGES[k].labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3 Key Fractions */}
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E4DDD0] dark:border-[#2C4238]">
                  <div>
                    <div className="text-[11px] text-[#6B6258] dark:text-[#9AA8A0]">Fines (&lt;250µm)</div>
                    <div className={`text-xl font-bold font-mono tabular-nums ${grindResult.finesPct > 22 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                      {grindResult.finesPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#6B6258] dark:text-[#9AA8A0]">
                      {isVi ? 'Đạt chuẩn' : 'In Target'}
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#00552B] dark:text-emerald-400">
                      {grindResult.targetPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#6B6258] dark:text-[#9AA8A0]">Boulders (&gt;1050µm)</div>
                    <div className={`text-xl font-bold font-mono tabular-nums ${grindResult.bouldersPct > 20 ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                      {grindResult.bouldersPct}%
                    </div>
                  </div>
                </div>

                {/* Micron Histogram */}
                {grindResult.bins.length > 0 && (
                  <div className="pt-2">
                    <div className="flex items-center justify-between text-xs text-[#6B6258] dark:text-[#9AA8A0] mb-2">
                      <span>{isVi ? 'Phổ phân bổ kích thước hạt (µm)' : 'Particle Size Distribution (µm)'}</span>
                      <span className="font-mono tabular-nums">{grindResult.particleCount} particles</span>
                    </div>
                    <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 px-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238]">
                      {grindResult.bins.map((bin) => {
                        const heightPct = Math.max(4, (bin.pct / maxBinPct) * 100);
                        const isTarget =
                          bin.minUm >= BREW_TARGET_RANGES[brewTarget].minUm - 150 &&
                          bin.maxUm <= BREW_TARGET_RANGES[brewTarget].maxUm + 200;
                        return (
                          <div key={bin.label} className="flex flex-col items-center h-full justify-end gap-1">
                            <span className="text-[10px] font-mono tabular-nums text-[#6B6258] dark:text-[#9AA8A0]">
                              {bin.pct}%
                            </span>
                            <div
                              className={`w-full rounded-t ${
                                isTarget ? 'bg-[#00552B] dark:bg-[#C6A667]' : 'bg-[#B9AFA0] dark:bg-[#3A5247]'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[9px] font-mono text-[#6B6258] dark:text-[#9AA8A0] truncate max-w-full">
                              {bin.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="p-3.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238] text-sm leading-relaxed">
                  <div className="font-semibold text-[#00552B] dark:text-[#C6A667] mb-1">
                    {isVi ? 'Chẩn đoán lưỡi dao & chiết xuất' : 'Burr & Extraction Diagnosis'}
                  </div>
                  <p className="text-[#4A433C] dark:text-[#C8D3CD]">
                    {isVi ? grindResult.verdictVi : grindResult.verdictEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => drawCanvasAndAnalyze()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isVi ? 'Chạy phân tích lại' : 'Re-run Particle Analysis'}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default RoastColorGrindLabPage;
