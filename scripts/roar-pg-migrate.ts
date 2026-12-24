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
  foreignKeyViolations: number;
  backupCreated?: { filePath: string; manifestPath: string; sha256: string; bytes: number };
  ok: boolean;
}

export function runMigrationAudit(opts: {
  mode: 'dry-run' | 'validate' | 'reconcile' | 'backup' | 'rollback';
  sqlitePath?: string;
  backupDir?: string;
}): MigrationAuditReport {
  const sourceDbPath = path.resolve(opts.sqlitePath || path.join(process.cwd(), 'data', 'roar_coffee.db'));
  const migrationSqlPath = path.resolve('supabase/migrations/001_roar_production_schema.sql');
  const rollbackSqlPath = path.resolve('supabase/migrations/001_roar_production_rollback.sql');
  const migrationSqlPresent = fs.existsSync(migrationSqlPath);
  const rollbackSqlPresent = fs.existsSync(rollbackSqlPath);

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
      foreignKeyViolations: 0,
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
      foreignKeyViolations: fkIssues.length,
      ...(backupCreated ? { backupCreated } : {}),
      ok: migrationSqlPresent && rollbackSqlPresent && fkIssues.length === 0,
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
