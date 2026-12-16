import type Database from 'better-sqlite3';
import { CURRENT_SCHEMA_VERSION, IS_EXTERNAL_DATA_DIR } from './db.ts';

export interface ProductionVaultCounts {
  users: number;
  orders: number;
  orderItems: number;
  walletTransactions: number;
  walletTopupRequests: number;
  pendingTopups: number;
  totalWalletBalanceVnd: number;
  pointsLedger: number;
  dailyCheckins: number;
  gameProgressRows: number;
  uniqueGamesTracked: number;
  gamePlays: number;
  gameRewardClaims: number;
  cubeawayProfiles: number;
  sagaProfiles: number;
  promotions: number;
  giftVoucherDispatches: number;
  coffeeSubscriptions: number;
  referrals: number;
  notifications: number;
  b2bInquiries: number;
  newsletterSubscribers: number;
  savedRecipes?: number;
  savedGames?: number;
}

export interface ProductionVaultSummary {
  schemaVersion: number;
  storageMode: 'external_volume' | 'local_workspace';
  exportedAt: string;
  counts: ProductionVaultCounts;
  migrations: Array<{ id: string; version: number; description: string; applied_at: string }>;
}

export interface ProductionVaultPayload {
  format: 'roar_production_vault_v1';
  schemaVersion: number;
  exportedAt: string;
  counts: ProductionVaultCounts;
  domains: {
    users: Array<Record<string, any>>;
    orders: Array<Record<string, any>>;
    order_items: Array<Record<string, any>>;
    wallet_transactions: Array<Record<string, any>>;
    wallet_topup_requests: Array<Record<string, any>>;
    points_ledger: Array<Record<string, any>>;
    daily_checkins: Array<Record<string, any>>;
    user_game_progress: Array<Record<string, any>>;
    cubeaway_profiles: Array<Record<string, any>>;
    saga_profiles: Array<Record<string, any>>;
    game_plays: Array<Record<string, any>>;
    game_reward_claims: Array<Record<string, any>>;
    promotions: Array<Record<string, any>>;
    gift_voucher_dispatches: Array<Record<string, any>>;
    coffee_subscriptions: Array<Record<string, any>>;
    referrals: Array<Record<string, any>>;
    user_notifications: Array<Record<string, any>>;
    b2b_inquiries: Array<Record<string, any>>;
    newsletter_subscribers: Array<Record<string, any>>;
    user_saved_recipes?: Array<Record<string, any>>;
    user_game_saves?: Array<Record<string, any>>;
  };
}

export interface ProductionVaultMergeStats {
  usersInserted: number;
  usersUpdated: number;
  ordersMerged: number;
  walletTransactionsMerged: number;
  walletTopupRequestsMerged: number;
  pointsEntriesMerged: number;
  gameProgressMerged: number;
  gameClaimsMerged: number;
  promotionsMerged: number;
  otherRecordsMerged: number;
  mergedAt: string;
}

function safeCount(db: Database.Database, sql: string): number {
  try {
    const row = db.prepare(sql).get() as { c?: number } | undefined;
    return Number(row?.c || 0);
  } catch {
    return 0;
  }
}

export function getProductionVaultSummary(db: Database.Database): ProductionVaultSummary {
  const counts: ProductionVaultCounts = {
    users: safeCount(db, 'SELECT COUNT(*) AS c FROM users'),
    orders: safeCount(db, 'SELECT COUNT(*) AS c FROM orders'),
    orderItems: safeCount(db, 'SELECT COUNT(*) AS c FROM order_items'),
    walletTransactions: safeCount(db, 'SELECT COUNT(*) AS c FROM wallet_transactions'),
    walletTopupRequests: safeCount(db, 'SELECT COUNT(*) AS c FROM wallet_topup_requests'),
    pendingTopups: safeCount(db, "SELECT COUNT(*) AS c FROM wallet_topup_requests WHERE status = 'pending'"),
    totalWalletBalanceVnd: safeCount(db, 'SELECT COALESCE(SUM(wallet_balance_vnd), 0) AS c FROM users'),
    pointsLedger: safeCount(db, 'SELECT COUNT(*) AS c FROM points_ledger'),
    dailyCheckins: safeCount(db, 'SELECT COUNT(*) AS c FROM daily_checkins'),
    gameProgressRows: safeCount(db, 'SELECT COUNT(*) AS c FROM user_game_progress'),
    uniqueGamesTracked: safeCount(db, 'SELECT COUNT(DISTINCT game_key) AS c FROM user_game_progress'),
    gamePlays: safeCount(db, 'SELECT COUNT(*) AS c FROM game_plays'),
    gameRewardClaims: safeCount(db, 'SELECT COUNT(*) AS c FROM game_reward_claims'),
    cubeawayProfiles: safeCount(db, 'SELECT COUNT(*) AS c FROM cubeaway_profiles'),
    sagaProfiles: safeCount(db, 'SELECT COUNT(*) AS c FROM saga_profiles'),
    promotions: safeCount(db, 'SELECT COUNT(*) AS c FROM promotions'),
    giftVoucherDispatches: safeCount(db, 'SELECT COUNT(*) AS c FROM gift_voucher_dispatches'),
    coffeeSubscriptions: safeCount(db, 'SELECT COUNT(*) AS c FROM coffee_subscriptions'),
    referrals: safeCount(db, 'SELECT COUNT(*) AS c FROM referrals'),
    notifications: safeCount(db, 'SELECT COUNT(*) AS c FROM user_notifications'),
    b2bInquiries: safeCount(db, 'SELECT COUNT(*) AS c FROM b2b_inquiries'),
    newsletterSubscribers: safeCount(db, 'SELECT COUNT(*) AS c FROM newsletter_subscribers'),
    savedRecipes: safeCount(db, 'SELECT COUNT(*) AS c FROM user_saved_recipes'),
    savedGames: safeCount(db, 'SELECT COUNT(*) AS c FROM user_game_saves'),
  };

  let migrations: Array<{ id: string; version: number; description: string; applied_at: string }> = [];
  try {
    migrations = db
      .prepare('SELECT id, version, description, applied_at FROM schema_migrations ORDER BY version DESC LIMIT 20')
      .all() as Array<{ id: string; version: number; description: string; applied_at: string }>;
  } catch {
    migrations = [];
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    storageMode: IS_EXTERNAL_DATA_DIR ? 'external_volume' : 'local_workspace',
    exportedAt: new Date().toISOString(),
    counts,
    migrations,
  };
}

