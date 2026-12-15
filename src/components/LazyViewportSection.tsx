import React, { Suspense, useEffect, useRef, useState } from 'react';

interface LazyViewportSectionProps {
  children: React.ReactNode;
  minHeight?: string;
  rootMargin?: string;
  className?: string;
}

export const LazyViewportSection: React.FC<LazyViewportSectionProps> = ({
  children,
  minHeight = '220px',
  rootMargin = '280px 0px',
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const el = hostRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  const fallback = (
    <div
      style={{ minHeight }}
      className="w-full rounded-2xl bg-[#202020]/[0.03] dark:bg-white/[0.03] border border-[#202020]/6 dark:border-white/6 animate-pulse"
      aria-hidden="true"
    />
  );

  return (
    <div ref={hostRef} className={className}>
      {visible ? <Suspense fallback={fallback}>{children}</Suspense> : fallback}
    </div>
  );
};
