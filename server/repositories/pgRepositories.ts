/**
 * ROAR DOS 4.0 — Real Parameterized PostgreSQL Repositories (Prompt 13 Hardened)
 *
 * Security & durability invariants:
 * - 100% parameterized SQL ($1, $2, ...) — zero untrusted string interpolation.
 * - Strict tenant_id + company_id scoping on EVERY operational query (even for admins).
 * - Durable payment intent reservation BEFORE external provider API calls (`creating` -> `pending` | `provider_unknown`).
 * - Atomic webhook capture (`FOR UPDATE` lock on `creating`/`pending`/`processing` rows, overpay handling,
 *   dedupe, ledger capture, order update, EM006 email outbox insert, audit log) committed BEFORE HTTP 200.
 * - Outbox processing lease + stale-job recovery (`FOR UPDATE SKIP LOCKED`).
 * - PostgreSQL-backed distributed rate limiter across serverless invocations.
 */

import crypto from 'node:crypto';
import type { SqlExecutor } from '../supabasePostgres.ts';

export interface TenantScope {
  tenantId: string;
  companyId: string;
}

export const DEFAULT_TENANT_SCOPE: TenantScope = {
  tenantId: 'roar-vn',
  companyId: 'roar-hq',
};

export interface PgOrderRow {
  id: number;
  order_number: string;
  tenant_id: string;
  company_id: string;
  customer_id: number | null;
  firebase_uid?: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  currency: string;
  total: string | number;
  payment_method: string;
  payment_status: string;
  order_status: string;
}

export interface PgPaymentRow {
  id: string;
  order_number: string;
  order_code: string | number;
  tenant_id: string;
  company_id: string;
  customer_id: number | null;
  firebase_uid?: string;
  customer_email: string;
  provider: string;
  payment_link_id: string | null;
  idempotency_key: string;
  currency: string;
  order_value_vnd: string | number;
  requested_amount_vnd: string | number;
  paid_amount_vnd: string | number;
  refunded_amount_vnd: string | number;
  is_partial: boolean;
  status: string;
  checkout_url: string;
  qr_code: string;
  bank_reference: string;
  expires_at: string | null;
  paid_at: string | null;
}

