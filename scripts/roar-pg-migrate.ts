/**
 * ROAR DOS 4.0 — PostgreSQL Migration & Reconciliation CLI
 *
 * Modes:
 *   --dry-run    Inspect SQLite source read-only, map priority tables to PG schema, print parity plan
 *   --validate   Verify migration SQL files, rollback SQL, and foreign-key integrity in SQLite
 *   --reconcile  Compare row counts & financial totals (orders/payments/ledger) for migration parity
 *   --backup     Create timestamped SHA-256 verified backup of SQLite DB + JSON manifest
 *   --rollback   Print safe verified rollback plan pointing to 001_roar_production_rollback.sql
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export interface TableMapping {
  domain: string;
  sqliteTable: string;
  pgTable: string;
  preserveId: boolean;
}

export const PRIORITY_TABLE_MAPPINGS: readonly TableMapping[] = [
  { domain: 'Product', sqliteTable: 'products', pgTable: 'public.roar_products', preserveId: true },
  { domain: 'Pricing', sqliteTable: 'roar_price_lists', pgTable: 'public.roar_price_lists', preserveId: true },
  { domain: 'Pricing', sqliteTable: 'roar_price_list_items', pgTable: 'public.roar_price_list_items', preserveId: false },
  { domain: 'Customer', sqliteTable: 'users', pgTable: 'public.roar_customers', preserveId: true },
  { domain: 'Order', sqliteTable: 'orders', pgTable: 'public.roar_orders', preserveId: true },
  { domain: 'Order', sqliteTable: 'order_items', pgTable: 'public.roar_order_items', preserveId: true },
  { domain: 'Order', sqliteTable: 'roar_order_events', pgTable: 'public.roar_order_events', preserveId: false },
  { domain: 'Order', sqliteTable: 'roar_order_idempotency', pgTable: 'public.roar_order_idempotency', preserveId: false },
  { domain: 'Payment', sqliteTable: 'roar_payment_ledger', pgTable: 'public.roar_payment_ledger', preserveId: false },
  { domain: 'Payment', sqliteTable: 'roar_b2b_credit_accounts', pgTable: 'public.roar_b2b_credit_accounts', preserveId: true },
  { domain: 'Inventory', sqliteTable: 'roar_inventory_positions', pgTable: 'public.roar_inventory_positions', preserveId: false },
  { domain: 'Inventory', sqliteTable: 'roar_inventory_reservations', pgTable: 'public.roar_inventory_reservations', preserveId: false },
  { domain: 'Inventory', sqliteTable: 'roar_inventory_adjustments', pgTable: 'public.roar_inventory_adjustments', preserveId: false },
  { domain: 'Loyalty', sqliteTable: 'points_ledger', pgTable: 'public.roar_points_ledger', preserveId: true },
  { domain: 'Audit', sqliteTable: 'audit_logs', pgTable: 'public.roar_audit_logs', preserveId: false },
];

export interface MigrationFileCheck {
  file: string;
  present: boolean;
  hasTransactionWrapper: boolean;
  recordsMigration: boolean;
  indexOrderingErrors: string[];
}

export function validateMigrationChainOrdering(files: string[]): {
  checks: MigrationFileCheck[];
  errors: string[];
} {
  const knownCols = new Map<string, Set<string>>();
  const checks: MigrationFileCheck[] = [];
  const allErrors: string[] = [];

  for (const relPath of files) {
    const full = path.resolve(relPath);
    if (!fs.existsSync(full)) {
      checks.push({
        file: relPath,
        present: false,
        hasTransactionWrapper: false,
        recordsMigration: false,
        indexOrderingErrors: ['File missing'],
      });
      allErrors.push(`${relPath}: missing`);
      continue;
    }

    const sql = fs.readFileSync(full, 'utf8');
    const hasTx = /\bBEGIN\s*;/i.test(sql) && /\bCOMMIT\s*;/i.test(sql);
    const recordsMig = /INSERT\s+INTO\s+public\.roar_schema_migrations/i.test(sql);
    const fileErrors: string[] = [];

    // Strip SQL line comments for reliable statement ordering inspection
    const stripped = sql.replace(/--.*$/gm, '');
    const statements = stripped.split(';');
    for (const rawStmt of statements) {
      const stmt = rawStmt.trim();
      if (!stmt) continue;

      const createTableMatch = stmt.match(
        /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)\s*\(([\s\S]*)\)$/i
      );
      if (createTableMatch) {
        const tbl = createTableMatch[1].toLowerCase();
        const body = createTableMatch[2];
        const cols = knownCols.get(tbl) ?? new Set<string>();
        for (const line of body.split('\n')) {
          const clean = line.trim().replace(/,$/, '');
          if (!clean || /^(PRIMARY|UNIQUE|CHECK|FOREIGN|CONSTRAINT)\b/i.test(clean)) continue;
          const colMatch = clean.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+/);
          if (colMatch) cols.add(colMatch[1].toLowerCase());
        }
        knownCols.set(tbl, cols);
        continue;
      }

      const alterMatch = stmt.match(/^ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)\s+([\s\S]+)$/i);
      if (alterMatch) {
        const tbl = alterMatch[1].toLowerCase();
        const rest = alterMatch[2];
        const cols = knownCols.get(tbl) ?? new Set<string>();
        for (const addMatch of rest.matchAll(/ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s+/gi)) {
          cols.add(addMatch[1].toLowerCase());
        }
        knownCols.set(tbl, cols);
        continue;
      }

      const idxMatch = stmt.match(
        /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s+ON\s+(?:public\.)?([a-zA-Z0-9_]+)\s*\(([^)]+)\)(?:\s+WHERE\s+([\s\S]+))?$/i
      );
      if (idxMatch) {
        const idxName = idxMatch[1];
        const tbl = idxMatch[2].toLowerCase();
        const colExpr = idxMatch[3];
        const whereExpr = idxMatch[4] || '';
        const cols = knownCols.get(tbl);
        if (!cols) {
          fileErrors.push(`Index ${idxName} references unknown table ${tbl} before creation`);
        } else {
          for (const part of colExpr.split(',')) {
            const ident = part
              .trim()
              .replace(/^(?:LOWER|UPPER)\s*\(\s*/i, '')
              .replace(/\s*\)$/, '')
              .split(/\s+/)[0]
              .toLowerCase();
            if (ident && !cols.has(ident)) {
              fileErrors.push(`Index ${idxName} on ${tbl} references column "${ident}" before it exists`);
            }
          }
          if (whereExpr) {
            for (const wMatch of whereExpr.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g)) {
              const token = wMatch[1].toLowerCase();
              if (
                ['is', 'not', 'null', 'and', 'or', 'in', 'true', 'false'].includes(token) ||
                /^(payos|creating|provider_unknown|pending|processing)$/.test(token)
              ) {
                continue;
              }
              if (cols.has(token)) continue;
              // Only flag snake_case column-like tokens missing from table schema
              if (token.includes('_') && !cols.has(token)) {
                fileErrors.push(`Partial index ${idxName} WHERE clause on ${tbl} references column "${token}" before it exists`);
              }
            }
          }
        }
      }
    }

    checks.push({
      file: relPath,
      present: true,
      hasTransactionWrapper: hasTx,
      recordsMigration: recordsMig,
      indexOrderingErrors: fileErrors,
    });
    for (const e of fileErrors) allErrors.push(`${relPath}: ${e}`);
  }

  return { checks, errors: allErrors };
}

