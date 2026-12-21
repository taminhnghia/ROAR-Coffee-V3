/**
 * ROAR DOS 4.0 Alpha 3 Stable — Operating & Master Data API Routes
 *
 * Mounted in server.ts immediately before the Global JSON Error Middleware.
 * All admin endpoints enforce requireAdmin + least-privilege permission checks.
 */

import type express from 'express';
import type Database from 'better-sqlite3';
import {
  type AdminPermission,
  type AuthedRequest,
  requireAdmin,
  resolveEffectiveAdminPermissions,
} from '../auth.ts';
import {
  awardOrderLoyaltyPoints,
  calculateAuthoritativeOrderQuote,
  cancelOrReturnOrder,
  emitDomainOutboxEvent,
  ensureAlpha3StableTables,
  getLiveReconciliationSummary,
  getMasterDataConsistency,
  getMasterDataSummary,
  getOperatingModeStatus,
  issueOrderInventory,
  recordOrderPayment,
  reserveOrderInventory,
} from './roarDomainServices.ts';

export interface RegisterAlpha3StableDeps {
  db: Database.Database;
  isExternalDataDir: boolean;
  isAuthSecretConfigured: boolean;
}

function requireAdminPermission(db: Database.Database, permission: AdminPermission) {
  return (req: AuthedRequest, res: express.Response, next: express.NextFunction): void => {
    requireAdmin(req, res, () => {
      const user = req.authUser;
      if (!user) {
        res.status(401).json({ error: 'Administrator authentication required' });
        return;
      }
      const userRow = db
        .prepare('SELECT id, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
        .get(user.userId);
      const effective = resolveEffectiveAdminPermissions(userRow);
      const isSuper = effective.adminRole === 'super_admin';
      if (!isSuper && !effective.adminPermissions.includes(permission)) {
        res.status(403).json({ error: `Forbidden: missing '${permission}' permission` });
        return;
      }
      next();
    });
  };
}

export function registerAlpha3StableRoutes(app: express.Express, deps: RegisterAlpha3StableDeps): void {
  const { db, isExternalDataDir, isAuthSecretConfigured } = deps;
  ensureAlpha3StableTables(db);

  // Public-safe operating mode status (zero secrets exposed)
  app.get('/api/system/operating-mode', (_req, res) => {
    res.status(200).json(
      getOperatingModeStatus({
        isExternalDataDir,
        isAuthSecretConfigured,
      })
    );
  });

  // Public server-authoritative pricing quote (does not mutate stock or orders)
  app.post('/api/pricing/calculate', (req, res) => {
    try {
      const quote = calculateAuthoritativeOrderQuote(db, {
        items: req.body?.items,
        voucherCode: req.body?.voucherCode,
      });
      res.status(200).json({ ok: true, quote });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Yêu cầu báo giá không hợp lệ.' });
    }
  });

  // Admin deep health & integrity probe
  app.get('/api/system/health-deep', requireAdminPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    try {
      const integrity = db.pragma('integrity_check', { simple: true });
      const consistency = getMasterDataConsistency(db);
      const mode = getOperatingModeStatus({ isExternalDataDir, isAuthSecretConfigured });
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

  // Admin Master Data Hub (19 canonical groups + live counts + Source of Truth)
  app.get('/api/master-data/summary', requireAdminPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    res.status(200).json({ ok: true, ...getMasterDataSummary(db) });
  });

  app.get('/api/master-data/consistency', requireAdminPermission(db, 'overview'), (_req: AuthedRequest, res) => {
    res.status(200).json(getMasterDataConsistency(db));
  });

  // Admin Live Reconciliation Dashboard
  app.get('/api/erp/reconciliation/live', requireAdminPermission(db, 'orders'), (_req: AuthedRequest, res) => {
    res.status(200).json({ ok: true, ...getLiveReconciliationSummary(db) });
  });

  // Admin Transactional Order Lifecycle Workflow (prevents duplicate stock/payment/loyalty)
  app.post('/api/erp/orders/:orderCode/workflow', requireAdminPermission(db, 'orders'), (req: AuthedRequest, res) => {
    const orderNumber = String(req.params.orderCode || '').trim();
    const action = String(req.body?.action || '').trim();
    const actorEmail = req.authUser?.email || 'admin';

    if (!orderNumber) {
      res.status(400).json({ ok: false, error: 'Thiếu mã đơn hàng.' });
      return;
    }

    try {
      if (action === 'confirm') {
        const order = db.prepare('SELECT order_number, order_status FROM orders WHERE order_number = ?').get(orderNumber) as
          | { order_number: string; order_status: string }
          | undefined;
        if (!order) {
          res.status(404).json({ ok: false, error: 'Không tìm thấy đơn hàng.' });
          return;
        }
        if (order.order_status === 'Cancelled' || order.order_status === 'Returned') {
          res.status(409).json({ ok: false, error: 'Không thể xác nhận đơn đã hủy/hoàn.' });
          return;
        }
        db.prepare("UPDATE orders SET order_status = 'Confirmed', updated_at = datetime('now') WHERE order_number = ? AND order_status = 'Pending'").run(
          orderNumber
        );
        emitDomainOutboxEvent(db, {
          eventId: `evt:order_confirmed:${orderNumber}`,
          eventType: 'order.confirmed',
          aggregateType: 'order',
          aggregateId: orderNumber,
          payload: { actorEmail },
        });
        res.status(200).json({ ok: true, action, orderNumber, orderStatus: 'Confirmed' });
        return;
      }

      if (action === 'reserve_stock') {
        const result = reserveOrderInventory(db, orderNumber, actorEmail);
        res.status(200).json({ ok: true, action, ...result });
        return;
      }

      if (action === 'issue_stock') {
        const result = issueOrderInventory(db, orderNumber, actorEmail);
        res.status(200).json({ ok: true, action, ...result });
        return;
      }

      if (action === 'record_payment') {
        const result = recordOrderPayment(db, {
          orderNumber,
          amountVnd: Number(req.body?.amountVnd || 0),
          method: String(req.body?.method || 'bank_transfer'),
          idempotencyKey: String(req.body?.idempotencyKey || `pay:${orderNumber}`),
          referenceCode: String(req.body?.referenceCode || ''),
          actorEmail,
        });
        res.status(200).json({ ok: true, action, ...result });
        return;
      }

      if (action === 'complete') {
        const order = db.prepare('SELECT order_number, order_status FROM orders WHERE order_number = ?').get(orderNumber) as
          | { order_number: string; order_status: string }
          | undefined;
        if (!order) {
          res.status(404).json({ ok: false, error: 'Không tìm thấy đơn hàng.' });
          return;
        }
        if (order.order_status === 'Cancelled' || order.order_status === 'Returned') {
          res.status(409).json({ ok: false, error: 'Không thể hoàn tất đơn đã hủy/hoàn.' });
          return;
        }
        db.prepare("UPDATE orders SET order_status = 'Completed', updated_at = datetime('now') WHERE order_number = ?").run(orderNumber);
        const loyalty = awardOrderLoyaltyPoints(db, orderNumber);
        emitDomainOutboxEvent(db, {
          eventId: `evt:order_completed:${orderNumber}`,
          eventType: 'order.completed',
          aggregateType: 'order',
          aggregateId: orderNumber,
          payload: { actorEmail, loyalty },
        });
        res.status(200).json({ ok: true, action, orderNumber, orderStatus: 'Completed', loyalty });
        return;
      }

      if (action === 'cancel' || action === 'return') {
        const result = cancelOrReturnOrder(db, {
          orderNumber,
          targetStatus: action === 'cancel' ? 'Cancelled' : 'Returned',
          reason: String(req.body?.reason || ''),
          actorEmail,
        });
        res.status(200).json({ ok: true, action, ...result });
        return;
      }

      res.status(400).json({
        ok: false,
        error: 'Hành động không hợp lệ. Hỗ trợ: confirm, reserve_stock, issue_stock, record_payment, complete, cancel, return.',
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Không thể xử lý trạng thái đơn hàng.' });
    }
  });
}