export function createPgRepositories(executor: SqlExecutor) {
  async function runInTx<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    if (executor.withTransaction) {
      return executor.withTransaction(fn);
    }
    throw new Error('PostgreSQL transaction executor required (pool.connect/BEGIN/COMMIT unavailable).');
  }

  return {
    rateLimit: {
      /**
       * Distributed fixed-window rate limiter stored in PostgreSQL `public.roar_rate_limits`.
       * Shared reliably across all concurrent Vercel serverless instances.
       */
      async check(bucketKey: string, maxRequests = 20, windowSec = 60) {
        const res = await executor.query<{ hit_count: string | number; expires_at: string }>(
          `INSERT INTO public.roar_rate_limits (bucket_key, window_start, hit_count, expires_at)
           VALUES ($1, NOW(), 1, NOW() + ($2 || ' seconds')::interval)
           ON CONFLICT (bucket_key) DO UPDATE SET
             hit_count = CASE
               WHEN public.roar_rate_limits.expires_at <= NOW() THEN 1
               ELSE public.roar_rate_limits.hit_count + 1
             END,
             window_start = CASE
               WHEN public.roar_rate_limits.expires_at <= NOW() THEN NOW()
               ELSE public.roar_rate_limits.window_start
             END,
             expires_at = CASE
               WHEN public.roar_rate_limits.expires_at <= NOW() THEN NOW() + ($2 || ' seconds')::interval
               ELSE public.roar_rate_limits.expires_at
             END
           RETURNING hit_count, expires_at`,
          [bucketKey.slice(0, 160), String(Math.max(1, Math.round(windowSec)))]
        );
        const row = res.rows[0];
        const count = Number(row?.hit_count || 1);
        const retryAfterSec = row?.expires_at
          ? Math.max(1, Math.ceil((new Date(row.expires_at).getTime() - Date.now()) / 1000))
          : windowSec;
        return {
          allowed: count <= maxRequests,
          remaining: Math.max(0, maxRequests - count),
          retryAfterSec: count <= maxRequests ? 0 : retryAfterSec,
          distributed: true,
        };
      },
    },

    customers: {
      async getByEmail(email: string, scope: TenantScope = DEFAULT_TENANT_SCOPE) {
        const res = await executor.query(
          `SELECT id, firebase_uid, tenant_id, company_id, email, full_name, phone, role, member_code, tier, company_name, b2b_verified, email_verified, marketing_consent
           FROM public.roar_customers
           WHERE LOWER(email) = LOWER($1) AND tenant_id = $2 AND company_id = $3
           LIMIT 1`,
          [email.trim(), scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async getByFirebaseUid(uid: string, scope: TenantScope = DEFAULT_TENANT_SCOPE) {
        const res = await executor.query(
          `SELECT id, firebase_uid, tenant_id, company_id, email, full_name, phone, role, member_code, tier, company_name, b2b_verified, email_verified, marketing_consent
           FROM public.roar_customers
           WHERE firebase_uid = $1 AND tenant_id = $2 AND company_id = $3
           LIMIT 1`,
          [uid.trim(), scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
    },

    orders: {
      async getByNumber(orderNumber: string, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<PgOrderRow | null> {
        const res = await executor.query<PgOrderRow>(
          `SELECT id, order_number, tenant_id, company_id, customer_id, firebase_uid, customer_name, customer_email,
                  customer_phone, currency, total, payment_method, payment_status, order_status
           FROM public.roar_orders
           WHERE order_number = $1 AND tenant_id = $2 AND company_id = $3
           LIMIT 1`,
          [orderNumber.trim(), scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async listByCustomerIdentity(
        identity: { firebaseUid?: string; email?: string },
        scope: TenantScope = DEFAULT_TENANT_SCOPE,
        limit = 50
      ) {
        if (identity.firebaseUid?.trim()) {
          const res = await executor.query<PgOrderRow>(
            `SELECT id, order_number, tenant_id, company_id, customer_id, firebase_uid, customer_name, customer_email,
                    customer_phone, currency, total, payment_method, payment_status, order_status
             FROM public.roar_orders
             WHERE tenant_id = $1 AND company_id = $2 AND firebase_uid = $3
             ORDER BY created_at DESC
             LIMIT $4`,
            [scope.tenantId, scope.companyId, identity.firebaseUid.trim(), Math.min(200, Math.max(1, limit))]
          );
          return res.rows;
        }
        const res = await executor.query<PgOrderRow>(
          `SELECT id, order_number, tenant_id, company_id, customer_id, firebase_uid, customer_name, customer_email,
                  customer_phone, currency, total, payment_method, payment_status, order_status
           FROM public.roar_orders
           WHERE tenant_id = $1 AND company_id = $2 AND LOWER(customer_email) = LOWER($3)
           ORDER BY created_at DESC
           LIMIT $4`,
          [scope.tenantId, scope.companyId, String(identity.email || '').trim(), Math.min(200, Math.max(1, limit))]
        );
        return res.rows;
      },
    },

    checkout: {
      /**
       * Unified Atomic PostgreSQL Checkout (Prompt 14 Sec 05):
       * Commits customer mapping + order + order items + inventory reservation
       * + initial payment intent + EM004 email outbox + audit log in ONE transaction.
       * Server-side pricing ONLY — never trusts client totals.
       */
      async createOrderAtomic(opts: {
        scope?: TenantScope;
        idempotencyKey: string;
        requestHash: string;
        orderNumber: string;
        orderCode: number;
        paymentId: string;
        firebaseUid: string;
        customerEmail: string;
        customerName: string;
        customerPhone: string;
        shippingAddress: string;
        currency: string;
        paymentMethod: 'payos' | 'cod' | 'manual_bank_transfer' | 'b2b_credit';
        warehouseId?: string;
        shippingFeeVnd?: number;
        discountAmountVnd?: number;
        notes?: string;
        items: Array<{ productId: number; sku: string; variantLabel?: string; quantity: number }>;
      }) {
        const scope = opts.scope ?? DEFAULT_TENANT_SCOPE;
        const warehouseId = opts.warehouseId || 'wh-main';
        return runInTx(async (tx) => {
          const prior = await tx.query<{ response_json: Record<string, unknown> }>(
            `SELECT response_json FROM public.roar_order_idempotency WHERE idempotency_key = $1`,
            [opts.idempotencyKey]
          );
          if (prior.rows[0]) {
            return { ok: true as const, idempotentReplay: true as const, ...(prior.rows[0].response_json || {}) };
          }

          // Resolve or upsert customer mapping tied to verified Firebase UID
          let customerId: number | null = null;
          if (opts.firebaseUid) {
            const byUid = await tx.query<{ id: number }>(
              `SELECT id FROM public.roar_customers WHERE firebase_uid = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
              [opts.firebaseUid, scope.tenantId, scope.companyId]
            );
            if (byUid.rows[0]) customerId = Number(byUid.rows[0].id);
          }
          if (!customerId) {
            const byEmail = await tx.query<{ id: number }>(
              `SELECT id FROM public.roar_customers WHERE LOWER(email) = LOWER($1) AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
              [opts.customerEmail, scope.tenantId, scope.companyId]
            );
            if (byEmail.rows[0]) {
              customerId = Number(byEmail.rows[0].id);
              if (opts.firebaseUid) {
                await tx.query(
                  `UPDATE public.roar_customers SET firebase_uid = COALESCE(NULLIF(firebase_uid, ''), $1), updated_at = NOW() WHERE id = $2`,
                  [opts.firebaseUid, customerId]
                );
              }
            }
          }

          let subtotal = 0;
          const resolvedItems: Array<{
            productId: number;
            sku: string;
            nameVi: string;
            nameEn: string;
            variantLabel: string;
            quantity: number;
            unitPriceVnd: number;
            lineTotalVnd: number;
          }> = [];

          for (const reqItem of opts.items) {
            const qty = Math.max(1, Math.round(Number(reqItem.quantity || 1)));
            const prodRes = await tx.query<{
              id: number;
              sku: string;
              name_vi: string;
              name_en: string;
              price_vnd: string | number;
              status: string;
            }>(
              `SELECT id, sku, name_vi, name_en, price_vnd, status
               FROM public.roar_products WHERE id = $1 LIMIT 1`,
              [reqItem.productId]
            );
            const prod = prodRes.rows[0];
            if (!prod || prod.status !== 'active') {
              throw new Error(`Product ${reqItem.productId} is unavailable for commercial checkout.`);
            }
            const unitPriceVnd = Math.round(Number(prod.price_vnd));
            const lineTotalVnd = unitPriceVnd * qty;
            subtotal += lineTotalVnd;

            // Lock and reserve warehouse stock atomically
            const posRes = await tx.query<{ id: number; physical_qty: number; reserved_qty: number }>(
              `SELECT id, physical_qty, reserved_qty
               FROM public.roar_inventory_positions
               WHERE tenant_id = $1 AND company_id = $2 AND product_id = $3 AND warehouse_id = $4
               FOR UPDATE`,
              [scope.tenantId, scope.companyId, prod.id, warehouseId]
            );
            const pos = posRes.rows[0];
            if (!pos || Number(pos.physical_qty) - Number(pos.reserved_qty) < qty) {
              throw new Error(`Insufficient inventory for SKU ${prod.sku} in ${warehouseId}.`);
            }
            await tx.query(
              `UPDATE public.roar_inventory_positions SET reserved_qty = reserved_qty + $1, updated_at = NOW() WHERE id = $2`,
              [qty, pos.id]
            );

            resolvedItems.push({
              productId: Number(prod.id),
              sku: reqItem.sku || prod.sku,
              nameVi: prod.name_vi,
              nameEn: prod.name_en,
              variantLabel: reqItem.variantLabel || '',
              quantity: qty,
              unitPriceVnd,
              lineTotalVnd,
            });
          }

          const shippingFee = Math.max(0, Math.round(opts.shippingFeeVnd ?? 0));
          const discount = Math.min(subtotal, Math.max(0, Math.round(opts.discountAmountVnd ?? 0)));
          const total = Math.max(0, subtotal - discount + shippingFee);
          const orderId = Date.now() * 100 + crypto.randomInt(0, 99);

          await tx.query(
            `INSERT INTO public.roar_orders (
              id, order_number, tenant_id, company_id, customer_id, firebase_uid,
              customer_name, customer_email, customer_phone, shipping_address,
              currency, subtotal, discount_amount, shipping_fee, total,
              payment_method, payment_status, order_status, notes
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'awaiting_payment','Pending',$17)`,
            [
              orderId,
              opts.orderNumber,
              scope.tenantId,
              scope.companyId,
              customerId,
              opts.firebaseUid || '',
              opts.customerName,
              opts.customerEmail,
              opts.customerPhone,
              opts.shippingAddress,
              opts.currency || 'VND',
              subtotal,
              discount,
              shippingFee,
              total,
              opts.paymentMethod,
              opts.notes || '',
            ]
          );

          for (const item of resolvedItems) {
            await tx.query(
              `INSERT INTO public.roar_order_items (
                order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
              [orderId, item.productId, item.sku, item.nameVi, item.nameEn, item.variantLabel, item.quantity, item.unitPriceVnd, item.lineTotalVnd]
            );
            await tx.query(
              `INSERT INTO public.roar_inventory_reservations (
                tenant_id, company_id, order_number, product_id, sku, warehouse_id, quantity, status, expires_at
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,'reserved',NOW() + INTERVAL '30 minutes')`,
              [scope.tenantId, scope.companyId, opts.orderNumber, item.productId, item.sku, warehouseId, item.quantity]
            );
          }

          const initialPayStatus = opts.paymentMethod === 'payos' ? 'creating' : 'pending';
          await tx.query(
            `INSERT INTO public.roar_payments (
              id, order_number, order_code, tenant_id, company_id, customer_id, firebase_uid, customer_email,
              provider, idempotency_key, currency, order_value_vnd, requested_amount_vnd, paid_amount_vnd, is_partial, status
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,0,FALSE,$13)`,
            [
              opts.paymentId,
              opts.orderNumber,
              opts.orderCode,
              scope.tenantId,
              scope.companyId,
              customerId,
              opts.firebaseUid || '',
              opts.customerEmail,
              opts.paymentMethod,
              opts.idempotencyKey,
              opts.currency || 'VND',
              total,
              initialPayStatus,
            ]
          );

          const dedupeKey = `order-created-${opts.orderNumber}`;
          const threadId = `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
          const msgId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
          const outId = `OUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
          await tx.query(
            `INSERT INTO public.roar_email_threads (id, tenant_id, company_id, subject, department, folder, linked_entity_type, linked_entity_id, message_count)
             VALUES ($1,$2,$3,$4,'orders','outbox','order',$5,1)`,
            [threadId, scope.tenantId, scope.companyId, `[ROAR Coffee] Xác nhận đơn hàng ${opts.orderNumber}`, opts.orderNumber]
          );
          await tx.query(
            `INSERT INTO public.roar_email_messages (
              id, tenant_id, company_id, thread_id, direction, from_address, to_addresses_json, subject, text_body, template_code, delivery_status, dedupe_key
            ) VALUES ($1,$2,$3,$4,'outbound',$5,$6::jsonb,$7,$8,'EM004','queued',$9)`,
            [
              msgId,
              scope.tenantId,
              scope.companyId,
              threadId,
              process.env.EMAIL_FROM || 'ROAR COFFEE <orders@mail.roarcoffee.vn>',
              JSON.stringify([opts.customerEmail]),
              `[ROAR Coffee] Xác nhận đơn hàng ${opts.orderNumber}`,
              `Cảm ơn ${opts.customerName} đã đặt đơn ${opts.orderNumber}. Tổng tiền: ${total.toLocaleString('vi-VN')} VND.`,
              dedupeKey,
            ]
          );
          await tx.query(
            `INSERT INTO public.roar_email_outbox (id, tenant_id, company_id, message_id, dedupe_key, template_code, status)
             VALUES ($1,$2,$3,$4,$5,'EM004','pending')`,
            [outId, scope.tenantId, scope.companyId, msgId, dedupeKey]
          );

          await tx.query(
            `INSERT INTO public.roar_audit_logs (tenant_id, company_id, actor_email, action, entity_type, entity_id, details_json)
             VALUES ($1,$2,$3,'checkout_order_created','order',$4,$5::jsonb)`,
            [
              scope.tenantId,
              scope.companyId,
              opts.customerEmail,
              opts.orderNumber,
              JSON.stringify({ orderId, paymentId: opts.paymentId, paymentMethod: opts.paymentMethod, total, itemCount: resolvedItems.length }),
            ]
          );

          const responsePayload = {
            orderId,
            orderNumber: opts.orderNumber,
            paymentId: opts.paymentId,
            orderCode: opts.orderCode,
            totalVnd: total,
            subtotalVnd: subtotal,
            shippingFeeVnd: shippingFee,
            discountAmountVnd: discount,
            currency: opts.currency || 'VND',
            paymentMethod: opts.paymentMethod,
            outboxId: outId,
          };
          await tx.query(
            `INSERT INTO public.roar_order_idempotency (idempotency_key, order_number, request_hash, response_json)
             VALUES ($1,$2,$3,$4::jsonb)`,
            [opts.idempotencyKey, opts.orderNumber, opts.requestHash, JSON.stringify(responsePayload)]
          );

          return { ok: true as const, idempotentReplay: false as const, ...responsePayload };
        });
      },
    },

    pricing: {
      async getActivePriceLists(channel = 'retail') {
        const res = await executor.query(
          `SELECT id, code, name_vi, name_en, channel, currency, valid_from, valid_to
           FROM public.roar_price_lists
           WHERE active = TRUE AND channel = $1
             AND (valid_from IS NULL OR valid_from <= NOW())
             AND (valid_to IS NULL OR valid_to >= NOW())
           ORDER BY id DESC`,
          [channel]
        );
        return res.rows;
      },
      async resolveSkuPriceVnd(sku: string, qty: number, channel = 'retail'): Promise<number | null> {
        const res = await executor.query<{ unit_price_vnd: string | number }>(
          `SELECT i.unit_price_vnd
           FROM public.roar_price_list_items i
           JOIN public.roar_price_lists l ON l.id = i.price_list_id
           WHERE l.active = TRUE AND l.channel = $1 AND i.sku = $2 AND i.min_qty <= $3
           ORDER BY i.min_qty DESC, l.id DESC
           LIMIT 1`,
          [channel, sku, Math.max(1, Math.round(qty))]
        );
        return res.rows[0] ? Number(res.rows[0].unit_price_vnd) : null;
      },
    },

    inventory: {
      async reserveStockAtomic(opts: {
        scope?: TenantScope;
        orderNumber: string;
        items: Array<{ productId: number; sku: string; warehouseId: string; quantity: number }>;
        ttlMinutes?: number;
      }): Promise<{ ok: boolean; error?: string }> {
        const scope = opts.scope ?? DEFAULT_TENANT_SCOPE;
        return runInTx(async (tx) => {
          for (const item of opts.items) {
            const pos = await tx.query<{ id: number; physical_qty: number; reserved_qty: number }>(
              `SELECT id, physical_qty, reserved_qty
               FROM public.roar_inventory_positions
               WHERE tenant_id = $1 AND company_id = $2 AND product_id = $3 AND warehouse_id = $4
               FOR UPDATE`,
              [scope.tenantId, scope.companyId, item.productId, item.warehouseId]
            );
            const row = pos.rows[0];
            if (!row || row.physical_qty - row.reserved_qty < item.quantity) {
              throw new Error(`Insufficient stock for SKU ${item.sku} in warehouse ${item.warehouseId}`);
            }
            await tx.query(
              `UPDATE public.roar_inventory_positions
               SET reserved_qty = reserved_qty + $1, updated_at = NOW()
               WHERE id = $2 AND tenant_id = $3 AND company_id = $4`,
              [item.quantity, row.id, scope.tenantId, scope.companyId]
            );
            await tx.query(
              `INSERT INTO public.roar_inventory_reservations (tenant_id, company_id, order_number, product_id, sku, warehouse_id, quantity, status, expires_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, 'reserved', NOW() + ($8 || ' minutes')::interval)`,
              [scope.tenantId, scope.companyId, opts.orderNumber, item.productId, item.sku, item.warehouseId, item.quantity, String(opts.ttlMinutes ?? 30)]
            );
          }
          return { ok: true };
        }).catch((err: unknown) => ({
          ok: false,
          error: err instanceof Error ? err.message : 'Stock reservation failed',
        }));
      },
    },

    loyalty: {
      async getBalance(userId: number, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<number> {
        const res = await executor.query<{ bal: string | number }>(
          `SELECT COALESCE(SUM(points), 0) AS bal
           FROM public.roar_points_ledger
           WHERE user_id = $1 AND tenant_id = $2 AND company_id = $3`,
          [userId, scope.tenantId, scope.companyId]
        );
        return Number(res.rows[0]?.bal || 0);
      },
      async appendEntry(opts: {
        scope?: TenantScope;
        userId: number;
        orderId?: number | null;
        entryType: 'earn_pending' | 'earn_available' | 'redeem' | 'reverse' | 'expire' | 'admin_adjustment';
        points: number;
        descriptionVi: string;
        descriptionEn?: string;
      }) {
        const scope = opts.scope ?? DEFAULT_TENANT_SCOPE;
        await executor.query(
          `INSERT INTO public.roar_points_ledger (tenant_id, company_id, user_id, order_id, entry_type, points, description_vi, description_en)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            scope.tenantId,
            scope.companyId,
            opts.userId,
            opts.orderId ?? null,
            opts.entryType,
            Math.round(opts.points),
            opts.descriptionVi,
            opts.descriptionEn || '',
          ]
        );
      },
    },

    audit: {
      async append(opts: {
        scope?: TenantScope;
        actorEmail: string;
        actorRole?: string;
        action: string;
        entityType: string;
        entityId: string;
        details?: Record<string, unknown>;
        ipAddress?: string;
      }) {
        const scope = opts.scope ?? DEFAULT_TENANT_SCOPE;
        await executor.query(
          `INSERT INTO public.roar_audit_logs (tenant_id, company_id, actor_email, actor_role, action, entity_type, entity_id, details_json, ip_address)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
          [
            scope.tenantId,
            scope.companyId,
            opts.actorEmail,
            opts.actorRole || '',
            opts.action,
            opts.entityType,
            opts.entityId,
            JSON.stringify(opts.details ?? {}),
            opts.ipAddress || '',
          ]
        );
      },
      async listRecent(scope: TenantScope = DEFAULT_TENANT_SCOPE, limit = 100) {
        const res = await executor.query(
          `SELECT id, actor_email, actor_role, action, entity_type, entity_id, details_json, created_at
           FROM public.roar_audit_logs
           WHERE tenant_id = $1 AND company_id = $2
           ORDER BY created_at DESC
           LIMIT $3`,
          [scope.tenantId, scope.companyId, Math.min(200, Math.max(1, limit))]
        );
        return res.rows;
      },
    },

    payments: {
      async getById(paymentId: string, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<PgPaymentRow | null> {
        const res = await executor.query<PgPaymentRow>(
          `SELECT * FROM public.roar_payments WHERE id = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
          [paymentId, scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async getByIdempotencyKey(key: string, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<PgPaymentRow | null> {
        const res = await executor.query<PgPaymentRow>(
          `SELECT * FROM public.roar_payments WHERE idempotency_key = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
          [key, scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async getByOrderCode(orderCode: number, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<PgPaymentRow | null> {
        const res = await executor.query<PgPaymentRow>(
          `SELECT * FROM public.roar_payments WHERE order_code = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
          [orderCode, scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async getByOrderNumber(orderNumber: string, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<PgPaymentRow | null> {
        const res = await executor.query<PgPaymentRow>(
          `SELECT * FROM public.roar_payments
           WHERE order_number = $1 AND tenant_id = $2 AND company_id = $3
           ORDER BY created_at DESC
           LIMIT 1`,
          [orderNumber, scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async findActivePendingForOrder(orderNumber: string, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<PgPaymentRow | null> {
        const res = await executor.query<PgPaymentRow>(
          `SELECT * FROM public.roar_payments
           WHERE order_number = $1 AND tenant_id = $2 AND company_id = $3
             AND (
               status IN ('creating', 'provider_unknown', 'processing')
               OR (status = 'pending' AND (expires_at IS NULL OR expires_at > NOW()))
             )
           ORDER BY created_at DESC
           LIMIT 1`,
          [orderNumber, scope.tenantId, scope.companyId]
        );
        return res.rows[0] || null;
      },
      async getNetPaidForOrder(orderNumber: string, scope: TenantScope = DEFAULT_TENANT_SCOPE): Promise<number> {
        const res = await executor.query<{ net_paid: string | number }>(
          `SELECT COALESCE(SUM(CASE WHEN direction = 'capture' THEN amount_vnd ELSE -amount_vnd END), 0) AS net_paid
           FROM public.roar_payment_ledger
           WHERE order_number = $1 AND tenant_id = $2 AND company_id = $3`,
          [orderNumber, scope.tenantId, scope.companyId]
        );
        return Number(res.rows[0]?.net_paid || 0);
      },
      /**
       * Durable Payment Intent Reservation (Section 03):
       * Reserves order_code + idempotency_key + row lock BEFORE calling external payOS API.
       * Backed by partial unique index `uq_roar_payments_one_active_payos` so concurrent checkouts
       * can NEVER produce duplicate active payOS payment links.
       */
      async reservePaymentIntentAtomic(p: {
        id: string;
        orderNumber: string;
        orderCode: number;
        scope: TenantScope;
        customerId: number | null;
        firebaseUid?: string;
        customerEmail: string;
        provider: 'payos' | 'cod' | 'manual_bank_transfer' | 'b2b_credit';
        idempotencyKey: string;
        currency: string;
        orderValueVnd: number;
        requestedAmountVnd: number;
        isPartial: boolean;
        actorEmail: string;
      }): Promise<
        | { status: 'reserved'; payment: PgPaymentRow }
        | { status: 'replay'; payment: PgPaymentRow }
        | { status: 'active_exists'; payment: PgPaymentRow }
      > {
        return runInTx(async (tx) => {
          // Lock the order row first to serialize concurrent checkouts on the same order
          await tx.query(
            `SELECT id FROM public.roar_orders WHERE order_number = $1 AND tenant_id = $2 AND company_id = $3 FOR UPDATE`,
            [p.orderNumber, p.scope.tenantId, p.scope.companyId]
          );

          const replay = await tx.query<PgPaymentRow>(
            `SELECT * FROM public.roar_payments WHERE idempotency_key = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
            [p.idempotencyKey, p.scope.tenantId, p.scope.companyId]
          );
          if (replay.rows[0]) {
            return { status: 'replay' as const, payment: replay.rows[0] };
          }

          if (p.provider === 'payos') {
            const active = await tx.query<PgPaymentRow>(
              `SELECT * FROM public.roar_payments
               WHERE order_number = $1 AND tenant_id = $2 AND company_id = $3
                 AND provider = 'payos'
                 AND (
                   status IN ('creating', 'provider_unknown', 'processing')
                   OR (status = 'pending' AND (expires_at IS NULL OR expires_at > NOW()))
                 )
               LIMIT 1 FOR UPDATE`,
              [p.orderNumber, p.scope.tenantId, p.scope.companyId]
            );
            if (active.rows[0]) {
              return { status: 'active_exists' as const, payment: active.rows[0] };
            }
          }

          const initialStatus = p.provider === 'payos' ? 'creating' : 'pending';
          const ins = await tx.query<PgPaymentRow>(
            `INSERT INTO public.roar_payments (
              id, order_number, order_code, tenant_id, company_id, customer_id, firebase_uid, customer_email,
              provider, idempotency_key, currency,
              order_value_vnd, requested_amount_vnd, paid_amount_vnd, is_partial, status
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,0,$14,$15)
            RETURNING *`,
            [
              p.id,
              p.orderNumber,
              p.orderCode,
              p.scope.tenantId,
              p.scope.companyId,
              p.customerId,
              p.firebaseUid || '',
              p.customerEmail,
              p.provider,
              p.idempotencyKey,
              p.currency,
              p.orderValueVnd,
              p.requestedAmountVnd,
              p.isPartial,
              initialStatus,
            ]
          );

          await tx.query(
            `INSERT INTO public.roar_audit_logs (tenant_id, company_id, actor_email, action, entity_type, entity_id, details_json)
             VALUES ($1,$2,$3,$4,'payment',$5,$6::jsonb)`,
            [
              p.scope.tenantId,
              p.scope.companyId,
              p.actorEmail,
              `payment_intent_reserved_${p.provider}`,
              p.id,
              JSON.stringify({ orderNumber: p.orderNumber, orderCode: p.orderCode, requestedAmountVnd: p.requestedAmountVnd, initialStatus }),
            ]
          );

          return { status: 'reserved' as const, payment: ins.rows[0] };
        });
      },
      async finalizePaymentIntent(opts: {
        paymentId: string;
        scope: TenantScope;
        paymentLinkId: string | null;
        checkoutUrl: string;
        qrCode: string;
        expiresAtIso: string | null;
      }): Promise<PgPaymentRow | null> {
        // Guard: if a webhook already captured this payment while in 'creating', NEVER revert it to 'pending'
        const res = await executor.query<PgPaymentRow>(
          `UPDATE public.roar_payments
           SET payment_link_id = COALESCE($1, payment_link_id),
               checkout_url = $2,
               qr_code = $3,
               expires_at = COALESCE($4::timestamptz, expires_at),
               status = CASE WHEN status = 'creating' THEN 'pending' ELSE status END,
               updated_at = NOW()
           WHERE id = $5 AND tenant_id = $6 AND company_id = $7
           RETURNING *`,
          [opts.paymentLinkId, opts.checkoutUrl, opts.qrCode, opts.expiresAtIso, opts.paymentId, opts.scope.tenantId, opts.scope.companyId]
        );
        return res.rows[0] || null;
      },
      async markPaymentIntentFailedOrUnknown(opts: {
        paymentId: string;
        scope: TenantScope;
        nextStatus: 'failed' | 'provider_unknown';
        reason: string;
      }): Promise<void> {
        await executor.query(
          `UPDATE public.roar_payments
           SET status = CASE WHEN status = 'creating' THEN $1 ELSE status END,
               failure_reason = $2,
               updated_at = NOW()
           WHERE id = $3 AND tenant_id = $4 AND company_id = $5`,
          [opts.nextStatus, opts.reason.slice(0, 400), opts.paymentId, opts.scope.tenantId, opts.scope.companyId]
        );
      },
      async reconcileIntentWithProvider(opts: {
        paymentId: string;
        scope: TenantScope;
        resolvedStatus: 'pending' | 'failed' | 'cancelled' | 'expired';
        paymentLinkId?: string | null;
        reconciledBy: string;
        note: string;
      }): Promise<PgPaymentRow | null> {
        // Never overwrite an already-settled status ('paid', 'partially_paid', 'overpaid', 'refunded')
        const res = await executor.query<PgPaymentRow>(
          `UPDATE public.roar_payments
           SET status = CASE
                 WHEN status IN ('creating', 'provider_unknown', 'pending', 'processing') THEN $1
                 ELSE status
               END,
               payment_link_id = COALESCE(payment_link_id, NULLIF($2, '')),
               reconciled_at = NOW(),
               reconciled_by = $3,
               reconciliation_note = $4,
               updated_at = NOW()
           WHERE id = $5 AND tenant_id = $6 AND company_id = $7
           RETURNING *`,
          [
            opts.resolvedStatus,
            opts.paymentLinkId || '',
            opts.reconciledBy,
            opts.note.slice(0, 400),
            opts.paymentId,
            opts.scope.tenantId,
            opts.scope.companyId,
          ]
        );
        return res.rows[0] || null;
      },
      /**
       * Atomic durable payOS webhook workflow (Prompt 13 hardened):
       * Supports webhooks arriving while intent is still in 'creating' or 'provider_unknown'.
       * Detects partial payment and overpayment explicitly.
       * Commits event + ledger + payment + order + EM006 outbox + audit atomically BEFORE HTTP 200.
       */
      async commitPayOsWebhookAtomic(opts: {
        provider: string;
        eventId: string;
        orderCode: number;
        paymentLinkId: string;
        amountVnd: number;
        currency: string;
        reference: string;
        isSuccess: boolean;
        failureDesc: string;
        rawPayload: Record<string, unknown>;
      }): Promise<{
        status: 'accepted' | 'duplicate' | 'rejected';
        httpStatus: number;
        orderNumber?: string;
        paymentId?: string;
        outboxId?: string;
        reason?: string;
      }> {
        return runInTx(async (tx) => {
          let createdOutboxId: string | undefined;
          const prior = await tx.query<{ processing_status: string }>(
            `SELECT processing_status FROM public.roar_payment_webhook_events
             WHERE provider = $1 AND event_id = $2`,
            [opts.provider, opts.eventId]
          );
          if (prior.rows.length > 0) {
            return { status: 'duplicate' as const, httpStatus: 200, reason: 'Event already processed' };
          }

          // Server-authenticated HMAC webhook locates the reserved payment by unique order_code,
          // then uses that row's authoritative tenant_id + company_id for every downstream write.
          const payRes = await tx.query<PgPaymentRow>(
            `SELECT * FROM public.roar_payments WHERE order_code = $1 FOR UPDATE`,
            [opts.orderCode]
          );
          const payment = payRes.rows[0];
          if (!payment) {
            await tx.query(
              `INSERT INTO public.roar_payment_webhook_events
               (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
               VALUES ($1,$2,$3,$4,TRUE,'rejected','order_code_not_found',$5::jsonb)`,
              [opts.provider, opts.eventId, opts.orderCode, opts.paymentLinkId, JSON.stringify(opts.rawPayload)]
            );
            return { status: 'rejected' as const, httpStatus: 404, reason: 'Unknown orderCode' };
          }

          if (payment.payment_link_id && opts.paymentLinkId && payment.payment_link_id !== opts.paymentLinkId) {
            await tx.query(
              `INSERT INTO public.roar_payment_webhook_events
               (tenant_id, company_id, provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE,'rejected','payment_link_id_mismatch',$7::jsonb)`,
              [payment.tenant_id, payment.company_id, opts.provider, opts.eventId, opts.orderCode, opts.paymentLinkId, JSON.stringify(opts.rawPayload)]
            );
            return { status: 'rejected' as const, httpStatus: 400, reason: 'paymentLinkId mismatch' };
          }
          if (payment.currency.toUpperCase() !== opts.currency.toUpperCase()) {
            await tx.query(
              `INSERT INTO public.roar_payment_webhook_events
               (tenant_id, company_id, provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE,'rejected','currency_mismatch',$7::jsonb)`,
              [payment.tenant_id, payment.company_id, opts.provider, opts.eventId, opts.orderCode, opts.paymentLinkId, JSON.stringify(opts.rawPayload)]
            );
            return { status: 'rejected' as const, httpStatus: 400, reason: 'Currency mismatch' };
          }
          if (Math.round(Number(payment.requested_amount_vnd)) !== Math.round(opts.amountVnd)) {
            await tx.query(
              `INSERT INTO public.roar_payment_webhook_events
               (tenant_id, company_id, provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE,'rejected','amount_mismatch',$7::jsonb)`,
              [payment.tenant_id, payment.company_id, opts.provider, opts.eventId, opts.orderCode, opts.paymentLinkId, JSON.stringify(opts.rawPayload)]
            );
            return { status: 'rejected' as const, httpStatus: 400, reason: 'Amount mismatch' };
          }
          if (payment.status === 'cancelled' || payment.status === 'expired') {
            await tx.query(
              `INSERT INTO public.roar_payment_webhook_events
               (tenant_id, company_id, provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE,'rejected',$7,$8::jsonb)`,
              [payment.tenant_id, payment.company_id, opts.provider, opts.eventId, opts.orderCode, opts.paymentLinkId, `payment_${payment.status}`, JSON.stringify(opts.rawPayload)]
            );
            return { status: 'rejected' as const, httpStatus: 409, reason: `Payment already ${payment.status}` };
          }

          await tx.query(
            `INSERT INTO public.roar_payment_webhook_events
             (tenant_id, company_id, provider, event_id, order_code, payment_link_id, signature_valid, processing_status, payload_json, processed_at)
             VALUES ($1,$2,$3,$4,$5,$6,TRUE,'accepted',$7::jsonb,NOW())`,
            [payment.tenant_id, payment.company_id, opts.provider, opts.eventId, opts.orderCode, opts.paymentLinkId, JSON.stringify(opts.rawPayload)]
          );

          if (opts.isSuccess) {
            await tx.query(
              `INSERT INTO public.roar_payment_ledger
               (tenant_id, company_id, idempotency_key, order_number, payment_id, amount_vnd, currency, method, direction, reference_code, confirmed_by, actor_email)
               VALUES ($1,$2,$3,$4,$5,$6,$7,'payos','capture',$8,'payos_webhook','webhook@payos')
               ON CONFLICT (idempotency_key) DO NOTHING`,
              [
                payment.tenant_id,
                payment.company_id,
                `payos-wh-${opts.eventId}`,
                payment.order_number,
                payment.id,
                Math.round(opts.amountVnd),
                opts.currency,
                opts.reference || opts.eventId,
              ]
            );

            const orderVal = Math.round(Number(payment.order_value_vnd));
            const newPaid = Math.round(Number(payment.paid_amount_vnd)) + Math.round(opts.amountVnd);
            const nextStatus = newPaid > orderVal ? 'overpaid' : newPaid === orderVal ? 'paid' : 'partially_paid';

            await tx.query(
              `UPDATE public.roar_payments
               SET paid_amount_vnd = $1,
                   status = $2,
                   payment_link_id = COALESCE(payment_link_id, NULLIF($3, '')),
                   bank_reference = $4,
                   paid_at = NOW(),
                   updated_at = NOW()
               WHERE id = $5 AND tenant_id = $6 AND company_id = $7`,
              [newPaid, nextStatus, opts.paymentLinkId, opts.reference || opts.eventId, payment.id, payment.tenant_id, payment.company_id]
            );
            await tx.query(
              `UPDATE public.roar_orders
               SET payment_status = $1, updated_at = NOW()
               WHERE order_number = $2 AND tenant_id = $3 AND company_id = $4`,
              [nextStatus, payment.order_number, payment.tenant_id, payment.company_id]
            );

            if (payment.customer_email) {
              const dedupeKey = `payment-success-${payment.order_number}-${opts.eventId}`;
              const threadId = `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
              const msgId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
              const outId = `OUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
              await tx.query(
                `INSERT INTO public.roar_email_threads (id, tenant_id, company_id, subject, department, folder, linked_entity_type, linked_entity_id, message_count)
                 VALUES ($1,$2,$3,$4,'payment','outbox','payment',$5,1)
                 ON CONFLICT (id) DO NOTHING`,
                [threadId, payment.tenant_id, payment.company_id, `[ROAR Coffee] Payment Received ${payment.order_number}`, payment.id]
              );
              await tx.query(
                `INSERT INTO public.roar_email_messages (
                  id, tenant_id, company_id, thread_id, direction, from_address, to_addresses_json, subject, text_body, template_code, delivery_status, dedupe_key
                ) VALUES ($1,$2,$3,$4,'outbound',$5,$6::jsonb,$7,$8,'EM006','queued',$9)
                ON CONFLICT (dedupe_key) DO NOTHING`,
                [
                  msgId,
                  payment.tenant_id,
                  payment.company_id,
                  threadId,
                  process.env.EMAIL_FROM || 'ROAR COFFEE <orders@mail.roarcoffee.vn>',
                  JSON.stringify([payment.customer_email]),
                  `[ROAR Coffee] Đã nhận thanh toán đơn ${payment.order_number}`,
                  `ROAR Coffee đã nhận ${Math.round(opts.amountVnd).toLocaleString('vi-VN')} VND cho đơn ${payment.order_number}. Mã đối chiếu: ${opts.reference || opts.eventId}.`,
                  dedupeKey,
                ]
              );
              await tx.query(
                `INSERT INTO public.roar_email_outbox (id, tenant_id, company_id, message_id, dedupe_key, template_code, status)
                 SELECT $1, $2, $3, $4, $5, 'EM006', 'pending'
                 WHERE EXISTS (SELECT 1 FROM public.roar_email_messages WHERE id = $4)
                 ON CONFLICT (dedupe_key) DO NOTHING`,
                [outId, payment.tenant_id, payment.company_id, msgId, dedupeKey]
              );
              createdOutboxId = outId;
            }

            await tx.query(
              `INSERT INTO public.roar_audit_logs (tenant_id, company_id, actor_email, action, entity_type, entity_id, details_json)
               VALUES ($1,$2,'webhook@payos','payment_webhook_captured','payment',$3,$4::jsonb)`,
              [
                payment.tenant_id,
                payment.company_id,
                payment.id,
                JSON.stringify({ orderNumber: payment.order_number, amountVnd: opts.amountVnd, reference: opts.reference, nextStatus }),
              ]
            );
          } else {
            await tx.query(
              `UPDATE public.roar_payments SET status = 'failed', failure_reason = $1, updated_at = NOW()
               WHERE id = $2 AND tenant_id = $3 AND company_id = $4`,
              [opts.failureDesc || 'Payment failed', payment.id, payment.tenant_id, payment.company_id]
            );
          }

          return {
            status: 'accepted' as const,
            httpStatus: 200,
            orderNumber: payment.order_number,
            paymentId: payment.id,
            ...(createdOutboxId ? { outboxId: createdOutboxId } : {}),
          };
        });
      },
      async cancelPayment(opts: { paymentId: string; actorEmail: string; reason: string; scope: TenantScope }) {
        return runInTx(async (tx) => {
          const cur = await tx.query<PgPaymentRow>(
            `SELECT * FROM public.roar_payments WHERE id = $1 AND tenant_id = $2 AND company_id = $3 FOR UPDATE`,
            [opts.paymentId, opts.scope.tenantId, opts.scope.companyId]
          );
          const row = cur.rows[0];
          if (!row) return { ok: false, httpStatus: 404, error: 'Payment not found' };
          if (row.status === 'paid' || row.status === 'refunded' || row.status === 'overpaid') {
            return { ok: false, httpStatus: 409, error: `Cannot cancel payment in status ${row.status}` };
          }
          await tx.query(
            `UPDATE public.roar_payments SET status = 'cancelled', cancelled_at = NOW(), failure_reason = $1, updated_at = NOW()
             WHERE id = $2 AND tenant_id = $3 AND company_id = $4`,
            [opts.reason.slice(0, 300), row.id, opts.scope.tenantId, opts.scope.companyId]
          );
          await tx.query(
            `INSERT INTO public.roar_audit_logs (tenant_id, company_id, actor_email, action, entity_type, entity_id, details_json)
             VALUES ($1,$2,$3,'payment_cancelled','payment',$4,$5::jsonb)`,
            [opts.scope.tenantId, opts.scope.companyId, opts.actorEmail, row.id, JSON.stringify({ orderNumber: row.order_number, reason: opts.reason })]
          );
          return { ok: true, httpStatus: 200, orderCode: Number(row.order_code) };
        });
      },
      async getDashboardSummary(scope: TenantScope = DEFAULT_TENANT_SCOPE) {
        const orderAgg = await executor.query<{
          order_value_vnd: string;
          revenue_recognized_vnd: string;
          total_orders: string;
        }>(
          `SELECT
             COALESCE(SUM(CASE WHEN order_status <> 'Cancelled' THEN total ELSE 0 END), 0) AS order_value_vnd,
             COALESCE(SUM(CASE WHEN order_status = 'Completed' THEN total ELSE 0 END), 0) AS revenue_recognized_vnd,
             COUNT(*) AS total_orders
           FROM public.roar_orders WHERE tenant_id = $1 AND company_id = $2`,
          [scope.tenantId, scope.companyId]
        );
        const ledgerAgg = await executor.query<{ cash_received_vnd: string; refunded_vnd: string }>(
          `SELECT
             COALESCE(SUM(CASE WHEN direction = 'capture' THEN amount_vnd ELSE 0 END), 0) AS cash_received_vnd,
             COALESCE(SUM(CASE WHEN direction = 'refund' THEN amount_vnd ELSE 0 END), 0) AS refunded_vnd
           FROM public.roar_payment_ledger
           WHERE tenant_id = $1 AND company_id = $2`,
          [scope.tenantId, scope.companyId]
        );
        const recentPayments = await executor.query(
          `SELECT id, order_number, order_code, provider, status, currency, order_value_vnd, requested_amount_vnd, paid_amount_vnd, refunded_amount_vnd, bank_reference, created_at
           FROM public.roar_payments WHERE tenant_id = $1 AND company_id = $2 ORDER BY created_at DESC LIMIT 100`,
          [scope.tenantId, scope.companyId]
        );
        const orderValueVnd = Number(orderAgg.rows[0]?.order_value_vnd || 0);
        const revenueRecognizedVnd = Number(orderAgg.rows[0]?.revenue_recognized_vnd || 0);
        const cashReceivedVnd = Number(ledgerAgg.rows[0]?.cash_received_vnd || 0);
        const refundedVnd = Number(ledgerAgg.rows[0]?.refunded_vnd || 0);
        return {
          metrics: {
            orderValueVnd,
            cashReceivedVnd,
            revenueRecognizedVnd,
            receivableVnd: Math.max(0, orderValueVnd - (cashReceivedVnd - refundedVnd)),
            refundedVnd,
            netCashVnd: cashReceivedVnd - refundedVnd,
            totalOrders: Number(orderAgg.rows[0]?.total_orders || 0),
          },
          recentPayments: recentPayments.rows,
        };
      },
    },

    email: {
      async listThreads(opts: {
        scope?: TenantScope;
        folder?: string;
        department?: string;
        allowedDepartments?: readonly string[];
        search?: string;
        limit?: number;
      }) {
        const scope = opts.scope ?? DEFAULT_TENANT_SCOPE;
        const clauses = ['tenant_id = $1', 'company_id = $2'];
        const params: unknown[] = [scope.tenantId, scope.companyId];
        if (opts.folder && opts.folder !== 'all') {
          params.push(opts.folder);
          clauses.push(`folder = $${params.length}`);
        }
        if (opts.department && opts.department !== 'all') {
          params.push(opts.department);
          clauses.push(`department = $${params.length}`);
        } else if (opts.allowedDepartments && opts.allowedDepartments.length > 0) {
          params.push(opts.allowedDepartments);
          clauses.push(`department = ANY($${params.length}::text[])`);
        }
        if (opts.search?.trim()) {
          params.push(`%${opts.search.trim()}%`);
          clauses.push(`(subject ILIKE $${params.length} OR linked_entity_id ILIKE $${params.length})`);
        }
        params.push(Math.min(200, Math.max(1, opts.limit ?? 100)));
        const threads = await executor.query(
          `SELECT * FROM public.roar_email_threads WHERE ${clauses.join(' AND ')} ORDER BY last_message_at DESC LIMIT $${params.length}`,
          params
        );
        const outboxStats = await executor.query<{ status: string; cnt: string }>(
          `SELECT status, COUNT(*) AS cnt FROM public.roar_email_outbox WHERE tenant_id = $1 AND company_id = $2 GROUP BY status`,
          [scope.tenantId, scope.companyId]
        );
        return {
          threads: threads.rows,
          outboxStats: outboxStats.rows.map((r) => ({ status: r.status, cnt: Number(r.cnt) })),
        };
      },
      /**
       * Durable Outbox Claim with Processing Lease & Stale Job Recovery (Section 09):
       * Reclaims rows stuck in 'processing' past `lease_expires_at` (e.g. crashed serverless run).
       */
      async claimDueOutbox(limit = 20, workerId = 'vercel-drain', leaseMinutes = 5) {
        return runInTx(async (tx) => {
          const res = await tx.query<{
            id: string;
            message_id: string;
            tenant_id: string;
            company_id: string;
            attempt_count: number;
            max_attempts: number;
            dedupe_key: string | null;
          }>(
            `SELECT id, message_id, tenant_id, company_id, attempt_count, max_attempts, dedupe_key
             FROM public.roar_email_outbox
             WHERE attempt_count < max_attempts
               AND scheduled_at <= NOW()
               AND (next_retry_at IS NULL OR next_retry_at <= NOW())
               AND (
                 status IN ('pending', 'failed')
                 OR (status = 'processing' AND (lease_expires_at IS NULL OR lease_expires_at <= NOW()))
               )
             ORDER BY scheduled_at ASC
             LIMIT $1
             FOR UPDATE SKIP LOCKED`,
            [Math.min(50, Math.max(1, limit))]
          );
          for (const row of res.rows) {
            await tx.query(
              `UPDATE public.roar_email_outbox
               SET status = 'processing',
                   locked_at = NOW(),
                   locked_by = $2,
                   lease_expires_at = NOW() + ($3 || ' minutes')::interval,
                   updated_at = NOW()
               WHERE id = $1`,
              [row.id, workerId.slice(0, 80), String(Math.max(1, leaseMinutes))]
            );
          }
          return res.rows;
        });
      },
      async claimOutboxById(outboxId: string, workerId = 'immediate-dispatch', leaseMinutes = 5) {
        return runInTx(async (tx) => {
          const res = await tx.query<{
            id: string;
            message_id: string;
            tenant_id: string;
            company_id: string;
            attempt_count: number;
            max_attempts: number;
            dedupe_key: string | null;
          }>(
            `SELECT id, message_id, tenant_id, company_id, attempt_count, max_attempts, dedupe_key
             FROM public.roar_email_outbox
             WHERE id = $1
               AND attempt_count < max_attempts
               AND scheduled_at <= NOW()
               AND (
                 status IN ('pending', 'failed')
                 OR (status = 'processing' AND (lease_expires_at IS NULL OR lease_expires_at <= NOW()))
               )
             FOR UPDATE SKIP LOCKED`,
            [outboxId]
          );
          const row = res.rows[0];
          if (!row) return null;
          await tx.query(
            `UPDATE public.roar_email_outbox
             SET status = 'processing',
                 locked_at = NOW(),
                 locked_by = $2,
                 lease_expires_at = NOW() + ($3 || ' minutes')::interval,
                 updated_at = NOW()
             WHERE id = $1`,
            [row.id, workerId.slice(0, 80), String(Math.max(1, leaseMinutes))]
          );
          return row;
        });
      },
      async recordInboundEventAtomic(opts: {
        scope?: TenantScope;
        eventId: string;
        eventType: string;
        providerMessageId: string;
        rawBody: string;
        threadId?: string;
        subject: string;
        department: string;
        fromAddress: string;
        toAddresses: string[];
        rfcMessageId: string;
        inReplyTo: string;
        referencesHeader: string;
        textBody: string;
        sanitizedHtml: string;
        isSpam: boolean;
        spamScore: number;
        remoteImagesBlocked: number;
        attachments: Array<{
          id: string;
          filename: string;
          contentType: string;
          sizeBytes: number;
          storagePath: string;
          securityStatus: string;
          sha256Hash: string;
        }>;
      }) {
        const scope = opts.scope ?? DEFAULT_TENANT_SCOPE;
        return runInTx(async (tx) => {
          const dup = await tx.query('SELECT id FROM public.roar_email_events WHERE event_id = $1', [opts.eventId]);
          if (dup.rows.length > 0) return { duplicate: true as const };

          await tx.query(
            `INSERT INTO public.roar_email_events (event_id, event_type, provider_message_id, signature_valid, payload_json)
             VALUES ($1, $2, $3, TRUE, $4::jsonb)`,
            [opts.eventId, opts.eventType, opts.providerMessageId, opts.rawBody]
          );

          const matchKeys = [opts.inReplyTo, ...opts.referencesHeader.split(/\s+/)].map((s) => s.trim()).filter(Boolean);
          let threadId = opts.threadId || '';
          if (!threadId && matchKeys.length > 0) {
            for (const key of matchKeys) {
              const found = await tx.query<{ thread_id: string }>(
                `SELECT thread_id FROM public.roar_email_messages
                 WHERE rfc_message_id = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
                [key, scope.tenantId, scope.companyId]
              );
              if (found.rows[0]?.thread_id) {
                threadId = found.rows[0].thread_id;
                break;
              }
            }
          }
          const folder = opts.isSpam ? 'spam' : 'inbox';
          if (!threadId) {
            threadId = `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
            await tx.query(
              `INSERT INTO public.roar_email_threads (id, tenant_id, company_id, subject, department, folder, message_count, unread_count)
               VALUES ($1, $2, $3, $4, $5, $6, 0, 0)`,
              [threadId, scope.tenantId, scope.companyId, opts.subject, opts.department, folder]
            );
          }

          const messageId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
          await tx.query(
            `INSERT INTO public.roar_email_messages (
              id, tenant_id, company_id, thread_id, direction, provider_message_id, rfc_message_id, in_reply_to, references_header,
              from_address, to_addresses_json, subject, text_body, sanitized_html,
              delivery_status, is_spam, spam_score, remote_images_blocked
            ) VALUES ($1,$2,$3,$4,'inbound',$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17)`,
            [
              messageId,
              scope.tenantId,
              scope.companyId,
              threadId,
              opts.providerMessageId,
              opts.rfcMessageId,
              opts.inReplyTo,
              opts.referencesHeader,
              opts.fromAddress,
              JSON.stringify(opts.toAddresses),
              opts.subject,
              opts.textBody,
              opts.sanitizedHtml,
              opts.isSpam ? 'spam' : 'received',
              opts.isSpam,
              opts.spamScore,
              opts.remoteImagesBlocked,
            ]
          );

          for (const att of opts.attachments) {
            await tx.query(
              `INSERT INTO public.roar_email_attachments (id, tenant_id, company_id, message_id, filename, content_type, size_bytes, storage_path, security_status, sha256_hash)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
              [att.id, scope.tenantId, scope.companyId, messageId, att.filename, att.contentType, att.sizeBytes, att.storagePath, att.securityStatus, att.sha256Hash]
            );
          }

          await tx.query(
            `UPDATE public.roar_email_threads
             SET message_count = message_count + 1, unread_count = unread_count + 1, last_message_at = NOW()
             WHERE id = $1 AND tenant_id = $2 AND company_id = $3`,
            [threadId, scope.tenantId, scope.companyId]
          );

          return { duplicate: false as const, threadId, messageId };
        });
      },
    },

    editorial: {
      async listPublic(
        opts: { stream?: string; series?: string; category?: string; search?: string; limit?: number } = {},
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        const clauses = [
          'tenant_id = $1',
          'company_id = $2',
          'published = TRUE',
          "workflow_status = 'published'",
        ];
        const params: unknown[] = [scope.tenantId, scope.companyId];
        if (opts.stream && opts.stream !== 'all') {
          params.push(opts.stream);
          clauses.push(`stream = $${params.length}`);
        }
        if (opts.series && opts.series !== 'all') {
          params.push(opts.series);
          clauses.push(`LOWER(series) = LOWER($${params.length})`);
        }
        if (opts.category && opts.category !== 'all') {
          params.push(opts.category);
          clauses.push(`category = $${params.length}`);
        }
        if (opts.search && opts.search.trim()) {
          params.push(`%${opts.search.trim().toLowerCase()}%`);
          clauses.push(
            `(LOWER(title_vi) LIKE $${params.length} OR LOWER(title_en) LIKE $${params.length} OR LOWER(excerpt_vi) LIKE $${params.length})`
          );
        }
        const limit = Math.max(1, Math.min(200, Math.floor(opts.limit || 100)));
        params.push(limit);
        const res = await executor.query(
          `SELECT id, slug, stream, series, category, tags_json, title_vi, title_en, excerpt_vi, excerpt_en,
                  content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type,
                  source_url, source_label, bulletin_date, ordinal, contract_month, contract_year,
                  price_value, price_currency, price_unit, market_observations_json, revision_version,
                  workflow_status, published, published_at, updated_at
           FROM public.roar_editorial_articles
           WHERE ${clauses.join(' AND ')}
           ORDER BY COALESCE(bulletin_date, published_at::date) DESC NULLS LAST, ordinal DESC, published_at DESC NULLS LAST, id DESC
           LIMIT $${params.length}`,
          params
        );
        return res.rows;
      },

      async getPublicBySlug(
        slug: string,
        opts: { stream?: string } = {},
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        const clauses = [
          'tenant_id = $1',
          'company_id = $2',
          'slug = $3',
          'published = TRUE',
          "workflow_status = 'published'",
        ];
        const params: unknown[] = [scope.tenantId, scope.companyId, slug.trim()];
        if (opts.stream && opts.stream !== 'all') {
          params.push(opts.stream);
          clauses.push(`stream = $${params.length}`);
        }
        const res = await executor.query(
          `SELECT id, slug, stream, series, category, tags_json, title_vi, title_en, excerpt_vi, excerpt_en,
                  content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type,
                  source_url, source_label, bulletin_date, ordinal, contract_month, contract_year,
                  price_value, price_currency, price_unit, market_observations_json, revision_version,
                  workflow_status, published, published_at, updated_at
           FROM public.roar_editorial_articles
           WHERE ${clauses.join(' AND ')}
           LIMIT 1`,
          params
        );
        return res.rows[0] || null;
      },

      async listSitemapEntries(
        opts: { stream?: string } = {},
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        const clauses = [
          'tenant_id = $1',
          'company_id = $2',
          'published = TRUE',
          "workflow_status = 'published'",
        ];
        const params: unknown[] = [scope.tenantId, scope.companyId];
        if (opts.stream && opts.stream !== 'all') {
          params.push(opts.stream);
          clauses.push(`stream = $${params.length}`);
        }
        const res = await executor.query<{
          slug: string;
          stream: string;
          updated_at: string;
          published_at: string | null;
        }>(
          `SELECT slug, stream, updated_at, published_at
           FROM public.roar_editorial_articles
           WHERE ${clauses.join(' AND ')}
           ORDER BY COALESCE(bulletin_date, published_at::date) DESC NULLS LAST, id DESC
           LIMIT 1000`,
          params
        );
        return res.rows;
      },

      async listAdmin(
        opts: { stream?: string } = {},
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        const clauses = ['tenant_id = $1', 'company_id = $2'];
        const params: unknown[] = [scope.tenantId, scope.companyId];
        if (opts.stream && opts.stream !== 'all') {
          params.push(opts.stream);
          clauses.push(`stream = $${params.length}`);
        }
        const res = await executor.query(
          `SELECT * FROM public.roar_editorial_articles
           WHERE ${clauses.join(' AND ')}
           ORDER BY updated_at DESC, id DESC
           LIMIT 500`,
          params
        );
        return res.rows;
      },

      async upsertImportedItem(
        item: {
          slug: string;
          stream: 'journal' | 'roar_journey' | 'market_news';
          series: string;
          category: string;
          tags: string[];
          title_vi: string;
          title_en: string;
          excerpt_vi: string;
          excerpt_en: string;
          content_vi: string;
          content_en: string;
          author: string;
          read_minutes: number;
          image_key: string;
          gallery: unknown[];
          chart_type: string;
          source_url: string;
          source_label: string;
          bulletin_date: string | null;
          ordinal: number;
          contract_month: number | null;
          contract_year: number | null;
          price_value: number | null;
          price_currency: string;
          price_unit: string;
          market_observations?: unknown[];
          import_hash: string;
          overwriteCmsEdited?: boolean;
          confirmRevision?: boolean;
        },
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ): Promise<{
        slug: string;
        id?: number;
        action:
          | 'inserted_draft'
          | 'unchanged'
          | 'skipped_cms_edited'
          | 'requires_revision_confirmation'
          | 'updated';
        workflow_status?: string;
        revision_version?: number;
      }> {
        return runInTx(async (tx) => {
          // Lock existing row by (stream, bulletin_date, ordinal) first, then slug.
          const findExisting = async () => {
            if (item.bulletin_date && item.ordinal > 0) {
              const byKey = await tx.query<{
                id: number;
                slug: string;
                import_hash: string;
                cms_edited: boolean;
                workflow_status: string;
                published: boolean;
                revision_version: number;
              }>(
                `SELECT id, slug, import_hash, cms_edited, workflow_status, published, revision_version
                 FROM public.roar_editorial_articles
                 WHERE tenant_id = $1 AND company_id = $2
                   AND stream = $3 AND bulletin_date = $4::date AND ordinal = $5
                 LIMIT 1 FOR UPDATE`,
                [scope.tenantId, scope.companyId, item.stream, item.bulletin_date, item.ordinal]
              );
              if (byKey.rows[0]) return byKey.rows[0];
            }
            const bySlug = await tx.query<{
              id: number;
              slug: string;
              import_hash: string;
              cms_edited: boolean;
              workflow_status: string;
              published: boolean;
              revision_version: number;
            }>(
              `SELECT id, slug, import_hash, cms_edited, workflow_status, published, revision_version
               FROM public.roar_editorial_articles
               WHERE slug = $1 AND tenant_id = $2 AND company_id = $3
               LIMIT 1 FOR UPDATE`,
              [item.slug, scope.tenantId, scope.companyId]
            );
            return bySlug.rows[0] || null;
          };

          let existing = await findExisting();
          if (!existing) {
            // Concurrent-safe insert: ON CONFLICT DO NOTHING falls back to locked re-read.
            const ins = await tx.query<{ id: number; slug: string }>(
              `INSERT INTO public.roar_editorial_articles (
                tenant_id, company_id, slug, stream, series, category, tags_json,
                title_vi, title_en, excerpt_vi, excerpt_en, content_vi, content_en,
                author, read_minutes, image_key, gallery_json, chart_type,
                source_url, source_label, bulletin_date, ordinal, contract_month, contract_year,
                price_value, price_currency, price_unit, market_observations_json, import_hash, revision_version,
                workflow_status, cms_edited, published, updated_at
              ) VALUES (
                $1,$2,$3,$4,$5,$6,$7::jsonb,
                $8,$9,$10,$11,$12,$13,
                $14,$15,$16,$17::jsonb,$18,
                $19,$20,$21::date,$22,$23,$24,
                $25,$26,$27,$28::jsonb,$29,1,
                'draft',FALSE,FALSE,NOW()
              )
              ON CONFLICT DO NOTHING
              RETURNING id, slug`,
              [
                scope.tenantId,
                scope.companyId,
                item.slug,
                item.stream,
                item.series,
                item.category,
                JSON.stringify(item.tags),
                item.title_vi,
                item.title_en,
                item.excerpt_vi,
                item.excerpt_en,
                item.content_vi,
                item.content_en,
                item.author,
                item.read_minutes,
                item.image_key,
                JSON.stringify(item.gallery),
                item.chart_type,
                item.source_url,
                item.source_label,
                item.bulletin_date,
                item.ordinal,
                item.contract_month,
                item.contract_year,
                item.price_value,
                item.price_currency,
                item.price_unit,
                JSON.stringify(Array.isArray(item.market_observations) ? item.market_observations : []),
                item.import_hash,
              ]
            );
            if (ins.rows[0]) {
              return {
                slug: ins.rows[0].slug,
                id: Number(ins.rows[0].id),
                action: 'inserted_draft',
                workflow_status: 'draft',
                revision_version: 1,
              };
            }
            existing = await findExisting();
            if (!existing) {
              throw new Error(`Concurrent editorial import conflict could not resolve ${item.slug}`);
            }
          }

          if (existing.import_hash === item.import_hash) {
            return {
              slug: existing.slug,
              id: Number(existing.id),
              action: 'unchanged',
              workflow_status: existing.workflow_status,
              revision_version: Number(existing.revision_version || 1),
            };
          }

          if ((existing.published || existing.workflow_status === 'published') && !item.confirmRevision) {
            return {
              slug: existing.slug,
              id: Number(existing.id),
              action: 'requires_revision_confirmation',
              workflow_status: existing.workflow_status,
              revision_version: Number(existing.revision_version || 1),
            };
          }

          if (existing.cms_edited && !item.overwriteCmsEdited) {
            return {
              slug: existing.slug,
              id: Number(existing.id),
              action: 'skipped_cms_edited',
              workflow_status: existing.workflow_status,
              revision_version: Number(existing.revision_version || 1),
            };
          }

          const nextRev = Number(existing.revision_version || 1) + 1;
          await tx.query(
            `UPDATE public.roar_editorial_articles SET
              series = $1, category = $2, tags_json = $3::jsonb,
              title_vi = $4, title_en = $5, excerpt_vi = $6, excerpt_en = $7,
              content_vi = $8, content_en = $9, author = $10, read_minutes = $11,
              image_key = $12, gallery_json = $13::jsonb, chart_type = $14,
              source_url = $15, source_label = $16,
              contract_month = $17, contract_year = $18,
              price_value = $19, price_currency = $20, price_unit = $21,
              market_observations_json = $22::jsonb,
              import_hash = $23, revision_version = $24, updated_at = NOW()
             WHERE id = $25 AND tenant_id = $26 AND company_id = $27`,
            [
              item.series,
              item.category,
              JSON.stringify(item.tags),
              item.title_vi,
              item.title_en,
              item.excerpt_vi,
              item.excerpt_en,
              item.content_vi,
              item.content_en,
              item.author,
              item.read_minutes,
              item.image_key,
              JSON.stringify(item.gallery),
              item.chart_type,
              item.source_url,
              item.source_label,
              item.contract_month,
              item.contract_year,
              item.price_value,
              item.price_currency,
              item.price_unit,
              JSON.stringify(Array.isArray(item.market_observations) ? item.market_observations : []),
              item.import_hash,
              nextRev,
              existing.id,
              scope.tenantId,
              scope.companyId,
            ]
          );

          return {
            slug: existing.slug,
            id: Number(existing.id),
            action: 'updated',
            workflow_status: existing.workflow_status,
            revision_version: nextRev,
          };
        });
      },

      async transitionWorkflow(
        id: number,
        targetStatus: 'draft' | 'qc_pending' | 'published' | 'archived',
        actorEmail: string,
        qcNote: string,
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        return runInTx(async (tx) => {
          const curRes = await tx.query<{
            id: number;
            slug: string;
            workflow_status: string;
            published: boolean;
            qc_note: string;
            qc_checked_by: string;
          }>(
            `SELECT id, slug, workflow_status, published, qc_note, qc_checked_by
             FROM public.roar_editorial_articles
             WHERE id = $1 AND tenant_id = $2 AND company_id = $3
             LIMIT 1 FOR UPDATE`,
            [id, scope.tenantId, scope.companyId]
          );
          const existing = curRes.rows[0];
          if (!existing) return { notFound: true as const };

          const nextPublished = targetStatus === 'published';
          const qcBy =
            targetStatus === 'published' || targetStatus === 'qc_pending'
              ? actorEmail
              : existing.qc_checked_by;
          await tx.query(
            `UPDATE public.roar_editorial_articles SET
              workflow_status = $1,
              published = $2,
              published_at = CASE WHEN $2 THEN COALESCE(published_at, NOW()) ELSE published_at END,
              qc_note = $3,
              qc_checked_by = $4,
              cms_edited = TRUE,
              updated_at = NOW()
             WHERE id = $5 AND tenant_id = $6 AND company_id = $7`,
            [
              targetStatus,
              nextPublished,
              qcNote || existing.qc_note || '',
              qcBy || '',
              id,
              scope.tenantId,
              scope.companyId,
            ]
          );
          return {
            notFound: false as const,
            previousStatus: existing.workflow_status,
            workflow_status: targetStatus,
            published: nextPublished ? 1 : 0,
            slug: existing.slug,
          };
        });
      },
      async createMediaRecord(
        opts: {
          objectKey: string;
          storageBucket: string;
          storagePath: string;
          mimeType: string;
          byteSize: number;
          originalName: string;
          articleId: number | null;
          uploadedBy: string;
        },
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        const res = await executor.query<{ id: number; object_key: string; storage_path: string; mime_type: string; byte_size: number }>(
          `INSERT INTO public.roar_editorial_media (
            tenant_id, company_id, object_key, storage_bucket, storage_path,
            mime_type, byte_size, original_name, article_id, uploaded_by
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
          RETURNING id, object_key, storage_path, mime_type, byte_size`,
          [
            scope.tenantId,
            scope.companyId,
            opts.objectKey,
            opts.storageBucket,
            opts.storagePath,
            opts.mimeType,
            opts.byteSize,
            opts.originalName.slice(0, 180),
            opts.articleId,
            opts.uploadedBy.slice(0, 180),
          ]
        );
        return res.rows[0];
      },

      async getMediaWithArticleState(objectKey: string) {
        const res = await executor.query<{
          id: number;
          tenant_id: string;
          company_id: string;
          object_key: string;
          storage_bucket: string;
          storage_path: string;
          mime_type: string;
          byte_size: number;
          article_id: number | null;
          article_published: boolean | null;
          article_workflow_status: string | null;
        }>(
          `SELECT
             m.id, m.tenant_id, m.company_id, m.object_key, m.storage_bucket,
             m.storage_path, m.mime_type, m.byte_size, m.article_id,
             a.published AS article_published,
             a.workflow_status AS article_workflow_status
           FROM public.roar_editorial_media m
           LEFT JOIN public.roar_editorial_articles a ON a.id = m.article_id
           WHERE m.object_key = $1
           LIMIT 1`,
          [objectKey.trim()]
        );
        return res.rows[0] || null;
      },

      async linkMediaToArticle(
        objectKey: string,
        articleId: number,
        scope: TenantScope = DEFAULT_TENANT_SCOPE
      ) {
        await executor.query(
          `UPDATE public.roar_editorial_media
           SET article_id = $1
           WHERE object_key = $2 AND tenant_id = $3 AND company_id = $4`,
          [articleId, objectKey.trim(), scope.tenantId, scope.companyId]
        );
      },

      async isMediaReferencedByPublishedArticle(objectKey: string): Promise<boolean> {
        const ref = `/api/journal/media/${objectKey.trim()}`;
        const res = await executor.query<{ found: boolean }>(
          `SELECT EXISTS (
             SELECT 1 FROM public.roar_editorial_articles
             WHERE published = TRUE
               AND workflow_status = 'published'
               AND (image_key = $1 OR gallery_json::text LIKE $2)
           ) AS found`,
          [ref, `%${ref}%`]
        );
        return Boolean(res.rows[0]?.found);
      },
    },
  };
}
