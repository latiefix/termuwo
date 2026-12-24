import React, { useEffect, useRef } from 'react';
import {
  DEFAULT_RUNTIME_CONFIG,
  sanitizeClarityId,
  sanitizeCloudflareToken,
  sanitizeGa4Id,
  sanitizeGtmId,
  sanitizeMetaPixelId,
  sanitizeVerificationToken,
  type TrackingConfig,
} from '../game/config';

type TrackingWin = Window & {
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
};

const activeTrackingState: {
  metaPixelId: string;
  gtmId: string;
  ga4Id: string;
  trackGameplayEvents: boolean;
  disabled: boolean;
} = {
  metaPixelId: '',
  gtmId: '',
  ga4Id: '',
  trackGameplayEvents: true,
  disabled: false,
};

type FbqStub = NonNullable<TrackingWin['fbq']>;

function ensureMetaPixelStub(win: TrackingWin): void {
  if (typeof win.fbq === 'function') return;
  const fbqFunc: FbqStub = Object.assign(
    function (...args: unknown[]) {
      if (fbqFunc.callMethod) {
        fbqFunc.callMethod(...args);
      } else {
        fbqFunc.queue = fbqFunc.queue || [];
        fbqFunc.queue.push(args);
      }
    },
    {
      loaded: true,
      version: '2.0',
      queue: [] as unknown[],
    }
  );
  fbqFunc.push = fbqFunc;
  win.fbq = fbqFunc;
  if (!win._fbq) {
    win._fbq = fbqFunc;
  }
}

function ensureGtagStub(win: TrackingWin): void {
  win.dataLayer = win.dataLayer || [];
  if (typeof win.gtag !== 'function') {
    win.gtag = function (...args: unknown[]) {
      win.dataLayer?.push(args);
    };
  }
}

export function emitTrackingEvent(
  eventName: string,
  params: Record<string, string | number | boolean> = {}
): void {
  if (typeof window === 'undefined') return;
  if (activeTrackingState.disabled || !activeTrackingState.trackGameplayEvents) return;
  const cleanName = eventName.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 48);
  if (!cleanName) return;

  const win = window as TrackingWin;
  try {
    if (activeTrackingState.gtmId) {
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({
        event: cleanName,
        ...params,
      });
    }
    if (activeTrackingState.ga4Id && typeof win.gtag === 'function') {
      win.gtag('event', cleanName, params);
    }
    if (activeTrackingState.metaPixelId && typeof win.fbq === 'function') {
      win.fbq('trackCustom', cleanName, params);
    }
  } catch {
    // Abaikan error dari tracker eksternal / adblock
  }
}

