import type { Express, Request, Response, NextFunction } from 'express';
import type Database from 'better-sqlite3';

interface EnterpriseDeps {
  requirePermission: (perm: string) => (req: Request, res: Response, next: NextFunction) => void;
}

function isSafeTargetUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeSlug(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
}

export function registerRoarEnterpriseRoutes(
  app: Express,
  db: Database.Database,
  deps: EnterpriseDeps
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS short_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      target_url TEXT NOT NULL,
      title TEXT DEFAULT '',
      clicks INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS esign_proposals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      client_company TEXT DEFAULT '',
      client_name TEXT DEFAULT '',
      client_email TEXT DEFAULT '',
      client_phone TEXT DEFAULT '',
      client_tax_id TEXT DEFAULT '',
      valid_until TEXT DEFAULT '',
      items_json TEXT DEFAULT '[]',
      subtotal_vnd INTEGER DEFAULT 0,
      discount_vnd INTEGER DEFAULT 0,
      total_vnd INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      status TEXT DEFAULT 'pending',
      signer_name TEXT DEFAULT '',
      signer_title TEXT DEFAULT '',
      signature_data_url TEXT DEFAULT '',
      signed_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS nps_surveys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT DEFAULT '',
      customer_name TEXT DEFAULT '',
      customer_email TEXT DEFAULT '',
      score INTEGER NOT NULL,
      tags_json TEXT DEFAULT '[]',
      comment TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      contact_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      region TEXT DEFAULT '',
      category TEXT DEFAULT 'green_bean',
      payment_terms TEXT DEFAULT 'Net 15',
      rating INTEGER DEFAULT 5,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_number TEXT UNIQUE NOT NULL,
      supplier_id INTEGER,
      supplier_name TEXT NOT NULL,
      expected_date TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      items_json TEXT DEFAULT '[]',
      total_vnd INTEGER DEFAULT 0,
      status TEXT DEFAULT 'ordered',
      received_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Seed defaults if empty
  if (((db.prepare('SELECT COUNT(*) as c FROM short_links').get() as any)?.c || 0) === 0) {
    const ins = db.prepare('INSERT INTO short_links (slug, target_url, title, clicks) VALUES (?, ?, ?, ?)');
    ins.run('shop', '/shop', 'Cửa hàng ROAR Coffee', 128);
    ins.run('qua-dn', '/partners', 'Quà Tặng Doanh Nghiệp ROAR', 84);
    ins.run('bao-gia', '/bao-gia-dien-tu', 'Tạo Báo Giá Ký Điện Tử', 49);
  }

  if (((db.prepare('SELECT COUNT(*) as c FROM suppliers').get() as any)?.c || 0) === 0) {
    const ins = db.prepare(
      'INSERT INTO suppliers (code, name, contact_name, phone, email, region, category, payment_terms, rating, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    ins.run('SUP-CD-01', 'HTX Nông Trại Cầu Đất Highlands', 'Nguyễn Văn Bình', '0918 223 410', 'caudat@farm.vn', 'Đà Lạt, Lâm Đồng', 'green_bean', 'Net 15', 5, 'Arabica Typica & Bourbon chế biến ướt, độ cao 1.550m');
    ins.run('SUP-DL-02', 'Nông Hộ Fine Robusta Cư M’gar', 'Y Blư Êban', '0905 712 889', 'cumgar@farm.vn', 'Đắk Lắk', 'green_bean', 'Net 15', 5, 'Robusta Honey & Natural chín cây >95%');
    ins.run('SUP-PK-03', 'Xưởng Bao Bì Van 1 Chiều Sài Gòn Pack', 'Trần Thu Hà', '0909 331 992', 'sales@sgpack.vn', 'TP. Hồ Chí Minh', 'packaging', 'Net 30', 5, 'Túi Zipper đáy đứng, hộp cứng ép kim logo ROAR');
  }

  if (((db.prepare('SELECT COUNT(*) as c FROM nps_surveys').get() as any)?.c || 0) === 0) {
    const ins = db.prepare('INSERT INTO nps_surveys (order_number, customer_name, customer_email, score, tags_json, comment) VALUES (?, ?, ?, ?, ?, ?)');
    ins.run('ROAR-260301-101', 'Nguyễn Minh Tuấn', 'tuan@gmail.com', 10, JSON.stringify(['Hạt mới rang rất thơm', 'Giao hàng nhanh']), 'Mở túi Cầu Đất ra thơm ngất ngây, pha Espresso crema dày và ngọt hậu.');
    ins.run('ROAR-260302-118', 'Trần Ngọc Lan', 'lan@company.vn', 9, JSON.stringify(['Đóng gói sang trọng', 'Tư vấn tận tâm']), 'Đặt 20 hộp quà doanh nghiệp in logo ROAR đối tác khen nức nở.');
  }

  // ---- Short Links ----
  app.get('/api/short-links', (_req: Request, res: Response) => {
    const links = db.prepare('SELECT * FROM short_links ORDER BY id DESC').all();
    res.json({ links });
  });

  app.post('/api/short-links', (req: Request, res: Response) => {
    const b = req.body || {};
    const targetUrl = String(b.targetUrl || b.target_url || '').trim();
    if (!isSafeTargetUrl(targetUrl)) {
      return res.status(400).json({ error: 'URL đích không hợp lệ (chỉ chấp nhận https://, http:// hoặc đường dẫn /...).' });
    }
    const slug = normalizeSlug(b.slug) || `r${Math.random().toString(36).slice(2, 7)}`;
    try {
      const info = db
        .prepare('INSERT INTO short_links (slug, target_url, title) VALUES (?, ?, ?)')
        .run(slug, targetUrl, String(b.title || '').trim());
      const link = db.prepare('SELECT * FROM short_links WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ link });
    } catch {
      res.status(409).json({ error: `Đuôi link "${slug}" đã tồn tại, vui lòng chọn tên khác.` });
    }
  });

  app.get('/api/short-links/resolve/:slug', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    const link = db.prepare('SELECT * FROM short_links WHERE slug = ?').get(slug) as any;
    if (!link) return res.status(404).json({ error: 'Not found' });
    db.prepare('UPDATE short_links SET clicks = clicks + 1 WHERE id = ?').run(link.id);
    res.json({ link: { ...link, clicks: (link.clicks || 0) + 1 } });
  });

  app.delete('/api/short-links/:id', (req: Request, res: Response) => {
    db.prepare('DELETE FROM short_links WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---- E-Sign Proposals ----
  const mapProposal = (row: any) =>
    row
      ? {
          ...row,
          items: (() => {
            try {
              return JSON.parse(row.items_json || '[]');
            } catch {
              return [];
            }
          })(),
        }
      : null;

  app.get('/api/proposals', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM esign_proposals ORDER BY id DESC LIMIT 30').all();
    res.json({ proposals: rows.map(mapProposal) });
  });

  app.get('/api/proposals/:code', (req: Request, res: Response) => {
    const row = db.prepare('SELECT * FROM esign_proposals WHERE code = ?').get(String(req.params.code || '').trim());
    if (!row) return res.status(404).json({ error: 'Không tìm thấy báo giá.' });
    res.json({ proposal: mapProposal(row) });
  });

  app.post('/api/proposals', (req: Request, res: Response) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const rawItems = Array.isArray(b.items) ? b.items : [];
    if (!title || rawItems.length === 0) return res.status(400).json({ error: 'Thiếu tiêu đề hoặc danh mục báo giá.' });
    const items = rawItems.map((it: any) => {
      const qty = Math.max(1, Number(it.qty) || 1);
      const unitPriceVnd = Math.max(0, Number(it.unitPriceVnd ?? it.unit_price_vnd) || 0);
      return {
        sku: String(it.sku || ''),
        name: String(it.name || ''),
        unit: String(it.unit || 'Gói'),
        qty,
        unitPriceVnd,
        lineTotalVnd: qty * unitPriceVnd,
      };
    });
    const subtotal = items.reduce((s: number, it: any) => s + it.lineTotalVnd, 0);
    const discount = Math.max(0, Math.min(subtotal, Number(b.discountVnd) || 0));
    const total = subtotal - discount;
    const code = `ROAR-QT-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const info = db
      .prepare(
        `INSERT INTO esign_proposals (
          code, title, client_company, client_name, client_email, client_phone, client_tax_id,
          valid_until, items_json, subtotal_vnd, discount_vnd, total_vnd, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        code,
        title,
        String(b.clientCompany || '').trim(),
        String(b.clientName || '').trim(),
        String(b.clientEmail || '').trim(),
        String(b.clientPhone || '').trim(),
        String(b.clientTaxId || '').trim(),
        String(b.validUntil || '').trim(),
        JSON.stringify(items),
        subtotal,
        discount,
        total,
        String(b.notes || '').trim()
      );
    const created = db.prepare('SELECT * FROM esign_proposals WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ proposal: mapProposal(created) });
  });

  app.post('/api/proposals/:code/sign', (req: Request, res: Response) => {
    const code = String(req.params.code || '').trim();
    const row = db.prepare('SELECT * FROM esign_proposals WHERE code = ?').get(code) as any;
    if (!row) return res.status(404).json({ error: 'Không tìm thấy báo giá.' });
    const b = req.body || {};
    const signerName = String(b.signerName || '').trim();
    const sig = String(b.signatureDataUrl || '').trim();
    if (!signerName || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length > 350000) {
      return res.status(400).json({ error: 'Chữ ký hoặc họ tên không hợp lệ.' });
    }
    const signedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
    db.prepare(
      `UPDATE esign_proposals
       SET status = 'signed', signer_name = ?, signer_title = ?, client_tax_id = COALESCE(NULLIF(?, ''), client_tax_id),
           signature_data_url = ?, signed_at = ?
       WHERE id = ?`
    ).run(signerName, String(b.signerTitle || '').trim(), String(b.clientTaxId || '').trim(), sig, signedAt, row.id);
    const updated = db.prepare('SELECT * FROM esign_proposals WHERE id = ?').get(row.id);
    res.json({ proposal: mapProposal(updated) });
  });

  // ---- NPS Surveys ----
  app.post('/api/nps', (req: Request, res: Response) => {
    const b = req.body || {};
    const score = Number(b.score);
    if (!Number.isFinite(score) || score < 0 || score > 10) {
      return res.status(400).json({ error: 'Điểm hài lòng phải từ 0 đến 10.' });
    }
    const info = db
      .prepare('INSERT INTO nps_surveys (order_number, customer_name, customer_email, score, tags_json, comment) VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        String(b.orderNumber || '').trim(),
        String(b.customerName || 'Khách hàng ROAR').trim(),
        String(b.customerEmail || '').trim(),
        Math.round(score),
        JSON.stringify(Array.isArray(b.tags) ? b.tags.map(String) : []),
        String(b.comment || '').trim()
      );
    res.status(201).json({ id: info.lastInsertRowid });
  });

  app.get('/api/admin/nps', deps.requirePermission('orders'), (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM nps_surveys ORDER BY id DESC').all() as any[];
    const surveys = rows.map((r) => ({
      ...r,
      tags: (() => {
        try {
          return JSON.parse(r.tags_json || '[]');
        } catch {
          return [];
        }
      })(),
    }));
    const total = surveys.length;
    const promoters = surveys.filter((s) => s.score >= 9).length;
    const passives = surveys.filter((s) => s.score >= 7 && s.score <= 8).length;
    const detractors = surveys.filter((s) => s.score <= 6).length;
    const npsScore = total > 0 ? Math.round(((promoters - detractors) / total) * 100) : 0;
    const avgScore = total > 0 ? Number((surveys.reduce((a, b) => a + b.score, 0) / total).toFixed(1)) : 0;
    res.json({ summary: { total, promoters, passives, detractors, npsScore, avgScore }, surveys });
  });

  // ---- Suppliers & Purchase Orders ----
  app.get('/api/admin/suppliers', deps.requirePermission('products'), (_req: Request, res: Response) => {
    res.json({ suppliers: db.prepare('SELECT * FROM suppliers ORDER BY id DESC').all() });
  });

  app.post('/api/admin/suppliers', deps.requirePermission('products'), (req: Request, res: Response) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Thiếu tên nhà cung cấp.' });
    const code = String(b.code || `SUP-${Date.now().toString().slice(-4)}`).trim();
    const info = db
      .prepare(
        'INSERT INTO suppliers (code, name, contact_name, phone, email, region, category, payment_terms, rating, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        code,
        name,
        String(b.contactName || '').trim(),
        String(b.phone || '').trim(),
        String(b.email || '').trim(),
        String(b.region || '').trim(),
        String(b.category || 'green_bean').trim(),
        String(b.paymentTerms || 'Net 15').trim(),
        Math.min(5, Math.max(1, Number(b.rating) || 5)),
        String(b.notes || '').trim()
      );
    res.status(201).json({ supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.delete('/api/admin/suppliers/:id', deps.requirePermission('products'), (req: Request, res: Response) => {
    db.prepare('DELETE FROM suppliers WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.get('/api/admin/purchase-orders', deps.requirePermission('products'), (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM purchase_orders ORDER BY id DESC').all() as any[];
    res.json({
      purchaseOrders: rows.map((r) => ({
        ...r,
        items: (() => {
          try {
            return JSON.parse(r.items_json || '[]');
          } catch {
            return [];
          }
        })(),
      })),
    });
  });

  app.post('/api/admin/purchase-orders', deps.requirePermission('products'), (req: Request, res: Response) => {
    const b = req.body || {};
    const items = Array.isArray(b.items) ? b.items : [];
    if (!b.supplierName || items.length === 0) return res.status(400).json({ error: 'Thiếu nhà cung cấp hoặc mặt hàng.' });
    const total = items.reduce((s: number, it: any) => s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitCostVnd) || 0), 0);
    const poNumber = `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const info = db
      .prepare(
        'INSERT INTO purchase_orders (po_number, supplier_id, supplier_name, expected_date, notes, items_json, total_vnd) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        poNumber,
        Number(b.supplierId) || null,
        String(b.supplierName).trim(),
        String(b.expectedDate || '').trim(),
        String(b.notes || '').trim(),
        JSON.stringify(items),
        total
      );
    const created = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(info.lastInsertRowid) as any;
    res.status(201).json({ purchaseOrder: { ...created, items } });
  });

  app.post('/api/admin/purchase-orders/:id/receive', deps.requirePermission('products'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id) as any;
    if (!po) return res.status(404).json({ error: 'Không tìm thấy PO.' });
    if (po.status === 'received') return res.json({ purchaseOrder: po });
    const items = (() => {
      try {
        return JSON.parse(po.items_json || '[]');
      } catch {
        return [];
      }
    })();
    for (const it of items) {
      if (it.productId) {
        try {
          db.prepare('UPDATE products SET stock = COALESCE(stock, 0) + ? WHERE id = ?').run(Math.max(0, Number(it.qty) || 0), Number(it.productId));
        } catch {
          // ignore if products table schema differs
        }
      }
    }
    const receivedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
    db.prepare(`UPDATE purchase_orders SET status = 'received', received_at = ? WHERE id = ?`).run(receivedAt, id);
    res.json({ purchaseOrder: { ...po, status: 'received', received_at: receivedAt, items } });
  });

  app.delete('/api/admin/purchase-orders/:id', deps.requirePermission('products'), (req: Request, res: Response) => {
    db.prepare('DELETE FROM purchase_orders WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });
}
