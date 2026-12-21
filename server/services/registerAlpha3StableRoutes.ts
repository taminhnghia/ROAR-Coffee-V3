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
import {
  adjustInventoryPosition,
  approveOrderRefund,
  calculateAuthoritativeOrderQuote,
  cancelOrReturnOrder,
  completeOrderIfEligible,
  ConflictError,
  createUnifiedOrder,
  emitDomainOutboxEvent,
  ensureAlpha3StableTables,
  ForbiddenScopeError,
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
  issueOrderInventory,
  ORDER_TRANSITIONS,
  recordOrderPayment,
  recordVerifiedSkuCost,
  reserveOrderInventory,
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
    default:
      return false;
  }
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

  // Public unified pricing service (never exposes COGS)
  app.post('/api/pricing/calculate', (req, res) => {
    try {
      const quote = calculateAuthoritativeOrderQuote(db, {
        items: req.body?.items,
        voucherCode: req.body?.voucherCode,
        channel: req.body?.channel,
        customerRole: req.body?.customerRole,
      });
      res.status(200).json({ ok: true, quote });
    } catch (err) {
      handleDomainError(res, err, 'Yêu cầu báo giá không hợp lệ.');
    }
  });

  // Unified Checkout API (used by Shop, POS, B2B, Gift Studio, Sales Exec, Distributor, Affiliate, Excel Import, API)
  app.post('/api/unified/orders', (req: AuthedRequest, res) => {
    try {
      const headerKey = String(req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || '').trim();
      const bodyKey = String(req.body?.idempotencyKey || '').trim();
      const idempotencyKey = headerKey || bodyKey;
      const guestSession = String(req.headers['x-session-id'] || req.body?.sessionId || req.body?.customerEmail || '').trim().toLowerCase();
      const ownerScope = req.authUser ? `user:${req.authUser.userId}` : `guest:${guestSession}`;

      const result = createUnifiedOrder(db, {
        idempotencyKey,
        ownerScope,
        tenantId: req.body?.tenantId || req.authUser?.tenantId || 'roar_default',
        companyId: req.body?.companyId || req.authUser?.companyId || 'roar-hq',
        branchId: req.body?.branchId || 'branch-hq',
        warehouseId: req.body?.warehouseId || 'wh-main',
        channel: req.body?.channel || 'web_shop',
        userId: req.authUser?.userId || null,
        customerName: String(req.body?.customerName || ''),
        customerEmail: String(req.body?.customerEmail || ''),
        customerPhone: String(req.body?.customerPhone || ''),
        shippingAddress: String(req.body?.shippingAddress || ''),
        customerRole: req.body?.customerRole,
        items: req.body?.items,
        voucherCode: req.body?.voucherCode,
        paymentMethod: req.body?.paymentMethod || 'cod',
        b2bCreditAccountId: req.body?.b2bCreditAccountId ? Number(req.body.b2bCreditAccountId) : undefined,
        reserveImmediately: Boolean(req.body?.reserveImmediately),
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

  // Admin Orders list & Lifecycle detail
  app.get('/api/erp/orders/unified', requireGranularPermission(db, 'orders'), (_req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT o.order_number, o.customer_name, o.customer_email, o.total, o.payment_method, o.payment_status, o.order_status, o.created_at,
                COALESCE(lc.canonical_status, o.order_status) AS canonical_status,
                COALESCE(lc.source_channel, 'web_shop') AS source_channel,
                COALESCE(lc.branch_id, 'branch-hq') AS branch_id,
                COALESCE(lc.warehouse_id, 'wh-main') AS warehouse_id
         FROM orders o
         LEFT JOIN roar_order_lifecycle lc ON lc.order_number = o.order_number
         ORDER BY o.id DESC LIMIT 50`
      )
      .all();
    res.status(200).json({ ok: true, orders: rows });
  });

  app.get('/api/erp/orders/:orderCode/lifecycle', requireGranularPermission(db, 'orders'), (req: AuthedRequest, res) => {
    try {
      const orderNumber = String(req.params.orderCode || '').trim();
      const lifecycle = getOrCreateOrderLifecycle(db, orderNumber);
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

  app.post('/api/erp/costing/skus', requireGranularPermission(db, 'adjust_stock'), (req: AuthedRequest, res) => {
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

  // B2B Credit Accounts Management
  app.get('/api/erp/b2b/credit-accounts', requireGranularPermission(db, 'b2b'), (_req: AuthedRequest, res) => {
    const accounts = db.prepare('SELECT * FROM roar_b2b_credit_accounts ORDER BY id DESC').all();
    res.status(200).json({ ok: true, accounts });
  });

  app.post('/api/erp/b2b/credit-accounts', requireGranularPermission(db, 'view_financial_reports'), (req: AuthedRequest, res) => {
    try {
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
          req.body?.customerUserId || null,
          companyName,
          String(req.body?.taxId || ''),
          String(req.body?.tenantId || req.authUser?.tenantId || 'roar_default'),
          String(req.body?.companyId || req.authUser?.companyId || 'roar-hq'),
          creditLimitVnd,
          Math.max(0, Number(req.body?.paymentTermsDays || 30)),
          req.authUser?.email || 'admin'
        );
      res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
    } catch (err) {
      handleDomainError(res, err, 'Không thể tạo tài khoản công nợ B2B.');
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
      const reqCompany = req.headers['x-company-id'] || req.body?.companyId;
      if (effective.adminRole !== 'super_admin' && reqCompany && String(reqCompany) !== lc.companyId) {
        throw new ForbiddenScopeError('Không được phép thao tác đơn hàng thuộc công ty khác.');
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
