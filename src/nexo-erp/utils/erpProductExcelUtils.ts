import * as XLSX from '../../lib/spreadsheetService';
import {
  validateSpreadsheetBuffer,
  validateWorkbookBounds,
} from '../../lib/excelSecurity';
import type {
  ErpProductMaster,
  ErpProductSalesChannel,
} from '../types/erpTypes';

export interface ParsedExcelProductRow {
  rowNumber: number;
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  catalogGroup: string;
  category: ErpProductMaster['category'];
  unit: string;
  standardCostVnd: number;
  baseListPriceVnd: number;
  defaultVatPct: 0 | 5 | 8 | 10;
  minStockQty: number;
  shelfLifeDays: number;
  salesChannels: ErpProductSalesChannel[];
  posFnbPriceVnd?: number;
  posFnbCategory?: ErpProductMaster['posFnbCategory'];
  posFnbStation?: ErpProductMaster['posFnbStation'];
  posFnbPrepMinutes?: number;
  posFnbModifiersText?: string;
  posRetailPriceVnd?: number;
  posRetailCategory?: string;
  posRetailShelfTag?: string;
  active: boolean;
  description?: string;
}

export interface ProductExcelParseResult {
  validRows: ParsedExcelProductRow[];
  errors: Array<{ rowNumber: number; reason: string }>;
  totalRows: number;
}

const STANDARD_HEADERS = [
  'Ma_SKU *',
  'Ma_Vach_Barcode',
  'Ten_San_Pham *',
  'Thuong_Hieu',
  'Nhom_San_Pham',
  'Phan_Loai_Kho',
  'Don_Vi_Tinh',
  'Gia_Von_VND',
  'Gia_Ban_ERP_B2B_VND',
  'VAT_Pct',
  'Ton_Toi_Thieu',
  'HSD_Ngay',
  'Ban_ERP_B2B (X)',
  'Ban_POS_FnB (X)',
  'Ban_POS_Ban_Le (X)',
  'Lien_Ket_3_Noi (X)',
  'Gia_POS_FnB_VND',
  'Nhom_Menu_FnB',
  'Tram_Pha_Che_FnB',
  'Phut_Chuan_Bi_FnB',
  'Tuy_Chon_FnB',
  'Gia_POS_Ban_Le_VND',
  'Nhom_POS_Ban_Le',
  'Ma_Ke_Ban_Le',
  'Trang_Thai',
  'Mo_Ta',
];

const COL_WIDTHS = [
  { wch: 18 }, // Ma_SKU
  { wch: 18 }, // Barcode
  { wch: 36 }, // Ten_San_Pham
  { wch: 16 }, // Thuong_Hieu
  { wch: 22 }, // Nhom_San_Pham
  { wch: 16 }, // Phan_Loai_Kho
  { wch: 12 }, // Don_Vi_Tinh
  { wch: 14 }, // Gia_Von
  { wch: 18 }, // Gia_Ban_ERP
  { wch: 9 },  // VAT
  { wch: 13 }, // Ton_Toi_Thieu
  { wch: 11 }, // HSD
  { wch: 14 }, // Ban_ERP_B2B
  { wch: 14 }, // Ban_POS_FnB
  { wch: 16 }, // Ban_POS_Ban_Le
  { wch: 16 }, // Lien_Ket_3_Noi
  { wch: 16 }, // Gia_POS_FnB
  { wch: 16 }, // Nhom_Menu_FnB
  { wch: 16 }, // Tram_Pha_Che_FnB
  { wch: 15 }, // Phut_Chuan_Bi
  { wch: 32 }, // Tuy_Chon_FnB
  { wch: 17 }, // Gia_POS_Ban_Le
  { wch: 22 }, // Nhom_POS_Ban_Le
  { wch: 16 }, // Ma_Ke_Ban_Le
  { wch: 13 }, // Trang_Thai
  { wch: 34 }, // Mo_Ta
];

