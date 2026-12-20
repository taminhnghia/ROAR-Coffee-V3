import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * ROAR DOS 4.0 — Non-destructive Dry-Run Inspector for ERP JSON Storage Files.
 * Inspects data/erp/*.json and erp-data/*.json to verify JSON validity, SHA-256 checksums,
 * top-level collection record counts, and duplicate IDs before any future PostgreSQL import.
 *
 * Usage: npx tsx scripts/migrate-erp-json-dryrun.ts --dry-run
 */

const isDryRun = process.argv.includes('--dry-run') || !process.argv.includes('--execute');
if (!isDryRun) {
  console.error('Refusing --execute: PostgreSQL target runtime is not configured in Alpha 2. Run with --dry-run.');
  process.exit(1);
}

const root = process.cwd();
const dirs = [
  path.join(root, 'data', 'erp'),
  path.join(root, 'erp-data'),
];

interface FileAudit {
  file: string;
  sizeBytes: number;
  sha256: string;
  validJson: boolean;
  error?: string;
  collections: Array<{
    key: string;
    count: number;
    duplicateIds: number;
    sampleKeys: string[];
  }>;
  totalRecords: number;
  totalDuplicateIds: number;
}

const results: FileAudit[] = [];

for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  const entries = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  for (const name of entries) {
    const fullPath = path.join(dir, name);
    const relPath = path.relative(root, fullPath);
    const buf = fs.readFileSync(fullPath);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

    const audit: FileAudit = {
      file: relPath,
      sizeBytes: buf.length,
      sha256,
      validJson: false,
      collections: [],
      totalRecords: 0,
      totalDuplicateIds: 0,
    };

    try {
      const parsed = JSON.parse(buf.toString('utf8'));
      audit.validJson = true;

      if (Array.isArray(parsed)) {
        const seen = new Set<string>();
        let dupes = 0;
        for (const item of parsed) {
          if (item && typeof item === 'object' && 'id' in item && item.id !== undefined) {
            const key = String(item.id);
            if (seen.has(key)) dupes++;
            else seen.add(key);
          }
        }
        const sampleKeys = parsed[0] && typeof parsed[0] === 'object' ? Object.keys(parsed[0]).slice(0, 8) : [];
        audit.collections.push({ key: '$root', count: parsed.length, duplicateIds: dupes, sampleKeys });
        audit.totalRecords += parsed.length;
        audit.totalDuplicateIds += dupes;
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (Array.isArray(v)) {
            const seen = new Set<string>();
            let dupes = 0;
            for (const item of v) {
              if (item && typeof item === 'object' && 'id' in item && item.id !== undefined) {
                const key = String(item.id);
                if (seen.has(key)) dupes++;
                else seen.add(key);
              }
            }
            const sampleKeys = v[0] && typeof v[0] === 'object' ? Object.keys(v[0]).slice(0, 8) : [];
            audit.collections.push({ key: k, count: v.length, duplicateIds: dupes, sampleKeys });
            audit.totalRecords += v.length;
            audit.totalDuplicateIds += dupes;
          }
        }
      }
    } catch (err) {
      audit.validJson = false;
      audit.error = err instanceof Error ? err.message : String(err);
    }

    results.push(audit);
  }
}

const summary = {
  mode: 'dry-run',
  generatedAt: new Date().toISOString(),
  filesScanned: results.length,
  validJsonFiles: results.filter((r) => r.validJson).length,
  invalidJsonFiles: results.filter((r) => !r.validJson).length,
  totalRecords: results.reduce((s, r) => s + r.totalRecords, 0),
  totalDuplicateIds: results.reduce((s, r) => s + r.totalDuplicateIds, 0),
  totalBytes: results.reduce((s, r) => s + r.sizeBytes, 0),
  files: results,
};

console.log(JSON.stringify(summary, null, 2));
