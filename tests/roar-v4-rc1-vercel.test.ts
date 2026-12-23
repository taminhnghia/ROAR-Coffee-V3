import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DATA_ADAPTER_CAPABILITIES,
  createDataRepositories,
  probeRuntimeCapabilities,
} from '../src/lib/dataAccessLayer.ts';
import {
  createIsolatedDemoGiftCardRepository,
  GIFT_CARD_PREVIEW_LIMITS,
} from '../src/lib/giftCardPreviewRepository.ts';
import {
  buildPimCatalog,
  getPimByFamily,
  getPimSummaryStats,
  ROAR_PIM_FAMILIES,
} from '../src/lib/roarPim.ts';
import { computeRoarTasteProfile } from '../src/lib/coffeePersonalizationEngine.ts';
import {
  calculateCoffeeShopEconomics,
  COMMERCIAL_CHANNELS,
} from '../src/lib/commercialManagement.ts';
import {
  ROAR_AI_COMMAND_MODES,
  SOCIAL_OS_CHANNELS,
  SOCIAL_OS_SERIES,
  VERIFIED_DAM_CATALOG,
} from '../src/lib/digitalEcosystemRegistry.ts';

function listApiTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listApiTsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

test('B03 Gift Card Preview Repository: 128-bit token separation, revocation, non-payment honesty', async () => {
  const repo = createIsolatedDemoGiftCardRepository();
  const issued = await repo.issue({
    senderName: 'ROAR QA',
    recipientName: 'Lan',
    message: 'Chúc mừng năm mới',
    nominalDisplayVnd: 250000,
    voiceNoteByteLength: 4096,
  });

  assert.equal(issued.record.hasPaymentValue, false);
  assert.equal(issued.record.commercialTransaction, false);
  assert.equal(issued.persistentAcrossInstances, false);
  assert.equal(issued.accessToken.length, 32, '128-bit CSPRNG token must be 32 hex chars');
  assert.notEqual(issued.record.cardCode, issued.accessToken);
  assert.notEqual(issued.record.accessTokenHash, issued.accessToken, 'Never store raw accessToken');
  assert.equal(GIFT_CARD_PREVIEW_LIMITS.tokenEntropyBits, 128);

  const unauth = await repo.lookup(issued.record.cardCode);
  assert.equal(unauth.found, true);
  assert.equal(unauth.tokenAuthorized, false);
  assert.equal(unauth.record?.hasVoiceNote, false, 'Voice note must stay locked without valid token');

  const auth = await repo.lookup(issued.record.cardCode, issued.accessToken);
  assert.equal(auth.tokenAuthorized, true);
  assert.equal(auth.record?.hasVoiceNote, true);

  const badRevoke = await repo.revoke(issued.record.cardCode, '0'.repeat(32));
  assert.equal(badRevoke.ok, false);

  const goodRevoke = await repo.revoke(issued.record.cardCode, issued.accessToken);
  assert.equal(goodRevoke.ok, true);

  const afterRevoke = await repo.lookup(issued.record.cardCode, issued.accessToken);
  assert.equal(afterRevoke.effectiveStatus, 'revoked');
  assert.equal(afterRevoke.tokenAuthorized, false);
});

