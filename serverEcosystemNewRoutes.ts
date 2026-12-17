import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import type Database from 'better-sqlite3';

interface AuthedReq extends Request {
  authUser?: {
    userId: number;
    email: string;
    role: string;
  };
}

interface RegisterEcosystemNewDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requireAuth: (req: any, res: Response, next: NextFunction) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requirePermission: (...perms: string[]) => (req: any, res: Response, next: NextFunction) => void;
  createUserNotification: (
    userId: number | null | undefined,
    opts: {
      titleVi: string;
      titleEn: string;
      messageVi: string;
      messageEn: string;
      category: 'event' | 'loyalty' | 'order' | 'promo' | 'system';
      linkUrl?: string;
    }
  ) => void;
}

const DEFAULT_EQUIPMENT_SEED = [
  {
    listing_code: 'EQ-LM-2024-01',
    title: 'La Marzocco Linea Classic S 2 Group AV (2024)',
    category: 'espresso_machine',
    brand: 'La Marzocco',
    model_year: 2024,
    city: 'TP. Hồ Chí Minh',
    condition_grade: 'A+',
    shots_count: 18500,
    original_price_vnd: 345000000,
    asking_price_vnd: 238000000,
    roar_inspected: 1,
    inspection_notes: 'Đã kiểm tra áp suất 9 bar ổn định, boiler sạch cặn, thay gioăng grouphead mới 100%, bảo hành kỹ thuật ROAR 6 tháng.',
    seller_name: 'Ký Gửi Xác Thực — Quận 1',
    seller_contact: '0901 888 268',
    recommended_bean_slug: 'espresso-house-blend',
    status: 'available',
  },
  {
    listing_code: 'EQ-MK-2023-02',
    title: 'Mahlkönig E65S GbW Grinder (Cân Định Lượng Tự Động)',
    category: 'grinder',
    brand: 'Mahlkönig',
    model_year: 2023,
    city: 'Hà Nội',
    condition_grade: 'A',
    shots_count: 24200,
    original_price_vnd: 72000000,
    asking_price_vnd: 49500000,
    roar_inspected: 1,
    inspection_notes: 'Lưỡi dao 65mm còn 85% tuổi thọ, loadcell cân chính xác ±0.1g, đã cân chỉnh đồng tâm tại xưởng kỹ thuật ROAR.',
    seller_name: 'Ký Gửi Xác Thực — Cầu Giấy',
    seller_contact: '0908 666 512',
    recommended_bean_slug: 'arabica-cau-dat-washed',
    status: 'available',
  },
  {
    listing_code: 'EQ-NS-2023-03',
    title: 'Nuova Simonelli Appia Life 2 Group Volumetric',
    category: 'espresso_machine',
    brand: 'Nuova Simonelli',
    model_year: 2023,
    city: 'Đà Nẵng',
    condition_grade: 'A',
    shots_count: 31000,
    original_price_vnd: 128000000,
    asking_price_vnd: 79000000,
    roar_inspected: 1,
    inspection_notes: 'Máy quán sang nhượng mặt bằng, chạy lọc nước BWT chuẩn, vòi đánh sữa mạnh khô, tặng kèm bộ tamper + lọc đáy.',
    seller_name: 'Ký Gửi Xác Thực — Hải Châu',
    seller_contact: '0912 340 779',
    recommended_bean_slug: 'robusta-honey-dak-lak',
    status: 'available',
  },
  {
    listing_code: 'EQ-RST-2024-04',
    title: 'Máy Rang Cà Phê Sample 1kg Hot-Air + Cổng USB Artisan',
    category: 'roaster',
    brand: 'Kaleido / Artisan Pro',
    model_year: 2024,
    city: 'TP. Hồ Chí Minh',
    condition_grade: 'A+',
    shots_count: 420,
    original_price_vnd: 64000000,
    asking_price_vnd: 46500000,
    roar_inspected: 1,
    inspection_notes: 'Mới chạy 420 mẻ test R&D, kết nối trực tiếp Artisan CSV & RoR Analyzer trên ROAR Coffee Lab, tặng kèm 5kg nhân xanh Cầu Đất.',
    seller_name: 'Xưởng R&D Đối Tác ROAR',
    seller_contact: '0938 220 919',
    recommended_bean_slug: 'green-arabica-cau-dat',
    status: 'available',
  },
  {
    listing_code: 'EQ-HB-2024-05',
    title: 'Combo Home Brewer: Breville 870XL + Cân Timemore Black Mirror',
    category: 'home_combo',
    brand: 'Breville',
    model_year: 2024,
    city: 'TP. Hồ Chí Minh',
    condition_grade: 'A+',
    shots_count: 950,
    original_price_vnd: 19800000,
    asking_price_vnd: 12900000,
    roar_inspected: 1,
    inspection_notes: 'Khách nâng cấp lên máy Dual Boiler nên ký gửi lại, đầy đủ phụ kiện zin, áp suất ổn định, phù hợp gia đình/văn phòng nhỏ.',
    seller_name: 'Thành viên ROAR Club — Thủ Đức',
    seller_contact: '0977 512 440',
    recommended_bean_slug: 'phin-espresso-blend',
    status: 'available',
  },
];

