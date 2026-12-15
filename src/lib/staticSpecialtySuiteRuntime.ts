import { appendLocalAuditLog } from './staticProSuiteRuntime';

const KEYS = {
  roastQc: 'roar_spec_roast_qc_v1',
  fefoLots: 'roar_spec_fefo_lots_v1',
  samples: 'roar_spec_samples_v1',
  contracts: 'roar_spec_contracts_v1',
  deliveries: 'roar_spec_deliveries_v1',
  mediaKit: 'roar_spec_media_kit_v1',
  esgReports: 'roar_spec_esg_reports_v1',
};

function jsonRes(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStore<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

const DEFAULT_ROAST_QC = [
  {
    id: 1,
    qc_code: 'QC-2026-081',
    batch_code: 'ROAR-CD-2603A',
    product_name: 'Cầu Đất Arabica Washed · Signature Espresso',
    origin_region: 'Cầu Đất, Đà Lạt (1.550m)',
    roaster_name: 'Lê Hoàng Nam · Q-Grader',
    roast_date: daysAgoIso(3),
    charge_temp_c: 195,
    turning_point_c: 83.5,
    first_crack_sec: 504,
    drop_time_sec: 618,
    drop_temp_c: 205.8,
    dtr_pct: 18.4,
    sca_total: 86.75,
    scores_json: JSON.stringify({
      fragrance: 8.75, flavor: 8.75, aftertaste: 8.5, acidity: 8.75, body: 8.5,
      balance: 8.5, uniformity: 10, cleanCup: 10, sweetness: 10, overall: 8.75, defects: 0,
    }),
    curve_json: JSON.stringify([
      { min: 0, bt: 195, ror: 0 }, { min: 1.5, bt: 83.5, ror: 2.5 }, { min: 3, bt: 118, ror: 16.4 },
      { min: 4.5, bt: 146, ror: 14.2 }, { min: 6, bt: 169, ror: 11.8 }, { min: 7.5, bt: 187, ror: 9.5 },
      { min: 8.4, bt: 196.2, ror: 7.6, event: 'FC' }, { min: 9.5, bt: 202.5, ror: 5.4 }, { min: 10.3, bt: 205.8, ror: 4.1, event: 'DROP' },
    ]),
    tasting_notes: 'Hoa trắng, cam vàng chín, caramel bơ mặn, hậu ngọt dài sạch và cân bằng cho cả Espresso lẫn Pour-Over.',
  },
  {
    id: 2,
    qc_code: 'QC-2026-082',
    batch_code: 'ROAR-DL-2603B',
    product_name: 'Đắk Lắk Fine Robusta Honey · Bold House Blend',
    origin_region: 'Cư M’gar, Đắk Lắk (720m)',
    roaster_name: 'Trần Minh Khôi · Head Roaster',
    roast_date: daysAgoIso(2),
    charge_temp_c: 200,
    turning_point_c: 86.0,
    first_crack_sec: 528,
    drop_time_sec: 654,
    drop_temp_c: 211.4,
    dtr_pct: 19.3,
    sca_total: 84.5,
    scores_json: JSON.stringify({
      fragrance: 8.25, flavor: 8.5, aftertaste: 8.25, acidity: 7.75, body: 9.0,
      balance: 8.25, uniformity: 10, cleanCup: 10, sweetness: 10, overall: 8.5, defects: 0,
    }),
    curve_json: JSON.stringify([
      { min: 0, bt: 200, ror: 0 }, { min: 1.5, bt: 86, ror: 2.8 }, { min: 3, bt: 121, ror: 16.9 },
      { min: 4.5, bt: 149, ror: 14.8 }, { min: 6, bt: 173, ror: 12.1 }, { min: 7.5, bt: 191, ror: 9.4 },
      { min: 8.8, bt: 199.5, ror: 7.2, event: 'FC' }, { min: 10, bt: 207.2, ror: 5.2 }, { min: 10.9, bt: 211.4, ror: 3.9, event: 'DROP' },
    ]),
    tasting_notes: 'Socola đen 75%, hạt phỉ rang, mật mía nâu, crema dày mịn cực hợp Cà Phê Sữa Đá & Espresso đậm.',
  },
];

const DEFAULT_FEFO_LOTS = [
  { id: 1, lot_code: 'LOT-2603-01', sku: 'ROAR-ESP-1K', product_name: 'ROAR Signature Espresso Blend (1kg)', roast_date: daysAgoIso(2), initial_kg: 120, remaining_kg: 118, warehouse_zone: 'Kho Rang Chính · Kệ A1', promo_pushed: 0, notes: 'Mẻ mới rang, đang degas van 1 chiều' },
  { id: 2, lot_code: 'LOT-2603-02', sku: 'ROAR-CD-500', product_name: 'Cầu Đất Arabica Washed Specialty (500g)', roast_date: daysAgoIso(11), initial_kg: 80, remaining_kg: 46, warehouse_zone: 'Kho Rang Chính · Kệ A2', promo_pushed: 0, notes: 'Đỉnh hương lý tưởng — ưu tiên xuất đơn B2B & lẻ' },
  { id: 3, lot_code: 'LOT-2603-03', sku: 'ROAR-RBH-1K', product_name: 'Fine Robusta Honey Đắk Lắk (1kg)', roast_date: daysAgoIso(19), initial_kg: 150, remaining_kg: 62, warehouse_zone: 'Kho TP.HCM · Kệ B1', promo_pushed: 0, notes: 'Sẵn sàng giao nhanh nội thành' },
  { id: 4, lot_code: 'LOT-2602-09', sku: 'ROAR-PHIN-500', product_name: 'ROAR Phin Truyền Thống Đậm Đà (500g)', roast_date: daysAgoIso(36), initial_kg: 90, remaining_kg: 24, warehouse_zone: 'Kho TP.HCM · Kệ C3', promo_pushed: 0, notes: 'Cận mốc 40 ngày — đề xuất đẩy Flash Combo' },
];

const DEFAULT_SAMPLES = [
  {
    id: 1, sample_code: 'ROAR-SMP-2601', cafe_name: 'LUMEN Specialty Coffee & Bakery', contact_name: 'Trần Quốc Bảo',
    phone: '0908 412 889', email: 'bao@lumencoffee.vn', city: 'TP. Hồ Chí Minh', daily_cups: 240,
    machine_type: 'La Marzocco Linea PB 2G',
    selected_samples_json: JSON.stringify(['Cầu Đất Arabica Washed (100g)', 'Espresso House 70/30 (100g)', 'Cold Brew Citrus Blend (100g)']),
    stage: 'cupped_feedback', tracking_code: 'GHN-88419204',
    tasting_feedback: 'Khách đánh giá cao độ ngọt hậu của Cầu Đất, đề xuất chỉnh blend 60/40 để pha sữa đậm hơn.',
    converted_proposal_code: '', created_at: daysAgoIso(4),
  },
  {
    id: 2, sample_code: 'ROAR-SMP-2602', cafe_name: 'K Coffee Roastery Hub', contact_name: 'Nguyễn Thảo Vy',
    phone: '0932 551 702', email: 'vy.nguyen@kcoffeehub.vn', city: 'Đà Nẵng', daily_cups: 180,
    machine_type: 'Nuova Simonelli Appia Life 2G',
    selected_samples_json: JSON.stringify(['Fine Robusta Honey (100g)', 'Phin Signature Đậm Đà (100g)', 'Espresso House 70/30 (100g)']),
    stage: 'converted_deal', tracking_code: 'GHTK-55190821',
    tasting_feedback: 'Chốt gu Fine Robusta Honey cho dòng Cà Phê Sữa Đá signature.',
    converted_proposal_code: 'ROAR-QT-26031', created_at: daysAgoIso(7),
  },
];

const DEFAULT_CONTRACTS = [
  {
    id: 1, contract_code: 'ROAR-HD-2026-01', partner_name: 'Chuỗi Cà Phê Sài Gòn Heritage (6 chi nhánh)',
    tax_id: '0316548921', contact_name: 'Phạm Đức Anh', contact_phone: '0909 882 341',
    product_line: 'House Espresso Blend 70A/30R (Rang Medium-Dark)', duration_months: 12,
    start_date: '2026-01-01', end_date: '2026-12-31', locked_price_vnd: 248000, market_ref_price_vnd: 275000,
    committed_kg: 1800, drawn_kg: 620, status: 'active',
    notes: 'Khóa giá trần 12 tháng, giao định kỳ thứ 2 hàng tuần 35kg, xuất VAT cuối tháng.',
  },
  {
    id: 2, contract_code: 'ROAR-HD-2026-02', partner_name: 'Tập Đoàn TechNova Workspace',
    tax_id: '0109283746', contact_name: 'Lê Minh Châu', contact_phone: '0914 203 918',
    product_line: 'Cầu Đất Arabica Office Bean (Rang Medium)', duration_months: 6,
    start_date: '2025-10-15', end_date: '2026-04-15', locked_price_vnd: 315000, market_ref_price_vnd: 342000,
    committed_kg: 360, drawn_kg: 310, status: 'expiring',
    notes: 'Sắp hết hạn trong 30 ngày — đề xuất gia hạn kèm ưu đãi bảo trì máy pha văn phòng.',
  },
];

const DEFAULT_DELIVERIES = [
  {
    id: 1, delivery_code: 'ROAR-DN-26031', order_number: 'ROAR-260309-881',
    recipient_company: 'Chuỗi Cà Phê Sài Gòn Heritage — Kho Q.1',
    recipient_address: '88 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM', recipient_phone: '0909 882 341',
    route_zone: 'Tuyến Trung tâm Q.1 – Q.3', driver_name: 'Nguyễn Văn Hùng', scheduled_date: daysAgoIso(0),
    items_json: JSON.stringify([
      { sku: 'ROAR-ESP-1K', name: 'House Espresso Blend 70/30 (1kg)', qty: 30 },
      { sku: 'ROAR-RBH-1K', name: 'Fine Robusta Honey (1kg)', qty: 10 },
    ]),
    total_cartons: 4, status: 'in_transit', signer_name: '', received_cartons: 0, pod_notes: '', signature_data_url: '', signed_at: '',
  },
  {
    id: 2, delivery_code: 'ROAR-DN-26029', order_number: 'ROAR-260306-740',
    recipient_company: 'TechNova Workspace — Tầng 12',
    recipient_address: '120 Hai Bà Trưng, Quận 1, TP.HCM', recipient_phone: '0914 203 918',
    route_zone: 'Tuyến Trung tâm Q.1 – Q.3', driver_name: 'Trần Thanh Phong', scheduled_date: daysAgoIso(2),
    items_json: JSON.stringify([{ sku: 'ROAR-CD-500', name: 'Cầu Đất Arabica Washed (500g)', qty: 24 }]),
    total_cartons: 2, status: 'delivered', signer_name: 'Lê Minh Châu', received_cartons: 2,
    pod_notes: 'Đã kiểm đủ 2 thùng nguyên seal van 1 chiều, hạt thơm mới rang.', signature_data_url: '', signed_at: `${daysAgoIso(2)} 10:24`,
  },
];

const DEFAULT_MEDIA_KIT = [
  {
    id: 1, asset_code: 'KIT-SPEC-01', title: 'Bảng Thông Số Kỹ Thuật 8 Dòng Hạt Sỉ ROAR 2026',
    category: 'spec_sheet', format_label: 'PDF · Spec Sheet',
    summary: 'Chi tiết độ ẩm, sàng S18, tỷ lệ phối trộn, công thức Espresso chuẩn 18g in / 36g out và hạn bảo quản.',
    file_url: '/chung-thu-coa', script_body: 'Dòng hạt ROAR đạt chuẩn sàng 18 đồng đều, rang bằng máy trống gang kiểm soát RoR giúp chiết xuất ổn định suốt 12 giờ bán hàng.',
    updated_label: 'T3/2026', downloads: 148,
  },
  {
    id: 2, asset_code: 'KIT-POSM-02', title: 'Bộ Standee & Tent-Card "Proudly Serving ROAR Coffee"',
    category: 'posm', format_label: 'Print · A5 / A4',
    summary: 'Thiết kế đặt tại quầy bar giúp tăng độ tin cậy thương hiệu cà phê nguyên chất và kể câu chuyện nông trại Đà Lạt.',
    file_url: '/tao-menu-quan', script_body: 'Đặt Tent-Card ngay cạnh máy pha để khách nhận diện nguồn gốc hạt rang mộc Cầu Đất & Đắk Lắk 100%.',
    updated_label: 'T3/2026', downloads: 94,
  },
  {
    id: 3, asset_code: 'KIT-SCR-03', title: 'Kịch Bản Tư Vấn Mở Quán & Chốt Mẫu Thử 5 Phút',
    category: 'sales_script', format_label: 'Playbook · B2B',
    summary: 'Bộ câu hỏi chuẩn đoán gu khách khu vực, tính nhanh biên lợi nhuận 1 ly cà phê và xử lý từ chối giá.',
    file_url: '/du-toan-quan-cafe', script_body: 'Bước 1: Hỏi sản lượng ly/ngày & gu khách. Bước 2: Quy đổi giá vốn thực tế chỉ từ 4.200đ/ly. Bước 3: Tặng Sample Kit 3 dòng 100g thử trực tiếp trên máy của quán.',
    updated_label: 'T3/2026', downloads: 215,
  },
  {
    id: 4, asset_code: 'KIT-BREW-04', title: 'Sổ Tay Chuẩn Hóa Chiết Xuất Barista & Vệ Sinh Ca',
    category: 'brew_guide', format_label: 'SOP · Printable',
    summary: 'Checklist mở ca, dial-in buổi sáng, tiêu chuẩn nước SCA và bảo trì định kỳ máy pha.',
    file_url: '/sop-barista', script_body: 'Luôn xả nước 2 giây trước khi lắp tay pha, kiểm tra nhiệt độ nồi hơi 92–93°C và vệ sinh lưới chia nước cuối ca.',
    updated_label: 'T3/2026', downloads: 176,
  },
];

const DEFAULT_ESG_REPORTS = [
  {
    id: 1, cert_code: 'ROAR-ESG-2026-01', company_name: 'Tập Đoàn TechNova Việt Nam', period_label: 'Quý 1 / 2026',
    coffee_kg: 420, direct_trade_pct: 91, farmer_premium_vnd: 26880000, co2_saved_kg: 672, trees_supported: 84,
    origin_mix: 'Cầu Đất Arabica Washed (70%) · Fine Robusta Honey (30%)', issued_by: 'ROAR Coffee Sustainability Office',
  },
  {
    id: 2, cert_code: 'ROAR-ESG-2026-02', company_name: 'Chuỗi Khách Sạn Aurelia Hospitality', period_label: 'Năm 2025–2026',
    coffee_kg: 1250, direct_trade_pct: 89, farmer_premium_vnd: 81250000, co2_saved_kg: 2000, trees_supported: 250,
    origin_mix: 'Cầu Đất Specialty & Đắk Lắk Direct Trade', issued_by: 'ROAR Coffee Sustainability Office',
  },
];

export function tryHandleStaticSpecialtySuiteApi(params: {
  pathname: string;
  method: string;
  body: any;
  userEmail?: string;
}): Response | null {
  const { pathname, method, body, userEmail } = params;
  if (!pathname.startsWith('/api/specialty/')) return null;

  const log = (category: string, action: string, target: string, detail: string) =>
    appendLocalAuditLog({ actorEmail: userEmail || 'admin@roarcoffee.vn', category, action, target, detail });

  if (pathname === '/api/specialty/roast-qc') {
    const sheets = readStore(KEYS.roastQc, DEFAULT_ROAST_QC);
    if (method === 'GET') return jsonRes({ sheets });
    if (method === 'POST') {
      const firstCrack = Math.max(60, Number(body?.first_crack_sec) || 510);
      const dropTime = Math.max(firstCrack + 10, Number(body?.drop_time_sec) || 630);
      const created = {
        id: Date.now(),
        qc_code: `QC-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
        batch_code: String(body?.batch_code || 'ROAR-LOT-NEW'),
        product_name: String(body?.product_name || 'ROAR Specialty Roast'),
        origin_region: String(body?.origin_region || 'Cầu Đất, Đà Lạt'),
        roaster_name: String(body?.roaster_name || 'ROAR Q-Grader Team'),
        roast_date: String(body?.roast_date || daysAgoIso(0)),
        charge_temp_c: Number(body?.charge_temp_c) || 195,
        turning_point_c: Number(body?.turning_point_c) || 84,
        first_crack_sec: firstCrack,
        drop_time_sec: dropTime,
        drop_temp_c: Number(body?.drop_temp_c) || 206,
        dtr_pct: Number((((dropTime - firstCrack) / dropTime) * 100).toFixed(1)),
        sca_total: Number(body?.sca_total) || 85.5,
        scores_json: JSON.stringify(body?.scores || {}),
        curve_json: JSON.stringify(body?.curve || []),
        tasting_notes: String(body?.tasting_notes || ''),
      };
      writeStore(KEYS.roastQc, [created, ...sheets]);
      log('roast_qc', 'create_qc_sheet', created.qc_code, `${created.batch_code} · SCA ${created.sca_total}`);
      return jsonRes({ sheet: created }, 201);
    }
  }

  if (pathname === '/api/specialty/fefo-lots') {
    const lots = readStore(KEYS.fefoLots, DEFAULT_FEFO_LOTS);
    if (method === 'GET') return jsonRes({ lots });
    if (method === 'POST') {
      const initialKg = Math.max(1, Number(body?.initial_kg) || 50);
      const created = {
        id: Date.now(),
        lot_code: String(body?.lot_code || `LOT-${Date.now().toString().slice(-6)}`),
        sku: String(body?.sku || 'ROAR-SKU'),
        product_name: String(body?.product_name || 'ROAR Fresh Roast'),
        roast_date: String(body?.roast_date || daysAgoIso(0)),
        initial_kg: initialKg,
        remaining_kg: initialKg,
        warehouse_zone: String(body?.warehouse_zone || 'Kho Rang Chính · Đà Lạt'),
        promo_pushed: 0,
        notes: String(body?.notes || ''),
      };
      writeStore(KEYS.fefoLots, [...lots, created]);
      log('fefo_warehouse', 'add_roast_lot', created.lot_code, `${created.product_name} (${initialKg}kg)`);
      return jsonRes({ lot: created }, 201);
    }
  }
  const fefoMatch = pathname.match(/^\/api\/specialty\/fefo-lots\/(\d+)$/);
  if (fefoMatch && method === 'PATCH') {
    const id = Number(fefoMatch[1]);
    const lots = readStore(KEYS.fefoLots, DEFAULT_FEFO_LOTS);
    let updated: any = null;
    const next = lots.map((lot: any) => {
      if (lot.id !== id) return lot;
      const remaining_kg =
        typeof body?.dispatch_kg === 'number'
          ? Math.max(0, Number((lot.remaining_kg - body.dispatch_kg).toFixed(1)))
          : typeof body?.remaining_kg === 'number'
            ? Math.max(0, Number(body.remaining_kg))
            : lot.remaining_kg;
      updated = {
        ...lot,
        remaining_kg,
        promo_pushed: typeof body?.promo_pushed === 'boolean' ? (body.promo_pushed ? 1 : 0) : lot.promo_pushed,
        notes: typeof body?.notes === 'string' ? body.notes : lot.notes,
      };
      return updated;
    });
    if (!updated) return jsonRes({ error: 'Not found' }, 404);
    writeStore(KEYS.fefoLots, next);
    log('fefo_warehouse', updated.promo_pushed ? 'push_flash_sale' : 'dispatch_fefo_lot', updated.lot_code, `Còn ${updated.remaining_kg}kg`);
    return jsonRes({ lot: updated });
  }

  if (pathname === '/api/specialty/samples') {
    const samples = readStore(KEYS.samples, DEFAULT_SAMPLES);
    if (method === 'GET') return jsonRes({ samples });
    if (method === 'POST') {
      const created = {
        id: Date.now(),
        sample_code: `ROAR-SMP-${String(Math.floor(1000 + Math.random() * 8999))}`,
        cafe_name: String(body?.cafe_name || ''),
        contact_name: String(body?.contact_name || ''),
        phone: String(body?.phone || ''),
        email: String(body?.email || ''),
        city: String(body?.city || 'TP. Hồ Chí Minh'),
        daily_cups: Number(body?.daily_cups) || 100,
        machine_type: String(body?.machine_type || 'Espresso 2 Group'),
        selected_samples_json: JSON.stringify(Array.isArray(body?.selected_samples) ? body.selected_samples : []),
        stage: 'requested',
        tracking_code: '',
        tasting_feedback: '',
        converted_proposal_code: '',
        created_at: daysAgoIso(0),
      };
      writeStore(KEYS.samples, [created, ...samples]);
      return jsonRes({ sample: created }, 201);
    }
  }
  const sampleMatch = pathname.match(/^\/api\/specialty\/samples\/(\d+)$/);
  if (sampleMatch && method === 'PATCH') {
    const id = Number(sampleMatch[1]);
    const samples = readStore(KEYS.samples, DEFAULT_SAMPLES);
    let updated: any = null;
    const next = samples.map((s: any) => {
      if (s.id !== id) return s;
      updated = {
        ...s,
        stage: body?.stage || s.stage,
        tracking_code: typeof body?.tracking_code === 'string' ? body.tracking_code : s.tracking_code,
        tasting_feedback: typeof body?.tasting_feedback === 'string' ? body.tasting_feedback : s.tasting_feedback,
        converted_proposal_code: typeof body?.converted_proposal_code === 'string' ? body.converted_proposal_code : s.converted_proposal_code,
      };
      return updated;
    });
    if (!updated) return jsonRes({ error: 'Not found' }, 404);
    writeStore(KEYS.samples, next);
    log('b2b_samples', 'update_sample_stage', updated.sample_code, `Stage: ${updated.stage}`);
    return jsonRes({ sample: updated });
  }

  if (pathname === '/api/specialty/contracts') {
    const contracts = readStore(KEYS.contracts, DEFAULT_CONTRACTS);
    if (method === 'GET') return jsonRes({ contracts });
    if (method === 'POST') {
      const duration = Math.max(3, Number(body?.duration_months) || 6);
      const startDate = String(body?.start_date || daysAgoIso(0));
      const endDt = new Date(startDate);
      endDt.setMonth(endDt.getMonth() + duration);
      const locked = Math.max(100000, Number(body?.locked_price_vnd) || 255000);
      const created = {
        id: Date.now(),
        contract_code: `ROAR-HD-${new Date().getFullYear()}-${String(Math.floor(10 + Math.random() * 89))}`,
        partner_name: String(body?.partner_name || ''),
        tax_id: String(body?.tax_id || ''),
        contact_name: String(body?.contact_name || ''),
        contact_phone: String(body?.contact_phone || ''),
        product_line: String(body?.product_line || ''),
        duration_months: duration,
        start_date: startDate,
        end_date: endDt.toISOString().slice(0, 10),
        locked_price_vnd: locked,
        market_ref_price_vnd: Math.max(locked, Number(body?.market_ref_price_vnd) || locked + 25000),
        committed_kg: Math.max(30, Number(body?.committed_kg) || 300),
        drawn_kg: 0,
        status: 'active',
        notes: String(body?.notes || ''),
      };
      writeStore(KEYS.contracts, [created, ...contracts]);
      log('supply_contracts', 'create_contract', created.contract_code, created.partner_name);
      return jsonRes({ contract: created }, 201);
    }
  }
  const contractMatch = pathname.match(/^\/api\/specialty\/contracts\/(\d+)$/);
  if (contractMatch && method === 'PATCH') {
    const id = Number(contractMatch[1]);
    const contracts = readStore(KEYS.contracts, DEFAULT_CONTRACTS);
    let updated: any = null;
    const next = contracts.map((c: any) => {
      if (c.id !== id) return c;
      const drawn_kg = Number((c.drawn_kg + (Number(body?.add_drawn_kg) || 0)).toFixed(1));
      updated = {
        ...c,
        drawn_kg,
        status: body?.status || (drawn_kg >= c.committed_kg ? 'completed' : c.status),
      };
      return updated;
    });
    if (!updated) return jsonRes({ error: 'Not found' }, 404);
    writeStore(KEYS.contracts, next);
    log('supply_contracts', 'log_drawdown', updated.contract_code, `Tổng rút ${updated.drawn_kg}kg`);
    return jsonRes({ contract: updated });
  }

  if (pathname === '/api/specialty/deliveries') {
    const deliveries = readStore(KEYS.deliveries, DEFAULT_DELIVERIES);
    if (method === 'GET') return jsonRes({ deliveries });
    if (method === 'POST') {
      const created = {
        id: Date.now(),
        delivery_code: `ROAR-DN-${String(Math.floor(10000 + Math.random() * 89999))}`,
        order_number: String(body?.order_number || ''),
        recipient_company: String(body?.recipient_company || ''),
        recipient_address: String(body?.recipient_address || ''),
        recipient_phone: String(body?.recipient_phone || ''),
        route_zone: String(body?.route_zone || 'Nội thành TP.HCM'),
        driver_name: String(body?.driver_name || 'Nguyễn Văn Hùng'),
        scheduled_date: String(body?.scheduled_date || daysAgoIso(0)),
        items_json: JSON.stringify(Array.isArray(body?.items) ? body.items : []),
        total_cartons: Math.max(1, Number(body?.total_cartons) || 1),
        status: 'in_transit',
        signer_name: '',
        received_cartons: 0,
        pod_notes: '',
        signature_data_url: '',
        signed_at: '',
      };
      writeStore(KEYS.deliveries, [created, ...deliveries]);
      log('delivery_pod', 'create_dispatch', created.delivery_code, created.recipient_company);
      return jsonRes({ delivery: created }, 201);
    }
  }
  const podSignMatch = pathname.match(/^\/api\/specialty\/deliveries\/([^/]+)\/pod$/);
  if (podSignMatch && method === 'POST') {
    const code = decodeURIComponent(podSignMatch[1]);
    const deliveries = readStore(KEYS.deliveries, DEFAULT_DELIVERIES);
    let updated: any = null;
    const next = deliveries.map((d: any) => {
      if (d.delivery_code !== code) return d;
      updated = {
        ...d,
        status: 'delivered',
        signer_name: String(body?.signer_name || ''),
        received_cartons: Number(body?.received_cartons) || d.total_cartons,
        pod_notes: String(body?.pod_notes || ''),
        signature_data_url: String(body?.signature_data_url || ''),
        signed_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      };
      return updated;
    });
    if (!updated) return jsonRes({ error: 'Not found' }, 404);
    writeStore(KEYS.deliveries, next);
    return jsonRes({ delivery: updated });
  }

  if (pathname === '/api/specialty/media-kit') {
    const assets = readStore(KEYS.mediaKit, DEFAULT_MEDIA_KIT);
    if (method === 'GET') return jsonRes({ assets });
    if (method === 'POST') {
      const created = {
        id: Date.now(),
        asset_code: `KIT-${String(Math.floor(100 + Math.random() * 899))}`,
        title: String(body?.title || ''),
        category: String(body?.category || 'spec_sheet'),
        format_label: String(body?.format_label || 'PDF'),
        summary: String(body?.summary || ''),
        file_url: String(body?.file_url || ''),
        script_body: String(body?.script_body || ''),
        updated_label: `T${new Date().getMonth() + 1}/${new Date().getFullYear()}`,
        downloads: 0,
      };
      writeStore(KEYS.mediaKit, [created, ...assets]);
      log('partner_kit', 'create_asset', created.asset_code, created.title);
      return jsonRes({ asset: created }, 201);
    }
  }
  const kitDlMatch = pathname.match(/^\/api\/specialty\/media-kit\/(\d+)\/download$/);
  if (kitDlMatch && method === 'POST') {
    const id = Number(kitDlMatch[1]);
    const assets = readStore(KEYS.mediaKit, DEFAULT_MEDIA_KIT);
    let updated: any = null;
    const next = assets.map((a: any) => {
      if (a.id !== id) return a;
      updated = { ...a, downloads: (a.downloads || 0) + 1 };
      return updated;
    });
    writeStore(KEYS.mediaKit, next);
    return jsonRes({ asset: updated });
  }
  const kitDelMatch = pathname.match(/^\/api\/specialty\/media-kit\/(\d+)$/);
  if (kitDelMatch && method === 'DELETE') {
    const id = Number(kitDelMatch[1]);
    const assets = readStore(KEYS.mediaKit, DEFAULT_MEDIA_KIT);
    writeStore(KEYS.mediaKit, assets.filter((a: any) => a.id !== id));
    return jsonRes({ ok: true });
  }

  if (pathname === '/api/specialty/esg-reports') {
    const reports = readStore(KEYS.esgReports, DEFAULT_ESG_REPORTS);
    if (method === 'GET') return jsonRes({ reports });
    if (method === 'POST') {
      const coffeeKg = Math.max(5, Number(body?.coffee_kg) || 100);
      const created = {
        id: Date.now(),
        cert_code: `ROAR-ESG-${new Date().getFullYear()}-${String(Math.floor(10 + Math.random() * 89))}`,
        company_name: String(body?.company_name || ''),
        period_label: String(body?.period_label || `Năm ${new Date().getFullYear()}`),
        coffee_kg: coffeeKg,
        direct_trade_pct: Math.min(100, Math.max(60, Number(body?.direct_trade_pct) || 90)),
        farmer_premium_vnd: Math.round(coffeeKg * 64000),
        co2_saved_kg: Number((coffeeKg * 1.6).toFixed(1)),
        trees_supported: Math.max(1, Math.round(coffeeKg / 5)),
        origin_mix: String(body?.origin_mix || 'Cầu Đất Arabica Washed & Đắk Lắk Fine Robusta'),
        issued_by: 'ROAR Coffee Sustainability Office',
      };
      writeStore(KEYS.esgReports, [created, ...reports]);
      return jsonRes({ report: created }, 201);
    }
  }

  return null;
}
