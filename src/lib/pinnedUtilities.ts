import { TOTAL_GAMES_COUNT } from './gamesCatalog';

export type PinnableCategory = 'user' | 'community' | 'cafe' | 'b2b';

export interface PinnableUtilityItem {
  id: string;
  path: string;
  labelVi: string;
  labelEn: string;
  category: PinnableCategory;
  tagVi: string;
  tagEn: string;
  managerOnly?: boolean;
}

export const ROAR_HUB_PINS_STORAGE_KEY = 'roar_hub_quick_pins_v1';
export const ROAR_PINS_EVENT = 'roar:pins-changed';
export const MAX_HUB_PINS = 6;

export const DEFAULT_HUB_PINS: string[] = [
  'caffeine_budget',
  'focus_cafe',
  'community_feed',
  'combo_builder',
];

export const PIN_PRESET_PACKS: Array<{
  id: string;
  labelVi: string;
  labelEn: string;
  ids: string[];
}> = [
  {
    id: 'user_community',
    labelVi: 'User + Cộng đồng',
    labelEn: 'User + Community',
    ids: ['caffeine_budget', 'focus_cafe', 'mood_picker', 'community_feed', 'community_group', 'community_events'],
  },
  {
    id: 'cafe_ops',
    labelVi: 'Chủ quán F&B',
    labelEn: 'Café Ops',
    ids: ['mini_pos', 'kds_bar', 'cash_drawer', 'supplier_payables', 'utility_cost', 'mini_pnl'],
  },
  {
    id: 'b2b_barista',
    labelVi: 'B2B & Barista',
    labelEn: 'B2B & Barista',
    ids: ['b2b_distributor', 'b2b_oem', 'b2b_coa', 'barista_cupping', 'barista_water', 'community_recipes'],
  },
];

