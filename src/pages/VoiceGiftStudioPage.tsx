import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Copy,
  Download,
  Gift,
  Mic,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Share2,
  Square,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type GiftTheme = 'emerald' | 'gold' | 'espresso';

interface VoiceGiftPayload {
  gift_code: string;
  sender_name: string;
  recipient_name: string;
  occasion: string;
  message: string;
  bean_title: string;
  theme_style: GiftTheme;
  audio_data_url: string;
  duration_sec: number;
  play_count: number;
  created_at: string;
}

const LOCAL_GIFTS_KEY = 'roar_voice_gifts_local_v1';

function readLocalGift(code: string): VoiceGiftPayload | null {
  try {
    const map = JSON.parse(localStorage.getItem(LOCAL_GIFTS_KEY) || '{}') as Record<string, VoiceGiftPayload>;
    return map[code.toUpperCase()] || null;
  } catch {
    return null;
  }
}

function saveLocalGift(gift: VoiceGiftPayload) {
  try {
    const map = JSON.parse(localStorage.getItem(LOCAL_GIFTS_KEY) || '{}') as Record<string, VoiceGiftPayload>;
    map[gift.gift_code.toUpperCase()] = gift;
    localStorage.setItem(LOCAL_GIFTS_KEY, JSON.stringify(map));
  } catch {
    // storage full
  }
}

