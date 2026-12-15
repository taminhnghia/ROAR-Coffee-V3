import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type express from 'express';

const ONLINE_WINDOW_MS = 90 * 1000; // 90 seconds active heartbeat window
const PRUNE_AFTER_MS = 24 * 60 * 60 * 1000; // 24 hours
const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

let lastPruneMs = 0;

function getHoChiMinhDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

export function initVisitAnalyticsTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS site_visit_totals (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      total_visits INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS site_visit_daily (
      visit_date TEXT PRIMARY KEY,
      visits INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS site_visitor_sessions (
      session_id TEXT PRIMARY KEY,
      visit_date TEXT NOT NULL,
      last_seen_ms INTEGER NOT NULL,
      last_path TEXT DEFAULT '/',
      first_seen_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_visitor_sessions_last_seen
      ON site_visitor_sessions (last_seen_ms);
  `);

  db.prepare('INSERT OR IGNORE INTO site_visit_totals (id, total_visits) VALUES (1, 0)').run();
}

export function getVisitStatsSnapshot(db: Database.Database): {
  onlineNow: number;
  todayVisits: number;
  totalVisits: number;
  date: string;
  timezone: 'Asia/Ho_Chi_Minh';
  syncedAt: string;
} {
  const nowMs = Date.now();
  const today = getHoChiMinhDateKey(new Date(nowMs));
  const cutoffMs = nowMs - ONLINE_WINDOW_MS;

  const onlineRow = db
    .prepare('SELECT COUNT(*) as cnt FROM site_visitor_sessions WHERE last_seen_ms >= ?')
    .get(cutoffMs) as { cnt: number } | undefined;
  const dailyRow = db
    .prepare('SELECT visits FROM site_visit_daily WHERE visit_date = ?')
    .get(today) as { visits: number } | undefined;
  const totalRow = db
    .prepare('SELECT total_visits FROM site_visit_totals WHERE id = 1')
    .get() as { total_visits: number } | undefined;

  return {
    onlineNow: Math.max(0, Number(onlineRow?.cnt || 0)),
    todayVisits: Math.max(0, Number(dailyRow?.visits || 0)),
    totalVisits: Math.max(0, Number(totalRow?.total_visits || 0)),
    date: today,
    timezone: 'Asia/Ho_Chi_Minh',
    syncedAt: new Date(nowMs).toISOString(),
  };
}

export function recordVisitHeartbeat(
  db: Database.Database,
  rawSessionId?: string,
  rawPath?: string
): ReturnType<typeof getVisitStatsSnapshot> & { sessionId: string; isNewVisit: boolean } {
  const nowMs = Date.now();
  const today = getHoChiMinhDateKey(new Date(nowMs));
  const sessionId =
    typeof rawSessionId === 'string' && SESSION_ID_REGEX.test(rawSessionId.trim())
      ? rawSessionId.trim()
      : crypto.randomBytes(12).toString('hex');
  const safePath =
    typeof rawPath === 'string' && rawPath.startsWith('/')
      ? rawPath.slice(0, 120)
      : '/';

  let isNewVisit = false;

  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT visit_date FROM site_visitor_sessions WHERE session_id = ?')
      .get(sessionId) as { visit_date: string } | undefined;

    if (!existing || existing.visit_date !== today) {
      isNewVisit = true;
      db.prepare(`
        INSERT INTO site_visit_daily (visit_date, visits, updated_at)
        VALUES (?, 1, CURRENT_TIMESTAMP)
        ON CONFLICT(visit_date) DO UPDATE SET
          visits = visits + 1,
          updated_at = CURRENT_TIMESTAMP
      `).run(today);

      db.prepare(`
        UPDATE site_visit_totals
        SET total_visits = total_visits + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = 1
      `).run();
    }

    db.prepare(`
      INSERT INTO site_visitor_sessions (session_id, visit_date, last_seen_ms, last_path)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        visit_date = excluded.visit_date,
        last_seen_ms = excluded.last_seen_ms,
        last_path = excluded.last_path
    `).run(sessionId, today, nowMs, safePath);

    if (nowMs - lastPruneMs > 10 * 60 * 1000) {
      lastPruneMs = nowMs;
      db.prepare('DELETE FROM site_visitor_sessions WHERE last_seen_ms < ?').run(nowMs - PRUNE_AFTER_MS);
    }
  });

  tx();
  const stats = getVisitStatsSnapshot(db);
  return {
    ...stats,
    onlineNow: Math.max(1, stats.onlineNow),
    sessionId,
    isNewVisit,
  };
}

export function registerVisitAnalyticsRoutes(app: express.Application, db: Database.Database): void {
  initVisitAnalyticsTables(db);

  app.get('/api/analytics/visit-stats', (_req, res) => {
    try {
      res.json(getVisitStatsSnapshot(db));
    } catch {
      res.status(500).json({ error: 'Unable to load visitor statistics' });
    }
  });

  app.post('/api/analytics/visit-heartbeat', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = recordVisitHeartbeat(db, body.sessionId, body.path);
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Unable to record visitor heartbeat' });
    }
  });
}
