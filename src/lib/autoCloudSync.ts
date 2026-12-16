import { getFirebaseAuth, isFirebaseAdminUser } from './firebaseClient';
import {
  canSyncProductionVaultToFirestore,
  pushProductionVaultToFirestore,
  syncAllOldCloudDataIntoLocalServer,
  unwrapVaultPayload,
} from './productionVaultCloud';
import {
  adminApproveCloudWalletTopup,
  adminDeleteCloudInquiry,
  adminDeleteCloudNewsletter,
  adminSyncCloudWalletBalance,
  adminUpdateCloudInquiry,
  adminUpdateCloudOrderStatus,
  pushCloudInquiry,
  pushCloudMemberSignup,
  pushCloudNewsletter,
  pushCloudOrder,
  pushCloudPaymentConfirmation,
  pushCloudSubscription,
  pushCloudWalletTopup,
  pushCloudWalletWithdrawal,
  upsertCloudMemberVault,
} from './vercelCloudStore';

export interface AutoCloudUserContext {
  email?: string;
  fullName?: string;
  phone?: string;
  memberCode?: string;
  tier?: string;
  role?: string;
}

type ApiFetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const VAULT_DEBOUNCE_MS = 8000;
const VAULT_MIN_INTERVAL_MS = 30000;

let vaultSyncTimer: number | null = null;
let vaultSyncInFlight = false;
let lastVaultSyncAt = 0;

function normalizeApiPath(rawUrl: string): string {
  try {
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return new URL(rawUrl).pathname;
    }
  } catch {
    // ignore URL parse errors
  }
  return rawUrl.split('?')[0].split('#')[0];
}

function parseJsonBody(raw: BodyInit | null | undefined): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function shouldTriggerAutoVaultSync(url: string, method: string): boolean {
  const upper = method.toUpperCase();
  if (upper === 'GET' || upper === 'HEAD') return false;
  return isVaultSyncTriggerPath(normalizeApiPath(url), upper);
}

function isVaultSyncTriggerPath(pathname: string, method: string): boolean {
  if (method === 'GET' || method === 'HEAD') return false;
  return (
    pathname === '/api/orders' ||
    pathname === '/api/gift-vouchers/checkout' ||
    pathname === '/api/gift-vouchers/order' ||
    pathname.startsWith('/api/wallet/') ||
    pathname === '/api/auth/register' ||
    pathname === '/api/auth/social' ||
    pathname === '/api/b2b/inquiries' ||
    pathname === '/api/newsletter' ||
    pathname === '/api/subscriptions' ||
    pathname.startsWith('/api/admin/orders') ||
    pathname.startsWith('/api/admin/wallet') ||
    pathname.startsWith('/api/admin/customers') ||
    pathname.startsWith('/api/admin/b2b') ||
    pathname.startsWith('/api/admin/newsletter') ||
    pathname.startsWith('/api/admin/promotions') ||
    pathname.startsWith('/api/account/saved-recipes') ||
    pathname.startsWith('/api/account/saved-games')
  );
}

/**
 * Debounced automatic Cloud Vault backup for authenticated Firebase Admins
 * (roarcoffee.vn@gmail.com or taminhnghia.com@gmail.com).
 * Only triggered after real completed production write transactions.
 */
export function scheduleAutoProductionVaultSync(apiFetch: ApiFetchFn): void {
  if (typeof window === 'undefined') return;
  if (!canSyncProductionVaultToFirestore()) return;

  if (vaultSyncTimer !== null) {
    window.clearTimeout(vaultSyncTimer);
  }

  const now = Date.now();
  const remainingCooldown = Math.max(0, VAULT_MIN_INTERVAL_MS - (now - lastVaultSyncAt));
  const delay = Math.max(VAULT_DEBOUNCE_MS, remainingCooldown);

  vaultSyncTimer = window.setTimeout(async () => {
    vaultSyncTimer = null;
    if (vaultSyncInFlight || !canSyncProductionVaultToFirestore()) return;

    vaultSyncInFlight = true;
    try {
      const res = await apiFetch('/api/admin/production-vault/export');
      if (!res.ok) return;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return;
      const raw = await res.json();
      const vault = unwrapVaultPayload(raw);
      if (vault) {
        // Strictly block smaller overwrite so a fresh deploy NEVER wipes older Cloud production data
        const result = await pushProductionVaultToFirestore(vault, undefined, { allowSmallerOverwrite: false });
        if (result.ok) {
          lastVaultSyncAt = Date.now();
        } else if (result.blockedByNewerCloudData) {
          // Automatically pull & additive-merge older Cloud data into this fresh deploy first
          const restoreRes = await syncAllOldCloudDataIntoLocalServer(apiFetch);
          if (restoreRes.ok) {
            const refreshedRes = await apiFetch('/api/admin/production-vault/export');
            if (refreshedRes.ok) {
              const mergedVault = unwrapVaultPayload(await refreshedRes.json());
              if (mergedVault) {
                const retryPush = await pushProductionVaultToFirestore(mergedVault, undefined, {
                  allowSmallerOverwrite: false,
                });
                if (retryPush.ok) {
                  lastVaultSyncAt = Date.now();
                }
              }
            }
          }
        }
      }
    } catch {
      // silent best-effort background cloud sync
    } finally {
      vaultSyncInFlight = false;
    }
  }, delay);
}

