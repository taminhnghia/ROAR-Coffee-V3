import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
    ttq?: {
      load?: (id: string) => void;
      page?: () => void;
      track?: (event: string, data?: Record<string, unknown>) => void;
      methods?: string[];
      setAndDefer?: (t: unknown, e: string) => void;
      instance?: (t: string) => unknown;
      _i?: Record<string, unknown>;
      _t?: Record<string, number>;
      _o?: Record<string, unknown>;
    };
    zaloJSV3?: unknown;
    __roarPixelsLoaded?: {
      ga4?: string;
      meta?: string;
      tiktok?: string;
      zalo?: string;
    };
  }
}

const GA4_REGEX = /^(G-[A-Z0-9]{6,16}|AW-[0-9]{6,14}|GT-[A-Z0-9]{6,16})$/i;
const META_REGEX = /^[0-9]{10,20}$/;
const TIKTOK_REGEX = /^[A-Z0-9]{10,28}$/i;
const ZALO_REGEX = /^[A-Za-z0-9_-]{6,40}$/;

function injectScriptOnce(id: string, src: string, async = true) {
  if (typeof document === 'undefined') return;
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = async;
  script.src = src;
  document.head.appendChild(script);
}

/**
 * Runtime marketing & analytics pixel loader managed directly from Admin CMS settings.
 * Strictly validates IDs, skips /admin routes to avoid polluting analytics,
 * and fires clean SPA page views on route transitions.
 */
export function TrackingPixelsManager() {
  const { settings } = useStore();
  const location = useLocation();
  const lastTrackedPathRef = useRef<string>('');

  const isAdminRoute = /^\/(?:(?:vi|en)\/)?admin(?:\/|$)/.test(location.pathname);

  const ga4Id = String(settings?.tracking_ga4_id || '').trim();
  const metaPixelId = String(settings?.tracking_meta_pixel_id || '').trim();
  const tiktokPixelId = String(settings?.tracking_tiktok_pixel_id || '').trim();
  const zaloPixelId = String(settings?.tracking_zalo_pixel_id || '').trim();

  // 1. Initialize configured pixels once
  useEffect(() => {
    if (isAdminRoute || typeof window === 'undefined') return;
    if (!window.__roarPixelsLoaded) window.__roarPixelsLoaded = {};

    // Google Analytics 4 / Google Tag
    if (ga4Id && GA4_REGEX.test(ga4Id) && window.__roarPixelsLoaded.ga4 !== ga4Id) {
      window.dataLayer = window.dataLayer || [];
      if (!window.gtag) {
        window.gtag = function gtag(...args: unknown[]) {
          window.dataLayer?.push(args);
        };
      }
      injectScriptOnce(
        'roar-ga4-script',
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`
      );
      window.gtag('js', new Date());
      window.gtag('config', ga4Id, { send_page_view: false });
      window.__roarPixelsLoaded.ga4 = ga4Id;
    }

    // Meta / Facebook Pixel
    if (
      metaPixelId &&
      META_REGEX.test(metaPixelId) &&
      window.__roarPixelsLoaded.meta !== metaPixelId
    ) {
      if (!window.fbq) {
        const fbqShim: NonNullable<Window['fbq']> = function fbq(...args: unknown[]) {
          if (fbqShim.callMethod) {
            fbqShim.callMethod(...args);
          } else {
            fbqShim.queue?.push(args);
          }
        };
        fbqShim.push = fbqShim;
        fbqShim.loaded = true;
        fbqShim.version = '2.0';
        fbqShim.queue = [];
        window.fbq = fbqShim;
        window._fbq = fbqShim;
      }
      injectScriptOnce('roar-meta-pixel-script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', metaPixelId);
      window.__roarPixelsLoaded.meta = metaPixelId;
    }

    // TikTok Pixel
    if (
      tiktokPixelId &&
      TIKTOK_REGEX.test(tiktokPixelId) &&
      window.__roarPixelsLoaded.tiktok !== tiktokPixelId
    ) {
      injectScriptOnce(
        'roar-tiktok-pixel-script',
        `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(tiktokPixelId)}&lib=ttq`
      );
      window.__roarPixelsLoaded.tiktok = tiktokPixelId;
    }

    // Zalo Pixel
    if (
      zaloPixelId &&
      ZALO_REGEX.test(zaloPixelId) &&
      window.__roarPixelsLoaded.zalo !== zaloPixelId
    ) {
      injectScriptOnce(
        'roar-zalo-pixel-script',
        `https://s.zadn.vn/za.js?id=${encodeURIComponent(zaloPixelId)}`
      );
      window.__roarPixelsLoaded.zalo = zaloPixelId;
    }
  }, [isAdminRoute, ga4Id, metaPixelId, tiktokPixelId, zaloPixelId]);

  // 2. Fire SPA PageView across active trackers whenever pathname changes
  useEffect(() => {
    if (isAdminRoute || typeof window === 'undefined') return;
    const fullPath = `${location.pathname}${location.search}`;
    if (lastTrackedPathRef.current === fullPath) return;
    lastTrackedPathRef.current = fullPath;

    if (ga4Id && GA4_REGEX.test(ga4Id) && typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: fullPath,
        page_location: window.location.href,
        page_title: document.title,
      });
    }

    if (metaPixelId && META_REGEX.test(metaPixelId) && typeof window.fbq === 'function') {
      window.fbq('track', 'PageView');
    }

    if (
      tiktokPixelId &&
      TIKTOK_REGEX.test(tiktokPixelId) &&
      window.ttq &&
      typeof window.ttq.page === 'function'
    ) {
      try {
        window.ttq.page();
      } catch {
        // ignore sdk init race
      }
    }
  }, [isAdminRoute, location.pathname, location.search, ga4Id, metaPixelId, tiktokPixelId]);

  return null;
}

export function trackStorefrontEvent(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
    if (typeof window.fbq === 'function') {
      window.fbq('trackCustom', eventName, params || {});
    }
    if (window.ttq && typeof window.ttq.track === 'function') {
      window.ttq.track(eventName, params || {});
    }
  } catch {
    // Non-blocking analytics
  }
}
