import type { Express, Response, NextFunction } from 'express';
import crypto from 'crypto';
import type { AuthedRequest } from './server/auth.ts';
import {
  GROUP_SLASH_PRODUCTS,
  MASCOT_CARDS,
  REFERRAL_MILESTONE_TIERS,
  WEEKLY_FEATURED_GAMES,
  WEEKLY_TOURNAMENT_MILESTONES,
  WEEKLY_TOURNAMENT_PRIZES,
  getCurrentVietnamWeekWindow,
  pickWeightedMascotCard,
} from './src/lib/viralEngagementCatalog.ts';

export interface ViralRoutesDeps {
  requireAuth: (req: AuthedRequest, res: Response, next: NextFunction) => void;
  getVietnamDateStr: (offsetDays?: number) => string;
  getPointsSummary: (userId: number) => { available: number; pending: number; redeemed: number };
  syncUserTierInDb: (userId: number) => void;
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

function makeShortCode(prefix: string, len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return prefix ? `${prefix}-${out}` : out;
}

function maskDisplayName(name?: string | null): string {
  const clean = String(name || '').trim();
  if (!clean) return 'ROAR Member';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return `${parts[0].slice(0, 6)}***`;
  return `${parts[0]} ${parts[parts.length - 1][0]}***`;
}

export function initViralEngagementTables(db: any) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_share_bonuses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      bonus_date TEXT NOT NULL,
      game_key TEXT DEFAULT '',
      channel TEXT DEFAULT 'copy',
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_share_bonus_user_date ON game_share_bonuses(user_id, bonus_date);

    CREATE TABLE IF NOT EXISTS weekly_tournament_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_key TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      display_name TEXT NOT NULL,
      total_score INTEGER NOT NULL DEFAULT 0,
      best_game_key TEXT DEFAULT '',
      games_played INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(week_key, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_tournament_week_score ON weekly_tournament_scores(week_key, total_score DESC);

    CREATE TABLE IF NOT EXISTS weekly_tournament_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_key TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      milestone_pts INTEGER NOT NULL,
      voucher_code TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(week_key, user_id, milestone_pts)
    );

    CREATE TABLE IF NOT EXISTS mascot_card_inventory (
      user_id INTEGER NOT NULL,
      card_id TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(user_id, card_id)
    );

    CREATE TABLE IF NOT EXISTS mascot_blindbox_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      open_date TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'free_daily',
      card_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_blindbox_user_date ON mascot_blindbox_logs(user_id, open_date);

    CREATE TABLE IF NOT EXISTS mascot_card_gifts (
      token TEXT PRIMARY KEY,
      sender_user_id INTEGER NOT NULL,
      sender_name TEXT NOT NULL,
      card_id TEXT NOT NULL,
      claimed_by_user_id INTEGER,
      claimed_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mascot_set_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      voucher_code TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS streak_squads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      leader_user_id INTEGER NOT NULL,
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_streak_date TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS streak_squad_members (
      squad_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      joined_at TEXT DEFAULT (datetime('now')),
      last_checkin_date TEXT DEFAULT '',
      last_chest_claimed_streak INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(squad_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_slash_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      owner_user_id INTEGER NOT NULL,
      owner_name TEXT NOT NULL,
      product_slug TEXT NOT NULL,
      product_name_vi TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      base_price_vnd INTEGER NOT NULL,
      max_discount_vnd INTEGER NOT NULL,
      current_discount_vnd INTEGER NOT NULL DEFAULT 0,
      min_order_vnd INTEGER NOT NULL DEFAULT 150000,
      status TEXT NOT NULL DEFAULT 'active',
      voucher_code TEXT DEFAULT '',
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS group_slash_helpers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      helper_user_id INTEGER,
      helper_name TEXT NOT NULL,
      helper_key TEXT NOT NULL,
      slash_amount_vnd INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(session_id, helper_key)
    );

    CREATE TABLE IF NOT EXISTS referral_milestone_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      target_count INTEGER NOT NULL,
      voucher_code TEXT NOT NULL,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, target_count)
    );
  `);
}

export function recordWeeklyTournamentScore(
  db: any,
  userId: number,
  gameKey: string,
  rawScore: number
) {
  try {
    const { weekKey } = getCurrentVietnamWeekWindow();
    const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
      | { full_name?: string }
      | undefined;
    const displayName = maskDisplayName(userRow?.full_name);
    const featured = WEEKLY_FEATURED_GAMES.find((g) => g.gameKey === gameKey);
    const basePts = Math.max(40, Math.min(2500, Math.round(rawScore || 100)));
    const awarded = Math.round(basePts * (featured ? featured.bonusMultiplier : 1));

    db.prepare(`
      INSERT INTO weekly_tournament_scores (week_key, user_id, display_name, total_score, best_game_key, games_played, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, datetime('now'))
      ON CONFLICT(week_key, user_id) DO UPDATE SET
        display_name = excluded.display_name,
        total_score = weekly_tournament_scores.total_score + excluded.total_score,
        best_game_key = excluded.best_game_key,
        games_played = weekly_tournament_scores.games_played + 1,
        updated_at = datetime('now')
    `).run(weekKey, userId, displayName, awarded, gameKey);
  } catch {
    // Non-fatal tournament score hook
  }
}

export function getDailyShareBonusCount(db: any, userId: number, dateStr: string): number {
  try {
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM game_share_bonuses WHERE user_id = ? AND bonus_date = ?')
      .get(userId, dateStr) as { cnt: number } | undefined;
    return Number(row?.cnt || 0);
  } catch {
    return 0;
  }
}

function insertPersonalVoucher(
  db: any,
  opts: {
    code: string;
    titleVi: string;
    titleEn: string;
    descVi: string;
    descEn: string;
    discountType: 'fixed' | 'free_shipping' | 'percent';
    discountValue: number;
    minOrderValue: number;
    today: string;
  }
) {
  const endDateStr = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO promotions (
      code, title_vi, title_en, description_vi, description_en, promo_type, discount_type,
      discount_value, max_discount, min_order_value, eligible_category, start_date, end_date,
      usage_limit, used_count, per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, 'game_reward', ?, ?, ?, ?, 'all', ?, ?, 1, 0, 1, 0, 1, '', ?, ?, 1)
  `).run(
    opts.code,
    opts.titleVi,
    opts.titleEn,
    opts.descVi,
    opts.descEn,
    opts.discountType,
    opts.discountValue,
    opts.discountType === 'fixed' ? opts.discountValue : 0,
    opts.minOrderValue,
    opts.today,
    endDateStr,
    `Mã ưu đãi cá nhân ROAR COFFEE®. HSD tới ${endDateStr}.`,
    `Personal ROAR COFFEE® reward code. Valid until ${endDateStr}.`
  );
}

