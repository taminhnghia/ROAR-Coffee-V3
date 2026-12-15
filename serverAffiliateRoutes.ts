import type { Express, NextFunction, Response } from 'express';
import type { AuthedRequest } from './server/auth';

export interface AffiliateRoutesDeps {
  requireAuth: (req: AuthedRequest, res: Response, next: NextFunction) => void;
  createUserNotification: (
    userId: number | null | undefined,
    payload: {
      titleVi: string;
      titleEn: string;
      messageVi: string;
      messageEn: string;
      category: 'event' | 'loyalty' | 'order' | 'promo' | 'system';
      linkUrl?: string;
    }
  ) => void;
}

const AFFILIATE_COMMISSION_RATE = 0.08; // 8% commission into ROAR Wallet
const MAX_AFFILIATE_PRODUCTS = 24;
const DEFAULT_FAVORITE_SLUGS = ['roar-dam-bold', 'roar-espresso-gold', 'signature-reserve'];
const HANDLE_REGEX = /^[A-Z0-9_-]{3,24}$/;

function sanitizeHandle(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

function makeDefaultHandle(user: any): string {
  const fromMember = sanitizeHandle(user?.member_code || '');
  if (fromMember && HANDLE_REGEX.test(fromMember)) return fromMember;
  const fromName = sanitizeHandle(
    String(user?.full_name || 'ROAR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'D')
      .replace(/\s+/g, '')
  ).slice(0, 12);
  return `${fromName || 'ROAR'}${user?.id || 1}`;
}

export function initAffiliateTables(db: any) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS affiliate_shops (
      user_id INTEGER PRIMARY KEY,
      handle TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      motto TEXT DEFAULT '',
      brew_style TEXT DEFAULT 'Phin Truyền Thống',
      favorite_slugs_json TEXT DEFAULT '["roar-dam-bold","roar-espresso-gold","signature-reserve"]',
      notes_by_slug_json TEXT DEFAULT '{}',
      clicks INTEGER NOT NULL DEFAULT 0,
      orders_count INTEGER NOT NULL DEFAULT 0,
      pending_commission_vnd INTEGER NOT NULL DEFAULT 0,
      withdrawn_commission_vnd INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_affiliate_shops_handle ON affiliate_shops(handle);

    CREATE TABLE IF NOT EXISTS affiliate_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ambassador_user_id INTEGER NOT NULL,
      ambassador_handle TEXT NOT NULL,
      order_id INTEGER NOT NULL,
      order_number TEXT NOT NULL,
      buyer_label TEXT DEFAULT '',
      order_subtotal_vnd INTEGER NOT NULL DEFAULT 0,
      commission_vnd INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'credited',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(order_id)
    );
    CREATE INDEX IF NOT EXISTS idx_affiliate_orders_ambassador ON affiliate_orders(ambassador_user_id, id DESC);
  `);
}

function ensureUserAffiliateShop(db: any, userId: number) {
  const existing = db.prepare('SELECT * FROM affiliate_shops WHERE user_id = ?').get(userId) as any;
  if (existing) return existing;

  const user = db
    .prepare('SELECT id, full_name, member_code FROM users WHERE id = ?')
    .get(userId) as any;
  if (!user) return null;

  let handle = makeDefaultHandle(user);
  const conflict = db.prepare('SELECT user_id FROM affiliate_shops WHERE UPPER(handle) = ?').get(handle) as any;
  if (conflict && Number(conflict.user_id) !== userId) {
    handle = `${handle.slice(0, 18)}-${userId}`;
  }

  db.prepare(`
    INSERT INTO affiliate_shops (user_id, handle, display_name, motto, brew_style, favorite_slugs_json, notes_by_slug_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    handle,
    String(user.full_name || 'Đại Sứ ROAR').slice(0, 80),
    'Tuyển chọn 3 gu cà phê nguyên bản rang mới mỗi ngày từ Cao Nguyên Việt Nam.',
    'Phin Truyền Thống',
    JSON.stringify(DEFAULT_FAVORITE_SLUGS),
    JSON.stringify({})
  );

  return db.prepare('SELECT * FROM affiliate_shops WHERE user_id = ?').get(userId) as any;
}

function hydrateAffiliateProducts(db: any, slugs: string[]) {
  const cleanSlugs =
    Array.isArray(slugs) && slugs.length > 0
      ? Array.from(new Set(slugs.map((s) => String(s || '').trim()).filter(Boolean))).slice(0, MAX_AFFILIATE_PRODUCTS)
      : DEFAULT_FAVORITE_SLUGS;
  const placeholders = cleanSlugs.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT id, slug, sku, category, sub_category, name_vi, name_en,
              subtitle_vi, subtitle_en, description_vi, description_en,
              price_vnd, price_usd, image_key, tasting_notes_vi, tasting_notes_en, variants_json, pricing_tiers_json
       FROM products
       WHERE slug IN (${placeholders}) AND status = 'active'`
    )
    .all(...cleanSlugs) as any[];

  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  let ordered = cleanSlugs.map((s) => bySlug.get(s)).filter(Boolean);

  if (ordered.length === 0) {
    const fallback = db
      .prepare(
        `SELECT id, slug, sku, category, sub_category, name_vi, name_en,
                subtitle_vi, subtitle_en, description_vi, description_en,
                price_vnd, price_usd, image_key, tasting_notes_vi, tasting_notes_en, variants_json, pricing_tiers_json
         FROM products
         WHERE status = 'active' AND category IN ('roasted', 'roasted_beans', 'drip_bag', 'instant', 'nuts_snacks_cacao', 'pepper')
         ORDER BY featured DESC, id ASC LIMIT 6`
      )
      .all() as any[];
    for (const p of fallback) {
      if (ordered.length >= 3) break;
      if (!ordered.some((o) => o.slug === p.slug)) ordered.push(p);
    }
  }

  return ordered.map((p) => {
    let variants: any[] = [];
    let pricing_tiers: any[] = [];
    try {
      variants = p.variants_json ? JSON.parse(p.variants_json) : [];
    } catch {
      variants = [];
    }
    try {
      pricing_tiers = p.pricing_tiers_json ? JSON.parse(p.pricing_tiers_json) : [];
    } catch {
      pricing_tiers = [];
    }
    return {
      id: p.id,
      slug: p.slug,
      sku: p.sku,
      category: p.category,
      sub_category: p.sub_category,
      name_vi: p.name_vi,
      name_en: p.name_en,
      subtitle_vi: p.subtitle_vi || '',
      subtitle_en: p.subtitle_en || '',
      description_vi: p.description_vi || '',
      description_en: p.description_en || '',
      short_desc_vi: p.subtitle_vi || p.description_vi || '',
      short_desc_en: p.subtitle_en || p.description_en || '',
      price_vnd: Number(p.price_vnd || 0),
      price_usd: Number(p.price_usd || 0),
      image_key: p.image_key,
      tasting_notes_vi: p.tasting_notes_vi,
      tasting_notes_en: p.tasting_notes_en,
      variants,
      pricing_tiers,
    };
  });
}

function parseShopRecord(shop: any) {
  let favoriteSlugs: string[] = DEFAULT_FAVORITE_SLUGS;
  let notesBySlug: Record<string, string> = {};
  try {
    const parsed = JSON.parse(shop.favorite_slugs_json || '[]');
    if (Array.isArray(parsed) && parsed.length > 0) {
      favoriteSlugs = Array.from(new Set(parsed.map((s) => String(s)))).slice(0, MAX_AFFILIATE_PRODUCTS);
    }
  } catch {
    favoriteSlugs = DEFAULT_FAVORITE_SLUGS;
  }
  try {
    const parsedNotes = JSON.parse(shop.notes_by_slug_json || '{}');
    if (parsedNotes && typeof parsedNotes === 'object') {
      notesBySlug = parsedNotes;
    }
  } catch {
    notesBySlug = {};
  }
  return {
    handle: shop.handle,
    displayName: shop.display_name,
    motto: shop.motto || '',
    brewStyle: shop.brew_style || 'Phin Truyền Thống',
    favoriteSlugs,
    notesBySlug,
    clicks: Number(shop.clicks || 0),
    ordersCount: Number(shop.orders_count || 0),
    pendingCommissionVnd: Number(shop.pending_commission_vnd || 0),
    withdrawnCommissionVnd: Number(shop.withdrawn_commission_vnd || 0),
    commissionRatePct: Math.round(AFFILIATE_COMMISSION_RATE * 100),
    updatedAt: shop.updated_at,
  };
}

export function creditAffiliateOrderCommission(
  db: any,
  deps: Pick<AffiliateRoutesDeps, 'createUserNotification'>,
  params: {
    ambassadorCode?: string | null;
    orderId: number;
    orderNumber: string;
    buyerUserId?: number | null;
    buyerName?: string | null;
    eligibleSubtotalVnd: number;
  }
) {
  const cleanCode = sanitizeHandle(params.ambassadorCode || '');
  if (!cleanCode || !HANDLE_REGEX.test(cleanCode)) return;
  const eligible = Math.max(0, Math.round(Number(params.eligibleSubtotalVnd || 0)));
  if (eligible <= 0) return;

  const shop = db
    .prepare('SELECT user_id, handle, display_name FROM affiliate_shops WHERE UPPER(handle) = ? LIMIT 1')
    .get(cleanCode) as any;

  let ambassadorUserId: number | null = shop ? Number(shop.user_id) : null;
  let ambassadorHandle: string = shop ? String(shop.handle) : cleanCode;

  if (!ambassadorUserId) {
    const member = db
      .prepare('SELECT id, member_code FROM users WHERE UPPER(member_code) = ? LIMIT 1')
      .get(cleanCode) as any;
    if (!member) return;
    const createdShop = ensureUserAffiliateShop(db, Number(member.id));
    if (!createdShop) return;
    ambassadorUserId = Number(createdShop.user_id);
    ambassadorHandle = String(createdShop.handle);
  }

  // Prevent self-referral commission abuse
  if (params.buyerUserId && Number(params.buyerUserId) === ambassadorUserId) return;

  const commissionVnd = Math.max(5000, Math.round(eligible * AFFILIATE_COMMISSION_RATE));
  const maskedBuyer = String(params.buyerName || 'Khách hàng')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');

  const ins = db
    .prepare(`
      INSERT OR IGNORE INTO affiliate_orders (
        ambassador_user_id, ambassador_handle, order_id, order_number, buyer_label, order_subtotal_vnd, commission_vnd, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'credited')
    `)
    .run(
      ambassadorUserId,
      ambassadorHandle,
      params.orderId,
      params.orderNumber,
      maskedBuyer,
      eligible,
      commissionVnd
    );

  if (ins.changes === 1) {
    db.prepare(`
      UPDATE affiliate_shops
      SET orders_count = orders_count + 1,
          pending_commission_vnd = pending_commission_vnd + ?,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(commissionVnd, ambassadorUserId);

    deps.createUserNotification(ambassadorUserId, {
      titleVi: `Hoa hồng Đại Sứ +${commissionVnd.toLocaleString('vi-VN')}₫ từ đơn ${params.orderNumber}`,
      titleEn: `Ambassador Commission +${commissionVnd.toLocaleString('en-US')} VND from ${params.orderNumber}`,
      messageVi: `Khách ${maskedBuyer} vừa đặt đơn qua gian hàng Đại Sứ ROAR của bạn. Vào mục Đại Sứ ROAR để rút thẳng về Ví ROAR ngay!`,
      messageEn: `${maskedBuyer} just placed an order via your ROAR Ambassador Mini-Shop. Convert your commission directly into ROAR Wallet!`,
      category: 'loyalty',
      linkUrl: `/dai-su/${ambassadorHandle}`,
    });
  }
}

