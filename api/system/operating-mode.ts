import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Vercel Serverless Function: GET /api/system/operating-mode
 *
 * Returns an honest, zero-secret runtime posture for Vercel deployments.
 * Vercel's serverless filesystem is ephemeral, so real commercial transactions
 * are explicitly flagged as disallowed until persistent commercial infra
 * is approved and connected.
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

  const demoSwitchDisabled =
    String(process.env.ROAR_ERP_DISABLE_DEMO_SWITCH || '').trim().toLowerCase() === 'true';
  const hasStrongAuthSecret = String(process.env.AUTH_SECRET || '').trim().length >= 32;
  const isVercel = Boolean(process.env.VERCEL);

  res.statusCode = 200;
  if (method === 'HEAD') {
    res.end();
    return;
  }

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
      deferredServicesActive: false,
      backendReachable: true,
      vercelRuntime: isVercel,
      checkedAt: new Date().toISOString(),
    })
  );
}
