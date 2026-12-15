import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ScanEye,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type FocusMode = 'espresso_puck' | 'crema_cup' | 'v60_phin_bed' | 'grind_beans';

interface VisionDiagnosis {
  subjectRecognized: string;
  extractionScore: number;
  verdictLabel: string;
  visualFindings: string[];
  priorityFix: string;
  adjustments: {
    grind: string;
    temperature: string;
    doseRatio: string;
    technique: string;
  };
  roarBeanPairing: string;
}

const FOCUS_MODES: Array<{ id: FocusMode; labelVi: string; labelEn: string; hintVi: string; hintEn: string }> = [
  {
    id: 'espresso_puck',
    labelVi: 'Bánh Bã Espresso (Puck)',
    labelEn: 'Espresso Puck',
    hintVi: 'Chụp mặt bánh bã vừa gõ ra để phát hiện rãnh channeling, nén nghiêng hoặc ướt nhão.',
    hintEn: 'Capture the knocked-out puck to detect channeling pinholes, slanted tamp, or soupy beds.',
  },
  {
    id: 'crema_cup',
    labelVi: 'Lớp Crema / Ly Cà Phê',
    labelEn: 'Crema & Brew Cup',
    hintVi: 'Chụp cận lớp crema hổ phách hoặc màu cốt cà phê để đánh giá mức chiết xuất.',
    hintEn: 'Capture crema color and tiger-striping to diagnose extraction balance.',
  },
  {
    id: 'v60_phin_bed',
    labelVi: 'Đáy Phễu V60 / Phin',
    labelEn: 'V60 / Phin Bed',
    hintVi: 'Chụp đáy bã sau khi rút hết nước để kiểm tra bột cám, bít lọc và độ phẳng.',
    hintEn: 'Photo of spent filter bed to spot muddy fines, high walls, or uneven pouring.',
  },
  {
    id: 'grind_beans',
    labelVi: 'Bột Xay / Hạt Rang',
    labelEn: 'Grind / Roasted Beans',
    hintVi: 'Chụp bột vừa xay trên giấy trắng hoặc hạt rang để kiểm tra độ đồng đều & mức rang.',
    hintEn: 'Photo of ground coffee on white paper or roasted beans to evaluate uniformity & roast.',
  },
];

async function resizeImageToJpegBase64(file: File, maxDim = 1024): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas_unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ dataUrl, base64, mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('image_load_failed'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('file_read_failed'));
    reader.readAsDataURL(file);
  });
}

