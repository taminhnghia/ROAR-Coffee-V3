import React, { useState } from 'react';
import { Coffee } from 'lucide-react';
import { resolveMediaUrl } from '../lib/media';
import { AdaptiveLogo } from './AdaptiveLogo';

export type MediaBrandMark = 'none' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

interface MediaImageProps {
  imageKey?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
  brandMark?: MediaBrandMark;
  priority?: boolean;
  sizes?: string;
  width?: number;
  height?: number;
}

const BRAND_MARK_POSITION_CLASSES: Record<Exclude<MediaBrandMark, 'none'>, string> = {
  'top-left': 'top-2.5 left-2.5',
  'top-right': 'top-2.5 right-2.5',
  'bottom-left': 'bottom-2.5 left-2.5',
  'bottom-right': 'bottom-2.5 right-2.5',
};

export const MediaImage: React.FC<MediaImageProps> = ({
  imageKey,
  alt,
  className = 'w-full h-full object-cover',
  aspectClass = '',
  brandMark = 'none',
  priority = false,
  sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw',
  width,
  height,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(priority);
  const src = resolveMediaUrl(imageKey);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#003D25] to-[#00552B] text-[#F8F5EF] p-6 text-center ${aspectClass}`}
      >
        <Coffee className="w-8 h-8 mb-2 text-[#C6A667]" />
        <span className="text-xs font-medium tracking-wide opacity-90">{alt}</span>
      </div>
    );
  }

  const imgEl = (
    <img
      src={src}
      alt={alt}
      sizes={sizes}
      width={width}
      height={height}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
    />
  );

  if (brandMark === 'none') {
    return imgEl;
  }

  return (
    <span className="relative block w-full h-full overflow-hidden">
      {imgEl}
      <span
        aria-hidden="true"
        className={`pointer-events-none select-none absolute ${BRAND_MARK_POSITION_CLASSES[brandMark]} z-10 px-1.5 py-0.5 rounded-md bg-white/90 dark:bg-[#0E1512]/90 backdrop-blur-sm border border-[#C6A667]/45 shadow-sm inline-flex items-center`}
      >
        <AdaptiveLogo variant="horizontal" surface="auto" darkTone="gold" size="2xs" />
      </span>
    </span>
  );
};