export function exportProductionVault(db: Database.Database): ProductionVaultPayload {
  const summary = getProductionVaultSummary(db);

  const userEmailById = new Map<number, string>();
  const users = db.prepare('SELECT * FROM users ORDER BY id ASC').all() as Array<Record<string, any>>;
  for (const u of users) {
    userEmailById.set(Number(u.id), String(u.email || '').trim().toLowerCase());
  }

  const orderNumberById = new Map<number, string>();
  const rawOrders = db.prepare('SELECT * FROM orders ORDER BY id ASC').all() as Array<Record<string, any>>;
  const orders = rawOrders.map((o) => {
    orderNumberById.set(Number(o.id), String(o.order_number || ''));
    return {
      ...o,
      _user_email: o.user_id ? userEmailById.get(Number(o.user_id)) || String(o.customer_email || '').trim().toLowerCase() : '',
    };
  });

  const productSlugById = new Map<number, string>();
  try {
    const prods = db.prepare('SELECT id, slug FROM products').all() as Array<{ id: number; slug: string }>;
    for (const p of prods) productSlugById.set(Number(p.id), String(p.slug || ''));
  } catch {
    // ignore
  }

  const order_items = (db.prepare('SELECT * FROM order_items ORDER BY id ASC').all() as Array<Record<string, any>>).map(
    (item) => ({
      ...item,
      _order_number: orderNumberById.get(Number(item.order_id)) || '',
      _product_slug: productSlugById.get(Number(item.product_id)) || '',
    })
  );

  const attachUserEmail = (rows: Array<Record<string, any>>, idField = 'user_id') =>
    rows.map((r) => ({
      ...r,
      _user_email: r[idField] ? userEmailById.get(Number(r[idField])) || '' : '',
    }));

  const wallet_transactions = attachUserEmail(
    db.prepare('SELECT * FROM wallet_transactions ORDER BY id ASC').all() as Array<Record<string, any>>
  );
  const wallet_topup_requests = attachUserEmail(
    db.prepare('SELECT * FROM wallet_topup_requests ORDER BY id ASC').all() as Array<Record<string, any>>
  );
  const points_ledger = (
    db.prepare('SELECT * FROM points_ledger ORDER BY id ASC').all() as Array<Record<string, any>>
  ).map((r) => ({
    ...r,
    _user_email: r.user_id ? userEmailById.get(Number(r.user_id)) || '' : '',
    _order_number: r.order_id ? orderNumberById.get(Number(r.order_id)) || '' : '',
  }));
  const daily_checkins = attachUserEmail(
    db.prepare('SELECT * FROM daily_checkins ORDER BY id ASC').all() as Array<Record<string, any>>
  );
  const user_game_progress = attachUserEmail(
    db.prepare('SELECT * FROM user_game_progress ORDER BY user_id ASC, game_key ASC').all() as Array<Record<string, any>>
  );
  const cubeaway_profiles = attachUserEmail(
    db.prepare('SELECT * FROM cubeaway_profiles ORDER BY user_id ASC').all() as Array<Record<string, any>>
  );
  const saga_profiles = attachUserEmail(
    db.prepare('SELECT * FROM saga_profiles ORDER BY user_id ASC').all() as Array<Record<string, any>>
  );
  const game_plays = attachUserEmail(
    db.prepare('SELECT * FROM game_plays ORDER BY id DESC LIMIT 1500').all() as Array<Record<string, any>>
  );
  const game_reward_claims = (
    db.prepare('SELECT * FROM game_reward_claims ORDER BY id ASC').all() as Array<Record<string, any>>
  ).map((r) => ({
    ...r,
    _user_email: r.user_id ? userEmailById.get(Number(r.user_id)) || '' : '',
    _order_number: r.redeemed_order_id ? orderNumberById.get(Number(r.redeemed_order_id)) || '' : '',
  }));
  const promotions = db.prepare('SELECT * FROM promotions ORDER BY id ASC').all() as Array<Record<string, any>>;
  const gift_voucher_dispatches = (
    db.prepare('SELECT * FROM gift_voucher_dispatches ORDER BY id ASC').all() as Array<Record<string, any>>
  ).map((r) => ({
    ...r,
    _sender_email: r.sender_user_id ? userEmailById.get(Number(r.sender_user_id)) || '' : '',
  }));
  const coffee_subscriptions = attachUserEmail(
    db.prepare('SELECT * FROM coffee_subscriptions ORDER BY id ASC').all() as Array<Record<string, any>>
  );
  const referrals = (db.prepare('SELECT * FROM referrals ORDER BY id ASC').all() as Array<Record<string, any>>).map(
    (r) => ({
      ...r,
      _referrer_email: r.referrer_user_id ? userEmailById.get(Number(r.referrer_user_id)) || '' : '',
      _referee_email: r.referee_user_id
        ? userEmailById.get(Number(r.referee_user_id)) || String(r.referee_email || '').trim().toLowerCase()
        : String(r.referee_email || '').trim().toLowerCase(),
      _order_number: r.order_id ? orderNumberById.get(Number(r.order_id)) || '' : '',
    })
  );
  const user_notifications = attachUserEmail(
    db.prepare('SELECT * FROM user_notifications ORDER BY id DESC LIMIT 1000').all() as Array<Record<string, any>>
  );
  const b2b_inquiries = db.prepare('SELECT * FROM b2b_inquiries ORDER BY id ASC').all() as Array<Record<string, any>>;
  const newsletter_subscribers = db
    .prepare('SELECT * FROM newsletter_subscribers ORDER BY id ASC')
    .all() as Array<Record<string, any>>;

  let user_saved_recipes: Array<Record<string, any>> = [];
  try {
    user_saved_recipes = attachUserEmail(
      db.prepare('SELECT * FROM user_saved_recipes ORDER BY id ASC').all() as Array<Record<string, any>>
    );
  } catch {
    user_saved_recipes = [];
  }

  let user_game_saves: Array<Record<string, any>> = [];
  try {
    user_game_saves = attachUserEmail(
      db.prepare('SELECT * FROM user_game_saves ORDER BY id ASC').all() as Array<Record<string, any>>
    );
  } catch {
    user_game_saves = [];
  }

  return {
    format: 'roar_production_vault_v1',
    schemaVersion: summary.schemaVersion,
    exportedAt: summary.exportedAt,
    counts: summary.counts,
    domains: {
      users,
      orders,
      order_items,
      wallet_transactions,
      wallet_topup_requests,
      points_ledger,
      daily_checkins,
      user_game_progress,
      cubeaway_profiles,
      saga_profiles,
      game_plays,
      game_reward_claims,
      promotions,
      gift_voucher_dispatches,
      coffee_subscriptions,
      referrals,
      user_notifications,
      b2b_inquiries,
      newsletter_subscribers,
      user_saved_recipes,
      user_game_saves,
    },
  };
}

/**
 * Non-destructive Additive Merge:
 * Restores and merges customer accounts, orders, wallet ledgers, loyalty points, vouchers,
 * and all 53+ game progress checkpoints into the live database WITHOUT ever wiping or downgrading newer data.
 */
