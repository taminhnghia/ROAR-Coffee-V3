export interface CoaSensoryScores {
  fragrance: number;
  flavor: number;
  aftertaste: number;
  acidity: number;
  body: number;
  balance: number;
  sweetness: number;
}

export interface CoaCertificateRecord {
  id: number;
  cert_code: string;
  batch_code: string;
  product_name: string;
  origin_region: string;
  farm_elevation: string;
  varietal: string;
  process_method: string;
  roast_level: string;
  roast_date: string;
  harvest_crop: string;
  moisture_pct: number;
  screen_size: string;
  density_gl: number;
  sca_score: number;
  sensory: CoaSensoryScores;
  degas_hours: string;
  qa_inspector: string;
  notes: string;
  created_at: string;
}

export interface B2BCreditLedgerEntry {
  id: string;
  date: string;
  type: 'invoice' | 'payment';
  ref: string;
  amountVnd: number;
  note: string;
}

export interface B2BCreditAccountRecord {
  id: number;
  account_code: string;
  company_name: string;
  tax_id: string;
  contact_name: string;
  contact_email: string;
  phone: string;
  payment_terms: string;
  credit_limit_vnd: number;
  used_credit_vnd: number;
  next_due_date: string;
  status: string;
  ledger: B2BCreditLedgerEntry[];
  created_at: string;
}

export interface B2BVatRequestRecord {
  id: number;
  request_code: string;
  order_number: string;
  company_name: string;
  tax_id: string;
  company_address: string;
  recipient_email: string;
  amount_vnd: number;
  notes: string;
  status: 'pending' | 'issued' | 'rejected';
  invoice_number: string;
  created_at: string;
}

export interface RmaTicketRecord {
  id: number;
  ticket_code: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  issue_type: string;
  description: string;
  desired_resolution: string;
  status: 'open' | 'reviewing' | 'resolved' | 'rejected';
  admin_reply: string;
  updated_at: string;
  created_at: string;
}

export interface CuppingBookingRecord {
  id: number;
  booking_code: string;
  session_type: string;
  session_date: string;
  time_slot: string;
  guest_count: number;
  full_name: string;
  phone: string;
  email: string;
  company_name: string;
  tasting_focus: string;
  status: 'confirmed' | 'checked_in' | 'completed' | 'cancelled';
  created_at: string;
}

export interface AdminAuditLogRecord {
  id: number;
  actor_email: string;
  actor_role: string;
  category: string;
  action: string;
  target: string;
  detail: string;
  created_at: string;
}

interface ProSuiteStore {
  coaCertificates: CoaCertificateRecord[];
  creditAccounts: B2BCreditAccountRecord[];
  vatRequests: B2BVatRequestRecord[];
  rmaTickets: RmaTicketRecord[];
  cuppingBookings: CuppingBookingRecord[];
  auditLogs: AdminAuditLogRecord[];
}

const PRO_STORE_KEY = 'roar_pro_suite_v1';

