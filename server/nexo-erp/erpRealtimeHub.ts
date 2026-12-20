import crypto from 'crypto';
import type { Request, Response } from 'express';

export type ErpRealtimeEventType =
  | 'connected'
  | 'order:web_to_erp'
  | 'order:erp_to_web'
  | 'erp:state_updated'
  | 'bridge:synced';

export interface ErpRealtimeEventPayload {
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

interface RealtimeClient {
  id: string;
  res: Response;
  connectedAt: string;
}

const clients = new Map<string, RealtimeClient>();
const recentEvents: ErpRealtimeEventPayload[] = [];

function writeSseFrame(res: Response, eventName: string, data: unknown): void {
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export function attachErpRealtimeClient(req: Request, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = `sse_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  clients.set(clientId, {
    id: clientId,
    res,
    connectedAt: new Date().toISOString(),
  });

  writeSseFrame(res, 'erp_sync', {
    id: `conn_${clientId}`,
    type: 'connected',
    source: 'system',
    summary: 'Kết nối đồng bộ thời gian thực ROAR Coffee Website ↔ ERP thành công.',
    at: new Date().toISOString(),
  } satisfies ErpRealtimeEventPayload);

  const heartbeat = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(heartbeat);
      clients.delete(clientId);
      return;
    }
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      clients.delete(clientId);
    }
  }, 25_000);

  const cleanup = () => {
    clearInterval(heartbeat);
    clients.delete(clientId);
  };

  req.on('close', cleanup);
  req.on('end', cleanup);
  res.on('error', cleanup);
}

export function broadcastErpRealtimeEvent(
  event: Omit<ErpRealtimeEventPayload, 'id' | 'at'> & { id?: string; at?: string }
): ErpRealtimeEventPayload {
  const payload: ErpRealtimeEventPayload = {
    id: event.id || `evt_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    at: event.at || new Date().toISOString(),
    ...event,
  };

  recentEvents.unshift(payload);
  if (recentEvents.length > 40) recentEvents.length = 40;

  for (const [id, client] of clients.entries()) {
    if (client.res.writableEnded || client.res.destroyed) {
      clients.delete(id);
      continue;
    }
    try {
      writeSseFrame(client.res, 'erp_sync', payload);
    } catch {
      clients.delete(id);
    }
  }
  return payload;
}

export function getRealtimeClientCount(): number {
  return clients.size;
}

export function getRecentRealtimeEvents(): ErpRealtimeEventPayload[] {
  return recentEvents.slice(0, 20);
}