export const PINNABLE_UTILITIES_CATALOG: PinnableUtilityItem[] = [
  // Cá nhân & Văn phòng (User)
  { id: 'caffeine_budget', path: '/theo-doi-caffeine-ngan-sach', labelVi: 'Caffeine & Ngân sách', labelEn: 'Caffeine & Budget', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'focus_cafe', path: '/roar-focus-cafe', labelVi: 'ROAR Focus Café', labelEn: 'ROAR Focus Café', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'mood_picker', path: '/quay-mon-hom-nay', labelVi: 'Quay món hôm nay', labelEn: 'Drink Picker', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'bill_splitter', path: '/chia-tien-ca-phe-nhom', labelVi: 'Chia tiền + VietQR', labelEn: 'Split Bill VietQR', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'bean_vault', path: '/tu-hat-ca-phe-tai-nha', labelVi: 'Tủ hạt tại nhà', labelEn: 'Home Bean Vault', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'brew_card', path: '/the-gu-ca-phe-ca-nhan', labelVi: 'Thẻ Gu cá nhân', labelEn: 'My Brew Card', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'coffee_lab', path: '/coffee-lab', labelVi: 'Coffee Lab & Tìm Gu', labelEn: 'Coffee Lab', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'coffee_pairing', path: '/ghep-cap-ca-phe-hat', labelVi: 'Ghép Cặp Cà Phê × Hạt', labelEn: 'Coffee × Nuts Pairing', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'combo_builder', path: '/combo-tiet-kiem', labelVi: 'Combo Tiết Kiệm', labelEn: 'Combo Builder', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },
  { id: 'nutrition_planner', path: '/dinh-duong-7-ngay', labelVi: 'Dinh Dưỡng 7 Ngày', labelEn: '7-Day Nutrition', category: 'user', tagVi: 'Cá nhân', tagEn: 'User' },

  // Cộng đồng ROAR (Community)
  { id: 'community_feed', path: '/cong-dong', labelVi: 'Khoe Ly Sáng', labelEn: 'Brew Feed', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_roastdrop', path: '/san-me-rang-moi', labelVi: 'Săn Mẻ Rang Mới (-25%)', labelEn: 'Live Roast Drop', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_group', path: '/mua-chung', labelVi: 'Đơn Nhóm Live', labelEn: 'Group Order', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_recipes', path: '/cong-thuc', labelVi: 'Thi Công Thức', labelEn: 'Recipe Contest', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_qa', path: '/hoi-dap-roaster', labelVi: 'Hỏi Chuyên Gia', labelEn: 'Ask a Roaster', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_events', path: '/su-kien-roar', labelVi: 'Sự Kiện & Vé QR', labelEn: 'Events & QR Pass', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_reviews', path: '/anh-danh-gia', labelVi: 'Ảnh Đánh Giá', labelEn: 'Photo Reviews', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_habit7', path: '/thu-thach-7-ngay', labelVi: 'Thử Thách 7 Ngày', labelEn: '7-Day Habit', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_passport', path: '/ho-chieu-ca-phe', labelVi: 'Hộ Chiếu 8 Vùng', labelEn: 'Coffee Passport', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_story', path: '/the-gu-story', labelVi: 'Thẻ Story 9:16', labelEn: '9:16 Story Card', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_wrapped', path: '/roar-wrapped', labelVi: 'ROAR Wrapped 9:16', labelEn: 'ROAR Wrapped', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_tarot', path: '/rut-que-ca-phe', labelVi: 'Rút Quẻ Cà Phê', labelEn: 'Coffee Tarot', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_restock', path: '/nhac-het-hat', labelVi: 'Nhắc Hết Hạt & SN', labelEn: 'Restock Alert', category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },
  { id: 'community_play', path: '/play', labelVi: `Sảnh ${TOTAL_GAMES_COUNT} Game`, labelEn: `${TOTAL_GAMES_COUNT} Games Hub`, category: 'community', tagVi: 'Cộng đồng', tagEn: 'Community' },

  // Chủ quán F&B (Café)
  { id: 'mini_pos', path: '/mini-pos-quay-bar', labelVi: 'Mini POS & Tem Ly', labelEn: 'Mini Bar POS', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'kds_bar', path: '/man-hinh-bar-kds', labelVi: 'Màn hình Bar KDS', labelEn: 'Bar KDS Queue', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'cash_drawer', path: '/kiem-dem-ket-tien', labelVi: 'Kiểm két chốt ca', labelEn: 'Cash Drawer EOD', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'supplier_payables', path: '/so-cong-no-nha-cung-cap', labelVi: 'Sổ Công Nợ NCC', labelEn: 'Supplier Payables', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'barista_quiz', path: '/kiem-tra-thu-viec-barista', labelVi: 'Test Barista 15 câu', labelEn: 'Barista Quiz', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'utility_cost', path: '/uoc-tinh-dien-nuoc-thiet-bi', labelVi: 'Điện/Nước & Máy', labelEn: 'Utility & Equip Cost', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'mini_pnl', path: '/bao-cao-lai-lo-quan', labelVi: 'Báo cáo Lãi/Lỗ P&L', labelEn: 'Mini Café P&L', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'cafe_menu_qr', path: '/tao-menu-quan', labelVi: 'Menu A4 & QR Bàn', labelEn: 'Table QR Menu', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'app_pricing', path: '/tinh-gia-app-giao-hang', labelVi: 'Giá Grab / Shopee', labelEn: 'Delivery Pricing', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'fifo_labels', path: '/tem-han-dung-quay-bar', labelVi: 'Tem hạn dùng FIFO', labelEn: 'FIFO Bar Labels', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'pin_clock', path: '/cham-cong-pin-quay-bar', labelVi: 'Chấm công mã PIN', labelEn: 'PIN Clock-In', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },
  { id: 'batch_scaler', path: '/quy-doi-cong-thuc-me', labelVi: 'Quy đổi công thức mẻ', labelEn: 'Batch Recipe Scaler', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café' },

  // B2B & Barista
  { id: 'ai_barista_lens', path: '/ai-barista-lens', labelVi: 'AI Soi Hạt & Crema', labelEn: 'AI Barista Lens', category: 'b2b', tagVi: 'AI Barista', tagEn: 'AI Vision' },
  { id: 'studio_3d', path: '/3d-studio', labelVi: 'Studio Bao Bì 3D 360°', labelEn: '3D Packaging Studio', category: 'b2b', tagVi: '3D 360°', tagEn: '3D 360°' },
  { id: 'coffee_compare', path: '/so-sanh-ca-phe', labelVi: 'So Sánh Hạt & Cost Ly', labelEn: 'Coffee Compare Matrix', category: 'user', tagVi: 'So sánh', tagEn: 'Compare' },
  { id: 'multi_branch_cafe', path: '/chuoi-quan-chi-nhanh', labelVi: 'Chuỗi Quán Đa Chi Nhánh', labelEn: 'Multi-Branch Portal', category: 'cafe', tagVi: 'Chuỗi quán', tagEn: 'Chain PO', managerOnly: true },
  { id: 'roar_cafe_chain_bom', path: '/roar-cafe-chain', labelVi: 'Chuỗi ROAR Café · BOM', labelEn: 'ROAR Café Chain BOM', category: 'cafe', tagVi: 'F&B BOM', tagEn: 'Chain BOM', managerOnly: true },
  { id: 'roast_schedule', path: '/lich-rang-tuan', labelVi: 'Lịch Rang & Đặt Trước', labelEn: 'Weekly Roast Calendar', category: 'user', tagVi: 'Mẻ rang', tagEn: 'Roast Slot' },
  { id: 'export_fob_cif', path: '/xuat-khau-fob-cif', labelVi: 'Xuất Khẩu FOB/CIF', labelEn: 'Export FOB/CIF Calc', category: 'b2b', tagVi: 'Xuất khẩu', tagEn: 'Export' },
  { id: 'digital_egift', path: '/the-qua-tang', labelVi: 'Thẻ Quà e-Gift Card', labelEn: 'Digital e-Gift Card', category: 'user', tagVi: 'Quà tặng', tagEn: 'e-Gift' },
  { id: 'franchise_portal', path: '/nhuong-quyen-roar-cafe', labelVi: 'Nhượng Quyền & Tính ROI', labelEn: 'ROAR Franchise & ROI', category: 'cafe', tagVi: 'Nhượng quyền', tagEn: 'Franchise' },
  { id: 'office_catering', path: '/ca-phe-van-phong-su-kien', labelVi: 'Cà Phê Văn Phòng & Tiệc', labelEn: 'Office Pantry & Events', category: 'b2b', tagVi: 'Văn phòng', tagEn: 'Corporate' },
  { id: 'guided_brew_timer', path: '/dong-ho-pha-che', labelVi: 'Đồng Hồ Pha Chế Giọng Nói', labelEn: 'Guided Brew Timer', category: 'user', tagVi: 'Pha chế', tagEn: 'Brew Lab' },
  { id: 'equipment_qr_service', path: '/bao-tri-thiet-bi', labelVi: 'Bảo Trì Máy Pha QR', labelEn: 'Machine QR Service', category: 'b2b', tagVi: 'Kỹ thuật', tagEn: 'Tech Care' },
  { id: 'b2b_sample_kit', path: '/mau-thu-quan-cafe', labelVi: 'Bộ 3 Mẫu Thử Quán', labelEn: 'Café Sample Kit', category: 'b2b', tagVi: 'B2B', tagEn: 'B2B' },
  { id: 'b2b_distributor', path: '/cong-dai-ly', labelVi: 'Cổng Đại Lý Giá Sỉ', labelEn: 'Distributor Portal', category: 'b2b', tagVi: 'B2B', tagEn: 'B2B' },
  { id: 'b2b_oem', path: '/oem-studio', labelVi: 'OEM Bao Bì Studio', labelEn: 'OEM Bag Studio', category: 'b2b', tagVi: 'B2B', tagEn: 'B2B' },
  { id: 'b2b_coa', path: '/chung-thu-coa', labelVi: 'Chứng Thư COA Số', labelEn: 'Digital COA', category: 'b2b', tagVi: 'B2B', tagEn: 'B2B' },
  { id: 'barista_cupping', path: '/cupping-lab', labelVi: 'SCA Cupping Lab', labelEn: 'SCA Cupping Lab', category: 'b2b', tagVi: 'Barista', tagEn: 'Barista' },
  { id: 'barista_water', path: '/nuoc-pha-che', labelVi: 'Hóa Học Nước Pha', labelEn: 'Brew Water Lab', category: 'b2b', tagVi: 'Barista', tagEn: 'Barista' },
  { id: 'barista_sop', path: '/sop-barista', labelVi: 'Sổ Tay SOP Barista', labelEn: 'Barista SOPs', category: 'b2b', tagVi: 'Barista', tagEn: 'Barista' },
  { id: 'barista_vision', path: '/chan-doan-anh-pha-che', labelVi: 'AI Chẩn Đoán Ảnh Pha Chế', labelEn: 'AI Barista Vision', category: 'b2b', tagVi: 'AI Vision', tagEn: 'AI Vision' },
  { id: 'cafe_tv_menu', path: '/menu-tv-quan', labelVi: 'Menu TV Quán Toàn Màn Hình', labelEn: 'Café TV Menu Kiosk', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Café TV' },
  { id: 'office_coffee_pool', path: '/chia-bill-van-phong', labelVi: 'Quỹ Cà Phê Văn Phòng', labelEn: 'Office Coffee Pool', category: 'user', tagVi: 'Văn phòng', tagEn: 'Office' },
  { id: 'scientific_habit_7day', path: '/thu-thach-khoa-hoc-7-ngay', labelVi: 'Thử Thách Khoa Học 7 Ngày', labelEn: '7-Day Coffee Science', category: 'user', tagVi: 'Cá nhân', tagEn: 'Habit' },
  { id: 'oem_cost_estimator', path: '/dinh-gia-oem', labelVi: 'Định Giá Rang OEM', labelEn: 'OEM Cost Estimator', category: 'b2b', tagVi: 'B2B OEM', tagEn: 'OEM' },
  { id: 'roar_morning_radio', path: '/radio-sang-roar', labelVi: 'ROAR Morning Radio', labelEn: 'ROAR Morning Radio', category: 'user', tagVi: 'Radio AI', tagEn: 'Radio' },
  { id: 'vietnam_harvest_map', path: '/ban-do-mua-vu-ca-phe', labelVi: 'Bản Đồ Mùa Vụ Cà Phê VN', labelEn: 'VN Harvest Terroir Map', category: 'user', tagVi: 'Bản đồ', tagEn: 'Terroir' },
  { id: 'coffee_calorie_macro', path: '/tinh-calo-ly-ca-phe', labelVi: 'Tính Calo & Macro Ly', labelEn: 'Coffee Calorie Lab', category: 'user', tagVi: 'Eat-Clean', tagEn: 'Calories' },
  { id: 'clean_coffee_label', path: '/soi-nhan-ca-phe-sach', labelVi: 'Soi Cà Phê Sạch Mộc', labelEn: 'Clean Coffee Check', category: 'user', tagVi: 'Cà phê sạch', tagEn: 'Purity' },
  { id: 'travel_coffee_kit', path: '/ca-phe-du-lich', labelVi: 'Cà Phê Du Lịch & Núi', labelEn: 'Travel Coffee Kit', category: 'user', tagVi: 'Du lịch', tagEn: 'Travel' },
  { id: 'bluetooth_scale', path: '/can-pha-che-bluetooth', labelVi: 'Cân Bluetooth Flow-Rate', labelEn: 'Bluetooth Brew Scale', category: 'b2b', tagVi: 'Barista', tagEn: 'Scale' },
  { id: 'green_bean_grading', path: '/kiem-dinh-nhan-xanh', labelVi: 'Đếm Lỗi Nhân Xanh SCA', labelEn: 'SCA Green Grading', category: 'b2b', tagVi: 'Nhân xanh', tagEn: 'SCA QC' },
  { id: 'eudr_compliance', path: '/eudr-xuat-khau', labelVi: 'EUDR GeoJSON Xuất Khẩu', labelEn: 'EUDR GeoJSON DDS', category: 'b2b', tagVi: 'Xuất khẩu', tagEn: 'EUDR' },
  { id: 'cafe_location_scorecard', path: '/cham-diem-mat-bang-quan', labelVi: 'Chấm Điểm Mặt Bằng Quán', labelEn: 'Café Site Scorecard', category: 'cafe', tagVi: 'Mở quán', tagEn: 'Site Score' },
  { id: 'ecommerce_fee_calc', path: '/tinh-gia-san-tmdt', labelVi: 'Tính Giá Sàn Shopee/TikTok', labelEn: 'E-Com Fee & ROAS', category: 'b2b', tagVi: 'Sàn TMĐT', tagEn: 'E-Com' },
  { id: 'coffee_label_studio', path: '/thiet-ke-tem-nhan-ca-phe', labelVi: 'In Tem Nhãn & EAN-13', labelEn: 'Legal Label Studio', category: 'b2b', tagVi: 'Tem nhãn', tagEn: 'EAN-13' },
  { id: 'roast_ror_analyzer', path: '/phan-tich-me-rang-ror', labelVi: 'Phân Tích Mẻ Rang RoR/DTR', labelEn: 'Roast RoR Analyzer', category: 'b2b', tagVi: 'Xưởng rang', tagEn: 'RoR Lab' },
  { id: 'machine_grinder_advisor', path: '/chon-may-pha-ca-phe', labelVi: 'Chọn Máy Pha & Máy Xay', labelEn: 'Machine Advisor', category: 'cafe', tagVi: 'Thiết bị', tagEn: 'Equipment' },
  { id: 'milk_steaming_lab', path: '/chuan-hoa-sua-danh-bot', labelVi: 'Chuẩn Hóa Đánh Sữa & Sữa Hạt', labelEn: 'Milk Steaming Lab', category: 'cafe', tagVi: 'Barista', tagEn: 'Milk Lab' },
  { id: 'blind_tasting_kit', path: '/thu-nem-mu-ca-phe', labelVi: 'Thử Nếm Mù & Party Kit', labelEn: 'Blind Tasting Kit', category: 'user', tagVi: 'Thử nếm', tagEn: 'Tasting' },
  { id: 'grind_dial_in', path: '/chuan-hoa-chiet-xuat', labelVi: 'Cỡ Xay & Xử Lý Chiết Xuất', labelEn: 'Grind Dial-In Lab', category: 'user', tagVi: 'Cỡ xay', tagEn: 'Dial-In' },
  { id: 'partner_wifi_standee', path: '/tao-standee-wifi-quan', labelVi: 'In Standee Wi-Fi QR A5', labelEn: 'Wi-Fi QR Standee', category: 'cafe', tagVi: 'Chủ quán', tagEn: 'Standee' },
  { id: 'sales_landing', path: '/mua-ngay', labelVi: 'Trang Ưu Đãi Rang Mộc', labelEn: 'Pure Roast Offer Page', category: 'user', tagVi: 'Ưu đãi -15%', tagEn: 'Offer -15%' },
];

const VALID_PIN_IDS = new Set(PINNABLE_UTILITIES_CATALOG.map((item) => item.id));

export function loadHubPinnedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(ROAR_HUB_PINS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((id): id is string => typeof id === 'string' && VALID_PIN_IDS.has(id));
        return cleaned.slice(0, MAX_HUB_PINS);
      }
    }
  } catch {
    // ignore storage read error
  }
  return [...DEFAULT_HUB_PINS];
}

