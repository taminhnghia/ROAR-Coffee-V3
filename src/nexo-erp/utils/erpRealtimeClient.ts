import { isErpServerOfflineMode } from './erpResilientFetch';
import { getMemberToken } from './memberAuth';

export type ErpRealtimeEventType =
  | 'connected'
  | 'order:web_to_erp'
  | 'order:erp_to_web'
  | 'erp:state_updated'
  | 'bridge:synced';

export interface ErpRealtimeClientEvent {
  id: string;
  type: ErpRealtimeEventType;
  source: 'web' | 'erp' | 'system';
  orderCode?: string;
  orderId?: number;
  salesOrderId?: string;
  status?: string;
  paymentStatus?: string;
  actor?: string;
  summary?: string;
  at: string;
}

const CHANNEL_NAME = 'roar_erp_realtime_v1';
const seenIds = new Set<string>();

function markSeen(id: string): boolean {
  if (!id) return true;
  if (seenIds.has(id)) return false;
  seenIds.add(id);
  if (seenIds.size > 150) {
    const first = seenIds.values().next().value;
    if (first) seenIds.delete(first);
  }
  return true;
}

export function publishErpRealtimeLocalEvent(
  event: Omit<ErpRealtimeClientEvent, 'id' | 'at'> & { id?: string; at?: string }
): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const fullEvent: ErpRealtimeClientEvent = {
      id: event.id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      at: event.at || new Date().toISOString(),
      ...event,
    };
    const bc = new BroadcastChannel(CHANNEL_NAME);
    bc.postMessage(fullEvent);
    bc.close();
  } catch {
    // non-fatal
  }
}

export interface SubscribeErpRealtimeOptions {
  onEvent: (event: ErpRealtimeClientEvent) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export function subscribeErpRealtime(options: SubscribeErpRealtimeOptions): () => void {
  if (typeof window === 'undefined') return () => {};

  let closed = false;
  let es: EventSource | null = null;
  let retryTimer: number | null = null;
  let retryDelayMs = 2000;
  let bc: BroadcastChannel | null = null;

  const dispatch = (raw: ErpRealtimeClientEvent) => {
    if (!raw || !raw.type) return;
    if (!markSeen(raw.id)) return;
    options.onEvent(raw);
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (msg) => {
        if (msg.data && typeof msg.data === 'object') {
          dispatch(msg.data as ErpRealtimeClientEvent);
        }
      };
    } catch {
      bc = null;
    }
  }

  const connectSse = async () => {
    if (closed || isErpServerOfflineMode() || typeof EventSource === 'undefined') {
      options.onConnectionChange?.(false);
      return;
    }
    try {
      const token = getMemberToken();
      let url = '/api/erp/realtime/stream';
      if (token) {
        const ticketRes = await fetch('/api/erp/realtime/ticket', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        });
        if (!ticketRes.ok) {
          options.onConnectionChange?.(false);
          return;
        }
        const data = (await ticketRes.json()) as { ticket?: string };
        if (!data.ticket) {
          options.onConnectionChange?.(false);
          return;
        }
        url = `/api/erp/realtime/stream?ticket=${encodeURIComponent(data.ticket)}`;
      }
      if (closed) return;
      es = new EventSource(url, { withCredentials: true });

      es.addEventListener('erp_sync', (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as ErpRealtimeClientEvent;
          if (parsed.type === 'connected') {
            retryDelayMs = 2000;
            options.onConnectionChange?.(true);
            return;
          }
          dispatch(parsed);
        } catch {
          // ignore malformed frames
        }
      });

      es.onopen = () => {
        retryDelayMs = 2000;
        options.onConnectionChange?.(true);
      };

      es.onerror = () => {
        options.onConnectionChange?.(false);
        if (es) {
          es.close();
          es = null;
        }
        if (closed || isErpServerOfflineMode()) return;
        retryTimer = window.setTimeout(() => {
          retryDelayMs = Math.min(30_000, Math.round(retryDelayMs * 1.8));
          void connectSse();
        }, retryDelayMs);
      };
    } catch {
      options.onConnectionChange?.(false);
    }
  };

  connectSse();

  return () => {
    closed = true;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (es) {
      es.close();
      es = null;
    }
    if (bc) {
      bc.close();
      bc = null;
    }
  };
}
