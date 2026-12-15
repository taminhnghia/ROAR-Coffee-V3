import React, { useEffect, useRef, useState } from 'react';

export type ScrollRevealVariant = 'header' | 'card' | 'section';

interface ScrollRevealProps {
  children: React.ReactNode;
  variant?: ScrollRevealVariant;
  /** Row-based stagger index (modulo `columns`) for crisp rhythmic entrance */
  staggerIndex?: number;
  /** Number of columns per row for stagger reset (defaults to 4) */
  columns?: number;
  /** Explicit delay in ms (overrides staggerIndex when provided) */
  delayMs?: number;
  className?: string;
  as?: 'div' | 'header' | 'article' | 'section';
  id?: string;
}

type RevealCallback = () => void;

const listenerMap = new WeakMap<Element, RevealCallback>();
const pendingElements = new Set<Element>();
let sharedObserver: IntersectionObserver | null = null;
let fallbackListenersBound = false;
let sweepRaf: number | null = null;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function revealElement(el: Element): void {
  const cb = listenerMap.get(el);
  if (cb) {
    cb();
    listenerMap.delete(el);
  }
  pendingElements.delete(el);
  sharedObserver?.unobserve(el);
}

function sweepVisibleElements(): void {
  sweepRaf = null;
  if (typeof window === 'undefined' || pendingElements.size === 0) return;
  const viewH = window.innerHeight || document.documentElement.clientHeight || 800;
  for (const el of Array.from(pendingElements)) {
    if (!el.isConnected) {
      pendingElements.delete(el);
      listenerMap.delete(el);
      continue;
    }
    const rect = el.getBoundingClientRect();
    // Reveal if inside viewport, approaching bottom edge, or already scrolled above viewport
    if (rect.top <= viewH + 120) {
      revealElement(el);
    }
  }
}

function scheduleSweep(): void {
  if (typeof window === 'undefined' || sweepRaf !== null) return;
  sweepRaf = window.requestAnimationFrame(sweepVisibleElements);
}

function ensureFallbackListeners(): void {
  if (typeof window === 'undefined' || fallbackListenersBound) return;
  fallbackListenersBound = true;
  window.addEventListener('scroll', scheduleSweep, { passive: true });
  window.addEventListener('resize', scheduleSweep, { passive: true });
}

function getSharedObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return null;
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0 || entry.boundingClientRect.top <= (window.innerHeight || 800) + 80) {
            revealElement(entry.target);
          }
        }
      },
      {
        threshold: 0.01,
        rootMargin: '80px 0px 80px 0px',
      }
    );
  }
  return sharedObserver;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  variant = 'section',
  staggerIndex,
  columns = 4,
  delayMs,
  className = '',
  as = 'div',
  id,
}) => {
  const ref = useRef<HTMLElement | null>(null);
  const reduced = prefersReducedMotion();
  const [visible, setVisible] = useState<boolean>(reduced);
  const [settled, setSettled] = useState<boolean>(reduced);

  const computedDelay =
    typeof delayMs === 'number'
      ? Math.max(0, Math.min(420, delayMs))
      : typeof staggerIndex === 'number'
        ? (staggerIndex % Math.max(1, columns)) * 65
        : 0;

  useEffect(() => {
    if (reduced) {
      setVisible(true);
      setSettled(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const triggerReveal = () => {
      setVisible(true);
    };

    // If element is already inside or above the viewport on mount, animate smoothly on next frame
    const rect = node.getBoundingClientRect();
    const viewH = window.innerHeight || document.documentElement.clientHeight || 800;
    if (rect.top <= viewH + 80) {
      const raf = window.requestAnimationFrame(triggerReveal);
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = getSharedObserver();
    if (!observer) {
      triggerReveal();
      return;
    }

    ensureFallbackListeners();
    listenerMap.set(node, triggerReveal);
    pendingElements.add(node);
    observer.observe(node);

    // Secondary layout check after async images/sections settle
    const postLayoutTimer = window.setTimeout(() => {
      if (!node.isConnected) return;
      const r = node.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      if (r.top <= vh + 120) {
        revealElement(node);
      }
    }, 350);

    return () => {
      window.clearTimeout(postLayoutTimer);
      listenerMap.delete(node);
      pendingElements.delete(node);
      observer.unobserve(node);
    };
  }, [reduced]);

  useEffect(() => {
    if (!visible || settled) return;
    const timer = window.setTimeout(() => {
      setSettled(true);
    }, computedDelay + 780);
    return () => window.clearTimeout(timer);
  }, [visible, settled, computedDelay]);

  const variantClass =
    variant === 'header'
      ? 'roar-reveal-header'
      : variant === 'card'
        ? 'roar-reveal-card'
        : 'roar-reveal';

  const revealClasses = settled
    ? ''
    : `${variantClass}${visible ? ' is-visible' : ''}`;

  const mergedClassName = [revealClasses, className].filter(Boolean).join(' ');
  const style =
    !settled && computedDelay > 0
      ? ({ '--reveal-delay': `${computedDelay}ms` } as React.CSSProperties)
      : undefined;

  const Tag = as as React.ElementType;

  return (
    <Tag ref={ref} id={id} className={mergedClassName} style={style}>
      {children}
    </Tag>
  );
};
