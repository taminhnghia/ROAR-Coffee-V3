/**
 * ROAR DOS 4.0 — Automated Sensitive Data & Public Snapshot Allowlist Scanner
 *
 * Usage:
 *   npm run security:scan
 *
 * Fails non-zero if:
 * 1. Hardcoded server secrets/tokens/private keys are found outside allowlisted public configs.
 * 2. public/roar-snapshot.json contains any non-allowlisted table, private field, disallowed site setting key,
 *    webhook URL, or internal admin email.
 * 3. Any private database export (*.db, *.sqlite, *.dump) exists under public/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { PUBLIC_SITE_SETTING_KEYS, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST } from '../server/snapshot.ts';

interface Finding {
  severity: 'critical' | 'high';
  file: string;
  rule: string;
  detail: string;
}

const SECRET_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: 'google_api_key', regex: /AIza[0-9A-Za-z_-]{35}/g },
  { rule: 'sk_api_key', regex: /\bsk-(?:proj-|live-)?[A-Za-z0-9_-]{24,}/g },
  { rule: 'resend_api_key', regex: /\bre_[A-Za-z0-9_]{24,}/g },
  { rule: 'github_pat', regex: /\bghp_[A-Za-z0-9]{30,}/g },
  { rule: 'svix_webhook_secret', regex: /\bwhsec_[A-Za-z0-9+/=]{24,}/g },
  { rule: 'private_key_pem', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { rule: 'pg_url_with_password', regex: /postgres(?:ql)?:\/\/[^:\s"'`]+:[^@\s"'`{}$]{6,}@[^\s"'`]+/g },
  { rule: 'slack_webhook_url', regex: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]+/g },
];

const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', 'backups', 'data']);
const SCANNABLE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|yml|yaml|sql|md|env|example)$/;
const PUBLIC_ALLOWLISTED_FILES = new Set(['firebase-applet-config.json']);

function scanFilesForSecrets(rootDir: string, findings: Finding[]): number {
  let scannedCount = 0;

  function walk(dir: string): void {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORE_DIRS.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');

      if (ent.isDirectory()) {
        walk(full);
        continue;
      }

      if (rel.startsWith('public/') && /\.(db|sqlite|sqlite3|dump|bak|pem|key)$/i.test(ent.name)) {
        findings.push({
          severity: 'critical',
          file: rel,
          rule: 'private_export_in_public',
          detail: 'Database or key artifact must never reside inside public/.',
        });
      }

      if (ent.name === 'bun.lock' || ent.name === 'package-lock.json') continue;
      if (!SCANNABLE_EXT.test(ent.name) && ent.name !== '.env.example') continue;

      const stat = fs.statSync(full);
      if (stat.size > 5 * 1024 * 1024) continue;

      scannedCount += 1;
      const content = fs.readFileSync(full, 'utf8');
      for (const pat of SECRET_PATTERNS) {
        pat.regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = pat.regex.exec(content)) !== null) {
          const sample = match[0];
          if (PUBLIC_ALLOWLISTED_FILES.has(rel) && pat.rule === 'google_api_key') continue;
          if (rel.startsWith('tests/')) continue;
          if (
            sample.includes('placeholder') ||
            sample.includes('YOUR_') ||
            sample.includes('<PASSWORD>') ||
            sample.includes('example') ||
            sample.includes('test_secret') ||
            sample.includes('whsec_dGVzd') ||
            (rel === '.github/workflows/roar-dos-ci.yml' && sample.includes(':ci_local_test_password@127.0.0.1:'))
          ) {
            continue;
          }
          findings.push({
            severity: 'critical',
            file: rel,
            rule: pat.rule,
            detail: `Matched secret pattern (${sample.slice(0, 8)}...)`,
          });
        }
      }
    }
  }

  walk(rootDir);
  return scannedCount;
}

function scanPublicSnapshot(rootDir: string, findings: Finding[]): void {
  const snapPath = path.join(rootDir, 'public', 'roar-snapshot.json');
  if (!fs.existsSync(snapPath)) return;

  const raw = fs.readFileSync(snapPath, 'utf8');
  const parsed = JSON.parse(raw) as { tables?: Record<string, unknown> };
  const tables = parsed.tables || {};

  const allowedTableNames = new Set<string>([...Object.keys(PUBLIC_SNAPSHOT_FIELD_ALLOWLIST), 'site_settings']);
  for (const tableName of Object.keys(tables)) {
    if (!allowedTableNames.has(tableName)) {
      findings.push({
        severity: 'high',
        file: 'public/roar-snapshot.json',
        rule: 'disallowed_snapshot_table',
        detail: `Table "${tableName}" is not in the public allowlist.`,
      });
      continue;
    }

    const rows = tables[tableName];
    if (!Array.isArray(rows)) continue;

    if (tableName === 'site_settings') {
      for (const row of rows as Array<{ key?: string }>) {
        if (row?.key && !PUBLIC_SITE_SETTING_KEYS.has(row.key)) {
          findings.push({
            severity: 'high',
            file: 'public/roar-snapshot.json',
            rule: 'disallowed_site_setting',
            detail: `site_settings key "${row.key}" is not in PUBLIC_SITE_SETTING_KEYS.`,
          });
        }
      }
      continue;
    }

    const allowedFields = new Set(PUBLIC_SNAPSHOT_FIELD_ALLOWLIST[tableName]);
    const disallowedFound = new Set<string>();
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      for (const field of Object.keys(row as Record<string, unknown>)) {
        if (!allowedFields.has(field)) {
          disallowedFound.add(field);
        }
      }
    }
    for (const field of disallowedFound) {
      findings.push({
        severity: 'high',
        file: 'public/roar-snapshot.json',
        rule: 'disallowed_snapshot_field',
        detail: `Field "${tableName}.${field}" is not in the public allowlist.`,
      });
    }
  }

  for (const forbiddenNeedle of ['admin@roarcoffee.vn', 'webhook_url', 'sender_email', 'sender_phone', 'actor_email']) {
    if (raw.includes(forbiddenNeedle)) {
      findings.push({
        severity: 'high',
        file: 'public/roar-snapshot.json',
        rule: 'private_marker_in_public_snapshot',
        detail: `Found forbidden marker "${forbiddenNeedle}" in public/roar-snapshot.json.`,
      });
    }
  }
}

export function runSensitiveDataScan(rootDir = process.cwd()): {
  ok: boolean;
  scannedFiles: number;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const scannedFiles = scanFilesForSecrets(rootDir, findings);
  scanPublicSnapshot(rootDir, findings);
  return {
    ok: findings.length === 0,
    scannedFiles,
    findings,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = runSensitiveDataScan(process.cwd());
  console.log(JSON.stringify({ ...result, generatedAt: new Date().toISOString() }, null, 2));
  process.exit(result.ok ? 0 : 1);
}
