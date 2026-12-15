import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Check, Clock, Copy, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';

export interface ActiveOtpChallenge {
  challengeId: string;
  maskedTarget: string;
  expiresAt: number; // unix seconds
  resendAvailableAt: number; // unix seconds
  inAppCode?: string;
  channelLabel?: string;
}

interface OtpVerificationBoxProps {
  lang: 'vi' | 'en';
  challenge: ActiveOtpChallenge;
  code: string;
  onCodeChange: (nextCode: string) => void;
  onResend: () => void | Promise<void>;
  resending?: boolean;
  errorText?: string;
  titleVi?: string;
  titleEn?: string;
}

function formatSecondsMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const OtpVerificationBox: React.FC<OtpVerificationBoxProps> = ({
  lang,
  challenge,
  code,
  onCodeChange,
  onResend,
  resending = false,
  errorText,
  titleVi = 'Nhập mã OTP 6 chữ số',
  titleEn = 'Enter 6-Digit OTP Code',
}) => {
  const t = (vi: string, en: string) => (lang === 'vi' ? vi : en);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const secondsLeft = Math.max(0, challenge.expiresAt - nowSec);
  const resendCooldownLeft = Math.max(0, challenge.resendAvailableAt - nowSec);
  const isExpired = secondsLeft === 0;

  const digits = Array.from({ length: 6 }, (_, i) => code[i] || '');

  const handleDigitChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = digits.slice();
      next[idx] = '';
      onCodeChange(next.join(''));
      return;
    }
    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6);
      onCodeChange(pasted);
      const focusIdx = Math.min(5, pasted.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = digits.slice();
    next[idx] = cleaned;
    onCodeChange(next.join(''));
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    onCodeChange(pasted);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const handleCopyInAppCode = () => {
    if (!challenge.inAppCode) return;
    navigator.clipboard?.writeText(challenge.inAppCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-3.5 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-[#F8F5EF] dark:bg-[#0E1512] p-4">
      {/* Header + Expiry Countdown */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t(titleVi, titleEn)}</span>
          </div>
          <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              `Mã xác minh đã gửi cho ${challenge.maskedTarget}`,
              `Verification code issued for ${challenge.maskedTarget}`
            )}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-mono font-bold shrink-0 ${
            isExpired
              ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
              : 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667] border border-[#00552B]/20 dark:border-[#C6A667]/30'
          }`}
        >
          <Clock className="w-3 h-3" />
          {isExpired ? t('Hết hạn', 'Expired') : formatSecondsMmSs(secondsLeft)}
        </span>
      </div>

      {/* In-App ROAR Security Notification Inbox Card */}
      {challenge.inAppCode && (
        <div className="rounded-xl bg-[#003D25] text-white p-3.5 space-y-2.5 shadow-sm border border-[#C6A667]/35">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#C6A667]">
              <BellRing className="w-3.5 h-3.5" />
              {t('Thông báo bảo mật trên ứng dụng ROAR', 'ROAR In-App Security Notification')}
            </span>
            <span className="text-white/75 text-[10px]">
              {challenge.channelLabel || 'ROAR App Inbox'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-white/80">
                {t('Mã OTP xác minh của bạn (không chia sẻ cho người khác):', 'Your verification OTP (do not share):')}
              </p>
              <div className="mt-1 font-mono text-2xl font-bold tracking-[0.28em] text-[#C6A667] select-all">
                {challenge.inAppCode}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCodeChange(challenge.inAppCode || '')}
                className="inline-flex items-center gap-1 rounded-lg bg-[#C6A667] hover:bg-amber-300 text-[#111111] px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t('Điền mã', 'Auto-fill')}
              </button>
              <button
                type="button"
                onClick={handleCopyInAppCode}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? t('Đã chép', 'Copied') : t('Chép', 'Copy')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6 Individual OTP Digit Boxes */}
      <div className="grid grid-cols-6 gap-2" aria-label={t('Ô nhập mã OTP 6 chữ số', '6-digit OTP inputs')}>
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            value={digit}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            aria-label={`OTP digit ${idx + 1}`}
            className="h-11 w-full rounded-lg border border-[#202020]/20 dark:border-white/20 bg-white dark:bg-[#16221C] text-center font-mono text-lg font-bold text-[#111111] dark:text-white focus:border-[#00552B] dark:focus:border-[#C6A667] focus:outline-none focus:ring-2 focus:ring-[#00552B]/25"
          />
        ))}
      </div>

      {errorText && (
        <p className="text-xs font-semibold text-red-600 dark:text-red-400">{errorText}</p>
      )}

      {/* Footer: Resend Cooldown */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 pt-0.5">
        <span>{t('Chưa nhận được hoặc mã hết hạn?', 'Did not receive or expired?')}</span>
        <button
          type="button"
          disabled={resending || resendCooldownLeft > 0}
          onClick={onResend}
          className="inline-flex items-center gap-1 font-bold text-[#00552B] dark:text-[#C6A667] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${resending ? 'animate-spin' : ''}`} />
          {resending
            ? t('Đang gửi...', 'Sending...')
            : resendCooldownLeft > 0
              ? t(`Gửi lại sau ${resendCooldownLeft}s`, `Resend in ${resendCooldownLeft}s`)
              : t('Gửi mã OTP mới', 'Resend OTP')}
        </button>
      </div>
    </div>
  );
};
