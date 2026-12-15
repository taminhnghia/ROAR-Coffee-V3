import React, { useState } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import {
  buildFacebookShareHref,
  buildInstagramCaption,
  buildTelegramShareHref,
  canUseNativeShare,
  copyShareText,
  type SharePayload,
} from '../lib/socialShare';

interface SocialShareBarProps {
  payload: SharePayload;
  lang: 'vi' | 'en';
  label?: string;
  onNotify?: (message: string) => void;
  variant?: 'bar' | 'grid';
  darkSurface?: boolean;
  className?: string;
}

export const SocialShareBar: React.FC<SocialShareBarProps> = ({
  payload,
  lang,
  label,
  onNotify,
  variant = 'bar',
  darkSurface = false,
  className = '',
}) => {
  const [copiedState, setCopiedState] = useState<'none' | 'link' | 'zalo' | 'ig'>('none');
  const isVi = lang === 'vi';
  const fbHref = buildFacebookShareHref(payload);
  const tgHref = buildTelegramShareHref(payload);
  const igCaption = buildInstagramCaption(payload);

  const flashState = (next: 'link' | 'zalo' | 'ig') => {
    setCopiedState(next);
    window.setTimeout(() => setCopiedState('none'), 2400);
  };

  const handleZaloShare = async () => {
    await copyShareText(`${payload.text}\n${payload.url}`);
    flashState('zalo');
    onNotify?.(
      isVi
        ? 'Đã sao chép nội dung & link! Dán ngay vào Zalo để chia sẻ với bạn bè.'
        : 'Copied caption & link! Paste directly into Zalo to share.'
    );
  };

  const handleInstagramShare = async () => {
    await copyShareText(igCaption);
    flashState('ig');
    onNotify?.(
      isVi
        ? 'Đã sao chép caption & hashtag! Dán lên Instagram Story hoặc bài viết nhé.'
        : 'Caption & hashtags copied! Ready to paste on Instagram.'
    );
  };

  const handleCopyLink = async () => {
    await copyShareText(payload.url);
    flashState('link');
    onNotify?.(isVi ? 'Đã sao chép liên kết chia sẻ!' : 'Share link copied!');
  };

  const handleNativeShare = async () => {
    if (canUseNativeShare()) {
      try {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          url: payload.url,
        });
        return;
      } catch {
        // Fallback to clipboard when cancelled or inside embedded iframe
      }
    }
    await copyShareText(`${payload.text}\n${payload.url}`);
    flashState('link');
    onNotify?.(
      isVi
        ? 'Đã sao chép nội dung & liên kết để dán lên mạng xã hội!'
        : 'Copied message & link for social sharing!'
    );
  };

  const baseTextClass = darkSurface
    ? 'text-[#F8F5EF]/80'
    : 'text-[#202020]/70 dark:text-[#F1EFEA]/75';

  const neutralBtnClass = darkSurface
    ? 'border-white/15 bg-white/8 hover:bg-white/15 text-[#F8F5EF]'
    : 'border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] text-[#202020] dark:text-[#F1EFEA]';

  const iconBtnBase =
    'inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border transition-colors cursor-pointer shrink-0';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 w-full ${className}`}
    >
      {label !== '' && (
        <div
          className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${baseTextClass}`}
        >
          <Share2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <span>{label || (isVi ? 'Chia sẻ' : 'Share')}</span>
        </div>
      )}

      <div className="flex items-center gap-1.5 flex-wrap">
        <a
          href={fbHref}
          target="_blank"
          rel="noopener noreferrer"
          title="Facebook"
          aria-label={isVi ? 'Chia sẻ lên Facebook' : 'Share on Facebook'}
          className={`${iconBtnBase} border-[#1877F2]/30 bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] dark:text-[#60A5FA]`}
        >
          <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4v2.2H8v3h2.5V21h3z" />
          </svg>
        </a>

        <button
          type="button"
          onClick={handleZaloShare}
          title={copiedState === 'zalo' ? (isVi ? 'Đã chép nội dung Zalo' : 'Copied for Zalo') : 'Zalo'}
          aria-label={isVi ? 'Chia sẻ qua Zalo' : 'Share on Zalo'}
          className={`${iconBtnBase} border-[#0068FF]/30 bg-[#0068FF]/10 hover:bg-[#0068FF]/20 text-[#0068FF] dark:text-[#60A5FA]`}
        >
          {copiedState === 'zalo' ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#0068FF] text-white text-[9px] font-black leading-none">
              Z
            </span>
          )}
        </button>

        <a
          href="https://www.instagram.com/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleInstagramShare}
          title={copiedState === 'ig' ? (isVi ? 'Đã chép caption Instagram' : 'Copied for Instagram') : 'Instagram'}
          aria-label={isVi ? 'Chia sẻ lên Instagram' : 'Share on Instagram'}
          className={`${iconBtnBase} border-[#E1306C]/30 bg-[#E1306C]/10 hover:bg-[#E1306C]/20 text-[#C13584] dark:text-[#F472B6]`}
        >
          {copiedState === 'ig' ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <svg
              className="w-4 h-4 fill-none stroke-current"
              strokeWidth="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          )}
        </a>

        <a
          href={tgHref}
          target="_blank"
          rel="noopener noreferrer"
          title="Telegram"
          aria-label={isVi ? 'Chia sẻ qua Telegram' : 'Share on Telegram'}
          className={`${iconBtnBase} border-[#229ED9]/30 bg-[#229ED9]/10 hover:bg-[#229ED9]/20 text-[#1D8CC2] dark:text-[#38BDF8]`}
        >
          <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21.4 4.6a1 1 0 0 0-1.05-.14L3.1 11.4a1 1 0 0 0 .06 1.88l4.15 1.38 1.56 4.7a1 1 0 0 0 1.67.38l2.23-2.25 4.23 3.1a1 1 0 0 0 1.56-.59l2.99-14.25a1 1 0 0 0-.15-1.15zM9.4 13.7l8.2-5.4-6.4 6.8-.3 2.5-1.1-3.3-3.1-1 2.7.4z" />
          </svg>
        </a>

        <button
          type="button"
          onClick={handleCopyLink}
          title={copiedState === 'link' ? (isVi ? 'Đã chép liên kết' : 'Link copied') : (isVi ? 'Sao chép liên kết' : 'Copy link')}
          aria-label={isVi ? 'Sao chép liên kết' : 'Copy link'}
          className={`${iconBtnBase} ${neutralBtnClass}`}
        >
          {copiedState === 'link' ? (
            <Check className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          ) : (
            <Link2 className="w-4 h-4" />
          )}
        </button>

        {variant === 'bar' && (
          <button
            type="button"
            onClick={handleNativeShare}
            title={isVi ? 'Chia sẻ nhanh' : 'Quick Share'}
            aria-label={isVi ? 'Chia sẻ nhanh' : 'Quick Share'}
            className={`${iconBtnBase} border-transparent bg-[#00552B] hover:bg-[#003D25] text-white`}
          >
            <Share2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
