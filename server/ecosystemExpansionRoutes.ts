import type express from 'express';
import type Database from 'better-sqlite3';
import crypto from 'crypto';

interface AuthedRequest extends express.Request {
  authUser?: { userId: number; email: string; role: string; name?: string };
}

interface EcosystemExpansionDeps {
  app: express.Express;
  db: Database.Database;
  requireOrdersPermission: express.RequestHandler;
  logAudit: (
    userId: number | null,
    email: string,
    action: string,
    entityType: string,
    entityId: string | number,
    details?: Record<string, unknown>
  ) => void;
}

export function registerEcosystemExpansionRoutes({
  app,
  db,
  requireOrdersPermission,
  logAudit,
}: EcosystemExpansionDeps): void {
  // ==================== 1. B2B EQUIPMENT QR MAINTENANCE & SERVICE LOG ====================
  db.exec(`
    CREATE TABLE IF NOT EXISTS b2b_equipment_units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unit_code TEXT NOT NULL UNIQUE,
      model_name TEXT NOT NULL,
      serial_number TEXT NOT NULL DEFAULT '',
      client_name TEXT NOT NULL,
      location_address TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      ownership_type TEXT NOT NULL DEFAULT 'loaner',
      install_date TEXT NOT NULL DEFAULT '',
      last_service_date TEXT NOT NULL DEFAULT '',
      next_service_due TEXT NOT NULL DEFAULT '',
      shot_counter INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'healthy',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS b2b_equipment_service_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unit_id INTEGER NOT NULL,
      unit_code TEXT NOT NULL,
      log_type TEXT NOT NULL DEFAULT 'maintenance',
      summary TEXT NOT NULL,
      technician_name TEXT NOT NULL DEFAULT 'ROAR Tech Team',
      parts_replaced TEXT NOT NULL DEFAULT '',
      reporter_phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (unit_id) REFERENCES b2b_equipment_units(id) ON DELETE CASCADE
    );
  `);

  const existingEquipCount = (
    db.prepare('SELECT COUNT(*) as c FROM b2b_equipment_units').get() as { c: number }
  ).c;
  if (existingEquipCount === 0) {
    const today = new Date();
    const fmtDate = (offsetDays: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() + offsetDays);
      return d.toISOString().slice(0, 10);
    };
    const insUnit = db.prepare(`
      INSERT OR IGNORE INTO b2b_equipment_units (
        unit_code, model_name, serial_number, client_name, location_address,
        contact_phone, ownership_type, install_date, last_service_date, next_service_due,
        shot_counter, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insLog = db.prepare(`
      INSERT INTO b2b_equipment_service_logs (
        unit_id, unit_code, log_type, summary, technician_name, parts_replaced, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const seedUnits = [
      {
        code: 'ROAR-EQ-001',
        model: 'Nuova Simonelli Appia Life 2 Group',
        serial: 'NS-AL2-88412',
        client: 'ROAR Café Flagship Quận 1',
        addr: '68 Nguyễn Huệ, Quận 1, TP.HCM',
        phone: '0909 123 456',
        type: 'chain_owned',
        install: fmtDate(-180),
        last: fmtDate(-18),
        next: fmtDate(12),
        shots: 42850,
        status: 'healthy',
        logSummary: 'Vệ sinh họng pha Backflush, kiểm tra áp suất 9 bar & thay lõi lọc BWT Bestmax.',
        parts: 'Gioăng cao su 8mm × 2, Lõi lọc BWT',
      },
      {
        code: 'ROAR-EQ-002',
        model: 'Jura WE8 Automatic Office Espresso',
        serial: 'JR-WE8-55201',
        client: 'Văn Phòng Công Nghệ Horizon (Tầng 18)',
        addr: 'Bitexco Financial Tower, Quận 1, TP.HCM',
        phone: '0903 222 888',
        type: 'loaner',
        install: fmtDate(-95),
        last: fmtDate(-25),
        next: fmtDate(5),
        shots: 11420,
        status: 'healthy',
        logSummary: 'Tẩy cặn nồi hơi (Descaling), hiệu chỉnh cỡ xay Arabica Cầu Đất cho văn phòng 120 nhân sự.',
        parts: 'Viên tẩy cặn Jura × 3, Lọc nước Claris Pro',
      },
      {
        code: 'ROAR-EQ-003',
        model: 'La Marzocco Linea Mini Commercial',
        serial: 'LM-LMC-30914',
        client: 'ROAR Kiosk Thảo Điền',
        addr: '28 Xuân Thủy, Thảo Điền, TP. Thủ Đức',
        phone: '0918 777 333',
        type: 'franchise',
        install: fmtDate(-120),
        last: fmtDate(-32),
        next: fmtDate(-2),
        shots: 26900,
        status: 'due_soon',
        logSummary: 'Kiểm tra nhiệt độ PID 93°C, vệ sinh lưới chia nước IMS & vòi đánh sữa.',
        parts: 'Lưới chia nước IMS Precision',
      },
    ];

    for (const u of seedUnits) {
      const r = insUnit.run(
        u.code,
        u.model,
        u.serial,
        u.client,
        u.addr,
        u.phone,
        u.type,
        u.install,
        u.last,
        u.next,
        u.shots,
        u.status
      );
      if (r.lastInsertRowid) {
        insLog.run(
          Number(r.lastInsertRowid),
          u.code,
          'maintenance',
          u.logSummary,
          'KTV Trần Quốc Bảo',
          u.parts,
          'completed'
        );
      }
    }
  }

  // Public list of demo/reference QR codes or single unit passport lookup
  app.get('/api/equipment', (_req, res) => {
    const units = db
      .prepare(
        'SELECT unit_code, model_name, client_name, location_address, ownership_type, last_service_date, next_service_due, status FROM b2b_equipment_units ORDER BY id ASC LIMIT 30'
      )
      .all();
    res.json({ ok: true, units });
  });

  app.get('/api/equipment/:unitCode', (req, res) => {
    const unitCode = String(req.params.unitCode || '').trim().toUpperCase().slice(0, 32);
    const unit = db
      .prepare(
        `SELECT id, unit_code, model_name, serial_number, client_name, location_address,
                ownership_type, install_date, last_service_date, next_service_due, shot_counter, status
         FROM b2b_equipment_units WHERE UPPER(unit_code) = ? LIMIT 1`
      )
      .get(unitCode) as any;
    if (!unit) {
      res.status(404).json({ error: 'Không tìm thấy mã thiết bị QR này.' });
      return;
    }
    const logs = db
      .prepare(
        `SELECT id, log_type, summary, technician_name, parts_replaced, status, created_at
         FROM b2b_equipment_service_logs WHERE unit_id = ? ORDER BY id DESC LIMIT 30`
      )
      .all(unit.id);
    res.json({ ok: true, unit, logs });
  });

  // Public 1-tap technician issue dispatch from QR scan
  app.post('/api/equipment/:unitCode/report-issue', (req, res) => {
    const unitCode = String(req.params.unitCode || '').trim().toUpperCase().slice(0, 32);
    const unit = db
      .prepare('SELECT id, unit_code FROM b2b_equipment_units WHERE UPPER(unit_code) = ? LIMIT 1')
      .get(unitCode) as any;
    if (!unit) {
      res.status(404).json({ error: 'Không tìm thấy mã máy pha này.' });
      return;
    }
    const summary = String(req.body?.summary || '').trim().slice(0, 320);
    const reporterPhone = String(req.body?.reporterPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    if (!summary || !reporterPhone) {
      res.status(400).json({ error: 'Vui lòng mô tả tình trạng máy và nhập số điện thoại liên hệ.' });
      return;
    }
    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO b2b_equipment_service_logs (
          unit_id, unit_code, log_type, summary, technician_name, reporter_phone, status
        ) VALUES (?, ?, 'issue_report', ?, 'Đang điều phối KTV', ?, 'open')
      `).run(unit.id, unit.unit_code, summary, reporterPhone);

      db.prepare("UPDATE b2b_equipment_units SET status = 'needs_service' WHERE id = ?").run(unit.id);
    });
    tx();
    res.status(201).json({ ok: true, message: 'Đã gửi yêu cầu kỹ thuật gấp cho đội bảo trì ROAR.' });
  });

  // Admin Equipment Fleet Management
  app.get('/api/admin/equipment', requireOrdersPermission, (_req, res) => {
    const units = db.prepare('SELECT * FROM b2b_equipment_units ORDER BY id DESC LIMIT 100').all();
    const recentLogs = db
      .prepare('SELECT * FROM b2b_equipment_service_logs ORDER BY id DESC LIMIT 80')
      .all();
    res.json({ ok: true, units, recentLogs });
  });

  app.post('/api/admin/equipment', requireOrdersPermission, (req: AuthedRequest, res) => {
    const b = req.body || {};
    const modelName = String(b.modelName || '').trim().slice(0, 120);
    const clientName = String(b.clientName || '').trim().slice(0, 120);
    if (!modelName || !clientName) {
      res.status(400).json({ error: 'Vui lòng nhập tên dòng máy và tên quán / văn phòng.' });
      return;
    }
    const unitCode =
      String(b.unitCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 24) || `ROAR-EQ-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const serialNumber = String(b.serialNumber || '').trim().slice(0, 60);
    const locationAddress = String(b.locationAddress || '').trim().slice(0, 220);
    const contactPhone = String(b.contactPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    const ownershipType = ['loaner', 'franchise', 'sold', 'chain_owned'].includes(String(b.ownershipType || ''))
      ? String(b.ownershipType)
      : 'loaner';
    const todayStr = new Date().toISOString().slice(0, 10);
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + 30);
    const nextDueStr = String(b.nextServiceDue || nextDue.toISOString().slice(0, 10)).slice(0, 16);

    try {
      const ins = db
        .prepare(`
          INSERT INTO b2b_equipment_units (
            unit_code, model_name, serial_number, client_name, location_address,
            contact_phone, ownership_type, install_date, last_service_date, next_service_due, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'healthy')
        `)
        .run(
          unitCode,
          modelName,
          serialNumber,
          clientName,
          locationAddress,
          contactPhone,
          ownershipType,
          todayStr,
          todayStr,
          nextDueStr
        );
      logAudit(req.authUser!.userId, req.authUser!.email, 'create_equipment_unit', 'b2b_equipment', unitCode, {
        modelName,
        clientName,
      });
      res.status(201).json({ ok: true, id: Number(ins.lastInsertRowid), unitCode });
    } catch {
      res.status(409).json({ error: 'Mã thiết bị QR này đã tồn tại.' });
    }
  });

  app.post('/api/admin/equipment/:id/service-log', requireOrdersPermission, (req: AuthedRequest, res) => {
    const unitId = Number(req.params.id);
    const unit = db.prepare('SELECT * FROM b2b_equipment_units WHERE id = ?').get(unitId) as any;
    if (!unit) {
      res.status(404).json({ error: 'Không tìm thấy thiết bị.' });
      return;
    }
    const summary = String(req.body?.summary || '').trim().slice(0, 320);
    if (!summary) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung bảo trì.' });
      return;
    }
    const technicianName = String(req.body?.technicianName || req.authUser?.name || 'ROAR Tech Team')
      .trim()
      .slice(0, 80);
    const partsReplaced = String(req.body?.partsReplaced || '').trim().slice(0, 160);
    const shotCounter = Math.max(Number(unit.shot_counter || 0), Math.round(Number(req.body?.shotCounter || 0)));
    const todayStr = new Date().toISOString().slice(0, 10);
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + 30);
    const nextDueStr = String(req.body?.nextServiceDue || nextDue.toISOString().slice(0, 10)).slice(0, 16);

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO b2b_equipment_service_logs (
          unit_id, unit_code, log_type, summary, technician_name, parts_replaced, status
        ) VALUES (?, ?, 'maintenance', ?, ?, ?, 'completed')
      `).run(unit.id, unit.unit_code, summary, technicianName, partsReplaced);

      db.prepare(`
        UPDATE b2b_equipment_service_logs SET status = 'resolved' WHERE unit_id = ? AND status = 'open'
      `).run(unit.id);

      db.prepare(`
        UPDATE b2b_equipment_units
        SET last_service_date = ?, next_service_due = ?, shot_counter = ?, status = 'healthy'
        WHERE id = ?
      `).run(todayStr, nextDueStr, shotCounter, unit.id);
    });
    tx();

    logAudit(req.authUser!.userId, req.authUser!.email, 'log_equipment_service', 'b2b_equipment', unit.unit_code, {
      summary,
      partsReplaced,
    });
    res.status(201).json({ ok: true });
  });

  // ==================== 2. ROASTERY PRODUCTION BOARD (AGGREGATE KG & BATCHES) ====================
  app.get('/api/admin/roastery-production-board', requireOrdersPermission, (req, res) => {
    const drumSizeKg = Math.min(120, Math.max(5, Number(req.query.drumKg || 15)));

    interface DemandRow {
      coffeeLine: string;
      retailKg: number;
      chainHqKg: number;
      branchPoKg: number;
      roastPreorderKg: number;
      totalKg: number;
      batchesNeeded: number;
    }

    const demandMap = new Map<string, DemandRow>();
    const addDemand = (
      name: string,
      bucket: 'retailKg' | 'chainHqKg' | 'branchPoKg' | 'roastPreorderKg',
      kg: number
    ) => {
      if (!name || kg <= 0) return;
      const key = name.trim();
      const cur = demandMap.get(key) || {
        coffeeLine: key,
        retailKg: 0,
        chainHqKg: 0,
        branchPoKg: 0,
        roastPreorderKg: 0,
        totalKg: 0,
        batchesNeeded: 0,
      };
      cur[bucket] = Number((cur[bucket] + kg).toFixed(2));
      cur.totalKg = Number((cur.totalKg + kg).toFixed(2));
      cur.batchesNeeded = Math.max(1, Math.ceil(cur.totalKg / drumSizeKg));
      demandMap.set(key, cur);
    };

    // 1) Retail pending orders
    let retailOrdersCount = 0;
    try {
      const retailRows = db
        .prepare("SELECT items_json FROM orders WHERE status NOT IN ('Delivered', 'Cancelled') ORDER BY id DESC LIMIT 120")
        .all() as Array<{ items_json: string }>;
      retailOrdersCount = retailRows.length;
      for (const r of retailRows) {
        let items: any[] = [];
        try {
          items = JSON.parse(r.items_json || '[]');
        } catch {
          items = [];
        }
        for (const it of items) {
          const name = String(it.nameVi || it.name || it.productName || '').trim();
          const qty = Math.max(1, Number(it.quantity || it.qty || 1));
          const weightMatch = `${name} ${it.variantLabel || it.weight || ''}`.match(/(\d+(?:\.\d+)?)\s*(kg|g)/i);
          let unitKg = 0.5;
          if (weightMatch) {
            const val = Number(weightMatch[1]);
            unitKg = weightMatch[2].toLowerCase() === 'kg' ? val : val / 1000;
          }
          addDemand(name || 'ROAR Roasted Blend', 'retailKg', unitKg * qty);
        }
      }
    } catch {
      // ignore if orders schema differs
    }

    // 2) ROAR Café Chain HQ supply orders (coffee materials in grams -> kg)
    let chainHqOrdersCount = 0;
    try {
      const hqRows = db
        .prepare("SELECT items_json FROM roar_cafe_hq_orders WHERE status NOT IN ('delivered', 'cancelled')")
        .all() as Array<{ items_json: string }>;
      chainHqOrdersCount = hqRows.length;
      for (const r of hqRows) {
        let items: any[] = [];
        try {
          items = JSON.parse(r.items_json || '[]');
        } catch {
          items = [];
        }
        for (const it of items) {
          if (String(it.baseUnit || '').toLowerCase() === 'g' && /cà phê|espresso|arabica|robusta/i.test(String(it.nameVi || ''))) {
            const kg = Number(it.totalBaseQty || 0) / 1000;
            addDemand(String(it.nameVi || 'Hạt ROAR Café Chain'), 'chainHqKg', kg);
          }
        }
      }
    } catch {
      // ignore
    }

    // 3) Multi-branch B2B POs
    let branchPosCount = 0;
    try {
      const poRows = db
        .prepare("SELECT items_json, total_kg FROM cafe_branch_orders WHERE status NOT IN ('completed', 'cancelled')")
        .all() as Array<{ items_json: string; total_kg: number }>;
      branchPosCount = poRows.length;
      for (const po of poRows) {
        let items: any[] = [];
        try {
          items = JSON.parse(po.items_json || '[]');
        } catch {
          items = [];
        }
        if (items.length > 0) {
          for (const it of items) {
            addDemand(String(it.productName || it.nameVi || 'ROAR B2B Blend'), 'branchPoKg', Number(it.kg || it.quantity || 1));
          }
        } else if (Number(po.total_kg || 0) > 0) {
          addDemand('ROAR Multi-Branch Wholesale Blend', 'branchPoKg', Number(po.total_kg));
        }
      }
    } catch {
      // ignore
    }

    // 4) Weekly Roast Schedule Pre-Orders
    let roastPreordersCount = 0;
    try {
      const preRows = db
        .prepare("SELECT product_name_vi, quantity_kg FROM roast_preorders WHERE status NOT IN ('completed', 'cancelled')")
        .all() as Array<{ product_name_vi: string; quantity_kg: number }>;
      roastPreordersCount = preRows.length;
      for (const p of preRows) {
        addDemand(String(p.product_name_vi || 'Mẻ Rang Đặt Trước'), 'roastPreorderKg', Number(p.quantity_kg || 0));
      }
    } catch {
      // ignore
    }

    const lines = Array.from(demandMap.values()).sort((a, b) => b.totalKg - a.totalKg);
    const totalKg = Number(lines.reduce((s, l) => s + l.totalKg, 0).toFixed(1));
    const totalBatches = lines.reduce((s, l) => s + l.batchesNeeded, 0);

    res.json({
      ok: true,
      drumSizeKg,
      totalKg,
      totalBatches,
      counts: {
        retailOrdersCount,
        chainHqOrdersCount,
        branchPosCount,
        roastPreordersCount,
      },
      lines,
    });
  });

  // ==================== 3. MORNING COFFEE MARKET AUDIO BRIEFING (60s RADIO SCRIPT) ====================
  app.get('/api/market/audio-briefing', (_req, res) => {
    const todayVi = new Date().toLocaleDateString('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    let dakLakPrice = '126.500';
    let lamDongPrice = '125.800';
    let londonPrice = '4.980';
    let nyPrice = '262.4';

    try {
      const rows = db.prepare('SELECT * FROM market_prices ORDER BY id ASC LIMIT 20').all() as any[];
      for (const r of rows) {
        const label = `${r.name || ''} ${r.label || ''} ${r.region || ''} ${r.symbol || ''}`.toLowerCase();
        const priceVal = Number(r.price || r.value || 0);
        if (!priceVal) continue;
        if (/đắk lắk|dak lak|buôn ma thuột/.test(label)) {
          dakLakPrice = Math.round(priceVal).toLocaleString('vi-VN');
        } else if (/lâm đồng|lam dong|cầu đất/.test(label)) {
          lamDongPrice = Math.round(priceVal).toLocaleString('vi-VN');
        } else if (/london|robusta/.test(label) && priceVal > 1000 && priceVal < 20000) {
          londonPrice = Math.round(priceVal).toLocaleString('vi-VN');
        } else if (/new york|arabica/.test(label) && priceVal > 80 && priceVal < 900) {
          nyPrice = priceVal.toFixed(1);
        }
      }
    } catch {
      // fallback to benchmark values cleanly
    }

    const scriptVi =
      `Chào buổi sáng quý đối tác và anh chị chủ quán từ phòng thu ROAR Coffee Việt Nam. ` +
      `Hôm nay, ${todayVi}, giá cà phê nhân xô tại Đắk Lắk đang giao dịch quanh mốc ${dakLakPrice} đồng mỗi ký, ` +
      `khu vực Lâm Đồng ghi nhận khoảng ${lamDongPrice} đồng mỗi ký. ` +
      `Trên thị trường thế giới, sàn London Robusta giữ nhịp quanh ${londonPrice} đô la một tấn, ` +
      `trong khi sàn New York Arabica dao động ở vùng ${nyPrice} cent mỗi pound. ` +
      `Với biên độ thị trường hiện tại, các quán và chuỗi đại lý nên chốt kế hoạch rang đầu tuần hoặc khóa giá hợp đồng định kỳ tại ROAR để tối ưu giá vốn từng ly. ` +
      `Chúc anh chị một ngày pha chế thật bùng nổ năng lượng và đắt khách.`;

    const scriptEn =
      `Good morning from ROAR Coffee Vietnam Studio. ` +
      `In today's morning coffee briefing, Central Highlands green Robusta in Dak Lak is trading around ${dakLakPrice} Vietnam Dong per kilogram, ` +
      `with Lam Dong near ${lamDongPrice} Dong. Globally, ICE London Robusta stands around ${londonPrice} US dollars per metric ton, ` +
      `while New York Arabica hovers near ${nyPrice} cents per pound. ` +
      `For cafés and wholesale roasters, locking your weekly roast schedule early helps protect cup margins. Have a high-energy brewing day!`;

    res.json({
      ok: true,
      updatedDate: todayVi,
      headlineVi: `Bản tin Radio Giá Cà Phê Sáng · ${todayVi}`,
      metrics: { dakLakPrice, lamDongPrice, londonPrice, nyPrice },
      scriptVi,
      scriptEn,
    });
  });
}