export function saveHubPinnedIds(ids: string[]): string[] {
  const deduped = Array.from(new Set(ids.filter((id) => VALID_PIN_IDS.has(id)))).slice(0, MAX_HUB_PINS);
  try {
    window.localStorage.setItem(ROAR_HUB_PINS_STORAGE_KEY, JSON.stringify(deduped));
    window.dispatchEvent(new CustomEvent(ROAR_PINS_EVENT, { detail: deduped }));
  } catch {
    // ignore storage write error
  }
  return deduped;
}

export function toggleHubPinById(id: string): { next: string[]; added: boolean; limitReached: boolean } {
  const current = loadHubPinnedIds();
  if (current.includes(id)) {
    const next = saveHubPinnedIds(current.filter((x) => x !== id));
    return { next, added: false, limitReached: false };
  }
  if (current.length >= MAX_HUB_PINS) {
    return { next: current, added: false, limitReached: true };
  }
  const next = saveHubPinnedIds([...current, id]);
  return { next, added: true, limitReached: false };
}

export function moveHubPin(id: string, direction: -1 | 1): string[] {
  const current = loadHubPinnedIds();
  const idx = current.indexOf(id);
  if (idx < 0) return current;
  const target = idx + direction;
  if (target < 0 || target >= current.length) return current;
  const copy = [...current];
  [copy[idx], copy[target]] = [copy[target], copy[idx]];
  return saveHubPinnedIds(copy);
}

export function findPinItemByPath(pathname: string): PinnableUtilityItem | undefined {
  const clean = pathname.replace(/^\/(vi|en)(?=\/|$)/, '') || '/';
  return PINNABLE_UTILITIES_CATALOG.find((item) => item.path === clean);
}

export function subscribeHubPins(listener: (ids: string[]) => void): () => void {
  const onCustom = (e: Event) => {
    const custom = e as CustomEvent<string[]>;
    if (Array.isArray(custom.detail)) {
      listener(custom.detail);
    } else {
      listener(loadHubPinnedIds());
    }
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === ROAR_HUB_PINS_STORAGE_KEY) {
      listener(loadHubPinnedIds());
    }
  };
  window.addEventListener(ROAR_PINS_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ROAR_PINS_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
