import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Consolidated Vercel Serverless Function: GET /api/health
 * Also serves GET /api/system/operating-mode via vercel.json rewrite (`?view=operating-mode`)
 * to keep total Vercel serverless functions safely under Hobby's 12-function cap.
 */
export default function handler(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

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

  const rawUrl = String(req.url || '/api/health');
  let isOperatingMode = rawUrl.includes('operating-mode');
  try {
    const parsed = new URL(rawUrl, 'https://roarcoffee.vn');
    if (parsed.searchParams.get('view') === 'operating-mode') {
      isOperatingMode = true;
    }
  } catch {
    // keep default
  }

  if (isOperatingMode) {
    const demoSwitchDisabled =
      String(process.env.ROAR_ERP_DISABLE_DEMO_SWITCH || '').trim().toLowerCase() === 'true';
    const hasStrongAuthSecret = String(process.env.AUTH_SECRET || '').trim().length >= 32;
    const isVercel = Boolean(process.env.VERCEL);

    res.end(
      JSON.stringify({
        mode: 'preview',
        deploymentPlatform: 'vercel',
        labelVi: 'Vercel Preview Mode (An toàn — Không ghi giao dịch thật lên filesystem tạm)',
        descriptionVi:
          'Ứng dụng đang chạy theo chiến lược Vercel First (Preview/Demo). Filesystem serverless là tạm thời; giao dịch thương mại thật không được ghi vào temp FS, mock DB hay localStorage.',
        isProductionEnv: process.env.NODE_ENV === 'production',
        hasStrongAuthSecret,
        demoSwitchDisabled,
        persistentStorageConfigured: false,
        storageVerifiedWritable: false,
        storageEngine: 'firestore_and_static_snapshot',
        serverlessEphemeralWarning: true,
        commercialTransactionsAllowed: false,
        productionActivationLocked: true,
        deferredServicesActive: false,
        backendReachable: true,
        vercelRuntime: isVercel,
        checkedAt: new Date().toISOString(),
      })
    );
    return;
  }

  res.end(
    JSON.stringify({
      ok: true,
      service: 'roar-coffee-vercel',
      deploymentPlatform: 'vercel',
      mode: 'preview',
      commercialTransactionsAllowed: false,
      productionActivationLocked: true,
      timestamp: new Date().toISOString(),
    })
  );
}
