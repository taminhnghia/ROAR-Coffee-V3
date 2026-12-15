import crypto from 'node:crypto';
import type express from 'express';
import type Database from 'better-sqlite3';
import type { AuthedRequest } from './auth';
import type { LogisticsZnsController } from './logisticsZnsRoutes';

export interface GrowthExpansionDeps {
  app: express.Express;
  db: Database.Database;
  requireOrdersPermission: express.RequestHandler;
  getLogisticsZnsCtrl: () => LogisticsZnsController | null;
  logAudit: (
    userId: number | null,
    email: string,
    action: string,
    targetType: string,
    targetId: string | number,
    details: Record<string, unknown>
  ) => void;
}

const VALID_EGIFT_AMOUNTS = [200000, 500000, 1000000, 2000000] as const;
const VALID_EGIFT_THEMES = ['emerald_gold', 'obsidian_noir', 'highland_terracotta', 'champagne_festive'] as const;

interface DefaultRoastSlot {
  slotCode: string;
  roastDayLabel: string;
  roastDateOffsetDays: number;
  productNameVi: string;
  productSlug: string;
  originRegion: string;
  roastProfile: string;
  tastingNotes: string;
  capacityKg: number;
  reservedKg: number;
  pricePerKgVnd: number;
}

const DEFAULT_ROAST_SLOTS: DefaultRoastSlot[] = [
  {
    slotCode: 'SLOT-T2-FINE-ROB',
    roastDayLabel: 'Thứ 2 · 08:30',
    roastDateOffsetDays: 1,
    productNameVi: 'Fine Robusta Honey Buôn Ma Thuột',
    productSlug: 'robusta-dak-lak-signature',
    originRegion: 'Đắk Lắk · 750m',
    roastProfile: 'Medium-Dark (Agtron 52) · Phin & Espresso',
    tastingNotes: 'Sô-cô-la đen, Hạt dẻ nướng, Crema dày',
    capacityKg: 60,
    reservedKg: 24,
    pricePerKgVnd: 265000,
  },
  {
    slotCode: 'SLOT-T4-CAUDAT-ARB',
    roastDayLabel: 'Thứ 4 · 09:00',
    roastDateOffsetDays: 3,
    productNameVi: 'Arabica Cầu Đất Washed (S18)',
    productSlug: 'arabica-cau-dat-da-lat',
    originRegion: 'Cầu Đất, Đà Lạt · 1,550m',
    roastProfile: 'Medium-Light (Agtron 64) · Pour-Over & Espresso',
    tastingNotes: 'Hoa cam, Mật ong rừng, Hậu vị ngọt thanh',
    capacityKg: 45,
    reservedKg: 29,
    pricePerKgVnd: 395000,
  },
  {
    slotCode: 'SLOT-T6-SIG-BLEND',
    roastDayLabel: 'Thứ 6 · 08:30',
    roastDateOffsetDays: 5,
    productNameVi: 'ROAR Signature Espresso Blend (70R/30A)',
    productSlug: 'espresso-house-blend',
    originRegion: 'Đắk Lắk × Lâm Đồng',
    roastProfile: 'Medium (Agtron 56) · Pha máy Quán Café',
    tastingNotes: 'Caramel, Cacao đắng nhẹ, Cân bằng body dày',
    capacityKg: 90,
    reservedKg: 42,
    pricePerKgVnd: 290000,
  },
  {
    slotCode: 'SLOT-T7-CULI-MICRO',
    roastDayLabel: 'Thứ 7 · 10:00',
    roastDateOffsetDays: 6,
    productNameVi: 'Culi Peaberry Honey Micro-Lot',
    productSlug: 'culi-peaberry-reserve',
    originRegion: 'Gia Lai · 900m',
    roastProfile: 'Medium (Agtron 58) · Phin truyền thống & Cold Brew',
    tastingNotes: 'Đậm đà, Mạch nha, Hương gỗ tuyết tùng',
    capacityKg: 30,
    reservedKg: 19,
    pricePerKgVnd: 325000,
  },
];

function computeFutureIsoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function registerGrowthExpansionRoutes({
  app,
  db,
  requireOrdersPermission,
  getLogisticsZnsCtrl,
  logAudit,
}: GrowthExpansionDeps): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roast_schedule_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_code TEXT NOT NULL UNIQUE,
      roast_day_label TEXT NOT NULL,
      roast_date TEXT NOT NULL,
      product_name_vi TEXT NOT NULL,
      product_slug TEXT NOT NULL DEFAULT '',
      origin_region TEXT NOT NULL DEFAULT '',
      roast_profile TEXT NOT NULL DEFAULT '',
      tasting_notes TEXT NOT NULL DEFAULT '',
      capacity_kg REAL NOT NULL DEFAULT 50,
      reserved_kg REAL NOT NULL DEFAULT 0,
      price_per_kg_vnd INTEGER NOT NULL DEFAULT 280000,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roast_preorders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      preorder_code TEXT NOT NULL UNIQUE,
      slot_id INTEGER NOT NULL,
      slot_code TEXT NOT NULL,
      product_name_vi TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      quantity_kg REAL NOT NULL DEFAULT 1,
      grind_option TEXT NOT NULL DEFAULT 'Nguyên hạt',
      total_vnd INTEGER NOT NULL DEFAULT 0,
      delivery_address TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'reserved',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (slot_id) REFERENCES roast_schedule_slots(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS digital_gift_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_code TEXT NOT NULL UNIQUE,
      initial_balance_vnd INTEGER NOT NULL,
      remaining_balance_vnd INTEGER NOT NULL,
      sender_name TEXT NOT NULL DEFAULT '',
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_contact TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      theme TEXT NOT NULL DEFAULT 'emerald_gold',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed default weekly roast schedule slots idempotently
  const seedSlot = db.prepare(`
    INSERT OR IGNORE INTO roast_schedule_slots (
      slot_code, roast_day_label, roast_date, product_name_vi, product_slug,
      origin_region, roast_profile, tasting_notes, capacity_kg, reserved_kg, price_per_kg_vnd
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of DEFAULT_ROAST_SLOTS) {
    seedSlot.run(
      s.slotCode,
      s.roastDayLabel,
      computeFutureIsoDate(s.roastDateOffsetDays),
      s.productNameVi,
      s.productSlug,
      s.originRegion,
      s.roastProfile,
      s.tastingNotes,
      s.capacityKg,
      s.reservedKg,
      s.pricePerKgVnd
    );
  }

  // ==================== 1. WEEKLY ROAST SCHEDULE & PRE-ORDER ====================

  app.get('/api/roast-schedule', (_req, res) => {
    const slots = db
      .prepare("SELECT * FROM roast_schedule_slots WHERE status != 'archived' ORDER BY roast_date ASC, id ASC")
      .all() as any[];

    res.json({
      ok: true,
      slots: slots.map((s) => ({
        ...s,
        remaining_kg: Math.max(0, Number((Number(s.capacity_kg) - Number(s.reserved_kg)).toFixed(1))),
        fill_percent: Math.min(100, Math.round((Number(s.reserved_kg) / Math.max(1, Number(s.capacity_kg))) * 100)),
      })),
    });
  });

  app.post('/api/roast-schedule/:id/preorder', (req, res) => {
    const slotId = Number(req.params.id);
    const body = req.body || {};
    const customerName = String(body.customerName || '').trim().slice(0, 100);
    const customerPhone = String(body.customerPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    const customerEmail = String(body.customerEmail || '').trim().slice(0, 120);
    const deliveryAddress = String(body.deliveryAddress || '').trim().slice(0, 240);
    const grindOption = String(body.grindOption || 'Nguyên hạt').trim().slice(0, 60);
    const notes = String(body.notes || '').trim().slice(0, 240);
    const quantityKg = Math.min(50, Math.max(0.5, Number(body.quantityKg || 1)));

    if (!customerName || !customerPhone) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại nhận mẻ rang.' });
      return;
    }

    const slot = db.prepare("SELECT * FROM roast_schedule_slots WHERE id = ? AND status = 'open'").get(slotId) as any;
    if (!slot) {
      res.status(404).json({ error: 'Mẻ rang không tồn tại hoặc đã đóng nhận đặt trước.' });
      return;
    }

    const remainingKg = Number(slot.capacity_kg) - Number(slot.reserved_kg);
    if (quantityKg > remainingKg) {
      res.status(409).json({
        error: `Mẻ rang chỉ còn ${Math.max(0, Number(remainingKg.toFixed(1)))} kg trống. Vui lòng giảm số lượng.`,
      });
      return;
    }

    const totalVnd = Math.round(Number(slot.price_per_kg_vnd) * quantityKg);
    const preorderCode = `RPO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const tx = db.transaction(() => {
      const updated = db
        .prepare(
          'UPDATE roast_schedule_slots SET reserved_kg = reserved_kg + ? WHERE id = ? AND (capacity_kg - reserved_kg) >= ?'
        )
        .run(quantityKg, slotId, quantityKg);
      if (updated.changes === 0) {
        throw new Error('INSUFFICIENT_CAPACITY');
      }

      db.prepare(`
        INSERT INTO roast_preorders (
          preorder_code, slot_id, slot_code, product_name_vi, customer_name, customer_phone,
          customer_email, quantity_kg, grind_option, total_vnd, delivery_address, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        preorderCode,
        slot.id,
        slot.slot_code,
        slot.product_name_vi,
        customerName,
        customerPhone,
        customerEmail,
        quantityKg,
        grindOption,
        totalVnd,
        deliveryAddress,
        notes
      );
    });

    try {
      tx();
    } catch (err: any) {
      if (err?.message === 'INSUFFICIENT_CAPACITY') {
        res.status(409).json({ error: 'Mẻ rang vừa kín suất. Vui lòng chọn mẻ kế tiếp.' });
        return;
      }
      throw err;
    }

    res.status(201).json({
      ok: true,
      preorder: {
        preorderCode,
        slotCode: slot.slot_code,
        roastDayLabel: slot.roast_day_label,
        roastDate: slot.roast_date,
        productNameVi: slot.product_name_vi,
        quantityKg,
        grindOption,
        totalVnd,
      },
    });
  });

  app.get('/api/admin/roast-schedule/overview', requireOrdersPermission, (_req, res) => {
    const slots = db.prepare('SELECT * FROM roast_schedule_slots ORDER BY roast_date ASC, id ASC').all();
    const preorders = db.prepare('SELECT * FROM roast_preorders ORDER BY id DESC LIMIT 100').all();
    res.json({ ok: true, slots, preorders });
  });

  app.patch('/api/admin/roast-schedule/preorders/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['reserved', 'roasting', 'shipped', 'completed', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Trạng thái không hợp lệ.' });
      return;
    }
    db.prepare('UPDATE roast_preorders SET status = ? WHERE id = ?').run(status, id);
    logAudit(req.authUser!.userId, req.authUser!.email, 'update_roast_preorder', 'roast_preorder', id, { status });
    res.json({ ok: true, id, status });
  });

  // ==================== 2. DIGITAL e-GIFT CARD STUDIO (ROAR-GC-XXXX-XXXX) ====================
  const giftCols = db.prepare('PRAGMA table_info(digital_gift_cards)').all() as Array<{ name: string }>;
  if (!giftCols.some((c) => c.name === 'voice_note_data')) {
    db.exec("ALTER TABLE digital_gift_cards ADD COLUMN voice_note_data TEXT NOT NULL DEFAULT ''");
  }
  if (!giftCols.some((c) => c.name === 'voice_duration_sec')) {
    db.exec('ALTER TABLE digital_gift_cards ADD COLUMN voice_duration_sec INTEGER NOT NULL DEFAULT 0');
  }

  const SAFE_AUDIO_DATA_URI_RE =
    /^data:audio\/(webm|ogg|mp4|mpeg|wav)(?:;codecs=[a-zA-Z0-9._-]+)?;base64,[A-Za-z0-9+/=]+$/;

  app.post('/api/gift/digital-cards/issue', (req, res) => {
    const body = req.body || {};
    const amountVnd = Number(body.amountVnd || 500000);
    if (!(VALID_EGIFT_AMOUNTS as readonly number[]).includes(amountVnd)) {
      res.status(400).json({ error: 'Mệnh giá thẻ quà tặng không hợp lệ (200k / 500k / 1tr / 2tr).' });
      return;
    }
    const senderName = String(body.senderName || '').trim().slice(0, 80);
    const recipientName = String(body.recipientName || '').trim().slice(0, 80);
    const recipientContact = String(body.recipientContact || '').trim().slice(0, 100);
    const message = String(body.message || '').trim().slice(0, 320);
    const theme = VALID_EGIFT_THEMES.includes(body.theme) ? body.theme : 'emerald_gold';

    let voiceNoteData = '';
    let voiceDurationSec = 0;
    if (typeof body.voiceNoteData === 'string' && body.voiceNoteData.trim()) {
      const trimmedAudio = body.voiceNoteData.trim();
      if (trimmedAudio.length > 480_000 || !SAFE_AUDIO_DATA_URI_RE.test(trimmedAudio)) {
        res.status(400).json({ error: 'Tệp ghi âm lời chúc không hợp lệ hoặc vượt quá 15 giây (~350KB).' });
        return;
      }
      voiceNoteData = trimmedAudio;
      voiceDurationSec = Math.min(25, Math.max(1, Math.round(Number(body.voiceDurationSec || 5))));
    }

    if (!senderName || !recipientName) {
      res.status(400).json({ error: 'Vui lòng nhập tên người tặng và người nhận.' });
      return;
    }

    const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
    const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
    const cardCode = `ROAR-GC-${partA}-${partB}`;

    db.prepare(`
      INSERT INTO digital_gift_cards (
        card_code, initial_balance_vnd, remaining_balance_vnd, sender_name,
        recipient_name, recipient_contact, message, theme, status, voice_note_data, voice_duration_sec
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(
      cardCode,
      amountVnd,
      amountVnd,
      senderName,
      recipientName,
      recipientContact,
      message,
      theme,
      voiceNoteData,
      voiceDurationSec
    );

    res.status(201).json({
      ok: true,
      card: {
        card_code: cardCode,
        initial_balance_vnd: amountVnd,
        remaining_balance_vnd: amountVnd,
        sender_name: senderName,
        recipient_name: recipientName,
        message,
        theme,
        status: 'active',
        voice_note_data: voiceNoteData,
        voice_duration_sec: voiceDurationSec,
      },
    });
  });

  // Used directly by CartCheckoutPage.tsx & Gift Card Balance Lookup
  app.post('/api/gift/digital-cards/lookup', (req, res) => {
    const cardCode = String(req.body?.cardCode || '').trim().toUpperCase().slice(0, 32);
    if (!cardCode) {
      res.status(400).json({ error: 'Vui lòng nhập mã thẻ quà tặng (ROAR-GC-XXXX-XXXX).' });
      return;
    }
    const row = db
      .prepare(`
        SELECT card_code, initial_balance_vnd, remaining_balance_vnd, sender_name,
               recipient_name, message, theme, status, voice_note_data, voice_duration_sec, created_at
        FROM digital_gift_cards
        WHERE card_code = ?
      `)
      .get(cardCode) as any;

    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy mã thẻ quà tặng này.' });
      return;
    }

    res.json({ ok: true, card: row });
  });

  // Atomic redemption deduction
  app.post('/api/gift/digital-cards/redeem', (req, res) => {
    const cardCode = String(req.body?.cardCode || '').trim().toUpperCase().slice(0, 32);
    const amountVnd = Math.max(0, Math.round(Number(req.body?.amountVnd || 0)));
    if (!cardCode || amountVnd <= 0) {
      res.status(400).json({ error: 'Mã thẻ hoặc số tiền sử dụng không hợp lệ.' });
      return;
    }

    const updated = db
      .prepare(`
        UPDATE digital_gift_cards
        SET remaining_balance_vnd = remaining_balance_vnd - ?,
            status = CASE WHEN remaining_balance_vnd - ? <= 0 THEN 'redeemed' ELSE 'active' END,
            updated_at = datetime('now')
        WHERE card_code = ? AND status = 'active' AND remaining_balance_vnd >= ?
      `)
      .run(amountVnd, amountVnd, cardCode, amountVnd);

    if (updated.changes === 0) {
      res.status(409).json({ error: 'Thẻ không đủ số dư hoặc đã hết hiệu lực.' });
      return;
    }

    const row = db
      .prepare('SELECT card_code, remaining_balance_vnd, status FROM digital_gift_cards WHERE card_code = ?')
      .get(cardCode);
    res.json({ ok: true, card: row });
  });

  // ==================== 3. ADMIN 1-CLICK BATCH NOTIFY WAITLIST ====================

  app.post('/api/admin/restock-alerts/notify-batch', requireOrdersPermission, async (req: AuthedRequest, res) => {
    const skuFilter = String(req.body?.sku || '').trim().slice(0, 80);
    const pendingRows = (
      skuFilter
        ? db.prepare("SELECT * FROM restock_alerts WHERE status = 'pending' AND sku = ? ORDER BY id ASC LIMIT 200").all(skuFilter)
        : db.prepare("SELECT * FROM restock_alerts WHERE status = 'pending' ORDER BY id ASC LIMIT 200").all()
    ) as any[];

    if (pendingRows.length === 0) {
      res.json({ ok: true, notifiedCount: 0, message: 'Không có khách chờ nào đang ở trạng thái pending.' });
      return;
    }

    const znsCtrl = getLogisticsZnsCtrl();
    const markStmt = db.prepare("UPDATE restock_alerts SET status = 'notified', notified_at = datetime('now') WHERE id = ?");

    let znsSentCount = 0;
    for (const row of pendingRows) {
      markStmt.run(row.id);
      if (znsCtrl && row.contact_phone) {
        try {
          await znsCtrl.dispatchOrderStatusZns({
            orderId: 0,
            orderNumber: `RESTOCK-${row.sku || row.id}`,
            orderStatus: 'Confirmed',
            customerName: row.product_name || 'Quý khách ROAR',
            customerPhone: row.contact_phone,
            totalVnd: 0,
            trackingCode: row.sku || '',
          });
          znsSentCount += 1;
        } catch {
          // continue batch even if individual ZNS log fails
        }
      }
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'BATCH_NOTIFY_RESTOCK_ALERTS', 'restock_alerts', skuFilter || 'ALL', {
      notifiedCount: pendingRows.length,
      znsSentCount,
    });

    res.json({
      ok: true,
      notifiedCount: pendingRows.length,
      znsSentCount,
    });
  });

  // ==================== 4. FRANCHISE APPLICATIONS & OFFICE CATERING ====================
  db.exec(`
    CREATE TABLE IF NOT EXISTS franchise_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_code TEXT NOT NULL UNIQUE,
      package_tier TEXT NOT NULL DEFAULT 'kiosk',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      expected_budget_vnd INTEGER NOT NULL DEFAULT 0,
      est_daily_cups INTEGER NOT NULL DEFAULT 150,
      est_payback_months REAL NOT NULL DEFAULT 6,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS office_catering_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_code TEXT NOT NULL UNIQUE,
      service_mode TEXT NOT NULL DEFAULT 'office_pantry',
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      headcount INTEGER NOT NULL DEFAULT 50,
      estimated_monthly_kg REAL NOT NULL DEFAULT 15,
      estimated_total_vnd INTEGER NOT NULL DEFAULT 0,
      event_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  app.post('/api/franchise/apply', (req, res) => {
    const b = req.body || {};
    const fullName = String(b.fullName || '').trim().slice(0, 100);
    const phone = String(b.phone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    if (!fullName || !phone) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại liên hệ.' });
      return;
    }
    const packageTier = ['cart', 'kiosk', 'standard'].includes(String(b.packageTier || ''))
      ? String(b.packageTier)
      : 'kiosk';
    const email = String(b.email || '').trim().slice(0, 120);
    const city = String(b.city || '').trim().slice(0, 80);
    const expectedBudgetVnd = Math.min(5000000000, Math.max(0, Math.round(Number(b.expectedBudgetVnd || 0))));
    const estDailyCups = Math.min(5000, Math.max(20, Math.round(Number(b.estDailyCups || 150))));
    const estPaybackMonths = Math.min(60, Math.max(1, Number(b.estPaybackMonths || 6)));
    const notes = String(b.notes || '').trim().slice(0, 350);
    const applicationCode = `FRN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    db.prepare(`
      INSERT INTO franchise_applications (
        application_code, package_tier, full_name, phone, email, city,
        expected_budget_vnd, est_daily_cups, est_payback_months, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      applicationCode,
      packageTier,
      fullName,
      phone,
      email,
      city,
      expectedBudgetVnd,
      estDailyCups,
      estPaybackMonths,
      notes
    );

    res.status(201).json({ ok: true, applicationCode });
  });

  app.post('/api/office-catering/inquire', (req, res) => {
    const b = req.body || {};
    const companyName = String(b.companyName || '').trim().slice(0, 120);
    const contactName = String(b.contactName || '').trim().slice(0, 100);
    const phone = String(b.phone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    if (!companyName || !contactName || !phone) {
      res.status(400).json({ error: 'Vui lòng nhập tên công ty, người liên hệ và số điện thoại.' });
      return;
    }
    const serviceMode = b.serviceMode === 'event_break' ? 'event_break' : 'office_pantry';
    const email = String(b.email || '').trim().slice(0, 120);
    const headcount = Math.min(5000, Math.max(10, Math.round(Number(b.headcount || 50))));
    const estimatedMonthlyKg = Math.min(2000, Math.max(1, Number(b.estimatedMonthlyKg || 15)));
    const estimatedTotalVnd = Math.min(2000000000, Math.max(0, Math.round(Number(b.estimatedTotalVnd || 0))));
    const eventDate = String(b.eventDate || '').trim().slice(0, 24);
    const notes = String(b.notes || '').trim().slice(0, 350);
    const inquiryCode = `OFC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    db.prepare(`
      INSERT INTO office_catering_inquiries (
        inquiry_code, service_mode, company_name, contact_name, phone, email,
        headcount, estimated_monthly_kg, estimated_total_vnd, event_date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      inquiryCode,
      serviceMode,
      companyName,
      contactName,
      phone,
      email,
      headcount,
      estimatedMonthlyKg,
      estimatedTotalVnd,
      eventDate,
      notes
    );

    res.status(201).json({ ok: true, inquiryCode });
  });

  app.get('/api/admin/expansion-leads', requireOrdersPermission, (_req, res) => {
    const franchiseApps = db.prepare('SELECT * FROM franchise_applications ORDER BY id DESC LIMIT 100').all();
    const cateringInquiries = db.prepare('SELECT * FROM office_catering_inquiries ORDER BY id DESC LIMIT 100').all();
    res.json({ ok: true, franchiseApps, cateringInquiries });
  });

  app.patch('/api/admin/franchise/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['new', 'consulting', 'site_survey', 'signed', 'archived'].includes(status)) {
      res.status(400).json({ error: 'Trạng thái hồ sơ không hợp lệ.' });
      return;
    }
    db.prepare('UPDATE franchise_applications SET status = ? WHERE id = ?').run(status, id);
    logAudit(req.authUser!.userId, req.authUser!.email, 'update_franchise_status', 'franchise_application', id, { status });
    res.json({ ok: true, id, status });
  });

  app.patch('/api/admin/office-catering/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['new', 'quoted', 'tasting', 'confirmed', 'completed', 'archived'].includes(status)) {
      res.status(400).json({ error: 'Trạng thái báo giá không hợp lệ.' });
      return;
    }
    db.prepare('UPDATE office_catering_inquiries SET status = ? WHERE id = ?').run(status, id);
    logAudit(req.authUser!.userId, req.authUser!.email, 'update_catering_status', 'office_catering_inquiry', id, { status });
    res.json({ ok: true, id, status });
  });
}
