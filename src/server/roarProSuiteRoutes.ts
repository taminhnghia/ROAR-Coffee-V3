import type { Express, Request, Response, NextFunction } from 'express';
import type Database from 'better-sqlite3';

interface ProSuiteDeps {
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  requirePermission: (perm: string) => (req: Request, res: Response, next: NextFunction) => void;
}

const VALID_RMA_STATUSES = new Set(['open', 'reviewing', 'resolved', 'rejected']);
const VALID_BOOKING_STATUSES = new Set(['confirmed', 'checked_in', 'completed', 'cancelled']);
const VALID_VAT_STATUSES = new Set(['pending', 'issued', 'rejected']);

export function registerRoarProSuiteRoutes(
  app: Express,
  db: Database.Database,
  deps: ProSuiteDeps
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS coa_certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cert_code TEXT UNIQUE NOT NULL,
      batch_code TEXT NOT NULL,
      product_name TEXT NOT NULL,
      origin_region TEXT DEFAULT '',
      farm_elevation TEXT DEFAULT '',
      varietal TEXT DEFAULT '',
      process_method TEXT DEFAULT '',
      roast_level TEXT DEFAULT 'Medium',
      roast_date TEXT DEFAULT '',
      harvest_crop TEXT DEFAULT '',
      moisture_pct REAL DEFAULT 10.8,
      screen_size TEXT DEFAULT 'S18 (100%)',
      density_gl INTEGER DEFAULT 710,
      sca_score REAL DEFAULT 85.5,
      sensory_json TEXT DEFAULT '{}',
      degas_hours TEXT DEFAULT '24–72h',
      qa_inspector TEXT DEFAULT 'Nguyễn Minh Khôi · Q-Grader',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS b2b_credit_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_code TEXT UNIQUE NOT NULL,
      company_name TEXT NOT NULL,
      tax_id TEXT DEFAULT '',
      contact_name TEXT DEFAULT '',
      contact_email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      payment_terms TEXT DEFAULT 'Net 30',
      credit_limit_vnd INTEGER DEFAULT 50000000,
      used_credit_vnd INTEGER DEFAULT 0,
      next_due_date TEXT DEFAULT '',
      status TEXT DEFAULT 'active',
      ledger_json TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS b2b_vat_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT UNIQUE NOT NULL,
      order_number TEXT DEFAULT '',
      company_name TEXT NOT NULL,
      tax_id TEXT NOT NULL,
      company_address TEXT DEFAULT '',
      recipient_email TEXT NOT NULL,
      amount_vnd INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      status TEXT DEFAULT 'pending',
      invoice_number TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rma_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      order_number TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      issue_type TEXT NOT NULL,
      description TEXT NOT NULL,
      desired_resolution TEXT DEFAULT 'replace',
      status TEXT DEFAULT 'open',
      admin_reply TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cupping_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT UNIQUE NOT NULL,
      session_type TEXT NOT NULL,
      session_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      guest_count INTEGER DEFAULT 1,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      company_name TEXT DEFAULT '',
      tasting_focus TEXT DEFAULT '',
      status TEXT DEFAULT 'confirmed',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_email TEXT NOT NULL,
      actor_role TEXT DEFAULT 'admin',
      category TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT DEFAULT '',
      detail TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  const writeAudit = (actorEmail: string, category: string, action: string, target: string, detail: string) => {
    try {
      db.prepare(
        'INSERT INTO admin_audit_logs (actor_email, actor_role, category, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        String(actorEmail || 'system').slice(0, 120),
        'admin',
        String(category || 'system').slice(0, 48),
        String(action || '').slice(0, 120),
        String(target || '').slice(0, 120),
        String(detail || '').slice(0, 500)
      );
    } catch {
      // non-fatal
    }
  };

  // Seed COA Certificates
  const coaCount = (db.prepare('SELECT COUNT(*) AS cnt FROM coa_certificates').get() as any)?.cnt || 0;
  if (coaCount === 0) {
    const ins = db.prepare(`
      INSERT OR IGNORE INTO coa_certificates
      (cert_code, batch_code, product_name, origin_region, farm_elevation, varietal, process_method, roast_level, roast_date, harvest_crop, moisture_pct, screen_size, density_gl, sca_score, sensory_json, degas_hours, qa_inspector, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const today = new Date().toISOString().slice(0, 10);
    ins.run(
      'COA-ROAR-2601',
      'ROAR-CD-2601',
      'Arabica Cầu Đất Specialty Washed',
      'Cầu Đất, Đà Lạt, Lâm Đồng',
      '1,520m – 1,650m',
      'Bourbon · Catimor Tuyển Chọn',
      'Full Washed · Phơi Giàn 18 Ngày',
      'Light-Medium (Agtron #64)',
      today,
      'Vụ Mùa 2025/2026',
      10.6,
      'S18 (98.5%) · 0 Primary Defects',
      724,
      86.75,
      JSON.stringify({ fragrance: 8.75, flavor: 8.75, aftertaste: 8.5, acidity: 8.75, body: 8.5, balance: 8.75, sweetness: 9.0 }),
      '36–72h (Tối ưu Pour-over & Espresso)',
      'Trần Hoàng Nam · Certified Q-Arabica Grader',
      '100% rang mộc không tẩm bơ/phụ gia. Đạt chuẩn xuất khẩu SCA Specialty Grade.'
    );
    ins.run(
      'COA-ROAR-2602',
      'ROAR-DL-2602',
      'Fine Robusta Đắk Lắk Honey Process',
      'Cư M’gar, Đắk Lắk',
      '750m – 820m',
      'TR4 · Robusta Sẻ Chín Đỏ 100%',
      'Red Honey · Lên Men Kỵ Khí 48h',
      'Medium-Dark (Agtron #52)',
      today,
      'Vụ Mùa 2025/2026',
      11.1,
      'S18 (96%) · <2 Secondary Defects',
      708,
      84.25,
      JSON.stringify({ fragrance: 8.25, flavor: 8.5, aftertaste: 8.5, acidity: 8.0, body: 9.0, balance: 8.5, sweetness: 8.75 }),
      '48–96h (Crema dày cho Phin & Espresso)',
      'Trần Hoàng Nam · Certified Q-Robusta Grader',
      'Hậu ngọt sô-cô-la đen, hạt dẻ rang và mật mía tự nhiên. Không gắt, không cháy khét.'
    );
    ins.run(
      'COA-ROAR-2603',
      'ROAR-SR-2603',
      'ROAR Signature Reserve Blend 70/30',
      'Cầu Đất (70%) + Đắk Lắk (30%)',
      '800m – 1,600m',
      'Arabica Washed + Fine Robusta Honey',
      'Split-Roast · Phối Trộn Sau Rang',
      'Medium Omni (Agtron #58)',
      today,
      'Vụ Mùa 2025/2026',
      10.8,
      'S18 Đồng Nhất',
      716,
      85.5,
      JSON.stringify({ fragrance: 8.5, flavor: 8.75, aftertaste: 8.5, acidity: 8.25, body: 8.75, balance: 8.75, sweetness: 8.75 }),
      '48–72h',
      'Nguyễn Minh Khôi · Head Roaster ROAR',
      'Hồ sơ rang cân bằng đặc trưng của ROAR Coffee, phù hợp chuỗi quán và quà tặng doanh nghiệp.'
    );
  }

  // Seed B2B Credit Accounts
  const creditCount = (db.prepare('SELECT COUNT(*) AS cnt FROM b2b_credit_accounts').get() as any)?.cnt || 0;
  if (creditCount === 0) {
    const ins = db.prepare(`
      INSERT OR IGNORE INTO b2b_credit_accounts
      (account_code, company_name, tax_id, contact_name, contact_email, phone, payment_terms, credit_limit_vnd, used_credit_vnd, next_due_date, status, ledger_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const due15 = new Date(Date.now() + 12 * 86400000).toISOString().slice(0, 10);
    const due25 = new Date(Date.now() + 24 * 86400000).toISOString().slice(0, 10);
    ins.run(
      'B2B-CR-001',
      'Công Ty TNHH Chuỗi Cà Phê Sài Gòn Heritage',
      '0316842190',
      'Lê Quang Minh',
      'procurement@saigonheritage.vn',
      '0908 412 889',
      'Net 30',
      80000000,
      34500000,
      due15,
      'active',
      JSON.stringify([
        { id: 'INV-2601', date: '2026-11-12', type: 'invoice', ref: 'ROAR-B2B-8812', amountVnd: 22500000, note: '45kg Signature Blend + 15kg Cầu Đất' },
        { id: 'PAY-2601', date: '2026-11-20', type: 'payment', ref: 'CK-VCB-9921', amountVnd: -15000000, note: 'Thanh toán đợt 1 chuyển khoản VietQR' },
        { id: 'INV-2602', date: '2026-11-28', type: 'invoice', ref: 'ROAR-B2B-8940', amountVnd: 27000000, note: '60kg Fine Robusta Honey + Tem OEM' },
      ])
    );
    ins.run(
      'B2B-CR-002',
      'Tập Đoàn Công Nghệ NovaLink Việt Nam',
      '0109248811',
      'Phạm Thảo Nguyên',
      'admin.hr@novalink.vn',
      '0912 775 210',
      'Net 15',
      50000000,
      18900000,
      due25,
      'active',
      JSON.stringify([
        { id: 'INV-2608', date: '2026-11-25', type: 'invoice', ref: 'ROAR-CORP-552', amountVnd: 18900000, note: '30 Hộp quà ROAR-CORP-01 + Hạt Pantry' },
      ])
    );
  }

  // Seed RMA Tickets
  const rmaCount = (db.prepare('SELECT COUNT(*) AS cnt FROM rma_tickets').get() as any)?.cnt || 0;
  if (rmaCount === 0) {
    db.prepare(`
      INSERT OR IGNORE INTO rma_tickets
      (ticket_code, order_number, customer_name, customer_email, customer_phone, issue_type, description, desired_resolution, status, admin_reply)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'RMA-2601',
      'ROAR-88412',
      'Nguyễn Quốc Bảo',
      'bao.nguyen@example.com',
      '0903 551 209',
      'wrong_grind',
      'Mình đặt xay Phin nhưng nhận túi nguyên hạt, nhờ ROAR hỗ trợ đổi túi xay Phin giúp mình nhé.',
      'replace',
      'resolved',
      'ROAR đã gửi bù 01 túi 500g xay Phin mới rang sáng nay qua GHTK và tặng thêm voucher 50.000đ xin lỗi quý khách.'
    );
  }

  // Seed Cupping Booking
  const bookCount = (db.prepare('SELECT COUNT(*) AS cnt FROM cupping_bookings').get() as any)?.cnt || 0;
  if (bookCount === 0) {
    const nextSat = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
    db.prepare(`
      INSERT OR IGNORE INTO cupping_bookings
      (booking_code, session_type, session_date, time_slot, guest_count, full_name, phone, email, company_name, tasting_focus, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'ROAR-TOUR-8801',
      'b2b_roastery_tour',
      nextSat,
      '10:00 – 11:30',
      3,
      'Võ Thanh Tùng',
      '0909 818 332',
      'tung.vo@kafehouse.vn',
      'Kafe House District 3',
      'Test mẫu Fine Robusta Honey & Blend Espresso cho menu mới',
      'confirmed'
    );
  }

  // Seed Audit Logs
  const auditCount = (db.prepare('SELECT COUNT(*) AS cnt FROM admin_audit_logs').get() as any)?.cnt || 0;
  if (auditCount === 0) {
    const ins = db.prepare(
      'INSERT INTO admin_audit_logs (actor_email, actor_role, category, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)'
    );
    ins.run('admin@roarcoffee.vn', 'super_admin', 'inventory', 'Xác nhận nhập kho PO', 'PO-261201-4410', 'Cộng +45 túi Arabica Cầu Đất 500g từ HTX Nông Trại Cầu Đất');
    ins.run('admin@roarcoffee.vn', 'super_admin', 'wallet', 'Duyệt nạp Ví ROAR', 'ROAR-VIP-0088', 'Cộng +2.000.000đ sau khi đối soát VietQR thành công');
    ins.run('admin@roarcoffee.vn', 'super_admin', 'coa', 'Phát hành chứng thư COA', 'COA-ROAR-2601', 'Lô rang ROAR-CD-2601 · Điểm SCA 86.75');
    ins.run('admin@roarcoffee.vn', 'super_admin', 'rma', 'Hoàn tất xử lý RMA', 'RMA-2601', 'Đổi túi xay Phin miễn phí cho đơn ROAR-88412');
  }

  // ===================== 1. COA CERTIFICATES =====================
  app.get('/api/coa-certificates', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = db.prepare('SELECT * FROM coa_certificates ORDER BY id DESC LIMIT 100').all() as any[];
    const mapped = rows
      .map((r) => ({ ...r, sensory: JSON.parse(r.sensory_json || '{}') }))
      .filter((r) =>
        !q
          ? true
          : r.cert_code.toLowerCase().includes(q) ||
            r.batch_code.toLowerCase().includes(q) ||
            r.product_name.toLowerCase().includes(q) ||
            r.origin_region.toLowerCase().includes(q)
      );
    res.json({ certificates: mapped });
  });

  app.get('/api/coa-certificates/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const row = db
      .prepare('SELECT * FROM coa_certificates WHERE UPPER(cert_code) = ? OR UPPER(batch_code) = ?')
      .get(code, code) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy chứng thư COA cho mã lô này.' });
      return;
    }
    res.json({ certificate: { ...row, sensory: JSON.parse(row.sensory_json || '{}') } });
  });

  app.post('/api/admin/coa-certificates', deps.requirePermission('products'), (req, res) => {
    const productName = String(req.body?.productName || '').trim().slice(0, 160);
    const batchCode = String(req.body?.batchCode || '').trim().toUpperCase().slice(0, 48);
    if (!productName || !batchCode) {
      res.status(400).json({ error: 'Vui lòng nhập tên sản phẩm và mã lô rang.' });
      return;
    }
    const certCode =
      String(req.body?.certCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 40) || `COA-ROAR-${Math.floor(1000 + Math.random() * 9000)}`;
    const sensory = req.body?.sensory && typeof req.body.sensory === 'object'
      ? req.body.sensory
      : { fragrance: 8.5, flavor: 8.5, aftertaste: 8.5, acidity: 8.25, body: 8.5, balance: 8.5, sweetness: 8.75 };
    try {
      const info = db
        .prepare(`
          INSERT INTO coa_certificates
          (cert_code, batch_code, product_name, origin_region, farm_elevation, varietal, process_method, roast_level, roast_date, harvest_crop, moisture_pct, screen_size, density_gl, sca_score, sensory_json, degas_hours, qa_inspector, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          certCode,
          batchCode,
          productName,
          String(req.body?.originRegion || 'Tây Nguyên, Việt Nam').trim().slice(0, 120),
          String(req.body?.farmElevation || '1,400m').trim().slice(0, 60),
          String(req.body?.varietal || 'Arabica / Fine Robusta').trim().slice(0, 100),
          String(req.body?.processMethod || 'Honey / Washed').trim().slice(0, 100),
          String(req.body?.roastLevel || 'Medium').trim().slice(0, 60),
          String(req.body?.roastDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 20),
          String(req.body?.harvestCrop || '2025/2026').trim().slice(0, 40),
          Number(req.body?.moisturePct || 10.8),
          String(req.body?.screenSize || 'S18').trim().slice(0, 60),
          Math.round(Number(req.body?.densityGl || 712)),
          Number(req.body?.scaScore || 85.5),
          JSON.stringify(sensory),
          String(req.body?.degasHours || '24–72h').trim().slice(0, 60),
          String(req.body?.qaInspector || 'Head Roaster ROAR Coffee').trim().slice(0, 100),
          String(req.body?.notes || '').trim().slice(0, 500)
        );
      const created = db.prepare('SELECT * FROM coa_certificates WHERE id = ?').get(info.lastInsertRowid) as any;
      writeAudit(String((req as any).authUser?.email || 'admin'), 'coa', 'Phát hành chứng thư COA', certCode, `${productName} (${batchCode})`);
      res.status(201).json({ ok: true, certificate: { ...created, sensory } });
    } catch (e: any) {
      if (String(e?.message || '').includes('UNIQUE')) {
        res.status(409).json({ error: `Mã chứng thư ${certCode} đã tồn tại.` });
        return;
      }
      res.status(500).json({ error: 'Không thể tạo chứng thư COA.' });
    }
  });

  app.delete('/api/admin/coa-certificates/:id', deps.requirePermission('products'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid COA id' });
      return;
    }
    const existing = db.prepare('SELECT cert_code FROM coa_certificates WHERE id = ?').get(id) as any;
    db.prepare('DELETE FROM coa_certificates WHERE id = ?').run(id);
    if (existing) {
      writeAudit(String((req as any).authUser?.email || 'admin'), 'coa', 'Xóa chứng thư COA', existing.cert_code, 'Xóa bản ghi COA');
    }
    res.json({ ok: true });
  });

  // ===================== 2. B2B CREDIT & VAT PORTAL =====================
  app.get('/api/b2b-credit', (_req, res) => {
    const accounts = (db.prepare('SELECT * FROM b2b_credit_accounts ORDER BY id DESC LIMIT 100').all() as any[]).map(
      (a) => ({ ...a, ledger: JSON.parse(a.ledger_json || '[]') })
    );
    const vatRequests = db.prepare('SELECT * FROM b2b_vat_requests ORDER BY id DESC LIMIT 100').all();
    res.json({ accounts, vatRequests });
  });

  app.post('/api/b2b-credit/vat-request', (req, res) => {
    const companyName = String(req.body?.companyName || '').trim().slice(0, 180);
    const taxId = String(req.body?.taxId || '').trim().slice(0, 32);
    const recipientEmail = String(req.body?.recipientEmail || '').trim().slice(0, 140);
    if (!companyName || !taxId || !recipientEmail) {
      res.status(400).json({ error: 'Vui lòng nhập Tên công ty, Mã số thuế và Email nhận hóa đơn VAT.' });
      return;
    }
    const requestCode = `VAT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const info = db
      .prepare(`
        INSERT INTO b2b_vat_requests (request_code, order_number, company_name, tax_id, company_address, recipient_email, amount_vnd, notes, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
      `)
      .run(
        requestCode,
        String(req.body?.orderNumber || '').trim().slice(0, 64),
        companyName,
        taxId,
        String(req.body?.companyAddress || '').trim().slice(0, 240),
        recipientEmail,
        Math.max(0, Math.round(Number(req.body?.amountVnd || 0))),
        String(req.body?.notes || '').trim().slice(0, 500)
      );
    const created = db.prepare('SELECT * FROM b2b_vat_requests WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, vatRequest: created });
  });

  app.post('/api/admin/b2b-credit', deps.requirePermission('b2b'), (req, res) => {
    const companyName = String(req.body?.companyName || '').trim().slice(0, 180);
    if (!companyName) {
      res.status(400).json({ error: 'Vui lòng nhập tên công ty đối tác.' });
      return;
    }
    const accountCode = `B2B-CR-${Math.floor(100 + Math.random() * 900)}`;
    const creditLimitVnd = Math.max(0, Math.round(Number(req.body?.creditLimitVnd || 30000000)));
    const usedCreditVnd = Math.max(0, Math.round(Number(req.body?.usedCreditVnd || 0)));
    const info = db
      .prepare(`
        INSERT INTO b2b_credit_accounts (account_code, company_name, tax_id, contact_name, contact_email, phone, payment_terms, credit_limit_vnd, used_credit_vnd, next_due_date, status, ledger_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', '[]')
      `)
      .run(
        accountCode,
        companyName,
        String(req.body?.taxId || '').trim().slice(0, 32),
        String(req.body?.contactName || '').trim().slice(0, 120),
        String(req.body?.contactEmail || '').trim().slice(0, 140),
        String(req.body?.phone || '').trim().slice(0, 40),
        String(req.body?.paymentTerms || 'Net 30').trim().slice(0, 32),
        creditLimitVnd,
        usedCreditVnd,
        String(req.body?.nextDueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)).slice(0, 20)
      );
    const row = db.prepare('SELECT * FROM b2b_credit_accounts WHERE id = ?').get(info.lastInsertRowid) as any;
    writeAudit(String((req as any).authUser?.email || 'admin'), 'b2b_credit', 'Mở hạn mức công nợ B2B', accountCode, `${companyName} · Hạn mức ${creditLimitVnd.toLocaleString('vi-VN')}đ`);
    res.status(201).json({ ok: true, account: { ...row, ledger: [] } });
  });

  app.patch('/api/admin/b2b-credit/:id/payment', deps.requirePermission('b2b'), (req, res) => {
    const id = Number(req.params.id);
    const amountVnd = Math.round(Number(req.body?.amountVnd || 0));
    const entryType = req.body?.type === 'invoice' ? 'invoice' : 'payment';
    if (!Number.isInteger(id) || id <= 0 || amountVnd <= 0) {
      res.status(400).json({ error: 'Số tiền không hợp lệ.' });
      return;
    }
    const row = db.prepare('SELECT * FROM b2b_credit_accounts WHERE id = ?').get(id) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản công nợ.' });
      return;
    }
    const ledger = JSON.parse(row.ledger_json || '[]') as any[];
    const signedAmt = entryType === 'payment' ? -amountVnd : amountVnd;
    const nextUsed = Math.max(0, Number(row.used_credit_vnd || 0) + signedAmt);
    ledger.unshift({
      id: `${entryType === 'payment' ? 'PAY' : 'INV'}-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      type: entryType,
      ref: String(req.body?.ref || 'GD-ROAR').trim().slice(0, 48),
      amountVnd: signedAmt,
      note: String(req.body?.note || (entryType === 'payment' ? 'Thanh toán công nợ' : 'Ghi nhận công nợ đơn B2B')).trim().slice(0, 200),
    });
    db.prepare('UPDATE b2b_credit_accounts SET used_credit_vnd = ?, ledger_json = ? WHERE id = ?').run(
      nextUsed,
      JSON.stringify(ledger.slice(0, 60)),
      id
    );
    writeAudit(
      String((req as any).authUser?.email || 'admin'),
      'b2b_credit',
      entryType === 'payment' ? 'Ghi nhận thanh toán công nợ' : 'Ghi tăng công nợ B2B',
      row.account_code,
      `${row.company_name}: ${signedAmt > 0 ? '+' : ''}${signedAmt.toLocaleString('vi-VN')}đ`
    );
    const updated = db.prepare('SELECT * FROM b2b_credit_accounts WHERE id = ?').get(id) as any;
    res.json({ ok: true, account: { ...updated, ledger } });
  });

  app.patch('/api/admin/b2b-credit/vat/:id', deps.requirePermission('b2b'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !VALID_VAT_STATUSES.has(status)) {
      res.status(400).json({ error: 'Trạng thái hóa đơn VAT không hợp lệ.' });
      return;
    }
    const invoiceNumber = String(req.body?.invoiceNumber || '').trim().slice(0, 64);
    db.prepare('UPDATE b2b_vat_requests SET status = ?, invoice_number = ? WHERE id = ?').run(status, invoiceNumber, id);
    const updated = db.prepare('SELECT * FROM b2b_vat_requests WHERE id = ?').get(id) as any;
    if (updated) {
      writeAudit(String((req as any).authUser?.email || 'admin'), 'b2b_credit', 'Cập nhật yêu cầu hóa đơn VAT', updated.request_code, `Trạng thái: ${status}${invoiceNumber ? ` · Số HĐ ${invoiceNumber}` : ''}`);
    }
    res.json({ ok: true, vatRequest: updated });
  });

  // ===================== 3. RMA & SUPPORT TICKETS =====================
  app.get('/api/rma-tickets', (req, res) => {
    const emailFilter = String(req.query.email || '').trim().toLowerCase();
    const authUser = (req as any).authUser;
    const isAdmin = authUser?.role === 'admin';
    if (isAdmin && !emailFilter) {
      const rows = db.prepare('SELECT * FROM rma_tickets ORDER BY id DESC LIMIT 200').all();
      res.json({ tickets: rows });
      return;
    }
    const targetEmail = (authUser?.email || emailFilter).toLowerCase();
    if (!targetEmail) {
      res.json({ tickets: [] });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM rma_tickets WHERE LOWER(customer_email) = ? ORDER BY id DESC LIMIT 100')
      .all(targetEmail);
    res.json({ tickets: rows });
  });

  app.post('/api/rma-tickets', (req, res) => {
    const orderNumber = String(req.body?.orderNumber || '').trim().slice(0, 64);
    const customerName = String(req.body?.customerName || '').trim().slice(0, 120);
    const issueType = String(req.body?.issueType || 'wrong_grind').trim().slice(0, 48);
    const description = String(req.body?.description || '').trim().slice(0, 1000);
    if (!orderNumber || !customerName || !description) {
      res.status(400).json({ error: 'Vui lòng nhập Mã đơn hàng, Họ tên và Mô tả chi tiết vấn đề.' });
      return;
    }
    const ticketCode = `RMA-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const authUser = (req as any).authUser;
    const info = db
      .prepare(`
        INSERT INTO rma_tickets (ticket_code, user_id, order_number, customer_name, customer_email, customer_phone, issue_type, description, desired_resolution, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
      `)
      .run(
        ticketCode,
        authUser?.id || null,
        orderNumber,
        customerName,
        String(req.body?.customerEmail || authUser?.email || '').trim().slice(0, 140),
        String(req.body?.customerPhone || '').trim().slice(0, 40),
        issueType,
        description,
        String(req.body?.desiredResolution || 'replace').trim().slice(0, 48)
      );
    const created = db.prepare('SELECT * FROM rma_tickets WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, ticket: created });
  });

  app.patch('/api/admin/rma-tickets/:id', deps.requirePermission('customers'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !VALID_RMA_STATUSES.has(status)) {
      res.status(400).json({ error: 'Trạng thái phiếu RMA không hợp lệ.' });
      return;
    }
    const adminReply = String(req.body?.adminReply || '').trim().slice(0, 1000);
    const nowSql = new Date().toISOString().slice(0, 19).replace('T', ' ');
    db.prepare('UPDATE rma_tickets SET status = ?, admin_reply = ?, updated_at = ? WHERE id = ?').run(
      status,
      adminReply,
      nowSql,
      id
    );
    const updated = db.prepare('SELECT * FROM rma_tickets WHERE id = ?').get(id) as any;
    if (updated) {
      writeAudit(String((req as any).authUser?.email || 'admin'), 'rma', 'Cập nhật phiếu RMA', updated.ticket_code, `Trạng thái → ${status}`);
    }
    res.json({ ok: true, ticket: updated });
  });

  // ===================== 4. CUPPING & ROASTERY TOUR BOOKINGS =====================
  app.get('/api/cupping-bookings', (req, res) => {
    const code = String(req.query.code || '').trim().toUpperCase();
    if (code) {
      const one = db.prepare('SELECT * FROM cupping_bookings WHERE UPPER(booking_code) = ?').get(code);
      res.json({ bookings: one ? [one] : [] });
      return;
    }
    const rows = db.prepare('SELECT * FROM cupping_bookings ORDER BY id DESC LIMIT 120').all();
    res.json({ bookings: rows });
  });

  app.post('/api/cupping-bookings', (req, res) => {
    const sessionType = String(req.body?.sessionType || 'specialty_cupping').trim().slice(0, 64);
    const sessionDate = String(req.body?.sessionDate || '').trim().slice(0, 20);
    const timeSlot = String(req.body?.timeSlot || '').trim().slice(0, 40);
    const fullName = String(req.body?.fullName || '').trim().slice(0, 120);
    const phone = String(req.body?.phone || '').trim().slice(0, 40);
    if (!sessionDate || !timeSlot || !fullName || !phone) {
      res.status(400).json({ error: 'Vui lòng chọn ngày, khung giờ và điền Họ tên, Số điện thoại.' });
      return;
    }
    const bookingCode = `ROAR-TOUR-${Math.floor(1000 + Math.random() * 9000)}`;
    const guestCount = Math.max(1, Math.min(20, Math.floor(Number(req.body?.guestCount || 1))));
    const info = db
      .prepare(`
        INSERT INTO cupping_bookings (booking_code, session_type, session_date, time_slot, guest_count, full_name, phone, email, company_name, tasting_focus, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
      `)
      .run(
        bookingCode,
        sessionType,
        sessionDate,
        timeSlot,
        guestCount,
        fullName,
        phone,
        String(req.body?.email || '').trim().slice(0, 140),
        String(req.body?.companyName || '').trim().slice(0, 140),
        String(req.body?.tastingFocus || '').trim().slice(0, 400)
      );
    const created = db.prepare('SELECT * FROM cupping_bookings WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, booking: created });
  });

  app.patch('/api/admin/cupping-bookings/:id', deps.requirePermission('customers'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !VALID_BOOKING_STATUSES.has(status)) {
      res.status(400).json({ error: 'Trạng thái lịch đặt không hợp lệ.' });
      return;
    }
    db.prepare('UPDATE cupping_bookings SET status = ? WHERE id = ?').run(status, id);
    const updated = db.prepare('SELECT * FROM cupping_bookings WHERE id = ?').get(id) as any;
    if (updated) {
      writeAudit(String((req as any).authUser?.email || 'admin'), 'booking', 'Cập nhật lịch Cupping/Tour', updated.booking_code, `Trạng thái → ${status}`);
    }
    res.json({ ok: true, booking: updated });
  });

  // ===================== 5. ADMIN AUDIT LOGS =====================
  app.get('/api/admin/audit-logs', deps.requirePermission('overview'), (req, res) => {
    const category = String(req.query.category || '').trim();
    const rows = category
      ? db.prepare('SELECT * FROM admin_audit_logs WHERE category = ? ORDER BY id DESC LIMIT 250').all(category)
      : db.prepare('SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 250').all();
    res.json({ logs: rows });
  });

  app.post('/api/admin/audit-logs', deps.requirePermission('overview'), (req, res) => {
    const category = String(req.body?.category || 'system').trim().slice(0, 48);
    const action = String(req.body?.action || '').trim().slice(0, 120);
    if (!action) {
      res.status(400).json({ error: 'Missing audit action' });
      return;
    }
    const actorEmail = String((req as any).authUser?.email || 'admin');
    writeAudit(
      actorEmail,
      category,
      action,
      String(req.body?.target || '').trim().slice(0, 120),
      String(req.body?.detail || '').trim().slice(0, 500)
    );
    res.status(201).json({ ok: true });
  });
}
