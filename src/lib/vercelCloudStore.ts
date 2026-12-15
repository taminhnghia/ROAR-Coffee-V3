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
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
  testFirestoreConnection,
} from './firebaseClient';
import { fireAdminNotify } from './vietqr';

const CLOUD_OUTBOX_KEY = 'roar_cloud_sync_outbox_v1';
const MAX_OUTBOX_ITEMS = 60;

type OutboxOpType =
  | 'push_order'
  | 'push_wallet_topup'
  | 'push_inquiry'
  | 'push_newsletter'
  | 'push_member_signup'
  | 'admin_order_update'
  | 'admin_wallet_approve'
  | 'admin_wallet_sync'
  | 'admin_inquiry_update'
  | 'admin_inquiry_delete'
  | 'admin_newsletter_delete';

interface CloudOutboxItem {
  id: string;
  op: OutboxOpType;
  payload: Record<string, unknown>;
  attempts: number;
  createdAt: number;
}

function readOutbox(): CloudOutboxItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CLOUD_OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOutbox(items: CloudOutboxItem[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (items.length === 0) {
      window.localStorage.removeItem(CLOUD_OUTBOX_KEY);
    } else {
      window.localStorage.setItem(CLOUD_OUTBOX_KEY, JSON.stringify(items.slice(-MAX_OUTBOX_ITEMS)));
    }
  } catch {
    // ignore storage quota errors
  }
}

function enqueueOutbox(op: OutboxOpType, dedupeKey: string, payload: Record<string, unknown>): void {
  const items = readOutbox();
  const id = `${op}:${dedupeKey}`;
  const existingIdx = items.findIndex((x) => x.id === id);
  const entry: CloudOutboxItem = {
    id,
    op,
    payload,
    attempts: existingIdx >= 0 ? items[existingIdx].attempts + 1 : 1,
    createdAt: existingIdx >= 0 ? items[existingIdx].createdAt : Date.now(),
  };
  if (existingIdx >= 0) {
    items[existingIdx] = entry;
  } else {
    items.push(entry);
  }
  writeOutbox(items);
}

export function getPendingCloudSyncCount(): number {
  return readOutbox().length;
}

function safeId(raw: string, prefix: string, maxLen = 48): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const base = cleaned.length >= 4 ? cleaned : `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return base.slice(0, maxLen);
}

function clampStr(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

function normalizePhoneForRules(raw: unknown): string {
  const cleaned = clampStr(raw, 32);
  return cleaned.length >= 6 ? cleaned : '00000000';
}

function normalizeEmailForRules(raw: unknown, fallback = 'guest@roarcoffee.vn'): string {
  const cleaned = clampStr(raw, 120).toLowerCase();
  return cleaned.length >= 3 && cleaned.includes('@') ? cleaned : fallback;
}

function clampInt(raw: unknown, min: number, max: number): number {
  const n = Math.round(Number(raw || 0));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function toIsoString(ts: unknown): string {
  if (!ts) return new Date().toISOString();
  if (typeof ts === 'string') return ts;
  if (typeof (ts as Timestamp)?.toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

const VALID_INQUIRY_TYPES = new Set([
  'contact',
  'horeca',
  'wholesale_partner',
  'green_quotation',
  'oem_private_label',
  'export_inquiry',
  'sample_request',
  'corporate_gifting',
]);

const VALID_INQUIRY_STATUSES = new Set(['new', 'contacted', 'quoted', 'won', 'closed']);
const VALID_ORDER_STATUSES = new Set(['Pending', 'Confirmed', 'Roasting', 'Shipping', 'Completed', 'Cancelled']);
const VALID_PAYMENT_STATUSES = new Set(['unpaid', 'pending_verification', 'paid', 'paid_wallet', 'refunded']);

function normalizeOrderStatusForRules(raw?: string): string | undefined {
  if (!raw) return undefined;
  const val = String(raw).trim();
  if (VALID_ORDER_STATUSES.has(val)) return val;
  if (val === 'Returned' || val === 'Refunded') return 'Cancelled';
  if (val === 'Processing' || val === 'Packing') return 'Roasting';
  if (val === 'Delivered') return 'Completed';
  return 'Pending';
}

function normalizePaymentStatusForRules(raw?: string): string | undefined {
  if (!raw) return undefined;
  const val = String(raw).trim();
  if (VALID_PAYMENT_STATUSES.has(val)) return val;
  if (val === 'paid_points' || val === 'settled') return 'paid';
  return 'unpaid';
}

function normalizeInquiryStatusForRules(raw?: string): string {
  const val = String(raw || '').trim().toLowerCase();
  if (VALID_INQUIRY_STATUSES.has(val)) return val;
  if (val === 'approved' || val === 'completed') return 'won';
  if (val === 'rejected' || val === 'resolved' || val === 'cancelled') return 'closed';
  if (val === 'in_progress' || val === 'pending') return 'contacted';
  return 'contacted';
}

export async function pushCloudInquiry(
  input: {
    inquiryId?: string;
    inquiryType?: string;
    companyName?: string;
    contactName: string;
    email: string;
    phone: string;
    country?: string;
    businessType?: string;
    productSku?: string;
    estimatedVolume?: string;
    message: string;
    skipNotify?: boolean;
  },
  options?: { fromOutbox?: boolean }
): Promise<string | null> {
  const inquiryId = safeId(
    input.inquiryId || `inq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    'inq',
    64
  );
  const normalizedType = VALID_INQUIRY_TYPES.has(String(input.inquiryType || ''))
    ? String(input.inquiryType)
    : 'contact';

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('push_inquiry', inquiryId, { ...input, inquiryId, skipNotify: true });
    }
    return null;
  }

  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'cloud_inquiries', inquiryId), {
      inquiryId,
      inquiryType: normalizedType,
      companyName: clampStr(input.companyName, 140),
      contactName: clampStr(input.contactName || 'Khách hàng', 120) || 'Khách hàng',
      email: normalizeEmailForRules(input.email),
      phone: normalizePhoneForRules(input.phone),
      country: clampStr(input.country || 'Vietnam', 80),
      businessType: clampStr(input.businessType, 100),
      productSku: clampStr(input.productSku, 64),
      estimatedVolume: clampStr(input.estimatedVolume, 80),
      message: clampStr(input.message || 'Yêu cầu liên hệ', 2500) || 'Yêu cầu liên hệ',
      status: 'new',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (!input.skipNotify && !options?.fromOutbox) {
      fireAdminNotify({
        eventType: 'inquiry',
        reference: inquiryId,
        title: `[${normalizedType}] ${clampStr(input.companyName || input.contactName, 80)}`,
        customerName: clampStr(input.contactName || 'Khách hàng', 120),
        contact: `${normalizePhoneForRules(input.phone)} · ${normalizeEmailForRules(input.email)}`,
        summary: clampStr(input.message, 400),
      });
    }
    return inquiryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cloud_inquiries/${inquiryId}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('push_inquiry', inquiryId, { ...input, inquiryId, skipNotify: true });
    }
    return null;
  }
}