test('B04 Data Access Layer: 4 adapters, 8 domain repos, static snapshot read-only safety', async () => {
  assert.deepEqual(
    Object.keys(DATA_ADAPTER_CAPABILITIES).sort(),
    ['demo_isolated', 'firebase_preview', 'sqlite', 'static_snapshot']
  );

  const staticBundle = createDataRepositories('static_snapshot');
  assert.equal(staticBundle.publicCatalog.mode, 'static_snapshot');
  const writeAttempt = await staticBundle.publicCatalog.save('x', { test: 1 });
  assert.equal(writeAttempt.ok, false, 'static_snapshot must block writes');

  const demoBundle = createDataRepositories('demo_isolated');
  const saveProfile = await demoBundle.coffeeProfile.save('me', {
    id: 'me',
    archetypeKey: 'bold_courage',
    archetypeLabelVi: 'Bản Lĩnh Đậm Sâu',
    recommendedSlugs: ['roar-dam-bold'],
    brewMethod: 'phin',
    intensity: 5,
    sweetness: 2,
    acidity: 1,
    updatedAt: new Date().toISOString(),
  });
  assert.equal(saveProfile.ok, true);
  const profiles = await demoBundle.coffeeProfile.list();
  assert.equal(profiles.length, 1);

  const probe = await probeRuntimeCapabilities({
    firebaseConfigPresent: true,
    fetchFn: async () =>
      new Response(
        JSON.stringify({
          mode: 'preview',
          deploymentPlatform: 'vercel',
          storageEngine: 'firestore_and_static_snapshot',
          commercialTransactionsAllowed: false,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      ),
  });
  assert.equal(probe.backendReachable, true);
  assert.equal(probe.selectedMode, 'static_snapshot');
  assert.equal(probe.commercialTransactionsAllowed, false);
});

test('B05 Vercel Runtime: api/ function count <= 12 Hobby limit with rewrites intact', () => {
  const apiFiles = listApiTsFiles(path.resolve('api'));
  assert.ok(apiFiles.length <= 12, `Vercel Hobby cap is 12; found ${apiFiles.length}`);
  const vercel = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  assert.ok(vercel.rewrites.some((r) => r.source === '/api/system/operating-mode'));
  assert.ok(vercel.rewrites.some((r) => r.source.includes('/api/gift/digital-cards/')));
});

test('C01 & C03: ROAR PIM covers 13 families; Taste Profile engine runs deterministically without AI key', () => {
  assert.equal(ROAR_PIM_FAMILIES.length, 13);
  const sampleCatalog = buildPimCatalog([
    { id: 1, slug: 'roar-dam-bold', sku: 'RC-DAM', status: 'active', name_vi: 'ROAR Đậm', name_en: 'ROAR Bold', category: 'roasted', price_vnd: 195000, price_usd: 7.5, image_key: '/assets/roasted-ground/roar-dam-bold.jpg' } as any,
    { id: 2, slug: 'green-cu-s18-cbu', sku: 'CU-S18-CBU', status: 'configurable_on_request', name_vi: 'Culi S18 CBU', name_en: 'Culi S18 Washed Green', category: 'green_bean', price_vnd: 172000, price_usd: 6.88, image_key: '/assets/green-beans/culi-cbu.jpg' } as any,
  ]);
  assert.equal(sampleCatalog.length, 2);
  assert.equal(getPimByFamily(sampleCatalog, 'dam').length, 1);
  const stats = getPimSummaryStats(sampleCatalog);
  assert.equal(stats.confirmedActive, 1);
  assert.equal(stats.inquiryOnly, 1, 'Green beans must be inquiry_only, never fake retail stock');

  const profile = computeRoarTasteProfile({
    tasteStyle: 'bold_classic',
    intensity: 5,
    sweetness: 2,
    acidity: 1,
    flavorNote: 'chocolate_nutty',
    brewMethod: 'phin',
    milkPreference: 'condensed_milk',
    budgetVnd: 250000,
    frequency: 'daily',
    purpose: 'daily_focus',
  });
  assert.equal(profile.requiresAiKey, false);
  assert.equal(profile.engineMode, 'deterministic_rule_based');
  assert.ok(profile.primarySlugs.includes('roar-dam-bold'));
});

test('D01–D03 & E01–E05: 14 commercial channels, honest cafe costing, Social OS, DAM & read-only AI modes', () => {
  assert.equal(COMMERCIAL_CHANNELS.length, 14);
  const econ = calculateCoffeeShopEconomics({
    coffeePricePerKgVnd: 240000,
    coffeePriceSource: 'roar_master_data',
    doseGramsPerCup: 20,
    milkAndAddonsVnd: 5000,
    packagingCupVnd: 2000,
    sellingPricePerCupVnd: 35000,
    dailyCupsEstimate: 100,
    monthlyFixedCostVnd: 25_000_000,
  });
  assert.equal(econ.coffeeCostPerCupVnd, 4800);
  assert.equal(econ.totalDirectCostPerCupVnd, 11800);
  assert.equal(econ.grossProfitPerCupVnd, 23200);
  assert.equal(econ.monthlyCoffeeKgDemand, 60);
  assert.ok(econ.breakEvenCupsPerMonth !== null && econ.breakEvenCupsPerMonth > 0);

  assert.equal(SOCIAL_OS_CHANNELS.length, 4);
  assert.equal(SOCIAL_OS_SERIES.length, 7);
  assert.ok(SOCIAL_OS_SERIES.every((s) => s.approvalRequired && !s.autoPublishEnabled));
  assert.equal(VERIFIED_DAM_CATALOG.length, 9);
  for (const asset of VERIFIED_DAM_CATALOG) {
    assert.ok(fs.existsSync(path.resolve(`public${asset.path}`)), `Missing DAM asset file public${asset.path}`);
  }
  assert.equal(ROAR_AI_COMMAND_MODES.length, 8);
  assert.ok(ROAR_AI_COMMAND_MODES.every((m) => m.readOnly && !m.canMutateData && !m.canApproveTransactions));
});
