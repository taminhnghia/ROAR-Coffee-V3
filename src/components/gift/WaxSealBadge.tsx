import React from 'react';
import { OFFICIAL_LOGOS, resolveMediaUrl } from '../../lib/media';
import {
  getPersonalityById,
  getSealFinishSpec,
  type WaxSealFinishKey,
} from '../../lib/roarGiftCatalog';

interface WaxSealBadgeProps {
  sealCode?: string;
  finish?: WaxSealFinishKey | string;
  monogram?: string;
  effect3d?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  breaking?: boolean;
  label?: string;
  onClick?: () => void;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
  xl: 'w-32 h-32',
};

export const WaxSealBadge: React.FC<WaxSealBadgeProps> = ({
  sealCode = 'roar_logo',
  finish = 'gold',
  monogram = '',
  effect3d = true,
  size = 'lg',
  interactive = false,
  breaking = false,
  label,
  onClick,
  className = '',
}) => {
  const spec = getSealFinishSpec(finish);
  const mascotSlug = sealCode.startsWith('mascot_') ? sealCode.replace('mascot_', '').replace('panther', 'black-panther') : '';
  const personality = mascotSlug ? getPersonalityById(mascotSlug) : null;
  const mascotImg = personality ? resolveMediaUrl(personality.image_key) : '';

  const renderInnerEmblem = () => {
    if (sealCode === 'roar_logo') {
      return (
        <span
          aria-hidden="true"
          className="block w-[68%] h-[38%]"
          style={{
            backgroundColor: spec.inkColor,
            WebkitMaskImage: `url("${OFFICIAL_LOGOS.horizontal}")`,
            maskImage: `url("${OFFICIAL_LOGOS.horizontal}")`,
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
          }}
        />
      );
    }

    if (personality && mascotImg) {
      return (
        <div className="relative w-[68%] h-[68%] rounded-full overflow-hidden border border-black/25 shadow-inner">
          <img
            src={mascotImg}
            alt={personality.title_en}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-110 contrast-110"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{ boxShadow: 'inset 0 0 8px rgba(0,0,0,0.45)' }}
          />
        </div>
      );
    }

    if (sealCode === 'coffee_bean') {
      return (
        <svg viewBox="0 0 40 40" className="w-[46%] h-[46%]" fill="none" aria-hidden="true">
          <ellipse cx="20" cy="20" rx="12" ry="15" transform="rotate(-22 20 20)" stroke={spec.inkColor} strokeWidth="2.4" />
          <path d="M16 7 C22 14, 18 25, 24 33" stroke={spec.inkColor} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    }

    if (sealCode === 'phin') {
      return (
        <svg viewBox="0 0 44 44" className="w-[50%] h-[50%]" fill="none" aria-hidden="true">
          <path d="M12 13 H32 L30 28 H14 Z" stroke={spec.inkColor} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M8 28 H36" stroke={spec.inkColor} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M15 9 H29" stroke={spec.inkColor} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 31 V36" stroke={spec.inkColor} strokeWidth="2" strokeLinecap="round" strokeDasharray="2 3" />
        </svg>
      );
    }

    if (sealCode === 'hoa_mai' || sealCode === 'hoa_dao') {
      return (
        <svg viewBox="0 0 44 44" className="w-[52%] h-[52%]" fill="none" aria-hidden="true">
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="22"
              cy="12"
              rx="5"
              ry="7.5"
              transform={`rotate(${deg} 22 22)`}
              stroke={spec.inkColor}
              strokeWidth="1.9"
            />
          ))}
          <circle cx="22" cy="22" r="3.2" fill={spec.inkColor} />
        </svg>
      );
    }

    if (sealCode === 'heart') {
      return (
        <svg viewBox="0 0 40 40" className="w-[46%] h-[46%]" fill="none" aria-hidden="true">
          <path
            d="M20 33 C20 33 7 24.5 7 15.2 C7 10.7 10.6 7.5 14.8 7.5 C17.3 7.5 19.2 8.9 20 10.6 C20.8 8.9 22.7 7.5 25.2 7.5 C29.4 7.5 33 10.7 33 15.2 C33 24.5 20 33 20 33 Z"
            stroke={spec.inkColor}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    if (sealCode === 'star') {
      return (
        <svg viewBox="0 0 40 40" className="w-[48%] h-[48%]" fill="none" aria-hidden="true">
          <path
            d="M20 5 L23.5 16.5 L35 20 L23.5 23.5 L20 35 L16.5 23.5 L5 20 L16.5 16.5 Z"
            stroke={spec.inkColor}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    if (sealCode === 'snowflake') {
      return (
        <svg viewBox="0 0 40 40" className="w-[48%] h-[48%]" fill="none" aria-hidden="true">
          <path d="M20 6 V34 M6 20 H34 M10 10 L30 30 M30 10 L10 30" stroke={spec.inkColor} strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="20" r="3.5" fill={spec.inkColor} />
        </svg>
      );
    }

    if (sealCode === 'monogram') {
      const letter = (monogram || 'R').trim().slice(0, 2).toUpperCase();
      return (
        <span className="font-serif font-bold tracking-wider text-xl sm:text-2xl leading-none" style={{ color: spec.inkColor }}>
          {letter}
        </span>
      );
    }

    if (sealCode === 'custom_name' || sealCode === 'corporate_crest') {
      const txt = (monogram || (sealCode === 'corporate_crest' ? 'ROAR B2B' : 'ROAR')).trim().slice(0, 10).toUpperCase();
      return (
        <span className="font-serif font-bold tracking-[0.12em] text-[10px] sm:text-xs text-center leading-tight px-2 break-words" style={{ color: spec.inkColor }}>
          {txt}
        </span>
      );
    }

    return (
      <span className="font-serif font-bold tracking-[0.18em] text-sm" style={{ color: spec.inkColor }}>
        ROAR
      </span>
    );
  };

  const innerStyle: React.CSSProperties = {
    background: spec.gradient,
    boxShadow: effect3d
      ? `0 0 0 4px ${spec.ringColor}, inset 0 3px 6px rgba(255,255,255,0.38), inset 0 -5px 10px rgba(0,0,0,0.45), 0 14px 32px ${spec.shadowColor}`
      : `0 0 0 2px ${spec.ringColor}, 0 6px 16px rgba(0,0,0,0.28)`,
  };

  const content = (
    <>
      {/* Embossed inner bevel ring */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[9%] rounded-full border"
        style={{
          borderColor: spec.inkColor,
          opacity: 0.34,
        }}
      />
      <div className="relative z-10 flex flex-col items-center justify-center w-full h-full">
        {renderInnerEmblem()}
        {label && size !== 'sm' && (
          <span
            className="text-[8px] sm:text-[9px] font-mono uppercase tracking-[0.16em] mt-1 font-semibold opacity-85"
            style={{ color: spec.inkColor }}
          >
            {label}
          </span>
        )}
      </div>
    </>
  );

  const sharedClass = `relative rounded-full flex items-center justify-center select-none transition-all duration-500 motion-reduce:transition-none ${SIZE_MAP[size]} ${
    breaking ? 'scale-125 opacity-0 rotate-12' : interactive ? 'hover:scale-105 active:scale-95 cursor-pointer' : ''
  } ${className}`;

  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={innerStyle}
        className={`${sharedClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C67E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B120F]`}
        aria-label={label || 'Tap to unseal wax seal'}
      >
        {content}
      </button>
    );
  }

  return (
    <div style={innerStyle} className={sharedClass} aria-hidden={!label}>
      {content}
    </div>
  );
};
