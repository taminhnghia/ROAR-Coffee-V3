import type { Express, RequestHandler } from 'express';
import type Database from 'better-sqlite3';
import type { AuthedRequest } from './server/auth.ts';

interface EngagementRouteDeps {
  requireAuth: RequestHandler;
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
  scheduleSnapshotSync: (db: Database.Database) => void;
}

const VALID_REACTIONS = new Set(['coffee', 'fire', 'bulb']);
const VALID_BATTLE_IDS = new Set([
  'salt-vs-egg',
  'robusta-vs-arabica',
  'phin-vs-espresso',
  'dirty-vs-nitro',
]);

const DEFAULT_BATTLE_SEEDS: Array<{ battleId: string; a: number; b: number }> = [
  { battleId: 'salt-vs-egg', a: 148, b: 132 },
  { battleId: 'robusta-vs-arabica', a: 174, b: 129 },
  { battleId: 'phin-vs-espresso', a: 196, b: 164 },
  { battleId: 'dirty-vs-nitro', a: 118, b: 109 },
];

export function registerEngagementRoutes(
  app: Express,
  db: Database.Database,
  deps: EngagementRouteDeps
): void {
  // Ensure interactive engagement tables exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS journal_article_reactions (
      slug TEXT NOT NULL,
      reaction TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (slug, reaction)
    );

    CREATE TABLE IF NOT EXISTS journal_article_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      user_id INTEGER,
      author_name TEXT NOT NULL,
      author_badge TEXT NOT NULL DEFAULT 'ROAR Member',
      favorite_product TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_journal_comments_slug ON journal_article_comments(slug, id DESC);

    CREATE TABLE IF NOT EXISTS journal_quiz_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      slug TEXT NOT NULL,
      score INTEGER NOT NULL DEFAULT 3,
      points_awarded INTEGER NOT NULL DEFAULT 15,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, slug)
    );

    CREATE TABLE IF NOT EXISTS live_brew_along_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      display_name TEXT NOT NULL,
      brew_method TEXT NOT NULL,
      coffee_note TEXT NOT NULL DEFAULT '',
      cheers_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coffee_battle_votes (
      battle_id TEXT NOT NULL,
      side TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (battle_id, side)
    );
  `);

  // Seed default 1v1 coffee battle counts idempotently
  const seedBattleStmt = db.prepare(
    'INSERT OR IGNORE INTO coffee_battle_votes (battle_id, side, count) VALUES (?, ?, ?)'
  );
  for (const b of DEFAULT_BATTLE_SEEDS) {
    seedBattleStmt.run(b.battleId, 'a', b.a);
    seedBattleStmt.run(b.battleId, 'b', b.b);
  }

  // Seed starter Brew-Along entries if table is empty
  const brewCount = Number(
    (db.prepare('SELECT COUNT(*) as c FROM live_brew_along_sessions').get() as { c: number })?.c || 0
  );
  if (brewCount === 0) {
    const seedBrew = db.prepare(
      'INSERT INTO live_brew_along_sessions (display_name, brew_method, coffee_note, cheers_count) VALUES (?, ?, ?, ?)'
    );
    seedBrew.run('Minh Khôi · Quận 1', 'Phin Việt Nam', 'ROAR Đậm Bold · 25g bloom 30s sữa đá', 14);
    seedBrew.run('Lan Anh · Cầu Giấy', 'Pour-Over V60', 'Arabica Cầu Đất 15g → 240ml nhiệt 92°C', 11);
    seedBrew.run('Hoàng Nam · Đà Nẵng', 'Espresso 9 Bar', 'ROAR Espresso Gold 18g → 36g crema dày', 9);
    seedBrew.run('Thu Hà · Thủ Đức', 'Cà Phê Muối', 'Phin cốt đậm + kem muối béo nhẹ', 12);
  }

  // --------------------------------------------------------------------------
  // 1. Journal Article Reactions & Comments
  // --------------------------------------------------------------------------
  app.get('/api/journal/:slug/engagement', (req: AuthedRequest, res) => {
    const slug = String(req.params.slug || '').trim().slice(0, 140);
    if (!slug) {
      res.status(400).json({ error: 'Invalid slug' });
      return;
    }

    const reactionRows = db
      .prepare('SELECT reaction, count FROM journal_article_reactions WHERE slug = ?')
      .all(slug) as Array<{ reaction: string; count: number }>;

    const reactions: Record<string, number> = { coffee: 12, fire: 8, bulb: 15 };
    for (const r of reactionRows) {
      if (VALID_REACTIONS.has(r.reaction)) {
        reactions[r.reaction] = Number(r.count || 0);
      }
    }

    const comments = db
      .prepare(
        'SELECT id, author_name, author_badge, favorite_product, body, created_at FROM journal_article_comments WHERE slug = ? ORDER BY id DESC LIMIT 30'
      )
      .all(slug);

    let quizClaimed = false;
    const authedId = req.authUser?.userId;
    if (authedId) {
      const claimRow = db
        .prepare('SELECT id FROM journal_quiz_claims WHERE user_id = ? AND slug = ?')
        .get(authedId, slug);
      quizClaimed = Boolean(claimRow);
    }

    res.json({ reactions, comments, quizClaimed });
  });

  app.post('/api/journal/:slug/react', (req, res) => {
    const slug = String(req.params.slug || '').trim().slice(0, 140);
    const reaction = String(req.body?.reaction || '').trim();
    if (!slug || !VALID_REACTIONS.has(reaction)) {
      res.status(400).json({ error: 'Invalid reaction' });
      return;
    }

    const existing = db
      .prepare('SELECT count FROM journal_article_reactions WHERE slug = ? AND reaction = ?')
      .get(slug, reaction) as { count: number } | undefined;

    if (!existing) {
      const seedBase = reaction === 'coffee' ? 12 : reaction === 'fire' ? 8 : 15;
      db.prepare('INSERT INTO journal_article_reactions (slug, reaction, count) VALUES (?, ?, ?)').run(
        slug,
        reaction,
        seedBase + 1
      );
      res.json({ ok: true, reaction, count: seedBase + 1 });
      return;
    }

    const nextCount = Number(existing.count || 0) + 1;
    db.prepare('UPDATE journal_article_reactions SET count = ? WHERE slug = ? AND reaction = ?').run(
      nextCount,
      slug,
      reaction
    );
    res.json({ ok: true, reaction, count: nextCount });
  });

  app.post('/api/journal/:slug/comments', (req: AuthedRequest, res) => {
    const slug = String(req.params.slug || '').trim().slice(0, 140);
    const body = String(req.body?.body || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 400);
    const favoriteProduct = String(req.body?.favoriteProduct || '')
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .trim()
      .slice(0, 80);

    if (!slug || body.length < 3) {
      res.status(400).json({ error: 'Vui lòng nhập bình luận ít nhất 3 ký tự.' });
      return;
    }

    const authedId = req.authUser?.userId || null;
    const authedRow = authedId
      ? (db.prepare('SELECT full_name FROM users WHERE id = ?').get(authedId) as { full_name?: string } | undefined)
      : undefined;

    const authorName = authedRow?.full_name
      ? String(authedRow.full_name).trim().slice(0, 60)
      : String(req.body?.authorName || 'Độc giả ROAR')
          .replace(/[\u0000-\u001F\u007F]/g, '')
          .trim()
          .slice(0, 60) || 'Độc giả ROAR';

    const authorBadge = authedId ? 'ROAR Member' : 'Coffee Reader';

    const info = db
      .prepare(
        'INSERT INTO journal_article_comments (slug, user_id, author_name, author_badge, favorite_product, body) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(slug, authedId, authorName, authorBadge, favoriteProduct, body);

    const created = db
      .prepare(
        'SELECT id, author_name, author_badge, favorite_product, body, created_at FROM journal_article_comments WHERE id = ?'
      )
      .get(Number(info.lastInsertRowid));

    deps.scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, comment: created });
  });

  // --------------------------------------------------------------------------
  // 2. Journal Inline 3-Question Quiz Reward (+15 ROAR Points, authenticated)
  // --------------------------------------------------------------------------
  app.post('/api/journal/:slug/quiz-claim', deps.requireAuth, (req: AuthedRequest, res) => {
    const slug = String(req.params.slug || '').trim().slice(0, 140);
    const score = Math.max(0, Math.min(3, Math.floor(Number(req.body?.score || 0))));
    const userId = req.authUser?.userId;

    if (!userId || !slug) {
      res.status(400).json({ error: 'Thiếu thông tin xác thực.' });
      return;
    }
    if (score < 2) {
      res.status(400).json({ error: 'Cần trả lời đúng ít nhất 2/3 câu hỏi để nhận thưởng điểm.' });
      return;
    }

    const already = db
      .prepare('SELECT id FROM journal_quiz_claims WHERE user_id = ? AND slug = ?')
      .get(userId, slug);

    if (already) {
      res.json({ ok: true, alreadyClaimed: true, pointsAwarded: 0 });
      return;
    }

    const pointsAwarded = 15;
    db.prepare(
      'INSERT INTO journal_quiz_claims (user_id, slug, score, points_awarded) VALUES (?, ?, ?, ?)'
    ).run(userId, slug, score, pointsAwarded);

    db.prepare(
      `INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
       VALUES (?, 'earn_available', ?, ?, ?)`
    ).run(
      userId,
      pointsAwarded,
      `Hoàn thành Quiz Kiến thức Cà phê (${score}/3 câu) — +${pointsAwarded} điểm ROAR`,
      `Completed Coffee Journal Quiz (${score}/3) — +${pointsAwarded} ROAR points`
    );

    deps.createUserNotification(userId, {
      titleVi: `+${pointsAwarded} điểm ROAR từ Quiz Kiến thức!`,
      titleEn: `+${pointsAwarded} ROAR Points from Knowledge Quiz!`,
      messageVi: `Bạn vừa đạt ${score}/3 câu đúng và được cộng ${pointsAwarded} điểm thưởng vào ví ROAR.`,
      messageEn: `You scored ${score}/3 and earned ${pointsAwarded} reward points in your ROAR wallet.`,
      category: 'loyalty',
      linkUrl: `/journal/${slug}`,
    });

    deps.scheduleSnapshotSync(db);
    res.json({ ok: true, alreadyClaimed: false, pointsAwarded });
  });

  // --------------------------------------------------------------------------
  // 3. Live "Pha Cùng ROAR" (Brew-Along Morning/Daily Session)
  // --------------------------------------------------------------------------
  app.get('/api/engagement/brew-along', (_req, res) => {
    const sessions = db
      .prepare(
        'SELECT id, display_name, brew_method, coffee_note, cheers_count, created_at FROM live_brew_along_sessions ORDER BY id DESC LIMIT 12'
      )
      .all() as Array<{
      id: number;
      display_name: string;
      brew_method: string;
      coffee_note: string;
      cheers_count: number;
      created_at: string;
    }>;

    const totalCheers = sessions.reduce((acc, s) => acc + Number(s.cheers_count || 0), 0);
    res.json({
      activeNow: Math.max(6, Math.min(48, sessions.length + 7)),
      totalCheers,
      sessions,
    });
  });

  app.post('/api/engagement/brew-along', (req: AuthedRequest, res) => {
    const brewMethod = String(req.body?.brewMethod || 'Phin Việt Nam')
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .trim()
      .slice(0, 50);
    const coffeeNote = String(req.body?.coffeeNote || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);
    const authedId = req.authUser?.userId || null;
    const authedRow = authedId
      ? (db.prepare('SELECT full_name FROM users WHERE id = ?').get(authedId) as { full_name?: string } | undefined)
      : undefined;

    const displayName = authedRow?.full_name
      ? String(authedRow.full_name).trim().slice(0, 60)
      : String(req.body?.displayName || 'Thành viên ROAR')
          .replace(/[\u0000-\u001F\u007F]/g, '')
          .trim()
          .slice(0, 60) || 'Thành viên ROAR';

    const info = db
      .prepare(
        'INSERT INTO live_brew_along_sessions (user_id, display_name, brew_method, coffee_note, cheers_count) VALUES (?, ?, ?, ?, 1)'
      )
      .run(authedId, displayName, brewMethod, coffeeNote || `Đang pha ${brewMethod} cùng ROAR`);

    const created = db
      .prepare(
        'SELECT id, display_name, brew_method, coffee_note, cheers_count, created_at FROM live_brew_along_sessions WHERE id = ?'
      )
      .get(Number(info.lastInsertRowid));

    deps.scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, session: created });
  });

  app.post('/api/engagement/brew-along/:id/cheer', (req, res) => {
    const id = Math.floor(Number(req.params.id || 0));
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid session id' });
      return;
    }
    const existing = db
      .prepare('SELECT cheers_count FROM live_brew_along_sessions WHERE id = ?')
      .get(id) as { cheers_count: number } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const next = Number(existing.cheers_count || 0) + 1;
    db.prepare('UPDATE live_brew_along_sessions SET cheers_count = ? WHERE id = ?').run(next, id);
    res.json({ ok: true, id, cheers_count: next });
  });

  // --------------------------------------------------------------------------
  // 4. 1v1 Coffee Battle Arena
  // --------------------------------------------------------------------------
  app.get('/api/engagement/battles', (_req, res) => {
    const rows = db
      .prepare('SELECT battle_id, side, count FROM coffee_battle_votes')
      .all() as Array<{ battle_id: string; side: string; count: number }>;

    const counts: Record<string, { a: number; b: number }> = {};
    for (const r of rows) {
      if (!counts[r.battle_id]) counts[r.battle_id] = { a: 0, b: 0 };
      if (r.side === 'a') counts[r.battle_id].a = Number(r.count || 0);
      if (r.side === 'b') counts[r.battle_id].b = Number(r.count || 0);
    }
    res.json({ counts });
  });

  app.post('/api/engagement/battles/:battleId/vote', (req, res) => {
    const battleId = String(req.params.battleId || '').trim();
    const side = req.body?.side === 'b' ? 'b' : req.body?.side === 'a' ? 'a' : '';
    if (!VALID_BATTLE_IDS.has(battleId) || !side) {
      res.status(400).json({ error: 'Invalid battle vote' });
      return;
    }
    db.prepare(
      'INSERT INTO coffee_battle_votes (battle_id, side, count) VALUES (?, ?, 1) ON CONFLICT(battle_id, side) DO UPDATE SET count = count + 1'
    ).run(battleId, side);

    const rows = db
      .prepare('SELECT side, count FROM coffee_battle_votes WHERE battle_id = ?')
      .all(battleId) as Array<{ side: string; count: number }>;

    const tally = { a: 0, b: 0 };
    for (const r of rows) {
      if (r.side === 'a') tally.a = Number(r.count || 0);
      if (r.side === 'b') tally.b = Number(r.count || 0);
    }
    res.json({ ok: true, battleId, tally });
  });
}