function nowSql(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function buildDefaultStore(): ProSuiteStore {
  const today = new Date().toISOString().slice(0, 10);
  const due15 = new Date(Date.now() + 12 * 86400000).toISOString().slice(0, 10);
  const due25 = new Date(Date.now() + 24 * 86400000).toISOString().slice(0, 10);
  const nextSat = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);

  return {
    coaCertificates: [
      {
        id: 1,
        cert_code: 'COA-ROAR-2601',
        batch_code: 'ROAR-CD-2601',
        product_name: 'Arabica Cầu Đất Specialty Washed',
        origin_region: 'Cầu Đất, Đà Lạt, Lâm Đồng',
        farm_elevation: '1,520m – 1,650m',
        varietal: 'Bourbon · Catimor Tuyển Chọn',
        process_method: 'Full Washed · Phơi Giàn 18 Ngày',
        roast_level: 'Light-Medium (Agtron #64)',
        roast_date: today,
        harvest_crop: 'Vụ Mùa 2025/2026',
        moisture_pct: 10.6,
        screen_size: 'S18 (98.5%) · 0 Primary Defects',
        density_gl: 724,
        sca_score: 86.75,
        sensory: { fragrance: 8.75, flavor: 8.75, aftertaste: 8.5, acidity: 8.75, body: 8.5, balance: 8.75, sweetness: 9.0 },
        degas_hours: '36–72h (Tối ưu Pour-over & Espresso)',
        qa_inspector: 'Trần Hoàng Nam · Certified Q-Arabica Grader',
        notes: '100% rang mộc không tẩm bơ/phụ gia. Đạt chuẩn xuất khẩu SCA Specialty Grade.',
        created_at: nowSql(),
      },
      {
        id: 2,
        cert_code: 'COA-ROAR-2602',
        batch_code: 'ROAR-DL-2602',
        product_name: 'Fine Robusta Đắk Lắk Honey Process',
        origin_region: 'Cư M’gar, Đắk Lắk',
        farm_elevation: '750m – 820m',
        varietal: 'TR4 · Robusta Sẻ Chín Đỏ 100%',
        process_method: 'Red Honey · Lên Men Kỵ Khí 48h',
        roast_level: 'Medium-Dark (Agtron #52)',
        roast_date: today,
        harvest_crop: 'Vụ Mùa 2025/2026',
        moisture_pct: 11.1,
        screen_size: 'S18 (96%) · <2 Secondary Defects',
        density_gl: 708,
        sca_score: 84.25,
        sensory: { fragrance: 8.25, flavor: 8.5, aftertaste: 8.5, acidity: 8.0, body: 9.0, balance: 8.5, sweetness: 8.75 },
        degas_hours: '48–96h (Crema dày cho Phin & Espresso)',
        qa_inspector: 'Trần Hoàng Nam · Certified Q-Robusta Grader',
        notes: 'Hậu ngọt sô-cô-la đen, hạt dẻ rang và mật mía tự nhiên. Không gắt, không cháy khét.',
        created_at: nowSql(),
      },
      {
        id: 3,
        cert_code: 'COA-ROAR-2603',
        batch_code: 'ROAR-SR-2603',
        product_name: 'ROAR Signature Reserve Blend 70/30',
        origin_region: 'Cầu Đất (70%) + Đắk Lắk (30%)',
        farm_elevation: '800m – 1,600m',
        varietal: 'Arabica Washed + Fine Robusta Honey',
        process_method: 'Split-Roast · Phối Trộn Sau Rang',
        roast_level: 'Medium Omni (Agtron #58)',
        roast_date: today,
        harvest_crop: 'Vụ Mùa 2025/2026',
        moisture_pct: 10.8,
        screen_size: 'S18 Đồng Nhất',
        density_gl: 716,
        sca_score: 85.5,
        sensory: { fragrance: 8.5, flavor: 8.75, aftertaste: 8.5, acidity: 8.25, body: 8.75, balance: 8.75, sweetness: 8.75 },
        degas_hours: '48–72h',
        qa_inspector: 'Nguyễn Minh Khôi · Head Roaster ROAR',
        notes: 'Hồ sơ rang cân bằng đặc trưng của ROAR Coffee, phù hợp chuỗi quán và quà tặng doanh nghiệp.',
        created_at: nowSql(),
      },
    ],
    creditAccounts: [
      {
        id: 1,
        account_code: 'B2B-CR-001',
        company_name: 'Công Ty TNHH Chuỗi Cà Phê Sài Gòn Heritage',
        tax_id: '0316842190',
        contact_name: 'Lê Quang Minh',
        contact_email: 'procurement@saigonheritage.vn',
        phone: '0908 412 889',
        payment_terms: 'Net 30',
        credit_limit_vnd: 80000000,
        used_credit_vnd: 34500000,
        next_due_date: due15,
        status: 'active',
        ledger: [
          { id: 'INV-2602', date: '2026-11-28', type: 'invoice', ref: 'ROAR-B2B-8940', amountVnd: 27000000, note: '60kg Fine Robusta Honey + Tem OEM' },
          { id: 'PAY-2601', date: '2026-11-20', type: 'payment', ref: 'CK-VCB-9921', amountVnd: -15000000, note: 'Thanh toán đợt 1 chuyển khoản VietQR' },
          { id: 'INV-2601', date: '2026-11-12', type: 'invoice', ref: 'ROAR-B2B-8812', amountVnd: 22500000, note: '45kg Signature Blend + 15kg Cầu Đất' },
        ],
        created_at: nowSql(),
      },
      {
        id: 2,
        account_code: 'B2B-CR-002',
        company_name: 'Tập Đoàn Công Nghệ NovaLink Việt Nam',
        tax_id: '0109248811',
        contact_name: 'Phạm Thảo Nguyên',
        contact_email: 'admin.hr@novalink.vn',
        phone: '0912 775 210',
        payment_terms: 'Net 15',
        credit_limit_vnd: 50000000,
        used_credit_vnd: 18900000,
        next_due_date: due25,
        status: 'active',
        ledger: [
          { id: 'INV-2608', date: '2026-11-25', type: 'invoice', ref: 'ROAR-CORP-552', amountVnd: 18900000, note: '30 Hộp quà ROAR-CORP-01 + Hạt Pantry' },
        ],
        created_at: nowSql(),
      },
    ],
    vatRequests: [
      {
        id: 1,
        request_code: 'VAT-261201-308',
        order_number: 'ROAR-B2B-8940',
        company_name: 'Công Ty TNHH Chuỗi Cà Phê Sài Gòn Heritage',
        tax_id: '0316842190',
        company_address: '142 Nguyễn Huệ, Quận 1, TP.HCM',
        recipient_email: 'ketoan@saigonheritage.vn',
        amount_vnd: 27000000,
        notes: 'Xuất hóa đơn điện tử kèm bảng kê chi tiết theo hợp đồng.',
        status: 'issued',
        invoice_number: '0001842 · Ký hiệu 1C26TAA',
        created_at: nowSql(),
      },
    ],
    rmaTickets: [
      {
        id: 1,
        ticket_code: 'RMA-2601',
        order_number: 'ROAR-88412',
        customer_name: 'Nguyễn Quốc Bảo',
        customer_email: 'bao.nguyen@example.com',
        customer_phone: '0903 551 209',
        issue_type: 'wrong_grind',
        description: 'Mình đặt xay Phin nhưng nhận túi nguyên hạt, nhờ ROAR hỗ trợ đổi túi xay Phin giúp mình nhé.',
        desired_resolution: 'replace',
        status: 'resolved',
        admin_reply: 'ROAR đã gửi bù 01 túi 500g xay Phin mới rang sáng nay qua GHTK và tặng thêm voucher 50.000đ xin lỗi quý khách.',
        updated_at: nowSql(),
        created_at: nowSql(),
      },
    ],
    cuppingBookings: [
      {
        id: 1,
        booking_code: 'ROAR-TOUR-8801',
        session_type: 'b2b_roastery_tour',
        session_date: nextSat,
        time_slot: '10:00 – 11:30',
        guest_count: 3,
        full_name: 'Võ Thanh Tùng',
        phone: '0909 818 332',
        email: 'tung.vo@kafehouse.vn',
        company_name: 'Kafe House District 3',
        tasting_focus: 'Test mẫu Fine Robusta Honey & Blend Espresso cho menu mới',
        status: 'confirmed',
        created_at: nowSql(),
      },
    ],
    auditLogs: [
      {
        id: 1,
        actor_email: 'admin@roarcoffee.vn',
        actor_role: 'super_admin',
        category: 'inventory',
        action: 'Xác nhận nhập kho PO',
        target: 'PO-261201-4410',
        detail: 'Cộng +45 túi Arabica Cầu Đất 500g từ HTX Nông Trại Cầu Đất',
        created_at: nowSql(),
      },
      {
        id: 2,
        actor_email: 'admin@roarcoffee.vn',
        actor_role: 'super_admin',
        category: 'wallet',
        action: 'Duyệt nạp Ví ROAR',
        target: 'ROAR-VIP-0088',
        detail: 'Cộng +2.000.000đ sau khi đối soát VietQR thành công',
        created_at: nowSql(),
      },
      {
        id: 3,
        actor_email: 'admin@roarcoffee.vn',
        actor_role: 'super_admin',
        category: 'coa',
        action: 'Phát hành chứng thư COA',
        target: 'COA-ROAR-2601',
        detail: 'Lô rang ROAR-CD-2601 · Điểm SCA 86.75',
        created_at: nowSql(),
      },
      {
        id: 4,
        actor_email: 'admin@roarcoffee.vn',
        actor_role: 'super_admin',
        category: 'rma',
        action: 'Hoàn tất xử lý RMA',
        target: 'RMA-2601',
        detail: 'Đổi túi xay Phin miễn phí cho đơn ROAR-88412',
        created_at: nowSql(),
      },
    ],
  };
}