function buildGuideSheet(): XLSX.WorkSheet {
  const rows = [
    ['CỘT TRONG FORM CHUẨN', 'BẮT BUỘC', 'GIÁ TRỊ HỢP LỆ / HƯỚNG DẪN ĐIỀN'],
    ['Ma_SKU *', 'Có', 'Mã định danh duy nhất (VD: ROAR-ARB-500). Nếu trùng mã đã có sẽ TỰ ĐỘNG CẬP NHẬT sản phẩm đó.'],
    ['Ma_Vach_Barcode', 'Không', 'Mã vạch GS1 / EAN-13 dùng cho máy quét POS Bán lẻ & kiểm kho (VD: 8936123450012).'],
    ['Ten_San_Pham *', 'Có', 'Tên hiển thị đầy đủ trên hóa đơn ERP, POS F&B và POS Bán lẻ.'],
    ['Thuong_Hieu', 'Không', 'Mặc định: ROAR COFFEE®.'],
    ['Nhom_San_Pham', 'Không', 'Nhóm danh mục chính (VD: Cà phê Rang Xay, Cà phê Hòa Tan, Trà & RTD, Quà tặng).'],
    ['Phan_Loai_Kho', 'Không', 'Nhận: fmcg_dry (Hàng khô/Cà phê), fmcg_beverage (Đồ uống RTD), fnb_fresh (Nguyên liệu F&B), packaging (Bao bì), retail_goods (Hàng bán lẻ).'],
    ['Don_Vi_Tinh', 'Không', 'Gói, Hộp, Chai, Lon, Ly, Thùng, Kg... (mặc định: Gói).'],
    ['Gia_Von_VND', 'Không', 'Số nguyên VND (không ghi chữ "đ").'],
    ['Gia_Ban_ERP_B2B_VND', 'Không', 'Giá niêm yết chuẩn cho kênh phân phối B2B/ERP (VND).'],
    ['VAT_Pct', 'Không', '0, 5, 8 hoặc 10 (mặc định: 8).'],
    ['Ton_Toi_Thieu', 'Không', 'Ngưỡng cảnh báo tồn kho tối thiểu (số nguyên).'],
    ['HSD_Ngay', 'Không', 'Hạn sử dụng tính theo ngày (VD: 365).'],
    ['Ban_ERP_B2B (X)', 'Không', 'Điền X (hoặc Có / 1) để bật bán trên ERP Phân phối B2B.'],
    ['Ban_POS_FnB (X)', 'Không', 'Điền X (hoặc Có / 1) để tự động đồng bộ vào Thực đơn POS Chuỗi F&B.'],
    ['Ban_POS_Ban_Le (X)', 'Không', 'Điền X (hoặc Có / 1) để bật bán trên POS Chuỗi Bán lẻ.'],
    ['Lien_Ket_3_Noi (X)', 'Không', 'Điền X để TỰ ĐỘNG LIÊN KẾT bán đồng thời cả 3 kênh (ERP B2B + POS F&B + POS Bán lẻ) chung 1 SKU & tồn kho.'],
    ['Gia_POS_FnB_VND', 'Không', 'Giá bán riêng tại quán F&B (để trống sẽ tự dùng Giá bán niêm yết).'],
    ['Nhom_Menu_FnB', 'Không', 'Nhận: Đồ uống | Món chính | Khai vị | Tráng miệng | Combo.'],
    ['Tram_Pha_Che_FnB', 'Không', 'Nhận: bar (Quầy Bar/Pha chế) | hot_kitchen (Bếp nóng) | dessert (Bánh & Tráng miệng).'],
    ['Phut_Chuan_Bi_FnB', 'Không', 'Thời gian pha chế/chế biến (phút), mặc định 4.'],
    ['Tuy_Chon_FnB', 'Không', 'Các tùy chọn cách nhau bằng dấu phẩy. VD: Ít đá, Ít đường, Size L (+10k), Sữa yến mạch (+12k).'],
    ['Gia_POS_Ban_Le_VND', 'Không', 'Giá bán lẻ tại cửa hàng/showroom (để trống sẽ tự dùng Giá bán niêm yết).'],
    ['Nhom_POS_Ban_Le', 'Không', 'Ngành hàng hiển thị trên POS Chuỗi Bán lẻ (VD: Cà phê Hạt & Bột, Quà tặng).'],
    ['Ma_Ke_Ban_Le', 'Không', 'Vị trí trưng bày/mã kệ tại cửa hàng (VD: KỆ A1).'],
    ['Trang_Thai', 'Không', 'active (Đang bán) hoặc inactive (Tạm ngưng). Mặc định: active.'],
    ['Mo_Ta', 'Không', 'Mô tả ngắn / ghi chú sản phẩm (tối đa 400 ký tự).'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 92 }];
  return ws;
}