function extractPointsNumber(rawPoints: unknown, fallbackAvailable?: unknown): number {
  if (typeof fallbackAvailable === 'number' && Number.isFinite(fallbackAvailable)) {
    return fallbackAvailable;
  }
  if (typeof rawPoints === 'number' && Number.isFinite(rawPoints)) {
    return rawPoints;
  }
  if (rawPoints && typeof rawPoints === 'object' && 'available' in rawPoints) {
    return Number((rawPoints as { available?: unknown }).available || 0);
  }
  return 0;
}

/**
 * Immediately mirrors completed live backend transactions to Cloud Firestore
 * (with built-in offline retry outbox + simultaneous dual-email admin alerts).
 * Called only when a live Express /api/* endpoint succeeds (static fallback already writes to Firestore).
 */
export async function mirrorLiveApiTransactionToCloud(params: {
  url: string;
  method: string;
  rawRequestBody?: BodyInit | null;
  responseJson: Record<string, unknown> | null;
  currentUser: AutoCloudUserContext | null;
  apiFetch: ApiFetchFn;
}): Promise<void> {
  const { url, method, rawRequestBody, responseJson, currentUser, apiFetch } = params;
  const upperMethod = method.toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD') return;

  const pathname = normalizeApiPath(url);
  if (!pathname.startsWith('/api/')) return;
  if (
    pathname.startsWith('/api/admin/production-vault/') ||
    pathname.startsWith('/api/notify') ||
    pathname.startsWith('/api/ai/') ||
    pathname.startsWith('/api/account/notifications')
  ) {
    return;
  }

  const reqBody = parseJsonBody(rawRequestBody);
  const resObj = responseJson && typeof responseJson === 'object' ? responseJson : {};

  try {
    // 1. Standard checkout order (POST /api/orders)
    if (pathname === '/api/orders' && upperMethod === 'POST') {
      const order = (resObj.order && typeof resObj.order === 'object' ? resObj.order : resObj) as Record<string, unknown>;
      const membership = (resObj.membership && typeof resObj.membership === 'object' ? resObj.membership : null) as Record<string, unknown> | null;
      const orderNumber = String(order.order_number || order.orderNumber || resObj.orderNumber || '').trim();
      if (orderNumber) {
        const rawItems = Array.isArray(order.items)
          ? (order.items as Array<Record<string, unknown>>)
          : Array.isArray(reqBody.items)
            ? (reqBody.items as Array<Record<string, unknown>>)
            : [];
        await pushCloudOrder({
          order_number: orderNumber,
          member_code: String(order.member_code || membership?.memberCode || currentUser?.memberCode || ''),
          customer_name: String(order.customer_name || reqBody.customerName || currentUser?.fullName || 'Khách hàng'),
          customer_email: String(order.customer_email || order.customerEmail || reqBody.customerEmail || currentUser?.email || 'guest@roarcoffee.vn'),
          customer_phone: String(order.customer_phone || reqBody.customerPhone || currentUser?.phone || '00000000'),
          shipping_address: String(order.shipping_address || reqBody.shippingAddress || ''),
          currency: String(order.currency || reqBody.currency || 'VND'),
          subtotal: Number(order.subtotal ?? reqBody.subtotal ?? order.total ?? 0),
          discount_amount: Number(order.discount_amount ?? order.discountAmount ?? 0),
          shipping_fee: Number(order.shipping_fee ?? order.shippingFee ?? 0),
          total: Number(order.total ?? resObj.total ?? 0),
          voucher_code: String(order.voucher_code || reqBody.voucherCode || ''),
          payment_method: String(order.payment_method || order.paymentMethod || reqBody.paymentMethod || 'cod'),
          payment_status: String(order.payment_status || order.paymentStatus || 'unpaid'),
          tracking_code: String(order.tracking_code || ''),
          notes: String(order.notes || reqBody.notes || ''),
          items: rawItems,
        });
      }
    }

    // 2. E-Voucher Order (POST /api/gift-vouchers/checkout or /api/gift-vouchers/order)
    else if ((pathname === '/api/gift-vouchers/checkout' || pathname === '/api/gift-vouchers/order') && upperMethod === 'POST') {
      const order = (resObj.order && typeof resObj.order === 'object' ? resObj.order : resObj) as Record<string, unknown>;
      const membership = (resObj.membership && typeof resObj.membership === 'object' ? resObj.membership : null) as Record<string, unknown> | null;
      const orderNumber = String(order.order_number || order.orderNumber || resObj.orderNumber || '').trim();
      if (orderNumber) {
        const qty = Math.max(1, Number(reqBody.quantity || (Array.isArray(resObj.dispatches) ? resObj.dispatches.length : 1) || 1));
        const total = Number(order.total ?? resObj.total ?? 0);
        const faceValue = Math.max(0, Number(reqBody.faceValueVnd || reqBody.amountVnd || Math.round(total / qty)));
        await pushCloudOrder({
          order_number: orderNumber,
          member_code: String(membership?.memberCode || currentUser?.memberCode || ''),
          customer_name: String(reqBody.senderName || reqBody.buyerName || membership?.fullName || currentUser?.fullName || 'Khách ROAR'),
          customer_email: String(order.customerEmail || reqBody.buyerEmail || reqBody.senderEmail || currentUser?.email || 'guest@roarcoffee.vn'),
          customer_phone: String(reqBody.buyerPhone || reqBody.senderPhone || currentUser?.phone || '00000000'),
          shipping_address: 'E-Voucher Điện Tử ROAR COFFEE',
          currency: 'VND',
          subtotal: Number(order.subtotal ?? total),
          discount_amount: Number(order.discountAmount ?? 0),
          shipping_fee: 0,
          total,
          payment_method: String(order.paymentMethod || reqBody.paymentMethod || 'bank_transfer'),
          payment_status: String(order.paymentStatus || order.payment_status || 'unpaid'),
          notes: String(reqBody.giftMessage || 'Đơn mua E-Voucher điện tử'),
          items: [
            {
              sku: String(reqBody.productSku || 'ROAR-EVOUCHER'),
              product_name_vi: `E-Voucher ROAR ${faceValue.toLocaleString('vi-VN')}₫`,
              variant_label: `${qty} thẻ`,
              quantity: qty,
              unit_price_vnd: faceValue || total,
              line_total_vnd: total,
            },
          ],
        });
      }
    }

    // 3. Customer Transfer Confirmation (POST /api/orders/:orderNumber/confirm-payment-reference)
    else if (/^\/api\/orders\/[^/]+\/confirm-payment-reference$/.test(pathname) && upperMethod === 'POST') {
      const orderNumber = decodeURIComponent(pathname.split('/')[3] || '');
      if (orderNumber) {
        await pushCloudPaymentConfirmation({
          orderNumber,
          customerName: String(reqBody.customerName || currentUser?.fullName || 'Khách ROAR'),
          email: String(reqBody.customerEmail || currentUser?.email || 'guest@roarcoffee.vn'),
          phone: String(reqBody.customerPhone || currentUser?.phone || '00000000'),
          amountVnd: Number(resObj.total || reqBody.amountVnd || 0),
          transferReference: String(reqBody.transferReference || reqBody.reference || 'Đã chuyển khoản'),
        });
      }
    }

    // 4. ROAR Wallet Top-up (POST /api/wallet/topup)
    else if (pathname === '/api/wallet/topup' && upperMethod === 'POST') {
      const reqRecord = (resObj.request && typeof resObj.request === 'object' ? resObj.request : resObj) as Record<string, unknown>;
      const refCode = String(reqRecord.reference_code || reqRecord.referenceCode || resObj.referenceCode || '').trim();
      if (refCode) {
        const amountVnd = Number(reqRecord.amount_vnd ?? reqRecord.amountVnd ?? reqBody.amountVnd ?? 0);
        const bonusPct = Number(reqRecord.bonus_pct ?? reqRecord.bonusPct ?? 0);
        const bonusVnd = Number(reqRecord.bonus_vnd ?? reqRecord.bonusVnd ?? 0);
        const totalCreditVnd = Number(reqRecord.total_credit_vnd ?? reqRecord.totalCreditVnd ?? amountVnd + bonusVnd);
        const pointsDelta = Number(reqRecord.points_delta ?? reqRecord.pointsDelta ?? 0);
        await pushCloudWalletTopup({
          reference_code: refCode,
          member_code: String(currentUser?.memberCode || 'RC-MEM-000'),
          full_name: String(currentUser?.fullName || 'ROAR Member'),
          email: String(currentUser?.email || 'member@roarcoffee.vn'),
          amount_vnd: amountVnd,
          bonus_pct: bonusPct,
          bonus_vnd: bonusVnd,
          total_credit_vnd: totalCreditVnd,
          points_delta: pointsDelta,
        });
      }
    }

    // 5. ROAR Wallet Withdrawal (POST /api/wallet/withdraw)
    else if (pathname === '/api/wallet/withdraw' && upperMethod === 'POST') {
      const reqRecord = (resObj.request && typeof resObj.request === 'object' ? resObj.request : resObj) as Record<string, unknown>;
      const refCode = String(reqRecord.reference_code || reqRecord.referenceCode || resObj.referenceCode || '').trim();
      if (refCode) {
        await pushCloudWalletWithdrawal({
          referenceCode: refCode,
          memberCode: String(currentUser?.memberCode || 'RC-MEM-000'),
          fullName: String(currentUser?.fullName || 'ROAR Member'),
          email: String(currentUser?.email || 'member@roarcoffee.vn'),
          phone: String(currentUser?.phone || ''),
          amountVnd: Number(reqRecord.amount_vnd ?? reqRecord.amountVnd ?? reqBody.amountVnd ?? 0),
          bankName: String(reqBody.bankName || reqRecord.bank_name || ''),
          bankAccountNumber: String(reqBody.bankAccountNumber || reqRecord.bank_account_number || ''),
          bankAccountName: String(reqBody.bankAccountName || reqRecord.bank_account_name || ''),
          note: String(reqBody.note || reqRecord.note || ''),
        });
      }
    }

    // 6. Member Registration & Social Sign-in (POST /api/auth/register or /api/auth/social)
    else if ((pathname === '/api/auth/register' || pathname === '/api/auth/social') && upperMethod === 'POST') {
      const newUser = (resObj.user && typeof resObj.user === 'object' ? resObj.user : null) as Record<string, unknown> | null;
      const memberCode = String(newUser?.memberCode || newUser?.member_code || '').trim();
      const role = String(newUser?.role || reqBody.role || 'customer');
      if (newUser && memberCode && role !== 'admin') {
        const email = String(newUser.email || reqBody.email || '').trim().toLowerCase();
        const fullName = String(newUser.fullName || newUser.full_name || reqBody.fullName || 'ROAR Member');
        const phone = String(newUser.phone || reqBody.phone || '');
        await pushCloudMemberSignup({
          memberCode,
          fullName,
          email,
          phone,
          role,
          companyName: String(newUser.companyName || reqBody.companyName || ''),
        });
        const password = String(reqBody.password || '');
        if (password.length >= 6 && email) {
          await upsertCloudMemberVault({
            identifier: email,
            password,
            memberCode,
            displayName: fullName,
            role: role === 'b2b_partner' ? 'b2b_partner' : 'customer',
          });
        }
      }
    }

    // 7. B2B & Contact Inquiries (POST /api/b2b/inquiries)
    else if (pathname === '/api/b2b/inquiries' && upperMethod === 'POST') {
      await pushCloudInquiry({
        inquiryId: resObj.id ? `inq_${String(resObj.id)}` : undefined,
        inquiryType: String(reqBody.inquiryType || 'contact'),
        companyName: String(reqBody.companyName || ''),
        contactName: String(reqBody.contactName || currentUser?.fullName || 'Khách hàng'),
        email: String(reqBody.email || currentUser?.email || 'guest@roarcoffee.vn'),
        phone: String(reqBody.phone || currentUser?.phone || '00000000'),
        country: String(reqBody.country || 'Vietnam'),
        businessType: String(reqBody.businessType || ''),
        productSku: String(reqBody.productSku || ''),
        estimatedVolume: String(reqBody.estimatedVolume || ''),
        message: String(reqBody.message || 'Yêu cầu liên hệ'),
      });
    }

    // 8. Newsletter Subscription (POST /api/newsletter)
    else if (pathname === '/api/newsletter' && upperMethod === 'POST') {
      const email = String(reqBody.email || '').trim();
      if (email.includes('@')) {
        await pushCloudNewsletter(email, reqBody.lang === 'en' ? 'en' : 'vi', {
          subId: resObj.id ? `sub_${String(resObj.id)}` : undefined,
        });
      }
    }

    // 9. Recurring Coffee Subscription (POST /api/subscriptions)
    else if (pathname === '/api/subscriptions' && upperMethod === 'POST') {
      await pushCloudSubscription({
        memberCode: String(currentUser?.memberCode || 'RC-MEM-000'),
        fullName: String(currentUser?.fullName || 'ROAR Member'),
        email: String(currentUser?.email || 'member@roarcoffee.vn'),
        phone: String(currentUser?.phone || ''),
        productSlug: String(reqBody.productSlug || reqBody.product_slug || 'roar-coffee'),
        productName: String(reqBody.productName || reqBody.product_name || 'ROAR Coffee Subscription'),
        variantLabel: String(reqBody.variantLabel || reqBody.variant_label || '500g'),
        quantity: Number(reqBody.quantity || 1),
        frequencyDays: Number(reqBody.frequencyDays || reqBody.frequency_days || 30),
        unitPriceVnd: Number(reqBody.unitPriceVnd || reqBody.unit_price_vnd || 0),
        shippingAddress: String(reqBody.shippingAddress || reqBody.shipping_address || ''),
        nextDeliveryDate: String(resObj.nextDeliveryDate || new Date().toISOString().slice(0, 10)),
      });
    }

    // 10. Admin Order Update (PATCH /api/admin/orders/:id)
    else if (/^\/api\/admin\/orders\/\d+$/.test(pathname) && upperMethod === 'PATCH') {
      if (isFirebaseAdminUser(getFirebaseAuth().currentUser)) {
        const orderObj = (resObj.order && typeof resObj.order === 'object' ? resObj.order : null) as Record<string, unknown> | null;
        const orderNumber = String(orderObj?.order_number || resObj.orderNumber || reqBody.orderNumber || '').trim();
        if (orderNumber) {
          await adminUpdateCloudOrderStatus({
            orderNumber,
            orderStatus: String(resObj.orderStatus || reqBody.orderStatus || '') || undefined,
            paymentStatus: String(resObj.paymentStatus || reqBody.paymentStatus || '') || undefined,
            trackingCode:
              resObj.trackingCode !== undefined
                ? String(resObj.trackingCode)
                : reqBody.trackingCode !== undefined
                  ? String(reqBody.trackingCode)
                  : undefined,
            notes: reqBody.resolutionNote ? String(reqBody.resolutionNote) : undefined,
          });
        }
        const memberSync = (resObj.memberSync && typeof resObj.memberSync === 'object'
          ? resObj.memberSync
          : null) as Record<string, unknown> | null;
        if (memberSync && memberSync.memberCode) {
          await adminSyncCloudWalletBalance({
            memberCode: String(memberSync.memberCode),
            walletBalanceVnd: Number(memberSync.walletBalanceVnd || 0),
            points: Number(memberSync.availablePoints || 0),
            tier: memberSync.tier ? String(memberSync.tier) : undefined,
          });
        }
      }
    }

    // 11. Admin Wallet Topup Approve / Reject
    else if (/^\/api\/admin\/wallet\/requests\/\d+\/(approve|reject)$/.test(pathname) && upperMethod === 'POST') {
      if (isFirebaseAdminUser(getFirebaseAuth().currentUser)) {
        const status = pathname.endsWith('/approve') ? 'approved' : 'rejected';
        const refCode = String(resObj.referenceCode || resObj.reference_code || reqBody.referenceCode || '').trim();
        const memberCode = String(resObj.memberCode || resObj.member_code || reqBody.memberCode || '').trim();
        if (refCode && memberCode) {
          await adminApproveCloudWalletTopup({
            refCode,
            memberCode,
            status,
            newWalletVnd: resObj.walletBalanceVnd !== undefined ? Number(resObj.walletBalanceVnd) : undefined,
            newPoints: resObj.points !== undefined ? extractPointsNumber(resObj.points) : undefined,
            tier: resObj.tier ? String(resObj.tier) : undefined,
            adminNote: reqBody.adminNote ? String(reqBody.adminNote) : undefined,
          });
        }
      }
    }

    // 12. Admin Wallet Withdrawal Approve / Reject
    else if (/^\/api\/admin\/wallet\/withdrawals\/\d+\/(approve|reject)$/.test(pathname) && upperMethod === 'POST') {
      if (isFirebaseAdminUser(getFirebaseAuth().currentUser)) {
        const isApprove = pathname.endsWith('/approve');
        const refCode = String(resObj.referenceCode || resObj.reference_code || '').trim();
        const memberCode = String(resObj.memberCode || resObj.member_code || '').trim();
        if (refCode) {
          await adminUpdateCloudInquiry({
            inquiryId: `wdr_${refCode}`,
            status: isApprove ? 'won' : 'closed',
            adminNotes: String(reqBody.adminNote || (isApprove ? 'Đã duyệt rút ví' : 'Đã từ chối & hoàn ví')),
          });
        }
        if (memberCode && resObj.walletBalanceVnd !== undefined) {
          await adminSyncCloudWalletBalance({
            memberCode,
            walletBalanceVnd: Number(resObj.walletBalanceVnd || 0),
            points: extractPointsNumber(resObj.points),
            tier: resObj.tier ? String(resObj.tier) : undefined,
          });
        }
      }
    }

    // 13. Admin Manual Wallet Balance Adjustment
    else if (pathname === '/api/admin/wallets/adjust' && upperMethod === 'POST') {
      if (isFirebaseAdminUser(getFirebaseAuth().currentUser)) {
        const memberCode = String(resObj.memberCode || resObj.member_code || reqBody.memberCode || '').trim();
        if (memberCode && resObj.walletBalanceVnd !== undefined) {
          await adminSyncCloudWalletBalance({
            memberCode,
            walletBalanceVnd: Number(resObj.walletBalanceVnd || 0),
            points: extractPointsNumber(resObj.points, resObj.availablePoints),
            tier: resObj.tier ? String(resObj.tier) : undefined,
          });
        }
      }
    }

    // 14. Admin B2B Inquiry Update / Delete
    else if (/^\/api\/admin\/b2b\/\d+$/.test(pathname)) {
      if (isFirebaseAdminUser(getFirebaseAuth().currentUser)) {
        const id = pathname.split('/').pop() || '';
        if (id && upperMethod === 'PATCH') {
          await adminUpdateCloudInquiry({
            inquiryId: `inq_${id}`,
            status: reqBody.status ? String(reqBody.status) : undefined,
            adminNotes: reqBody.adminNotes !== undefined ? String(reqBody.adminNotes) : undefined,
          });
        } else if (id && upperMethod === 'DELETE') {
          await adminDeleteCloudInquiry(`inq_${id}`);
        }
      }
    }

    // 15. Admin Newsletter Delete
    else if (/^\/api\/admin\/newsletter\/\d+$/.test(pathname) && upperMethod === 'DELETE') {
      if (isFirebaseAdminUser(getFirebaseAuth().currentUser)) {
        const id = pathname.split('/').pop() || '';
        if (id) {
          await adminDeleteCloudNewsletter(`sub_${id}`);
        }
      }
    }
  } catch {
    // Non-blocking best-effort cloud mirror; failed writes are queued in vercelCloudStore outbox
  }

  // Also schedule debounced Production Vault backup when a verified Firebase Admin triggers any production write
  if (isVaultSyncTriggerPath(pathname, upperMethod) && canSyncProductionVaultToFirestore()) {
    scheduleAutoProductionVaultSync(apiFetch);
  }
}