// Create a short clean WAV chime blob as fallback if user has no mic connected
function createSampleGreetingWavDataUrl(): string {
  const sampleRate = 8000;
  const durationSec = 2.2;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const noteIdx = Math.min(notes.length - 1, Math.floor(t / 0.5));
    const localT = t - noteIdx * 0.5;
    const env = Math.exp(-localT * 4.5) * 0.35;
    const sample = Math.sin(2 * Math.PI * notes[noteIdx] * t) * env;
    view.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, Math.round(sample * 32767))), true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export function VoiceGiftStudioPage() {
  const { code } = useParams<{ code?: string }>();
  const { lang, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();
  const isVi = lang === 'vi';

  // Unboxing mode state (when `/voice-gift/:code` is visited)
  const [unboxGift, setUnboxGift] = useState<VoiceGiftPayload | null>(null);
  const [unboxLoading, setUnboxLoading] = useState(Boolean(code));
  const [unboxError, setUnboxError] = useState('');
  const [isPlayingUnbox, setIsPlayingUnbox] = useState(false);
  const unboxAudioRef = useRef<HTMLAudioElement | null>(null);

  // Studio Creator state
  const [senderName, setSenderName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [occasion, setOccasion] = useState('Quà Tặng Cà Phê Đặc Sản');
  const [message, setMessage] = useState('Chúc bạn mỗi sáng đều có một ly cà phê thật thơm và tràn đầy năng lượng!');
  const [beanTitle, setBeanTitle] = useState('ROAR Arabica Cầu Đất 250g');
  const [themeStyle, setThemeStyle] = useState<GiftTheme>('emerald');

  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string>('');
  const [audioLevel, setAudioLevel] = useState<number>(8);
  const [saving, setSaving] = useState(false);
  const [createdCode, setCreatedCode] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stickerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Fetch gift if viewing `/voice-gift/:code`
  useEffect(() => {
    if (!code) {
      setUnboxGift(null);
      setUnboxLoading(false);
      return;
    }
    let mounted = true;
    setUnboxLoading(true);
    setUnboxError('');
    (async () => {
      try {
        const res = await apiFetch(`/api/voice-gifts/${encodeURIComponent(code)}`);
        if (res.ok) {
          const data = await res.json();
          if (mounted && data.gift) {
            setUnboxGift(data.gift);
            setUnboxLoading(false);
            return;
          }
        }
      } catch {
        // try local fallback
      }
      const local = readLocalGift(code);
      if (mounted) {
        if (local) {
          setUnboxGift(local);
        } else {
          setUnboxError(isVi ? 'Không tìm thấy lời chúc giọng nói cho mã QR này.' : 'Voice greeting not found.');
        }
        setUnboxLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [apiFetch, code, isVi]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
    setAudioLevel(8);
  }, []);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        showToast(isVi ? 'Trình duyệt không hỗ trợ micro. Đã chèn nhạc chuông chúc mừng mẫu.' : 'Mic unavailable; sample chime loaded.');
        setAudioDataUrl(createSampleGreetingWavDataUrl());
        setRecordSec(3);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 48000 } : undefined);
      mediaRecorderRef.current = recorder;

      // Live audio level meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        const src = audioCtx.createMediaStreamSource(stream);
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);
        const pollLevel = () => {
          if (!streamRef.current) {
            void audioCtx.close();
            return;
          }
          analyser.getByteFrequencyData(dataArr);
          const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
          setAudioLevel(Math.min(100, Math.max(8, Math.round(avg * 1.4))));
          requestAnimationFrame(pollLevel);
        };
        requestAnimationFrame(pollLevel);
      } catch {
        // ignore visualizer failure
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setAudioDataUrl(String(reader.result || ''));
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setRecording(true);
      setRecordSec(0);
      setAudioDataUrl('');

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecordSec(elapsed);
        if (elapsed >= 30) {
          stopRecording();
        }
      }, 250);
    } catch {
      showToast(
        isVi
          ? 'Không truy cập được micro. Bạn có thể bấm "Dùng giai điệu chúc mừng mẫu" để thử ngay.'
          : 'Microphone blocked. Try the sample chime instead.'
      );
    }
  };

  const giftUrl = createdCode
    ? `${typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn'}/voice-gift/${createdCode}`
    : '';

  // Render printable Gift Bag Sticker Canvas whenever createdCode + QR updates
  useEffect(() => {
    if (!createdCode || !giftUrl) return;
    let active = true;
    QRCode.toDataURL(giftUrl, { width: 260, margin: 1, color: { dark: '#0E1714', light: '#FFFFFF' } })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [createdCode, giftUrl]);

  useEffect(() => {
    if (!createdCode || !qrDataUrl || !stickerCanvasRef.current) return;
    const canvas = stickerCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 600;
    canvas.height = 840;

    const bg = themeStyle === 'emerald' ? '#004A26' : themeStyle === 'gold' ? '#F8F2E4' : '#14110F';
    const fg = themeStyle === 'gold' ? '#1A1614' : '#F8F5EF';
    const accent = themeStyle === 'gold' ? '#00552B' : '#C6A667';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 600, 840);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, 556, 796);

    ctx.fillStyle = accent;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROAR COFFEE VIETNAM · VOICE GIFT TAG', 300, 74);

    ctx.fillStyle = fg;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`Gửi tặng ${recipientName || 'Bạn'}`, 300, 134);

    ctx.font = '20px sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(occasion, 300, 174);

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(160, 215, 280, 280, 18);
      ctx.fill();
      ctx.drawImage(qrImg, 176, 231, 248, 248);

      ctx.fillStyle = fg;
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('QUÉT QR ĐỂ NGHE LỜI CHÚC GIỌNG NÓI', 300, 548);

      ctx.fillStyle = accent;
      ctx.font = 'bold 20px monospace';
      ctx.fillText(createdCode, 300, 588);

      ctx.fillStyle = fg;
      ctx.font = '19px sans-serif';
      ctx.fillText(`Từ: ${senderName || 'Người gửi'} · ${beanTitle.slice(0, 32)}`, 300, 650);

      ctx.fillStyle = themeStyle === 'gold' ? '#5A534B' : '#B6C2BC';
      ctx.font = '16px sans-serif';
      ctx.fillText('Dán tem này lên túi hạt rang mộc ROAR', 300, 765);
    };
    qrImg.src = qrDataUrl;
  }, [beanTitle, createdCode, occasion, qrDataUrl, recipientName, senderName, themeStyle]);

  const handleSaveVoiceGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !recipientName.trim()) {
      showToast(isVi ? 'Vui lòng nhập tên người gửi và người nhận.' : 'Please enter sender & recipient names.');
      return;
    }
    if (!audioDataUrl) {
      showToast(isVi ? 'Hãy ghi âm lời chúc (hoặc dùng giai điệu mẫu) trước khi tạo QR.' : 'Record a voice message first.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch('/api/voice-gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: senderName.trim(),
          recipientName: recipientName.trim(),
          occasion,
          message,
          beanTitle,
          themeStyle,
          audioDataUrl,
          durationSec: Math.max(1, recordSec || 3),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || (isVi ? 'Không thể tạo thiệp giọng nói.' : 'Save failed.'));
        setSaving(false);
        return;
      }
      const newCode = String(data.giftCode);
      setCreatedCode(newCode);
      saveLocalGift({
        gift_code: newCode,
        sender_name: senderName.trim(),
        recipient_name: recipientName.trim(),
        occasion,
        message,
        bean_title: beanTitle,
        theme_style: themeStyle,
        audio_data_url: audioDataUrl,
        duration_sec: Math.max(1, recordSec || 3),
        play_count: 0,
        created_at: new Date().toISOString(),
      });
      showToast(isVi ? `Đã tạo tem QR lời chúc ${newCode}!` : `Voice QR Gift ${newCode} created!`);
    } catch {
      const localCode = `VG-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
      setCreatedCode(localCode);
      saveLocalGift({
        gift_code: localCode,
        sender_name: senderName.trim(),
        recipient_name: recipientName.trim(),
        occasion,
        message,
        bean_title: beanTitle,
        theme_style: themeStyle,
        audio_data_url: audioDataUrl,
        duration_sec: Math.max(1, recordSec || 3),
        play_count: 0,
        created_at: new Date().toISOString(),
      });
      showToast(isVi ? `Đã tạo tem QR lời chúc ${localCode}!` : `Voice QR Gift ${localCode} created!`);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadSticker = () => {
    const canvas = stickerCanvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `roar-voice-gift-${createdCode}.png`;
    a.click();
    showToast(isVi ? 'Đã tải tem dán túi quà PNG!' : 'Gift sticker PNG downloaded!');
  };

  // ==================== UNBOXING VIEW (`/voice-gift/:code`) ====================
  if (code) {
    return (
      <div className="min-h-screen bg-[#0E1714] text-[#F8F5EF] py-12 px-4 flex items-center justify-center">
        <div className="max-w-lg w-full bg-[#16221D] border border-[#C6A667]/40 rounded-2xl p-6 sm:p-8 space-y-6">
          {unboxLoading ? (
            <div className="py-12 text-center text-sm text-[#A9B8B0]">
              {isVi ? 'Đang mở phong thư giọng nói ROAR...' : 'Opening ROAR Voice Greeting...'}
            </div>
          ) : unboxError || !unboxGift ? (
            <div className="py-8 text-center space-y-4">
              <Gift className="w-10 h-10 mx-auto text-[#C6A667]" />
              <p className="text-base font-semibold">{unboxError}</p>
              <Link
                to={localePath('/qua-ca-nhan-hoa')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] text-white text-sm font-semibold"
              >
                {isVi ? 'Tạo lời chúc giọng nói mới' : 'Create a Voice Gift'}
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C6A667]">
                  ROAR COFFEE VOICE GIFT · {unboxGift.gift_code}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold">
                  {isVi ? `Gửi tặng ${unboxGift.recipient_name}` : `For ${unboxGift.recipient_name}`}
                </h1>
                <p className="text-xs text-[#A9B8B0]">
                  {unboxGift.occasion} · {unboxGift.bean_title}
                </p>
              </div>

              {unboxGift.message && (
                <blockquote className="p-4 rounded-xl bg-[#0E1714] border border-[#2C4238] text-sm leading-relaxed text-[#E5E7EB] italic text-center">
                  “{unboxGift.message}”
                </blockquote>
              )}

              {/* Voice Player */}
              <div className="p-5 rounded-xl bg-[#00552B]/25 border border-[#C6A667]/40 flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    const el = unboxAudioRef.current;
                    if (!el) return;
                    if (isPlayingUnbox) {
                      el.pause();
                      setIsPlayingUnbox(false);
                    } else {
                      void el.play();
                      setIsPlayingUnbox(true);
                    }
                  }}
                  className="w-16 h-16 rounded-full bg-[#C6A667] text-[#1A1614] flex items-center justify-center hover:opacity-90 cursor-pointer shadow-lg"
                >
                  {isPlayingUnbox ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-1" />}
                </button>
                <div className="text-center">
                  <div className="text-sm font-bold flex items-center justify-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-[#C6A667]" />
                    {isVi ? `Nghe lời chúc từ ${unboxGift.sender_name}` : `Play voice note from ${unboxGift.sender_name}`}
                  </div>
                  <div className="text-xs text-[#A9B8B0] font-mono tabular-nums mt-0.5">
                    {unboxGift.duration_sec}s · {unboxGift.play_count} {isVi ? 'lượt mở' : 'plays'}
                  </div>
                </div>
                <audio
                  ref={unboxAudioRef}
                  src={unboxGift.audio_data_url}
                  onEnded={() => setIsPlayingUnbox(false)}
                  controls
                  className="w-full"
                />
              </div>

              <div className="pt-4 border-t border-[#2C4238] flex flex-wrap items-center justify-between gap-2 text-xs">
                <Link to={localePath('/qua-ca-nhan-hoa')} className="text-[#C6A667] font-semibold hover:underline">
                  {isVi ? 'Gửi lại lời chúc giọng nói →' : 'Record a reply gift →'}
                </Link>
                <Link to={localePath('/dong-ho-pha-che')} className="text-[#A9B8B0] hover:text-white">
                  {isVi ? 'Hướng dẫn pha gói cà phê này →' : 'Brew this coffee →'}
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ==================== STUDIO CREATOR VIEW ====================
  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#1A1614] dark:text-[#F4EFE6] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4DDD0] dark:border-[#2C4238]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              ROAR BESPOKE GIFTING · VOICE GREETING QR STICKER
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              {isVi ? 'Thiệp Quà Tặng Giọng Nói QR Dán Túi Cà Phê' : 'Voice Greeting QR Coffee Gift Studio'}
            </h1>
            <p className="mt-2 text-sm text-[#5A534B] dark:text-[#A9B8B0] max-w-2xl">
              {isVi
                ? 'Thu âm trực tiếp lời chúc tối đa 30 giây bằng micro, xuất tem dán QR sang trọng gắn lên túi hạt ROAR. Người nhận chỉ cần quét QR trên túi cà phê để nghe giọng nói thật của bạn.'
                : 'Record up to a 30-second voice greeting right in your browser, export a printable QR gift tag for your ROAR coffee bag, and let recipients scan to hear your voice.'}
            </p>
          </div>
          <Link
            to={localePath('/san-pham')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm font-semibold whitespace-nowrap shrink-0 hover:border-[#00552B]"
          >
            <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            {isVi ? 'Chọn hộp quà cà phê ROAR' : 'Browse ROAR Gift Sets'}
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form + Recorder */}
          <form
            onSubmit={handleSaveVoiceGift}
            className="lg:col-span-7 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 sm:p-6 space-y-5"
          >
            {/* Voice Recorder Box */}
            <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Mic className="w-4 h-4" />
                  {isVi ? 'Bước 1: Thu âm lời chúc (tối đa 30 giây)' : 'Step 1: Record Voice Note (Max 30s)'}
                </div>
                <span className="font-mono text-xs font-bold tabular-nums">
                  00:{String(recordSec).padStart(2, '0')} / 00:30
                </span>
              </div>

              {/* Audio Level Bar */}
              <div className="h-3 rounded-full bg-[#E4DDD0] dark:bg-[#24382F] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${recording ? 'bg-rose-600' : 'bg-[#00552B] dark:bg-[#C6A667]'}`}
                  style={{ width: `${recording ? audioLevel : audioDataUrl ? 100 : 6}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!recording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    {audioDataUrl ? (isVi ? 'Ghi âm lại' : 'Re-record') : isVi ? 'Bắt đầu thu âm' : 'Start Recording'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    {isVi ? 'Dừng thu âm' : 'Stop Recording'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAudioDataUrl(createSampleGreetingWavDataUrl());
                    setRecordSec(3);
                    showToast(isVi ? 'Đã nạp giai điệu chúc mừng mẫu!' : 'Sample greeting chime loaded!');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {isVi ? 'Dùng giai điệu chúc mừng mẫu' : 'Use Sample Chime'}
                </button>
              </div>

              {audioDataUrl && (
                <div className="pt-2">
                  <audio src={audioDataUrl} controls className="w-full h-9" />
                </div>
              )}
            </div>

            {/* Gift Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Tên người nhận *' : 'Recipient Name *'}
                </label>
                <input
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="VD: Minh Anh"
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Tên người gửi *' : 'Sender Name *'}
                </label>
                <input
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="VD: Hoàng Nam"
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Dịp tặng quà' : 'Occasion'}
                </label>
                <select
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#0E1714]"
                >
                  <option value="Quà Tặng Cà Phê Đặc Sản">Quà Tặng Cà Phê Đặc Sản</option>
                  <option value="Chúc Mừng Sinh Nhật">Chúc Mừng Sinh Nhật</option>
                  <option value="Cảm Ơn Đối Tác / Khách Hàng">Cảm Ơn Đối Tác / Khách Hàng</option>
                  <option value="Chúc Ngày Mới Đầy Năng Lượng">Chúc Ngày Mới Đầy Năng Lượng</option>
                  <option value="Quà Biếu Lễ / Tết">Quà Biếu Lễ / Tết</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Gói cà phê đính kèm' : 'Attached Coffee Bag'}
                </label>
                <input
                  value={beanTitle}
                  onChange={(e) => setBeanTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                {isVi ? 'Lời nhắn hiển thị trên thiệp mở quà' : 'Written Note'}
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#6B6258] dark:text-[#9AA8A0]">{isVi ? 'Màu tem dán:' : 'Sticker Style:'}</span>
                {(['emerald', 'gold', 'espresso'] as GiftTheme[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setThemeStyle(t)}
                    className={`px-3 py-1.5 rounded-md border font-semibold cursor-pointer ${
                      themeStyle === t
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#D4C9B8] dark:border-[#2C4238]'
                    }`}
                  >
                    {t === 'emerald' ? 'Forest' : t === 'gold' ? 'Cream Gold' : 'Espresso'}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <QrCode className="w-4 h-4" />
                {saving ? (isVi ? 'Đang tạo mã QR...' : 'Creating QR...') : isVi ? 'Tạo Tem QR Giọng Nói' : 'Generate Voice QR Tag'}
              </button>
            </div>
          </form>

          {/* Sticker Preview & Share Panel */}
          <div className="lg:col-span-5 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 flex flex-col items-center justify-between gap-4">
            {createdCode ? (
              <>
                <div className="w-full flex items-center justify-between text-xs">
                  <span className="font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {isVi ? 'Tem QR sẵn sàng in & dán túi' : 'Printable QR Gift Sticker Ready'}
                  </span>
                  <span className="font-mono font-bold">{createdCode}</span>
                </div>

                <canvas
                  ref={stickerCanvasRef}
                  className="max-h-[440px] w-auto rounded-lg shadow-md border border-[#E4DDD0] dark:border-[#2C4238]"
                />

                <div className="w-full space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadSticker}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      {isVi ? 'Tải Tem Dán PNG' : 'Download Sticker'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(giftUrl);
                        showToast(isVi ? 'Đã sao chép đường link thiệp giọng nói!' : 'Gift link copied!');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] text-xs font-semibold cursor-pointer hover:border-[#00552B]"
                    >
                      <Copy className="w-4 h-4" />
                      {isVi ? 'Copy Link Mở Quà' : 'Copy Gift Link'}
                    </button>
                  </div>
                  <Link
                    to={localePath(`/voice-gift/${createdCode}`)}
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {isVi ? 'Xem thử màn hình người nhận mở quà →' : 'Preview Recipient Unboxing Page →'}
                  </Link>
                </div>
              </>
            ) : (
              <div className="py-16 text-center space-y-3 max-w-xs">
                <div className="w-14 h-14 rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238] flex items-center justify-center mx-auto text-[#00552B] dark:text-[#C6A667]">
                  <QrCode className="w-7 h-7" />
                </div>
                <h3 className="font-bold text-base">
                  {isVi ? 'Tem Dán Túi Quà QR Giọng Nói' : 'Voice Greeting QR Gift Tag'}
                </h3>
                <p className="text-xs text-[#6B6258] dark:text-[#9AA8A0] leading-relaxed">
                  {isVi
                    ? 'Thu âm lời chúc và điền tên người nhận ở bên trái để xuất ngay tem dán PNG sắc nét kèm mã QR phát giọng nói thật của bạn.'
                    : 'Record your greeting and fill in recipient details on the left to generate a ready-to-print QR gift sticker.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default VoiceGiftStudioPage;
