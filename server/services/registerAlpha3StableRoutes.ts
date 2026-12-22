/**
 * ROAR DOS 4.0 Alpha 4 — Unified Operations API Routes
 *
 * Mounted in server.ts immediately before the Global JSON Error Middleware.
 * Enforces:
 * - Live SQLite RBAC resolution (never trusts stale token roles)
 * - Segregation of duties across Confirm, Reserve, Issue, Record Payment,
 *   Approve Refund, Complete, Adjust Stock, and View Financial Reports
 * - Tenant / Company / Branch / Warehouse scoping
 * - Scoped, conflict-detecting idempotency (409 on payload/owner mismatch)
 */

import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import type Database from 'better-sqlite3';
import {
  type AdminPermission,
  type AuthedRequest,
  requireAdmin,
  resolveEffectiveAdminPermissions,
  SCOPED_PERMISSION_REGISTRY,
} from '../auth.ts';
import { GoogleGenAI } from '@google/genai';
import { APP_VERSION } from '../../src/lib/appVersion.ts';
import {
  adjustInventoryPosition,
  approveOrderRefund,
  approvePriceList,
  calculateAuthoritativeOrderQuote,
  cancelOrReturnOrder,
  completeOrderIfEligible,
  ConflictError,
  createAndOptionallyApproveTradePolicy,
  createPriceListDraft,
  createUnifiedOrder,
  emitDomainOutboxEvent,
  ensureAlpha3StableTables,
  ForbiddenScopeError,
  getB2bCreditAgingAndStatement,
  getExecutiveIntelligenceSummary,
  getLiveReconciliationSummary,
  getManagementCockpitSummary,
  getMasterDataConsistency,
  getMasterDataSummary,
  getOperatingModeStatus,
  getOrCreateOrderLifecycle,
  getOrderPaymentSummary,
  getProductionAndCostingSummary,
  getUnifiedInventoryPositions,
  GRANULAR_OPERATIONS_PERMISSIONS,
  type GranularOperationsPermission,
  issueB2bCreditNote,
  issueOrderInventory,
  ORDER_TRANSITIONS,
  recordOrderPayment,
  recordVerifiedSkuCost,
  reserveOrderInventory,
  setB2bCreditHold,
  transitionOrderLifecycle,
} from './roarDomainServices.ts';

export interface RegisterAlpha3StableDeps {
  db: Database.Database;
  isExternalDataDir: boolean;
  isAuthSecretConfigured: boolean;
}

const ALLOWED_GRANULAR_KEYS = new Set<string>([
  ...GRANULAR_OPERATIONS_PERMISSIONS,
  ...SCOPED_PERMISSION_REGISTRY,
]);