export async function pushCloudPaymentConfirmation(input: {
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  amountVnd: number;
  transferReference: string;
}): Promise<string | null> {
  const orderNumber = safeId(input.orderNumber, 'RC', 48);
  const ref = clampStr(input.transferReference || 'Đã chuyển khoản', 120);
  const ticketId = safeId(`pay_${orderNumber}_${Date.now().toString(36)}`, 'pay', 64);

  const structuredPayload = JSON.stringify({
    kind: 'PAYMENT_CONFIRM',
    orderNumber,
    amountVnd: clampInt(input.amountVnd, 0, 500000000),
    transferReference: ref,
    submittedAt: new Date().toISOString(),
  });

  const savedId = await pushCloudInquiry({
    inquiryId: ticketId,
    inquiryType: 'contact',
    companyName: 'PAYMENT_CONFIRM',
    contactName: clampStr(input.customerName || 'Khách ROAR', 120),
    email: normalizeEmailForRules(input.email),
    phone: normalizePhoneForRules(input.phone),
    country: 'Vietnam',
    businessType: 'payment_verification',
    productSku: orderNumber,
    estimatedVolume: `${clampInt(input.amountVnd, 0, 500000000)}`,
    message: `[PAYMENT_CONFIRM] ${structuredPayload}`,
    skipNotify: true,
  });

  fireAdminNotify({
    eventType: 'payment_confirmed',
    reference: orderNumber,
    title: `Khách báo đã CK đơn ${orderNumber}`,
    customerName: clampStr(input.customerName || 'Khách ROAR', 120),
    contact: `${normalizePhoneForRules(input.phone)} · ${normalizeEmailForRules(input.email)}`,
    amountVnd: clampInt(input.amountVnd, 0, 500000000),
    summary: `Đơn ${orderNumber} · ${clampInt(input.amountVnd, 0, 500000000).toLocaleString('vi-VN')}₫ · Mã GD: ${ref}`,
  });

  return savedId;
}

export async function pushCloudWalletWithdrawal(input: {
  referenceCode: string;
  memberCode: string;
  fullName: string;
  email: string;
  phone?: string;
  amountVnd: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  note?: string;
}): Promise<string | null> {
  const refCode = safeId(input.referenceCode, 'WDR', 48);
  const ticketId = safeId(`wdr_${refCode}`, 'wdr', 64);
  const amountVnd = clampInt(input.amountVnd, 100000, 500000000);

  const structuredPayload = JSON.stringify({
    kind: 'WALLET_WITHDRAW',
    referenceCode: refCode,
    memberCode: clampStr(input.memberCode, 48),
    fullName: clampStr(input.fullName || 'ROAR Member', 120),
    email: normalizeEmailForRules(input.email, 'member@roarcoffee.vn'),
    amountVnd,
    bankName: clampStr(input.bankName, 80),
    bankAccountNumber: clampStr(input.bankAccountNumber, 40),
    bankAccountName: clampStr(input.bankAccountName, 100),
    note: clampStr(input.note, 200),
    submittedAt: new Date().toISOString(),
  });

  const savedId = await pushCloudInquiry({
    inquiryId: ticketId,
    inquiryType: 'contact',
    companyName: 'WALLET_WITHDRAW',
    contactName: clampStr(input.fullName || 'ROAR Member', 120),
    email: normalizeEmailForRules(input.email, 'member@roarcoffee.vn'),
    phone: normalizePhoneForRules(input.phone || input.bankAccountNumber),
    country: 'Vietnam',
    businessType: clampStr(input.memberCode || 'ROAR_MEMBER', 100),
    productSku: refCode,
    estimatedVolume: `${amountVnd}`,
    message: `[WALLET_WITHDRAW] ${structuredPayload}`,
    skipNotify: true,
  });

  fireAdminNotify({
    eventType: 'wallet_withdraw',
    reference: refCode,
    title: `Rút Ví ROAR (${clampStr(input.memberCode, 32)})`,
    customerName: clampStr(input.fullName || 'ROAR Member', 120),
    contact: normalizeEmailForRules(input.email, 'member@roarcoffee.vn'),
    amountVnd,
    summary: `NH: ${clampStr(input.bankName, 80)} · STK: ${clampStr(input.bankAccountNumber, 40)} · Chủ TK: ${clampStr(input.bankAccountName, 100)}`,
  });

  return savedId;
}

