export interface CorporateGiftBoxSpec {
  id: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  priceVnd: number;
  moq: number;
  boxFinishVi: string;
  boxFinishEn: string;
  accentBg: string;
  accentBorder: string;
  badgeVi: string;
  badgeEn: string;
  contentsVi: string[];
  contentsEn: string[];
  logoSpecVi: string;
  logoSpecEn: string;
  imageKey: string;
}

export const NEW_CORPORATE_GIFT_BOXES: CorporateGiftBoxSpec[] = [
  {
    id: 'corp-heritage-01',
    sku: 'ROAR-CORP-01',
    nameVi: 'Hộp Quà Doanh Nghiệp ROAR Heritage Executive',
    nameEn: 'ROAR Heritage Executive Corporate Box',
    subtitleVi: 'Phin Di Sản & Song Tuyệt Cao Nguyên — Dành cho Đối tác & Quản lý',
    subtitleEn: 'Heritage Phin & Highland Duo — Crafted for Partners & Executives',
    priceVnd: 590000,
    moq: 10,
    boxFinishVi: 'Hộp cứng nam châm xanh rêu ROAR ép kim vàng Logo ROAR Coffee',
    boxFinishEn: 'Emerald rigid magnetic box with gold-foil ROAR Coffee logo',
    accentBg: 'from-[#003D25] via-[#004D2F] to-[#002819]',
    accentBorder: 'border-[#C6A667]/45',
    badgeVi: 'Đề xuất Doanh Nghiệp · SKU Mới',
    badgeEn: 'Corporate Pick · New SKU',
    contentsVi: [
      '01 Hộp ROAR Phin Di Sản 250g (Rang mộc Robusta & Arabica)',
      '01 Hộp ROAR Arabica Cầu Đất 250g (Thơm thanh hậu ngọt)',
      '01 Phin Inox Cao Cấp khắc laser logo ROAR Coffee',
      '01 Thiệp chúc đối tác ép kim + Túi giấy xanh rêu đồng bộ',
    ],
    contentsEn: [
      '1× ROAR Heritage Phin 250g (Pure Roast Blend)',
      '1× ROAR Cau Dat Arabica 250g (Aromatic Sweet Finish)',
      '1× Brushed Steel Vietnamese Phin laser-etched with ROAR Logo',
      '1× Gold-foil greeting card + Matching emerald carry bag',
    ],
    logoSpecVi: 'Ép kim vàng Logo ROAR Coffee mặt hộp + tùy chọn in kèm logo đối tác từ 20 hộp',
    logoSpecEn: 'Gold-foil ROAR Coffee emblem + co-branded partner logo from 20 boxes',
    imageKey: 'product_signature_reserve',
  },
  {
    id: 'corp-sovereign-02',
    sku: 'ROAR-CORP-02',
    nameVi: 'Hộp Quà Doanh Nghiệp ROAR Sovereign Gold VIP',
    nameEn: 'ROAR Sovereign Gold VIP Corporate Box',
    subtitleVi: 'Báo Đen Signature Reserve & Bình Giữ Nhiệt ROAR — Quà VIP Cấp Cao',
    subtitleEn: 'Black Panther Signature Reserve & ROAR Thermal Tumbler — C-Suite Gift',
    priceVnd: 980000,
    moq: 5,
    boxFinishVi: 'Hộp sơn mài Đen Tuyền khay nhung ép kim Logo ROAR Coffee nổi 3D',
    boxFinishEn: 'Obsidian lacquer box with velvet tray & 3D gold ROAR Coffee crest',
    accentBg: 'from-[#141715] via-[#1C2620] to-[#0A0E0C]',
    accentBorder: 'border-[#C6A667]/65',
    badgeVi: 'Best-Seller VIP · SKU Mới',
    badgeEn: 'VIP Best-Seller · New SKU',
    contentsVi: [
      '01 Hộp Signature Reserve Báo Đen 250g (Lô Đặc Sản Giới Hạn)',
      '01 Hộp ROAR Espresso Gold 250g (Crema dày, hậu vị caramel)',
      '01 Bình Giữ Nhiệt Inox 304 phủ nhám khắc logo ROAR Coffee',
      '01 Hũ Tiêu Đen Tây Nguyên Cối Xay 70g + Sổ tay thử nếm',
    ],
    contentsEn: [
      '1× Black Panther Signature Reserve 250g (Limited Micro-Lot)',
      '1× ROAR Espresso Gold 250g (Velvet Crema, Caramel Finish)',
      '1× Matte 304 Thermal Tumbler engraved with ROAR Coffee Logo',
      '1× Highland Black Pepper Grinder 70g + Tasting Booklet',
    ],
    logoSpecVi: 'Khắc laser Logo ROAR Coffee trên bình + ép kim nắp hộp & thiệp VIP',
    logoSpecEn: 'Laser-etched ROAR logo on tumbler + embossed box lid & VIP card',
    imageKey: 'product_espresso_gold',
  },
  {
    id: 'corp-grand-03',
    sku: 'ROAR-CORP-03',
    nameVi: 'Hộp Quà Doanh Nghiệp ROAR Highland Grand Partner',
    nameEn: 'ROAR Highland Grand Partner Gift Trunk',
    subtitleVi: 'Bộ Đại Tiệc 3 Gu Đặc Sản, Phin Giấy & Ly Sứ — Quà Tết & Ký Kết Chiến Lược',
    subtitleEn: 'Triple Specialty Reserve, Drip Bags & Ceramic Mug — Strategic Partner Trunk',
    priceVnd: 1450000,
    moq: 5,
    boxFinishVi: 'Rương quà 2 tầng da PU xanh lục bảo khóa đồng khắc Logo ROAR Coffee',
    boxFinishEn: '2-tier emerald leatherette trunk with brass clasp & ROAR Coffee seal',
    accentBg: 'from-[#002D1C] via-[#1E3524] to-[#2C2414]',
    accentBorder: 'border-[#E6C987]/60',
    badgeVi: 'Phiên Bản Thượng Hạng · SKU Mới',
    badgeEn: 'Grand Edition · New SKU',
    contentsVi: [
      '03 Hộp Đặc Sản 250g (Signature Reserve + Arabica + Đậm Bold)',
      '01 Hộp 10 Phin Giấy ROAR Coffee tiện dụng cho công tác',
      '01 Ly Sứ Thủ Công men xanh rêu in logo ROAR Coffee mạ vàng',
      '01 Bộ Phin Đồng Nguyên Khối + Thiệp khắc tên từng đối tác',
    ],
    contentsEn: [
      '3× 250g Specialty Boxes (Signature Reserve + Arabica + Bold)',
      '1× Box of 10 ROAR Drip Bag Coffees for executive travel',
      '1× Hand-glazed Emerald Ceramic Mug with gold ROAR Coffee logo',
      '1× Solid Brass Phin + Personalized partner-named brass tag',
    ],
    logoSpecVi: 'Đúc nổi Logo ROAR Coffee trên khóa đồng + in thiệp cá nhân hóa từng địa chỉ',
    logoSpecEn: 'Embossed ROAR Coffee brass clasp + individually named greeting cards',
    imageKey: 'product_robusta_house',
  },
];