function productToRowArray(p: ErpProductMaster): Array<string | number> {
  const ch: ErpProductSalesChannel[] =
    Array.isArray(p.salesChannels) && p.salesChannels.length > 0 ? p.salesChannels : ['erp_fmcg'];
  const hasErp = ch.includes('erp_fmcg');
  const hasFnb = ch.includes('pos_fnb');
  const hasRetail = ch.includes('pos_retail');
  const all3 = hasErp && hasFnb && hasRetail;

  return [
    p.sku,
    p.barcode || '',
    p.name,
    p.brand || 'ROAR COFFEE®',
    p.catalogGroup || 'Sản phẩm chính',
    p.category || 'fmcg_dry',
    p.unit || 'Gói',
    p.standardCostVnd || 0,
    p.baseListPriceVnd || 0,
    p.defaultVatPct ?? 8,
    p.minStockQty ?? 10,
    p.shelfLifeDays ?? 365,
    hasErp ? 'X' : '',
    hasFnb ? 'X' : '',
    hasRetail ? 'X' : '',
    all3 ? 'X' : '',
    p.posFnbPriceVnd || '',
    p.posFnbCategory || (hasFnb ? 'Đồ uống' : ''),
    p.posFnbStation || (hasFnb ? 'bar' : ''),
    p.posFnbPrepMinutes || (hasFnb ? 4 : ''),
    p.posFnbModifiersText || '',
    p.posRetailPriceVnd || '',
    p.posRetailCategory || (hasRetail ? p.catalogGroup || '' : ''),
    p.posRetailShelfTag || '',
    p.active ? 'active' : 'inactive',
    p.description || '',
  ];
}

export function downloadProductStandardTemplate(): void {
  const sampleRows: Array<Array<string | number>> = [
    STANDARD_HEADERS,
    [
      'ROAR-SAMPLE-3KENH',
      '8936000001001',
      'Cà phê Arabica Cầu Đất Rang Mộc 250g (Mẫu liên kết 3 nơi)',
      'ROAR COFFEE®',
      'Cà phê Rang Xay',
      'fmcg_dry',
      'Gói',
      95000,
      165000,
      8,
      20,
      365,
      'X',
      'X',
      'X',
      'X',
      175000,
      'Combo',
      'bar',
      2,
      'Xay Pha Phin, Xay Espresso, Nguyên hạt',
      179000,
      'Cà phê Hạt & Bột',
      'KỆ A1',
      'active',
      'Sản phẩm mẫu cho phép bán đồng thời trên ERP B2B, POS F&B và POS Chuỗi Bán lẻ',
    ],
    [
      'FNB-ESPRESSO-01',
      '8936000002001',
      'Cà phê Sữa Đá ROAR Signature (Mẫu POS F&B)',
      'ROAR COFFEE®',
      'Đồ uống Quán',
      'fnb_fresh',
      'Ly',
      12000,
      45000,
      8,
      0,
      1,
      '',
      'X',
      '',
      '',
      45000,
      'Đồ uống',
      'bar',
      3,
      'Ít đá, Ít đường, Size L (+10k), Thêm shot Espresso (+15k)',
      '',
      '',
      '',
      'active',
      'Món pha chế phục vụ trực tiếp tại chuỗi quán POS F&B',
    ],
    [
      'RTL-GIFT-BOX01',
      '8936000003001',
      'Hộp Quà ROAR Heritage Phin & 250g (Mẫu POS Bán lẻ)',
      'ROAR COFFEE®',
      'Quà tặng & Showroom',
      'retail_goods',
      'Hộp',
      180000,
      320000,
      8,
      10,
      365,
      'X',
      '',
      'X',
      '',
      '',
      '',
      '',
      '',
      '',
      349000,
      'Quà tặng & Combo',
      'KỆ VIP-01',
      'active',
      'Bán trên ERP B2B doanh nghiệp và POS Chuỗi Showroom bán lẻ',
    ],
  ];

  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.aoa_to_sheet(sampleRows);
  wsData['!cols'] = COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, wsData, 'DanhMucSanPham');
  XLSX.utils.book_append_sheet(wb, buildGuideSheet(), 'HuongDan_DienForm');
  XLSX.writeFile(wb, 'ROAR_Form_Chuan_San_Pham.xlsx');
}

