export interface StoredSocialFlowUtm {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  promo_code: string;
  landing_path: string;
  captured_at: string;
}

const UTM_STORAGE_KEY = 'roar_sf_utm_attribution_v1';
const LAST_BEACON_KEY = 'roar_sf_utm_last_beacon_v1';

export function getStoredSocialFlowUtm(): StoredSocialFlowUtm | null {
  try {
    const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSocialFlowUtm;
    return parsed?.utm_source ? parsed : null;
  } catch {
    return null;
  }
}

export function captureSocialFlowUtmFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    const source = (params.get('utm_source') || '').trim().toLowerCase().slice(0, 60);
    const medium = (params.get('utm_medium') || 'social').trim().toLowerCase().slice(0, 60);
    const campaign = (params.get('utm_campaign') || '').trim().slice(0, 80);
    const code = (params.get('code') || params.get('promo') || '').trim().toUpperCase().slice(0, 40);

    if (!source && !campaign) return;

    const record: StoredSocialFlowUtm = {
      utm_source: source || 'socialflow',
      utm_medium: medium || 'social',
      utm_campaign: campaign || (code ? `promo_${code.toLowerCase()}` : 'roar_organic'),
      promo_code: code,
      landing_path: window.location.pathname.slice(0, 140),
      captured_at: new Date().toISOString(),
    };
    window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(record));

    const beaconSig = `${record.utm_source}|${record.utm_campaign}|${record.promo_code}|${record.landing_path}`;
    if (window.sessionStorage.getItem(LAST_BEACON_KEY) === beaconSig) return;
    window.sessionStorage.setItem(LAST_BEACON_KEY, beaconSig);

    fetch('/api/socialflow/track-utm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: 'visit',
        utm_source: record.utm_source,
        utm_medium: record.utm_medium,
        utm_campaign: record.utm_campaign,
        promo_code: record.promo_code,
        revenue_vnd: 0,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // non-fatal client tracking
  }
}

export function trackSocialFlowUtmConversion(params: {
  eventType: 'order' | 'b2b_inquiry';
  revenueVnd?: number;
  promoCode?: string;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const stored = getStoredSocialFlowUtm();
    const promo = (params.promoCode || stored?.promo_code || '').trim().toUpperCase().slice(0, 40);
    if (!stored && !promo) return;

    fetch('/api/socialflow/track-utm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: params.eventType,
        utm_source: stored?.utm_source || 'direct_promo',
        utm_medium: stored?.utm_medium || 'social',
        utm_campaign: stored?.utm_campaign || (promo ? `promo_${promo.toLowerCase()}` : 'roar_campaign'),
        promo_code: promo,
        revenue_vnd: Math.max(0, Math.round(Number(params.revenueVnd || 0))),
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // non-fatal conversion tracking
  }
}