export interface CorporateGiftOption {
  id: string;
  sku: string;
  labelVi: string;
  labelEn: string;
  priceVnd: number;
}

export const ALL_CORPORATE_GIFT_TIERS: CorporateGiftOption[] = [
  ...NEW_CORPORATE_GIFT_BOXES.map((b) => ({
    id: b.id,
    sku: b.sku,
    labelVi: `[${b.sku}] ${b.nameVi} (${b.priceVnd.toLocaleString('vi-VN')}₫)`,
    labelEn: `[${b.sku}] ${b.nameEn} (${b.priceVnd.toLocaleString('en-US')} VND)`,
    priceVnd: b.priceVnd,
  })),
  {
    id: 'box-signature',
    sku: 'RC-GIFT-SGR',
    labelVi: '[RC-GIFT-SGR] Hộp Quà Signature Reserve VIP (690.000₫)',
    labelEn: '[RC-GIFT-SGR] Signature Reserve VIP Box (690k VND)',
    priceVnd: 690000,
  },
  {
    id: 'box-trio',
    sku: 'RC-GIFT-TRIO',
    labelVi: '[RC-GIFT-TRIO] Bộ 3 Gu Nguyên Bản Cao Nguyên (480.000₫)',
    labelEn: '[RC-GIFT-TRIO] Highland 3-Roast Gift Set (480k VND)',
    priceVnd: 480000,
  },
  {
    id: 'box-drip',
    sku: 'RC-GIFT-DRIP',
    labelVi: '[RC-GIFT-DRIP] Hộp Quà Phin Giấy Doanh Nhân (320.000₫)',
    labelEn: '[RC-GIFT-DRIP] Executive Drip Bag Gift Box (320k VND)',
    priceVnd: 320000,
  },
  {
    id: 'voucher-500k',
    sku: 'RC-EVCH-500K',
    labelVi: '[RC-EVCH-500K] Thẻ Quà Tặng E-Voucher 500.000₫',
    labelEn: '[RC-EVCH-500K] ROAR Gift E-Voucher 500k VND',
    priceVnd: 500000,
  },
];