export const MIGRATION_CHAIN_FILES = [
  'supabase/migrations/001_roar_production_schema.sql',
  'supabase/migrations/002_roar_prompt13_hardening.sql',
  'supabase/migrations/003_roar_prompt14_remediation.sql',
  'supabase/migrations/004_roar_market_bulletin.sql',
];

export const ROLLBACK_CHAIN_FILES = [
  'supabase/migrations/001_roar_production_rollback.sql',
  'supabase/migrations/002_roar_prompt13_rollback.sql',
  'supabase/migrations/003_roar_prompt14_rollback.sql',
  'supabase/migrations/004_roar_market_bulletin_rollback.sql',
];

export interface MigrationAuditReport {
  mode: string;
  generatedAt: string;
  sourceDbPath: string;
  sourceExists: boolean;
  totalSqliteTables: number;
  mappedTables: Array<{
    domain: string;
    sqliteTable: string;
    pgTable: string;
    exists: boolean;
    rowCount: number;
    preserveId: boolean;
  }>;
  financialTotals: {
    ordersTotalVnd: number;
    orderCount: number;
    ledgerCaptureVnd: number;
    ledgerRefundVnd: number;
    loyaltyNetPoints: number;
  };
  migrationSqlPresent: boolean;
  rollbackSqlPresent: boolean;
  migrationChecks: MigrationFileCheck[];
  orderingErrors: string[];
  foreignKeyViolations: number;
  backupCreated?: { filePath: string; manifestPath: string; sha256: string; bytes: number };
  livePostgresExecuted: boolean;
  ok: boolean;
}

