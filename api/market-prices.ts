import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchLiveMarketPricesPayload } from '../server/liveMarketPayload.ts';

type ServerlessReq = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type ServerlessRes = ServerResponse & {
  status?: (code: number) => ServerlessRes;
  json?: (body: unknown) => void;
};

function sendJson(res: ServerlessRes, statusCode: number, body: unknown, cacheControl: string): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode);
    res.json(body);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(body));
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { error: 'Method not allowed' }, 'no-store');
    return;
  }

  const parsedUrl = new URL(req.url || '/api/market-prices', 'https://roarcoffee.vn');
  const refreshParam = req.query?.refresh ?? parsedUrl.searchParams.get('refresh');
  const forceRefresh = refreshParam === '1' || refreshParam === 'true';

  try {
    const payload = await fetchLiveMarketPricesPayload({ forceRefresh });
    const cacheHeader = forceRefresh
      ? 'public, max-age=0, s-maxage=30, stale-while-revalidate=120'
      : 'public, max-age=60, s-maxage=300, stale-while-revalidate=900';
    sendJson(res, 200, payload, cacheHeader);
  } catch {
    sendJson(res, 503, { error: 'Unable to sync live market prices' }, 'no-store');
  }
}
