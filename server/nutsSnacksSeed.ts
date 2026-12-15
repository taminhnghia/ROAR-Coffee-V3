import type Database from 'better-sqlite3';

export interface NutsVariantSeed {
  sku: string;
  label: string;
  labelEn: string;
  weightG: number;
  priceVnd: number;
  priceUsd: number;
  stock: number;
  lowStockThreshold: number;
  status: 'active';
  shellNoteVi?: string;
  shellNoteEn?: string;
}

export interface NutsProductSeed {
  priority: number;
  slug: string;
  sku: string;
  barcode: string;
  sub_category: 'Hạt' | 'Trái cây sấy' | 'Granola & Bánh hạt' | 'Cacao pha chế';
  sub_category_en: 'Nuts' | 'Dried Fruit' | 'Granola & Nut Snacks' | 'Cacao Powder';
  name_vi: string;
  name_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  description_vi: string;
  description_en: string;
  tasting_notes_vi: string;
  tasting_notes_en: string;
  spec_note_vi: string;
  spec_note_en: string;
  origin_region: string;
  processing_method: string;
  image_key: string;
  gallery_images: Array<{
    imageKey: string;
    captionVi: string;
    captionEn: string;
    angleId?: string;
    angleBadgeVi?: string;
    angleBadgeEn?: string;
    imageClass?: string;
  }>;
  featured: number;
  variants: [NutsVariantSeed, NutsVariantSeed];
}

const VND_PER_USD = 25000;

function toUsd(vnd: number): number {
  return Math.round((vnd / VND_PER_USD) * 100) / 100;
}

