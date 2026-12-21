import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Vercel Serverless Function: GET /api/health
 * Zero-secret liveness probe for Vercel First deployments.
 */
export default function handler(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  res.statusCode = 200;
  if (method === 'HEAD') {
    res.end();
    return;
  }

  res.end(
    JSON.stringify({
      ok: true,
      service: 'roar-coffee-vercel',
      deploymentPlatform: 'vercel',
      mode: 'preview',
      commercialTransactionsAllowed: false,
      timestamp: new Date().toISOString(),
    })
  );
}