export function registerEcosystemNewRoutes(
  app: Express,
  db: Database.Database,
  deps: RegisterEcosystemNewDeps
) {
  const { requireAuth, requirePermission, createUserNotification } = deps;

  db.exec(`
    CREATE TABLE IF NOT EXISTS academy_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      track_id TEXT NOT NULL,
      lesson_id TEXT NOT NULL,
      quiz_score INTEGER NOT NULL DEFAULT 100,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, track_id, lesson_id)
    );
    CREATE INDEX IF NOT EXISTS idx_academy_progress_user ON academy_progress(user_id, track_id);

    CREATE TABLE IF NOT EXISTS academy_certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cert_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      recipient_name TEXT NOT NULL,
      track_id TEXT NOT NULL,
      track_title_vi TEXT NOT NULL,
      track_title_en TEXT NOT NULL,
      score_pct INTEGER NOT NULL DEFAULT 100,
      status TEXT NOT NULL DEFAULT 'valid' CHECK(status IN ('valid', 'revoked')),
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, track_id)
    );
    CREATE INDEX IF NOT EXISTS idx_academy_cert_code ON academy_certificates(cert_code);

    CREATE TABLE IF NOT EXISTS equipment_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'espresso_machine',
      brand TEXT NOT NULL DEFAULT '',
      model_year INTEGER NOT NULL DEFAULT 2023,
      city TEXT NOT NULL DEFAULT 'TP. Hồ Chí Minh',
      condition_grade TEXT NOT NULL DEFAULT 'A',
      shots_count INTEGER NOT NULL DEFAULT 0,
      original_price_vnd INTEGER NOT NULL DEFAULT 0,
      asking_price_vnd INTEGER NOT NULL DEFAULT 0,
      roar_inspected INTEGER NOT NULL DEFAULT 0,
      inspection_notes TEXT NOT NULL DEFAULT '',
      seller_name TEXT NOT NULL DEFAULT '',
      seller_contact TEXT NOT NULL DEFAULT '',
      recommended_bean_slug TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'reserved', 'sold')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS equipment_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL,
      listing_code TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_phone TEXT NOT NULL,
      buyer_email TEXT NOT NULL DEFAULT '',
      request_type TEXT NOT NULL DEFAULT 'hold_deposit',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pvp_match_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL,
      user_id INTEGER,
      game_type TEXT NOT NULL,
      opponent_name TEXT NOT NULL DEFAULT '',
      result TEXT NOT NULL CHECK(result IN ('win', 'loss', 'draw')),
      wager_points INTEGER NOT NULL DEFAULT 0,
      my_score INTEGER NOT NULL DEFAULT 0,
      opponent_score INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_pvp_history_user ON pvp_match_history(user_id, created_at DESC);
  `);

  // Seed verified consignment equipment listings once if table is empty
  const eqCount = (db.prepare('SELECT COUNT(*) AS c FROM equipment_listings').get() as { c: number }).c;
  if (eqCount === 0) {
    const insertEq = db.prepare(`
      INSERT OR IGNORE INTO equipment_listings (
        listing_code, title, category, brand, model_year, city, condition_grade,
        shots_count, original_price_vnd, asking_price_vnd, roar_inspected,
        inspection_notes, seller_name, seller_contact, recommended_bean_slug, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of DEFAULT_EQUIPMENT_SEED) {
      insertEq.run(
        item.listing_code,
        item.title,
        item.category,
        item.brand,
        item.model_year,
        item.city,
        item.condition_grade,
        item.shots_count,
        item.original_price_vnd,
        item.asking_price_vnd,
        item.roar_inspected,
        item.inspection_notes,
        item.seller_name,
        item.seller_contact,
        item.recommended_bean_slug,
        item.status
      );
    }
  }

  /* ==================== 1. ROAR COFFEE ACADEMY & CERTIFICATES ==================== */

  app.get('/api/academy/my-progress', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const uid = req.authUser!.userId;
      const lessons = db
        .prepare('SELECT track_id, lesson_id, quiz_score, completed_at FROM academy_progress WHERE user_id = ?')
        .all(uid);
      const certificates = db
        .prepare('SELECT * FROM academy_certificates WHERE user_id = ? ORDER BY issued_at DESC')
        .all(uid);
      res.json({ ok: true, lessons, certificates });
    } catch (err) {
      console.error('Academy progress fetch error:', err);
      res.status(500).json({ error: 'Không thể tải tiến độ Học Viện.' });
    }
  });

  app.post('/api/academy/complete-lesson', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const uid = req.authUser!.userId;
      const trackId = String(req.body?.trackId || '').trim().slice(0, 48);
      const lessonId = String(req.body?.lessonId || '').trim().slice(0, 64);
      const quizScore = Math.max(0, Math.min(100, Math.round(Number(req.body?.quizScore ?? 100))));
      if (!trackId || !lessonId) {
        res.status(400).json({ error: 'Thiếu mã khóa học hoặc bài học.' });
        return;
      }
      db.prepare(`
        INSERT INTO academy_progress (user_id, track_id, lesson_id, quiz_score, completed_at)
        VALUES (?, ?, ?, ?, datetime('now'))
        ON CONFLICT(user_id, track_id, lesson_id) DO UPDATE SET
          quiz_score = MAX(academy_progress.quiz_score, excluded.quiz_score),
          completed_at = datetime('now')
      `).run(uid, trackId, lessonId, quizScore);

      res.json({ ok: true, trackId, lessonId, quizScore });
    } catch (err) {
      console.error('Academy complete lesson error:', err);
      res.status(500).json({ error: 'Không thể lưu tiến độ bài học.' });
    }
  });

  app.post('/api/academy/issue-certificate', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const uid = req.authUser!.userId;
      const trackId = String(req.body?.trackId || '').trim().slice(0, 48);
      const trackTitleVi = String(req.body?.trackTitleVi || '').trim().slice(0, 140);
      const trackTitleEn = String(req.body?.trackTitleEn || trackTitleVi).trim().slice(0, 140);
      const requiredLessonCount = Math.max(1, Math.min(20, Math.round(Number(req.body?.requiredLessonCount || 4))));
      if (!trackId || !trackTitleVi) {
        res.status(400).json({ error: 'Thiếu thông tin khóa học để cấp chứng chỉ.' });
        return;
      }

      const completedRows = db
        .prepare('SELECT quiz_score FROM academy_progress WHERE user_id = ? AND track_id = ?')
        .all(uid, trackId) as Array<{ quiz_score: number }>;

      if (completedRows.length < requiredLessonCount) {
        res.status(400).json({
          error: `Cần hoàn thành đủ ${requiredLessonCount} bài học trước khi nhận chứng chỉ (hiện tại: ${completedRows.length}/${requiredLessonCount}).`,
        });
        return;
      }

      const existingCert = db
        .prepare('SELECT * FROM academy_certificates WHERE user_id = ? AND track_id = ?')
        .get(uid, trackId) as Record<string, unknown> | undefined;

      if (existingCert) {
        res.json({ ok: true, alreadyIssued: true, certificate: existingCert, bonusPoints: 0 });
        return;
      }

      const userRow = db
        .prepare('SELECT full_name, email FROM users WHERE id = ?')
        .get(uid) as { full_name?: string; email?: string } | undefined;
      const recipientName = String(
        req.body?.recipientName || userRow?.full_name || userRow?.email?.split('@')[0] || 'ROAR Scholar'
      )
        .trim()
        .slice(0, 100);

      const avgScore = Math.round(
        completedRows.reduce((sum, r) => sum + Number(r.quiz_score || 100), 0) / Math.max(1, completedRows.length)
      );
      const certCode = `ROAR-CERT-${new Date().getFullYear()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}${String(uid).slice(-2)}`;

      db.prepare(`
        INSERT INTO academy_certificates (
          cert_code, user_id, recipient_name, track_id, track_title_vi, track_title_en, score_pct, status, issued_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'valid', datetime('now'))
      `).run(certCode, uid, recipientName, trackId, trackTitleVi, trackTitleEn, avgScore);

      // Award +150 ROAR bonus points into points_ledger
      const bonusPoints = 150;
      try {
        db.prepare(`
          INSERT INTO points_ledger (user_id, points, action_type, description_vi, description_en, created_at)
          VALUES (?, ?, 'bonus', ?, ?, datetime('now'))
        `).run(
          uid,
          bonusPoints,
          `Hoàn thành chứng chỉ Học Viện ROAR: ${trackTitleVi} (${certCode})`,
          `Completed ROAR Academy Certificate: ${trackTitleEn} (${certCode})`
        );
      } catch {
        // points_ledger schema fallback if optional columns differ
      }

      createUserNotification(uid, {
        titleVi: `Chúc mừng nhận Chứng chỉ ${trackTitleVi}`,
        titleEn: `Certificate Earned: ${trackTitleEn}`,
        messageVi: `Mã xác thực công khai: ${certCode} · Cộng thưởng +${bonusPoints} điểm ROAR.`,
        messageEn: `Public verification code: ${certCode} · Awarded +${bonusPoints} ROAR points.`,
        category: 'loyalty',
        linkUrl: `/verify-cert/${certCode}`,
      });

      const cert = db.prepare('SELECT * FROM academy_certificates WHERE cert_code = ?').get(certCode);
      res.json({ ok: true, alreadyIssued: false, certificate: cert, bonusPoints });
    } catch (err) {
      console.error('Issue certificate error:', err);
      res.status(500).json({ error: 'Không thể cấp chứng chỉ lúc này.' });
    }
  });

  // Public Zero-PII verification endpoint
  app.get('/api/academy/verify/:code', (req: Request, res: Response) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase().slice(0, 48);
      if (!code || !/^[A-Z0-9_-]+$/.test(code)) {
        res.status(400).json({ ok: false, error: 'Mã chứng chỉ không hợp lệ.' });
        return;
      }
      const cert = db
        .prepare(
          'SELECT cert_code, recipient_name, track_id, track_title_vi, track_title_en, score_pct, status, issued_at FROM academy_certificates WHERE UPPER(cert_code) = ?'
        )
        .get(code);
      if (!cert) {
        res.status(404).json({ ok: false, error: 'Không tìm thấy mã chứng chỉ này trên hệ thống.' });
        return;
      }
      res.json({ ok: true, certificate: cert });
    } catch (err) {
      console.error('Verify cert error:', err);
      res.status(500).json({ ok: false, error: 'Lỗi tra cứu chứng chỉ.' });
    }
  });

  /* ==================== 2. ROAR EQUIPMENT EXCHANGE (KÝ GỬI & THANH LÝ) ==================== */

  app.get('/api/equipment-exchange/listings', (req: Request, res: Response) => {
    try {
      const category = String(req.query.category || '').trim();
      const city = String(req.query.city || '').trim();
      const inspectedOnly = req.query.inspected === '1';

      const conditions: string[] = [];
      const params: unknown[] = [];
      if (category && category !== 'all') {
        conditions.push('category = ?');
        params.push(category);
      }
      if (city && city !== 'all') {
        conditions.push('city = ?');
        params.push(city);
      }
      if (inspectedOnly) {
        conditions.push('roar_inspected = 1');
      }
      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const listings = db
        .prepare(`SELECT * FROM equipment_listings ${whereClause} ORDER BY roar_inspected DESC, id DESC LIMIT 60`)
        .all(...params);
      res.json({ ok: true, listings });
    } catch (err) {
      console.error('Equipment listings error:', err);
      res.status(500).json({ error: 'Không thể tải danh sách thiết bị ký gửi.' });
    }
  });

  app.post('/api/equipment-exchange/listings', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const uid = req.authUser!.userId;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      const category = ['espresso_machine', 'grinder', 'roaster', 'home_combo', 'bar_equipment'].includes(
        String(req.body?.category)
      )
        ? String(req.body.category)
        : 'espresso_machine';
      const brand = String(req.body?.brand || '').trim().slice(0, 60);
      const modelYear = Math.max(2015, Math.min(2027, Math.round(Number(req.body?.modelYear || 2023))));
      const city = String(req.body?.city || 'TP. Hồ Chí Minh').trim().slice(0, 60);
      const conditionGrade = ['A+', 'A', 'B+', 'B'].includes(String(req.body?.conditionGrade))
        ? String(req.body.conditionGrade)
        : 'A';
      const shotsCount = Math.max(0, Math.min(5000000, Math.round(Number(req.body?.shotsCount || 0))));
      const originalPriceVnd = Math.max(0, Math.min(2000000000, Math.round(Number(req.body?.originalPriceVnd || 0))));
      const askingPriceVnd = Math.max(500000, Math.min(2000000000, Math.round(Number(req.body?.askingPriceVnd || 0))));
      const inspectionNotes = String(req.body?.inspectionNotes || '').trim().slice(0, 600);
      const sellerName = String(req.body?.sellerName || 'Thành viên ROAR').trim().slice(0, 80);
      const sellerContact = String(req.body?.sellerContact || '').trim().slice(0, 40);

      if (!title || title.length < 6 || !sellerContact) {
        res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên thiết bị và số điện thoại liên hệ.' });
        return;
      }

      const listingCode = `EQ-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const isAdmin = req.authUser?.role === 'admin' ? 1 : 0;
      const info = db
        .prepare(`
          INSERT INTO equipment_listings (
            listing_code, user_id, title, category, brand, model_year, city, condition_grade,
            shots_count, original_price_vnd, asking_price_vnd, roar_inspected,
            inspection_notes, seller_name, seller_contact, recommended_bean_slug, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'espresso-house-blend', 'available')
        `)
        .run(
          listingCode,
          uid,
          title,
          category,
          brand,
          modelYear,
          city,
          conditionGrade,
          shotsCount,
          originalPriceVnd,
          askingPriceVnd,
          isAdmin,
          inspectionNotes,
          sellerName,
          sellerContact
        );

      const created = db.prepare('SELECT * FROM equipment_listings WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ ok: true, listing: created });
    } catch (err) {
      console.error('Create equipment listing error:', err);
      res.status(500).json({ error: 'Không thể đăng tin ký gửi thiết bị.' });
    }
  });

  app.post('/api/equipment-exchange/inquiries', (req: Request, res: Response) => {
    try {
      const listingId = Math.round(Number(req.body?.listingId || 0));
      const buyerName = String(req.body?.buyerName || '').trim().slice(0, 100);
      const buyerPhone = String(req.body?.buyerPhone || '').trim().slice(0, 32);
      const buyerEmail = String(req.body?.buyerEmail || '').trim().slice(0, 120);
      const requestType = ['hold_deposit', 'roar_inspection', 'test_machine'].includes(String(req.body?.requestType))
        ? String(req.body.requestType)
        : 'hold_deposit';
      const note = String(req.body?.note || '').trim().slice(0, 500);

      if (!listingId || !buyerName || !buyerPhone) {
        res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại.' });
        return;
      }

      const listing = db
        .prepare('SELECT id, listing_code, title FROM equipment_listings WHERE id = ?')
        .get(listingId) as { id: number; listing_code: string; title: string } | undefined;
      if (!listing) {
        res.status(404).json({ error: 'Không tìm thấy tin thiết bị này.' });
        return;
      }

      db.prepare(`
        INSERT INTO equipment_inquiries (listing_id, listing_code, buyer_name, buyer_phone, buyer_email, request_type, note)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(listing.id, listing.listing_code, buyerName, buyerPhone, buyerEmail, requestType, note);

      res.status(201).json({
        ok: true,
        message: `Đã ghi nhận yêu cầu cho máy ${listing.listing_code}. Kỹ thuật viên ROAR sẽ liên hệ xác nhận trong 30 phút.`,
      });
    } catch (err) {
      console.error('Equipment inquiry error:', err);
      res.status(500).json({ error: 'Không thể gửi yêu cầu giữ máy.' });
    }
  });

  app.patch('/api/admin/equipment-exchange/:id', requirePermission('settings', 'orders'), (req: AuthedReq, res: Response) => {
    try {
      const id = Math.round(Number(req.params.id || 0));
      const roarInspected = req.body?.roarInspected ? 1 : 0;
      const status = ['available', 'reserved', 'sold'].includes(String(req.body?.status))
        ? String(req.body.status)
        : 'available';
      db.prepare('UPDATE equipment_listings SET roar_inspected = ?, status = ? WHERE id = ?').run(
        roarInspected,
        status,
        id
      );
      res.json({ ok: true });
    } catch (err) {
      console.error('Admin update equipment error:', err);
      res.status(500).json({ error: 'Không thể cập nhật trạng thái thiết bị.' });
    }
  });

  /* ==================== 3. LIVE PVP 1v1 MATCH HISTORY ==================== */

  app.get('/api/pvp/my-history', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const uid = req.authUser!.userId;
      const matches = db
        .prepare('SELECT * FROM pvp_match_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
        .all(uid);
      res.json({ ok: true, matches });
    } catch (err) {
      console.error('PvP history fetch error:', err);
      res.status(500).json({ error: 'Không thể tải lịch sử đấu 1v1.' });
    }
  });

  app.post('/api/pvp/record-match', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const uid = req.authUser!.userId;
      const roomCode = String(req.body?.roomCode || '').trim().slice(0, 32);
      const gameType = ['caro', 'connect4', 'quiz', 'minichess'].includes(String(req.body?.gameType))
        ? String(req.body.gameType)
        : 'caro';
      const opponentName = String(req.body?.opponentName || 'Đối thủ ROAR').trim().slice(0, 80);
      const result = ['win', 'loss', 'draw'].includes(String(req.body?.result)) ? String(req.body.result) : 'draw';
      const wagerPoints = Math.max(0, Math.min(500, Math.round(Number(req.body?.wagerPoints || 0))));
      const myScore = Math.max(0, Math.round(Number(req.body?.myScore || 0)));
      const opponentScore = Math.max(0, Math.round(Number(req.body?.opponentScore || 0)));

      if (!roomCode) {
        res.status(400).json({ error: 'Thiếu mã phòng đấu.' });
        return;
      }

      const dup = db
        .prepare('SELECT id FROM pvp_match_history WHERE user_id = ? AND room_code = ? AND game_type = ? LIMIT 1')
        .get(uid, roomCode, gameType);
      if (!dup) {
        db.prepare(`
          INSERT INTO pvp_match_history (room_code, user_id, game_type, opponent_name, result, wager_points, my_score, opponent_score)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(roomCode, uid, gameType, opponentName, result, wagerPoints, myScore, opponentScore);
      }

      res.json({ ok: true });
    } catch (err) {
      console.error('PvP record match error:', err);
      res.status(500).json({ error: 'Không thể lưu lịch sử trận đấu.' });
    }
  });

  /* ==================== 4. PARTNER CAFE EXPLORER & PASSPORT STAMPS ==================== */

  db.exec(`
    CREATE TABLE IF NOT EXISTS partner_cafes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cafe_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      brew_methods TEXT NOT NULL DEFAULT 'Espresso,Phin',
      amenities TEXT NOT NULL DEFAULT 'Wi-Fi,Ổ cắm',
      signature_bean TEXT NOT NULL DEFAULT 'ROAR Signature Blend 70/30',
      open_hours TEXT NOT NULL DEFAULT '07:00 – 22:00',
      phone TEXT NOT NULL DEFAULT '0904 313 192',
      stamp_pin TEXT NOT NULL DEFAULT 'ROAR01',
      rating REAL NOT NULL DEFAULT 4.8
    );

    CREATE TABLE IF NOT EXISTS cafe_explorer_stamps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      collector_key TEXT NOT NULL,
      user_id INTEGER,
      cafe_code TEXT NOT NULL,
      cafe_name TEXT NOT NULL,
      stamped_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(collector_key, cafe_code)
    );
    CREATE INDEX IF NOT EXISTS idx_cafe_stamps_collector ON cafe_explorer_stamps(collector_key);

    CREATE TABLE IF NOT EXISTS voice_gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gift_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      sender_name TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      occasion TEXT NOT NULL DEFAULT 'Quà Tặng Cà Phê',
      message TEXT NOT NULL DEFAULT '',
      bean_title TEXT NOT NULL DEFAULT 'ROAR Specialty Coffee',
      theme_style TEXT NOT NULL DEFAULT 'emerald',
      audio_data_url TEXT NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      play_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_voice_gifts_code ON voice_gifts(gift_code);

    CREATE TABLE IF NOT EXISTS erp_roast_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT NOT NULL UNIQUE,
      roast_date TEXT NOT NULL,
      roast_profile TEXT NOT NULL,
      agtron_score INTEGER NOT NULL DEFAULT 58,
      green_weight_kg REAL NOT NULL,
      roasted_weight_kg REAL NOT NULL,
      shrinkage_pct REAL NOT NULL,
      green_cost_vnd INTEGER NOT NULL,
      overhead_vnd INTEGER NOT NULL,
      unit_cogs_per_kg INTEGER NOT NULL,
      blend_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT 'Roaster',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS erp_period_locks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_ym TEXT NOT NULL UNIQUE,
      locked INTEGER NOT NULL DEFAULT 1,
      locked_by TEXT NOT NULL DEFAULT 'Admin',
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS erp_diff_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_name TEXT NOT NULL,
      record_code TEXT NOT NULL,
      field_name TEXT NOT NULL,
      old_value TEXT NOT NULL DEFAULT '',
      new_value TEXT NOT NULL DEFAULT '',
      actor_name TEXT NOT NULL DEFAULT 'ERP User',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_erp_diff_audit_created ON erp_diff_audit(created_at DESC);
  `);

  const cafeCount = (db.prepare('SELECT COUNT(*) AS c FROM partner_cafes').get() as { c: number }).c;
  if (cafeCount === 0) {
    const seedCafes = [
      ['ROAR-HCM-01', 'ROAR Flagship Tasting Bar', 'TP. Hồ Chí Minh', 'Quận 1', '86 Nguyễn Du, P. Bến Nghé, Quận 1', 10.7778, 106.6968, 'V60,Espresso,Phin,Cold Brew', 'Wi-Fi,Ổ cắm,Phòng họp,Brew Bar', 'Arabica Cầu Đất Washed & Robusta Honey', '06:30 – 22:00', '0904 313 192', 'ROARQ1', 4.9],
      ['ROAR-HCM-02', 'Khu Vườn Cà Phê Thảo Điền', 'TP. Hồ Chí Minh', 'TP. Thủ Đức', '28 Xuân Thủy, Thảo Điền, TP. Thủ Đức', 10.8035, 106.7336, 'V60,Espresso,Cold Brew', 'Wi-Fi,Sân vườn,Thú cưng,Ổ cắm', 'ROAR Cold Brew Reserve & Cau Dat Natural', '07:00 – 21:30', '0908 421 118', 'ROARTD', 4.8],
      ['ROAR-HCM-03', 'Xưởng Rang & Phin Sài Gòn', 'TP. Hồ Chí Minh', 'Quận 3', '142 Võ Văn Tần, P. 6, Quận 3', 10.7751, 106.6889, 'Phin,Espresso', 'Wi-Fi,Ổ cắm,Điều hòa', 'ROAR Phin Mộc Buôn Ma Thuột 70/30', '06:00 – 21:00', '0902 553 812', 'ROARQ3', 4.9],
      ['ROAR-HN-01', 'Phố Cổ Specialty Corner', 'Hà Nội', 'Hoàn Kiếm', '45 Lý Quốc Sư, Hoàn Kiếm, Hà Nội', 21.0289, 105.8492, 'V60,Espresso,Phin', 'Wi-Fi,Ổ cắm,Ban công', 'ROAR Espresso House Blend & Arabica Sơn La', '07:00 – 22:30', '0912 880 341', 'ROARHK', 4.8],
      ['ROAR-HN-02', 'Hồ Tây Slow Brew Lounge', 'Hà Nội', 'Tây Hồ', '118 Quảng An, Tây Hồ, Hà Nội', 21.0644, 105.8256, 'V60,Cold Brew,Espresso', 'Wi-Fi,View hồ,Ổ cắm,Yên tĩnh', 'ROAR Geisha & Cau Dat Honey Lot', '07:30 – 22:00', '0915 620 442', 'ROARTH', 4.9],
      ['ROAR-DN-01', 'Sông Hàn Roastery Partner', 'Đà Nẵng', 'Hải Châu', '74 Bạch Đằng, Hải Châu, Đà Nẵng', 16.0688, 108.2244, 'Espresso,Phin,Cold Brew', 'Wi-Fi,Ổ cắm,View sông', 'ROAR Fine Robusta Đắk Lắk & Cold Brew', '06:30 – 22:00', '0905 339 710', 'ROARDN', 4.8],
      ['ROAR-DL-01', 'Đồi Thông Cầu Đất Brew Lab', 'Đà Lạt', 'TP. Đà Lạt', '19 Trần Hưng Đạo, P. 10, Đà Lạt', 11.9365, 108.4548, 'V60,Espresso,Cold Brew', 'Wi-Fi,Sân vườn,Lò sưởi,Cupping', 'Single Origin Cầu Đất 1550m Washed', '07:00 – 21:00', '0918 742 309', 'ROARDL', 5.0],
      ['ROAR-CT-01', 'Ninh Kiều Heritage Phin House', 'Cần Thơ', 'Ninh Kiều', '52 Hai Bà Trưng, Ninh Kiều, Cần Thơ', 10.0342, 105.7876, 'Phin,Espresso,Cold Brew', 'Wi-Fi,Ổ cắm,Điều hòa', 'ROAR Signature Blend 70/30', '06:00 – 21:30', '0939 112 608', 'ROARCT', 4.7],
    ];
    const insCafe = db.prepare(`
      INSERT OR IGNORE INTO partner_cafes
      (cafe_code, name, city, district, address, lat, lng, brew_methods, amenities, signature_bean, open_hours, phone, stamp_pin, rating)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const row of seedCafes) {
      insCafe.run(...row);
    }
  }

  app.get('/api/cafe-explorer/partners', (_req: Request, res: Response) => {
    try {
      const rows = db.prepare('SELECT id, cafe_code, name, city, district, address, lat, lng, brew_methods, amenities, signature_bean, open_hours, phone, rating FROM partner_cafes ORDER BY id ASC').all();
      res.json({ ok: true, cafes: rows });
    } catch (err) {
      console.error('Partner cafes fetch error:', err);
      res.status(500).json({ error: 'Không thể tải danh sách quán đối tác ROAR.' });
    }
  });

  app.get('/api/cafe-explorer/stamps', (req: AuthedReq, res: Response) => {
    try {
      const guestKey = String(req.query.collectorKey || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const collectorKey = req.authUser?.userId ? `user:${req.authUser.userId}` : guestKey ? `guest:${guestKey}` : '';
      if (!collectorKey) {
        res.json({ ok: true, stamps: [], voucherUnlocked: false, voucherCode: null });
        return;
      }
      const stamps = db
        .prepare('SELECT cafe_code, cafe_name, stamped_at FROM cafe_explorer_stamps WHERE collector_key = ? ORDER BY stamped_at DESC')
        .all(collectorKey);
      const voucherUnlocked = stamps.length >= 4;
      res.json({
        ok: true,
        stamps,
        voucherUnlocked,
        voucherCode: voucherUnlocked ? 'ROAR-EXPLORER-FREE250G' : null,
      });
    } catch (err) {
      console.error('Cafe stamps fetch error:', err);
      res.status(500).json({ error: 'Không thể tải sổ hộ chiếu quán.' });
    }
  });

  app.post('/api/cafe-explorer/checkin', (req: AuthedReq, res: Response) => {
    try {
      const cafeCode = String(req.body?.cafeCode || '').trim().toUpperCase().slice(0, 32);
      const pinInput = String(req.body?.stampPin || '').trim().toUpperCase().slice(0, 20);
      const guestKey = String(req.body?.collectorKey || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const collectorKey = req.authUser?.userId ? `user:${req.authUser.userId}` : guestKey ? `guest:${guestKey}` : '';

      if (!cafeCode || !collectorKey) {
        res.status(400).json({ error: 'Thiếu mã quán hoặc định danh hộ chiếu.' });
        return;
      }

      const cafe = db
        .prepare('SELECT cafe_code, name, stamp_pin FROM partner_cafes WHERE cafe_code = ?')
        .get(cafeCode) as { cafe_code: string; name: string; stamp_pin: string } | undefined;

      if (!cafe) {
        res.status(404).json({ error: 'Không tìm thấy quán đối tác ROAR này.' });
        return;
      }

      // Allow matching cafe's counter PIN or universal QR scan code matching cafe_code
      if (pinInput && pinInput !== cafe.stamp_pin && pinInput !== cafe.cafe_code) {
        res.status(400).json({ error: `Mã quầy chưa khớp. Gợi ý mã check-in tại quầy: ${cafe.stamp_pin}` });
        return;
      }

      db.prepare(`
        INSERT OR IGNORE INTO cafe_explorer_stamps (collector_key, user_id, cafe_code, cafe_name)
        VALUES (?, ?, ?, ?)
      `).run(collectorKey, req.authUser?.userId || null, cafe.cafe_code, cafe.name);

      const stamps = db
        .prepare('SELECT cafe_code, cafe_name, stamped_at FROM cafe_explorer_stamps WHERE collector_key = ? ORDER BY stamped_at DESC')
        .all(collectorKey);
      const voucherUnlocked = stamps.length >= 4;

      if (req.authUser?.userId && voucherUnlocked) {
        createUserNotification(req.authUser.userId, {
          titleVi: 'Mở khóa Voucher ROAR Explorer 250g!',
          titleEn: 'ROAR Explorer 250g Voucher Unlocked!',
          messageVi: 'Chúc mừng bạn đã tích đủ 4 mộc quán đối tác ROAR. Mã đổi quà: ROAR-EXPLORER-FREE250G.',
          messageEn: 'You collected 4 ROAR Partner Cafe stamps. Claim code: ROAR-EXPLORER-FREE250G.',
          category: 'loyalty',
          linkUrl: '/ban-do-quan-roar',
        });
      }

      res.json({
        ok: true,
        stamps,
        voucherUnlocked,
        voucherCode: voucherUnlocked ? 'ROAR-EXPLORER-FREE250G' : null,
      });
    } catch (err) {
      console.error('Cafe checkin error:', err);
      res.status(500).json({ error: 'Không thể đóng mộc hộ chiếu quán.' });
    }
  });

  /* ==================== 5. VOICE GREETING QR GIFT STUDIO ==================== */

  app.post('/api/voice-gifts', (req: AuthedReq, res: Response) => {
    try {
      const senderName = String(req.body?.senderName || '').trim().slice(0, 60);
      const recipientName = String(req.body?.recipientName || '').trim().slice(0, 60);
      const occasion = String(req.body?.occasion || 'Quà Tặng Cà Phê').trim().slice(0, 48);
      const message = String(req.body?.message || '').trim().slice(0, 320);
      const beanTitle = String(req.body?.beanTitle || 'ROAR Specialty Coffee').trim().slice(0, 100);
      const themeStyle = ['emerald', 'gold', 'espresso'].includes(String(req.body?.themeStyle))
        ? String(req.body?.themeStyle)
        : 'emerald';
      const audioDataUrl = String(req.body?.audioDataUrl || '').trim();
      const durationSec = Math.max(1, Math.min(35, Math.round(Number(req.body?.durationSec || 5))));

      if (!senderName || !recipientName) {
        res.status(400).json({ error: 'Vui lòng nhập tên người gửi và người nhận.' });
        return;
      }

      // Strict MIME and payload cap (<= 650KB base64 string ~ 480KB audio)
      const validAudioPattern = /^data:audio\/(webm|mp4|mpeg|ogg|wav|x-m4a)(;[a-zA-Z0-9=.,\s-]+)*;base64,[A-Za-z0-9+/=]+$/;
      if (!audioDataUrl || audioDataUrl.length > 680_000 || !validAudioPattern.test(audioDataUrl)) {
        res.status(400).json({ error: 'File ghi âm không hợp lệ hoặc vượt quá giới hạn 30 giây (480KB).' });
        return;
      }

      const giftCode = `VG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      db.prepare(`
        INSERT INTO voice_gifts
        (gift_code, user_id, sender_name, recipient_name, occasion, message, bean_title, theme_style, audio_data_url, duration_sec)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        giftCode,
        req.authUser?.userId || null,
        senderName,
        recipientName,
        occasion,
        message,
        beanTitle,
        themeStyle,
        audioDataUrl,
        durationSec
      );

      res.json({ ok: true, giftCode });
    } catch (err) {
      console.error('Voice gift create error:', err);
      res.status(500).json({ error: 'Không thể lưu thiệp giọng nói QR.' });
    }
  });

  app.get('/api/voice-gifts/:code', (req: Request, res: Response) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase().slice(0, 24);
      const gift = db
        .prepare(`
          SELECT gift_code, sender_name, recipient_name, occasion, message, bean_title, theme_style, audio_data_url, duration_sec, play_count, created_at
          FROM voice_gifts WHERE gift_code = ?
        `)
        .get(code) as Record<string, unknown> | undefined;

      if (!gift) {
        res.status(404).json({ error: 'Không tìm thấy lời chúc giọng nói cho mã QR này.' });
        return;
      }

      db.prepare('UPDATE voice_gifts SET play_count = play_count + 1 WHERE gift_code = ?').run(code);
      res.json({ ok: true, gift: { ...gift, play_count: Number(gift.play_count || 0) + 1 } });
    } catch (err) {
      console.error('Voice gift fetch error:', err);
      res.status(500).json({ error: 'Không thể mở thiệp giọng nói.' });
    }
  });

  /* ==================== 6. ROAR ERP PRO (ROAST BATCH COSTING, TRACE & PERIOD LOCKS) ==================== */

  app.get('/api/trace-roast/:batchCode', (req: Request, res: Response) => {
    try {
      const batchCode = String(req.params.batchCode || '').trim().toUpperCase().slice(0, 40);
      const batch = db
        .prepare(`
          SELECT batch_code, roast_date, roast_profile, agtron_score, green_weight_kg, roasted_weight_kg, shrinkage_pct, blend_json, notes, created_at
          FROM erp_roast_batches WHERE batch_code = ?
        `)
        .get(batchCode);
      if (!batch) {
        res.status(404).json({ error: 'Không tìm thấy mã mẻ rang truy xuất.' });
        return;
      }
      res.json({ ok: true, batch });
    } catch (err) {
      console.error('Trace roast error:', err);
      res.status(500).json({ error: 'Lỗi tra cứu mẻ rang.' });
    }
  });

  app.get('/api/erp-pro/state', requireAuth, (_req: AuthedReq, res: Response) => {
    try {
      const batches = db.prepare('SELECT * FROM erp_roast_batches ORDER BY created_at DESC LIMIT 60').all();
      const periodLocks = db.prepare('SELECT * FROM erp_period_locks ORDER BY period_ym DESC LIMIT 36').all();
      const diffAudit = db.prepare('SELECT * FROM erp_diff_audit ORDER BY created_at DESC LIMIT 80').all();
      res.json({ ok: true, batches, periodLocks, diffAudit });
    } catch (err) {
      console.error('ERP Pro state error:', err);
      res.status(500).json({ error: 'Không thể tải dữ liệu ERP Pro.' });
    }
  });

  app.post('/api/erp-pro/roast-batches', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const batchCode = String(req.body?.batchCode || `ROAR-B${Date.now().toString().slice(-6)}`)
        .trim()
        .toUpperCase()
        .slice(0, 40);
      const roastDate = String(req.body?.roastDate || new Date().toISOString().slice(0, 10)).slice(0, 20);
      const roastProfile = String(req.body?.roastProfile || 'Medium Roast').trim().slice(0, 80);
      const agtronScore = Math.max(25, Math.min(95, Math.round(Number(req.body?.agtronScore || 58))));
      const greenWeightKg = Math.max(0.1, Number(req.body?.greenWeightKg || 0));
      const roastedWeightKg = Math.max(0.1, Number(req.body?.roastedWeightKg || 0));
      const shrinkagePct = Number((((greenWeightKg - roastedWeightKg) / greenWeightKg) * 100).toFixed(2));
      const greenCostVnd = Math.max(0, Math.round(Number(req.body?.greenCostVnd || 0)));
      const overheadVnd = Math.max(0, Math.round(Number(req.body?.overheadVnd || 0)));
      const unitCogsPerKg = Math.round((greenCostVnd + overheadVnd) / roastedWeightKg);
      const blendJson = JSON.stringify(Array.isArray(req.body?.blendLots) ? req.body.blendLots.slice(0, 12) : []);
      const notes = String(req.body?.notes || '').trim().slice(0, 300);
      const createdBy = String(req.body?.createdBy || req.authUser?.email || 'Roaster').slice(0, 80);

      db.prepare(`
        INSERT OR REPLACE INTO erp_roast_batches
        (batch_code, roast_date, roast_profile, agtron_score, green_weight_kg, roasted_weight_kg, shrinkage_pct, green_cost_vnd, overhead_vnd, unit_cogs_per_kg, blend_json, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        batchCode,
        roastDate,
        roastProfile,
        agtronScore,
        greenWeightKg,
        roastedWeightKg,
        shrinkagePct,
        greenCostVnd,
        overheadVnd,
        unitCogsPerKg,
        blendJson,
        notes,
        createdBy
      );

      db.prepare(`
        INSERT INTO erp_diff_audit (module_name, record_code, field_name, old_value, new_value, actor_name)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run('Xưởng Rang', batchCode, 'unit_cogs_per_kg', '—', `${unitCogsPerKg.toLocaleString('vi-VN')}đ/kg (${shrinkagePct}%)`, createdBy);

      res.json({ ok: true, batchCode, shrinkagePct, unitCogsPerKg });
    } catch (err) {
      console.error('Save roast batch error:', err);
      res.status(500).json({ error: 'Không thể lưu mẻ rang.' });
    }
  });

  app.post('/api/erp-pro/period-locks', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const periodYm = String(req.body?.periodYm || '').trim();
      if (!/^\d{4}-\d{2}$/.test(periodYm)) {
        res.status(400).json({ error: 'Kỳ kế toán phải có định dạng YYYY-MM.' });
        return;
      }
      const locked = req.body?.locked ? 1 : 0;
      const note = String(req.body?.note || '').trim().slice(0, 200);
      const actor = String(req.body?.actorName || req.authUser?.email || 'Kế toán trưởng').slice(0, 80);

      const prev = db.prepare('SELECT locked FROM erp_period_locks WHERE period_ym = ?').get(periodYm) as { locked: number } | undefined;
      db.prepare(`
        INSERT INTO erp_period_locks (period_ym, locked, locked_by, note, updated_at)
        VALUES (?, ?, ?, ?, datetime('now'))
        ON CONFLICT(period_ym) DO UPDATE SET locked = excluded.locked, locked_by = excluded.locked_by, note = excluded.note, updated_at = datetime('now')
      `).run(periodYm, locked, actor, note);

      db.prepare(`
        INSERT INTO erp_diff_audit (module_name, record_code, field_name, old_value, new_value, actor_name)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run('Khóa Kỳ Kế Toán', periodYm, 'locked', prev?.locked ? 'Đã khóa' : 'Đang mở', locked ? 'Đã khóa' : 'Đang mở', actor);

      res.json({ ok: true, periodYm, locked: Boolean(locked) });
    } catch (err) {
      console.error('Period lock error:', err);
      res.status(500).json({ error: 'Không thể cập nhật khóa kỳ kế toán.' });
    }
  });

  app.post('/api/erp-pro/audit-log', requireAuth, (req: AuthedReq, res: Response) => {
    try {
      const moduleName = String(req.body?.moduleName || 'ERP').trim().slice(0, 60);
      const recordCode = String(req.body?.recordCode || '—').trim().slice(0, 60);
      const fieldName = String(req.body?.fieldName || 'update').trim().slice(0, 60);
      const oldValue = String(req.body?.oldValue ?? '').slice(0, 200);
      const newValue = String(req.body?.newValue ?? '').slice(0, 200);
      const actorName = String(req.body?.actorName || req.authUser?.email || 'ERP User').slice(0, 80);
      db.prepare(`
        INSERT INTO erp_diff_audit (module_name, record_code, field_name, old_value, new_value, actor_name)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(moduleName, recordCode, fieldName, oldValue, newValue, actorName);
      res.json({ ok: true });
    } catch (err) {
      console.error('ERP audit log error:', err);
      res.status(500).json({ error: 'Không thể ghi nhật ký kiểm toán.' });
    }
  });
}
