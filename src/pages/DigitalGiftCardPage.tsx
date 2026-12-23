import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, CreditCard, Gift, KeyRound, Loader2, Mic, Search, ShieldAlert, Sparkles, Square, Trash2, Volume2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

const AMOUNTS = [200000, 500000, 1000000, 2000000] as const;

const STUDIO_AI_VOICES = [
  { id: 'kore_north', labelVi: 'Nữ Miền Bắc (Ấm áp)', labelEn: 'Northern Female (Warm)' },
  { id: 'zephyr_south', labelVi: 'Nữ Miền Nam (Ngọt ngào)', labelEn: 'Southern Female (Sweet)' },
  { id: 'charon_warm', labelVi: 'Nam Miền Bắc (Trầm ấm)', labelEn: 'Northern Male (Deep)' },
  { id: 'charon_south', labelVi: 'Nam Miền Nam (Thân thiện)', labelEn: 'Southern Male (Friendly)' },
  { id: 'puck_bright', labelVi: 'Nữ Trẻ Trung (Tươi vui)', labelEn: 'Bright Youthful Voice' },
  { id: 'fenrir_deep', labelVi: 'Nam Sang Trọng (Reserve)', labelEn: 'Executive Reserve Voice' },
] as const;

function encodeMonoWav16(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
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
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

async function compressAudioBlobIfNeeded(blob: Blob): Promise<{ blob: Blob; durationSec: number }> {
  let durationSec = 8;
  try {
    const arrayBuf = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        durationSec = Math.max(1, Math.round(decoded.duration));
        // If blob exceeds 300KB raw (~400KB base64), downsample cleanly to 11025Hz mono WAV
        if (blob.size > 300_000 && typeof OfflineAudioContext !== 'undefined') {
          const targetRate = 11025;
          const maxDuration = Math.min(decoded.duration, 15);
          const frameCount = Math.max(1, Math.ceil(maxDuration * targetRate));
          const offline = new OfflineAudioContext(1, frameCount, targetRate);
          const src = offline.createBufferSource();
          src.buffer = decoded;
          src.connect(offline.destination);
          src.start(0);
          const rendered = await offline.startRendering();
          const compactWav = encodeMonoWav16(rendered.getChannelData(0), targetRate);
          return { blob: compactWav, durationSec: Math.min(15, durationSec) };
        }
      } finally {
        ctx.close().catch(() => {});
      }
    }
  } catch {
    // Keep original blob if decode unavailable
  }
  return { blob, durationSec };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

const THEMES = [
  {
    id: 'emerald_gold',
    label: 'Lục Bảo Ép Kim',
    surface: 'bg-gradient-to-br from-[#004422] via-[#00552B] to-[#002B16] text-white border-[#C6A667]/50',
    accent: 'text-[#E7C983]',
  },
  {
    id: 'obsidian_noir',
    label: 'Đen Huyền Reserve',
    surface: 'bg-gradient-to-br from-[#161918] via-[#222624] to-[#0E100F] text-white border-[#C6A667]/40',
    accent: 'text-[#D6B672]',
  },
  {
    id: 'highland_terracotta',
    label: 'Đất Đỏ Tây Nguyên',
    surface: 'bg-gradient-to-br from-[#5B2A1A] via-[#7A3A24] to-[#3B190E] text-white border-[#F3D79B]/40',
    accent: 'text-[#F5D89B]',
  },
  {
    id: 'champagne_festive',
    label: 'Vàng Champagne',
    surface: 'bg-gradient-to-br from-[#F4EAD2] via-[#EBD8AD] to-[#D4B473] text-[#1D241E] border-[#8A6B2F]/40',
    accent: 'text-[#004422]',
  },
] as const;

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

