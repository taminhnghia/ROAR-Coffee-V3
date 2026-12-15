import type express from 'express';
import type Database from 'better-sqlite3';

interface CommunityCommerceRequest extends express.Request {
  authUser?: {
    userId: number;
    email: string;
    role: string;
  } | null;
}

interface RegisterCommunityCommerceDeps {
  app: express.Express;
  db: Database.Database;
  requireAuth: express.RequestHandler;
  createUserNotification: (
    userId: number,
    payload: {
      titleVi: string;
      titleEn: string;
      messageVi: string;
      messageEn: string;
      category: 'order' | 'promo' | 'loyalty' | 'event' | 'system';
      linkUrl?: string;
    }
  ) => void;
  scheduleSnapshotSync: (db: Database.Database) => void;
}

export interface PublicGroupBuyDrop {
  id: number;
  slug: string;
  title_vi: string;
  title_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  product_slug: string;
  roast_note_vi: string;
  roast_note_en: string;
  participants_count: number;
  tier1_target: number;
  tier1_discount: number;
  tier2_target: number;
  tier2_discount: number;
  ends_at: string;
  joinedByMe?: boolean;
}

export interface RoastDropOption {
  id: string;
  name_vi: string;
  name_en: string;
  origin_vi: string;
  origin_en: string;
  notes_vi: string;
  notes_en: string;
  product_slug: string;
  votes_count: number;
}

const VALID_CLUB_IDS = new Set(['phin_dam', 'pourover_espresso', 'horeca_b2b']);

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayDateKey(): string {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
}

function computeGroupBuyDiscount(count: number, t1Target: number, t1Disc: number, t2Target: number, t2Disc: number) {
  if (count >= t2Target) {
    return { discountPct: t2Disc, voucherCode: 'ROARGROUP20', freeship: true };
  }
  if (count >= t1Target) {
    return { discountPct: t1Disc, voucherCode: 'ROARGROUP10', freeship: false };
  }
  return { discountPct: 5, voucherCode: 'ROARGROUP5', freeship: false };
}