export const TrackingScripts: React.FC<{
  tracking?: TrackingConfig;
  disabled?: boolean;
}> = ({ tracking = DEFAULT_RUNTIME_CONFIG.tracking, disabled = false }) => {
  const initMetaRef = useRef<string>('');
  const initGtmRef = useRef<string>('');
  const initGa4Ref = useRef<string>('');

  const safeMetaId =
    !disabled && tracking.enableMetaPixel ? sanitizeMetaPixelId(tracking.metaPixelId) : '';
  const safeGtmId =
    !disabled && tracking.enableGtm ? sanitizeGtmId(tracking.gtmId) : '';
  const safeGa4Id =
    !disabled && tracking.enableGa4 ? sanitizeGa4Id(tracking.ga4Id) : '';
  const safeVerification = !disabled
    ? sanitizeVerificationToken(tracking.googleSiteVerification)
    : '';
  const safeBingVerification =
    !disabled && tracking.enableBingVerification
      ? sanitizeVerificationToken(tracking.bingSiteVerification)
      : '';
  const safeClarityId =
    !disabled && tracking.enableClarity ? sanitizeClarityId(tracking.clarityProjectId) : '';
  const safeCfToken =
    !disabled && tracking.enableCloudflareAnalytics
      ? sanitizeCloudflareToken(tracking.cloudflareBeaconToken)
      : '';

  useEffect(() => {
    activeTrackingState.metaPixelId = safeMetaId;
    activeTrackingState.gtmId = safeGtmId;
    activeTrackingState.ga4Id = safeGa4Id;
    activeTrackingState.trackGameplayEvents = tracking.trackGameplayEvents;
    activeTrackingState.disabled = disabled;
  }, [disabled, safeGa4Id, safeGtmId, safeMetaId, tracking.trackGameplayEvents]);

  // Google Site Verification Meta Tag
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const selector = 'meta[name="google-site-verification"][data-termul-verify="true"]';
    const existing = document.querySelector(selector);
    if (!safeVerification) {
      existing?.remove();
      return;
    }
    if (existing instanceof HTMLMetaElement) {
      existing.content = safeVerification;
    } else {
      const meta = document.createElement('meta');
      meta.name = 'google-site-verification';
      meta.content = safeVerification;
      meta.setAttribute('data-termul-verify', 'true');
      document.head.appendChild(meta);
    }
  }, [safeVerification]);

  // Meta Pixel Loader
  useEffect(() => {
    if (!safeMetaId || typeof document === 'undefined' || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const win = window as TrackingWin;
    ensureMetaPixelStub(win);

    if (!document.querySelector('script[data-termul-meta-pixel="true"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      script.setAttribute('data-termul-meta-pixel', 'true');
      script.onerror = () => {
        // Abaikan jika adblock memblokir fbevents.js
      };
      document.head.appendChild(script);
    }

    if (initMetaRef.current !== safeMetaId && typeof win.fbq === 'function') {
      initMetaRef.current = safeMetaId;
      win.fbq('init', safeMetaId);
      win.fbq('track', 'PageView');
    }
  }, [safeMetaId]);

  // Google Tag Manager Loader
  useEffect(() => {
    if (!safeGtmId || typeof document === 'undefined' || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (initGtmRef.current === safeGtmId) return;

    const win = window as TrackingWin;
    win.dataLayer = win.dataLayer || [];
    win.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(safeGtmId)}`;
    script.setAttribute('data-termul-gtm', safeGtmId);
    script.onerror = () => {
      // Abaikan jika adblock memblokir gtm.js
    };
    document.head.appendChild(script);
    initGtmRef.current = safeGtmId;
  }, [safeGtmId]);

  // Google Analytics 4 (gtag.js) Loader
  useEffect(() => {
    if (!safeGa4Id || typeof document === 'undefined' || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const win = window as TrackingWin;
    ensureGtagStub(win);

    if (!document.querySelector(`script[data-termul-ga4="${safeGa4Id}"]`)) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(safeGa4Id)}`;
      script.setAttribute('data-termul-ga4', safeGa4Id);
      script.onerror = () => {
        // Abaikan jika adblock memblokir gtag.js
      };
      document.head.appendChild(script);
    }

    if (initGa4Ref.current !== safeGa4Id && typeof win.gtag === 'function') {
      initGa4Ref.current = safeGa4Id;
      win.gtag('js', new Date());
      win.gtag('config', safeGa4Id, { anonymize_ip: true });
    }
  }, [safeGa4Id]);

  // Bing Webmaster Site Verification Meta Tag
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const selector = 'meta[name="msvalidate.01"][data-termul-bing="true"]';
    const existing = document.querySelector(selector);
    if (!safeBingVerification) {
      existing?.remove();
      return;
    }
    if (existing instanceof HTMLMetaElement) {
      existing.content = safeBingVerification;
    } else {
      const meta = document.createElement('meta');
      meta.name = 'msvalidate.01';
      meta.content = safeBingVerification;
      meta.setAttribute('data-termul-bing', 'true');
      document.head.appendChild(meta);
    }
  }, [safeBingVerification]);

  // Microsoft Clarity (Heatmap & Session Replay)
  useEffect(() => {
    if (!safeClarityId || typeof document === 'undefined' || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const marker = `script[data-termul-clarity="${safeClarityId}"]`;
    if (document.querySelector(marker)) return;

    const w = window as unknown as Record<string, unknown>;
    if (typeof w.clarity !== 'function') {
      const qFn = function (...args: unknown[]) {
        ((qFn as unknown as { q: unknown[][] }).q = (qFn as unknown as { q: unknown[][] }).q || []).push(args);
      };
      w.clarity = qFn;
    }

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${encodeURIComponent(safeClarityId)}`;
    script.setAttribute('data-termul-clarity', safeClarityId);
    script.onerror = () => {};
    document.head.appendChild(script);
  }, [safeClarityId]);

  // Cloudflare Web Analytics Beacon
  useEffect(() => {
    if (!safeCfToken || typeof document === 'undefined' || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const marker = `script[data-termul-cf-beacon="${safeCfToken}"]`;
    if (document.querySelector(marker)) return;

    const script = document.createElement('script');
    script.defer = true;
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.setAttribute('data-cf-beacon', JSON.stringify({ token: safeCfToken }));
    script.setAttribute('data-termul-cf-beacon', safeCfToken);
    script.onerror = () => {};
    document.body.appendChild(script);
  }, [safeCfToken]);

  return null;
};
