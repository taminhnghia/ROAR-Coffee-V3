import type { Express, Request, Response, NextFunction } from 'express';
import type Database from 'better-sqlite3';

interface SpecialtySuiteDeps {
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  requirePermission: (perm: string) => (req: Request, res: Response, next: NextFunction) => void;
}

const VALID_SAMPLE_STAGES = new Set(['requested', 'packed', 'shipped', 'cupped_feedback', 'converted_deal', 'closed']);
const VALID_CONTRACT_STATUSES = new Set(['active', 'expiring', 'completed', 'cancelled']);
const VALID_DELIVERY_STATUSES = new Set(['scheduled', 'in_transit', 'delivered', 'issue']);
const VALID_KIT_CATEGORIES = new Set(['spec_sheet', 'posm', 'visuals', 'sales_script', 'brew_guide']);

function isSafeHttpOrRelativeUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafePngSignatureDataUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (trimmed.length > 350000) return false;
  return /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

export function registerRoarSpecialtySuiteRoutes(
  app: Express,
  db: Database.Database,
  deps: SpecialtySuiteDeps
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roast_qc_sheets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      qc_code TEXT UNIQUE NOT NULL,
      batch_code TEXT NOT NULL,
      product_name TEXT NOT NULL,
      origin_region TEXT DEFAULT '',
      roaster_name TEXT DEFAULT 'Lê Hoàng Nam · Head Roaster',
      roast_date TEXT NOT NULL,
      charge_temp_c REAL DEFAULT 196,
      turning_point_c REAL DEFAULT 84,
      first_crack_sec INTEGER DEFAULT 510,
      drop_time_sec INTEGER DEFAULT 630,
      drop_temp_c REAL DEFAULT 206.5,
      dtr_pct REAL DEFAULT 19.0,
      sca_total REAL DEFAULT 85.75,
      scores_json TEXT DEFAULT '{}',
      curve_json TEXT DEFAULT '[]',
      tasting_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fefo_warehouse_lots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lot_code TEXT UNIQUE NOT NULL,
      sku TEXT NOT NULL,
      product_name TEXT NOT NULL,
      roast_date TEXT NOT NULL,
      initial_kg REAL DEFAULT 50,
      remaining_kg REAL DEFAULT 50,
      warehouse_zone TEXT DEFAULT 'Kho Rang Chính · Đà Lạt',
      promo_pushed INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS b2b_sample_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sample_code TEXT UNIQUE NOT NULL,
      cafe_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      city TEXT DEFAULT 'TP. Hồ Chí Minh',
      daily_cups INTEGER DEFAULT 120,
      machine_type TEXT DEFAULT 'Espresso 2 Group',
      selected_samples_json TEXT DEFAULT '[]',
      stage TEXT DEFAULT 'requested',
      tracking_code TEXT DEFAULT '',
      tasting_feedback TEXT DEFAULT '',
      converted_proposal_code TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS b2b_supply_contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contract_code TEXT UNIQUE NOT NULL,
      partner_name TEXT NOT NULL,
      tax_id TEXT DEFAULT '',
      contact_name TEXT DEFAULT '',
      contact_phone TEXT DEFAULT '',
      product_line TEXT NOT NULL,
      duration_months INTEGER DEFAULT 6,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      locked_price_vnd INTEGER NOT NULL,
      market_ref_price_vnd INTEGER NOT NULL,
      committed_kg REAL NOT NULL,
      drawn_kg REAL DEFAULT 0,
      status TEXT DEFAULT 'active',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delivery_pods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      delivery_code TEXT UNIQUE NOT NULL,
      order_number TEXT DEFAULT '',
      recipient_company TEXT NOT NULL,
      recipient_address TEXT NOT NULL,
      recipient_phone TEXT DEFAULT '',
      route_zone TEXT DEFAULT 'Nội thành TP.HCM',
      driver_name TEXT DEFAULT 'Nguyễn Văn Hùng',
      scheduled_date TEXT NOT NULL,
      items_json TEXT DEFAULT '[]',
      total_cartons INTEGER DEFAULT 1,
      status TEXT DEFAULT 'scheduled',
      signer_name TEXT DEFAULT '',
      received_cartons INTEGER DEFAULT 0,
      pod_notes TEXT DEFAULT '',
      signature_data_url TEXT DEFAULT '',
      signed_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS partner_media_kit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      format_label TEXT DEFAULT 'PDF · A4',
      summary TEXT DEFAULT '',
      file_url TEXT DEFAULT '',
      script_body TEXT DEFAULT '',
      updated_label TEXT DEFAULT '2026',
      downloads INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS esg_impact_certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cert_code TEXT UNIQUE NOT NULL,
      company_name TEXT NOT NULL,
      period_label TEXT NOT NULL,
      coffee_kg REAL NOT NULL,
      direct_trade_pct REAL DEFAULT 88,
      farmer_premium_vnd INTEGER DEFAULT 0,
      co2_saved_kg REAL DEFAULT 0,
      trees_supported INTEGER DEFAULT 0,
      origin_mix TEXT DEFAULT 'Cầu Đất Arabica & Đắk Lắk Fine Robusta',
      issued_by TEXT DEFAULT 'ROAR Coffee Sustainability Office',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  const writeAudit = (actorEmail: string, category: string, action: string, target: string, detail: string) => {
    try {
      db.prepare(
        `INSERT INTO admin_audit_logs (actor_email, actor_role, category, action, target, detail)
         VALUES (?, 'admin', ?, ?, ?, ?)`
      ).run(actorEmail || 'admin@roarcoffee.vn', category, action, target, detail);
    } catch {
      // ignore if audit table not yet initialized
    }
  };

  const qcCount = (db.prepare('SELECT COUNT(*) as c FROM roast_qc_sheets').get() as any)?.c || 0;
  if (qcCount === 0) {
    const insertQc = db.prepare(`
      INSERT INTO roast_qc_sheets (
        qc_code, batch_code, product_name, origin_region, roaster_name, roast_date,
        charge_temp_c, turning_point_c, first_crack_sec, drop_time_sec, drop_temp_c, dtr_pct,
        sca_total, scores_json, curve_json, tasting_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertQc.run(
      'QC-2026-081',
      'ROAR-CD-2603A',
      'Cầu Đất Arabica Washed · Signature Espresso',
      'Cầu Đất, Đà Lạt (1.550m)',
      'Lê Hoàng Nam · Q-Grader',
      '2026-03-08',
      195,
      83.5,
      504,
      618,
      205.8,
      18.4,
      86.75,
      JSON.stringify({
        fragrance: 8.75,
        flavor: 8.75,
        aftertaste: 8.5,
        acidity: 8.75,
        body: 8.5,
        balance: 8.5,
        uniformity: 10,
        cleanCup: 10,
        sweetness: 10,
        overall: 8.75,
        defects: 0,
      }),
      JSON.stringify([
        { min: 0, bt: 195, ror: 0 },
        { min: 1.5, bt: 83.5, ror: 2.5 },
        { min: 3, bt: 118, ror: 16.4 },
        { min: 4.5, bt: 146, ror: 14.2 },
        { min: 6, bt: 169, ror: 11.8 },
        { min: 7.5, bt: 187, ror: 9.5 },
        { min: 8.4, bt: 196.2, ror: 7.6, event: 'FC' },
        { min: 9.5, bt: 202.5, ror: 5.4 },
        { min: 10.3, bt: 205.8, ror: 4.1, event: 'DROP' },
      ]),
      'Hoa trắng, cam vàng chín, caramel bơ mặn, hậu ngọt dài sạch và cân bằng cho cả Espresso lẫn Pour-Over.'
    );
    insertQc.run(
      'QC-2026-082',
      'ROAR-DL-2603B',
      'Đắk Lắk Fine Robusta Honey · Bold House Blend',
      'Cư M’gar, Đắk Lắk (720m)',
      'Trần Minh Khôi · Head Roaster',
      '2026-03-09',
      200,
      86.0,
      528,
      654,
      211.4,
      19.3,
      84.5,
      JSON.stringify({
        fragrance: 8.25,
        flavor: 8.5,
        aftertaste: 8.25,
        acidity: 7.75,
        body: 9.0,
        balance: 8.25,
        uniformity: 10,
        cleanCup: 10,
        sweetness: 10,
        overall: 8.5,
        defects: 0,
      }),
      JSON.stringify([
        { min: 0, bt: 200, ror: 0 },
        { min: 1.5, bt: 86, ror: 2.8 },
        { min: 3, bt: 121, ror: 16.9 },
        { min: 4.5, bt: 149, ror: 14.8 },
        { min: 6, bt: 173, ror: 12.1 },
        { min: 7.5, bt: 191, ror: 9.4 },
        { min: 8.8, bt: 199.5, ror: 7.2, event: 'FC' },
        { min: 10, bt: 207.2, ror: 5.2 },
        { min: 10.9, bt: 211.4, ror: 3.9, event: 'DROP' },
      ]),
      'Socola đen 75%, hạt phỉ rang, mật mía nâu, crema dày mịn cực hợp Cà Phê Sữa Đá & Espresso đậm.'
    );
  }

  const fefoCount = (db.prepare('SELECT COUNT(*) as c FROM fefo_warehouse_lots').get() as any)?.c || 0;
  if (fefoCount === 0) {
    const today = new Date();
    const daysAgoIso = (d: number) => new Date(today.getTime() - d * 86400000).toISOString().slice(0, 10);
    const insertLot = db.prepare(`
      INSERT INTO fefo_warehouse_lots (lot_code, sku, product_name, roast_date, initial_kg, remaining_kg, warehouse_zone, promo_pushed, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertLot.run('LOT-2603-01', 'ROAR-ESP-1K', 'ROAR Signature Espresso Blend (1kg)', daysAgoIso(2), 120, 118, 'Kho Rang Chính · Kệ A1', 0, 'Mẻ mới rang, đang degas van 1 chiều');
    insertLot.run('LOT-2603-02', 'ROAR-CD-500', 'Cầu Đất Arabica Washed Specialty (500g)', daysAgoIso(11), 80, 46, 'Kho Rang Chính · Kệ A2', 0, 'Đỉnh hương lý tưởng — ưu tiên xuất đơn B2B & lẻ');
    insertLot.run('LOT-2603-03', 'ROAR-RBH-1K', 'Fine Robusta Honey Đắk Lắk (1kg)', daysAgoIso(19), 150, 62, 'Kho TP.HCM · Kệ B1', 0, 'Sẵn sàng giao nhanh nội thành');
    insertLot.run('LOT-2602-09', 'ROAR-PHIN-500', 'ROAR Phin Truyền Thống Đậm Đà (500g)', daysAgoIso(36), 90, 24, 'Kho TP.HCM · Kệ C3', 0, 'Cận mốc 40 ngày — đề xuất đẩy Flash Combo');
  }

  const sampleCount = (db.prepare('SELECT COUNT(*) as c FROM b2b_sample_requests').get() as any)?.c || 0;
  if (sampleCount === 0) {
    const insertSample = db.prepare(`
      INSERT INTO b2b_sample_requests (
        sample_code, cafe_name, contact_name, phone, email, city, daily_cups, machine_type,
        selected_samples_json, stage, tracking_code, tasting_feedback, converted_proposal_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertSample.run(
      'ROAR-SMP-2601',
      'LUMEN Specialty Coffee & Bakery',
      'Trần Quốc Bảo',
      '0908 412 889',
      'bao@lumencoffee.vn',
      'TP. Hồ Chí Minh',
      240,
      'La Marzocco Linea PB 2G',
      JSON.stringify(['Cầu Đất Arabica Washed (100g)', 'Espresso House 70/30 (100g)', 'Cold Brew Citrus Blend (100g)']),
      'cupped_feedback',
      'GHN-88419204',
      'Khách đánh giá cao độ ngọt hậu của Cầu Đất, đề xuất chỉnh blend 60/40 để pha sữa đậm hơn.',
      ''
    );
    insertSample.run(
      'ROAR-SMP-2602',
      'K Coffee Roastery Hub',
      'Nguyễn Thảo Vy',
      '0932 551 702',
      'vy.nguyen@kcoffeehub.vn',
      'Đà Nẵng',
      180,
      'Nuova Simonelli Appia Life 2G',
      JSON.stringify(['Fine Robusta Honey (100g)', 'Phin Signature Đậm Đà (100g)', 'Espresso House 70/30 (100g)']),
      'converted_deal',
      'GHTK-55190821',
      'Chốt gu Fine Robusta Honey cho dòng Cà Phê Sữa Đá signature.',
      'ROAR-QT-26031'
    );
  }

  const contractCount = (db.prepare('SELECT COUNT(*) as c FROM b2b_supply_contracts').get() as any)?.c || 0;
  if (contractCount === 0) {
    const insertContract = db.prepare(`
      INSERT INTO b2b_supply_contracts (
        contract_code, partner_name, tax_id, contact_name, contact_phone, product_line,
        duration_months, start_date, end_date, locked_price_vnd, market_ref_price_vnd, committed_kg, drawn_kg, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertContract.run(
      'ROAR-HD-2026-01',
      'Chuỗi Cà Phê Sài Gòn Heritage (6 chi nhánh)',
      '0316548921',
      'Phạm Đức Anh',
      '0909 882 341',
      'House Espresso Blend 70A/30R (Rang Medium-Dark)',
      12,
      '2026-01-01',
      '2026-12-31',
      248000,
      275000,
      1800,
      620,
      'active',
      'Khóa giá trần 12 tháng, giao định kỳ thứ 2 hàng tuần 35kg, xuất VAT cuối tháng.'
    );
    insertContract.run(
      'ROAR-HD-2026-02',
      'Tập Đoàn TechNova Workspace',
      '0109283746',
      'Lê Minh Châu',
      '0914 203 918',
      'Cầu Đất Arabica Office Bean (Rang Medium)',
      6,
      '2025-10-15',
      '2026-04-15',
      315000,
      342000,
      360,
      310,
      'expiring',
      'Sắp hết hạn trong 30 ngày — đề xuất gia hạn kèm ưu đãi bảo trì máy pha văn phòng.'
    );
  }

  const podCount = (db.prepare('SELECT COUNT(*) as c FROM delivery_pods').get() as any)?.c || 0;
  if (podCount === 0) {
    const insertPod = db.prepare(`
      INSERT INTO delivery_pods (
        delivery_code, order_number, recipient_company, recipient_address, recipient_phone,
        route_zone, driver_name, scheduled_date, items_json, total_cartons, status,
        signer_name, received_cartons, pod_notes, signed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertPod.run(
      'ROAR-DN-26031',
      'ROAR-260309-881',
      'Chuỗi Cà Phê Sài Gòn Heritage — Kho Q.1',
      '88 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM',
      '0909 882 341',
      'Tuyến Trung tâm Q.1 – Q.3',
      'Nguyễn Văn Hùng',
      '2026-03-10',
      JSON.stringify([
        { sku: 'ROAR-ESP-1K', name: 'House Espresso Blend 70/30 (1kg)', qty: 30 },
        { sku: 'ROAR-RBH-1K', name: 'Fine Robusta Honey (1kg)', qty: 10 },
      ]),
      4,
      'in_transit',
      '',
      0,
      '',
      ''
    );
    insertPod.run(
      'ROAR-DN-26029',
      'ROAR-260306-740',
      'TechNova Workspace — Tầng 12',
      '120 Hai Bà Trưng, Quận 1, TP.HCM',
      '0914 203 918',
      'Tuyến Trung tâm Q.1 – Q.3',
      'Trần Thanh Phong',
      '2026-03-08',
      JSON.stringify([{ sku: 'ROAR-CD-500', name: 'Cầu Đất Arabica Washed (500g)', qty: 24 }]),
      2,
      'delivered',
      'Lê Minh Châu',
      2,
      'Đã kiểm đủ 2 thùng nguyên seal van 1 chiều, hạt thơm mới rang.',
      '2026-03-08 10:24'
    );
  }

  const kitCount = (db.prepare('SELECT COUNT(*) as c FROM partner_media_kit').get() as any)?.c || 0;
  if (kitCount === 0) {
    const insertKit = db.prepare(`
      INSERT INTO partner_media_kit (asset_code, title, category, format_label, summary, file_url, script_body, updated_label, downloads)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertKit.run(
      'KIT-SPEC-01',
      'Bảng Thông Số Kỹ Thuật 8 Dòng Hạt Sỉ ROAR 2026',
      'spec_sheet',
      'PDF · Spec Sheet',
      'Chi tiết độ ẩm, sàng S18, tỷ lệ phối trộn, công thức Espresso chuẩn 18g in / 36g out và hạn bảo quản.',
      '/chung-thu-coa',
      'Dòng hạt ROAR đạt chuẩn sàng 18 đồng đều, rang bằng máy trống gang kiểm soát RoR giúp chiết xuất ổn định suốt 12 giờ bán hàng.',
      'T3/2026',
      148
    );
    insertKit.run(
      'KIT-POSM-02',
      'Bộ Standee & Tent-Card "Proudly Serving ROAR Coffee"',
      'posm',
      'Print · A5 / A4',
      'Thiết kế đặt tại quầy bar giúp tăng độ tin cậy thương hiệu cà phê nguyên chất và kể câu chuyện nông trại Đà Lạt.',
      '/tao-menu-quan',
      'Đặt Tent-Card ngay cạnh máy pha để khách nhận diện nguồn gốc hạt rang mộc Cầu Đất & Đắk Lắk 100%.',
      'T3/2026',
      94
    );
    insertKit.run(
      'KIT-SCR-03',
      'Kịch Bản Tư Vấn Mở Quán & Chốt Mẫu Thử 5 Phút',
      'sales_script',
      'Playbook · B2B',
      'Bộ câu hỏi chuẩn đoán gu khách khu vực, tính nhanh biên lợi nhuận 1 ly cà phê và xử lý từ chối giá.',
      '/du-toan-quan-cafe',
      'Bước 1: Hỏi sản lượng ly/ngày & gu khách (đậm truyền thống hay thơm cân bằng). Bước 2: Quy đổi giá vốn thực tế chỉ từ 4.200đ/ly. Bước 3: Tặng Sample Kit 3 dòng 100g thử trực tiếp trên máy của quán.',
      'T3/2026',
      215
    );
    insertKit.run(
      'KIT-BREW-04',
      'Sổ Tay Chuẩn Hóa Chiết Xuất Barista & Vệ Sinh Ca',
      'brew_guide',
      'SOP · Printable',
      'Checklist mở ca, dial-in buổi sáng, tiêu chuẩn nước SCA và bảo trì định kỳ máy pha.',
      '/sop-barista',
      'Luôn xả nước 2 giây trước khi lắp tay pha, kiểm tra nhiệt độ nồi hơi 92–93°C và vệ sinh lưới chia nước cuối ca.',
      'T3/2026',
      176
    );
  }
  db.prepare(`UPDATE partner_media_kit SET file_url = '/du-toan-quan-cafe' WHERE file_url = '/tinh-loi-nhuan-quan'`).run();

  const esgCount = (db.prepare('SELECT COUNT(*) as c FROM esg_impact_certificates').get() as any)?.c || 0;
  if (esgCount === 0) {
    const insertEsg = db.prepare(`
      INSERT INTO esg_impact_certificates (
        cert_code, company_name, period_label, coffee_kg, direct_trade_pct,
        farmer_premium_vnd, co2_saved_kg, trees_supported, origin_mix
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertEsg.run(
      'ROAR-ESG-2026-01',
      'Tập Đoàn TechNova Việt Nam',
      'Quý 1 / 2026',
      420,
      91,
      26880000,
      672,
      84,
      'Cầu Đất Arabica Washed (70%) · Fine Robusta Honey (30%)'
    );
    insertEsg.run(
      'ROAR-ESG-2026-02',
      'Chuỗi Khách Sạn Aurelia Hospitality',
      'Năm 2025–2026',
      1250,
      89,
      81250000,
      2000,
      250,
      'Cầu Đất Specialty & Đắk Lắk Direct Trade'
    );
  }

  app.get('/api/specialty/roast-qc', (_req: Request, res: Response) => {
    res.json({ sheets: db.prepare('SELECT * FROM roast_qc_sheets ORDER BY id DESC').all() });
  });

  app.post('/api/specialty/roast-qc', deps.requireAuth, deps.requirePermission('products'), (req: Request, res: Response) => {
    const b = req.body || {};
    const batchCode = String(b.batch_code || '').trim();
    const productName = String(b.product_name || '').trim();
    if (!batchCode || !productName) return res.status(400).json({ error: 'Vui lòng nhập mã mẻ rang và tên sản phẩm.' });
    const qcCode = `QC-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`;
    const firstCrack = Math.max(60, Number(b.first_crack_sec) || 510);
    const dropTime = Math.max(firstCrack + 10, Number(b.drop_time_sec) || 630);
    const dtrPct = Number((((dropTime - firstCrack) / dropTime) * 100).toFixed(1));
    const info = db
      .prepare(
        `INSERT INTO roast_qc_sheets (
          qc_code, batch_code, product_name, origin_region, roaster_name, roast_date,
          charge_temp_c, turning_point_c, first_crack_sec, drop_time_sec, drop_temp_c, dtr_pct,
          sca_total, scores_json, curve_json, tasting_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        qcCode,
        batchCode,
        productName,
        String(b.origin_region || 'Cầu Đất, Đà Lạt').trim(),
        String(b.roaster_name || 'ROAR Q-Grader Team').trim(),
        String(b.roast_date || new Date().toISOString().slice(0, 10)).trim(),
        Number(b.charge_temp_c) || 195,
        Number(b.turning_point_c) || 84,
        firstCrack,
        dropTime,
        Number(b.drop_temp_c) || 206,
        dtrPct,
        Number(b.sca_total) || 85,
        JSON.stringify(b.scores || {}),
        JSON.stringify(Array.isArray(b.curve) ? b.curve : []),
        String(b.tasting_notes || '').trim()
      );
    writeAudit((req as any).user?.email, 'roast_qc', 'create_qc_sheet', qcCode, `${batchCode} · SCA ${b.sca_total || 85}`);
    res.status(201).json({ sheet: db.prepare('SELECT * FROM roast_qc_sheets WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.get('/api/specialty/fefo-lots', (_req: Request, res: Response) => {
    res.json({ lots: db.prepare('SELECT * FROM fefo_warehouse_lots ORDER BY roast_date ASC, id ASC').all() });
  });

  app.post('/api/specialty/fefo-lots', deps.requireAuth, deps.requirePermission('products'), (req: Request, res: Response) => {
    const b = req.body || {};
    const sku = String(b.sku || '').trim();
    const productName = String(b.product_name || '').trim();
    if (!sku || !productName) return res.status(400).json({ error: 'Vui lòng nhập SKU và tên sản phẩm.' });
    const lotCode = String(b.lot_code || '').trim() || `LOT-${Date.now().toString().slice(-6)}`;
    const initialKg = Math.max(1, Number(b.initial_kg) || 50);
    const info = db
      .prepare(
        `INSERT INTO fefo_warehouse_lots (lot_code, sku, product_name, roast_date, initial_kg, remaining_kg, warehouse_zone, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        lotCode,
        sku,
        productName,
        String(b.roast_date || new Date().toISOString().slice(0, 10)).trim(),
        initialKg,
        initialKg,
        String(b.warehouse_zone || 'Kho Rang Chính · Đà Lạt').trim(),
        String(b.notes || '').trim()
      );
    writeAudit((req as any).user?.email, 'fefo_warehouse', 'add_roast_lot', lotCode, `${productName} (${initialKg}kg)`);
    res.status(201).json({ lot: db.prepare('SELECT * FROM fefo_warehouse_lots WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.patch('/api/specialty/fefo-lots/:id', deps.requireAuth, deps.requirePermission('products'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM fefo_warehouse_lots WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy lô hàng.' });
    const b = req.body || {};
    const remainingKg =
      typeof b.dispatch_kg === 'number'
        ? Math.max(0, Number((existing.remaining_kg - b.dispatch_kg).toFixed(1)))
        : typeof b.remaining_kg === 'number'
          ? Math.max(0, Number(b.remaining_kg))
          : existing.remaining_kg;
    const promoPushed = typeof b.promo_pushed === 'boolean' ? (b.promo_pushed ? 1 : 0) : existing.promo_pushed;
    const notes = typeof b.notes === 'string' ? b.notes.trim() : existing.notes;
    db.prepare('UPDATE fefo_warehouse_lots SET remaining_kg = ?, promo_pushed = ?, notes = ? WHERE id = ?').run(
      remainingKg,
      promoPushed,
      notes,
      id
    );
    writeAudit((req as any).user?.email, 'fefo_warehouse', promoPushed && !existing.promo_pushed ? 'push_flash_sale' : 'dispatch_fefo_lot', existing.lot_code, `Còn lại ${remainingKg}kg`);
    res.json({ lot: db.prepare('SELECT * FROM fefo_warehouse_lots WHERE id = ?').get(id) });
  });

  app.get('/api/specialty/samples', (_req: Request, res: Response) => {
    res.json({ samples: db.prepare('SELECT * FROM b2b_sample_requests ORDER BY id DESC').all() });
  });

  app.post('/api/specialty/samples', (req: Request, res: Response) => {
    const b = req.body || {};
    const cafeName = String(b.cafe_name || '').trim();
    const contactName = String(b.contact_name || '').trim();
    const phone = String(b.phone || '').trim();
    if (!cafeName || !contactName || !phone) {
      return res.status(400).json({ error: 'Vui lòng điền tên quán, người liên hệ và số điện thoại.' });
    }
    const selectedSamples = Array.isArray(b.selected_samples) ? b.selected_samples.slice(0, 6).map(String) : [];
    const sampleCode = `ROAR-SMP-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const info = db
      .prepare(
        `INSERT INTO b2b_sample_requests (
          sample_code, cafe_name, contact_name, phone, email, city, daily_cups, machine_type, selected_samples_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        sampleCode,
        cafeName,
        contactName,
        phone,
        String(b.email || '').trim(),
        String(b.city || 'TP. Hồ Chí Minh').trim(),
        Math.max(10, Number(b.daily_cups) || 100),
        String(b.machine_type || 'Espresso 2 Group').trim(),
        JSON.stringify(selectedSamples)
      );
    res.status(201).json({ sample: db.prepare('SELECT * FROM b2b_sample_requests WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.patch('/api/specialty/samples/:id', deps.requireAuth, deps.requirePermission('b2b'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM b2b_sample_requests WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy yêu cầu mẫu thử.' });
    const b = req.body || {};
    const stage = b.stage && VALID_SAMPLE_STAGES.has(String(b.stage)) ? String(b.stage) : existing.stage;
    db.prepare(
      `UPDATE b2b_sample_requests
       SET stage = ?, tracking_code = ?, tasting_feedback = ?, converted_proposal_code = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      stage,
      typeof b.tracking_code === 'string' ? b.tracking_code.trim() : existing.tracking_code,
      typeof b.tasting_feedback === 'string' ? b.tasting_feedback.trim() : existing.tasting_feedback,
      typeof b.converted_proposal_code === 'string' ? b.converted_proposal_code.trim() : existing.converted_proposal_code,
      id
    );
    writeAudit((req as any).user?.email, 'b2b_samples', 'update_sample_stage', existing.sample_code, `Stage: ${stage}`);
    res.json({ sample: db.prepare('SELECT * FROM b2b_sample_requests WHERE id = ?').get(id) });
  });

  app.get('/api/specialty/contracts', (_req: Request, res: Response) => {
    res.json({ contracts: db.prepare('SELECT * FROM b2b_supply_contracts ORDER BY id DESC').all() });
  });

  app.post('/api/specialty/contracts', deps.requireAuth, deps.requirePermission('b2b'), (req: Request, res: Response) => {
    const b = req.body || {};
    const partnerName = String(b.partner_name || '').trim();
    const productLine = String(b.product_line || '').trim();
    if (!partnerName || !productLine) return res.status(400).json({ error: 'Vui lòng nhập tên đối tác và dòng hạt cam kết.' });
    const contractCode = `ROAR-HD-${new Date().getFullYear()}-${String(Math.floor(10 + Math.random() * 89))}`;
    const duration = Math.max(3, Math.min(24, Number(b.duration_months) || 6));
    const startDate = String(b.start_date || new Date().toISOString().slice(0, 10)).trim();
    const endDt = new Date(startDate);
    endDt.setMonth(endDt.getMonth() + duration);
    const endDate = String(b.end_date || endDt.toISOString().slice(0, 10)).trim();
    const lockedPrice = Math.max(100000, Number(b.locked_price_vnd) || 255000);
    const marketRef = Math.max(lockedPrice, Number(b.market_ref_price_vnd) || lockedPrice + 25000);
    const committedKg = Math.max(30, Number(b.committed_kg) || 300);
    const info = db
      .prepare(
        `INSERT INTO b2b_supply_contracts (
          contract_code, partner_name, tax_id, contact_name, contact_phone, product_line,
          duration_months, start_date, end_date, locked_price_vnd, market_ref_price_vnd, committed_kg, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        contractCode,
        partnerName,
        String(b.tax_id || '').trim(),
        String(b.contact_name || '').trim(),
        String(b.contact_phone || '').trim(),
        productLine,
        duration,
        startDate,
        endDate,
        lockedPrice,
        marketRef,
        committedKg,
        String(b.notes || '').trim()
      );
    writeAudit((req as any).user?.email, 'supply_contracts', 'create_contract', contractCode, `${partnerName} · ${committedKg}kg`);
    res.status(201).json({ contract: db.prepare('SELECT * FROM b2b_supply_contracts WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.patch('/api/specialty/contracts/:id', deps.requireAuth, deps.requirePermission('b2b'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM b2b_supply_contracts WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy hợp đồng.' });
    const b = req.body || {};
    const addDrawKg = Number(b.add_drawn_kg) || 0;
    const drawnKg = Math.min(existing.committed_kg * 1.5, Math.max(0, Number((existing.drawn_kg + addDrawKg).toFixed(1))));
    const nextStatus =
      b.status && VALID_CONTRACT_STATUSES.has(String(b.status))
        ? String(b.status)
        : drawnKg >= existing.committed_kg
          ? 'completed'
          : existing.status;
    db.prepare('UPDATE b2b_supply_contracts SET drawn_kg = ?, status = ? WHERE id = ?').run(drawnKg, nextStatus, id);
    writeAudit((req as any).user?.email, 'supply_contracts', 'log_drawdown', existing.contract_code, `+${addDrawKg}kg`);
    res.json({ contract: db.prepare('SELECT * FROM b2b_supply_contracts WHERE id = ?').get(id) });
  });

  app.get('/api/specialty/deliveries', (_req: Request, res: Response) => {
    res.json({ deliveries: db.prepare('SELECT * FROM delivery_pods ORDER BY id DESC').all() });
  });

  app.post('/api/specialty/deliveries', deps.requireAuth, deps.requirePermission('orders'), (req: Request, res: Response) => {
    const b = req.body || {};
    const recipientCompany = String(b.recipient_company || '').trim();
    const recipientAddress = String(b.recipient_address || '').trim();
    if (!recipientCompany || !recipientAddress) return res.status(400).json({ error: 'Vui lòng nhập đơn vị nhận và địa chỉ giao.' });
    const deliveryCode = `ROAR-DN-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const info = db
      .prepare(
        `INSERT INTO delivery_pods (
          delivery_code, order_number, recipient_company, recipient_address, recipient_phone,
          route_zone, driver_name, scheduled_date, items_json, total_cartons, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        deliveryCode,
        String(b.order_number || '').trim(),
        recipientCompany,
        recipientAddress,
        String(b.recipient_phone || '').trim(),
        String(b.route_zone || 'Nội thành TP.HCM').trim(),
        String(b.driver_name || 'Nguyễn Văn Hùng').trim(),
        String(b.scheduled_date || new Date().toISOString().slice(0, 10)).trim(),
        JSON.stringify(Array.isArray(b.items) ? b.items : []),
        Math.max(1, Number(b.total_cartons) || 1),
        VALID_DELIVERY_STATUSES.has(String(b.status)) ? String(b.status) : 'in_transit'
      );
    writeAudit((req as any).user?.email, 'delivery_pod', 'create_dispatch', deliveryCode, recipientCompany);
    res.status(201).json({ delivery: db.prepare('SELECT * FROM delivery_pods WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.post('/api/specialty/deliveries/:code/pod', (req: Request, res: Response) => {
    const code = String(req.params.code || '').trim();
    const existing = db.prepare('SELECT * FROM delivery_pods WHERE delivery_code = ?').get(code) as any;
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy phiếu giao hàng.' });
    const b = req.body || {};
    const signerName = String(b.signer_name || '').trim();
    const signatureDataUrl = String(b.signature_data_url || '').trim();
    if (!signerName || !isSafePngSignatureDataUrl(signatureDataUrl)) {
      return res.status(400).json({ error: 'Vui lòng nhập họ tên người nhận và ký xác nhận hợp lệ.' });
    }
    const receivedCartons = Math.max(0, Number(b.received_cartons) || existing.total_cartons);
    const signedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
    db.prepare(
      `UPDATE delivery_pods
       SET status = 'delivered', signer_name = ?, received_cartons = ?, pod_notes = ?, signature_data_url = ?, signed_at = ?
       WHERE id = ?`
    ).run(signerName, receivedCartons, String(b.pod_notes || '').trim(), signatureDataUrl, signedAt, existing.id);
    res.json({ delivery: db.prepare('SELECT * FROM delivery_pods WHERE id = ?').get(existing.id) });
  });

  app.get('/api/specialty/media-kit', (_req: Request, res: Response) => {
    res.json({ assets: db.prepare('SELECT * FROM partner_media_kit ORDER BY id DESC').all() });
  });

  app.post('/api/specialty/media-kit', deps.requireAuth, deps.requirePermission('b2b'), (req: Request, res: Response) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const category = String(b.category || 'spec_sheet').trim();
    const fileUrl = String(b.file_url || '').trim();
    if (!title || !VALID_KIT_CATEGORIES.has(category) || !isSafeHttpOrRelativeUrl(fileUrl)) {
      return res.status(400).json({ error: 'Thông tin tài liệu hoặc đường dẫn không hợp lệ.' });
    }
    const assetCode = `KIT-${String(Math.floor(100 + Math.random() * 899))}`;
    const info = db
      .prepare(
        `INSERT INTO partner_media_kit (asset_code, title, category, format_label, summary, file_url, script_body, updated_label)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        assetCode,
        title,
        category,
        String(b.format_label || 'PDF · Standard').trim(),
        String(b.summary || '').trim(),
        fileUrl,
        String(b.script_body || '').trim(),
        `T${new Date().getMonth() + 1}/${new Date().getFullYear()}`
      );
    writeAudit((req as any).user?.email, 'partner_kit', 'create_asset', assetCode, title);
    res.status(201).json({ asset: db.prepare('SELECT * FROM partner_media_kit WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.post('/api/specialty/media-kit/:id/download', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    db.prepare('UPDATE partner_media_kit SET downloads = downloads + 1 WHERE id = ?').run(id);
    res.json({ asset: db.prepare('SELECT * FROM partner_media_kit WHERE id = ?').get(id) });
  });

  app.delete('/api/specialty/media-kit/:id', deps.requireAuth, deps.requirePermission('b2b'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM partner_media_kit WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy tài liệu.' });
    db.prepare('DELETE FROM partner_media_kit WHERE id = ?').run(id);
    writeAudit((req as any).user?.email, 'partner_kit', 'delete_asset', existing.asset_code, existing.title);
    res.json({ ok: true });
  });

  app.get('/api/specialty/esg-reports', (_req: Request, res: Response) => {
    res.json({ reports: db.prepare('SELECT * FROM esg_impact_certificates ORDER BY id DESC').all() });
  });

  app.post('/api/specialty/esg-reports', (req: Request, res: Response) => {
    const b = req.body || {};
    const companyName = String(b.company_name || '').trim();
    const coffeeKg = Math.max(5, Number(b.coffee_kg) || 100);
    if (!companyName) return res.status(400).json({ error: 'Vui lòng nhập tên doanh nghiệp / tổ chức.' });
    const certCode = `ROAR-ESG-${new Date().getFullYear()}-${String(Math.floor(10 + Math.random() * 89))}`;
    const directTradePct = Math.min(100, Math.max(60, Number(b.direct_trade_pct) || 90));
    const info = db
      .prepare(
        `INSERT INTO esg_impact_certificates (
          cert_code, company_name, period_label, coffee_kg, direct_trade_pct,
          farmer_premium_vnd, co2_saved_kg, trees_supported, origin_mix
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        certCode,
        companyName,
        String(b.period_label || `Năm ${new Date().getFullYear()}`).trim(),
        coffeeKg,
        directTradePct,
        Math.round(coffeeKg * 64000),
        Number((coffeeKg * 1.6).toFixed(1)),
        Math.max(1, Math.round(coffeeKg / 5)),
        String(b.origin_mix || 'Cầu Đất Arabica Washed & Đắk Lắk Fine Robusta').trim()
      );
    res.status(201).json({ report: db.prepare('SELECT * FROM esg_impact_certificates WHERE id = ?').get(info.lastInsertRowid) });
  });
}