export async function pushCloudSubscription(input: {
  memberCode: string;
  fullName: string;
  email: string;
  phone?: string;
  productSlug: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  frequencyDays: number;
  unitPriceVnd: number;
  shippingAddress: string;
  nextDeliveryDate: string;
}): Promise<string | null> {
  const subId = safeId(`csub_${input.memberCode}_${Date.now().toString(36)}`, 'csub', 64);
  const totalVnd = clampInt(input.unitPriceVnd * input.quantity, 0, 500000000);
  const summary = `Gói giao định kỳ ${clampStr(input.productName, 100)} (${clampStr(input.variantLabel, 60)}) x${clampInt(input.quantity, 1, 50)} · Chu kỳ ${clampInt(input.frequencyDays, 7, 90)} ngày · Kỳ đầu ${clampStr(input.nextDeliveryDate, 20)} · ĐC: ${clampStr(input.shippingAddress, 240)}`;
  return pushCloudInquiry({
    inquiryId: subId,
    inquiryType: 'contact',
    companyName: 'COFFEE_SUBSCRIPTION',
    contactName: clampStr(input.fullName || 'ROAR Member', 120),
    email: normalizeEmailForRules(input.email, 'member@roarcoffee.vn'),
    phone: normalizePhoneForRules(input.phone),
    country: 'Vietnam',
    businessType: clampStr(input.memberCode || 'ROAR_MEMBER', 100),
    productSku: clampStr(input.productSlug, 64),
    estimatedVolume: `${totalVnd} VND / ${clampInt(input.frequencyDays, 7, 90)}d`,
    message: `[SUBSCRIPTION] ${summary}`,
  });
}