export function registerAffiliateRoutes(app: Express, db: any, deps: AffiliateRoutesDeps) {
  initAffiliateTables(db);

  // Authenticated Ambassador Studio profile + recent orders + wallet balance
  app.get('/api/affiliate/me', deps.requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.userId;
    const shop = ensureUserAffiliateShop(db, userId);
    if (!shop) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    const parsed = parseShopRecord(shop);
    const products = hydrateAffiliateProducts(db, parsed.favoriteSlugs);
    const recentOrders = db
      .prepare(
        `SELECT id, order_number, buyer_label, order_subtotal_vnd, commission_vnd, status, created_at
         FROM affiliate_orders
         WHERE ambassador_user_id = ?
         ORDER BY id DESC LIMIT 20`
      )
      .all(userId);
    const userRow = db
      .prepare('SELECT wallet_balance_vnd, member_code, full_name FROM users WHERE id = ?')
      .get(userId) as any;

    res.json({
      shop: parsed,
      products,
      recentOrders,
      walletBalanceVnd: Number(userRow?.wallet_balance_vnd || 0),
    });
  });

  // Update Ambassador Studio profile (handle, displayName, motto, brewStyle, Top 3 favorites, personal tasting notes)
  app.put('/api/affiliate/me', deps.requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.userId;
    const current = ensureUserAffiliateShop(db, userId);
    if (!current) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }

    const body = req.body || {};
    const requestedHandle = body.handle ? sanitizeHandle(body.handle) : current.handle;
    if (!HANDLE_REGEX.test(requestedHandle)) {
      res.status(400).json({
        error: 'Mã gian hàng chỉ gồm chữ cái không dấu, số, gạch ngang/dưới (3–24 ký tự).',
      });
      return;
    }

    const conflict = db
      .prepare('SELECT user_id FROM affiliate_shops WHERE UPPER(handle) = ? AND user_id != ?')
      .get(requestedHandle, userId) as any;
    if (conflict) {
      res.status(409).json({ error: 'Mã gian hàng này đã có Đại Sứ khác sử dụng. Vui lòng chọn mã khác.' });
      return;
    }

    const displayName = String(body.displayName || current.display_name || 'Đại Sứ ROAR').trim().slice(0, 64);
    const motto = String(body.motto ?? current.motto ?? '').trim().slice(0, 220);
    const brewStyle = String(body.brewStyle || current.brew_style || 'Phin Truyền Thống').trim().slice(0, 48);

    const rawSlugs: string[] = Array.isArray(body.favoriteSlugs)
      ? body.favoriteSlugs.map((s: unknown) => String(s || '').trim()).filter(Boolean).slice(0, MAX_AFFILIATE_PRODUCTS)
      : [];
    const favoriteSlugs: string[] =
      rawSlugs.length > 0 ? Array.from(new Set(rawSlugs)).slice(0, MAX_AFFILIATE_PRODUCTS) : DEFAULT_FAVORITE_SLUGS;

    const cleanNotes: Record<string, string> = {};
    if (body.notesBySlug && typeof body.notesBySlug === 'object' && !Array.isArray(body.notesBySlug)) {
      for (const slug of favoriteSlugs) {
        const val = (body.notesBySlug as Record<string, unknown>)[slug];
        if (typeof val === 'string' && val.trim()) {
          cleanNotes[slug] = val.trim().slice(0, 160);
        }
      }
    }

    db.prepare(`
      UPDATE affiliate_shops
      SET handle = ?, display_name = ?, motto = ?, brew_style = ?,
          favorite_slugs_json = ?, notes_by_slug_json = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `).run(
      requestedHandle,
      displayName,
      motto,
      brewStyle,
      JSON.stringify(favoriteSlugs),
      JSON.stringify(cleanNotes),
      userId
    );

    const updated = db.prepare('SELECT * FROM affiliate_shops WHERE user_id = ?').get(userId) as any;
    const parsed = parseShopRecord(updated);
    res.json({
      ok: true,
      shop: parsed,
      products: hydrateAffiliateProducts(db, parsed.favoriteSlugs),
    });
  });

  // Public Ambassador Mini-Shop Storefront (/dai-su/:code)
  app.get('/api/affiliate/shop/:code', (req, res: Response) => {
    const cleanCode = sanitizeHandle(req.params.code || '');
    if (!HANDLE_REGEX.test(cleanCode)) {
      res.status(400).json({ error: 'Mã gian hàng Đại Sứ không hợp lệ.' });
      return;
    }

    let shop = db
      .prepare('SELECT * FROM affiliate_shops WHERE UPPER(handle) = ? LIMIT 1')
      .get(cleanCode) as any;

    if (!shop) {
      const member = db
        .prepare('SELECT id FROM users WHERE UPPER(member_code) = ? LIMIT 1')
        .get(cleanCode) as any;
      if (member) {
        shop = ensureUserAffiliateShop(db, Number(member.id));
      }
    }

    if (!shop) {
      // Friendly flagship fallback for official ROAR showcase handles
      if (cleanCode === 'ROAROFFICIAL' || cleanCode === 'ROARCLUB' || cleanCode === 'ROARBARISTA') {
        const products = hydrateAffiliateProducts(db, DEFAULT_FAVORITE_SLUGS);
        res.json({
          shop: {
            handle: cleanCode,
            displayName: 'ROAR Master Roaster',
            motto: 'Bộ 3 gu cà phê nguyên bản bán chạy nhất xưởng rang ROAR — Rang mới mỗi sáng, giao nóng tận tay.',
            brewStyle: 'Phin & Espresso Thủ Công',
            favoriteSlugs: DEFAULT_FAVORITE_SLUGS,
            notesBySlug: {
              'roar-dam-bold': 'Đậm vị socola đen, hậu ngọt dài, cực hợp đá sữa hoặc đen đá buổi sáng.',
              'roar-espresso-gold': 'Crema dày mịn vàng óng, cân bằng hoàn hảo cho máy pha tại nhà & quán.',
              'signature-reserve': 'Tuyển chọn lô nhỏ Cầu Đất 1.500m, thơm hoa trắng & trái cây chín.',
            },
            clicks: 128,
            ordersCount: 19,
            commissionRatePct: Math.round(AFFILIATE_COMMISSION_RATE * 100),
          },
          products,
          voucherCode: 'ROARWELCOME10',
        });
        return;
      }
      res.status(404).json({ error: 'Không tìm thấy gian hàng Đại Sứ ROAR với mã này.' });
      return;
    }

    db.prepare("UPDATE affiliate_shops SET clicks = clicks + 1 WHERE user_id = ?").run(shop.user_id);
    const parsed = parseShopRecord({ ...shop, clicks: Number(shop.clicks || 0) + 1 });
    const products = hydrateAffiliateProducts(db, parsed.favoriteSlugs);

    res.json({
      shop: {
        handle: parsed.handle,
        displayName: parsed.displayName,
        motto: parsed.motto,
        brewStyle: parsed.brewStyle,
        favoriteSlugs: parsed.favoriteSlugs,
        notesBySlug: parsed.notesBySlug,
        clicks: parsed.clicks,
        ordersCount: parsed.ordersCount,
        commissionRatePct: parsed.commissionRatePct,
      },
      products,
      voucherCode: 'ROARWELCOME10',
    });
  });

  // Convert accumulated affiliate commission directly into ROAR Wallet (atomic transaction)
  app.post('/api/affiliate/convert-wallet', deps.requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.userId;
    const convertTx = db.transaction(() => {
      const shop = db.prepare('SELECT * FROM affiliate_shops WHERE user_id = ?').get(userId) as any;
      const pending = Number(shop?.pending_commission_vnd || 0);
      if (!shop || pending < 10000) {
        throw new Error('Hoa hồng khả dụng cần tối thiểu 10.000₫ để chuyển về Ví ROAR.');
      }

      db.prepare(`
        UPDATE affiliate_shops
        SET pending_commission_vnd = 0,
            withdrawn_commission_vnd = withdrawn_commission_vnd + ?,
            updated_at = datetime('now')
        WHERE user_id = ?
      `).run(pending, userId);

      db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(
        pending,
        userId
      );

      const refCode = `AMB-${shop.handle}-${Date.now().toString().slice(-5)}`;
      db.prepare(`
        INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
        VALUES (?, 'topup', ?, 0, 0, 0, ?, ?)
      `).run(
        userId,
        pending,
        `Chuyển hoa hồng Đại Sứ ROAR (${shop.handle}) về Ví ROAR`,
        refCode
      );

      const updatedUser = db
        .prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?')
        .get(userId) as any;

      return {
        transferredVnd: pending,
        walletBalanceVnd: Number(updatedUser?.wallet_balance_vnd || 0),
        handle: shop.handle,
      };
    });

    try {
      const result = convertTx();
      deps.createUserNotification(userId, {
        titleVi: `Đã chuyển +${result.transferredVnd.toLocaleString('vi-VN')}₫ hoa hồng vào Ví ROAR`,
        titleEn: `Transferred +${result.transferredVnd.toLocaleString('en-US')} VND commission to ROAR Wallet`,
        messageVi: `Số dư Ví ROAR mới của bạn là ${result.walletBalanceVnd.toLocaleString('vi-VN')}₫ — có thể dùng trừ thẳng khi đặt cà phê.`,
        messageEn: `Your updated ROAR Wallet balance is ${result.walletBalanceVnd.toLocaleString('en-US')} VND.`,
        category: 'loyalty',
        linkUrl: '/account?tab=wallet',
      });
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Không thể chuyển hoa hồng lúc này.' });
    }
  });
}
