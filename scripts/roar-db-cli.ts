/**
 * ROAR DOS 4.0 — Safe SQLite Database CLI (Non-Destructive)
 *
 * Usage:
 *   tsx scripts/roar-db-cli.ts inspect
 *   tsx scripts/roar-db-cli.ts validate
 *   tsx scripts/roar-db-cli.ts reconcile
 *   tsx scripts/roar-db-cli.ts backup
 */

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const command = String(process.argv[2] || 'inspect').trim().toLowerCase();
const dbPath = path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db');

if (!fs.existsSync(dbPath)) {
  console.error(`[roar-db-cli] Database not found: ${dbPath}`);
  process.exit(1);
}

const isBackup = command === 'backup';
const db = new Database(dbPath, isBackup ? { readonly: false } : { readonly: true });

try {
  if (command === 'inspect') {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as Array<{ name: string }>;
    let totalRows = 0;
    for (const t of tables) {
      try {
        const c = (db.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get() as { c?: number })?.c || 0;
        totalRows += Number(c);
      } catch {
        // skip unreadable virtual tables
      }
    }
    const stat = fs.statSync(dbPath);
    console.log(
      JSON.stringify(
        {
          command: 'inspect',
          dbPath,
          sizeBytes: stat.size,
          tables: tables.length,
          totalRows,
        },
        null,
        2
      )
    );
  } else if (command === 'validate') {
    const integrity = db.pragma('integrity_check', { simple: true });
    const fkIssues = db.pragma('foreign_key_check') as unknown[];
    const dupSkus = (
      db.prepare('SELECT COUNT(*) AS c FROM (SELECT sku FROM products GROUP BY sku HAVING COUNT(*) > 1)').get() as {
        c?: number;
      }
    )?.c;
    const ok = integrity === 'ok' && fkIssues.length === 0 && Number(dupSkus || 0) === 0;
    console.log(
      JSON.stringify(
        {
          command: 'validate',
          ok,
          integrity,
          foreignKeyViolations: fkIssues.length,
          duplicateSkus: Number(dupSkus || 0),
        },
        null,
        2
      )
    );
    if (!ok) process.exit(1);
  } else if (command === 'reconcile') {
    const negativeStock = Number(
      (db.prepare('SELECT COUNT(*) AS c FROM products WHERE inventory < 0').get() as { c?: number })?.c || 0
    );
    const negativeWallet = Number(
      (db.prepare('SELECT COUNT(*) AS c FROM users WHERE wallet_balance_vnd < 0').get() as { c?: number })?.c || 0
    );
    const negativePoints = Number(
      (
        db
          .prepare(
            'SELECT COUNT(*) AS c FROM (SELECT user_id, SUM(points) AS b FROM points_ledger GROUP BY user_id HAVING b < 0)'
          )
          .get() as { c?: number }
      )?.c || 0
    );
    const orphanItems = Number(
      (
        db
          .prepare('SELECT COUNT(*) AS c FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL')
          .get() as { c?: number }
      )?.c || 0
    );
    const ok = negativeStock === 0 && negativeWallet === 0 && negativePoints === 0 && orphanItems === 0;
    console.log(
      JSON.stringify(
        {
          command: 'reconcile',
          ok,
          negativeStock,
          negativeWallet,
          negativePoints,
          orphanItems,
        },
        null,
        2
      )
    );
    if (!ok) process.exit(1);
  } else if (command === 'backup') {
    const backupDir = path.resolve('backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outPath = path.join(backupDir, `roar_coffee_${stamp}.db`);
    await db.backup(outPath);
    const verify = new Database(outPath, { readonly: true });
    const check = verify.pragma('integrity_check', { simple: true });
    verify.close();
    console.log(JSON.stringify({ command: 'backup', ok: check === 'ok', outPath, integrity: check }, null, 2));
    if (check !== 'ok') process.exit(1);
  } else {
    console.error(`[roar-db-cli] Unknown command: ${command}. Use inspect | validate | reconcile | backup.`);
    process.exit(1);
  }
} finally {
  db.close();
}