export async function pushCloudNewsletter(
  email: string,
  lang: 'vi' | 'en' = 'vi',
  options?: { subId?: string; fromOutbox?: boolean }
): Promise<string | null> {
  const subId = safeId(
    options?.subId || `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    'sub',
    64
  );
  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('push_newsletter', subId, { email, lang, subId });
    }
    return null;
  }
  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'cloud_newsletter', subId), {
      subId,
      email: normalizeEmailForRules(email),
      lang: lang === 'en' ? 'en' : 'vi',
      createdAt: serverTimestamp(),
    });
    return subId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cloud_newsletter/${subId}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('push_newsletter', subId, { email, lang, subId });
    }
    return null;
  }
}

export async function pushCloudOrder(
  order: {
    order_number: string;
    member_code?: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    shipping_address: string;
    currency?: string;
    subtotal: number;
    discount_amount?: number;
    shipping_fee?: number;
    total: number;
    voucher_code?: string;
    payment_method?: string;
    payment_status?: string;
    tracking_code?: string;
    notes?: string;
    items: Array<Record<string, unknown>>;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const orderNumber = safeId(order.order_number, 'RC', 48);
  const cleanItems = (Array.isArray(order.items) && order.items.length > 0 ? order.items : [{ sku: 'ITEM', quantity: 1 }])
    .slice(0, 50)
    .map((it) => ({
      sku: clampStr(it.sku || 'SKU', 64) || 'SKU',
      name: clampStr(it.product_name_vi || it.name || it.productName || 'ROAR Coffee', 140) || 'ROAR Coffee',
      variant: clampStr(it.variant_label || it.variant || '', 80),
      quantity: clampInt(it.quantity ?? 1, 1, 9999),
      unitPriceVnd: clampInt(it.unit_price_vnd ?? it.unitPrice ?? 0, 0, 100000000),
      lineTotalVnd: clampInt(it.line_total_vnd ?? it.lineTotal ?? 0, 0, 500000000),
    }));

  const paymentStatus =
    order.payment_status === 'paid_wallet' || order.payment_status === 'pending_verification'
      ? order.payment_status
      : 'unpaid';

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('push_order', orderNumber, order as unknown as Record<string, unknown>);
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'cloud_orders', orderNumber), {
      orderNumber,
      memberCode: clampStr(order.member_code, 48),
      customerName: clampStr(order.customer_name || 'Khách ROAR', 120) || 'Khách ROAR',
      customerEmail: normalizeEmailForRules(order.customer_email),
      customerPhone: normalizePhoneForRules(order.customer_phone),
      shippingAddress: clampStr(order.shipping_address, 400),
      currency: order.currency === 'USD' ? 'USD' : 'VND',
      subtotalVnd: clampInt(order.subtotal, 0, 500000000),
      discountVnd: clampInt(order.discount_amount ?? 0, 0, 500000000),
      shippingFeeVnd: clampInt(order.shipping_fee ?? 0, 0, 50000000),
      totalVnd: clampInt(order.total, 0, 500000000),
      voucherCode: clampStr(order.voucher_code, 64),
      paymentMethod: clampStr(order.payment_method || 'vietqr', 40) || 'vietqr',
      paymentStatus,
      orderStatus: 'Pending',
      trackingCode: clampStr(order.tracking_code, 64),
      notes: clampStr(order.notes, 800),
      items: cleanItems,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Zero-PII public tracking projection
    await setDoc(doc(db, 'cloud_order_tracking', orderNumber), {
      orderNumber,
      orderStatus: 'Pending',
      paymentStatus,
      trackingCode: clampStr(order.tracking_code, 64),
      totalVnd: clampInt(order.total, 0, 500000000),
      itemCount: clampInt(cleanItems.reduce((sum, i) => sum + i.quantity, 0), 1, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (!options?.fromOutbox) {
      fireAdminNotify({
        eventType: 'order',
        reference: orderNumber,
        title: `Đơn ${orderNumber} (${cleanItems.length} SP · ${clampStr(order.payment_method || 'vietqr', 32)})`,
        customerName: clampStr(order.customer_name || 'Khách ROAR', 120),
        contact: `${normalizePhoneForRules(order.customer_phone)} · ${normalizeEmailForRules(order.customer_email)}`,
        amountVnd: clampInt(order.total, 0, 500000000),
        summary: `${cleanItems.map((i) => `${i.name} x${i.quantity}`).join(', ')} | ĐC: ${clampStr(order.shipping_address, 180)}`,
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cloud_orders/${orderNumber}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('push_order', orderNumber, order as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function lookupCloudOrderTracking(orderNumberRaw: string): Promise<{
  order_number: string;
  order_status: string;
  payment_status: string;
  tracking_code: string;
  total: number;
  item_count: number;
  created_at: string;
  updated_at: string;
} | null> {
  const orderNumber = safeId(orderNumberRaw.toUpperCase(), 'RC', 48);
  if (orderNumber.length < 4) return null;
  const online = await testFirestoreConnection();
  if (!online) return null;

  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'cloud_order_tracking', orderNumber));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      order_number: String(d.orderNumber || orderNumber),
      order_status: String(d.orderStatus || 'Pending'),
      payment_status: String(d.paymentStatus || 'unpaid'),
      tracking_code: String(d.trackingCode || ''),
      total: Number(d.totalVnd || 0),
      item_count: Number(d.itemCount || 1),
      created_at: toIsoString(d.createdAt),
      updated_at: toIsoString(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `cloud_order_tracking/${orderNumber}`);
    return null;
  }
}

export async function lookupCloudOrderTrackingBatch(
  orderNumbers: string[]
): Promise<Map<string, NonNullable<Awaited<ReturnType<typeof lookupCloudOrderTracking>>>>> {
  const results = new Map<string, NonNullable<Awaited<ReturnType<typeof lookupCloudOrderTracking>>>>();
  const unique = Array.from(new Set(orderNumbers.map((x) => String(x || '').trim().toUpperCase()).filter((x) => x.length >= 4))).slice(0, 12);
  if (unique.length === 0) return results;
  const online = await testFirestoreConnection();
  if (!online) return results;

  const fetched = await Promise.all(unique.map((code) => lookupCloudOrderTracking(code)));
  for (const item of fetched) {
    if (item) {
      results.set(item.order_number.toUpperCase(), item);
    }
  }
  return results;
}

export async function pushCloudWalletTopup(
  req: {
    reference_code: string;
    member_code: string;
    full_name: string;
    email: string;
    amount_vnd: number;
    bonus_pct: number;
    bonus_vnd: number;
    total_credit_vnd: number;
    points_delta: number;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const refCode = safeId(req.reference_code, 'TOPUP', 48);
  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('push_wallet_topup', refCode, req as unknown as Record<string, unknown>);
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'cloud_wallet_topups', refCode), {
      refCode,
      memberCode: clampStr(req.member_code || 'RC-MEM-000', 48) || 'RC-MEM-000',
      fullName: clampStr(req.full_name || 'ROAR Member', 120) || 'ROAR Member',
      email: normalizeEmailForRules(req.email, 'member@roarcoffee.vn'),
      amountVnd: clampInt(req.amount_vnd, 50000, 100000000),
      bonusPct: clampInt(req.bonus_pct, 0, 50),
      bonusVnd: clampInt(req.bonus_vnd, 0, 50000000),
      totalCreditVnd: clampInt(req.total_credit_vnd, 50000, 150000000),
      pointsDelta: clampInt(req.points_delta, 0, 500000),
      status: 'pending',
      adminNote: '',
      processedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (!options?.fromOutbox) {
      fireAdminNotify({
        eventType: 'wallet_topup',
        reference: refCode,
        title: `Nạp Ví ROAR +${clampInt(req.bonus_pct, 0, 50)}% (${clampStr(req.member_code, 32)})`,
        customerName: clampStr(req.full_name || 'ROAR Member', 120),
        contact: normalizeEmailForRules(req.email, 'member@roarcoffee.vn'),
        amountVnd: clampInt(req.amount_vnd, 50000, 100000000),
        summary: `Mã CK: ${refCode} · Tổng cộng vào ví sau duyệt: ${clampInt(req.total_credit_vnd, 50000, 150000000).toLocaleString('vi-VN')}₫ (+${clampInt(req.points_delta, 0, 500000)} điểm)`,
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cloud_wallet_topups/${refCode}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('push_wallet_topup', refCode, req as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function pushCloudMemberSignup(
  user: {
    memberCode: string;
    fullName: string;
    email: string;
    phone?: string;
    role?: string;
    companyName?: string;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const memberCode = safeId(user.memberCode, 'RC-MEM', 48);
  const signupId = safeId(`reg_${memberCode}`, 'reg', 64);

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('push_member_signup', signupId, user as unknown as Record<string, unknown>);
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'cloud_member_signups', signupId), {
      signupId,
      memberCode,
      fullName: clampStr(user.fullName || 'ROAR Member', 120) || 'ROAR Member',
      email: normalizeEmailForRules(user.email, 'member@roarcoffee.vn'),
      phone: clampStr(user.phone, 32),
      role: user.role === 'b2b_partner' ? 'b2b_partner' : 'customer',
      tier: 'ROAR Member',
      companyName: clampStr(user.companyName, 140),
      createdAt: serverTimestamp(),
    });

    // Also initialize Zero-PII member sync ledger (wallet/points start at 0/50, admin-writable only)
    const syncRef = doc(db, 'cloud_member_sync', memberCode);
    const existing = await getDoc(syncRef);
    if (!existing.exists()) {
      await setDoc(syncRef, {
        memberCode,
        tier: 'ROAR Member',
        approvedWalletVnd: 0,
        approvedPoints: 50,
        lastPlayedGame: '',
        gameProgress: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cloud_member_signups/${signupId}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('push_member_signup', signupId, user as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function fetchCloudMemberSync(memberCodeRaw: string): Promise<{
  memberCode: string;
  tier: string;
  approvedWalletVnd: number;
  approvedPoints: number;
  lastPlayedGame: string;
  gameProgress: Record<string, Record<string, unknown>>;
} | null> {
  const memberCode = safeId(memberCodeRaw, 'RC-MEM', 48);
  if (memberCode.length < 3) return null;
  const online = await testFirestoreConnection();
  if (!online) return null;

  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'cloud_member_sync', memberCode));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      memberCode: String(d.memberCode || memberCode),
      tier: String(d.tier || 'ROAR Member'),
      approvedWalletVnd: Number(d.approvedWalletVnd || 0),
      approvedPoints: Number(d.approvedPoints || 0),
      lastPlayedGame: String(d.lastPlayedGame || ''),
      gameProgress: (d.gameProgress && typeof d.gameProgress === 'object' ? d.gameProgress : {}) as Record<
        string,
        Record<string, unknown>
      >,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `cloud_member_sync/${memberCode}`);
    return null;
  }
}

export async function syncMemberGameProgressToCloud(
  memberCodeRaw: string,
  lastPlayedGame: string,
  progressByGame: Record<string, Record<string, unknown>>
): Promise<boolean> {
  const memberCode = safeId(memberCodeRaw, 'RC-MEM', 48);
  if (memberCode.length < 3) return false;
  const online = await testFirestoreConnection();
  if (!online) return false;

  // Enforce strict map bound (<= 80 game keys) & clean primitive values
  const cleanProgress: Record<string, Record<string, number | string>> = {};
  const entries = Object.entries(progressByGame || {}).slice(0, 80);
  for (const [gKey, entry] of entries) {
    const k = clampStr(gKey, 48);
    if (!k || !entry || typeof entry !== 'object') continue;
    cleanProgress[k] = {
      current_level: clampInt(entry.current_level ?? 1, 1, 9999),
      max_level: clampInt(entry.max_level ?? 1, 1, 9999),
      best_score: clampInt(entry.best_score ?? 0, 0, 999999999),
      plays_count: clampInt(entry.plays_count ?? 0, 0, 999999),
      last_played_at: clampInt(entry.last_played_at ?? Date.now(), 0, 9999999999999),
    };
  }

  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'cloud_member_sync', memberCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        memberCode,
        tier: 'ROAR Member',
        approvedWalletVnd: 0,
        approvedPoints: 50,
        lastPlayedGame: clampStr(lastPlayedGame, 64),
        gameProgress: cleanProgress,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingProgress = (snap.data()?.gameProgress || {}) as Record<string, Record<string, number>>;
      const merged: Record<string, Record<string, number | string>> = { ...existingProgress };
      for (const [k, nextVal] of Object.entries(cleanProgress)) {
        const prevVal = existingProgress[k] || {};
        merged[k] = {
          current_level: Math.max(Number(nextVal.current_level || 1), 1),
          max_level: Math.max(Number(prevVal.max_level || 1), Number(nextVal.max_level || 1)),
          best_score: Math.max(Number(prevVal.best_score || 0), Number(nextVal.best_score || 0)),
          plays_count: Math.max(Number(prevVal.plays_count || 0), Number(nextVal.plays_count || 0)),
          last_played_at: Math.max(Number(prevVal.last_played_at || 0), Number(nextVal.last_played_at || 0)),
        };
      }
      await updateDoc(ref, {
        lastPlayedGame: clampStr(lastPlayedGame, 64),
        gameProgress: merged,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cloud_member_sync/${memberCode}`);
    return false;
  }
}

