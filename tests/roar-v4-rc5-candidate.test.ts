import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import Database from 'better-sqlite3';

import {
  ROAR_BRAND_MASTER,
  ROAR_FLAGSHIP_MAPPINGS,
  ROAR_OFFICIAL_MASCOTS,
} from '../src/lib/roarBrandMaster.ts';
import {
  buildPimCatalog,
  buildPimDataConflictReport,
  inferPimFamily,
  normalizeProductToPim,
  ROAR_PIM_FAMILIES,
} from '../src/lib/roarPim.ts';
import { createIsolatedDemoGiftCardRepository } from '../src/lib/giftCardPreviewRepository.ts';
import giftCardsHandler from '../api/gift/digital-cards.ts';
import {
  computeRoarTasteProfile,
  resolveTasteRecommendationsAgainstCatalog,
} from '../src/lib/coffeePersonalizationEngine.ts';
import { calculateCoffeeShopEconomics } from '../src/lib/commercialManagement.ts';
import {
  DAM_ASSET_INVENTORY_SUMMARY,
  exportSocialDraftsToCsv,
  ROAR_AI_COMMAND_MODES,
  VERIFIED_DAM_CATALOG,
} from '../src/lib/digitalEcosystemRegistry.ts';

function invokeHandler(
  url: string,
  method: string,
  body?: unknown,
  headers?: Record<string, string>
): Promise<{ status: number; headers: Record<string, string>; json: any }> {
  return new Promise((resolve) => {
    const req = new EventEmitter() as any;
    req.url = url;
    req.method = method;
    req.headers = headers || {};
    req.socket = { remoteAddress: '127.0.0.1' };
    req.body = body;
    const outHeaders: Record<string, string> = {};
    let data = '';
    const res = {
      statusCode: 200,
      setHeader(k: string, v: string) {
        outHeaders[k.toLowerCase()] = String(v);
      },
      end(chunk?: string) {
        if (chunk) data += chunk;
        resolve({
          status: res.statusCode,
          headers: outHeaders,
          json: data ? JSON.parse(data) : null,
        });
      },
    } as any;
    giftCardsHandler(req, res);
  });
}

test('RC2 B01 Brand Master: 8 mascots and exact 4 flagship mappings', () => {
  assert.equal(ROAR_BRAND_MASTER.taglineVi, 'Khơi bản lĩnh. Đậm chất riêng.');
  assert.equal(ROAR_BRAND_MASTER.taglineEn, 'Igniting Courage. Defining Character.');
  assert.equal(ROAR_OFFICIAL_MASCOTS.length, 8);

  const map = Object.fromEntries(ROAR_FLAGSHIP_MAPPINGS.map((m) => [m.familyKey, m.mascotCode]));
  assert.deepEqual(map, {
    dam: 'TIGER',
    phin: 'LION',
    espresso: 'FOX',
    espresso_gold: 'EAGLE',
  });

  // Unapproved families must NOT auto-assign mascots
  const unapproved = ROAR_PIM_FAMILIES.filter(
    (f) => !['dam', 'phin', 'espresso', 'espresso_gold'].includes(f.key)
  );
  assert.ok(unapproved.every((f) => f.mascotCode === null && f.mascotStatus === 'pending_approval'));

  // Unconfirmed hex values must stay null (never fabricated)
  const dam = ROAR_FLAGSHIP_MAPPINGS.find((m) => m.familyKey === 'dam')!;
  assert.equal(dam.approvedBrandHex, null);
  assert.equal(dam.hexStatus, 'needs_confirmation');
});

