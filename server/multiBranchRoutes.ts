import type express from 'express';
import type Database from 'better-sqlite3';
import crypto from 'crypto';
import type { AuthedRequest } from './auth.ts';

interface MultiBranchDeps {
  app: express.Express;
  db: Database.Database;
  requireAuth: express.RequestHandler;
  logAudit: (
    userId: number,
    email: string,
    action: string,
    entityType: string,
    entityId: string | number,
    payload?: unknown
  ) => void;
}

export function registerMultiBranchRoutes({ app, db, requireAuth, logAudit }: MultiBranchDeps) {
  const requireBranchManager: express.RequestHandler = (req, res, next) => {
    requireAuth(req, res, () => {
      const role = (req as AuthedRequest).authUser?.role;
      if (role !== 'admin' && role !== 'b2b_partner') {
        res.status(403).json({
          error: 'Chỉ Quản trị viên hoặc Đối tác B2B mới có quyền quản lý chuỗi chi nhánh.',
        });
        return;
      }
      next();
    });
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS cafe_chain_branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      branch_code TEXT NOT NULL,
      branch_name TEXT NOT NULL,
      manager_name TEXT NOT NULL DEFAULT '',
      manager_phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      monthly_quota_kg INTEGER NOT NULL DEFAULT 30,
      default_grind TEXT NOT NULL DEFAULT 'Nguyên hạt (Espresso)',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cafe_branch_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      branch_id INTEGER NOT NULL,
      branch_code TEXT NOT NULL,
      branch_name TEXT NOT NULL,
      po_number TEXT NOT NULL UNIQUE,
      items_json TEXT NOT NULL DEFAULT '[]',
      total_kg REAL NOT NULL DEFAULT 0,
      total_vnd INTEGER NOT NULL DEFAULT 0,
      requested_delivery_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (branch_id) REFERENCES cafe_chain_branches(id) ON DELETE CASCADE
    );
  `);

  // Get all branches + consolidated orders & ledger summary strictly scoped to the signed-in owner
  app.get('/api/branches/overview', requireBranchManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const branches = db
      .prepare('SELECT * FROM cafe_chain_branches WHERE owner_user_id = ? ORDER BY id ASC')
      .all(ownerId) as any[];

    const branchOrders = db
      .prepare('SELECT * FROM cafe_branch_orders WHERE owner_user_id = ? ORDER BY id DESC LIMIT 120')
      .all(ownerId) as any[];

    const parsedOrders = branchOrders.map((o) => {
      let items: any[] = [];
      try {
        items = JSON.parse(o.items_json || '[]');
      } catch {
        items = [];
      }
      return { ...o, items };
    });

    const totalLedgerVnd = parsedOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.total_vnd || 0), 0);
    const totalKgOrdered = parsedOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.total_kg || 0), 0);

    // Aggregate per-branch totals for consolidated chain reporting
    const branchSpendMap: Record<number, { orders: number; kg: number; vnd: number }> = {};
    for (const o of parsedOrders) {
      if (o.status === 'cancelled') continue;
      if (!branchSpendMap[o.branch_id]) branchSpendMap[o.branch_id] = { orders: 0, kg: 0, vnd: 0 };
      branchSpendMap[o.branch_id].orders += 1;
      branchSpendMap[o.branch_id].kg += Number(o.total_kg || 0);
      branchSpendMap[o.branch_id].vnd += Number(o.total_vnd || 0);
    }

    res.json({
      ok: true,
      branches: branches.map((b) => ({
        ...b,
        stats: branchSpendMap[b.id] || { orders: 0, kg: 0, vnd: 0 },
      })),
      orders: parsedOrders,
      consolidated: {
        branchCount: branches.length,
        orderCount: parsedOrders.filter((o) => o.status !== 'cancelled').length,
        totalKgOrdered: Number(totalKgOrdered.toFixed(1)),
        totalLedgerVnd,
      },
    });
  });

  // Create a new café branch under the authenticated owner
  app.post('/api/branches', requireBranchManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const body = req.body || {};
    const branchName = String(body.branchName || '').trim().slice(0, 100);
    if (!branchName) {
      res.status(400).json({ error: 'Vui lòng nhập tên chi nhánh.' });
      return;
    }

    const existingCount = (
      db.prepare('SELECT COUNT(*) as c FROM cafe_chain_branches WHERE owner_user_id = ?').get(ownerId) as { c: number }
    ).c;
    if (existingCount >= 40) {
      res.status(400).json({ error: 'Đã đạt giới hạn 40 chi nhánh cho tài khoản.' });
      return;
    }

    const branchCode =
      String(body.branchCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 16) || `CN${String(existingCount + 1).padStart(2, '0')}`;
    const managerName = String(body.managerName || '').trim().slice(0, 80);
    const managerPhone = String(body.managerPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    const address = String(body.address || '').trim().slice(0, 220);
    const monthlyQuotaKg = Math.min(5000, Math.max(1, Math.round(Number(body.monthlyQuotaKg || 30))));
    const defaultGrind = String(body.defaultGrind || 'Nguyên hạt (Espresso)').trim().slice(0, 60);

    const ins = db
      .prepare(`
        INSERT INTO cafe_chain_branches (
          owner_user_id, branch_code, branch_name, manager_name, manager_phone,
          address, monthly_quota_kg, default_grind
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(ownerId, branchCode, branchName, managerName, managerPhone, address, monthlyQuotaKg, defaultGrind);

    const created = db
      .prepare('SELECT * FROM cafe_chain_branches WHERE id = ? AND owner_user_id = ?')
      .get(Number(ins.lastInsertRowid), ownerId);

    logAudit(ownerId, req.authUser!.email, 'create_cafe_branch', 'cafe_branch', Number(ins.lastInsertRowid), {
      branchCode,
      branchName,
    });

    res.status(201).json({ ok: true, branch: created });
  });

  // Delete a branch owned by the signed-in user
  app.delete('/api/branches/:id', requireBranchManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT id FROM cafe_chain_branches WHERE id = ? AND owner_user_id = ?')
      .get(id, ownerId);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy chi nhánh.' });
      return;
    }
    db.prepare('DELETE FROM cafe_chain_branches WHERE id = ? AND owner_user_id = ?').run(id, ownerId);
    res.json({ ok: true });
  });

  // Submit a branch restock PO that consolidates into the master chain ledger
  app.post('/api/branches/:id/orders', requireBranchManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const branchId = Number(req.params.id);
    const branch = db
      .prepare('SELECT * FROM cafe_chain_branches WHERE id = ? AND owner_user_id = ?')
      .get(branchId, ownerId) as any;

    if (!branch) {
      res.status(404).json({ error: 'Không tìm thấy chi nhánh thuộc tài khoản của bạn.' });
      return;
    }

    const body = req.body || {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 25) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 sản phẩm cà phê cho phiếu đặt chi nhánh.' });
      return;
    }

    // Re-price strictly from DB products so client cannot forge prices
    const validatedItems: Array<{
      productId: number;
      sku: string;
      nameVi: string;
      kg: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
      grind: string;
    }> = [];

    let totalKg = 0;
    let totalVnd = 0;

    for (const entry of rawItems) {
      const productId = Number(entry?.productId || 0);
      const kg = Math.min(500, Math.max(1, Math.round(Number(entry?.kg || 1))));
      const grind = String(entry?.grind || branch.default_grind || 'Nguyên hạt').trim().slice(0, 60);
      const prod = db
        .prepare("SELECT id, sku, name_vi, price_vnd, pricing_tiers_json FROM products WHERE id = ? AND status = 'active'")
        .get(productId) as any;
      if (!prod) continue;

      let unitPrice = Number(prod.price_vnd || 0);
      try {
        const tiers = JSON.parse(prod.pricing_tiers_json || '[]');
        if (Array.isArray(tiers) && tiers.length > 0) {
          const sorted = [...tiers].sort((a: any, b: any) => Number(a.minKg || 0) - Number(b.minKg || 0));
          for (const tier of sorted) {
            if (kg >= Number(tier.minKg || 0) && Number(tier.priceVnd || 0) > 0) {
              unitPrice = Number(tier.priceVnd);
            }
          }
        }
      } catch {
        // fallback to base price_vnd
      }

      const lineTotal = unitPrice * kg;
      totalKg += kg;
      totalVnd += lineTotal;
      validatedItems.push({
        productId: prod.id,
        sku: prod.sku,
        nameVi: prod.name_vi,
        kg,
        unitPriceVnd: unitPrice,
        lineTotalVnd: lineTotal,
        grind,
      });
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ error: 'Không có sản phẩm hợp lệ trong phiếu đặt.' });
      return;
    }

    const poNumber = `PO-${branch.branch_code}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const requestedDeliveryDate = String(body.requestedDeliveryDate || '').trim().slice(0, 24);
    const notes = String(body.notes || '').trim().slice(0, 300);

    const ins = db
      .prepare(`
        INSERT INTO cafe_branch_orders (
          owner_user_id, branch_id, branch_code, branch_name, po_number,
          items_json, total_kg, total_vnd, requested_delivery_date, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')
      `)
      .run(
        ownerId,
        branch.id,
        branch.branch_code,
        branch.branch_name,
        poNumber,
        JSON.stringify(validatedItems),
        totalKg,
        totalVnd,
        requestedDeliveryDate,
        notes
      );

    logAudit(ownerId, req.authUser!.email, 'create_branch_po', 'cafe_branch_order', Number(ins.lastInsertRowid), {
      poNumber,
      branchCode: branch.branch_code,
      totalKg,
      totalVnd,
    });

    res.status(201).json({
      ok: true,
      order: {
        id: Number(ins.lastInsertRowid),
        po_number: poNumber,
        branch_id: branch.id,
        branch_code: branch.branch_code,
        branch_name: branch.branch_name,
        total_kg: totalKg,
        total_vnd: totalVnd,
        requested_delivery_date: requestedDeliveryDate,
        notes,
        status: 'submitted',
        items: validatedItems,
      },
    });
  });
}