function buildEan13(seq: number): string {
  const mappedSeq = 300 + Math.max(1, Math.min(199, seq));
  const base12 = `893531280${String(mappedSeq).padStart(3, '0')}`;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(base12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${base12}${check}`;
}

function bagVariant(
  baseSku: string,
  weightG: number,
  priceVnd: number,
  stock: number,
  shellNoteVi?: string,
  shellNoteEn?: string
): NutsVariantSeed {
  return {
    sku: `${baseSku}-${weightG}G`,
    label: `Túi ${weightG} g`,
    labelEn: `${weightG} g Bag`,
    weightG,
    priceVnd,
    priceUsd: toUsd(priceVnd),
    stock,
    lowStockThreshold: Math.max(5, Math.round(stock * 0.25)),
    status: 'active',
    ...(shellNoteVi ? { shellNoteVi } : {}),
    ...(shellNoteEn ? { shellNoteEn } : {}),
  };
}

function buildAccurateProductAngles(
  heroKey: string,
  nameVi: string,
  nameEn: string,
  options?: {
    macroClass?: string;
    macroCaptionVi?: string;
    macroCaptionEn?: string;
    detailClass?: string;
    detailBadgeVi?: string;
    detailBadgeEn?: string;
    detailCaptionVi?: string;
    detailCaptionEn?: string;
    pairingKey?: string;
    pairingBadgeVi?: string;
    pairingBadgeEn?: string;
    pairingCaptionVi?: string;
    pairingCaptionEn?: string;
  }
): NutsProductSeed['gallery_images'] {
  return [
    {
      imageKey: heroKey,
      angleId: 'macro-texture',
      angleBadgeVi: 'Cận cảnh',
      angleBadgeEn: 'Macro',
      imageClass: options?.macroClass || 'scale-[1.48] origin-[42%_70%]',
      captionVi: options?.macroCaptionVi || `${nameVi} — Cận cảnh kết cấu hạt & màu rang thật tự nhiên`,
      captionEn: options?.macroCaptionEn || `${nameEn} — Macro close-up of real roasted texture & natural finish`,
    },
    {
      imageKey: heroKey,
      angleId: 'detail-45',
      angleBadgeVi: options?.detailBadgeVi || 'Chi tiết 45°',
      angleBadgeEn: options?.detailBadgeEn || '45° Detail',
      imageClass: options?.detailClass || 'scale-[1.34] origin-[76%_36%]',
      captionVi: options?.detailCaptionVi || `${nameVi} — Góc chi tiết quy cách đóng gói túi zip kín khí giữ giòn`,
      captionEn: options?.detailCaptionEn || `${nameEn} — Detail view of airtight zip pouch preserving fresh crunch`,
    },
    {
      imageKey: options?.pairingKey || 'nuts_cafe_pairing_flight_roar',
      angleId: 'pairing',
      angleBadgeVi: options?.pairingBadgeVi || 'Thưởng vị',
      angleBadgeEn: options?.pairingBadgeEn || 'Pairing',
      captionVi:
        options?.pairingCaptionVi ||
        `${nameVi} — Góc thưởng thức thực tế trên khay kết hợp Cà phê Phin & Espresso ROAR`,
      captionEn:
        options?.pairingCaptionEn ||
        `${nameEn} — Real-life café serving paired with ROAR Vietnamese Phin & Espresso`,
    },
  ];
}

export const NUTS_SNACKS_PRIORITY_ORDER: Record<string, number> = {
  'ROAR-HT-DM': 1,
  'ROAR-HT-DN': 2,
  'ROAR-HT-MV23': 3,
  'ROAR-HT-MX5': 4,
};

export const NUTS_SNACKS_CACAO_PRODUCTS: NutsProductSeed[] = [
  {
    priority: 1,
    slug: 'dieu-rang-muoi-vo-lua',
    sku: 'ROAR-HT-DM',
    barcode: buildEan13(8101),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Điều rang muối vỏ lụa',
    name_en: 'Salted Skin-on Cashews',
    subtitle_vi: 'Còn vỏ lụa · Điều Bình Phước cỡ đại W240 rang củi muối biển giòn rụm, béo bùi đậm đà',
    subtitle_en: 'Skin-on · Binh Phuoc W240 whole cashews fire-roasted with sea salt for crisp crunch',
    description_vi:
      'Hạt điều Bình Phước tuyển chọn hạt nguyên cỡ lớn còn nguyên lớp vỏ lụa tự nhiên giúp bảo vệ nhân khỏi cháy sém và giữ trọn vị béo ngậy bên trong. Rang khô cùng muối biển tinh khiết không dầu chiên, cực kỳ bắt vị khi thưởng thức cùng cà phê Phin sữa đá hoặc Espresso ROAR.',
    description_en:
      'Selected large whole Binh Phuoc cashews roasted dry with pure sea salt while retaining their protective natural skin. Crisp, buttery, and free from frying oil—an iconic savory-creamy pairing for Vietnamese Phin coffee or ROAR Espresso.',
    tasting_notes_vi: 'Giòn rụm · Béo bùi tự nhiên · Mặn thanh muối biển · Hậu ngọt hạt điều',
    tasting_notes_en: 'Crisp crunch · Buttery richness · Clean sea-salt finish · Sweet cashew aftertaste',
    spec_note_vi: 'Còn vỏ lụa',
    spec_note_en: 'Skin-on',
    origin_region: 'Bình Phước & Tây Nguyên, Việt Nam',
    processing_method: 'Dry Fire-Roasted · Sea Salt · Skin-on',
    image_key: 'nuts_cashew_salted_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_cashew_salted_roar',
      'Điều rang muối vỏ lụa ROAR',
      'ROAR Salted Skin-on Cashews',
      {
        macroClass: 'scale-[1.50] origin-[36%_72%]',
        macroCaptionVi: 'Cận cảnh hạt điều W240 còn nguyên vỏ lụa rang củi muối biển giòn rụm',
        macroCaptionEn: 'Macro close-up of fire-roasted W240 skin-on cashews with sea salt',
        detailClass: 'scale-[1.34] origin-[72%_38%]',
      }
    ),
    featured: 1,
    variants: [
      bagVariant('ROAR-HT-DM', 250, 105000, 36, 'Còn vỏ lụa', 'Skin-on'),
      bagVariant('ROAR-HT-DM', 500, 185000, 24, 'Còn vỏ lụa', 'Skin-on'),
    ],
  },
  {
    priority: 2,
    slug: 'dieu-nguyen-vi-tach-vo',
    sku: 'ROAR-HT-DN',
    barcode: buildEan13(8102),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Điều nguyên vị tách vỏ',
    name_en: 'Plain Cashew Kernels',
    subtitle_vi: '100% nhân · Điều nguyên hạt tách sạch vỏ lụa, sấy mộc không muối giữ vị ngọt thanh tinh khiết',
    subtitle_en: '100% kernels · Peeled whole cashews dry-roasted unsalted for clean natural sweetness',
    description_vi:
      '100% nhân điều trắng nguyên hạt đã tách sạch vỏ lụa, sấy mộc ở nhiệt độ kiểm soát không muối và không dầu. Phù hợp tuyệt đối cho chế độ Eat Clean, làm sữa hạt tại nhà, ăn vặt văn phòng hoặc nhâm nhi cùng Arabica Pour-Over và Cold Brew.',
    description_en:
      '100% peeled whole cashew kernels dry-roasted without salt or oil to preserve delicate creamy sweetness. Ideal for clean eating, homemade cashew milk, mindful office snacking, or pairing with bright Arabica Pour-Over.',
    tasting_notes_vi: 'Ngọt thanh nguyên bản · Béo mịn không ngấy · Giòn xốp sạch vị',
    tasting_notes_en: 'Pure sweet finish · Clean creamy body · Crisp unsalted crunch',
    spec_note_vi: '100% nhân',
    spec_note_en: '100% kernels',
    origin_region: 'Bình Phước, Việt Nam',
    processing_method: 'Dry-Roasted Unsalted · Peeled Whole',
    image_key: 'nuts_cashew_salted_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_cashew_salted_roar',
      'Điều nguyên vị tách vỏ ROAR',
      'ROAR Plain Cashew Kernels',
      {
        macroClass: 'scale-[1.52] origin-[62%_74%]',
        macroCaptionVi: 'Cận cảnh 100% nhân điều trắng nguyên hạt sấy mộc không muối',
        macroCaptionEn: 'Macro close-up of 100% peeled unsalted dry-roasted cashew kernels',
        detailClass: 'scale-[1.34] origin-[28%_38%]',
      }
    ),
    featured: 1,
    variants: [
      bagVariant('ROAR-HT-DN', 250, 109000, 32, '100% nhân', '100% kernels'),
      bagVariant('ROAR-HT-DN', 500, 199000, 20, '100% nhân', '100% kernels'),
    ],
  },
  {
    priority: 3,
    slug: 'mac-ca-nut-vo-size-23-26',
    sku: 'ROAR-HT-MV23',
    barcode: buildEan13(8103),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Mắc ca nứt vỏ size 23–26',
    name_en: 'Cracked In-shell Macadamias, Size 23–26',
    subtitle_vi: 'Khối lượng gồm vỏ · Mắc ca Tây Nguyên cưa nứt tự nhiên kèm dụng cụ tách vỏ, béo bơ tan trong miệng',
    subtitle_en: 'Weight includes shell · Central Highlands laser-cracked macadamias (23–26mm) with shell key',
    description_vi:
      'Mắc ca Đắk Lắk – Lâm Đồng sàng size chuẩn 23–26 mm, sấy lạnh giữ ẩm thấp để nhân trắng sữa giòn rụm và dậy hương bơ sữa đặc trưng. Mỗi túi kèm dụng cụ tách vỏ inox gọn gàng, minh bạch quy cách khối lượng gồm vỏ.',
    description_en:
      'Central Highlands macadamias graded 23–26 mm, gently dried and precision-cracked for effortless opening with the included stainless-steel opener. Creamy, buttery, and transparently labeled with in-shell weight.',
    tasting_notes_vi: 'Béo bơ sữa · Thơm vani tự nhiên · Giòn tan · Không dầu hồi',
    tasting_notes_en: 'Buttery milk richness · Natural vanilla aroma · Crisp snap · Fresh roast',
    spec_note_vi: 'Khối lượng gồm vỏ',
    spec_note_en: 'Weight includes shell',
    origin_region: 'Đắk Lắk & Lâm Đồng, Việt Nam',
    processing_method: 'Low-Temp Dried · Precision Cracked · In-shell',
    image_key: 'nuts_macadamia_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_macadamia_roar',
      'Mắc ca nứt vỏ size 23–26 ROAR',
      'ROAR Cracked In-shell Macadamias 23–26',
      {
        macroClass: 'scale-[1.50] origin-[40%_72%]',
        macroCaptionVi: 'Cận cảnh vết cưa nứt vỏ tự nhiên & nhân mắc ca trắng sữa size 23–26',
        macroCaptionEn: 'Macro close-up of precision-cracked shell & ivory 23–26 macadamia kernel',
        detailClass: 'scale-[1.34] origin-[72%_36%]',
      }
    ),
    featured: 1,
    variants: [
      bagVariant('ROAR-HT-MV23', 250, 79000, 28, 'Khối lượng gồm vỏ', 'Weight includes shell'),
      bagVariant('ROAR-HT-MV23', 500, 149000, 18, 'Khối lượng gồm vỏ', 'Weight includes shell'),
    ],
  },
  {
    priority: 4,
    slug: 'hat-hon-hop-5-loai',
    sku: 'ROAR-HT-MX5',
    barcode: buildEan13(8104),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Hạt hỗn hợp 5 loại',
    name_en: 'Five-Nut & Seed Mix',
    subtitle_vi: 'Sấy mộc 5 hạt · Điều, Hạnh nhân, Mắc ca, Óc chó vàng & Nhân bí xanh cân bằng dinh dưỡng mỗi ngày',
    subtitle_en: '5-nut dry roast · Cashews, almonds, macadamias, golden walnuts & pumpkin seeds',
    description_vi:
      'Công thức phối trộn 5 loại nhân hạt cao cấp hoàn toàn tách vỏ và sấy mộc không muối: Điều nguyên vị, Hạnh nhân, Nhân mắc ca, Nhân óc chó vàng và Nhân bí xanh. Mở túi ăn ngay, cung cấp Omega-3, đạm thực vật và năng lượng sạch bền bỉ suốt ngày làm việc.',
    description_en:
      'A ready-to-eat unsalted blend of five whole shelled nuts and seeds: cashews, almonds, macadamia kernels, golden walnuts, and emerald pumpkin seeds. Delivers balanced plant protein, Omega-3s, and clean daily energy.',
    tasting_notes_vi: 'Đa tầng độ giòn · Béo bùi hòa quyện · Không muối không đường',
    tasting_notes_en: 'Multi-layered crunch · Balanced nutty richness · Unsalted & clean',
    spec_note_vi: 'Sấy mộc 5 hạt',
    spec_note_en: 'Dry-roasted 5-nut mix',
    origin_region: 'Việt Nam & Tuyển chọn nhập khẩu',
    processing_method: 'Dry-Roasted Unsalted · 100% Shelled Mix',
    image_key: 'nuts_pistachio_pumpkin_mix_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_pistachio_pumpkin_mix_roar',
      'Hạt hỗn hợp 5 loại ROAR',
      'ROAR Five-Nut & Seed Mix',
      {
        macroClass: 'scale-[1.50] origin-[50%_72%]',
        macroCaptionVi: 'Cận cảnh 5 loại nhân hạt sấy mộc: Điều, Hạnh nhân, Mắc ca, Óc chó & Bí xanh',
        macroCaptionEn: 'Macro close-up of five dry-roasted kernels: cashew, almond, macadamia, walnut & pepita',
        detailClass: 'scale-[1.34] origin-[28%_38%]',
      }
    ),
    featured: 1,
    variants: [
      bagVariant('ROAR-HT-MX5', 250, 119000, 30, 'Sấy mộc 5 hạt', 'Dry-roasted 5-nut mix'),
      bagVariant('ROAR-HT-MX5', 500, 219000, 22, 'Sấy mộc 5 hạt', 'Dry-roasted 5-nut mix'),
    ],
  },
  {
    priority: 5,
    slug: 'dieu-nhan-be-nguyen-vi',
    sku: 'ROAR-HT-DB',
    barcode: buildEan13(8105),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Điều nhân bể nguyên vị',
    name_en: 'Plain Cashew Pieces',
    subtitle_vi: '100% nhân · Nhân điều tách đôi & mảnh lớn sấy mộc, giải pháp tiết kiệm cho sữa hạt & làm bánh',
    subtitle_en: '100% kernels · Dry-roasted unsalted cashew splits & pieces for plant milk & baking',
    description_vi:
      'Tuyển chọn từ cùng lô điều Bình Phước sạch thơm như dòng nguyên hạt, Điều nhân bể tách đôi và mảnh lớn có cùng giá trị dinh dưỡng và độ béo ngọt nhưng tối ưu chi phí cho nhu cầu nấu sữa hạt, làm sốt hạt điều, granola hoặc trộn salad hằng ngày.',
    description_en:
      'Harvested from the same clean Binh Phuoc lots as our whole cashews, these unsalted dry-roasted splits and large pieces offer identical rich flavor at smart value for daily cashew milk, sauces, baking, and smoothies.',
    tasting_notes_vi: 'Ngọt béo thanh · Sạch vỏ lụa · Dễ xay mịn khi nấu sữa hạt',
    tasting_notes_en: 'Sweet creamy body · Cleanly peeled · Blends silky-smooth for nut milk',
    spec_note_vi: '100% nhân',
    spec_note_en: '100% kernels',
    origin_region: 'Bình Phước, Việt Nam',
    processing_method: 'Dry-Roasted Unsalted · Splits & Pieces',
    image_key: 'nuts_cashew_salted_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_cashew_salted_roar',
      'Điều nhân bể nguyên vị ROAR',
      'ROAR Plain Cashew Pieces',
      {
        macroClass: 'scale-[1.52] origin-[58%_76%]',
        macroCaptionVi: 'Cận cảnh nhân điều tách đôi sạch vỏ lụa — Dễ xay mịn làm sữa hạt & nướng bánh',
        macroCaptionEn: 'Macro close-up of cleanly peeled cashew splits ideal for plant milk & baking',
        detailClass: 'scale-[1.34] origin-[32%_40%]',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-DB', 250, 79000, 24, '100% nhân', '100% kernels'),
      bagVariant('ROAR-HT-DB', 500, 139000, 16, '100% nhân', '100% kernels'),
    ],
  },
  {
    priority: 6,
    slug: 'mac-ca-nut-vo-size-28-32',
    sku: 'ROAR-HT-MV28',
    barcode: buildEan13(8106),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Mắc ca nứt vỏ size 28–32',
    name_en: 'Cracked In-shell Macadamias, Size 28–32',
    subtitle_vi: 'Khối lượng gồm vỏ · Mắc ca cỡ đại VIP 28–32 mm nhân tròn dày, quà biếu & tiếp khách sang trọng',
    subtitle_en: 'Weight includes shell · Jumbo 28–32mm VIP cracked macadamias with thick creamy kernels',
    description_vi:
      'Phiên bản cỡ đại tuyển lựa khắt khe đường kính 28–32 mm chiếm tỷ lệ nhỏ trong mỗi vụ mùa cao nguyên. Nhân to tròn, dày thịt, hàm lượng dầu béo tự nhiên cao, đi kèm dụng cụ tách vỏ tiện lợi và minh bạch khối lượng gồm vỏ.',
    description_en:
      'Scarce jumbo-grade 28–32 mm highland macadamias representing only a small tier of each harvest. Extra-plump, deeply buttery kernels paired with a shell opener—ideal for executive hosting and gifting.',
    tasting_notes_vi: 'Nhân đại dày thịt · Béo kem đậm đà · Thơm bơ nướng dịu',
    tasting_notes_en: 'Jumbo plump kernel · Intense creaminess · Gentle roasted-butter nose',
    spec_note_vi: 'Khối lượng gồm vỏ',
    spec_note_en: 'Weight includes shell',
    origin_region: 'Đắk Lắk & Lâm Đồng, Việt Nam',
    processing_method: 'Low-Temp Dried · Jumbo 28–32mm · In-shell',
    image_key: 'nuts_macadamia_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_macadamia_roar',
      'Mắc ca nứt vỏ size 28–32 ROAR',
      'ROAR Jumbo In-shell Macadamias 28–32',
      {
        macroClass: 'scale-[1.52] origin-[46%_74%]',
        macroCaptionVi: 'Cận cảnh mắc ca cỡ đại VIP 28–32 mm vỏ nâu bóng, nhân tròn dày thịt',
        macroCaptionEn: 'Macro close-up of jumbo VIP 28–32 mm cracked in-shell macadamias',
        detailClass: 'scale-[1.34] origin-[74%_40%]',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-MV28', 250, 99000, 18, 'Khối lượng gồm vỏ', 'Weight includes shell'),
      bagVariant('ROAR-HT-MV28', 500, 179000, 14, 'Khối lượng gồm vỏ', 'Weight includes shell'),
    ],
  },
  {
    priority: 7,
    slug: 'nhan-mac-ca-size-23-26',
    sku: 'ROAR-HT-MN23',
    barcode: buildEan13(8107),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Nhân mắc ca size 23–26',
    name_en: 'Macadamia Kernels, Size 23–26',
    subtitle_vi: '100% nhân tách vỏ · Sẵn sàng thưởng thức ngay, trắng sữa giòn béo không cần tách vỏ',
    subtitle_en: '100% shelled kernels · Ready-to-eat creamy ivory macadamias with zero shell waste',
    description_vi:
      '100% nhân mắc ca nguyên hạt size 23–26 đã tách vỏ sạch sẽ và sấy chín tới giữ màu trắng ngà đẹp mắt. Không còn thao tác tách vỏ, lý tưởng để dùng ngay tại bàn làm việc, rắc lên sữa chua Hy Lạp hoặc kết hợp cùng Espresso buổi sáng.',
    description_en:
      '100% shelled whole macadamia kernels (23–26 mm grade) gently roasted to an ivory-cream finish. Effortless desk snacking, yogurt topping, or silky pairing alongside morning espresso.',
    tasting_notes_vi: '100% nhân sạch · Béo tan đầu lưỡi · Giòn xốp thanh nhẹ',
    tasting_notes_en: '100% clean kernel · Melt-in-mouth butteriness · Delicate crispness',
    spec_note_vi: '100% nhân tách vỏ',
    spec_note_en: '100% shelled kernels',
    origin_region: 'Đắk Lắk & Lâm Đồng, Việt Nam',
    processing_method: 'Shelled Whole Kernels · Gently Dry-Roasted',
    image_key: 'nuts_macadamia_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_macadamia_roar',
      'Nhân mắc ca size 23–26 ROAR',
      'ROAR Shelled Macadamia Kernels 23–26',
      {
        macroClass: 'scale-[1.54] origin-[62%_74%]',
        macroCaptionVi: 'Cận cảnh 100% nhân mắc ca tách vỏ trắng ngà, giòn béo ăn liền',
        macroCaptionEn: 'Macro close-up of 100% shelled ivory macadamia kernels ready to eat',
        detailClass: 'scale-[1.34] origin-[30%_40%]',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-MN23', 150, 109000, 22, '100% nhân tách vỏ', '100% shelled kernels'),
      bagVariant('ROAR-HT-MN23', 300, 199000, 14, '100% nhân tách vỏ', '100% shelled kernels'),
    ],
  },
  {
    priority: 8,
    slug: 'nhan-mac-ca-size-28-32',
    sku: 'ROAR-HT-MN28',
    barcode: buildEan13(8108),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Nhân mắc ca size 28–32',
    name_en: 'Macadamia Kernels, Size 28–32',
    subtitle_vi: '100% nhân cỡ đại · Tuyển chọn hạt nguyên tròn mẩy thượng hạng, béo ngậy chuẩn Reserve',
    subtitle_en: '100% jumbo kernels · Reserve-tier whole shelled macadamias with velvety richness',
    description_vi:
      'Dòng nhân mắc ca thượng hạng kích thước cỡ đại 28–32 mm, tuyển lọc thủ công từng nhân nguyên vẹn tròn đầy. Độ béo kem dày và hậu vị ngọt thanh sang trọng, xứng tầm món nhâm nhi cùng Signature Reserve hoặc làm quà tặng sức khỏe cao cấp.',
    description_en:
      'Hand-selected jumbo 28–32 mm whole macadamia kernels offering Reserve-tier velvet richness and clean sweet length. Crafted for discerning palates, keto nutrition, and luxury wellness gifting.',
    tasting_notes_vi: 'Nhân tròn thượng hạng · Béo mịn như bơ tươi · Hậu ngọt kéo dài',
    tasting_notes_en: 'Jumbo whole perfection · Fresh-butter silkiness · Lingering sweet finish',
    spec_note_vi: '100% nhân cỡ đại',
    spec_note_en: '100% jumbo kernels',
    origin_region: 'Đắk Lắk & Lâm Đồng, Việt Nam',
    processing_method: 'Reserve Jumbo Shelled · Low-Temp Roasted',
    image_key: 'nuts_macadamia_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_macadamia_roar',
      'Nhân mắc ca size 28–32 ROAR',
      'ROAR Jumbo Macadamia Kernels 28–32',
      {
        macroClass: 'scale-[1.54] origin-[56%_72%]',
        macroCaptionVi: 'Cận cảnh nhân mắc ca cỡ đại 28–32 mm tròn mẩy chuẩn Reserve',
        macroCaptionEn: 'Macro close-up of Reserve-grade jumbo 28–32 mm shelled macadamia kernels',
        detailClass: 'scale-[1.34] origin-[70%_38%]',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-MN28', 150, 129000, 18, '100% nhân cỡ đại', '100% jumbo kernels'),
      bagVariant('ROAR-HT-MN28', 300, 239000, 12, '100% nhân cỡ đại', '100% jumbo kernels'),
    ],
  },
  {
    priority: 9,
    slug: 'hanh-nhan-say-moc-tach-vo',
    sku: 'ROAR-HT-HS',
    barcode: buildEan13(8109),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Hạnh nhân sấy mộc tách vỏ',
    name_en: 'Plain Dried Almond Kernels',
    subtitle_vi: '100% nhân sấy mộc · Hạnh nhân California hạt đều giòn thơm, giàu Vitamin E & chất xơ',
    subtitle_en: '100% dry-roasted kernels · Uniform California almonds rich in Vitamin E & fiber',
    description_vi:
      'Hạnh nhân nhân nguyên tách vỏ sấy mộc không tẩm gia vị, giữ trọn lớp áo nâu giàu chất chống oxy hóa và độ giòn đanh tự nhiên. Nguồn Vitamin E, Magie và chất xơ lý tưởng cho người tập luyện, nấu sữa hạnh nhân hoặc thưởng thức cùng Latte & Pour-Over.',
    description_en:
      'Whole California almond kernels dry-roasted plain with zero added salt or oil. Packed with Vitamin E, magnesium, and crisp natural sweetness—perfect for fitness snacking, almond milk, and coffee pairing.',
    tasting_notes_vi: 'Giòn đanh · Thơm mùi gỗ nướng nhẹ · Bùi ngọt sạch vị',
    tasting_notes_en: 'Firm crunch · Subtle toasted aroma · Clean nutty sweetness',
    spec_note_vi: '100% nhân sấy mộc',
    spec_note_en: '100% plain kernels',
    origin_region: 'California, Hoa Kỳ (Đóng gói tại Việt Nam)',
    processing_method: 'Dry-Roasted Unsalted · Whole Kernels',
    image_key: 'nuts_almonds_real',
    gallery_images: buildAccurateProductAngles(
      'nuts_almonds_real',
      'Hạnh nhân sấy mộc tách vỏ ROAR',
      'ROAR Plain Dried Almond Kernels',
      {
        macroClass: 'scale-[1.56] origin-[24%_58%]',
        macroCaptionVi: 'Cận cảnh 100% nhân hạnh nhân California sấy mộc không muối, giữ trọn lớp áo giàu Vitamin E',
        macroCaptionEn: 'Macro close-up of 100% dry-roasted California almond kernels with natural brown skin',
        detailClass: 'scale-[1.38] origin-[16%_80%]',
        detailBadgeVi: 'Góc cận hạt',
        detailBadgeEn: 'Kernel View',
        detailCaptionVi: 'Hạt hạnh nhân nguyên vẹn, giòn đanh tự nhiên không tẩm dầu hay gia vị',
        detailCaptionEn: 'Whole crisp almonds dry-roasted cleanly without frying oil or seasoning',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-HS', 250, 109000, 30, '100% nhân sấy mộc', '100% plain kernels'),
      bagVariant('ROAR-HT-HS', 500, 199000, 20, '100% nhân sấy mộc', '100% plain kernels'),
    ],
  },
  {
    priority: 10,
    slug: 'hanh-nhan-rang-bo-con-vo',
    sku: 'ROAR-HT-HB',
    barcode: buildEan13(8110),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Hạnh nhân rang bơ còn vỏ',
    name_en: 'Butter-Roasted In-shell Almonds',
    subtitle_vi: 'Khối lượng gồm vỏ · Vỏ mỏng dễ bóc bằng tay, thơm lừng bơ sữa quyến rũ khó cưỡng',
    subtitle_en: 'Weight includes shell · Thin paper-shell almonds roasted with fragrant creamy butter',
    description_vi:
      'Hạnh nhân vỏ giấy mỏng tự nhiên chỉ cần bóp nhẹ bằng tay là tách vỏ dễ dàng. Rang thấm hương bơ thơm béo dịu ngọt, cực kỳ bắt miệng trong những buổi tụ họp bạn bè, tiệc trà chiều hay nhâm nhi bên ly cà phê sữa đá ROAR.',
    description_en:
      'Thin paper-shell almonds easy to crack by hand, gently roasted with lightly sweet fragrant butter. A crowd-pleasing café snack that complements iced milk coffee and afternoon tea gatherings.',
    tasting_notes_vi: 'Thơm bơ sữa nức mũi · Ngọt mặn hài hòa · Giòn thơm vỏ mỏng',
    tasting_notes_en: 'Fragrant sweet butter · Balanced savory-sweet · Easy-crack paper shell',
    spec_note_vi: 'Khối lượng gồm vỏ',
    spec_note_en: 'Weight includes shell',
    origin_region: 'California, Hoa Kỳ (Rang đóng gói tại Việt Nam)',
    processing_method: 'Butter-Roasted · Thin Paper-Shell',
    image_key: 'nuts_almonds_real',
    gallery_images: buildAccurateProductAngles(
      'nuts_almonds_real',
      'Hạnh nhân rang bơ còn vỏ ROAR',
      'ROAR Butter-Roasted In-shell Almonds',
      {
        macroClass: 'scale-[1.56] origin-[52%_58%]',
        macroCaptionVi: 'Cận cảnh hạnh nhân rang bơ còn vỏ mỏng vàng ươm thơm béo tự nhiên',
        macroCaptionEn: 'Macro close-up of golden butter-roasted thin-shell almonds',
        detailClass: 'scale-[1.54] origin-[72%_82%]',
        detailBadgeVi: 'Vỏ tách tay',
        detailBadgeEn: 'Paper Shell',
        detailCaptionVi: 'Chi tiết lớp vỏ giấy mỏng nứt nhẹ dễ bóc bằng tay — Nhân giòn thấm bơ',
        detailCaptionEn: 'Close detail of easy-crack paper shells revealing crisp butter-roasted kernels',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-HB', 250, 75000, 28, 'Khối lượng gồm vỏ', 'Weight includes shell'),
      bagVariant('ROAR-HT-HB', 500, 135000, 18, 'Khối lượng gồm vỏ', 'Weight includes shell'),
    ],
  },
  {
    priority: 11,
    slug: 'nhan-oc-cho-vang',
    sku: 'ROAR-HT-ONV',
    barcode: buildEan13(8111),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Nhân óc chó vàng',
    name_en: 'Golden Walnut Kernels',
    subtitle_vi: '100% nhân · Nhân óc chó vàng tách sạch vỏ, giàu Omega-3 ALA cho trí não & tim mạch',
    subtitle_en: '100% kernels · Clean golden walnut halves rich in plant Omega-3 ALA',
    description_vi:
      '100% nhân óc chó vàng tuyển chọn hạt cánh bướm đẹp mắt, sấy nhẹ giữ trọn hàm lượng axit béo Omega-3 ALA thực vật dồi dào. Vị bùi béo thanh nhẹ, hơi chát dịu tự nhiên từ lớp màng giàu polyphenol — tuyệt vời cho bữa sáng granola, mẹ bầu và dân văn phòng.',
    description_en:
      '100% golden walnut butterfly halves lightly dried to preserve high plant-based Omega-3 ALA and polyphenol-rich skins. Earthy, creamy, and ready for breakfast bowls, baking, or smart workday snacking.',
    tasting_notes_vi: 'Bùi béo đặc trưng · Chát nhẹ giàu polyphenol · Không dầu hôi',
    tasting_notes_en: 'Classic nutty earthiness · Light polyphenol tannin · Crisp fresh finish',
    spec_note_vi: '100% nhân',
    spec_note_en: '100% kernels',
    origin_region: 'California, Hoa Kỳ (Đóng gói tại Việt Nam)',
    processing_method: 'Low-Temp Dried · Shelled Golden Halves',
    image_key: 'nuts_walnuts_real',
    gallery_images: buildAccurateProductAngles(
      'nuts_walnuts_real',
      'Nhân óc chó vàng ROAR',
      'ROAR Golden Walnut Kernels',
      {
        macroClass: 'scale-[1.60] origin-[22%_82%]',
        macroCaptionVi: 'Cận cảnh nhân óc chó vàng cánh bướm giàu Omega-3 ALA tự nhiên',
        macroCaptionEn: 'Macro close-up of golden walnut butterfly halves rich in Omega-3 ALA',
        detailClass: 'scale-[1.48] origin-[78%_74%]',
        detailBadgeVi: 'Góc đĩa hạt',
        detailBadgeEn: 'Serving Dish',
        detailCaptionVi: 'Nhân óc chó vàng tuyển chọn đều hạt, bùi béo sạch vị không hôi dầu',
        detailCaptionEn: 'Uniform golden walnut halves with crisp fresh texture on stoneware dish',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-ONV', 250, 95000, 26, '100% nhân', '100% kernels'),
      bagVariant('ROAR-HT-ONV', 500, 169000, 16, '100% nhân', '100% kernels'),
    ],
  },
  {
    priority: 12,
    slug: 'nhan-oc-cho-do',
    sku: 'ROAR-HT-OND',
    barcode: buildEan13(8112),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Nhân óc chó đỏ',
    name_en: 'Red Walnut Kernels',
    subtitle_vi: '100% nhân đỏ ruby · Giống óc chó đỏ quý hiếm vị béo ngọt êm dịu, ít chát hơn óc chó vàng',
    subtitle_en: '100% ruby-red kernels · Rare red-skin walnuts with milder, creamier sweetness',
    description_vi:
      'Nhân óc chó đỏ sở hữu lớp vỏ lụa màu đỏ ruby tự nhiên giàu chất chống oxy hóa anthocyanin. So với óc chó vàng, óc chó đỏ có độ béo bơ mềm mịn hơn và vị chát nhẹ hơn rõ rệt, rất dễ ăn đối với trẻ nhỏ, mẹ bầu và người mới bắt đầu ăn hạt dinh dưỡng.',
    description_en:
      'Naturally ruby-skinned red walnut kernels rich in antioxidants and Omega-3s. Noticeably smoother, sweeter, and less astringent than golden walnuts—loved by expectant mothers, kids, and specialty nut connoisseurs.',
    tasting_notes_vi: 'Béo mượt ít chát · Hậu ngọt êm · Giàu chất chống oxy hóa đỏ ruby',
    tasting_notes_en: 'Silky mild creaminess · Low bitterness · Antioxidant-rich ruby skin',
    spec_note_vi: '100% nhân đỏ ruby',
    spec_note_en: '100% ruby-red kernels',
    origin_region: 'California, Hoa Kỳ (Đóng gói tại Việt Nam)',
    processing_method: 'Low-Temp Dried · Rare Red Walnut Kernels',
    image_key: 'nuts_walnuts_real',
    gallery_images: buildAccurateProductAngles(
      'nuts_walnuts_real',
      'Nhân óc chó đỏ ROAR',
      'ROAR Red Walnut Kernels',
      {
        macroClass: 'scale-[1.62] origin-[46%_84%]',
        macroCaptionVi: 'Cận cảnh nhân óc chó đỏ sắc ruby tự nhiên giàu chất chống oxy hóa anthocyanin',
        macroCaptionEn: 'Macro close-up of natural ruby-red walnut kernels rich in antioxidants',
        detailClass: 'scale-[1.50] origin-[82%_76%]',
        detailBadgeVi: 'Góc đĩa hạt',
        detailBadgeEn: 'Serving Dish',
        detailCaptionVi: 'Nhân óc chó đỏ mềm béo ít chát — Thưởng thức trực tiếp hoặc trộn Granola',
        detailCaptionEn: 'Mild, creamy ruby-red walnut kernels served in speckled ceramic dish',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-OND', 250, 119000, 24, '100% nhân đỏ ruby', '100% ruby-red kernels'),
      bagVariant('ROAR-HT-OND', 500, 219000, 14, '100% nhân đỏ ruby', '100% ruby-red kernels'),
    ],
  },
  {
    priority: 13,
    slug: 'oc-cho-vang-nguyen-vo',
    sku: 'ROAR-HT-OVV',
    barcode: buildEan13(8113),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Óc chó vàng nguyên vỏ',
    name_en: 'In-shell Golden Walnuts',
    subtitle_vi: 'Khối lượng gồm vỏ · Giữ nguyên lớp vỏ tự nhiên bảo toàn dầu Omega-3 tươi lâu tối đa',
    subtitle_en: 'Weight includes shell · Whole natural shell locks in maximum Omega-3 freshness',
    description_vi:
      'Óc chó vàng nguyên vỏ giúp ngăn chặn quá trình oxy hóa tự nhiên của dầu Omega-3, giữ nhân bên trong luôn tươi mới và giòn thơm dài lâu. Tách đến đâu ăn đến đó, ghi chú minh bạch khối lượng gồm vỏ.',
    description_en:
      'Whole in-shell golden walnuts naturally shield delicate Omega-3 oils from air exposure for peak freshness. Crack as you enjoy for crisp, aromatic walnut flavor; transparently labeled with in-shell weight.',
    tasting_notes_vi: 'Tươi giòn nguyên bản · Bùi ngậy tự nhiên · Bảo quản dài lâu',
    tasting_notes_en: 'Peak natural freshness · Crisp earthy kernel · Extended shelf life',
    spec_note_vi: 'Khối lượng gồm vỏ',
    spec_note_en: 'Weight includes shell',
    origin_region: 'California, Hoa Kỳ (Đóng gói tại Việt Nam)',
    processing_method: 'Sun-Cured · Natural In-shell Golden',
    image_key: 'nuts_walnuts_real',
    gallery_images: buildAccurateProductAngles(
      'nuts_walnuts_real',
      'Óc chó vàng nguyên vỏ ROAR',
      'ROAR In-shell Golden Walnuts',
      {
        macroClass: 'scale-[1.56] origin-[44%_72%]',
        macroCaptionVi: 'Cận cảnh trái óc chó vàng nguyên vỏ mỏng tự nhiên bảo toàn dầu Omega-3',
        macroCaptionEn: 'Macro close-up of whole natural in-shell golden walnuts locking in Omega-3 oils',
        detailClass: 'scale-[1.56] origin-[18%_82%]',
        detailBadgeVi: 'Sau tách vỏ',
        detailBadgeEn: 'Cracked Open',
        detailCaptionVi: 'Cận cảnh nhân vàng tươi giòn bên trong ngay khi vừa tách vỏ',
        detailCaptionEn: 'Fresh golden walnut kernel revealed straight from the cracked shell',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-OVV', 250, 59000, 25, 'Khối lượng gồm vỏ', 'Weight includes shell'),
      bagVariant('ROAR-HT-OVV', 500, 99000, 15, 'Khối lượng gồm vỏ', 'Weight includes shell'),
    ],
  },
  {
    priority: 14,
    slug: 'oc-cho-do-nguyen-vo',
    sku: 'ROAR-HT-OVD',
    barcode: buildEan13(8114),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Óc chó đỏ nguyên vỏ',
    name_en: 'In-shell Red Walnuts',
    subtitle_vi: 'Khối lượng gồm vỏ · Óc chó đỏ nguyên trái giữ trọn sắc ruby & vị béo êm tự nhiên',
    subtitle_en: 'Weight includes shell · Whole in-shell red walnuts preserving ruby skin & creamy sweetness',
    description_vi:
      'Óc chó đỏ nguyên vỏ được bảo vệ hoàn hảo bởi lớp vỏ cứng mỏng tự nhiên, khi tách ra để lộ nhân màu đỏ ruby đẹp mắt cùng hương vị béo mịn ít chát. Phù hợp mua dự trữ gia đình hoặc làm quà tặng sức khỏe tinh tế.',
    description_en:
      'Whole in-shell red walnuts protecting vibrant ruby-skinned kernels inside. Crack open for gentle, buttery sweetness with minimal astringency—ideal for family pantries and thoughtful wellness gifts.',
    tasting_notes_vi: 'Nhân đỏ ruby tươi · Béo bơ êm nhẹ · Bảo vệ tự nhiên trong vỏ',
    tasting_notes_en: 'Fresh ruby kernel · Gentle buttery cream · Shell-protected freshness',
    spec_note_vi: 'Khối lượng gồm vỏ',
    spec_note_en: 'Weight includes shell',
    origin_region: 'California, Hoa Kỳ (Đóng gói tại Việt Nam)',
    processing_method: 'Sun-Cured · Natural In-shell Red',
    image_key: 'nuts_walnuts_real',
    gallery_images: buildAccurateProductAngles(
      'nuts_walnuts_real',
      'Óc chó đỏ nguyên vỏ ROAR',
      'ROAR In-shell Red Walnuts',
      {
        macroClass: 'scale-[1.60] origin-[52%_72%]',
        macroCaptionVi: 'Cận cảnh trái óc chó đỏ tách nửa để lộ nhân đỏ ruby tươi mẩy bên trong',
        macroCaptionEn: 'Macro close-up of cracked in-shell red walnut exposing plump ruby kernel',
        detailClass: 'scale-[1.50] origin-[84%_72%]',
        detailBadgeVi: 'Nhân & Vỏ',
        detailBadgeEn: 'Kernel & Shell',
        detailCaptionVi: 'Bảo vệ nguyên vỏ tự nhiên giữ trọn độ tươi béo và hương thơm đặc trưng',
        detailCaptionEn: 'Natural shell protection preserving mild buttery freshness',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-OVD', 250, 75000, 22, 'Khối lượng gồm vỏ', 'Weight includes shell'),
      bagVariant('ROAR-HT-OVD', 500, 129000, 14, 'Khối lượng gồm vỏ', 'Weight includes shell'),
    ],
  },
  {
    priority: 15,
    slug: 'nhan-bi-xanh',
    sku: 'ROAR-HT-BX',
    barcode: buildEan13(8115),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Nhân bí xanh',
    name_en: 'Pumpkin Seed Kernels',
    subtitle_vi: '100% nhân xanh ngọc · Sấy giòn không muối, giàu Kẽm, Magie & đạm thực vật dễ hấp thu',
    subtitle_en: '100% jade-green kernels · Crisp unsalted pepitas rich in Zinc, Magnesium & plant protein',
    description_vi:
      'Nhân hạt bí xanh tách vỏ hoàn toàn, hạt dẹt đều màu xanh ngọc bích tự nhiên, sấy chín giòn rụm không muối không dầu. Nguồn Kẽm, Magie và chất đạm thực vật tuyệt vời để ăn trực tiếp, rắc salad, trộn sữa chua hoặc nướng bánh mì nguyên cám.',
    description_en:
      'Hulled jade-green pumpkin seed kernels (pepitas) gently dry-roasted without salt or oil. Packed with zinc, magnesium, and clean plant protein for snacking, salads, yogurt bowls, and artisan baking.',
    tasting_notes_vi: 'Giòn nhẹ vui miệng · Bùi thanh không ngấy · Hậu ngọt thảo mộc nhẹ',
    tasting_notes_en: 'Light crisp crunch · Clean savory-sweet pepita flavor · Zero greasiness',
    spec_note_vi: '100% nhân xanh ngọc',
    spec_note_en: '100% emerald kernels',
    origin_region: 'Vùng nguyên liệu chọn lọc chuẩn xuất khẩu',
    processing_method: 'Dry-Roasted Unsalted · Hulled Pepitas',
    image_key: 'nuts_pistachio_pumpkin_mix_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_pistachio_pumpkin_mix_roar',
      'Nhân bí xanh ROAR',
      'ROAR Pumpkin Seed Kernels',
      {
        macroClass: 'scale-[1.58] origin-[68%_74%]',
        macroCaptionVi: 'Cận cảnh 100% nhân bí xanh ngọc tách vỏ sấy giòn không muối',
        macroCaptionEn: 'Macro close-up of 100% hulled emerald pumpkin seed kernels',
        detailClass: 'scale-[1.36] origin-[32%_40%]',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-BX', 250, 69000, 32, '100% nhân xanh ngọc', '100% emerald kernels'),
      bagVariant('ROAR-HT-BX', 500, 129000, 20, '100% nhân xanh ngọc', '100% emerald kernels'),
    ],
  },
  {
    priority: 16,
    slug: 'hat-de-cuoi-con-vo',
    sku: 'ROAR-HT-DC',
    barcode: buildEan13(8116),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Hạt dẻ cười còn vỏ',
    name_en: 'In-shell Pistachios',
    subtitle_vi: 'Khối lượng gồm vỏ · Dẻ cười Mỹ không tẩy trắng, vỏ màu kem ngà tự nhiên, nhân xanh bùi thơm',
    subtitle_en: 'Weight includes shell · Unbleached natural-shell pistachios with vibrant green kernels',
    description_vi:
      'Hạt dẻ cười cao cấp cam kết 100% không tẩy trắng công nghiệp — giữ nguyên sắc vỏ kem ngà tự nhiên và nhân xanh ngọc giàu Lutein. Rang muối nhẹ chuẩn vị, tỷ lệ hạt mở miệng cao dễ tách, cực kỳ tinh tế cho bàn tiệc và quà biếu.',
    description_en:
      'Premium 100% unbleached pistachios retaining natural ivory shells and vivid green kernels rich in lutein. Lightly sea-salted with high natural split rate for effortless snacking and gifting.',
    tasting_notes_vi: 'Thơm bùi tinh tế · Mặn dịu thanh tao · Không tẩy trắng an toàn',
    tasting_notes_en: 'Fragrant pistachio sweetness · Delicate sea-salt lift · Unbleached purity',
    spec_note_vi: 'Khối lượng gồm vỏ',
    spec_note_en: 'Weight includes shell',
    origin_region: 'California, Hoa Kỳ (Đóng gói tại Việt Nam)',
    processing_method: 'Unbleached Natural Split · Lightly Salted Roast',
    image_key: 'nuts_pistachio_pumpkin_mix_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_pistachio_pumpkin_mix_roar',
      'Hạt dẻ cười còn vỏ ROAR',
      'ROAR In-shell Pistachios',
      {
        macroClass: 'scale-[1.58] origin-[28%_72%]',
        macroCaptionVi: 'Cận cảnh hạt dẻ cười vỏ kem ngà tự nhiên không tẩy trắng, nhân xanh mẩy',
        macroCaptionEn: 'Macro close-up of unbleached natural-shell pistachios with vibrant green kernels',
        detailClass: 'scale-[1.36] origin-[70%_38%]',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-DC', 250, 169000, 24, 'Khối lượng gồm vỏ', 'Weight includes shell'),
      bagVariant('ROAR-HT-DC', 500, 329000, 16, 'Khối lượng gồm vỏ', 'Weight includes shell'),
    ],
  },
  {
    priority: 17,
    slug: 'hat-ko-nia',
    sku: 'ROAR-HT-KN',
    barcode: buildEan13(8117),
    sub_category: 'Hạt',
    sub_category_en: 'Nuts',
    name_vi: 'Hạt Kơ nia',
    name_en: 'Kơ Nia Nuts',
    subtitle_vi: 'Đặc sản Tây Nguyên · Hạt rừng đại ngàn rang thơm giòn bùi lạ miệng, mang đậm dấu ấn bản địa',
    subtitle_en: 'Central Highlands specialty · Wild forest Kơ Nia nuts roasted for rich earthy crunch',
    description_vi:
      'Hạt Kơ nia (cây cầy rừng) là thức quà quý của đại ngàn Tây Nguyên gắn liền với vùng nguyên liệu cà phê ROAR. Từng nhân hạt thu hái tự nhiên, rang chín vàng thơm dậy mùi béo bùi độc đáo giữa vị điều và đậu phộng rừng, kết hợp tuyệt vời cùng Cà phê Phin Đậm Vị.',
    description_en:
      'Wild-harvested Kơ Nia nuts are an authentic treasure of Vietnam’s Central Highlands forests—the very homeland of ROAR Coffee. Roasted to a golden crunch with a distinctive creamy, woodland richness that pairs brilliantly with dark Phin brews.',
    tasting_notes_vi: 'Béo bùi núi rừng · Giòn rụm · Hậu ngọt ấm đậm bản sắc Tây Nguyên',
    tasting_notes_en: 'Wild woodland creaminess · Crisp roast · Warm Central Highlands finish',
    spec_note_vi: 'Đặc sản Tây Nguyên',
    spec_note_en: 'Central Highlands specialty',
    origin_region: 'Gia Lai & Đắk Lắk, Tây Nguyên',
    processing_method: 'Wild-Harvested · Slow Dry-Roasted',
    image_key: 'nuts_pistachio_pumpkin_mix_roar',
    gallery_images: buildAccurateProductAngles(
      'nuts_pistachio_pumpkin_mix_roar',
      'Hạt Kơ nia đặc sản Tây Nguyên ROAR',
      'ROAR Central Highlands Kơ Nia Nuts',
      {
        macroClass: 'scale-[1.52] origin-[48%_74%]',
        macroCaptionVi: 'Cận cảnh hạt Kơ nia rang vàng giòn thơm đặc sản đại ngàn Tây Nguyên',
        macroCaptionEn: 'Macro close-up of slow-roasted Central Highlands wild Kơ Nia nuts',
        detailClass: 'scale-[1.36] origin-[72%_38%]',
        pairingKey: 'origin_central_highlands',
        pairingBadgeVi: 'Đại ngàn',
        pairingBadgeEn: 'Highlands',
        pairingCaptionVi: 'Hạt Kơ nia thu hái từ vùng đại ngàn Tây Nguyên đồng hành cùng cà phê ROAR',
        pairingCaptionEn: 'Wild-harvested from Vietnam’s Central Highlands forests alongside ROAR Coffee',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-HT-KN', 250, 79000, 20, 'Đặc sản Tây Nguyên', 'Central Highlands specialty'),
      bagVariant('ROAR-HT-KN', 500, 149000, 12, 'Đặc sản Tây Nguyên', 'Central Highlands specialty'),
    ],
  },
  {
    priority: 18,
    slug: 'xoai-say-deo',
    sku: 'ROAR-TS-XD',
    barcode: buildEan13(8118),
    sub_category: 'Trái cây sấy',
    sub_category_en: 'Dried Fruit',
    name_vi: 'Xoài sấy dẻo',
    name_en: 'Soft Dried Mango',
    subtitle_vi: 'Sấy dẻo nhiệt thấp · Lát xoài chín cây vàng ươm chua ngọt tự nhiên, dẻo mềm không khô cứng',
    subtitle_en: 'Low-temp soft dried · Golden ripe mango ribbons with tangy-sweet tropical chew',
    description_vi:
      'Tuyển chọn từ những trái xoài chín cây mọng nước, cắt lát dày vừa vặn và sấy lạnh nhiệt thấp để giữ màu vàng hổ phách tự nhiên cùng vị chua thanh – ngọt dịu đặc trưng. Không chất bảo quản, cực kỳ hợp vị khi thưởng thức cùng Cold Brew hoặc trà trái cây.',
    description_en:
      'Crafted from tree-ripened Vietnamese mangoes sliced thick and gently low-temp dried for a tender, chewy bite bursting with natural sweet-tart aroma. A lively companion for iced Cold Brew and afternoon coffee breaks.',
    tasting_notes_vi: 'Dẻo mềm tự nhiên · Chua thanh ngọt dịu · Thơm đậm xoài chín cây',
    tasting_notes_en: 'Tender soft chew · Balanced sweet-tart · Vibrant ripe tropical aroma',
    spec_note_vi: 'Sấy dẻo nhiệt thấp',
    spec_note_en: 'Low-temp soft dried',
    origin_region: 'Đồng bằng sông Cửu Long & Khánh Hòa',
    processing_method: 'Low-Temp Soft Dried · No Preservatives',
    image_key: 'snacks_dried_mango',
    gallery_images: buildAccurateProductAngles(
      'snacks_dried_mango',
      'Xoài sấy dẻo ROAR',
      'ROAR Soft Dried Mango',
      {
        macroClass: 'scale-[1.58] origin-[34%_76%]',
        macroCaptionVi: 'Cận cảnh từng lát xoài chín cây sấy dẻo vàng ươm, giữ trọn thớ trái cây tự nhiên',
        macroCaptionEn: 'Macro close-up of translucent golden soft-dried Vietnamese mango slices',
        detailClass: 'scale-[1.44] origin-[48%_40%]',
        detailBadgeVi: 'Góc chén xoài',
        detailBadgeEn: 'Bowl View',
        detailCaptionVi: 'Lát xoài cắt dày vừa vặn, dẻo mềm không khô cứng & không chất bảo quản',
        detailCaptionEn: 'Thick tender mango ribbons with natural sweet-tart chew and zero preservatives',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-TS-XD', 150, 49000, 25, 'Sấy dẻo nhiệt thấp', 'Low-temp soft dried'),
      bagVariant('ROAR-TS-XD', 500, 139000, 15, 'Sấy dẻo nhiệt thấp', 'Low-temp soft dried'),
    ],
  },
  {
    priority: 19,
    slug: 'nho-vang-say-kho',
    sku: 'ROAR-TS-NV',
    barcode: buildEan13(8119),
    sub_category: 'Trái cây sấy',
    sub_category_en: 'Dried Fruit',
    name_vi: 'Nho vàng sấy khô',
    name_en: 'Golden Raisins',
    subtitle_vi: 'Không hạt · Nho vàng mọng ngọt thanh tự nhiên, ăn trực tiếp hoặc trộn Granola & bánh mì',
    subtitle_en: 'Seedless · Plump sun-kissed golden raisins for direct snacking, granola & baking',
    description_vi:
      'Nho vàng không hạt tuyển chọn quả mọng đều, sấy khô giữ độ dẻo nhẹ và vị ngọt mật ong tự nhiên không gắt cổ. Bổ sung năng lượng nhanh lành mạnh, lý tưởng để trộn cùng Hạt hỗn hợp 5 loại, Granola buổi sáng hoặc làm bánh.',
    description_en:
      'Plump seedless golden raisins gently dried for soft chewiness and natural honeyed fruit sweetness without harshness. Ideal straight from the pouch, tossed with our Five-Nut Mix, or layered over morning granola.',
    tasting_notes_vi: 'Ngọt thanh mật ong · Dẻo mọng không hạt · Chua dịu nhẹ cuối vị',
    tasting_notes_en: 'Honeyed fruit sweetness · Plump seedless chew · Subtle bright finish',
    spec_note_vi: 'Không hạt',
    spec_note_en: 'Seedless',
    origin_region: 'Tuyển chọn nhập khẩu chuẩn sạch',
    processing_method: 'Seedless Sun-Kissed · Gently Dried',
    image_key: 'snacks_golden_raisins',
    gallery_images: buildAccurateProductAngles(
      'snacks_golden_raisins',
      'Nho vàng sấy khô ROAR',
      'ROAR Golden Raisins',
      {
        macroClass: 'scale-[1.60] origin-[62%_60%]',
        macroCaptionVi: 'Cận cảnh quả nho vàng không hạt mọng đều, ánh hổ phách ngọt thanh mật ong',
        macroCaptionEn: 'Macro close-up of plump sun-dried golden amber seedless raisins',
        detailClass: 'scale-[1.54] origin-[40%_82%]',
        detailBadgeVi: 'Góc rải hạt',
        detailBadgeEn: 'Texture View',
        detailCaptionVi: 'Nho vàng dẻo mềm tự nhiên không tẩm đường gắt — Dùng ngay hoặc trộn Granola',
        detailCaptionEn: 'Soft naturally sweet golden raisins ready for snacking or granola bowls',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-TS-NV', 200, 35000, 28, 'Không hạt', 'Seedless'),
      bagVariant('ROAR-TS-NV', 500, 69000, 18, 'Không hạt', 'Seedless'),
    ],
  },
  {
    priority: 20,
    slug: 'granola',
    sku: 'ROAR-GR-GN',
    barcode: buildEan13(8120),
    sub_category: 'Granola & Bánh hạt',
    sub_category_en: 'Granola & Nut Snacks',
    name_vi: 'Granola',
    name_en: 'Granola',
    subtitle_vi: 'Ít ngọt, giàu hạt · Yến mạch nguyên cám nướng mật ong nhẹ cùng điều, hạnh nhân, bí xanh & trái cây',
    subtitle_en: 'Low-sugar, nut-rich · Whole rolled oats baked crisp with honey, nuts, pepitas & fruit',
    description_vi:
      'Granola công thức ít ngọt giàu tỷ lệ hạt nguyên chất (Điều, Hạnh nhân, Óc chó, Nhân bí xanh) kết hợp yến mạch cán dẹt nướng giòn cùng mật ong rừng nhẹ nhàng. Bữa sáng 2 phút chuẩn Eat Clean khi kết hợp sữa chua Hy Lạp, sữa tươi hoặc cà phê buổi sáng.',
    description_en:
      'Low-sugar, nut-forward granola uniting whole rolled oats, cashews, almonds, walnuts, pumpkin seeds, and delicate forest honey baked to golden clusters. A two-minute clean breakfast alongside yogurt and fresh coffee.',
    tasting_notes_vi: 'Giòn thơm yến mạch nướng · Ngọt nhẹ mật ong · Dày vị hạt dinh dưỡng',
    tasting_notes_en: 'Toasted oat clusters · Light honey note · Generous whole-nut crunch',
    spec_note_vi: 'Ít ngọt, giàu hạt',
    spec_note_en: 'Low-sugar, nut-rich',
    origin_region: 'Sản xuất thủ công từng mẻ nhỏ tại Việt Nam',
    processing_method: 'Small-Batch Oven-Baked · Low Sugar',
    image_key: 'snacks_granola_bars',
    gallery_images: buildAccurateProductAngles(
      'snacks_granola_bars',
      'Granola giàu hạt ROAR',
      'ROAR Nut-Rich Granola',
      {
        macroClass: 'scale-[1.60] origin-[28%_58%]',
        macroCaptionVi: 'Cận cảnh tô Granola nướng mật ong giòn rụm ngập tràn Hạnh nhân, Điều & Bí xanh',
        macroCaptionEn: 'Macro close-up of toasted honey oat granola packed with almonds, cashews & pepitas',
        detailClass: 'scale-[1.38] origin-[22%_66%]',
        detailBadgeVi: 'Góc bữa sáng',
        detailBadgeEn: 'Bowl Angle',
        detailCaptionVi: 'Tỷ lệ hạt nguyên chất dồi dào, ít ngọt — Sẵn sàng bữa sáng 2 phút cùng sữa chua',
        detailCaptionEn: 'Generous whole-nut ratio, lightly sweetened — Ready in 2 minutes with yogurt',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-GR-GN', 250, 79000, 20, 'Ít ngọt, giàu hạt', 'Low-sugar, nut-rich'),
      bagVariant('ROAR-GR-GN', 500, 149000, 14, 'Ít ngọt, giàu hạt', 'Low-sugar, nut-rich'),
    ],
  },
  {
    priority: 21,
    slug: 'banh-hat-dinh-duong',
    sku: 'ROAR-GR-BH',
    barcode: buildEan13(8121),
    sub_category: 'Granola & Bánh hạt',
    sub_category_en: 'Granola & Nut Snacks',
    name_vi: 'Bánh hạt dinh dưỡng',
    name_en: 'Nut & Seed Snack Bites',
    subtitle_vi: 'Đóng gói riêng tiện lợi · Bánh hạt giòn rụm ít ngọt từ hạnh nhân, điều, bí xanh & mè rang',
    subtitle_en: 'Individually wrapped · Crisp low-sugar nut & seed bites for work, travel & coffee breaks',
    description_vi:
      'Bánh hạt dinh dưỡng kết dính tự nhiên từ hạt điều, hạnh nhân lát, nhân bí xanh, gạo lứt và mè rang giòn thơm, ít ngọt và không chiên dầu. Đóng gói riêng từng chiếc gọn gàng cho túi xách, bàn làm việc, tập gym hoặc tiếp khách cùng cà phê Phin giấy.',
    description_en:
      'Crisp, lightly sweetened artisanal bites packed with sliced almonds, cashews, pepitas, brown rice, and toasted sesame—baked, never fried. Individually wrapped for bags, desks, gym sessions, and coffee breaks.',
    tasting_notes_vi: 'Giòn xốp thơm mè · Ít ngọt không ngán · Đầy đặn hạt nguyên chất',
    tasting_notes_en: 'Crisp toasted sesame · Lightly sweet · Packed with whole nuts & seeds',
    spec_note_vi: 'Đóng gói riêng tiện lợi',
    spec_note_en: 'Individually wrapped',
    origin_region: 'Sản xuất thủ công tại Việt Nam',
    processing_method: 'Oven-Baked Crisp · Individually Wrapped',
    image_key: 'snacks_granola_bars',
    gallery_images: buildAccurateProductAngles(
      'snacks_granola_bars',
      'Bánh hạt dinh dưỡng ROAR',
      'ROAR Nut & Seed Snack Bites',
      {
        macroClass: 'scale-[1.68] origin-[76%_78%]',
        macroCaptionVi: 'Cận cảnh lớp cắt bánh hạt dinh dưỡng dày đặc hạnh nhân, điều, bí xanh & mè rang',
        macroCaptionEn: 'Macro close-up of crisp nut & seed snack bars packed with almonds, cashews & seeds',
        detailClass: 'scale-[1.46] origin-[70%_70%]',
        detailBadgeVi: 'Cấu trúc bánh',
        detailBadgeEn: 'Bar Stack',
        detailCaptionVi: 'Bánh nướng giòn xốp ít ngọt, không chiên dầu — Đóng gói riêng từng thanh tiện mang theo',
        detailCaptionEn: 'Oven-baked crisp low-sugar nut bars — Individually wrapped for coffee breaks',
      }
    ),
    featured: 0,
    variants: [
      {
        sku: 'ROAR-GR-BH-10X20G',
        label: 'Hộp 10 gói × 20 g',
        labelEn: 'Box of 10 × 20 g',
        weightG: 200,
        priceVnd: 79000,
        priceUsd: toUsd(79000),
        stock: 26,
        lowStockThreshold: 7,
        status: 'active',
        shellNoteVi: 'Đóng gói riêng tiện lợi',
        shellNoteEn: 'Individually wrapped',
      },
      bagVariant('ROAR-GR-BH', 500, 169000, 16, 'Đóng gói riêng tiện lợi', 'Individually wrapped'),
    ],
  },
  {
    priority: 22,
    slug: 'bot-cacao',
    sku: 'ROAR-CA-BC',
    barcode: buildEan13(8122),
    sub_category: 'Cacao pha chế',
    sub_category_en: 'Cacao Powder',
    name_vi: 'Bột cacao',
    name_en: 'Cacao Powder',
    subtitle_vi: '100% nguyên chất · Cacao Đắk Lắk – Bến Tre nghiền mịn không đường, thơm sô-cô-la sâu lắng cho Mocha & pha chế',
    subtitle_en: '100% pure unsweetened · Finely milled Vietnamese cacao for Mocha, hot chocolate & baking',
    description_vi:
      'Bột cacao nguyên chất 100% không pha trộn đường hay hương liệu, nghiền mịn từ hạt cacao lên men chuẩn vị Tây Nguyên & Bến Tre. Giữ hàm lượng bơ cacao tự nhiên đậm đà cho ly Cacao sữa nóng, Cacao đá xay, Mocha Espresso ROAR hoặc làm bánh tiramisu, brownie.',
    description_en:
      '100% pure unsweetened cacao powder finely milled from fermented Dak Lak & Ben Tre cacao beans. Rich natural cocoa butter aroma crafted for café Mocha, hot cacao, iced cacao milk, tiramisu, and artisan baking.',
    tasting_notes_vi: 'Sô-cô-la đen sâu lắng · Đắng thanh hậu béo · Mịn tan dễ khuấy',
    tasting_notes_en: 'Deep dark chocolate · Smooth bittersweet cocoa · Fine barista-ready texture',
    spec_note_vi: '100% nguyên chất',
    spec_note_en: '100% pure unsweetened',
    origin_region: 'Đắk Lắk & Bến Tre, Việt Nam',
    processing_method: 'Fermented · Roasted · 100% Pure Fine Milled',
    image_key: 'cacao_pure_powder',
    gallery_images: buildAccurateProductAngles(
      'cacao_pure_powder',
      'Bột cacao nguyên chất 100% ROAR',
      'ROAR 100% Pure Cacao Powder',
      {
        macroClass: 'scale-[1.60] origin-[46%_68%]',
        macroCaptionVi: 'Cận cảnh bột cacao nguyên chất 100% nghiền siêu mịn màu nâu sô-cô-la sâu lắng',
        macroCaptionEn: 'Macro close-up of 100% pure finely milled dark Vietnamese cacao powder',
        detailClass: 'scale-[1.48] origin-[56%_38%]',
        detailBadgeVi: 'Ly Cacao nóng',
        detailBadgeEn: 'Hot Cacao',
        detailCaptionVi: 'Ly Cacao nóng sánh mịn thơm đậm hương bơ cacao tự nhiên từ Đắk Lắk – Bến Tre',
        detailCaptionEn: 'Steaming velvety hot cacao crafted from single-origin Dak Lak & Ben Tre beans',
        pairingKey: 'journal_latte_art_milk',
        pairingBadgeVi: 'Pha Mocha',
        pairingBadgeEn: 'Mocha Bar',
        pairingCaptionVi: 'Pha Mocha chuẩn quầy Barista cùng Espresso ROAR hoặc Cacao sữa đá mỗi sáng',
        pairingCaptionEn: 'Craft barista-grade Café Mocha with ROAR Espresso or rich iced cacao',
      }
    ),
    featured: 0,
    variants: [
      bagVariant('ROAR-CA-BC', 200, 119000, 22, '100% nguyên chất', '100% pure unsweetened'),
      bagVariant('ROAR-CA-BC', 500, 269000, 14, '100% nguyên chất', '100% pure unsweetened'),
    ],
  },
];

export const NUTS_SNACKS_MIGRATION_ID = 'v2026_12_nuts_snacks_cacao_44_active';
export const REAL_PHOTOS_3ANGLES_MIGRATION_ID = 'v2026_12_real_product_photos_3angles';

/**
 * Safe additive migration upgrading existing Nuts, Snacks & Cacao SKUs to their exact
 * true-to-life single-subject studio photos and 3 accurate additional shooting angles.
 * Strictly preserves any admin-uploaded custom images (/uploads/ or data:).
 */
export function runRealProductPhotosMigration(db: Database.Database): void {
  const alreadyDone = db
    .prepare('SELECT id FROM schema_migrations WHERE id = ?')
    .get(REAL_PHOTOS_3ANGLES_MIGRATION_ID);
  if (alreadyDone) return;

  const updateMediaStmt = db.prepare(`
    UPDATE products
    SET image_key = ?, gallery_images_json = ?
    WHERE id = ?
  `);

  const tx = db.transaction(() => {
    for (const item of NUTS_SNACKS_CACAO_PRODUCTS) {
      const existing = db
        .prepare('SELECT id, image_key FROM products WHERE slug = ? OR sku = ?')
        .get(item.slug, item.sku) as { id: number; image_key: string } | undefined;
      if (!existing) continue;

      const keepCustomImage =
        typeof existing.image_key === 'string' &&
        (existing.image_key.startsWith('/uploads/') || existing.image_key.startsWith('data:'));

      const nextImageKey = keepCustomImage ? existing.image_key : item.image_key;
      updateMediaStmt.run(nextImageKey, JSON.stringify(item.gallery_images), existing.id);
    }

    db.prepare(`
      INSERT OR REPLACE INTO schema_migrations (id, version, description, applied_at)
      VALUES (?, 4, 'Upgrade product photography to accurate real studio photos with 3 additional shooting angles per SKU', datetime('now'))
    `).run(REAL_PHOTOS_3ANGLES_MIGRATION_ID);
  });

  tx();
}

/**
 * Safe additive one-time migration for the 22-product / 44-variant Nuts, Snacks & Cacao catalog.
 * - Preserves all existing customers, orders, wallets, and existing products.
 * - Preserves admin-uploaded custom images (/uploads/ or data:).
 * - Preserves live inventory if orders already reference a product.
 * - Logs initial stock-in entries to inventory_logs for every seeded product.
 */
export function runNutsSnacksCacaoMigration(db: Database.Database): void {
  const alreadyMigrated = db
    .prepare('SELECT id FROM schema_migrations WHERE id = ?')
    .get(NUTS_SNACKS_MIGRATION_ID);

  // Also check if all 22 SKUs exist (handles restoring older snapshots cleanly)
  const existingCount = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE category = 'nuts_snacks_cacao'").get() as { c: number }
  ).c;

  if (alreadyMigrated && existingCount >= NUTS_SNACKS_CACAO_PRODUCTS.length) {
    runRealProductPhotosMigration(db);
    return;
  }

  const insertStmt = db.prepare(`
    INSERT INTO products (
      slug, sku, barcode, category, sub_category,
      name_vi, name_en, subtitle_vi, subtitle_en,
      description_vi, description_en, coffee_type,
      blend_summary_vi, blend_summary_en, blend_public,
      roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
      brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
      price_vnd, price_usd, inventory, low_stock_threshold, moq, status, is_demo_data,
      mascot_slug, screen_size, processing_method, origin_region,
      harvest_year, moisture_content, density, defect_info, grading_spec,
      image_key, gallery_images_json, featured
    ) VALUES (
      ?, ?, ?, 'nuts_snacks_cacao', ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, 1,
      ?, ?, ?, ?,
      '[]', ?, '[]', ?,
      ?, ?, ?, ?, '1 gói', 'active', 0,
      '', ?, ?, ?,
      'Mẻ mới mỗi tuần', '≤ 5.0%', 'Chuẩn đóng gói túi zip kraft', '0% chất bảo quản', ?,
      ?, ?, ?
    )
  `);

  const updateStmt = db.prepare(`
    UPDATE products SET
      sku = ?,
      barcode = ?,
      category = 'nuts_snacks_cacao',
      sub_category = ?,
      name_vi = ?,
      name_en = ?,
      subtitle_vi = ?,
      subtitle_en = ?,
      description_vi = ?,
      description_en = ?,
      coffee_type = ?,
      blend_summary_vi = ?,
      blend_summary_en = ?,
      roast_profile_vi = ?,
      roast_profile_en = ?,
      tasting_notes_vi = ?,
      tasting_notes_en = ?,
      variants_json = ?,
      packaging_options_json = ?,
      price_vnd = ?,
      price_usd = ?,
      inventory = ?,
      low_stock_threshold = ?,
      status = 'active',
      screen_size = ?,
      processing_method = ?,
      origin_region = ?,
      grading_spec = ?,
      image_key = ?,
      gallery_images_json = ?,
      featured = ?
    WHERE id = ?
  `);

  const logStmt = db.prepare(`
    INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
    VALUES (?, ?, ?, ?, ?, ?, 'restock', ?, 'system-migration')
  `);

  const tx = db.transaction(() => {
    for (const item of NUTS_SNACKS_CACAO_PRODUCTS) {
      const totalStock = item.variants.reduce((sum, v) => sum + v.stock, 0);
      const lowThreshold = Math.max(8, Math.round(totalStock * 0.25));
      const basePriceVnd = item.variants[0].priceVnd;
      const basePriceUsd = item.variants[0].priceUsd;
      const packagingOptions = JSON.stringify(item.variants.map((v) => v.label));
      const variantsJson = JSON.stringify(item.variants);
      const galleryJson = JSON.stringify(item.gallery_images);
      const blendSummaryVi = `${item.spec_note_vi} · ${item.variants[0].label} & ${item.variants[1].label}`;
      const blendSummaryEn = `${item.spec_note_en} · ${item.variants[0].labelEn} & ${item.variants[1].labelEn}`;

      const existing = db
        .prepare('SELECT id, image_key, gallery_images_json, inventory, variants_json FROM products WHERE slug = ? OR sku = ?')
        .get(item.slug, item.sku) as
        | { id: number; image_key: string; gallery_images_json: string; inventory: number; variants_json: string }
        | undefined;

      if (!existing) {
        const res = insertStmt.run(
          item.slug,
          item.sku,
          item.barcode,
          item.sub_category,
          item.name_vi,
          item.name_en,
          item.subtitle_vi,
          item.subtitle_en,
          item.description_vi,
          item.description_en,
          item.sub_category_en,
          blendSummaryVi,
          blendSummaryEn,
          item.spec_note_vi,
          item.spec_note_en,
          item.tasting_notes_vi,
          item.tasting_notes_en,
          variantsJson,
          packagingOptions,
          basePriceVnd,
          basePriceUsd,
          totalStock,
          lowThreshold,
          item.spec_note_vi,
          item.processing_method,
          item.origin_region,
          `${item.spec_note_vi} · ${item.variants[0].sku} / ${item.variants[1].sku}`,
          item.image_key,
          galleryJson,
          item.featured
        );
        const newId = Number(res.lastInsertRowid);
        for (const v of item.variants) {
          logStmt.run(
            newId,
            v.sku,
            `${item.name_vi} (${v.label})`,
            v.stock,
            0,
            v.stock,
            `Nhập kho mở bán đợt đầu danh mục Hạt, Đồ ăn nhẹ & Cacao (${v.sku})`
          );
        }
      } else {
        const hasOrders = Boolean(
          db.prepare('SELECT id FROM order_items WHERE product_id = ? LIMIT 1').get(existing.id)
        );
        const keepCustomImage =
          typeof existing.image_key === 'string' &&
          (existing.image_key.startsWith('/uploads/') || existing.image_key.startsWith('data:'));

        const nextImageKey = keepCustomImage ? existing.image_key : item.image_key;
        const nextInventory = hasOrders ? Number(existing.inventory || 0) : totalStock;
        const nextVariantsJson = hasOrders && existing.variants_json && existing.variants_json !== '[]'
          ? existing.variants_json
          : variantsJson;

        updateStmt.run(
          item.sku,
          item.barcode,
          item.sub_category,
          item.name_vi,
          item.name_en,
          item.subtitle_vi,
          item.subtitle_en,
          item.description_vi,
          item.description_en,
          item.sub_category_en,
          blendSummaryVi,
          blendSummaryEn,
          item.spec_note_vi,
          item.spec_note_en,
          item.tasting_notes_vi,
          item.tasting_notes_en,
          nextVariantsJson,
          packagingOptions,
          basePriceVnd,
          basePriceUsd,
          nextInventory,
          lowThreshold,
          item.spec_note_vi,
          item.processing_method,
          item.origin_region,
          `${item.spec_note_vi} · ${item.variants[0].sku} / ${item.variants[1].sku}`,
          nextImageKey,
          galleryJson,
          item.featured,
          existing.id
        );

        const existingLog = db
          .prepare("SELECT id FROM inventory_logs WHERE product_id = ? AND actor_email = 'system-migration' LIMIT 1")
          .get(existing.id);
        if (!existingLog && !hasOrders) {
          for (const v of item.variants) {
            logStmt.run(
              existing.id,
              v.sku,
              `${item.name_vi} (${v.label})`,
              v.stock,
              0,
              v.stock,
              `Đồng bộ tồn kho mở bán danh mục Hạt, Đồ ăn nhẹ & Cacao (${v.sku})`
            );
          }
        }
      }
    }

    db.prepare(`
      INSERT OR REPLACE INTO schema_migrations (id, version, description, applied_at)
      VALUES (?, 3, 'Additive catalog migration: 22 Nuts, Snacks & Cacao products (44 active variants, 922 units) with initial inventory_logs', datetime('now'))
    `).run(NUTS_SNACKS_MIGRATION_ID);
  });

  tx();
}