function readStore(): ProSuiteStore {
  if (typeof window === 'undefined') return buildDefaultStore();
  try {
    const raw = window.localStorage.getItem(PRO_STORE_KEY);
    if (!raw) {
      const seed = buildDefaultStore();
      window.localStorage.setItem(PRO_STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<ProSuiteStore>;
    const def = buildDefaultStore();
    return {
      coaCertificates: Array.isArray(parsed.coaCertificates) ? parsed.coaCertificates : def.coaCertificates,
      creditAccounts: Array.isArray(parsed.creditAccounts) ? parsed.creditAccounts : def.creditAccounts,
      vatRequests: Array.isArray(parsed.vatRequests) ? parsed.vatRequests : def.vatRequests,
      rmaTickets: Array.isArray(parsed.rmaTickets) ? parsed.rmaTickets : def.rmaTickets,
      cuppingBookings: Array.isArray(parsed.cuppingBookings) ? parsed.cuppingBookings : def.cuppingBookings,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : def.auditLogs,
    };
  } catch {
    return buildDefaultStore();
  }
}

function writeStore(store: ProSuiteStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRO_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function appendLocalAuditLog(entry: {
  actorEmail: string;
  category: string;
  action: string;
  target?: string;
  detail?: string;
}) {
  const store = readStore();
  store.auditLogs.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    actor_email: entry.actorEmail || 'admin@roarcoffee.vn',
    actor_role: 'admin',
    category: entry.category || 'system',
    action: entry.action,
    target: entry.target || '',
    detail: entry.detail || '',
    created_at: nowSql(),
  });
  store.auditLogs = store.auditLogs.slice(0, 250);
  writeStore(store);
}

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function tryHandleStaticProSuiteApi(opts: {
  pathname: string;
  search?: string;
  method: string;
  body: any;
  isAdmin: boolean;
  userEmail?: string;
}): Response | null {
  const { pathname, search = '', method, body, isAdmin, userEmail } = opts;
  const store = readStore();
  const params = new URLSearchParams(search);

  // 1. COA Certificates
  if (pathname === '/api/coa-certificates' && method === 'GET') {
    const q = String(params.get('q') || '').trim().toLowerCase();
    const list = store.coaCertificates.filter((c) =>
      !q
        ? true
        : c.cert_code.toLowerCase().includes(q) ||
          c.batch_code.toLowerCase().includes(q) ||
          c.product_name.toLowerCase().includes(q) ||
          c.origin_region.toLowerCase().includes(q)
    );
    return jsonRes({ certificates: list });
  }

  if (pathname.startsWith('/api/coa-certificates/') && method === 'GET') {
    const code = decodeURIComponent(pathname.replace('/api/coa-certificates/', '')).trim().toUpperCase();
    const found = store.coaCertificates.find(
      (c) => c.cert_code.toUpperCase() === code || c.batch_code.toUpperCase() === code
    );
    if (!found) return jsonRes({ error: 'Không tìm thấy chứng thư COA cho mã lô này.' }, 404);
    return jsonRes({ certificate: found });
  }

  if (pathname === '/api/admin/coa-certificates' && method === 'POST') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const productName = String(body?.productName || '').trim().slice(0, 160);
    const batchCode = String(body?.batchCode || '').trim().toUpperCase().slice(0, 48);
    if (!productName || !batchCode) {
      return jsonRes({ error: 'Vui lòng nhập tên sản phẩm và mã lô rang.' }, 400);
    }
    const certCode =
      String(body?.certCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 40) || `COA-ROAR-${Math.floor(1000 + Math.random() * 9000)}`;
    if (store.coaCertificates.some((c) => c.cert_code === certCode)) {
      return jsonRes({ error: `Mã chứng thư ${certCode} đã tồn tại.` }, 409);
    }
    const created: CoaCertificateRecord = {
      id: Date.now(),
      cert_code: certCode,
      batch_code: batchCode,
      product_name: productName,
      origin_region: String(body?.originRegion || 'Tây Nguyên, Việt Nam').trim().slice(0, 120),
      farm_elevation: String(body?.farmElevation || '1,400m').trim().slice(0, 60),
      varietal: String(body?.varietal || 'Arabica / Fine Robusta').trim().slice(0, 100),
      process_method: String(body?.processMethod || 'Honey / Washed').trim().slice(0, 100),
      roast_level: String(body?.roastLevel || 'Medium').trim().slice(0, 60),
      roast_date: String(body?.roastDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 20),
      harvest_crop: String(body?.harvestCrop || '2025/2026').trim().slice(0, 40),
      moisture_pct: Number(body?.moisturePct || 10.8),
      screen_size: String(body?.screenSize || 'S18').trim().slice(0, 60),
      density_gl: Math.round(Number(body?.densityGl || 712)),
      sca_score: Number(body?.scaScore || 85.5),
      sensory: body?.sensory || { fragrance: 8.5, flavor: 8.5, aftertaste: 8.5, acidity: 8.25, body: 8.5, balance: 8.5, sweetness: 8.75 },
      degas_hours: String(body?.degasHours || '24–72h').trim().slice(0, 60),
      qa_inspector: String(body?.qaInspector || 'Head Roaster ROAR Coffee').trim().slice(0, 100),
      notes: String(body?.notes || '').trim().slice(0, 500),
      created_at: nowSql(),
    };
    store.coaCertificates.unshift(created);
    writeStore(store);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: 'coa',
      action: 'Phát hành chứng thư COA',
      target: certCode,
      detail: `${productName} (${batchCode})`,
    });
    return jsonRes({ ok: true, certificate: created }, 201);
  }

  if (/^\/api\/admin\/coa-certificates\/\d+$/.test(pathname) && method === 'DELETE') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const id = Number(pathname.split('/').pop());
    const found = store.coaCertificates.find((c) => c.id === id);
    store.coaCertificates = store.coaCertificates.filter((c) => c.id !== id);
    writeStore(store);
    if (found) {
      appendLocalAuditLog({
        actorEmail: userEmail || 'admin@roarcoffee.vn',
        category: 'coa',
        action: 'Xóa chứng thư COA',
        target: found.cert_code,
        detail: found.product_name,
      });
    }
    return jsonRes({ ok: true });
  }

  // 2. B2B Credit & VAT
  if (pathname === '/api/b2b-credit' && method === 'GET') {
    return jsonRes({ accounts: store.creditAccounts, vatRequests: store.vatRequests });
  }

  if (pathname === '/api/b2b-credit/vat-request' && method === 'POST') {
    const companyName = String(body?.companyName || '').trim().slice(0, 180);
    const taxId = String(body?.taxId || '').trim().slice(0, 32);
    const recipientEmail = String(body?.recipientEmail || '').trim().slice(0, 140);
    if (!companyName || !taxId || !recipientEmail) {
      return jsonRes({ error: 'Vui lòng nhập Tên công ty, Mã số thuế và Email nhận hóa đơn VAT.' }, 400);
    }
    const created: B2BVatRequestRecord = {
      id: Date.now(),
      request_code: `VAT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
      order_number: String(body?.orderNumber || '').trim().slice(0, 64),
      company_name: companyName,
      tax_id: taxId,
      company_address: String(body?.companyAddress || '').trim().slice(0, 240),
      recipient_email: recipientEmail,
      amount_vnd: Math.max(0, Math.round(Number(body?.amountVnd || 0))),
      notes: String(body?.notes || '').trim().slice(0, 500),
      status: 'pending',
      invoice_number: '',
      created_at: nowSql(),
    };
    store.vatRequests.unshift(created);
    writeStore(store);
    return jsonRes({ ok: true, vatRequest: created }, 201);
  }

  if (pathname === '/api/admin/b2b-credit' && method === 'POST') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const companyName = String(body?.companyName || '').trim().slice(0, 180);
    if (!companyName) return jsonRes({ error: 'Vui lòng nhập tên công ty đối tác.' }, 400);
    const created: B2BCreditAccountRecord = {
      id: Date.now(),
      account_code: `B2B-CR-${Math.floor(100 + Math.random() * 900)}`,
      company_name: companyName,
      tax_id: String(body?.taxId || '').trim().slice(0, 32),
      contact_name: String(body?.contactName || '').trim().slice(0, 120),
      contact_email: String(body?.contactEmail || '').trim().slice(0, 140),
      phone: String(body?.phone || '').trim().slice(0, 40),
      payment_terms: String(body?.paymentTerms || 'Net 30').trim().slice(0, 32),
      credit_limit_vnd: Math.max(0, Math.round(Number(body?.creditLimitVnd || 30000000))),
      used_credit_vnd: Math.max(0, Math.round(Number(body?.usedCreditVnd || 0))),
      next_due_date: String(body?.nextDueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)).slice(0, 20),
      status: 'active',
      ledger: [],
      created_at: nowSql(),
    };
    store.creditAccounts.unshift(created);
    writeStore(store);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: 'b2b_credit',
      action: 'Mở hạn mức công nợ B2B',
      target: created.account_code,
      detail: `${companyName} · Hạn mức ${created.credit_limit_vnd.toLocaleString('vi-VN')}đ`,
    });
    return jsonRes({ ok: true, account: created }, 201);
  }

  if (/^\/api\/admin\/b2b-credit\/\d+\/payment$/.test(pathname) && method === 'PATCH') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const id = Number(pathname.split('/')[4]);
    const found = store.creditAccounts.find((a) => a.id === id);
    if (!found) return jsonRes({ error: 'Không tìm thấy tài khoản công nợ.' }, 404);
    const amountVnd = Math.round(Number(body?.amountVnd || 0));
    if (amountVnd <= 0) return jsonRes({ error: 'Số tiền không hợp lệ.' }, 400);
    const entryType: 'invoice' | 'payment' = body?.type === 'invoice' ? 'invoice' : 'payment';
    const signedAmt = entryType === 'payment' ? -amountVnd : amountVnd;
    found.used_credit_vnd = Math.max(0, found.used_credit_vnd + signedAmt);
    found.ledger.unshift({
      id: `${entryType === 'payment' ? 'PAY' : 'INV'}-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      type: entryType,
      ref: String(body?.ref || 'GD-ROAR').trim().slice(0, 48),
      amountVnd: signedAmt,
      note: String(body?.note || (entryType === 'payment' ? 'Thanh toán công nợ' : 'Ghi nhận công nợ đơn B2B')).trim().slice(0, 200),
    });
    writeStore(store);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: 'b2b_credit',
      action: entryType === 'payment' ? 'Ghi nhận thanh toán công nợ' : 'Ghi tăng công nợ B2B',
      target: found.account_code,
      detail: `${found.company_name}: ${signedAmt > 0 ? '+' : ''}${signedAmt.toLocaleString('vi-VN')}đ`,
    });
    return jsonRes({ ok: true, account: found });
  }

  if (/^\/api\/admin\/b2b-credit\/vat\/\d+$/.test(pathname) && method === 'PATCH') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const id = Number(pathname.split('/').pop());
    const found = store.vatRequests.find((v) => v.id === id);
    if (!found) return jsonRes({ error: 'Không tìm thấy yêu cầu VAT.' }, 404);
    const nextStatus = body?.status === 'issued' || body?.status === 'rejected' ? body.status : 'pending';
    found.status = nextStatus;
    found.invoice_number = String(body?.invoiceNumber || found.invoice_number || '').trim().slice(0, 64);
    writeStore(store);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: 'b2b_credit',
      action: 'Cập nhật yêu cầu hóa đơn VAT',
      target: found.request_code,
      detail: `Trạng thái → ${nextStatus}${found.invoice_number ? ` · ${found.invoice_number}` : ''}`,
    });
    return jsonRes({ ok: true, vatRequest: found });
  }

  // 3. RMA Tickets
  if (pathname === '/api/rma-tickets' && method === 'GET') {
    const emailFilter = String(params.get('email') || '').trim().toLowerCase();
    if (isAdmin && !emailFilter) {
      return jsonRes({ tickets: store.rmaTickets });
    }
    const target = (userEmail || emailFilter).toLowerCase();
    if (!target) return jsonRes({ tickets: store.rmaTickets.slice(0, 10) });
    return jsonRes({
      tickets: store.rmaTickets.filter((t) => t.customer_email.toLowerCase() === target),
    });
  }

  if (pathname === '/api/rma-tickets' && method === 'POST') {
    const orderNumber = String(body?.orderNumber || '').trim().slice(0, 64);
    const customerName = String(body?.customerName || '').trim().slice(0, 120);
    const description = String(body?.description || '').trim().slice(0, 1000);
    if (!orderNumber || !customerName || !description) {
      return jsonRes({ error: 'Vui lòng nhập Mã đơn hàng, Họ tên và Mô tả chi tiết vấn đề.' }, 400);
    }
    const created: RmaTicketRecord = {
      id: Date.now(),
      ticket_code: `RMA-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
      order_number: orderNumber,
      customer_name: customerName,
      customer_email: String(body?.customerEmail || userEmail || '').trim().slice(0, 140),
      customer_phone: String(body?.customerPhone || '').trim().slice(0, 40),
      issue_type: String(body?.issueType || 'wrong_grind').trim().slice(0, 48),
      description,
      desired_resolution: String(body?.desiredResolution || 'replace').trim().slice(0, 48),
      status: 'open',
      admin_reply: '',
      updated_at: nowSql(),
      created_at: nowSql(),
    };
    store.rmaTickets.unshift(created);
    writeStore(store);
    return jsonRes({ ok: true, ticket: created }, 201);
  }

  if (/^\/api\/admin\/rma-tickets\/\d+$/.test(pathname) && method === 'PATCH') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const id = Number(pathname.split('/').pop());
    const found = store.rmaTickets.find((t) => t.id === id);
    if (!found) return jsonRes({ error: 'Không tìm thấy phiếu RMA.' }, 404);
    const st = String(body?.status || 'reviewing');
    if (st === 'open' || st === 'reviewing' || st === 'resolved' || st === 'rejected') {
      found.status = st;
    }
    found.admin_reply = String(body?.adminReply ?? found.admin_reply ?? '').trim().slice(0, 1000);
    found.updated_at = nowSql();
    writeStore(store);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: 'rma',
      action: 'Cập nhật phiếu RMA',
      target: found.ticket_code,
      detail: `Trạng thái → ${found.status}`,
    });
    return jsonRes({ ok: true, ticket: found });
  }

  // 4. Cupping & Roastery Tour Bookings
  if (pathname === '/api/cupping-bookings' && method === 'GET') {
    const code = String(params.get('code') || '').trim().toUpperCase();
    if (code) {
      return jsonRes({ bookings: store.cuppingBookings.filter((b) => b.booking_code.toUpperCase() === code) });
    }
    return jsonRes({ bookings: store.cuppingBookings });
  }

  if (pathname === '/api/cupping-bookings' && method === 'POST') {
    const sessionDate = String(body?.sessionDate || '').trim().slice(0, 20);
    const timeSlot = String(body?.timeSlot || '').trim().slice(0, 40);
    const fullName = String(body?.fullName || '').trim().slice(0, 120);
    const phone = String(body?.phone || '').trim().slice(0, 40);
    if (!sessionDate || !timeSlot || !fullName || !phone) {
      return jsonRes({ error: 'Vui lòng chọn ngày, khung giờ và điền Họ tên, Số điện thoại.' }, 400);
    }
    const created: CuppingBookingRecord = {
      id: Date.now(),
      booking_code: `ROAR-TOUR-${Math.floor(1000 + Math.random() * 9000)}`,
      session_type: String(body?.sessionType || 'specialty_cupping').trim().slice(0, 64),
      session_date: sessionDate,
      time_slot: timeSlot,
      guest_count: Math.max(1, Math.min(20, Math.floor(Number(body?.guestCount || 1)))),
      full_name: fullName,
      phone,
      email: String(body?.email || userEmail || '').trim().slice(0, 140),
      company_name: String(body?.companyName || '').trim().slice(0, 140),
      tasting_focus: String(body?.tastingFocus || '').trim().slice(0, 400),
      status: 'confirmed',
      created_at: nowSql(),
    };
    store.cuppingBookings.unshift(created);
    writeStore(store);
    return jsonRes({ ok: true, booking: created }, 201);
  }

  if (/^\/api\/admin\/cupping-bookings\/\d+$/.test(pathname) && method === 'PATCH') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const id = Number(pathname.split('/').pop());
    const found = store.cuppingBookings.find((b) => b.id === id);
    if (!found) return jsonRes({ error: 'Không tìm thấy lịch đặt.' }, 404);
    const st = String(body?.status || 'confirmed');
    if (st === 'confirmed' || st === 'checked_in' || st === 'completed' || st === 'cancelled') {
      found.status = st;
    }
    writeStore(store);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: 'booking',
      action: 'Cập nhật lịch Cupping/Tour',
      target: found.booking_code,
      detail: `Trạng thái → ${found.status}`,
    });
    return jsonRes({ ok: true, booking: found });
  }

  // 5. Admin Audit Logs
  if (pathname === '/api/admin/audit-logs' && method === 'GET') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const category = String(params.get('category') || '').trim();
    const list = category ? store.auditLogs.filter((l) => l.category === category) : store.auditLogs;
    return jsonRes({ logs: list });
  }

  if (pathname === '/api/admin/audit-logs' && method === 'POST') {
    if (!isAdmin) return jsonRes({ error: 'Admin access required' }, 403);
    const action = String(body?.action || '').trim().slice(0, 120);
    if (!action) return jsonRes({ error: 'Missing audit action' }, 400);
    appendLocalAuditLog({
      actorEmail: userEmail || 'admin@roarcoffee.vn',
      category: String(body?.category || 'system').trim().slice(0, 48),
      action,
      target: String(body?.target || '').trim().slice(0, 120),
      detail: String(body?.detail || '').trim().slice(0, 500),
    });
    return jsonRes({ ok: true }, 201);
  }

  return null;
}