export function registerCommunityCommerceRoutes({
  app,
  db,
  requireAuth,
  createUserNotification,
  scheduleSnapshotSync,
}: RegisterCommunityCommerceDeps): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS community_public_group_buys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      subtitle_vi TEXT DEFAULT '',
      subtitle_en TEXT DEFAULT '',
      product_slug TEXT NOT NULL,
      roast_note_vi TEXT DEFAULT '',
      roast_note_en TEXT DEFAULT '',
      participants_count INTEGER NOT NULL DEFAULT 0,
      tier1_target INTEGER NOT NULL DEFAULT 5,
      tier1_discount INTEGER NOT NULL DEFAULT 10,
      tier2_target INTEGER NOT NULL DEFAULT 15,
      tier2_discount INTEGER NOT NULL DEFAULT 20,
      ends_at TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS community_public_group_buy_joins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_buy_id INTEGER NOT NULL,
      user_id INTEGER,
      client_key TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_roast_drop_options (
      id TEXT PRIMARY KEY,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      origin_vi TEXT NOT NULL,
      origin_en TEXT NOT NULL,
      notes_vi TEXT NOT NULL,
      notes_en TEXT NOT NULL,
      product_slug TEXT NOT NULL,
      votes_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS community_roast_drop_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      option_id TEXT NOT NULL,
      user_id INTEGER,
      client_key TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_daily_streaks (
      user_id INTEGER PRIMARY KEY,
      streak_count INTEGER NOT NULL DEFAULT 0,
      total_checkins INTEGER NOT NULL DEFAULT 0,
      last_checkin_date TEXT DEFAULT '',
      club_id TEXT DEFAULT 'phin_dam',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_recipe_creator_rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      author_user_id INTEGER NOT NULL,
      buyer_user_id INTEGER NOT NULL,
      reward_date TEXT NOT NULL,
      points_awarded INTEGER NOT NULL DEFAULT 20,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(post_id, buyer_user_id, reward_date)
    );
  `);

  // Ensure community promo codes exist in promotions table so checkout applies them seamlessly
  const communityVouchers = [
    ['ROARGROUP5', 'Gom đơn cộng đồng (mốc khởi động -5%)', 'Community Group Buy (-5%)', 'percent', 5, 150000],
    ['ROARGROUP10', 'Gom đơn cộng đồng đạt mốc 5 suất (-10%)', 'Community Group Buy Tier 1 (-10%)', 'percent', 10, 150000],
    ['ROARGROUP20', 'Gom đơn cộng đồng đạt mốc 15 suất (-20%)', 'Community Group Buy Tier 2 (-20%)', 'percent', 20, 150000],
    ['ROARDROP15', 'Ưu đãi đặt trước Mẻ Rang Bình Chọn (-15%)', 'Roast Drop Early-Bird (-15%)', 'percent', 15, 150000],
    ['ROARSTREAK15', 'Thưởng chuỗi Check-in 7 ngày Cộng đồng (-15%)', '7-Day Brew Streak Reward (-15%)', 'percent', 15, 150000],
    ['ROARHABIT10', 'Thưởng hoàn thành mốc 3 ngày chuẩn gu (-10%)', '3-Day Habit Milestone (-10%)', 'percent', 10, 150000],
    ['ROAR7DAY20', 'Thưởng hoàn thành Thử thách 7 Ngày Chuẩn Gu (-20%)', '7-Day Connoisseur Reward (-20%)', 'percent', 20, 200000],
    ['ROARRECIPE15', 'Ưu đãi Công Thức Pha Chế Cộng Đồng (-15%)', 'Community Recipe Special (-15%)', 'percent', 15, 150000],
  ] as const;

  try {
    const checkPromoStmt = db.prepare('SELECT id FROM promotions WHERE code = ?');
    const insertPromoStmt = db.prepare(`
      INSERT INTO promotions (
        code, title_vi, title_en, description_vi, description_en,
        promo_type, discount_type, discount_value, max_discount, min_order_value,
        eligible_category, start_date, end_date, usage_limit, used_count,
        per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
      ) VALUES (?, ?, ?, ?, ?, 'community', ?, ?, ?, ?, 'all', ?, ?, 5000, 0, 10, 0, 0, '', ?, ?, 1)
    `);
    const startDate = todayDateKey();
    const endDate = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
    for (const [code, titleVi, titleEn, dtype, dval, minOrder] of communityVouchers) {
      if (!checkPromoStmt.get(code)) {
        insertPromoStmt.run(
          code,
          titleVi,
          titleEn,
          titleVi,
          titleEn,
          dtype,
          dval,
          120000,
          minOrder,
          startDate,
          endDate,
          'Áp dụng cho đơn hàng cộng đồng ROAR COFFEE®.',
          'Applicable to ROAR COFFEE® community orders.'
        );
      }
    }
  } catch {
    // non-fatal if promotions schema differs
  }

  // Seed 3 live Fresh-Roast Public Group Buys if empty
  const gbCount = (db.prepare('SELECT COUNT(*) AS c FROM community_public_group_buys').get() as { c: number }).c;
  if (gbCount === 0) {
    const ends3d = new Date(Date.now() + 3 * 86400000).toISOString();
    const ends5d = new Date(Date.now() + 5 * 86400000).toISOString();
    const ends2d = new Date(Date.now() + 2 * 86400000).toISOString();
    const insGb = db.prepare(`
      INSERT INTO community_public_group_buys (
        slug, title_vi, title_en, subtitle_vi, subtitle_en, product_slug,
        roast_note_vi, roast_note_en, participants_count, tier1_target, tier1_discount,
        tier2_target, tier2_discount, ends_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insGb.run(
      'gom-don-robusta-honey',
      'Gom Đơn Mẻ Rang Robusta Honey Đắk Lắk (Xuất Xưởng Tuần Này)',
      'Fresh-Roast Dak Lak Robusta Honey Group Buy',
      'Đủ 5 người giảm 10% · Đủ 15 người giảm 20% + Freeship toàn quốc',
      '5 joins = 10% OFF · 15 joins = 20% OFF + Free Shipping',
      'robusta-house-blend',
      'Sô-cô-la đen · Mật ong rừng · Hậu ngọt sâu chuẩn Phin Việt',
      'Dark cacao · Wild honey · Deep syrupy Phin finish',
      11,
      5,
      10,
      15,
      20,
      ends2d
    );
    insGb.run(
      'gom-don-arabica-caudat',
      'Gom Đơn Mẻ Arabica Cầu Đất Washed 1.500m (Rang Sáng Pour-Over)',
      'Cau Dat Washed Arabica 1,500m Group Buy',
      'Mẻ micro-lot giới hạn cho team Pour-Over & Cold Brew thanh mát',
      'Limited micro-lot drop for Pour-Over & Cold Brew lovers',
      'arabica-selection',
      'Hoa nhài · Cam chín · Hậu thanh ngọt không gắt',
      'Jasmine blossom · Sweet citrus · Clean crisp finish',
      7,
      5,
      10,
      15,
      20,
      ends3d
    );
    insGb.run(
      'gom-don-espresso-gold',
      'Gom Đơn Combo Espresso Gold Crema Dày (Cho Nhà & Văn Phòng)',
      'ROAR Espresso Gold Office & Home Group Buy',
      'Cùng gom đơn nhận giá sỉ rang mộc chuẩn máy 9-Bar',
      'Unlock roastery wholesale tier for 9-Bar espresso lovers',
      'roar-espresso-gold',
      'Hạt dẻ rang · Caramel · Lớp crema hổ phách dày mịn',
      'Roasted hazelnut · Caramel · Velvet amber crema',
      15,
      5,
      10,
      15,
      20,
      ends5d
    );
  }

  // Seed 3 Roast Drop Poll options if empty
  const rdCount = (db.prepare('SELECT COUNT(*) AS c FROM community_roast_drop_options').get() as { c: number }).c;
  if (rdCount === 0) {
    const insRd = db.prepare(`
      INSERT INTO community_roast_drop_options (
        id, name_vi, name_en, origin_vi, origin_en, notes_vi, notes_en, product_slug, votes_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insRd.run(
      'drop-fine-robusta-honey',
      'Fine Robusta Honey S18 (Phiên Bản Giới Hạn)',
      'Fine Robusta Honey S18 (Limited Micro-Lot)',
      'Buôn Ma Thuột · 750m',
      'Buon Ma Thuot · 750m',
      'Cacao đậm · Caramel cháy · Kem béo mịn',
      'Rich cacao · Burnt caramel · Velvety body',
      'robusta-house-blend',
      164
    );
    insRd.run(
      'drop-arabica-caudat-natural',
      'Arabica Cầu Đất Natural Lên Men Yếm Khí',
      'Cau Dat Anaerobic Natural Arabica',
      'Cầu Đất, Đà Lạt · 1.550m',
      'Cau Dat, Da Lat · 1,550m',
      'Việt quất · Đào chín · Hậu trà mật ong',
      'Blueberry · Ripe peach · Honey tea finish',
      'arabica-selection',
      142
    );
    insRd.run(
      'drop-coldbrew-citrus',
      'ROAR Cold Brew Citrus Blend (Mẻ Mùa Hè)',
      'ROAR Summer Citrus Cold Brew Blend',
      'Lâm Đồng · Blend 70A/30R',
      'Lam Dong · 70A/30R Blend',
      'Vỏ cam vàng · Sô-cô-la sữa · Cực êm khi uống lạnh',
      'Sweet orange peel · Milk chocolate · Ultra-smooth iced',
      'signature-reserve',
      118
    );
  }

  // 1. GET Overview (Public Group Buys + Roast Drop Poll + Member Streak/Club)
  app.get('/api/community/commerce/overview', (req: CommunityCommerceRequest, res) => {
    const userId = req.authUser?.userId || null;
    const clientKey = String(req.headers['x-roar-client'] || req.ip || '').slice(0, 64);

    const groupBuysRaw = db
      .prepare('SELECT * FROM community_public_group_buys WHERE active = 1 ORDER BY id ASC')
      .all() as PublicGroupBuyDrop[];

    const joinedIds = new Set<number>();
    if (userId) {
      const rows = db
        .prepare('SELECT group_buy_id FROM community_public_group_buy_joins WHERE user_id = ?')
        .all(userId) as Array<{ group_buy_id: number }>;
      rows.forEach((r) => joinedIds.add(Number(r.group_buy_id)));
    } else if (clientKey) {
      const rows = db
        .prepare('SELECT group_buy_id FROM community_public_group_buy_joins WHERE client_key = ?')
        .all(clientKey) as Array<{ group_buy_id: number }>;
      rows.forEach((r) => joinedIds.add(Number(r.group_buy_id)));
    }

    const groupBuys = groupBuysRaw.map((g) => ({
      ...g,
      joinedByMe: joinedIds.has(g.id),
      ...computeGroupBuyDiscount(
        Number(g.participants_count || 0),
        Number(g.tier1_target || 5),
        Number(g.tier1_discount || 10),
        Number(g.tier2_target || 15),
        Number(g.tier2_discount || 20)
      ),
    }));

    const roastDropOptions = db
      .prepare('SELECT * FROM community_roast_drop_options ORDER BY votes_count DESC')
      .all() as RoastDropOption[];

    let myRoastVoteOptionId: string | null = null;
    if (userId) {
      const row = db
        .prepare('SELECT option_id FROM community_roast_drop_votes WHERE user_id = ? ORDER BY id DESC LIMIT 1')
        .get(userId) as { option_id: string } | undefined;
      myRoastVoteOptionId = row?.option_id || null;
    } else if (clientKey) {
      const row = db
        .prepare('SELECT option_id FROM community_roast_drop_votes WHERE client_key = ? ORDER BY id DESC LIMIT 1')
        .get(clientKey) as { option_id: string } | undefined;
      myRoastVoteOptionId = row?.option_id || null;
    }

    let streak = {
      streakCount: 0,
      totalCheckins: 0,
      checkedInToday: false,
      clubId: 'phin_dam',
      unlockedVoucher: null as string | null,
    };
    if (userId) {
      const sRow = db
        .prepare('SELECT * FROM community_daily_streaks WHERE user_id = ?')
        .get(userId) as any;
      if (sRow) {
        const today = todayDateKey();
        const yest = yesterdayDateKey();
        const activeStreak =
          sRow.last_checkin_date === today || sRow.last_checkin_date === yest ? Number(sRow.streak_count || 0) : 0;
        streak = {
          streakCount: activeStreak,
          totalCheckins: Number(sRow.total_checkins || 0),
          checkedInToday: sRow.last_checkin_date === today,
          clubId: String(sRow.club_id || 'phin_dam'),
          unlockedVoucher: activeStreak >= 7 ? 'ROARSTREAK15' : activeStreak >= 3 ? 'ROARHABIT10' : null,
        };
      }
    }

    res.json({
      groupBuys,
      roastDrop: {
        options: roastDropOptions,
        myVoteOptionId: myRoastVoteOptionId,
        earlyBirdVoucher: 'ROARDROP15',
      },
      streak,
    });
  });

  // 2. POST Join Public Fresh-Roast Group Buy
  app.post('/api/community/commerce/group-buys/:id/join', (req: CommunityCommerceRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Phòng gom đơn không hợp lệ.' });
      return;
    }
    const drop = db
      .prepare('SELECT * FROM community_public_group_buys WHERE id = ? AND active = 1')
      .get(id) as PublicGroupBuyDrop | undefined;
    if (!drop) {
      res.status(404).json({ error: 'Không tìm thấy phòng gom đơn.' });
      return;
    }

    const userId = req.authUser?.userId || null;
    const clientKey = String(req.headers['x-roar-client'] || req.ip || 'guest').slice(0, 64);

    const existing = userId
      ? db
          .prepare('SELECT id FROM community_public_group_buy_joins WHERE group_buy_id = ? AND user_id = ?')
          .get(id, userId)
      : db
          .prepare('SELECT id FROM community_public_group_buy_joins WHERE group_buy_id = ? AND client_key = ?')
          .get(id, clientKey);

    let nextCount = Number(drop.participants_count || 0);
    let newlyJoined = false;
    if (!existing) {
      db.prepare('INSERT INTO community_public_group_buy_joins (group_buy_id, user_id, client_key) VALUES (?, ?, ?)').run(
        id,
        userId,
        clientKey
      );
      nextCount += 1;
      db.prepare('UPDATE community_public_group_buys SET participants_count = ? WHERE id = ?').run(nextCount, id);
      newlyJoined = true;
      scheduleSnapshotSync(db);
    }

    const tierInfo = computeGroupBuyDiscount(
      nextCount,
      Number(drop.tier1_target || 5),
      Number(drop.tier1_discount || 10),
      Number(drop.tier2_target || 15),
      Number(drop.tier2_discount || 20)
    );

    res.json({
      ok: true,
      newlyJoined,
      participantsCount: nextCount,
      ...tierInfo,
    });
  });

  // 3. POST Vote in Limited Roast Drop Poll
  app.post('/api/community/commerce/roast-drop/vote', (req: CommunityCommerceRequest, res) => {
    const optionId = String(req.body?.optionId || '').trim();
    const opt = db
      .prepare('SELECT * FROM community_roast_drop_options WHERE id = ?')
      .get(optionId) as RoastDropOption | undefined;
    if (!opt) {
      res.status(400).json({ error: 'Lựa chọn mẻ rang không hợp lệ.' });
      return;
    }

    const userId = req.authUser?.userId || null;
    const clientKey = String(req.headers['x-roar-client'] || req.ip || 'guest').slice(0, 64);

    const existing = userId
      ? db.prepare('SELECT id, option_id FROM community_roast_drop_votes WHERE user_id = ? LIMIT 1').get(userId)
      : db.prepare('SELECT id, option_id FROM community_roast_drop_votes WHERE client_key = ? LIMIT 1').get(clientKey);

    let pointsAwarded = 0;
    if (!existing) {
      db.prepare('INSERT INTO community_roast_drop_votes (option_id, user_id, client_key) VALUES (?, ?, ?)').run(
        optionId,
        userId,
        clientKey
      );
      db.prepare('UPDATE community_roast_drop_options SET votes_count = votes_count + 1 WHERE id = ?').run(optionId);

      if (userId) {
        pointsAwarded = 15;
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
          VALUES (?, NULL, 'earn_available', ?, 'community_poll', ?, ?)
        `).run(
          userId,
          pointsAwarded,
          `Bình chọn Mẻ Rang Giới Hạn: ${opt.name_vi}`,
          `Voted in Limited Roast Drop: ${opt.name_en}`
        );
      }
      scheduleSnapshotSync(db);
    }

    const options = db
      .prepare('SELECT * FROM community_roast_drop_options ORDER BY votes_count DESC')
      .all() as RoastDropOption[];

    res.json({
      ok: true,
      alreadyVoted: Boolean(existing),
      myVoteOptionId: existing ? String((existing as any).option_id) : optionId,
      pointsAwarded,
      earlyBirdVoucher: 'ROARDROP15',
      options,
    });
  });

  // 4. POST Daily Brew Check-in & Taste Club Selection (Authenticated)
  app.post('/api/community/commerce/checkin', requireAuth, (req: CommunityCommerceRequest, res) => {
    const userId = req.authUser!.userId;
    const rawClub = String(req.body?.clubId || '').trim();
    const clubId = VALID_CLUB_IDS.has(rawClub) ? rawClub : undefined;
    const clubOnly = Boolean(req.body?.clubOnly);

    const existing = db
      .prepare('SELECT * FROM community_daily_streaks WHERE user_id = ?')
      .get(userId) as any;

    const today = todayDateKey();
    const yest = yesterdayDateKey();

    if (clubOnly && clubId) {
      if (!existing) {
        db.prepare(
          'INSERT INTO community_daily_streaks (user_id, streak_count, total_checkins, last_checkin_date, club_id) VALUES (?, 0, 0, \'\', ?)'
        ).run(userId, clubId);
      } else {
        db.prepare('UPDATE community_daily_streaks SET club_id = ?, updated_at = datetime(\'now\') WHERE user_id = ?').run(
          clubId,
          userId
        );
      }
      scheduleSnapshotSync(db);
      res.json({ ok: true, clubId, pointsAwarded: 0 });
      return;
    }

    if (existing && existing.last_checkin_date === today) {
      const sc = Number(existing.streak_count || 1);
      res.json({
        ok: true,
        alreadyCheckedIn: true,
        streakCount: sc,
        totalCheckins: Number(existing.total_checkins || 1),
        clubId: clubId || String(existing.club_id || 'phin_dam'),
        pointsAwarded: 0,
        unlockedVoucher: sc >= 7 ? 'ROARSTREAK15' : sc >= 3 ? 'ROARHABIT10' : null,
      });
      return;
    }

    const nextStreak = existing && existing.last_checkin_date === yest ? Number(existing.streak_count || 0) + 1 : 1;
    const nextTotal = Number(existing?.total_checkins || 0) + 1;
    const finalClub = clubId || String(existing?.club_id || 'phin_dam');
    const pointsAwarded = nextStreak >= 7 ? 35 : 15;

    if (!existing) {
      db.prepare(`
        INSERT INTO community_daily_streaks (user_id, streak_count, total_checkins, last_checkin_date, club_id)
        VALUES (?, ?, ?, ?, ?)
      `).run(userId, nextStreak, nextTotal, today, finalClub);
    } else {
      db.prepare(`
        UPDATE community_daily_streaks
        SET streak_count = ?, total_checkins = ?, last_checkin_date = ?, club_id = ?, updated_at = datetime('now')
        WHERE user_id = ?
      `).run(nextStreak, nextTotal, today, finalClub, userId);
    }

    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
      VALUES (?, NULL, 'earn_available', ?, 'community_checkin', ?, ?)
    `).run(
      userId,
      pointsAwarded,
      `Check-in ly cà phê Cộng đồng ROAR (Chuỗi ngày ${nextStreak})`,
      `ROAR Community Daily Brew Check-in (Day ${nextStreak} Streak)`
    );

    const unlockedVoucher = nextStreak >= 7 ? 'ROARSTREAK15' : nextStreak >= 3 ? 'ROARHABIT10' : null;
    if (nextStreak === 3 || nextStreak === 7) {
      createUserNotification(userId, {
        titleVi: nextStreak === 7 ? 'Chúc mừng đạt chuỗi 7 ngày Check-in ROAR!' : 'Đạt mốc 3 ngày Check-in Cộng đồng!',
        titleEn: nextStreak === 7 ? '7-Day ROAR Brew Streak Unlocked!' : '3-Day ROAR Brew Streak Unlocked!',
        messageVi:
          nextStreak === 7
            ? 'Bạn vừa mở khóa mã ROARSTREAK15 (-15% toàn bộ đơn rang mộc) & nhận +35 điểm thưởng!'
            : 'Bạn vừa mở khóa mã ROARHABIT10 (-10%) — giữ chuỗi đến ngày 7 để nhận mã -15%!',
        messageEn:
          nextStreak === 7
            ? 'You unlocked ROARSTREAK15 (15% OFF) and +35 ROAR points!'
            : 'You unlocked ROARHABIT10 (10% OFF) — reach Day 7 for 15% OFF!',
        category: 'loyalty',
        linkUrl: '/shop',
      });
    }

    scheduleSnapshotSync(db);
    res.json({
      ok: true,
      alreadyCheckedIn: false,
      streakCount: nextStreak,
      totalCheckins: nextTotal,
      clubId: finalClub,
      pointsAwarded,
      unlockedVoucher,
    });
  });

  // 5. POST Award Creator Points when another member shops a recipe from Brew Community Feed
  app.post('/api/community/commerce/posts/:id/creator-reward', requireAuth, (req: CommunityCommerceRequest, res) => {
    const postId = Number(req.params.id);
    const buyerUserId = req.authUser!.userId;
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Bài đăng không hợp lệ.' });
      return;
    }
    const post = db
      .prepare('SELECT id, user_id, author_name, product_name_vi FROM community_brew_posts WHERE id = ?')
      .get(postId) as { id: number; user_id: number | null; author_name: string; product_name_vi: string } | undefined;

    if (!post || !post.user_id || Number(post.user_id) === buyerUserId) {
      // Do not allow self-rewarding
      res.json({ ok: true, rewarded: false, pointsAwarded: 0 });
      return;
    }

    const authorId = Number(post.user_id);
    const today = todayDateKey();
    const exists = db
      .prepare(
        'SELECT id FROM community_recipe_creator_rewards WHERE post_id = ? AND buyer_user_id = ? AND reward_date = ?'
      )
      .get(postId, buyerUserId, today);

    if (exists) {
      res.json({ ok: true, rewarded: false, pointsAwarded: 0 });
      return;
    }

    const points = 20;
    db.prepare(`
      INSERT INTO community_recipe_creator_rewards (post_id, author_user_id, buyer_user_id, reward_date, points_awarded)
      VALUES (?, ?, ?, ?, ?)
    `).run(postId, authorId, buyerUserId, today, points);

    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
      VALUES (?, NULL, 'earn_available', ?, 'creator_recipe_reward', ?, ?)
    `).run(
      authorId,
      points,
      `Thưởng tác giả công thức: thành viên đã chọn mua "${post.product_name_vi || 'hạt ROAR'}" từ bài chia sẻ của bạn`,
      `Creator reward: a member shopped "${post.product_name_vi || 'ROAR beans'}" from your brew post`
    );

    createUserNotification(authorId, {
      titleVi: 'Bạn vừa nhận +20 điểm Thưởng Tác Giả!',
      titleEn: 'You earned +20 Creator Points!',
      messageVi: `Một thành viên Cộng đồng ROAR vừa thêm trọn bộ công thức "${post.product_name_vi || 'ROAR'}" từ bài chia sẻ của bạn vào giỏ hàng.`,
      messageEn: `A ROAR Community member just added "${post.product_name_vi || 'ROAR'}" to their cart from your brew recipe!`,
      category: 'loyalty',
      linkUrl: '/community',
    });

    scheduleSnapshotSync(db);
    res.json({ ok: true, rewarded: true, pointsAwarded: points, authorName: post.author_name });
  });
}
