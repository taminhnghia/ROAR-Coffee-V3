import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const DB_PATH = path.resolve(process.cwd(), 'data', 'roar_coffee.db');
const OUT_PATH = path.resolve(process.cwd(), 'docs', 'ROAR_V4_DATA_DICTIONARY.md');

if (!fs.existsSync(DB_PATH)) {
  console.error(`Database not found: ${DB_PATH}`);
  process.exit(1);
}

const db = new Database(DB_PATH, { readonly: true, fileMustExist: true });

try {
  const tables = db
    .prepare(
      `SELECT name, sql FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name ASC`
    )
    .all();

  let totalRows = 0;
  let totalColumns = 0;
  let totalForeignKeys = 0;
  let totalIndexes = 0;

  const domainMap = new Map();
  const classifyDomain = (name) => {
    if (/^(users|sessions|admin_|revoked_|erp_sessions|erp_sse_tickets|audit_|rbac)/.test(name)) return 'Identity, Auth & Governance';
    if (/^(products|categories|collections|catalog_|variants|prices|inventory|stock|warehouses|lots|roast|green_bean|coffee_)/.test(name)) return 'Catalog, Coffee & Inventory';
    if (/^(orders|order_|cart|payments|vietqr|invoices|shipments|shipping|rma|returns|quotes|b2b_)/.test(name)) return 'Commerce, Orders, Payments & B2B';
    if (/^(loyalty|wallet|points|vouchers|coupons|referral|f1_|f2_|affiliate|commission|member|tier|games|checkin|rewards)/.test(name)) return 'Loyalty, Wallet, Referral & Gamification';
    if (/^(cms_|pages|posts|journal|media|banners|menus|seo|brand|faqs|reviews|newsletter|leads|contacts|subscriptions)/.test(name)) return 'CMS, Content, SEO & CRM';
    if (/^(pos_|fnb_|tables|kds_|recipes|shifts|branches|stores)/.test(name)) return 'POS, F&B & Retail Branches';
    if (/^(erp_|gl_|ar_|ap_|tax_|payroll|hr_|employees|attendance|assets|budgets|projects|tasks|wms_|tms_|dms_)/.test(name)) return 'ERP Finance, HR & Supply Chain';
    return 'Platform & Other Modules';
  };

  const sections = [];

  for (const tbl of tables) {
    const safeName = tbl.name.replace(/"/g, '""');
    const cols = db.prepare(`PRAGMA table_info("${safeName}")`).all();
    const fks = db.prepare(`PRAGMA foreign_key_list("${safeName}")`).all();
    const idxs = db.prepare(`PRAGMA index_list("${safeName}")`).all();
    let rowCount = 0;
    try {
      const cnt = db.prepare(`SELECT COUNT(*) as c FROM "${safeName}"`).get();
      rowCount = Number(cnt?.c || 0);
    } catch {
      rowCount = -1;
    }

    totalRows += Math.max(0, rowCount);
    totalColumns += cols.length;
    totalForeignKeys += fks.length;
    totalIndexes += idxs.length;

    const domain = classifyDomain(tbl.name);
    domainMap.set(domain, (domainMap.get(domain) || 0) + 1);

    const colLines = cols.map((c) => {
      const flags = [];
      if (c.pk) flags.push('PK');
      if (c.notnull) flags.push('NOT NULL');
      if (c.dflt_value !== null && c.dflt_value !== undefined) flags.push(`DEFAULT ${String(c.dflt_value).replace(/\|/g, '\\|')}`);
      return `| \`${c.name}\` | \`${c.type || 'ANY'}\` | ${flags.join(', ') || '-'} |`;
    });

    const fkLines =
      fks.length > 0
        ? `\n**Foreign Keys:** ` + fks.map((f) => `\`${f.from}\` → \`${f.table}.${f.to}\``).join(', ')
        : '';
    const idxLines =
      idxs.length > 0
        ? `\n**Indexes:** ` + idxs.map((i) => `\`${i.name}\`${i.unique ? ' (UNIQUE)' : ''}`).join(', ')
        : '';

    sections.push(
      `### \`${tbl.name}\`\n` +
        `- **Domain:** ${domain} · **Rows:** ${rowCount >= 0 ? rowCount.toLocaleString('en-US') : 'N/A'} · **Columns:** ${cols.length} · **Indexes:** ${idxs.length}\n\n` +
        `| Column | Type | Constraints |\n| --- | --- | --- |\n` +
        colLines.join('\n') +
        fkLines +
        idxLines +
        '\n'
    );
  }

  const stat = fs.statSync(DB_PATH);
  const generatedAt = new Date().toISOString();
  const domainRows = Array.from(domainMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([d, c]) => `| ${d} | ${c} |`)
    .join('\n');

  const doc = `# ROAR DOS 4.0 — SQLite Live Data Dictionary

> Generated directly from \`data/roar_coffee.db\` (read-only introspection) on \`${generatedAt}\`.  
> Release: \`4.0.0-alpha.2\` · DB Size: \`${(stat.size / (1024 * 1024)).toFixed(2)} MB\`

## Summary

| Metric | Value |
| --- | --- |
| Live SQLite Tables | **${tables.length}** |
| Total Columns | **${totalColumns}** |
| Total Rows (Snapshot) | **${totalRows.toLocaleString('en-US')}** |
| Declared Foreign Keys | **${totalForeignKeys}** |
| Indexes (incl. autoindexes) | **${totalIndexes}** |
| Orphan Check | \`data/roar-coffee.sqlite\` (0 bytes, unreferenced — untouched pending owner approval) |

## Domain Distribution

| Domain | Table Count |
| --- | ---: |
${domainRows}

## Schema Catalog (All ${tables.length} Tables)

${sections.join('\n')}
`;

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, doc, 'utf8');
  console.log(
    JSON.stringify({
      ok: true,
      outPath: OUT_PATH,
      tables: tables.length,
      columns: totalColumns,
      totalRows,
      foreignKeys: totalForeignKeys,
      indexes: totalIndexes,
      sizeBytes: stat.size,
    })
  );
} finally {
  db.close();
}