export function exportProductsToStandardExcel(
  products: ErpProductMaster[],
  label = 'ToanBo'
): void {
  const rows: Array<Array<string | number>> = [
    STANDARD_HEADERS,
    ...products.map(productToRowArray),
  ];
  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.aoa_to_sheet(rows);
  wsData['!cols'] = COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, wsData, 'DanhMucSanPham');
  XLSX.utils.book_append_sheet(wb, buildGuideSheet(), 'HuongDan_DienForm');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ROAR_SanPham_${label}_${stamp}.xlsx`);
}

function normKey(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isTruthyFlag(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val > 0;
  const s = normKey(String(val || ''));
  return ['x', '1', 'co', 'yes', 'true', 'y', 'bat', 'on', 'ok'].includes(s);
}

function parseMoney(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  const cleaned = String(val).replace(/[^\d.-]/g, '');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : undefined;
}

function pickCol(row: Record<string, unknown>, candidates: string[]): unknown {
  for (const key of candidates) {
    if (key in row && row[key] !== undefined && row[key] !== '') {
      return row[key];
    }
  }
  return undefined;
}

function parseCategory(raw: unknown): ErpProductMaster['category'] {
  const s = normKey(String(raw || ''));
  if (s === 'fmcg_beverage' || s.includes('rtd') || s.includes('dong_chai') || s.includes('do_uong')) {
    return 'fmcg_beverage';
  }
  if (s === 'fnb_fresh' || s.includes('fnb') || s.includes('pha_che') || s.includes('nguyen_lieu')) {
    return 'fnb_fresh';
  }
  if (s === 'packaging' || s.includes('bao_bi') || s.includes('vat_tu')) {
    return 'packaging';
  }
  if (s === 'retail_goods' || s.includes('ban_le') || s.includes('qua_tang') || s.includes('retail')) {
    return 'retail_goods';
  }
  return 'fmcg_dry';
}

function parseFnbCategory(raw: unknown): ErpProductMaster['posFnbCategory'] {
  const s = normKey(String(raw || ''));
  if (s.includes('mon_chinh') || s.includes('main')) return 'Món chính';
  if (s.includes('khai_vi') || s.includes('appetizer')) return 'Khai vị';
  if (s.includes('trang_mieng') || s.includes('banh') || s.includes('dessert')) return 'Tráng miệng';
  if (s.includes('combo')) return 'Combo';
  return 'Đồ uống';
}

function parseFnbStation(raw: unknown): ErpProductMaster['posFnbStation'] {
  const s = normKey(String(raw || ''));
  if (s.includes('hot') || s.includes('bep')) return 'hot_kitchen';
  if (s.includes('dessert') || s.includes('banh') || s.includes('trang_mieng')) return 'dessert';
  return 'bar';
}

export async function parseProductsFromStandardExcel(buffer: ArrayBuffer): Promise<ProductExcelParseResult> {
  const bufCheck = validateSpreadsheetBuffer(buffer);
  if (!bufCheck.ok) {
    return { validRows: [], errors: [{ rowNumber: 1, reason: bufCheck.reason || 'File Excel không hợp lệ.' }], totalRows: 0 };
  }
  const wb = await XLSX.parseSpreadsheetBuffer(buffer);
  const sheetName =
    wb.SheetNames.find((n) => normKey(n).includes('sanpham') || normKey(n).includes('product')) ||
    wb.SheetNames[0];
  if (!sheetName) {
    return { validRows: [], errors: [{ rowNumber: 1, reason: 'File Excel không có trang dữ liệu.' }], totalRows: 0 };
  }
  const ws = wb.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  const colCount = rawObjects[0] ? Object.keys(rawObjects[0]).length : 0;
  const boundsCheck = validateWorkbookBounds(wb.SheetNames.length, rawObjects.length, rawObjects.length * colCount);
  if (!boundsCheck.ok) {
    return { validRows: [], errors: [{ rowNumber: 1, reason: boundsCheck.reason || 'File Excel vượt giới hạn an toàn.' }], totalRows: rawObjects.length };
  }

  const validRows: ParsedExcelProductRow[] = [];
  const errors: Array<{ rowNumber: number; reason: string }> = [];

  rawObjects.forEach((rawObj, index) => {
    const rowNumber = index + 2; // Row 1 is header
    const normRow: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawObj)) {
      normRow[normKey(k)] = v;
    }

    const sku = String(pickCol(normRow, ['ma_sku', 'sku', 'ma_sp', 'ma_san_pham', 'code']) || '')
      .trim()
      .toUpperCase()
      .slice(0, 48);
    const name = String(pickCol(normRow, ['ten_san_pham', 'ten_sp', 'name', 'product_name']) || '')
      .trim()
      .slice(0, 160);

    // Skip completely blank trailing lines
    if (!sku && !name) return;

    if (!sku || !name) {
      errors.push({
        rowNumber,
        reason: !sku
          ? `Thiếu Mã SKU (Tên: "${name}")`
          : `Thiếu Tên sản phẩm (SKU: "${sku}")`,
      });
      return;
    }

    const barcode = String(pickCol(normRow, ['ma_vach_barcode', 'barcode', 'ma_vach', 'ean']) || '').trim().slice(0, 64);
    const brand = String(pickCol(normRow, ['thuong_hieu', 'brand']) || 'ROAR COFFEE®').trim().slice(0, 80);
    const catalogGroup = String(pickCol(normRow, ['nhom_san_pham', 'nhom_hang', 'catalog_group', 'group']) || 'Sản phẩm chính').trim().slice(0, 64);
    const category = parseCategory(pickCol(normRow, ['phan_loai_kho', 'phan_loai', 'category']));
    const unit = String(pickCol(normRow, ['don_vi_tinh', 'dvt', 'unit']) || 'Gói').trim().slice(0, 32);

    const standardCostVnd = parseMoney(pickCol(normRow, ['gia_von_vnd', 'gia_von', 'cost', 'standard_cost'])) ?? 0;
    const baseListPriceVnd = parseMoney(pickCol(normRow, ['gia_ban_erp_b2b_vnd', 'gia_ban_niem_yet', 'gia_ban', 'price', 'list_price'])) ?? 0;
    const vatRaw = parseMoney(pickCol(normRow, ['vat_pct', 'vat', 'thue_vat'])) ?? 8;
    const defaultVatPct: 0 | 5 | 8 | 10 =
      vatRaw === 0 ? 0 : vatRaw === 5 ? 5 : vatRaw === 10 ? 10 : 8;
    const minStockQty = parseMoney(pickCol(normRow, ['ton_toi_thieu', 'min_stock'])) ?? 10;
    const shelfLifeDays = Math.max(1, parseMoney(pickCol(normRow, ['hsd_ngay', 'hsd', 'shelf_life'])) ?? 365);

    const all3 = isTruthyFlag(pickCol(normRow, ['lien_ket_3_noi_x', 'lien_ket_3_noi', 'all_3_channels', 'ban_3_noi']));
    const channels: ErpProductSalesChannel[] = [];
    if (all3) {
      channels.push('erp_fmcg', 'pos_fnb', 'pos_retail');
    } else {
      if (isTruthyFlag(pickCol(normRow, ['ban_erp_b2b_x', 'ban_erp_b2b', 'erp_b2b', 'erp']))) {
        channels.push('erp_fmcg');
      }
      if (isTruthyFlag(pickCol(normRow, ['ban_pos_fnb_x', 'ban_pos_fnb', 'pos_fnb', 'fnb']))) {
        channels.push('pos_fnb');
      }
      if (isTruthyFlag(pickCol(normRow, ['ban_pos_ban_le_x', 'ban_pos_ban_le', 'pos_retail', 'ban_le']))) {
        channels.push('pos_retail');
      }
      if (channels.length === 0) channels.push('erp_fmcg');
    }

    const posFnbPriceVnd = parseMoney(pickCol(normRow, ['gia_pos_fnb_vnd', 'gia_fnb', 'pos_fnb_price']));
    const posFnbCategory = parseFnbCategory(pickCol(normRow, ['nhom_menu_fnb', 'fnb_category']));
    const posFnbStation = parseFnbStation(pickCol(normRow, ['tram_pha_che_fnb', 'fnb_station']));
    const posFnbPrepMinutes = Math.max(1, parseMoney(pickCol(normRow, ['phut_chuan_bi_fnb', 'prep_minutes'])) ?? 4);
    const posFnbModifiersText = String(pickCol(normRow, ['tuy_chon_fnb', 'fnb_modifiers', 'topping']) || '').trim().slice(0, 240) || undefined;

    const posRetailPriceVnd = parseMoney(pickCol(normRow, ['gia_pos_ban_le_vnd', 'gia_ban_le', 'pos_retail_price']));
    const posRetailCategory = String(pickCol(normRow, ['nhom_pos_ban_le', 'retail_category']) || '').trim().slice(0, 80) || undefined;
    const posRetailShelfTag = String(pickCol(normRow, ['ma_ke_ban_le', 'shelf_tag']) || '').trim().slice(0, 60) || undefined;

    const statusRaw = normKey(String(pickCol(normRow, ['trang_thai', 'status', 'active']) || 'active'));
    const active = !['inactive', 'tam_ngung', 'ngung', '0', 'false', 'an'].includes(statusRaw);
    const description = String(pickCol(normRow, ['mo_ta', 'ghi_chu', 'description']) || '').trim().slice(0, 400) || undefined;

    validRows.push({
      rowNumber,
      sku,
      barcode,
      name,
      brand,
      catalogGroup,
      category,
      unit,
      standardCostVnd,
      baseListPriceVnd,
      defaultVatPct,
      minStockQty,
      shelfLifeDays,
      salesChannels: channels,
      posFnbPriceVnd,
      posFnbCategory,
      posFnbStation,
      posFnbPrepMinutes,
      posFnbModifiersText,
      posRetailPriceVnd,
      posRetailCategory,
      posRetailShelfTag,
      active,
      description,
    });
  });

  return {
    validRows,
    errors,
    totalRows: validRows.length + errors.length,
  };
}