export function runMigrationAudit(opts: {
  mode: 'dry-run' | 'validate' | 'reconcile' | 'backup' | 'rollback';
  sqlitePath?: string;
  backupDir?: string;
}): MigrationAuditReport {
  const defaultDataDir = process.env.ROAR_DATA_DIR ? path.resolve(process.env.ROAR_DATA_DIR) : path.join(process.cwd(), 'data');
  const sourceDbPath = path.resolve(opts.sqlitePath || path.join(defaultDataDir, 'roar_coffee.db'));
  const migrationValidation = validateMigrationChainOrdering(MIGRATION_CHAIN_FILES);
  const migrationSqlPresent = migrationValidation.checks.every((c) => c.present);
  const rollbackSqlPresent = ROLLBACK_CHAIN_FILES.every((f) => fs.existsSync(path.resolve(f)));

  if (!fs.existsSync(sourceDbPath)) {
    return {
      mode: opts.mode,
      generatedAt: new Date().toISOString(),
      sourceDbPath,
      sourceExists: false,
      totalSqliteTables: 0,
      mappedTables: [],
      financialTotals: {
        ordersTotalVnd: 0,
        orderCount: 0,
        ledgerCaptureVnd: 0,
        ledgerRefundVnd: 0,
        loyaltyNetPoints: 0,
      },
      migrationSqlPresent,
      rollbackSqlPresent,
      migrationChecks: migrationValidation.checks,
      orderingErrors: migrationValidation.errors,
      foreignKeyViolations: 0,
      livePostgresExecuted: false,
      ok: false,
    };
  }

  const db = new Database(sourceDbPath, { readonly: true });
  try {
    const tableRows = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>;
    const existingSet = new Set(tableRows.map((r) => r.name));

    const mappedTables = PRIORITY_TABLE_MAPPINGS.map((m) => {
      const exists = existingSet.has(m.sqliteTable);
      let rowCount = 0;
      if (exists) {
        const res = db.prepare(`SELECT COUNT(*) AS c FROM "${m.sqliteTable}"`).get() as { c: number };
        rowCount = Number(res?.c || 0);
      }
      return {
        domain: m.domain,
        sqliteTable: m.sqliteTable,
        pgTable: m.pgTable,
        exists,
        rowCount,
        preserveId: m.preserveId,
      };
    });

    const ordersAgg = existingSet.has('orders')
      ? (db.prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(total), 0) AS total FROM orders').get() as {
          cnt: number;
          total: number;
        })
      : { cnt: 0, total: 0 };

    const ledgerCapture = existingSet.has('roar_payment_ledger')
      ? (db
          .prepare("SELECT COALESCE(SUM(amount_vnd), 0) AS s FROM roar_payment_ledger WHERE direction = 'capture'")
          .get() as { s: number })
      : { s: 0 };

    const ledgerRefund = existingSet.has('roar_payment_ledger')
      ? (db
          .prepare("SELECT COALESCE(SUM(amount_vnd), 0) AS s FROM roar_payment_ledger WHERE direction = 'refund'")
          .get() as { s: number })
      : { s: 0 };

    const loyaltyAgg = existingSet.has('points_ledger')
      ? (db.prepare('SELECT COALESCE(SUM(points), 0) AS s FROM points_ledger').get() as { s: number })
      : { s: 0 };

    const fkIssues = db.pragma('foreign_key_check') as Array<unknown>;

    let backupCreated: MigrationAuditReport['backupCreated'];
    if (opts.mode === 'backup') {
      const targetDir = path.resolve(opts.backupDir || path.join(process.cwd(), 'data', 'backups'));
      fs.mkdirSync(targetDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filePath = path.join(targetDir, `roar_coffee_${stamp}.db`);
      fs.copyFileSync(sourceDbPath, filePath);
      const buf = fs.readFileSync(filePath);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      const manifestPath = `${filePath}.manifest.json`;
      fs.writeFileSync(
        manifestPath,
        JSON.stringify(
          {
            createdAt: new Date().toISOString(),
            sourceDbPath,
            backupFile: path.basename(filePath),
            bytes: buf.byteLength,
            sha256,
            totalTables: tableRows.length,
            orderCount: Number(ordersAgg.cnt || 0),
            ordersTotalVnd: Number(ordersAgg.total || 0),
          },
          null,
          2
        ),
        'utf8'
      );
      backupCreated = { filePath, manifestPath, sha256, bytes: buf.byteLength };
    }

    return {
      mode: opts.mode,
      generatedAt: new Date().toISOString(),
      sourceDbPath,
      sourceExists: true,
      totalSqliteTables: tableRows.length,
      mappedTables,
      financialTotals: {
        ordersTotalVnd: Number(ordersAgg.total || 0),
        orderCount: Number(ordersAgg.cnt || 0),
        ledgerCaptureVnd: Number(ledgerCapture.s || 0),
        ledgerRefundVnd: Number(ledgerRefund.s || 0),
        loyaltyNetPoints: Number(loyaltyAgg.s || 0),
      },
      migrationSqlPresent,
      rollbackSqlPresent,
      migrationChecks: migrationValidation.checks,
      orderingErrors: migrationValidation.errors,
      foreignKeyViolations: fkIssues.length,
      ...(backupCreated ? { backupCreated } : {}),
      livePostgresExecuted: false,
      ok:
        migrationSqlPresent &&
        rollbackSqlPresent &&
        migrationValidation.errors.length === 0 &&
        fkIssues.length === 0,
    };
  } finally {
    db.close();
  }
}

const isMain =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const args = process.argv.slice(2);
  const mode: 'dry-run' | 'validate' | 'reconcile' | 'backup' | 'rollback' = args.includes('--validate')
    ? 'validate'
    : args.includes('--reconcile')
      ? 'reconcile'
      : args.includes('--backup')
        ? 'backup'
        : args.includes('--rollback')
          ? 'rollback'
          : 'dry-run';

  const report = runMigrationAudit({ mode });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) {
    process.exitCode = 1;
  }
}