/* ==================== CROSS-DEVICE ZERO-PII CLOUD MEMBER VAULT ==================== */

export async function deriveMemberVaultKey(identifier: string, password: string): Promise<string | null> {
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanPass = String(password || '');
  if (cleanId.length < 3 || cleanPass.length < 4) return null;
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;

  const raw = new TextEncoder().encode(`roar-vault-v1:${cleanId}:${cleanPass}`);
  const digest = await crypto.subtle.digest('SHA-256', raw);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function upsertCloudMemberVault(params: {
  identifier: string;
  password: string;
  memberCode: string;
  displayName: string;
  role?: string;
  addOrderNumber?: string;
}): Promise<boolean> {
  const vaultKey = await deriveMemberVaultKey(params.identifier, params.password);
  if (!vaultKey) return false;
  const online = await testFirestoreConnection();
  if (!online) return false;

  const memberCode = safeId(params.memberCode, 'RC-MEM', 48);
  const displayName = clampStr(params.displayName || 'ROAR Member', 120) || 'ROAR Member';
  const role = params.role === 'b2b_partner' ? 'b2b_partner' : 'customer';
  const orderToAdd = params.addOrderNumber ? safeId(params.addOrderNumber, 'RC', 48) : '';

  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'cloud_member_vault', vaultKey);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        vaultKey,
        memberCode,
        displayName,
        role,
        linkedOrderNumbers: orderToAdd ? [orderToAdd] : [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      const prevOrders = Array.isArray(existingData?.linkedOrderNumbers)
        ? existingData.linkedOrderNumbers.map((x: unknown) => clampStr(x, 48)).filter(Boolean)
        : [];
      const nextOrders =
        orderToAdd && !prevOrders.includes(orderToAdd)
          ? [orderToAdd, ...prevOrders].slice(0, 30)
          : prevOrders.slice(0, 30);
      await updateDoc(ref, {
        displayName,
        linkedOrderNumbers: nextOrders,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cloud_member_vault/${vaultKey.slice(0, 12)}...`);
    return false;
  }
}

export async function recoverCloudMemberByCredentials(
  identifier: string,
  password: string
): Promise<{
  memberCode: string;
  displayName: string;
  role: 'customer' | 'b2b_partner';
  tier: string;
  approvedWalletVnd: number;
  approvedPoints: number;
  lastPlayedGame: string;
  gameProgress: Record<string, Record<string, unknown>>;
  linkedOrders: Array<{
    order_number: string;
    order_status: string;
    payment_status: string;
    tracking_code: string;
    total: number;
    item_count: number;
    created_at: string;
    updated_at: string;
  }>;
} | null> {
  const vaultKey = await deriveMemberVaultKey(identifier, password);
  if (!vaultKey) return null;
  const online = await testFirestoreConnection();
  if (!online) return null;

  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'cloud_member_vault', vaultKey));
    if (!snap.exists()) return null;
    const v = snap.data();
    const memberCode = String(v.memberCode || '');
    if (!memberCode) return null;

    const sync = await fetchCloudMemberSync(memberCode);
    const orderCodes: string[] = Array.isArray(v.linkedOrderNumbers)
      ? v.linkedOrderNumbers.slice(0, 12).map((x: unknown) => String(x || '')).filter(Boolean)
      : [];

    const tracked = await Promise.all(orderCodes.map((code) => lookupCloudOrderTracking(code)));
    const linkedOrders = tracked.filter((x): x is NonNullable<typeof x> => Boolean(x));

    return {
      memberCode,
      displayName: String(v.displayName || 'ROAR Member'),
      role: v.role === 'b2b_partner' ? 'b2b_partner' : 'customer',
      tier: sync?.tier || 'ROAR Member',
      approvedWalletVnd: sync?.approvedWalletVnd ?? 0,
      approvedPoints: sync?.approvedPoints ?? 50,
      lastPlayedGame: sync?.lastPlayedGame || '',
      gameProgress: sync?.gameProgress || {},
      linkedOrders,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `cloud_member_vault/${vaultKey.slice(0, 12)}...`);
    return null;
  }
}

/* ==================== ADMIN-ONLY LIVE HYDRATION & APPROVALS ON VERCEL ==================== */

export interface AdminCloudHydrationData {
  inquiries: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
  walletTopups: Array<Record<string, unknown>>;
  memberSignups: Array<Record<string, unknown>>;
  memberSyncs: Array<Record<string, unknown>>;
  newsletter: Array<Record<string, unknown>>;
}

export async function hydrateAdminDataFromFirestore(): Promise<AdminCloudHydrationData | null> {
  const fbUser = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(fbUser)) return null;
  const online = await testFirestoreConnection();
  if (!online) return null;

  // Flush any pending admin/client writes before pulling fresh cloud state
  await flushCloudSyncOutbox();

  const db = getFirebaseDb();
  const safeList = async (colName: string, orderField = 'createdAt'): Promise<Array<Record<string, unknown>>> => {
    try {
      const snap = await getDocs(query(collection(db, colName), orderBy(orderField, 'desc'), limit(100)));
      return snap.docs.map((d) => ({ _docId: d.id, ...d.data() }));
    } catch {
      try {
        const snap = await getDocs(query(collection(db, colName), limit(100)));
        return snap.docs.map((d) => ({ _docId: d.id, ...d.data() }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, colName);
        return [];
      }
    }
  };

  const [inquiries, orders, walletTopups, memberSignups, memberSyncs, newsletter] = await Promise.all([
    safeList('cloud_inquiries'),
    safeList('cloud_orders'),
    safeList('cloud_wallet_topups'),
    safeList('cloud_member_signups'),
    safeList('cloud_member_sync', 'updatedAt'),
    safeList('cloud_newsletter'),
  ]);

  return {
    inquiries,
    orders,
    walletTopups,
    memberSignups,
    memberSyncs,
    newsletter,
  };
}

export async function adminApproveCloudWalletTopup(
  params: {
    refCode: string;
    memberCode: string;
    status: 'approved' | 'rejected';
    newWalletVnd?: number;
    newPoints?: number;
    tier?: string;
    adminNote?: string;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const fbUser = getFirebaseAuth().currentUser;
  const refCode = safeId(params.refCode, 'TOPUP', 48);
  const memberCode = safeId(params.memberCode, 'RC-MEM', 48);
  if (!isFirebaseAdminUser(fbUser) || !fbUser) return false;

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_wallet_approve', refCode, params as unknown as Record<string, unknown>);
    }
    return false;
  }

  const db = getFirebaseDb();
  try {
    const topupRef = doc(db, 'cloud_wallet_topups', refCode);
    const snap = await getDoc(topupRef);
    if (snap.exists()) {
      await updateDoc(topupRef, {
        status: params.status,
        adminNote: clampStr(params.adminNote, 400),
        processedBy: clampStr(fbUser.email || fbUser.uid, 128),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.status === 'approved' && memberCode.length >= 3) {
      const syncRef = doc(db, 'cloud_member_sync', memberCode);
      const syncSnap = await getDoc(syncRef);
      const safeBalance = clampInt(params.newWalletVnd ?? 0, 0, 1000000000);
      const safePoints = clampInt(params.newPoints ?? 0, 0, 100000000);
      if (!syncSnap.exists()) {
        await setDoc(syncRef, {
          memberCode,
          tier: clampStr(params.tier || 'ROAR Member', 40) || 'ROAR Member',
          approvedWalletVnd: safeBalance,
          approvedPoints: safePoints,
          lastPlayedGame: '',
          gameProgress: {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(syncRef, {
          tier: clampStr(params.tier || syncSnap.data()?.tier || 'ROAR Member', 40) || 'ROAR Member',
          approvedWalletVnd: safeBalance,
          approvedPoints: safePoints,
          updatedAt: serverTimestamp(),
        });
      }
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cloud_wallet_topups/${refCode}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_wallet_approve', refCode, params as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function adminSyncCloudWalletBalance(
  params: {
    memberCode: string;
    walletBalanceVnd: number;
    points: number;
    tier?: string;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const fbUser = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(fbUser)) return false;

  const memberCode = safeId(params.memberCode, 'RC-MEM', 48);
  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_wallet_sync', memberCode, params as unknown as Record<string, unknown>);
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    const syncRef = doc(db, 'cloud_member_sync', memberCode);
    const snap = await getDoc(syncRef);
    const safeBalance = clampInt(params.walletBalanceVnd, 0, 1000000000);
    const safePoints = clampInt(params.points, 0, 100000000);
    if (!snap.exists()) {
      await setDoc(syncRef, {
        memberCode,
        tier: clampStr(params.tier || 'ROAR Member', 40) || 'ROAR Member',
        approvedWalletVnd: safeBalance,
        approvedPoints: safePoints,
        lastPlayedGame: '',
        gameProgress: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(syncRef, {
        tier: clampStr(params.tier || snap.data()?.tier || 'ROAR Member', 40) || 'ROAR Member',
        approvedWalletVnd: safeBalance,
        approvedPoints: safePoints,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cloud_member_sync/${memberCode}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_wallet_sync', memberCode, params as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function adminUpdateCloudOrderStatus(
  params: {
    orderNumber: string;
    orderStatus?: string;
    paymentStatus?: string;
    trackingCode?: string;
    notes?: string;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const fbUser = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(fbUser)) return false;

  const orderNumber = safeId(params.orderNumber, 'RC', 48);
  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_order_update', orderNumber, params as unknown as Record<string, unknown>);
    }
    return false;
  }

  const normalizedOrderStatus = normalizeOrderStatusForRules(params.orderStatus);
  const normalizedPaymentStatus = normalizePaymentStatusForRules(params.paymentStatus);

  try {
    const db = getFirebaseDb();
    const orderRef = doc(db, 'cloud_orders', orderNumber);
    const snap = await getDoc(orderRef);
    if (snap.exists()) {
      const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (normalizedOrderStatus) updates.orderStatus = normalizedOrderStatus;
      if (normalizedPaymentStatus) updates.paymentStatus = normalizedPaymentStatus;
      if (params.trackingCode !== undefined) updates.trackingCode = clampStr(params.trackingCode, 64);
      if (params.notes !== undefined) updates.notes = clampStr(params.notes, 800);
      await updateDoc(orderRef, updates);
    }

    const trackRef = doc(db, 'cloud_order_tracking', orderNumber);
    const trackSnap = await getDoc(trackRef);
    if (trackSnap.exists()) {
      const tUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (normalizedOrderStatus) tUpdates.orderStatus = normalizedOrderStatus;
      if (normalizedPaymentStatus) tUpdates.paymentStatus = normalizedPaymentStatus;
      if (params.trackingCode !== undefined) tUpdates.trackingCode = clampStr(params.trackingCode, 64);
      await updateDoc(trackRef, tUpdates);
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cloud_orders/${orderNumber}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_order_update', orderNumber, params as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function adminUpdateCloudInquiry(
  params: {
    inquiryId: string;
    status?: string;
    adminNotes?: string;
  },
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const fbUser = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(fbUser)) return false;

  const inquiryId = safeId(params.inquiryId, 'inq', 64);
  if (inquiryId.length < 4) return false;

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_inquiry_update', inquiryId, params as unknown as Record<string, unknown>);
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    const ref = doc(db, 'cloud_inquiries', inquiryId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return true;
    await updateDoc(ref, {
      status: normalizeInquiryStatusForRules(params.status ?? String(snap.data()?.status || 'contacted')),
      adminNotes: clampStr(params.adminNotes ?? snap.data()?.adminNotes ?? '', 1000),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cloud_inquiries/${inquiryId}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_inquiry_update', inquiryId, params as unknown as Record<string, unknown>);
    }
    return false;
  }
}

export async function adminDeleteCloudInquiry(
  inquiryIdRaw: string,
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const fbUser = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(fbUser)) return false;

  const inquiryId = safeId(inquiryIdRaw, 'inq', 64);
  if (inquiryId.length < 4) return false;

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_inquiry_delete', inquiryId, { inquiryId });
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    await deleteDoc(doc(db, 'cloud_inquiries', inquiryId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cloud_inquiries/${inquiryId}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_inquiry_delete', inquiryId, { inquiryId });
    }
    return false;
  }
}

export async function adminDeleteCloudNewsletter(
  subIdRaw: string,
  options?: { fromOutbox?: boolean }
): Promise<boolean> {
  const fbUser = getFirebaseAuth().currentUser;
  if (!isFirebaseAdminUser(fbUser)) return false;

  const subId = safeId(subIdRaw, 'sub', 64);
  if (subId.length < 4) return false;

  const online = await testFirestoreConnection();
  if (!online) {
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_newsletter_delete', subId, { subId });
    }
    return false;
  }

  try {
    const db = getFirebaseDb();
    await deleteDoc(doc(db, 'cloud_newsletter', subId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cloud_newsletter/${subId}`);
    if (!options?.fromOutbox) {
      enqueueOutbox('admin_newsletter_delete', subId, { subId });
    }
    return false;
  }
}

let flushingOutbox = false;

export async function flushCloudSyncOutbox(): Promise<{ flushed: number; remaining: number }> {
  if (flushingOutbox) {
    return { flushed: 0, remaining: readOutbox().length };
  }
  const items = readOutbox();
  if (items.length === 0) return { flushed: 0, remaining: 0 };

  const online = await testFirestoreConnection();
  if (!online) return { flushed: 0, remaining: items.length };

  flushingOutbox = true;
  let flushed = 0;
  const remaining: CloudOutboxItem[] = [];

  try {
    for (const item of items) {
      let ok = false;
      const p = item.payload as any;
      switch (item.op) {
        case 'push_order':
          ok = await pushCloudOrder(p, { fromOutbox: true });
          break;
        case 'push_wallet_topup':
          ok = await pushCloudWalletTopup(p, { fromOutbox: true });
          break;
        case 'push_inquiry':
          ok = Boolean(await pushCloudInquiry(p, { fromOutbox: true }));
          break;
        case 'push_newsletter':
          ok = Boolean(await pushCloudNewsletter(String(p.email || ''), p.lang === 'en' ? 'en' : 'vi', { subId: p.subId, fromOutbox: true }));
          break;
        case 'push_member_signup':
          ok = await pushCloudMemberSignup(p, { fromOutbox: true });
          break;
        case 'admin_order_update':
          ok = await adminUpdateCloudOrderStatus(p, { fromOutbox: true });
          break;
        case 'admin_wallet_approve':
          ok = await adminApproveCloudWalletTopup(p, { fromOutbox: true });
          break;
        case 'admin_wallet_sync':
          ok = await adminSyncCloudWalletBalance(p, { fromOutbox: true });
          break;
        case 'admin_inquiry_update':
          ok = await adminUpdateCloudInquiry(p, { fromOutbox: true });
          break;
        case 'admin_inquiry_delete':
          ok = await adminDeleteCloudInquiry(String(p.inquiryId || ''), { fromOutbox: true });
          break;
        case 'admin_newsletter_delete':
          ok = await adminDeleteCloudNewsletter(String(p.subId || ''), { fromOutbox: true });
          break;
      }

      if (ok) {
        flushed += 1;
      } else if (item.attempts < 8) {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    }
    writeOutbox(remaining);
  } finally {
    flushingOutbox = false;
  }

  return { flushed, remaining: remaining.length };
}
