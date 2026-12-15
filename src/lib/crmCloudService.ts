import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
  testFirestoreConnection,
} from './firebaseClient';
import {
  getDefaultCrmRules,
  sanitizeRuleKey,
  VALID_CRM_TRIGGERS,
  type CrmRuleRecord,
  type CrmRunRecord,
} from './crmCatalog';

const RULES_COLLECTION = 'crm_automation_rules';
const RUNS_COLLECTION = 'crm_automation_runs';

function formatFirestoreTs(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().slice(0, 19).replace('T', ' ');
  }
  if (typeof val === 'string' && val.trim()) return val.slice(0, 40);
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export function canSyncCrmToFirestore(): boolean {
  try {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return false;
    return isFirebaseAdminUser(user);
  } catch {
    return false;
  }
}

function buildSanitizedRulePayload(rule: CrmRuleRecord, uid: string, isUpdate: boolean, existingCreatedAt?: unknown) {
  const ruleKey = sanitizeRuleKey(rule.rule_key || rule.name_en || rule.name_vi);
  const trigger = VALID_CRM_TRIGGERS.has(String(rule.trigger_type))
    ? String(rule.trigger_type)
    : 'all_members';
  const rawLink = String(rule.link_url || '/promotions').trim();
  const safeLink = rawLink.startsWith('/') ? rawLink.slice(0, 160) : '/promotions';

  return {
    ruleKey,
    ruleIdNum: Math.max(1, Math.min(999999999, Math.round(Number(rule.id) || Date.now() % 100000000))),
    nameVi: String(rule.name_vi || 'Kịch bản CSKH ROAR').trim().slice(0, 140) || 'Kịch bản CSKH ROAR',
    nameEn: String(rule.name_en || rule.name_vi || 'ROAR CRM Rule').trim().slice(0, 140) || 'ROAR CRM Rule',
    triggerType: trigger,
    daysThreshold: Math.max(1, Math.min(365, Math.round(Number(rule.days_threshold) || 7))),
    voucherCode: String(rule.voucher_code || '').trim().toUpperCase().slice(0, 40),
    bonusPoints: Math.max(0, Math.min(1000, Math.round(Number(rule.bonus_points) || 0))),
    titleVi: String(rule.title_vi || 'Thông báo từ ROAR COFFEE').trim().slice(0, 160) || 'Thông báo từ ROAR COFFEE',
    titleEn: String(rule.title_en || rule.title_vi || 'ROAR COFFEE Care').trim().slice(0, 160) || 'ROAR COFFEE Care',
    messageVi: String(rule.message_vi || 'ROAR COFFEE gửi tặng bạn ưu đãi đặc biệt.').trim().slice(0, 800) || 'ROAR COFFEE gửi tặng bạn ưu đãi đặc biệt.',
    messageEn: String(rule.message_en || rule.message_vi || 'Special care offer from ROAR COFFEE.').trim().slice(0, 800) || 'Special care offer from ROAR COFFEE.',
    linkUrl: safeLink,
    active: Boolean(rule.active),
    lastRunAt: rule.last_run_at ? String(rule.last_run_at).slice(0, 40) : '',
    totalSent: Math.max(0, Math.min(10000000, Math.round(Number(rule.total_sent) || 0))),
    updatedBy: uid,
    createdAt: isUpdate && existingCreatedAt ? existingCreatedAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function docToCrmRule(docId: string, d: Record<string, any>, fallbackIndex: number): CrmRuleRecord {
  return {
    id: Number(d.ruleIdNum) || fallbackIndex + 1,
    rule_key: String(d.ruleKey || docId),
    name_vi: String(d.nameVi || ''),
    name_en: String(d.nameEn || d.nameVi || ''),
    trigger_type: String(d.triggerType || 'all_members'),
    days_threshold: Number(d.daysThreshold ?? 7),
    voucher_code: String(d.voucherCode || ''),
    bonus_points: Number(d.bonusPoints ?? 0),
    title_vi: String(d.titleVi || ''),
    title_en: String(d.titleEn || d.titleVi || ''),
    message_vi: String(d.messageVi || ''),
    message_en: String(d.messageEn || d.messageVi || ''),
    link_url: String(d.linkUrl || '/promotions'),
    active: d.active ? 1 : 0,
    last_run_at: d.lastRunAt ? String(d.lastRunAt) : null,
    total_sent: Number(d.totalSent ?? 0),
    updated_at: d.updatedAt ? formatFirestoreTs(d.updatedAt) : undefined,
    created_at: d.createdAt ? formatFirestoreTs(d.createdAt) : undefined,
  };
}

function docToCrmRun(docId: string, d: Record<string, any>, fallbackIndex: number): CrmRunRecord {
  return {
    id: Number(d.runNumId) || Date.now() - fallbackIndex,
    run_id: docId,
    rule_key: String(d.ruleKey || ''),
    rule_name: String(d.ruleName || ''),
    matched_count: Number(d.matchedCount ?? 0),
    sent_count: Number(d.sentCount ?? 0),
    actor_email: String(d.actorEmail || ''),
    summary_text: String(d.summaryText || ''),
    created_at: formatFirestoreTs(d.createdAt),
  };
}

/**
 * Fetches CRM rules and recent run logs from Cloud Firestore (Vercel Production persistent store).
 * If the admin is verified and Firestore has 0 rules yet, automatically seeds the 8 default rules.
 */
export async function loadCrmFromFirestore(): Promise<{
  synced: boolean;
  rules: CrmRuleRecord[];
  runs: CrmRunRecord[];
}> {
  if (!canSyncCrmToFirestore()) {
    return { synced: false, rules: [], runs: [] };
  }
  await testFirestoreConnection();
  const db = getFirebaseDb();
  try {
    const rulesSnap = await getDocs(query(collection(db, RULES_COLLECTION), limit(100)));
    let rules = rulesSnap.docs.map((snapDoc, idx) =>
      docToCrmRule(snapDoc.id, snapDoc.data() as Record<string, any>, idx)
    );

    if (rules.length === 0) {
      const defaults = getDefaultCrmRules();
      await Promise.all(defaults.map((r) => upsertCrmRuleToFirestore(r)));
      rules = defaults;
    }

    rules.sort((a, b) => a.id - b.id);

    const runsSnap = await getDocs(
      query(collection(db, RUNS_COLLECTION), orderBy('createdAt', 'desc'), limit(40))
    );
    const runs = runsSnap.docs.map((snapDoc, idx) =>
      docToCrmRun(snapDoc.id, snapDoc.data() as Record<string, any>, idx)
    );

    return { synced: true, rules, runs };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, RULES_COLLECTION);
    return { synced: false, rules: [], runs: [] };
  }
}

export async function upsertCrmRuleToFirestore(rule: CrmRuleRecord): Promise<boolean> {
  if (!canSyncCrmToFirestore()) return false;
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return false;

  const db = getFirebaseDb();
  const ruleKey = sanitizeRuleKey(rule.rule_key || rule.name_en || rule.name_vi);
  const ref = doc(db, RULES_COLLECTION, ruleKey);
  try {
    const snap = await getDoc(ref);
    const existingData = snap.exists() ? snap.data() : null;
    const payload = buildSanitizedRulePayload(
      { ...rule, rule_key: ruleKey },
      uid,
      snap.exists(),
      existingData?.createdAt
    );
    await setDoc(ref, payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${RULES_COLLECTION}/${ruleKey}`);
    return false;
  }
}

export async function deleteCrmRuleFromFirestore(ruleKey: string): Promise<boolean> {
  if (!canSyncCrmToFirestore()) return false;
  const cleanKey = sanitizeRuleKey(ruleKey);
  const db = getFirebaseDb();
  try {
    await deleteDoc(doc(db, RULES_COLLECTION, cleanKey));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${RULES_COLLECTION}/${cleanKey}`);
    return false;
  }
}

export async function logCrmRunToFirestore(run: Omit<CrmRunRecord, 'id' | 'created_at'> & { id?: number }): Promise<boolean> {
  if (!canSyncCrmToFirestore()) return false;
  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) return false;

  const db = getFirebaseDb();
  const runNumId = Math.max(1, Math.round(Number(run.id) || Date.now()));
  const runId = `run_${runNumId}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, RUNS_COLLECTION, runId);
  try {
    await setDoc(ref, {
      runId,
      runNumId,
      ruleKey: sanitizeRuleKey(run.rule_key),
      ruleName: String(run.rule_name || 'CRM Workflow').trim().slice(0, 140) || 'CRM Workflow',
      matchedCount: Math.max(0, Math.min(1000000, Math.round(Number(run.matched_count) || 0))),
      sentCount: Math.max(0, Math.min(1000000, Math.round(Number(run.sent_count) || 0))),
      actorUid: uid,
      actorEmail: String(run.actor_email || auth.currentUser?.email || 'admin@roarcoffee.vn').trim().slice(0, 120),
      summaryText: String(run.summary_text || 'Đã thực thi kịch bản CSKH.').trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${RUNS_COLLECTION}/${runId}`);
    return false;
  }
}

export async function syncAllRulesToFirestore(rules: CrmRuleRecord[]): Promise<number> {
  if (!canSyncCrmToFirestore()) return 0;
  let okCount = 0;
  for (const r of rules) {
    const ok = await upsertCrmRuleToFirestore(r);
    if (ok) okCount += 1;
  }
  return okCount;
}