export function registerViralEngagementRoutes(app: Express, db: any, deps: ViralRoutesDeps) {
  initViralEngagementTables(db);
  const { requireAuth, getVietnamDateStr, getPointsSummary, syncUserTierInDb, createUserNotification } = deps;

  // =========================================================================
  // 1. SHARE-TO-UNLOCK EXTRA PLAY (+1 free play per share, max 2/day)
  // =========================================================================
  app.post('/api/games/share-bonus', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const today = getVietnamDateStr(0);
    const gameKey = String(req.body?.gameKey || req.body?.game_key || 'roartienlen').trim().slice(0, 40);
    const channel = String(req.body?.channel || 'copy').trim().slice(0, 24);

    try {
      const result = db.transaction(() => {
        const count = getDailyShareBonusCount(db, userId, today);
        if (count >= 2) {
          throw Object.assign(
            new Error('Bạn đã nhận tối đa +2 lượt chơi thưởng chia sẻ trong hôm nay rồi nhé!'),
            { status: 400, maxReached: true }
          );
        }
        db.prepare(
          'INSERT INTO game_share_bonuses (user_id, bonus_date, game_key, channel) VALUES (?, ?, ?, ?)'
        ).run(userId, today, gameKey, channel);

        const nextCount = count + 1;
        createUserNotification(userId, {
          titleVi: `Mở khóa +1 lượt chơi miễn phí (${nextCount}/2 hôm nay)!`,
          titleEn: `Unlocked +1 Free Play (${nextCount}/2 today)!`,
          messageVi: 'Cảm ơn bạn đã chia sẻ ROAR Game Hub cho bạn bè. Toàn bộ 59 trò chơi đã được cộng thêm +1 lượt miễn phí hôm nay!',
          messageEn: 'Thanks for sharing ROAR Game Hub! +1 extra free play is now active across all 59 games today.',
          category: 'event',
          linkUrl: '/play',
        });
        return {
          usedToday: nextCount,
          shareBonusToday: nextCount,
          remainingSharesToday: Math.max(0, 2 - nextCount),
        };
      })();

      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể nhận lượt chia sẻ.' });
    }
  });

  // =========================================================================
  // 2. WEEKLY TOURNAMENT LEADERBOARD & MILESTONES
  // =========================================================================
  app.get('/api/viral/tournament', (req: AuthedRequest, res) => {
    const win = getCurrentVietnamWeekWindow();
    const realRows = db
      .prepare(
        `SELECT user_id, display_name, total_score, best_game_key, games_played, updated_at
         FROM weekly_tournament_scores
         WHERE week_key = ?
         ORDER BY total_score DESC, updated_at ASC
         LIMIT 20`
      )
      .all(win.weekKey) as any[];

    let myScore = 0;
    let myGamesPlayed = 0;
    let myRank: number | null = null;
    let claimedMilestones: number[] = [];

    if (req.authUser) {
      const uid = req.authUser.userId;
      const mine = db
        .prepare('SELECT total_score, games_played FROM weekly_tournament_scores WHERE week_key = ? AND user_id = ?')
        .get(win.weekKey, uid) as { total_score: number; games_played: number } | undefined;
      myScore = Number(mine?.total_score || 0);
      myGamesPlayed = Number(mine?.games_played || 0);
      if (myScore > 0) {
        const higher = db
          .prepare('SELECT COUNT(*) as cnt FROM weekly_tournament_scores WHERE week_key = ? AND total_score > ?')
          .get(win.weekKey, myScore) as { cnt: number };
        myRank = Number(higher?.cnt || 0) + 1;
      }
      const claims = db
        .prepare('SELECT milestone_pts FROM weekly_tournament_claims WHERE week_key = ? AND user_id = ?')
        .all(win.weekKey, uid) as Array<{ milestone_pts: number }>;
      claimedMilestones = claims.map((c) => Number(c.milestone_pts));
    }

    const leaderboard = realRows.slice(0, 10).map((r, idx) => ({
      rank: idx + 1,
      displayName: r.display_name,
      totalScore: Number(r.total_score || 0),
      bestGameKey: r.best_game_key || 'roartienlen',
      gamesPlayed: Number(r.games_played || 0),
      isMe: req.authUser ? Number(r.user_id) === req.authUser.userId : false,
    }));

    res.json({
      weekKey: win.weekKey,
      endsAtIso: win.endsAtIso,
      remainingMs: win.remainingMs,
      featuredGames: WEEKLY_FEATURED_GAMES,
      prizes: WEEKLY_TOURNAMENT_PRIZES,
      milestones: WEEKLY_TOURNAMENT_MILESTONES,
      leaderboard,
      myScore,
      myGamesPlayed,
      myRank,
      claimedMilestones,
      totalParticipants: realRows.length,
    });
  });

  app.post('/api/viral/tournament/milestone', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const ptsTarget = Math.floor(Number(req.body?.milestonePts || 0));
    const spec = WEEKLY_TOURNAMENT_MILESTONES.find((m) => m.pts === ptsTarget);
    if (!spec) {
      res.status(400).json({ error: 'Mốc thưởng giải đấu không hợp lệ.' });
      return;
    }

    const win = getCurrentVietnamWeekWindow();
    const today = getVietnamDateStr(0);

    try {
      const out = db.transaction(() => {
        const mine = db
          .prepare('SELECT total_score FROM weekly_tournament_scores WHERE week_key = ? AND user_id = ?')
          .get(win.weekKey, userId) as { total_score: number } | undefined;
        const myScore = Number(mine?.total_score || 0);
        if (myScore < spec.pts) {
          throw Object.assign(
            new Error(`Cần tối thiểu ${spec.pts.toLocaleString('vi-VN')} điểm tuần để nhận mốc này (hiện có ${myScore.toLocaleString('vi-VN')}).`),
            { status: 400 }
          );
        }
        const already = db
          .prepare('SELECT id FROM weekly_tournament_claims WHERE week_key = ? AND user_id = ? AND milestone_pts = ?')
          .get(win.weekKey, userId, spec.pts);
        if (already) {
          throw Object.assign(new Error('Bạn đã nhận thưởng mốc giải đấu này trong tuần rồi!'), { status: 400 });
        }

        let voucherCode = '';
        if (spec.rewardType === 'points') {
          db.prepare(`
            INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
            VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
          `).run(
            userId,
            spec.rewardValue,
            `Thưởng Giải Đấu Tuần ${win.weekKey} (${spec.pts}đ): ${spec.labelVi}`,
            `Weekly Tournament ${win.weekKey} (${spec.pts} pts): ${spec.labelEn}`
          );
          syncUserTierInDb(userId);
        } else {
          voucherCode = makeShortCode('ROAR-TOUR', 6);
          insertPersonalVoucher(db, {
            code: voucherCode,
            titleVi: `[Giải Đấu Tuần ${win.weekKey}] ${spec.labelVi}`,
            titleEn: `[Weekly Tournament ${win.weekKey}] ${spec.labelEn}`,
            descVi: `Phần thưởng đạt mốc ${spec.pts.toLocaleString('vi-VN')} điểm Giải Đấu Tuần.`,
            descEn: `Reward for reaching ${spec.pts} Weekly Tournament points.`,
            discountType: spec.rewardType === 'free_shipping' ? 'free_shipping' : 'fixed',
            discountValue: spec.rewardValue,
            minOrderValue: spec.minOrderVnd,
            today,
          });
        }

        db.prepare(
          'INSERT INTO weekly_tournament_claims (week_key, user_id, milestone_pts, voucher_code) VALUES (?, ?, ?, ?)'
        ).run(win.weekKey, userId, spec.pts, voucherCode);

        createUserNotification(userId, {
          titleVi: `Nhận quà Giải Đấu Tuần: ${spec.labelVi}!`,
          titleEn: `Weekly Tournament Reward: ${spec.labelEn}!`,
          messageVi: voucherCode
            ? `Mã ưu đãi ${voucherCode} đã được kích hoạt sẵn cho bạn. Dùng ngay tại bước Thanh toán!`
            : `Đã cộng +${spec.rewardValue} điểm ROAR vào ví thành viên của bạn.`,
          messageEn: voucherCode
            ? `Voucher ${voucherCode} is now active for your next checkout!`
            : `+${spec.rewardValue} ROAR points credited to your balance.`,
          category: 'promo',
          linkUrl: voucherCode ? '/checkout' : '/account?tab=rewards',
        });

        return { voucherCode, reward: spec, points: getPointsSummary(userId) };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể nhận quà giải đấu.' });
    }
  });

  // =========================================================================
  // 3. BLIND-BOX 8 MASCOT COLLECTION ALBUM + GIFT DUPLICATE CARD
  // =========================================================================
  app.get('/api/viral/blindbox', (req: AuthedRequest, res) => {
    const today = getVietnamDateStr(0);
    const giftToken = String(req.query?.giftToken || '').trim().toUpperCase();
    const inventory: Record<string, number> = {};
    let freeOpenAvailable = true;
    let outgoingGifts: any[] = [];
    let completedSets = 0;
    let userPoints = 0;

    if (req.authUser) {
      const uid = req.authUser.userId;
      const rows = db
        .prepare('SELECT card_id, quantity FROM mascot_card_inventory WHERE user_id = ?')
        .all(uid) as Array<{ card_id: string; quantity: number }>;
      for (const r of rows) {
        inventory[r.card_id] = Number(r.quantity || 0);
      }
      const dailyRow = db
        .prepare(
          "SELECT COUNT(*) as cnt FROM mascot_blindbox_logs WHERE user_id = ? AND open_date = ? AND source = 'free_daily'"
        )
        .get(uid, today) as { cnt: number };
      freeOpenAvailable = Number(dailyRow?.cnt || 0) === 0;

      outgoingGifts = db
        .prepare(
          'SELECT token, card_id, claimed_by_user_id, claimed_at, created_at FROM mascot_card_gifts WHERE sender_user_id = ? ORDER BY created_at DESC LIMIT 10'
        )
        .all(uid);

      const setCnt = db
        .prepare('SELECT COUNT(*) as cnt FROM mascot_set_redemptions WHERE user_id = ?')
        .get(uid) as { cnt: number };
      completedSets = Number(setCnt?.cnt || 0);
      userPoints = getPointsSummary(uid).available;
    }

    let incomingGift: any = null;
    if (giftToken) {
      const gRow = db
        .prepare('SELECT token, sender_user_id, sender_name, card_id, claimed_by_user_id FROM mascot_card_gifts WHERE token = ?')
        .get(giftToken) as any;
      if (gRow && !gRow.claimed_by_user_id) {
        const cardMeta = MASCOT_CARDS.find((c) => c.id === gRow.card_id);
        incomingGift = {
          token: gRow.token,
          senderName: gRow.sender_name,
          cardId: gRow.card_id,
          card: cardMeta || null,
          isSelf: req.authUser ? Number(gRow.sender_user_id) === req.authUser.userId : false,
        };
      }
    }

    res.json({
      cards: MASCOT_CARDS,
      inventory,
      freeOpenAvailable,
      extraPackCostPts: 35,
      userPoints,
      outgoingGifts,
      completedSets,
      incomingGift,
    });
  });

  app.post('/api/viral/blindbox/open', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const today = getVietnamDateStr(0);
    const usePoints = Boolean(req.body?.usePoints);
    const PACK_COST = 35;

    try {
      const out = db.transaction(() => {
        const dailyRow = db
          .prepare(
            "SELECT COUNT(*) as cnt FROM mascot_blindbox_logs WHERE user_id = ? AND open_date = ? AND source = 'free_daily'"
          )
          .get(userId, today) as { cnt: number };
        const hasFree = Number(dailyRow?.cnt || 0) === 0;
        let source = 'free_daily';

        if (!hasFree) {
          if (!usePoints) {
            throw Object.assign(
              new Error('Bạn đã mở hộp mù miễn phí hôm nay. Dùng 35 điểm ROAR để mở thêm hộp mới nhé!'),
              { status: 400, needPoints: true }
            );
          }
          const pts = getPointsSummary(userId);
          if (pts.available < PACK_COST) {
            throw Object.assign(
              new Error(`Cần ${PACK_COST} điểm ROAR để mở thêm Hộp Mù (hiện có ${pts.available} điểm).`),
              { status: 400 }
            );
          }
          source = 'points_pack';
          db.prepare(`
            INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
            VALUES (?, NULL, 'redeem', ?, ?, ?)
          `).run(
            userId,
            -PACK_COST,
            `Đổi ${PACK_COST} điểm mở Hộp Mù 8 Linh Vật ROAR`,
            `Spent ${PACK_COST} pts to open ROAR Mascot Blind-Box`
          );
        }

        const card = pickWeightedMascotCard();
        const prevRow = db
          .prepare('SELECT quantity FROM mascot_card_inventory WHERE user_id = ? AND card_id = ?')
          .get(userId, card.id) as { quantity: number } | undefined;
        const isNewCard = !prevRow || Number(prevRow.quantity || 0) === 0;

        db.prepare(`
          INSERT INTO mascot_card_inventory (user_id, card_id, quantity, updated_at)
          VALUES (?, ?, 1, datetime('now'))
          ON CONFLICT(user_id, card_id) DO UPDATE SET
            quantity = mascot_card_inventory.quantity + 1,
            updated_at = datetime('now')
        `).run(userId, card.id);

        db.prepare(
          'INSERT INTO mascot_blindbox_logs (user_id, open_date, source, card_id) VALUES (?, ?, ?, ?)'
        ).run(userId, today, source, card.id);

        if (card.rarity === 'legendary' || card.rarity === 'rare') {
          createUserNotification(userId, {
            titleVi: `Mở trúng thẻ ${card.rarity === 'legendary' ? 'HUYỀN THOẠI' : 'HIẾM'}: ${card.nameVi}!`,
            titleEn: `Pulled ${card.rarity.toUpperCase()} Card: ${card.nameEn}!`,
            messageVi: `Bạn vừa thu thập ${card.nameVi} (${card.code}) trong Bộ Sưu Tập 8 Linh Vật ROAR.`,
            messageEn: `You just collected ${card.nameEn} (${card.code}) in the 8 Mascots Blind-Box Album.`,
            category: 'event',
            linkUrl: '/bo-suu-tap-linh-vat',
          });
        }

        return { card, isNewCard, source, points: getPointsSummary(userId) };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể mở Hộp Mù.' });
    }
  });

  app.post('/api/viral/blindbox/gift', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const cardId = String(req.body?.cardId || '').trim();
    const card = MASCOT_CARDS.find((c) => c.id === cardId);
    if (!card) {
      res.status(400).json({ error: 'Thẻ Linh Vật không hợp lệ.' });
      return;
    }

    try {
      const out = db.transaction(() => {
        const row = db
          .prepare('SELECT quantity FROM mascot_card_inventory WHERE user_id = ? AND card_id = ?')
          .get(userId, cardId) as { quantity: number } | undefined;
        if (!row || Number(row.quantity) < 2) {
          throw Object.assign(
            new Error('Bạn cần sở hữu ít nhất 2 bản của thẻ này mới có thể tặng thẻ dư cho bạn bè.'),
            { status: 400 }
          );
        }
        db.prepare(
          "UPDATE mascot_card_inventory SET quantity = quantity - 1, updated_at = datetime('now') WHERE user_id = ? AND card_id = ?"
        ).run(userId, cardId);

        const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
          | { full_name?: string }
          | undefined;
        const token = makeShortCode('CARD', 7);
        db.prepare(
          'INSERT INTO mascot_card_gifts (token, sender_user_id, sender_name, card_id) VALUES (?, ?, ?, ?)'
        ).run(token, userId, String(userRow?.full_name || 'Thành viên ROAR').trim(), cardId);

        return { token, card };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể tạo link tặng thẻ.' });
    }
  });

  app.post('/api/viral/blindbox/claim-gift', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const token = String(req.body?.token || '').trim().toUpperCase();
    if (!token) {
      res.status(400).json({ error: 'Thiếu mã quà tặng thẻ.' });
      return;
    }

    try {
      const out = db.transaction(() => {
        const gift = db.prepare('SELECT * FROM mascot_card_gifts WHERE token = ?').get(token) as any;
        if (!gift) throw Object.assign(new Error('Link tặng thẻ không tồn tại.'), { status: 404 });
        if (gift.claimed_by_user_id) {
          throw Object.assign(new Error('Thẻ Linh Vật này đã được nhận rồi.'), { status: 400 });
        }
        if (Number(gift.sender_user_id) === userId) {
          throw Object.assign(new Error('Bạn không thể tự nhận thẻ do chính mình gửi tặng.'), { status: 400 });
        }

        const card = MASCOT_CARDS.find((c) => c.id === gift.card_id);
        db.prepare(
          "UPDATE mascot_card_gifts SET claimed_by_user_id = ?, claimed_at = datetime('now') WHERE token = ? AND claimed_by_user_id IS NULL"
        ).run(userId, token);

        db.prepare(`
          INSERT INTO mascot_card_inventory (user_id, card_id, quantity, updated_at)
          VALUES (?, ?, 1, datetime('now'))
          ON CONFLICT(user_id, card_id) DO UPDATE SET
            quantity = mascot_card_inventory.quantity + 1,
            updated_at = datetime('now')
        `).run(userId, gift.card_id);

        // Reward sender +20 pts for sharing duplicate card
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', 20, ?, ?, datetime('now', '+365 days'))
        `).run(
          Number(gift.sender_user_id),
          `Thưởng chia sẻ thẻ Linh Vật "${card?.nameVi || gift.card_id}" cho bạn bè`,
          `Bonus for gifting Mascot Card "${card?.nameEn || gift.card_id}" to a friend`
        );
        syncUserTierInDb(Number(gift.sender_user_id));

        createUserNotification(Number(gift.sender_user_id), {
          titleVi: 'Bạn bè đã nhận thẻ Linh Vật của bạn: +20 điểm ROAR!',
          titleEn: 'Your friend claimed your Mascot Card: +20 ROAR pts!',
          messageVi: `Thẻ ${card?.nameVi || gift.card_id} đã về bộ sưu tập của bạn bè. Bạn nhận thưởng ngay +20 điểm ROAR!`,
          messageEn: `Card ${card?.nameEn || gift.card_id} was claimed. You earned +20 ROAR points!`,
          category: 'event',
          linkUrl: '/bo-suu-tap-linh-vat',
        });

        return { card, senderName: gift.sender_name };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể nhận thẻ.' });
    }
  });

  app.post('/api/viral/blindbox/redeem-set', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const today = getVietnamDateStr(0);

    try {
      const out = db.transaction(() => {
        const rows = db
          .prepare('SELECT card_id, quantity FROM mascot_card_inventory WHERE user_id = ?')
          .all(userId) as Array<{ card_id: string; quantity: number }>;
        const qtyMap = new Map(rows.map((r) => [r.card_id, Number(r.quantity || 0)]));
        for (const c of MASCOT_CARDS) {
          if ((qtyMap.get(c.id) || 0) < 1) {
            throw Object.assign(
              new Error(`Bạn cần thu thập đủ trọn bộ 8 Linh Vật (còn thiếu ${c.nameVi}) để đổi quà 150.000₫!`),
              { status: 400 }
            );
          }
        }
        for (const c of MASCOT_CARDS) {
          db.prepare(
            "UPDATE mascot_card_inventory SET quantity = quantity - 1, updated_at = datetime('now') WHERE user_id = ? AND card_id = ?"
          ).run(userId, c.id);
        }

        const voucherCode = makeShortCode('ROAR-SET8', 6);
        insertPersonalVoucher(db, {
          code: voucherCode,
          titleVi: '[Bộ 8 Linh Vật] Voucher 150.000₫ (Đổi Gói 250g)',
          titleEn: '[8 Mascots Full Set] 150,000₫ Voucher (250g Bag)',
          descVi: 'Phần thưởng hoàn thành Bộ Sưu Tập 8 Linh Vật ROAR.',
          descEn: 'Completed full 8 ROAR Mascots Blind-Box Album.',
          discountType: 'fixed',
          discountValue: 150000,
          minOrderValue: 180000,
          today,
        });

        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', 200, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          'Hoàn thành Bộ Sưu Tập 8 Linh Vật ROAR (+200 điểm)',
          'Completed 8 ROAR Mascots Collection (+200 pts)'
        );
        syncUserTierInDb(userId);

        db.prepare('INSERT INTO mascot_set_redemptions (user_id, voucher_code) VALUES (?, ?)').run(
          userId,
          voucherCode
        );

        createUserNotification(userId, {
          titleVi: 'Đổi thành công Quà Bộ 8 Linh Vật: Voucher 150K + 200 điểm!',
          titleEn: 'Redeemed 8 Mascots Set: 150K Voucher + 200 pts!',
          messageVi: `Mã ${voucherCode} giảm 150.000₫ cùng +200 điểm ROAR đã sẵn sàng trong tài khoản của bạn.`,
          messageEn: `Code ${voucherCode} (-150,000₫) and +200 ROAR points are ready in your account.`,
          category: 'promo',
          linkUrl: '/checkout',
        });

        return { voucherCode, pointsAwarded: 200, points: getPointsSummary(userId) };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể đổi bộ sưu tập.' });
    }
  });

  // =========================================================================
  // 4. SQUAD STREAK (3–5 MEMBERS, 7-DAY TEAM CHEST)
  // =========================================================================
  const buildSquadPayload = (squadId: number, today: string, viewerUserId?: number) => {
    const squad = db.prepare('SELECT * FROM streak_squads WHERE id = ?').get(squadId) as any;
    if (!squad) return null;
    const members = db
      .prepare('SELECT * FROM streak_squad_members WHERE squad_id = ? ORDER BY joined_at ASC')
      .all(squadId) as any[];
    const meRow = viewerUserId ? members.find((m) => Number(m.user_id) === viewerUserId) : null;
    const checkedInTodayCount = members.filter((m) => m.last_checkin_date === today).length;
    const currentStreak = Number(squad.streak_days || 0);
    const chestAvailable =
      Boolean(meRow) && currentStreak >= 7 && Number(meRow.last_chest_claimed_streak || 0) < Math.floor(currentStreak / 7) * 7;

    return {
      id: squad.id,
      code: squad.code,
      name: squad.name,
      streakDays: currentStreak,
      cycleProgress: currentStreak % 7 === 0 && currentStreak > 0 ? 7 : currentStreak % 7,
      checkedInTodayCount,
      maxMembers: 5,
      myCheckedInToday: meRow ? meRow.last_checkin_date === today : false,
      chestAvailable,
      members: members.map((m) => ({
        userId: Number(m.user_id),
        displayName: m.display_name,
        isLeader: Number(m.user_id) === Number(squad.leader_user_id),
        checkedInToday: m.last_checkin_date === today,
      })),
    };
  };

  app.get('/api/viral/squad', (req: AuthedRequest, res) => {
    const today = getVietnamDateStr(0);
    const inviteCode = String(req.query?.code || '').trim().toUpperCase();
    let mySquad = null;
    if (req.authUser) {
      const mem = db
        .prepare('SELECT squad_id FROM streak_squad_members WHERE user_id = ?')
        .get(req.authUser.userId) as { squad_id: number } | undefined;
      if (mem) {
        mySquad = buildSquadPayload(mem.squad_id, today, req.authUser.userId);
      }
    }
    let invitedSquad = null;
    if (inviteCode) {
      const found = db.prepare('SELECT id FROM streak_squads WHERE code = ?').get(inviteCode) as
        | { id: number }
        | undefined;
      if (found) {
        invitedSquad = buildSquadPayload(found.id, today, req.authUser?.userId);
      }
    }
    res.json({ mySquad, invitedSquad });
  });

  app.post('/api/viral/squad/create', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const rawName = String(req.body?.name || '').trim().slice(0, 42);
    const squadName = rawName || 'Đội Cà Phê Sáng ROAR';
    const today = getVietnamDateStr(0);

    try {
      const squad = db.transaction(() => {
        const existing = db
          .prepare('SELECT squad_id FROM streak_squad_members WHERE user_id = ?')
          .get(userId);
        if (existing) {
          throw Object.assign(new Error('Bạn đã tham gia một Tổ Đội Điểm Danh rồi!'), { status: 400 });
        }
        const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
          | { full_name?: string }
          | undefined;
        const code = makeShortCode('SQ', 5);
        const ins = db
          .prepare('INSERT INTO streak_squads (code, name, leader_user_id, streak_days, last_streak_date) VALUES (?, ?, ?, 0, ?)')
          .run(code, squadName, userId, '');
        const squadId = Number(ins.lastInsertRowid);
        db.prepare(
          'INSERT INTO streak_squad_members (squad_id, user_id, display_name) VALUES (?, ?, ?)'
        ).run(squadId, userId, String(userRow?.full_name || 'Đội trưởng ROAR').trim());
        return buildSquadPayload(squadId, today, userId);
      })();

      res.json({ ok: true, squad });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể tạo tổ đội.' });
    }
  });

  app.post('/api/viral/squad/join', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const code = String(req.body?.code || '').trim().toUpperCase();
    const today = getVietnamDateStr(0);
    if (!code) {
      res.status(400).json({ error: 'Vui lòng nhập mã tổ đội.' });
      return;
    }

    try {
      const squad = db.transaction(() => {
        const existing = db
          .prepare('SELECT squad_id FROM streak_squad_members WHERE user_id = ?')
          .get(userId);
        if (existing) {
          throw Object.assign(new Error('Bạn hiện đã thuộc một tổ đội khác.'), { status: 400 });
        }
        const target = db.prepare('SELECT * FROM streak_squads WHERE code = ?').get(code) as any;
        if (!target) {
          throw Object.assign(new Error('Không tìm thấy mã Tổ Đội này.'), { status: 404 });
        }
        const cntRow = db
          .prepare('SELECT COUNT(*) as cnt FROM streak_squad_members WHERE squad_id = ?')
          .get(target.id) as { cnt: number };
        if (Number(cntRow.cnt) >= 5) {
          throw Object.assign(new Error('Tổ đội này đã đủ 5/5 thành viên rồi!'), { status: 400 });
        }
        const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
          | { full_name?: string }
          | undefined;
        const memberName = String(userRow?.full_name || 'Thành viên ROAR').trim();
        db.prepare(
          'INSERT INTO streak_squad_members (squad_id, user_id, display_name) VALUES (?, ?, ?)'
        ).run(target.id, userId, memberName);

        createUserNotification(Number(target.leader_user_id), {
          titleVi: `${memberName} vừa gia nhập Tổ Đội "${target.name}"!`,
          titleEn: `${memberName} joined Squad "${target.name}"!`,
          messageVi: 'Cùng điểm danh đủ 7 ngày để mở khóa Rương Tổ Đội x2 (+100 điểm & Freeship cho cả nhóm).',
          messageEn: 'Check in together for 7 days to unlock the x2 Squad Chest (+100 pts & Freeship).',
          category: 'event',
          linkUrl: '/to-doi-diem-danh',
        });

        return buildSquadPayload(target.id, today, userId);
      })();

      res.json({ ok: true, squad });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể tham gia tổ đội.' });
    }
  });

  app.post('/api/viral/squad/checkin', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const today = getVietnamDateStr(0);
    const yesterday = getVietnamDateStr(-1);

    try {
      const out = db.transaction(() => {
        const mem = db
          .prepare('SELECT * FROM streak_squad_members WHERE user_id = ?')
          .get(userId) as any;
        if (!mem) {
          throw Object.assign(new Error('Bạn chưa tham gia Tổ Đội Điểm Danh nào.'), { status: 400 });
        }
        if (mem.last_checkin_date === today) {
          throw Object.assign(new Error('Hôm nay bạn đã điểm danh cùng tổ đội rồi!'), { status: 400 });
        }

        const squad = db.prepare('SELECT * FROM streak_squads WHERE id = ?').get(mem.squad_id) as any;
        db.prepare('UPDATE streak_squad_members SET last_checkin_date = ? WHERE user_id = ?').run(today, userId);

        let nextStreak = Number(squad.streak_days || 0);
        if (squad.last_streak_date !== today) {
          nextStreak = squad.last_streak_date === yesterday ? nextStreak + 1 : 1;
          db.prepare('UPDATE streak_squads SET streak_days = ?, last_streak_date = ? WHERE id = ?').run(
            nextStreak,
            today,
            squad.id
          );
        }

        const bonusPts = 15;
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          bonusPts,
          `Điểm danh Tổ Đội "${squad.name}" (Chuỗi ngày ${nextStreak})`,
          `Squad "${squad.name}" daily check-in (Day ${nextStreak})`
        );
        syncUserTierInDb(userId);

        createUserNotification(userId, {
          titleVi: `Điểm danh Tổ Đội thành công: +${bonusPts} điểm ROAR!`,
          titleEn: `Squad Check-in Complete: +${bonusPts} ROAR pts!`,
          messageVi: `Tổ đội "${squad.name}" đang giữ chuỗi ${nextStreak} ngày liên tiếp.`,
          messageEn: `Squad "${squad.name}" is on a ${nextStreak}-day streak!`,
          category: 'event',
          linkUrl: '/to-doi-diem-danh',
        });

        return {
          pointsAwarded: bonusPts,
          squad: buildSquadPayload(squad.id, today, userId),
          points: getPointsSummary(userId),
        };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể điểm danh tổ đội.' });
    }
  });

  app.post('/api/viral/squad/claim-chest', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const today = getVietnamDateStr(0);

    try {
      const out = db.transaction(() => {
        const mem = db
          .prepare('SELECT * FROM streak_squad_members WHERE user_id = ?')
          .get(userId) as any;
        if (!mem) throw Object.assign(new Error('Bạn chưa ở trong tổ đội nào.'), { status: 400 });
        const squad = db.prepare('SELECT * FROM streak_squads WHERE id = ?').get(mem.squad_id) as any;
        const streak = Number(squad?.streak_days || 0);
        const milestone = Math.floor(streak / 7) * 7;
        if (milestone < 7 || Number(mem.last_chest_claimed_streak || 0) >= milestone) {
          throw Object.assign(
            new Error('Cần duy trì chuỗi tổ đội đạt đủ 7 ngày để mở khóa Rương x2!'),
            { status: 400 }
          );
        }

        db.prepare('UPDATE streak_squad_members SET last_chest_claimed_streak = ? WHERE user_id = ?').run(
          milestone,
          userId
        );

        const voucherCode = makeShortCode('ROAR-SQ', 6);
        insertPersonalVoucher(db, {
          code: voucherCode,
          titleVi: `[Rương Tổ Đội ${milestone} Ngày] Mã Freeship`,
          titleEn: `[Squad ${milestone}-Day Chest] Free Shipping`,
          descVi: `Phần thưởng Rương Tổ Đội "${squad.name}" duy trì chuỗi ${milestone} ngày.`,
          descEn: `Squad "${squad.name}" ${milestone}-day streak reward.`,
          discountType: 'free_shipping',
          discountValue: 35000,
          minOrderValue: 120000,
          today,
        });

        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', 100, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          `Mở Rương Tổ Đội "${squad.name}" (${milestone} ngày): +100 điểm`,
          `Squad Chest "${squad.name}" (${milestone} days): +100 pts`
        );
        syncUserTierInDb(userId);

        createUserNotification(userId, {
          titleVi: `Mở Rương Tổ Đội ${milestone} Ngày: +100 điểm & Freeship!`,
          titleEn: `Opened ${milestone}-Day Squad Chest: +100 pts & Freeship!`,
          messageVi: `Mã Freeship ${voucherCode} cùng +100 điểm ROAR đã cộng thẳng vào tài khoản của bạn.`,
          messageEn: `Freeship code ${voucherCode} and +100 ROAR points added to your account.`,
          category: 'promo',
          linkUrl: '/checkout',
        });

        return {
          voucherCode,
          pointsAwarded: 100,
          squad: buildSquadPayload(squad.id, today, userId),
          points: getPointsSummary(userId),
        };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể mở rương tổ đội.' });
    }
  });

  // =========================================================================
  // 5. GROUP SLASH (CHÉM GIÁ TẬP THỂ)
  // =========================================================================
  const hydrateSlashSession = (row: any) => {
    if (!row) return null;
    const helpers = db
      .prepare('SELECT helper_name, slash_amount_vnd, created_at FROM group_slash_helpers WHERE session_id = ? ORDER BY id DESC LIMIT 20')
      .all(row.id) as any[];
    const spec = GROUP_SLASH_PRODUCTS.find((p) => p.slug === row.product_slug);
    return {
      code: row.code,
      ownerUserId: Number(row.owner_user_id),
      ownerName: row.owner_name,
      productSlug: row.product_slug,
      productNameVi: row.product_name_vi,
      productNameEn: row.product_name_en,
      imageKey: spec?.imageKey || 'product_robusta_house',
      basePriceVnd: Number(row.base_price_vnd),
      maxDiscountVnd: Number(row.max_discount_vnd),
      currentDiscountVnd: Number(row.current_discount_vnd),
      finalPriceVnd: Math.max(0, Number(row.base_price_vnd) - Number(row.current_discount_vnd)),
      minOrderVnd: Number(row.min_order_vnd || 150000),
      status: row.status,
      voucherCode: row.voucher_code || '',
      expiresAt: row.expires_at,
      helpersCount: helpers.length,
      helpers: helpers.map((h) => ({
        name: h.helper_name,
        amountVnd: Number(h.slash_amount_vnd),
        createdAt: h.created_at,
      })),
    };
  };

  const getActiveSlashProducts = () => {
    try {
      const row = db
        .prepare("SELECT value FROM site_settings WHERE key = 'slash_deal_products_json'")
        .get() as { value?: string } | undefined;
      if (row?.value) {
        const parsed = JSON.parse(row.value);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: any) => ({
            slug: String(item.slug || 'robusta-house-blend'),
            nameVi: String(item.nameVi || 'Cà phê ROAR'),
            nameEn: String(item.nameEn || item.nameVi || 'ROAR Coffee'),
            variantVi: String(item.variantVi || 'Rang Mộc Chuẩn ROAR'),
            variantEn: String(item.variantEn || 'ROAR Artisan Roast'),
            imageKey: String(item.imageKey || 'product_robusta_house'),
            basePriceVnd: Math.max(50000, Number(item.basePriceVnd || 250000)),
            maxDiscountVnd: Math.max(10000, Number(item.maxDiscountVnd || 50000)),
            minOrderVnd: Math.max(0, Number(item.minOrderVnd || 150000)),
          }));
        }
      }
    } catch {
      // fallback to default catalog
    }
    return GROUP_SLASH_PRODUCTS;
  };

  app.get('/api/viral/slash', (req: AuthedRequest, res) => {
    const code = String(req.query?.code || '').trim().toUpperCase();
    let mySessions: any[] = [];
    if (req.authUser) {
      const rows = db
        .prepare('SELECT * FROM group_slash_sessions WHERE owner_user_id = ? ORDER BY id DESC LIMIT 6')
        .all(req.authUser.userId) as any[];
      mySessions = rows.map(hydrateSlashSession);
    }
    let invitedSession: any = null;
    if (code) {
      const row = db.prepare('SELECT * FROM group_slash_sessions WHERE code = ?').get(code) as any;
      if (row) invitedSession = hydrateSlashSession(row);
    }
    res.json({
      products: getActiveSlashProducts(),
      mySessions,
      invitedSession,
    });
  });

  app.post('/api/viral/slash/start', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const slug = String(req.body?.productSlug || '').trim();
    const spec = getActiveSlashProducts().find((p: any) => p.slug === slug);
    if (!spec) {
      res.status(400).json({ error: 'Sản phẩm Chém Giá không hợp lệ.' });
      return;
    }

    try {
      const session = db.transaction(() => {
        const activeExisting = db
          .prepare(
            "SELECT * FROM group_slash_sessions WHERE owner_user_id = ? AND product_slug = ? AND status = 'active' AND expires_at > datetime('now')"
          )
          .get(userId, slug) as any;
        if (activeExisting) {
          return hydrateSlashSession(activeExisting);
        }
        const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
          | { full_name?: string }
          | undefined;
        const ownerName = String(userRow?.full_name || 'Thành viên ROAR').trim();
        const code = makeShortCode('SLASH', 6);
        const initialCut = 10000;
        const expiresAt = new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
        const ins = db
          .prepare(`
            INSERT INTO group_slash_sessions (
              code, owner_user_id, owner_name, product_slug, product_name_vi, product_name_en,
              base_price_vnd, max_discount_vnd, current_discount_vnd, min_order_vnd, status, expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
          `)
          .run(
            code,
            userId,
            ownerName,
            spec.slug,
            spec.nameVi,
            spec.nameEn,
            spec.basePriceVnd,
            spec.maxDiscountVnd,
            initialCut,
            spec.minOrderVnd,
            expiresAt
          );
        const created = db
          .prepare('SELECT * FROM group_slash_sessions WHERE id = ?')
          .get(Number(ins.lastInsertRowid));
        return hydrateSlashSession(created);
      })();

      res.json({ ok: true, session });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể khởi tạo phiên Chém Giá.' });
    }
  });

  app.post('/api/viral/slash/help', (req: AuthedRequest, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const guestName = String(req.body?.helperName || '').trim().slice(0, 40);
    const clientFingerprint = String(req.body?.fingerprint || '').trim().slice(0, 48);
    if (!code) {
      res.status(400).json({ error: 'Thiếu mã phiên Chém Giá.' });
      return;
    }

    try {
      const out = db.transaction(() => {
        const row = db.prepare('SELECT * FROM group_slash_sessions WHERE code = ?').get(code) as any;
        if (!row) throw Object.assign(new Error('Không tìm thấy phiên Chém Giá này.'), { status: 404 });
        if (row.status !== 'active') {
          throw Object.assign(new Error('Phiên Chém Giá này đã chốt mã giảm giá rồi.'), { status: 400 });
        }
        if (req.authUser && Number(row.owner_user_id) === req.authUser.userId) {
          throw Object.assign(
            new Error('Hãy gửi link này cho bạn bè bấm Chém Giá hộ — bạn không thể tự chém phiên của mình!'),
            { status: 400 }
          );
        }
        const remaining = Math.max(0, Number(row.max_discount_vnd) - Number(row.current_discount_vnd));
        if (remaining <= 0) {
          throw Object.assign(new Error('Sản phẩm này đã được chém chạm mức giảm tối đa rồi!'), { status: 400 });
        }

        let helperName = guestName || 'Bạn bè ROAR';
        let helperKey = clientFingerprint ? `fp:${clientFingerprint}` : `ip:${String(req.ip || 'guest')}`;
        let helperUserId: number | null = null;

        if (req.authUser) {
          helperUserId = req.authUser.userId;
          helperKey = `uid:${req.authUser.userId}`;
          const uRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(helperUserId) as
            | { full_name?: string }
            | undefined;
          helperName = String(uRow?.full_name || helperName).trim();
        }

        const dup = db
          .prepare('SELECT id FROM group_slash_helpers WHERE session_id = ? AND helper_key = ?')
          .get(row.id, helperKey);
        if (dup) {
          throw Object.assign(new Error('Bạn đã bấm chém giá hộ phiên này rồi nhé!'), { status: 400 });
        }

        const randomCut = (8 + Math.floor(Math.random() * 7)) * 1000; // 8.000đ - 14.000đ
        const actualCut = Math.min(remaining, randomCut);
        const nextDiscount = Number(row.current_discount_vnd) + actualCut;

        db.prepare(
          'INSERT INTO group_slash_helpers (session_id, helper_user_id, helper_name, helper_key, slash_amount_vnd) VALUES (?, ?, ?, ?, ?)'
        ).run(row.id, helperUserId, helperName, helperKey, actualCut);

        db.prepare('UPDATE group_slash_sessions SET current_discount_vnd = ? WHERE id = ?').run(
          nextDiscount,
          row.id
        );

        let helperBonusPts = 0;
        if (helperUserId) {
          helperBonusPts = 15;
          db.prepare(`
            INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
            VALUES (?, NULL, 'earn_available', 15, ?, ?, datetime('now', '+365 days'))
          `).run(
            helperUserId,
            `Thưởng bấm Chém Giá hộ ${row.owner_name} (-${actualCut.toLocaleString('vi-VN')}₫)`,
            `Bonus for slashing price for ${row.owner_name}`
          );
          syncUserTierInDb(helperUserId);
        }

        createUserNotification(Number(row.owner_user_id), {
          titleVi: `${helperName} vừa chém giảm -${actualCut.toLocaleString('vi-VN')}₫ cho bạn!`,
          titleEn: `${helperName} slashed -${actualCut.toLocaleString('en-US')}₫ for you!`,
          messageVi: `Tổng giảm hiện tại cho ${row.product_name_vi}: -${nextDiscount.toLocaleString('vi-VN')}₫ / -${Number(row.max_discount_vnd).toLocaleString('vi-VN')}₫.`,
          messageEn: `Total slash on ${row.product_name_en}: -${nextDiscount.toLocaleString('en-US')}₫.`,
          category: 'event',
          linkUrl: `/chem-gia-tap-the?slash=${row.code}`,
        });

        const updated = db.prepare('SELECT * FROM group_slash_sessions WHERE id = ?').get(row.id);
        return { slashAmountVnd: actualCut, helperBonusPts, session: hydrateSlashSession(updated) };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể chém giá.' });
    }
  });

  app.post('/api/viral/slash/lock', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const code = String(req.body?.code || '').trim().toUpperCase();
    const today = getVietnamDateStr(0);

    try {
      const out = db.transaction(() => {
        const row = db
          .prepare('SELECT * FROM group_slash_sessions WHERE code = ? AND owner_user_id = ?')
          .get(code, userId) as any;
        if (!row) throw Object.assign(new Error('Không tìm thấy phiên Chém Giá của bạn.'), { status: 404 });
        if (row.status === 'locked' && row.voucher_code) {
          return { voucherCode: row.voucher_code, session: hydrateSlashSession(row) };
        }
        const helpersCnt = db
          .prepare('SELECT COUNT(*) as cnt FROM group_slash_helpers WHERE session_id = ?')
          .get(row.id) as { cnt: number };
        if (Number(helpersCnt.cnt) < 1) {
          throw Object.assign(
            new Error('Cần ít nhất 1 người bạn bấm chém giá hộ trước khi chốt mã giảm giá!'),
            { status: 400 }
          );
        }

        const voucherCode = makeShortCode('ROAR-SL', 6);
        const disc = Number(row.current_discount_vnd || 10000);
        insertPersonalVoucher(db, {
          code: voucherCode,
          titleVi: `[Chém Giá] Giảm ${disc.toLocaleString('vi-VN')}₫ · ${row.product_name_vi}`,
          titleEn: `[Group Slash] -${disc.toLocaleString('en-US')}₫ · ${row.product_name_en}`,
          descVi: `Mã giảm giá từ thử thách Chém Giá Tập Thể (${helpersCnt.cnt} người bạn tiếp sức).`,
          descEn: `Discount code from Group Slash challenge (${helpersCnt.cnt} friends slashed).`,
          discountType: 'fixed',
          discountValue: disc,
          minOrderValue: Number(row.min_order_vnd || 150000),
          today,
        });

        db.prepare("UPDATE group_slash_sessions SET status = 'locked', voucher_code = ? WHERE id = ?").run(
          voucherCode,
          row.id
        );

        createUserNotification(userId, {
          titleVi: `Chốt mã Chém Giá thành công: ${voucherCode} (-${disc.toLocaleString('vi-VN')}₫)!`,
          titleEn: `Group Slash Voucher Locked: ${voucherCode} (-${disc.toLocaleString('en-US')}₫)!`,
          messageVi: `Áp dụng ngay mã ${voucherCode} tại trang Thanh toán để mua ${row.product_name_vi} với giá hời nhất.`,
          messageEn: `Use ${voucherCode} at Checkout to redeem your slashed discount on ${row.product_name_en}.`,
          category: 'promo',
          linkUrl: '/checkout',
        });

        const updated = db.prepare('SELECT * FROM group_slash_sessions WHERE id = ?').get(row.id);
        return { voucherCode, session: hydrateSlashSession(updated) };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể chốt mã Chém Giá.' });
    }
  });

  // =========================================================================
  // 6. REFERRAL MILESTONE BAR (REAL F1 COUNT + CLAIMABLE REWARDS)
  // =========================================================================
  app.get('/api/viral/referral-milestones', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const f1Row = db
      .prepare('SELECT COUNT(*) as cnt FROM referrals WHERE referrer_user_id = ?')
      .get(userId) as { cnt: number } | undefined;
    const f1Count = Number(f1Row?.cnt || 0);
    const claims = db
      .prepare('SELECT target_count, voucher_code, points_awarded, created_at FROM referral_milestone_claims WHERE user_id = ?')
      .all(userId) as Array<{ target_count: number; voucher_code: string; points_awarded: number; created_at: string }>;

    res.json({
      f1Count,
      tiers: REFERRAL_MILESTONE_TIERS,
      claims: claims.map((c) => ({
        target: Number(c.target_count),
        voucherCode: c.voucher_code,
        pointsAwarded: Number(c.points_awarded),
        createdAt: c.created_at,
      })),
    });
  });

  app.post('/api/viral/referral-milestones/claim', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const target = Math.floor(Number(req.body?.target || 0));
    const tier = REFERRAL_MILESTONE_TIERS.find((t) => t.target === target);
    if (!tier) {
      res.status(400).json({ error: 'Cột mốc giới thiệu không hợp lệ.' });
      return;
    }
    const today = getVietnamDateStr(0);

    try {
      const out = db.transaction(() => {
        const f1Row = db
          .prepare('SELECT COUNT(*) as cnt FROM referrals WHERE referrer_user_id = ?')
          .get(userId) as { cnt: number } | undefined;
        const f1Count = Number(f1Row?.cnt || 0);
        if (f1Count < tier.target) {
          throw Object.assign(
            new Error(`Cần mời đủ ${tier.target} thành viên F1 để mở quà cột mốc này (hiện có ${f1Count}/${tier.target}).`),
            { status: 400 }
          );
        }
        const already = db
          .prepare('SELECT id FROM referral_milestone_claims WHERE user_id = ? AND target_count = ?')
          .get(userId, tier.target);
        if (already) {
          throw Object.assign(new Error('Bạn đã nhận quà cột mốc giới thiệu này rồi!'), { status: 400 });
        }

        const voucherCode = makeShortCode(`ROAR-M${tier.target}`, 5);
        insertPersonalVoucher(db, {
          code: voucherCode,
          titleVi: `[Cột Mốc ${tier.target} Bạn F1] ${tier.labelVi}`,
          titleEn: `[${tier.target} F1 Milestone] ${tier.labelEn}`,
          descVi: tier.descVi,
          descEn: tier.descEn,
          discountType: tier.voucherType,
          discountValue: tier.voucherValue,
          minOrderValue: tier.minOrderVnd,
          today,
        });

        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          tier.points,
          `Thưởng Cột Mốc Mời ${tier.target} Bạn F1 (+${tier.points} điểm)`,
          `Referral Milestone (${tier.target} F1 Friends): +${tier.points} pts`
        );
        syncUserTierInDb(userId);

        db.prepare(
          'INSERT INTO referral_milestone_claims (user_id, target_count, voucher_code, points_awarded) VALUES (?, ?, ?, ?)'
        ).run(userId, tier.target, voucherCode, tier.points);

        createUserNotification(userId, {
          titleVi: `Mở khóa Cột Mốc ${tier.target} Bạn F1: ${tier.labelVi}!`,
          titleEn: `Unlocked ${tier.target} F1 Milestone: ${tier.labelEn}!`,
          messageVi: `Mã ${voucherCode} cùng +${tier.points} điểm ROAR đã được lưu sẵn vào tài khoản của bạn.`,
          messageEn: `Voucher ${voucherCode} and +${tier.points} ROAR points added to your account.`,
          category: 'promo',
          linkUrl: '/checkout',
        });

        return { voucherCode, pointsAwarded: tier.points, tier, points: getPointsSummary(userId) };
      })();

      res.json({ ok: true, ...out });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Không thể nhận quà cột mốc.' });
    }
  });
}