export function DigitalGiftCardPage() {
  const { user, apiFetch, showToast } = useStore();
  const { t } = useI18n();
  const [amountVnd, setAmountVnd] = useState<number>(500000);
  const [themeId, setThemeId] = useState<(typeof THEMES)[number]['id']>('emerald_gold');
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [recipientName, setRecipientName] = useState('');
  const [recipientContact, setRecipientContact] = useState('');
  const [message, setMessage] = useState('Chúc bạn mỗi sáng thêm tỉnh táo và đậm bản lĩnh cùng ROAR COFFEE.');
  const [issuing, setIssuing] = useState(false);

  const [issuedCard, setIssuedCard] = useState<any | null>(null);
  const [issuedToken, setIssuedToken] = useState<string>('');
  const [issuedPreviewMeta, setIssuedPreviewMeta] = useState<{
    previewMode: boolean;
    hasPaymentValue: boolean;
    noticeVi?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [revoking, setRevoking] = useState(false);

  // 15-second Voice Greeting Recorder + ROAR Studio AI Voice Generator
  const [voiceNoteData, setVoiceNoteData] = useState<string>('');
  const [voiceDurationSec, setVoiceDurationSec] = useState<number>(0);
  const [voiceSource, setVoiceSource] = useState<'mic' | 'ai' | null>(null);
  const [aiVoiceId, setAiVoiceId] = useState<(typeof STUDIO_AI_VOICES)[number]['id']>('kore_north');
  const [generatingAiVoice, setGeneratingAiVoice] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Balance lookup state (optional 128-bit accessToken unlocks private voice note / contact)
  const [lookupCode, setLookupCode] = useState('');
  const [lookupToken, setLookupToken] = useState('');
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [lookupMeta, setLookupMeta] = useState<{
    tokenAuthorized?: boolean;
    previewMode?: boolean;
    noticeVi?: string;
  } | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const activeTheme = THEMES.find((th) => th.id === themeId) || THEMES[0];

  const stopRecording = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Trình duyệt của bạn không hỗ trợ ghi âm trực tiếp.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      let sec = 0;
      setRecordElapsed(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl.length > 475_000) {
            showToast('Đoạn ghi âm hơi lớn, vui lòng thu ngắn dưới 15 giây.');
            return;
          }
          setVoiceNoteData(dataUrl);
          setVoiceDurationSec(Math.max(1, Math.min(15, sec)));
          setVoiceSource('mic');
          showToast('Đã lưu lời chúc giọng nói đính kèm vào thiệp e-Gift.');
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        sec += 1;
        setRecordElapsed(sec);
        if (sec >= 15) {
          stopRecording();
        }
      }, 1000);
    } catch {
      showToast('Vui lòng cấp quyền Micro để ghi âm lời chúc tặng kèm thiệp.');
    }
  };

  const generateStudioAiVoice = async () => {
    const cleanMsg = message.trim();
    if (!cleanMsg) {
      showToast(t('Vui lòng nhập lời chúc trên thiệp trước khi tạo giọng AI.', 'Please write a greeting message first.'));
      return;
    }
    const toPart = recipientName.trim() ? `Gửi ${recipientName.trim()}. ` : '';
    const fromPart = senderName.trim() ? ` Từ ${senderName.trim()}.` : '';
    const spokenScript = `${toPart}${cleanMsg}${fromPart}`.slice(0, 210);

    setGeneratingAiVoice(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenScript,
          lang: 'auto',
          voice: aiVoiceId,
        }),
      });
      if (!res.ok) {
        showToast(t('Không thể tạo giọng AI lúc này, bạn hãy thử lại nhé.', 'Could not generate AI voice right now.'));
        return;
      }
      const rawBlob = await res.blob();
      const { blob, durationSec } = await compressAudioBlobIfNeeded(rawBlob);
      const dataUrl = await blobToDataUrl(blob);
      if (!dataUrl || dataUrl.length > 475_000) {
        showToast(t('Lời chúc hơi dài cho thiệp thoại — hãy rút gọn dưới 150 ký tự nhé.', 'Greeting is slightly too long — please shorten under 150 characters.'));
        return;
      }
      setVoiceNoteData(dataUrl);
      setVoiceDurationSec(durationSec);
      setVoiceSource('ai');
      showToast(t('Đã tạo lời chúc bằng Giọng Studio AI ROAR thành công!', 'ROAR Studio AI voice greeting attached!'));
    } catch {
      showToast(t('Lỗi kết nối khi tạo giọng Studio AI.', 'Connection error generating Studio AI voice.'));
    } finally {
      setGeneratingAiVoice(false);
    }
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuing(true);
    try {
      const res = await apiFetch('/api/gift/digital-cards/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountVnd,
          theme: themeId,
          senderName,
          recipientName,
          recipientContact,
          message,
          voiceNoteData: voiceNoteData || undefined,
          voiceDurationSec: voiceNoteData ? voiceDurationSec : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể phát hành thẻ quà tặng.');
        return;
      }
      setIssuedCard(data.card);
      setIssuedToken(typeof data.accessToken === 'string' ? data.accessToken : '');
      setIssuedPreviewMeta({
        previewMode: Boolean(data.previewMode ?? true),
        hasPaymentValue: Boolean(data.hasPaymentValue ?? false),
        noticeVi: typeof data.noticeVi === 'string' ? data.noticeVi : undefined,
      });
      showToast(
        data.hasPaymentValue
          ? `Đã phát hành thẻ ${data.card.card_code}.`
          : `Đã tạo thẻ xem trước ${data.card.card_code} (không có giá trị thanh toán).`
      );
    } finally {
      setIssuing(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCode = lookupCode.trim().toUpperCase();
    if (!normalizedCode) return;
    setLookingUp(true);
    setLookupError('');
    setLookupResult(null);
    setLookupMeta(null);
    try {
      const res = await apiFetch('/api/gift/digital-cards/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardCode: normalizedCode,
          accessToken: lookupToken.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.card) {
        setLookupResult(data.card);
        setLookupMeta({
          tokenAuthorized: Boolean(data.tokenAuthorized),
          previewMode: Boolean(data.previewMode ?? true),
          noticeVi: typeof data.noticeVi === 'string' ? data.noticeVi : undefined,
        });
        return;
      }
      setLookupError(data?.error || 'Không tìm thấy mã thẻ trên phiên hiện tại.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleRevokeCard = async (cardCode: string, token: string) => {
    if (!cardCode || !token) return;
    setRevoking(true);
    try {
      const res = await apiFetch('/api/gift/digital-cards/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardCode, accessToken: token }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data?.error || 'Không thể thu hồi thẻ lúc này.');
        return;
      }
      setIssuedCard((prev: any) => (prev ? { ...prev, status: 'revoked', voice_note_data: undefined, remaining_balance_vnd: 0 } : prev));
      setIssuedToken('');
      if (lookupResult?.card_code === cardCode) {
        setLookupResult((prev: any) => (prev ? { ...prev, status: 'revoked', voice_note_data: undefined, remaining_balance_vnd: 0 } : prev));
      }
      showToast(`Đã thu hồi thẻ ${cardCode} và xóa dữ liệu thoại/liên hệ đi kèm.`);
    } finally {
      setRevoking(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    showToast(`Đã sao chép mã thẻ ${code}`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyToken = (token: string) => {
    navigator.clipboard?.writeText(token).catch(() => {});
    setCopiedToken(true);
    showToast('Đã sao chép accessToken 128-bit.');
    setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-3 max-w-3xl border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
          ROAR Digital e-Gift Card · Chế độ Xem trước (Preview / Demo)
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
          {t('Thẻ Quà Tặng Điện Tử ROAR e-Gift Card', 'ROAR Digital e-Gift Card Studio')}
        </h1>
        <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
          {t(
            'Thiết kế thiệp chúc mừng kèm lời chúc thoại mẫu với mã hiển thị tách biệt accessToken 128-bit. Vui lòng không nhập thông tin cá nhân nhạy cảm khi đang ở chế độ Preview.',
            'Design a digital greeting card preview with a separate 128-bit access token. Avoid entering sensitive personal details while in Preview mode.'
          )}
        </p>
        <div className="rounded-xl border border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>
            {t(
              'Lưu ý minh bạch: Trên môi trường Preview/Vercel, thẻ quà tặng số chỉ lưu tạm tối đa 30 ngày trong bộ nhớ phiên, không có giá trị thanh toán thương mại và không lưu lời nhắn thoại vào trình duyệt.',
              'Preview notice: Digital gift cards here are ephemeral demo previews (up to 30 days in session memory), carry zero commercial payment value, and do not cache voice notes in browser storage.'
            )}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live Card Preview + Lookup */}
        <div className="lg:col-span-6 space-y-6">
          {/* Interactive Card Preview */}
          <div className={`rounded-2xl border p-6 sm:p-8 aspect-[16/10] flex flex-col justify-between shadow-lg ${activeTheme.surface}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={`text-xs font-semibold tracking-widest uppercase ${activeTheme.accent}`}>
                  ROAR COFFEE® VIETNAM
                </p>
                <p className="text-xs opacity-75 mt-0.5">Digital e-Gift Card</p>
              </div>
              <p className="text-xl sm:text-2xl font-bold tabular-nums">{fmtVnd(amountVnd)}</p>
            </div>

            <div className="space-y-1.5 my-3">
              <p className="text-xs opacity-75">
                Gửi tặng: <strong className="opacity-100">{recipientName || 'Người thương / Đối tác'}</strong>
              </p>
              <p className="text-sm italic opacity-90 line-clamp-2">“{message || '...'}”</p>
            </div>

            <div className="flex items-end justify-between gap-2 pt-3 border-t border-current/15 text-xs">
              <span>Từ: {senderName || 'Bạn của bạn'}</span>
              <span className="font-mono font-bold tracking-wider">
                {issuedCard?.card_code || 'ROAR-GC-XXXX-XXXX'}
              </span>
            </div>
          </div>

          {/* Balance Lookup Box */}
          <form
            onSubmit={handleLookup}
            className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA] inline-flex items-center gap-1.5">
              <Search className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Tra cứu số dư thẻ quà tặng (ROAR-GC)
            </h2>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Nhập mã ROAR-GC-XXXX-XXXX"
                  className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono text-xs uppercase"
                />
                <button
                  type="submit"
                  disabled={lookingUp}
                  className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {lookingUp ? 'Đang tra...' : 'Kiểm tra'}
                </button>
              </div>
              <input
                value={lookupToken}
                onChange={(e) => setLookupToken(e.target.value)}
                placeholder="accessToken 128-bit (tùy chọn — để mở lời nhắn thoại & liên hệ)"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono text-[11px]"
              />
            </div>
            {lookupError && <p className="text-xs text-red-600 dark:text-red-400">{lookupError}</p>}
            {lookupResult && (
              <div className="rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] p-3.5 text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between gap-2">
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{lookupResult.card_code}</span>
                  <span className="font-semibold">
                    {lookupResult.status === 'revoked'
                      ? 'Đã thu hồi'
                      : lookupResult.status === 'expired'
                        ? 'Đã hết hạn'
                        : lookupResult.status === 'active'
                          ? 'Bản Preview'
                          : 'Đã dùng hết'}
                  </span>
                </div>
                <p>
                  Mệnh giá mô phỏng: <strong className="text-sm">{fmtVnd(lookupResult.remaining_balance_vnd)}</strong> /{' '}
                  {fmtVnd(lookupResult.initial_balance_vnd ?? lookupResult.amount_vnd)}
                </p>
                {lookupResult.recipient_name || lookupResult.sender_name ? (
                  <p className="text-[#202020]/65 dark:text-white/65">
                    Tặng {lookupResult.recipient_name} · Từ {lookupResult.sender_name}
                  </p>
                ) : (
                  <p className="text-[#202020]/65 dark:text-white/65">
                    Tên người gửi/nhận và lời nhắn đang được ẩn để bảo vệ quyền riêng tư.
                  </p>
                )}
                {lookupResult.message && (
                  <p className="italic text-[#202020]/80 dark:text-white/80 pt-1">“{lookupResult.message}”</p>
                )}
                {lookupMeta?.noticeVi && (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 rounded px-2.5 py-1.5">
                    {lookupMeta.noticeVi}
                  </p>
                )}
                {lookupResult.voice_note_data && (
                  <div className="pt-2 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      Lời chúc giọng nói đính kèm ({lookupResult.voice_duration_sec || 0}s)
                    </p>
                    <audio controls src={lookupResult.voice_note_data} className="w-full h-9" />
                  </div>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Right: Issue Form or Issued Card Confirmation */}
        <div className="lg:col-span-6 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-5">
          {issuedCard ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#00552B] dark:text-[#7CE0AD]">
                <Gift className="w-5 h-5" />
                <h2 className="text-base font-bold">
                  {issuedCard.status === 'revoked'
                    ? 'Thẻ Quà Tặng Đã Bị Thu Hồi'
                    : issuedPreviewMeta?.hasPaymentValue
                      ? 'Thẻ Quà Tặng Đã Sẵn Sàng Sử Dụng'
                      : 'Thẻ Quà Tặng Xem Trước (Preview) Đã Được Tạo'}
                </h2>
              </div>
              <div className="rounded-xl border border-[#00552B]/25 bg-[#F8F6F0] dark:bg-[#0D1511] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">Mã hiển thị (chia sẻ cho người nhận)</p>
                  <p className="text-lg font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                    {issuedCard.card_code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(issuedCard.card_code)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Đã chép' : 'Sao chép mã'}
                </button>
              </div>
              {issuedToken && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                      <KeyRound className="w-3.5 h-3.5" />
                      accessToken 128-bit (chỉ hiển thị 1 lần)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyToken(issuedToken)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedToken ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedToken ? 'Đã chép' : 'Chép token'}
                    </button>
                  </div>
                  <p className="font-mono text-[11px] break-all text-amber-950 dark:text-amber-100 select-all">
                    {issuedToken}
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Token này tách biệt với mã hiển thị và cần thiết để mở lời chúc thoại hoặc thu hồi thẻ.
                  </p>
                </div>
              )}
              {issuedPreviewMeta?.noticeVi && (
                <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">{issuedPreviewMeta.noticeVi}</p>
              )}
              {issuedCard.voice_note_data && (
                <div className="rounded-xl bg-[#F8F6F0] dark:bg-[#0D1511] p-3.5 space-y-1.5 border border-[#00552B]/20">
                  <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4" />
                    Lời chúc giọng nói đã gắn vào thẻ ({issuedCard.voice_duration_sec || voiceDurationSec}s)
                  </p>
                  <audio controls src={issuedCard.voice_note_data} className="w-full h-9" />
                </div>
              )}
              <div className="flex flex-wrap gap-2.5 pt-2">
                {issuedToken && issuedCard.status !== 'revoked' && (
                  <button
                    type="button"
                    disabled={revoking}
                    onClick={() => handleRevokeCard(issuedCard.card_code, issuedToken)}
                    className="px-4 py-2 rounded-lg border border-red-500/40 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold cursor-pointer"
                  >
                    {revoking ? 'Đang thu hồi...' : 'Thu hồi thẻ & xóa dữ liệu'}
                  </button>
                )}
                <Link
                  to="/qua-tang"
                  className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold"
                >
                  Về ROAR Gift Studio
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIssuedCard(null);
                    setIssuedToken('');
                    setIssuedPreviewMeta(null);
                    setVoiceNoteData('');
                    setVoiceDurationSec(0);
                  }}
                  className="px-4 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                >
                  Tạo thêm thẻ mới
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleIssue} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70">
                  1. Chọn mệnh giá thẻ quà tặng
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountVnd(amt)}
                      className={`py-2.5 rounded-lg border text-xs font-bold tabular-nums cursor-pointer ${
                        amountVnd === amt
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'bg-white dark:bg-[#0D1511] border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {fmtVnd(amt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70">
                  2. Chọn phong cách thiết kế thiệp
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setThemeId(th.id)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer text-left ${
                        themeId === th.id
                          ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                    Tên người tặng *
                  </label>
                  <input
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Nguyễn Hoàng Minh"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                    Tên người nhận *
                  </label>
                  <input
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Trần Thanh Thảo"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                </div>
              </div>

              <div className="text-sm">
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Email hoặc SĐT Zalo người nhận (tùy chọn)
                </label>
                <input
                  value={recipientContact}
                  onChange={(e) => setRecipientContact(e.target.value)}
                  placeholder="0909 123 456 / email@domain.com"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>

              <div className="text-sm">
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Lời chúc trên thiệp
                </label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>

              {/* 15-Second Voice Greeting Recorder + ROAR Studio AI Voice */}
              <div className="rounded-xl border border-[#202020]/12 dark:border-white/12 bg-[#F8F6F0] dark:bg-[#0D1511] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      {t('Đính kèm lời chúc giọng nói (Ghi âm 15s hoặc Giọng Studio AI)', 'Attach Voice Greeting (15s Mic or Studio AI Voice)')}
                    </p>
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">
                      {t('Người nhận sẽ nghe trực tiếp khi mở mã ROAR-GC. Ngại thu âm? Dùng ngay Giọng AI đọc lời chúc của bạn!', 'Recipients play it directly with their ROAR-GC code. Camera/mic shy? Let ROAR Studio AI read it!')}
                    </p>
                  </div>
                  {!recording ? (
                    <button
                      type="button"
                      disabled={generatingAiVoice}
                      onClick={startRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B] text-[#00552B] dark:text-[#C6A667] dark:border-[#C6A667] hover:bg-[#00552B] hover:text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      {voiceNoteData && voiceSource === 'mic' ? 'Thu lại Micro' : 'Ghi âm 15s'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3 h-3" />
                      Dừng ({recordElapsed}s / 15s)
                    </button>
                  )}
                </div>

                {/* ROAR Studio AI Voice Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <select
                    value={aiVoiceId}
                    onChange={(e) => setAiVoiceId(e.target.value as (typeof STUDIO_AI_VOICES)[number]['id'])}
                    disabled={recording || generatingAiVoice}
                    aria-label={t('Chọn giọng đọc Studio AI', 'Select Studio AI voice')}
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141E19] border border-[#202020]/15 dark:border-white/15 text-xs font-medium text-[#1A1F1C] dark:text-[#F4F1EA]"
                  >
                    {STUDIO_AI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.labelVi}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={recording || generatingAiVoice}
                    onClick={generateStudioAiVoice}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    {generatingAiVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                    )}
                    <span>{generatingAiVoice ? t('Đang thu Studio AI...', 'Generating...') : t('Tạo Giọng Studio AI', 'Generate Studio AI Voice')}</span>
                  </button>
                </div>

                {voiceNoteData && !recording && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                      <span className="inline-flex items-center gap-1">
                        <Volume2 className="w-3.5 h-3.5" />
                        {voiceSource === 'ai'
                          ? t(`Đã đính kèm Giọng Studio AI ROAR (${voiceDurationSec}s)`, `ROAR Studio AI Voice attached (${voiceDurationSec}s)`)
                          : t(`Đã đính kèm bản ghi Micro (${voiceDurationSec}s)`, `Microphone recording attached (${voiceDurationSec}s)`)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <audio controls src={voiceNoteData} className="flex-1 h-9" />
                      <button
                        type="button"
                        onClick={() => {
                          setVoiceNoteData('');
                          setVoiceDurationSec(0);
                          setVoiceSource(null);
                        }}
                        className="p-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:text-red-600 cursor-pointer"
                        title="Xóa lời chúc thoại"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={issuing || recording}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {issuing ? 'Đang phát hành mã thẻ...' : `Phát Hành Thẻ Quà Tặng (${fmtVnd(amountVnd)})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