function checkStorageActuallyWritable(db: Database.Database, isExternalDataDir: boolean): boolean {
  if (!isExternalDataDir || process.env.VERCEL) return false;
  try {
    const dir = path.resolve(process.env.ROAR_DATA_DIR || 'data');
    const probe = path.join(dir, `.roar_write_probe_${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    const row = db.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
    return row?.ok === 1;
  } catch {
    return false;
  }
}

function resolveLiveOperationsPermissions(userRow: Record<string, unknown> | undefined) {
  const effective = resolveEffectiveAdminPermissions(userRow);
  if (
    !userRow ||
    effective.adminRole === 'revoked' ||
    effective.adminRole === 'unassigned' ||
    effective.adminRole === 'none'
  ) {
    return { adminRole: effective.adminRole, adminPermissions: [] as string[] };
  }
  const combined = new Set<string>(effective.adminPermissions || []);
  const rawJson = userRow.admin_permissions_json;
  if (typeof rawJson === 'string' && rawJson.trim()) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && ALLOWED_GRANULAR_KEYS.has(item)) {
            combined.add(item);
          }
        }
      }
    } catch {
      // ignore malformed json -> keep only validated base permissions
    }
  }
  return { adminRole: effective.adminRole, adminPermissions: Array.from(combined) };
}

/**
 * Segregation-of-duties permission mapper:
 * Having `orders` permission lets an operator confirm/reserve/issue/ship,
 * but does NOT automatically allow approving refunds, adjusting stock,
 * or viewing sensitive financial/COGS reports unless explicitly granted.
 */
function hasGranularPermission(
  effective: { adminRole: string; adminPermissions: string[] },
  required: GranularOperationsPermission | AdminPermission
): boolean {
  if (effective.adminRole === 'super_admin') return true;
  if (effective.adminRole === 'revoked' || effective.adminRole === 'unassigned' || effective.adminRole === 'none') {
    return false;
  }
  const perms = new Set(effective.adminPermissions || []);
  if (perms.has(required)) return true;

  switch (required) {
    case 'confirm_order':
    case 'reserve_inventory':
    case 'issue_inventory':
    case 'complete_order':
      return perms.has('orders');
    case 'record_payment':
      return perms.has('record_payment') || perms.has('finance.payment.approve.company');
    case 'approve_refund':
      return perms.has('approve_refund') || perms.has('finance.payment.approve.company');
    case 'adjust_stock':
      return perms.has('adjust_stock') || perms.has('inventory.adjustment.approve.company');
    case 'view_financial_reports':
      return perms.has('view_financial_reports') || perms.has('finance.period.close.company');
    case 'approve_credit_limit':
      return perms.has('approve_credit_limit');
    case 'approve_sku_cost':
      return perms.has('approve_sku_cost');
    case 'manage_price_list':
      return perms.has('manage_price_list');
    case 'approve_promotion':
      return perms.has('approve_promotion');
    default:
      return false;
  }
}

function getCallerScope(db: Database.Database, req: AuthedRequest): {
  tenantId: string;
  companyId: string;
  isSuperAdmin: boolean;
  effective: { adminRole: string; adminPermissions: string[] };
} {
  const user = req.authUser;
  const userRow = user
    ? (db
        .prepare('SELECT id, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
        .get(user.userId) as Record<string, unknown> | undefined)
    : undefined;
  const effective = resolveLiveOperationsPermissions(userRow);
  return {
    tenantId: user?.tenantId || 'roar_default',
    companyId: user?.companyId || 'roar-hq',
    isSuperAdmin: effective.adminRole === 'super_admin',
    effective,
  };
}

function requireGranularPermission(
  db: Database.Database,
  permission: GranularOperationsPermission | AdminPermission
) {
  return (req: AuthedRequest, res: express.Response, next: express.NextFunction): void => {
    requireAdmin(req, res, () => {
      const user = req.authUser;
      if (!user) {
        res.status(401).json({ error: 'Administrator authentication required' });
        return;
      }
      const userRow = db
        .prepare('SELECT id, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
        .get(user.userId) as Record<string, unknown> | undefined;
      const effective = resolveLiveOperationsPermissions(userRow);
      if (!hasGranularPermission(effective, permission)) {
        res.status(403).json({
          error: `Forbidden: thiếu quyền '${permission}' (tách bạch nhiệm vụ RBAC).`,
        });
        return;
      }
      next();
    });
  };
}

function handleDomainError(res: express.Response, err: unknown, fallback: string) {
  if (err instanceof ConflictError) {
    res.status(409).json({ ok: false, error: err.message });
    return;
  }
  if (err instanceof ForbiddenScopeError) {
    res.status(403).json({ ok: false, error: err.message });
    return;
  }
  res.status(400).json({ ok: false, error: err instanceof Error ? err.message : fallback });
}

export function registerAlpha3StableRoutes(app: express.Express, deps: RegisterAlpha3StableDeps): void {
  const { db, isExternalDataDir, isAuthSecretConfigured } = deps;
  ensureAlpha3StableTables(db);

  // Public-safe operating mode status (verifies actual writability, never leaks secrets)
  app.get('/api/system/operating-mode', (_req, res) => {
    res.status(200).json(
      getOperatingModeStatus({
        isExternalDataDir,
        isAuthSecretConfigured,
        storageVerifiedWritable: checkStorageActuallyWritable(db, isExternalDataDir),
      })
    );
  });

  // Public unified pricing service (never exposes COGS, uses ONLY approved price lists & policies)
  app.post('/api/pricing/calculate', (req: AuthedRequest, res) => {
    try {
      let customerRole: 'customer' | 'b2b_partner' | 'distributor' | 'horeca' = 'customer';
      let tenantId = 'roar_default';
      let companyId = 'roar-hq';
      if (req.authUser) {
        tenantId = req.authUser.tenantId || 'roar_default';
        companyId = req.authUser.companyId || 'roar-hq';
        const uRow = db.prepare('SELECT role, b2b_verified, admin_role, admin_permissions_json FROM users WHERE id = ?').get(req.authUser.userId) as Record<string, unknown> | undefined;
        const eff = resolveLiveOperationsPermissions(uRow);
        const isAllowedAdmin = eff.adminRole === 'super_admin' || hasGranularPermission(eff, 'orders') || hasGranularPermission(eff, 'manage_price_list');
        if (isAllowedAdmin && req.body?.customerRole) {
          const reqRole = String(req.body.customerRole);
          if (['customer', 'b2b_partner', 'distributor', 'horeca'].includes(reqRole)) {
            customerRole = reqRole as typeof customerRole;
          }
        } else if (Number(uRow?.b2b_verified || 0) === 1) {
          customerRole = 'b2b_partner';
        }
      }
      const quote = calculateAuthoritativeOrderQuote(db, {
        items: req.body?.items,
        voucherCode: req.body?.voucherCode,
        channel: req.body?.channel,
        customerRole,
        tenantId,
        companyId,
      });
      res.status(200).json({ ok: true, quote });
    } catch (err) {
      handleDomainError(res, err, 'Yêu cầu báo giá không hợp lệ.');
    }
  });

  // Unified Checkout API — B02 hardened: never trusts spoofed customerRole/tenantId/companyId for non-admin callers
  app.post('/api/unified/orders', (req: AuthedRequest, res) => {
    try {
      const headerKey = String(req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || '').trim();
      const bodyKey = String(req.body?.idempotencyKey || '').trim();
      const idempotencyKey = headerKey || bodyKey;
      const guestSession = String(req.headers['x-session-id'] || req.body?.sessionId || req.body?.customerEmail || '').trim().toLowerCase();
      const ownerScope = req.authUser ? `user:${req.authUser.userId}` : `guest:${guestSession}`;

      let isAuthorizedAdmin = false;
      let resolvedTenantId = 'roar_default';
      let resolvedCompanyId = 'roar-hq';
      let resolvedCustomerRole: 'customer' | 'b2b_partner' | 'distributor' | 'horeca' = 'customer';
      let resolvedChannel = req.body?.channel || 'web_shop';

      if (req.authUser) {
        const uRow = db
          .prepare('SELECT id, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
          .get(req.authUser.userId) as Record<string, unknown> | undefined;
        const eff = resolveLiveOperationsPermissions(uRow);
        isAuthorizedAdmin = eff.adminRole === 'super_admin' || hasGranularPermission(eff, 'orders');

        resolvedTenantId = isAuthorizedAdmin && req.body?.tenantId
          ? String(req.body.tenantId)
          : req.authUser.tenantId || 'roar_default';
        resolvedCompanyId = isAuthorizedAdmin && req.body?.companyId
          ? String(req.body.companyId)
          : req.authUser.companyId || 'roar-hq';

        // Never allow non-admin customer to spoof privileged customerRole (e.g. distributor/horeca)
        if (isAuthorizedAdmin && req.body?.customerRole && ['customer', 'b2b_partner', 'distributor', 'horeca'].includes(String(req.body.customerRole))) {
          resolvedCustomerRole = String(req.body.customerRole) as typeof resolvedCustomerRole;
        }
        // Check if caller has an approved B2B credit account owned by them (for legitimate B2B self-checkout)
        if (!isAuthorizedAdmin && req.body?.paymentMethod === 'b2b_credit' && req.body?.b2bCreditAccountId) {
          const ownAcc = db
            .prepare('SELECT customer_user_id FROM roar_b2b_credit_accounts WHERE id = ?')
            .get(Number(req.body.b2bCreditAccountId)) as { customer_user_id?: number | null } | undefined;
          if (ownAcc && ownAcc.customer_user_id && Number(ownAcc.customer_user_id) === Number(req.authUser.userId)) {
            resolvedCustomerRole = 'b2b_partner';
          }
        }
      } else {
        // Guest checkout cannot spoof privileged roles, tenants, companies, or B2B channels
        resolvedChannel = ['web_shop', 'gift_studio', 'affiliate'].includes(String(req.body?.channel))
          ? String(req.body.channel)
          : 'web_shop';
      }

      const result = createUnifiedOrder(db, {
        idempotencyKey,
        ownerScope,
        tenantId: resolvedTenantId,
        companyId: resolvedCompanyId,
        branchId: isAuthorizedAdmin ? String(req.body?.branchId || 'branch-hq') : 'branch-hq',
        warehouseId: isAuthorizedAdmin ? String(req.body?.warehouseId || 'wh-main') : 'wh-main',
        channel: resolvedChannel,
        userId: req.authUser?.userId || null,
        customerName: String(req.body?.customerName || ''),
        customerEmail: String(req.body?.customerEmail || ''),
        customerPhone: String(req.body?.customerPhone || ''),
        shippingAddress: String(req.body?.shippingAddress || ''),
        customerRole: resolvedCustomerRole,
        items: req.body?.items,
        voucherCode: req.body?.voucherCode,
        paymentMethod: req.body?.paymentMethod || 'cod',
        b2bCreditAccountId: req.body?.b2bCreditAccountId ? Number(req.body.b2bCreditAccountId) : undefined,
        reserveImmediately: Boolean(req.body?.reserveImmediately),
        isAuthorizedAdmin,
        notes: req.body?.notes,
        actorEmail: req.authUser?.email || String(req.body?.customerEmail || ''),
      });
      if (result.idempotentReplay) {
        res.setHeader('X-Idempotent-Replay', 'true');
      }
      res.status(201).json(result);
    } catch (err) {
      handleDomainError(res, err, 'Không thể tạo đơn hàng thống nhất.');
    }
  });

  // Admin deep health & integrity probe
  app.get('/api/system/health-deep', requireGranularPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    try {
      const integrity = db.pragma('integrity_check', { simple: true });
      const consistency = getMasterDataConsistency(db);
      const mode = getOperatingModeStatus({
        isExternalDataDir,
        isAuthSecretConfigured,
        storageVerifiedWritable: checkStorageActuallyWritable(db, isExternalDataDir),
      });
      const tableCount = Number(
        (db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as { c?: number })?.c || 0
      );
      res.status(200).json({
        ok: integrity === 'ok' && consistency.ok,
        integrity,
        tableCount,
        operatingMode: mode,
        consistency,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Lỗi kiểm tra hệ thống.' });
    }
  });

  // Admin Coffee Business Master Data Hub (19 groups)
  app.get('/api/master-data/summary', requireGranularPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    res.status(200).json({ ok: true, ...getMasterDataSummary(db) });
  });

  app.get('/api/master-data/consistency', requireGranularPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    res.status(200).json(getMasterDataConsistency(db));
  });

  // C06: Zero-secret System Health Center (accessible to overview admins)
  app.get('/api/system/health-center', requireGranularPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    try {
      const integrity = db.pragma('integrity_check', { simple: true });
      const consistency = getMasterDataConsistency(db);
      const mode = getOperatingModeStatus({
        isExternalDataDir,
        isAuthSecretConfigured,
        storageVerifiedWritable: checkStorageActuallyWritable(db, isExternalDataDir),
      });
      const tableCount = Number(
        (db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as { c?: number })?.c || 0
      );
      const missingConfig: string[] = [];
      if (!isAuthSecretConfigured) missingConfig.push('AUTH_SECRET (>= 32 ký tự)');
      if (!mode.demoSwitchDisabled) missingConfig.push('ROAR_ERP_DISABLE_DEMO_SWITCH=true');
      if (!mode.persistentStorageConfigured) missingConfig.push('ROAR_DATA_DIR (ổ đĩa bền vững ngoài serverless)');
      if (!String(process.env.GEMINI_API_KEY || '').trim()) missingConfig.push('GEMINI_API_KEY (tùy chọn cho AI Copilot)');

      const backupDir = path.resolve(process.env.ROAR_BACKUP_DIR || path.join(path.dirname(path.resolve('data/roar_coffee.db')), 'backups'));
      let backupCount = 0;
      try {
        if (fs.existsSync(backupDir)) {
          backupCount = fs.readdirSync(backupDir).filter((f) => f.endsWith('.db')).length;
        }
      } catch {
        backupCount = 0;
      }

      res.status(200).json({
        ok: integrity === 'ok' && consistency.ok,
        version: APP_VERSION,
        gitCommit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'unavailable_no_git_in_sandbox',
        platform: mode.deploymentPlatform,
        dataMode: mode.storageEngine,
        operatingMode: mode,
        productionActivationLocked: true,
        productionReady: false,
        statusMatrix: {
          frontendSpa: 'active',
          expressBackend: 'active',
          sqliteIntegrity: integrity,
          sqliteTables: tableCount,
          firebaseConfigured: Boolean(
            String(process.env.VITE_FIREBASE_PROJECT_ID || '').trim() ||
            fs.existsSync(path.resolve('firebase-applet-config.json'))
          ),
          aiGeminiConfigured: Boolean(String(process.env.GEMINI_API_KEY || '').trim()),
        },
        commercialTransactionsAllowed: mode.commercialTransactionsAllowed,
        backupStatus: {
          backupFilesFound: backupCount,
          lastCheckedAt: new Date().toISOString(),
        },
        consistency,
        missingConfig,
        deferredServices: [
          'PostgreSQL / Supabase',
          'Redis',
          'Railway / Render / Cloud Run',
          'Cloudflare R2 / AWS S3',
          'Sentry / Resend',
          'Live Payment Gateway',
          'External Social Automation (n8n/Postiz/Socivi)',
          'External NEXO ERP / VinaOffice',
        ],
        featureAvailability: {
          staticContentAndCatalog: 'full_on_vercel_and_node',
          sqliteErpAndTransactions: mode.deploymentPlatform === 'vercel' ? 'node_persistent_required' : 'active_preview',
          digitalGiftCards: 'preview_ephemeral_token_hardened',
          aiCopilot: String(process.env.GEMINI_API_KEY || '').trim() ? 'enabled_read_propose_only' : 'fallback_no_key',
          realPaymentsAndTax: 'disabled_deferred',
        },
        dependencyAuditSummary: {
          directVulnerableXlsxRemoved: true,
          remainingTransitiveAdvisories: 13,
          note: 'Xem docs/ROAR_V4_DEPENDENCY_AUDIT.md để biết chi tiết từng advisory (1 critical Windows-only, 7 high, 4 moderate, 1 low).',
        },
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Lỗi kiểm tra trung tâm sức khỏe.' });
    }
  });

  // Admin Orders list & Lifecycle detail (tenant/company scoped!)
  app.get('/api/erp/orders/unified', requireGranularPermission(db, 'orders'), (req: AuthedRequest, res) => {
    const scope = getCallerScope(db, req);
    const rows = scope.isSuperAdmin
      ? db
          .prepare(
            `SELECT o.order_number, o.customer_name, o.customer_email, o.total, o.payment_method, o.payment_status, o.order_status, o.created_at,
                    COALESCE(lc.canonical_status, o.order_status) AS canonical_status,
                    COALESCE(lc.source_channel, 'web_shop') AS source_channel,
                    COALESCE(lc.tenant_id, 'roar_default') AS tenant_id,
                    COALESCE(lc.company_id, 'roar-hq') AS company_id,
                    COALESCE(lc.branch_id, 'branch-hq') AS branch_id,
                    COALESCE(lc.warehouse_id, 'wh-main') AS warehouse_id
             FROM orders o
             LEFT JOIN roar_order_lifecycle lc ON lc.order_number = o.order_number
             ORDER BY o.id DESC LIMIT 50`
          )
          .all()
      : db
          .prepare(
            `SELECT o.order_number, o.customer_name, o.customer_email, o.total, o.payment_method, o.payment_status, o.order_status, o.created_at,
                    COALESCE(lc.canonical_status, o.order_status) AS canonical_status,
                    COALESCE(lc.source_channel, 'web_shop') AS source_channel,
                    COALESCE(lc.tenant_id, 'roar_default') AS tenant_id,
                    COALESCE(lc.company_id, 'roar-hq') AS company_id,
                    COALESCE(lc.branch_id, 'branch-hq') AS branch_id,
                    COALESCE(lc.warehouse_id, 'wh-main') AS warehouse_id
             FROM orders o
             LEFT JOIN roar_order_lifecycle lc ON lc.order_number = o.order_number
             WHERE COALESCE(lc.tenant_id, 'roar_default') = ? AND COALESCE(lc.company_id, 'roar-hq') = ?
             ORDER BY o.id DESC LIMIT 50`
          )
          .all(scope.tenantId, scope.companyId);
    res.status(200).json({ ok: true, orders: rows });
  });

  app.get('/api/erp/orders/:orderCode/lifecycle', requireGranularPermission(db, 'orders'), (req: AuthedRequest, res) => {
    try {
      const orderNumber = String(req.params.orderCode || '').trim();
      const lifecycle = getOrCreateOrderLifecycle(db, orderNumber);
      const scope = getCallerScope(db, req);
      if (
        !scope.isSuperAdmin &&
        (lifecycle.tenantId !== scope.tenantId || lifecycle.companyId !== scope.companyId)
      ) {
        throw new ForbiddenScopeError('Không được phép xem đơn hàng thuộc tenant/công ty khác.');
      }
      const payment = getOrderPaymentSummary(db, orderNumber);
      const events = db
        .prepare('SELECT * FROM roar_order_events WHERE order_number = ? ORDER BY id DESC LIMIT 50')
        .all(orderNumber);
      res.status(200).json({
        ok: true,
        lifecycle,
        allowedNextStatuses: ORDER_TRANSITIONS[lifecycle.canonicalStatus] || [],
        payment,
        events,
      });
    } catch (err) {
      handleDomainError(res, err, 'Không tìm thấy đơn hàng.');
    }
  });

  // Admin Live Reconciliation & 10-Group Management Cockpit (requires view_financial_reports)
  app.get('/api/erp/reconciliation/live', requireGranularPermission(db, 'view_financial_reports'), (_req: AuthedRequest, res) => {
    res.status(200).json({ ok: true, ...getLiveReconciliationSummary(db) });
  });

  app.get('/api/erp/cockpit/summary', requireGranularPermission(db, 'view_financial_reports'), (req: AuthedRequest, res) => {
    res.status(200).json({
      ok: true,
      ...getManagementCockpitSummary(db, {
        fromDate: req.query.fromDate ? String(req.query.fromDate) : undefined,
        toDate: req.query.toDate ? String(req.query.toDate) : undefined,
        branchId: req.query.branchId ? String(req.query.branchId) : undefined,
        warehouseId: req.query.warehouseId ? String(req.query.warehouseId) : undefined,
        channel: req.query.channel ? String(req.query.channel) : undefined,
      }),
    });
  });

  // Unified Inventory / WMS Positions & Audited Adjustments
  app.get('/api/erp/inventory/positions', requireGranularPermission(db, 'products'), (req: AuthedRequest, res) => {
    const sku = req.query.sku ? String(req.query.sku) : undefined;
    const warehouseId = req.query.warehouseId ? String(req.query.warehouseId) : undefined;
    const branchId = req.query.branchId ? String(req.query.branchId) : undefined;
    res.status(200).json({ ok: true, positions: getUnifiedInventoryPositions(db, { sku, warehouseId, branchId }) });
  });

  app.post('/api/erp/inventory/adjust', requireGranularPermission(db, 'adjust_stock'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const reqCompany = req.headers['x-company-id'] || req.body?.companyId;
      if (!scope.isSuperAdmin && reqCompany && String(reqCompany) !== scope.companyId) {
        throw new ForbiddenScopeError('Không được phép điều chỉnh tồn kho của công ty khác.');
      }
      const reqTenant = req.headers['x-tenant-id'] || req.body?.tenantId;
      if (!scope.isSuperAdmin && reqTenant && String(reqTenant) !== scope.tenantId) {
        throw new ForbiddenScopeError('Không được phép điều chỉnh tồn kho của tenant khác.');
      }
      const result = adjustInventoryPosition(db, {
        sku: String(req.body?.sku || ''),
        warehouseId: req.body?.warehouseId,
        branchId: req.body?.branchId,
        bucket: req.body?.bucket || 'physical',
        delta: Number(req.body?.delta || 0),
        unitOfMeasure: req.body?.unitOfMeasure,
        voucherRef: String(req.body?.voucherRef || ''),
        reason: String(req.body?.reason || ''),
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(200).json(result);
    } catch (err) {
      handleDomainError(res, err, 'Không thể điều chỉnh tồn kho.');
    }
  });

  // Production & Append-Only Verified SKU Costing
  app.get('/api/erp/costing/skus', requireGranularPermission(db, 'view_financial_reports'), (_req: AuthedRequest, res) => {
    res.status(200).json({ ok: true, ...getProductionAndCostingSummary(db) });
  });

  app.post('/api/erp/costing/skus', requireGranularPermission(db, 'approve_sku_cost'), (req: AuthedRequest, res) => {
    try {
      const saved = recordVerifiedSkuCost(db, {
        sku: String(req.body?.sku || ''),
        rawMaterialCostVnd: req.body?.rawMaterialCostVnd,
        packagingCostVnd: req.body?.packagingCostVnd,
        laborCostVnd: req.body?.laborCostVnd,
        overheadCostVnd: req.body?.overheadCostVnd,
        unitCostVnd: req.body?.unitCostVnd,
        roastLossPct: req.body?.roastLossPct,
        batchCode: req.body?.batchCode,
        evidenceNote: String(req.body?.evidenceNote || ''),
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(201).json({ ok: true, costRecord: saved });
    } catch (err) {
      handleDomainError(res, err, 'Không thể lưu giá vốn SKU.');
    }
  });

  // B03: Approved & Versioned Price Lists and Trade Policies (requires manage_price_list)
  app.get('/api/erp/price-lists', requireGranularPermission(db, 'manage_price_list'), (req: AuthedRequest, res) => {
    const scope = getCallerScope(db, req);
    const lists = (scope.isSuperAdmin
      ? db.prepare('SELECT * FROM roar_price_lists ORDER BY id DESC').all()
      : db.prepare('SELECT * FROM roar_price_lists WHERE tenant_id = ? AND company_id = ? ORDER BY id DESC').all(scope.tenantId, scope.companyId)) as Array<{ id: number }>;
    const allowedIds = lists.map((row) => Number(row.id)).filter((id) => Number.isFinite(id) && id > 0);
    const items = allowedIds.length === 0
      ? []
      : db
          .prepare(
            `SELECT * FROM roar_price_list_items WHERE price_list_id IN (${allowedIds.map(() => '?').join(',')}) ORDER BY price_list_id DESC, min_qty ASC`
          )
          .all(...allowedIds);
    res.status(200).json({ ok: true, priceLists: lists, items });
  });

  app.post('/api/erp/price-lists', requireGranularPermission(db, 'manage_price_list'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const created = createPriceListDraft(db, {
        code: String(req.body?.code || ''),
        name: String(req.body?.name || ''),
        channel: req.body?.channel,
        customerGroup: req.body?.customerGroup,
        tenantId: scope.isSuperAdmin && req.body?.tenantId ? String(req.body.tenantId) : scope.tenantId,
        companyId: scope.isSuperAdmin && req.body?.companyId ? String(req.body.companyId) : scope.companyId,
        effectiveFrom: req.body?.effectiveFrom,
        effectiveTo: req.body?.effectiveTo,
        items: req.body?.items || [],
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(201).json({ ok: true, priceList: created });
    } catch (err) {
      handleDomainError(res, err, 'Không thể tạo bảng giá.');
    }
  });

  app.post('/api/erp/price-lists/:id/approve', requireGranularPermission(db, 'manage_price_list'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const approved = approvePriceList(db, {
        priceListId: Number(req.params.id),
        tenantId: scope.tenantId,
        companyId: scope.companyId,
        isSuperAdmin: scope.isSuperAdmin,
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(200).json({ ok: true, priceList: approved });
    } catch (err) {
      handleDomainError(res, err, 'Không thể phê duyệt bảng giá.');
    }
  });

  app.get('/api/erp/trade-policies', requireGranularPermission(db, 'manage_price_list'), (req: AuthedRequest, res) => {
    const scope = getCallerScope(db, req);
    const policies = scope.isSuperAdmin
      ? db.prepare('SELECT * FROM roar_trade_policies ORDER BY id DESC').all()
      : db.prepare('SELECT * FROM roar_trade_policies WHERE tenant_id = ? AND company_id = ? ORDER BY id DESC').all(scope.tenantId, scope.companyId);
    res.status(200).json({ ok: true, policies });
  });

  app.post('/api/erp/trade-policies', requireGranularPermission(db, 'manage_price_list'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const created = createAndOptionallyApproveTradePolicy(db, {
        code: String(req.body?.code || ''),
        name: String(req.body?.name || ''),
        customerGroup: String(req.body?.customerGroup || 'b2b_partner'),
        channel: req.body?.channel,
        discountPct: Number(req.body?.discountPct || 0),
        effectiveFrom: req.body?.effectiveFrom,
        effectiveTo: req.body?.effectiveTo,
        tenantId: scope.isSuperAdmin && req.body?.tenantId ? String(req.body.tenantId) : scope.tenantId,
        companyId: scope.isSuperAdmin && req.body?.companyId ? String(req.body.companyId) : scope.companyId,
        approveNow: Boolean(req.body?.approveNow),
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(201).json({ ok: true, policy: created });
    } catch (err) {
      handleDomainError(res, err, 'Không thể tạo chính sách thương mại.');
    }
  });

  // B2B Credit Accounts Management (tenant scoped; mutations strictly require approve_credit_limit!)
  app.get('/api/erp/b2b/credit-accounts', requireGranularPermission(db, 'b2b'), (req: AuthedRequest, res) => {
    const scope = getCallerScope(db, req);
    const accounts = scope.isSuperAdmin
      ? db.prepare('SELECT * FROM roar_b2b_credit_accounts ORDER BY id DESC').all()
      : db.prepare('SELECT * FROM roar_b2b_credit_accounts WHERE tenant_id = ? AND company_id = ? ORDER BY id DESC').all(scope.tenantId, scope.companyId);
    res.status(200).json({ ok: true, accounts });
  });

  app.post('/api/erp/b2b/credit-accounts', requireGranularPermission(db, 'approve_credit_limit'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const companyName = String(req.body?.companyName || '').trim();
      const creditLimitVnd = Math.round(Number(req.body?.creditLimitVnd || 0));
      if (!companyName || creditLimitVnd < 0) {
        res.status(400).json({ ok: false, error: 'Tên công ty và hạn mức tín dụng không hợp lệ.' });
        return;
      }
      const info = db
        .prepare(
          `INSERT INTO roar_b2b_credit_accounts (customer_user_id, company_name, tax_id, tenant_id, company_id, credit_limit_vnd, payment_terms_days, status, approved_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?)`
        )
        .run(
          req.body?.customerUserId ? Number(req.body.customerUserId) : null,
          companyName,
          String(req.body?.taxId || ''),
          scope.isSuperAdmin && req.body?.tenantId ? String(req.body.tenantId) : scope.tenantId,
          scope.isSuperAdmin && req.body?.companyId ? String(req.body.companyId) : scope.companyId,
          creditLimitVnd,
          Math.max(0, Number(req.body?.paymentTermsDays || 30)),
          req.authUser?.email || 'admin'
        );
      res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
    } catch (err) {
      handleDomainError(res, err, 'Không thể tạo tài khoản công nợ B2B.');
    }
  });

  app.get('/api/erp/b2b/credit-accounts/:id/statement', requireGranularPermission(db, 'b2b'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const data = getB2bCreditAgingAndStatement(db, {
        accountId: Number(req.params.id),
        tenantId: scope.tenantId,
        companyId: scope.companyId,
        isSuperAdmin: scope.isSuperAdmin,
      });
      res.status(200).json({ ok: true, ...data });
    } catch (err) {
      handleDomainError(res, err, 'Không thể lấy sao kê công nợ B2B.');
    }
  });

  app.post('/api/erp/b2b/credit-accounts/:id/hold', requireGranularPermission(db, 'approve_credit_limit'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const result = setB2bCreditHold(db, {
        accountId: Number(req.params.id),
        hold: Boolean(req.body?.hold),
        reason: String(req.body?.reason || ''),
        tenantId: scope.tenantId,
        companyId: scope.companyId,
        isSuperAdmin: scope.isSuperAdmin,
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(200).json({ ok: true, ...result });
    } catch (err) {
      handleDomainError(res, err, 'Không thể cập nhật trạng thái tạm khóa công nợ.');
    }
  });

  app.post('/api/erp/b2b/credit-notes', requireGranularPermission(db, 'approve_credit_limit'), (req: AuthedRequest, res) => {
    try {
      const scope = getCallerScope(db, req);
      const note = issueB2bCreditNote(db, {
        accountId: Number(req.body?.accountId || 0),
        orderNumber: req.body?.orderNumber ? String(req.body.orderNumber) : undefined,
        amountVnd: Number(req.body?.amountVnd || 0),
        reason: String(req.body?.reason || ''),
        tenantId: scope.tenantId,
        companyId: scope.companyId,
        isSuperAdmin: scope.isSuperAdmin,
        actorEmail: req.authUser?.email || 'admin',
      });
      res.status(201).json({ ok: true, creditNote: note });
    } catch (err) {
      handleDomainError(res, err, 'Không thể phát hành Credit Note.');
    }
  });

  // D01–D04: Role-scoped Intelligence Summary & Read/Propose-Only AI Copilot
  app.get('/api/erp/intelligence/summary', requireGranularPermission(db, 'overview'), (req: AuthedRequest, res) => {
    const scope = getCallerScope(db, req);
    const hasFinanceAccess = scope.isSuperAdmin || hasGranularPermission(scope.effective, 'view_financial_reports');
    const hasCogsAccess = scope.isSuperAdmin || hasGranularPermission(scope.effective, 'view_financial_reports') || hasGranularPermission(scope.effective, 'approve_sku_cost');
    res.status(200).json({
      ok: true,
      ...getExecutiveIntelligenceSummary(db, { hasFinanceAccess, hasCogsAccess }),
    });
  });

  app.post('/api/erp/intelligence/copilot', requireGranularPermission(db, 'overview'), async (req: AuthedRequest, res) => {
    const question = String(req.body?.question || '').trim().slice(0, 1200);
    if (!question) {
      res.status(400).json({ ok: false, error: 'Vui lòng nhập câu hỏi cho ROAR AI Copilot.' });
      return;
    }
    const scope = getCallerScope(db, req);
    const hasFinanceAccess = scope.isSuperAdmin || hasGranularPermission(scope.effective, 'view_financial_reports');
    const hasCogsAccess = scope.isSuperAdmin || hasGranularPermission(scope.effective, 'approve_sku_cost');
    const summary = getExecutiveIntelligenceSummary(db, { hasFinanceAccess, hasCogsAccess });
    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();

    if (!apiKey) {
      res.status(200).json({
        ok: true,
        mode: 'read_and_propose_only',
        aiConfigured: false,
        answer:
          'ROAR AI Copilot hiện chưa được cấu hình GEMINI_API_KEY ở máy chủ. Hệ thống không tự sinh phân tích giả lập; bạn có thể xem trực tiếp các số liệu thực tế đã được phân quyền ở bên dưới.',
        proposals: [
          'Thiết lập GEMINI_API_KEY trong biến môi trường máy chủ để bật phân tích Gemini AI (chỉ đọc & đề xuất, không tự ghi dữ liệu).',
          'Kiểm tra mục Master Data & Báo giá để cập nhật Bảng giá và Chính sách thương mại đã duyệt.',
        ],
        contextSummary: summary,
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Bạn là ROAR DOS Executive Copilot (chế độ READ & PROPOSE ONLY — không bao giờ tự thay đổi dữ liệu, không bịa KPI, phân biệt rõ số thực tế và giả định).
Ngữ cảnh đã phân quyền cho vai trò hiện tại (${scope.effective.adminRole}):
${JSON.stringify(summary)}

Câu hỏi người dùng: ${question}

Hãy trả lời ngắn gọn, trung thực bằng tiếng Việt, nêu rõ khi dữ liệu còn thiếu (vd AOP hoặc COGS chưa có). Không bao giờ tự bịa doanh thu hoặc lợi nhuận.`;
      const resp = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      res.status(200).json({
        ok: true,
        mode: 'read_and_propose_only',
        aiConfigured: true,
        answer: String(resp.text || '').trim() || 'Không nhận được phản hồi từ Gemini AI.',
        proposals: [],
        contextSummary: summary,
      });
    } catch {
      res.status(200).json({
        ok: true,
        mode: 'read_and_propose_only',
        aiConfigured: true,
        aiTemporaryError: true,
        answer:
          'Không kết nối được Gemini AI ở thời điểm hiện tại. Hệ thống trả về số liệu thực tế theo phân quyền để bạn chủ động kiểm tra.',
        proposals: [],
        contextSummary: summary,
      });
    }
  });

  // Admin Transactional Order Lifecycle Workflow with Segregation of Duties!
  app.post('/api/erp/orders/:orderCode/workflow', requireAdmin, (req: AuthedRequest, res) => {
    const orderNumber = String(req.params.orderCode || '').trim();
    const action = String(req.body?.action || '').trim();
    const actorEmail = req.authUser?.email || 'admin';
    if (!orderNumber) {
      res.status(400).json({ ok: false, error: 'Thiếu mã đơn hàng.' });
      return;
    }

    const userRow = db
      .prepare('SELECT id, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
      .get(req.authUser!.userId) as Record<string, unknown> | undefined;
    const effective = resolveLiveOperationsPermissions(userRow);

    const actionPermMap: Record<string, GranularOperationsPermission> = {
      confirm: 'confirm_order',
      reserve_stock: 'reserve_inventory',
      issue_stock: 'issue_inventory',
      ship: 'confirm_order',
      deliver: 'confirm_order',
      record_payment: 'record_payment',
      approve_refund: 'approve_refund',
      complete: 'complete_order',
      cancel: 'confirm_order',
      return: 'reserve_inventory',
      partial_return: 'reserve_inventory',
    };
    const neededPerm = actionPermMap[action];
    if (!neededPerm) {
      res.status(400).json({
        ok: false,
        error: 'Hành động không hợp lệ. Hỗ trợ: confirm, reserve_stock, issue_stock, ship, deliver, record_payment, approve_refund, complete, cancel, return, partial_return.',
      });
      return;
    }
    if (!hasGranularPermission(effective, neededPerm)) {
      res.status(403).json({
        ok: false,
        error: `Forbidden: thiếu quyền '${neededPerm}' để thực hiện '${action}'.`,
      });
      return;
    }

    // Optional tenant/company scope check
    try {
      const exists = db.prepare('SELECT 1 FROM orders WHERE order_number = ?').get(orderNumber);
      if (!exists) {
        res.status(404).json({ ok: false, error: 'Không tìm thấy đơn hàng.' });
        return;
      }
      const lc = getOrCreateOrderLifecycle(db, orderNumber);
      const callerScope = getCallerScope(db, req);
      const reqCompany = req.headers['x-company-id'] || req.body?.companyId;
      if (!callerScope.isSuperAdmin) {
        if (callerScope.companyId && lc.companyId !== callerScope.companyId) {
          throw new ForbiddenScopeError('Không được phép thao tác đơn hàng thuộc công ty khác.');
        }
        if (reqCompany && String(reqCompany) !== lc.companyId) {
          throw new ForbiddenScopeError('Không được phép thao tác đơn hàng thuộc công ty khác.');
        }
      }

      if (action === 'confirm') {
        const resT = transitionOrderLifecycle(db, { orderNumber, targetStatus: 'Confirmed', action, actorEmail });
        emitDomainOutboxEvent(db, { eventId: `evt:order_confirmed:${orderNumber}`, eventType: 'order.confirmed', aggregateType: 'order', aggregateId: orderNumber, payload: { actorEmail } });
        res.status(200).json({ ok: true, action, orderNumber, orderStatus: resT.to, legacyStatus: resT.legacyStatus });
        return;
      }
      if (action === 'ship') {
        const resT = transitionOrderLifecycle(db, { orderNumber, targetStatus: 'Shipped', action, actorEmail });
        res.status(200).json({ ok: true, action, orderNumber, orderStatus: resT.to, legacyStatus: resT.legacyStatus });
        return;
      }
      if (action === 'deliver') {
        const resT = transitionOrderLifecycle(db, { orderNumber, targetStatus: 'Delivered', action, actorEmail });
        res.status(200).json({ ok: true, action, orderNumber, orderStatus: resT.to, legacyStatus: resT.legacyStatus });
        return;
      }
      if (action === 'reserve_stock') {
        res.status(200).json({ ok: true, action, ...reserveOrderInventory(db, orderNumber, actorEmail) });
        return;
      }
      if (action === 'issue_stock') {
        res.status(200).json({ ok: true, action, ...issueOrderInventory(db, orderNumber, actorEmail) });
        return;
      }
      if (action === 'record_payment') {
        const result = recordOrderPayment(db, {
          orderNumber,
          amountVnd: Number(req.body?.amountVnd || 0),
          currency: req.body?.currency,
          method: String(req.body?.method || 'bank_transfer'),
          idempotencyKey: String(req.body?.idempotencyKey || `pay:${orderNumber}:${req.body?.referenceCode || Date.now()}`),
          referenceCode: String(req.body?.referenceCode || ''),
          allowOverpayment: Boolean(req.body?.allowOverpayment),
          actorEmail,
        });
        res.status(200).json({ ok: true, action, ...result });
        return;
      }
      if (action === 'approve_refund') {
        const result = approveOrderRefund(db, {
          orderNumber,
          amountVnd: Number(req.body?.amountVnd || 0),
          idempotencyKey: String(req.body?.idempotencyKey || `refund:${orderNumber}:${Date.now()}`),
          reason: String(req.body?.reason || ''),
          actorEmail,
        });
        res.status(200).json({ ok: true, action, ...result });
        return;
      }
      if (action === 'complete') {
        res.status(200).json({ ok: true, action, ...completeOrderIfEligible(db, orderNumber, actorEmail) });
        return;
      }
      if (action === 'cancel' || action === 'return' || action === 'partial_return') {
        const result = cancelOrReturnOrder(db, {
          orderNumber,
          targetStatus: action === 'cancel' ? 'Cancelled' : action === 'return' ? 'Returned' : 'Partially Returned',
          reason: String(req.body?.reason || ''),
          qcDisposition: req.body?.qcDisposition,
          returnQuantity: req.body?.returnQuantity,
          autoRefund: req.body?.autoRefund,
          actorEmail,
        });
        res.status(200).json({ ok: true, action, ...result });
        return;
      }
    } catch (err) {
      handleDomainError(res, err, 'Không thể xử lý trạng thái đơn hàng.');
    }
  });
}