export function mergeProductionVault(
  db: Database.Database,
  payload: Partial<ProductionVaultPayload>
): ProductionVaultMergeStats {
  const d = payload?.domains;
  if (!d || typeof d !== 'object') {
    throw new Error('Dữ liệu Production Vault không hợp lệ.');
  }

  const stats: ProductionVaultMergeStats = {
    usersInserted: 0,
    usersUpdated: 0,
    ordersMerged: 0,
    walletTransactionsMerged: 0,
    walletTopupRequestsMerged: 0,
    pointsEntriesMerged: 0,
    gameProgressMerged: 0,
    gameClaimsMerged: 0,
    promotionsMerged: 0,
    otherRecordsMerged: 0,
    mergedAt: new Date().toISOString(),
  };

  const runMerge = db.transaction(() => {
    const emailToLiveUserId = new Map<string, number>();
    const existingUsers = db.prepare('SELECT id, email FROM users').all() as Array<{ id: number; email: string }>;
    for (const u of existingUsers) {
      emailToLiveUserId.set(String(u.email || '').trim().toLowerCase(), Number(u.id));
    }

    const resolveLiveUserId = (email?: unknown): number | null => {
      const clean = String(email || '').trim().toLowerCase();
      if (!clean) return null;
      return emailToLiveUserId.get(clean) ?? null;
    };

    // 1. USERS (Upsert by email — preserves existing accounts, adds missing members, keeps higher wallet balance)
    const incomingUsers = Array.isArray(d.users) ? d.users : [];
    const findUserByEmail = db.prepare('SELECT * FROM users WHERE LOWER(TRIM(email)) = ?');
    const findMemberCode = db.prepare('SELECT id FROM users WHERE member_code = ?');
    const insertUser = db.prepare(`
      INSERT INTO users (
        email, password_hash, full_name, phone, role, member_code, tier,
        email_verified, addresses_json, notification_prefs_json, privacy_prefs_json,
        deletion_requested, company_name, b2b_verified, wallet_balance_vnd, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateUserSafe = db.prepare(`
      UPDATE users SET
        full_name = CASE WHEN LENGTH(TRIM(full_name)) = 0 THEN ? ELSE full_name END,
        phone = CASE WHEN LENGTH(TRIM(phone)) = 0 THEN ? ELSE phone END,
        password_hash = CASE WHEN LENGTH(TRIM(password_hash)) = 0 AND LENGTH(TRIM(?)) > 0 THEN ? ELSE password_hash END,
        wallet_balance_vnd = MAX(wallet_balance_vnd, ?),
        b2b_verified = MAX(b2b_verified, ?)
      WHERE id = ?
    `);

    for (const u of incomingUsers) {
      const email = String(u?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) continue;
      const existing = findUserByEmail.get(email) as Record<string, any> | undefined;
      if (existing) {
        emailToLiveUserId.set(email, Number(existing.id));
        const incomingHash = String(u.password_hash || '');
        updateUserSafe.run(
          String(u.full_name || existing.full_name || 'ROAR Member'),
          String(u.phone || existing.phone || ''),
          incomingHash,
          incomingHash,
          Math.max(0, Math.round(Number(u.wallet_balance_vnd || 0))),
          u.b2b_verified ? 1 : 0,
          Number(existing.id)
        );
        stats.usersUpdated += 1;
      } else {
        let memberCode = String(u.member_code || `ROAR-${Date.now().toString(36).toUpperCase()}`);
        if (findMemberCode.get(memberCode)) {
          memberCode = `${memberCode}-${Math.floor(100 + Math.random() * 900)}`;
        }
        const safeRole = ['customer', 'b2b_partner', 'admin'].includes(String(u.role)) ? String(u.role) : 'customer';
        const info = insertUser.run(
          email,
          String(u.password_hash || ''),
          String(u.full_name || email.split('@')[0]),
          String(u.phone || ''),
          safeRole,
          memberCode,
          String(u.tier || 'ROAR Member'),
          u.email_verified ? 1 : 0,
          String(u.addresses_json || '[]'),
          String(u.notification_prefs_json || '{"email_orders":true,"email_offers":true,"zalo_updates":false}'),
          String(u.privacy_prefs_json || '{"marketing_consent":false,"analytics_consent":true}'),
          u.deletion_requested ? 1 : 0,
          String(u.company_name || ''),
          u.b2b_verified ? 1 : 0,
          Math.max(0, Math.round(Number(u.wallet_balance_vnd || 0))),
          String(u.created_at || new Date().toISOString())
        );
        emailToLiveUserId.set(email, Number(info.lastInsertRowid));
        stats.usersInserted += 1;
      }
    }

    // Build product lookup for order_items & gift_voucher_dispatches
    const productBySlug = new Map<string, number>();
    const productBySku = new Map<string, number>();
    let fallbackProductId = 1;
    const allProducts = db.prepare('SELECT id, slug, sku FROM products ORDER BY id ASC').all() as Array<{
      id: number;
      slug: string;
      sku: string;
    }>;
    if (allProducts.length > 0) fallbackProductId = Number(allProducts[0].id);
    for (const p of allProducts) {
      productBySlug.set(String(p.slug || ''), Number(p.id));
      productBySku.set(String(p.sku || ''), Number(p.id));
    }

    // 2. ORDERS & ORDER ITEMS (Additive by unique order_number)
    const orderNumberToLiveId = new Map<string, number>();
    const existingOrders = db.prepare('SELECT id, order_number, updated_at FROM orders').all() as Array<{
      id: number;
      order_number: string;
      updated_at: string;
    }>;
    const existingOrderUpdatedAt = new Map<string, string>();
    for (const o of existingOrders) {
      orderNumberToLiveId.set(String(o.order_number), Number(o.id));
      existingOrderUpdatedAt.set(String(o.order_number), String(o.updated_at || ''));
    }

    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
        currency, subtotal, discount_amount, points_redeemed, points_discount, shipping_fee, total,
        voucher_code, payment_method, payment_status, order_status, tracking_code, notes,
        require_invoice, invoice_company_name, invoice_tax_id, invoice_company_address, invoice_email,
        points_awarded, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateOrderIfNewer = db.prepare(`
      UPDATE orders SET
        payment_status = ?, order_status = ?, tracking_code = ?, points_awarded = MAX(points_awarded, ?), updated_at = ?
      WHERE id = ?
    `);

    const newlyInsertedOrderNumbers = new Set<string>();
    for (const o of Array.isArray(d.orders) ? d.orders : []) {
      const orderNum = String(o?.order_number || '').trim();
      if (!orderNum) continue;
      const liveUserId = resolveLiveUserId(o._user_email || o.customer_email);
      const safeOrderStatus = [
        'Pending',
        'Confirmed',
        'Processing',
        'Shipping',
        'Completed',
        'Cancelled',
        'Returned',
      ].includes(String(o.order_status))
        ? String(o.order_status)
        : 'Pending';

      const existingId = orderNumberToLiveId.get(orderNum);
      if (existingId) {
        const prevUpd = existingOrderUpdatedAt.get(orderNum) || '';
        const incUpd = String(o.updated_at || '');
        if (incUpd > prevUpd) {
          updateOrderIfNewer.run(
            String(o.payment_status || 'awaiting_payment'),
            safeOrderStatus,
            String(o.tracking_code || ''),
            Math.max(0, Math.round(Number(o.points_awarded || 0))),
            incUpd,
            existingId
          );
          stats.ordersMerged += 1;
        }
      } else {
        const info = insertOrder.run(
          orderNum,
          liveUserId,
          String(o.customer_name || 'Khách hàng ROAR'),
          String(o.customer_email || ''),
          String(o.customer_phone || ''),
          String(o.shipping_address || ''),
          String(o.currency || 'VND'),
          Math.round(Number(o.subtotal || 0)),
          Math.round(Number(o.discount_amount || 0)),
          Math.round(Number(o.points_redeemed || 0)),
          Math.round(Number(o.points_discount || 0)),
          Math.round(Number(o.shipping_fee || 0)),
          Math.round(Number(o.total || 0)),
          String(o.voucher_code || ''),
          String(o.payment_method || 'bank_transfer'),
          String(o.payment_status || 'awaiting_payment'),
          safeOrderStatus,
          String(o.tracking_code || ''),
          String(o.notes || ''),
          o.require_invoice ? 1 : 0,
          String(o.invoice_company_name || ''),
          String(o.invoice_tax_id || ''),
          String(o.invoice_company_address || ''),
          String(o.invoice_email || ''),
          Math.max(0, Math.round(Number(o.points_awarded || 0))),
          String(o.created_at || new Date().toISOString()),
          String(o.updated_at || o.created_at || new Date().toISOString())
        );
        orderNumberToLiveId.set(orderNum, Number(info.lastInsertRowid));
        newlyInsertedOrderNumbers.add(orderNum);
        stats.ordersMerged += 1;
      }
    }

    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, sku, product_name_vi, product_name_en,
        variant_label, quantity, unit_price_vnd, line_total_vnd
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of Array.isArray(d.order_items) ? d.order_items : []) {
      const orderNum = String(item?._order_number || '').trim();
      if (!orderNum || !newlyInsertedOrderNumbers.has(orderNum)) continue;
      const liveOrderId = orderNumberToLiveId.get(orderNum);
      if (!liveOrderId) continue;
      const liveProductId =
        productBySlug.get(String(item._product_slug || '')) ||
        productBySku.get(String(item.sku || '')) ||
        fallbackProductId;
      insertOrderItem.run(
        liveOrderId,
        liveProductId,
        String(item.sku || 'ROAR-SKU'),
        String(item.product_name_vi || 'ROAR Coffee'),
        String(item.product_name_en || item.product_name_vi || 'ROAR Coffee'),
        String(item.variant_label || 'Standard'),
        Math.max(1, Math.round(Number(item.quantity || 1))),
        Math.round(Number(item.unit_price_vnd || 0)),
        Math.round(Number(item.line_total_vnd || 0))
      );
    }

    // 3. WALLET LEDGER (Immutable append-only deduplicated merge + recalculate authoritative balance)
    const checkWalletTx = db.prepare(`
      SELECT id FROM wallet_transactions
      WHERE user_id = ? AND tx_type = ? AND amount_vnd = ? AND created_at = ? AND COALESCE(reference_code, '') = ?
      LIMIT 1
    `);
    const insertWalletTx = db.prepare(`
      INSERT INTO wallet_transactions (
        user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const touchedWalletUsers = new Set<number>();

    for (const tx of Array.isArray(d.wallet_transactions) ? d.wallet_transactions : []) {
      const liveUid = resolveLiveUserId(tx?._user_email);
      if (!liveUid) continue;
      const txType = ['topup', 'spend', 'refund'].includes(String(tx.tx_type)) ? String(tx.tx_type) : 'topup';
      const amount = Math.round(Number(tx.amount_vnd || 0));
      const createdAt = String(tx.created_at || new Date().toISOString());
      const refCode = String(tx.reference_code || '');
      if (checkWalletTx.get(liveUid, txType, amount, createdAt, refCode)) continue;
      insertWalletTx.run(
        liveUid,
        txType,
        amount,
        Math.round(Number(tx.bonus_vnd || 0)),
        Math.round(Number(tx.bonus_pct || 0)),
        Math.round(Number(tx.points_delta || 0)),
        String(tx.note || ''),
        refCode,
        createdAt
      );
      touchedWalletUsers.add(liveUid);
      stats.walletTransactionsMerged += 1;
    }

    // Recalculate wallet balance from ledger when wallet entries were merged (keeps max to never downgrade)
    const calcWalletSum = db.prepare(`
      SELECT COALESCE(SUM(CASE WHEN tx_type = 'spend' THEN -ABS(amount_vnd) ELSE (amount_vnd + bonus_vnd) END), 0) AS bal
      FROM wallet_transactions WHERE user_id = ?
    `);
    const syncWalletBalance = db.prepare(
      'UPDATE users SET wallet_balance_vnd = MAX(wallet_balance_vnd, ?) WHERE id = ?'
    );
    for (const uid of touchedWalletUsers) {
      const row = calcWalletSum.get(uid) as { bal?: number } | undefined;
      syncWalletBalance.run(Math.max(0, Math.round(Number(row?.bal || 0))), uid);
    }

    // 4. WALLET TOP-UP REQUESTS (Deduplicate by reference_code)
    const findTopupByRef = db.prepare('SELECT id, status FROM wallet_topup_requests WHERE reference_code = ? LIMIT 1');
    const insertTopup = db.prepare(`
      INSERT INTO wallet_topup_requests (
        user_id, amount_vnd, bonus_pct, bonus_vnd, total_credit_vnd, points_delta,
        reference_code, status, admin_note, reviewed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateTopupStatus = db.prepare(`
      UPDATE wallet_topup_requests SET status = ?, admin_note = ?, reviewed_at = ? WHERE id = ? AND status = 'pending'
    `);
    for (const reqRow of Array.isArray(d.wallet_topup_requests) ? d.wallet_topup_requests : []) {
      const liveUid = resolveLiveUserId(reqRow?._user_email);
      const refCode = String(reqRow?.reference_code || '').trim();
      if (!liveUid || !refCode) continue;
      const safeStatus = ['pending', 'approved', 'rejected'].includes(String(reqRow.status))
        ? String(reqRow.status)
        : 'pending';
      const existing = findTopupByRef.get(refCode) as { id: number; status: string } | undefined;
      if (existing) {
        if (existing.status === 'pending' && safeStatus !== 'pending') {
          updateTopupStatus.run(safeStatus, String(reqRow.admin_note || ''), reqRow.reviewed_at || null, existing.id);
          stats.walletTopupRequestsMerged += 1;
        }
      } else {
        insertTopup.run(
          liveUid,
          Math.round(Number(reqRow.amount_vnd || 0)),
          Math.round(Number(reqRow.bonus_pct || 0)),
          Math.round(Number(reqRow.bonus_vnd || 0)),
          Math.round(Number(reqRow.total_credit_vnd || 0)),
          Math.round(Number(reqRow.points_delta || 0)),
          refCode,
          safeStatus,
          String(reqRow.admin_note || ''),
          reqRow.reviewed_at || null,
          String(reqRow.created_at || new Date().toISOString())
        );
        stats.walletTopupRequestsMerged += 1;
      }
    }

    // 5. POINTS LEDGER & DAILY CHECKINS
    const checkPointsRow = db.prepare(`
      SELECT id FROM points_ledger
      WHERE user_id = ? AND entry_type = ? AND points = ? AND created_at = ? AND description_vi = ?
      LIMIT 1
    `);
    const insertPointsRow = db.prepare(`
      INSERT INTO points_ledger (
        user_id, order_id, entry_type, points, description_vi, description_en, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of Array.isArray(d.points_ledger) ? d.points_ledger : []) {
      const liveUid = resolveLiveUserId(p?._user_email);
      if (!liveUid) continue;
      const entryType = [
        'earn_pending',
        'earn_available',
        'redeem',
        'reverse',
        'expire',
        'admin_adjustment',
      ].includes(String(p.entry_type))
        ? String(p.entry_type)
        : 'earn_available';
      const pts = Math.round(Number(p.points || 0));
      const createdAt = String(p.created_at || new Date().toISOString());
      const descVi = String(p.description_vi || 'Điểm thưởng ROAR');
      if (checkPointsRow.get(liveUid, entryType, pts, createdAt, descVi)) continue;
      const liveOrderId = p._order_number ? orderNumberToLiveId.get(String(p._order_number)) ?? null : null;
      insertPointsRow.run(
        liveUid,
        liveOrderId,
        entryType,
        pts,
        descVi,
        String(p.description_en || descVi),
        p.expires_at || null,
        createdAt
      );
      stats.pointsEntriesMerged += 1;
    }

    const insertCheckin = db.prepare(`
      INSERT OR IGNORE INTO daily_checkins (user_id, checkin_date, streak_day, points_awarded, bonus_reward, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const c of Array.isArray(d.daily_checkins) ? d.daily_checkins : []) {
      const liveUid = resolveLiveUserId(c?._user_email);
      if (!liveUid || !c.checkin_date) continue;
      const info = insertCheckin.run(
        liveUid,
        String(c.checkin_date),
        Math.max(1, Math.round(Number(c.streak_day || 1))),
        Math.max(0, Math.round(Number(c.points_awarded || 10))),
        String(c.bonus_reward || ''),
        String(c.created_at || new Date().toISOString())
      );
      if (info.changes > 0) stats.otherRecordsMerged += 1;
    }

    // 6. MULTI-GAME PROGRESS ACROSS ALL 53+ GAMES (Always keeps MAX level, MAX score, newest state per game_key!)
    const upsertGameProgress = db.prepare(`
      INSERT INTO user_game_progress (
        user_id, game_key, current_level, max_level, best_score, stars_json, state_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, game_key) DO UPDATE SET
        max_level = MAX(user_game_progress.max_level, excluded.max_level),
        best_score = MAX(user_game_progress.best_score, excluded.best_score),
        current_level = CASE
          WHEN excluded.updated_at >= user_game_progress.updated_at THEN excluded.current_level
          ELSE user_game_progress.current_level
        END,
        stars_json = CASE
          WHEN excluded.updated_at >= user_game_progress.updated_at THEN excluded.stars_json
          ELSE user_game_progress.stars_json
        END,
        state_json = CASE
          WHEN excluded.updated_at >= user_game_progress.updated_at THEN excluded.state_json
          ELSE user_game_progress.state_json
        END,
        updated_at = MAX(user_game_progress.updated_at, excluded.updated_at)
    `);
    for (const g of Array.isArray(d.user_game_progress) ? d.user_game_progress : []) {
      const liveUid = resolveLiveUserId(g?._user_email);
      const gameKey = String(g?.game_key || '').trim();
      if (!liveUid || !gameKey) continue;
      upsertGameProgress.run(
        liveUid,
        gameKey,
        Math.max(1, Math.round(Number(g.current_level || 1))),
        Math.max(1, Math.round(Number(g.max_level || 1))),
        Math.max(0, Math.round(Number(g.best_score || 0))),
        String(g.stars_json || '{}'),
        String(g.state_json || '{}'),
        String(g.updated_at || new Date().toISOString())
      );
      stats.gameProgressMerged += 1;
    }

    // CubeAway & Saga dedicated profiles (non-destructive max merge)
    const upsertCubeaway = db.prepare(`
      INSERT INTO cubeaway_profiles (
        user_id, avatar_badge, xp, level, coins, current_level, max_level, total_score,
        levels_cleared, daily_cleared_count, last_daily_date, active_skin, unlocked_skins_json,
        active_backdrop, unlocked_backdrops_json, upgrades_json, tool_hammer, tool_shuffle, tool_hint,
        streak_days, last_login_date, streak_claimed_days_json, event_cleared_stages_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        xp = MAX(cubeaway_profiles.xp, excluded.xp),
        level = MAX(cubeaway_profiles.level, excluded.level),
        coins = MAX(cubeaway_profiles.coins, excluded.coins),
        current_level = MAX(cubeaway_profiles.current_level, excluded.current_level),
        max_level = MAX(cubeaway_profiles.max_level, excluded.max_level),
        total_score = MAX(cubeaway_profiles.total_score, excluded.total_score),
        levels_cleared = MAX(cubeaway_profiles.levels_cleared, excluded.levels_cleared),
        updated_at = MAX(cubeaway_profiles.updated_at, excluded.updated_at)
    `);
    for (const cp of Array.isArray(d.cubeaway_profiles) ? d.cubeaway_profiles : []) {
      const liveUid = resolveLiveUserId(cp?._user_email);
      if (!liveUid) continue;
      upsertCubeaway.run(
        liveUid,
        String(cp.avatar_badge || 'lion'),
        Math.max(0, Math.round(Number(cp.xp || 0))),
        Math.max(1, Math.round(Number(cp.level || 1))),
        Math.max(0, Math.round(Number(cp.coins || 120))),
        Math.max(1, Math.round(Number(cp.current_level || 1))),
        Math.max(1, Math.round(Number(cp.max_level || 1))),
        Math.max(0, Math.round(Number(cp.total_score || 0))),
        Math.max(0, Math.round(Number(cp.levels_cleared || 0))),
        Math.max(0, Math.round(Number(cp.daily_cleared_count || 0))),
        String(cp.last_daily_date || ''),
        String(cp.active_skin || 'arcade'),
        String(cp.unlocked_skins_json || '["arcade"]'),
        String(cp.active_backdrop || 'indigo_studio'),
        String(cp.unlocked_backdrops_json || '["indigo_studio"]'),
        String(cp.upgrades_json || '{"radar":0,"thruster":0,"shield":0,"arsenal":0}'),
        Math.max(0, Math.round(Number(cp.tool_hammer || 2))),
        Math.max(0, Math.round(Number(cp.tool_shuffle || 2))),
        Math.max(0, Math.round(Number(cp.tool_hint || 3))),
        Math.max(0, Math.round(Number(cp.streak_days || 0))),
        String(cp.last_login_date || ''),
        String(cp.streak_claimed_days_json || '[]'),
        String(cp.event_cleared_stages_json || '[]'),
        String(cp.updated_at || new Date().toISOString())
      );
      stats.gameProgressMerged += 1;
    }

    const upsertSaga = db.prepare(`
      INSERT INTO saga_profiles (
        user_id, avatar_badge, coins, current_level, max_level, total_score, seasonal_score,
        season_id, active_skin, unlocked_skins_json, booster_hammer, booster_switch8,
        booster_colorbomb, booster_moves5, last_daily_gift_date, daily_gift_streak, stats_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        coins = MAX(saga_profiles.coins, excluded.coins),
        current_level = MAX(saga_profiles.current_level, excluded.current_level),
        max_level = MAX(saga_profiles.max_level, excluded.max_level),
        total_score = MAX(saga_profiles.total_score, excluded.total_score),
        seasonal_score = MAX(saga_profiles.seasonal_score, excluded.seasonal_score),
        updated_at = MAX(saga_profiles.updated_at, excluded.updated_at)
    `);
    for (const sp of Array.isArray(d.saga_profiles) ? d.saga_profiles : []) {
      const liveUid = resolveLiveUserId(sp?._user_email);
      if (!liveUid) continue;
      upsertSaga.run(
        liveUid,
        String(sp.avatar_badge || 'lion'),
        Math.max(0, Math.round(Number(sp.coins || 180))),
        Math.max(1, Math.round(Number(sp.current_level || 1))),
        Math.max(1, Math.round(Number(sp.max_level || 1))),
        Math.max(0, Math.round(Number(sp.total_score || 0))),
        Math.max(0, Math.round(Number(sp.seasonal_score || 0))),
        String(sp.season_id || 'SEASON_2026_1'),
        String(sp.active_skin || 'barista_lion'),
        String(sp.unlocked_skins_json || '["barista_lion"]'),
        Math.max(0, Math.round(Number(sp.booster_hammer || 2))),
        Math.max(0, Math.round(Number(sp.booster_switch8 || 2))),
        Math.max(0, Math.round(Number(sp.booster_colorbomb || 1))),
        Math.max(0, Math.round(Number(sp.booster_moves5 || 2))),
        String(sp.last_daily_gift_date || ''),
        Math.max(0, Math.round(Number(sp.daily_gift_streak || 0))),
        String(sp.stats_json || '{}'),
        String(sp.updated_at || new Date().toISOString())
      );
      stats.gameProgressMerged += 1;
    }

    // 7. PROMOTIONS / PERSONAL VOUCHERS & GAME REWARD CLAIMS
    const insertPromo = db.prepare(`
      INSERT OR IGNORE INTO promotions (
        code, title_vi, title_en, description_vi, description_en, promo_type,
        discount_type, discount_value, max_discount, min_order_value, eligible_category,
        start_date, end_date, usage_limit, used_count, per_customer_limit, combinable,
        member_only, min_tier, terms_vi, terms_en, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const pr of Array.isArray(d.promotions) ? d.promotions : []) {
      const code = String(pr?.code || '').trim().toUpperCase();
      if (!code) continue;
      const discountType = ['percent', 'fixed', 'free_shipping'].includes(String(pr.discount_type))
        ? String(pr.discount_type)
        : 'fixed';
      const info = insertPromo.run(
        code,
        String(pr.title_vi || code),
        String(pr.title_en || pr.title_vi || code),
        String(pr.description_vi || ''),
        String(pr.description_en || pr.description_vi || ''),
        String(pr.promo_type || 'voucher'),
        discountType,
        Math.max(0, Math.round(Number(pr.discount_value || 0))),
        Math.max(0, Math.round(Number(pr.max_discount || 0))),
        Math.max(0, Math.round(Number(pr.min_order_value || 0))),
        String(pr.eligible_category || 'all'),
        String(pr.start_date || '2025-01-01'),
        String(pr.end_date || '2030-12-31'),
        Math.max(1, Math.round(Number(pr.usage_limit || 1))),
        Math.max(0, Math.round(Number(pr.used_count || 0))),
        Math.max(1, Math.round(Number(pr.per_customer_limit || 1))),
        pr.combinable ? 1 : 0,
        pr.member_only ? 1 : 0,
        String(pr.min_tier || ''),
        String(pr.terms_vi || ''),
        String(pr.terms_en || pr.terms_vi || ''),
        pr.active === 0 ? 0 : 1
      );
      if (info.changes > 0) stats.promotionsMerged += 1;
    }

    const insertClaim = db.prepare(`
      INSERT OR IGNORE INTO game_reward_claims (
        user_id, game_key, reward_id, claim_code, reward_type, reward_label_vi, reward_label_en,
        reward_value, promo_code, gift_product_id, gift_product_slug, gift_product_name_vi,
        gift_product_name_en, gift_product_variant, gift_image_key, status, redeemed_order_id,
        redeemed_at, expires_at, admin_note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const cl of Array.isArray(d.game_reward_claims) ? d.game_reward_claims : []) {
      const liveUid = resolveLiveUserId(cl?._user_email);
      const claimCode = String(cl?.claim_code || '').trim();
      if (!liveUid || !claimCode) continue;
      const rType = ['points', 'voucher_percent', 'voucher_fixed', 'free_shipping', 'product_gift'].includes(
        String(cl.reward_type)
      )
        ? String(cl.reward_type)
        : 'points';
      const rStatus = ['active', 'redeemed', 'fulfilled', 'expired', 'cancelled'].includes(String(cl.status))
        ? String(cl.status)
        : 'active';
      const liveOrderId = cl._order_number ? orderNumberToLiveId.get(String(cl._order_number)) ?? null : null;
      const info = insertClaim.run(
        liveUid,
        String(cl.game_key || 'wheel'),
        cl.reward_id ?? null,
        claimCode,
        rType,
        String(cl.reward_label_vi || 'Quà ROAR Play'),
        String(cl.reward_label_en || cl.reward_label_vi || 'ROAR Play Reward'),
        Math.max(0, Math.round(Number(cl.reward_value || 0))),
        String(cl.promo_code || ''),
        cl.gift_product_slug ? productBySlug.get(String(cl.gift_product_slug)) ?? null : null,
        String(cl.gift_product_slug || ''),
        String(cl.gift_product_name_vi || ''),
        String(cl.gift_product_name_en || ''),
        String(cl.gift_product_variant || ''),
        String(cl.gift_image_key || ''),
        rStatus,
        liveOrderId,
        cl.redeemed_at || null,
        String(cl.expires_at || '2030-12-31'),
        String(cl.admin_note || ''),
        String(cl.created_at || new Date().toISOString())
      );
      if (info.changes > 0) stats.gameClaimsMerged += 1;
    }

    // 8. SUBSCRIPTIONS, REFERRALS, GIFT VOUCHERS, NOTIFICATIONS, NEWSLETTER
    const checkSub = db.prepare(
      'SELECT id FROM coffee_subscriptions WHERE user_id = ? AND product_slug = ? AND created_at = ? LIMIT 1'
    );
    const insertSub = db.prepare(`
      INSERT INTO coffee_subscriptions (
        user_id, product_id, product_slug, product_name_vi, product_name_en,
        variant_label, grind_type, quantity, frequency_days, unit_price_vnd, discount_pct,
        status, shipping_address, notes, next_delivery_date, total_deliveries, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of Array.isArray(d.coffee_subscriptions) ? d.coffee_subscriptions : []) {
      const liveUid = resolveLiveUserId(s?._user_email);
      if (!liveUid || !s.product_slug) continue;
      const createdAt = String(s.created_at || new Date().toISOString());
      if (checkSub.get(liveUid, String(s.product_slug), createdAt)) continue;
      const safeStatus = ['active', 'paused', 'cancelled'].includes(String(s.status)) ? String(s.status) : 'active';
      insertSub.run(
        liveUid,
        productBySlug.get(String(s.product_slug)) ?? null,
        String(s.product_slug),
        String(s.product_name_vi || 'ROAR Coffee'),
        String(s.product_name_en || s.product_name_vi || 'ROAR Coffee'),
        String(s.variant_label || '250g'),
        String(s.grind_type || 'whole_bean'),
        Math.max(1, Math.round(Number(s.quantity || 1))),
        Math.max(7, Math.round(Number(s.frequency_days || 30))),
        Math.max(0, Math.round(Number(s.unit_price_vnd || 0))),
        Math.max(0, Math.round(Number(s.discount_pct || 12))),
        safeStatus,
        String(s.shipping_address || ''),
        String(s.notes || ''),
        String(s.next_delivery_date || new Date().toISOString().slice(0, 10)),
        Math.max(0, Math.round(Number(s.total_deliveries || 0))),
        createdAt,
        String(s.updated_at || createdAt)
      );
      stats.otherRecordsMerged += 1;
    }

    const insertGiftVoucher = db.prepare(`
      INSERT OR IGNORE INTO gift_voucher_dispatches (
        order_id, order_number, product_id, product_slug, voucher_code, purchase_mode,
        delivery_channel, sender_user_id, sender_name, sender_email, sender_phone,
        recipient_name, recipient_contact, gift_message, face_value_vnd, status,
        redeemed_at, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const gv of Array.isArray(d.gift_voucher_dispatches) ? d.gift_voucher_dispatches : []) {
      const code = String(gv?.voucher_code || '').trim();
      const liveOrderId = orderNumberToLiveId.get(String(gv?.order_number || ''));
      if (!code || !liveOrderId) continue;
      const pMode = gv.purchase_mode === 'gift' ? 'gift' : 'self';
      const dChan = gv.delivery_channel === 'email' ? 'email' : 'zalo_sms';
      const gStatus = ['pending_payment', 'active', 'redeemed', 'expired', 'cancelled'].includes(String(gv.status))
        ? String(gv.status)
        : 'active';
      const info = insertGiftVoucher.run(
        liveOrderId,
        String(gv.order_number),
        productBySlug.get(String(gv.product_slug || '')) ?? fallbackProductId,
        String(gv.product_slug || 'roar-gift-voucher'),
        code,
        pMode,
        dChan,
        resolveLiveUserId(gv._sender_email || gv.sender_email),
        String(gv.sender_name || 'ROAR Member'),
        String(gv.sender_email || ''),
        String(gv.sender_phone || ''),
        String(gv.recipient_name || 'Khách hàng ROAR'),
        String(gv.recipient_contact || ''),
        String(gv.gift_message || ''),
        Math.max(0, Math.round(Number(gv.face_value_vnd || 0))),
        gStatus,
        gv.redeemed_at || null,
        String(gv.expires_at || '2030-12-31'),
        String(gv.created_at || new Date().toISOString())
      );
      if (info.changes > 0) stats.otherRecordsMerged += 1;
    }

    const insertNewsletter = db.prepare(
      'INSERT OR IGNORE INTO newsletter_subscribers (email, language, created_at) VALUES (?, ?, ?)'
    );
    for (const ns of Array.isArray(d.newsletter_subscribers) ? d.newsletter_subscribers : []) {
      const email = String(ns?.email || '').trim().toLowerCase();
      if (!email) continue;
      const info = insertNewsletter.run(email, String(ns.language || 'vi'), String(ns.created_at || new Date().toISOString()));
      if (info.changes > 0) stats.otherRecordsMerged += 1;
    }

    const checkNotif = db.prepare(
      'SELECT id FROM user_notifications WHERE user_id = ? AND title_vi = ? AND created_at = ? LIMIT 1'
    );
    const insertNotif = db.prepare(`
      INSERT INTO user_notifications (user_id, title_vi, title_en, message_vi, message_en, category, link_url, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const n of Array.isArray(d.user_notifications) ? d.user_notifications : []) {
      const liveUid = resolveLiveUserId(n?._user_email);
      if (!liveUid || !n.title_vi) continue;
      const createdAt = String(n.created_at || new Date().toISOString());
      if (checkNotif.get(liveUid, String(n.title_vi), createdAt)) continue;
      const cat = ['order', 'promo', 'loyalty', 'system', 'event'].includes(String(n.category))
        ? String(n.category)
        : 'system';
      insertNotif.run(
        liveUid,
        String(n.title_vi),
        String(n.title_en || n.title_vi),
        String(n.message_vi || ''),
        String(n.message_en || n.message_vi || ''),
        cat,
        String(n.link_url || '/account'),
        n.is_read ? 1 : 0,
        createdAt
      );
      stats.otherRecordsMerged += 1;
    }

    // 9. B2B INQUIRIES (Non-destructive additive merge deduplicated by email + created_at + inquiry_type)
    const validInquiryTypes = new Set([
      'sample_request',
      'green_quotation',
      'wholesale_partner',
      'horeca',
      'oem_private_label',
      'export_inquiry',
      'corporate_gifting',
      'contact',
    ]);
    const validInquiryStatuses = new Set(['new', 'reviewing', 'quoted', 'closed']);
    const checkInquiry = db.prepare(
      'SELECT id FROM b2b_inquiries WHERE LOWER(TRIM(email)) = ? AND created_at = ? AND inquiry_type = ? LIMIT 1'
    );
    const insertInquiry = db.prepare(`
      INSERT INTO b2b_inquiries (
        inquiry_type, company_name, contact_name, email, phone, country, business_type,
        product_sku, packaging_option, estimated_volume, message, status, admin_notes, quoted_price, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const inq of Array.isArray(d.b2b_inquiries) ? d.b2b_inquiries : []) {
      const email = String(inq?.email || '').trim().toLowerCase();
      const contactName = String(inq?.contact_name || '').trim();
      const message = String(inq?.message || '').trim();
      if (!email || !contactName || !message) continue;
      const inqType = validInquiryTypes.has(String(inq.inquiry_type)) ? String(inq.inquiry_type) : 'contact';
      const inqStatus = validInquiryStatuses.has(String(inq.status)) ? String(inq.status) : 'new';
      const createdAt = String(inq.created_at || new Date().toISOString());
      if (checkInquiry.get(email, createdAt, inqType)) continue;
      insertInquiry.run(
        inqType,
        String(inq.company_name || ''),
        contactName,
        email,
        String(inq.phone || '00000000'),
        String(inq.country || 'Vietnam'),
        String(inq.business_type || ''),
        String(inq.product_sku || ''),
        String(inq.packaging_option || ''),
        String(inq.estimated_volume || ''),
        message,
        inqStatus,
        String(inq.admin_notes || ''),
        String(inq.quoted_price || ''),
        createdAt
      );
      stats.otherRecordsMerged += 1;
    }

    // 10. GAME PLAYS HISTORY (Non-destructive additive merge)
    const checkGamePlay = db.prepare(
      'SELECT id FROM game_plays WHERE user_id = ? AND game_key = ? AND play_date = ? AND score = ? AND created_at = ? LIMIT 1'
    );
    const insertGamePlay = db.prepare(`
      INSERT INTO game_plays (user_id, game_key, play_date, used_points, score, reward_id, claim_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const gp of Array.isArray(d.game_plays) ? d.game_plays : []) {
      const liveUid = resolveLiveUserId(gp?._user_email);
      const gameKey = String(gp?.game_key || '').trim();
      if (!liveUid || !gameKey) continue;
      const playDate = String(gp.play_date || new Date().toISOString().slice(0, 10));
      const score = Math.max(0, Math.round(Number(gp.score || 0)));
      const createdAt = String(gp.created_at || new Date().toISOString());
      if (checkGamePlay.get(liveUid, gameKey, playDate, score, createdAt)) continue;
      insertGamePlay.run(
        liveUid,
        gameKey,
        playDate,
        Math.max(0, Math.round(Number(gp.used_points || 0))),
        score,
        gp.reward_id ?? null,
        gp.claim_id ?? null,
        createdAt
      );
      stats.gameProgressMerged += 1;
    }

    // 11. MEMBER VAULT TABLES (user_saved_recipes & user_game_saves — ensure tables exist before merging)
    db.exec(`
      CREATE TABLE IF NOT EXISTS user_saved_recipes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        source_entry_id TEXT NOT NULL,
        title TEXT NOT NULL,
        author_name TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'phin',
        product_slug TEXT NOT NULL DEFAULT 'robusta-house-blend',
        ratio TEXT NOT NULL DEFAULT '',
        ingredients TEXT NOT NULL DEFAULT '',
        steps TEXT NOT NULL DEFAULT '',
        is_own_submission INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(user_id, source_entry_id)
      );
      CREATE TABLE IF NOT EXISTS user_game_saves (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        game_key TEXT NOT NULL,
        game_title TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'arcade',
        current_level INTEGER NOT NULL DEFAULT 1,
        max_level INTEGER NOT NULL DEFAULT 1,
        high_score INTEGER NOT NULL DEFAULT 0,
        last_score INTEGER NOT NULL DEFAULT 0,
        play_count INTEGER NOT NULL DEFAULT 0,
        resume_path TEXT NOT NULL DEFAULT '/play',
        is_bookmarked INTEGER NOT NULL DEFAULT 0,
        saved_state_json TEXT NOT NULL DEFAULT '{}',
        last_played_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(user_id, game_key)
      );
    `);

    const upsertSavedRecipe = db.prepare(`
      INSERT INTO user_saved_recipes (
        user_id, source_entry_id, title, author_name, category, product_slug,
        ratio, ingredients, steps, is_own_submission, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, source_entry_id) DO UPDATE SET
        title = CASE WHEN excluded.updated_at >= user_saved_recipes.updated_at THEN excluded.title ELSE user_saved_recipes.title END,
        notes = CASE WHEN LENGTH(TRIM(excluded.notes)) > 0 AND excluded.updated_at >= user_saved_recipes.updated_at THEN excluded.notes ELSE user_saved_recipes.notes END,
        is_own_submission = MAX(user_saved_recipes.is_own_submission, excluded.is_own_submission),
        updated_at = MAX(user_saved_recipes.updated_at, excluded.updated_at)
    `);
    for (const sr of Array.isArray(d.user_saved_recipes) ? d.user_saved_recipes : []) {
      const liveUid = resolveLiveUserId(sr?._user_email);
      const sourceId = String(sr?.source_entry_id || '').trim();
      const title = String(sr?.title || '').trim();
      if (!liveUid || !sourceId || !title) continue;
      const createdAt = String(sr.created_at || new Date().toISOString());
      upsertSavedRecipe.run(
        liveUid,
        sourceId,
        title,
        String(sr.author_name || ''),
        String(sr.category || 'phin'),
        String(sr.product_slug || 'robusta-house-blend'),
        String(sr.ratio || ''),
        String(sr.ingredients || ''),
        String(sr.steps || ''),
        sr.is_own_submission ? 1 : 0,
        String(sr.notes || ''),
        createdAt,
        String(sr.updated_at || createdAt)
      );
      stats.otherRecordsMerged += 1;
    }

    const upsertGameSave = db.prepare(`
      INSERT INTO user_game_saves (
        user_id, game_key, game_title, category, current_level, max_level,
        high_score, last_score, play_count, resume_path, is_bookmarked,
        saved_state_json, last_played_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, game_key) DO UPDATE SET
        game_title = CASE WHEN LENGTH(TRIM(excluded.game_title)) > 0 THEN excluded.game_title ELSE user_game_saves.game_title END,
        current_level = MAX(user_game_saves.current_level, excluded.current_level),
        max_level = MAX(user_game_saves.max_level, excluded.max_level),
        high_score = MAX(user_game_saves.high_score, excluded.high_score),
        last_score = CASE WHEN excluded.last_played_at >= user_game_saves.last_played_at THEN excluded.last_score ELSE user_game_saves.last_score END,
        play_count = MAX(user_game_saves.play_count, excluded.play_count),
        is_bookmarked = MAX(user_game_saves.is_bookmarked, excluded.is_bookmarked),
        saved_state_json = CASE WHEN excluded.updated_at >= user_game_saves.updated_at AND excluded.saved_state_json != '{}' THEN excluded.saved_state_json ELSE user_game_saves.saved_state_json END,
        last_played_at = MAX(user_game_saves.last_played_at, excluded.last_played_at),
        updated_at = MAX(user_game_saves.updated_at, excluded.updated_at)
    `);
    for (const gs of Array.isArray(d.user_game_saves) ? d.user_game_saves : []) {
      const liveUid = resolveLiveUserId(gs?._user_email);
      const gameKey = String(gs?.game_key || '').trim();
      if (!liveUid || !gameKey) continue;
      const lastPlayed = String(gs.last_played_at || new Date().toISOString());
      upsertGameSave.run(
        liveUid,
        gameKey,
        String(gs.game_title || gameKey),
        String(gs.category || 'arcade'),
        Math.max(1, Math.round(Number(gs.current_level || 1))),
        Math.max(1, Math.round(Number(gs.max_level || gs.current_level || 1))),
        Math.max(0, Math.round(Number(gs.high_score || 0))),
        Math.max(0, Math.round(Number(gs.last_score || 0))),
        Math.max(0, Math.round(Number(gs.play_count || 0))),
        String(gs.resume_path || '/play'),
        gs.is_bookmarked ? 1 : 0,
        String(gs.saved_state_json || '{}'),
        lastPlayed,
        String(gs.updated_at || lastPlayed)
      );
      stats.gameProgressMerged += 1;
    }
  });

  runMerge();
  return stats;
}