test('RC2 B02/B03 PIM Accuracy: removes commercial fallbacks and reconciles real SQLite products', () => {
  const sparse = normalizeProductToPim({
    id: 999,
    slug: 'unknown-pepper-item',
    name_vi: 'Tiêu đen hữu cơ',
    category: 'pepper',
  } as any);

  assert.equal(sparse.family, 'unclassified', 'Unknown category must NEVER default to dam');
  assert.equal(sparse.sku, null, 'Missing SKU must NEVER auto-generate fake SKU');
  assert.equal(sparse.netWeightLabel, null, 'Missing weight must NEVER default to 250g/1kg');
  assert.equal(sparse.origin, null, 'Missing origin must NEVER default to Tay Nguyen');
  assert.equal(sparse.ingredients, null, 'Missing ingredients must NEVER default to 100% pure coffee');
  assert.equal(sparse.shelfLife, null, 'Missing shelf life must NEVER default to 12 months');
  assert.equal(sparse.packaging, null);
  assert.equal(sparse.productActiveStatus, 'missing_status', 'Missing status must NEVER default to active');
  assert.equal(sparse.availability, 'unconfirmed');
  assert.equal(sparse.source, 'snapshot_unverified', 'Snapshot must NEVER claim sqlite_master_live');
  assert.equal(inferPimFamily({ slug: 'mystery-sku', category: 'other' as any }), 'unclassified');

  // Reconcile against real SQLite catalog (read-only)
  const db = new Database(path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db'), { readonly: true });
  const rows = db
    .prepare('SELECT id, sku, slug, name_vi, name_en, category, status, price_vnd, price_usd, origin_region, screen_size, image_key, roast_profile_vi FROM products')
    .all() as any[];
  db.close();

  assert.ok(rows.length >= 90, 'Real SQLite products must exist');
  const pim = buildPimCatalog(rows, { source: 'sqlite_master_live' });
  const report = buildPimDataConflictReport(pim);
  assert.equal(report.totalChecked, rows.length);
  assert.equal(report.highCount, 0, 'All SQLite products currently have unique SKU, active/config status, and price > 0');
  assert.ok(report.mediumCount > 0, 'Must transparently surface unclassified pepper & missing origin rows');
});

test('RC4 D01 Gift Card Privacy Fix: unauthenticated lookup redacts ALL private fields in both repo and API', async () => {
  const repo = createIsolatedDemoGiftCardRepository();
  const issued = await repo.issue({
    senderName: 'Nguyen Van A',
    recipientName: 'Tran Thi B',
    message: 'Loi chuc rieng tu',
    nominalDisplayVnd: 500000,
    voiceNoteByteLength: 2048,
  });

  const unauth = await repo.lookup(issued.record.cardCode);
  assert.equal(unauth.tokenAuthorized, false);
  assert.equal(unauth.record?.senderName, '', 'Must redact senderName without valid token');
  assert.equal(unauth.record?.recipientName, '', 'Must redact recipientName without valid token');
  assert.equal(unauth.record?.message, '', 'Must redact message without valid token');
  assert.equal(unauth.record?.hasVoiceNote, false);
  assert.equal((unauth.record as any)?.accessTokenHash, undefined);

  // Real serverless handler check
  const apiIssue = await invokeHandler('/api/gift/digital-cards?action=issue', 'POST', {
    senderName: 'Alice Secret',
    recipientName: 'Bob Secret',
    recipientContact: '0909123456',
    message: 'Top secret note',
    amountVnd: 300000,
    voiceNoteData: 'data:audio/wav;base64,UklGRg==',
    voiceDurationSec: 3,
  });
  assert.equal(apiIssue.status, 201);
  assert.equal(apiIssue.headers['cache-control'], 'no-store');
  assert.equal(apiIssue.headers['referrer-policy'], 'no-referrer');
  assert.equal(apiIssue.json.hasPaymentValue, false);

  const apiUnauth = await invokeHandler('/api/gift/digital-cards?action=lookup', 'POST', {
    cardCode: apiIssue.json.card.card_code,
    recipientContact: '0909123456',
  });
  assert.equal(apiUnauth.status, 200);
  assert.equal(apiUnauth.json.tokenAuthorized, false);
  assert.equal(apiUnauth.json.card.sender_name, undefined);
  assert.equal(apiUnauth.json.card.recipient_name, undefined);
  assert.equal(apiUnauth.json.card.message, undefined);
  assert.equal(apiUnauth.json.card.recipient_contact, undefined);
  assert.equal(apiUnauth.json.card.voice_note_data, undefined);
  assert.equal(apiUnauth.json.card.has_voice_note, undefined);
  assert.equal(apiUnauth.json.card.access_token_hash, undefined);

  const apiAuth = await invokeHandler('/api/gift/digital-cards?action=lookup', 'POST', {
    cardCode: apiIssue.json.card.card_code,
    accessToken: apiIssue.json.accessToken,
  });
  assert.equal(apiAuth.json.tokenAuthorized, true);
  assert.equal(apiAuth.json.card.message, 'Top secret note');
  assert.equal(apiAuth.json.card.sender_name, 'Alice Secret');
});

test('RC3 C03 & C05: Taste catalog validation + budget check; Cafe economics profit separation & edge cases', () => {
  const rec = computeRoarTasteProfile({
    tasteStyle: 'bold_classic',
    intensity: 5,
    sweetness: 2,
    acidity: 1,
    flavorNote: 'chocolate_nutty',
    brewMethod: 'phin',
    milkPreference: 'condensed_milk',
    budgetVnd: 180000,
    frequency: 'daily',
    purpose: 'daily_focus',
  });
  assert.ok(rec.reasoningVi.length > 10);

  const matched = resolveTasteRecommendationsAgainstCatalog(
    ['roar-dam-bold', 'roasted-beans-culi-s18'],
    [
      { slug: 'roar-dam-bold', sku: 'RC-RST-DAM', name_vi: 'ROAR Đậm', price_vnd: 195000, status: 'active' },
      { slug: 'roasted-beans-culi-s18', sku: 'RC-RBN-CUS18', name_vi: 'Culi S18', price_vnd: 275000, status: 'draft' },
    ],
    180000
  );
  assert.equal(matched.length, 1, 'Draft/inactive SKU must be excluded from customer recommendations');
  assert.equal(matched[0].overBudget, true);
  assert.equal(matched[0].budgetDiffVnd, 15000);

  // Cafe economics: Gross Profit != Contribution Margin != Estimated Net Profit
  const econ = calculateCoffeeShopEconomics({
    coffeePricePerKgVnd: 240000,
    coffeePriceSource: 'roar_master_data',
    doseGramsPerCup: 20,
    milkAndAddonsVnd: 5000,
    packagingCupVnd: 2000,
    variableOpexPerCupVnd: 3200,
    sellingPricePerCupVnd: 35000,
    dailyCupsEstimate: 100,
    monthlyFixedCostVnd: 25_000_000,
  });
  assert.equal(econ.grossProfitPerCupVnd, 23200);
  assert.equal(econ.contributionMarginPerCupVnd, 20000);
  assert.equal(econ.estimatedNetOperatingProfitVnd, 35_000_000);

  const lossCase = calculateCoffeeShopEconomics({
    coffeePricePerKgVnd: 300000,
    coffeePriceSource: 'user_assumption',
    doseGramsPerCup: 20,
    milkAndAddonsVnd: 10000,
    packagingCupVnd: 2000,
    sellingPricePerCupVnd: 12000,
    dailyCupsEstimate: 0,
    monthlyFixedCostVnd: -5000,
  });
  assert.equal(lossCase.breakEvenCupsPerMonth, null);
  assert.ok(lossCase.validationWarnings.length >= 2);
});

test('RC3 C07/C08/C09: Social OS formula-safe CSV export, honest DAM review status, AI read-only schemas', () => {
  const csv = exportSocialDraftsToCsv([
    {
      id: 'S-01',
      channelKey: 'roar_coffee_vietnam',
      seriesCode: 'CJ',
      titleVi: '=HYPERLINK("bad")',
      captionVi: 'Khơi bản lĩnh. Đậm chất riêng.',
      captionEn: 'Igniting Courage. Defining Character.',
      imagePrompt: 'Minimalist coffee pack',
      videoPrompt: 'Pour over slow motion',
      mediaPath: '/assets/roasted-ground/roar-phin-heritage.jpg',
      scheduledDate: '2026-12-25',
      status: 'pending_review',
      brandValidated: true,
    },
  ]);
  assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'), 'Formula injection in CSV export must be neutralized');

  assert.equal(DAM_ASSET_INVENTORY_SUMMARY.totalFilesInPublicAssets, 206);
  assert.ok(VERIFIED_DAM_CATALOG.every((a) => a.approvalStatus === 'pending_review'));
  assert.ok(VERIFIED_DAM_CATALOG.every((a) => a.usageRights === 'needs_rights_verification'));

  assert.equal(ROAR_AI_COMMAND_MODES.length, 8);
  assert.ok(
    ROAR_AI_COMMAND_MODES.every(
      (m) => m.readOnly && m.allowedDataScope.length > 0 && m.inputSchemaSummary.length > 0 && m.outputSchemaSummary.length > 0
    )
  );
});