export const BaristaVisionScanner: React.FC = () => {
  const { lang, t } = useI18n();
  const isVi = lang === 'vi';
  const { showToast } = useStore();

  const [focusMode, setFocusMode] = useState<FocusMode>('espresso_puck');
  const [notes, setNotes] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<VisionDiagnosis | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const activeFocus = FOCUS_MODES.find((f) => f.id === focusMode) || FOCUS_MODES[0];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setResult(null);
    try {
      const processed = await resizeImageToJpegBase64(file, 1024);
      setPreviewUrl(processed.dataUrl);
      setImageBase64(processed.base64);
      setMimeType(processed.mimeType);
    } catch {
      setErrorMsg(t('Không đọc được tệp ảnh này, vui lòng chọn ảnh JPG/PNG khác.', 'Could not read image file. Please try JPG/PNG.'));
    }
    e.target.value = '';
  };

  const handleAnalyze = async () => {
    if (!imageBase64) {
      showToast(t('Vui lòng chụp hoặc tải lên 1 tấm ảnh trước nhé.', 'Please upload or capture a photo first.'));
      return;
    }
    setAnalyzing(true);
    setErrorMsg('');
    setResult(null);
    try {
      const res = await fetch('/api/barista-vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          focusMode,
          notes: notes.trim(),
          lang: isVi ? 'vi' : 'en',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.diagnosis) {
        setErrorMsg(data?.error || t('Không thể phân tích ảnh lúc này.', 'Unable to analyze image right now.'));
        return;
      }
      setResult(data.diagnosis);
    } catch {
      setErrorMsg(t('Lỗi kết nối máy chủ phân tích AI.', 'Connection error calling AI Vision scanner.'));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCopyDiagnosis = () => {
    if (!result) return;
    const text = [
      `📸 ROAR BARISTA VISION AI — ${result.verdictLabel} (${result.extractionScore}/100)`,
      `• Nhận diện: ${result.subjectRecognized}`,
      `• Ưu tiên chỉnh: ${result.priorityFix}`,
      `• Cỡ xay: ${result.adjustments.grind}`,
      `• Nhiệt độ: ${result.adjustments.temperature}`,
      `• Lượng bột/Tỷ lệ: ${result.adjustments.doseRatio}`,
      `• Thao tác: ${result.adjustments.technique}`,
    ].join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    showToast(t('Đã chép kết quả chẩn đoán hình ảnh!', 'Copied AI vision diagnosis!'));
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT: Photo Capture / Upload & Focus Mode */}
      <div className="lg:col-span-5 p-6 sm:p-8 space-y-5 border-b lg:border-b-0 lg:border-r border-[#202020]/10 dark:border-white/10">
        <div className="space-y-1.5">
          <p className="text-xs font-mono font-semibold uppercase tracking-[0.15em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <ScanEye className="w-3.5 h-3.5" />
            <span>{t('Barista Vision AI · Chẩn Đoán Ảnh Pha Chế', 'Barista Vision AI · Extraction Photo Scanner')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Chụp Bánh Bã, Lớp Crema Hoặc Bột Xay Để AI Bắt Bệnh Chiết Xuất', 'Snap Your Puck, Crema, or Grounds for Instant AI Diagnosis')}
          </h2>
        </div>

        {/* 4 Focus Modes */}
        <div className="space-y-2">
          <span className="text-xs font-semibold block">01. {t('Chọn đối tượng bạn chụp', 'What are you scanning?')}</span>
          <div className="grid grid-cols-2 gap-2">
            {FOCUS_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setFocusMode(m.id)}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold text-left cursor-pointer transition-colors ${
                  focusMode === m.id
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]'
                }`}
              >
                {isVi ? m.labelVi : m.labelEn}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {isVi ? activeFocus.hintVi : activeFocus.hintEn}
          </p>
        </div>

        {/* Photo Drop / Camera Area */}
        <div className="space-y-2.5">
          <span className="text-xs font-semibold block">02. {t('Tải ảnh hoặc chụp trực tiếp', 'Upload or capture photo')}</span>
          <div className="rounded-xl border-2 border-dashed border-[#00552B]/30 dark:border-[#C6A667]/35 bg-[#FAF7F0] dark:bg-[#0E1512] p-4 text-center space-y-3">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview"
                className="w-full max-h-[240px] object-contain rounded-lg mx-auto bg-black/5"
              />
            ) : (
              <div className="py-6 space-y-1.5">
                <Camera className="w-8 h-8 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                <p className="text-xs font-semibold">{t('Chưa có ảnh — chụp rõ dưới ánh sáng tốt', 'No photo yet — capture in clear lighting')}</p>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{t('Chụp ảnh ngay', 'Take Photo')}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-lg border border-[#202020]/20 dark:border-white/20 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t('Chọn từ thư viện', 'Upload Image')}</span>
              </button>
            </div>
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </div>
        </div>

        {/* Optional Notes */}
        <div className="space-y-1.5 text-xs">
          <label className="block font-semibold">03. {t('Ghi chú thêm (tùy chọn: thời gian chảy, vị cảm nhận...)', 'Optional notes (shot time, taste...)')}</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('VD: 18g bột ra 36g trong 19 giây, hơi chua gắt...', 'e.g., 18g in, 36g out in 19s, tastes sharp...')}
            className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
          />
        </div>

        <button
          type="button"
          disabled={analyzing || !imageBase64}
          onClick={handleAnalyze}
          className="w-full py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#C6A667]" />}
          <span>{analyzing ? t('AI Barista đang soi ảnh chuẩn SCA...', 'AI Barista Scanning Photo...') : t('Phân Tích Ảnh Chiết Xuất Ngay', 'Run AI Extraction Analysis')}</span>
        </button>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* RIGHT: Structured SCA AI Diagnosis Report */}
      <div className="lg:col-span-7 p-6 sm:p-8 bg-[#FAF7F0]/70 dark:bg-[#0E1512]/70 flex flex-col justify-between gap-6">
        {!result ? (
          <div className="my-auto py-12 text-center space-y-3 max-w-md mx-auto">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 flex items-center justify-center text-[#00552B] dark:text-[#C6A667]">
              <ScanEye className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Sẵn sàng soi chi tiết ly cà phê của bạn', 'Ready to Inspect Your Extraction')}
            </h3>
            <p className="text-xs sm:text-sm text-[#202020]/65 dark:text-[#F1EFEA]/70 leading-relaxed">
              {t(
                'Tải lên ảnh bánh bã espresso, lớp crema, đáy phễu V60/Phin hoặc bột xay — ROAR Barista Vision AI sẽ chấm điểm trực quan, chỉ ra lỗi channeling / độ mịn và đề xuất 4 thông số chỉnh cho ly sau.',
                'Upload your espresso puck, crema, filter bed, or ground coffee — ROAR Barista Vision AI scores visual extraction quality and delivers 4 exact adjustments for your next cup.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#202020]/10 dark:border-white/10">
              <div className="space-y-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] block">
                  {result.subjectRecognized}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {result.verdictLabel}
                </h3>
              </div>
              <div className="px-4 py-2 rounded-xl bg-[#003D25] text-[#F8F5EF] text-center">
                <span className="text-[10px] font-mono uppercase text-[#C6A667] block">VISUAL SCORE</span>
                <span className="text-2xl font-mono font-extrabold tabular-nums">{result.extractionScore}/100</span>
              </div>
            </div>

            {/* Priority Fix */}
            <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/35 p-4 space-y-1">
              <span className="text-[11px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">
                01. {t('Bước chỉnh ưu tiên cao nhất', 'Single Highest-Impact Fix')}
              </span>
              <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] leading-relaxed">
                {result.priorityFix}
              </p>
            </div>

            {/* Visual Findings */}
            {result.visualFindings.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  02. {t('Dấu hiệu quan sát thấy trong ảnh', 'Visual Clues Detected')}
                </h4>
                <ul className="space-y-1.5">
                  {result.visualFindings.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85">
                      <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 4-Card Adjustment Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">{t('Cỡ xay (Grind)', 'Grind Size')}</span>
                <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{result.adjustments.grind}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">{t('Nhiệt độ nước', 'Water Temp')}</span>
                <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{result.adjustments.temperature}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">{t('Lượng bột & Tỷ lệ', 'Dose & Ratio')}</span>
                <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{result.adjustments.doseRatio}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">{t('Kỹ thuật thao tác', 'Technique')}</span>
                <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{result.adjustments.technique}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="opacity-60 block">{t('Gợi ý dòng hạt ROAR phù hợp', 'Suggested ROAR Pairing')}</span>
                <span className="font-bold text-[#00552B] dark:text-[#C6A667]">{result.roarBeanPairing}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyDiagnosis}
                className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] hover:border-[#00552B] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#00552B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('Đã chép kết quả', 'Copied') : t('Chép phiếu chẩn đoán', 'Copy Report')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
