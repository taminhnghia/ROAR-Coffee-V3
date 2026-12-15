import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchLiveVietcombankRate } from '../../server/liveMarketPayload.ts';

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

  const parsedUrl = new URL(req.url || '/api/exchange-rate/vietcombank', 'https://roarcoffee.vn');
  const refreshParam = req.query?.refresh ?? parsedUrl.searchParams.get('refresh');
  const force = refreshParam === '1' || refreshParam === 'true';

  try {
    const rate = await fetchLiveVietcombankRate({ force });
    const cacheHeader = force
      ? 'public, max-age=0, s-maxage=30, stale-while-revalidate=120'
      : 'public, max-age=60, s-maxage=300, stale-while-revalidate=900';
    sendJson(res, 200, { rate }, cacheHeader);
  } catch {
    sendJson(res, 503, { error: 'Unable to fetch Vietcombank exchange rate' }, 'no-store');
  }
}
